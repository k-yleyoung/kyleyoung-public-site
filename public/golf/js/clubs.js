// The bag: club table, launch conditions from a swing, lies, club and power suggestions.
// Pure module: no DOM, no three.js.
//
// Aim angles are radians: 0 = north (-Z), pi/2 = east (+X); the ball leaves along
// [sin(aim), 0, -cos(aim)]. Speeds in m/s, spin in rad/s (vectors) or rpm (club table).
import { SURFACE } from './config.js';
import { simulateShot, flatWorld } from './physics.js';

const RPM = Math.PI / 30;
const DEG = Math.PI / 180;

/**
 * The 14 clubs in bag order. `speed` is ball speed (m/s) at power 1, `launch` the launch angle
 * (degrees), `spin` backspin (rpm) at power 1, `carryYards` the full-swing carry from a fairway lie
 * on flat ground with no wind. Ball speeds were fitted to the carries with physics.js; launch and
 * spin follow typical low-handicap amateur launch-monitor numbers.
 * @type {ReadonlyArray<{id:string,name:string,short:string,loft:number,speed:number,launch:number,spin:number,carryYards:number}>}
 */
export const CLUBS = Object.freeze([
  { id: 'DR', name: 'Driver', short: 'Dr', loft: 10.5, speed: 68.9, launch: 11.5, spin: 2700, carryYards: 250 },
  { id: '3W', name: '3 Wood', short: '3W', loft: 15, speed: 63.8, launch: 10.8, spin: 3500, carryYards: 228 },
  { id: '5W', name: '5 Wood', short: '5W', loft: 18, speed: 60.1, launch: 11.5, spin: 4300, carryYards: 212 },
  { id: '4I', name: '4 Iron', short: '4i', loft: 22, speed: 56.7, launch: 12.0, spin: 4700, carryYards: 196 },
  { id: '5I', name: '5 Iron', short: '5i', loft: 25, speed: 54.7, launch: 13.0, spin: 5300, carryYards: 186 },
  { id: '6I', name: '6 Iron', short: '6i', loft: 28, speed: 52.6, launch: 14.5, spin: 6100, carryYards: 175 },
  { id: '7I', name: '7 Iron', short: '7i', loft: 32, speed: 50.5, launch: 16.0, spin: 6900, carryYards: 163 },
  { id: '8I', name: '8 Iron', short: '8i', loft: 36, speed: 48.3, launch: 18.0, spin: 7700, carryYards: 151 },
  { id: '9I', name: '9 Iron', short: '9i', loft: 40, speed: 46.0, launch: 20.5, spin: 8400, carryYards: 139 },
  { id: 'PW', name: 'Pitching Wedge', short: 'PW', loft: 45, speed: 43.6, launch: 23.5, spin: 9000, carryYards: 127 },
  { id: 'GW', name: 'Gap Wedge', short: 'GW', loft: 50, speed: 40.2, launch: 26.5, spin: 9400, carryYards: 112 },
  { id: 'SW', name: 'Sand Wedge', short: 'SW', loft: 56, speed: 36.5, launch: 30.0, spin: 9700, carryYards: 96 },
  { id: 'LW', name: 'Lob Wedge', short: 'LW', loft: 60, speed: 32.5, launch: 33.0, spin: 9800, carryYards: 80 },
  { id: 'PT', name: 'Putter', short: 'Pt', loft: 3, speed: 8, launch: 0, spin: 0, carryYards: 0 },
].map((c) => Object.freeze(c)));

/** Validate the compact club and swing sent on the live-event channel. */
export function cleanGolfPose(club, pose) {
  if (!Number.isInteger(club) || club < 0 || club >= CLUBS.length
    || !Number.isInteger(pose) || Math.abs(pose) > 100) return null;
  return { club, swing: pose / 100 };
}

/** Putter ball speed at power 1 (m/s); rolls about 30 m on a flat green. */
export const PUTT_MAX_SPEED = 8;

const BY_ID = new Map(CLUBS.map((c, i) => [c.id, { club: c, index: i }]));
function club(id) {
  const entry = BY_ID.get(id);
  if (!entry) throw new Error(`Unknown club ${id}`);
  return entry;
}

const LIES = {
  [SURFACE.TEE]: { power: 1, spin: 1, spread: 0, label: 'Tee' },
  [SURFACE.FAIRWAY]: { power: 1, spin: 1, spread: 0, label: 'Fairway' },
  [SURFACE.FRINGE]: { power: 0.97, spin: 0.9, spread: 0.5, label: 'Fringe' },
  [SURFACE.GREEN]: { power: 0.97, spin: 0.9, spread: 0.5, label: 'Green' },
  [SURFACE.ROUGH]: { power: 0.87, spin: 0.55, spread: 2.5, label: 'Rough' },
  [SURFACE.SAND]: { power: 0.75, spin: 0.6, spread: 5, label: 'Bunker' },
  [SURFACE.PATH]: { power: 0.95, spin: 0.85, spread: 2, label: 'Cart path' },
  [SURFACE.ROAD]: { power: 0.95, spin: 0.85, spread: 2, label: 'Road' },
  [SURFACE.WATER]: { power: 0.4, spin: 0.3, spread: 8, label: 'Water' },
  [SURFACE.BUILDING]: { power: 0.95, spin: 0.85, spread: 2, label: 'Roof' },
  [SURFACE.OB]: { power: 0.85, spin: 0.55, spread: 2.5, label: 'Out of bounds' },
};

/**
 * How a lie changes a full swing.
 * @param {number} code SURFACE code
 * @returns {{power:number, spin:number, spread:number, label:string}} power and spin multiply ball
 *   speed and backspin; spread is the random start-line scatter in degrees (applied when an rng is given)
 */
export function lieEffect(code) {
  return LIES[code] ?? LIES[SURFACE.ROUGH];
}

/** Start-line error (deg) and spin-axis tilt (deg) at |accuracy| = 1: driver least forgiving. */
function forgiveness(index) {
  const f = Math.min(1, index / 12);
  return { start: 5 - 3 * f, tilt: 20 - 11 * f };
}

/**
 * Launch conditions for a swing.
 * @param {string} clubId one of CLUBS[].id
 * @param {{power:number, accuracy?:number, aim:number, lie?:number, rng?:() => number}} swing
 *   power 0..1.1 scales ball speed (spin scales more gently); accuracy -1..1, 0 pure, negative
 *   starts left and hooks further left, positive starts right and slices right; aim in radians
 * @returns {{vel:number[], spin:number[]}} velocity (m/s) and spin (rad/s) for BallSim.launch
 */
export function launchFor(clubId, { power, accuracy = 0, aim, lie = SURFACE.FAIRWAY, rng } = {}) {
  const { club: c, index } = club(clubId);
  const p = Math.max(0, Math.min(1.1, power));
  const acc = Math.max(-1, Math.min(1, accuracy));
  if (c.id === 'PT') {
    const a = aim + acc * 2 * DEG;
    const speed = p * PUTT_MAX_SPEED;
    return { vel: [Math.sin(a) * speed, 0, -Math.cos(a) * speed], spin: [0, 0, 0] };
  }
  const le = lieEffect(lie);
  const fg = forgiveness(index);
  let speed = c.speed * p * le.power;
  let start = acc * fg.start;
  if (rng && le.spread > 0) {
    start += (2 * rng() - 1) * le.spread;
    speed *= 1 - rng() * le.spread * 0.015;
  }
  const a = aim + start * DEG;
  const l = c.launch * DEG;
  const h = speed * Math.cos(l);
  const vel = [Math.sin(a) * h, speed * Math.sin(l), -Math.cos(a) * h];
  // Backspin axis is horizontal, perpendicular to the start line; tilting it gives side spin.
  // A component along -Y turns the ball's front to the right: it curves right (a slice).
  // A bad lie (grass or sand between ball and face) robs the lofted clubs of spin most.
  const lieSpin = 1 - (1 - le.spin) * (0.3 + 0.7 * Math.min(1, index / 12));
  const w = c.spin * RPM * (0.45 + 0.55 * p) * lieSpin;
  const tilt = acc * fg.tilt * DEG;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const spin = [Math.cos(a) * w * ct, -w * st, Math.sin(a) * w * ct];
  return { vel, spin };
}

// ----- carry tables ------------------------------------------------------------------------------

const POWERS = Array.from({ length: 23 }, (_, i) => i * 0.05); // 0 .. 1.1
const carryCache = new Map();
const CALM = { wind: [0, 0], rng: () => 0.5 };
let carryWorld = null;

/** Adds one simulated shot to a table and returns whether it is full. Tables stay monotonic, so inversion is well defined. */
function addShot(table, inputs, shoot) {
  if (table.length < inputs.length) {
    const input = inputs[table.length];
    const metres = input === 0 ? 0 : shoot(input);
    table.push(table.length ? Math.max(metres, table[table.length - 1] + 1e-6) : metres);
  }
  return table.length === inputs.length;
}

function carryTable(clubId, lie) {
  const key = `${clubId}|${lie}`;
  let table = carryCache.get(key);
  if (!table) carryCache.set(key, table = []);
  return table;
}

/** Work out one more shot of a club's carry table ahead of time; true once the table is complete. */
export function warmCarry(clubId, lie = SURFACE.FAIRWAY) {
  return addShot(carryTable(clubId, lie), POWERS, (p) => {
    carryWorld ??= flatWorld(SURFACE.FAIRWAY);
    const l = launchFor(clubId, { power: p, aim: 0, lie });
    const r = simulateShot(carryWorld, CALM, { pos: [0, 0.02135, 0], ...l }, { maxTime: 20 });
    return Math.hypot(r.carry[0], r.carry[1]);
  });
}

/** Carry (m) at each POWERS entry for a club from a lie, pure strike, flat ground, no wind. */
function carryCurve(clubId, lie) {
  while (!warmCarry(clubId, lie)) { /* one shot at a time */ }
  return carryTable(clubId, lie);
}

function interp(xs, ys, x) {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) {
    if (x <= xs[i]) {
      const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
      return ys[i - 1] + t * (ys[i] - ys[i - 1]);
    }
  }
  return ys[ys.length - 1];
}

/**
 * Full-swing carry (m) of a club from a lie (flat ground, no wind).
 * @param {string} clubId
 * @param {number} [lie]
 */
export function fullCarry(clubId, lie = SURFACE.FAIRWAY) {
  return interp(POWERS, carryCurve(clubId, lie), 1);
}

/**
 * The shortest club whose full carry from this lie reaches the distance; 'DR' beyond its range.
 * The putter is never suggested.
 * @param {number} distanceMetres
 * @param {number} [lie]
 * @returns {string} club id
 */
export function suggestClub(distanceMetres, lie = SURFACE.FAIRWAY) {
  for (let i = CLUBS.length - 2; i >= 0; i--) {
    if (fullCarry(CLUBS[i].id, lie) >= distanceMetres) return CLUBS[i].id;
  }
  return 'DR';
}

/**
 * Power (0..1.1) that carries a club the given distance with a pure strike.
 * @param {string} clubId
 * @param {number} metres
 * @param {number} [lie]
 */
export function powerForCarry(clubId, metres, lie = SURFACE.FAIRWAY) {
  if (clubId === 'PT') return puttPower(metres);
  const curve = carryCurve(clubId, lie);
  if (metres <= 0) return 0;
  if (metres >= curve[curve.length - 1]) return POWERS[POWERS.length - 1];
  let lo = 0;
  let hi = POWERS[POWERS.length - 1];
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (interp(POWERS, curve, mid) < metres) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// ----- putting -----------------------------------------------------------------------------------

const PUTT_SPEEDS = Array.from({ length: 45 }, (_, i) => i * 0.2); // 0 .. 8.8 m/s
const puttCurve = [];
let green = null;

/** Work out one more putt of the rolling table ahead of time; true once the table is complete. */
export function warmPutts() {
  return addShot(puttCurve, PUTT_SPEEDS, (v) => {
    green ??= flatWorld(SURFACE.GREEN);
    const r = simulateShot(green, CALM, { pos: [0, 0.02135, 0], vel: [0, 0, -v], spin: [0, 0, 0] }, { maxTime: 60 });
    return Math.hypot(r.rest[0], r.rest[2]);
  });
}

function rollCurve() {
  while (!warmPutts()) { /* one putt at a time */ }
  return puttCurve;
}

/**
 * Putter power that rolls the ball the given distance on a flat green.
 * @param {number} distanceMetres
 * @returns {number} power 0..1.1 (speed = power * PUTT_MAX_SPEED)
 */
export function puttPower(distanceMetres) {
  const curve = rollCurve();
  if (distanceMetres <= 0) return 0;
  let lo = 0;
  let hi = PUTT_SPEEDS[PUTT_SPEEDS.length - 1];
  if (distanceMetres >= curve[curve.length - 1]) return Math.min(1.1, hi / PUTT_MAX_SPEED);
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (interp(PUTT_SPEEDS, curve, mid) < distanceMetres) lo = mid;
    else hi = mid;
  }
  return Math.min(1.1, (lo + hi) / 2 / PUTT_MAX_SPEED);
}

