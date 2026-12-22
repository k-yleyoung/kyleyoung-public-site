// A small rigid-body solver for building debris: oriented boxes with mass, inertia, friction, restitution and
// sleeping. Contacts are box corners against the ground, standing buildings, other boxes, vehicles and people,
// solved with sequential impulses. Pure (no three.js, no DOM, no clock); the caller supplies the world queries.
//
//   const physics = new DebrisPhysics({ groundAt, buildingPush, maxBodies: 220, maxAwake: 140 });
//   const body = physics.spawn({ x, y, z, hx, hy, hz, mass, vx, vy, vz, wx, wy, wz, q, source, data });
//   physics.step(dt, { vehicles, people });   // every frame
//   physics.onSleep = (body) => ...; physics.onHit = (body, hit) => ...; physics.onRemove = (body, why) => ...
import { hypot, hypot3 } from './object-shape.js';

const G = 9.81;
const SUB = 1 / 60;
const MAX_SUB = 3;
const ITER = 6;
const SLOP = 0.01;
const SLEEP_V = 0.18; // m/s
const SLEEP_W = 0.3; // rad/s
const SLEEP_T = 0.6; // s
const CELL = 2; // broadphase cell, m
const MAX_CONTACTS = 6144;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Rotation matrix (row-major 3x3) from a unit quaternion. */
function matrix(q, m) {
  const [x, y, z, w] = q;
  const xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
  m[0] = 1 - 2 * (yy + zz); m[1] = 2 * (xy - wz); m[2] = 2 * (xz + wy);
  m[3] = 2 * (xy + wz); m[4] = 1 - 2 * (xx + zz); m[5] = 2 * (yz - wx);
  m[6] = 2 * (xz - wy); m[7] = 2 * (yz + wx); m[8] = 1 - 2 * (xx + yy);
}

/** Quaternion from yaw (about y), then pitch (about x) and roll (about z), radians. */
export function quatFrom(yaw = 0, pitch = 0, roll = 0) {
  const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2);
  const cr = Math.cos(roll / 2), sr = Math.sin(roll / 2);
  // q = qy * qx * qz
  const ax = cy * sp, ay = sy * cp, az = -sy * sp, aw = cy * cp; // qy*qx
  return [ax * cr + ay * sr, ay * cr - ax * sr, aw * sr + az * cr, aw * cr - az * sr];
}

/** Quaternion whose local x axis lies along (ux, 0, uz) on the ground plane, then tilted. */
export function quatAlong(ux, uz, pitch = 0, roll = 0) {
  return quatFrom(Math.atan2(-uz, ux), pitch, roll);
}

/** Corners first, then points along the edges (no more than 0.6 m apart) so faces that cross are caught. */
function samplePoints(hx, hy, hz, reuse) {
  const out = [];
  for (let i = -1; i <= 1; i += 2) for (let j = -1; j <= 1; j += 2) for (let l = -1; l <= 1; l += 2) out.push(i * hx, j * hy, l * hz);
  const edges = [[hx, 0], [hy, 1], [hz, 2]];
  for (const [half, axis] of edges) {
    const n = Math.min(5, Math.floor((2 * half) / 0.6));
    if (n < 1) continue;
    const others = [[0, 1, 2].filter(a => a !== axis)][0];
    const ext = [hx, hy, hz];
    for (let k = 1; k <= n; k++) {
      const t = -half + (2 * half * k) / (n + 1);
      for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
        const p = [0, 0, 0];
        p[axis] = t; p[others[0]] = sa * ext[others[0]]; p[others[1]] = sb * ext[others[1]];
        out.push(p[0], p[1], p[2]);
      }
    }
  }
  if (reuse && reuse.length === out.length) { reuse.set(out); return reuse; }
  return Float64Array.from(out);
}

export class DebrisPhysics {
  /**
   * @param {{groundAt:(x:number, z:number)=>number, buildingPush?:(x:number, y:number, z:number, ignore:*)=>
   *   ({nx:number, ny:number, nz:number, depth:number, id:*}|null), maxBodies?:number, maxAwake?:number}} options
   *   buildingPush(x, y, z, ignore) says whether a point is inside a standing building (other than `ignore`) and how
   *   to leave it: a unit normal out of the building and the depth.
   */
  constructor({ groundAt, buildingPush = null, maxBodies = 220, maxAwake = 140, rng = Math.random } = {}) {
    this.groundAt = groundAt;
    this.rng = rng;
    this.buildingPush = buildingPush;
    this.maxBodies = maxBodies;
    this.maxAwake = maxAwake;
    this.bodies = [];
    this.free = [];
    this.nextId = 1;
    this.time = 0;
    this.onSleep = null;
    this.onHit = null;
    this.onRemove = null;
    // Contacts, structure of arrays.
    const n = MAX_CONTACTS;
    this.cA = new Int32Array(n); this.cB = new Int32Array(n); this.cKind = new Int8Array(n);
    this.cP = new Float64Array(n * 3); this.cN = new Float64Array(n * 3); this.cDepth = new Float64Array(n);
    this.cKV = new Float64Array(n * 3); this.cPn = new Float64Array(n); this.cBounce = new Float64Array(n);
    this.cMu = new Float64Array(n); this.cRef = new Array(n).fill(null);
    this.cArm = null; this.cMass = null; // made by the first impact (solve)
    this.count = 0;
    this.grid = new Map();
    this.gridLists = [];
    this.stats = { awake: 0, bodies: 0, contacts: 0, ms: 0 };
  }

  /**
   * Add a box. hx/hy/hz are half extents (m); q a unit quaternion [x, y, z, w]. Returns the body, or null when the
   * pool is full of awake bodies. `data` is the caller's (colour, material...).
   */
  spawn({ x, y, z, hx, hy, hz, mass, q = [0, 0, 0, 1], vx = 0, vy = 0, vz = 0, wx = 0, wy = 0, wz = 0,
    friction = 0.65, restitution = 0.15, source = null, data = null }) {
    if (this.bodies.length >= this.maxBodies && !this.evict()) return null;
    hx = Math.max(0.02, hx); hy = Math.max(0.02, hy); hz = Math.max(0.02, hz);
    const m = Math.max(0.5, mass ?? 600 * 8 * hx * hy * hz);
    const b = this.free.pop() ?? { R: new Float64Array(9), I: new Float64Array(9), q: [0, 0, 0, 1] };
    Object.assign(b, {
      id: this.nextId++, x, y, z, vx, vy, vz, wx, wy, wz, hx, hy, hz, m, invM: 1 / m,
      ix: 12 / (m * (hy * hy + hz * hz) * 4), iy: 12 / (m * (hx * hx + hz * hz) * 4), iz: 12 / (m * (hx * hx + hy * hy) * 4),
      friction, restitution, source, data, asleep: false, still: 0, age: 0, alive: true, hitAt: -1, settled: false,
      r: hypot3(hx, hy, hz), bigHit: 0,
    });
    b.local = samplePoints(hx, hy, hz, b.local);
    b.world = b.world && b.world.length >= b.local.length ? b.world : new Float64Array(b.local.length);
    b.points = b.local.length / 3;
    b.q[0] = q[0]; b.q[1] = q[1]; b.q[2] = q[2]; b.q[3] = q[3];
    this.normalise(b);
    this.bodies.push(b);
    return b;
  }

  /** Make room: retire the oldest sleeping body (it becomes static rubble), else the oldest small awake one. */
  evict() {
    let best = null;
    for (const b of this.bodies) if (b.asleep && (!best || b.age > best.age)) best = b;
    if (best) { this.remove(best, 'settled'); return true; }
    for (const b of this.bodies) if (b.m < 80 && (!best || b.age > best.age)) best = b;
    if (best) { this.remove(best, 'expired'); return true; }
    return false;
  }

  remove(b, why = 'removed') {
    if (!b.alive) return;
    b.alive = false;
    const i = this.bodies.indexOf(b);
    if (i >= 0) { this.bodies[i] = this.bodies[this.bodies.length - 1]; this.bodies.pop(); }
    this.onRemove?.(b, why);
    this.free.push(b);
  }

  wake(b) {
    if (!b.asleep) return;
    b.asleep = false;
    b.still = 0;
  }

  /** Push every body within r of a point (a blast or a heavy impact): dv in m/s at the centre. */
  blast(x, y, z, r, dv) {
    for (const b of this.bodies) {
      const dx = b.x - x, dy = b.y - y, dz = b.z - z, d = hypot3(dx, dy, dz);
      if (d > r) continue;
      const k = dv * (1 - d / r) / Math.max(0.5, d);
      this.wake(b);
      b.vx += dx * k; b.vy += Math.abs(dy) * k + dv * 0.3 * (1 - d / r); b.vz += dz * k;
      b.wx += (this.rng() - 0.5) * k * 2; b.wz += (this.rng() - 0.5) * k * 2;
    }
  }

  normalise(b) {
    const q = b.q, l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
    q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l;
    matrix(q, b.R);
    // World inverse inertia: R diag(i) R^T
    const R = b.R, I = b.I, d = [b.ix, b.iy, b.iz];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        I[r * 3 + c] = R[r * 3] * d[0] * R[c * 3] + R[r * 3 + 1] * d[1] * R[c * 3 + 1] + R[r * 3 + 2] * d[2] * R[c * 3 + 2];
      }
    }
  }

  /** A body's sample points in world space (corners first), into body.world. */
  corners(b) {
    const R = b.R, L = b.local, out = b.world;
    for (let k = 0; k < L.length; k += 3) {
      const a = L[k], c = L[k + 1], e = L[k + 2];
      out[k] = b.x + R[0] * a + R[1] * c + R[2] * e;
      out[k + 1] = b.y + R[3] * a + R[4] * c + R[5] * e;
      out[k + 2] = b.z + R[6] * a + R[7] * c + R[8] * e;
    }
    return out;
  }

  /**
   * Advance. `vehicles`: [{x, z, y, heading, length, width, height, speed, lat?, id}] (kinematic boxes);
   * `people`: [{x, z, y, r, h, vx?, vz?, id}] (kinematic upright cylinders).
   */
  step(dt, { vehicles = [], people = [] } = {}) {
    if (!(dt > 0) || !this.bodies.length) { this.stats.awake = 0; this.stats.bodies = this.bodies.length; return; }
    const total = Math.min(dt, SUB * MAX_SUB);
    const n = Math.max(1, Math.ceil(total / SUB - 1e-6));
    const h = total / n;
    this.time += total;
    // Too many awake: the oldest settle where they are.
    let awake = 0;
    for (const b of this.bodies) if (!b.asleep) awake++;
    if (awake > this.maxAwake) {
      const list = this.bodies.filter(b => !b.asleep).sort((a, b) => b.age - a.age);
      for (let i = 0; i < awake - this.maxAwake; i++) { const b = list[i]; b.asleep = true; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; }
    }
    for (let s = 0; s < n; s++) this.substep(h, vehicles, people);
    let a = 0;
    for (const b of this.bodies) {
      b.age += total;
      if (!b.asleep) a++;
    }
    this.stats.awake = a;
    this.stats.bodies = this.bodies.length;
  }

  substep(h, vehicles, people) {
    const bodies = this.bodies, ld = Math.exp(-0.05 * h), ad = Math.exp(-0.4 * h);
    for (const b of bodies) {
      if (b.asleep) continue;
      b.vy -= G * h;
      b.vx *= ld; b.vy *= ld; b.vz *= ld;
      b.wx *= ad; b.wy *= ad; b.wz *= ad;
      const sp = hypot3(b.vx, b.vy, b.vz);
      if (sp > 40) { const k = 40 / sp; b.vx *= k; b.vy *= k; b.vz *= k; }
      const w = hypot3(b.wx, b.wy, b.wz);
      if (w > 25) { const k = 25 / w; b.wx *= k; b.wy *= k; b.wz *= k; }
    }
    this.collect(vehicles, people);
    this.solve(h);
    for (const b of bodies) {
      if (b.asleep) continue;
      b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
      const q = b.q, wx = b.wx * h * 0.5, wy = b.wy * h * 0.5, wz = b.wz * h * 0.5;
      const x = q[0], y = q[1], z = q[2], w = q[3];
      q[0] += wx * w + wy * z - wz * y;
      q[1] += wy * w + wz * x - wx * z;
      q[2] += wz * w + wx * y - wy * x;
      q[3] -= wx * x + wy * y + wz * z;
      this.normalise(b);
    }
    this.correct();
    for (const b of bodies) {
      if (b.asleep) continue;
      const v = hypot3(b.vx, b.vy, b.vz), w = hypot3(b.wx, b.wy, b.wz);
      if (v < SLEEP_V && w < SLEEP_W) b.still += h; else b.still = 0;
      if (b.still > SLEEP_T) {
        b.asleep = true;
        b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0;
        b.settled = true;
        this.onSleep?.(b);
      }
      // Fell out of the world (under the terrain by a lot): drop it.
      if (b.y < this.groundAt(b.x, b.z) - 6) this.remove(b, 'lost');
    }
  }

  addContact(a, bIndex, kind, px, py, pz, nx, ny, nz, depth, kvx = 0, kvy = 0, kvz = 0, mu = 0.6, ref = null) {
    const i = this.count;
    if (i >= MAX_CONTACTS) return;
    this.count++;
    this.cA[i] = a; this.cB[i] = bIndex; this.cKind[i] = kind;
    this.cP[i * 3] = px; this.cP[i * 3 + 1] = py; this.cP[i * 3 + 2] = pz;
    this.cN[i * 3] = nx; this.cN[i * 3 + 1] = ny; this.cN[i * 3 + 2] = nz;
    this.cDepth[i] = depth;
    this.cKV[i * 3] = kvx; this.cKV[i * 3 + 1] = kvy; this.cKV[i * 3 + 2] = kvz;
    this.cPn[i] = 0; this.cBounce[i] = 0; this.cMu[i] = mu; this.cRef[i] = ref;
  }

  collect(vehicles, people) {
    this.count = 0;
    let sorted = false;
    const bodies = this.bodies;
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      // A sleeping body only wakes when a car or a person reaches it.
      if (b.asleep && !this.touched(b, vehicles, people)) continue;
      if (b.asleep) this.wake(b);
      if (!sorted) { sorted = true; this.sortIntoGrid(); }
      const c = b.world;
      // Ground and buildings (corners against the ground, every sample point against walls).
      for (let k = 0; k < b.points; k++) {
        const px = c[k * 3], py = c[k * 3 + 1], pz = c[k * 3 + 2];
        if (k < 8 || b.hx > 0.8 || b.hz > 0.8) {
          const g = this.groundAt(px, pz);
          if (py < g) this.addContact(i, -1, 0, px, py, pz, 0, 1, 0, g - py, 0, 0, 0, b.friction);
        }
        if (this.buildingPush) {
          const push = this.buildingPush(px, py, pz, b.source);
          if (push) this.addContact(i, -1, 1, px, py, pz, push.nx, push.ny ?? 0, push.nz, push.depth, 0, 0, 0, 0.5, push.id);
        }
      }
      // Other bodies: this body's corners in them, their corners in this one.
      const r = b.r;
      const seen = this.seen ?? (this.seen = new Set());
      seen.clear();
      for (let gx = Math.floor((b.x - r) / CELL); gx <= Math.floor((b.x + r) / CELL); gx++) {
        for (let gz = Math.floor((b.z - r) / CELL); gz <= Math.floor((b.z + r) / CELL); gz++) {
          const list = this.grid.get((gx + 32768) * 65536 + (gz + 32768));
          if (!list) continue;
          for (const j of list) {
            if (j === i || seen.has(j)) continue;
            seen.add(j);
            const o = bodies[j];
            // Each awake pair once (the lower index does it); sleeping partners are done from the awake side.
            if (!o.asleep && j < i) continue;
            const d = hypot3(o.x - b.x, o.y - b.y, o.z - b.z);
            if (d > b.r + o.r) continue;
            this.boxCorners(i, b, j, o);
            this.boxCorners(j, o, i, b);
          }
        }
      }
      // Vehicles: kinematic boxes.
      for (const v of vehicles) {
        if (Math.abs(v.x - b.x) > 6 + r || Math.abs(v.z - b.z) > 6 + r) continue;
        this.vehicleCorners(i, b, v, c);
      }
      for (const p of people) {
        if (Math.abs(p.x - b.x) > 1 + r || Math.abs(p.z - b.z) > 1 + r) continue;
        const pr = p.r ?? 0.3, y0 = p.y ?? 0, y1 = y0 + (p.h ?? 1.8);
        for (let k = 0; k < b.points; k++) {
          const px = c[k * 3], py = c[k * 3 + 1], pz = c[k * 3 + 2];
          if (py < y0 || py > y1) continue;
          const dx = px - p.x, dz = pz - p.z, d = hypot(dx, dz);
          if (d >= pr || d < 1e-6) continue;
          this.addContact(i, -2, 3, px, py, pz, dx / d, 0, dz / d, pr - d, p.vx ?? 0, 0, p.vz ?? 0, 0.3, p);
        }
      }
    }
    this.stats.contacts = this.count;
  }

  /** Broadphase grid of every body (sleeping ones too: they are what awake ones land on), and all their sample points. */
  sortIntoGrid() {
    const bodies = this.bodies;
    for (const b of bodies) this.corners(b);
    for (const list of this.gridLists) list.length = 0;
    this.grid.clear();
    let used = 0;
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      const r = b.r;
      for (let gx = Math.floor((b.x - r) / CELL); gx <= Math.floor((b.x + r) / CELL); gx++) {
        for (let gz = Math.floor((b.z - r) / CELL); gz <= Math.floor((b.z + r) / CELL); gz++) {
          const key = (gx + 32768) * 65536 + (gz + 32768);
          let list = this.grid.get(key);
          if (!list) {
            list = this.gridLists[used] ?? (this.gridLists[used] = []);
            used++;
            this.grid.set(key, list);
          }
          list.push(i);
        }
      }
    }
  }

  /** Corners of body A inside box B: contact on A, normal out of B. */
  boxCorners(ia, A, ib, B) {
    const c = A.world, R = B.R;
    for (let k = 0; k < A.points; k++) {
      const dx = c[k * 3] - B.x, dy = c[k * 3 + 1] - B.y, dz = c[k * 3 + 2] - B.z;
      const lx = R[0] * dx + R[3] * dy + R[6] * dz;
      const ly = R[1] * dx + R[4] * dy + R[7] * dz;
      const lz = R[2] * dx + R[5] * dy + R[8] * dz;
      const px = B.hx - Math.abs(lx), py = B.hy - Math.abs(ly), pz = B.hz - Math.abs(lz);
      if (px <= 0 || py <= 0 || pz <= 0) continue;
      let nx, ny, nz, depth;
      if (px < py && px < pz) { const s = Math.sign(lx) || 1; nx = R[0] * s; ny = R[3] * s; nz = R[6] * s; depth = px; }
      else if (py < pz) { const s = Math.sign(ly) || 1; nx = R[1] * s; ny = R[4] * s; nz = R[7] * s; depth = py; }
      else { const s = Math.sign(lz) || 1; nx = R[2] * s; ny = R[5] * s; nz = R[8] * s; depth = pz; }
      this.addContact(ia, ib, 2, c[k * 3], c[k * 3 + 1], c[k * 3 + 2], nx, ny, nz, depth, 0, 0, 0, Math.sqrt(A.friction * B.friction));
    }
  }

  /** Is a car's box or a person's cylinder within reach of this body's bounding sphere? */
  touched(b, vehicles, people) {
    for (const v of vehicles) {
      if (Math.abs(v.speed ?? 0) + Math.abs(v.lat ?? 0) < 0.3) continue; // parked on it: let it sleep
      const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
      const dx = b.x - v.x, dz = b.z - v.z;
      const a = Math.abs(dx * fx + dz * fz), s = Math.abs(-dx * fz + dz * fx);
      if (a < (v.length ?? 4.5) / 2 + b.r && s < (v.width ?? 1.8) / 2 + b.r && b.y - b.r < (v.y ?? 0) + 0.18 + (v.height ?? 1.45)) return true;
    }
    for (const p of people) {
      if (hypot(p.vx ?? 1, p.vz ?? 0) < 0.2) continue;
      if (hypot(b.x - p.x, b.z - p.z) < (p.r ?? 0.3) + b.r && b.y - b.r < (p.y ?? 0) + (p.h ?? 1.8)) return true;
    }
    return false;
  }

  vehicleCorners(i, b, v, c) {
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
    const rx = -fz, rz = fx; // right
    const hl = (v.length ?? 4.5) / 2, hw = (v.width ?? 1.8) / 2;
    const y0 = (v.y ?? 0) + 0.18, y1 = y0 + (v.height ?? 1.45);
    const sp = v.speed ?? 0, lat = v.lat ?? 0;
    const kvx = sp * fx + lat * rx, kvz = sp * fz + lat * rz;
    for (let k = 0; k < b.points; k++) {
      const px = c[k * 3], py = c[k * 3 + 1], pz = c[k * 3 + 2];
      if (py < y0 || py > y1) continue;
      const dx = px - v.x, dz = pz - v.z;
      const a = dx * fx + dz * fz, s = dx * rx + dz * rz;
      const pa = hl - Math.abs(a), ps = hw - Math.abs(s), pt = y1 - py;
      if (pa <= 0 || ps <= 0) continue;
      let nx, ny = 0, nz, depth;
      if (pt < pa && pt < ps) { nx = 0; ny = 1; nz = 0; depth = pt; }
      else if (pa < ps) { const sg = Math.sign(a) || 1; nx = fx * sg; nz = fz * sg; depth = pa; }
      else { const sg = Math.sign(s) || 1; nx = rx * sg; nz = rz * sg; depth = ps; }
      this.addContact(i, -2, 4, px, py, pz, nx, ny, nz, depth, kvx, 0, kvz, 0.5, v);
    }
  }

  solve(h) {
    const bodies = this.bodies;
    const P = this.cP, N = this.cN, KV = this.cKV, Pn = this.cPn;
    // Woken by contact with an awake body.
    for (let i = 0; i < this.count; i++) {
      const bi = this.cB[i];
      if (bi >= 0) {
        const o = bodies[bi];
        if (o.asleep) {
          const a = bodies[this.cA[i]];
          const rel = hypot3(a.vx - o.vx, a.vy - o.vy, a.vz - o.vz);
          if (rel > 1.2 || a.m > o.m * 2) this.wake(o);
        }
      }
      // Restitution target from the approach speed.
      const vn = this.relativeNormal(i);
      const A = bodies[this.cA[i]];
      const e = bi >= 0 ? Math.min(A.restitution, bodies[bi].restitution) : A.restitution;
      this.cBounce[i] = vn < -1.5 ? -e * vn : 0;
      // Impact report (once per body per 0.15 s, the hard ones).
      if (vn < -2.5 && this.onHit && this.time - A.hitAt > 0.15) {
        A.hitAt = this.time;
        this.onHit(A, { kind: ['ground', 'building', 'body', 'person', 'vehicle'][this.cKind[i]], speed: -vn,
          x: P[i * 3], y: P[i * 3 + 1], z: P[i * 3 + 2], nx: N[i * 3], ny: N[i * 3 + 1], nz: N[i * 3 + 2],
          other: bi >= 0 ? bodies[bi] : this.cRef[i] });
      }
    }
    // Nothing moves while the contacts are solved: the arms from both centres and the mass each contact feels are
    // worked out once for all the passes.
    const ra = this.armA ??= new Float64Array(3), rb = this.armB ??= new Float64Array(3);
    const arm = this.cArm ??= new Float64Array(MAX_CONTACTS * 6), mass = this.cMass ??= new Float64Array(MAX_CONTACTS);
    for (let i = 0; i < this.count; i++) {
      const A = bodies[this.cA[i]], bi = this.cB[i], B = bi >= 0 ? bodies[bi] : null;
      const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
      for (let k = 0; k < 3; k++) {
        const at = P[i * 3 + k];
        ra[k] = arm[i * 6 + k] = at - (k === 0 ? A.x : k === 1 ? A.y : A.z);
        if (B) rb[k] = arm[i * 6 + 3 + k] = at - (k === 0 ? B.x : k === 1 ? B.y : B.z);
      }
      mass[i] = (A.asleep ? 0 : this.effMass(A, ra, nx, ny, nz)) + (B && !B.asleep ? this.effMass(B, rb, nx, ny, nz) : 0);
    }
    for (let it = 0; it < ITER; it++) {
      for (let i = 0; i < this.count; i++) {
        const kn = mass[i];
        if (kn <= 0) continue;
        const A = bodies[this.cA[i]];
        const bi = this.cB[i];
        const B = bi >= 0 ? bodies[bi] : null;
        const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
        ra[0] = arm[i * 6]; ra[1] = arm[i * 6 + 1]; ra[2] = arm[i * 6 + 2];
        let vx = A.vx + A.wy * ra[2] - A.wz * ra[1];
        let vy = A.vy + A.wz * ra[0] - A.wx * ra[2];
        let vz = A.vz + A.wx * ra[1] - A.wy * ra[0];
        if (B) {
          rb[0] = arm[i * 6 + 3]; rb[1] = arm[i * 6 + 4]; rb[2] = arm[i * 6 + 5];
          vx -= B.vx + B.wy * rb[2] - B.wz * rb[1];
          vy -= B.vy + B.wz * rb[0] - B.wx * rb[2];
          vz -= B.vz + B.wx * rb[1] - B.wy * rb[0];
        } else {
          vx -= KV[i * 3]; vy -= KV[i * 3 + 1]; vz -= KV[i * 3 + 2];
        }
        const vn = vx * nx + vy * ny + vz * nz;
        // Push apart a little faster when sunk in (soft Baumgarte), then the bounce.
        const bias = Math.max(0, this.cDepth[i] - SLOP) * 0.2 / h;
        let lambda = (-vn + Math.max(this.cBounce[i], bias)) / kn;
        const old = Pn[i];
        Pn[i] = Math.max(0, old + lambda);
        lambda = Pn[i] - old;
        this.apply(A, B, ra, rb, nx * lambda, ny * lambda, nz * lambda);
        // Friction along the sliding direction, limited by the normal impulse.
        const tx0 = vx - vn * nx, ty0 = vy - vn * ny, tz0 = vz - vn * nz;
        const tl = hypot3(tx0, ty0, tz0);
        if (tl > 1e-5) {
          const tx = tx0 / tl, ty = ty0 / tl, tz = tz0 / tl;
          const kt = (A.asleep ? 0 : this.effMass(A, ra, tx, ty, tz)) + (B && !B.asleep ? this.effMass(B, rb, tx, ty, tz) : 0);
          const lim = this.cMu[i] * Pn[i];
          const jt = clamp(-tl / kt, -lim, lim);
          this.apply(A, B, ra, rb, tx * jt, ty * jt, tz * jt);
        }
      }
    }
    // Rolling resistance on the ground so rubble comes to rest.
    for (let i = 0; i < this.count; i++) {
      if (this.cKind[i] !== 0 || Pn[i] <= 0) continue;
      const A = bodies[this.cA[i]];
      const k = Math.exp(-6 * h);
      A.wx *= k; A.wy *= k; A.wz *= k;
    }
  }

  relativeNormal(i) {
    const A = this.bodies[this.cA[i]], bi = this.cB[i], B = bi >= 0 ? this.bodies[bi] : null;
    const P = this.cP, N = this.cN;
    const rx = P[i * 3] - A.x, ry = P[i * 3 + 1] - A.y, rz = P[i * 3 + 2] - A.z;
    let vx = A.vx + A.wy * rz - A.wz * ry, vy = A.vy + A.wz * rx - A.wx * rz, vz = A.vz + A.wx * ry - A.wy * rx;
    if (B) {
      const sx = P[i * 3] - B.x, sy = P[i * 3 + 1] - B.y, sz = P[i * 3 + 2] - B.z;
      vx -= B.vx + B.wy * sz - B.wz * sy; vy -= B.vy + B.wz * sx - B.wx * sz; vz -= B.vz + B.wx * sy - B.wy * sx;
    } else {
      vx -= this.cKV[i * 3]; vy -= this.cKV[i * 3 + 1]; vz -= this.cKV[i * 3 + 2];
    }
    return vx * N[i * 3] + vy * N[i * 3 + 1] + vz * N[i * 3 + 2];
  }

  /** 1/m + n . ((I^-1 (r x n)) x r) */
  effMass(b, r, nx, ny, nz) {
    const cx = r[1] * nz - r[2] * ny, cy = r[2] * nx - r[0] * nz, cz = r[0] * ny - r[1] * nx;
    const I = b.I;
    const ax = I[0] * cx + I[1] * cy + I[2] * cz, ay = I[3] * cx + I[4] * cy + I[5] * cz, az = I[6] * cx + I[7] * cy + I[8] * cz;
    const ex = ay * r[2] - az * r[1], ey = az * r[0] - ax * r[2], ez = ax * r[1] - ay * r[0];
    return b.invM + nx * ex + ny * ey + nz * ez;
  }

  apply(A, B, ra, rb, jx, jy, jz) {
    if (!A.asleep) this.impulse(A, ra, jx, jy, jz);
    if (B && !B.asleep) this.impulse(B, rb, -jx, -jy, -jz);
  }

  impulse(b, r, jx, jy, jz) {
    b.vx += jx * b.invM; b.vy += jy * b.invM; b.vz += jz * b.invM;
    const tx = r[1] * jz - r[2] * jy, ty = r[2] * jx - r[0] * jz, tz = r[0] * jy - r[1] * jx;
    const I = b.I;
    b.wx += I[0] * tx + I[1] * ty + I[2] * tz;
    b.wy += I[3] * tx + I[4] * ty + I[5] * tz;
    b.wz += I[6] * tx + I[7] * ty + I[8] * tz;
  }

  /** Split position correction: move sunk bodies out along each contact normal (not rotated). */
  correct() {
    const bodies = this.bodies, N = this.cN;
    for (let i = 0; i < this.count; i++) {
      const d = this.cDepth[i] - SLOP;
      if (d <= 0) continue;
      const A = bodies[this.cA[i]], bi = this.cB[i], B = bi >= 0 ? bodies[bi] : null;
      if (A.asleep) {
        if (B && !B.asleep) { const k = Math.min(d, 0.25) * 0.35 / 4; B.x -= N[i * 3] * k; B.y -= N[i * 3 + 1] * k; B.z -= N[i * 3 + 2] * k; }
        continue;
      }
      const share = B && !B.asleep ? A.invM / (A.invM + B.invM) : 1;
      const k = Math.min(d, 0.25) * 0.35 * share / 4; // four-ish contacts share each push
      A.x += N[i * 3] * k; A.y += N[i * 3 + 1] * k; A.z += N[i * 3 + 2] * k;
      if (B && !B.asleep) {
        const kb = Math.min(d, 0.25) * 0.35 * (1 - share) / 4;
        B.x -= N[i * 3] * kb; B.y -= N[i * 3 + 1] * kb; B.z -= N[i * 3 + 2] * kb;
      }
    }
  }
}
