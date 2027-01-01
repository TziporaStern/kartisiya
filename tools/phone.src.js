/**
 * המענה הטלפוני של כרטיסיה: Cloudflare Worker שעונה לשלוחת API של ימות המשיח.
 * ההתקנה: docs/SETUP.md. את הקובץ המוכן להדבקה לוקחים מ-deploy/phone.js.
 * לא נשמר מספר הטלפון של המתקשר ולא ההקשות שלו.
 */
const DATA_URL = "https://tziporastern.github.io/kartisiya/search.json";
const PER_PAGE = 4;
// ימות המשיח לא מקבלים את התווים . - " ' & | בתוך טקסט להקראה
const say = (s) => "t-" + String(s).replace(/(\d+)%?\s*–\s*(\d+)/g, "$1 עד $2").replace(/[.\-–"'״׳&|=,\n]/g, " ").replace(/%/g, " אחוז").replace(/\s+/g, " ").trim();
const read = (texts, name, max, wait, allowed) => `read=${texts.map(say).join(".")}=${name},no,${max},1,${wait || 10},No,no,no,,${allowed || ""},3,Ok,none`;
const voice = (texts, name) => `read=${texts.map(say).join(".")}=${name},no,voice`;
const pad = (n) => String(n).padStart(2, "0");

export function phoneAnswer(db, p) {
  const end = (...t) => `id_list_message=${t.filter(Boolean).map(say).join(".")}.g-hangup`;
  const restart = `go_to_folder=/${String(p.ApiExtension || "").replace(/^\/+/, "")}`;
  const cards = db.cards.filter((c) => c.n || c.note);
  if (!p.mode) return read(["שלום, הגעתם לכרטיסיה, מידע על הנחות וכרטיסים", "לחיפוש לפי שם חנות הקישו 1", "לחיפוש לפי עיר ותחום הקישו 2", "למידע על הכרטיסים הקישו 3"], "mode", 1, 10, "1.2.3");
  if (p.mode === "none") return end("לא התקבלה הקשה", "תודה ולהתראות");
  let q, title;
  if (p.mode === "1") {
    if (!p.store) return voice(["אמרו את שם החנות אחרי הצליל"], "store");
    q = { words: normText(p.store).split(" ").filter(Boolean) }; title = "תוצאות עבור " + p.store;
  } else if (p.mode === "3") {
    if (!p.info) return read([...cards.map((c, i) => `ל${c.name} הקישו ${pad(i + 1)}`)], "info", 2, 10);
    const c = cards[+p.info - 1];
    if (!c) return end("הבחירה אינה קיימת", "תודה ולהתראות");
    return end(c.name, c.n ? `${c.n} חנויות באתר` : "", c.note || "", "יש לוודא את התנאים מול מנפיק הכרטיס");
  } else {
    const cities = db.topCities, sups = db.sups.filter((s) => s[0] !== "other");
    if (!p.city) return read(["בחרו עיר", ...cities.map((c, i) => `ל${c} ${pad(i + 1)}`)], "city", 2, 10);
    if (!cities[+p.city - 1]) return end("העיר לא נמצאה", "תודה ולהתראות");
    if (!p.sup) return read(["בחרו תחום", "לכל התחומים 00", ...sups.map((s, i) => `ל${s[1]} ${pad(i + 1)}`)], "sup", 2, 10);
    if (!p.card) return read(["לכל הכרטיסים הקישו 00", ...cards.filter((c) => c.n).map((c, i) => `ל${c.name} ${pad(i + 1)}`)], "card", 2, 10);
    const s = sups[+p.sup - 1], c = cards.filter((x) => x.n)[+p.card - 1];
    q = { city: cities[+p.city - 1], sups: s ? [s[0]] : [], cards: c ? [c.id] : [] };
    title = [s ? s[1] : "כל התחומים", "ב" + q.city, c ? "בכרטיס " + c.name : ""].join(" ");
  }
  const r = searchStores(db, q), names = cardNames(db);
  if (!r.length) return end("לא נמצאו חנויות", "אפשר לחייג שוב ולנסות חיפוש אחר");
  // כל עמוד נשמר במשתנה משלו, כי ימות שולחים שוב את כל ההקשות הקודמות
  let page = 0; while (p["p" + page]) { if (p["p" + page] === "2") return restart; if (p["p" + page] !== "1") return end("תודה ולהתראות"); page++; }
  const from = page * PER_PAGE, part = r.slice(from, from + PER_PAGE);
  if (!part.length) return end("אין תוצאות נוספות", "תודה ולהתראות");
  const lines = part.map((x) => `${x.name} ${x.offers.map((o) => names[o.card] + " " + o.text.slice(0, 120)).join(" וגם ")}`);
  const more = from + PER_PAGE < r.length;
  return read([...(page ? [] : [title, `נמצאו ${r.length} חנויות`]), ...lines, "יש לוודא את ההנחה מול בית העסק", ...(more ? ["להמשך הקישו 1"] : []), "לחיפוש חדש הקישו 2"], "p" + page, 1, 10, more ? "1.2" : "2");
}

export default {
  async fetch(request) {
    const url = new URL(request.url), body = request.method === "POST" ? new URLSearchParams(await request.text()) : null, p = {};
    for (const src of [url.searchParams, body]) if (src) for (const [k, v] of src) p[k] = v; // ערך חוזר: האחרון קובע
    let out;
    try {
      if (p.hangup === "yes") out = "";
      else out = phoneAnswer(await (await fetch(DATA_URL, { cf: { cacheTtl: 900, cacheEverything: true } })).json(), p);
    } catch (e) { console.error(e); out = `id_list_message=${say("המידע לא זמין כרגע נסו שוב בעוד כמה דקות")}.g-hangup`; }
    return new Response(out, { headers: { "content-type": "text/plain; charset=utf-8" } });
  },
};
