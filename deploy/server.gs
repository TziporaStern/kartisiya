/**
 * השרת של כרטיסיה (Google Apps Script): חשבונות, פניות, דיוור באישור ומענה אוטומטי במייל.
 * ההתקנה: docs/SETUP.md. את הקובץ המוכן להדבקה לוקחים מ-deploy/server.gs (נוצר בבנייה).
 *
 * מאפייני סקריפט: GOOGLE_CLIENT_ID (חובה לכניסה), OWNER_EMAIL (לאן מגיעות פניות), INFO_ALIAS (כתובת המענה האוטומטי, רשות).
 */
var SITE_URL = "https://tziporastern.github.io/kartisiya/";
var USERS = ["sub", "email", "name", "marketing", "consentAt", "consentText", "changedAt", "prefs", "createdAt", "unsub"];

function prop(k) { return PropertiesService.getScriptProperties().getProperty(k) || ""; }
function setProp(k, v) { PropertiesService.getScriptProperties().setProperty(k, v); }

/** להריץ פעם אחת, ידנית. */
function setup() {
  if (!prop("SECRET")) setProp("SECRET", Utilities.getUuid() + Utilities.getUuid());
  if (!prop("OWNER_EMAIL")) setProp("OWNER_EMAIL", Session.getEffectiveUser().getEmail());
  if (!prop("SHEET_ID")) {
    var ss = SpreadsheetApp.create("כרטיסיה - משתמשים ופניות");
    ss.getSheets()[0].setName("users").appendRow(USERS);
    ss.insertSheet("messages").appendRow(["date", "type", "name", "email", "text", "status"]);
    ss.insertSheet("mailing").appendRow(["נושא", "תוכן", "סטטוס (לכתוב: לשליחה)", "נשלחו עד שורה"]);
    setProp("SHEET_ID", ss.getId());
  }
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  if (prop("INFO_ALIAS")) ScriptApp.newTrigger("answerMails").timeBased().everyMinutes(5).create();
  console.log("מוכן. הגיליון: https://docs.google.com/spreadsheets/d/" + prop("SHEET_ID"));
}
function sheet(name) { return SpreadsheetApp.openById(prop("SHEET_ID")).getSheetByName(name); }
/** טקסט ממשתמשים לא יהפוך לנוסחה בגיליון */
function cell(v) { v = String(v == null ? "" : v); return /^[=+\-@\t\r]/.test(v) ? "'" + v : v; }
function cut(v, n) { return String(v == null ? "" : v).slice(0, n); }

function doPost(e) {
  var out;
  try {
    if (!e.postData || e.postData.contents.length > 60000) throw new Error("size");
    var d = JSON.parse(e.postData.contents), f = { login: login, load: load, save: save, consent: consent, "delete": remove, message: message }[d.action];
    if (!f) throw new Error("action");
    out = f(d); out.ok = true;
  } catch (err) {
    var known = ["session", "busy", "size", "action", "token", "empty"];
    if (known.indexOf(err.message) < 0) console.error(err.stack || err);
    out = { ok: false, error: known.indexOf(err.message) >= 0 ? err.message : "server" };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- חשבונות ---------- */
function sign(text) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(text, prop("SECRET"))); }
function makeSession(sub) { var b = sub + "." + (Date.now() + 180 * 864e5); return b + "." + sign(b); }
function subOf(session) {
  var p = String(session || "").split(".");
  if (p.length !== 3 || sign(p[0] + "." + p[1]) !== p[2] || +p[1] < Date.now()) throw new Error("session");
  return p[0];
}
function checkToken(credential) {
  var r = UrlFetchApp.fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(cut(credential, 4000)), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error("token");
  var t = JSON.parse(r.getContentText());
  if (!prop("GOOGLE_CLIENT_ID") || t.aud !== prop("GOOGLE_CLIENT_ID") || ["accounts.google.com", "https://accounts.google.com"].indexOf(t.iss) < 0 || +t.exp * 1000 < Date.now() || String(t.email_verified) !== "true") throw new Error("token");
  return t;
}
function locked(f) { var l = LockService.getScriptLock(); if (!l.tryLock(15000)) throw new Error("busy"); try { return f(); } finally { l.releaseLock(); } }
function findUser(sub) {
  var s = sheet("users"), v = s.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).replace(/^u/, "") === sub) { var u = { row: i + 1 }; USERS.forEach(function (k, j) { u[k] = v[i][j]; }); return u; }
  return null;
}
function writeUser(u) { var row = USERS.map(function (k) { return k === "sub" ? "u" + String(u.sub).replace(/^u/, "") : typeof u[k] === "boolean" || typeof u[k] === "number" ? u[k] : cell(u[k]); }); var s = sheet("users"); if (u.row) s.getRange(u.row, 1, 1, row.length).setValues([row]); else s.appendRow(row); }
function prefsOf(u) { try { return u.prefs ? JSON.parse(u.prefs) : null; } catch (e) { return null; } }
function setConsent(u, yes, text) { u.marketing = !!yes; u.consentAt = new Date().toISOString(); u.consentText = yes ? cut(text, 300) : "בוטל"; }

function login(d) {
  var t = checkToken(d.credential);
  return locked(function () {
    var u = findUser(t.sub) || { sub: t.sub, createdAt: new Date().toISOString(), marketing: false, changedAt: 0, prefs: "", unsub: Utilities.getUuid() };
    u.email = t.email; u.name = cut(t.name || t.email, 80);
    if (d.marketing) setConsent(u, true, d.consentText); // כניסה חוזרת בלי סימון אינה מבטלת הסכמה קיימת
    writeUser(u);
    return { name: u.name, email: u.email, session: makeSession(t.sub), marketing: u.marketing === true, prefs: prefsOf(u), changedAt: +u.changedAt || 0 };
  });
}
function user(d) { var u = findUser(subOf(d.session)); if (!u) throw new Error("session"); return u; }
function load(d) { var u = user(d); return { marketing: u.marketing === true, prefs: prefsOf(u), changedAt: +u.changedAt || 0 }; }
function save(d) {
  var p = JSON.stringify(d.prefs || {}); if (p.length > 45000) throw new Error("size");
  return locked(function () { var u = user(d); u.prefs = p; u.changedAt = Math.min(+d.changedAt || 0, Date.now()); writeUser(u); return {}; });
}
function consent(d) { return locked(function () { var u = user(d); setConsent(u, d.marketing, d.consentText); writeUser(u); return {}; }); }
function remove(d) { return locked(function () { var u = user(d); sheet("users").deleteRow(u.row); return {}; }); }

/* ---------- פניות ---------- */
function message(d) {
  if (d.hp) return {}; // מלכודת לרובוטים
  var text = cut(d.text, 5000).trim(); if (!text) throw new Error("empty");
  var c = CacheService.getScriptCache(), k = "m" + Math.floor(Date.now() / 6e5), n = +c.get(k) || 0;
  if (n >= 20) throw new Error("busy"); c.put(k, String(n + 1), 900);
  var mail = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(d.email || "") ? cut(d.email, 200) : "";
  locked(function () { sheet("messages").appendRow([new Date(), cell(cut(d.typeName, 60)), cell(cut(d.name, 80)), cell(mail), cell(text), "חדש"]); });
  try {
    var o = { to: prop("OWNER_EMAIL"), subject: "כרטיסיה: " + cut(d.typeName, 60).replace(/[\r\n]/g, " "), body: text + "\n\nשם: " + (cut(d.name, 80) || "-") + "\nדוא\"ל: " + (mail || "-"), name: "כרטיסיה" };
    if (mail) o.replyTo = mail; MailApp.sendEmail(o);
  } catch (err) { console.error("הפנייה נשמרה בגיליון, אבל ההתראה במייל נכשלה: " + err); }
  return {};
}

/* ---------- דיוור: רק למי שאישר ---------- */
/** שולח את השורה הראשונה בגיליון mailing שהסטטוס שלה "לשליחה". מריצים ידנית. אם נגמרה המכסה היומית, מריצים שוב מחר. */
function sendMailing() {
  var s = sheet("mailing"), rows = s.getDataRange().getValues(), web = ScriptApp.getService().getUrl();
  for (var i = 1; i < rows.length; i++) {
    if (rows[i][2] !== "לשליחה") continue;
    var users = sheet("users").getDataRange().getValues(), sent = rows[i][3] ? JSON.parse(rows[i][3]) : [];
    for (var j = 1; j < users.length; j++) {
      var u = {}; USERS.forEach(function (k, n) { u[k] = users[j][n]; });
      if (u.marketing !== true || sent.indexOf(u.unsub) >= 0) continue;
      if (MailApp.getRemainingDailyQuota() < 10) { console.log("המכסה היומית נגמרה. להריץ שוב מחר"); return; }
      MailApp.sendEmail({ to: u.email, name: "כרטיסיה", subject: "פרסומת: " + rows[i][0], body: rows[i][1] + "\n\n--\nכרטיסיה, " + SITE_URL + "\nליצירת קשר: " + prop("OWNER_EMAIL") + "\nקיבלתם את המייל כי אישרתם קבלת עדכונים ופרסומות.\nלהסרה: " + web + "?unsub=" + u.unsub });
      sent.push(u.unsub); s.getRange(i + 1, 4).setValue(JSON.stringify(sent));
    }
    s.getRange(i + 1, 3).setValue("נשלח " + new Date().toLocaleDateString("he-IL")); return;
  }
  console.log("אין שורה בסטטוס: לשליחה");
}
function page(html) { return HtmlService.createHtmlOutput('<div dir="rtl" style="font:18px Arial;max-width:480px;margin:60px auto;text-align:center">' + html + "</div>").setTitle("כרטיסיה"); }
function doGet(e) {
  var id = String((e.parameter || {}).unsub || "");
  if (!/^[\w-]{36}$/.test(id)) return page('<a href="' + SITE_URL + '">לאתר כרטיסיה</a>');
  // סורקי קישורים פותחים קישורים לבד, ולכן ההסרה עצמה בלחיצה
  if (e.parameter.yes !== "1") return page('להסיר את הכתובת מהעדכונים והפרסומות?<br><br><a target="_top" href="' + ScriptApp.getService().getUrl() + "?unsub=" + id + '&yes=1">כן, להסיר</a>');
  locked(function () {
    var v = sheet("users").getDataRange().getValues();
    for (var i = 1; i < v.length; i++) if (v[i][9] === id) { var u = { row: i + 1 }; USERS.forEach(function (k, j) { u[k] = v[i][j]; }); setConsent(u, false); writeUser(u); }
  });
  return page("הוסרתם מרשימת התפוצה.");
}

/* ---------- מענה אוטומטי במייל ---------- */
/** עונה רק למיילים שנשלחו אל INFO_ALIAS. שאר התיבה אינה נקראת. */
function answerMails() {
  var alias = prop("INFO_ALIAS").toLowerCase(); if (!alias) return;
  var lock = LockService.getScriptLock(); if (!lock.tryLock(1000)) return;
  try {
    var label = GmailApp.getUserLabelByName("כרטיסיה-נענה") || GmailApp.createLabel("כרטיסיה-נענה"), since = +prop("MAIL_SINCE") || Date.now() - 36e5, newest = since, db = null;
    GmailApp.search("to:" + alias + " newer_than:2d -in:spam", 0, 30).reverse().forEach(function (th) {
      th.getMessages().forEach(function (m) {
        var at = m.getDate().getTime(); if (at <= since) return; newest = Math.max(newest, at);
        var from = m.getFrom().replace(/^.*<|>.*$/g, "").trim().toLowerCase();
        if ((m.getTo() + "," + m.getCc()).toLowerCase().indexOf(alias) < 0 || from === alias || from === Session.getEffectiveUser().getEmail().toLowerCase()) return;
        if (/no-?reply|mailer-daemon|postmaster|bounce/.test(from) || /^(?!no$).+/i.test(m.getHeader("Auto-Submitted") || "") || m.getHeader("List-Id") || /bulk|list|junk/i.test(m.getHeader("Precedence") || "")) return;
        var c = CacheService.getScriptCache(), k = "r" + Utilities.base64EncodeWebSafe(from), n = +c.get(k) || 0;
        if (n >= 15 || MailApp.getRemainingDailyQuota() < 15) return; c.put(k, String(n + 1), 21600);
        db = db || JSON.parse(UrlFetchApp.fetch(SITE_URL + "search.json").getContentText());
        var a = mailAnswer(db, m.getSubject(), m.getPlainBody());
        MailApp.sendEmail({ to: from, name: "כרטיסיה", subject: "Re: " + (m.getSubject() || "כרטיסיה"), body: a });
        th.addLabel(label);
      });
    });
    setProp("MAIL_SINCE", String(newest));
  } finally { lock.releaseLock(); }
}
function firstLines(body) {
  return String(body || "").split(/\r?\n/).filter(function (l) { return !/^\s*>/.test(l); }).join("\n").split(/\n\s*(?:--\s*$|בתאריך |‫בתאריך |On .+wrote:|נשלח מ|Sent from|-{5,})/m)[0].slice(0, 300);
}
function mailAnswer(db, subject, body) {
  var help = "איך שואלים? כותבים בנושא המייל עיר, כרטיס, תחום או שם חנות, בכל צירוף. לדוגמה:\n  ירושלים אופטיקה\n  כספא בני ברק נעליים\n  קהילות קארד ירושלים\n\nהכרטיסים: " + db.cards.filter(function (c) { return c.n; }).map(function (c) { return c.name; }).join(", ") + "\nהתחומים: " + db.sups.map(function (s) { return s[1]; }).join(", ");
  var foot = "\n\n--\nכרטיסיה, " + SITE_URL + "\nהתשובה נשלחה אוטומטית. יש לוודא את ההנחה והתנאים מול בית העסק.";
  var q = parseQuery(subject, db), none = function (x) { return !x.city && !x.cards.length && !x.sups.length && !x.words.length; };
  var r = none(q) ? [] : searchStores(db, q);
  if (!r.length) { var q2 = parseQuery(firstLines(body), db); if (!none(q2)) { var r2 = searchStores(db, q2); if (!r2.length && (q2.city || q2.cards.length || q2.sups.length)) { q2.words = []; r2 = searchStores(db, q2); } if (r2.length) { q = q2; r = r2; } } }
  var note = q.cards.map(function (id) { var c = db.cards.filter(function (x) { return x.id === id; })[0]; return c.note ? c.name + ": " + c.note : ""; }).filter(String).join("\n");
  if (!r.length) return "שלום,\n\n" + (note ? note + "\n\n" : none(q) ? "" : "לא מצאנו חנויות לפי הבקשה. אפשר לנסות פחות מילים.\n\n") + help + foot;
  var names = cardNames(db), max = 40;
  return "שלום,\n\nנמצאו " + r.length + " חנויות" + (r.length > max ? ", ואלה " + max + " הראשונות" : "") + ":\n\n" + (note ? note + "\n\n" : "") + r.slice(0, max).map(function (s) {
    var where = q.city || (s.cities.length > 3 ? s.cities.length + " ערים" : s.cities.join(", "));
    return "• " + s.name + (where ? " (" + where + ")" : "") + "\n  " + s.offers.map(function (o) { return names[o.card] + " - " + o.text; }).join(" | ") + (s.cities.length < 2 && s.address ? "\n  " + s.address : "") + (s.phone && s.phone.length < 30 ? "\n  טלפון: " + s.phone : "");
  }).join("\n") + "\n\n" + help + foot;
}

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
    var g = by[n]; if (!g) { g = by[n] = { name: r[0], cities: [], offers: [], best: 0, address: "", phone: "" }; out.push(g); }
    r[2].forEach(function (c) { if (g.cities.indexOf(c) < 0) g.cities.push(c); });
    if (!g.offers.some(function (o) { return o.card === r[1] && o.text === r[4]; })) g.offers.push({ card: r[1], text: r[4], disc: r[3] });
    g.best = Math.max(g.best, r[3]); g.address = g.address || r[6]; g.phone = g.phone || r[7];
  });
  return out.sort(function (a, b) { return b.best - a.best || a.name.localeCompare(b.name, "he"); });
}
function cardNames(db) { var m = {}; db.cards.forEach(function (c) { m[c.id] = c.name; }); return m; }
