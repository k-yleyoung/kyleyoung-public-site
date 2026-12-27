// Grade crossing protection: which devices stand at each crossing, where, and what they do as a train comes.
// Pure: no DOM, no three.js. Timing follows the rules in local/gameplay-dec12/train/NOTES.md (49 CFR 234.225 and
// the MUTCD): lights flash at least 20 s before the train, gates start down 3 s or more after the lights and are
// down 5 s or more before it arrives, and go up once the last car has cleared.

/** Seconds of warning before the front of a train reaches the crossing (constant warning time). */
export const WARN_LEAD = 25;
const GATE_DELAY = 4; // lights to gates moving
const GATE_DOWN = 9; // seconds for the arm to come down
const GATE_UP = 7;
const CLEAR_DELAY = 1.2; // last car clear to gates starting up

/**
 * Real protection at Chillicothe's crossings (NOTES.md section 4): gates and lights at W 3rd St and Jackson St;
 * lights only at Asher St; a stop sign under the crossbucks at Cowgill St; crossbucks elsewhere. Polk St crosses the
 * CPKC on an overpass in life; the game's Polk St is at grade, so it gets the gates a main-line street crossing would.
 * @returns {'gates'|'flashers'|'stop'|'crossbucks'}
 */
export function protectionFor(line, name = '') {
  const n = String(name).toLowerCase();
  if (/\b(3rd|third)\b/.test(n) || /jackson|polk/.test(n)) return 'gates';
  if (/asher|\belm\b/.test(n)) return 'flashers';
  if (/cowgill/.test(n)) return 'stop';
  return 'crossbucks';
}

/**
 * Warning state at time t for one train: front arrives at `arrive`, last car clears at `clear` (same clock).
 * Writes {flash, gate (0 up .. 1 down), bell, hold (drivers wait)}; combine trains with mergeWarning.
 */
export function crossingWarning(t, arrive, clear, protection, out = {}) {
  out.flash = false; out.gate = 0; out.bell = false; out.hold = false;
  if (!Number.isFinite(arrive)) return out;
  const start = arrive - WARN_LEAD;
  if (t < start - 2) return out;
  const up = Number.isFinite(clear) ? t - clear - CLEAR_DELAY : -Infinity;
  if (up > GATE_UP + 0.5) return out;
  out.hold = t >= start - 2 && up < 2;
  if (protection === 'crossbucks' || protection === 'stop') {
    // No lights: drivers look and listen, and wait for the horn and the train.
    out.hold = t >= arrive - 18 && up < 0.5;
    return out;
  }
  if (t < start) return out;
  out.flash = true;
  if (protection === 'gates') {
    const down = Math.min(1, Math.max(0, (t - start - GATE_DELAY) / GATE_DOWN));
    const rise = Math.min(1, Math.max(0, up / GATE_UP));
    out.gate = Math.min(down, 1 - rise);
    // Lights keep flashing until the arms are back up; the bell stops once they are down.
    out.flash = up < GATE_UP;
    out.bell = out.gate < 0.98 && up < GATE_UP;
  } else {
    out.flash = up < 0;
    out.bell = out.flash;
  }
  return out;
}

/** Fold another train's warning into `into`. */
export function mergeWarning(into, w) {
  into.flash ||= w.flash;
  into.bell ||= w.bell;
  into.hold ||= w.hold;
  into.gate = Math.max(into.gate, w.gate);
  return into;
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Devices for each side of the track: one per road approach, on the right of traffic coming toward the track,
 * about 3.9 m from the track centre. Each: {x, z, facing (heading it faces: toward the oncoming driver),
 * arm (gate arm length, m), side (+1 or -1 of the track)}.
 */
/**
 * Other tracks through the same road crossing (a siding or a second main beside the route): how far their centres
 * lie from the route's centre, across the track, on each side. Sets and returns crossing.span = [left, right] (m).
 * @param {Array<{pts:number[][]}>} lines railway centrelines (train-track.js railLines)
 */
export function trackSpans(crossing, track, lines, reach = 16) {
  const th = track.heading, tnx = Math.cos(th), tnz = Math.sin(th);
  const h = crossing.roadHeading, ux = Math.sin(h), uz = -Math.cos(h);
  const ax = crossing.x - ux * reach, az = crossing.z - uz * reach, ex = ux * 2 * reach, ez = uz * 2 * reach;
  const span = [0, 0];
  for (const line of lines ?? []) {
    const pts = line?.pts;
    if (!pts) continue;
    for (let i = 1; i < pts.length; i++) {
      const [cx, cz] = pts[i - 1], [dx, dz] = pts[i];
      if (Math.max(cx, dx) < crossing.x - reach - 1 || Math.min(cx, dx) > crossing.x + reach + 1
        || Math.max(cz, dz) < crossing.z - reach - 1 || Math.min(cz, dz) > crossing.z + reach + 1) continue;
      const fx = dx - cx, fz = dz - cz, den = ex * fz - ez * fx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((cx - ax) * fz - (cz - az) * fx) / den, u = ((cx - ax) * ez - (cz - az) * ex) / den;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const n = (ax + ex * t - crossing.x) * tnx + (az + ez * t - crossing.z) * tnz;
      if (Math.abs(n) < 1.2 || Math.abs(n) > 13) continue;
      // Only tracks running alongside (not a line crossing at an angle).
      const len = Math.hypot(fx, fz) || 1;
      if (Math.abs((fx * Math.sin(th) - fz * Math.cos(th)) / len) < 0.85) continue;
      if (n < 0) span[0] = Math.max(span[0], -n); else span[1] = Math.max(span[1], n);
    }
  }
  crossing.span = span;
  return span;
}

const spanOn = (crossing, side) => (crossing.span ? crossing.span[side > 0 ? 1 : 0] : 0);

export function deviceSpots(crossing, track) {
  const th = track.heading, tnx = Math.cos(th), tnz = Math.sin(th); // track normal (right of increasing s)
  const out = [];
  const width = Math.max(5.5, crossing.width ?? 7);
  for (const sign of [1, -1]) {
    const h = crossing.roadHeading + (sign > 0 ? 0 : Math.PI);
    const ux = Math.sin(h), uz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
    const un = ux * tnx + uz * tnz;
    if (Math.abs(un) < 0.15) continue;
    const offset = width / 2 + 0.95;
    const rn = rx * tnx + rz * tnz, side = -Math.sign(un);
    const d = Math.max(2.5, (3.9 + spanOn(crossing, side) + offset * rn * -side) / Math.abs(un));
    out.push({
      x: crossing.x - ux * d + rx * offset, z: crossing.z - uz * d + rz * offset,
      facing: wrap(h + Math.PI), heading: h, side,
      arm: Math.min(11, (crossing.oneway ? width : width / 2) + 0.65),
    });
  }
  return out;
}

const laneBoxes = new WeakMap();

/**
 * Where each traffic lane must stop for a train: a point on the lane about 5 m short of the track centre, for lanes
 * that cross the track within 12 m of the crossing. Returns [{lane, x, z, heading}].
 * @param {Array<{id:number, pts:number[][]}>} lanes traffic lanes (traffic.js buildLanes)
 */
export function laneStops(crossing, track, lanes, setback = 5.2) {
  const th = track.heading, tx = Math.sin(th), tz = -Math.cos(th);
  const ax = crossing.x - tx * 30, az = crossing.z - tz * 30, ex = tx * 60, ez = tz * 60;
  const out = [];
  for (const lane of lanes ?? []) {
    const pts = lane?.pts;
    if (!pts || pts.length < 2) continue;
    let box = laneBoxes.get(pts); // each crossing asks for every lane in town
    if (!box) {
      box = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [x, z] of pts) { if (x < box[0]) box[0] = x; if (z < box[1]) box[1] = z; if (x > box[2]) box[2] = x; if (z > box[3]) box[3] = z; }
      laneBoxes.set(pts, box);
    }
    if (box[0] > crossing.x + 40 || box[2] < crossing.x - 40 || box[1] > crossing.z + 40 || box[3] < crossing.z - 40) continue;
    for (let i = 1; i < pts.length; i++) {
      const [cx, cz] = pts[i - 1], [dx, dz] = pts[i];
      if (Math.min(cx, dx) > crossing.x + 40 || Math.max(cx, dx) < crossing.x - 40
        || Math.min(cz, dz) > crossing.z + 40 || Math.max(cz, dz) < crossing.z - 40) continue;
      const fx = dx - cx, fz = dz - cz;
      const den = ex * fz - ez * fx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((cx - ax) * fz - (cz - az) * fx) / den, u = ((cx - ax) * ez - (cz - az) * ex) / den;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const x = ax + ex * t, z = az + ez * t;
      if (Math.hypot(x - crossing.x, z - crossing.z) > 12) continue;
      const len = Math.hypot(fx, fz) || 1, lx = fx / len, lz = fz / len;
      const sin = Math.abs(lx * tz - lz * tx);
      if (sin < 0.2) continue;
      const tnx = Math.cos(th), tnz = Math.sin(th), up = -Math.sign(lx * tnx + lz * tnz); // the side the lane comes from
      const back = (setback + spanOn(crossing, up)) / sin;
      out.push({ lane: lane.id, x: x - lx * back, z: z - lz * back, heading: Math.atan2(lx, -lz) });
      break;
    }
  }
  return out;
}
