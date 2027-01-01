"""meta/updates.json: the last day each list was read successfully from its issuer (shown on the site)."""
import datetime, json, pathlib
try:
    from zoneinfo import ZoneInfo
    TODAY = datetime.datetime.now(ZoneInfo("Asia/Jerusalem")).date()
except Exception:
    TODAY = datetime.date.today()
ROOT = pathlib.Path(__file__).resolve().parent.parent
FILE = ROOT / "meta" / "updates.json"
RESULT = ROOT / "raw" / "result.json"  # written by the fetch step: {source: "ok" | reason}


def read(path):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def set_result(name, value):
    d = read(RESULT); d[name] = value
    RESULT.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
