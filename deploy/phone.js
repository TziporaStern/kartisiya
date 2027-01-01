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
  let page = 0, step = 0; for (; p["p" + step]; step++) { const k = p["p" + step]; if (k === "2") return restart; if (k === "1") page++; else if (k !== "3") return end("תודה ולהתראות"); if (step > 200) return end("תודה ולהתראות"); }
  const from = page * PER_PAGE, part = r.slice(from, from + PER_PAGE);
  if (!part.length) return end("אין תוצאות נוספות", "תודה ולהתראות");
  const lines = part.map((x) => `${x.name} ${x.offers.map((o) => names[o.card] + " " + o.text.slice(0, 120)).join(" וגם ")}`);
  const more = from + PER_PAGE < r.length;
  return read([...(page ? [] : [title, `נמצאו ${r.length} חנויות`]), ...lines, "יש לוודא את ההנחה מול בית העסק", ...(more ? ["להמשך הקישו 1"] : []), "לחיפוש חדש הקישו 2", "לשמיעה חוזרת הקישו 3"], "p" + step, 1, 10, more ? "1.2.3" : "2.3");
}

export default {
  async fetch(request, env = {}) {
    if (!["GET", "POST"].includes(request.method) || +(request.headers.get("content-length") || 0) > 20000) return new Response("", { status: 405 });
    const url = new URL(request.url), body = request.method === "POST" ? new URLSearchParams(await request.text()) : null, p = {};
    for (const src of [url.searchParams, body]) if (src) for (const [k, v] of src) p[k] = v; // ערך חוזר: האחרון קובע
    // KEY: סוד שנקבע ב-Cloudflare ומופיע גם בכתובת שבשלוחה, כדי שרק המערכת הטלפונית תקבל תשובות
    if (env.KEY && p.key !== env.KEY) return new Response("", { status: 403 });
    for (const k of Object.keys(p)) p[k] = String(p[k]).slice(0, 200);
    let out;
    try {
      if (p.hangup === "yes") out = "";
      else out = phoneAnswer(await (await fetch(DATA_URL, { cf: { cacheTtl: 900, cacheEverything: true } })).json(), p);
    } catch (e) { console.error(e); out = `id_list_message=${say("המידע לא זמין כרגע נסו שוב בעוד כמה דקות")}.g-hangup`; }
    return new Response(out, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex" } });
  },
};

/* חיפוש משותף למענה במייל ובטלפון. הנתונים: search.json, שנבנה יחד עם האתר. */
function normText(s) { return String(s || "").toLowerCase().replace(/["'״׳`\-–—.,()|/&+!?:;]/g, " ").replace(/(^|\s)קרית /g, "$1קריית ").replace(/\s+/g, " ").trim(); }
function squash(s) { return normText(s).replace(/ /g, ""); }

/** טקסט חופשי -> {cities, cards, sups, words} */
function parseQuery(text, db) {
  var t = " " + normText(text) + " ", q = { city: "", cards: [], sups: [], words: [] };
  function take(name, prefixes) {
    var n = normText(name); if (n.length < 2) return false;
    for (var i = 0; i < prefixes.length; i++) { var x = " " + prefixes[i] + n + " "; if (t.indexOf(x) >= 0) { t = t.replace(x, "  "); return true; } }
    return false;
  }
  db.cities.slice().sort(function (a, b) { return b.length - a.length; }).forEach(function (c) { if (!q.city && take(c, ["", "ב", "ל"])) q.city = c; });
  db.cards.forEach(function (c) { if ([c.name].concat(c.aliases || []).some(function (a) { return take(a, ["", "כרטיס ", "של ", "ב"]); })) q.cards.push(c.id); });
  db.sups.forEach(function (s) { if ([s[1]].concat(s[1].split(" ו").filter(function (w) { return w.length > 2; }), db.supWords[s[0]] || []).some(function (a) { return take(a, ["", "ל", "ב"]); })) q.sups.push(s[0]); });
  var stop = " של את עם על יש אני רוצה לדעת איזה אילו כרטיס כרטיסים הנחה הנחות חנות חנויות שלום בבקשה תודה מידע מה איפה עיר fwd re ";
  q.words = t.trim().split(/\s+/).filter(function (w) { return w.length > 1 && stop.indexOf(" " + w + " ") < 0; });
  return q;
}

/** -> [{name, cities, offers:[{card, text, disc}], phone}] ממוין לפי גובה ההנחה */
function searchStores(db, q) {
  var words = (q.words || []).map(squash).filter(Boolean), by = {}, out = [];
  db.rows.forEach(function (r) { // [name, card, cities, disc, text, sups, address, phone]
    if (q.city && r[2].length && r[2].indexOf(q.city) < 0) return;
    if (q.city && !r[2].length && !words.length) return; // רשת בלי פירוט ערים: רק כשמחפשים אותה בשם
    if (q.cards && q.cards.length && q.cards.indexOf(r[1]) < 0) return;
    if (q.sups && q.sups.length && !r[5].some(function (s) { return q.sups.indexOf(s) >= 0; })) return;
    var n = squash(r[0]);
    if (words.length && !words.every(function (w) { return n.indexOf(w) >= 0; })) return;
    var k = n.replace(/^(\d+)(\D.*)$/, "$2$1"), g = by[k]; if (!g) { g = by[k] = { name: r[0], cities: [], offers: [], best: 0, address: "", phone: "" }; out.push(g); }
    r[2].forEach(function (c) { if (g.cities.indexOf(c) < 0) g.cities.push(c); });
    if (!g.offers.some(function (o) { return o.card === r[1] && o.text === r[4]; })) g.offers.push({ card: r[1], text: r[4], disc: r[3] });
    g.best = Math.max(g.best, r[3]); g.address = g.address || r[6]; g.phone = g.phone || r[7];
  });
  return out.sort(function (a, b) { return b.best - a.best || a.name.localeCompare(b.name, "he"); });
}
function cardNames(db) { var m = {}; db.cards.forEach(function (c) { m[c.id] = c.name; }); return m; }
