"""raw/ -> data/*.json. Each source stands alone: one that fails, or comes out much smaller than before, keeps its previous data.
Every result is cleaned and checked before it is saved, because the lists come from outside.
Avrech: raw/avrech.pdf, the list from the issuer's email (put there by tools/gmail_sync.gs or by hand)."""
import json, pathlib, re, subprocess, sys, tempfile
from parse_feed import parse as parse_feed
from status import FILE, RESULT, TODAY, read

ROOT = pathlib.Path(__file__).resolve().parent.parent
S, RAW, DATA = ROOT / "scripts", ROOT / "raw", ROOT / "data"
CONF = json.loads((ROOT / "sources.json").read_text(encoding="utf-8"))
FEEDS = CONF.get("feeds", {})
py = [sys.executable, "-I"]
fetched, updated, failed = read(RESULT), read(FILE), []
TEXT = {"id", "card", "name", "category", "subcategory", "city", "region", "address", "phone", "email", "discountText", "type", "offer", "terms", "method", "regulations", "source", "logo", "site"}


def clean(rows, card):
    out = []
    for r in rows:
        o = {}
        for k, v in r.items():
            if k in TEXT:
                v = re.sub(r"[\x00-\x08\x0b-\x1f\x7f<>\u202a-\u202e\u2066-\u2069]", "", str(v or "")).strip()[:3000]
                if k in ("regulations", "source", "logo", "site") and not re.match(r"https://[^\s\"'<>]+$", v):
                    v = ""
            elif k == "discount":
                v = v if isinstance(v, (int, float)) and 0 <= v <= 90 else 0
            elif k in ("cities", "prices"):
                v = [re.sub(r"[\x00-\x1f<>]", "", str(x))[:300] for x in v][:400]
            elif k not in ("num", "demo"):
                continue
            o[k] = v
        if o.get("name") and o.get("card") == card:
            out.append(o)
    return out


def save(card, rows):
    target = DATA / f"{card}.json"
    rows, prev = clean(rows, card), json.loads(target.read_text(encoding="utf-8")) if target.exists() else []
    if not rows or len(rows) < len(prev) * 0.5:
        raise ValueError(f"only {len(rows)} rows (previously {len(prev)})")
    target.write_text(json.dumps(rows, ensure_ascii=False, indent=0), encoding="utf-8")
    print(card, len(rows))


def source(card, job):
    if fetched and fetched.get(card) != "ok":
        failed.append(card); return
    try:
        save(card, job())
        if fetched:
            updated[card] = TODAY.isoformat()
    except Exception as e:
        failed.append(card); print(f"::warning::{card}: not updated, keeping the previous list. {e}")


def run(script, *args):
    subprocess.run(py + [str(S / script), *map(str, args)], check=True)


with tempfile.TemporaryDirectory() as t:
    tmp = pathlib.Path(t)

    def yachdav():
        for pdf in sorted((RAW / "yachdav").glob("*.pdf")):
            run("pdf_tables.py", pdf, pdf.with_suffix(".json"))
        run("parse_yachdav.py", RAW / "yachdav", tmp / "yachdav.json"); return json.loads((tmp / "yachdav.json").read_text(encoding="utf-8"))

    def kehilot():
        run("parse_kehilot.py", RAW / "kehilot" / "benefits.json", tmp / "kehilot.json"); return json.loads((tmp / "kehilot.json").read_text(encoding="utf-8"))

    def more(card):
        run("parse_more.py", card, tmp / f"{card}.json"); return json.loads((tmp / f"{card}.json").read_text(encoding="utf-8"))

    for card, feed in FEEDS.items():
        source(card, lambda: parse_feed(RAW / "feeds" / f"{card}.{feed.get('format', 'csv')}", card, feed.get("source", "")))
    for card, job in {"yachdav": yachdav, "kehilot": kehilot, **{c: (lambda c=c: more(c)) for c in ("kaspa", "gifta", "goldcard", "cardshop")}}.items():
        if card not in FEEDS and (fetched or (RAW / card).exists() or (RAW / f"{card}.json").exists()):
            source(card, job)

    pdf = RAW / "avrech.pdf"
    if pdf.exists():
        try:
            run("pdf_tables.py", pdf, tmp / "t.json"); run("parse_avrech.py", tmp / "t.json", tmp / "avrech.json")
            save("avrech", json.loads((tmp / "avrech.json").read_text(encoding="utf-8")))
        except Exception as e:
            print(f"::warning::avrech: not updated, keeping the previous list. {e}")

updated["run"] = TODAY.isoformat()
if fetched:
    FILE.write_text(json.dumps(updated, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
old = [c for c in failed if (TODAY - __import__("datetime").date.fromisoformat(updated.get(c, TODAY.isoformat()))).days >= 3]
(RAW / "stale.txt").write_text("\n".join(old), encoding="utf-8")
print("failed:", failed, "stale:", old)
