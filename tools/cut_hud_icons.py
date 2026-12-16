"""HUD icons (LEVEL flag, SCORE star, WORDS bubble) from the user's Gemini images (design/hud_*_src.png, 2026-12-16:
"상단에 들어가는 아이콘들 내가 다운로드에 다운받아놨어 교체해줘") -> assets/img/hud_*.webp
They come with real alpha; keep the biggest opaque blob (drops the ✦ mark in the corner), trim with a little room, 256 px.
uv run --with pillow --with numpy --with scipy python tools/cut_hud_icons.py
"""
import pathlib
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = pathlib.Path(__file__).resolve().parent.parent
for name in ('star', 'flag', 'bubble'):
    im = Image.open(ROOT / f'design/hud_{name}_src.png').convert('RGBA')
    a = np.asarray(im).copy()
    lab, n = ndimage.label(a[..., 3] > 24)
    big = 1 + int(np.argmax(ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))))
    keep = ndimage.binary_dilation(lab == big, iterations=6)          # (the soft edge around it stays)
    a[..., 3] = np.where(keep, a[..., 3], 0)
    ys, xs = np.nonzero(a[..., 3] > 8)
    pad = 12
    box = (max(0, xs.min() - pad), max(0, ys.min() - pad), min(a.shape[1], xs.max() + pad), min(a.shape[0], ys.max() + pad))
    out = Image.fromarray(a).crop(box)
    w, h = out.size; s = 256 / max(w, h)
    out = out.resize((round(w * s), round(h * s)), Image.LANCZOS)
    sq = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); sq.paste(out, ((256 - out.size[0]) // 2, (256 - out.size[1]) // 2))
    sq.save(ROOT / f'assets/img/hud_{name}.webp', quality=92, method=6)
    print(name, n, 'blobs', box, '->', out.size)
