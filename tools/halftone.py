"""A small software halftone renderer for the posters: the same dots, camera and
lighting rules as the live scene, drawn with Pillow. Used by tools/bake_posters.py."""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parent.parent
TOKENS = json.loads((ROOT / "design" / "tokens.json").read_text(encoding="utf-8"))
COL = {k: v["$value"] for k, v in TOKENS["color"].items()}


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


# ---------------------------------------------------------------- cameras
# Body axes of the Rodero mesh (DICOM LPS): +x patient left, +y posterior, +z superior.
ANTERIOR = np.array([0.0, -1.0, 0.0])
LEFT = np.array([1.0, 0.0, 0.0])
SUPERIOR = np.array([0.0, 0.0, 1.0])


def orbit(target, dist, az_deg, el_deg):
    """Camera position around `target`: az rotates from anterior toward the patient's left
    (a left anterior oblique view), el raises it toward the head."""
    az, el = np.radians(az_deg), np.radians(el_deg)
    d = np.cos(el) * (np.cos(az) * ANTERIOR + np.sin(az) * LEFT) + np.sin(el) * SUPERIOR
    return np.asarray(target, float) + dist * d


def camera(pos, target, up=SUPERIOR, fov=30.0):
    pos, target = np.asarray(pos, float), np.asarray(target, float)
    f = target - pos
    f /= np.linalg.norm(f)
    r = np.cross(f, up)
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    return {"pos": pos, "target": target, "f": f, "r": r, "u": u, "fov": fov}


def project(P, cam, W, H):
    d = P - cam["pos"]
    x, y, z = d @ cam["r"], d @ cam["u"], d @ cam["f"]
    focal = (H / 2) / np.tan(np.radians(cam["fov"]) / 2)
    z = np.maximum(z, 1e-6)
    return W / 2 + focal * x / z, H / 2 - focal * y / z, z, focal


def light_dir(cam, side=-0.55, up=0.65, toward=-0.55):
    """A key light from the viewer's upper left, toward the viewer, as in the banner."""
    l = side * cam["r"] + up * cam["u"] + toward * cam["f"]
    return l / np.linalg.norm(l)


def visible_by_depth(sx, sy, z, cell, W, H, eps):
    """Point-splat z-buffer: a dot shows if it is within eps of the nearest dot in its cell."""
    cx = np.clip((sx / cell).astype(int), 0, int(W / cell) + 1)
    cy = np.clip((sy / cell).astype(int), 0, int(H / cell) + 1)
    key = cy * (int(W / cell) + 2) + cx
    zmin = np.full(key.max() + 1, np.inf)
    np.minimum.at(zmin, key, z)
    return z <= zmin[key] + eps


# ---------------------------------------------------------------- drawing
class Canvas:
    """Draws at `ss`x supersampling, then downsamples, so the dots are antialiased."""

    def __init__(self, W, H, bg="plate", ss=3):
        self.W, self.H, self.ss = W, H, ss
        self.img = Image.new("RGB", (W * ss, H * ss), hex_rgb(COL[bg]))
        self.draw = ImageDraw.Draw(self.img)

    def dots(self, sx, sy, r, color="halftone", min_r=0.35):
        c = hex_rgb(COL[color]) if isinstance(color, str) else color
        s = self.ss
        keep = (r >= min_r) & (sx > -10) & (sx < self.W + 10) & (sy > -10) & (sy < self.H + 10)
        for x, y, rr in zip(sx[keep] * s, sy[keep] * s, r[keep] * s):
            self.draw.ellipse((x - rr, y - rr, x + rr, y + rr), fill=c)

    def rounded_mask(self, radius):
        m = Image.new("L", self.img.size, 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, self.img.size[0] - 1, self.img.size[1] - 1),
                                            radius=radius * self.ss, fill=255)
        return m

    def image(self):
        return self.img.resize((self.W, self.H), Image.LANCZOS)


def shade_surface(P, N, cam, W, H, spacing_mm_frame, k=0.62, gamma=0.5, ambient=0.08,
                  cull=True, depth_eps=0.02, light=None):
    """Screen positions and halftone radii for surface dots: radius ~ sqrt(brightness), so
    dot area follows N.L, scaled by each dot's own projected spacing."""
    sx, sy, z, focal = project(P, cam, W, H)
    L = light if light is not None else light_dir(cam)
    to_cam = cam["pos"] - P
    to_cam /= np.linalg.norm(to_cam, axis=1, keepdims=True)
    facing = (N * to_cam).sum(1)
    b = np.clip((N * L).sum(1), 0, 1) * (1 - ambient) + ambient
    spacing_px = spacing_mm_frame * focal / z
    r = k * 0.5 * spacing_px * b ** gamma
    vis = np.ones(len(P), bool)
    if cull:
        vis &= facing > -0.05
    cell = max(2.0, float(np.median(spacing_px)) * 1.6)
    vis &= visible_by_depth(sx, sy, z, cell, W, H, depth_eps)
    # rim: dots seen edge-on shrink, so the silhouette reads crisply
    r *= np.clip(facing * 2.5 + 0.35, 0, 1)
    return sx, sy, z, r, vis


def save_avif(img, path, quality=62):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, "AVIF", quality=quality, speed=4)
    return path.stat().st_size


# ---------------------------------------------------------------- photographs (v3, M5.6)
def photo(src, width=720, spacing=8, mode="ink", scale=4, crop=None):
    """A photograph as halftone dots on a square grid, `spacing` px apart at the output size.
    Each cell's luminance L (0 to 1, Rec. 709 weights on the encoded values) sets its dot's radius:
    (s / 2) * sqrt(1 - L) for ink on paper, (s / 2) * sqrt(L) for light dots on night. Drawn at
    `scale` times the size and downsampled, for round edges. crop: (x0, y0, x1, y1) as fractions."""
    im = Image.open(src).convert("RGB")
    if crop:
        x0, y0, x1, y1 = crop
        im = im.crop((round(x0 * im.width), round(y0 * im.height), round(x1 * im.width), round(y1 * im.height)))
    height = round(im.height * width / im.width)
    nx, ny = width // spacing, height // spacing
    cells = np.asarray(im.resize((nx, ny), Image.BOX), dtype=np.float64) / 255
    L = cells @ np.array([0.2126, 0.7152, 0.0722])
    lo, hi = np.percentile(L, [1, 99])                  # levels: the cells' own range, end to end
    L = np.clip((L - lo) / max(hi - lo, 1e-6), 0, 1)
    ink_on_paper = mode == "ink"
    r = (spacing / 2) * np.sqrt(1 - L if ink_on_paper else L)
    bg, fg = (COL["paper"], COL["ink"]) if ink_on_paper else (COL["night"], COL["halftone"])
    big = Image.new("RGB", (nx * spacing * scale, ny * spacing * scale), hex_rgb(bg))
    d = ImageDraw.Draw(big)
    fill = hex_rgb(fg)
    for j in range(ny):
        for i in range(nx):
            rr = r[j, i] * scale
            if rr < 0.35 * scale:                       # dots under ~0.7 px across only add noise
                continue
            cx, cy = (i + 0.5) * spacing * scale, (j + 0.5) * spacing * scale
            d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=fill)
    return big.resize((nx * spacing, ny * spacing), Image.LANCZOS)


def vignette(nx, ny):
    """An oval fade to no ink at the edges, so the background drops away (the browser uses the same)."""
    yy, xx = np.mgrid[0:ny, 0:nx]
    u, v = (xx + 0.5) / nx - 0.5, (yy + 0.5) / ny - 0.5
    w = np.clip((1 - np.sqrt((u / 0.47) ** 2 + (v / 0.55) ** 2)) / 0.22, 0, 1)
    return w * w * (3 - 2 * w)


def cells(src, nx=64, crop=None):
    """Each cell's luminance after equalising the crop's histogram (a selfie's face and its
    background sit in the same mid-greys; equalised, the glasses and the jaw read at 64 dots
    across), as a tiny greyscale PNG, one pixel per dot, white = no ink. The live dot portrait
    (src/scripts/portrait.ts) draws from it."""
    im = Image.open(src).convert("L")
    if crop:
        x0, y0, x1, y1 = crop
        im = im.crop((round(x0 * im.width), round(y0 * im.height), round(x1 * im.width), round(y1 * im.height)))
    im = ImageOps.equalize(im)
    ny = round(im.height * nx / im.width)
    return im.resize((nx, ny), Image.BOX)


def cells_still(L_img, spacing=8, scale=4):
    """The still for reduced motion and no script: the live portrait's first frame."""
    L = np.asarray(L_img, dtype=np.float64) / 255
    ny, nx = L.shape
    d = (1 - L) * vignette(nx, ny)
    big = Image.new("RGB", (nx * spacing * scale, ny * spacing * scale), hex_rgb(COL["paper"]))
    dr = ImageDraw.Draw(big)
    fill = hex_rgb(COL["ink"])
    for j in range(ny):
        for i in range(nx):
            r = spacing / 2 * np.sqrt(d[j, i]) * scale
            if r < 0.35 * scale:
                continue
            cx, cy = (i + 0.5) * spacing * scale, (j + 0.5) * spacing * scale
            dr.ellipse((cx - r, cy - r, cx + r, cy + r), fill=fill)
    return big.resize((nx * spacing, ny * spacing), Image.LANCZOS)


if __name__ == "__main__":
    import argparse
    import subprocess
    ap = argparse.ArgumentParser(description="Halftone a photograph: python tools/halftone.py photo media/raw/portrait.jpg")
    ap.add_argument("cmd", choices=["photo", "cells"])
    ap.add_argument("src", type=Path)
    ap.add_argument("--out", type=Path, help="output path without extension (default public/media/<src stem>-<mode>)")
    ap.add_argument("--width", type=int, default=720)
    ap.add_argument("--spacing", type=int, default=8)
    ap.add_argument("--mode", choices=["ink", "night"], default="ink")
    ap.add_argument("--nx", type=int, default=64, help="cells: dots across")
    ap.add_argument("--crop", type=lambda s: tuple(float(v) for v in s.split(",")), help="x0,y0,x1,y1 as fractions")
    a = ap.parse_args()
    if a.cmd == "cells":
        out = (a.out or ROOT / "public" / "media" / f"{a.src.stem}-cells").resolve().with_suffix(".png")
        c = cells(a.src, a.nx, a.crop)
        c.save(out, optimize=True)
        still = out.with_name(out.stem + "-still.png")
        cells_still(c, a.spacing).save(still, optimize=True)
        avif = still.with_suffix(".avif")
        subprocess.run(["node", "-e", f"require('sharp')('{still.as_posix()}').avif({{quality:60}}).toFile('{avif.as_posix()}')"],
                       check=True, cwd=ROOT)
        still.unlink()
        for f in (out, avif):
            print(f.relative_to(ROOT), f.stat().st_size, "B")
        raise SystemExit
    out = (a.out or ROOT / "public" / "media" / f"{a.src.stem}-halftone-{a.mode}").resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    png = out.with_suffix(".png")
    photo(a.src, a.width, a.spacing, a.mode, crop=a.crop).save(png, optimize=True)
    avif = out.with_suffix(".avif")
    subprocess.run(["node", "-e", f"require('sharp')('{png.as_posix()}').avif({{quality:55}}).toFile('{avif.as_posix()}')"],
                   check=True, cwd=ROOT)
    for f in (png, avif):
        print(f.relative_to(ROOT), round(f.stat().st_size / 1024), "KB")
