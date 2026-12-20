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
