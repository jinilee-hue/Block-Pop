"""START button = cut out of the user's intro mock-up (design/ref_intro.png, 2720 x 1530) so it is exactly the reference's
(user 2026-12-16: "start 버튼은 래퍼런스 준거랑 동일하게"). Matte = rembg birefnet-general on a crop (Phonics Puzzle's
cut_art.py way), biggest blob kept -> assets/img/start.webp (+ design/work/start_cut.png).
U2NET_HOME=~/.cache/rembg uv run --with "rembg[cpu]" --with pillow --with numpy --with scipy python tools/cut_start.py
"""
import pathlib
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from rembg import remove, new_session

ROOT = pathlib.Path(__file__).resolve().parent.parent
ref = Image.open(ROOT / 'design/ref_intro.png').convert('RGB')
BOX = (1010, 1235, 1710, 1490)
crop = ref.crop(BOX)
a = np.asarray(remove(crop, session=new_session('birefnet-general'), only_mask=True)).astype(np.float32) / 255
lab, n = ndi.label(a > 0.5)
if n > 1:
    sizes = ndi.sum(np.ones_like(a), lab, range(1, n + 1))
    a = a * ndi.binary_dilation(lab == (1 + int(np.argmax(sizes))), iterations=6)
rgba = crop.convert('RGBA')
rgba.putalpha(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)))
bb = rgba.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
rgba = rgba.crop(bb)
(ROOT / 'design/work').mkdir(parents=True, exist_ok=True)
rgba.save(ROOT / 'design/work/start_cut.png')
rgba.save(ROOT / 'assets/img/start.webp', 'WEBP', quality=92, method=6)
print('start at', (BOX[0] + bb[0], BOX[1] + bb[1]), rgba.size)
