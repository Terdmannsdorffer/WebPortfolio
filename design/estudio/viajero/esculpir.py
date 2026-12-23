# The parts of the traveller, each at full detail and in a light version that will wear that detail as a texture.
#   blender -b --factory-startup -P esculpir.py -- <folder> part part ...        (no parts: all of them)
# Clothes come from telas.py. Head and hand start from Blender Studio's Human Base Meshes (CC0), kept in base.npz.
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cara import *
import pelo
CLOTH, SKIN, FUR, LEATHER, METAL, SILK, EYE, WIRE, LASH = range(9)               # the last two throw no shadow
D2R = math.pi / 180
at_least = lambda *a: np.minimum.reduce(a)
def which(p, fs): return np.argmin(np.abs(np.stack([f(p) for f in fs])), 0)

# ------------------------------------------------------------------ hard parts as distance fields (left side; the right is its mirror)
def folds(p, a, b, at, width, freq, amp, twist=1.0, phase=0.0):
    a, b = np.asarray(a, float), np.asarray(b, float); d = unit(b - a); s = (p - a) @ d - at
    u = unit(np.cross(d, A(0, 0, 1) if abs(d[2]) < .9 else A(1, 0, 0))); w = np.cross(d, u); q = p - a; th = np.arctan2(q @ w, q @ u)
    return -amp * np.exp(-(s / width) ** 2) * (.5 + .5 * np.cos(freq * s + twist * np.sin(th + phase) + 1.7 * np.cos(2 * th + phase))) ** 1.6
FOOTC, FOOTR = A(.108, 0, -.022), R(0, 10, 0)
def boot_upper(p):
    f = loc(p, FOOTC, FOOTR); d = cone(p, (.107, .285, -.020), (.108, .112, -.024), .0635, .050)
    foot = smin(smin(ell(f, (0, .054, .104), (.052, .045, .068)), ell(f, (0, .072, .044), (.045, .061, .084)), .03), ell(f, (0, .058, -.014), (.048, .060, .050)), .03)
    d = smin(d, foot, .036) + folds(p, (.107, .27, -.02), (.108, .1, -.022), .128, .034, 112, .0066, 1.6, .2); return smax(d, .022 - f[:, 1], .006)
def boot_cap(p): f = loc(p, FOOTC, FOOTR); return smax(boot_upper(p) - .0024, .090 + 14 * f[:, 0] ** 2 - f[:, 2], .0025)
def boot_heel(p): f = loc(p, FOOTC, FOOTR); return smax(smax(boot_upper(p) - .0024, f[:, 2] + .020, .0025), f[:, 1] - .096 - .25 * (f[:, 2] + .03), .0025)
def sole_plan(p):
    g = loc(p, FOOTC, FOOTR).copy(); g[:, 1] = 0
    return smin(smin(ln(g - A(0, 0, .110)) - .0560, ln(g - A(.002, 0, .058)) - .0495, .03), ln(g - A(0, 0, -.018)) - .0520, .06)
def boot_sole(p):
    f = loc(p, FOOTC, FOOTR); th = np.arctan2(f[:, 0], f[:, 2] - .05); tread = .0022 * sst(.2, .8, .5 + .5 * np.cos(44 * th)) * (f[:, 1] < .019)
    d = smax(sole_plan(p) + tread, np.abs(f[:, 1] - .0145) - .0145, .005); return smax(d, -(np.abs(f[:, 2] - .036) - .018 + (f[:, 1] - .010) * 2.6), .004)
def boot_welt(p): f = loc(p, FOOTC, FOOTR); return smax(sole_plan(p) - .0030, np.abs(f[:, 1] - .0290) - .0026, .0016)
def boot_cuff(p):
    a = p - A(.107, .290, -.020); r = np.hypot(a[:, 0], a[:, 2]); th = np.arctan2(a[:, 0], a[:, 2]); rad = .0745 + .13 * a[:, 1] + .0028 * np.cos(3 * th + .6)
    d = smax(np.abs(r - rad) - .0062, np.abs(a[:, 1] - .002 + .007 * np.cos(th - 2.6)) - .034, .008); return smin(d, smax(np.abs(r - rad - .001) - .0085, np.abs(a[:, 1] - .030 + .007 * np.cos(th - 2.6)) - .007, .007), .006)
def boot_strap1(p): return ring(p, (.108, .150, -.021), .0580, .0612, .0050, R(-8, 0, 4), 2.5)
def boot_strap2(p): return ring(p, (.1075, .216, -.021), .0608, .0618, .0046, R(-4, 0, -3), 2.3)
BOOT = [boot_upper, boot_cap, boot_heel, boot_sole, boot_welt, boot_cuff, boot_strap1, boot_strap2]
def boot(p): return at_least(*[f(p) for f in BOOT])
def frame(c, h, t, r=.0016, rot=None):
    """a buckle: a rounded rectangle of wire with its prong"""
    return lambda p: np.minimum(smax(box(p, c, (h[0], h[1], t), min(.004, h[1] * .4), rot), -box(p, c, (h[0] - .0042, h[1] - .0042, t * 3), .002, rot), .0012), box(p, c, (h[0] * .98, .0019, t * .9), .0012, rot))
def along(p): s = (p - WRI) @ ARM; w = p - WRI - np.outer(s, ARM); return s, ln(w), np.arctan2(w @ THUMB, -(w @ PALM))
def gaunt_shell(p): s, r, th = along(p); rad = .0375 + .155 * np.clip(-s - .012, 0, 1); return smax(np.abs(r - rad) - .0026, np.abs(s + .038 + .004 * np.cos(th * 2)) - .050, .003)
def gaunt_band(p): s, r, th = along(p); rad = .0375 + .155 * np.clip(-s - .012, 0, 1); return smax(np.abs(r - rad - .0012) - .0040, np.abs(s + .080 + .004 * np.cos(th * 2)) - .0085, .003)
def gaunt_strap(p): s, r, th = along(p); return smax(np.abs(r - .0405) - .0034, np.abs(s + .014) - .0082, .002)
GAUNT = [gaunt_shell, gaunt_band, gaunt_strap]
def gauntlet(p): return at_least(*[f(p) for f in GAUNT])
BAG = (A(.186, .792, -.050), R(6, 74, 0))
bagp = lambda x, y, z: BAG[0] + BAG[1] @ A(x, y, z)
def bag_body(p): return smin(box(p, BAG[0], (.080, .066, .031), .020, BAG[1]), box(p, bagp(0, -.030, .003), (.073, .040, .035), .022, BAG[1]), .012)
def bag_flap(p):
    q = loc(p, *BAG); d = box(p, bagp(0, .020, .006), (.0840, .053, .0345), .016, BAG[1]); return smax(d, (-.034 + .034 * (np.abs(q[:, 0]) / .08) ** 2.6) - q[:, 1], .004)
def bag_belts(p): q = loc(p, *BAG); q[:, 0] = np.abs(q[:, 0]) - .042; return smax(np.minimum(box(q, (0, .012, .0085), (.0095, .062, .0345), .012), box(q, (0, -.040, .0105), (.0095, .020, .030), .008)), np.abs(q[:, 0]) - .0095, .002)
def bag_loop(p): return ring(p, bagp(0, .068, 0), .026, .010, .0050, BAG[1], 1.3)
SATCHEL = [bag_body, bag_flap, bag_belts, bag_loop]
def satchel(p): return at_least(*[f(p) for f in SATCHEL])
BOOKC, BOOKR = bagp(-.022, .064, -.006), BAG[1] @ R(0, 0, 9)
def book(p): return box(p, BOOKC, (.037, .054, .0125), .003, BOOKR)
POUCHC, POUCHR = A(-.133, .893, .054), R(4, -62, 0)
pouchp = lambda x, y, z: POUCHC + POUCHR @ A(x, y, z)
def pouch_body(p): return box(p, POUCHC, (.036, .038, .022), .013, POUCHR)
def pouch_flap(p): q = loc(p, POUCHC, POUCHR); return smax(box(p, pouchp(0, .015, .005), (.0385, .026, .0235), .011, POUCHR), (-.012 + .010 * (np.abs(q[:, 0]) / .036) ** 2) - q[:, 1], .003)
def pouch_tab(p): return box(p, pouchp(0, -.006, .0275), (.0080, .017, .0030), .0020, POUCHR)
POUCH = [pouch_body, pouch_flap, pouch_tab]
def pouch(p): return at_least(*[f(p) for f in POUCH])
SIDE = [frame((.1700, .152, -.012), (.0010, .0150, .0130), .0130), frame((.1720, .217, -.014), (.0010, .0140, .0120), .0120)]
def brass_side(p):                                                   # buckles that come in pairs
    a = np.minimum(frame(A(.1718, .152, -.013), (.0130, .0145), .0026, rot=R(0, 84, 0) @ R(0, 0, 0))(p), frame(A(.1745, .217, -.015), (.0125, .0135), .0026, rot=R(0, 86, 0))(p))
    c = WRI - ARM * .014 - PALM * .0438; g = np.stack([THUMB, ARM, -PALM], 1); return np.minimum(a, frame(c, (.0115, .0110), .0024, rot=g)(p))
def brass(p):                                                        # and those that do not
    d = frame(A(.004, .938, .1165), (.0300, .0255), .0042)(p); r = BAG[1]
    for x in (-.042, .042): d = np.minimum(d, frame(bagp(x, -.026, .0415), (.0135, .0125), .0026, rot=r)(p))
    for x in (-.0445, .0445): d = np.minimum(d, ell(p, bagp(x, .060, .0405), (.004, .004, .003), r))
    return np.minimum(d, ell(p, pouchp(0, -.015, .0310), (.0048, .0048, .0036), POUCHR))

# ------------------------------------------------------------------ writing a part
CLIPPED = lambda V: np.asarray(V, float)
def save(name, HV, HF, LV, LF, W, kind, HX=None, LR=None, LA=None, uv=None, chart=None, density=1., mirror=False):
    """H is the detailed version (HX: three extra channels), L the light one: LR its place before the cloth fell, LA three channels to paint by,
    uv corners in metres, or `chart`: a label and an angle per triangle, cut where the label changes or the angle jumps"""
    HF, LF = triangles(HF), triangles(LF); n = len(LV); N = vertex_normals(HV, HF); HX = np.zeros((len(HV), 3)) if HX is None else np.array(HX, float); HX[:, 0] = np.clip(.5 + bend(HV, HF, N) * 1.6, 0, 1)
    np.savez(os.path.join(OUT, 'p_' + name + '.npz'), HV=HV.astype('f4'), HF=HF.astype('i4'), HX=HX.astype('f4'), LV=LV.astype('f4'), LF=LF.astype('i4'), LR=(LV if LR is None else LR).astype('f4'), LA=(np.zeros((n, 3)) if LA is None else LA).astype('f4'),
             W=matrix(W, n).astype('f4'), K=np.broadcast_to(kind, n).astype('u1'), uv=np.zeros(0) if uv is None else np.asarray(uv, 'f4'), chart=np.zeros(0) if chart is None else np.asarray(chart, 'f4'), density=density, mirror=mirror)
    print('%-9s %7d -> %5d triangles  %.0f s' % (name, len(HF), len(LF), time.time() - T0))
def carve(name, f, lo, hi, h, target, W, kind, **k):
    HV, HF = polygonise(f, lo, hi, h); LV, LF = thin(HV, HF, target); save(name, HV, HF, LV, LF, W(LV) if callable(W) else W, kind(LV) if callable(kind) else kind, **k)
def wrapped(u, F):
    """corner coordinates of something that closes on itself, u from 0 to 1"""
    c = u[F]; return np.where(c.max(1, keepdims=True) - c > .5, c + 1, c)
def beside(F):
    """pairs of triangles that share an edge"""
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); t = np.tile(np.arange(len(F)), 3); o = np.lexsort((e[:, 1], e[:, 0])); e, t = e[o], t[o]; two = (e[1:] == e[:-1]).all(1); return t[:-1][two], t[1:][two]
def pieces(n, a, b):
    """what hangs together: the number of its first member for each of n things"""
    comp = np.arange(n)
    while True:
        m = np.minimum(comp[a], comp[b]); new = comp.copy(); np.minimum.at(new, a, m); np.minimum.at(new, b, m); new = new[new]
        if (new == comp).all(): return comp
        comp = new
def tidy(F, lab, least=14):
    """patches with a label of their own that are too small to bother with join the neighbour they touch most"""
    a, b = beside(F); lab = np.array(lab, int)
    for _ in range(12):
        same = lab[a] == lab[b]; comp = pieces(len(F), a[same], b[same]); size = np.bincount(comp, minlength=len(F)); small = size[comp] < least; near = {}
        for i, j in zip(np.concatenate([a[~same], b[~same]]), np.concatenate([b[~same], a[~same]])):
            if small[i]: near.setdefault(int(comp[i]), []).append(j)
        if not near: break
        for c in sorted(near, key=lambda c: size[c]): l = lab[near[c]].tolist(); lab[comp == c] = max(set(l), key=l.count)
    return lab
def facing(V, F): n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); return n / np.maximum(ln(n), 1e-12)[:, None]
def louder(V, F, k, times=12): s = smooth(V, F, times, .6); return s + (V - s) * k
def split(P, inner, border):
    """a sheet with a lining: the second layer lies `inner` inside the first and meets it along the border"""
    V, F = grid_mesh(P); N = vertex_normals(V, F)
    if np.einsum('ij,ij->i', N, V * A(1, 0, 1)).mean() < 0: F = F[:, ::-1]; N = -N
    return V, F, V - N * (inner * border.ravel())[:, None]
def tube_angle(c, a, d, away):
    d = unit(d); away = unit(np.asarray(away) - d * (np.asarray(away) @ d)); w = c - a; return np.arctan2(w @ np.cross(d, away), w @ away)

def p_jacket():
    z = np.load(os.path.join(OUT, 'jacket.npz')); V0, V, F = z['V0'], z['V'], z['F']; V = smooth(louder(V, F, 1.7), F, 1, .5)
    q = sym(V); s, r, _ = along(q); calm = np.maximum(sst(-.135, -.105, s) * (q[:, 0] > .25), .8 * np.exp(-(ln(q - SHO - A(.010, .046, 0)) / .036) ** 2)); V = smooth(V, F, 14, .5, 1 - calm); q = sym(V); s, r, _ = along(q)
    most = np.where((q[:, 0] > .25) & (s > -.140), .0375 + .155 * np.clip(-s - .012, 0, 1) - .0048 + 1.1 * np.clip(-.093 - s, 0, 1), 9.); foot = WRI + np.outer(s, ARM); q = foot + (q - foot) * np.minimum(1, most / np.maximum(r, 1e-6))[:, None]; V = q * np.stack([np.where(V[:, 0] < 0, -1, 1), 0 * s + 1, 0 * s + 1], 1)      # tucked into the gloves
    HV, HF = subdivide(V, F, 1); LV, LF = thin(V, F, 2700); LR = V0[nearest(V, LV)]; c = LV[LF].mean(1); q = sym(c); sleeve = ((q - SHO) @ unit(A(.93, -.36, 0)) > .012) & (q[:, 0] > .13)
    d = unit(WRI - SHO); side = np.where(c[:, 0] > 0, 1, 2); ang = np.where(sleeve, tube_angle(q, SHO, d, A(.7, .7, -.35)), np.arctan2(c[:, 0], -c[:, 2]))
    save('jacket', HV, HF, LV, LF, w_coat(LV), CLOTH, LR=LR, chart=np.stack([np.where(sleeve, side, 0), ang], 1), density=1.15)
def p_trousers():
    z = np.load(os.path.join(OUT, 'trousers.npz')); V0, V, F = z['V0'], z['V'], z['F']; V = smooth(louder(V, F, 1.7), F, 1, .5)
    axis = np.stack([np.where(V[:, 0] > 0, .107, -.107), V[:, 1], np.full(len(V), -.020)], 1); w = V - axis; r = np.hypot(w[:, 0], w[:, 2]); most = np.where(V[:, 1] < .45, .0625 + 1.1 * np.clip(V[:, 1] - .318, 0, 1), 9.)
    V = axis + w * np.minimum(1, most / np.maximum(r, 1e-6))[:, None]                 # tucked into the boots
    HV, HF = subdivide(V, F, 1); LV, LF = thin(V, F, 1500); LR = V0[nearest(V, LV)]; c = LV[LF].mean(1)
    save('trousers', HV, HF, LV, LF, w_leg(LV), CLOTH, LR=LR, chart=np.stack([c[:, 0] > 0, np.arctan2(c[:, 2] + .005, np.abs(c[:, 0]) - .098)], 1), density=.85)
def p_skirt():
    z = np.load(os.path.join(OUT, 'skirt.npz')); n, m = 30, 58; P = z['V'].reshape(n, m, 3)
    def layers(P, T, U):
        n, m = P.shape[:2]; tt, uu = np.meshgrid(T, U, indexing='ij'); edge = np.minimum(np.minimum((1 - tt) * .30, uu * .5), (1 - uu) * .5); V, F, I = split(P, .0055, sst(0, .012, edge)); k = len(V)
        return np.concatenate([V, I]), np.concatenate([F, F[:, ::-1] + k]), np.tile(np.stack([tt.ravel(), uu.ravel()], 1), (2, 1)), np.repeat([0., 1.], k)
    T, U = np.linspace(0, 1, n), np.linspace(0, 1, m); HV0, HF0 = subdivide(P.reshape(-1, 3), grid_mesh(P)[1], 0); HV, HF, _, _ = layers(P, T, U)
    r, c = [0, 3, 7, 12, 17, 22, 26, 29], np.round(np.linspace(0, m - 1, 30)).astype(int); LV, LF, tu, ins = layers(P[np.ix_(r, c)], T[r], U[c])
    LF = triangles(LF); w = np.where(ins > 0, .45, 1.); uv = np.stack([tu[:, 1] * .50 * w, -tu[:, 0] * .285 * w + ins * .20], 1); th = .05 + (math.pi - .062) * tu[:, 1]
    save('skirt', HV, HF, LV, LF, w_skirt(tu[:, 0], th), CLOTH, LA=np.stack([tu[:, 0], tu[:, 1], ins], 1), uv=uv[LF], density=1.2, mirror=True)
def p_wrap():
    z = np.load(os.path.join(OUT, 'wrap.npz')); n, m = 26, 72; V, F = z['V'], z['F']; V = louder(smooth(V, F, 9, .5), F, 1.38, 40); N = vertex_normals(V, F); out = np.einsum('ij,ij->i', N, (V - A(0, 1.3, -.012)) * A(1, 0, 1)).mean()
    if out < 0: F = F[:, ::-1]; N = -N
    i, j = np.divmod(np.arange(n * m), m); t, u = i / (n - 1), j / m; top = i >= 6; k = -np.ones(n * m, int); k[top] = np.arange(top.sum())
    lining = V[top] - N[top] * .0070 * sst(0, .16, 1 - t[top])[:, None]; LFi = k[F[(top[F]).all(1)]][:, ::-1]; V = V + N * .0022 * sst(0, .16, 1 - t)[:, None]
    HV, HF = subdivide(V, F, 2); hv, hf = subdivide(lining, LFi, 1); LV, LF = thin(V, F, 2800); lv, lf = thin(lining, LFi, 420); a, b = nearest(V, LV), nearest(lining, lv); ub, tb = u[top][b], t[top][b]
    uv = np.concatenate([np.stack([wrapped(u[a], LF) * .70, t[a][LF] * .20], -1), np.stack([wrapped(ub, lf) * .30, tb[lf] * .08 - .20], -1)])
    LV2 = np.concatenate([LV, lv]); save('wrap', np.concatenate([HV, hv]), np.concatenate([HF, hf + len(HV)]), LV2, np.concatenate([LF, lf + len(LV)]), w_wrap(LV2), SILK, LA=np.concatenate([np.stack([u[a], t[a], 0 * a], 1), np.stack([ub, tb, 0 * b + 1.], 1)]), uv=uv, density=1.55)

# ------------------------------------------------------------------ head, brows, hair: shaped in cara.py and pelo.py (eyes, lashes and glasses are added by pintar.py)
def base():
    z = np.load(os.path.join(HERE, 'base.npz')); return {k: z[k] for k in z.files}
def bare_head(): b = base(); F = b['headF']; V = face(b['headV'].astype(float), F); return V, F
def p_head():
    V, F = bare_head(); F = F4(F); F = F[~in_socket(V)[F].all(1)]; HV, HF = subdivide(V, F, 2); V, F = subdivide(V, F, 1); c = V[F].mean(1); d = c - pelo.MID; el = np.degrees(np.arcsin(d[:, 1] / ln(d)))
    hidden = (el > np.interp(np.degrees(np.arctan2(d[:, 0], d[:, 2])), *np.array(pelo.LINE, float).T) + 13) & (np.abs(c[:, 0]) < .101) | (placed(c)[:, 1] < 1.300); F = F[~hidden]; used = np.unique(F); m = np.zeros(len(V), int); m[used] = np.arange(len(used))
    LV, LF = thin(V[used], m[F], 6400); save('head', placed(HV), HF, placed(LV), LF, w_neck(placed(LV)), SKIN, uv=map_of_the_face(LV, LF), density=1.7)
def map_of_the_face(V, F):
    """unrolled like a label from a jar, with most of the paper where the expression is; what the unrolling would fold lies apart"""
    c, n = V[F].mean(1), facing(V, F); out = c * A(1, 0, 1) + A(0, 0, .012); out /= ln(out)[:, None]; ax = np.abs(n).argmax(1); from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons([Vector(v) for v in V], F.tolist()); open_ = np.array([(lambda h: h[0] is None or h[3] > .2 - .0012)(tree.ray_cast(Vector(p + o * .2), Vector(-o))) for p, o in zip(c, out)])      # nothing in front, such as the side of a nostril
    lab = tidy(F, np.where((np.einsum('ij,ij->i', n, out) > .10) & open_, 0, 1 + ax * 2 + (n[np.arange(len(n)), ax] > 0)), 8); P = V[F]
    a = np.arctan2(P[..., 0], P[..., 2] + .012); a = np.where((a.max(1) - a.min(1) > math.pi)[:, None] & (a < 0), a + 2 * math.pi, a); q = np.linspace(-7, 7, 4001); wide = np.cumsum(.105 * (.55 + 1.05 * sst(105 * D2R, 45 * D2R, np.abs(q)))) * (q[1] - q[0]); y = np.linspace(-.4, .4, 2001); tall = np.cumsum(.75 + .85 * sst(-.155, -.120, y) * sst(.080, .045, y)) * (y[1] - y[0])
    uv = np.stack([np.interp(a, q, wide), np.interp(P[..., 1], y, tall)], -1)
    for k in range(1, 7): m = lab == k; uv[m] = np.delete(P[m], (k - 1) // 2, -1) + A(3. * k, 0)
    return uv
def p_brows():
    from mathutils.bvhtree import BVHTree
    V, F = bare_head(); V, F = subdivide(V, F4(F), 2); tree = BVHTree.FromPolygons([Vector(v) for v in V], F.tolist()); out = []
    for n, m in ((110, 45), (22, 7)):
        P_, F_, A_, k = [], [], [], 0
        for s, lift in ((1, .0028), (-1, 0)):
            ray = lambda x, y: (lambda h: (np.array(h[0]), np.array(h[1])))(tree.ray_cast(Vector((s * x, y, .4)), Vector((0, 0, -1)))); q, f = grid_mesh(brow(n, m, ray, lift)); t, u = np.divmod(np.arange(n * m), m); P_.append(q); F_.append((f if s > 0 else f[:, ::-1]) + k); A_.append(np.stack([t / (n - 1), u / (m - 1), 0 * t + s], 1)); k += n * m
        out.append([np.concatenate(q) for q in (P_, F_, A_)])
    (HV, HF, _), (LV, LF, LA) = out; HF, LF = [f[:, ::-1] if vertex_normals(v, f)[:, 2].mean() < 0 else f for v, f in ((HV, HF), (LV, LF))]; LF = triangles(LF); save('brows', placed(HV), HF, placed(LV), LF, {'head': 1.}, FUR, LA=LA, uv=np.stack([LA[:, 0] * .085, LA[:, 1] * .014 + LA[:, 2] * .02], 1)[LF], density=1.7)
def p_hair():
    V, F, own, tv, gv, info = pelo.hair(*bare_head()); tone = np.array([q[3] for q in info] + [-.2])[own]; HX = np.stack([0 * tv, np.where(own < 0, .05, tv), np.clip(.5 + tone + .16 * (gv - .5), 0, 1)], 1); LV, LF = thin(V, F, 6400); c = pieces(len(LF), *beside(LF)); LF = LF[np.bincount(c, minlength=len(LF))[c] > 40]; used, LF = np.unique(LF, return_inverse=True); LV, LF = LV[used], LF.reshape(-1, 3); c = LV[LF].mean(1); lock = tidy(LF, own[nearest(V, c)] * 2 + (np.einsum('ij,ij->i', facing(LV, LF), c - pelo.MID) > 0), 16); i = nearest(V, LV); own, tv = own[i], tv[i]; W = {'head': np.where(own < 0, 1, 1 - np.clip(tv, 0, 1) ** .9)}
    for k, (az, el1, el0, _) in enumerate(info):
        away, left = abs(az), az > 0; bone = 'hN' if el1 < -30 and away > 118 else 'hT' if el1 > 26 and away > 95 else 'hF' if away < 24 else ('hFL' if left else 'hFR') if away < 71 else ('hSL' if left else 'hSR') if away < 114 else ('hBL' if left else 'hBR') if away < 154 else 'hB'
        W[bone] = W.get(bone, 0) + (own == k) * np.clip(tv, 0, 1) ** .9
    save('hair', placed(V), F, placed(LV), LF, W, FUR, HX=HX, chart=np.stack([lock, 0 * lock], 1), density=1.4)      # every lock is two leaves: above and below

# ------------------------------------------------------------------ hands, gloves
def hand_shape():
    b = base(); V, F = b['handV'], b['handF']; k = .88; l, s, n = (.372 - V[:, 1]) * k, (V[:, 0] - 1.5785) * k, -(V[:, 2] - .010) * k; P = WRI + np.outer(l, ARM) + np.outer(s, THUMB) + np.outer(n, PALM); return P, F[:, ::-1]
def bare(p):
    """how far past the edge of the fingerless glove, in metres"""
    s, t = (p - WRI) @ ARM, (p - WRI) @ THUMB; return np.where(t > .039, s - .063, s - .106)
def p_hand():
    V, F = hand_shape(); HV, HF = subdivide(V, F, 3); N = vertex_normals(HV, HF)
    if np.einsum('ij,ij->i', N, HV - (WRI + ARM * .05)).mean() < 0: HF = HF[:, ::-1]; N = -N
    e = bare(HV); HV = HV + N * (.0034 * sst(.0008, -.0022, e) + .0012 * np.exp(-((e + .0045) / .0022) ** 2))[:, None]; LV, LF = thin(HV, HF, 900)
    save('hand', HV, HF, LV, LF, w_hand(LV), np.where(bare(LV) < 0, LEATHER, SKIN), density=1.25, mirror=True)
def p_gauntlet(): carve('gauntlet', gauntlet, (.33, .87, -.08), (.49, 1.04, .06), .0019, 460, lambda V: {'foreL': 1 - sst(-.022, .012, (V - WRI) @ ARM) * .6, 'handL': sst(-.022, .012, (V - WRI) @ ARM) * .6}, LEATHER, mirror=True)
def p_boot(): carve('boot', boot, (.02, -.004, -.115), (.20, .345, .185), .0022, 1250, w_foot, LEATHER, mirror=True)
def p_side(): carve('side', brass_side, (.14, .13, -.07), (.50, .97, .09), .0016, 330, lambda V: {'footL': (V[:, 1] < .18) * .45, 'shinL': (V[:, 1] < .18) * .55 + ((V[:, 1] > .18) & (V[:, 1] < .5)), 'foreL': (V[:, 1] > .5) * 1.}, METAL, mirror=True, density=1.3)
def p_brass():
    from mathutils.bvhtree import BVHTree
    z = np.load(os.path.join(OUT, 'p_jacket.npz')); t = BVHTree.FromPolygons([Vector(v) for v in z['HV'].astype(float)], z['HF'].tolist()); H = [t.ray_cast(Vector((.022, y, .4)), Vector((0, 0, -1))) for y in (1.205, 1.142, 1.079, 1.016)]; C = [(np.array(h[0]), np.array(h[1])) for h in H]
    def with_buttons(p): return at_least(brass(p), *[np.minimum(ell(p, c + n * .0022, (.0086, .0086, .0040), np.stack([unit(np.cross(A(0, 1, 0), n)), unit(np.cross(n, np.cross(A(0, 1, 0), n))), n], 1)), 9) for c, n in C])
    carve('brass', with_buttons, (-.19, .72, -.10), (.27, 1.23, .185), .0018, 520, lambda V: {'bag': (V[:, 0] > .10) * 1., 'hips': ((V[:, 0] <= .10) & (V[:, 1] < .98)) * 1., **{k: w * (V[:, 1] >= .98) for k, w in w_torso(V).items() if k != 'hips'}}, METAL, density=1.3)
def p_satchel(): carve('satchel', satchel, (.10, .69, -.16), (.27, .90, .06), .0021, 720, {'bag': 1.}, LEATHER)
def p_book(): carve('book', book, (.10, .77, -.13), (.27, .935, .04), .0020, 90, {'bag': 1.}, CLOTH)
def p_pouch(): carve('pouch', pouch, (-.20, .835, 0), (-.08, .95, .12), .0020, 360, {'hips': 1.}, LEATHER)

# ------------------------------------------------------------------ belts: a flat band along a path, rounded at the edges
def band(P, Nn, width, thick, sides, closed=True):
    m = len(P); Tn = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    if not closed: Tn[0], Tn[-1] = P[1] - P[0], P[-1] - P[-2]
    Tn /= ln(Tn)[:, None]; B = np.cross(Tn, Nn); B /= ln(B)[:, None]; Nn = np.cross(B, Tn); a = np.linspace(-1, 1, sides); up = (1 - np.abs(a) ** 6) ** .5
    G = P[:, None] + B[:, None] * (a * width / 2)[None, :, None] + Nn[:, None] * (up * thick)[None, :, None]; V = G.reshape(-1, 3); F = []
    for i in range(m if closed else m - 1): k = (i + 1) % m; F += [(i * sides + j, i * sides + j + 1, k * sides + j + 1, k * sides + j) for j in range(sides - 1)]
    F = np.array(F); N = vertex_normals(V, F)
    if np.einsum('ij,ij->i', N, np.repeat(Nn, sides, 0)).mean() < 0: F = F[:, ::-1]
    s = np.concatenate([[0], np.cumsum(ln(np.diff(P, axis=0)))]); total = s[-1] + (np.linalg.norm(P[0] - P[-1]) if closed else 0); return V, F, np.stack([np.repeat(s / total, sides), np.tile(a * .5 + .5, m)], 1), total
def belted(name, path, width, thick, W, nh, nl, density=1., closed=True):
    P, N = path(nh); HV, HF, _, _ = band(P, N, width, thick, 13, closed); P, N = path(nl); LV, LF, su, L = band(P, N, width, thick, 5, closed); LF = triangles(LF); u = wrapped(su[:, 0], LF) if closed else su[:, 0][LF]
    save(name, HV, HF, LV, LF, W(LV) if callable(W) else W, LEATHER, LA=np.stack([su[:, 0], su[:, 1], 0 * su[:, 0] + L], 1), uv=np.stack([u * L, su[:, 1][LF] * width], -1), density=density)
def p_belt():
    def path(n): a = np.arange(n) * 2 * math.pi / n; N = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); return np.stack([np.sin(a) * .1300, BELT + .0022 * np.cos(2 * a), np.cos(a) * .1080 - .002], 1), N
    belted('belt', path, .040, .0066, {'hips': 1.}, 96, 34, 1.1)
STRAP = (A(.028, 1.072, -.004), unit(A(.265, -.385, 0)))
def p_strap():
    from mathutils.bvhtree import BVHTree
    z = np.load(os.path.join(OUT, 'p_jacket.npz')); s = np.load(os.path.join(OUT, 'p_skirt.npz')); trees = [BVHTree.FromPolygons([Vector(v) for v in q['HV'].astype(float)], q['HF'].tolist()) for q in (z, s)]; c, u = STRAP
    def path(n):
        a = np.arange(240) * 2 * math.pi / 240; D = np.outer(np.cos(a), u) + np.outer(np.sin(a), A(0, 0, 1)); r = np.zeros(240)
        for i, d in enumerate(D):
            hits = [t.ray_cast(Vector(c + d * .6), Vector(-d)) for t in trees]; r[i] = max([.6 - h[3] for h in hits if h[0] is not None] + [.10]); e = 1 / math.hypot(*(d / A(.137, 1, .115))[[0, 2]]) if abs(d[1]) > .2 else 0; r[i] = max(r[i], e if abs((c + d * r[i])[1] - BELT) < .03 else 0)
        k = r.copy()
        for _ in range(60): k = np.maximum(r, k * .5 + (np.roll(k, 1) + np.roll(k, -1)) * .25)
        for _ in range(3): k = k * .5 + (np.roll(k, 1) + np.roll(k, -1)) * .25
        i = np.round(np.arange(n) * 240 / n).astype(int) % 240; return c + D[i] * (k[i] + .0012)[:, None], D[i]
    belted('strap', path, .031, .0058, w_strap, 120, 44, 1.1)

# ------------------------------------------------------------------ the sail, rolled round its wooden bow and carried across the back
ROLLC, ROLLR, ROLLH = A(0, 1.105, -.181), R(0, 0, -38), .245
rollp = lambda V: np.asarray(V) @ ROLLR.T + ROLLC
BINDS = (-.092, .092)
def roll_radius(x, th): return .0430 + .0016 * np.cos(2 * th + 7 * x) + .0011 * np.cos(5 * th - 23 * x + 1.5 * np.sin(31 * x)) + .0012 * np.cos(3 * th + 46 * x + 2 * np.sin(17 * x)) + .0017 * np.cos(58 * x + 2.2 * np.sin(th) + 1.1 * np.sin(2 * th + 9 * x)) - sum(.0075 * np.exp(-((x - b) / .012) ** 2) for b in BINDS) - .004 * sst(.21, .245, np.abs(x))
def p_roll():
    def skin(nx, nt):
        x = np.linspace(-ROLLH, ROLLH, nx); th = np.arange(nt) * 2 * math.pi / nt; X, H = np.meshgrid(x, th, indexing='ij'); r = roll_radius(X, H); V, F = grid_mesh(np.stack([X, np.cos(H) * r, np.sin(H) * r], -1), True); return V, F, X.ravel(), H.ravel()
    def ends(nr, nt, k):
        out = []
        for s in (-1, 1):
            q = np.linspace(1, 0, nr); th = np.arange(nt) * 2 * math.pi / nt; Q, H = np.meshgrid(q, th, indexing='ij'); r = roll_radius(np.full(H.shape, s * ROLLH), H) * Q; sp = .5 + .5 * np.cos(2 * math.pi * r / .0105 + H); V, F = grid_mesh(np.stack([s * (ROLLH - k * .0040 * sp * (Q < .97)), np.cos(H) * r, np.sin(H) * r], -1), True); out.append((V, F if s > 0 else F[:, ::-1], Q.ravel(), H.ravel(), s))
        return out
    HV, HF, _, _ = skin(200, 60); LV, LF, X, H = skin(21, 12); hs, ls = ends(40, 60, 1), ends(3, 12, 0); LF = triangles(LF)
    if np.einsum('ij,ij->i', vertex_normals(HV, HF), HV * A(0, 1, 1)).mean() < 0: HF, LF = HF[:, ::-1], LF[:, ::-1]
    uv = [np.stack([X[LF], wrapped((H / (2 * math.pi)) % 1, LF) * .262], -1)]; la = [np.stack([X / ROLLH * .5 + .5, H / 6.2832, 0 * X], 1)]; hv, hf, lv, lf = [HV], [HF], [LV], [LF]
    for (V, F, *_), (v, f, q, th, s) in zip(hs, ls):
        if np.einsum('ij,ij->i', vertex_normals(V, F), A(s, 0, 0)[None].repeat(len(V), 0)).mean() < 0: F = F[:, ::-1]; f = f[:, ::-1]
        f = triangles(f); f = f[ln(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])) > 1e-10]; hv.append(V); hf.append(F + sum(map(len, hv[:-1]))); uv.append(np.stack([v[:, 1] + .3 + s * .05, v[:, 2] - .1], 1)[f]); lf.append(f + sum(map(len, lv))); lv.append(v); la.append(np.stack([q, th / 6.2832, 0 * q + 1], 1))
    LV = np.concatenate(lv); save('roll', rollp(np.concatenate(hv)), np.concatenate([triangles(f) for f in hf]), rollp(LV), np.concatenate(lf), {'roll': 1.}, SILK, LR=LV, LA=np.concatenate(la), uv=np.concatenate(uv), density=1.1)
def bow(p): q = p.copy(); q[:, 1] = q[:, 1] + 14 * .02 * (q[:, 0]) ** 2 * 2; return q
def rods(p):
    """the bow, with leather at both ends"""
    q = (p - ROLLC) @ ROLLR; y0 = .034 - .22 * q[:, 0] ** 2; r = np.hypot(q[:, 1] - y0, q[:, 2] + .034); d = smax(r - .0095, np.abs(q[:, 0]) - .305, .004); e = np.abs(np.abs(q[:, 0]) - .285); wrap_ = smax(r - .0122 + .0010 * np.cos(q[:, 0] * 900), e - .026, .003); return np.minimum(d, wrap_)
def p_bow(): e = np.abs(ROLLR) @ A(.312, .055, .055) + .005; carve('bow', rods, ROLLC - e, ROLLC + e, .0024, 260, {'roll': 1.}, LEATHER, LR=None)
def p_binds():
    def hoop(x):
        def path(n):
            a = np.arange(n) * 2 * math.pi / n; r = .0372 + .0145 * np.clip(np.cos(a - math.atan2(-.034, .032)), 0, 1) ** 3; N = np.stack([0 * a, np.cos(a), np.sin(a)], 1); return np.stack([0 * a + x, np.cos(a) * r, np.sin(a) * r], 1), N
        return path
    H, L, off, lo = [], [], 0, 0; HF, LF, LA, UV = [], [], [], []
    for i, x in enumerate(BINDS):
        P, N = hoop(x)(60); V, F, _, _ = band(P, N, .021, .0048, 11); H.append(V); HF.append(F + off); off += len(V); P, N = hoop(x)(16); V, F, su, T = band(P, N, .021, .0048, 5); F = triangles(F); L.append(V); LF.append(F + lo); lo += len(V); LA.append(np.stack([su[:, 0], su[:, 1], 0 * su[:, 0] + T], 1)); UV.append(np.stack([wrapped(su[:, 0], F) * T, su[:, 1][F] * .021 + i * .03], -1))
    save('binds', rollp(np.concatenate(H)), np.concatenate(HF), rollp(np.concatenate(L)), np.concatenate(LF), {'roll': 1.}, LEATHER, LA=np.concatenate(LA), uv=np.concatenate(UV))

ALL = ['jacket', 'trousers', 'skirt', 'wrap', 'head', 'brows', 'hair', 'hand', 'gauntlet', 'boot', 'side', 'brass', 'satchel', 'book', 'pouch', 'belt', 'strap', 'roll', 'bow', 'binds']
HERE = os.path.dirname(os.path.abspath(__file__))
if bpy and __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); args = sys.argv[sys.argv.index('--') + 1:]; OUT = args[0]
    for n in args[1:] or ALL: T0 = time.time(); globals()['p_' + n]()
