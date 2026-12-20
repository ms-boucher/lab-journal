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
