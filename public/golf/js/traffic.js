// Street traffic: a lane graph built from course.json roads, and cars that follow it. Pure: no DOM, no three.js.
//
// Coordinates are metres, X east, Z south. A heading h points along [sin h, 0, -cos h]: 0 is north, +pi/2 east.
// Traffic drives on the right.

import { boxGrid, boxOf } from './box-grid.js';
import { trafficRecoil } from './vehicle-impact.js';
import { CLASS, idHash, lookOf, reactionTime, startIncident, stepIncident, doorPoint, temperOf } from './traffic-drivers.js';
import { BIKES } from './bike-designs.js';
import { trafficBike } from './bike-places.js';
import { carModel, modelSize } from './vehicle-variants.js';
import { inSight, SIGHT } from './despawn-sight.js';
import { hypot, settleShape } from './object-shape.js';

const LANE_W = 3.5;
const SERVICE_OFFSET = 1.1;
const EDGE_KINDS = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified']);
const RANK = { primary: 5, primary_link: 4, secondary: 4, tertiary: 3, unclassified: 2, residential: 2, service: 1 };
/** Share of the initial cars per metre of lane, by road kind. */
const DENSITY = { trunk: 0.75, trunk_link: 0.18, primary: 1, primary_link: 0.2, secondary: 0.36, tertiary: 0.12, unclassified: 0.03, residential: 0.03, service: 0.002 };
/** Weight of an entry lane when cars arrive from outside the world. */
const ARRIVALS = { trunk: 0.85, primary: 1, secondary: 0.5, tertiary: 0.25, unclassified: 0.05, residential: 0.05 };
/** Weight of the road kind when choosing where to go at a junction. */
const CHOICE = { trunk: 3.4, trunk_link: 0.8, primary: 3, primary_link: 0.5, secondary: 1.9, tertiary: 1.2, unclassified: 0.35, residential: 0.35, service: 0.03 };

const STRAIGHT = 0.6; // |turn| below this (rad) is going straight on
const U_TURN = 2.6;
const TURN_RADIUS = 5;

// Car following (intelligent driver model) and comfort limits.
const ACCEL = 1.6;
const COMFORT = 2.5;
const MAX_DECEL = 8;
const HEADWAY = 1.5;
const STANDSTILL = 2.5; // bumper-to-bumper gap when stopped
const LAT_ACCEL = 2.8; // bends: v <= sqrt(LAT_ACCEL * radius)
const BEND_DECEL = 1.6;
const MIN_CENTRES = 6.2;
const SUB_DT = 0.05;
const MAX_DT = 1;
const YIELD_TIME = 4.5;
const CLAIM_MARGIN = 15; // claim a junction this far (plus braking distance) before reaching it
const STUCK_LIMIT = 60;
const PLAN_AHEAD = 160;
const SPAWN_EVERY = 0.5;
const HALF_CHORD = 1.4; // heading is taken from a chord this far either side of the car
const SPAWN_CELL = 100;
const SPAWN_MIN = 120;
const SPAWN_MAX = 290;
const SPAWN_FRONT = 235;
const SPAWN_SPACING = 22;
const LOCAL_CULL = 650; // outside the render square of every player
const SPAWN_TRIES = 12;
const SPAWN_VIEW_COS2 = Math.cos(SIGHT.halfAngle) ** 2;
const FOCUS_TRIES = 4;

// Free-roam hooks.
const OBSTACLE_LOOK = 20; // look this far beyond the stopping distance for obstacles
const OBSTACLE_BUFFER = 1; // stop with the front bumper at least this far short of an obstacle's reach
const TAKEN_CLEAR = 150; // a car is never brought in this close to where one was taken
const TAKEN_MEMORY = 120; // seconds that rule lasts
const SIGNAL_GREEN = 19; // seconds of green for each approach
const SIGNAL_AMBER = 3; // the outgoing approach sees amber first: long enough to stop from 25 mph or drive through
const SIGNAL_CLEAR = 4; // amber followed by all-red
const SIGNAL_LATE = 0.7; // s into the all-red a driver too close to stop may still enter
const SIGNAL_CYCLE = 2 * (SIGNAL_GREEN + SIGNAL_CLEAR);
const SIGNAL_MATCH = 20; // a signal belongs to the junction whose lanes end within this of it
const WET_SIGNAL_BRAKING = 0.27; // lower comfortable deceleration when approaching a signal on wet pavement
const STOP_APPROACH_TIME = 0.9; // ease off before reaching the distance needed to brake at COMFORT
const STOP_RESPONSE = 5;
const LINE_BUFFER = 1; // leave this much between the front bumper and a signal or junction line
const HOLD_CLEAR = 2.3; // m: a waiting car's front stays this far from other movements' ways through the junction
const HOLD_OUT = 14; // m of each lane leaving the junction that counts as part of the way through it
const HOLD_MAX = 14; // m: furthest a stop line is pulled back
const APPROACH_ROLL = 4; // m/s: slowest a driver eases to for a junction beyond the next one (they stop at its lane)
const STOP_WINDOW = 0.25; // bumper distance from its stopping point
const STOP_SPEED = 0.06;
const STOP_PAUSE = 0.8;
const STOP_LOOKBACK = 35;
const SIGN_BUFFER = 0.35;
const BRAKE_DECEL = 0.55;
const BRAKE_HOLD = 0.22;
// Drivers (traffic-drivers.js): hazards, swerves, horns, sirens and crashes.
const HAZARD = 1.3; // a hazard needs this many times a driver's comfortable braking: they react, then brake hard
const COAST = 0.6; // m/s² of engine braking while a driver is still reacting
const WET_BRAKE = 0.27; // share of emergency braking lost on a soaked road
const SWERVE_GRIP = 0.7; // share of the tyres' grip an evasive swerve uses
const PASS_ACCEL = 1.6; // m/s² sideways when easing round something parked
const SHIFT_LEFT = 1.3; // furthest a car moves left of its lane centre to get round something
const KERB_LEFT = 2.05; // the same round a car parked at the kerb of a two-lane street, over the centre line
const KERB_ROOM = 0.45; // m left between a passing car and one parked at the kerb
const ROUND_LEFT = 3.2; // round something standing square in the lane, once it clearly isn't moving
const ROUND_WAIT = 2.5; // s a driver waits behind it first
const ROUND_GAP = 4; // m behind it they stop: room to steer out again
const ROUND_PACE = 7; // m/s: past anything that takes them over the centre line
const ROUND_JUNCTION = 40; // m: nobody pulls out round a queue this close to a signal or a stop sign
const ROUND_GREEN = 6; // s of green they need to get past an empty vehicle there
const MERGE_TURN = 0.35; // rad: an on-ramp joins the highway at less than this
const MERGE_BESIDE = 2.6; // m between the two lanes' centres where they count as one
const MERGE_MIN = 14; // m of that for a merge
const KERB_EARLY = 1.4; // s before it has to, a driver starts moving over for a parked car
const KERB_ASIDE = 1.4; // pulled over in the kerb lane
const INNER_ASIDE = 0.5; // edged over in an inner lane
const SIREN_RANGE = 120;
const DODGE_TIME = 2.4; // s: a vehicle driving at a car (head on, across or swerving into it) this close to impact
const DODGE_CLOSING = 6; // m/s: slower closing speeds are ordinary traffic
const DODGE_MARGIN = 0.7; // m beyond both half-widths that still counts as a near miss
const DODGE_ASIDE = 1.6; // m: furthest a car swerves right, its wheels just over the kerb lane's edge
const RTOR_STOP = 1.2; // seconds stopped at a red light before turning right (Missouri allows it)
const TOW_CLEAR = 120; // a disabled or abandoned car is cleared once nobody is this close (and nobody looks at it)
const THREAT_REACH = 40; // m: furthest a gunshot, blast or fire (setThreats) still sends drivers off
const THREAT_SPOOK = 8; // s a spooked driver keeps their foot down
const LOOSE_GONE = 160; // m: drivers on foot are drawn this far (roam.js); they leave the scene out of sight
const LOOSE_MAX = 24;
const HORN_GAP = 3;
const HORN_HOLD = 1.2; // s between one driver's horn blasts
const FOUR_WAY_TIE = 0.4; // s: drivers stopping this close together count as arriving together
const LIMP = 0.6; // pace of a damaged car driving on
const NEVER = Object.freeze([]);
const EVENT_CAP = 64;
// Hard knocks: a car shoved sideways (m/s) or spun (rad/s) past these leaves its lane and slides on the tyre model.
const SLIDE_LAT = 2.2;
const SLIDE_YAW = 0.7;
const SLIDE_MAX = 4; // cars sliding at once
const SLIDE_RANGE = 160; // m from the local player: only crashes the player can see are simulated
const SLIDE_REST = 0.4; // s at rest before the driver takes stock
const SLIDE_LONGEST = 15;
const BREAK_RANGE = 160; // m from the local player for breakable obstacles (destruction)
const REJOIN_LEFT = 1.5; // m left of the lane centre a car can still pull back in from
const REJOIN_RIGHT = 4.5; // m right (the verge or a driveway)
const REJOIN_YAW = 0.7; // rad off the lane's heading

const KINDS = [
  // Shares from parked cars in Chillicothe Street View (car-looks survey): about a third pickups and vans.
  { kind: 'car', length: 4.6, width: 1.8, p: 0.45 },
  { kind: 'suv', length: 4.9, width: 1.95, p: 0.3 },
  { kind: 'pickup', length: 5.89, width: 2.03, p: 0.25 },
];
const TRUCK = { kind: 'truck', length: 8.5, width: 2.5 };
const COUPE = { kind: 'coupe', length: 4.48, width: 1.88 };
const RALLY = { kind: 'rally', length: 4.08, width: 1.80 };
const SPEC_OF = new Map([...KINDS, TRUCK, COUPE, RALLY].map((k) => [k.kind, k]));
/** The motorcycle a car number stands for, or null. */
const bikeSpec = (id) => { const kind = trafficBike(id); return kind && { kind, length: BIKES[kind].length, width: BIKES[kind].width }; };

/** A traffic car's footprint: the real size of the road model it is drawn as ('traffic:<id>'), else its kind's. */
function footprint(spec, id) {
  if (BIKES[spec.kind]) return spec;
  const size = modelSize(spec.kind, carModel(spec.kind, `traffic:${id}`));
  return size && !size.base ? size : spec;
}
// Weighted by repetition to the survey: ~30% white, 15% black, 15% silver, 12% grey, 12% red, 8% dark blue, rest other.
const COLORS = [0xf2f2f0, 0xe8e8e6, 0xf4f3ee, 0xf2f2f0, 0xe8e8e6, 0xf4f3ee, 0xeeeeec, 0x1c1c1e, 0x2b2b2e, 0x1c1c1e,
  0x9a9da2, 0xb4b7ba, 0x9a9da2, 0x6c7077, 0x5d6166, 0x8b1a1a, 0xa3161d, 0xa3161d, 0x1f3a6e, 0x23395d, 0x2a5caa,
  0x2f4f3a, 0xc9b38a, 0x7a1f3d, 0x3d5a73];
const TRUCK_COLORS = [0xf4f4f2, 0xf4f4f2, 0xd9d9d6, 0x23395d, 0x8b1a1a];

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const approachKey = (segment, dir) => 2 * segment + Number(dir === 1);

/** A comfortable approach leaves room to settle from rolling to stationary at the line. */
function brakeToStop(speed, room, deceleration = COMFORT) {
  const margin = deceleration * STOP_APPROACH_TIME;
  const target = Math.sqrt(margin * margin + 2 * deceleration * room) - margin;
  return STOP_RESPONSE * (target - speed);
}

// Results the step below writes over and over: a car's points, how near the car ahead is, and how far a car may still
// roll this step (0) and whether it stands on the brake (1). New ones for every car were most of what traffic allocated.
const AT = [0, 0], REAR = [0, 0], FRONT = [0, 0];
const NEAREST = new Float64Array(1), LIMIT = new Float64Array(2);

/** Braking to stop within `room` metres; the car then rolls no further than that. */
function stopIn(v, room, deceleration) {
  const space = Math.max(0, room);
  LIMIT[0] = Math.min(LIMIT[0], space <= STOP_WINDOW && v <= STOP_SPEED ? 0 : space);
  if (space < 0.5 && v < 0.4) LIMIT[1] = 1;
  return brakeToStop(v, space, deceleration);
}

/** `o`, standing `s` metres along a path that starts `acc` ahead, if it is ahead of `car` and nearer than `best`. */
function nearer(o, s, car, samePath, acc, best) {
  if (o === car || o._aside || (samePath && (s < car._s || (s === car._s && o.id < car.id)))) return best;
  const d = acc + s;
  if (!(d < NEAREST[0])) return best;
  NEAREST[0] = d;
  return o;
}

function nearestOn(cars, car, samePath, acc, best) {
  for (const o of cars) best = nearer(o, o._s, car, samePath, acc, best);
  return best;
}

/** Whether nobody on the path is further along than `car`. */
function isFirst(cars, car) {
  for (const o of cars) if (o !== car && o._s > car._s) return false;
  return true;
}

/** First point on the segment that reaches a vehicle footprint expanded by the approaching car's half-width. */
function vehicleEntry(o, ax, az, dx, dz, pad) {
  const x = ax - o.x, z = az - o.z;
  const along = x * o.fx + z * o.fz;
  const side = -x * o.fz + z * o.fx;
  const advance = dx * o.fx + dz * o.fz;
  const slide = -dx * o.fz + dz * o.fx;
  const length = o.r + pad, width = o.halfWidth + pad;
  let enter = 0, leave = 1;
  if (Math.abs(advance) < 1e-9) {
    if (Math.abs(along) > length) return Infinity;
  } else {
    const a = (-length - along) / advance, b = (length - along) / advance;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
  }
  if (Math.abs(slide) < 1e-9) {
    if (Math.abs(side) > width) return Infinity;
  } else {
    const a = (-width - side) / slide, b = (width - side) / slide;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
  }
  return enter <= leave ? enter : Infinity;
}

// ---------- polyline helpers ----------

function dedupe(pts) {
  const out = [];
  for (const p of pts) if (!out.length || hypot(p[0] - out.at(-1)[0], p[1] - out.at(-1)[1]) > 0.05) out.push([p[0], p[1]]);
  return out;
}

function cumulative(pts) {
  const cum = [0];
  if (pts.length < 2) return cum;
  let [x, z] = pts[0], along = 0;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    cum.push(along += hypot(p[0] - x, p[1] - z));
    x = p[0];
    z = p[1];
  }
  return cum;
}

/** Empties a short list but keeps its room: setting `length` to 0 gives that back, and the next car added asks for it again. */
function drain(list) { while (list.length) list.pop(); }

function firstStation(cum, station) {
  let low = 0, high = cum.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (cum[mid] < station) low = mid + 1;
    else high = mid;
  }
  return low;
}

/** Squared distance from (x, z) to the segment a-b. */
function segDist2(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
  const px = ax + dx * t - x, pz = az + dz * t - z;
  return px * px + pz * pz;
}

/** The point `s` metres along a path, written into `out`. */
function pointAt(pts, cum, s, out = [0, 0]) {
  const n = pts.length;
  if (s <= 0 || s >= cum[n - 1]) {
    const p = pts[s <= 0 ? 0 : n - 1];
    out[0] = p[0]; out[1] = p[1];
    return out;
  }
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (cum[m] <= s) lo = m;
    else hi = m;
  }
  const u = (s - cum[lo]) / (cum[hi] - cum[lo] || 1);
  out[0] = pts[lo][0] + (pts[hi][0] - pts[lo][0]) * u;
  out[1] = pts[lo][1] + (pts[hi][1] - pts[lo][1]) * u;
  return out;
}

function unit(dx, dz) {
  const l = hypot(dx, dz) || 1;
  return [dx / l, dz / l];
}

/** Direction of travel at the start of a polyline, averaged over the first few metres. */
function startDir(pts, d = 5, cum = cumulative(pts)) {
  const p = pointAt(pts, cum, Math.min(d, cum.at(-1)));
  return unit(p[0] - pts[0][0], p[1] - pts[0][1]);
}

/** Direction of travel at the end of a polyline. */
function endDir(pts, d = 5, cum = cumulative(pts)) {
  const p = pointAt(pts, cum, Math.max(0, cum.at(-1) - d));
  return unit(pts.at(-1)[0] - p[0], pts.at(-1)[1] - p[1]);
}

/** Signed turn from direction u to v: positive is a right turn. */
const turnAngle = (u, v) => Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]);

/** Offset a polyline sideways; positive is to the right of travel. Mitred corners. */
function offsetLine(pts, off) {
  const n = pts.length;
  const normals = [];
  for (let i = 0; i + 1 < n; i++) {
    const [dx, dz] = unit(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    normals.push([-dz, dx]);
  }
  return pts.map((p, i) => {
    const a = normals[Math.max(0, i - 1)];
    const b = normals[Math.min(n - 2, i)];
    let [mx, mz] = unit(a[0] + b[0], a[1] + b[1]);
    const k = 1 / Math.max(0.5, mx * b[0] + mz * b[1]);
    mx *= k;
    mz *= k;
    return [p[0] + mx * off, p[1] + mz * off];
  });
}

function trimStart(pts, d) {
  if (d <= 0) return pts;
  const cum = cumulative(pts);
  if (d >= cum.at(-1)) return [pts.at(-1)];
  let i = 0;
  while (cum[i + 1] <= d) i++;
  return [pointAt(pts, cum, d), ...pts.slice(i + 1)];
}

function trimEnd(pts, d) {
  return trimStart([...pts].reverse(), d).reverse();
}

/** Round each corner with a quadratic curve so lanes have no kinks. */
function roundCorners(pts) {
  if (pts.length < 3) return pts;
  const out = [pts[0]];
  for (let i = 1; i + 1 < pts.length; i++) {
    const p = pts[i];
    const a = pts[i - 1];
    const b = pts[i + 1];
    const la = hypot(p[0] - a[0], p[1] - a[1]);
    const lb = hypot(b[0] - p[0], b[1] - p[1]);
    const ua = unit(p[0] - a[0], p[1] - a[1]);
    const ub = unit(b[0] - p[0], b[1] - p[1]);
    const turn = Math.abs(turnAngle(ua, ub));
    if (turn < 0.03) { out.push(p); continue; }
    const c = Math.min(12, 0.4 * la, 0.4 * lb);
    const p0 = [p[0] - ua[0] * c, p[1] - ua[1] * c];
    const p2 = [p[0] + ub[0] * c, p[1] + ub[1] * c];
    const steps = Math.max(2, Math.ceil(turn / 0.08));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const w0 = (1 - t) * (1 - t);
      const w1 = 2 * t * (1 - t);
      const w2 = t * t;
      out.push([w0 * p0[0] + w1 * p[0] + w2 * p2[0], w0 * p0[1] + w1 * p[1] + w2 * p2[1]]);
    }
  }
  out.push(pts.at(-1));
  return dedupe(out);
}

/** Resample to about 1 m and relax the small kinks left by short segments; the ends stay put. */
function smoothLine(pts) {
  if (pts.length < 3) return pts;
  let n = 1;
  for (let i = 1; i < pts.length; i++) n += Math.max(1, Math.ceil(hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])));
  const xs = new Float64Array(n), zs = new Float64Array(n);
  xs[0] = pts[0][0];
  zs[0] = pts[0][1];
  for (let i = 1, at = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1];
    const [bx, bz] = pts[i];
    const steps = Math.max(1, Math.ceil(hypot(bx - ax, bz - az)));
    for (let k = 1; k <= steps; k++, at++) {
      xs[at] = ax + ((bx - ax) * k) / steps;
      zs[at] = az + ((bz - az) * k) / steps;
    }
  }
  // Save each point before smoothing it. The next point still needs
  // its left neighbour's position at the start of this pass.
  for (let it = 0; it < 6; it++) {
    let x = xs[0], z = zs[0];
    for (let i = 1; i + 1 < n; i++) {
      const px = xs[i], pz = zs[i];
      xs[i] = 0.25 * x + 0.5 * px + 0.25 * xs[i + 1];
      zs[i] = 0.25 * z + 0.5 * pz + 0.25 * zs[i + 1];
      x = px;
      z = pz;
    }
  }
  // Whole millimetres, without points that fall together.
  const out = [];
  let x = Infinity, z = Infinity;
  for (let i = 0; i < n; i++) {
    const nx = Math.round(xs[i] * 1000) / 1000, nz = Math.round(zs[i] * 1000) / 1000;
    if (i && !(hypot(nx - x, nz - z) > 0.05)) continue;
    out.push([x = nx, z = nz]);
  }
  return out;
}

// ---------- lanes ----------

/** Lateral offsets of a road's lanes for each direction, leftmost first (positive = right of travel). */
function laneOffsets(road) {
  // Surveyed lanes that do not lie evenly about the mapped line (street-lanes.js).
  if (road.laneCentres) return [{ dir: 1, offsets: road.laneCentres.along }, { dir: -1, offsets: road.laneCentres.against }];
  const lanes = Math.max(1, road.lanes | 0);
  if (road.oneway) {
    return [{ dir: 1, offsets: Array.from({ length: lanes }, (_, k) => (k - (lanes - 1) / 2) * LANE_W) }];
  }
  const per = Math.max(1, Math.floor(lanes / 2));
  const wide = road.laneWidth ?? LANE_W; // surveyed lane widths (kerb-parking.js)
  const base = (lanes <= 1 ? Math.min(SERVICE_OFFSET, Math.max(.5, (road.width ?? 9) / 2 - .95)) : wide / 2) + (road.turnLane ? LANE_W / 2 : 0);
  const offsets = Array.from({ length: per }, (_, k) => base + k * wide);
  return [{ dir: 1, offsets }, { dir: -1, offsets }];
}

/**
 * Build the lane graph.
 * @param {Array<{id:number, name:string, kind:string, lanes:number, width:number, speed:number, oneway:boolean,
 *   turnLane:boolean, pts:Array<[number, number]>, a:number, b:number}>} roads course.json roads; a and b index
 *   `junctions` for the first and last point, or are -1 at a dead end or the world edge
 * @param {Array<[number, number]>} junctions course.json junctions
 * @param {{minX:number, maxX:number, minZ:number, maxZ:number}} [bounds] world bounds; by default the extent of
 *   the roads, which reach the world edge wherever they leave it
 * @returns {Array<{id:number, roadId:number, segment:number, name:string, kind:string, dir:1|-1, index:number,
 *   count:number, pts:Array<[number, number]>, length:number, speed:number, from:number, to:number, next:number[],
 *   entry:boolean, exit:boolean, edge:number}>} lanes, each with its centre line offset to the right of travel and stopped short
 *   of junctions so turns have room. `segment` indexes `roads`; `index` counts lanes from the left (0) to the
 *   kerb (count - 1). `next` lists the lanes a car may continue into. `edge` is the room from the lane's centre line
 *   to the kerb, for pulling over.
 */
export function buildLanes(roads, junctions, bounds) {
  const pts = roads.map((r) => dedupe(r.pts));
  if (!bounds) {
    bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    for (const p of pts.flat()) {
      bounds.minX = Math.min(bounds.minX, p[0]);
      bounds.maxX = Math.max(bounds.maxX, p[0]);
      bounds.minZ = Math.min(bounds.minZ, p[1]);
      bounds.maxZ = Math.max(bounds.maxZ, p[1]);
    }
  }
  const edgeDist = (p) => Math.min(p[0] - bounds.minX, bounds.maxX - p[0], p[1] - bounds.minZ, bounds.maxZ - p[1]);
  const inside = (p) => edgeDist(p) >= 0.05;
  const lengths = [];
  const groups = roads.map(laneOffsets);

  // Which road ends meet at each junction, and the direction each road leaves it.
  const inc = junctions.map(() => []);
  roads.forEach((r, ri) => {
    if (pts[ri].length < 2) return;
    const cum = cumulative(pts[ri]);
    lengths[ri] = cum.at(-1);
    if (r.a >= 0 && r.a < junctions.length) inc[r.a].push({ ri, end: 'a', away: startDir(pts[ri], 5, cum) });
    if (r.b >= 0 && r.b < junctions.length) {
      const d = endDir(pts[ri], 5, cum);
      inc[r.b].push({ ri, end: 'b', away: [-d[0], -d[1]] });
    }
  });
  const arriving = (ri, end) => groups[ri].find((g) => (end === 'b' ? g.dir === 1 : g.dir === -1));
  const leaving = (ri, end) => groups[ri].find((g) => (end === 'a' ? g.dir === 1 : g.dir === -1));
  const mismatch = (g1, g2) => {
    if (!g1 || !g2) return 0;
    let m = 0;
    for (let k = 0; k < Math.min(g1.offsets.length, g2.offsets.length); k++) {
      m = Math.max(m, Math.abs(g1.offsets[g1.offsets.length - 1 - k] - g2.offsets[g2.offsets.length - 1 - k]));
    }
    return m;
  };

  /** How far a road's lanes stop short of the junction at one end. */
  const setback = (ri, end) => {
    const r = roads[ri];
    const j = end === 'a' ? r.a : r.b;
    const endPt = end === 'a' ? pts[ri][0] : pts[ri].at(-1);
    let s;
    if (j < 0 || j >= junctions.length) {
      s = EDGE_KINDS.has(r.kind) && edgeDist(endPt) < 1 ? 0 : 5;
    } else {
      const me = inc[j].find((o) => o.ri === ri && o.end === end);
      const others = inc[j].filter((o) => o !== me);
      s = others.length ? 1.5 : 3;
      for (const o of others) {
        const cross = Math.abs(me.away[0] * o.away[1] - me.away[1] * o.away[0]);
        const dot = me.away[0] * o.away[0] + me.away[1] * o.away[1];
        s = Math.max(s, 1 + (roads[o.ri].width / 2) * cross);
        // Room to turn between the two roads on a radius of about 5 m.
        const turn = Math.PI - Math.acos(clamp(dot, -1, 1));
        if (turn < U_TURN) s = Math.max(s, 1 + Math.min(10, TURN_RADIUS * Math.tan(turn / 2)));
        if (dot < -0.82) {
          // Straight on into another road: leave room to shift sideways between their lanes.
          const m = Math.max(mismatch(arriving(ri, end), leaving(o.ri, o.end)), mismatch(arriving(o.ri, o.end), leaving(ri, end)));
          s = Math.max(s, 1 + 1.25 * m);
        }
      }
    }
    return Math.min(s, 0.4 * lengths[ri]);
  };

  const lanes = [];
  // A lane's heading is shared by every possible turn. Compute both ends
  // while we have the distance table and discard them after linking.
  const starts = [], ends = [];
  roads.forEach((r, ri) => {
    if (pts[ri].length < 2) return;
    for (const g of groups[ri]) {
      const base = g.dir === 1 ? pts[ri] : [...pts[ri]].reverse();
      const from = g.dir === 1 ? r.a : r.b;
      const to = g.dir === 1 ? r.b : r.a;
      const startEnd = g.dir === 1 ? 'a' : 'b';
      const endEnd = g.dir === 1 ? 'b' : 'a';
      const entry = from < 0 && EDGE_KINDS.has(r.kind) && edgeDist(base[0]) < 1;
      const exit = to < 0 && EDGE_KINDS.has(r.kind) && edgeDist(base.at(-1)) < 1;
      g.offsets.forEach((off, k) => {
        // Roads hugging the world edge would put their outer lane just outside it.
        let lp = offsetLine(base, off).map(([x, z]) => [
          clamp(x, bounds.minX + 0.1, bounds.maxX - 0.1), clamp(z, bounds.minZ + 0.1, bounds.maxZ - 0.1)]);
        lp = trimStart(lp, setback(ri, startEnd));
        lp = trimEnd(lp, setback(ri, endEnd));
        for (let n = 0; n < 40 && lp.length > 1 && !inside(lp[0]); n++) lp = trimStart(lp, 0.25);
        for (let n = 0; n < 40 && lp.length > 1 && !inside(lp.at(-1)); n++) lp = trimEnd(lp, 0.25);
        lp = smoothLine(roundCorners(lp));
        if (lp.length < 2) lp = [lp[0], [lp[0][0] + 1e-3, lp[0][1]]];
        const cum = cumulative(lp);
        starts.push(startDir(lp, 5, cum));
        ends.push(endDir(lp, 5, cum));
        lanes.push({
          id: lanes.length, roadId: r.id, segment: ri, name: r.name ?? '', kind: r.kind, dir: g.dir, index: k,
          count: g.offsets.length, pts: lp, length: cum.at(-1), speed: r.speed, from, to, next: [], entry, exit,
          // Room from the lane centre to the kerb (m), for pulling over; inner lanes have half a lane.
          // A parking lane inside the kerbs (travelWidth) is not room to pull over into.
          edge: k === g.offsets.length - 1 && Number.isFinite(r.width) ? Math.max((r.laneWidth ?? LANE_W) / 2, (r.travelWidth ?? r.width) / 2 - Math.abs(off)) : LANE_W / 2,
        });
      });
    }
  });

  // Links.
  const startsAt = new Map();
  for (const l of lanes) {
    if (l.from < 0) continue;
    if (!startsAt.has(l.from)) startsAt.set(l.from, []);
    startsAt.get(l.from).push(l);
  }
  const reverseOf = (l) => lanes.filter((m) => m.segment === l.segment && m.dir !== l.dir);
  for (const l of lanes) {
    let options;
    if (l.to >= 0) {
      const here = startsAt.get(l.to) ?? [];
      const others = here.filter((m) => m.segment !== l.segment);
      const ahead = others.filter((m) => Math.abs(turnAngle(ends[l.id], starts[m.id])) < U_TURN);
      options = ahead.length ? ahead : others.length ? others : here;
    } else {
      options = l.exit ? [] : reverseOf(l); // a dead end at the edge of the map: turn round
    }
    const bySide = new Map();
    for (const m of options) {
      const key = `${m.segment}:${m.dir}`;
      if (!bySide.has(key)) bySide.set(key, []);
      bySide.get(key).push(m);
    }
    const sides = [...bySide.values()].map((g) => g.sort((a, b) => a.index - b.index));
    const fromKerb = l.count - 1 - l.index;
    for (const g of sides) {
      const turn = turnAngle(ends[l.id], starts[g[0].id]);
      if (Math.abs(turn) < STRAIGHT) l.next.push(g[Math.max(0, g.length - 1 - fromKerb)].id);
      else if (turn > 0 && l.index === l.count - 1) l.next.push(g.at(-1).id); // right turns from the kerb lane
      else if (turn < 0 && l.index === 0) l.next.push(g[0].id); // left turns from the inside lane
    }
    if (!l.next.length) for (const g of sides) l.next.push(g[Math.min(l.index, g.length - 1)].id);
  }
  return lanes;
}

// ---------- paths the cars drive ----------

/**
 * A drivable polyline with arc lengths and a speed limit at every point. The town has half a million of these points,
 * and cars drive only near the players: a path works its own out when it is first asked (25 MB and 0.1 s for all of
 * them), keeps the points it was given (nobody moves a point in place) and makes only those in between.
 */
/** A line of points in a row of whole millimetres shared by many (Traffic.packLanes), read like the lists it was. */
class PackedLine {
  constructor(mm, from, count) { this.mm = mm; this.from = from; this.count = count; }
  x(i) { return this.mm[this.from + 2 * i] / 1000; }
  z(i) { return this.mm[this.from + 2 * i + 1] / 1000; }
  points() { return Array.from({ length: this.count }, (_, i) => [this.x(i), this.z(i)]); }
}
const PACKED = Symbol('packed line');
const listed = { pts: null, get count() { return this.pts.length; }, x(i) { return this.pts[i][0]; }, z(i) { return this.pts[i][1]; } };
/** A lane's points one by one, without making lists of a packed one. */
const lineOf = (lane) => lane[PACKED] ?? (listed.pts = lane.pts, listed);

const NOBODY = new Set(); // most of the 14,000 paths never see a car
function hold(path, car) {
  if (path.holders === NOBODY) path.holders = new Set();
  path.holders.add(car);
  path.moves.held |= path.bit;
}

function unhold(path, car) {
  if (path.holders.delete(car) && !path.holders.size) path.moves.held &= ~path.bit;
}

// The turn reservations persist. The active drivers and approaching traffic are
// rebuilt with the same lists they describe, including after a host handoff.
function clearTraffic(p) {
  drain(p.cars);
  drain(p.approach);
  if (p.lane >= 0) {
    p.slow = null;
    p.exitDirty = false;
  } else {
    p.activeCount = p.priorityCount = 0;
    p.moves.active = p.moves.priority = p.moves.dirty = p.moves.zero;
  }
}

function coming(o, drivers) {
  if (o._redStop || (drivers && o.speed < 0.7 && (o._wait || o._stuck > 0.5 || o.incident))) return false;
  const dEnd = o._route[0].length - o._s;
  return dEnd < 15 || dEnd / Math.max(o.speed, 1) < YIELD_TIME;
}

function activeHolder(car) {
  return !car._aside && !car.disabled && !car.wrecked && !car.abandoned && car._stuck < 3.5 && car._jam < 4.5;
}

// Multiple drivers can share a turn. Changing one driver's mind must not clear
// the bit while another still holds the turn or approaches with priority.
function indexTurn(conn, car, drivers, stops, before) {
  const active = drivers && car._holds.size && activeHolder(car);
  const priority = car._route[0] !== conn && !conn.yielding && stops[conn.fromLane] === null && coming(car, drivers);
  const flags = (active ? 1 : 0) | (priority ? 2 : 0);
  const changed = before ^ flags;
  if (changed & 1) {
    conn.activeCount += active ? 1 : -1;
    if (conn.activeCount) conn.moves.active |= conn.bit;
    else conn.moves.active &= ~conn.bit;
  }
  if (changed & 2) {
    conn.priorityCount += priority ? 1 : -1;
    if (conn.priorityCount) conn.moves.priority |= conn.bit;
    else conn.moves.priority &= ~conn.bit;
  }
  car._turnFlags = flags;
}

function indexExit(path, car) {
  const other = path.slow;
  if (!other || car._s - car.length / 2 < other._s - other.length / 2) path.slow = car;
}

// A sliding body can change another car's speed or damage in the middle of
// driver decisions. Only the paths in that collision query need live checks.
function markImpactCandidate(car) {
  if (car._aside) return;
  const p = car._route?.[0];
  if (!p) return;
  const turn = p.lane < 0 ? p : car._route[1];
  if (p.lane >= 0) p.exitDirty = true;
  if (turn && turn.lane < 0) turn.moves.dirty |= turn.bit;
}

class Path {
  constructor(line, speed) {
    this.line = line; // as given, or packed
    this.speed = speed;
    this.cars = [];
    this.approach = [];
    this.slow = null;
    this.exitDirty = false;
    this.holders = NOBODY;
    this._pts = this._cum = this._vlim = null;
    this._length = 0;
  }
  _measure() {
    const { pts, cum, length, vlim } = measurePath(this.line instanceof PackedLine ? this.line.points() : this.line, this.speed);
    this._pts = pts;
    this._cum = cum;
    this._length = length;
    this._vlim = vlim;
  }
  get pts() { if (this._pts === null) this._measure(); return this._pts; }
  get cum() { if (this._pts === null) this._measure(); return this._cum; }
  get length() { if (this._pts === null) this._measure(); return this._length; }
  get vlim() { if (this._pts === null) this._measure(); return this._vlim; }
  /** Drive along another line (the end of an on-ramp). */
  follow({ pts, cum, length, vlim }) {
    this._pts = pts;
    this._cum = cum;
    this._length = length;
    this._vlim = vlim;
  }
}

function measurePath(pts, speed) {
  let dense = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1];
    const [bx, bz] = pts[i];
    const n = Math.max(1, Math.ceil(hypot(bx - ax, bz - az) / 2));
    for (let k = 1; k < n; k++) dense.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
    const x = ax + (bx - ax), z = az + (bz - az);
    dense.push(x === bx && z === bz ? pts[i] : [x, z]);
  }
  // Copies without the spare room that pushing leaves behind; the very same line needs no copy at all.
  dense = dense.length === pts.length && dense.every((p, i) => p === pts[i]) ? pts : dense.slice();
  const cum = cumulative(dense).slice();
  const length = cum.at(-1);
  const vlim = new Float64Array(dense.length);
  const c = Math.min(4, length / 2);
  let lastStart = -1;
  for (let i = 0; i < dense.length; i++) {
    let r = Infinity;
    if (c > 0.2) {
      const s1 = clamp(cum[i] - c, 0, Math.max(0, length - 2 * c));
      // Near either endpoint, several stations use exactly the same
      // three samples. Short junction turns often share a single radius.
      if (s1 === lastStart) { vlim[i] = vlim[i - 1]; continue; }
      lastStart = s1;
      const a = pointAt(dense, cum, s1);
      const b = pointAt(dense, cum, s1 + c);
      const d = pointAt(dense, cum, s1 + 2 * c);
      const area2 = Math.abs((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]));
      if (area2 > 1e-9) {
        const ab = hypot(b[0] - a[0], b[1] - a[1]);
        const bd = hypot(d[0] - b[0], d[1] - b[1]);
        const ad = hypot(d[0] - a[0], d[1] - a[1]);
        r = (ab * bd * ad) / (2 * area2);
      }
    }
    vlim[i] = Math.min(speed, Math.sqrt(LAT_ACCEL * r));
  }
  return { pts: dense, cum, length, vlim };
}

/** May the line pass within a few metres of a box's middle? Asked every 8 m at most, so the boxes are larger than what is looked for. */
function beside(near, line) {
  const last = line.count - 1;
  let ax = line.x(0), az = line.z(0);
  if (near(ax, az).length) return true;
  for (let i = 1; i <= last; i++) {
    const dx = line.x(i) - ax, dz = line.z(i) - az, d2 = dx * dx + dz * dz;
    if (d2 < 36 && i < last) continue;
    const n = Math.max(1, Math.ceil(Math.sqrt(d2) / 8));
    for (let k = 1; k <= n; k++) if (near(ax + dx * k / n, az + dz * k / n).length) return true;
    ax += dx;
    az += dz;
  }
  return false;
}

function unpacked() { return this[PACKED].points(); } // one for all lanes, so they keep one shape

/** Project a roadside sign onto the last stretch of its approach lane. */
function stopStation(path, sign) {
  let best = Infinity;
  let station = path.length;
  for (let i = path.pts.length - 1; i > 0 && path.length - path.cum[i] < STOP_LOOKBACK; i--) {
    const [ax, az] = path.pts[i - 1], [bx, bz] = path.pts[i];
    const dx = bx - ax, dz = bz - az, length2 = dx * dx + dz * dz;
    if (length2 < 1e-8) continue;
    const t = clamp(((sign.x - ax) * dx + (sign.z - az) * dz) / length2, 0, 1);
    const d = (ax + t * dx - sign.x) ** 2 + (az + t * dz - sign.z) ** 2;
    if (d >= best) continue;
    best = d;
    station = path.cum[i - 1] + t * Math.sqrt(length2);
  }
  return station;
}

function bezier(p0, p1, p2, p3, n) {
  const out = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const u = 1 - t;
    const a = u * u * u;
    const b = 3 * u * u * t;
    const c = 3 * u * t * t;
    const d = t * t * t;
    out.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]);
  }
  return out;
}

function pick(rng, items, weight) {
  let total = 0;
  for (const it of items) total += weight(it);
  if (total <= 0) return null;
  let r = rng() * total;
  for (const it of items) {
    r -= weight(it);
    if (r < 0) return it;
  }
  return items.at(-1);
}

/** Whether a car holds, or is in, a turn out of a lane. */
function commits(car, laneId) {
  for (const c of car._holds) if (c.fromLane === laneId) return true;
  return false;
}

/** What the driver being stepped has decided so far (`_drive`): pedal, sudden braking, place in the lane. One record, all fractions. */
const ACT = { a: 0.5, hazard: 0.5, aside: 0.5, crawl: 0.5, wait: false, still: false, blocked: null };

/** Something to brake for: a disc, or a vehicle once halfWidth, fx and fz are set. `kerb` is the live car parked there. */
const obstacle = (x, y, z, r, owner) => ({ x, y, z, r, halfWidth: undefined, fx: 0, fz: -1, owner, speed: owner === undefined ? undefined : 0, empty: undefined, kerb: undefined });
settleShape(obstacle(0, 0, 0, 0, null));

/** A stopped car as an obstacle for the others (the record is kept on the car and reused). */
/** Fastest a car moves sideways (m/s) at speed v: wheels hard over at a crawl, a gentle drift at speed. */
const sideways = (v) => Math.min(2.5, Math.max(0.3 * v, Math.min(1.2, 0.62 * v)) + 0.05);

function asideObstacle(c) {
  const o = c._obs ??= obstacle(0, undefined, 0, 0, c);
  o.x = c.x; o.y = c.y; o.z = c.z;
  o.r = c.length / 2;
  o.halfWidth = c.width / 2;
  o.fx = Math.sin(c.heading);
  o.fz = -Math.cos(c.heading);
  o.speed = c.speed;
  return o;
}

/** A driver on foot as an obstacle. */
function walkerObstacle(d, owner) {
  const o = d._obs ??= obstacle(0, undefined, 0, 0.45, null);
  o.x = d.x; o.z = d.z;
  o.owner = owner;
  return o;
}

function someoneNear(players, x, z, r) {
  for (const p of players ?? NEVER) {
    if (p && Number.isFinite(p.x) && Number.isFinite(p.z) && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r
        && hypot(p.x - x, p.z - z) < r) return true;
  }
  return false;
}

/**
 * Driver and body state that is not part of the snapshot: temperament (from the id), damage, swerves, incidents.
 * Health (as vehicle.js, so collisions dent and smoke the car) only when drivers react to crashes.
 */
function driverFields(car, drivers) {
  car.temperament = temperOf(car.id);
  car.temper = car.temperament.name;
  if (drivers) car.maxHealth = car.health = (CLASS[car.kind] ?? CLASS.car).health;
  car._healthSeen = car.health;
  car._speedSeen = car.speed;
}

/** Every property a traffic car ever has (object-shape.js says why); undefined means "not so far". */
function carRecord(id, kind, color, size, lane, factor, route, s, back, speed) {
  return {
    id, x: 0, y: undefined, z: 0, heading: 0, speed, kind, color, length: size.length, width: size.width, lane, via: null,
    _factor: factor, _route: route, _s: s, _back: back, _stuck: 0, _holds: new Set(), _turnFlags: 0,
    temperament: null, temper: '', health: undefined, maxHealth: undefined, _healthSeen: undefined,
    _speedSeen: speed, _latSeen: 0, _fleeUntil: -1, _limp: false, abandoned: false,
    _sirenUntil: -1, _shiftTo: 0, _latAccel: PASS_ACCEL, _aside: false, indicator: undefined,
    _ds: 0, _nv: 0,
    _shift: 0, _shiftV: 0, _evadeTo: 0, _evadeUntil: -1, _evadeObs: null,
    _hazard: -1, _reacted: false, _decel: 0,
    _blocked: 0, _hornAt: 0, _honked: -Infinity, _flashUntil: -1, _tailgate: 0, flashing: false,
    _startAt: -1, _rtor: 0, _rtorGo: false, _stopArrived: null,
    _holdUntil: -1, _pull: false, _yield: false, _reaction: 1, _abandonAt: 0,
    _heldA: 0, _lastA: 0, _leadHard: false, _leadId: -1, _cutIn: false,
    incident: null, driver: null, disabled: false, _parked: false,
    _body: null, sliding: false, _offroad: false, stranded: false, _yawBack: 0,
    _slideAt: 0, _slideReact: 1, _restFor: 0,
    _redStop: false, _wait: false, _junctionQueue: false, _waitingRed: false, _waitingStop: false, _waitingPull: false,
    braking: false, _brakeUntil: -Infinity, _jam: 0, _jWait: 0, _stopPath: null, _stopWait: 0,
    _obs: null, _round: null, _gives: -9, _spooked: 0, _swerveAt: -Infinity, _sideOffset: 0, _yawOffset: 0, _fit: undefined,
    lat: undefined, crashYaw: undefined, damageZone: undefined, lastHit: undefined, wrecked: undefined,
  };
}
settleShape(carRecord(0, 'car', 0, { length: 0, width: 0 }, 0, 0, null, 0, null, 0), ['id', 'color', 'lane', '_leadId']);

/**
 * Cars driving the lane graph.
 *
 * Each car is `{ id, x, z, heading, speed, kind, color, length, width, lane, via }`: `id` is a stable integer, `lane`
 * is the id of the lane it is on, or is turning into while `via` (`{ from, to, pts }`, the curve through the
 * junction) is set.
 *
 * Free-roam hooks: `takeCar` lifts a car out of the simulation, `setObstacles` makes cars brake and wait for discs
 * (players, parked vehicles), `signals` and `stopSigns` control junctions, and `snapshot` /
 * `applySnapshot` hand the traffic to another instance (a new room host). None of them touch the random sequence, so
 * a seed gives the same traffic when they are not used.
 *
 * Drivers (traffic-drivers.js) have a temperament from their id (`car.temper`: cautious, normal or aggressive), react
 * to sudden hazards after a perception-reaction time, brake as hard as their brakes allow, swerve or ease round things
 * when there is room, honk when blocked and flash their lights when held up. Four-way stops go in arrival order, a
 * right turn on red follows a full stop, and everyone pulls over for `setSirens`. A car that is hit (`car.health`
 * drops, or `struck`) stops with its hazards on (`car.disabled`) and its driver may get out (`car.driver`, also in
 * `walkers`), inspect the damage, argue, call, flee, or drive on damaged; a broken car pulls over and waits.
 * `drainEvents` lists horns, flashes and drivers getting out for sound and pedestrians. Hooks for other systems:
 * `carsNear`, `doorOf`, `hold`, `release`, `pullOver`, `ejectDriver`.
 *
 * With `physics` (vehicle.js), a car knocked hard sideways or spun near the local player leaves its lane and slides
 * under `vehicleStep` (`car.sliding`), braking once its driver reacts, through fences, poles and weak walls when
 * `setBreakables` supplies the destruction view's obstacles. Where it stops, a drivable car near its lane pulls back
 * in once the incident is over; one off the road, across it or broken stays (`car.stranded`) until it is towed.
 * `breakables(v, near)` gives other cars driven with `vehicleStep` (police) the same obstacles.
 */
export class Traffic {
  /**
   * @param {ReturnType<typeof buildLanes>} lanes
   * @param {{rng?: () => number, maxCars?: number, signals?: Array<{x:number, z:number, junction?:number,
   *   group?:string, approaches?:Array<{segment:number, dir:number, axis:0|1}>}>,
   *   stopSigns?: Array<{segment:number, dir:number, junction:number, x:number, z:number}>,
   *   roadHeight?: (x:number, z:number, roadId:number) => number, drivers?: boolean}} [options] a seeded rng
   *   makes the traffic repeatable. `signals` are junction positions: the lanes entering each such junction take
   *   turns by approach axis, 19 s green each way with a 4 s clearance interval (a 46 s cycle on simulation time,
   *   offset by 7 s per signal). A reserved turn can finish through the clearance interval while other cars stop.
   *   `drivers` turns on the drivers of traffic-drivers.js (temperaments, reaction times, swerves, horns, four-way
   *   stop order, right on red, crashes); without it every driver is the same steady one.
   *   `physics` ({world, newVehicle, vehicleStep} from vehicle.js, with `drivers`) lets hard-hit cars slide off
   *   their lane on the tyre model.
   *   `demand(time, x, z)` gives the share (0-1) of maxCars out at this hour round a spot (town-clock.js).
   */
  constructor(lanes, { rng = Math.random, maxCars = 30, signals = [], stopSigns = [], performanceCars = false, bikes = false, roadHeight = null, streetLife = false, drivers = false, physics = null, demand = null } = {}) {
    this.lanes = lanes;
    this.demand = typeof demand === 'function' ? demand : null;
    this.performanceCars = performanceCars;
    this.bikes = bikes; // some of the cars are motorcycles (bike-places.js trafficBike)
    this.roadHeight = roadHeight;
    this.rng = rng;
    this.maxCars = maxCars;
    /** @type {Array<object>} */
    this.cars = [];
    this.time = 0;
    /** Cars cleared away after standing still for a minute (a safety net against gridlock). */
    this.removedStuck = 0;
    this._id = 1;
    this._spawnClock = streetLife ? SPAWN_EVERY : 0;
    this._lastFocus = streetLife ? new Map() : null;
    this._paths = lanes.map((l) => Object.assign(new Path(l.pts, l.speed), { lane: l.id, conn: null }));
    this._links = new Map();
    this._conns = [];
    this._buildConnectors();
    this._entries = lanes.filter((l) => l.entry);
    this._spawnGrid = null;
    this._obstacles = [];
    this._obstaclePool = [];
    this._fastPool = [];
    this._fast = [];
    this._taken = [];
    this._clock = 0;
    this._sirens = [];
    this._threats = NEVER;
    this._extra = []; // parked-aside cars and drivers on foot, as obstacles for the others
    this._kerbOn = new Map(); // lane id -> cars parked at its kerb, standing partly in the lane
    this._kerbNear = []; // those on the plan of the car being stepped
    this._loose = []; // drivers on foot whose car is gone (pulled out of it, or fled)
    /** Drivers out of their cars this step: `{id, carId, x, z, heading, anim, look, speed, temper}`. */
    this.walkers = [];
    /** Horns, flashes, crashes and drivers getting out since the last `drainEvents`. */
    this.events = [];
    this._spareEvents = [];
    /** Disabled or abandoned cars cleared away once nobody was near. */
    this.towed = 0;
    this._players = null;
    this._near = [];
    this._hitObs = null;
    this._hitLat = 0;
    this._hitHalf = 0;
    this._ictx = { players: NEVER, aside: 0, car: null, emit: (type, extra) => this._emit(this._ictx.car, type, extra),
      seen: (x, z) => inSight(this._ictx.players, x, z, LOOSE_GONE) }; // a driver who ran off only leaves out of sight
    /** Drivers react, swerve, honk and keep to temperaments (traffic-drivers.js). */
    this.drivers = !!drivers;
    this._phys = typeof physics?.vehicleStep === 'function' && typeof physics?.newVehicle === 'function' && physics.world
      ? physics : null;
    this._breakables = null;
    this._local = null; // the local player (first in `players`)
    this._slides = 0;
    this._slideOthers = [];
    this._slideOpts = { others: this._slideOthers, wetness: 0, fixtures: undefined, openings: undefined, onImpact: undefined };
    this._slideInput = { throttle: 0, steer: 0, brake: false, handbrake: false };
    this._signalOf = this._buildSignals(Array.isArray(signals) ? signals : []);
    this._signalsByApproach = new Map();
    for (const lane of lanes) {
      const signal = this._signalOf[lane.id];
      if (signal) this._signalsByApproach.set(approachKey(lane.segment, lane.dir), signal);
    }
    const signs = new Map((Array.isArray(stopSigns) ? stopSigns : [])
      .filter(s => s && Number.isInteger(s.segment) && (s.dir === 1 || s.dir === -1) && Number.isFinite(s.x) && Number.isFinite(s.z))
      .map(s => [approachKey(s.segment, s.dir), s]));
    this._stopAt = lanes.map(lane => {
      const sign = signs.get(approachKey(lane.segment, lane.dir));
      if (!sign || sign.junction !== lane.to || !lane.next.length || this._signalOf[lane.id]) return null;
      return stopStation(this._paths[lane.id], sign);
    });
    for (let i = 0; i < maxCars; i++) this._spawnAlong();
  }

  /** For each lane entering a signalled junction, its phase (0 or 1, by approach axis) and the signal's offset. */
  _buildSignals(signals) {
    const of = new Array(this.lanes.length).fill(null);
    if (!signals.length) return of;
    const ends = new Map();
    for (const l of this.lanes) {
      if (l.to < 0) continue;
      if (!ends.has(l.to)) ends.set(l.to, []);
      ends.get(l.to).push(l);
    }
    const centres = [...ends.entries()].map(([j, ls]) => ({
      j, ls, x: ls.reduce((a, l) => a + l.pts.at(-1)[0], 0) / ls.length, z: ls.reduce((a, l) => a + l.pts.at(-1)[1], 0) / ls.length,
    }));
    const groupOffsets = new Map();
    signals.forEach((sig, i) => {
      if (!sig || !Number.isFinite(sig.x) || !Number.isFinite(sig.z)) return;
      let approaches = ends.get(sig.junction);
      if (!approaches) {
        let bestD = SIGNAL_MATCH;
        for (const c of centres) {
          const d = hypot(c.x - sig.x, c.z - sig.z);
          if (d < bestD) { bestD = d; approaches = c.ls; }
        }
      }
      if (!approaches) return;
      const ls = [...approaches].sort((a, b) => a.id - b.id);
      const main = endDir(ls[0].pts);
      const cycleOffset = (i * 7) % SIGNAL_CYCLE;
      if (sig.group && !groupOffsets.has(sig.group)) groupOffsets.set(sig.group, cycleOffset);
      const offset = groupOffsets.get(sig.group) ?? cycleOffset;
      const mounted = sig.approaches && new Map(sig.approaches.map(a => [approachKey(a.segment, a.dir), a.axis]));
      for (const l of ls) {
        const d = endDir(l.pts);
        const phase = mounted ? mounted.get(approachKey(l.segment, l.dir))
          : Number(Math.abs(d[0] * main[0] + d[1] * main[1]) < Math.SQRT1_2);
        if (phase === 0 || phase === 1) of[l.id] = { phase, offset };
      }
    });
    return of;
  }

  _green(sig) {
    return this._signalPhase(sig) === 'green';
  }

  _signalSeconds(sig) {
    const u = (((this._clock + sig.offset) % SIGNAL_CYCLE) + SIGNAL_CYCLE) % SIGNAL_CYCLE;
    const start = sig.phase === 0 ? 0 : SIGNAL_GREEN + SIGNAL_CLEAR;
    return u >= start ? u - start : u + (SIGNAL_CYCLE - start);
  }

  _signalPhase(sig) {
    const elapsed = this._signalSeconds(sig);
    if (elapsed < SIGNAL_GREEN) return 'green';
    if (elapsed < SIGNAL_GREEN + SIGNAL_AMBER) return 'amber';
    return 'red';
  }

  /** The lamp shown to cars entering a junction from the specified road segment. */
  signalLampAt(segment, dir) {
    const signal = this._signalsByApproach.get(approachKey(segment, dir));
    return signal ? this._signalPhase(signal) : null;
  }

  /**
   * The light at the end of a lane.
   * @param {number} laneId
   * @returns {'green'|'red'|null} null when the lane does not enter a signalled junction
   */
  signalAt(laneId) {
    const sig = this._signalOf[laneId];
    if (!sig) return null;
    return this._green(sig) ? 'green' : 'red';
  }

  /**
   * Replace the obstacles cars brake for. People have world-space discs. Vehicles use their oriented width
   * and half-length so a parked car in the next lane doesn't block this one.
   * @param {Array<{x:number, z:number, y?:number, r:number, width?:number, heading?:number, empty?:boolean}>} list
   *   `empty`: a vehicle left standing with nobody in it, which drivers never take for a queue
   */
  setObstacles(list) {
    const obstacles = this._obstacles, fast = this._fast;
    let n = 0, m = 0; // the records stay in their lists' pools from step to step
    for (const o of Array.isArray(list) ? list : NEVER) {
      if (!o || !Number.isFinite(o.x) || !Number.isFinite(o.z)) continue;
      const heading = Number.isFinite(o.heading), wide = Number.isFinite(o.width);
      if (Number.isFinite(o.r) && o.r >= 0) {
        const at = this._obstaclePool[n] ??= obstacle(0, 0, 0, 0);
        at.x = o.x;
        at.y = Number.isFinite(o.y) ? o.y : NaN;
        at.z = o.z;
        at.r = o.r;
        at.empty = o.empty === true;
        at.halfWidth = undefined;
        if (heading && wide && o.width > 0) {
          at.halfWidth = o.width / 2;
          at.fx = Math.sin(o.heading);
          at.fz = -Math.cos(o.heading);
        }
        obstacles[n++] = at;
      }
      // Vehicles on the move (players): drivers see them coming and get out of the way (`_dodgeThreat`).
      if (!heading || !Number.isFinite(o.speed) || Math.abs(o.speed) < 4 || o.airborne) continue;
      const at = this._fastPool[m] ??= { x: 0.5, y: 0.5, z: 0.5, vx: 0.5, vz: 0.5, half: 0.5 };
      at.x = o.x;
      at.y = Number.isFinite(o.y) ? o.y : NaN;
      at.z = o.z;
      at.vx = Math.sin(o.heading) * o.speed;
      at.vz = -Math.cos(o.heading) * o.speed;
      at.half = wide ? o.width / 2 : Math.min(1.2, o.r ?? 1);
      fast[m++] = at;
    }
    obstacles.length = n;
    fast.length = m;
  }

  /**
   * Cars parked at the kerb of streets without a parking lane, standing partly in the traffic lane
   * (parked-streets.js `inLane`). They are looked up by lane, so streets without any cost nothing; one that has been
   * driven off or shoved away no longer counts here (a moved car arrives through setObstacles).
   * @param {Array<{x:number, z:number, heading:number, width:number, length:number, car:object}>} list `car` is
   *   the live vehicle, whose own x and z tell whether it still stands there
   */
  setKerbCars(list) {
    this._kerbOn = new Map();
    const cars = (Array.isArray(list) ? list : []).filter(v => v && Number.isFinite(v.x) && Number.isFinite(v.z) && Number.isFinite(v.heading) && v.width > 0 && v.length > 0 && v.car);
    if (!cars.length) return;
    const near = boxGrid(cars.map(({ x, z }) => [x - 9, z - 9, x + 9, z + 9]));
    for (const lane of this.lanes) {
      const path = this._paths[lane.id];
      const line = path.merge ? lineOf(path) : lineOf(lane); // an on-ramp ends beside the line it was given
      if (!beside(near, line)) continue;
      const n = line.count;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let i = 0; i < n; i++) {
        const x = line.x(i), z = line.z(i);
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
      for (const v of cars) {
        if (v.x < x0 - 3 || v.x > x1 + 3 || v.z < z0 - 3 || v.z > z1 + 3) continue;
        const reach = 1.1 + KERB_ROOM + v.width / 2; // to a passing car's side
        let on = false;
        for (let i = 0; i + 1 < n && !on; i++) {
          const ax = line.x(i), az = line.z(i), dx = line.x(i + 1) - ax, dz = line.z(i + 1) - az;
          const t = clamp(((v.x - ax) * dx + (v.z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
          on = hypot(v.x - ax - t * dx, v.z - az - t * dz) < reach;
        }
        if (!on) continue;
        if (!this._kerbOn.has(lane.id)) this._kerbOn.set(lane.id, []);
        this._kerbOn.get(lane.id).push(Object.assign(obstacle(v.x, undefined, v.z, v.length / 2), { halfWidth: v.width / 2,
          fx: Math.sin(v.heading), fz: -Math.cos(v.heading), kerb: v.car }));
      }
    }
  }

  /**
   * Phones, once the city stands: the lanes' points in one row of whole millimetres, which they were rounded to, a
   * sixth of the memory. `lane.pts` makes the lists again for whoever asks, so ask once and not in a loop.
   */
  packLanes() {
    this._spawnGrid ??= this._buildSpawnGrid(); // looks at every lane
    const mm = new Int32Array(2 * this.lanes.reduce((n, lane) => n + (lane[PACKED] ? 0 : lane.pts.length), 0));
    let at = 0;
    for (const lane of this.lanes) {
      if (lane[PACKED]) continue;
      const { pts } = lane, from = at;
      let whole = true;
      for (const [x, z] of pts) {
        mm[at] = Math.round(x * 1000);
        mm[at + 1] = Math.round(z * 1000);
        whole &&= mm[at] / 1000 === x && mm[at + 1] / 1000 === z;
        at += 2;
      }
      if (!whole) { at = from; continue; } // the shortest lanes are as the map has them
      const path = this._paths[lane.id], line = lane[PACKED] = new PackedLine(mm, from, pts.length);
      if (path.line === pts) path.line = line;
      Object.defineProperty(lane, 'pts', { get: unpacked, enumerable: true, configurable: true });
    }
  }

  /** The kerb cars still standing along the lanes of a car's plan, within `look` metres. */
  _kerbAhead(car, look) {
    const near = this._kerbNear;
    near.length = 0;
    if (!this._kerbOn.size) return near;
    let acc = -car._s;
    for (let k = 0; k < car._route.length && acc < look; k++) {
      const p = car._route[k];
      for (const o of (p.lane >= 0 && this._kerbOn.get(p.lane)) || NEVER) {
        if (Math.abs(o.kerb.x - o.x) < 0.4 && Math.abs(o.kerb.z - o.z) < 0.4 && !o.kerb.driver) near.push(o);
      }
      acc += p.length;
    }
    return near;
  }

  /**
   * Something driving at this car: the soonest near miss (or hit) within DODGE_TIME, from the motion of both.
   * @returns {{t:number, ahead:number, side:number}|null} seconds to closest approach, where the threat is now along
   *   the car (+ ahead) and across it (+ right)
   */
  _dodgeThreat(car, v) {
    let best = null;
    const fx = Math.sin(car.heading), fz = -Math.cos(car.heading);
    for (const o of this._fast) {
      const rx = o.x - car.x, rz = o.z - car.z;
      if (Math.abs(rx) > 90 || Math.abs(rz) > 90) continue;
      if (Number.isFinite(o.y) && Number.isFinite(car.y) && Math.abs(o.y - car.y) > 3) continue;
      const wx = o.vx - fx * v, wz = o.vz - fz * v;
      const w2 = wx * wx + wz * wz;
      if (w2 < DODGE_CLOSING * DODGE_CLOSING) continue;
      const t = -(rx * wx + rz * wz) / w2;
      if (!(t > 0) || t > DODGE_TIME || (best && t >= best.t)) continue;
      const mx = rx + wx * t, mz = rz + wz * t;
      // The miss distance between the two footprints, taken across this car: its length only matters along it.
      const along = Math.abs(mx * fx + mz * fz), across = Math.abs(mx * -fz + mz * fx);
      if (across > car.width / 2 + o.half + DODGE_MARGIN || along > car.length / 2 + o.half + 2.5) continue;
      best = { t, ahead: rx * fx + rz * fz, side: rx * -fz + rz * fx };
    }
    return best;
  }

  /**
   * Take a car out of the simulation (a player is taking it over). New traffic stays at least 150 m away
   * from the site for two minutes.
   * @param {number} id
   * @param {{bail?:boolean}} [opts] bail: the driver jumps out and runs (a shot-up or burning car)
   * @returns {{id:number, kind:string, x:number, z:number, heading:number, speed:number, colour:number, color:number,
   *   length:number, width:number, lane:number, health?:number, maxHealth?:number, damageZone?:object, lastHit?:object,
   *   wrecked?:boolean} | null} the car's last state (with its damage, when drivers are on), or null if there is no
   *   such car. A driver standing outside it stays in the street and runs off.
   */
  takeCar(id, { bail = false } = {}) {
    const car = this.cars.find((c) => c.id === id);
    if (!car) return null;
    // `bail`: the car is shot up or catching fire, and its driver jumps out and runs.
    if (bail && !car.driver && !car.abandoned) {
      const [x, z] = doorPoint(car);
      car.driver = { id: `driver:${car.id}`, carId: car.id, x, z, heading: car.heading - Math.PI / 2, anim: 'flee',
        look: lookOf(car.id), speed: 0, temper: car.temper };
    }
    // A driver standing outside stays in the street, now without a car, and runs off.
    if (car.driver) {
      this._loose.push({ driver: car.driver, from: car.incident?.culprit ?? { x: car.x, z: car.z }, x0: car.driver.x, z0: car.driver.z, flee: true });
      car.driver = null;
    }
    this._release(car);
    this.cars = this.cars.filter((c) => c !== car);
    for (const p of this._busy ?? []) {
      p.cars = p.cars.filter((c) => c !== car);
      p.approach = p.approach.filter((c) => c !== car);
    }
    this._taken.push({ x: car.x, z: car.z, until: this._clock + TAKEN_MEMORY });
    if (this._taken.length > 16) this._taken.shift();
    return {
      id: car.id, kind: car.kind, x: car.x, y: car.y, z: car.z, heading: car.heading, speed: car.speed, colour: car.color,
      color: car.color, length: car.length, width: car.width, lane: car.lane,
      health: car.health, maxHealth: car.maxHealth, damageZone: car.damageZone, lastHit: car.lastHit, wrecked: car.wrecked,
    };
  }

  /**
   * Emergency vehicles with sirens on. Cars ahead of one, or coming towards it, pull over to the kerb and stop until
   * it has passed; cars about to cross its path wait short of the junction.
   * @param {Array<{x:number, z:number, heading:number, speed?:number, reach?:number}>} list `reach`: heard no further off (m)
   */
  setSirens(list) {
    const out = this._sirens;
    out.length = 0;
    for (const s of Array.isArray(list) ? list : []) {
      if (!s || !Number.isFinite(s.x) || !Number.isFinite(s.z) || !Number.isFinite(s.heading)) continue;
      out.push({ x: s.x, z: s.z, fx: Math.sin(s.heading), fz: -Math.cos(s.heading),
        speed: Number.isFinite(s.speed) ? Math.abs(s.speed) : 0, reach: s.reach ?? SIREN_RANGE });
    }
  }

  /**
   * Dangers drivers react to: gunfire, blasts and fires, as the pedestrians' threat list [{x, z, r, t, kind}]
   * ('drawn' guns are left to the pedestrians). A moving car inside one floors it out of there; a car stopped
   * inside a gunshot or blast is abandoned (the driver gets out and runs) or, by an aggressive driver, driven off.
   * @param {Array<{x:number, z:number, r:number, kind?:string}>} list
   */
  setThreats(list) {
    this._threats = Array.isArray(list) ? list : NEVER;
  }

  _threatCheck(players) {
    const clock = this._clock;
    for (const car of this.cars) {
      if (car._spooked > clock || car._body || car._offroad || car.wrecked || car.disabled) continue;
      let near = null;
      for (const t of this._threats) {
        if (!t || t.kind === 'drawn' || !Number.isFinite(t.x) || !Number.isFinite(t.z) || !(t.r > 0)) continue;
        const r = Math.min(t.r, THREAT_REACH);
        const dx = car.x - t.x, dz = car.z - t.z;
        if (dx * dx + dz * dz < r * r) { near = t; break; }
      }
      if (!near) continue;
      car._spooked = clock + THREAT_SPOOK;
      if (car.speed > 2.5 || car.incident || near.kind === 'fire' || !this.drivers) {
        car._fleeUntil = Math.max(car._fleeUntil ?? -1, clock + THREAT_SPOOK);
        continue;
      }
      // Stopped in it (a light, a queue): out and run, or an aggressive driver leaves rubber on the road.
      startIncident(car, clock, { loss: 0, impact: 0, culprit: { x: near.x, z: near.z, armed: true } });
    }
  }

  /**
   * Breakable obstacles for cars driven with vehicleStep: `near(v)` returns `{fixtures, openings, onImpact}` as
   * vehicleStep's options (destruct-view.js `near`), or null. Only used for cars near the local player.
   * @param {((v: object) => ({fixtures?:object[], openings?:object[], onImpact?:Function}|null|undefined))|null} near
   */
  setBreakables(near) {
    this._breakables = typeof near === 'function' ? near : null;
  }

  /**
   * vehicleStep options for a car this module does not drive (a police unit): adds the breakable obstacles from
   * `setBreakables` to `near` (in place; a new object when it is missing) for a moving car near the local player.
   * @param {{x:number, z:number, speed?:number, lat?:number}} v
   * @param {object} [near] vehicleStep's options
   * @returns {object|undefined} the options to pass on
   */
  breakables(v, near) {
    const p = this._local;
    if (!this._breakables || !p || !v || Math.abs((v.speed || 0)) + Math.abs(v.lat || 0) < 0.3
        || Math.abs(v.x - p.x) > BREAK_RANGE || Math.abs(v.z - p.z) > BREAK_RANGE) return near;
    const o = this._breakables(v);
    if (!o) return near;
    near ??= {};
    near.fixtures = o.fixtures;
    near.openings = o.openings;
    near.onImpact = o.onImpact;
    return near;
  }

  /**
   * The horns, flashes and other driver events since the last call: `{type, id, x, z, heading, speed, kind, ...}`
   * with type 'horn' (`brief`), 'flash', 'crash', 'skid' (a car sent sliding), 'driver-out', 'driver-in', 'flee' or
   * 'towed'. The returned array is reused by the next call; read it straight away.
   */
  drainEvents() {
    const out = this.events;
    this.events = this._spareEvents;
    this.events.length = 0;
    this._spareEvents = out;
    return out;
  }

  _emit(car, type, extra) {
    if (this.events.length >= EVENT_CAP) return;
    const e = { type, id: car.id, x: car.x, y: car.y, z: car.z, heading: car.heading, speed: car.speed, kind: car.kind,
      length: car.length, width: car.width };
    if (extra) Object.assign(e, extra);
    this.events.push(e);
  }

  _find(id) {
    for (const c of this.cars) if (c.id === id) return c;
    return null;
  }

  /**
   * Tell a car it was hit (a crash this module could not see, a shot, a shove). It reacts as to a collision.
   * @param {number} id
   * @param {{x?:number, z?:number, speed?:number, armed?:boolean, by?:*}} [info] who hit it and how hard
   * @returns {boolean} whether there is such a car
   */
  struck(id, info = {}) {
    const car = this._find(id);
    if (!car) return false;
    if (car.incident) return true;
    const culprit = Number.isFinite(info.x) && Number.isFinite(info.z) ? { x: info.x, z: info.z, armed: !!info.armed, id: info.by } : null;
    startIncident(car, this._clock, { loss: 0, impact: Number.isFinite(info.speed) ? info.speed : 3, culprit });
    this._emit(car, 'crash', { impact: info.speed ?? 0 });
    return true;
  }

  /**
   * Live traffic cars within r metres (read-only for callers; use the methods below to change them).
   * Useful fields: id, kind, x, z, heading, speed, temper, braking, disabled, incident, driver (on foot), health.
   */
  carsNear(x, z, r, out = []) {
    out.length = 0;
    for (const c of this.cars) if ((c.x - x) ** 2 + (c.z - z) ** 2 <= r * r) out.push(c);
    return out;
  }

  /** Where a driver stands beside their door: side -1 is the driver's (left), 1 the passenger's. */
  doorOf(idOrCar, side = -1) {
    const car = typeof idOrCar === 'object' ? idOrCar : this._find(idOrCar);
    return car ? doorPoint(car, side) : null;
  }

  /**
   * Make a driver stop and stay put (held at gunpoint, waved down, a carjacking): they brake firmly to a standstill
   * where they are. `release` lets them go on.
   * @returns {boolean}
   */
  hold(id, seconds = Infinity) {
    const car = this._find(id);
    if (!car) return false;
    car._holdUntil = this._clock + (Number.isFinite(seconds) ? Math.max(0, seconds) : 1e9);
    return true;
  }

  /** End a `hold` or `pullOver`. */
  release(id) {
    const car = this._find(id);
    if (!car) return false;
    car._holdUntil = -1;
    car._pull = false;
    return true;
  }

  /** A traffic stop: the car pulls over to the kerb and waits until `release`. */
  pullOver(id) {
    const car = this._find(id);
    if (!car) return false;
    car._pull = true;
    return true;
  }

  /**
   * Get the driver out of a stopped car (a carjacking, an arrest). The car stays where it is, abandoned and held, until
   * `takeCar` (a player drives it away) or it is towed once nobody is near.
   * @param {number} id
   * @param {{flee?:boolean, from?:{x:number,z:number}}} [opts] flee: the driver runs from `from` (default the car) and
   *   is animated here (in `walkers`) until out of the scene; otherwise the record is only returned for the caller
   * @returns {{id:string, carId:number, x:number, z:number, heading:number, anim:string, look:number[], speed:number,
   *   temper:string} | null} the driver at the door, or null if there is no such car or it is still moving (over 2 m/s)
   */
  ejectDriver(id, { flee = true, from = null } = {}) {
    const car = this._find(id);
    if (!car || Math.abs(car.speed) > 2) return null;
    const [x, z] = doorPoint(car);
    const driver = car.driver ?? { id: `driver:${car.id}`, carId: car.id, x, z, heading: car.heading - Math.PI / 2,
      anim: 'idle', look: lookOf(car.id), speed: 0, temper: car.temper };
    car.driver = null;
    car.incident = null;
    car.disabled = false;
    car.abandoned = true;
    car._abandonAt = this._clock;
    car._holdUntil = 1e9;
    if (flee) {
      const f = from && Number.isFinite(from.x) && Number.isFinite(from.z) ? { x: from.x, z: from.z } : { x: car.x, z: car.z };
      this._loose.push({ driver, from: f, x0: driver.x, z0: driver.z, flee: true });
    }
    return driver;
  }

  /** A path as a number: lane paths by lane id, junction turns as -2 - their index; -1 is none. */
  _ref(path) {
    if (!path) return -1;
    return path.lane >= 0 ? path.lane : -2 - path.index;
  }

  _deref(ref) {
    if (!Number.isInteger(ref)) return undefined;
    if (ref === -1) return null;
    if (ref >= 0) return ref < this._paths.length ? this._paths[ref] : undefined;
    return this._conns[-2 - ref];
  }

  /** Whether a car can drive from path a straight into path b. */
  _follows(a, b) {
    if (a.lane >= 0 && b.lane >= 0) return this.lanes[a.lane].next.includes(b.lane) && this._links.get(a.lane * 100000 + b.lane) === null;
    if (a.lane >= 0) return b.fromLane === a.lane;
    return b.lane >= 0 && a.toLane === b.lane;
  }

  /**
   * The cars as plain arrays, for handing the traffic to another instance built from the same lanes.
   * Each entry is `[id, kind, lane, s, speed, colour, path, back, factor, held, ...ahead]`: `lane` as on the car,
   * `s` metres along its current path, `path` that path (a lane id, or -2 - n for junction turn n), `back` the path
   * it came from (-1 if none), `factor` its preferred share of the speed limit, `held` 1 when it has claimed the turn
   * ahead, then the paths it plans to take.
   * @returns {Array<Array<number|string>>}
   */
  snapshot() {
    return this.cars.map((c) => [
      c.id, BIKES[c.kind] ? 'car' : c.kind, c.lane, c._s, c.speed, c.color, this._ref(c._route[0]), this._ref(c._back), c._factor,
      c._route[1] && c._route[1].lane < 0 && c._route[1].holders.has(c) ? 1 : 0, ...c._route.slice(1).map((p) => this._ref(p)),
    ]);
  }

  /**
   * Replace the cars with those of a snapshot from an instance with the same lanes; positions come out exactly as
   * they were. Anything malformed or referring to lanes or turns this instance does not have rejects the whole
   * snapshot and leaves the traffic as it was.
   * @param {ReturnType<Traffic['snapshot']>} list
   * @param {number} [time] the source's `time`, so signals stay in step
   * @returns {boolean} whether it was applied
   */
  applySnapshot(list, time) {
    if (!Array.isArray(list)) return false;
    const built = [];
    const ids = new Set();
    for (const e of list) {
      if (!Array.isArray(e) || e.length < 10) return false;
      const [id, kind, lane, s, speed, color, cur, back, factor, held] = e;
      const spec = (kind === 'car' && this.bikes && bikeSpec(id)) || SPEC_OF.get(kind);
      const path = this._deref(cur);
      const prev = this._deref(back);
      if (!Number.isInteger(id) || ids.has(id) || !spec || !path || prev === undefined) return false;
      if (!Number.isFinite(s) || s < 0 || s > path.length + 1e-6) return false;
      if (!Number.isFinite(speed) || speed < 0 || speed > 90 || !Number.isInteger(color) || color < 0 || color > 0xffffff) return false;
      if (!Number.isFinite(factor) || factor < 0.5 || factor > 1.5 || (held !== 0 && held !== 1)) return false;
      if (lane !== (path.lane >= 0 ? path.lane : path.toLane)) return false;
      const route = [path];
      for (const r of e.slice(10)) {
        const p = this._deref(r);
        if (!p || !this._follows(route.at(-1), p)) return false;
        route.push(p);
      }
      ids.add(id);
      built.push({ id, kind, spec, s, speed, color, route, back: prev, factor, held: held === 1 });
    }
    if (Number.isFinite(time)) { this.time = time; this._clock = time; }
    for (const c of this.cars) this._release(c);
    for (const p of this._busy ?? []) clearTraffic(p);
    this._busy = new Set();
    this.cars = built.map((b) => {
      const size = footprint(b.spec, b.id);
      const car = carRecord(b.id, b.spec.kind, b.color, size, 0, b.factor, b.route, b.s, b.back, b.speed);
      driverFields(car, this.drivers);
      if (b.route[0].lane < 0) { hold(b.route[0], car); car._holds.add(b.route[0]); }
      if (b.held && b.route[1] && b.route[1].lane < 0) { hold(b.route[1], car); car._holds.add(b.route[1]); }
      const route = b.route[0];
      if (b.speed <= STOP_SPEED && route.lane >= 0 && b.route[1] && !b.held) {
        const sign = this._stopAt[route.lane];
        const atSign = sign !== null && Math.abs(sign - SIGN_BUFFER - b.s - car.length / 2) <= STOP_WINDOW + 0.01;
        const atRed = this.signalAt(route.lane) === 'red' && route.length - LINE_BUFFER - b.s - car.length / 2 <= STOP_WINDOW + 0.01;
        if (atSign || atRed) car.braking = true;
      }
      this._pose(car);
      return car;
    });
    for (const c of this.cars) this._id = Math.max(this._id, c.id + 1);
    return true;
  }

  /** The closest stopped driver whose lane the obstacle is actually blocking. */
  stoppedBehind(obstacle) {
    let closest = null;
    let shortest = Infinity;
    for (const car of this.cars) {
      if (car.speed > 0.8 || hypot(obstacle.x - car.x, obstacle.z - car.z) > 16) continue;
      const front = car.length / 2;
      const path = car._route[0];
      if (path.lane >= 0 && path.length - car._s < front + 8 && this.signalAt(path.lane) === 'red') continue;
      const hit = this._obstacleAhead(car, front + 7, [obstacle]);
      if (hit == null || hit < front * 0.6 || hit > front + 7 || hit >= shortest) continue;
      closest = car;
      shortest = hit;
    }
    return closest;
  }

  /**
   * Distance along a car's plan from its centre to the first point within reach of an obstacle, or null. `shift`
   * moves the plan sideways (m, + right). The obstacle found, its offset to the right of the plan and its half extent
   * across it are left in `_hitObs`, `_hitLat` and `_hitHalf`.
   */
  _obstacleAhead(car, look, obstacles = this._obstacles, shift = 0) {
    const near = this._near;
    let count = 0; // the list keeps its room from car to car
    for (const o of obstacles) {
      if (o.owner === car) continue;
      const reach = look + o.r + car.length + 10;
      const dx = o.x - car.x, dz = o.z - car.z;
      if (dx * dx + dz * dz < reach * reach) near[count++] = o;
    }
    if (!count) return null;
    const route = car._route;
    let acc = -car._s;
    let best = null;
    for (let k = 0; k < route.length && acc < look; k++) {
      const p = route[k];
      const road = this.lanes[p.lane >= 0 ? p.lane : p.toLane]?.roadId;
      for (let i = Math.max(0, firstStation(p.cum, -acc) - 1); i + 1 < p.pts.length; i++) {
        const d0 = acc + p.cum[i];
        const d1 = acc + p.cum[i + 1];
        if (d1 < 0) continue;
        if (d0 > look || (best != null && d0 > best)) break;
        const from = d0 < 0 ? pointAt(p.pts, p.cum, car._s, AT) : p.pts[i], to = p.pts[i + 1];
        let ax = from[0], az = from[1], bx = to[0], bz = to[1];
        const start = Math.max(0, d0);
        if (shift) {
          const sl = hypot(bx - ax, bz - az) || 1;
          const sx = (-(bz - az) / sl) * shift, sz = ((bx - ax) / sl) * shift;
          ax += sx; az += sz; bx += sx; bz += sz;
        }
        const dx = bx - ax;
        const dz = bz - az;
        const len = hypot(dx, dz);
        for (let n = 0; n < count; n++) {
          const o = near[n];
          let t, contact;
          if (o.halfWidth !== undefined) {
            t = vehicleEntry(o, ax, az, dx, dz, car.width / 2);
            if (!Number.isFinite(t)) continue;
            contact = t * len;
          } else {
            const reach = o.r + car.width / 2;
            t = len > 1e-9 ? clamp(((o.x - ax) * dx + (o.z - az) * dz) / (len * len), 0, 1) : 0;
            const ex = ax + t * dx - o.x, ez = az + t * dz - o.z;
            const e2 = ex * ex + ez * ez;
            if (e2 >= reach * reach) continue;
            contact = Math.max(0, t * len - Math.sqrt(reach * reach - e2));
          }
          if (this.roadHeight && Number.isFinite(o.y) &&
              Math.abs(o.y - this.roadHeight(ax + t * dx, az + t * dz, road)) > 3) continue;
          const d = start + contact;
          if (best == null || d < best) {
            best = d;
            const l = len > 1e-9 ? len : 1;
            this._hitObs = o;
            this._hitLat = ((o.x - ax) * -dz + (o.z - az) * dx) / l;
            this._hitHalf = o.halfWidth !== undefined
              ? o.halfWidth * Math.abs(o.fx * dx + o.fz * dz) / l + o.r * Math.abs(o.fx * dz - o.fz * dx) / l : o.r;
          }
        }
      }
      acc += p.length;
    }
    return best;
  }

  _buildConnectors() {
    const { lanes } = this;
    const rankAt = new Map();
    // Exact end tangents from the original lane polylines join turns
    // without kinks. Resampling the lane can change its last segment.
    const starts = [], ends = [];
    for (const l of lanes) {
      if (l.to >= 0) rankAt.set(l.to, Math.max(rankAt.get(l.to) ?? 0, RANK[l.kind] ?? 1));
      const cum = cumulative(l.pts);
      starts.push(startDir(l.pts, 0.01, cum));
      ends.push(endDir(l.pts, 0.01, cum));
    }
    const byJunction = new Map();
    for (const a of lanes) {
      for (const bid of a.next) {
        const b = lanes[bid];
        const p0 = a.pts.at(-1);
        const p3 = b.pts[0];
        const ta = ends[a.id];
        const tb = starts[bid];
        const gap = hypot(p3[0] - p0[0], p3[1] - p0[1]);
        const turn = turnAngle(ta, tb);
        if (gap < 0.3 && Math.abs(turn) < 0.2) { this._links.set(a.id * 100000 + bid, null); continue; }
        const k = Math.abs(turn) > 2 ? Math.max(3, gap * 0.75) : gap * 0.4;
        const p1 = [p0[0] + ta[0] * k, p0[1] + ta[1] * k];
        const p2 = [p3[0] - tb[0] * k, p3[1] - tb[1] * k];
        const pts = bezier(p0, p1, p2, p3, Math.max(6, Math.ceil(gap * 1.2)));
        const path = new Path(pts, Math.min(a.speed, b.speed)); // its points lie closer than two metres: `pts` is `line`
        const junction = a.to >= 0 ? a.to : -1 - a.segment;
        Object.assign(path, {
          lane: -1, fromLane: a.id, toLane: b.id, junction, siblings: [], conflicts: [],
          yielding: (RANK[a.kind] ?? 1) < (rankAt.get(a.to) ?? 0) || turn < -STRAIGHT, turn,
          conn: { from: a.id, to: b.id, pts },
        });
        this._links.set(a.id * 100000 + bid, path);
        path.index = this._conns.length;
        this._conns.push(path);
        if (!byJunction.has(junction)) byJunction.set(junction, []);
        byJunction.get(junction).push(path);
      }
    }
    this._laneGroup = new Array(lanes.length);
    // Turns that cross, merge into the same lane, or pass close by each other may not be used at the same time.
    for (const group of byJunction.values()) {
      // One bit per movement, local to this junction. Use wider masks only for
      // unusually large groups so no pair of movements aliases the same bit.
      const wide = group.length > 31, zero = wide ? 0n : 0;
      const moves = { zero, held: zero, active: zero, priority: zero, dirty: zero };
      for (let i = 0; i < group.length; i++) {
        const turn = group[i];
        this._laneGroup[turn.fromLane] = group;
        turn.moves = moves;
        turn.bit = wide ? 1n << BigInt(i) : 1 << i;
        turn.crosses = zero;
        turn.activeCount = turn.priorityCount = 0;
      }
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          const a = group[i];
          const b = group[j];
          if (a.fromLane === b.fromLane) {
            a.siblings.push(b);
            b.siblings.push(a);
            continue;
          }
          let hit = a.toLane === b.toLane;
          for (let p = 0; p < a.line.length && !hit; p++) {
            for (let q = 0; q < b.line.length; q++) {
              const dx = a.line[p][0] - b.line[q][0];
              if (Math.abs(dx) >= 2.8) continue;
              const dz = a.line[p][1] - b.line[q][1];
              if (Math.abs(dz) < 2.8 && hypot(dx, dz) < 2.8) { hit = true; break; }
            }
          }
          if (hit) {
            a.conflicts.push(b);
            b.conflicts.push(a);
            a.crosses |= b.bit;
            b.crosses |= a.bit;
          }
        }
      }
    }
    this._buildMerges();
    // Stop-line hold-backs are worked out per lane the first time a car needs one (`_holdBackOf`): nothing at load.
    this._holdBack = new Float32Array(this.lanes.length).fill(NaN);
  }

  /**
   * On-ramps: the last stretch of the ramp lies in the highway's near lane, side by side with it to the end. The two
   * take turns along it like one lane (`_leader`), and a car on the ramp waits at its start for a gap (`_mergeRoom`).
   */
  _buildMerges() {
    const slip = (x) => Math.abs(x.turn) < MERGE_TURN;
    const back = (p, d) => pointAt(p.pts, p.cum, p.length - d);
    for (const x of this._conns) {
      if (!/_link$/.test(this.lanes[x.fromLane].kind) || !slip(x)) continue;
      for (const y of x.conflicts.filter(y => y.toLane === x.toLane && slip(y))) {
        const ramp = this._paths[x.fromLane], main = this._paths[y.fromLane];
        let len = 0;
        for (const end = Math.min(ramp.length, main.length, 120); len < end; len++) {
          const [ax, az] = back(ramp, len), [bx, bz] = back(main, len);
          if (hypot(ax - bx, az - bz) > MERGE_BESIDE) break;
        }
        if (len < MERGE_MIN) continue;
        // The ramp's line eases into the lane's own and leaves the junction along it.
        const glide = Math.min(len, 36);
        const pts = ramp.pts.map((p, i) => {
          const left = ramp.length - ramp.cum[i];
          if (left >= len) return p;
          const t = Math.min(1, (len - left) / glide), k = t * t * (3 - 2 * t), q = back(main, left);
          return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
        });
        const cum = cumulative(pts);
        ramp.follow({ pts, cum, length: cum.at(-1), vlim: ramp.vlim });
        x.follow(y);
        x.conn.pts = x.pts;
        ramp.merge = { other: main, len, ramp: true };
        main.merge = { other: ramp, len, ramp: false };
        x.conflicts.splice(x.conflicts.indexOf(y), 1);
        y.conflicts.splice(y.conflicts.indexOf(x), 1);
        x.crosses &= ~y.bit;
        y.crosses &= ~x.bit;
        x.siblings.push(y);
        y.siblings.push(x);
      }
    }
  }

  /** Room (m) to the start of the shared stretch while there is no gap in the highway lane, else null. */
  _mergeRoom(car, path, v) {
    const { other, len } = path.merge;
    const room = path.length - len - car._s - car.length / 2 - LINE_BUFFER;
    if (room < -LINE_BUFFER) return null; // already in the lane
    const eta = room / Math.max(v, 4);
    for (const o of other.cars) {
      const at = o._s - (other.length - len) + o.speed * eta; // where it will be, from the start of the stretch
      if (at < (o.length + car.length) / 2 + 3 && at > -(8 + 1.2 * o.speed + 2.5 * Math.max(0, o.speed - Math.max(v, 4)))) return Math.max(0, room);
    }
    return null;
  }

  /**
   * Where two carriageways meet at a sharp angle, the end of one lane can sit on another movement's way through the
   * junction (or on the first metres of a lane leaving it). For each such lane: how far short of its end a car waiting
   * to go has to stop so its front is clear of everyone else's way.
   */
  _holdBackOf(id) {
    const known = this._holdBack[id];
    if (known === known) return known; // not NaN
    const lane = this.lanes[id], group = this._laneGroup[id];
    let d = 0;
    if (group && lane.kind !== 'service') { // car parks and drives: rare traffic, tight by nature
      const approach = (l) => l.segment * 2 + (l.dir > 0 ? 1 : 0); // lanes side by side on one approach
      const own = approach(lane), clear2 = HOLD_CLEAR * HOLD_CLEAR;
      // Every other approach's way through the junction and the first metres of the lane it leaves by.
      const ways = [];
      for (const c of group) {
        if (approach(this.lanes[c.fromLane]) === own) continue;
        ways.push([c.pts, c.pts.length]);
        const out = this._paths[c.toLane];
        ways.push([out.pts, Math.min(out.pts.length, firstStation(out.cum, HOLD_OUT) + 1)]);
      }
      const near = (x, z) => {
        for (const [pts, n] of ways) {
          for (let i = 0; i + 1 < n; i++) {
            const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
            if (segDist2(x, z, ax, az, bx, bz) < clear2) return true;
          }
        }
        return false;
      };
      const path = this._paths[id];
      const end = Math.max(0, path.length - LINE_BUFFER);
      for (; d < HOLD_MAX; d += 0.5) {
        const [x, z] = pointAt(path.pts, path.cum, Math.max(0, end - d));
        if (!near(x, z)) break;
      }
      d = Math.min(d, Math.max(0, path.length - 20));
    }
    this._holdBack[id] = d;
    return d;
  }

  _newCar(lane, s, speed) {
    const rng = this.rng;
    let spec = (lane.kind === 'primary' || lane.kind === 'trunk') && rng() < 0.08 ? TRUCK : null;
    if (!spec) {
      const r = rng();
      spec = r < KINDS[0].p ? KINDS[0] : r < KINDS[0].p + KINDS[1].p ? KINDS[1] : KINDS[2];
      if (this.performanceCars && r < 0.12) spec = r < 0.055 ? COUPE : RALLY;
    }
    const palette = spec === TRUCK ? TRUCK_COLORS : COLORS;
    const id = this._id++;
    if (this.bikes && spec !== TRUCK) spec = bikeSpec(id) ?? spec;
    const size = footprint(spec, id);
    const color = palette[Math.floor(rng() * palette.length)];
    const car = carRecord(id, spec.kind, color, size, lane.id, 0.85 + 0.25 * rng(), [this._paths[lane.id]], s, null, 0);
    driverFields(car, this.drivers);
    car.speed = speed * car._factor;
    car._speedSeen = car.speed;
    this._extend(car);
    this._pose(car);
    this.cars.push(car);
    return car;
  }

  /** Spawn a car somewhere along the roads, weighted toward the busy ones. */
  _spawnAlong() {
    const rng = this.rng;
    for (let attempt = 0; attempt < 60; attempt++) {
      const lane = pick(rng, this.lanes, (l) => (l.length > 40 ? (DENSITY[l.kind] ?? 0) * l.length : 0));
      if (!lane) return null;
      const s = 5 + rng() * (lane.length - 35);
      const p = pointAt(this._paths[lane.id].pts, this._paths[lane.id].cum, s);
      if (this.cars.some((c) => hypot(c.x - p[0], c.z - p[1]) < 16)) continue;
      if (this._taken.some((t) => hypot(t.x - p[0], t.z - p[1]) < TAKEN_CLEAR)) continue;
      if (this._kerbOn.get(lane.id)?.some((o) => hypot(o.x - p[0], o.z - p[1]) < 14)) continue;
      return this._newCar(lane, s, Math.min(lane.speed, this._paths[lane.id].vlim[0]) * 0.85);
    }
    return null;
  }

  /** Bring a car in at the edge of the world. */
  _spawnEntry() {
    if (!this._entries.length) return this._spawnAlong();
    if (this._taken.length) {
      const lane = pick(this.rng, this._entries, (l) => (ARRIVALS[l.kind] ?? 0)
        * (this._taken.some((t) => hypot(t.x - lineOf(l).x(0), t.z - lineOf(l).z(0)) < TAKEN_CLEAR) ? 0 : 1));
      return lane ? this._enterAt(lane) : null;
    }
    const lane = pick(this.rng, this._entries, (l) => ARRIVALS[l.kind] ?? 0);
    if (!lane) return null;
    return this._enterAt(lane);
  }

  _enterAt(lane) {
    const path = this._paths[lane.id];
    let speed = lane.speed;
    for (const c of this.cars) {
      if (c._route[0] !== path) continue;
      if (c._s < 22) return null;
      if (c._s < 60) speed = Math.min(speed, c.speed);
    }
    const car = this._newCar(lane, 0, speed);
    // The same room to whatever is ahead along its way, which may have left a short entry lane already.
    const lead = this._leader(car);
    if (lead && lead.d < 22) {
      this.cars.pop();
      return null;
    }
    if (lead && lead.d < 60 && car.speed > lead.car.speed) car.speed = car._speedSeen = lead.car.speed;
    // A short entry lane that ends at a junction: come in slowly enough to stop at its line.
    if (car._route[1]?.lane < 0) {
      const v = Math.sqrt(2 * COMFORT * Math.max(0, path.length - car.length / 2 - LINE_BUFFER));
      if (car.speed > v) car.speed = car._speedSeen = v;
    }
    return car;
  }

  /** Cars out at this hour round a spot: the quality's number, or the share the town clock gives (`demand`). */
  _carsWanted(x, z) {
    return this.demand ? Math.round(this.maxCars * clamp(this.demand(this.time, x, z), 0, 1)) : this.maxCars;
  }

  /** The hour has quietened: one car a player can't see, on an ordinary drive, is home now. */
  _thin(players) {
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.incident || c.driver || c.disabled || c.abandoned || c._aside || c._pull || c._holdUntil > this._clock) continue;
      if (inSight(players, c.x, c.z) || someoneNear(players, c.x, c.z, SPAWN_MIN)) continue;
      this._release(c);
      this.cars.splice(i, 1);
      return;
    }
  }

  /** A player has just come from far away: fill the streets there in the next step. */
  arrived() { this._spawnClock = SPAWN_EVERY; }

  /** In a populated room, refill along radiating streets instead of waiting for a car to cross the entire atlas. */
  _refillNear(players) {
    const focus = [];
    const next = this._lastFocus ? new Map() : null;
    for (const p of players) {
      if (!Number.isFinite(p?.x) || !Number.isFinite(p?.z)) continue;
      // Where the camera looks (despawn-sight.js), else the way the player faces.
      const heading = Number.isFinite(p.view) ? p.view : Number.isFinite(p.heading) ? p.heading : null;
      const key = p.id ?? focus.length;
      const previous = this._lastFocus?.get(key);
      next?.set(key, { x: p.x, z: p.z });
      const arriving = !!next && (!previous || hypot(p.x - previous.x, p.z - previous.z) > 120);
      focus.push({ x: p.x, z: p.z, arriving, close: 0, want: this._carsWanted(p.x, p.z),
        fx: heading === null ? 0 : Math.sin(heading), fz: heading === null ? 0 : -Math.cos(heading), count: 0 });
    }
    if (!focus.length) return false;
    this._lastFocus = next;

    let count = 0;
    for (const car of this.cars) {
      // A player who has just arrived never saw cars placed blind on top of them: clear those out of the
      // arrival square unless another, settled player is close enough to be watching them.
      let arrivalClash = false, watched = false;
      for (const p of focus) {
        const d2 = (car.x - p.x) ** 2 + (car.z - p.z) ** 2;
        if (p.arriving && d2 < 38 ** 2) arrivalClash = true;
        else if (!p.arriving && d2 < 250 ** 2) watched = true;
      }
      if (arrivalClash && !watched) { this._release(car); continue; }
      let nearby = false;
      for (const p of focus) {
        const d2 = (car.x - p.x) ** 2 + (car.z - p.z) ** 2;
        if (d2 < SPAWN_MAX ** 2) p.count++;
        if (d2 < 115 ** 2) p.close++;
        if (d2 < LOCAL_CULL ** 2) nearby = true;
      }
      if (nearby) this.cars[count++] = car;
      else this._release(car);
    }
    this.cars.length = count;
    let room = 0;
    for (const p of focus) room = Math.max(room, p.want);
    if (count > room) this._thin(players);
    if (count >= room) return true;
    const cells = this._spawnGrid ??= this._buildSpawnGrid();
    focus.sort((a, b) => a.count - b.count);
    // Populate a few nearby lanes as the district first loads. Later traffic
    // arrives from outside the camera cone using the same spacing checks.
    if (next) {
      let budget = Math.min(6, room - count);
      for (const p of focus.slice(0, FOCUS_TRIES)) {
        if (!p.arriving || !budget) continue;
        for (let i = p.close; i < Math.min(4, p.want) && budget; i++) {
          if (!this._spawnNear(p, focus, cells, true)) break;
          budget--;
        }
      }
      if (this.cars.length >= room) return true;
    }
    for (let i = 0; i < Math.min(focus.length, FOCUS_TRIES); i++) {
      if (focus[i].count >= focus[i].want) continue; // quiet where this player is, busier round another
      if (this._spawnNear(focus[i], focus, cells)) break;
    }
    return true;
  }

  /** The places a car can start from, by cell: each cell's are worked out when a player first comes near it. */
  _buildSpawnGrid() {
    const lanes = this.lanes.filter((lane) => EDGE_KINDS.has(lane.kind) && (lane.next.length || lane.exit));
    // (An on-ramp ends a few metres beside the points it was given.)
    const near = boxGrid(lanes.map((lane) => { const [a, b, c, d] = boxOf(lane.pts); return [a - 12, b - 12, c + 12, d + 12]; }), SPAWN_CELL);
    const cells = new Map(), sites = new Map();
    return { get: (key) => {
      let list = cells.get(key);
      if (list) return list;
      cells.set(key, list = []);
      const i = Math.floor(key / 65536) - 32768, j = key % 65536 - 32768;
      for (const n of near((i + .5) * SPAWN_CELL, (j + .5) * SPAWN_CELL)) {
        if (!sites.has(n)) sites.set(n, this._spawnSites(lanes[n]));
        for (const site of sites.get(n)) if (site.key === key) list.push(site);
      }
      return list;
    } };
  }

  _spawnSites(lane) {
    const path = this._paths[lane.id], out = [];
    if (path.length < 36) return out;
    let station = Math.min(18, path.length * 0.31);
    const end = path.length - Math.min(27, path.length * 0.43);
    for (let i = firstStation(path.cum, station); i < path.cum.length && path.cum[i] <= end; i++) {
      if (path.cum[i] < station) continue;
      const [x, z] = path.pts[i];
      const [bx, bz] = path.pts[i + 1];
      const [fx, fz] = unit(bx - x, bz - z);
      const key = (Math.floor(x / SPAWN_CELL) + 32768) * 65536 + Math.floor(z / SPAWN_CELL) + 32768;
      out.push({ key, lane, x, z, fx, fz, s: path.cum[i], speed: path.vlim[i] });
      station = path.cum[i] + SPAWN_SPACING;
    }
    return out;
  }

  _spawnNear(anchor, players, cells, initial = false) {
    const sites = [];
    const weights = [];
    let total = 0;
    const fromX = Math.floor((anchor.x - SPAWN_MAX) / SPAWN_CELL);
    const fromZ = Math.floor((anchor.z - SPAWN_MAX) / SPAWN_CELL);
    const toX = Math.floor((anchor.x + SPAWN_MAX) / SPAWN_CELL);
    const toZ = Math.floor((anchor.z + SPAWN_MAX) / SPAWN_CELL);
    for (let i = fromX; i <= toX; i++) {
      for (let j = fromZ; j <= toZ; j++) {
        const bucket = cells.get((i + 32768) * 65536 + j + 32768);
        if (!bucket) continue;
        for (const site of bucket) {
          const dx = site.x - anchor.x, dz = site.z - anchor.z;
          const d2 = dx * dx + dz * dz;
          if (initial ? d2 < 38 ** 2 || d2 > 115 ** 2 : d2 < SPAWN_MIN ** 2 || d2 > SPAWN_MAX ** 2) continue;
          let weight = DENSITY[site.lane.kind] ?? 0;
          // Favor cars facing into the neighborhood and keep a closer spawn outside everyone’s forward view.
          weight *= dx * site.fx + dz * site.fz < 0 ? 2.4 : 1;
          for (const p of players) {
            const vx = site.x - p.x, vz = site.z - p.z;
            const d = vx * vx + vz * vz;
            if (initial && p.arriving) {
              if (d < 38 ** 2) { weight = 0; break; }
              continue;
            }
            const ahead = vx * p.fx + vz * p.fz;
            // The same cone as despawn-sight.js: the screen's width and a margin, so nothing pops in at its edge.
            const visible = ahead > 0 && ahead * ahead >= SPAWN_VIEW_COS2 * d;
            if (d < SPAWN_MIN ** 2 || (visible && d < SPAWN_FRONT ** 2)) { weight = 0; break; }
            if (visible && d < SPAWN_MAX ** 2) weight *= 0.25;
          }
          if (weight <= 0) continue;
          sites.push(site);
          total += weight;
          weights.push(total);
        }
      }
    }
    for (let t = 0; total > 0 && t < SPAWN_TRIES; t++) {
      const i = Math.min(sites.length - 1, firstStation(weights, this.rng() * total));
      const site = sites[i];
      const { x, z } = site;
      if (this.cars.some(c => (c.x - x) ** 2 + (c.z - z) ** 2 < 22 ** 2)) continue;
      if (this._obstacles.some(o => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + 15) ** 2)) continue;
      if (this._taken.some(o => (o.x - x) ** 2 + (o.z - z) ** 2 < TAKEN_CLEAR ** 2)) continue;
      if (this._kerbOn.get(site.lane.id)?.some(o => (o.x - x) ** 2 + (o.z - z) ** 2 < 14 ** 2)) continue;
      return this._newCar(site.lane, site.s, Math.min(site.lane.speed, site.speed) * 0.80);
    }
    return null;
  }

  /** Choose the lanes after the end of a car's plan until it looks far enough ahead. */
  _extend(car) {
    const route = car._route;
    let ahead = -car._s;
    for (const p of route) ahead += p.length;
    while (ahead < PLAN_AHEAD) {
      const last = route.at(-1);
      if (last.lane < 0) break;
      const lane = this.lanes[last.lane];
      let options = lane.next.map((id) => this.lanes[id]);
      if (car.kind === 'truck') options = options.filter(m => ['primary', 'trunk', 'trunk_link'].includes(m.kind));
      const next = pick(this.rng, options, (m) => (CHOICE[m.kind] ?? 0.1) * (m.name && m.name === lane.name ? 8 : 1)
        * (m.segment === lane.segment ? 0.05 : 1));
      if (!next) break;
      const conn = this._links.get(lane.id * 100000 + next.id);
      if (conn) { route.push(conn); ahead += conn.length; }
      route.push(this._paths[next.id]);
      ahead += this._paths[next.id].length;
    }
  }

  /** Point at a distance along the car's plan from where it is now (negative looks back). */
  _along(car, d, out) {
    let s = car._s + d;
    const route = car._route;
    if (s < 0) {
      const back = car._back;
      if (back) return pointAt(back.pts, back.cum, Math.max(0, back.length + s), out);
      return pointAt(route[0].pts, route[0].cum, 0, out);
    }
    let k = 0;
    while (k < route.length - 1 && s > route[k].length) { s -= route[k].length; k++; }
    return pointAt(route[k].pts, route[k].cum, s, out);
  }

  _pose(car, dt = 0) {
    const p = car._route[0];
    pointAt(p.pts, p.cum, car._s, AT);
    car.x = AT[0];
    car.z = AT[1];
    const a = this._along(car, -HALF_CHORD, REAR);
    const b = this._along(car, HALF_CHORD, FRONT);
    if (hypot(b[0] - a[0], b[1] - a[1]) > 0.3) car.heading = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
    car.via = p.conn ?? null;
    car.lane = p.lane >= 0 ? p.lane : p.toLane;
    if (car._shift) {
      // Pulled over, edging round something or swerving: off the lane centre, turned along the sideways motion.
      car.x += Math.cos(car.heading) * car._shift;
      car.z += Math.sin(car.heading) * car._shift;
      car.heading += Math.atan2(car._shiftV || 0, Math.max(3, car.speed));
    }
    if (car._yawBack) {
      // Pulling back into the lane after a slide: the nose comes round as it drives.
      car.heading += car._yawBack;
      car._yawBack *= Math.exp(-(0.4 + 0.25 * car.speed) * dt);
      if (Math.abs(car._yawBack) < 0.005) car._yawBack = 0;
    }
    if (car.lat || car.crashYaw || car._sideOffset || car._yawOffset) trafficRecoil(car, dt, LANE_W);
    if (this.roadHeight) car.y = this.roadHeight(car.x, car.z, this.lanes[car.lane]?.roadId);
  }

  _release(car) {
    for (const c of car._holds) unhold(c, car);
    car._holds.clear();
  }

  /**
   * Claim a turn through a junction, if nothing in its way is using it and nobody it must yield to is coming.
   * `yieldAll` (a right turn on red) gives way to everyone not held at a red light.
   */
  _tryHold(car, conn, yieldAll = false) {
    if (conn.holders.has(car)) return true;
    const force = this.drivers && (car._jWait ?? 0) > 2.8;
    const dirty = conn.crosses & conn.moves.dirty;
    if (conn.crosses & conn.moves.held) {
      if (!force) return false;
      if (dirty) {
        for (const x of conn.conflicts) {
          if (!x.holders.size) continue;
          for (const o of x.holders) if (activeHolder(o)) return false;
        }
      } else if (conn.crosses & conn.moves.active) return false;
    }
    const atStopSign = this._stopAt[conn.fromLane] !== null;
    if (atStopSign || yieldAll || (conn.yielding && dirty)) {
      for (const x of conn.conflicts) {
        if (this._stopAt[x.fromLane] !== null) {
          // A four-way stop goes in the order drivers stopped; at the same moment, the one on the right goes first.
          if (this.drivers && atStopSign && !this._myTurn(car, x)) return false;
          continue;
        }
        if (!atStopSign && !yieldAll && x.yielding) continue;
        for (const o of x.approach) if (o !== car && coming(o, this.drivers)) return false;
      }
    } else if (conn.yielding && (conn.crosses & conn.moves.priority)) return false;
    // Of the slow cars on the exit, the nearest rear bumper determines clearance.
    const target = this._paths[conn.toLane], slow = target.slow;
    const clearance = force ? 1.5 : 3.2;
    if (target.exitDirty) {
      for (const o of target.cars) if (o._s < (o.length + car.length) / 2 + clearance && o.speed < 2) return false;
    } else if (slow && slow._s < (slow.length + car.length) / 2 + clearance) return false;
    hold(conn, car);
    car._holds.add(conn);
    return true;
  }

  /** Whether no driver waiting at another stop sign of the junction, on turn `x`, has the right of way. */
  _myTurn(car, x) {
    const mine = car._stopArrived;
    if (mine === null || this._clock - mine > 3.6 + (car.id % 4) * 0.45) return true; // nobody waits forever
    const rx = Math.cos(car.heading), rz = Math.sin(car.heading);
    for (const o of x.approach) {
      if (o === car || o._stopArrived === null || o._stopArrived === undefined) continue;
      if (o._stopArrived < mine - FOUR_WAY_TIE) return false;
      if (o._stopArrived <= mine + FOUR_WAY_TIE && (o.x - car.x) * rx + (o.z - car.z) * rz > 0) return false;
    }
    return true;
  }

  /** The nearest car ahead along this car's plan: distance between centres, and that car. */
  _leader(car) {
    const route = car._route;
    let acc = -car._s;
    for (let k = 0; k < route.length && acc < 150; k++) {
      const p = route[k];
      NEAREST[0] = Infinity;
      let best = nearestOn(p.cars, car, k === 0, acc, null);
      if (p.siblings) for (const sib of p.siblings) best = nearestOn(sib.cars, car, k === 0, acc, best);
      if (p.merge) {
        for (const o of p.merge.other.cars) {
          const left = p.merge.other.length - o._s;
          if (left < p.merge.len) best = nearer(o, p.length - left, car, k === 0, acc, best);
        }
      }
      if (best) {
        const lead = this._lead ??= { d: 0, car: null };
        lead.car = best;
        // Ahead on the same way the distance along it is the gap; the straight line is shorter round a tight turn
        // and would close in on a car that is pulling away. On a diverging sibling turn the straight line is the gap.
        lead.d = best._route[0] === p ? NEAREST[0] : Math.min(NEAREST[0], hypot(best.x - car.x, best.z - car.z));
        return lead;
      }
      acc += p.length;
    }
    return null;
  }

  _sub(h, wetness, players) {
    const cars = this.cars;
    const D = this.drivers;
    const clock = this._clock;
    // Two sets of paths take turns: the last step's is emptied, then holds the next one's.
    const busy = this._idle ??= new Set();
    if (this._busy) for (const p of this._busy) clearTraffic(p);
    busy.clear();
    this._idle = this._busy ?? new Set();
    // Cars pulled over or stopped after a crash, and drivers on foot, are things to pass rather than cars to follow.
    const extra = this._extra;
    extra.length = 0;
    let slides = 0;
    for (const c of cars) {
      if (c._body) slides++;
      // Sliding or off the lane after a crash: in the way where it is, but nobody's car to follow.
      c._aside = !!(c._body || c._offroad) || (c.speed < 3 && (c._parked || (Math.abs(c._shift) > 0.9 && c._shiftTo !== 0)
        || (c.speed < 0.5 && (c.abandoned || (!!c.incident && c.incident.phase !== 'resume')))))
        || (D && c.speed < 0.25 && !c._redStop && (c._jam ?? 0) > 4.5 && c._route[0].lane >= 0);
      if (c._aside) extra.push(asideObstacle(c));
      if (c.driver) extra.push(walkerObstacle(c.driver, c));
      const p = c._route[0];
      busy.add(p);
      if (c._aside) continue;
      p.cars.push(c);
      if (p.lane >= 0 && c.speed < 2) indexExit(p, c);
      const nxt = c._route[1];
      if (p.lane >= 0 && nxt && nxt.lane < 0) { nxt.approach.push(c); busy.add(nxt); }
      const turn = p.lane < 0 ? p : nxt;
      if (turn?.crosses) indexTurn(turn, c, D, this._stopAt, 0);
    }
    for (const l of this._loose) extra.push(walkerObstacle(l.driver, null));
    this._busy = busy;
    this._slides = slides;
    const gone = this._gone ??= new Set();
    gone.clear();

    for (const car of cars) {
      if (car._body || car._offroad || (D && this._phys && this._slideStart(car, clock, players))) this._offRoad(car, h, clock, players, wetness, gone);
      else this._drive(car, h, clock, wetness, players, gone);
      // Later drivers in this very substep must see a new reservation, a driver
      // stopping for red, or a holder letting go. Positions advance in the next pass.
      if (!car._aside) {
        const p = car._route[0], turn = p.lane < 0 ? p : car._route[1];
        if (turn?.crosses) indexTurn(turn, car, D, this._stopAt, car._turnFlags);
      }
    }
    for (const car of cars) if (!gone.has(car)) this._advance(car, h, players, gone);
    if (gone.size) {
      for (const car of gone) {
        this._release(car);
        if (car.driver) { this._loose.push({ driver: car.driver, from: null, x0: car.driver.x, z0: car.driver.z, flee: false }); car.driver = null; }
      }
      this.cars = cars.filter((c) => !gone.has(c));
    }
    if (this._loose.length) this._stepLoose(h, players);

    this._clock += h;
    if (this._taken.length && this._taken[0].until < this._clock) this._taken = this._taken.filter((t) => t.until >= this._clock);
    this._spawnClock += h;
    const manageLocal = this.maxCars > 0 && Array.isArray(players) && players.length > 0;
    if ((manageLocal || this.cars.length < this.maxCars) && this._spawnClock >= SPAWN_EVERY) {
      this._spawnClock = 0;
      if ((!manageLocal || !this._refillNear(players)) && this.cars.length < this._carsWanted()) this._spawnEntry();
    }
  }

  /**
   * One driver's step: how hard to press which pedal, and where in the lane to be. What only some drivers need at a
   * time has methods of its own: the engine throws away its fast code for a whole function when a part of it runs
   * for the first time, and this one runs for every car in every step. They share what has been decided in ACT.
   */
  _drive(car, h, clock, wetness, players, gone) {
    const D = this.drivers, act = ACT;
    const route = car._route, p0 = route[0], next = route[1];
    const v = car.speed;
    const tp = D ? car.temperament : null;
    const accel = (tp ? tp.accel : ACCEL) * (car._fleeUntil > clock ? 1.6 : 1);
    const comfort = tp ? tp.comfort : COMFORT;
    const lane = this.lanes[car.lane];
    const kerbLane = !!lane && lane.index === lane.count - 1;
    const emergency = Math.min(MAX_DECEL, (CLASS[car.kind] ?? CLASS.car).brake) * (1 - WET_BRAKE * wetness);
    let pace = tp ? tp.speed : 1;
    if (car._limp) pace *= LIMP;
    if (car._fleeUntil > clock) pace *= 1.25;
    // Free-road target, slowed ahead of bends and slower roads.
    const f = car._factor * pace * (1 - 0.13 * wetness);
    const v0 = Math.max(0.5, p0.speed * f);
    const vcap = Math.sqrt(this._bendCap(car, v, f, 1 - 0.08 * wetness, tp ? Math.sqrt(tp.bend / LAT_ACCEL) : 1));
    const free = accel * (1 - (v / v0) ** 4);
    act.a = v > vcap ? Math.min(free, -Math.min(MAX_DECEL, 2 * (v - vcap) + 0.5)) : Math.min(free, 2 * (vcap - v));
    const lead = this._leader(car);
    LIMIT[0] = Infinity; // how far it may roll this step, and whether it stands on the brake
    LIMIT[1] = 0;
    // What the car ahead and things in the road ask for: a driver needs time to notice when it is sudden.
    act.hazard = Infinity;
    let behindQueue = false;
    if (lead) {
      const standstill = tp ? tp.standstill : STANDSTILL;
      const gap = lead.d - (car.length + lead.car.length) / 2;
      const closingSpeed = v - lead.car.speed;
      const want = standstill + Math.max(0, v * ((tp ? tp.headway : HEADWAY) + 0.33 * wetness)
        + (v * closingSpeed) / (2 * Math.sqrt(accel * comfort)));
      act.hazard = free - accel * (want / Math.max(gap, 0.1)) ** 2;
      LIMIT[0] = lead.d - Math.max(MIN_CENTRES, (car.length + lead.car.length) / 2 + 1.2);
      LIMIT[1] = v < 0.4 && lead.car.speed < 0.4 && gap < standstill + 0.5 ? 1 : 0;
      // Use the stopped pair already found by the leader search. A crossing or
      // merging driver is not part of this lane's queue.
      behindQueue = !!LIMIT[1] && lead.car._junctionQueue && lead.car._route[0] === p0;
    }
    const frontBumper = car.length / 2;
    const toJunction = p0.length - car._s;
    const laneRoom = toJunction - frontBumper - LINE_BUFFER - (p0.lane >= 0 ? this._holdBackOf(p0.lane) : 0);
    act.wait = act.still = false;
    act.blocked = null;
    // ---- Drivers: knocks, crashes, sirens, being held. Sideways targets: pulling over or round something.
    act.aside = 0;
    act.crawl = Infinity;
    if (D) this._knocks(car, clock, players);
    if (car.incident) this._inTrouble(car, h, clock, lane, kerbLane, players, gone);
    if (!car.incident && (this._sirens.length || car._sirenUntil > clock || car._pull || car._parked)) {
      this._giveWay(car, clock, lane, kerbLane, laneRoom, comfort);
    }
    if (car._holdUntil > clock) act.wait = act.still = true;
    if (act.still) act.a = Math.min(act.a, v > 0.05 ? -Math.min(emergency, Math.max(1.5 * comfort, v / h)) : -v / h);
    else if (act.crawl < Infinity) act.a = Math.min(act.a, 2 * (act.crawl - v));
    const aside = act.aside;
    car.indicator = car.disabled ? undefined : aside > 0.2 && Math.abs(aside - car._shift) > 0.1 ? 1
      : aside === 0 && car._shift > 0.3 ? -1 : undefined;
    if (car.abandoned && !car.driver && !car.incident && v < 0.1 && clock - car._abandonAt > 30) this._towAway(car, players, gone);
    // ---- Signals.
    const sig = p0.lane >= 0 && route.length > 1 ? this._signalOf[p0.lane] : null;
    const signalSeconds = sig ? this._signalSeconds(sig) : 0;
    const redStop = signalSeconds >= SIGNAL_GREEN && this._atLight(car, h, signalSeconds, laneRoom, comfort, tp ? tp.amber : 1, wetness);
    car._redStop = redStop;
    // ---- Obstacles.
    const look = (v * v) / (2 * comfort) + v * STOP_APPROACH_TIME + OBSTACLE_LOOK;
    if (this._kerbAhead(car, look).length || this._obstacles.length || this._extra.length) this._inTheWay(car, look, clock, wetness, comfort);
    if (D && this._fast.length && !car.incident && !(car._holdUntil > clock)) {
      const threat = this._dodgeThreat(car, v);
      if (threat) this._dodge(car, threat, clock, lane, kerbLane, emergency, wetness);
    }
    if (p0.merge?.ramp) {
      const room = this._mergeRoom(car, p0, v);
      if (room !== null) { act.wait = true; act.a = Math.min(act.a, stopIn(v, room, comfort)); }
    }
    // ---- A roadside stop applies before claiming a turn. The bumper stops beside the sign.
    const stop = next && p0.lane >= 0 ? this._stopAt[p0.lane] : null;
    const stopSign = stop !== null && !next.holders.has(car) && this._atSign(car, stop, h, clock, laneRoom, comfort);
    const ownWait = act.wait;
    if (lead && lead.car._wait && lead.d < 60) act.wait = true;
    car._wait = act.wait;
    // Junctions: claim the turn ahead in good time, or stop at the end of the lane.
    const waitingJunction = !redStop && !stopSign && p0.lane >= 0 && !!next && next.lane < 0 && !next.holders.has(car)
      && this._atJunction(car, lead, laneRoom, comfort);
    if (D) {
      // Pass on only a set-back junction wait, never a hold, siren or incident.
      // Followers keep their place in the lane without inheriting the first
      // driver's time towards a forced claim. No walk back through the queue.
      car._junctionQueue = (behindQueue || (waitingJunction && car._wait && laneRoom <= STOP_WINDOW))
        && !ownWait && !car._aside && !car.incident && !car.disabled && !car.wrecked && !car.abandoned;
      car._jWait = waitingJunction ? (car._jWait ?? 0) + h : 0;
      car._waitingRed = redStop;
      car._waitingStop = stopSign;
      car._waitingPull = !!(car.incident || car._pull || act.blocked);
      this._nextJunction(car, comfort);
      this._reflexes(car, lead, comfort, clock);
      act.a = Math.max(Math.min(act.a, act.hazard), -emergency);
      car._lastA = act.a;
      this._patience(car, lead, act.blocked, v, v0, h, clock);
    } else act.a = Math.min(act.a, act.hazard);
    // Over the centre line past a parked or wrecked car: no faster than looks safe.
    if (car._evadeUntil > clock && car._evadeTo < -1 && v > ROUND_PACE) act.a = Math.min(act.a, Math.max(-1.5, ROUND_PACE - v));
    // Feed in throttle gently when a queue starts moving again.
    const a = clamp(act.a, -MAX_DECEL, 0.45 + v);
    let nv = Math.max(0, v + a * h);
    let ds = 0.5 * (v + nv) * h;
    if (ds > LIMIT[0]) {
      ds = Math.max(0, LIMIT[0]);
      nv = Math.min(nv, ds / h);
    }
    if (LIMIT[1] || (v - nv) / h >= BRAKE_DECEL) car._brakeUntil = clock + BRAKE_HOLD;
    car.braking = car._brakeUntil > clock;
    car._decel = (v - nv) / h;
    if (car._evadeObs && car._evadeUntil <= clock) this._stayOut(car, h, clock);
    car._shiftTo = aside !== 0 ? aside : car._evadeUntil > clock ? car._evadeTo : 0;
    car._ds = ds;
    car._nv = nv;
  }

  /** The square of the speed the bends and slower roads ahead allow now. */
  _bendCap(car, v, f, wetGrip, bend) {
    const route = car._route;
    let vcap2 = Infinity;
    const horizon = (v * v) / (2 * BEND_DECEL) + 12;
    let acc = -car._s;
    for (let k = 0; k < route.length && acc < horizon; k++) {
      const { cum, vlim, speed, length } = route[k], top = speed * f;
      for (let i = firstStation(cum, -2 - acc); i < cum.length; i++) {
        const d = acc + cum[i];
        if (d < -2) continue;
        // Too far off to matter, or for anything there to ask for less than what is already asked.
        if (d > horizon || 2 * BEND_DECEL * d >= vcap2) break;
        const lim = Math.min(vlim[i] * wetGrip * bend, top), cap2 = lim * lim + 2 * BEND_DECEL * Math.max(0, d);
        if (cap2 < vcap2) vcap2 = cap2;
      }
      acc += length;
    }
    return vcap2;
  }

  /** After a crash (traffic-incidents.js): stopping, pulling over, getting out, waiting for the tow truck. */
  _inTrouble(car, h, clock, lane, kerbLane, players, gone) {
    const act = ACT, ictx = this._ictx, p0 = car._route[0];
    ictx.players = players ?? NEVER;
    ictx.aside = p0.lane >= 0 ? this._pullRoom(car, lane, kerbLane) : 0;
    ictx.car = car;
    const r = stepIncident(car, h, clock, ictx);
    if (r.hold) {
      act.wait = true;
      act.aside = p0.lane >= 0 ? r.aside : 0;
      if (r.crawl > 0) {
        act.crawl = r.crawl;
        if (p0.lane < 0) car.incident.until += h; // out of the junction before pulling over
      } else act.still = true;
    }
    if (r.remove) this._towAway(car, players, gone);
  }

  /** Gone, if nobody is near enough to see it happen. */
  _towAway(car, players, gone) {
    if (someoneNear(players, car.x, car.z, TOW_CLEAR) || inSight(players, car.x, car.z)) return;
    gone.add(car);
    this.towed++;
    this._emit(car, 'towed');
  }

  /** Sirens, and a player asking the driver to pull over. */
  _giveWay(car, clock, lane, kerbLane, laneRoom, comfort) {
    const act = ACT, p0 = car._route[0], next = car._route[1];
    if (this._sirens.length) {
      const crossing = this._sirenCheck(car, clock);
      if (crossing && p0.lane >= 0 && next && next.lane < 0 && !next.holders.has(car)) {
        act.wait = true;
        act.a = Math.min(act.a, stopIn(car.speed, laneRoom, comfort));
      }
    }
    if (car._sirenUntil > clock || car._pull) {
      act.wait = true;
      if (p0.lane >= 0) {
        act.aside = this._pullRoom(car, lane, kerbLane);
        if (Math.abs(act.aside - car._shift) > 0.15) act.crawl = Math.min(act.crawl, car._pull ? 3 : 4);
        else { act.still = true; car._parked = car._pull; }
      }
    } else if (car._parked) car._parked = false; // pulling out again
  }

  /** At a signal that is no longer green: whether to stop for it. */
  _atLight(car, h, signalSeconds, laneRoom, comfort, amber, wetness) {
    const p0 = car._route[0], next = car._route[1], v = car.speed;
    const toJunction = p0.length - car._s;
    const deceleration = comfort * amber * (1 - WET_SIGNAL_BRAKING * wetness);
    const stoppingDistance = v * STOP_APPROACH_TIME + (v * v) / (2 * deceleration);
    // A turn claimed on green can clear if braking would be uncomfortable and it can
    // reach the junction before the opposing green. The existing claim survives snapshots.
    const reserved = next.lane < 0 && next.holders.has(car);
    const entering = toJunction <= car.length / 2;
    const canClear = v >= 2 && laneRoom < stoppingDistance
      && signalSeconds + toJunction / v < SIGNAL_GREEN + SIGNAL_AMBER + SIGNAL_LATE;
    // Right on red (legal in Missouri): stop at the line first, then go when the way is clear.
    let rightOnRed = reserved && car._rtorGo;
    if (this.drivers && !rightOnRed && next.lane < 0 && next.turn > STRAIGHT && signalSeconds >= SIGNAL_GREEN + SIGNAL_AMBER) {
      const first = isFirst(p0.cars, car);
      if (first && laneRoom <= STOP_WINDOW + 0.3 && v < 0.05) car._rtor += h;
      else car._rtor = 0;
      if (car._rtor >= RTOR_STOP && !ACT.wait && this._tryHold(car, next, true)) rightOnRed = car._rtorGo = true;
    }
    if (rightOnRed || (reserved && (entering || canClear))) return false;
    ACT.wait = true;
    ACT.a = Math.min(ACT.a, stopIn(v, laneRoom, deceleration));
    if (reserved) { unhold(next, car); car._holds.delete(next); }
    return true;
  }

  /**
   * Things standing in the road: brake as for a stopped car just short of where the path first comes within reach,
   * unless there is room to ease round it (or, in an emergency, swerve).
   */
  _inTheWay(car, look, clock, wetness, comfort) {
    const D = this.drivers, act = ACT, v = car.speed;
    let block = this._blockAhead(car, look, car._shift);
    if (block == null) return;
    act.blocked = this._hitObs;
    if (D && !car.incident && act.aside === 0) block = this._evade(car, block, look, v, wetness, clock);
    if (block == null) return;
    act.wait = true;
    // Far enough behind a standing vehicle to steer out round it; close up to anything else.
    const standing = D && act.blocked?.halfWidth !== undefined && !(Math.abs(act.blocked.speed || 0) > 0.3);
    const room = block - car.length / 2 - OBSTACLE_BUFFER;
    act.hazard = Math.min(act.hazard, stopIn(v, standing ? Math.max(room - (ROUND_GAP - OBSTACLE_BUFFER), Math.min(room, 0.1)) : room, comfort));
  }

  /**
   * Someone driving at the car (head on, across its path or swerving into it): a long blast of the horn, and unless
   * it is coming from behind, hard on the brakes and over to the right, onto the shoulder if need be.
   */
  _dodge(car, threat, clock, lane, kerbLane, emergency, wetness) {
    this._horn(car, clock, false);
    if (!(threat.ahead > -car.length / 2)) return;
    ACT.hazard = Math.min(ACT.hazard, -emergency);
    if (car._route[0].lane < 0 || ACT.aside !== 0 || threat.side >= car.width) return;
    car._evadeTo = kerbLane ? clamp(lane.edge - car.width / 2 + 0.3, 0.4, DODGE_ASIDE) : INNER_ASIDE;
    car._evadeUntil = clock + 0.9;
    car._evadeObs = null;
    car._latAccel = (CLASS[car.kind] ?? CLASS.car).grip * SWERVE_GRIP * (1 - 0.3 * wetness);
  }

  /** At a stop sign whose turn is not claimed yet: whether to stay behind it. */
  _atSign(car, stop, h, clock, laneRoom, comfort) {
    const D = this.drivers, tp = D ? car.temperament : null, p0 = car._route[0], next = car._route[1], v = car.speed;
    const room = stop - car.length / 2 - SIGN_BUFFER - car._s;
    const pause = tp ? tp.stopPause : STOP_PAUSE;
    const roll = tp ? tp.rollSpeed : STOP_SPEED;
    const window = tp ? Math.max(STOP_WINDOW, (roll * roll) / (2 * comfort) + 0.3) : STOP_WINDOW;
    // A car restored between the sign and the turn has already pulled away from the stop.
    if (car._stopPath !== p0) {
      car._stopPath = p0;
      car._stopWait = room < -STOP_WINDOW ? pause : 0;
      car._stopArrived = null;
    }
    const stopped = room <= window && v <= roll;
    if (car._stopWait < pause) car._stopWait = stopped ? car._stopWait + h : 0;
    if (D && stopped && car._stopArrived === null) car._stopArrived = clock;
    const front = isFirst(p0.cars, car);
    if (!ACT.wait && car._stopWait >= pause && front && (next.lane >= 0 || this._tryHold(car, next))) return false;
    ACT.wait = true;
    ACT.a = Math.min(ACT.a, stopIn(v, room < -STOP_WINDOW ? laneRoom : room, comfort));
    return true;
  }

  /** Claim the turn ahead, or stop at the end of the lane: whether the car stands there waiting. */
  _atJunction(car, lead, laneRoom, comfort) {
    const p0 = car._route[0], next = car._route[1], v = car.speed, dEnd = p0.length - car._s;
    // On a skew junction the set-back line can stop the car's centre outside CLAIM_MARGIN.
    // Anywhere stopIn can hold it still at the line, it must be able to claim and wait for a turn.
    const atLine = laneRoom <= STOP_WINDOW;
    const inReach = dEnd < (v * v) / (2 * comfort) + CLAIM_MARGIN;
    if (atLine || inReach) {
      // No leader on the plan also means nobody ahead on this lane.
      const front = !lead || isFirst(p0.cars, car)
        || (this.drivers && lead.d < v * 2.5 + 12 && commits(lead.car, p0.lane));
      if (front) {
        // A set-back start can wait for the next fresh index if a collision
        // query just affected its crossing or exit. Ordinary claims still use
        // the live checks in _tryHold in that case.
        const pendingImpact = !inReach && ((next.crosses & next.moves.dirty) || this._paths[next.toLane].exitDirty);
        if (!pendingImpact && this._tryHold(car, next)) return false;
        // Waiting outside the normal claim range for a conflict to clear is
        // intentional, even if it lasts longer than the gridlock safety net.
        if (!inReach) car._wait = true;
      }
    }
    ACT.a = Math.min(ACT.a, stopIn(v, laneRoom, comfort));
    return v < 0.5 && (atLine || dEnd < 16);
  }

  /**
   * A junction just beyond this one (or beyond a short lane): drivers see it coming and slow to a speed they could
   * stop from at its line, but roll on to the lane before it, where they can claim it.
   */
  _nextJunction(car, comfort) {
    const route = car._route, v = car.speed, reach = (v * v) / (2 * comfort) + CLAIM_MARGIN;
    let room = -car._s - car.length / 2 - LINE_BUFFER;
    for (let k = 0; k < route.length - 1 && room < reach; k++) {
      room += route[k].length;
      const conn = route[k + 1];
      if (conn.lane >= 0 || (k === 0 && route[0].lane >= 0) || route[k].lane < 0) continue;
      if (conn.holders.has(car)) continue;
      const margin = comfort * STOP_APPROACH_TIME;
      const target = Math.max(APPROACH_ROLL, Math.sqrt(margin * margin + 2 * comfort * Math.max(0, room)) - margin);
      if (target < v) ACT.a = Math.min(ACT.a, STOP_RESPONSE * (target - v));
      break;
    }
  }

  /**
   * A sudden need to brake hard: nothing happens for a reaction time (the foot comes off the throttle), then the
   * driver brakes as hard as the brakes and the road allow. A driver already braking reacts at once.
   */
  _reflexes(car, lead, comfort, clock) {
    const act = ACT;
    // Brake lights coming on hard ahead, or something suddenly in the way: until the driver has reacted they
    // keep what their feet were doing (or just lift off).
    const leadHard = !!lead && lead.car._decel > 3 && lead.d < 90, sudden = -act.hazard > HAZARD * comfort;
    if (car._hazard < 0 && car.speed > 2 && ((sudden && car._decel < 0.5 * comfort) || (leadHard && !car._leadHard))) {
      car._hazard = clock;
      car._reaction = reactionTime(car, clock);
      car._heldA = Math.min(car._lastA, -COAST);
      car._reacted = false;
      car._cutIn = !!lead && lead.car.id !== car._leadId && sudden;
    }
    car._leadHard = leadHard;
    car._leadId = lead ? lead.car.id : -1;
    if (car._hazard < 0) return;
    if (clock - car._hazard < car._reaction) act.hazard = Math.max(act.hazard, car._heldA);
    else {
      if (!car._reacted) {
        car._reacted = true;
        if (car._cutIn && car.speed > 5 && car.temper !== 'cautious') this._horn(car, clock, true); // cut up
      }
      if (-act.hazard < comfort) car._hazard = -1;
    }
  }

  /** Out until what was passed is behind the car, then back in. */
  _stayOut(car, h, clock) {
    const o = car._evadeObs;
    const along = (o.x - car.x) * Math.sin(car.heading) - (o.z - car.z) * Math.cos(car.heading);
    if (along > -(o.r + car.length / 2 + 1.5) && along < 30 && !(Math.abs(o.speed || 0) > 1)) car._evadeUntil = clock + h;
    else car._evadeObs = car._round = null;
  }

  /** Move a car as its driver decided. */
  _advance(car, h, players, gone) {
    const D = this.drivers;
    if (car._body || car._offroad) {
      car._speedSeen = car.speed;
      car._latSeen = car.lat || 0;
      return;
    }
    const nv = car._nv;
    car.speed = nv;
    car._s += car._ds;
    car._stuck = nv < 0.2 && !car._wait ? car._stuck + h : 0;
    // Waiting for a gap at a junction is not a jam: such a car is in the queue, not parked in the way.
    if (D) car._jam = nv < 0.2 && !car._waitingRed && !car._waitingStop && !car._waitingPull
      && !car._junctionQueue && !(car._jWait > 0) ? (car._jam ?? 0) + h : 0;
    if (car._s > car._route[0].length) this._nextPath(car, gone);
    if ((car._stuck > STUCK_LIMIT || (D && players?.length && (car._jam ?? 0) > 18 && !someoneNear(players, car.x, car.z, 45)))
        && !gone.has(car) && (D && (car._jam ?? 0) > 18 || !inSight(players, car.x, car.z))) {
      gone.add(car);
      this.removedStuck++;
    }
    if (gone.has(car)) return;
    // A block longer than the plan: plan on before its end, so the driver sees the junction (and its signal) coming
    // and drives on through it instead of reaching the end of the plan and vanishing.
    if (car._route.length < 3) this._extend(car);
    if (car._shift || car._shiftTo) this._slide(car, h);
    this._pose(car, h);
    car._speedSeen = car.speed;
    car._latSeen = car.lat || 0;
  }

  /** Off the end of a lane or turn and on to the next; gone at the end of the plan. */
  _nextPath(car, gone) {
    while (car._s > car._route[0].length) {
      if (car._route.length === 1) { gone.add(car); break; }
      car._s -= car._route[0].length;
      const left = car._route.shift();
      car._back = left;
      if (left === car._stopPath) { car._stopPath = null; car._stopWait = 0; car._stopArrived = null; }
      if (left.lane < 0) { unhold(left, car); car._holds.delete(left); }
      else { car._rtor = 0; car._rtorGo = false; }
      const now = car._route[0];
      if (now.lane < 0 && !now.holders.has(car)) { hold(now, car); car._holds.add(now); }
      this._extend(car);
    }
  }

  // ---------- drivers (only with `drivers`, or when a hook asks) ----------

  /** The nearest obstacle ahead in any list (`_obstacles`, pulled-over cars and people on foot, cars at the kerb). */
  _blockAhead(car, look, shift) {
    const best = this._obstacles.length ? this._obstacleAhead(car, look, this._obstacles, shift) : null;
    return this._nearerIn(this._kerbNear, car, look, shift, this._nearerIn(this._extra, car, look, shift, best));
  }

  _nearerIn(list, car, look, shift, best) {
    if (!list.length) return best;
    const o = this._hitObs, lat = this._hitLat, half = this._hitHalf;
    const d = this._obstacleAhead(car, look, list, shift);
    if (d != null && (best == null || d < best)) return d;
    this._hitObs = o; this._hitLat = lat; this._hitHalf = half;
    return best;
  }

  /**
   * Ease round a standing obstacle (a parked or pulled-over car, a person) when there is room in the lane, keeping
   * clear of oncoming traffic; in an emergency swerve as hard as the tyres allow. Returns the distance still to stop
   * in, or null when the way round is clear in time.
   */
  _evade(car, block, look, v, wetness, clock) {
    const o = this._hitObs;
    if (!o || (Number.isFinite(o.speed) && Math.abs(o.speed) > 1)) return block;
    const L = this._hitLat + car._shift; // its offset from the lane centre
    const reach = this._hitHalf + car.width / 2 + (o.kerb ? KERB_ROOM : 0.35);
    const lane = this.lanes[car.lane];
    const maxRight = lane && lane.index === lane.count - 1 ? Math.max(0, Math.min(0.7, lane.edge - car.width / 2 - 0.2)) : 0.4;
    const left = L - reach, right = L + reach;
    const round = !o.kerb && this._mayRound(car, o, block);
    const maxLeft = o.kerb ? KERB_LEFT : round ? ROUND_LEFT : SHIFT_LEFT;
    let s = null;
    if (left >= -maxLeft && !(right <= maxRight && right < -left)) s = left;
    else if (right <= maxRight) s = right;
    // Two lanes each way: round it by the next lane on the right, when that is free.
    if (round && lane.index < lane.count - 1 && (s == null || s < -SHIFT_LEFT) && right <= ROUND_LEFT && this._rightClear(car)) s = right;
    if (s == null) return block;
    if (this._blockAhead(car, look, s) != null) { this._hitObs = o; return block; }
    // Round a parked car only the stretch beside it has to be free; for anything else, the whole view ahead.
    if (s < -0.4 && !this._leftClear(car, o.kerb || round ? block + 2 * o.r + 6 : look)) {
      car._gives = o.kerb ? clock : -1;
      return block;
    }
    // Time to get across: comfortable, or a swerve on the edge of grip when there is no time.
    const dist = Math.max(0, block - car.length / 2 - OBSTACLE_BUFFER);
    const tHit = dist / Math.max(v, 0.1);
    const across = Math.abs(s - car._shift);
    if (round) car._round = { x: o.x, z: o.z };
    const vMax = sideways(v);
    const time = (aLat) => Math.max(2 * Math.sqrt(across / aLat), across / vMax);
    if (o.kerb && tHit > time(PASS_ACCEL) + KERB_EARLY) return null; // seen in good time: stay in the lane till nearer
    const grip = (CLASS[car.kind] ?? CLASS.car).grip * SWERVE_GRIP * (1 - 0.3 * wetness);
    car._evadeTo = s;
    car._evadeUntil = clock + 0.8;
    car._evadeObs = o.owner === undefined ? { ...o } : o; // where it stood: records of `setObstacles` are used again
    // From a standstill the wheels are turned hard over: what counts is the room ahead, not the time.
    if (v < 2 && o.halfWidth !== undefined && block - car.length / 2 - 0.3 >= across / 0.62) { car._latAccel = PASS_ACCEL; return null; }
    if (time(PASS_ACCEL) <= tHit) { car._latAccel = PASS_ACCEL; return null; }
    car._latAccel = grip;
    if (car._swerveAt === undefined || clock - car._swerveAt > 3) {
      car._swerveAt = clock;
      if (v > 6 && o.halfWidth === undefined) this._horn(car, clock, true); // someone stepped out
    }
    return time(grip) <= tHit ? null : block;
  }

  /**
   * Whether a driver may pull right out round what stands in the lane: a vehicle that has kept them waiting and is not
   * just queueing, on this side of the junction. Close to a signal or a stop sign only round one that nobody is
   * driving any more, and at a signal while enough of the green is left.
   */
  _mayRound(car, o, block) {
    if (o.halfWidth === undefined || car._route[0].lane < 0) return false;
    const c = o.owner;
    if (c && !(c.disabled || c.abandoned || c._parked || c._offroad || c._body || (c.incident && c.incident.phase !== 'resume'))) return false;
    if (car._round && hypot(car._round.x - o.x, car._round.z - o.z) < 1) return true; // already on the way round
    if ((car._blocked ?? 0) < ROUND_WAIT) return false;
    const p = car._route[0], toEnd = p.length - car._s, controlled = this._signalOf[p.lane] || this._stopAt[p.lane] !== null;
    if (toEnd > block + 2 * o.r + (controlled ? ROUND_JUNCTION : 6)) return true;
    if (!controlled || !(c || o.empty)) return false;
    const sig = this._signalOf[p.lane];
    return !sig || (this._green(sig) && this._signalSeconds(sig) < SIGNAL_GREEN - ROUND_GREEN);
  }

  /** Nobody in the next lane on the right close enough to be cut up. */
  _rightClear(car) {
    const fx = Math.sin(car.heading), fz = -Math.cos(car.heading);
    for (const c of this.cars) {
      if (c === car) continue;
      const rx = c.x - car.x, rz = c.z - car.z, side = -rx * fz + rz * fx, along = rx * fx + rz * fz;
      if (side > 0.8 && side < 5 && along < 14 && along > -10 - 3 * Math.max(0, c.speed - car.speed)) return false;
    }
    return true;
  }

  /** Nobody coming the other way, or alongside on the left, within `ahead` metres. */
  _leftClear(car, ahead) {
    const fx = Math.sin(car.heading), fz = -Math.cos(car.heading);
    for (const c of this.cars) {
      if (c === car) continue;
      const rx = c.x - car.x, rz = c.z - car.z;
      const side = -(rx * Math.cos(car.heading) + rz * Math.sin(car.heading)); // + left
      if (side < 0.8 || side > 6.5) continue;
      const along = rx * fx + rz * fz;
      const oncoming = Math.sin(c.heading) * fx - Math.cos(c.heading) * fz < -0.3;
      // Two drivers each waiting behind a parked car on their own side: the first one goes.
      if (oncoming && car.id < c.id && c.speed < 0.3 && this._clock - (c._gives ?? -9) < 0.2 && along > ahead + c.length / 2) continue;
      if (oncoming ? along > -6 && along < ahead + 4 * c.speed + 8 : along > -10 && along < 10) return false;
    }
    return true;
  }

  /** Move a car sideways toward its target offset, as fast as its speed and lateral grip allow. */
  _slide(car, h) {
    const err = car._shiftTo - car._shift;
    const aLat = car._latAccel || PASS_ACCEL;
    const vMax = sideways(car.speed);
    const want = Math.sign(err) * Math.min(vMax, Math.sqrt(2 * aLat * Math.abs(err)));
    car._shiftV += clamp(want - car._shiftV, -aLat * h, aLat * h);
    car._shift += car._shiftV * h;
    if (Math.abs(car._shiftTo - car._shift) < 0.02 && Math.abs(car._shiftV) < 0.08) {
      car._shift = car._shiftTo;
      car._shiftV = 0;
      if (!car._shift) car._latAccel = PASS_ACCEL;
    }
  }

  /** How far right a car can pull over in its lane. */
  _pullRoom(car, lane, kerbLane) {
    if (!lane) return INNER_ASIDE;
    return kerbLane ? clamp(lane.edge - car.width / 2 - 0.15, 0.2, KERB_ASIDE) : INNER_ASIDE;
  }

  /** Pull over for a siren behind or ahead; returns true if one is about to cross the car's path. */
  _sirenCheck(car, clock) {
    const fx = Math.sin(car.heading), fz = -Math.cos(car.heading);
    let crossing = false;
    for (const s of this._sirens) {
      const rx = car.x - s.x, rz = car.z - s.z;
      if (Math.abs(rx) > s.reach || Math.abs(rz) > s.reach) continue;
      const ahead = rx * s.fx + rz * s.fz; // car in front of the siren along its travel
      const lat = -rx * s.fz + rz * s.fx;
      const same = fx * s.fx + fz * s.fz;
      if (s.speed < 1.5) {
        if (hypot(rx, rz) < 30) car._sirenUntil = Math.max(car._sirenUntil, clock + 0.5); // a stopped one: ease past
        continue;
      }
      if (ahead < -4) continue; // it has gone by
      if (Math.abs(same) < 0.5) {
        // Heading across its path: wait short of the junction.
        if (ahead < 70 && Math.abs(lat) < 60 && lat * (-fx * s.fz + fz * s.fx) < 0) crossing = true;
        continue;
      }
      if (Math.abs(lat) > 14) continue;
      if ((same > 0.5 && ahead < SIREN_RANGE) || (same < -0.5 && ahead < 80)) car._sirenUntil = clock + 2;
    }
    return crossing;
  }

  /** Knocks since the last step: a loss of health, or a shove the car did not make itself. */
  _knocks(car, clock, players) {
    const lost = Number.isFinite(car.health) ? car._healthSeen - car.health : 0;
    const shove = hypot(car.speed - car._speedSeen, (car.lat || 0) - car._latSeen);
    if (lost <= 0.5 && shove <= 1.2) return;
    car._healthSeen = car.health;
    const inc = car.incident;
    if (inc && car.driver) {
      // Hit again while standing outside: run.
      if (inc.phase !== 'flee') {
        inc.phase = 'flee';
        inc.fleeFrom = [car.driver.x, car.driver.z];
        car.abandoned = true;
        this._emit(car, 'flee');
      }
      return;
    }
    if (inc && inc.phase !== 'resume' && !(lost > 0.5 && inc.severity === 'minor')) return;
    let culprit = null, best = 14;
    for (const p of players ?? NEVER) {
      if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
      const d = hypot(p.x - car.x, p.z - car.z);
      if (d < best) { best = d; culprit = p; }
    }
    startIncident(car, clock, { loss: lost / (car.maxHealth || 100), impact: shove, culprit });
    this._emit(car, 'crash', { impact: shove, loss: lost });
  }

  // ---------- crashes off the lane (with `physics`) ----------

  /** A hard sideways knock or spin near the local player: the car leaves its lane and slides on the tyre model. */
  _slideStart(car, clock, players) {
    if (Math.abs(car.lat || 0) < SLIDE_LAT && Math.abs(car.crashYaw || 0) < SLIDE_YAW) return false;
    const me = this._local;
    if (this._slides >= SLIDE_MAX || !me || Math.abs(car.x - me.x) > SLIDE_RANGE || Math.abs(car.z - me.z) > SLIDE_RANGE) return false;
    let b;
    try {
      b = this._phys.newVehicle(car.kind, [car.x, car.z], car.heading,
        { id: car.id, colour: car.color, variant: carModel(car.kind, `traffic:${car.id}`) }); // the model it is drawn as
    } catch {
      return false;
    }
    b.y = Number.isFinite(car.y) ? car.y : 0;
    car._body = b;
    car.sliding = true;
    car._slideAt = clock;
    car._slideReact = reactionTime(car, clock);
    car._restFor = 0;
    this._slides++;
    this._release(car); // its turn through a junction is gone
    car._shift = car._shiftTo = car._shiftV = car._yawBack = 0; // x, z and heading are where it really is
    car._sideOffset = car._yawOffset = 0;
    car._parked = false;
    car._evadeUntil = -1;
    car.indicator = undefined;
    this._emit(car, 'skid', { lat: car.lat || 0, spin: car.crashYaw || 0 });
    return true;
  }

  /** A car off its lane: sliding, then where it stopped until it can pull back in or is towed away. */
  _offRoad(car, h, clock, players, wetness, gone) {
    car._ds = 0;
    car._wait = true;
    if (this.drivers) this._knocks(car, clock, players);
    if (car._body) {
      this._slideStep(car, h, clock, wetness);
      car._nv = car.speed;
      return;
    }
    car.speed = car._nv = 0;
    car.braking = false;
    car._decel = 0;
    if (car.incident) {
      const ictx = this._ictx;
      ictx.players = players ?? NEVER;
      ictx.aside = 0;
      ictx.car = car;
      const r = stepIncident(car, h, clock, ictx);
      if (r.remove && !someoneNear(players, car.x, car.z, TOW_CLEAR) && !inSight(players, car.x, car.z)) {
        gone.add(car);
        this.towed++;
        this._emit(car, 'towed');
      }
      if (!r.done) return;
    }
    if (car.abandoned) {
      if (!car.driver && clock - car._abandonAt > 30 && !someoneNear(players, car.x, car.z, TOW_CLEAR) && !inSight(players, car.x, car.z)) {
        gone.add(car);
        this.towed++;
        this._emit(car, 'towed');
      }
      return;
    }
    if (car._holdUntil > clock || this._rejoin(car)) return;
    if (!car.stranded && !this._laneFit(car)) this._strand(car, clock);
  }

  /** One step of a sliding car under vehicleStep: the driver brakes once they react; fences and poles can give way. */
  _slideStep(car, h, clock, wetness) {
    const b = car._body;
    // Pushes from other vehicles since the last step are on the car record: carry them into the body.
    b.x = car.x; b.z = car.z; b.heading = car.heading;
    b.speed = car.speed; b.lat = car.lat || 0; b.crashYaw = car.crashYaw || 0;
    if (Number.isFinite(car.health)) b.health = car.health;
    if (car.damageZone) b.damageZone = car.damageZone;
    if (car.lastHit) b.lastHit = car.lastHit;
    const others = this._slideOthers;
    others.length = 0;
    markImpactCandidate(car);
    for (const o of this.cars) if (o !== car && Math.abs(o.x - car.x) < 16 && Math.abs(o.z - car.z) < 16) {
      others.push(o);
      markImpactCandidate(o);
    }
    const opts = this._slideOpts;
    opts.wetness = wetness;
    const me = this._local;
    const brk = this._breakables && me && Math.abs(b.x - me.x) < BREAK_RANGE && Math.abs(b.z - me.z) < BREAK_RANGE
      ? this._breakables(b) : null;
    opts.fixtures = brk?.fixtures;
    opts.openings = brk?.openings;
    opts.onImpact = brk?.onImpact;
    const input = this._slideInput;
    input.brake = !b.wrecked && clock - car._slideAt >= car._slideReact;
    this._phys.vehicleStep(b, input, this._phys.world, h, opts);
    car.x = b.x; car.z = b.z; car.heading = b.heading;
    if (Number.isFinite(b.y)) car.y = b.y;
    car.speed = b.speed; car.lat = b.lat; car.crashYaw = b.crashYaw || 0;
    if (Number.isFinite(car.health)) {
      car.health = b.health;
      if (b.wrecked) car.wrecked = true;
    }
    if (b.damageZone) car.damageZone = b.damageZone;
    if (b.lastHit) car.lastHit = b.lastHit;
    car.braking = input.brake;
    car._decel = 0;
    const moving = hypot(b.speed, b.lat) > 0.25 || Math.abs(b.crashYaw || 0) > 0.05;
    car._restFor = moving ? 0 : car._restFor + h;
    if (car._restFor >= SLIDE_REST || clock - car._slideAt > SLIDE_LONGEST) this._slideEnd(car, clock);
  }

  /** Come to rest: from here a drivable car near its lane pulls back in after the incident, any other waits for a tow. */
  _slideEnd(car, clock) {
    car._body = null;
    car.sliding = false;
    car._offroad = true;
    car.speed = car._nv = 0;
    car.lat = car.crashYaw = 0;
    car._restFor = 0;
    car.braking = false;
    const inc = car.incident;
    if (inc && inc.phase === 'shaken') inc.until = Math.max(inc.until, clock + 1 + idHash(car.id, 24));
    if (!this._laneFit(car)) this._strand(car, clock);
  }

  /** Off the road, across it or broken: the driver gets out and waits with the car for a tow. */
  _strand(car, clock) {
    car.stranded = true;
    car.disabled = true;
    if (car.driver || car.abandoned) return; // already out, or gone
    if (!car.incident) startIncident(car, clock, { loss: 0, impact: 0 });
    const inc = car.incident;
    if (inc.plan !== 'flee') inc.plan = 'disabled';
    if (inc.phase === 'resume') { inc.phase = 'shaken'; inc.until = clock + 1; }
    car.disabled = true;
  }

  /**
   * Where a car off its lane stands against the lane it was on: `{s, offset (m, + right), yaw (rad)}` when it is
   * drivable and close enough to pull back in, else null. The record is reused.
   */
  _laneFit(car) {
    const p = car._route[0];
    if (!p || p.lane < 0 || car.wrecked || car.abandoned) return null;
    if (Number.isFinite(car.health) && Number.isFinite(car.maxHealth) && car.health < 0.4 * car.maxHealth) return null;
    const pts = p.pts;
    let best = Infinity, bs = 0, bh = 0, off = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const ax = pts[i][0], az = pts[i][1], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az;
      const l2 = dx * dx + dz * dz;
      if (l2 < 1e-9) continue;
      const t = clamp(((car.x - ax) * dx + (car.z - az) * dz) / l2, 0, 1);
      const qx = ax + dx * t, qz = az + dz * t;
      const d2 = (car.x - qx) ** 2 + (car.z - qz) ** 2;
      if (d2 >= best) continue;
      best = d2;
      bs = p.cum[i] + t * Math.sqrt(l2);
      bh = Math.atan2(dx, -dz);
      off = (car.x - qx) * Math.cos(bh) + (car.z - qz) * Math.sin(bh);
    }
    const yaw = Math.atan2(Math.sin(car.heading - bh), Math.cos(car.heading - bh));
    if (off < -REJOIN_LEFT || off > REJOIN_RIGHT || Math.abs(yaw) > REJOIN_YAW
        || bs < car.length / 2 || bs > p.length - car.length / 2) return null;
    const fit = car._fit ??= { s: 0, offset: 0, yaw: 0 };
    fit.s = bs;
    fit.offset = off;
    fit.yaw = yaw;
    return fit;
  }

  /** Pull back into the lane from where the car stopped, when there is a gap. */
  _rejoin(car) {
    const fit = this._laneFit(car);
    if (!fit) return false;
    for (const o of car._route[0].cars) {
      if (o === car) continue;
      const ahead = o._s - fit.s;
      if (ahead > -(car.length + 4 + 2 * o.speed) && ahead < car.length + 2) return false;
    }
    car._s = fit.s;
    car._shift = fit.offset;
    car._shiftTo = car._shiftV = 0;
    car._yawBack = fit.yaw;
    car._offroad = false;
    car.stranded = false;
    car.disabled = false;
    car.speed = car._nv = car._ds = 0;
    car.lat = car.crashYaw = car._sideOffset = car._yawOffset = 0;
    return true;
  }

  /** Honking at whoever is in the way, and flashing the lights at a slow car ahead. */
  _patience(car, lead, blocked, v, v0, h, clock) {
    const t = car.temperament;
    const front = lead ? lead.d - (car.length + lead.car.length) / 2 : Infinity;
    // Stuck behind something that is not going anywhere: a person or car in the road, a driver who stopped dead.
    const stalled = lead && lead.car.speed < 0.3 && front < 8
      && (lead.car._holdUntil > clock || (lead.car.incident && !lead.car._aside) || (!lead.car._wait && lead.car._stuck > 2));
    if (v < 0.5 && (blocked || stalled) && !car.incident) {
      car._blocked += h;
      if (car._blocked > t.patience && clock > car._hornAt) {
        this._horn(car, clock, car._blocked < t.patience + 2);
        car._hornAt = clock + HORN_GAP * (1 + idHash(car.id, Math.floor(clock)));
      }
    } else car._blocked = 0;
    // Tailgating a slower car on an open road: flash it to move over.
    if (t.name === 'aggressive' && lead && v > 8 && front < v * 1.1 && lead.car.speed < 0.85 * v0) car._tailgate += h;
    else car._tailgate = Math.max(0, car._tailgate - h);
    if (car._tailgate > 4 && clock > car._flashUntil + 8) {
      car._flashUntil = clock + 0.7;
      this._emit(car, 'flash');
    }
    car.flashing = car._flashUntil > clock && ((car._flashUntil - clock) % 0.35) > 0.15;
  }

  _horn(car, clock, brief) {
    // Not straight after a patience horn, and one blast at a time: a horn held for a second, not one every frame.
    if (clock < car._hornAt - HORN_GAP || clock < car._honked + HORN_HOLD) return;
    car._honked = clock;
    car._hornAt = Math.max(car._hornAt, clock + 1);
    this._emit(car, 'horn', { brief });
  }

  /**
   * Drivers on foot without a car: they run from where the trouble was, or wait a while and then walk off, and are
   * gone once out of everyone's sight (or past the draw distance). The oldest go first past LOOSE_MAX.
   */
  _stepLoose(h, players) {
    const loose = this._loose;
    if (loose.length > LOOSE_MAX) {
      // Over the cap: those nobody can see go first, then the oldest.
      for (let i = 0; i < loose.length && loose.length > LOOSE_MAX;) {
        if (!inSight(players, loose[i].driver.x, loose[i].driver.z, LOOSE_GONE)) loose.splice(i, 1); else i++;
      }
      if (loose.length > LOOSE_MAX) loose.splice(0, loose.length - LOOSE_MAX);
    }
    for (let i = loose.length - 1; i >= 0; i--) {
      const l = loose[i];
      const d = l.driver;
      if (l.flee) {
        const from = l.from ?? { x: l.x0, z: l.z0 };
        let dx = d.x - from.x, dz = d.z - from.z;
        const n = hypot(dx, dz);
        if (n < 0.1) { dx = Math.cos(d.heading); dz = Math.sin(d.heading); } else { dx /= n; dz /= n; }
        d.x += dx * 3.9 * h;
        d.z += dz * 3.9 * h;
        d.heading = Math.atan2(dx, -dz);
        d.anim = 'flee';
        d.speed = 3.9;
      } else {
        l.t = (l.t ?? 0) + h;
        if (l.t > 40) {
          // Nobody is coming back for the car: walk off down the street.
          d.x += Math.sin(d.heading) * 1.4 * h;
          d.z -= Math.cos(d.heading) * 1.4 * h;
          d.anim = 'walk';
          d.speed = 1.4;
        } else {
          d.anim = 'idle';
          d.speed = 0;
        }
      }
      const away = hypot(d.x - l.x0, d.z - l.z0) > 55 || (l.t ?? 0) > 40;
      if (away && (!inSight(players, d.x, d.z, LOOSE_GONE) || (l.t ?? 0) > 160)) loose.splice(i, 1);
    }
  }

  /**
   * Advance the traffic. Steps longer than 1 s are clamped; the rest is split into steps of at most 0.05 s.
   * @param {number} dt seconds
   * @param {number} [wetness] road wetness from 0 to 1
   * @param {Array<{x:number, z:number, heading?: number}>} [players] host-side focus positions for local spawning
   */
  step(dt, wetness = 0, players) {
    const me = Array.isArray(players) ? players[0] : null;
    this._local = me && Number.isFinite(me.x) && Number.isFinite(me.z) ? me : null;
    if (this._threats.length) this._threatCheck(players);
    const total = clamp(Number.isFinite(dt) ? dt : 0, 0, MAX_DT);
    const wet = clamp(Number.isFinite(wetness) ? wetness : 0, 0, 1);
    const n = Math.ceil(total / SUB_DT - 1e-9);
    for (let i = 0; i < n; i++) this._sub(total / n, wet, players);
    this.time += total;
    const w = this.walkers;
    w.length = 0;
    for (const c of this.cars) if (c.driver) w.push(c.driver);
    for (const l of this._loose) w.push(l.driver);
  }
}
