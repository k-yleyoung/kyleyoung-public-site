// Surveyed driveway and entry-walk surfaces. Stations run toward the building in world metres.
import * as THREE from 'three';
import { SURFACE } from './config.js';
import { buildingPavements, curbRuns, pavementStations } from './pavement.js';
export { pavementStations } from './pavement.js';
import { MAT } from './houses.js';
import { clearVerge } from './street-names.js';
import { streetEdge } from './drive-direction.js';

const COLORS = Object.fromEntries(Object.entries({
  // Gravel is pale crushed limestone in the 2026 captures (photos 1662, 2744, 2892), close to the concrete.
  concrete: 0xbdb7aa, asphalt: 0x6d6c65, gravel: 0xc0b8a6, paved: 0xa9a498,
}).map(([material, color]) => [material, new THREE.Color(color).toArray()]));
const HERRINGBONE_CLAY = new THREE.Color(0xad9e8b).toArray();
const HERRINGBONE_CHARCOAL = new THREE.Color(0x686964).toArray();
const PAVER_JOINT = new THREE.Color(0x686054).toArray();
const SURFACE_LIFT = 0.038;
const BRICK_EDGE_WIDTH = 0.17;
const BRICK_EDGE = new THREE.Color(0x9c6457).toArray();

const lerp = (a, b, t) => a + (b - a) * t;
const offset = (p, fraction) => [p.x + p.nx * p.width * fraction, p.z + p.nz * p.width * fraction];

/** The entrances whose square reaches a kerb's, in their own order: the town has thousands of both. */
function entrancesNear(entrances) {
  const reach = m => m.radius * 2;
  const grid = new Map(), widest = entrances.reduce((most, m) => Math.max(most, reach(m)), 0);
  entrances.forEach((m, i) => {
    const key = Math.floor(m.x / CELL) * 100003 + Math.floor(m.z / CELL), list = grid.get(key);
    if (list) list.push(i); else grid.set(key, [i]);
  });
  return (x, z, room) => {
    const found = [], far = room + widest;
    for (let i = Math.floor((x - far) / CELL); i <= Math.floor((x + far) / CELL); i++) {
      for (let j = Math.floor((z - far) / CELL); j <= Math.floor((z + far) / CELL); j++) {
        const list = grid.get(i * 100003 + j);
        if (list) for (const n of list) found.push(n);
      }
    }
    return found.sort((a, b) => a - b).map(n => entrances[n]);
  };
}

// Project the entrance onto the nearby rendered curb to allow for modest road-width error.
function curbSlices(item, near) {
  const [ax, az] = item.a;
  const [bx, bz] = item.b;
  const length = Math.hypot(bx - ax, bz - az);
  if (length < 0.01) return [item];
  const tx = (bx - ax) / length;
  const tz = (bz - az) / length;
  const pieces = [];
  let cut = false;
  const entrances = near(item.x, item.z, item.half * 2 + length);
  if (!entrances.length) return [item];
  for (const side of item.sides ?? [-1, 1]) {
    const x0 = ax - tz * item.half * side;
    const z0 = az + tx * item.half * side;
    const gaps = [];
    for (const m of entrances) {
      // The driveway must head across the kerb and on to the verge at this side of this road.
      if (Math.abs(m.x - item.x) + Math.abs(m.z - item.z) > item.half * 2 + m.radius * 2 + length) continue;
      const approach = -m.dx * tz + m.dz * tx;
      if (approach * side < 0.46) continue;
      const x = m.x - x0;
      const z = m.z - z0;
      const away = x * -tz + z * tx;
      const towardsCurb = -away / approach;
      if (towardsCurb < -2.75 || towardsCurb > Math.max(2.75, item.half * 2)) continue; // a drive may begin anywhere in the roadway
      const from = (x + m.dx * towardsCurb) * tx + (z + m.dz * towardsCurb) * tz;
      const span = m.radius / Math.max(Math.abs(approach), 0.67);
      if (from + span <= 0 || from - span >= length) continue;
      gaps.push([Math.max(0, (from - span) / length), Math.min(1, (from + span) / length)]);
    }
    cut ||= gaps.length > 0;
    const append = (from, to) => {
      if (to - from < 0.018) return;
      const a = [lerp(ax, bx, from), lerp(az, bz, from)];
      const b = [lerp(ax, bx, to), lerp(az, bz, to)];
      pieces.push({ ...item, a, b, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, sides: [side] });
    };
    let from = 0;
    for (const [start, end] of gaps.sort((a, b) => a[0] - b[0])) {
      append(from, start);
      from = Math.max(from, end);
    }
    append(from, 1);
  }
  return cut ? pieces : [item];
}

// What stands on the verge on a post of its own; a mailbox that moves keeps clear of it.
const POSTS = new Set(['pole', 'steel-pole', 'light', 'hydrant', 'mailbox', 'stop', 'stop-fixture', 'road-sign', 'street-name', 'signal']);
const POST_GAP = 0.9;

function mailboxBesideApron(item, entrances, world, posts) {
  const onApron = (x, z) => entrances.some(m => {
    const dx = x - m.x;
    const dz = z - m.z;
    const along = dx * m.dx + dz * m.dz;
    return along >= -1.5 && along <= 2 && // the strip between the mouth and the road is the way in as well
      Math.abs(dz * m.dx - dx * m.dz) < m.radius + 0.45;
  });
  if (!onApron(item.x, item.z)) return item;
  const dx = Math.cos(item.heading);
  const dz = Math.sin(item.heading);
  const near = posts.filter(p => p !== item && Math.abs(p.x - item.x) < 9 && Math.abs(p.z - item.z) < 9);
  for (let distance = 0.5; distance <= 8; distance += 0.5) {
    for (const side of [-1, 1]) {
      const x = item.x + dx * distance * side;
      const z = item.z + dz * distance * side;
      if (!onApron(x, z) && clearVerge(world, x, z) && !world.treesNear?.(x, z, .55).length && !near.some(p => Math.hypot(p.x - x, p.z - z) < POST_GAP)) {
        return { ...item, x, z };
      }
    }
  }
  return null;
}

const BANK_GRADE = 0.14; // rise over run
const RAMPS = new Set([656, 789695589, 300504838]); // smooth all the way up in photos 1010, 4562 and 3106
const STEP_RISE = 0.17;

// How far past the kerb line to look for paving that a car can roll onto, in metres.
const BEYOND_KERB = 0.4;
const CELL = 16;
const NONE = [];

/** The parts of a kerb line that lie beyond the edge of every street: the street's own kerb runs along that edge. */
function outsideStreet(a, b, inStreet) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .25)), at = i => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)], runs = [];
  let from = -1;
  for (let i = 0; i <= n; i++) {
    const out = i < n && inStreet(at(i + .5)) > BEYOND_KERB;
    if (out && from < 0) from = i;
    if (!out && from >= 0) { runs.push([at(from), at(i)]); from = -1; }
  }
  return runs;
}

/**
 * Traced lots and parking lanes (paving-survey.js) meet the street flush: the kerb stops where they begin. A lane
 * carries the kerb along its own outer edge instead, open at every drive and lot behind it.
 */
function openKerbs(course, keyOf, streetItems) {
  const rows = (course.features?.surveyedPavement ?? []).filter(row => row.driveable && row.source === 'paving-survey');
  if (!rows.length) return;
  const lots = new Map();
  const box = poly => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    return [[x0, z0], [x1, z1]];
  };
  const put = (grid, poly, value) => {
    const [[x0, z0], [x1, z1]] = box(poly);
    for (let i = Math.floor((x0 - 1) / CELL); i <= Math.floor((x1 + 1) / CELL); i++) {
      for (let j = Math.floor((z0 - 1) / CELL); j <= Math.floor((z1 + 1) / CELL); j++) {
        const key = i * 100003 + j;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(value);
      }
    }
  };
  const near = (grid, a, b, reach) => {
    let found = null; // most kerbs have no lot beside them
    for (let i = Math.floor((Math.min(a[0], b[0]) - reach) / CELL); i <= Math.floor((Math.max(a[0], b[0]) + reach) / CELL); i++) {
      for (let j = Math.floor((Math.min(a[1], b[1]) - reach) / CELL); j <= Math.floor((Math.max(a[1], b[1]) + reach) / CELL); j++) {
        const here = grid.get(i * 100003 + j);
        if (here) for (const value of here) (found ??= new Set()).add(value);
      }
    }
    return found ? [...found] : NONE;
  };
  for (const row of rows) put(lots, row.poly, row);
  const kerbed = new Set();
  for (const [key, items] of streetItems) {
    const besides = items.map(item => item.type === 'kerb' && item.half > 0 ? near(lots, item.a, item.b, item.half + 1) : NONE);
    if (besides.every(beside => !beside.length)) continue; // a tile without such a lot keeps its list
    streetItems.set(key, items.flatMap((item, at) => {
      const beside = besides[at];
      if (!beside.length) return [item];
      const whole = Math.hypot(item.b[0] - item.a[0], item.b[1] - item.a[1]);
      const sides = item.sides ?? [-1, 1], polys = beside.map(row => row.poly);
      const cuts = sides.map(side => curbRuns(item.a, item.b, (item.half + BEYOND_KERB) * side, polys));
      const isWhole = runs => runs.length === 1 && Math.hypot(runs[0][1][0] - runs[0][0][0], runs[0][1][1] - runs[0][0][1]) > whole - 0.03;
      if (cuts.every(isWhole)) return [item];
      return sides.flatMap((side, k) => {
        const runs = cuts[k];
        if (isWhole(runs)) return [{ ...item, sides: [side] }];
        for (const row of beside) if (row.lane) kerbed.add(row);
        return runs.map(([a, b]) => ({ ...item, a, b, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, sides: [side] }));
      });
    }));
  }
  if (!kerbed.size) return;
  const drives = new Map(), lanes = new Map();
  for (const row of kerbed) put(lanes, row.poly, row);
  for (const building of course.buildings ?? []) {
    for (const [type, spec, minWidth] of buildingPavements(building)) {
      if (type !== 'driveway' || !spec.path?.length || !Array.isArray(spec.widths)) continue;
      // Only the drives beside such a lane matter, one in a few dozen.
      const [low, high] = box(spec.path);
      if (!near(lanes, low, high, 1 + Math.max(...spec.widths) / 2).length) continue;
      const stations = pavementStations(spec, minWidth);
      if (!stations.length) continue;
      const edge = side => stations.map(p => [p.x + side * p.nx * p.width / 2, p.z + side * p.nz * p.width / 2]);
      const poly = [...edge(-1), ...edge(1).reverse()];
      put(drives, poly, poly);
    }
  }
  const older = (course.features?.surveyedPavement ?? []).filter(row => row.driveable && row.source !== 'paving-survey');
  for (const row of older) put(drives, row.poly, row.poly);
  const inStreet = streetEdge(course.roads);
  for (const row of kerbed) {
    const { outer, side } = row.lane, inner = row.poly.slice(0, outer.length);
    // A strip that is deeper in one place than in another is a yard in front of a building, flush with the grass
    // (photo 726); a parking lane keeps its depth. The ends may be cut slantwise.
    const depths = outer.slice(1, -1).map(inStreet);
    if (depths.length > 1 && Math.max(...depths) - Math.min(...depths) > 1.2) continue;
    // Along the outer edge, then across both ends where the lane steps back to the street.
    const lines = [...outer.slice(1).map((b, i) => [outer[i], b, side]),
      [inner[0], outer[0], side], [inner.at(-1), outer.at(-1), -side]];
    for (const [a, b, out] of lines) {
      const open = [...near(lots, a, b, 1).filter(other => other !== row).map(other => other.poly), ...near(drives, a, b, 1)];
      for (const [from, to] of curbRuns(a, b, BEYOND_KERB * out, open).flatMap(([p, q]) => outsideStreet(p, q, inStreet))) {
        const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 4));
        for (let i = 0; i < steps; i++) {
          const p = [lerp(from[0], to[0], i / steps), lerp(from[1], to[1], i / steps)];
          const q = [lerp(from[0], to[0], (i + 1) / steps), lerp(from[1], to[1], (i + 1) / steps)];
          const x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2, key = keyOf(x, z);
          if (key == null || Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.25) continue;
          if (!streetItems.has(key)) streetItems.set(key, []);
          streetItems.get(key).push({ type: 'kerb', half: 0, a: p, b: q, x, z, sides: [out] });
        }
      }
    }
  }
}

/**
 * A drive or a walk of one building. There are 14,000 in town, so nothing is kept that can be worked out again: the
 * stations are made when the strip is drawn, and its pieces (one per metre, in the list of their tile) only say where they lie.
 */
class Strip {
  constructor(type, spec, minWidth, finish, joints, herringbone, id) {
    Object.assign(this, { type, spec, minWidth, material: finish.material, joints, herringbone, brickEdge: spec.brickEdge, id });
    // A plain strip is drawn in even runs (evenRuns); seams, brick edges, pavers and steps are laid metre by metre.
    this.plain = !joints && !herringbone && !spec.brickEdge;
    this.keys = this.ends = this.steps = null;
    this.columns = 0;
  }
  get stations() {
    if (Strip.last !== this) { Strip.last = this; Strip.lastStations = pavementStations(this.spec, this.minWidth); }
    return Strip.lastStations;
  }
}

class Piece {
  constructor(strip, at) { this.type = strip.type; this.strip = strip; this.at = at; }
  get a() { return this.strip.stations[this.at]; }
  get b() { return this.strip.stations[this.at + 1]; }
  get id() { return this.strip.id; }
  get material() { return this.strip.material; }
  get brickEdge() { return this.strip.brickEdge; }
  get joints() { return this.strip.joints; }
  get herringbone() { return this.strip.herringbone; }
  get steps() { return this.strip.steps?.has(this.at); }
}

export function planMeasuredDriveways(world, keyOf, streetItems, curbCuts = []) {
  openKerbs(world.course, keyOf, streetItems);
  const entrances = [];
  const surfaces = [];
  for (const building of world.course.buildings ?? []) {
    for (const [type, spec, minWidth] of buildingPavements(building)) {
      const stations = pavementStations(spec, minWidth);
      if (stations.length < 2) continue;
      // A photo can establish finish and slab seams independently of the surveyed path.
      const finish = type === 'driveway' && spec === building.driveway ? building.drivewayFinish ?? spec : spec;
      const joints = type === 'driveway' && finish.material === 'concrete' ? finish.joints : null;
      const herringbone = type === 'entry-walk' && spec.material === 'paved' && spec.finish === 'herringbone'
        ? { length: stations.at(-1).along, inlay: spec.inlay } : null;
      const strip = new Strip(type, spec, minWidth, finish, joints, herringbone, building.id);
      if (strip.plain) strip.keys = Array(stations.length - 1).fill(null);
      for (let i = 1; i < stations.length; i++) {
        const a = stations[i - 1];
        const b = stations[i];
        const x = (a.x + b.x) / 2;
        const z = (a.z + b.z) / 2;
        if (world.buildingAt(x, z) || world.surfaceAt(x, z) === SURFACE.WATER) continue;
        const key = keyOf(x, z);
        if (key == null) continue;
        if (type === 'driveway') {
          if (i === 1 && spec.streetEntrance !== false) {
            entrances.push({ x: a.x, z: a.z, radius: a.width / 2 + 0.10, dx: a.nz, dz: -a.nx });
          }
          if (spec.through === true && i === stations.length - 1) {
            entrances.push({ x: b.x, z: b.z, radius: b.width / 2 + 0.10, dx: -b.nz, dz: b.nx });
          }
        }
        // A walk that climbs the bank behind the sidewalk does it in steps (photos 4692, 4693, 4701, and most of the 64 others looked at).
        const steps = type === 'entry-walk' && spec.material === 'concrete' && !RAMPS.has(building.id)
          && Math.abs(world.heightAt(b.x, b.z) - world.heightAt(a.x, a.z)) > BANK_GRADE * (b.along - a.along);
        if (steps) (strip.steps ??= new Set()).add(i - 1);
        else if (strip.plain) strip.keys[i - 1] = key;
        surfaces.push([key, new Piece(strip, i - 1)]);
      }
    }
  }
  if (!surfaces.length && !curbCuts.length) return;
  const openings = entrancesNear(entrances.concat(curbCuts)), mouths = entrancesNear(entrances);
  const relocated = [], posts = [...streetItems.values()].flat().filter(item => POSTS.has(item.type));
  for (const [key, items] of streetItems) {
    streetItems.set(key, items.flatMap(item => {
      if (item.type === 'kerb') return curbSlices(item, openings);
      if (item.type !== 'mailbox') return [item];
      const mailbox = mailboxBesideApron(item, mouths(item.x, item.z, 16), world, posts);
      if (mailbox === item) return [item];
      if (mailbox) {
        relocated.push([keyOf(mailbox.x, mailbox.z), mailbox]);
        posts.push(mailbox);
      }
      return [];
    }));
  }
  for (const [key, item] of [...surfaces, ...relocated]) {
    if (key == null) continue;
    if (!streetItems.has(key)) streetItems.set(key, []);
    streetItems.get(key).push(item);
  }
}

function clipPavers(points, axis, limit, sign) {
  const result = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i], q = points[(i + 1) % points.length];
    const lo = sign * (p[axis] - limit), hi = sign * (q[axis] - limit);
    if (lo >= 0) result.push(p);
    if ((lo >= 0) !== (hi >= 0)) {
      const t = lo / (lo - hi);
      result.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]);
    }
  }
  return result;
}

function herringboneWalk(buf, a, b, atHeight, { length, inlay }) {
  const half = Math.min(a.width, b.width) / 2;
  const border = Math.min(0.184, half * 0.4, length * 0.18);
  const short = 0.103, gap = 0.003;
  const rectangle = (left, right, start, end) => [[left, start], [right, start], [right, end], [left, end]];
  const depth = b.along - a.along;
  const point = ([x, step]) => {
    const from = offset(a, x / (2 * half)), to = offset(b, x / (2 * half));
    const t = (step - a.along) / depth;
    return [lerp(from[0], to[0], t), lerp(from[1], to[1], t)];
  };
  const lay = (ring, colour, lift = SURFACE_LIFT + 0.009) => {
    if (ring.length >= 3) buf.face(ring.map(p => atHeight(point(p), lift)), colour, MAT.WALK_SLAB, ring);
  };
  const tint = (colour, i, j) => {
    const shift = ((Math.imul(i + 311, 25387) ^ Math.imul(j + 719, 92717)) >>> 0) % 29;
    return colour.map(channel => channel * (0.88 + shift * 0.009));
  };
  const paves = Array.isArray(inlay?.segments) ? inlay.segments.filter(segment =>
    Array.isArray(segment) && segment.length === 2 && segment.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) : [];
  const stroke = Number.isFinite(inlay?.width) ? Math.max(0.01, inlay.width / 2) : 0.15;
  const inStroke = ([x, y]) => paves.some(([[ax, ay], [bx, by]]) => {
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - ax - t * dx, y - ay - t * dy) <= stroke;
  });
  // The joints share the same ground surface as the path.
  lay(rectangle(-half, half, a.along, b.along), PAVER_JOINT, SURFACE_LIFT);
  const lower = Math.max(border, a.along), upper = Math.min(length - border, b.along);
  const edge = half - border;
  if (upper > lower) {
    const rotate = ([x, z]) => [(x + z) * Math.SQRT1_2, (z - x) * Math.SQRT1_2];
    const unrotate = ([x, z]) => [(x - z) * Math.SQRT1_2, (x + z) * Math.SQRT1_2];
    const corners = rectangle(-edge, edge, lower, upper).map(rotate);
    const range = axis => [Math.floor(Math.min(...corners.map(p => p[axis])) / short) - 1,
      Math.ceil(Math.max(...corners.map(p => p[axis])) / short)];
    const [x0, x1] = range(0), [z0, z1] = range(1);
    for (let i = x0; i < x1; i++) for (let j = z0; j < z1; j++) {
      // Two perpendicular bricks repeat across each four-unit diagonal band.
      const band = ((i - j) % 4 + 4) % 4;
      if (band !== 0 && band !== 3) continue;
      const wide = band === 0 ? 2 : 1, long = band === 3 ? 2 : 1;
      let ring = rectangle(i * short + gap, (i + wide) * short - gap, j * short + gap, (j + long) * short - gap).map(unrotate);
      for (const [axis, limit, sign] of [[0, -edge, 1], [0, edge, -1], [1, lower, 1], [1, upper, -1]]) {
        ring = clipPavers(ring, axis, limit, sign);
      }
      const center = unrotate([(i + wide / 2) * short, (j + long / 2) * short]);
      lay(ring, tint(inStroke(center) ? HERRINGBONE_CHARCOAL : HERRINGBONE_CLAY, i, j));
    }
    for (let n = Math.floor(lower / short); n * short < upper; n++) {
      const start = Math.max(lower, n * short + gap), end = Math.min(upper, (n + 1) * short - gap);
      if (start >= end) continue;
      lay(rectangle(-half + gap, -edge - gap, start, end), tint(HERRINGBONE_CHARCOAL, n, 1));
      lay(rectangle(edge + gap, half - gap, start, end), tint(HERRINGBONE_CHARCOAL, n, 3));
    }
  }
  // A straight charcoal course closes each end of the walk.
  for (const [start, end] of [[a.along, Math.min(b.along, border - gap)],
    [Math.max(a.along, length - border + gap), b.along]]) {
    if (end <= start) continue;
    const columns = Math.ceil(2 * half / short), pitch = (2 * half) / columns;
    for (let i = 0; i < columns; i++) {
      const left = -half + i * pitch;
      lay(rectangle(left + gap, left + pitch - gap, start, end), tint(HERRINGBONE_CHARCOAL, i, Math.round(start)));
    }
  }
}

/** Concrete steps between two stations: level treads as high as the ground at their upper edge, closed at the front and sides. */
function bankSteps(buf, world, a, b) {
  const ground = p => world.heightAt(p.x, p.z), climb = ground(b) - ground(a);
  const [low, high] = climb > 0 ? [a, b] : [b, a];
  const count = Math.max(1, Math.ceil(Math.abs(climb) / STEP_RISE));
  const mirror = low === a ? 1 : -1;
  const edge = t => [-0.5, 0.5].map(side => {
    const p = offset(low, side * mirror), q = offset(high, side * mirror);
    return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
  });
  const color = COLORS.concrete, dark = color.map(c => c * 0.8);
  let floor = ground(low);
  for (let i = 0; i < count; i++) {
    const [l0, r0] = edge(i / count), [l1, r1] = edge((i + 1) / count);
    const top = lerp(ground(low), ground(high), (i + 1) / count) + SURFACE_LIFT;
    const at = ([x, z], y) => [x, y, z], sink = floor - 0.12;
    const run = Math.hypot(l1[0] - l0[0], l1[1] - l0[1]), wide = Math.hypot(r0[0] - l0[0], r0[1] - l0[1]);
    // The stations' left and right run with the path, so the winding holds whichever way the bank falls.
    buf.face([at(l0, top), at(r0, top), at(r1, top), at(l1, top)], color, MAT.CONCRETE, [[0, 0], [wide, 0], [wide, run], [0, run]]);
    buf.face([at(l0, sink), at(r0, sink), at(r0, top), at(l0, top)], dark, MAT.CONCRETE, [[0, 0], [wide, 0], [wide, 0.2], [0, 0.2]]);
    buf.face([at(l1, sink), at(l0, sink), at(l0, top), at(l1, top)], dark, MAT.CONCRETE, [[0, 0], [run, 0], [run, 0.2], [0, 0.2]]);
    buf.face([at(r0, sink), at(r1, sink), at(r1, top), at(r0, top)], dark, MAT.CONCRETE, [[0, 0], [run, 0], [run, 0.2], [0, 0.2]]);
    floor = top - SURFACE_LIFT;
  }
}

const SNUG = 0.005; // m: how far one even run may pass over or under the ground that was measured every metre
const RUN = 12; // m

/**
 * Where a plain strip of paving needs an edge. Stations stand every metre along it and across it, to find the bends of
 * the ground; most of them lie on the straight line between their neighbours. `ends[i]` is the station where the run
 * that starts with segment i ends, 0 for a segment inside a run; `columns` is the same all along, so that runs meet
 * corner to corner. Worked out when the first of its segments is drawn.
 */
function evenRuns(world, strip) {
  const { stations, keys } = strip, n = stations[0].crossSteps, last = stations.length - 1;
  const height = stations.map(s => Array.from({ length: n + 1 }, (_, c) => world.heightAt(...offset(s, c / n - 0.5))));
  const level = (row, step) => {
    for (let c = 0; c < n; c++) {
      const from = c - c % step;
      if (Math.abs(row[c] - lerp(row[from], row[from + step], (c - from) / step)) > SNUG) return false;
    }
    return true;
  };
  // Without a middle edge the pattern would bend where the strip gets wider.
  const steady = stations.every((s, i) => !i || Math.abs(s.width - stations[i - 1].width) < 0.04);
  strip.columns = n;
  for (let k = steady ? 1 : 2; k < n; k++) if (n % k === 0 && (k === 1 || k % 2 === 0) && height.every(row => level(row, n / k))) { strip.columns = k; break; }
  const step = n / strip.columns;
  const even = (from, to) => {
    const a = stations[from], b = stations[to], length = b.along - a.along;
    if (length > RUN || Math.abs(a.width - b.width) > 0.04) return false;
    for (let c = 0; c < n; c += step) { // a twisted face bends along its diagonal
      if (Math.abs(height[from][c] + height[to][c + step] - height[from][c + step] - height[to][c]) > 4 * SNUG) return false;
    }
    for (let i = from + 1; i < to; i++) {
      const t = (stations[i].along - a.along) / length;
      for (const side of [-0.5, 0.5]) {
        const p = offset(a, side), q = offset(b, side), at = offset(stations[i], side);
        if (Math.abs(lerp(p[0], q[0], t) - at[0]) > 0.01 || Math.abs(lerp(p[1], q[1], t) - at[1]) > 0.01) return false;
      }
      for (let c = 0; c <= n; c += step) if (Math.abs(lerp(height[from][c], height[to][c], t) - height[i][c]) > SNUG) return false;
    }
    return true;
  };
  const ends = new Uint8Array(last);
  for (let from = 0, to; from < last; from = to) {
    to = from + 1;
    if (keys[from] == null) continue;
    while (to < last && keys[to] === keys[from] && even(from, to + 1)) to++;
    ends[from] = to;
  }
  strip.ends = ends;
  strip.keys = null;
}

export function buildDrivewaySurface(buf, world, { a, b, type, material, brickEdge, joints, herringbone, steps, strip, at }) {
  const atHeight = ([x, z], lift = SURFACE_LIFT) => [x, world.heightAt(x, z) + lift, z];
  if (steps) {
    bankSteps(buf, world, a, b);
    return;
  }
  if (herringbone) {
    herringboneWalk(buf, a, b, atHeight, herringbone);
    return;
  }
  const color = COLORS[material];
  const finish = material === 'concrete' ? (type === 'entry-walk' ? MAT.WALK_SLAB : MAT.DRIVE_SLAB)
    : material === 'asphalt' ? MAT.ASPHALT : material === 'gravel' ? MAT.GRAVEL : MAT.PAVED;
  // Constant spacing in fractions of the width makes the stations share vertices
  // across the apron, including where it flares and crosses uneven ground.
  let crossSteps = a.crossSteps ?? 2;
  if (strip?.plain) {
    if (!strip.ends) evenRuns(world, strip);
    if (!strip.ends[at]) return; // drawn with the segment its run starts at
    crossSteps = strip.columns;
    b = strip.stations[strip.ends[at]];
  }
  for (let i = 0; i < crossSteps; i++) {
    const left = i / crossSteps - 0.5;
    const right = (i + 1) / crossSteps - 0.5;
    const points = [offset(a, left), offset(a, right), offset(b, right), offset(b, left)].map(p => atHeight(p));
    const uv = [[2 * left, a.along], [2 * right, a.along], [2 * right, b.along], [2 * left, b.along]];
    buf.face(points, color, finish, uv);
  }
  if (brickEdge === 'left' || brickEdge === 'right') {
    const side = brickEdge === 'left' ? -1 : 1;
    const edge = side / 2;
    const outside = station => edge + side * BRICK_EDGE_WIDTH / station.width;
    const span = [offset(a, edge), offset(a, outside(a)), offset(b, outside(b)), offset(b, edge)];
    const uv = [[a.along, 0], [a.along, BRICK_EDGE_WIDTH], [b.along, BRICK_EDGE_WIDTH], [b.along, 0]];
    buf.face((side < 0 ? span.reverse() : span).map(p => atHeight(p)), BRICK_EDGE, MAT.BRICK, side < 0 ? uv.reverse() : uv);
  }
  if (!joints) return;
  const jointColor = color.map(c => c * 0.70);
  const joint = points => buf.face(points.map(p => atHeight(p, SURFACE_LIFT + 0.009)), jointColor, MAT.PLAIN);
  const half = 0.021;
  if (joints.longitudinal === true) {
    joint([offset(a, -half / a.width), offset(a, half / a.width),
      offset(b, half / b.width), offset(b, -half / b.width)]);
  }
  const section = b.along - a.along;
  const pointAt = (s, across) => {
    const [ax, az] = offset(a, across);
    const [bx, bz] = offset(b, across);
    return [lerp(ax, bx, s), lerp(az, bz, s)];
  };
  for (const distance of Array.isArray(joints.transverse) ? joints.transverse : []) {
    if (!Number.isFinite(distance) || distance + half <= a.along || distance - half >= b.along) continue;
    const start = Math.max(0, (distance - half - a.along) / section);
    const end = Math.min(1, (distance + half - a.along) / section);
    for (let i = 0; i < crossSteps; i++) {
      const left = i / crossSteps - 0.5;
      const right = (i + 1) / crossSteps - 0.5;
      joint([pointAt(start, left), pointAt(start, right), pointAt(end, right), pointAt(end, left)]);
    }
  }
}
