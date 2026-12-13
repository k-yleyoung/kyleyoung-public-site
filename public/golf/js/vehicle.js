// Drivable vehicles and a helicopter for free roam. Pure: no DOM, no three.js, no clock, no randomness.
//
// Coordinates are metres, X east, Y up, Z south. A heading h points along [sin h, 0, -cos h]: 0 is north, +pi/2 east,
// and steering right increases it. Arcade handling: a bicycle model with speed-dependent steering, lateral grip that
// lets the rear slide under the handbrake or in sharp fast turns, engine braking and reverse.
import { SURFACE } from './config.js';
import { collisionBuildings } from './simpson-pavilions.js';
import { resolveImpact, settleImpact, vehicleContact, wallContact, wallMaterial } from './vehicle-impact.js';
import { absorbTerrain, tyreLoad } from './suspension.js';
import { driveGears } from './drive-gears.js';
import { PERFORMANCE_PARTS } from './vehicle-parts.js';
import { CART, cartSpeedStep } from './cartmodel.js';
import { pointInPolygon } from './world.js';

const G = 9.81;
const SUB_DT = 1 / 60;
const MAX_DT = 0.25;
const MICRO = 0.25; // longest move of any footprint point between collision checks
const SAMPLE = 0.3; // spacing of footprint samples checked against building cells and the world edge
const CONTACT_PASSES = 3;
const SKIN = 0.02; // gap left after touching something
const HIT_REPORT = 0.5; // closing speeds below this are resting contact, not hits
const BODY_HIT = 3;
const DEEP_WATER_DEPTH = 0.5;
const HANDBRAKE_GRIP_LOSS = 0.7;
const HANDBRAKE_YAW_GAIN = 0.6;
const HANDBRAKE_LOCK_RATE = 9;
const HANDBRAKE_RELEASE_RATE = 3.6;
const HANDBRAKE_SLIDE_START = 4.5;
const HANDBRAKE_SLIDE_FULL = 11;
const HANDBRAKE_DECEL = 4;
const CART_WET_RESPONSE = 0.55;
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
    ...CART, cart: true, openCabin: true, height: 1.8, mass: 450, seats: 2, health: 60,
    fade: 0, grip: 6.8, offroad: 1, seatHeight: 0.45,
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
  roadster: spec({
    name: 'Wren Roadster', openCabin: true, length: 4.02, width: 1.76, height: 1.30, mass: 1010, topSpeed: 49, accel: 6.15, brake: 10.8,
    seats: 2, health: 92, wheelbase: 2.4, maxSteer: 0.56, reverseSpeed: 8.2, reverseAccel: 3.3,
    fade: 0.84, taper: 0.85, engineBrake: 0.85, steerLat: 12.8, steerRate: 2.9, steerReturn: 3.4,
    grip: 11.9, offroad: 0.9, seatHeight: 0.295,
  }),
  rally: spec({
    name: 'Switchback Rally', length: 4.08, width: 1.80, height: 1.49, mass: 1210, topSpeed: 44, accel: 5.7, brake: 10,
    seats: 4, health: 112, wheelbase: 2.47, maxSteer: 0.56, reverseSpeed: 8, reverseAccel: 3.2,
    fade: 0.83, taper: 0.85, engineBrake: 0.92, steerLat: 12, steerRate: 2.8, steerReturn: 3.2,
    grip: 11, offroad: 1.52, seatHeight: 0.50,
  }),
});

export const PARKED_TRIMS = Object.freeze({
  'park:8': Object.freeze({
    kind: 'suv', colour: 0x8d7d55, name: 'Ironwood Trail',
    handling: spec({ ...VEHICLES.suv, topSpeed: 34, accel: 4.1, brake: 8.6, grip: 8.8, offroad: 1.65, trailTires: true }),
  }),
  'park:11': Object.freeze({
    kind: 'roadster', colour: 0x195943, name: 'Wren Clubsport',
    handling: spec({ ...VEHICLES.roadster, topSpeed: 47, accel: 7.0, brake: 11.2, grip: 12.6, steerRate: 3.05 }),
  }),
  'park:18': Object.freeze({
    kind: 'rally', colour: 0x273e79, name: 'Nightjar Sprint',
    handling: spec({ ...VEHICLES.rally, topSpeed: 45, accel: 6.35, brake: 10.8, grip: 12.1, steerLat: 12.9, steerRate: 3.15, offroad: 0.94 }),
  }),
});

// The dealer's coachbuilt two-seater keeps the coupe footprint and seat layout
// on the wire. Its longer gears trade loose-surface traction for road speed.
export const VESPER = Object.freeze({
  kind: 'coupe', model: 'vesper', colour: 0x1d82d5, name: 'Vesper Twelve',
  handling: spec({ ...VEHICLES.coupe, mass: 1620, topSpeed: 59, accel: 7.65, brake: 11.6,
    steerRate: 2.54, grip: 12.7, offroad: .73 }),
});
// Civilian survey carrier. Sharing the SUV envelope keeps the cabin,
// collision box, seat count and saved/network vehicle kind consistent.
export const CRAWLER_DEMO_ID = 'park:7999';
export const PIONEER = Object.freeze({
  kind: 'suv', model: 'crawler', colour: 0xe99025, name: 'Pioneer Crawler',
  handling: spec({ ...VEHICLES.suv, tracked: true, trailTires: true, mass: 3150,
    topSpeed: 19, accel: 5.25, reverseSpeed: 7.2, reverseAccel: 4.1, brake: 8.4,
    engineBrake: 2.8, fade: .78, steerLat: 7.6, steerRate: 1.85, steerReturn: 2.7,
    grip: 10.8, offroad: 2.12 }),
});

// Local test cars, near the real cars' published figures:
// [mass kg, engine kW, drag area CdA m2, top speed m/s, launch g, braking g, cornering m/s2]
const EXOTIC_SPECS = {
  mclaren: [1420, 530, 0.69, 95, 1.15, 1.20, 12.5], bolide: [1450, 1180, 1.10, 111, 1.45, 1.50, 15],
  divo: [1960, 1103, 0.80, 106, 1.25, 1.30, 13.5], corvette: [1640, 369, 0.65, 87, 1.10, 1.15, 12],
  mustang: [1800, 560, 0.75, 80, 0.85, 1.10, 11.5], mache: [2270, 358, 0.74, 56, 0.90, 1.00, 10],
  rb22: [800, 750, 1.20, 97, 1.60, 4.0, 30], mp45: [500, 500, 1.10, 92, 1.40, 3.0, 24], mp421: [605, 560, 1.15, 95, 1.50, 3.5, 27],
  alphard: [2200, 184, 0.90, 50, 0.45, 0.95, 8.5], supra: [1560, 239, 0.66, 70, 0.75, 1.05, 10], gt3rs: [1430, 383, 0.80, 87, 1.10, 1.30, 13],
  f1: [1140, 461, 0.64, 107, 1.00, 1.05, 11], f40: [1250, 352, 0.66, 90, 0.85, 1.05, 11], huayra: [1400, 563, 0.70, 103, 1.10, 1.30, 13],
  revuelto: [1770, 747, 0.75, 97, 1.30, 1.25, 13], laferrari: [1580, 708, 0.70, 97, 1.25, 1.35, 13.5], countach: [1490, 276, 0.80, 78, 0.80, 0.90, 9.5],
  fordgt: [1385, 482, 0.70, 97, 1.15, 1.35, 13.5], amg: [1300, 410, 1.00, 80, 1.20, 1.70, 17], jesko: [1420, 955, 0.66, 125, 1.30, 1.40, 14],
  attack: [1420, 1175, 1.05, 115, 1.40, 1.60, 17], m600lt: [1350, 441, 0.72, 91, 1.15, 1.30, 13], gt3: [1300, 410, 1.00, 78, 1.15, 1.70, 17],
  c8: [1640, 369, 0.65, 87, 1.10, 1.15, 12], tesla: [2000, 750, 0.60, 111, 1.55, 1.30, 13],
};
const EXOTIC_TRIMS = Object.fromEntries(Object.entries(EXOTIC_SPECS).map(([n, [mass, kw, cda, topSpeed, launch, brake, grip]]) =>
  ['exotic:' + n, spec({ kind: 'coupe', handling: spec({ ...VEHICLES.coupe, mass, power: kw * 800, cda, topSpeed,
    accel: launch * 9.81, brake: brake * 9.81 * 1.7, grip: Math.max(grip * 1.8, launch * 9.81), steerLat: grip * 1.8, maxSteer: 0.58, steerRate: 5, steerReturn: 6 }) })]));

export function vehicleTrim(kind, id) {
  if (EXOTIC_TRIMS[id]) return EXOTIC_TRIMS[id];
  if (kind === PIONEER.kind && typeof id === 'string' && (id === CRAWLER_DEMO_ID || id.startsWith('dealer:crawler-'))) return PIONEER;
  if (kind === VESPER.kind && typeof id === 'string' && id.startsWith('dealer:vesper-')) return VESPER;
  const trim = PARKED_TRIMS[id];
  return trim?.kind === kind ? trim : null;
}

const DRIVABLE = new Set(Object.keys(VEHICLES).filter((kind) => kind !== 'heli'));
const PARKED_KINDS = ['car', 'suv', 'pickup'];

/** Parked cars use numeric kinds in the original atlas and names in surveyed expansions. */
export function parkedVehicleKind(kind) {
  if (Number.isFinite(kind)) return PARKED_KINDS[kind] ?? 'car';
  return DRIVABLE.has(kind) ? kind : null;
}

// Shares are relative to dry pavement and drag is in m/s². Store the full surface losses in
// the same units, so each tire on a mixed surface contributes its own change in grip.
const PACKED_SNOW = { lateral: .52, drive: .41, brake: .48 };
const LOOSE_SNOW = { lateral: .49, drive: .45, brake: .46 };
const tractionProfile = (speed, grip, acceleration, drag, braking, wetLoss, snowLoss = LOOSE_SNOW) => ({
  speed, grip, acceleration, drag, braking,
  wetGripLoss: grip * wetLoss.lateral, wetDriveLoss: acceleration * wetLoss.drive, wetBrakeLoss: braking * wetLoss.brake,
  snowGripLoss: grip * snowLoss.lateral, snowDriveLoss: acceleration * snowLoss.drive, snowBrakeLoss: braking * snowLoss.brake,
});
const PAVEMENT = tractionProfile(1, 1, 1, 0, 1, { lateral: 0.25, drive: 0.12, brake: 0.27 }, PACKED_SNOW);
const TUNED_PAVEMENT = {
  ...PAVEMENT,
  grip: PAVEMENT.grip * PERFORMANCE_PARTS.tires.factor,
  wetGripLoss: PAVEMENT.wetGripLoss * PERFORMANCE_PARTS.tires.factor,
  snowGripLoss: PAVEMENT.snowGripLoss * PERFORMANCE_PARTS.tires.factor,
};
const GRASS = tractionProfile(0.45, 0.65, 0.7, 1, 0.67, { lateral: 0.42, drive: 0.32, brake: 0.40 });
const TRAIL_GRASS = tractionProfile(GRASS.speed, 0.76, 0.77, GRASS.drag, 0.71, { lateral: 0.37, drive: 0.29, brake: 0.40 });
const SURF = [];
const setSurf = (codes, row) => { for (const c of codes) SURF[c] = row; };
setSurf([SURFACE.ROAD, SURFACE.PATH], PAVEMENT);
setSurf([SURFACE.FAIRWAY, SURFACE.FRINGE, SURFACE.TEE, SURFACE.GREEN],
  tractionProfile(0.6, 0.75, 0.8, 0.5, 0.8, { lateral: 0.33, drive: 0.24, brake: 0.34 }));
setSurf([SURFACE.SAND], tractionProfile(0.25, 0.5, 0.5, 2.5, 0.53, { lateral: 0.085, drive: 0.085, brake: 0.08 },
  { lateral: .19, drive: .16, brake: .18 }));

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const trunkRadius = (h) => 0.07 + 0.016 * h;
const dimsOf = (o) => {
  const s = VEHICLES[o.kind];
  return [o.length ?? s?.length ?? 4.6, o.width ?? s?.width ?? 1.8];
};
const massOf = (o) => o.mass ?? vehicleTrim(o.kind, o.trimId ?? o.id)?.handling.mass ?? VEHICLES[o.kind]?.mass ?? 1500;

/**
 * A new road vehicle (or golf cart) at rest. y, pitch and roll come from the ground on the first step.
 * @param {'car'|'suv'|'pickup'|'truck'|'police'|'cart'|'coupe'|'rally'|'roadster'} kind
 * @param {[number, number]} pos [x, z]
 * @param {number} heading radians
 * @param {{id?: *, colour?: number}} [options]
 * @returns {{id:*, kind:string, x:number, y:number, z:number, heading:number, speed:number, lat:number, slip:number,
 *   steer:number, pitch:number, roll:number, health:number, colour:number, driver:*, wrecked:boolean}}
 *   speed is the signed forward speed, lat the sideways speed (+ right) while sliding, slip the angle between the
 *   heading and the direction of travel (+ when sliding to the right), steer the front-wheel angle (+ right), pitch
 *   positive nose up, roll positive when the left side is higher. `rearLock` tracks transient handbrake grip.
 *   After a collision, `crashYaw` is the residual angular velocity (rad/s), `impactMotion` the settling suspension
 *   and `damageZone` holds local dent fractions from 0 to 1 for front, rear, left and right panels.
 */
export function newVehicle(kind, [x, z], heading = 0, { id = null, colour = 0xb0b4b8 } = {}) {
  if (!DRIVABLE.has(kind)) throw new Error(`Unknown vehicle kind ${kind}`);
  return {
    id, kind, x, y: 0, z, heading, speed: 0, lat: 0, slip: 0, steer: 0, pitch: 0, roll: 0, rearLock: 0,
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
const differentLevels = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) > 3;

export function overlaps(a, b) {
  return !differentLevels(a.y, b.y) && sat(boxOf(a), boxOf(b)) !== null;
}

// ---------- world lookups ----------

const cache = new WeakMap();
const NO_BUILDINGS = Object.freeze([]);

/** Per-world buckets of building outlines, and the largest trunk and crown. */
function worldIndex(world) {
  let idx = cache.get(world);
  if (idx) return idx;
  const list = collisionBuildings(world.course?.buildings ?? []);
  const cell = 24;
  const map = new Map();
  for (const b of list) {
    const xs = b.poly.map((p) => p[0]);
    const zs = b.poly.map((p) => p[1]);
    for (let i = Math.floor(Math.min(...xs) / cell); i <= Math.floor(Math.max(...xs) / cell); i++) {
      for (let j = Math.floor(Math.min(...zs) / cell); j <= Math.floor(Math.max(...zs) / cell); j++) {
        const k = `${i},${j}`;
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(b);
      }
    }
  }
  const t = world.trees ?? new Float32Array(0);
  let maxTrunk = 0;
  let maxCrown = 0;
  for (let k = 0; k + 4 < t.length; k += 5) {
    maxTrunk = Math.max(maxTrunk, trunkRadius(t[k + 2]));
    maxCrown = Math.max(maxCrown, t[k + 3]);
  }
  idx = { map, cell, maxTrunk, maxCrown };
  cache.set(world, idx);
  return idx;
}

function buildingsNear(world, x0, z0, x1, z1) {
  const { map, cell } = worldIndex(world);
  const i0 = Math.floor(x0 / cell), i1 = Math.floor(x1 / cell);
  const j0 = Math.floor(z0 / cell), j1 = Math.floor(z1 / cell);
  if (i0 === i1 && j0 === j1) return map.get(`${i0},${j0}`) ?? NO_BUILDINGS;
  const out = new Set();
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) {
      for (const building of map.get(`${i},${j}`) ?? NO_BUILDINGS) out.add(building);
    }
  }
  return out;
}

const buildingId = (world, b) => b?.id ?? (b ? world.course.buildings.indexOf(b) : null);

/** True where a road vehicle can never be: outside the world, a building cell or a building outline. */
function solidAt(world, x, z, level) {
  return !world.inBounds(x, z) || world.bridgeGuardAt?.(x, z, 0, level)
    || world.surfaceAt(x, z) === SURFACE.BUILDING || world.buildingAt(x, z) !== null;
}

// A BUILDING cell can project beyond an oblique facade by half the cell
// diagonal. Use the surveyed wall tangent whenever the contact is within
// that uncertainty. Otherwise the stair-step raster spins a car striking a
// diagonal wall head-on, and loses the building's identity and finish.
function wallFace(world, hit, cx, cz) {
  const { px, pz, building } = hit;
  if (!building && !hit.cell) return null;
  const radius = building ? .025 : (world.course?.surface?.cell ?? .5) * Math.SQRT1_2 + .025;
  const nearby = building ? [building] : buildingsNear(world, px - radius, pz - radius, px + radius, pz + radius);
  let face = null;
  for (const bd of nearby) {
    const poly = bd.poly;
    if (!poly) continue;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [x, z] = poly[j], dx = poly[i][0] - x, dz = poly[i][1] - z;
      const length = Math.hypot(dx, dz);
      if (length < .16) continue;
      const along = ((px - x) * dx + (pz - z) * dz) / length;
      if (along < .08 || along > length - .08) continue;
      const distance = Math.abs((pz - z) * dx - (px - x) * dz) / length;
      if (distance > radius || (face && distance >= face.distance)) continue;
      const scale = ((cz - z) * dx - (cx - x) * dz < 0 ? -1 : 1) / length;
      const nx = -dz * scale, nz = dx * scale;
      const a = z * nx - x * nz, b = poly[i][1] * nx - poly[i][0] * nz;
      face = { nx, nz, lo: Math.min(a, b), hi: Math.max(a, b), distance, building: bd };
    }
  }
  return face;
}

/** Direction away from solid ground around a point, by probing a ring; `fx, fz` when it cannot tell. */
function wallNormal(world, px, pz, fx, fz, level) {
  let sx = 0;
  let sz = 0;
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8;
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (const r of [0.35, 0.8]) if (!solidAt(world, px + c * r, pz + s * r, level)) { sx += c; sz += s; }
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
    if (!world.inBounds(px, pz)) return { px, pz };
    if (world.bridgeGuardAt?.(px, pz, 0, ctx.level)) return { px, pz, material: 'metal' };
    if (world.surfaceAt(px, pz) === SURFACE.BUILDING) return { px, pz, cell: true, building: world.buildingAt(px, pz) };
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
    const extentX = Math.abs(b.fx) * b.hl + Math.abs(b.rx) * b.hw;
    const extentZ = Math.abs(b.fz) * b.hl + Math.abs(b.rz) * b.hw;
    let cs;
    for (const bd of buildingsNear(world, x - extentX, z - extentZ, x + extentX, z + extentZ)) {
      cs ??= corners(b);
      const p = boxPolygon(b, bd.poly, cs);
      if (p) { hit = { px: p[0], pz: p[1], building: bd }; break; }
    }
  }
  if (hit) {
    const { px, pz } = hit;
    const face = wallFace(world, hit, x, z);
    const building = face?.building ?? hit.building;
    const [nx, nz] = face ? [face.nx, face.nz] : wallNormal(world, px, pz, x - px, z - pz, ctx.level);
    return { kind: 'wall', id: buildingId(world, building), nx, nz, px, pz, face,
      material: hit.material ?? wallMaterial(building) };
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
        return { kind: 'tree', id: n, nx: nx / l, nz: nz / l, x: q.qx, z: q.qz, material: 'bark' };
      }
    }
  }
  if (withVehicles) {
    for (const o of ctx.others) {
      if (ctx.ignore.has(o) || differentLevels(ctx.level, o.y)) continue;
      const s = sat(b, boxOf(o));
      if (s) return { kind: 'vehicle', id: o.id, nx: s.nx, nz: s.nz, other: o, material: 'vehicle' };
    }
  }
  return null;
}

// ---------- driving ----------

function steerLimit(s, speed, authority) {
  const v2 = speed * speed;
  return v2 < 1e-6 ? s.maxSteer : Math.min(s.maxSteer, Math.atan((s.steerLat * s.wheelbase * authority) / v2));
}

/** Rear grip changes over a few ticks, and the handbrake holds normally below cornering speed. */
function handbrakeSlide(v, spec, held, dt) {
  if (spec.cart || spec.tracked || v.wrecked) {
    if (v.rearLock) v.rearLock = 0;
    return 0;
  }
  const lock = v.rearLock ?? 0;
  if (!lock && !held) return 0;
  const target = held ? 1 : 0;
  const change = (held ? HANDBRAKE_LOCK_RATE : HANDBRAKE_RELEASE_RATE) * dt;
  v.rearLock = lock + clamp(target - lock, -change, change);
  return v.rearLock * smoothstep(HANDBRAKE_SLIDE_START, HANDBRAKE_SLIDE_FULL, Math.abs(v.speed));
}

const halfTrack = (s) => Math.max(0.4, s.width / 2 - 0.15);
const drivingSurface = (world, x, z) => world.streetSurfaceAt?.(x, z) ?? world.surfaceAt(x, z);

function tireSurface(world, x, z, tuned, trail) {
  const surface = SURF[drivingSurface(world, x, z)] ?? GRASS;
  if (trail && surface === GRASS) return TRAIL_GRASS;
  return tuned && surface === PAVEMENT ? TUNED_PAVEMENT : surface;
}

/** Blend the tire contact patches so a shoulder affects handling as each wheel reaches it. */
function tireTraction(world, v, spec, fx, fz, wetness, snow) {
  const axleX = fx * spec.wheelbase / 2;
  const axleZ = fz * spec.wheelbase / 2;
  const track = halfTrack(spec);
  const rightX = -fz * track;
  const rightZ = fx * track;
  const frontLeft = tireSurface(world, v.x + axleX - rightX, v.z + axleZ - rightZ, v.tires, spec.trailTires);
  const frontRight = tireSurface(world, v.x + axleX + rightX, v.z + axleZ + rightZ, v.tires, spec.trailTires);
  const rearLeft = tireSurface(world, v.x - axleX - rightX, v.z - axleZ - rightZ, v.tires, spec.trailTires);
  const rearRight = tireSurface(world, v.x - axleX + rightX, v.z - axleZ + rightZ, v.tires, spec.trailTires);
  if (frontLeft === frontRight && frontLeft === rearLeft && frontLeft === rearRight) return frontLeft;
  const blend = {
    speed: (frontLeft.speed + frontRight.speed + rearLeft.speed + rearRight.speed) * 0.25,
    grip: (frontLeft.grip + frontRight.grip + rearLeft.grip + rearRight.grip) * 0.25,
    acceleration: (frontLeft.acceleration + frontRight.acceleration + rearLeft.acceleration + rearRight.acceleration) * 0.25,
    drag: (frontLeft.drag + frontRight.drag + rearLeft.drag + rearRight.drag) * 0.25,
    braking: (frontLeft.braking + frontRight.braking + rearLeft.braking + rearRight.braking) * 0.25,
  };
  if (wetness > 0 || snow > 0) {
    blend.wetGripLoss = (frontLeft.wetGripLoss + frontRight.wetGripLoss + rearLeft.wetGripLoss + rearRight.wetGripLoss) * 0.25;
    blend.wetDriveLoss = (frontLeft.wetDriveLoss + frontRight.wetDriveLoss + rearLeft.wetDriveLoss + rearRight.wetDriveLoss) * 0.25;
    blend.wetBrakeLoss = (frontLeft.wetBrakeLoss + frontRight.wetBrakeLoss + rearLeft.wetBrakeLoss + rearRight.wetBrakeLoss) * 0.25;
  }
  if (snow > 0) {
    blend.snowGripLoss = (frontLeft.snowGripLoss + frontRight.snowGripLoss + rearLeft.snowGripLoss + rearRight.snowGripLoss) * 0.25;
    blend.snowDriveLoss = (frontLeft.snowDriveLoss + frontRight.snowDriveLoss + rearLeft.snowDriveLoss + rearRight.snowDriveLoss) * 0.25;
    blend.snowBrakeLoss = (frontLeft.snowBrakeLoss + frontRight.snowBrakeLoss + rearLeft.snowBrakeLoss + rearRight.snowBrakeLoss) * 0.25;
  }
  return blend;
}

/** Whether the water is deep enough to wreck a road vehicle. */
export function isDeepVehicleWater(water) {
  return (water?.depth ?? 0) >= DEEP_WATER_DEPTH;
}

/** New forward speed from the engine, brakes and slope, for one substep. */
function longitudinal(v, s, input, cartSurface, traction, wetness, snow, water, grade, h) {
  if (v.air) { v.steer = 0; return v.speed * (1 - .02 * h); } // no grip, drive or brakes off the ground
  let sp = v.speed;
  const throttle = v.wrecked ? 0 : clamp(num(input.throttle), -1, 1);
  const deep = isDeepVehicleWater(water);
  if (v.wrecked) {
    v.launchPull = v.launchCharge = v.reverseHold = 0;
    const drag = (deep ? STALL_DRAG : WRECK_DRAG) * h;
    return Math.abs(sp) <= drag ? 0 : sp - Math.sign(sp) * drag;
  }
  const shallow = water ? 0.15 : 1;
  let driveGrip = wetness > 0 ? 1 - wetness * traction.wetDriveLoss / traction.acceleration : 1;
  let brakeGrip = wetness > 0 ? 1 - wetness * traction.wetBrakeLoss / traction.braking : 1;
  if (snow > 0) {
    driveGrip -= snow * traction.snowDriveLoss / traction.acceleration;
    brakeGrip -= snow * traction.snowBrakeLoss / traction.braking;
  }
  if (s.cart) {
    return cartSpeedStep(sp, { throttle, brake: input.brake || input.handbrake }, cartSurface, grade, h, shallow, driveGrip, brakeGrip);
  }

  const { speed: speedShare, acceleration: accelShare, drag: extraDrag, braking } = traction;
  const brake = s.brake * braking * brakeGrip * (v.brakes ? PERFORMANCE_PARTS.brakes.factor : 1);
  // Real cars: the pedal takes a moment to build, and downforce adds bite at speed.
  let bite = brake;
  if (s.power) {
    const pressing = input.brake || (throttle < -.01 && sp > 0);
    v.pedal = pressing ? Math.min(1, (v.pedal || 0) + h / .08) : 0;
    if (pressing) bite = brake * (Math.max(brakeGrip, .9) / brakeGrip) * (.35 + .65 * v.pedal) * (.92 + .35 * (sp / s.topSpeed) ** 2); // rain barely lengthens the stop
  }
  const top = s.topSpeed * Math.min(1, speedShare * (speedShare < 1 ? s.offroad : 1)) * shallow;
  const pull = -G * (grade / Math.sqrt(1 + grade * grade));
  const over = 2 + extraDrag + (water ? 10 : 0);
  // A held rear brake stages a launch only at rest. Keep the existing
  // handbrake slide at speed. Release with power to use the loaded driveline.
  if (input.handbrake && Math.hypot(sp, v.lat) < 1) {
    const staged = !s.tracked && !input.brake && throttle > .45 && speedShare === 1 && !water;
    v.launchCharge = staged ? Math.min(1, (v.launchCharge || 0) + h * 1.55 * throttle) : 0;
    v.launchPull = 0;
    v.reverseHold = 0;
    return 0;
  }
  if (v.launchCharge) {
    v.launchPull = v.launchCharge;
    v.launchCharge = 0;
  }
  if (v.launchPull) {
    v.launchPull = throttle > .25 && !input.brake && !input.handbrake && !water && speedShare === 1
      ? Math.max(0, v.launchPull - h / 1.45) : 0;
  }
  // The reverse pedal is also the normal brake. Briefly hold at zero after
  // stopping, so a late key-up won't put the transmission into reverse.
  if (v.reverseHold) {
    if (throttle < -.01 && !input.brake && Math.abs(sp) < .1) {
      v.reverseHold = Math.max(0, v.reverseHold - h);
      return 0;
    }
    v.reverseHold = 0;
  }
  if (input.brake || (s.tracked && input.handbrake)) {
    return Math.abs(sp) <= bite * h ? 0 : sp - Math.sign(sp) * bite * h;
  }
  if (throttle > 0.01 && sp >= -0.05) {
    const cap = top * throttle;
    if (sp < cap) {
      const motor = s.accel * (v.engineTune ? 1.18 : 1) * accelShare * driveGrip;
      // The staged start fills a little of the tyre capacity unused by the
      // normal launch. It never increases the speed governor or road grip.
      const spare = Math.max(0, s.grip * brakeGrip - motor);
      const boost = Math.min(spare, motor * .41) * (v.launchPull || 0) * (1 - smoothstep(4, 11, sp));
      // Real cars (s.power): tyre-limited off the line, then power / speed, minus rolling and air drag.
      const a = (s.power
        ? (Math.min(motor, s.power / (s.mass * Math.max(sp, 1))) - (sp > 1 ? 0.15 + 0.6 * s.cda * sp * sp / s.mass : 0)) * throttle
        : (motor + boost) * throttle * Math.max(0.05, 1 - s.fade * (sp / s.topSpeed) ** 2))
        * Math.min(1, (cap - sp) / s.taper) + pull;
      sp = Math.min(cap, sp + a * h);
    } else sp = Math.max(cap, sp - over * h);
  } else if (throttle > 0.01) {
    const decel = s.engineBrake + (brake - s.engineBrake) * throttle;
    sp = Math.min(0, sp + decel * h);
  } else if (throttle < -0.01 && sp > 0) {
    const decel = s.engineBrake + (bite - s.engineBrake) * -throttle;
    sp = Math.max(0, sp - decel * h);
    if (sp === 0) v.reverseHold = .26;
  } else if (throttle < -0.01) {
    const cap = -s.reverseSpeed * -throttle * shallow;
    if (sp > cap) sp = Math.max(cap, sp + (s.reverseAccel * driveGrip * throttle * Math.min(1, (sp - cap) / s.taper) + pull) * h);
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
  if (input.handbrake) {
    const drag = HANDBRAKE_DECEL * braking * brakeGrip * h;
    sp = Math.abs(sp) <= drag ? 0 : sp - Math.sign(sp) * drag;
  }
  return clamp(sp, -s.reverseSpeed, s.topSpeed * 1.15);
}

function addHit(hits, kind, id, speed, extra) {
  const key = `${kind}:${id}`;
  const old = hits.get(key);
  if (!old || speed > old.speed) hits.set(key, { kind, id, speed, ...extra });
}

// Calculate the contact patch only for the final swept pose, not for
// intermediate overlap checks or binary-search probes.
function respond(v, s, c, hits, world, level, turnRate) {
  let otherSpec;
  if (c.other) {
    const o = c.other;
    const [length, width] = dimsOf(o);
    otherSpec = { length, width, mass: massOf(o), health: VEHICLES[o.kind]?.health };
    Object.assign(c, vehicleContact(boxOf(v), boxOf(o), c.nx, c.nz));
  } else if (c.kind === 'wall') {
    Object.assign(c, wallContact(boxOf(v), c, (x, z) => solidAt(world, x, z, level)));
  }
  const hit = resolveImpact(v, s, c, otherSpec, turnRate);
  if (hit && hit.speed > HIT_REPORT) addHit(hits, c.kind, c.id, hit.speed, hit);
}

/** Move as far along (dx, dz, dh) as the world allows; returns the fraction moved and what stopped it. */
function sweep(v, s, world, ctx, dx, dz, dh) {
  if (dx === 0 && dz === 0 && dh === 0) return { frac: 1, contact: null };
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
    if (differentLevels(ctx.level, o.y)) continue;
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
  const cartSurface = s.cart ? drivingSurface(world, v.x, v.z) : null;
  // Snow replaces the underlying wet or dry surface. Never stack two full
  // losses just because the shared forecast happens to be in a rainstorm.
  const wetness = ctx.wetness * (1 - ctx.snow) * (s.cart ? CART_WET_RESPONSE : 1);
  const snow = ctx.snow * (s.cart ? CART_WET_RESPONSE : s.trailTires ? .84 : 1);
  const traction = s.cart ? SURF[cartSurface] ?? GRASS : tireTraction(world, v, s, fx, fz, wetness, snow);
  let gripRetention = wetness > 0 ? 1 - wetness * traction.wetGripLoss / traction.grip : 1;
  if (snow > 0) {
    // Keep slow turns close to wet-road handling. The extra lateral slip on
    // packed snow builds progressively beyond parking speeds.
    const slide = .12 + .88 * smoothstep(5, 11, Math.abs(v.speed));
    const loss = traction.wetGripLoss + (traction.snowGripLoss - traction.wetGripLoss) * slide;
    gripRetention -= snow * loss / traction.grip;
  }
  const water = world.waterAt(v.x, v.z);
  if (isDeepVehicleWater(water)) v.wrecked = true;
  if (v.health <= 0) { v.health = 0; v.wrecked = true; }
  const half = s.wheelbase / 2;
  const grade = (world.heightAt(v.x + fx * half, v.z + fz * half, ctx.level) - world.heightAt(v.x - fx * half, v.z - fz * half, ctx.level)) / s.wheelbase;

  const previousSpeed = v.speed;
  v.speed = longitudinal(v, s, input, cartSurface, traction, wetness, snow, water, grade, h);

  // Steering eases toward the input, scaled to what suits this speed; a wreck's wheels stay where they were.
  if (!v.wrecked) {
    const steerIn = clamp(num(input.steer), -1, 1);
    // Rate-limit the fraction of available lock at speed. A constant rad/s
    // limit otherwise reaches full lateral force in one tick on the highway.
    const limit = s.tracked ? s.maxSteer : steerLimit(s, Math.abs(v.speed), 1 - .46 * (1 - gripRetention));
    const target = steerIn * limit;
    let rate = steerIn === 0 ? s.steerReturn : s.steerRate;
    if (!s.cart) {
      const correcting = v.lat * steerIn > .2 || (v.crashYaw || 0) * steerIn < 0;
      const ramp = input.handbrake || correcting ? .064 : steerIn === 0 ? .091 : .154;
      const high = smoothstep(11, 27, Math.abs(v.speed));
      const rise = ramp * clamp(2.2 / s.steerRate, .78, 1.28) * (s.power ? .5 : 1);
      rate = Math.min(rate, limit / Math.max(.01, high * rise));
    }
    v.steer += clamp(target - v.steer, -rate * h, rate * h);
  }

  // The rear brake helps rotate the car into a corner. When it is already broadside, the
  // tyres cannot add much more rotation in that direction. Opposite steering stays available.
  const rearSlide = handbrakeSlide(v, s, input.handbrake, h);
  const deepeningSlide = !s.cart && v.lat * v.steer < 0 ? Math.abs(v.lat) / Math.max(3, Math.abs(v.speed)) : 0;
  const turnAuthority = 1 - 0.58 * smoothstep(0.30, 0.76, deepeningSlide);
  // Differential steering can turn on the spot. Heading input retains
  // its sign in reverse. Both belts stop with the parking brake. Above
  // walking speed the safe turning rate tapers with available traction.
  let steeringYaw;
  if (s.tracked) {
    const speed = Math.abs(v.speed);
    const turn = input.handbrake || input.brake || v.wrecked ? 0 : v.steer / s.maxSteer;
    const authority = Math.sqrt(traction.grip * gripRetention);
    const demand = turn * authority * s.steerLat / Math.hypot(speed, 4.9);
    const change = (demand - (v.trackYaw || 0)) * (1 - Math.exp(-h * (turn ? 11 : 21)));
    v.trackYaw = (v.trackYaw || 0) + change;
    if (Math.abs(v.trackYaw) < .001 || v.wrecked || input.brake || input.handbrake) v.trackYaw = 0;
    steeringYaw = v.trackYaw;
    v.speed *= Math.exp(-Math.abs(steeringYaw) * h * .16);
  } else {
    steeringYaw = (v.speed * Math.tan(v.steer) / s.wheelbase) * (1 + HANDBRAKE_YAW_GAIN * rearSlide) * turnAuthority;
  }
  // Tyre load from the ground's vertical curvature: light over fast crests, planted in dips.
  let grip = s.grip * (s.cart ? 1 : traction.grip) * gripRetention * (1 - HANDBRAKE_GRIP_LOSS * rearSlide)
    * (s.tracked ? 1 : tyreLoad(v));
  if (snow > 0 && !s.cart && !v.wrecked) {
    // On packed snow the driven or braking wheels have less grip left for
    // cornering. Taper the effect at walking pace to keep parking predictable.
    const demand = Math.abs(previousSpeed - v.speed) / (h * s.brake);
    grip *= 1 - .29 * snow * smoothstep(4, 11, Math.abs(v.speed)) * smoothstep(.1, .56, demand);
  }
  // A hit turns the chassis under its momentum. Tyres on wet or loose ground
  // take longer to catch it. Steering against the spin helps restore control.
  let yaw = steeringYaw;
  if (v.crashYaw) {
    const catchTurn = steeringYaw * v.crashYaw < 0 ? Math.min(1, Math.abs(steeringYaw) * 2) : 0;
    const damping = .83 + .24 * grip + catchTurn + Math.max(0, 1 - Math.abs(v.speed) / 5);
    v.crashYaw *= Math.exp(-damping * h);
    if (Math.abs(v.crashYaw) < .005) v.crashYaw = 0;
    yaw += v.crashYaw;
  }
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
  let rot = dh, remaining = h;
  for (let pass = 0; pass < CONTACT_PASSES; pass++) {
    const { frac, contact } = sweep(v, s, world, ctx, dx, dz, rot);
    if (!contact) break;
    // Velocity components were computed in the intended end frame. Rebase
    // them to the actual impact heading before solving the impulse.
    if (rot) {
      const undo = rot * (frac - 1), cs = Math.cos(undo), sn = Math.sin(undo);
      const forward = v.speed * cs + v.lat * sn;
      v.lat = v.lat * cs - v.speed * sn;
      v.speed = forward;
    }
    respond(v, s, contact, hits, world, ctx.level, pass === 0 ? steeringYaw : 0);
    // Keep a hair's gap so the next move does not start in exact contact (corners graze past instead of catching).
    const sx = v.x + contact.nx * SKIN;
    const sz = v.z + contact.nz * SKIN;
    if (!ctx.ghost && !contactAt(world, sx, sz, v.heading, s.length, s.width, ctx, true)) { v.x = sx; v.z = sz; }
    // The residual move must use the slowed or rebounding velocity. Keep
    // the heading at contact until the next swept angular substep.
    remaining *= 1 - frac;
    rot = 0;
    const cx = Math.sin(v.heading), cz = -Math.cos(v.heading);
    dx = (v.speed * cx - v.lat * cz) * remaining;
    dz = (v.speed * cz + v.lat * cx) * remaining;
    const dn = dx * contact.nx + dz * contact.nz;
    if (dn < 0) { dx -= dn * contact.nx; dz -= dn * contact.nz; }
    if (Math.hypot(dx, dz) < 1e-6) break;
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
      if (!body || body.protected || differentLevels(ctx.level, body.y)
          || !Number.isFinite(body.x) || !Number.isFinite(body.z)) continue;
      if (closestOnBox(b, body.x, body.z).d >= (Number.isFinite(body.r) ? body.r : 0.35)) continue;
      const fresh = !ctx.touchedBefore.has(body.id) && !ctx.touching.has(body.id);
      ctx.touching.add(body.id);
      if (fresh && sp > BODY_HIT) addHit(hits, 'body', body.id, sp, { dir: [wx / sp, wz / sp] });
    }
  }
  if (v.health <= 0) { v.health = 0; v.wrecked = true; }
}

/** Put a vehicle on the ground: y from the height under its centre, pitch and roll from under its wheels. */
function settle(v, s, world, level, dt = 0) {
  const fx = Math.sin(v.heading);
  const fz = -Math.cos(v.heading);
  const hw = s.wheelbase / 2;
  const ht = halfTrack(s);
  const front = world.heightAt(v.x + fx * hw, v.z + fz * hw, level);
  const rear = world.heightAt(v.x - fx * hw, v.z - fz * hw, level);
  const right = world.heightAt(v.x - fz * ht, v.z + fx * ht, level);
  const left = world.heightAt(v.x + fz * ht, v.z - fx * ht, level);
  // Gravity: the car follows the ground until the ground drops away faster than it can fall.
  const ground = world.heightAt(v.x, v.z, level), last = v.gy;
  v.gy = ground;
  if (dt > 0 && Number.isFinite(last) && Math.abs(ground - last) < 3) {
    const vy = (v.vy || 0) - 9.81 * dt, y = v.y + vy * dt;
    if (y > ground + .04) { v.y = y; v.vy = vy; v.air = true; }
    else { v.y = ground; v.vy = clamp((ground - last) / dt, -20, 20); v.air = false; }
  } else { v.y = ground; v.vy = 0; v.air = false; }
  if (v.air) { v.pitch = (v.pitch || 0) - .25 * dt; return; } // nose drops slowly in flight
  const groundPitch = Math.atan2(front - rear, s.wheelbase);
  const groundRoll = Math.atan2(left - right, 2 * ht);
  // The sprung body lags sharp ground changes; settleImpact springs it back.
  absorbTerrain(v, s, groundPitch, groundRoll, v.y, dt);
  v.pitch = groundPitch + (v.impactMotion?.pitch ?? 0);
  v.roll = groundRoll + (v.impactMotion?.roll ?? 0);
}

/**
 * Advance a road vehicle or cart. Mutates `v`.
 *
 * Solid: building outlines and BUILDING cells, tree trunks, the world edge and `others`. The footprint is swept in
 * short moves so nothing is skipped; on contact the velocity into the obstacle is removed and the vehicle slides along
 * it. Damage rises above 2.5 m/s of absorbed speed (2 for carts) and is shared by impulse; at 0 health the vehicle is `wrecked`,
 * loses its drive and rolls to a stop. Shallow water (under 0.5 m) slows it; deeper water stalls it and wrecks it.
 *
 * @param {object} v from newVehicle
 * @param {{throttle?:number, steer?:number, brake?:boolean, handbrake?:boolean}} input throttle -1..1 (negative brakes,
 *   then reverses), steer -1..1 (+ right)
 * @param {import('./world.js').World} world
 * @param {number} dt seconds; clamped to 0.25 and split into 1/60 s substeps
 * @param {{others?: object[], bodies?: Array<{id:*, x:number, z:number, r:number, protected?:boolean}>, wetness?:number, snow?:number}} [near]
 *   `others`: vehicles (newVehicle objects, or anything with x, z, heading and kind or length/width, such as traffic
 *   cars). They are pushed apart from this one by mass and their `speed`/`lat` take a share of a crash when they have
 *   them; one marked `protected` is solid but never moved or damaged. `bodies`: pedestrians and players as discs.
 *   `wetness`: surface moisture from 0 (dry) to 1 (saturated), clamped for finite numbers.
 *   `snow`: local surface cover from 0 (none) to 1 (packed snow).
 * @returns {{hits: Array<{kind:'wall'|'tree'|'vehicle'|'body', id:*, speed:number, dir?:[number, number],
 *   absorbed?:number, scrape?:number, x?:number, z?:number, nx?:number, nz?:number, material?:string}>}}
 *   For solid contacts, x/z is the contact point, nx/nz the outward unit normal, absorbed the normal speed
 *   change before rebound, and scrape the relative speed along the surface. Both speeds are in metres per second.
 *   at most one hit per obstacle per call, with the closing speed (bodies: the vehicle's speed and unit direction of
 *   travel [x, z]). Walls are building ids (or indices), null for the world edge; trees are tree indices. A body is
 *   reported when the vehicle first reaches it at over 3 m/s; `v.touching` remembers the ids in contact between calls.
 */
export function vehicleStep(v, input, world, dt, { others = [], bodies = [], wetness = 0, snow = 0 } = {}) {
  const s = vehicleTrim(v.kind, v.trimId ?? v.id)?.handling ?? VEHICLES[v.kind];
  const total = clamp(Number.isFinite(dt) ? dt : 0, 0, MAX_DT);
  const n = Math.max(1, Math.ceil(total / SUB_DT - 1e-9));
  const h = total / n;
  const hits = new Map();
  if (!Number.isFinite(v.lat)) v.lat = 0;
  if (v.damageZone && v.health >= s.health) delete v.damageZone;
  const ctx = { others: others.filter((o) => o && o !== v && (o.id == null || o.id !== v.id)), bodies,
    wetness: Number.isFinite(wetness) ? clamp(wetness, 0, 1) : 0,
    snow: Number.isFinite(snow) ? clamp(snow, 0, 1) : 0,
    ignore: new Set(), touching: new Set(), touchedBefore: new Set(Array.isArray(v.touching) ? v.touching : []), ghost: false };
  // New cars start with y=0 until they have sampled the surface. Driven cars retain their current deck.
  ctx.level = v.y || Infinity;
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
    for (let i = 0; i < n; i++) {
      substep(v, s, input ?? {}, world, h, ctx, hits);
      if (v.impactMotion) settleImpact(v, h);
      if (!s.cart) driveGears(v, input ?? {}, h);
      ctx.level = world.heightAt(v.x, v.z, ctx.level);
    }
  }
  if (h > 0) v.touching = [...ctx.touching];
  // Test cars do not wear out; only deep water stops them.
  if (s.power) { v.health = s.health; v.wrecked = isDeepVehicleWater(world.waterAt(v.x, v.z)); }
  v.heading = Math.atan2(Math.sin(v.heading), Math.cos(v.heading));
  v.slip = Math.abs(v.speed) + Math.abs(v.lat) < 0.5 ? 0 : Math.atan2(v.lat, Math.abs(v.speed));
  settle(v, s, world, ctx.level, total);
  return { hits: [...hits.values()] };
}

// ---------- seats and doors ----------

/** Seat layouts as [forward, right] offsets in metres, driver first. */
const SEATS = {
  coupe: [[-0.12, -0.42], [-0.12, 0.42]],
  roadster: [[-0.25, -0.39], [-0.25, 0.39]],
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
