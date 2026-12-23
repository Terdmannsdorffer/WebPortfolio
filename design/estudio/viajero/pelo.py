# His hair: big locks that sweep from a parting on his left, each along its own curve, fused where they touch.
# Directions are seen from the middle of the skull: azimuth (0 ahead, 90 to his left), elevation, and how far out from the skin.
from cara import *
MID = A(0, .0166, -.0099)
LINE = [(-180, -44), (-150, -34), (-125, -6), (-104, 8), (-88, -4), (-78, -14), (-70, 6), (-56, 20), (-40, 29), (-15, 33), (12, 34), (34, 32), (50, 24), (62, 14), (70, 4), (78, -14), (88, -4), (104, 8), (125, -6), (150, -34), (180, -44)]      # where the hair begins
def locks():
    rng = np.random.default_rng(5); j = lambda a: float(rng.uniform(-a, a)); L = []
    def lock(path, width, thick, tone=0., wave=.003, twist=0.): L.append((np.array(path, float), width, thick, tone + j(.12), wave, twist, j(3.14)))
    for k, az in enumerate(np.linspace(126, 234, 7)):                                                                                      # nape, turning outwards at the tips
        o = (az - 180) / 54; lock([(az, 26, .004), (az + j(4), 0, .013), (az + o * 4 + j(5), -26, .012), (az + o * 10 + j(6), -47 + 9 * abs(o), .022)], .054, .024, -.05, .003, j(10))
    for k, az in enumerate(np.linspace(106, 254, 7)):                                                                                      # the back, two layers
        o = (az - 180) / 74; lock([(180 + o * 40, 60, .004), (az - o * 8, 34, .024), (az + j(5), 6, .027), (az + o * 7 + j(6), -20 + j(6), .032)], .066, .034, 0, .004, j(12))
    for k, az in enumerate(np.linspace(118, 242, 6)):
        o = (az - 180) / 62; lock([(180 + o * 20, 82, .006), (az - o * 14, 60, .034), (az + j(6), 34, .040), (az + o * 8 + j(8), 8 + j(6), .044)], .068, .036, .06, .005, j(14))
    for s in (1, -1):                                                                                                                      # round the ears, combed back
        lock([(s * 62, 40, .006), (s * 74, 22, .016), (s * 88, 8, .020), (s * 104, -8, .021)], .040, .022, -.03, .002, s * 6); lock([(s * 74, 52, .008), (s * 88, 30, .024), (s * 102, 8, .028), (s * 116, -16, .032)], .054, .028, .02, .003, s * 8); lock([(s * 62, 26, .003), (s * 71, 12, .008), (s * 77, -1, .009), (s * 81, -14, .010)], .022, .014, -.08, .001, 0)
    lock([(50, 80, .012), (60, 56, .036), (74, 32, .040), (90, 8, .038)], .064, .036, .05, .004, 8); lock([(38, 60, .010), (50, 44, .028), (62, 28, .031), (74, 10, .030)], .050, .030, 0, .003, 6); lock([(33, 42, .004), (43, 33, .013), (54, 22, .017), (64, 9, .016)], .034, .020, -.04, .002, 4)      # short side of the parting
    lock([(-70, 74, .010), (-80, 54, .038), (-90, 32, .042), (-102, 10, .040)], .064, .036, .03, .004, -8); lock([(-10, 88, .014), (-62, 68, .052), (-78, 44, .056), (-92, 20, .050)], .066, .040, .08, .004, -10)
    lock([(30, 44, .004), (12, 42, .032), (-22, 36, .044), (-58, 14, .032)], .054, .036, -.02, .003, -14); lock([(32, 58, .010), (10, 54, .052), (-26, 47, .068), (-68, 26, .052)], .066, .044, .06, .004, -18); lock([(40, 74, .012), (4, 68, .056), (-42, 59, .072), (-80, 38, .062)], .066, .044, .10, .004, -16)      # the sweep over the forehead
    lock([(20, 50, .004), (2, 40, .026), (-14, 28, .032), (-30, 12, .026)], .030, .020, .02, .002, -10); lock([(24, 46, .002), (14, 37, .020), (6, 27, .025), (4, 15, .020)], .017, .012, .04, .002, 6)      # and what falls out of it
    lock([(150, 80, .010), (170, 66, .046), (186, 48, .062), (196, 34, .078)], .036, .020, .14, .003, 14); lock([(-150, 84, .012), (-120, 70, .050), (-108, 52, .066), (-104, 38, .080)], .034, .020, .12, .003, -12); lock([(90, 80, .010), (104, 62, .046), (112, 44, .058), (118, 28, .070)], .034, .020, .10, .003, 10)
    return L
def scalp_of(V, F):
    from mathutils.bvhtree import BVHTree
    skin_ = np.abs(V[:, 0]) < .1035; Q = F4(F); tree = BVHTree.FromPolygons([Vector(v) for v in V], [[int(i) for i in f] for f in Q[skin_[Q].all(1)]])
    def at(az, el):
        d = A(math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el)); h = tree.ray_cast(Vector(MID + d * .4), Vector(-d)); o = 1 / np.linalg.norm(d / A(.104, .1425, .1205)) * d + MID
        return o if h[0] is None or np.linalg.norm(np.array(h[0]) - o) > .035 else np.array(h[0])
    return at
def hair(V, F, h=.0021):
    """the detailed surface, and for each point: which lock, how far along it, how light"""
    D = math.pi / 180; scalp = scalp_of(V, F); lo, hi = A(-.200, -.150, -.225), A(.200, .260, .215); n = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[i] + h * np.arange(n[i]) for i in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); d = G - MID; r = ln(d); az, el = np.arctan2(d[:, 0], d[:, 2]) / D, np.arcsin(np.clip(d[:, 1] / np.maximum(r, 1e-9), -1, 1)) / D; edge = np.interp(az, *np.array(LINE, float).T)
    table = np.array([[np.linalg.norm(scalp(q * D, w * D) - MID) for q in range(-180, 181, 5)] for w in range(-90, 91, 5)]); i, k = (az + 180) / 5, (el + 90) / 5; a, b = np.clip(i.astype(int), 0, 71), np.clip(k.astype(int), 0, 35); i, k = i - a, k - b
    skull = (table[b, a] * (1 - i) + table[b, a + 1] * i) * (1 - k) + (table[b + 1, a] * (1 - i) + table[b + 1, a + 1] * i) * k              # short hair all over, as thick as a finger is wide
    cap = smax(np.minimum(r - skull - .0012 - .0060 * sst(-1, 9, el - edge) - .0040 * sst(40, 75, el), ell(G, A(0, -.048, -.058), (.078, .066, .056))) * .92, (edge - el) * D * r * .9, .006); field = cap.reshape(n); del G, d, r, az, el, edge, skull, a, b, i, k
    owner = np.full(n, -1, 'i2'); T = np.zeros(n, 'f4'); groove = np.full(n, .5, 'f4'); info = []
    for k, (path, width, thick, tone, wave, twist, ph) in enumerate(locks()):
        m = 60; t = np.linspace(0, 1, m); s = t * (len(path) - 1); a, e, out = [spline(path[:, i], s) for i in range(3)]; P = np.array([scalp(p * D, q * D) for p, q in zip(a, e)])
        for _ in range(4): P[1:-1] = P[1:-1] * .5 + (P[2:] + P[:-2]) * .25
        O = P - MID; O /= ln(O)[:, None]; P = P + O * out[:, None]; Tn = np.gradient(P, axis=0); Tn /= ln(Tn)[:, None]; S = np.cross(Tn, O); S /= ln(S)[:, None]; P = P + S * (wave * np.sin(2 * math.pi * 1.05 * t + ph) * (.2 + t))[:, None]
        for _ in range(8): P[1:-1] = P[1:-1] * .5 + (P[2:] + P[:-2]) * .25
        Tn = np.gradient(P, axis=0); Tn /= ln(Tn)[:, None]; O = O - Tn * np.einsum('ij,ij->i', O, Tn)[:, None]; O /= ln(O)[:, None]; S = np.cross(Tn, O); q = twist * D * t; O, S = O * np.cos(q)[:, None] + S * np.sin(q)[:, None], S * np.cos(q)[:, None] - O * np.sin(q)[:, None]
        length = ln(np.diff(P, axis=0)).sum(); pad = width * .62 + .004; i0 = np.maximum(((P.min(0) - pad - lo) / h).astype(int), 0); i1 = np.minimum(((P.max(0) + pad - lo) / h).astype(int) + 2, n); sl = tuple(slice(p, q) for p, q in zip(i0, i1))
        side = [ax[i][sl[i]] for i in range(3)]; best = np.full([len(q) for q in side], 9., 'f4'); w = np.zeros(best.shape, int)
        for i in range(m):                                                 # which point of the curve is nearest: only asked around that point
            near = tuple(slice(*np.searchsorted(q, (v - pad, v + pad))) for q, v in zip(side, P[i])); x, y, zz = [(q[r] - v) ** 2 for q, r, v in zip(side, near, P[i])]; c = x[:, None, None] + y[None, :, None] + zz[None, None]; b = c < best[near]; best[near][b] = c[b]; w[near][b] = i
        there = best < 8; w = w[there]; Q = np.stack(np.meshgrid(*side, indexing='ij'), -1)[there]
        c = Q - P[w]; tt = t[w] + np.einsum('ij,ij->i', c, Tn[w]) / length; u = np.einsum('ij,ij->i', c, S[w]); o = np.einsum('ij,ij->i', c, O[w]); tc = np.clip(tt, 0, 1); lean = np.clip(u / (width * .5), -1.2, 1.2)
        tip = np.clip(tc + .07 * np.cos(2.6 * lean + ph) * tc ** 3, 0, 1); fat = (.60 + .48 * np.sin(math.pi * np.minimum(1, tc * .95 + .10))) * np.maximum(0, 1 - tip ** 2.6) ** .72; root = sst(-.03, .22, tc)
        wd = np.maximum(width * .5 * fat * (.62 + .38 * root), .0011); th = np.maximum(thick * .5 * fat ** .85 * (.55 + .45 * root), .0010) * (1 - .30 * np.minimum(1, np.abs(lean)) ** 1.6); e_ = np.sqrt((u / wd) ** 2 + (o / np.where(o > 0, th, th * .7)) ** 2); val = (e_ - 1) * np.minimum(wd, th) * .92
        strands = max(2, round(width / .0105)); v = u / wd; gr = .5 + .5 * np.cos(math.pi * strands * (v + .10 * np.sin(3.1 * tc + ph) + .05 * np.sin(9 * v + ph)) + ph); val = val + (1 - gr) ** 1.5 * .0017 * (o > -.002) * np.minimum(1, wd / .010); val = np.maximum(np.maximum(val, (tt - 1) * length), -tt * length)
        f = field[sl][there]; mine = val < f; soft = np.maximum(.0014 - np.abs(f - val), 0) / .0014; field[sl][there] = np.minimum(f, val) - soft * soft * .0014 * .25
        for grid_, new in ((owner, k), (T, tc), (groove, gr)): old = grid_[sl][there]; old[mine] = new if np.isscalar(new) else new[mine]; grid_[sl][there] = old
        info.append(((path[-1, 0] + 180) % 360 - 180, path[-1, 1], path[0, 1], tone))
    grid = vdb.FloatGrid(3 * h); grid.copyFromArray(np.clip(field, -3 * h, 3 * h)); grid.gridClass = vdb.GridClass.LEVEL_SET; pts, tris, qu = grid.convertToPolygons(isovalue=0., adaptivity=0.); FF = np.asarray(qu, int).reshape(-1, 4); I = np.asarray(pts, float); VV = lo + I * h
    ii = tuple(np.clip(np.round(I).astype(int), 0, n - 1).T); own, tv, gv = owner[ii], T[ii], groove[ii]
    if np.einsum('ij,ij->i', vertex_normals(VV, FF), VV - MID).mean() < 0: FF = FF[:, ::-1]
    return smooth(VV, FF, 2, .45), FF, own, tv, gv, info
