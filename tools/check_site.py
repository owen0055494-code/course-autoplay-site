"""可重跑的網站檢查。只用標準函式庫 + Playwright。
用法：C:/Users/User/.venvs/webapp-testing/Scripts/python.exe tools/check_site.py [--port 8765]
檢查：無外部請求、console 無 CSP 錯誤、HTML 只有同源 /consent.js、列出所有連結、文字對比、
      390px 無橫向捲軸、觸控目標 >= 44px，並截 1280x800 與 390x844、亮暗各一張整頁圖到 tmp_shots/。
結束碼 0 = 全過；1 = 有失敗。伺服器只綁 127.0.0.1，不連外網。"""
import argparse, functools, http.server, re, sys, threading
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))  # python -I 不會自動加入腳本所在資料夾
from browser_profile import launch_fixed

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "tmp_shots"
PAGES = ["index.html", "404.html", "privacy.html"]
fails = []

def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg)
    if not ok:
        fails.append(msg)

class Links(HTMLParser):
    def __init__(self):
        super().__init__(); self.scripts = 0; self.consent_scripts = 0; self.links = []; self.inline_style = 0; self.ext_attrs = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "script":
            if a.get("src") == "/consent.js": self.consent_scripts += 1
            else: self.scripts += 1
        if "style" in a: self.inline_style += 1
        if tag == "a": self.links.append((a.get("href"), a.get("target"), a.get("rel")))
        for k in ("src", "href"):
            v = a.get(k)
            if tag in ("link", "img", "source", "iframe", "video", "audio") and v and re.match(r"https?:|//", v):
                self.ext_attrs.append((tag, v))

def lum(c):
    def f(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])

def ratio(a, b):
    la, lb = sorted([lum(a), lum(b)], reverse=True)
    return (la + 0.05) / (lb + 0.05)

JS_COLORS = """(sel) => {
  const out = [];
  const parse = s => { const m = s.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(',').map(x => parseFloat(x)); return {r:p[0], g:p[1], b:p[2], a: p.length > 3 ? p[3] : 1}; };
  for (const el of document.querySelectorAll(sel)) {
    if (!el.offsetParent && el !== document.body) continue;
    const fg = parse(getComputedStyle(el).color);
    let bg = null, n = el;
    while (n) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0.99) { bg = c; break; } n = n.parentElement; }
    if (!bg) bg = {r:255,g:255,b:255,a:1};
    out.push({sel, text: (el.textContent || '').trim().slice(0, 24), fg: [fg.r, fg.g, fg.b], bg: [bg.r, bg.g, bg.b]});
  }
  return out;
}"""
CONTRAST_SELECTORS = ["body", ".lead", ".kicker", ".brand", ".nav a", ".btn-primary", ".btn-secondary", ".facts li", ".notice p",
    ".card h3", ".card p", ".cards-can > li:first-child p", ".step-title", ".step-sub", ".price", ".price-card .price-sub", ".price-card li",
    ".plain li", ".faq summary", ".faq details p", ".site-footer p", ".site-footer a", ".sec-num", ".note", ".more a", ".mock figcaption"]

# 會滑入的區塊（要和 style.css 的 @supports 區塊同一組選取器；首屏不在內）
REVEAL = ("main section:not(.hero) .cards > li, main section:not(.hero) .steps > li, "
          "main section:not(.hero) .price-card, main section:not(.hero) .faq details, main section:not(.hero) .notice")
JS_REVEAL = """(sel) => [...document.querySelectorAll(sel)].map(e => { const c = getComputedStyle(e);
  return {t: (e.textContent||'').trim().slice(0,14), o: parseFloat(c.opacity), tf: c.transform}; })"""

def scroll_through(page, step=300, wait=60):
    h = page.evaluate("document.documentElement.scrollHeight"); y = 0
    while y < h:
        page.evaluate("y => window.scrollTo(0, y)", y); page.wait_for_timeout(wait); y += step
    page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)"); page.wait_for_timeout(300)

def at_rest(tf):
    return tf in ("none", "matrix(1, 0, 0, 1, 0, 0)")

def check_motion(br, base):
    for vw, vh, vtag in [(1280, 800, "desktop"), (390, 844, "mobile")]:
        ctx = br.new_context(viewport={"width": vw, "height": vh}); page = ctx.new_page()
        page.goto(f"{base}/index.html")
        sup = page.evaluate("CSS.supports('animation-timeline: view()')")
        n = len(page.evaluate(JS_REVEAL, REVEAL))
        check(n >= 20, f"motion-{vtag}: 有滑入區塊（{n} 個）")
        if sup:
            first = page.evaluate(JS_REVEAL, REVEAL)
            hidden = [x for x in first if x["o"] < 1]
            check(len(hidden) > 0, f"motion-{vtag}: 尚未捲動時下方區塊是隱藏的（{len(hidden)} 個 opacity<1）")
            hero = page.evaluate("[...document.querySelectorAll('.hero *')].filter(e => parseFloat(getComputedStyle(e).opacity) < 1).length")
            check(hero == 0, f"motion-{vtag}: 首屏沒有進場隱藏（{hero}）")
            scroll_through(page)
            after = page.evaluate(JS_REVEAL, REVEAL)
            bad = [x for x in after if x["o"] < 1 or not at_rest(x["tf"])]
            check(not bad, f"motion-{vtag}: 捲到底後所有區塊 opacity=1 且在原位 {bad[:3]}")
            sw = page.evaluate("document.documentElement.scrollWidth"); cw = page.evaluate("document.documentElement.clientWidth")
            check(sw <= cw, f"motion-{vtag}: 捲動後無橫向捲軸（{sw} <= {cw}）")
        else:
            print(f"  motion-{vtag}: 此瀏覽器不支援 view()，略過隱藏檢查")
        ctx.close()
        ctx = br.new_context(viewport={"width": vw, "height": vh}, reduced_motion="reduce"); page = ctx.new_page()
        page.goto(f"{base}/index.html")
        rm = [x for x in page.evaluate(JS_REVEAL, REVEAL) if x["o"] < 1 or not at_rest(x["tf"])]
        check(not rm, f"motion-{vtag}-reduced: 一開始所有區塊 opacity=1 且在原位 {rm[:3]}")
        pulse = page.evaluate("getComputedStyle(document.querySelector('.m-next')).animationName")
        check(pulse == "none", f"motion-{vtag}-reduced: 示意圖不動（animationName={pulse}）")
        ctx.close()
    # 不支援 view() 的瀏覽器：用 CSS 關掉該功能無法模擬，改靜態檢查 CSS 規則被 @supports 包住
    css = (ROOT / "style.css").read_text(encoding="utf-8")
    i = css.find("animation-timeline: view();")
    head = css[:i]
    sp, md = head.rfind("@supports (animation-timeline: view())"), head.rfind("@media")
    check(i > 0 and 0 <= sp < md and "no-preference" in head[md:],
          "style.css: animation-timeline 在 @supports 與 reduced-motion: no-preference 內")

def launch(pw):
    try:
        return launch_fixed(pw, "check_site")
    except RuntimeError:
        raise  # 登入失敗次數超過上限，不改用備用瀏覽器重試
    except Exception:
        # 本機瀏覽器版本與 Playwright 預期不同時，改用已裝的最新 chromium
        import glob, os
        base = os.path.expanduser("~/AppData/Local/ms-playwright")
        cands = sorted(glob.glob(base + "/chromium_headless_shell-*/chrome-headless-shell-win64/chrome-headless-shell.exe")
                       + glob.glob(base + "/chromium-*/chrome-win*/chrome.exe"))
        if not cands:
            raise
        print("  使用備用瀏覽器：", cands[-1])
        return launch_fixed(pw, "check_site", executable_path=cands[-1])

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--port", type=int, default=8765); args = ap.parse_args()
    SHOTS.mkdir(exist_ok=True)
    # 靜態檢查
    for name in PAGES:
        html = (ROOT / name).read_text(encoding="utf-8")
        p = Links(); p.feed(html)
        check(p.scripts == 0 and p.consent_scripts == 1, f"{name}: 只有一個同源 /consent.js，無其他 <script>（其他 {p.scripts}、consent {p.consent_scripts}）")
        check(p.inline_style == 0, f"{name}: 無 inline style 屬性（{p.inline_style}）")
        check(not p.ext_attrs, f"{name}: 無外部資源屬性 {p.ext_attrs}")
        check("Content-Security-Policy" in html, f"{name}: 有 CSP meta")
        if name == "index.html":
            print("--- index.html 所有連結 ---")
            for href, tgt, rel in p.links:
                print(f"  {href}  target={tgt} rel={rel}")
                if tgt == "_blank":
                    check(rel and "noopener" in rel, f"target=_blank 有 noopener：{href}")
            hrefs = [l[0] for l in p.links]
            for need in ["https://www.linkedin.com/in/linowendev", "https://chromewebstore.google.com/detail/kgjlpglgjpodnojcogbcgjnalpdalpih"]:
                check(need in hrefs, f"含連結 {need}")
            ids = set(re.findall(r'id="([^"]+)"', html))
            for h in hrefs:
                if h and h.startswith("#") and h != "#":
                    check(h[1:] in ids, f"錨點存在 {h}")
            check("contact@linowen.com" in html, "保留 contact@linowen.com")
            check("NT$299" in html, "保留價格 NT$299")

    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    handler.log_message = lambda *a, **k: None
    class Q(http.server.ThreadingHTTPServer): pass
    srv = Q(("127.0.0.1", args.port), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{args.port}"
    with sync_playwright() as pw:
        br = launch(pw)
        for name in PAGES:
            for vw, vh, vtag in [(1280, 800, "desktop"), (390, 844, "mobile")]:
                for scheme in ["light", "dark"]:
                    ctx = br.new_context(viewport={"width": vw, "height": vh}, color_scheme=scheme, java_script_enabled=True, has_touch=(vw < 500))
                    page = ctx.new_page()
                    reqs, cons = [], []
                    page.on("request", lambda r: reqs.append(r.url))
                    page.on("console", lambda m: cons.append((m.type, m.text)))
                    page.on("pageerror", lambda e: cons.append(("pageerror", str(e))))
                    page.goto(f"{base}/{name}", wait_until="load")
                    tag = f"{name.split('.')[0]}-{vtag}-{scheme}"
                    bad = [u for u in reqs if urlparse(u).hostname not in ("127.0.0.1",) and not u.startswith(("data:", "file:"))]
                    check(not bad, f"{tag}: 無外部請求（共 {len(reqs)} 個請求）{bad}")
                    csp = [c for c in cons if "content security policy" in c[1].lower() or "csp" in c[1].lower()]
                    check(not csp, f"{tag}: console 無 CSP 錯誤 {csp}")
                    errs = [c for c in cons if c[0] in ("error", "pageerror")]
                    check(not errs, f"{tag}: console 無錯誤 {errs}")
                    sw = page.evaluate("document.documentElement.scrollWidth"); cw = page.evaluate("document.documentElement.clientWidth")
                    check(sw <= cw, f"{tag}: 無橫向捲軸（scrollWidth {sw} <= {cw}）")
                    if name == "index.html":
                        # 展開全部 details 以便檢查對比（截圖仍用預設狀態）
                        low = []
                        for sel in CONTRAST_SELECTORS:
                            for it in page.evaluate(JS_COLORS, sel):
                                r = ratio(it["fg"], it["bg"])
                                if r < 4.5: low.append((sel, it["text"], round(r, 2)))
                        check(not low, f"{tag}: 抽查選取器文字對比 >= 4.5 {low}")
                        if vw < 500 or vtag == "desktop":
                            small = page.evaluate("""() => [...document.querySelectorAll('a.btn, .nav a, .brand, summary, .more a, .site-footer a')].filter(e => e.offsetParent).map(e => {const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0,16), Math.round(r.width), Math.round(r.height)]}).filter(x => x[2] < 44)""")
                            check(not small, f"{tag}: 觸控目標高度 >= 44px {small}")
                    scroll_through(page); page.evaluate("window.scrollTo(0, 0)"); page.emulate_media(reduced_motion="reduce"); page.wait_for_timeout(200)  # 整頁截圖不會捲動，改用 reduced-motion 讓所有區塊顯示
                    out = SHOTS / f"{tag}.png"
                    page.screenshot(path=str(out), full_page=True)
                    print("  截圖", out.relative_to(ROOT))
                    ctx.close()
        check_motion(br, base)
        # 縮減動態偏好：確認載入不出錯
        ctx = br.new_context(reduced_motion="reduce"); pg = ctx.new_page(); pg.goto(f"{base}/index.html")
        check(pg.evaluate("getComputedStyle(document.documentElement).scrollBehavior") == "auto", "reduced-motion: 不啟用平滑捲動")
        ctx.close(); br.close()
    srv.shutdown()
    print("\n結果：" + ("全部通過" if not fails else f"{len(fails)} 項失敗"))
    return 1 if fails else 0

if __name__ == "__main__":
    sys.exit(main())
