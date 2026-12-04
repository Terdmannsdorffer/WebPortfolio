"""Atlas plates (v3, M5.4): print material from the Rodero et al. 2021 atlas (CC BY 4.0).

  python tools/plates.py sections      short-axis sections of the average heart, as SVG
  python tools/plates.py population    the 19 CT hearts in a 5x4 grid (from captured frames)
  python tools/plates.py modes         modes 1 and 2 at -2 SD, the average, +2 SD (from captured frames)
  python tools/plates.py web           both again without words, smaller, for the site (its captions are HTML)

The hearts themselves are drawn by the site (capture mode, scripts/capture.mjs, with
--mesh <id> --ground paper: ink dots on paper); this script lays the frames out and writes the
captions. The sections are computed here, from the mesh: the outline of the ventricles' walls
where the long-axis coordinate Z crosses 0.25, 0.5 and 0.75, as ink dots, and the fibres of the
wall at that level projected into the section's plane, as short dashes (a dash is short where the
fibre leaves the plane: the helix angle, seen end on).

Not pyvista (the build prompt names it): the mesh reader in build_heart_points.py already reads
these files, and nothing here needs a renderer.
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_heart_points import LV, RV, boundary_surface, read_vtk  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
ATLAS = ROOT / "data-raw" / "atlas"
FRAMES = ROOT / "media" / "raw" / "frames"
OUT = ROOT / "public" / "media" / "plates"
TOK = json.loads((ROOT / "design" / "tokens.json").read_text(encoding="utf-8"))
COL = {k: v["$value"] for k, v in TOK["color"].items() if isinstance(v, dict) and "$value" in v}


def cached(vtk: Path):
    """The mesh's arrays, cached as .npz beside it (reading the text VTK takes about a minute)."""
    npz = vtk.with_suffix(".npz")
    if npz.exists():
        return dict(np.load(npz))
    a = read_vtk(vtk)
    np.savez(npz, **a)
    return a


# ---------------------------------------------------------------- sections
def sections(levels=(0.25, 0.5, 0.75), dot_mm=1.1, grid_mm=2.6, dash_mm=2.2):
    a = cached(ATLAS / "ssm" / "average.vtk")
    pts, tets = a["pts"].astype(np.float64), a["tets"].astype(np.int64)
    tag = a["cell_id"].astype(np.int32)
    fib = a["cell_fibres"].astype(np.float64)
    fib /= np.maximum(np.linalg.norm(fib, axis=1, keepdims=True), 1e-12)
    Z, RHO, V = a["pt_z"], a["pt_rho"], a["pt_v"]
    valid = (Z > -1) & (RHO > -1)

    # the long axis, as build_heart_points measures it: apex to the centre of the base
    lv_pts = valid & (V < 0)
    apex = pts[lv_pts][np.argmin(Z[lv_pts] + 0.2 * (1 - RHO[lv_pts]))]
    base = pts[lv_pts & (Z > 0.95)].mean(0)
    axis = (base - apex) / np.linalg.norm(base - apex)
    lv_c = pts[np.unique(tets[tag == LV])].mean(0)
    rv_c = pts[np.unique(tets[tag == RV])].mean(0)
    e1 = rv_c - lv_c
    e1 -= (e1 @ axis) * axis
    e1 /= np.linalg.norm(e1)                          # toward the right ventricle: left on the page
    e2 = np.cross(axis, e1)

    bf, btet = boundary_surface(pts, tets, tag)
    vent_f = bf[np.isin(tag[btet], [LV, RV]) & valid[bf].all(1)]
    vent_t = np.where(np.isin(tag, [LV, RV]) & valid[tets].all(1))[0]

    panels = []
    for z0 in levels:
        # the outline: where each ventricular surface triangle's edges cross Z = z0
        zf = Z[vent_f]
        segs = []
        for tri, zz in zip(vent_f[(zf.min(1) < z0) & (zf.max(1) > z0)], zf[(zf.min(1) < z0) & (zf.max(1) > z0)]):
            cut = []
            for i, j in ((0, 1), (1, 2), (2, 0)):
                if (zz[i] - z0) * (zz[j] - z0) < 0:
                    s = (z0 - zz[i]) / (zz[j] - zz[i])
                    cut.append(pts[tri[i]] + s * (pts[tri[j]] - pts[tri[i]]))
            if len(cut) == 2:
                segs.append(cut)
        segs = np.array(segs)
        centre = segs.reshape(-1, 3).mean(0)
        dots, carry = [], 0.0
        for p, q in segs:
            L = np.linalg.norm(q - p)
            s = dot_mm - carry
            while s <= L:
                dots.append(p + (q - p) * (s / L))
                s += dot_mm
            carry = (carry + L) % dot_mm
        dots = np.array(dots) - centre
        # thin the dots: no two closer than 0.8 of the spacing
        keep, seen = [], set()
        for k, d in enumerate(dots):
            key = (round(d @ e1 / (0.8 * dot_mm)), round(d @ e2 / (0.8 * dot_mm)))
            if key not in seen:
                seen.add(key)
                keep.append(k)
        uv_dots = np.stack([dots[keep] @ e1, dots[keep] @ e2], 1)

        # the fibres: tets of the wall crossing the level, one per grid cell of the section
        zt = Z[tets[vent_t]]
        cross = vent_t[(zt.min(1) < z0) & (zt.max(1) > z0)]
        c = pts[tets[cross]].mean(1) - centre
        uv = np.stack([c @ e1, c @ e2], 1)
        cell = np.floor(uv / grid_mm).astype(np.int64)
        _, first = np.unique(cell[:, 0] * 100003 + cell[:, 1], return_index=True)
        f = fib[cross[first]]
        f_uv = np.stack([f @ e1, f @ e2], 1)               # in the plane; its length is cos(out-of-plane angle)
        panels.append({"z": z0, "dots": uv_dots, "fib_at": uv[first], "fib": f_uv})
        print(f"Z = {z0}: {len(uv_dots)} outline dots, {len(first)} fibre dashes")

    write_sections_svg(panels, dot_mm, dash_mm)


def write_sections_svg(panels, dot_mm, dash_mm):
    ink, paper, muted = COL["ink"], COL["paper"], COL["muted"]
    ext = max(np.abs(np.concatenate([p["dots"] for p in panels])).max(), 1) * 1.08
    s = 150 / ext                                      # px per mm: each panel 300 px square
    W, pw, gap, top = 3 * 300 + 2 * 40 + 2 * 40, 300, 40, 40
    H = top + pw + 110
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" '
           f'role="img" aria-labelledby="sec-title sec-desc">',
           '<title id="sec-title">Three short-axis sections of the average heart</title>',
           '<desc id="sec-desc">The walls of both ventricles cut across at a quarter, half and three quarters of the way '
           'from apex to base, outlined in dots; short dashes show the direction of the muscle fibres in each cut.</desc>',
           f'<rect width="{W}" height="{H}" fill="{paper}"/>']
    r = 0.42 * dot_mm * s
    for k, p in enumerate(panels):
        ox, oy = 40 + k * (pw + gap) + pw / 2, top + pw / 2
        g = [f'<g transform="translate({ox:.1f} {oy:.1f})">']
        for u, v in p["dots"]:
            g.append(f'<circle cx="{-u * s:.1f}" cy="{-v * s:.1f}" r="{r:.2f}"/>')
        for (u, v), (fu, fv) in zip(p["fib_at"], p["fib"]):
            hx, hy = -fu * dash_mm * s / 2, -fv * dash_mm * s / 2
            if hx * hx + hy * hy < 0.25:                  # end on: a point would read as an outline dot
                continue
            x, y = -u * s, -v * s
            g.append(f'<line x1="{x - hx:.1f}" y1="{y - hy:.1f}" x2="{x + hx:.1f}" y2="{y + hy:.1f}"/>')
        g.append("</g>")
        out.append(f'<g fill="{ink}" stroke="{ink}" stroke-width="1.1" stroke-linecap="round">' + "".join(g) + "</g>")
        out.append(f'<text x="{ox - pw / 2:.1f}" y="{top + pw + 30}" fill="{ink}" font-family="Archivo, sans-serif" '
                   f'font-size="16">Z = {p["z"]:.2f}</text>')
    out.append(f'<text x="40" y="{H - 40}" fill="{muted}" font-family="Archivo, sans-serif" font-size="14">'
               'Short-axis sections of the average heart, apex to base; dashes are fibres in the plane of the cut.</text>')
    out.append(f'<text x="40" y="{H - 18}" fill="{muted}" font-family="Archivo, sans-serif" font-size="14">'
               'Average mesh, Rodero et al. 2021, CC BY 4.0.</text>')
    out.append("</svg>")
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / "sections.svg"
    path.write_text("\n".join(out), encoding="utf-8")
    print(path.relative_to(ROOT), round(path.stat().st_size / 1024), "KB")


# ---------------------------------------------------------------- frames into plates
def ffmpeg():
    import shutil
    for p in (shutil.which("ffmpeg"), Path.home() / "AppData/Local/Microsoft/WinGet/Links/ffmpeg.exe"):
        if p and Path(p).exists():
            return str(p)
    sys.exit("ffmpeg not found")


def frames_of(name):
    d = FRAMES / name
    fs = sorted(d.glob("*.png"))
    if not fs:
        sys.exit(f"no frames in {d}: capture them first (see the docstring)")
    return fs


def grid(names, cols, rows, cell, labels, caption, out_name, frame_count, fps=24, label_px=15):
    """Lays out frame k of every named capture in a grid, for each k; writes the first as a print
    plate (PNG and AVIF) and all of them as a looping MP4 (the site's version: its dots move)."""
    from PIL import Image, ImageDraw, ImageFont
    font = ImageFont.truetype(str(ROOT / "tools" / ".cache" / "fonts" / "archivo-100-400.ttf"), label_px)
    cap_font = ImageFont.truetype(str(ROOT / "tools" / ".cache" / "fonts" / "archivo-100-400.ttf"), label_px + 3)
    ink, muted = COL["ink"], COL["muted"]
    seqs = [frames_of(n) for n in names]
    n = min(frame_count, *(len(s) for s in seqs))
    W, H = cols * cell, rows * cell
    tmp = FRAMES / f"_{out_name}"
    tmp.mkdir(exist_ok=True)
    for k in range(n):
        img = Image.new("RGB", (W, H), COL["paper"])
        d = ImageDraw.Draw(img)
        for i, s in enumerate(seqs):
            x, y = (i % cols) * cell, (i // cols) * cell
            img.paste(Image.open(s[k]).convert("RGB").resize((cell, cell), Image.LANCZOS), (x, y))
            if labels:
                d.text((x + 12, y + cell - label_px - 12), labels[i], font=font, fill=muted)
        if caption:
            i = len(seqs)
            x, y = (i % cols) * cell + 16, (i // cols) * cell + 16
            words, lines = caption.split(), [""]
            for w_ in words:
                t = (lines[-1] + " " + w_).strip()
                if d.textlength(t, font=cap_font) > cell - 32 and lines[-1]:
                    lines.append(w_)
                else:
                    lines[-1] = t
            for j, ln in enumerate(lines):
                d.text((x, y + j * (label_px + 9)), ln, font=cap_font, fill=ink)
        img.save(tmp / f"{k + 1:04d}.png")
    OUT.mkdir(parents=True, exist_ok=True)
    first = Image.open(tmp / "0001.png")
    first.save(OUT / f"{out_name}.png", optimize=True)
    import subprocess
    subprocess.run(["node", "-e", f"require('sharp')('{(OUT / f'{out_name}.png').as_posix()}').avif({{quality:55}})"
                    f".toFile('{(OUT / f'{out_name}.avif').as_posix()}')"], check=True, cwd=ROOT)
    if n > 1:
        crf = 26
        while True:
            mp4 = OUT / f"{out_name}.mp4"
            subprocess.run([ffmpeg(), "-y", "-loglevel", "error", "-framerate", str(fps), "-i", str(tmp / "%04d.png"),
                            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", str(crf), "-preset", "slow",
                            "-movflags", "+faststart", "-an", str(mp4)], check=True)
            if mp4.stat().st_size <= 1.5e6 or crf >= 40:
                break
            crf += 2
        print(mp4.relative_to(ROOT), round(mp4.stat().st_size / 1024), "KB, crf", crf)
    for p in ("png", "avif"):
        f = OUT / f"{out_name}.{p}"
        print(f.relative_to(ROOT), round(f.stat().st_size / 1024), "KB")


CT = [f"{i:02d}" for i in range(1, 20)]


def population(frames=96):
    grid([f"atlas-ct{i}" for i in CT], 5, 4, 360, [f"CT {i}" for i in CT],
         "The 19 hearts behind the average. CT cohort, Rodero et al. 2021, CC BY 4.0.", "population", frames)


def modes(frames=96):
    names = ["mode1-2SD", "average", "mode1+2SD", "mode2-2SD", "average", "mode2+2SD"]
    labels = ["Mode 1, −2 SD", "Average", "Mode 1, +2 SD", "Mode 2, −2 SD", "Average", "Mode 2, +2 SD"]
    grid([f"atlas-{n}" for n in names], 3, 2, 360, labels, "", "modes", frames)


def web():
    """The site's versions: no words in the picture (at screen size they'd be too small to read;
    the page says them in HTML), scaled to the width they are shown at."""
    grid([f"atlas-ct{i}" for i in CT], 5, 4, 360, None, "", "population-web", 96)
    names = ["mode1-2SD", "average", "mode1+2SD", "mode2-2SD", "average", "mode2+2SD"]
    grid([f"atlas-{n}" for n in names], 3, 2, 360, None, "", "modes-web", 96)
    import subprocess
    for name, w in (("population-web", 1400), ("modes-web", 720)):
        tmp = FRAMES / f"_{name}"
        for crf in (28, 30, 32, 34):
            mp4 = OUT / f"{name}.mp4"
            subprocess.run([ffmpeg(), "-y", "-loglevel", "error", "-framerate", "24", "-i", str(tmp / "%04d.png"),
                            "-vf", f"scale={w}:-2:flags=lanczos", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", str(crf),
                            "-preset", "slow", "-movflags", "+faststart", "-an", str(mp4)], check=True)
            if mp4.stat().st_size <= (700e3 if w > 1000 else 160e3):
                break
        subprocess.run(["node", "-e", f"require('sharp')('{(tmp / '0001.png').as_posix()}').resize({w}).avif({{quality:55}})"
                        f".toFile('{(OUT / f'{name}.avif').as_posix()}')"], check=True, cwd=ROOT)
        (OUT / f"{name}.png").unlink(missing_ok=True)
        print(mp4.relative_to(ROOT), round(mp4.stat().st_size / 1024), "KB, crf", crf)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "sections":
        sections()
    elif cmd == "population":
        population()
    elif cmd == "modes":
        modes()
    elif cmd == "web":
        web()
    else:
        sys.exit(__doc__)
