"""Animated vector ads (SVG, outlined text, loops). Works as an image in ads/ and in any browser."""
import pathlib, re
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
HERE = pathlib.Path(__file__).resolve().parent; F = HERE.parent / "assets/fonts"
FONTS = {k: [TTFont(F / f"{k}-{s}-{w}-normal.woff2") for s in ("hebrew", "latin")] for k, w in (("secular-one", 400), ("assistant", 800))}


def text(s, right, y, size, fill, font="secular-one"):
    """Hebrew line (digits inside keep their order), right edge at `right`."""
    runs = re.findall(r"[0-9¼%]+|[^0-9¼%]", s); x, d = right, ""
    for run in runs:
        glyphs = []
        for ch in run:
            f = next(f for f in FONTS[font] if ord(ch) in f.getBestCmap()); n = f.getBestCmap()[ord(ch)]; k = size / f["head"].unitsPerEm; glyphs.append((f, n, k, f["hmtx"][n][0] * k))
        w = sum(g[3] for g in glyphs); x -= w; cx = x
        for f, n, k, a in glyphs:
            gs = f.getGlyphSet(); pen = SVGPathPen(gs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip(".")); gs[n].draw(TransformPen(pen, (k, 0, 0, -k, cx, y))); d += pen.getCommands(); cx += a
    return f'<path fill="{fill}" d="{d}"/>', right - x


def ad(w, h, lines, cta, art, name):
    body, y = "", lines[0][1]
    for i, (t, yy, size, col, font) in enumerate(lines):
        p, _ = text(t, w - w * .05, yy, size, col, font); body += f'<g class="l" style="animation-delay:{.25 + i * .3}s">{p}</g>'
    ct, cy, cs = cta; p, cw = text(ct, w - w * .05 - cs * .8, cy, cs, "#0f2f6b", "assistant")
    body += f'<g class="l" style="animation-delay:1.1s"><g class="c"><rect x="{w - w * .05 - cw - cs * 1.6:.0f}" y="{cy - cs * 1.25:.0f}" width="{cw + cs * 1.6:.0f}" height="{cs * 1.85:.0f}" rx="{cs * .4:.0f}" fill="#f4b740"/>{p}</g></g>'
    ax, ay, s = art; q, _ = text("¼", 0, 0, 78, "#0f2f6b"); qw = _
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" aria-label="פרסום בכרטיסיה במחיר השקה: רבע מהמחיר המלא"><style>
.l{{animation:i .7s cubic-bezier(.2,.8,.2,1) both}}@keyframes i{{from{{opacity:0;transform:translateX(-40px)}}}}
.t{{transform-box:fill-box;transform-origin:center;animation:f 4s ease-in-out infinite alternate}}@keyframes f{{from{{transform:rotate(-15deg) translateY(6px)}}to{{transform:rotate(-9deg) translateY(-8px)}}}}
.r{{stroke-dasharray:691;animation:d 5s ease-in-out infinite}}@keyframes d{{0%{{stroke-dashoffset:0}}40%,85%{{stroke-dashoffset:518}}100%{{stroke-dashoffset:0}}}}
.c{{transform-box:fill-box;transform-origin:center;animation:p 2.4s ease-in-out infinite}}@keyframes p{{50%{{transform:scale(1.04)}}}}
@media (prefers-reduced-motion:reduce){{*{{animation:none!important}}.r{{stroke-dashoffset:518}}}}</style>
<rect width="{w}" height="{h}" fill="#0f2f6b"/><g transform="translate({ax} {ay}) scale({s})"><circle r="110" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="24"/><circle class="r" r="110" fill="none" stroke="#f4b740" stroke-width="24" transform="rotate(-90)"/>
<g class="t"><path fill="#fff8ea" d="M-95-58H95a14 14 0 0 1 14 14v28a16 16 0 0 0 0 32v28a14 14 0 0 1-14 14H-95a14 14 0 0 1-14-14V16a16 16 0 0 0 0-32v-28a14 14 0 0 1 14-14z"/><path d="M-48-48v96" stroke="#0f2f6b" stroke-width="4" stroke-dasharray="8 8"/><g transform="translate({28 + qw / 2:.0f} 27)">{q}</g></g></g>{body}</svg>'''
    (HERE / "out" / f"{name}.svg").write_text(svg, encoding="utf-8"); print(name, len(svg) // 1024, "KB")


W = "#ffffff"; G = "#f4b740"
ad(1400, 280, [("רבע מחיר למפרסמים הראשונים", 92, 64, W, "secular-one"), ("הפרסומת שלך, מול מי שכבר מחפש היכן לקנות", 148, 36, W, "assistant")], ("לשריון מקום", 224, 32), (210, 140, .92), "ad-animated-wide")
ad(600, 500, [("רבע מחיר", 330, 70, W, "secular-one"), ("למפרסמים הראשונים", 380, 36, W, "assistant")], ("לשריון מקום", 450, 30), (300, 142, .98), "ad-animated-square")
