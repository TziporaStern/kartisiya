// node tests/server.test.mjs  (אחרי python3 scripts/build.py)
import assert from "node:assert/strict"; import fs from "node:fs"; import vm from "node:vm"; import crypto from "node:crypto";
const root = new URL("..", import.meta.url).pathname, db = JSON.parse(fs.readFileSync(root + "dist/search.json", "utf8"));
const props = {}, sheets = {}, cache = {}, mails = [];
let token = { aud: "cid", iss: "https://accounts.google.com", exp: String(Date.now() / 1000 + 999), email_verified: "true", sub: "123456789012345678901", email: "a@b.co", name: "=משה" }, inbox = [];
const mkSheet = () => { const rows = []; return { rows, setName() { return this; }, appendRow(r) { rows.push(r.slice()); return this; }, getDataRange: () => ({ getValues: () => rows.map((r) => r.map((v) => typeof v === "string" && v[0] === "'" ? v.slice(1) : v)) }), getRange: (r, c) => ({ setValues: (v) => v[0].forEach((x, i) => rows[r - 1][c - 1 + i] = x), setValue: (x) => rows[r - 1][c - 1] = x }), deleteRow: (r) => rows.splice(r - 1, 1) }; };
const ctx = vm.createContext({ console, Date, JSON, Math,
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => props[k] = v }) },
  CacheService: { getScriptCache: () => ({ get: (k) => cache[k] ?? null, put: (k, v) => cache[k] = v }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  Session: { getEffectiveUser: () => ({ getEmail: () => "owner@x.co" }) },
  SpreadsheetApp: { create: () => ({ getId: () => "id", getSheets: () => [sheets.users = mkSheet()], insertSheet: (n) => sheets[n] = mkSheet() }), openById: () => ({ getSheetByName: (n) => sheets[n] }) },
  ScriptApp: { getProjectTriggers: () => [], deleteTrigger() {}, newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create() {} }), everyDays: () => ({ atHour: () => ({ create() {} }) }) }) }), getService: () => ({ getUrl: () => "https://s/exec" }) },
  Utilities: { getUuid: () => crypto.randomUUID(), base64EncodeWebSafe: (b) => Buffer.from(b).toString("base64url"), DigestAlgorithm: { SHA_256: 1 }, computeDigest: (a, t) => crypto.createHash("sha256").update(t).digest(), formatDate: () => "2027-01-01", computeHmacSha256Signature: (t, k) => crypto.createHmac("sha256", k).update(t).digest() },
  UrlFetchApp: { fetch: (u) => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify(u.includes("tokeninfo") ? token : db) }) },
  MailApp: { sendEmail: (o) => mails.push(o), getRemainingDailyQuota: () => 90 },
  GmailApp: { getUserLabelByName: () => ({}), search: () => inbox },
  ContentService: { MimeType: {}, createTextOutput: (t) => ({ setMimeType: () => t }) },
  HtmlService: { createHtmlOutput: (h) => ({ setTitle: () => h }) } });
vm.runInContext(fs.readFileSync(root + "deploy/server.gs", "utf8"), ctx);
const call = (o) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(o) } }));
Object.assign(props, { GOOGLE_CLIENT_ID: "cid", INFO_ALIAS: "owner+info@x.co" }); ctx.setup();

let n = 0; const fresh = () => "t" + n++;
let j = call({ action: "login", credential: "once", marketing: false }); assert.equal(call({ action: "login", credential: "once" }).error, "token", "אסימון חד פעמי"); assert(j.ok && j.prefs === null && j.marketing === false); const s = j.session;
assert.equal(sheets.users.rows[1][2], "'=משה");
assert(call({ action: "save", session: s, prefs: { mine: ["kaspa"] }, changedAt: 5 }).ok);
assert.deepEqual(call({ action: "load", session: s }).prefs, { mine: ["kaspa"] });
assert.equal(call({ action: "load", session: s.slice(0, -2) + "xx" }).error, "session");
token.aud = "other"; assert.equal(call({ action: "login", credential: fresh() }).error, "token"); token.aud = "cid";
sheets.mailing.appendRow(["נושא", "תוכן", "לשליחה", ""]); ctx.sendMailing(); assert.equal(mails.length, 0, "בלי הסכמה לא נשלח");
assert(call({ action: "consent", session: s, marketing: true, consentText: "כן" }).ok); assert.equal(call({ action: "login", credential: fresh() }).marketing, true);
sheets.mailing.rows[1][2] = "לשליחה"; ctx.sendMailing(); assert.equal(mails.length, 1); assert(mails[0].subject.startsWith("פרסומת:"));
const un = mails[0].body.match(/unsub=([\w-]+)/)[1]; ctx.doGet({ parameter: { unsub: un } }); assert.equal(call({ action: "load", session: s }).marketing, true);
ctx.doGet({ parameter: { unsub: un, yes: "1" } }); assert.equal(call({ action: "load", session: s }).marketing, false);
assert(call({ action: "message", typeName: "בקשה", text: "=1+1", email: "x@y.co" }).ok); assert.equal(sheets.messages.rows[1][4], "'=1+1"); assert.equal(mails.at(-1).to, "owner@x.co");
assert.equal(call({ action: "message", text: " " }).error, "empty"); const before = mails.length; call({ action: "message", text: "spam", hp: "1" }); assert.equal(mails.length, before);
for (let i = 0; i < 20; i++) j = call({ action: "message", text: "x" }); assert.equal(j.error, "busy");
assert(call({ action: "adclick", ad: "launch-wide" }).ok && call({ action: "adclick", ad: "launch-wide" }).ok); assert.equal(sheets.adclicks.rows.length, 2); assert.equal(sheets.adclicks.rows[1][2], 2); assert.equal(call({ action: "adclick", ad: "=x" }).error, "action");
for (const bad of ["__proto__", "constructor", "setup", "cleanup", "sendMailing"]) assert.equal(call({ action: bad }).error, "action");
assert.equal(call({ action: "save", session: s, prefs: [1] }).error, "size"); assert.equal(call({ action: "load", session: s.replace(/\.0\./, ".1.") }).error, "session");
const s2 = call({ action: "login", credential: fresh() }).session; assert(call({ action: "logoutAll", session: s2 }).ok); assert.equal(call({ action: "load", session: s }).error, "session"); assert.equal(call({ action: "load", session: s2 }).error, "session");
sheets.messages.rows[1][0] = new Date("2020-01-01"); const mc = sheets.messages.rows.length; ctx.cleanup(); assert.equal(sheets.messages.rows.length, mc - 1); assert.equal(sheets.users.rows.length, 2);
const s3 = call({ action: "login", credential: fresh() }).session; assert(call({ action: "delete", session: s3 }).ok); assert.equal(call({ action: "load", session: s }).error, "session"); assert.equal(sheets.users.rows.length, 1);

// מייל
const msg = (subject, body = "", o = {}) => ({ getDate: () => o.date || new Date(), getFrom: () => o.from || "דוד <d@e.co>", getTo: () => o.to || "owner+info@x.co", getCc: () => "", getHeader: (h) => (o.h || {})[h] || "", getSubject: () => subject, getPlainBody: () => body });
const send = (...m) => { mails.length = 0; delete props.MAIL_SINCE; inbox = [{ getMessages: () => m, addLabel() {} }]; ctx.answerMails(); return mails.map((x) => x.body); };
let a = send(msg("ירושלים אופטיקה"))[0]; assert.match(a, /נמצאו \d+ חנויות/); console.log(a.slice(0, 420), "\n...\n");
assert.match(send(msg("כספא בני ברק נעליים"))[0], /כספא-תומכי תורה/); assert.match(send(msg("13 אבניו"))[0], /אבניו/);
assert.match(send(msg("שאלה", "קהילות קארד ירושלים\n\nבתאריך יום א כתב:\n> משהו"))[0], /נמצאו \d+/); assert.match(send(msg("נדרים קארד"))[0], /תלויות בהחלטת הקופה/); assert.match(send(msg(""))[0], /איך שואלים/);
assert.equal(send(msg("ירושלים", "", { from: "no-reply@x.co" }), msg("ירושלים", "", { h: { "Auto-Submitted": "auto-replied" } }), msg("ירושלים", "", { to: "owner@x.co" }), msg("ירושלים", "", { date: new Date(Date.now() - 9e6) })).length, 0);
mails.length = 0; ctx.answerMails(); assert.equal(mails.length, 0, "לא עונה פעמיים");

// טלפון
fs.writeFileSync("/tmp/phone.test.mjs", fs.readFileSync(root + "deploy/phone.js", "utf8")); const { phoneAnswer } = await import("/tmp/phone.test.mjs");
const ph = (p) => { const r = phoneAnswer(db, { ApiExtension: "5", ...p }); for (const m of r.replace(/^(read|id_list_message|go_to_folder)=/, "").split("=")[0].split(".")) assert(!/["'&|]/.test(m) && !/-/.test(m.replace(/^[tg]-/, "")), m); assert(!/t-(\.|=|$)/.test(r), "קטע ריק: " + r.slice(0, 200)); return r; };
assert.match(ph({}), /^read=t-.*=mode,no,1,1,10,No,no,no,,1\.2\.3,3,Ok,none$/); assert.match(ph({ mode: "1" }), /=store,no,voice$/);
console.log(ph({ mode: "1", store: "אבניו" }).slice(0, 400)); assert.match(ph({ mode: "2" }), /=city,no,2/); assert.match(ph({ mode: "2", city: "01" }), /=sup,/); assert.match(ph({ mode: "2", city: "01", sup: "00" }), /=card,/);
assert.match(ph({ mode: "2", city: "01", sup: "00", card: "00", p0: "3" }), /=p1,/);
const worker = (await import("/tmp/phone.test.mjs")).default, W = (u, o) => worker.fetch(new Request(u, o), { KEY: "k" }); globalThis.fetch = async () => ({ json: async () => db });
assert.equal((await W("https://w/?mode=1")).status, 403); assert.equal((await W("https://w/", { method: "PUT" })).status, 405); assert.match(await (await W("https://w/?key=k")).text(), /=mode,/);
const q = { mode: "2", city: "01", sup: "00", card: "00" }; assert.match(ph(q), /=p0,/); assert.match(ph({ ...q, p0: "1" }), /=p1,/); assert.equal(ph({ ...q, p0: "2" }), "go_to_folder=/5"); assert.match(ph({ ...q, p0: "none" }), /g-hangup$/);
assert.match(ph({ mode: "2", city: "99" }), /g-hangup$/); const ned = db.cards.filter((c) => c.n || c.note).findIndex((c) => c.id === "nedarim") + 1; assert.match(ph({ mode: "3", info: String(ned).padStart(2, "0") }), /תלויות בהחלטת הקופה/);
console.log("server, mail, phone: OK");
