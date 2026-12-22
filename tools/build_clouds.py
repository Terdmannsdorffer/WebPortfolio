"""The cloud bank the reading pages rest on.

A small volume of cloud, marched on the processor and lit from one side: `cima` is its top, seen where a page
begins under the sky, `base` its underside, where the page ends and the fall goes on. Grey is the shading
(mid grey means untouched), alpha is how much cloud there is. CSS tints both with the page's own ground colour.
Each strip repeats sideways.

Output: src/assets/nube-cima.webp, src/assets/nube-base.webp
Usage:  python tools/build_clouds.py
Needs numpy and Pillow.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "src" / "assets"
W, H = 2048, 440                  # pixels of a strip
SPAN = 8.0                        # its width in cloud units; the volume repeats every SPAN
rng = np.random.default_rng(7)


def worley(cells, size):
    """Distance to the nearest of one random point per cell, on a torus: 1 at a point, 0 far from all."""
    nx, ny, nz = cells
    pts = rng.random((nz, ny, nx, 3))
    ax = [np.arange(s) / s * n for s, n in zip(size, cells)]
    z, y, x = np.meshgrid(ax[2], ax[1], ax[0], indexing="ij")
    best = np.full(x.shape, 9.0, np.float32)
    ix, iy, iz = np.floor(x).astype(int), np.floor(y).astype(int), np.floor(z).astype(int)
    for dz in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                p = pts[(iz + dz) % nz, (iy + dy) % ny, (ix + dx) % nx]
                d = (ix + dx + p[..., 0] - x) ** 2 + (iy + dy + p[..., 1] - y) ** 2 + (iz + dz + p[..., 2] - z) ** 2
                np.minimum(best, d, out=best)
    return (1 - np.sqrt(best)).clip(0, 1).astype(np.float32)


SIZE = (512, 128, 128)            # x covers SPAN, y and z cover SPAN / 4
puffs = .56 * worley((12, 3, 3), SIZE) + .28 * worley((28, 7, 7), SIZE) + .16 * worley((60, 15, 15), SIZE)
swell = worley((5, 2, 2), SIZE)


def sample(vol, x, y, z):
    """Trilinear, wrapping round in every direction."""
    c = [np.asarray(v, np.float32) / s * n for v, s, n in zip((x, y, z), (SPAN, SPAN / 4, SPAN / 4), SIZE)]
    i = [np.floor(v).astype(np.int32) for v in c]
    f = [v - k for v, k in zip(c, i)]
    out = 0
    for a in (0, 1):
        for b in (0, 1):
            for d in (0, 1):
                w = (f[0] if a else 1 - f[0]) * (f[1] if b else 1 - f[1]) * (f[2] if d else 1 - f[2])
                out = out + w * vol[(i[2] + d) % SIZE[2], (i[1] + b) % SIZE[1], (i[0] + a) % SIZE[0]]
    return out


def strip(under):
    w, h = W // 2, H // 2                                          # clouds are soft: marched at half the size
    x = (np.arange(w) + .5) / w * SPAN + (3.1 if under else 0)
    y = (np.arange(h) + .5) / h * SPAN * H / W                     # 0 at the open side, growing into the cloud
    X, Y = (v.astype(np.float32) for v in np.meshgrid(x, y))
    depth = SPAN * H / W

    def density(x, y, z):
        lift = sample(swell, x, z * .3 + .4, z)
        edge = depth * ((.60 if under else .72) - (.44 if under else .62) * lift)   # where the bank begins
        d = (y - edge) * 1.9 + (sample(puffs, x, y, z) - .50) * 1.75
        return np.clip(d * 1.5, 0, 1) ** 1.25

    light = np.array([-.50, -.72, -.48])                           # from the open side, a little to the left
    light = light / np.linalg.norm(light)
    clear, glow = np.ones_like(X), np.zeros_like(X)
    steps, thick = 44, 1.9
    dz = thick / steps
    jitter = np.random.default_rng(11 + under).random(X.shape).astype(np.float32)   # a different start for every pixel hides the steps
    for k in range(steps):
        z = (k + jitter) * dz
        d = density(X, Y, z)
        shade = 0
        for m in (.05, .12, .24, .42):
            shade = shade + density(X + light[0] * m, Y + light[1] * m, z + light[2] * m) * m * .9
        a = 1 - np.exp(-d * 9.5 * dz)
        glow += clear * a * np.exp(-shade * 7.5)
        clear *= 1 - a
    alpha = 1 - clear
    tone = glow / np.maximum(alpha, 1e-3)
    inner = np.clip(Y / depth, 0, 1)
    alpha = np.maximum(alpha, np.clip((inner - .80) / .17, 0, 1) ** 1.6)
    settle = np.clip((inner - .42) / .50, 0, 1)
    settle = settle * settle * (3 - 2 * settle)                    # towards the page the shading dies away
    grey = np.clip(.5 + (tone - .52) * .95 * (1 - settle), .39, .95)
    out = []
    for v in (grey, alpha):
        v = np.pad(np.clip(v, 0, 1) * 255, ((8, 8), (8, 8)), mode="wrap")
        v[:8], v[-8:] = v[8], v[-9]                                # it repeats sideways, not up and down
        im = Image.fromarray(blur(v).astype(np.float32), "F")
        im = im.resize((im.width * 2, im.height * 2), Image.BICUBIC).crop((16, 16, 16 + W, 16 + H))
        out.append(np.asarray(im).clip(0, 255).round().astype(np.uint8))
    im = Image.fromarray(np.dstack(out), "LA").convert("RGBA")
    return im.transpose(Image.FLIP_TOP_BOTTOM) if under else im


def blur(v):
    """A five-tap bell, sideways and then up and down."""
    for axis in (0, 1):
        v = sum(w * np.roll(v, k, axis) for k, w in zip((-2, -1, 0, 1, 2), (.0625, .25, .375, .25, .0625)))
    return v


def build(name):
    im = strip(name == "nube-base")
    im.save(OUT / f"{name}.webp", quality=62, alpha_quality=100, method=6)   # fewer levels of alpha would show as rings
    return name, im.size, (OUT / f"{name}.webp").stat().st_size


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(2) as pool:                            # numpy lets both work at once
        for line in pool.map(build, ("nube-cima", "nube-base")):
            print(*line)
