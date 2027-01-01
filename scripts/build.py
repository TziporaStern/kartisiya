"""Build the site from src/index.html and data/*.json.

Outputs:
  dist/index.html                 full page for GitHub Pages, with a content security policy
  dist/admin.html                 ad management page
  dist/kartisiya-offline.html     one self-contained file, works without internet
  dist/artifact.html              page fragment for the claude.ai preview
  dist/search.json                compact index for the mail and phone services
  dist/sw.js, manifest, icons     installable app that also opens offline
  deploy/server.gs, deploy/phone.js  ready-to-paste server files (tools/core.js + source)
"""
import base64
import datetime
import hashlib
import json
import pathlib
import re
import shutil

import enrich

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = (ROOT / "src" / "index.html").read_text(encoding="utf-8")
DIST = ROOT / "dist"
DIST.mkdir(exist_ok=True)

VENDOR = ["xlsx.mini.min.js", "html2canvas.min.js", "jspdf.umd.min.js"]
ORDER = ["avrech", "yachdav", "kehilot", "kaspa", "gifta", "goldcard", "cardshop"]


def safe(js: str) -> str:
    # raw control bytes (e.g. ESC inside a regex in SheetJS) become escape sequences
    return js.replace("</script", "<\\/script").replace("\x1b", "\\x1b")


CONF = json.loads((ROOT / "sources.json").read_text(encoding="utf-8"))
HIDDEN, BETA = CONF.get("hidden", []), not CONF.get("launched", False)
DATA = {f.stem: json.loads(f.read_text(encoding="utf-8")) for f in sorted((ROOT / "data").glob("*.json"), key=lambda p: (ORDER.index(p.stem) if p.stem in ORDER else 99, p.stem)) if f.stem not in HIDDEN}
ROWS = [r for rows in DATA.values() for r in rows]
enrich.add_sups(ROWS)
enrich.add_since(ROWS)
SUPS = [[i, n] for i, n, _ in enrich.SUPS] + [["other", "כללי"]]


ALIASES = {"avrech": ["אברך"], "kaspa": ["כספא"], "kehilot": ["קהילות"], "goldcard": ["גולדקארד"], "cardshop": ["כארדשופ", "קארד שופ", "קארדשופ"], "nedarim": ["נדרים", "נדרים פלוס"], "gifta": ["גיפטה"]}
WORDS = {"fashion": ["בגדים", "ביגוד", "הלבשה"], "shoes": ["נעליים", "נעל"], "kids": ["צעצועים", "תינוק"], "food": ["אוכל", "סופר", "מכולת"], "home": ["מצעים", "מתנות"], "electric": ["פלאפונים", "מוצרי חשמל"], "optic": ["משקפיים"], "jewel": ["תכשיט", "שעון"], "judaica": ["תשמישי קדושה"], "health": ["בית מרקחת", "קוסמטיקה"], "house": ["רהיטים"], "office": ["כלי כתיבה"], "car": ["מוסך", "צמיגים"], "fun": ["אולמות"]}
ADS = json.loads((ROOT / "ads" / "ads.json").read_text(encoding="utf-8"))
up = ROOT / "meta" / "updates.json"
UPDATED = json.loads(up.read_text(encoding="utf-8")) if up.exists() else {}


def js(value) -> str:
    return safe(json.dumps(value, ensure_ascii=False, separators=(",", ":")))


def data_tags() -> str:
    news = json.loads((ROOT / "src" / "news.json").read_text(encoding="utf-8"))
    tags = [f"<script>window.KARTISIYA_SUPS={js(SUPS)};window.KARTISIYA_NEWS={js(news)};window.KARTISIYA_HIDDEN={js(HIDDEN)};window.KARTISIYA_BETA={js(BETA)};window.KARTISIYA_UPDATED={js(UPDATED)};window.KARTISIYA_ADS={js(ADS)};window.KARTISIYA_SMART={js({"aliases": ALIASES, "supWords": WORDS})};</script>"]
    return "\n".join(tags + [f'<script type="application/json" id="data-{k}">{js(rows)}</script>' for k, rows in DATA.items()])


def search_index() -> dict:
    """Compact data for tools/core.js. Card and city names are read from the site source, so they stay in one place."""
    alias = json.loads(re.search(r"const CITY_ALIAS=(\{.*?\});", SRC).group(1))
    city = lambda c: re.sub(r"^קרית ", "קריית ", alias.get(c.strip(), c.strip()))
    notes = {"nedarim": "החנויות תלויות בהחלטת הקופה או הארגון, והכרטיס יכול להיות מוגבל. לפני קנייה יש לברר בטלפון 03-3088822 או בעמדות נדרים פלוס."}
    cards = []
    for cid, name in re.findall(r'\{id:"(\w+)", name:"((?:[^"\\]|\\.)*)"', SRC):
        if cid in HIDDEN or not (cid in DATA or cid in notes):
            continue
        n = len({enrich.key(r["name"]) for r in DATA.get(cid, [])})
        cards.append({"id": cid, "name": name.split(" (")[0], "n": n, "aliases": ALIASES.get(cid, []), "note": notes.get(cid, "")})
    rows, count = [], {}
    for r in ROWS:
        cs = r.get("cities") or ([r["city"]] if r.get("city") and not r["city"].startswith("רשת") else [])
        cs = list(dict.fromkeys(city(c) for c in cs if c))
        for c in cs:
            count.setdefault(c, set()).add(enrich.key(r["name"]))
        disc = r.get("discount") or 0
        text = "מכבד את הכרטיס" if r["type"] == "מכבד" else f'{r.get("discountText") or (str(disc) + "%" if disc else r.get("offer", "הטבה"))}' + (" הנחה" if disc else "")
        rows.append([r["name"], r["card"], cs, disc, text, r["sups"], (r.get("address") or "") if len(cs) < 2 else "", r.get("phone") or ""])
    top = sorted((c for c in count if c != "קנייה באתר"), key=lambda c: -len(count[c]))
    return {"cities": sorted(count), "topCities": top[:30], "cards": cards, "sups": SUPS[:-1], "supWords": WORDS, "rows": rows}


SITE_URL = "https://tziporastern.github.io/kartisiya/"


def csp(html: str, connect=(), google=False) -> str:
    """Only scripts from this site, or inline scripts whose exact text was built here, can run."""
    hashes = {"'sha256-" + base64.b64encode(hashlib.sha256(t.encode()).digest()).decode() + "'" for t in re.findall(r"<script>(.*?)</script>", html, re.S)}
    g = "https://accounts.google.com/gsi/"
    rules = {
        "default-src": ["'none'"], "script-src": ["'self'", *sorted(hashes), *([g + "client"] if google else [])],
        "style-src": ["'self'", "'unsafe-inline'", *([g + "style"] if google else [])], "img-src": ["'self'", "data:", "blob:", "https:"], "font-src": ["'self'", "data:"],
        "connect-src": ["'self'", *connect, *([g] if google else [])], "frame-src": [g] if google else ["'none'"], "worker-src": ["'self'"], "manifest-src": ["'self'"],
        "object-src": ["'none'"], "base-uri": ["'none'"], "form-action": ["'self'"],
    }
    tag = '<meta http-equiv="Content-Security-Policy" content="' + "; ".join(k + " " + " ".join(v) for k, v in rules.items()) + '"><meta name="referrer" content="no-referrer">'
    return html.replace('<meta charset="utf-8">', '<meta charset="utf-8">' + tag, 1)


def full_doc(body: str, offline: bool = False) -> str:
    return (
        '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
        '<meta name="description" content="כל ההנחות של כרטיסי ההטבות והתלושים במקום אחד: חיפוש לפי כרטיס, עיר ותחום.">'
        + ('<meta name="robots" content="noindex">' if BETA else "") +
        f'<meta property="og:title" content="כרטיסיה"><meta property="og:description" content="כל ההנחות של הכרטיסים שלך, במקום אחד"><meta property="og:type" content="website"><meta property="og:url" content="{SITE_URL}"><meta property="og:image" content="{SITE_URL}og.png">'
        + ("" if offline else '<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png"><meta name="theme-color" content="#1c56b8">') +
        "<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}"
        "body{margin:0;font-size:14px}img{max-width:100%}[hidden]{display:none!important}</style>"
        f"</head><body>\n{body}\n</body></html>\n"
    )


part = lambda name: (ROOT / "src" / name).read_text(encoding="utf-8")
core = (ROOT / "tools" / "core.js").read_text(encoding="utf-8")
FONTS = re.search(r"/\*FONTS\*/\n(.*?)/\*END FONTS\*/", SRC, re.S).group(1)
PARTS = {"/*FEATURES_CSS*/": part("features.css"), "/*ADS_CSS*/": part("ads.css"), "/*SMART_CSS*/": part("smart.css"), "<!--FEATURES_HTML-->": part("features.html"),
         "/*ADS_JS*/": part("ads.js"), "/*CORE_JS*/": core, "/*FEATURES_JS*/": part("features.js"), "/*SMART_JS*/": part("smart.js")}
for mark, text in PARTS.items():
    assert SRC.count(mark) == 1, mark
    SRC = SRC.replace(mark, text)
data = data_tags()
online = SRC.replace("<!--DATA-->", data).replace("<!--LIBS-->", "")
built = datetime.date.today().strftime("%d.%m.%Y")
inline = "".join(f"<script>{safe((ROOT / 'vendor' / v).read_text(encoding='utf-8'))}</script>\n" for v in VENDOR)
offline = re.sub(r"url\((fonts/[\w.-]+)\)", lambda m: "url(data:font/woff2;base64," + base64.b64encode((ROOT / "assets" / m.group(1)).read_bytes()).decode() + ")", SRC)
offline = offline.replace("<!--DATA-->", data).replace(
    "<!--LIBS-->", f'<script>window.KARTISIYA_OFFLINE=true;window.KARTISIYA_BUILT="{built}";</script>\n' + inline
)
setting = lambda k: re.search(k + r': "([^"]*)"', SRC).group(1)
google, api = setting("googleClientId"), setting("apiUrl")
page = csp(full_doc(online), ["https://script.google.com", "https://script.googleusercontent.com"] if api else [], bool(google and api))

(DIST / "index.html").write_text(page, encoding="utf-8")
(DIST / "artifact.html").write_text(online, encoding="utf-8")
(DIST / "kartisiya-offline.html").write_text(full_doc(offline, True), encoding="utf-8")
admin = part("admin.html").replace("/*FONTS*/", FONTS).replace("/*ADS_CSS*/", part("ads.css")).replace("/*ADS_JS*/", part("ads.js"))
(DIST / "admin.html").write_text(csp('<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">' + admin.replace("</style>\n<header>", "</style></head><body>\n<header>", 1) + "</body></html>\n", ["https://api.github.com"]), encoding="utf-8")
for d, src in (("ads", ROOT / "ads"), ("vendor", ROOT / "vendor"), ("fonts", ROOT / "assets" / "fonts")):
    shutil.rmtree(DIST / d, ignore_errors=True)
    shutil.copytree(src, DIST / d, ignore=shutil.ignore_patterns("*.md", ".gitkeep"))
(DIST / "search.json").write_text(json.dumps(search_index(), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
(DIST / "manifest.webmanifest").write_text(json.dumps({
    "name": "כרטיסיה", "short_name": "כרטיסיה", "description": "כל ההנחות של הכרטיסים שלך, במקום אחד", "lang": "he", "dir": "rtl",
    "start_url": "./", "scope": "./", "display": "standalone", "background_color": "#f3f6fa", "theme_color": "#1c56b8",
    "icons": [{"src": f"icon-{n}.png", "sizes": f"{n}x{n}", "type": "image/png", "purpose": p} for n in (192, 512) for p in ("any", "maskable")]}, ensure_ascii=False), encoding="utf-8")
shutil.copy(ROOT / "src" / "sw.js", DIST / "sw.js")
for a in (ROOT / "assets").glob("*.png"):
    shutil.copy(a, DIST / a.name)
(ROOT / "deploy").mkdir(exist_ok=True)
for src, out in (("server.src.gs", "server.gs"), ("phone.src.js", "phone.js")):
    (ROOT / "deploy" / out).write_text((ROOT / "tools" / src).read_text(encoding="utf-8") + "\n" + core, encoding="utf-8")
for name in ("index.html", "kartisiya-offline.html", "artifact.html", "search.json"):
    print(name, round((DIST / name).stat().st_size / 1024), "KB")
