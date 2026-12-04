"""Research figures in the site's style (v3, M5.7), with matplotlib.

  from figstyle import use, save   # use() before plotting, save(fig, name) to write the SVG
  python tools/figstyle.py         # draws the Carbopol size-against-accuracy figure

Archivo if its static cut is in tools/.cache/fonts (tools/build_og.py makes it), else the system
sans; no top or right spines; Ink lines and text; Plate for the main series; Accent only for
error; tick labels 12 px or more; SVG out, text kept as text.
"""
import csv
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib import font_manager  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
COL = {k: v["$value"] for k, v in json.loads((ROOT / "design" / "tokens.json").read_text(encoding="utf-8"))["color"].items()
       if isinstance(v, dict) and "$value" in v}
OUT = ROOT / "public" / "media" / "figures"
PX = 0.75                                               # points per CSS pixel (SVG at 96 dpi)


def use():
    family = "sans-serif"
    for f in sorted((ROOT / "tools" / ".cache" / "fonts").glob("archivo-*.ttf")):
        font_manager.fontManager.addfont(str(f))
        family = font_manager.FontProperties(fname=str(f)).get_name()
    plt.rcParams.update({
        "font.family": family, "font.size": 14 * PX,
        "svg.fonttype": "none",                          # text stays text (selectable, searchable)
        "axes.spines.top": False, "axes.spines.right": False,
        "axes.edgecolor": COL["ink"], "axes.labelcolor": COL["ink"], "axes.linewidth": 1,
        "axes.titlesize": 16 * PX, "axes.labelsize": 14 * PX, "axes.titlelocation": "left",
        "xtick.color": COL["ink"], "ytick.color": COL["ink"],
        "xtick.labelsize": 12 * PX, "ytick.labelsize": 12 * PX,
        "text.color": COL["ink"], "lines.color": COL["ink"], "lines.linewidth": 1.5,
        "axes.prop_cycle": matplotlib.cycler(color=[COL["plate"], COL["ink"], COL["muted"]]),
        "figure.facecolor": COL["paper"], "axes.facecolor": COL["paper"], "savefig.facecolor": COL["paper"],
        "legend.frameon": False, "axes.grid": False,
    })


def save(fig, name):
    OUT.mkdir(parents=True, exist_ok=True)
    p = OUT / f"{name}.svg"
    fig.savefig(p, format="svg", bbox_inches="tight", metadata={"Date": None})
    plt.close(fig)
    # a fallback stack: shown as an <img>, an SVG can't reach the page's web fonts
    svg = p.read_text(encoding="utf-8").replace("font-family: 'Archivo'", "font-family: Archivo, 'Helvetica Neue', Arial, sans-serif")
    p.write_text(svg, encoding="utf-8")
    print(p.relative_to(ROOT), round(p.stat().st_size / 1024), "KB")
    return p


def carbopol_size():
    """Model size against accuracy, every compressed model in the thesis's table. Two panels:
    flow direction, where compression costs little, and overall agreement with PIV, where it
    costs more. The original is the one labelled point."""
    rows = [r for r in csv.DictReader(l for l in open(ROOT / "tools" / "data" / "carbopol_compression.csv", encoding="utf-8")
                                      if not l.startswith("#"))]
    use()
    fig, axes = plt.subplots(1, 2, figsize=(880 * PX / 72, 380 * PX / 72), sharex=True)
    marks = {"original": "o", "pruned": "s", "quantized": "^", "distilled": "D"}
    names = {"original": "Original", "pruned": "Pruned", "quantized": "Quantized", "distilled": "Distilled"}
    for ax, key, title in ((axes[0], "directional", "Flow direction (%)"), (axes[1], "global", "Overall, against PIV (%)")):
        for fam, m in marks.items():
            sel = [r for r in rows if r["family"] == fam]
            ax.scatter([float(r["size_mb"]) for r in sel], [float(r[key]) for r in sel], marker=m, s=34,
                       color=COL["ink"] if fam == "original" else COL["plate"],
                       facecolors="none" if fam in ("pruned", "quantized") else None, linewidths=1.3,
                       label=names[fam], zorder=3)
        o = next(r for r in rows if r["family"] == "original")
        ax.annotate("original", (float(o["size_mb"]), float(o[key])), xytext=(0, -18), textcoords="offset points",
                    ha="center", fontsize=12 * PX)
        ax.set_xscale("log")
        ax.set_xlabel("Model size (MB)")
        ax.set_title(title)
        ax.set_ylim(0, 100)
        ax.set_xticks([10, 30, 100, 300], ["10", "30", "100", "300"])
    axes[0].legend(loc="lower right", handletextpad=0.3)
    fig.tight_layout(w_pad=3)
    return save(fig, "carbopol-size-accuracy")


def carbopol_piv():
    """The measured flow the network was checked against: averaged steady-state PIV in the L-pipe,
    2,602 vectors. Streamlines through the measured field only (interpolated on a grid, blanked
    farther than 1.5 spacings from any measurement, since the pipe is concave); line width grows
    with speed. The file is in image coordinates, so y and v are flipped."""
    import numpy as np
    from scipy.interpolate import griddata
    from scipy.spatial import cKDTree
    a = np.loadtxt(ROOT / "tools" / "data" / "carbopol_piv.csv", delimiter=",", comments="#", skiprows=2)
    x, y, u, v = a[:, 0] * 100, -a[:, 1] * 100, a[:, 2] * 1000, -a[:, 3] * 1000     # cm and mm/s, y up
    gx, gy = np.meshgrid(np.linspace(x.min(), x.max(), 240), np.linspace(y.min(), y.max(), 170))
    U = griddata((x, y), u, (gx, gy), method="linear")
    V = griddata((x, y), v, (gx, gy), method="linear")
    step = np.median(np.diff(np.unique(np.round(x, 2))))
    far = cKDTree(np.c_[x, y]).query(np.c_[gx.ravel(), gy.ravel()])[0].reshape(gx.shape) > 1.5 * step
    U[far] = np.nan; V[far] = np.nan
    S = np.hypot(U, V)
    use()
    fig, ax = plt.subplots(figsize=(560 * PX / 72, 420 * PX / 72))
    ax.streamplot(gx, gy, U, V, density=1.6, color=COL["plate"], linewidth=0.5 + 2.2 * np.nan_to_num(S) / np.nanmax(S),
                  arrowsize=0.7, broken_streamlines=True)
    ax.set_aspect("equal")
    ax.set_xlabel("x (cm)")
    ax.set_ylabel("y (cm)")
    ax.set_title("Measured flow (PIV), averaged at steady state")
    fig.tight_layout()
    return save(fig, "carbopol-piv-streamlines")


if __name__ == "__main__":
    import sys
    {"size": carbopol_size, "piv": carbopol_piv}.get(sys.argv[1] if len(sys.argv) > 1 else "size", carbopol_size)()
