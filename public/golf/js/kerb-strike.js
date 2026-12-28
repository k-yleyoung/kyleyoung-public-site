// Wheels over kerbs. The street plan draws the kerbs (streetkit.js planStreets), but the ground the cars drive on is the
// bare terrain, so a wheel went through a 15 cm kerb as if it were paint. Here the wheels of the car the player drives
// find the kerbs they cross, and the body, the grip and the speed answer: a thump and a hop square on, a nudge at a
// shallow angle, a slide caught when the car goes into one sideways. Traffic, police and other players' cars drive as
// before. Pure: no DOM, no three.js, no clock.
import { tileGrid } from './tile-layout.js';
import { unloadTyres } from './suspension.js';
import { kerbWheel } from './bike-dynamics.js';

const CELL = 6, KEY = 4096; // m; cells a tile's index is made of
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const ramp = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const KERB = Object.freeze({
  square: .15, roll: .1, low: .07, // m, as high as they are drawn
  slow: 1.2, full: 13,             // m/s: nothing is felt below the first, everything above the second
  pitch: .5, tilt: .62,            // rad/s one wheel gives the body
  scrub: .013,                     // share of the speed one wheel loses square on
  catch: .13,                      // share of a slide one wheel stops
  light: .22,                      // share of the grip gone for a moment
  jump: 7,                         // m between frames: put somewhere else, not driven
});

const lines = new WeakMap(); // a tile's items -> its kerbs: { at: numbers, 7 a line, cells }
/** The kerb faces of one tile as lines: [x0, z0, x1, z1, height, normal x, normal z], the normal off the street. */
export function kerbLines(items) {
  let index = lines.get(items);
  if (index) return index;
  const at = [], cells = new Map();
  for (const it of items) {
    if (it.type !== 'kerb' && it.type !== 'kerb-return') continue;
    const [ax, az] = it.a, [bx, bz] = it.b, l = Math.hypot(bx - ax, bz - az);
    if (!(l > .05)) continue;
    const nx = -(bz - az) / l, nz = (bx - ax) / l, lift = (it.roll ? KERB.roll : it.low ? KERB.low : KERB.square) * (it.taper ? (it.taper[0] + it.taper[1]) / 2 : 1);
    for (const side of it.sides ?? [-1, 1]) {
      const o = it.half * side, n = at.length, x0 = ax + nx * o, z0 = az + nz * o, x1 = bx + nx * o, z1 = bz + nz * o;
      at.push(x0, z0, x1, z1, lift, nx * side, nz * side);
      for (let i = Math.floor(Math.min(x0, x1) / CELL); i <= Math.floor(Math.max(x0, x1) / CELL); i++) {
        for (let j = Math.floor(Math.min(z0, z1) / CELL); j <= Math.floor(Math.max(z0, z1) / CELL); j++) {
          const k = i * KEY + j, list = cells.get(k);
          if (list) list.push(n); else cells.set(k, [n]);
        }
      }
    }
  }
  lines.set(items, index = { at, cells });
  return index;
}

const HIT = { lift: 0, square: 0, nx: 0, nz: 0, x: 0, z: 0 };

/** The kerbs of a street plan (Map of 'column,row' tiles to items), looked up where the wheels are. */
export class Kerbs {
  constructor(course, items) {
    this.items = items;
    const grid = tileGrid(course);
    this.x0 = grid.x0; this.z0 = grid.z0; this.size = grid.size;
    this.near = []; this.tx = this.tz = NaN; // the tiles around the last place asked about
  }

  /** The indexes of the tiles within a few metres of a point; the same array until another tile comes near. */
  #tiles(x, z) {
    const tx = Math.floor((x - this.x0) / 32), tz = Math.floor((z - this.z0) / 32);
    if (tx === this.tx && tz === this.tz) return this.near;
    this.tx = tx; this.tz = tz; this.near.length = 0;
    const tile = (m) => Math.floor(m / this.size);
    for (let c = tile(tx * 32 - 6); c <= tile(tx * 32 + 38); c++) for (let r = tile(tz * 32 - 6); r <= tile(tz * 32 + 38); r++) {
      const items = this.items.get(`${c},${r}`);
      if (items) this.near.push(kerbLines(items));
    }
    return this.near;
  }

  /**
   * The highest kerb a wheel crossed going from (x0, z0) to (x1, z1), or null. The record is reused by the next call:
   * lift (m), square (0 along it, 1 straight at it), nx and nz off the street, x and z where.
   */
  crossed(x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz);
    if (!(d > 1e-6)) return null;
    let best = 0;
    for (const { at, cells } of this.#tiles(x1, z1)) {
      for (let i = Math.floor(Math.min(x0, x1) / CELL); i <= Math.floor(Math.max(x0, x1) / CELL); i++) {
        for (let j = Math.floor(Math.min(z0, z1) / CELL); j <= Math.floor(Math.max(z0, z1) / CELL); j++) {
          const list = cells.get(i * KEY + j);
          if (list) for (const n of list) {
            if (at[n + 4] <= best) continue;
            const ex = at[n + 2] - at[n], ez = at[n + 3] - at[n + 1], den = dx * ez - dz * ex;
            if (Math.abs(den) < 1e-9) continue;
            const px = at[n] - x0, pz = at[n + 1] - z0, t = (px * ez - pz * ex) / den, u = (px * dz - pz * dx) / den;
            if (t <= 0 || t > 1 || u < 0 || u > 1) continue;
            best = at[n + 4];
            HIT.lift = best; HIT.nx = at[n + 5]; HIT.nz = at[n + 6]; HIT.x = x0 + dx * t; HIT.z = z0 + dz * t;
            HIT.square = Math.abs(dx * HIT.nx + dz * HIT.nz) / d;
          }
        }
      }
    }
    return best ? HIT : null;
  }
}

/** Where wheel `i` (fl, fr, rl, rr; front, rear for a bike) stands, into `out`. */
function wheelAt(v, s, i, out) {
  const sin = Math.sin(v.heading), cos = Math.cos(v.heading), bike = !!s.bike;
  const along = (bike ? i === 0 : i < 2) ? s.wheelbase / 2 : -s.wheelbase / 2, across = bike ? 0 : (i % 2 ? 1 : -1) * Math.max(.4, s.width / 2 - .15);
  out[0] = v.x + sin * along + cos * across;
  out[1] = v.z - cos * along + sin * across;
  return out;
}

/** What one kerb does to the car, `hard` 0 to 1 (its height, the pace and how squarely it was met), `body` whether it shows. */
function answer(v, s, i, hit, hard, body) {
  const speed = Math.abs(v.speed);
  if (s.bike) {
    if (body) kerbWheel(v, i === 0, hit.lift, hard);
    v.speed *= 1 - 1.4 * KERB.scrub * hard * hit.square;
    return;
  }
  if (body) {
    const m = v.impactMotion ??= { pitch: 0, roll: 0, pitchRate: 0, rollRate: 0 }, heavy = clamp((1500 / (s.mass || 1500)) ** .4, .45, 1.25);
    m.pitchRate = clamp(m.pitchRate + (i < 2 ? 1 : -1) * KERB.pitch * hard * heavy, -1.1, 1.1);
    m.rollRate = clamp(m.rollRate + (i % 2 ? -1 : 1) * KERB.tilt * hard * heavy, -1.1, 1.1);
  }
  unloadTyres(v, KERB.light * hard);
  if (speed > .5) v.speed *= 1 - KERB.scrub * hard * hit.square;
  // Sideways into it: the kerb stops the wheel, not the tyre.
  const lat = v.lat || 0, against = Math.abs(Math.cos(v.heading) * hit.nx + Math.sin(v.heading) * hit.nz);
  if (Math.abs(lat) > 1.5) v.lat = lat * (1 - KERB.catch * hit.lift / KERB.square * against);
}

/** The wheels of one car from frame to frame. */
export class KerbStrike {
  constructor() { this.car = null; this.was = [[0, 0], [0, 0], [0, 0], [0, 0]]; this.at = [0, 0]; }

  reset() { this.car = null; }

  /**
   * After the car's own step: finds the kerbs its wheels crossed and lets the car answer.
   * @param {object} v the vehicle @param {object} s its table row @param {Kerbs|null} kerbs
   * @param {(x:number, z:number) => number} heightAt the bare ground, to tell a street from the one on a bridge over it
   * @param {boolean} [body] false in a view from inside or on the car: its body stays level, so the picture does
   * @returns {number} the hardest of them, 0 to 1
   */
  step(v, s, kerbs, heightAt, body = true) {
    const n = s.bike ? 2 : 4, fresh = this.car !== v, { was, at } = this;
    this.car = v;
    let worst = 0;
    const speed = Math.hypot(v.speed || 0, v.lat || 0), pace = kerbs && !(v.air > 0) && !v.wrecked && !v.fallen && !(Math.abs(v.tip || 0) > .5) ? ramp(KERB.slow, KERB.full, speed) : 0;
    for (let i = 0; i < n; i++) {
      wheelAt(v, s, i, at);
      const [x, z] = was[i];
      was[i][0] = at[0]; was[i][1] = at[1];
      if (fresh || !pace || Math.abs(at[0] - x) + Math.abs(at[1] - z) > KERB.jump) continue;
      // A front wheel carried over it in a wheelie, or the rear one in a stoppie, touches nothing.
      if (s.bike && (i === 0 ? v.wheelie > .1 : v.wheelie < -.1)) continue;
      const hit = kerbs.crossed(x, z, at[0], at[1]);
      if (!hit || Math.abs(heightAt(hit.x, hit.z) - v.y) > 1) continue;
      const hard = hit.lift / KERB.square * pace * (.3 + .7 * hit.square);
      answer(v, s, i, hit, hard, body);
      if (hard > worst) worst = hard;
    }
    return worst;
  }
}
