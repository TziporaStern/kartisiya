"""Download the raw source files into raw/ (nightly GitHub Action). Runs without any write permission.
Kaspa, Gifta, Gold Card and Card-Shop load their lists inside the page, so they go through a browser
(scripts/fetch_browser.js, Playwright). A source that fails keeps its previous file and never stops the others."""
import json, subprocess
from status import ROOT, set_result, RESULT

RAW = ROOT / "raw"
(RAW / "yachdav").mkdir(parents=True, exist_ok=True); (RAW / "kehilot").mkdir(parents=True, exist_ok=True); (RAW / "feeds").mkdir(parents=True, exist_ok=True)
S = json.loads((ROOT / "sources.json").read_text(encoding="utf-8"))
RESULT.unlink(missing_ok=True)


def get(url, out, magic=None):
    if not url.startswith("https://"):
        raise ValueError("only https")
    tmp = out.with_name(out.name + ".part")
    subprocess.run(["curl", "-sSfL", "--proto", "=https", "--proto-redir", "=https", "--retry", "3", "--retry-delay", "20", "--max-filesize", "40000000", "-m", "120",
                    "-A", "Mozilla/5.0 (kartisiya data updater)", "-o", str(tmp), "--", url], check=True)
    if magic and not tmp.read_bytes()[:len(magic)] == magic:
        tmp.unlink(); raise ValueError("unexpected file type")
    tmp.replace(out)


def source(name, job):
    try:
        job(); set_result(name, "ok"); print(name, "ok")
    except Exception as e:
        set_result(name, type(e).__name__); print(f"::warning::{name}: not updated, keeping the previous list. {e}")


def yachdav():
    for name, fid in S["yachdav"]["files"].items():
        get(f"https://drive.usercontent.google.com/download?id={fid}&export=download&confirm=t", RAW / "yachdav" / f"{name}.pdf", b"%PDF-")


source("kehilot", lambda: get(S["kehilot"]["url"], RAW / "kehilot" / "benefits.json"))
source("yachdav", yachdav)
for card, feed in S.get("feeds", {}).items():  # lists that an issuer maintains for us: docs/FEED.md
    source(card, lambda: get(feed["url"], RAW / "feeds" / f"{card}.{feed.get('format', 'csv')}"))
names = [n for n in ("kaspa", "gifta", "goldcard", "cardshop") if n not in S.get("feeds", {})]
if names:
    subprocess.run(["node", str(ROOT / "scripts" / "fetch_browser.js"), *names])
