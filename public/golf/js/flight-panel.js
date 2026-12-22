// The working instruments of a flown aircraft. aircraft-cockpit.js models the cockpit; this prints its dial faces once,
// turns the hands every frame, and redraws the glass displays of the jets and airliners a dozen times a second. The same
// figures as the flight strip: miles an hour, feet above the field, degrees.
import * as THREE from 'three';
import { GLASS, HAND, SHEET } from './aircraft-cockpit.js';
import { PART } from './aircraft-geo.js';

const tau = Math.PI * 2, deg = Math.PI / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const MPH = 2.237, FEET = 3.281;
const white = '#eceae4', dim = '#9ba0a2', amber = '#ff9d3a', green = '#58d86a', cyan = '#6fd0e6', magenta = '#e58ae0', red = '#e2463a', yellow = '#e8c53c';

/** Where a dial's hand points (radians clockwise from the top) for a reading. */
export const DIALS = Object.freeze({
  airspeed: (mph) => clamp(mph, 0, 208) / 200 * 320 * deg,
  climb: (fpm) => (-90 + clamp(fpm / 2000, -1, 1) * 172) * deg,
  rpm: (n) => (-120 + (clamp(n, 0, 3500) / 3500) * 240) * deg,
});

const mono = 'ui-monospace, Menlo, Consolas, monospace', sans = 'system-ui, "Helvetica Neue", Arial, sans-serif';
function text(c, s, x, y, size, colour = white, align = 'center', face = sans, bold = true) {
  c.fillStyle = colour; c.textAlign = align; c.textBaseline = 'middle';
  c.font = `${bold ? 'bold ' : ''}${size}px ${face}`;
  c.fillText(s, x, y);
}
function tick(c, a, r0, r1, w, colour = white) {
  c.strokeStyle = colour; c.lineWidth = w; c.beginPath();
  c.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0); c.lineTo(Math.sin(a) * r1, -Math.cos(a) * r1); c.stroke();
}
function band(c, a0, a1, r, w, colour) { c.strokeStyle = colour; c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, a0 - Math.PI / 2, a1 - Math.PI / 2); c.stroke(); }

/** The dial sheet of N5807R (cells and strips as aircraft-cockpit.js SHEET lays them out). */
function printDials() {
  const canvas = document.createElement('canvas'), S = 1024, D = DIALS;
  canvas.width = canvas.height = S;
  const c = canvas.getContext('2d');
  c.fillStyle = '#0d0f10'; c.fillRect(0, 0, S, S);
  const cell = (n, draw) => { c.save(); c.translate((n % 4) * 256 + 128, (n >> 2) * 256 + 128); c.beginPath(); c.rect(-128, -128, 256, 256); c.clip(); draw(); c.restore(); };
  const round = (step, n, a, long, r = 116) => { for (let i = 0; i <= n; i++) tick(c, a(i * step), i % long ? r - 11 : r - 19, r, i % long ? 2.4 : 4); };
  cell(SHEET.ASI, () => {
    band(c, D.airspeed(38), D.airspeed(98), 88, 7, white); band(c, D.airspeed(50), D.airspeed(146), 98, 9, green); band(c, D.airspeed(146), D.airspeed(182), 98, 9, yellow);
    for (let v = 20; v <= 200; v += 10) tick(c, D.airspeed(v), v % 20 ? 103 : 94, 117, v % 20 ? 2.6 : 4);
    tick(c, D.airspeed(182), 88, 118, 6, red);
    for (let v = 40; v <= 200; v += 20) text(c, String(v), Math.sin(D.airspeed(v)) * 70, -Math.cos(D.airspeed(v)) * 70, 25);
    text(c, 'AIRSPEED', 0, -32, 14); text(c, 'MPH', 0, 34, 15);
  });
  cell(SHEET.ALT, () => {
    round(1, 50, (v) => (v / 50) * tau, 5);
    for (let i = 0; i < 10; i++) text(c, String(i), Math.sin((i / 10) * tau) * 78, -Math.cos((i / 10) * tau) * 78, 34);
    text(c, 'ALT', -30, -26, 14); text(c, '100 FT', 0, 36, 13); text(c, 'ABOVE FIELD', 0, 52, 10, dim);
  });
  cell(SHEET.TURN, () => {
    for (const s of [-1, 1]) { tick(c, s * 90 * deg, 88, 114, 6); tick(c, s * 110 * deg, 88, 114, 6); }
    text(c, 'L', -84, 62, 18); text(c, 'R', 84, 62, 18); text(c, '2 MIN', 0, 100, 14); text(c, 'TURN', 0, -62, 15); text(c, 'NO PITCH', 0, -46, 9, dim);
    c.fillStyle = '#d8d6cc'; c.beginPath(); c.roundRect(-52, 47, 104, 27, 12); c.fill();
    c.strokeStyle = '#1a1c1d'; c.lineWidth = 2.5; for (const x of [-13.5, 13.5]) { c.beginPath(); c.moveTo(x, 47); c.lineTo(x, 74); c.stroke(); }
  });
  cell(SHEET.CARD, () => {
    c.fillStyle = '#121415'; c.beginPath(); c.arc(0, 0, 126, 0, tau); c.fill();
    for (let v = 0; v < 360; v += 5) tick(c, v * deg, v % 10 ? 111 : 102, 124, v % 10 ? 2 : 3.4);
    for (let v = 0; v < 360; v += 30) { c.save(); c.rotate(v * deg); text(c, { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[v] ?? String(v / 10), 0, -82, v % 90 ? 27 : 32); c.restore(); }
  });
  cell(SHEET.RING, () => { c.fillStyle = '#17191a'; c.beginPath(); c.arc(0, 0, 126, 0, tau); c.fill(); for (let v = 0; v < 360; v += 45) tick(c, v * deg, 113, 125, 5, v ? white : amber); });
  cell(SHEET.VSI, () => {
    for (let v = -20; v <= 20; v++) tick(c, D.climb(v * 100), v % 5 ? 104 : 94, 116, v % 5 ? 2.2 : 4);
    for (const v of [5, 10, 15, 20]) for (const s of v === 20 ? [1] : [-1, 1]) { const a = D.climb(s * v * 100); text(c, String(v), Math.sin(a) * 74, -Math.cos(a) * 74, 24); }
    text(c, '0', -72, 0, 24); text(c, 'UP', -36, -26, 13); text(c, 'DOWN', -34, 26, 13); text(c, 'CLIMB', 26, -14, 13); text(c, '100 FT/MIN', 22, 14, 10);
  });
  cell(SHEET.TACH, () => {
    band(c, D.rpm(2100), D.rpm(2700), 101, 10, green); tick(c, D.rpm(2700), 88, 118, 7, red);
    for (let v = 0; v <= 35; v++) tick(c, D.rpm(v * 100), v % 5 ? 105 : 96, 117, v % 5 ? 2.2 : 4);
    for (let v = 0; v <= 35; v += 5) text(c, String(v), Math.sin(D.rpm(v * 100)) * 74, -Math.cos(D.rpm(v * 100)) * 74, 25);
    text(c, 'RPM × 100', 0, -30, 14);
    c.fillStyle = '#000'; c.fillRect(-39, 64, 78, 24); text(c, '4182.6', 0, 77, 18, white, 'center', mono);
  });
  const pair = (n, top, bottom, l, r, lv, rv) => cell(n, () => {
    for (const [s, name, v] of [[-1, l, lv], [1, r, rv]]) {
      c.save(); c.translate(s * 84, 0);
      const at = (k) => (s < 0 ? 1 : -1) * (128 - 76 * k) * deg; // each needle swings along its own side
      for (let i = 0; i <= 4; i++) { const a = at(i / 4); tick(c, a, 74, i % 2 ? 84 : 92, 4, i ? white : red); }
      tick(c, at(v), 6, 82, 5);
      c.fillStyle = '#26292b'; c.beginPath(); c.arc(0, 0, 13, 0, tau); c.fill();
      c.restore();
      text(c, name, s * 62, -76, 17);
    }
    text(c, top, 0, -100, 17); text(c, bottom, 0, 100, 14, dim);
  });
  pair(SHEET.FUEL, 'FUEL QTY', 'GALLONS', 'LEFT', 'RIGHT', 0.78, 0.71);
  pair(SHEET.OIL, 'OIL', 'TEMP · PSI', 'TEMP', 'PRESS', 0.52, 0.63);
  // five radio faces, 512 x 40 each
  const RADIOS = [['COM 1', '122.80', '121.50'], ['NAV 1', '110.40', '108.20'], ['COM 2', '118.07', '122.80'], ['ADF', '1010', '00:42'], ['XPDR', '1200', 'ALT']];
  RADIOS.forEach(([name, a, b], i) => {
    const y = 768 + i * 40;
    c.fillStyle = '#17191b'; c.fillRect(0, y, 512, 39);
    c.fillStyle = '#080303'; c.fillRect(110, y + 5, 132, 29); c.fillRect(262, y + 5, 132, 29);
    text(c, name, 78, y + 20, 13, dim); text(c, a, 176, y + 21, 25, '#ff7a35', 'center', mono); text(c, b, 328, y + 21, 25, '#ff7a35', 'center', mono);
  });
  // the compass drum, and flat spots of white and orange for the hands
  c.fillStyle = '#101214'; c.fillRect(0, 974, S, 50);
  for (let v = 0; v < 360; v += 10) {
    const x = ((v + 5) / 360) * S; // seen from behind, the figures run the other way round
    c.fillStyle = white; c.fillRect(x - 1.6, v % 30 ? 1008 : 1002, 3.2, 20);
    if (v % 30 === 0) text(c, { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[v] ?? String(v / 10), x, 988, 25);
  }
  c.fillStyle = '#f4f2ea'; c.fillRect(975, 915, 49, 50); c.fillStyle = '#f07a1e'; c.fillRect(925, 915, 49, 50);
  return sheet(canvas, true);
}
function sheet(canvas, still) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = still;
  t.minFilter = still ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.anisotropy = still ? 4 : 1;
  t.name = still ? 'dial faces' : 'cockpit displays';
  return t;
}
let dials = null; // one sheet for as long as the game runs

/** The displays: flight picture, moving map, engines, head-up figures. */
class Displays {
  constructor(spec) {
    this.spec = spec;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024; this.canvas.height = 256;
    this.c = this.canvas.getContext('2d', { willReadFrequently: true }); // drawn small and often, then sent to the GPU
    this.texture = sheet(this.canvas, false);
    this.wait = 0; this.turn = 0;
  }
  update(dt, f, view) {
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = view.slow ? 0.16 : 0.08;
    this.cell(GLASS.FLIGHT, () => this.flight(f));
    if (this.spec.id === 'falcon' || this.spec.id === 'dart') this.cell(GLASS.HUD, () => this.hud(f));
    this.cell((this.turn ^= 1) ? GLASS.MAP : GLASS.ENGINE, () => (this.turn ? this.map(f, view) : this.engines(f, view)));
    this.texture.needsUpdate = true;
  }
  cell(n, draw) {
    const { c } = this;
    c.save(); c.translate(n * 256, 0); c.beginPath(); c.rect(0, 0, 256, 256); c.clip();
    c.fillStyle = n === GLASS.HUD ? '#000' : '#05070a'; c.fillRect(0, 0, 256, 256);
    draw(); c.restore();
  }
  flight(f) {
    const { c } = this, mph = f.speed * MPH, ft = f.altitude * FEET, px = 3.4;
    c.save(); c.beginPath(); c.roundRect(58, 24, 138, 170, 16); c.clip();
    c.translate(127, 109); c.rotate(-f.bank); c.translate(0, (f.pitch / deg) * px);
    c.fillStyle = '#2b74b8'; c.fillRect(-220, -400, 440, 400); c.fillStyle = '#7a4a22'; c.fillRect(-220, 0, 440, 400);
    c.fillStyle = white; c.fillRect(-220, -1, 440, 2);
    for (let p = -40; p <= 40; p += 5) if (p) { const w = p % 10 ? 13 : 27; c.fillRect(-w, -p * px - 0.75, w * 2, 1.5); if (!(p % 10)) { text(c, String(Math.abs(p)), -w - 11, -p * px, 10); text(c, String(Math.abs(p)), w + 11, -p * px, 10); } }
    c.restore();
    c.save(); c.translate(127, 109);
    c.strokeStyle = '#0a0a0a'; c.lineWidth = 7; const wings = () => { c.beginPath(); c.moveTo(-52, 0); c.lineTo(-24, 0); c.lineTo(-24, 8); c.moveTo(52, 0); c.lineTo(24, 0); c.lineTo(24, 8); c.stroke(); };
    wings(); c.strokeStyle = yellow; c.lineWidth = 4; wings(); c.fillStyle = yellow; c.fillRect(-2.5, -2.5, 5, 5);
    for (const a of [-45, -30, -20, -10, 0, 10, 20, 30, 45]) tick(c, a * deg, 70, a % 30 ? 76 : 81, 2);
    c.rotate(-clamp(f.bank, -1, 1)); c.fillStyle = yellow; c.beginPath(); c.moveTo(0, -69); c.lineTo(-6, -58); c.lineTo(6, -58); c.fill();
    c.restore();
    this.tape(0, 52, mph, 10, 20, 1); this.tape(204, 52, ft, 100, 200, -1);
    text(c, 'MPH', 26, 13, 12, cyan); text(c, 'FT', 230, 13, 12, cyan);
    const climb = (f.climb ?? 0) * FEET * 60;
    c.fillStyle = green; c.fillRect(199, 109, 4, -clamp(climb / 2000, -1, 1) * 80);
    const h = ((f.heading / deg) % 360 + 360) % 360; // heading strip
    c.save(); c.beginPath(); c.rect(58, 200, 138, 34); c.clip(); c.fillStyle = '#15191d'; c.fillRect(58, 200, 138, 34);
    for (let v = Math.ceil((h - 32) / 5) * 5; v < h + 32; v += 5) { const x = 127 + (v - h) * 2.4; c.fillStyle = white; c.fillRect(x - 0.7, 200, 1.4, v % 10 ? 5 : 9); if (v % 30 === 0 || (v % 10 === 0 && Math.abs(v - h) > 9)) text(c, String((v / 10 + 36) % 36), x, 219, 12); }
    c.restore();
    c.fillStyle = '#05070a'; c.fillRect(108, 210, 38, 20); c.strokeStyle = white; c.lineWidth = 1.5; c.strokeRect(108, 210, 38, 20); text(c, String(Math.round(h) % 360).padStart(3, '0'), 127, 221, 15);
    text(c, f.phase === 'final' ? 'APPROACH' : f.assist ? 'LAND ASSIST' : f.altitude > 0.3 ? 'FLT' : 'GROUND', 127, 12, 13, f.phase === 'final' ? green : white);
  }
  tape(x, w, v, minor, major, side) {
    const { c } = this, y = 109, px = 1.9 * (10 / minor);
    c.save(); c.beginPath(); c.rect(x, 24, w, 170); c.clip(); c.fillStyle = '#15191d'; c.fillRect(x, 24, w, 170);
    for (let k = Math.ceil((v - 48 * (minor / 10)) / minor) * minor; k < v + 48 * (minor / 10); k += minor) {
      if (k < 0) continue;
      const at = y - (k - v) * px, edge = side > 0 ? x + w : x;
      c.fillStyle = white; c.fillRect(edge - (side > 0 ? 7 : 0), at - 0.75, 7, 1.5);
      if (k % major === 0) text(c, String(k), side > 0 ? x + w - 11 : x + 11, at, 13, white, side > 0 ? 'right' : 'left');
    }
    c.restore();
    c.fillStyle = '#000'; c.fillRect(x, y - 13, w, 26); c.strokeStyle = white; c.lineWidth = 1.5; c.strokeRect(x + 0.75, y - 13, w - 1.5, 26);
    text(c, String(Math.max(0, Math.round(v))), x + w / 2, y + 1, 19, white, 'center', sans);
  }
  map(f, { places = [], field = null }) {
    const { c } = this, scale = f.altitude > 60 || !field ? 0.022 : 0.05;
    c.save(); c.translate(128, 158); c.rotate(-f.heading);
    const at = (x, z) => [(x - f.x) * scale, (z - f.z) * scale];
    if (field) { c.strokeStyle = white; c.lineWidth = 5; c.beginPath(); c.moveTo(...at(...field[0])); c.lineTo(...at(...field[1])); c.stroke(); c.strokeStyle = '#4a5158'; c.lineWidth = 1; c.setLineDash([5, 5]); c.beginPath(); const [ax, az] = field[0], [bx, bz] = field[1]; c.moveTo(...at(ax * 4 - bx * 3, az * 4 - bz * 3)); c.lineTo(...at(bx * 4 - ax * 3, bz * 4 - az * 3)); c.stroke(); c.setLineDash([]); }
    // the nearest places first; a name that would run over another leaves only its mark
    const near = places.map(([x, z, name]) => { const [u, v] = at(x, z), co = Math.cos(f.heading), si = Math.sin(f.heading); return { u, v, name, d: Math.hypot(u, v), x: u * co + v * si, y: v * co - u * si }; }).filter((q) => q.d < 105).sort((a, b) => a.d - b.d), named = [];
    for (const q of near) {
      const free = named.length < 6 && q.y > -100 && !named.some((o) => Math.abs(o.y - q.y) < 12 && Math.abs(o.x - q.x) < 92);
      c.save(); c.translate(q.u, q.v); c.rotate(f.heading);
      c.strokeStyle = cyan; c.lineWidth = 1.5; c.strokeRect(-2.5, -2.5, 5, 5);
      if (free) { named.push(q); text(c, q.name.slice(0, 16), 7, 0, 10, cyan, 'left'); }
      c.restore();
    }
    c.strokeStyle = white; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 112, 0, tau); c.stroke();
    for (let v = 0; v < 360; v += 10) tick(c, v * deg, v % 30 ? 106 : 101, 112, 1.6);
    for (let v = 0; v < 360; v += 30) { c.save(); c.rotate(v * deg); text(c, { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[v] ?? String(v / 10), 0, -92, 15); c.restore(); }
    c.strokeStyle = '#59636b'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, 56, 0, tau); c.stroke();
    c.restore();
    c.strokeStyle = magenta; c.lineWidth = 2; c.beginPath(); c.moveTo(128, 46); c.lineTo(128, 142); c.stroke();
    c.strokeStyle = yellow; c.lineWidth = 3.5; c.beginPath(); c.moveTo(128, 146); c.lineTo(128, 173); c.moveTo(115, 157); c.lineTo(141, 157); c.moveTo(121, 170); c.lineTo(135, 170); c.stroke();
    c.fillStyle = '#05070a'; c.fillRect(0, 0, 256, 26);
    text(c, `${String(Math.round(((f.heading / deg) % 360 + 360) % 360) % 360).padStart(3, '0')}°`, 128, 14, 19); text(c, `${(56 / scale / 1609).toFixed(1)} MI`, 250, 14, 12, cyan, 'right'); text(c, `GS ${Math.round(f.speed * MPH)}`, 6, 14, 13, white, 'left');
  }
  engines(f, { rig }) {
    const { c } = this, n = { jumbo: 4, cargo: 4, wing: 4 }[this.spec.id] ?? 2, on = f.engine ?? 1, run = clamp(0.21 * on + 0.8 * (f.power ?? 0), 0, 1.02), t = performance.now() / 1000;
    const w = 256 / n, r = Math.min(34, w * 0.4);
    text(c, this.spec.prop ? 'TORQUE %' : 'N1 %', 128, 10, 11, cyan); text(c, this.spec.prop ? 'ITT °C' : 'EGT °C', 128, 96, 11, cyan);
    for (let i = 0; i < n; i++) {
      const wobble = on > 0.3 ? 0.004 * Math.sin(t * 1.7 + i * 2.1) : 0, v = clamp(run + wobble + (i % 2 ? 0.004 : 0), 0, 1.05);
      c.save(); c.translate(w * (i + 0.5), 56); band(c, -120 * deg, 90 * deg, r, 3, dim); band(c, 90 * deg, 112 * deg, r, 4, red); band(c, -120 * deg, (-120 + 210 * v) * deg, r - 6, 7, v > 1 ? amber : '#5d6870'); tick(c, (-120 + 210 * v) * deg, 0, r, 2.5); c.restore();
      c.fillStyle = '#000'; c.fillRect(w * (i + 0.5) - 1, 58, r + 3, 17); text(c, (v * 100).toFixed(1), w * (i + 0.5) + r, 67, n > 2 ? 12 : 14, green, 'right');
      const egt = Math.round((on > 0.2 ? 340 : 28) + 420 * v * Math.min(1, on * 1.4)); text(c, String(egt), w * (i + 0.5), 112, n > 2 ? 14 : 16, green);
      text(c, (v * 7.9 * (n > 2 ? 0.8 : 1)).toFixed(1), w * (i + 0.5), 146, 13, green);
    }
    text(c, 'FUEL FLOW', 128, 130, 11, cyan);
    c.strokeStyle = '#38424a'; c.lineWidth = 1.5; c.strokeRect(4, 164, 248, 88);
    const flap = Math.round((rig?.flap ?? 0) * 30), gear = rig?.gear ?? 1;
    text(c, 'FLAPS', 14, 180, 12, cyan, 'left'); text(c, `${flap}°`, 116, 180, 16, flap ? green : white, 'right');
    text(c, 'GEAR', 140, 180, 12, cyan, 'left');
    for (const [x, y] of [[212, 175], [200, 190], [224, 190]]) { c.fillStyle = gear > 0.98 ? green : gear < 0.02 ? '#2b3237' : amber; c.fillRect(x - 5, y - 5, 10, 10); }
    text(c, 'FUEL', 14, 208, 12, cyan, 'left'); text(c, `${Math.round(9400 * (1 - Math.min(0.5, (f.elapsed ?? 0) / 7200))).toLocaleString('en-US')} LB`, 116, 208, 14, green, 'right');
    text(c, 'HYD', 140, 208, 12, cyan, 'left'); text(c, on > 0.2 ? '3000' : '0', 240, 208, 14, on > 0.2 ? green : amber, 'right');
    const note = f.phase === 'start' ? ['ENGINE START', amber] : gear > 0.05 && gear < 0.95 ? ['GEAR IN TRANSIT', amber] : f.phase === 'final' && gear > 0.98 && flap > 20 ? ['LANDING CHECKS COMPLETE', green] : ['ALL SYSTEMS NORMAL', white];
    text(c, note[0], 14, 236, 13, note[1], 'left');
  }
  hud(f) { // figures only: the pitch ladder is drawn by the glass itself, in step with every frame
    const { c } = this, h = ((f.heading / deg) % 360 + 360) % 360, ink = '#fff';
    c.strokeStyle = ink; c.lineWidth = 2; c.strokeRect(4, 114, 52, 26); c.strokeRect(200, 114, 52, 26);
    text(c, String(Math.round(f.speed * MPH)), 30, 128, 18, ink, 'center', mono); text(c, String(Math.max(0, Math.round(f.altitude * FEET))), 226, 128, 18, ink, 'center', mono);
    for (let v = Math.ceil((h - 14) / 5) * 5; v < h + 14; v += 5) { const x = 128 + (v - h) * 6; c.fillStyle = ink; c.fillRect(x - 1, 20, 2, v % 10 ? 5 : 9); if (v % 10 === 0) text(c, String((v / 10 + 36) % 36).padStart(2, '0'), x, 10, 13, ink, 'center', mono); }
    c.beginPath(); c.moveTo(128, 32); c.lineTo(123, 40); c.lineTo(133, 40); c.closePath(); c.stroke();
    text(c, `${(1 / Math.max(0.3, Math.cos(f.bank))).toFixed(1)} G`, 8, 168, 14, ink, 'left', mono); text(c, `${Math.round((f.power ?? 0) * 100)} %`, 248, 168, 14, ink, 'right', mono);
    if (f.phase === 'final') text(c, 'LAND', 128, 236, 15, ink, 'center', mono);
    c.lineWidth = 2.2; c.beginPath(); c.arc(128, 128, 7, 0, tau); c.moveTo(121, 128); c.lineTo(107, 128); c.moveTo(135, 128); c.lineTo(149, 128); c.moveTo(128, 121); c.lineTo(128, 112); c.stroke();
  }
  dispose() { this.texture.dispose(); }
}

/** The instruments of one flown aircraft: call update every frame the pilot is in the seat. */
export class FlightPanel {
  constructor(model) {
    this.model = model;
    this.family = model.spec.id === 'sky';
    this.glass = this.family ? null : new Displays(model.spec);
    model.state.uArt.value = this.family ? (dials ??= printDials()) : this.glass.texture;
    this.slow = { climb: 0, turn: 0, slip: 0, card: 0, speed: 0 };
    this.fresh = true;
  }
  /** f: the flight state; view: { places, field, still, slow }. */
  update(dt, f, view = {}) {
    const { rig, state } = this.model, s = this.slow, H = (n) => PART.NEEDLE + n, k = (rate) => (this.fresh ? 1 : 1 - Math.exp(-rate * dt));
    s.climb += ((f.climb ?? 0) * FEET * 60 - s.climb) * k(2.2); // these three lag, as the real ones do
    const rate = f.speed > 8 ? (9.81 * Math.tan(clamp(f.bank, -1.1, 1.1))) / f.speed : 0; // the turn a bank gives
    s.turn += (clamp(rate / (3 * deg), -2, 2) - s.turn) * k(4);
    s.slip += (clamp((f.stick?.[0] ?? 0) * 0.35 - f.bank * 0.12, -1, 1) - s.slip) * k(3);
    s.speed += (f.speed * MPH - s.speed) * k(7);
    s.card += Math.atan2(Math.sin(f.heading - s.card), Math.cos(f.heading - s.card)) * k(5);
    this.fresh = false;
    state.uAtt.value.set(f.pitch, f.bank, s.slip, view.night > 0.5 ? 0.5 : 0.95);
    if (this.family) {
      const ft = Math.max(0, f.altitude * FEET), on = f.engine ?? 1;
      rig.hand(H(HAND.ASI), DIALS.airspeed(s.speed)); rig.hand(H(HAND.ALT), (ft / 1000) * tau); rig.hand(H(HAND.ALT_K), (ft / 10000) * tau);
      rig.hand(H(HAND.VSI), DIALS.climb(s.climb)); rig.hand(H(HAND.CARD), -f.heading); rig.hand(H(HAND.COMPASS), s.card);
      rig.hand(H(HAND.TURN), clamp(s.turn, -1.7, 1.7) * 20 * deg); rig.hand(H(HAND.BALL), 0, s.slip * 0.016);
      rig.hand(H(HAND.TACH), DIALS.rpm(on > 0.3 ? 720 + 1960 * clamp(f.power ?? 0, 0, 1) : (f.power ?? 0) * 900));
      rig.hand(PART.LEVER, 0, 0, -0.055 * clamp(f.power ?? 0, 0, 1));
    } else {
      rig.hand(PART.LEVER, (0.42 - 0.95 * clamp(f.power ?? 0, 0, 1)));
      this.glass.update(dt, f, { ...view, rig });
    }
    rig.yokes();
  }
  dispose() {
    this.glass?.dispose();
    this.model.state.uArt.value = this.model.blank;
  }
}
