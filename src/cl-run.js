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
