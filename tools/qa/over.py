"""Block Pop QA: pause overlay, top-out -> GOOD TRY result, Next -> a fresh round, keyboard moves.
uv run --with playwright==1.62.0 python tools/qa/over.py <out dir>"""
import sys, pathlib
from playwright.sync_api import sync_playwright
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 1280, 'height': 800})
    logs = []
    pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
    pg.goto('http://127.0.0.1:5461/?fake=1&nodemo=1'); pg.wait_for_timeout(1200)
    pg.keyboard.press('Enter'); pg.wait_for_timeout(1500)
    x0 = pg.evaluate('() => __bp.B.piece.x')
    pg.keyboard.press('ArrowLeft'); pg.keyboard.press('ArrowLeft'); pg.wait_for_timeout(100)
    x1 = pg.evaluate('() => __bp.B.piece.x')
    pg.keyboard.press('KeyP'); pg.wait_for_timeout(500)
    pg.screenshot(path=str(out / 'pause.png'))
    paused = pg.evaluate('() => __bp.G.paused')
    pg.click('#btnResume'); pg.wait_for_timeout(300)
    # fill the board up to the top (no full rows) and drop -> the next piece can't come in
    pg.evaluate("""() => { const {B, act} = __bp; for (let y = 2; y < B.grid.length; y++) for (let x = 1; x < 10; x++) B.grid[y][x] = {c: 'blue'};
      act('drop'); }""")
    pg.wait_for_timeout(2600)
    pg.screenshot(path=str(out / 'over.png'))
    res = pg.evaluate("() => ({mode: __bp.G.mode, title: document.querySelector('#resTitle').textContent})")
    pg.click('#btnNext'); pg.wait_for_timeout(800)
    pg.screenshot(path=str(out / 'next.png'))
    print({'x0': x0, 'x1': x1, 'paused': paused, **res, 'mode_after': pg.evaluate('() => __bp.G.mode'), 'save': pg.evaluate("() => localStorage.getItem('bp.level.v1')"), 'progress': pg.evaluate("() => JSON.stringify(PhonicsProgress.get('block-pop'))")[:200]}, logs)
    b.close()
