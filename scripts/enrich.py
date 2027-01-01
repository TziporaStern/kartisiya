"""Shared fields that are computed at build time: subject areas (sups) and "new store" dates (since)."""
import collections, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SEEN = ROOT / "meta" / "first_seen.json"

SUPS = [
    ("fashion", "ביגוד ואופנה", r"ביגוד|אופנ|הלבש|בגדי|כובע|מטפח|חלוק|אקססור|חליפ|תיק|ארנק|גרב|פיג'|ג'נטלמן|חולצ"),
    ("shoes", "נעליים", r"נעל|הנעל"),
    ("kids", "ילדים ותינוקות", r"ילד|תינוק|צעצוע|עגל|קידס|בייבי|טויס"),
    ("food", "מזון ומסעדות", r"מזון|אוכל|סופר|מסעד|קונדיט|מאפ|מעדני|יין|יינות|משקא|קייטרינג|בשר|דגים|פירות|פיצ|קפה|אפיה|מרקט|קפוא|גריל|פלאפל|שוקולד|ממתק"),
    ("home", "כלי בית ונדוניה", r"כלי בית|נדוני|מצע|טקסטיל|בדים|טמבור|מתנות|כלבו|כל בו|חד פעמ|לבית"),
    ("electric", "חשמל וסלולר", r"חשמל|אלקטרונ|סלולר|פלאפונ|מחשב|צילום|שבת למקרר"),
    ("optic", "אופטיקה", r"אופטי|משקפ|אופטיק"),
    ("jewel", "תכשיטים ושעונים", r"תכשיט|שעונ|יהלו"),
    ("judaica", "יודאיקה וספרים", r"יודאיק|קדושה|ספרים|ספרי |כלי כסף|סת.ם"),
    ("health", "בריאות וטיפוח", r"מרקח|בתי טבע|קוסמט|בשמ|בושם|שיני|מרפא|טיפוח|פאה|פאות|פארם"),
    ("house", "ריהוט ושיפוץ", r"ריהוט|רהיט|מטבח|בנין|בניין|ריצוף|אדריכל|עיצוב הבית|עיצוב פנים|לבית ולגן|קרמיק|תאורה"),
    ("office", "כתיבה ומשרד", r"כתיבה|משרד|דפוס|טונר"),
    ("car", "רכב ותחבורה", r"רכב|צמיג|מוסך|תחבורה"),
    ("fun", "פנאי ואירועים", r"אולם|פנאי|תייר|מלון|נופש|אירוע|עיצובי פירות"),
]
GENERIC = re.compile(r"^(כללי|רשתות מכבדות|אחר|שונות|)$")


def key(name):
    k = re.sub(r"[\"'״׳`\-–—.,()|/&+!\s]", "", str(name or "").lower())
    return re.sub(r"^(\d+)(\D.*)$", r"\2\1", k)  # "13 אבניו" and "אבניו 13" are one store


def match(text):
    return [i for i, _, rx in SUPS if re.search(rx, text)]


def add_sups(rows):
    store = collections.defaultdict(list)
    for r in rows:
        cats = [c for c in (r.get("category"), r.get("subcategory")) if c and not GENERIC.match(c)]
        r["sups"] = match(" ".join(cats))
        for s in r["sups"]:
            if s not in store[key(r["name"])]:
                store[key(r["name"])].append(s)
    for r in rows:  # lists without categories: what other cards say about the store, then its name
        if not r["sups"]:
            r["sups"] = store.get(key(r["name"])) or match(r["name"]) or ["other"]


def add_since(rows):
    seen = json.loads(SEEN.read_text(encoding="utf-8")) if SEEN.exists() else {}
    for r in rows:
        d = seen.get(r["card"], {}).get(key(r["name"]))
        if d:
            r["since"] = d
