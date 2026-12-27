// The track details rail-district.js leaves out, on the same rail bed (train-corridor.js):
// - built once, in a few meshes of ~50 m pieces, with a simpler shape for the distance: ballast shoulders, fill embankments where the bed stands above the ground, ballast-
//   deck girder spans with piers over deep hollows (culverts, creeks), piers and abutments under the drawn rail
//   bridges, the rail base flange, the polished running band on the rail heads, and concrete crossing panels with
//   rubber flangeway fillers at the gated and flashing crossings;
// - near the camera, instanced: tie plates with their spikes on every sleeper, and bolted joint bars every 39 ft.
// Static surfaces use the street kit's own material (houses.js GeoBuffer + MAT), so ballast, concrete and steel take the
// same textures, weather and shade as the track they sit beside.
import * as THREE from 'three';
import { GeoBuffer, MAT } from './houses.js';
import { addBatch, batchSteps } from './city-batches.js';
import { forgetGroup, releaseGeometry, releaseGroup } from './gpu-release.js';
import { SURFACE } from './config.js';
import { railLines } from './train-track.js';
import { railBed } from './train-corridor.js';

const STATION = 3;
const TIE_STEP = 0.68; // rail-district.js sleeper spacing
const RAIL = 0.718; // rail centre from the track centre
const RAIL_TOP = 0.207, PANEL_TOP = 0.093, TIE_TOP = 0.145;
const JOINT = 11.887; // 39 ft rails, joints staggered half a rail between the two sides
const NEAR = 62; // plates and joint bars are drawn within this distance
const CELL = 24;
const PIECE = 16; // stations drawn or left out together
const VERTICES = 24000; // about as many to a mesh
// How far the parts of the bed are drawn (m). A strip can be left out where it covers less than a tenth of a pixel.
const FLANGE = 420; // the rail base, 4 cm a side
const PLAIN = 500; // from here every fourth station will do
const POLISH = 1100; // the running band, 5 cm

const lin = (hex) => new THREE.Color(hex).toArray();
const BALLAST_SHOULDER = lin(0x7d7468), FILL = lin(0x6c6650), CONCRETE = lin(0xa9a397), CONCRETE_DARK = lin(0x8d887d);
const GIRDER = lin(0x4b4038), RUST = lin(0x5c463a), PANEL = lin(0xb3ad9f), RUBBER = lin(0x1d1c1b), BASE = lin(0x5a4639);

function stations(points) {
  const split = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i];
    const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
    if (length < .001) continue;
    const count = Math.ceil(length / STATION);
    for (let n = 1; n <= count; n++) split.push([ax + dx * n / count, az + dz * n / count]);
  }
  let along = 0;
  return split.map(([x, z], i) => {
    const a = split[Math.max(0, i - 1)], b = split[Math.min(i + 1, split.length - 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz) || 1;
    along += Math.hypot(x - a[0], z - a[1]);
    return { x, z, along, nx: -dz / length, nz: dx / length };
  });
}

/** One quad strip across two stations: corners at offsets (w0, w1) with heights from fn(station, w). */
function strip(buf, a, b, w0, w1, ya, yb, colour, mat) {
  const p = (s, w, y) => [s.x + s.nx * w, y, s.z + s.nz * w];
  const quad = [p(a, w0, ya(w0)), p(a, w1, ya(w1)), p(b, w1, yb(w1)), p(b, w0, yb(w0))];
  // Keep every face upward/outward: wind by the sign of the offsets.
  buf.face(w1 > w0 ? quad : quad.reverse(), colour, mat, (w1 > w0 ? quad : quad).map(([x, , z]) => [x, z]));
}

/** A face wound so that its normal points along `out` ([x, y, z]); uv from x+z and y unless `flat`. */
function oriented(buf, quad, out, colour, mat, flat = false) {
  let nx = 0, ny = 0, nz = 0;
  for (let i = 0; i < quad.length; i++) {
    const p = quad[i], q = quad[(i + 1) % quad.length];
    nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]);
  }
  const pts = nx * out[0] + ny * out[1] + nz * out[2] >= 0 ? quad : [...quad].reverse();
  buf.face(pts, colour, mat, pts.map(([x, y, z]) => flat ? [x, z] : [x + z, y]));
}

/** Box in a local frame (centre, right unit (rx, rz), size across/up/along), into a GeoBuffer. */
function box(buf, cx, cy, cz, rx, rz, w, h, l, colour, mat, skipBottom = true) {
  const fx = -rz, fz = rx; // along: perpendicular to right in plan
  const P = (u, v, t) => [cx + rx * u + fx * t, cy + v, cz + rz * u + fz * t];
  const hw = w / 2, hl = l / 2;
  const faces = [
    [P(-hw, h, -hl), P(hw, h, -hl), P(hw, h, hl), P(-hw, h, hl)],
    [P(hw, 0, -hl), P(hw, 0, hl), P(hw, h, hl), P(hw, h, -hl)],
    [P(-hw, 0, hl), P(-hw, 0, -hl), P(-hw, h, -hl), P(-hw, h, hl)],
    [P(-hw, 0, -hl), P(hw, 0, -hl), P(hw, h, -hl), P(-hw, h, -hl)],
    [P(hw, 0, hl), P(-hw, 0, hl), P(-hw, h, hl), P(hw, h, hl)],
  ];
  if (!skipBottom) faces.push([P(-hw, 0, hl), P(hw, 0, hl), P(hw, 0, -hl), P(-hw, 0, -hl)]);
  for (const q of faces) {
    // Newell normal must point out of the box: test against the centre.
    const mx = (q[0][0] + q[2][0]) / 2, my = (q[0][1] + q[2][1]) / 2, mz = (q[0][2] + q[2][2]) / 2;
    const ux = q[1][0] - q[0][0], uy = q[1][1] - q[0][1], uz = q[1][2] - q[0][2];
    const vx = q[2][0] - q[0][0], vy = q[2][1] - q[0][1], vz = q[2][2] - q[0][2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const out = (mx - cx) * nx + (my - (cy + h / 2)) * ny + (mz - cz) * nz;
    const quad = out >= 0 ? q : [...q].reverse();
    buf.face(quad, colour, mat, quad.map(([x, y, z]) => [x + z, y]));
  }
}

/** Tie plate and four spikes under one rail (local: x across, y up from the tie top, z along). */
function seatGeometry() {
  const pos = [], nrm = [], col = [];
  const add = (x0, x1, y0, y1, z0, z1, c) => {
    const P = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    const F = [[3, 2, 6, 7, [0, 1, 0]], [1, 5, 6, 2, [1, 0, 0]], [4, 0, 3, 7, [-1, 0, 0]], [0, 1, 2, 3, [0, 0, -1]], [5, 4, 7, 6, [0, 0, 1]]];
    for (const [a, b, cc, d, n] of F) {
      for (const k of [a, b, cc, a, cc, d]) { pos.push(...P[k]); nrm.push(...n); col.push(...c); }
    }
  };
  const plate = lin(0x463830), spike = lin(0x2b2724), clip = lin(0x3a302a);
  add(-0.18, 0.18, 0, 0.017, -0.095, 0.095, plate);
  add(-0.17, -0.12, 0.017, 0.024, -0.08, 0.08, clip); // shoulders of the plate
  add(0.12, 0.17, 0.017, 0.024, -0.08, 0.08, clip);
  for (const [x, z] of [[-0.098, -0.045], [-0.098, 0.05], [0.098, 0.045], [0.098, -0.05]]) {
    add(x - 0.016, x + 0.016, 0.017, 0.05, z - 0.014, z + 0.014, spike);
    add(x - (x < 0 ? 0.016 : 0.03), x + (x < 0 ? 0.03 : 0.016), 0.042, 0.054, z - 0.017, z + 0.017, spike); // the head over the base
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Joint bars both sides of one rail, six bolts each (local: x across from the rail centre, y up from the bed). */
function jointGeometry() {
  const pos = [], nrm = [], col = [];
  const add = (x0, x1, y0, y1, z0, z1, c) => {
    const P = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    const F = [[3, 2, 6, 7, [0, 1, 0]], [1, 5, 6, 2, [1, 0, 0]], [4, 0, 3, 7, [-1, 0, 0]], [0, 1, 2, 3, [0, 0, -1]], [5, 4, 7, 6, [0, 0, 1]]];
    for (const [a, b, cc, d, n] of F) {
      for (const k of [a, b, cc, a, cc, d]) { pos.push(...P[k]); nrm.push(...n); col.push(...c); }
    }
  };
  const bar = lin(0x3c3029), bolt = lin(0x2a2522), gap = lin(0x141312);
  for (const side of [-1, 1]) {
    const x0 = side * 0.038, x1 = side * 0.058;
    add(Math.min(x0, x1), Math.max(x0, x1), 0.152, 0.198, -0.305, 0.305, bar);
    for (const z of [-0.24, -0.15, -0.06, 0.06, 0.15, 0.24]) {
      const b0 = side * 0.058, b1 = side * (z * side > 0 ? 0.083 : 0.078);
      add(Math.min(b0, b1), Math.max(b0, b1), 0.162, 0.188, z - 0.014, z + 0.014, bolt);
    }
  }
  add(-0.039, 0.039, 0.2072, 0.2085, -0.004, 0.004, gap); // the joint gap across the head
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Seats and joints as flat arrays with a bucket grid. */
class Points {
  constructor(stride) { this.stride = stride; this.data = []; this.grid = new Map(); }
  add(...v) {
    const i = this.data.length / this.stride;
    this.data.push(...v);
    const key = Math.floor(v[0] / CELL) * 100003 + Math.floor(v[2] / CELL);
    let list = this.grid.get(key);
    if (!list) this.grid.set(key, list = []);
    list.push(i);
  }
  freeze() { this.data = Float32Array.from(this.data); }
}

export class TrackView {
  /**
   * @param {THREE.Scene} scene
   * @param {object} world
   * @param {{crossings?: Array<{x:number, z:number, heading:number, width:number, skew:number, y:number, panels:boolean}>}} opts
   */
  constructor(scene, world, { crossings = [] } = {}) {
    this.scene = scene;
    this.world = world;
    this.crossings = crossings;
    this.group = new THREE.Group();
    this.group.name = 'train-track';
    scene.add(this.group);
    this.seats = new Points(4); // x, y (tie top), z, heading
    this.joints = new Points(5); // x, y (bed), z, heading, side
    this.fixed = new THREE.Group(); // the static meshes
    this.group.add(this.fixed);
    this.open = null;
    this.ready = []; // collected, waiting for the street material
    this.stats = { pieces: 0, seats: 0, joints: 0, triangles: 0 };
    const terrain = (x, z) => world.terrainHeightAt?.(x, z) ?? world.heightAt(x, z);
    this.terrain = terrain;
    // Planned a few lines per frame (work()), so building it never stalls a frame.
    this.beds = railBed(world);
    this.queue = railLines(world.course);
    this.planned = false;
    // Near details.
    const detail = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.detailMaterial = detail;
    this.plates = new THREE.InstancedMesh(seatGeometry(), detail, 900);
    this.bars = new THREE.InstancedMesh(jointGeometry(), detail, 80);
    for (const m of [this.plates, this.bars]) {
      m.count = 0;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.name = 'train-track-detail';
      this.group.add(m);
    }
    // The running band: polished steel where the wheels roll.
    this.shineMaterial = new THREE.MeshPhongMaterial({ color: 0xbdbcb6, specular: 0xb0b0b0, shininess: 70, emissive: 0x1a1a1a,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    this.last = { x: Infinity, z: Infinity };
    this.material = null;
  }

  * planLine(line, height) {
    const world = this.world, terrain = this.terrain;
    const st = stations(line.pts);
    if (st.length < 2) return;
    const yAt = (s) => height(s.x, s.z, s);
    const onRoad = [], fill = [];
    for (let i = 1; i < st.length; i++) {
      const a = st[i - 1], b = st[i], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      onRoad.push(world.surfaceAt?.(mx, mz) === SURFACE.ROAD && !world.bridgeAt?.(mx, mz));
      if (i % 40 === 0) yield;
    }
    for (let i = 0; i < st.length; i++) {
      fill.push(yAt(st[i]) - terrain(st[i].x, st[i].z));
      if (i % 60 === 59) yield;
    }
    // Spans over deep hollows: from where the fill passes 0.8 m to where it drops back, if 2 m deep and under 90 m.
    const span = new Uint8Array(st.length);
    if (!line.bridge) {
      for (let i = 0; i < st.length;) {
        if (!(fill[i] > 0.8)) { i++; continue; }
        let j = i, deep = 0;
        while (j < st.length && fill[j] > 0.8) { deep = Math.max(deep, fill[j]); j++; }
        if (deep > 2.0 && st[j - 1].along - st[i].along < 90) for (let k = Math.max(0, i - 1); k < Math.min(st.length, j + 1); k++) span[k] = 1;
        i = j;
      }
    }
    // Ballast shoulders and the fill down to the ground, from station a to station b.
    const shoulders = (buf, a, b) => {
      const ya = yAt(a), yb = yAt(b);
      for (const side of [-1, 1]) {
        const w0 = side * 2.0, w1 = side * 2.85;
        const ea = ya - 0.02, eb = yb - 0.02, ta = ya - 0.32, tb = yb - 0.32;
        strip(buf, a, b, w0, w1, (w) => w === w0 ? ea : ta, (w) => w === w0 ? eb : tb, BALLAST_SHOULDER, MAT.GRAVEL);
        const ga = terrain(a.x + a.nx * w1, a.z + a.nz * w1), gb = terrain(b.x + b.nx * w1, b.z + b.nz * w1);
        if (ta - ga > 0.08 || tb - gb > 0.08) {
          const reach = (t, g) => w1 + side * Math.max(0.2, (t - g) * 1.6);
          const ra = reach(ta, ga), rb = reach(tb, gb);
          const toeA = terrain(a.x + a.nx * ra, a.z + a.nz * ra) - 0.06, toeB = terrain(b.x + b.nx * rb, b.z + b.nz * rb) - 0.06;
          const p = (s, w, y) => [s.x + s.nx * w, y, s.z + s.nz * w];
          const quad = [p(a, w1, ta), p(a, ra, Math.min(toeA, ta)), p(b, rb, Math.min(toeB, tb)), p(b, w1, tb)];
          buf.face(side > 0 ? quad : quad.reverse(), FILL, MAT.GRAVEL, (side > 0 ? quad : quad).map(([x, , z]) => [x, z]));
        }
      }
    };
    const flanges = (buf, a, b) => {
      const ya = yAt(a), yb = yAt(b);
      for (const edge of [-RAIL, RAIL]) for (const side of [-1, 1]) {
        strip(buf, a, b, edge + side * 0.038, edge + side * 0.077, () => ya + TIE_TOP + 0.03, () => yb + TIE_TOP + 0.03, BASE, MAT.METAL);
      }
    };
    const polish = (out, a, b, road) => {
      const top = (road ? PANEL_TOP : RAIL_TOP) + 0.0012, w = 0.027, ya = yAt(a) + top, yb = yAt(b) + top, { pos, idx } = out;
      for (const edge of [-RAIL, RAIL]) {
        const k = pos.length / 3;
        for (const [s, y, e] of [[a, ya, edge - w], [a, ya, edge + w], [b, yb, edge + w], [b, yb, edge - w]]) pos.push(s.x + s.nx * e, y, s.z + s.nz * e);
        const [ax, , az, bx, , bz, cx, , cz] = pos.slice(3 * k), up = (bx - ax) * (cz - az) - (bz - az) * (cx - ax) < 0;
        idx.push(...(up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((i) => k + i));
      }
    };
    const banked = (i) => !line.bridge && !onRoad[i - 1] && !span[i - 1] && !span[i]; // the stretch that ends at station i
    for (let from = 1; from < st.length; from += PIECE) {
      const { bed, rails } = this.collecting(), to = Math.min(from + PIECE, st.length);
      for (let i = from; i < to; i++) {
        if (span[i - 1] && span[i]) this.girderSpan(bed.near, st[i - 1], st[i], yAt(st[i - 1]), yAt(st[i]));
      }
      addBatch(bed.parts, bed.near.idx.length);
      for (let i = from; i < to; i++) if (banked(i)) shoulders(bed.near, st[i - 1], st[i]);
      addBatch(bed.parts, bed.near.idx.length, 0, 0, PLAIN);
      for (let i = from; i < to; i++) if (!onRoad[i - 1]) flanges(bed.near, st[i - 1], st[i]);
      addBatch(bed.parts, bed.near.idx.length, 0, 0, FLANGE);
      for (let i = from; i < to; i++) polish(rails.near, st[i - 1], st[i], onRoad[i - 1]);
      addBatch(rails.parts, rails.near.idx.length, 0, 0, PLAIN);
      yield;
      // For the distance: up to four stretches in one, never across the end of a road, a span or the piece.
      for (let i = from, j; i < to; i = j) {
        for (j = i + 1; j < to && j < i + 4 && banked(j) === banked(i) && onRoad[j - 1] === onRoad[i - 1];) j++;
        if (banked(i)) shoulders(bed.far, st[i - 1], st[j - 1]);
        polish(rails.far, st[i - 1], st[j - 1], onRoad[i - 1]);
      }
      addBatch(bed.farParts, bed.far.idx.length, 0, PLAIN);
      addBatch(rails.farParts, rails.far.idx.length, 0, PLAIN, POLISH);
      yield;
    }
    const buf = this.collecting().bed.near, { parts } = this.collecting().bed;
    // Piers under the drawn rail bridges and under the girder spans, abutments at their ends.
    const piers = (from, to, deck) => {
      const s0 = st[from], s1 = st[to];
      const length = s1.along - s0.along, n = Math.max(1, Math.round(length / 15));
      for (let k = 0; k <= n; k++) {
        const t = k / n, along = s0.along + length * t;
        let j = from;
        while (j < to && st[j + 1].along < along) j++;
        const p = st[j], q = st[Math.min(j + 1, st.length - 1)], u = q.along > p.along ? (along - p.along) / (q.along - p.along) : 0;
        const x = p.x + (q.x - p.x) * u, z = p.z + (q.z - p.z) * u, y = yAt(p) + (yAt(q) - yAt(p)) * u - deck;
        const g = terrain(x, z);
        if (y - g < 0.6) continue;
        const end = k === 0 || k === n;
        box(buf, x, g - 0.4, z, p.nx, p.nz, end ? 5.4 : 4.6, y - g + 0.4, end ? 1.4 : 0.9, end ? CONCRETE_DARK : CONCRETE, MAT.CONCRETE);
      }
    };
    if (line.bridge) piers(0, st.length - 1, 0.69);
    for (let i = 0; i < st.length;) {
      if (!span[i]) { i++; continue; }
      let j = i;
      while (j + 1 < st.length && span[j + 1]) j++;
      piers(i, j, 1.95);
      i = j + 1;
    }
    addBatch(parts, buf.idx.length);
    // Sleeper seats and rail joints (rail-district.js puts a sleeper every 0.68 m from the line's first point).
    for (let i = 1; i < st.length; i++) {
      if (i % 40 === 0) yield;
      if (onRoad[i - 1]) continue;
      const a = st[i - 1], b = st[i], heading = Math.atan2(b.x - a.x, -(b.z - a.z));
      for (let k = Math.ceil(a.along / TIE_STEP); k * TIE_STEP < b.along; k++) {
        const d = k * TIE_STEP, t = (d - a.along) / (b.along - a.along);
        const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
        this.seats.add(x, height(x, z, { x, z, along: d }) + TIE_TOP, z, heading);
      }
      for (const side of [-1, 1]) {
        const phase = side < 0 ? 0 : JOINT / 2;
        for (let k = Math.ceil((a.along - phase) / JOINT); k * JOINT + phase < b.along; k++) {
          const d = k * JOINT + phase, t = (d - a.along) / (b.along - a.along);
          const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
          this.joints.add(x, height(x, z, { x, z, along: d }), z, heading, side);
        }
      }
    }
  }

  /** The mesh that is being collected: the bed in the street material and the polished rails. A full one waits in `ready`. */
  collecting() {
    if (this.open?.bed.near.pos.length > VERTICES * 3) this.finishCollecting();
    return this.open ??= {
      bed: { near: new GeoBuffer(), far: new GeoBuffer(), parts: [], farParts: [] },
      rails: { near: { pos: [], idx: [] }, far: { pos: [], idx: [] }, parts: [], farParts: [] },
    };
  }

  finishCollecting() {
    if (this.open) this.ready.push(this.open);
    this.open = null;
  }

  /** A ballast-deck plate-girder span: concrete trough under the ballast, two girders below. */
  girderSpan(buf, a, b, ya, yb) {
    const p = (s, w, y) => [s.x + s.nx * w, y, s.z + s.nz * w];
    for (const side of [-1, 1]) {
      const out = [a.nx * side, 0, a.nz * side], inward = [-out[0], 0, -out[2]];
      // Trough wall (fascia), the girder web outside and in, and its bottom flange.
      oriented(buf, [p(a, side * 2.15, ya + 0.12), p(b, side * 2.15, yb + 0.12), p(b, side * 2.15, yb - 0.55), p(a, side * 2.15, ya - 0.55)], out, CONCRETE, MAT.CONCRETE);
      oriented(buf, [p(a, side * 1.15, ya - 0.55), p(b, side * 1.15, yb - 0.55), p(b, side * 1.15, yb - 1.95), p(a, side * 1.15, ya - 1.95)], out, GIRDER, MAT.METAL);
      oriented(buf, [p(a, side * 1.13, ya - 0.55), p(b, side * 1.13, yb - 0.55), p(b, side * 1.13, yb - 1.95), p(a, side * 1.13, ya - 1.95)], inward, RUST, MAT.METAL);
      oriented(buf, [p(a, side * 0.9, ya - 1.95), p(b, side * 0.9, yb - 1.95), p(b, side * 1.4, yb - 1.95), p(a, side * 1.4, ya - 1.95)], [0, -1, 0], RUST, MAT.METAL, true);
    }
    // The trough floor seen from below.
    oriented(buf, [p(a, -2.15, ya - 0.55), p(b, -2.15, yb - 0.55), p(b, 2.15, yb - 0.55), p(a, 2.15, ya - 0.55)], [0, -1, 0], CONCRETE_DARK, MAT.CONCRETE, true);
  }

  /** Concrete crossing panels with rubber flangeway fillers, 8 ft sections, at a gated or flashing crossing. */
  planCrossing(c) {
    if (!c.panels) return;
    const { bed } = this.collecting(), buf = bed.near;
    const fx = Math.sin(c.heading), fz = -Math.cos(c.heading), rx = Math.cos(c.heading), rz = Math.sin(c.heading);
    const reach = Math.min(16, (c.width / Math.max(0.35, Math.sin(c.skew || Math.PI / 2))) / 2 + 0.8);
    const sections = Math.max(2, Math.round(reach * 2 / 2.44));
    const len = reach * 2 / sections, y = c.y + PANEL_TOP - 0.009;
    const P = (u, t, h) => [c.x + rx * u + fx * t, h, c.z + rz * u + fz * t];
    for (let k = 0; k < sections; k++) {
      const t0 = -reach + k * len + 0.012, t1 = -reach + (k + 1) * len - 0.012;
      for (const [u0, u1, colour, top] of [[-0.615, 0.615, PANEL, y], [-1.42, -0.758, PANEL, y], [0.758, 1.42, PANEL, y],
        [-0.68, -0.615, RUBBER, y - 0.01], [0.615, 0.68, RUBBER, y - 0.01]]) {
        oriented(buf, [P(u0, t1, top), P(u1, t1, top), P(u1, t0, top), P(u0, t0, top)], [0, 1, 0], colour,
          colour === RUBBER ? MAT.PLAIN : MAT.CONCRETE, true);
        if (colour === PANEL) {
          // Chamfered sides down to the road.
          for (const [u, out] of [[u0, -1], [u1, 1]]) {
            oriented(buf, [P(u, t0, top), P(u, t1, top), P(u + out * 0.03, t1, c.y - 0.01), P(u + out * 0.03, t0, c.y - 0.01)],
              [rx * out, 0.3, rz * out], CONCRETE_DARK, MAT.CONCRETE);
          }
        }
      }
    }
    addBatch(bed.parts, buf.idx.length);
  }

  /** Static meshes once the street material exists (the kit tiles share it), for at most `budget` ms. */
  build(material, budget = Infinity) {
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const t0 = now();
    this.material = material;
    this.building ??= this.buildSteps();
    while (now() - t0 < budget) if (this.building.next().done) return true;
    return false;
  }

  * buildSteps() {
    const add = function* (geometry, parts, farParts, material, name) {
      const last = parts.at(-1)?.end ?? 0;
      for (const { start, end, mask, from, to, box } of farParts) parts.push({ start: last + start, end: last + end, mask, from, to, box });
      const mesh = new THREE.Mesh(geometry, material);
      yield* batchSteps(mesh, parts);
      releaseGeometry(geometry);
      mesh.receiveShadow = name === 'train-track-bed';
      mesh.matrixAutoUpdate = false;
      mesh.name = name;
      this.fixed.add(mesh);
      this.stats.triangles += geometry.index.count / 3;
      this.stats.pieces += parts.length;
      yield;
    }.bind(this);
    while (this.ready.length) {
      const { bed, rails } = this.ready.shift();
      if (bed.near.idx.length) yield* add(yield* GeoBuffer.geometrySteps([bed.near, bed.far]), bed.parts, bed.farParts, this.material, 'train-track-bed');
      const near = rails.near.pos.length / 3, count = near + rails.far.pos.length / 3, g = new THREE.BufferGeometry(), up = new Int8Array(count * 4);
      if (!count) continue;
      for (let i = 1; i < up.length; i += 4) up[i] = 127;
      g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(rails.near.pos.concat(rails.far.pos)), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(up, 4, true));
      g.setIndex(new THREE.BufferAttribute(new (count > 65535 ? Uint32Array : Uint16Array)(rails.near.idx.concat(rails.far.idx.map((i) => near + i))), 1));
      yield;
      yield* add(g, rails.parts, rails.farParts, this.shineMaterial, 'train-rail-shine');
    }
  }

  /** Plan lines, then build meshes, for at most `budget` ms; true when everything is built. */
  work(budget = 4) {
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const t0 = now();
    while ((this.queue.length || this.job) && now() - t0 < budget) {
      if (!this.job) {
        const line = this.queue.shift(), terrain = this.terrain;
        const first = line.pts[0], last = line.pts.at(-1);
        const base = terrain(...first), slope = (terrain(...last) - base) / (line.length || 1);
        this.job = this.planLine(line, this.beds.get(line.pts) ?? (line.bridge ? (x, z, s) => base + s.along * slope : (x, z) => terrain(x, z)));
      }
      if (this.job.next().done) this.job = null;
    }
    if (this.queue.length || this.job) return false;
    if (!this.planned) {
      for (const c of this.crossings) this.planCrossing(c);
      this.finishCollecting();
      this.seats.freeze();
      this.joints.freeze();
      this.stats.seats = this.seats.data.length / 4;
      this.stats.joints = this.joints.data.length / 5;
      this.planned = true;
      this.last.x = Infinity;
    }
    if (!this.material) {
      const kit = this.scene.getObjectByName?.('street');
      const mesh = kit?.children?.find((m) => m.isMesh && m.material && !Array.isArray(m.material));
      if (!mesh) return false;
      this.material = mesh.material;
    }
    if (!this.build(this.material, Math.max(0.5, budget - (now() - t0)))) return false;
    // After lost graphics the arrays let go after their upload are made again.
    releaseGroup(this.fixed, () => {
      const again = new TrackView(new THREE.Scene(), this.world, { crossings: this.crossings });
      again.material = this.material;
      while (!again.work(Infinity));
      return again.fixed;
    });
    return true;
  }

  /** Each frame: build a little more if needed, then refill the near plates and joint bars. */
  update(camera) {
    if (!this.done) this.done = this.work(4);
    if (!this.planned) return;
    const cx = camera.position.x, cz = camera.position.z;
    if (Math.hypot(cx - this.last.x, cz - this.last.z) < 2.5 && Math.abs(camera.position.y - (this.last.y ?? 0)) < 3) return;
    this.last.x = cx; this.last.z = cz; this.last.y = camera.position.y;
    const far = camera.position.y - this.terrain(cx, cz) > 45; // from the air the details are too small to see
    this.fill(this.plates, this.seats, cx, cz, far ? 0 : NEAR, (d, i, m, k) => {
      const x = d[i], y = d[i + 1], z = d[i + 2], h = d[i + 3], ch = Math.cos(h), sh = Math.sin(h);
      // Two seats per sleeper, one under each rail: local x across (right = (cos h, sin h)), z along (-forward).
      for (const side of [-1, 1]) {
        if (k >= m.instanceMatrix.count) return k;
        const e = m.instanceMatrix.array, o = k * 16;
        e[o] = ch; e[o + 1] = 0; e[o + 2] = sh; e[o + 3] = 0;
        e[o + 4] = 0; e[o + 5] = 1; e[o + 6] = 0; e[o + 7] = 0;
        e[o + 8] = -sh; e[o + 9] = 0; e[o + 10] = ch; e[o + 11] = 0;
        e[o + 12] = x + ch * RAIL * side; e[o + 13] = y; e[o + 14] = z + sh * RAIL * side; e[o + 15] = 1;
        k++;
      }
      return k;
    });
    this.fill(this.bars, this.joints, cx, cz, far ? 0 : NEAR, (d, i, m, k) => {
      if (k >= m.instanceMatrix.count) return k;
      const x = d[i], y = d[i + 1], z = d[i + 2], h = d[i + 3], side = d[i + 4], ch = Math.cos(h), sh = Math.sin(h);
      const e = m.instanceMatrix.array, o = k * 16;
      e[o] = ch; e[o + 1] = 0; e[o + 2] = sh; e[o + 3] = 0;
      e[o + 4] = 0; e[o + 5] = 1; e[o + 6] = 0; e[o + 7] = 0;
      e[o + 8] = -sh; e[o + 9] = 0; e[o + 10] = ch; e[o + 11] = 0;
      e[o + 12] = x + ch * RAIL * side; e[o + 13] = y; e[o + 14] = z + sh * RAIL * side; e[o + 15] = 1;
      return k + 1;
    });
  }

  fill(mesh, points, cx, cz, radius, put) {
    const d = points.data, stride = points.stride, r2 = radius * radius;
    let k = 0;
    if (radius > 0) {
      const c0 = Math.floor((cx - radius) / CELL), c1 = Math.floor((cx + radius) / CELL);
      const r0 = Math.floor((cz - radius) / CELL), r1 = Math.floor((cz + radius) / CELL);
      for (let i = c0; i <= c1; i++) for (let j = r0; j <= r1; j++) {
        const list = points.grid.get(i * 100003 + j);
        if (!list) continue;
        for (const n of list) {
          const o = n * stride, dx = d[o] - cx, dz = d[o + 2] - cz;
          if (dx * dx + dz * dz > r2) continue;
          k = put(d, o, mesh, k);
        }
      }
    }
    mesh.count = k;
    mesh.visible = k > 0;
    mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.group.removeFromParent();
    forgetGroup(this.fixed);
    this.group.traverse((m) => m.geometry?.dispose());
    this.detailMaterial.dispose();
    this.shineMaterial.dispose();
  }
}
