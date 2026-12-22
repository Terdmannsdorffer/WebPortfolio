# Sculpts the traveller who falls through the homepage and writes one small skinned buffer.
#   blender -b --factory-startup -P design/estudio/viajero/esculpir.py -- [--preview folder]
# Every volume is a signed distance field in metres (y up, facing +z), meshed with OpenVDB and
# thinned in Blender. Hair, coat skirt and straps are lofted directly. Nothing is downloaded.
import bpy, hashlib, math, os, sys, struct, time, types
import numpy as np
import pyopenvdb as vdb
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
rng = np.random.default_rng(7)
A = lambda *v: np.array(v, float)
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)

# ------------------------------------------------------------------ skeleton (rest pose: arms 45°)
HIP, KNEE, ANKLE, TOE = A(.084, .80, 0), A(.098, .450, .012), A(.108, .100, -.022), A(.122, .03, .10)
SHO, ELB, WRI = A(.138, 1.226, -.012), A(.304, 1.060, -.030), A(.458, .908, -.008)
ARM = unit(WRI - ELB)
FING = WRI + ARM * .085
HEAD = A(0, 1.47, .004)                       # centre of the skull
BONES = [('hips', None, A(0, .83, 0)), ('spine', 'hips', A(0, .94, 0)), ('chest', 'spine', A(0, 1.07, -.005)),
         ('neck', 'chest', A(0, 1.275, -.018)), ('head', 'neck', A(0, 1.345, -.008))]
for s, k in ((1, 'L'), (-1, 'R')):
    m = A(s, 1, 1)
    BONES += [('clav' + k, 'chest', A(.03, 1.225, -.005) * m), ('arm' + k, 'clav' + k, SHO * m), ('fore' + k, 'arm' + k, ELB * m),
              ('hand' + k, 'fore' + k, WRI * m), ('fing' + k, 'hand' + k, FING * m),
              ('leg' + k, 'hips', HIP * m), ('shin' + k, 'leg' + k, KNEE * m), ('foot' + k, 'shin' + k, ANKLE * m)]
# coat skirt: three panels a side, two segments each. th = angle from +z towards +x
SKIRT = [('F', .62), ('S', 1.55), ('B', 2.62)]
def skirt_point(th, t):
    f = t ** 1.18
    y = .935 - t * (.222 + .040 * (1 - math.cos(th)) * .5)
    rx, rz = .124 + .040 * t ** .55 + .030 * f, .101 + .036 * t ** .55 + .042 * f
    pleat = 1 + f * (.070 * math.cos(6 * th + .5) + .042 * math.cos(11 * th + 2.1) + .018 * math.sin(17 * th))
    return A(math.sin(th) * rx * pleat, y, math.cos(th) * rz * pleat - .004)
for s, k in ((1, 'L'), (-1, 'R')):
    for name, th in SKIRT:
        BONES += [('sk%s0%s' % (name, k), 'hips', skirt_point(th * s, .04)), ('sk%s1%s' % (name, k), 'sk%s0%s' % (name, k), skirt_point(th * s, .5))]
HAIR = {'hF': (0, .085, .070), 'hFL': (.062, .070, .055), 'hFR': (-.062, .070, .055), 'hT': (0, .125, -.02), 'hSL': (.098, .015, -.01), 'hSR': (-.098, .015, -.01),
        'hBL': (.062, .045, -.095), 'hBR': (-.062, .045, -.095), 'hB': (0, .02, -.112), 'hN': (0, -.055, -.10)}
for n, c in HAIR.items():
    BONES.append((n, 'head', HEAD + A(*c)))
BONES += [('bag', 'hips', A(.165, .90, -.06)), ('roll', 'spine', A(0, .985, -.12))]
IDX = {b[0]: i for i, b in enumerate(BONES)}

# ------------------------------------------------------------------ distance fields
ln = lambda a: np.sqrt(np.einsum('ij,ij->i', a, a))
def sym(p):
    q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return q
def cone(p, a, b, ra, rb):
    a, b = np.asarray(a, float), np.asarray(b, float)
    ba = b - a; l2 = ba @ ba; rr = ra - rb; a2 = l2 - rr * rr; il2 = 1 / l2
    pa = p - a; y = pa @ ba; z = y - l2
    w = pa * l2 - np.outer(y, ba); x2 = np.einsum('ij,ij->i', w, w)
    y2 = y * y * l2; z2 = z * z * l2; k = np.sign(rr) * rr * rr * x2
    return np.where(np.sign(z) * a2 * z2 > k, np.sqrt(x2 + z2) * il2 - rb,
           np.where(np.sign(y) * a2 * y2 < k, np.sqrt(x2 + y2) * il2 - ra, (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - ra))
def R(ax=0, ay=0, az=0):
    cx, sx, cy, sy, cz, sz = [f(math.radians(v)) for v in (ax, ay, az) for f in (math.cos, math.sin)]
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Y @ X @ Z
def loc(p, c, rot=None):
    q = p - np.asarray(c, float)
    return q if rot is None else q @ rot          # inverse rotation
def ell(p, c, r, rot=None):
    q = loc(p, c, rot); r = np.asarray(r, float)
    k0, k1 = ln(q / r), ln(q / (r * r))
    return np.where(k0 < 1e-6, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-9))
def box(p, c, h, r=.005, rot=None):
    q = np.abs(loc(p, c, rot)) - (np.asarray(h, float) - r)
    return ln(np.maximum(q, 0)) + np.minimum(q.max(1), 0) - r
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def ring(p, c, rx, rz, r, rot=None, flat=1.0, vary=None):
    """elliptical hoop of cloth or leather: the section is `flat` times taller than it is deep"""
    q = loc(p, c, rot); th = np.arctan2(q[:, 0] / rx, q[:, 2] / rz)
    cx, cz = np.sin(th) * rx, np.cos(th) * rz
    rad = r if vary is None else r * vary(th)
    return np.sqrt((q[:, 0] - cx) ** 2 + (q[:, 2] - cz) ** 2 + (q[:, 1] / flat) ** 2) - rad
def folds(p, a, b, at, width, freq, amp, twist=1.0, phase=0.0, side=None):
    """compression folds across a limb; `side` keeps them on the inside of the bend"""
    a, b = np.asarray(a, float), np.asarray(b, float); d = unit(b - a)
    s = (p - a) @ d - at
    u = unit(np.cross(d, A(0, 0, 1) if abs(d[2]) < .9 else A(1, 0, 0))); w = np.cross(d, u)
    q = p - a; th = np.arctan2(q @ w, q @ u)
    m = np.exp(-(s / width) ** 2)
    if side is not None:
        n = q - np.outer(q @ d, d); n /= np.maximum(ln(n), 1e-6)[:, None]
        m = m * np.clip(.35 + .75 * (n @ unit(side)), 0, 1)
    c = .5 + .5 * np.cos(freq * s + twist * np.sin(th + phase) + 1.7 * np.cos(2 * th + phase))
    return -amp * m * c ** 1.6

def noise(p, f, seed=0):
    q = p * f + seed * 7.31
    return (np.sin(q[:, 0] * 1.7 + 1.3 * np.sin(q[:, 1] * 1.1 + q[:, 2])) + np.sin(q[:, 1] * 2.1 + 1.7 * np.sin(q[:, 2] * 1.3 + q[:, 0])) + np.sin(q[:, 2] * 1.9 + 1.1 * np.sin(q[:, 0] * 1.5 + q[:, 1]))) / 3

# ------------------------------------------------------------------ clothes and body
def f_trousers(p):
    q = sym(p)
    d = ell(p, (0, .850, -.004), (.116, .080, .088))
    d = smin(d, ell(q, (.056, .800, -.032), (.062, .078, .062)), .040)
    d = smin(d, cone(q, HIP - A(.008, 0, 0), KNEE, .066, .054), .030)
    d = smin(d, ell(q, (.098, .620, .010), (.060, .130, .066)), .045)
    d = smin(d, cone(q, KNEE, (.107, .27, -.022), .054, .046), .03)
    d = smin(d, ell(q, (.106, .365, -.036), (.047, .085, .048)), .04)
    d = smin(d, ell(q, (.107, .305, -.018), (.071, .036, .073)), .028)
    d += folds(q, KNEE, (.107, .27, -.022), 0, .075, 95, .0075, 1.2, .4, side=(0, 0, -1))
    d += folds(q, KNEE, (.107, .27, -.022), .125, .042, 150, .0065, 2.0, 1.1)
    d += folds(q, HIP, KNEE, .05, .07, 80, .0065, 1.4, 2.2, side=(.2, 0, 1))
    return d
FOOT = (A(.108, 0, -.022), R(0, 10, 0))
def f_boot(p):
    q = sym(p); f = loc(q, *FOOT)
    d = cone(q, (.107, .270, -.020), (.108, .115, -.024), .063, .049)
    foot = smin(smin(ell(f, (0, .050, .108), (.048, .042, .064)), ell(f, (0, .066, .046), (.042, .056, .082)), .03), ell(f, (0, .056, -.014), (.044, .056, .047)), .03)
    d = smin(d, foot, .036)
    d += folds(q, (.107, .27, -.02), (.108, .1, -.022), .135, .035, 130, .0055, 1.6, .2)
    toe = np.abs(f[:, 2] - .098) - .0035                                       # stitched toe cap
    d = np.where((np.abs(toe) < .01) & (f[:, 1] < .11), d + .004 * np.clip(1 - np.maximum(toe, 0) / .004, 0, 1), d)
    return smax(d, .020 - f[:, 1], .006)
def f_sole(p):
    f = loc(sym(p), *FOOT); g = f.copy(); g[:, 1] = 0
    plan = smin(smin(ln(g - A(0, 0, .112)) - .0535, ln(g - A(.002, 0, .06)) - .048, .03), ln(g - A(0, 0, -.018)) - .049, .06)
    d = smax(plan, np.abs(f[:, 1] - .014) - .014, .006)
    return smax(d, -(np.abs(f[:, 2] - .035) - .02 + (f[:, 1] - .008) * 3), .004)       # arch in front of the heel
def f_cuff(p):
    q = sym(p); a = q - A(.107, .272, -.020); r = np.hypot(a[:, 0], a[:, 2]); th = np.arctan2(a[:, 0], a[:, 2])
    rad = .071 + .10 * (a[:, 1]) + .003 * np.cos(3 * th + .6)
    return smax(np.abs(r - rad) - .0085, np.abs(a[:, 1] + .006 * np.cos(th - 2.6)) - .030, .010)
def f_bootstrap(p):
    q = sym(p)
    return ring(q, (.108, .150, -.021), .0555, .0585, .0068, R(-8, 0, 4), 1.7)
def f_bootbuckle(p): return box(sym(p), (.166, .154, -.012), (.006, .014, .013), .003)
def torso(p):
    q = sym(p)
    d = ell(p, (0, 1.118, -.008), (.150, .146, .108))
    d = smin(d, ell(p, (0, 1.010, -.002), (.128, .110, .098)), .05)
    d = smin(d, ell(p, (0, .955, 0), (.130, .042, .105)), .03)                 # cloth gathered over the belt
    d = smin(d, cone(q, (.0, 1.232, -.014), SHO, .066, .054), .045)
    return smin(d, ell(q, (.070, 1.150, -.076), (.066, .090, .046)), .05)      # shoulder blades
def f_coat(p):
    q = sym(p); d = torso(p)
    arm = smin(cone(q, SHO, ELB, .056, .049), cone(q, ELB, WRI - ARM * .018, .049, .045), .02)
    arm = smin(arm, ell(q, ELB + A(.012, .010, -.016), (.048, .048, .048)), .03)
    arm += folds(q, ELB, WRI, 0, .07, 88, .0098, 1.5, .7, side=(-.3, -.2, 1))
    arm += folds(q, ELB, WRI, .135, .045, 140, .0072, 2.2, 1.9)
    arm += folds(q, SHO, ELB, .045, .05, 95, .0078, 1.6, 2.4, side=(-.7, -.7, .2))
    d = smin(d, arm, .036)
    y = p[:, 1]; th = np.arctan2(p[:, 0], p[:, 2])
    d -= .0085 * np.exp(-((y - .972) / .034) ** 2) * (.5 + .5 * np.cos(13 * th + 26 * (y - .97) + 1.2 * np.sin(3 * th))) ** 1.5
    d -= .0060 * np.exp(-((y - 1.06) / .05) ** 2) * (.5 + .5 * np.cos(7 * th + 60 * (y - 1.06) + .7)) ** 2
    seam = np.abs(y - (1.158 + .016 * np.cos(th * 2)))                          # yoke
    d += .0030 * np.exp(-(seam / .0045) ** 2) * (np.abs(p[:, 0]) < .135)
    d += .0030 * np.exp(-(p[:, 0] / .0042) ** 2) * ((p[:, 2] < 0) & (y < 1.158))  # centre back
    v = smax(np.abs(p[:, 0]) - (.012 + .20 * np.clip(y - 1.02, 0, 1)), -(p[:, 2] - .02), .01)      # open collar in front
    d = smax(d, -smax(v, -(y - 1.03), .01), .012)
    return smax(d, .932 - y, .006)
def f_shirt(p):
    return smax(smax(torso(p) + .011, .95 - p[:, 1], .01), -(p[:, 2] - .0), .01)
def f_sleeve(p):
    q = sym(p); a = WRI - ARM * .012; s = (q - a) @ ARM; r = ln(q - a - np.outer(s, ARM))
    return smax(np.abs(r - .0502 + .10 * s) - .0052, np.abs(s) - .019 - .003 * np.cos(2.3 * s / .01), .006)
def f_belt(p):
    d = ring(p, (0, .938, -.002), .1245, .1015, .0085, None, 2.35)
    return d
def f_beltbuckle(p):
    d = smax(box(p, (0, .938, .106), (.026, .024, .007), .005), -box(p, (0, .938, .110), (.017, .015, .014), .003), .003)
    return np.minimum(d, box(p, (.010, .938, .110), (.013, .0042, .0042), .002))
def f_pouch(p):
    r = R(4, -62, 0); c = A(-.128, .895, .052)
    d = box(p, c, (.034, .036, .021), .012, r)
    flap = box(p, c + r @ A(0, .016, .006), (.0365, .022, .021), .010, r)
    return np.minimum(np.minimum(d, flap), box(p, c + r @ A(0, -.004, .028), (.007, .009, .004), .003, r))
def f_hand(p):
    q = sym(p); N = unit(A(-.62, -.72, -.02)); S = unit(np.cross(ARM, N)); N = np.cross(S, ARM)   # S points to the thumb side
    if S[2] < 0: S = -S
    at = lambda l, s, n=0: WRI + ARM * l + S * s + N * n
    rot = np.stack([S, N, ARM], 1)
    d = smin(cone(q, at(-.03, 0), at(.02, 0), .027, .027), box(q, at(.052, -.001, .001), (.038, .0165, .040), .0155, rot), .022)
    fing = [(.028, .034, .101, .036, .133, .036, .0112), (.0095, .012, .109, .013, .146, .012, .0116), (-.009, -.011, .107, -.012, .141, -.013, .0112), (-.027, -.032, .098, -.036, .124, -.040, .0100)]
    f = np.full(len(p), 9.)
    for s0, s1, l1, s2, l2, s3, r in fing:
        one = smin(cone(q, at(.078, s0), at(l1, s1, .004), r * 1.06, r), cone(q, at(l1, s1, .004), at(l2, s3, .016), r, r * .80), .006)
        f = np.minimum(f, one)
    d = smin(d, f, .010)
    th = smin(cone(q, at(.026, .024, .006), at(.058, .052, .014), .0165, .0135), cone(q, at(.058, .052, .014), at(.090, .061, .022), .0135, .0105), .008)
    return smin(d, th, .016)
def f_glove(p):
    q = sym(p); s = (q - WRI) @ ARM
    return smax(smax(f_hand(p) - .0042, s - .082, .004), -.034 - s, .004)
def f_head(p):
    c = HEAD; q = sym(p)
    d = ell(p, c + A(0, .032, -.014), (.0985, .104, .112))
    d = smin(d, ell(p, c + A(0, -.048, .020), (.0745, .082, .078)), .05)
    d = smin(d, ell(p, c + A(0, -.112, .050), (.030, .024, .026)), .045)        # chin
    d = smin(d, ell(q, c + A(.046, -.048, .058), (.030, .028, .026)), .04)      # cheeks
    d = smin(d, cone(q, c + A(.012, .031, .094), c + A(.052, .029, .078), .011, .010), .03)   # brow
    d = smax(d, -ell(q, c + A(.037, .002, .112), (.023, .017, .020)), .026)     # sockets
    nose = cone(p, c + A(0, .012, .098), c + A(0, -.026, .1135), .0076, .0098)
    nose = smin(nose, ell(q, c + A(.0092, -.031, .1060), (.0068, .0058, .0080)), .010)
    d = smin(d, nose, .018)
    lip = c + A(0, -.071, .0945)
    d = smin(d, ell(p, lip + A(0, -.009, -.003), (.017, .0060, .008)), .014)
    d = smax(d, -smin(cone(q, lip + A(0, -.0040, .0085), lip + A(.016, -.0010, .0045), .0032, .0026), cone(q, lip + A(.016, -.0010, .0045), lip + A(.0265, .0068, -.003), .0026, .0016), .003), .004)
    ear = ell(q, c + A(.0985, -.012, -.010), (.011, .030, .020), R(0, 22, 8))
    ear = smax(ear, -ell(q, c + A(.110, -.010, -.004), (.008, .018, .011), R(0, 22, 8)), .006)
    d = smin(d, ear, .010)
    return smin(d, cone(p, c + A(0, -.09, -.020), A(0, 1.22, -.026), .046, .052), .030)
def f_scalp(p):
    c = HEAD; d = ell(p, c + A(0, .040, -.022), (.1085, .116, .118))
    d = smin(d, ell(p, c + A(0, -.030, -.055), (.084, .070, .066)), .04)
    y, z = p[:, 1] - c[1], p[:, 2] - c[2]
    d += .0050 * np.cos(46 * np.arctan2(p[:, 0], z + .02) + 9 * noise(p, 9))        # strands
    d = smax(d, (z - .040) - .55 * (y - .062), .014)                                 # hairline
    return smax(d, -(y + .078) + .35 * np.clip(z + .03, 0, 1), .014)
def f_wrap(p):
    vary = lambda a, b: (lambda th: 1 + .16 * np.cos(2 * th + a) + .10 * np.cos(5 * th + b))
    d = ring(p, (0, 1.268, -.012), .098, .092, .0275, R(9, 0, -5), 1.25, vary(.4, 1))
    d = smin(d, ring(p, (.002, 1.302, .000), .089, .092, .0250, R(-6, 0, 7), 1.30, vary(2, .2)), .010)
    d = smin(d, ring(p, (-.002, 1.334, -.010), .080, .083, .0205, R(12, 0, -6), 1.35, vary(3.6, 2)), .009)
    d = smin(d, ring(p, (.004, 1.246, .020), .088, .086, .0220, R(22, 0, 9), 1.15, vary(5, 3)), .009)
    a = p - A(0, 1.29, -.01); th = np.arctan2(a[:, 0], a[:, 2])
    u = (2 * th + 205 * a[:, 1] + 1.5 * np.sin(2 * th + 1) + .9 * np.sin(5 * th)) / (2 * np.pi)
    d -= .0078 * np.abs((u % 1) * 2 - 1) ** 1.25 - .0025
    knot = ell(p, (.052, 1.292, -.102), (.036, .031, .027), R(0, 25, 28))
    knot -= .0045 * (.5 + .5 * np.cos(150 * (p[:, 0] + p[:, 1] * .8)))
    return smin(d, knot, .010)
BAG = (A(.178, .800, -.062), R(6, 68, 0) )
def f_bag(p):
    c, r = BAG
    d = box(p, c, (.078, .066, .031), .020, r)
    return smin(d, box(p, c + r @ A(0, -.030, .003), (.070, .040, .034), .022, r), .012)
def f_flap(p):
    c, r = BAG; q = loc(p, c, r)
    d = box(p, c + r @ A(0, .022, .006), (.0815, .050, .0335), .016, r)
    cut = q[:, 1] - (-.030 + .032 * (np.abs(q[:, 0]) / .08) ** 2.4)
    d = smax(d, -cut, .006)
    return np.minimum(d, ring(p, c + r @ A(0, .068, .0), .024, .008, .0055, r, 1.2))
def f_buckle(p):
    c, r = BAG; d = box(p, c + r @ A(0, -.020, .040), (.013, .016, .005), .004, r)
    return np.minimum(smax(d, -box(p, c + r @ A(0, -.020, .044), (.007, .009, .006), .002, r), .002), box(p, c + r @ A(0, -.034, .038), (.005, .012, .0035), .002, r))
ROLL = (A(0, .985, -.150), R(0, 0, 4))
def f_roll(p):
    q = loc(p, *ROLL); x = q[:, 0]; r = np.hypot(q[:, 1], q[:, 2]); th = np.arctan2(q[:, 2], q[:, 1])
    rad = .041 + .0022 * np.cos(9 * x / .03 + th) - .005 * np.exp(-((np.abs(x) - .070) / .010) ** 2) + .0025 * np.cos(2 * th + 1)
    spiral = .0040 * (.5 + .5 * np.cos(2 * np.pi * (r / .0125) + th)) * (np.abs(x) > .128)
    return smax(r - rad, np.abs(x) - .148 + spiral, .010)
def f_rollstrap(p):
    q = loc(p, *ROLL); q = np.stack([np.abs(q[:, 0]) - .070, q[:, 1], q[:, 2]], 1); r = np.hypot(q[:, 1], q[:, 2])
    return smax(np.abs(r - .0405) - .0042, np.abs(q[:, 0]) - .0095, .003)
def f_rollbuckle(p):
    q = loc(p, *ROLL); q = np.stack([np.abs(q[:, 0]) - .070, q[:, 1], q[:, 2]], 1); return box(q, (0, .020, -.040), (.0125, .010, .0055), .003, R(-28, 0, 0))

# ------------------------------------------------------------------ meshing
def evalsdf(f, p, chunk=400000): return np.concatenate([f(p[i:i + chunk]) for i in range(0, len(p), chunk)])
def grad(f, p, e=.0009):
    g = np.stack([evalsdf(f, p + e * np.eye(3)[i]) - evalsdf(f, p - e * np.eye(3)[i]) for i in range(3)], 1)
    return g / np.maximum(ln(g), 1e-9)[:, None]
def polygonise(f, lo, hi, h):
    lo, hi = np.asarray(lo, float), np.asarray(hi, float); n = np.ceil((hi - lo) / h).astype(int) + 1
    g = np.stack(np.meshgrid(*[lo[i] + h * np.arange(n[i]) for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
    val = np.clip(evalsdf(f, g), -3 * h, 3 * h).reshape(n)
    grid = vdb.FloatGrid(3 * h); grid.copyFromArray(val); grid.gridClass = vdb.GridClass.LEVEL_SET
    pts, tris, quads = grid.convertToPolygons(isovalue=0.0, adaptivity=0.0)
    pts = lo + np.asarray(pts, float) * h; quads = np.asarray(quads, int).reshape(-1, 4); tris = np.asarray(tris, int).reshape(-1, 3)
    F = np.concatenate([tris, quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]]) if len(quads) else tris
    for _ in range(3): pts -= grad(f, pts) * np.clip(evalsdf(f, pts), -h, h)[:, None]
    nf = np.cross(pts[F[:, 1]] - pts[F[:, 0]], pts[F[:, 2]] - pts[F[:, 0]])
    if (np.einsum('ij,ij->i', nf, grad(f, pts[F].mean(1))) > 0).mean() < .5: F = F[:, ::-1]
    return pts, F
def thin(V, F, target):
    me = bpy.data.meshes.new('t'); me.from_pydata(V.tolist(), [], F.tolist()); me.validate()
    ob = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(ob)
    w = ob.modifiers.new('w', 'WELD'); w.merge_threshold = 1e-5
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, target / len(F)); m.use_collapse_triangulate = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = ev.to_mesh(); q.calc_loop_triangles()
    V2 = np.array([v.co[:] for v in q.vertices]); F2 = np.array([t.vertices[:] for t in q.loop_triangles])
    ev.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    return V2, F2
def vertex_normals(V, F):
    n = np.zeros_like(V); f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for i in range(3): np.add.at(n, F[:, i], f)
    return n / np.maximum(ln(n), 1e-12)[:, None]

def fingerprint(f, seen=None):
    seen = set() if seen is None else seen; h = hashlib.sha1()
    def code(c):
        h.update(c.co_code)
        for k in c.co_consts: code(k) if isinstance(k, types.CodeType) else h.update(repr(k).encode())
        for n in c.co_names:
            g = globals().get(n)
            if n in seen or g is None: continue
            seen.add(n)
            if isinstance(g, types.FunctionType): h.update(fingerprint(g, seen).encode())
            elif isinstance(g, (np.ndarray, tuple, list, float, int)): h.update(repr(g).encode())
    code(f.__code__)
    for cell in f.__closure__ or (): h.update(repr(cell.cell_contents).encode())
    return h.hexdigest()
CACHE = ARGS[ARGS.index('--cache') + 1] if '--cache' in ARGS else None
PARTS = []
CLOTH, SKIN, FUR, LEATHER, METAL, SILK, EYE = range(7)
def add(name, V, F, colour, weights, kind=CLOTH, normals=None):
    N = vertex_normals(V, F) if normals is None else normals
    C = colour(V, N) if callable(colour) else np.tile(rgb(colour), (len(V), 1))
    W = weights(V, N) if callable(weights) else {weights: np.ones(len(V))}
    PARTS.append(dict(name=name, V=V, F=F, N=N, C=C, W=W, K=kind))
def sculpt(name, f, lo, hi, h, target, colour, weights, kind=CLOTH):
    key = CACHE and os.path.join(CACHE, name + hashlib.sha1((fingerprint(f) + repr((lo, hi, h, target))).encode()).hexdigest()[:12] + '.npz')
    if key and os.path.exists(key): z = np.load(key); V, F, N = z['V'], z['F'], z['N']
    else:
        t0 = time.time(); V, F = polygonise(f, lo, hi, h); V, F = thin(V, F, target)
        for _ in range(2): V = V - grad(f, V) * np.clip(evalsdf(f, V), -h, h)[:, None]
        N = grad(f, V, .0016); print('%-10s %5d tris %.1fs' % (name, len(F), time.time() - t0))
        if key: np.savez(key, V=V, F=F, N=N)
    add(name, V, F, colour, weights, kind, N)
def grid_mesh(P, closed=False):
    """P[i, j] points; j wraps when closed"""
    n, m = P.shape[:2]; F = []
    for i in range(n - 1):
        for j in range(m if closed else m - 1):
            a, b, c, d = i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j
            F += [(a, b, c), (a, c, d)]
    return P.reshape(-1, 3), np.array(F)

# ------------------------------------------------------------------ colour (sRGB) and skin weights
def rgb(h): return A((h >> 16) & 255, (h >> 8) & 255, h & 255) / 255
def mix(a, b, t): t = np.clip(t, 0, 1)[:, None]; return rgb(a) * (1 - t) + rgb(b) * t if isinstance(a, int) else a * (1 - t) + (rgb(b) if isinstance(b, int) else b) * t
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
DENIM, DENIM2, WORN, CREAM, SAND, CORAL, SAFF, LEATH, OX, INK, SKINC, HAIRC = 0x29476e, 0x1c3353, 0x7c9fc6, 0xf3e6cd, 0xc4ab86, 0xcf5b3f, 0xf7b02e, 0x8a5232, 0x6a3524, 0x1c2433, 0xf2c4a0, 0x3a2620

def joint(p, a, c, axis, w):
    """0 before the joint plane, 1 after it, blended over 2w"""
    return sst(-w, w, (p - np.asarray(c)) @ unit(axis))
def w_leg(p, _=None):
    W = {}; q = sym(p); hip = 1 - sst(.752, .852, p[:, 1] + .22 * (.09 - np.minimum(q[:, 0], .09)))
    knee = joint(q, HIP, KNEE, ANKLE - HIP, .045); foot = 1 - sst(.075, .135, p[:, 1])
    L = sst(-.018, .018, p[:, 0]); W['hips'] = 1 - hip
    for k, s in (('L', L), ('R', 1 - L)):
        W['leg' + k] = hip * s * (1 - knee); W['shin' + k] = hip * s * knee * (1 - foot); W['foot' + k] = hip * s * knee * foot
    return W
def w_foot(p, _=None):
    W = {}; L = (p[:, 0] > 0).astype(float); f = 1 - sst(.095, .160, p[:, 1])
    for k, s in (('L', L), ('R', 1 - L)): W['foot' + k] = s * f; W['shin' + k] = s * (1 - f)
    return W
def w_torso(p):
    a, b, c = sst(.90, .985, p[:, 1]), sst(1.0, 1.11, p[:, 1]), sst(1.268, 1.335, p[:, 1])
    return {'hips': 1 - a, 'spine': a * (1 - b), 'chest': b * (1 - c), 'neck': c}
def w_coat(p, _=None):
    q = sym(p); axis = unit(ELB - SHO); W = w_torso(p)
    out = joint(q, None, SHO + axis * .012, axis * A(1, .55, 1), .050)             # leaves the shoulder
    sleeve = np.minimum(cone(q, SHO, ELB, .056, .049), cone(q, ELB, WRI, .049, .045))
    ribs = np.minimum(ell(p, (0, 1.105, -.008), (.146, .165, .110)), ell(p, (0, 1.0, 0), (.128, .12, .098)))
    out = np.where(q[:, 0] < .085, 0, out * sst(-.020, .030, ribs - sleeve))
    clav = sst(.055, .145, q[:, 0]) * sst(1.10, 1.20, p[:, 1]) * .85
    elb = joint(q, None, ELB, unit(WRI - SHO), .040); hand = joint(q, None, WRI, ARM, .012) * 0
    for n in list(W): W[n] = W[n] * (1 - out) * (1 - np.where(n == 'chest', clav, 0))
    L = (p[:, 0] > 0).astype(float); chest = w_torso(p)['chest']
    for k, s in (('L', L), ('R', 1 - L)):
        W['clav' + k] = s * (1 - out) * chest * clav; W['arm' + k] = s * out * (1 - elb); W['fore' + k] = s * out * elb
    return W
def w_hand(p, _=None):
    q = sym(p); s = (q - WRI) @ ARM; L = (p[:, 0] > 0).astype(float); h, f = sst(-.022, .010, s), sst(.074, .108, s)
    N = unit(A(-.62, -.72, -.02)); S = unit(np.cross(ARM, N)); S = -S if S[2] < 0 else S
    f = f * (1 - sst(.040, .050, (q - WRI) @ S))                                    # the thumb stays with the palm
    W = {}
    for k, m in (('L', L), ('R', 1 - L)): W['fore' + k] = m * (1 - h); W['hand' + k] = m * h * (1 - f); W['fing' + k] = m * h * f
    return W
def w_neck(p, _=None):
    a = sst(1.275, 1.352, p[:, 1]); c = sst(1.235, 1.285, p[:, 1])
    return {'chest': 1 - c, 'neck': c * (1 - a), 'head': c * a}
def w_wrap(p, _=None):
    a = sst(1.262, 1.350, p[:, 1]); return {'chest': 1 - a, 'neck': a * .75, 'head': a * .25}

def paint(base, light=None, dark=None, f=11, amt=.5):
    def c(V, N):
        n = noise(V, f, 1) * .5 + noise(V, f * 2.7, 2) * .3
        out = np.tile(rgb(base), (len(V), 1))
        if light: out = mix(out, light, amt * sst(.1, .75, n))
        if dark: out = mix(out, dark, amt * sst(.1, .75, -n))
        return out
    return c
def c_coat(V, N):
    c = paint(DENIM, 0x41689a, DENIM2, 10, .6)(V, N); q = sym(V)
    yoke = sst(-.004, .004, V[:, 1] - (1.158 + .016 * np.cos(np.arctan2(V[:, 0], V[:, 2]) * 2))) * (q[:, 0] < .15)
    c = mix(c, DENIM2, .55 * yoke)
    elbow = np.exp(-(ln(q - (ELB + A(.02, .02, -.045))) / .045) ** 2)
    return mix(c, WORN, .55 * elbow)
def c_head(V, N):
    p = V - HEAD; q = np.abs(p[:, 0]); c = np.tile(rgb(SKINC), (len(V), 1))
    c = mix(c, 0xe89a7a, .50 * np.exp(-((q - .050) ** 2 + (p[:, 1] + .036) ** 2 + (p[:, 2] - .075) ** 2) / .026 ** 2))   # cheeks
    c = mix(c, 0xe39878, .50 * np.exp(-(ln(p - A(0, -.032, .128)) / .020) ** 2))
    jaw = sst(-.040, -.085, p[:, 1]) * sst(-.030, .035, p[:, 2]); lip = np.exp(-(((p[:, 1] + .072) / .012) ** 2 + (q / .026) ** 2))
    c = mix(c, 0xa98472, np.clip(.46 * jaw, 0, .46) * (1 - lip)); tash = np.exp(-(((p[:, 1] + .056) / .0075) ** 2 + (q / .030) ** 4)) * (p[:, 2] > .06)
    c = mix(c, 0x7d5a4b, .50 * tash); c = mix(c, 0xc4705c, .65 * lip * (p[:, 2] > .08))
    return mix(c, 0xcf9474, .6 * sst(-.105, -.135, p[:, 1]))

sculpt('trousers', f_trousers, (-.20, .225, -.15), (.20, .955, .13), .0052, 900, paint(SAND, 0xd9c3a0, 0xa58a66, 9, .6), w_leg)
sculpt('boots', f_boot, (-.20, .0, -.10), (.20, .345, .19), .0044, 700, paint(LEATH, 0xa66a41, OX, 13, .7), w_foot, LEATHER)
sculpt('soles', f_sole, (-.21, -.005, -.10), (.21, .035, .19), .0040, 200, 0x33231f, w_foot, LEATHER)
sculpt('cuffs', f_cuff, (-.21, .22, -.12), (.21, .325, .08), .0040, 300, paint(0xb98558, 0xd3a273, LEATH, 16, .6), 0 or w_foot, LEATHER)
sculpt('bootstraps', f_bootstrap, (-.19, .125, -.10), (.19, .18, .06), .0036, 200, 0x4a2a1f, w_foot, LEATHER)
sculpt('bootbuckle', f_bootbuckle, (-.18, .13, -.04), (.18, .18, .015), .0036, 60, 0xecbd55, w_foot, METAL)
sculpt('coat', f_coat, (-.53, .92, -.16), (.53, 1.335, .15), .0050, 2000, c_coat, w_coat)
sculpt('shirt', f_shirt, (-.10, .94, .0), (.10, 1.30, .14), .0056, 170, CREAM, lambda V, N: w_torso(V))
sculpt('sleeves', f_sleeve, (-.53, .85, -.075), (.53, 1.0, .06), .0038, 260, paint(CORAL, 0xe27a55, 0xa9402e, 18, .5), lambda V, N: {'foreL': (V[:, 0] > 0) * 1., 'foreR': (V[:, 0] < 0) * 1.})
sculpt('belt', f_belt, (-.15, .90, -.13), (.15, .975, .125), .0038, 300, 0x4f2d20, 'hips', LEATHER)
sculpt('beltbuckle', f_beltbuckle, (-.035, .905, .09), (.035, .97, .125), .0026, 180, 0xecbd55, 'hips', METAL)
sculpt('pouch', f_pouch, (-.19, .845, 0), (-.08, .945, .115), .0036, 180, paint(0x9c6038, 0xba7a48, 0x6f3f26, 20, .6), 'hips', LEATHER)
sculpt('hands', f_hand, (-.62, .74, -.09), (.62, .96, .09), .0030, 980, lambda V, N: mix(np.tile(rgb(SKINC), (len(V), 1)), 0xdf9d7c, .5 * sst(.11, .15, (sym(V) - WRI) @ ARM)), w_hand, SKIN)
sculpt('gloves', f_glove, (-.59, .80, -.075), (.59, .96, .085), .0032, 420, paint(0x5b3527, 0x774735, 0x3f231a, 22, .6), w_hand, LEATHER)
sculpt('head', f_head, (-.125, 1.20, -.14), (.125, 1.61, .145), .0032, 1500, c_head, w_neck, SKIN)
sculpt('scalp', f_scalp, (-.125, 1.37, -.155), (.125, 1.64, .11), .0040, 260, paint(HAIRC, 0x46302a, 0x2c1d19, 14, .7), 'head', FUR)
sculpt('wrap', f_wrap, (-.15, 1.20, -.15), (.15, 1.385, .135), .0034, 1300, paint(SAFF, 0xffc95e, 0xe08a1c, 14, .6), w_wrap, SILK)
sculpt('bag', f_bag, (.10, .70, -.16), (.25, .885, .04), .0040, 200, paint(0xa56a3f, 0xc2854f, 0x7a4729, 15, .7), 'bag', LEATHER)
sculpt('flap', f_flap, (.10, .73, -.16), (.26, .90, .04), .0038, 280, paint(0x8a5231, 0xab6c42, 0x66391f, 15, .7), 'bag', LEATHER)
sculpt('buckle', f_buckle, (.17, .73, -.10), (.25, .83, -.01), .0024, 160, 0xecbd55, 'bag', METAL)
def rolled():
    xs = [-.148, -.144, -.119, -.119, -.093, -.093, -.080, -.070, -.060, -.020, -.020, .020, .020, .060, .070, .080, .093, .093, .119, .119, .144, .148]; band = 0; G, C = [], []
    for i, x in enumerate(xs):
        th = np.arange(18) * 2 * math.pi / 18; r = .041 + .0016 * np.cos(9 * x / .03 + th) + .0028 * np.cos(2 * th + 1) - .006 * (abs(abs(x) - .070) < .012) - (.007 if i in (0, len(xs) - 1) else 0)
        G.append(np.stack([np.full(18, x), np.cos(th) * r, np.sin(th) * r], 1)); on = abs(abs(x) - .106) < .0131 and (i in (3, 4, 17, 18)) or i in (10, 11); C.append(on)
    V, F = grid_mesh(np.array(G), True); n = len(V); ends = []
    for side, first in ((-1, 0), (1, n - 18)):                                       # wound cloth seen on the ends
        for k, rr in enumerate((.030, .030, .021, .021, .012, .012, 0.0)): ends.append((side, k, rr))
    c, r = ROLL; V = V @ r.T + c; N = vertex_normals(V, F)
    if np.einsum('ij,ij->i', N, V - (c + (loc(V, c, r) * A(1, 0, 0)) @ r.T)).mean() < 0: F = F[:, ::-1]; N = -N
    on = np.repeat(np.array(C, float), 18)
    add('roll', V, F, lambda V, N: mix(paint(SAFF, 0xffc95e, 0xe08a1c, 14, .5)(V, N), CREAM, on), 'roll', SILK, N)
    for side in (-1, 1):
        th = np.arange(19) * 2 * math.pi / 18; P = np.array([np.stack([np.full(19, side * (.148 - .004 * (k % 2))), np.cos(th) * (rr * (1 - .33 * th / 6.283)), np.sin(th) * (rr * (1 - .33 * th / 6.283))], 1) for k, rr in enumerate((.0345, .026, .0175, .009, .001))])
        V, F = grid_mesh(P); V = V @ r.T + c; nf = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        if (nf @ (r @ A(side, 0, 0))).mean() < 0: F = F[:, ::-1]
        add('rollend', V, F, lambda V, N: mix(np.tile(rgb(SAFF), (len(V), 1)), 0xb9671a, .75 * (np.arange(len(V)) // 19 % 2)), 'roll', SILK)
rolled()
sculpt('rollstrap', f_rollstrap, (-.11, .925, -.205), (.11, 1.045, -.095), .0034, 220, 0x4f2d20, 'roll', LEATHER)
sculpt('rollbuckle', f_rollbuckle, (-.09, .985, -.21), (.09, 1.03, -.17), .0032, 60, 0xecbd55, 'roll', METAL)

# ------------------------------------------------------------------ coat skirt: two panels with a coral lining
def w_skirt(V, N, s, TH, T):
    k = 'L' if s > 0 else 'R'; W = {'hips': 1 - sst(.02, .42, T) * .96}; free = 1 - W['hips']
    lobes = np.stack([np.exp(-((TH - th) / .56) ** 2) for _, th in SKIRT], 1); lobes /= lobes.sum(1, keepdims=True)
    low = sst(.38, .80, T)
    for i, (n, _) in enumerate(SKIRT): W['sk%s0%s' % (n, k)] = free * lobes[:, i] * (1 - low); W['sk%s1%s' % (n, k)] = free * lobes[:, i] * low
    return W
for s in (1, -1):
    m = 20; T = np.array([0, .10, .22, .35, .48, .61, .73, .84, .84, .945, .945, 1.0]); n = len(T); layers = []
    for off in (0, .0085):
        P = np.zeros((n, m, 3)); TT = np.zeros((n, m)); AA = np.zeros((n, m))
        for i, t in enumerate(T):
            a0, a1 = .02 + .30 * t ** 1.3, math.pi - .012 - .12 * t ** 1.5
            for j in range(m):
                th = a0 + (a1 - a0) * j / (m - 1); c = skirt_point(th * s, t); e = .004
                du = skirt_point(th * s + e, t) - c; dv = skirt_point(th * s, min(1, t + e)) - skirt_point(th * s, min(1, t + e) - e)
                nn = unit(np.cross(dv, du)); P[i, j] = c - nn * off + A(0, -.004 * math.cos(5 * th) * t, 0); TT[i, j] = t; AA[i, j] = th
        layers.append((P, TT, AA))
    (Po, TT, AA), (Pi, _, _) = layers
    V1, F1 = grid_mesh(Po); V2, F2 = grid_mesh(Pi); F2 = F2[:, ::-1] + len(V1)
    ids = np.arange(n * m).reshape(n, m); rim = list(ids[:, 0]) + list(ids[-1, 1:]) + list(ids[::-1, -1][1:])
    E = []
    for a, b in zip(rim, rim[1:]): E += [(a, b, b + n * m), (a, b + n * m, a + n * m)]
    F = np.concatenate([F1, F2, np.array(E)]); V = np.concatenate([V1, V2])
    nf = np.cross(V[F1[:, 1]] - V[F1[:, 0]], V[F1[:, 2]] - V[F1[:, 0]]); outward = V[F1].mean(1) * A(1, 0, 1)
    if np.einsum('ij,ij->i', nf, outward).mean() < 0: F = F[:, ::-1]
    N = np.concatenate([vertex_normals(V1, F1 if np.einsum('ij,ij->i', nf, outward).mean() > 0 else F1[:, ::-1])] * 2); N[len(V1):] *= -1
    t2, a2 = np.tile(TT.ravel(), 2), np.tile(AA.ravel(), 2)
    def c_skirt(V, N, t2=t2):
        inside = np.arange(len(V)) >= n * m; c = paint(DENIM, 0x41689a, DENIM2, 10, .6)(V, N)
        c[inside] = mix(np.tile(rgb(CORAL), (inside.sum(), 1)), 0x9c3a2c, .6 * (1 - t2[inside]))
        return c
    row = F.min(1) % (n * m) // m; band = (F.max(1) < n * m) & (row == 8); base, add_ = F[~band], []
    def pick(ids_): return V[ids_], N[ids_], t2[ids_], a2[ids_]
    add('skirt' + 'LR'[s < 0], V, base, c_skirt, lambda V, N: w_skirt(V, N, s, a2, t2), CLOTH, N)
    tri = F[band]                                                                      # a woven zigzag, two colours a stitch
    for k in range(2):
        f = tri[k::2].reshape(-1); Vb, Nb, tb, ab = pick(f); add('trim', Vb + Nb * .0012, np.arange(len(f)).reshape(-1, 3), (CREAM, CORAL)[k], lambda V, N, tb=tb, ab=ab: w_skirt(V, N, s, ab, tb), SILK, Nb)

def piping(name, start, dirs_, radius, colour, weights, f=None, lift=.0012, closed=False):
    P = []
    for o, d in zip(start, dirs_):
        a, b = 0., .4
        for _ in range(24):
            m_ = (a + b) / 2
            if f_coat(np.array([o + d * m_]))[0] < 0: a = m_
            else: b = m_
        P.append(o + d * (b + lift))
    P = np.array(P); Tn = np.gradient(P, axis=0); Tn /= ln(Tn)[:, None]; B = np.cross(Tn, dirs_); B /= ln(B)[:, None]; U = np.cross(B, Tn)
    G = np.stack([P + (B * math.cos(a) + U * math.sin(a)) * radius for a in np.arange(4) * math.pi / 2], 1); V, F = grid_mesh(G, True); c = np.repeat(P, 4, 0)
    if np.einsum('ij,ij->i', np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), V[F].mean(1) - c[F].mean(1)).mean() < 0: F = F[:, ::-1]
    add(name, V, F, colour, weights, SILK)
for side in (1, -1):
    az = np.linspace(1.98, math.pi, 13) * side; pipe_y = 1.158 + .016 * np.cos(az * 2)
    piping('piping', [A(0, y, -.01) for y in pipe_y], [A(math.sin(a), 0, math.cos(a)) for a in az], .0030, 0xa9c3de, w_coat)
# ------------------------------------------------------------------ strap across the chest, sketchbook, pencils
def ribbon(name, P, Nn, width, thick, colour, weights, kind=LEATHER, closed=True):
    m = len(P); Tn = np.roll(P, -1, 0) - np.roll(P, 1, 0); Tn /= ln(Tn)[:, None]; B = np.cross(Tn, Nn); B /= ln(B)[:, None]; Nn = np.cross(B, Tn)
    sec = [(-1, 0), (-1, 1), (1, 1), (1, 0)]
    G = np.stack([P + B * (a * width / 2) + Nn * (b * thick) for a, b in sec], 0)
    V, F = grid_mesh(np.concatenate([G, G[:1]]), closed); nf = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    ctr = np.tile(P + Nn * thick / 2, (5, 1));
    if np.einsum('ij,ij->i', nf, V[F].mean(1) - ctr[F].mean(1)).mean() < 0: F = F[:, ::-1]
    V, F = V[F].reshape(-1, 3), np.arange(len(F) * 3).reshape(-1, 3)               # hard edges
    add(name, V, F, colour, weights, kind)
c0, u, z = A(.028, 1.072, -.004), unit(A(.265, -.385, 0)), A(0, 0, 1); NS = 40; ph = np.linspace(0, 2 * np.pi, NS, endpoint=False)
D = np.cos(ph)[:, None] * u + np.sin(ph)[:, None] * z; lo_, hi_ = np.zeros(NS), np.full(NS, .40)
body = lambda p: np.minimum(np.minimum(f_coat(p), f_belt(p)), ell(p, (0, .90, 0), (.142, .10, .118)))
for _ in range(26):
    mid = (lo_ + hi_) / 2; inside = body(c0 + D * mid[:, None]) < 0; lo_ = np.where(inside, mid, lo_); hi_ = np.where(inside, hi_, mid)
rad = hi_.copy()
for _ in range(9): rad = np.maximum(hi_, (np.roll(rad, 1) + np.roll(rad, -1)) / 2 * .5 + rad * .5)
P = c0 + D * (rad + .0015)[:, None]
def w_strap(V, N=None):
    W = w_coat(V)
    for k in 'LR': W['clav' + k] = W['clav' + k] + W.pop('arm' + k) + W.pop('fore' + k)
    return W
ribbon('strap', P, D, .030, .0065, paint(0x57321f, 0x774832, 0x3d2215, 26, .6), w_strap)
def slab(name, c, r, h, colour, weights, kind=CLOTH, rad=.004, h_=.0036, target=80):
    e = np.abs(r) @ np.asarray(h, float) + .012
    sculpt(name, lambda p: box(p, c, h, rad, r), c - e, c + e, h_, target, colour, weights, kind)
c, r = BAG
slab('book', c + r @ A(-.018, .058, -.006), r @ R(0, 0, 9), (.036, .052, .011), lambda V, N: mix(np.tile(rgb(0x1d7a78), (len(V), 1)), CREAM, (np.abs(loc(V, c + r @ A(-.018, .058, -.006), r @ R(0, 0, 9))[:, 2]) < .0068) * (loc(V, c + r @ A(-.018, .058, -.006), r @ R(0, 0, 9))[:, 1] > .047) * 1.), 'bag')
def rod(name, a, b, ra, rb, colour, weights, kind=CLOTH, sides=7, rings=2):
    a, b = np.asarray(a, float), np.asarray(b, float); d = unit(b - a); x = unit(np.cross(d, A(.3, .2, .9))); y = np.cross(d, x)
    P = np.array([[a + (b - a) * i / (rings - 1) + (ra + (rb - ra) * i / (rings - 1)) * (math.cos(k * 2 * math.pi / sides) * x + math.sin(k * 2 * math.pi / sides) * y) for k in range(sides)] for i in range(rings)])
    V, F = grid_mesh(P, True); n = len(V); V = np.concatenate([V, [a, b]]); F = np.concatenate([F, [(n, (k + 1) % sides, k) for k in range(sides)], [(n + 1, n - sides + k, n - sides + (k + 1) % sides) for k in range(sides)]])
    if np.einsum('ij,ij->i', np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), V[F].mean(1) - (a + b) / 2).mean() < 0: F = F[:, ::-1]
    V, F = V[F].reshape(-1, 3), np.arange(len(F) * 3).reshape(-1, 3); add(name, V, F, colour, weights, kind)
for i, (x, col, h) in enumerate(((.036, 0xf6a81c, .125), (.050, 0xcf4a2c, .112))):
    a, b = c + r @ A(x, .02, -.004), c + r @ A(x + .012 + .008 * i, h, -.012); t = unit(b - a)
    rod('pencil%d' % i, a, b, .0052, .0052, col, 'bag'); rod('tip%d' % i, b, b + t * .016, .0052, .0006, 0xe8c9a0, 'bag')

# ------------------------------------------------------------------ hair: long locks that follow the skull, each tied to one bone
D2R = math.pi / 180
def skull(az, el, o=0.0):
    """a point on the scalp. az from the brow towards the left ear, el from the ear line up"""
    c = HEAD + A(0, .040, -.022); r = A(.107, .111, .117) + o
    if el >= 0: return c + A(math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el)) * r
    k = math.cos(el * .78); return c + A(math.sin(az) * k * r[0], math.sin(el) * .150, math.cos(az) * k * r[2])
def lock(az0, el0, az1, el1, width, lift=.014, flick=.010, curl=0.0, tone=0.0, rings=8, rise=.007, thick=.40):
    away = abs((az1 + 180) % 360 - 180); left = ((az1 + 180) % 360 - 180) > 0
    bone = 'hN' if el1 < -40 and away > 120 else 'hT' if el1 > 22 and away > 40 else 'hF' if away < 24 else ('hFL' if left else 'hFR') if away < 68 else ('hSL' if left else 'hSR') if away < 114 else ('hBL' if left else 'hBR') if away < 154 else 'hB'
    T = np.linspace(0, 1, rings); fine = np.linspace(0, 1, 25); az0, el0, az1, el1, curl = [x * D2R for x in (az0, el0, az1, el1, curl)]
    path = np.array([skull(az0 + (az1 - az0) * t ** 1.15 + curl * math.sin(math.pi * t), el0 + (el1 - el0) * t, .001 + rise * math.sin(math.pi * min(1, t * 1.1)) + lift * t ** 2 + flick * max(0, t - .62) * 2.6) for t in fine])
    c = HEAD + A(0, .035, -.02); V, sides = [], 6
    for t in T:
        b = np.array([np.interp(t, fine, path[:, i]) for i in range(3)]); g = unit(np.array([np.interp(min(1, t + .05), fine, path[:, i]) - np.interp(max(0, t - .05), fine, path[:, i]) for i in range(3)]))
        o = unit(b - c); o = unit(o - g * (o @ g)); side = np.cross(g, o)
        w = width * (.50 + .62 * math.sin(math.pi * min(1, t * 1.05 + .10))) * max(0, 1 - t ** 3.0) ** .85 + 2e-4
        V.append([b + side * math.cos(x) * w * .5 + o * math.sin(x) * w * .5 * (thick if math.sin(x) > 0 else .16) for x in (0, 60 * D2R, 104 * D2R, 180 * D2R, 230 * D2R, 310 * D2R)])
    V, F = grid_mesh(np.array(V), True); mid = np.repeat(V.reshape(rings, sides, 3).mean(1), sides, 0)
    if np.einsum('ij,ij->i', np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), V[F].mean(1) - mid[F].mean(1)).mean() < 0: F = F[:, ::-1]
    tt = np.repeat(T, sides); up = np.tile(np.array([0, .8, 1, 0, -1, -1.]), rings); crest = np.tile(np.array([0, .2, 1, 0, 0, 0.]), rings)
    def col(V, N): return mix(mix(np.tile(rgb(HAIRC), (len(V), 1)), 0x80573f, np.clip(.10 + .50 * crest * sst(.05, .5, tt) + .18 * tt + tone, 0, 1)), 0x1d1210, .45 * (up < 0) + .34 * (1 - sst(0, .32, tt)))
    add('lock', V, F, col, lambda V, N: {'head': 1 - tt ** .8, bone: tt ** .8}, FUR)
j = lambda a: float(rng.uniform(-a, a))
for az in range(108, 258, 15): lock(az + j(5), 10, az + (az - 180) * .10 + j(9), -72 + 16 * abs((az - 180) / 72) ** 1.5 + j(9), .050 + j(.010), .012, .030 + j(.012), j(16), j(.07), rise=.004)                    # nape
for az in range(100, 266, 17): lock(az + j(5), 46, az + j(12), -34 + j(13), .056 + j(.012), .018 + j(.006), .026 + j(.012), j(18), j(.09))                                                                        # middle
for s_ in (1, -1):                                                                                                                                                                                                # over the ears
    lock(s_ * 70, 42, s_ * 82, -24, .040, .010, .030, s_ * 8, .05); lock(s_ * 84, 46, s_ * 100, -40, .046, .014, .044, s_ * -8, .02); lock(s_ * 97, 42, s_ * 116, -54, .048, .014, .040, 0, .07); lock(s_ * 88, 30, s_ * 92, -56, .034, .010, .030, s_ * 10, .1)
for az in range(48, 334, 22): lock(az * .35 + 168 * .65 + j(8), 97, az + j(12), 16 + j(16), .060 + j(.012), .024 + j(.008), .022 + j(.010), j(20), j(.10), rise=.015)                                                             # from the whorl outwards
for az in range(70, 310, 48): lock(150 + j(20), 99, az + j(14), 44 + j(9), .040 + j(.008), .036 + j(.010), .030, j(26), .06 + j(.08), rise=.018, thick=.5)                                                        # tousled on top
for az0, el0, az1, el1, w, lift, curl in ((-96, 72, -68, 0, .046, .012, -8), (-62, 77, -46, 10, .050, .018, -12), (-30, 80, -24, 15, .046, .022, -8), (-2, 80, -4, 8, .040, .020, 6), (14, 79, 16, 17, .050, .024, 12), (38, 77, 37, 6, .052, .022, 16), (66, 74, 56, 3, .050, .017, 14), (94, 70, 74, -8, .044, .012, 8)):
    lock(az0, el0, az1, el1, w, lift, .006, curl, j(.08), rise=.019)                                                                                                                                              # fringe

# ------------------------------------------------------------------ face, placed on the finished mesh
def bvh(names):
    V, F, o = [], [], 0
    for q in PARTS:
        if q['name'] in names: V.append(q['V']); F.append(q['F'] + o); o += len(q['V'])
    return BVHTree.FromPolygons([Vector(v) for v in np.concatenate(V)], np.concatenate(F).tolist())
FACE = bvh(['head'])
def on_face(x, y):
    h = FACE.ray_cast(Vector(HEAD + A(x, y, .4)), Vector((0, 0, -1))); return np.array(h[0]) if h[0] is not None else HEAD + A(x, y, .08)
def patch(name, cx, cy, rx, ry, colour, lift, kind=EYE, seg=12):
    """a small dome facing forward, flat enough to never sink into the socket"""
    z0 = max(on_face(cx + rx * a, cy + ry * b)[2] for a, b in ((0, 0), (.8, 0), (-.8, 0), (0, .8), (0, -.8))) * .55 + .45 * on_face(cx, cy)[2] + lift
    slope = (on_face(cx + rx * .7, cy)[2] - on_face(cx - rx * .7, cy)[2]) / (1.4 * rx) * .6
    pts = [(0, 0, .0010)] + [(k * math.cos(a), k * math.sin(a), h) for k, h in ((.62, .0008), (1, 0)) for a in np.arange(seg) * 2 * math.pi / seg]
    V = np.array([A(HEAD[0] + cx + rx * x, HEAD[1] + cy + ry * y, z0 + slope * rx * x + h) for x, y, h in pts]); F = [(0, 1 + k, 1 + (k + 1) % seg) for k in range(seg)]
    for k in range(seg): a, b = 1 + k, 1 + (k + 1) % seg; F += [(a, a + seg, b + seg), (a, b + seg, b)]
    add(name, V, np.array(F), colour, 'head', kind)
def stroke(name, pts, w, lift, colour, taper=.35):
    P = np.array([on_face(*q) + A(0, 0, lift) for q in pts]); n = len(P); Tn = np.gradient(P, axis=0); Tn /= ln(Tn)[:, None]; B = np.cross(A(0, 0, 1), Tn)
    ww = np.array([w * (taper + (1 - taper) * math.sin(math.pi * (.12 + .80 * i / (n - 1)))) for i in range(n)])[:, None]
    V, F = grid_mesh(np.stack([P - B * ww, P + A(0, 0, w * .5), P + B * ww], 0))
    if np.cross(V[F[0, 1]] - V[F[0, 0]], V[F[0, 2]] - V[F[0, 0]])[2] < 0: F = F[:, ::-1]
    add(name, V, F, colour, 'head', FUR)
for s in (1, -1):
    patch('white', s * .0375, .0015, .0160, .0118, 0xf5eee4, .0015)
    patch('iris', s * .0360, .0018, .0092, .0112, 0x3b241b, .0028)
    patch('pupil', s * .0360, .0018, .0048, .0062, 0x100a09, .0036)
    patch('glint', s * .0360 + .0032, .0064, .0026, .0030, 0xffffff, .0046)
    stroke('lid', [(s * x, y) for x, y in ((.0200, .0050), (.0265, .0115), (.0365, .0142), (.0465, .0115), (.0550, .0040))], .0030, .0048, 0x1a100e)
    stroke('brow', [(s * x, y) for x, y in ((.0135, .0325), (.0250, .0385), (.0390, .0405), (.0530, .0370), (.0655, .0275))], .0066, .0046, 0x241613, .45)
def hoop(name, c, r, t, rot, colour, weights, seg=22, sides=5):
    G = []
    for i in range(seg + 1):
        a = 2 * math.pi * i / seg; o = A(math.cos(a), math.sin(a), 0); G.append([c + rot @ (o * r + (o * math.cos(b) + A(0, 0, 1) * math.sin(b)) * t) for b in np.arange(sides) * 2 * math.pi / sides])
    V, F = grid_mesh(np.array(G), True); ctr = np.repeat(np.array(G).mean(1), sides, 0)
    if np.einsum('ij,ij->i', np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), V[F].mean(1) - ctr[F].mean(1)).mean() < 0: F = F[:, ::-1]
    add(name, V, F, colour, weights, METAL, (V - ctr) / np.maximum(ln(V - ctr), 1e-9)[:, None])
GL = HEAD + A(0, .0005, .1255)
for s in (1, -1):
    rot = R(4, s * 9, 0); c = GL + A(s * .0405, 0, -.003); hoop('rim', c, .0365, .0024, rot, 0xdfe4ea, 'head')
    hinge = c + rot @ A(s * .0365, .010, 0); rod('temple', hinge, HEAD + A(s * .1005, .012, -.002), .0021, .0021, 0xc3cad2, 'head', METAL, 4); rod('hinge', hinge - A(0, .005, 0), hinge + A(0, .005, 0), .0038, .0038, 0xf2f4f7, 'head', METAL, 5)
    hoop('earring', HEAD + A(s * .1055, -.047, -.004), .0100, .0019, R(0, 80, 0), 0xe6eaee, 'head', 12, 4)
rod('bridge', GL + A(.0062, .0085, .001), GL + A(-.0062, .0085, .001), .0024, .0024, 0xdfe4ea, 'head', METAL, 5)

# ------------------------------------------------------------------ stylise: a larger head, set on the scarf
HS, PIV = 1.13, A(0, 1.335, -.012)
for q in PARTS:
    if q['name'] in ('head', 'scalp', 'lock', 'white', 'iris', 'pupil', 'glint', 'lid', 'brow', 'rim', 'temple', 'hinge', 'earring', 'bridge'): q['V'] = PIV + (q['V'] - PIV) * HS
BONES = [(n, k, PIV + (p - PIV) * HS if n in HAIR else p) for n, k, p in BONES]
for q in PARTS:                                    # drop the empty quads between doubled rows
    V, F = q['V'], q['F']; q['F'] = F[ln(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])) > 1e-10]

# ------------------------------------------------------------------ occlusion, worn edges, export
off, AV, AF = 0, [], []
for q in PARTS: AV.append(q['V']); AF.append(q['F'] + off); off += len(q['V'])
AV, AF = np.concatenate(AV), np.concatenate(AF)
tree = BVHTree.FromPolygons([Vector(v) for v in AV], AF.tolist(), epsilon=0)
dirs = []
for i in range(40):
    z_ = 1 - (i + .5) / 40; a = i * 2.399963; q = math.sqrt(1 - z_ * z_); dirs.append((q * math.cos(a), q * math.sin(a), z_))
dirs = np.array(dirs)
for q in PARTS:
    V, N, F = q['V'], q['N'], q['F']; ao = np.ones(len(V))
    for i in range(len(V)):
        n = N[i]; t = unit(np.cross(n, A(1, 0, 0) if abs(n[0]) < .8 else A(0, 1, 0))); b = np.cross(n, t); o = Vector(V[i] + n * .0022); hit = 0.
        for d in dirs @ np.stack([t, b, n]):
            r_ = tree.ray_cast(o, Vector(d), .16)
            if r_[0] is not None: hit += 1 - r_[3] / .16
        ao[i] = 1 - hit / len(dirs)
    q['AO'] = np.clip(ao, 0, 1) ** 1.15
    cur = np.zeros(len(V)); cnt = np.zeros(len(V))
    for a, b in ((0, 1), (1, 2), (2, 0)):
        for s0, s1 in ((a, b), (b, a)):
            e = V[F[:, s1]] - V[F[:, s0]]; np.add.at(cur, F[:, s0], np.einsum('ij,ij->i', N[F[:, s0]], e) / np.maximum(ln(e), 1e-6)); np.add.at(cnt, F[:, s0], 1)
    cur /= np.maximum(cnt, 1); edge = np.clip(-cur * 1.9 - .16, 0, 1); dent = np.clip(cur * 2.2, 0, 1)
    if q['K'] in (CLOTH, LEATHER, SILK): q['C'] = np.clip(q['C'] * (1 + .42 * edge[:, None]) * (1 - .30 * dent[:, None]), 0, 1)

pos, nor, col, bi, bw, knd, idx, base = [], [], [], [], [], [], [], 0
for q in PARTS:
    n = len(q['V']); M = np.zeros((n, len(BONES)))
    for k, w in q['W'].items(): M[:, IDX[k]] += np.clip(np.broadcast_to(w, n), 0, None)
    top = np.argsort(-M, 1)[:, :4]; w = np.take_along_axis(M, top, 1); w /= w.sum(1, keepdims=True); wi = np.round(w * 255).astype(int); wi[:, 0] += 255 - wi.sum(1)
    pos.append(q['V']); nor.append(q['N']); col.append(np.concatenate([q['C'], q['AO'][:, None]], 1)); bi.append(top); bw.append(wi); knd.append(np.full(n, q['K'])); idx.append(q['F'] + base); base += n
pos, nor, col, bi, bw, knd, idx = [np.concatenate(a) for a in (pos, nor, col, bi, bw, knd, idx)]
print('TOTAL %d vertices, %d triangles, %d bones' % (len(pos), len(idx), len(BONES)))
S = 1.8                                           # metres that fill the int16 range
import gzip
with open(os.path.join(HERE, 'viajero-gz.bin'), 'wb') as raw, gzip.GzipFile('', 'wb', 9, raw, 0) as f:   # the page unzips it itself
    f.write(struct.pack('<4I', len(pos), len(idx), len(BONES), 1 if len(pos) > 65535 else 0))
    for i, (n, parent, p) in enumerate(BONES): f.write(struct.pack('<h3hxx', -1 if parent is None else IDX[parent], *[int(round(v / S * 32767)) for v in p])[:10].ljust(10, b'\0'))
    f.write(b'\0' * (-f.tell() % 4))
    f.write(np.round(np.clip(pos / S, -1, 1) * 32767).astype('<i2').tobytes()); f.write(b'\0' * (-f.tell() % 4))
    f.write(np.concatenate([np.round(nor * 127), knd[:, None]], 1).astype('i1').tobytes())
    f.write(np.round(np.clip(col, 0, 1) * 255).astype('u1').tobytes())
    f.write(bi.astype('u1').tobytes()); f.write(np.clip(bw, 0, 255).astype('u1').tobytes()); f.write(idx.astype('<u2').tobytes())
open(os.path.join(HERE, 'huesos.json'), 'w').write('[' + ','.join('"%s"' % b[0] for b in BONES) + ']')
print('viajero-gz.bin', os.path.getsize(os.path.join(HERE, 'viajero-gz.bin')))

# ------------------------------------------------------------------ preview renders
if '--preview' in ARGS:
    out = ARGS[ARGS.index('--preview') + 1]; bl = lambda p: (p[0], -p[2], p[1])
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    me = bpy.data.meshes.new('v'); me.from_pydata([bl(v) for v in pos], [], idx.tolist()); me.update()
    at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); lin = np.where(col[:, :3] < .04045, col[:, :3] / 12.92, ((col[:, :3] + .055) / 1.055) ** 2.4)
    at.data.foreach_set('color', np.concatenate([lin, np.ones((len(lin), 1))], 1).astype('f4').ravel())
    me.polygons.foreach_set('use_smooth', [True] * len(idx)); me.normals_split_custom_set_from_vertices([bl(n) for n in nor])
    ob = bpy.data.objects.new('v', me); sc = bpy.context.scene; sc.collection.objects.link(ob)
    mt = bpy.data.materials.new('m'); mt.use_nodes = True; nt = mt.node_tree; bs = nt.nodes['Principled BSDF']; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
    nt.links.new(vc.outputs[0], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .75; me.materials.append(mt)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.42, .62, .86, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75
    sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 3.4; sun.data.angle = .05; sun.data.color = (1, .9, .74); sun.rotation_euler = (.85, .1, -.75); sc.collection.objects.link(sun)
    sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'; sc.cycles.samples = 40; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 85
    def shot(name, eye, look, wd, ht, lens=85):
        e, l = Vector(bl(eye)), Vector(bl(look)); cam.location = e; cam.rotation_euler = (l - e).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens
        sc.render.resolution_x, sc.render.resolution_y = wd, ht; sc.render.filepath = os.path.join(out, name + '.png'); bpy.ops.render.render(write_still=True)
    shot('back', (-2.1, 1.6, -4.4), (0, .84, 0), 640, 860); shot('front', (1.7, 1.35, 4.6), (0, .84, 0), 640, 860); shot('side', (4.9, 1.2, -.6), (0, .84, 0), 640, 860)
    shot('face', (.62, 1.56, 1.95), (0, 1.45, 0), 640, 860, 100); shot('above', (-1.0, 4.4, -2.6), (0, .95, 0), 640, 860); shot('hand', (1.6, 1.05, .9), (.47, .93, 0), 640, 860, 110)
