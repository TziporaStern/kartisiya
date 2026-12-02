"""raw/ -> data/*.json for the sources that update automatically
(Yachdav, Kehilot Card, Kaspa, Gifta, Gold Card, Card-Shop).
Avrech is updated by hand from the PDF list (scripts/parse_avrech.py)."""
import pathlib, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
S, RAW, DATA = ROOT / "scripts", ROOT / "raw", ROOT / "data"
py = [sys.executable, "-I"]

for pdf in sorted((RAW / "yachdav").glob("*.pdf")):
    subprocess.run(py + [str(S / "pdf_tables.py"), str(pdf), str(pdf.with_suffix(".json"))], check=True)
subprocess.run(py + [str(S / "parse_yachdav.py"), str(RAW / "yachdav"), str(DATA / "yachdav.json")], check=True)
subprocess.run(py + [str(S / "parse_kehilot.py"), str(RAW / "kehilot" / "benefits.json"), str(DATA / "kehilot.json")], check=True)
subprocess.run(py + [str(S / "parse_more.py")], check=True)
