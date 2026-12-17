"""Game-screen cabinet sized to the game (user 2026-12-16: "게임화면 지금 기계틀이랑 화면이 안맞잖아 해결 방법 없어?"):
assets/img/cabinet_wide.webp (tools/cut_cabinet_wide.py) made wider and taller WITHOUT stretching its look:
- wider: a 70 px column strip from the middle (one marquee-bulb period; marquee light, front panel, deck and base are all even
  across) is repeated, so the bulbs keep their spacing;
- taller: an even band of the front panel (rows 300-600) is resampled taller.
The front panel's inside then holds every game panel; game.css scales the game into it.
-> assets/img/cabinet_game.webp; prints the panel box (px) for css/style.css #gameCab / #game.
uv run --with pillow --with numpy python tools/build_game_cabinet.py
"""
import pathlib
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
im = Image.open(ROOT / 'assets/img/cabinet_wide.webp').convert('RGBA')
W, H = im.size
PERIOD, TILES = 70, 9                     # bulb spacing (autocorrelation of the bulb row), strips added
BAND, BAND_TO = (300, 600), 856           # front-panel rows stretched (300 px -> 856 px)
PANEL = (104, 212, 1406, 716)             # inside of the front panel in cabinet_wide px (measured)
c = W // 2 - PERIOD // 2
a = np.asarray(im)
strip = a[:, c:c + PERIOD]
wide = np.concatenate([a[:, :c + PERIOD]] + [strip] * TILES + [a[:, c + PERIOD:]], axis=1)
img = Image.fromarray(wide)
top, mid, bot = img.crop((0, 0, img.width, BAND[0])), img.crop((0, BAND[0], img.width, BAND[1])), img.crop((0, BAND[1], img.width, H))
mid = mid.resize((img.width, BAND_TO), Image.LANCZOS)
dx, dy = PERIOD * TILES, BAND_TO - (BAND[1] - BAND[0])
out = Image.new('RGBA', (img.width, top.height + mid.height + bot.height))
out.paste(top, (0, 0)); out.paste(mid, (0, top.height)); out.paste(bot, (0, top.height + mid.height))
# the front panel ('screen') in the board's aqua, one step lighter than the board's plates; the cabinet's pink frame, its flat
# inner border, the marquee and the deck stay (user 2026-12-16: "배경컬러를 … 테트리스 판 컬러에 맞게" → "기계에서 화면 컬러만" →
# "파란색 화면 틀 제대로 들어갔는지 다시 확인해"). Screen = the RECESSED rounded panel only (measured on cabinet_wide: x 98..W-98,
# y 192..720 + the added height, corners r 28) — a soft-edged rounded-rect mask; inside it hue -> 189 deg, s x1.15, v x.96.
px = np.asarray(out).astype(np.float32) / 255
rgb = px[..., :3]
mx, mn = rgb.max(-1), rgb.min(-1)
v = mx; s_ = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
# (inset 4 px inside the recess's dark rim line — x 95 / W-96, y 190 / 720 — so the pink rim stays round the screen and it
# reads as set INTO the frame; recolouring the rim too made the screen look bigger than the frame: user 2026-12-17
# "파란색 화면이 분홍색 틀보다 크게 삐져나간듯해")
X0, Y0, X1, Y1, R = 99, 193, out.width - 100, 720 + dy - 3, 27
yy, xx = np.mgrid[0:out.height, 0:out.width].astype(np.float32)
qx = np.maximum(np.maximum(X0 + R - xx, xx - (X1 - R)), 0); qy = np.maximum(np.maximum(Y0 + R - yy, yy - (Y1 - R)), 0)
inside = (xx >= X0) & (xx <= X1) & (yy >= Y0) & (yy <= Y1)
d = np.where(inside, np.hypot(qx, qy) - R, 1e3)               # <= 0 inside the rounded rect
mask = np.clip(0.5 - d / 1.5, 0, 1) * (px[..., 3] > .5)
h2, s2, v2 = 189 / 360, np.clip(s_ * 1.15, 0, 1), v * .96
i = np.floor(h2 * 6); f = h2 * 6 - i
p_, q_, t_ = v2 * (1 - s2), v2 * (1 - s2 * f), v2 * (1 - s2 * (1 - f))
new = {0: (v2, t_, p_), 1: (q_, v2, p_), 2: (p_, v2, t_), 3: (p_, q_, v2), 4: (t_, p_, v2), 5: (v2, p_, q_)}[int(i) % 6]
for k in range(3):
    rgb[..., k] = rgb[..., k] * (1 - mask) + new[k] * mask
px[..., :3] = rgb
out = Image.fromarray((np.clip(px, 0, 1) * 255).round().astype(np.uint8), 'RGBA')
out.save(ROOT / 'assets/img/cabinet_game.webp', 'WEBP', quality=90, method=6)
print('cabinet_game', out.size, 'panel inside', (PANEL[0], PANEL[1], PANEL[2] + dx, PANEL[3] + dy))
