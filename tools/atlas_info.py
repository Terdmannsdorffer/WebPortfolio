"""Print what is in the atlas meshes (v3, M5.1).

For every .vtk under data-raw/atlas (or the folders given): point count, cell count, the point and
cell fields, and the counts of each label in the cell tag field. The meshes are the Rodero et al.
2021 four-chamber hearts (CC BY 4.0): the statistical shape model's average and modes (Zenodo
4593739) and the 20 CT cases (Zenodo 4590294).

  python tools/atlas_info.py [dir-or-vtk ...]
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_heart_points import NAMES, read_vtk  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent


def describe(path: Path):
    a = read_vtk(path)
    n_pts, n_cells = len(a["pts"]), len(a.get("tets", []))
    print(f"{path.relative_to(ROOT) if path.is_relative_to(ROOT) else path}")
    print(f"  points {n_pts:,}  cells {n_cells:,}")
    for k, v in a.items():
        if k in ("pts", "tets"):
            continue
        kind = "point" if k.startswith("pt_") else "cell"
        shape = "x".join(map(str, v.shape))
        print(f"  {kind} field {k.split('_', 1)[1]:<12} {shape:<12} min {np.nanmin(v):.4g}  max {np.nanmax(v):.4g}")
    for k, v in a.items():
        # the tag field: whole numbers on cells
        if k.startswith("cell_") and v.ndim == 1 and np.all(v == np.round(v)):
            labels, counts = np.unique(v.astype(np.int64), return_counts=True)
            print(f"  labels in {k[5:]}:")
            for lab, c in zip(labels, counts):
                print(f"    {lab:>3} {c:>10,}  {NAMES.get(int(lab), '')}")


def main():
    args = [Path(p) for p in sys.argv[1:]] or [ROOT / "data-raw" / "atlas"]
    files = []
    for p in args:
        files += sorted(p.rglob("*.vtk")) if p.is_dir() else [p]
    if not files:
        sys.exit("no .vtk files found; see M5.1 in docs/BUILD_PROMPT_V3.md")
    for f in files:
        describe(f)


if __name__ == "__main__":
    main()
