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
