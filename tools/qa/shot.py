"""Block Pop QA: title -> START (demo) -> SKIP -> play (moves, drops, pops with fake verdicts) -> result, screenshots.
uv run --with playwright==1.62.0 python tools/qa/shot.py <out dir> [W H]"""
import sys, pathlib, time
from playwright.sync_api import sync_playwright
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
W, H = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (1280, 800)
URL = 'http://127.0.0.1:5461/?fake=1'
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': W, 'height': H})
    logs = []
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}'))
    pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
    pg.goto(URL); pg.wait_for_selector('#btnStart.in')
    pg.screenshot(path=str(out / '01_title.png'))
    pg.click('#btnStart', force=True); pg.wait_for_timeout(2600)
    pg.screenshot(path=str(out / '02_demo.png'))
    pg.wait_for_timeout(6000)
    pg.screenshot(path=str(out / '03_demo_card.png'))
    pg.click('#btnSkip', force=True); pg.wait_for_timeout(900)
    pg.screenshot(path=str(out / '04_play.png'))
    # drop the first picture block into the gap
    pg.evaluate("""() => { const {G,B,act} = window.__bp; const b = B.best(B.piece.type, B.piece.pic);
      while (B.piece.x < b.x) act('right'); while (B.piece.x > b.x) act('left'); act('drop'); }""")
    pg.wait_for_timeout(1500)
    pg.screenshot(path=str(out / '05_pop_card.png'))
    pg.wait_for_timeout(9000)
    pg.screenshot(path=str(out / '06_after_words.png'))
    # let the AI play a few pieces
    for i in range(14):
        pg.evaluate("""() => { const {G,B,act} = window.__bp; if (G.mode !== 'play' || !B.piece) return;
          const b = B.best(B.piece.type, B.piece.pic); let n = 0; while (B.piece.rot !== b.rot && n++ < 4) act('turn');
          n = 0; while (B.piece.x < b.x && n++ < 12) act('right'); n = 0; while (B.piece.x > b.x && n++ < 12) act('left'); act('drop'); }""")
        pg.wait_for_timeout(700)
        if i == 6: pg.screenshot(path=str(out / '07_mid.png'))
        st = pg.evaluate("() => window.__bp.G.mode")
        while st == 'word':
            pg.wait_for_timeout(800); st = pg.evaluate("() => window.__bp.G.mode")
    pg.screenshot(path=str(out / '08_late.png'))
    pg.evaluate("() => window.__bp.gameEnd(true)"); pg.wait_for_timeout(1500)
    pg.screenshot(path=str(out / '09_result.png'))
    print(pg.evaluate("() => ({mode: __bp.G.mode, popped: __bp.G.popped.length, ok: __bp.G.ok, score: __bp.G.score, lines: __bp.G.lines})"))
    print('\n'.join(logs[-20:]))
    b.close()
