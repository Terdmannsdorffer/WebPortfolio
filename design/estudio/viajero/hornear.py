# Lays the light parts out flat on one sheet and bakes the detail of the heavy ones on to it.
#   blender -b --factory-startup -P hornear.py -- <folder> [size]
# Reads p_*.npz, writes horno.npz: the joined light figure, its texture coordinates, and the maps (normals, occlusion, extras).
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from esculpir import *
args = sys.argv[sys.argv.index('--') + 1:]; OUT, SIZE = args[0], int(args[1]) if len(args) > 1 else 2048
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; T0 = time.time(); say = lambda *a: print('[%3.0f s]' % (time.time() - T0), *a, flush=True)
PARTS = [n for n in ALL if os.path.exists(os.path.join(OUT, 'p_%s.npz' % n))]; Z = {n: dict(np.load(os.path.join(OUT, 'p_%s.npz' % n))) for n in PARTS}
def only(*obs):
    for o in list(bpy.context.selected_objects): o.select_set(False)
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[-1]
def corners(me): a = np.empty(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', a); return a.reshape(-1, 3, 2)

# ---- triangles nobody will ever see go first: inside the hair, under the scarf, behind the buckles
from mathutils.bvhtree import BVHTree
V_, F_, k = [], [], 0
for n in PARTS:
    z = Z[n]
    if n in ('roll', 'bow', 'binds'): continue
    for m in ((1, -1) if z['mirror'] else (1,)): V_.append(z['LV'] * A(m, 1, 1)); F_.append((z['LF'] if m > 0 else z['LF'][:, ::-1]) + k); k += len(z['LV'])
tree = BVHTree.FromPolygons([Vector(v) for v in np.concatenate(V_)], np.concatenate(F_).tolist()); RAYS = [Vector((math.cos(i * 2.399963) * math.sqrt(1 - h * h), math.sin(i * 2.399963) * math.sqrt(1 - h * h), h)) for i in range(160) for h in [1 - (i + .5) / 80]]
SPOTS = [A(*q) / 12 for q in ((6, 6, 0), (6, 0, 6), (0, 6, 6), (9, 3, 0), (3, 9, 0), (9, 0, 3), (3, 0, 9), (0, 9, 3), (0, 3, 9), (8, 2, 2), (2, 8, 2), (2, 2, 8), (5, 5, 2), (5, 2, 5), (2, 5, 5))]      # a corner may show when the middle does not
def seen(P, N):
    o = Vector(P + N * .0035); m = Vector(N); return any(d.dot(m) > .05 and tree.ray_cast(o, d, .5)[0] is None for d in RAYS)
for n in ('hair', 'wrap', 'jacket', 'head', 'boot', 'satchel', 'brass', 'side', 'pouch', 'book', 'gauntlet', 'strap', 'belt'):
    z = Z[n]; V, F = z['LV'].astype(float), z['LF']; N = vertex_normals(V, F); vis = np.array([seen(a, b) for a, b in zip(V, N)]); c = V[F].mean(1); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); fn /= np.maximum(ln(fn), 1e-12)[:, None]
    good = vis[F].any(1) | np.array([seen(a, b) for a, b in zip(c, fn)]); good[~good] = [any(seen(m @ V[f], q) for m in SPOTS) for f, q in zip(F[~good], fn[~good])]; used = np.unique(F[good]); m = np.zeros(len(V), int); m[used] = np.arange(len(used)); say('%-9s %5d -> %5d triangles' % (n, len(F), good.sum()))
    z['LF'] = m[F[good]]
    for k in ('LV', 'LR', 'LA', 'W', 'K'): z[k] = z[k][used]
    if len(z['uv']): z['uv'] = z['uv'][good]
    if len(z['chart']): z['chart'] = z['chart'][good]

# ---- flat layout: metres times density, one part at a time
for n in PARTS:
    z = Z[n]; ob = thing(n, z['LV'], z['LF']); me = ob.data; F = z['LF']; d = float(z['density'])
    if len(z['uv']): z['UV'] = z['uv'] * d; bpy.data.objects.remove(ob); continue
    me.uv_layers.new(name='uv'); only(ob)
    if len(z['chart']):
        side = {}
        for f, t in enumerate(F):
            for i in range(3): side.setdefault(tuple(sorted((int(t[i]), int(t[(i + 1) % 3])))), []).append(f)
        lab, ang = z['chart'].T; cut = set(k for k, v in side.items() if len(v) == 2 and (lab[v[0]] != lab[v[1]] or abs(ang[v[0]] - ang[v[1]]) > math.pi))
        for e in me.edges: e.use_seam = tuple(sorted(e.vertices)) in cut
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=.002)
    else:
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=(86 if n == 'hair' else 68) * D2R, island_margin=.002, area_weight=.6)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    uv = corners(me); e1, e2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; flat = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum(); P = z['LV'][F]; real = ln(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])).sum()
    z['UV'] = uv * math.sqrt(real / flat) * d; bpy.data.objects.remove(ob)
def crease(z, least=.30):
    """a corner whose normal points away from one of its own faces is split, so that no face is lit from behind"""
    V, F = z['LV'].astype(float), z['LF'].copy(); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); area = ln(fn); fu = fn / np.maximum(area, 1e-12)[:, None]; N = vertex_normals(V, F); src = list(range(len(V))); at = {}
    for t, f in enumerate(F):
        for v in f: at.setdefault(int(v), []).append(t)
    for v in np.unique(F[np.einsum('ijk,ik->ij', N[F], fu) < least]):
        groups = []
        for t in sorted(at[int(v)], key=lambda t: -area[t]):
            g = next((g for g in groups if unit(g[0]) @ fu[t] > .55), None)
            if g is None: groups.append([fn[t].copy(), [t]])
            else: g[0] += fn[t]; g[1].append(t)
        for _, ts in groups[1:]:
            for t in ts: F[t][F[t] == v] = len(src)
            src.append(int(v))
    z['LF'] = F
    for k in ('LV', 'LR', 'LA', 'W', 'K'): z[k] = z[k][src]
    return len(src) - len(V)
say('corners split:', sum(crease(Z[n]) for n in PARTS))
first = np.cumsum([0] + [len(Z[n]['LV']) for n in PARTS]); LV = np.concatenate([Z[n]['LV'] for n in PARTS]); LF = np.concatenate([Z[n]['LF'] + first[i] for i, n in enumerate(PARTS)]); part = np.concatenate([np.full(len(Z[n]['LF']), i) for i, n in enumerate(PARTS)])
UV = np.concatenate([Z[n]['UV'] + A(i * 3, 0) for i, n in enumerate(PARTS)])
SPREAD = np.stack([np.arange(len(PARTS)) * 1.7, np.zeros(len(PARTS)), np.zeros(len(PARTS))], 1)          # parts stand well apart while their detail is copied
owner = np.concatenate([np.full(len(Z[n]['LV']), i) for i, n in enumerate(PARTS)]); low = thing('low', LV + SPREAD[owner], LF); me = low.data; me.uv_layers.new(name='uv'); me.uv_layers.active.data.foreach_set('uv', UV.ravel()); only(low)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, margin_method='FRACTION', margin=.0032, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT'); UV2 = corners(me)
e1, e2 = UV2[:, 1] - UV2[:, 0], UV2[:, 2] - UV2[:, 0]; used = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum() / 2; a1, a2 = UV[:, 1] - UV[:, 0], UV[:, 2] - UV[:, 0]; scale = math.sqrt(used / (np.abs(a1[:, 0] * a2[:, 1] - a1[:, 1] * a2[:, 0]).sum() / 2)); say('packed: %.0f%% of the sheet, %.2f sheets a metre' % (used * 100, scale))
LN = np.empty(len(LV) * 3); me.vertices.foreach_get('normal', LN); LN = un(LN.reshape(-1, 3))

# ---- the heavy parts, assembled, for the light that does not reach
sc = optix(40); w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = .15; high = {}
for n in PARTS:
    z = Z[n]; o = thing(n, z['HV'], z['HF']); high[n] = o; m = o.data
    for k, c in (('ao', np.ones((len(z['HV']), 3))), ('x', z['HX'])): m.color_attributes.new(k, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).astype('f4').ravel())
    m.color_attributes.active_color = m.color_attributes['ao']; m.color_attributes.render_color_index = 0; o.data.materials.append(matte('m', (200, 200, 200)))
    if z['mirror']: thing(n + '-r', z['HV'] * A(-1, 1, 1), z['HF'][:, ::-1])
low.hide_render = True; carried = ['roll', 'bow', 'binds']                                              # what disappears when the sail opens leaves no shadow behind
for group, hide in (([n for n in PARTS if n not in carried], carried), ([n for n in PARTS if n in carried], [])):
    if not group: continue
    for n in PARTS: high[n].hide_render = n in hide
    only(*[high[n] for n in group]); bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
say('occlusion')
def colours(m): c = np.empty(len(m.vertices) * 4, 'f4'); m.color_attributes['ao'].data.foreach_get('color', c); return c.reshape(-1, 4)[:, 0]
AO = {n: colours(high[n].data) for n in PARTS}
for o in list(bpy.data.objects):
    if o is not low: bpy.data.objects.remove(o)
f0 = np.cumsum([0] + [len(Z[n]['HV']) for n in PARTS]); H = thing('high', np.concatenate([Z[n]['HV'] + SPREAD[i] for i, n in enumerate(PARTS)]), np.concatenate([Z[n]['HF'] + f0[i] for i, n in enumerate(PARTS)])); m = H.data      # one mesh: one ray a texel
for k, c in (('ao', np.repeat(np.concatenate([AO[n] for n in PARTS])[:, None], 3, 1)), ('x', np.concatenate([Z[n]['HX'] for n in PARTS]))): m.color_attributes.new(k, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).astype('f4').ravel())
glow = bpy.data.materials.new('glow'); glow.use_nodes = True; nt = glow.node_tree; nt.nodes.clear(); at = nt.nodes.new('ShaderNodeVertexColor'); em = nt.nodes.new('ShaderNodeEmission'); ou = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(at.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], ou.inputs[0])
m.materials.append(glow)
low.hide_render = False; lm = bpy.data.materials.new('low'); lm.use_nodes = True; tex = lm.node_tree.nodes.new('ShaderNodeTexImage'); lm.node_tree.nodes.active = tex; low.data.materials.append(lm); bpy.context.view_layer.update()
sc.cycles.samples = 4; sc.cycles.use_denoising = False; maps = {}
def bake(kind, name):
    im = bpy.data.images.new(name, SIZE, SIZE, alpha=True, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.generated_color = (0, 0, 0, 0); tex.image = im; only(H, low)
    bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=.006, max_ray_distance=.016, margin=0, use_clear=True, **({'normal_space': 'TANGENT'} if kind == 'NORMAL' else {})); a = np.empty(SIZE * SIZE * 4, 'f4'); im.pixels.foreach_get(a); maps[name] = a.reshape(SIZE, SIZE, 4)[::-1]; say(name)
bake('NORMAL', 'normal'); at.layer_name = 'x'; bake('EMIT', 'extra'); at.layer_name = 'ao'; bake('EMIT', 'ao')
np.savez(os.path.join(OUT, 'horno.npz'), names=np.array(PARTS), LV=LV, LF=LF, LN=LN, LR=np.concatenate([Z[n]['LR'] for n in PARTS]), LA=np.concatenate([Z[n]['LA'] for n in PARTS]), W=np.concatenate([Z[n]['W'] for n in PARTS]), K=np.concatenate([Z[n]['K'] for n in PARTS]), part=part, owner=owner, UV=UV2, scale=scale,
         density=np.array([float(Z[n]['density']) for n in PARTS]), mirror=np.array([bool(Z[n]['mirror']) for n in PARTS]), normal=maps['normal'][..., :3].astype('f2'), cover=(maps['normal'][..., 3] > .5), extra=maps['extra'][..., :3].astype('f2'), ao=maps['ao'][..., 0].astype('f2')); say('done')
