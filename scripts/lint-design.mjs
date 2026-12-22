// The build prompt's ban list (docs/BUILD_PROMPT_V3.md, sections 6 and 8.2) as a check over src/.
//   npm run lint:design
// Exit 1 with file:line for every finding. Exceptions: scripts/lint-design.allow, one
// `file:line  reason` per line (file relative to the repo, forward slashes).
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname, relative, sep } from 'node:path';
import { ROOT } from './qa-lib.mjs';

const EXTS = ['.astro', '.css', '.ts', '.js', '.md', '.mdx'];
const walk = (dir, out = []) => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (EXTS.includes(extname(p))) out.push(p);
  }
  return out;
};
const rel = (p) => relative(ROOT, p).split(sep).join('/');

const allowFile = join(ROOT, 'scripts', 'lint-design.allow');
const allowed = new Set();
if (existsSync(allowFile)) {
  for (const l of readFileSync(allowFile, 'utf8').split(/\r?\n/)) {
    const m = l.trim().match(/^([^#\s]+:\d+)\s+\S/);   // an entry without a reason doesn't count
    if (m) allowed.add(m[1]);
  }
}

// colours may be written raw only where they get their name: a custom property, the two palettes in
// src/lib, the tokens' own files, SVG, JSON and src/data/
const hexAllowed = (f) => /(^|\/)(tokens\.[a-z]+)$/.test(f) || /^src\/lib\/(panel|stops)\.ts$/.test(f) || f.startsWith('src/data/') || /\.(svg|json)$/.test(f);
// text a visitor reads: in markup, outside tags; in scripts, inside string literals
const visibleText = (f, line) => {
  if (/\.(astro|md|mdx)$/.test(f)) return line.replace(/<[^>]*>/g, ' ').replace(/\{[^}]*\}/g, ' ');
  if (/\.(ts|js)$/.test(f)) return (line.match(/(['"`])(?:\\.|(?!\1).)*\1/g) || []).join(' ');
  return '';
};

const RULES = [
  ['banned font', (f, l) => /\b(Inter|Geist|Space Grotesk|Instrument Serif|Bricolage Grotesque|Source Serif)\b/.test(l)],
  ['backdrop-filter', (f, l) => /backdrop-filter/.test(l)],
  ['gradient text', (f, l) => /background-clip:\s*text|-webkit-background-clip:\s*text/.test(l)],
  ['arrow in button or link', (f, l) => /<(a|button)\b[^>]*>[^<]*→/.test(l) || /→\s*<\/(a|button)>/.test(l) || (/\.(ts|js)$/.test(f) && /→/.test(visibleText(f, l)))],
  ['middle dot in text', (f, l) => /·|&middot;/.test(visibleText(f, l))],
  ['emoji', (f, l) => /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(l)],
  ['banned words', (f, l) => /passionate|crafting|something amazing/i.test(l)],
  ['raw hex colour', (f, l) => !hexAllowed(f) && /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])/.test(l.replace(/(href|id|for|aria-[a-z]+)=["'][^"']*["']/g, '').replace(/url\(#[^)]*\)/g, '').replace(/--[\w-]+:\s*#[0-9a-fA-F]{3,8}/g, ''))],
];

// rules that need a whole CSS rule, not one line
function blockRules(f, text) {
  const out = [];
  if (!/\.(css|astro)$/.test(f)) return out;
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(text))) {
    const sel = m[1].trim(), body = m[2];
    const line = text.slice(0, m.index + m[1].length).split('\n').length;
    if (/box-shadow\s*:(?!\s*none)/.test(body) && !/:focus/.test(sel)) out.push([line, 'box-shadow', sel.slice(-60)]);
    if (/text-transform\s*:\s*uppercase/.test(body) && /letter-spacing\s*:\s*(?!0|normal)/.test(body)) out.push([line, 'tracked uppercase', sel.slice(-60)]);
  }
  return out;
}

let found = 0;
const report = (f, n, name, snippet) => {
  if (allowed.has(`${f}:${n}`)) return;
  found++;
  console.log(`${name.padEnd(24)} ${f}:${n}  ${snippet.trim().slice(0, 120)}`);
};
// the island tour that was the homepage in December 2026: kept in the repo, no longer built
const RETIRED = /^src\/(components\/(Archipelago|IslandBanner|AtlasHeader|Contact)\.astro|styles\/(global|fonts)\.css|lib\/work-figures\.ts)$/;
for (const p of walk(join(ROOT, 'src'))) {
  const f = rel(p);
  if (RETIRED.test(f)) continue;
  const text = readFileSync(p, 'utf8');
  text.split(/\r?\n/).forEach((line, i) => {
    for (const [name, test] of RULES) if (test(f, line)) report(f, i + 1, name, line);
  });
  for (const [n, name, sel] of blockRules(f, text)) report(f, n, name, sel);
}
console.log(found ? `\n${found} finding(s).` : 'lint:design clean.');
process.exit(found ? 1 : 0);
