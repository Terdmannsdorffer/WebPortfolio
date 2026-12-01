"""A small software halftone renderer for the posters: the same dots, camera and
lighting rules as the live scene, drawn with Pillow. Used by tools/bake_posters.py."""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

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
