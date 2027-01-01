"""Remember when each store first appeared on each card (meta/first_seen.json), for the "new" tag.
The first list of a card, or a list that changed almost entirely, is a baseline and is not "new"."""
import datetime, json
from enrich import ROOT, SEEN, key

seen = json.loads(SEEN.read_text(encoding="utf-8")) if SEEN.exists() else {}
today = datetime.date.today().isoformat()
for f in sorted((ROOT / "data").glob("*.json")):
    names = {key(r["name"]) for r in json.loads(f.read_text(encoding="utf-8"))}
    known = seen.get(f.stem)
    new = names - set(known or {})
    baseline = known is None or len(new) > max(10, 0.3 * len(names))
    known = known or {}
    known.update({n: "" if baseline else today for n in new})
    seen[f.stem] = dict(sorted(known.items()))
    print(f.stem, len(names), "new:", 0 if baseline else len(new))
SEEN.parent.mkdir(exist_ok=True)
SEEN.write_text(json.dumps(seen, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
