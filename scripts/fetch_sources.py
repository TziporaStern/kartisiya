"""Download the raw source files into raw/ (used by the weekly GitHub Action).
Kaspa, Gifta, Gold Card and Card-Shop load their lists inside the page, so they go through a browser
(scripts/fetch_browser.js, Playwright). A source that fails keeps its previous raw file."""
import json, pathlib, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW = ROOT / "raw"; (RAW / "yachdav").mkdir(parents=True, exist_ok=True); (RAW / "kehilot").mkdir(parents=True, exist_ok=True)
S = json.loads((ROOT / "sources.json").read_text(encoding="utf-8"))
def get(url, out):
    subprocess.run(["curl", "-sSfL", "-m", "90", "-A", "Mozilla/5.0 (kartisiya data updater)", "-o", str(out), url], check=True)
get(S["kehilot"]["url"], RAW / "kehilot" / "benefits.json")
for name, fid in S["yachdav"]["files"].items():
    get(f"https://drive.usercontent.google.com/download?id={fid}&export=download&confirm=t", RAW / "yachdav" / f"{name}.pdf")
# lists that load inside the page: real browser
r = subprocess.run(["node", str(ROOT / "scripts" / "fetch_browser.js")])
if r.returncode:
    print("::warning::none of the browser sources updated")
print("ok")
