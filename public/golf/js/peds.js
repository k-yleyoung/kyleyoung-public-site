// Pedestrians: walkways built from course.json, and invented adults who walk them. Pure: no DOM, no three.js.
//
// Coordinates are metres, X east, Z south. A heading h points along [sin h, 0, -cos h]: 0 is north, +pi/2 east.
// People keep to the right. Nothing here describes a person beyond four small palette indices.

import { hasCafe, squareObstacle } from './webster-square.js';
import { SURFACE } from './config.js';
import { pointInPolygon } from './world.js';
import { canRobPedestrian } from './street-encounters.js';
import { surveyedSidewalk } from './sidewalk-survey.js';
import { NORTH_WASHINGTON, washingtonCrosswalks } from './washington-crossings.js';
import { commercialWalks, nearbyStations, SidewalkObstacles, SidewalkFlow } from './sidewalk-life.js';
import { HAIRCUTS, HAIR_COLOURS } from './appearance.js';
import { streetRhythm, densityAt, lingerFactor, paceFactor, inDowntown } from './street-rhythm.js';

/** Sidewalk centre lines lie this far beyond the edge of the carriageway. */
const SIDEWALK_OFFSET = 1.6;
/** Road kinds that get a sidewalk on each side. */
const SIDEWALK_KINDS = new Set(['residential', 'tertiary', 'unclassified']);
/** Road kinds whose carriageway does not cut a sidewalk (driveways, parking aisles, tracks). */
const NO_CUT_KINDS = new Set(['service', 'track', 'path', 'footway', 'cycleway', 'pedestrian']);
/** Course feature polylines that are walkways as they are (never features.path: golf cart paths are for golfers). */
const FOOT_FEATURES = ['footpath', 'footway', 'pedestrian', 'parkPath'];
/** Safe-zone kinds pedestrians never walk or spawn in. */
const EXCLUDED_ZONES = new Set(['school', 'playground', 'childcare']);
/** A sidewalk stops this far outside the edge of a street it would otherwise run across. */
const ROAD_CLEAR = 0.6;
/** Walkways keep this far (each side of the centre line) from buildings, water and the world edge. */
const SIDE_CLEAR = 1.2;
/** Walkways keep this far from golf cart paths. */
const CART_CLEAR = 1.2;
const SAMPLE = 0.5;
const MIN_PIECE = 3;

// ---------- polyline helpers ----------

function dedupe(pts) {
  const out = [];
  for (const p of pts) {
    if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
    if (!out.length || Math.hypot(p[0] - out.at(-1)[0], p[1] - out.at(-1)[1]) > 0.05) out.push([p[0], p[1]]);
  }
  return out;
}

function polyLength(pts) {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return l;
}

function unit(dx, dz) {
  const l = Math.hypot(dx, dz) || 1;
  return [dx / l, dz / l];
}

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

function segDist(x, z, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}

/** Segments bucketed on a square grid, for "what is near here" lookups. */
class SegGrid {
  constructor(cell) {
    this.cell = cell;
    this.map = new Map();
  }

  _key(i, j) {
    return (i + 32768) * 65536 + (j + 32768);
  }

  add(ax, az, bx, bz, data) {
    const c = this.cell;
    const rec = { ax, az, bx, bz, data };
    for (let i = Math.floor(Math.min(ax, bx) / c); i <= Math.floor(Math.max(ax, bx) / c); i++) {
      for (let j = Math.floor(Math.min(az, bz) / c); j <= Math.floor(Math.max(az, bz) / c); j++) {
        const k = this._key(i, j);
        let list = this.map.get(k);
        if (!list) this.map.set(k, (list = []));
        list.push(rec);
      }
    }
  }

  /** Records of segments that may lie within r of a point (each at most once per cell; callers dedupe if needed). */
  near(x, z, r, out) {
    out.length = 0;
    const c = this.cell;
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) {
      for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) {
        const list = this.map.get(this._key(i, j));
        if (list) for (const rec of list) out.push(rec);
      }
    }
    return out;
  }
}

// ---------- walkways ----------

// A mapped footpath sometimes crosses asphalt while its raster cell is
// marked PATH. Keep the source segment index for spawn and pause decisions.
const pavementRoads = new WeakMap();

/**
 * Build the walkways pedestrians use.
 *
 * Footpaths (course.features.footpath and any park paths) are used as they are. Residential, tertiary and
 * unclassified roads use a surveyed pavement when present, otherwise a sidewalk 1.6 m beyond each edge of the
 * carriageway. Adjacent streets cut the walkway. Primary roads, service roads and parking aisles get none, and golf cart paths (features.path) are never
 * walkways. Every part that lies on a building or water cell (with 1.2 m to spare each side), outside the world,
 * within 1.2 m of a cart path, or inside a zone of kind school, playground or childcare is dropped and the walkway is
 * split there; pieces shorter than 3 m are dropped. Where a street meets a junction, a crossing joins the ends of its
 * two sidewalks.
 *
 * @param {object} course parsed course.json (roads, junctions, features, zones)
 * @param {import('./world.js').World} [world] for the surface checks; without it only the geometric rules apply
 * @param {{stats?: object}} [options] `stats` is filled with {sources, pieces, split, dropped, droppedLength,
 *   crossings, length}: split counts the extra pieces made by cuts, dropped the sources removed entirely
 * @returns {Array<{pts: Array<[number, number]>, length: number, kind: 'footpath'|'sidewalk'|'crossing'}>}
 */
export function buildWalkways(course, world, { stats = {} } = {}) {
  const roads = Array.isArray(course?.roads) ? course.roads : [];
  const features = course?.features ?? {};
  const marked = washingtonCrosswalks(course);
  const zones = (Array.isArray(course?.zones) ? course.zones : [])
    .filter((z) => z && EXCLUDED_ZONES.has(z.kind) && Array.isArray(z.poly) && z.poly.length >= 3)
    .map((z) => {
      const xs = z.poly.map((p) => p[0]);
      const zs = z.poly.map((p) => p[1]);
      return { poly: z.poly, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
    });

  const roadGrid = new SegGrid(16);
  roads.forEach((r, ri) => {
    if (!r || NO_CUT_KINDS.has(r.kind) || !Array.isArray(r.pts)) return;
    const pts = dedupe(r.pts);
    const half = (Number.isFinite(r.width) ? r.width : 6) / 2;
    for (let i = 0; i + 1 < pts.length; i++) roadGrid.add(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], { ri, half });
  });
  const cartGrid = new SegGrid(16);
  for (const line of Array.isArray(features.path) ? features.path : []) {
    const pts = dedupe(line ?? []);
    for (let i = 0; i + 1 < pts.length; i++) cartGrid.add(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], null);
  }
  const scratch = [];

  const blockedCell = (x, z) => {
    if (!world) return false;
    if (!world.inBounds(x, z)) return true;
    const s = world.surfaceAt(x, z);
    return s === SURFACE.BUILDING || s === SURFACE.WATER || s === SURFACE.OB;
  };
  /** Whether a walkway sample is usable; `nx, nz` is the walkway's right normal there, `ri` its own road or -1. */
  const usable = (x, z, nx, nz, ri) => {
    if (blockedCell(x, z) || blockedCell(x + nx * SIDE_CLEAR, z + nz * SIDE_CLEAR)
      || blockedCell(x - nx * SIDE_CLEAR, z - nz * SIDE_CLEAR)
      || blockedCell(x + nx * SIDE_CLEAR * 0.5, z + nz * SIDE_CLEAR * 0.5)
      || blockedCell(x - nx * SIDE_CLEAR * 0.5, z - nz * SIDE_CLEAR * 0.5)
      // along the walkway too, so its ends keep clear of a wall across them
      || blockedCell(x + nz * SIDE_CLEAR, z - nx * SIDE_CLEAR) || blockedCell(x - nz * SIDE_CLEAR, z + nx * SIDE_CLEAR)) return false;
    for (const zone of zones) {
      if (x >= zone.x0 && x <= zone.x1 && z >= zone.z0 && z <= zone.z1 && pointInPolygon(x, z, zone.poly)) return false;
    }
    for (const rec of cartGrid.near(x, z, CART_CLEAR, scratch)) {
      if (segDist(x, z, rec.ax, rec.az, rec.bx, rec.bz) < CART_CLEAR) return false;
    }
    if (ri >= 0) {
      for (const rec of roadGrid.near(x, z, 12, scratch)) {
        if (rec.data.ri === ri) continue;
        if (segDist(x, z, rec.ax, rec.az, rec.bx, rec.bz) < rec.data.half + ROAD_CLEAR) return false;
      }
    }
    return true;
  };

  Object.assign(stats, { sources: 0, pieces: 0, split: 0, dropped: 0, droppedLength: 0, crossings: 0, length: 0 });

  /** Cut a polyline into the pieces the rules allow. */
  const cut = (pts, ri, footpath = false) => {
    const pieces = [];
    let run = null;
    let last = null;
    const close = () => {
      if (!run) return;
      if (last && (run.at(-1)[0] !== last[0] || run.at(-1)[1] !== last[1])) run.push(last);
      pieces.push(run);
      run = null;
    };
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const [dx, dz] = unit(bx - ax, bz - az);
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / SAMPLE));
      for (let k = i === 0 ? 0 : 1; k <= n; k++) {
        const p = k === 0 ? pts[i] : k === n ? pts[i + 1] : [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n];
        // The source sidewalk centerlines can include the carriageway. Give that part
        // to the surveyed crossing so arrivals use the same kerb check in either direction.
        const roadCrossing = footpath && marked.some(({ west, east, z }) =>
          p[0] >= west - 0.4 && p[0] <= east + 0.4 && Math.abs(p[1] - z) < 2.6);
        if (!roadCrossing && usable(p[0], p[1], -dz, dx, ri)) {
          if (!run) run = [p];
          else if (k === n) run.push(p); // keep the original corners
          last = p;
        } else {
          close();
          last = null;
        }
      }
    }
    close();
    return pieces.map((q) => dedupe(q)).filter((q) => q.length >= 2);
  };

  const out = [];
  const add = (pts, kind, ri) => {
    stats.sources++;
    const total = polyLength(pts);
    const pieces = cut(pts, ri, kind === 'footpath').filter((q) => polyLength(q) >= MIN_PIECE);
    let kept = 0;
    const made = [];
    for (const q of pieces) {
      const w = { pts: q, length: polyLength(q), kind };
      kept += w.length;
      out.push(w);
      made.push(w);
    }
    stats.droppedLength += Math.max(0, total - kept);
    if (!pieces.length) stats.dropped++;
    else stats.split += pieces.length - 1;
    return made;
  };

  for (const name of FOOT_FEATURES) {
    for (const line of Array.isArray(features[name]) ? features[name] : []) {
      const pts = dedupe(line ?? []);
      if (pts.length >= 2) add(pts, 'footpath', -1);
    }
  }

  const sides = new Map(); // road index -> [left pieces, right pieces]
  roads.forEach((r, ri) => {
    if (!r || !SIDEWALK_KINDS.has(r.kind) || !Array.isArray(r.pts)) return;
    const pts = dedupe(r.pts);
    if (pts.length < 2) return;
    const off = (Number.isFinite(r.width) ? r.width : 6) / 2 + SIDEWALK_OFFSET;
    const left = surveyedSidewalk(r, 'left');
    const right = surveyedSidewalk(r, 'right');
    if (left || right) {
      const leftPath = left?.pts ?? (r.sidewalk === 'both' ? offsetLine(pts, -off) : null);
      const rightPath = right?.pts ?? (r.sidewalk === 'both' ? offsetLine(pts, off) : null);
      sides.set(ri, [leftPath ? add(leftPath, 'sidewalk', ri) : [], rightPath ? add(rightPath, 'sidewalk', ri) : []]);
    } else {
      sides.set(ri, [add(offsetLine(pts, -off), 'sidewalk', ri), add(offsetLine(pts, off), 'sidewalk', ri)]);
    }
  });

  // Crossings at junctions: from the end of the left sidewalk nearest the junction to the end of the right one.
  const junctions = Array.isArray(course?.junctions) ? course.junctions : [];
  for (const [ri, [left, right]] of sides) {
    const r = roads[ri];
    const width = Number.isFinite(r.width) ? r.width : 6;
    for (const j of [r.a, r.b]) {
      if (!Number.isInteger(j) || j < 0 || j >= junctions.length || !Array.isArray(junctions[j])) continue;
      const [jx, jz] = junctions[j];
      const nearestEnd = (pieces) => {
        let best = null;
        let bestD = 20;
        for (const w of pieces) {
          for (const p of [w.pts[0], w.pts.at(-1)]) {
            const d = Math.hypot(p[0] - jx, p[1] - jz);
            if (d < bestD) { bestD = d; best = p; }
          }
        }
        return best;
      };
      const a = nearestEnd(left);
      const b = nearestEnd(right);
      if (!a || !b) continue;
      const gap = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (gap < width || gap > width + 2 * SIDEWALK_OFFSET + 3) continue;
      const pts = [[a[0], a[1]], [b[0], b[1]]];
      const pieces = cut(pts, -1);
      if (pieces.length !== 1 || Math.abs(polyLength(pieces[0]) - gap) > 0.01) continue;
      out.push({ pts, length: gap, kind: 'crossing' });
      stats.crossings++;
    }
  }
  for (const crossing of marked) {
    const pieces = cut(crossing.path, -1);
    const length = polyLength(crossing.path);
    if (pieces.length !== 1 || Math.abs(polyLength(pieces[0]) - length) > 0.01) continue;
    out.push({ pts: crossing.path, length, kind: 'crossing', marking: crossing });
    stats.crossings++;
  }
  // Append instead of inserting before existing walks. Older host snapshots
  // still address the same path indices across a transition.
  for (const line of commercialWalks(course)) {
    for (const path of add(line, 'footpath', -1)) path.shop = true;
  }
  stats.pieces = out.length - stats.crossings;
  pavementRoads.set(out, roadGrid);
  stats.length = out.reduce((s, w) => s + w.length, 0);
  return out;
}

// ---------- pedestrians ----------

/** Pedestrian states, in the order used by snapshot entries. */
export const PED_STATES = Object.freeze(['walk', 'stand', 'flee', 'down', 'gone']);
const WALK = 'walk';
const STAND = 'stand';
const FLEE = 'flee';
const DOWN = 'down';
const GONE = 'gone';
const STATE_INDEX = { walk: 0, stand: 1, flee: 2, down: 3, gone: 4 };

/** Palette sizes for a pedestrian's look: [skin, top, bottom, hair]. Each look entry is an index below its size. */
export const LOOK_SIZES = Object.freeze([6, 10, 8, 7]);

const LINK_RANGE = 6; // a walkway end links to any walkway end this close
const LOOK = 1.2; // walkers steer toward the point this far ahead along the walkway
const KEEP_RIGHT = 0.4;
const MAX_LAT = 1.0; // never further than this from the walkway centre line while on it
const LAT_RATE = 0.6; // m/s of drift sideways while walking
const STEP_BACK_RATE = 1.85;
const STEP_BACK_REACH = 1.65;
const AVOID_RANGE = 1.5;
const AVOID_SHIFT = 0.45;
const WALK_TURN = 4; // rad/s
const FLEE_TURN = 7;
const FLEE_SPEED = 4.5;
const FLEE_MIN_TIME = 6;
const FLEE_CLEAR = 40;
const VEHICLE_RANGE = 36;
const VEHICLE_SPEED = 1.25;
const VEHICLE_WARNING_TIME = 1.85;
const HORN_REACH = 12;
const KERB_WAIT = 1.5;
const CROSS_LOOK = 25; // look this far up the road before stepping onto a crossing
const MARKED_YIELD_WAIT = 1.5;
const CROSS_GIVE_UP = 20;
const HURRY = 1.6;
const SPAWN_MIN = 60;
const SPAWN_MAX = 160;
const DESPAWN = 220;
const SPAWN_SPACING = 4;
const VIEW_HALF_ANGLE = (25 * Math.PI) / 180;
const VIEW_PATIENCE = 3; // s without a spawn before one in plain view is allowed
const SPAWN_TRIES = 6;
const SPAWN_STEP = 0.18;
const SPAWN_BACKOFF = 0.45;
const SLIDE_DECEL = 6;
const HARD_DOWN = 30;
const GET_UP = 1.2;
const SUB_DT = 0.1;
const MAX_DT = 1;
const GRID = 20;
const EMPTY = Object.freeze([]);

const WHY_NONE = 0;
const WHY_PAUSE = 1;
const WHY_KERB = 2;
const WHY_CROSS = 3;
const WHY_GETUP = 4;
const WHY_STAGGER = 5; // existing three-bit stand reason, including on the wire
const WHY_CHAT = 6;
const WHY_BROWSE = 7;
export const STAGGER_SECONDS = 0.57;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const round = (v, k) => Math.round(v * k) / k;

const halfLength = (v) => finite(v.r) ? clamp(v.r, 0.3, 8) : 1;
const halfWidth = (v) => finite(v.width) ? clamp(v.width * 0.5, 0.25, 4) : clamp(halfLength(v), 0.65, 1.15);

/** Does the crossing run through the vehicle’s footprint, including a pedestrian’s clearance? */
function coversCrossing(w, v, fx, fz) {
  const last = w.n - 1;
  const ax = w.xs[0] - v.x, az = w.zs[0] - v.z;
  const bx = w.xs[last] - v.x, bz = w.zs[last] - v.z;
  const start = ax * fx + az * fz, end = bx * fx + bz * fz;
  const length = halfLength(v) + 0.35;
  if (Math.min(start, end) > length || Math.max(start, end) < -length) return false;
  const frontSpan = end - start;
  const a = Math.abs(frontSpan) < 1e-9 ? 0 : clamp((-length - start) / frontSpan, 0, 1);
  const b = Math.abs(frontSpan) < 1e-9 ? 1 : clamp((length - start) / frontSpan, 0, 1);
  const side = ax * -fz + az * fx;
  const sideSpan = (bx - ax) * -fz + (bz - az) * fx;
  const first = side + a * sideSpan, second = side + b * sideSpan;
  const width = halfWidth(v) + 0.35;
  return Math.min(first, second) <= width && Math.max(first, second) >= -width;
}

function onMarkedCrossing(mark, vehicle) {
  if (!vehicle || !finite(vehicle.x) || !finite(vehicle.z) || !finite(vehicle.heading)) return false;
  const length = halfLength(vehicle), width = halfWidth(vehicle);
  const dx = Math.abs(Math.sin(vehicle.heading)), dz = Math.abs(Math.cos(vehicle.heading));
  const side = length * dx + width * dz + 0.2;
  const along = length * dz + width * dx + mark.halfWidth + 0.2;
  return vehicle.x >= mark.west - side && vehicle.x <= mark.east + side && Math.abs(vehicle.z - mark.z) <= along;
}

/** Use the same footprint and elevation for local vehicles, traffic, and remote players. */
export function pedestrianMover(vehicle, size = vehicle) {
  return { x: vehicle.x, y: vehicle.y, z: vehicle.z, heading: vehicle.heading, speed: vehicle.speed ?? 0,
    width: size.width, r: size.length / 2, airborne: vehicle.kind === 'heli' && !vehicle.landed,
    yielding: Number.isInteger(vehicle.lane) && vehicle.braking === true };
}

/** The visible response uses the existing pedestrian state and reason from the snapshot. */
// Preserve the four compact palette fields across different client versions.
// A stable silhouette follows the same person across a host transfer.
export function pedestrianLook(ped) {
  if (!ped.look || !Number.isInteger(ped.id)) return ped.look;
  const cut = (ped.id * 3 + ped.look[1]) % HAIRCUTS.length;
  const hair = cut * HAIR_COLOURS.length + ped.look[3] % HAIR_COLOURS.length;
  if (!ped._display || ped._display[3] !== hair) ped._display = [...ped.look.slice(0, 3), hair];
  return ped._display;
}

export function pedestrianAnimation(ped) {
  const anim = pedestrianPose(ped);
  return ped._errand && (ped.state === WALK || ped.state === STAND) && anim !== 'stagger' ? 'carry-' + anim : anim;
}

function pedestrianPose(ped) {
  if (ped.state === STAND && ped._why === WHY_CHAT) return 'chat';
  if (ped.state === STAND && ped._why === WHY_BROWSE) return 'browse';
  if (ped.state === STAND && ped._why === WHY_STAGGER) return 'stagger';
  if (ped.state === STAND && ped._why === WHY_KERB) return ped.speed > 0.15 ? 'sidestep' : 'watch-traffic';
  if (ped.state === STAND && ped._why === WHY_CROSS) return 'watch-traffic';
  if (ped.state === WALK && (ped._hurry > 0 || ped._pace > 2)) return 'run';
  if (ped.state === WALK || ped.state === FLEE || ped.state === DOWN) return ped.state;
  return 'idle';
}

function sameLevel(vehicle, x, y, z) {
  if (vehicle.airborne) return false;
  if (!finite(vehicle.y) || !finite(y)) return true;
  // Allow for sloping streets, but keep the two decks of an overpass independent.
  return Math.abs(vehicle.y - y) < 1.55 + 0.09 * Math.hypot(vehicle.x - x, vehicle.z - z);
}

/** Seconds until a moving bumper reaches the person; infinity when their paths do not meet. */
function vehicleArrival(ped, vehicle, horn = false) {
  if (!finite(vehicle?.x) || !finite(vehicle.z) || !finite(vehicle.heading)) return Infinity;
  const rx = ped.x - vehicle.x, rz = ped.z - vehicle.z;
  const length = halfLength(vehicle);
  const reach = (horn ? HORN_REACH : VEHICLE_RANGE) + length;
  if (Math.abs(rx) > reach || Math.abs(rz) > reach || !sameLevel(vehicle, ped.x, ped.y, ped.z)) return Infinity;
  const speed = finite(vehicle.speed) ? vehicle.speed : 0;
  if (!horn && Math.abs(speed) < VEHICLE_SPEED) return Infinity;
  const dir = !horn && speed < 0 ? -1 : 1;
  const fx = Math.sin(vehicle.heading) * dir, fz = -Math.cos(vehicle.heading) * dir;
  const along = rx * fx + rz * fz;
  if (along < (horn ? 0 : -length - 0.25) || along > reach) return Infinity;
  const lateral = Math.abs(rx * -fz + rz * fx);
  const clearance = horn ? 2.6 : 0.68 + Math.min(0.25, Math.abs(speed) * 0.012);
  if (lateral >= halfWidth(vehicle) + clearance) return Infinity;
  return Math.max(0, along - length - 0.25) / Math.max(1, Math.abs(speed));
}

/**
 * Invented adults walking the walkways: they keep right, pause, step back from the kerb for vehicles coming at them,
 * run from threats, fall when hit and get up again. Pure and deterministic for a given `rng` and inputs.
 *
 * Each person in `peds` is `{id, x, y, z, heading, speed, state, look, downFor}`: `state` is one of PED_STATES,
 * `look` four palette indices [skin, top, bottom, hair] (see LOOK_SIZES), `downFor` the seconds left on the ground.
 * Fields starting with `_` are internal.
 */
export class Peds {
  /**
   * @param {ReturnType<typeof buildWalkways>} walkways
   * @param {import('./world.js').World} world
   * @param {{rng: () => number, max?: number, streetLife?: boolean}} options rng returns numbers in [0, 1) and is the only source of
   *   randomness (required: share a seeded one to make the crowd repeatable)
   */
  constructor(walkways, world, { rng, max = 30, streetLife = false } = {}) {
    if (typeof rng !== 'function') throw new TypeError('Peds needs an rng function');
    this.world = world;
    this.rng = rng;
    this.max = Math.max(0, max | 0);
    /** @type {Array<object>} the people, in spawn order */
    this.peds = [];
    this.time = 0;
    this._id = 1;
    this._starve = 0;
    this._spawnWait = 0;
    this._pt = { x: 0, z: 0, nx: 0, nz: 0, tx: 0, tz: 0 };
    this._ctx = { players: EMPTY, threats: EMPTY, vehicles: EMPTY };
    this._ww = [];
    this._grid = new Map();
    this._marked = [];
    this._roadGrid = streetLife && pavementRoads.get(walkways);
    this._nearRoad = [];
    this._square = !!world?.course?.buildings?.some(hasCafe);
    this._parking = streetLife ? new SidewalkObstacles() : null;
    this._flow = streetLife ? new SidewalkFlow() : null;
    this._anchors = new Map();
    this._localWait = 0;
    /** Daily rhythm from ctx.weather; neutral until weather is given. */
    this.rhythm = streetRhythm(null);
    this._pace = 1;
    this._prepare(Array.isArray(walkways) ? walkways : []);
  }

  // ---------- walkway graph ----------

  _prepare(walkways) {
    for (const src of walkways) {
      const pts = dedupe(src?.pts ?? []);
      if (pts.length < 2) continue;
      const n = pts.length;
      const xs = new Float64Array(n);
      const zs = new Float64Array(n);
      const cum = new Float64Array(n);
      const nx = new Float64Array(n - 1);
      const nz = new Float64Array(n - 1);
      for (let i = 0; i < n; i++) {
        xs[i] = pts[i][0];
        zs[i] = pts[i][1];
        if (i) cum[i] = cum[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]);
      }
      for (let i = 0; i + 1 < n; i++) {
        const l = cum[i + 1] - cum[i] || 1;
        nx[i] = -(zs[i + 1] - zs[i]) / l;
        nz[i] = (xs[i + 1] - xs[i]) / l;
      }
      const len = cum[n - 1];
      if (len < 0.5) continue;
      const w = { xs, zs, cum, nx, nz, len, n, crossing: src.kind === 'crossing', marking: src.marking,
        links: [[], []], mx: 0, mz: 0 };
      w.mx = (xs[0] + xs[n - 1]) / 2;
      w.mz = (zs[0] + zs[n - 1]) / 2;
      // Washington's storefronts, and the new Locust/Webster footpaths downtown.
      w.shop = !!src.shop || (!w.crossing && ((w.mx > 125 && w.mx < 140 && w.mz > 1556 && w.mz < 1870) ||
        (src.kind === 'footpath' && inDowntown(w.mx, w.mz))));
      const wi = this._ww.length;
      this._ww.push(w);
      if (w.marking) {
        const { west, east, z } = w.marking;
        const count = Math.ceil((east - west) / 1.8);
        const obstacles = Array.from({ length: count }, (_, i) => {
          const x = west + (east - west) * (i + 0.5) / count;
          const y = this.world?.roadHeightAt?.(x, z, NORTH_WASHINGTON) ?? this.world?.heightAt(x, z);
          return { x, y, z, r: 0.9 };
        });
        this._marked.push({ ...w.marking, walkway: wi, obstacles });
      }
      for (let i = 0; i + 1 < n; i++) {
        const c = GRID;
        for (let gi = Math.floor(Math.min(xs[i], xs[i + 1]) / c); gi <= Math.floor(Math.max(xs[i], xs[i + 1]) / c); gi++) {
          for (let gj = Math.floor(Math.min(zs[i], zs[i + 1]) / c); gj <= Math.floor(Math.max(zs[i], zs[i + 1]) / c); gj++) {
            const k = (gi + 32768) * 65536 + (gj + 32768);
            let list = this._grid.get(k);
            if (!list) this._grid.set(k, (list = []));
            list.push(wi * 65536 + i);
          }
        }
      }
    }
    // Ends within LINK_RANGE of each other link up, if the straight step between them is clear.
    const ends = new Map();
    const key = (x, z) => (Math.floor(x / LINK_RANGE) + 32768) * 65536 + (Math.floor(z / LINK_RANGE) + 32768);
    this._ww.forEach((w, wi) => {
      for (let e = 0; e < 2; e++) {
        const i = e ? w.n - 1 : 0;
        const k = key(w.xs[i], w.zs[i]);
        if (!ends.has(k)) ends.set(k, []);
        ends.get(k).push(wi * 2 + e);
      }
    });
    this._ww.forEach((w, wi) => {
      for (let e = 0; e < 2; e++) {
        const x = w.xs[e ? w.n - 1 : 0];
        const z = w.zs[e ? w.n - 1 : 0];
        const gi = Math.floor(x / LINK_RANGE);
        const gj = Math.floor(z / LINK_RANGE);
        for (let a = gi - 1; a <= gi + 1; a++) {
          for (let b = gj - 1; b <= gj + 1; b++) {
            for (const packed of ends.get((a + 32768) * 65536 + (b + 32768)) ?? EMPTY) {
              const oi = packed >> 1;
              const oe = packed & 1;
              if (oi === wi) continue;
              const o = this._ww[oi];
              const ox = o.xs[oe ? o.n - 1 : 0];
              const oz = o.zs[oe ? o.n - 1 : 0];
              if (Math.hypot(ox - x, oz - z) > LINK_RANGE || !this._clearLine(x, z, ox, oz)) continue;
              w.links[e].push(packed);
            }
          }
        }
      }
    });
  }

  /** Drivers give a waiting pedestrian a gap at marked crossings. Unmarked crossings keep lane-specific occupancy. */
  appendCrossingObstacles(out) {
    for (const mark of this._marked) {
      const { west, east, z, halfWidth, obstacles, walkway } = mark;
      const occupied = this.peds.some(p => {
        if (p.state === GONE) return false;
        if (p.x >= west && p.x <= east && Math.abs(p.z - z) < halfWidth + 0.35) return true;
        // Keep the gap open while a committed walker is still on the entry ramp.
        return p.state === WALK && p._hurry <= 0 && p._w === walkway
          && (p._dir > 0 ? p.x <= east + 0.35 : p.x >= west - 0.35);
      });
      const waiting = this.peds.some(p => p.state === STAND && p._why === WHY_CROSS
        && p._waited >= MARKED_YIELD_WAIT && (p._pending >> 1) === walkway);
      // A driver already on the paint needs to clear it before anyone asks the next car to yield.
      const blocked = waiting && this._ctx.vehicles.some(v => onMarkedCrossing(mark, v)
        && sameLevel(v, (west + east) / 2, obstacles[0]?.y, z));
      if (occupied || (waiting && !blocked)) out.push(...obstacles);
    }
    if (!this.world) return;
    for (const p of this.peds) {
      const crossing = this._ww[p._w];
      if (p.state === GONE || !crossing?.crossing || crossing.marking || this.world.surfaceAt(p.x, p.z) !== SURFACE.ROAD) continue;
      out.push({ x: p.x, y: p.y, z: p.z, r: 0.5 });
    }
  }

  _onStreet(x, z) {
    return (this.world?.streetSurfaceAt?.(x, z) ?? this.world?.surfaceAt(x, z)) === SURFACE.ROAD;
  }

  _clearForStop(x, z) {
    if (this._onStreet(x, z)) return false;
    if (!this._roadGrid) return true;
    for (const r of this._roadGrid.near(x, z, 12, this._nearRoad)) {
      if (segDist(x, z, r.ax, r.az, r.bx, r.bz) < r.data.half + .38) return false;
    }
    return true;
  }

  _blocked(x, z) {
    const world = this.world;
    if (!world) return false;
    if (!world.inBounds(x, z)) return true;
    if (this._square && squareObstacle(x, z)) return true;
    if (this._parking?.overlaps(x, z)) return true;
    const s = world.surfaceAt(x, z);
    return s === SURFACE.BUILDING || s === SURFACE.WATER || s === SURFACE.OB;
  }

  _clearLine(ax, az, bx, bz) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.4));
    for (let k = 0; k <= n; k++) if (this._blocked(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n)) return false;
    return true;
  }

  /** Point at distance s along walkway w, offset `lat` to the right of the walkway's own direction, into this._pt. */
  _at(w, s, lat) {
    const pt = this._pt;
    const cum = w.cum;
    let lo = 0;
    let hi = w.n - 1;
    if (s <= 0) { hi = 1; s = 0; } else if (s >= w.len) { lo = w.n - 2; s = w.len; } else {
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (cum[m] <= s) lo = m;
        else hi = m;
      }
    }
    if (hi !== lo + 1) hi = lo + 1;
    const u = (s - cum[lo]) / (cum[hi] - cum[lo] || 1);
    pt.nx = w.nx[lo];
    pt.nz = w.nz[lo];
    pt.tx = pt.nz; // tangent = left-rotation of the right normal
    pt.tz = -pt.nx;
    pt.x = w.xs[lo] + (w.xs[hi] - w.xs[lo]) * u + pt.nx * lat;
    pt.z = w.zs[lo] + (w.zs[hi] - w.zs[lo]) * u + pt.nz * lat;
    return pt;
  }

  /** Nearest point on any walkway to (x, z), preferring one reachable in a straight clear line. */
  _nearest(x, z) {
    const found = [];
    for (const r of [30, 90]) {
      const c = GRID;
      const seen = new Set();
      for (let gi = Math.floor((x - r) / c); gi <= Math.floor((x + r) / c); gi++) {
        for (let gj = Math.floor((z - r) / c); gj <= Math.floor((z + r) / c); gj++) {
          for (const packed of this._grid.get((gi + 32768) * 65536 + (gj + 32768)) ?? EMPTY) {
            if (seen.has(packed)) continue;
            seen.add(packed);
            found.push(this._project(Math.floor(packed / 65536), packed % 65536, x, z));
          }
        }
      }
      if (found.length) break;
    }
    if (!found.length) {
      this._ww.forEach((w, wi) => { for (let i = 0; i + 1 < w.n; i++) found.push(this._project(wi, i, x, z)); });
    }
    if (!found.length) return null;
    found.sort((a, b) => a.d - b.d || a.w - b.w || a.s - b.s);
    for (let k = 0; k < Math.min(found.length, 12); k++) {
      const f = found[k];
      if (this._clearLine(x, z, f.x, f.z)) return f;
    }
    return found[0];
  }

  _project(wi, i, x, z) {
    const w = this._ww[wi];
    const ax = w.xs[i];
    const az = w.zs[i];
    const dx = w.xs[i + 1] - ax;
    const dz = w.zs[i + 1] - az;
    const l2 = dx * dx + dz * dz;
    const u = l2 > 0 ? clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0;
    const px = ax + dx * u;
    const pz = az + dz * u;
    return { w: wi, s: w.cum[i] + Math.sqrt(l2) * u, x: px, z: pz, d: Math.hypot(x - px, z - pz), tx: dx, tz: dz };
  }

  // ---------- people ----------

  /** A person with no randomness spent: pace and passing side follow from the id, so every host agrees on them. */
  _makePed(id, x, z, look) {
    const u = (id * 0.6180339887498949) % 1;
    return {
      id, x, y: this.world ? this.world.heightAt(x, z) : 0, z, heading: 0, speed: 0, state: WALK, look, downFor: 0,
      _w: -1, _s: 0, _dir: 1, _lat: KEEP_RIGHT, _latT: KEEP_RIGHT,
      _pace: this._parking && id % 8 === 0 ? 2.45 + .55 * u : 1.2 + 0.4 * u, _walkFor: 8, _timer: 0,
      _errand: !!this._parking && id % 3 === 1,
      _why: WHY_NONE, _fx: 0, _fz: 0, _src: false, _fleeT: 0, _hard: false, _vx: 0, _vz: 0, _bias: id % 2 ? 1 : -1,
      _hurry: 0, _pending: -1, _waited: 0, _stuck: 0, _goneSeen: false, robbed: false,
      _yieldX: x, _yieldZ: z, _watchHeading: null, stepSide: 1,
      glance: 0, greeting: 0, _friend: 0, _file: 0, _cool: 0, _interest: 0, _visitor: null, _wave: false,
    };
  }

  _newPed(wi, s, dir, x, z) {
    const rng = this.rng;
    const look = [0, 0, 0, 0];
    for (let k = 0; k < 4; k++) look[k] = Math.floor(rng() * LOOK_SIZES[k]);
    if (this._parking && this.peds.at(-1)?.look[1] === look[1]) look[1] = (look[1] + 3) % LOOK_SIZES[1];
    const p = this._makePed(this._id++, x, z, look);
    p._w = wi;
    p._s = s;
    p._dir = dir;
    p._lat = p._latT = dir * KEEP_RIGHT;
    p._walkFor = 8 + 50 * rng();
    const pt = this._at(this._ww[wi], s, 0);
    p.heading = Math.atan2(pt.tx * dir, -pt.tz * dir);
    return p;
  }

  /**
   * Advance the crowd. Steps longer than 1 s are clamped; the rest is split into steps of at most 0.1 s.
   * @param {number} dt seconds
   * @param {{players?: Array<{id?:string, x:number, y?:number, z:number, heading?:number, onFoot?:boolean}>, threats?: Array<{x:number, z:number, r:number}>,
   *   observers?: Array<{id?:string, x:number, y?:number, z:number, heading?:number, onFoot?:boolean}>,
   *   vehicles?: Array<{x:number, y?:number, z:number, heading:number, speed:number, r:number, width?:number}>}} [ctx] players drive spawning
   *   and despawning (with none, nobody spawns or despawns); threats (gunfire, explosions, a drawn weapon) make
   *   people within `r` run; vehicles closing fast make people step back from the kerb
   */
  step(dt, ctx) {
    const total = clamp(finite(dt) ? dt : 0, 0, MAX_DT);
    const c = this._ctx;
    c.players = Array.isArray(ctx?.players) ? ctx.players : EMPTY;
    // On clients the host owns spawning. Nearby players can still be seen.
    c.observers = Array.isArray(ctx?.observers) ? ctx.observers : c.players;
    c.threats = Array.isArray(ctx?.threats) ? ctx.threats : EMPTY;
    c.vehicles = Array.isArray(ctx?.vehicles) ? ctx.vehicles : EMPTY;
    streetRhythm(ctx?.weather, this.rhythm);
    this._pace = paceFactor(this.rhythm);
    this._parking?.update(ctx?.parked, this.time);
    // A fast travel can fall between ordinary refreshes. Fill the new
    // district immediately, before it appears on screen.
    if (this._parking && this._localWait > 0) {
      for (let i = 0; i < c.players.length; i++) {
        const pl = c.players[i];
        if (!finite(pl?.x) || !finite(pl?.z)) continue;
        const prev = this._anchors.get(pl.id ?? i);
        if (!prev || (pl.x - prev.x) ** 2 + (pl.z - prev.z) ** 2 > 90 ** 2) {
          this._localWait = 0;
          break;
        }
      }
    }
    const n = Math.ceil(total / SUB_DT - 1e-9);
    for (let i = 0; i < n; i++) this._sub(total / n);
    this.time += total;
  }

  /** Cosmetic only. A guest can animate attention between authoritative snapshots. */
  socialStep(dt, players = EMPTY) {
    if (!this._parking || !(dt > 0)) return;
    for (const p of this.peds) this._attention(p, Math.min(.1, dt), players);
  }

  _attention(p, h, players) {
    const w = this._ww[p._w];
    const relaxed = w && !w.crossing && p._hurry <= 0 && !p.memorySeconds &&
      ((p.state === WALK && p._pace < 2) || (p.state === STAND && (p._why === WHY_PAUSE || p._why === WHY_BROWSE)));
    if (!relaxed) {
      p.glance = p.greeting = p._interest = 0;
      return;
    }
    // Brief eye contact, not continuous tracking. Only acknowledge someone
    // facing us. Riders and people on another floor aren't passers-by.
    p._cool = Math.max(0, p._cool - h);
    let yaw = 0, wave = 0;
    if (!p._cool || p._interest > 0) {
      let nearest = 4.8 ** 2, target;
      for (const pl of players) {
        if (!pl?.onFoot || (finite(pl.y) && Math.abs(pl.y - p.y) > 1.45)) continue;
        const dx = pl.x - p.x, dz = pl.z - p.z, d = dx * dx + dz * dz;
        if (!(d < nearest && d > .3) || (p._interest > 0 && p._visitor !== pl.id)) continue;
        const angle = wrap(Math.atan2(dx, -dz) - p.heading);
        if (Math.abs(angle) > (p._interest > 0 ? 1.7 : 1.28)) continue;
        if (this.world?.buildingAt?.((p.x + pl.x) / 2, (p.z + pl.z) / 2) ||
            (!p._interest && !this._clearLine(p.x, p.z, pl.x, pl.z))) continue;
        target = pl;
        nearest = d;
        yaw = clamp(angle, -.88, .88);
      }
      if (target) {
        if (!(p._interest > 0)) {
          p._visitor = target.id;
          p._cool = 9 + p.id % 6;
          const facing = finite(target.heading) && (p.x - target.x) * Math.sin(target.heading)
            - (p.z - target.z) * Math.cos(target.heading) > .54 * Math.sqrt(nearest);
          p._wave = facing && p.id % 3 === 2 && nearest > 1.6;
          p._interest = p._wave ? 1.5 : .67 + (p.id % 4) * .16;
        }
        if (p._wave) wave = clamp(Math.min(1.5 - p._interest, p._interest) * 3.6, 0, 1);
        p._interest = Math.max(0, p._interest - h);
      } else p._interest = 0;
    }
    if (p.state === WALK && p._friend && !yaw && !(p._interest > 0)) {
      const other = this.peds.find(q => q.id === p._friend);
      // Alternate between looking down the sidewalk and at a companion.
      if (other) yaw = clamp(Math.sin(p._walkFor * 1.47 + p.id * 2.4) * 1.9 - .85, 0, 1) *
        clamp(wrap(Math.atan2(other.x - p.x, p.z - other.z) - p.heading), -.64, .64);
    }
    p.glance += clamp(yaw - p.glance, -3.4 * h, 3.4 * h);
    p.greeting += clamp(wave - p.greeting, -3.6 * h, 3.6 * h);
  }

  _sub(h) {
    const peds = this.peds;
    const players = this._ctx.players;
    let anyPlayer = false;
    for (const pl of players) if (pl && finite(pl.x) && finite(pl.z)) { anyPlayer = true; break; }

    // Remove those who faded away last step and those far from every player.
    let k = 0;
    for (let i = 0; i < peds.length; i++) {
      const p = peds[i];
      if (p.state === GONE && p._goneSeen) continue;
      if (p.state === GONE) p._goneSeen = true;
      if (anyPlayer && this._playerDist2(p.x, p.z) > DESPAWN * DESPAWN) continue;
      peds[k++] = p;
    }
    peds.length = k;

    for (let i = 0; i < peds.length; i++) this._update(peds[i], h);
    this.socialStep(h, this._ctx.observers);
    if (this._parking && this.max && anyPlayer && this._ww.length && (this._localWait -= h) <= 0) {
      this._fillSidewalks();
      this._localWait = .55;
    }

    this._spawnWait = Math.max(0, this._spawnWait - h);
    if (anyPlayer && peds.length < this.max && this._ww.length) {
      this._starve += h;
      if (this._spawnWait > 0) return;
      let made = 0;
      for (let t = 0; t < SPAWN_TRIES && peds.length < this.max && made < 2; t++) if (this._trySpawn()) made++;
      if (made) this._starve = 0;
      this._spawnWait = this._starve >= VIEW_PATIENCE ? SPAWN_BACKOFF : SPAWN_STEP;
    } else {
      this._starve = 0;
    }
  }

  _playerDist2(x, z) {
    let best = Infinity;
    for (const pl of this._ctx.players) {
      if (!pl || !finite(pl.x) || !finite(pl.z)) continue;
      const d = (pl.x - x) * (pl.x - x) + (pl.z - z) * (pl.z - z);
      if (d < best) best = d;
    }
    return best;
  }

  // Populate a newly entered district before the first frame. Otherwise
  // people approach from outside the view of *every* nearby player.
  _fillSidewalks() {
    const players = this._ctx.players.filter(p => finite(p?.x) && finite(p?.z));
    const next = new Map();
    const focus = players.map((pl, i) => {
      const id = pl.id ?? i;
      const last = this._anchors.get(id);
      next.set(id, { x: pl.x, z: pl.z });
      const arriving = !last || Math.hypot(pl.x - last.x, pl.z - last.z) > 90;
      const count = this.peds.filter(q => (q.x - pl.x) ** 2 + (q.z - pl.z) ** 2 < 55 ** 2).length;
      return { pl, arriving, count };
    });
    this._anchors = next;
    const allocation = Math.min(12, Math.max(2, Math.floor(this.max * .48 / focus.length)));
    focus.sort((a, b) => a.count - b.count);
    for (const { pl, count, arriving } of focus.slice(0, 4)) {
      if (count >= allocation || (this.peds.length >= this.max && count >= allocation / 2)) continue;
      const stations = nearbyStations(this, pl, GRID);
      // Shop blocks attract groups. Keep the same space much quieter along
      // residential verges, where only the public sidewalk is available.
      const shopping = stations.some(({ wi }) => this._ww[wi].shop);
      let quota = shopping ? allocation : Math.min(5, allocation);
      // Time of day and rain: busier at the venues in season, quiet elsewhere.
      // Never more than the shop allocation, so nightlife and verges don't crowd.
      if (this.rhythm.active) {
        quota = Math.min(allocation, Math.round(quota * densityAt(this.rhythm, pl.x, pl.z, shopping)));
        if (!shopping) quota = Math.min(quota, 5);
      }
      if (count >= quota) continue;
      let remaining = Math.min(quota - count, arriving ? quota : 2);
      // Make room for new players by retiring distant, ordinary walkers only.
      // Never reclaim anyone standing at a crossing, reacting or remembered.
      let reserve = -1;
      if (this.peds.length >= this.max) {
        if (count >= quota / 2) continue;
        reserve = this.peds.findIndex(q => q.state === WALK && !q.memorySeconds && !q.robbed &&
          !this._ww[q._w]?.crossing && this._playerDist2(q.x, q.z) > 118 ** 2);
        if (reserve < 0) continue;
      }
      for (const { wi, s } of stations) {
        const w = this._ww[wi];
        const dir = this.rng() < .5 ? -1 : 1;
        const { x, z } = this._at(w, s, dir * KEEP_RIGHT);
        if (!this._roomForWalker(x, z, focus)) continue;
        if (reserve >= 0) { this.peds.splice(reserve, 1); reserve = -1; }
        const p = this._newPed(wi, s, dir, x, z);
        this.peds.push(p);
        remaining--;
        if (remaining > 0 && this.peds.length < this.max && (w.shop || this.rng() < .23)
            && !this.peds.some(q => q._why === WHY_CHAT && Math.hypot(q.x-x,q.z-z) < 32)) {
          // Leave the other side of the path clear for through traffic.
          const partner = s + dir * 1.45;
          if (partner > .9 && partner < w.len - .9) {
            const at = this._at(w, partner, dir * KEEP_RIGHT);
            if (this._roomForWalker(at.x, at.z, focus, p) && this._clearLine(x, z, at.x, at.z)) {
              const q = this._newPed(wi, partner, -dir, at.x, at.z);
              q._lat = q._latT = p._lat;
              this.peds.push(q);
              remaining--;
              p.heading = Math.atan2(q.x - p.x, p.z - q.z);
              q.heading = wrap(p.heading + Math.PI);
              p._timer = q._timer = 9 + this.rng() * 3;
              p._why = q._why = WHY_CHAT;
              p.state = q.state = STAND;
            }
          }
        }
        if (p.state === WALK && this.rng() < (w.shop ? .38 : .14) * Math.min(1.2, lingerFactor(this.rhythm, w.shop))) this._pause(p);
        if (!remaining || this.peds.length >= this.max) break;
      }
    }
  }

  _roomForWalker(x, z, focus, companion) {
    for (const { pl, arriving } of focus) {
      const dx = x - pl.x, dz = z - pl.z;
      const d = Math.hypot(dx, dz);
      if (d < (arriving ? 6 : 16)) return false;
      if (!arriving && d < 63 && (!finite(pl.heading) ||
        dx * Math.sin(pl.heading) - dz * Math.cos(pl.heading) > .12 * d)) return false;
    }
    if (this._blocked(x, z) || this.world?.buildingAt?.(x, z)) return false;
    if (!this._clearForStop(x, z)) return false;
    if (EXCLUDED_ZONES.has(this.world?.safeZoneAt?.(x,z)?.kind)) return false;
    if (this.world?.treesNear?.(x,z,.75)?.length) return false;
    for (const v of this._ctx.vehicles) if (v && Math.hypot(v.x-x, v.z-z) < halfLength(v) + 2) return false;
    return !this.peds.some(q => q !== companion && (q.x-x) ** 2 + (q.z-z) ** 2 < SPAWN_SPACING ** 2);
  }

  _trySpawn() {
    const rng = this.rng;
    const players = this._ctx.players;
    const pl = players[Math.floor(rng() * players.length)];
    if (!pl || !finite(pl.x) || !finite(pl.z)) return false;
    const d = SPAWN_MIN + (SPAWN_MAX - SPAWN_MIN) * rng();
    const ang = 2 * Math.PI * rng();
    const qx = pl.x + d * Math.sin(ang);
    const qz = pl.z - d * Math.cos(ang);
    const list = this._grid.get((Math.floor(qx / GRID) + 32768) * 65536 + (Math.floor(qz / GRID) + 32768));
    if (!list) return false;
    const packed = list[Math.floor(rng() * list.length)];
    const wi = Math.floor(packed / 65536);
    const seg = packed % 65536;
    const w = this._ww[wi];
    if (w.crossing) return false;
    const s = w.cum[seg] + (w.cum[seg + 1] - w.cum[seg]) * rng();
    const dir = rng() < 0.5 ? 1 : -1;
    const pt = this._at(w, s, dir * KEEP_RIGHT);
    const x = pt.x;
    const z = pt.z;
    const d2 = this._playerDist2(x, z);
    if (d2 < SPAWN_MIN * SPAWN_MIN || d2 > SPAWN_MAX * SPAWN_MAX) return false;
    if (this._blocked(x, z)) return false;
    if (!this._clearForStop(x, z)) return false;
    const zone = this.world?.safeZoneAt?.(x, z);
    if (zone && EXCLUDED_ZONES.has(zone.kind)) return false;
    for (const o of this.peds) if ((o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) < SPAWN_SPACING * SPAWN_SPACING) return false;
    if (this.rhythm.active) {
      // Thin arrivals where the hour is quiet; also cap the local crowd at the
      // venue's level so a busy cinema never piles up on one block.
      const dens = densityAt(this.rhythm, x, z, w.shop);
      if (dens < 1 && rng() > dens) return false;
      let local = 0;
      for (const o of this.peds) if ((o.x - x) ** 2 + (o.z - z) ** 2 < 30 * 30) local++;
      if (local >= Math.ceil((w.shop ? 8 : 4) * Math.min(1, dens + .25))) return false;
    }
    if (this._starve < VIEW_PATIENCE) {
      for (const q of players) {
        if (!q || !finite(q.heading) || !finite(q.x) || !finite(q.z)) continue;
        const toward = Math.atan2(x - q.x, -(z - q.z));
        if (Math.abs(wrap(toward - q.heading)) < VIEW_HALF_ANGLE) return false;
      }
    }
    const p = this._newPed(wi, s, dir, x, z);
    if (rng() < 0.15) this._pause(p);
    this.peds.push(p);
    return true;
  }

  _pause(p) {
    p._friend = 0;
    p.state = STAND;
    p._why = WHY_PAUSE;
    p._timer = (3 + 9 * this.rng()) * (this.rhythm.active ? Math.max(.25, lingerFactor(this.rhythm, this._ww[p._w]?.shop)) : 1);
    p.speed = 0;
    const shop = this._shopHeading(p);
    if (shop != null) {
      p._why = WHY_BROWSE;
      p._watchHeading = shop;
    }
  }

  // Storefront setbacks vary from shallow display windows to deep forecourts.
  // Use the nearest side, never a display across the street.
  _shopHeading(p) {
    if (!this._parking || !this._ww[p._w]?.shop || p._pace >= 2 || !this.world?.buildingAt) return null;
    const { nx, nz } = this._at(this._ww[p._w], p._s, 0);
    for (const distance of [2, 4, 6, 8]) {
      for (const side of [-1, 1]) {
        const dx = nx * side, dz = nz * side;
        if (this.world.buildingAt(p.x + dx * distance, p.z + dz * distance) &&
            !this._onStreet(p.x + dx * distance * .5, p.z + dz * distance * .5)) return Math.atan2(dx, -dz);
      }
    }
    return null;
  }

  /** Back to walking along the nearest walkway, heading away from `(ax, az)` if given. */
  _rejoin(p, away) {
    const f = this._nearest(p.x, p.z);
    p.state = WALK;
    p._why = WHY_NONE;
    p._walkFor = 8 + 50 * this.rng();
    p._hurry = 0;
    p._stuck = 0;
    if (!f) { p._w = -1; return; }
    p._w = f.w;
    p._s = f.s;
    let dot;
    if (away) dot = f.tx * (f.x - p._fx) + f.tz * (f.z - p._fz);
    else dot = f.tx * Math.sin(p.heading) - f.tz * Math.cos(p.heading);
    p._dir = dot >= 0 ? 1 : -1;
    p._lat = p._latT = p._dir * KEEP_RIGHT;
  }

  rob(id, player) {
    const ped = this.peds.find((p) => p.id === id);
    if (!canRobPedestrian(player, ped, this.world)) return false;
    ped.robbed = true;
    const identity = /^p([1-9]\d?)$/.exec(player.id ?? '');
    ped.remembers = identity ? Number(identity[1]) : 100;
    ped.memorySeconds = 90;
    this.witnessIncident(ped, player.x, player.z, ped.remembers);
    this._startFlee(ped, player.x, player.z);
    return true;
  }

  witnessIncident(victim, x, z, identity = 0) {
    for (const witness of this.peds) {
      if (witness === victim || witness.state === DOWN || witness.state === GONE ||
          Math.hypot(witness.x - victim.x, witness.z - victim.z) > 11) continue;
      const mx = (witness.x + victim.x)/2, mz = (witness.z + victim.z)/2;
      if (this.world?.buildingAt?.(mx,mz)) continue;
      if (identity) { witness.remembers = identity; witness.memorySeconds = 45; }
      if (witness.id % 3 || witness.state === FLEE) this._startFlee(witness, x, z);
      else {
        witness.state = STAND; witness.speed = 0; witness._timer = 1.8;
        witness.heading = Math.atan2(victim.x-witness.x, -(victim.z-witness.z));
      }
    }
  }

  _startFlee(p, x, z) {
    if (p.state !== FLEE) p._bias = this.rng() < 0.5 ? 1 : -1;
    p.state = FLEE;
    p._why = WHY_NONE;
    p._fx = x;
    p._fz = z;
    p._src = true;
    p._fleeT = 0;
  }

  /**
   * Move toward (tx, tz) along the heading, turning at most `rate` rad/s and going round anything blocked. Returns the
   * distance moved. At close quarters a shoulder can slide along another walker's side.
   */
  _steer(p, tx, tz, speed, rate, h, fallback, passing = false) {
    const dx = tx - p.x;
    const dz = tz - p.z;
    const d = Math.hypot(dx, dz);
    let want = d > 0.4 ? Math.atan2(dx, -dz) : fallback;
    if (!this._open(p.x, p.z, want)) {
      let found = false;
      for (let k = 1; k <= 7 && !found; k++) {
        for (let side = p._bias, m = 0; m < 2; m++, side = -side) {
          const a = want + side * k * 0.45;
          if (this._open(p.x, p.z, a)) { want = a; found = true; break; }
        }
      }
      if (!found) want = p.heading + Math.PI;
    }
    const diff = wrap(want - p.heading);
    const turn = clamp(diff, -rate * h, rate * h);
    p.heading = wrap(p.heading + turn);
    const v = speed * Math.max(0.2, Math.cos(diff - turn));
    let mx = Math.sin(p.heading) * v * h;
    let mz = -Math.cos(p.heading) * v * h;
    if (passing && this._flow.close) {
      this._flow.clearStep(this, p, mx, mz);
      mx = this._flow.dx;
      mz = this._flow.dz;
    }
    const nx = p.x + mx, nz = p.z + mz;
    if (this._blocked(nx, nz) || (passing && this._onStreet(nx, nz) && !this._onStreet(p.x, p.z))) return 0;
    p.x = nx;
    p.z = nz;
    if (this.world) p.y = this.world.heightAt(nx, nz);
    return passing ? Math.hypot(mx, mz) : v * h;
  }

  /** Whether the way ahead along heading `a` is free both right in front and a step further on. */
  _open(x, z, a) {
    const sx = Math.sin(a);
    const sz = -Math.cos(a);
    return !this._blocked(x + sx * 0.3, z + sz * 0.3) && !this._blocked(x + sx * 0.9, z + sz * 0.9);
  }

  _update(p, h) {
    if (p.state === GONE) { p.speed = 0; return; }
    if (p.state === DOWN) { this._updateDown(p, h); return; }
    if (p.state === STAND && p._why === WHY_STAGGER) {
      this._slide(p, h);
      p._timer -= h;
      if (p._timer <= 0) {
        if (p._src) this._startFlee(p, p._fx, p._fz);
        else this._rejoin(p, false);
      }
      return;
    }

    if (p.memorySeconds > 0) {
      p.memorySeconds = Math.max(0, p.memorySeconds - h);
      if (!p.memorySeconds) p.remembers = 0;
      else if (p.state === WALK) {
        const known = this._ctx.players.find(q => q && q.onFoot !== false &&
          (q.id === 'p' + p.remembers || p.remembers === 100 && (!q.id || q.id === 'me')) &&
          Math.hypot(q.x - p.x, q.z - p.z) < 5);
        if (known) this._startFlee(p, known.x, known.z);
      }
    }
    // Threats: run from the nearest one within its radius.
    let tx = 0;
    let tz = 0;
    let best = Infinity;
    for (const t of this._ctx.threats) {
      if (!t || !finite(t.x) || !finite(t.z) || !finite(t.r)) continue;
      const d = Math.hypot(p.x - t.x, p.z - t.z);
      if (d < t.r && d < best) { best = d; tx = t.x; tz = t.z; }
    }
    if (best < Infinity) this._startFlee(p, tx, tz);

    if (p.state === FLEE) { this._updateFlee(p, h); return; }
    if (p._w < 0) { p.speed = 0; return; }

    // Look at the closest conflict by time to arrival, not the first mover in the list.
    const coming = p._why === WHY_GETUP ? null : this._vehicleComing(p);
    if (coming) this._giveWay(p, coming);

    if (p.state === STAND) this._updateStand(p, h);
    else this._updateWalk(p, h);
  }

  _vehicleComing(p) {
    let first = null;
    let earliest = VEHICLE_WARNING_TIME;
    for (const v of this._ctx.vehicles) {
      const arrival = vehicleArrival(p, v);
      if (arrival >= earliest || this.world?.buildingAt?.((p.x + v.x) / 2, (p.z + v.z) / 2)) continue;
      first = v;
      earliest = arrival;
    }
    return first;
  }

  _findRefuge(p, vehicle, w) {
    const { nx, nz } = this._at(w, p._s, 0);
    const sx = Math.cos(vehicle.heading), sz = Math.sin(vehicle.heading);
    const clearance = (x, z) => Math.abs((x - vehicle.x) * sx + (z - vehicle.z) * sz);
    const beganOnRoad = this.world?.surfaceAt(p.x, p.z) === SURFACE.ROAD;
    let best = clearance(p.x, p.z);
    for (const side of [p._bias, -p._bias]) {
      for (const step of [0.4, 0.8, 1.2, STEP_BACK_REACH]) {
        const x = p.x + nx * side * step, z = p.z + nz * side * step;
        if (this._blocked(x, z) || this.world?.buildingAt?.(x, z)) break;
        const road = this.world?.surfaceAt(x, z) === SURFACE.ROAD;
        if (road && !beganOnRoad) break;
        const nearKerb = this.world?.surfaceAt(x + nx * side * 0.3, z + nz * side * 0.3) === SURFACE.ROAD;
        const score = clearance(x, z) + (beganOnRoad && !road ? 2 : 0) - (nearKerb ? 0.3 : 0) - step * 0.08;
        if (score <= best + 0.02) continue;
        best = score;
        p._yieldX = x;
        p._yieldZ = z;
      }
    }
  }

  _giveWay(p, vehicle) {
    const w = this._ww[p._w];
    p._watchHeading = Math.atan2(vehicle.x - p.x, p.z - vehicle.z);
    // Preserve a queued crossing while its signal or traffic still blocks it.
    if (p._why === WHY_CROSS) return;
    if (w.crossing && p.state === WALK) {
      const inStreet = w.marking ? p.x >= w.marking.west && p.x <= w.marking.east
        : this.world ? this.world.surfaceAt(p.x, p.z) === SURFACE.ROAD : p._s > 0.9 && w.len - p._s > 0.9;
      if (inStreet) {
        // Head for the nearer curb once, then keep going even if the gap closest to the car changes.
        if (p._hurry <= 0) p._dir = p._s < w.len / 2 ? -1 : 1;
        p._hurry = KERB_WAIT;
        return;
      }
    }
    if (p._why !== WHY_KERB) {
      p._yieldX = p.x;
      p._yieldZ = p.z;
      if (!w.crossing) this._findRefuge(p, vehicle, w);
    }
    p.state = STAND;
    p._why = WHY_KERB;
    p._timer = KERB_WAIT;
  }

  /** A beep from a close car gives the same warning as a vehicle approaching the kerb. */
  warnOfHorn(vehicle) {
    for (const p of this.peds) {
      if ((p.state !== WALK && p.state !== STAND) || p._w < 0 || p._why === WHY_GETUP
          || !finite(vehicleArrival(p, vehicle, true))) continue;
      if (this.world?.buildingAt?.((p.x + vehicle.x) / 2, (p.z + vehicle.z) / 2)) continue;
      this._giveWay(p, vehicle);
    }
  }

  _crossingClear(w, expectingYield = false) {
    const half = w.len / 2;
    const y = this.world?.heightAt(w.mx, w.mz);
    for (const v of this._ctx.vehicles) {
      if (!v || !finite(v.x) || !finite(v.z) || !finite(v.heading) || !finite(v.speed)
          || !sameLevel(v, w.mx, y, w.mz)) continue;
      const r = halfLength(v);
      const speed = Math.abs(v.speed);
      const direction = v.speed < 0 ? -1 : 1;
      const fx = Math.sin(v.heading);
      const fz = -Math.cos(v.heading);
      if (w.marking) {
        const { west, east, z } = w.marking;
        if (onMarkedCrossing(w.marking, v)) return false;
        if (speed < 0.5 || Math.abs(fz) < 0.08) continue;
        const approach = (z - v.z) / (fz * direction);
        if (approach < 0 || approach > Math.max(CROSS_LOOK, speed * 1.15 + speed * speed / 6) + r) continue;
        const room = approach - r - (w.marking.halfWidth + 0.4) / Math.abs(fz);
        if (expectingYield && v.yielding && speed <= 4 && room > speed * 0.4 + speed * speed / 5) continue;
        const arrivalX = v.x + approach * fx * direction;
        if (arrivalX >= west - r && arrivalX <= east + r) return false;
        continue;
      }
      if (coversCrossing(w, v, fx, fz)) return false;
      if (speed <= 2) continue;
      const rx = w.mx - v.x;
      const rz = w.mz - v.z;
      const along = (rx * fx + rz * fz) * direction;
      if (along < -r - 1 || along > CROSS_LOOK + r) continue;
      if (Math.abs(rx * -fz + rz * fx) < half + halfWidth(v) + 1) return false;
    }
    return true;
  }

  _updateStand(p, h) {
    if (p._why === WHY_CHAT && this._parking && !this.peds.some(q => q !== p && q.state === STAND &&
      q._why === WHY_CHAT && Math.hypot(q.x - p.x, q.z - p.z) < 2.1)) p._timer = 0;
    p._timer -= h;
    let moved = 0;
    if ((p._why === WHY_KERB || p._why === WHY_CROSS || p._why === WHY_BROWSE) && finite(p._watchHeading)) {
      p.heading = wrap(p.heading + clamp(wrap(p._watchHeading - p.heading), -FLEE_TURN * h, FLEE_TURN * h));
    }
    if (p._why === WHY_KERB && p._w >= 0) {
      // Step along a sampled verge while watching the actual vehicle.
      const dx = p._yieldX - p.x;
      const dz = p._yieldZ - p.z;
      const d = Math.hypot(dx, dz);
      const step = Math.min(d, STEP_BACK_RATE * h);
      if (step > 1e-6) {
        const nx = p.x + (dx / d) * step;
        const nz = p.z + (dz / d) * step;
        if (!this._blocked(nx, nz)) {
          p.stepSide = dx * Math.cos(p.heading) + dz * Math.sin(p.heading) < 0 ? -1 : 1;
          p.x = nx;
          p.z = nz;
          if (this.world) p.y = this.world.heightAt(nx, nz);
          moved = step;
          const pt = this._at(this._ww[p._w], p._s, 0);
          p._lat = p._latT = (p.x - pt.x) * pt.nx + (p.z - pt.z) * pt.nz;
        }
      }
    }
    p.speed = moved / h;
    if (p._timer > 0) return;
    if (p._why === WHY_CROSS) {
      const packed = p._pending;
      const w = this._ww[packed >> 1];
      p._waited += KERB_WAIT / 3;
      if (w && this._crossingClear(w, p._waited >= MARKED_YIELD_WAIT)) {
        this._enter(p, packed); p.state = WALK; p._why = WHY_NONE; return;
      }
      if (p._waited > CROSS_GIVE_UP) { p._dir = -p._dir; p.state = WALK; p._why = WHY_NONE; p._pending = -1; return; }
      p._timer = KERB_WAIT / 3;
      return;
    }
    if (p._why === WHY_GETUP) {
      if (p._src) this._startFlee(p, p._fx, p._fz);
      else this._rejoin(p, false);
      return;
    }
    if (p._why === WHY_CHAT && this._parking) {
      // At the end of a conversation some friends continue together.
      // Use the same walk countdown as an implicit pairing key on handoff.
      const q = this.peds.find(o => o.id === p.id + 1 && o._why === WHY_CHAT && o.state === STAND &&
        o._w === p._w && Math.abs(o._timer - p._timer) < .15 && Math.hypot(o.x - p.x, o.z - p.z) < 2.1);
      const w = this._ww[p._w];
      if (q && p._pace < 2 && q._pace < 2 && !w?.crossing && w?.len > 16 && p.id % 4 !== 0) {
        const dir = (p._s + q._s) / 2 > w.len / 2 ? -1 : 1;
        p._friend = q.id;
        q._friend = p.id;
        p._dir = q._dir = dir;
        p._walkFor = 14 + 16 * this.rng();
        q._walkFor = p._walkFor + h; // the second walker is still due an update this step
        p._why = q._why = WHY_NONE;
        p.state = q.state = WALK;
        return;
      }
    }
    if (p._why === WHY_PAUSE || p._why === WHY_CHAT || p._why === WHY_BROWSE) {
      p._walkFor = 8 + 50 * this.rng();
      if (p._why !== WHY_CHAT && this.rng() < 0.15) p._dir = -p._dir;
    }
    p._watchHeading = null;
    p.state = WALK;
    p._why = WHY_NONE;
  }

  _enter(p, packed) {
    p._friend = 0;
    p._file = 0;
    const wi = packed >> 1;
    const end = packed & 1;
    const w = this._ww[wi];
    p._w = wi;
    p._s = end ? w.len : 0;
    p._dir = end ? -1 : 1;
    p._lat = p._dir * KEEP_RIGHT;
    p._latT = p._dir * KEEP_RIGHT;
    p._pending = -1;
    p._waited = 0;
    p._watchHeading = null;
  }

  /** At the end of a walkway: pick a linked one (waiting at the kerb before a crossing), else turn round. */
  _arrive(p) {
    const w = this._ww[p._w];
    if (w.crossing) p._hurry = 0;
    const end = p._dir > 0 ? 1 : 0;
    const links = w.links[end];
    if (!links.length) { p._dir = -p._dir; p._latT = p._dir * KEEP_RIGHT; return; }
    const packed = links[Math.floor(this.rng() * links.length)];
    const next = this._ww[packed >> 1];
    if (next.crossing && !this._crossingClear(next)) {
      p.state = STAND;
      p._why = WHY_CROSS;
      p._timer = KERB_WAIT / 3;
      p._pending = packed;
      p._waited = 0;
      p.speed = 0;
      return;
    }
    this._enter(p, packed);
  }

  _keepRight(p) {
    // Keep right, and shift a little to pass anyone close ahead.
    const fx = Math.sin(p.heading);
    const fz = -Math.cos(p.heading);
    let avoid = 0;
    for (const o of this.peds) {
      if (o === p || o.state === DOWN || o.state === GONE) continue;
      const dx = o.x - p.x;
      const dz = o.z - p.z;
      if (dx * dx + dz * dz > AVOID_RANGE * AVOID_RANGE || dx * fx + dz * fz < -0.2) continue;
      avoid += dx * -fz + dz * fx >= 0 ? -AVOID_SHIFT : AVOID_SHIFT;
    }
    if (this._parking) {
      for (const pl of this._ctx.players) {
        if (!pl?.onFoot) continue;
        const dx = pl.x - p.x, dz = pl.z - p.z;
        if (dx * dx + dz * dz > AVOID_RANGE ** 2 || dx * fx + dz * fz < -.2) continue;
        avoid += dx * -fz + dz * fx >= 0 ? -AVOID_SHIFT : AVOID_SHIFT;
      }
    }
    p._latT = p._dir * clamp(KEEP_RIGHT + clamp(avoid, -0.9, 0.6), -MAX_LAT, MAX_LAT);
  }

  _updateWalk(p, h) {
    p._walkFor -= h;
    const w = this._ww[p._w];
    if (p._walkFor <= 0 && !w.crossing) {
      // Clear the landing before stopping. A shared stroll can end just as
      // one of the pair enters a crossing or the other reaches a storefront.
      if (this._flow && (Math.min(p._s, w.len - p._s) < 2 || !this._clearForStop(p.x, p.z) ||
          this.peds.some(q => q !== p && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 1.15 ** 2) ||
          this._playerDist2(p.x, p.z) < 1.3 ** 2)) {
        p._walkFor = 1.8 + p.id % 4;
        p._friend = 0;
      } else if (this.rhythm.active && lingerFactor(this.rhythm, w.shop) < .5 && p.id % 3 !== 0) {
        // Rain or late hours: most keep going instead of idling outside.
        p._walkFor = 14 + p.id % 11;
      } else { this._pause(p); return; }
    }
    // Never ask someone committed to a crossing to slow for social spacing.
    const social = this._flow && !w.crossing && p._hurry <= 0;
    const pace = social ? this._flow.plan(this, p, w, h, KEEP_RIGHT) : p._pace;
    if (!social) this._keepRight(p);
    const passing = social && (this._flow.close || this._flow.range > 0 || !!p._friend);
    const drift = (passing ? 1.25 : LAT_RATE) * h;
    p._lat += clamp(p._latT - p._lat, -drift, drift);
    if (p._hurry > 0) p._hurry -= h;
    // Purposeful stride in the morning and in rain; joggers keep their own pace.
    const speed = pace * (p._hurry > 0 && p._pace <= 2 ? HURRY : p._pace < 2 ? this._pace : 1);
    const ahead = clamp(p._s + p._dir * (passing ? .68 : LOOK), 0, w.len);
    const pt = this._at(w, ahead, p._lat);
    const tx = pt.x;
    const tz = pt.z;
    const fallback = Math.atan2(pt.tx * p._dir, -pt.tz * p._dir);
    const moved = this._steer(p, tx, tz, speed, WALK_TURN, h, fallback, passing);
    p.speed = moved / h;
    p._stuck = moved < 0.2 * speed * h ? p._stuck + h : 0;
    if (passing) {
      const path = this._at(w, p._s, 0);
      const along = (p.x - path.x) * path.tx + (p.z - path.z) * path.tz;
      p._s = clamp(p._s + clamp(along, -speed * h, speed * h), 0, w.len);
    } else if (Math.hypot(tx - p.x, tz - p.z) < LOOK + 0.8) {
      p._s = clamp(p._s + p._dir * Math.max(moved, 0.3 * speed * h), 0, w.len);
    }
    if ((p._dir > 0 && p._s >= w.len) || (p._dir < 0 && p._s <= 0)) this._arrive(p);
    if (p._stuck > 3) {
      p._stuck = 0;
      this._rejoin(p, false);
      p._dir = -p._dir;
    }
  }

  _updateFlee(p, h) {
    p._fleeT += h;
    let ax = p.x - p._fx;
    let az = p.z - p._fz;
    const d = Math.hypot(ax, az);
    if (d > 0.1) { ax /= d; az /= d; } else { ax = Math.sin(p.heading); az = -Math.cos(p.heading); }
    const moved = this._steer(p, p.x + ax * 10, p.z + az * 10, FLEE_SPEED, FLEE_TURN, h, p.heading);
    p.speed = moved / h;
    p._stuck = moved < 0.2 * FLEE_SPEED * h ? p._stuck + h : 0;
    if (p._stuck > 1) { p._stuck = 0; p._bias = -p._bias; } // cornered: try the other way round
    if (p._fleeT >= FLEE_MIN_TIME && d >= FLEE_CLEAR) this._rejoin(p, true);
  }

  _slide(p, h) {
    const v = Math.hypot(p._vx, p._vz);
    let moved = 0;
    if (v > 1e-6) {
      const nv = Math.max(0, v - SLIDE_DECEL * h);
      const avg = (v + nv) / 2;
      const nx = p.x + (p._vx / v) * avg * h;
      const nz = p.z + (p._vz / v) * avg * h;
      if (this._blocked(nx, nz)) { p._vx = 0; p._vz = 0; } else {
        p.x = nx;
        p.z = nz;
        if (this.world) p.y = this.world.heightAt(nx, nz);
        moved = avg * h;
        p._vx *= nv / v;
        p._vz *= nv / v;
      }
    }
    p.speed = moved / h;
  }

  _updateDown(p, h) {
    this._slide(p, h);
    p.downFor = Math.max(0, p.downFor - h);
    if (p.downFor > 0) return;
    if (p._hard) { p.state = GONE; p.speed = 0; return; }
    p.state = STAND;
    p._why = WHY_GETUP;
    p._timer = GET_UP;
  }

  /**
   * Knock someone over. A force below 1 staggers them: down for 6 to 12 s, then up (and away from `from`). A force of
   * 1 or more keeps them down for 30 s, after which they fade away ('gone') and are removed.
   * @param {number} id
   * @param {{from?: [number, number], force?: number, stagger?: boolean}} [hit] where the blow came from; they slide a little away from it
   * @returns {boolean} false if there is nobody with that id still about
   */
  hit(id, { from, force, stagger = false } = {}) {
    const p = this.peds.find((o) => o.id === id);
    if (!p || p.state === GONE) return false;
    const f = finite(force) ? Math.max(0, force) : 0.5;
    const hard = f >= 1;
    let dx = -Math.sin(p.heading);
    let dz = Math.cos(p.heading);
    if (Array.isArray(from) && finite(from[0]) && finite(from[1])) {
      const ex = p.x - from[0];
      const ez = p.z - from[1];
      const l = Math.hypot(ex, ez);
      if (l > 0.01) { dx = ex / l; dz = ez / l; }
      p._fx = from[0];
      p._fz = from[1];
      p._src = true;
    }
    const v0 = 1 + 2 * Math.min(f, 2);
    p._vx = dx * v0;
    p._vz = dz * v0;
    if (p.state === DOWN) {
      if (hard && !p._hard) { p._hard = true; p.downFor = HARD_DOWN; }
      return true;
    }
    this.witnessIncident(p, p._src ? p._fx : p.x, p._src ? p._fz : p.z);
    if (stagger && !hard) {
      p.state = STAND;
      p._why = WHY_STAGGER;
      p._timer = STAGGER_SECONDS;
      p._vx *= 0.68;
      p._vz *= 0.68;
      p.speed = 0;
      return true;
    }
    p.state = DOWN;
    p._why = WHY_NONE;
    p._hard = hard;
    p.downFor = hard ? HARD_DOWN : 6 + 6 * this.rng();
    p.speed = 0;
    return true;
  }

  /**
   * The crowd as compact plain arrays, one per person:
   * `[id, x, z, heading, state, [skin, top, bottom, hair], walkway, s, dir, timer, flags]` where `state` indexes
   * PED_STATES and the fields after `look` let another instance carry on the simulation (`walkway` -1 when off one).
   * @returns {Array<Array<number|number[]>>}
   */
  snapshot() {
    return this.peds.map((p) => {
      const timer = p.state === DOWN ? p.downFor : p.state === STAND ? p._timer : p.state === FLEE ? p._fleeT : p._walkFor;
      return [p.id, round(p.x, 100), round(p.z, 100), round(p.heading, 1000), STATE_INDEX[p.state], p.look.slice(),
        p._w, round(p._s, 100), p._dir, round(Math.max(0, timer), 100), (p._hard ? 1 : 0) | (p._why << 1) | (p.robbed ? 16 : 0) | ((p.remembers || 0) << 5) | (Math.ceil(p.memorySeconds || 0) << 12)];
    });
  }

  /**
   * Replace the crowd with a snapshot from `snapshot()` (for example from the previous room host). Malformed
   * entries, duplicate ids and people outside the world are skipped; at most `max` people are taken.
   * @param {Array} snap
   */
  applySnapshot(snap) {
    if (!Array.isArray(snap)) return;
    const out = [];
    const ids = new Set();
    for (const e of snap) {
      if (out.length >= this.max) break;
      if (!Array.isArray(e) || e.length < 6) continue;
      const [id, x, z, heading, state, look] = e;
      if (!Number.isInteger(id) || id <= 0 || ids.has(id) || !finite(x) || !finite(z) || !finite(heading)) continue;
      if (!Number.isInteger(state) || state < 0 || state >= PED_STATES.length) continue;
      if (!Array.isArray(look) || look.length !== 4 || !look.every((v, i) => Number.isInteger(v) && v >= 0 && v < LOOK_SIZES[i])) continue;
      if (this.world && !this.world.inBounds(x, z)) continue;
      const [wi, s, dir, timer, flags] = e.slice(6);
      const p = this._makePed(id, x, z, look.slice());
      p.heading = wrap(heading);
      p.state = PED_STATES[state];
      const t = finite(timer) ? clamp(timer, 0, 60) : 0;
      const fl = Number.isInteger(flags) ? flags : 0;
      p.robbed = (fl & 16) !== 0;
      p.remembers = (fl >> 5) & 127;
      p.memorySeconds = Math.min(90, (fl >> 12) & 127);
      const walkway = Number.isInteger(wi) ? this._ww[wi] : null;
      const sample = walkway && finite(s) ? this._at(walkway, clamp(s, 0, walkway.len), 0) : null;
      // Older clients can have different indices after the city acquires a new sidewalk.
      const followingWalkway = p.state === WALK || p.state === STAND;
      if (sample && (!followingWalkway || Math.hypot(x - sample.x, z - sample.z) < LINK_RANGE) && (dir === 1 || dir === -1)) {
        p._w = wi;
        p._s = clamp(s, 0, walkway.len);
        p._dir = dir;
        p._lat = p._latT = clamp((x - sample.x) * sample.nx + (z - sample.z) * sample.nz,
          -MAX_LAT - STEP_BACK_REACH, MAX_LAT + STEP_BACK_REACH);
      } else {
        this._rejoin(p, false);
        p.state = PED_STATES[state];
      }
      if (p.state === DOWN) {
        p._hard = (fl & 1) === 1;
        p.downFor = p._hard ? Math.min(t, HARD_DOWN) : Math.min(t, 12);
      } else if (p.state === STAND) {
        p._timer = Math.min(t, 12);
        const why = (fl >> 1) & 7;
        p._why = why === WHY_KERB || why === WHY_GETUP || why === WHY_STAGGER || why === WHY_CHAT || why === WHY_BROWSE
          ? why : WHY_PAUSE;
        if (why === WHY_BROWSE) p._watchHeading = this._shopHeading(p);
        if (why === WHY_CROSS && p._w >= 0) {
          const pending = this._ww[p._w].links[p._dir > 0 ? 1 : 0].find(link => this._ww[link >> 1].crossing);
          if (pending != null) {
            p._pending = pending;
            p._why = WHY_CROSS;
          }
        }
      } else if (p.state === FLEE) {
        p._fleeT = Math.min(t, FLEE_MIN_TIME);
        p._fx = x - 15 * Math.sin(p.heading);
        p._fz = z + 15 * Math.cos(p.heading);
        p._src = true;
      } else if (p.state === WALK) {
        p._walkFor = t > 0 ? t : 8;
      }
      ids.add(id);
      out.push(p);
    }
    if (this._parking) {
      const previous = new Map(this.peds.map(p => [p.id, p]));
      for (const p of out) {
        const old = previous.get(p.id);
        if (old && Math.hypot(old.x - p.x, old.z - p.z) < 4) {
          p.glance = old.glance;
          p.greeting = old.greeting;
          p._cool = old._cool;
          p._interest = old._interest;
          p._wave = old._wave;
          p._visitor = old._visitor;
        }
        if (p.state !== WALK || p._friend || p._pace >= 2 || p._walkFor > 30 || p.id % 4 === 0 ||
            !this._ww[p._w] || this._ww[p._w].crossing) continue;
        const q = out.find(o => o.id === p.id + 1 && o._pace < 2 && o.state === WALK && o._dir === p._dir &&
          o._w === p._w && o._walkFor === p._walkFor && Math.hypot(o.x - p.x, o.z - p.z) < 2.6);
        if (q) { p._friend = q.id; q._friend = p.id; }
      }
    }
    this.peds = out;
    for (const id of ids) if (id >= this._id) this._id = id + 1;
  }
}
