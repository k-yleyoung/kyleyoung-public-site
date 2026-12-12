// Street traffic: a lane graph built from course.json roads, and cars that follow it. Pure: no DOM, no three.js.
//
// Coordinates are metres, X east, Z south. A heading h points along [sin h, 0, -cos h]: 0 is north, +pi/2 east.
// Traffic drives on the right.

import { trafficRecoil } from './vehicle-impact.js';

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
const FOCUS_TRIES = 4;

// Free-roam hooks.
const OBSTACLE_LOOK = 20; // look this far beyond the stopping distance for obstacles
const OBSTACLE_BUFFER = 1; // stop with the front bumper at least this far short of an obstacle's reach
const TAKEN_CLEAR = 150; // a car is never brought in this close to where one was taken
const TAKEN_MEMORY = 120; // seconds that rule lasts
const SIGNAL_GREEN = 20; // seconds of green for each approach
const SIGNAL_AMBER = 2; // the outgoing approach sees amber first
const SIGNAL_CLEAR = 3; // amber followed by all-red
const SIGNAL_CYCLE = 2 * (SIGNAL_GREEN + SIGNAL_CLEAR);
const SIGNAL_MATCH = 20; // a signal belongs to the junction whose lanes end within this of it
const WET_SIGNAL_BRAKING = 0.27; // lower comfortable deceleration when approaching a signal on wet pavement
const STOP_APPROACH_TIME = 0.9; // ease off before reaching the distance needed to brake at COMFORT
const STOP_RESPONSE = 5;
const LINE_BUFFER = 1; // leave this much between the front bumper and a signal or junction line
const STOP_WINDOW = 0.25; // bumper distance from its stopping point
const STOP_SPEED = 0.06;
const STOP_PAUSE = 0.8;
const STOP_LOOKBACK = 35;
const SIGN_BUFFER = 0.35;
const BRAKE_DECEL = 0.55;
const BRAKE_HOLD = 0.22;

const KINDS = [
  { kind: 'car', length: 4.6, width: 1.8, p: 0.55 },
  { kind: 'suv', length: 4.9, width: 1.95, p: 0.27 },
  { kind: 'pickup', length: 5.7, width: 2.0, p: 0.18 },
];
const TRUCK = { kind: 'truck', length: 8.5, width: 2.5 };
const COUPE = { kind: 'coupe', length: 4.48, width: 1.88 };
const RALLY = { kind: 'rally', length: 4.08, width: 1.80 };
const SPEC_OF = new Map([...KINDS, TRUCK, COUPE, RALLY].map((k) => [k.kind, k]));
const COLORS = [0xf2f2f0, 0xe8e8e6, 0x1c1c1e, 0x2b2b2e, 0x9a9da2, 0x6c7077, 0x8b1a1a, 0xa3161d, 0x1f3a6e, 0x2a5caa,
  0x2f4f3a, 0xc9b38a, 0x6b4a2b, 0x7a1f3d, 0x3d5a73];
const TRUCK_COLORS = [0xf4f4f2, 0xf4f4f2, 0xd9d9d6, 0x23395d, 0x8b1a1a];

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const approachKey = (segment, dir) => 2 * segment + Number(dir === 1);

/** A comfortable approach leaves room to settle from rolling to stationary at the line. */
function brakeToStop(speed, room, deceleration = COMFORT) {
  const margin = deceleration * STOP_APPROACH_TIME;
  const target = Math.sqrt(margin * margin + 2 * deceleration * room) - margin;
  return STOP_RESPONSE * (target - speed);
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
  for (const p of pts) if (!out.length || Math.hypot(p[0] - out.at(-1)[0], p[1] - out.at(-1)[1]) > 0.05) out.push([p[0], p[1]]);
  return out;
}

function cumulative(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return cum;
}

function firstStation(cum, station) {
  let low = 0, high = cum.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (cum[mid] < station) low = mid + 1;
    else high = mid;
  }
  return low;
}

function pointAt(pts, cum, s) {
  if (s <= 0) return [pts[0][0], pts[0][1]];
  const n = pts.length;
  if (s >= cum[n - 1]) return [pts[n - 1][0], pts[n - 1][1]];
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (cum[m] <= s) lo = m;
    else hi = m;
  }
  const u = (s - cum[lo]) / (cum[hi] - cum[lo] || 1);
  return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * u, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * u];
}

function unit(dx, dz) {
  const l = Math.hypot(dx, dz) || 1;
  return [dx / l, dz / l];
}

/** Direction of travel at the start of a polyline, averaged over the first few metres. */
function startDir(pts, d = 5) {
  const cum = cumulative(pts);
  const p = pointAt(pts, cum, Math.min(d, cum.at(-1)));
  return unit(p[0] - pts[0][0], p[1] - pts[0][1]);
}

/** Direction of travel at the end of a polyline. */
function endDir(pts, d = 5) {
  const cum = cumulative(pts);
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
    const la = Math.hypot(p[0] - a[0], p[1] - a[1]);
    const lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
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
  let line = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1];
    const [bx, bz] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
    for (let k = 1; k <= n; k++) line.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  for (let it = 0; it < 6; it++) {
    const next = [line[0]];
    for (let i = 1; i + 1 < line.length; i++) {
      next.push([0.25 * line[i - 1][0] + 0.5 * line[i][0] + 0.25 * line[i + 1][0],
        0.25 * line[i - 1][1] + 0.5 * line[i][1] + 0.25 * line[i + 1][1]]);
    }
    next.push(line.at(-1));
    line = next;
  }
  return dedupe(line.map(([x, z]) => [Math.round(x * 1000) / 1000, Math.round(z * 1000) / 1000]));
}

// ---------- lanes ----------

/** Lateral offsets of a road's lanes for each direction, leftmost first (positive = right of travel). */
function laneOffsets(road) {
  const lanes = Math.max(1, road.lanes | 0);
  if (road.oneway) {
    return [{ dir: 1, offsets: Array.from({ length: lanes }, (_, k) => (k - (lanes - 1) / 2) * LANE_W) }];
  }
  const per = Math.max(1, Math.floor(lanes / 2));
  const base = (lanes <= 1 ? SERVICE_OFFSET : LANE_W / 2) + (road.turnLane ? LANE_W / 2 : 0);
  const offsets = Array.from({ length: per }, (_, k) => base + k * LANE_W);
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
 *   entry:boolean, exit:boolean}>} lanes, each with its centre line offset to the right of travel and stopped short
 *   of junctions so turns have room. `segment` indexes `roads`; `index` counts lanes from the left (0) to the
 *   kerb (count - 1). `next` lists the lanes a car may continue into.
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
  const lengths = pts.map((p) => cumulative(p).at(-1));
  const groups = roads.map(laneOffsets);

  // Which road ends meet at each junction, and the direction each road leaves it.
  const inc = junctions.map(() => []);
  roads.forEach((r, ri) => {
    if (pts[ri].length < 2) return;
    if (r.a >= 0 && r.a < junctions.length) inc[r.a].push({ ri, end: 'a', away: startDir(pts[ri]) });
    if (r.b >= 0 && r.b < junctions.length) {
      const d = endDir(pts[ri]);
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
        lanes.push({
          id: lanes.length, roadId: r.id, segment: ri, name: r.name ?? '', kind: r.kind, dir: g.dir, index: k,
          count: g.offsets.length, pts: lp, length: cumulative(lp).at(-1), speed: r.speed, from, to, next: [], entry, exit,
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
      const ahead = others.filter((m) => Math.abs(turnAngle(endDir(l.pts), startDir(m.pts))) < U_TURN);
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
      const turn = turnAngle(endDir(l.pts), startDir(g[0].pts));
      if (Math.abs(turn) < STRAIGHT) l.next.push(g[Math.max(0, g.length - 1 - fromKerb)].id);
      else if (turn > 0 && l.index === l.count - 1) l.next.push(g.at(-1).id); // right turns from the kerb lane
      else if (turn < 0 && l.index === 0) l.next.push(g[0].id); // left turns from the inside lane
    }
    if (!l.next.length) for (const g of sides) l.next.push(g[Math.min(l.index, g.length - 1)].id);
  }
  return lanes;
}

// ---------- paths the cars drive ----------

/** A drivable polyline with arc lengths and a speed limit at every point. */
function makePath(pts, speed) {
  const dense = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1];
    const [bx, bz] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2));
    for (let k = 1; k <= n; k++) dense.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  const cum = cumulative(dense);
  const length = cum.at(-1);
  const vlim = new Float64Array(dense.length);
  const c = Math.min(4, length / 2);
  for (let i = 0; i < dense.length; i++) {
    let r = Infinity;
    if (c > 0.2) {
      const s1 = clamp(cum[i] - c, 0, Math.max(0, length - 2 * c));
      const a = pointAt(dense, cum, s1);
      const b = pointAt(dense, cum, s1 + c);
      const d = pointAt(dense, cum, s1 + 2 * c);
      const ab = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const bd = Math.hypot(d[0] - b[0], d[1] - b[1]);
      const ad = Math.hypot(d[0] - a[0], d[1] - a[1]);
      const area2 = Math.abs((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]));
      if (area2 > 1e-9) r = (ab * bd * ad) / (2 * area2);
    }
    vlim[i] = Math.min(speed, Math.sqrt(LAT_ACCEL * r));
  }
  return { pts: dense, cum, length, speed, vlim, cars: [], approach: [], holders: new Set() };
}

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
 */
export class Traffic {
  /**
   * @param {ReturnType<typeof buildLanes>} lanes
   * @param {{rng?: () => number, maxCars?: number, signals?: Array<{x:number, z:number, junction?:number,
   *   group?:string, approaches?:Array<{segment:number, dir:number, axis:0|1}>}>,
   *   stopSigns?: Array<{segment:number, dir:number, junction:number, x:number, z:number}>,
   *   roadHeight?: (x:number, z:number, roadId:number) => number}} [options] a seeded rng
   *   makes the traffic repeatable. `signals` are junction positions: the lanes entering each such junction take
   *   turns by approach axis, 20 s green each way with a 3 s clearance interval (a 46 s cycle on simulation time,
   *   offset by 7 s per signal). A reserved turn can finish through the clearance interval while other cars stop.
   */
  constructor(lanes, { rng = Math.random, maxCars = 30, signals = [], stopSigns = [], performanceCars = false, roadHeight = null, streetLife = false } = {}) {
    this.lanes = lanes;
    this.performanceCars = performanceCars;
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
    this._paths = lanes.map((l) => Object.assign(makePath(l.pts, l.speed), { lane: l.id, conn: null }));
    this._links = new Map();
    this._conns = [];
    this._buildConnectors();
    this._entries = lanes.filter((l) => l.entry);
    this._spawnGrid = null;
    this._obstacles = [];
    this._taken = [];
    this._clock = 0;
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
          const d = Math.hypot(c.x - sig.x, c.z - sig.z);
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
   * @param {Array<{x:number, z:number, y?:number, r:number, width?:number, heading?:number}>} list
   */
  setObstacles(list) {
    this._obstacles = (Array.isArray(list) ? list : [])
      .filter((o) => o && Number.isFinite(o.x) && Number.isFinite(o.z) && Number.isFinite(o.r) && o.r >= 0)
      .map((o) => {
        const obstacle = { x: o.x, y: o.y, z: o.z, r: o.r };
        if (Number.isFinite(o.heading) && Number.isFinite(o.width) && o.width > 0) {
          obstacle.halfWidth = o.width / 2;
          obstacle.fx = Math.sin(o.heading);
          obstacle.fz = -Math.cos(o.heading);
        }
        return obstacle;
      });
  }

  /**
   * Take a car out of the simulation (a player is taking it over). New traffic stays at least 150 m away
   * from the site for two minutes.
   * @param {number} id
   * @returns {{id:number, kind:string, x:number, z:number, heading:number, speed:number, colour:number, color:number,
   *   length:number, width:number, lane:number} | null} the car's last state, or null if there is no such car
   */
  takeCar(id) {
    const car = this.cars.find((c) => c.id === id);
    if (!car) return null;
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
    };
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
      c.id, c.kind, c.lane, c._s, c.speed, c.color, this._ref(c._route[0]), this._ref(c._back), c._factor,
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
      const spec = SPEC_OF.get(kind);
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
    for (const p of this._busy ?? []) { p.cars.length = 0; p.approach.length = 0; }
    this._busy = new Set();
    this.cars = built.map((b) => {
      const car = {
        id: b.id, x: 0, z: 0, heading: 0, speed: b.speed, kind: b.kind, color: b.color, length: b.spec.length,
        width: b.spec.width, lane: 0, via: null, _factor: b.factor, _route: b.route, _s: b.s, _back: b.back, _stuck: 0,
        _holds: new Set(),
      };
      if (b.route[0].lane < 0) { b.route[0].holders.add(car); car._holds.add(b.route[0]); }
      if (b.held && b.route[1] && b.route[1].lane < 0) { b.route[1].holders.add(car); car._holds.add(b.route[1]); }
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
      if (car.speed > 0.8 || Math.hypot(obstacle.x - car.x, obstacle.z - car.z) > 16) continue;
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

  /** Distance along a car's plan from its centre to the first point within reach of an obstacle, or null. */
  _obstacleAhead(car, look, obstacles = this._obstacles) {
    const near = obstacles.filter((o) => Math.hypot(o.x - car.x, o.z - car.z) < look + o.r + car.length + 10);
    if (!near.length) return null;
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
        const [ax, az] = d0 < 0 ? pointAt(p.pts, p.cum, car._s) : p.pts[i];
        const start = Math.max(0, d0);
        const [bx, bz] = p.pts[i + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        for (const o of near) {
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
          if (best == null || d < best) best = d;
        }
      }
      acc += p.length;
    }
    return best;
  }

  _buildConnectors() {
    const { lanes } = this;
    const rankAt = new Map();
    for (const l of lanes) if (l.to >= 0) rankAt.set(l.to, Math.max(rankAt.get(l.to) ?? 0, RANK[l.kind] ?? 1));
    const byJunction = new Map();
    for (const a of lanes) {
      for (const bid of a.next) {
        const b = lanes[bid];
        const p0 = a.pts.at(-1);
        const p3 = b.pts[0];
        const ta = endDir(a.pts, 0.01); // exact end tangents, so the turn joins the lanes without a kink
        const tb = startDir(b.pts, 0.01);
        const gap = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]);
        const turn = turnAngle(ta, tb);
        if (gap < 0.3 && Math.abs(turn) < 0.2) { this._links.set(a.id * 100000 + bid, null); continue; }
        const k = Math.abs(turn) > 2 ? Math.max(3, gap * 0.75) : gap * 0.4;
        const p1 = [p0[0] + ta[0] * k, p0[1] + ta[1] * k];
        const p2 = [p3[0] - tb[0] * k, p3[1] - tb[1] * k];
        const pts = bezier(p0, p1, p2, p3, Math.max(6, Math.ceil(gap * 1.2)));
        const path = makePath(pts, Math.min(a.speed, b.speed));
        const junction = a.to >= 0 ? a.to : -1 - a.segment;
        Object.assign(path, {
          lane: -1, fromLane: a.id, toLane: b.id, junction, siblings: [], conflicts: [],
          yielding: (RANK[a.kind] ?? 1) < (rankAt.get(a.to) ?? 0) || turn < -STRAIGHT,
          conn: { from: a.id, to: b.id, pts },
        });
        this._links.set(a.id * 100000 + bid, path);
        path.index = this._conns.length;
        this._conns.push(path);
        if (!byJunction.has(junction)) byJunction.set(junction, []);
        byJunction.get(junction).push(path);
      }
    }
    // Turns that cross, merge into the same lane, or pass close by each other may not be used at the same time.
    for (const group of byJunction.values()) {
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
          for (let p = 0; p < a.pts.length && !hit; p++) {
            for (let q = 0; q < b.pts.length; q++) {
              if (Math.hypot(a.pts[p][0] - b.pts[q][0], a.pts[p][1] - b.pts[q][1]) < 2.8) { hit = true; break; }
            }
          }
          if (hit) {
            a.conflicts.push(b);
            b.conflicts.push(a);
          }
        }
      }
    }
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
    const car = {
      id: this._id++, x: 0, z: 0, heading: 0, speed: 0, kind: spec.kind,
      color: palette[Math.floor(rng() * palette.length)], length: spec.length, width: spec.width, lane: lane.id, via: null,
      _factor: 0.85 + 0.25 * rng(), _route: [this._paths[lane.id]], _s: s, _back: null, _stuck: 0, _holds: new Set(),
    };
    car.speed = speed * car._factor;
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
      if (this.cars.some((c) => Math.hypot(c.x - p[0], c.z - p[1]) < 16)) continue;
      if (this._taken.some((t) => Math.hypot(t.x - p[0], t.z - p[1]) < TAKEN_CLEAR)) continue;
      return this._newCar(lane, s, Math.min(lane.speed, this._paths[lane.id].vlim[0]) * 0.85);
    }
    return null;
  }

  /** Bring a car in at the edge of the world. */
  _spawnEntry() {
    if (!this._entries.length) return this._spawnAlong();
    if (this._taken.length) {
      const lane = pick(this.rng, this._entries, (l) => (ARRIVALS[l.kind] ?? 0)
        * (this._taken.some((t) => Math.hypot(t.x - l.pts[0][0], t.z - l.pts[0][1]) < TAKEN_CLEAR) ? 0 : 1));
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
    return this._newCar(lane, 0, speed);
  }

  /** In a populated room, refill along radiating streets instead of waiting for a car to cross the entire atlas. */
  _refillNear(players) {
    const focus = [];
    const next = this._lastFocus ? new Map() : null;
    for (const p of players) {
      if (!Number.isFinite(p?.x) || !Number.isFinite(p?.z)) continue;
      const heading = Number.isFinite(p.heading) ? p.heading : null;
      const key = p.id ?? focus.length;
      const previous = this._lastFocus?.get(key);
      next?.set(key, { x: p.x, z: p.z });
      const arriving = !!next && (!previous || Math.hypot(p.x - previous.x, p.z - previous.z) > 120);
      focus.push({ x: p.x, z: p.z, arriving, close: 0,
        fx: heading === null ? 0 : Math.sin(heading), fz: heading === null ? 0 : -Math.cos(heading), count: 0 });
    }
    if (!focus.length) return false;
    this._lastFocus = next;

    let count = 0;
    for (const car of this.cars) {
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
    if (count >= this.maxCars) return true;
    const cells = this._spawnGrid ??= this._buildSpawnGrid();
    focus.sort((a, b) => a.count - b.count);
    // Populate a few nearby lanes as the district first loads. Later traffic
    // arrives from outside the camera cone using the same spacing checks.
    if (next) {
      let budget = Math.min(6, this.maxCars - count);
      for (const p of focus.slice(0, FOCUS_TRIES)) {
        if (!p.arriving || !budget) continue;
        for (let i = p.close; i < 4 && budget; i++) {
          if (!this._spawnNear(p, focus, cells, true)) break;
          budget--;
        }
      }
      if (this.cars.length >= this.maxCars) return true;
    }
    for (let i = 0; i < Math.min(focus.length, FOCUS_TRIES); i++) {
      if (this._spawnNear(focus[i], focus, cells)) break;
    }
    return true;
  }

  _buildSpawnGrid() {
    const cells = new Map();
    for (const lane of this.lanes) {
      if (!EDGE_KINDS.has(lane.kind) || (!lane.next.length && !lane.exit)) continue;
      const path = this._paths[lane.id];
      if (path.length < 36) continue;
      let station = Math.min(18, path.length * 0.31);
      const end = path.length - Math.min(27, path.length * 0.43);
      for (let i = firstStation(path.cum, station); i < path.cum.length && path.cum[i] <= end; i++) {
        if (path.cum[i] < station) continue;
        const [x, z] = path.pts[i];
        const [bx, bz] = path.pts[i + 1];
        const [fx, fz] = unit(bx - x, bz - z);
        const key = (Math.floor(x / SPAWN_CELL) + 32768) * 65536 + Math.floor(z / SPAWN_CELL) + 32768;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push({ lane, x, z, fx, fz, s: path.cum[i], speed: path.vlim[i] });
        station = path.cum[i] + SPAWN_SPACING;
      }
    }
    return cells;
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
            const visible = ahead > 0 && ahead * ahead > 0.45 * d;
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
  _along(car, d) {
    let s = car._s + d;
    const route = car._route;
    if (s < 0) {
      const back = car._back;
      if (back) return pointAt(back.pts, back.cum, Math.max(0, back.length + s));
      return pointAt(route[0].pts, route[0].cum, 0);
    }
    let k = 0;
    while (k < route.length - 1 && s > route[k].length) { s -= route[k].length; k++; }
    return pointAt(route[k].pts, route[k].cum, s);
  }

  _pose(car, dt = 0) {
    const p = car._route[0];
    const [x, z] = pointAt(p.pts, p.cum, car._s);
    car.x = x;
    car.z = z;
    const a = this._along(car, -HALF_CHORD);
    const b = this._along(car, HALF_CHORD);
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.3) car.heading = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
    car.via = p.conn ?? null;
    car.lane = p.lane >= 0 ? p.lane : p.toLane;
    if (car.lat || car.crashYaw || car._sideOffset || car._yawOffset) trafficRecoil(car, dt, LANE_W);
    if (this.roadHeight) car.y = this.roadHeight(car.x, car.z, this.lanes[car.lane]?.roadId);
  }

  _release(car) {
    for (const c of car._holds) c.holders.delete(car);
    car._holds.clear();
  }

  /** Claim a turn through a junction, if nothing in its way is using it and nobody it must yield to is coming. */
  _tryHold(car, conn) {
    if (conn.holders.has(car)) return true;
    for (const x of conn.conflicts) if (x.holders.size) return false;
    const atStopSign = this._stopAt[conn.fromLane] !== null;
    if (conn.yielding || atStopSign) {
      for (const x of conn.conflicts) {
        if (this._stopAt[x.fromLane] !== null || (!atStopSign && x.yielding)) continue;
        for (const o of x.approach) {
          if (o === car || o._redStop) continue; // held at a red light: not coming
          const dEnd = o._route[0].length - o._s;
          if (dEnd < 15 || dEnd / Math.max(o.speed, 1) < YIELD_TIME) return false;
        }
      }
    }
    const target = this._paths[conn.toLane];
    for (const o of target.cars) if (o._s < (o.length + car.length) / 2 + 4 && o.speed < 2) return false;
    conn.holders.add(car);
    car._holds.add(conn);
    return true;
  }

  /** The nearest car ahead along this car's plan: distance between centres, and that car. */
  _leader(car) {
    const route = car._route;
    let acc = -car._s;
    for (let k = 0; k < route.length && acc < 150; k++) {
      const p = route[k];
      let best = null;
      let bestD = Infinity;
      const consider = (o) => {
        if (o === car || (k === 0 && (o._s < car._s || (o._s === car._s && o.id < car.id)))) return;
        const d = acc + o._s;
        if (d < bestD) { bestD = d; best = o; }
      };
      for (const o of p.cars) consider(o);
      if (p.siblings) for (const sib of p.siblings) for (const o of sib.cars) consider(o);
      if (best) {
        const euclid = Math.hypot(best.x - car.x, best.z - car.z);
        return { d: Math.min(bestD, euclid), car: best };
      }
      acc += p.length;
    }
    return null;
  }

  _sub(h, wetness, players) {
    const cars = this.cars;
    for (const p of this._busy ?? []) { p.cars.length = 0; p.approach.length = 0; }
    const busy = new Set();
    for (const c of cars) {
      const p = c._route[0];
      p.cars.push(c);
      busy.add(p);
      const nxt = c._route[1];
      if (p.lane >= 0 && nxt && nxt.lane < 0) { nxt.approach.push(c); busy.add(nxt); }
    }
    this._busy = busy;

    const moves = [];
    for (const car of cars) {
      const route = car._route;
      const p0 = route[0];
      const v = car.speed;
      const f = car._factor * (1 - 0.13 * wetness);
      // Free-road target, slowed ahead of bends and slower roads.
      const v0 = Math.max(0.5, p0.speed * f);
      let vcap = Infinity;
      const horizon = (v * v) / (2 * BEND_DECEL) + 12;
      let acc = -car._s;
      for (let k = 0; k < route.length && acc < horizon; k++) {
        const p = route[k];
        for (let i = firstStation(p.cum, -2 - acc); i < p.pts.length; i++) {
          const d = acc + p.cum[i];
          if (d < -2) continue;
          if (d > horizon) break;
          const lim = Math.min(p.vlim[i] * (1 - 0.08 * wetness), p.speed * f);
          vcap = Math.min(vcap, Math.sqrt(lim * lim + 2 * BEND_DECEL * Math.max(0, d)));
        }
        acc += p.length;
      }
      const free = ACCEL * (1 - (v / v0) ** 4);
      let a = free;
      if (v > vcap) a = Math.min(a, -Math.min(MAX_DECEL, 2 * (v - vcap) + 0.5));
      else a = Math.min(a, 2 * (vcap - v));
      const lead = this._leader(car);
      let maxDs = Infinity;
      let heldBrake = false;
      if (lead) {
        const gap = lead.d - (car.length + lead.car.length) / 2;
        const closingSpeed = v - lead.car.speed;
        const want = STANDSTILL + Math.max(0, v * (HEADWAY + 0.33 * wetness)
          + (v * closingSpeed) / (2 * Math.sqrt(ACCEL * COMFORT)));
        a = Math.min(a, free - ACCEL * (want / Math.max(gap, 0.1)) ** 2);
        maxDs = lead.d - Math.max(MIN_CENTRES, (car.length + lead.car.length) / 2 + 1.2);
        heldBrake = v < 0.4 && lead.car.speed < 0.4 && gap < STANDSTILL + 0.5;
      }
      function stopAt(room, deceleration = COMFORT) {
        const space = Math.max(0, room);
        const atRest = space <= STOP_WINDOW && v <= STOP_SPEED;
        a = Math.min(a, brakeToStop(v, space, deceleration));
        maxDs = Math.min(maxDs, atRest ? 0 : space);
        heldBrake ||= space < 0.5 && v < 0.4;
      }
      const next = route[1];
      const frontBumper = car.length / 2;
      const toJunction = p0.length - car._s;
      const laneRoom = toJunction - frontBumper - LINE_BUFFER;
      let wait = false;
      const sig = p0.lane >= 0 && route.length > 1 ? this._signalOf[p0.lane] : null;
      let redStop = false;
      const signalSeconds = sig ? this._signalSeconds(sig) : 0;
      if (signalSeconds >= SIGNAL_GREEN) {
        const deceleration = COMFORT * (1 - WET_SIGNAL_BRAKING * wetness);
        const stoppingDistance = v * STOP_APPROACH_TIME + (v * v) / (2 * deceleration);
        // A turn claimed on green can clear if braking would be uncomfortable and it can
        // reach the junction before the opposing green. The existing claim survives snapshots.
        const reserved = next.lane < 0 && next.holders.has(car);
        const entering = toJunction <= frontBumper;
        const canClear = v >= 2 && laneRoom < stoppingDistance
          && signalSeconds + toJunction / v < SIGNAL_GREEN + SIGNAL_CLEAR;
        if (!reserved || (!entering && !canClear)) {
          redStop = true;
          wait = true;
          stopAt(laneRoom, deceleration);
          if (reserved) { next.holders.delete(car); car._holds.delete(next); }
        }
      }
      car._redStop = redStop;
      // Obstacles: brake as for a stopped car just short of where the path first comes within reach.
      if (this._obstacles.length) {
        const block = this._obstacleAhead(car, (v * v) / (2 * COMFORT) + v * STOP_APPROACH_TIME + OBSTACLE_LOOK);
        if (block != null) {
          wait = true;
          stopAt(block - frontBumper - OBSTACLE_BUFFER);
        }
      }
      // A roadside stop applies before claiming a turn. The bumper stops beside the sign.
      const stop = next && p0.lane >= 0 ? this._stopAt[p0.lane] : null;
      let stopSign = false;
      if (stop !== null && !next.holders.has(car)) {
        const room = stop - frontBumper - SIGN_BUFFER - car._s;
        // A car restored between the sign and the turn has already pulled away from the stop.
        if (car._stopPath !== p0) { car._stopPath = p0; car._stopWait = room < -STOP_WINDOW ? STOP_PAUSE : 0; }
        if (car._stopWait < STOP_PAUSE) {
          car._stopWait = room <= STOP_WINDOW && v <= STOP_SPEED ? car._stopWait + h : 0;
        }
        const front = !p0.cars.some(o => o !== car && o._s > car._s);
        const clear = !wait && car._stopWait >= STOP_PAUSE && front && (next.lane >= 0 || this._tryHold(car, next));
        if (!clear) {
          stopSign = true;
          wait = true;
          stopAt(room < -STOP_WINDOW ? laneRoom : room);
        }
      }
      if (lead && lead.car._wait && lead.d < 60) wait = true;
      car._wait = wait;
      // Junctions: claim the turn ahead in good time, or stop at the end of the lane.
      if (!redStop && !stopSign && p0.lane >= 0 && next && next.lane < 0 && !next.holders.has(car)) {
        const dEnd = p0.length - car._s;
        const front = !p0.cars.some((o) => o !== car && o._s > car._s);
        const claim = front && dEnd < (v * v) / (2 * COMFORT) + CLAIM_MARGIN && this._tryHold(car, next);
        if (!claim) stopAt(laneRoom);
      }
      // Feed in throttle gently when a queue starts moving again.
      a = clamp(a, -MAX_DECEL, 0.45 + v);
      let nv = Math.max(0, v + a * h);
      let ds = 0.5 * (v + nv) * h;
      if (ds > maxDs) {
        ds = Math.max(0, maxDs);
        nv = Math.min(nv, ds / h);
      }
      if (heldBrake || (v - nv) / h >= BRAKE_DECEL) car._brakeUntil = this._clock + BRAKE_HOLD;
      car.braking = car._brakeUntil > this._clock;
      moves.push([car, ds, nv]);
    }

    const gone = new Set();
    for (const [car, ds, nv] of moves) {
      car.speed = nv;
      car._s += ds;
      car._stuck = nv < 0.2 && !car._wait ? car._stuck + h : 0;
      while (car._s > car._route[0].length) {
        if (car._route.length === 1) { gone.add(car); break; }
        car._s -= car._route[0].length;
        const left = car._route.shift();
        car._back = left;
        if (left === car._stopPath) { car._stopPath = null; car._stopWait = 0; }
        if (left.lane < 0) { left.holders.delete(car); car._holds.delete(left); }
        const now = car._route[0];
        if (now.lane < 0 && !now.holders.has(car)) { now.holders.add(car); car._holds.add(now); }
        this._extend(car);
      }
      if (car._stuck > STUCK_LIMIT && !gone.has(car)) {
        gone.add(car);
        this.removedStuck++;
      }
      if (!gone.has(car)) this._pose(car, h);
    }
    if (gone.size) {
      for (const car of gone) this._release(car);
      this.cars = cars.filter((c) => !gone.has(c));
    }

    this._clock += h;
    if (this._taken.length && this._taken[0].until < this._clock) this._taken = this._taken.filter((t) => t.until >= this._clock);
    this._spawnClock += h;
    const manageLocal = this.maxCars > 0 && Array.isArray(players) && players.length > 0;
    if ((manageLocal || this.cars.length < this.maxCars) && this._spawnClock >= SPAWN_EVERY) {
      this._spawnClock = 0;
      if ((!manageLocal || !this._refillNear(players)) && this.cars.length < this.maxCars) this._spawnEntry();
    }
  }

  /**
   * Advance the traffic. Steps longer than 1 s are clamped; the rest is split into steps of at most 0.05 s.
   * @param {number} dt seconds
   * @param {number} [wetness] road wetness from 0 to 1
   * @param {Array<{x:number, z:number, heading?: number}>} [players] host-side focus positions for local spawning
   */
  step(dt, wetness = 0, players) {
    const total = clamp(Number.isFinite(dt) ? dt : 0, 0, MAX_DT);
    const wet = clamp(Number.isFinite(wetness) ? wetness : 0, 0, 1);
    const n = Math.ceil(total / SUB_DT - 1e-9);
    for (let i = 0; i < n; i++) this._sub(total / n, wet, players);
    this.time += total;
  }
}
