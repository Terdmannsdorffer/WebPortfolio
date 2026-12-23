# Paints the traveller at texture scale and writes what the page loads.
#   python pintar.py <folder> [--look]      reads horno.npz; writes viajero-gz.bin, viajero-color.avif, viajero-datos.avif, huesos.json here
# Colour is decided texel by texel from where that point of cloth was before it was sewn and worn, so hems, piping and patches follow the folds.
import gzip, os, struct, sys, time
import numpy as np
from PIL import Image
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from esculpir import *
OUT = sys.argv[1]; FINAL = 1024; QC, QD = 60, 54; SLOW = 6 if '--look' in sys.argv else 2; T0 = time.time(); z = np.load(os.path.join(OUT, 'horno.npz')); NAMES = [str(n) for n in z['names']]; S = z['normal'].shape[0]
LV, LF, LN, LR, LA, W, K, part, UV = [z[k] for k in ('LV', 'LF', 'LN', 'LR', 'LA', 'W', 'K', 'part', 'UV')]
from scipy.spatial import cKDTree
LN = LN.copy(); h_ = np.load(os.path.join(OUT, 'p_head.npz')); q = z['owner'] == NAMES.index('head'); q_ = vertex_normals(h_['HV'].astype(float), h_['HF'])[cKDTree(h_['HV']).query(LV[q])[1]]; LN[q] = np.where((np.einsum('ij,ij->i', q_, LN[q]) > .3)[:, None], q_, LN[q])      # a face is smooth: it takes its light from the detailed one, with no relief on top

# ------------------------------------------------------------------ which triangle is under each texel, and where in it
TRI = np.full((S, S), -1, 'i4'); BA = np.zeros((S, S, 2), 'f4'); P2 = np.stack([UV[..., 0] * S - .5, (1 - UV[..., 1]) * S - .5], -1)
for near in (0., .75):                                               # a second pass catches the texels an edge only grazes
    for t, q in enumerate(P2):
        x0, y0 = np.maximum(np.floor(q.min(0) - near).astype(int), 0); x1, y1 = np.minimum(np.ceil(q.max(0) + near).astype(int), S - 1); d1, d2 = q[1] - q[0], q[2] - q[0]; det = d1[0] * d2[1] - d1[1] * d2[0]
        if abs(det) < 1e-9 or x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) - q[0, 0], np.arange(y0, y1 + 1) - q[0, 1]); b1 = (X * d2[1] - Y * d2[0]) / det; b2 = (Y * d1[0] - X * d1[1]) / det; e = near * max(np.abs(q[1] - q[0]).sum(), np.abs(q[2] - q[0]).sum(), 1.) / abs(det) if near else 1e-6
        ok = (b1 >= -e) & (b2 >= -e) & (b1 + b2 <= 1 + e); w = TRI[y0:y1 + 1, x0:x1 + 1]; ok &= w < 0; w[ok] = t; a = BA[y0:y1 + 1, x0:x1 + 1]; a[ok, 0] = np.clip(b1[ok], 0, 1); a[ok, 1] = np.clip(b2[ok], 0, 1)
ON = TRI >= 0; I = np.nonzero(ON); T = TRI[I]; b = BA[I]; b = np.stack([1 - b.sum(1), b[:, 0], b[:, 1]], 1); b = np.clip(b, 0, 1); b /= b.sum(1, keepdims=True); lift = lambda A_: np.einsum('ij,ijk->ik', b, A_[LF[T]].astype(float))
print('raster %.0f s, %.0f%% of the sheet' % (time.time() - T0, ON.mean() * 100))
POS, RST, AUX, NRM = lift(LV), lift(LR), lift(LA), lift(LN); PT = part[T]
wrote = z['extra'].max(-1) > 0; J = ndimage.distance_transform_edt(~wrote, return_distances=False, return_indices=True)[:, I[0], I[1]]; J = (J[0], J[1])      # the bake leaves the rims of the islands empty: ask the texel next to them
AO = np.clip(z['ao'][J].astype(float), 0, 1); EX = z['extra'][J].astype(float); MAP = z['normal'][J].astype(float) * 2 - 1
bad = (MAP[:, 2] < .12) | (PT == NAMES.index('head')); MAP[bad] = (0, 0, 1)                                      # a ray that found the wrong side
for n_, k in (('wrap', .68), ('trousers', .62)): soft = PT == NAMES.index(n_); MAP[soft, :2] *= k; MAP[soft] /= ln(MAP[soft])[:, None]      # wool and loose cloth have no hard edges
AO = np.where(K[LF[T]].min(1) == FUR, .38 + .62 * AO, np.where(PT == NAMES.index('head'), .45 + .55 * AO, AO))      # hair and skin let light through
RIDGE = np.clip((EX[:, 0] - .5) * 2, 0, 1); DENT = np.clip((.5 - EX[:, 0]) * 2, 0, 1)

# ------------------------------------------------------------------ paint box (sRGB, 0..1)
def rgb(h): return A((h >> 16) & 255, (h >> 8) & 255, h & 255) / 255
def full(h, n): return np.tile(rgb(h), (n, 1))
def mix(a, c, t): t = np.clip(np.asarray(t, float), 0, 1); t = t[:, None] if t.ndim else t; return a * (1 - t) + (rgb(c) if isinstance(c, int) else c) * t
def line(d, w, soft=.0009): return sst(w / 2 + soft, w / 2 - soft, np.abs(d))
def wool(n, base, light, dark, P, f=11, k=.55): m = noise(P, f, 1) * .6 + noise(P, f * 2.9, 2) * .4; return mix(mix(full(base, n), light, k * sst(.05, .75, m)), dark, k * sst(.05, .75, -m))
def hide(n, base, light, dark, P): m = noise(P, 21, 3) * .5 + noise(P, 57, 4) * .3 + noise(P, 9, 5) * .4; return mix(mix(full(base, n), light, .6 * sst(.0, .8, m)), dark, .6 * sst(.0, .8, -m))
def stitched(c, h, d, s, tone, pitch=.0115, wide=.0024): m = line(d, wide) * sst(.18, .32, np.abs(((s / pitch) % 1) - .5) * 2 * .5 + .12); return mix(c, tone, .85 * m), h + m * .0007 - line(d, wide * 2.6) * .0004
BLUE, SKYB, NAVY, YOKE, CREAM, CORAL, SAND = 0x3b69ad, 0x6c9bd6, 0x21396a, 0x2a4a84, 0xf4e8cf, 0xd2583b, 0xd9c5a0
def woven(x, y, H, ground=NAVY):
    """a woven border, H metres high: x runs along it, y from its upper edge (0) to the hem (1)"""
    c = full(ground, len(x)); p = .034; u = (x / p) % 1; v = (y - .5) * 2; tri = np.abs(u - .5) * 2; c = mix(c, CREAM, (np.abs(np.abs(v) - .80) < .10) * 1.); peak = 1.25 * np.abs(v) + tri
    c = mix(c, CREAM, sst(.94, .86, peak) * (np.abs(v) < .66)); c = mix(c, CORAL, sst(.60, .52, peak)); c = mix(c, CREAM, sst(.24, .16, peak)); u2 = np.abs(((x / p + .5) % 1) - .5) * 2; return mix(c, 0xf0ab35, sst(.34, .26, u2 + 1.25 * np.abs(v)))
def paint_jacket(n, r, p, a, m):
    q = sym(r); th = np.arctan2(r[:, 0], r[:, 2]); c = wool(n, BLUE, SKYB, NAVY, r, 9, .45); h = np.zeros(n); d = unit(ELB - SHO); s = (q - SHO) @ d; arm = (q[:, 0] > .13) & (s > -.02) & (ln(q - SHO - np.outer(s, d)) < .078); f = (q - ELB) @ ARM
    edge = np.where(arm, .046 - s, r[:, 1] - (1.158 + .016 * np.cos(2 * th))); x = np.where(arm, np.arctan2(*((q - SHO - np.outer(s, d)) @ np.stack([unit(np.cross(d, A(0, 0, 1))), A(0, 0, 1)], 1)).T) * .058, th * .135); y = np.where(arm, s, r[:, 1]); yoke = sst(-.0010, .0010, edge)
    c = mix(c, wool(n, YOKE, 0x3d63a5, 0x1c3462, r, 10, .5), yoke); g = np.minimum(np.abs((((x + y) / .030) % 1) - .5), np.abs((((x - y) / .030) % 1) - .5)); quilt = sst(.10, .0, g) * yoke * sst(.004, .010, edge); c = mix(c, 0x16294f, .55 * quilt); h -= quilt * .0012
    pipe = line(edge, .0062); c = mix(c, CREAM, pipe); h += pipe * .0016
    back = line(r[:, 0], .0024) * (r[:, 2] < 0) * (1 - yoke) * ~arm; c = mix(c, NAVY, .8 * back); h -= back * .0010
    plac = sst(.000, .0018, r[:, 0] - .002) * sst(.043, .0412, r[:, 0]) * (r[:, 2] > 0) * ~arm; c = mix(c, YOKE, .75 * plac * (1 - yoke)); h += plac * .0010; c, h = stitched(c, h, np.where((r[:, 2] > 0) & ~arm, r[:, 0] - .0385, 9), r[:, 1], 0x9dbbe6)
    band = arm & (s > .092) & (s < .128); w = woven(x, (s - .092) / .036, .036); c = np.where(band[:, None], w, c); h += band * .0006
    e = ln((q - (ELB + A(.022, .018, -.040))) / A(.040, .046, .040)); patch = sst(1.02, .98, e) * arm; c = mix(c, hide(n, 0x7d4a2e, 0x9c6340, 0x5a3220, r), patch); h += patch * .0014; c, h = stitched(c, h, np.where(arm, (e - .88) * .042, 9), np.arctan2(q[:, 1] - ELB[1], q[:, 0] - ELB[0]) * .042, CREAM)
    return mix(c, NAVY, .30 * sst(1.02, .96, r[:, 1]) * ~arm), h
def paint_skirt(n, r, p, a, m):
    t, u, ins = a.T; x = u * .52; c = wool(n, BLUE, SKYB, NAVY, r, 9, .45); h = np.zeros(n); c = mix(c, NAVY, .35 * sst(.12, .0, t)); seam = line(x - .27, .0024); c = mix(c, NAVY, .7 * seam); h -= seam * .001; H = .040 / .285; y = (t - (1 - H)) / H; hem = y > 0; c = np.where(hem[:, None], woven(x, y, .040), c); h += hem * .0006
    side = np.minimum(x, .52 - x); pipe = line(side - .006, .0055) * (y < 0); c = mix(c, CREAM, pipe); h += pipe * .0012; lining = mix(full(0x2c4a80, n), 0x1a2c52, .75 * (1 - t)); return np.where((ins > .5)[:, None], lining, c), np.where(ins > .5, 0, h)
def paint_trousers(n, r, p, a, m):
    q = sym(r); c = wool(n, SAND, 0xeddcbb, 0xb79d72, r, 8, .55); h = np.zeros(n); th = np.arctan2(q[:, 0] - .098, q[:, 2] + .004); c, h = stitched(c, h, (np.abs(th - math.pi / 2) - .06) * .068, r[:, 1], 0x9a7f57); seam = line((th - math.pi / 2) * .068, .0024); c = mix(c, 0x9a7f57, .8 * seam); h -= seam * .001
    k = q - KNEE - A(.002, .018, .05); e = np.maximum(np.abs(k[:, 0]) / .046, np.abs(k[:, 1]) / .072); kn = sst(1.02, .98, e) * (q[:, 2] > .02); c = mix(c, wool(n, 0xb4966a, 0xcbb085, 0x93764d, r, 13, .5), kn); h += kn * .0013; c, h = stitched(c, h, np.where(q[:, 2] > .02, (e - .90) * .05, 9), r[:, 1] + r[:, 0], 0xf2e4c6)
    return mix(c, 0x9b8058, .38 * sst(.50, .33, r[:, 1])), h
def paint_wrap(n, r, p, a, m):
    u, t, ins = a.T; c = wool(n, 0xf5ab2c, 0xffca60, 0xd98317, p, 12, .5); rib = .5 + .5 * np.cos(2 * math.pi * t * .20 / .0075); c = c * (1 - .05 * rib)[:, None]
    for t0, w, col in ((.075, .040, CREAM), (.150, .050, CORAL), (.215, .022, CREAM)): c = mix(c, col, (np.abs(t - t0) < w / 2) * (ins < .5) * .95)
    return mix(c, 0x9e4c12, .45 * (ins > .5)), rib * .0005
def paint_head(n, r, p, a, m):
    q = local(p); d = q - pelo.MID; el = np.degrees(np.arcsin(np.clip(d[:, 1] / ln(d), -1, 1))) - np.interp(np.degrees(np.arctan2(d[:, 0], d[:, 2])), *np.array(pelo.LINE, float).T); roots = sst(-3.5, 3., el + 1.2 * noise(q, 330, 3)) * (np.abs(q[:, 0]) < .1035); return mix(skin(q), 0x2a1c17, .95 * roots), np.zeros(n)
def paint_brows(n, r, p, a, m):
    t, u = a[:, 0], a[:, 1] * 2 - 1; return mix(mix(full(0x281b16, n), 0x3c2a23, .7 * sst(-.2, .7, u) * sst(1, .4, t)), 0x1a100c, .5 * sst(.6, 1., np.abs(u))), np.zeros(n)
def paint_hair(n, r, p, a, m):
    t, tone = m[:, 1], m[:, 2] - .5; c = mix(full(0x281c18, n), 0x19110e, sst(.35, .0, t) * .75); c = mix(c, 0x44312a, sst(.35, 1., t) * .60); c = mix(c, 0x5f463a, .45 * RIDGE_[0] * sst(.1, .6, t)); c = mix(c, 0x140d0b, .6 * DENT_[0]); return np.clip(c * (1 + .70 * tone)[:, None], A(.185, .130, .108), 1), np.zeros(n)
def paint_hand(n, r, p, a, m):
    e = bare(p); glove = sst(.0004, -.0004, e); s, t = (p - WRI) @ ARM, (p - WRI) @ THUMB; c = mix(full(0xf0c19c, n), 0xe08d6e, .5 * sst(.125, .165, s) + .25 * noise(p, 40, 2) ** 2); g = hide(n, 0x6b3f28, 0x8b5738, 0x43251a, p); rim = line(e + .0045, .0060); g = mix(g, 0xb07c50, .75 * rim); c = mix(c, g, glove); h = np.zeros(n); c, h = stitched(c, h, np.where(s > .02, e + .0105, 9), t * 1.3, 0xd9b27e, .008, .002); return c, h
def paint_gauntlet(n, r, p, a, m):
    k = which(p, GAUNT); s, rr, th = along(p); c = hide(n, 0x7c4a2e, 0xa06a43, 0x55301f, p); c = np.where((k == 1)[:, None], hide(n, 0xb5855a, 0xd0a377, 0x8a5f3c, p), c); c = np.where((k == 2)[:, None], hide(n, 0x43261a, 0x5e3828, 0x2b1711, p), c); h = np.zeros(n); u = (th * .044 / .0135) % 1; zig = line(s + .047 + .0045 * (np.abs(u - .5) * 4 - 1), .0020) * (k == 0); c = mix(c, 0x3d2116, .7 * zig); h -= zig * .0008
    return stitched(c, h, np.where(k == 0, s + .0655, 9), th * .046, CREAM)
def paint_boot(n, r, p, a, m):
    k = which(p, BOOT); f = loc(p, FOOTC, FOOTR); C = [(0x8c5431, 0xb27548, 0x5e3520), (0x653a25, 0x85502f, 0x422416), (0x653a25, 0x85502f, 0x422416), (0x2d2220, 0x453532, 0x1b1312), (0xc79a66, 0xe0b985, 0x9a7146), (0xb98a5d, 0xd8ad7d, 0x8c6240), (0x40251b, 0x5d392a, 0x291611), (0x40251b, 0x5d392a, 0x291611)]
    c = np.zeros((n, 3)); h = np.zeros(n)
    for i, q in enumerate(C): c = np.where((k == i)[:, None], hide(n, *q, p), c)
    c, h = stitched(c, h, np.where(k == 1, f[:, 2] - .098 - 14 * f[:, 0] ** 2, 9), f[:, 0] * 1.2, 0xe6cd9f); c, h = stitched(c, h, np.where(k == 2, .090 + .25 * (f[:, 2] + .03) - f[:, 1], 9), np.arctan2(f[:, 0], -f[:, 2]) * .05, 0xe6cd9f); th = np.arctan2(p[:, 0] - .107, p[:, 2] + .02); c, h = stitched(c, h, np.where(k == 5, p[:, 1] - (.268 - .007 * np.cos(th - 2.6)), 9), th * .072, 0x6d4529)
    return mix(c, 0xa98a63, .45 * sst(.075, .02, p[:, 1]) * sst(-.2, .7, noise(p, 26, 6)) * (k < 5)), h
def brassy(n, r, p, a, m): return mix(full(0xe2b252, n), 0xa8742c, .6 * sst(-.1, .7, noise(p, 60, 3))), np.zeros(n)
def paint_satchel(n, r, p, a, m):
    k = which(p, SATCHEL); q = loc(p, *BAG); C = [(0x9c623a, 0xbe8355, 0x6e4125), (0x84502f, 0xa86c43, 0x5a331d), (0x452719, 0x613a28, 0x2b1610), (0x452719, 0x613a28, 0x2b1610)]; c = np.zeros((n, 3)); h = np.zeros(n)
    for i, v in enumerate(C): c = np.where((k == i)[:, None], hide(n, *v, p), c)
    low = -.034 + .034 * (np.abs(q[:, 0]) / .08) ** 2.6; face_ = (k == 1) & (q[:, 2] > .02); c, h = stitched(c, h, np.where(face_, np.minimum(q[:, 1] - low, .0830 - np.abs(q[:, 0])) - .0070, 9), q[:, 0] + q[:, 1], CREAM); c, h = stitched(c, h, np.where((k == 0) & (q[:, 2] > .01), np.minimum(q[:, 1] + .066, .078 - np.abs(q[:, 0])) - .009, 9), q[:, 0] + q[:, 1], 0xe0bd8b)
    x, y = q[:, 0], q[:, 1] - .024; ring_ = np.minimum(np.abs(np.hypot(np.abs(x) - .0165, y) - .0118), np.where((np.abs(x) < .0056), np.abs(y - .0052 + 40 * x * x), 9)); mark = sst(.0024, .0012, ring_) * face_; return mix(c, 0xf0cf98, .9 * mark), h - mark * .0012
def paint_book(n, r, p, a, m): q = loc(p, BOOKC, BOOKR); leaves = (np.abs(q[:, 2]) < .0095) & ((q[:, 1] > .051) | (np.abs(q[:, 0]) > .0345)); c = wool(n, 0x1f7f7b, 0x3aa39c, 0x135451, p, 20, .5); return np.where(leaves[:, None], full(0xf3e8cf, n) * (1 - .12 * (.5 + .5 * np.cos(q[:, 2] * 3000)))[:, None], c), np.zeros(n)
def paint_pouch(n, r, p, a, m):
    k = which(p, POUCH); q = loc(p, POUCHC, POUCHR); c = hide(n, 0x94592f, 0xb87c4c, 0x683c20, p); c = np.where((k == 1)[:, None], hide(n, 0x7a4829, 0x9d653f, 0x532f1b, p), c); c = np.where((k == 2)[:, None], hide(n, 0x452719, 0x613a28, 0x2b1610, p), c); low = -.012 + .010 * (np.abs(q[:, 0]) / .036) ** 2; return stitched(c, np.zeros(n), np.where((k == 1) & (q[:, 2] > .01), q[:, 1] - low - .0055, 9), q[:, 0], CREAM)
def strapped(base, light, dark, thread, width):
    def f(n, r, p, a, m):
        s, w, L = a[:, 0] * a[:, 2], (a[:, 1] - .5) * width, a[:, 2]; c = hide(n, base, light, dark, np.stack([s, w, 0 * s], 1)); c = mix(c, light, .5 * sst(width * .40, width * .49, np.abs(w))); return stitched(c, np.zeros(n), np.abs(w) - width * .36, s, thread)
    return f
def paint_roll(n, r, p, a, m):
    x, th, end = a.T; X = (x - .5) * 2 * ROLLH; c = wool(n, 0xf5ab2c, 0xffca60, 0xd98317, r, 14, .5); d = ROLLH - np.abs(X)
    for d0, w, col in ((.016, .016, CORAL), (.034, .007, CREAM), (.046, .007, CREAM)): c = mix(c, col, (np.abs(d - d0) < w / 2) * 1.)
    c = mix(c, 0xc97415, .5 * line(((th * 6.2832 + 9 * X) % 2.09) - 1.0, .12, .10)); q = x * .043; sp = .5 + .5 * np.cos(2 * math.pi * q / .0105 + th * 6.2832); inner = mix(mix(full(0xf0a42b, n), CREAM, (sp > .72) * .8), 0x8a4512, .85 * sst(.35, .05, sp)); return np.where((end > .5)[:, None], inner, c), np.zeros(n)
def paint_bow(n, r, p, a, m):
    q = (p - ROLLC) @ ROLLR; grip = np.abs(np.abs(q[:, 0]) - .285) < .026; w = .5 + .5 * np.sin(q[:, 0] * 26 + 5 * np.sin(q[:, 1] * 240) + 3 * np.sin(q[:, 2] * 190)); wood = mix(mix(full(0x9a6638, n), 0xc08a54, .7 * w), 0x65401f, .5 * sst(.7, 1, 1 - w)); return np.where(grip[:, None], hide(n, 0x5b3323, 0x7d4b33, 0x3a1f15, p) * (1 - .25 * (.5 + .5 * np.cos(q[:, 0] * 900)))[:, None], wood), np.zeros(n)
PAINT = dict(jacket=paint_jacket, skirt=paint_skirt, trousers=paint_trousers, wrap=paint_wrap, head=paint_head, brows=paint_brows, hair=paint_hair, hand=paint_hand, gauntlet=paint_gauntlet, boot=paint_boot, side=brassy, brass=brassy, satchel=paint_satchel, book=paint_book, pouch=paint_pouch,
             belt=strapped(0x54301f, 0x7a4a31, 0x331b12, 0xc99a63, .040), strap=strapped(0x5e3723, 0x865438, 0x3a2016, 0xd6ab75, .031), binds=strapped(0x4a2a1c, 0x6b412c, 0x2e1810, 0xb98a5a, .021), roll=paint_roll, bow=paint_bow)
WEAR = dict(jacket=(.55, .40), skirt=(.50, .35), trousers=(.45, .40), wrap=(.45, .30), head=(.0, .10), brows=(0, 0), hair=(0, 0), hand=(.35, .35), gauntlet=(.8, .5), boot=(.8, .55), satchel=(.8, .5), pouch=(.8, .5), belt=(.6, .3), strap=(.6, .3), binds=(.5, .3), roll=(.45, .5), bow=(.5, .4), book=(.4, .3), side=(.5, .4), brass=(.5, .4))
COL, HGT = np.zeros((len(T), 3)), np.zeros(len(T)); texel = np.ones(len(T)); RIDGE_, DENT_ = [None], [None]
for i, name in enumerate(NAMES):
    q = PT == i; RIDGE_[0], DENT_[0] = RIDGE[q], DENT[q]; c, h = PAINT[name](int(q.sum()), RST[q], POS[q], AUX[q], EX[q]); light, dark = WEAR[name]; warm = A(.62, .42, .40)
    c = 1 - (1 - c) * (1 - light * RIDGE[q] ** 1.2 * .55)[:, None]; c = c * (1 - (1 - warm) * (dark * DENT[q] ** 1.1)[:, None]); shade = (1 - sst(.0, .75, AO[q])) * (.30 if name == 'head' else .42); c = c * (1 - (1 - (A(.72, .40, .34) if name == 'head' else A(.58, .44, .50))) * shade[:, None]); COL[q] = c; HGT[q] = h; texel[q] = 1 / (S * float(z['scale']) * float(z['density'][i]))
print('painted %.0f s' % (time.time() - T0))

# ------------------------------------------------------------------ stitches and seams join the baked relief; then down to size
def sheet(v, fill=0.): a = np.full((S, S) + v.shape[1:], fill, 'f4'); a[I] = v; return a
near = ndimage.distance_transform_edt(~ON, return_distances=False, return_indices=True); grow_ = lambda a: a[near[0], near[1]]; H = grow_(sheet(HGT)); gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / 2; gy = -(np.roll(H, -1, 0) - np.roll(H, 1, 0)) / 2; same = grow_(sheet(PT.astype(float), -1)); edge = (np.roll(same, 1, 1) == same) & (np.roll(same, -1, 1) == same) & (np.roll(same, 1, 0) == same) & (np.roll(same, -1, 0) == same); lone = ndimage.binary_erosion(ON, iterations=1) & edge
gx, gy = gx * lone, gy * lone; n = MAP.copy(); n[:, 0] -= np.clip(gx[I] / texel, -.8, .8) * n[:, 2]; n[:, 1] -= np.clip(gy[I] / texel, -.8, .8) * n[:, 2]; n /= ln(n)[:, None]
def small(a):
    """average only the texels that belong to something, then let the edges bleed outwards"""
    k = S // FINAL; a = sheet(a); w = ON.astype('f4'); f = lambda x: x.reshape(FINAL, k, FINAL, k, -1).mean((1, 3)); m = f(w)[..., 0]; b_ = f(a * w[..., None]) / np.maximum(m, 1e-6)[..., None]; i = ndimage.distance_transform_edt(m < .01, return_distances=False, return_indices=True); return b_[i[0], i[1]], m
lin = lambda c: np.where(c < .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c < .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
colour, mask = small(lin(np.clip(COL, 0, 1))); colour = srgb(colour); norm, _ = small(n); norm /= np.sqrt((norm ** 2).sum(-1, keepdims=True)); occ, _ = small(np.clip(AO, 0, 1)[:, None] ** .9); data = np.concatenate([norm[..., :2] * .5 + .5, occ], -1)

# ------------------------------------------------------------------ small smooth things that need no texture of their own: a swatch each, in a free corner
SW = 12; free = ndimage.uniform_filter((mask > 0).astype(float), SW + 4) < 1e-6; spots = [];
for y, x in np.argwhere(free)[::7]:
    if SW <= y < FINAL - SW and SW <= x < FINAL - SW and all(abs(y - b_) > SW + 4 or abs(x - a_) > SW + 4 for a_, b_ in spots): spots.append((x, y))
    if len(spots) == 9: break
def swatch(i, h): x, y = spots[i]; k = SW // 2; colour[y - k:y + k, x - k:x + k] = rgb(h); data[y - k:y + k, x - k:x + k] = (.5, .5, 1); return A((x + .0) / FINAL, 1 - y / FINAL)
SILVER, RIM, PENCIL, RED, WOOD, LEAD, INK, LIP, WET = [swatch(i, h) for i, h in enumerate((0xd8dde6, 0x8f8c8a, 0xf6b22a, 0xcf4a2c, 0xe8c9a0, 0x2b2b30, 0x1d110c, 0x5e2219, 0xeeb09c))]
EXTRA = []
def loops(G, uv, bone, kind=METAL):
    V, F = grid_mesh(np.asarray(G), True); F = triangles(F); F = F[ln(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])) > 1e-12]; N = vertex_normals(V, F); mid = np.repeat(np.asarray(G).mean(1), len(G[0]), 0)
    if np.einsum('ij,ij->i', N, V - mid).mean() < 0: F = F[:, ::-1]; N = -N
    EXTRA.append((V, F, N, np.tile(uv, (len(V), 1)), bone, kind))
def hoop(c, r, t, rot, uv, seg=26, sides=6, kind=METAL): b_ = np.arange(sides) * 2 * math.pi / sides; loops([[c + rot @ (A(math.cos(a), math.sin(a), 0) * (r + math.cos(k) * t) + A(0, 0, math.sin(k) * t)) for k in b_] for a in np.arange(seg + 1) * 2 * math.pi / seg], uv, 'head', kind)
def wire(P, r, uv, bone='head', sides=6, kind=METAL):
    P = np.asarray(P, float); Tn = np.gradient(P, axis=0); Tn /= ln(Tn)[:, None]; U = np.cross(Tn, unit(A(.3, .2, .9))); U /= ln(U)[:, None]; B = np.cross(Tn, U); r = np.broadcast_to(r, len(P)); a = np.arange(sides) * 2 * math.pi / sides; loops([[P[i] + (U[i] * math.cos(k) + B[i] * math.sin(k)) * r[i] for k in a] for i in range(len(P))], uv, bone, kind)
for s in (1, -1):
    m = A(s, 1, 1); a, th = np.meshgrid(np.linspace(0, .98, 9), np.arange(26) * 2 * math.pi / 26, indexing='ij'); V, F = grid_mesh(np.stack([np.sin(a) * np.cos(th), np.sin(a) * np.sin(th), np.cos(a)], -1), True); F = triangles(F); F = F[ln(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])) > 1e-9]
    if (np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) * V[F].mean(1)).sum() < 0: F = F[:, ::-1]
    P = V * EYER + EYEC * m; EXTRA.append((placed(P), F, V, .5 + (P[:, :2] - IRISC * A(s, 1)) / IRISR / 6, 'head', EYE))                      # an eye: its coordinates are places on the iris, which the page draws
    loops(placed(lashes() * m), INK, 'head', LASH); loops(placed(lower_rim() * m), WET, 'head', LASH)
    loops(placed(smile(local(h_['HV'].astype(float)))), LIP, 'head', LASH) if s > 0 else None
    rot = R(TILT[0], s * TILT[1], 0); c = GLASS * m; hoop(placed(c), GLASSR * GROW, GLASST * GROW, rot, RIM, 40, 6, WIRE); hinge = c + rot @ A(s * (GLASSR - .0006), .0085, -.001)
    arm = np.array([hinge, A(s * .0975, .0085, .1180), A(s * .1012, .0085, .0850), A(s * .1040, .0082, .0450), EAR * m]); wire(placed(np.stack([spline(arm[:, i], np.linspace(0, 4, 12)) for i in range(3)], 1)), .0014 * GROW, RIM, kind=WIRE); hoop(placed(A(s * .1175, -.0545, .0010)), .0072, .0015, R(0, 80, 0), SILVER, 14, 5)
x = np.linspace(-1, 1, 9); wire(placed(np.stack([x * (GLASS[0] - GLASSR * .985), GLASS[1] + .0085 + .0050 * (1 - x ** 2), GLASS[2] + .0040 * (1 - x ** 2) + .0062], 1)), .0015 * GROW, RIM, kind=WIRE)
for x0, tone, tall in ((.034, PENCIL, .120), (.050, RED, .106)):
    a_, b_ = bagp(x0, .030, -.004), bagp(x0 + .013, tall, -.011); d = unit(b_ - a_); wire([a_, b_], .0046, tone, 'bag', 6, CLOTH); wire([b_, b_ + d * .0002, b_ + d * .0125], [.0046, .0044, .0014], WOOD, 'bag', 6, CLOTH); wire([b_ + d * .0125, b_ + d * .0170], [.0014, .0003], LEAD, 'bag', 5, CLOTH)

# ------------------------------------------------------------------ the mesh: corners that differ are split; paired parts go last and once, the page mirrors them
key = np.concatenate([LF.reshape(-1, 1), np.round(UV.reshape(-1, 2) * 16384).astype(int)], 1); u, inv = np.unique(key, axis=0, return_inverse=True); F = inv.reshape(-1, 3); vi = u[:, 0]; first = np.zeros(len(u), int); first[F.ravel()] = np.arange(len(key)); pair = z['mirror'][part]
pos, nor, uvs, wei, kin, idx = [LV[vi]], [LN[vi]], [UV.reshape(-1, 2)[first]], [W[vi]], [K[vi]], [F]; n_ = len(vi)
for V, F, N, t_, bone, kind in EXTRA: w_ = np.zeros((len(V), len(BONES))); w_[:, IDX[bone]] = 1; pos.append(V); nor.append(N); uvs.append(t_); wei.append(w_); kin.append(np.full(len(V), kind)); idx.append(F + n_); n_ += len(V)
pos, nor, uvs, wei, kin, F = [np.concatenate(a_) for a_ in (pos, nor, uvs, wei, kin, idx)]; pair = np.concatenate([pair, np.zeros(len(F) - len(pair), bool)])
def tour(F, k=16):
    """an order of triangles that keeps turning around the last few corners (Tipsify): less work for the card, small steps for the zip"""
    L = F.tolist(); at = {}; [at.setdefault(v, []).append(t) for t, f in enumerate(L) for v in f]; live = {v: len(a) for v, a in at.items()}; stamp = dict.fromkeys(at, 0); now, done, out, dead, rest, f = k + 1, set(), [], [], iter(at), L[0][0]
    while f is not None:
        ring = []
        for t in at[f]:
            if t in done: continue
            done.add(t); out.append(t)
            for v in L[t]:
                dead.append(v); ring.append(v); live[v] -= 1
                if now - stamp[v] > k: stamp[v] = now; now += 1
        ring = [v for v in ring if live[v] > 0]; f = max(ring, key=lambda v: now - stamp[v] if now - stamp[v] + 2 * live[v] <= k else 0) if ring else None
        while f is None and dead: v = dead.pop(); f = v if live[v] > 0 else None
        if f is None: f = next((v for v in rest if live[v] > 0), None)
    return F[out]
one, two = tour(F[~pair]), tour(F[pair]); F = np.concatenate([one, two]); uq, first = np.unique(F, return_index=True); order = uq[np.argsort(first)]; new = np.zeros(len(pos), int); new[order] = np.arange(len(order)); F = new[F].ravel(); alone = F[:one.size].max() + 1
pos, nor, uvs, wei, kin = [a_[order] for a_ in (pos, nor, uvs, wei, kin)]; top = np.sort(np.argsort(-wei, 1)[:, :4], 1); w4 = np.take_along_axis(wei, top, 1); w4[w4 < .02] = 0; w4 /= w4.sum(1, keepdims=True); w4 = np.round(w4 * 255).astype(int); w4[np.arange(len(w4)), w4.argmax(1)] += 255 - w4.sum(1); top[w4 == 0] = 0
nor = np.nan_to_num(nor); nor[ln(nor) < .5] = (0, 1, 0); o = nor / np.abs(nor).sum(1, keepdims=True); fold = np.where(o[:, 2:] < 0, (1 - np.abs(o[:, 1::-1])) * np.where(o[:, :2] >= 0, 1, -1), o[:, :2])
def halves(a_): a_ = np.asarray(a_).astype('<u2'); return (a_ & 255).astype('u1').tobytes() + (a_ >> 8).astype('u1').tobytes()
def steps(a_): d = np.diff(np.round(a_).astype(int), prepend=0); return halves(np.where(d < 0, -2 * d - 1, 2 * d))
high = np.concatenate([[0], np.maximum.accumulate(F)[:-1] + 1]); path = os.path.join(HERE, 'viajero-gz.bin')
with open(path, 'wb') as raw, gzip.GzipFile('', 'wb', 9, raw, 0) as f:                                 # the page unzips it itself
    f.write(struct.pack('<5I', len(pos), len(F) // 3, len(BONES), alone, len(one))); f.write(b''.join(struct.pack('<h3h2x', -1 if k is None else IDX[k], *[int(round(v / 1.8 * 32767)) for v in p]) for _, k, p in BONES)); f.write(halves(high - F))
    for a_ in [*(pos * 4096).T, *(np.stack([uvs[:, 0], 1 - uvs[:, 1]]) * 4096), *(fold * 511).T]: f.write(steps(a_))
    f.write(kin.astype('u1').tobytes()); f.write(top.T.astype('u1').tobytes()); f.write(w4.T[:3].astype('u1').tobytes())
open(os.path.join(HERE, 'huesos.json'), 'w').write('[' + ','.join('"%s"' % q[0] for q in BONES) + ']')
im = lambda a_: Image.fromarray(np.round(np.clip(a_, 0, 1) * 255).astype('u1')); flat = data.copy(); data[..., 1] = 1 - data[..., 1]          # rows count downwards on the page
im(colour).save(os.path.join(HERE, 'viajero-color.avif'), quality=QC, subsampling='4:4:4', speed=SLOW); im(data).save(os.path.join(HERE, 'viajero-datos.avif'), quality=QD, subsampling='4:4:4', speed=SLOW)
print('%d vertices, %d triangles stored; %d and %d drawn; %d bones, %.0f s;' % (len(pos), len(F) // 3, 2 * len(pos) - alone, 2 * len(F) // 3 - len(one), len(BONES), time.time() - T0), {q: os.path.getsize(os.path.join(HERE, q)) for q in ('viajero-gz.bin', 'viajero-color.avif', 'viajero-datos.avif')})
if '--look' in sys.argv: im(np.concatenate([colour, flat], 1)).save(os.path.join(OUT, 'pintura.jpg'), quality=90)
