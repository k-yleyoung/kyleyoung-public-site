// Instanced vehicle meshes and shared wheel, lamp, rotor and smoke batches.
import * as THREE from 'three';
import { RotorBlur, heliBody, heliRotor } from './aircraft-heli.js';
import { markFinishes, packCabin, vehiclePaint, VEHICLE_LAMP, VEHICLE_TRIM, VEHICLE_ROOF, VEHICLE_DRIVER, VEHICLE_BURNT, VEHICLE_FIRE } from './vehicle-paint.js';
import { hasSunroof, ROOF_PANE, MIRROR_GLASS, LIVERY_WHITE } from './fleet-detail.js';
import { WHEEL_PART, WHEEL_STYLES, rimShade, wheelGeometryOf, wheelPaint } from './car-wheel.js';
import { vehicleTrim, PUNCTURE } from './vehicle.js';
import { brokenLampMask } from './vehicle-impact.js';
import { LooseWheel } from './loose-wheels.js';
import { modelSize } from './vehicle-variants.js';
import { Exotics } from './exotics.js';
import { buildPioneer, CrawlerTracks } from './vehicle-crawler.js';
import { shadeOutdoorInstances } from './canopy-shadows.js';
import { ChassisLean, ackermann } from './drive-dynamics.js';
import { normalSignal, signalLit, signalMounts } from './car-signals.js';
import { LampGlow } from './car-lamp-glow.js';
import { buildCarBody, carBodySteps, carVariant, hasCarBody, BODY_VARIANTS, CAR_EXTRAS, CAR_PANE } from './car-body.js';
import { markDoorGlass } from './car-theft-glass.js';
import { seatDriver } from './car-driver.js';
import { uploadPrefix } from './upload-prefix.js';
import { forgetGroup, releaseGroup } from './gpu-release.js';
import { weldVertices } from './weld-vertices.js';
import { isPedalled } from './bike-designs.js';
import { BIKE_DESIGNS, BIKE_DIMS, bikeLamps, bikeStance, bikeWheelMatrix, packStance, roadLean, roadLift } from './bike-view.js';
import { BIKE_WHEELS, bikeWheelGeometry, farBikeWheel } from './bike-wheels.js';

/** Models last built about twenty years ago (car-models.js): their paint has aged. */
const OLD_MODELS = new Set(['sedan2000']);
/** A car's own number from its id, between 0 and 1: its dirt, paint type, seat trim and plate. */
function carSeed(id) {
  if (id === undefined || id === null) return .37;
  let h = 2166136261;
  for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (1 + (h >>> 0) % 254) / 256;
}

const ROAD_GRIP = { grip: .8 };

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
  ...BIKE_DIMS,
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

/** The kinds car-body.js does not draw. */
const DESIGNS = {
  crawler: {
    ref: [4.9,1.95,1.825], hood: [-.16,1.28,-1.53], headlamp: [.62,.824,-2.44],
    build: (m,close) => buildPioneer(m,close,{paint:PAINT,glass:GLASS,head:HEAD_LENS,tail:TAIL_LENS,reverse:REVERSE_LENS,stop:STOP_LENS}),
    wheels: [], glows: [], smoke: [0,1.08,-1.78],
    seats: [[-.42,.78,-.05],[.42,.78,-.05],[-.42,.8,.95],[.42,.8,.95],[0,.8,.95]],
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
      heliBody(m, { PAINT, GLASS, DARK, TRIM }); // aircraft-heli.js
    },
    wheels: [],
    glows: [[0, 2.55, 4.45, 0.08, 0.06, 0.08, 'beacon'], [0, 0.58, -2.3, 0.1, 0.06, 0.1, 'beacon'], [0, 0.72, -4.39, 0.12, 0.09, 0.04, 'head']],
    seats: [[-0.35, 0.98, -2.85], [0.35, 0.98, -2.85], [-0.35, 1.02, -2.05], [0.35, 1.02, -2.05]],
    smoke: [0, 2.0, -1.4],
    rotors: { main: [0, 2.83, -2.4, 9.4], tail: [0.19, 2.0, 4.25, 1.3] },
  },
  ...BIKE_DESIGNS,
};

const GLOW_TYPES = { head: 0, tail: 1, red: 2, blue: 3, beacon: 4 };
/** Struck side of `lastHit` (vehicle-impact.js) as the shader's code. */
const HIT_SIDES = { front: 1, rear: 2, left: 3, right: 4 };
const glowsOf = (des, s) => des.glows.map(([x, y, z, w, h, d, type]) =>
  ({ x: x * s[0], y: y * s[1], z: z * s[2], w: w * s[0], h: h * s[1], d: d * s[2], type: GLOW_TYPES[type] }));

/**
 * Every chassis carries `aDoor` ([door, hinge x, hinge z, pane + 1]). Near and mid road bodies author it; the others get
 * their front door windows from the theft module's pane search (car-theft-glass.js) so the same glass state breaks them.
 */
function tagDoorGlass(geometry) {
  if (geometry.getAttribute('aDoor')) return;
  markDoorGlass(geometry);
  const count = geometry.getAttribute('position').count;
  const doors = new THREE.Float32BufferAttribute(new Float32Array(count * 4), 4);
  geometry.setAttribute('aDoor', doors);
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
  if (!seats.length || des.ridden) return;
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
  des = {
    variant: name, ref: [meta.L, meta.W, meta.H], hood: meta.hood, headlamp: [sx / n, sy / n, sz],
    wheels: meta.wheels, seats: meta.seats, smoke: meta.smoke, glows: meta.glows ?? [], pastel: 0,
    wheelStyle: meta.wheelStyle, hitch: meta.hitch,
  };
  // A semi's trailer arm: kingpin to the middle of the trailer's axles.
  const trailer = meta.hitch === null ? [] : meta.wheels.filter(([, z]) => z > meta.hitch + TRAILER_AXLES);
  if (trailer.length) des.trailerArm = trailer.reduce((a, [, z]) => a + z, 0) / trailer.length - meta.hitch;
  carDesigns.set(key, des);
  return des;
}

/** Whether a kind is drawn as itself. Kinds arrive over the network too: names every object inherits do not count. */
const hasDesign = (kind) => hasCarBody(kind) || Object.hasOwn(DESIGNS, kind);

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
  if (!Object.hasOwn(DESIGNS, kind)) return designFor('car', dims, variant);
  const des = DESIGNS[kind];
  const s = [d.width / des.ref[1], d.height / des.ref[2], d.length / des.ref[0]];
  return { des, s, d };
}

const seatCache = new Map();
/** Hip joint height above the cushion for a seated person (people.js 'sit'). */
const SIT_HIP = 0.1;

/** Eye point on the painted hood, in the same model space as the drawn vehicle. */
export function vehicleHoodMount(kind, dims = DEFAULT_DIMS) {
  if (!hasDesign(kind)) return null;
  const { des, s } = designFor(kind, dims);
  return des.hood?.map((metres, axis) => metres * s[axis]) ?? null;
}

/** Road headlamp locations in model space, in left-to-right order. */
export function vehicleHeadlightMounts(kind, dims = DEFAULT_DIMS) {
  if (kind === 'heli' || !hasDesign(kind)) return null;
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
  const steps = geometrySteps(kind, dims, close, variant);
  for (;;) { const { done, value } = steps.next(); if (done) return value; }
}

/** vehicleGeometry a step at a time (#warmUp). */
function* geometrySteps(kind, dims, close, variant) {
  const { des, s } = designFor(kind, dims, variant);
  const m = new Mesher();
  const lod = close === true ? 'near' : close || 'far';
  if (des.variant) yield* carBodySteps(m, des.variant, lod);
  else des.build(m, close);
  yield;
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

/** The wheel every style shares beyond the detail radius: a tyre and a face whose spokes are just light and dark wedges. */
function farWheel() {
  const m = new Mesher(), n = 12, turn = Math.PI * 2 / n;
  const at = (x, r, i) => [x, r * Math.cos(i * turn), r * Math.sin(i * turn)];
  for (let i = 0; i < n; i++) {
    const j = i + 1, lie = (k) => [0, Math.cos(k * turn), Math.sin(k * turn)];
    m.tri(at(-.46, 1, i), at(.44, 1, i), at(.44, 1, j), TYRE, lie(i + .5), lie(i), lie(i), lie(j));
    m.tri(at(-.46, 1, i), at(.44, 1, j), at(-.46, 1, j), TYRE, lie(i + .5), lie(i), lie(j), lie(j));
    m.quad(at(.44, 1, i), at(.5, .68, i), at(.5, .68, j), at(.44, 1, j), TYRE, [1, 0, 0]);
    m.tri([.45, 0, 0], at(.49, .69, i), at(.49, .69, j), i % 2 ? [.4, .42, .44] : [.09, .095, .1], [1, 0, 0]);
    if (i > 1) m.tri(at(-.46, 1, 0), at(-.46, 1, i - 1), at(-.46, 1, i), TYRE, [-1, 0, 0]);
  }
  const g = m.build(), part = new Uint8Array(g.attributes.position.count);
  for (let i = 0; i < part.length; i++) part[i] = g.attributes.color.getX(i) > TYRE[0] ? WHEEL_PART.METAL : WHEEL_PART.TYRE;
  g.setAttribute('aWheel', new THREE.Uint8BufferAttribute(part, 1));
  return g;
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
function addCrumpleMask(geometry, spec, share = 1) {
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
    weights.setXYZW(i,flank*share,fold,end*share,finish.getX(i)/127);
  }
  geometry.setAttribute('aBuckle',weights);
}

function wheelStyle(kind) {
  if (hasCarBody(kind)) return carDesign(kind, BODY_VARIANTS[kind][0][0]).wheelStyle;
  if (kind === 'truck' || kind === 'police') return 'steel';
  if (kind === 'suv' || kind === 'pickup') return 'trail';
  if (kind === 'car') return 'touring';
  return 'sport';
}

/**
 * A close wheel for a style or a vehicle kind (car-wheel.js). Its outboard face is +X: a half turn and reversed spin on
 * the driver's side let both sides share one geometry.
 */
export function closeWheel(kind) {
  if (BIKE_WHEELS[kind]) return bikeWheelGeometry(kind);
  return wheelGeometryOf(Mesher, WHEEL_STYLES[kind] ? kind : wheelStyle(kind));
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
// Metres beyond a detail radius at which its batch is built ahead, the time a slice of building may take (ms) and the
// steps taken in each frame where the browser has no idle callback.
const WARM_AHEAD = 30;
const WARM_SLICE = 4;
const WARM_STEPS = 4;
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
    this.patient = !indoor && !!globalThis.document; // the game would rather show a plainer body than wait for one
    this.bodyRadius = 33;
    this.midRadius = 60;
    this.wheelRadius = 20;
    this.groundAt = this.wallAt = null; // for wheels that have come off (roam.js)
    this.chassisBatches = [];
    this.detailWheels = new Map();
    this.group = new THREE.Group();
    this.group.name = 'vehicles';
    this.exotics = indoor || !globalThis.document ? null : new Exotics(this.group); // no models without a page (tests)
    this.kinds = Object.create(null); // looked up by names from the network
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    const finish = vehiclePaint(indoor, weather);
    this.alloy = wheelPaint(weather, indoor);
    shadeOutdoorInstances(this.alloy, shadows, weather);
    shadeOutdoorInstances(material, shadows, weather);
    shadeOutdoorInstances(finish, shadows, weather);
    let wheelCap = 0;
    let glowCap = 0;
    for (const kind of VEHICLE_KINDS) {
      const { des, s } = designFor(kind, dims);
      const cap = kind === 'heli' ? Math.min(max, 4) : max;
      // Indoors every car is drawn as its close body: a road model's distant one is only made if something asks for it.
      // A bike's too: most of the town has none.
      const mesh = indoor && des.variant || des.ridden ? null : this.#chassis({ kind, variant: des.variant ?? null }, cap, finish, false);
      this.kinds[kind] = {
        mesh, material: finish, kind, cap, pastel: des.pastel ?? 0, police: kind === 'police', used: 0,
        variant: des.variant ?? null, variants: des.variant ? new Map() : null, wheelStyle: des.wheelStyle ?? wheelStyle(kind),
        wheels: vehicleWheelMounts(kind, dims),
        glows: glowsOf(des, s),
        smoke: des.smoke.map((v, i) => v * s[i]),
        ridden: !!des.ridden, wheelStyles: des.wheelStyles, exhaust: des.exhaust, staged: !!(des.variant || des.ridden),
        rotors: des.rotors && {
          main: [des.rotors.main[0] * s[0], des.rotors.main[1] * s[1], des.rotors.main[2] * s[2],
            dims?.[kind]?.rotorRadius > 0 ? dims[kind].rotorRadius * 2 : des.rotors.main[3] * s[2]],
          tail: [des.rotors.tail[0] * s[0], des.rotors.tail[1] * s[1], des.rotors.tail[2] * s[2], des.rotors.tail[3] * s[1]],
        },
      };
      if (des.variant) this.kinds[kind].variants.set(des.variant, this.kinds[kind]);
      const models = des.variant ? [...BODY_VARIANTS[kind].map(([name]) => name), ...CAR_EXTRAS[kind] ?? []].map((name) => designFor(kind, dims, name).des) : [des];
      if (!des.ridden) wheelCap += cap * Math.max(...models.map(m => m.wheels.length));
      glowCap += cap * Math.max(...models.map(m => m.glows.length));
    }
    // Far wheels share the close wheels' material, so that is ready before the first car comes close.
    this.wheels = new THREE.InstancedMesh(farWheel(), this.alloy, wheelCap);
    this.#prepare(this.wheels, wheelCap);
    this.wheels.castShadow = true;
    this.wheels.name = 'vehicle-wheels';
    const blade = heliRotor(new Mesher()).build();
    this.rotors = new THREE.InstancedMesh(blade, material, this.kinds.heli.cap * 2);
    this.#prepare(this.rotors, this.kinds.heli.cap * 2);
    this.rotors.name = 'vehicle-rotors';
    this.rotorBlur = indoor || !globalThis.document ? null : new RotorBlur(this.group, this.kinds.heli.cap, this.kinds.heli.rotors);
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
    const steps = this.#chassisSteps(V, cap, finish, close);
    for (;;) { const { done, value } = steps.next(); if (done) return value; }
  }

  *#bodySteps(V, cap, close) {
    const { kind, variant } = V;
    const geometry = yield* geometrySteps(kind, this.dims, close, variant);
    yield;
    packChassisCabin(kind, this.dims, geometry, variant);
    const spec = this.dims[kind] ?? DEFAULT_DIMS[kind];
    tagDoorGlass(geometry);
    yield;
    addCrumpleMask(geometry, spec, BIKE_DESIGNS[kind] ? .35 : 1); // a frame bends less than a fender
    yield;
    weldVertices(geometry);
    const attribute = n => new THREE.InstancedBufferAttribute(new Uint8Array(cap * n), n, true).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aVehicleState', attribute(2));
    geometry.setAttribute('aDriver', attribute(4));
    geometry.setAttribute('aDentZone', attribute(4));
    // Door swing per door (front left, front right, rear left, rear right), and the latest blow with the glass:
    // hit coordinate along the struck side, the side, door-pane levels (2 bits each) and other broken panes.
    geometry.setAttribute('aDoorOpen', attribute(4));
    geometry.setAttribute('aCarHit', attribute(4));
    return geometry;
  }

  *#chassisSteps(V, cap, finish, close) {
    const { kind, variant } = V;
    const geometry = yield* this.#bodySteps(V, cap, close);
    const mesh = new THREE.InstancedMesh(geometry, finish, cap);
    // The lamps are found from the places and finishes; colours, normals and door data are for the GPU alone.
    releaseGroup(mesh, () => {
      const again = this.#bodySteps(V, cap, close);
      for (;;) { const { done, value } = again.next(); if (done) return new THREE.Mesh(value); }
    }, ['position', 'index', 'aFinish']);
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
    this.warmQueue.push([K, family, close, null]);
    if (this.warmQueue.length === 1) this.#scheduleWarm();
  }

  #scheduleWarm() {
    const idle = globalThis.requestIdleCallback;
    if (typeof idle === 'function') idle((deadline) => this.#warmUp(deadline), { timeout: 250 });
    else this.warmDue = this.frame + 1;
  }

  /** Go on with the queued batches, a few milliseconds at a time (WARM_STEPS a frame without an idle callback). */
  #warmUp(deadline = null) {
    if (this.disposed) return;
    const from = performance.now();
    for (let n = 1; this.warmQueue.length; n++) {
      const job = this.warmQueue[0], [K, family, close] = job, key = close === true ? 'close' : 'mid';
      // Built in the meantime because it was needed at once.
      const step = K[key] ? { done: true, value: K[key] } : (job[3] ??= this.#chassisSteps(K, K.variant ? family.cap : K.cap, family.material, close)).next();
      if (step.done) {
        K[key] ??= step.value;
        this.warmQueue.shift();
        const list = this.warmSet.get(K);
        list.splice(list.indexOf(key), 1);
        if (!list.length) this.warmSet.delete(K);
      }
      if (deadline ? performance.now() - from > WARM_SLICE || deadline.timeRemaining() < 2 : n >= WARM_STEPS) break;
    }
    if (this.warmQueue.length) this.#scheduleWarm();
  }

  /** The body to draw a model with now: the wanted one, or in the game the best one ready while that is being built. */
  #body(K, family, close) {
    const key = close ? 'close' : 'mid', material = family.material;
    if (K[key] || !this.patient) return (K[key] ??= this.#chassis(K, family.cap, material, close || 'mid'));
    this.#want(K, family, close || 'mid');
    return K.mid ?? K.close ?? (K.mesh ??= this.#chassis(K, family.cap, material, false));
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
    this.bodyRadius = THREE.MathUtils.clamp(px / 48, 16, 33);
    this.midRadius = THREE.MathUtils.clamp(px / 21, 28, 60);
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
    if (this.bikeWheels) this.bikeWheels.count = 0;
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
    if (!s) { s = { wheel: 0, rear: 0, rotor: 0, seen: 0, lastSpeed: 0, lastSample: -1, brakeUntil: -1, seenAt: -1, pace: 0, wheels: 15, loose: undefined }; this.spins.set(state.id, s); }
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
   *   `rig` is the simulated vehicle behind it, for a bike's fork, swingarm, stand and cranks.
   *   y is the ground under the wheels or skids. `id` keeps wheel and rotor spin continuous.
   */
  add(v) {
    const look = this.#look(v);
    const { trim, family, K, exotic: model } = look;
    if (!v.cockpit && family.used >= family.cap) return;
    this.contacts?.vehicle(v, look.dims);
    const x = Number.isFinite(v.x) ? v.x : 0, y = Number.isFinite(v.y) ? v.y : 0, z = Number.isFinite(v.z) ? v.z : 0;
    const heading = Number.isFinite(v.heading) ? v.heading : 0;
    const stance = Number.isFinite(v.pitch) ? v.pitch : 0, cant = Number.isFinite(v.roll) ? v.roll : 0;
    const spin = this.#spin(v);
    let pitch = stance, roll = cant;
    if (spin && v.pitch === undefined && Number.isFinite(v.speed) && this.eye && (this.eye.x - x) ** 2 + (this.eye.z - z) ** 2 < this.midRadius ** 2) {
      // Traffic is simulated flat. Its bodies dive, squat and lean on their springs as the player's does.
      if (K.ridden) roll += roadLean(spin, heading, v.speed, this.dt);
      else {
        const lean = (spin.lean ??= new ChassisLean()).step(v, this.dt, ROAD_GRIP);
        pitch += lean.pitch;
        roll += lean.roll;
      }
    }
    const raised = K.ridden && this.streetLift ? roadLift(v.rig ?? v, this.streetLift, this.dt) : null;
    this._e.set(pitch + (raised?.pitch ?? 0), -heading, -roll, 'YXZ');
    this._q.setFromEuler(this._e);
    const lift = raised ? raised.y : v.kind === 'heli' ? 0 : this.streetLift?.(x, z) ?? 0;
    const drop = Number.isFinite(v.rideDrop) ? THREE.MathUtils.clamp(v.rideDrop, 0, 0.2) : 0;
    const root = this._root.compose(this._p.set(x, y + lift - drop, z), this._q, this._one);
    if (model && this.exotics?.place(model, root, v.cockpit)) return;
    const max = v.maxHealth > 0 ? v.maxHealth : 100;
    const k = THREE.MathUtils.clamp(Number.isFinite(v.health) ? v.health / max : 1, 0, 1);
    this.#queueSmoke(v, K, k, root);
    if (spin) spin.look = look;
    const speed = Number.isFinite(v.speed) ? v.speed : 0;
    if (v.boosting && !v.wrecked && !v.burnt && K.kind !== 'heli' && K.kind !== 'cart' && !isPedalled(K.kind)) this.#queueTurbo(K, root, heading, speed);
    if (spin && K.wheels.length) {
      const turn = (speed * this.dt) / K.wheels[0].r;
      spin.wheel = (spin.wheel + turn) % (Math.PI * 2);
      // A pulled handbrake locks the rear axle while the fronts keep rolling.
      if (!v.handbrake || Math.abs(speed) < .3) spin.rear = (spin.rear + (K.ridden ? turn * K.wheels[0].r / K.wheels[1].r : turn)) % (Math.PI * 2);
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
    if (v.cockpit && !K.ridden) return; // The local driver sees the separate cabin interior.

    // Detail hysteresis avoids cycling meshes when stopped near the boundary.
    // Construct a batch only for styles that have actually approached the camera.
    const distance = this.eye ? (this.eye.x-x)**2 + (this.eye.y-y)**2 + (this.eye.z-z)**2 : Infinity;
    // A bike is a third of a car's size in the picture.
    const small = K.ridden ? .6 : 1;
    const close = this.indoor || distance < (this.bodyRadius * small + (spin?.close ? 5 : 0))**2;
    const mid = !close && distance < (this.midRadius * small + (spin?.mid ? 6 : 0))**2;
    const closeRim = this.indoor || distance < (this.wheelRadius * small + (spin?.closeRim ? 3 : 0))**2;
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
    const { material } = family;
    // Build the next detail level on an idle frame before the vehicle reaches it.
    if (!close && distance < (this.bodyRadius * small + WARM_AHEAD) ** 2 && !K.close && K.staged) this.#want(K, family, true);
    if (K.staged && !close && !mid && distance < (this.midRadius * small + WARM_AHEAD) ** 2 && !K.mid) this.#want(K, family, 'mid');
    const rank = family.used++; // its place in the batch, drawn or not: the phase its beacons flash in
    if (this.view && K.kind !== 'heli') {
      // Out of the picture with its shadow. What it would draw is asked for now, so turning round builds nothing.
      const { length, height } = look.dims;
      if (!this.view.has(x, y + height / 2, z, 1 + .6 * Math.max(length, v.length || 0), height + 3)) {
        if (close && !K.close && K.staged) this.#want(K, family, true);
        else if (mid && K.staged && !K.mid) this.#want(K, family, 'mid');
        if (closeRim && K.ridden) for (const style of K.wheelStyles) this.#wheelBatch(style);
        else if (closeRim && K.wheels.length && K.kind !== 'cart') this.#wheelBatch(K.wheelStyle);
        this.left.push(v);
        return;
      }
    }
    const drawTracks = tracked && close && this.tracks.canAdd();
    let mesh;
    if (K.staged) {
      // Lofted road models and bikes: near, mid and far batches per model, each built the first time it is needed.
      mesh = close || mid ? this.#body(K, family, close) : (K.mesh ??= this.#chassis(K, family.cap, material, false));
    } else {
      mesh = drawTracks ? (K.close ??= this.#chassis(K, K.cap, material, true)) : K.mesh;
    }
    const i = mesh.count++;
    mesh.setMatrixAt(i, root);
    // Paint, darkened by damage; sooty when wrecked.
    const c = this._c;
    if (K.police) c.setRGB(SEDAN_BLACK[0], SEDAN_BLACK[1], SEDAN_BLACK[2]); else c.setHex(Number.isFinite(v.colour) ? v.colour : 0xb0b4b8);
    if (K.pastel) c.lerp(this._white ??= new THREE.Color(1, 1, 1), K.pastel);
    c.multiplyScalar(0.5 + 0.5 * k);
    if (v.wrecked) c.lerp(SOOT, 0.85);
    // The car's own seed and its age travel below the tenth bit of red and green (vehicle-paint.js reads them back).
    c.r = (Math.floor(c.r * 1024) + look.seed) / 1024;
    c.g = (Math.floor(c.g * 1024) + look.age) / 1024;
    mesh.setColorAt(i, c);

    const axle = K.wheels.length && !K.ridden ? (K.axle ??= axleLayout(K.wheels, K.hitch)) : null;
    let steer = THREE.MathUtils.clamp(Number.isFinite(v.steer) ? v.steer : 0, -0.7, 0.7);
    if (spin && (tracked || K.wheels.length)) {
      const elapsed = this.time - spin.lastSample;
      if ((axle || K.ridden) && (close || mid || !this.eye) && v.steer == null && !v.wrecked && !v.burnt
          && typeof v.id === 'string' && v.id.startsWith('traffic:')) {
        steer = trafficSteer(spin, this.frame, x, z, heading, speed, axle?.base ?? look.dims.wheelbase ?? 1.5, look.dims.maxSteer ?? 0.5, elapsed);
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
      if (!K.ridden && occupied(v)) appearance |= VEHICLE_DRIVER;
      if (v.lights) appearance |= VEHICLE_LAMP.RUNNING;
      if (braking) appearance |= VEHICLE_LAMP.BRAKE;
      if (reversing) appearance |= VEHICLE_LAMP.REVERSE;
    }
    // Straight into the bytes: a call per attribute would use up what the engine is ready to inline here, and every
    // number passed after that is an object of its own.
    const { aVehicleState, aDriver, aDentZone } = mesh.geometry.attributes, state = aVehicleState.array;
    state[i * 2] = v.wrecked ? 48 : Math.round(127.5 + 127.5 * k);
    state[i * 2 + 1] = appearance;
    // Zero in the fourth byte keeps distant cars on the simple silhouette.
    if ((appearance & VEHICLE_DRIVER) && distance < 75 ** 2) {
      seatDriver(aDriver, i, spin, v, steer, speed, this.time, distance < 16 ** 2);
    } else aDriver.array.fill(0, i * 4, i * 4 + 4);
    // Older snapshots only have health. Estimate a mild frontal bend until a
    // real contact is available. A repaired car always clears the old slot.
    const damage = v.wrecked ? 1 : 1-k;
    const zones = v.damageZone;
    const bent = damage>0 && K.kind !== 'heli' && K.kind !== 'cart';
    const dents = aDentZone.array, at = i * 4;
    dents[at] = bent ? Math.round(255 * (zones ? zones.front || 0 : damage * .65)) : 0;
    dents[at + 1] = bent && zones ? Math.round(255 * (zones.rear || 0)) : 0;
    dents[at + 2] = bent && zones ? Math.round(255 * (zones.left || 0)) : 0;
    dents[at + 3] = bent && zones ? Math.round(255 * (zones.right || 0)) : 0;
    const broken = bent ? brokenLampMask(v, max) : 0;
    this.#doorsAndGlass(mesh.geometry.attributes, i, v, bent);
    if (K.hitch !== null && K.hitch !== undefined) mesh.geometry.attributes.aDoorOpen.setW(i, .5 + hitch / 2.2);
    if (!v.wrecked && !v.burnt && (v.lights || braking || reversing)) {
      this.#queueGlow(K, mesh, root, v.lights, braking, reversing, back, broken);
    }
    const wheelAngle = spin ? spin.wheel : 0;
    if (K.ridden) {
      this.#bikeParts(v, K, mesh, i, root, steer, wheelAngle, spin ? spin.rear : 0, closeRim);
      this.#queueSignals(v, K, root, back, broken);
      return;
    }
    const nearby = closeRim && K.wheels.length && K.kind !== 'cart' ? this.#wheelBatch(K.wheelStyle) : null;
    const detailed = nearby && nearby.count + K.wheels.length <= nearby.instanceMatrix.count;
    const wheels = detailed ? nearby : this.wheels;
    // Suspension transfers weight through the shell. Contact patches follow
    // the terrain even as the nose dives under braking or rebounds on impact.
    let axles = root;
    let grade = Number.isFinite(v.wheelPitch) ? v.wheelPitch : stance;
    let bank = Number.isFinite(v.wheelRoll) ? v.wheelRoll : cant;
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
    const rims = wheels.instanceColor.array;
    for (let n = 0; n < K.wheels.length; n++) {
      const w = K.wheels[n];
      if (!detailed && this.nWheels >= this.wheels.instanceMatrix.count) break;
      const j = detailed ? nearby.count++ : this.nWheels++;
      const left = w.x < 0;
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
      if (flats && n < 4 && flat[n] > 1) this.#looseWheel(spin, n, trailer ? back : axles, w, heading, speed);
      else this._m.multiplyMatrices(trailer ? back : axles, this._t);
      wheels.setMatrixAt(j, this._m);
      const shade = v.wrecked ? .35 : detailed ? 1 : K.rimShade ??= rimShade(K.wheelStyle);
      rims[j * 3] = rims[j * 3 + 1] = rims[j * 3 + 2] = shade;
      if (d >= PUNCTURE.rim && scrape > 0.5 && this.sparkEmitCount < SPARK_EMIT_MAX) {
        this._p.set(w.x, 0.03, w.z).applyMatrix4(trailer ? back : axles);
        const e = this.sparkEmitCount++ * 6, fx = Math.sin(heading), fz = -Math.cos(heading);
        this.sparkEmit[e] = this._p.x; this.sparkEmit[e + 1] = this._p.y; this.sparkEmit[e + 2] = this._p.z;
        this.sparkEmit[e + 3] = -fx * speed * 0.35; this.sparkEmit[e + 4] = -fz * speed * 0.35;
        this.sparkEmit[e + 5] = Math.min(90, 14 + 5 * scrape);
      }
    }
    if (spin) {
      // What was on it in this picture and how fast it went, for a wheel that is gone in the next.
      spin.seenAt = this.frame; spin.pace = speed;
      spin.wheels = flats ? (flat[0] > 1 ? 0 : 1) | (flat[1] > 1 ? 0 : 2) | (flat[2] > 1 ? 0 : 4) | (flat[3] > 1 ? 0 : 8) : 15;
      if (!flats && spin.loose) spin.loose = undefined;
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
      this.rotorBlur?.place(root, rotor, a);
      if (this.nRotors + 2 <= this.rotors.instanceMatrix.count && !(this.rotorBlur && RotorBlur.at(rotor) > 0.95)) {
        // Main rotor: two blades spinning about the mast with a slight droop at rest; at speed only their blur shows.
        this.#setMatrix(this.rotors, this.nRotors++, root, mx, my - 0.04 * (1 - rotor), mz, 0, a, 0, md, 0.045, 0.3);
        // Tail rotor: spins in the y-z plane on the left of the fin.
        this._e.set(a * 2.7, 0, Math.PI / 2, 'XYZ');
        this._q.setFromEuler(this._e);
        this._t.compose(this._p.set(tx, ty, tz), this._q, this._s.set(td, 0.03, 0.12));
        this.rotors.setMatrixAt(this.nRotors++, this._m.multiplyMatrices(root, this._t));
      }
    }

  }

  /** A bike's bars, fork, swingarm, stand and chain, and its two wheels, which follow them. */
  #bikeParts(v, K, mesh, i, root, steer, front, rear, closeRim) {
    bikeStance(v.rig ?? v, steer, rear);
    packStance(mesh.geometry.attributes.aDoorOpen.array, i * 4);
    for (let n = 0; n < 2; n++) {
      const wheels = closeRim ? this.#wheelBatch(K.wheelStyles[n]) : (this.bikeWheels ??= this.#addBikeWheels());
      if (wheels.count >= wheels.instanceMatrix.count) continue;
      const j = wheels.count++;
      wheels.setMatrixAt(j, this._m.multiplyMatrices(root, bikeWheelMatrix(K.kind, n, n ? rear : front, this._t)));
      wheels.instanceColor.array.fill(v.wrecked ? .35 : 1, j * 3, j * 3 + 3);
    }
    // A tyre down to its rim, or the bars and pegs of a fallen bike, strike sparks off the road.
    const speed = Math.hypot(v.speed || 0, v.lat || 0);
    if ((v.fallen || v.rimScrape > .5) && speed > 3 && this.sparkEmitCount < SPARK_EMIT_MAX) {
      this._p.set(v.fallen ? v.fallen * .36 : 0, v.fallen ? .5 : .03, .1).applyMatrix4(root);
      const e = this.sparkEmitCount++ * 6, fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
      this.sparkEmit[e] = this._p.x; this.sparkEmit[e + 1] = v.y + .04; this.sparkEmit[e + 2] = this._p.z;
      this.sparkEmit[e + 3] = (fx * v.speed - fz * (v.lat || 0)) * .4; this.sparkEmit[e + 4] = (fz * v.speed + fx * (v.lat || 0)) * .4;
      this.sparkEmit[e + 5] = Math.min(90, 12 + 6 * speed);
    }
  }

  /** The wheels of every bike beyond the detail radius. */
  #addBikeWheels() {
    const mesh = new THREE.InstancedMesh(farBikeWheel(), this.alloy, 192);
    this.#prepare(mesh, 192);
    mesh.castShadow = true;
    mesh.name = 'bike-wheels';
    this.group.add(mesh);
    this.extras.push(mesh);
    return mesh;
  }

  /**
   * A wheel that has come off: its place in the batch follows it down the road (loose-wheels.js), into `_m`. One that
   * was gone before this car was first seen is not drawn.
   */
  #looseWheel(spin, n, axles, w, heading, speed) {
    let loose = spin?.loose?.[n];
    if (spin && !loose && spin.seenAt === this.frame - 1 && spin.wheels >> n & 1) {
      const fx = Math.sin(heading), fz = -Math.cos(heading), side = Math.sign(w.x) || 1, out = side * (1.6 + Math.abs(speed) * .08);
      this._p.set(w.x + side * w.w, w.y, w.z).applyMatrix4(axles);
      const on = Math.max(5, Math.abs(spin.pace ?? speed)) * Math.sign(spin.pace || speed || 1);
      loose = (spin.loose ??= [])[n] = new LooseWheel(this._p.x, this._p.y, this._p.z, fx * on * .8 - fz * out, 2.2, fz * on * .8 + fx * out, w.r, w.w, side);
    }
    if (!loose) { this._m.makeScale(0, 0, 0); return; }
    loose.step(this.dt, this.groundAt, this.wallAt);
    const left = loose.side < 0;
    this._e.set(left ? loose.spin : -loose.spin, -loose.yaw + (left ? Math.PI : 0), left ? loose.lean : -loose.lean, 'YZX');
    this._q.setFromEuler(this._e);
    this._m.compose(this._p.set(loose.x, loose.y, loose.z), this._q, this._s.set(w.w, w.r, w.r));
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
    return { kind: v.kind, trimId, variant, long, trim, family, K, seed, age, dims: Object.hasOwn(this.dims, v.kind) ? this.dims[v.kind] : DEFAULT_DIMS.car,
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
        hitch: des.hitch, trailerArm: des.trailerArm, staged: true,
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
    if (K.ridden) return (K.signal = bikeLamps(K.kind).signals);
    const head = K.variant ? this.#lampSpots(K, K.mesh ??= this.#chassis(K, K.cap, this.kinds[K.kind].material, false)).head
      : vehicleHeadlightMounts(K.kind, this.dims);
    const tail = K.glows.filter(g => g.type === GLOW_TYPES.tail);
    const tailY = tail.length ? tail.reduce((a, g) => a + g.y, 0) / tail.length : K.variant ? K.farLamps?.tail[0]?.[1] ?? null : null;
    return (K.signal = K.kind === 'heli' ? null
      : signalMounts(K.mesh.geometry.attributes.position.array, { head: head?.length === 2 ? head : null, tailY }));
  }

  /** Lit-lamp centres per side for the halo batch, fitted once to each body (far and close differ slightly). */
  #lampSpots(K, mesh) {
    const key = mesh === K.close ? 'closeLamps' : mesh === K.mid ? 'midLamps' : 'farLamps';
    return K[key] === undefined ? this.#findLamps(K, mesh, key) : K[key];
  }

  #findLamps(K, mesh, key) {
    if (K.kind === 'heli' || K.kind === 'cart') return (K[key] = null);
    if (K.ridden) return (K[key] = bikeLamps(K.kind).lit);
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
    this.rotorBlur?.end();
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
    for (const mesh of this.chassisBatches) forgetGroup(mesh);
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
