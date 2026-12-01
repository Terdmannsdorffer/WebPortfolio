// The DESIGN.md anti-pattern list as a literal check: every rule greps the built HTML and
// the sources. Run after `astro build`:  npm run check:anti
// Exit code 1 if anything is found. Allowed exceptions are listed per rule, with the reason.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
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
const RULES = [
  ['banned font', /\b(Inter|Geist|Space Grotesk|Instrument Serif|Bricolage|Source Serif|JetBrains)\b/],
  ['monospace', /\bmonospace\b|ui-monospace/],
  ['all-caps label', /text-transform:\s*uppercase/i, (f, l) => (/!important/.test(l) && /none/.test(l) ? 'reset' : null)],
  ['tracked letter-spacing', /letter-spacing:\s*0?\.[1-9]\d*em|letter-spacing:\s*[1-9]px/],
  ['px font-size ladder', /font-size:\s*(12|14|16|18|24|30|36|48|60|72)px/, (f) => (f.includes(join('src', 'demos')) || f.includes(join('dist', 'projects')) ? 'demo-page internals, M4' : null)],
  ['gradient', /(linear|radial|conic)-gradient\(/, (f, l) => (/colorbar|#2950DB,#FFFFFF,#0B1B4F/i.test(l) ? 'data legend' : /mask-image/.test(l) ? 'halftone dot mask (hard-edged, never seen as a gradient)' : null)],
  ['glow / shadow', /(text-shadow|drop-shadow)\(|box-shadow:\s*(?!none)[^;]*[0-9]/, (f, l) => (/!important/.test(l) ? 'reset' : null)],
  ['glassmorphism', /backdrop-filter/],
  ['coloured left border', /border-left:\s*\d/],
  ['old palette', /#0a0a0c|#ff5a4e|#111111|#0b0b0b|#d97757|#f4f1ea/i],
  ['middle-dot string', / · |&middot;/],
  ['em-dash label', /\w — \w/],
  ['arrow on CTA', /→|&rarr;|&larr;|←/],
  ['banned phrase', /passionate|crafting|let's build|amazing|Hi, I'm|lorem ipsum|testimonial/i],
  ['emoji', /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, (f, l) => (/[▶⏸]/u.test(l) ? null : null)],
  ['fade-up', /@keyframes\s+\w*(fade|rise|slide|reveal)/i],
  ['marquee', /marquee/i],
  ['percentage loader', /%\s*loaded|loading\s*\d+%/i],
];

let found = 0;
for (const f of files) {
  const text = readFileSync(f, 'utf8');
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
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
