#!/usr/bin/env python3
import http.server, socketserver, threading, functools, sys, os, json
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8791

def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("127.0.0.1", PORT), handler) as httpd:
        httpd.serve_forever()

t = threading.Thread(target=serve, daemon=True); t.start()

results = []
def check(name, cond, got=None):
    results.append({"name": name, "ok": bool(cond), "got": got})

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 1280, "height": 900})
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    page.goto(f"http://127.0.0.1:{PORT}/index.html")
    page.wait_for_timeout(500)
    check("title", "국민연금 수령 시기 계산소" in page.title(), page.title())
    check("no page errors", len(errs) == 0, errs[:3])
    check("기본 정상 만 63세", "만 63세" in page.inner_text("#sum"), page.inner_text("#sum"))
    sub = page.inner_text("#sumSub")
    check("1964-5 시작 2027년 6월", "2027년 6월" in sub, sub)
    check("정상 월 1,000,000원", "1,000,000원" in sub, sub)
    check("막대 11개", page.locator("#bars .scorebar").count() == 11, page.locator("#bars .scorebar").count())
    check("표 11행", page.locator("#optTable tr").count() == 11, page.locator("#optTable tr").count())
    check("옵션 셀렉트 11개", page.locator("#optSelect option").count() == 11)

    page.select_option("#optSelect", "e5")
    page.wait_for_timeout(200)
    s = page.inner_text("#sum")
    check("5년 조기 선택 표시", "5년 일찍" in s and "만 58세" in s, s)
    sub2 = page.inner_text("#sumSub")
    check("5년 조기 월 700,000원", "700,000원" in sub2, sub2)
    check("5년 조기 손익분기 74.7세", "74.7세" in sub2, sub2)

    page.select_option("#optSelect", "l5")
    page.wait_for_timeout(200)
    check("5년 연기 월 1,360,000원", "1,360,000원" in page.inner_text("#sumSub"), page.inner_text("#sumSub"))
    check("5년 연기 손익분기 81.9세", "81.9세" in page.inner_text("#sumSub"), page.inner_text("#sumSub"))

    page.fill("#birthYear", "1969")
    page.dispatch_event("#birthYear", "input")
    page.wait_for_timeout(200)
    check("1969년생 정상 65세", "만 65세" in page.inner_text("#ageNote"), page.inner_text("#ageNote"))

    page.select_option("#compareAge", "90")
    page.wait_for_timeout(200)
    check("기준 나이 90세 반영", "90세까지" in page.inner_text("#optDetail"), page.inner_text("#optDetail")[:200])

    page.click("#demo")
    page.wait_for_timeout(200)
    check("예시 버튼 1964 복원", page.input_value("#birthYear") == "1964", page.input_value("#birthYear"))

    page.screenshot(path=os.path.join(ROOT, "screenshots", "01-desktop.png"), full_page=False)
    page.set_viewport_size({"width": 390, "height": 844})
    page.wait_for_timeout(300)
    page.screenshot(path=os.path.join(ROOT, "screenshots", "02-mobile.png"), full_page=False)
    page.set_viewport_size({"width": 1280, "height": 900})
    page.goto(f"http://127.0.0.1:{PORT}/guide.html")
    check("guide 로드", "무엇을 보고 고르나" in page.inner_text("h1"), page.inner_text("h1"))
    page.goto(f"http://127.0.0.1:{PORT}/about.html")
    check("about 로드", "ABOUT" in page.inner_text(".eyebrow") or "만들었습니다" in page.inner_text("h1"))
    page.goto(f"http://127.0.0.1:{PORT}/privacy.html")
    check("privacy 로드", "브라우저 밖으로 나가지 않습니다" in page.inner_text("h1"), page.inner_text("h1"))
    b.close()

fails = [r for r in results if not r["ok"]]
print(json.dumps({"pass": len(results) - len(fails), "total": len(results), "fails": fails}, ensure_ascii=False))
sys.exit(1 if fails else 0)
