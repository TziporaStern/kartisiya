/**
 * העברת עדכוני ההנחות מ-Gmail למאגר בגיטהאב (Google Apps Script, רץ בחשבון ה-Gmail שמקבל את המיילים).
 *
 * - אברך: קובץ ה-PDF מהמייל האחרון נשמר כ-raw/avrech.pdf
 * - יחדיו: קישורי הספחים מהמייל האחרון מתעדכנים ב-sources.json
 * עדכון הלילה בגיטהאב ממיר אותם לנתונים. שאר הכרטיסים נמשכים ישירות מהאתרים.
 * נקראים רק מיילים מהכתובות שלמטה, ורק הקובץ או הקישורים עולים. תוכן המיילים לא נשלח לשום מקום.
 *
 * התקנה: README.md, "עדכון מהמייל".
 */
const REPO = "TziporaStern/kartisiya";
const BRANCH = "main";
const AVRECH_FROM = "avrech.card@gmail.com";
const YACHDAV_FROM = "c043132037@gmail.com";
// תחילת הטקסט של כל קישור במייל של יחדיו -> שם האזור ב-sources.json
const YACHDAV_REGIONS = {
  "ירושלים": "jerusalem", "בני ברק": "bneibrak", "בית שמש": "beitshemesh", "ביתר": "beitar",
  "מודיעין עילית": "modiin", "מרכז": "center", "צפון": "north", "דרום": "south",
};

/** להריץ פעם אחת, ידנית: בודק שהכול מחובר וקובע הרצה כל יום לקראת חצות. */
function setup() {
  syncMail();
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === "syncMail").forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("syncMail").timeBased().inTimezone("Asia/Jerusalem").everyDays(1).atHour(22).create();
  console.log("מוכן: ירוץ כל יום בין 22:00 ל-23:00");
}

function syncMail() {
  const errors = [];
  [syncAvrech, syncYachdav].forEach((f) => { try { f(); } catch (e) { errors.push(f.name + ": " + e.message); } });
  if (errors.length) throw new Error(errors.join("\n"));  // גוגל שולחת מייל על הרצה שנכשלה
}

function syncAvrech() {
  const found = latest(AVRECH_FROM, (m) => m.getAttachments().find((a) => /\.pdf$/i.test(a.getName())));
  if (!found || isDone("avrech", found.message)) return;
  const bytes = found.value.getBytes();
  if (String.fromCharCode.apply(null, bytes.slice(0, 5)) !== "%PDF-") throw new Error("הקובץ המצורף אינו PDF");
  putFile("raw/avrech.pdf", bytes, "עדכון רשימת אברך מהמייל");
  markDone("avrech", found.message);
}

function syncYachdav() {
  const found = latest(YACHDAV_FROM, (m) => { const f = regionLinks(m.getBody()); return Object.keys(f).length ? f : null; });
  if (!found || isDone("yachdav", found.message)) return;
  const missing = Object.values(YACHDAV_REGIONS).filter((r) => !found.value[r]);
  if (missing.length) throw new Error("לא נמצאו במייל קישורים לאזורים: " + missing.join(", "));
  const file = getFile("sources.json");
  const sources = JSON.parse(Utilities.newBlob(Utilities.base64Decode(file.content.replace(/\s/g, ""))).getDataAsString("UTF-8"));
  const files = sources.yachdav.files;
  if (Object.keys(found.value).some((r) => files[r] !== found.value[r])) {
    Object.assign(files, found.value);
    putFile("sources.json", Utilities.newBlob(JSON.stringify(sources, null, 2) + "\n", "application/json").getBytes(), "עדכון קישורי הספחים של יחדיו מהמייל");
  }
  markDone("yachdav", found.message);
}

/** קישורי Drive לפי אזור, מתוך גוף המייל. */
function regionLinks(html) {
  const out = {};
  const re = /<a\b[^>]*href="https:\/\/drive\.google\.com\/[^"]*?(?:[?&]|&amp;)id=([\w-]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
  for (let m; (m = re.exec(html)); ) {
    const text = m[2].replace(/<[^>]*>|&nbsp;/g, " ").replace(/\s+/g, " ").trim();
    const name = Object.keys(YACHDAV_REGIONS).find((n) => text === n || text.startsWith(n + " והסביבה"));
    if (name) out[YACHDAV_REGIONS[name]] = m[1];
  }
  return out;
}

/** ההודעה החדשה ביותר מהכתובת הזאת ש-pick מוצא בה משהו. */
function latest(from, pick) {
  const messages = GmailApp.search("from:" + from + " newer_than:1y", 0, 20)
    .reduce((all, t) => all.concat(t.getMessages()), [])
    .filter((m) => m.getFrom().toLowerCase().replace(/^.*<|>.*$/g, "").trim() === from)
    .sort((a, b) => b.getDate() - a.getDate());
  for (const message of messages) {
    const value = pick(message);
    if (value) return { message, value };
  }
  return null;
}

const props = () => PropertiesService.getScriptProperties();
const isDone = (key, message) => props().getProperty("last_" + key) === message.getId();
const markDone = (key, message) => props().setProperty("last_" + key, message.getId());

function github(method, path, body) {
  const token = props().getProperty("GITHUB_TOKEN");
  if (!token) throw new Error("חסר GITHUB_TOKEN במאפייני הסקריפט");
  const options = { method, muteHttpExceptions: true, headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" } };
  if (body) { options.contentType = "application/json"; options.payload = JSON.stringify(body); }
  const r = UrlFetchApp.fetch("https://api.github.com/repos/" + REPO + "/contents/" + path + (method === "get" ? "?ref=" + BRANCH : ""), options);
  if (method === "get" && r.getResponseCode() === 404) return null;
  if (r.getResponseCode() >= 300) throw new Error("GitHub " + r.getResponseCode() + " (" + path + ")");
  return JSON.parse(r.getContentText());
}

const getFile = (path) => github("get", path);

function putFile(path, bytes, message) {
  const current = getFile(path);
  const body = { message, content: Utilities.base64Encode(bytes), branch: BRANCH };
  if (current) body.sha = current.sha;
  github("put", path, body);
}
