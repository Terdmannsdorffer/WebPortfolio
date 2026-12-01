"""One-off port of the five demo pages from the old static site into Astro (M1).

For each projects/<slug>/index.html it writes src/demos/<slug>/{body.html, page.css, script.js}
and src/pages/projects/<slug>/index.astro, keeping the URL. It maps the old dark palette onto
the new tokens, swaps the RdBu colour map for a two-hue one, drops the old header/footer, mono
fonts, arrows and middle-dot strings, self-hosts TensorFlow.js and three.js (bundled by Vite),
and keeps the Ask Research key in memory only.

Kept in the repo so the transformation is reviewable. It ran once (M1, 2026-12-01) against
the old projects/ folder, which was then removed; to re-run it, restore that folder from
commit f0da9ad (git checkout f0da9ad -- projects). The ported files in src/demos/ have been
edited since (accessibility and palette fixes), so a re-run would overwrite those edits.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "projects"

COLORS = {
    "#0a0a0c": "#2950DB", "#0e0e11": "#2950DB", "#121216": "#2950DB", "#17171c": "#2950DB",
    "#1b1b21": "#5B6B99",
    "#f3f1eb": "#EEF2FF", "#f1efe9": "#EEF2FF", "#f1f0ec": "#EEF2FF", "#e4e4ea": "#EEF2FF",
    "#c9c9d1": "#C9D1ED", "#c4c3c9": "#C9D1ED", "#a3a2a9": "#C9D1ED",
    "#8a8a94": "#CBD6FF", "#7e7e88": "#CBD6FF", "#6e6d76": "#CBD6FF",
    "#ff5a4e": "#FFFFFF", "#ffb9ae": "#FFFFFF",
    "#7a86ff": "#0B1B4F", "#3ecfb2": "#C9D1ED", "#ffc445": "#CBD6FF",
    "0xff5a4e": "0xffffff", "0x7a86ff": "0x0b1b4f", "0x3ecfb2": "0xc9d1ed", "0xffc445": "0xcbd6ff",
    "0x0a0a0c": "0x2950db", "0x0e0e11": "0x2950db", "0x1b1b21": "0x5b6b99",
    "rgba(255,90,78,": "rgba(255,255,255,",
    "rgba(0,0,0,.65)": "rgba(11,27,79,.65)",
}
FONTS = [
    (r"ui-monospace,\s*Consolas,\s*Menlo,\s*monospace", "Archivo, Arial, sans-serif"),
    (r"'Bricolage Grotesque',?\s*'Helvetica Neue',?\s*Arial,?\s*sans-serif", "Archivo, Arial, sans-serif"),
    (r'"Bricolage Grotesque",?\s*"Helvetica Neue",?\s*Arial,?\s*sans-serif', "Archivo, Arial, sans-serif"),
    (r"\"Source Serif 4\",\s*Georgia,\s*serif", "Archivo, Arial, sans-serif"),
    (r"'Source Serif 4',\s*Georgia,\s*serif", "Archivo, Arial, sans-serif"),
    (r"(\d+px) monospace", r"\1 Archivo, Arial, sans-serif"),
]


def recolor(s: str) -> str:
    for a, b in COLORS.items():
        s = re.sub(re.escape(a), b, s, flags=re.I)
    for a, b in FONTS:
        s = re.sub(a, b, s)
    return s


def retext(s: str) -> str:
    """Copy rules: no middle-dot strings, no arrows appended to links."""
    s = s.replace(" · ", ", ").replace("&middot;", ",")
    s = s.replace("← ", "").replace(" →", "").replace(" → ", " to ").replace("→", " to ")
    return s


def section(html, tag):
    return re.search(rf"<{tag}\b.*?</{tag}>", html, re.S)


def port(slug, title_override=None):
    html = (SRC / slug / "index.html").read_text(encoding="utf-8")
    title = re.search(r"<title>(.*?)</title>", html, re.S).group(1).strip()
    title = re.split(r"\s+[-·]\s+", title)[0].strip()
    desc = re.search(r'<meta name="description" content="(.*?)">', html).group(1)
    styles = [m.group(1) for m in re.finditer(r"<style>(.*?)</style>", html, re.S)]
    styles = [st for st in styles if "view-transition" not in st]
    body = html[html.index("<body>") + 6: html.index("</body>")]
    scripts = [(m.group(1), m.group(2)) for m in re.finditer(r"<script([^>]*)>(.*?)</script>", body, re.S)]
    body = re.sub(r"<script[^>]*>.*?</script>", "", body, flags=re.S)
    hdr = section(body, "header")
    body = body.replace(hdr.group(0), "", 1) if hdr else body
    ftr = section(body, "footer")
    body = body.replace(ftr.group(0), "", 1) if ftr else body
    body = retext(recolor(body)).strip()
    css = recolor("\n".join(styles))
    main_js = [(a, s) for a, s in scripts if "importmap" not in a]
    js = recolor(retext_js(main_js[-1][1]))
    module = 'type="module"' in main_js[-1][0]

    out = ROOT / "src" / "demos" / slug
    out.mkdir(parents=True, exist_ok=True)
    (out / "body.html").write_text(body + "\n", encoding="utf-8")
    (out / "page.css").write_text(css.strip() + "\n", encoding="utf-8")
    return title_override or title, desc, js, module


def retext_js(js: str) -> str:
    # string literals only: ' · ' joins and arrows in UI strings
    return js.replace("' · '", "', '").replace(" · ", ", ").replace("← ", "")


PAGES = {
    "pinn-playground": "PINN Playground",
    "rag-scientific-ml": "Ask Research",
    "fno-vs-solver": "FNO vs. Solver",
    "fluid-playground": "Fluid Playground",
    "optimizer-race": "Optimizer Race",
}

for slug, name in PAGES.items():
    title, desc, js, module = port(slug, name)
    out = ROOT / "src" / "demos" / slug
    if slug == "pinn-playground":
        js = "import * as tf from '@tensorflow/tfjs';\n" + js
        js = js.replace(
            "const s = [[-1,5,48,97],[-.66,33,102,172],[-.33,67,147,195],[0,247,247,247],[.33,244,165,130],[.66,214,96,77],[1,103,0,31]];",
            "const s = [[-1,41,80,219],[0,255,255,255],[1,11,27,79]];   // Plate -> white -> Ink: the site's two hues")
        js = js.replace("return [103, 0, 31];", "return [11, 27, 79];")
        css = (out / "page.css").read_text(encoding="utf-8")
        css = re.sub(r"\.colorbar \.grad\{[^}]*\}",
                     ".colorbar .grad{flex:1;height:8px;background:linear-gradient(to right,#2950DB,#FFFFFF,#0B1B4F)}", css)
        (out / "page.css").write_text(css, encoding="utf-8")
        module = True
    if slug == "rag-scientific-ml":
        js = js.replace(
            "  try{ return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch{ return {}; }",
            "  // the key lives in this tab's memory only; a key stored by an older version is deleted\n"
            "  try{\n"
            "    const c = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};\n"
            "    if('key' in c){ delete c.key; localStorage.setItem(STORAGE_KEY, JSON.stringify(c)); }\n"
            "    return c;\n"
            "  } catch{ return {}; }")
        js = js.replace(
            "function saveCfg(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg)); }",
            "function saveCfg(){\n  const { key, ...rest } = cfg;      // endpoint and model persist; the key never does\n"
            "  try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(rest)); } catch{}\n}")
        b = (out / "body.html").read_text(encoding="utf-8")
        b = b.replace("Your key stays in <code>localStorage</code> and is sent only to the endpoint you configure.",
                      "Your key stays in this tab's memory, is gone when you reload or close it, and is sent only to the endpoint you configure.")
        b = b.replace("it stays in <b>localStorage</b> and is only sent to the endpoint below.",
                      "it stays in this tab's memory, is gone when you reload or close it, and is only sent to the endpoint below.")
        (out / "body.html").write_text(b, encoding="utf-8")
    (out / ("script.ts" if module else "script.js")).write_text(js.strip() + "\n", encoding="utf-8")
    script_tag = ("<script>\n  import '../../../demos/%s/script.ts';\n</script>" % slug) if module else \
        ("<script is:inline set:html={js}></script>")
    imports = "" if module else f"import js from '../../../demos/{slug}/script.js?raw';\n"
    astro = f"""---
// Ported from the old static page by tools/port_demos.py; edit freely from here on.
import Demo from '../../../layouts/Demo.astro';
import body from '../../../demos/{slug}/body.html?raw';
import css from '../../../demos/{slug}/page.css?raw';
{imports}---
<Demo title={{{json.dumps(title + ', Tomás Erdmannsdörffer')}}} description={{{json.dumps(desc)}}} css={{css}} slug="{slug}">
  <Fragment set:html={{body}} />
</Demo>
{script_tag}
"""
    page = ROOT / "src" / "pages" / "projects" / slug / "index.astro"
    page.parent.mkdir(parents=True, exist_ok=True)
    page.write_text(astro, encoding="utf-8")
    print(slug, "module" if module else "inline", len(js), "chars of script")
