"""raw/feeds/<card>.csv|json (a list the issuer maintains, docs/FEED.md) -> rows for data/<card>.json"""
import collections, csv, io, json, re

ALIAS = {"שם": "name", "שם העסק": "name", "שם החנות": "name", "name": "name", "עיר": "city", "city": "city", "כתובת": "address", "address": "address",
         "טלפון": "phone", "phone": "phone", "קטגוריה": "category", "category": "category", "הנחה": "discount", "אחוז הנחה": "discount", "discount": "discount",
         "תנאים": "terms", "terms": "terms", "תיאור": "offer", "offer": "offer", "פעיל": "active", "active": "active"}


def rows_of(path):
    text = path.read_text(encoding="utf-8-sig")
    if path.suffix == ".json":
        d = json.loads(text)
        return d if isinstance(d, list) else d.get("stores") or d.get("items") or []
    return list(csv.DictReader(io.StringIO(text)))


def parse(path, card, source=""):
    stores = collections.OrderedDict()
    for raw in rows_of(path):
        r = {ALIAS[str(k).strip().lower()]: str(v if v is not None else "").strip() for k, v in raw.items() if str(k).strip().lower() in ALIAS}
        if r.get("name") and r.get("active", "כן").lower() not in ("לא", "no", "false", "0"):
            stores.setdefault(r["name"], []).append(r)
    out = []
    for name, br in stores.items():
        cities = list(dict.fromkeys(b["city"] for b in br if b.get("city")))
        pct = sorted({float(x) for b in br for x in re.findall(r"\d+(?:\.\d+)?", b.get("discount", "")) if 0 < float(x) <= 90})
        num = lambda x: str(int(x)) if x == int(x) else str(x)
        text = "" if not pct else f"{num(pct[0])}%" if len(pct) == 1 else f"{num(pct[0])}%–{num(pct[-1])}%"
        o = dict(id=f"{card}-{len(out)}", card=card, name=name, category=next((b["category"] for b in br if b.get("category")), "כללי"),
                 city=cities[0] if len(cities) == 1 else (f"רשת · {len(cities)} ערים" if cities else ""), cities=cities,
                 address=" · ".join(b["address"] + (f" ({b['city']})" if len(cities) > 1 and b.get("city") else "") for b in br if b.get("address")),
                 phone=" / ".join(dict.fromkeys(b["phone"] for b in br if b.get("phone"))),
                 discount=(int(pct[-1]) if pct[-1] == int(pct[-1]) else pct[-1]) if pct else 0, discountText=text, type="הנחה" if pct else "מכבד",
                 offer=next((b["offer"] for b in br if b.get("offer")), f"{text} הנחה" if pct else "מכבד את הכרטיס"),
                 terms="; ".join(dict.fromkeys(b["terms"] for b in br if b.get("terms"))), method="תשלום בכרטיס", source=source)
        out.append({k: v for k, v in o.items() if v not in ("", [], None)})
    return out
