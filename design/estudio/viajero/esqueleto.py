# What every part of the traveller shares: the skeleton, distance fields, meshing and skin weights.
# Metres, y up, facing +z, arms held out at 45 degrees.
import math, os
import numpy as np
try:
    import bpy, pyopenvdb as vdb
    from mathutils import Vector
except ImportError: bpy = None                             # painting runs outside Blender

A = lambda *v: np.array(v, float)
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
ln = lambda a: np.sqrt(np.einsum('ij,ij->i', a, a))
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# ------------------------------------------------------------------ skeleton
HIP, KNEE, ANKLE, TOE = A(.084, .80, 0), A(.098, .450, .012), A(.108, .100, -.022), A(.122, .03, .10)
SHO, ELB, WRI = A(.138, 1.226, -.012), A(.304, 1.060, -.030), A(.458, .908, -.008)
ARM = unit(WRI - ELB)
KNUCKLE, JOINT = WRI + ARM * .086, WRI + ARM * .118      # where the fingers bend: at the palm, and halfway
HS, PIV = 1.13, A(0, 1.335, -.012)                       # a slightly large head, set on the scarf
grown = lambda p: PIV + (np.asarray(p, float) - PIV) * HS
HEAD = grown((0, 1.47, .004))                            # centre of the skull
BONES = [('hips', None, A(0, .83, 0)), ('spine', 'hips', A(0, .94, 0)), ('chest', 'spine', A(0, 1.07, -.005)),
         ('neck', 'chest', A(0, 1.275, -.018)), ('head', 'neck', A(0, 1.345, -.008))]
for s, k in ((1, 'L'), (-1, 'R')):
    m = A(s, 1, 1)
    BONES += [('clav' + k, 'chest', A(.03, 1.225, -.005) * m), ('arm' + k, 'clav' + k, SHO * m), ('fore' + k, 'arm' + k, ELB * m),
              ('hand' + k, 'fore' + k, WRI * m), ('fing' + k, 'hand' + k, KNUCKLE * m), ('tip' + k, 'fing' + k, JOINT * m),
              ('leg' + k, 'hips', HIP * m), ('shin' + k, 'leg' + k, KNEE * m), ('foot' + k, 'shin' + k, ANKLE * m)]
# the coat below the belt: three panels a side, two segments each. th = angle from +z towards +x
BELT = .938
SKIRT = [('F', .62), ('S', 1.55), ('B', 2.62)]
def skirt_point(th, t):
    f = t ** 1.18
    y = .935 - t * (.222 + .040 * (1 - math.cos(th)) * .5)
    rx, rz = .124 + .040 * t ** .55 + .030 * f, .101 + .036 * t ** .55 + .042 * f
    return A(math.sin(th) * rx, y, math.cos(th) * rz - .004)
for s, k in ((1, 'L'), (-1, 'R')):
    for name, th in SKIRT:
        BONES += [('sk%s0%s' % (name, k), 'hips', skirt_point(th * s, .04)), ('sk%s1%s' % (name, k), 'sk%s0%s' % (name, k), skirt_point(th * s, .5))]
HAIR = {'hF': (0, .085, .070), 'hFL': (.062, .070, .055), 'hFR': (-.062, .070, .055), 'hT': (0, .125, -.02), 'hSL': (.098, .015, -.01), 'hSR': (-.098, .015, -.01),
        'hBL': (.062, .045, -.095), 'hBR': (-.062, .045, -.095), 'hB': (0, .02, -.112), 'hN': (0, -.055, -.10)}
for n, c in HAIR.items(): BONES.append((n, 'head', HEAD + A(*c) * HS))
BONES += [('bag', 'hips', A(.165, .90, -.06)), ('roll', 'chest', A(0, 1.10, -.12))]
IDX = {b[0]: i for i, b in enumerate(BONES)}

# ------------------------------------------------------------------ distance fields
def sym(p): q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return q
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
    return q if rot is None else q @ rot                 # inverse rotation
def ell(p, c, r, rot=None):
    q = loc(p, c, rot); r = np.asarray(r, float); k0, k1 = ln(q / r), ln(q / (r * r))
    return np.where(k0 < 1e-6, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-9))
def box(p, c, h, r=.005, rot=None):
    q = np.abs(loc(p, c, rot)) - (np.asarray(h, float) - r)
    return ln(np.maximum(q, 0)) + np.minimum(q.max(1), 0) - r
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def ring(p, c, rx, rz, r, rot=None, flat=1.0, vary=None):
    """elliptical hoop: the section is `flat` times taller than it is deep"""
    q = loc(p, c, rot); th = np.arctan2(q[:, 0] / rx, q[:, 2] / rz); rad = r if vary is None else r * vary(th)
    return np.sqrt((q[:, 0] - np.sin(th) * rx) ** 2 + (q[:, 2] - np.cos(th) * rz) ** 2 + (q[:, 1] / flat) ** 2) - rad
def noise(p, f, seed=0):
    q = p * f + seed * 7.31
    return (np.sin(q[:, 0] * 1.7 + 1.3 * np.sin(q[:, 1] * 1.1 + q[:, 2])) + np.sin(q[:, 1] * 2.1 + 1.7 * np.sin(q[:, 2] * 1.3 + q[:, 0])) + np.sin(q[:, 2] * 1.9 + 1.1 * np.sin(q[:, 0] * 1.5 + q[:, 1]))) / 3

# ------------------------------------------------------------------ the person under the clothes
def torso(p):
    q = sym(p)
    d = ell(p, (0, 1.118, -.008), (.150, .146, .108))
    d = smin(d, ell(p, (0, 1.010, -.002), (.128, .110, .098)), .05)
    d = smin(d, ell(p, (0, .955, 0), (.130, .042, .105)), .03)
    d = smin(d, cone(q, (.0, 1.232, -.014), SHO, .066, .054), .045)
    return smin(d, ell(q, (.070, 1.150, -.076), (.066, .090, .046)), .05)
def b_torso(p): return smin(torso(p) + .013, cone(p, (0, 1.22, -.024), (0, 1.36, -.012), .050, .046), .03)
def b_arms(p):
    q = sym(p); d = smin(cone(q, SHO, ELB, .045, .035), cone(q, ELB, WRI - ARM * .01, .036, .027), .012)
    return smin(d, ell(q, SHO + A(.012, -.004, .002), (.052, .050, .048)), .02)
def b_legs(p):
    q = sym(p); d = ell(p, (0, .852, -.004), (.112, .078, .084))
    d = smin(d, ell(q, (.056, .800, -.032), (.060, .076, .060)), .040)
    d = smin(d, cone(q, HIP - A(.008, 0, 0), KNEE, .062, .046), .030)
    d = smin(d, ell(q, (.098, .620, .010), (.055, .130, .061)), .045)
    d = smin(d, ell(q, KNEE + A(0, .004, .010), (.043, .050, .044)), .02)
    d = smin(d, cone(q, KNEE, ANKLE, .046, .032), .03)
    return smin(d, ell(q, (.106, .355, -.034), (.043, .085, .045)), .04)
def b_all(p): return np.minimum(smin(b_torso(p), b_arms(p), .02), smin(b_legs(p), b_torso(p), .03))

# ------------------------------------------------------------------ skin weights: {bone: weight per point}
PALM = unit(A(-.62, -.72, -.02)); THUMB = unit(np.cross(PALM, ARM)); PALM = np.cross(ARM, THUMB)     # of the left hand
def joint(p, a, c, axis, w): return sst(-w, w, (p - np.asarray(c)) @ unit(axis))
def w_leg(p):
    W = {}; q = sym(p); hip = 1 - sst(.752, .852, p[:, 1] + .22 * (.09 - np.minimum(q[:, 0], .09)))
    knee = joint(q, HIP, KNEE, ANKLE - HIP, .050); foot = 1 - sst(.075, .135, p[:, 1])
    L = sst(-.018, .018, p[:, 0]); W['hips'] = 1 - hip
    for k, s in (('L', L), ('R', 1 - L)): W['leg' + k] = hip * s * (1 - knee); W['shin' + k] = hip * s * knee * (1 - foot); W['foot' + k] = hip * s * knee * foot
    return W
def w_foot(p): f = 1 - sst(.095, .165, p[:, 1]); return {'footL': f, 'shinL': 1 - f}
def w_torso(p):
    a, b, c = sst(.90, .985, p[:, 1]), sst(1.0, 1.11, p[:, 1]), sst(1.268, 1.335, p[:, 1])
    return {'hips': 1 - a, 'spine': a * (1 - b), 'chest': b * (1 - c), 'neck': c}
def w_coat(p):
    q = sym(p); axis = unit(ELB - SHO); W = w_torso(p)
    out = joint(q, None, SHO + axis * .012, axis * A(1, .55, 1), .050)                # leaves the shoulder
    sleeve = np.minimum(cone(q, SHO, ELB, .056, .049), cone(q, ELB, WRI, .049, .045))
    ribs = np.minimum(ell(p, (0, 1.105, -.008), (.146, .165, .110)), ell(p, (0, 1.0, 0), (.128, .12, .098)))
    out = np.where(q[:, 0] < .085, 0, out * sst(-.020, .030, ribs - sleeve)); clav = sst(.055, .145, q[:, 0]) * sst(1.10, 1.20, p[:, 1]) * .85
    elb = joint(q, None, ELB, unit(WRI - SHO), .044); chest = W['chest'].copy()
    for n in list(W): W[n] = W[n] * (1 - out) * (1 - (clav if n == 'chest' else 0))
    L = (p[:, 0] > 0).astype(float)
    for k, s in (('L', L), ('R', 1 - L)): W['clav' + k] = s * (1 - out) * chest * clav; W['arm' + k] = s * out * (1 - elb); W['fore' + k] = s * out * elb
    return W
def w_hand(p):
    s = (p - WRI) @ ARM; h, k = sst(-.022, .012, s), np.linalg.norm(KNUCKLE - WRI); f, t = sst(k - .012, k + .014, s), sst(k + .024, k + .042, s)
    f = f * (1 - sst(.040, .050, (p - WRI) @ THUMB)); t = t * f                       # the thumb stays with the palm
    return {'foreL': 1 - h, 'handL': h * (1 - f), 'fingL': h * f * (1 - t), 'tipL': h * t}
def w_neck(p): a = sst(1.275, 1.352, p[:, 1]); c = sst(1.235, 1.285, p[:, 1]); return {'chest': 1 - c, 'neck': c * (1 - a), 'head': c * a}
def w_wrap(p): a = sst(1.262, 1.350, p[:, 1]); return {'chest': 1 - a, 'neck': a * .75, 'head': a * .25}
def w_strap(p):
    W = w_coat(p)
    for k in 'LR': W['clav' + k] = W['clav' + k] + W.pop('arm' + k) + W.pop('fore' + k)
    return W
def w_skirt(t, th):
    """left side: t down the panel, th round it"""
    W = {'hips': 1 - sst(.02, .42, t) * .96}; free = 1 - W['hips']; lobes = np.stack([np.exp(-((th - a) / .56) ** 2) for _, a in SKIRT], 1); lobes /= lobes.sum(1, keepdims=True); low = sst(.38, .80, t)
    for i, (n, _) in enumerate(SKIRT): W['sk%s0L' % n] = free * lobes[:, i] * (1 - low); W['sk%s1L' % n] = free * lobes[:, i] * low
    return W
def matrix(W, n):
    M = np.zeros((n, len(BONES)))
    for k, w in W.items(): M[:, IDX[k]] += np.clip(np.broadcast_to(w, n), 0, None)
    return M / np.maximum(M.sum(1, keepdims=True), 1e-9)

# ------------------------------------------------------------------ meshing
def evalsdf(f, p, chunk=400000): return np.concatenate([f(p[i:i + chunk]) for i in range(0, len(p), chunk)])
def grad(f, p, e=.0009):
    g = np.stack([evalsdf(f, p + e * np.eye(3)[i]) - evalsdf(f, p - e * np.eye(3)[i]) for i in range(3)], 1)
    return g / np.maximum(ln(g), 1e-9)[:, None]
def polygonise(f, lo, hi, h, quads=False, band=3):
    lo, hi = np.asarray(lo, float), np.asarray(hi, float); n = np.ceil((hi - lo) / h).astype(int) + 1
    g = np.stack(np.meshgrid(*[lo[i] + h * np.arange(n[i]) for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
    val = np.clip(evalsdf(f, g), -band * h, band * h).reshape(n)
    grid = vdb.FloatGrid(band * h); grid.copyFromArray(val); grid.gridClass = vdb.GridClass.LEVEL_SET
    pts, tris, qu = grid.convertToPolygons(isovalue=0.0, adaptivity=0.0)
    pts = lo + np.asarray(pts, float) * h; qu = np.asarray(qu, int).reshape(-1, 4); tris = np.asarray(tris, int).reshape(-1, 3)
    for _ in range(3): pts -= grad(f, pts) * np.clip(evalsdf(f, pts), -h, h)[:, None]
    F3 = np.concatenate([tris, qu[:, [0, 1, 2]], qu[:, [0, 2, 3]]]) if len(qu) else tris
    nf = np.cross(pts[F3[:, 1]] - pts[F3[:, 0]], pts[F3[:, 2]] - pts[F3[:, 0]])
    flip = (np.einsum('ij,ij->i', nf, grad(f, pts[F3].mean(1))) > 0).mean() < .5
    if quads: return pts, (qu[:, ::-1] if flip else qu)
    return pts, (F3[:, ::-1] if flip else F3)
def vertex_normals(V, F):
    F = np.asarray(F); T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F
    n = np.zeros_like(V); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for i in range(3): np.add.at(n, T[:, i], f)
    return n / np.maximum(ln(n), 1e-12)[:, None]
def grid_mesh(P, closed=False):
    """P[i, j] points; j wraps when closed"""
    n, m = P.shape[:2]; i, j = np.meshgrid(np.arange(n - 1), np.arange(m if closed else m - 1), indexing='ij'); i, j = i.ravel(), j.ravel()
    return P.reshape(-1, 3), np.stack([i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j], 1)

def triangles(F): F = np.asarray(F); return np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F
def links(F):
    F = np.asarray(F); k = F.shape[1]; e = np.concatenate([np.stack([F[:, i], F[:, (i + 1) % k]], 1) for i in range(k)]); e = np.unique(np.sort(e, 1), axis=0); return np.concatenate([e, e[:, ::-1]])
def smooth(V, F, times=1, k=.5, hold=None):
    e = links(F); n = np.bincount(e[:, 0], minlength=len(V)).astype(float); V = V.copy()
    for _ in range(times):
        m = np.stack([np.bincount(e[:, 0], V[e[:, 1], i], len(V)) for i in range(3)], 1) / np.maximum(n, 1)[:, None]; d = (m - V) * k
        V += d if hold is None else d * (1 - hold)[:, None]
    return V
def bend(V, F, N, times=2):
    """how sharp the surface is at every point: above 0 on ridges, below 0 in creases"""
    e = links(F); d = V[e[:, 1]] - V[e[:, 0]]; c = -np.einsum('ij,ij->i', N[e[:, 0]], d) / np.maximum(ln(d), 1e-9); n = np.maximum(np.bincount(e[:, 0], minlength=len(V)), 1); c = np.bincount(e[:, 0], c, len(V)) / n
    for _ in range(times): c = .5 * c + .5 * np.bincount(e[:, 0], c[e[:, 1]], len(V)) / n
    return c

# ------------------------------------------------------------------ Blender objects (z up there)
bl = lambda V: np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
un = lambda V: np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1)
def thing(name, V, F, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(bl(np.asarray(V, float)).tolist(), [], [[int(i) for i in f if i >= 0] for f in F]); me.update()
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob
def result(ob):
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = ev.to_mesh(); n = len(q.vertices)
    V = np.empty(n * 3); q.vertices.foreach_get('co', V); F = [list(p.vertices) for p in q.polygons]; ev.to_mesh_clear()
    return un(V.reshape(-1, 3)), F
def subdivide(V, F, levels):
    ob = thing('s', V, F); m = ob.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = levels; m.boundary_smooth = 'ALL'; V2, F2 = result(ob); bpy.data.objects.remove(ob); return V2, np.array(F2)
def thin(V, F, target):
    ob = thing('t', V, F); ob.modifiers.new('t', 'TRIANGULATE'); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, target / len(triangles(F))); m.use_collapse_triangulate = True
    V2, F2 = result(ob); bpy.data.objects.remove(ob); return V2, np.array(F2)
def nearest(V, P):
    """for each point of P the closest vertex of V"""
    from mathutils.kdtree import KDTree
    t = KDTree(len(V))
    for i, v in enumerate(V): t.insert(v, i)
    t.balance(); return np.array([t.find(p)[1] for p in P])
def optix(samples=24):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'; return sc
def stage(samples=24, sky=.75):
    """a plain sky and a warm sun, for looking at things"""
    sc = optix(samples); w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.42, .62, .86, 1); bg.inputs[1].default_value = sky
    sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 3.2; sun.data.angle = .05; sun.data.color = (1, .9, .76); sun.rotation_euler = (.85, .1, -.75); sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
    def shot(path, eye, look, size=(560, 760), lens=85):
        e, l = [Vector((q[0], -q[2], q[1])) for q in (eye, look)]; cam.location = e; cam.rotation_euler = (l - e).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens
        sc.render.resolution_x, sc.render.resolution_y = size; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
    return shot
def matte(name, colour, rough=.8):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*[((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 3294 for c in colour], 1); b.inputs['Roughness'].default_value = rough; return m
