"""build_heart_points.py: the site's dots, from the average four-chamber heart of
Rodero et al. 2021 (PLOS Comput Biol, doi 10.1371/journal.pcbi.1008851; mesh on
Zenodo 4593739, CC BY 4.0).

That mesh was built for electro-mechanics simulation, so besides its tetrahedra it
carries a rule-based fibre direction per element (+80 deg at the endocardium to
-60 deg at the epicardium) and universal ventricular coordinates per point
(Z apex->base, RHO endo->epi, PHI around, V left/right). This script turns it into:

  public/data/heart/p030.bin  surface dots 0 .. ~30k     (phones, and everyone's first frame)
  public/data/heart/p080.bin  surface dots ~30k .. ~80k  (desktops; phones only if fast)
  public/data/heart/p200.bin  surface dots ~80k .. ~200k (desktops, on idle)
  public/data/heart/wall.bin  dot trails along the fibres of the left-ventricular free wall (scene 3)
  public/data/heart/occluder.bin  a decimated surface, drawn depth-only so back dots are hidden
  public/data/heart/manifest.json  counts, layouts, the frame, anatomy, the helix-angle table

The surface levels are nested: dots are chosen by a maximal Poisson-disk selection
at three radii, each level keeping every dot of the one before, so any prefix of the
buffer is itself evenly spread and an upgrade downloads only the new dots.

Encoding (all little-endian), per level, dots sorted along a Morton curve:
  planar fields: x, y, z as int16 deltas along the curve (zig-zag, split into low and
  high byte planes); nx, ny and fx, fy as int8 octahedral pairs (normal, fibre);
  label as uint8 (bits 0-4 region id, bit 7 set on the cavity side of a wall).
  Each file is gzip-compressed; the page inflates it with DecompressionStream because
  Cloudflare does not compress application/octet-stream.

usage:
  python tools/build_heart_points.py tools/.cache/rodero/average.tar.gz
  python tools/build_heart_points.py <average.vtk | average.tar.gz | npy cache dir> [--out public/data/heart]
  v3, M5.4, atlas mode (any other heart of the atlas, for the plates; the hero's data is untouched):
  python tools/build_heart_points.py data-raw/atlas/ct/01/01.vtk --atlas --out data-raw/atlas-dots/ct01 --label "CT case 01"
    turns the heart into the average's frame (apex to base along the same axis, the right ventricle
    on the same side, the same mid-point), uses one scale for every atlas heart (--unit-mm) so
    their sizes compare, skips the fibre trails and helix, and leaves the poster cache alone.
"""
import argparse
import gzip
import json
import re
import struct
import tarfile
import time
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parent.parent
T0 = time.time()
RNG = np.random.default_rng(1669)          # Lower's year; any fixed seed would do


def log(*a):
    print(*a, f"[{time.time() - T0:.1f}s]", flush=True)


LV, RV, LA, RA = 1, 2, 3, 4                 # tags in the Rodero meshes
# Only the four chambers are named; the mesh's other tags (vessels, valve planes, rings) keep their numbers.
NAMES = {1: "left ventricle", 2: "right ventricle", 3: "left atrium", 4: "right atrium"}


# ---------------------------------------------------------------- read
def read_vtk(path):
    """Legacy ASCII VTK unstructured grid -> dict of arrays (points, tets, cell and point data)."""
    txt = open(path, "r", errors="ignore").read()
    heads = [(m.start(), m.group(1), m.group(0)) for m in
             re.finditer(r"^(POINTS|CELLS|CELL_TYPES|CELL_DATA|POINT_DATA|SCALARS|VECTORS|LOOKUP_TABLE)\b[^\n]*", txt, re.M)]
    heads.append((len(txt), "END", ""))

    def body(i):
        return txt[txt.index("\n", heads[i][0]) + 1:heads[i + 1][0]]

    def nums(s, dtype):
        return np.fromstring(s, dtype=dtype, sep=" ")       # text mode: fast and lean on 190 MB

    a, cur = {}, None
    for i, (_, kind, line) in enumerate(heads[:-1]):
        p = line.split()
        if kind == "POINTS":
            a["pts"] = nums(body(i), np.float64)[:int(p[1]) * 3].reshape(-1, 3)
        elif kind == "CELLS":
            a["tets"] = nums(body(i), np.int64)[:int(p[2])].reshape(int(p[1]), 5)[:, 1:].astype(np.int32)
        elif kind in ("CELL_DATA", "POINT_DATA"):
            cur = ("cell_" if kind == "CELL_DATA" else "pt_", int(p[1]))
        elif kind == "SCALARS":
            j = i + 1 if heads[i + 1][1] == "LOOKUP_TABLE" else i
            a[cur[0] + p[1].replace(".dat", "").lower()] = nums(body(j), np.float32)[:cur[1]]
        elif kind == "VECTORS":
            a[cur[0] + p[1].lower()] = nums(body(i), np.float32)[:cur[1] * 3].reshape(-1, 3)
        elif kind == "LOOKUP_TABLE" and cur and heads[i - 1][1] not in ("SCALARS",):
            # UVCs in these files are LOOKUP_TABLE blocks under POINT_DATA, in the order rho, phi, Z, V
            name = p[1].lower()
            a[cur[0] + name] = nums(body(i), np.float32)[:cur[1]]
    return a


def load(src: Path):
    """Arrays from a .vtk, an average.tar.gz (extracted and cached as .npy) or an .npy cache dir."""
    if src.is_dir():
        return {f.stem: np.load(f) for f in src.glob("*.npy")}
    if src.suffixes[-2:] == [".tar", ".gz"]:
        cache = src.parent / "npy"
        if cache.is_dir() and any(cache.glob("*.npy")):
            return load(cache)
        with tarfile.open(src) as tf:
            members = [m for m in tf.getmembers() if m.name.lower().endswith(".vtk")]
            log("archive holds", [m.name for m in tf.getmembers()][:12])
            vtk = members[0]
            tf.extract(vtk, src.parent, filter="data")
        a = read_vtk(src.parent / vtk.name)
        cache.mkdir(exist_ok=True)
        for k, v in a.items():
            np.save(cache / f"{k}.npy", v)
        return a
    return read_vtk(src)


# ---------------------------------------------------------------- geometry helpers
def boundary_surface(pts, tets, tag):
    """Faces used by exactly one tetrahedron, oriented away from it."""
    f_idx = np.array([[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]])
    faces = tets[:, f_idx].reshape(-1, 3)
    face_tet = np.repeat(np.arange(len(tets)), 4)
    face_opp = np.tile(np.array([3, 2, 1, 0]), len(tets))
    key = np.sort(faces, axis=1)
    order = np.lexsort((key[:, 2], key[:, 1], key[:, 0]))
    ks = key[order]
    eq = (ks[1:] == ks[:-1]).all(1)
    sel = order[~(np.r_[False, eq] | np.r_[eq, False])]
    bf, btet = faces[sel].copy(), face_tet[sel]
    p0, p1, p2 = pts[bf[:, 0]], pts[bf[:, 1]], pts[bf[:, 2]]
    flip = (np.cross(p1 - p0, p2 - p0) * (pts[tets[btet, face_opp[sel]]] - p0)).sum(1) > 0
    bf[flip] = bf[flip][:, [0, 2, 1]]
    return bf, btet


def oct_encode(v):
    """Unit vectors -> int8 octahedral pairs."""
    v = v / np.maximum(np.abs(v).sum(1, keepdims=True), 1e-12)
    x, y, z = v[:, 0], v[:, 1], v[:, 2]
    sx, sy = np.where(x >= 0, 1.0, -1.0), np.where(y >= 0, 1.0, -1.0)
    ox = np.where(z < 0, (1 - np.abs(y)) * sx, x)
    oy = np.where(z < 0, (1 - np.abs(x)) * sy, y)
    return np.round(np.clip(ox, -1, 1) * 127).astype(np.int8), np.round(np.clip(oy, -1, 1) * 127).astype(np.int8)


def morton_order(q):
    """Order int16 positions along a 3D Morton curve (10 bits per axis)."""
    u = ((q.astype(np.int32) + 32768) >> 6).astype(np.uint64)      # 10 bits each

    def spread(x):
        x = (x | (x << np.uint64(16))) & np.uint64(0x030000FF)
        x = (x | (x << np.uint64(8))) & np.uint64(0x0300F00F)
        x = (x | (x << np.uint64(4))) & np.uint64(0x030C30C3)
        x = (x | (x << np.uint64(2))) & np.uint64(0x09249249)
        return x
    code = spread(u[:, 0]) | (spread(u[:, 1]) << np.uint64(1)) | (spread(u[:, 2]) << np.uint64(2))
    return np.argsort(code, kind="stable")


def zigzag_planes(q):
    """int16 column -> delta along the array, wrapped to int16, zig-zagged to uint16, then
    [low bytes | high bytes]. The wrap matters: neighbours on the Morton curve can be more
    than 32767 apart, and the decoder's running sum is taken modulo 2^16, so it lands back
    on the exact int16 value."""
    d = np.diff(q.astype(np.int32), prepend=0)
    d = ((d + 32768) % 65536) - 32768
    z = ((d << 1) ^ (d >> 31)).astype(np.uint32) & 0xFFFF
    return (z & 0xFF).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()


def mis_select(P, N, prio, alive, r, normal_dot=0.0):
    """Maximal Poisson-disk subset by parallel local maxima of a random priority.
    Points with prio > 1 are already chosen and always win. Neighbours whose normals
    disagree (opposite sides of a thin wall) don't block each other."""
    tree = cKDTree(P)
    pairs = tree.query_pairs(r, output_type="ndarray")
    i, j = pairs[:, 0], pairs[:, 1]
    keep = (N[i] * N[j]).sum(1) > normal_dot
    i, j = i[keep], j[keep]
    alive = alive.copy()
    chosen = np.zeros(len(P), bool)
    while alive.any():
        m = alive[i] & alive[j]
        ii, jj = i[m], j[m]
        nb = np.full(len(P), -1.0)
        np.maximum.at(nb, ii, prio[jj])
        np.maximum.at(nb, jj, prio[ii])
        win = alive & (prio > nb)
        chosen |= win
        kill = win.copy()
        kill[jj[win[ii]]] = True
        kill[ii[win[jj]]] = True
        alive &= ~kill
    return chosen


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src", type=Path)
    ap.add_argument("--out", type=Path, default=ROOT / "public" / "data" / "heart")
    ap.add_argument("--levels", type=int, nargs=3, default=[30000, 80000, 200000])
    ap.add_argument("--occluder-tris", type=int, default=6000)
    ap.add_argument("--wall-seeds", type=int, default=720)
    ap.add_argument("--wall-phone", type=int, default=12000)
    ap.add_argument("--atlas", action="store_true")
    ap.add_argument("--ref", type=Path, default=ROOT / "public" / "data" / "heart" / "manifest.json")
    ap.add_argument("--unit-mm", type=float, default=84.0)    # the average's 64.7, with room for the largest hearts
    ap.add_argument("--label", default="")
    args = ap.parse_args()
    out = args.out
    out.mkdir(parents=True, exist_ok=True)

    A = load(args.src)
    log("arrays:", sorted(A.keys()))
    pts, tets = A["pts"].astype(np.float64), A["tets"].astype(np.int64)
    tag = A["cell_id"].astype(np.int32)
    fib = A["cell_fibres"].astype(np.float64)
    fib /= np.maximum(np.linalg.norm(fib, axis=1, keepdims=True), 1e-12)
    Z, RHO, PHI, V = A["pt_z"], A["pt_rho"], A.get("pt_phi"), A["pt_v"]
    valid = (Z > -1) & (RHO > -1)                   # -10 marks points outside the ventricles
    log("mesh", len(pts), "points", len(tets), "tets; tags", np.unique(tag).tolist())

    # ------------------------------------------------ surface, frame, anatomy
    bf, btet = boundary_surface(pts, tets, tag)
    btag = tag[btet]
    p0, p1, p2 = pts[bf[:, 0]], pts[bf[:, 1]], pts[bf[:, 2]]
    cr = np.cross(p1 - p0, p2 - p0)
    area = 0.5 * np.linalg.norm(cr, axis=1)
    fn = cr / np.maximum(2 * area[:, None], 1e-12)
    log("surface", len(bf), "triangles,", round(area.sum() / 100, 1), "cm^2")

    used = np.unique(bf)
    lo, hi = pts[used].min(0), pts[used].max(0)
    centre = (lo + hi) / 2
    scale = float((hi - lo).max() / 2)              # mm per frame unit

    def frame(X):
        return (X - centre) / scale

    def landmarks():
        lv_pts = valid & (V < 0)
        apex = pts[lv_pts][np.argmin(Z[lv_pts] + 0.2 * (1 - RHO[lv_pts]))]
        base = pts[lv_pts & (Z > 0.95)].mean(0)
        centroid = {t: pts[np.unique(tets[tag == t])].mean(0) for t in (LV, RV, LA, RA)}
        return apex, base, centroid
    apex, base, centroid = landmarks()

    if args.atlas:
        # one rigid turn and shift into the average's frame, then the average's frame with a
        # common scale: apex-to-base on the average's axis, the right ventricle toward its side
        ref = json.loads(args.ref.read_text(encoding="utf-8"))
        rc, rs = np.array(ref["frame"]["centreMm"]), ref["frame"]["mmPerUnit"]
        ra = ref["anatomy"]
        r_apex, r_base = np.array(ra["apex"]) * rs + rc, np.array(ra["base"]) * rs + rc
        r_axis = np.array(ra["axis"]); r_rv = -np.array(ra["freeWall"])

        def basis(ax, rv):
            ax = ax / np.linalg.norm(ax)
            rv = rv - (rv @ ax) * ax
            rv /= np.linalg.norm(rv)
            return np.stack([ax, rv, np.cross(ax, rv)])
        ax0 = (base - apex) / np.linalg.norm(base - apex)
        B = basis(ax0, centroid[RV] - centroid[LV])
        Rm = basis(r_axis, r_rv).T @ B                    # maps this heart's axes onto the average's
        m0, m1 = (apex + base) / 2, (r_apex + r_base) / 2
        pts = (pts - m0) @ Rm.T + m1
        fib = fib @ Rm.T
        p0, p1, p2 = pts[bf[:, 0]], pts[bf[:, 1]], pts[bf[:, 2]]
        fn = fn @ Rm.T
        apex, base, centroid = landmarks()
        centre, scale = rc, float(args.unit_mm)
        ext = np.abs(frame(pts[used])).max()
        log(f"atlas: aligned to the average; extent {ext:.3f} of the frame at {scale} mm per unit")
        if ext > 1:
            log("atlas: WARNING, the heart leaves the frame; raise --unit-mm")

    axis = (base - apex) / np.linalg.norm(base - apex)
    length = float(np.linalg.norm(base - apex))
    ra_surf = used[np.isin(used, np.unique(bf[btag == RA]))]
    sa = pts[ra_surf][np.argmax((pts[ra_surf] - apex) @ axis)]   # top of the right atrium
    log("long axis", axis.round(3).tolist(), "length", round(length, 1), "mm")

    # ------------------------------------------------ candidates on the surface
    total = int(args.levels[-1] * 6)
    face = RNG.choice(len(bf), size=total, p=area / area.sum())
    r1, r2 = RNG.random(total), RNG.random(total)
    s = np.sqrt(r1)
    b0, b1, b2 = 1 - s, s * (1 - r2), s * r2
    P = b0[:, None] * p0[face] + b1[:, None] * p1[face] + b2[:, None] * p2[face]
    Nn = fn[face]
    Fb = fib[btet[face]]
    Ft = Fb - (Fb * Nn).sum(1, keepdims=True) * Nn                # fibre in the tangent plane
    Ft /= np.maximum(np.linalg.norm(Ft, axis=1, keepdims=True), 1e-9)
    tags = btag[face]

    vids = bf[face]
    rho_v = np.where(valid[vids], RHO[vids], np.nan)
    with np.errstate(all="ignore"):
        cnt = (~np.isnan(rho_v)).sum(1)
        rho_c = np.where(cnt > 0, np.nansum(rho_v, 1) / np.maximum(cnt, 1), np.nan)
    cavity = np.zeros(total, bool)
    ven = np.isin(tags, [LV, RV])
    cavity[ven] = np.nan_to_num(rho_c[ven], nan=1.0) < 0.5
    for t in (LA, RA):
        m = tags == t
        cavity[m] = ((centroid[t] - P[m]) * Nn[m]).sum(1) > 0
    region_ids = {int(t): i for i, t in enumerate(sorted(np.unique(tag).tolist()))}
    label = np.array([region_ids[int(t)] for t in tags], dtype=np.uint8) | (cavity.astype(np.uint8) << 7)

    # ------------------------------------------------ nested Poisson-disk levels
    A_tot = float(area.sum())
    prio = RNG.random(total)
    chosen = np.zeros(total, bool)
    order = []
    bounds = []
    for k, target in enumerate(args.levels):
        n_cand = min(total, target * 6)
        cand = np.zeros(total, bool)
        cand[:n_cand] = True
        cand |= chosen
        idx = np.where(cand)[0]
        r = np.sqrt(0.62 * A_tot / target)
        for attempt in range(4):
            pr = np.where(chosen[idx], 2.0, prio[idx])
            got = mis_select(P[idx], Nn[idx], pr, np.ones(len(idx), bool), r)
            n_got = int(got.sum())
            if abs(n_got - target) / target < 0.03:
                break
            r *= np.sqrt(n_got / target)
        new = idx[got & ~chosen[idx]]
        chosen[new] = True
        qn = np.round(frame(P[new]) * 32767).astype(np.int16)
        new = new[morton_order(qn)]
        order.append(new)
        bounds.append(int(sum(len(o) for o in order)))
        log(f"level {k}: radius {r:.3f} mm, {n_got} dots in total ({len(new)} new)")

    # ------------------------------------------------ write the levels
    manifest_levels = []
    for k, sel in enumerate(order):
        q = np.clip(np.round(frame(P[sel]) * 32767), -32767, 32767).astype(np.int16)
        nx, ny = oct_encode(Nn[sel])
        fx, fy = oct_encode(Ft[sel])
        raw = (zigzag_planes(q[:, 0]) + zigzag_planes(q[:, 1]) + zigzag_planes(q[:, 2])
               + nx.tobytes() + ny.tobytes() + fx.tobytes() + fy.tobytes() + label[sel].tobytes())
        name = f"p{args.levels[k] // 1000:03d}.bin"
        gz = gzip.compress(raw, compresslevel=9, mtime=0)
        (out / name).write_bytes(gz)
        manifest_levels.append({"file": name, "count": len(sel), "first": bounds[k] - len(sel),
                                "rawBytes": len(raw), "bytes": len(gz)})
        log(f"wrote {name}: {len(sel)} dots, {len(raw) / 1024:.0f} KB raw, {len(gz) / 1024:.0f} KB gzip")

    # ------------------------------------------------ helix angle, measured from the field
    # Over the left-ventricular free wall only (the septum blends both ventricles' fibres
    # and would mix two populations), against local axes: radial = grad rho (endo -> epi),
    # longitudinal = grad Z with its radial part removed, circumferential = their cross product.
    rv_dir = centroid[RV] - centroid[LV]
    rv_dir -= (rv_dir @ axis) * axis
    rv_dir /= np.linalg.norm(rv_dir)
    lv_t = np.where(tag == LV)[0]
    tv = tets[lv_t]
    ok = valid[tv].all(1)
    lv_t, tv = lv_t[ok], tv[ok]
    tp = pts[tv]
    M = tp[:, 1:] - tp[:, :1]
    good = np.abs(np.linalg.det(M)) > 1e-9
    lv_t, tv, tp, M = lv_t[good], tv[good], tp[good], M[good]
    tc = tp.mean(1)
    radial = tc - centroid[LV]
    radial -= (radial @ axis)[:, None] * axis
    side = (radial / np.maximum(np.linalg.norm(radial, axis=1, keepdims=True), 1e-9)) @ rv_dir
    zt = Z[tv].mean(1)
    fw = (side < -0.35) & (zt > 0.2) & (zt < 0.8)
    lv_t, tv, M = lv_t[fw], tv[fw], M[fw]

    def tet_grad(vals):
        d = vals[:, 1:] - vals[:, :1]
        return np.linalg.solve(M, d[..., None])[..., 0]
    g_r = tet_grad(RHO[tv].astype(np.float64))
    e_rad = g_r / np.maximum(np.linalg.norm(g_r, axis=1, keepdims=True), 1e-12)
    g_z = tet_grad(Z[tv].astype(np.float64))
    g_z -= (g_z * e_rad).sum(1, keepdims=True) * e_rad
    e_long = g_z / np.maximum(np.linalg.norm(g_z, axis=1, keepdims=True), 1e-12)
    e_circ = np.cross(e_long, e_rad)
    f = fib[lv_t]
    a = np.degrees(np.arctan2((f * e_long).sum(1), (f * e_circ).sum(1)))
    a = (a + 80) % 180 - 80                                       # a fibre is a line; fold to [-80, 100)
    rho_t = RHO[tv].mean(1)
    if np.median(a[rho_t < 0.15]) < 0:                            # the inside reads positive by convention
        a = -a
        a = (a + 80) % 180 - 80
    bins = np.linspace(0, 1, 21)
    helix = []
    for b in bins:
        m = np.abs(rho_t - b) < 0.04
        helix.append(float(np.median(a[m])) if m.sum() > 50 else None)
    fit = np.polyfit(rho_t, a, 1)                                 # deg = fit[1] + fit[0] * rho
    log("helix angle (free wall), endo -> epi:", [round(h) if h is not None else None for h in helix[::2]],
        f"linear fit {fit[1]:.1f} -> {fit[1] + fit[0]:.1f} deg")

    # ------------------------------------------------ wall trails (scene 3)
    if args.atlas:
        return write_atlas(args, out, frame, pts, used, bf, manifest_levels, region_ids, apex, base, axis, length,
                           centroid, sa, centre, scale, A_tot)
    vent = np.isin(tag, [LV])
    cent = pts[tets[vent]].mean(1)
    F = fib[vent]
    tree = cKDTree(cent)
    spacing = float(np.median(tree.query(cent[RNG.choice(len(cent), 4000, replace=False)], k=2)[0][:, 1]))
    h, stop, max_steps = 0.5, 2.2 * spacing, 400
    vpts = np.where(valid & (V < 0))[0]
    ptree = cKDTree(pts[vpts])
    # the lateral free wall: away from the septum (the RV side), between a fifth and four fifths of the way up
    rv_dir = centroid[RV] - centroid[LV]
    rv_dir -= (rv_dir @ axis) * axis
    rv_dir /= np.linalg.norm(rv_dir)
    _, near = ptree.query(cent)
    cz, crho = Z[vpts[near]], RHO[vpts[near]]
    radial = cent - centroid[LV]
    radial -= (radial @ axis)[:, None] * axis
    side = (radial / np.maximum(np.linalg.norm(radial, axis=1, keepdims=True), 1e-9)) @ rv_dir
    in_sector = (side < -0.35) & (cz > 0.2) & (cz < 0.8)
    sector = np.where(in_sector)[0]
    n_seeds = args.wall_seeds
    seed_t = RNG.choice(sector, size=min(len(sector), n_seeds * 4), replace=False)
    layer = np.clip((crho[seed_t] * 8).astype(int), 0, 7)
    seed_t = np.concatenate([seed_t[layer == k][:n_seeds // 8] for k in range(8)])
    seeds = cent[seed_t]

    def trace(sign):
        Pp = seeds.copy()
        D = F[tree.query(Pp)[1]] * sign
        outp = [Pp.copy()]
        alive = np.ones(len(Pp), bool)
        for _ in range(max_steps):
            idx = np.where(alive)[0]
            if not len(idx):
                break
            dist, j = tree.query(Pp[idx])
            f1 = F[j] * np.sign((F[j] * D[idx]).sum(1, keepdims=True) + 1e-9)
            dist2, j2 = tree.query(Pp[idx] + 0.5 * h * f1)
            f2 = F[j2] * np.sign((F[j2] * f1).sum(1, keepdims=True) + 1e-9)
            okk = (dist < stop) & (dist2 < stop) & ((f2 * D[idx]).sum(1) > 0.5) & in_sector[j2]
            alive[idx[~okk]] = False
            idx = idx[okk]
            Pp[idx] += h * f2[okk]
            D[idx] = f2[okk]
            outp.append(np.where(alive[:, None], Pp, np.nan))
        return np.stack(outp, 1)

    fwd, bwd = trace(1.0), trace(-1.0)
    lines = []
    for i in range(len(seeds)):
        a_ = fwd[i][~np.isnan(fwd[i][:, 0])]
        b_ = bwd[i][~np.isnan(bwd[i][:, 0])]
        L = np.concatenate([b_[::-1], a_[1:]])
        if len(L) * h < 10:
            continue
        lines.append(L[::2])                                      # a dot every ~1 mm
    RNG.shuffle(lines)
    wp = np.concatenate(lines)
    wt = np.concatenate([np.gradient(l, axis=0) for l in lines])
    wt /= np.maximum(np.linalg.norm(wt, axis=1, keepdims=True), 1e-9)
    _, near = ptree.query(wp)
    wrho = RHO[vpts[near]]
    counts = np.cumsum([len(l) for l in lines])
    phone_lines = int(np.searchsorted(counts, args.wall_phone)) + 1
    phone_count = int(counts[min(phone_lines, len(counts)) - 1])
    wall_files = []
    for name, a0, a1 in (("wall-a.bin", 0, phone_count), ("wall-b.bin", phone_count, len(wp))):
        qw = np.clip(np.round(frame(wp[a0:a1]) * 32767), -32767, 32767).astype(np.int16)
        tx, ty = oct_encode(wt[a0:a1])
        raw = (zigzag_planes(qw[:, 0]) + zigzag_planes(qw[:, 1]) + zigzag_planes(qw[:, 2])
               + tx.tobytes() + ty.tobytes() + np.round(np.clip(wrho[a0:a1], 0, 1) * 255).astype(np.uint8).tobytes())
        gz = gzip.compress(raw, compresslevel=9, mtime=0)
        (out / name).write_bytes(gz)
        wall_files.append({"file": name, "count": a1 - a0, "first": a0, "bytes": len(gz)})
        log(f"wrote {name}: {a1 - a0} dots, {len(gz) / 1024:.0f} KB gzip")
    log(f"wall: {len(lines)} trails, {len(wp)} dots ({phone_count} on phones)")

    # ------------------------------------------------ occluder mesh
    import fast_simplification
    SV = pts[used]
    remap = np.full(len(pts), -1)
    remap[used] = np.arange(len(used))
    SF = remap[bf]
    red = max(0.0, 1.0 - args.occluder_tris / len(SF))
    V2, F2 = fast_simplification.simplify(SV.astype(np.float32), SF.astype(np.int32), target_reduction=red)
    V2, F2 = np.asarray(V2, np.float64), np.asarray(F2, np.int64)
    qv = np.clip(np.round(frame(V2) * 32767), -32767, 32767).astype("<i2")
    occ = struct.pack("<II", len(V2), len(F2)) + qv.tobytes() + F2.astype("<u2").tobytes()
    gz = gzip.compress(occ, compresslevel=9, mtime=0)
    (out / "occluder.bin").write_bytes(gz)
    log(f"wrote occluder.bin: {len(V2)} verts, {len(F2)} tris, {len(gz) / 1024:.0f} KB gzip")

    # ------------------------------------------------ manifest
    fr = lambda X: [round(float(v), 5) for v in frame(np.asarray(X))]
    manifest = {
        "version": 1,
        "source": {
            "mesh": "Average four-chamber heart, Rodero et al. 2021, PLOS Comput Biol, doi:10.1371/journal.pcbi.1008851",
            "data": "https://doi.org/10.5281/zenodo.4593739",
            "licence": "CC BY 4.0",
            "changes": "Boundary surface resampled into Poisson-disk dots; fibres traced into streamlines; quantised.",
            "built": "tools/build_heart_points.py",
        },
        "frame": {"centreMm": [round(float(v), 3) for v in centre], "mmPerUnit": round(scale, 4),
                  "note": "positions are int16 / 32767 in this frame (bounding box centred, half-extent 1)"},
        "surface": {
            "levels": manifest_levels,
            "fields": ["x:i16 zigzag-delta lo/hi planes", "y:i16 ...", "z:i16 ...",
                       "nx:i8", "ny:i8", "fx:i8", "fy:i8", "label:u8"],
            "label": {"regionMask": 31, "cavityBit": 128,
                      "regions": {str(i): {"tag": t, "name": NAMES.get(t, f"tag {t}")} for t, i in region_ids.items()}},
            "phone": manifest_levels[0]["count"],
        },
        "wall": {"files": wall_files, "count": int(len(wp)), "phoneCount": phone_count, "trails": len(lines),
                 "fields": ["x:i16 zigzag-delta lo/hi planes", "y:i16 ...", "z:i16 ...", "tx:i8", "ty:i8", "rho:u8"]},
        "occluder": {"file": "occluder.bin", "verts": int(len(V2)), "tris": int(len(F2)),
                     "layout": "u32 nV, u32 nT, i16 x nV*3, u16 x nT*3"},
        "anatomy": {"apex": fr(apex), "base": fr(base), "axis": [round(float(v), 5) for v in axis],
                    "lengthMm": round(length, 2), "lv": fr(centroid[LV]), "rv": fr(centroid[RV]),
                    "la": fr(centroid[LA]), "ra": fr(centroid[RA]), "sinusNode": fr(sa),
                    "freeWall": [round(float(v), 5) for v in -rv_dir]},
        "helix": {"rho": [round(float(b), 3) for b in bins], "deg": [None if v is None else round(v, 1) for v in helix],
                  "fit": {"endo": round(float(fit[1]), 1), "epi": round(float(fit[1] + fit[0]), 1)},
                  "note": "median helix angle of the left-ventricular free wall's fibres at each transmural depth (rho 0 = inside, the endocardium); the mesh's rule sets +80 inside and -60 outside"},
        "areaCm2": round(A_tot / 100, 1),
    }
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1), encoding="utf-8")
    log("wrote manifest.json")

    # cache everything the poster baker needs, unquantised
    np.savez_compressed(ROOT / "tools" / ".cache" / "heart_points.npz",
                        P=frame(P[np.concatenate(order)]), N=Nn[np.concatenate(order)],
                        F=Ft[np.concatenate(order)], label=label[np.concatenate(order)],
                        bounds=np.array(bounds), wall=frame(wp), wall_t=wt, wall_rho=wrho,
                        occ_v=frame(V2), occ_f=F2, apex=frame(apex), axis=axis, base=frame(base),
                        lv=frame(centroid[LV]), rv=frame(centroid[RV]), free_wall=-rv_dir)


def occluder(pts, used, bf, frame, out, tris):
    import fast_simplification
    SV = pts[used]
    remap = np.full(len(pts), -1)
    remap[used] = np.arange(len(used))
    SF = remap[bf]
    red = max(0.0, 1.0 - tris / len(SF))
    V2, F2 = fast_simplification.simplify(SV.astype(np.float32), SF.astype(np.int32), target_reduction=red)
    V2, F2 = np.asarray(V2, np.float64), np.asarray(F2, np.int64)
    qv = np.clip(np.round(frame(V2) * 32767), -32767, 32767).astype("<i2")
    occ = struct.pack("<II", len(V2), len(F2)) + qv.tobytes() + F2.astype("<u2").tobytes()
    (out / "occluder.bin").write_bytes(gzip.compress(occ, compresslevel=9, mtime=0))
    return len(V2), len(F2)


def write_atlas(args, out, frame, pts, used, bf, levels, region_ids, apex, base, axis, length, centroid, sa,
                centre, scale, A_tot):
    """Atlas mode's manifest: the surface levels, the occluder and the anatomy; no trails, no helix."""
    nv, nt = occluder(pts, used, bf, frame, out, args.occluder_tris)
    rv_dir = centroid[RV] - centroid[LV]
    rv_dir -= (rv_dir @ axis) * axis
    rv_dir /= np.linalg.norm(rv_dir)
    fr = lambda X: [round(float(v), 5) for v in frame(np.asarray(X))]
    manifest = {
        "version": 1,
        "source": {"mesh": f"{args.label or args.src.stem}, Rodero et al. 2021, PLOS Comput Biol, doi:10.1371/journal.pcbi.1008851",
                   "data": "https://doi.org/10.5281/zenodo." + ("4593739" if "ssm" in args.src.parts else "4590294"),
                   "licence": "CC BY 4.0",
                   "changes": "Turned into the average heart's frame; boundary surface resampled into Poisson-disk dots; quantised.",
                   "built": "tools/build_heart_points.py --atlas"},
        "frame": {"centreMm": [round(float(v), 3) for v in centre], "mmPerUnit": round(scale, 4),
                  "note": "the average heart's frame, at the atlas's common scale"},
        "surface": {"levels": levels,
                    "label": {"regionMask": 31, "cavityBit": 128,
                              "regions": {str(i): {"tag": t, "name": NAMES.get(t, f"tag {t}")} for t, i in region_ids.items()}},
                    "phone": levels[0]["count"]},
        "wall": {"files": [], "count": 0, "phoneCount": 0, "trails": 0},
        "occluder": {"file": "occluder.bin", "verts": nv, "tris": nt},
        "anatomy": {"apex": fr(apex), "base": fr(base), "axis": [round(float(v), 5) for v in axis],
                    "lengthMm": round(length, 2), "lv": fr(centroid[LV]), "rv": fr(centroid[RV]),
                    "la": fr(centroid[LA]), "ra": fr(centroid[RA]), "sinusNode": fr(sa),
                    "freeWall": [round(float(v), 5) for v in -rv_dir]},
        "areaCm2": round(A_tot / 100, 1),
    }
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1), encoding="utf-8")
    log("wrote", out / "manifest.json")


if __name__ == "__main__":
    main()
