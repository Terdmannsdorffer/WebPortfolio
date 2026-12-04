"""Build the site's one font file and its metric-matched fallbacks.

Input:  Archivo[wdth,wght].ttf from github.com/google/fonts (ofl/archivo), SIL OFL 1.1
Output: public/fonts/archivo-latin-var.woff2   (wdth 62-100, wght 200-600, Latin subset)
        public/fonts/archivo-poster-num.woff2   (static wdth 125, wght 850: the poster numeral's
                                                 glyphs only, digits, signs and the degree)
        src/styles/fonts.css                    (@font-face for Archivo and two Arial fallbacks)

The poster face joins the family 'Archivo' at font-stretch 125%, font-weight 850, so only text
set that wide and that heavy matches it, and the browser fetches it only when such text is shown.

The fallbacks are local Arial with size-adjust and ascent/descent/line-gap overrides,
so text set in the fallback occupies the same width and line box as Archivo:
  'Archivo Fallback'          matched to Archivo at wdth 100, wght 400 (body)
  'Archivo Display Fallback'  matched to Archivo at wdth 68,  wght 250 (display)

Usage:
  curl -L -o "tools/.cache/fonts/Archivo[wdth,wght].ttf" \
    "https://github.com/google/fonts/raw/main/ofl/archivo/Archivo%5Bwdth,wght%5D.ttf"
  python tools/build_fonts.py "tools/.cache/fonts/Archivo[wdth,wght].ttf"
"""
import sys
from pathlib import Path

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
OUT_FONT = ROOT / "public" / "fonts" / "archivo-latin-var.woff2"
OUT_POSTER = ROOT / "public" / "fonts" / "archivo-poster-num.woff2"
POSTER = {"wdth": 125, "wght": 850}
POSTER_TEXT = "0123456789+-\u2212\u00b0 .,"
OUT_CSS = ROOT / "src" / "styles" / "fonts.css"
ARIAL = Path("C:/Windows/Fonts/arial.ttf")

AXES = {"wdth": (62, 100), "wght": (200, 600)}

# Basic Latin, Latin-1 Supplement, general punctuation (dashes, quotes, ellipsis, thin
# space), superscripts and subscripts, minus, degree, multiplication, arrows used in
# demo labels, and the em/en dashes. Everything the copy uses, nothing else.
UNICODES = (
    list(range(0x20, 0x7F))
    + list(range(0xA0, 0x100))
    + list(range(0x2009, 0x200B))
    + list(range(0x2010, 0x2028))
    + [0x2030, 0x2032, 0x2033, 0x2039, 0x203A, 0x2044]
    + list(range(0x2070, 0x20A0))
    + [0x2212, 0x2215, 0x2248, 0x2260, 0x2264, 0x2265, 0x221E, 0x2202, 0x2207]
    + [0x0394, 0x03B1, 0x03BD, 0x03C0, 0x03C1, 0x03C6, 0x2190, 0x2191, 0x2192, 0x2193]
)
FEATURES = ["kern", "liga", "calt", "ccmp", "locl", "mark", "mkmk", "tnum", "lnum",
            "pnum", "case", "frac", "numr", "dnom", "sups", "subs", "rvrn"]

# Text whose average advance decides size-adjust: the copy's own letters, weighted the
# way English running text is.
SAMPLE = (
    "I teach physics to neural networks. I'm an ML engineer in Santiago, Chile, and I "
    "build physics-informed neural networks for heart mechanics. A heart is a pump made "
    "of fibres. Its muscle cells are wound in sheets around the ventricles. Every dot on "
    "this page was a sample point. The average adult heart, from 19 CT scans."
)


def avg_advance(font: TTFont, text: str) -> float:
    """Mean advance width in units of em over the characters of `text`."""
    cmap = font.getBestCmap()
    hmtx = font["hmtx"]
    upm = font["head"].unitsPerEm
    widths = [hmtx[cmap[ord(c)]][0] for c in text if ord(c) in cmap]
    return sum(widths) / len(widths) / upm


def static_instance(path: Path, wdth: float, wght: float) -> TTFont:
    return instancer.instantiateVariableFont(TTFont(path), {"wdth": wdth, "wght": wght})


def fallback_face(name: str, archivo: TTFont, arial: TTFont, text: str) -> str:
    upm = archivo["head"].unitsPerEm
    os2 = archivo["OS/2"]
    ascent, descent, gap = os2.sTypoAscender, -os2.sTypoDescender, os2.sTypoLineGap
    size_adjust = avg_advance(archivo, text) / avg_advance(arial, text)
    pct = lambda v: f"{v * 100:.2f}%"
    return (
        f"@font-face {{\n"
        f"  font-family: '{name}';\n"
        f"  src: local('Arial'), local('ArialMT'), local('Helvetica'), local('Liberation Sans');\n"
        f"  size-adjust: {pct(size_adjust)};\n"
        f"  ascent-override: {pct(ascent / (upm * size_adjust))};\n"
        f"  descent-override: {pct(descent / (upm * size_adjust))};\n"
        f"  line-gap-override: {pct(gap / (upm * size_adjust))};\n"
        f"}}\n"
    )


def main(src: str) -> None:
    src_path = Path(src)
    font = instancer.instantiateVariableFont(TTFont(src_path), AXES)

    opts = Options()
    opts.layout_features = FEATURES
    opts.flavor = "woff2"
    opts.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]  # keep copyright and licence strings
    opts.notdef_outline = True
    sub = Subsetter(options=opts)
    sub.populate(unicodes=UNICODES)
    sub.subset(font)

    OUT_FONT.parent.mkdir(parents=True, exist_ok=True)
    font.flavor = "woff2"
    font.save(OUT_FONT)

    poster = static_instance(src_path, POSTER["wdth"], POSTER["wght"])
    popts = Options()
    popts.layout_features = ["kern", "tnum", "lnum"]
    popts.flavor = "woff2"
    popts.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    popts.notdef_outline = True
    psub = Subsetter(options=popts)
    psub.populate(text=POSTER_TEXT)
    psub.subset(poster)
    poster.flavor = "woff2"
    poster.save(OUT_POSTER)

    arial = TTFont(ARIAL)
    body = static_instance(src_path, 100, 400)
    display = static_instance(src_path, 68, 250)

    css = (
        "/* Generated by tools/build_fonts.py. Archivo, SIL Open Font License 1.1. */\n"
        "@font-face {\n"
        "  font-family: 'Archivo';\n"
        "  src: url('/fonts/archivo-latin-var.woff2') format('woff2');\n"
        f"  font-weight: {AXES['wght'][0]} {AXES['wght'][1]};\n"
        f"  font-stretch: {AXES['wdth'][0]}% {AXES['wdth'][1]}%;\n"
        "  font-style: normal;\n"
        "  font-display: swap;\n"
        "}\n"
        "@font-face {\n"
        "  font-family: 'Archivo';\n"
        "  src: url('/fonts/archivo-poster-num.woff2') format('woff2');\n"
        f"  font-weight: {POSTER['wght']};\n"
        f"  font-stretch: {POSTER['wdth']}%;\n"
        "  font-style: normal;\n"
        "  font-display: swap;\n"
        "}\n"
        + fallback_face("Archivo Fallback", body, arial, SAMPLE)
        + fallback_face("Archivo Display Fallback", display, arial, SAMPLE)
    )
    OUT_CSS.parent.mkdir(parents=True, exist_ok=True)
    OUT_CSS.write_text(css, encoding="utf-8")

    print(f"{OUT_FONT.relative_to(ROOT)}: {OUT_FONT.stat().st_size / 1024:.1f} KB")
    print(f"{OUT_POSTER.relative_to(ROOT)}: {OUT_POSTER.stat().st_size / 1024:.1f} KB")
    print(css)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else str(ROOT / "tools/.cache/fonts/Archivo[wdth,wght].ttf"))
