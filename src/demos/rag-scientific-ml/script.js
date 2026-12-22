'use strict';

/* ============== CONFIG / STATE ============== */
const STORAGE_KEY = 'rag_scimi_cfg_v1';
const PRESETS = {
  groq:       { url:'https://api.groq.com/openai/v1/chat/completions', model:'llama-3.1-8b-instant' },
  openai:     { url:'https://api.openai.com/v1/chat/completions',      model:'gpt-4o-mini' },
  openrouter: { url:'https://openrouter.ai/api/v1/chat/completions',   model:'meta-llama/llama-3.1-8b-instruct:free' },
  together:   { url:'https://api.together.xyz/v1/chat/completions',    model:'meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo' },
  ollama:     { url:'http://localhost:11434/v1/chat/completions',      model:'llama3.2' },
};

let cfg = loadCfg();
let corpus = [];
let index = null;

function loadCfg(){
  // the key lives in this tab's memory only; a key stored by an older version is deleted
  try{
    const c = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    if('key' in c){ delete c.key; localStorage.setItem(STORAGE_KEY, JSON.stringify(c)); }
    return c;
  } catch{ return {}; }
}
function saveCfg(){
  const { key, ...rest } = cfg;      // endpoint and model persist; the key never does
  try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(rest)); } catch{}
}
function hasLLM(){ return !!(cfg.key && cfg.url && cfg.model); }

/* ============== TOKENIZATION ============== */
function stem(t){
  if(t.length <= 4) return t;
  for(const s of ['ization','isation','ing','ions','ion','ies','ied','ed','es','ly','er','s']){
    if(t.endsWith(s) && t.length - s.length >= 3) return t.slice(0, -s.length);
  }
  return t;
}
function tokenize(s){
  return s.toLowerCase().replace(/[^a-z0-9\s\-]/g,' ').split(/\s+/)
    .filter(t => t.length > 1).map(stem);
}

/* ============== INDEX ============== */
async function loadCorpus(){
  const res = await fetch('./corpus.json');
  corpus = await res.json();
  buildIndex();
  document.getElementById('stat-chunks').textContent = corpus.length + ' passages';
  document.getElementById('idx-summary').textContent = '';
}
function buildIndex(){
  const docs = corpus.map(c => {
    const t = tokenize(c.paper), sec = tokenize(c.section);
    const tags = c.tags.flatMap(tag => tokenize(tag.replace(/-/g,' ')));
    const text = tokenize(c.text);
    return [...t,...t,...t, ...sec,...sec, ...tags,...tags, ...text];
  });
  const N = docs.length;
  const avgdl = docs.reduce((a, d) => a + d.length, 0) / N;
  const df = {};
  docs.forEach(d => new Set(d).forEach(t => df[t] = (df[t]||0) + 1));
  const idf = {};
  Object.keys(df).forEach(t => idf[t] = Math.log((N - df[t] + .5) / (df[t] + .5) + 1));
  const tfs = docs.map(d => {
    const tf = {};
    d.forEach(t => tf[t] = (tf[t]||0) + 1);
    return { tf, len: d.length };
  });
  index = { tfs, idf, avgdl, N };
}
function search(query, k = 4){
  const t0 = performance.now();
  const qToks = tokenize(query);
  const { tfs, idf, avgdl } = index;
  const k1 = 1.5, b = .75;
  const scored = tfs.map((d, i) => {
    let bm = 0;
    qToks.forEach(qt => {
      const f = d.tf[qt] || 0;
      if(f > 0) bm += (idf[qt]||0) * (f * (k1+1)) / (f + k1 * (1 - b + b * d.len / avgdl));
    });
    const qSet = new Set(qToks);
    let tagOv = 0;
    corpus[i].tags.forEach(tag => {
      tokenize(tag.replace(/-/g,' ')).forEach(tt => { if(qSet.has(tt)) tagOv++; });
    });
    return { i, score: bm + tagOv * .5, bm25: bm, tagOv };
  });
  scored.sort((a, b) => b.score - a.score);
  return { results: scored.slice(0, k).filter(s => s.score > .1), latencyMs: performance.now() - t0 };
}

/* ============== EXTRACTIVE ANSWERS (no LLM needed) ============== */
function extractiveAnswer(query, results){
  const qToks = new Set(tokenize(query));
  const cands = [];
  results.forEach((r, ri) => {
    const sentences = corpus[r.i].text.split(/(?<=[.!?])\s+/);
    sentences.forEach(s => {
      s = s.trim();
      if(s.length < 40) return;
      const toks = tokenize(s);
      let score = 0;
      const seen = new Set();
      toks.forEach(t => {
        if(qToks.has(t) && !seen.has(t)){ score += (index.idf[t] || 1); seen.add(t); }
      });
      score = score / Math.sqrt(toks.length + 6) + (results.length - ri) * .04;
      cands.push({ s, score, ri });
    });
  });
  cands.sort((a, b) => b.score - a.score);
  const picked = [];
  for(const c of cands){
    if(picked.length >= 4) break;
    if(picked.some(p => p.s === c.s)) continue;
    picked.push(c);
  }
  picked.sort((a, b) => a.ri - b.ri);
  if(!picked.length) return null;
  return picked.map(p => p.s + ' [' + (p.ri + 1) + ']').join('\n\n');
}

/* ============== UI HELPERS ============== */
function $(id){ return document.getElementById(id); }

function updateSettingsBar(){
  const bar = $('settings-bar');
  if(hasLLM()){
    bar.classList.add('ok');
    $('cfg-summary').textContent = cfg.model;
    $('open-cfg').textContent = 'Change the LLM';
  } else {
    bar.classList.remove('ok');
    $('cfg-summary').textContent = 'Answers are quoted from the papers. No key needed.';
    $('open-cfg').textContent = 'Use an LLM';
  }
}
function toast(msg, isErr){
  const t = $('toast');
  t.textContent = msg;
  t.classList.toggle('err', !!isErr);
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3500);
}

/* config modal */
$('open-cfg').onclick = () => {
  $('cfg-modal').classList.add('open');
  $('cfg-url').value = cfg.url || '';
  $('cfg-model').value = cfg.model || '';
  $('cfg-key').value = cfg.key || '';
};
$('cfg-cancel').onclick = () => $('cfg-modal').classList.remove('open');
$('cfg-clear').onclick = () => {
  cfg = {};
  saveCfg(); updateSettingsBar();
  $('cfg-modal').classList.remove('open');
  toast('Key cleared. Answers are quoted from the papers again.');
};
$('cfg-preset').onchange = e => {
  const p = PRESETS[e.target.value];
  if(p){ $('cfg-url').value = p.url; $('cfg-model').value = p.model; }
};
$('cfg-save').onclick = () => {
  cfg = { url:$('cfg-url').value.trim(), model:$('cfg-model').value.trim(), key:$('cfg-key').value.trim() };
  saveCfg(); updateSettingsBar();
  $('cfg-modal').classList.remove('open');
  toast('Configuration saved.');
};

document.querySelectorAll('.sug-btn').forEach(btn => {
  btn.onclick = () => { $('q-input').value = btn.dataset.q; ask(); };
});

const ta = $('q-input');
ta.addEventListener('input', () => {
  ta.style.height = 'auto';
  ta.style.height = Math.min(ta.scrollHeight, 120) + 'px';
});
ta.addEventListener('keydown', e => {
  if(e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); ask(); }
});
$('send-btn').onclick = ask;

/* ============== RENDERING ============== */
// "Raissi, Perdikaris, Karniadakis (2019) — Physics-informed neural networks" as who and what
function source(c){
  const [by, title] = c.paper.split(' — '), names = by.split(', ');
  return { title, by: names.length > 2 ? names[0] + ' et al. ' + by.slice(by.indexOf('(')) : names.join(' and ') };
}
function renderChunks(results){
  const el = $('chunks-list');
  if(!results.length){
    el.innerHTML = '<div class="empty-state">No passage scored high enough.</div>';
    return;
  }
  const top = results[0].score || 1;
  el.innerHTML = results.map(r => {
    const c = corpus[r.i];
    const pct = Math.max(6, r.score / top * 100);
    return `
      <button type="button" class="chunk-card" data-i="${r.i}" aria-expanded="false">
        <span class="h">
          <span class="ttl">${escapeHtml(source(c).title)}</span>
          <span class="score">${r.score.toFixed(2)}</span>
        </span>
        <span class="scorebar"><i style="width:${pct}%"></i></span>
        <span class="sec">${escapeHtml(source(c).by)}. ${escapeHtml(c.section)}. BM25 ${r.bm25.toFixed(2)}, tags +${r.tagOv}</span>
        <span class="snip">${escapeHtml(c.text)}</span>
      </button>`;
  }).join('');
  el.querySelectorAll('.chunk-card').forEach(card => {
    card.onclick = () => card.setAttribute('aria-expanded', String(card.classList.toggle('expanded')));
  });
}

function buildPrompt(query, results){
  const ctx = results.map((r, idx) => {
    const c = corpus[r.i];
    return `[${idx+1}] ${c.paper} (${c.section})\n${c.text}`;
  }).join('\n\n');
  return {
    system: `You are a precise scientific assistant. Answer the user's question using ONLY the context passages below. Cite passages by their bracketed number, like [1] or [2]. If the context doesn't contain the answer, say "the corpus doesn't cover this", do not make things up.`,
    user: `CONTEXT:\n${ctx}\n\nQUESTION: ${query}\n\nAnswer concisely, citing the relevant passages.`,
  };
}

async function callLLM(prompt){
  const res = await fetch(cfg.url, {
    method:'POST',
    headers:{ 'Content-Type':'application/json', 'Authorization':'Bearer ' + cfg.key },
    body: JSON.stringify({
      model: cfg.model,
      messages: [
        { role:'system', content: prompt.system },
        { role:'user',   content: prompt.user },
      ],
      temperature: .2,
      max_tokens: 600,
    }),
  });
  if(!res.ok){
    const txt = await res.text().catch(() => '');
    throw new Error('LLM API error ' + res.status + ': ' + txt.slice(0, 200));
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content || '(empty response)';
}

function escapeHtml(s){
  return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function citationsHtml(results){
  return '<div class="citations">' + results.map((r, i) => {
    const c = corpus[r.i];
    return `<span class="cite" title="${escapeHtml(c.section)}">[${i+1}] ${escapeHtml(source(c).by)}</span>`;
  }).join('') + '</div>';
}

function appendMsg(role, content){
  const msgs = $('msgs');
  const empty = $('empty-state');
  if(empty) empty.remove();
  const div = document.createElement('div');
  div.className = 'msg ' + role;
  div.innerHTML = `
    <span class="role">${role === 'user' ? 'You' : 'Answer'}</span>
    <div class="content">${escapeHtml(content)}</div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
  return div;
}

/* ============== ASK FLOW ============== */
async function ask(){
  const q = $('q-input').value.trim();
  if(!q || !index) return;

  appendMsg('user', q);
  $('q-input').value = '';
  ta.style.height = 'auto';
  $('send-btn').disabled = true;

  const { results, latencyMs } = search(q, 4);
  $('stat-latency').textContent = latencyMs.toFixed(1) + ' ms';
  renderChunks(results);

  if(!results.length){
    $('prompt-preview').textContent = 'Nothing scored high enough to send.';
    appendMsg('assistant', 'These papers don’t cover that. Try PINNs, neural operators, model compression, LLM inference or cardiac biomechanics.');
    $('send-btn').disabled = false;
    return;
  }

  const prompt = buildPrompt(q, results);
  $('prompt-preview').textContent = 'System\n' + prompt.system + '\n\nUser\n' + prompt.user;

  if(!hasLLM()){
    /* extractive mode: instant, local, honest */
    const ans = extractiveAnswer(q, results) ||
      'The passages matched, but no single sentence answers this. Open them at the side to read them in full.';
    const div = appendMsg('assistant', ans);
    div.insertAdjacentHTML('beforeend',
      citationsHtml(results) +
      '<div class="modenote">Every sentence is quoted from the passages found. Connect a language model if you want it to write the answer.</div>');
    $('msgs').scrollTop = $('msgs').scrollHeight;
    $('send-btn').disabled = false;
    return;
  }

  /* generative mode */
  const thinking = appendMsg('assistant', 'Calling ' + cfg.model + '…');
  thinking.classList.add('thinking');
  try{
    const answer = await callLLM(prompt);
    thinking.classList.remove('thinking');
    thinking.querySelector('.content').textContent = answer;
    thinking.insertAdjacentHTML('beforeend', citationsHtml(results));
  } catch(err){
    thinking.classList.remove('thinking');
    thinking.querySelector('.content').textContent = 'Error: ' + err.message;
    toast(err.message, true);
  } finally{
    $('msgs').scrollTop = $('msgs').scrollHeight;
    $('send-btn').disabled = false;
  }
}

/* ============== BOOT ============== */
async function boot(){
  updateSettingsBar();
  try{
    await loadCorpus();
  } catch(e){
    console.error(e);
    $('idx-summary').textContent = 'it failed to load';
    toast('Failed to load corpus.json, if you opened this via file://, run a local server.', true);
  }
}
boot();
