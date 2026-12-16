"""Block Pop QA: the demo's hand, a word turn (mic + JUMP), pause, 4:3 and 16:9 layouts.
uv run --with playwright==1.62.0 python tools/qa/states.py <out dir>"""
import sys, pathlib
from playwright.sync_api import sync_playwright
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
DROP = """() => { const {G,B,act} = window.__bp; const b = B.best(B.piece.type, B.piece.pic); let n = 0;
  while (B.piece.rot !== b.rot && n++ < 4) act('turn'); n = 0; while (B.piece.x < b.x && n++ < 12) act('right');
  n = 0; while (B.piece.x > b.x && n++ < 12) act('left'); act('drop'); }"""
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for W, H in ((1280, 800), (1024, 768), (1920, 1080)):
        pg = b.new_page(viewport={'width': W, 'height': H})
        logs = []
        pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
        pg.goto('http://127.0.0.1:5461/?fake=1'); pg.wait_for_selector('#btnStart.in')
        if W == 1280:
            pg.click('#btnStart', force=True)
            for i, t in enumerate((4200, 900, 900, 900)):
                pg.wait_for_timeout(t); pg.screenshot(path=str(out / f'demo_{i}.png'))
            pg.wait_for_timeout(5200); pg.screenshot(path=str(out / 'demo_mic.png'))
            pg.click('#btnSkip', force=True); pg.wait_for_timeout(700)
        else:
            pg.screenshot(path=str(out / f'title_{W}.png'))
            pg.goto('http://127.0.0.1:5461/?fake=1&nodemo=1'); pg.wait_for_selector('#btnStart.in')
            pg.click('#btnStart', force=True); pg.wait_for_timeout(1500)
        pg.evaluate("() => { window.__bp.fake.push('silence', 'unclear', 'silence', 'silence'); }")
        pg.evaluate(DROP); pg.wait_for_timeout(2900)
        pg.screenshot(path=str(out / f'word_{W}.png'))
        pg.wait_for_timeout(3000)
        pg.screenshot(path=str(out / f'word2_{W}.png'))
        print(W, logs)
        pg.close()
    b.close()
