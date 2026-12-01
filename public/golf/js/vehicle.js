// Drivable vehicles and a helicopter for free roam. Pure: no DOM, no three.js, no clock, no randomness.
//
// Coordinates are metres, X east, Y up, Z south. A heading h points along [sin h, 0, -cos h]: 0 is north, +pi/2 east,
// and steering right increases it. Arcade handling: a bicycle model with speed-dependent steering, lateral grip that
// lets the rear slide under the handbrake or in sharp fast turns, engine braking and reverse.
import { SURFACE } from './config.js';
import { CART } from './cartmodel.js';
import { pointInPolygon } from './world.js';

const G = 9.81;
const SUB_DT = 1 / 60;
const MAX_DT = 0.25;
const MICRO = 0.25; // longest move of any footprint point between collision checks
const SAMPLE = 0.3; // spacing of footprint samples checked against building cells and the world edge
const CONTACT_PASSES = 3;
const SKIN = 0.02; // gap left after touching something
const WALL_BOUNCE = 0.15;
const CAR_BOUNCE = 0.2;
const HIT_REPORT = 0.5; // closing speeds below this are resting contact, not hits
const DAMAGE_K = 0.3; // health lost per (m/s)^2 of closing speed above the threshold
const DAMAGE_FROM = 2;
const BODY_HIT = 3;
const DEEP_WATER_DEPTH = 0.5;
const HANDBRAKE_GRIP = 0.3;
const HANDBRAKE_YAW = 1.6;
const HANDBRAKE_DECEL = 4;
const SCRUB = 0.5; // m/s2 of forward speed lost while sliding
const WRECK_DRAG = 3;
const STALL_DRAG = 8;
const ROLLING = 0.15;
const AERO = 0.0004;

const spec = (s) => Object.freeze(s);

/**
 * Vehicle kinds. Sizes in metres, mass in kg, speeds in m/s, accel and brake in m/s2.
 * Beyond the shared fields: `wheelbase`, `maxSteer` (rad), `reverseSpeed`, `reverseAccel`, `fade` (share of
 * acceleration lost at top speed), `taper` (acceleration fades over this last bit below the target speed),
 * `engineBrake` (coasting drag at speed), `steerLat` (steering is limited so the turn asks for at most this lateral
 * accel), `steerRate`/`steerReturn` (rad/s), `grip` (lateral m/s2 the tyres hold on a road), `offroad` (multiplier on
 * the off-road speed share), `seatHeight`. The cart copies the golf cart (cartmodel.js) exactly.
 * `heli` adds `rotorRadius`, `climb` (m/s at full collective) and `ceiling` (m above the ground).
 */
export const VEHICLES = Object.freeze({
  car: spec({
    length: 4.6, width: 1.8, height: 1.45, mass: 1400, topSpeed: 42, accel: 4.0, brake: 9, seats: 4, health: 100,
    wheelbase: 2.7, maxSteer: 0.5, reverseSpeed: 8, reverseAccel: 3, fade: 0.85, taper: 0.8, engineBrake: 0.8,
    steerLat: 11, steerRate: 2.2, steerReturn: 3, grip: 10, offroad: 1, seatHeight: 0.55,
  }),
  suv: spec({
    length: 4.9, width: 1.95, height: 1.75, mass: 2000, topSpeed: 38, accel: 3.4, brake: 8.5, seats: 5, health: 120,
    wheelbase: 2.85, maxSteer: 0.5, reverseSpeed: 7, reverseAccel: 2.8, fade: 0.85, taper: 0.8, engineBrake: 0.9,
    steerLat: 10, steerRate: 2, steerReturn: 2.8, grip: 9, offroad: 1.3, seatHeight: 0.7,
  }),
  pickup: spec({
    length: 5.7, width: 2.0, height: 1.85, mass: 2200, topSpeed: 37, accel: 3.3, brake: 8, seats: 4, health: 130,
    wheelbase: 3.4, maxSteer: 0.5, reverseSpeed: 7, reverseAccel: 2.8, fade: 0.85, taper: 0.8, engineBrake: 0.9,
    steerLat: 9.5, steerRate: 2, steerReturn: 2.8, grip: 8.5, offroad: 1.3, seatHeight: 0.75,
  }),
  truck: spec({
    length: 8.5, width: 2.5, height: 3.4, mass: 9000, topSpeed: 30, accel: 1.6, brake: 6, seats: 2, health: 300,
    wheelbase: 5.2, maxSteer: 0.5, reverseSpeed: 5, reverseAccel: 1.5, fade: 0.9, taper: 0.8, engineBrake: 1.0,
    steerLat: 6, steerRate: 1.4, steerReturn: 2, grip: 7, offroad: 1.1, seatHeight: 1.4,
  }),
  police: spec({
    length: 4.9, width: 1.9, height: 1.5, mass: 1700, topSpeed: 46, accel: 4.6, brake: 9.5, seats: 4, health: 140,
    wheelbase: 2.85, maxSteer: 0.5, reverseSpeed: 9, reverseAccel: 3.2, fade: 0.85, taper: 0.8, engineBrake: 0.8,
    steerLat: 12, steerRate: 2.4, steerReturn: 3.2, grip: 11, offroad: 1.1, seatHeight: 0.55,
  }),
  cart: spec({
    length: CART.length, width: CART.width, height: 1.8, mass: 450, topSpeed: CART.topSpeed, accel: 2.8, brake: 6.5,
    seats: 2, health: 60, wheelbase: CART.wheelbase, maxSteer: CART.maxSteer, reverseSpeed: CART.reverseSpeed,
    reverseAccel: 1.8, fade: 0, taper: 0.8, engineBrake: 1.2, steerLat: 4.5, steerRate: 1.6, steerReturn: 2.4, grip: 6,
    offroad: 1, seatHeight: 0.45, roughSpeed: CART.roughSpeed, roughAccel: 1.6, roughDrag: 0.8, overSpeed: 2.5,
    maxSpeed: 9, slopePull: 0.3, cart: true,
  }),
  heli: spec({
    length: 10, width: 2.4, height: 3.2, mass: 1300, topSpeed: 58, accel: 3.8, brake: 3, seats: 4, health: 150,
    seatHeight: 0.9, rotorRadius: 5, climb: 7.85, ceiling: 250,
  }),
  coupe: spec({
    name: 'Meridian GT', length: 4.48, width: 1.88, height: 1.26, mass: 1330, topSpeed: 54, accel: 6.8, brake: 11.2,
    seats: 2, health: 95, wheelbase: 2.66, maxSteer: 0.5, reverseSpeed: 9, reverseAccel: 3.4,
    fade: 0.82, taper: 0.85, engineBrake: 0.82, steerLat: 13.2, steerRate: 2.7, steerReturn: 3.3,
    grip: 12.4, offroad: 0.88, seatHeight: 0.27,
  }),
  rally: spec({
    name: 'Switchback Rally', length: 4.08, width: 1.80, height: 1.49, mass: 1210, topSpeed: 44, accel: 5.7, brake: 10,
    seats: 4, health: 112, wheelbase: 2.47, maxSteer: 0.56, reverseSpeed: 8, reverseAccel: 3.2,
    fade: 0.83, taper: 0.85, engineBrake: 0.92, steerLat: 12, steerRate: 2.8, steerReturn: 3.2,
    grip: 11, offroad: 1.52, seatHeight: 0.50,
  }),
});

const DRIVABLE = new Set(Object.keys(VEHICLES).filter((kind) => kind !== 'heli'));

// Surface effects for road vehicles: [top speed share, lateral grip share, acceleration share, extra drag m/s2].
const SURF = [];
const setSurf = (codes, row) => { for (const c of codes) SURF[c] = row; };
setSurf([SURFACE.ROAD, SURFACE.PATH], [1, 1, 1, 0]);
setSurf([SURFACE.FAIRWAY, SURFACE.FRINGE, SURFACE.TEE, SURFACE.GREEN], [0.6, 0.75, 0.8, 0.5]);
setSurf([SURFACE.ROUGH, SURFACE.OB, SURFACE.BUILDING, SURFACE.WATER], [0.45, 0.65, 0.7, 1]);
setSurf([SURFACE.SAND], [0.25, 0.5, 0.5, 2.5]);
const surfRow = (code) => SURF[code] ?? SURF[SURFACE.ROUGH];

// The golf cart's own surface rules (cartmodel.js), minus its no-go list: greens and tees are drivable here.
const CART_FAST = new Set([SURFACE.PATH, SURFACE.ROAD, SURFACE.FAIRWAY, SURFACE.FRINGE]);

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const trunkRadius = (h) => 0.07 + 0.016 * h;
const dimsOf = (o) => {
  const s = VEHICLES[o.kind];
  return [o.length ?? s?.length ?? 4.6, o.width ?? s?.width ?? 1.8];
};
const massOf = (o) => o.mass ?? VEHICLES[o.kind]?.mass ?? 1500;

/**
 * A new road vehicle (or golf cart) at rest. y, pitch and roll come from the ground on the first step.
 * @param {'car'|'suv'|'pickup'|'truck'|'police'|'cart'|'coupe'|'rally'} kind
 * @param {[number, number]} pos [x, z]
 * @param {number} heading radians
 * @param {{id?: *, colour?: number}} [options]
 * @returns {{id:*, kind:string, x:number, y:number, z:number, heading:number, speed:number, lat:number, slip:number,
 *   steer:number, pitch:number, roll:number, health:number, colour:number, driver:*, wrecked:boolean}}
 *   speed is the signed forward speed, lat the sideways speed (+ right) while sliding, slip the angle between the
 *   heading and the direction of travel (+ when sliding to the right), steer the front-wheel angle (+ right), pitch
 *   positive nose up, roll positive when the left side is higher.
 */
export function newVehicle(kind, [x, z], heading = 0, { id = null, colour = 0xb0b4b8 } = {}) {
  if (!DRIVABLE.has(kind)) throw new Error(`Unknown vehicle kind ${kind}`);
  return {
    id, kind, x, y: 0, z, heading, speed: 0, lat: 0, slip: 0, steer: 0, pitch: 0, roll: 0,
    health: VEHICLES[kind].health, colour, driver: null, wrecked: false,
  };
}

// ---------- geometry ----------

/** An oriented rectangle: centre, forward and right unit vectors, half length and half width. */
function box(x, z, heading, length, width) {
  return { x, z, fx: Math.sin(heading), fz: -Math.cos(heading), rx: Math.cos(heading), rz: Math.sin(heading), hl: length / 2, hw: width / 2 };
}

function corners(b) {
  const out = [];
  for (const [a, c] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
    out.push([b.x + b.fx * b.hl * a + b.rx * b.hw * c, b.z + b.fz * b.hl * a + b.rz * b.hw * c]);
  }
  return out;
}

function inBox(b, px, pz) {
  const dx = px - b.x;
  const dz = pz - b.z;
  return Math.abs(dx * b.fx + dz * b.fz) <= b.hl && Math.abs(dx * b.rx + dz * b.rz) <= b.hw;
}

/** Closest point of a rectangle to a point, and the distance (0 inside). */
function closestOnBox(b, px, pz) {
  const dx = px - b.x;
  const dz = pz - b.z;
  const a = clamp(dx * b.fx + dz * b.fz, -b.hl, b.hl);
  const c = clamp(dx * b.rx + dz * b.rz, -b.hw, b.hw);
  const qx = b.x + b.fx * a + b.rx * c;
  const qz = b.z + b.fz * a + b.rz * c;
  return { qx, qz, d: Math.hypot(px - qx, pz - qz) };
}

function segIntersect(ax, az, bx, bz, cx, cz, dx, dz) {
  const rX = bx - ax;
  const rZ = bz - az;
  const sX = dx - cx;
  const sZ = dz - cz;
  const den = rX * sZ - rZ * sX;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((cx - ax) * sZ - (cz - az) * sX) / den;
  const u = ((cx - ax) * rZ - (cz - az) * rX) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [ax + t * rX, az + t * rZ] : null;
}

/** A point where a rectangle and a polygon overlap, or null when they do not. */
function boxPolygon(b, poly, cs) {
  for (const p of poly) if (inBox(b, p[0], p[1])) return p;
  for (const c of cs) if (pointInPolygon(c[0], c[1], poly)) return c;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    for (let k = 0; k < 4; k++) {
      const a = cs[k];
      const c = cs[(k + 1) % 4];
      const hit = segIntersect(a[0], a[1], c[0], c[1], poly[j][0], poly[j][1], poly[i][0], poly[i][1]);
      if (hit) return hit;
    }
  }
  return null;
}

/** Separating-axis test of two rectangles: the smallest push {nx, nz, depth} moving `a` out of `b`, or null. */
function sat(a, b) {
  const axes = [[a.fx, a.fz], [a.rx, a.rz], [b.fx, b.fz], [b.rx, b.rz]];
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  let best = null;
  for (const [ux, uz] of axes) {
    const ra = a.hl * Math.abs(a.fx * ux + a.fz * uz) + a.hw * Math.abs(a.rx * ux + a.rz * uz);
    const rb = b.hl * Math.abs(b.fx * ux + b.fz * uz) + b.hw * Math.abs(b.rx * ux + b.rz * uz);
    const d = dx * ux + dz * uz;
    const depth = ra + rb - Math.abs(d);
    if (depth <= 1e-9) return null;
    if (!best || depth < best.depth) {
      const s = d < 0 ? -1 : 1;
      best = { nx: ux * s, nz: uz * s, depth };
    }
  }
  return best;
}

const boxOf = (o) => {
  const [l, w] = dimsOf(o);
  return box(o.x, o.z, o.heading ?? 0, l, w);
};

/**
 * Whether two vehicles' footprints overlap. Each is `{x, z, heading, kind}` or carries its own `length` and `width`
 * (traffic cars do).
 * @returns {boolean}
 */
export function overlaps(a, b) {
  return sat(boxOf(a), boxOf(b)) !== null;
}

// ---------- world lookups ----------

const cache = new WeakMap();

/** Per-world buckets of building outlines, and the largest trunk and crown. */
function worldIndex(world) {
  let idx = cache.get(world);
  if (idx) return idx;
  const list = world.course?.buildings ?? [];
  const cell = 24;
  const map = new Map();
  list.forEach((b, n) => {
    if (b.kind === 'carport') return;
    const xs = b.poly.map((p) => p[0]);
    const zs = b.poly.map((p) => p[1]);
    for (let i = Math.floor(Math.min(...xs) / cell); i <= Math.floor(Math.max(...xs) / cell); i++) {
      for (let j = Math.floor(Math.min(...zs) / cell); j <= Math.floor(Math.max(...zs) / cell); j++) {
        const k = `${i},${j}`;
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(n);
      }
    }
  });
  const t = world.trees ?? new Float32Array(0);
  let maxTrunk = 0;
  let maxCrown = 0;
  for (let k = 0; k + 4 < t.length; k += 5) {
    maxTrunk = Math.max(maxTrunk, trunkRadius(t[k + 2]));
    maxCrown = Math.max(maxCrown, t[k + 3]);
  }
  idx = { list, map, cell, maxTrunk, maxCrown };
  cache.set(world, idx);
  return idx;
}

function buildingsNear(world, x0, z0, x1, z1) {
  const { list, map, cell } = worldIndex(world);
  const out = new Set();
  for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) {
    for (let j = Math.floor(z0 / cell); j <= Math.floor(z1 / cell); j++) {
      for (const n of map.get(`${i},${j}`) ?? []) out.add(n);
    }
  }
  return [...out].map((n) => [n, list[n]]);
}

const buildingId = (world, b) => b?.id ?? (b ? world.course.buildings.indexOf(b) : null);

/** True where a road vehicle can never be: outside the world, a building cell or a building outline. */
function solidAt(world, x, z) {
  return !world.inBounds(x, z) || world.surfaceAt(x, z) === SURFACE.BUILDING || world.buildingAt(x, z) !== null;
}

/** Direction away from solid ground around a point, by probing a ring; `fx, fz` when it cannot tell. */
function wallNormal(world, px, pz, fx, fz) {
  let sx = 0;
  let sz = 0;
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8;
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (const r of [0.35, 0.8]) if (!solidAt(world, px + c * r, pz + s * r)) { sx += c; sz += s; }
  }
  const l = Math.hypot(sx, sz);
  if (l < 1e-6) {
    const m = Math.hypot(fx, fz) || 1;
    return [fx / m, fz / m];
  }
  return [sx / l, sz / l];
}

/**
 * The first thing a footprint at this pose touches: `{kind, id, nx, nz, other?}` with the normal pointing out of the
 * obstacle, or null when the pose is clear.
 */
function contactAt(world, x, z, heading, length, width, ctx, withVehicles = true) {
  const b = box(x, z, heading, length, width);
  // World edge and building cells, sampled round the outline.
  const nl = Math.ceil(length / SAMPLE);
  const nw = Math.ceil(width / SAMPLE);
  const test = (a, c) => {
    const px = x + b.fx * a + b.rx * c;
    const pz = z + b.fz * a + b.rz * c;
    if (!world.inBounds(px, pz)) return { px, pz, id: null };
    if (world.surfaceAt(px, pz) === SURFACE.BUILDING) return { px, pz, id: buildingId(world, world.buildingAt(px, pz)) };
    return null;
  };
  let hit = null;
  for (let i = 0; i <= nl && !hit; i++) {
    const a = -b.hl + (length * i) / nl;
    hit = test(a, -b.hw) ?? test(a, b.hw);
  }
  for (let j = 1; j < nw && !hit; j++) {
    const c = -b.hw + (width * j) / nw;
    hit = test(-b.hl, c) ?? test(b.hl, c);
  }
  if (!hit) {
    const cs = corners(b);
    const xs = cs.map((p) => p[0]);
    const zs = cs.map((p) => p[1]);
    for (const [n, bd] of buildingsNear(world, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs))) {
      const p = boxPolygon(b, bd.poly, cs);
      if (p) { hit = { px: p[0], pz: p[1], id: bd.id ?? n }; break; }
    }
  }
  if (hit) {
    const [nx, nz] = wallNormal(world, hit.px, hit.pz, x - hit.px, z - hit.pz);
    return { kind: 'wall', id: hit.id, nx, nz };
  }
  // Tree trunks, exactly.
  const t = world.trees;
  if (t && t.length) {
    const { maxTrunk } = worldIndex(world);
    for (const n of world.treesNear(x, z, Math.hypot(b.hl, b.hw) + maxTrunk)) {
      const tx = t[n * 5];
      const tz = t[n * 5 + 1];
      const r = trunkRadius(t[n * 5 + 2]);
      const q = closestOnBox(b, tx, tz);
      if (q.d < r) {
        let nx = q.qx - tx;
        let nz = q.qz - tz;
        let l = Math.hypot(nx, nz);
        if (l < 1e-9) { nx = x - tx; nz = z - tz; l = Math.hypot(nx, nz) || 1; }
        return { kind: 'tree', id: n, nx: nx / l, nz: nz / l };
      }
    }
  }
  if (withVehicles) {
    for (const o of ctx.others) {
      if (ctx.ignore.has(o)) continue;
      const s = sat(b, boxOf(o));
      if (s) return { kind: 'vehicle', id: o.id, nx: s.nx, nz: s.nz, other: o };
    }
  }
  return null;
}

// ---------- driving ----------

function steerLimit(s, speed) {
  const v2 = speed * speed;
  return v2 < 1e-6 ? s.maxSteer : Math.min(s.maxSteer, Math.atan((s.steerLat * s.wheelbase) / v2));
}

/** Whether the water is deep enough to wreck a road vehicle. */
export function isDeepVehicleWater(water) {
  return (water?.depth ?? 0) >= DEEP_WATER_DEPTH;
}

/** New forward speed from the engine, brakes and slope, for one substep. */
function longitudinal(v, s, input, code, water, grade, h) {
  let sp = v.speed;
  const throttle = v.wrecked ? 0 : clamp(num(input.throttle), -1, 1);
  const deep = isDeepVehicleWater(water);
  if (v.wrecked) {
    const drag = (deep ? STALL_DRAG : WRECK_DRAG) * h;
    return Math.abs(sp) <= drag ? 0 : sp - Math.sign(sp) * drag;
  }
  const shallow = water ? 0.15 : 1;
  if (s.cart) {
    // cartmodel.js, step for step.
    const rough = !CART_FAST.has(code);
    const pull = -G * s.slopePull * (grade / Math.sqrt(1 + grade * grade));
    const top = (CART_FAST.has(code) ? s.topSpeed : code === SURFACE.ROUGH ? s.roughSpeed : s.roughSpeed * 0.6) * shallow;
    if (input.brake) {
      sp = sp > 0 ? Math.max(0, sp - s.brake * h) : Math.min(0, sp + s.brake * h);
    } else if (throttle > 0.01) {
      if (sp < -0.05) sp = Math.min(0, sp + s.brake * h);
      else {
        const cap = clamp(top * (1 - 2 * grade), 0.35 * top, s.maxSpeed) * throttle;
        if (sp < cap) {
          const a = (rough ? s.roughAccel : s.accel) * throttle * Math.min(1, (cap - sp) / s.taper) + Math.min(0, pull);
          sp = Math.min(cap, sp + a * h);
        } else sp = Math.max(cap, sp - s.overSpeed * h);
      }
    } else if (throttle < -0.01) {
      if (sp > 0.05) sp = Math.max(0, sp - s.brake * 0.8 * h);
      else {
        const cap = -s.reverseSpeed * -throttle;
        if (sp > cap) sp = Math.max(cap, sp - s.reverseAccel * -throttle * Math.min(1, (sp - cap) / s.taper) * h);
        else sp = Math.min(cap, sp + s.overSpeed * h);
      }
    } else {
      const drag = s.engineBrake + (rough ? s.roughDrag : 0);
      if (Math.abs(sp) < 0.15 && Math.abs(pull) < drag) sp = 0;
      else {
        const next = sp + (pull - Math.sign(sp) * drag) * h;
        sp = Math.sign(next) !== Math.sign(sp) && sp !== 0 ? 0 : next;
      }
    }
    if (water && Math.abs(sp) > top) sp -= Math.sign(sp) * Math.min(Math.abs(sp) - top, 5 * h);
    return clamp(sp, -s.reverseSpeed, s.maxSpeed);
  }

  const [speedShare, , accelShare, extraDrag] = surfRow(code);
  const top = s.topSpeed * Math.min(1, speedShare * (speedShare < 1 ? s.offroad : 1)) * shallow;
  const pull = -G * (grade / Math.sqrt(1 + grade * grade));
  const over = 2 + extraDrag + (water ? 10 : 0);
  if (input.handbrake && Math.abs(sp) < 1 && throttle <= 0.01) return 0;
  if (input.brake) {
    return Math.abs(sp) <= s.brake * h ? 0 : sp - Math.sign(sp) * s.brake * h;
  }
  if (throttle > 0.01 && sp >= -0.05) {
    const cap = top * throttle;
    if (sp < cap) {
      const a = s.accel * (v.engineTune ? 1.18 : 1) * accelShare * throttle * Math.max(0.05, 1 - s.fade * (sp / s.topSpeed) ** 2)
        * Math.min(1, (cap - sp) / s.taper) + pull;
      sp = Math.min(cap, sp + a * h);
    } else sp = Math.max(cap, sp - over * h);
  } else if (throttle > 0.01) {
    sp = Math.min(0, sp + s.brake * h);
  } else if (throttle < -0.01 && sp > 0.05) {
    sp = Math.max(0, sp - s.brake * 0.8 * h);
  } else if (throttle < -0.01) {
    const cap = -s.reverseSpeed * -throttle * shallow;
    if (sp > cap) sp = Math.max(cap, sp + (-s.reverseAccel * -throttle * Math.min(1, (sp - cap) / s.taper) + pull) * h);
    else sp = Math.min(cap, sp + over * h);
  } else {
    // Coasting: rolling resistance, engine braking that fades at walking pace, air drag, and the slope.
    const drag = ROLLING + extraDrag + s.engineBrake * Math.min(1, Math.abs(sp) / 5) + AERO * sp * sp + (water ? 5 : 0);
    if (Math.abs(sp) < 0.1 && Math.abs(pull) < ROLLING + extraDrag) sp = 0;
    else {
      const next = sp + (pull - Math.sign(sp) * drag) * h;
      sp = Math.sign(next) !== Math.sign(sp) && sp !== 0 ? 0 : next;
    }
  }
  if (input.handbrake) sp = Math.abs(sp) <= HANDBRAKE_DECEL * h ? 0 : sp - Math.sign(sp) * HANDBRAKE_DECEL * h;
  return clamp(sp, -s.reverseSpeed, s.topSpeed * 1.15);
}

function addHit(hits, kind, id, speed, extra) {
  const key = `${kind}:${id}`;
  const old = hits.get(key);
  if (!old || speed > old.speed) hits.set(key, { kind, id, speed, ...extra });
}

function damage(target, closing) {
  if (closing <= DAMAGE_FROM || target.protected || !Number.isFinite(target.health)) return;
  target.health = Math.max(0, target.health - DAMAGE_K * (closing * closing - DAMAGE_FROM * DAMAGE_FROM));
  if (target.health === 0) target.wrecked = true;
}

/** Take the part of the velocity going into an obstacle out, exchange momentum with a vehicle, report and damage. */
function respond(v, s, c, hits) {
  const fx = Math.sin(v.heading);
  const fz = -Math.cos(v.heading);
  let vx = v.speed * fx - v.lat * fz;
  let vz = v.speed * fz + v.lat * fx;
  let closing = 0;
  if (c.kind === 'vehicle') {
    const o = c.other;
    const ofx = Math.sin(o.heading ?? 0);
    const ofz = -Math.cos(o.heading ?? 0);
    const osp = Number.isFinite(o.speed) ? o.speed : 0;
    const olat = Number.isFinite(o.lat) ? o.lat : 0;
    let ovx = osp * ofx - olat * ofz;
    let ovz = osp * ofz + olat * ofx;
    const rel = (vx - ovx) * c.nx + (vz - ovz) * c.nz;
    if (rel < 0) {
      closing = -rel;
      const m = s.mass;
      const mo = o.protected ? Infinity : massOf(o);
      const j = (-(1 + CAR_BOUNCE) * rel) / (1 / m + 1 / mo);
      vx += (j / m) * c.nx;
      vz += (j / m) * c.nz;
      if (!o.protected && Number.isFinite(o.speed)) {
        ovx -= (j / mo) * c.nx;
        ovz -= (j / mo) * c.nz;
        o.speed = ovx * ofx + ovz * ofz;
        o.lat = -ovx * ofz + ovz * ofx;
        damage(o, closing);
      }
    }
  } else {
    const vn = vx * c.nx + vz * c.nz;
    if (vn < 0) {
      closing = -vn;
      vx -= (1 + WALL_BOUNCE) * vn * c.nx;
      vz -= (1 + WALL_BOUNCE) * vn * c.nz;
    }
  }
  v.speed = vx * fx + vz * fz;
  v.lat = -vx * fz + vz * fx;
  if (closing > HIT_REPORT) addHit(hits, c.kind, c.id, closing);
  damage(v, closing);
}

/** Move as far along (dx, dz, dh) as the world allows; returns the fraction moved and what stopped it. */
function sweep(v, s, world, ctx, dx, dz, dh) {
  const x0 = v.x;
  const z0 = v.z;
  const h0 = v.heading;
  const reach = Math.hypot(dx, dz) + Math.abs(dh) * Math.hypot(s.length / 2, s.width / 2);
  const n = Math.max(1, Math.ceil(reach / MICRO));
  const at = (t) => contactAt(world, x0 + dx * t, z0 + dz * t, h0 + dh * t, s.length, s.width, ctx, true);
  let lo = 0;
  let found = null;
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    const c = ctx.ghost ? null : at(t);
    if (!c) { lo = t; continue; }
    found = c;
    let hi = t;
    for (let it = 0; it < 5; it++) {
      const mid = (lo + hi) / 2;
      const cm = at(mid);
      if (cm) { hi = mid; found = cm; } else lo = mid;
    }
    break;
  }
  v.x = x0 + dx * lo;
  v.z = z0 + dz * lo;
  v.heading = h0 + dh * lo;
  return { frac: lo, contact: found };
}

/** Separate from vehicles overlapping at the start of a step, sharing the push by mass. */
function depenetrate(v, s, world, ctx) {
  for (const o of ctx.others) {
    const b = boxOf(v);
    const sp = sat(b, boxOf(o));
    if (!sp) continue;
    const push = sp.depth + 0.01;
    const m = s.mass;
    const mo = o.protected ? Infinity : massOf(o);
    const mine = mo === Infinity ? 1 : mo / (m + mo);
    const [ol, ow] = dimsOf(o);
    const clearMe = (k) => !contactAt(world, v.x + sp.nx * push * k, v.z + sp.nz * push * k, v.heading, s.length, s.width, ctx, false);
    const clearOther = (k) => !contactAt(world, o.x - sp.nx * push * k, o.z - sp.nz * push * k, o.heading ?? 0, ol, ow, ctx, false);
    let a = mine;
    let bShare = 1 - mine;
    if (bShare > 0 && !clearOther(bShare)) { a = 1; bShare = 0; }
    if (!clearMe(a)) {
      if (!o.protected && clearOther(1)) { a = 0; bShare = 1; } else { ctx.ignore.add(o); continue; }
    }
    v.x += sp.nx * push * a;
    v.z += sp.nz * push * a;
    if (bShare > 0) {
      o.x -= sp.nx * push * bShare;
      o.z -= sp.nz * push * bShare;
    }
    if (overlaps(v, o)) ctx.ignore.add(o);
  }
}

function substep(v, s, input, world, h, ctx, hits) {
  const fx = Math.sin(v.heading);
  const fz = -Math.cos(v.heading);
  const code = world.streetSurfaceAt?.(v.x, v.z) ?? world.surfaceAt(v.x, v.z);
  const water = world.waterAt(v.x, v.z);
  if (isDeepVehicleWater(water)) v.wrecked = true;
  if (v.health <= 0) { v.health = 0; v.wrecked = true; }
  const half = s.wheelbase / 2;
  const grade = (world.heightAt(v.x + fx * half, v.z + fz * half) - world.heightAt(v.x - fx * half, v.z - fz * half)) / s.wheelbase;

  v.speed = longitudinal(v, s, input, code, water, grade, h);

  // Steering eases toward the input, scaled to what suits this speed; a wreck's wheels stay where they were.
  if (!v.wrecked) {
    const steerIn = clamp(num(input.steer), -1, 1);
    const target = steerIn * steerLimit(s, Math.abs(v.speed));
    const rate = (steerIn === 0 ? s.steerReturn : s.steerRate) * h;
    v.steer += clamp(target - v.steer, -rate, rate);
  }

  // Yaw from the bicycle model; the tyres hold the turn up to their grip, beyond which the car slides outward.
  const hand = !!input.handbrake && !v.wrecked && !s.cart;
  const yaw = ((v.speed * Math.tan(v.steer)) / s.wheelbase) * (hand && Math.abs(v.speed) > 2 ? HANDBRAKE_YAW : 1);
  const grip = s.grip * (s.cart ? 1 : surfRow(code)[1]) * (hand ? HANDBRAKE_GRIP : 1);
  // The body turns under the moving car; the tyres pull the velocity round after it as far as their grip allows.
  const before = Math.hypot(v.speed, v.lat);
  const gripped = Math.abs(v.lat) < 0.05;
  const cd = Math.cos(yaw * h);
  const sd = Math.sin(yaw * h);
  const f1 = v.speed * cd + v.lat * sd;
  const l1 = v.lat * cd - v.speed * sd;
  const hold = grip * h;
  if (Math.abs(l1) <= hold) {
    v.lat = 0;
    // A turn within grip loses no speed (the tyre force is across the direction of travel).
    v.speed = gripped ? Math.sign(f1 || v.speed) * before : f1;
  } else {
    v.lat = l1 - Math.sign(l1) * hold;
    v.speed = f1;
    if (Math.abs(v.lat) > 0.3) v.speed -= Math.sign(v.speed) * Math.min(Math.abs(v.speed), SCRUB * h);
  }

  // Midpoint integration, then sweep the footprint along the move and slide along whatever it meets.
  const dh = yaw * h;
  const mid = v.heading + dh / 2;
  const mfx = Math.sin(mid);
  const mfz = -Math.cos(mid);
  let dx = (v.speed * mfx - v.lat * mfz) * h;
  let dz = (v.speed * mfz + v.lat * mfx) * h;
  let rot = dh;
  for (let pass = 0; pass < CONTACT_PASSES; pass++) {
    const { frac, contact } = sweep(v, s, world, ctx, dx, dz, rot);
    if (!contact) break;
    respond(v, s, contact, hits);
    // Keep a hair's gap so the next move does not start in exact contact (corners graze past instead of catching).
    const sx = v.x + contact.nx * SKIN;
    const sz = v.z + contact.nz * SKIN;
    if (!ctx.ghost && !contactAt(world, sx, sz, v.heading, s.length, s.width, ctx, true)) { v.x = sx; v.z = sz; }
    dx *= 1 - frac;
    dz *= 1 - frac;
    rot *= 1 - frac;
    const dn = dx * contact.nx + dz * contact.nz;
    if (dn < 0) { dx -= dn * contact.nx; dz -= dn * contact.nz; }
    if (pass === 1) rot = 0;
    if (Math.hypot(dx, dz) < 1e-6 && Math.abs(rot) < 1e-7) break;
  }

  // Pedestrians and players: never solid; protected ones are not even seen.
  // A body is reported once when the footprint first reaches it, not again while it stays in contact.
  if (ctx.bodies.length) {
    const sp = Math.hypot(v.speed, v.lat);
    const b = box(v.x, v.z, v.heading, s.length, s.width);
    const vfx = Math.sin(v.heading);
    const vfz = -Math.cos(v.heading);
    const wx = v.speed * vfx - v.lat * vfz;
    const wz = v.speed * vfz + v.lat * vfx;
    for (const body of ctx.bodies) {
      if (!body || body.protected || !Number.isFinite(body.x) || !Number.isFinite(body.z)) continue;
      if (closestOnBox(b, body.x, body.z).d >= (Number.isFinite(body.r) ? body.r : 0.35)) continue;
      const fresh = !ctx.touchedBefore.has(body.id) && !ctx.touching.has(body.id);
      ctx.touching.add(body.id);
      if (fresh && sp > BODY_HIT) addHit(hits, 'body', body.id, sp, { dir: [wx / sp, wz / sp] });
    }
  }
  if (v.health <= 0) { v.health = 0; v.wrecked = true; }
}

/** Put a vehicle on the ground: y from the height under its centre, pitch and roll from under its wheels. */
function settle(v, s, world) {
  const fx = Math.sin(v.heading);
  const fz = -Math.cos(v.heading);
  const hw = s.wheelbase / 2;
  const ht = Math.max(0.4, s.width / 2 - 0.15);
  const front = world.heightAt(v.x + fx * hw, v.z + fz * hw);
  const rear = world.heightAt(v.x - fx * hw, v.z - fz * hw);
  const right = world.heightAt(v.x - fz * ht, v.z + fx * ht);
  const left = world.heightAt(v.x + fz * ht, v.z - fx * ht);
  v.y = world.heightAt(v.x, v.z);
  v.pitch = Math.atan2(front - rear, s.wheelbase);
  v.roll = Math.atan2(left - right, 2 * ht);
}

/**
 * Advance a road vehicle or cart. Mutates `v`.
 *
 * Solid: building outlines and BUILDING cells, tree trunks, the world edge and `others`. The footprint is swept in
 * short moves so nothing is skipped; on contact the velocity into the obstacle is removed and the vehicle slides along
 * it. Damage is 0.3 * (closing^2 - 4) health for closing speeds above 2 m/s; at 0 health the vehicle is `wrecked`,
 * loses its drive and rolls to a stop. Shallow water (under 0.5 m) slows it; deeper water stalls it and wrecks it.
 *
 * @param {object} v from newVehicle
 * @param {{throttle?:number, steer?:number, brake?:boolean, handbrake?:boolean}} input throttle -1..1 (negative brakes,
 *   then reverses), steer -1..1 (+ right)
 * @param {import('./world.js').World} world
 * @param {number} dt seconds; clamped to 0.25 and split into 1/60 s substeps
 * @param {{others?: object[], bodies?: Array<{id:*, x:number, z:number, r:number, protected?:boolean}>}} [near]
 *   `others`: vehicles (newVehicle objects, or anything with x, z, heading and kind or length/width, such as traffic
 *   cars). They are pushed apart from this one by mass and their `speed`/`lat` take a share of a crash when they have
 *   them; one marked `protected` is solid but never moved or damaged. `bodies`: pedestrians and players as discs.
 * @returns {{hits: Array<{kind:'wall'|'tree'|'vehicle'|'body', id:*, speed:number, dir?:[number, number]}>}}
 *   at most one hit per obstacle per call, with the closing speed (bodies: the vehicle's speed and unit direction of
 *   travel [x, z]). Walls are building ids (or indices), null for the world edge; trees are tree indices. A body is
 *   reported when the vehicle first reaches it at over 3 m/s; `v.touching` remembers the ids in contact between calls.
 */
export function vehicleStep(v, input, world, dt, { others = [], bodies = [] } = {}) {
  const s = VEHICLES[v.kind];
  const total = clamp(Number.isFinite(dt) ? dt : 0, 0, MAX_DT);
  const n = Math.max(1, Math.ceil(total / SUB_DT - 1e-9));
  const h = total / n;
  const hits = new Map();
  if (!Number.isFinite(v.lat)) v.lat = 0;
  const ctx = { others: others.filter((o) => o && o !== v && (o.id == null || o.id !== v.id)), bodies,
    ignore: new Set(), touching: new Set(), touchedBefore: new Set(Array.isArray(v.touching) ? v.touching : []), ghost: false };
  if (h > 0) {
    depenetrate(v, s, world, ctx);
    // Started somewhere solid (a bad spawn): step out along the way out, or move freely this once.
    const stuck = contactAt(world, v.x, v.z, v.heading, s.length, s.width, ctx, false);
    if (stuck) {
      let freed = false;
      for (let d = 0.1; d <= 2 && !freed; d += 0.1) {
        if (!contactAt(world, v.x + stuck.nx * d, v.z + stuck.nz * d, v.heading, s.length, s.width, ctx, false)) {
          v.x += stuck.nx * d;
          v.z += stuck.nz * d;
          freed = true;
        }
      }
      ctx.ghost = !freed;
    }
    for (let i = 0; i < n; i++) substep(v, s, input ?? {}, world, h, ctx, hits);
  }
  if (h > 0) v.touching = [...ctx.touching];
  v.heading = Math.atan2(Math.sin(v.heading), Math.cos(v.heading));
  v.slip = Math.abs(v.speed) + Math.abs(v.lat) < 0.5 ? 0 : Math.atan2(v.lat, Math.abs(v.speed));
  settle(v, s, world);
  return { hits: [...hits.values()] };
}

// ---------- seats and doors ----------

/** Seat layouts as [forward, right] offsets in metres, driver first. */
const SEATS = {
  coupe: [[-0.12, -0.42], [-0.12, 0.42]],
  rally: [[0.20, -0.4], [0.20, 0.4], [-0.62, -0.4], [-0.62, 0.4]],
  car: [[0.1, -0.4], [0.1, 0.4], [-0.85, -0.45], [-0.85, 0.45]],
  suv: [[0.25, -0.42], [0.25, 0.42], [-0.7, -0.45], [-0.7, 0.45], [-0.7, 0]],
  pickup: [[0.6, -0.45], [0.6, 0.45], [-0.3, -0.45], [-0.3, 0.45]],
  truck: [[2.9, -0.6], [2.9, 0.6]],
  police: [[0.15, -0.42], [0.15, 0.42], [-0.8, -0.45], [-0.8, 0.45]],
  cart: [[0, -0.3], [0, 0.3]],
  heli: [[1.6, -0.45], [1.6, 0.45], [0.6, -0.45], [0.6, 0.45]],
};

/**
 * Where an occupant sits, in world space: seat 0 is the driver (or pilot) on the left.
 * @param {object} v a vehicle or helicopter
 * @param {number} seat 0..seats-1 (clamped)
 * @returns {[number, number, number]} [x, y, z], y on the seat cushion (pitch and roll ignored except for height)
 */
export function seatPosition(v, seat) {
  const s = VEHICLES[v.kind];
  const list = SEATS[v.kind];
  const [a, c] = list[clamp(Math.floor(num(seat)), 0, list.length - 1)];
  const fx = Math.sin(v.heading);
  const fz = -Math.cos(v.heading);
  const y = v.y + s.seatHeight + a * Math.sin(v.pitch ?? 0) - c * Math.sin(v.roll ?? 0);
  return [v.x + fx * a - fz * c, y, v.z + fz * a + fx * c];
}

/**
 * Where someone stands to get in or out: 1.1 m outside the middle of that side, on the ground.
 * @param {object} v a vehicle or helicopter
 * @param {'left'|'right'} side
 * @returns {[number, number]} [x, z]
 */
export function doorPosition(v, side) {
  const s = VEHICLES[v.kind];
  const d = (s.width / 2 + 1.1) * (side === 'right' ? 1 : -1);
  return [v.x + Math.cos(v.heading) * d, v.z + Math.sin(v.heading) * d];
}

// ---------- helicopter ----------

const HELI = VEHICLES.heli;
const HELI_R = 2.5; // fuselage radius for buildings and crowns
const SPIN_UP = 1 / 3; // rotor share per second
const SPIN_DOWN = 1 / 8;
const LIFT_GAIN = 0.8; // full collective gives 1.8 g, none 0.2 g
const VERT_DRAG = 1;
const MAX_TILT = 0.4;
const TILT_RATE = 1.2;
const YAW_RATE = 1.2;
const YAW_EASE = 3;
const LIN_DRAG = 0.02;
const QUAD_DRAG = 0.00079;
const HOVER_HOLD = 0.4;
const SKID_FRICTION = 6;
const STEP_UP = 0.3;
const EDGE_SOFT = 40;
const EDGE_PUSH = 0.8;
const LAND_DAMAGE_FROM = 4;
const LAND_K = 2;
const STRIKE_K = 0.3;
const STRIKE_FROM = 2;

const RING = [];
for (let k = 0; k < 24; k++) RING.push([HELI_R * Math.cos((k * Math.PI) / 12), HELI_R * Math.sin((k * Math.PI) / 12)]);
for (let k = 0; k < 8; k++) RING.push([0.5 * HELI_R * Math.cos((k * Math.PI) / 4), 0.5 * HELI_R * Math.sin((k * Math.PI) / 4)]);
RING.push([0, 0]);

/**
 * A helicopter on the ground with its rotor stopped.
 * @param {[number, number]} pos [x, z]
 * @param {number} heading radians
 * @param {{id?: *, colour?: number}} [options]
 * @returns {object} vehicle fields (kind 'heli'; y is the skids, 0 until the first step puts it on what is below)
 *   plus `vx, vy, vz` (m/s), `rotor` (0..1 spin), `yawRate` and `landed`. `speed` is the horizontal speed.
 */
export function newHeli([x, z], heading = 0, { id = null, colour = 0x2a4a6a } = {}) {
  return {
    id, kind: 'heli', x, y: 0, z, heading, speed: 0, lat: 0, slip: 0, steer: 0, pitch: 0, roll: 0, health: HELI.health,
    colour, driver: null, wrecked: false, vx: 0, vy: 0, vz: 0, rotor: 0, yawRate: 0, landed: true,
  };
}

/**
 * What the helicopter would rest on at (x, z): the ground under its centre, and the highest roof or tree crown under
 * its footprint (`obstacle`, with what it is).
 */
function heliFloor(world, x, z) {
  const ground = world.heightAt(x, z);
  let top = -Infinity;
  let kind = null;
  let id = null;
  for (const [ox, oz] of RING) {
    const px = x + ox;
    const pz = z + oz;
    const b = world.buildingAt(px, pz, true);
    let roof = -Infinity;
    if (b) roof = world.roofHeightAt?.(px, pz) ?? (world.heightAt(px, pz) + (b.ridge ?? b.height ?? 0));
    else if (world.surfaceAt(px, pz) === SURFACE.BUILDING) roof = world.heightAt(px, pz) + 6;
    if (roof > top) { top = roof; kind = 'wall'; id = buildingId(world, b); }
  }
  const t = world.trees;
  if (t && t.length) {
    for (const n of world.treesNear(x, z, HELI_R + worldIndex(world).maxCrown)) {
      const tx = t[n * 5];
      const tz = t[n * 5 + 1];
      if (Math.hypot(tx - x, tz - z) >= t[n * 5 + 3] + HELI_R) continue;
      const crown = world.heightAt(tx, tz) + t[n * 5 + 2];
      if (crown > top) { top = crown; kind = 'tree'; id = n; }
    }
  }
  return { ground, top, kind, id };
}

const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function heliSub(c, input, world, h, hits) {
  if (c.health <= 0) { c.health = 0; c.wrecked = true; }
  const alive = !c.wrecked;
  const engine = alive && input.engine !== false;
  c.rotor = clamp(c.rotor + (engine ? SPIN_UP : -SPIN_DOWN) * h, 0, 1);
  const power = smoothstep(0.75, 1, c.rotor);
  const lift = alive ? clamp(num(input.lift), -1, 1) : -1;
  const pIn = alive ? clamp(num(input.pitch), -1, 1) : 0;
  const rIn = alive ? clamp(num(input.roll), -1, 1) : 0;
  const yIn = alive ? clamp(num(input.yaw), -1, 1) : 0;

  // Attitude follows the sticks in the air and levels itself when they are centred.
  const air = !c.landed;
  const tp = air ? -pIn * MAX_TILT : 0;
  const tr = air ? rIn * MAX_TILT : 0;
  c.pitch += clamp(tp - c.pitch, -TILT_RATE * h, TILT_RATE * h);
  c.roll += clamp(tr - c.roll, -TILT_RATE * h, TILT_RATE * h);
  const yawTarget = air || power > 0.5 ? yIn * YAW_RATE * Math.max(power, 0.2) : 0;
  c.yawRate += clamp(yawTarget - c.yawRate, -YAW_EASE * h, YAW_EASE * h);
  c.heading += c.yawRate * h;

  const fx = Math.sin(c.heading);
  const fz = -Math.cos(c.heading);
  const thrust = power * G * (1 + LIFT_GAIN * lift);
  let ax = 0;
  let az = 0;
  const vh = Math.hypot(c.vx, c.vz);
  if (air) {
    const af = power * G * Math.sin(-c.pitch);
    const ar = power * G * Math.sin(c.roll);
    ax = af * fx - ar * fz;
    az = af * fz + ar * fx;
    const drag = LIN_DRAG + QUAD_DRAG * vh + (pIn === 0 && rIn === 0 ? HOVER_HOLD : 0);
    ax -= drag * c.vx;
    az -= drag * c.vz;
    // Soft wall near the world edge.
    const b = world.bounds;
    const pushX = Math.max(0, EDGE_SOFT - (c.x - b.minX)) - Math.max(0, EDGE_SOFT - (b.maxX - c.x));
    const pushZ = Math.max(0, EDGE_SOFT - (c.z - b.minZ)) - Math.max(0, EDGE_SOFT - (b.maxZ - c.z));
    ax += EDGE_PUSH * pushX - (pushX * c.vx < 0 ? 0.5 * c.vx : 0);
    az += EDGE_PUSH * pushZ - (pushZ * c.vz < 0 ? 0.5 * c.vz : 0);
  } else if (vh > 0) {
    const f = Math.min(vh, SKID_FRICTION * h) / vh;
    c.vx -= c.vx * f;
    c.vz -= c.vz * f;
  }
  c.vx += ax * h;
  c.vz += az * h;
  c.vy += (thrust - G - VERT_DRAG * c.vy) * h;

  // Horizontal move: blocked by any roof or crown above the skids (beyond a small step up).
  const b = world.bounds;
  let nx = c.x + c.vx * h;
  let nz = c.z + c.vz * h;
  const m = HELI_R + 0.5;
  if (nx < b.minX + m || nx > b.maxX - m) { nx = clamp(nx, b.minX + m, b.maxX - m); c.vx = 0; }
  if (nz < b.minZ + m || nz > b.maxZ - m) { nz = clamp(nz, b.minZ + m, b.maxZ - m); c.vz = 0; }
  let here = heliFloor(world, nx, nz);
  if (here.top > c.y + STEP_UP) {
    const strike = Math.hypot(c.vx, c.vz);
    if (strike > HIT_REPORT) addHit(hits, here.kind, here.id, strike);
    if (strike > STRIKE_FROM) c.health = Math.max(0, c.health - STRIKE_K * (strike * strike - STRIKE_FROM * STRIKE_FROM));
    c.vx *= -0.2;
    c.vz *= -0.2;
    here = heliFloor(world, c.x, c.z);
  } else {
    c.x = nx;
    c.z = nz;
  }

  // Vertical move: land on the ground, a roof or a crown, whichever is highest; never above the ceiling.
  c.y += c.vy * h;
  const floor = Math.max(here.ground, here.top);
  if (c.y <= floor) {
    const impact = Math.max(0, -c.vy);
    if (impact > HIT_REPORT) addHit(hits, here.top > here.ground ? (here.kind === 'tree' ? 'tree' : 'ground') : 'ground', here.top > here.ground ? here.id : null, impact);
    if (impact > LAND_DAMAGE_FROM) c.health = Math.max(0, c.health - LAND_K * (impact * impact - LAND_DAMAGE_FROM * LAND_DAMAGE_FROM));
    c.y = floor;
    c.vy = Math.max(0, c.vy);
    c.landed = thrust <= G + 1e-9;
    if (c.landed) c.vy = 0;
  } else {
    c.landed = false;
  }
  const ceiling = here.ground + HELI.ceiling;
  if (c.y > ceiling) { c.y = ceiling; c.vy = Math.min(c.vy, 0); }
  if (c.health <= 0) { c.health = 0; c.wrecked = true; }
}

/**
 * Advance a helicopter. Mutates `c`.
 *
 * The rotor spins up over about 3 s (it can lift off after about 2.7 s at full collective). `lift` is the collective:
 * 0 holds height, +1 climbs at about 7.9 m/s, -1 sinks as fast. `pitch` +1 tilts the nose down and flies forward,
 * `roll` +1 banks and slides right, `yaw` +1 turns right; with the sticks centred it levels itself and slows. It rests
 * on the ground, roofs (world.roofHeightAt) and tree crowns; flying into a building side or a crown stops it. Landing
 * faster than 4 m/s and strikes faster than 2 m/s cost health; at 0 it is `wrecked`, the rotor runs down and it falls.
 * It stays inside the world (soft push within 40 m of the edge) and at most 250 m above the ground.
 *
 * @param {object} c from newHeli
 * @param {{lift?:number, pitch?:number, roll?:number, yaw?:number, engine?:boolean}} input each -1..1; `engine`
 *   false lets the rotor run down
 * @param {import('./world.js').World} world
 * @param {number} dt seconds; clamped to 0.25 and split into 1/60 s substeps
 * @returns {{hits: Array<{kind:'wall'|'tree'|'ground', id:*, speed:number}>}}
 */
export function heliStep(c, input, world, dt) {
  const total = clamp(Number.isFinite(dt) ? dt : 0, 0, MAX_DT);
  const n = Math.max(1, Math.ceil(total / SUB_DT - 1e-9));
  const h = total / n;
  const hits = new Map();
  if (h > 0) for (let i = 0; i < n; i++) heliSub(c, input ?? {}, world, h, hits);
  c.heading = Math.atan2(Math.sin(c.heading), Math.cos(c.heading));
  c.speed = Math.hypot(c.vx, c.vz);
  c.steer = c.yawRate;
  return { hits: [...hits.values()] };
}
