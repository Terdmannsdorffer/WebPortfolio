# The traveller's clothes, cut loose and let fall: Blender's cloth solver puts the folds where they belong.
#   blender -b --factory-startup -P telas.py -- <garment> <folder>      garment: jacket | skirt | trousers | wrap
# Writes <folder>/<garment>.npz: V0 (as cut), V (as worn), F (quads).
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from esqueleto import *
WHAT, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene

def body(f, lo, hi, h=.010, thick=.002, friction=6):
    V, F = polygonise(f, lo, hi, h); ob = thing('body', V, F); ob.modifiers.new('c', 'COLLISION')
    ob.collision.thickness_outer = thick; ob.collision.thickness_inner = .02; ob.collision.cloth_friction = friction; return ob
def drape(V0, F, pin, frames, V1=None, move=(1, 24), stiff=15, bend=1.5, grow=0., mass=.25, quality=7, selfc=None, gap=.003, air=1., pressure=0., gravity=1., weight=1.):
    """`pin` 0..1 a vertex. Pinned vertices travel from V0 to V1 over the frames in `move`."""
    ob = thing('cloth', V0, F); g = ob.vertex_groups.new(name='pin')
    for w in np.unique(np.round(pin, 2)):
        if w > 0: g.add(np.nonzero(np.round(pin, 2) == w)[0].tolist(), float(w), 'REPLACE')
    if V1 is not None:
        ob.shape_key_add(name='cut'); k = ob.shape_key_add(name='worn'); k.data.foreach_set('co', bl(V1).ravel())
        k.value = 0; k.keyframe_insert('value', frame=move[0]); k.value = 1; k.keyframe_insert('value', frame=move[1])
    m = ob.modifiers.new('cloth', 'CLOTH'); s, c = m.settings, m.collision_settings
    s.quality = quality; s.mass = mass; s.air_damping = air; s.vertex_group_mass = 'pin'; s.pin_stiffness = weight
    s.tension_stiffness = s.compression_stiffness = stiff; s.shear_stiffness = stiff * .35; s.bending_stiffness = bend; s.tension_damping = s.compression_damping = 5; s.shear_damping = 5; s.bending_damping = .5
    s.shrink_min = -grow; s.effector_weights.gravity = gravity
    if pressure: s.use_pressure = True; s.uniform_pressure_force = pressure
    c.use_collision = True; c.distance_min = gap; c.collision_quality = 3; c.use_self_collision = selfc is not None
    if selfc: c.self_distance_min = selfc
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; sc.frame_start, sc.frame_end = 1, frames; t = time.time()
    for f in range(1, frames + 1): sc.frame_set(f)
    V, _ = result(ob); print('%s: %d vertices, %d frames, %.0f s, moved at most %.3f' % (WHAT, len(V), frames, time.time() - t, ln(V - V0).max())); return V
def keep(V, F, good):
    F = F[good(V[F].mean(1))]; used = np.unique(F); m = -np.ones(len(V), int); m[used] = np.arange(len(used)); return V[used], m[F]
def toward(p, c, rx, rz):
    """the point on an ellipse round the y axis at the same angle"""
    th = np.arctan2(p[:, 0] - c[0], p[:, 2] - c[2]); return np.stack([c[0] + np.sin(th) * rx, p[:, 1], c[2] + np.cos(th) * rz], 1)

if WHAT == 'jacket':
    CUFF = np.linalg.norm(WRI - ELB) - .078                          # sleeves end inside the gauntlets
    def cut(p):                                                      # a loose shirt, straight in the waist
        q = sym(p); d = ell(p, (0, 1.110, -.008), (.156, .170, .118)); y = np.clip(p[:, 1], .80, 1.12); r = np.stack([p[:, 0] / .156, (p[:, 2] + .004) / .124], 1)
        tube = (np.hypot(r[:, 0], r[:, 1]) - 1) * .135; d = smin(d, smax(tube, np.maximum(p[:, 1] - 1.10, .84 - p[:, 1]), .03), .05)
        d = smin(d, cone(q, (.0, 1.232, -.014), SHO - A(.004, .004, 0), .062, .052), .045)
        arm = smin(cone(q, SHO, ELB, .055, .057), cone(q, ELB, WRI, .057, .060), .02); return smin(d, arm, .030)
    V, F = polygonise(cut, (-.54, .82, -.17), (.54, 1.34, .16), .0078, True)
    along = lambda p: (sym(p) - ELB) @ ARM
    V, F = keep(V, F, lambda c: (c[:, 1] > .905) & (along(c) < CUFF + .012) | (sym(c)[:, 0] > .25) & (along(c) < CUFF + .012))
    q = sym(V); s = along(V); low = (V[:, 1] < .958) & (q[:, 0] < .2); end = s > CUFF - .006; top = (V[:, 1] > 1.256) & (q[:, 0] < .085)
    V1 = V.copy(); V1[low] = toward(V[low], (0, 0, -.002), .1175, .0950)
    ax = ELB + np.outer(s, ARM); w = q - ax; r = ln(w); t = ax + w / r[:, None] * .0345 - np.outer(np.full(len(V), .016), ARM); t[:, 0] *= np.sign(V[:, 0]); V1[end] = t[end]
    pin = (low | end | top) * 1.
    body(b_all, (-.56, .78, -.17), (.56, 1.40, .16), .011)
    V2 = drape(V, F, pin, 44, V1, (1, 24), stiff=16, bend=9., grow=.085, quality=6, gap=.004, air=2.)
elif WHAT == 'trousers':
    def cut(p):
        q = sym(p); d = ell(p, (0, .850, -.004), (.122, .090, .094))
        d = smin(d, ell(q, (.056, .800, -.034), (.066, .082, .066)), .040)
        d = smin(d, cone(q, HIP - A(.006, -.01, 0), KNEE, .071, .066), .030); d = smin(d, ell(q, (.098, .640, .008), (.066, .14, .070)), .045)
        return smin(d, cone(q, KNEE, (.108, .18, -.022), .066, .064), .03)
    V, F = polygonise(cut, (-.20, .10, -.16), (.20, .96, .13), .0078, True)
    V, F = keep(V, F, lambda c: (c[:, 1] > .215) & (c[:, 1] < .918))
    q = sym(V); low, top = V[:, 1] < .232, V[:, 1] > .900; V1 = V.copy(); t = toward(q, (.108, 0, -.021), .050, .050); t[:, 0] *= np.sign(V[:, 0]); t[:, 1] += .078; V1[low] = t[low]
    V1[top] = toward(V[top], (0, 0, -.002), .116, .094)
    body(b_legs, (-.20, .06, -.13), (.20, .96, .12), .010)
    V2 = drape(V, F, (low | top) * 1., 44, V1, (1, 24), stiff=16, bend=9., grow=.075, quality=6, gap=.004, air=2.)
elif WHAT == 'skirt':
    n, m = 30, 58; P0, P1 = np.zeros((n, m, 3)), np.zeros((n, m, 3))           # one side, from the front opening to the vent in the back
    for i in range(n):
        t = i / (n - 1); a0, a1 = .05 + .10 * t, math.pi - .012 - .03 * t; L = .252 + .030 * t
        for j in range(m):
            u = j / (m - 1); th = a0 + (a1 - a0) * u; drop = t * (.262 + .055 * sst(.3, 1., u) - .012 * (1 - u)); fl = .118 * t
            pleat = 1 + .055 * math.cos(9 * th * 1.6 + .4) * (1 - .35 * t) * (.35 + .65 * sst(0, .10, t)); rx, rz = (.1210 + fl) * pleat, (.0985 + fl * 1.05) * pleat
            P0[i, j] = math.sin(th) * rx, .940 - drop, math.cos(th) * rz - .002
    V, F = grid_mesh(P0); pin = np.zeros((n, m)); pin[:2] = 1; pin[2] = .5
    def under(p): return np.minimum(b_legs(p) - .012, ell(p, (0, .90, 0), (.118, .06, .096)))
    body(under, (-.20, .30, -.15), (.20, .98, .14), .010, .003, 2)
    V2 = drape(V, F, pin.ravel(), 70, stiff=22, bend=5., mass=.4, quality=7, gap=.005, air=3.)
elif WHAT == 'wrap':
    n, m = 26, 72; P0, P1 = np.zeros((n, m, 3)), np.zeros((n, m, 3))           # a tube of thick wool, lowered on to the shoulders with a twist
    for i in range(n):
        t = i / (n - 1)
        for j in range(m):
            th = j / m * 2 * math.pi; r = .112 + .062 * (1 - t) ** 1.4 + .004 * math.cos(3 * th + 5 * t); P0[i, j] = math.sin(th) * r * 1.10, 1.285 + .205 * t, math.cos(th) * r * .98 - .014
            q = th + .60; P1[i, j] = math.sin(q) * .104, 1.374 + .012 * math.cos(q + 2.6), math.cos(q) * .104 - .012
    V, F = grid_mesh(P0, True); pin = np.zeros((n, m)); pin[-2:] = 1
    body(lambda p: np.minimum(torso(p) - .010, cone(p, (0, 1.22, -.024), (0, 1.42, -.006), .066, .070)), (-.27, 1.08, -.18), (.27, 1.50, .17), .010, .003, 12)
    V2 = drape(V, F, pin.ravel(), 60, P1.reshape(-1, 3), (1, 36), stiff=14, bend=26., mass=.5, quality=6, selfc=.011, gap=.005, air=2.)
np.savez_compressed(os.path.join(OUT, WHAT + '.npz'), V0=V, V=V2, F=F)
if '--look' in sys.argv:
    ob = thing('v', V2, F); ob.modifiers.new('s', 'SUBSURF').render_levels = 2; ob.data.materials.append(matte('m', dict(jacket=(66, 104, 160), trousers=(205, 180, 142), skirt=(66, 104, 160), wrap=(247, 176, 46))[WHAT]))
    for o in list(bpy.data.objects):
        if o.name.startswith('cloth'): bpy.data.objects.remove(o)
    shot = stage(20); lo, hi = V2.min(0), V2.max(0); c = (lo + hi) / 2; k = max(hi[1] - lo[1], (hi[0] - lo[0]) * .72) * 3.0
    shot(os.path.join(OUT, WHAT + '-b.png'), c + A(-.45, .18, -1) * k, c, (640, 640)); shot(os.path.join(OUT, WHAT + '-f.png'), c + A(.5, .12, 1) * k, c, (640, 640))
