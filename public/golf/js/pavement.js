// Surveyed pavement cross-sections in world metres, ordered from one end of each strip.
import { pointInPolygon } from './world.js';

const mix = ([ax, az], [bx, bz], t) => [ax + (bx - ax) * t, az + (bz - az) * t];
const length = ([ax, az], [bx, bz]) => Math.hypot(bx - ax, bz - az);
const cross = (ax, az, bx, bz) => ax * bz - az * bx;

/** The portions of a curb line outside every surveyed driveway mouth on this road. */
export function curbRuns(a, b, offset, aprons) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const span = Math.hypot(dx, dz);
  if (!span) return [];
  const x = a[0] - (dz / span) * offset, z = a[1] + (dx / span) * offset;
  const events = [0, 1];
  for (const poly of aprons) {
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [px, pz] = poly[j];
      const vx = poly[i][0] - px, vz = poly[i][1] - pz;
      const det = cross(dx, dz, vx, vz);
      if (Math.abs(det) < 1e-8) continue;
      const along = cross(px - x, pz - z, vx, vz) / det;
      const edge = cross(px - x, pz - z, dx, dz) / det;
      if (along > 0 && along < 1 && edge >= 0 && edge <= 1) events.push(along);
    }
  }
  events.sort((u, v) => u - v);
  const runs = [];
  for (let i = 1; i < events.length; i++) {
    const start = events[i - 1], end = events[i];
    const middle = (start + end) / 2;
    if ((end - start) * span < 0.025 || aprons.some((poly) => pointInPolygon(x + middle * dx, z + middle * dz, poly))) continue;
    runs.push([mix(a, b, start), mix(a, b, end)]);
  }
  return runs;
}

/** Drape the strip over the same height field that walking and vehicle physics read. */
export function pavementFaces(sections, heightAt, lift, face) {
  const across = Math.max(1, Math.ceil(Math.max(...sections.map(([a, b]) => length(a, b)))));
  const row = ([a, b]) => Array.from({ length: across + 1 }, (_, i) => {
    const [x, z] = mix(a, b, i / across);
    return [x, heightAt(x, z) + lift, z];
  });
  let before = row(sections[0]);
  for (let s = 1; s < sections.length; s++) {
    const [a0, a1] = sections[s - 1];
    const [b0, b1] = sections[s];
    const along = Math.ceil(Math.max(length(a0, b0), length(a1, b1)));
    for (let i = 1; i <= along; i++) {
      const t = i / along;
      const after = row([mix(a0, b0, t), mix(a1, b1, t)]);
      for (let j = 0; j < across; j++) {
        const a = before[j], b = after[j], c = after[j + 1], d = before[j + 1];
        const up = cross(c[0] - a[0], c[2] - a[2], b[0] - a[0], b[2] - a[2]);
        const points = up > 0 ? [a, b, c, d] : [d, c, b, a];
        const u = 2 * j / across - 1, v = u + 2 / across; // -1..1 from one side to the other
        face(points, (i - 1) / along, t, up > 0 ? u : v, up > 0 ? v : u);
      }
      before = after;
    }
  }
}

const PAVING_MATERIALS = new Set(['concrete', 'asphalt', 'gravel', 'paved']);
const DETAIL_SPACING = 0.95;
const TERRAIN_CROSS_SPACING = 1.15;

const tracked = new WeakMap();
/**
 * A drive of two wheel tracks with lawn between them, as many older houses have. `tracks: { from, gap, width }`: a whole slab
 * for the first `from` metres from the street, then two strips `width` wide whose middles lie `gap` to either side.
 */
export function wheelTracks(spec) {
  if (tracked.has(spec)) return tracked.get(spec);
  const { path, widths, tracks: { from = 0, gap = .75, width = .6 } } = spec, slab = { path: [], widths: [] }, rest = [];
  let along = 0;
  path.forEach(([x, z], i) => {
    const [a, b] = path[i - 1] ?? [x, z], l = Math.hypot(x - a, z - b), t = (from - along) / (l || 1);
    if (i && along < from && along + l >= from) {
      const p = [a + (x - a) * t, b + (z - b) * t];
      slab.path.push(p); slab.widths.push(widths[i - 1] + (widths[i] - widths[i - 1]) * t); rest.push(p);
    }
    along += l;
    if (along < from || (!i && from > 0)) { slab.path.push([x, z]); slab.widths.push(widths[i]); } else if (!rest.length || Math.hypot(x - rest.at(-1)[0], z - rest.at(-1)[1]) > .2) rest.push([x, z]);
  });
  const beside = side => rest.map(([x, z], i) => {
    const a = rest[Math.max(0, i - 1)], b = rest[Math.min(rest.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [x - side * gap * (b[1] - a[1]) / l, z + side * gap * (b[0] - a[0]) / l];
  });
  const { tracks, ...plain } = spec, parts = [];
  if (slab.path.length > 1) parts.push({ ...plain, ...slab });
  if (rest.length > 1) for (const side of [-1, 1]) parts.push({ ...plain, path: beside(side), widths: rest.map(() => width), ...(parts.length ? { streetEntrance: false } : {}) });
  tracked.set(spec, parts);
  return parts;
}

/** Mapped vehicle approaches and pedestrian walks, shared by the surface map and renderer. */
export function buildingPavements(building) {
  const strips = [];
  const main = Array.isArray(building.driveways) ? building.driveways : [building.driveway];
  const driveways = main.flatMap(spec => spec ? [spec, ...(spec.branches ?? [])] : []);
  const walks = Array.isArray(building.entryWalks) ? building.entryWalks.slice() : [];
  if (building.entryWalk && !walks.some(w => w && w.path?.length === building.entryWalk.path?.length &&
      w.path?.every(([x, z], i) => x === building.entryWalk.path[i][0] && z === building.entryWalk.path[i][1]))) {
    walks.unshift(building.entryWalk);
  }
  for (const spec of driveways) if (spec) strips.push(...(spec.tracks ? wheelTracks(spec).map(part => ['driveway', part, .4]) : [['driveway', spec, 1.6]]));
  for (const spec of walks) if (spec) strips.push(['entry-walk', spec, 0.65]);
  return strips;
}

export function pavementStations(spec, minWidth) {
  if (!spec || !PAVING_MATERIALS.has(spec.material)) return [];
  const { path, widths } = spec;
  if (!Array.isArray(path) || path.length < 2 || path.length > 12 || !Array.isArray(widths) || widths.length !== path.length) return [];
  if (path.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite))) return [];
  // A shared garage apron can span two full-width bays, and the forecourt of a farm shop or a warehouse 23 m; the longest drive traced is 70 m.
  if (widths.some(width => !Number.isFinite(width) || width < minWidth || width > 24)) return [];
  const segments = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
  if (segments.some(length => length < 0.18) || segments.reduce((sum, length) => sum + length, 0) > 80) return [];

  const stations = [];
  let along = 0;
  for (let i = 0; i < segments.length; i++) {
    const [ax, az] = path[i];
    const [bx, bz] = path[i + 1];
    const length = segments[i];
    const stepCount = Math.ceil(length / DETAIL_SPACING);
    for (let j = 0; j < stepCount; j++) {
      const t = j / stepCount;
      stations.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, width: widths[i] + (widths[i + 1] - widths[i]) * t, along: along + t * length });
    }
    along += length;
  }
  const [x, z] = path.at(-1);
  stations.push({ x, z, width: widths.at(-1), along });
  const crossSteps = 2 * Math.max(1, Math.ceil(Math.max(...widths) / (2 * TERRAIN_CROSS_SPACING)));
  return stations.map((station, i) => {
    const a = stations[Math.max(0, i - 1)];
    const b = stations[Math.min(stations.length - 1, i + 1)];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    return { ...station, crossSteps, nx: (a.z - b.z) / length || 0, nz: (b.x - a.x) / length || 0 };
  });
}
