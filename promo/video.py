"""Silent promo video from vector scenes: python3 promo/video.py [wide|tall] [--stills]"""
import pathlib, subprocess, sys
from playwright.sync_api import sync_playwright
from build import BRAND, CSS, OUT, QR, ticket
STILLS = "--stills" in sys.argv; WANT = [a for a in sys.argv[1:] if a in ("wide", "tall")] or ["wide", "tall"]
T = lambda *a: ticket(*a[:3], 0, 0, 100, 0, *a[3:])
DUR = [4.6, 6.2, 5.0, 4.6, 5.0]
BODY = f'''<div id="s0" class="s navy"><div class="cards">{"".join(f'<div class="k">{T(*c)}</div>' for c in [("#7a1f3d","10%","הנחה"),("#0e6b57","₪50","תלוש"),("#f4b740","15%","הנחה","#14233f"),("#1c56b8","8%","הנחה"),("#c2410c","5%","הנחה")])}</div><h1 class="t"><span>עומדים בקופה.</span><span>איזה כרטיס נותן כאן הנחה?</span></h1></div>
<div id="s1" class="s cream"><h1 class="t"><span>מחפשים פעם אחת</span></h1><div class="find"><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6.5" fill="none" stroke="#5a6a82" stroke-width="2.4"/><path d="M15 15l6 6" stroke="#5a6a82" stroke-width="2.4" stroke-linecap="round"/></svg><b id="typed"></b><i></i></div><div class="res">{"".join(f'<div class="r"><div class="av" style="background:{c}">{n[0]}</div><div class="nm"><b>{n}</b><div>{"".join(f"<em>{x}</em>" for x in tags)}</div></div><div class="pc"><u>{p}</u></div></div>' for n, c, tags, p in [("אופטיקה לדוגמה","#0e6b57",["כרטיס א · 15%","כרטיס ב · 10%"],"15%"),("משקפיים לדוגמה","#7a1f3d",["כרטיס ב · 12%"],"12%"),("ראייה לדוגמה","#1c56b8",["כרטיס א · 10%","תלוש · מכבד"],"10%")])}</div></div>
<div id="s2" class="s gold"><h1 class="t"><span>תלוש במגירה?</span><span>נזכיר לפני שיפוג</span></h1><div class="vou"><div class="vt">{T("#0f2f6b","₪50","תלוש לחג")}</div><svg class="ring" viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="#fff8ea"/><circle cx="60" cy="60" r="50" fill="none" stroke="#14233f" stroke-opacity=".15" stroke-width="11"/><circle id="arc" cx="60" cy="60" r="50" fill="none" stroke="#c2410c" stroke-width="11" stroke-dasharray="314" transform="rotate(-90 60 60)"/><text id="days" x="60" y="66" text-anchor="middle" font-family="Secular One" font-size="38" fill="#14233f"></text><text x="60" y="85" text-anchor="middle" font-family="Assistant" font-weight="700" font-size="14" fill="#14233f">ימים</text></svg></div></div>
<div id="s3" class="s cream"><h1 class="t"><span>איזה כרטיס מתאים</span><span>לעיר שלכם?</span></h1><div class="bars">{"".join(f'<div class="b"><b>{n}</b><div><i style="background:{c}" data-w="{w}"></i></div></div>' for n, c, w in [("כרטיס א","#1c56b8",92),("כרטיס ב","#0e6b57",64),("כרטיס ג","#c2410c",41)])}</div></div>
<div id="s4" class="s navy end"><div class="lg">{BRAND}</div><h2 class="t"><span>כל ההנחות שלך, במקום אחד</span></h2><div class="qq"><div class="qr">{QR}</div><p>סורקים ונכנסים.<br>חינם, בלי הרשמה</p></div></div>'''
STYLE = CSS + '''body{width:100vw;height:100vh;overflow:hidden;font-size:var(--u)}.s{position:absolute;inset:0;overflow:hidden;visibility:hidden}.navy{background:#0f2f6b;color:#fff;--l:#fff;--lk:#0f2f6b}.cream{background:#fff8ea}.gold{background:#f4b740}
.t span{display:block;will-change:transform}.t{position:absolute;right:7%;top:9%;font-size:5.6em;line-height:1.1;width:86%}
.cards{position:absolute;inset:0}.k{position:absolute;width:21em;height:12.5em;left:50%;top:50%}
.find{position:absolute;right:7%;top:27%;width:86%;background:#fff;border:.18em solid #14233f;border-radius:5em;padding:.9em 1.7em;display:flex;align-items:center;gap:1em}.find svg{width:2.6em;flex:none}.find b{font-size:2.7em;font-weight:700;white-space:nowrap}.find i{width:.2em;height:3em;background:#1c56b8}
.res{position:absolute;right:7%;top:45%;width:86%;display:grid;gap:1.2em}.r{background:#fff;border-radius:1.3em;display:flex;align-items:center;gap:1.4em;padding-inline-start:1.5em;overflow:hidden;box-shadow:0 .25em 1em rgba(15,33,59,.12);height:7.2em}.av{width:3.9em;height:3.9em;border-radius:.9em;color:#fff;display:grid;place-items:center;font:400 2em/1 "Secular One";width:2em;height:2em}.nm{flex:1}.nm b{font:400 2.3em/1.2 "Secular One"}.nm em{font-style:normal;font-weight:700;font-size:1.45em;background:#e9eef6;border-radius:.4em;padding:.05em .55em;margin-inline-end:.5em}.pc{align-self:stretch;width:8em;display:grid;place-items:center;background:#fdf1da;border-inline-start:.2em dashed #d9951a}.pc{font-family:"Secular One";color:#b87708}.pc u{text-decoration:none;font-size:3em}
.vou{position:absolute;inset:0}.vt{position:absolute;width:38em;height:22.6em;right:9%;bottom:9%}.ring{position:absolute;width:21em;left:12%;bottom:12%}
.bars{position:absolute;right:7%;top:46%;width:86%;display:grid;gap:2em}.b{display:flex;align-items:center;gap:1.5em}.b b{font:400 2.5em/1 "Secular One";width:4.4em}.b div{flex:1}.b i{display:block;height:5em;border-radius:1em}
.end .lg{position:absolute;right:7%;top:16%;font-size:8.6em}.end h2{top:44%;font-size:4em}.qq{position:absolute;right:7%;top:59%;display:flex;gap:2.2em;align-items:center}.qq .qr{width:17em;padding:1.2em}.qq p{font-size:2.9em;font-weight:800;line-height:1.3}
body.tall .t{font-size:6.2em;top:8%}body.tall .res{top:35%;gap:2em}body.tall .r{height:12.5em}body.tall .nm em{display:inline-block;margin-top:.3em}body.tall .vt{width:43em;height:25.5em;right:8%;bottom:45%}body.tall .ring{width:30em;left:50%;margin-left:-15em;bottom:9%}body.tall .bars{gap:4.5em;top:38%}body.tall .b i{height:9em}body.tall .end .lg{top:17%;font-size:9.4em}body.tall .end h2{font-size:4.1em;top:32%}body.tall .qq{flex-direction:column;align-items:flex-start;top:48%}body.tall .qq .qr{width:25em}body.tall .qq p{font-size:3.9em}body.tall .k{width:23em;height:13.7em}body.tall .find{top:21%}body.tall .b b{width:3.9em}'''
JS = '''const tall=document.body.classList.contains("tall"),$=s=>[...document.querySelectorAll(s)],cl=x=>Math.max(0,Math.min(1,x)),out=x=>1-Math.pow(1-cl(x),4),back=x=>{x=cl(x);return 1+2.2*Math.pow(x-1,3)+1.2*Math.pow(x-1,2)};
const Q="משקפיים בירושלים";
function words(s,t,start=.15){$("#s"+s+" .t span").forEach((e,i)=>{const p=out((t-start-i*.75)/.6);e.style.transform=`translateX(${(1-p)*-6}%)`;e.style.opacity=p})}
window.seek=(s,t,D)=>{$(".s").forEach((e,i)=>e.style.visibility=i===s?"visible":"hidden");const S=$("#s"+s)[0];const inn=s?out(t/.45):1;S.style.clipPath=s?`inset(0 ${0}% 0 ${(1-inn)*100}%)`:"none";words(s,t,s===4?.9:.15);
 if(s===0)$(".k").forEach((k,i)=>{const p=back((t-.05-i*.13)/.75),a=(i-2)*17+Math.sin(t*1.6+i)*2.2,r=tall?1.25:1.55,pick=cl((t-2.6)/.4)*(Math.floor(t*4.5)%5===i?1:0);const x=(i-2)*(tall?7.6:15),y=(tall?10:13)+Math.abs(i-2)*(tall?2.4:2.3)-pick*3.4+(1-p)*60;k.style.transform=`translate(-50%,-50%) translate(${x}em,${y}em) rotate(${a*.8}deg)`});
 if(s===1){const n=Math.floor(cl((t-.7)/1.5)*Q.length);$("#typed")[0].textContent=Q.slice(0,n);$(".find i")[0].style.opacity=t<2.4||Math.floor(t*2)%2?1:0;$(".r").forEach((r,i)=>{const p=back((t-2.5-i*.28)/.6);r.style.opacity=cl((t-2.5-i*.28)/.25);r.style.transform=`translateY(${(1-p)*5}em)`})}
 if(s===2){const p=back((t-.5)/.7);$(".vt")[0].style.transform=`translateX(${(1-p)*50}em) rotate(${-7+Math.sin(t*1.3)*1.2}deg)`;const q=out((t-1.3)/2.2),d=Math.round(30-q*18);$("#days")[0].textContent=d;$("#arc")[0].style.strokeDashoffset=314*(1-d/30);const z=back((t-.9)/.6),sh=t>3.4&&t<4.1?Math.sin(t*45)*3:0;$(".ring")[0].style.transform=`scale(${Math.max(0,z)}) rotate(${sh}deg)`}
 if(s===3)$(".b").forEach((b,i)=>{const p=out((t-1.3-i*.22)/1);b.style.opacity=cl((t-1.1-i*.22)/.25);const e=b.querySelector("i");e.style.width=e.dataset.w*p+"%"});
 if(s===4){const p=back((t-.3)/.7);const l=$(".lg")[0];l.style.opacity=cl((t-.3)/.25);l.style.transform=`scale(${.8+.2*p})`;l.style.transformOrigin="right center";const q=$(".qq")[0],o=out((t-1.6)/.6);q.style.opacity=o;q.style.transform=`translateY(${(1-o)*3}em)`}};'''
with sync_playwright() as p:
    br = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    for kind in WANT:
        w, h = (1920, 1080) if kind == "wide" else (1080, 1920)
        g = br.new_page(viewport={"width": w, "height": h})
        g.set_content(f'<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><style>:root{{--u:{18 if kind == "wide" else 19}px}}{STYLE}</style><body class="{kind}">{BODY}<script>{JS}</script>'); g.evaluate("document.fonts.ready"); g.wait_for_timeout(300)
        files = []
        for s, d in enumerate(DUR):
            if STILLS:
                g.evaluate(f"seek({s},{d - .5},{d})"); g.screenshot(path=f"/tmp/v-{kind}-{s}.png"); continue
            f = pathlib.Path(f"/tmp/v-{kind}-{s}.mp4"); part = f.with_suffix(".part.mp4")
            ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", "30", "-c:v", "mjpeg", "-i", "-", "-vf", "format=yuv420p", "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p", str(part)], stdin=subprocess.PIPE)
            for i in range(round(d * 30)):
                g.evaluate(f"seek({s},{i / 30},{d})"); ff.stdin.write(g.screenshot(type="jpeg", quality=92))
            ff.stdin.close(); assert ff.wait() == 0; part.rename(f); files.append(f)
        if files:
            lst = pathlib.Path(f"/tmp/v-{kind}.txt"); lst.write_text("".join(f"file '{f}'\n" for f in files))
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", "-movflags", "+faststart", str(OUT / f"video-{kind}.mp4")], check=True); print(kind, "done")
