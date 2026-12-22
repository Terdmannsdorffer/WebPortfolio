// The DESIGN.md anti-pattern list as a literal check: every rule greps the built HTML and
// the sources. Run after `astro build`:  npm run check:anti
// Exit code 1 if anything is found. Allowed exceptions are listed per rule, with the reason.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const walk = (dir, exts, out = []) => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, exts, out);
    else if (exts.includes(extname(p))) out.push(p);
  }
  return out;
};
const files = [
  ...walk(join(ROOT, 'src'), ['.astro', '.css', '.mdx', '.html', '.ts', '.js']),
  ...walk(join(ROOT, 'dist'), ['.html', '.css']),
];

// [name, regex, allow(file, line) -> reason or null]
// v3, M6.2: the two hover patterns draw dots, not colour fades; a line passes only if they are
// its only gradients
const withoutHoverDots = (l) => l
  .replace(/repeating-linear-gradient\(\s*90deg\s*,\s*currentColor\s+0\s+2px\s*,\s*(?:transparent|#0000)\s+2px\s+4px\s*\)/g, '')
  .replace(/radial-gradient\(\s*circle\s*,\s*var\(--[\w-]+\)\s+var\(--dot-r\)\s*,\s*(?:transparent|#0000)\s+calc\(\s*var\(--dot-r\)\s*\*\s*1\.2\s*\)\s*\)/g, '');

// The fall (December 2026) has a few things that look like a banned pattern and aren't. They are taken
// out of a line before it is tested, so anything else on the same line is still found:
//   a mask that dissolves one picture of the sky into the next; a slider's track, a plain line drawn
//   as a gradient between one colour and itself; the haze behind white marks over the sky (--halo)
//   and the deeper sky behind small links at its edge and behind words (--foot, --dusk);
//   and the cloud bank that rises between two pages (@keyframes rise).
const ofTheFall = (l) => l
  .replace(/(?:-webkit-)?mask(?:-image)?:\s*[^;}]*/g, '')
  .replace(/linear-gradient\(\s*(var\(--[\w-]+\))\s*,\s*\1\s*\)/g, '')
  .replace(/linear-gradient\(\s*90deg\s*,\s*var\(--low\)\s*,\s*var\(--mid\)\s*,\s*var\(--high\)\s*\)/g, '')
  .replace(/--halo:\s*drop-shadow\(0 1px 5px rgb\([^)]*\)\)|--halo:\s*drop-shadow\(0 1px 5px #[0-9a-f]+\)/gi, '')
  .replace(/--foot:\s*linear-gradient\([^;}]*\)(?=[;}])|--dusk:\s*radial-gradient\([^;}]*\)(?=[;}])/g, '')
  .replace(/@keyframes rise\s*\{\s*(?:from|0%)\s*\{\s*translate:\s*0 100%;?\s*\}\s*\}/g, '');
// the island tour that was the homepage before it: kept in the repo, no longer built
const RETIRED = /src[\\/](components[\\/](Archipelago|IslandBanner|AtlasHeader|Contact)\.astro|styles[\\/](global|fonts)\.css|lib[\\/]work-figures\.ts)$/;

const RULES = [
  ['banned font', /\b(Inter|Geist|Space Grotesk|Instrument Serif|Bricolage|Source Serif|JetBrains)\b/],
  ['monospace', /\bmonospace\b|ui-monospace/],
  ['all-caps label', /text-transform:\s*uppercase/i, (f, l) => (/!important/.test(l) && /none/.test(l) ? 'reset' : null)],
  ['tracked letter-spacing', /letter-spacing:\s*0?\.[1-9]\d*em|letter-spacing:\s*[1-9]px/],
  ['px font-size ladder', /font-size:\s*(12|14|16|18|24|30|36|48|60|72)px/],
  ['gradient', /(linear|radial|conic)-gradient\(/, (f, l) => ((/colorbar|#2950DB,#FFFFFF,#0B1B4F/i.test(l) || /var\(--cold\)[^;]*var\(--ice\)[^;]*var\(--accent\)/.test(l)) ? 'data legend' : /mask-image/.test(l) ? 'halftone dot mask (hard-edged, never seen as a gradient)' : !/(linear|radial|conic)-gradient\(/.test(withoutHoverDots(l)) ? 'hover dots (v3, M6.2: a dotted line, a growing halftone)' : null)],
  ['glow / shadow', /(text-shadow|drop-shadow)\(|box-shadow:\s*(?!none)[^;]*[0-9]/, (f, l) => (/!important/.test(l) ? 'reset' : null)],
  ['glassmorphism', /backdrop-filter/],
  ['coloured left border', /border-left:\s*\d/],
  ['old palette', /#0a0a0c|#ff5a4e|#111111|#0b0b0b|#d97757|#f4f1ea/i],
  ['middle-dot string', / · |&middot;/],
  ['em-dash label', /\w — \w/],
  ['arrow on CTA', /→|&rarr;|&larr;|←/, (f, l) => (/<mo>/.test(l) ? 'math notation (MathML), not a call to action' : null)],
  ['banned phrase', /passionate|crafting|let's build|amazing|Hi, I'm|lorem ipsum|testimonial/i],
  ['emoji', /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, (f, l) => (/[▶⏸]/u.test(l) ? null : null)],
  ['fade-up', /@keyframes\s+\w*(fade|rise|slide|reveal)/i],
  ['marquee', /marquee/i],
  ['percentage loader', /%\s*loaded|loading\s*\d+%/i],
];

let found = 0;
for (const f of files.filter((p) => !RETIRED.test(p))) {
  const text = readFileSync(f, 'utf8');
  const lines = text.split(/\r?\n/);
  lines.forEach((raw, i) => {
    const line = ofTheFall(raw);
    for (const [name, re, allow] of RULES) {
      if (!re.test(line)) continue;
      const reason = allow ? allow(f, line) : null;
      if (reason) continue;
      found++;
      const snippet = line.trim().slice(0, 140);
      console.log(`${name.padEnd(22)} ${relative(ROOT, f)}:${i + 1}  ${snippet}`);
    }
  });
}
console.log(found ? `\n${found} finding(s).` : 'Clean: no anti-pattern found.');
process.exit(found ? 1 : 0);
