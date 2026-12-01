"""Prepare the site's pictures: the two engravings as Plate/Ice duotones, the avatar as an
Ink/Paper duotone, all AVIF. Duotones keep the site to its two hues; the credits say "tinted".

  python tools/prepare_media.py
"""
from pathlib import Path
import shutil
import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "media"
OUT = ROOT / "public" / "media"
OUT.mkdir(parents=True, exist_ok=True)


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


PLATE, ICE, INK, PAPER = rgb("#2950DB"), rgb("#EEF2FF"), rgb("#0B1B4F"), rgb("#FFFFFF")


def duotone(img, dark, light, gamma=1.0, autocontrast=True):
    g = ImageOps.grayscale(img)
    if autocontrast:
        g = ImageOps.autocontrast(g, cutoff=1)
    a = (np.asarray(g, float) / 255) ** gamma
    out = dark[None, None] * (1 - a[..., None]) + light[None, None] * a[..., None]
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def save(img, name, width, q=60):
    if img.width > width:
        img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    p = OUT / name
    img.save(p, "AVIF", quality=q, speed=4)
    print(f"{p.relative_to(ROOT)}: {img.width}x{img.height}, {p.stat().st_size / 1024:.1f} KB")


lower = duotone(Image.open(SRC / "lower-1669.jpg"), PLATE, ICE, gamma=0.9)
save(lower, "lower-1669.avif", 960)
save(lower, "lower-1669-480.avif", 480)
save(duotone(Image.open(SRC / "pettigrew-1860.jpg"), PLATE, ICE, gamma=0.9), "pettigrew-1860.avif", 720)
# for the stage, where the text sits on the Plate: the paper becomes Plate and the lines Ice,
# so the engraving is drawn on the blue instead of sitting on it as a light rectangle
save(duotone(Image.open(SRC / "lower-1669.jpg"), ICE, PLATE, gamma=1.6), "lower-1669-on-plate.avif", 960)
save(duotone(Image.open(SRC / "pettigrew-1860.jpg"), ICE, PLATE, gamma=1.6), "pettigrew-1860-on-plate.avif", 720)
me = Image.open(SRC / "me.jpg")
s = min(me.size)
me = me.crop(((me.width - s) // 2, (me.height - s) // 2, (me.width + s) // 2, (me.height + s) // 2))
save(duotone(me, INK, PAPER, gamma=0.85), "me.avif", 128, q=70)
for f in ("mri-4ch.mp4", "mri-4ch.jpg"):
    shutil.copy2(SRC / f, OUT / f)
