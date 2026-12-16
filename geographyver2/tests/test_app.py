#!/usr/bin/env python3
"""Automatic tests. One-time setup:  pip install playwright && playwright install chromium
Run from the app folder:  python3 tests/test_app.py"""
import json, os, re, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8799
URL = f"http://localhost:{PORT}/"
server = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)

def click(page, name, exact=True): page.get_by_role("button", name=name, exact=exact).click()
def store(page, expression): return page.evaluate(expression)

def open_chapter(page):
    page.goto(URL); page.wait_for_selector(".grid .open"); page.locator(".grid .open").click(); page.wait_for_selector(".line")

def test_home(page):
    page.goto(URL); page.wait_for_selector(".grid")
    assert page.locator(".grid button").count() == 40
    assert page.locator(".grid button:not([disabled])").count() == len(json.load(open(f"{ROOT}/data/chapters.json")))

def test_reading_and_phrases(page):
    open_chapter(page); click(page, "1-2")
    page.locator(".ph", has_text="Pacific").click()
    assert page.locator("#pop .big").count() == 2                       # the phrase, then the word
    page.locator("#pop").get_by_role("button", name="単語帳に追加").first.click()
    assert store(page, "Store.wordKeys()") == ["pacific ocean"]
    click(page, "閉じる"); click(page, "← 章を選ぶ")
    assert page.get_by_role("button", name="単語帳（今日の復習：1）").count() == 1

def test_quiz_and_scores(page):
    open_chapter(page); click(page, "復習")
    assert not page.locator(".passage").is_visible()
    click(page, "本文を見る"); assert page.locator(".passage").is_visible()
    for n in range(5):
        assert page.locator(".opt").count() == 3
        right = store(page, f"C.groups[0].quiz[{n}].options[0]")
        wrong = store(page, f"C.groups[0].quiz[{n}].options[1]")
        page.get_by_role("button", name=wrong if n == 0 else right, exact=True).click(); click(page, "次へ")
    assert "5問中4問正解" in page.locator(".panel .big").inner_text()
    click(page, "間違えた問題をもう一度"); assert page.locator(".opt").count() == 3
    assert store(page, 'Store.progress("ch01-g1","quiz")') == {"best": 4, "total": 5}
    assert store(page, 'JSON.parse(localStorage.geoAns)["ch01-g1-q1"].wrong') == 1

def exact(text): return re.compile(f"^{re.escape(text)}$")

def test_matching_order_listening_and_bar(page):
    open_chapter(page); click(page, "復習"); click(page, "組み合わせ")
    for ja in page.locator(".slot").evaluate_all("e=>e.map(s=>s.ja)"):
        page.locator("button.tile").filter(has_text=exact(ja)).first.click()
        page.evaluate("j=>[...document.querySelectorAll('.slot')].find(x=>x.ja==j&&!x.done).click()", ja)
    assert "全部できました" in page.locator(".panel p").first.inner_text()
    click(page, "並べかえ")
    lines = store(page, "C.parts.flatMap(p=>p[1])")
    for _ in range(2):
        tiles = page.locator(".drop + .row button").all_inner_texts()
        want = next(l for l in lines if sorted(l.split(" ")) == sorted(tiles))
        for word in want.split(" "): page.locator(".drop + .row button").filter(has_text=exact(word)).first.click()
        click(page, "答え合わせ"); assert "正解です" in page.locator("[role=status]").inner_text(); click(page, "次の文へ")
    assert len(store(page, 'Store.progress("ch01-g1","order")')["done"]) == 2
    click(page, "リスニング"); click(page, "答えを見る"); click(page, "答え合わせ")
    assert store(page, 'Store.progress("ch01-g1","gap")') is None           # looking at the answers does not count
    click(page, "全部もう一度")
    for i, a in enumerate(page.locator("input.gap").evaluate_all("e=>e.map(x=>x.answer)")): page.locator("input.gap").nth(i).fill(a)
    click(page, "答え合わせ"); assert store(page, 'Store.progress("ch01-g1","gap")')["best"] == 14
    click(page, "← 章を選ぶ")
    assert float(page.locator(".bar i").first.get_attribute("style").split(":")[1].strip("%; ")) > 0

def test_spaced_repetition(page):
    page.goto(URL); page.wait_for_selector(".grid")
    store(page, 'Store.addWord("this","これ|これ"); Store.addWord("land","陸|りく")')
    page.reload(); page.wait_for_selector(".grid"); click(page, "単語帳（今日の復習：2）", exact=False)
    click(page, "今日の単語を復習"); missed = False
    while page.locator("input").count():
        big = page.locator(".big").inner_text()
        k = big if big in ("this", "land") else {"これ": "this", "陸": "land"}[big]
        answer = {"this": "これ", "land": "陸"}[k] if big == k else k
        if k == "land" and not missed: answer = "zzz"; missed = True
        page.locator("input").fill(answer); click(page, "答え合わせ"); click(page, "次へ")
    words = store(page, "[Store.word('this'),Store.word('land')]")
    assert words[0]["box"] == 1 and words[0]["due"] > 0                    # right both ways: one level up
    assert words[1]["box"] == 0 and words[1]["due"] == 0                   # a mistake keeps it due

def test_old_progress_is_converted(page):
    page.goto(URL); page.wait_for_selector(".grid")
    page.evaluate('''localStorage.geoProg=JSON.stringify({"0:n":3,"0:0:quiz":{best:4,total:5},"0:2:order":{done:["Islands are small areas of land."],total:6}})''')
    page.reload(); page.wait_for_selector(".grid")
    assert store(page, 'Store.progress("ch01-g1","quiz")') == {"best": 4, "total": 5}
    assert store(page, 'Store.progress("ch01-g3","order").done[0] === sid("Islands are small areas of land.")')
    assert not [k for k in json.loads(page.evaluate("localStorage.geoProg")) if k[0].isdigit()]

tests = [v for k, v in sorted(globals().items()) if k.startswith("test_")]
failed = 0
with sync_playwright() as p:
    browser = p.chromium.launch()
    for test in tests:
        page = browser.new_context().new_page(); errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        try:
            test(page); assert not errors, errors; print("PASS", test.__name__)
        except Exception as e:
            failed += 1; print("FAIL", test.__name__, "-", (str(e).splitlines() or [repr(e)])[0][:200])
    browser.close()
server.terminate()
print(f"{len(tests) - failed} of {len(tests)} passed"); sys.exit(1 if failed else 0)
