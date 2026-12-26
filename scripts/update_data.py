"""raw/ -> data/*.json for the sources that update automatically
(Yachdav, Kehilot Card, Kaspa, Gifta, Gold Card, Card-Shop).
Avrech: raw/avrech.pdf, the list from the issuer's email (put there by tools/gmail_sync.gs or by hand)."""
import json, pathlib, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
S, RAW, DATA = ROOT / "scripts", ROOT / "raw", ROOT / "data"
py = [sys.executable, "-I"]

for pdf in sorted((RAW / "yachdav").glob("*.pdf")):
    subprocess.run(py + [str(S / "pdf_tables.py"), str(pdf), str(pdf.with_suffix(".json"))], check=True)
subprocess.run(py + [str(S / "parse_yachdav.py"), str(RAW / "yachdav"), str(DATA / "yachdav.json")], check=True)
subprocess.run(py + [str(S / "parse_kehilot.py"), str(RAW / "kehilot" / "benefits.json"), str(DATA / "kehilot.json")], check=True)
subprocess.run(py + [str(S / "parse_more.py")], check=True)

# Avrech: a list that cannot be read or comes out much smaller than before keeps the previous data
pdf, target = RAW / "avrech.pdf", DATA / "avrech.json"
if pdf.exists():
    with tempfile.TemporaryDirectory() as tmp:
        table, new = pathlib.Path(tmp) / "table.json", pathlib.Path(tmp) / "avrech.json"
        try:
            subprocess.run(py + [str(S / "pdf_tables.py"), str(pdf), str(table)], check=True)
            subprocess.run(py + [str(S / "parse_avrech.py"), str(table), str(new)], check=True)
            rows, prev = (json.loads(f.read_text(encoding="utf-8")) for f in (new, target))
            if len(rows) < len(prev) * 0.5:
                raise ValueError(f"only {len(rows)} rows (previously {len(prev)})")
            target.write_text(new.read_text(encoding="utf-8"), encoding="utf-8")
        except (subprocess.CalledProcessError, ValueError) as e:
            print(f"::warning::avrech: not updated, keeping the previous list. {e}")
