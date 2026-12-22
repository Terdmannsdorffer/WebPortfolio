"""The land under the homepage: real relief, colour and night lights around Santiago.

    python tools/build_land.py --cache <folder>

Sources, all fetched once into the cache folder:
  elevation   Terrain Tiles on AWS (SRTM, GMTED2010 and ETOPO1; NASA, USGS and NOAA)
  colour      Landsat WELD annual mosaic and Blue Marble Next Generation, October (NASA GIBS)
  lights      VIIRS Black Marble 2016 (NASA GIBS)
  streets     OpenStreetMap, main roads of Santiago (ODbL)
Writes design/estudio/tierra/{color,relieve,calles}.avif and altura.webp. Pass --only streets to redo the streets alone.

The map is centred on Santiago and stretched towards the edges, so one texture holds both the
city at about 120 m per texel and the horizon 228 km away: km = A s + B s^3 on each axis.
"""
import argparse, json, pathlib, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

A, B, HALF = 60.0, 168.0, 228.0
ap = argparse.ArgumentParser(); ap.add_argument('--cache', required=True); ap.add_argument('--preview'); ap.add_argument('--only')
args = ap.parse_args(); C = pathlib.Path(args.cache)
OUT = pathlib.Path(__file__).resolve().parent.parent / 'design/estudio/tierra'; OUT.mkdir(parents=True, exist_ok=True)
GIBS = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/'
SETS = {
    'dem': (9, range(152, 159), range(303, 310), 'png', lambda x, y: f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/9/{x}/{y}.png'),
    'dem10': (10, range(308, 314), range(610, 616), 'png', lambda x, y: f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/10/{x}/{y}.png'),
    'day': (8, range(75, 81), range(151, 156), 'jpg', lambda x, y: f'{GIBS}BlueMarble_NextGeneration/default/2004-10-01/GoogleMapsCompatible_Level8/8/{y}/{x}.jpeg'),
    'night': (8, range(75, 81), range(151, 156), 'png', lambda x, y: f'{GIBS}VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/8/{y}/{x}.png'),
    'ls10': (10, range(308, 314), range(610, 616), 'jpg', lambda x, y: f'{GIBS}Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual/default/2000-12-01/GoogleMapsCompatible_Level12/10/{y}/{x}.jpeg'),
}
def mosaic(name):
    z, xs, ys, ext, url = SETS[name]; d = C / name; d.mkdir(parents=True, exist_ok=True)
    need = [(x, y) for x in xs for y in ys if not (d / f'{x}_{y}.{ext}').exists()]
    if need:
        cfg = ''.join(f'url = "{url(x, y)}"\noutput = "{(d / f"{x}_{y}.{ext}").as_posix()}"\n' for x, y in need)
        subprocess.run(['curl', '-s', '--fail', '--parallel', '--max-time', '120', '-K', '-'], input=cfg.encode(), check=True)
    im = np.zeros((len(ys) * 256, len(xs) * 256, 3), np.float32)
    for i, x in enumerate(xs):
        for j, y in enumerate(ys): im[j*256:(j+1)*256, i*256:(i+1)*256] = np.asarray(Image.open(d / f'{x}_{y}.{ext}').convert('RGB'))
    return im, z, xs[0] * 256, ys[0] * 256
KM = 40075.0 * np.cos(np.radians(33.45))
def grid(N):
    s = (np.arange(N) + .5) / N * 2 - 1; k = A * s + B * s ** 3
    return np.meshgrid(k, k)                                  # east, south, in km from Santiago
def look(field, X, Y, z, px, py, order=1):                     # sample a mosaic at kilometres from Santiago
    n = 256 * 2 ** z; cx, cy = (180 - 70.66) / 360 * n, (1 - np.log(np.tan(np.radians(-33.45)) + 1 / np.cos(np.radians(33.45))) / np.pi) / 2 * n
    c = [cy + Y / KM * n - py - .5, cx + X / KM * n - px - .5]
    if field.ndim == 2: return nd.map_coordinates(field, c, order=order, mode='nearest')
    return np.dstack([nd.map_coordinates(field[..., k], c, order=order, mode='nearest') for k in range(field.shape[2])])
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
decode = lambda m: m[..., 0] * 256 + m[..., 1] + m[..., 2] / 256 - 32768

u8 = lambda a: np.clip(np.rint(a * 255), 0, 255).astype(np.uint8)
# the avenues at night: 48 km across, brighter for bigger roads
def streets(N=1024, span=24.0, K=3):
    f = C / 'roads.json'
    if not f.exists():
        q = '[out:json][timeout:90];(way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"](-33.68,-70.94,-33.22,-70.38););out geom;'
        subprocess.run(['curl', '-s', '--fail', '--max-time', '120', '-A', 'land-texture-build/1.0', '--data-urlencode', 'data=' + q, 'https://overpass-api.de/api/interpreter', '-o', str(f)], check=True)
    ways = [e for e in json.loads(f.read_text(encoding='utf8'))['elements'] if e['type'] == 'way']
    merc = lambda lat: np.log(np.tan(np.radians(lat)) + 1 / np.cos(np.radians(lat))); px = N * K / (2 * span)
    glow = np.zeros((N * K, N * K), np.float32)
    for kinds, light, wide in ((('tertiary',), .34, 1), (('secondary',), .52, 2), (('primary',), .78, 3), (('trunk', 'motorway'), 1.0, 4)):
        im = Image.new('L', (N * K, N * K)); d = ImageDraw.Draw(im)
        for e in ways:
            if e['tags']['highway'] in kinds:
                d.line([(((g['lon'] + 70.66) / 360 * KM + span) * px, ((merc(-33.45) - merc(g['lat'])) / (2 * np.pi) * KM + span) * px) for g in e['geometry']], fill=255, width=wide)
        glow = np.maximum(glow, np.asarray(im, np.float32) / 255 * light)
    lines = np.asarray(Image.fromarray(glow).resize((N, N), Image.BOX)); soft = nd.gaussian_filter(lines, 5) * 1.5
    t = (np.arange(N) + .5) / N * 2 - 1; edge = 1 - np.clip((np.maximum(*np.meshgrid(abs(t), abs(t))) - .86) / .14, 0, 1)
    Image.fromarray(u8(np.clip(lines * 1.25 + soft * .55, 0, 1) * edge)).save(OUT / 'calles.avif', quality=44, speed=2); print('calles.avif', (OUT / 'calles.avif').stat().st_size)
if args.only == 'streets': streets(); sys.exit()
dem9, z9, x9, y9 = mosaic('dem'); dem10, z10, x10, y10 = mosaic('dem10')
day, zd, xd, yd = mosaic('day'); night, zn, xn, yn = mosaic('night'); land, zl, xl, yl = mosaic('ls10')
h9, h10 = decode(dem9), decode(dem10); N = 1024; X, Y = grid(N); R = np.maximum(abs(X), abs(Y))
inner = 1 - sst(78, 92, R)                                     # where the finer tiles take over

# relief: slopes measured at the size of one texel, so the far mountains don't shimmer
def slopes(h, px, z, x0, y0, sig):
    gy, gx = np.gradient(nd.gaussian_filter(h, sig), px); return look(gx, X, Y, z, x0, y0), look(gy, X, Y, z, x0, y0)
m9, m10 = KM / (256 * 2 ** 9) * 1000, KM / (256 * 2 ** 10) * 1000
a1, b1 = slopes(h10, m10, z10, x10, y10, .7); a2, b2 = slopes(h9, m9, z9, x9, y9, 1.1); a3, b3 = slopes(h9, m9, z9, x9, y9, 2.2)
far = sst(90, 200, R); gx = inner * a1 + (1 - inner) * (a2 * (1 - far) + a3 * far); gy = inner * b1 + (1 - inner) * (b2 * (1 - far) + b3 * far)
h = inner * look(h10, X, Y, z10, x10, y10) + (1 - inner) * look(h9, X, Y, z9, x9, y9)
EX = 1.9; n = np.dstack([-gx * EX, np.ones_like(gx), -gy * EX]); n /= np.linalg.norm(n, axis=2, keepdims=True)
slope = np.hypot(gx, gy)

# colour: Landsat near the city, Blue Marble beyond. Repair the mosaic's coloured scan line and gaps.
bm = look(day, X, Y, zd, xd, yd, 3)
r, g, b = land[..., 0], land[..., 1], land[..., 2]
bad = ((np.minimum(r, g) - b > 62) & (r + g > 200)) | (abs(r - g) > 58) | ((g - r > 26) & (b - r > 26) & (r < 110))
jj, ii = np.mgrid[0:land.shape[0], 0:land.shape[1]]; q = land.shape[0] / 1100
near = np.minimum(abs(jj / q - (650 + ii / q * .158)), abs(jj / q - (652 + ii / q * .20))) < 26
bad = nd.binary_dilation(bad & near, iterations=3); w = (~bad).astype(np.float32)
for s in (3, 8, 20):
    k = nd.gaussian_filter(w, s) + 1e-4; fill = np.dstack([nd.gaussian_filter(land[..., c] * w, s) / k for c in range(3)])
    land = np.where((bad & (k > .12))[..., None], fill, land); 
ls = look(land, X, Y, zl, xl, yl)
gaps = ((X > 87 - 0) & (Y > 12) & (Y < 60)) | ((X > 24) & (X < 38) & (Y > 48)); gaps = nd.gaussian_filter(gaps.astype(np.float32), 5)
lum = lambda c: c @ np.array([.3, .59, .11])
ring = (R > 60) & (R < 90) & (h > 5) & (h < 1500)
gain = ls[ring].mean(0) / bm[ring].mean(0)
col = ls * (inner * (1 - gaps))[..., None] + bm * gain * (1 - inner * (1 - gaps))[..., None]
# spring snow, from the October image, sharpened with the relief
white = np.clip(bm.min(2) / 205, 0, 1) * sst(1500, 2600, h)
snow = sst(.42, .66, white + .24 * sst(3000, 4600, h) - .34 * sst(.45, 1.0, slope) + .10 * (n[..., 2] - n[..., 0]))
# paint it: Kuwahara patches, richer greens, deeper water
def kuwahara(im, r):
    L = lum(im); best = None; pick = None
    for sy in (-1, 1):
        for sx in (-1, 1):
            o = (-(r // 2) * sy, -(r // 2) * sx); m = nd.uniform_filter(L, r + 1, origin=o); v = nd.uniform_filter(L * L, r + 1, origin=o) - m * m
            c = np.dstack([nd.uniform_filter(im[..., k], r + 1, origin=o) for k in range(3)])
            if best is None: best, pick = v, c
            else: t = v < best; best = np.where(t, v, best); pick = np.where(t[..., None], c, pick)
    return pick
col = .62 * kuwahara(col, 4) + .38 * col; L = lum(col)[..., None]
col = np.clip(L + (col - L) * 1.55, 0, 255) / 255; green = np.clip((col[..., 1] - .5 * (col[..., 0] + col[..., 2])) * 9, 0, 1)
col = np.clip(col * np.array([1.18, 1.20, 1.10]), 0, 1) ** .84
col = col * (1 - .24 * green[..., None]) + np.array([.36, .60, .20]) * (.24 * green[..., None])
col = col * (1 - snow[..., None]) + np.array([.95, .97, 1.]) * snow[..., None]
deep = look(h9, X, Y, z9, x9, y9); water = sst(1.5, -6, nd.gaussian_filter(h, .8)) * (X < -20)
sea = np.array([.05, .27, .44]) + (np.array([.13, .56, .62]) - np.array([.05, .27, .44])) * np.exp(np.minimum(deep, 0) / 95)[..., None]
col = col * (1 - water[..., None]) + sea * water[..., None]
# lights: the 500 m image, tightened
nl = lum(look(night, X, Y, zn, xn, yn, 3)) / 255; nl = np.clip((nl - .17) / .75, 0, 1) ** 1.25 * (1 - snow) * (1 - water)
Image.fromarray(u8(col)).save(OUT / 'color.avif', quality=56, speed=2)
rel = np.dstack([n[..., 0] * .5 + .5, n[..., 2] * .5 + .5, np.where(water > .5, 1, nl * .78)])
Image.fromarray(u8(rel)).save(OUT / 'relieve.avif', quality=62, speed=2, subsampling='4:4:4')
M = 256; X2, Y2 = grid(M); s9 = nd.gaussian_filter(h9, 2.2); s10 = nd.gaussian_filter(h10, 2.2); R2 = np.maximum(abs(X2), abs(Y2)); i2 = 1 - sst(78, 92, R2)
hh = i2 * look(s10, X2, Y2, z10, x10, y10) + (1 - i2) * look(s9, X2, Y2, z9, x9, y9)
Image.fromarray(u8(np.sqrt(np.clip(hh, 0, 7000) / 7000))).save(OUT / 'altura.webp', lossless=True, quality=100, method=6)
streets()
for f in sorted(OUT.iterdir()): print(f.name, f.stat().st_size)
print('height', h.min(), h.max(), 'valley', h[N//2, N//2])
if args.preview:
    l = np.array([-.55, .62, .50]); l /= np.linalg.norm(l); sh = np.clip((n * l).sum(2), 0, 1)
    p = np.clip(col * (.30 + .95 * sh[..., None]), 0, 1); q2 = col * .10 + nl[..., None] * np.array([1., .78, .45])
    Image.fromarray(u8(np.concatenate([p, np.clip(q2, 0, 1)], 1))).save(args.preview, quality=90)
