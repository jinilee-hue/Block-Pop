"""Game-screen cabinet (user 2026-12-16: "기계 틀이 작아서 … 점수판과 우측에 다음블럭 박스까지 다 안들어가네 기계를 완전 키워줘"):
design/cabinet_wide_src.png = one Figma AI image (gpt-image-2.5-flare, file YuUSyRCRk3eHPc4c49KxUl node 6:2) of a very wide
pastel cabinet in the title cabinet's style (bulb marquee, a big plain front panel, a control deck). White background cut out
(rembg birefnet-general), trimmed -> assets/img/cabinet_wide.webp. Every game panel sits on its front.
U2NET_HOME=~/.cache/rembg uv run --with "rembg[cpu]" --with pillow --with numpy --with scipy python tools/cut_cabinet_wide.py
"""
import pathlib
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from rembg import remove, new_session

ROOT = pathlib.Path(__file__).resolve().parent.parent
src = Image.open(ROOT / 'design/cabinet_wide_src.png').convert('RGB')
a = np.asarray(remove(src, session=new_session('birefnet-general'), only_mask=True)).astype(np.float32) / 255
lab, n = ndi.label(a > 0.5)
if n > 1:
    sizes = ndi.sum(np.ones_like(a), lab, range(1, n + 1))
    a = a * ndi.binary_dilation(lab == (1 + int(np.argmax(sizes))), iterations=4)
rgba = src.convert('RGBA'); rgba.putalpha(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)))
bb = rgba.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
rgba = rgba.crop(bb)
rgba.save(ROOT / 'assets/img/cabinet_wide.webp', 'WEBP', quality=90, method=6)
print('cabinet_wide', rgba.size, 'aspect', round(rgba.width / rgba.height, 3))
