// Vehicle meshes: one instanced draw call per kind, plus shared wheels, lamps, rotors and smoke.
import * as THREE from 'three';
import { markFinishes, vehiclePaint } from './vehicle-paint.js';
import { shadeOutdoorInstances } from './canopy-shadows.js';

// ---------- geometry builder ----------

const _va = new THREE.Vector3();
const _vb = new THREE.Vector3();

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
      [b, c] = [c, b];
      [nb, nc] = [nc, nb];
      _va.negate();
    }
    const f = [_va.x, _va.y, _va.z];
    this.p.push(...a, ...b, ...c);
    this.n.push(...(na ?? f), ...(nb ?? f), ...(nc ?? f));
    for (let i = 0; i < 3; i++) this.c.push(shade[0], shade[1], shade[2]);
    return this;
  }

  quad(a, b, c, d, shade, want) { return this.tri(a, b, c, shade, want).tri(a, c, d, shade, want); }

  /**
   * Append a three.js geometry (its own normals) transformed by `matrix`, in one flat `shade`, or
   * with its own `color` attribute when `shade` is null.
   */
  geometry(geo, shade, matrix = null) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    const pos = g.attributes.position.array;
    const nor = g.attributes.normal.array;
    for (let i = 0; i < pos.length; i++) { this.p.push(pos[i]); this.n.push(nor[i]); }
    if (shade) for (let i = 0; i < pos.length / 3; i++) this.c.push(shade[0], shade[1], shade[2]);
    else for (const v of g.attributes.color.array) this.c.push(v);
    g.dispose();
    geo.dispose();
    return this;
  }

  box(w, h, d, x, y, z, shade, rx = 0, ry = 0, rz = 0) { return this.geometry(new THREE.BoxGeometry(w, h, d), shade, M(x, y, z, rx, ry, rz)); }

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
    return this.geometry(sub.build(), shade, matrix);
  }

  /** The collected triangles as a BufferGeometry (position, normal, color). */
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// ---------- vehicle designs ----------

/** Fallback sizes (metres) for kinds the caller's table does not give. */
export const DEFAULT_DIMS = {
  roadster: { length: 4.02, width: 1.76, height: 1.30 },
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

export function cartSteeringWheel() {
  const m = new Mesher();
  m.geometry(new THREE.TorusGeometry(0.15, 0.016, 6, 16), DARK);
  for (const a of [Math.PI / 6, Math.PI * 5 / 6, -Math.PI / 2]) {
    m.beam([0, 0, 0], [Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0], 0.014, 0.011, DARK, 5);
  }
  return m.build();
}

function sedan(m, police) {
  const body = police ? BLACK : PAINT;
  const top = [[-2.25, 0.32], [-2.25, 0.56], [-2.16, 0.72], [-1.05, 0.86], [1.4, 0.9], [2.18, 0.86], [2.25, 0.7], [2.25, 0.36]];
  m.extrude(withArches(top, 0.3, [[-1.42, 0.33, 0.4], [1.38, 0.33, 0.4]]), -0.9, 0.9, body);
  m.extrude([[-1.08, 0.8], [-0.38, 1.37], [0.78, 1.38], [1.55, 0.8]], -0.81, 0.81, GLASS);
  m.extrude([[-0.4, 1.355], [0.8, 1.36], [0.7, 1.47], [-0.28, 1.47]], -0.8, 0.8, police ? WHITE : body);
  pair(m, [[-1.06, 0.82], [-0.4, 1.375], [-0.31, 1.375], [-0.97, 0.82]], 0.765, 0.815, body);
  pair(m, [[0.66, 1.375], [0.8, 1.375], [1.53, 0.82], [1.3, 0.82]], 0.765, 0.815, body);
  for (const s of [-1, 1]) {
    m.box(0.05, 0.52, 0.1, s * 0.79, 1.11, 0.18, body);
    m.box(0.1, 0.08, 0.14, s * 0.85, 0.95, -0.85, body);
    if (police) m.box(0.02, 0.46, 1.9, s * 0.896, 0.58, 0, WHITE);
  }
  m.box(1.78, 0.2, 0.1, 0, 0.4, -2.2, DARK);
  m.box(1.78, 0.2, 0.1, 0, 0.42, 2.2, DARK);
  m.box(0.8, 0.12, 0.04, 0, 0.62, -2.215, DARK);
  if (police) {
    m.box(1.25, 0.06, 0.3, 0, 1.5, 0.15, DARK);
    m.box(1.3, 0.3, 0.06, 0, 0.45, -2.2, DARK); // push bar, inside the bumper line
  }
}

const SEDAN_GLOWS = [[-0.6, 0.64, -2.2, 0.36, 0.09, 0.08, 'head'], [0.6, 0.64, -2.2, 0.36, 0.09, 0.08, 'head'],
  [-0.62, 0.78, 2.22, 0.38, 0.11, 0.08, 'tail'], [0.62, 0.78, 2.22, 0.38, 0.11, 0.08, 'tail']];

/**
 * Each design is authored at `ref` size with forward -Z, ground at y = 0 and centred on x and z,
 * then scaled to the simulation's footprint. wheels: [x, z, radius, width, steers];
 * glows: [x, y, z, w, h, d, type]; seats: hip points, driver first; smoke: engine point.
 */
const DESIGNS = {
  roadster: {
    hood: [-0.12, 1.01, -0.91],
    ref: [4.02,1.76,1.30],
    build(m) {
      const upper=[[-2.01,.25],[-2.01,.51],[-1.64,.67],[-.52,.73],[-.12,.72],[.25,.64],[.88,.70],[1.54,.74],[2.01,.58],[2.01,.25]];
      const outer=withArches(upper,.25,[[-1.20,.295,.34],[1.20,.295,.34]]);
      pair(m,outer,.70,.88,PAINT);
      m.extrude([[-2.01,.26],[-2.01,.50],[-1.64,.66],[-.51,.72],[-.30,.63],[-.30,.29]],-.71,.71,PAINT);
      m.extrude([[.79,.26],[.79,.72],[1.51,.72],[2.01,.57],[2.01,.26]],-.71,.71,PAINT);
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
        m.beam([side*.67,.565,-2.010],[side*.67,.565,-2.019],.106,.104,WHITE,14);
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
    },
    wheels:[[-.76,-1.2,.295,.20,1],[.76,-1.2,.295,.20,1],[-.76,1.2,.295,.22,0],[.76,1.2,.295,.22,0]],
    glows:[[-.67,.565,-2.006,.16,.12,.035,'head'],[.67,.565,-2.006,.16,.12,.035,'head'],[-.67,.51,2.007,.21,.065,.035,'tail'],[.67,.51,2.007,.21,.065,.035,'tail']],
    seats:[[-.39,.395,.25],[.39,.395,.25]],smoke:[0,.68,-1.04],
  },

  coupe: {
    hood: [-0.15, 1.01, -1.27],
    ref: [4.48, 1.88, 1.26],
    build(m) {
      const shoulder = [[-2.24, .26], [-2.24, .46], [-1.86, .63], [-.86, .72], [.15, .71], [1.19, .82], [2.15, .75], [2.24, .62], [2.24, .27]];
      m.extrude(withArches(shoulder, .26, [[-1.33, .31, .36], [1.33, .31, .36]]), -.94, .94, PAINT);
      m.extrude([[-1, .69], [-.19, 1.2], [.51, 1.22], [1.56, .74]], -.77, .77, GLASS);
      m.extrude([[-.23, 1.18], [-.12, 1.26], [.50, 1.26], [1.58, .75], [1.35, .76], [.48, 1.19]], -.78, .78, PAINT);
      pair(m, [[-.99, .69], [-.22, 1.2], [-.13, 1.21], [-.88, .7]], .75, .79, PAINT);
      for (const side of [-1, 1]) {
        m.box(.08, .07, 1.92, side * .89, .285, 0, DARK);
        m.box(.11, .07, .18, side * .85, .83, -.52, TRIM);
        m.box(.035, .10, .38, side * .93, .50, .81, DARK);
        m.box(.055, .16, .13, side * .64, .81, 1.88, DARK);
      }
      m.box(1.62, .05, .22, 0, .9, 1.91, DARK);
      m.box(1.5, .13, .03, 0, .36, -2.23, DARK);
      m.box(1.73, .08, .07, 0, .27, 2.18, DARK);
    },
    wheels: [[-.82, -1.33, .31, .22, 1], [.82, -1.33, .31, .22, 1], [-.82, 1.33, .31, .24, 0], [.82, 1.33, .31, .24, 0]],
    glows: [[-.65,.49,-2.19,.40,.055,.09,'head'], [.65,.49,-2.19,.40,.055,.09,'head'], [0,.62,2.224,1.67,.055,.04,'tail']],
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
      }
      m.box(1.46,.19,.06,0,.46,-2.01,DARK);
      m.box(1.58,.055,.18,0,1.46,1.35,DARK);
    },
    wheels: [[-.79,-1.24,.335,.20,1],[.79,-1.24,.335,.20,1],[-.79,1.23,.335,.20,0],[.79,1.23,.335,.20,0]],
    glows: [[-.63,.65,-2.015,.32,.10,.07,'head'],[.63,.65,-2.015,.32,.10,.07,'head'],
      [-.19,.52,-2.04,.19,.16,.07,'head'],[.19,.52,-2.04,.19,.16,.07,'head'],
      [-.69,.71,2.0,.24,.17,.06,'tail'],[.69,.71,2.0,.24,.17,.06,'tail']],
    seats: [[-.40,.60,-.2],[.40,.60,-.2],[-.4,.60,.62],[.4,.60,.62]], smoke: [0,.82,-1.3],
  },
  car: {
    hood: [-0.16, 1.15, -1.32],
    ref: [4.5, 1.8, 1.47],
    build: (m) => sedan(m, false),
    wheels: [[-0.78, -1.42, 0.33, 0.22, 1], [0.78, -1.42, 0.33, 0.22, 1], [-0.78, 1.38, 0.33, 0.22, 0], [0.78, 1.38, 0.33, 0.22, 0]],
    glows: SEDAN_GLOWS,
    seats: [[-0.4, 0.48, 0.05], [0.4, 0.48, 0.05], [-0.4, 0.46, 0.72], [0.4, 0.46, 0.72]],
    smoke: [0, 0.85, -1.7],
  },
  police: {
    hood: [-0.16, 1.15, -1.32],
    ref: [4.5, 1.8, 1.6],
    build: (m) => sedan(m, true),
    wheels: [[-0.78, -1.42, 0.33, 0.22, 1], [0.78, -1.42, 0.33, 0.22, 1], [-0.78, 1.38, 0.33, 0.22, 0], [0.78, 1.38, 0.33, 0.22, 0]],
    glows: [...SEDAN_GLOWS, [-0.32, 1.565, 0.15, 0.56, 0.07, 0.26, 'red'], [0.32, 1.565, 0.15, 0.56, 0.07, 0.26, 'blue']],
    seats: [[-0.4, 0.48, 0.05], [0.4, 0.48, 0.05], [-0.4, 0.46, 0.72], [0.4, 0.46, 0.72]],
    smoke: [0, 0.85, -1.7],
  },
  suv: {
    hood: [-0.16, 1.36, -1.57],
    ref: [4.8, 1.95, 1.86],
    build(m) {
      const top = [[-2.4, 0.4], [-2.4, 0.72], [-2.3, 0.94], [-1.2, 1.03], [2.3, 1.06], [2.4, 0.98], [2.4, 0.4]];
      m.extrude(withArches(top, 0.36, [[-1.5, 0.38, 0.45], [1.48, 0.38, 0.45]]), -0.975, 0.975, PAINT);
      m.extrude([[-1.27, 0.96], [-0.55, 1.71], [2.2, 1.73], [2.36, 1.0]], -0.9, 0.9, GLASS);
      m.extrude([[-0.58, 1.7], [2.24, 1.71], [2.2, 1.79], [-0.47, 1.79]], -0.91, 0.91, PAINT);
      pair(m, [[-1.29, 0.98], [-0.57, 1.715], [-0.47, 1.715], [-1.19, 0.98]], 0.86, 0.915, PAINT);
      pair(m, [[2.1, 1.72], [2.23, 1.72], [2.38, 1.0], [2.25, 1.0]], 0.86, 0.915, PAINT);
      for (const s of [-1, 1]) {
        m.box(0.055, 0.7, 0.1, s * 0.887, 1.37, 0.35, PAINT);
        m.box(0.055, 0.7, 0.14, s * 0.887, 1.37, 1.35, PAINT);
        m.box(0.1, 0.1, 0.16, s * 0.925, 1.12, -1.05, PAINT);
        m.box(0.05, 0.07, 2.0, s * 0.72, 1.825, 0.9, DARK);
        m.box(0.06, 0.14, 3.3, s * 0.945, 0.43, -0.01, DARK); // sill cladding
      }
      m.box(1.93, 0.24, 0.12, 0, 0.48, -2.34, DARK);
      m.box(1.93, 0.24, 0.12, 0, 0.48, 2.34, DARK);
      m.box(1.0, 0.2, 0.04, 0, 0.82, -2.36, DARK);
    },
    wheels: [[-0.85, -1.5, 0.38, 0.25, 1], [0.85, -1.5, 0.38, 0.25, 1], [-0.85, 1.48, 0.38, 0.25, 0], [0.85, 1.48, 0.38, 0.25, 0]],
    glows: [[-0.68, 0.83, -2.37, 0.36, 0.12, 0.07, 'head'], [0.68, 0.83, -2.37, 0.36, 0.12, 0.07, 'head'],
      [-0.86, 1.0, 2.38, 0.12, 0.3, 0.06, 'tail'], [0.86, 1.0, 2.38, 0.12, 0.3, 0.06, 'tail']],
    seats: [[-0.42, 0.78, -0.05], [0.42, 0.78, -0.05], [-0.42, 0.8, 0.95], [0.42, 0.8, 0.95], [0, 0.8, 0.95]],
    smoke: [0, 1.05, -1.9],
  },
  pickup: {
    hood: [-0.18, 1.53, -2.02],
    ref: [5.7, 2.0, 1.94],
    build(m) {
      const top = [[-2.85, 0.44], [-2.85, 0.8], [-2.74, 1.06], [-1.45, 1.15], [0.38, 1.17], [0.38, 0.92], [2.85, 0.92], [2.85, 0.44]];
      m.extrude(withArches(top, 0.4, [[-1.9, 0.4, 0.44], [1.85, 0.4, 0.44]]), -0.96, 0.96, PAINT);
      m.extrude([[-1.52, 1.08], [-0.8, 1.84], [0.27, 1.86], [0.37, 1.1]], -0.92, 0.92, GLASS);
      m.extrude([[-0.82, 1.83], [0.29, 1.835], [0.27, 1.94], [-0.7, 1.94]], -0.93, 0.93, PAINT);
      pair(m, [[-1.54, 1.08], [-0.82, 1.85], [-0.72, 1.85], [-1.44, 1.08]], 0.88, 0.935, PAINT);
      for (const s of [-1, 1]) {
        m.box(0.055, 0.7, 0.1, s * 0.907, 1.5, -0.2, PAINT);
        m.box(0.07, 0.42, 2.45, s * 0.965, 1.13, 1.625, PAINT);
        m.box(0.09, 0.03, 2.45, s * 0.955, 1.355, 1.625, DARK);
        m.box(0.1, 0.12, 0.16, s * 0.95, 1.3, -1.35, DARK);
      }
      m.box(1.86, 0.42, 0.06, 0, 1.13, 0.43, PAINT);
      m.box(1.86, 0.42, 0.06, 0, 1.13, 2.82, PAINT);
      m.box(1.86, 0.03, 2.38, 0, 0.935, 1.63, DARK);
      m.box(1.98, 0.26, 0.14, 0, 0.55, -2.78, TRIM);
      m.box(1.98, 0.22, 0.14, 0, 0.55, 2.78, TRIM);
      m.box(1.3, 0.24, 0.04, 0, 0.92, -2.81, DARK);
    },
    wheels: [[-0.86, -1.9, 0.4, 0.26, 1], [0.86, -1.9, 0.4, 0.26, 1], [-0.86, 1.85, 0.4, 0.26, 0], [0.86, 1.85, 0.4, 0.26, 0]],
    glows: [[-0.74, 0.95, -2.82, 0.3, 0.14, 0.07, 'head'], [0.74, 0.95, -2.82, 0.3, 0.14, 0.07, 'head'],
      [-0.965, 1.12, 2.84, 0.08, 0.28, 0.04, 'tail'], [0.965, 1.12, 2.84, 0.08, 0.28, 0.04, 'tail']],
    seats: [[-0.42, 0.92, -0.65], [0.42, 0.92, -0.65], [-0.42, 0.9, 0.05], [0.42, 0.9, 0.05]],
    smoke: [0, 1.25, -2.2],
  },
  truck: {
    hood: [-0.2, 1.99, -3.25],
    ref: [8.0, 2.45, 3.4],
    build(m) {
      const top = [[-4.0, 0.55], [-4.0, 1.45], [-3.85, 1.62], [-3.1, 1.7], [-1.55, 1.7], [-1.55, 0.55]];
      m.extrude(withArches(top, 0.5, [[-2.75, 0.5, 0.58]]), -1.15, 1.15, PAINT);
      m.extrude([[-3.15, 1.62], [-2.75, 2.52], [-1.58, 2.55], [-1.58, 1.62]], -1.08, 1.08, GLASS);
      m.extrude([[-2.78, 2.5], [-1.55, 2.5], [-1.55, 2.66], [-2.68, 2.66]], -1.12, 1.12, PAINT);
      for (const s of [-1, 1]) {
        m.box(0.05, 0.9, 0.08, s * 1.095, 2.07, -2.0, PAINT);
        m.box(0.06, 0.35, 0.12, s * 1.19, 2.0, -3.0, DARK);
      }
      m.box(1.0, 0.25, 6.9, 0, 0.78, 0.45, DARK);
      m.box(2.45, 2.3, 5.45, 0, 2.25, 1.275, BOX);
      m.box(2.45, 0.12, 5.45, 0, 1.04, 1.275, DARK);
      m.box(0.03, 2.2, 0.03, 0, 2.25, 3.985, DARK);
      m.box(2.3, 0.2, 0.15, 0, 0.75, 3.92, DARK);
      m.box(2.3, 0.3, 0.15, 0, 0.6, -3.92, DARK);
      m.box(1.5, 0.45, 0.04, 0, 1.15, -3.985, DARK);
    },
    wheels: [[-1.0, -2.75, 0.5, 0.3, 1], [1.0, -2.75, 0.5, 0.3, 1], [-0.95, 2.6, 0.5, 0.5, 0], [0.95, 2.6, 0.5, 0.5, 0]],
    glows: [[-0.85, 0.95, -3.99, 0.35, 0.18, 0.06, 'head'], [0.85, 0.95, -3.99, 0.35, 0.18, 0.06, 'head'],
      [-1.05, 0.95, 3.99, 0.15, 0.25, 0.06, 'tail'], [1.05, 0.95, 3.99, 0.15, 0.25, 0.06, 'tail']],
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

/** Design for a kind at a footprint: semis for long trucks. */
function designFor(kind, dims) {
  const d = dims?.[kind] ?? DEFAULT_DIMS[kind] ?? DEFAULT_DIMS.car;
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
export function vehicleGeometry(kind, dims = DEFAULT_DIMS) {
  const { des, s } = designFor(kind, dims);
  const m = new Mesher();
  des.build(m);
  const g = m.build();
  markFinishes(g, { paint: [PAINT, CART_PAINT], glass: GLASS, trim: TRIM });
  g.scale(s[0], s[1], s[2]);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

export function wheelGeometry() {
  const m = new Mesher();
  m.geometry(new THREE.CylinderGeometry(1, 1, 1, 14), TYRE, M(0, 0, 0, 0, 0, Math.PI / 2));
  m.geometry(new THREE.CylinderGeometry(0.62, 0.62, 1.04, 5), [0.42, 0.43, 0.45], M(0, 0, 0, 0, 0, Math.PI / 2));
  m.geometry(new THREE.CylinderGeometry(0.2, 0.2, 1.08, 6), [0.06, 0.06, 0.065], M(0, 0, 0, 0, 0, Math.PI / 2));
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

const SOOT = new THREE.Color(0.055, 0.05, 0.047);
const GLOW_ON = [[1, 0.96, 0.82], [1, 0.07, 0.04], [1, 0.08, 0.06], [0.12, 0.3, 1], [1, 0.12, 0.08]];
const GLOW_OFF = [[0.62, 0.63, 0.62], [0.36, 0.04, 0.03], [0.3, 0.05, 0.05], [0.05, 0.08, 0.3], [0.28, 0.05, 0.04]];
const SMOKE_MAX = 72;
const EMIT_MAX = 24;

/**
 * Draws every vehicle. Per frame: `begin()`, `add(state)` for each vehicle, `end(time)`.
 * Draw calls: one per kind, plus one each for all wheels, all lamps, all rotors and all smoke.
 */
export class VehicleViews {
  /**
   * @param {Object<string, {length: number, width: number, height: number}>} [dims] sizes per kind
   *   (the simulation's VEHICLES table); missing kinds use DEFAULT_DIMS.
   * @param {{max?: number}} [options] instances per kind (default 48; heli 4)
   */
  constructor(dims = DEFAULT_DIMS, { max = 48, indoor = false, shadows = null } = {}) {
    this.dims = dims;
    this.group = new THREE.Group();
    this.group.name = 'vehicles';
    this.kinds = {};
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    const finish = vehiclePaint(indoor);
    shadeOutdoorInstances(material, shadows);
    shadeOutdoorInstances(finish, shadows);
    let wheelCap = 0;
    let glowCap = 0;
    for (const kind of VEHICLE_KINDS) {
      const { des, s } = designFor(kind, dims);
      const cap = kind === 'heli' ? Math.min(max, 4) : max;
      const geometry = vehicleGeometry(kind, dims);
      geometry.setAttribute('aCondition', new THREE.InstancedBufferAttribute(new Float32Array(cap).fill(1), 1).setUsage(THREE.DynamicDrawUsage));
      const mesh = new THREE.InstancedMesh(geometry, finish, cap);
      this.#prepare(mesh, cap);
      mesh.name = `vehicle-${kind}`;
      this.group.add(mesh);
      const rw = Math.min(s[1], s[2]);
      this.kinds[kind] = {
        mesh, cap, pastel: des.pastel ?? 0, police: kind === 'police',
        wheels: des.wheels.map(([x, z, r, w, front]) => ({ x: x * s[0], y: r * rw, z: z * s[2], r: r * rw, w: w * s[0], front: !!front })),
        glows: des.glows.map(([x, y, z, w, h, d, type]) => ({ x: x * s[0], y: y * s[1], z: z * s[2], w: w * s[0], h: h * s[1], d: d * s[2], type: GLOW_TYPES[type] })),
        smoke: des.smoke.map((v, i) => v * s[i]),
        rotors: des.rotors && {
          main: [des.rotors.main[0] * s[0], des.rotors.main[1] * s[1], des.rotors.main[2] * s[2],
            dims?.[kind]?.rotorRadius > 0 ? dims[kind].rotorRadius * 2 : des.rotors.main[3] * s[2]],
          tail: [des.rotors.tail[0] * s[0], des.rotors.tail[1] * s[1], des.rotors.tail[2] * s[2], des.rotors.tail[3] * s[1]],
        },
      };
      wheelCap += cap * des.wheels.length;
      glowCap += cap * des.glows.length;
    }
    this.wheels = new THREE.InstancedMesh(wheelGeometry(), material, wheelCap);
    this.#prepare(this.wheels, wheelCap);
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
    this.seed = 12345;

    this.group.add(this.wheels, this.glow, this.rotors, this.smoke);
    this.extras = [this.wheels, this.glow, this.rotors];
    this.spins = new Map();
    this.frame = 0;
    this.dt = 0;
    this.lastTime = null;
    this.time = 0;
    this.nWheels = 0;
    this.nGlow = 0;
    this.nRotors = 0;
    this._root = new THREE.Matrix4();
    this._m = new THREE.Matrix4();
    this._t = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
    this._one = new THREE.Vector3(1, 1, 1);
  }

  #prepare(mesh, cap) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
  }

  /** Viewport scale for smoke puffs: renderer height in pixels / (2 tan(fov / 2)). */
  setPixelScale(px) { this.smokeMaterial.uniforms.uScale.value = px; }

  /** Start a frame. */
  begin() {
    for (const k of VEHICLE_KINDS) this.kinds[k].mesh.count = 0;
    this.nWheels = 0;
    this.nGlow = 0;
    this.nRotors = 0;
    this.emitCount = 0;
    this.frame++;
  }

  /** Spin accumulators for vehicles that carry an `id` (wheels and rotors stay continuous). */
  #spin(state) {
    if (state.id === undefined || state.id === null) return null;
    let s = this.spins.get(state.id);
    if (!s) { s = { wheel: 0, rotor: 0, seen: 0, lastSpeed: 0, lastSample: -1, brakeUntil: -1 }; this.spins.set(state.id, s); }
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
   *   steer?: number, speed?: number, colour?: number, health?: number, maxHealth?: number, wrecked?: boolean,
   *   siren?: boolean, rotor?: number, lights?: boolean, id?: any}} v
   *   y is the ground under the wheels or skids. `id` keeps wheel and rotor spin continuous.
   */
  add(v) {
    const K = this.kinds[v.kind] ?? this.kinds.car;
    const mesh = K.mesh;
    if (mesh.count >= K.cap) return;
    const i = mesh.count++;
    this.contacts?.vehicle(v, this.dims[v.kind] ?? DEFAULT_DIMS.car);
    const x = Number.isFinite(v.x) ? v.x : 0, y = Number.isFinite(v.y) ? v.y : 0, z = Number.isFinite(v.z) ? v.z : 0;
    const heading = Number.isFinite(v.heading) ? v.heading : 0;
    const pitch = Number.isFinite(v.pitch) ? v.pitch : 0;
    const roll = Number.isFinite(v.roll) ? v.roll : 0;
    this._e.set(pitch, -heading, -roll, 'YXZ');
    this._q.setFromEuler(this._e);
    const root = this._root.compose(this._p.set(x, y, z), this._q, this._one);
    mesh.setMatrixAt(i, root);

    // Paint, darkened by damage; sooty when wrecked.
    const max = v.maxHealth > 0 ? v.maxHealth : 100;
    const k = THREE.MathUtils.clamp(Number.isFinite(v.health) ? v.health / max : 1, 0, 1);
    const c = this._c;
    if (K.police) c.setRGB(1, 1, 1); else c.setHex(Number.isFinite(v.colour) ? v.colour : 0xb0b4b8);
    if (K.pastel) c.lerp(this._white ??= new THREE.Color(1, 1, 1), K.pastel);
    c.multiplyScalar(0.5 + 0.5 * k);
    if (v.wrecked) c.lerp(SOOT, 0.85);
    mesh.setColorAt(i, c);
    mesh.geometry.attributes.aCondition.setX(i, v.wrecked ? .19 : .5 + .5*k);

    const spin = this.#spin(v);
    const speed = Number.isFinite(v.speed) ? v.speed : 0;
    if (spin && K.wheels.length) spin.wheel = (spin.wheel + (speed * this.dt) / K.wheels[0].r) % (Math.PI * 2);
    if (spin && K.wheels.length) {
      const elapsed = this.time - spin.lastSample;
      if (elapsed > 0 && elapsed <= 0.25 && spin.lastSpeed - Math.abs(speed) > 2.6 * elapsed) spin.brakeUntil = this.time + 0.22;
      spin.lastSpeed = Math.abs(speed);
      spin.lastSample = this.time;
    }
    const braking = v.braking ?? (spin && spin.brakeUntil > this.time);
    const wheelAngle = spin ? spin.wheel : 0;
    const steer = THREE.MathUtils.clamp(Number.isFinite(v.steer) ? v.steer : 0, -0.7, 0.7);
    for (const w of K.wheels) {
      if (this.nWheels >= this.wheels.instanceMatrix.count) break;
      const j = this.nWheels++;
      this.#setMatrix(this.wheels, j, root, w.x, w.y, w.z, -wheelAngle, w.front ? -steer : 0, 0, w.w, w.r, w.r);
      this.wheels.setColorAt(j, v.wrecked ? c.setRGB(0.35, 0.35, 0.35) : c.setRGB(1, 1, 1));
    }

    const t = this.time;
    for (const g of K.glows) {
      const j = this.nGlow++;
      this.#setMatrix(this.glow, j, root, g.x, g.y, g.z, 0, 0, 0, g.w, g.h, g.d);
      this.glowType[j] = g.type;
      this.glowWreck[j] = v.wrecked ? 1 : 0;
      if (g.type === 1) this.glowOn[j] = braking ? 1 : v.lights ? 2 : 0;
      else if (g.type === 0) this.glowOn[j] = Number(!!v.lights);
      else this.glowOn[j] = Number(g.type <= 3 ? !!v.siren : v.rotor > 0.1);
      this.glowPhase[j] = i * 0.37 + (g.type === 4 ? g.y * 0.2 : 0);
    }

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

    // Smoke from damaged engines.
    if ((k < 0.35 || v.wrecked) && this.emitCount < EMIT_MAX) {
      this._p.set(K.smoke[0], K.smoke[1], K.smoke[2]).applyMatrix4(root);
      const e = this.emitCount++ * 5;
      this.emit[e] = this._p.x; this.emit[e + 1] = this._p.y; this.emit[e + 2] = this._p.z;
      this.emit[e + 3] = v.wrecked ? 9 : 2 + 9 * (0.35 - k) / 0.35;
      this.emit[e + 4] = v.wrecked ? 0.08 : 0.5 - k;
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
    this.dt = this.lastTime === null ? 0 : THREE.MathUtils.clamp(time - this.lastTime, 0, 0.1);
    this.lastTime = time;
    this.time = time;
    const c = this._c;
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
      const src = on ? GLOW_ON[type] : GLOW_OFF[type];
      c.setRGB(src[0], src[1], src[2]);
      if (type === 1 && this.glowOn[j] === 2) c.setRGB(0.62, 0.045, 0.033);
      if (this.glowWreck[j]) c.multiplyScalar(0.25);
      this.glow.setColorAt(j, c);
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

    for (const k of VEHICLE_KINDS) {
      const mesh = this.kinds[k].mesh;
      if (!mesh.count) continue;
      mesh.geometry.attributes.aCondition.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
    this.wheels.count = this.nWheels;
    this.glow.count = this.nGlow;
    this.rotors.count = this.nRotors;
    for (const mesh of this.extras) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
    // Forget spin state of vehicles not drawn for a while.
    if (this.frame % 300 === 0) for (const [id, s] of this.spins) if (this.frame - s.seen > 300) this.spins.delete(id);
  }

  /** Free GPU resources. */
  dispose() {
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
      if (o.dispose && o !== this.group && o.isInstancedMesh) o.dispose();
    });
  }
}
