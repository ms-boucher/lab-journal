/* Circuit Lab for the Lab Journal. Built from src/*.js by build.sh; edit those files, not this one. */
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
/* Circuit Lab part 2 of 4: runs simple Arduino sketches in the browser.
   It translates a beginner subset of Arduino C++ into JavaScript. It is a teaching
   simulator, not a compiler: real hardware is still the final test. */
(function (global) {
"use strict";
const CL = global.CircuitLab;

const TYPES = '(?:unsigned\\s+long|unsigned\\s+int|unsigned\\s+char|long\\s+long|signed\\s+char|long|int|short|char|byte|bool|boolean|float|double|word|String|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t|size_t)';
const INT_TYPES = /^(?:unsigned\s+long|unsigned\s+int|unsigned\s+char|long\s+long|long|int|short|byte|word|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t|size_t)$/;
const CLASSES = ['Servo', 'LiquidCrystal_I2C'];
const ASYNC_BUILTINS = ['delay', 'delayMicroseconds', 'pulseIn'];

function stripComments(src) {
  let out = '', i = 0, n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; }
    else if (c === '/' && d === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') out += '\n'; i++; } i += 2; }
    else if (c === '"' || c === "'") { const q = c; out += c; i++; while (i < n && src[i] !== q) { if (src[i] === '\\') { out += src[i++]; } if (src[i] === '\n') break; out += src[i++]; } if (i < n) out += src[i++]; }
    else out += src[i++];
  }
  return out;
}
/* hide string literals so regexes never touch them */
function protect(src) { const lits = []; const s = src.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, m => { lits.push(m); return '\u0001' + (lits.length - 1) + '\u0002'; }); return { s, back: t => t.replace(/\u0001(\d+)\u0002/g, (_, k) => lits[k]) }; }

function insertLoopYields(s) {
  let out = '', i = 0;
  const re = /\b(for|while)\s*\(|\bdo\s*\{/g; let m;
  while ((m = re.exec(s))) {
    if (m[0].startsWith('do')) { out += s.slice(i, m.index + m[0].length) + ' await __y();'; i = m.index + m[0].length; continue; }
    let j = m.index + m[0].length, depth = 1;
    while (j < s.length && depth) { if (s[j] === '(') depth++; else if (s[j] === ')') depth--; j++; }
    let k = j; while (k < s.length && /\s/.test(s[k])) k++;
    if (s[k] === '{') { out += s.slice(i, k + 1) + ' await __y();'; i = k + 1; }
    else if (s[k] === ';') { // "while (...);" or the tail of do..while: leave it
      out += s.slice(i, k + 1); i = k + 1;
    } else { // single statement body
      let e = k, dp = 0; while (e < s.length) { const ch = s[e]; if (ch === '(' || ch === '{') dp++; else if (ch === ')' || ch === '}') dp--; else if (ch === ';' && dp === 0) break; e++; }
      out += s.slice(i, k) + '{ await __y(); ' + s.slice(k, e + 1) + ' }'; i = e + 1;
    }
    re.lastIndex = i;
  }
  return out + s.slice(i);
}

function transpile(src) {
  const notes = [];
  let s = stripComments(src.replace(/\r/g, ''));
  const P = protect(s); s = P.s;
  // preprocessor
  s = s.replace(/^[ \t]*#include[^\n]*/gm, '');
  s = s.replace(/^[ \t]*#define[ \t]+(\w+)[ \t]+([^\n]+)/gm, 'const $1 = $2;');
  s = s.replace(/^[ \t]*#[^\n]*/gm, '');
  // user functions
  const fnRe = new RegExp('\\b(?:void|' + TYPES + ')\\s*\\*?\\s+([A-Za-z_]\\w*)\\s*\\(([^)]*)\\)\\s*\\{', 'g');
  const fns = [];
  const intFns = new Set();
  s = s.replace(fnRe, (m, name, params) => {
    fns.push(name);
    const rt = m.match(new RegExp('^(?:void|' + TYPES + ')'))[0];
    if (INT_TYPES.test(rt.replace(/\s+/g, ' '))) intFns.add(name);
    const ps = params.trim() === '' || params.trim() === 'void' ? '' : params.split(',').map(x => { const mm = x.trim().replace(/\[\s*\]$/, '').match(/([A-Za-z_]\w*)\s*(?:\[\s*\])?(\s*=\s*.+)?$/); return mm ? mm[1] + (mm[2] || '') : x; }).join(', ');
    return 'async function ' + name + '(' + ps + ') {';
  });
  // forward declarations "void blink(int n);" are not needed in JavaScript
  s = s.replace(new RegExp('^[ \\t]*(?:void|' + TYPES + ')\\s+[A-Za-z_]\\w*\\s*\\([^)]*\\)\\s*;', 'gm'), '');
  // library objects: "Servo s;"  "LiquidCrystal_I2C lcd(0x27,16,2);"
  for (const C of CLASSES) {
    s = s.replace(new RegExp('\\b' + C + '\\s+([A-Za-z_]\\w*)\\s*\\(([^)]*)\\)\\s*;', 'g'), 'let $1 = new ' + C + '($2);');
    s = s.replace(new RegExp('\\b' + C + '\\s+([A-Za-z_][\\w\\s,]*);', 'g'), (m, names) => 'let ' + names.split(',').map(n => n.trim() + ' = new ' + C + '()').join(', ') + ';');
  }
  // declarations
  const ints = new Set();
  const declRe = new RegExp('\\b(static\\s+)?(volatile\\s+)?(const\\s+)?(' + TYPES + ')(?:\\s+|\\s*\\*\\s*)(?=[A-Za-z_])', 'g');
  s = s.replace(declRe, (m, st, vol, cst, type, off, whole) => {
    const after = whole.slice(off + m.length).match(/^([A-Za-z_]\w*)/);
    if (after && INT_TYPES.test(type.replace(/\s+/g, ' '))) ints.add(after[1]);
    if (st) notes.push('"static" variables are treated like normal variables here.');
    return cst ? 'const ' : 'let ';
  });
  // arrays: let a[] = {1,2}; let a[3] = {..}; let a[5];  let grid[2][3] = {{..},{..}};
  s = s.replace(/\b(let|const)\s+([A-Za-z_]\w*)\s*((?:\[[^\]]*\])+)\s*=\s*\{/g, (m, kw, name) => kw + ' ' + name + ' = __A({');
  s = fixArrayInits(s);
  s = s.replace(/\b(let|const)\s+([A-Za-z_]\w*)\s*\[([^\]]+)\]\s*(\[([^\]]+)\])?\s*;/g, (m, kw, name, n1, x, n2) => kw + ' ' + name + ' = __arr(' + n1 + (n2 ? ',' + n2 : '') + ');');
  // C++ globals start at 0: "int count;" -> "let count = 0;"
  s = s.replace(/\b(let)\s+([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*)\s*;/g, (m, kw, names) => kw + ' ' + names.split(',').map(n => n.trim() + ' = 0').join(', ') + ';');
  // casts
  s = s.replace(/\(\s*(?:int|long|byte|unsigned\s+int|unsigned\s+long)\s*\)\s*\(/g, 'Math.trunc(');
  s = s.replace(/\(\s*(?:int|long|float|double|byte|char|unsigned\s+int|unsigned\s+long)\s*\)/g, '');
  // integer division on int variables
  for (const v of ints) {
    s = s.replace(new RegExp('\\b(let\\s+)?(' + v + ')\\s*(=|\\+=|-=|\\*=|/=)(?!=)\\s*([^;]*?/[^;]*);', 'g'), (m, kw, nm, op, ex) => (kw || '') + nm + ' ' + op + ' Math.trunc(' + ex + ');');
  }
  // whole-number division: int variable or reading divided by a whole number
  s = s.replace(/((?:millis|micros|analogRead|pulseIn|digitalRead)\s*\([^()]*\)|\b[A-Za-z_]\w*\b)\s*\/\s*(\d+)\b(?!\s*\.)(?!\.\d)/g, (m, left, num) => {
    if (/^(?:millis|micros|analogRead|pulseIn|digitalRead)/.test(left) || ints.has(left)) return 'Math.trunc(' + left + ' / ' + num + ')';
    return m; });
  // functions that return a whole-number type
  for (const f of intFns) {
    const k = s.indexOf('async function ' + f + '('); if (k < 0) continue;
    let j = s.indexOf('{', k), depth = 0, e = j;
    for (; e < s.length; e++) { if (s[e] === '{') depth++; else if (s[e] === '}') { depth--; if (!depth) break; } }
    const body = s.slice(j, e).replace(/\breturn\s+([^;]+);/g, 'return Math.trunc($1);');
    s = s.slice(0, j) + body + s.slice(e);
  }
  // await user functions and blocking built-ins
  const callNames = fns.concat(ASYNC_BUILTINS);
  if (callNames.length) s = s.replace(new RegExp('(?<![\\w.])(?<!function\\s)(' + callNames.join('|') + ')\\s*\\(', 'g'), 'await $1(');
  s = s.replace(/\bSerial\.(parseInt|parseFloat|readString)\s*\(/g, 'await Serial.$1(');
  s = insertLoopYields(s);
  // char arithmetic like 'a' is fine as a string in most beginner uses
  s = P.back(s);
  return { js: s, fns, notes: [...new Set(notes)] };
}
function fixArrayInits(s) {
  // turn "__A({ ... })" content braces into brackets until the matching close, then ");" stays
  let out = '', i = 0;
  while (true) {
    const k = s.indexOf('__A({', i); if (k < 0) { out += s.slice(i); break; }
    out += s.slice(i, k) + '['; let j = k + 5, depth = 1;
    while (j < s.length && depth) { const ch = s[j]; if (ch === '{') { depth++; out += '['; } else if (ch === '}') { depth--; out += depth ? ']' : ']'; } else out += ch; j++; }
    i = j;
  }
  return out;
}
CL.transpile = transpile;

/* ------------------------------------------------------------ runtime */
class Stop extends Error { constructor() { super('stopped'); } }

function makeRunner(hooks) {
  // hooks: { read(pin) -> volts or null if floating, readMeta(pin), onSerial(text), onError(msg), onPins(), echo(pin) -> µs, sound(pin,freq) }
  const st = { running: false, pins: {}, servos: {}, lcds: [], start: 0, tones: {} };
  let lastYield = 0, token = 0;
  const pinNum = p => { const n = Number(p); if (!Number.isInteger(n) || n < 0 || n > 19) throw new Error('Pin ' + p + " doesn't exist on this board. Use 0 to 13, or A0 to A5."); return n; };
  const alive = (t) => { if (!st.running || t !== token) throw new Stop(); };
  const sleep = (ms, t) => new Promise((res, rej) => { const id = setTimeout(() => { try { alive(t); res(); } catch (e) { rej(e); } }, Math.max(0, ms)); st._timers.add(id); });
  function api(t) {
    const fmtNum = (v, d) => typeof v === 'number' ? (d != null ? (Number.isInteger(v) && [2, 8, 10, 16].includes(d) ? Math.trunc(v).toString(d).toUpperCase() : v.toFixed(Math.max(0, Math.min(10, d | 0)))) : (Number.isInteger(v) ? String(v) : v.toFixed(2))) : (v === true ? '1' : v === false ? '0' : String(v));
    const serialIn = [];
    st.serialIn = serialIn;
    const Serial = {
      begin() { st.serialOn = true; },
      print(v, d) { if (!st.serialOn) hooks.onHint && hooks.onHint('Add Serial.begin(9600); in setup() so the Serial Monitor shows your prints.'); hooks.onSerial(fmtNum(v, d)); },
      println(v, d) { Serial.print(v === undefined ? '' : v, d); hooks.onSerial('\n'); },
      available() { return serialIn.length; },
      read() { return serialIn.length ? serialIn.shift().charCodeAt(0) : -1; },
      async parseInt() { const s = serialIn.splice(0).join(''); return parseInt(s, 10) || 0; },
      async parseFloat() { const s = serialIn.splice(0).join(''); return parseFloat(s) || 0; },
      async readString() { return serialIn.splice(0).join(''); },
      write(v) { hooks.onSerial(typeof v === 'number' ? String.fromCharCode(v) : String(v)); },
      flush() { }
    };
    class Servo {
      constructor() { this.pin = null; this.a = 90; }
      attach(p) { this.pin = pinNum(p); st.pins[this.pin] = { mode: 'out', level: 0, duty: 0.075, servo: true }; st.servos[this.pin] = this.a; hooks.onPins(); return 1; }
      detach() { if (this.pin != null) delete st.servos[this.pin]; this.pin = null; }
      write(a) { this.a = Math.max(0, Math.min(180, Number(a) || 0)); if (this.pin != null) st.servos[this.pin] = this.a; else hooks.onHint && hooks.onHint('Call myServo.attach(pin) in setup() before write().'); }
      writeMicroseconds(us) { this.write((us - 544) / (2400 - 544) * 180); }
      read() { return Math.round(this.a); }
      attached() { return this.pin != null; }
    }
    class LiquidCrystal_I2C {
      constructor(addr, cols, rows) { this.addr = addr; this.cols = cols || 16; this.rows = rows || 2; this.buf = Array.from({ length: this.rows }, () => ' '.repeat(this.cols)); this.cx = 0; this.cy = 0; this.bl = true; this.on = false; st.lcds.push(this); }
      init() { this.on = true; } begin() { this.on = true; }
      backlight() { this.bl = true; } noBacklight() { this.bl = false; }
      clear() { this.buf = this.buf.map(() => ' '.repeat(this.cols)); this.cx = 0; this.cy = 0; }
      home() { this.cx = 0; this.cy = 0; }
      setCursor(c, r) { this.cx = Math.max(0, c | 0); this.cy = Math.max(0, Math.min(this.rows - 1, r | 0)); }
      print(v, d) { if (!this.on) hooks.onHint && hooks.onHint('Call lcd.init(); (or lcd.begin();) in setup() before printing.'); const s = fmtNum(v, d); for (const ch of s) { if (this.cx < this.cols) { const row = this.buf[this.cy]; this.buf[this.cy] = row.slice(0, this.cx) + ch + row.slice(this.cx + 1); } this.cx++; } }
      write(v) { this.print(typeof v === 'number' ? String.fromCharCode(v) : v); }
      display() { } noDisplay() { } cursor() { } noCursor() { } blink() { } noBlink() { }
    }
    const A = {
      HIGH: 1, LOW: 0, DEC: 10, HEX: 16, BIN: 2, OCT: 8, INPUT: 'in', OUTPUT: 'out', INPUT_PULLUP: 'pullup', LED_BUILTIN: 13, A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19, PI: Math.PI, true: true, false: false,
      Serial, Servo, LiquidCrystal_I2C,
      pinMode(p, m) { const n = pinNum(p); if (!['in', 'out', 'pullup'].includes(m)) throw new Error('pinMode needs OUTPUT, INPUT or INPUT_PULLUP.'); st.pins[n] = { mode: m, level: 0 }; hooks.onPins(); },
      digitalWrite(p, v) { const n = pinNum(p); const s = st.pins[n] || (st.pins[n] = { mode: 'in', level: 0 }); if (s.mode !== 'out') { if (v) { s.mode = 'pullup'; hooks.onHint && hooks.onHint('Pin ' + n + ' was written without pinMode(' + n + ', OUTPUT). On a real board the LED would be very dim.'); } else s.mode = 'in'; } s.level = v ? 1 : 0; delete s.duty; delete st.tones[n]; hooks.onPins(); },
      digitalRead(p) { const n = pinNum(p); const r = hooks.read(n); if (r === null) return Math.random() < 0.5 ? 1 : 0; return r > 2.5 ? 1 : 0; },
      analogRead(p) { let n = pinNum(p); if (n < 6 && !(st.pins[n] && st.pins[n].mode)) n += 14; if (n < 14) hooks.onHint && hooks.onHint('analogRead works on A0 to A5. Use analogRead(A0).'); const r = hooks.read(n); if (r === null) return Math.floor(200 + Math.random() * 300); return Math.max(0, Math.min(1023, Math.round(r / 5 * 1023 + (Math.random() - 0.5) * 2))); },
      analogWrite(p, v) { const n = pinNum(p); v = Math.max(0, Math.min(255, Math.round(Number(v) || 0))); const s = st.pins[n] = st.pins[n] || { mode: 'out', level: 0 }; s.mode = 'out';
        if (!CL.PWM.has(n)) { s.level = v >= 128 ? 1 : 0; delete s.duty; hooks.onHint && hooks.onHint('Pin ' + n + " can't fade. Only pins 3, 5, 6, 9, 10 and 11 (marked ~) can use analogWrite."); }
        else if (v === 0 || v === 255) { s.level = v ? 1 : 0; delete s.duty; } else { s.duty = v / 255; s.level = 1; } hooks.onPins(); },
      async delay(ms) { ms = Number(ms) || 0; await sleep(ms, t); lastYield = performance.now(); },
      async delayMicroseconds(us) { if (us > 2000) await sleep(us / 1000, t); else await A.__y(); },
      millis() { return Math.floor(performance.now() - st.start); },
      micros() { return Math.floor((performance.now() - st.start) * 1000); },
      tone(p, f, dur) { const n = pinNum(p); st.pins[n] = { mode: 'out', level: 1, duty: 0.5 }; st.tones[n] = f; hooks.onPins();
        if (dur) { const my = {}; st.tones['_' + n] = my; const id = setTimeout(() => { if (st.tones['_' + n] === my) { delete st.tones[n]; st.pins[n] = { mode: 'out', level: 0 }; hooks.onPins(); } }, dur); st._timers.add(id); } },
      noTone(p) { const n = pinNum(p); delete st.tones[n]; delete st.tones['_' + n]; st.pins[n] = { mode: 'out', level: 0 }; hooks.onPins(); },
      async pulseIn(p, v, timeout) { const n = pinNum(p); await A.__y(); const us = hooks.echo(n); if (us > 0) await sleep(us / 1000, t); return us; },
      map(x, a, b, c, d) { return Math.trunc((x - a) * (d - c) / (b - a) + c); },
      constrain(x, a, b) { return Math.min(b, Math.max(a, x)); },
      abs: Math.abs, min: Math.min, max: Math.max, pow: Math.pow, sqrt: Math.sqrt, sq: x => x * x, sin: Math.sin, cos: Math.cos, tan: Math.tan, round: Math.round, floor: Math.floor, ceil: Math.ceil, isnan: isNaN,
      random(a, b) { if (b === undefined) { b = a; a = 0; } return Math.floor(a + Math.random() * (b - a)); },
      randomSeed() { }, bitRead(x, b) { return (x >> b) & 1; },
      __arr(a, b) { return b ? Array.from({ length: a }, () => new Array(b).fill(0)) : new Array(a).fill(0); },
      async __y() { alive(t); const now = performance.now(); if (now - lastYield > 12) { lastYield = now; await sleep(0, t); } }
    };
    return A;
  }

  async function start(src) {
    stop();
    const t = ++token;
    st._timers = new Set();
    let tr;
    try { tr = transpile(src); } catch (e) { hooks.onError('Could not read this sketch: ' + e.message); return false; }
    let factory;
    try { factory = new Function('__api', 'with(__api){ return (async function(){\n' + tr.js + '\n;return {setup: typeof setup==="function"?setup:null, loop: typeof loop==="function"?loop:null};})(); }'); }
    catch (e) { hooks.onError(friendly(e, src, true)); return false; }
    st.pins = {}; st.servos = {}; st.lcds = []; st.tones = {}; st.serialOn = false; st.running = true; st.start = performance.now(); lastYield = st.start;
    hooks.onPins(); tr.notes.forEach(n => hooks.onHint && hooks.onHint(n));
    (async () => {
      try {
        const A = api(t);
        const prog = await factory(A);
        if (!prog.setup || !prog.loop) throw new Error('A sketch needs both void setup() { } and void loop() { }.');
        await prog.setup();
        for (;;) { alive(t); await prog.loop(); await A.__y(); }
      } catch (e) {
        if (e instanceof Stop) return;
        if (t === token) { st.running = false; hooks.onError(friendly(e, src)); hooks.onStopped && hooks.onStopped(); }
      }
    })();
    return true;
  }
  function stop() { token++; st.running = false; if (st._timers) st._timers.forEach(clearTimeout); st.tones = {}; st.pins = {}; st.servos = {}; st.lcds = []; hooks.onPins && hooks.onPins(); }
  return { st, start, stop };
}

function friendly(e, src, syntax) {
  let m = String(e && e.message || e);
  const ln = (String(e && e.stack || '').match(/<anonymous>:(\d+):\d+/) || [])[1];
  let where = '';
  if (ln) { const n = Number(ln) - 3; if (n >= 1 && n <= src.split('\n').length) where = ' (around line ' + n + ')'; }
  if (/is not defined/.test(m)) { const v = m.split(' ')[0]; m = '"' + v + '" is not defined. Check the spelling and capital letters, and declare variables before you use them.'; }
  else if (/Unexpected token|Unexpected identifier|missing \)|Unexpected end/.test(m)) m = 'There is a typo the simulator cannot read: ' + m + '. Check for a missing ; or { } or ( ).';
  else if (/is not a function/.test(m)) m = m + '. Check the spelling of the function name.';
  return (syntax ? 'Syntax problem: ' : 'Error: ') + m + where;
}
CL.makeRunner = makeRunner;

})(typeof window !== 'undefined' ? window : globalThis);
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
.cl button:hover{background:#E1EAD0}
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
.cl-stage svg{display:block;width:100%;height:auto;user-select:none;-webkit-user-select:none}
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

CL.breadboardSvg = breadboardSvg;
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
  function twice(btn, label, fn) { if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = label; fn(); return; } btn.dataset.armed = '1'; btn.textContent = 'Click again to ' + label.toLowerCase(); setTimeout(() => { if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = label; } }, 3000); }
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
      if (!ro) add(side, el('div', { style: 'font-size:.84rem' }, el('p', { style: 'margin:0 0 4px' }, 'Add parts from the bin on the left, then drag them into place.'), el('p', { style: 'margin:0 0 4px' }, 'Drag from a hole or a leg to draw a wire.'), el('p', { style: 'margin:0 0 4px' }, 'Click a part to change it. R rotates, Delete removes.'), el('p', { style: 'margin:0' }, 'Point at any hole to see which holes connect to it and its voltage.')));
    }
    add(side, warnBox = el('div', {}), tasksEl);
    tasksBox = tasksEl; lastWarnKey = ''; lastTaskKey = '';
  }
  let warnBox = null, tasksBox = null, lastWarnKey = '', lastTaskKey = '', lastColor = 'blue';
  function renderPartOnly(p) { const g = partEls.get(p.id); if (!g) return renderSvg(); const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'g'); tmp.innerHTML = partSvg(p); const ng = tmp.firstChild; g.replaceWith(ng); partEls.set(p.id, ng); }

  /* ---------- editing actions */
  function setMode(m) { if (m === mode) return; mode = m; d.view = m; sel = null; dirty = true; readCache.clear(); renderSvg(); renderSide(); renderCodeVis(); save(); }
  function setZoom(k) { zoom = Math.max(1, Math.min(2.5, zoom + k * 0.5)); svg.style.width = (zoom * 100) + '%'; }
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
    sheet().parts.push(p); sel = { k: 'part', id: p.id }; commit();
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
  svg.addEventListener('pointerdown', ev => {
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
    if (near && connectable(g.x, g.y) && !(partEl && !pinAt(g.x, g.y) && !HOLE_AT.has(g.x + ',' + g.y))) { drag = { k: 'wire', x: g.x, y: g.y, ex: g.x, ey: g.y }; return; }
    if (partEl) { const p = sheet().parts.find(x => x.id === partEl.dataset.pid); if (p) { sel = { k: 'part', id: p.id }; const ends = []; for (const pin of PARTS[p.t].pins[mode]) { const q = CL.pinPos(p, pin); for (const w of sheet().wires) { if (w.x1 === q.x && w.y1 === q.y) ends.push([w, 1]); if (w.x2 === q.x && w.y2 === q.y) ends.push([w, 2]); } }
      drag = { k: 'part', p, sx: g.fx, sy: g.fy, ox: p.x, oy: p.y, ends, moved: false, snap: JSON.stringify(CL.serialize(d)) }; renderSvg(); renderSide(); return; } }
    const w = onWireSeg(g.fx, g.fy); if (w) { sel = { k: 'wire', id: w.id }; drag = { k: 'none' }; renderSvg(); renderSide(); return; }
    if (pendingWire) { finishWire(pendingWire, g.x, g.y); pendingWire = null; drag = { k: 'none' }; return; }
    if (sel) { sel = null; renderSvg(); renderSide(); }
    drag = { k: 'none' };
  });
  let pendingWire = null;
  svg.addEventListener('pointermove', ev => {
    const g = gpt(ev);
    if (!drag) { hover(g); return; }
    if (drag.k === 'knob') { const p = drag.p; p.p.pos = Math.max(0, Math.min(1, drag.s0 + (drag.sy - ev.clientY) / 120)); dirty = true; readCache.clear(); renderPartOnly(p); if (sel && sel.id === p.id) renderSide(); return; }
    if (drag.k === 'wire') { drag.ex = g.x; drag.ey = g.y; drawTemp(drag.x, drag.y, g.x, g.y); hover(g, true); return; }
    if (drag.k === 'wend') { const w = drag.w; if (drag.end === 1) { w.x1 = g.x; w.y1 = g.y; } else { w.x2 = g.x; w.y2 = g.y; } drag.moved = true; dirty = true; renderSvg(); return; }
    if (drag.k === 'part') { const dx = Math.round(g.fx - drag.sx), dy = Math.round(g.fy - drag.sy); const p = drag.p; const nx = Math.max(0, Math.min(W - 1, drag.ox + dx)), ny = Math.max(0, Math.min(H - 1, drag.oy + dy));
      if (nx !== p.x || ny !== p.y) { const ddx = nx - p.x, ddy = ny - p.y; p.x = nx; p.y = ny; for (const [w, e] of drag.ends) { if (e === 1) { w.x1 += ddx; w.y1 += ddy; } else { w.x2 += ddx; w.y2 += ddy; } } drag.moved = true; dirty = true; renderSvg(); } }
  });
  const endDrag = ev => {
    if (!drag) return; const dr = drag; drag = null;
    if (dr.k === 'press') press(dr.p, false);
    else if (dr.k === 'knob') save();
    else if (dr.k === 'wire') { setOverlay(''); if (dr.ex !== dr.x || dr.ey !== dr.y) finishWire(dr, dr.ex, dr.ey); else { pendingWire = dr; drawTemp(dr.x, dr.y, dr.x, dr.y); } }
    else if (dr.k === 'wend') { if (dr.moved) { if (dr.w.x1 === dr.w.x2 && dr.w.y1 === dr.w.y2) { sheet().wires = sheet().wires.filter(x => x !== dr.w); sel = null; } commit(); } else undo.pop(); }
    else if (dr.k === 'part') { if (dr.moved) { undo.push(dr.snap); commit(); } }
  };
  svg.addEventListener('pointerup', endDrag); svg.addEventListener('pointercancel', endDrag);
  svg.addEventListener('pointerleave', () => { tip.hidden = true; if (!drag && !pendingWire) setOverlay(''); });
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
/* Circuit Lab part 4 of 4: lesson simulations.
   Each simulation is either a ready-made circuit (opens in the builder) or a small widget. */
(function (global) {
"use strict";
const CL = global.CircuitLab;
const el = CL.el;

/* ------------------------------------------------------------ a tiny language for laying out circuits */
const BOARD_AT = { x: 5, y: 13 };
function layout(fn, view) {
  const d = CL.emptyDesign(); d.view = view || 'bb';
  const ctx = {
    d, s: d.bb,
    on(sheet) { ctx.s = d[sheet]; return ctx; },
    pt(a) {
      if (typeof a === 'object') return a;
      if (a[0] === '@') { const B = ctx.s.parts.find(p => p.t === 'board'); const pin = CL.PARTS.board.pins[ctx.s === d.sch ? 'sch' : 'bb'].find(q => q.n === a.slice(1)); if (!B || !pin) throw new Error('no board pin ' + a); return CL.pinPos(B, pin); }
      let m = a.match(/^([+-])([tb])(\d+)$/); if (m) return CL.hole(m[1] + m[2], +m[3]);
      m = a.match(/^([a-j])(\d+)$/); if (m) return CL.hole(m[1], +m[2]);
      m = a.match(/^(-?\d+),(-?\d+)$/); if (m) return { x: +m[1], y: +m[2] };
      throw new Error('bad point ' + a);
    },
    part(t, at, props, r, id) { const q = ctx.pt(at); const p = { id: id || CL.uid(), t, x: q.x, y: q.y, r: r || 0, p: Object.assign(JSON.parse(JSON.stringify(CL.PARTS[t].props)), props || {}) }; ctx.s.parts.push(p); return ctx; },
    wire(a, b, c) { const p = ctx.pt(a), q = ctx.pt(b); ctx.s.wires.push({ id: CL.uid(), x1: p.x, y1: p.y, x2: q.x, y2: q.y, c: c || 'blue' }); return ctx; },
    board() { ctx.part('board', BOARD_AT, {}, 0, 'board'); ctx.wire('@GND', '-t1', 'black'); ctx.wire('@GND2', '-b1', 'black'); ctx.wire('@5V', '+b2', 'red'); ctx.wire('+b30', '+t30', 'red'); ctx.wire('-b29', '-t29', 'black'); return ctx; },
    /* LED on an Arduino pin: pin -> a{col}; resistor e{col} to g{col}; LED in row i; cathode to bottom GND rail */
    led(pin, col, color, ohms) { ctx.wire('@D' + pin, 'a' + col, 'orange').part('resistor', 'e' + col, { ohms: ohms || 220 }, 1).part('led', 'i' + col, { color: color || 'red' }).wire('j' + (col + 1), '-b' + (col + 1), 'black'); return ctx; },
    /* button from pin to GND (use INPUT_PULLUP) */
    button(pin, col) { ctx.part('button', 'e' + col).wire('@D' + pin, 'a' + col, 'yellow').wire('a' + (col + 2), '-t' + (col + 2), 'black'); return ctx; },
    pot(apin, col) { ctx.part('pot', 'c' + col).wire('a' + col, '-t' + col, 'black').wire('a' + (col + 2), '+t' + (col + 2), 'red').wire('@A' + apin, 'b' + (col + 1), 'green'); return ctx; },
    ldr(apin, col) { ctx.part('ldr', 'c' + col).wire('a' + col, '+t' + col, 'red').part('resistor', 'd' + (col + 1), { ohms: 10000 }).wire('a' + (col + 5), '-t' + (col + 5), 'black').wire('@A' + apin, 'b' + (col + 1), 'green'); return ctx; },
    tmp(apin, col) { ctx.part('tmp36', 'c' + col).wire('a' + col, '+t' + col, 'red').wire('a' + (col + 2), '-t' + (col + 2), 'black').wire('@A' + apin, 'b' + (col + 1), 'green'); return ctx; },
    buzzer(pin, col) { ctx.part('buzzer', 'i' + col).wire('@D' + pin, 'f' + col, 'purple').wire('j' + (col + 2), '-b' + (col + 2), 'black'); return ctx; },
    servo(pin) { ctx.part('servo', '24,7').wire('24,7', '-t24', 'black').wire('25,7', '+t25', 'red').wire('26,7', '@D' + pin, 'orange'); return ctx; },
    lcd() { ctx.part('lcd', '8,9').wire('8,9', '-t3', 'black').wire('9,9', '+t4', 'red').wire('10,9', '@A4', 'blue').wire('11,9', '@A5', 'yellow'); return ctx; },
    sonar(trig, echo) { ctx.part('ultrasonic', '24,8').wire('24,8', '+t20', 'red').wire('25,8', '@D' + trig, 'green').wire('26,8', '@D' + echo, 'yellow').wire('27,8', '-t21', 'black'); return ctx; }
  };
  fn(ctx);
  return d;
}
CL.layout = layout;

/* checks that stay ticked once they have happened */
const once = f => { let done = false; return a => done || (done = !!f(a)); };
const litCount = (a, t) => a.lit(t).length;
const meter = a => a.of('meter')[0];

/* ------------------------------------------------------------ sketches */
const K = {
  blink: `void setup() {\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n  delay(1000);\n  digitalWrite(13, LOW);\n  delay(1000);\n}\n`,
  three: `// LEDs on pins 9, 10 and 11 light one after another, then all turn off\nvoid setup() {\n  pinMode(9, OUTPUT);\n  pinMode(10, OUTPUT);\n  pinMode(11, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(9, HIGH);  delay(300);\n  digitalWrite(10, HIGH); delay(300);\n  digitalWrite(11, HIGH); delay(300);\n  digitalWrite(9, LOW);\n  digitalWrite(10, LOW);\n  digitalWrite(11, LOW);\n  delay(600);\n}\n`,
  badge: `// Project 1 starter: make a pattern of at least 4 steps\nvoid setup() {\n  pinMode(9, OUTPUT);\n  pinMode(10, OUTPUT);\n  pinMode(11, OUTPUT);\n}\n\nvoid loop() {\n  // step 1\n  digitalWrite(9, HIGH);\n  delay(250);\n  // step 2: your turn\n\n}\n`,
  vars: `int ledPin = 9;\nint waitTime = 500;\n\nvoid setup() {\n  pinMode(ledPin, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(ledPin, HIGH); delay(waitTime);\n  digitalWrite(ledPin, LOW);  delay(waitTime);\n}\n`,
  sweep: `// LEDs on pins 8 to 12\nvoid setup() {\n  for (int pin = 8; pin <= 12; pin++) {\n    pinMode(pin, OUTPUT);\n  }\n}\n\nvoid loop() {\n  for (int pin = 8; pin <= 12; pin++) {\n    digitalWrite(pin, HIGH); delay(120);\n    digitalWrite(pin, LOW);\n  }\n}\n`,
  fade: `void setup() {\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  for (int b = 0; b <= 255; b++) { analogWrite(9, b); delay(5); }\n  for (int b = 255; b >= 0; b--) { analogWrite(9, b); delay(5); }\n}\n`,
  rgb: `int r = 255, g = 120, b = 0;   // change these: 0 to 255\n\nvoid setup() {\n  pinMode(9, OUTPUT); pinMode(10, OUTPUT); pinMode(11, OUTPUT);\n}\n\nvoid loop() {\n  analogWrite(9, r);\n  analogWrite(10, g);\n  analogWrite(11, b);\n}\n`,
  tone: `void setup() { }\n\nvoid loop() {\n  tone(8, 262, 300); delay(350);  // C\n  tone(8, 330, 300); delay(350);  // E\n  tone(8, 392, 300); delay(350);  // G\n  tone(8, 523, 600); delay(1200); // high C\n}\n`,
  melody: `int notes[] = {262, 294, 330, 349, 392};\nint leds[]  = {9, 10, 11, 12, 13};\n\nvoid setup() {\n  for (int i = 0; i < 5; i++) pinMode(leds[i], OUTPUT);\n}\n\nvoid loop() {\n  for (int i = 0; i < 5; i++) {\n    digitalWrite(leds[i], HIGH);\n    tone(8, notes[i], 300);\n    delay(350);\n    digitalWrite(leds[i], LOW);\n  }\n  delay(800);\n}\n`,
  traffic: `int red = 12, yellow = 11, green = 10;\n\nvoid setup() {\n  pinMode(red, OUTPUT); pinMode(yellow, OUTPUT); pinMode(green, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(green, HIGH);\n  delay(3000);\n  digitalWrite(green, LOW);\n  // your turn: yellow, then red, then a walk beep on pin 8\n}\n`,
  buggy: `// This sketch has 3 bugs. The LED on pin 9 should blink every half second.\nvoid setup() {\n  pinMode(10, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(9, HIGH);\n  delay(500);\n  digitalwrite(9, LOW);\n}\n`,
  button: `void setup() {\n  pinMode(2, INPUT_PULLUP);\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  if (digitalRead(2) == LOW) digitalWrite(13, HIGH);\n  else digitalWrite(13, LOW);\n}\n`,
  ifelse: `// Button A (pin 2) lights green, button B (pin 3) lights red, both sound the buzzer\nvoid setup() {\n  pinMode(2, INPUT_PULLUP); pinMode(3, INPUT_PULLUP);\n  pinMode(10, OUTPUT); pinMode(11, OUTPUT);\n}\n\nvoid loop() {\n  bool a = digitalRead(2) == LOW;\n  bool b = digitalRead(3) == LOW;\n  if (a && b) {\n    // your turn: tone on pin 8\n  } else if (a) {\n    digitalWrite(10, HIGH); digitalWrite(11, LOW);\n  } else {\n    digitalWrite(10, LOW); digitalWrite(11, LOW);\n  }\n}\n`,
  toggle: `bool ledOn = false;\nint last = HIGH;\n\nvoid setup() {\n  pinMode(2, INPUT_PULLUP);\n  pinMode(13, OUTPUT);\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  int now = digitalRead(2);\n  if (last == HIGH && now == LOW) {\n    ledOn = !ledOn;\n    Serial.println(ledOn ? "ON" : "OFF");\n    // delay(50);   // remove the // to fix the bouncing\n  }\n  last = now;\n  digitalWrite(13, ledOn);\n}\n`,
  serial: `void setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  Serial.println(millis());\n  delay(500);\n}\n`,
  pot: `void setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  int val = analogRead(A0);\n  Serial.println(val);\n  delay(100);\n}\n`,
  dimmer: `void setup() {\n  pinMode(9, OUTPUT);\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  int val = analogRead(A0);\n  int bright = map(val, 0, 1023, 0, 255);\n  analogWrite(9, bright);\n  Serial.println(bright);\n  delay(20);\n}\n`,
  ldr: `void setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  int light = analogRead(A0);\n  Serial.println(light);\n  delay(200);\n}\n`,
  night: `int threshold = 400;   // pick this from your 3.07 data\n\nvoid setup() {\n  pinMode(9, OUTPUT);\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  int light = analogRead(A0);\n  Serial.println(light);\n  if (light < threshold) digitalWrite(9, HIGH);\n  else digitalWrite(9, LOW);\n  delay(100);\n}\n`,
  sense: `// Sense: read the light sensor. Think: is it dark? Act: light the LED.\nvoid setup() {\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  int light = analogRead(A0);\n  if (light < 400) digitalWrite(9, HIGH);\n  else digitalWrite(9, LOW);\n}\n`,
  temp: `void setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  float volts = analogRead(A0) * 5.0 / 1023.0;\n  float tempC = (volts - 0.5) * 100.0;\n  Serial.print("Temp: ");\n  Serial.print(tempC);\n  Serial.println(" C");\n  delay(1000);\n}\n`,
  plot: `// Print only numbers, one per line, then press Plotter\nvoid setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  float volts = analogRead(A0) * 5.0 / 1023.0;\n  float tempC = (volts - 0.5) * 100.0;\n  Serial.println(tempC);\n  delay(250);\n}\n`,
  debug: `// The night-light should turn on the LED on pin 9 when it is dark.\n// There are bugs in the wiring AND in the code. Use Serial.println to investigate.\nint threshold = 400;\n\nvoid setup() {\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  int light = analogRead(A1);\n  if (light > threshold) digitalWrite(9, HIGH);\n  else digitalWrite(9, LOW);\n}\n`,
  reaction: `// Reaction game starter: LED on 13, button on 2, buzzer on 8\nlong best = 99999;\n\nvoid setup() {\n  pinMode(13, OUTPUT);\n  pinMode(2, INPUT_PULLUP);\n  Serial.begin(9600);\n  Serial.println("Get ready...");\n}\n\nvoid loop() {\n  delay(random(1000, 5000));\n  digitalWrite(13, HIGH);\n  unsigned long start = millis();\n  while (digitalRead(2) == HIGH) { }\n  unsigned long t = millis() - start;\n  digitalWrite(13, LOW);\n  Serial.print("Your time: ");\n  Serial.print(t);\n  Serial.println(" ms");\n  // your turn: keep and print the best score\n  delay(1000);\n}\n`,
  servo: `#include <Servo.h>\nServo arm;\n\nvoid setup() {\n  arm.attach(9);\n}\n\nvoid loop() {\n  arm.write(0);   delay(1000);\n  arm.write(90);  delay(1000);\n  arm.write(180); delay(1000);\n}\n`,
  servoPot: `#include <Servo.h>\nServo arm;\n\nvoid setup() {\n  arm.attach(9);\n}\n\nvoid loop() {\n  int val = analogRead(A0);\n  int angle = map(val, 0, 1023, 0, 180);\n  arm.write(angle);\n  delay(15);\n}\n`,
  millis: `#include <Servo.h>\nServo arm;\nunsigned long lastMove = 0;\nint angle = 0;\nint step = 1;\n\nvoid setup() {\n  arm.attach(9);\n  pinMode(2, INPUT_PULLUP);\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  if (millis() - lastMove > 15) {\n    lastMove = millis();\n    angle += step;\n    if (angle >= 180 || angle <= 0) step = -step;\n    arm.write(angle);\n  }\n  // the button still works while the servo moves\n  digitalWrite(13, digitalRead(2) == LOW);\n}\n`,
  transistor: `void setup() {\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(9, HIGH);  // motor on\n  delay(2000);\n  digitalWrite(9, LOW);   // motor off\n  delay(2000);\n}\n`,
  motorPwm: `void setup() {\n  pinMode(9, OUTPUT);\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  int val = analogRead(A0);\n  int speed = map(val, 0, 1023, 0, 255);\n  analogWrite(9, speed);\n  Serial.println(speed);\n  delay(50);\n}\n`,
  functions: `void blinkTimes(int pin, int n) {\n  for (int i = 0; i < n; i++) {\n    digitalWrite(pin, HIGH); delay(200);\n    digitalWrite(pin, LOW);  delay(200);\n  }\n}\n\nvoid setup() {\n  pinMode(9, OUTPUT);\n  pinMode(10, OUTPUT);\n}\n\nvoid loop() {\n  blinkTimes(9, 3);\n  delay(1000);\n}\n`,
  returns: `float readTempC() {\n  float v = analogRead(A0) * 5.0 / 1023.0;\n  return (v - 0.5) * 100.0;\n}\n\nfloat readTempF() {\n  return readTempC() * 9.0 / 5.0 + 32.0;\n}\n\nvoid setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  Serial.print(readTempC());\n  Serial.print(" C   ");\n  Serial.print(readTempF());\n  Serial.println(" F");\n  delay(1000);\n}\n`,
  sonar: `long readCm() {\n  digitalWrite(7, LOW); delayMicroseconds(2);\n  digitalWrite(7, HIGH); delayMicroseconds(10); digitalWrite(7, LOW);\n  long us = pulseIn(6, HIGH);\n  return us / 58;\n}\n\nvoid setup() {\n  pinMode(7, OUTPUT);\n  pinMode(6, INPUT);\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  Serial.print(readCm());\n  Serial.println(" cm");\n  delay(250);\n}\n`,
  lcd: `#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2);\nint count = 0;\n\nvoid setup() {\n  lcd.init();\n  lcd.backlight();\n  lcd.print("Hello!");\n}\n\nvoid loop() {\n  lcd.setCursor(0, 1);\n  lcd.print(count);\n  count++;\n  delay(1000);\n}\n`,
  lcdTemp: `#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2);\n\nfloat readTempC() {\n  float v = analogRead(A0) * 5.0 / 1023.0;\n  return (v - 0.5) * 100.0;\n}\n\nvoid setup() {\n  lcd.init();\n  lcd.backlight();\n}\n\nvoid loop() {\n  lcd.setCursor(0, 0);\n  lcd.print("Temp: ");\n  lcd.print(readTempC(), 1);\n  lcd.print(" C   ");\n  delay(500);\n}\n`,
  logger: `float readTempC() {\n  float v = analogRead(A0) * 5.0 / 1023.0;\n  return (v - 0.5) * 100.0;\n}\n\nvoid setup() {\n  Serial.begin(9600);\n  Serial.println("seconds,tempC");\n}\n\nvoid loop() {\n  Serial.print(millis() / 1000);\n  Serial.print(",");\n  Serial.println(readTempC());\n  delay(1000);   // the real lab uses 10000 (10 s)\n}\n`,
  parking: `#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2);\n\nlong readCm() {\n  digitalWrite(7, LOW); delayMicroseconds(2);\n  digitalWrite(7, HIGH); delayMicroseconds(10); digitalWrite(7, LOW);\n  return pulseIn(6, HIGH) / 58;\n}\n\nvoid setup() {\n  pinMode(7, OUTPUT); pinMode(6, INPUT);\n  lcd.init(); lcd.backlight();\n}\n\nvoid loop() {\n  long cm = readCm();\n  lcd.setCursor(0, 0);\n  lcd.print("Dist: "); lcd.print(cm); lcd.print(" cm   ");\n  // your turn: beep on pin 8, faster as cm gets smaller\n  delay(100);\n}\n`,
  sandbox: `void setup() {\n  // runs once\n}\n\nvoid loop() {\n  // runs over and over\n}\n`
};

/* ------------------------------------------------------------ circuit simulations */
const SIMS = {};
const C = (id, title, intro, build, code, tasks, extra) => { SIMS[id] = Object.assign({ id, kind: 'circuit', title, intro, build, code: code || '', tasks: tasks || [] }, extra || {}); };

C('sense-respond', 'Sense, think, act: a night-light', '<p>Every physical computing project <b>senses</b> something, <b>decides</b>, then <b>acts</b>. Press <b>Run sketch</b>, click the light sensor, and drag its light level down to dark.</p>',
  () => layout(c => { c.board().ldr(0, 3).led(9, 12, 'yellow'); }), K.sense,
  [{ text: 'Run the sketch.', check: a => a.running() }, { text: 'Make it dark: the LED turns on.', check: once(a => a.running() && litCount(a) > 0 && a.of('ldr')[0].p.light < 0.4) }, { text: 'Make it bright again: the LED turns off.', check: once(a => a.running() && litCount(a) === 0 && a.of('ldr')[0].p.light > 0.6) }]);

C('safety', 'Safety lab: shorts and burnouts (in the simulator only!)', '<p>This is the one place where you can break things on purpose. The LED is safe now. Try the mistakes below and read the warnings.</p>',
  () => layout(c => { c.part('battery', '24,22', { volts: 9 }).wire('24,22', '+b5', 'red').wire('26,22', '-b20', 'black').part('resistor', 'a8', { ohms: 470 }, 0, 'r1').wire('+b8', 'b8', 'red').part('led', 'c12', { color: 'green' }).wire('a13', '-t13', 'black').wire('-t20', '-b20', 'black'); }), '',
  [{ text: 'Replace the resistor with a wire and watch the LED burn out.', check: once(a => a.parts.some(p => p.burnt)) }, { text: 'Connect + straight to − with one wire: a short circuit.', check: once(a => a.warn('short')) }, { text: 'Undo, then click "Replace burnt parts" so the LED is lit safely (under 20 mA).', check: a => a.lit().some(p => a.st(p).i < 0.02) && !a.warn() }]);

C('first-circuit', 'A complete loop', '<p>A circuit is a loop from + back to −. Flip the switch to close the loop. Point at holes to see which ones are connected inside the breadboard.</p>',
  () => layout(c => { c.part('battery', '24,22', { volts: 9 }).wire('24,22', '+b4', 'red').wire('26,22', '-b4', 'black').part('switch', 'e5', { pos: 1 }).wire('+b6', 'j6', 'red').wire('f6', 'e6', 'red')
    .part('resistor', 'a5', { ohms: 220 }).part('led', 'c9', { color: 'red' }).wire('a10', '-t10', 'black').wire('-t28', '-b28', 'black').wire('d5', 'd4', 'blue'); }), '',
  [{ text: 'Flip the switch to light the LED.', check: once(a => litCount(a) > 0) }, { text: 'Turn it off with the switch.', check: once(a => litCount(a) === 0 && a.of('switch')[0].p.pos === 1 && a.res) }, { text: 'Turn the LED around (rotate it twice). Does it still light? Why not?', check: once(a => a.of('led').some(p => p.r === 2)) }, { text: 'Change the resistor to 1 kΩ, then 10 kΩ. Compare the brightness.', check: once(a => a.of('resistor').some(p => p.p.ohms >= 10000)) }]);

C('multimeter', 'Using the multimeter', '<p>The meter\'s red probe goes on the + side. Click the dial on the meter (or use the panel) to switch between volts, milliamps and ohms.</p>',
  () => layout(c => { c.part('battery', '24,23', { volts: 9 }).wire('24,23', '+b4', 'red').wire('26,23', '-b4', 'black').part('resistor', 'b6', { ohms: 1000 }).wire('+b6', 'a6', 'red').part('led', 'c10', { color: 'red' }).wire('a11', '-t11', 'black').wire('-t28', '-b28', 'black')
    .part('meter', '24,9', { mode: 'V' }).wire('24,9', 'd10', 'black').wire('27,9', 'd6', 'red'); }), '',
  [{ text: 'Read the voltage across the resistor.', check: once(a => { const m = meter(a); return m && m.p.mode === 'V' && Math.abs(a.st(m).v) > 1; }) }, { text: 'Move the probes to read the voltage across the LED.', check: once(a => { const m = meter(a); return m && m.p.mode === 'V' && Math.abs(a.st(m).v) > 1.5 && Math.abs(a.st(m).v) < 2.3; }) }, { text: 'Measure the current: set mA and put the meter in series (in the loop).', check: once(a => { const m = meter(a); return m && m.p.mode === 'A' && Math.abs(a.st(m).i || 0) > 0.002 && Math.abs(a.st(m).i) < 0.1; }) }, { text: 'Measure the resistor in ohms. Disconnect the battery first.', check: once(a => { const m = meter(a); return m && m.p.mode === 'R' && /^\d/.test(a.st(m).reading || '') && !/^0$/.test(a.st(m).reading); }) }]);

C('ohm-lab', "Ohm's law: predict, then measure", '<p>The meter is in series, set to mA. Before each change, predict the current with <b>I = V / R</b> (remember the LED uses about 2 V), then check.</p>',
  () => layout(c => { c.part('battery', '24,23', { volts: 9 }).wire('24,23', '+b4', 'red').wire('26,23', '-b4', 'black').part('meter', '24,9', { mode: 'A' }).wire('27,9', '+t6', 'red').wire('24,9', 'a6', 'red').wire('+b27', '+t27', 'red').wire('-b28', '-t28', 'black').wire('+t3', '+b3', 'red')
    .part('resistor', 'c6', { ohms: 470 }).part('led', 'd10', { color: 'red' }).wire('a11', '-t11', 'black'); }), '',
  [{ text: 'Set the resistor to 1 kΩ and read the current.', check: once(a => a.of('resistor').some(p => p.p.ohms === 1000) && Math.abs(a.st(meter(a)).i || 0) > 0.001) }, { text: 'Try 220 Ω. Is it under the LED\'s 20 mA limit?', check: once(a => a.of('resistor').some(p => p.p.ohms === 220)) }, { text: 'Change the battery to 4.5 V. What happens to the current?', check: once(a => a.of('battery').some(p => p.p.volts === 4.5)) }]);

C('series', 'Series circuits', '<p>One path: the same current flows through every part. Point at the holes on each side of a part to compare voltages, or use the meter.</p>',
  () => layout(c => { c.part('battery', '24,23', { volts: 9 }).wire('24,23', '+b4', 'red').wire('26,23', '-b4', 'black').part('resistor', 'b6', { ohms: 220 }).wire('+b6', 'a6', 'red').part('led', 'c10', { color: 'red' }).part('led', 'c12', { color: 'green' }).wire('d11', 'd12', 'blue').wire('a13', '-t13', 'black').wire('-t28', '-b28', 'black')
    .part('meter', '24,9', { mode: 'V' }).wire('24,9', 'e11', 'black').wire('27,9', 'e10', 'red'); }), '',
  [{ text: 'Measure the voltage across each LED and the resistor. Do they add up to 9 V?', check: once(a => meter(a) && Math.abs(a.st(meter(a)).v) > 0.5) }, { text: 'Add a third LED in series. What happens to the brightness?', check: once(a => a.of('led').length >= 3 && litCount(a) >= 3) }, { text: 'Delete one wire in the loop. Do all the LEDs go out?', check: once(a => a.of('led').length >= 2 && litCount(a) === 0) }]);

C('parallel', 'Parallel circuits', '<p>Each branch has its own path from + to −, so each gets the full battery voltage.</p>',
  () => layout(c => { c.part('battery', '24,23', { volts: 9 }).wire('24,23', '+b4', 'red').wire('26,23', '-b4', 'black').wire('+b27', '+t27', 'red').wire('-b28', '-t28', 'black')
    .part('resistor', 'c6', { ohms: 470 }).wire('+t6', 'a6', 'red').part('led', 'b10', { color: 'red' }).wire('a11', '-t11', 'black')
    .part('resistor', 'h6', { ohms: 470 }).wire('+b6', 'j6', 'red').part('led', 'i10', { color: 'blue' }).wire('j11', '-b11', 'black'); }), '',
  [{ text: 'Both LEDs are lit. Remove one LED: does the other stay on?', check: once(a => a.of('led').length === 1 && litCount(a) === 1) }, { text: 'Add a third branch with its own resistor and LED.', check: once(a => litCount(a) >= 3) }, { text: 'Select the battery: how did the total current change with more branches?', check: once(a => litCount(a) >= 3 && a.of('battery').length) }]);

C('schematic', 'From schematic to breadboard', '<p>The <b>Schematic</b> tab shows the circuit as a map. Build the same circuit on the <b>Breadboard</b> tab, then check that both behave the same.</p>',
  () => { const d = layout(c => { c.part('battery', '24,23', { volts: 9 }); });
    const s = layout(c => { c.on('sch').part('battery', '10,8', { volts: 9 }, 1).part('switch', '14,8', { pos: 1 }).part('resistor', '22,7', { ohms: 330 }).part('led', '30,7', { color: 'yellow' })
      .wire('10,8', '14,8').wire('18,7', '22,7').wire('26,7', '30,7').wire('34,7', '34,15').wire('34,15', '10,15').wire('10,15', '10,12'); }, 'sch');
    d.sch = s.sch; d.view = 'sch'; return d; }, '',
  [{ text: 'In the Schematic tab, flip the switch to light the LED.', check: once(a => a.mode === 'sch' && litCount(a) > 0) }, { text: 'Build it on the Breadboard tab and light the LED there.', check: once(a => a.mode === 'bb' && litCount(a) > 0 && a.of('switch').length > 0) }]);

C('blink', 'Blink', '<p>Pin 13 → 220 Ω resistor → LED long leg; short leg → GND. Press <b>Run sketch</b>.</p>',
  () => layout(c => { c.board().led(13, 6); }), K.blink,
  [{ text: 'Run the sketch and watch the LED (and the board\'s "L" light) blink.', check: once(a => a.running() && litCount(a) > 0) }, { text: 'Make it blink twice as fast.', check: once(a => /delay\(\s*500\s*\)/.test(a.code) && a.running()) }, { text: 'Move the orange wire to pin 12 and change the code to match.', check: once(a => a.running() && litCount(a) > 0 && /\b12\b/.test(a.code)) }]);

C('three-leds', 'Three LEDs on pins 9, 10 and 11', '<p>Each LED has its own resistor. Run the pattern, then change it.</p>',
  () => layout(c => { c.board().led(9, 4, 'red').led(10, 8, 'yellow').led(11, 12, 'green'); }), K.three,
  [{ text: 'Run it: the LEDs light one after another.', check: once(a => a.running() && litCount(a) >= 3) }, { text: 'Add a fourth LED on pin 12 and include it in the pattern.', check: once(a => a.running() && litCount(a) >= 4) }]);

C('badge', 'Project 1 sketchpad: light-up badge', '<p>Plan your badge here before you build it: at least 3 LEDs and a 4-step pattern.</p>',
  () => layout(c => { c.board().led(9, 4, 'red').led(10, 8, 'yellow').led(11, 12, 'green'); }), K.badge, []);

C('fix-circuit', 'Fix the circuit', '<p>This LED should blink on pin 13, but the circuit has <b>two</b> wiring mistakes. Find and fix them.</p>',
  () => layout(c => { c.part('board', BOARD_AT, {}, 0, 'board').wire('@5V', '+b2', 'red').wire('@D13', 'a6', 'orange').part('resistor', 'e6', { ohms: 220 }, 1).part('led', 'i7', { color: 'red' }, 2).wire('j6', '-b6', 'black'); }), K.blink,
  [{ text: 'Make the LED blink.', check: once(a => a.running() && litCount(a) > 0) }]);

C('variables', 'Variables and timing', '<p>Change <code>waitTime</code> once and the whole blink speed changes.</p>',
  () => layout(c => { c.board().led(9, 6); }), K.vars,
  [{ text: 'Try waitTime = 100.', check: once(a => /waitTime\s*=\s*100\b/.test(a.code) && a.running()) }, { text: 'Try 2000.', check: once(a => /waitTime\s*=\s*2000\b/.test(a.code) && a.running()) }, { text: 'Add a second variable onTime so on and off can be different lengths.', check: once(a => /onTime/.test(a.code) && a.running()) }]);

C('sweep', 'for loops: sweep across 5 LEDs', '<p>LEDs on pins 8 to 12. One <code>for</code> loop sweeps across them.</p>',
  () => layout(c => { c.board().led(8, 3, 'red').led(9, 7, 'yellow').led(10, 11, 'green').led(11, 15, 'blue').led(12, 19, 'white'); }), K.sweep,
  [{ text: 'Run the sweep.', check: once(a => a.running()) }, { text: 'Add a second loop that sweeps back from 12 to 8.', check: once(a => /pin\s*--|pin\s*-=\s*1/.test(a.code) && a.running()) }]);

C('fade', 'Fading with analogWrite', '<p>Pin 9 is a PWM pin (marked ~). Watch the LED fade. Then move the wire to pin 8 and see what happens.</p>',
  () => layout(c => { c.board().led(9, 6); }), K.fade,
  [{ text: 'Run the fade.', check: once(a => a.running()) }, { text: 'Make it fade faster.', check: once(a => /delay\(\s*[0-4]\s*\)/.test(a.code) && a.running()) }, { text: 'Change the code to pin 8 (not PWM). Read the tip below the Serial Monitor.', check: once(a => /analogWrite\(\s*8/.test(a.code) && a.running()) }]);

C('rgb-led', 'RGB LED on pins 9, 10, 11', '<p>The longest leg is the shared GND. Each color has its own 220 Ω resistor.</p>',
  () => layout(c => { c.board().part('rgb', 'i8').wire('j9', '-b9', 'black')
    .wire('@D9', 'a4', 'red').part('resistor', 'e4', { ohms: 220 }, 1).wire('h4', 'h8', 'red')
    .wire('@D10', 'a10', 'green').part('resistor', 'e10', { ohms: 220 }, 1)
    .wire('@D11', 'a14', 'blue').part('resistor', 'e14', { ohms: 220 }, 1).wire('h14', 'h11', 'blue'); }), K.rgb,
  [{ text: 'Run it.', check: once(a => a.running()) }, { text: 'Make yellow (red + green).', check: once(a => { const m = /int r = (\d+), g = (\d+), b = (\d+)/.exec(a.code); return m && +m[1] > 150 && +m[2] > 150 && +m[3] < 60 && a.running(); }) }, { text: 'Make purple.', check: once(a => { const m = /int r = (\d+), g = (\d+), b = (\d+)/.exec(a.code); return m && +m[1] > 100 && +m[3] > 100 && +m[2] < 60 && a.running(); }) }]);

C('tone', 'Making sound with tone()', '<p>The buzzer is on pin 8. Turn your sound on (top right) and press Run.</p>',
  () => layout(c => { c.board().buzzer(8, 8); }), K.tone,
  [{ text: 'Play the notes.', check: once(a => a.running()) }, { text: 'Change the last note to 440 Hz (A).', check: once(a => /440/.test(a.code) && a.running()) }]);

C('melody', 'Arrays: notes and lights together', '<p>Two arrays: one of notes, one of LED pins. The same index <code>i</code> picks from both.</p>',
  () => layout(c => { c.board().buzzer(8, 24).led(9, 3, 'red').led(10, 7, 'yellow').led(11, 11, 'green').led(12, 15, 'blue').led(13, 19, 'white'); }), K.melody,
  [{ text: 'Run it.', check: once(a => a.running()) }, { text: 'Add a sixth note to the array (and change 5 to 6).', check: once(a => /notes\[\]\s*=\s*\{[^}]*,[^}]*,[^}]*,[^}]*,[^}]*,[^}]*\}/.test(a.code) && a.running()) }]);

C('traffic', 'Project 2 sketchpad: traffic light', '<p>Red on 12, yellow on 11, green on 10, walk buzzer on 8. Finish the timing.</p>',
  () => layout(c => { c.board().led(10, 4, 'green').led(11, 8, 'yellow').led(12, 12, 'red').buzzer(8, 20); }), K.traffic, []);

C('fix-code', 'Debug the sketch', '<p>The LED on pin 9 should blink every half second. The sketch has three bugs. Run it and read the error messages.</p>',
  () => layout(c => { c.board().led(9, 6); }), K.buggy,
  [{ text: 'Fix the bugs so the LED blinks.', check: once(a => a.running() && /pinMode\(\s*9/.test(a.code) && (a.code.match(/delay/g) || []).length >= 2) }]);

C('button', 'Buttons and digitalRead', '<p>The button connects pin 2 to GND. <code>INPUT_PULLUP</code> makes the pin read HIGH until you press. Click and hold the red button.</p>',
  () => layout(c => { c.board().button(2, 4).led(13, 12); }), K.button,
  [{ text: 'Run it and hold the button: the LED lights.', check: once(a => a.running() && litCount(a) > 0 && a.of('button').some(p => p.pressed)) }, { text: 'Change INPUT_PULLUP to INPUT and run again. Without the pull-up, the pin "floats" and reads random values.', check: once(a => /pinMode\(\s*2\s*,\s*INPUT\s*\)/.test(a.code) && a.running()) }]);

C('two-buttons', 'if / else: two buttons', '<p>Button A is on pin 2, button B on pin 3. Green LED on 10, red on 11, buzzer on 8.</p>',
  () => layout(c => { c.board().button(2, 3).button(3, 8).led(10, 14, 'green').led(11, 18, 'red').buzzer(8, 23); }), K.ifelse,
  [{ text: 'Button B should light the red LED. Add an else if.', check: once(a => a.running() && a.of('button')[1] && a.of('button')[1].pressed && a.lit().some(p => p.p.color === 'red')) }, { text: 'Both buttons together should beep.', check: once(a => a.running() && /tone\s*\(\s*8/.test(a.code)) }]);

C('toggle', 'Toggles and bouncing', '<p>Press once for on, again for off. Real buttons <b>bounce</b>, and so does this one: watch the Serial Monitor print extra ON/OFF lines on some presses.</p>',
  () => layout(c => { c.board().button(2, 4).led(13, 12); }), K.toggle,
  [{ text: 'Press the button several times. Does it ever skip?', check: once(a => (a.serial.match(/O/g) || []).length >= 4) }, { text: 'Fix the bouncing with delay(50).', check: once(a => /^\s*delay\(\s*50\s*\)/m.test(a.code) && a.running()) }]);

C('serial', 'The Serial Monitor', '<p>The Serial Monitor shows what your sketch is thinking. This one prints the time since it started, in milliseconds.</p>',
  () => layout(c => { c.board(); }), K.serial,
  [{ text: 'Run it and watch the numbers.', check: once(a => a.serial.length > 10) }, { text: 'Print the time in seconds instead (divide by 1000).', check: once(a => /1000/.test(a.code) && a.running()) }, { text: 'Print a label first with Serial.print("Time: ").', check: once(a => /Serial\.print\(\s*"/.test(a.code) && a.running()) }]);

C('pot', 'Potentiometers and analogRead', '<p>Outer legs to 5V and GND, middle leg to A0. Drag the knob up and down (or use the slider in the panel).</p>',
  () => layout(c => { c.board().pot(0, 5); }), K.pot,
  [{ text: 'Run it and turn the knob all the way down (0).', check: once(a => a.running() && /(^|\n)[0-5]\n/.test(a.serial)) }, { text: 'Turn it all the way up (1023).', check: once(a => a.running() && /102[0-3]\n/.test(a.serial)) }]);

C('dimmer', 'map() and knob control', '<p>The knob sets the LED brightness through <code>map()</code>.</p>',
  () => layout(c => { c.board().pot(0, 4).led(9, 14); }), K.dimmer,
  [{ text: 'Run it and dim the LED with the knob.', check: once(a => a.running()) }, { text: 'Reverse it: knob up should make the LED dimmer.', check: once(a => /map\([^)]*255\s*,\s*0\s*\)/.test(a.code) && a.running()) }]);

C('ldr', 'Light sensors', '<p>5V → photoresistor → A0 → 10 kΩ → GND. Change the light level on the sensor and watch the reading.</p>',
  () => layout(c => { c.board().ldr(0, 5); }), K.ldr,
  [{ text: 'Record a dark reading.', check: once(a => a.running() && a.of('ldr')[0].p.light < 0.2) }, { text: 'Record a bright reading.', check: once(a => a.running() && a.of('ldr')[0].p.light > 0.8) }]);

C('nightlight', 'Thresholds: an automatic night-light', '<p>Choose a threshold between your dark and bright readings.</p>',
  () => layout(c => { c.board().ldr(0, 3).led(9, 12, 'yellow'); }), K.night,
  [{ text: 'Make the LED turn on when it is dark.', check: once(a => a.running() && litCount(a) > 0) }, { text: 'Stretch: add a second threshold so it doesn\'t flicker (hysteresis).', check: once(a => (a.code.match(/threshold|on\w*Level|off\w*Level|\b\d{3}\b/g) || []).length >= 4 && a.running()) }]);

C('tmp36', 'Temperature sensor', '<p>Flat side facing you: left = 5V, middle = A0, right = GND. Change the room temperature on the sensor.</p>',
  () => layout(c => { c.board().tmp(0, 6); }), K.temp,
  [{ text: 'Run it.', check: once(a => a.running() && /Temp/.test(a.serial)) }, { text: 'Warm the sensor to 35 °C.', check: once(a => a.running() && a.of('tmp36')[0].p.temp >= 35) }, { text: 'Also print Fahrenheit: F = C × 9 / 5 + 32.', check: once(a => /32/.test(a.code) && a.running()) }]);

C('plotter', 'Graphing sensor data', '<p>Press <b>Plotter</b> to graph the numbers. Change the temperature while it runs.</p>',
  () => layout(c => { c.board().tmp(0, 6); }), K.plot,
  [{ text: 'Open the plotter and make a bump in the graph.', check: once(a => a.running() && a.serial.split('\n').length > 20) }], { plot: true });

C('debug-hunt', 'Debugging toolkit', '<p>The night-light doesn\'t work. There are bugs in the <b>wiring</b> and in the <b>code</b>. Use Serial.println to see what the code sees.</p>',
  () => layout(c => { c.board().ldr(0, 3).part('resistor', 'e12', { ohms: 220 }, 1).part('led', 'i12', { color: 'yellow' }).wire('j13', '-b13', 'black').wire('@D10', 'a12', 'orange'); }), K.debug,
  [{ text: 'Make the LED turn on in the dark and off in the light.', check: once(a => a.running() && a.of('ldr')[0].p.light < 0.3 && litCount(a) > 0) }]);

C('reaction', 'Project 3 sketchpad: reaction game', '<p>LED on 13, button on 2, buzzer on 8. Press as soon as the LED lights.</p>',
  () => layout(c => { c.board().button(2, 4).led(13, 12).buzzer(8, 18); }), K.reaction, []);

C('servo', 'Servo motors', '<p>Brown = GND, red = 5V, orange = signal on pin 9.</p>',
  () => layout(c => { c.board().servo(9); }), K.servo,
  [{ text: 'Run it.', check: once(a => a.running()) }, { text: 'Add a stop at 45 degrees.', check: once(a => /write\(\s*45\s*\)/.test(a.code) && a.running()) }]);

C('servo-pot', 'Controlling a servo with a sensor', '<p>The knob angle becomes the servo angle.</p>',
  () => layout(c => { c.board().servo(9).pot(0, 5); }), K.servoPot,
  [{ text: 'Run it and steer the servo with the knob.', check: once(a => a.running()) }, { text: 'Swap in the light sensor: a sunflower that turns toward light.', check: once(a => a.of('ldr').length > 0 && a.running()) }]);

C('millis', 'Smooth motion with millis()', '<p>The servo sweeps smoothly <i>and</i> the button still works, because there is no delay().</p>',
  () => layout(c => { c.board().servo(9).button(2, 4).led(13, 12); }), K.millis,
  [{ text: 'Run it and press the button while the servo moves.', check: once(a => a.running() && a.of('button')[0].pressed && litCount(a) > 0) }, { text: 'Make the sweep twice as fast.', check: once(a => /> *[1-8]\)/.test(a.code) && a.running()) }]);

C('motor', 'DC motors', '<p>A motor straight on a battery pack, no Arduino. Flip the switch, then reverse the motor wires.</p>',
  () => layout(c => { c.part('battery', '24,23', { volts: 4.5 }).wire('24,23', '+b4', 'red').wire('26,23', '-b4', 'black').part('switch', 'e8', { pos: 1 }).wire('+b9', 'j9', 'red').wire('f9', 'e9', 'red')
    .part('motor', '24,8').wire('24,8', 'b8', 'red').wire('26,8', '-t20', 'black').wire('-t28', '-b28', 'black'); }), '',
  [{ text: 'Flip the switch to spin the motor.', check: once(a => a.of('motor').some(p => Math.abs(a.st(p).i || 0) > 0.05)) }, { text: 'Reverse the motor wires: it spins the other way.', check: once(a => a.of('motor').some(p => (a.st(p).i || 0) < -0.05)) }, { text: 'Try 6 V. Select the motor to see the current.', check: once(a => a.of('battery').some(p => p.p.volts === 6)) }]);

const motorDriver = (c, diode) => { c.board().part('battery', '24,23', { volts: 6 }).wire('24,23', '+b5', 'red').wire('26,23', '-b30', 'black').part('tip120', 'e14').wire('@D9', 'a10', 'orange').part('resistor', 'c10', { ohms: 1000 }).wire('a16', '-t16', 'black')
  .part('motor', '24,8').wire('24,8', '+b6', 'red').wire('26,8', 'a15', 'blue'); if (diode) c.part('diode', 'i15', {}, 0).wire('j19', '+b19', 'red').wire('f15', 'e15', 'blue'); return c; };
C('transistor', 'Transistors as switches', '<p>Pin 9 → 1 kΩ → <b>B</b>ase of the TIP120. The motor runs from its own battery through <b>C</b>ollector to <b>E</b>mitter. Grounds are shared.</p>',
  () => layout(c => motorDriver(c, true)), K.transistor,
  [{ text: 'Run it: the motor turns on and off.', check: once(a => a.running() && a.of('motor').some(p => Math.abs(a.st(p).i || 0) > 0.05)) }, { text: 'Select the transistor: compare the tiny base current with the big collector current.', check: once(a => a.of('tip120').length > 0 && a.running()) }, { text: 'Remove the shared GND wire (the black wire from the battery −). Does it still work?', check: once(a => a.running() && a.of('motor').every(p => Math.abs(a.st(p).i || 0) < 0.01)) }]);

C('flyback', 'Diodes and safe motor power', '<p>This driver has <b>no flyback diode</b>. Run it and watch for spike warnings when the motor turns off. Then add the diode across the motor, stripe toward +.</p>',
  () => layout(c => motorDriver(c, false)), K.transistor,
  [{ text: 'Run it and see the spike warning.', check: once(a => a.running() && a.warn('spike')) }, { text: 'Add a diode across the motor so the warning stops.', check: once(a => a.running() && a.of('diode').length > 0 && a.of('motor').some(p => Math.abs(a.st(p).i || 0) > 0.05)) }]);

C('motor-pwm', 'Motor speed with PWM', '<p>analogWrite on pin 9 controls the motor speed. Find the lowest value where it still spins.</p>',
  () => layout(c => { motorDriver(c, true).pot(0, 22); }), K.motorPwm,
  [{ text: 'Run it and control the speed with the knob.', check: once(a => a.running()) }]);

C('functions', 'Writing your own functions', '<p><code>blinkTimes(pin, n)</code> packages a blink loop under one name.</p>',
  () => layout(c => { c.board().led(9, 5, 'red').led(10, 10, 'green'); }), K.functions,
  [{ text: 'Run it.', check: once(a => a.running()) }, { text: 'Also blink the green LED on pin 10 five times.', check: once(a => /blinkTimes\(\s*10\s*,\s*5\s*\)/.test(a.code) && a.running()) }]);

C('returns', 'Functions that return values', '<p><code>readTempC()</code> hands back a number you can use anywhere.</p>',
  () => layout(c => { c.board().tmp(0, 6); }), K.returns,
  [{ text: 'Run it.', check: once(a => a.running() && /F/.test(a.serial)) }, { text: 'Write a function isHot() that returns true above 30 °C.', check: once(a => /isHot/.test(a.code) && a.running()) }]);

C('sonar', 'Ultrasonic distance sensor', '<p>Trig on pin 7, Echo on pin 6. Set the distance to the object on the sensor.</p>',
  () => layout(c => { c.board().sonar(7, 6); }), K.sonar,
  [{ text: 'Run it.', check: once(a => a.running() && /cm/.test(a.serial)) }, { text: 'Move the object to 10 cm.', check: once(a => a.running() && a.of('ultrasonic')[0].p.cm <= 10) }]);

C('lcd', 'Hello, screen', '<p>The I2C screen needs 4 wires: GND, VCC (5V), SDA → A4, SCL → A5.</p>',
  () => layout(c => { c.board().lcd(); }), K.lcd,
  [{ text: 'Run it.', check: once(a => a.running()) }, { text: 'Show your name (or initials) on line 1.', check: once(a => !/print\("Hello!"\)/.test(a.code) && a.running()) }]);

C('lcd-temp', 'Showing sensor data on screen', '<p>A mini dashboard: label, number, units. Print spaces after numbers so old digits get erased.</p>',
  () => layout(c => { c.board().lcd().tmp(0, 8); }), K.lcdTemp,
  [{ text: 'Run it.', check: once(a => a.running()) }, { text: 'Add a second line with Fahrenheit.', check: once(a => /setCursor\(\s*0\s*,\s*1\s*\)/.test(a.code) && a.running()) }]);

C('logger', 'Logging data over time', '<p>CSV lines paste straight into Google Sheets. Change the temperature while it logs, then copy the Serial Monitor.</p>',
  () => layout(c => { c.board().tmp(0, 6); }), K.logger,
  [{ text: 'Log at least 10 lines.', check: once(a => a.serial.split('\n').length > 11) }]);

C('parking', 'Project 5 sketchpad: parking sensor', '<p>Distance on the screen, beeps faster as the object gets closer.</p>',
  () => layout(c => { c.board().lcd().sonar(7, 6).buzzer(8, 6); }), K.parking, []);

C('sandbox', 'Circuit Lab', '<p>An open workbench: a board, a breadboard and every part. Plan your build, test your code, then build the real thing.</p>',
  () => layout(c => { c.board(); }), K.sandbox, []);
C('sandbox-sch', 'Circuit Lab: schematic', '<p>Draw your project as a schematic first, then build it on the breadboard tab.</p>',
  () => { const d = layout(c => { c.board(); }); const s = layout(c => { c.on('sch').part('board', '6,6', {}, 0, 'board'); }, 'sch'); d.sch = s.sch; d.view = 'sch'; return d; }, K.sandbox, []);

/* ------------------------------------------------------------ widgets */
const WIDGETS = {};
const svgEl = (tag, attrs) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
function sliderRow(label, min, max, step, val, fmt, on) { const out = el('b', {}, fmt(val)); const inp = el('input', { type: 'range', min, max, step, value: val, style: 'width:100%', oninput: ev => { const v = Number(ev.target.value); out.textContent = fmt(v); on(v); } }); return el('label', { style: 'display:block;margin:8px 0;font-weight:700;font-size:.9rem' }, label, ': ', out, inp); }
function panel(title, intro, ...kids) { return el('div', { class: 'cl' }, el('div', { class: 'cl-top' }, el('span', { class: 'cl-title' }, title)), intro ? el('div', { class: 'cl-intro', html: intro }) : null, el('div', { style: 'padding:12px' }, ...kids)); }

WIDGETS.ohm = { title: "Ohm's law explorer", intro: '<p>Voltage pushes, resistance resists, current is what flows. <b>I = V / R</b>.</p>', mount(host) {
  let V = 9, R = 470; const rows = [];
  const big = el('div', { style: 'font:800 1.6rem Archivo,Arial;margin:6px 0' });
  const cv = el('canvas', { width: 640, height: 150, style: 'width:100%;max-width:640px;background:#15231B;border-radius:4px;display:block' });
  const gr = el('canvas', { width: 300, height: 200, style: 'width:100%;max-width:300px;background:#fff;border:1.5px solid #9FB58A' });
  const tb = el('tbody');
  const draw = () => { const I = V / R; big.textContent = `I = ${V.toFixed(1)} V / ${R} Ω = ${(I * 1000).toFixed(1)} mA`; };
  let ph = 0, raf;
  const anim = () => { if (!host.isConnected) return; raf = requestAnimationFrame(anim); const c = cv.getContext('2d'), w = cv.width, h = cv.height, I = V / R; c.fillStyle = '#15231B'; c.fillRect(0, 0, w, h);
    const pipeH = Math.max(6, Math.min(60, 4000 / R)); c.fillStyle = '#35503f'; c.fillRect(40, h / 2 - 30, w - 80, 60); c.fillStyle = '#5d7d68'; c.fillRect(w / 2 - 80, h / 2 - 30, 160, 30 - pipeH / 2); c.fillRect(w / 2 - 80, h / 2 + pipeH / 2, 160, 30 - pipeH / 2);
    ph += I * 60; c.fillStyle = '#ffca28'; for (let x = 0; x < w - 80; x += 22) { const xx = 40 + ((x + ph) % (w - 80)); const inNarrow = xx > w / 2 - 80 && xx < w / 2 + 80; const ys = inNarrow ? [h / 2] : [h / 2 - 15, h / 2, h / 2 + 15]; for (const y of ys) { c.beginPath(); c.arc(xx, y, 3, 0, 7); c.fill(); } }
    c.fillStyle = '#d9f2c4'; c.font = '13px sans-serif'; c.fillText('push: ' + V.toFixed(1) + ' V', 44, 16); c.fillText('narrow part = resistor (' + R + ' Ω)', w / 2 - 80, h - 8); c.fillText('flow: ' + (I * 1000).toFixed(1) + ' mA', w - 150, 16);
    const g = gr.getContext('2d'), gw = gr.width, gh = gr.height; g.clearRect(0, 0, gw, gh); g.strokeStyle = '#999'; g.beginPath(); g.moveTo(30, 10); g.lineTo(30, gh - 25); g.lineTo(gw - 10, gh - 25); g.stroke();
    g.fillStyle = '#333'; g.font = '11px sans-serif'; g.fillText('V (0 to 12)', gw - 70, gh - 8); g.save(); g.translate(12, 120); g.rotate(-Math.PI / 2); g.fillText('I (mA, 0 to 100)', 0, 0); g.restore();
    const px = v => 30 + v / 12 * (gw - 40), py = i => gh - 25 - i * 1000 / 100 * (gh - 35);
    g.strokeStyle = '#0E4D36'; g.lineWidth = 2; g.beginPath(); g.moveTo(px(0), py(0)); g.lineTo(px(12), py(12 / R)); g.stroke(); g.fillStyle = '#A9581A'; g.beginPath(); g.arc(px(V), py(I), 5, 0, 7); g.fill();
    for (const r of rows) { g.fillStyle = '#1B56B0'; g.beginPath(); g.arc(px(r[0]), py(r[2] / 1000), 3, 0, 7); g.fill(); } };
  const add = () => { const I = V / R * 1000; rows.push([V, R, I]); tb.append(el('tr', {}, el('td', {}, V.toFixed(1)), el('td', {}, String(R)), el('td', {}, I.toFixed(1)))); };
  host.replaceChildren(panel(this.title, this.intro,
    sliderRow('Voltage', 0, 12, 0.5, V, v => v.toFixed(1) + ' V', v => { V = v; draw(); }),
    sliderRow('Resistance', 10, 1000, 10, R, v => v + ' Ω', v => { R = v; draw(); }), big, cv,
    el('div', { style: 'display:flex;flex-wrap:wrap;gap:16px;margin-top:10px;align-items:flex-start' }, gr, el('div', {}, el('button', { onclick: add }, 'Record this point'), el('table', { class: 'dt', style: 'margin-top:6px;min-width:220px' }, el('thead', {}, el('tr', {}, el('th', {}, 'V'), el('th', {}, 'R (Ω)'), el('th', {}, 'I (mA)'))), tb)))));
  draw(); anim(); return () => cancelAnimationFrame(raf);
} };

WIDGETS.pwm = { title: 'PWM: fake analog', intro: '<p>The pin flips between 0 V and 5 V about 490 times a second. <code>analogWrite(9, value)</code> sets how much of each cycle it stays on. Your eye averages it.</p>', mount(host) {
  let val = 64; const cv = el('canvas', { width: 640, height: 160, style: 'width:100%;max-width:640px;background:#15231B;border-radius:4px;display:block' });
  const led = el('div', { style: 'width:70px;height:70px;border-radius:50%;border:3px solid #600;margin:8px' });
  const code = el('code', {}); const info = el('div', { style: 'font-weight:700' });
  const draw = () => { const d = val / 255, c = cv.getContext('2d'), w = cv.width, h = cv.height; c.fillStyle = '#15231B'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#7cfc00'; c.lineWidth = 2; c.beginPath(); const per = (w - 60) / 5, hi = 25, lo = h - 25; let x = 40; c.moveTo(x, lo);
    for (let k = 0; k < 5; k++) { const on = per * d; c.lineTo(x, d > 0 ? hi : lo); c.lineTo(x + on, d > 0 ? hi : lo); c.lineTo(x + on, lo); c.lineTo(x + per, lo); x += per; } c.stroke();
    c.strokeStyle = '#ffca28'; c.setLineDash([6, 4]); c.beginPath(); const ya = lo - (lo - hi) * d; c.moveTo(40, ya); c.lineTo(w - 20, ya); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#d9f2c4'; c.font = '12px sans-serif'; c.fillText('5V', 8, hi + 4); c.fillText('0V', 8, lo + 4); c.fillStyle = '#ffca28'; c.fillText('average ' + (5 * d).toFixed(2) + ' V', w - 140, ya - 6);
    led.style.background = `rgba(230,36,27,${0.12 + 0.88 * Math.pow(d, 0.6)})`; led.style.boxShadow = `0 0 ${30 * d}px rgba(255,60,40,${d})`;
    code.textContent = `analogWrite(9, ${val});`; info.textContent = `On ${Math.round(d * 100)}% of the time (duty cycle)`; };
  host.replaceChildren(panel(this.title, this.intro, sliderRow('value', 0, 255, 1, val, v => String(v), v => { val = v; draw(); }), el('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap' }, led, el('div', {}, code, info)), cv,
    el('p', { style: 'font-size:.88rem;margin-top:8px' }, 'Only pins marked ~ (3, 5, 6, 9, 10, 11) can do this. On other pins, analogWrite is just on (128 or more) or off.')));
  draw(); return () => { };
} };

WIDGETS.rgb = { title: 'Color mixing', intro: '<p>Mix red, green and blue light. Try to match the target color, then copy the numbers into your sketch.</p>', mount(host) {
  const c = [255, 120, 0]; let target = [0, 0, 0]; const sw = el('div', { style: 'width:120px;height:120px;border-radius:50%;border:2px solid #333' }); const tg = el('div', { style: 'width:120px;height:120px;border-radius:50%;border:2px dashed #333' });
  const code = el('pre', { style: 'margin:8px 0' }); const score = el('div', { style: 'font-weight:700' });
  const newT = () => { target = [0, 0, 0].map(() => [0, 64, 128, 192, 255][Math.floor(Math.random() * 5)]); draw(); };
  const draw = () => { sw.style.background = `rgb(${c.join(',')})`; tg.style.background = `rgb(${target.join(',')})`; code.textContent = `analogWrite(9,  ${c[0]});  // red\nanalogWrite(10, ${c[1]});  // green\nanalogWrite(11, ${c[2]});  // blue`;
    const dist = Math.hypot(c[0] - target[0], c[1] - target[1], c[2] - target[2]); score.textContent = dist < 40 ? 'Match! ✓' : 'Distance from target: ' + Math.round(dist); };
  host.replaceChildren(panel(this.title, this.intro, el('div', { style: 'display:flex;gap:20px;align-items:center;flex-wrap:wrap' }, el('div', { style: 'text-align:center' }, sw, 'yours'), el('div', { style: 'text-align:center' }, tg, 'target')),
    ...['Red (pin 9)', 'Green (pin 10)', 'Blue (pin 11)'].map((l, i) => sliderRow(l, 0, 255, 1, c[i], v => String(v), v => { c[i] = v; draw(); })), score, code, el('button', { onclick: newT }, 'New target')));
  newT(); return () => { };
} };

WIDGETS.mechanisms = { title: 'Mechanisms: lever and cam', intro: '<p>A servo or motor makes one kind of motion. Mechanisms change it into another. Change the settings and watch the output.</p>', mount(host) {
  let kind = 'lever', attach = 3, offset = 30, raf, t = 0;
  const cv = el('canvas', { width: 640, height: 300, style: 'width:100%;max-width:640px;background:#fbfcf7;border:1.5px solid #9FB58A;display:block' });
  const out = el('div', { style: 'font-weight:700;margin-top:6px' }); const ctl = el('div');
  const setKind = k => { kind = k; ctl.replaceChildren(k === 'lever' ? sliderRow('Where the servo link attaches (from the pivot)', 1, 8, 0.5, attach, v => v + ' cm', v => attach = v) : sliderRow('Cam offset (how far off-center the axle is)', 0, 50, 1, offset, v => v + ' px', v => offset = v)); bL.classList.toggle('on', k === 'lever'); bC.classList.toggle('on', k === 'cam'); };
  const bL = el('button', { onclick: () => setKind('lever') }, 'Lever'), bC = el('button', { onclick: () => setKind('cam') }, 'Cam');
  const trace = [];
  const anim = () => { if (!host.isConnected) return; raf = requestAnimationFrame(anim); t += 0.03; const c = cv.getContext('2d'), w = cv.width, h = cv.height; c.clearRect(0, 0, w, h); c.lineCap = 'round';
    if (kind === 'lever') {
      const sa = Math.sin(t) * 0.6, sx = 150, sy = 210, hr = 40; const hx = sx + Math.cos(-Math.PI / 2 + sa) * hr, hy = sy + Math.sin(-Math.PI / 2 + sa) * hr;
      const px = 330, py = 120, L = 260, ax = attach * 25; // lever pivot at px,py; link attaches ax px from pivot
      const ang = Math.atan2(hx - (px - 0), 1) * 0; const la = (hx - sx) / ax * 0.9; const ex = px + Math.cos(la) * L, ey = py - Math.sin(la) * L * 0.6; const aX = px + Math.cos(la) * ax, aY = py - Math.sin(la) * ax * 0.6;
      c.fillStyle = '#1e63c6'; c.fillRect(sx - 40, sy - 20, 80, 60); c.strokeStyle = '#fff'; c.lineWidth = 8; c.beginPath(); c.moveTo(sx, sy); c.lineTo(hx, hy); c.stroke();
      c.strokeStyle = '#8a6100'; c.lineWidth = 4; c.beginPath(); c.moveTo(hx, hy); c.lineTo(aX, aY); c.stroke();
      c.strokeStyle = '#A9581A'; c.lineWidth = 10; c.beginPath(); c.moveTo(px - 20, py + 12 * Math.sin(la)); c.lineTo(ex, ey); c.stroke(); c.fillStyle = '#333'; c.beginPath(); c.arc(px, py, 7, 0, 7); c.fill();
      trace.push([ex, ey]); if (trace.length > 80) trace.shift(); c.strokeStyle = '#2e7d3288'; c.lineWidth = 2; c.beginPath(); trace.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
      const travel = Math.abs((hr * 0.6 * 2) / ax * 0.9 * L * 0.6); out.textContent = 'Tip moves about ' + Math.round(travel / 10) + ' cm. Attach closer to the pivot for a bigger swing (less force); farther for a smaller swing (more force).';
    } else {
      const cx = 200, cy = 200, R = 60, a = t * 2; const ox = Math.cos(a) * offset, oy = Math.sin(a) * offset;
      c.fillStyle = '#ffca28'; c.strokeStyle = '#8a6100'; c.lineWidth = 2; c.beginPath(); c.arc(cx + ox, cy + oy, R, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#333'; c.beginPath(); c.arc(cx, cy, 6, 0, 7); c.fill();
      const top = cy + oy - R; c.fillStyle = '#A9581A'; c.fillRect(cx - 8, top - 110, 16, 110); c.fillRect(cx - 40, top - 125, 80, 15); c.strokeStyle = '#999'; c.strokeRect(cx - 14, 20, 28, 170);
      trace.push(top); if (trace.length > 200) trace.shift(); c.strokeStyle = '#2e7d32'; c.lineWidth = 2; c.beginPath(); trace.forEach((y, i) => { const x = 330 + i * 1.5; i ? c.lineTo(x, y - 40) : c.moveTo(x, y - 40); }); c.stroke(); c.fillStyle = '#333'; c.font = '12px sans-serif'; c.fillText('follower height over time', 330, 290);
      out.textContent = 'Follower rises and falls ' + (offset * 2) + ' px each turn. More offset = bigger motion. Offset 0 = no motion.';
    } };
  host.replaceChildren(panel(this.title, this.intro, el('div', { class: 'cl-seg', style: 'margin-bottom:8px' }, bL, bC), ctl, cv, out));
  setKind('lever'); anim(); return () => cancelAnimationFrame(raf);
} };

WIDGETS.accuracy = { title: 'How accurate is the sensor?', intro: '<p>Place the object at a known distance, take several readings, and compare the average with the truth. Real sensors are noisy and sometimes biased.</p>', mount(host) {
  let truth = 30; const bias = 0.4 + Math.random() * 1.2; const rows = []; const tb = el('tbody'); const stats = el('div', { style: 'font-weight:700;margin:8px 0' });
  const read = () => { const r = truth * 1.01 + bias + (Math.random() - 0.5) * (1 + truth * 0.02) * 2; rows.push([truth, Math.round(r)]); tb.prepend(el('tr', {}, el('td', {}, truth), el('td', {}, Math.round(r)), el('td', {}, (Math.round(r) - truth > 0 ? '+' : '') + (Math.round(r) - truth)))); upd(); };
  const upd = () => { const at = rows.filter(r => r[0] === truth); if (!at.length) { stats.textContent = ''; return; } const m = at.reduce((s, r) => s + r[1], 0) / at.length; const err = m - truth;
    stats.textContent = `At ${truth} cm: ${at.length} readings, average ${m.toFixed(1)} cm, error ${err >= 0 ? '+' : ''}${err.toFixed(1)} cm (${(err / truth * 100).toFixed(1)}%)`; };
  host.replaceChildren(panel(this.title, this.intro, sliderRow('True distance (ruler)', 5, 200, 5, truth, v => v + ' cm', v => { truth = v; upd(); }),
    el('div', { style: 'display:flex;gap:6px' }, el('button', { onclick: read }, 'Take a reading'), el('button', { onclick: () => { for (let i = 0; i < 10; i++) read(); } }, 'Take 10')), stats,
    el('table', { class: 'dt', style: 'max-width:360px' }, el('thead', {}, el('tr', {}, el('th', {}, 'Ruler (cm)'), el('th', {}, 'Sensor (cm)'), el('th', {}, 'Error'))), tb)));
  return () => { };
} };

WIDGETS.data = { title: 'Analyzing data', intro: '<p>Paste CSV data from your logger (or use the sample), pick a column, and find the minimum, maximum and average.</p>', mount(host) {
  const sample = 'seconds,tempC\n' + Array.from({ length: 40 }, (_, i) => `${i * 10},${(21 + 3 * Math.sin(i / 6) + i * 0.05 + (Math.random() - 0.5) * 0.4).toFixed(2)}`).join('\n');
  const ta = el('textarea', { value: sample, style: 'width:100%;min-height:120px;font-family:JetBrains Mono,monospace;font-size:.8rem' });
  const sel = el('select', {}); const cv = el('canvas', { width: 640, height: 220, style: 'width:100%;max-width:640px;background:#fff;border:1.5px solid #9FB58A;display:block;margin-top:8px' }); const st = el('div', { style: 'font-weight:700;margin-top:6px' });
  let rows = [], head = [];
  const parse = () => { const L = ta.value.trim().split(/\r?\n/).filter(Boolean); head = L[0].split(',').map(s => s.trim()); const num = !isNaN(parseFloat(head[0])); if (num) head = head.map((_, i) => 'column ' + (i + 1)); rows = L.slice(num ? 0 : 1).map(l => l.split(',').map(Number));
    const prev = sel.value; sel.replaceChildren(...head.map((h, i) => el('option', { value: i, selected: String(i) === prev || (!prev && i === head.length - 1) }, h))); draw(); };
  const draw = () => { const k = Number(sel.value || 0), ys = rows.map(r => r[k]).filter(isFinite); const c = cv.getContext('2d'), w = cv.width, h = cv.height; c.clearRect(0, 0, w, h); if (!ys.length) { st.textContent = 'No numbers found.'; return; }
    const mn = Math.min(...ys), mx = Math.max(...ys), avg = ys.reduce((a, b) => a + b, 0) / ys.length; const lo = mn - (mx - mn) * 0.1 - 1e-9, hi = mx + (mx - mn) * 0.1 + 1e-9;
    const X = i => 50 + i / Math.max(1, ys.length - 1) * (w - 70), Y = v => h - 30 - (v - lo) / (hi - lo) * (h - 50);
    c.strokeStyle = '#999'; c.beginPath(); c.moveTo(50, 10); c.lineTo(50, h - 30); c.lineTo(w - 10, h - 30); c.stroke(); c.fillStyle = '#333'; c.font = '11px sans-serif'; c.fillText(mx.toFixed(2), 4, Y(mx) + 4); c.fillText(mn.toFixed(2), 4, Y(mn) + 4); c.fillText(head[0] + ' →', w - 90, h - 10);
    c.strokeStyle = '#0E4D36'; c.lineWidth = 2; c.beginPath(); ys.forEach((v, i) => i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v))); c.stroke();
    c.strokeStyle = '#A9581A'; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(50, Y(avg)); c.lineTo(w - 10, Y(avg)); c.stroke(); c.setLineDash([]);
    st.textContent = `${head[k]}: min ${mn.toFixed(2)}, max ${mx.toFixed(2)}, average ${avg.toFixed(2)}, range ${(mx - mn).toFixed(2)} (${ys.length} readings)`; };
  sel.addEventListener('change', draw); ta.addEventListener('input', parse);
  host.replaceChildren(panel(this.title, this.intro, ta, el('label', { style: 'display:block;margin-top:6px;font-weight:700' }, 'Column to graph: ', sel), cv, st));
  parse(); return () => { };
} };

for (const [id, w] of Object.entries(WIDGETS)) SIMS[id] = { id, kind: 'widget', title: w.title, widget: w };
CL.SIMS = SIMS;

/* ------------------------------------------------------------ which simulation goes with which lesson (first is the main one) */
CL.LESSON_SIMS = {
  '1.01': ['sense-respond'], '1.02': ['safety'], '1.03': ['first-circuit'], '1.04': ['ohm'], '1.05': ['multimeter'], '1.06': ['ohm-lab'], '1.07': ['series'], '1.08': ['parallel'], '1.09': ['schematic'],
  '1.10': ['blink'], '1.11': ['three-leds'], '1.12': ['badge'], '1.13': ['fix-circuit'], '1.14': ['ohm'],
  '2.01': ['variables'], '2.02': ['sweep'], '2.03': ['pwm', 'fade'], '2.04': ['rgb', 'rgb-led'], '2.05': ['tone'], '2.06': ['melody'], '2.07': ['traffic'], '2.08': ['traffic'], '2.09': ['fix-code'], '2.10': ['pwm'],
  '3.01': ['button'], '3.02': ['two-buttons'], '3.03': ['toggle'], '3.04': ['serial'], '3.05': ['pot'], '3.06': ['dimmer'], '3.07': ['ldr'], '3.08': ['nightlight'], '3.09': ['tmp36'], '3.10': ['plotter'],
  '3.11': ['debug-hunt'], '3.12': ['reaction'], '3.13': ['reaction'], '3.14': ['debug-hunt'], '3.15': ['nightlight'],
  '4.01': ['servo'], '4.02': ['servo-pot'], '4.03': ['millis'], '4.04': ['motor'], '4.05': ['transistor'], '4.06': ['flyback'], '4.07': ['motor-pwm'], '4.08': ['mechanisms'],
  '4.09': ['sandbox'], '4.10': ['sandbox'], '4.11': ['sandbox'], '4.12': ['millis'], '4.13': ['mechanisms'],
  '5.01': ['functions'], '5.02': ['returns'], '5.03': ['sonar'], '5.04': ['accuracy'], '5.05': ['lcd'], '5.06': ['lcd'], '5.07': ['lcd-temp'], '5.08': ['logger'], '5.09': ['data'],
  '5.10': ['parking'], '5.11': ['parking'], '5.12': ['parking'], '5.13': ['lcd-temp'], '5.14': ['data'],
  '6.01': ['sandbox'], '6.02': ['sandbox'], '6.03': ['sandbox-sch'], '6.04': ['sandbox'], '6.05': ['sandbox'], '6.06': ['sandbox'], '6.07': ['sandbox'], '6.08': ['sandbox'], '6.09': ['sandbox'], '6.10': ['sandbox'],
  '6.11': ['sandbox'], '6.12': ['sandbox'], '6.13': ['sandbox'], '6.14': ['sandbox'], '6.15': ['sandbox'], '6.16': ['sandbox'], '6.17': ['sandbox']
};

/* ------------------------------------------------------------ mounting a simulation */
CL.mountSim = function (host, id, opts) {
  opts = opts || {};
  const sim = SIMS[id];
  if (!sim) { host.replaceChildren(el('p', {}, 'Simulation "' + id + '" was not found.')); return () => { }; }
  if (sim.kind === 'widget') return sim.widget.mount(host);
  const key = 'cl_sim_' + id + (opts.scope ? '_' + opts.scope : '');
  const fresh = () => { const d = sim.build(); d.code = sim.code; return d; };
  let start = null; try { start = JSON.parse(localStorage.getItem(key) || 'null'); } catch (_) { }
  const go = (value) => {
    let ctl = CL.mount(host, { value: value || fresh(), title: sim.title, intro: sim.intro, tasks: sim.tasks, onChange: v => { try { localStorage.setItem(key, JSON.stringify(v)); } catch (_) { } }, onReset: () => { try { localStorage.removeItem(key); } catch (_) { } sim.tasks.forEach((t, i) => { }); go(null); } });
    if (sim.plot) { const b = [...ctl.root.querySelectorAll('button')].find(x => x.textContent === 'Plotter'); b && b.click(); }
    return ctl;
  };
  return go(start);
};
/* a starter design for "build a circuit" blocks */
CL.starter = function (id) { if (!id || id === 'blank') { const d = CL.emptyDesign(); return d; } if (id === 'board') return layout(c => c.board()); const s = SIMS[id]; if (s && s.kind === 'circuit') { const d = s.build(); d.code = s.code; return d; } return CL.emptyDesign(); };

})(typeof window !== 'undefined' ? window : globalThis);
/* Circuit Lab part 5: lesson diagrams (static, labeled pictures) and concept mini-simulations. */
(function (global) {
"use strict";
const CL = global.CircuitLab;
const el = CL.el, esc = CL.esc, U = CL.U;

/* ------------------------------------------------------------ drawing helpers (pixels) */
const INK = '#15231B', MASK = '#0E4D36', COP = '#A9581A', BLUE = '#1B56B0', RED = '#c62828', SOFT = '#EEF3E2', RULE = '#9FB58A', YEL = '#f2c200';
const t = (x, y, s, o) => { o = o || {}; const lines = String(s).split('\n'); const fs = o.size || 15; return `<text x="${x}" y="${y - (lines.length - 1) * fs * 0.6}" font-size="${fs}" fill="${o.fill || INK}" text-anchor="${o.anchor || 'middle'}" font-weight="${o.bold ? 700 : 400}" font-family="${o.mono ? 'JetBrains Mono,monospace' : 'Atkinson Hyperlegible,Verdana,sans-serif'}" dominant-baseline="middle">${lines.map((l, i) => `<tspan x="${x}" dy="${i ? fs * 1.2 : 0}">${esc(l)}</tspan>`).join('')}</text>`; };
const box = (x, y, w, h, s, o) => { o = o || {}; return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.rx == null ? 8 : o.rx}" fill="${o.fill || '#fff'}" stroke="${o.stroke || MASK}" stroke-width="${o.sw || 2}"${o.dash ? ' stroke-dasharray="6 4"' : ''}/>` + (s != null ? t(x + w / 2, y + h / 2, s, Object.assign({}, o, { fill: o.tfill || INK })) : ''); };
const ln = (x1, y1, x2, y2, o) => { o = o || {}; return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${o.c || INK}" stroke-width="${o.w || 2}"${o.dash ? ' stroke-dasharray="6 4"' : ''} stroke-linecap="round"${o.arrow ? ` marker-end="url(#ah-${o.c ? o.c.slice(1) : 'ink'})"` : ''}/>`; };
const pth = (d, o) => { o = o || {}; return `<path d="${d}" fill="${o.fill || 'none'}" stroke="${o.c || INK}" stroke-width="${o.w || 2}" stroke-linecap="round" stroke-linejoin="round"${o.dash ? ' stroke-dasharray="6 4"' : ''}${o.arrow ? ` marker-end="url(#ah-${o.c ? o.c.slice(1) : 'ink'})"` : ''}/>`; };
const arr = (x1, y1, x2, y2, c) => ln(x1, y1, x2, y2, { c, arrow: 1 });
const circ = (x, y, r, o) => { o = o || {}; return `<circle cx="${x}" cy="${y}" r="${r}" fill="${o.fill || '#fff'}" stroke="${o.stroke || INK}" stroke-width="${o.sw || 2}"/>`; };
const defs = () => `<defs>${[['ink', INK], [MASK.slice(1), MASK], [COP.slice(1), COP], [BLUE.slice(1), BLUE], [RED.slice(1), RED]].map(([k, c]) => `<marker id="ah-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`).join('')}</defs>`;
/* a part drawn with the simulator's own symbol art, at grid scale g px per unit */
const sym = (type, x, y, props, mode, g, r) => { const d = CL.PARTS[type]; const p = { p: Object.assign({}, d.props, props || {}) }; return `<g transform="translate(${x} ${y}) scale(${g || 20}) rotate(${(r || 0) * 90})">${d.draw(p, mode || 'sch')}</g>`; };
function flow(steps, o) {
  o = o || {}; const bw = o.bw || 150, bh = o.bh || 64, gap = o.gap || 46; let s = '';
  steps.forEach((st, i) => { const x = 10 + i * (bw + gap); s += box(x, 30, bw, bh, st, { fill: i === o.hi ? '#FBF3E4' : '#fff', size: 14 }); if (i) s += arr(x - gap + 4, 30 + bh / 2, x - 4, 30 + bh / 2, MASK); if (o.sub && o.sub[i]) s += t(x + bw / 2, 30 + bh + 20, o.sub[i], { size: 12, fill: '#55665A' }); });
  const w = 20 + steps.length * bw + (steps.length - 1) * gap;
  if (o.loop != null) { const x1 = 10 + o.loop * (bw + gap) + bw / 2, x2 = 10 + (steps.length - 1) * (bw + gap) + bw / 2; s += pth(`M${x2} ${30 + bh}V${30 + bh + 40}H${x1}V${30 + bh + 4}`, { c: COP, arrow: 1 }) + t((x1 + x2) / 2, 30 + bh + 54, o.loopLabel || 'repeat forever', { size: 13, fill: COP }); }
  return { w, h: 30 + bh + (o.loop != null ? 70 : o.sub ? 44 : 20), body: s };
}

/* ------------------------------------------------------------ concept figures */
const F = {};
F.ipo = { cap: 'Every physical computing project senses (input), decides (process), then responds (output).', draw: () => { const f = flow(['INPUT\nsense the world', 'PROCESS\nthe code decides', 'OUTPUT\nrespond'], { sub: ['button, light sensor,\nthermometer', 'if it is dark…', 'LED, buzzer,\nmotor, screen'], bw: 190 }); return f; } };
F.safety = { cap: 'Two rules that protect you and the board: unplug before rewiring, and never connect 5V straight to GND.', draw: () => ({ w: 640, h: 220, body:
  box(10, 20, 300, 180, null, { stroke: RULE }) + t(160, 45, '1. Unplug first', { bold: 1 }) + `<rect x="70" y="80" width="90" height="60" rx="8" fill="#0f7c8c"/><rect x="40" y="98" width="34" height="24" fill="#b0bec5"/>` + pth('M40 110H-0', { c: '#555', w: 6 }) + t(230, 112, 'USB out\nwhile you\nmove wires', { size: 13 }) + pth('M14 92l26 36M40 92l-26 36', { c: RED, w: 4 }) +
  box(330, 20, 300, 180, null, { stroke: RULE }) + t(480, 45, '2. No short circuits', { bold: 1 }) + box(360, 80, 60, 40, '5V', { fill: '#fdecea', stroke: RED }) + box(540, 80, 60, 40, 'GND', { fill: '#eef', stroke: BLUE }) + ln(420, 100, 540, 100, { c: RED, w: 5 }) + t(480, 82, 'just a wire', { size: 12, fill: RED }) +
  pth('M455 115l50 40M505 115l-50 40', { c: RED, w: 5 }) + t(480, 180, 'parts get hot fast', { size: 13 }) }) };
F.water = { cap: 'The water model: voltage is the push (pressure), current is the flow, resistance is a narrow pipe.', draw: () => { let s = '';
  s += box(20, 40, 120, 140, null, { fill: '#e3f2fd', stroke: BLUE }) + `<rect x="22" y="70" width="116" height="108" fill="#90caf9"/>` + t(80, 25, 'VOLTAGE = push', { bold: 1, fill: BLUE }) + t(80, 120, 'tall tank =\nmore pressure', { size: 13 });
  s += `<rect x="140" y="150" width="160" height="26" fill="#90caf9" stroke="${BLUE}" stroke-width="2"/><rect x="300" y="157" width="140" height="12" fill="#90caf9" stroke="${COP}" stroke-width="3"/><rect x="440" y="150" width="160" height="26" fill="#90caf9" stroke="${BLUE}" stroke-width="2"/>`;
  for (let i = 0; i < 6; i++) s += circ(160 + i * 26, 163, 4, { fill: '#fff', stroke: '#fff', sw: 1 });
  s += t(370, 140, 'RESISTANCE = narrow pipe', { bold: 1, fill: COP, size: 14 }) + t(520, 135, 'CURRENT = flow', { bold: 1, fill: MASK, size: 14 }) + arr(470, 196, 560, 196, MASK) + t(370, 205, 'Narrower pipe → less flow.  More push → more flow.', { size: 13 });
  return { w: 620, h: 225, body: s }; } };
F['meter-howto'] = { cap: 'Volts: touch the probes ACROSS a part. Milliamps: break the loop and put the meter IN it (in series).', draw: () => { let s = '';
  const meterAt = (x, y, label) => box(x, y, 70, 56, label, { fill: '#f9a825', stroke: '#b07800', bold: 1 });
  s += t(160, 20, 'Measuring VOLTS (across)', { bold: 1 }) + sym('battery', 40, 150, { volts: 9 }, 'sch', 15, 3) + pth('M40 150V90H120') + sym('resistor', 120, 90, { ohms: 470 }, 'sch', 15) + pth('M180 90H240V150') + sym('led', 240, 150, {}, 'sch', 15, 1) + pth('M240 210V230H40V210');
  s += meterAt(115, 120, 'V') + pth('M130 120L125 95', { c: RED }) + pth('M170 120L176 95', { c: INK });
  s += t(480, 20, 'Measuring CURRENT (in series)', { bold: 1 }) + sym('battery', 360, 150, { volts: 9 }, 'sch', 15, 3) + pth('M360 150V90H390') + meterAt(390, 62, 'mA') + pth('M460 90H480') + sym('resistor', 480, 90, { ohms: 470 }, 'sch', 15) + pth('M540 90H580V150') + sym('led', 580, 150, {}, 'sch', 15, 1) + pth('M580 210V230H360V210');
  s += t(480, 255, 'current flows THROUGH the meter', { size: 13, fill: '#55665A' }) + t(160, 255, 'red probe on the + side', { size: 13, fill: '#55665A' });
  return { w: 640, h: 270, body: s }; } };
F['ohm-triangle'] = { cap: "Cover the one you want: V = I × R, I = V ÷ R, R = V ÷ I.", draw: () => ({ w: 560, h: 230, body:
  pth('M140 20L250 210H30Z', { fill: '#FBF3E4', c: COP, w: 3 }) + ln(70, 140, 210, 140, { c: COP, w: 3 }) + ln(140, 140, 140, 210, { c: COP, w: 3 }) + t(140, 100, 'V', { size: 40, bold: 1 }) + t(100, 178, 'I', { size: 34, bold: 1 }) + t(180, 178, 'R', { size: 34, bold: 1 }) +
  t(400, 50, 'V = I × R', { size: 22, bold: 1, mono: 1 }) + t(400, 100, 'I = V ÷ R', { size: 22, bold: 1, mono: 1 }) + t(400, 150, 'R = V ÷ I', { size: 22, bold: 1, mono: 1 }) + t(400, 200, '5 V ÷ 250 Ω = 0.02 A = 20 mA', { size: 14 }) }) };
F.symbols = { cap: 'Schematic symbols you will meet this semester.', draw: () => { const items = [['battery', 'Battery'], ['resistor', 'Resistor'], ['led', 'LED'], ['diode', 'Diode'], ['button', 'Push button'], ['switch', 'Switch'], ['pot', 'Potentiometer'], ['ldr', 'Photoresistor'], ['motor', 'Motor'], ['buzzer', 'Buzzer'], ['npn', 'Transistor'], ['meter', 'Meter']];
  let s = ''; items.forEach(([tp, l], i) => { const c = i % 4, r = Math.floor(i / 4), x = 20 + c * 160, y = 40 + r * 110; s += box(x - 8, y - 32, 150, 100, null, { stroke: RULE, sw: 1.5 }) + sym(tp, x + 27, y + 12, tp === 'resistor' ? { ohms: 220 } : {}, 'sch', 20) + t(x + 67, y + 56, l, { size: 13, bold: 1 }); });
  s += t(330, 372, 'A dot where wires cross means they are connected. No dot: not connected.', { size: 13 });
  return { w: 650, h: 390, body: s }; } };
F['led-anatomy'] = { cap: 'An LED only lets current flow one way. The long leg (anode, +) goes toward the positive side.', draw: () => ({ w: 520, h: 260, body:
  `<path d="M150 150v-60a45 45 0 0 1 90 0v60z" fill="#e0241b" fill-opacity=".8" stroke="#900" stroke-width="2"/><rect x="140" y="148" width="110" height="14" fill="#e0241b" stroke="#900"/>` + ln(170, 162, 170, 245, { c: '#888', w: 5 }) + ln(220, 162, 220, 220, { c: '#888', w: 5 }) + pth('M258 155v-10', { c: '#900', w: 3 }) +
  t(100, 230, 'long leg\nANODE (+)', { size: 14, bold: 1 }) + t(290, 210, 'short leg\nCATHODE (−)', { size: 14, bold: 1 }) + t(320, 130, '← flat edge on the − side', { size: 13, anchor: 'start' }) + sym('led', 360, 60, {}, 'sch', 22) + t(404, 30, 'symbol: current flows → this way', { size: 12 }) }) };
F['breadboard-inside'] = { cap: 'Inside a breadboard: each column of 5 holes is one connected strip. The long rails run the whole length. The middle gap separates the two halves.', draw: () => { const ox = -(CL.BB.x - 1.6) * U, oy = -(CL.BB.y - 1.6) * U; let s = `<g transform="translate(${ox} ${oy})">${CL.breadboardSvg()}`;
  const hl = (c, top) => { const x = (CL.BB.x + c) * U, y1 = (CL.BB.y + (top ? 3 : 10)) * U; return `<rect x="${x - 6}" y="${y1 - 6}" width="12" height="${4 * U + 12}" rx="5" fill="none" stroke="${COP}" stroke-width="3"/>`; };
  s += hl(4, true) + hl(4, false) + hl(9, true) + `<rect x="${CL.BB.x * U - 6}" y="${(CL.BB.y) * U - 6}" width="${(CL.BB.cols - 1) * U + 12}" height="12" rx="5" fill="none" stroke="${RED}" stroke-width="3"/>` + `<rect x="${CL.BB.x * U - 6}" y="${(CL.BB.y + 1) * U - 6}" width="${(CL.BB.cols - 1) * U + 12}" height="12" rx="5" fill="none" stroke="${BLUE}" stroke-width="3"/></g>`;
  return { w: 32 * U, h: 21 * U, body: s }; } };
F['variable-box'] = { cap: 'A variable is a labeled box that holds a value. Change the value once and every place that uses it changes.', draw: () => { let s = ''; [['int', 'ledPin', '9'], ['int', 'waitTime', '500'], ['float', 'tempC', '22.5']].forEach(([ty, n, v], i) => { const x = 20 + i * 205; s += `<path d="M${x} 70l20 -20h150l-20 20z" fill="#e3c99a" stroke="#8a6100" stroke-width="2"/>` + box(x, 70, 150, 90, v, { fill: '#f3e3c3', stroke: '#8a6100', size: 26, bold: 1, mono: 1, rx: 0 }) + t(x + 75, 185, n, { mono: 1, bold: 1 }) + t(x + 75, 208, 'type: ' + ty, { size: 12, fill: '#55665A' }); });
  return { w: 640, h: 225, body: s }; } };
F['for-loop'] = { cap: 'for (int i = 0; i < 5; i++) { … }: start, check, run the body, count up, check again.', draw: () => { let s = box(10, 30, 140, 56, 'start\ni = 0', { size: 13 }) + arr(150, 58, 196, 58, MASK) + `<path d="M270 20L340 58L270 96L200 58Z" fill="#FBF3E4" stroke="${COP}" stroke-width="2"/>` + t(270, 58, 'i < 5 ?', { size: 13, bold: 1 });
  s += arr(340, 58, 386, 58, MASK) + t(362, 46, 'yes', { size: 12 }) + box(390, 30, 140, 56, 'run the body\n{ … }', { size: 13 }) + pth('M460 86V130H270V100', { c: MASK, arrow: 1 }) + t(365, 145, 'i++  (add 1)', { size: 13, fill: MASK, bold: 1 }) + arr(270, 96, 270, 96, MASK) + pth('M270 20V4H600V40', { c: COP, arrow: 1 }) + t(430, 14, 'no: done', { size: 12, fill: COP }) + box(560, 40, 80, 40, 'next line', { size: 12 });
  return { w: 650, h: 160, body: s }; } };
F['pwm-wave'] = { cap: 'PWM: the pin switches fully on and off very fast. More "on" time per cycle looks brighter.', draw: () => { let s = ''; [[0.25, 'analogWrite(9, 64)  → 25%'], [0.5, 'analogWrite(9, 128) → 50%'], [0.9, 'analogWrite(9, 230) → 90%']].forEach(([d, l], r) => { const y0 = 30 + r * 80, hi = y0, lo = y0 + 40; let p = `M20 ${lo}`; for (let k = 0; k < 5; k++) { const x = 20 + k * 80; p += `H${x}V${hi}H${x + 80 * d}V${lo}`; } p += 'H420'; s += pth(p, { c: MASK, w: 2.5 }) + ln(20, lo - 40 * d, 420, lo - 40 * d, { c: COP, dash: 1 }) + t(440, y0 + 20, l, { anchor: 'start', size: 13, mono: 1 }) + circ(730, y0 + 20, 16, { fill: `rgba(224,36,27,${0.15 + 0.85 * d})`, stroke: '#900' }); });
  s += t(220, 268, 'dashed line = average voltage', { size: 12, fill: COP }); return { w: 770, h: 280, body: s }; } };
F['array-boxes'] = { cap: 'An array is a row of numbered boxes. The first box is number 0.', draw: () => { let s = t(20, 26, 'int notes[] = {262, 294, 330, 349, 392};', { anchor: 'start', mono: 1, size: 14 }); [262, 294, 330, 349, 392].forEach((v, i) => { s += box(20 + i * 110, 50, 100, 60, String(v), { rx: 0, size: 20, bold: 1, mono: 1, fill: i === 0 ? '#FBF3E4' : '#fff' }) + t(70 + i * 110, 130, 'notes[' + i + ']', { mono: 1, size: 13, fill: COP }); });
  return { w: 580, h: 150, body: s }; } };
F['loop-flow'] = { cap: 'setup() runs once when the board powers on. loop() then runs again and again, forever.', draw: () => flow(['power on\nor reset', 'setup()\nruns once', 'loop()\nline by line', 'end of loop()'], { loop: 2, bw: 140, loopLabel: 'back to the top of loop(), forever' }) };
F['if-flow'] = { cap: 'if / else: the code checks a condition and takes one of two paths.', draw: () => { let s = box(10, 60, 150, 56, 'read the button', { size: 13 }) + arr(160, 88, 206, 88, MASK) + `<path d="M290 40L380 88L290 136L200 88Z" fill="#FBF3E4" stroke="${COP}" stroke-width="2"/>` + t(290, 88, 'pressed?', { size: 14, bold: 1 });
  s += pth('M380 88H420V40H446', { c: MASK, arrow: 1 }) + t(405, 30, 'yes (if)', { size: 12 }) + box(450, 14, 170, 52, 'LED on', { size: 14 }) + pth('M380 88H420V136H446', { c: MASK, arrow: 1 }) + t(405, 150, 'no (else)', { size: 12 }) + box(450, 110, 170, 52, 'LED off', { size: 14 });
  return { w: 640, h: 175, body: s }; } };
F.bounce = { cap: 'One press, many edges: a button\'s metal contacts bounce for a few milliseconds. A short delay (debounce) ignores the bounces.', draw: () => { let s = ln(30, 150, 620, 150, { c: '#999' }) + t(30, 170, 'time →', { anchor: 'start', size: 12 }); const p = 'M30 40H200V150H212V40H220V150H230V60H236V150H620'; s += pth(p, { c: MASK, w: 2.5 }) + t(16, 40, 'HIGH', { size: 11, anchor: 'start' }) + t(16, 150, 'LOW', { size: 11, anchor: 'start' });
  s += `<rect x="198" y="20" width="44" height="140" fill="${COP}" fill-opacity=".12"/>` + t(220, 12, 'bounce! (~5 ms)', { size: 12, fill: COP }) + pth('M200 190H400', { c: BLUE, arrow: 1 }) + t(300, 206, 'delay(50): ignore changes for 50 ms', { size: 12, fill: BLUE });
  return { w: 640, h: 220, body: s }; } };
F.serial = { cap: 'Serial.println sends text from the board, up the USB cable, to the Serial Monitor on your computer.', draw: () => ({ w: 640, h: 170, body: box(10, 40, 160, 90, 'Arduino\nSerial.println(x);', { fill: '#e0f2f1', size: 13 }) + arr(170, 85, 300, 85, MASK) + t(235, 70, 'USB cable', { size: 12 }) + t(235, 104, '9600 baud', { size: 12, fill: '#55665A' }) +
  box(300, 20, 320, 130, null, { fill: '#15231B', stroke: '#15231B' }) + t(460, 40, 'Serial Monitor', { size: 13, fill: '#d9f2c4', bold: 1 }) + t(320, 72, '1500\n2001\n2501', { anchor: 'start', size: 14, fill: '#d9f2c4', mono: 1 }) }) };
F['map-ranges'] = { cap: 'map() stretches one number range onto another: map(val, 0, 1023, 0, 255).', draw: () => { let s = ''; const L = (y, a, b, lab, c, below) => ln(40, y, 600, y, { c, w: 4 }) + (a ? t(40, y + 22, a, { mono: 1, size: 13 }) + t(600, y + 22, b, { mono: 1, size: 13 }) : '') + t(320, below ? y + 26 : y - 36, lab, { size: 13, bold: 1, fill: c });
  s += L(60, '', '', 'analogRead(A0): 0 to 1023', MASK) + L(170, '0', '255', 'analogWrite value: 0 to 255', COP, 1); [[0, 0], [512, 128], [768, 191], [1023, 255]].forEach(([a, b]) => { s += pth(`M${40 + a / 1023 * 560} 64L${40 + b / 255 * 560} 166`, { c: BLUE, dash: 1, arrow: 1 }) + t(40 + a / 1023 * 560, 48, a, { size: 11, fill: '#55665A' }); });
  return { w: 640, h: 210, body: s }; } };
F.threshold = { cap: 'A threshold turns a sensor reading into a yes/no decision. Two thresholds (hysteresis) stop flicker near the edge.', draw: () => { let s = ln(40, 180, 620, 180, { c: '#999' }) + ln(40, 20, 40, 180, { c: '#999' }) + t(330, 200, 'time →', { size: 12 }) + t(20, 100, 'light', { size: 12 });
  let p = 'M40 50'; for (let x = 40; x <= 620; x += 10) { const y = 100 - 60 * Math.cos((x - 40) / 95) + 6 * Math.sin(x * 0.7); p += `L${x} ${y.toFixed(1)}`; } s += pth(p, { c: MASK, w: 2.5 });
  s += ln(40, 95, 620, 95, { c: COP, dash: 1 }) + ln(40, 115, 620, 115, { c: BLUE, dash: 1 }) + t(625, 95, 'off above 420', { anchor: 'start', size: 12, fill: COP }) + t(625, 115, 'on below 380', { anchor: 'start', size: 12, fill: BLUE });
  return { w: 760, h: 210, body: s }; } };
F['graph-axes'] = { cap: 'A good graph: time on the x-axis, the measurement on the y-axis, units on both, and a title.', draw: () => { let s = t(330, 18, 'Temperature near the window', { bold: 1 }) + ln(70, 40, 70, 220, { c: INK }) + ln(70, 220, 620, 220, { c: INK }) + t(345, 250, 'time (seconds)', { size: 13 }) + `<text x="24" y="130" font-size="13" transform="rotate(-90 24 130)" text-anchor="middle" fill="${INK}">temperature (°C)</text>`;
  let p = 'M70 190'; for (let i = 0; i <= 55; i++) { const x = 70 + i * 10, y = 190 - 110 * (1 - Math.exp(-i / 14)) + 4 * Math.sin(i); p += `L${x} ${y.toFixed(1)}`; } s += pth(p, { c: MASK, w: 2.5 }); [0, 100, 200, 300, 400, 500].forEach((v, i) => s += t(70 + i * 100, 236, v, { size: 11 }));
  return { w: 640, h: 260, body: s }; } };
F['debug-steps'] = { cap: 'When it doesn\'t work, check in this order. Change one thing at a time.', draw: () => flow(['1. Power\nboard on?\nGND shared?', '2. Wiring\ncheck each wire', '3. Code\nread errors\nfrom the top', '4. Print it\nSerial.println', '5. Split it\ntest one part'], { bw: 118, gap: 22, bh: 80 }) };
F['millis-timeline'] = { cap: 'delay() freezes everything. With millis(), loop() keeps running and checks the clock, so buttons still work.', draw: () => { let s = t(20, 20, 'with delay(1000)', { anchor: 'start', bold: 1 }) + `<rect x="160" y="34" width="400" height="26" fill="#fdecea" stroke="${RED}"/>` + t(360, 47, 'frozen: button presses are missed', { size: 12, fill: RED }) + box(20, 34, 130, 26, 'move servo', { rx: 3, size: 12 });
  s += t(20, 100, 'with millis()', { anchor: 'start', bold: 1 }); for (let i = 0; i < 18; i++) s += `<rect x="${20 + i * 30}" y="114" width="24" height="26" rx="3" fill="${i % 6 === 0 ? '#FBF3E4' : '#e8f5e9'}" stroke="${i % 6 === 0 ? COP : MASK}"/>`;
  s += t(300, 160, 'loop() runs thousands of times; every 15 ms it moves the servo a little', { size: 12 }); return { w: 580, h: 175, body: s }; } };
F['motor-reverse'] = { cap: 'Swap the two motor wires and the current flows the other way, so the motor spins the other way.', draw: () => { let s = ''; [[0, '+', '−', 'clockwise'], [320, '−', '+', 'counter-clockwise']].forEach(([x, a, b, l]) => { s += box(x + 20, 120, 80, 50, 'battery', { size: 12 }) + t(x + 35, 108, a, { bold: 1, size: 18 }) + t(x + 85, 108, b, { bold: 1, size: 18 }) + pth(`M${x + 35} 120V70H${x + 140}`, { c: a === '+' ? RED : INK }) + pth(`M${x + 85} 120V95H${x + 140}`, { c: a === '+' ? INK : RED });
    s += circ(x + 190, 82, 40, { fill: '#cfd8dc' }) + t(x + 190, 82, 'M', { bold: 1, size: 20 }) + pth(a === '+' ? `M${x + 160} 30A45 45 0 0 1 ${x + 230} 40` : `M${x + 230} 30A45 45 0 0 0 ${x + 160} 40`, { c: COP, arrow: 1, w: 3 }) + t(x + 190, 190, l, { size: 13, bold: 1 }); });
  return { w: 620, h: 205, body: s }; } };
F.flyback = { cap: 'A flyback diode sits across the motor, stripe toward +. When the motor switches off, its kick-back current loops safely through the diode.', draw: () => { let s = sym('battery', 60, 40, { volts: 6 }, 'sch', 18, 1) + pth('M60 40V20H260V60') + circ(260, 92, 28, { fill: '#fff' }) + t(260, 92, 'M', { bold: 1, size: 18 }) + pth('M260 120V160');
  s += pth('M260 40H360V64') + sym('diode', 360, 140, {}, 'sch', 18, 3) + pth('M360 140V160H260') + t(420, 100, 'diode\n(stripe toward +)', { anchor: 'start', size: 13, fill: COP, bold: 1 }) + pth('M300 70A50 50 0 0 1 330 120', { c: COP, dash: 1, arrow: 1 });
  s += box(225, 170, 70, 46, 'TIP120', { size: 12 }) + pth('M260 216V240H60V112') + t(140, 260, 'motor battery and Arduino share GND', { size: 12, fill: '#55665A' }); return { w: 560, h: 275, body: s }; } };
F.mechanisms = { cap: 'Mechanisms change one motion into another: a lever swings, a cam pushes up and down, a four-bar linkage moves in parallel.', draw: () => { let s = '';
  s += t(100, 18, 'Lever', { bold: 1 }) + ln(20, 120, 190, 70, { c: COP, w: 8 }) + `<path d="M80 102l-12 24h24z" fill="${INK}"/>` + arr(30, 140, 30, 100, BLUE) + arr(180, 50, 180, 100, BLUE) + t(100, 160, 'pivot', { size: 12 });
  s += t(330, 18, 'Cam', { bold: 1 }) + circ(330, 120, 40, { fill: '#ffca28', stroke: '#8a6100' }) + circ(318, 128, 5, { fill: INK }) + `<rect x="322" y="30" width="16" height="50" fill="${COP}"/>` + arr(360, 75, 360, 35, BLUE) + pth('M285 150a50 50 0 0 0 80 10', { c: BLUE, arrow: 1 }) + t(330, 180, 'off-center axle', { size: 12 });
  s += t(540, 18, 'Four-bar linkage', { bold: 1 }) + pth('M470 140L500 60L620 60L590 140Z', { c: COP, w: 6 }) + circ(470, 140, 6, { fill: INK }) + circ(590, 140, 6, { fill: INK }) + ln(450, 140, 610, 140, { c: '#999', w: 3 }) + t(540, 170, 'top bar stays level', { size: 12 });
  return { w: 650, h: 190, body: s }; } };
F['function-box'] = { cap: 'A function packages steps under one name. Give it inputs (parameters) and call it whenever you need it.', draw: () => ({ w: 620, h: 170, body: t(90, 40, 'pin = 9\nn = 3', { mono: 1, size: 14 }) + arr(150, 50, 220, 70, MASK) + box(220, 30, 200, 90, 'blinkTimes(pin, n)', { fill: '#FBF3E4', stroke: COP, mono: 1, bold: 1, size: 14 }) + arr(420, 75, 490, 75, MASK) + t(550, 75, 'LED blinks\n3 times', { size: 13 }) + t(320, 150, 'one line in loop(): blinkTimes(9, 3);', { mono: 1, size: 13, fill: '#55665A' }) }) };
F['function-return'] = { cap: 'A function can hand back an answer with return. Its type (float, int) says what kind of answer.', draw: () => ({ w: 620, h: 160, body: t(70, 70, 'analogRead\n(A0)', { size: 13 }) + arr(130, 70, 200, 70, MASK) + box(200, 25, 220, 90, 'float readTempC()\n… return tempC;', { fill: '#FBF3E4', stroke: COP, mono: 1, size: 13 }) + arr(420, 70, 490, 70, COP) + t(550, 70, '22.5', { size: 22, bold: 1, mono: 1, fill: COP }) + t(310, 145, 'float t = readTempC();  // t is now 22.5', { mono: 1, size: 13, fill: '#55665A' }) }) };
F['sonar-echo'] = { cap: 'The sensor sends a burst of sound and times the echo. Sound goes there and back, so cm = microseconds ÷ 58.', draw: () => { let s = `<rect x="20" y="60" width="110" height="70" rx="6" fill="#1565c0"/>` + circ(50, 95, 18, { fill: '#cfd8dc' }) + circ(100, 95, 18, { fill: '#cfd8dc' }) + `<rect x="540" y="30" width="30" height="130" fill="#8d6e63"/>` + t(555, 175, 'object', { size: 12 });
  for (let i = 0; i < 4; i++) s += pth(`M${180 + i * 70} 60a40 40 0 0 1 0 50`, { c: BLUE, w: 2.5 }); s += arr(140, 50, 530, 50, BLUE) + arr(530, 140, 140, 140, COP) + t(335, 36, 'ping →', { size: 13, fill: BLUE }) + t(335, 158, '← echo', { size: 13, fill: COP });
  s += t(335, 200, '30 cm away → echo after about 1750 µs → 1750 ÷ 58 ≈ 30', { size: 13, mono: 1 }); return { w: 600, h: 215, body: s }; } };
F.accuracy = { cap: 'Precision is how close readings are to each other. Accuracy is how close they are to the true value.', draw: () => { let s = ''; [[0, 'precise, not accurate', [[18, -16], [22, -20], [20, -14], [24, -18]]], [220, 'accurate, not precise', [[-20, 10], [15, -18], [-8, -22], [20, 18]]], [440, 'accurate AND precise', [[2, -3], [-3, 2], [3, 3], [-2, -2]]]].forEach(([x, l, pts]) => {
    s += circ(x + 100, 100, 70, { fill: '#fff' }) + circ(x + 100, 100, 45, { fill: '#fff' }) + circ(x + 100, 100, 18, { fill: '#FBF3E4', stroke: COP }) + pts.map(([a, b]) => circ(x + 100 + a, 100 + b, 5, { fill: BLUE, stroke: BLUE })).join('') + t(x + 100, 195, l, { size: 13, bold: 1 }); });
  return { w: 640, h: 210, body: s }; } };
F.library = { cap: 'A library is code someone else wrote. #include it, make an object, then call its functions.', draw: () => flow(['#include\n<LiquidCrystal_I2C.h>', 'make an object\nLiquidCrystal_I2C lcd(…);', 'use it\nlcd.print("Hi");'], { bw: 190 }) };
F['csv-flow'] = { cap: 'Print readings as comma-separated values (CSV). Copy the Serial Monitor and paste into Sheets: each comma starts a new column.', draw: () => ({ w: 640, h: 170, body: box(10, 20, 200, 130, null, { fill: '#15231B', stroke: '#15231B' }) + t(30, 70, 'seconds,tempC\n0,21.8\n10,22.1\n20,22.4', { anchor: 'start', mono: 1, size: 13, fill: '#d9f2c4' }) + arr(220, 85, 300, 85, MASK) + t(260, 70, 'paste', { size: 12 }) +
  [['seconds', 'tempC'], ['0', '21.8'], ['10', '22.1'], ['20', '22.4']].map((r, i) => r.map((c, j) => box(310 + j * 100, 25 + i * 30, 100, 30, c, { rx: 0, sw: 1, stroke: RULE, size: 13, bold: i === 0, fill: i === 0 ? SOFT : '#fff' })).join('')).join('') + t(560, 160, 'then: Insert > Chart', { size: 12, fill: '#55665A' }) }) };
F['design-cycle'] = { cap: 'Engineers loop through this cycle many times. Each build log is one trip around it.', draw: () => { const steps = ['Ask / define', 'Imagine', 'Plan', 'Build', 'Test', 'Improve']; let s = ''; const cx = 320, cy = 150, R = 110; steps.forEach((st, i) => { const a = -Math.PI / 2 + i * Math.PI * 2 / 6, x = cx + Math.cos(a) * R * 1.6, y = cy + Math.sin(a) * R; s += box(x - 65, y - 22, 130, 44, st, { size: 14, bold: 1, fill: i === 4 ? '#FBF3E4' : '#fff' });
  const b = a + Math.PI * 2 / 6; const x1 = cx + Math.cos(a + 0.35) * R * 1.6 * 0.95, y1 = cy + Math.sin(a + 0.35) * R * 0.95, x2 = cx + Math.cos(b - 0.35) * R * 1.6 * 0.95, y2 = cy + Math.sin(b - 0.35) * R * 0.95; s += pth(`M${x1.toFixed(1)} ${y1.toFixed(1)}Q${(cx + Math.cos(a + Math.PI / 6) * R * 1.75).toFixed(1)} ${(cy + Math.sin(a + Math.PI / 6) * R * 1.12).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`, { c: COP, arrow: 1 }); });
  return { w: 640, h: 300, body: s }; } };
F['test-plan'] = { cap: 'A test plan lists what you will try, what should happen, and what did happen.', draw: () => { const rows = [['Test', 'Expected', 'Actual', 'Pass?'], ['Cover the sensor', 'LED turns on', 'LED on', '✓'], ['Bright light', 'LED off', 'flickers', '✗ fix'], ['Press button', 'override on', 'on', '✓']]; let s = '';
  rows.forEach((r, i) => r.forEach((c, j) => s += box(10 + j * 155, 10 + i * 40, 155, 40, c, { rx: 0, sw: 1, stroke: RULE, size: 13, bold: i === 0, fill: i === 0 ? SOFT : c.startsWith('✗') ? '#fdecea' : '#fff' }))); return { w: 640, h: 180, body: s }; } };
F.feedback = { cap: 'Helpful feedback is kind, specific, and useful: one thing that works, one question, one suggestion.', draw: () => flow(['⭐ Glow\nsomething that\nworks well', '❓ Wonder\na question\nyou have', '🌱 Grow\na specific\nsuggestion'], { bw: 180, bh: 84 }) };

/* ------------------------------------------------------------ circuit figures: the lesson's breadboard plus a matching schematic */
const SCH = {
  'first-circuit': c => c.part('battery', '6,10', { volts: 9 }, 1).part('switch', '10,6', { pos: 0 }).part('resistor', '17,5', { ohms: 220 }).part('led', '24,5', { color: 'red' }).wire('6,10', '6,6').wire('6,6', '10,6').wire('14,5', '17,5').wire('21,5', '24,5').wire('28,5', '28,14').wire('28,14', '6,14'),
  series: c => c.part('battery', '6,10', { volts: 9 }, 1).part('resistor', '9,6', { ohms: 220 }).part('led', '15,6', { color: 'red' }).part('led', '21,6', { color: 'green' }).wire('6,10', '6,6').wire('6,6', '9,6').wire('13,6', '15,6').wire('19,6', '21,6').wire('25,6', '25,14').wire('25,14', '6,14'),
  parallel: c => c.part('battery', '6,10', { volts: 9 }, 1).wire('6,10', '6,5').wire('6,5', '24,5').part('resistor', '14,5', { ohms: 470 }, 1).part('led', '14,9', { color: 'red' }, 1).part('resistor', '22,5', { ohms: 470 }, 1).part('led', '22,9', { color: 'blue' }, 1).wire('14,13', '14,16').wire('22,13', '22,16').wire('6,14', '6,16').wire('6,16', '22,16').wire('22,5', '24,5'),
  blink: c => c.part('board', '4,2', {}, 0, 'board').wire('4,15', '4,17').part('resistor', '4,17', { ohms: 220 }, 1).part('led', '4,21', { color: 'red' }, 1).wire('4,25', '4,26').wire('4,26', '13,26').wire('13,15', '13,26'),
  button: c => c.part('board', '4,2', {}, 0, 'board').part('button', '0,4', {}, 1).wire('0,4', '4,4').wire('0,8', '0,26').wire('0,26', '13,26').wire('13,15', '13,26').part('resistor', '-6,15', { ohms: 220 }, 0).wire('-2,15', '4,15').part('led', '-6,15', { color: 'red' }, 1).wire('-6,19', '-6,26').wire('-6,26', '0,26'),
  pot: c => c.part('board', '4,2', {}, 0, 'board').part('pot', '17,2', { pos: 0.5 }, 1).wire('13,2', '17,2').wire('17,6', '17,15').wire('17,15', '13,15').wire('15,4', '13,6'),
  ldr: c => c.part('board', '4,2', {}, 0, 'board').part('ldr', '17,0', {}, 1).wire('13,2', '15,2').wire('15,2', '15,0').wire('15,0', '17,0').part('resistor', '17,6', { ohms: 10000 }, 1).wire('17,4', '17,6').wire('17,10', '17,15').wire('17,15', '13,15').wire('17,5', '13,6').wire('13,6', '13,6'),
  tmp36: c => c.part('board', '4,2', {}, 0, 'board').part('tmp36', '16,10', {}, 0).wire('13,2', '16,2').wire('16,2', '16,10').wire('18,10', '18,6').wire('18,6', '13,6').wire('20,10', '20,15').wire('20,15', '13,15'),
  servo: c => c.part('board', '4,2', {}, 0, 'board').part('servo', '16,12', {}, 0).wire('16,12', '16,15').wire('16,15', '13,15').wire('18,12', '18,8').wire('18,8', '15,8').wire('15,8', '15,2').wire('15,2', '13,2').wire('20,12', '20,0').wire('20,0', '0,0').wire('0,0', '0,11').wire('0,11', '4,11'),
  transistor: c => c.part('board', '4,2', {}, 0, 'board').part('resistor', '-4,9', { ohms: 1000 }).wire('0,9', '0,11').wire('0,11', '4,11').part('tip120', '-10,9', {}, 0).wire('-10,9', '-4,9').part('battery', '-20,0', { volts: 6 }, 1).part('motor', '-8,0', {}, 1).wire('-20,0', '-8,0').wire('-8,4', '-8,7').part('diode', '-4,4', {}, 3).wire('-4,0', '-8,0').wire('-4,4', '-8,4').wire('-8,11', '-8,20').wire('-20,4', '-20,20').wire('-20,20', '13,20').wire('13,15', '13,20')
};
const CIRCUIT_SCH = { 'first-circuit': 'first-circuit', series: 'series', parallel: 'parallel', blink: 'blink', button: 'button', toggle: 'button', pot: 'pot', dimmer: 'pot', ldr: 'ldr', nightlight: 'ldr', tmp36: 'tmp36', plotter: 'tmp36', servo: 'servo', transistor: 'transistor', 'motor-pwm': 'transistor', flyback: 'transistor' };
CL.FIG_SCH = SCH;

function staticCircuit(sheet, mode) {
  const ns = 'http://www.w3.org/2000/svg'; const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('role', 'img');
  let s = mode === 'bb' ? CL.breadboardSvg() : '';
  for (const p of sheet.parts) s += `<g transform="translate(${p.x * U} ${p.y * U}) scale(${U}) rotate(${(p.r || 0) * 90})" data-mode="${mode}">${CL.PARTS[p.t].draw(p, mode)}</g>`;
  for (const w of sheet.wires) {
    const col = mode === 'sch' ? '#1b3a2a' : (CL.WIRE_COLORS[w.c] || '#1e63c6');
    let d; if (mode === 'sch') d = 'M' + CL.wirePath(w, 'sch').map(q => q[0] * U + ' ' + q[1] * U).join('L');
    else { const dx = w.x2 - w.x1, dy = w.y2 - w.y1, L = Math.hypot(dx, dy); if (L <= 2.01) d = `M${w.x1 * U} ${w.y1 * U}L${w.x2 * U} ${w.y2 * U}`; else { let nx = -dy / L, ny = dx / L; if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; } const k = Math.min(0.12 * L, 2.2); d = `M${w.x1 * U} ${w.y1 * U}Q${((w.x1 + w.x2) / 2 + nx * k) * U} ${((w.y1 + w.y2) / 2 + ny * k) * U} ${w.x2 * U} ${w.y2 * U}`; } }
    s += (mode === 'bb' ? `<path d="${d}" fill="none" stroke="#0005" stroke-width="6" stroke-linecap="round"/>` : '') + `<path d="${d}" fill="none" stroke="${col}" stroke-width="${mode === 'sch' ? 2 : 4.5}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  svg.innerHTML = `<g>${s}</g>`;
  svg.setAttribute('viewBox', `0 0 ${CL.W * U} ${CL.H * U}`);
  const fit = () => { if (!svg.isConnected) return requestAnimationFrame(fit); try { const b = svg.firstChild.getBBox(); const m = 14; svg.setAttribute('viewBox', `${b.x - m} ${b.y - m} ${b.width + 2 * m} ${b.height + 2 * m}`); } catch (_) { } };
  requestAnimationFrame(fit);
  return svg;
}

/* figure registry entries: concept ids, or "circuit:<simId>" */
CL.FIGS = F;
CL.figTitle = id => id.startsWith('circuit:') ? 'Wiring diagram: ' + ((CL.SIMS[id.slice(8)] || {}).title || id) : (F[id] ? (F[id].cap.split(/[.:]/)[0]) : id);
CL.mountFigure = function (host, id, caption) {
  const wrap = el('figure', { style: 'margin:8px 0;border:1.5px solid #9FB58A;background:#fff;padding:10px' });
  if (id && id.startsWith('circuit:')) {
    const sim = CL.SIMS[id.slice(8)];
    if (!sim || sim.kind !== 'circuit') { host.replaceChildren(el('p', {}, 'Diagram not found.')); return; }
    const d = sim.build(); const schKey = CIRCUIT_SCH[sim.id];
    const panes = [];
    const bbs = staticCircuit(d.bb, 'bb'); bbs.setAttribute('aria-label', 'Breadboard wiring for ' + sim.title); bbs.style.cssText = 'width:100%;height:auto;max-height:360px';
    panes.push(el('div', { style: 'flex:3 1 340px;min-width:0' }, el('div', { style: 'font-weight:700;font-size:.85rem;margin-bottom:4px' }, 'Breadboard'), bbs));
    if (schKey && SCH[schKey]) { const sd = CL.layout(c => { c.on('sch'); SCH[schKey](c); }, 'sch'); const ss = staticCircuit(sd.sch, 'sch'); ss.setAttribute('aria-label', 'Schematic for ' + sim.title); ss.style.cssText = 'width:100%;height:auto;max-height:360px';
      panes.push(el('div', { style: 'flex:2 1 240px;min-width:0' }, el('div', { style: 'font-weight:700;font-size:.85rem;margin-bottom:4px' }, 'Schematic'), ss)); }
    else if (d.sch.parts.length) { const ss = staticCircuit(d.sch, 'sch'); ss.style.cssText = 'width:100%;height:auto;max-height:360px'; panes.push(el('div', { style: 'flex:2 1 240px;min-width:0' }, el('div', { style: 'font-weight:700;font-size:.85rem;margin-bottom:4px' }, 'Schematic'), ss)); }
    wrap.append(el('div', { style: 'display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start' }, ...panes), el('figcaption', { style: 'font-size:.9rem;margin-top:6px;color:#33433A' }, caption || 'Wiring for: ' + sim.title + '. Open the simulation below to try it.'));
  } else {
    const f = F[id]; if (!f) { host.replaceChildren(el('p', {}, 'Diagram not found.')); return; }
    const r = f.draw(); const ns = 'http://www.w3.org/2000/svg'; const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${r.w} ${r.h}`); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', caption || f.cap); svg.style.cssText = `width:100%;max-width:${Math.max(r.w, 420)}px;height:auto;display:block`;
    svg.innerHTML = defs() + r.body;
    wrap.append(svg, el('figcaption', { style: 'font-size:.9rem;margin-top:6px;color:#33433A' }, caption || f.cap));
  }
  host.replaceChildren(wrap);
};

/* ------------------------------------------------------------ concept mini-simulations */
const W2 = {};
const panel = (title, intro, ...kids) => el('div', { class: 'cl' }, el('div', { class: 'cl-top' }, el('span', { class: 'cl-title' }, title)), intro ? el('div', { class: 'cl-intro', html: intro }) : null, el('div', { style: 'padding:12px' }, ...kids));
const slider = (label, min, max, step, val, fmt, on) => { const out = el('b', {}, fmt(val)); const inp = el('input', { type: 'range', min, max, step, value: val, style: 'width:100%', oninput: ev => { const v = Number(ev.target.value); out.textContent = fmt(v); on(v); } }); return el('label', { style: 'display:block;margin:8px 0;font-weight:700;font-size:.9rem' }, label, ': ', out, inp); };
const svgBox = (w, h) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.style.cssText = `width:100%;max-width:${w}px;height:auto;display:block;background:#fff;border:1.5px solid #9FB58A`; return s; };
const big = () => el('div', { style: 'font:800 1.35rem Archivo,Arial;margin:6px 0' });

W2['resistor-code'] = { title: 'Resistor color code', intro: '<p>Bands 1 and 2 are digits, band 3 is how many zeros. Read from the end without the gold band.</p>', mount(host) {
  const COLS = [['black', '#111'], ['brown', '#7a4a1e'], ['red', '#d21'], ['orange', '#f80'], ['yellow', '#ee0'], ['green', '#1a1'], ['blue', '#24f'], ['violet', '#92c'], ['gray', '#888'], ['white', '#fff']];
  const b = [2, 2, 1]; let quiz = null; const sv = svgBox(460, 130), out = big(), q = el('div', { style: 'margin-top:10px' });
  const val = () => (b[0] * 10 + b[1]) * Math.pow(10, b[2]);
  const draw = () => { sv.innerHTML = `<line x1="10" y1="65" x2="450" y2="65" stroke="#999" stroke-width="5"/><rect x="120" y="35" width="220" height="60" rx="26" fill="#e3c99a" stroke="#a88a55" stroke-width="2"/>` + b.map((c, i) => `<rect x="${160 + i * 36}" y="35" width="20" height="60" fill="${COLS[c][1]}" stroke="#0003"/>`).join('') + `<rect x="290" y="35" width="16" height="60" fill="#c9a400"/>`;
    out.textContent = COLS[b[0]][0] + ', ' + COLS[b[1]][0] + ', ' + COLS[b[2]][0] + ' = ' + CL.fmtR(val()); };
  const sel = i => el('select', { style: 'margin-right:6px;padding:4px', onchange: ev => { b[i] = +ev.target.value; draw(); check(); } }, ...COLS.map(([n], k) => el('option', { value: k, selected: k === b[i] }, (i < 2 ? k + ' ' : '×' + CL.fmtR(Math.pow(10, k)).replace(' Ω', '') + ' ') + n)));
  const sels = el('div', {}, el('b', {}, 'Bands: '), sel(0), sel(1), sel(2));
  const check = () => { if (!quiz) return; q.lastChild.textContent = val() === quiz ? 'Correct! ✓' : 'Not yet: you have ' + CL.fmtR(val()); };
  const newQ = () => { quiz = [100, 220, 330, 470, 1000, 2200, 4700, 10000, 47000, 100000][Math.floor(Math.random() * 10)]; q.replaceChildren(el('b', {}, 'Challenge: set the bands for ' + CL.fmtR(quiz)), el('div', {})); check(); };
  host.replaceChildren(panel(this.title, this.intro, sv, out, sels, el('button', { style: 'margin-top:8px', onclick: newQ }, 'Give me a challenge'), q)); draw(); return () => { };
} };

W2.breadboard = { title: 'Breadboard connections quiz', intro: '<p>Two holes light up. Are they connected inside the breadboard? Remember: columns of 5, rails along the edges, and a gap in the middle.</p>', mount(host) {
  const sv = svgBox(32 * U, 21 * U); let a, b2, score = 0, n = 0; const msg = el('div', { style: 'font-weight:700;min-height:1.5em' }), sc = el('span', {});
  const H = CL.HOLES; const pick = () => { a = H[Math.floor(Math.random() * H.length)]; const same = H.filter(h => h.g === a.g && h !== a); b2 = Math.random() < 0.5 && same.length ? same[Math.floor(Math.random() * same.length)] : H.filter(h => Math.abs(h.x - a.x) <= 3 && Math.abs(h.y - a.y) <= 6 && h !== a)[Math.floor(Math.random() * 20) % Math.max(1, H.filter(h => Math.abs(h.x - a.x) <= 3 && Math.abs(h.y - a.y) <= 6 && h !== a).length)] || H[0]; draw(); };
  const ox = -(CL.BB.x - 1.6) * U, oy = -(CL.BB.y - 1.6) * U;
  const draw = (reveal) => { let s = `<g transform="translate(${ox} ${oy})">${CL.breadboardSvg()}`; for (const h of [a, b2]) s += `<circle cx="${h.x * U}" cy="${h.y * U}" r="8" fill="none" stroke="${COP}" stroke-width="4"/>`;
    if (reveal) for (const h of H) if (h.g === a.g) s += `<rect x="${h.x * U - 5}" y="${h.y * U - 5}" width="10" height="10" fill="none" stroke="#2e7d32" stroke-width="2"/>`; sv.innerHTML = s + '</g>'; };
  const answer = yes => { const ok = (a.g === b2.g) === yes; n++; if (ok) score++; msg.textContent = (ok ? 'Right! ' : 'Not quite. ') + (a.g === b2.g ? 'They share a strip (green).' : 'They are on different strips.'); sc.textContent = ` Score: ${score} / ${n}`; draw(true); setTimeout(() => { msg.textContent = ''; pick(); }, 1600); };
  host.replaceChildren(panel(this.title, this.intro, sv, el('div', { style: 'display:flex;gap:8px;margin-top:8px;align-items:center;flex-wrap:wrap' }, el('button', { onclick: () => answer(true) }, 'Connected'), el('button', { onclick: () => answer(false) }, 'Not connected'), sc), msg)); pick(); return () => { };
} };

W2.divider = { title: 'Voltage divider', intro: '<p>Two resistors split 5 V. The middle point goes to A0. This is how a light sensor or a knob turns into a number.</p>', mount(host) {
  let r1 = 10000, r2 = 10000, useLdr = false, light = 0.5; const sv = svgBox(600, 260), out = big();
  const R1 = () => useLdr ? Math.pow(10, 5 - 2 * light) : r1;
  const draw = () => { const v = 5 * r2 / (R1() + r2), adc = Math.round(v / 5 * 1023);
    sv.innerHTML = defs() + t(60, 20, '5V', { bold: 1, fill: RED }) + ln(60, 30, 60, 50) + box(40, 50, 40, 70, null, { rx: 2, fill: useLdr ? '#f3d38a' : '#e3c99a' }) + t(120, 85, (useLdr ? 'light sensor ' : 'R1 = ') + CL.fmtR(R1()), { anchor: 'start', size: 14 }) + ln(60, 120, 60, 150) + circ(60, 150, 5, { fill: INK }) + ln(60, 150, 230, 150, { c: '#1f8f3a' }) + t(240, 140, 'A0 = ' + v.toFixed(2) + ' V', { anchor: 'start', size: 14, bold: 1, fill: '#1f8f3a' }) + t(240, 162, 'analogRead → ' + adc, { anchor: 'start', size: 14, bold: 1, fill: '#1f8f3a', mono: 1 }) +
      ln(60, 150, 60, 170) + box(40, 170, 40, 60, null, { rx: 2, fill: '#e3c99a' }) + t(120, 200, 'R2 = ' + CL.fmtR(r2), { anchor: 'start', size: 14 }) + ln(60, 230, 60, 245) + t(60, 255, 'GND', { bold: 1, size: 12 }) + `<rect x="520" y="${240 - v / 5 * 200}" width="40" height="${v / 5 * 200}" fill="#1f8f3a"/><rect x="520" y="40" width="40" height="200" fill="none" stroke="${INK}"/>`;
    out.textContent = `Vout = 5 × R2 ÷ (R1 + R2) = ${v.toFixed(2)} V`; };
  const ctl = el('div'); const mk = () => ctl.replaceChildren(...(useLdr ? [slider('Light level', 0, 1, 0.01, light, v => Math.round(v * 100) + '%', v => { light = v; draw(); })] : [slider('R1', 1000, 100000, 1000, r1, CL.fmtR, v => { r1 = v; draw(); })]), slider('R2', 1000, 100000, 1000, r2, CL.fmtR, v => { r2 = v; draw(); }));
  host.replaceChildren(panel(this.title, this.intro, el('label', { style: 'font-weight:700' }, el('input', { type: 'checkbox', onchange: ev => { useLdr = ev.target.checked; mk(); draw(); } }), ' Use a light sensor for R1'), ctl, out, sv)); mk(); draw(); return () => { };
} };

W2['adc-map'] = { title: 'analogRead and map()', intro: '<p>The board turns 0 to 5 V into a number from 0 to 1023. map() converts that number into the range your output needs.</p>', mount(host) {
  let v = 2.5, lo = 0, hi = 255; const out = el('div', { style: 'font-family:JetBrains Mono,monospace;font-size:1rem;margin:8px 0;white-space:pre-wrap' }); const bars = el('div');
  const bar = (lab, val, max, col) => el('div', { style: 'margin:6px 0' }, el('div', { style: 'font-size:.85rem;font-weight:700' }, lab + ': ' + val), el('div', { style: 'height:18px;background:#EEF3E2;border:1px solid #9FB58A' }, el('div', { style: `height:100%;width:${Math.max(0, Math.min(100, val / max * 100))}%;background:${col}` })));
  const draw = () => { const raw = Math.round(v / 5 * 1023), m = Math.trunc((raw - 0) * (hi - lo) / 1023 + lo); out.textContent = `voltage on A0     ${v.toFixed(2)} V\nanalogRead(A0)    ${raw}\nmap(${raw}, 0, 1023, ${lo}, ${hi})  →  ${m}`;
    bars.replaceChildren(bar('analogRead (0 to 1023)', raw, 1023, MASK), bar(`map result (${lo} to ${hi})`, m - Math.min(lo, hi), Math.abs(hi - lo) || 1, COP)); };
  const preset = el('select', { onchange: ev => { [lo, hi] = ev.target.value.split(',').map(Number); draw(); } }, el('option', { value: '0,255' }, 'LED brightness (0 to 255)'), el('option', { value: '0,180' }, 'Servo angle (0 to 180)'), el('option', { value: '255,0' }, 'Reversed (255 to 0)'), el('option', { value: '0,10' }, 'Bar graph (0 to 10)'));
  host.replaceChildren(panel(this.title, this.intro, slider('Turn the knob (volts on A0)', 0, 5, 0.01, v, x => x.toFixed(2) + ' V', x => { v = x; draw(); }), el('label', { style: 'font-weight:700' }, 'Map to: ', preset), out, bars)); draw(); return () => { };
} };

W2['led-resistor'] = { title: 'Pick the LED resistor', intro: '<p>The resistor takes the voltage the LED doesn\'t use: <b>R = (supply − LED voltage) ÷ current</b>.</p>', mount(host) {
  let vs = 5, col = 'red', ma = 15; const out = big(), note = el('div'), glow = el('div', { style: 'width:60px;height:60px;border-radius:50%;margin:8px 0' });
  const draw = () => { const vf = CL.LED_COLORS[col][1], R = (vs - vf) / (ma / 1000); const std = CL.RVALUES.find(x => x >= R) || 100000; const real = (vs - vf) / std * 1000;
    out.textContent = R > 0 ? `R = (${vs} − ${vf}) ÷ ${(ma / 1000).toFixed(3)} = ${Math.round(R)} Ω` : 'The supply is too low to light this LED.';
    note.textContent = R > 0 ? `Nearest standard value up: ${CL.fmtR(std)}, which gives about ${real.toFixed(1)} mA.` : ''; glow.style.background = CL.LED_COLORS[col][0]; glow.style.opacity = R > 0 ? 0.25 + 0.75 * Math.min(1, real / 20) : 0.1; glow.style.boxShadow = `0 0 ${real}px ${CL.LED_COLORS[col][0]}`; };
  host.replaceChildren(panel(this.title, this.intro, el('label', { style: 'font-weight:700' }, 'Supply: ', el('select', { onchange: ev => { vs = +ev.target.value; draw(); } }, ...[3, 5, 9].map(v => el('option', { value: v, selected: v === 5 }, v + ' V')))), ' ',
    el('label', { style: 'font-weight:700' }, 'LED color: ', el('select', { onchange: ev => { col = ev.target.value; draw(); } }, ...Object.keys(CL.LED_COLORS).map(c => el('option', { value: c }, c)))),
    slider('Target current', 5, 20, 1, ma, x => x + ' mA', x => { ma = x; draw(); }), out, note, glow)); draw(); return () => { };
} };

W2['series-parallel'] = { title: 'Series vs parallel', intro: '<p>Same resistors, different arrangement. Watch the total resistance and the current from a 9 V battery.</p>', mount(host) {
  let n = 2, r = 470; const out = el('div');
  const row = (lab, val, max, col) => el('div', { style: 'margin:6px 0' }, el('div', { style: 'font-size:.88rem;font-weight:700' }, lab), el('div', { style: 'height:20px;background:#EEF3E2;border:1px solid #9FB58A' }, el('div', { style: `height:100%;width:${Math.min(100, val / max * 100)}%;background:${col}` })));
  const draw = () => { const rs = n * r, rp = r / n, is = 9 / rs, ip = 9 / rp; out.replaceChildren(el('h4', { style: 'margin:10px 0 4px' }, 'Series (one path)'), row(`Total resistance ${CL.fmtR(rs)}`, rs, 5 * 1000, COP), row(`Current ${CL.fmtI(is)}`, is, 0.2, MASK),
    el('h4', { style: 'margin:10px 0 4px' }, 'Parallel (separate paths)'), row(`Total resistance ${CL.fmtR(rp)}`, rp, 5 * 1000, COP), row(`Current ${CL.fmtI(ip)}`, ip, 0.2, MASK), el('p', { style: 'font-size:.88rem' }, 'Adding resistors in series makes it harder to flow. Adding them in parallel opens more paths, so more total current flows.')); };
  host.replaceChildren(panel(this.title, this.intro, slider('Number of resistors', 1, 5, 1, n, x => String(x), x => { n = x; draw(); }), slider('Each resistor', 100, 1000, 10, r, CL.fmtR, x => { r = x; draw(); }), out)); draw(); return () => { };
} };

W2['servo-pulse'] = { title: 'How a servo knows its angle', intro: '<p>The signal wire carries a pulse every 20 ms. Its width tells the servo where to point: about 1 ms = 0°, 1.5 ms = 90°, 2 ms = 180°.</p>', mount(host) {
  let ang = 90; const sv = svgBox(560, 220), out = el('div', { style: 'font-family:JetBrains Mono,monospace;margin:6px 0' });
  const draw = () => { const us = 1000 + ang / 180 * 1000; let p = 'M20 180'; for (let k = 0; k < 3; k++) { const x = 20 + k * 150; p += `H${x}V130H${x + us / 2000 * 60}V180`; } p += 'H470';
    const a = (180 - ang) * Math.PI / 180; sv.innerHTML = pth(p, { c: MASK, w: 2.5 }) + t(240, 205, 'one pulse every 20 ms', { size: 12, fill: '#55665A' }) + `<rect x="400" y="20" width="120" height="80" rx="6" fill="#1e63c6"/>` + circ(460, 60, 10, { fill: '#fff', stroke: '#fff' }) + ln(460, 60, 460 + Math.cos(a) * 55, 60 - Math.sin(a) * 55, { c: '#fff', w: 10 }) + t(460, 112, ang + '°', { bold: 1 });
    out.textContent = `myServo.write(${ang});  →  pulse ${(us / 1000).toFixed(2)} ms`; };
  host.replaceChildren(panel(this.title, this.intro, slider('Angle', 0, 180, 1, ang, x => x + '°', x => { ang = x; draw(); }), out, sv)); draw(); return () => { };
} };

W2['sonar-echo'] = { title: 'Timing an echo', intro: '<p>Sound travels about 343 m/s, or 0.0343 cm per microsecond. The echo goes there and back, so <b>cm = µs ÷ 58</b>.</p>', mount(host) {
  let cm = 40, ph = 0, raf; const cv = el('canvas', { width: 640, height: 160, style: 'width:100%;max-width:640px;background:#fff;border:1.5px solid #9FB58A;display:block' }), out = el('div', { style: 'font-family:JetBrains Mono,monospace;margin:6px 0' });
  const anim = () => { if (!host.isConnected) return; raf = requestAnimationFrame(anim); const c = cv.getContext('2d'), w = cv.width, ox = 80, px = ox + cm / 200 * 500; c.clearRect(0, 0, w, 160); c.fillStyle = '#1565c0'; c.fillRect(6, 52, 68, 56); c.fillStyle = '#cfd8dc'; c.strokeStyle = '#222'; c.lineWidth = 2; [24, 56].forEach(cx => { c.beginPath(); c.arc(cx, 80, 13, 0, 7); c.fill(); c.stroke(); }); c.fillStyle = '#33433A'; c.font = '12px sans-serif'; c.textAlign = 'center'; c.fillText('sensor', 40, 130); c.fillText(cm + ' cm', (ox + px) / 2, 150); c.fillStyle = '#8d6e63'; c.fillRect(px, 20, 20, 120);
    ph = (ph + 4) % ((px - ox) * 2); const x = ph < px - ox ? ox + ph : px - (ph - (px - ox)); c.strokeStyle = ph < px - ox ? BLUE : COP; c.lineWidth = 3; c.beginPath(); c.arc(x, 80, 18, -0.9, 0.9); c.stroke();
    const us = Math.round(cm * 58.3); out.textContent = `distance ${cm} cm  →  echo time ${us} µs  →  ${us} ÷ 58 = ${Math.trunc(us / 58)} cm`; };
  host.replaceChildren(panel(this.title, this.intro, slider('Object distance', 5, 200, 1, cm, x => x + ' cm', x => { cm = x; ph = 0; }), cv, out)); anim(); return () => cancelAnimationFrame(raf);
} };

W2.debounce = { title: 'Debouncing a button', intro: '<p>Press the button. Without debouncing, one press can count as several. Raise the debounce time until every press counts once.</p>', mount(host) {
  let db = 0, presses = 0, counted = 0; const sv = svgBox(600, 160), out = big(); let trace = [];
  const press = () => { presses++; const edges = [0, 3, 5, 8, 9]; const t0 = 20; trace = []; let last = -1e9, cnt = 0; edges.forEach(ms => { if (ms - last >= db || last < -1e8) { cnt++; last = ms; } }); counted += Math.min(cnt, db >= 10 ? 1 : cnt); trace = edges; draw(); };
  const draw = () => { let p = 'M20 40H120'; trace.forEach((ms, i) => { const x = 120 + ms * 20; p += `H${x}V${i % 2 ? 40 : 130}`; }); p += 'H580'; sv.innerHTML = pth(p, { c: MASK, w: 2.5 }) + (db ? `<rect x="120" y="20" width="${db * 20}" height="120" fill="${COP}" fill-opacity=".15"/>` : '') + t(300, 150, db ? `ignoring changes for ${db} ms` : 'every edge counts', { size: 12, fill: COP });
    out.textContent = `You pressed ${presses} times. The code counted ${counted}.`; };
  host.replaceChildren(panel(this.title, this.intro, el('button', { class: 'go', style: 'font-size:1rem;padding:8px 18px', onclick: press }, 'Press the button'), slider('Debounce time', 0, 50, 1, db, x => x + ' ms', x => { db = x; draw(); }), el('button', { onclick: () => { presses = 0; counted = 0; trace = []; draw(); } }, 'Reset count'), out, sv)); draw(); return () => { };
} };

W2['transistor-valve'] = { title: 'A transistor is a current valve', intro: '<p>A small base current opens a big collector current, about 1000 times bigger for a TIP120, until the transistor is fully on.</p>', mount(host) {
  let ib = 0.1; const out = el('div'), sv = svgBox(520, 200);
  const draw = () => { const ic = Math.min(ib / 1000 * 1000, 0.35), sat = ib / 1000 * 1000 >= 0.35; const f = ic / 0.35;
    sv.innerHTML = defs() + box(30, 80, 90, 40, 'Arduino pin', { size: 12 }) + arr(120, 100, 200, 100, BLUE) + t(160, 86, CL.fmtI(ib / 1000), { size: 12, fill: BLUE }) + box(200, 60, 80, 80, 'TIP120', { size: 13, bold: 1, fill: '#222', stroke: '#222', tfill: '#fff' }) +
      `<rect x="330" y="${180 - f * 160}" width="50" height="${f * 160}" fill="${COP}"/><rect x="330" y="20" width="50" height="160" fill="none" stroke="${INK}"/>` + t(355, 195, 'motor current', { size: 12 }) + t(440, 100, CL.fmtI(ic), { size: 18, bold: 1, fill: COP }) + circ(470, 50, 22, { fill: '#cfd8dc' }) + t(470, 50, 'M', { bold: 1 });
    out.textContent = sat ? 'Fully on (saturated): more base current doesn\'t help. This is how we use it as a switch.' : 'Partly on: the motor current follows the base current.'; };
  host.replaceChildren(panel(this.title, this.intro, slider('Base current', 0, 1, 0.01, ib, x => (x).toFixed(2) + ' mA', x => { ib = x; draw(); }), sv, el('p', { style: 'font-weight:700' }, out))); draw(); return () => { };
} };

W2['code-stepper'] = { title: 'Step through the code', intro: '<p>Press <b>Step</b> to run one line at a time. Watch the highlighted line, the variables, the clock and the LED.</p>', mount(host) {
  const PROGS = {
    blink: { lines: ['void setup() {', '  pinMode(13, OUTPUT);', '}', 'void loop() {', '  digitalWrite(13, HIGH);', '  delay(1000);', '  digitalWrite(13, LOW);', '  delay(1000);', '}'],
      *run(s) { yield 1; s.mode = 'OUTPUT'; while (true) { yield 4; s.led = 1; yield 5; s.t += 1000; yield 6; s.led = 0; yield 7; s.t += 1000; yield 8; } } },
    vars: { lines: ['int waitTime = 500;', 'void setup() { pinMode(9, OUTPUT); }', 'void loop() {', '  digitalWrite(9, HIGH);', '  delay(waitTime);', '  digitalWrite(9, LOW);', '  delay(waitTime);', '  waitTime = waitTime - 100;', '}'],
      *run(s) { yield 0; s.vars.waitTime = 500; yield 1; while (true) { yield 3; s.led = 1; yield 4; s.t += s.vars.waitTime; yield 5; s.led = 0; yield 6; s.t += s.vars.waitTime; yield 7; s.vars.waitTime = Math.max(0, s.vars.waitTime - 100); yield 8; } } },
    for: { lines: ['void loop() {', '  for (int i = 0; i < 3; i++) {', '    digitalWrite(13, HIGH); delay(200);', '    digitalWrite(13, LOW);  delay(200);', '  }', '  delay(1000);', '}'],
      *run(s) { while (true) { yield 0; s.vars.i = 0; yield 1; while (s.vars.i < 3) { s.led = 1; s.t += 200; yield 2; s.led = 0; s.t += 200; yield 3; s.vars.i++; yield 1; } delete s.vars.i; yield 5; s.t += 1000; yield 6; } } },
    if: { lines: ['void loop() {', '  int b = digitalRead(2);', '  if (b == LOW) {', '    digitalWrite(13, HIGH);', '  } else {', '    digitalWrite(13, LOW);', '  }', '}'],
      *run(s) { while (true) { yield 0; s.vars.b = s.btn ? 'LOW (pressed)' : 'HIGH'; yield 1; yield 2; if (s.btn) { s.led = 1; yield 3; } else { yield 4; s.led = 0; yield 5; } yield 7; } } }
  };
  let prog = 'blink', st, gen, line = -1, timer = null;
  const codeEl = el('pre', { style: 'margin:0;font-family:JetBrains Mono,monospace;font-size:.9rem;background:#FCFDF8;border:1.5px solid #9FB58A;padding:8px;overflow:auto' }), side = el('div', { style: 'font-size:.92rem' }), led = el('div', { style: 'width:44px;height:44px;border-radius:50%;border:3px solid #600;margin:6px 0' });
  const btn = el('label', { style: 'font-weight:700;display:none' }, el('input', { type: 'checkbox', onchange: ev => { st.btn = ev.target.checked; } }), ' button pressed');
  const reset = () => { st = { led: 0, t: 0, vars: {}, mode: 'INPUT', btn: false }; gen = PROGS[prog].run(st); line = -1; btn.style.display = prog === 'if' ? 'block' : 'none'; draw(); };
  const step = () => { line = gen.next().value; draw(); };
  const draw = () => { codeEl.replaceChildren(...PROGS[prog].lines.map((l, i) => el('div', { style: i === line ? 'background:#FBE3B8;font-weight:700' : '' }, l || ' ')));
    led.style.background = st.led ? '#e0241b' : '#3a1010'; led.style.boxShadow = st.led ? '0 0 18px #ff3a2a' : 'none';
    side.replaceChildren(el('div', {}, el('b', {}, 'Clock: '), (st.t / 1000).toFixed(1) + ' s'), el('div', {}, el('b', {}, 'Variables: '), Object.keys(st.vars).length ? Object.entries(st.vars).map(([k, v]) => k + ' = ' + v).join(', ') : 'none'), el('div', {}, el('b', {}, 'LED: '), st.led ? 'on' : 'off'), led, btn); };
  const auto = el('button', { onclick: () => { if (timer) { clearInterval(timer); timer = null; auto.textContent = 'Auto ▶'; } else { timer = setInterval(() => { if (!host.isConnected) { clearInterval(timer); return; } step(); }, 600); auto.textContent = 'Pause'; } } }, 'Auto ▶');
  host.replaceChildren(panel(this.title, this.intro, el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px' }, el('select', { onchange: ev => { prog = ev.target.value; reset(); } }, ...[['blink', 'Blink'], ['vars', 'Variables'], ['for', 'for loop'], ['if', 'if / else']].map(([v, l]) => el('option', { value: v }, l))),
    el('button', { class: 'go', onclick: step }, 'Step'), auto, el('button', { onclick: reset }, 'Reset')), el('div', { style: 'display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:12px' }, codeEl, side)));
  reset(); return () => { if (timer) clearInterval(timer); };
} };
W2['millis-timeline'] = { title: 'delay() vs millis()', intro: '<p>Both sketches blink an LED. Press the button during the blink: which one notices?</p>', mount(host) {
  let raf, t0 = performance.now(); const missed = [0, 0], caught = [0, 0]; const out = el('div', { style: 'font-weight:700;margin-top:8px' }); const leds = [el('div'), el('div')]; leds.forEach(l => l.style.cssText = 'width:50px;height:50px;border-radius:50%;margin:6px auto;border:3px solid #600');
  const anim = () => { if (!host.isConnected) return; raf = requestAnimationFrame(anim); const t = performance.now() - t0, on = Math.floor(t / 1000) % 2 === 0; leds.forEach(l => l.style.background = on ? '#e0241b' : '#3a1010'); };
  const press = () => { const t = performance.now() - t0, inDelay = (t % 1000) > 20; if (inDelay) missed[0]++; else caught[0]++; caught[1]++; out.textContent = `delay() sketch noticed ${caught[0]} of ${caught[0] + missed[0]} presses. millis() sketch noticed ${caught[1]}.`; };
  const col = (title, l, code) => el('div', { style: 'flex:1 1 220px;border:1.5px solid #9FB58A;padding:8px;text-align:center' }, el('b', {}, title), l, el('pre', { style: 'text-align:left;font-size:.75rem;margin:0' }, code));
  host.replaceChildren(panel(this.title, this.intro, el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' }, col('with delay()', leds[0], 'digitalWrite(13, HIGH);\ndelay(1000);   // stuck here\ndigitalWrite(13, LOW);\ndelay(1000);   // and here\ncheckButton();'), col('with millis()', leds[1], 'if (millis() - last >= 1000) {\n  last = millis();\n  ledOn = !ledOn;\n}\ncheckButton(); // every loop')),
    el('button', { class: 'go', style: 'margin-top:10px;font-size:1rem;padding:8px 18px', onclick: press }, 'Press the button'), out)); anim(); return () => cancelAnimationFrame(raf);
} };

for (const [id, w] of Object.entries(W2)) CL.SIMS[id] = { id, kind: 'widget', title: w.title, widget: w };

/* ------------------------------------------------------------ per-lesson diagrams and extra simulations */
CL.LESSON_FIGS = {
  '1.01': 'ipo', '1.02': 'safety', '1.03': 'circuit:first-circuit', '1.04': 'water', '1.05': 'meter-howto', '1.06': 'ohm-triangle', '1.07': 'circuit:series', '1.08': 'circuit:parallel', '1.09': 'symbols', '1.10': 'circuit:blink', '1.11': 'circuit:three-leds', '1.12': 'led-anatomy', '1.13': 'breadboard-inside', '1.14': 'ohm-triangle',
  '2.01': 'variable-box', '2.02': 'for-loop', '2.03': 'pwm-wave', '2.04': 'circuit:rgb-led', '2.05': 'circuit:tone', '2.06': 'array-boxes', '2.07': 'circuit:traffic', '2.08': 'circuit:traffic', '2.09': 'loop-flow', '2.10': 'pwm-wave',
  '3.01': 'circuit:button', '3.02': 'if-flow', '3.03': 'bounce', '3.04': 'serial', '3.05': 'circuit:pot', '3.06': 'map-ranges', '3.07': 'circuit:ldr', '3.08': 'threshold', '3.09': 'circuit:tmp36', '3.10': 'graph-axes', '3.11': 'debug-steps', '3.12': 'circuit:reaction', '3.13': 'circuit:reaction', '3.14': 'debug-steps', '3.15': 'threshold',
  '4.01': 'circuit:servo', '4.02': 'circuit:servo-pot', '4.03': 'millis-timeline', '4.04': 'motor-reverse', '4.05': 'circuit:transistor', '4.06': 'flyback', '4.07': 'circuit:motor-pwm', '4.08': 'mechanisms', '4.09': 'mechanisms', '4.10': 'design-cycle', '4.11': 'test-plan', '4.12': 'millis-timeline', '4.13': 'flyback',
  '5.01': 'function-box', '5.02': 'function-return', '5.03': 'sonar-echo', '5.04': 'accuracy', '5.05': 'library', '5.06': 'circuit:lcd', '5.07': 'circuit:lcd-temp', '5.08': 'csv-flow', '5.09': 'graph-axes', '5.10': 'circuit:parking', '5.11': 'design-cycle', '5.12': 'test-plan', '5.13': 'circuit:lcd-temp', '5.14': 'graph-axes',
  '6.01': 'ipo', '6.02': 'feedback', '6.03': 'design-cycle', '6.04': 'design-cycle', '6.05': 'ipo', '6.06': 'debug-steps', '6.07': 'design-cycle', '6.08': 'test-plan', '6.09': 'debug-steps', '6.10': 'design-cycle', '6.11': 'design-cycle', '6.12': 'test-plan', '6.13': 'debug-steps', '6.14': 'feedback', '6.15': 'test-plan', '6.16': 'ipo', '6.17': 'design-cycle'
};
const EXTRA = {
  '1.03': ['breadboard'], '1.04': ['led-resistor'], '1.06': ['led-resistor'], '1.07': ['series-parallel'], '1.08': ['series-parallel'], '1.10': ['code-stepper'], '1.12': ['resistor-code'], '1.13': ['breadboard', 'resistor-code'], '1.14': ['resistor-code'],
  '2.01': ['code-stepper'], '2.02': ['code-stepper'], '2.09': ['code-stepper'],
  '3.02': ['code-stepper'], '3.03': ['debounce'], '3.05': ['adc-map'], '3.06': ['adc-map'], '3.07': ['divider'], '3.08': ['divider'], '3.14': ['divider'], '3.15': ['adc-map'],
  '4.01': ['servo-pulse'], '4.02': ['adc-map'], '4.03': ['millis-timeline'], '4.05': ['transistor-valve'], '4.07': ['transistor-valve'], '4.12': ['servo-pulse', 'millis-timeline'], '4.13': ['transistor-valve'],
  '5.03': ['sonar-echo'], '5.13': ['sonar-echo'], '6.03': ['led-resistor']
};
for (const [k, list] of Object.entries(EXTRA)) { const cur = CL.LESSON_SIMS[k] || []; CL.LESSON_SIMS[k] = cur.concat(list.filter(x => !cur.includes(x))); }

})(typeof window !== 'undefined' ? window : globalThis);
