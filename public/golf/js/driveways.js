// Surveyed driveway and entry-walk surfaces. Stations run toward the building in world metres.
import * as THREE from 'three';
import { SURFACE } from './config.js';
import { buildingPavements, pavementStations } from './pavement.js';
export { pavementStations } from './pavement.js';
import { MAT } from './houses.js';
import { clearVerge } from './street-names.js';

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

// Project the entrance onto the nearby rendered curb to allow for modest road-width error.
function curbSlices(item, entrances) {
  const [ax, az] = item.a;
  const [bx, bz] = item.b;
  const length = Math.hypot(bx - ax, bz - az);
  if (length < 0.01) return [item];
  const tx = (bx - ax) / length;
  const tz = (bz - az) / length;
  const pieces = [];
  let cut = false;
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
      if (towardsCurb < -2.75 || towardsCurb > 0.9) continue;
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

function mailboxBesideApron(item, entrances, world) {
  const onApron = (x, z) => entrances.some(m => {
    const dx = x - m.x;
    const dz = z - m.z;
    const along = dx * m.dx + dz * m.dz;
    return along >= -0.3 && along <= 2 && Math.abs(dz * m.dx - dx * m.dz) < m.radius + 0.45;
  });
  if (!onApron(item.x, item.z)) return item;
  const dx = Math.cos(item.heading);
  const dz = Math.sin(item.heading);
  for (let distance = 0.5; distance <= 8; distance += 0.5) {
    for (const side of [-1, 1]) {
      const x = item.x + dx * distance * side;
      const z = item.z + dz * distance * side;
      if (!onApron(x, z) && clearVerge(world, x, z) && !world.treesNear?.(x, z, .55).length) {
        return { ...item, x, z };
      }
    }
  }
  return null;
}

export function planMeasuredDriveways(world, keyOf, streetItems, curbCuts = []) {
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
        surfaces.push([key, { type, a, b, material: finish.material, brickEdge: spec.brickEdge, id: building.id, ...(joints ? { joints } : {}), ...(herringbone ? { herringbone } : {}) }]);
      }
    }
  }
  if (!surfaces.length && !curbCuts.length) return;
  const openings = entrances.concat(curbCuts);
  const relocated = [];
  for (const [key, items] of streetItems) {
    streetItems.set(key, items.flatMap(item => {
      if (item.type === 'kerb') return curbSlices(item, openings);
      if (item.type !== 'mailbox') return [item];
      const mailbox = mailboxBesideApron(item, entrances, world);
      if (mailbox === item) return [item];
      if (mailbox) relocated.push([keyOf(mailbox.x, mailbox.z), mailbox]);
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

export function buildDrivewaySurface(buf, world, { a, b, type, material, brickEdge, joints, herringbone }) {
  const atHeight = ([x, z], lift = SURFACE_LIFT) => [x, world.heightAt(x, z) + lift, z];
  if (herringbone) {
    herringboneWalk(buf, a, b, atHeight, herringbone);
    return;
  }
  const color = COLORS[material];
  const finish = material === 'concrete' ? (type === 'entry-walk' ? MAT.WALK_SLAB : MAT.DRIVE_SLAB)
    : material === 'asphalt' ? MAT.ASPHALT : material === 'gravel' ? MAT.GRAVEL : MAT.PAVED;
  // Constant spacing in fractions of the width makes the stations share vertices
  // across the apron, including where it flares and crosses uneven ground.
  const crossSteps = a.crossSteps ?? 2;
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
