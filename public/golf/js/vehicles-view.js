// Instanced vehicle meshes and shared wheel, lamp, rotor and smoke batches.
import * as THREE from 'three';
import { markFinishes, packCabin, vehiclePaint, VEHICLE_LAMP, VEHICLE_TRIM, VEHICLE_ROOF, VEHICLE_DRIVER, VEHICLE_BURNT, VEHICLE_FIRE } from './vehicle-paint.js';
import { buildCloseBody, addTruckDetail, closeBodies, hasSunroof, ROOF_PANE, MIRROR_GLASS, LIVERY_WHITE } from './fleet-detail.js';
import { addWheelBrake } from './car-detail.js';
import { vehicleTrim, PUNCTURE } from './vehicle.js';
import { brokenLampMask } from './vehicle-impact.js';
import { modelSize } from './vehicle-variants.js';
import { Exotics } from './exotics.js';
import { buildPioneer, CrawlerTracks } from './vehicle-crawler.js';
import { shadeOutdoorInstances } from './canopy-shadows.js';
import { ackermann } from './drive-dynamics.js';
import { normalSignal, signalLit, signalMounts } from './car-signals.js';
import { LampGlow } from './car-lamp-glow.js';
import { buildCarBody, carVariant, hasCarBody, BODY_VARIANTS, CAR_EXTRAS, CAR_PANE } from './car-body.js';
import { markDoorGlass } from './car-theft-glass.js';
import { seatDriver } from './car-driver.js';
import { uploadPrefix } from './upload-prefix.js';

/** Models last built about twenty years ago (car-models.js): their paint has aged. */
const OLD_MODELS = new Set(['sedan2000']);
/** A car's own number from its id, 1/255 to 1: its dirt, paint type, seat trim and plate. 0 (no id) leaves these to its colour. */
function carSeed(id) {
  if (id === undefined || id === null) return 0;
  let h = 2166136261;
  for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (1 + (h >>> 0) % 255) / 255;
}

/** Indicator lamps drawn at once (4 per hazard car); bounded for mobile. */
const SIGNAL_LAMPS = 96;
const SIGNAL_AMBER = [1, 0.5, 0.04];

/** Wheelbase and track from a model's wheel layout, used for per-tyre steering. */
function axleLayout(wheels, hitch) {
  // Measure a semi's wheelbase to the tractor's drive axles. The trailer
  // follows its own arc about the kingpin.
  const front = wheels.filter((w) => w.front);
  const rear = wheels.filter((w) => !w.front && (hitch == null || w.z <= hitch + TRAILER_AXLES));
  const mean = (list, key) => list.reduce((sum, w) => sum + w[key], 0) / Math.max(1, list.length);
  const base = front.length && rear.length ? Math.abs(mean(front, 'z') - mean(rear, 'z')) : 0;
  const track = front.length ? Math.max(...front.map((w) => w.x)) - Math.min(...front.map((w) => w.x)) : 0;
  return { base, track };
}

// Ambient cars follow lane curves without a steering input. Infer the rack
// angle from signed curvature and ease over distance, so a stopped vehicle
// holds its lock and a low simulation tick rate doesn't make the tyres twitch.
function trafficSteer(s, frame, x, z, heading, speed, base, limit, elapsed) {
  const dx = x - (s.turnX ?? x), dz = z - (s.turnZ ?? z);
  const travel2 = dx * dx + dz * dz;
  let yaw = heading - (s.turnHeading ?? heading);
  yaw -= Math.round(yaw / (2 * Math.PI)) * (2 * Math.PI);
  // Don't turn a camera cut, snapshot correction or crash spin into full lock.
  const reset = s.turnFrame !== frame - 1 || elapsed > 0.25 || elapsed < 0
    || travel2 > 25 || Math.abs(yaw) > 0.6;
  s.turnX = x; s.turnZ = z; s.turnHeading = heading; s.turnFrame = frame;
  if (reset) { s.turnAngle = 0; return 0; }
  if (travel2 < 1e-6 || Math.abs(speed) < 0.05) return s.turnAngle;
  if (yaw === 0 && s.turnAngle === 0) return 0;
  const travel = Math.sqrt(travel2);
  const target = THREE.MathUtils.clamp(Math.atan(base * yaw * Math.sign(speed) / travel), -limit, limit);
  s.turnAngle += (target - s.turnAngle) * travel / (travel + 0.38);
  if (Math.abs(s.turnAngle) < 0.001) s.turnAngle = 0;
  return s.turnAngle;
}

// ---------- geometry builder ----------

const _va = new THREE.Vector3();
const _vb = new THREE.Vector3();
const _normals = new THREE.Matrix3();
const UNTAGGED = [0, 0, 0, 0];
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

/** Matrix from a position, an XYZ rotation and a scale (build time only: allocates). */
export function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}

/**
 * Collects triangles with a flat vertex colour per part, then emits one non-indexed geometry
 * (position, normal, color) ready for merging into a single instanced draw call. Winding is
 * fixed automatically from an outward hint, so parts can be described without care for order.
 */
export class Mesher {
  constructor() {
    /** @type {number[]} */ this.p = [];
    /** @type {number[]} */ this.n = [];
    /** @type {number[]} */ this.c = [];
    /** Door and glass tags per vertex ([door, hinge x, hinge z, pane + 1]), kept only once a tag is set. */
    /** @type {number[]} */ this.d = [];
    /** @type {number[] | null} */ this.tag = null;
    /** Per-vertex details for the paint shader, [finish, a, b, c] with finish 0 for none, kept only once one is set. */
    /** @type {number[]} */ this.x = [];
  }

  /** Give the triangle just added a finish and three details per corner (car-parts.js FINE); its colour stays its class. */
  detail(finish, a, b, c) {
    const { x } = this, before = (this.p.length / 3 - 3) * 4;
    while (x.length < before) x.push(0);
    x.push(finish, a[0], a[1], a[2], finish, b[0], b[1], b[2], finish, c[0], c[1], c[2]);
  }

  /** Tag the vertices just added with the current `tag` (zero-filled before the first tag). */
  #tagLast(count) {
    if (!this.tag && !this.d.length) return;
    const before = this.p.length / 3 - count;
    while (this.d.length < before * 4) this.d.push(0);
    const t = this.tag ?? UNTAGGED;
    for (let i = 0; i < count; i++) this.d.push(t[0], t[1], t[2], t[3]);
  }

  /**
   * One triangle. `want` is an outward direction used to fix the winding; `na..nc` optional
   * per-vertex normals (otherwise the face normal).
   */
  tri(a, b, c, shade, want = null, na = null, nb = null, nc = null) {
    _va.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    _vb.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    _va.cross(_vb);
    const len = _va.length();
    if (len < 1e-10) return this;
    _va.multiplyScalar(1 / len);
    if (want && _va.x * want[0] + _va.y * want[1] + _va.z * want[2] < 0) {
      let swap = b; b = c; c = swap;
      swap = nb; nb = nc; nc = swap;
      _va.negate();
    }
    // Written out number by number: a car body is thousands of these, and spreading the points made megabytes of garbage.
    const { p, c: colours } = this;
    p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.#normal(na); this.#normal(nb); this.#normal(nc);
    for (let i = 0; i < 3; i++) colours.push(shade[0], shade[1], shade[2]);
    this.#tagLast(3);
    return this;
  }

  /** A vertex normal, or the face's own (left in `_va` by tri). */
  #normal(n) {
    if (n) this.n.push(n[0], n[1], n[2]);
    else this.n.push(_va.x, _va.y, _va.z);
  }

  quad(a, b, c, d, shade, want) { return this.tri(a, b, c, shade, want).tri(a, c, d, shade, want); }

  /**
   * Append a three.js geometry (its own normals) transformed by `matrix`, in one flat `shade`, or
   * with its own `color` attribute when `shade` is null.
   */
  geometry(geo, shade, matrix = null) {
    const { position, normal, color } = geo.attributes;
    this.#append(position.array, normal.array, geo.index?.array ?? null, shade, color?.array, matrix);
    geo.dispose();
    return this;
  }

  /** Vertices (through `index` when there is one) in single precision, as a buffer would hold them, scaled by w, h, d first. */
  #append(pos, nor, index, shade, colours, matrix, w = 1, h = 1, d = 1) {
    const { p, n, c } = this, f = Math.fround, count = index ? index.length : pos.length / 3;
    if (matrix) _normals.getNormalMatrix(matrix);
    for (let i = 0; i < count; i++) {
      const at = 3 * (index ? index[i] : i);
      _va.set(f(pos[at] * w), f(pos[at + 1] * h), f(pos[at + 2] * d));
      _vb.set(f(nor[at]), f(nor[at + 1]), f(nor[at + 2]));
      if (matrix) { _va.applyMatrix4(matrix); _vb.applyNormalMatrix(_normals); }
      p.push(f(_va.x), f(_va.y), f(_va.z));
      n.push(f(_vb.x), f(_vb.y), f(_vb.z));
      if (shade) c.push(shade[0], shade[1], shade[2]);
      else c.push(colours[at], colours[at + 1], colours[at + 2]);
    }
    this.#tagLast(count);
  }

  box(w, h, d, x, y, z, shade, rx = 0, ry = 0, rz = 0) {
    this.#append(UNIT_BOX.attributes.position.array, UNIT_BOX.attributes.normal.array, UNIT_BOX.index.array, shade, null, M(x, y, z, rx, ry, rz), w, h, d);
    return this;
  }

  /** A tapered rod from point a (radius ra) to point b (radius rb). */
  beam(a, b, ra, rb, shade, seg = 6) {
    const from = new THREE.Vector3(...a);
    const dir = new THREE.Vector3(...b).sub(from);
    const len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const mid = from.addScaledVector(dir, 0.5);
    const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
    return this.geometry(new THREE.CylinderGeometry(rb, ra, len, seg), shade, m);
  }

  /** Extrude a side profile `[[z, y]...]` (any winding, may be concave) between x0 and x1. */
  extrude(profile, x0, x1, shade) {
    const tris = THREE.ShapeUtils.triangulateShape(profile.map(([z, y]) => new THREE.Vector2(z, y)), []);
    for (const [i, j, k] of tris) {
      const A = profile[i], B = profile[j], C = profile[k];
      this.tri([x1, A[1], A[0]], [x1, B[1], B[0]], [x1, C[1], C[0]], shade, [1, 0, 0]);
      this.tri([x0, A[1], A[0]], [x0, B[1], B[0]], [x0, C[1], C[0]], shade, [-1, 0, 0]);
    }
    let area = 0;
    for (let i = 0; i < profile.length; i++) {
      const [z0, y0] = profile[i];
      const [z1, y1] = profile[(i + 1) % profile.length];
      area += z0 * y1 - z1 * y0;
    }
    const s = area > 0 ? 1 : -1;
    for (let i = 0; i < profile.length; i++) {
      const [za, ya] = profile[i];
      const [zb, yb] = profile[(i + 1) % profile.length];
      // Outward normal of a counter-clockwise (z, y) edge is (dy, -dz).
      const want = [0, -(zb - za) * s, (yb - ya) * s];
      this.quad([x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb], shade, want);
    }
    return this;
  }

  /**
   * A smooth-shaded loft along +Y through elliptical rings `[y, halfX, halfZ, centreZ = 0, centreX = 0]`,
   * with flat caps, optionally transformed by `matrix`.
   */
  loft(rings, seg, shade, matrix = null, caps = true) {
    const sub = new Mesher();
    const ring = (r) => {
      const [y, hx, hz, cz = 0, cx = 0] = r;
      const pts = [];
      for (let k = 0; k < seg; k++) {
        const t = ((k + 0.5) / seg) * Math.PI * 2;
        const c = Math.cos(t), s = Math.sin(t);
        const nx = c / Math.max(hx, 1e-3), nz = s / Math.max(hz, 1e-3);
        const l = Math.hypot(nx, nz);
        pts.push({ p: [cx + hx * c, y, cz + hz * s], n: [nx / l, 0, nz / l] });
      }
      return pts;
    };
    const R = rings.map(ring);
    for (let r = 0; r < R.length - 1; r++) {
      for (let k = 0; k < seg; k++) {
        const a = R[r][k], b = R[r][(k + 1) % seg], c = R[r + 1][(k + 1) % seg], d = R[r + 1][k];
        const want = [a.n[0] + b.n[0], 0, a.n[2] + b.n[2]];
        sub.tri(a.p, b.p, c.p, shade, want, a.n, b.n, c.n);
        sub.tri(a.p, c.p, d.p, shade, want, a.n, c.n, d.n);
      }
    }
    if (caps) {
      for (const [r, dir] of [[0, -1], [R.length - 1, 1]]) {
        const [y, , hz, cz = 0, cx = 0] = rings[r];
        if (hz <= 0) continue;
        const centre = [cx, y, cz];
        for (let k = 0; k < seg; k++) sub.tri(centre, R[r][k].p, R[r][(k + 1) % seg].p, shade, [0, dir, 0]);
      }
    }
    this.#append(sub.p, sub.n, null, shade, null, matrix);
    return this;
  }

  /** The collected triangles as a BufferGeometry (position, normal, color). */
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.d.length) {
      while (this.d.length < this.p.length / 3 * 4) this.d.push(0);
      g.setAttribute('aDoor', new THREE.Float32BufferAttribute(this.d, 4));
    }
    if (this.x.length) {
      while (this.x.length < this.p.length / 3 * 4) this.x.push(0);
      g.setAttribute('aDetail', new THREE.Float32BufferAttribute(this.x, 4)); // folded into colour and finish by markFinishes
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// ---------- vehicle designs ----------

/** Fallback sizes (metres) for kinds the caller's table does not give. */
export const DEFAULT_DIMS = {
  crawler: { length: 4.9, width: 1.95, height: 1.825 },
  roadster: { length: 4.02, width: 1.76, height: 1.30 },
  vesper: { length: 4.48, width: 1.88, height: 1.26 },
  coupe: { length: 4.48, width: 1.88, height: 1.26 },
  rally: { length: 4.08, width: 1.8, height: 1.49 },
  car: { length: 4.5, width: 1.8, height: 1.47 },
  suv: { length: 4.8, width: 1.95, height: 1.86 },
  pickup: { length: 5.7, width: 2.0, height: 1.94 },
  truck: { length: 8.0, width: 2.45, height: 3.4 },
  police: { length: 4.9, width: 1.9, height: 1.55 },
  cart: { length: 2.4, width: 1.2, height: 1.9 },
  heli: { length: 9.0, width: 2.2, height: 2.9 },
};

/** Every vehicle kind this module draws. */
export const VEHICLE_KINDS = Object.keys(DEFAULT_DIMS);

// Authored linear-light colours. Body paint is tinted per instance.
const PAINT = [1, 1, 1];
const CART_PAINT = [0.97, 0.96, 0.92];
const GLASS = [0.035, 0.045, 0.06];
const DARK = [0.04, 0.04, 0.045];
const TRIM = [0.5, 0.51, 0.53];
const TYRE = [0.022, 0.022, 0.024];
const BOX = [0.86, 0.86, 0.83];
const SEAT = [0.035, 0.035, 0.04];
const BLACK = [0.018, 0.018, 0.022];
const WHITE = [0.9, 0.9, 0.9];
const SEDAN_BLACK = [0.025, 0.028, 0.032];
const HEAD_LENS = [0.24, 0.28, 0.31];
const TAIL_LENS = [0.33, 0.025, 0.034];
const REVERSE_LENS = [0.214, 0.229, 0.236];
const STOP_LENS = [0.185, 0.018, 0.026];
const CLUBSPORT_STRIPE = [0.73, 0.56, 0.29];
const TRAIL_METAL = [0.063, 0.074, 0.082];
const TRAIL_BOARD = [0.62, 0.29, 0.071];
const SPRINT_GRAPHIC = [0.67, 0.77, 0.13];
const SPRINT_AERO = [0.049, 0.054, 0.062];

/** Side profile with semicircular wheel arches cut up from the sill. top: front-bottom to rear-bottom. */
function withArches(top, sill, arches) {
  const pts = top.slice();
  for (const [zc, yc, r] of arches.slice().sort((a, b) => b[0] - a[0])) {
    const t0 = Math.asin(THREE.MathUtils.clamp((sill - yc) / r, -1, 1));
    const n = 8;
    for (let k = 0; k <= n; k++) {
      const t = t0 + ((Math.PI - 2 * t0) * k) / n;
      pts.push([zc + r * Math.cos(t), yc + r * Math.sin(t)]);
    }
  }
  return pts;
}

/** Extrude a profile on both sides of the centre line between |x| = a and |x| = b. */
function pair(m, profile, a, b, shade) { m.extrude(profile, a, b, shade); m.extrude(profile, -b, -a, shade); }


/** A stamped cart panel with bevelled corners. Each ring is [height, half width, nose, tail, bevel]. */
function cartPanel(m, rings, shade) {
  const rows = rings.map(([y, w, front, rear, b]) => [
    [-w + b, y, front], [w - b, y, front], [w, y, front + b], [w, y, rear - b],
    [w - b, y, rear], [-w + b, y, rear], [-w, y, rear - b], [-w, y, front + b],
  ]);
  for (let row = 0; row < rows.length - 1; row++) {
    const lower = rows[row], upper = rows[row + 1];
    for (let i = 0; i < lower.length; i++) {
      const j = (i + 1) % lower.length;
      const normal = [lower[j][2] - lower[i][2], 0, lower[i][0] - lower[j][0]];
      m.quad(lower[i], upper[i], upper[j], lower[j], shade, normal);
    }
  }
  for (const [ring, normal] of [[rows[0], [0, -1, 0]], [rows.at(-1), [0, 1, 0]]]) {
    for (let n = 1; n < ring.length - 1; n++) m.tri(ring[0], ring[n], ring[n + 1], shade, normal);
  }
}

/** Fixed coachwork shared by the free-roam fleet and each golfer's individually coloured cart. */
export function buildGolfCart(m, body = CART_PAINT, accent = PAINT) {
  const seat = [0.31, 0.27, 0.19], dash = [0.07, 0.075, 0.068];
  m.box(0.82, 0.13, 2.08, 0, 0.33, 0, DARK);
  cartPanel(m, [[0.39, 0.53, -1.10, 1.10, 0.12], [0.48, 0.57, -1.13, 1.12, 0.12]], dash);
  cartPanel(m, [[0.50, 0.51, -1.095, -0.50, 0.12], [0.68, 0.56, -1.145, -0.48, 0.15],
    [0.82, 0.55, -1.12, -0.47, 0.14], [0.96, 0.48, -0.86, -0.49, 0.13]], body);
  cartPanel(m, [[0.45, 0.52, -0.20, 1.08, 0.12], [0.71, 0.56, -0.20, 1.14, 0.11],
    [0.78, 0.53, -0.19, 1.09, 0.1]], body);
  cartPanel(m, [[0.75, 0.50, -0.21, 0.30, 0.11], [0.83, 0.54, -0.24, 0.32, 0.10],
    [0.86, 0.50, -0.20, 0.30, 0.10]], seat);
  m.box(1.02, 0.29, 0.12, 0, 1.11, 0.345, seat, -0.10);
  m.box(0.96, 0.22, 0.026, 0, 1.095, 0.415, dash, -0.10);
  m.box(1.01, 0.065, 0.24, 0, 0.945, -0.59, dash);
  m.box(0.28, 0.026, 0.13, -0.24, 0.989, -0.54, GLASS);
  for (const x of [-0.37, 0.37]) {
    m.box(0.20, 0.066, 0.033, x, 0.76, -1.133, [0.86, 0.9, 0.83]);
    m.box(0.14, 0.074, 0.04, x, 0.69, 1.135, [0.53, 0.036, 0.022]);
  }
  for (const side of [-1, 1]) {
    m.box(0.08, 0.067, 0.64, side * 0.55, 0.445, -0.27, DARK);
    m.box(0.04, 0.02, 0.50, side * 0.55, 0.484, -0.27, TRIM);
    m.beam([side * 0.51, 0.9, -0.82], [side * 0.51, 1.8, -0.63], 0.02, 0.022, TRIM);
    m.beam([side * 0.50, 0.76, 0.67], [side * 0.50, 1.8, 0.53], 0.022, 0.021, DARK);
    m.beam([side * 0.53, 0.835, -0.08], [side * 0.53, 1.01, -0.095], 0.018, 0.019, DARK);
    m.beam([side * 0.53, 1.01, -0.095], [side * 0.53, 1.04, 0.32], 0.023, 0.023, DARK);
    const x = side * 0.26, fabric = side < 0 ? [0.035, 0.09, 0.18] : [0.24, 0.07, 0.045];
    m.beam([x, 0.80, 0.84], [x, 1.44, 0.98], 0.105, 0.134, fabric, 10);
    m.beam([x, 1.08, 0.90], [x, 1.12, 0.91], 0.131, 0.131, seat, 10);
    m.beam([x, 1.41, 0.975], [x, 1.46, 0.987], 0.137, 0.137, DARK, 10);
    for (const [offset, height] of [[-0.059, 1.59], [0, 1.71], [0.066, 1.64]]) {
      m.beam([x + offset, 1.43, 0.98], [x + offset * 1.3, height, 1.026], 0.0075, 0.006, TRIM, 5);
      m.box(0.061, 0.030, 0.036, x + offset * 1.3 + 0.018, height, 1.027, dash, 0, side * 0.32, 0.16);
    }
  }
  m.box(1.04, 0.05, 0.045, 0, 1.20, 1.045, DARK);
  m.box(1.02, 0.10, 0.072, 0, 0.43, -1.164, DARK);
  m.box(1.02, 0.10, 0.072, 0, 0.43, 1.164, DARK);
  cartPanel(m, [[1.78, 0.57, -0.99, 0.74, 0.10], [1.82, 0.6, -1.02, 0.78, 0.12]], dash);
  cartPanel(m, [[1.821, 0.6, -1.02, 0.78, 0.12], [1.865, 0.59, -1.00, 0.76, 0.14],
    [1.9, 0.49, -0.88, 0.64, 0.14]], accent);
  m.beam([-0.28, 0.85, -0.67], [-0.28, 1.12, -0.42], 0.019, 0.023, DARK);
}

export const CART_STEERING_RADIUS = 0.15;

export function cartSteeringWheel() {
  const m = new Mesher();
  m.geometry(new THREE.TorusGeometry(CART_STEERING_RADIUS, 0.016, 6, 16), DARK);
  for (const a of [Math.PI / 6, Math.PI * 5 / 6, -Math.PI / 2]) {
    m.beam([0, 0, 0], [Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0], 0.014, 0.011, DARK, 5);
  }
  return m.build();
}

// Cross sections along the sedan (z, shoulder width, shoulder height, belt height, deck crown).
const SEDAN_SECTIONS = [
  [-2.25, .695, .463, .615, .671], [-2.13, .815, .49, .681, .704],
  [-1.61, .891, .716, .75, .782], [-1.005, .889, .716, .785, .817],
  [-.84, .889, .715, .797, .829], [.95, .894, .72, .821, .851],
  [1.47, .9, .717, .799, .83], [1.99, .855, .568, .751, .79],
  [2.15, .809, .492, .722, .75], [2.25, .70, .433, .669, .719],
];
const SEDAN = { sections: SEDAN_SECTIONS, axles: [-1.42, 1.38], arch: .37, sill: .33, well: .59, underbody: 4.1 };
const PICKUP = {
  sections: [[-2.85, .797, .54, .836, .88], [-2.70, .916, .66, .956, .995], [-2.18, .985, .865, 1.02, 1.064],
    [-1.54, .984, .866, 1.049, 1.104], [-1.34, .974, .86, 1.063, 1.11], [.435, .972, .863, .915, .963],
    [1.87, .986, .854, .918, .954], [2.62, .961, .656, .890, .928], [2.85, .874, .54, .845, .891]],
  axles: [-1.90, 1.85], arch: .445, sill: .4, well: .66, underbody: 5.25,
};
const SUV = {
  sections: [[-2.392, .797, .53, .800, .878], [-2.26, .892, .62, .884, .934], [-1.75, .968, .829, .951, .983],
    [-1.13, .966, .832, 1.010, 1.058], [-.89, .967, .831, 1.031, 1.068], [.38, .968, .831, 1.036, 1.069],
    [1.49, .968, .830, 1.027, 1.060], [2.18, .931, .698, 1.017, 1.050], [2.392, .837, .545, .936, 1.019]],
  axles: [-1.5, 1.48], arch: .429, sill: .38, well: .647, underbody: 4.41,
};
const DELIVERY_CAB = {
  sections: [[-3.991, .905, .693, 1.428, 1.486], [-3.86, 1.014, .857, 1.481, 1.553],
    [-3.39, 1.126, 1.081, 1.613, 1.653], [-2.73, 1.153, 1.125, 1.631, 1.678],
    [-1.62, 1.139, 1.084, 1.587, 1.633], [-1.50, 1.086, 1.040, 1.543, 1.584]],
  axles: [-2.75], arch: .565, sill: .50, well: .77, underbody: 2.34,
};

function bodySection(sections, z) {
  const end = sections.findIndex(([at]) => at >= z);
  if (end <= 0) return end === 0 ? sections[0] : sections.at(-1);
  const a = sections[end - 1], b = sections[end];
  const t = (z - a[0]) / (b[0] - a[0]);
  return [z, ...a.slice(1).map((value, i) => value + (b[i + 1] - value) * t)];
}

function bodySide(profile, z) {
  const [, w, shoulder, belt] = bodySection(profile.sections, z);
  const d = Math.min(...profile.axles.map(axle => Math.abs(z - axle)));
  const arch = Math.sqrt(Math.max(0, profile.arch ** 2 - d ** 2));
  return [[w - .066 + arch * .085, profile.sill + arch], [w, shoulder], [w * .951, belt]];
}

function bodySidePoint(profile, side, z, y, lift) {
  const points = bodySide(profile, z);
  const [a, b] = y < points[1][1] ? points : points.slice(1);
  const t = (y - a[1]) / (b[1] - a[1]);
  return [side * (a[0] + (b[0] - a[0]) * t + lift), y, z];
}

function bodyShell(m, profile, body, police = false) {
  const { sections, axles, arch, sill, well, underbody } = profile;
  const archStations = axles.flatMap(z => Array.from({ length: 7 }, (_, i) => z + Math.cos(Math.PI * i / 6) * arch));
  const stations = [...new Set([...sections.map(([z]) => z), ...archStations])].sort((a, b) => a - b);
  m.box(well * 1.73, .11, underbody, 0, sill + .04, (sections[0][0] + sections.at(-1)[0]) / 2, DARK);
  for (const side of [-1, 1]) {
    const lowerPaint = (a, b) => police && a >= -1.005 && b <= .95 ? PAINT : body;
    const band = (rows, a, b) => {
      const left = bodySide(profile, a).map(([x, y]) => [side * x, y, a]);
      const right = bodySide(profile, b).map(([x, y]) => [side * x, y, b]);
      m.quad(left[rows - 1], right[rows - 1], right[rows], left[rows], lowerPaint(a, b), [side, 0, 0]);
      if (rows === 1 && (left[0][1] > sill + .002 || right[0][1] > sill + .002)) {
        m.quad(left[0], [side * well, left[0][1], a], [side * well, right[0][1], b], right[0], DARK, [0, -1, 0]);
      }
    };
    for (let i = 1; i < stations.length; i++) band(1, stations[i - 1], stations[i]);
    for (let i = 1; i < sections.length; i++) band(2, sections[i - 1][0], sections[i][0]);
  }
  // Carry matching strips across the top without tessellating the deck at every arch.
  const deck = sections.map(([z, w, , belt, crown]) => [
    [-w * .951, belt, z], [-w * .62, crown, z], [w * .62, crown, z], [w * .951, belt, z],
  ]);
  for (let i = 1; i < deck.length; i++) {
    for (let j = 1; j < 4; j++) m.quad(deck[i - 1][j - 1], deck[i - 1][j], deck[i][j], deck[i][j - 1], body, [0, 1, 0]);
  }
  for (const [row, end] of [[deck[0], -1], [deck.at(-1), 1]]) {
    const z = row[0][2];
    const [lip, shoulder] = bodySide(profile, z);
    const ring = [row[0], row[1], row[2], row[3], [...shoulder, z], [...lip, z], [-lip[0], lip[1], z], [-shoulder[0], shoulder[1], z]];
    const middle = [0, sill + .12, z];
    for (let i = 0; i < ring.length; i++) m.tri(middle, ring[i], ring[(i + 1) % ring.length], body, [0, 0, end]);
  }
}

function bodyMark(m, profile, side, z0, z1, y0, y1, colour, lift = .006) {
  m.quad(bodySidePoint(profile, side, z0, y0, lift), bodySidePoint(profile, side, z1, y0, lift),
    bodySidePoint(profile, side, z1, y1, lift), bodySidePoint(profile, side, z0, y1, lift), colour, [side, 0, 0]);
}

/** A window or grille with a narrow gasket, modeled as two faces in the same body batch. */
function insetPane(m, corners, colour, normal, frame = BLACK, inset = .055) {
  m.quad(...corners, frame, normal);
  const centre = corners[0].map((_, axis) => corners.reduce((sum, point) => sum + point[axis], 0) / 4);
  const pane = corners.map(point => point.map((value, axis) => value + (centre[axis] - value) * inset + normal[axis] * .003));
  m.quad(...pane, colour, normal);
}

function sedanCabin(m, body, police) {
  const front = s => [s * .802, .821, -.94], frontRoof = s => [s * .647, 1.393, -.415];
  const rear = s => [s * .808, .831, 1.31], rearRoof = s => [s * .631, 1.377, .693];
  insetPane(m, [front(-1), front(1), frontRoof(1), frontRoof(-1)], GLASS, [0, 0, -1]);
  insetPane(m, [rear(1), rear(-1), rearRoof(-1), rearRoof(1)], GLASS, [0, 0, 1]);
  m.quad([-.143, 1.273, .819], [.143, 1.273, .819], [.130, 1.315, .772], [-.130, 1.315, .772], STOP_LENS, [0, 0, 1]);
  for (const side of [-1, 1]) {
    const roofPost = [side * .64, 1.39, .21], sillPost = [side * .812, .839, .29];
    insetPane(m, [front(side), sillPost, roofPost, frontRoof(side)], GLASS, [side, 0, 0], BLACK, .07);
    insetPane(m, [sillPost, rear(side), rearRoof(side), roofPost], GLASS, [side, 0, 0], BLACK, .10);
    for (const z of [-.81, .27, .933]) {
      const shoulder = bodySide(SEDAN, z)[1][1];
      bodyMark(m, SEDAN, side, z, z + .011, .384, shoulder, BLACK);
      bodyMark(m, SEDAN, side, z, z + .011, shoulder, .775, BLACK);
    }
    bodyMark(m, SEDAN, side, -.78, .94, .765, .773, TRIM);
    bodyMark(m, SEDAN, side, .043, .183, .716, .743, DARK, .012);
    bodyMark(m, SEDAN, side, .683, .816, .716, .743, DARK, .012);
    m.quad([side * .789, .869, -.842], [side * .87, .893, -.832], [side * .881, .902, -.751],
      [side * .791, .884, -.773], DARK, [0, 1, 0]);
    const mirror = [[side * .827, .907, -.731], [side * .952, .909, -.721], [side * .945, .960, -.727], [side * .835, .965, -.739]];
    const nose = [side * .884, .936, -.877];
    const sides = [[0, -1, 0], [side, 0, 0], [0, 1, 0], [-side, 0, 0]];
    for (let i = 0; i < mirror.length; i++) m.tri(nose, mirror[i], mirror[(i + 1) % mirror.length], body, sides[i]);
    insetPane(m, mirror, MIRROR_GLASS, [0, 0, 1], DARK, .14);
  }
  const frontCrown = [0, 1.438, -.431], rearCrown = [0, 1.432, .755];
  const roof = police ? PAINT : body;
  for (const side of [-1, 1]) {
    m.quad(frontRoof(side), frontCrown, rearCrown, rearRoof(side), roof, [0, 1, 0]);
  }
  m.tri(frontRoof(-1), frontCrown, frontRoof(1), roof, [0, 0, -1]);
  m.tri(rearRoof(1), rearCrown, rearRoof(-1), roof, [0, 0, 1]);
}

function sedanFascia(m, police) {
  const front = [0, 0, -1], rear = [0, 0, 1];
  function rect(x0, x1, y0, y1, z, colour, normal) {
    m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], colour, normal);
  }
  rect(-.48, .48, .358, .404, -2.253, DARK, front);
  insetPane(m, [[-.345, .481, -2.251], [.345, .481, -2.251], [.395, .605, -2.251], [-.395, .605, -2.251]], DARK, front, TRIM, .075);
  for (const y of [.510, .542, .574]) rect(-.325, .325, y, y + .006, -2.258, TRIM, front);
  m.quad([-.025, .629, -2.254], [0, .608, -2.254], [.025, .629, -2.254], [0, .647, -2.254], TRIM, front);
  rect(-.623, .623, .355, .400, 2.253, DARK, rear);
  rect(-.123, .123, .650, .665, 2.253, TRIM, rear);
  rect(-.161, .161, .454, .566, 2.253, BLACK, rear);
  rect(-.143, .143, .470, .549, 2.257, [.43, .45, .46], rear);
  for (const x of [-.1, -.066, -.034, .028, .06, .094]) rect(x, x + .013, .494, .520, 2.26, [.068, .084, .091], rear);
  for (const side of [-1, 1]) {
    const lamp = (z, y0, y1, near, far) => [[side * near, y0, z], [side * far, y0 + .022, z],
      [side * (far + .014), y1, z], [side * (near - .015), y1 - .012, z]];
    insetPane(m, lamp(-2.251, .513, .627, .400, .628), HEAD_LENS, front, DARK, .14);
    insetPane(m, lamp(2.251, .550, .661, .355, .629), TAIL_LENS, rear, DARK, .12);
    rect(side * .406, side * .546, .567, .600, 2.257, REVERSE_LENS, rear);
    rect(side * .521, side * .603, .577, .592, -2.257, [.72, .50, .16], front);
    // Wrap each lamp around the near shoulder with a small fixed reflector.
    m.quad([side * .621, .535, -2.253], [side * .755, .557, -2.19], [side * .779, .635, -2.167],
      [side * .646, .616, -2.253], [.45, .25, .073], [side * .5, 0, -1]);
    m.quad([side * .627, .568, 2.253], [side * .758, .582, 2.195], [side * .79, .658, 2.16],
      [side * .641, .65, 2.253], [.22, .021, .027], [side * .5, 0, 1]);
  }
  if (police) {
    m.box(1.25, .052, .255, 0, 1.456, .15, DARK);
    m.box(.86, .068, .072, 0, .423, -2.255, DARK);
    for (const s of [-1, 1]) m.box(.048, .247, .070, s * .355, .458, -2.251, DARK);
  }
}

function sedan(m, police) {
  const body = police ? SEDAN_BLACK : PAINT;
  bodyShell(m, SEDAN, body, police);
  sedanCabin(m, body, police);
  sedanFascia(m, police);
}

function pickupBody(m) {
  bodyShell(m, PICKUP, PAINT);
  const front = s => [s * .894, 1.079, -1.40], roofFront = s => [s * .773, 1.828, -.765];
  const rear = s => [s * .890, 1.064, .43], roofRear = s => [s * .791, 1.849, .269];
  insetPane(m, [front(-1), front(1), roofFront(1), roofFront(-1)], GLASS, [0, 0, -1]);
  insetPane(m, [rear(1), rear(-1), roofRear(-1), roofRear(1)], GLASS, [0, 0, 1], DARK, .14);
  faceStrip(m, -.172, .172, 1.781, 1.828, .305, STOP_LENS, 1);
  const crownFront = [0, 1.892, -.757], crownRear = [0, 1.916, .291];
  for (const side of [-1, 1]) {
    const post = [side * .79, 1.846, -.225], sill = [side * .902, 1.017, -.023];
    insetPane(m, [front(side), sill, post, roofFront(side)], GLASS, [side, 0, 0], DARK, .078);
    insetPane(m, [sill, rear(side), roofRear(side), post], GLASS, [side, 0, 0], DARK, .125);
    m.quad(roofFront(side), crownFront, crownRear, roofRear(side), PAINT, [0, 1, 0]);
    for (const z of [-1.245, -.105, .428]) {
      const shoulder = bodySide(PICKUP, z)[1][1];
      const [, , , belt] = bodySection(PICKUP.sections, z);
      bodyMark(m, PICKUP, side, z, z + .013, .486, shoulder, DARK);
      bodyMark(m, PICKUP, side, z, z + .013, shoulder, belt - .022, DARK);
    }
    for (const z of [-.390, .245]) bodyMark(m, PICKUP, side, z, z + .188, .885, .924, BLACK, .012);
    m.box(.076, .039, .116, side * .910, 1.139, -1.205, DARK);
    m.box(.167, .137, .126, side * .971, 1.213, -1.216, PAINT, 0, side * .12);
    m.quad([side * .919, 1.167, -1.148], [side * 1.035, 1.171, -1.133], [side * 1.028, 1.255, -1.131],
      [side * .923, 1.258, -1.146], MIRROR_GLASS, [0, 0, 1]);

    // Folded bed sides, separate hard cap and dark inner liner.
    const sillSide = [side * .936, .942, 2.83], frontSide = [side * .959, .95, .43];
    const rearCap = [side * .925, 1.294, 2.808], frontCap = [side * .971, 1.357, .432];
    const rearInside = [side * .825, 1.294, 2.748], frontInside = [side * .843, 1.357, .481];
    m.quad(frontSide, sillSide, rearCap, frontCap, PAINT, [side, 0, 0]);
    m.quad(frontCap, rearCap, rearInside, frontInside, DARK, [0, 1, 0]);
    m.quad(frontInside, rearInside, [side * .813, .974, 2.74], [side * .829, .975, .48], DARK, [-side, 0, 0]);
  }
  m.tri(roofFront(-1), crownFront, roofFront(1), PAINT, [0, 0, -1]);
  m.tri(roofRear(-1), roofRear(1), crownRear, PAINT, [0, 0, 1]);
  m.quad([-.837, .974, .48], [.837, .974, .48], [.815, .973, 2.747], [-.815, .973, 2.747], [.054, .061, .062], [0, 1, 0]);
  m.quad([-.83, .976, .479], [.83, .976, .479], [.838, 1.341, .484], [-.838, 1.341, .484], DARK, [0, 0, 1]);
  for (let i = -4; i <= 4; i++) {
    const x = i * .168;
    m.quad([x, .977, .515], [x + .026, .977, .515], [x + .026, .976, 2.693], [x, .976, 2.693], [.093, .098, .10], [0, 1, 0]);
  }

  const frontClip = [0, 0, -1], tail = [0, 0, 1];
  const bumper = (x0, x1, y0, y1, z, colour, facing) => m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], colour, facing);
  insetPane(m, [[-.491, .611, -2.852], [.491, .611, -2.852], [.569, .836, -2.852], [-.569, .836, -2.852]], DARK, frontClip, TRIM, .079);
  for (const y of [.653, .696, .742, .782]) bumper(-.48, .48, y, y + .012, -2.860, [.32, .34, .36], frontClip);
  bumper(-.711, .711, .462, .515, -2.854, DARK, frontClip);
  bumper(-.794, .794, .523, .575, 2.853, DARK, tail);
  bumper(-.72, .72, .597, .618, 2.855, TRIM, tail);
  m.quad([-.906, .873, 2.851], [.906, .873, 2.851], [.925, 1.294, 2.808], [-.925, 1.294, 2.808], PAINT, tail);
  m.quad([-.822, .974, 2.74], [.822, .974, 2.74], [.825, 1.294, 2.748], [-.825, 1.294, 2.748], DARK, [0, 0, -1]);
  m.quad([-.925, 1.294, 2.808], [.925, 1.294, 2.808], [.825, 1.294, 2.748], [-.825, 1.294, 2.748], DARK, [0, 1, 0]);
  const gate = (x, y, lift = .003) => [x, y, 2.851 - (y - .873) * .043 / .421 + lift];
  function gateTrim(x0, x1, y0, y1, colour, lift) {
    m.quad(gate(x0, y0, lift), gate(x1, y0, lift), gate(x1, y1, lift), gate(x0, y1, lift), colour, tail);
  }
  gateTrim(-.620, .620, 1.049, 1.060, [.24, .26, .27]);
  gateTrim(-.122, .122, 1.179, 1.228, BLACK);
  gateTrim(-.084, .084, 1.203, 1.222, TRIM, .007);
  bumper(-.151, .151, .638, .743, 2.854, BLACK, tail);
  bumper(-.131, .131, .652, .731, 2.858, [.43, .45, .46], tail);
  for (const x of [-.096, -.067, -.037, .028, .058, .088]) bumper(x, x + .011, .675, .705, 2.860, DARK, tail);
  for (const side of [-1, 1]) {
    insetPane(m, [[side * .566, .672, -2.853], [side * .729, .689, -2.853], [side * .751, .829, -2.852],
      [side * .561, .829, -2.852]], HEAD_LENS, frontClip, DARK, .14);
    m.quad([side * .740, .706, -2.852], [side * .863, .733, -2.763], [side * .880, .857, -2.754],
      [side * .751, .824, -2.853], [.42, .22, .06], [side * .6, 0, -1]);
    insetPane(m, [gate(side * .742, .928), gate(side * .886, .943), gate(side * .904, 1.271), gate(side * .749, 1.261)], TAIL_LENS, tail, BLACK, .12);
    gateTrim(side * .767, side * .869, .994, 1.038, REVERSE_LENS, .009);
  }
}

function faceStrip(m, x0, x1, y0, y1, z, colour, facing) {
  m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], colour, [0, 0, facing]);
}

function recoveryBoards(m) {
  // Bolt a low pair of recovery boards to the factory rails. All parts fit under the published vehicle height.
  for (const z of [.10, 1.36]) m.box(1.29, .038, .081, 0, 1.821, z, TRAIL_METAL);
  for (const side of [-1, 1]) {
    const x = side * .345;
    m.box(.265, .031, 1.40, x, 1.842, .73, TRAIL_BOARD);
    for (const z of [.16, .54, .92, 1.30]) {
      m.quad([x - .105, 1.859, z - .030], [x + .105, 1.859, z - .030],
        [x + .105, 1.859, z + .030], [x - .105, 1.859, z + .030], TRAIL_METAL, [0, 1, 0]);
    }
  }
}

function suvBody(m) {
  bodyShell(m, SUV, PAINT);
  const hood = s => [s * .875, 1.047, -1.151], roofFront = s => [s * .768, 1.701, -.494];
  const hatch = s => [s * .824, 1.027, 2.385], roofRear = s => [s * .751, 1.690, 2.001];
  const frontCrown = [0, 1.768, -.464], rearCrown = [0, 1.760, 2.048];
  recoveryBoards(m);
  insetPane(m, [hood(-1), hood(1), roofFront(1), roofFront(-1)], GLASS, [0, 0, -1], DARK, .067);
  insetPane(m, [hatch(1), hatch(-1), roofRear(-1), roofRear(1)], GLASS, [0, 0, 1], DARK, .135);
  m.quad([-.169, 1.596, 2.072], [.169, 1.596, 2.072], [.156, 1.643, 2.045], [-.156, 1.643, 2.045], STOP_LENS, [0, 0, 1]);
  for (const side of [-1, 1]) {
    const sillA = [side * .886, 1.037, .312], roofA = [side * .782, 1.704, .364];
    const sillB = [side * .878, 1.034, 1.422], roofB = [side * .770, 1.698, 1.489];
    insetPane(m, [hood(side), sillA, roofA, roofFront(side)], GLASS, [side, 0, 0], DARK, .064);
    insetPane(m, [sillA, sillB, roofB, roofA], GLASS, [side, 0, 0], DARK, .082);
    insetPane(m, [sillB, hatch(side), roofRear(side), roofB], GLASS, [side, 0, 0], DARK, .127);
    m.quad(roofFront(side), frontCrown, rearCrown, roofRear(side), PAINT, [0, 1, 0]);
    m.box(.058, .040, 1.93, side * .632, 1.819, .784, DARK);
    for (const z of [.009, 1.60]) {
      m.quad([side * .649, 1.705, z - .045], [side * .649, 1.705, z + .045],
        [side * .649, 1.819, z + .035], [side * .649, 1.819, z - .035], DARK, [side, 0, 0]);
    }
    m.quad([side * .838, 1.063, -.918], [side * .925, 1.081, -.914], [side * .935, 1.107, -.809],
      [side * .849, 1.087, -.811], DARK, [0, 1, 0]);
    m.box(.103, .083, .157, side * .912, 1.137, -.868, PAINT, 0, side * .10);
    m.quad([side * .879, 1.108, -.787], [side * .950, 1.112, -.776], [side * .954, 1.167, -.775],
      [side * .883, 1.165, -.787], MIRROR_GLASS, [0, 0, 1]);
    for (const z of [-.947, .321, .998]) {
      const shoulder = bodySide(SUV, z)[1][1];
      bodyMark(m, SUV, side, z, z + .012, .501, shoulder, DARK);
      bodyMark(m, SUV, side, z, z + .012, shoulder, .985, DARK);
    }
    for (const z of [.048, .709]) bodyMark(m, SUV, side, z, z + .143, .929, .958, DARK, .012);
    for (const [a, b] of [[-.97, .35], [.35, 1.011]]) bodyMark(m, SUV, side, a, b, .416, .511, [.055, .063, .070], .009);
    insetPane(m, [[side * .486, .684, -2.396], [side * .748, .714, -2.396],
      [side * .755, .817, -2.396], [side * .479, .806, -2.396]], HEAD_LENS, [0, 0, -1], DARK, .12);
    m.quad([side * .733, .717, -2.397], [side * .842, .722, -2.308],
      [side * .883, .824, -2.266], [side * .754, .811, -2.397], [.37, .19, .054], [side * .5, 0, -1]);
    insetPane(m, [[side * .644, .721, 2.396], [side * .759, .729, 2.396],
      [side * .765, .941, 2.396], [side * .649, .930, 2.396]], TAIL_LENS, [0, 0, 1], DARK, .10);
    faceStrip(m, side * .661, side * .748, .753, .791, 2.4, REVERSE_LENS, 1);
  }
  m.tri(roofFront(-1), frontCrown, roofFront(1), PAINT, [0, 0, -1]);
  m.tri(roofRear(-1), roofRear(1), rearCrown, PAINT, [0, 0, 1]);
  insetPane(m, [[-.398, .669, -2.396], [.398, .669, -2.396], [.442, .817, -2.396], [-.442, .817, -2.396]],
    BLACK, [0, 0, -1], TRIM, .093);
  for (const y of [.705, .746, .782]) faceStrip(m, -.377, .377, y, y + .008, -2.4, [.28, .31, .33], -1);
  for (const z of [-2.4, 2.4]) faceStrip(m, -.744, .744, .433, .558, z, DARK, Math.sign(z));
  faceStrip(m, -.162, .162, .606, .717, 2.396, BLACK, 1);
  faceStrip(m, -.139, .139, .623, .702, 2.398, [.46, .47, .48], 1);
  for (const x of [-.090, -.056, -.025, .026, .060, .092]) faceStrip(m, x, x + .009, .650, .677, 2.399, DARK, 1);
  faceStrip(m, -.134, .134, .821, .843, 2.399, TRIM, 1);
  m.quad([-.396, 1.174, 2.306], [.138, 1.207, 2.287], [.139, 1.226, 2.273],
    [-.397, 1.193, 2.294], BLACK, [0, 0, 1]);
}

function deliveryCab(m) {
  bodyShell(m, DELIVERY_CAB, PAINT);
  const wind = s => [s * 1.02, 1.608, -3.212], roofFront = s => [s * .949, 2.507, -2.814];
  const back = s => [s * 1.090, 1.589, -1.508], roofRear = s => [s * 1.035, 2.539, -1.53];
  const screenCentre = [0, 1.608, -3.363], railCentre = [0, 2.533, -2.900];
  const frontCrown = [0, 2.656, -2.752], rearCrown = [0, 2.632, -1.499];
  m.quad(back(-1), back(1), roofRear(1), roofRear(-1), PAINT, [0, 0, 1]);
  for (const side of [-1, 1]) {
    insetPane(m, [wind(side), screenCentre, railCentre, roofFront(side)], GLASS, [0, 0, -1], DARK, .048);
    insetPane(m, [wind(side), back(side), roofRear(side), roofFront(side)], GLASS, [side, 0, 0], DARK, .130);
    m.quad(roofFront(side), frontCrown, rearCrown, roofRear(side), PAINT, [0, 1, 0]);
    m.tri(roofFront(side), railCentre, frontCrown, PAINT, [0, 0, -1]);
    m.tri(roofRear(side), rearCrown, [0, 2.539, -1.53], PAINT, [0, 0, 1]);
    m.quad(wind(side), roofFront(side), [side * 1.132, 1.643, -2.792], [side * 1.109, 1.631, -3.181], PAINT, [side, 0, 0]);
    for (const z of [-2.24, -1.575]) {
      const shoulder = bodySide(DELIVERY_CAB, z)[1][1];
      bodyMark(m, DELIVERY_CAB, side, z, z + .013, .676, shoulder, DARK);
      bodyMark(m, DELIVERY_CAB, side, z, z + .013, shoulder, 1.545, DARK);
    }
    bodyMark(m, DELIVERY_CAB, side, -1.914, -1.694, 1.425, 1.474, BLACK, .012);
    m.box(.218, .048, .096, side * 1.093, 1.990, -3.087, DARK);
    m.box(.128, .270, .128, side * 1.155, 2.071, -3.110, DARK);
    m.quad([side * 1.117, 1.953, -3.041], [side * 1.200, 1.956, -3.041], [side * 1.200, 2.177, -3.041],
      [side * 1.117, 2.175, -3.041], MIRROR_GLASS, [0, 0, 1]);
    insetPane(m, [[side * .580, .927, -3.996], [side * .829, .943, -3.996], [side * .844, 1.159, -3.996],
      [side * .579, 1.151, -3.996]], HEAD_LENS, [0, 0, -1], DARK, .098);
    faceStrip(m, side * .626, side * .791, .956, .989, -4, [.49, .27, .071], -1);
  }
  insetPane(m, [[-.498, .844, -3.996], [.498, .844, -3.996], [.536, 1.230, -3.996], [-.536, 1.230, -3.996]],
    BLACK, [0, 0, -1], TRIM, .070);
  for (const y of [.892, .953, 1.015, 1.075, 1.135, 1.195]) faceStrip(m, -.477, .477, y, y + .019, -4, [.29, .31, .33], -1);
  faceStrip(m, -.870, .870, .523, .674, -4, DARK, -1);
  faceStrip(m, -.831, .831, .680, .715, -4, TRIM, -1);
}

function deliveryTruck(m) {
  deliveryCab(m);
  m.box(1.08, .245, 7.02, 0, .838, .356, DARK);
  cartPanel(m, [[1.108, 1.184, -1.418, 3.934, .11], [1.154, 1.218, -1.47, 3.985, .105],
    [3.318, 1.218, -1.47, 3.985, .105], [3.4, 1.152, -1.384, 3.922, .115]], BOX);
  const panel = [.57, .568, .54], stripe = [.072, .181, .209];
  for (const side of [-1, 1]) {
    const sign = [side, 0, 0];
    const edge = (z, y, x = 1.222) => [side * x, y, z];
    const strip = (a, b, y0, y1, colour, lift) => m.quad(edge(a, y0, lift), edge(b, y0, lift), edge(b, y1, lift), edge(a, y1, lift), colour, sign);
    strip(-1.331, 3.844, 1.189, 1.244, TRIM);
    strip(-1.331, 3.844, 3.258, 3.311, TRIM);
    strip(-1.31, 3.832, 1.785, 1.940, stripe);
    strip(-1.31, 3.832, 1.949, 1.979, [.36, .319, .161]);
    // Original cargo mark, kept on the same surface as the safety stripe.
    m.quad(edge(.436, 2.161), edge(.915, 2.570), edge(1.398, 2.391), edge(.919, 1.988), stripe, sign);
    m.quad(edge(.545, 2.154, 1.224), edge(.914, 2.454, 1.224), edge(1.282, 2.378, 1.224),
      edge(.924, 2.077, 1.224), [.53, .48, .27], sign);
    strip(-1.315, -1.088, 1.268, 1.334, [.60, .280, .037]);
    strip(3.631, 3.835, 1.278, 1.346, [.34, .052, .043]);
  }
  faceStrip(m, -1.068, 1.068, 1.177, 3.298, 3.990, panel, 1);
  for (const x of [-1.068, 1.015]) faceStrip(m, x, x + .053, 1.189, 3.318, 3.996, DARK, 1);
  for (let row = 0; row < 12; row++) {
    const y = 1.246 + row * .161;
    faceStrip(m, -1.011, 1.011, y, y + .012, 3.993, [.39, .394, .377], 1);
  }
  faceStrip(m, -.106, .106, 1.368, 1.436, 3.996, BLACK, 1);
  faceStrip(m, -.081, .081, 1.395, 1.417, 3.999, TRIM, 1);
  faceStrip(m, -1.053, 1.053, .636, .780, 3.998, DARK, 1);
  faceStrip(m, -.885, .885, .791, .848, 3.997, TRIM, 1);
  for (let i = 0; i < 8; i++) {
    const x = -.848 + i * .212;
    faceStrip(m, x, x + .16, .808, .831, 3.999, i % 2 ? [.76, .73, .63] : [.47, .044, .042], 1);
  }
  faceStrip(m, -.146, .146, .862, .965, 3.995, BLACK, 1);
  faceStrip(m, -.130, .130, .877, .950, 3.999, [.484, .49, .496], 1);
  for (const x of [-.087, -.055, -.022, .029, .060, .092]) faceStrip(m, x, x + .009, .904, .930, 4, DARK, 1);
  for (const side of [-1, 1]) {
    const x = side * .951;
    faceStrip(m, x - .150, x + .150, .755, 1.118, 3.995, DARK, 1);
    insetPane(m, [[x - .106, .886, 3.996], [x + .106, .886, 3.996], [x + .106, 1.062, 3.996],
      [x - .106, 1.062, 3.996]], TAIL_LENS, [0, 0, 1], BLACK, .124);
    faceStrip(m, x - .083, x + .083, .898, .935, 4, REVERSE_LENS, 1);
  }
  for (const x of [-.917, 0, .917]) faceStrip(m, x - .038, x + .038, 3.209, 3.247, 3.996, [.34, .059, .044], 1);
}

/**
 * Each design is authored at `ref` size with forward -Z, ground at y = 0 and centred on x and z,
 * then scaled to the simulation's footprint. wheels: [x, z, radius, width, steers];
 * glows: [x, y, z, w, h, d, type]; seats: hip points, driver first; smoke: engine point.
 */
// The Ferrari Roma's narrow waist opens into rear haunches around the driven wheels.
// Keep glass, bodywork, lights and aero surfaces in the single chassis batch.
const GT = {
  sections: [
    [-2.23,.703,.398,.507,.53], [-2.07,.84,.515,.577,.592],
    [-1.65,.921,.65,.691,.678], [-1.33,.934,.688,.728,.704],
    [-1.04,.902,.635,.709,.724], [-.83,.888,.607,.716,.753],
    [-.12,.858,.586,.743,.782], [.48,.883,.618,.775,.807],
    [.93,.935,.69,.83,.854], [1.33,.94,.743,.87,.877],
    [1.75,.924,.648,.811,.838], [2.06,.883,.557,.797,.823], [2.23,.764,.512,.734,.764],
  ],
  axles: [-1.33, 1.33], arch: .357, sill: .266, well: .534, underbody: 4.16,
};

function smoothPaint(m, glass = false) {
  // Average adjoining paint facets while retaining hard folds and wheel-well edges.
  const joins = new Map();
  const normals = m.n.slice();
  for (let i=0;i<m.p.length;i+=3) {
    const isPane = glass && m.c[i] === ROOF_PANE[0] && m.c[i+1] === ROOF_PANE[1];
    if (!isPane && m.c[i] !== PAINT[0] && !(glass && m.c[i] === GLASS[0])) continue;
    const key = (isPane ? PAINT[0] : m.c[i]) + '|' + m.p.slice(i,i+3).join(',');
    if (!joins.has(key)) joins.set(key, []);
    joins.get(key).push(i);
  }
  const normal = new THREE.Vector3(), neighbor = new THREE.Vector3(), average = new THREE.Vector3();
  for (const indices of joins.values()) for (const i of indices) {
    normal.fromArray(normals,i);
    average.set(0,0,0);
    for (const j of indices) {
      neighbor.fromArray(normals,j);
      if (normal.dot(neighbor) > .68) average.add(neighbor);
    }
    average.normalize().toArray(m.n,i);
  }
}

function grandTourer(m) {
  bodyShell(m, GT, PAINT);
  smoothPaint(m);
  const front = [0,0,-1], rear = [0,0,1];
  const cowl = s => [.787*s,.714,-.96], brow = s => [.586*s,1.188,-.192];
  const peak = s => [.613*s,1.223,.188], rail = s => [.591*s,1.179,.558];
  const deck = s => [.653*s,.831,1.691];
  insetPane(m, [cowl(-1),cowl(1),brow(1),brow(-1)], GLASS, front);
  insetPane(m, [deck(1),deck(-1),rail(-1),rail(1)], GLASS, [0,.8,.5]);
  const frontCrown = [0,1.214,-.232], crown = [0,1.26,.188], aftCrown = [0,1.203,.587];
  m.tri(brow(-1),brow(1),frontCrown, PAINT, front);
  m.tri(rail(-1),rail(1),aftCrown, PAINT, rear);
  for (const s of [-1,1]) {
    const out = [s,0,0];
    m.quad(brow(s),frontCrown,crown,peak(s), PAINT, [0,1,0]);
    m.quad(peak(s),crown,aftCrown,rail(s), PAINT, [0,1,0]);
    const pillar = [s*.76,.789,.462], corner = [s*.797,.84,1.05];
    insetPane(m, [cowl(s),pillar,peak(s),brow(s)], GLASS, out, PAINT, .09);
    insetPane(m, [pillar,corner,rail(s),peak(s)], GLASS, out, DARK, .11);
    m.quad(corner,rail(s),deck(s),[s*.796,.818,1.68], PAINT, out);
    // Sweep the sill up towards a recessed inlet behind the door.
    const flank = (z,y,offset = .012) => bodySidePoint(GT,s,z,y,offset);
    const inlet = [flank(.205,.331),flank(.736,.354),flank(.954,.728),flank(.57,.655)];
    insetPane(m, inlet, BLACK, out, TRIM, .067);
    for (let n=0;n<3;n++) {
      const z = .465+n*.087;
      m.quad(flank(z,.39,.023),flank(z+.02,.39,.023),flank(z+.163,.613,.023),flank(z+.143,.613,.023), DARK, out);
    }
    for (const z of [-.802,.382]) {
      const y = bodySide(GT,z)[1][1];
      bodyMark(m,GT,s,z,z+.011,.332,y,BLACK);
      bodyMark(m,GT,s,z,z+.011,y,.704,BLACK);
    }
    bodyMark(m,GT,s,.119,.296,.659,.69,DARK);
    bodyMark(m,GT,s,.133,.281,.672,.683,TRIM,.012);
    for (const [a,b] of [[-.946,-.12],[-.12,.48],[.48,.914]]) {
      m.quad(flank(a,.265),flank(b,.265),flank(b,.316),flank(a,.316),BLACK,out);
    }
    // A slim mirror on an angled stalk.
    m.quad([s*.754,.806,-.637],[s*.871,.852,-.65],[s*.867,.844,-.581],[s*.755,.814,-.572],DARK,[0,1,0]);
    const mirror = [[s*.825,.839,-.57],[s*.961,.844,-.561],[s*.972,.904,-.583],[s*.829,.899,-.594]];
    const tip = [s*.905,.871,-.73];
    for (const [i,dir] of [[0,[0,-1,0]],[1,out],[2,[0,1,0]],[3,[-s,0,0]]]) {
      m.tri(tip,mirror[i],mirror[(i+1)%4],PAINT,dir);
    }
    insetPane(m,mirror,MIRROR_GLASS,rear,DARK,.17);
    // Hood extractors sit just above the centre deck.
    const outlet = (x,z) => [s*x,bodySection(GT.sections,z)[4]+.005,z];
    m.quad(outlet(.175,-2.07),outlet(.33,-2.07),outlet(.413,-1.65),outlet(.226,-1.65),BLACK,[0,1,0]);
    m.quad(outlet(.226,-1.65),outlet(.413,-1.65),outlet(.452,-1.33),outlet(.269,-1.33),BLACK,[0,1,0]);
    for (let i=0;i<3;i++) {
      const z=-1.636+i*.107, y=bodySection(GT.sections,z)[4]+.009;
      m.quad([s*.3,y,z],[s*.36,y,z],[s*.36,y+.006,z+.027],[s*.3,y+.006,z+.027],TRIM,[0,1,0]);
    }
    const lens = (x,y) => [s*x,y,-2.233];
    insetPane(m, [lens(.343,.419),lens(.671,.436),lens(.666,.501),lens(.297,.482)], HEAD_LENS,front,BLACK,.165);
    for (let i=0;i<4;i++) faceStrip(m,s*(.37+i*.073),s*(.386+i*.073),.441,.477,-2.24,TRIM,-1);
    insetPane(m,[lens(.356,.285),lens(.578,.293),lens(.665,.408),lens(.414,.388)],BLACK,front,DARK,.14);
    for (const y of [.318,.349]) faceStrip(m,s*.413,s*.576,y,y+.008,-2.241,TRIM,-1);
    // Two independent rear light blades with a dark fascia between them.
    faceStrip(m,s*.095,s*.688,.629,.661,2.239,TAIL_LENS,1);
    faceStrip(m,s*.485,s*.624,.562,.589,2.239,REVERSE_LENS,1);
    for (const x of [.482,.614]) {
      faceStrip(m,s*(x-.058),s*(x+.058),.305,.38,2.241,TRIM,1);
      faceStrip(m,s*(x-.049),s*(x+.049),.312,.373,2.245,BLACK,1);
    }
    for (const x of [.125,.304]) m.box(.02,.111,.369,s*x,.284,2.06,BLACK,.11);
  }
  insetPane(m,[[-.283,.28,-2.232],[.283,.28,-2.232],[.342,.409,-2.232],[-.342,.409,-2.232]],BLACK,front,DARK,.109);
  for (let n=-4;n<=4;n++) faceStrip(m,n*.06-.005,n*.06+.005,.296,.391,-2.241,DARK,-1);
  m.box(1.449,.035,.274,0,.248,-2.115,BLACK);
  faceStrip(m,-.736,.736,.541,.682,2.234,BLACK,1);
  faceStrip(m,-.691,.691,.278,.404,2.235,DARK,1);
  faceStrip(m,-.158,.158,.415,.528,2.236,BLACK,1);
  faceStrip(m,-.143,.143,.428,.516,2.24,[.62,.641,.612],1);
  for (const x of [-.11,-.073,-.039,.023,.058,.092]) faceStrip(m,x,x+.018,.449,.489,2.244,DARK,1);
  m.box(1.682,.036,.126,0,.811,2.107,BLACK,-.19);
  faceStrip(m,-.145,.145,.797,.821,2.175,STOP_LENS,1);
}

// Coachbuilt Aston Martin DB12. The dark rear mask flows from the intake to the
// tail. Silver piping follows the actual shoulder profile instead of a decal.
function vesperBody(m) {
  const body = {
    sections: [
      [-2.23,.691,.422,.550,.58],[-2.16,.795,.488,.597,.612],[-2.02,.847,.551,.659,.637],
      [-1.85,.89,.614,.733,.668],[-1.57,.931,.716,.791,.713],[-1.33,.94,.74,.801,.742],
      [-1.08,.916,.723,.783,.763],[-.90,.892,.644,.742,.783],[-.43,.87,.598,.73,.788],
      [.03,.862,.574,.74,.802],[.431,.89,.642,.787,.813],[.721,.92,.688,.827,.826],
      [.94,.936,.727,.876,.85],[1.33,.94,.78,.908,.872],[1.64,.936,.759,.886,.852],
      [1.93,.91,.699,.85,.831],[2.10,.865,.577,.817,.814],[2.23,.758,.516,.755,.768],
    ], axles:[-1.33,1.33], arch:.38, sill:.26, well:.582, underbody:4.19,
  };
  const ink = [.012,.023,.048], carbon = [.009,.011,.018], silver = TRIM;
  bodyShell(m,body,PAINT);
  smoothPaint(m);
  const front = [0,0,-1], back = [0,0,1], up = [0,1,0];
  // A continuous arched greenhouse, with flush side glass and a roof spline.
  const stations = [
    [-1.044,.748,.743,.755,.753],[-.791,.722,.748,.734,.938],
    [-.439,.709,.764,.693,1.119],[-.202,.702,.778,.632,1.205],
    [.042,.708,.778,.616,1.237],[.303,.727,.783,.638,1.221],
    [.528,.74,.803,.67,1.177],[.724,.75,.81,.683,1.109],
    [1.056,.746,.836,.638,.985],[1.492,.666,.84,.572,.853],
  ];
  for (const s of [-1,1]) {
    const out = [s,0,0];
    const top = ([z,,,w,y]) => [s*w,y,z], foot = ([z,w,y]) => [s*w,y,z];
    const centre = ([z,,,,y]) => [s*.015,y+.019,z];
    for (let i=1;i<stations.length;i++) {
      const a=stations[i-1], b=stations[i];
      const roof = i<=3 || i>=7 ? GLASS : ink;
      const side = i===1 || i>=8 ? ink : GLASS;
      m.quad(foot(a),foot(b),top(b),top(a),side,out);
      m.quad(top(a),top(b),centre(b),centre(a),roof,up);
      m.beam(top(a),top(b),.016,.016,ink,5);
      if (s===1) {
        const left = row => [-.015,row[4]+.019,row[0]];
        m.quad(left(a),left(b),centre(b),centre(a),i>3 && i<7 ? silver : roof,up);
      }
    }
    const flank = (z,y,d=.014) => bodySidePoint(body,s,z,y,d);
    const curve = [
      [s*.647,1.214,.276],[s*.699,1.154,.569],[s*.727,1.054,.742],
      [s*.773,.911,.831],flank(.843,.814),flank(.784,.697),flank(.709,.582),
      flank(.564,.473),flank(.365,.389),flank(.063,.337),flank(-.353,.304),flank(-.853,.292),
    ];
    for (let i=1;i<curve.length;i++) m.beam(curve[i-1],curve[i],.018,.018,silver,6);
    const hub = flank(.521,.643,.026);
    for (let i=4;i<9;i++) m.tri(curve[i],curve[i+1],hub,carbon,out);
    m.tri(curve[4],hub,flank(.394,.758),carbon,out);
    for (let i=0;i<4;i++) bodyMark(m,body,s,.566+i*.042,.579+i*.042,.599,.719,ink,.047);
    bodyMark(m,body,s,.164,.318,.668,.697,carbon);
    bodyMark(m,body,s,.172,.31,.676,.687,silver,.012);
    for (const z of [-.787,.396]) {
      const mid=bodySide(body,z)[1][1];
      bodyMark(m,body,s,z,z+.009,.358,mid,BLACK,.009);
      bodyMark(m,body,s,z,z+.009,mid,.705,BLACK,.009);
    }
    m.box(.097,.056,1.80,s*.813,.25,0,ink);
    m.beam([s*.735,.842,-.62],[s*.901,.913,-.544],.022,.017,ink);
    m.loft([[.888,.068,.044,-.565,s*.902],[.924,.101,.083,-.603,s*.902],[.965,.074,.053,-.598,s*.902]],10,ink);
    insetPane(m,[[s*.827,.897,-.52],[s*.978,.9,-.52],[s*.971,.948,-.52],[s*.834,.95,-.52]],MIRROR_GLASS,back);
    // Central spine and a pair of tapered channels tracing the hood.
    for (let i=1;i<=6;i++) {
      const a=body.sections[i-1], b=body.sections[i];
      const point = (r,x) => [s*x,r[4]+.004,r[0]];
      const off = .15+i*.044;
      m.quad(point(a,off-.044),point(a,off-.018),point(b,off+.026),point(b,off),ink,up);
      m.quad(point(a,0),point(a,.012),point(b,.012),point(b,0),silver,up);
    }
    // A dark horseshoe grille, outer brake ducts and four separate light elements.
    for (let i=0;i<4;i++) {
      const x=.345+i*.084;
      faceStrip(m,s*x,s*(x+.066),.47+i*.006,.523+i*.006,-2.239,HEAD_LENS,-1);
      faceStrip(m,s*x,s*(x+.066),.524+i*.006,.534+i*.006,-2.24,silver,-1);
    }
    const duct = (x,y) => [s*x,y,-2.234];
    insetPane(m,[duct(.244,.292),duct(.557,.301),duct(.664,.447),duct(.29,.423)],carbon,front,ink,.15);
    for (let i=0;i<3;i++) faceStrip(m,s*.322,s*.542,.326+i*.034,.332+i*.034,-2.244,DARK,-1);
    // Contrasting engine cover and cooling fins.
    for (let i=0;i<7;i++) {
      const z=1.39+i*.089;
      const vent = (x,z) => [s*x,bodySection(body.sections,z)[4]+.01,z];
      m.quad(vent(.073,z),vent(.504,z),vent(.504,z+.068),vent(.073,z+.068),ink,up);
    }
    faceStrip(m,s*.474,s*.582,.491,.521,2.24,REVERSE_LENS,1);
    faceStrip(m,s*.014,s*.71,.639,.674,2.24,TAIL_LENS,1);
    for (const x of [.112,.236]) {
      m.beam([s*x,.347,2.22],[s*x,.347,2.252],.065,.066,silver,12);
      m.beam([s*x,.347,2.251],[s*x,.347,2.258],.053,.053,carbon,12);
    }
    for (let i=0;i<4;i++) m.box(.019,.135,.33,s*(.37+i*.084),.255,2.082,carbon,.12);
  }
  const grille = [];
  for (let i=0;i<=20;i++) {
    const a=Math.PI*i/20;
    grille.push([.218*Math.cos(a),.396+.176*Math.sin(a),-2.247]);
  }
  grille.push([-.175,.257,-2.247],[.175,.257,-2.247]);
  for (let i=0;i<grille.length;i++) {
    const a=grille[i],b=grille[(i+1)%grille.length];
    m.tri([0,.401,-2.247],a,b,carbon,front);
    m.beam(a,b,.011,.011,silver,5);
  }
  for (let i=-5;i<=5;i++) faceStrip(m,i*.031-.004,i*.031+.004,.28,.548-.002*i*i,-2.25,DARK,-1);
  m.box(1.461,.047,.199,0,.24,-2.145,ink);
  faceStrip(m,-.73,.73,.298,.704,2.236,ink,1);
  faceStrip(m,-.15,.15,.477,.567,2.241,[.72,.756,.79],1);
  for (const x of [-.114,-.08,-.045,.025,.063,.1]) faceStrip(m,x,x+.018,.495,.542,2.245,ink,1);
  m.box(1.582,.028,.107,0,.796,2.157,ink,-.139);
  faceStrip(m,-.151,.151,.784,.803,2.218,STOP_LENS,1);
}

const DESIGNS = {
  crawler: {
    ref: [4.9,1.95,1.825], hood: [-.16,1.28,-1.53], headlamp: [.62,.824,-2.44],
    build: (m,close) => buildPioneer(m,close,{paint:PAINT,glass:GLASS,head:HEAD_LENS,tail:TAIL_LENS,reverse:REVERSE_LENS,stop:STOP_LENS}),
    wheels: [], glows: [], smoke: [0,1.08,-1.78],
    seats: [[-.42,.78,-.05],[.42,.78,-.05],[-.42,.8,.95],[.42,.8,.95],[0,.8,.95]],
  },
  vesper: {
    ref: [4.48,1.88,1.26], build: vesperBody, hood: [-.15,1.01,-1.27],
    headlamp: [.49,.511,-2.238], glows: [],
    wheels: [[-.814,-1.33,.321,.232,1],[.814,-1.33,.321,.232,1],[-.804,1.33,.33,.266,0],[.804,1.33,.33,.266,0]],
    seats: [[-.42,.37,.12],[.42,.37,.12]], smoke: [0,.86,1.32],
  },
  roadster: {
    hood: [-0.12, 1.01, -0.91],
    ref: [4.02,1.76,1.30],
    build(m) {
      const upper=[[-2.01,.25],[-2.01,.51],[-1.64,.67],[-.52,.73],[-.12,.72],[.25,.64],[.88,.70],[1.54,.74],[2.01,.58],[2.01,.25]];
      const outer=withArches(upper,.25,[[-1.20,.295,.34],[1.20,.295,.34]]);
      pair(m,outer,.70,.88,PAINT);
      m.extrude([[-2.01,.26],[-2.01,.50],[-1.64,.66],[-.51,.72],[-.30,.63],[-.30,.29]],-.71,.71,PAINT);
      m.extrude([[.79,.26],[.79,.72],[1.51,.72],[2.01,.57],[2.01,.26]],-.71,.71,PAINT);
      // Twin cream stripes follow the bends in the hood and deck, between the existing chrome details.
      for (const [left, right] of [[-.124, -.026], [.026, .124]]) {
        for (const panel of [[[-1.99, .509], [-1.64, .66], [-.56, .7173]], [[.86, .72], [1.51, .72], [1.99, .576]]]) {
          for (let i = 1; i < panel.length; i++) {
            const [az, ay] = panel[i - 1], [bz, by] = panel[i];
            m.quad([left, ay + .002, az], [right, ay + .002, az],
              [right, by + .002, bz], [left, by + .002, bz], CLUBSPORT_STRIPE, [0, 1, 0]);
          }
        }
      }
      m.box(1.44,.11,1.19,0,.26,.23,DARK);
      // The open windscreen keeps both seats visible. Glints and wipers sit in the chrome surround.
      const glass = [0.75,0.9,1.0];
      for (const x of [-0.61,0.47]) {
        m.quad([x,.85,-.49],[x+.027,.85,-.49],[x+.15,1.18,-.32],[x+.13,1.18,-.32],glass,[0,0,-1]);
        m.beam([x-.04,.755,-.56],[x+.32,.79,-.54],.012,.012,DARK,6);
      }
      m.box(1.41,.035,.06,0,.728,-.53,TRIM);
      for (const x of [-0.2,0.2]) {
        m.quad([x-.039,.512,-2.006],[x+.039,.512,-2.006],[x+.047,.674,-1.63],[x-.047,.674,-1.63],TRIM,[0,1,0]);
        m.quad([x-.047,.674,-1.63],[x+.047,.674,-1.63],[x+.060,.728,-.56],[x-.060,.728,-.56],TRIM,[0,1,0]);
      }
      pair(m,[[-.58,.71],[-.29,1.30],[-.22,1.30],[-.5,.71]],.68,.72,TRIM);
      m.box(1.43,.045,.055,0,1.277,-.255,TRIM);
      m.box(1.41,.10,.19,0,.64,-.28,DARK);
      for(const side of [-1,1]){
        const x=side*.39;
        m.box(.48,.11,.46,x,.34,.25,[.7,.57,.38]);
        m.extrude([[.43,.36],[.45,.77],[.56,.82],[.57,.38]],x-.235,x+.235,[.68,.54,.36]);
        m.box(.23,.13,.085,x,.85,.54,[.70,.57,.38]);
        m.beam([x-.15,.70,.70],[x-.13,1.28,.73],.025,.025,TRIM,8);
        m.beam([x-.13,1.28,.73],[x+.13,1.28,.73],.025,.025,TRIM,8);
        m.beam([x+.13,1.28,.73],[x+.15,.70,.70],.025,.025,TRIM,8);
        m.box(.12,.07,.16,side*.82,.76,-.37,TRIM);
        m.box(.035,.045,.21,side*.877,.63,.36,TRIM);
        m.loft([[.52,.14,.35,-1.62,side*.68],[.64,.14,.35,-1.62,side*.68],[.735,.09,.22,-1.6,side*.68]],12,PAINT);
        m.beam([side*.67,.565,-1.97],[side*.67,.565,-2.011],.133,.125,TRIM,14);
        m.beam([side*.67,.565,-2.010],[side*.67,.565,-2.019],.106,.104,HEAD_LENS,14);
        faceStrip(m, side * .556, side * .78, .485, .548, 2.015, TAIL_LENS, 1);
        faceStrip(m, side * .385, side * .521, .434, .478, 2.015, REVERSE_LENS, 1);
        for (let vent=0;vent<3;vent++) m.box(.018,.034,.082,side*.879,.515,-.65+vent*.105,DARK);
        m.box(.028,.025,1.82,side*.874,.321,0,TRIM);
      }
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5,b=(i+1)*Math.PI/5;
        const wheel=t=>[-.39+Math.cos(t)*.135,.71+Math.sin(t)*.105,-.14+Math.sin(t)*.050];
        m.beam(wheel(a),wheel(b),.016,.016,DARK,6);
      }
      m.box(.72,.13,.035,0,.42,-2.007,DARK);
      for(let i=-3;i<=3;i++)m.box(.025,.11,.037,i*.09,.42,-2.011,TRIM);
      m.box(1.45,.055,.07,0,.305,1.985,TRIM);
      m.quad([-.130, .677, 1.660], [.130, .677, 1.660], [.123, .713, 1.539], [-.123, .713, 1.539], STOP_LENS, [0, 1, 0]);
    },
    wheels:[[-.76,-1.2,.295,.20,1],[.76,-1.2,.295,.20,1],[-.76,1.2,.295,.22,0],[.76,1.2,.295,.22,0]],
    headlamp: [.67, .565, -2.019],
    glows: [],
    seats:[[-.39,.395,.25],[.39,.395,.25]],smoke:[0,.68,-1.04],
  },

  coupe: {
    hood: [-0.15, 1.01, -1.27],
    ref: [4.48, 1.88, 1.26],
    headlamp: [.493, .46, -2.236],
    build: grandTourer,
    wheels: [[-.82, -1.33, .31, .22, 1], [.82, -1.33, .31, .22, 1], [-.82, 1.33, .31, .24, 0], [.82, 1.33, .31, .24, 0]],
    glows: [],
    seats: [[-.42,.37,.12], [.42,.37,.12]], smoke: [0,.72,-1.35],
  },
  rally: {
    hood: [-0.15, 1.16, -1.18],
    ref: [4.08, 1.8, 1.49],
    build(m) {
      const shoulder = [[-2.04,.35], [-2.04,.64], [-1.67,.78], [-.78,.86], [1.84,.92], [2.04,.72], [2.04,.34]];
      m.extrude(withArches(shoulder, .33, [[-1.24,.335,.39], [1.23,.335,.39]]), -.9, .9, PAINT);
      m.extrude([[-.91,.82], [-.37,1.4], [1.16,1.42], [1.65,.87]], -.79, .79, GLASS);
      m.extrude([[-.41,1.39], [-.33,1.49], [1.25,1.49], [1.39,1.39]], -.80, .80, WHITE);
      pair(m, [[-.92,.83], [-.39,1.41], [-.29,1.42], [-.81,.83]], .76, .805, PAINT);
      pair(m, [[1.04,1.42], [1.2,1.43], [1.68,.87], [1.46,.88]], .76, .805, PAINT);
      for (const side of [-1, 1]) {
        m.box(.045,.53,.085,side*.79,1.125,.39,DARK);
        m.box(.09,.085,.16,side*.842,.94,-.63,DARK);
        m.box(.04,.19,.08,side*.80,.26,1.64,DARK);
        m.box(.025,.10,1.4,side*.895,.59,.02,WHITE);
        faceStrip(m, side*.46, side*.83, .554, .628, -2.045, BLACK, -1);
        faceStrip(m, side*.482, side*.811, .561, .618, -2.05, HEAD_LENS, -1);
        faceStrip(m, side*.106, side*.253, .423, .518, -2.057, HEAD_LENS, -1);
        faceStrip(m, side*.556, side*.815, .514, .696, 2.043, BLACK, 1);
        faceStrip(m, side*.575, side*.795, .588, .679, 2.046, TAIL_LENS, 1);
        faceStrip(m, side * .609, side * .751, .534, .579, 2.045, REVERSE_LENS, 1);
        const flank = side * .903;
        m.quad([flank,.630,-.57], [flank,.630,.49], [flank,.698,.64], [flank,.698,-.43], SPRINT_GRAPHIC, [side,0,0]);
        m.box(.079,.062,.22,side*.48,1.434,1.49,SPRINT_AERO);
      }
      m.box(1.46,.19,.06,0,.46,-2.02,DARK);
      for (let i=-4;i<=4;i++) faceStrip(m,i*.157-.014,i*.157+.014,.385,.535,-2.054,BLACK,-1);
      m.box(1.58,.055,.18,0,1.46,1.35,DARK);
      m.box(1.49,.034,.23,0,1.474,1.58,SPRINT_AERO);
      faceStrip(m, -.168, .168, 1.448, 1.474, 1.446, STOP_LENS, 1);
      faceStrip(m, -.55, .55, .661, .691, 2.043, SPRINT_GRAPHIC, 1);
    },
    wheels: [[-.79,-1.24,.335,.20,1],[.79,-1.24,.335,.20,1],[-.79,1.23,.335,.20,0],[.79,1.23,.335,.20,0]],
    headlamp: [.646,.59,-2.05],
    glows: [],
    seats: [[-.40,.60,-.2],[.40,.60,-.2],[-.4,.60,.62],[.4,.60,.62]], smoke: [0,.82,-1.3],
  },
  car: {
    hood: [-0.16, 1.15, -1.32],
    headlamp: [.516, .573, -2.253],
    ref: [4.5, 1.8, 1.47],
    build: (m) => sedan(m, false),
    wheels: [[-0.78, -1.42, 0.33, 0.22, 1], [0.78, -1.42, 0.33, 0.22, 1], [-0.78, 1.38, 0.33, 0.22, 0], [0.78, 1.38, 0.33, 0.22, 0]],
    glows: [],
    seats: [[-0.4, 0.48, 0.05], [0.4, 0.48, 0.05], [-0.4, 0.46, 0.72], [0.4, 0.46, 0.72]],
    smoke: [0, 0.85, -1.7],
  },
  police: {
    hood: [-0.16, 1.15, -1.32],
    headlamp: [.516, .573, -2.253],
    ref: [4.5, 1.8, 1.6],
    build: (m) => sedan(m, true),
    wheels: [[-0.78, -1.42, 0.33, 0.22, 1], [0.78, -1.42, 0.33, 0.22, 1], [-0.78, 1.38, 0.33, 0.22, 0], [0.78, 1.38, 0.33, 0.22, 0]],
    glows: [[-0.32, 1.523, 0.15, 0.56, 0.092, 0.23, 'red'], [0.32, 1.523, 0.15, 0.56, 0.092, 0.23, 'blue']],
    seats: [[-0.4, 0.48, 0.05], [0.4, 0.48, 0.05], [-0.4, 0.46, 0.72], [0.4, 0.46, 0.72]],
    smoke: [0, 0.85, -1.7],
  },
  suv: {
    hood: [-0.16, 1.36, -1.57],
    headlamp: [.618, .761, -2.398],
    ref: [4.8, 1.95, 1.86],
    build: suvBody,
    wheels: [[-0.85, -1.5, 0.38, 0.25, 1], [0.85, -1.5, 0.38, 0.25, 1], [-0.85, 1.48, 0.38, 0.25, 0], [0.85, 1.48, 0.38, 0.25, 0]],
    glows: [],
    seats: [[-0.42, 0.78, -0.05], [0.42, 0.78, -0.05], [-0.42, 0.8, 0.95], [0.42, 0.8, 0.95], [0, 0.8, 0.95]],
    smoke: [0, 1.05, -1.9],
  },
  pickup: {
    hood: [-0.18, 1.53, -2.02],
    headlamp: [.652, .756, -2.855],
    ref: [5.7, 2.0, 1.94],
    build: pickupBody,
    wheels: [[-0.86, -1.9, 0.4, 0.26, 1], [0.86, -1.9, 0.4, 0.26, 1], [-0.86, 1.85, 0.4, 0.26, 0], [0.86, 1.85, 0.4, 0.26, 0]],
    glows: [],
    seats: [[-0.42, 0.92, -0.65], [0.42, 0.92, -0.65], [-0.42, 0.9, 0.05], [0.42, 0.9, 0.05]],
    smoke: [0, 1.25, -2.2],
  },
  truck: {
    hood: [-0.2, 1.99, -3.25],
    headlamp: [.708, 1.045, -3.998],
    ref: [8.0, 2.45, 3.4],
    build: deliveryTruck,
    wheels: [[-1.0, -2.75, 0.5, 0.3, 1], [1.0, -2.75, 0.5, 0.3, 1], [-0.95, 2.6, 0.5, 0.5, 0], [0.95, 2.6, 0.5, 0.5, 0]],
    glows: [],
    seats: [[-0.5, 1.5, -2.35], [0.5, 1.5, -2.35]],
    smoke: [0.9, 2.0, -1.5],
    pastel: 0.4,
  },
  semi: {
    hood: [-0.19, 2.27, -6.38],
    ref: [15.2, 2.5, 4.0],
    build(m) {
      const top = [[-7.6, 0.6], [-7.6, 1.5], [-7.45, 1.72], [-6.2, 1.85], [-5.95, 1.95], [-4.3, 1.95], [-4.3, 0.6]];
      m.extrude(withArches(top, 0.55, [[-6.55, 0.5, 0.58]]), -1.2, 1.2, PAINT);
      m.extrude([[-5.95, 1.9], [-5.7, 2.85], [-4.45, 2.9], [-4.35, 1.9]], -1.15, 1.15, GLASS);
      m.extrude([[-5.72, 2.82], [-4.3, 2.82], [-4.3, 2.98], [-5.6, 2.98]], -1.2, 1.2, PAINT);
      m.extrude([[-5.5, 2.95], [-4.3, 3.6], [-4.3, 2.95]], -1.15, 1.15, PAINT);
      for (const s of [-1, 1]) {
        m.beam([s * 1.18, 1.6, -4.4], [s * 1.18, 3.75, -4.4], 0.07, 0.07, TRIM, 8);
        m.box(0.1, 0.9, 0.1, s * 0.8, 0.75, -1.5, DARK);
        faceStrip(m, s * .805, s * .994, .665, .737, 7.554, REVERSE_LENS, 1);
      }
      m.box(1.0, 0.3, 5.4, 0, 0.8, -4.7, DARK);
      m.box(2.5, 2.75, 11.6, 0, 2.625, 1.8, BOX);
      m.box(2.5, 0.12, 11.6, 0, 1.19, 1.8, DARK);
      m.box(0.03, 2.6, 0.03, 0, 2.6, 7.59, DARK);
      m.box(2.3, 0.15, 0.1, 0, 0.7, 7.5, DARK);
      m.box(2.3, 0.32, 0.15, 0, 0.62, -7.52, TRIM);
      m.box(1.4, 0.6, 0.04, 0, 1.2, -7.59, TRIM);
    },
    wheels: [[-1.0, -6.55, 0.5, 0.3, 1], [1.0, -6.55, 0.5, 0.3, 1], [-0.95, -3.85, 0.5, 0.5, 0], [0.95, -3.85, 0.5, 0.5, 0],
      [-0.95, -2.65, 0.5, 0.5, 0], [0.95, -2.65, 0.5, 0.5, 0], [-0.95, 5.6, 0.5, 0.5, 0], [0.95, 5.6, 0.5, 0.5, 0],
      [-0.95, 6.85, 0.5, 0.5, 0], [0.95, 6.85, 0.5, 0.5, 0]],
    glows: [[-0.9, 1.05, -7.59, 0.35, 0.18, 0.05, 'head'], [0.9, 1.05, -7.59, 0.35, 0.18, 0.05, 'head'],
      [-1.1, 1.0, 7.59, 0.15, 0.25, 0.05, 'tail'], [1.1, 1.0, 7.59, 0.15, 0.25, 0.05, 'tail']],
    seats: [[-0.5, 1.9, -5.1], [0.5, 1.9, -5.1]],
    smoke: [1.18, 3.8, -4.4],
    pastel: 0.4,
  },
  cart: {
    hood: [-0.09, 1.04, -0.94],
    ref: [2.4, 1.2, 1.9],
    build(m) {
      buildGolfCart(m);
      m.geometry(cartSteeringWheel(), null, M(-0.28, 1.12, -0.42, -1.0));
    },
    wheels: [[-0.49, -0.82, 0.23, 0.2, 1], [0.49, -0.82, 0.23, 0.2, 1], [-0.49, 0.82, 0.23, 0.2, 0], [0.49, 0.82, 0.23, 0.2, 0]],
    glows: [[-0.37, 0.76, -1.147, 0.195, 0.061, 0.018, 'head'], [0.37, 0.76, -1.147, 0.195, 0.061, 0.018, 'head'],
      [-0.37, 0.69, 1.153, 0.135, 0.069, 0.016, 'tail'], [0.37, 0.69, 1.153, 0.135, 0.069, 0.016, 'tail']],
    seats: [[-0.26, 0.92, 0.08], [0.26, 0.92, 0.08]],
    smoke: [0, 0.9, 0.85],
  },
  heli: {
    ref: [9.0, 2.2, 2.9],
    build(m) {
      // Cabin: lofted along the nose direction (loft +Y becomes world -Z; loft Z becomes world Y).
      const cabin = M(0, 0, -1.6, -Math.PI / 2);
      m.loft([[0, 0.5, 0.5, 1.25], [0.5, 0.66, 0.68, 1.3], [1.25, 0.7, 0.72, 1.3]], 12, PAINT, cabin);
      m.loft([[1.25, 0.7, 0.72, 1.3], [2.0, 0.63, 0.62, 1.22], [2.55, 0.42, 0.42, 1.1], [2.9, 0.08, 0.1, 1.0]], 12, GLASS, cabin);
      m.box(1.0, 0.18, 1.5, 0, 0.62, -2.55, PAINT); // belly
      for (const s of [-1, 1]) {
        m.box(0.035, 0.8, 0.06, s * 0.69, 1.3, -2.85, PAINT);
        m.box(0.07, 0.07, 3.3, s * 1.065, 0.035, -2.45, TRIM);
        m.box(0.07, 0.07, 0.32, s * 1.065, 0.13, -4.2, TRIM, 0.6);
        m.beam([s * 1.065, 0.05, -3.4], [s * 0.45, 0.66, -3.3], 0.03, 0.03, TRIM);
        m.beam([s * 1.065, 0.05, -1.75], [s * 0.4, 0.8, -1.75], 0.03, 0.03, TRIM);
      }
      m.box(0.7, 0.45, 1.3, 0, 1.75, -1.4, PAINT);
      m.geometry(new THREE.CylinderGeometry(0.1, 0.3, 0.35, 8), PAINT, M(0, 2.1, -2.35));
      m.beam([0, 1.95, -2.4], [0, 2.78, -2.4], 0.07, 0.07, DARK, 8);
      m.geometry(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 10), DARK, M(0, 2.84, -2.4));
      m.beam([0, 1.45, -1.6], [0, 1.62, 4.2], 0.2, 0.08, PAINT, 8);
      m.extrude([[3.75, 1.6], [4.3, 2.45], [4.5, 2.45], [4.32, 1.6]], -0.035, 0.035, PAINT);
      m.extrude([[4.15, 1.62], [4.35, 1.62], [4.5, 1.12], [4.38, 1.1]], -0.035, 0.035, PAINT);
      m.box(1.1, 0.04, 0.32, 0, 1.6, 3.55, PAINT);
      m.geometry(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 8), DARK, M(0.08, 2.0, 4.25, 0, 0, Math.PI / 2));
    },
    wheels: [],
    glows: [[0, 2.48, 4.4, 0.08, 0.06, 0.08, 'beacon'], [0, 0.5, -2.6, 0.1, 0.06, 0.1, 'beacon'], [0, 0.9, -4.42, 0.14, 0.08, 0.04, 'head']],
    seats: [[-0.35, 0.98, -2.85], [0.35, 0.98, -2.85], [-0.35, 1.02, -2.05], [0.35, 1.02, -2.05]],
    smoke: [0, 2.0, -1.4],
    rotors: { main: [0, 2.8, -2.4, 9.4], tail: [0.17, 2.0, 4.25, 1.3] },
  },
};

const GLOW_TYPES = { head: 0, tail: 1, red: 2, blue: 3, beacon: 4 };
/** Struck side of `lastHit` (vehicle-impact.js) as the shader's code. */
const HIT_SIDES = { front: 1, rear: 2, left: 3, right: 4 };
const glowsOf = (des, s) => des.glows.map(([x, y, z, w, h, d, type]) =>
  ({ x: x * s[0], y: y * s[1], z: z * s[2], w: w * s[0], h: h * s[1], d: d * s[2], type: GLOW_TYPES[type] }));

/**
 * Every chassis carries `aDoor` ([door, hinge x, hinge z, pane + 1]). Lofted bodies author it; older bodies get their
 * front door windows from the theft module's pane search (car-theft-glass.js) so the same glass state breaks them.
 */
function tagDoorGlass(geometry, close = true, kind = null) {
  if (geometry.getAttribute('aDoor')) return;
  // Near and mid bodies get their front doors cut out to swing (car-theft-glass.js, which cuts only while a blank aDoor
  // is present); far bodies keep their triangle budget and only tag the front panes.
  if (!close) markDoorGlass(geometry);
  const count = geometry.getAttribute('position').count;
  const doors = new THREE.Float32BufferAttribute(new Float32Array(count * 4), 4);
  geometry.setAttribute('aDoor', doors);
  if (close) markDoorGlass(geometry, { kind }); // car-theft-glass.js cuts doors for the coupe and rally only
  const mark = geometry.getAttribute('aDoorGlass');
  if (!mark) return;
  for (let i = 0; i < count; i++) {
    const side = mark.getX(i);
    if (side) doors.setW(i, (side < 0 ? CAR_PANE.FRONT_LEFT : CAR_PANE.FRONT_RIGHT) + 1);
  }
  geometry.deleteAttribute('aDoorGlass');
}

/** A driver sits in traffic, responding cruisers and any vehicle the caller marks `occupied`. */
/** How far door n is open: `doorOpen` is a number (the driver's door), an array by door or an object by key. */
function doorAmount(d, n, key) {
  const u = typeof d === 'number' ? (n === 0 ? d : 0) : Array.isArray(d) ? d[n] : d?.[key];
  return Number.isFinite(u) ? THREE.MathUtils.clamp(u, 0, 1) : 0;
}
/** Whether `glassBroken` (a CAR_PANE bit mask, an array by pane or an object of named panes) marks a pane. */
function paneBroken(g, pane, k0, k1, k2) {
  if (Number.isFinite(g)) return (g >> pane) & 1;
  if (Array.isArray(g)) return g[pane] ? 1 : 0;
  if (g && ((k0 && g[k0]) || (k1 && g[k1]) || (k2 && g[k2]))) return 1;
  return 0;
}
/** A door window's stage: whole, cracked, crazed or gone, from the broken flag or a theft smash amount. */
function paneLevel(g, pane, amount, k0, k1, k2) {
  if (paneBroken(g, pane, k0, k1, k2)) return 3;
  const a = Number.isFinite(amount) ? amount : 0;
  return a < .15 ? 0 : a < .45 ? 1 : a < .62 ? 2 : 3;
}
function occupied(v) {
  if (typeof v.occupied === 'boolean') return v.occupied;
  return (typeof v.id === 'string' && v.id.startsWith('traffic:')) || (v.kind === 'police' && v.siren !== undefined);
}

/**
 * Seat rows, cushion height and the side-glass half width, packed into the glass vertices for the
 * glass shader's cabin (seats, wheel, dash and driver seen through the windows).
 */
function packChassisCabin(kind, dims, geometry, variant = null) {
  if (kind === 'cart' || kind === 'heli') return;
  const { des, s } = designFor(kind, dims, variant);
  const seats = des.seats ?? [];
  if (!seats.length) return;
  const rows = [...new Set(seats.map(([, , z]) => Math.round(z * s[2] * 1000) / 1000))].sort((a, b) => a - b);
  const finish = geometry.getAttribute('aFinish'), position = geometry.getAttribute('position');
  let half = 0;
  for (let i = 0; i < finish.count; i++) if (finish.getX(i) === 2) half = Math.max(half, Math.abs(position.getX(i)));
  if (!(half > 0.3)) return;
  packCabin(geometry, { front: rows[0], rear: rows.length > 1 ? rows.at(-1) : null, cushion: seats[0][1] * s[1], half: half * 0.97 });
}

/**
 * Layout of a lofted road model (car-body.js) at real size, measured once from its far mesh: the reference size,
 * wheels, seats, hood eye point and headlamp centre in the same metres the body is authored in.
 */
const carDesigns = new Map();
// Wheels this far behind a semi's kingpin are the trailer's (car-body.js SEMI).
const TRAILER_AXLES = 5;
function carDesign(kind, name) {
  const key = kind + '|' + name;
  let des = carDesigns.get(key);
  if (des) return des;
  const m = new Mesher();
  const meta = buildCarBody(m, name, 'far');
  // The beam leaves from the middle of the right lens, at its most forward point (lenses sweep back into the fender).
  let sx = 0, sy = 0, sz = 0, n = 0;
  for (let i = 0; i < m.c.length; i += 3) {
    if (m.c[i] !== HEAD_LENS[0] || m.c[i + 1] !== HEAD_LENS[1] || m.p[i] <= 0 || m.p[i + 2] >= 0) continue;
    sx += m.p[i]; sy += m.p[i + 1]; sz = Math.min(sz, m.p[i + 2]); n++;
  }
  const old = DESIGNS[kind] ?? {};
  des = {
    variant: name, ref: [meta.L, meta.W, meta.H], hood: meta.hood, headlamp: n ? [sx / n, sy / n, sz] : old.headlamp,
    wheels: meta.wheels, seats: meta.seats, smoke: meta.smoke, glows: meta.glows ?? [], pastel: 0,
    wheelStyle: meta.wheelStyle, hitch: meta.hitch,
  };
  // A semi's trailer arm: kingpin to the middle of the trailer's axles.
  const trailer = meta.hitch === null ? [] : meta.wheels.filter(([, z]) => z > meta.hitch + TRAILER_AXLES);
  if (trailer.length) des.trailerArm = trailer.reduce((a, [, z]) => a + z, 0) / trailer.length - meta.hitch;
  carDesigns.set(key, des);
  return des;
}

/** Design for a kind at a footprint: lofted models for the road fleet (a semi for a long truck), boxes for the rest. */
function designFor(kind, dims, variant = null) {
  const d = dims?.[kind] ?? DEFAULT_DIMS[kind] ?? DEFAULT_DIMS.car;
  if (hasCarBody(kind)) {
    // The base model fills its kind's footprint. The others are drawn at their real size, which is the size the
    // physics drives them at (vehicle-variants.js); a semi is 19.6 m (traffic.js).
    const base = carDesign(kind, BODY_VARIANTS[kind][0][0]);
    const des = carDesign(kind, kind === 'truck' && d.length > 11 ? 'semi' : variant ?? base.variant);
    if (des !== base) {
      const size = modelSize(kind, des.variant);
      return { des, s: size ? [size.width / des.ref[1], size.height / des.ref[2], size.length / des.ref[0]] : [1, 1, 1], d };
    }
    return { des, s: [d.width / des.ref[1], d.height / des.ref[2], d.length / des.ref[0]], d };
  }
  const key = kind === 'truck' && d.length > 11 ? 'semi' : DESIGNS[kind] ? kind : 'car';
  const des = DESIGNS[key];
  const s = [d.width / des.ref[1], d.height / des.ref[2], d.length / des.ref[0]];
  return { des, s, d };
}

const seatCache = new Map();
/** Hip joint height above the cushion for a seated person (people.js 'sit'). */
const SIT_HIP = 0.1;

/** Eye point on the painted hood, in the same model space as the drawn vehicle. */
export function vehicleHoodMount(kind, dims = DEFAULT_DIMS) {
  if (!DESIGNS[kind]) return null;
  const { des, s } = designFor(kind, dims);
  return des.hood?.map((metres, axis) => metres * s[axis]) ?? null;
}

/** Road headlamp locations in model space, in left-to-right order. */
export function vehicleHeadlightMounts(kind, dims = DEFAULT_DIMS) {
  if (kind === 'heli' || !Object.hasOwn(DESIGNS, kind)) return null;
  const { des, s } = designFor(kind, dims);
  const baked = des.headlamp;
  const lights = baked ? [[-baked[0], baked[1], baked[2]], baked] : des.glows.filter(glow => glow[6] === 'head');
  if (lights.length < 2) return null;
  // The outside pair are the primary lenses when a model also has central fog lamps.
  const left = lights.reduce((a, b) => a[0] <= b[0] ? a : b);
  const right = lights.reduce((a, b) => a[0] >= b[0] ? a : b);
  return [left, right].map(point => s.map((scale, axis) => point[axis] * scale));
}

/**
 * Where occupants sit, in the vehicle's local frame (x right, y up, z back; forward is -Z), driver
 * first: the top of each seat cushion, which is where a person drawn with `anim: 'sit'` is placed.
 * These match this module's meshes (vehicle.js seatPosition is the simulation's own guess).
 * @param {string} kind
 * @param {Object<string, {length: number, width: number, height: number}>} [dims]
 * @returns {number[][]} [[x, y, z]...]
 */
export function vehicleSeatOffsets(kind, dims = DEFAULT_DIMS) {
  const d = dims?.[kind] ?? DEFAULT_DIMS[kind] ?? DEFAULT_DIMS.car;
  const key = `${kind}|${d.length}|${d.width}|${d.height}`;
  let out = seatCache.get(key);
  if (!out) {
    const { des, s } = designFor(kind, dims);
    out = des.seats.map(([x, y, z]) => [x * s[0], y * s[1] - SIT_HIP, z * s[2]]);
    seatCache.set(key, out);
  }
  return out.map((p) => p.slice());
}

/**
 * Body geometry for a kind sized to `dims` (exported for tests and previews).
 * @returns {THREE.BufferGeometry}
 */
export function vehicleGeometry(kind, dims = DEFAULT_DIMS, close = false, variant = null) {
  const { des, s } = designFor(kind, dims, variant);
  const m = new Mesher();
  const lod = close === true ? 'near' : close || 'far';
  if (des.variant) buildCarBody(m, des.variant, lod);
  else if (close && closeBodies.has(kind) && kind !== 'truck') {
    buildCloseBody(m, kind);
    smoothPaint(m, true);
    if (kind === 'police') for (let i=0;i<m.c.length;i+=3) {
      if (m.c[i] !== 1) continue;
      for (let j=0;j<3;j++) m.c[i+j] = SEDAN_BLACK[j];
    }
    if (kind === 'suv') recoveryBoards(m);
  } else {
    des.build(m, close);
    if (kind === 'truck' && close) {
      addTruckDetail(m);
      smoothPaint(m);
    }
  }
  const g = m.build();
  markFinishes(g, {
    paint: [PAINT, CART_PAINT, SEDAN_BLACK], glass: GLASS, trim: TRIM,
    headlamp: HEAD_LENS, tailLamp: TAIL_LENS, reverseLamp: REVERSE_LENS, stopLamp: STOP_LENS,
    stripe: CLUBSPORT_STRIPE, roofPane: ROOF_PANE, accessories: [TRAIL_METAL, TRAIL_BOARD, SPRINT_GRAPHIC, SPRINT_AERO],
    livery: [LIVERY_WHITE], mirror: MIRROR_GLASS,
  });
  g.scale(s[0], s[1], s[2]);
  const doors = g.getAttribute('aDoor');
  if (doors) for (let i = 0; i < doors.count; i++) doors.setXYZW(i, doors.getX(i), doors.getY(i) * s[0], doors.getZ(i) * s[2], doors.getW(i));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

export function vehicleWheelMounts(kind, dims = DEFAULT_DIMS, variant = null) {
  const { des, s } = designFor(kind, dims, variant);
  const rw = Math.min(s[1], s[2]);
  return des.wheels.map(([x, z, r, w, front]) =>
    ({ x: x * s[0], y: r * rw, z: z * s[2], r: r * rw, w: w * s[0], front: !!front }));
}

export function wheelGeometry() {
  const m = new Mesher();
  m.geometry(new THREE.CylinderGeometry(1, 1, 1, 13), TYRE, M(0, 0, 0, 0, 0, Math.PI / 2));
  const turn = Math.PI * 2;
  for (const side of [-1, 1]) {
    const facing = [side, 0, 0];
    const point = (x, radius, angle) => [side * x, radius * Math.cos(angle), radius * Math.sin(angle)];
    const rim = Array.from({ length: 10 }, (_, i) => point(.519, .686, i * turn / 10));
    for (let i = 0; i < rim.length; i++) {
      m.tri([side * .504, 0, 0], rim[i], rim[(i + 1) % rim.length], [.14, .16, .18], facing);
    }
    for (let spoke = 0; spoke < 5; spoke++) {
      const angle = spoke * turn / 5;
      m.quad(point(.524, .181, angle - .34), point(.524, .627, angle - .12), point(.524, .627, angle + .12),
        point(.524, .181, angle + .34), [.36, .39, .42], facing);
    }
    const hub = Array.from({ length: 6 }, (_, i) => point(.531, .179, i * turn / 6));
    for (let i = 1; i < hub.length - 1; i++) m.tri(hub[0], hub[i], hub[i + 1], [.24, .26, .28], facing);
  }
  return m.build();
}

// Signed weights isolate the struck end or door. Anchor the roof, floor and
// axles, and let the hood buckle above the impact instead of scaling the car.
function addCrumpleMask(geometry, spec) {
  const pos = geometry.attributes.position;
  // Include the finish ID in the fourth byte so the driver can use the
  // released vertex attribute even on 16-slot WebGL implementations.
  const weights = new THREE.Int8BufferAttribute(new Int8Array(pos.count*4),4,true);
  const finish = geometry.attributes.aFinish;
  const smooth = THREE.MathUtils.smoothstep;
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i)*2/spec.width, z=pos.getZ(i)*2/spec.length, y=pos.getY(i)/spec.height;
    const end = Math.sign(z)*smooth(Math.abs(z),.617,1)*(1-smooth(y,.598,.91));
    const flank = Math.sign(x)*smooth(Math.abs(x),.497,.898)*(1-smooth(Math.abs(z),.294,.627))*
      (1-smooth(y,.612,.873))*smooth(y,.087,.403);
    const fold = smooth(y,.198,.602)*(1-smooth(y,.627,.888))*
      Math.sin(13.2*Math.abs(z)-2.73);
    weights.setXYZW(i,flank,fold,end,finish.getX(i)/127);
  }
  geometry.setAttribute('aBuckle',weights);
}

/** Close wheel styles: the road models' choices (car-body.js) plus the older kinds'. */
const WHEEL_STYLES = ['steel', 'trail', 'touring', 'sport', 'hubcap', 'offroad', 'split', 'blade'];
function wheelStyle(kind) {
  if (hasCarBody(kind)) return carDesign(kind, BODY_VARIANTS[kind][0][0]).wheelStyle;
  if (kind === 'truck' || kind === 'police') return 'steel';
  if (kind === 'suv' || kind === 'pickup') return 'trail';
  if (kind === 'car') return 'touring';
  return 'sport';
}

// The wheel is authored with its outboard face along +X. A half turn and
// reversed spin on the driver's side let both sides share one geometry.
export function closeWheel(kind) {
  const m = new Mesher();
  const style = WHEEL_STYLES.includes(kind) ? kind : wheelStyle(kind);
  // Hubcaps cover a steel wheel; off-road wheels are black six-spokes in taller, blockier tyres.
  const cover = style === 'hubcap', offroad = style === 'offroad';
  const steel = style === 'steel' || cover, trail = style === 'trail' || offroad, sport = style === 'sport';
  // Current road wheels: split five-spokes with a machined face, and ten twisted blades in gunmetal.
  const split = style === 'split', blade = style === 'blade';
  const rim = offroad ? .56 : steel ? .57 : trail ? .614 : sport ? .785 : split ? .76 : blade ? .74 : .694;
  const tyre = [.014,.016,.019], tread = [.006,.008,.011], alloy = [.53,.554,.587];
  const spoke = offroad ? [.032,.035,.039] : trail ? [.18,.19,.202] : split ? [.6,.62,.64] : blade ? [.15,.16,.17] : alloy;
  const metal = [.059,.065,.071], disk = [.208,.223,.244];
  const profile = [[0,-.45],[rim,-.45],[.889,-.492],[.982,-.417],[1,-.346],
    [1,.346],[.982,.417],[.922,.481],[.846,.506],[rim,.475]];
  const points = profile.map(p => new THREE.Vector2(...p));
  m.geometry(new THREE.LatheGeometry(points, 28), tyre, M(0,0,0,0,0,-Math.PI/2));
  const facing = [1,0,0], tau = Math.PI*2;
  const point = (x,r,a) => [x,r*Math.cos(a),r*Math.sin(a)];
  const ring = (r0,r1,x0,x1,shade,n=28) => {
    for (let i=0;i<n;i++) {
      const a=i*tau/n,b=(i+1)*tau/n;
      if (!r0) m.tri([x0,0,0],point(x1,r1,a),point(x1,r1,b),shade,facing);
      else m.quad(point(x0,r0,a),point(x1,r1,a),point(x1,r1,b),point(x0,r0,b),shade,facing);
    }
  };
  for (let i=0;i<28;i++) {
    const a=i*tau/28;
    for (const s of [-1,1]) {
      const f=(x,t)=>point(s*x,1.005,t), w=offroad?.11:.032;
      m.quad(f(offroad?.43:.355,a),f(offroad?.43:.355,a+w),f(.032,a+.065+w),f(.032,a+.074),tread,[0,Math.cos(a),Math.sin(a)]);
    }
  }
  ring(rim+.058,rim+.071,.5,.5,tread);
  const count = steel ? 8 : trail ? 6 : sport ? 5 : split || blade ? 10 : 7;
  ring(rim-.052,rim,.483,.498,alloy);
  ring(rim-.069,rim-.052,.458,.483,spoke);
  // Pressed steel wheels are a closed dish. Alloys open onto the barrel and brake disc.
  if (steel) {
    ring(0,rim,.402,.447,metal);
    ring(0,rim*.759,.441,.442,disk);
    if (cover) {
      ring(rim*.55,rim-.01,.5,.47,alloy);
      for (let i=0;i<10;i++) {
        const a=i*tau/10, slot=(r,t)=>[.505,r*Math.cos(t),r*Math.sin(t)];
        m.quad(slot(rim*.62,a),slot(rim*.62,a+.18),slot(rim*.86,a+.16),slot(rim*.86,a+.02),tread,facing);
      }
    }
  } else addWheelBrake(m, rim, style, count);
  for (let i=0;i<count;i++) {
    // Split spokes pair up at the hub and part toward the rim; blades lean round in a twist.
    const a=split ? Math.floor(i/2)*tau/5+(i%2 ? .05 : -.05) : i*tau/count;
    const out=split ? (i%2 ? .13 : -.13) : blade ? .2 : 0;
    if (cover) continue;
    if (steel) {
      const vent=(t,r)=>[.456,.352*Math.cos(a)+r*Math.cos(t),.352*Math.sin(a)+r*Math.sin(t)];
      for (let j=1;j<=8;j++) m.tri(vent(0,0),vent((j-1)*tau/8,.071),vent(j*tau/8,.071),tread,facing);
    } else if (split || blade) {
      // Thin spokes: one dished face and the leading flank, so ten cost what five ordinary spokes do.
      const w0=split?.045:.06, w1=split?.04:.055;
      const A=point(.52,.19,a-w0), B=point(.468,rim-.041,a+out-w1), C=point(.468,rim-.041,a+out+w1), D=point(.52,.19,a+w0);
      m.quad(A,B,C,D,spoke,facing);
      m.quad(D,C,[.441,C[1],C[2]],[.441,D[1],D[2]],metal,[0,-Math.sin(a+out),Math.cos(a+out)]);
    } else for (const s of [-1,1]) {
      const spread=sport?.194:trail?.098:split?.036:blade?.05:.068;
      const A=point(.513,.142,a), B=point(.468,rim-.041,a+out+s*spread);
      const C=point(.483,rim-.043,a+out+s*(spread+(split||blade?.04:.087))), D=point(.52,.207,a+s*(split||blade?.16:.361));
      m.quad(A,B,C,D,spoke,facing);
      m.quad(C,D,[.445,D[1],D[2]],[.441,C[1],C[2]],metal,[0,-s*Math.sin(a),s*Math.cos(a)]);
    }
  }
  ring(0,.209,.515,.516,metal,16);
  ring(0,.099,.544,.544,alloy,12);
  ring(.103,.123,.544,.52,disk,12);
  for (let i=0;i<(trail?6:5);i++) {
    const angle=i*tau/(trail?6:5);
    const lug=(a,r)=>[.531,.158*Math.cos(angle)+r*Math.cos(a),.158*Math.sin(angle)+r*Math.sin(a)];
    for(let j=1;j<=6;j++) m.tri(lug(0,0),lug((j-1)*tau/6,.025),lug(j*tau/6,.025),alloy,facing);
  }
  return m.build();
}

const SMOKE_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec4 aColor;
  uniform float uScale;
  varying vec4 vColor;
  #include <fog_pars_vertex>
  void main() {
    vColor = aColor;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / max(0.5, -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const SMOKE_FRAG = /* glsl */ `
  varying vec4 vColor;
  #include <fog_pars_fragment>
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = dot(c, c) * 4.0;
    if (r > 1.0 || vColor.a <= 0.0) discard;
    gl_FragColor = vec4(vColor.rgb, vColor.a * (1.0 - r) * (1.0 - r));
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

// A spark is a hot point that cools from white-yellow through orange as it falls.
const SPARK_FRAG = /* glsl */ `
  varying vec4 vColor;
  #include <fog_pars_fragment>
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = dot(c, c) * 4.0;
    if (r > 1.0 || vColor.a <= 0.0) discard;
    gl_FragColor = vec4(vColor.rgb * vColor.a * (1.0 - r * r), 1.0);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

const SOOT = new THREE.Color(0.055, 0.05, 0.047);
const GLOW_ON = [[1, 0.96, 0.82], [1, 0.07, 0.04], [1, 0.08, 0.06], [0.12, 0.3, 1], [1, 0.12, 0.08]];
const GLOW_RUNNING = [0.62, 0.045, 0.033]; // a tail lamp with the headlamps on
const GLOW_OFF = [[0.62, 0.63, 0.62], [0.36, 0.04, 0.03], [0.3, 0.05, 0.05], [0.05, 0.08, 0.3], [0.28, 0.05, 0.04]];
// Metres beyond a detail radius at which its batch is built ahead, and the idle time one build needs (ms).
const WARM_AHEAD = 30;
const WARM_COST = 14;
const SMOKE_MAX = 72;
const EMIT_MAX = 24;
// Rim sparks: live sparks, and wheels that may strike them per frame.
const SPARK_MAX = 120;
const SPARK_EMIT_MAX = 12;

/**
 * Draws every vehicle. Per frame: `begin()`, `add(state)` for each vehicle, `end(time)`.
 * Bodies batch by kind and LOD, rims by style. Lamps, rotors and smoke share a draw each.
 */
export class VehicleViews {
  /**
   * @param {Object<string, {length: number, width: number, height: number}>} [dims] sizes per kind
   *   (the simulation's VEHICLES table); missing kinds use DEFAULT_DIMS.
   * @param {{max?: number}} [options] instances per kind (default 48; heli 4)
   */
  constructor(dims = DEFAULT_DIMS, { max = 48, indoor = false, shadows = null, weather = null } = {}) {
    this.dims = dims;
    this.indoor = indoor;
    this.bodyRadius = 33;
    this.midRadius = 60;
    this.wheelRadius = 20;
    this.chassisBatches = [];
    this.detailWheels = new Map();
    this.group = new THREE.Group();
    this.group.name = 'vehicles';
    this.exotics = indoor || !globalThis.document ? null : new Exotics(this.group); // no models without a page (tests)
    this.kinds = {};
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    const finish = vehiclePaint(indoor, weather);
    this.alloy = new THREE.MeshPhongMaterial({ vertexColors:true, specular:0x33373d, shininess:46 });
    shadeOutdoorInstances(this.alloy, shadows, weather);
    shadeOutdoorInstances(material, shadows, weather);
    shadeOutdoorInstances(finish, shadows, weather);
    let wheelCap = 0;
    let glowCap = 0;
    for (const kind of VEHICLE_KINDS) {
      const { des, s } = designFor(kind, dims);
      const cap = kind === 'heli' ? Math.min(max, 4) : max;
      const mesh = this.#chassis({ kind, variant: des.variant ?? null }, cap, finish, false);
      this.kinds[kind] = {
        mesh, kind, cap, pastel: des.pastel ?? 0, police: kind === 'police', used: 0,
        variant: des.variant ?? null, variants: des.variant ? new Map() : null, wheelStyle: des.wheelStyle ?? wheelStyle(kind),
        wheels: vehicleWheelMounts(kind, dims),
        glows: glowsOf(des, s),
        smoke: des.smoke.map((v, i) => v * s[i]),
        rotors: des.rotors && {
          main: [des.rotors.main[0] * s[0], des.rotors.main[1] * s[1], des.rotors.main[2] * s[2],
            dims?.[kind]?.rotorRadius > 0 ? dims[kind].rotorRadius * 2 : des.rotors.main[3] * s[2]],
          tail: [des.rotors.tail[0] * s[0], des.rotors.tail[1] * s[1], des.rotors.tail[2] * s[2], des.rotors.tail[3] * s[1]],
        },
      };
      if (des.variant) this.kinds[kind].variants.set(des.variant, this.kinds[kind]);
      const models = des.variant ? [...BODY_VARIANTS[kind].map(([name]) => name), ...CAR_EXTRAS[kind] ?? []].map((name) => designFor(kind, dims, name).des) : [des];
      wheelCap += cap * Math.max(...models.map(m => m.wheels.length));
      glowCap += cap * Math.max(...models.map(m => m.glows.length));
    }
    this.wheels = new THREE.InstancedMesh(wheelGeometry(), material, wheelCap);
    this.#prepare(this.wheels, wheelCap);
    this.wheels.castShadow = true;
    this.wheels.name = 'vehicle-wheels';
    const blade = new Mesher().box(1, 1, 1, 0, 0, 0, [0.03, 0.03, 0.035]).build();
    this.rotors = new THREE.InstancedMesh(blade, material, this.kinds.heli.cap * 2);
    this.#prepare(this.rotors, this.kinds.heli.cap * 2);
    this.rotors.name = 'vehicle-rotors';
    this.glow = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), glowCap);
    this.#prepare(this.glow, glowCap);
    this.glow.name = 'vehicle-lamps';
    this.glowType = new Uint8Array(glowCap);
    this.glowOn = new Uint8Array(glowCap);
    this.glowPhase = new Float32Array(glowCap);
    this.glowWreck = new Uint8Array(glowCap);
    // Turn and hazard lamps share the lamp batch's box and unlit material; only lit frames draw.
    this.signals = new THREE.InstancedMesh(this.glow.geometry, this.glow.material, SIGNAL_LAMPS);
    this.#prepare(this.signals, SIGNAL_LAMPS);
    this.signals.name = 'vehicle-signals';
    this.nSignals = 0;
    // Halos over lit lamps; dimmed by day through the shared night uniform.
    const night = indoor ? { value: 0 } : weather?.uNight ?? null;
    this.lampGlow = new LampGlow(512, night);
    this.signalGlow = new LampGlow(SIGNAL_LAMPS, night, 'vehicle-signal-glow');

    // Smoke: camera-facing round points that rise, grow and fade.
    const sg = new THREE.BufferGeometry();
    this.smokePos = new Float32Array(SMOKE_MAX * 3);
    this.smokeSize = new Float32Array(SMOKE_MAX);
    this.smokeColor = new Float32Array(SMOKE_MAX * 4);
    sg.setAttribute('position', new THREE.BufferAttribute(this.smokePos, 3).setUsage(THREE.DynamicDrawUsage));
    sg.setAttribute('aSize', new THREE.BufferAttribute(this.smokeSize, 1).setUsage(THREE.DynamicDrawUsage));
    sg.setAttribute('aColor', new THREE.BufferAttribute(this.smokeColor, 4).setUsage(THREE.DynamicDrawUsage));
    this.smokeMaterial = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uScale: { value: 800 } }]),
      vertexShader: SMOKE_VERT, fragmentShader: SMOKE_FRAG, transparent: true, depthWrite: false, fog: true,
    });
    this.smoke = new THREE.Points(sg, this.smokeMaterial);
    this.smoke.frustumCulled = false;
    this.smoke.name = 'vehicle-smoke';
    this.smoke.visible = false;
    // Particle state: x, y, z, vx, vy, vz, age, life, dark.
    this.particles = new Float32Array(SMOKE_MAX * 9);
    this.emit = new Float32Array(EMIT_MAX * 5);
    this.emitCount = 0;
    this.nextParticle = 0;
    // Rim sparks off flat tyres: x, y, z, vx, vy, vz, age, life per spark; emitters x, y, z, vx, vz, rate.
    const kg = new THREE.BufferGeometry();
    this.sparkPos = new Float32Array(SPARK_MAX * 3);
    this.sparkSize = new Float32Array(SPARK_MAX);
    this.sparkColor = new Float32Array(SPARK_MAX * 4);
    kg.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3).setUsage(THREE.DynamicDrawUsage));
    kg.setAttribute('aSize', new THREE.BufferAttribute(this.sparkSize, 1).setUsage(THREE.DynamicDrawUsage));
    kg.setAttribute('aColor', new THREE.BufferAttribute(this.sparkColor, 4).setUsage(THREE.DynamicDrawUsage));
    this.sparkMaterial = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uScale: { value: 800 } }]),
      vertexShader: SMOKE_VERT, fragmentShader: SPARK_FRAG, transparent: true, depthWrite: false, fog: true,
      blending: THREE.AdditiveBlending,
    });
    this.sparks = new THREE.Points(kg, this.sparkMaterial);
    this.sparks.frustumCulled = false;
    this.sparks.name = 'vehicle-rim-sparks';
    this.sparks.visible = false;
    this.sparkState = new Float32Array(SPARK_MAX * 8);
    this.sparkEmit = new Float32Array(SPARK_EMIT_MAX * 6);
    this.sparkEmitCount = 0;
    this.nextSpark = 0;
    this.sparkAlive = 0;
    this.seed = 12345;

    this.group.add(this.wheels, this.glow, this.signals, this.rotors, this.smoke, this.sparks, this.lampGlow.mesh, this.signalGlow.mesh);
    this.extras = [this.wheels, this.glow, this.signals, this.rotors];
    this.spins = new Map();
    // Body batches requested ahead of need: [model, family, level] triples, and what each model has asked for.
    this.warmQueue = [];
    this.warmSet = new Map();
    this.warmDue = -1;
    this.frame = 0;
    this.dt = 0;
    this.lastTime = null;
    this.time = 0;
    this.left = []; // vehicles add() left out of the picture this frame
    this.nWheels = 0;
    this.nGlow = 0;
    this.nRotors = 0;
    this._root = new THREE.Matrix4();
    this._wheelRoot = new THREE.Matrix4();
    this._trailerRoot = new THREE.Matrix4();
    this._hitchTurn = new THREE.Matrix4();
    this._m = new THREE.Matrix4();
    this._t = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
    this._one = new THREE.Vector3(1, 1, 1);
  }

  /** One instanced body batch for a model ({kind, variant}) at a level of detail (false far, true near, or 'mid'). */
  #chassis(V, cap, finish, close) {
    const { kind, variant } = V;
    const geometry = vehicleGeometry(kind, this.dims, close, variant);
    packChassisCabin(kind, this.dims, geometry, variant);
    const spec = this.dims[kind] ?? DEFAULT_DIMS[kind];
    tagDoorGlass(geometry, close, kind);
    addCrumpleMask(geometry, spec);
    const attribute = n => new THREE.InstancedBufferAttribute(new Uint8Array(cap * n), n, true).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aVehicleState', attribute(4));
    geometry.setAttribute('aDriver', attribute(4));
    geometry.setAttribute('aDentZone', attribute(4));
    // Door swing per door (front left, front right, rear left, rear right), and the latest blow with the glass:
    // hit coordinate along the struck side, the side, door-pane levels (2 bits each) and other broken panes.
    geometry.setAttribute('aDoorOpen', attribute(4));
    geometry.setAttribute('aCarHit', attribute(4));
    const mesh = new THREE.InstancedMesh(geometry, finish, cap);
    this.#prepare(mesh, cap);
    mesh.castShadow = true;
    const base = BODY_VARIANTS[kind]?.[0][0];
    mesh.name = 'vehicle-' + kind + (variant && variant !== base ? '-' + variant : '') + (close === 'mid' ? '-mid' : close ? '-close' : '');
    this.group.add(mesh);
    this.chassisBatches.push(mesh);
    return mesh;
  }

  /** Ask for a body batch ahead of need; built by #warmUp() when the main thread is idle. */
  #want(K, family, close) {
    const key = close === true ? 'close' : 'mid';
    if (K[key] || this.warmSet.has(K) && this.warmSet.get(K).includes(key)) return;
    if (!this.warmSet.has(K)) this.warmSet.set(K, []);
    this.warmSet.get(K).push(key);
    this.warmQueue.push(K, family, close);
    if (this.warmQueue.length === 3) this.#scheduleWarm();
  }

  #scheduleWarm() {
    const idle = globalThis.requestIdleCallback;
    if (typeof idle === 'function') idle((deadline) => this.#warmUp(deadline), { timeout: 1500 });
    else this.warmDue = this.frame + 6;
  }

  /** Build queued batches while idle time remains (one at a time without an idle callback). */
  #warmUp(deadline = null) {
    if (this.disposed) return;
    do {
      if (!this.warmQueue.length) return;
      const [K, family, close] = this.warmQueue.splice(0, 3);
      const key = close === true ? 'close' : 'mid';
      const list = this.warmSet.get(K);
      list.splice(list.indexOf(key), 1);
      if (!list.length) this.warmSet.delete(K);
      if (!K[key]) K[key] = this.#chassis(K, K.variant ? family.cap : K.cap, family.mesh.material, close);
    } while (deadline && !deadline.didTimeout && deadline.timeRemaining() > WARM_COST);
    if (this.warmQueue.length) this.#scheduleWarm();
  }

  #wheelBatch(style) {
    let mesh = this.detailWheels.get(style);
    if (!mesh) {
      mesh = new THREE.InstancedMesh(closeWheel(style), this.alloy, 128);
      this.#prepare(mesh, 128);
      mesh.castShadow = true;
      mesh.name = 'wheels-' + style;
      this.detailWheels.set(style, mesh);
      this.group.add(mesh);
      this.extras.push(mesh);
    }
    return mesh;
  }

  #prepare(mesh, cap) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
  }

  /** Viewport scale for smoke puffs: renderer height in pixels / (2 tan(fov / 2)). */
  setPixelScale(px) {
    this.smokeMaterial.uniforms.uScale.value = px;
    this.sparkMaterial.uniforms.uScale.value = px;
    // Drop the machined rim first, once its radius is only a few pixels.
    this.bodyRadius = THREE.MathUtils.clamp(px / 19, 16, 33);
    this.midRadius = THREE.MathUtils.clamp(px / 11, 28, 60);
    this.wheelRadius = THREE.MathUtils.clamp(px / 32, 10, 20);
  }

  /** Start a frame. */
  begin(eye = null, orientation = null, focus = null, view = null) {
    this.eye = eye;
    this.view = view; // view-cull.js: which bodies can be in the picture (null draws them all)
    this.left.length = 0;
    this.exotics?.begin(eye, orientation, focus);
    for (const mesh of this.chassisBatches) mesh.count = 0;
    for (const K of Object.values(this.kinds)) K.used = 0;
    for (const wheel of this.detailWheels.values()) wheel.count = 0;
    this.tracks?.begin();
    this.lampGlow.begin();
    this.signalGlow.begin();
    this.nWheels = 0;
    this.nGlow = 0;
    this.nSignals = 0;
    this.nRotors = 0;
    this.emitCount = 0;
    this.sparkEmitCount = 0;
    this.frame++;
  }

  /** Add this frame's vehicles that were left out of the picture, for a camera that will look at them where they stand. */
  showAll() {
    this.view = null;
    for (const v of this.left.splice(0)) this.add(v);
    this.end(this.time);
  }

  /** Spin accumulators for vehicles that carry an `id` (wheels and rotors stay continuous). */
  #spin(state) {
    if (state.id === undefined || state.id === null) return null;
    let s = this.spins.get(state.id);
    if (!s) { s = { wheel: 0, rear: 0, rotor: 0, seen: 0, lastSpeed: 0, lastSample: -1, brakeUntil: -1 }; this.spins.set(state.id, s); }
    s.seen = this.frame;
    return s;
  }

  #setMatrix(mesh, i, parent, x, y, z, rx, ry, rz, sx, sy, sz) {
    this._e.set(rx, ry, rz, 'YXZ');
    this._q.setFromEuler(this._e);
    this._t.compose(this._p.set(x, y, z), this._q, this._s.set(sx, sy, sz));
    mesh.setMatrixAt(i, this._m.multiplyMatrices(parent, this._t));
  }

  /**
   * Queue one vehicle for this frame.
   * @param {{kind: string, x: number, y: number, z: number, heading: number, pitch?: number, roll?: number,
   *   wheelPitch?: number, wheelRoll?: number, steer?: number, speed?: number, colour?: number, health?: number, maxHealth?: number, wrecked?: boolean,
   *   occupied?: boolean, driverLook?: number[],
   *   siren?: boolean, rotor?: number, lights?: boolean, braking?: boolean, driveLoad?: number, cockpit?: boolean, trimId?: string, damageZone?: object, id?: any}} v
   *   y is the ground under the wheels or skids. `id` keeps wheel and rotor spin continuous.
   */
  add(v) {
    const look = this.#look(v);
    const { trim, family, K, exotic: model } = look;
    if (!v.cockpit && family.used >= family.cap) return;
    this.contacts?.vehicle(v, this.dims[v.kind] ?? DEFAULT_DIMS.car);
    const x = Number.isFinite(v.x) ? v.x : 0, y = Number.isFinite(v.y) ? v.y : 0, z = Number.isFinite(v.z) ? v.z : 0;
    const heading = Number.isFinite(v.heading) ? v.heading : 0;
    const pitch = Number.isFinite(v.pitch) ? v.pitch : 0;
    const roll = Number.isFinite(v.roll) ? v.roll : 0;
    this._e.set(pitch, -heading, -roll, 'YXZ');
    this._q.setFromEuler(this._e);
    const lift = v.kind === 'heli' ? 0 : this.streetLift?.(x, z) ?? 0;
    const drop = Number.isFinite(v.rideDrop) ? THREE.MathUtils.clamp(v.rideDrop, 0, 0.2) : 0;
    const root = this._root.compose(this._p.set(x, y + lift - drop, z), this._q, this._one);
    if (model && this.exotics?.place(model, root, v.cockpit)) return;
    const max = v.maxHealth > 0 ? v.maxHealth : 100;
    const k = THREE.MathUtils.clamp(Number.isFinite(v.health) ? v.health / max : 1, 0, 1);
    this.#queueSmoke(v, K, k, root);
    const spin = this.#spin(v);
    if (spin) spin.look = look;
    const speed = Number.isFinite(v.speed) ? v.speed : 0;
    if (v.boosting && !v.wrecked && !v.burnt && K.kind !== 'heli' && K.kind !== 'cart') this.#queueTurbo(K, root, heading, speed);
    if (spin && K.wheels.length) {
      const turn = (speed * this.dt) / K.wheels[0].r;
      spin.wheel = (spin.wheel + turn) % (Math.PI * 2);
      // A pulled handbrake locks the rear axle while the fronts keep rolling.
      if (!v.handbrake || Math.abs(speed) < .3) spin.rear = (spin.rear + turn) % (Math.PI * 2);
    }
    // A semi's trailer follows its tractor: the hitch angle the tractor opens as it turns closes as the rig rolls on.
    let hitch = 0;
    if (K.hitch !== null && K.hitch !== undefined && spin) {
      const turned = spin.heading === undefined ? 0 : Math.atan2(Math.sin(heading - spin.heading), Math.cos(heading - spin.heading));
      spin.heading = heading;
      const was = spin.hitch ?? 0;
      hitch = spin.hitch = THREE.MathUtils.clamp(was + turned - Math.min(this.dt, .1) * speed / K.trailerArm * Math.sin(was), -1, 1);
    }
    const back = hitch ? this.#trailerRoot(root, K.hitch, hitch) : root;
    if (v.cockpit) return; // The local driver sees the separate cabin interior.

    // Detail hysteresis avoids cycling meshes when stopped near the boundary.
    // Construct a batch only for styles that have actually approached the camera.
    const distance = this.eye ? (this.eye.x-x)**2 + (this.eye.y-y)**2 + (this.eye.z-z)**2 : Infinity;
    const close = this.indoor || distance < (this.bodyRadius + (spin?.close ? 5 : 0))**2;
    const mid = !close && distance < (this.midRadius + (spin?.mid ? 6 : 0))**2;
    const closeRim = this.indoor || distance < (this.wheelRadius + (spin?.closeRim ? 3 : 0))**2;
    if (spin) {
      spin.close = close;
      spin.mid = mid;
      spin.closeRim = closeRim;
    }
    const tracked = K.kind === 'crawler';
    if (tracked && close && !this.tracks) {
      this.tracks = new CrawlerTracks(Mesher,this.alloy,Math.min(K.cap, 8));
      this.group.add(...this.tracks.meshes);
      this.extras.push(...this.tracks.meshes);
    }
    const material = family.mesh.material;
    // Build the next detail level on an idle frame before the vehicle reaches it.
    if (!close && distance < (this.bodyRadius + WARM_AHEAD) ** 2 && !K.close && (K.variant || closeBodies.has(K.kind))) this.#want(K, family, true);
    if (K.variant && !close && !mid && distance < (this.midRadius + WARM_AHEAD) ** 2 && !K.mid) this.#want(K, family, 'mid');
    const rank = family.used++; // its place in the batch, drawn or not: the phase its beacons flash in
    if (this.view && K.kind !== 'heli') {
      // Out of the picture with its shadow. What it would draw is asked for now, so turning round builds nothing.
      const { length, height } = this.dims[v.kind] ?? DEFAULT_DIMS.car;
      if (!this.view.has(x, y + height / 2, z, 1 + .6 * Math.max(length, v.length || 0), height + 3)) {
        if (close && !K.close && (K.variant || closeBodies.has(K.kind))) this.#want(K, family, true);
        else if (mid && K.variant && !K.mid) this.#want(K, family, 'mid');
        if (closeRim && K.wheels.length && K.kind !== 'cart') this.#wheelBatch(K.wheelStyle);
        this.left.push(v);
        return;
      }
    }
    const drawTracks = tracked && close && this.tracks.canAdd();
    let mesh;
    if (K.variant) {
      // Lofted road models: near, mid and far batches per model, each built the first time it is needed.
      mesh = close ? (K.close ??= this.#chassis(K, family.cap, material, true))
        : mid ? (K.mid ??= this.#chassis(K, family.cap, material, 'mid'))
        : (K.mesh ??= this.#chassis(K, family.cap, material, false));
    } else {
      mesh = drawTracks || (close && closeBodies.has(K.kind))
        ? (K.close ??= this.#chassis(K, K.cap, material, true)) : K.mesh;
    }
    const i = mesh.count++;
    mesh.setMatrixAt(i, root);
    // Paint, darkened by damage; sooty when wrecked.
    const c = this._c;
    if (K.police) c.setRGB(1, 1, 1); else c.setHex(Number.isFinite(v.colour) ? v.colour : 0xb0b4b8);
    if (K.pastel) c.lerp(this._white ??= new THREE.Color(1, 1, 1), K.pastel);
    c.multiplyScalar(0.5 + 0.5 * k);
    if (v.wrecked) c.lerp(SOOT, 0.85);
    mesh.setColorAt(i, c);

    const axle = K.wheels.length ? (K.axle ??= axleLayout(K.wheels, K.hitch)) : null;
    let steer = THREE.MathUtils.clamp(Number.isFinite(v.steer) ? v.steer : 0, -0.7, 0.7);
    if (spin && (tracked || K.wheels.length)) {
      const elapsed = this.time - spin.lastSample;
      if (axle && (close || mid || !this.eye) && v.steer == null && !v.wrecked && !v.burnt
          && typeof v.id === 'string' && v.id.startsWith('traffic:')) {
        steer = trafficSteer(spin, this.frame, x, z, heading, speed, axle.base, this.dims[v.kind]?.maxSteer ?? 0.5, elapsed);
      }
      if (elapsed > 0 && elapsed <= 0.25 && spin.lastSpeed - Math.abs(speed) > 2.6 * elapsed) spin.brakeUntil = this.time + 0.22;
      spin.lastSpeed = Math.abs(speed);
      spin.lastSample = this.time;
    }
    const braking = v.braking ?? (spin && spin.brakeUntil > this.time);
    // Forward braking shares the reverse pedal. Allow its reverse lamp only once the vehicle is ready to back up.
    const reversing = speed < -.18 || (speed <= .05 && v.driveLoad < -.12);
    let appearance = trim ? VEHICLE_TRIM : 0;
    if ((mesh === K.close || mesh === K.mid) && hasSunroof(K.kind, v.trimId ?? v.id)) appearance |= VEHICLE_ROOF;
    // A wreck is a burnt-out shell; `burnt` and `burning` come from whatever sets cars alight.
    if (v.wrecked || v.burnt) appearance |= VEHICLE_BURNT;
    else if (v.burning) appearance |= VEHICLE_FIRE;
    if (!v.wrecked && !v.burnt) {
      if (occupied(v)) appearance |= VEHICLE_DRIVER;
      if (v.lights) appearance |= VEHICLE_LAMP.RUNNING;
      if (braking) appearance |= VEHICLE_LAMP.BRAKE;
      if (reversing) appearance |= VEHICLE_LAMP.REVERSE;
    }
    mesh.geometry.attributes.aVehicleState.setXYZW(i, v.wrecked ? .19 : .5 + .5 * k, appearance / 255, look.seed, look.age);
    // Zero in the fourth byte keeps distant cars on the simple silhouette.
    if ((appearance & VEHICLE_DRIVER) && distance < 75 ** 2) {
      seatDriver(mesh.geometry.attributes.aDriver, i, spin, v, steer, speed, this.time, distance < 16 ** 2);
    } else mesh.geometry.attributes.aDriver.setXYZW(i, 0, 0, 0, 0);
    // Older snapshots only have health. Estimate a mild frontal bend until a
    // real contact is available. A repaired car always clears the old slot.
    const damage = v.wrecked ? 1 : 1-k;
    const zones = v.damageZone;
    const bent = damage>0 && K.kind !== 'heli' && K.kind !== 'cart';
    const dents = mesh.geometry.attributes.aDentZone;
    if (!bent) dents.setXYZW(i,0,0,0,0);
    else if (!zones) dents.setXYZW(i,damage*.65,0,0,0);
    else dents.setXYZW(i,zones.front||0,zones.rear||0,zones.left||0,zones.right||0);
    const broken = bent ? brokenLampMask(v, max) : 0;
    this.#doorsAndGlass(mesh.geometry.attributes, i, v, bent);
    if (K.hitch !== null && K.hitch !== undefined) mesh.geometry.attributes.aDoorOpen.setW(i, .5 + hitch / 2.2);
    if (!v.wrecked && !v.burnt && (v.lights || braking || reversing)) {
      this.#queueGlow(K, mesh, root, v.lights, braking, reversing, back, broken);
    }
    const wheelAngle = spin ? spin.wheel : 0;
    const nearby = closeRim && K.wheels.length && K.kind !== 'cart' ? this.#wheelBatch(K.wheelStyle) : null;
    const detailed = nearby && nearby.count + K.wheels.length <= nearby.instanceMatrix.count;
    const wheels = detailed ? nearby : this.wheels;
    // Suspension transfers weight through the shell. Contact patches follow
    // the terrain even as the nose dives under braking or rebounds on impact.
    let axles = root;
    let grade = Number.isFinite(v.wheelPitch) ? v.wheelPitch : pitch;
    let bank = Number.isFinite(v.wheelRoll) ? v.wheelRoll : roll;
    const flat = v.deflation;
    const flats = axle && Array.isArray(flat) && flat.length === 4 && (flat[0] > 0 || flat[1] > 0 || flat[2] > 0 || flat[3] > 0);
    if (flats) {
      // Take back the tilt vehicle.js gives the body for its flats: the wheels stay on the road.
      grade += Math.atan2(PUNCTURE.drop * (flat[0] + flat[1] - flat[2] - flat[3]) / 2, axle.base || 1);
      bank += Math.atan2(PUNCTURE.drop * (flat[0] + flat[2] - flat[1] - flat[3]) / 2, axle.track || 1);
    }
    if ((drawTracks || K.wheels.length) && (grade !== pitch || bank !== roll || drop)) {
      this._e.set(grade, -heading, -bank, 'YXZ');
      this._q.setFromEuler(this._e);
      axles = this._wheelRoot.compose(this._p.set(x, y + lift, z), this._q, this._one);
    }
    if (drawTracks) this.tracks.add(axles,spin ?? {},v);
    const toe = axle && steer ? ackermann(steer, axle.base, axle.track) : null;
    const rearAngle = spin ? spin.rear ?? wheelAngle : 0;
    const scrape = Number.isFinite(v.rimScrape) ? v.rimScrape : 0;
    for (let n = 0; n < K.wheels.length; n++) {
      const w = K.wheels[n];
      if (!detailed && this.nWheels >= this.wheels.instanceMatrix.count) break;
      const j = detailed ? nearby.count++ : this.nWheels++;
      const left = detailed && w.x < 0;
      const roll = w.front ? wheelAngle : rearAngle;
      const angle = w.front ? (toe ? (w.x < 0 ? toe.left : toe.right) : steer) : 0;
      const trailer = hitch && w.z > K.hitch + TRAILER_AXLES;
      // A flat (vehicle.js WHEELS order: front left, front right, then the rear pair) sits its rim near the road,
      // the collapsed tyre bulging out and pressed flat where it meets the ground.
      const d = flats ? THREE.MathUtils.clamp(flat[n < 2 ? n : 2 + (n % 2)] || 0, 0, 1) : 0;
      // Not through #setMatrix: a dozen numbers per wheel, each boxed for the call, was a third of what a car allocated.
      this._e.set(left ? roll : -roll, -angle + (left ? Math.PI : 0), 0, 'YXZ');
      this._q.setFromEuler(this._e);
      this._t.compose(this._p.set(w.x, w.y - PUNCTURE.drop * d, w.z), this._q, this._s.set(w.w * (1 + 0.08 * d), w.r, w.r));
      wheels.setMatrixAt(j, this._m.multiplyMatrices(trailer ? back : axles, this._t));
      wheels.setColorAt(j, v.wrecked ? c.setRGB(0.35, 0.35, 0.35) : c.setRGB(1, 1, 1));
      if (d >= PUNCTURE.rim && scrape > 0.5 && this.sparkEmitCount < SPARK_EMIT_MAX) {
        this._p.set(w.x, 0.03, w.z).applyMatrix4(trailer ? back : axles);
        const e = this.sparkEmitCount++ * 6, fx = Math.sin(heading), fz = -Math.cos(heading);
        this.sparkEmit[e] = this._p.x; this.sparkEmit[e + 1] = this._p.y; this.sparkEmit[e + 2] = this._p.z;
        this.sparkEmit[e + 3] = -fx * speed * 0.35; this.sparkEmit[e + 4] = -fz * speed * 0.35;
        this.sparkEmit[e + 5] = Math.min(90, 14 + 5 * scrape);
      }
    }

    const t = this.time;
    for (const g of K.glows) {
      const j = this.nGlow++;
      g.at ??= new THREE.Matrix4().makeScale(g.w, g.h, g.d).setPosition(g.x, g.y, g.z);
      this.glow.setMatrixAt(j, this._m.multiplyMatrices(root, g.at));
      this.glowType[j] = g.type;
      this.glowWreck[j] = v.wrecked ? 1 : 0;
      if (g.type === 1) this.glowOn[j] = braking ? 1 : v.lights ? 2 : 0;
      else if (g.type === 0) this.glowOn[j] = Number(!!v.lights);
      else this.glowOn[j] = Number(g.type <= 3 ? !!v.siren : v.rotor > 0.1);
      this.glowPhase[j] = rank * 0.37 + (g.type === 4 ? g.y * 0.2 : 0);
    }
    this.#queueSignals(v, K, root, back, broken);

    if (K.rotors) {
      const rotor = THREE.MathUtils.clamp(Number.isFinite(v.rotor) ? v.rotor : 0, 0, 1);
      let a;
      if (spin) a = spin.rotor = (spin.rotor + rotor * 24 * this.dt) % (Math.PI * 2);
      else a = (t * 24 * rotor) % (Math.PI * 2);
      const [mx, my, mz, md] = K.rotors.main;
      const [tx, ty, tz, td] = K.rotors.tail;
      if (this.nRotors + 2 <= this.rotors.instanceMatrix.count) {
        // Main rotor: a two-blade bar spinning about the mast with a slight droop at rest.
        this.#setMatrix(this.rotors, this.nRotors++, root, mx, my - 0.04 * (1 - rotor), mz, 0, a, 0, md, 0.045, 0.26);
        // Tail rotor: spins in the y-z plane on the left of the fin.
        this._e.set(a * 2.7, 0, Math.PI / 2, 'XYZ');
        this._q.setFromEuler(this._e);
        this._t.compose(this._p.set(tx, ty, tz), this._q, this._s.set(td, 0.03, 0.12));
        this.rotors.setMatrixAt(this.nRotors++, this._m.multiplyMatrices(root, this._t));
      }
    }

  }

  /**
   * What a vehicle is drawn as: its trim, family, model and exotic body. Kept with its spin state, because these
   * depend only on what the car is and were worked out again (hashes, patterns) for every car in every frame.
   */
  #look(v) {
    const long = v.length > 11, variant = v.variant ?? null, trimId = v.trimId ?? null;
    const known = v.id === undefined || v.id === null ? null : this.spins.get(v.id)?.look;
    if (known && known.kind === v.kind && known.trimId === trimId && known.variant === variant && known.long === long) return known;
    const trim = vehicleTrim(v.kind, v.trimId ?? v.id);
    const family = this.kinds[trim?.model ?? v.kind] ?? this.kinds.car;
    const K = this.#model(family, v, trim), seed = carSeed(v.trimId ?? v.id);
    // Older models are older cars; the newest are up to ten years old. Trims and the player's own are well kept.
    const years = seed * 7.13 % 1, age = trim || !/^(park|traffic):/.test(v.id ?? '') ? .12 : OLD_MODELS.has(K.variant) ? .55 + .45 * years : .6 * years * years;
    return { kind: v.kind, trimId, variant, long, trim, family, K, seed, age,
      exotic: /^exotic:(\w+)$/.exec(v.id ?? v.trimId ?? '')?.[1] };
  }

  /** The model a vehicle is drawn as: the kind itself, or one of its lofted variants (car-body.js). */
  #model(K, v, trim) {
    if (!K.variants) return K;
    const name = carVariant(K.kind, v.trimId ?? v.id, K.kind === 'truck' && v.length > 11 ? 'semi' : v.variant, !!trim);
    let V = K.variants.get(name);
    if (!V) {
      const { des, s } = designFor(K.kind, this.dims, name);
      V = {
        kind: K.kind, variant: name, cap: K.cap, pastel: K.pastel, police: K.police, mesh: null,
        wheelStyle: des.wheelStyle, wheels: vehicleWheelMounts(K.kind, this.dims, name),
        glows: glowsOf(des, s), smoke: des.smoke.map((u, n) => u * s[n]),
        hitch: des.hitch, trailerArm: des.trailerArm,
      };
      K.variants.set(name, V);
    }
    return V;
  }

  /**
   * Door swing and glass for the paint shader. `doorOpen` is 0..1 for the driver's door, or per door as
   * [frontLeft, frontRight, rearLeft, rearRight] or an object with those keys. Glass comes from `glassBroken`
   * (combat-driveby.js: {left, right, front}, also {rear, frontLeft, ...}, a CAR_PANE bit mask or an array by pane)
   * and the theft smash's `glass` ({left, right} 0..1 as the pane breaks in). `lastHit` aims dents and cracks.
   */
  #doorsAndGlass(attrs, i, v, bent) {
    const d = v.doorOpen;
    attrs.aDoorOpen.setXYZW(i, doorAmount(d, 0, 'frontLeft'), doorAmount(d, 1, 'frontRight'), doorAmount(d, 2, 'rearLeft'), doorAmount(d, 3, 'rearRight'));
    const g = v.glassBroken, t = v.glass;
    // Door windows pass through cracked (1) and crazed (2) to gone (3); the rest are whole or broken.
    const doors = paneLevel(g, CAR_PANE.FRONT_LEFT, t?.left, 'left', 'frontLeft', 'driver') | paneLevel(g, CAR_PANE.FRONT_RIGHT, t?.right, 'right', 'frontRight') << 2
      | paneLevel(g, CAR_PANE.REAR_LEFT, 0, 'rearLeft') << 4 | paneLevel(g, CAR_PANE.REAR_RIGHT, 0, 'rearRight') << 6;
    const others = paneBroken(g, CAR_PANE.WINDSCREEN, 'front', 'windscreen') | paneBroken(g, CAR_PANE.REAR, 'rear', 'back') << 1
      | paneBroken(g, CAR_PANE.QUARTER_LEFT, 'quarterLeft') << 2 | paneBroken(g, CAR_PANE.QUARTER_RIGHT, 'quarterRight') << 3;
    // The latest blow in the model frame (x right, z back), as a coordinate along the struck side.
    const hit = bent ? v.lastHit : null;
    const side = hit ? HIT_SIDES[hit.side] ?? 0 : 0;
    const along = !side ? 0 : side <= 2 ? hit.x : -hit.z;
    // Non-door panes occupy four bits. The spare nibble holds individual lamp
    // failures, so a corner strike costs no extra attribute or draw call.
    const lamps = (hit?.lamps ?? 0) & 15;
    attrs.aCarHit.setXYZW(i, THREE.MathUtils.clamp(.5 + (Number.isFinite(along) ? along : 0) / 10, 0, 1), side / 5, doors / 255, (others | (lamps << 4)) / 255);
  }

  /** Lamp centres for a model, fitted once to its drawn body. */
  #signalMounts(K) {
    if (K.signal !== undefined) return K.signal;
    const head = K.variant ? this.#lampSpots(K, K.mesh ??= this.#chassis(K, K.cap, this.kinds[K.kind].mesh.material, false)).head
      : vehicleHeadlightMounts(K.kind, this.dims);
    const tail = K.glows.filter(g => g.type === GLOW_TYPES.tail);
    const tailY = tail.length ? tail.reduce((a, g) => a + g.y, 0) / tail.length : K.variant ? K.farLamps?.tail[0]?.[1] ?? null : null;
    return (K.signal = K.kind === 'heli' ? null
      : signalMounts(K.mesh.geometry.attributes.position.array, { head: head?.length === 2 ? head : null, tailY }));
  }

  /** Lit-lamp centres per side for the halo batch, fitted once to each body (far and close differ slightly). */
  #lampSpots(K, mesh) {
    const key = mesh === K.close ? 'closeLamps' : mesh === K.mid ? 'midLamps' : 'farLamps';
    if (K[key] !== undefined) return K[key];
    if (K.kind === 'heli' || K.kind === 'cart') return (K[key] = null);
    const { position, aFinish } = mesh.geometry.attributes;
    const centres = (finish, rear) => {
      const sum = [[0, 0, 0, 0], [0, 0, 0, 0]];
      for (let i = 0; i < aFinish.count; i++) {
        const z = position.getZ(i);
        if (aFinish.getX(i) !== finish || (rear ? z <= 0 : z >= 0)) continue;
        const row = sum[position.getX(i) < 0 ? 0 : 1];
        row[0] += position.getX(i); row[1] += position.getY(i); row[2] += z; row[3]++;
      }
      return sum.filter(row => row[3]).map(([x, y, z, n]) => [x / n, y / n, z / n]);
    };
    const stop = centres(7, true);
    return (K[key] = {
      head: (!K.variant && vehicleHeadlightMounts(K.kind, this.dims)) || centres(4, false),
      tail: centres(5, true),
      reverse: centres(6, true),
      stop: stop.length ? [stop.reduce((a, p) => a.map((v, i) => v + p[i] / stop.length), [0, 0, 0])] : [],
    });
  }

  #queueGlow(K, mesh, root, lights, braking, reversing, back, broken) {
    const spots = this.#lampSpots(K, mesh);
    if (!spots) return;
    const glow = this.lampGlow;
    if (lights) for (const p of spots.head) {
      if (!(broken & (p[0] < 0 ? 1 : 2))) glow.add(root, p[0], p[1], p[2] - .03, true, 'head');
    }
    if (braking || lights) for (const p of spots.tail) {
      if (!(broken & (p[0] < 0 ? 4 : 8))) glow.add(back, p[0], p[1], p[2] + .03, false, braking ? 'brake' : 'tail');
    }
    if (braking && (broken & 12) !== 12) for (const p of spots.stop) glow.add(back, p[0], p[1], p[2] + .03, false, 'brake', .55);
    if (reversing) for (const p of spots.reverse) {
      if (!(broken & (p[0] < 0 ? 4 : 8))) glow.add(back, p[0], p[1], p[2] + .03, false, 'reverse');
    }
  }

  /** The trailer's frame: the body frame turned by the hitch angle about the kingpin at z = `pin`. */
  #trailerRoot(root, pin, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    // Rotation about +y through (0, 0, pin): x' = c x + s (z - pin), z' = pin - s x + c (z - pin).
    this._hitchTurn.set(c, 0, s, -s * pin, 0, 1, 0, 0, -s, 0, c, pin - c * pin, 0, 0, 0, 1);
    return this._trailerRoot.multiplyMatrices(root, this._hitchTurn);
  }

  /** Indicators requested with `signal` (-1 left, 1 right, 2 hazards); flashed in `end`. */
  #queueSignals(v, K, root, back, broken) {
    const signal = normalSignal(v.signal);
    if (!signal) return;
    const at = this.#signalMounts(K);
    if (!at) return;
    const [w, h, d] = at.size;
    for (const side of signal === 2 ? [0, 1] : [signal < 0 ? 0 : 1]) {
      for (const p of [at.front[side], at.rear[side]]) {
        if (broken & (1 << (side + (p === at.rear[side] ? 2 : 0)))) continue;
        if (this.nSignals >= SIGNAL_LAMPS) return;
        const j = this.nSignals++;
        const frame = p === at.rear[side] ? back : root;
        this.#setMatrix(this.signals, j, frame, p[0], p[1], p[2], 0, 0, 0, w, h, d);
        this.signalGlow.add(frame, p[0], p[1], p[2] + Math.sign(p[2]) * .03, p[2] < 0, 'signal');
        this.signals.setColorAt(j, this._c.setRGB(SIGNAL_AMBER[0], SIGNAL_AMBER[1], SIGNAL_AMBER[2]));
      }
    }
  }

  /** Strike rim sparks at this frame's scraping wheels, then fly, drop and cool every live spark. */
  #stepSparks(dt) {
    const S = this.sparkState;
    if (!this.sparkEmitCount && !this.sparkAlive) return;
    for (let e = 0; e < this.sparkEmitCount; e++) {
      const o = e * 6;
      let n = this.sparkEmit[o + 5] * dt;
      while (n > 0) {
        if (n < 1 && this.#rand() > n) break;
        n -= 1;
        const q = this.nextSpark * 8;
        this.nextSpark = (this.nextSpark + 1) % SPARK_MAX;
        const spread = (this.#rand() - 0.5) * 2.4;
        S[q] = this.sparkEmit[o]; S[q + 1] = this.sparkEmit[o + 1]; S[q + 2] = this.sparkEmit[o + 2];
        S[q + 3] = this.sparkEmit[o + 3] * (0.6 + 0.8 * this.#rand()) + spread * this.sparkEmit[o + 4] * 0.2 + (this.#rand() - 0.5);
        S[q + 4] = 0.6 + 2.2 * this.#rand();
        S[q + 5] = this.sparkEmit[o + 4] * (0.6 + 0.8 * this.#rand()) - spread * this.sparkEmit[o + 3] * 0.2 + (this.#rand() - 0.5);
        S[q + 6] = 0;
        S[q + 7] = 0.18 + 0.3 * this.#rand();
      }
    }
    let alive = 0;
    for (let p = 0; p < SPARK_MAX; p++) {
      const q = p * 8;
      if (S[q + 7] > 0 && (S[q + 6] += dt) >= S[q + 7]) S[q + 7] = 0;
      if (S[q + 7] > 0) {
        S[q + 4] -= 9.8 * dt;
        S[q] += S[q + 3] * dt; S[q + 1] += S[q + 4] * dt; S[q + 2] += S[q + 5] * dt;
        const f = S[q + 6] / S[q + 7];
        this.sparkPos[p * 3] = S[q]; this.sparkPos[p * 3 + 1] = S[q + 1]; this.sparkPos[p * 3 + 2] = S[q + 2];
        this.sparkSize[p] = 0.05 + 0.03 * (1 - f);
        this.sparkColor[p * 4] = 1; this.sparkColor[p * 4 + 1] = 0.85 - 0.5 * f; this.sparkColor[p * 4 + 2] = 0.5 * (1 - f) * (1 - f);
        this.sparkColor[p * 4 + 3] = 2.2 * (1 - f);
        alive++;
      } else {
        this.sparkSize[p] = 0;
        this.sparkColor[p * 4 + 3] = 0;
      }
    }
    this.sparkAlive = alive;
    this.sparks.visible = alive > 0;
    const kg = this.sparks.geometry.attributes;
    kg.position.needsUpdate = true;
    kg.aSize.needsUpdate = true;
    kg.aColor.needsUpdate = true;
  }

  #queueSmoke(v, K, k, root) {
    if ((k < 0.35 || v.wrecked) && this.emitCount < EMIT_MAX) {
      this._p.set(K.smoke[0], K.smoke[1], K.smoke[2]).applyMatrix4(root);
      const e = this.emitCount++ * 5;
      this.emit[e] = this._p.x; this.emit[e + 1] = this._p.y; this.emit[e + 2] = this._p.z;
      this.emit[e + 3] = v.wrecked ? 9 : 2 + 9 * (0.35 - k) / 0.35;
      this.emit[e + 4] = v.wrecked ? 0.08 : 0.5 - k;
    }
  }

  #queueTurbo(K, root, heading, speed) {
    const exhaust = K.exhaust ??= (() => {
      let tailZ = 1.95;
      if (K.hitch == null && K.glows?.length) {
        let best = -Infinity;
        for (const g of K.glows) if (g.type === 1 && g.z > best) best = g.z;
        if (best > -Infinity) tailZ = best + 0.04;
      } else if (K.wheels?.length) {
        let best = -Infinity;
        for (const w of K.wheels) if ((K.hitch == null || w.z <= K.hitch) && w.z + w.r > best) best = w.z + w.r;
        if (best > -Infinity) tailZ = best + 0.15;
      }
      return [-0.36, 0.28, tailZ];
    })();
    this._p.set(exhaust[0], exhaust[1], exhaust[2]).applyMatrix4(root);
    if (this.sparkEmitCount < SPARK_EMIT_MAX) {
      const e = this.sparkEmitCount++ * 6;
      const blast = Math.max(9, Math.abs(speed) * 0.45 + 7);
      const fx = Math.sin(heading), fz = -Math.cos(heading);
      this.sparkEmit[e] = this._p.x; this.sparkEmit[e + 1] = this._p.y; this.sparkEmit[e + 2] = this._p.z;
      this.sparkEmit[e + 3] = -fx * blast; this.sparkEmit[e + 4] = -fz * blast;
      this.sparkEmit[e + 5] = 44;
    }
    if (this.emitCount < EMIT_MAX) {
      const e = this.emitCount++ * 5;
      this.emit[e] = this._p.x; this.emit[e + 1] = this._p.y; this.emit[e + 2] = this._p.z;
      this.emit[e + 3] = 4.5;
      this.emit[e + 4] = 0.38;
    }
  }

  #rand() {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  /**
   * Finish the frame: lamp flashing, smoke, instance counts.
   * @param {number} time seconds, monotonic (drives flashing, smoke and spin rates)
   */
  end(time = 0) {
    this.exotics?.end(time);
    this.dt = this.lastTime === null ? 0 : THREE.MathUtils.clamp(time - this.lastTime, 0, 0.1);
    this.lastTime = time;
    this.time = time;
    const colours = this.glow.instanceColor.array;
    for (let j = 0; j < this.nGlow; j++) {
      const type = this.glowType[j];
      let on = this.glowOn[j] === 1;
      if (on && (type === 2 || type === 3)) {
        // Red and blue alternate in double flashes.
        const ph = (time * 2.2 + this.glowPhase[j] + (type === 3 ? 0.5 : 0)) % 1;
        on = ph < 0.12 || (ph > 0.2 && ph < 0.32);
      } else if (on && type === 4) {
        on = (time + this.glowPhase[j]) % 1.1 < 0.12;
      }
      const src = type === 1 && this.glowOn[j] === 2 ? GLOW_RUNNING : on ? GLOW_ON[type] : GLOW_OFF[type];
      const dim = this.glowWreck[j] ? 0.25 : 1;
      colours[j * 3] = src[0] * dim; colours[j * 3 + 1] = src[1] * dim; colours[j * 3 + 2] = src[2] * dim;
    }

    // Spawn smoke from this frame's emitters, then age every puff.
    const P = this.particles;
    const dt = this.dt;
    for (let e = 0; e < this.emitCount; e++) {
      const o = e * 5;
      let n = this.emit[o + 3] * dt;
      while (n > 0) {
        if (n < 1 && this.#rand() > n) break;
        n -= 1;
        const q = this.nextParticle * 9;
        this.nextParticle = (this.nextParticle + 1) % SMOKE_MAX;
        P[q] = this.emit[o] + (this.#rand() - 0.5) * 0.3;
        P[q + 1] = this.emit[o + 1];
        P[q + 2] = this.emit[o + 2] + (this.#rand() - 0.5) * 0.3;
        P[q + 3] = (this.#rand() - 0.5) * 0.5;
        P[q + 4] = 1.1 + this.#rand() * 0.7;
        P[q + 5] = (this.#rand() - 0.5) * 0.5;
        P[q + 6] = 0;
        P[q + 7] = 1.8 + this.#rand() * 1.2;
        P[q + 8] = this.emit[o + 4];
      }
    }
    let alive = 0;
    for (let p = 0; p < SMOKE_MAX; p++) {
      const q = p * 9;
      if (P[q + 7] > 0) {
        P[q + 6] += dt;
        if (P[q + 6] >= P[q + 7]) P[q + 7] = 0;
      }
      if (P[q + 7] > 0) {
        P[q] += P[q + 3] * dt; P[q + 1] += P[q + 4] * dt; P[q + 2] += P[q + 5] * dt;
        P[q + 3] *= 0.98; P[q + 5] *= 0.98;
        const f = P[q + 6] / P[q + 7];
        this.smokePos[p * 3] = P[q]; this.smokePos[p * 3 + 1] = P[q + 1]; this.smokePos[p * 3 + 2] = P[q + 2];
        this.smokeSize[p] = 0.7 + 2.6 * f;
        const g = THREE.MathUtils.clamp(P[q + 8], 0.05, 0.6) + 0.2 * f;
        this.smokeColor[p * 4] = g; this.smokeColor[p * 4 + 1] = g; this.smokeColor[p * 4 + 2] = g;
        this.smokeColor[p * 4 + 3] = 0.55 * Math.min(1, f * 6) * (1 - f);
        alive++;
      } else {
        this.smokeSize[p] = 0;
        this.smokeColor[p * 4 + 3] = 0;
      }
    }
    this.smoke.visible = alive > 0;
    this.smokeAlive = alive;
    const sg = this.smoke.geometry.attributes;
    sg.position.needsUpdate = true;
    sg.aSize.needsUpdate = true;
    sg.aColor.needsUpdate = true;
    this.#stepSparks(dt);

    for (const mesh of this.chassisBatches) {
      uploadPrefix(mesh.geometry.attributes.aVehicleState, mesh.count);
      uploadPrefix(mesh.geometry.attributes.aDriver, mesh.count);
      uploadPrefix(mesh.geometry.attributes.aDentZone, mesh.count);
      uploadPrefix(mesh.geometry.attributes.aDoorOpen, mesh.count);
      uploadPrefix(mesh.geometry.attributes.aCarHit, mesh.count);
      mesh.visible = mesh.count > 0;
      uploadPrefix(mesh.instanceMatrix, mesh.count);
      uploadPrefix(mesh.instanceColor, mesh.count);
    }
    this.wheels.count = this.nWheels;
    this.glow.count = this.nGlow;
    // Every indicator flashes on one clock; the dark half of the cycle draws nothing.
    this.signals.count = signalLit(time) ? this.nSignals : 0;
    this.lampGlow.end();
    this.signalGlow.end(signalLit(time));
    this.rotors.count = this.nRotors;
    for (const mesh of this.extras) {
      mesh.visible = mesh.count > 0;
      uploadPrefix(mesh.instanceMatrix, mesh.count);
      if (mesh.instanceColor) uploadPrefix(mesh.instanceColor, mesh.count);
    }
    if (this.warmDue >= 0 && this.frame >= this.warmDue) {
      this.warmDue = -1;
      this.#warmUp();
    }
    // Forget spin state of vehicles not drawn for a while.
    if (this.frame % 300 === 0) for (const [id, s] of this.spins) if (this.frame - s.seen > 300) this.spins.delete(id);
  }

  /** Free GPU resources. */
  dispose() {
    this.disposed = true;
    this.warmQueue.length = 0;
    if (!this.detailWheels.size) this.alloy.dispose();
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
      if (o.dispose && o !== this.group && o.isInstancedMesh) o.dispose();
    });
  }
}
