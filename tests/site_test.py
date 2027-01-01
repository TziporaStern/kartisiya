"""python3 tests/site_test.py  (after scripts/build.py; needs playwright and Chrome)"""
import functools, http.server, json, pathlib, re, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent; SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=ROOT / "dist")); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_port}/"; html = (ROOT / "dist/index.html").read_text(encoding="utf-8")
import base64, hashlib
def relaxed(h):  # the login test page: same policy, plus the services that are still not configured
    h = re.sub(r"script-src ", "script-src https://accounts.google.com/gsi/client ", h, count=1).replace("connect-src 'self'", "connect-src 'self' https://api.test", 1)
    hs = " ".join("'sha256-" + base64.b64encode(hashlib.sha256(t.encode()).digest()).decode() + "'" for t in re.findall(r"<script>(.*?)</script>", h, re.S))
    return h.replace("script-src ", "script-src " + hs + " ", 1)
live = relaxed(html.replace('googleClientId: ""', 'googleClientId: "cid"').replace('apiUrl: ""', 'apiUrl: "https://api.test/exec"')); assert live != html
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome"); errs = []; outside = set()
    def page(w=1280, h=860, login=False, calls=None, remote=None):
        c = b.new_context(viewport={"width": w, "height": h}, locale="he-IL", service_workers="block"); g = c.new_page(); g.on("pageerror", lambda e: errs.append(str(e))); g.on("console", lambda m: errs.append(m.text) if "Content Security Policy" in m.text and "goldcard" not in m.text else None)
        def route(r):
            u = r.request.url
            if u.startswith("https://api.test"):
                d = json.loads(r.request.post_data); calls.append(d); return r.fulfill(json={"ok": True, "name": "דוד", "email": "d@e.co", "session": "s", "marketing": d.get("marketing", False), "prefs": remote, "changedAt": 1}, headers={"access-control-allow-origin": "*"})
            if "gsi/client" in u: return r.fulfill(content_type="text/javascript", body="window.google={accounts:{id:{initialize:o=>window.gcb=o.callback,renderButton:(e)=>{e.innerHTML='<button type=button id=fakeG>G</button>';e.firstChild.onclick=()=>gcb({credential:'tok'})}}}}")
            if login and u.split("#")[0] == URL: return r.fulfill(content_type="text/html", body=live)
            if u.startswith(URL) : return r.continue_()
            outside.add(re.sub(r"^https?://([^/]+).*", r"\1", u))
            return r.abort()
        c.route("**/*", route); return g
    shot = lambda g, n: SHOTS and g.screenshot(path=SHOTS / f"{n}.png")
    ls = lambda g, k: g.evaluate("k=>JSON.parse(localStorage.getItem('kartisiya:'+k))", k)
    cnt = lambda g: int(g.inner_text("#cnt"))
    # first visit: quiz
    g = page(); g.goto(URL); assert g.is_visible("#quiz"); shot(g, "1-quiz"); assert g.is_hidden("#btnAccount")
    g.click("#quizNext"); g.click("[data-qcard=kaspa]"); g.click("[data-qcard=gifta]"); shot(g, "2-cards"); g.click("#quizNext"); g.select_option("[data-cfmt=gifta]", "digital"); g.fill("[data-cexp=gifta]", "2027-01-05") ; shot(g, "3-format")
    g.click("#quizNext"); g.select_option("#qCity", "ירושלים"); g.click("#quizNext"); g.click("#quizBody [data-pick=shoes]"); g.click("#quizNext"); g.click("[data-qgoal=discount]"); g.click("#quizNext"); shot(g, "4-result"); g.click("#quizNext")
    assert g.is_hidden("#quiz"); n = cnt(g); assert 0 < n < 200, n; assert g.input_value("#fCity") == "ירושלים"; assert "city=" in g.url; shot(g, "5-main"); assert ls(g, "mine") == ["kaspa", "gifta"]
    g.reload(); assert g.is_hidden("#quiz") and cnt(g) == n
    # store window
    g.click("#results .coupon >> nth=0"); g.wait_for_selector("#calcIn"); g.fill("#calcIn", "200"); assert "חיסכון" in g.inner_text("#calcOut"); g.fill("#noteIn", "בדיקה"); g.press("#noteIn", "Tab"); assert ls(g, "notes"); shot(g, "6-store"); g.click("#dlg [data-favd]"); g.click("#dlg [data-report]"); assert g.is_visible("#msg") and "חנות:" in g.input_value("#m_text"); g.click("#msg [data-close]")
    assert ls(g, "favs")[0].startswith("n:"); g.reload(); g.evaluate("document.querySelector('#fFav').click()"); assert cnt(g) >= 1
    # reset, areas, more, every filter value gives results
    g.evaluate("resetFilters()"); g.evaluate("document.querySelector('#onlyMine').checked&&document.querySelector('#onlyMine').click()"); total = cnt(g); assert total > 1000, total; k = g.locator("#results .coupon").count(); g.click("#moreBtn"); assert g.locator("#results .coupon").count() == k + 60
    for s in ["optic", "food"]: g.click(f"#sups [data-sup={s}]")
    assert 0 < cnt(g) < total; g.evaluate("resetFilters()"); g.fill("#q", "13אבניו"); a = cnt(g); g.fill("#q", "13 אבניו"); assert cnt(g) == a > 0, a; g.evaluate("resetFilters()")
    # vouchers
    g.click("#btnVouchers"); g.fill("#v_name", "תלוש לחג"); g.select_option("#v_format", "digital"); g.fill("#v_bal", "250"); g.fill("#v_exp", "2027-01-20"); g.click("#vForm [type=submit]"); assert len(ls(g, "vouchers")) == 1; g.fill("#v_name", "4580 1234 5678 9012"); g.click("#vForm [type=submit]"); assert len(ls(g, "vouchers")) == 1; shot(g, "7-vouchers")
    with g.expect_download() as dl: g.click("#vIcs")
    ics = pathlib.Path(dl.value.path()).read_text(encoding="utf-8"); assert ics.count("BEGIN:VEVENT") == 2, ics
    g.click("#vouch [data-close]"); assert g.is_visible("#alerts .alert")
    # recommend, messages, info, menu
    g.click("#btnRecommend"); g.select_option("#recCity", "בני ברק"); assert g.locator(".rec").count() >= 3; shot(g, "8-recommend"); g.click("[data-recshow] >> nth=0"); assert cnt(g) > 0; g.evaluate("resetFilters()")
    g.click(".notice [data-msg=card]"); assert g.is_visible("#m_cname") and "GitHub" in g.inner_text("#m_public"); shot(g, "9-request"); g.fill("#m_cname", "בדיקה"); g.evaluate("window.open=u=>window.opened=u"); g.click("#m_send"); assert "issues/new" in g.evaluate("opened"); g.click("#msg [data-close]")
    g.click("[data-cardinfo=nedarim]"); assert "הקופה או הארגון" in g.inner_text("#infoBody"); g.click("#info [data-close]")
    g.click(".menu summary"); shot(g, "10-menu"); g.click("#btnNews"); assert g.is_visible("#info"); g.click("#info [data-close]")
    with g.expect_download() as dl: g.click(".menu summary"); g.click("#btnXlsx")
    assert pathlib.Path(dl.value.path()).read_bytes()[:2] == b"PK"
    with g.expect_download(timeout=90000) as dl: g.evaluate("F.city='צפת';render()"); g.click(".menu summary"); g.click("#btnPdf")
    assert pathlib.Path(dl.value.path()).read_bytes()[:5] == b"%PDF-"; g.evaluate("resetFilters()")
    # smart search, suggestions, ads
    g.evaluate("scrollTo(0,0)"); g.fill("#q", "משקפיים בירושלים עם קהילות"); g.wait_for_selector("#smart button"); shot(g, "14-smart"); g.press("#q", "Enter"); assert g.evaluate("[F.city,F.card,[...F.sups].join()].join('|')") == "ירושלים|kehilot|optic" and cnt(g) > 0; g.evaluate("resetFilters()")
    g.fill("#q", "מילאנו אופטיקק"); g.wait_for_selector("[data-try]"); shot(g, "15-try"); g.click("[data-try] >> nth=0"); assert cnt(g) > 0; g.click("#activeF .af >> nth=0") if g.locator("#activeF .af").count() else None; g.evaluate("resetFilters()")
    assert g.locator("[data-slot] .ad-box").count() == 2 and g.locator("#results .ad-feed").count() == 1; g.locator("[data-slot=side]").scroll_into_view_if_needed(); shot(g, "16-ads"); g.locator("[data-slot=wide]").scroll_into_view_if_needed(); shot(g, "17-ad-wide"); g.click("[data-slot=wide] .ad-box"); assert "רבע" in g.inner_text("#legalBody"); shot(g, "18-ad-page"); g.click("#legalBody [data-msg=ads]"); assert g.input_value("#m_type") == "ads"; g.click("#msg [data-close]")
    # an injected script must not run
    g.evaluate("()=>{const s=document.createElement('script');s.textContent='window.hacked=1';document.body.append(s);const d=document.createElement('div');d.innerHTML='<img src=x onerror=window.hacked=1>';document.body.append(d)}"); g.wait_for_timeout(300); assert not g.evaluate("window.hacked"); errs.clear()
    # location stays in the browser
    g.context.grant_permissions(["geolocation"]); g.context.set_geolocation({"latitude": 32.96, "longitude": 35.49}); g.click("#nearBtn"); g.wait_for_timeout(800); assert g.evaluate("F.city") == "צפת"; g.evaluate("resetFilters()")
    g.click("footer [data-legal=privacy]"); assert "GitHub" in g.inner_text("#legalBody") and "כניסה עם גוגל" not in g.inner_text("#legalBody"); g.click("#legal [data-close]")
    code = g.evaluate("btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(snapshot()))))")
    # shared link and transfer on a new device
    h = page(390, 800); h.goto(URL + "#store=" + g.evaluate("encodeURIComponent(fkey(DATA[0]).slice(2))")); assert h.is_hidden("#quiz") and h.is_visible("#dlg"); h.click("#dlg [data-close]"); h.click(".menu summary"); h.click("#btnTransfer"); h.fill("#tCode", code); h.click("#tLoad"); assert len(ls(h, "vouchers")) == 1; h.evaluate("scrollTo(0,0)"); shot(h, "11-mobile"); assert h.evaluate("document.documentElement.scrollWidth") <= 391, h.evaluate("document.documentElement.scrollWidth")
    m = page(390, 800); m.goto(URL); shot(m, "12-mobile-quiz"); m.click("#quizSkipAll"); assert cnt(m) == total
    # old favorites by id are converted; hostile data from the server is inert
    o = page(); o.add_init_script("if(!localStorage['kartisiya:favs'])localStorage['kartisiya:favs']='[\"kaspa-0\",\"gone-1\"]'"); o.goto(URL); assert o.evaluate("favs.size") == 1
    calls = []; l = page(login=True, calls=calls, remote={"mine": ["avrech"], "profile": {"city": "<img src=x onerror=window.bad=1>", "sups": ["zz"]}, "vouchers": [{"id": "1", "name": "<img src=x onerror=window.bad=1>", "exp": "x"}], "notes": None})
    l.goto(URL); assert l.is_visible("#btnAccount") and not l.is_checked("#cMail"); shot(l, "13-login"); l.click("#cMail"); l.click("#fakeG"); l.wait_for_timeout(800); assert l.inner_text("#btnAccount") == "החשבון שלי"; assert calls[0]["action"] == "login" and calls[0]["marketing"] is True and calls[0]["consentText"]
    l.evaluate("document.querySelector('#quiz').close()"); l.click("#btnVouchers"); l.wait_for_timeout(300); assert not l.evaluate("window.bad"); l.fill("#v_name", "א"); l.click("#vForm [type=submit]"); l.wait_for_timeout(1800); assert calls[-1]["action"] == "save" and len(calls[-1]["prefs"]["vouchers"]) == 2; l.click("#vouch [data-close]")
    l.click("footer [data-msg=general]"); l.fill("#m_text", "שלום"); l.click("#m_send"); l.wait_for_timeout(300); assert calls[-1]["action"] == "message" and l.is_hidden("#msg"); l.click("#btnAccount"); l.click("#aDel"); l.click("#aDel"); l.wait_for_timeout(300); assert calls[-1]["action"] == "delete" and ls(l, "acc") is None
    f = page(); f.goto(URL + "kartisiya-offline.html"); assert f.is_hidden("#quiz") and cnt(f) == total
    # ad management
    a = page(1300, 1000); a.goto(URL + "admin.html"); a.wait_for_selector(".ad"); shot(a, "19-admin"); a.click("#bNew"); a.fill("[data-k=title]", "<b>בדיקה</b>"); a.fill("[data-k=link]", "javascript:alert(1)"); a.click("#bPub"); assert "https://" in a.inner_text("#msg") and a.is_hidden("#pub"); a.fill("[data-k=link]", "https://example.com/"); assert a.locator("#pv a[rel*=sponsored]").count() == 1 and a.locator("#pv b b").count() == 0
    a.click("[data-kind=image]"); png = pathlib.Path(ROOT / "assets/icon-512.png").read_bytes(); a.set_input_files("#file", {"name": "x.svg", "mimeType": "image/svg+xml", "buffer": b"<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'/>"}); a.wait_for_selector("#probs .bad"); a.set_input_files("#file", {"name": "x.png", "mimeType": "image/png", "buffer": png}); a.wait_for_selector("#pv img"); a.fill("[data-k=alt]", "תיאור"); a.fill("[data-p=side]", "400"); assert a.inner_text("[data-c=side]") == "100 ₪"
    gh = []; base = (ROOT / "ads/ads.json").read_bytes()
    def github(r):
        u = r.request.url; gh.append((r.request.method, u, r.request.post_data)); assert r.request.headers["authorization"] == "Bearer tok"
        h = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}
        if "contents/" in u: return r.fulfill(json={"content": base64.b64encode(base).decode()}, headers=h)
        return r.fulfill(json={"sha": "s%d" % len(gh), "object": {"sha": "head"}, "tree": {"sha": "tree"}}, headers=h)
    a.route("https://api.github.com/**", lambda r: r.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}) if r.request.method == "OPTIONS" else github(r))
    a.click("#bPub"); a.fill("#tok", "tok"); a.click("#pubGo"); a.wait_for_selector("#pubMsg .ok"); tree = json.loads(next(d for m, u, d in gh if u.endswith("git/trees"))); assert [t["path"] for t in tree["tree"]][0] == "ads/ads.json" and len(tree["tree"]) == 2; assert json.loads(next(d for m, u, d in gh if u.endswith("git/commits") and m == "POST"))["author"]["name"] == "kartisiya-ads"
    assert not any("tok" in str(v) for v in a.evaluate("Object.values(localStorage).concat(Object.values(sessionStorage))")); shot(a, "20-admin-edit")
    a.click("#pub button[value=x]") if a.is_visible("#pub") else None
    w = page(); w.goto(URL); w.click("#quizSkipAll"); w.click(".menu summary"); w.click("#btnWipe"); w.click("#wipeGo"); w.wait_for_selector("#quiz[open]")
    print("outside hosts:", outside)
    assert not errs, errs; b.close(); print("site: OK,", total, "stores")
