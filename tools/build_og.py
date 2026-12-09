"""Open Graph images, 1200x630, one per page: a small copy of the LinkedIn banner (a picture
plate on the left, a title plate on the right, Mist around, the halftone band below). The
picture is the page's own: the heart for the home page, each demo's own still, the PINN's
trained grid, and for the Carbopol study the drain (dots condensing onto a grid).
v3, M5.3: the home page, the Lab and About use frames the site renders of itself (capture mode,
scripts/capture.mjs, in media/raw/frames/og-<state>/0001.png); the Work index shares the study's.

  node scripts/capture.mjs --name og-hero --state hero --w 1200 --h 630 --full
  node scripts/capture.mjs --name og-pinn --state pinn --w 1200 --h 630 --t 0.3   (and og-fibres)
  python tools/build_og.py
"""
import json
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
from halftone import COL, ROOT, hex_rgb  # noqa: E402

CACHE = ROOT / "tools" / ".cache" / "fonts"
VAR = CACHE / "Archivo[wdth,wght].ttf"
OUT = ROOT / "public" / "og"
OUT.mkdir(parents=True, exist_ok=True)


def static(wdth, wght):
    p = CACHE / f"archivo-{wdth}-{wght}.ttf"
    if not p.exists():
        instancer.instantiateVariableFont(TTFont(VAR), {"wdth": wdth, "wght": wght}).save(p)
    return str(p)


DISPLAY, BODY = static(68, 250), static(100, 400)
W, H, M, G, R = 1200, 630, 28, 20, 26
POSTERS = ROOT / "public" / "posters"


def band(img, top):
    d = ImageDraw.Draw(img)
    sig = hex_rgb(COL["signal"])
    rows = (H - top) // 6
    for i in range(rows):
        t = (i + 0.5) / rows
        r = min(3.7, 3.7 * t ** 1.6)
        if r < 0.3:
            continue
        y = top + i * 6 + 3
        for x in range(3 if i % 2 == 0 else 0, W + 6, 6):
            d.ellipse((x - r, y - r, x + r, y + r), fill=sig)


def wrap(draw, text, font, width):
    words, lines = text.split(), [""]
    for w in words:
        t = (lines[-1] + " " + w).strip()
        if draw.textlength(t, font=font) > width and lines[-1]:
            lines.append(w)
        else:
            lines[-1] = t
    return lines


FRAMES = ROOT / "media" / "raw" / "frames"


def make(name, title, sub, art="hero-mobile.avif", fit="contain", focus=0.5):
    """art: a poster under public/posters, or a Path; focus: where a cover crop centres, 0..1 across."""
    heart = Image.open(art if isinstance(art, Path) else POSTERS / art).convert("RGB")
    img = Image.new("RGB", (W, H), hex_rgb(COL["mist"]))
    band(img, int(H * 0.72))
    d = ImageDraw.Draw(img)
    plate = hex_rgb(COL["plate"])
    lw = int((W - 2 * M - G) * 0.47)
    top, bot = M, H - M - 36
    d.rounded_rectangle((M, top, M + lw, bot), radius=R, fill=plate)
    d.rounded_rectangle((M + lw + G, top, W - M, bot), radius=R, fill=plate)
    # the poster's ground is Plate, so fit it inside the plate and clip it to the rounded shape
    pw, ph = (lw - 24, bot - top - 24) if fit == "contain" else (lw, bot - top)
    k = (min if fit == "contain" else max)(pw / heart.width, ph / heart.height)
    hw, hh = int(heart.width * k), int(heart.height * k)
    hp = heart.resize((hw, hh), Image.LANCZOS)
    layer = Image.new("RGB", (W, H), plate)
    ox = (lw - hw) // 2 if fit == "contain" else int(min(0, max(lw - hw, lw / 2 - hw * focus)))
    layer.paste(hp, (M + ox, top + (bot - top - hh) // 2))
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).rounded_rectangle((M, top, M + lw, bot), radius=R, fill=255)
    img.paste(layer, (0, 0), mask)
    tx = M + lw + G + 40
    tw = W - M - 40 - tx
    ice, peri = hex_rgb(COL["ice"]), hex_rgb(COL["periwinkle"])
    size = 70
    f = ImageFont.truetype(DISPLAY, size)
    lines = wrap(d, title, f, tw)
    while len(lines) > 3 and size > 44:
        size -= 4
        f = ImageFont.truetype(DISPLAY, size)
        lines = wrap(d, title, f, tw)
    fs = ImageFont.truetype(BODY, 26)
    sub_lines = wrap(d, sub, fs, tw)
    block = len(lines) * size * 1.05 + 22 + len(sub_lines) * 34
    y = top + (bot - top - block) / 2
    for ln in lines:
        d.text((tx, y), ln, font=f, fill=ice)
        y += size * 1.05
    y += 22
    for ln in sub_lines:
        d.text((tx, y), ln, font=fs, fill=peri)
        y += 34
    p = OUT / f"{name}.png"
    img.quantize(colors=48, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(p, optimize=True)
    print(p.relative_to(ROOT), round(p.stat().st_size / 1024), "KB")


make("home", "I teach physics to neural networks.", "Tomás Erdmannsdörffer, ML engineer in Santiago, Chile",
     art=FRAMES / "og-hero" / "0001.png", fit="cover")
make("work", "Work.", "Research and projects by Tomás Erdmannsdörffer", art="drain-mobile.avif", fit="cover")
make("lab", "Lab.", "Five demos of scientific machine learning that run in your browser",
     art=FRAMES / "og-pinn" / "0001.png", fit="cover", focus=0.78)
make("about", "Who I am.", "Tomás Erdmannsdörffer, ML engineer in Santiago, Chile",
     art=FRAMES / "og-fibres" / "0001.png", fit="cover", focus=0.8)
make("work-carbopol-pinn-compression", "Smaller PINNs for Carbopol flow", "92% smaller; it keeps the flow's direction, not its overall accuracy",
     art="drain-mobile.avif", fit="cover")
make("work-lvad-rm", "Heart-pump speed with reward machines", "From pump signals alone: long valve closures from 2.80 to 0.18 per 100 beats",
     art="motion-mobile.avif", fit="cover")


def congestion_art():
    """v5, M20.5: RouteGraph's picture, the routing congestion of one test design as dots, their
    radius the congestion (tools/data/routegraph_congestion.csv, read from the project's figure)."""
    import numpy as np
    c = np.loadtxt(ROOT / "tools" / "data" / "routegraph_congestion.csv", delimiter=",", comments="#")
    v = np.clip(c / np.percentile(c[c > 0.05], 97), 0, 1)
    n, s = c.shape[0], 22
    img = Image.new("RGB", (n * s, n * s), hex_rgb(COL["plate"]))
    d, ice = ImageDraw.Draw(img), hex_rgb(COL["ice"])
    for i in range(n):
        for j in range(n):
            r = 0.49 * s * v[i, j]
            if r > 1.4:
                x, y = (j + 0.5) * s, (i + 0.5) * s
                d.ellipse((x - r, y - r, x + r, y + r), fill=ice)
    p = ROOT / "tools" / ".cache" / "og-routegraph.png"
    img.save(p)
    return p


make("work-routegraph", "Routing congestion from graphs", "On CircuitNet-N28 the placement grid adds nothing; the nets carry the signal",
     art=congestion_art(), fit="contain")
DEMOS = {"pinn-playground": ("PINN Playground", "pinn-mobile.avif", "contain"),
         "rag-scientific-ml": ("Ask the papers", "demos/rag-mobile.avif", "contain"),
         "fno-vs-solver": ("Operator vs. Solver", "demos/fno-mobile.avif", "cover"),
         "fluid-playground": ("Fluid Playground", "demos/fluid-mobile.avif", "cover"),
         "optimizer-race": ("Optimizer Race", "demos/optim-mobile.avif", "cover")}
for slug, (title, art, fit) in DEMOS.items():
    make(f"demo-{slug}", title, "A demo that runs in your browser. Tomás Erdmannsdörffer", art=art, fit=fit)
