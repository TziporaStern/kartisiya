"""Promotional material: PDF, vector SVG, PNG.   python3 promo/build.py [site address]
The address appears only inside the QR code. When the site moves, run again with the new address."""
import base64, functools, io, json, pathlib, re, subprocess, sys, tempfile
import segno
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parent; OUT = HERE / "out"; OUT.mkdir(exist_ok=True)
URL = next((a for a in sys.argv[1:] if a.startswith("https://")), None) or "https://tziporastern.github.io/kartisiya/"
b = io.BytesIO(); segno.make(URL, error="m", micro=False).save(b, kind="svg", border=0, dark="#14233f", xmldecl=False, svgns=True, omitsize=True); QR = b.getvalue().decode()
font = lambda f, w, n: "".join(f'@font-face{{font-family:"{f}";font-weight:{w};src:url(data:font/woff2;base64,{base64.b64encode((ROOT / "assets/fonts" / f"{n}-{s}-{w}-normal.woff2").read_bytes()).decode()});unicode-range:{r}}}' for s, r in (("hebrew", "U+0590-05FF,U+20AA"), ("latin", "U+0000-00FF,U+2000-206F")))
CSS = "".join(font("Assistant", w, "assistant") for w in (400, 600, 700, 800)) + font("Secular One", 400, "secular-one") + (HERE / "common.css").read_text(encoding="utf-8")
LOGO = '<svg viewBox="0 0 58 42"><path fill="var(--l,#1c56b8)" d="M9 0h40a9 9 0 0 1 9 9v5a7 7 0 0 0 0 14v5a9 9 0 0 1-9 9H9a9 9 0 0 1-9-9v-5a7 7 0 0 0 0-14V9a9 9 0 0 1 9-9z"/><path d="M20 7v28" stroke="var(--lk,#fff)" stroke-width="3" stroke-dasharray="4 4"/></svg>'
BRAND = f'<div class="brand">{LOGO}<span>כרטיסיה</span></div>'


def ticket(color, big, small, x, y, w, rot, ink="#fff"):
    """A coupon: notched sides, perforation, and a value."""
    return f'''<svg viewBox="0 0 320 190" style="position:absolute;left:{x}%;top:{y}%;width:{w}%;transform:rotate({rot}deg);filter:none">
<path fill="{color}" d="M20 0h280a20 20 0 0 1 20 20v53a22 22 0 0 0 0 44v53a20 20 0 0 1-20 20H20a20 20 0 0 1-20-20v-53a22 22 0 0 0 0-44V20A20 20 0 0 1 20 0z"/>
<path d="M214 16v160" stroke="{ink}" stroke-opacity=".5" stroke-width="4" stroke-dasharray="9 9"/>
<text x="80" y="104" text-anchor="middle" font-family="Secular One" font-size="50" fill="{ink}" direction="ltr">{big}</text><text x="80" y="140" text-anchor="middle" font-family="Assistant" font-weight="700" font-size="24" fill="{ink}" direction="rtl">{small}</text>
<g fill="{ink}" fill-opacity=".85"><circle cx="262" cy="62" r="13"/><rect x="238" y="92" width="48" height="9" rx="4"/><rect x="238" y="112" width="48" height="9" rx="4"/><rect x="246" y="132" width="32" height="9" rx="4"/></g></svg>'''


def fan(s=1):
    return "".join([ticket("#7a1f3d", "10%", "הנחה", 1, 34, 44, -26), ticket("#0e6b57", "₪50", "תלוש", 19, 10, 44, -11), ticket("#f4b740", "15%", "הנחה", 38, 8, 44, 6, "#14233f"), ticket("#c2410c", "5%", "הנחה", 55, 28, 44, 22)])


POINTS = [("מחפשים חנות", "ורואים אילו כרטיסים היא מכבדת וכמה מקבלים"), ("מסננים לפי עיר", "ולפי הכרטיסים שכבר יש לכם בבית"), ("רושמים תלושים", "ומקבלים תזכורת לפני שהם פגים")]
plist = "".join(f"<li><b>{a}</b><span>{t}</span></li>" for a, t in POINTS)
HEAD = "איזה כרטיס<br>נותן לי<br>הנחה כאן?"

flyer = f'''<style>@page{{size:210mm 297mm;margin:0}}.p{{width:210mm;height:297mm;position:relative;overflow:hidden;background:#0f2f6b;color:#fff;padding:16mm 15mm}}
.brand{{font-size:25pt;--l:#fff;--lk:#0f2f6b}}h1{{font-size:70pt;margin-top:8mm;line-height:1}}.fan{{position:absolute;left:6mm;top:118mm;width:198mm;height:84mm}}
.low{{position:absolute;inset:auto 0 0;height:88mm;background:#fff8ea;color:#14233f;padding:11mm 15mm 0;display:flex;gap:12mm}}
ul{{list-style:none;padding:0;flex:1;display:grid;gap:4.6mm;align-content:start}}li b{{display:block;font:400 19pt/1.1 "Secular One"}}li span{{font-size:14.5pt}}
.side{{width:46mm;text-align:center}}.qr{{padding:3mm;border:.6mm solid #14233f}}.side p{{font-weight:800;font-size:14pt;margin-top:2.5mm;line-height:1.2}}</style>
<div class="p">{BRAND}<h1>{HEAD}</h1><div class="fan">{fan()}</div><div class="low"><ul>{plist}</ul><div class="side"><div class="qr">{QR}</div><p>סורקים ונכנסים.<br>חינם, בלי הרשמה</p></div></div></div>'''

square = f'''<style>@page{{size:1080px 1080px;margin:0}}.p{{width:1080px;height:1080px;position:relative;overflow:hidden;background:#0f2f6b;color:#fff;padding:64px 68px}}.brand{{font-size:54px;--l:#fff;--lk:#0f2f6b}}h1{{font-size:118px;margin-top:38px;line-height:1}}
.fan{{position:absolute;left:10px;top:535px;width:1000px;height:420px}}.bar{{position:absolute;inset:auto 0 0;background:#f4b740;color:#14233f;padding:22px 68px;font:400 38px/1.2 "Secular One"}}</style>
<div class="p">{BRAND}<h1>{HEAD}</h1><div class="fan">{fan()}</div><div class="bar">כל ההנחות שלך, במקום אחד. חינם</div></div>'''

story = f'''<style>@page{{size:1080px 1920px;margin:0}}.p{{width:1080px;height:1920px;position:relative;overflow:hidden;background:#fff8ea;padding:110px 76px}}.top{{position:absolute;inset:0 0 auto;height:1130px;background:#0f2f6b}}.in{{position:relative;color:#fff}}.brand{{font-size:62px;--l:#fff;--lk:#0f2f6b}}h1{{font-size:142px;margin-top:60px;line-height:1}}
.fan{{position:absolute;left:10px;top:760px;width:1040px;height:440px}}.low{{position:absolute;right:76px;left:76px;top:1275px;display:flex;gap:50px}}ul{{list-style:none;padding:0;flex:1;display:grid;gap:34px;align-content:start}}li b{{display:block;font:400 50px/1.1 "Secular One"}}li span{{font-size:35px;line-height:1.25;display:block;margin-top:6px}}.side{{width:270px;text-align:center}}.qr{{padding:16px;border:4px solid #14233f}}.side p{{font-weight:800;font-size:33px;margin-top:16px;line-height:1.2}}</style>
<div class="p"><div class="top"></div><div class="in">{BRAND}<h1>{HEAD}</h1></div><div class="fan">{fan()}</div><div class="low"><ul>{plist}</ul><div class="side"><div class="qr">{QR}</div><p>חינם,<br>בלי הרשמה</p></div></div></div>'''

og = f'''<style>@page{{size:1200px 630px;margin:0}}.p{{width:1200px;height:630px;position:relative;overflow:hidden;background:#0f2f6b;color:#fff;padding:54px 60px}}.brand{{font-size:50px;--l:#fff;--lk:#0f2f6b}}h1{{font-size:92px;margin-top:34px;line-height:1}}p{{font-size:33px;font-weight:700;margin-top:26px;color:#f4b740}}.fan{{position:absolute;left:-30px;top:120px;width:640px;height:400px}}</style>
<div class="p">{BRAND}<h1>{HEAD}</h1><p>כל ההנחות שלך, במקום אחד</p><div class="fan">{fan()}</div></div>'''

slot = lambda x, y, w, h: f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="4" fill="#f4b740"/>'
wire = lambda s: f'<svg viewBox="0 0 200 130"><rect x="1" y="1" width="198" height="128" rx="8" fill="#fff" stroke="#14233f" stroke-width="2"/><rect x="10" y="9" width="180" height="11" rx="5" fill="#d6deea"/><g fill="#e9eef6"><rect x="146" y="28" width="44" height="52" rx="4"/><rect x="10" y="28" width="38" height="28" rx="4"/><rect x="54" y="28" width="38" height="28" rx="4"/><rect x="98" y="28" width="38" height="28" rx="4"/><rect x="10" y="62" width="38" height="28" rx="4"/><rect x="54" y="62" width="38" height="28" rx="4"/><rect x="98" y="62" width="38" height="28" rx="4"/></g>{s}</svg>'
ads = f'''<style>@page{{size:210mm 297mm;margin:0}}.p{{width:210mm;height:297mm;position:relative;overflow:hidden;background:#fff8ea;padding:15mm}}.hd{{position:absolute;inset:0 0 auto;height:112mm;background:#f4b740}}.in{{position:relative}}.brand{{font-size:22pt;--l:#14233f;--lk:#f4b740}}h1{{font-size:60pt;margin-top:8mm}}.sub{{font-size:19pt;font-weight:700;max-width:118mm;margin-top:5mm;line-height:1.3}}
.q{{position:absolute;left:0;top:22mm;width:54mm}}.sl{{display:grid;grid-template-columns:repeat(3,1fr);gap:7mm;margin-top:26mm}}.sl h3{{font-size:17pt;margin:3mm 0 1mm}}.sl p{{font-size:13pt;line-height:1.35}}.sl svg{{width:100%}}
h2{{font-size:24pt;margin:13mm 0 4mm}}.how{{display:grid;grid-template-columns:1fr 1fr;gap:5mm 9mm;font-size:15pt;line-height:1.4}}.ft{{position:absolute;inset:auto 15mm 13mm;display:flex;gap:8mm;align-items:center}}.qr{{width:31mm;padding:2mm;border:.5mm solid #14233f}}.ft p{{font-size:14pt;font-weight:700;line-height:1.35}}</style>
<div class="p"><div class="hd"></div><div class="in">{BRAND}<h1>רבע מחיר<br>למי שראשון</h1><p class="sub">פרסום בכרטיסיה במחיר השקה, מול אנשים שכבר מחפשים היכן לקנות</p>
<svg class="q" viewBox="0 0 120 120"><circle cx="60" cy="60" r="44" fill="none" stroke="#14233f" stroke-opacity=".18" stroke-width="18"/><path d="M60 16a44 44 0 0 1 44 44" fill="none" stroke="#14233f" stroke-width="18"/><text x="60" y="74" text-anchor="middle" font-family="Secular One" font-size="40" fill="#14233f">¼</text></svg></div>
<div class="sl"><div>{wire(slot(10, 100, 180, 22))}<h3>באנר רחב</h3><p>מתחת לתוצאות החיפוש. 1400×280 פיקסלים</p></div><div>{wire(slot(146, 86, 44, 36))}<h3>ריבוע</h3><p>ליד הסינון. 600×500 פיקסלים</p></div><div>{wire(slot(54, 62, 38, 28))}<h3>בין התוצאות</h3><p>בתוך רשימת החנויות. 700×340 פיקסלים</p></div></div>
<h2>איך זה עובד</h2><div class="how"><div>שולחים מודעה מוכנה, או טקסט וקישור ואנחנו מעצבים.</div><div>קובעים תאריכים, והמודעה עולה ויורדת בזמן.</div><div>כל מודעה מסומנת במילה "פרסומת".</div><div>פרסום לא משנה את סדר החנויות באתר.</div></div>
<div class="ft"><div class="qr">{QR}</div><p>לפנייה: סורקים, נכנסים לאתר,<br>ובתחתית הדף לוחצים "פרסום באתר"</p></div></div>'''

JOBS = {"flyer-a4": (flyer, 794, 1123), "square": (square, 1080, 1080), "story": (story, 1080, 1920), "og": (og, 1200, 630), "advertisers-a4": (ads, 794, 1123)}
if __name__ == "__main__":
    with sync_playwright() as p:
        br = p.chromium.launch(executable_path="/usr/bin/google-chrome")
        for name, (body, w, h) in JOBS.items():
            g = br.new_page(viewport={"width": w, "height": h}, device_scale_factor=2 if h == 1123 else 1)
            g.set_content(f'<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><title>כרטיסיה</title><style>{CSS}</style>{body}'); g.evaluate("document.fonts.ready")
            g.wait_for_timeout(250); g.screenshot(path=OUT / f"{name}.png")
            if name == "og": (ROOT / "assets/og.png").write_bytes((OUT / "og.png").read_bytes()); (OUT / "og.png").unlink(); continue
            g.pdf(path=OUT / f"{name}.pdf", prefer_css_page_size=True, print_background=True)
            subprocess.run(["pdftocairo", "-svg", str(OUT / f"{name}.pdf"), str(OUT / f"{name}.svg")], check=True)
            print(name, subprocess.run(["pdfinfo", str(OUT / f"{name}.pdf")], capture_output=True, text=True).stdout.split("Pages:")[1].split()[0], "page")
