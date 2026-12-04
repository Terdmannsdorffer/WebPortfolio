// Asks the Ask the papers demo one question in its extractive mode (no key, no server) and saves
// the run for the home plate: the question, the answer as the demo gave it, the passages it cites.
//   node scripts/capture-rag.mjs ["question"]   (needs the preview on 127.0.0.1:4322)
// Writes src/data/rag-run.json.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, launch } from './qa-lib.mjs';
const q = process.argv[2] || 'How do physics-informed neural networks work?';
const base = 'http://127.0.0.1:4322', route = '/projects/rag-scientific-ml/';
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(base + route, { waitUntil: 'load' });
await page.waitForFunction(() => typeof index !== 'undefined' && index);
await page.fill('#q-input', q);
await page.click('#send-btn');
await page.waitForSelector('.msg.assistant .content');
const run = await page.evaluate((q) => {
  const { results } = search(q, 4);
  const answer = document.querySelector('.msg.assistant .content').textContent.trim();
  return {
    answer,
    passages: results.map((r, k) => ({ n: k + 1, paper: corpus[r.i].paper, section: corpus[r.i].section, score: +r.score.toFixed(2), text: corpus[r.i].text })),
  };
}, q);
await browser.close();
const out = { captured: new Date().toISOString().slice(0, 10), how: `scripts/capture-rag.mjs: ${route} in extractive mode (sentences quoted verbatim, BM25 retrieval)`, question: q, ...run };
writeFileSync(join(ROOT, 'src/data/rag-run.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ ...out, passages: out.passages.map((p) => ({ ...p, text: p.text.slice(0, 80) })) }, null, 1));
