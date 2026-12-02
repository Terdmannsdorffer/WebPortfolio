"""build_scenes.py: the data the live scenes 2 to 5 need beyond the heart's dots.

  python tools/build_scenes.py        (after build_heart_points.py and bake_posters.py)

Writes public/data/scenes.json and public/data/motion.bin.

  fibres  the spacing of the dots along each trail (they flow along the trail by that much)
  motion  the cine MRI of public/media as material points: a grid of dots laid on the frame
          where the left ventricle is fullest, carried frame to frame by Farneback optical flow
          over the one cardiac cycle the clip holds, with the closing error spread over the
          cycle so it loops; each dot's brightness is read where it is in each frame. Plus the
          map from image pixels to the four-chamber plane in the heart's frame, and the dots
          that draw comets (the ones that move most, spaced apart).
  drain   the collocation grid the dots land on, laid out as in the PINN poster, and the size
          of each grid dot in that poster (its residual), so the landing hands over to the
          poster without a jump.

motion.bin (gzip): u16 restU[N], u16 restV[N] (image px x 8), then for each of F frames
i8 dx[N], i8 dy[N], i8 dlum[N]: the change from the previous frame (the first frame's from rest
and from 0), displacement in half pixels and brightness in 1/255, each wrapped to 8 bits.
"""
import gzip
import json
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bake_posters as bp  # noqa: E402  (the same plane, camera keys and PINN run as the posters)

ROOT = bp.ROOT
DATA = ROOT / "public" / "data"
FRAMES_OUT = 16                         # of the clip's 50, after smoothing; interpolated live
HARMONICS = 5                           # the cycle's motion kept to its first five harmonics
PITCH = 3.6                             # image pixels between MRI dots


def bilinear(img, x, y):
    h, w = img.shape[:2]
    x = np.clip(x, 0, w - 1.001)
    y = np.clip(y, 0, h - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - x0, y - y0
    a = img[y0, x0] * (1 - fx)[..., None] if img.ndim == 3 else img[y0, x0] * (1 - fx)
    b = img[y0, x0 + 1] * fx[..., None] if img.ndim == 3 else img[y0, x0 + 1] * fx
    c = img[y0 + 1, x0] * (1 - fx)[..., None] if img.ndim == 3 else img[y0 + 1, x0] * (1 - fx)
    d = img[y0 + 1, x0 + 1] * fx[..., None] if img.ndim == 3 else img[y0 + 1, x0 + 1] * fx
    wy = fy[..., None] if img.ndim == 3 else fy
    return (a + b) * (1 - wy) + (c + d) * wy


def to_image(points):
    """Heart-frame points on the four-chamber plane -> image pixels (inverse of bake_posters.img_to_plane)."""
    O = bp.img_to_plane(np.array([[0.0, 0.0]]))[0]
    U = bp.img_to_plane(np.array([[1.0, 0.0]]))[0] - O
    V = bp.img_to_plane(np.array([[0.0, 1.0]]))[0] - O
    B = np.stack([U, V], 1)
    uv, *_ = np.linalg.lstsq(B, (points - O).T, rcond=None)
    return uv.T


def heart_mask(P0):
    """0..1 per grid point: inside the convex outline of the mesh's cut, with a soft 10 px edge."""
    from scipy.spatial import ConvexHull
    e1, e2, n, c = bp.plane_basis()
    P = bp.d["P"]
    near = np.abs((P - c) @ n) < 0.012
    flat = P[near] - np.outer((P[near] - c) @ n, n)
    uv = to_image(flat)
    hull = uv[ConvexHull(uv).vertices].astype(np.int32)
    m = np.zeros((414, 458), np.uint8)
    cv2.fillConvexPoly(m, hull, 255)
    dist = cv2.distanceTransform(m, cv2.DIST_L2, 5)
    xi = np.clip(np.round(P0[:, 0]).astype(int), 0, 457)
    yi = np.clip(np.round(P0[:, 1]).astype(int), 0, 413)
    return np.clip(dist[yi, xi] / 10.0, 0, 1)


def motion():
    frames = bp.mri_frames()
    n = len(frames)
    box = (slice(120, 250), slice(230, 370))
    lv = np.array([f[box].mean() for f in frames])
    ed = int(np.argmax(lv))
    order = [(ed + k) % n for k in range(n)]                  # one cycle, starting full
    u8 = [(frames[i] * 255).astype(np.uint8) for i in order]

    # the grid on the full frame, inside a soft ellipse, where there is something to draw
    us, vs = np.meshgrid(np.arange(4, 454, PITCH), np.arange(4, 410, PITCH))
    P0 = np.stack([us.ravel(), vs.ravel()], 1).astype(np.float64)
    # only inside the heart: the mesh's own cross-section on the four-chamber plane, mapped back
    # into the image, so the slice fills the cut heart and nothing of the chest around it
    edge = heart_mask(P0)
    keep = edge > 0
    P0, edge = P0[keep], edge[keep]

    # carry the points through the cycle
    tracks = [P0.copy()]
    P = P0.copy()
    for k in range(n):
        a, b = u8[k], u8[(k + 1) % n]
        flow = cv2.calcOpticalFlowFarneback(a, b, None, 0.5, 4, 15, 5, 7, 1.5, 0)
        P = P + bilinear(flow, P[:, 0], P[:, 1])
        tracks.append(P.copy())
    T = np.stack(tracks)                                      # (n + 1, N, 2); T[n] should equal T[0]
    close = T[n] - T[0]
    w = (np.arange(n + 1) / n)[:, None, None]
    T = T - w * close[None]                                   # spread the drift so the loop closes
    T = T[:n]

    lum = np.stack([bilinear(frames[order[k]], T[k, :, 0], T[k, :, 1]) for k in range(n)])
    lum = lum * edge[None]
    alive = lum.max(0) > 0.08
    T, lum, P0 = T[:, alive], lum[:, alive], P0[alive]

    # optical flow jitters frame to frame; a heartbeat is smooth: keep the cycle's first harmonics
    # (which also makes the loop seamless), then sample FRAMES_OUT frames of it
    def lowpass(a):
        f = np.fft.rfft(a, axis=0)
        f[HARMONICS + 1:] = 0
        tt = np.arange(FRAMES_OUT) / FRAMES_OUT * n
        k = np.arange(f.shape[0])
        basis = np.exp(2j * np.pi * np.outer(tt, k) / n)
        wgt = np.where(k == 0, 1.0, 2.0)
        if n % 2 == 0:
            wgt[-1] = 1.0
        return np.real(np.tensordot(basis * wgt, f, axes=(1, 0))) / n
    disp = lowpass(T - P0[None])
    lum = np.clip(lowpass(lum), 0, 1)
    # and tissue moves together: smooth each frame's displacement over its neighbours (a Gaussian
    # of about two grid steps, normalised over the dots that exist), so dots don't clump into streaks
    from scipy.ndimage import gaussian_filter
    col = np.round((P0[:, 0] - 4) / PITCH).astype(int)
    row = np.round((P0[:, 1] - 4) / PITCH).astype(int)
    shape = (row.max() + 1, col.max() + 1)
    mask = np.zeros(shape)
    mask[row, col] = 1
    wsum = gaussian_filter(mask, 2.5)
    for k in range(FRAMES_OUT):
        for c_ in range(2):
            g = np.zeros(shape)
            g[row, col] = disp[k, :, c_]
            disp[k, :, c_] = (gaussian_filter(g, 2.5) / np.maximum(wsum, 1e-6))[row, col]
    # each dot's brightness, read from the clip where the dot now is
    edge_a = edge[alive]
    for k in range(FRAMES_OUT):
        fi = order[int(round(k / FRAMES_OUT * n)) % n]
        lum[k] = bilinear(frames[fi], P0[:, 0] + disp[k, :, 0], P0[:, 1] + disp[k, :, 1]) * edge_a
    print(f"motion: {len(P0)} dots, {FRAMES_OUT} frames, ED at clip frame {ed}, "
          f"closing error median {np.median(np.linalg.norm(close[alive], axis=1)):.2f} px, "
          f"max displacement {np.abs(disp).max():.1f} px")
    dq = np.clip(np.round(disp * 2), -127, 127).astype(np.int16)
    lq = np.round(lum * 255).astype(np.int16)
    raw = (np.round(P0[:, 0] * 8).astype(np.uint16).tobytes() + np.round(P0[:, 1] * 8).astype(np.uint16).tobytes())
    prev_d, prev_l = np.zeros_like(dq[0]), np.zeros_like(lq[0])
    wrap = lambda a: (((a + 128) % 256) - 128).astype(np.int8)  # noqa: E731
    for k in range(FRAMES_OUT):
        raw += wrap(dq[k, :, 0] - prev_d[:, 0]).tobytes() + wrap(dq[k, :, 1] - prev_d[:, 1]).tobytes() + wrap(lq[k] - prev_l).tobytes()
        prev_d, prev_l = dq[k], lq[k]
    gz = gzip.compress(raw, compresslevel=9, mtime=0)
    (DATA / "motion.bin").write_bytes(gz)
    print(f"wrote motion.bin: {len(gz) / 1024:.0f} KB gzip")

    # comets: the dots that travel furthest over the cycle, at most one per 26 px cell
    amp = np.linalg.norm(disp, axis=2).max(0)
    cells = {}
    for i in np.argsort(-amp):
        if amp[i] < 5.0:
            break
        key = (int(P0[i, 0] // 26), int(P0[i, 1] // 26))
        if key not in cells:
            cells[key] = int(i)
    comets = sorted(cells.values())

    # image px -> heart frame: an affine map on the four-chamber plane
    O = bp.img_to_plane(np.array([[0.0, 0.0]]))[0]
    U = bp.img_to_plane(np.array([[1.0, 0.0]]))[0] - O
    V = bp.img_to_plane(np.array([[0.0, 1.0]]))[0] - O
    e1, e2, nrm, c = bp.plane_basis()
    r = lambda v: [round(float(x), 6) for x in v]  # noqa: E731
    return {
        "file": "motion.bin", "bytes": len(gz), "dots": int(len(P0)), "frames": FRAMES_OUT, "pitch": PITCH,
        "origin": r(O), "u": r(U), "v": r(V), "normal": r(nrm), "centre": r(c),
        "comets": comets,
        "credit": "MRI: Doregan, Wikimedia Commons, CC BY-SA 4.0",
    }


def drain():
    res, u, sl, steps, loss = bp.pinn_run()
    out = {}
    for name, (nx, nt), box in (("desktop", (bp.NX, bp.NT), [0.42, 0.94, 0.30, 0.86]),
                                ("mobile", (bp.NX_M, bp.NT_M), [0.08, 0.92, 0.16, 0.58])):
        r_ = res
        if name == "mobile":
            ix = np.round(np.linspace(0, bp.NX - 1, nx)).astype(int)
            it = np.round(np.linspace(0, bp.NT - 1, nt)).astype(int)
            r_ = res[np.ix_(it, ix)]
        s = np.clip((np.log10(np.abs(r_) + 1e-9) + 3.5) / 2.5, 0.0, 1.0)   # rows: t = 0 first
        W, H = bp.STORY[name]
        out[name] = {"nx": nx, "nt": nt, "poster": [W, H], "box": box,
                     "size": np.round(s * 255).astype(int).ravel().tolist()}
    print(f"drain: grid sizes from the PINN run (step {steps}, loss {loss:.2e})")
    return out


def main():
    scenes = {
        "note": "Written by tools/build_scenes.py. Units: the heart frame of heart/manifest.json.",
        "fibres": {"spacing": round(1.0 / bp.MMPU, 6)},      # trails carry a dot every ~1 mm
        "motion": motion(),
        "drain": drain(),
    }
    (DATA / "scenes.json").write_text(json.dumps(scenes, separators=(",", ":")), encoding="utf-8")
    print("wrote scenes.json")


if __name__ == "__main__":
    main()
