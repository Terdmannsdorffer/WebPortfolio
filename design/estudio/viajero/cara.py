# The face, in the manner of an animated film: big round eyes set an eye apart, soft forms, a wide closed smile, brows with body.
# It starts from the stylised head of Blender Studio's Human Base Meshes (CC0, base.npz) and moves its landmarks; the clean mesh follows smoothly.
# Here the origin lies between the eyes: x to his left, y up, z forward, metres. `placed` takes a point to the figure.
from esqueleto import *

GROW, PLACE = 1.03, A(0, 1.496, .004)
placed = lambda p: np.asarray(p, float) * GROW + PLACE
local = lambda p: (np.asarray(p, float) - PLACE) / GROW
EYEC, EYER = A(.0505, .0005, .0675), .0410                 # the ball of the eye
IRISC, IRISR = A(.0492, .0012), .0176                      # looks very slightly inwards, at whoever is in front

# ------------------------------------------------------------------ landmarks: (x, y) on the untouched head, then where that point goes. z is found on the surface
MIDDLE = [((0, .120), (0, .121, .098)), ((0, .093), (0, .094, .1165)), ((0, .067), (0, .068, .1255)), ((0, .036), (0, .040, .1285)), ((0, .012), (0, .014, .1235)), ((0, -.003), (0, -.003, .1225)), ((0, -.021), (0, -.021, .1350)), ((0, -.034), (0, -.033, .1500)),
          ((0, -.046), (0, -.0435, .1585)), ((0, -.0625), (0, -.0600, .1360)), ((0, -.069), (0, -.0685, .1345)), ((0, -.0755), (0, -.0775, .1375)), ((0, -.092), (0, -.0945, .1385)), ((0, -.108), (0, -.1095, .1245)), ((0, -.128), (0, -.1325, .1300)), ((0, -.1435), (0, -.1510, .1120))]
SIDES = [((.034, -.0868), (.0440, -.0770, .1120)), ((.017, -.0860), (.0225, -.0838, .1310)), ((.015, -.0765), (.0190, -.0775, .1335)), ((.015, -.0945), (.0200, -.0940, .1325)), ((.024, -.103), (.0275, -.1020, .1215)),
         ((.0290, -.0515), (.0225, -.0495, .1300)), ((.0250, -.0380), (.0195, -.0365, .1260)), ((.0170, -.0590), (.0135, -.0570, .1370)), ((.0125, -.0450), (.0110, -.0420, .1500)), ((.0130, -.0150), (.0120, -.0140, .1215)), ((.0120, .0080), (.0130, .0120, .1225)),
         ((.055, -.045), (.0560, -.0430, .1120)), ((.040, -.060), (.0400, -.0580, .1165)), ((.060, -.075), (.0590, -.0720, .0950)), ((.085, -.030), (.0865, -.0290, .0720)), ((.045, -.100), (.0455, -.1000, .1000)), ((.060, -.112), (.0590, -.1150, .0770)), ((.028, -.134), (.0320, -.1415, .1110)), ((.014, -.1405), (.0165, -.1490, .1130)), ((.080, -.095), (.0820, -.0920, .0370)),
         ((.018, .031), (.0190, .0390, .1270)), ((.045, .034), (.0490, .0455, .1190)), ((.078, .030), (.0830, .0390, .0960)), ((.060, .080), (.0600, .0810, .1090)), ((.095, .030), (.0975, .0330, .0660)), ((.095, .080), (.0950, .0800, .0600))]
# the opening of the lids, seen from the front, from the inner corner over the top
OPENING = [(.0245, -.0085), (.0305, .0078), (.0410, .0160), (.0525, .0178), (.0645, .0148), (.0745, .0068), (.0800, -.0025), (.0735, -.0122), (.0635, -.0182), (.0515, -.0202), (.0390, -.0182), (.0300, -.0140)]
WAS, NOW = (A(.0490, -.0020), A(.0250, .0155)), (A(.0522, -.0005), A(.0278, .0207))
def around(p, frame): q = (p - frame[0]) / frame[1]; return np.arctan2(q[..., 1], q[..., 0])
def ring_of(points, frame):
    """a closed curve through points, by angle"""
    a = around(np.asarray(points), frame); i = np.argsort(a); a, P = a[i], np.asarray(points)[i]; a = np.concatenate([a[-3:] - 2 * math.pi, a, a[:3] + 2 * math.pi]); P = np.concatenate([P[-3:], P, P[:3]])
    m = np.zeros_like(P); m[1:-1] = (P[2:] - P[:-2]) / (a[2:] - a[:-2])[:, None]
    def at(t):
        t = np.asarray(t, float); k = np.clip(np.searchsorted(a, t) - 1, 1, len(a) - 3); h = a[k + 1] - a[k]; s = ((t - a[k]) / h)[..., None]; h = h[..., None]
        return (2 * s ** 3 - 3 * s ** 2 + 1) * P[k] + (s ** 3 - 2 * s ** 2 + s) * h * m[k] + (3 * s ** 2 - 2 * s ** 3) * P[k + 1] + (s ** 3 - s ** 2) * h * m[k + 1]
    return at
opening = ring_of(OPENING, NOW)
def on_ball(xy, r): d = np.asarray(xy) - EYEC[:2]; return np.concatenate([xy, (EYEC[2] + np.sqrt(np.maximum(r * r - (d ** 2).sum(-1), 1e-9)))[..., None]], -1)
def warp(P, a, b):
    """the smoothest movement that takes every a to its b"""
    k = lambda p: np.sqrt(((p[:, None] - a[None]) ** 2).sum(-1)); n = len(a); L = np.concatenate([a, np.ones((n, 1))], 1); M = np.zeros((n + 4, n + 4)); M[:n, :n] = k(a) - np.eye(n) * 1e-5; M[:n, n:] = L; M[n:, :n] = L.T
    c = np.linalg.solve(M, np.concatenate([b - a, np.zeros((4, 3))])); return P + k(P) @ c[:n] + np.concatenate([P, np.ones((len(P), 1))], 1) @ c[n:]
def face(V, F):
    V = V - A(2.083, .7287, .025); V[np.abs(V[:, 0]) < 2e-4, 0] = 0; N = vertex_normals(V, np.where(F < 0, F[:, [0]], F)); src, dst = [], []
    ax = np.abs(V[:, 0]); ear = sst(.101, .111, ax) * sst(-.10, -.085, V[:, 1]) * sst(.070, .055, V[:, 1]); B = V.copy(); B[:, 0] = np.sign(V[:, 0]) * np.where(ear > 0, ax * (1 - ear) + (.103 + (ax - .103) * .74) * ear, ax)
    front = V[(N[:, 2] > .05) & (V[:, 2] > .02)]
    def surface(x, y): d = np.hypot(front[:, 0] - x, front[:, 1] - y); i = np.argsort(d - front[:, 2] * .15)[:4]; w = 1 / (d[i] + 1e-5); return A(x, y, (front[i, 2] * w).sum() / w.sum())
    for (x, y), to in MIDDLE: src.append(surface(x, y)); dst.append(A(*to))
    for (x, y), to in SIDES:
        for s in (1, -1): src.append(surface(x, y) * A(s, 1, 1)); dst.append(A(*to) * A(s, 1, 1))
    old = A(.044, 0, .0662); d = V - old; r = ln(d); rim = (r > .0405) & (r < .0452) & (d[:, 2] > .015); xy = V[:, :2]; ang = around(xy, WAS); far = np.sqrt((((xy - WAS[0]) / WAS[1]) ** 2).sum(1))
    for a in np.arange(20) * 2 * math.pi / 20 - math.pi:                 # the edge of the lids, and the skin just outside it, which keeps its roll
        near = np.abs((ang - a + math.pi) % (2 * math.pi) - math.pi) < .22; i = np.nonzero(near & rim)[0]; e = i[np.argmin(far[i])]; to = on_ball(opening(ang[e]), EYER + .0040); move = to - V[e]
        for s in (1, -1): src.append(V[e] * A(s, 1, 1)); dst.append(to * A(s, 1, 1))
        o = np.nonzero(near & (r > .043) & (r < .052) & (d[:, 2] > .01) & (far > far[e] + .22) & (far < far[e] + .42))[0]
        if len(o):
            o = o[np.argmin(np.abs(far[o] - far[e] - .3))]
            for s in (1, -1): src.append(V[o] * A(s, 1, 1)); dst.append((V[o] + move * .92) * A(s, 1, 1))
    still = V[(V[:, 2] < .0) | (V[:, 1] > .125) | (V[:, 1] < -.165)]; keep = [0]                    # skull and neck stay where they are
    while len(keep) < 70: keep.append(int(np.argmax(np.min([ln(still - still[k]) for k in keep], 0))))
    src += list(still[keep]); dst += list(still[keep]); src, dst = np.array(src), np.array(dst); u, i = np.unique(np.round(src, 5), axis=0, return_index=True); P = warp(B, src[i], dst[i])
    ax = np.abs(P[:, 0]); e = P - EYEC * np.stack([np.where(P[:, 0] < 0, -1, 1), 0 * ax + 1, 0 * ax + 1], 1); g = lambda x, y, sx, sy: np.exp(-((ax - x) / sx) ** 2 - ((P[:, 1] - y) / sy) ** 2)
    calm = np.maximum.reduce([sst(.0520, .0475, ln(e)), g(0, -.085, .056, .024), g(0, -.050, .034, .022), sst(.096, .103, ax) * (P[:, 2] < .05), sst(.02, -.02, P[:, 2])]); P = smooth(P, F4(F), 10, .5, np.clip(calm, 0, 1))      # no folds, bags or lines
    for s in (1, -1):                                                    # lids rest on the eye
        d = P - EYEC * A(s, 1, 1); r = ln(d); near = (r < EYER + .0006) & (d[:, 2] > .012); P[near] = EYEC * A(s, 1, 1) + d[near] / r[near, None] * (EYER + .0006)
    return lopsided(P)
def F4(F): return np.where(F < 0, F[:, [0]], F)
def lopsided(P):
    """one corner of the mouth a little higher: a smile that is his"""
    w = np.exp(-((P[:, 0] - .040) / .020) ** 2 - ((P[:, 1] + .078) / .020) ** 2) * sst(.05, .09, P[:, 2]); P = P.copy(); P[:, 1] += .0030 * w; P[:, 0] += .0012 * w; return P
def in_socket(P):
    """behind the eyes, where nobody looks"""
    s = np.where(P[:, 0] < 0, -1, 1); return ln(P - EYEC * np.stack([s, 0 * s + 1, 0 * s + 1], 1)) < EYER - .0004

# ------------------------------------------------------------------ what sits on the skin: lips' edge, lashes and brows, as ribbons with some body
def lip_line(x): return -.0876 + .0100 * (np.abs(x) / .044) ** 2 + .0030 * np.exp(-((x - .040) / .020) ** 2)
def smile(V, n=31, sides=6):
    """the line between the lips; V are points of the skin, to find how deep it lies"""
    x = np.linspace(-.0465, .0465, n); y = lip_line(x); z = np.array([np.percentile(V[(np.abs(V[:, 0] - a) < .0025) & (np.abs(V[:, 1] - b) < .0035) & (V[:, 2] > .085), 2], 80) for a, b in zip(x, y)]); z = np.polyval(np.polyfit(x, z, 6), x) - .0010
    h = .0012 * (1 - (np.abs(x) / .0466) ** 5) + .00015; k = np.arange(sides) * 2 * math.pi / sides; return np.stack([np.stack([x, y + h * math.cos(a), z + .0014 * math.sin(a)], 1) for a in k], 1)
def lashes(n=22, sides=6):
    """a dark line along the upper lid that swells outwards and ends in a short flick"""
    a0, a1 = around(A(*OPENING[0]), NOW), around(A(*OPENING[6]), NOW); t = np.linspace(0, 1, n); a0 = a0 % (2 * math.pi) - .22; a = a0 + ((a1 - .03) - a0) * t; xy = opening((a + math.pi) % (2 * math.pi) - math.pi)
    flick = np.clip((t - .90) / .10, 0, 1); C = on_ball(xy, EYER + .0043); C += np.outer(flick ** 1.5, A(.0040, .0016, -.0030)); Tn = np.gradient(C, axis=0); Tn /= ln(Tn)[:, None]; O = C - EYEC; O /= ln(O)[:, None]; U = np.cross(O, Tn); U /= ln(U)[:, None]
    U = np.where((U[:, [1]] < 0), -U, U); wide = (.0003 + .0021 * sst(0, .75, t)) * (1 - .85 * flick); deep = (.0004 + .0017 * sst(0, .8, t)) * (1 - .8 * flick); k = np.arange(sides) * 2 * math.pi / sides
    return np.stack([C + U * (wide * np.cos(q) + wide * .55)[:, None] + O * (deep * np.sin(q) + .0002)[:, None] for q in k], 1)
def lower_rim(n=24, sides=5):
    """the wet edge of the lower lid"""
    a0, a1 = around(A(*OPENING[0]), NOW) % (2 * math.pi) - 2 * math.pi, around(A(*OPENING[6]), NOW); a = np.linspace(a1 + .05, a0 - .05, n); C = on_ball(opening((a + math.pi) % (2 * math.pi) - math.pi), EYER + .0022); Tn = np.gradient(C, axis=0); Tn /= ln(Tn)[:, None]; O = C - EYEC; O /= ln(O)[:, None]; U = np.cross(O, Tn); U = np.where(U[:, [1]] > 0, -U, U) / ln(U)[:, None]
    w = .0013 * np.sin(np.linspace(.08, math.pi - .08, n)) ** .35; k = np.arange(sides) * 2 * math.pi / sides; return np.stack([C + U * (w * np.cos(q) + .0001)[:, None] + O * (w * 1.1 * np.sin(q))[:, None] for q in k], 1)
BROW = [(.0165, .0440, .0050), (.0270, .0483, .0070), (.0420, .0532, .0073), (.0580, .0552, .0065), (.0730, .0525, .0050), (.0855, .0455, .0030), (.0925, .0395, .0008)]      # x, y, half its height
def brow(n, m, ray, lift=0.):
    """follows the bone; `ray(x, y)` finds the skin and its normal"""
    q = np.asarray(BROW); s = np.linspace(0, len(q) - 1, n); C = np.stack([spline(q[:, i], s) for i in range(3)], 1); C[:, 1] += lift * np.sin(np.linspace(.35, 1, n) * math.pi * .75); Tn = np.gradient(C[:, :2], axis=0); Tn /= np.hypot(*Tn.T)[:, None]; P = np.zeros((n, m, 3)); u = np.linspace(-1, 1, m)
    for i in range(n):
        w = C[i, 2] * (1 - .55 * sst(.10, .0, i / (n - 1))); x, y = C[i, 0] - Tn[i, 1] * u * w, C[i, 1] + Tn[i, 0] * u * w; high = np.sqrt(np.maximum(1 - u * u, 0)) * min(.0046, .0016 + C[i, 2] * .5) * sst(-.02, .06, i / (n - 1) + .02) - .0009
        for j in range(m): p, nrm = ray(x[j], y[j]); P[i, j] = p + nrm * high[j]
    return P
def spline(v, s):
    k = np.clip(np.floor(s).astype(int), 0, len(v) - 2); f = s - k; g = lambda i: v[np.clip(i, 0, len(v) - 1)]; a, b, c, d = g(k - 1), g(k), g(k + 1), g(k + 2); return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)

# ------------------------------------------------------------------ the round glasses, resting on the nose
GLASS, GLASSR, GLASST, TILT = A(.0525, -.0015, .1335), .0435, .0015, (4, 9)         # centre, radius and thickness of the rim, and how it leans (down, outwards)
EAR = A(.1045, .0060, .004)

# ------------------------------------------------------------------ colour of the skin (sRGB): yellow above, red where blood is near, a touch cooler below
def hexa(h): return A((h >> 16) & 255, (h >> 8) & 255, h & 255) / 255
def skin(p):
    x, y, z = p.T; ax = np.abs(x); g = lambda x0, y0, sx, sy: np.exp(-((ax - x0) / sx) ** 2 - ((y - y0) / sy) ** 2); front = sst(.02, .07, z); c = np.tile(hexa(0xf1c2a4), (len(p), 1))
    def over(h, k): nonlocal c; k = np.clip(k, 0, 1)[:, None]; c = c * (1 - k) + hexa(h) * k
    over(0xf6cfac, .55 * front * sst(.025, .060, y)); over(0xe6b095, .40 * front * sst(-.095, -.125, y)); over(0xe5806a, .46 * front * g(.0600, -.0370, .0230, .0170)); over(0xe27c66, .42 * g(0, -.0430, .0190, .0130) * sst(.135, .150, z)); over(0xe07f68, .50 * sst(.100, .112, ax) * (z < .05)); over(0xe89a82, .25 * front * g(0, -.1330, .020, .012))
    s = np.where(x < 0, -1, 1); e = p - EYEC * np.stack([s, 0 * s + 1, 0 * s + 1], 1); r = ln(e); q = np.stack([ax, y], 1); far = np.sqrt((((q - opening(around(q, NOW))) / 1.) ** 2).sum(1)); up = sst(-.004, .004, y - .001); near = front * (r < .056)
    over(0xd98a6c, .55 * near * up * np.exp(-((far - .0072) / .0024) ** 2)); over(0xe7a486, .45 * near * up * sst(.0070, .0020, far)); over(0xe59c80, .50 * near * (1 - up) * sst(.0060, .0010, far))      # the fold of the upper lid, the lid, the rim of the lower one
    line = lip_line(x); over(0xd3705c, .62 * front * sst(.0098, .0060, np.abs(y - line + .0012 * np.sign(y - line)) + .006 * (ax / .040) ** 3) * sst(.0430, .0330, ax)); over(0x9a4a3a, .60 * front * sst(.0034, .0006, np.abs(y - line)) * sst(.0490, .0440, ax)); over(0xc9705a, .35 * front * np.exp(-((ax - .0470) / .0040) ** 2 - ((y - line - .0005) / .0050) ** 2))
    return c
