// Golf ball physics: flight with drag, spin lift and wind; bounces; roll on sloping turf;
// trees, buildings, water, out of bounds and the cup. Pure module: no DOM, no three.js.
//
// Frame: metres, X east, Y up, Z south. Velocities in m/s, spin is the angular velocity
// vector in rad/s (backspin on a ball flying north is +X).
import { SURFACE } from './config.js';
import { pointInBuilding, pointInPolygon } from './world.js';

/** Regulation ball: radius in metres, mass in kilograms. */
export const BALL = Object.freeze({ radius: 0.02135, mass: 0.04593 });

const R = BALL.radius;
const G = 9.81;
const RHO = 1.19; // air density, kg/m^3
const AREA = Math.PI * R * R;
/** Aerodynamic force per unit (coefficient * speed^2), divided by mass: F/m = K * C * v^2. */
const K = (0.5 * RHO * AREA) / BALL.mass;
const SUBSTEP = 1 / 240;
const MAX_CALL_DT = 0.25;
/** Cup radius (108 mm diameter). */
export const CUP_RADIUS = 0.054;
const CUP_RADIUS_SQ = CUP_RADIUS * CUP_RADIUS;
const CENTER_DROP_SPEED = 1.63; // Holmes (1991), m/s on a center line
/** Safety net: a ball still moving after this many simulated seconds is stopped where it is. */
const MAX_BALL_TIME = 90;

/**
 * Aerodynamic model, fitted to TrackMan tour averages (driver 251 m, 7-iron 157 m, PW 124 m carry).
 * S is the spin ratio r * omega / v (omega perpendicular to the airflow).
 *   Cd(S) = cd0 + cdS * S
 *   Cl(S) = clMax * S / (S + clHalf)        (saturates at high spin, as measured)
 * Spin decays exponentially at `spinDecay` per second.
 */
export const AERO = Object.freeze({ cd0: 0.209, cdS: 0.283, clMax: 0.428, clHalf: 0.149, spinDecay: 0.04 });

/** Wind profile: log law over grass, roughness length z0, referenced to 10 m. */
const WIND_Z0 = 0.03;
const WIND_REF = Math.log(10 / WIND_Z0);
function windFactor(h) {
  return Math.log(Math.max(h, 0.1) / WIND_Z0) / WIND_REF;
}

/**
 * Per-surface ground behaviour.
 *  e: scale on the turf restitution curve (hard surfaces use their own curve)
 *  hard: true for paved / roof surfaces
 *  crater: how deeply a landing ball dents the surface (scales Penner's crater angle)
 *  mu: sliding friction at impact
 *  roll: [c0, c1] rolling deceleration c0 + c1 * speed (m/s^2)
 *  hold: slope pull (m/s^2) the lie can hold a stopped ball against
 */
const TURF = {
  // Close to constant resistance, as on a real green: stimp ~10 on the flat, and a slow ball
  // still grips on slopes up to about 5% instead of trickling away.
  green: { e: 1.0, crater: 1.0, mu: 0.45, roll: [0.52, 0.03], hold: 0.75 },
  fringe: { e: 0.9, crater: 1.0, mu: 0.45, roll: [0.9, 0.3], hold: 1.3 },
  fairway: { e: 0.95, crater: 1.0, mu: 0.4, roll: [1.1, 0.4], hold: 1.6 },
  rough: { e: 0.6, crater: 1.2, mu: 0.3, roll: [2.6, 0.7], hold: 2.8 },
  sand: { e: 0.12, crater: 1.8, mu: 0.3, roll: [6, 1.5], hold: 6 },
  hard: { e: 1.0, hard: true, crater: 0, mu: 0.25, roll: [0.22, 0.04], hold: 0.3 },
};
const SURFACE_PHYS = [];
SURFACE_PHYS[SURFACE.ROUGH] = TURF.rough;
SURFACE_PHYS[SURFACE.FAIRWAY] = TURF.fairway;
SURFACE_PHYS[SURFACE.GREEN] = TURF.green;
SURFACE_PHYS[SURFACE.FRINGE] = TURF.fringe;
SURFACE_PHYS[SURFACE.TEE] = TURF.fairway;
SURFACE_PHYS[SURFACE.SAND] = TURF.sand;
SURFACE_PHYS[SURFACE.WATER] = TURF.sand;
SURFACE_PHYS[SURFACE.PATH] = TURF.hard;
SURFACE_PHYS[SURFACE.ROAD] = TURF.hard;
SURFACE_PHYS[SURFACE.BUILDING] = TURF.hard;
SURFACE_PHYS[SURFACE.OB] = TURF.rough;
const physFor = (code) => SURFACE_PHYS[code] ?? TURF.rough;

/**
 * Normal restitution for a ball landing at normal speed vn.
 * Turf follows Penner's measured green curve (lively when slow, dead when fast);
 * paved surfaces stay lively.
 */
function restitution(p, vn) {
  if (p.hard) return Math.max(0.35, 0.68 - 0.012 * vn);
  const green = vn < 20 ? 0.51 - 0.0375 * vn + 0.000903 * vn * vn : 0.12;
  return Math.max(0.03, Math.min(0.6, green * p.e));
}

/** Trees: crown branch-hit rate per metre travelled inside the crown, by kind. */
const BRANCH_RATE = [0.16, 0.2];
const TREE_CELL = 8;
const BUILDING_CELL = 16;

// Small vector helpers on 3-arrays.
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);

/** Per-world cached spatial indexes for trees and buildings. */
const INDEX = new WeakMap();

function buildIndex(world) {
  const trees = world.trees ?? new Float32Array(0);
  const n = Math.floor(trees.length / 5);
  const t = {
    x: new Float32Array(n), z: new Float32Array(n), base: new Float32Array(n), trunkR: new Float32Array(n),
    crownBase: new Float32Array(n), crownY: new Float32Array(n), crownH: new Float32Array(n), crownR: new Float32Array(n),
    kind: new Uint8Array(n), cells: new Map(),
  };
  for (let i = 0; i < n; i++) {
    const x = trees[i * 5];
    const z = trees[i * 5 + 1];
    const h = trees[i * 5 + 2];
    const cr = trees[i * 5 + 3];
    const kind = trees[i * 5 + 4] >= 0.5 ? 1 : 0;
    const crownH = (kind ? 0.9 : 0.84) * h;
    const base = world.heightAt(x, z);
    t.x[i] = x; t.z[i] = z; t.base[i] = base; t.kind[i] = kind;
    t.trunkR[i] = 0.07 + 0.016 * h;
    t.crownBase[i] = base + h - crownH;
    t.crownY[i] = base + h - crownH / 2;
    t.crownH[i] = crownH / 2;
    t.crownR[i] = cr * 1.08;
    const reach = Math.max(t.crownR[i], t.trunkR[i]) + R;
    addToCells(t.cells, TREE_CELL, x - reach, z - reach, x + reach, z + reach, i);
  }
  const list = world.course?.buildings ?? [];
  const b = { list: [], cells: new Map() };
  for (const bld of list) {
    const poly = bld.poly;
    if (!poly || poly.length < 3) continue;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, base = Infinity;
    for (const [x, z] of poly) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
      base = Math.min(base, world.heightAt(x, z));
    }
    const top = base + (bld.ridge ?? bld.height ?? 4);
    b.list.push({ poly, courtyards: bld.courtyards, minX, maxX, minZ, maxZ, top, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 });
    addToCells(b.cells, BUILDING_CELL, minX, minZ, maxX, maxZ, b.list.length - 1);
  }
  return { t, b };
}

function addToCells(cells, size, x0, z0, x1, z1, id) {
  for (let i = Math.floor(x0 / size); i <= Math.floor(x1 / size); i++) {
    for (let j = Math.floor(z0 / size); j <= Math.floor(z1 / size); j++) {
      const key = i * 65536 + j;
      let arr = cells.get(key);
      if (!arr) cells.set(key, (arr = []));
      arr.push(id);
    }
  }
}

function cellAt(cells, size, x, z) {
  return cells.get(Math.floor(x / size) * 65536 + Math.floor(z / size));
}

function indexFor(world) {
  let idx = INDEX.get(world);
  // Rebuild if the course object (and so its buildings) was swapped.
  if (!idx || idx.course !== world.course || idx.trees !== world.trees) {
    idx = { ...buildIndex(world), course: world.course, trees: world.trees };
    INDEX.set(world, idx);
  }
  return idx;
}

/**
 * Simulates one golf ball over a World.
 *
 * `pos`, `vel` and `spin` are arrays owned by the simulation and updated in place on every
 * step (launch() copies its inputs). `events` is appended to and never cleared by the
 * simulation; the caller may drain it (e.g. `sim.events.length = 0`).
 * Event types: 'bounce' (ground or roof impact), 'tree' (trunk or branch), 'wall',
 * 'splash' (into water), 'cup' (holed); each is { type, pos: [x, y, z], speed }.
 */
export class BallSim {
  /**
   * @param {import('./world.js').World} world
   * @param {{wind?: number[], rng?: () => number}} [env] wind [x, z] in m/s at 10 m height; rng in [0, 1)
   */
  constructor(world, env = {}) {
    this.world = world;
    this.wind = env.wind ?? [0, 0];
    this.rng = env.rng ?? Math.random;
    this.index = indexFor(world);
    this.pos = [0, 0, 0];
    this.vel = [0, 0, 0];
    this.spin = [0, 0, 0];
    this.state = 'rest';
    this.result = null;
    this.waterEntry = null;
    this.carry = null;
    this.apex = 0;
    this.time = 0;
    this.events = [];
    this.hole = null;
    this._overCup = false;
    this._lastDry = null;
    this._launchY = 0;
  }

  /** Cup position [x, z]; enables hole capture. Pass null to disable. */
  setHole(xz) {
    this.hole = xz ? [xz[0], xz[1]] : null;
  }

  /**
   * Start a shot. A ball on the ground moving (nearly) along it starts rolling, e.g. a putt.
   * @param {{pos: number[], vel: number[], spin?: number[]}} launch
   */
  launch({ pos, vel, spin = [0, 0, 0] }) {
    const ground = this.world.heightAt(pos[0], pos[2]);
    this.pos = [pos[0], Math.max(pos[1], ground + R), pos[2]];
    this.vel = [vel[0], vel[1], vel[2]];
    this.spin = [spin[0], spin[1], spin[2]];
    this.result = null;
    this.waterEntry = null;
    this.carry = null;
    this.apex = 0;
    this.time = 0;
    this._overCup = false;
    this._launchY = this.pos[1];
    this._lastDry = [pos[0], pos[2]];
    const n = this.world.normalAt(pos[0], pos[2]);
    const onGround = this.pos[1] <= ground + R + 0.01;
    this.state = onGround && dot(this.vel, n) < 0.3 ? 'roll' : 'flight';
    if (this.state === 'roll') this._toRoll(n);
  }

  /**
   * Advance by dt seconds (clamped to 0.25 s per call) in fixed substeps of at most 1/240 s.
   * @returns {'flight'|'roll'|'rest'} the new state
   */
  step(dt) {
    if (this.state === 'rest') return this.state;
    const total = Math.min(Math.max(dt, 0), MAX_CALL_DT);
    const n = Math.max(1, Math.ceil(total / SUBSTEP - 1e-9));
    const h = total / n;
    for (let i = 0; i < n && this.state !== 'rest'; i++) {
      if (this.state === 'flight') this._flightStep(h);
      else this._rollStep(h);
      this.time += h;
      if (this.state !== 'rest' && this.time >= MAX_BALL_TIME) this._stop();
    }
    return this.state;
  }

  // ----- flight -------------------------------------------------------------------------------

  _accel(v, y) {
    const w = this.world;
    const ground = w.heightAt(this.pos[0], this.pos[2]);
    const f = windFactor(y - ground);
    const rel = [v[0] - this.wind[0] * f, v[1], v[2] - this.wind[1] * f];
    const speed = len(rel);
    const a = [0, -G, 0];
    if (speed < 1e-6) return a;
    const wxv = cross(this.spin, rel);
    const perp = len(wxv) / speed; // spin component perpendicular to the airflow
    const S = (R * perp) / speed;
    const cd = AERO.cd0 + AERO.cdS * S;
    const cl = S > 0 ? (AERO.clMax * S) / (S + AERO.clHalf) : 0;
    const kd = K * cd * speed;
    a[0] -= kd * rel[0]; a[1] -= kd * rel[1]; a[2] -= kd * rel[2];
    if (perp > 1e-9) {
      const kl = (K * cl * speed * speed) / len(wxv);
      a[0] += kl * wxv[0]; a[1] += kl * wxv[1]; a[2] += kl * wxv[2];
    }
    return a;
  }

  _flightStep(h) {
    const p = this.pos;
    const v = this.vel;
    const prev = [p[0], p[1], p[2]];
    // Midpoint (RK2) integration.
    const a1 = this._accel(v, p[1]);
    const vm = [v[0] + a1[0] * h / 2, v[1] + a1[1] * h / 2, v[2] + a1[2] * h / 2];
    const a2 = this._accel(vm, p[1] + vm[1] * h / 2);
    p[0] += vm[0] * h; p[1] += vm[1] * h; p[2] += vm[2] * h;
    v[0] += a2[0] * h; v[1] += a2[1] * h; v[2] += a2[2] * h;
    const decay = Math.exp(-AERO.spinDecay * h);
    this.spin[0] *= decay; this.spin[1] *= decay; this.spin[2] *= decay;
    this.apex = Math.max(this.apex, p[1] - this._launchY);

    if (!this._checkWorld()) return;
    this._trees(prev);
    if (this._buildings(prev)) return;

    const w = this.world;
    const ground = w.heightAt(p[0], p[2]);
    if (p[1] < ground + R) {
      p[1] = ground + R;
      this._landing();
    }
  }

  /** Track the last dry spot and stop the ball if it leaves the world. */
  _checkWorld() {
    const p = this.pos;
    if (!this.world.inBounds(p[0], p[2])) {
      this._stop('ob');
      return false;
    }
    if (this.world.surfaceAt(p[0], p[2]) !== SURFACE.WATER) this._lastDry = [p[0], p[2]];
    return true;
  }

  _landing() {
    const w = this.world;
    const p = this.pos;
    const v = this.vel;
    const code = w.surfaceAt(p[0], p[2]);
    const speed = len(v);
    if (!this.carry) this.carry = [p[0], p[2]];
    if (code === SURFACE.WATER) return this._intoWater(speed);
    if (this.hole && speed < 5 && Math.hypot(p[0] - this.hole[0], p[2] - this.hole[1]) < CUP_RADIUS) {
      return this._holed(speed);
    }
    this._impact(w.normalAt(p[0], p[2]), physFor(code));
  }

  /**
   * Bounce off a surface with outward normal n. Uses Penner's model: a landing ball dents
   * soft turf, which tilts the effective impact plane back towards the ball (crater angle);
   * then normal restitution plus friction that can reverse a high-backspin ball ("check").
   */
  _impact(n, phys) {
    const v = this.vel;
    const w = this.spin;
    const speedIn = len(v);
    let vn = dot(v, n);
    if (vn >= 0) return; // moving away already
    const vt = [v[0] - vn * n[0], v[1] - vn * n[1], v[2] - vn * n[2]];
    const vtLen = len(vt);
    // Crater angle: 15.4 deg at 18.6 m/s and a 44.4 deg landing on a green (Penner 2002).
    let nE = n;
    if (phys.crater > 0 && vtLen > 1e-6) {
      const theta = Math.atan2(-vn, vtLen);
      const tc = Math.min(0.5, phys.crater * (15.4 * Math.PI / 180) * (speedIn / 18.6) * (theta / (44.4 * Math.PI / 180)));
      const c = Math.cos(tc);
      const s = Math.sin(tc);
      nE = [c * n[0] - s * vt[0] / vtLen, c * n[1] - s * vt[1] / vtLen, c * n[2] - s * vt[2] / vtLen];
      vn = dot(v, nE);
      if (vn >= 0) { nE = n; vn = dot(v, n); }
    }
    const vtE = [v[0] - vn * nE[0], v[1] - vn * nE[1], v[2] - vn * nE[2]];
    const e = restitution(phys, -vn);
    // Slip velocity of the contact point (at -R * nE from the centre).
    const wxr = cross(w, [-R * nE[0], -R * nE[1], -R * nE[2]]);
    const u = [vtE[0] + wxr[0], vtE[1] + wxr[1], vtE[2] + wxr[2]];
    const uLen = len(u);
    let dvt = [0, 0, 0];
    if (uLen > 1e-9) {
      // Friction impulse, capped at the amount that brings the contact point to rest (rolling).
      const mag = Math.min(phys.mu * (1 + e) * -vn, (2 / 7) * uLen);
      dvt = [-mag * u[0] / uLen, -mag * u[1] / uLen, -mag * u[2] / uLen];
    }
    // Angular impulse from the friction force acting at the contact point: I = 2/5 m r^2.
    const dw = cross([-nE[0], -nE[1], -nE[2]], dvt);
    const kw = 5 / (2 * R);
    w[0] += kw * dw[0]; w[1] += kw * dw[1]; w[2] += kw * dw[2];
    const out = -e * vn;
    v[0] = vtE[0] + dvt[0] + out * nE[0];
    v[1] = vtE[1] + dvt[1] + out * nE[1];
    v[2] = vtE[2] + dvt[2] + out * nE[2];
    // Never leave the ball heading into the real surface.
    const vnOut = dot(v, n);
    if (vnOut < 0) { v[0] -= vnOut * n[0]; v[1] -= vnOut * n[1]; v[2] -= vnOut * n[2]; }
    if (speedIn > 0.8) this.events.push({ type: 'bounce', pos: [...this.pos], speed: speedIn });
    if (Math.max(0, vnOut) < 0.5) this._toRoll(n);
  }

  _toRoll(n) {
    const v = this.vel;
    const vn = dot(v, n);
    v[0] -= vn * n[0]; v[1] -= vn * n[1]; v[2] -= vn * n[2];
    // Rolling without slipping: omega = n x v / r.
    const s = cross(n, v);
    this.spin = [s[0] / R, s[1] / R, s[2] / R];
    this.state = 'roll';
  }

  // ----- trees and buildings ------------------------------------------------------------------

  _trees(prev) {
    const t = this.index.t;
    const p = this.pos;
    const ids = cellAt(t.cells, TREE_CELL, p[0], p[2]);
    if (!ids) return;
    const v = this.vel;
    for (const i of ids) {
      const dx = p[0] - t.x[i];
      const dz = p[2] - t.z[i];
      const d = Math.hypot(dx, dz);
      // Trunk: a vertical cylinder from the ground to the crown base.
      const rr = t.trunkR[i] + R;
      if (d < rr && p[1] < t.crownBase[i] && p[1] > t.base[i] - 1) {
        const nx = d > 1e-6 ? dx / d : -(v[0] / (Math.hypot(v[0], v[2]) || 1));
        const nz = d > 1e-6 ? dz / d : -(v[2] / (Math.hypot(v[0], v[2]) || 1));
        const vn = v[0] * nx + v[2] * nz;
        const speed = len(v);
        if (vn < 0) {
          v[0] -= 1.5 * vn * nx; v[2] -= 1.5 * vn * nz; // restitution 0.5 off the bark
          v[0] *= 0.8; v[1] *= 0.8; v[2] *= 0.8;
          this.spin = this.spin.map((s) => s * 0.4);
          this.events.push({ type: 'tree', pos: [...p], speed });
        }
        p[0] = t.x[i] + nx * (rr + 1e-3);
        p[2] = t.z[i] + nz * (rr + 1e-3);
        continue;
      }
      // Crown: an ellipsoid; each metre inside it risks clipping a branch.
      const cr = t.crownR[i];
      const dy = (p[1] - t.crownY[i]) / t.crownH[i];
      if ((d * d) / (cr * cr) + dy * dy < 1) {
        const dist = Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]);
        const chance = 1 - Math.exp(-BRANCH_RATE[t.kind[i]] * dist);
        if (this.rng() < chance) this._branch();
      }
    }
  }

  _branch() {
    const v = this.vel;
    const speed = len(v);
    if (speed < 0.5) return;
    // Random deflection: blend the current direction with a random direction, lose most of the speed.
    const u = 2 * this.rng() - 1;
    const phi = 2 * Math.PI * this.rng();
    const s = Math.sqrt(1 - u * u);
    const rnd = [s * Math.cos(phi), u, s * Math.sin(phi)];
    const dir = [v[0] / speed + 1.3 * rnd[0], v[1] / speed + 1.3 * rnd[1], v[2] / speed + 1.3 * rnd[2]];
    const dl = len(dir) || 1;
    const keep = 0.12 + 0.33 * this.rng();
    for (let k = 0; k < 3; k++) v[k] = (dir[k] / dl) * speed * keep;
    this.spin = this.spin.map((x) => x * 0.25);
    this.events.push({ type: 'tree', pos: [...this.pos], speed });
  }

  /** Returns true if the ball hit a building this substep. */
  _buildings(prev) {
    const b = this.index.b;
    if (!b.list.length) return false;
    const p = this.pos;
    const ids = cellAt(b.cells, BUILDING_CELL, p[0], p[2]);
    if (!ids) return false;
    for (const i of ids) {
      const bl = b.list[i];
      if (p[0] < bl.minX || p[0] > bl.maxX || p[2] < bl.minZ || p[2] > bl.maxZ) continue;
      if (p[1] - R > bl.top || !pointInBuilding(p[0], p[2], bl)) continue;
      const speed = len(this.vel);
      if (pointInBuilding(prev[0], prev[2], bl)) {
        // Came down onto the roof: a hard bounce; a ball that settles rolls off the eaves.
        p[1] = bl.top + R;
        if (this.state === 'roll') this.state = 'flight';
        this._impact([0, 1, 0], TURF.hard);
        if (this.state === 'roll' || this.vel[1] < 1.5) {
          const ox = p[0] - bl.cx;
          const oz = p[2] - bl.cz;
          const ol = Math.hypot(ox, oz) || 1;
          this.vel = [(2.5 * ox) / ol, 1.5, (2.5 * oz) / ol];
          this.state = 'flight';
        }
        return true;
      }
      // Crossed a wall: reflect off the nearest edge.
      const courtyard = bl.courtyards?.find(ring => pointInPolygon(prev[0], prev[2], ring));
      const [nx, nz] = wallNormal(courtyard ?? bl.poly, prev[0], prev[2], courtyard ? -1 : 1);
      const v = this.vel;
      const vn = v[0] * nx + v[2] * nz;
      if (vn < 0) {
        v[0] -= 1.45 * vn * nx; v[2] -= 1.45 * vn * nz; // restitution 0.45
        v[0] *= 0.85; v[2] *= 0.85;
      }
      p[0] = prev[0]; p[1] = prev[1]; p[2] = prev[2];
      this.events.push({ type: 'wall', pos: [...p], speed });
      return true;
    }
    return false;
  }

  // ----- rolling ------------------------------------------------------------------------------

  _rollStep(h) {
    const w = this.world;
    const p = this.pos;
    const v = this.vel;
    const prev = [p[0], p[1], p[2]];
    const n = w.normalAt(p[0], p[2]);
    const phys = physFor(w.surfaceAt(p[0], p[2]));
    // Gravity along the slope; a rolling solid sphere feels 5/7 of it.
    const gn = -G * n[1];
    const slope = [(5 / 7) * -gn * n[0], (5 / 7) * (-G - gn * n[1]), (5 / 7) * -gn * n[2]];
    const pull = len(slope);
    const vn = dot(v, n);
    v[0] -= vn * n[0]; v[1] -= vn * n[1]; v[2] -= vn * n[2];
    v[0] += slope[0] * h; v[1] += slope[1] * h; v[2] += slope[2] * h;
    const speed = len(v);
    const decel = (phys.roll[0] + phys.roll[1] * speed) * h;
    if (speed <= decel) {
      if (pull <= Math.max(phys.hold, phys.roll[0])) {
        v[0] = 0; v[1] = 0; v[2] = 0;
        if (this.hole) this._cup(prev);
        if (this.state !== 'rest') this._stop();
        return;
      }
      v[0] = 0; v[1] = 0; v[2] = 0;
    } else {
      const k = (speed - decel) / speed;
      v[0] *= k; v[1] *= k; v[2] *= k;
    }
    p[0] += v[0] * h; p[2] += v[2] * h;
    const ground = w.heightAt(p[0], p[2]);
    // Leave the ground over a crest when gravity cannot keep the ball on it.
    const ballistic = prev[1] + v[1] * h - 0.5 * G * h * h;
    if (speed > 2 && ballistic > ground + R + 0.004) {
      p[1] = ballistic;
      v[1] -= G * h;
      this.state = 'flight';
      this._overCup = false;
    } else {
      p[1] = ground + R;
    }
    const s = cross(n, v);
    this.spin = [s[0] / R, s[1] / R, s[2] / R];

    if (!this._checkWorld()) return;
    if (w.surfaceAt(p[0], p[2]) === SURFACE.WATER) return this._intoWater(speed);
    this._trees(prev);
    if (this._buildings(prev)) return;
    if (this.hole && this.state === 'roll') this._cup(prev);
  }

  /** Sweep the rolled segment against the opening, including a contact between two outside positions. */
  _cup(prev) {
    const p = this.pos;
    const v = this.vel;
    const x = p[0] - this.hole[0];
    const z = p[2] - this.hole[1];
    const inside = x * x + z * z < CUP_RADIUS_SQ;
    const wasInside = this._overCup;
    this._overCup = inside;
    if (!inside) {
      if (wasInside) return;
      const dx = p[0] - prev[0];
      const dz = p[2] - prev[2];
      if (Math.abs(x) >= CUP_RADIUS + Math.abs(dx) || Math.abs(z) >= CUP_RADIUS + Math.abs(dz)) return;
      const travelSq = dx * dx + dz * dz;
      if (travelSq === 0) return;
      const t = Math.max(0, Math.min(1, (x * dx + z * dz) / travelSq));
      if ((x - t * dx) ** 2 + (z - t * dz) ** 2 >= CUP_RADIUS_SQ) return;
    }
    const speed = Math.hypot(v[0], v[2]);
    if (inside && speed < 1e-6) return this._holed(0);
    if (wasInside || speed < 1e-6) return;
    // The chord through the opening gives the time the ball has to fall. A grazing touch
    // has little time to drop and little contact with the lip to change its course.
    const miss = (v[0] * z - v[2] * x) / (speed * CUP_RADIUS);
    const chord = Math.sqrt(Math.max(0, 1 - miss * miss));
    if (speed <= CENTER_DROP_SPEED * chord) return this._holed(speed);
    const ang = 0.45 * miss * chord;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const vx = v[0] * c - v[2] * s;
    const vz = v[0] * s + v[2] * c;
    const keep = 1 - 0.15 * chord;
    v[0] = vx * keep; v[2] = vz * keep; v[1] *= keep;
  }

  // ----- endings ------------------------------------------------------------------------------

  _holed(speed) {
    const [cx, cz] = this.hole;
    this.pos[0] = cx; this.pos[2] = cz;
    this.pos[1] = this.world.heightAt(cx, cz) - 0.08;
    this.events.push({ type: 'cup', pos: [...this.pos], speed });
    this._halt('holed');
  }

  _intoWater(speed) {
    this.waterEntry = this._lastDry ? [...this._lastDry] : [this.pos[0], this.pos[2]];
    if (!this.carry) this.carry = [this.pos[0], this.pos[2]];
    this.events.push({ type: 'splash', pos: [...this.pos], speed });
    this._halt('water');
  }

  /** Stop where the ball is; the result follows from the spot unless given. */
  _stop(result) {
    if (!result) {
      const [x, , z] = this.pos;
      const w = this.world;
      if (!w.inBounds(x, z) || !w.inProperty(x, z) || w.surfaceAt(x, z) === SURFACE.OB) result = 'ob';
      else if (w.surfaceAt(x, z) === SURFACE.WATER) result = 'water';
      else result = 'ok';
      if (result === 'water' && !this.waterEntry) this.waterEntry = this._lastDry ? [...this._lastDry] : [x, z];
    }
    this._halt(result);
  }

  _halt(result) {
    this.vel[0] = 0; this.vel[1] = 0; this.vel[2] = 0;
    this.spin[0] = 0; this.spin[1] = 0; this.spin[2] = 0;
    this.state = 'rest';
    this.result = result;
  }
}

/** Outward horizontal unit normal of the polygon edge nearest to (x, z). */
function wallNormal(poly, x, z, side = 1) {
  let best = Infinity;
  let out = [0, 1];
  let cx = 0;
  let cz = 0;
  for (const [px, pz] of poly) { cx += px; cz += pz; }
  cx /= poly.length; cz /= poly.length;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j];
    const [bx, bz] = poly[i];
    const ex = bx - ax;
    const ez = bz - az;
    const l2 = ex * ex + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2));
    const d = Math.hypot(x - (ax + t * ex), z - (az + t * ez));
    if (d < best) {
      best = d;
      const l = Math.sqrt(l2);
      let nx = ez / l;
      let nz = -ex / l;
      // Point away from the footprint's centre.
      if (nx * (ax - cx) + nz * (az - cz) < 0) { nx = -nx; nz = -nz; }
      out = [side * nx, side * nz];
    }
  }
  return out;
}

/**
 * Run a shot to completion (or until maxTime simulated seconds).
 * @param {import('./world.js').World} world
 * @param {{wind?: number[], rng?: () => number}} env
 * @param {{pos: number[], vel: number[], spin?: number[]}} launch
 * @param {{maxTime?: number, hole?: number[]}} [opts]
 * @returns {{carry: number[], rest: number[], result: string, apex: number, time: number, waterEntry: number[]|null, events: object[]}}
 *   carry is the first ground contact [x, z] (the rest spot if the ball never landed).
 */
export function simulateShot(world, env, launch, { maxTime = 60, hole } = {}) {
  const sim = new BallSim(world, env ?? {});
  if (hole) sim.setHole(hole);
  sim.launch(launch);
  while (sim.state !== 'rest' && sim.time < maxTime - 1e-9) {
    sim.step(Math.min(MAX_CALL_DT, maxTime - sim.time));
  }
  if (sim.state !== 'rest') sim._stop();
  return {
    carry: sim.carry ?? [sim.pos[0], sim.pos[2]],
    rest: [...sim.pos],
    result: sim.result,
    apex: sim.apex,
    time: sim.time,
    waterEntry: sim.waterEntry,
    events: sim.events,
  };
}

/**
 * A minimal flat world (ground at y = 0, one surface everywhere, no trees or buildings).
 * Used by clubs.js to build carry tables; handy for tools and tests.
 * @param {number} [surface]
 */
export function flatWorld(surface = SURFACE.FAIRWAY) {
  return {
    trees: new Float32Array(0),
    course: { buildings: [] },
    heightAt: () => 0,
    normalAt: () => [0, 1, 0],
    surfaceAt: () => surface,
    inBounds: () => true,
    inProperty: () => true,
  };
}
