"""Build the site from src/index.html and data/*.json.

Outputs:
  dist/index.html                 full page for GitHub Pages (libraries from CDN)
  dist/kartisiya-offline.html     one self-contained file, works without internet
  dist/artifact.html              page fragment for the claude.ai preview
"""
import datetime
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = (ROOT / "src" / "index.html").read_text(encoding="utf-8")
DIST = ROOT / "dist"
DIST.mkdir(exist_ok=True)

CDN = (
    '<script src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.mini.min.js"></script>\n'
    '<script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>\n'
    '<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>\n'
)
VENDOR = ["xlsx.mini.min.js", "html2canvas.min.js", "jspdf.umd.min.js"]
ORDER = ["avrech", "yachdav", "kehilot", "kaspa", "gifta", "goldcard", "cardshop"]


def safe(js: str) -> str:
    # raw control bytes (e.g. ESC inside a regex in SheetJS) become escape sequences
    return js.replace("</script", "<\\/script").replace("\x1b", "\\x1b")


def data_tags() -> str:
    files = sorted((ROOT / "data").glob("*.json"), key=lambda p: (ORDER.index(p.stem) if p.stem in ORDER else 99, p.stem))
    tags = []
    for f in files:
        rows = json.loads(f.read_text(encoding="utf-8"))
        tags.append(f'<script type="application/json" id="data-{f.stem}">{safe(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))}</script>')
    return "\n".join(tags)


def full_doc(body: str) -> str:
    return (
        '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
        "<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}"
        "body{margin:0;font-size:14px}img{max-width:100%}[hidden]{display:none!important}</style>"
        f"</head><body>\n{body}\n</body></html>\n"
    )


data = data_tags()
online = SRC.replace("<!--DATA-->", data).replace("<!--LIBS-->", CDN)
built = datetime.date.today().strftime("%d.%m.%Y")
inline = "".join(f"<script>{safe((ROOT / 'vendor' / v).read_text(encoding='utf-8'))}</script>\n" for v in VENDOR)
offline = SRC.replace("<!--DATA-->", data).replace(
    "<!--LIBS-->", f'<script>window.KARTISIYA_OFFLINE=true;window.KARTISIYA_BUILT="{built}";</script>\n' + inline
)

(DIST / "index.html").write_text(full_doc(online), encoding="utf-8")
(DIST / "artifact.html").write_text(online, encoding="utf-8")
(DIST / "kartisiya-offline.html").write_text(full_doc(offline), encoding="utf-8")
for name in ("index.html", "kartisiya-offline.html", "artifact.html"):
    print(name, round((DIST / name).stat().st_size / 1024), "KB")
