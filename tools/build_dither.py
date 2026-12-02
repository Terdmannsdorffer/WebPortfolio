"""What the site's 1-bit dithers read, written to src/data/dither.json as small PNG data URIs:

- noise: a tileable 64x64 blue-noise threshold map (void and cluster, Ulichney 1993), each value a
  pixel's rank in the order the pixels switch on. Ordered dithering against it keeps the pattern
  still where the picture is still, so the moving dithers flow instead of crawling (error
  diffusion, used for the still engravings, would flicker when animated).
- heart-desktop / heart-mobile: the hero posters' ink coverage, blurred and shrunk to 64px wide,
  for the loading screen: the heart develops from them in 1-bit before any picture has arrived.

  python tools/build_dither.py
"""
import base64
import io
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
N, SIGMA = 64, 1.5


def kernel(n, sigma):
    d = np.minimum(np.arange(n), n - np.arange(n))           # toroidal distance, so the map tiles
    g = np.exp(-(d[:, None] ** 2 + d[None, :] ** 2) / (2 * sigma * sigma))
    return np.fft.rfft2(g)


def energy(bits, K):
    return np.fft.irfft2(np.fft.rfft2(bits) * K, s=bits.shape)


def void_and_cluster(n=N, sigma=SIGMA, seed=7):
    rng = np.random.default_rng(seed)
    K = kernel(n, sigma)
    ones = n * n // 10
    bits = np.zeros((n, n))
    bits.flat[rng.choice(n * n, ones, replace=False)] = 1
    # relax the initial pattern: move the tightest cluster's dot into the largest void until stable
    while True:
        e = energy(bits, K)
        c = np.argmax(np.where(bits == 1, e, -np.inf)); bits.flat[c] = 0
        e = energy(bits, K)
        v = np.argmin(np.where(bits == 0, e, np.inf))
        if v == c:
            bits.flat[c] = 1
            break
        bits.flat[v] = 1
    rank = np.zeros(n * n, int)
    proto = bits.copy()
    # phase 1: remove the tightest clusters, ranking downward
    b = proto.copy()
    for r in range(ones - 1, -1, -1):
        e = energy(b, K)
        c = np.argmax(np.where(b == 1, e, -np.inf)); b.flat[c] = 0; rank[c] = r
    # phase 2 and 3: fill the largest voids, ranking upward
    b = proto.copy()
    for r in range(ones, n * n):
        e = energy(b, K)
        v = np.argmin(np.where(b == 0, e, np.inf)); b.flat[v] = 1; rank[v] = r
    return rank.reshape(n, n)


def data_uri(img):
    buf = io.BytesIO()
    img.save(buf, "PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def heart_map(poster, width=64):
    """The poster's ink coverage (0 on Plate, 1 on a Halftone dot), blurred past its dot spacing,
    as a small grey map normalised to its 99.5th percentile."""
    a = np.asarray(Image.open(poster).convert("RGB"), float)
    plate, half = rgb("#2950DB"), rgb("#C9D1ED")
    cov = np.clip(((a - plate) @ (half - plate)) / ((half - plate) @ (half - plate)), 0, 1)
    img = Image.fromarray((cov * 255).astype(np.uint8), "L")
    img = img.filter(ImageFilter.GaussianBlur(img.width / 200))
    img = img.resize((width, round(width * img.height / img.width)), Image.BOX)
    m = np.asarray(img, float)
    m = np.clip(m / np.percentile(m, 99.5), 0, 1)
    return Image.fromarray((m * 255).round().astype(np.uint8), "L")


if __name__ == "__main__":
    rank = void_and_cluster()
    noise = Image.fromarray(((rank + 0.5) * 256 / (N * N)).astype(np.uint8), "L")
    posters = json.loads((ROOT / "src" / "data" / "posters.json").read_text())["posters"]
    out = {"noise": data_uri(noise)}
    for k in ("desktop", "mobile"):
        p = posters[f"hero-{k}"]
        m = heart_map(ROOT / "public" / p["src"].lstrip("/"))
        out[f"heart-{k}"] = {"src": data_uri(m), "width": m.width, "height": m.height}
    path = ROOT / "src" / "data" / "dither.json"
    path.write_text(json.dumps(out, indent=1) + "\n")
    print(f"{path.relative_to(ROOT)}: {path.stat().st_size} bytes")
