/* Circuit Lab: an original breadboard + schematic builder with a live DC circuit simulator.
   Part 1 of 4 (core): geometry, part library, netlist and solver. */
(function (global) {
"use strict";
const CL = global.CircuitLab = global.CircuitLab || {};
const U = 20;                 // svg pixels per grid unit (0.1 inch)
const W = 64, H = 30;         // workspace size in grid units
const BB = { x: 31, y: 9, cols: 30 };
CL.U = U; CL.W = W; CL.H = H; CL.BB = BB;

/* ------------------------------------------------------------ geometry */
function rot(x, y, r) { switch (((r % 4) + 4) % 4) { case 1: return [-y, x]; case 2: return [-x, -y]; case 3: return [y, -x]; default: return [x, y]; } }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (v, d) => { if (!isFinite(v)) return '--'; const a = Math.abs(v); d = d == null ? (a >= 100 ? 0 : a >= 10 ? 1 : 2) : d; return v.toFixed(d); };
function fmtV(v) { return fmt(v) + ' V'; }
function fmtI(i) { const a = Math.abs(i); if (a < 1e-6) return '0 mA'; if (a < 1e-3) return fmt(i * 1e6, 0) + ' µA'; if (a < 1) return fmt(i * 1e3) + ' mA'; return fmt(i) + ' A'; }
function fmtR(r) { if (r >= 1e6) return fmt(r / 1e6) + ' MΩ'; if (r >= 1e3) return fmt(r / 1e3) + ' kΩ'; return fmt(r, 0) + ' Ω'; }
CL.fmtV = fmtV; CL.fmtI = fmtI; CL.fmtR = fmtR; CL.esc = esc; CL.rot = rot;

/* breadboard holes: rails at rows 0,1 (top) and 16,17 (bottom); strips a-e rows 3-7, f-j rows 10-14 */
const BB_ROWS = { a: 3, b: 4, c: 5, d: 6, e: 7, f: 10, g: 11, h: 12, i: 13, j: 14 };
CL.BB_ROWS = BB_ROWS;
function bbHoles() {
  const out = [];
  for (let c = 0; c < BB.cols; c++) {
    const x = BB.x + c;
    out.push({ x, y: BB.y + 0, g: 'RT+' }, { x, y: BB.y + 1, g: 'RT-' }, { x, y: BB.y + 16, g: 'RB+' }, { x, y: BB.y + 17, g: 'RB-' });
    for (const [r, yy] of Object.entries(BB_ROWS)) out.push({ x, y: BB.y + yy, g: 'C' + c + (yy < 9 ? 't' : 'b'), name: r + (c + 1) });
  }
  return out;
}
const HOLES = bbHoles();
const HOLE_AT = new Map(HOLES.map(h => [h.x + ',' + h.y, h]));
CL.HOLES = HOLES; CL.HOLE_AT = HOLE_AT;
/* hole('a', 5) -> {x,y} using the 1-based column numbers printed on the board */
CL.hole = (row, col) => {
  if (row === '+t') return { x: BB.x + col - 1, y: BB.y };
  if (row === '-t') return { x: BB.x + col - 1, y: BB.y + 1 };
  if (row === '+b') return { x: BB.x + col - 1, y: BB.y + 16 };
  if (row === '-b') return { x: BB.x + col - 1, y: BB.y + 17 };
  return { x: BB.x + col - 1, y: BB.y + BB_ROWS[row] };
};

/* ------------------------------------------------------------ drawing helpers (grid units) */
const S = (d, o) => `<path d="${d}" fill="${(o && o.fill) || 'none'}" stroke="${(o && o.stroke) || '#222'}" stroke-width="${(o && o.w) || 0.1}" stroke-linecap="round" stroke-linejoin="round"${o && o.extra ? ' ' + o.extra : ''}/>`;
const leg = (x1, y1, x2, y2, c) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c || '#9aa0a6'}" stroke-width="0.12" stroke-linecap="round"/>`;
const txt = (x, y, t, o) => `<text x="${x}" y="${y}" font-size="${(o && o.size) || 0.55}" fill="${(o && o.fill) || '#222'}" text-anchor="${(o && o.anchor) || 'middle'}" font-family="${(o && o.mono) ? 'JetBrains Mono,monospace' : 'Atkinson Hyperlegible,Verdana,sans-serif'}" font-weight="${(o && o.bold) ? 700 : 400}" dominant-baseline="middle" pointer-events="none">${esc(t)}</text>`;
const lead = (x1, x2) => S(`M${x1} 0H${x2}`, { w: 0.1 });
CL.svgText = txt;

const BAND = ['#111', '#7a4a1e', '#d21', '#f80', '#ee0', '#1a1', '#24f', '#92c', '#888', '#fff'];
function bands(ohms) {
  let e = 0, v = Math.round(ohms);
  if (v < 10) return [BAND[0], BAND[v], '#c9a400'];
  while (v >= 100) { v = Math.round(v / 10); e++; }
  return [BAND[Math.floor(v / 10)], BAND[v % 10], BAND[e] || '#111'];
}
const LED_COLORS = { red: ['#e0241b', 1.8], yellow: ['#f2c200', 2.0], green: ['#16b13d', 2.1], blue: ['#2a6cf0', 3.0], white: ['#f5f5f5', 3.0] };
CL.LED_COLORS = LED_COLORS;
const RVALUES = [10, 47, 100, 220, 330, 470, 560, 1000, 2200, 4700, 10000, 47000, 100000];
CL.RVALUES = RVALUES;
const WIRE_COLORS = { red: '#d32f2f', black: '#222', blue: '#1e63c6', green: '#1f8f3a', yellow: '#e6b800', orange: '#ef6c00', white: '#e8e8e8', purple: '#7b3fb5' };
CL.WIRE_COLORS = WIRE_COLORS;

/* ------------------------------------------------------------ part library
   pins: {bb:[...], sch:[...]} local offsets; draw(p, mode) returns svg in grid units;
   model(ctx) adds circuit elements; after(ctx) computes readings. */
const P = {};
CL.PARTS = P;
const two = (bbSpan) => ({ bb: [{ n: '1', x: 0, y: 0 }, { n: '2', x: bbSpan, y: 0 }], sch: [{ n: '1', x: 0, y: 0 }, { n: '2', x: 4, y: 0 }] });

P.resistor = {
  label: 'Resistor', cat: 'Basics', props: { ohms: 220 }, pins: two(4),
  draw(p, m) {
    const o = p.p.ohms;
    if (m === 'sch') return lead(0, 0.8) + S('M0.8 0l.2-.4l.4.8l.4-.8l.4.8l.4-.8l.4.8l.2-.4') + lead(3.2, 4) + txt(2, -0.85, fmtR(o));
    const b = bands(o);
    return leg(0, 0, 4, 0) + `<rect x="0.85" y="-0.34" width="2.3" height="0.68" rx="0.3" fill="#e3c99a" stroke="#a88a55" stroke-width="0.05"/>` +
      b.map((c, i) => `<rect x="${1.25 + i * 0.4}" y="-0.34" width="0.2" height="0.68" fill="${c}"/>`).join('') + `<rect x="2.6" y="-0.34" width="0.2" height="0.68" fill="#c9a400"/>`;
  },
  model(c) { c.R('1', '2', c.p.p.ohms); },
  after(c) { const v = c.v('1') - c.v('2'); c.st.v = v; c.st.i = v / c.p.p.ohms; c.st.watts = v * v / c.p.p.ohms; }
};

P.led = {
  label: 'LED', cat: 'Basics', props: { color: 'red' },
  pins: { bb: [{ n: 'A', x: 0, y: 0 }, { n: 'K', x: 1, y: 0 }], sch: [{ n: 'A', x: 0, y: 0 }, { n: 'K', x: 4, y: 0 }] },
  draw(p, m) {
    const [col] = LED_COLORS[p.p.color] || LED_COLORS.red;
    if (m === 'sch') return `<circle data-live="glow" cx="2" cy="0" r="1.1" fill="${col}" opacity="0"/>` + lead(0, 1.5) + S('M1.5 -.6v1.2l1 -.6z', { fill: '#222' }) + S('M2.5 -.6v1.2') + lead(2.5, 4) +
      S('M2.2 -.8l.5 -.6M2.55 -.65l.5 -.6', { w: 0.07 }) + S('M2.55 -1.4l.15 .05-.05 .15M2.9 -1.25l.15 .05-.05 .15', { w: 0.07 }) + `<g data-live="burnt" opacity="0">${S('M1.4 -.9l1.2 1.8M2.6 -.9l-1.2 1.8', { stroke: '#a00', w: 0.15 })}</g>`;
    return leg(0, 0, 0.1, -0.7) + leg(0.1, -0.7, 0.25, -1.2) + leg(1, 0, 0.75, -1.2) +
      `<circle data-live="glow" cx="0.5" cy="-1.75" r="1.2" fill="${col}" opacity="0"/>` +
      `<path d="M-0.08 -1.15h1.16v-0.2h-1.16z" fill="${col}" stroke="#0003" stroke-width="0.04"/>` +
      `<path data-live="body" d="M0 -1.3v-0.5a0.5 0.5 0 0 1 1 0v0.5z" fill="${col}" fill-opacity="0.75" stroke="#0004" stroke-width="0.05"/>` +
      `<g data-live="burnt" opacity="0"><path d="M0 -1.3v-0.5a0.5 0.5 0 0 1 1 0v0.5z" fill="#333"/>${txt(0.5, -2.6, 'burnt', { size: 0.45, fill: '#a00', bold: 1 })}</g>`;
  },
  model(c) { if (!c.p.burnt) c.D('A', 'K', LED_COLORS[c.p.p.color][1], 15); },
  after(c) {
    const i = c.p.burnt ? 0 : c.dI(0); c.st.i = i; c.st.v = c.v('A') - c.v('K');
    c.st.b = Math.min(1, Math.pow(Math.max(0, i) / 0.015, 0.6));
    if (i > 0.045) c.overload('led', 'Too much current through the LED (' + fmtI(i) + '). It burned out. Add a resistor in series.');
  },
  update(g, p, st, k) {
    const b = st.bs || 0; const glow = g.querySelector('[data-live=glow]'); if (glow) glow.setAttribute('opacity', (b * 0.75).toFixed(2));
    const body = g.querySelector('[data-live=body]'); if (body) body.setAttribute('fill-opacity', (0.55 + b * 0.45).toFixed(2));
    const bt = g.querySelector('[data-live=burnt]'); if (bt) bt.setAttribute('opacity', p.burnt ? 1 : 0);
  }
};

P.rgb = {
  label: 'RGB LED', cat: 'Outputs', props: {},
  pins: { bb: [{ n: 'R', x: 0, y: 0 }, { n: 'K', x: 1, y: 0 }, { n: 'G', x: 2, y: 0 }, { n: 'B', x: 3, y: 0 }], sch: [{ n: 'R', x: 0, y: 0 }, { n: 'K', x: 2, y: 0 }, { n: 'G', x: 4, y: 0 }, { n: 'B', x: 6, y: 0 }] },
  draw(p, m) {
    if (m === 'sch') return `<rect x="-0.6" y="-3" width="7.2" height="2.2" fill="#fff" stroke="#222" stroke-width="0.1"/><circle data-live="glow" cx="3" cy="-1.9" r="0.75" fill="#000" opacity="0.15"/>` +
      ['R', 'GND', 'G', 'B'].map((n, i) => leg(i * 2, 0, i * 2, -0.8, '#222') + txt(i * 2, -0.45, '', {}) + txt(i * 2 + 0.55, -0.4, n, { size: 0.4 })).join('') + txt(3, -2.6, 'RGB LED', { size: 0.45 });
    return leg(0, 0, 1.2, -1.2) + leg(1, 0, 1.4, -1.2) + leg(2, 0, 1.6, -1.2) + leg(3, 0, 1.8, -1.2) +
      `<circle data-live="glow" cx="1.5" cy="-1.9" r="1.4" fill="#000" opacity="0"/>` +
      `<path data-live="body" d="M0.9 -1.2v-0.7a0.6 0.6 0 0 1 1.2 0v0.7z" fill="#eef" fill-opacity="0.8" stroke="#0004" stroke-width="0.05"/>` + txt(0, 0.6, 'R', { size: 0.35 }) + txt(3, 0.6, 'B', { size: 0.35 }) + txt(2, 0.6, 'G', { size: 0.35 });
  },
  model(c) { c.D('R', 'K', 1.9, 20); c.D('G', 'K', 2.8, 20); c.D('B', 'K', 2.9, 20); },
  after(c) { const r = c.dI(0), g = c.dI(1), b = c.dI(2); c.st.rgb = [r, g, b].map(i => Math.min(1, Math.max(0, i) / 0.012)); c.st.i = r + g + b; c.st.v = 0;
    if (Math.max(r, g, b) > 0.045) c.overload('rgb', 'Too much current through the RGB LED. Use a resistor on each color leg.'); },
  update(g, p, st) {
    const c = st.rgbs || [0, 0, 0]; const m = Math.max(...c);
    const col = `rgb(${c.map(x => Math.round(255 * Math.min(1, x / (m || 1)))).join(',')})`;
    const glow = g.querySelector('[data-live=glow]'); glow.setAttribute('fill', col); glow.setAttribute('opacity', (m * 0.8).toFixed(2));
    const body = g.querySelector('[data-live=body]'); if (body) body.setAttribute('fill', m > 0.03 ? col : '#eef');
  }
};

P.diode = {
  label: 'Diode', cat: 'Basics', props: {}, pins: { bb: [{ n: 'A', x: 0, y: 0 }, { n: 'K', x: 4, y: 0 }], sch: [{ n: 'A', x: 0, y: 0 }, { n: 'K', x: 4, y: 0 }] },
  draw(p, m) {
    if (m === 'sch') return lead(0, 1.5) + S('M1.5 -.6v1.2l1 -.6z', { fill: '#222' }) + S('M2.5 -.6v1.2') + lead(2.5, 4);
    return leg(0, 0, 4, 0) + `<rect x="1.1" y="-0.3" width="1.8" height="0.6" rx="0.1" fill="#222"/><rect x="2.5" y="-0.3" width="0.22" height="0.6" fill="#ccc"/>`;
  },
  model(c) { c.D('A', 'K', 0.7, 0.5); },
  after(c) { c.st.i = c.dI(0); c.st.v = c.v('A') - c.v('K'); }
};

P.button = {
  label: 'Push button', cat: 'Inputs', props: {}, pins: { bb: [{ n: '1', x: 0, y: 0 }, { n: '2', x: 2, y: 0 }], sch: two(4).sch },
  draw(p, m) {
    if (m === 'sch') return lead(0, 1) + `<circle cx="1" cy="0" r="0.12" fill="#222"/><circle cx="3" cy="0" r="0.12" fill="#222"/>` + lead(3, 4) +
      `<g data-live="lever">${S('M0.9 -.45H3.1M2 -.45v-.6M1.6 -1.05h.8')}</g><rect data-act="press" x="0.6" y="-1.6" width="2.8" height="2" fill="transparent" style="cursor:pointer"/>`;
    return leg(0, 0, 0, -0.4) + leg(2, 0, 2, -0.4) + `<rect x="-0.3" y="-1.9" width="2.6" height="1.6" rx="0.15" fill="#333"/>` +
      `<circle data-live="cap" data-act="press" cx="1" cy="-1.1" r="0.55" fill="#c62828" stroke="#0005" stroke-width="0.06" style="cursor:pointer"/>`;
  },
  model(c) { c.R('1', '2', c.p.pressed ? 0.01 : 1e9); },
  after(c) { c.st.v = c.v('1') - c.v('2'); c.st.i = c.p.pressed ? c.st.v / 0.01 : 0; },
  update(g, p) { const cap = g.querySelector('[data-live=cap]'); if (cap) cap.setAttribute('r', p.pressed ? 0.45 : 0.55); const lv = g.querySelector('[data-live=lever]'); if (lv) lv.setAttribute('transform', p.pressed ? 'translate(0 .35)' : ''); }
};

P.switch = {
  label: 'Slide switch', cat: 'Inputs', props: { pos: 0 },
  pins: { bb: [{ n: 'A', x: 0, y: 0 }, { n: 'C', x: 1, y: 0 }, { n: 'B', x: 2, y: 0 }], sch: [{ n: 'C', x: 0, y: 0 }, { n: 'A', x: 4, y: -1 }, { n: 'B', x: 4, y: 1 }] },
  draw(p, m) {
    const a = p.p.pos === 0;
    if (m === 'sch') return lead(0, 1) + `<circle cx="1" cy="0" r="0.12" fill="#222"/>` + S('M3 -1H4M3 1H4') + `<circle cx="3" cy="-1" r="0.12" fill="#222"/><circle cx="3" cy="1" r="0.12" fill="#222"/>` +
      S(a ? 'M1 0L2.9 -0.85' : 'M1 0L2.9 0.85') + `<rect data-act="toggle" x="0.5" y="-1.6" width="3" height="3.2" fill="transparent" style="cursor:pointer"/>`;
    return leg(0, 0, 0, -0.4) + leg(1, 0, 1, -0.4) + leg(2, 0, 2, -0.4) + `<rect data-act="toggle" x="-0.45" y="-1.5" width="2.9" height="1.1" rx="0.1" fill="#455a64" style="cursor:pointer"/>` +
      `<rect x="${a ? -0.25 : 1.05}" y="-1.35" width="1.2" height="0.8" rx="0.1" fill="#eceff1" pointer-events="none"/>`;
  },
  model(c) { const a = c.p.p.pos === 0; c.R('C', 'A', a ? 0.01 : 1e9); c.R('C', 'B', a ? 1e9 : 0.01); },
  after(c) { c.st.v = 0; c.st.i = 0; }
};

P.pot = {
  label: 'Potentiometer', cat: 'Inputs', props: { ohms: 10000, pos: 0.5 },
  pins: { bb: [{ n: '1', x: 0, y: 0 }, { n: 'W', x: 1, y: 0 }, { n: '3', x: 2, y: 0 }], sch: [{ n: '1', x: 0, y: 0 }, { n: '3', x: 4, y: 0 }, { n: 'W', x: 2, y: 2 }] },
  draw(p, m) {
    const ang = -135 + 270 * p.p.pos;
    if (m === 'sch') return lead(0, 0.8) + S('M0.8 0l.2-.4l.4.8l.4-.8l.4.8l.4-.8l.4.8l.2-.4') + lead(3.2, 4) + S('M2 2V0.55') + S('M1.75 0.9L2 0.5L2.25 0.9', { fill: '#222' }) + txt(2, -0.85, fmtR(p.p.ohms)) +
      `<rect data-act="knob" x="0.8" y="-0.6" width="2.4" height="2.8" fill="transparent" style="cursor:ns-resize"/>`;
    return leg(0, 0, 0, -0.4) + leg(1, 0, 1, -0.4) + leg(2, 0, 2, -0.4) + `<rect x="-0.4" y="-2.7" width="2.8" height="2.4" rx="0.2" fill="#1565c0"/>` +
      `<g data-act="knob" style="cursor:ns-resize"><circle cx="1" cy="-1.5" r="0.85" fill="#eceff1" stroke="#90a4ae" stroke-width="0.06"/><line data-live="ptr" x1="1" y1="-1.5" x2="1" y2="-2.2" stroke="#333" stroke-width="0.15" transform="rotate(${ang} 1 -1.5)"/></g>`;
  },
  model(c) { const R = c.p.p.ohms, x = Math.min(0.999, Math.max(0.001, c.p.p.pos)); c.R('1', 'W', R * x); c.R('W', '3', R * (1 - x)); },
  after(c) { c.st.v = c.v('W') - c.v('1'); c.st.i = 0; },
  update(g, p) { const l = g.querySelector('[data-live=ptr]'); if (l) l.setAttribute('transform', `rotate(${-135 + 270 * p.p.pos} 1 -1.5)`); }
};

P.ldr = {
  label: 'Light sensor (photoresistor)', cat: 'Inputs', props: { light: 0.5 }, pins: { bb: [{ n: '1', x: 0, y: 0 }, { n: '2', x: 1, y: 0 }], sch: two(4).sch },
  ohms(p) { return Math.pow(10, 5 - 2 * p.p.light); },
  draw(p, m) {
    if (m === 'sch') return lead(0, 1) + `<rect x="1" y="-0.4" width="2" height="0.8" fill="#fff" stroke="#222" stroke-width="0.1"/>` + lead(3, 4) + S('M1 -1.6l.6 .8M1.6 -1.6l.6 .8', { w: 0.07 }) + S('M1.35 -0.95l.25 .15 0 -.3M1.95 -0.95l.25 .15 0 -.3', { w: 0.07 });
    return leg(0, 0, 0.3, -0.9) + leg(1, 0, 0.7, -0.9) + `<circle cx="0.5" cy="-1.4" r="0.55" fill="#e8b04a" stroke="#8a5a00" stroke-width="0.05"/>` + S('M0.15 -1.6h.7M0.15 -1.4h.7M0.15 -1.2h.7', { stroke: '#8a3a00', w: 0.06 });
  },
  model(c) { c.R('1', '2', P.ldr.ohms(c.p)); },
  after(c) { c.st.v = c.v('1') - c.v('2'); c.st.i = c.st.v / P.ldr.ohms(c.p); c.st.ohms = P.ldr.ohms(c.p); }
};

P.tmp36 = {
  label: 'Temperature sensor (TMP36)', cat: 'Inputs', props: { temp: 22 },
  pins: { bb: [{ n: 'VS', x: 0, y: 0 }, { n: 'OUT', x: 1, y: 0 }, { n: 'GND', x: 2, y: 0 }], sch: [{ n: 'VS', x: 0, y: 0 }, { n: 'OUT', x: 2, y: 0 }, { n: 'GND', x: 4, y: 0 }] },
  draw(p, m) {
    if (m === 'sch') return `<rect x="-0.6" y="-2.6" width="5.2" height="1.8" fill="#fff" stroke="#222" stroke-width="0.1"/>` + txt(2, -2.1, 'TMP36', { size: 0.45, bold: 1 }) +
      [['+Vs', 0], ['Vout', 2], ['GND', 4]].map(([n, x]) => leg(x, 0, x, -0.8, '#222') + txt(x, -1.25, n, { size: 0.35 })).join('');
    return leg(0, 0, 0.6, -0.8) + leg(1, 0, 1, -0.8) + leg(2, 0, 1.4, -0.8) + `<path d="M0.2 -0.8h1.6v-0.9a0.8 0.8 0 0 0 -1.6 0z" fill="#222"/>` + txt(1, -1.3, 'TMP', { size: 0.35, fill: '#fff' });
  },
  model(c) { c.R('VS', 'GND', 50000); if (c.p._on !== false) c.Vs('OUT', 'GND', 0.5 + 0.01 * c.p.p.temp, 100); },
  check(c) { const on = c.v('VS') - c.v('GND') > 2.6; if (on !== (c.p._on !== false)) { c.p._on = on; return true; } return false; },
  after(c) { c.st.v = c.v('OUT') - c.v('GND'); c.st.i = 0; c.st.powered = c.p._on !== false; }
};

P.npn = {
  label: 'NPN transistor', cat: 'Basics', props: {},
  pins: { bb: [{ n: 'E', x: 0, y: 0 }, { n: 'B', x: 1, y: 0 }, { n: 'C', x: 2, y: 0 }], sch: [{ n: 'B', x: 0, y: 0 }, { n: 'C', x: 2, y: -2 }, { n: 'E', x: 2, y: 2 }] },
  draw(p, m) {
    if (m === 'sch') return `<circle cx="1.5" cy="0" r="1.25" fill="#fff" stroke="#222" stroke-width="0.08"/>` + lead(0, 1.05) + S('M1.05 -.65v1.3', { w: 0.14 }) + S('M1.05 -.3L2 -1.05V-2M1.05 .3L2 1.05V2') +
      S('M1.6 .55L2 1.05L1.4 1.0z', { fill: '#222', w: 0.05 }) + txt(0.4, -0.5, 'B', { size: 0.35 }) + txt(2.5, -1.7, 'C', { size: 0.35 }) + txt(2.5, 1.7, 'E', { size: 0.35 });
    return leg(0, 0, 0.6, -0.8) + leg(1, 0, 1, -0.8) + leg(2, 0, 1.4, -0.8) + `<path d="M0.2 -0.8h1.6v-0.9a0.8 0.8 0 0 0 -1.6 0z" fill="#222"/>` + txt(1, -1.3, 'NPN', { size: 0.33, fill: '#fff' }) +
      txt(0, 0.6, 'E', { size: 0.35 }) + txt(1, 0.6, 'B', { size: 0.35 }) + txt(2, 0.6, 'C', { size: 0.35 });
  },
  model(c) { c.Q('B', 'C', 'E'); },
  after(c) { const q = c.qI(0); c.st.ib = q.ib; c.st.ic = q.ic; c.st.i = q.ic; c.st.v = c.v('C') - c.v('E'); c.st.state = q.st; }
};

P.tip120 = {
  label: 'Power transistor (TIP120)', cat: 'Basics', props: {},
  pins: { bb: [{ n: 'B', x: 0, y: 0 }, { n: 'C', x: 1, y: 0 }, { n: 'E', x: 2, y: 0 }], sch: P.npn.pins.sch },
  draw(p, m) {
    if (m === 'sch') return P.npn.draw(p, m) + txt(1.5, 1.9, 'TIP120', { size: 0.35 });
    return leg(0, 0, 0, -0.9) + leg(1, 0, 1, -0.9) + leg(2, 0, 2, -0.9) + `<rect x="-0.5" y="-4.4" width="3" height="1.2" fill="#b0bec5" stroke="#78909c" stroke-width="0.05"/><circle cx="1" cy="-3.8" r="0.35" fill="#fff"/>` +
      `<rect x="-0.5" y="-3.3" width="3" height="2.4" fill="#222"/>` + txt(1, -2.1, 'TIP120', { size: 0.42, fill: '#fff' }) + txt(0, 0.6, 'B', { size: 0.35 }) + txt(1, 0.6, 'C', { size: 0.35 }) + txt(2, 0.6, 'E', { size: 0.35 });
  },
  model(c) { c.Q('B', 'C', 'E', 1000, 1.3); },
  after(c) { P.npn.after(c); }
};

P.buzzer = {
  label: 'Piezo buzzer', cat: 'Outputs', props: {}, pins: { bb: [{ n: '+', x: 0, y: 0 }, { n: '-', x: 2, y: 0 }], sch: two(4).sch.map((q, i) => ({ ...q, n: i ? '-' : '+' })) },
  draw(p, m) {
    const waves = `<g data-live="waves" opacity="0">${S('M2.6 -2.6a1 1 0 0 1 0 1.4M3 -3a1.6 1.6 0 0 1 0 2.2', { stroke: '#e65100', w: 0.1 })}</g>`;
    if (m === 'sch') return lead(0, 1.2) + `<path d="M1.2 0v-0.9h1.6v0.9" fill="none" stroke="#222" stroke-width="0.1"/>` + S('M1.2 -0.9a0.8 0.6 0 0 1 1.6 0') + lead(2.8, 4) + txt(0.6, -0.4, '+', { size: 0.5 }) + waves.replace(/2\.6 -2\.6/g, '3.2 -1.6').replace(/M3 -3/g, 'M3.6 -2');
    return leg(0, 0, 0.3, -0.5) + leg(2, 0, 1.7, -0.5) + `<circle cx="1" cy="-1.6" r="1.2" fill="#222"/><circle cx="1" cy="-1.6" r="0.2" fill="#555"/>` + txt(0, 0.55, '+', { size: 0.5 }) + waves;
  },
  model(c) { c.R('+', '-', 1000); },
  after(c) { c.st.v = c.v('+') - c.v('-'); c.st.i = c.st.v / 1000; },
  update(g, p, st) { const w = g.querySelector('[data-live=waves]'); if (w) w.setAttribute('opacity', st.sound ? 1 : 0); }
};

P.motor = {
  label: 'DC motor', cat: 'Outputs', props: {}, pins: { bb: [{ n: '1', x: 0, y: 0 }, { n: '2', x: 2, y: 0 }], sch: two(4).sch },
  draw(p, m) {
    if (m === 'sch') return lead(0, 1) + `<circle cx="2" cy="0" r="1" fill="#fff" stroke="#222" stroke-width="0.1"/>` + txt(2, 0.05, 'M', { size: 0.8, bold: 1 }) + lead(3, 4) +
      `<g data-live="rotor"><line x1="2" y1="-1.6" x2="2" y2="-2.4" stroke="#1e63c6" stroke-width="0.12"/></g>`;
    return leg(0, 0, 0.4, -1.5, '#d32f2f') + leg(2, 0, 1.6, -1.5, '#222') + `<rect x="-0.4" y="-4.8" width="2.8" height="3.4" rx="0.3" fill="#b0bec5" stroke="#78909c" stroke-width="0.06"/>` +
      `<rect x="0.75" y="-5.4" width="0.5" height="0.6" fill="#78909c"/><g data-live="rotor"><circle cx="1" cy="-5.9" r="0.75" fill="#ffca28" stroke="#c49000" stroke-width="0.06"/><line x1="1" y1="-5.9" x2="1" y2="-6.6" stroke="#5d4037" stroke-width="0.15"/></g>`;
  },
  model(c) { c.R('1', '2', 15); },
  after(c) {
    const v = c.v('1') - c.v('2'), i = v / 15; c.st.v = v; c.st.i = i; c.st.speed = Math.max(-1, Math.min(1, i / 0.3));
    const prev = c.p._iprev || 0; c.p._iprev = i;
    if (Math.abs(prev) > 0.05 && Math.abs(i) < 0.01 && !c.flybackOK(c.pn['1'], c.pn['2'], prev)) c.overload('spike', 'Voltage spike! When the motor switched off, its coil kicked back a high voltage. Add a diode across the motor (stripe toward +).', true);
  },
  update(g, p, st) { p._ang = ((p._ang || 0) + (st.speeds || 0) * 25) % 360; g.querySelectorAll('[data-live=rotor]').forEach(r => { const box = r.firstElementChild; const cx = box.getAttribute('cx') || 2, cy = box.getAttribute('cy') || -2; r.setAttribute('transform', `rotate(${p._ang.toFixed(1)} ${cx || 2} ${cy || -2})`); }); }
};

P.servo = {
  label: 'Servo motor', cat: 'Outputs', props: {},
  pins: { bb: [{ n: 'GND', x: 0, y: 0 }, { n: 'V+', x: 1, y: 0 }, { n: 'SIG', x: 2, y: 0 }], sch: [{ n: 'GND', x: 0, y: 0 }, { n: 'V+', x: 2, y: 0 }, { n: 'SIG', x: 4, y: 0 }] },
  draw(p, m) {
    if (m === 'sch') return `<rect x="-0.6" y="-3.4" width="5.2" height="2.6" fill="#fff" stroke="#222" stroke-width="0.1"/>` + txt(2, -2.9, 'SERVO', { size: 0.45, bold: 1 }) +
      [['GND', 0], ['+5V', 2], ['SIG', 4]].map(([n, x]) => leg(x, 0, x, -0.8, '#222') + txt(x, -1.2, n, { size: 0.35 })).join('') + `<g data-live="arm">${S('M2 -2.2h1.3', { stroke: '#1e63c6', w: 0.14 })}</g>`;
    return leg(0, 0, 0, -1.5, '#6d4c41') + leg(1, 0, 1, -1.5, '#d32f2f') + leg(2, 0, 2, -1.5, '#ef6c00') + `<rect x="-0.6" y="-1.9" width="3.2" height="0.5" fill="#222"/>` +
      `<rect x="-1.5" y="-6.4" width="5" height="4.2" rx="0.2" fill="#1e63c6"/><rect x="-2.1" y="-5.2" width="6.2" height="0.5" fill="#1e63c6"/><circle cx="0" cy="-4.3" r="0.9" fill="#fff"/>` +
      `<g data-live="arm"><path d="M-0.3 -4.3h3.2a0.3 0.3 0 0 0 0 -0.01" stroke="#fff" stroke-width="0.6" stroke-linecap="round"/></g>` + txt(1.6, -2.7, 'SERVO', { size: 0.42, fill: '#fff', bold: 1 });
  },
  model(c) { c.R('V+', 'GND', 500); c.R('SIG', 'GND', 1e8); },
  after(c) { c.st.v = c.v('V+') - c.v('GND'); c.st.i = c.st.v / 500; c.st.powered = c.st.v > 4; },
  update(g, p, st) { const a = st.angle == null ? 90 : st.angle; p._a = p._a == null ? a : p._a + Math.max(-6, Math.min(6, a - p._a));
    g.querySelectorAll('[data-live=arm]').forEach(r => r.setAttribute('transform', g.dataset.mode === 'sch' ? `rotate(${(-p._a).toFixed(1)} 2 -2.2)` : `rotate(${(-p._a).toFixed(1)} 0 -4.3)`)); }
};

P.ultrasonic = {
  label: 'Distance sensor (ultrasonic)', cat: 'Inputs', props: { cm: 30 },
  pins: { bb: [{ n: 'VCC', x: 0, y: 0 }, { n: 'TRIG', x: 1, y: 0 }, { n: 'ECHO', x: 2, y: 0 }, { n: 'GND', x: 3, y: 0 }], sch: [{ n: 'VCC', x: 0, y: 0 }, { n: 'TRIG', x: 2, y: 0 }, { n: 'ECHO', x: 4, y: 0 }, { n: 'GND', x: 6, y: 0 }] },
  draw(p, m) {
    if (m === 'sch') return `<rect x="-0.6" y="-3" width="7.2" height="2.2" fill="#fff" stroke="#222" stroke-width="0.1"/>` + txt(3, -2.5, 'ULTRASONIC', { size: 0.42, bold: 1 }) +
      [['VCC', 0], ['Trig', 2], ['Echo', 4], ['GND', 6]].map(([n, x]) => leg(x, 0, x, -0.8, '#222') + txt(x, -1.2, n, { size: 0.33 })).join('');
    return [0, 1, 2, 3].map(x => leg(x, 0, x, -0.6)).join('') + `<rect x="-1.4" y="-4.2" width="5.8" height="3.6" rx="0.2" fill="#1565c0"/>` +
      `<circle cx="0" cy="-2.6" r="1.1" fill="#cfd8dc" stroke="#90a4ae" stroke-width="0.1"/><circle cx="3" cy="-2.6" r="1.1" fill="#cfd8dc" stroke="#90a4ae" stroke-width="0.1"/>` +
      `<circle cx="0" cy="-2.6" r="0.6" fill="#455a64"/><circle cx="3" cy="-2.6" r="0.6" fill="#455a64"/>` + ['V', 'T', 'E', 'G'].map((n, x) => txt(x, -0.95, n, { size: 0.3, fill: '#fff' })).join('') +
      `<g data-live="dist">${txt(1.5, -4.7, p.p.cm + ' cm', { size: 0.45, fill: '#1565c0', bold: 1 })}</g>`;
  },
  model(c) { c.R('VCC', 'GND', 1000); c.R('TRIG', 'GND', 1e8); c.R('ECHO', 'GND', 1e8); },
  after(c) { c.st.v = c.v('VCC') - c.v('GND'); c.st.powered = c.st.v > 4.5; c.st.i = c.st.v / 1000; }
};

P.lcd = {
  label: 'LCD screen 16x2 (I2C)', cat: 'Outputs', props: {},
  pins: { bb: [{ n: 'GND', x: 0, y: 0 }, { n: 'VCC', x: 1, y: 0 }, { n: 'SDA', x: 2, y: 0 }, { n: 'SCL', x: 3, y: 0 }], sch: [{ n: 'GND', x: 0, y: 0 }, { n: 'VCC', x: 2, y: 0 }, { n: 'SDA', x: 4, y: 0 }, { n: 'SCL', x: 6, y: 0 }] },
  draw(p, m) {
    const pins = m === 'sch' ? [['GND', 0], ['VCC', 2], ['SDA', 4], ['SCL', 6]] : [['GND', 0], ['VCC', 1], ['SDA', 2], ['SCL', 3]];
    return pins.map(([n, x]) => leg(x, 0, x, -0.9, m === 'sch' ? '#222' : null) + txt(x, -1.3, n, { size: 0.3, fill: m === 'sch' ? '#222' : '#fff' })).join('') +
      `<rect x="-1" y="-7" width="16" height="5.4" rx="0.3" fill="${m === 'sch' ? '#fff' : '#2e7d32'}" stroke="#222" stroke-width="${m === 'sch' ? 0.1 : 0.04}"/>` +
      `<rect data-live="bl" x="-0.2" y="-6.3" width="14.4" height="3.6" fill="#9ccc65" stroke="#33691e" stroke-width="0.08"/>` +
      `<text data-live="l0" x="0.3" y="-5.2" font-size="1.05" font-family="JetBrains Mono,monospace" fill="#1b2a0a" xml:space="preserve"></text>` +
      `<text data-live="l1" x="0.3" y="-3.4" font-size="1.05" font-family="JetBrains Mono,monospace" fill="#1b2a0a" xml:space="preserve"></text>`;
  },
  model(c) { c.R('VCC', 'GND', 250); c.R('SDA', 'GND', 1e8); c.R('SCL', 'GND', 1e8); },
  after(c) { c.st.v = c.v('VCC') - c.v('GND'); c.st.powered = c.st.v > 4.2; c.st.i = c.st.v / 250; },
  update(g, p, st) {
    const L = st.lines || ['', '']; const on = st.powered;
    g.querySelector('[data-live=bl]').setAttribute('fill', on ? (st.backlight === false ? '#7f9e5a' : '#b5e27a') : '#8a9a7a');
    for (let i = 0; i < 2; i++) { const t = g.querySelector('[data-live=l' + i + ']'); const s = on ? (L[i] || '').padEnd(16).slice(0, 16) : ''; if (t.textContent !== s) t.textContent = s; t.setAttribute('textLength', 13.8); }
  }
};

P.battery = {
  label: 'Battery', cat: 'Power', props: { volts: 9 },
  pins: { bb: [{ n: '+', x: 0, y: 0 }, { n: '-', x: 2, y: 0 }], sch: [{ n: '+', x: 0, y: 0 }, { n: '-', x: 4, y: 0 }] },
  draw(p, m) {
    const v = p.p.volts;
    if (m === 'sch') return lead(0, 1.7) + S('M1.7 -1v2', { w: 0.14 }) + S('M2.3 -.55v1.1', { w: 0.28 }) + lead(2.3, 4) + txt(1.2, -1.2, '+', { size: 0.6 }) + txt(2, 1.6, v + ' V', { size: 0.5 });
    if (v === 9) return leg(0, 0, 0.3, -1.5, '#d32f2f') + leg(2, 0, 1.7, -1.5, '#222') + `<rect x="-0.8" y="-6.6" width="3.6" height="5.2" rx="0.3" fill="#263238"/><rect x="-0.8" y="-6.6" width="3.6" height="1.6" rx="0.3" fill="#f9a825"/>` +
      txt(1, -3.6, '9V', { size: 0.9, fill: '#fff', bold: 1 }) + txt(0.1, -7.1, '+', { size: 0.6 }) + txt(1.9, -7.1, '−', { size: 0.6 });
    const n = Math.round(v / 1.5);
    return leg(0, 0, 0.3, -1.5, '#d32f2f') + leg(2, 0, 1.7, -1.5, '#222') + `<rect x="-0.9" y="${-1.6 - n * 1.3}" width="3.8" height="${n * 1.3 + 0.2}" rx="0.2" fill="#37474f"/>` +
      Array.from({ length: n }, (_, k) => `<rect x="-0.6" y="${-1.5 - (k + 1) * 1.3 + 0.15}" width="3.2" height="1" rx="0.45" fill="#c0ca33"/>`).join('') + txt(1, -2 - n * 1.3, v + 'V (' + n + '×AA)', { size: 0.45 });
  },
  model(c) { const v = c.p.p.volts; c.Vs('+', '-', v, v === 9 ? 1.5 : 0.25 * Math.round(v / 1.5), 'battery'); },
  after(c) { c.st.v = c.v('+') - c.v('-'); c.st.i = c.sI(0); if (c.st.i > 2) c.overload('short', 'Short circuit! The battery is pushing ' + fmtI(c.st.i) + ' with almost nothing in the way. In real life it would get hot fast.'); }
};

P.meter = {
  label: 'Multimeter', cat: 'Tools', props: { mode: 'V' },
  pins: { bb: [{ n: 'COM', x: 0, y: 0 }, { n: 'VA', x: 3, y: 0 }], sch: [{ n: 'COM', x: 4, y: 0 }, { n: 'VA', x: 0, y: 0 }] },
  draw(p, m) {
    const md = { V: 'V', A: 'mA', R: 'Ω' }[p.p.mode];
    if (m === 'sch') return lead(0, 1) + `<circle cx="2" cy="0" r="1" fill="#fff" stroke="#222" stroke-width="0.1"/>` + txt(2, 0.05, p.p.mode === 'R' ? 'Ω' : p.p.mode, { size: 0.8, bold: 1 }) + lead(3, 4) +
      txt(0.4, -0.5, '+', { size: 0.5 }) + `<g data-live="read">${txt(2, -1.6, '', { size: 0.55, bold: 1, mono: 1 })}</g><rect data-act="mode" x="1" y="-1" width="2" height="2" fill="transparent" style="cursor:pointer"/>`;
    return leg(0, 0, 0.5, -1.6, '#222') + leg(3, 0, 2.5, -1.6, '#d32f2f') + `<rect x="-0.8" y="-8" width="4.6" height="6.4" rx="0.4" fill="#f9a825" stroke="#b07800" stroke-width="0.06"/>` +
      `<rect x="-0.3" y="-7.5" width="3.6" height="1.8" fill="#c5d4b5" stroke="#555" stroke-width="0.05"/><g data-live="read">${txt(1.5, -6.6, '', { size: 0.8, mono: 1, bold: 1 })}</g>` +
      `<g data-act="mode" style="cursor:pointer"><circle cx="1.5" cy="-3.9" r="1.05" fill="#333"/>${txt(1.5, -3.85, md, { size: 0.55, fill: '#fff', bold: 1 })}</g>` + txt(0.3, -2.1, 'COM', { size: 0.3 }) + txt(2.7, -2.1, 'V/mA/Ω', { size: 0.28 });
  },
  model(c) {
    const md = c.p.p.mode;
    if (md === 'V') c.R('VA', 'COM', 1e7); else if (md === 'A') c.R('VA', 'COM', 0.5); else c.Vs('VA', 'COM', 0.3, 1000, 'ohmmeter');
  },
  after(c) {
    const v = c.v('VA') - c.v('COM'), md = c.p.p.mode; let r;
    if (md === 'V') r = Math.abs(v) < 0.005 ? '0.00 V' : fmt(v, 2) + ' V';
    else if (md === 'A') { const i = v / 0.5; r = fmt(i * 1000, Math.abs(i) < 0.1 ? 1 : 0) + ' mA'; c.st.i = i; if (Math.abs(i) > 0.4) c.overload('fuse', 'The meter is set to mA and is acting like a wire. Measure current in series, never across a battery.'); }
    else { const i = (0.3 - v) / 1000; if (v > 0.32 || v < -0.01) r = 'ERR'; else if (v > 0.2985) r = 'OL'; else { const R = v / i; r = R >= 1000 ? fmt(R / 1000, 2) + 'k' : fmt(R, 0); } }
    c.st.reading = r; c.st.v = v;
  },
  update(g, p, st) { const t = g.querySelector('[data-live=read] text'); if (t && t.textContent !== st.reading) t.textContent = st.reading || ''; }
};

/* the microcontroller board: an original drawing with the common Uno pinout */
const DPINS = ['D13', 'D12', 'D11', 'D10', 'D9', 'D8', null, 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'];
const APINS = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'];
const PWM = new Set([3, 5, 6, 9, 10, 11]);
CL.PWM = PWM;
P.board = {
  label: 'Microcontroller (Uno pinout)', cat: 'Power', props: {},
  pins: {
    bb: [{ n: 'GND', x: 0, y: 0 }, ...DPINS.map((n, i) => n && { n, x: i + 1, y: 0 }).filter(Boolean),
      { n: '3V3', x: 1, y: 12 }, { n: '5V', x: 2, y: 12 }, { n: 'GND2', x: 3, y: 12 }, { n: 'GND3', x: 4, y: 12 }, ...APINS.map((n, i) => ({ n, x: 8 + i, y: 12 }))],
    sch: [...Array.from({ length: 14 }, (_, i) => ({ n: 'D' + i, x: 0, y: i })), { n: '5V', x: 9, y: 0 }, { n: '3V3', x: 9, y: 1 }, ...APINS.map((n, i) => ({ n, x: 9, y: 4 + i })), { n: 'GND', x: 9, y: 13 }]
  },
  internal: [['GND', 'GND2', 'GND3']],
  draw(p, m) {
    if (m === 'sch') {
      let s = `<rect x="0.8" y="-1" width="7.4" height="15" fill="#fff" stroke="#222" stroke-width="0.12"/>` + txt(4.5, 6.2, 'MICRO-', { size: 0.6, bold: 1 }) + txt(4.5, 7, 'CONTROLLER', { size: 0.6, bold: 1 }) + txt(4.5, 7.8, '(Uno pinout)', { size: 0.45 });
      for (let i = 0; i < 14; i++) s += lead(0, 0.8).replace('M0 0', `M0 ${i}`).replace('H0.8', 'H0.8') + txt(1.1, i, (PWM.has(i) ? '~' : '') + i, { size: 0.45, anchor: 'start' });
      s = s.replace(/<path d="M0 (\d+)H0\.8"/g, '<path d="M0 $1H0.8"');
      const right = [['5V', 0], ['3.3V', 1], ...APINS.map((n, i) => [n, 4 + i]), ['GND', 13]];
      for (const [n, y] of right) s += `<path d="M8.2 ${y}H9" stroke="#222" stroke-width="0.1"/>` + txt(7.9, y, n, { size: 0.45, anchor: 'end' });
      s += `<circle data-live="L" cx="2.6" cy="13" r="0.25" fill="#ccc"/>` + txt(3.3, 13, 'L', { size: 0.35 });
      return s;
    }
    let s = `<rect x="-2.6" y="-1.6" width="19.4" height="15.2" rx="0.6" fill="#0f7c8c" stroke="#0a5560" stroke-width="0.08"/>` +
      `<rect x="-3.6" y="2" width="3" height="3" rx="0.2" fill="#b0bec5" stroke="#78909c" stroke-width="0.06"/><rect x="-3.2" y="9" width="2.6" height="2.6" rx="0.3" fill="#212121"/>` +
      `<rect x="-0.5" y="-0.45" width="16" height="0.9" fill="#1b1b1b"/><rect x="0.5" y="11.55" width="4" height="0.9" fill="#1b1b1b"/><rect x="7.5" y="11.55" width="6" height="0.9" fill="#1b1b1b"/>` +
      `<rect x="5" y="4.5" width="8.5" height="2.4" rx="0.1" fill="#212121"/>` + txt(9.2, 8.2, 'UNO-STYLE BOARD', { size: 0.6, fill: '#e0f2f1', bold: 1 }) +
      `<circle cx="14.5" cy="3" r="0.5" fill="#eee"/><circle cx="14.5" cy="3" r="0.3" fill="#c62828"/>` +
      `<circle cx="1.5" cy="3" r="0.22" fill="#7cfc00"/>` + txt(1.5, 3.7, 'ON', { size: 0.35, fill: '#e0f2f1' }) + `<circle data-live="L" cx="3" cy="3" r="0.22" fill="#444"/>` + txt(3, 3.7, 'L', { size: 0.35, fill: '#e0f2f1' });
    const lab = ['GND', '13', '12', '~11', '~10', '~9', '8', '', '7', '~6', '~5', '4', '~3', '2', 'TX1', 'RX0'];
    lab.forEach((t, i) => { if (t) s += txt(i, 1.0, t, { size: 0.36, fill: '#fff' }); });
    [['3V3', 1], ['5V', 2], ['GND', 3], ['GND', 4], ['A0', 8], ['A1', 9], ['A2', 10], ['A3', 11], ['A4', 12], ['A5', 13]].forEach(([t, x]) => s += txt(x, 11, t, { size: 0.33, fill: '#fff' }));
    s += txt(7.5, -1.0, 'DIGITAL (~ = PWM)', { size: 0.4, fill: '#e0f2f1' }) + txt(2.5, 13.1, 'POWER', { size: 0.4, fill: '#e0f2f1' }) + txt(10.5, 13.1, 'ANALOG IN', { size: 0.4, fill: '#e0f2f1' });
    return s;
  },
  model(c) {
    const g = 'GND';
    c.Vs('5V', g, 5, 0.05, 'usb5'); c.Vs('3V3', g, 3.3, 0.5, 'reg3');
    const pins = c.env.pins || {};
    for (let n = 0; n < 20; n++) {
      const name = n < 14 ? 'D' + n : APINS[n - 14]; if (!(name in c.pn)) continue;
      const s = pins[n];
      if (s && s.mode === 'out') c.Vs(name, g, 5 * (s.duty != null ? (s._ph ? 1 : 0) : s.level ? 1 : 0), 25, 'pin' + n);
      else if (s && s.mode === 'pullup') c.R(name, g, 1e8), c.Vs(name, g, 5, 35000, 'pu' + n);
      else c.R(name, c.env.probe === n ? '5V' : g, 1e8);
    }
  },
  after(c) {
    c.st.i = c.sI(0); if (c.st.i > 0.6) c.overload('usb', 'Short circuit on the board! 5V is connected almost straight to GND. The USB port would shut off.');
    const pins = c.env.pins || {};
    for (let n = 0; n < 20; n++) {
      const name = n < 14 ? 'D' + n : APINS[n - 14]; const s = pins[n];
      if (s && s.mode === 'out' && name in c.pn) { const i = c.sItag('pin' + n); if (Math.abs(i) > 0.04) c.overload('pin' + n, 'Pin ' + (n < 14 ? n : name) + ' is supplying ' + fmtI(Math.abs(i)) + '. A pin can give about 20 mA safely and is damaged above 40 mA. Use a resistor, or a transistor for motors.'); }
    }
    const s13 = pins[13]; c.st.L = s13 && s13.mode === 'out' ? (s13.duty != null ? s13.duty : s13.level) : 0;
  },
  update(g, p, st) { const l = g.querySelector('[data-live=L]'); if (l) l.setAttribute('fill', st.L > 0.05 ? `rgba(255,170,0,${0.4 + 0.6 * st.L})` : '#444'); }
};

/* ------------------------------------------------------------ netlist */
function pinsOf(part, mode) { const d = P[part.t]; return d ? d.pins[mode] : []; }
function pinPos(part, pin) { const [dx, dy] = rot(pin.x, pin.y, part.r || 0); return { x: part.x + dx, y: part.y + dy }; }
CL.pinsOf = pinsOf; CL.pinPos = pinPos;

function wirePath(w, mode) {
  if (mode === 'sch' && w.x1 !== w.x2 && w.y1 !== w.y2) return [[w.x1, w.y1], [w.x2, w.y1], [w.x2, w.y2]];
  return [[w.x1, w.y1], [w.x2, w.y2]];
}
CL.wirePath = wirePath;
function onSeg(x, y, a, b) {
  if (a[0] === b[0]) return x === a[0] && y > Math.min(a[1], b[1]) && y < Math.max(a[1], b[1]);
  if (a[1] === b[1]) return y === a[1] && x > Math.min(a[0], b[0]) && x < Math.max(a[0], b[0]);
  return false;
}

class UF { constructor() { this.p = new Map(); } f(a) { let p = this.p.get(a); if (p === undefined) { this.p.set(a, a); return a; } if (p === a) return a; const r = this.f(p); this.p.set(a, r); return r; } u(a, b) { const x = this.f(a), y = this.f(b); if (x !== y) this.p.set(x, y); } }

function compile(sheet, mode) {
  const uf = new UF(), K = (x, y) => x + ',' + y;
  if (mode === 'bb') for (const h of HOLES) uf.u(K(h.x, h.y), 'G:' + h.g);
  const wires = sheet.wires || [], parts = sheet.parts || [];
  for (const w of wires) uf.u(K(w.x1, w.y1), K(w.x2, w.y2));
  const pts = [];
  for (const p of parts) for (const pin of pinsOf(p, mode)) { const q = pinPos(p, pin); pts.push(q); uf.u('P:' + p.id + ':' + pin.n, K(q.x, q.y)); }
  if (mode === 'sch') {
    for (const w of wires) pts.push({ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 });
    for (const w of wires) { const path = wirePath(w, mode); for (let i = 0; i + 1 < path.length; i++) for (const q of pts) if (onSeg(q.x, q.y, path[i], path[i + 1])) uf.u(K(q.x, q.y), K(w.x1, w.y1)); if (path.length === 3) uf.u(K(path[1][0], path[1][1]), K(w.x1, w.y1)); }
  }
  for (const p of parts) { const d = P[p.t]; if (d && d.internal) for (const grp of d.internal) { const have = grp.filter(n => pinsOf(p, mode).some(q => q.n === n)); for (let i = 1; i < have.length; i++) uf.u('P:' + p.id + ':' + have[0], 'P:' + p.id + ':' + have[i]); } }
  const idx = new Map(); let n = 0;
  const comp = parts.filter(p => P[p.t]).map(p => {
    const pn = {};
    for (const pin of pinsOf(p, mode)) { const r = uf.f('P:' + p.id + ':' + pin.n); if (!idx.has(r)) idx.set(r, n++); pn[pin.n] = idx.get(r); }
    return { p, d: P[p.t], pn };
  });
  const netOfPoint = (x, y) => { const r = uf.f(K(x, y)); return idx.has(r) ? idx.get(r) : -1; };
  const board = comp.find(c => c.p.t === 'board');
  const bat = comp.find(c => c.p.t === 'battery');
  const ref = board ? board.pn.GND : bat ? bat.pn['-'] : -1;
  return { n, comp, netOfPoint, ref, board, mode, uf, K };
}
CL.compile = compile;

/* ------------------------------------------------------------ solver (nodal analysis, all sources as Norton equivalents) */
function gauss(A, b, n) {
  for (let c = 0; c < n; c++) {
    let piv = c, mx = Math.abs(A[c][c]);
    for (let r = c + 1; r < n; r++) { const v = Math.abs(A[r][c]); if (v > mx) { mx = v; piv = r; } }
    if (mx < 1e-18) continue;
    if (piv !== c) { const t = A[c]; A[c] = A[piv]; A[piv] = t; const tb = b[c]; b[c] = b[piv]; b[piv] = tb; }
    const row = A[c], inv = 1 / row[c];
    for (let r = c + 1; r < n; r++) { const f = A[r][c] * inv; if (!f) continue; const rr = A[r]; for (let k = c; k < n; k++) rr[k] -= f * row[k]; b[r] -= f * b[c]; }
  }
  const x = new Float64Array(n);
  for (let r = n - 1; r >= 0; r--) { let s = b[r]; const row = A[r]; for (let k = r + 1; k < n; k++) s -= row[k] * x[k]; x[r] = Math.abs(row[r]) < 1e-18 ? 0 : s / row[r]; }
  return x;
}

function simulate(cc, env) {
  env = env || {};
  const els = [];
  const warn = new Map();
  const ctxFor = (c) => ({
    p: c.p, pn: c.pn, env,
    R(a, b, r) { els.push({ k: 'R', a: c.pn[a], b: c.pn[b], g: 1 / Math.max(r, 1e-4), owner: c }); },
    Vs(a, b, v, r, tag) { const e = { k: 'S', a: c.pn[a], b: c.pn[b], v, g: 1 / r, owner: c, tag }; els.push(e); (c._s = c._s || []).push(e); },
    D(a, b, vf, rs) { const e = { k: 'D', a: c.pn[a], b: c.pn[b], vf, g: 1 / rs, on: false, owner: c }; els.push(e); (c._d = c._d || []).push(e); },
    Q(b, cc2, e2, beta, vbe) { const e = { k: 'Q', b: c.pn[b], c: c.pn[cc2], e: c.pn[e2], beta: beta || 100, vbe: vbe || 0.65, gbe: 1 / 100, st: 'off', owner: c }; els.push(e); (c._q = c._q || []).push(e); }
  });
  for (const c of cc.comp) { c._s = []; c._d = []; c._q = []; }
  for (const c of cc.comp) c.d.model(ctxFor(c));
  const n = cc.n;
  let V = new Float64Array(n);
  // restore previous nonlinear states to speed convergence
  for (const e of els) { if (e.k !== 'D' && e.k !== 'Q') continue; const k = e.owner.p.id + e.k + (e.owner._d.indexOf(e) + e.owner._q.indexOf(e)); if (env._mem && env._mem.has(k)) { const m = env._mem.get(k); if (e.k === 'D') e.on = m; else e.st = m; } e._key = k; }
  const run = () => {
    for (let it = 0; it < 60; it++) {
      const A = Array.from({ length: n }, () => new Float64Array(n)), b = new Float64Array(n);
      for (let i = 0; i < n; i++) A[i][i] += 1e-9;
      const G = (a, bb, g) => { if (a === bb) return; A[a][a] += g; A[bb][bb] += g; A[a][bb] -= g; A[bb][a] -= g; };
      const I = (into, out, i) => { b[into] += i; b[out] -= i; };
      for (const e of els) {
        if (e.k === 'R') G(e.a, e.b, e.g);
        else if (e.k === 'S') { if (e.a !== e.b) { G(e.a, e.b, e.g); I(e.a, e.b, e.v * e.g); } }
        else if (e.k === 'D') { if (e.on) { G(e.a, e.b, e.g); I(e.a, e.b, e.vf * e.g); } else G(e.a, e.b, 1e-10); }
        else if (e.k === 'Q') {
          G(e.c, e.e, 1e-10);
          if (e.st !== 'off') {
            G(e.b, e.e, e.gbe); I(e.b, e.e, e.vbe * e.gbe);
            if (e.st === 'act') { const bg = e.beta * e.gbe; A[e.c][e.b] += bg; A[e.c][e.e] -= bg; A[e.e][e.b] -= bg; A[e.e][e.e] += bg; b[e.c] += bg * e.vbe; b[e.e] -= bg * e.vbe; }
            else { G(e.c, e.e, 1); I(e.c, e.e, 0.1); }
          } else G(e.b, e.e, 1e-10);
        }
      }
      V = gauss(A, b, n);
      let changed = false;
      for (const e of els) {
        if (e.k === 'D') { const vd = V[e.a] - V[e.b]; if (!e.on && vd > e.vf + 1e-6) { e.on = true; changed = true; } else if (e.on && vd < e.vf - 1e-9) { e.on = false; changed = true; } }
        else if (e.k === 'Q') {
          const vbe = V[e.b] - V[e.e], vce = V[e.c] - V[e.e], ib = e.gbe * (vbe - e.vbe);
          if (e.st === 'off') { if (vbe > e.vbe + 1e-6) { e.st = 'act'; changed = true; } }
          else if (ib < -1e-12) { e.st = 'off'; changed = true; }
          else if (e.st === 'act' && vce < 0.1) { e.st = 'sat'; changed = true; }
          else if (e.st === 'sat') { const ic = (vce - 0.1) * 1; if (ic > e.beta * ib + 1e-9) { e.st = 'act'; changed = true; } }
        }
      }
      if (!changed || it === 59) break;
    }
  };
  run();
  // let parts that depend on their own power state re-check (TMP36 etc.)
  for (let pass = 0; pass < 2; pass++) {
    let again = false;
    for (const c of cc.comp) if (c.d.check && c.d.check({ p: c.p, v: nm => V[c.pn[nm]] })) again = true;
    if (!again) break;
    els.length = 0; for (const c of cc.comp) { c._s = []; c._d = []; c._q = []; c.d.model(ctxFor(c)); } run();
  }
  env._mem = new Map(els.filter(e => e._key).map(e => [e._key, e.k === 'D' ? e.on : e.st]));
  const states = new Map();
  const dCur = e => e.on ? e.g * (V[e.a] - V[e.b] - e.vf) : 0;
  const sCur = e => e.a === e.b ? Infinity : e.g * (e.v - (V[e.a] - V[e.b]));
  for (const c of cc.comp) {
    const st = {};
    const ctx = {
      p: c.p, pn: c.pn, st, env,
      v: nm => (c.pn[nm] == null ? 0 : V[c.pn[nm]]),
      dI: i => c._d[i] ? dCur(c._d[i]) : 0,
      sI: i => c._s[i] ? sCur(c._s[i]) : 0,
      sItag: t => { const e = c._s.find(x => x.tag === t); return e ? sCur(e) : 0; },
      qI: i => { const e = c._q[i]; if (!e || e.st === 'off') return { ib: 0, ic: 0, st: 'off' }; const ib = e.gbe * (V[e.b] - V[e.e] - e.vbe); const ic = e.st === 'act' ? e.beta * ib : (V[e.c] - V[e.e] - 0.1); return { ib, ic, st: e.st === 'act' ? 'on (amplifying)' : 'on (fully)' }; },
      overload(key, msg, transient) { warn.set(c.p.id + key, { msg, part: c.p.id, key, transient }); },
      flybackOK(n1, n2, iPrev) { return cc.comp.some(o => (o.p.t === 'diode') && ((iPrev > 0 && o.pn.A === n2 && o.pn.K === n1) || (iPrev < 0 && o.pn.A === n1 && o.pn.K === n2))); }
    };
    c.d.after(ctx);
    states.set(c.p.id, st);
  }
  for (const c of cc.comp) for (const e of c._s) if (e.a === e.b && e.v && e.tag !== 'ohmmeter') warn.set(c.p.id + 'short', { msg: 'Short circuit! The + and − of a power source are connected directly together.', part: c.p.id, key: 'short' });
  return { V, states, warn: [...warn.values()], ref: cc.ref, volt: net => net < 0 ? NaN : V[net] - (cc.ref >= 0 ? V[cc.ref] : 0) };
}
CL.simulate = simulate;

/* ------------------------------------------------------------ design helpers */
CL.uid = () => Math.random().toString(36).slice(2, 9);
CL.emptyDesign = () => ({ v: 1, bb: { parts: [], wires: [] }, sch: { parts: [], wires: [] }, code: '', view: 'bb' });
CL.normalize = d => {
  if (!d || typeof d !== 'object') return CL.emptyDesign();
  const o = CL.emptyDesign(); o.code = typeof d.code === 'string' ? d.code : ''; o.view = d.view === 'sch' ? 'sch' : 'bb';
  for (const m of ['bb', 'sch']) { const s = d[m] || {}; o[m].parts = (s.parts || []).filter(p => p && P[p.t]).map(p => ({ id: p.id || CL.uid(), t: p.t, x: p.x | 0, y: p.y | 0, r: p.r | 0, p: Object.assign({}, P[p.t].props, p.p || {}) }));
    o[m].wires = (s.wires || []).filter(w => w).map(w => ({ id: w.id || CL.uid(), x1: w.x1 | 0, y1: w.y1 | 0, x2: w.x2 | 0, y2: w.y2 | 0, c: w.c || 'blue' })); }
  return o;
};
/* strips runtime-only fields before saving */
CL.serialize = d => ({ v: 1, view: d.view, code: d.code || '', bb: clean(d.bb), sch: clean(d.sch) });
function clean(s) { return { parts: s.parts.map(p => ({ id: p.id, t: p.t, x: p.x, y: p.y, r: p.r || 0, p: p.p })), wires: s.wires.map(w => ({ id: w.id, x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, c: w.c })) }; }

})(typeof window !== 'undefined' ? window : globalThis);
