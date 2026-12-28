// Wooden distribution lines along Chillicothe's streets: where the pole lines run (planUtilityLines, from
// the photo survey in utility-survey.js) and what a pole, its hardware and its wires look like
// (buildWoodPole). Every pole is an ordinary street item ({ type: 'pole' }), so the poles, wires, guys and
// service drops of a tile merge into that tile's street mesh (one draw call) and fall with the pole when a
// car knocks it down (destruct-fixtures.js rebuilds the item without `prev` to separate its wires).
//
// Pole item fields read here: x, z, heading (along the line), prev (pole the wires come from),
//   profile 'arm' (crossarm, three primaries) | 'pin' (one primary on a top pin) | 'low' (a pole of 8 m: one wire
//   on top, the secondary and the telephone line close below it), height (m above grade),
//   tone (0..1 timber shade), lean [x, z] (m of lean per m of height), toRoad [x, z] (unit, pole -> street
//   centre) and reach (m), transformer (true, or 1/-1 for the fitted poles' side along the line),
//   guy [x, z] (unit, anchor direction), drops [[x, y, z, nx, nz, head], ...] (service drops: the end of the
//   wire at a house's mast, the wall's outward direction and the top of its weatherhead, service-drops.js),
//   comm (false: no telephone/cable line), detail 'service loops'.
import * as THREE from 'three';
import { SURFACE } from './config.js';
import { MAT, frontOf } from './houses.js';
import { planServiceEntry, setServiceEntry } from './service-drops.js';
import { CLEAR_VIEWS, NO_LINE_AREAS, NO_STREET_POLES, UTILITY_SURVEY } from './utility-survey.js';

/** Streets that can carry a pole line. Trunk highways, links and service drives do not get one here. */
export const LINE_ROADS = new Set(['residential', 'tertiary', 'tertiary_link', 'unclassified', 'living_street',
  'secondary', 'secondary_link', 'primary', 'primary_link']);

const COMPASS = {
  N: [0, -1], NE: [Math.SQRT1_2, -Math.SQRT1_2], E: [1, 0], SE: [Math.SQRT1_2, Math.SQRT1_2],
  S: [0, 1], SW: [-Math.SQRT1_2, Math.SQRT1_2], W: [-1, 0], NW: [-Math.SQRT1_2, -Math.SQRT1_2],
};
const SPACING = 40; // m between poles (residential spans in the photos: 35-45 m)
const MAX_SPAN = 62;
const BARE = 25; // m kept free of planned poles around a photo without one
const ROAD_REACH = 150; // a photo settles its own street this far either way
const ZONE_REACH = 450; // unsurveyed streets follow the photos within this radius
const OFFSETS = [1.5, 2.6, 3.5, 1.0]; // m beyond the carriageway edge, tried in order

const _c = new THREE.Color();
const lin = hex => { _c.set(hex); return [_c.r, _c.g, _c.b]; };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// Weathered pine, grey with an olive cast where it has stood longest (photos 153, 4229, 2554, 1209), down to
// the browner newer poles (2783, 63, 1086). The old single brown read purple under the blue skylight.
const TIMBER = [lin('#8f897a'), lin('#837c6c'), lin('#786f5f'), lin('#6c6152')];
const ARM = lin('#7e7767');
const INSULATOR = lin('#a7aea8');
const HARDWARE = lin('#7c807d');
const CAN = lin('#8d9493');
const GUY = lin('#8a8e8e');
const GUARD = lin('#d2b13a');
const WIRES = {
  p: { colour: lin('#3a3a38'), width: 0.022, sag: 0.012 },
  n: { colour: lin('#474744'), width: 0.024, sag: 0.014 },
  s: { colour: lin('#1f1f1f'), width: 0.042, sag: 0.022 },
  c: { colour: lin('#171717'), width: 0.05, sag: 0.014 },
  // Triplex to a house: two covered conductors wound round a bare one, 2 cm over all.
  d: { colour: lin('#1f1f1f'), width: 0.02, sag: 0.016 },
};

/** Timber colour of a pole (also used for the signal span poles). */
export function poleTimber(tone = 0.3) {
  const t = Math.max(0, Math.min(0.999, tone)) * (TIMBER.length - 1);
  const i = Math.floor(t);
  return mix(TIMBER[i], TIMBER[i + 1], t - i);
}

function hash(a, b = 0, c = 0) {
  let h = Math.imul((a * 1000) | 0, 73856093) ^ Math.imul((b * 1000) | 0, 19349663) ^ Math.imul(c | 0, 83492791);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// ---------- geometry ----------

/** Pole height, base and across-the-line axis (the crossarm direction). */
export function poleFrame(pole, ground) {
  const y = ground(pole.x, pole.z);
  const H = pole.height ?? 10.8;
  const [lx, lz] = pole.lean ?? [0, 0];
  return { y, H, lx, lz, rx: Math.cos(pole.heading ?? 0), rz: Math.sin(pole.heading ?? 0) };
}

/** Wire attachment points (world) by conductor: p0..p2 primaries, n neutral, s secondary, c communications. */
export function poleAttachments(pole, ground) {
  const { y, H, lx, lz, rx, rz } = poleFrame(pole, ground);
  const at = (u, h) => [pole.x + rx * u + lx * h, y + h, pole.z + rz * u + lz * h];
  if (pole.profile === 'low') return { p0: at(0, H + 0.14), s: at(0.17, H - 0.9), ...(pole.comm !== false && { c: at(0.17, H - 1.8) }) };
  const out = pole.profile === 'pin' ? { p0: at(0, H + 0.14) }
    : { p1: at(-1.02, H - 0.33), p0: at(0, H + 0.14), p2: at(1.02, H - 0.33) };
  // A pole-mounted cobra head (street-lights.js) hangs its arm at 7.85 m, between the secondary and the
  // telephone/cable line.
  out.n = at(-0.2, H - 1.45);
  out.s = at(0.2, H - 2.45);
  if (pole.comm !== false) out.c = at(0.17, H - 4.0);
  return out;
}

/** Lowest a street wire hangs over the ground, in metres, and where along a span that is checked. */
const WIRE_CLEAR = 5.1;
const WIRE_CHECKS = [.15, .3, .5, .7, .85];

/** The wire spans a pole carries back to its `prev` pole: [{ key, a, b, sag, width }]. */
export function poleSpans(pole, ground) {
  const prev = pole.prev;
  if (!prev) return [];
  const span = Math.hypot(pole.x - prev.x, pole.z - prev.z);
  if (span > (pole.maxSpan ?? 70) || span < 2) return [];
  const from = poleAttachments(prev, ground), to = poleAttachments(pole, ground);
  const rise = WIRE_CHECKS.map(t => [t, ground(prev.x + (pole.x - prev.x) * t, prev.z + (pole.z - prev.z) * t)]);
  const out = [];
  for (const key of Object.keys(to)) {
    if (!from[key]) continue;
    const spec = WIRES[key[0]];
    const a = from[key], b = to[key];
    let sag = span * spec.sag;
    // Over a rise the crew pulls the line tighter: no wire hangs below WIRE_CLEAR where its poles allow it.
    for (const [t, y] of rise) sag = Math.min(sag, (a[1] + (b[1] - a[1]) * t - y - WIRE_CLEAR) / (4 * t * (1 - t)));
    // Where the ground stands higher than that between two poles, only the wires above it cross.
    if (sag < 0) continue;
    out.push({ key, a, b, sag: Math.max(sag, .02), width: spec.width, colour: spec.colour });
  }
  return out;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/**
 * A wire as a parabolic sag of flat ribbons: two crossed ribbons (one flat, one on edge), or with `upright`
 * only the one on edge (a service drop, seen from the side).
 */
function wire(buf, a, b, sag, width, colour, mat, { upright = false, segments = 0 } = {}) {
  const span = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const n = segments || Math.max(3, Math.min(8, Math.ceil(span / 7)));
  const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  const t = unit(sub(b, a));
  const flat = unit(cross(t, [0, 1, 0]));
  const sides = upright ? [unit(cross(flat, t))] : [unit(cross(flat, t)), flat];
  const h = width / 2;
  for (const u of sides) {
    let p = at(0);
    for (let i = 1; i <= n; i++) {
      const q = at(i / n);
      buf.face([[p[0] - u[0] * h, p[1] - u[1] * h, p[2] - u[2] * h], [q[0] - u[0] * h, q[1] - u[1] * h, q[2] - u[2] * h],
        [q[0] + u[0] * h, q[1] + u[1] * h, q[2] + u[2] * h], [p[0] + u[0] * h, p[1] + u[1] * h, p[2] + u[2] * h]], colour, mat);
      p = q;
    }
  }
}

/** Two crossed quads standing at a point: insulators, brackets, bushings (4 triangles). */
function crossed(buf, [x, y, z], w, h, colour, mat, heading = 0) {
  const c = Math.cos(heading), s = Math.sin(heading);
  for (const [dx, dz] of [[c * w / 2, s * w / 2], [-s * w / 2, c * w / 2]]) {
    buf.face([[x - dx, y - h, z - dz], [x + dx, y - h, z + dz], [x + dx, y, z + dz], [x - dx, y, z - dz]], colour, mat);
  }
}

/** A house's service wire: hung from the pole to an insulator on the mast, then looped up into its head. */
function serviceDrop(buf, from, [x, y, z, nx = 0, nz = 0, head = y + 0.24]) {
  const { colour, width, sag } = WIRES.d;
  // The wedge clamp hangs on the outer side of the mast, a hand's breadth clear of it.
  const end = [x + nx * 0.17, y, z + nz * 0.17];
  const span = Math.hypot(end[0] - from[0], end[2] - from[2]);
  wire(buf, from, end, Math.max(0.12, span * sag), width, colour, MAT.PLAIN, { segments: Math.max(4, Math.min(6, Math.ceil(span / 6))) });
  crossed(buf, [x + nx * 0.125, y + 0.03, z + nz * 0.125], 0.09, 0.055, INSULATOR, MAT.PLAIN, Math.atan2(nz, nx));
  // Rain runs down to the bottom of the loop and drips off there instead of following the wire indoors.
  const at = (along, up, out) => [x - nz * along + nx * out, y + up, z + nx * along + nz * out];
  const loop = [end, at(0.05, -0.17, 0.21), at(0.06, -0.24, 0.17), at(0.03, -0.12, 0.13), at(0, head - y - 0.08, 0.115)];
  for (let i = 1; i < loop.length; i++) wire(buf, loop[i - 1], loop[i], 0, 0.017, colour, MAT.PLAIN, { segments: 1 });
}

/** Whether a house's wire from pole `p` to `end` keeps over the other roofs, beside the trunks and 5 m over the streets. */
function dropClear(world, ground, house, p, end) {
  const from = poleAttachments(p, ground).s, dx = end[0] - from[0], dz = end[2] - from[2], span = Math.hypot(dx, dz) || 1, n = Math.ceil(span * 2);
  const sag = Math.max(0.12, span * WIRES.d.sag), at = t => from[1] + (end[1] - from[1]) * t - 4 * sag * t * (1 - t);
  for (let i = 1; i < n; i++) {
    const t = i / n, x = from[0] + dx * t, z = from[2] + dz * t, y = at(t), over = world.buildingAt?.(x, z);
    if (over && over !== house && y < Math.min(...over.poly.map(q => ground(q[0], q[1]))) + Math.max(over.height ?? 3, over.ridge ?? 0) + 0.3) return false;
    if (y < ground(x, z) + 5.05 && world.streetSurfaceAt?.(x, z) === SURFACE.ROAD) return false;
  }
  for (const k of world.treesNear?.((from[0] + end[0]) / 2, (from[2] + end[2]) / 2, span / 2 + 0.6) ?? []) {
    const [x, z, tall] = [0, 1, 2].map(j => world.trees[k * 5 + j]), t = ((x - from[0]) * dx + (z - from[2]) * dz) / (span * span);
    if (t < 0 || t > 1 || Math.abs((x - from[0]) * dz - (z - from[2]) * dx) / span > 0.12 + 0.016 * tall) continue; // trunk radius as in avatar.js
    if (at(t) - ground(x, z) < 0.6 * tall) return false;
  }
  return true;
}

/**
 * One wooden pole with its hardware, the wires back to `pole.prev`, its guy and its service drops.
 * About 50 triangles for the pole (70 with a transformer) and 12 per wire span.
 */
export function buildWoodPole(buf, ground, pole) {
  const { x, z, heading = 0 } = pole;
  const { y, H, lx, lz, rx, rz } = poleFrame(pole, ground);
  const timber = poleTimber(pole.tone);
  // Hexagonal shaft tapering from 0.30 m at grade to 0.20 m at the top.
  const ring = (i, h, r) => {
    const a = i * Math.PI / 3 + heading;
    return [x + r * Math.cos(a) + lx * h, y + h, z + r * Math.sin(a) + lz * h];
  };
  for (let i = 0; i < 6; i++) {
    buf.face([ring(i + 1, -0.2, 0.15), ring(i, -0.2, 0.15), ring(i, H, 0.1), ring(i + 1, H, 0.1)], timber, MAT.WOOD,
      [[0.5, 0], [0.5, 0], [0.5, H], [0.5, H]]);
  }
  buf.face([5, 4, 3, 2, 1, 0].map(i => ring(i, H, 0.1)), timber, MAT.WOOD);
  const at = (u, h) => [x + rx * u + lx * h, y + h, z + rz * u + lz * h];
  const attach = poleAttachments(pole, ground);
  if (pole.profile === 'pin' || pole.profile === 'low') {
    crossed(buf, [attach.p0[0], attach.p0[1], attach.p0[2]], 0.1, 0.24, INSULATOR, MAT.PLAIN, heading);
  } else {
    // Crossarm: a 2.4 m timber, its long faces only (the end grain is too small to see).
    const fx = Math.sin(heading) * 0.05, fz = -Math.cos(heading) * 0.05;
    const e = (u, h, s) => { const p = at(u, h); return [p[0] + fx * s, p[1], p[2] + fz * s]; };
    for (const [s0, h0, s1, h1] of [[1, -0.65, 1, -0.55], [1, -0.55, -1, -0.55], [-1, -0.55, -1, -0.65], [-1, -0.65, 1, -0.65]]) {
      buf.face([e(-1.2, H + h0, s0), e(1.2, H + h0, s0), e(1.2, H + h1, s1), e(-1.2, H + h1, s1)], ARM, MAT.WOOD,
        [[0.5, 0], [0.5, 0], [0.5, 0.1], [0.5, 0.1]]);
    }
    // Flat steel braces from the shaft up to the arm.
    for (const u of [-0.62, 0.62]) {
      const a = at(0, H - 1.25), b = at(u, H - 0.6);
      const fx = Math.sin(heading) * 0.06, fz = -Math.cos(heading) * 0.06;
      buf.face([[a[0] + fx, a[1], a[2] + fz], [b[0] + fx, b[1], b[2] + fz], [b[0] + fx, b[1] + 0.05, b[2] + fz],
        [a[0] + fx, a[1] + 0.05, a[2] + fz]], HARDWARE, MAT.METAL);
    }
    for (const key of ['p1', 'p0', 'p2']) crossed(buf, attach[key], 0.1, key === 'p0' ? 0.24 : 0.2, INSULATOR, MAT.PLAIN, heading);
  }
  if (attach.n) crossed(buf, attach.n, 0.08, 0.12, HARDWARE, MAT.METAL, heading);
  crossed(buf, [attach.s[0], attach.s[1] + 0.12, attach.s[2]], 0.07, 0.3, HARDWARE, MAT.METAL, heading);
  if (pole.transformer) {
    // Pole-top transformer can between the neutral and the secondary, on the field side.
    const [ox, oz] = pole.toRoad && pole.transformer === true ? [-pole.toRoad[0], -pole.toRoad[1]]
      : [Math.sin(heading) * Math.sign(pole.transformer), -Math.cos(heading) * Math.sign(pole.transformer)];
    const [px, py, pz] = at(0, H - 2.05);
    const cx = px + ox * 0.42, cz = pz + oz * 0.42;
    const rim = (i, h) => [cx + 0.27 * Math.cos(i * Math.PI / 3), py + h, cz + 0.27 * Math.sin(i * Math.PI / 3)];
    for (let i = 0; i < 6; i++) buf.face([rim(i + 1, -0.45), rim(i, -0.45), rim(i, 0.42), rim(i + 1, 0.42)], CAN, MAT.METAL);
    buf.face([5, 4, 3, 2, 1, 0].map(i => rim(i, 0.42)), CAN, MAT.METAL);
    crossed(buf, [cx, py + 0.62, cz], 0.07, 0.2, INSULATOR, MAT.PLAIN, heading);
  }
  if (pole.detail === 'service loops') {
    // Photo-fitted drip loops of the secondaries either side of the pole.
    const [sx, sy, sz] = at(0, 7.25 - 0.31);
    for (const centre of [-1.24, 1.24]) {
      const point = (i, r) => {
        const a = i * Math.PI / 6, u = centre + Math.cos(a) * r;
        return [sx + rx * u, sy + Math.sin(a) * r, sz + rz * u];
      };
      for (let i = 0; i < 6; i++) buf.face([point(i, 0.34), point(i + 1, 0.34), point(i + 1, 0.3), point(i, 0.3)], WIRES.s.colour, MAT.PLAIN);
    }
  }
  // Wires to the previous pole: two crossed ribbons each, so they keep their width seen from any street.
  for (const s of poleSpans(pole, ground)) {
    const span = Math.hypot(s.b[0] - s.a[0], s.b[2] - s.a[2]);
    wire(buf, s.a, s.b, s.sag, s.width, s.colour, MAT.PLAIN, { segments: Math.max(3, Math.min(5, Math.ceil(span / 9))) });
  }
  if (pole.guy) {
    // Down guy from below the neutral to an anchor rod, with the yellow guard over its lower end.
    const top = at(0, H - 1.15);
    const ax = x + pole.guy[0] * 4.2, az = z + pole.guy[1] * 4.2, ay = ground(ax, az);
    const foot = [ax, ay + 0.05, az];
    wire(buf, top, foot, 0, 0.02, GUY, MAT.METAL, { segments: 1 });
    const k = 2.3 / Math.hypot(top[0] - ax, top[1] - ay, top[2] - az);
    wire(buf, foot, [ax + (top[0] - ax) * k, ay + (top[1] - ay) * k, az + (top[2] - az) * k], 0, 0.065, GUARD, MAT.METAL, { segments: 1 });
  }
  for (const drop of pole.drops ?? []) {
    serviceDrop(buf, attach.s, drop);
  }
}

// ---------- planning ----------

function stations(pts, step = 1) {
  const x = [], z = [], tx = [], tz = [], s = [];
  let along = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 1e-6) continue;
    const n = Math.max(1, Math.ceil(length / step));
    for (let k = 0; k < n; k++) {
      x.push(ax + (bx - ax) * k / n); z.push(az + (bz - az) * k / n);
      tx.push((bx - ax) / length); tz.push((bz - az) / length); s.push(along + length * k / n);
    }
    along += length;
  }
  const [lx, lz] = pts[pts.length - 1];
  x.push(lx); z.push(lz); tx.push(tx.at(-1) ?? 1); tz.push(tz.at(-1) ?? 0); s.push(along);
  return { x, z, tx, tz, s, length: along };
}

const stationAt = (st, s) => Math.max(0, Math.min(st.s.length - 1, Math.round(s / (st.length || 1) * (st.s.length - 1))));

function project(st, x, z) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < st.x.length; i++) {
    const d = (st.x[i] - x) ** 2 + (st.z[i] - z) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

class Grid {
  constructor(cell = 24) { this.cell = cell; this.map = new Map(); }
  add(item) {
    const k = Math.floor(item.x / this.cell) * 65536 + Math.floor(item.z / this.cell);
    if (!this.map.has(k)) this.map.set(k, []);
    this.map.get(k).push(item);
  }
  near(x, z, r, out = []) {
    out.length = 0;
    for (let i = Math.floor((x - r) / this.cell); i <= Math.floor((x + r) / this.cell); i++) {
      for (let j = Math.floor((z - r) / this.cell); j <= Math.floor((z + r) / this.cell); j++) {
        const here = this.map.get(i * 65536 + j);
        if (here) for (const item of here) if (Math.hypot(item.x - x, item.z - z) <= r) out.push(item);
      }
    }
    return out;
  }
}

/**
 * Survey rows placed on their streets: { photo, x, z, road, line, v (compass unit vector of the pole side,
 * or null), side (+1 left / -1 right / 0 of the road where the camera stands) }. At a corner the row belongs
 * to the street the camera looks along.
 */
export function surveySamples(roads, nearest, survey = UTILITY_SURVEY) {
  const frames = new Map();
  const out = [];
  const lineRoads = new Set(roads.filter(r => LINE_ROADS.has(r.kind)));
  const nearLines = roadsNear(roads);
  for (const [photo, x, z, heading, code, extra = ''] of survey) {
    const fx = Math.sin(heading * Math.PI / 180), fz = -Math.cos(heading * Math.PI / 180);
    let road = null, best = Infinity;
    for (const hit of nearLines(x, z, 22)) {
      if (!lineRoads.has(hit.road)) continue;
      const along = Math.abs(hit.dir[0] * fx + hit.dir[1] * fz);
      const score = hit.d - (along > 0.6 ? 15 : 0);
      if (score < best) { best = score; road = hit.road; }
    }
    const sample = { photo, x, z, road, line: code !== '0' && code !== 'A', v: COMPASS[code] ?? null, side: 0,
      light: extra.includes('L'), davit: extra.includes('S'), known: code !== '-' };
    if (road && sample.v) {
      if (!frames.has(road)) frames.set(road, stations(road.pts));
      const st = frames.get(road);
      sample.side = sideOf(st, project(st, x, z), sample.v);
    }
    out.push(sample);
  }
  return out;
}

/** Which side of the road at station i a compass direction points to (0: along the road, so neither). */
function sideOf(st, i, v) {
  const dot = -st.tz[i] * v[0] + st.tx[i] * v[1]; // against the left normal (-tz, tx)
  return Math.abs(dot) < 0.35 ? 0 : Math.sign(dot);
}

/**
 * Whether the surveyed photos around a point show an overhead line: inverse-distance votes of the photos
 * within ZONE_REACH, kept per 40 m cell. `bias` below 1 asks for a clearer majority.
 */
function zoneVotes(samples) {
  const cells = new Map();
  return (x, z, fallback = true, bias = 1) => {
    const i = Math.floor(x / 40), j = Math.floor(z / 40), key = i * 65536 + j;
    let votes = cells.get(key);
    if (!votes) {
      let line = 0, none = 0;
      const cx = (i + 0.5) * 40, cz = (j + 0.5) * 40;
      for (const s of samples) {
        if (!s.known) continue;
        const d = Math.hypot(s.x - cx, s.z - cz);
        if (d > ZONE_REACH) continue;
        const w = 1 / (d + 60);
        if (s.line) line += w; else none += w;
      }
      cells.set(key, votes = [line, none]);
    }
    const [line, none] = votes;
    return line + none > 0 ? line * bias >= none : fallback && bias >= 1;
  };
}

/**
 * Plan the pole lines. Adds pole items (and the cobra-head and davit lights the photos show at corners)
 * through `add`. `items` holds everything planned so far: photo-fitted poles keep their stretches.
 */
export function planUtilityLines(world, { roads, items, add, nearest, byJunction, signals = new Set(), survey = UTILITY_SURVEY }) {
  const course = world.course;
  const ground = (x, z) => world.heightAt(x, z);
  const fitted = new Grid(32), obstacles = new Grid(8), lamps = new Grid(32), mine = new Grid(32);
  const fittedPoles = [];
  for (const list of items.values()) for (const it of list) {
    if (!Number.isFinite(it.x) || !Number.isFinite(it.z)) continue;
    if (it.type === 'pole' || it.type === 'steel-pole') { fitted.add(it); if (it.type === 'pole') fittedPoles.push(it); }
    if (it.source === 'utility-lines' && it.drops) it.drops = null; // kept with the course: a second plan hangs its own
    if (it.type === 'light' || it.type === 'signal') lamps.add(it);
    if (['stop', 'stop-fixture', 'mailbox', 'hydrant', 'street-name', 'signal', 'light', 'place', 'road-sign',
      'school-crossing-sign', 'rural-speed-limit'].includes(it.type)) obstacles.add(it);
  }
  const samples = surveySamples(roads, nearest, survey);
  // In front of a photo that shows no pole there, within BARE of the camera.
  const inClearView = (x, z) => CLEAR_VIEWS.some(([, cx, cz, heading]) => {
    const dx = x - cx, dz = z - cz;
    if (dx * dx + dz * dz > BARE * BARE) return false;
    const fx = Math.sin(heading * Math.PI / 180), fz = -Math.cos(heading * Math.PI / 180);
    return Math.abs(dx * fz - dz * fx) < (dx * fx + dz * fz) * 1.8;
  });
  const zoneHasLine = zoneVotes(samples);
  // A street is often several road records (split at junctions, same id and name): a photo on one of them
  // speaks for the whole street around it.
  const byStreet = new Map();
  const streetKeys = road => road.name ? [road.id, road.name] : [road.id];
  for (const s of samples) if (s.road && s.known) {
    for (const key of streetKeys(s.road)) {
      if (!byStreet.has(key)) byStreet.set(key, new Set());
      byStreet.get(key).add(s);
    }
  }
  // Stretches of street a photo-fitted line already covers (its poles project onto the street).
  const covered = new Map();
  const roadAt = new Map(); // the piece of street each fitted pole stands on
  const frames = new Map();
  const frameOf = road => { if (!frames.has(road)) frames.set(road, stations(road.pts)); return frames.get(road); };
  for (const p of fittedPoles) {
    if (p.joined) { p.prev = null; delete p.joined; } // the span an earlier plan gave it
    const hit = nearest(p.x, p.z, 30);
    if (hit) roadAt.set(p, hit.road.id);
    if (!hit || !LINE_ROADS.has(hit.road.kind)) continue;
    const st = frameOf(hit.road), s = st.s[project(st, p.x, p.z)];
    if (!covered.has(hit.road)) covered.set(hit.road, []);
    covered.get(hit.road).push([s - 50, s + 50]);
  }
  const scratch = [];
  const surfaceOk = (x, z) => {
    const surface = world.streetSurfaceAt?.(x, z) ?? world.surfaceAt?.(x, z);
    return (surface == null || surface === SURFACE.ROUGH) && !world.buildingAt?.(x, z);
  };
  const chains = [];
  const poles = [];

  for (const road of roads) {
    if (!LINE_ROADS.has(road.kind) || road.utilityPoles || NO_STREET_POLES.has(road.id) || road.pts.length < 2) continue;
    const st = frameOf(road);
    const L = st.length;
    if (L < 24) continue;
    const own = [];
    for (const smp of new Set(streetKeys(road).flatMap(key => [...(byStreet.get(key) ?? [])]))) {
      const i = project(st, smp.x, smp.z);
      if (Math.hypot(smp.x - st.x[i], smp.z - st.z[i]) < ROAD_REACH) own.push({ ...smp, i });
    }
    // Photos that show this street without a pole: whatever runs past further on, none stands beside the camera.
    const bare = own.filter(smp => !smp.line);
    const fit = covered.get(road) ?? [];
    // Arterials and streets the map data marks as carrying poles keep a line unless their own photos say
    // otherwise; streets it marks without poles need the photos around them to show one.
    const arterial = road.poles === true || ['primary', 'secondary', 'primary_link', 'secondary_link'].includes(road.kind);
    const bias = arterial ? 0 : road.poles === false ? 0.6 : 1;
    const votes = own.reduce((v, smp) => v + (smp.line && smp.v ? sideOf(st, smp.i, smp.v) : 0), 0);
    const defaultSide = votes ? Math.sign(votes) : hash(road.id % 100003, road.pts.length) < 0.5 ? 1 : -1;
    const zone = new Map();
    const control = s => {
      const i = stationAt(st, s);
      if (world.bridgeAt?.(st.x[i], st.z[i])) return 0; // no pole stands in the creek or cutting under a bridge
      if (NO_LINE_AREAS.some(([x0, z0, x1, z1]) => st.x[i] >= x0 && st.x[i] <= x1 && st.z[i] >= z0 && st.z[i] <= z1)) return 0;
      let best = null;
      for (const smp of own) {
        const d = Math.hypot(smp.x - st.x[i], smp.z - st.z[i]);
        if (d <= ROAD_REACH && (!best || d < best.d)) best = { d, smp };
      }
      if (best) return best.smp.line ? (best.smp.v && sideOf(st, i, best.smp.v)) || defaultSide : 0;
      if (arterial) return defaultSide;
      const k = Math.floor(s / 60);
      if (!zone.has(k)) {
        const i = stationAt(st, Math.min(L, (k + 0.5) * 60));
        zone.set(k, zoneHasLine(st.x[i], st.z[i], road.kind !== 'living_street', bias));
      }
      return zone.get(k) ? defaultSide : 0;
    };
    const half = road.width / 2;
    const profile = ['primary', 'secondary', 'tertiary', 'primary_link', 'secondary_link'].includes(road.kind)
      || hash(road.id % 100019, 7) < 0.55 ? 'arm' : 'pin';
    const comm = hash(road.id % 100043, 11) < 0.85;
    let chain = [];
    const end = () => { if (chain.length) chains.push(chain); chain = []; };
    const place = (s, side) => {
      for (const ds of [0, 3, -3, 6, -6, 9]) {
        const s2 = s + ds;
        if (s2 < 4 || s2 > L - 4) continue;
        const i = stationAt(st, s2);
        const nx = -st.tz[i], nz = st.tx[i];
        for (const off of OFFSETS) {
          const reach = half + off;
          const x = st.x[i] + nx * reach * side, z = st.z[i] + nz * reach * side;
          if (fitted.near(x, z, 22, scratch).length) return 'fitted';
          if (bare.some(smp => Math.hypot(x - smp.x, z - smp.z) < BARE) || inClearView(x, z)) continue;
          if (mine.near(x, z, 14, scratch).length || obstacles.near(x, z, 1.6, scratch).length || !surfaceOk(x, z)) continue;
          if (world.treesNear?.(x, z, 0.9).length) continue;
          const hit = nearest(x, z, 12);
          // Clear of every carriageway, its own street included where it bends back toward the pole.
          if (hit && hit.d < hit.road.width / 2 + (hit.road === road ? 0.95 : 1.2)) continue;
          return { x, z, s: st.s[i], heading: Math.atan2(st.tx[i], -st.tz[i]), toRoad: [-nx * side, -nz * side], reach };
        }
      }
      return null;
    };
    let index = 0;
    for (let s = 7; s <= L - 7;) {
      if (fit.some(([a, b]) => s >= a && s <= b)) { end(); s += 10; continue; }
      const side = control(s);
      if (!side) { end(); s += 10; continue; }
      const spot = place(s, side);
      if (spot === 'fitted') { end(); s += SPACING / 2; continue; }
      if (!spot) { s += 5; continue; }
      const last = chain.at(-1);
      if (last && (spot.s - last.s > MAX_SPAN || Math.hypot(spot.x - last.x, spot.z - last.z) > MAX_SPAN)) end();
      const k = index++;
      const pole = {
        type: 'pole', source: 'utility-lines', road: road.id, street: road.name, x: spot.x, z: spot.z, s: spot.s,
        heading: spot.heading, prev: chain.at(-1) ?? null, profile, comm,
        height: 10.6 + 1.0 * hash(spot.x, spot.z, 1), tone: hash(spot.x, spot.z, 2),
        lean: (() => { const a = hash(spot.x, spot.z, 3) * Math.PI * 2, m = 0.012 * hash(spot.x, spot.z, 4); return [Math.cos(a) * m, Math.sin(a) * m]; })(),
        toRoad: spot.toRoad, reach: spot.reach,
      };
      chain.push(pole);
      poles.push(pole);
      mine.add(pole);
      s = spot.s + SPACING + (hash(road.id % 100057, k) - 0.5) * 7;
    }
    end();
  }

  // Carry each line across its junctions: a chain's free end takes a span from the nearest pole of another
  // line (a branch or the continuation of the street), reversing the chain when its tail is the free end.
  const chainOf = new Map();
  chains.forEach((c, i) => c.forEach(p => chainOf.set(p, i)));
  const linked = new Set();
  const targets = new Grid(32);
  for (const p of poles) if (chainOf.has(p)) targets.add(p);
  for (const p of fittedPoles) targets.add(p);
  // `arm`: half the crossarm, for the outer wires of a span that runs close along a wall.
  const clearSpan = (a, b, n = 4, arm = 0) => {
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, ox = (a.z - b.z) / l * arm, oz = (b.x - a.x) / l * arm;
    for (let k = 1; k < n; k++) for (const s of arm ? [-1, 0, 1] : [0]) {
      if (world.buildingAt?.(a.x + (b.x - a.x) * k / n + ox * s, a.z + (b.z - a.z) * k / n + oz * s)) return false;
    }
    return true;
  };
  const candidates = [];
  chains.forEach((c, i) => {
    for (const end of [c[0], c.at(-1)]) {
      for (const q of targets.near(end.x, end.z, MAX_SPAN, [])) {
        if (chainOf.get(q) === i || q.prev === end) continue;
        const d = Math.hypot(q.x - end.x, q.z - end.z);
        if (d < 6) continue;
        candidates.push({ i, end, q, d });
      }
    }
  });
  candidates.sort((a, b) => a.d - b.d);
  for (const { i, end, q } of candidates) {
    if (linked.has(i) || q.prev === end || !clearSpan(end, q)) continue;
    // Not onto a line that already hangs from this one: the two would feed each other in a ring.
    let root = q;
    while (root.prev) root = root.prev;
    if (chainOf.get(root) === i) continue;
    const c = chains[i];
    if (end !== c[0]) {
      c.reverse();
      c.forEach((p, k) => { p.prev = k ? c[k - 1] : null; });
    }
    c[0].prev = q;
    linked.add(i);
  }

  // A pole read from a street photo whose neighbours no photo shows takes its wires from the nearest line in reach.
  const carried = new Set([...poles, ...fittedPoles].flatMap(p => p.prev ? [p, p.prev] : []));
  for (const p of fittedPoles) {
    if (p.source !== 'utility-lines' || carried.has(p)) continue;
    let best = null;
    for (const q of targets.near(p.x, p.z, MAX_SPAN, [])) {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (q === p || d < 6 || best && d >= best.d || !clearSpan(p, q, 24, 1.1)) continue;
      best = { q, d };
    }
    if (!best) continue;
    p.prev = best.q;
    p.joined = true;
    carried.add(p).add(best.q);
  }

  // Guys at dead ends and sharp corners, transformers on about one pole in five.
  const next = new Map();
  for (const p of [...poles, ...fittedPoles]) if (p.prev) {
    if (!next.has(p.prev)) next.set(p.prev, []);
    next.get(p.prev).push(p);
  }
  // A pole left without a span (a short gap between fitted lines, say) is not drawn.
  for (let i = poles.length - 1; i >= 0; i--) if (!poles[i].prev && !next.has(poles[i])) poles.splice(i, 1);
  const dir = (a, b) => { const l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / l, (b.z - a.z) / l]; };
  for (const p of poles) {
    const outs = next.get(p) ?? [];
    let guy = null;
    if (p.prev && !outs.length) guy = dir(p.prev, p);
    else if (!p.prev && outs.length === 1) guy = dir(outs[0], p);
    else if (p.prev && outs.length === 1) {
      const a = dir(p.prev, p), b = dir(p, outs[0]);
      if (a[0] * b[0] + a[1] * b[1] < Math.cos(Math.PI / 6)) {
        const g = [a[0] - b[0], a[1] - b[1]], l = Math.hypot(g[0], g[1]);
        if (l > 1e-3) guy = [g[0] / l, g[1] / l];
      }
    }
    if (guy) {
      const ax = p.x + guy[0] * 4.2, az = p.z + guy[1] * 4.2;
      const surface = world.surfaceAt?.(ax, az);
      if (surface !== SURFACE.ROAD && surface !== SURFACE.WATER && !world.buildingAt?.(ax, az)) p.guy = guy;
    }
    if ((p.prev || outs.length) && !p.guy && hash(p.x, p.z, 5) < 0.2) p.transformer = true;
  }

  // Service drops from the nearest pole on the house's own street, planned here or placed from a photo
  // (street-photo-fixtures.js), as long as buildWoodPole draws it.
  const polesOf = new Map();
  const linePoles = new Grid(40);
  for (const p of [...poles, ...fittedPoles]) {
    if (p.source !== 'utility-lines' || !(p.prev || next.has(p))) continue;
    for (const road of new Set([p.road, roadAt.get(p) ?? p.road])) {
      if (!polesOf.has(road)) polesOf.set(road, new Grid(40));
      polesOf.get(road).add(p);
    }
    linePoles.add(p);
  }
  for (const b of course.buildings ?? []) {
    if (b.kind !== 'house' || !Array.isArray(b.poly) || b.poly.length < 3) continue;
    const cx = b.poly.reduce((v, p) => v + p[0], 0) / b.poly.length, cz = b.poly.reduce((v, p) => v + p[1], 0) / b.poly.length;
    if (!linePoles.near(cx, cz, 45, scratch).length) continue;
    const street = nearest(cx, cz, 45);
    // The street's own line first; without one there, the nearest pole round the corner or behind the lot. A pole whose
    // wire would cut a roof or a trunk, or hang low over a street, leaves the house to the next one.
    const reach = [];
    for (const grid of [street && polesOf.get(street.road.id), linePoles]) {
      const at = [];
      for (const p of grid?.near(cx, cz, 45, scratch) ?? []) {
        if ((p.drops?.length ?? 0) >= 4 || reach.some(r => r.p === p)) continue;
        const q = nearestOnRing(b.poly, p.x, p.z);
        const d = Math.hypot(q[0] - p.x, q[1] - p.z);
        if (d >= 4 && d <= 36) at.push({ p, d });
      }
      reach.push(...at.sort((m, n) => m.d - n.d));
    }
    let p = null, entry = null;
    for (const next of reach.slice(0, 4)) {
      p = next.p;
      entry = planServiceEntry(b, p.x, p.z, { front: frontOf(b), ground, buildingAt: world.buildingAt && ((x, z) => world.buildingAt(x, z)),
        wireClear: (x, z, nx, nz, y) => dropClear(world, ground, b, p, [x + nx * 0.17, y, z + nz * 0.17]) });
      if (entry) break;
    }
    setServiceEntry(b, entry);
    if (entry) (p.drops ??= []).push([entry.x, entry.wire, entry.z, entry.nx, entry.nz, entry.head]);
  }

  for (const p of poles) {
    delete p.s;
    add(p);
  }

  // Street lights: a cobra head on the line pole nearest each corner (photos 4229, 4436, 2851, 383, 750,
  // 391, 178, 814, 279), and a davit light at corners of the streets with no overhead line (3392, 4114,
  // 3485, 1015, 3266).
  const lights = [];
  for (const [j, arms] of byJunction) {
    if (signals.has(j) || arms.length < 2 || !course.junctions?.[j]) continue;
    if (!arms.every(({ road }) => LINE_ROADS.has(road.kind))) continue;
    const [jx, jz] = course.junctions[j];
    // Lights only in town, where the photos are; country crossroads stay dark.
    if (!samples.some(s => Math.abs(s.x - jx) < 400 && Math.abs(s.z - jz) < 400)) continue;
    if (lamps.near(jx, jz, 30, scratch).length) continue;
    const pole = mine.near(jx, jz, 26, []).filter(p => p.prev || next.has(p))
      .sort((a, b) => Math.hypot(a.x - jx, a.z - jz) - Math.hypot(b.x - jx, b.z - jz))[0];
    if (pole) {
      const light = { type: 'light', source: 'utility-lines', x: pole.x, z: pole.z, mount: 'pole',
        heading: Math.atan2(pole.toRoad[0], -pole.toRoad[1]) };
      lamps.add(light);
      lights.push(light);
      continue;
    }
    if (arms.length < 3 || mine.near(jx, jz, 60, scratch).length || zoneHasLine(jx, jz, true)) continue;
    const corner = davitCorner(world, arms, jx, jz, surfaceOk, obstacles, scratch);
    if (corner) { lamps.add(corner); lights.push(corner); }
  }
  for (const light of lights) if (!course.noLamps?.(light.x, light.z)) add(light);
  return { poles, lights };
}

/** Every road within `radius` of a point, each with its nearest point and direction there. */
function roadsNear(roads, cell = 40) {
  const map = new Map();
  roads.forEach((r, ri) => {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1];
      for (let x = Math.floor(Math.min(ax, bx) / cell); x <= Math.floor(Math.max(ax, bx) / cell); x++) {
        for (let z = Math.floor(Math.min(az, bz) / cell); z <= Math.floor(Math.max(az, bz) / cell); z++) {
          const k = x * 65536 + z;
          if (!map.has(k)) map.set(k, []);
          map.get(k).push([ri, i]);
        }
      }
    }
  });
  return (x, z, radius) => {
    const best = new Map();
    for (let i = Math.floor((x - radius) / cell); i <= Math.floor((x + radius) / cell); i++) {
      for (let j = Math.floor((z - radius) / cell); j <= Math.floor((z + radius) / cell); j++) {
        for (const [ri, si] of map.get(i * 65536 + j) ?? []) {
          const r = roads[ri], [ax, az] = r.pts[si], [bx, bz] = r.pts[si + 1];
          const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
          const d = Math.hypot(x - ax - t * dx, z - az - t * dz);
          if (d <= radius && !(best.get(r)?.d <= d)) {
            const l = Math.sqrt(l2);
            best.set(r, { d, road: r, dir: [dx / l, dz / l] });
          }
        }
      }
    }
    return [...best.values()];
  };
}

function davitCorner(world, arms, jx, jz, surfaceOk, obstacles, scratch) {
  const wide = Math.max(...arms.map(a => a.road.width / 2));
  for (const { road, dir: [dx, dz] } of arms) {
    for (const side of [1, -1]) {
      const back = wide + 4, off = road.width / 2 + 1.4;
      const x = jx + dx * back - dz * off * side, z = jz + dz * back + dx * off * side;
      if (!surfaceOk(x, z) || obstacles.near(x, z, 1.6, scratch).length || world.treesNear?.(x, z, 1).length) continue;
      // Face the street: the arm reaches back over the carriageway.
      const tx = dz * side, tz = -dx * side;
      return { type: 'light', source: 'utility-lines', x, z, heading: Math.atan2(tx, -tz) };
    }
  }
  return null;
}

function nearestOnRing(ring, x, z) {
  let best = null, bd = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const px = ax + dx * t, pz = az + dz * t, d = (px - x) ** 2 + (pz - z) ** 2;
    if (d < bd) { bd = d; best = [px, pz]; }
  }
  // A few centimetres out from the wall so the drop ends on it, not inside it.
  const l = Math.hypot(x - best[0], z - best[1]) || 1;
  return [best[0] + (x - best[0]) / l * 0.06, best[1] + (z - best[1]) / l * 0.06];
}
