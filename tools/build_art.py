"""Block Pop art from the user's files in design/ (Downloads, 2026-12-16):
- bg_src.png (2720 x 1530, the pastel arcade room; replaced 2026-12-16 by the user's second download, the first is
  bg_src_v1.png) -> assets/img/bg.webp: the Gemini ✦ in the bottom-right corner taken
  out by reverse alpha blending (48 px template design/gemini_mark_48.png x 0.59 at (2576, 1386) — the same spot and gain
  measured on Word Gacha's 2720-wide Gemini picture; fitted again here, best gain 0.6).
- logo_src.png (2048², transparent) -> assets/img/logo.webp: faint specks the generator left in the empty area are
  cleared (alpha only inside the logo's own blob, grown a little, is kept), trimmed, 1400 px wide, saturation x LOGO_SAT.
- hand.webp = the one hand all phonics games share (Toy Catch's file, fingertip at 37.5 % / 0 %).
uv run --with pillow --with numpy --with scipy python tools/build_art.py
"""
import pathlib, shutil
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = pathlib.Path(__file__).resolve().parent.parent
LOGO_SAT = 1.4
D, OUT = ROOT / 'design', ROOT / 'assets/img'
OUT.mkdir(parents=True, exist_ok=True)

# ── background ──
src = np.asarray(Image.open(D / 'bg_src.png').convert('RGB')).astype(np.float64)
a = np.clip(np.asarray(Image.open(D / 'gemini_mark_48.png').convert('RGB')).astype(np.float64).max(2) / 255 * .59, 0, .97)[..., None]
x0, y0 = 2576, 1386
y = src[y0:y0 + 48, x0:x0 + 48]
src[y0:y0 + 48, x0:x0 + 48] = (y - 255 * a) / (1 - a)
bg = Image.fromarray(np.clip(src.round(), 0, 255).astype(np.uint8))
bg.save(OUT / 'bg.webp', 'WEBP', quality=84, method=6)
bg.crop((x0 - 60, y0 - 60, x0 + 108, y0 + 108)).resize((504, 504), Image.NEAREST).save(D / 'check_mark_removed.png')

# ── logo ──
im = Image.open(D / 'logo_src.png').convert('RGBA')
px = np.asarray(im).copy()
al = px[..., 3]
lab, n = ndimage.label(al > 128)
sizes = ndimage.sum(np.ones_like(al), lab, range(1, n + 1))
keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > 400])          # the plate + the stars and sparkles round it
keep = ndimage.binary_dilation(keep, iterations=6)
px[..., 3] = np.where(keep, al, 0)
ys, xs = np.nonzero(px[..., 3] > 8)
pad = 12
box = (max(0, xs.min() - pad), max(0, ys.min() - pad), min(im.width, xs.max() + pad + 1), min(im.height, ys.max() + pad + 1))
logo = Image.fromarray(px).crop(box)
w = 1400
logo = logo.resize((w, round(logo.height * w / logo.width)), Image.LANCZOS)
# saturation +40 % (user 2026-12-16: "로고 채도 더 올려줘"); the white plate stays white
from PIL import ImageEnhance
rgb, al = logo.convert('RGB'), logo.getchannel('A')
logo = ImageEnhance.Color(rgb).enhance(LOGO_SAT).convert('RGBA'); logo.putalpha(al)
logo.save(OUT / 'logo.webp', 'WEBP', quality=90, method=6)
print('logo', box, logo.size, 'parts kept', int((sizes > 400).sum()))

shutil.copyfile(ROOT.parent / 'Toy-Catch/assets/img/hand.webp', OUT / 'hand.webp')
print('bg', bg.size)
