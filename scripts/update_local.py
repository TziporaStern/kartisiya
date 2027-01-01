"""Update Gold Card and Card-Shop from a personal computer (they do not always answer GitHub's servers).
Opens a visible browser, saves the lists on a new branch, pushes it and prints a link for opening a PR.
Never touches main.
Usage: python scripts/update_local.py [--no-push] [goldcard cardshop]"""
import datetime, pathlib, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
REPO = "https://github.com/TziporaStern/kartisiya"
for stream in (sys.stdout, sys.stderr):
    stream.reconfigure(encoding="utf-8")

def run(*cmd):
    subprocess.run(cmd, cwd=ROOT, check=True)
def out(*cmd):
    return subprocess.run(cmd, cwd=ROOT, check=True, capture_output=True, text=True, encoding="utf-8").stdout.strip()

names = [a for a in sys.argv[1:] if not a.startswith("--")] or ["goldcard", "cardshop"]
if out("git", "status", "--porcelain", "--untracked-files=no"):
    sys.exit("יש שינויים שלא נשמרו בתיקייה. שמרו אותם (commit) ונסו שוב.")

branch = "data-local-" + datetime.datetime.now().strftime("%Y%m%d-%H%M")
run("git", "fetch", "origin", "main")
run("git", "switch", "--no-track", "-c", branch, "origin/main")
if subprocess.run(["node", "scripts/fetch_browser.js", "--headed", *names], cwd=ROOT).returncode:
    sys.exit("אף רשימה לא התעדכנה. אפשר לנסות שוב מאוחר יותר.")
run(sys.executable, "-X", "utf8", "scripts/update_data.py")
run("git", "add", "data", "raw", "meta")
if not out("git", "diff", "--cached", "--name-only"):
    sys.exit("אין שינויים ברשימות.")
run("git", "commit", "-m", "עדכון נתונים מהמחשב: " + ", ".join(names))
if "--no-push" in sys.argv:
    print("נשמר בענף", branch)
else:
    run("git", "push", "-u", "origin", branch)
    print(f"\nלפתיחת PR: {REPO}/compare/{branch}?expand=1")
