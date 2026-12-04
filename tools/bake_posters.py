"""bake_posters.py: an AVIF halftone poster of every scene, from the same dots and
camera keys the live scene uses. The posters are what you see before the 3D arrives,
under reduced motion, and without WebGPU/WebGL.

  python tools/bake_posters.py            (after tools/build_heart_points.py)

Writes public/posters/<scene>-<desktop|mobile>.avif, public/data/camera.json and
src/data/posters.json (sizes, plus the real numbers shown beside two of the posters:
the helix angle at the poster's depth and the PINN run's step and loss).

Scenes:
  hero    the average heart, 3/4 view, halftone by N.L
  dive    close on the left-ventricular free wall, dots parting around the view axis
  fibres  inside that wall: dots along the fibre streamlines
  motion  the four-chamber plane: a cine MRI redrawn in dots, optical-flow arrows
  drain   the dots falling; the collocation set landing on its grid
  pinn    a PINN for Burgers' equation; dot size = |PDE residual| at each point
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
from halftone import (COL, ROOT, Canvas, camera, hex_rgb, light_dir, orbit, project,  # noqa: E402
                      save_avif, shade_surface)

OUT = ROOT / "public" / "posters"
DATA = ROOT / "public" / "data"
RNG = np.random.default_rng(1860)            # Pettigrew's year

d = np.load(ROOT / "tools" / ".cache" / "heart_points.npz")
M = json.loads((DATA / "heart" / "manifest.json").read_text(encoding="utf-8"))
MMPU = M["frame"]["mmPerUnit"]
BOUNDS = d["bounds"]
RADII_MM = [1.387, 0.844, 0.533]             # Poisson radii of the three levels (from the build log)
AXIS = d["axis"]
LVC, RVC = d["lv"], d["rv"]
FREE = d["free_wall"]
FREE = FREE - (FREE @ AXIS) * AXIS
FREE /= np.linalg.norm(FREE)
CIRC = np.cross(AXIS, FREE)

SIZES = {"desktop": (1400, 1240), "mobile": (720, 680)}
STORY = {"desktop": (1400, 900), "mobile": (720, 800)}
LEVEL = {"desktop": 1, "mobile": 0}
FONT_PATH = ROOT / "tools" / ".cache" / "fonts" / "archivo-static-400.ttf"


def level(bp):
    n = BOUNDS[LEVEL[bp]]
    return d["P"][:n], d["N"][:n], d["label"][:n], RADII_MM[LEVEL[bp]] / MMPU


def font(px):
    if not FONT_PATH.exists():
        from fontTools.ttLib import TTFont
        from fontTools.varLib import instancer
        f = instancer.instantiateVariableFont(TTFont(ROOT / "tools/.cache/fonts/Archivo[wdth,wght].ttf"),
                                              {"wdth": 100, "wght": 400})
        f.save(FONT_PATH)
    return ImageFont.truetype(str(FONT_PATH), px)


def cam_json(c):
    return {"pos": [round(float(v), 4) for v in c["pos"]], "target": [round(float(v), 4) for v in c["target"]],
            "up": [round(float(v), 4) for v in np.cross(c["r"], c["f"])], "fov": c["fov"]}


# ---------------------------------------------------------------- 1 hero
HERO_TARGET = np.array([0.0, 0.0, 0.04])


def hero_cam(bp):
    return camera(orbit(HERO_TARGET, 4.35 if bp == "desktop" else 4.2, 25, 14), HERO_TARGET)


def poster_hero(bp):
    W, H = SIZES[bp]
    P, N, _, spc = level(bp)
    cam = hero_cam(bp)
    sx, sy, z, r, vis = shade_surface(P, N, cam, W, H, spc, k=0.95, gamma=1.0, ambient=0.14)
    c = Canvas(W, H)
    c.dots(sx[vis], sy[vis], r[vis])
    return c.image(), cam


# ---------------------------------------------------------------- 2 dive
def wall_point(rho_target, z_frac=0.5):
    """A point in the LV free wall at depth rho, half-way up."""
    w, wr = d["wall"], d["wall_rho"]
    rel = w - LVC
    along = rel @ AXIS
    lo, hi = np.percentile(along, 15), np.percentile(along, 85)
    a_t = lo + (hi - lo) * z_frac
    m = (np.abs(wr - rho_target) < 0.04) & (np.abs(along - a_t) < 0.08) & ((rel @ FREE) > 0)
    return w[m].mean(0)


def dive_cam():
    epi = wall_point(0.97)
    pos = epi + FREE * 0.42 + AXIS * 0.04
    return camera(pos, epi - FREE * 0.1, up=AXIS, fov=40)


def poster_dive(bp):
    W, H = STORY[bp]
    P, N, _, spc = level(bp)
    cam = dive_cam()
    sx, sy, z, r, vis = shade_surface(P, N, cam, W, H, spc, k=0.95, gamma=1.0, ambient=0.14)
    vis &= z > 0.05
    # the dots part around the camera's path: pushed away from the centre of the view
    cx, cy = W * (0.62 if bp == "desktop" else 0.5), H * (0.45 if bp == "desktop" else 0.32)
    dx, dy = sx - cx, sy - cy
    dist = np.hypot(dx, dy) + 1e-6
    R0 = min(W, H) * 0.2                                     # d' = sqrt(d^2 + R0^2): a clean opening, no pile-up
    d2 = np.sqrt(dist ** 2 + R0 ** 2)
    sx, sy = cx + dx / dist * d2, cy + dy / dist * d2
    r = r * np.clip(dist / d2, 0.55, 1)
    c = Canvas(W, H)
    c.dots(sx[vis], sy[vis], r[vis])
    return c.image(), cam


# ---------------------------------------------------------------- 3 fibres
FIBRE_RHO = 0.42


def helix_at(rho):
    xs = np.array(M["helix"]["rho"])
    ys = np.array([np.nan if v is None else v for v in M["helix"]["deg"]])
    ok = ~np.isnan(ys)
    return float(np.interp(rho, xs[ok], ys[ok]))


def fibres_cam():
    """Just outside the left ventricle's free wall, looking in. The wall is ~10 mm thick, so a
    camera literally inside it would see a 2 mm patch; instead the layers above the current
    depth are peeled away (the live scene does the same), and the depth moves from the outside
    of the wall to the inside. Screen right is circumferential, screen up is toward the base."""
    epi, mid = wall_point(0.97), wall_point(FIBRE_RHO)
    return camera(epi + FREE * 0.85 + AXIS * 0.05, mid, up=AXIS, fov=40)


def poster_fibres(bp):
    W, H = STORY[bp]
    cam = fibres_cam()
    n = M["wall"]["phoneCount"] if bp == "mobile" else len(d["wall"])
    Pw, Rw = d["wall"][:n], d["wall_rho"][:n]
    sx, sy, z, focal = project(Pw, cam, W, H)
    depth = FIBRE_RHO - Rw                                    # > 0: deeper than the current layer
    vis = (depth > -0.035) & (depth < 0.16)
    r = (0.38 / MMPU) * focal / np.maximum(z, 1e-3) * (1.0 if bp == "desktop" else 1.15)
    r *= np.clip(1.0 - depth / 0.16, 0.22, 1.0)               # deeper layers smaller
    order = np.argsort(-depth)                                # deepest first, the current layer on top
    c = Canvas(W, H)
    c.dots(sx[order][vis[order]], sy[order][vis[order]], r[order][vis[order]])
    return c.image(), cam


# ---------------------------------------------------------------- 4 motion
MRI = ROOT / "media" / "mri-4ch.mp4"
APEX_IMG, BASE_IMG = np.array([375.0, 100.0]), np.array([195.0, 220.0])   # landmarks in the 458x414 frames
RV_IMG_DIR = np.array([-0.55, -0.83])


def mri_frames():
    cap = cv2.VideoCapture(str(MRI))
    frames = []
    while True:
        ok, f = cap.read()
        if not ok:
            break
        frames.append(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255)
    return frames


def plane_basis():
    e1 = AXIS
    e2 = (RVC - LVC) - ((RVC - LVC) @ AXIS) * AXIS
    e2 /= np.linalg.norm(e2)
    n = np.cross(e1, e2)
    if n @ np.array([0.0, -1.0, 0.0]) < 0:                   # make the normal face the front (anterior)
        n = -n
    c = (LVC + RVC) / 2
    return e1, e2, n, c


def img_to_plane(uv):
    e1, e2, n, c = plane_basis()
    i1 = (BASE_IMG - APEX_IMG) / np.linalg.norm(BASE_IMG - APEX_IMG)
    i2 = RV_IMG_DIR - (RV_IMG_DIR @ i1) * i1
    i2 /= np.linalg.norm(i2)
    apex = d["apex"] - ((d["apex"] - c) @ n) * n
    k = (np.linalg.norm(d["base"] - d["apex"])) / np.linalg.norm(BASE_IMG - APEX_IMG)
    du = uv - APEX_IMG
    return apex + np.outer(du @ i1 * k, e1) + np.outer(du @ i2 * k, e2)


def motion_cam():
    e1, e2, n, c = plane_basis()
    pos = c + n * 3.3 + AXIS * 0.7 - e2 * 0.8
    return camera(pos, c + AXIS * 0.05, up=AXIS, fov=30)


def motion_data():
    frames = mri_frames()
    box = (slice(120, 250), slice(230, 370))                 # inside the left ventricle's cavity
    lv_mean = np.array([f[box].mean() for f in frames])
    ed, es = int(np.argmax(lv_mean)), int(np.argmin(lv_mean))
    a = (frames[ed] * 255).astype(np.uint8)
    b = (frames[es] * 255).astype(np.uint8)
    flow = cv2.calcOpticalFlowFarneback(a, b, None, 0.5, 4, 21, 6, 7, 1.5, 0)
    return frames, ed, es, flow


def poster_motion(bp):
    W, H = STORY[bp]
    P, N, L, spc = level(bp)
    cam = motion_cam()
    e1, e2, n, c = plane_basis()
    front = (P - c) @ n > 0.0
    sx, sy, z, r, vis = shade_surface(P, N, cam, W, H, spc, k=0.95, gamma=1.0, ambient=0.14)
    vis &= ~front
    frames, ed, es, flow = motion_data()
    img = frames[ed]
    pitch = 4.0 if bp == "desktop" else 5.5                  # image pixels between plane dots
    us, vs = np.meshgrid(np.arange(80, 420, pitch), np.arange(50, 330, pitch))
    uv = np.stack([us.ravel(), vs.ravel()], 1)
    lum = img[uv[:, 1].astype(int), uv[:, 0].astype(int)]
    # a soft elliptical edge so the slice doesn't end in a hard rectangle
    e = ((uv[:, 0] - 255) / 165) ** 2 + ((uv[:, 1] - 185) / 135) ** 2
    lum *= np.clip((1.0 - e) * 5, 0, 1)
    Q = img_to_plane(uv)
    qx, qy, qz, focal = project(Q, cam, W, H)
    q_spacing = pitch * np.linalg.norm(img_to_plane(np.array([[0.0, 0.0]]))[0] - img_to_plane(np.array([[1.0, 0.0]]))[0])
    qr = 0.5 * q_spacing * focal / qz * np.sqrt(np.clip(lum * 1.25 - 0.08, 0, 1)) * 1.05
    # arrows: displacement from end-diastole to end-systole, a comet of dots each
    step = 20
    gu, gv = np.meshgrid(np.arange(110, 420, step), np.arange(60, 330, step))
    g = np.stack([gu.ravel(), gv.ravel()], 1).astype(float)
    fl = flow[g[:, 1].astype(int), g[:, 0].astype(int)]
    mag = np.linalg.norm(fl, axis=1)
    inside = (((g[:, 0] - 260) / 150) ** 2 + ((g[:, 1] - 180) / 120) ** 2) < 1
    keep = inside & (mag > 1.2)
    g, fl, mag = g[keep], fl[keep], mag[keep]
    c_ = Canvas(W, H)
    # the far half of the heart, then the slice, then the arrows
    c_.dots(sx[vis], sy[vis], r[vis])
    c_.dots(qx, qy, qr * 0.92, color="halftone")
    gain = 2.4
    unit = (W / 1400) * (2.4 if bp == "desktop" else 3.2)
    comet = list(zip((0.0, 0.25, 0.5, 0.75, 1.0), (0.9, 1.1, 1.35, 1.65, 2.1)))
    pts_ = []
    for t, rad in comet:
        A = img_to_plane(g + fl * gain * t) + n * 0.01
        ax, ay, _, _ = project(A, cam, W, H)
        pts_.append((ax, ay, np.full(len(A), rad * unit)))
    for ax, ay, rr in pts_:                                   # knock the slice out under each arrow
        c_.dots(ax, ay, rr + unit * 1.3, color="plate")
    for ax, ay, rr in pts_:
        c_.dots(ax, ay, rr, color="ice")
    return c_.image(), cam, {"ed": ed, "es": es, "frames": len(frames), "arrows": int(len(g))}


# ---------------------------------------------------------------- 6 pinn (before 5: the drain lands on its grid)
NX, NT = 64, 32
NX_M, NT_M = 48, 24
NU = 0.02


def pinn_run(steps=1500, seed=0):
    """Burgers u_t + u u_x = nu u_xx on x in [-1, 1], t in [0, 1]; u(x, 0) = -sin(pi x), u(+-1, t) = 0.
    A 2-20-20-20-1 tanh network trained with Adam on the collocation grid. Returns the residual
    and u on the grid, the step and the loss."""
    import torch
    torch.manual_seed(seed)
    dev = "cuda" if torch.cuda.is_available() else "cpu"
    net = torch.nn.Sequential(torch.nn.Linear(2, 20), torch.nn.Tanh(), torch.nn.Linear(20, 20), torch.nn.Tanh(),
                              torch.nn.Linear(20, 20), torch.nn.Tanh(), torch.nn.Linear(20, 1)).to(dev)
    xs = torch.linspace(-1, 1, NX, device=dev)
    ts = torch.linspace(0, 1, NT, device=dev)
    X, T = torch.meshgrid(xs, ts, indexing="xy")
    xt = torch.stack([X.ravel(), T.ravel()], 1).requires_grad_(True)
    x0 = torch.stack([xs, torch.zeros_like(xs)], 1)
    u0 = -torch.sin(np.pi * xs)
    tb = torch.cat([torch.stack([-torch.ones_like(ts), ts], 1), torch.stack([torch.ones_like(ts), ts], 1)])
    opt = torch.optim.Adam(net.parameters(), lr=3e-3)

    def residual():
        u = net(xt)
        g = torch.autograd.grad(u.sum(), xt, create_graph=True)[0]
        ux, ut = g[:, :1], g[:, 1:]
        uxx = torch.autograd.grad(ux.sum(), xt, create_graph=True)[0][:, :1]
        return ut + u * ux - NU * uxx, u

    loss_v = None
    for _ in range(steps):
        opt.zero_grad()
        res, _ = residual()
        loss = (res ** 2).mean() + ((net(x0)[:, 0] - u0) ** 2).mean() + (net(tb) ** 2).mean()
        loss.backward()
        opt.step()
        loss_v = float(loss)
    res, u = residual()
    xs_s = torch.linspace(-1, 1, 160, device=dev)
    sl = net(torch.stack([xs_s, torch.full_like(xs_s, 0.42)], 1))[:, 0]
    return (res.detach().cpu().numpy().reshape(NT, NX), u.detach().cpu().numpy().reshape(NT, NX),
            sl.detach().cpu().numpy(), steps, loss_v)


def grid_layout(W, H, nx, nt, bp):
    """Screen positions of the collocation grid inside the plate."""
    if bp == "desktop":
        x0, x1, y0, y1 = W * 0.42, W * 0.94, H * 0.30, H * 0.86
    else:
        x0, x1, y0, y1 = W * 0.08, W * 0.92, H * 0.16, H * 0.58
    gx = np.linspace(x0, x1, nx)
    gy = np.linspace(y1, y0, nt)                              # t = 0 at the bottom
    GX, GY = np.meshgrid(gx, gy)
    return GX, GY, (x1 - x0) / (nx - 1)


def poster_pinn(bp, run):
    W, H = STORY[bp]
    res, u, sl, steps, loss = run
    nx, nt = (NX, NT) if bp == "desktop" else (NX_M, NT_M)
    if bp == "mobile":                                        # same run, read at the phone's coarser grid
        ix = np.round(np.linspace(0, NX - 1, nx)).astype(int)
        it = np.round(np.linspace(0, NT - 1, nt)).astype(int)
        res = res[np.ix_(it, ix)]
    GX, GY, pitch = grid_layout(W, H, nx, nt, bp)
    lr = np.log10(np.abs(res) + 1e-9)
    s = np.clip((lr + 3.5) / 2.5, 0.0, 1.0)
    r = pitch * 0.5 * (0.16 + 0.84 * s) * 0.92
    c = Canvas(W, H)
    c.dots(GX.ravel(), GY.ravel(), r.ravel())
    # the current solution at t = 0.42, as a row of dots above the grid
    xs = np.linspace(GX.min(), GX.max(), len(sl))
    base = GY.min() - pitch * 4.2
    amp = pitch * 3.0
    c.dots(xs, base - sl * amp, np.full(len(sl), pitch * 0.2), color="ice")
    img = c.image()
    dr = ImageDraw.Draw(img)
    f = font(22 if bp == "desktop" else 18)
    ice = hex_rgb(COL["ice"])
    pad = pitch * 1.2
    dr.text((GX.min() - pad, GY.max()), "t = 0", font=f, fill=ice, anchor="rm")
    dr.text((GX.min() - pad, GY.min()), "t = 1", font=f, fill=ice, anchor="rm") if bp == "desktop" else None
    dr.text((GX.min(), GY.max() + pad), "x = −1", font=f, fill=ice, anchor="lt")
    dr.text((GX.max(), GY.max() + pad), "x = 1", font=f, fill=ice, anchor="rt")
    dr.text((GX.min(), base - amp - pad), "u(x, 0.42)", font=f, fill=ice, anchor="lb")
    return img


# ---------------------------------------------------------------- 5 drain
def poster_drain(bp):
    W, H = STORY[bp]
    P, N, _, spc = level(bp)
    cam = hero_cam(bp)
    hw, hh = (int(W * 0.6), int(H * 0.95)) if bp == "desktop" else (int(W * 0.95), int(H * 0.62))
    sx, sy, z, r, vis = shade_surface(P, N, cam, hw, hh, spc, k=0.95, gamma=1.0, ambient=0.14)
    ox, oy = (W * 0.36, -H * 0.12) if bp == "desktop" else (W * 0.03, -H * 0.06)
    sx, sy = sx + ox, sy + oy
    idx = np.where(vis)[0]
    nx, nt = (NX, NT) if bp == "desktop" else (NX_M, NT_M)
    GX, GY, pitch = grid_layout(W, H, nx, nt, bp)
    if bp == "desktop":
        GY = GY + H * 0.1
    else:
        GY = GY + H * 0.36
    land = RNG.choice(idx, size=min(nx * nt, len(idx)), replace=False)
    # nearest free cell for each landing dot, in order of when it lands (the lowest dots first)
    order = land[np.argsort(-sy[land])]
    cells = np.argsort(GX.ravel() + 0.0 * GY.ravel())
    cells = RNG.permutation(nx * nt)
    T = 0.8
    top, bot = sy[idx].min(), sy[idx].max()
    hgt = (bot - sy) / max(bot - top, 1)                      # 0 at the bottom of the heart, 1 at the top
    delay = hgt * 0.7 + RNG.random(len(P)) * 0.12
    tl = np.clip((T - delay) / 0.4, 0, 1)
    g = H * 1.6
    fx, fy = sx.copy(), sy + g * tl ** 2
    e = np.clip((tl[order] - 0.35) / 0.65, 0, 1)
    e = e * e * (3 - 2 * e)
    fx[order] = sx[order] * (1 - e) + GX.ravel()[cells] * e
    fy[order] = (sy[order] + g * tl[order] ** 2) * (1 - e) + GY.ravel()[cells] * e
    rr = r.copy()
    rr[order] = r[order] * (1 - e) + pitch * 0.3 * e
    c = Canvas(W, H)
    c.dots(fx[vis], fy[vis], rr[vis])
    return c.image(), {"landed": int(len(land)), "grid": [nx, nt]}


# ---------------------------------------------------------------- reduced motion: the colour change
def ice_variant(src, dst):
    """The same poster with its dots in Ice instead of Halftone: under reduced motion a tap on the
    heart swaps to it (a colour change, nothing moves)."""
    im = np.asarray(Image.open(src).convert("RGB"), float)
    plate, half, ice = (np.array(hex_rgb(COL[k]), float) for k in ("plate", "halftone", "ice"))
    t = np.clip(((im - plate) @ (half - plate)) / ((half - plate) @ (half - plate)), 0, 1)
    out = plate + t[..., None] * (ice - plate)
    return save_avif(Image.fromarray(out.astype(np.uint8)), dst)


# ---------------------------------------------------------------- main
def main():
    out = {"posters": {}, "numbers": {}}
    cams = {}
    run = pinn_run()
    res, u, sl, steps, loss = run
    out["numbers"]["pinn"] = {"step": steps, "loss": loss, "nu": NU, "grid": [NX, NT], "gridPhone": [NX_M, NT_M],
                              "net": "2-20-20-20-1 tanh, Adam 3e-3", "ic": "-sin(pi x)"}
    out["numbers"]["fibres"] = {"rho": FIBRE_RHO, "helix": round(helix_at(FIBRE_RHO))}
    for bp in ("desktop", "mobile"):
        for name, fn in (("hero", poster_hero), ("dive", poster_dive), ("fibres", poster_fibres),
                         ("motion", poster_motion), ("drain", poster_drain), ("pinn", None)):
            if name == "pinn":
                img = poster_pinn(bp, run)
            else:
                res_ = fn(bp)
                img = res_[0]
                if name in ("hero", "dive", "fibres", "motion") and bp == "desktop":
                    cams[name] = cam_json(res_[1])
                    # v3, M3.3: where the depth of field is sharp; the hero has none (the heart's centre)
                    if name in ("dive", "fibres", "motion"):
                        cams[name]["focus"] = cams[name]["target"]
                if name == "motion":
                    out["numbers"]["motion"] = res_[2]
                if name == "drain":
                    out["numbers"]["drain"] = res_[1]
            path = OUT / f"{name}-{bp}.avif"
            size = save_avif(img, path)
            entry = {"src": f"/posters/{name}-{bp}.avif", "width": img.width, "height": img.height, "bytes": size}
            if bp == "desktop":                               # a DPR-1 variant: desktop plates show ~800 CSS px
                small = img.resize((800, round(img.height * 800 / img.width)), Image.LANCZOS)
                save_avif(small, OUT / f"{name}-{bp}-800.avif")
                entry["small"] = f"/posters/{name}-{bp}-800.avif"
            out["posters"][f"{name}-{bp}"] = entry
            print(f"{path.relative_to(ROOT)}: {img.width}x{img.height}, {size / 1024:.1f} KB", flush=True)
    (DATA / "camera.json").write_text(json.dumps({"note": "Scene keys in the heart frame (see heart/manifest.json). "
                                                  "Authored in tools/bake_posters.py; M3 replaces the path with the Blender export.",
                                                  "keys": cams}, indent=1), encoding="utf-8")
    dst = ROOT / "src" / "data" / "posters.json"
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(json.dumps(out, indent=1), encoding="utf-8")
    print(json.dumps(out["numbers"], indent=1))


if __name__ == "__main__":
    if "--ice-only" in sys.argv:
        for f in ("hero-desktop", "hero-desktop-800", "hero-mobile"):
            print(f, ice_variant(OUT / f"{f}.avif", OUT / f"{f}-ice.avif"))
    else:
        main()
        for f in ("hero-desktop", "hero-desktop-800", "hero-mobile"):
            ice_variant(OUT / f"{f}.avif", OUT / f"{f}-ice.avif")
