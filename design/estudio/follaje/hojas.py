"""The leaves of every tree, vine and fern on the islands, modelled one by one and drawn into a small sheet.

    blender -b --factory-startup -P hojas.py -- draw <empty folder> [only these cells]    (Blender 4.2, Cycles)
    python hojas.py pack <that folder> hojas.webp                       (numpy, scipy, Pillow)

The sheet has 4 x 2 cells: three twigs of broad leaves, a twig of small round ones, a cypress spray, a tuft
of grass, a hanging strand of ivy and a fern. Its upper half holds the way each leaf faces (red, green) and its tone
(blue). Its lower half holds the distance to the outline (red, so edges stay sharp when seen from close
by), how much light a leaf lets through (green) and one random number per leaf (blue).
"""
import sys, math, os
import numpy as np

CELLS = ['broad0', 'broad1', 'broad2', 'round', 'cypress', 'tuft', 'ivy', 'fern']
TALL = {'ivy', 'fern'}                                          # drawn twice as high as wide, stored square
SIZE, SPREAD = 256, 9                                           # pixels per cell, reach of the distance field
rng = np.random.default_rng(20)
R = lambda a=0., b=1.: float(rng.uniform(a, b))


# ------------------------------------------------------------------------------------------------ drawing
def draw(folder, only=()):
    import bpy
    from mathutils import Matrix, Vector, Euler
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
        for d in prefs.devices: d.use = True
        sc.cycles.device = 'GPU'
    except Exception:
        pass
    sc.cycles.samples = 24
    sc.cycles.use_denoising = False
    sc.cycles.pixel_filter_type = 'BOX'
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Raw'
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.location = (0, 0, 5)

    verts, faces, tone, luck = [], [], [], []

    def leaf(m, L, W, fold=.35, curl=.35, shape='ovate', nu=18, nw=7, base=.78, wave=0., bow=0.):
        """One leaf along +y, folded at the midrib, its tip bent back. `m` places it."""
        o, mine, t0 = len(verts), R(), R(.74, 1.)
        for i in range(nu + 1):
            u = i / nu
            if shape == 'ovate': h = 1.72 * (u + .004) ** .62 * (1 - u) ** .78
            elif shape == 'round': h = 1.9 * (u + .004) ** .5 * (1 - u) ** .5
            elif shape == 'heart': h = 1.42 * (u + .05) ** .30 * (1 - u) ** .86 * (1 + .16 * math.exp(-((u - .30) / .10) ** 2))
            elif shape == 'needle': h = 1.6 * (u + .02) ** .35 * (1 - u) ** .9
            else: h = 1.5 * (u + .01) ** .4 * (1 - u) ** .6
            for j in range(-nw, nw + 1):
                w = j / nw; x = w * h * W * .5
                z = fold * abs(x) - curl * L * u * u + wave * L * math.sin(u * 9 + w * 2) * abs(w)
                verts.append(m @ Vector((x + bow * L * u * u, u * L, z)))
                rib = math.exp(-(w * h / .055) ** 2) * (1 - .6 * u)
                side = .5 + .5 * math.sin((u * 1.0 - abs(w) * .22) * 46)
                shade = t0 * (base + (1.06 - base) * u ** .8) * (1 - .10 * abs(w)) + .17 * rib + .07 * (side - .5) * (1 - rib)
                tone.append(shade); luck.append(mine)
        k = 2 * nw + 1
        for i in range(nu):
            for j in range(k - 1):
                a = o + i * k + j; faces.append((a, a + 1, a + k + 1, a + k))

    def twig(pts, r0, r1, t=.42):
        o, n = len(verts), len(pts)
        for i, p in enumerate(pts):
            d = Vector(pts[min(n - 1, i + 1)]) - Vector(pts[max(0, i - 1)]); d.normalize()
            a = d.cross(Vector((0, 0, 1))); a = a.normalized() if a.length > 1e-6 else Vector((1, 0, 0)); b = a.cross(d)
            r = r0 + (r1 - r0) * i / (n - 1)
            for q in range(6):
                f = q / 6 * math.tau; verts.append(Vector(p) + a * math.cos(f) * r + b * math.sin(f) * r); tone.append(t); luck.append(.5)
        for i in range(n - 1):
            for q in range(6): faces.append((o + i * 6 + q, o + i * 6 + (q + 1) % 6, o + i * 6 + 6 + (q + 1) % 6, o + i * 6 + 6 + q))

    def place(x, y, z, turn, tilt, roll=0.):
        """turn: direction in the picture, 0 is up. tilt: how far the tip rises towards the viewer. Degrees."""
        return Matrix.Translation((x, y, z)) @ Euler((0, 0, math.radians(-turn))).to_matrix().to_4x4() @ Euler((math.radians(tilt), 0, 0)).to_matrix().to_4x4() @ Euler((0, math.radians(roll), 0)).to_matrix().to_4x4()

    def rosette(rings, shape, slim, fold=.35, curl=.35):
        for n, r0, L, tilt, z in rings:
            start = R(0, 360)
            for i in range(n):
                a = start + 360 * i / n + R(-13, 13); q = r0 * R(.8, 1.2); l = L * R(.84, 1.12)
                x, y = q * math.sin(math.radians(a)), q * math.cos(math.radians(a))
                if q > .05: twig([(x * .1, y * .1, z - .10), (x * .6, y * .6, z - .03), (x, y, z)], .006, .004)
                leaf(place(x, y, z + R(-.02, .02), a + R(-16, 16), tilt + R(-10, 10), R(-22, 22)), l, l * slim * R(.9, 1.1), fold, curl * R(.7, 1.3), shape, wave=.012)

    def build(kind):
        if kind.startswith('broad'):
            k = int(kind[-1])
            rosette([[(14, .195, .250, -4, -.10), (12, .125, .250, 14, -.02), (9, .055, .225, 34, .06), (4, .008, .17, 56, .12)],
                     [(13, .205, .245, 0, -.10), (13, .130, .245, 12, -.02), (8, .06, .23, 32, .06), (4, .015, .17, 54, .12)],
                     [(15, .190, .250, -6, -.10), (12, .115, .255, 16, -.02), (9, .055, .22, 36, .06), (4, .008, .17, 58, .12)]][k], 'ovate', [.60, .64, .56][k])
        elif kind == 'round':
            rosette([(20, .285, .145, -4, -.12), (19, .215, .15, 8, -.05), (15, .14, .15, 22, .02), (10, .065, .145, 38, .08), (4, .015, .12, 58, .13)], 'round', .80, .3, .25)
        elif kind == 'cypress':                                 # a plume: scales that climb and close in on the tip
            n = 74
            for i in range(n):
                u = ((i + .5) / n) ** .90; f = math.sin(i * 2.4) * R(.55, 1.)
                x = f * .285 * math.sin(math.pi * min(1, .22 + u * .74)) ** .7; y = -.47 + .66 * u + abs(f) * .06
                leaf(place(x, y, .16 * (1 - abs(f)) - .10 * u + R(-.03, .03), f * (40 - 22 * u) + R(-9, 9), R(2, 22), R(-24, 24)), R(.23, .31) * (1 - .22 * u), R(.080, .105) * (1 - .15 * u), .55, .22, 'ovate', 14, 4, .52, bow=-.10 * f)
        elif kind == 'tuft':                                    # grass from the side, rooted at the bottom
            n = 40
            for i in range(n):
                back = i / n; f = R(-1, 1); a = f * R(16, 40); L = (.94 - .30 * abs(f) ** 1.5) * R(.62, 1.) * (1 - .34 * back)
                leaf(place(f * .15 + R(-.03, .03), -.485, -.2 + .4 * back, a, R(-4, 16), R(-34, 34)), L, R(.052, .078), .30, .16, 'needle', 22, 3, .34, bow=f * R(.05, .34))
        elif kind == 'ivy':                                     # hangs from the top, 1 wide and 2 high
            stem = lambda t: (.085 * math.sin(t * 6.3 + .4) * (1 - .3 * t), .965 - 1.80 * t, 0)
            twig([stem(i / 24) for i in range(25)], .020, .008, .5)
            n = 25
            for i in range(n):
                t = (i + .2) / n; s = 1 if i % 2 else -1; x, y, _ = stem(t); L = (.375 - .14 * t) * R(.80, 1.12); a = 180 - s * R(24, 92) * (1 - .38 * t)
                if i % 5 == 4: a = 180 + R(-18, 18)
                leaf(place(x + s * .02, y - .03, .02 + .06 * (i % 3), a, R(4, 34), R(-24, 24)), L, L * R(.74, .88), .30, .36, 'heart', 18, 7, .70)
        elif kind == 'fern':                                    # stands on its base, 1 wide and 2 high
            stem = lambda t: (.05 * math.sin(t * 2.4), -.97 + 1.90 * t, .05 * math.sin(t * 3))
            twig([stem(i / 24) for i in range(25)], .018, .005, .62)
            n = 21
            for i in range(n):
                t = .10 + .88 * (i / (n - 1)); x, y, z = stem(t); L = .47 * math.sin(math.pi * min(1, .13 + t * .90)) ** .75 * (1 - .32 * t)
                for s in (-1, 1): leaf(place(x, y, z + .01 * s, s * (68 - 30 * t + R(-5, 5)), R(4, 20), R(-12, 12)), max(.05, L * R(.92, 1.06)), max(.03, .115 * (1 - .45 * t)), .4, .28, 'needle', 20, 4, .70, .02)
            leaf(place(*stem(1.), 2, 4), .09, .035, .4, .1, 'needle')

    def shader(kind):
        m = bpy.data.materials.new(kind); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
        out, em = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeEmission'); t.links.new(em.outputs[0], out.inputs[0])
        if kind == 'face':                                      # the normal, turned to the viewer, 0..1
            g = t.nodes.new('ShaderNodeNewGeometry'); a = t.nodes.new('ShaderNodeVectorMath'); a.operation = 'MULTIPLY_ADD'
            a.inputs[1].default_value = (.5, .5, .5); a.inputs[2].default_value = (.5, .5, .5)
            t.links.new(g.outputs['Normal'], a.inputs[0]); t.links.new(a.outputs[0], em.inputs[0])
        else:                                                   # red: tone in the shade of its neighbours, green: open to the light, blue: luck
            c = t.nodes.new('ShaderNodeCombineColor'); at = {}
            for n in ('tone', 'luck'): at[n] = t.nodes.new('ShaderNodeAttribute'); at[n].attribute_name = n
            ao = t.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .22; ao.samples = 8; ao.only_local = False
            mul = t.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mix = t.nodes.new('ShaderNodeMath'); mix.operation = 'MULTIPLY_ADD'; mix.inputs[1].default_value = .72; mix.inputs[2].default_value = .28
            t.links.new(ao.outputs['AO'], mix.inputs[0]); t.links.new(mix.outputs[0], mul.inputs[0]); t.links.new(at['tone'].outputs['Fac'], mul.inputs[1])
            half = t.nodes.new('ShaderNodeMath'); half.operation = 'MULTIPLY'; half.inputs[1].default_value = .82; t.links.new(mul.outputs[0], half.inputs[0])
            t.links.new(half.outputs[0], c.inputs[0]); t.links.new(ao.outputs['AO'], c.inputs[1]); t.links.new(at['luck'].outputs['Fac'], c.inputs[2]); t.links.new(c.outputs[0], em.inputs[0])
        return m
    looks = {k: shader(k) for k in ('face', 'tone')}

    for n, kind in enumerate(CELLS):
        if only and kind not in only: continue
        rng.bit_generator.state = np.random.default_rng(20 + n).bit_generator.state
        for a in (verts, faces, tone, luck): a.clear()
        build(kind)
        me = bpy.data.meshes.new(kind); me.from_pydata(verts, [], faces); me.update()
        for p in me.polygons: p.use_smooth = True
        for n, a in (('tone', tone), ('luck', luck)): me.attributes.new(n, 'FLOAT', 'POINT').data.foreach_set('value', a)
        o = bpy.data.objects.new(kind, me); sc.collection.objects.link(o); me.materials.append(looks['face'])
        tall = kind in TALL
        cam.data.ortho_scale = 2. if tall else 1.
        sc.render.resolution_x, sc.render.resolution_y = (1024, 2048) if tall else (1536, 1536)
        for look in looks:
            me.materials[0] = looks[look]; sc.render.filepath = os.path.join(folder, f'{kind}-{look}.png'); bpy.ops.render.render(write_still=True)
        print(kind, len(me.polygons), 'faces')
        bpy.data.objects.remove(o)


# ------------------------------------------------------------------------------------------------ packing
def pack(folder, out):
    from PIL import Image
    from scipy.ndimage import distance_transform_edt as edt, distance_transform_edt
    sheet = np.zeros((SIZE * 4, SIZE * 4, 3), np.float32)
    for n, kind in enumerate(CELLS):
        face, tone = (np.asarray(Image.open(os.path.join(folder, f'{kind}-{k}.png')).convert('RGBA'), np.float32) / 255 for k in ('face', 'tone'))
        solid = face[..., 3] > .5
        px = face.shape[1] / SIZE                               # drawn pixels per stored one
        dist = (edt(solid) - edt(~solid)) / (px * SPREAD)       # -1 .. 1 over the reach
        near = distance_transform_edt(~solid, return_distances=False, return_indices=True)   # carry the paint past the edge
        face, tone = (a[..., :3][near[0], near[1]] for a in (face, tone))
        flip = face[..., 2] < .5; face[flip] = 1 - face[flip]
        small = lambda a: np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((SIZE, SIZE), Image.Resampling.BOX if px == int(px) else Image.Resampling.LANCZOS))
        x, y = n % 4 * SIZE, n // 4 * SIZE
        for c, a in enumerate((face[..., 0], face[..., 1], tone[..., 0])): sheet[y:y + SIZE, x:x + SIZE, c] = small(a)
        for c, a in enumerate((np.clip(dist * .5 + .5, 0, 1), tone[..., 1], tone[..., 2])): sheet[y + 2 * SIZE:y + 3 * SIZE, x:x + SIZE, c] = small(a)
        print(kind, 'covers %.2f' % solid.mean())
    im = Image.fromarray((np.clip(sheet, 0, 1) * 255 + .5).astype(np.uint8))
    im.save(out, quality=86, method=6); im.save(os.path.join(folder, 'hojas.png')); print(out, os.path.getsize(out) // 1024, 'KB')


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    draw(a[1], a[2:]) if a[0] == 'draw' else pack(a[1], a[2])
