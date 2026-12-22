// Turn indicators and hazard lamps: the traffic decision and the lamp layout fitted to a drawn body.
// Pure: no DOM, no three.js. Nothing here mutates traffic or its cars.

/** Signal values: -1 left, 0 off, 1 right, 2 hazards (both sides). */
export const SIGNAL_LEFT = -1, SIGNAL_OFF = 0, SIGNAL_RIGHT = 1, SIGNAL_HAZARD = 2;
/** A junction turn bending less than this (rad) is straight on; matches traffic.js STRAIGHT. */
export const SIGNAL_TURN = 0.6;
/** Announce a turn this far (m) before the junction, while on the lane that feeds it. */
export const SIGNAL_ANNOUNCE = 42;
/** Self-cancel once less than this much (rad) of the turn remains. */
export const SIGNAL_CANCEL = 0.22;
/** Flash period (s) and lit share: about 83 flashes a minute, all cars in step. */
export const SIGNAL_PERIOD = 0.72;
export const SIGNAL_DUTY = 0.55;

/** Whether indicators are lit at a time in seconds; every vehicle shares this clock. */
export function signalLit(time) {
  if (!Number.isFinite(time)) return false;
  const u = ((time % SIGNAL_PERIOD) + SIGNAL_PERIOD) % SIGNAL_PERIOD;
  return u < SIGNAL_PERIOD * SIGNAL_DUTY;
}

/** A requested signal as one of -1, 0, 1, 2; anything else is off. */
export function normalSignal(v) {
  return v === -1 || v === 1 || v === 2 ? v : 0;
}

/**
 * Signed bend (rad, positive right in the x/z ground plane where forward is -z) along a polyline, from
 * `start` metres to its end. Summing each corner keeps U-turns on the correct side.
 */
export function pathBend(pts, start = 0) {
  if (!Array.isArray(pts) || pts.length < 3) return 0;
  let bend = 0, run = 0, px = 0, pz = 0, turning = false;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0], dz = pts[i][1] - pts[i - 1][1];
    const len = Math.hypot(dx, dz);
    if (!(len > 1e-6)) continue;
    const ux = dx / len, uz = dz / len;
    run += len;
    if (turning && run > start) bend += Math.atan2(px * uz - pz * ux, px * ux + pz * uz);
    px = ux; pz = uz; turning = true;
  }
  return bend;
}

const isConn = (p) => p && !(p.lane >= 0) && Array.isArray(p.pts);
const sideOf = (bend) => (bend > 0 ? SIGNAL_RIGHT : SIGNAL_LEFT);

/**
 * The indicator an NPC car shows, read from its planned route (which traffic.js has already chosen).
 * Cars signal on the lane that feeds a junction turn, from SIGNAL_ANNOUNCE metres out, through the curve,
 * and cancel as they straighten. Straight-on links, ordinary road bends and unplanned cars stay dark.
 * @param {object} car a Traffic car
 * @param {object} [traffic] the Traffic that owns it (optional; used for its lane table)
 * @returns {-1|0|1|2}
 */
export function trafficSignalSide(car, traffic) {
  if (!car) return SIGNAL_OFF;
  if (car.wrecked || car.disabled) return SIGNAL_HAZARD;
  const route = car._route;
  const s = Number.isFinite(car._s) ? car._s : 0;
  if (!Array.isArray(route) || !route.length) {
    // No plan to read: only a junction curve in progress is known.
    const pts = car.via?.pts;
    return pts ? cancelOrSide(pathBend(pts), pathBend(pts, 0)) : SIGNAL_OFF;
  }
  const here = route[0];
  if (isConn(here)) return cancelOrSide(pathBend(here.pts), pathBend(here.pts, s));
  const lanes = traffic?.lanes;
  let ahead = (Number.isFinite(here.length) ? here.length : 0) - s;
  for (let k = 1; k < route.length && ahead <= SIGNAL_ANNOUNCE; k++) {
    const p = route[k];
    if (isConn(p)) {
      const bend = pathBend(p.pts);
      if (Math.abs(bend) < SIGNAL_TURN) return SIGNAL_OFF;
      // Only from the lane the plan actually turns out of, or a seamless continuation of it.
      const from = lanes?.[p.fromLane];
      const prev = route[k - 1];
      if (from && prev.lane !== from.id) return SIGNAL_OFF;
      return sideOf(bend);
    }
    ahead += Number.isFinite(p.length) ? p.length : Infinity;
  }
  return SIGNAL_OFF;
}

function cancelOrSide(total, remaining) {
  if (Math.abs(total) < SIGNAL_TURN || Math.abs(remaining) < SIGNAL_CANCEL) return SIGNAL_OFF;
  // A wobble opposite to the turn never flips the lamp.
  if (Math.sign(remaining) !== Math.sign(total)) return SIGNAL_OFF;
  return sideOf(total);
}

/**
 * Indicator lamp centres fitted to a body's vertices (model space: x right, y up, forward -z).
 * @param {ArrayLike<number>} pos xyz vertex positions, already at drawn scale
 * @param {{head?: number[][]|null, tailY?: number|null}} [hint] headlamp mounts (left, right) and tail lamp height
 * @returns {{front: number[][], rear: number[][], size: number[]}|null} front and rear as [left, right] centres
 */
export function signalMounts(pos, { head = null, tailY = null } = {}) {
  const n = Math.floor((pos?.length ?? 0) / 3);
  if (n < 4) return null;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  const half = Math.max(-x0, x1), H = y1 - y0;
  if (!(half > 0.1) || !(H > 0.1) || !(z1 - z0 > 0.5)) return null;
  const headX = head ? Math.abs(head[1]?.[0] ?? head[0][0]) : 0.72 * half;
  const lampX = Math.min(Math.max(headX * 1.1, 0.55 * half), 0.88 * half);
  const frontY = head ? head[0][1] : y0 + 0.42 * H;
  const rearY = Number.isFinite(tailY) ? tailY : frontY + 0.05 * H;
  // The furthest surface at the lamp's height and track: rounded corners sit further in than the nose.
  const reach = (side, y, dir) => {
    for (const band of [0.1, 0.22, 1]) {
      let best = dir < 0 ? Infinity : -Infinity;
      for (let i = 0; i < n; i++) {
        const x = pos[3 * i] * side;
        if (Math.abs(x - lampX) > 0.14 * half || Math.abs(pos[3 * i + 1] - y) > band * H) continue;
        const z = pos[3 * i + 2];
        if (dir < 0 ? z < best : z > best) best = z;
      }
      // A lamp sits near its end: a cab's back seen past a taller box behind it does not count.
      if (Number.isFinite(best) && Math.abs(best - (dir < 0 ? z0 : z1)) < 0.25 * (z1 - z0)) return best + dir * 0.012;
    }
    return dir < 0 ? z0 : z1;
  };
  const w = Math.min(0.2, 0.1 * half), h = Math.min(0.09, Math.max(0.05, 0.045 * H));
  const front = [-1, 1].map(side => [side * lampX, frontY, reach(side, frontY, -1)]);
  const rear = [-1, 1].map(side => [side * lampX, rearY, reach(side, rearY, 1)]);
  return { front, rear, size: [w, h, 0.04] };
}
