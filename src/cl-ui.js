/* Circuit Lab part 3 of 4: the builder screen. */
(function (global) {
"use strict";
const CL = global.CircuitLab;
const { U, W, H, BB, PARTS, HOLES, HOLE_AT, esc } = CL;

const CSS = `
.cl{--cl-ink:#15231B;--cl-rule:#9FB58A;--cl-mask:#0E4D36;--cl-copper:#A9581A;--cl-bad:#A8241C;border:1.5px solid var(--cl-rule);background:#F9FBF1;font-size:15px;line-height:1.4;color:var(--cl-ink);margin:8px 0}
.cl *{box-sizing:border-box}
.cl-top{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px;border-bottom:1.5px solid var(--cl-rule);background:#EEF3E2}
.cl-top .cl-title{font-weight:800;margin-right:6px}
.cl button{font:inherit;cursor:pointer;border:1.5px solid var(--cl-mask);background:#fff;color:var(--cl-mask);border-radius:4px;padding:4px 10px;font-weight:700;font-size:.88rem}
.cl button{touch-action:manipulation}
@media (hover:hover){.cl button:hover{background:#E1EAD0}}
.cl button.on{background:var(--cl-mask);color:#fff}
.cl button.go{background:var(--cl-mask);color:#fff}
.cl button.warnb{border-color:var(--cl-bad);color:var(--cl-bad)}
.cl button:disabled{opacity:.45;cursor:not-allowed}
.cl-seg{display:inline-flex}.cl-seg button{border-radius:0}.cl-seg button:first-child{border-radius:4px 0 0 4px}.cl-seg button:last-child{border-radius:0 4px 4px 0;margin-left:-1.5px}
.cl-sp{flex:1}
.cl [hidden]{display:none!important}
.cl-main{display:grid;grid-template-columns:minmax(0,1fr) 230px;min-height:300px}
.cl-pal{border-bottom:1.5px solid var(--cl-rule);padding:6px 8px;background:#F3F7E8;display:flex;flex-wrap:wrap;gap:4px;align-items:center}
.cl-pal h4{margin:0 2px 0 8px;font-size:.72rem;text-transform:uppercase;letter-spacing:.04em;color:#55665A}
.cl-pal h4:first-child{margin-left:0}
.cl-pal button{font-weight:600;font-size:.8rem;padding:3px 7px;border-color:#b9c9a5}
.cl-stage{overflow:auto;position:relative;background:#fff;touch-action:none}
.cl-stage svg{display:block;width:100%;height:auto;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.cl-side{border-left:1.5px solid var(--cl-rule);padding:10px;overflow:auto;max-height:520px;font-size:.9rem}
.cl-side h4{margin:0 0 6px;font-size:1rem}
.cl-side label{display:block;font-weight:700;font-size:.85rem;margin:8px 0 2px}
.cl-side select,.cl-side input[type=number]{width:100%;padding:4px;border:1.5px solid var(--cl-rule);border-radius:3px;font:inherit;background:#fff}
.cl-side input[type=range]{width:100%}
.cl-read{font-family:JetBrains Mono,monospace;font-size:.85rem;background:#EEF3E2;padding:6px 8px;margin-top:8px;white-space:pre-line}
.cl-warn{border-left:4px solid var(--cl-bad);background:#FBE9E7;padding:6px 8px;margin-top:8px;font-size:.86rem}
.cl-hint{border-left:4px solid var(--cl-copper);background:#FBF3E4;padding:6px 8px;margin-top:8px;font-size:.86rem}
.cl-tasks{margin-top:10px}
.cl-tasks div{display:flex;gap:6px;align-items:baseline;padding:3px 0;font-size:.88rem}
.cl-tasks .ok{color:#1A6E3E;font-weight:700}
.cl-intro{padding:8px 12px;border-bottom:1.5px solid var(--cl-rule);font-size:.92rem}
.cl-intro p{margin:.2em 0}
.cl-code{border-top:1.5px solid var(--cl-rule);display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr)}
.cl-code textarea{width:100%;min-height:220px;border:0;border-right:1.5px solid var(--cl-rule);padding:8px;font-family:JetBrains Mono,monospace;font-size:.82rem;line-height:1.45;resize:vertical;white-space:pre;tab-size:2;background:#FCFDF8;color:#15231B}
.cl-out{display:flex;flex-direction:column;min-width:0}
.cl-out .cl-bar{display:flex;gap:6px;flex-wrap:wrap;padding:6px;border-bottom:1.5px solid var(--cl-rule);background:#EEF3E2;align-items:center}
.cl-out pre{flex:1;margin:0;padding:8px;font-family:JetBrains Mono,monospace;font-size:.8rem;overflow:auto;max-height:200px;min-height:80px;background:#15231B;color:#d9f2c4;white-space:pre-wrap;border:0}
.cl-out canvas{width:100%;height:150px;background:#15231B;display:block}
.cl-out .cl-send{display:flex;gap:4px;padding:6px}.cl-out .cl-send input{flex:1;min-width:0;border:1.5px solid var(--cl-rule);padding:3px 6px;font:inherit}
.cl-err{color:#ffb4a8}
.cl-tip{position:absolute;pointer-events:none;background:#15231B;color:#fff;font-size:.78rem;padding:2px 6px;border-radius:3px;white-space:nowrap;transform:translate(10px,-130%);z-index:3}
.cl g.cl-part.sel{filter:drop-shadow(0 0 3px #f57c00) drop-shadow(0 0 1px #f57c00)}
/* touch screens (phones, iPads): bigger buttons, 16px text so iOS does not zoom on focus, a scrollable stage */
@media (pointer:coarse){.cl button{min-height:40px;padding:6px 12px}.cl-pal button{min-height:38px;padding:4px 10px}.cl-seg button{min-width:44px}.cl-code textarea,.cl-side select,.cl-side input,.cl-out .cl-send input{font-size:16px}.cl-stage{max-height:70vh}.cl-tip{transform:translate(-50%,-260%);font-size:.9rem;padding:4px 8px}}
@media (pointer:coarse) and (max-width:600px){.cl-pal{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch}.cl-pal button{flex:none}}
@media (max-width:860px){.cl-main{grid-template-columns:1fr}.cl-pal h4{display:none}.cl-side{border-left:0;border-top:1.5px solid var(--cl-rule);max-height:none}.cl-code{grid-template-columns:1fr}.cl-code textarea{border-right:0;border-bottom:1.5px solid var(--cl-rule)}}
`;
function injectCss() { if (document.getElementById('cl-css')) return; const s = document.createElement('style'); s.id = 'cl-css'; s.textContent = CSS; document.head.appendChild(s); }

function add(parent, ...kids) { parent.append(...kids.flat(9).filter(k => k != null && k !== false)); }
function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k in e && k !== 'list') { try { e[k] = v; } catch (_) { e.setAttribute(k, v); } } else e.setAttribute(k, v); }
  for (const kid of kids.flat(9)) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return e;
}
CL.el = el;

/* static breadboard art */
let bbArt = null;
function breadboardSvg() {
  if (bbArt) return bbArt;
  const x0 = BB.x * U, y0 = BB.y * U, w = BB.cols * U;
  let s = `<rect x="${x0 - U * 1.2}" y="${y0 - U * 1.2}" width="${w + U * 1.4}" height="${U * 19.4}" rx="6" fill="#f3efe4" stroke="#d6cfbd"/>`;
  s += `<rect x="${x0 - U * 0.8}" y="${y0 + U * 8.15}" width="${w + U * 0.6}" height="${U * 0.7}" fill="#e4dece"/>`;
  const rl = (y, c) => `<line x1="${x0 - U * 0.5}" y1="${y}" x2="${x0 + w - U * 0.5}" y2="${y}" stroke="${c}" stroke-width="2"/>`;
  s += rl(y0 - U * 0.6, '#d32f2f') + rl(y0 + U * 1.6, '#1e63c6') + rl(y0 + U * 15.4, '#d32f2f') + rl(y0 + U * 17.6, '#1e63c6');
  s += `<text x="${x0 - U * 0.9}" y="${y0 + 4}" font-size="11" fill="#d32f2f" text-anchor="middle">+</text><text x="${x0 - U * 0.9}" y="${y0 + U + 4}" font-size="12" fill="#1e63c6" text-anchor="middle">−</text>`;
  s += `<text x="${x0 - U * 0.9}" y="${y0 + U * 16 + 4}" font-size="11" fill="#d32f2f" text-anchor="middle">+</text><text x="${x0 - U * 0.9}" y="${y0 + U * 17 + 4}" font-size="12" fill="#1e63c6" text-anchor="middle">−</text>`;
  for (const h of HOLES) s += `<rect x="${h.x * U - 3.5}" y="${h.y * U - 3.5}" width="7" height="7" rx="1" fill="#3b3b3b"/>`;
  for (const [r, yy] of Object.entries(CL.BB_ROWS)) s += `<text x="${x0 - U * 0.9}" y="${(BB.y + yy) * U + 4}" font-size="10" fill="#8a8270" text-anchor="middle">${r}</text>`;
  for (let c = 0; c < BB.cols; c += 5) { s += `<text x="${(BB.x + c) * U}" y="${(BB.y + 2.3) * U}" font-size="9" fill="#8a8270" text-anchor="middle">${c + 1}</text><text x="${(BB.x + c) * U}" y="${(BB.y + 15.05) * U}" font-size="9" fill="#8a8270" text-anchor="middle">${c + 1}</text>`; }
  bbArt = `<g pointer-events="none">${s}</g>`;
  return bbArt;
}

const CATS = ['Power', 'Basics', 'Inputs', 'Outputs', 'Tools'];
let audio = null;
let mutedAll = false;

function mount(host, opts) {
  injectCss();
  opts = opts || {};
  const ro = !!opts.readOnly;
  let d = CL.normalize(opts.value);
  if (opts.lockView) d.view = opts.lockView;
  let mode = d.view;
  let sel = null; // {k:'part'|'wire', id}
  let zoom = 1;
  const touchUI = !!(global.matchMedia && global.matchMedia('(pointer: coarse)').matches);
  const undo = [];
  let cc = null, dirty = true, res = null;
  const smooth = new Map();
  const env = { pins: {}, _mem: null };
  let serialText = '', hints = [], runErr = '', plotData = [], plotOn = false;
  const readCache = new Map();
  let lastBtn = { t: 0, id: null };
  const transient = new Map();
  let destroyed = false;

  const sheet = () => d[mode];
  const save = () => { if (!ro && opts.onChange) opts.onChange(CL.serialize(d)); };
  const snapshot = () => { undo.push(JSON.stringify(CL.serialize(d))); if (undo.length > 60) undo.shift(); };
  const commit = () => { dirty = true; readCache.clear(); renderSvg(); renderSide(); renderCodeVis(); save(); };

  /* ---------- DOM */
  const root = el('div', { class: 'cl' + (ro ? ' ro' : '') });
  const svgWrap = el('div', { class: 'cl-stage' });
  const tip = el('div', { class: 'cl-tip', hidden: true });
  svgWrap.append(tip);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${W * U} ${H * U}`);
  svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Circuit workspace');
  svgWrap.append(svg);
  const side = el('div', { class: 'cl-side', 'aria-live': 'polite' });
  const pal = el('div', { class: 'cl-pal' });
  const viewBtns = {};
  const top = el('div', { class: 'cl-top' },
    opts.title ? el('span', { class: 'cl-title' }, opts.title) : null,
    opts.lockView ? null : el('span', { class: 'cl-seg' },
      viewBtns.bb = el('button', { onclick: () => setMode('bb') }, 'Breadboard'),
      viewBtns.sch = el('button', { onclick: () => setMode('sch') }, 'Schematic')),
    ro ? null : el('button', { onclick: doUndo, title: 'Undo (Ctrl+Z)' }, 'Undo'),
    ro ? null : el('button', { onclick: () => rotateSel(), title: 'Rotate selected part (R)' }, 'Rotate'),
    ro ? null : el('button', { onclick: () => deleteSel(), title: 'Delete selected (Delete key)' }, 'Delete'),
    el('span', { class: 'cl-sp' }),
    el('button', { onclick: () => setZoom(-1), 'aria-label': 'Zoom out' }, '−'),
    el('button', { onclick: () => setZoom(1), 'aria-label': 'Zoom in' }, '+'),
    el('button', { onclick: toggleMute, title: 'Sound on or off' }, mutedAll ? 'Sound off' : 'Sound on'),
    opts.onReset ? el('button', { class: 'warnb', onclick: ev => twice(ev.target, 'Start over', () => opts.onReset()) }, 'Start over') : null,
    !ro && !opts.onReset ? el('button', { class: 'warnb', onclick: ev => twice(ev.target, 'Clear', clearAll) }, 'Clear') : null);
  /* asks for a second click instead of a browser dialog, which embedded pages may block */
  function twice(btn, label, fn) { if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = label; fn(); return; } btn.dataset.armed = '1'; btn.textContent = (touchUI ? 'Tap' : 'Click') + ' again to ' + label.toLowerCase(); setTimeout(() => { if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = label; } }, 3000); }
  const intro = opts.intro ? el('div', { class: 'cl-intro', html: opts.intro }) : null;
  const main = el('div', { class: 'cl-main' }, svgWrap, side);
  // code area
  const codeTa = el('textarea', { spellcheck: false, 'aria-label': 'Arduino sketch', readOnly: false, value: d.code || '', placeholder: '// Write your Arduino sketch here, then press Run.\nvoid setup() {\n}\nvoid loop() {\n}' });
  codeTa.addEventListener('keydown', ev => { if (ev.key === 'Tab' && !ev.shiftKey) { ev.preventDefault(); const a = codeTa.selectionStart; codeTa.setRangeText('  ', a, codeTa.selectionEnd, 'end'); d.code = codeTa.value; saveCodeSoon(); } });
  let codeTimer = null; const saveCodeSoon = () => { clearTimeout(codeTimer); codeTimer = setTimeout(save, 600); };
  codeTa.addEventListener('input', () => { d.code = codeTa.value; saveCodeSoon(); });
  const outPre = el('pre', { 'aria-label': 'Serial monitor', 'aria-live': 'off' });
  const plotCv = el('canvas', { width: 600, height: 150, hidden: true });
  const runBtn = el('button', { class: 'go', onclick: () => runCode() }, '▶ Run sketch');
  const stopBtn = el('button', { onclick: () => stopCode(), disabled: true }, '■ Stop');
  const plotBtn = el('button', { onclick: () => { plotOn = !plotOn; plotCv.hidden = !plotOn; plotBtn.classList.toggle('on', plotOn); } }, 'Plotter');
  const sendIn = el('input', { type: 'text', placeholder: 'Send to Serial…', 'aria-label': 'Send text to the sketch' });
  const sendBox = el('form', { class: 'cl-send', onsubmit: ev => { ev.preventDefault(); if (runner.st.serialIn) runner.st.serialIn.push(...(sendIn.value + '\n')); sendIn.value = ''; } }, sendIn, el('button', { type: 'submit' }, 'Send'));
  const codeBox = el('div', { class: 'cl-code' }, codeTa,
    el('div', { class: 'cl-out' }, el('div', { class: 'cl-bar' }, runBtn, stopBtn, el('span', { class: 'cl-sp' }), plotBtn, el('button', { onclick: () => { serialText = ''; plotData = []; runErr = ''; hints = []; renderOut(); } }, 'Clear')), outPre, plotCv, sendBox));
  const showCodeBtn = el('button', { onclick: () => { codeBox.hidden = false; showCodeBtn.hidden = true; } }, 'Show code');
  root.append(top, intro || '', ro ? '' : pal, main, codeBox);
  host.replaceChildren(root);

  /* ---------- palette */
  if (!ro) {
    for (const cat of CATS) {
      pal.append(el('h4', {}, cat));
      for (const [t, def] of Object.entries(PARTS)) if (def.cat === cat) pal.append(el('button', { onclick: () => addPart(t), title: 'Add ' + def.label }, def.label.replace(/ \(.*\)/, '')));
    }
  }

  /* ---------- runner */
  const runner = CL.makeRunner({
    read(n) { return readPin(n); },
    onSerial(s) { serialText += s; if (serialText.length > 20000) serialText = serialText.slice(-15000); if (s === '\n') addPlot(); outDirty = true; },
    onError(m) { runErr = m; outDirty = true; setRunning(false); },
    onHint(m) { if (!hints.includes(m)) { hints.push(m); outDirty = true; } },
    onPins() { env.pins = runner.st.pins; readCache.clear(); },
    onStopped() { setRunning(false); },
    echo(n) { return echoFor(n); }
  });
  let outDirty = true;
  function addPlot() { const lines = serialText.split('\n'); const last = lines[lines.length - 2] || ''; const nums = last.split(/[\s,\t]+/).map(Number).filter(x => isFinite(x) && last.trim() !== ''); if (nums.length) { plotData.push(nums); if (plotData.length > 300) plotData.shift(); } }
  function setRunning(on) { runBtn.disabled = on; stopBtn.disabled = !on; runBtn.textContent = on ? 'Running…' : '▶ Run sketch'; }
  function runCode() {
    ensureAudio();
    serialText = ''; runErr = ''; hints = []; plotData = []; outDirty = true;
    for (const p of sheet().parts) if (p.t === 'led') p.burnt = false;
    const ok = runner.start(codeTa.value); setRunning(ok); if (!ok) renderOut();
  }
  function stopCode() { runner.stop(); setRunning(false); stopSound(); }
  function renderOut() {
    outPre.replaceChildren(serialText || (runner.st.running ? '' : 'Serial Monitor: output from Serial.print appears here.'));
    if (runErr) outPre.append(el('div', { class: 'cl-err' }, '\n' + runErr));
    for (const h of hints) outPre.append(el('div', { style: 'color:#ffd28a' }, '\nTip: ' + h));
    outPre.scrollTop = outPre.scrollHeight;
  }
  function drawPlot() {
    if (!plotOn) return; const ctx = plotCv.getContext('2d'), w = plotCv.width, h = plotCv.height; ctx.fillStyle = '#15231B'; ctx.fillRect(0, 0, w, h);
    if (!plotData.length) { ctx.fillStyle = '#9fb58a'; ctx.font = '13px sans-serif'; ctx.fillText('Print numbers with Serial.println to graph them.', 10, 20); return; }
    let mn = Infinity, mx = -Infinity; for (const r of plotData) for (const v of r) { mn = Math.min(mn, v); mx = Math.max(mx, v); } if (mx - mn < 1e-9) { mx += 1; mn -= 1; }
    const cols = ['#7cfc00', '#ffca28', '#4fc3f7', '#ff8a80'];
    const nser = Math.max(...plotData.map(r => r.length));
    for (let k = 0; k < nser; k++) { ctx.strokeStyle = cols[k % 4]; ctx.lineWidth = 1.5; ctx.beginPath(); plotData.forEach((r, i) => { if (r[k] == null) return; const x = i / 299 * w, y = h - 8 - (r[k] - mn) / (mx - mn) * (h - 16); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); }
    ctx.fillStyle = '#9fb58a'; ctx.font = '11px monospace'; ctx.fillText(String(+mx.toFixed(2)), 4, 12); ctx.fillText(String(+mn.toFixed(2)), 4, h - 4);
  }
  function hasBoard() { return sheet().parts.some(p => p.t === 'board'); }
  function renderCodeVis() { const show = hasBoard() || (d.code || '').trim() !== ''; codeBox.hidden = !show; if (!show && runner.st.running) stopCode(); }

  /* ---------- reading pins (the simulated microcontroller asks the circuit) */
  function ensureCompiled() { if (dirty || !cc) { cc = CL.compile(sheet(), mode); dirty = false; env._mem = null; } }
  function boardNet(n) { ensureCompiled(); if (!cc.board) return -1; const name = n < 14 ? 'D' + n : 'A' + (n - 14); const net = cc.board.pn[name]; return net == null ? -1 : net; }
  function readPin(n) {
    if (readCache.has(n)) return readCache.get(n);
    ensureCompiled(); if (!cc.board) return null;
    const net = boardNet(n); if (net < 0) return null;
    phaseStep(false);
    const r1 = CL.simulate(cc, env); const v1 = r1.volt(net);
    const env2 = Object.assign({}, env, { probe: n, _mem: null }); const r2 = CL.simulate(cc, env2); const v2 = r2.volt(net);
    let out = Math.abs(v2 - v1) > 1 ? null : v1;
    if (Date.now() - lastBtn.t < 6 && out !== null) { const b = cc.comp.find(c => c.p.id === lastBtn.id); if (b && Object.values(b.pn).some(x => connectedVia(x, net))) out = Math.random() < 0.5 ? 0 : 5; }
    readCache.set(n, out); return out;
  }
  function connectedVia(a, b) { return a === b || true; }
  function echoFor(n) {
    ensureCompiled(); const net = boardNet(n); if (net < 0) return 0;
    const us = cc.comp.find(c => c.p.t === 'ultrasonic' && c.pn.ECHO === net);
    if (!us) { runner.st && hintOnce('No distance sensor Echo pin is wired to pin ' + n + '.'); return 0; }
    const st = CL.simulate(cc, Object.assign({}, env, { _mem: null })).states.get(us.p.id); if (!st || !st.powered) { hintOnce('The distance sensor needs VCC to 5V and GND to GND.'); return 0; }
    const trigOk = Object.entries(runner.st.pins).some(([pn, s]) => s.mode === 'out' && boardNet(Number(pn)) === us.pn.TRIG);
    if (!trigOk) { hintOnce('Set the Trig pin as an OUTPUT and wire it to the sensor Trig.'); return 0; }
    const cm = Math.max(2, Math.min(400, us.p.p.cm)); return Math.round(cm * 58.3 * (1 + (Math.random() - 0.5) * 0.02));
  }
  function hintOnce(m) { if (!hints.includes(m)) { hints.push(m); outDirty = true; } }

  /* ---------- svg rendering */
  function partSvg(p) {
    const def = PARTS[p.t]; const s = sel && sel.k === 'part' && sel.id === p.id;
    let pinsDots = '';
    for (const pin of def.pins[mode]) pinsDots += `<circle cx="${pin.x}" cy="${pin.y}" r="0.16" fill="${mode === 'sch' ? '#222' : '#c0c0c0'}" stroke="#555" stroke-width="0.03" opacity="${mode === 'sch' ? 0.9 : 0.8}"/>`;
    return `<g class="cl-part${s ? ' sel' : ''}" data-pid="${esc(p.id)}" data-mode="${mode}" transform="translate(${p.x * U} ${p.y * U}) scale(${U}) rotate(${(p.r || 0) * 90})" style="cursor:${ro ? 'default' : 'move'}">${def.draw(p, mode)}${pinsDots}</g>`;
  }
  function bbCurve(w) { const dx = w.x2 - w.x1, dy = w.y2 - w.y1, L = Math.hypot(dx, dy); if (L <= 2.01) return null; let nx = -dy / L, ny = dx / L; if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; } const k = Math.min(0.12 * L, 2.2); return [(w.x1 + w.x2) / 2 + nx * k, (w.y1 + w.y2) / 2 + ny * k]; }
  function samplePath(w) { if (mode === 'sch') return CL.wirePath(w, mode); const c = bbCurve(w); if (!c) return [[w.x1, w.y1], [w.x2, w.y2]]; const out = []; for (let i = 0; i <= 12; i++) { const t = i / 12, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, e = t * t; out.push([a * w.x1 + b * c[0] + e * w.x2, a * w.y1 + b * c[1] + e * w.y2]); } return out; }
  function wireSvg(w) {
    const pts = samplePath(w).map(([x, y]) => (x * U).toFixed(1) + ',' + (y * U).toFixed(1)).join(' ');
    const col = mode === 'sch' ? '#1b3a2a' : (CL.WIRE_COLORS[w.c] || '#1e63c6');
    const s = sel && sel.k === 'wire' && sel.id === w.id;
    const wd = mode === 'sch' ? 2 : 4.5;
    return `<g class="cl-wire" data-wid="${esc(w.id)}">${s ? `<polyline points="${pts}" fill="none" stroke="#f57c00" stroke-width="${wd + 5}" stroke-linecap="round" stroke-linejoin="round" opacity="0.6"/>` : ''}` +
      (mode === 'bb' ? `<polyline points="${pts}" fill="none" stroke="#0005" stroke-width="${wd + 1.5}" stroke-linecap="round"/>` : '') +
      `<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="${wd}" stroke-linecap="round" stroke-linejoin="round"/>` +
      (mode === 'bb' ? `<circle cx="${w.x1 * U}" cy="${w.y1 * U}" r="3" fill="#9e9e9e"/><circle cx="${w.x2 * U}" cy="${w.y2 * U}" r="3" fill="#9e9e9e"/>` : junctionDots(w)) + '</g>';
  }
  function junctionDots(w) {
    // a dot where 3 or more things meet, as on a printed schematic
    let s = ''; for (const [x, y] of [[w.x1, w.y1], [w.x2, w.y2]]) { if (countAt(x, y) >= 3) s += `<circle cx="${x * U}" cy="${y * U}" r="3.5" fill="#1b3a2a"/>`; } return s;
  }
  function countAt(x, y) { let n = 0; for (const w of sheet().wires) { if (w.x1 === x && w.y1 === y) n++; if (w.x2 === x && w.y2 === y) n++; } for (const p of sheet().parts) for (const pin of PARTS[p.t].pins[mode]) { const q = CL.pinPos(p, pin); if (q.x === x && q.y === y) n++; } return n; }
  let overlay = '';
  function renderSvg() {
    const s = sheet();
    let out = `<rect width="${W * U}" height="${H * U}" fill="${mode === 'sch' ? '#fbfcf7' : '#f7f9f2'}"/>`;
    out += `<defs><pattern id="cl-dots-${uid}" width="${U}" height="${U}" patternUnits="userSpaceOnUse"><circle cx="0" cy="0" r="0.9" fill="#c9d6b8"/></pattern></defs><rect width="${W * U}" height="${H * U}" fill="url(#cl-dots-${uid})"/>`;
    if (mode === 'bb') out += breadboardSvg();
    out += '<g class="cl-parts">' + s.parts.map(partSvg).join('') + '</g>';
    out += '<g class="cl-wires">' + s.wires.map(wireSvg).join('') + '</g>';
    out += `<g class="cl-ov" pointer-events="none">${overlay}</g>`;
    svg.innerHTML = out;
    for (const b in viewBtns) viewBtns[b].classList.toggle('on', b === mode);
    partEls = new Map([...svg.querySelectorAll('g.cl-part')].map(g => [g.dataset.pid, g]));
  }
  const uid = CL.uid();
  let partEls = new Map();
  function setOverlay(s) { overlay = s; const g = svg.querySelector('g.cl-ov'); if (g) g.innerHTML = s; }

  /* ---------- side panel */
  let sideReadEls = null;
  function renderSide() {
    const s = sheet(); side.replaceChildren(); sideReadEls = null;
    const tasksEl = el('div', { class: 'cl-tasks' });
    if (sel && sel.k === 'part') {
      const p = s.parts.find(x => x.id === sel.id); if (!p) { sel = null; return renderSide(); }
      const def = PARTS[p.t];
      add(side, el('h4', {}, def.label));
      const set = (k, v) => { snapshot(); p.p[k] = v; if (k === 'color') p.burnt = false; commit(); };
      const live = (k, v) => { p.p[k] = v; dirty = true; readCache.clear(); renderPartOnly(p); };
      const slider = (lab, k, min, max, step, f) => { const out = el('span', {}, f(p.p[k])); return [el('label', {}, lab, ': ', out), el('input', { type: 'range', min, max, step, value: p.p[k], oninput: ev => { live(k, Number(ev.target.value)); out.textContent = f(p.p[k]); }, onchange: () => save() })]; };
      if (p.t === 'resistor') add(side, el('label', {}, 'Resistance'), el('select', { onchange: ev => set('ohms', Number(ev.target.value)), disabled: ro }, ...[...new Set(CL.RVALUES.concat([p.p.ohms]))].sort((a, b) => a - b).map(v => el('option', { value: v, selected: v === p.p.ohms }, CL.fmtR(v)))),
        ro ? null : el('label', {}, 'Or type a value (Ω)'), ro ? null : el('input', { type: 'number', min: 1, max: 10000000, value: p.p.ohms, onchange: ev => { const v = Math.max(1, Math.min(1e7, Number(ev.target.value) || 220)); set('ohms', v); } }));
      if (p.t === 'led') add(side, el('label', {}, 'Color'), el('select', { onchange: ev => set('color', ev.target.value), disabled: ro }, ...Object.keys(CL.LED_COLORS).map(c => el('option', { value: c, selected: c === p.p.color }, c))));
      if (p.t === 'led' || p.t === 'rgb') add(side, el('p', { class: 'small', style: 'margin:6px 0 0;font-size:.82rem' }, p.t === 'led' ? 'The longer leg (+, bent) is the anode. Current flows in through it.' : 'Common-cathode: the long leg goes to GND.'));
      if (p.t === 'battery') add(side, el('label', {}, 'Voltage'), el('select', { onchange: ev => set('volts', Number(ev.target.value)), disabled: ro }, ...[1.5, 3, 4.5, 6, 9].map(v => el('option', { value: v, selected: v === p.p.volts }, v + ' V'))));
      if (p.t === 'pot') add(side, ...slider('Knob', 'pos', 0, 1, 0.01, v => Math.round(v * 100) + '%'), el('label', {}, 'Total resistance'), el('select', { onchange: ev => set('ohms', Number(ev.target.value)), disabled: ro }, ...[1000, 10000, 100000].map(v => el('option', { value: v, selected: v === p.p.ohms }, CL.fmtR(v)))));
      if (p.t === 'ldr') add(side, ...slider('Light level', 'light', 0, 1, 0.01, v => v < 0.15 ? 'dark' : v > 0.85 ? 'bright' : Math.round(v * 100) + '%'));
      if (p.t === 'tmp36') add(side, ...slider('Room temperature', 'temp', -10, 50, 0.5, v => v + ' °C'));
      if (p.t === 'ultrasonic') add(side, ...slider('Object distance', 'cm', 2, 300, 1, v => v + ' cm'));
      if (p.t === 'meter') add(side, el('label', {}, 'Dial'), el('select', { onchange: ev => set('mode', ev.target.value) }, ...[['V', 'Volts (V), connect across a part'], ['A', 'Milliamps (mA), connect in series'], ['R', 'Ohms (Ω), power off first']].map(([v, l]) => el('option', { value: v, selected: v === p.p.mode }, l))));
      if (p.t === 'switch') add(side, el('button', { style: 'margin-top:8px', onclick: () => { p.p.pos ^= 1; dirty = true; renderPartOnly(p); save(); } }, 'Flip the switch'));
      if (p.t === 'button') { const b = el('button', { style: 'margin-top:8px;touch-action:none' }, 'Hold to press'); const dn = ev => { ev.preventDefault(); press(p, true); }, up = () => press(p, false); b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); add(side, b); }
      sideReadEls = el('div', { class: 'cl-read' }, '…'); add(side, sideReadEls);
      if (!ro) add(side, el('div', { style: 'display:flex;gap:6px;margin-top:8px' }, el('button', { onclick: () => rotateSel() }, 'Rotate'), el('button', { class: 'warnb', onclick: () => deleteSel() }, 'Delete')));
    } else if (sel && sel.k === 'wire') {
      const w = s.wires.find(x => x.id === sel.id); if (!w) { sel = null; return renderSide(); }
      add(side, el('h4', {}, 'Wire'));
      if (mode === 'bb' && !ro) add(side, el('label', {}, 'Color'), el('div', { style: 'display:flex;flex-wrap:wrap;gap:4px' }, ...Object.entries(CL.WIRE_COLORS).map(([n, c]) => el('button', { title: n, 'aria-label': n + ' wire', style: `width:26px;height:26px;padding:0;background:${c};border-color:${w.c === n ? '#f57c00' : '#888'};border-width:${w.c === n ? 3 : 1.5}px`, onclick: () => { snapshot(); w.c = n; lastColor = n; commit(); } }))),
        el('p', { style: 'font-size:.8rem;margin:6px 0 0' }, 'Tip: red for 5V or +, black for GND.'));
      if (!ro) add(side, el('div', { style: 'margin-top:8px' }, el('button', { class: 'warnb', onclick: () => deleteSel() }, 'Delete wire')));
    } else {
      add(side, el('h4', {}, ro ? 'Circuit' : 'How to build'));
      if (!ro) add(side, el('div', { style: 'font-size:.84rem' }, ...(touchUI ? ['Tap a part in the parts bin to add it, then drag it into place.', 'Drag from a hole or a leg to draw a wire, or tap one hole and then another.', 'Tap a part to change it. Use Rotate and Delete at the top.', 'Touch a hole to see which holes connect to it and its voltage.', 'Pinch or use + and − to zoom. Drag an empty spot, or use two fingers, to move around.']
        : ['Add parts from the bin on the left, then drag them into place.', 'Drag from a hole or a leg to draw a wire.', 'Click a part to change it. R rotates, Delete removes.', 'Point at any hole to see which holes connect to it and its voltage.']).map((t, i, a) => el('p', { style: i === a.length - 1 ? 'margin:0' : 'margin:0 0 4px' }, t))));
    }
    add(side, warnBox = el('div', {}), tasksEl);
    tasksBox = tasksEl; lastWarnKey = ''; lastTaskKey = '';
  }
  let warnBox = null, tasksBox = null, lastWarnKey = '', lastTaskKey = '', lastColor = 'blue';
  function renderPartOnly(p) { const g = partEls.get(p.id); if (!g) return renderSvg(); const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'g'); tmp.innerHTML = partSvg(p); const ng = tmp.firstChild; g.replaceWith(ng); partEls.set(p.id, ng); }

  /* ---------- editing actions */
  function setMode(m) { if (m === mode) return; mode = m; d.view = m; sel = null; dirty = true; readCache.clear(); renderSvg(); renderSide(); renderCodeVis(); save(); }
  /* zoom keeps the point at (cx, cy) on screen in place; the middle of the stage when no point is given */
  function zoomTo(z, cx, cy) {
    z = Math.max(1, Math.min(4, z)); if (Math.abs(z - zoom) < 0.001) return;
    const r = svgWrap.getBoundingClientRect();
    if (cx == null) { cx = r.left + r.width / 2; cy = r.top + Math.min(r.height, global.innerHeight || r.height) / 2; }
    const ox = cx - r.left + svgWrap.scrollLeft, oy = cy - r.top + svgWrap.scrollTop, k = z / zoom;
    zoom = z; svg.style.width = (zoom * 100) + '%';
    svgWrap.scrollLeft = ox * k - (cx - r.left); svgWrap.scrollTop = oy * k - (cy - r.top);
  }
  function setZoom(k) { zoomTo(Math.round((zoom + k * 0.5) * 2) / 2); }
  /* on a touch screen, start zoomed in far enough that breadboard holes are about 12px apart */
  if (touchUI && global.ResizeObserver) { const ro0 = new ResizeObserver(() => { const w = svgWrap.clientWidth; if (!w) return; ro0.disconnect(); if (zoom === 1) { const z = Math.min(3, Math.ceil((W * 12 / w) * 2) / 2); if (z > 1) { zoom = z; svg.style.width = (zoom * 100) + '%'; scrollToParts(); } } }); ro0.observe(svgWrap); }
  function scrollToParts() {
    let x0 = W, y0 = H; for (const p of sheet().parts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); } for (const w of sheet().wires) { x0 = Math.min(x0, w.x1, w.x2); y0 = Math.min(y0, w.y1, w.y2); }
    if (x0 === W) return; const k = svg.clientWidth / (W * U); svgWrap.scrollLeft = Math.max(0, (x0 - 3) * U * k); svgWrap.scrollTop = Math.max(0, (y0 - 3) * U * k);
  }
  /* scrolls the stage so grid point (x, y) is visible, e.g. after adding a part while zoomed in */
  function reveal(x, y) {
    const k = svg.clientWidth / (W * U); if (!k) return; const px = x * U * k, py = y * U * k, m = 60;
    if (px < svgWrap.scrollLeft + m || px > svgWrap.scrollLeft + svgWrap.clientWidth - m) svgWrap.scrollLeft = px - svgWrap.clientWidth / 2;
    if (py < svgWrap.scrollTop + m || py > svgWrap.scrollTop + svgWrap.clientHeight - m) svgWrap.scrollTop = py - svgWrap.clientHeight / 2;
  }
  function doUndo() { const s = undo.pop(); if (!s) return; const keepView = mode; d = CL.normalize(JSON.parse(s)); d.view = keepView; d.code = codeTa.value; sel = null; commit(); }
  function clearAll() { snapshot(); d[mode] = { parts: [], wires: [] }; sel = null; commit(); }
  function rotateSel() { if (ro || !sel || sel.k !== 'part') return; const p = sheet().parts.find(x => x.id === sel.id); if (!p) return; snapshot(); p.r = ((p.r || 0) + 1) % 4; commit(); }
  function deleteSel() { if (ro || !sel) return; snapshot(); const s = sheet(); if (sel.k === 'part') s.parts = s.parts.filter(p => p.id !== sel.id); else s.wires = s.wires.filter(w => w.id !== sel.id); sel = null; commit(); }
  function occupied() { const set = new Set(); for (const p of sheet().parts) for (const pin of PARTS[p.t].pins[mode]) { const q = CL.pinPos(p, pin); set.add(q.x + ',' + q.y); } for (const w of sheet().wires) { set.add(w.x1 + ',' + w.y1); set.add(w.x2 + ',' + w.y2); } return set; }
  const BIG = new Set(['board', 'battery', 'motor', 'servo', 'meter', 'lcd', 'ultrasonic']);
  function addPart(t) {
    const def = PARTS[t]; const occ = occupied(); const pins = def.pins[mode];
    const fits = (x, y, needHoles) => pins.every(pin => { const k = (x + pin.x) + ',' + (y + pin.y); return !occ.has(k) && x + pin.x >= 1 && x + pin.x < W - 1 && y + pin.y >= 1 && y + pin.y < H && (!needHoles || HOLE_AT.has(k)); }) && !sheet().parts.some(o => Math.abs(o.x - x) < 3 && Math.abs(o.y - y) < 3);
    let spot = null;
    if (mode === 'bb' && !BIG.has(t)) { outer: for (const row of ['e', 'c', 'h', 'j', 'a']) for (let c = 3; c < BB.cols - 4; c += 3) { const h = CL.hole(row, c); if (fits(h.x, h.y, true)) { spot = h; break outer; } } }
    if (!spot) { const yy = t === 'board' ? [4, 3, 14] : [24, 28, 20, 16, 12, 8, 6]; outer2: for (const y of yy) for (let x = 3; x < (mode === 'bb' ? 28 : W - 8); x += 2) { if (t === 'board' && mode === 'bb' && x > 8) break; if (fits(x, y, false)) { spot = { x, y }; break outer2; } } }
    if (!spot) spot = { x: 4, y: 8 };
    snapshot();
    const p = { id: CL.uid(), t, x: spot.x, y: spot.y, r: 0, p: JSON.parse(JSON.stringify(def.props)) };
    sheet().parts.push(p); sel = { k: 'part', id: p.id }; commit(); reveal(p.x, p.y);
  }
  function press(p, on) { if (!!p.pressed === on) return; p.pressed = on; lastBtn = { t: Date.now(), id: p.id }; dirty = true; readCache.clear(); renderPartOnly(p); }

  /* ---------- pointer handling */
  function gpt(ev) { const m = svg.getScreenCTM(); if (!m) return { fx: 0, fy: 0, x: 0, y: 0 }; const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; const q = pt.matrixTransform(m.inverse()); const fx = q.x / U, fy = q.y / U; return { fx, fy, x: Math.round(fx), y: Math.round(fy) }; }
  function pinAt(x, y) { for (const p of sheet().parts) for (const pin of PARTS[p.t].pins[mode]) { const q = CL.pinPos(p, pin); if (q.x === x && q.y === y) return { p, pin }; } return null; }
  function wireEndAt(x, y) { for (const w of sheet().wires) { if (w.x1 === x && w.y1 === y) return { w, end: 1 }; if (w.x2 === x && w.y2 === y) return { w, end: 2 }; } return null; }
  function onWireSeg(fx, fy) { let best = null, bd = 0.3; for (const w of sheet().wires) { const path = samplePath(w); for (let i = 0; i + 1 < path.length; i++) { const dd = segDist(fx, fy, path[i], path[i + 1]); if (dd < bd) { bd = dd; best = w; } } } return best; }
  function segDist(px, py, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; let t = l ? ((px - a[0]) * dx + (py - a[1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); }
  function connectable(x, y) { return (mode === 'bb' && HOLE_AT.has(x + ',' + y)) || !!pinAt(x, y) || !!wireEndAt(x, y) || (mode === 'sch' && !!onWireSeg(x, y)); }
  let drag = null;
  /* touch: one finger edits; a second finger cancels that edit and pans or pinch-zooms instead */
  const touches = new Map();
  function cancelDrag() {
    const dr = drag; drag = null; if (!dr) return;
    const restore = s => { const keepView = mode; d = CL.normalize(JSON.parse(s)); d.view = keepView; d.code = codeTa.value; sel = null; dirty = true; readCache.clear(); renderSvg(); renderSide(); };
    if (dr.k === 'press') press(dr.p, false);
    else if (dr.k === 'knob') save();
    else if (dr.k === 'wire') setOverlay('');
    else if (dr.k === 'wend') { const s = undo.pop(); if (dr.moved && s) restore(s); }
    else if (dr.k === 'part' && dr.moved) restore(dr.snap);
  }
  function pinchState() { const [a, b] = [...touches.values()]; return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, dist: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; }
  svg.addEventListener('pointerdown', ev => {
    if (ev.pointerType === 'touch') {
      touches.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (touches.size === 2) { cancelDrag(); pendingWire = null; setOverlay(''); tip.hidden = true; drag = { k: 'pinch', z0: zoom, ...pinchState(), pid: null }; try { svg.setPointerCapture(ev.pointerId); } catch (_) { } return; }
      if (touches.size > 2) return;
    }
    if (drag && drag.pid !== ev.pointerId) return;
    onDown(ev);
    if (drag) drag.pid = ev.pointerId;
    if (ev.pointerType === 'touch' && drag && drag.k === 'wire') hover(gpt(ev), true);
  });
  function onDown(ev) {
    if (ev.button > 0) return;
    const g = gpt(ev); const near = Math.abs(g.fx - g.x) < 0.42 && Math.abs(g.fy - g.y) < 0.42;
    const actEl = ev.target.closest && ev.target.closest('[data-act]'); const partEl = ev.target.closest && ev.target.closest('g.cl-part');
    if (actEl && partEl) {
      const p = sheet().parts.find(x => x.id === partEl.dataset.pid); const act = actEl.dataset.act;
      if (p) { ev.preventDefault(); svg.setPointerCapture(ev.pointerId);
        if (act === 'press') { press(p, true); drag = { k: 'press', p }; return; }
        if (act === 'toggle') { p.p.pos ^= 1; dirty = true; readCache.clear(); renderPartOnly(p); save(); drag = { k: 'none' }; return; }
        if (act === 'mode') { p.p.mode = { V: 'A', A: 'R', R: 'V' }[p.p.mode]; dirty = true; renderPartOnly(p); if (sel && sel.id === p.id) renderSide(); save(); drag = { k: 'none' }; return; }
        if (act === 'knob') { drag = { k: 'knob', p, sy: ev.clientY, s0: p.p.pos }; return; } }
    }
    if (ro) return;
    svg.setPointerCapture(ev.pointerId);
    if (sel && sel.k === 'wire' && near) { const w = sheet().wires.find(x => x.id === sel.id); if (w && ((w.x1 === g.x && w.y1 === g.y) || (w.x2 === g.x && w.y2 === g.y))) { snapshot(); drag = { k: 'wend', w, end: w.x1 === g.x && w.y1 === g.y ? 1 : 2, moved: false }; return; } }
    if (pendingWire && near && connectable(g.x, g.y)) { const pw = pendingWire; pendingWire = null; if (pw.x === g.x && pw.y === g.y) setOverlay(''); else finishWire(pw, g.x, g.y); drag = { k: 'none' }; return; }
    if (near && connectable(g.x, g.y) && !(partEl && !pinAt(g.x, g.y) && !HOLE_AT.has(g.x + ',' + g.y))) { drag = { k: 'wire', x: g.x, y: g.y, ex: g.x, ey: g.y }; return; }
    if (partEl) { const p = sheet().parts.find(x => x.id === partEl.dataset.pid); if (p) { sel = { k: 'part', id: p.id }; const ends = []; for (const pin of PARTS[p.t].pins[mode]) { const q = CL.pinPos(p, pin); for (const w of sheet().wires) { if (w.x1 === q.x && w.y1 === q.y) ends.push([w, 1]); if (w.x2 === q.x && w.y2 === q.y) ends.push([w, 2]); } }
      drag = { k: 'part', p, sx: g.fx, sy: g.fy, ox: p.x, oy: p.y, ends, moved: false, snap: JSON.stringify(CL.serialize(d)) }; renderSvg(); renderSide(); return; } }
    const w = onWireSeg(g.fx, g.fy); if (w) { sel = { k: 'wire', id: w.id }; drag = { k: 'none' }; renderSvg(); renderSide(); return; }
    if (pendingWire) { finishWire(pendingWire, g.x, g.y); pendingWire = null; drag = { k: 'none' }; return; }
    if (sel) { sel = null; renderSvg(); renderSide(); }
    /* a finger on an empty spot moves the view: the stage first, then the page once the stage reaches its edge */
    drag = ev.pointerType === 'touch' ? { k: 'pan', x: ev.clientX, y: ev.clientY } : { k: 'none' };
  }
  let pendingWire = null;
  svg.addEventListener('pointermove', ev => {
    if (touches.has(ev.pointerId)) touches.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (drag && drag.k === 'pinch') { if (touches.size < 2) return; const st = pinchState();
      svgWrap.scrollLeft -= st.cx - drag.cx; svgWrap.scrollTop -= st.cy - drag.cy; drag.cx = st.cx; drag.cy = st.cy;
      zoomTo(drag.z0 * st.dist / drag.dist, st.cx, st.cy); return; }
    if (drag && drag.pid != null && drag.pid !== ev.pointerId) return;
    if (drag && drag.k === 'pan') { const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y; drag.x = ev.clientX; drag.y = ev.clientY;
      const t0 = svgWrap.scrollTop; svgWrap.scrollLeft -= dx; svgWrap.scrollTop -= dy; const left = dy + (svgWrap.scrollTop - t0);
      if (Math.abs(left) >= 1) global.scrollBy(0, -left); return; }
    const g = gpt(ev);
    if (!drag) { if (ev.pointerType !== 'touch') hover(g); return; }
    if (drag.k === 'knob') { const p = drag.p; p.p.pos = Math.max(0, Math.min(1, drag.s0 + (drag.sy - ev.clientY) / 120)); dirty = true; readCache.clear(); renderPartOnly(p); if (sel && sel.id === p.id) renderSide(); return; }
    if (drag.k === 'wire') { drag.ex = g.x; drag.ey = g.y; drawTemp(drag.x, drag.y, g.x, g.y); hover(g, true); return; }
    if (drag.k === 'wend') { const w = drag.w; if (drag.end === 1) { w.x1 = g.x; w.y1 = g.y; } else { w.x2 = g.x; w.y2 = g.y; } drag.moved = true; dirty = true; renderSvg(); return; }
    if (drag.k === 'part') { const dx = Math.round(g.fx - drag.sx), dy = Math.round(g.fy - drag.sy); const p = drag.p; const nx = Math.max(0, Math.min(W - 1, drag.ox + dx)), ny = Math.max(0, Math.min(H - 1, drag.oy + dy));
      if (nx !== p.x || ny !== p.y) { const ddx = nx - p.x, ddy = ny - p.y; p.x = nx; p.y = ny; for (const [w, e] of drag.ends) { if (e === 1) { w.x1 += ddx; w.y1 += ddy; } else { w.x2 += ddx; w.y2 += ddy; } } drag.moved = true; dirty = true; renderSvg(); } }
  });
  const endDrag = ev => {
    touches.delete(ev.pointerId);
    if (drag && drag.k === 'pinch') { if (!touches.size) drag = null; return; }
    if (!drag || (drag.pid != null && drag.pid !== ev.pointerId)) return;
    if (ev.type === 'pointercancel') { cancelDrag(); return; }
    const dr = drag; drag = null;
    if (dr.k === 'press') press(dr.p, false);
    else if (dr.k === 'knob') save();
    else if (dr.k === 'wire') { setOverlay(''); if (dr.ex !== dr.x || dr.ey !== dr.y) finishWire(dr, dr.ex, dr.ey); else { pendingWire = dr; drawTemp(dr.x, dr.y, dr.x, dr.y); } }
    else if (dr.k === 'wend') { if (dr.moved) { if (dr.w.x1 === dr.w.x2 && dr.w.y1 === dr.w.y2) { sheet().wires = sheet().wires.filter(x => x !== dr.w); sel = null; } commit(); } else undo.pop(); }
    else if (dr.k === 'part') { if (dr.moved) { undo.push(dr.snap); commit(); } }
  };
  svg.addEventListener('pointerup', endDrag); svg.addEventListener('pointercancel', endDrag);
  let tipTimer = null;
  svg.addEventListener('pointerleave', ev => {
    if (ev.pointerType === 'touch') { clearTimeout(tipTimer); tipTimer = setTimeout(() => { if (!drag) tip.hidden = true; }, 1800); return; }
    tip.hidden = true; if (!drag && !pendingWire) setOverlay(''); });
  function finishWire(dr, x, y) {
    if (x === dr.x && y === dr.y) { setOverlay(''); return; }
    snapshot(); const w = { id: CL.uid(), x1: dr.x, y1: dr.y, x2: x, y2: y, c: autoColor(dr.x, dr.y, x, y) };
    sheet().wires.push(w); sel = { k: 'wire', id: w.id }; setOverlay(''); commit();
  }
  function autoColor(x1, y1, x2, y2) {
    const by = (x, y) => { const h = HOLE_AT.get(x + ',' + y); if (h && h.g.endsWith('+')) return 'red'; if (h && h.g.endsWith('-')) return 'black'; const pa = pinAt(x, y); if (pa) { const n = pa.pin.n; if (/^GND/.test(n) || n === '-' || n === 'COM') return 'black'; if (n === '5V' || n === '3V3' || n === '+' || n === 'VCC' || n === 'V+') return 'red'; } return null; };
    return by(x1, y1) || by(x2, y2) || lastColor;
  }
  function drawTemp(x1, y1, x2, y2) {
    const pts = CL.wirePath({ x1, y1, x2, y2 }, mode).map(([a, b]) => a * U + ',' + b * U).join(' ');
    setOverlay(`<polyline points="${pts}" fill="none" stroke="#f57c00" stroke-width="4" stroke-dasharray="6 4" stroke-linecap="round"/><circle cx="${x1 * U}" cy="${y1 * U}" r="5" fill="none" stroke="#f57c00" stroke-width="2"/>`);
  }
  function hover(g, keepOverlay) {
    const near = Math.abs(g.fx - g.x) < 0.42 && Math.abs(g.fy - g.y) < 0.42;
    if (!near || !connectable(g.x, g.y)) { tip.hidden = true; if (!keepOverlay && !pendingWire) setOverlay(''); else if (pendingWire) drawTemp(pendingWire.x, pendingWire.y, g.x, g.y); return; }
    ensureCompiled();
    const root = cc.uf.f(g.x + ',' + g.y);
    let hl = '';
    if (mode === 'bb') for (const h of HOLES) if (cc.uf.f(h.x + ',' + h.y) === root) hl += `<rect x="${h.x * U - 5}" y="${h.y * U - 5}" width="10" height="10" rx="2" fill="none" stroke="#2e7d32" stroke-width="2"/>`;
    hl += `<circle cx="${g.x * U}" cy="${g.y * U}" r="6" fill="none" stroke="#f57c00" stroke-width="2"/>`;
    if (pendingWire) { drawTemp(pendingWire.x, pendingWire.y, g.x, g.y); } else if (!keepOverlay) setOverlay(hl);
    const net = cc.netOfPoint(g.x, g.y); const h = HOLE_AT.get(g.x + ',' + g.y); const pa = pinAt(g.x, g.y);
    let label = mode === 'bb' && h ? (h.name ? 'Hole ' + h.name : (h.g[1] === 'T' ? 'Top ' : 'Bottom ') + (h.g.endsWith('+') ? '+ rail' : '− rail')) : '';
    if (pa) label = PARTS[pa.p.t].label.replace(/ \(.*\)/, '') + ' ' + pinName(pa.p.t, pa.pin.n);
    let volts = 'not connected to a part';
    if (net >= 0 && res && cc.ref >= 0) volts = CL.fmtV(res.volt(net)); else if (net >= 0 && res) volts = 'connected';
    tip.textContent = (label ? label + ': ' : '') + volts; tip.hidden = false;
    const r = svgWrap.getBoundingClientRect(), m = svg.getScreenCTM();
    const pt = svg.createSVGPoint(); pt.x = g.x * U; pt.y = g.y * U; const sp = pt.matrixTransform(m);
    tip.style.left = (sp.x - r.left + svgWrap.scrollLeft) + 'px'; tip.style.top = (sp.y - r.top + svgWrap.scrollTop) + 'px';
  }
  function pinName(t, n) { const M = { A: '(+ anode)', K: '(− cathode)', W: '(middle, wiper)', VS: '+Vs', OUT: 'Vout', E: 'emitter', B: 'base', C: t === 'switch' ? 'common' : 'collector', VA: 'red probe', COM: 'black probe', '+': '+', '-': '−', '1': 'leg 1', '2': 'leg 2', '3': 'leg 3' }; return M[n] || n; }

  const keyH = ev => {
    if (ro || !root.isConnected) return; if (!root.contains(document.activeElement) && document.activeElement !== document.body) return;
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (ev.key === 'r' || ev.key === 'R') { if (sel) { rotateSel(); ev.preventDefault(); } }
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && sel) { deleteSel(); ev.preventDefault(); }
    else if (ev.key === 'Escape') { pendingWire = null; sel = null; setOverlay(''); renderSvg(); renderSide(); }
    else if ((ev.ctrlKey || ev.metaKey) && ev.key === 'z') { doUndo(); ev.preventDefault(); }
  };
  root.tabIndex = -1; root.addEventListener('keydown', keyH);
  svg.addEventListener('pointerdown', () => root.focus({ preventScroll: true }));

  /* ---------- sound */
  function ensureAudio() { try { if (!audio) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; audio = { ctx: new C(), osc: null, gain: null }; } if (audio.ctx.state === 'suspended') audio.ctx.resume(); } catch (_) { } }
  function soundAt(f) {
    if (!audio || mutedAll || !f) { stopSound(); return; }
    if (!audio.osc) { audio.osc = audio.ctx.createOscillator(); audio.osc.type = 'square'; audio.gain = audio.ctx.createGain(); audio.gain.gain.value = 0.03; audio.osc.connect(audio.gain).connect(audio.ctx.destination); audio.osc.start(); audio.owner = uid; }
    if (audio.owner !== uid) return;
    audio.osc.frequency.setTargetAtTime(Math.max(31, Math.min(8000, f)), audio.ctx.currentTime, 0.005);
  }
  function stopSound() { if (audio && audio.osc && audio.owner === uid) { try { audio.osc.stop(); } catch (_) { } audio.osc.disconnect(); audio.osc = null; } }
  function toggleMute(ev) { mutedAll = !mutedAll; ev.target.textContent = mutedAll ? 'Sound off' : 'Sound on'; if (mutedAll) stopSound(); }

  /* ---------- frame loop */
  function phaseStep(advance) { for (const s of Object.values(env.pins)) { if (s.duty != null) { if (advance) { s._acc = (s._acc || 0) + s.duty; s._ph = s._acc >= 1; if (s._ph) s._acc -= 1; } } } }
  let frame = 0, raf = 0;
  function tick() {
    if (destroyed) return;
    if (!root.isConnected) { destroy(); return; }
    raf = requestAnimationFrame(tick); frame++;
    ensureCompiled(); env.pins = runner.st.pins; phaseStep(true); readCache.clear();
    res = CL.simulate(cc, env);
    let toneF = 0;
    for (const c of cc.comp) {
      const p = c.p, st = res.states.get(p.id) || {};
      const sm = smooth.get(p.id) || {}; const a = 0.25;
      if (st.b != null) sm.bs = (sm.bs || 0) + a * (st.b - (sm.bs || 0));
      if (st.rgb) sm.rgbs = (sm.rgbs || [0, 0, 0]).map((v, i) => v + a * (st.rgb[i] - v));
      if (st.speed != null) sm.speeds = (sm.speeds || 0) + 0.08 * (st.speed - (sm.speeds || 0));
      smooth.set(p.id, sm); Object.assign(st, sm);
      if (p.t === 'servo' && cc.board) { for (const [pn, ang] of Object.entries(runner.st.servos)) if (boardNet(Number(pn)) === c.pn.SIG && st.powered) st.angle = ang; if (st.angle == null) st.angle = p._last; p._last = st.angle; }
      if (p.t === 'lcd') { const L = runner.st.lcds[0]; const ok = cc.board && c.pn.SDA === cc.board.pn.A4 && c.pn.SCL === cc.board.pn.A5; st.lines = L && L.on && ok ? L.buf : ['', '']; st.backlight = L ? L.bl : true; if (L && L.on && !ok && runner.st.running) hintOnce('The LCD is not showing anything: wire SDA to A4 and SCL to A5.'); }
      if (p.t === 'buzzer' && cc.board) { for (const [pn, f] of Object.entries(runner.st.tones)) { if (pn[0] === '_') continue; const bn = boardNet(Number(pn)); if ((bn === c.pn['+'] || bn === c.pn['-']) && Math.abs(res.volt(bn === c.pn['+'] ? c.pn['-'] : c.pn['+'])) < 0.8) { st.sound = true; toneF = f; } } }
      if (p.t === 'led') { for (const w of res.warn) if (w.part === p.id && w.key === 'led') p.burnt = true; }
      const g = partEls.get(p.id); if (g && c.d.update) c.d.update(g, p, st, frame);
    }
    if (toneF && runner.st.running) soundAt(toneF); else stopSound();
    for (const w of res.warn) if (w.transient) transient.set(w.key + w.part, { w, until: Date.now() + 3500 });
    if (frame % 6 === 0) { updateReadings(); updateWarnings(); }
    if (frame % 10 === 0) updateTasks();
    if (outDirty && frame % 3 === 0) { outDirty = false; renderOut(); }
    if (plotOn && frame % 4 === 0) drawPlot();
  }
  function updateReadings() {
    if (!sideReadEls || !sel || sel.k !== 'part') return; const p = sheet().parts.find(x => x.id === sel.id); if (!p) return;
    const st = res.states.get(p.id) || {}; let s = '';
    if (p.t === 'meter') s = 'Meter reads: ' + (st.reading || '');
    else if (p.t === 'board') s = 'Pin states:\n' + Object.entries(runner.st.pins).filter(([n]) => n < 20).map(([n, v]) => (n < 14 ? 'D' + n : 'A' + (n - 14)) + ': ' + (v.mode === 'out' ? (v.duty != null ? 'PWM ' + Math.round(v.duty * 100) + '%' : v.level ? 'HIGH' : 'LOW') : v.mode === 'pullup' ? 'input (pull-up)' : 'input')).join('\n') + (runner.st.running ? '' : '\n(sketch not running)');
    else if (p.t === 'npn') s = 'State: ' + st.state + '\nBase current: ' + CL.fmtI(st.ib || 0) + '\nCollector current: ' + CL.fmtI(st.ic || 0) + '\nVce: ' + CL.fmtV(st.v || 0);
    else { if (st.v != null) s += 'Voltage across: ' + CL.fmtV(st.v) + '\n'; if (st.i != null) s += 'Current through: ' + CL.fmtI(st.i) + '\n'; if (p.t === 'ldr') s += 'Resistance now: ' + CL.fmtR(st.ohms) + '\n'; if (p.t === 'tmp36') s += st.powered ? 'Output = 0.5 V + 0.01 V per °C' : 'Not powered: connect +Vs to 5V and GND to GND'; if (p.t === 'led' && p.burnt) s += 'This LED burned out. Click "Replace burnt parts".'; if (p.t === 'resistor' && st.watts > 0.25) s += 'Getting hot: ' + st.watts.toFixed(2) + ' W is more than a 1/4 W resistor can take.'; }
    if (sideReadEls.textContent !== s) sideReadEls.textContent = s.trim();
  }
  function updateWarnings() {
    if (!warnBox) return; const now = Date.now();
    const list = res.warn.filter(w => !w.transient).concat([...transient.values()].filter(x => x.until > now).map(x => x.w));
    const burnt = sheet().parts.some(p => p.burnt);
    const key = list.map(w => w.msg).join('|') + burnt;
    if (key === lastWarnKey) return; lastWarnKey = key;
    warnBox.replaceChildren(); add(warnBox, ...[...new Map(list.map(w => [w.msg, w])).values()].map(w => el('div', { class: 'cl-warn' }, w.msg)),
      burnt ? el('button', { style: 'margin-top:6px', onclick: () => { sheet().parts.forEach(p => p.burnt = false); dirty = true; renderSvg(); } }, 'Replace burnt parts') : null);
  }
  function updateTasks() {
    if (!tasksBox || !opts.tasks || !opts.tasks.length) return;
    const api = taskApi(); const done = opts.tasks.map(t => { try { return !!t.check(api); } catch (_) { return false; } });
    const key = done.join(','); if (key === lastTaskKey) return; lastTaskKey = key;
    tasksBox.replaceChildren(); add(tasksBox, el('h4', { style: 'margin-top:8px' }, 'Try it'), ...opts.tasks.map((t, i) => el('div', {}, el('span', { class: done[i] ? 'ok' : '' }, done[i] ? '✓' : '○'), el('span', {}, t.text))));
    if (opts.onTasks) opts.onTasks(done);
  }
  function taskApi() {
    const parts = sheet().parts;
    const st = p => (res && res.states.get(p.id)) || {};
    return {
      mode, parts, res, runner, serial: serialText, code: codeTa.value, design: d, cc,
      of: t => parts.filter(p => p.t === t), st,
      lit: (t, min) => parts.filter(p => p.t === (t || 'led')).filter(p => (st(p).i || 0) > (min || 0.002)),
      sheet: m => d[m],
      running: () => runner.st.running,
      warn: k => res && res.warn.some(w => !k || w.key === k)
    };
  }

  function destroy() { if (destroyed) return; destroyed = true; cancelAnimationFrame(raf); runner.stop(); stopSound(); }

  renderSvg(); renderSide(); renderCodeVis(); setRunning(false); renderOut();
  raf = requestAnimationFrame(tick);
  if (opts.autoRun && (d.code || '').trim()) setTimeout(() => { if (!destroyed) runCode(); }, 50);
  return { get value() { return CL.serialize(d); }, destroy, root, run: runCode, stop: stopCode, api: taskApi, setMode };
}
CL.mount = mount;

})(typeof window !== 'undefined' ? window : globalThis);
