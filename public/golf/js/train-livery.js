// Weathering, graffiti and reporting marks for the rolling stock, in one 2048 x 2048 atlas.
// - 48 side "skins" (512 x 128, a whole car side from the side sill to the roof line): road dust and grime, rust
//   streaks running down from seams and the roof edge, chalky faded panels, patched-out old marks, and on about a third
//   of them graffiti: abstract bubble pieces, throw-ups and scrawled tags drawn from shapes, never letters or words.
// - 64 reporting-mark plates (256 x 64): generic letters only (consonants plus a private-owner X, checked against a
//   list of real marks), a car number and the usual capacity stencils.
// wearOf(car) picks a skin per side, a mark plate and a paint fade from the car's own random grime value, so a car
// looks the same on every client without touching the consist's random sequence.
import * as THREE from 'three';
import { seeded } from './train-consist.js';

export const ATLAS = 2048;
export const SKINS = 48, SKIN_W = 512, SKIN_H = 128, SKIN_COLS = 4;
export const MARKS = 64, MARK_W = 256, MARK_H = 64, MARK_COLS = 8, MARK_TOP = SKIN_H * (SKINS / SKIN_COLS);

// Marks of real owners and railroads (and a few words) that random letters must never spell.
const REAL = new Set(['TTX', 'TTGX', 'GATX', 'UTLX', 'PROX', 'TILX', 'ACFX', 'CEFX', 'TBOX', 'NAHX', 'GACX', 'DPRX', 'FURX', 'ADMX',
  'CRDX', 'MWCX', 'RBOX', 'SHPX', 'UTCX', 'BNSF', 'CSXT', 'KCSM', 'CPRS', 'DMIR', 'NS', 'UP', 'CN', 'CP', 'KCS', 'DME', 'SOO', 'IC',
  'GLNX', 'PLMX', 'TCMX', 'CTCX', 'DJJX', 'WRWK', 'SCRF', 'TPBX', 'CRLX', 'BKTY', 'XTRX', 'FTTX', 'ETTX', 'BTTX', 'DTTX', 'MCHX',
  'NATX', 'ARMN', 'TXGN', 'CGWX', 'PSPX', 'SBVX', 'GPLX', 'JLCX', 'MDDX', 'NKCX', 'ECUX', 'ELGX']);
const CONSONANTS = 'BCDFGHJKLMNPQRSTVWZ';

/** Generic reporting letters for mark plate k (deterministic). */
export function markLetters(k) {
  const rng = seeded(0x51ab + k * 7919);
  for (;;) {
    const n = rng() < 0.7 ? 3 : 2;
    let s = '';
    for (let i = 0; i < n; i++) s += CONSONANTS[Math.floor(rng() * CONSONANTS.length)];
    s += 'X';
    if (!REAL.has(s)) return s;
  }
}

/**
 * Per-car wear from its grime value: skin tiles for the right and left sides (or -1), mark plate (or -1), paint fade.
 * @param {{type:string, grime:number}} car
 */
export function wearOf(car) {
  const rng = seeded(Math.floor((car.grime ?? 0.5) * 4294967295) ^ 0x7a3f);
  const type = car.type;
  // Skins 0-11 light, 12-27 rusty, 28-47 heavy (graffiti on 28-43).
  const light = () => Math.floor(rng() * 12), rusty = () => 12 + Math.floor(rng() * 16), heavy = () => 28 + Math.floor(rng() * 20);
  const pick = () => {
    if (type === 'loco') return light();
    const r = rng();
    if (type === 'gondola') return r < 0.55 ? rusty() : heavy();
    if (type === 'autorack' || type === 'well') return r < 0.6 ? light() : r < 0.92 ? rusty() : heavy();
    return r < 0.3 ? light() : r < 0.62 ? rusty() : heavy();
  };
  const right = pick(), left = rng() < 0.25 ? right : pick();
  const mark = type === 'well' ? -1 : Math.floor(rng() * MARKS);
  const fade = type === 'loco' ? 0.05 + rng() * 0.12 : rng() * rng() * 0.55;
  return { right, left, mark, fade };
}

/** Mark placement on a car side: [height of the plate's foot, plate width (m), centre]: + viewer's-left frame, - car frame. */
export function markSpot(car) {
  const L = car.length;
  switch (car.type) {
    case 'loco': return [3.05, -1.15, 6.9]; // road number under the cab window
    case 'boxcar': return [2.55, 2.6, -(L / 2 - 2.1)];
    case 'hopper': return [2.75, 2.6, -(L / 2 - 2.4)];
    case 'tank': return [2.25, 2.4, -(L / 2 - 3.6)];
    case 'gondola': return [1.5, 2.3, -(L / 2 - 2.0)];
    case 'autorack': return [1.25, 2.4, -(L / 2 - 2.4)];
    default: return [0, 0, 0];
  }
}

// ---------- painting ----------

const SPRAY = ['#e8453c', '#f2a81d', '#f5e04b', '#3fb6e8', '#2e5fd6', '#8a3fd1', '#e85fb0', '#4cd07d', '#1f9e6e', '#ffffff', '#c7c9cc', '#f06a1f'];

function rustStreaks(ctx, x0, y0, w, h, rng, amount) {
  const n = Math.round(amount * (18 + rng() * 40));
  for (let i = 0; i < n; i++) {
    const x = x0 + rng() * w, top = y0 + (rng() < 0.6 ? rng() * h * 0.12 : rng() * h * 0.7);
    const len = h * (0.15 + rng() * 0.75), width = 1 + rng() * (rng() < 0.2 ? 6 : 2.5);
    const g = ctx.createLinearGradient(0, top, 0, Math.min(y0 + h, top + len));
    const a = 0.18 + rng() * 0.45 * amount;
    g.addColorStop(0, `rgba(${118 + rng() * 30 | 0},${58 + rng() * 20 | 0},${28 + rng() * 14 | 0},${a})`);
    g.addColorStop(1, 'rgba(110,60,32,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, top, width, len);
  }
  // Rust blooms along the seams and sill.
  for (let i = 0; i < n * 0.6; i++) {
    const x = x0 + rng() * w, y = rng() < 0.5 ? y0 + h * (0.92 + rng() * 0.08) : y0 + rng() * h;
    const r = 2 + rng() * 9 * amount;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(105,52,26,${0.25 + 0.4 * amount})`);
    g.addColorStop(1, 'rgba(105,52,26,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function grime(ctx, x0, y0, w, h, rng, amount) {
  // Road dust thrown up from the trucks, heaviest low down and at the ends.
  let g = ctx.createLinearGradient(0, y0 + h, 0, y0);
  g.addColorStop(0, `rgba(72,62,50,${0.35 + 0.35 * amount})`);
  g.addColorStop(0.35, `rgba(92,82,68,${0.12 + 0.2 * amount})`);
  g.addColorStop(1, 'rgba(92,82,68,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, w, h);
  for (const end of [0, 1]) {
    g = ctx.createLinearGradient(x0 + end * w, 0, x0 + w * (end ? 0.82 : 0.18), 0);
    g.addColorStop(0, `rgba(60,52,44,${0.25 * amount + 0.1})`);
    g.addColorStop(1, 'rgba(60,52,44,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, w, h);
  }
  // Rain-washed vertical dirt and the dark roof edge.
  for (let i = 0; i < 60 * amount; i++) {
    const x = x0 + rng() * w;
    ctx.fillStyle = `rgba(50,46,40,${0.05 + rng() * 0.12})`;
    ctx.fillRect(x, y0, 1 + rng() * 3, h * (0.2 + rng() * 0.8));
  }
  g = ctx.createLinearGradient(0, y0, 0, y0 + h * 0.12);
  g.addColorStop(0, `rgba(40,36,32,${0.3 * amount + 0.1})`);
  g.addColorStop(1, 'rgba(40,36,32,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, w, h * 0.12);
}

function fadePatches(ctx, x0, y0, w, h, rng) {
  // Sun-chalked panels and fresh-paint patches over old marks.
  for (let i = 0; i < 2 + rng() * 4; i++) {
    const pw = w * (0.08 + rng() * 0.25), ph = h * (0.2 + rng() * 0.6);
    const x = x0 + rng() * (w - pw), y = y0 + rng() * (h - ph);
    ctx.fillStyle = rng() < 0.6 ? `rgba(225,220,205,${0.08 + rng() * 0.14})` : `rgba(30,28,26,${0.12 + rng() * 0.2})`;
    ctx.fillRect(x, y, pw, ph);
  }
}

/** One abstract bubble "piece": shapes that read as graffiti without spelling anything. */
function piece(ctx, cx, cy, w, h, rng) {
  const fill = SPRAY[Math.floor(rng() * SPRAY.length)];
  let fill2 = SPRAY[Math.floor(rng() * SPRAY.length)];
  if (fill2 === fill) fill2 = '#ffffff';
  const outline = rng() < 0.7 ? '#111111' : '#f4f4f4';
  const count = 3 + Math.floor(rng() * 4), gw = w / count;
  const blobs = [];
  for (let i = 0; i < count; i++) {
    const gx = cx - w / 2 + gw * (i + 0.5) + (rng() - 0.5) * gw * 0.2, gy = cy + (rng() - 0.5) * h * 0.18;
    const pts = [], k = 6 + Math.floor(rng() * 4), tilt = (rng() - 0.5) * 0.5;
    for (let j = 0; j < k; j++) {
      const a = (j / k) * Math.PI * 2 + rng() * 0.4;
      const rx = gw * (0.42 + rng() * 0.25), ry = h * (0.32 + rng() * 0.22);
      pts.push([gx + Math.cos(a + tilt) * rx, gy + Math.sin(a) * ry]);
    }
    blobs.push(pts);
  }
  const path = (pts, grow = 0) => {
    ctx.beginPath();
    const n = pts.length, c = pts.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]);
    const g = (p) => [p[0] + (p[0] - c[0]) * grow, p[1] + (p[1] - c[1]) * grow];
    const m = (i) => { const p = g(pts[i % n]), q = g(pts[(i + 1) % n]); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; };
    ctx.moveTo(...m(0));
    for (let i = 1; i <= n; i++) { const p = g(pts[i % n]); ctx.quadraticCurveTo(p[0], p[1], ...m(i)); }
    ctx.closePath();
  };
  // Drop shadow (3-D block), outline, fill with a fade, highlights.
  ctx.save();
  ctx.translate(5, 5);
  for (const b of blobs) { path(b, 0.08); ctx.fillStyle = 'rgba(20,20,20,0.85)'; ctx.fill(); }
  ctx.restore();
  for (const b of blobs) { path(b, 0.12); ctx.fillStyle = outline; ctx.fill(); }
  const grad = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
  grad.addColorStop(0, fill); grad.addColorStop(0.55, fill); grad.addColorStop(1, fill2);
  for (const b of blobs) { path(b); ctx.fillStyle = grad; ctx.fill(); }
  // Cut lines through the fill, like letter splits in a piece.
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.5;
  for (const b of blobs) {
    const c = b.reduce((s, p) => [s[0] + p[0] / b.length, s[1] + p[1] / b.length], [0, 0]);
    ctx.beginPath();
    ctx.moveTo(c[0] - gw * 0.2, c[1] - h * (0.1 + rng() * 0.2));
    ctx.quadraticCurveTo(c[0] + gw * (rng() - 0.5) * 0.5, c[1], c[0] + gw * 0.15, c[1] + h * (0.1 + rng() * 0.2));
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const b of blobs) {
    const p = b[Math.floor(rng() * b.length)];
    ctx.beginPath(); ctx.ellipse(p[0] * 0.8 + cx * 0.2, p[1] * 0.8 + cy * 0.2, 4 + rng() * 5, 2 + rng() * 2, -0.4, 0, Math.PI * 2); ctx.fill();
  }
  // Drips and a few stars or arrows around it.
  ctx.fillStyle = fill;
  for (let i = 0; i < 6; i++) ctx.fillRect(cx - w / 2 + rng() * w, cy + h * 0.3, 1.5, 6 + rng() * 18);
  if (rng() < 0.6) {
    ctx.strokeStyle = SPRAY[Math.floor(rng() * SPRAY.length)];
    ctx.lineWidth = 4;
    const ax = cx + w / 2 + 6, ay = cy - h * 0.2;
    ctx.beginPath(); ctx.moveTo(ax, ay + 20); ctx.quadraticCurveTo(ax + 25, ay + 25, ax + 34, ay - 4); ctx.lineTo(ax + 24, ay + 2);
    ctx.moveTo(ax + 34, ay - 4); ctx.lineTo(ax + 37, ay + 9); ctx.stroke();
  }
}

/** A scrawled hand tag: one continuous looping stroke, no letters. */
function scrawl(ctx, x, y, w, h, rng) {
  ctx.strokeStyle = rng() < 0.5 ? '#121212' : rng() < 0.5 ? '#d8d8d8' : SPRAY[Math.floor(rng() * SPRAY.length)];
  ctx.lineWidth = 2 + rng() * 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  let px = x, py = y + h * 0.5;
  ctx.moveTo(px, py);
  const n = 6 + Math.floor(rng() * 6);
  for (let i = 0; i < n; i++) {
    const nx = x + w * (i + 1) / n, ny = y + h * (0.2 + rng() * 0.6);
    ctx.bezierCurveTo(px + (rng() - 0.3) * w * 0.25, y + rng() * h * 1.1 - h * 0.1, nx - (rng() - 0.3) * w * 0.2, y + rng() * h, nx, ny);
    px = nx; py = ny;
  }
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 4, y + h * 1.05); ctx.lineTo(x + w * (0.6 + rng() * 0.5), y + h * (0.95 + rng() * 0.2)); ctx.stroke();
}

function skin(ctx, k, x0, y0) {
  const rng = seeded(0x9e11 + k * 104729);
  const level = k < 12 ? 0.25 + rng() * 0.2 : k < 28 ? 0.55 + rng() * 0.25 : 0.8 + rng() * 0.2;
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y0, SKIN_W, SKIN_H); ctx.clip();
  // A uniform road film.
  ctx.fillStyle = `rgba(128,118,100,${0.06 + 0.1 * level})`;
  ctx.fillRect(x0, y0, SKIN_W, SKIN_H);
  if (k >= 6) fadePatches(ctx, x0, y0, SKIN_W, SKIN_H, rng);
  grime(ctx, x0, y0, SKIN_W, SKIN_H, rng, level);
  if (k >= 12) rustStreaks(ctx, x0, y0, SKIN_W, SKIN_H, rng, level);
  if (k >= 28 && k < 44) {
    // A piece or two, a throw-up, a few tags; older ones half buffed out.
    const pieces = 1 + (rng() < 0.45 ? 1 : 0);
    for (let i = 0; i < pieces; i++) {
      const w = SKIN_W * (0.28 + rng() * 0.2), h = SKIN_H * (0.42 + rng() * 0.2);
      const cx = x0 + SKIN_W * (pieces === 1 ? 0.35 + rng() * 0.3 : 0.24 + i * 0.5 + (rng() - 0.5) * 0.06);
      piece(ctx, cx, y0 + SKIN_H * (0.48 + (rng() - 0.5) * 0.1), w, h, rng);
    }
    for (let i = 0; i < 2 + rng() * 4; i++) scrawl(ctx, x0 + rng() * SKIN_W * 0.85, y0 + SKIN_H * (0.15 + rng() * 0.55), 30 + rng() * 50, 10 + rng() * 14, rng);
    if (rng() < 0.4) {
      ctx.fillStyle = `rgba(120,112,100,${0.35 + rng() * 0.3})`; // a buffed (painted-over) block
      ctx.fillRect(x0 + rng() * SKIN_W * 0.7, y0 + SKIN_H * 0.2, SKIN_W * (0.12 + rng() * 0.15), SKIN_H * 0.5);
    }
    // Weather the paint itself: dust and streaks over the graffiti too.
    grime(ctx, x0, y0, SKIN_W, SKIN_H, rng, level * 0.5);
  }
  ctx.restore();
}

function markPlate(ctx, k, x0, y0) {
  const rng = seeded(0x3c7 + k * 15485863);
  const letters = markLetters(k), number = String(100000 + Math.floor(rng() * 899999));
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y0, MARK_W, MARK_H); ctx.clip();
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 25px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText(letters, x0 + 6, y0 + 26);
  const w = ctx.measureText(letters).width;
  ctx.fillText(number, x0 + 18 + w, y0 + 26);
  ctx.font = 'bold 9px Arial, sans-serif';
  const capy = 4000 + Math.floor(rng() * 2400) * 1, load = 180000 + Math.floor(rng() * 90) * 1000, light = 52000 + Math.floor(rng() * 30) * 500;
  ctx.fillText(`CAPY ${capy * 10}  LD LMT ${load}`, x0 + 6, y0 + 43);
  ctx.fillText(`LT WT ${light}  NEW ${['1998', '2004', '2007', '2012', '2015', '2019'][Math.floor(rng() * 6)]}`, x0 + 6, y0 + 55);
  ctx.restore();
}

/** Loco number plates use the last 8 mark slots: digits only. */
function numberPlate(ctx, k, x0, y0) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y0, MARK_W, MARK_H); ctx.clip();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(4500 + ((k * 3779) % 4400)), x0 + MARK_W / 2, y0 + 50);
  ctx.restore();
}

/** The atlas, still empty: it is painted a tile at a time as it goes up (liveryPieces, stream-work.js addPicture), so the
 * 17 MB picture is never held whole, and is only made once a train comes near. */
export function liveryAtlas() {
  const texture = new THREE.Texture({ width: ATLAS, height: ATLAS });
  texture.source.dataReady = false;
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Its pieces: a side skin each, then four mark plates each. */
export function liveryPieces() {
  const pieces = [];
  for (let k = 0; k < SKINS; k++) {
    pieces.push({ x: (k % SKIN_COLS) * SKIN_W, y: Math.floor(k / SKIN_COLS) * SKIN_H, width: SKIN_W, height: SKIN_H, paint: ctx => skin(ctx, k, 0, 0) });
  }
  for (let k = 0; k < MARKS; k += 4) {
    pieces.push({ x: (k % MARK_COLS) * MARK_W, y: MARK_TOP + Math.floor(k / MARK_COLS) * MARK_H, width: 4 * MARK_W, height: MARK_H, paint: ctx => {
      for (let i = 0; i < 4; i++) (k + i >= MARKS - 8 ? numberPlate : markPlate)(ctx, k + i, i * MARK_W, 0);
    } });
  }
  return pieces;
}

/** Mark plate index for a locomotive's road number (the digits-only plates). */
export const locoPlate = (car) => MARKS - 8 + ((car.number ?? 0) % 8);
