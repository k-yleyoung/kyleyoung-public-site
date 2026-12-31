// Drivable vehicles and a helicopter for free roam. Pure: no DOM, no three.js, no clock, no randomness.
//
// Coordinates are metres, X east, Y up, Z south. A heading h points along [sin h, 0, -cos h]: 0 is north, +pi/2 east,
// and steering right increases it. Road cars use a two-axle tyre model with yaw inertia, weight transfer and a
// friction circle (drive-tyres.js) above walking pace, and a kinematic bicycle model while parking; speed-dependent
// steering, a handbrake that locks the rear, engine braking and reverse. The golf cart and tracked carrier stay
// kinematic.
import { SURFACE } from './config.js';
import { collisionBuildings } from './simpson-pavilions.js';
import { breakThrough, contactSpeed, resolveImpact, settleImpact, vehicleContact, wallContact, wallMaterial } from './vehicle-impact.js';
import { absorbTerrain, tyreLoad } from './suspension.js';
import { driveGears } from './drive-gears.js';
import { chassisOf, tyreStep, TYRE_MU } from './drive-tyres.js';
import { PERFORMANCE_PARTS } from './vehicle-parts.js';
import { CART, cartSpeedStep } from './cartmodel.js';
import { pointInPolygon, World } from './world.js';
import { carModel, modelSize } from './vehicle-variants.js';
import { realCarName } from './car-models.js';
import { LOOSE, looseAt, looseGround } from './ground-grip.js';
import { characterOf, cornerHelp, playerHold } from './drive-character.js';
import { rollGlass, wear, wheelsGone } from './crash-damage.js';
import { hypot, settleShape } from './object-shape.js';
import { BIKE_SEATS, BIKE_SPECS } from './bike-designs.js';
import { balance, crashSpill, throwOff, leanSteer, ridden, settleBike, wheelPath } from './bike-dynamics.js';
import { TUMBLE, airControl, cleanLanding, edgeTrip, flightStep, looseBody, restingFace, rollShape, rollStep, tipLift, tumbles } from './vehicle-tumble.js';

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
const HANDBRAKE_RELEASE_RATE = 12;
const HANDBRAKE_SLIDE_START = 4.5;
const HANDBRAKE_SLIDE_FULL = 11;
const HANDBRAKE_DECEL = 4;
const CART_WET_RESPONSE = 0.55;
const SCRUB = 0.5; // m/s2 of forward speed lost while sliding
const HANDBRAKE_LOCK = 0.9; // share of the rear wheels' grip the handbrake turns into a slide at speed
const HANDBRAKE_STEER = 0.5; // extra steering lock (share of the speed limit) allowed while the rear is locked
const YAW_MARGIN = 1.1; // stability control: yaw rate allowed beyond a steady turn at the tyres' limit
const SLIDE_GUARD = 0.3; // rad of rear slip, plus the layout's stability slack, before stability control holds a slide
const HANDBRAKE_YAW_ALLOW = 0.9; // extra yaw (in g of dry grip per m/s) a pulled handbrake may build, on any surface
const SELF_ALIGN = 0.6; // share of a slide's angle the front wheels follow with the steering centred (caster)
const COUNTER_LOCK = 1.3; // full opposite lock: wheels turned this far past the slide angle to bring the car back
const NONE = Object.freeze([]);
const NOBODY = new Set(); // never added to
const BREAK_RADIUS = 1.4; // m round a broken part that opens, unless the destruction side gives its own radius
const KINEMATIC_BELOW = 1.5; // m/s: parking speeds use the kinematic model
const DYNAMIC_ABOVE = 7; // m/s: the tyre model takes over completely
const LOAD_LAG = 0.12; // s, pitch of the sprung body before braking or drive moves weight between the axles
const ABS_RATE = 15; // anti-lock pulses per second
const DRIVER = { steer: 0, throttle: 0, braking: false, handbrake: false, grip: 1 };
const TYRE_STATE = { u: 0, vy: 0, r: 0, crash: 0, turn: 0, ay: 0, scrub: 0 };
const TYRE_INPUT = { delta: 0, mu: 1, muFront: 1, muRear: 1, lock: 0, ax: 0, force: 0, braking: false,
  tc: 0, carry: 0, hold: 0, aim: 0, holdRate: 0, scrub: 1 };
const SLIDE_LOSS = .12; // share of the grip a held slide gives away: a wider line or a slower corner
const RELAY_SPEED = 110; // m/s: the online server turns away positions of anything on wheels past 112
const WRECK_DRAG = 3;
const STALL_DRAG = 8;
const ROLLING = 0.15;
const IDLE_HOLD = 0.45; // m/s²: slope pull (about a 5% grade) an idling car at rest holds against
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
    length: 4.9, width: 1.95, height: 1.78, mass: 2000, topSpeed: 38, accel: 3.4, brake: 8.5, seats: 5, health: 120,
    wheelbase: 2.9, maxSteer: 0.5, reverseSpeed: 7, reverseAccel: 2.8, fade: 0.85, taper: 0.8, engineBrake: 0.9,
    steerLat: 10, steerRate: 2, steerReturn: 2.8, grip: 9, offroad: 1.3, seatHeight: 0.7,
  }),
  pickup: spec({
    length: 5.89, width: 2.03, height: 1.96, mass: 2200, topSpeed: 37, accel: 3.3, brake: 8, seats: 4, health: 130,
    wheelbase: 3.68, maxSteer: 0.5, reverseSpeed: 7, reverseAccel: 2.8, fade: 0.85, taper: 0.8, engineBrake: 0.9,
    steerLat: 9.5, steerRate: 2, steerReturn: 2.8, grip: 8.5, offroad: 1.3, seatHeight: 0.75,
  }),
  truck: spec({
    length: 8.5, width: 2.5, height: 3.4, mass: 9000, topSpeed: 30, accel: 1.6, brake: 6, seats: 2, health: 300,
    wheelbase: 5.2, maxSteer: 0.5, reverseSpeed: 5, reverseAccel: 1.5, fade: 0.9, taper: 0.8, engineBrake: 1.0,
    steerLat: 6, steerRate: 1.4, steerReturn: 2, grip: 7, offroad: 1.1, seatHeight: 1.4,
  }),
  police: spec({
    length: 4.9, width: 1.85, height: 1.56, mass: 1700, topSpeed: 46, accel: 4.6, brake: 9.5, seats: 4, health: 140,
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
    name: realCarName('coupe', 'Ferrari Roma'), length: 4.48, width: 1.88, height: 1.26, mass: 1330, topSpeed: 54, accel: 6.8, brake: 11.2,
    seats: 2, health: 95, wheelbase: 2.66, maxSteer: 0.5, reverseSpeed: 9, reverseAccel: 3.4,
    fade: 0.82, taper: 0.85, engineBrake: 0.82, steerLat: 13.2, steerRate: 2.7, steerReturn: 3.3,
    grip: 12.4, offroad: 0.88, seatHeight: 0.27,
  }),
  roadster: spec({
    name: realCarName('roadster', 'Mazda MX-5 Miata Club'), openCabin: true, length: 4.02, width: 1.76, height: 1.30, mass: 1010, topSpeed: 49, accel: 6.15, brake: 10.8,
    seats: 2, health: 92, wheelbase: 2.4, maxSteer: 0.56, reverseSpeed: 8.2, reverseAccel: 3.3,
    fade: 0.84, taper: 0.85, engineBrake: 0.85, steerLat: 12.8, steerRate: 2.9, steerReturn: 3.4,
    grip: 11.9, offroad: 0.9, seatHeight: 0.295,
  }),
  rally: spec({
    name: realCarName('rally', 'Subaru WRX STI'), length: 4.08, width: 1.80, height: 1.49, mass: 1210, topSpeed: 44, accel: 5.7, brake: 10,
    seats: 4, health: 112, wheelbase: 2.47, maxSteer: 0.56, reverseSpeed: 8, reverseAccel: 3.2,
    fade: 0.83, taper: 0.85, engineBrake: 0.92, steerLat: 12, steerRate: 2.8, steerReturn: 3.2,
    grip: 11, offroad: 1.52, seatHeight: 0.50,
  }),
  ...BIKE_SPECS, // motorcycles and bicycles
});

export const PARKED_TRIMS = Object.freeze({
  'park:8': Object.freeze({
    kind: 'suv', colour: 0x8d7d55, name: realCarName('park:8', 'Toyota 4Runner TRD Pro'),
    handling: spec({ ...VEHICLES.suv, topSpeed: 34, accel: 4.1, brake: 8.6, grip: 8.8, offroad: 1.65, trailTires: true }),
  }),
  'park:11': Object.freeze({
    kind: 'roadster', colour: 0x195943, name: realCarName('park:11', 'Mazda MX-5 Miata Grand Touring'),
    handling: spec({ ...VEHICLES.roadster, topSpeed: 47, accel: 7.0, brake: 11.2, grip: 12.6, steerRate: 3.05 }),
  }),
  'park:18': Object.freeze({
    kind: 'rally', colour: 0x273e79, name: realCarName('park:18', 'Subaru WRX STI Type RA'),
    handling: spec({ ...VEHICLES.rally, topSpeed: 45, accel: 6.35, brake: 10.8, grip: 12.1, steerLat: 12.9, steerRate: 3.15, offroad: 0.94 }),
  }),
});

// The dealer's coachbuilt two-seater keeps the coupe footprint and seat layout
// on the wire. Its longer gears trade loose-surface traction for road speed.
export const VESPER = Object.freeze({
  kind: 'coupe', model: 'vesper', colour: 0x1d82d5, name: realCarName('vesper', 'Aston Martin DB12'),
  handling: spec({ ...VEHICLES.coupe, mass: 1620, topSpeed: 59, accel: 7.65, brake: 11.6,
    steerRate: 2.54, grip: 12.7, offroad: .73 }),
});
// Civilian survey carrier. Sharing the SUV envelope keeps the cabin,
// collision box, seat count and saved/network vehicle kind consistent.
export const CRAWLER_DEMO_ID = 'park:7999';
export const PIONEER = Object.freeze({
  kind: 'suv', model: 'crawler', colour: 0xe99025, name: realCarName('crawler', 'Ripsaw EV3-F4'),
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
// How they drive (drive-character.js): the rest are new supercars. [style, share of the tyre and brake grip above, steering pace]
const EXOTIC_STYLES = { mustang: ['muscle', .58, .42], supra: ['classic', .72, .6], f40: ['classic', .74, .6], f1: ['classic', .78, .65],
  countach: ['classic', .72, .5], corvette: ['classic', .82, .7], c8: ['super', .86, .8], tesla: ['electric', .8, .7], mache: ['electric', .72, .55],
  alphard: ['suv', .62, .4], rb22: ['track', 1, 1], mp45: ['track', 1, 1], mp421: ['track', 1, 1] };
const EXOTIC_TRIMS = Object.fromEntries(Object.entries(EXOTIC_SPECS).map(([n, [mass, kw, cda, topSpeed, launch, brake, grip]]) => {
  const [style, share, pace] = EXOTIC_STYLES[n] ?? ['super', 1, 1];
  return ['exotic:' + n, spec({ kind: 'coupe', handling: spec({ ...VEHICLES.coupe, style, mass, power: kw * 800, cda, topSpeed,
    accel: launch * 9.81, brake: brake * 9.81 * 1.9 * share, grip: Math.max(grip * 1.95 * share, launch * 9.81), steerLat: Math.max(grip * 1.95, 22) * share,
    maxSteer: 0.62, steerRate: 6.5 * pace, steerReturn: 8.2 * pace }) })];
}));

/** Specs of the road models other than each kind's base (vehicle-variants.js), made on first use. */
const variantSpecs = new Map(); // kind -> model -> spec or null

/**
 * The handling of one of a kind's other road models (a minivan or crossover SUV, an extended-cab pickup): the kind's
 * spec at that model's real length, width, height and wheelbase, with the mass scaled to its footprint. Null for the
 * base model, an unknown one or a kind without models.
 * @param {string} kind
 * @param {string|null|undefined} model
 */
export function variantSpec(kind, model) {
  if (!model) return null;
  let byModel = variantSpecs.get(kind);
  if (!byModel) variantSpecs.set(kind, byModel = new Map());
  let out = byModel.get(model);
  if (out !== undefined) return out;
  const size = modelSize(kind, model);
  const base = VEHICLES[kind];
  out = null;
  if (size && !size.base && base) {
    const k = size.length / base.length;
    out = spec({ ...base, variant: model, length: size.length, width: size.width, height: size.height,
      wheelbase: size.wheelbase, mass: Math.round(base.mass * k * size.width / base.width) });
  }
  byModel.set(model, out);
  return out;
}

/** The spec a vehicle drives with: its trim's, its road model's (`v.variant`), or its kind's. */
export function vehicleSpec(v) {
  return vehicleTrim(v.kind, v.trimId ?? v.id)?.handling ?? variantSpec(v.kind, v.variant) ?? VEHICLES[v.kind];
}

/** How the player's own car feels (drive-character.js), or null for a golf cart, a tracked carrier, a motorcycle (its rider steers it) or a helicopter. */
export function vehicleFeel(v) {
  const s = vehicleSpec(v);
  return !s || s.cart || s.tracked || s.bike || s.rotorRadius ? null : characterOf(s, v.kind);
}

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
const PAVEMENT = tractionProfile(1, 1, 1, 0, 1, { lateral: 0.2, drive: 0.12, brake: 0.27 }, PACKED_SNOW);
const TUNED_PAVEMENT = {
  ...PAVEMENT,
  grip: PAVEMENT.grip * PERFORMANCE_PARTS.tires.factor,
  wetGripLoss: PAVEMENT.wetGripLoss * PERFORMANCE_PARTS.tires.factor,
  snowGripLoss: PAVEMENT.snowGripLoss * PERFORMANCE_PARTS.tires.factor,
};
const GRASS = tractionProfile(0.45, 0.65, 0.7, 1, 0.67, { lateral: 0.42, drive: 0.32, brake: 0.40 });
const TRAIL_GRASS = tractionProfile(GRASS.speed, 0.76, 0.77, GRASS.drag, 0.71, { lateral: 0.37, drive: 0.29, brake: 0.40 });
// Loose roads (ground-grip.js): crushed-limestone gravel rolls under the tyres, a worn chip seal sheds stones.
const GRAVEL = tractionProfile(0.86, 0.66, 0.74, 0.35, 0.72, { lateral: 0.14, drive: 0.12, brake: 0.14 });
const CHIP_SEAL = tractionProfile(1, 0.92, 0.95, 0.05, 0.93, { lateral: 0.2, drive: 0.13, brake: 0.27 }, PACKED_SNOW);
const FIRM_TURF = tractionProfile(0.6, 0.75, 0.8, 0.5, 0.8, { lateral: 0.33, drive: 0.24, brake: 0.34 });
const SAND_PROFILE = tractionProfile(0.25, 0.5, 0.5, 2.5, 0.53, { lateral: 0.085, drive: 0.085, brake: 0.08 },
  { lateral: .19, drive: .16, brake: .18 });
// `dig`: how far a sideways-sliding tyre ploughs in (a soft verge trips a slide; vehicle-tumble.js). `mud`: how much
// a soaking turns the ground to mud that the wheels sink into (extra rolling drag at full wetness, m/s²).
for (const [row, dig, mud] of [[PAVEMENT, 0, 0], [TUNED_PAVEMENT, 0, 0], [CHIP_SEAL, 0, 0], [GRAVEL, 0.5, 0.15],
  [GRASS, 1, 1.1], [TRAIL_GRASS, 1, 0.9], [FIRM_TURF, 0.6, 0.45], [SAND_PROFILE, 1.3, 0]]) {
  row.dig = dig;
  row.mud = mud;
}
const SURF = [];
const setSurf = (codes, row) => { for (const c of codes) SURF[c] = row; };
setSurf([SURFACE.ROAD, SURFACE.PATH], PAVEMENT);
setSurf([SURFACE.FAIRWAY, SURFACE.FRINGE, SURFACE.TEE, SURFACE.GREEN], FIRM_TURF);
setSurf([SURFACE.SAND], SAND_PROFILE);

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const trunkRadius = (h) => 0.07 + 0.016 * h;
const lengthOf = (o) => o.length ?? (variantSpec(o.kind, o.variant) ?? VEHICLES[o.kind])?.length ?? 4.6;
const widthOf = (o) => o.width ?? (variantSpec(o.kind, o.variant) ?? VEHICLES[o.kind])?.width ?? 1.8;
const massOf = (o) => o.mass ?? vehicleTrim(o.kind, o.trimId ?? o.id)?.handling.mass ?? variantSpec(o.kind, o.variant)?.mass
  ?? VEHICLES[o.kind]?.mass ?? 1500;

/**
 * A new road vehicle (or golf cart) at rest. y, pitch and roll come from the ground on the first step.
 * @param {'car'|'suv'|'pickup'|'truck'|'police'|'cart'|'coupe'|'rally'|'roadster'} kind
 * @param {[number, number]} pos [x, z]
 * @param {number} heading radians
 * @param {{id?: *, colour?: number}} [options]
 * @returns {{id:*, kind:string, x:number, y:number, z:number, heading:number, speed:number, lat:number, slip:number,
 *   steer:number, pitch:number, roll:number, health:number, colour:number, driver:*, wrecked:boolean}}
 *   speed is the signed forward speed, lat the sideways speed of the rear axle (+ right) while sliding, slip the
 *   rear axle's angle between the heading and the direction of travel (+ when sliding to the right), steer the
 *   front-wheel angle (+ right), yawRate the tyre-driven turning rate (rad/s, + right), pitch positive nose up, roll
 *   positive when the left side is higher. `rearLock` tracks transient handbrake grip.
 *   After a collision, `crashYaw` is the residual angular velocity (rad/s), `impactMotion` the settling suspension
 *   and `damageZone` holds local dent fractions from 0 to 1 for front, rear, left and right panels.
 */
export function newVehicle(kind, [x, z], heading = 0, { id = null, colour = 0xb0b4b8, variant = null } = {}) {
  if (!DRIVABLE.has(kind)) throw new Error(`Unknown vehicle kind ${kind}`);
  // The road model it is drawn as (car-body.js), so the footprint matches the body.
  const model = carModel(kind, id, variant, !!vehicleTrim(kind, id));
  return vehicleRecord(id, kind, x, z, heading, VEHICLES[kind].health, colour, variantSpec(kind, model) ? model : undefined);
}

/** Every property a road vehicle ever has (object-shape.js says why); undefined means "not so far". */
function vehicleRecord(id, kind, x, z, heading, health, colour, variant) {
  return {
    id, kind, x, y: 0, z, heading, speed: 0, lat: 0, slip: 0, steer: 0, pitch: 0, roll: 0, rearLock: 0, yawRate: 0,
    health, colour, driver: null, wrecked: false, variant, moved: undefined, touching: undefined,
    // Driving (vehicleStep).
    boosting: undefined, boost: undefined, wheelspin: undefined, axleLoad: undefined, shiftPulse: undefined, driveGear: undefined,
    engineRate: undefined, reverseHold: undefined, launchPull: undefined, launchCharge: undefined, pedal: undefined,
    abs: undefined, absPhase: undefined, trackYaw: undefined, drift: undefined, meant: undefined, plough: undefined, sway: undefined,
    thrown: undefined,
    // Knocks, flight and rolling over (vehicle-impact.js, vehicle-tumble.js).
    crashYaw: undefined, impactMotion: undefined, damageZone: undefined, lastHit: undefined, air: undefined, airPitch: undefined,
    airPitchRate: undefined, landed: undefined, cleanly: undefined, tip: undefined, tipRate: undefined, rolled: undefined,
    overturned: undefined,
    // Two wheels (bike-dynamics.js).
    lean: undefined, leanRate: undefined, wheelie: undefined, wheelieRate: undefined, foot: undefined, stand: undefined,
    fork: undefined, shock: undefined, fallen: undefined, spill: undefined, flung: undefined, crank: undefined, cadence: undefined, unsettled: undefined, wash: undefined,
    barTurn: undefined, hang: undefined, airEnd: undefined,
    // Tyres.
    punctured: undefined, deflation: undefined, onRim: undefined, rimScrape: undefined, rideDrop: undefined,
    // Other systems.
    maxHealth: undefined, burning: undefined, burnt: undefined, scorch: undefined, remote: undefined, remoteSignal: undefined,
    protected: undefined, engineTune: undefined, tires: undefined, brakes: undefined, trimId: undefined, garageFinish: undefined,
  };
}
settleShape(vehicleRecord(null, 'car', 0, 0, 0, 0, 0));

// ---------- tyres ----------

/** Wheel order for punctures: front left, front right, rear left, rear right. */
export const WHEELS = Object.freeze(['fl', 'fr', 'rl', 'rr']);

/**
 * Punctured tyres. A punctured tyre loses its air over a few seconds (faster as it rolls) and then runs on its rim.
 * `leak`/`roll`: deflation per second at rest and per m/s of speed. `drop`: how far that corner sinks when flat (m).
 * `grip`: share of its grip a flat tyre loses, `rimGrip` on the bare rim. `drag`/`rimDrag`: rolling drag per tyre
 * (m/s²), growing by `dragSpeed` per m/s. `pullFront`/`pullRear`: the steer (share of the available lock) the drag of a
 * flat on one side pulls toward it. `rim`: the deflation from which a tyre runs on its rim. `goneGrip`/`goneDrag`: the
 * same for a wheel that is not there (crash-damage.js WHEEL_GONE, a deflation above 1): the corner drags its hub.
 */
export const PUNCTURE = Object.freeze({
  leak: 0.2, roll: 0.012, drop: 0.085, grip: 0.4, rimGrip: 0.62, drag: 0.25, rimDrag: 0.35, dragSpeed: 0.06,
  pullFront: 0.1, pullRear: 0.04, rim: 0.97, goneGrip: 0.82, goneDrag: 1.1,
});

/**
 * Puncture a tyre (a spike strip, a shot). It goes down over a few seconds, or at once with `blowout`. The state is
 * `v.punctured` and `v.deflation` (0 full .. 1 flat) per wheel in WHEELS order; vehicleStep sets `v.onRim` (tyres on
 * their rims), `v.rimScrape` (m/s the rims scrape along the road, for sparks and sound) and `v.rideDrop` (m).
 * @param {object} v a road vehicle (not a cart or tracked carrier)
 * @param {number|'fl'|'fr'|'rl'|'rr'} wheel
 * @param {{blowout?: boolean}} [opts]
 * @returns {boolean} whether it has such a tyre
 */
export function puncture(v, wheel, { blowout = false } = {}) {
  const i = typeof wheel === 'number' ? wheel : WHEELS.indexOf(wheel);
  if (!v || !(i >= 0 && i < 4) || !DRIVABLE.has(v.kind)) return false;
  const s = vehicleSpec(v);
  if (s.cart || s.tracked) return false;
  v.punctured ??= [false, false, false, false];
  v.deflation ??= [0, 0, 0, 0];
  v.punctured[i] = true;
  if (blowout) v.deflation[i] = Math.max(1, v.deflation[i]);
  if (s.bike) { v.punctured[i ^ 1] = true; if (blowout) v.deflation[i ^ 1] = 1; } // one wheel at each end
  return true;
}

/** New tyres all round, and wheels where there are none. */
export function repairTyres(v) {
  v.punctured = undefined;
  v.deflation = undefined;
  v.onRim = 0;
  v.rimScrape = 0;
  v.rideDrop = 0;
}

/**
 * Where a wheel touches the ground, world [x, z] (for spike strips and sparks).
 * @param {object} v
 * @param {number|'fl'|'fr'|'rl'|'rr'} wheel
 * @param {number[]} [out] reused when given
 */
export function wheelPoint(v, wheel, out = [0, 0]) {
  const i = typeof wheel === 'number' ? wheel : WHEELS.indexOf(wheel);
  const s = vehicleSpec(v);
  const a = (i < 2 ? 1 : -1) * s.wheelbase / 2, c = (i % 2 ? 1 : -1) * halfTrack(s);
  out[0] = v.x + Math.sin(v.heading) * a + Math.cos(v.heading) * c;
  out[1] = v.z - Math.cos(v.heading) * a + Math.sin(v.heading) * c;
  return out;
}

const FLAT = { front: 1, rear: 1, grip: 1, pull: 0, drag: 0 };

/** Let punctured tyres down and work out what the flats do this substep (FLAT, reused), or null with none. */
function flats(v, h) {
  const d = v.deflation;
  if (!Array.isArray(d) || d.length !== 4) return null;
  const p = v.punctured, P = PUNCTURE, sp = Math.abs(v.speed);
  let rims = 0, drag = 0, lf = 0, lr = 0;
  for (let i = 0; i < 4; i++) {
    if (p?.[i] && d[i] < 1) d[i] = Math.min(1, d[i] + h * (P.leak + P.roll * sp));
    const rim = d[i] >= P.rim;
    if (rim) rims++;
    const loss = d[i] > 1 ? P.goneGrip : rim ? P.rimGrip : P.grip * d[i];
    if (i < 2) lf += loss / 2; else lr += loss / 2;
    drag += P.drag * d[i] + (d[i] > 1 ? P.goneDrag : rim ? P.rimDrag : 0);
  }
  FLAT.front = 1 - lf;
  FLAT.rear = 1 - lr;
  FLAT.grip = 1 - (lf + lr) / 2;
  FLAT.pull = -(P.pullFront * (d[0] - d[1]) + P.pullRear * (d[2] - d[3]));
  FLAT.drag = drag * (1 + P.dragSpeed * sp);
  v.onRim = rims;
  v.rimScrape = rims && sp > 0.5 ? sp : 0;
  return FLAT;
}

// ---------- geometry ----------

/** An oriented rectangle: centre, forward and right unit vectors, half length and half width. */
function box(x, z, heading, length, width) {
  return { x, z, fx: Math.sin(heading), fz: -Math.cos(heading), rx: Math.cos(heading), rz: Math.sin(heading), hl: length / 2, hw: width / 2 };
}

/** The same, written over a rectangle that is no longer needed. */
function setBox(b, x, z, heading, length, width) {
  const sin = Math.sin(heading), cos = Math.cos(heading);
  b.x = x; b.z = z; b.fx = sin; b.fz = -cos; b.rx = cos; b.rz = sin; b.hl = length / 2; b.hw = width / 2;
  return b;
}
// Rectangles and the overlap written over and over by the contact tests, several for every vehicle on every step.
const FOOTPRINT = box(.5, .5, .5, .5, .5), OTHER = box(.5, .5, .5, .5, .5), OVERLAP = { nx: .5, nz: .5, depth: .5 };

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

/**
 * Closest approach of a capsule's axis (segment x1,z1 to x2,z2; a post when both ends match) to a rectangle: the
 * point qx,qz on the rectangle, the point ox,oz on the axis and the distance between them (0 when they cross).
 */
function capsuleOnBox(b, f) {
  const x1 = f.x1 ?? f.x, z1 = f.z1 ?? f.z;
  const x2 = f.x2 ?? x1, z2 = f.z2 ?? z1;
  // In the rectangle's frame: a along its length, c across.
  const a1 = (x1 - b.x) * b.fx + (z1 - b.z) * b.fz, c1 = (x1 - b.x) * b.rx + (z1 - b.z) * b.rz;
  const da = (x2 - b.x) * b.fx + (z2 - b.z) * b.fz - a1, dc = (x2 - b.x) * b.rx + (z2 - b.z) * b.rz - c1;
  // Liang-Barsky clip: if the axis crosses the rectangle the distance is 0 where it enters.
  let t0 = 0, t1 = 1;
  const clip = (p, q) => {
    if (Math.abs(p) < 1e-12) return q >= 0;
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
    return true;
  };
  let bestT = 0, bestA = 0, bestC = 0, best = Infinity;
  if (clip(-da, a1 + b.hl) && clip(da, b.hl - a1) && clip(-dc, c1 + b.hw) && clip(dc, b.hw - c1)) {
    bestT = t0; bestA = a1 + da * t0; bestC = c1 + dc * t0; best = 0;
  } else {
    const len2 = da * da + dc * dc;
    const consider = (t) => {
      const pa = a1 + da * t, pc = c1 + dc * t;
      const qa = clamp(pa, -b.hl, b.hl), qc = clamp(pc, -b.hw, b.hw);
      const d = hypot(pa - qa, pc - qc);
      if (d < best) { best = d; bestT = t; bestA = qa; bestC = qc; }
    };
    consider(0);
    consider(1);
    // The rectangle's corners against the axis.
    if (len2 > 1e-12) {
      for (let k = 0; k < 4; k++) {
        const ca = k & 1 ? b.hl : -b.hl, cc = k & 2 ? b.hw : -b.hw;
        consider(clamp(((ca - a1) * da + (cc - c1) * dc) / len2, 0, 1));
      }
    }
  }
  const ox = x1 + (x2 - x1) * bestT, oz = z1 + (z2 - z1) * bestT;
  return { qx: b.x + b.fx * bestA + b.rx * bestC, qz: b.z + b.fz * bestA + b.rz * bestC, ox, oz, d: best };
}

/** Whether a capsule is certainly further than `reach` from a point. */
function outOfReach(f, x, z, reach) {
  const x1 = f.x1 ?? f.x, z1 = f.z1 ?? f.z, x2 = f.x2 ?? x1, z2 = f.z2 ?? z1, far = reach + f.r;
  return (x1 < x2 ? x1 : x2) - x > far || x - (x1 > x2 ? x1 : x2) > far || (z1 < z2 ? z1 : z2) - z > far || z - (z1 > z2 ? z1 : z2) > far;
}

/** Closest point of a rectangle to a point, and the distance (0 inside). */
function closestOnBox(b, px, pz) {
  const dx = px - b.x;
  const dz = pz - b.z;
  const a = clamp(dx * b.fx + dz * b.fz, -b.hl, b.hl);
  const c = clamp(dx * b.rx + dz * b.rz, -b.hw, b.hw);
  const qx = b.x + b.fx * a + b.rx * c;
  const qz = b.z + b.fz * a + b.rz * c;
  return { qx, qz, d: hypot(px - qx, pz - qz) };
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

/**
 * Separating-axis test of two rectangles: the smallest push {nx, nz, depth} moving `a` out of `b`, or null.
 * The push is written into `OVERLAP`: read it before the next test.
 */
function sat(a, b) {
  const dx = a.x - b.x, dz = a.z - b.z;
  let depth = Infinity, nx = 0, nz = 0;
  for (let i = 0; i < 4; i++) {
    const own = i < 2 ? a : b, along = (i & 1) === 0;
    const ux = along ? own.fx : own.rx, uz = along ? own.fz : own.rz;
    const ra = a.hl * Math.abs(a.fx * ux + a.fz * uz) + a.hw * Math.abs(a.rx * ux + a.rz * uz);
    const rb = b.hl * Math.abs(b.fx * ux + b.fz * uz) + b.hw * Math.abs(b.rx * ux + b.rz * uz);
    const d = dx * ux + dz * uz;
    const deep = ra + rb - Math.abs(d);
    if (deep <= 1e-9) return null;
    if (i === 0 || deep < depth) {
      const s = d < 0 ? -1 : 1;
      nx = ux * s; nz = uz * s; depth = deep;
    }
  }
  OVERLAP.nx = nx; OVERLAP.nz = nz; OVERLAP.depth = depth;
  return OVERLAP;
}

const boxOf = (o, out) => out ? setBox(out, o.x, o.z, o.heading ?? 0, lengthOf(o), widthOf(o))
  : box(o.x, o.z, o.heading ?? 0, lengthOf(o), widthOf(o));

/**
 * Whether two vehicles' footprints overlap. Each is `{x, z, heading, kind}` or carries its own `length` and `width`
 * (traffic cars do).
 * @returns {boolean}
 */
const differentLevels = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) > 3;

export function overlaps(a, b) {
  return !differentLevels(a.y, b.y) && sat(boxOf(a, FOOTPRINT), boxOf(b, OTHER)) !== null;
}

// ---------- world lookups ----------

const cache = new WeakMap();
const NO_BUILDINGS = Object.freeze([]);

/** Per-world buckets of building outlines, and the largest trunk and crown. */
function worldIndex(world) {
  const buildingCount = world.course?.buildings?.length ?? 0;
  let idx = cache.get(world);
  if (idx && idx.buildingCount === buildingCount) return idx;
  const list = collisionBuildings(world.course?.buildings ?? []);
  const cell = 24;
  const map = new Map();
  for (const b of list) {
    const xs = b.poly.map((p) => p[0]);
    const zs = b.poly.map((p) => p[1]);
    for (let i = Math.floor(Math.min(...xs) / cell); i <= Math.floor(Math.max(...xs) / cell); i++) {
      for (let j = Math.floor(Math.min(...zs) / cell); j <= Math.floor(Math.max(...zs) / cell); j++) {
        const k = bucketKey(i, j);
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
  idx = { map, cell, maxTrunk, maxCrown, buildingCount, open: new Map(), raster: false, openTrees: null, openCount: 0, openSurface: null, openResets: 0 };
  cache.set(world, idx);
  return idx;
}

const bucketKey = (i, j) => (i + 32768) * 65536 + (j + 32768);

// Most of the time a car is on a street with nothing solid within reach. Squares of ground are looked over once and
// remembered, so that the footprint is only sampled against walls, guard rails and trunks where a square holds some.
const OPEN_CELL = 8;
const LOOKED = 1, WALLS = 2, TRUNKS = 4;

/** Whether a world's ground is the static raster `openGround` can look over: real map data, no stand-ins. */
function rasterWorld(world) {
  return world instanceof World && world.inBounds === World.prototype.inBounds && world.bridgeGuardAt === World.prototype.bridgeGuardAt
    && world.treesNear === World.prototype.treesNear && (world.surfaceAt === World.prototype.surfaceAt || world.surfaceAt.pavedOver === true);
}

/** What a square of ground may hold. Errs toward WALLS and TRUNKS: a square without them has none for certain. */
function lookOver(world, idx, i, j) {
  const x0 = i * OPEN_CELL, z0 = j * OPEN_CELL, x1 = x0 + OPEN_CELL, z1 = z0 + OPEN_CELL;
  let found = LOOKED;
  if (world.trees?.length && world.treesNear((x0 + x1) / 2, (z0 + z1) / 2, OPEN_CELL * Math.SQRT1_2 + idx.maxTrunk + .1).length) found |= TRUNKS;
  // The areas out of bounds are half planes and quarter planes along the axes: one that meets the square holds a corner.
  if (!world.inBounds(x0, z0) || !world.inBounds(x1, z0) || !world.inBounds(x0, z1) || !world.inBounds(x1, z1)) return found | WALLS;
  for (const b of buildingsNear(world, x0, z0, x1, z1)) {
    let ax = Infinity, az = Infinity, bx = -Infinity, bz = -Infinity;
    for (const p of b.poly) { ax = Math.min(ax, p[0]); az = Math.min(az, p[1]); bx = Math.max(bx, p[0]); bz = Math.max(bz, p[1]); }
    if (ax <= x1 + .1 && bx >= x0 - .1 && az <= z1 + .1 && bz >= z0 - .1) return found | WALLS;
  }
  // A sample at least every raster cell, a little beyond the edges.
  const course = world.course, step = Math.min(course.surface.cell, course.surfaceInner?.cell ?? Infinity) * .99;
  const n = Math.ceil((OPEN_CELL + 4 * step) / step);
  for (let a = 0; a <= n; a++) {
    for (let c = 0; c <= n; c++) {
      const x = x0 - 2 * step + a * step, z = z0 - 2 * step + c * step;
      if (world.surfaceAt(x, z) === SURFACE.BUILDING || world.bridgeGuardAt(x, z, 2 * step)) return found | WALLS;
    }
  }
  return found;
}

/** WALLS and TRUNKS for the squares under a rectangle of the map: neither bit means nothing solid stands there. */
function openGround(world, x0, z0, x1, z1) {
  const idx = worldIndex(world);
  if (idx.openTrees !== world.trees || idx.openCount !== world.trees?.length || idx.openSurface !== world.surfaceAt || idx.openResets !== world.wallResets) {
    idx.openTrees = world.trees; idx.openCount = world.trees?.length; idx.openSurface = world.surfaceAt;
    idx.openResets = world.wallResets; // walls that came back (destruct-state.js reset)
    idx.open.clear();
    idx.raster = rasterWorld(world);
  }
  if (!idx.raster || !(x1 - x0 < 64 && z1 - z0 < 64)) return WALLS | TRUNKS; // also when a number is NaN
  let found = 0;
  for (let i = Math.floor(x0 / OPEN_CELL); i <= Math.floor(x1 / OPEN_CELL); i++) {
    for (let j = Math.floor(z0 / OPEN_CELL); j <= Math.floor(z1 / OPEN_CELL); j++) {
      const k = (i + 4096) * 8192 + (j + 4096);
      let square = idx.open.get(k);
      if (square === undefined) idx.open.set(k, square = Math.abs(i) < 4096 && Math.abs(j) < 4096 ? lookOver(world, idx, i, j) : LOOKED | WALLS | TRUNKS);
      found |= square;
    }
  }
  return found;
}

function buildingsNear(world, x0, z0, x1, z1) {
  const { map, cell } = worldIndex(world);
  const i0 = Math.floor(x0 / cell), i1 = Math.floor(x1 / cell);
  const j0 = Math.floor(z0 / cell), j1 = Math.floor(z1 / cell);
  if (i0 === i1 && j0 === j1) return map.get(bucketKey(i0, j0)) ?? NO_BUILDINGS;
  const out = new Set();
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) {
      for (const building of map.get(bucketKey(i, j)) ?? NO_BUILDINGS) out.add(building);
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
      const length = hypot(dx, dz);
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
  const l = hypot(sx, sz);
  if (l < 1e-6) {
    const m = hypot(fx, fz) || 1;
    return [fx / m, fz / m];
  }
  return [sx / l, sz / l];
}

/** The first wall, guard rail or world edge under a footprint, or null. */
function wallUnder(world, b, x, z, length, width, ctx, extentX, extentZ) {
  // World edge and building cells, sampled round the outline.
  const nl = Math.ceil(length / SAMPLE);
  const nw = Math.ceil(width / SAMPLE);
  const open = ctx.passed.length > 0 || ctx.openings.length > 0;
  const test = (a, c) => {
    const px = x + b.fx * a + b.rx * c;
    const pz = z + b.fz * a + b.rz * c;
    if (!world.inBounds(px, pz)) return { px, pz };
    if (world.bridgeGuardAt?.(px, pz, 0, ctx.level)) return { px, pz, material: 'metal' };
    if (world.surfaceAt(px, pz) === SURFACE.BUILDING) {
      const building = world.buildingAt(px, pz);
      if (open && breached(world, ctx, building, px, pz)) return null;
      return { px, pz, cell: true, building };
    }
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
    let cs;
    for (const bd of buildingsNear(world, x - extentX, z - extentZ, x + extentX, z + extentZ)) {
      cs ??= corners(b);
      const p = boxPolygon(b, bd.poly, cs);
      if (p && open && breached(world, ctx, bd, p[0], p[1])) continue;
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
  return null;
}

/**
 * The first thing a footprint at this pose touches: `{kind, id, nx, nz, other?}` with the normal pointing out of the
 * obstacle, or null when the pose is clear.
 */
function contactAt(world, x, z, heading, length, width, ctx, withVehicles = true) {
  const b = setBox(FOOTPRINT, x, z, heading, length, width);
  const extentX = Math.abs(b.fx) * b.hl + Math.abs(b.rx) * b.hw;
  const extentZ = Math.abs(b.fz) * b.hl + Math.abs(b.rz) * b.hw;
  const ground = openGround(world, x - extentX, z - extentZ, x + extentX, z + extentZ);
  const wall = ground & WALLS ? wallUnder(world, b, x, z, length, width, ctx, extentX, extentZ) : null;
  if (wall) return wall;
  // Tree trunks, exactly.
  const t = world.trees;
  if (ground & TRUNKS && t && t.length) {
    const { maxTrunk } = worldIndex(world);
    const open = ctx.passed.length > 0 || ctx.openings.length > 0;
    for (const n of world.treesNear(x, z, hypot(b.hl, b.hw) + maxTrunk)) {
      const tx = t[n * 5];
      const tz = t[n * 5 + 1];
      if (open && felled(ctx, n, tx, tz)) continue;
      const r = trunkRadius(t[n * 5 + 2]);
      const q = closestOnBox(b, tx, tz);
      if (q.d < r) {
        let nx = q.qx - tx;
        let nz = q.qz - tz;
        let l = hypot(nx, nz);
        if (l < 1e-9) { nx = x - tx; nz = z - tz; l = hypot(nx, nz) || 1; }
        return { kind: 'tree', id: n, nx: nx / l, nz: nz / l, x: q.qx, z: q.qz, material: 'bark' };
      }
    }
  }
  // Posts, hydrants, poles and fence runs supplied by the caller, as capsules.
  const reach = hypot(b.hl, b.hw) + .01;
  for (const f of ctx.fixtures) {
    if (!f || outOfReach(f, x, z, reach) || differentLevels(ctx.level, f.y) || (ctx.passed.length && passedFixture(ctx.passed, f.id))) continue;
    const q = capsuleOnBox(b, f);
    if (q.d < f.r) {
      let nx = q.qx - q.ox;
      let nz = q.qz - q.oz;
      let l = hypot(nx, nz);
      if (l < 1e-9) { nx = x - q.ox; nz = z - q.oz; l = hypot(nx, nz) || 1; }
      return { kind: 'fixture', id: f.id, nx: nx / l, nz: nz / l, x: q.qx, z: q.qz, material: f.material ?? 'metal' };
    }
  }
  if (withVehicles) {
    const { others, reaches } = ctx;
    for (let i = 0; i < others.length; i++) {
      const o = others[i], far = reach + reaches[i];
      if ((o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) > far * far || ctx.ignore.has(o) || differentLevels(ctx.level, o.y)) continue;
      const s = sat(b, boxOf(o, OTHER));
      if (s) return { kind: 'vehicle', id: o.id, nx: s.nx, nz: s.nz, other: o, material: 'vehicle' };
    }
  }
  return null;
}

// ---------- driving ----------

/**
 * The wheel angle that asks for `steerLat` of cornering at this speed. Tyres need a little more angle than the
 * geometry (the understeer gradient), so road cars add it: full lock then reaches the tyres' limit at any speed, and
 * a wheel angle requested for a kinematic path (police pure pursuit) gets the same correction in proportion.
 * vehicleStep turns the front wheels to `input.steer` times this (exported for drive-pilot.js).
 */
export function steerLimit(s, speed, authority = 1, ch = null) {
  const v2 = speed * speed;
  if (v2 < 1e-6) return s.maxSteer;
  const extra = ch ? ch.understeer / (s.grip * TYRE_MU) * s.steerLat * authority : 0;
  return Math.min(s.maxSteer, Math.atan((s.steerLat * s.wheelbase * authority) / v2) + extra);
}

/** Rear grip changes over a few ticks, and the handbrake holds normally below cornering speed. */
function handbrakeSlide(v, spec, held, dt, assist = false) {
  if (spec.cart || spec.tracked || v.wrecked) {
    if (v.rearLock) v.rearLock = 0;
    return 0;
  }
  const lock = v.rearLock ?? 0;
  if (!lock && !held) return 0;
  const target = held ? 1 : 0;
  const change = (held ? (assist ? 14 : HANDBRAKE_LOCK_RATE) : (assist ? 16 : HANDBRAKE_RELEASE_RATE)) * dt;
  v.rearLock = lock + clamp(target - lock, -change, change);
  return v.rearLock * smoothstep(assist ? 3.2 : HANDBRAKE_SLIDE_START, assist ? 8.5 : HANDBRAKE_SLIDE_FULL, Math.abs(v.speed));
}

const halfTrack = (s) => (s.bike ? 0 : Math.max(0.4, s.width / 2 - 0.15));
const drivingSurface = (world, x, z) => world.streetSurfaceAt?.(x, z) ?? world.surfaceAt(x, z);

// Loose road surfaces of each world's course, indexed once (ground-grip.js).
const LOOSE_INDEX = new WeakMap();
function looseIndex(world) {
  const course = world.course;
  if (!course || typeof course !== 'object') return null;
  let index = LOOSE_INDEX.get(course);
  if (index === undefined) LOOSE_INDEX.set(course, index = looseGround(course));
  return index;
}

/** The loose road surface at a point (ground-grip.js LOOSE), from the same index the tyres use. */
export const looseGroundAt = (world, x, z) => looseAt(looseIndex(world), x, z);

function tireSurface(world, x, z, tuned, trail) {
  const code = drivingSurface(world, x, z);
  const surface = SURF[code] ?? GRASS;
  if (trail && surface === GRASS) return TRAIL_GRASS;
  if (surface === PAVEMENT) {
    const loose = looseAt(looseIndex(world), x, z);
    if (loose === LOOSE.GRAVEL) return GRAVEL;
    if (loose === LOOSE.CHIP) return CHIP_SEAL;
  }
  return tuned && surface === PAVEMENT ? TUNED_PAVEMENT : surface;
}

/** Share of the pavement's sideways grip the ground at (x, z) gives road tyres: 1 on pavement, less on gravel and grass. */
export function groundHold(world, x, z) {
  return Math.min(1, tireSurface(world, x, z, false, false).grip / PAVEMENT.grip);
}

// Front and rear axle grip relative to the four-wheel blend, written by tireTraction.
const AXLE_GRIP = [1, 1];
// How far the tyres on each side plough in when sliding sideways (0 on pavement), written by tireTraction.
const SIDE_DIG = { left: 0, right: 0 };
// The four-wheel blend tireTraction returns on mixed ground; read within the same substep only.
const BLEND = { speed: 1, grip: 1, acceleration: 1, drag: 0, braking: 1, dig: 0, mud: 0,
  wetGripLoss: 0, wetDriveLoss: 0, wetBrakeLoss: 0, snowGripLoss: 0, snowDriveLoss: 0, snowBrakeLoss: 0 };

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
  SIDE_DIG.left = Math.max(frontLeft.dig, rearLeft.dig);
  SIDE_DIG.right = Math.max(frontRight.dig, rearRight.dig);
  if (frontLeft === frontRight && frontLeft === rearLeft && frontLeft === rearRight) {
    AXLE_GRIP[0] = AXLE_GRIP[1] = 1;
    return frontLeft;
  }
  // Each axle's tyres keep their own share: front wheels on the verge push wide, rear wheels on it step out.
  const front = frontLeft.grip + frontRight.grip, rear = rearLeft.grip + rearRight.grip;
  AXLE_GRIP[0] = 2 * front / (front + rear);
  AXLE_GRIP[1] = 2 * rear / (front + rear);
  const blend = BLEND;
  blend.speed = (frontLeft.speed + frontRight.speed + rearLeft.speed + rearRight.speed) * 0.25;
  blend.grip = (frontLeft.grip + frontRight.grip + rearLeft.grip + rearRight.grip) * 0.25;
  blend.acceleration = (frontLeft.acceleration + frontRight.acceleration + rearLeft.acceleration + rearRight.acceleration) * 0.25;
  blend.drag = (frontLeft.drag + frontRight.drag + rearLeft.drag + rearRight.drag) * 0.25;
  blend.braking = (frontLeft.braking + frontRight.braking + rearLeft.braking + rearRight.braking) * 0.25;
  blend.dig = (frontLeft.dig + frontRight.dig + rearLeft.dig + rearRight.dig) * 0.25;
  blend.mud = (frontLeft.mud + frontRight.mud + rearLeft.mud + rearRight.mud) * 0.25;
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
function longitudinal(v, s, input, cartSurface, traction, wetness, snow, water, grade, h, assist = false, feel = null) {
  if (v.air > 0) { v.steer = 0; v.boosting = false; return v.speed * (1 - .02 * h); } // no grip, drive or brakes off the ground
  let sp = v.speed;
  const throttle = v.wrecked ? 0 : clamp(num(input.throttle), -1, 1);
  const deep = isDeepVehicleWater(water);
  if (v.wrecked) {
    v.launchPull = v.launchCharge = v.reverseHold = 0;
    v.boosting = false;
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
  const brake = s.brake * braking * brakeGrip * (v.brakes ? PERFORMANCE_PARTS.brakes.factor : 1) * (feel ? feel.brake : assist ? 1.22 : 1);
  // Real cars: the pedal takes a moment to build, and downforce adds bite at speed.
  let bite = brake;
  if (s.power) {
    const pressing = input.brake || (throttle < -.01 && sp > 0);
    v.pedal = pressing ? Math.min(1, (v.pedal || 0) + h / .035) : 0;
    if (pressing) bite = brake * (Math.max(brakeGrip, .9) / brakeGrip) * (.6 + .4 * v.pedal) * (.94 + .35 * (sp / s.topSpeed) ** 2); // rain barely lengthens the stop
  }
  const topBase = s.topSpeed * Math.min(1, speedShare * (speedShare < 1 ? s.offroad : 1)) * shallow;
  const boostCharge = v.boost ?? 1;
  const boosting = Boolean(assist && !s.tracked && input.boost && throttle > 0.25 && !input.brake && !input.handbrake && !water && boostCharge > (v.boosting ? 0.01 : 0.08));
  v.boosting = boosting;
  if (assist || v.boost !== undefined) v.boost = clamp(boostCharge + (boosting ? -0.34 : (assist ? 0.28 : 0.18)) * h, 0, 1);
  const top = topBase * (boosting ? (assist ? 1.32 : 1.28) : 1);
  const pull = -G * (grade / Math.sqrt(1 + grade * grade));
  const over = 2 + extraDrag + (water ? 10 : 0);
  // A held rear brake stages a launch only at rest. Keep the existing
  // handbrake slide at speed. Release with power to use the loaded driveline.
  if (input.handbrake && hypot(sp, v.lat) < 1) {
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
      const motor = s.accel * (feel ? feel.pull : 1) * (v.engineTune ? 1.18 : 1) * (boosting ? (assist ? 1.65 : 1.55) : 1) * accelShare * driveGrip;
      // The staged start fills a little of the tyre capacity unused by the
      // normal launch. It never increases the speed governor or road grip.
      const spare = Math.max(0, s.grip * brakeGrip - motor);
      const boost = Math.min(spare, motor * .41) * (v.launchPull || 0) * (1 - smoothstep(4, 11, sp));
      // Real cars (s.power): tyre-limited off the line, then power / speed, minus rolling and air drag.
      const a = (s.power
        ? (Math.min(motor, (s.power * (boosting ? (assist ? 1.65 : 1.55) : 1)) / (s.mass * Math.max(sp, 1))) - (sp > 1 ? 0.15 + 0.6 * s.cda * sp * sp / s.mass : 0)) * throttle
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
    if (sp === 0) v.reverseHold = assist ? .08 : .26;
  } else if (throttle < -0.01) {
    const cap = -s.reverseSpeed * -throttle * shallow;
    if (sp > cap) sp = Math.max(cap, sp + (s.reverseAccel * driveGrip * throttle * Math.min(1, (sp - cap) / s.taper) + pull) * h);
    else sp = Math.min(cap, sp + over * h);
  } else {
    // Coasting: rolling resistance, engine braking that fades at walking pace, air drag, and the slope.
    const drag = ROLLING + extraDrag + s.engineBrake * Math.min(1, Math.abs(sp) / 5) + AERO * sp * sp + (water ? 5 : 0);
    // At rest, an automatic's idle (or Park) holds it on a gentle grade; it only rolls back down a steep one.
    if (Math.abs(sp) < 0.1 && Math.abs(pull) < ROLLING + extraDrag + IDLE_HOLD) sp = 0;
    else {
      const next = sp + (pull - Math.sign(sp) * drag) * h;
      sp = Math.sign(next) !== Math.sign(sp) && sp !== 0 ? 0 : next;
    }
  }
  if (input.handbrake) {
    const drag = HANDBRAKE_DECEL * braking * brakeGrip * h;
    sp = Math.abs(sp) <= drag ? 0 : sp - Math.sign(sp) * drag;
  }
  return clamp(sp, -s.reverseSpeed, Math.min(RELAY_SPEED, s.topSpeed * (boosting ? 1.32 : 1.15)));
}

function addHit(hits, kind, id, speed, extra) {
  const key = `${kind}:${id}`;
  const old = hits.get(key);
  if (!old || speed > old.speed) hits.set(key, { kind, id, speed, ...extra });
}

// Calculate the contact patch only for the final swept pose, not for
// intermediate overlap checks or binary-search probes.
function respond(v, s, c, hits, world, ctx, turnRate, rearB = 0) {
  const level = ctx.level;
  // The impulse acts on the centre: convert the rear axle's slide to the centre's sideways speed and back.
  const swing = rearB * (v.yawRate || 0);
  v.lat += swing;
  let otherSpec;
  if (c.other) {
    const o = c.other;
    const length = lengthOf(o), width = widthOf(o);
    otherSpec = { length, width, mass: massOf(o), health: VEHICLES[o.kind]?.health };
    Object.assign(c, vehicleContact(boxOf(v), boxOf(o), c.nx, c.nz));
  } else if (c.kind === 'wall') {
    Object.assign(c, wallContact(boxOf(v), c, (x, z) => solidAt(world, x, z, level)));
  }
  // A breakable obstacle (a door, porch post, fence, pole, small tree) may give way: the caller decides from the
  // impact, the car shoves through it and carries on with the energy it spent. Anything else is rigid.
  let hit = null;
  if (ctx.onImpact && !c.other) {
    const closing = contactSpeed(v, s, c, turnRate);
    if (closing.speed > HIT_REPORT) {
      const event = impactEvent(v, s, c, closing, level);
      let part = null;
      try { part = ctx.onImpact(event); } catch { part = null; }
      if (part?.broke) {
        hit = breakThrough(v, s, c, part, turnRate);
        ctx.passed.push({ kind: c.kind, id: c.id, x: c.x, z: c.z, r: Number.isFinite(part.radius) ? part.radius : BREAK_RADIUS });
        if (hit) Object.assign(hit, { mass: Number.isFinite(part.mass) ? part.mass : null, energy: event.energy });
      }
    }
  }
  hit ??= resolveImpact(v, s, c, otherSpec, turnRate);
  v.lat -= swing;
  if (hit && hit.speed > HIT_REPORT) {
    const [along, across] = localPoint(v, hit.x, hit.z);
    addHit(hits, c.kind, c.id, hit.speed, { ...hit, along, across, vehicleId: v.id ?? null, vehicleMass: s.mass });
  }
  return hit?.broke === true;
}

/**
 * Another player's car ran into `v` in their game, where only their car gives way: the same crash solved for this one.
 * (nx, nz) points from their car `other` to this one; `speed` is how fast they closed along it (m/s).
 * @returns {object[]} hits like vehicleStep's
 */
export function struckBy(v, other, nx, nz, speed) {
  const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), h = other.heading ?? 0, ox = Math.sin(h), oz = -Math.cos(h);
  const vx = v.speed * fx - (v.lat || 0) * fz + nx * speed, vz = v.speed * fz + (v.lat || 0) * fx + nz * speed;
  const o = { ...other, speed: vx * ox + vz * oz, lat: vz * ox - vx * oz, yawRate: 0, crashYaw: 0, health: NaN };
  const hits = new Map();
  respond(v, vehicleSpec(v), { kind: 'vehicle', id: other.id, nx, nz, other: o, material: 'vehicle' }, hits, null, { level: v.y }, 0);
  return [...hits.values()];
}

/** Where a world point lies on a vehicle: metres forward of and to the right of its centre. */
function localPoint(v, x, z) {
  const dx = x - v.x, dz = z - v.z;
  const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
  return [dx * fx + dz * fz, dz * fx - dx * fz];
}

function impactEvent(v, s, c, closing, level) {
  const [along, across] = localPoint(v, c.x, c.z);
  return {
    kind: c.kind, id: c.id ?? null, vehicleId: v.id ?? null, vehicleKind: v.kind, mass: s.mass,
    x: c.x, z: c.z, y: Number.isFinite(level) ? level : v.y, nx: c.nx, nz: c.nz,
    speed: closing.speed, scrape: Math.abs(closing.slide), energy: 0.5 * closing.mass * closing.speed * closing.speed,
    material: c.material, along, across,
  };
}

// A wall is open where the caller says it was breached (`near.openings`, kept by the destruction side between
// frames) and, for the rest of this step, round a part that just broke. Only the breach opens, never the building.
function breached(world, ctx, building, x, z) {
  // A neighbouring panel's opening can extend past the end of a fixed guardrail.
  if (building?.fixedBeam) return false;
  for (const o of ctx.openings) {
    if (o && !differentLevels(ctx.level, o.y) && (x - o.x) ** 2 + (z - o.z) ** 2 <= o.r * o.r) return true;
  }
  if (!ctx.passed.length) return false;
  const id = building ? buildingId(world, building) : null;
  for (const o of ctx.passed) {
    if (o.kind === 'wall' && o.id === id && (x - o.x) ** 2 + (z - o.z) ** 2 <= o.r * o.r) return true;
  }
  return false;
}

function felled(ctx, n, x, z) {
  for (const o of ctx.passed) if (o.kind === 'tree' && o.id === n) return true;
  for (const o of ctx.openings) {
    if (o && !differentLevels(ctx.level, o.y) && (x - o.x) ** 2 + (z - o.z) ** 2 <= o.r * o.r) return true;
  }
  return false;
}

function passedFixture(passed, id) {
  for (const o of passed) if (o.kind === 'fixture' && o.id === id) return true;
  return false;
}

/** Move as far along (dx, dz, dh) as the world allows; returns the fraction moved and what stopped it. */
function sweep(v, s, world, ctx, dx, dz, dh) {
  if (dx === 0 && dz === 0 && dh === 0) return { frac: 1, contact: null };
  const x0 = v.x;
  const z0 = v.z;
  const h0 = v.heading;
  const reach = hypot(dx, dz) + Math.abs(dh) * hypot(s.length / 2, s.width / 2);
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
  const { others, reaches } = ctx, reach = hypot(s.length, s.width) / 2 + .01;
  for (let i = 0; i < others.length; i++) {
    const o = others[i], far = reach + reaches[i];
    if ((o.x - v.x) * (o.x - v.x) + (o.z - v.z) * (o.z - v.z) > far * far || differentLevels(ctx.level, o.y)) continue;
    if (!sat(boxOf(v, FOOTPRINT), boxOf(o, OTHER))) continue;
    const { nx, nz } = OVERLAP, push = OVERLAP.depth + 0.01;
    const m = s.mass;
    const mo = o.protected ? Infinity : massOf(o);
    const mine = mo === Infinity ? 1 : mo / (m + mo);
    const ol = lengthOf(o), ow = widthOf(o);
    const clearMe = (k) => !contactAt(world, v.x + nx * push * k, v.z + nz * push * k, v.heading, s.length, s.width, ctx, false);
    const clearOther = (k) => !contactAt(world, o.x - nx * push * k, o.z - nz * push * k, o.heading ?? 0, ol, ow, ctx, false);
    let a = mine;
    let bShare = 1 - mine;
    if (bShare > 0 && !clearOther(bShare)) { a = 1; bShare = 0; }
    if (!clearMe(a)) {
      if (!o.protected && clearOther(1)) { a = 0; bShare = 1; } else { ctx.ignore.add(o); continue; }
    }
    v.x += nx * push * a;
    v.z += nz * push * a;
    if (bShare > 0) {
      o.x -= nx * push * bShare;
      o.z -= nz * push * bShare;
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
  const flat = s.cart ? null : flats(v, h);
  if (flat && v.rimScrape && (v.air > 0 || traction.dig > 0.3)) v.rimScrape = 0; // sparks take a hard road under the rim
  // Off its wheels (flying, or on a side or the roof): no drive, steering or tyre forces (vehicle-tumble.js).
  const tumble = tumbles(s), bike = !!s.bike;
  const loose = tumble ? looseBody(v, s) : bike && (v.air > 0 || !!v.fallen);
  const flying = loose && v.air > 0;

  // The player's own car has a character of its own (drive-character.js); everyone else drives the plain model.
  const dynamic = !s.cart && !s.tracked;
  const feel = ctx.assist ? vehicleFeel(v) : null;
  const worn = feel ? wear(v, s) : null; // what a crash left of the steering and the engine
  const previousSpeed = v.speed;
  v.speed = loose ? looseSlide(v, flying ? 0 : traction.dig > 0.3 ? TUMBLE.softFriction : TUMBLE.bodyFriction, h)
    : longitudinal(v, s, input, cartSurface, traction, wetness, snow, water, grade, h, ctx.assist, feel);
  if (worn && worn.power < 1 && Math.abs(v.speed) > Math.abs(previousSpeed) && input.throttle) v.speed = previousSpeed + (v.speed - previousSpeed) * worn.power;
  if (tumble || bike) driveFeel(v, s, input, traction, wetness, loose, h);
  if (flat && flat.drag && !loose) {
    // Flat tyres and bare rims drag.
    const dv = flat.drag * h;
    v.speed = Math.abs(v.speed) <= dv ? 0 : v.speed - Math.sign(v.speed) * dv;
  }
  const ch = dynamic ? chassisOf(s, v.kind) : null;
  const rearB = dynamic ? ch.b : 0;
  const yawRate = dynamic && Number.isFinite(v.yawRate) ? v.yawRate : 0;

  // Steering eases toward the input, scaled to what suits this speed; a wreck's wheels stay where they were.
  let steerCommand = v.steer;
  const steerIn = v.wrecked ? 0 : clamp(num(input.steer) * (worn ? worn.lock : 1) + (flat ? flat.pull : 0) + (worn ? worn.pull * smoothstep(1, 9, Math.abs(v.speed)) : 0), -1, 1); // a flat or a bent front end pulls toward its side
  if (!v.wrecked) {
    // Rate-limit the fraction of available lock at speed. A constant rad/s
    // limit otherwise reaches full lateral force in one tick on the highway.
    // With the rear wheels locked the driver may flick the wheel further: the rear can no longer hold the car straight.
    const flick = dynamic ? 1 + HANDBRAKE_STEER * (v.rearLock || 0) : 1;
    const authority = (1 - .46 * (1 - gripRetention)) * (feel ? feel.lock : ctx.assist ? 1.28 : 1);
    const limit = s.tracked ? s.maxSteer : Math.min(s.maxSteer, flick * steerLimit(s, Math.abs(v.speed), authority, ch));
    // The wheel is turned at the old pace: the understeer allowance takes a little longer to wind on.
    let target = steerIn * limit, reach = s.tracked ? limit : Math.min(limit, flick * steerLimit(s, Math.abs(v.speed), authority));
    if (bike) {
      // It turns by leaning; the front wheel follows (bike-dynamics.js).
      target = ridden(v, input) && !v.fallen && !v.spill ? leanSteer(v, s, steerIn, limit, s.grip * TYRE_MU * traction.grip * gripRetention * (ctx.assist ? 1.15 : 1), h) : 0;
      reach = s.maxSteer;
    }
    steerCommand = target;
    if (dynamic && v.speed > 0) {
      // Caster turns the front wheels toward the direction of travel in a slide, and steering against the slide
      // lines them up with it. Opposite lock is never limited by the speed-sensitive steering. Ordinary cornering
      // slip at the rear stays with the driver.
      const angle = Math.atan2(v.lat, v.speed);
      const drift = Math.sign(angle) * Math.max(0, Math.abs(angle) - ch.peakR);
      const align = smoothstep(3, 8, v.speed) * (v.lat * steerIn > 0 ? SELF_ALIGN + (COUNTER_LOCK - SELF_ALIGN) * Math.abs(steerIn) : SELF_ALIGN);
      target = clamp(target + align * drift, -s.maxSteer, s.maxSteer);
      reach = Math.max(reach, Math.abs(align * drift));
    }
    let rate = (steerIn === 0 ? s.steerReturn : s.steerRate) * (feel ? feel.steer : ctx.assist ? 1.8 : 1);
    if (!s.cart) {
      const correcting = v.lat * steerIn > .2 || (v.crashYaw || 0) * steerIn < 0;
      const ramp = ctx.assist
        ? (input.handbrake || correcting ? .045 : steerIn === 0 ? .065 : .095)
        : (input.handbrake || correcting ? .064 : steerIn === 0 ? .091 : .154);
      const high = smoothstep(11, 27, Math.abs(v.speed));
      const rise = ramp * clamp(2.2 / s.steerRate, .78, 1.28) * (s.power ? .5 : 1);
      rate = Math.min(rate, reach / Math.max(.01, high * rise));
    }
    if (bike) rate = 9;
    v.steer += clamp(target - v.steer, -rate * h, rate * h);
  }

  // The rear brake helps rotate the car into a corner. When it is already broadside, the
  // tyres cannot add much more rotation in that direction. Opposite steering stays available.
  const rearSlide = handbrakeSlide(v, s, input.handbrake, h, ctx.assist);
  const service = !!input.brake || (num(input.throttle) * previousSpeed < -.05);
  let slide = null;
  if (feel && !loose && !v.wrecked) {
    DRIVER.steer = steerIn; DRIVER.throttle = num(input.throttle); DRIVER.braking = service;
    DRIVER.handbrake = !!input.handbrake; DRIVER.grip = traction.grip * gripRetention;
    // Too quick for the corner with the wheel held hard over: the engine eases and the front tyres plough the speed off
    // (the whole of its motion, not the heading's share, so the body's angle stays).
    const help = cornerHelp(v, s, feel, DRIVER, h);
    if (help) {
      if (help.ease && v.speed > previousSpeed) v.speed -= (v.speed - previousSpeed) * help.ease;
      if (help.scrub) { const left = Math.max(0, v.speed - help.scrub * h); v.lat *= left / v.speed; v.speed = left; }
      if (DRIVER.throttle > 0) DRIVER.throttle *= 1 - help.ease; // an eased engine holds no slide
    }
    slide = playerHold(v, feel, DRIVER, h);
  } else if (v.drift) v.drift = 0;
  const deepeningSlide = !s.cart && v.lat * v.steer < 0 ? Math.abs(v.lat) / Math.max(3, Math.abs(v.speed)) : 0;
  const turnAuthority = 1 - 0.58 * smoothstep(0.30, 0.76, deepeningSlide);
  // Differential steering can turn on the spot. Heading input retains
  // its sign in reverse. Both belts stop with the parking brake. Above
  // walking speed the safe turning rate tapers with available traction.
  let steeringYaw;
  const wheelYaw = v.speed * Math.tan(v.steer) / s.wheelbase; // the turn the steered wheels describe without slip
  if (s.tracked) {
    const speed = Math.abs(v.speed);
    const turn = input.handbrake || input.brake || v.wrecked ? 0 : v.steer / s.maxSteer;
    const authority = Math.sqrt(traction.grip * gripRetention);
    const demand = turn * authority * s.steerLat / hypot(speed, 4.9);
    const change = (demand - (v.trackYaw || 0)) * (1 - Math.exp(-h * (turn ? 11 : 21)));
    v.trackYaw = (v.trackYaw || 0) + change;
    if (Math.abs(v.trackYaw) < .001 || v.wrecked || input.brake || input.handbrake) v.trackYaw = 0;
    steeringYaw = v.trackYaw;
    v.speed *= Math.exp(-Math.abs(steeringYaw) * h * .16);
  } else {
    steeringYaw = wheelYaw * (1 + (ctx.assist ? 0.85 : HANDBRAKE_YAW_GAIN) * rearSlide) * turnAuthority;
  }
  // Tyre load from the ground's vertical curvature: light over fast crests, planted in dips.
  const load = s.tracked ? 1 : tyreLoad(v);
  let surfaceMu = (s.cart ? 1 : traction.grip) * gripRetention * load * (feel ? feel.grip : ctx.assist && !s.cart ? 1.15 : 1);
  if (snow > 0 && !s.cart && !v.wrecked) {
    // On packed snow the driven or braking wheels have less grip left for
    // cornering. Taper the effect at walking pace to keep parking predictable.
    const demand = Math.abs(previousSpeed - v.speed) / (h * s.brake);
    surfaceMu *= 1 - .29 * snow * smoothstep(4, 11, Math.abs(v.speed)) * smoothstep(.1, .56, demand);
  }
  const grip = s.grip * surfaceMu * (1 - HANDBRAKE_GRIP_LOSS * rearSlide) * (flat ? flat.grip : 1);
  // A hit turns the chassis under its momentum. Tyres on wet or loose ground
  // take longer to catch it. Steering against the spin helps restore control.
  const crashYaw = v.crashYaw || 0;
  if (v.crashYaw) {
    const steered = dynamic ? wheelYaw : steeringYaw;
    const catchTurn = steered * v.crashYaw < 0 ? Math.min(1, Math.abs(steered) * 2) : 0;
    const damping = loose ? (flying ? TUMBLE.airYawDamp : 2.5)
      : .83 + .24 * grip + catchTurn + Math.max(0, 1 - Math.abs(v.speed) / 5);
    v.crashYaw *= Math.exp(-damping * h);
    if (Math.abs(v.crashYaw) < .005) v.crashYaw = 0;
  }
  // Kinematic solution: the body turns under the moving car; the tyres pull the velocity round after it as far as
  // their grip allows. Exact for the cart and the tracked carrier, and for road cars at parking speeds.
  const held = slide ? slide.strength : 0; // a slide being held keeps the tyre model down to a slower pace
  const k = dynamic && !loose ? smoothstep(KINEMATIC_BELOW, DYNAMIC_ABOVE - 2.6 * held, Math.abs(v.speed)) : 0;
  const yaw = loose ? (v.yawRate || 0) + crashYaw : steeringYaw + crashYaw;
  let speedK = v.speed, latK = v.lat;
  if (k < 1 && !loose) {
    const before = hypot(v.speed, v.lat);
    const gripped = Math.abs(v.lat) < 0.05;
    const cd = Math.cos(yaw * h);
    const sd = Math.sin(yaw * h);
    const f1 = v.speed * cd + v.lat * sd;
    const l1 = v.lat * cd - v.speed * sd;
    const hold = grip * h;
    if (Math.abs(l1) <= hold) {
      latK = 0;
      // A turn within grip loses no speed (the tyre force is across the direction of travel).
      speedK = gripped ? Math.sign(f1 || v.speed) * before : f1;
    } else {
      latK = l1 - Math.sign(l1) * hold;
      speedK = f1;
      if (Math.abs(latK) > 0.3) speedK -= Math.sign(speedK) * Math.min(Math.abs(speedK), SCRUB * h);
    }
  }
  let dh = yaw * h;
  if (feel && flying) {
    // In the air the body turns under the driver's hands while the car flies on the way it was going.
    if (!v.wrecked) airControl(v, steerIn, service ? -1 : clamp(num(input.throttle), 0, 1), h);
    const cs = Math.cos(dh), sn = Math.sin(dh), forward = v.speed * cs + v.lat * sn;
    v.lat = v.lat * cs - v.speed * sn;
    v.speed = forward;
  }
  if (k > 0) {
    // Tyre solution: axle slip angles, weight transfer and yaw inertia (drive-tyres.js).
    const axRaw = (v.speed - previousSpeed) / h + G * (grade / Math.sqrt(1 + grade * grade));
    // Rolling drag and the handbrake's locked rear are not drive or service-brake forces on the tyres.
    const tyreAx = service || axRaw >= 0 ? axRaw : input.handbrake ? 0 : Math.max(axRaw, -1.2 * s.engineBrake);
    v.axleLoad = (Number.isFinite(v.axleLoad) ? v.axleLoad : 0) * Math.exp(-h / LOAD_LAG)
      + tyreAx * (1 - Math.exp(-h / LOAD_LAG));
    const st = TYRE_STATE, c = TYRE_INPUT;
    st.u = v.speed; st.vy = v.lat + ch.b * yawRate; st.r = yawRate; st.crash = crashYaw;
    c.delta = v.steer; c.mu = s.grip * TYRE_MU * surfaceMu; c.muFront = AXLE_GRIP[0] * (flat ? flat.front : 1); c.muRear = AXLE_GRIP[1] * (flat ? flat.rear : 1);
    c.lock = rearSlide * HANDBRAKE_LOCK; c.ax = v.axleLoad; c.force = s.mass * tyreAx; c.braking = service;
    // Loose ground grips at larger slip angles. Stability control allows a handbrake turn more rotation.
    c.peak = 1 + 0.5 * (1 - Math.min(1, traction.grip));
    // Stability control compares the yaw with the turn the driver asks for (the commanded wheel angle on a car with
    // this understeer) and trims rotation beyond it, so a slide straightens when the driver steers out of it.
    const reach = Math.max(4, Math.abs(v.speed));
    const allow = s.grip * HANDBRAKE_YAW_ALLOW * rearSlide / reach;
    c.yawLimit = c.mu * G * YAW_MARGIN / reach + allow;
    c.yawRef = v.speed * Math.tan(steerCommand) / (s.wheelbase + ch.understeer / c.mu * v.speed * v.speed);
    c.yawSlack = c.mu * G * ch.esc / reach + allow;
    c.slideGuard = rearSlide > 0.05 ? 0 : SLIDE_GUARD + ch.esc;
    c.assist = surfaceMu;
    c.tc = 0; c.carry = 0; c.hold = held; c.scrub = 1;
    if (slide) {
      // With the wheel straight nothing breaks away; steering while on the throttle turns that off by degrees.
      const calm = Math.min(ch.tc, .92);
      c.tc = calm + Math.max(0, Math.max(ch.tc, feel.loose) - calm) * slide.spin;
      c.aim = slide.aim; c.holdRate = slide.rate; c.carry = feel.carry * held; c.scrub = slide.scrub;
      c.muRear *= slide.rear;
      st.r += slide.kick * h;
      const less = 1 - SLIDE_LOSS * held; // tyres that slide hold less than tyres that roll
      c.mu *= less;
      const more = slide.slack + .5 * Math.max(0, feel.loose - 1) * slide.spin;
      c.yawSlack += c.mu * G * more / reach; c.yawLimit += c.mu * G * more / reach;
      if (c.slideGuard) c.slideGuard += .5 * more;
    }
    tyreStep(st, ch, c, h);
    const latD = st.vy - ch.b * st.r;
    v.speed = k * st.u + (1 - k) * speedK;
    v.lat = k * latD + (1 - k) * latK;
    v.yawRate = k * st.r + (1 - k) * steeringYaw;
    dh = k * st.turn + (1 - k) * dh;
    if (Math.abs(v.lat) < 1e-6) v.lat = 0;
    if (Math.abs(v.yawRate) < 1e-7) v.yawRate = 0;
  } else if (!loose) {
    v.speed = speedK;
    v.lat = latK;
    if (dynamic) { v.yawRate = steeringYaw; v.axleLoad = 0; }
  }

  // Roll: the sideways load at the centre of mass tips the body about its edge (vehicle-tumble.js).
  let rollSlide = 0;
  if (tumble) {
    let side = 0;
    if (loose && !flying) {
      // Sliding on a side or the roof: the ground's drag on the panels keeps it rolling toward the slide,
      // and steering with arcade assist rocks an overturned car back onto its wheels.
      const mu = traction.dig > 0.3 ? TUMBLE.softFriction : TUMBLE.bodyFriction;
      side = Math.sign(v.lat) * mu * G * Math.min(1, Math.abs(v.lat) / 2);
      if (ctx.assist && !v.wrecked && Math.abs(input.steer) > 0.05) {
        const angle = Math.atan2(Math.sin(v.tip || 0), Math.cos(v.tip || 0));
        const dir = Math.abs(angle) > 2.9 ? Math.sign(input.steer) : -Math.sign(angle);
        if (Math.abs(angle) > 0.65 && (v.tipRate || 0) * dir < 5.5) side += dir * 24;
      }
    } else if (!loose) {
      // The reaction to the tyres' sideways force, then a slide tripping at the road edge or ploughing into soft ground.
      side = -(k * TYRE_STATE.ay + (1 - k) * v.speed * yaw);
      if (ctx.assist && !v.wrecked && v.tip && Math.abs(input.steer) > 0.05) {
        const angle = Math.atan2(Math.sin(v.tip), Math.cos(v.tip));
        if (Math.abs(angle) > 0.25 && (v.tipRate || 0) * -Math.sign(angle) < 2.5) side += -Math.sign(angle) * 8;
      }
      if (Math.abs(v.lat) > TUMBLE.tripSpeed && !v.wrecked !== null) {
        const lead = v.lat > 0 ? SIDE_DIG.right : SIDE_DIG.left, trail = v.lat > 0 ? SIDE_DIG.left : SIDE_DIG.right;
        v.lat = edgeTrip(v, s, v.lat, lead, trail);
        if (lead > 0 && Math.abs(v.lat) > TUMBLE.furrowSpeed) {
          const plough = lead * TUMBLE.furrow * G * Math.min(1, (Math.abs(v.lat) - TUMBLE.furrowSpeed) / 6) * (1 + 0.4 * wetness);
          side += Math.sign(v.lat) * plough;
          v.lat -= Math.sign(v.lat) * plough * h;
        }
      }
    }
    const lost = rollStep(v, s, side, h, ROLL_OUT);
    rollSlide = ROLL_OUT.slide;
    if (ROLL_OUT.face >= 0) faceLanded(v, s, ROLL_OUT.face, lost, hits);
    if (!loose && ctx.assist && !v.wrecked && v.tip && Math.abs(input.steer) > 0.05) {
      const angle = Math.atan2(Math.sin(v.tip), Math.cos(v.tip));
      if (Math.abs(angle) < 0.25) {
        v.tip = undefined;
        v.tipRate = undefined;
      }
    }
  }

  // Midpoint integration, then sweep the footprint along the move and slide along whatever it meets. The centre
  // moves sideways by the rear axle's slide plus its swing about the rear axle.
  const mid = v.heading + dh / 2;
  const mfx = Math.sin(mid);
  const mfz = -Math.cos(mid);
  let side = v.lat + rearB * (v.yawRate || 0) + rollSlide;
  let dx = (v.speed * mfx - side * mfz) * h;
  let dz = (v.speed * mfz + side * mfx) * h;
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
    const broke = respond(v, s, contact, hits, world, ctx, pass === 0 ? (dynamic ? v.yawRate : steeringYaw) : 0, rearB);
    // Keep a hair's gap so the next move does not start in exact contact (corners graze past instead of catching).
    const sx = v.x + contact.nx * SKIN;
    const sz = v.z + contact.nz * SKIN;
    if (!broke && !ctx.ghost && !contactAt(world, sx, sz, v.heading, s.length, s.width, ctx, true)) { v.x = sx; v.z = sz; }
    // The residual move must use the slowed or rebounding velocity. Keep
    // the heading at contact until the next swept angular substep.
    remaining *= 1 - frac;
    rot = 0;
    const cx = Math.sin(v.heading), cz = -Math.cos(v.heading);
    side = v.lat + rearB * (v.yawRate || 0) + rollSlide;
    dx = (v.speed * cx - side * cz) * remaining;
    dz = (v.speed * cz + side * cx) * remaining;
    const dn = dx * contact.nx + dz * contact.nz;
    if (dn < 0 && !broke) { dx -= dn * contact.nx; dz -= dn * contact.nz; }
    if (hypot(dx, dz) < 1e-6) break;
  }

  // Pedestrians and players: never solid; protected ones are not even seen.
  // A body is reported once when the footprint first reaches it, not again while it stays in contact.
  if (ctx.bodies.length) {
    const sideways = v.lat + rearB * (v.yawRate || 0);
    const sp = hypot(v.speed, sideways);
    const b = box(v.x, v.z, v.heading, s.length, s.width);
    const vfx = Math.sin(v.heading);
    const vfz = -Math.cos(v.heading);
    const wx = v.speed * vfx - sideways * vfz;
    const wz = v.speed * vfz + sideways * vfx;
    for (const body of ctx.bodies) {
      if (!body || body.protected || differentLevels(ctx.level, body.y)
          || !Number.isFinite(body.x) || !Number.isFinite(body.z)) continue;
      if (closestOnBox(b, body.x, body.z).d >= (Number.isFinite(body.r) ? body.r : 0.35)) continue;
      const fresh = !ctx.touchedBefore.has(body.id) && !ctx.touching.has(body.id);
      ctx.touching.add(body.id);
      if (fresh && sp > BODY_HIT) addHit(hits, 'body', body.id, sp, { dir: [wx / sp, wz / sp] });
    }
  }
  // Wheels on the ground, hanging off a crest or flying (vehicle-tumble.js).
  if (tumble || bike) {
    const cfx = Math.sin(v.heading), cfz = -Math.cos(v.heading), ht = halfTrack(s);
    const front = world.heightAt(v.x + cfx * half, v.z + cfz * half, ctx.level);
    const rear = world.heightAt(v.x - cfx * half, v.z - cfz * half, ctx.level);
    const right = world.heightAt(v.x - cfz * ht, v.z + cfx * ht, ctx.level);
    const left = world.heightAt(v.x + cfz * ht, v.z - cfx * ht, ctx.level);
    const ground = world.heightAt(v.x, v.z, ctx.level);
    const landed = flightStep(v, s, ground, bike ? wheelPath(v, s, front, rear, h) : Math.atan2(front - rear, s.wheelbase), ht ? Math.atan2(left - right, 2 * ht) : 0, v.speed, h);
    if (landed > 0) { v.airEnd = v.airPitch; touchdown(v, s, landed, hits, feel ? cleanLanding(v) : null); }
    if (bike) {
      RIDE.mu = s.grip * TYRE_MU * surfaceMu;
      RIDE.ay = k * TYRE_STATE.ay + (1 - k) * v.speed * yaw;
      RIDE.accel = (v.speed - previousSpeed) / h;
      RIDE.firm = 1 - traction.dig;
      RIDE.landed = landed;
      const fell = balance(v, s, input, RIDE, h);
      if (fell > 0) dropped(v, s, fell, hits);
    }
    if (loose && !flying && hypot(v.speed, v.lat) > 4 && traction.dig <= 0.3) {
      // Panels and roof grinding along the road: sparks and the scrape.
      addHit(hits, 'ground', 'scrape', 0.6, { absorbed: 0.6, scrape: hypot(v.speed, v.lat), x: v.x, z: v.z, nx: 0, nz: 0,
        material: 'metal', along: 0, across: 0, vehicleId: v.id ?? null, vehicleMass: s.mass });
    }
  }
  if (v.health <= 0) { v.health = 0; v.wrecked = true; }
}

const ROLL_OUT = { slide: 0, face: -1, rate: 0 };
const RIDE = { mu: 1, ay: 0, accel: 0, firm: 1, landed: 0 };

/** Off its wheels: the panels drag on the ground (mu, 0 in the air), and only the air slows a flying car. */
function looseSlide(v, mu, h) {
  let sp = v.speed, lat = v.lat || 0;
  sp -= AERO * sp * Math.abs(sp) * h;
  if (mu > 0) {
    const vel = hypot(sp, lat);
    if (vel > 1e-9) {
      const k = Math.max(0, vel - mu * G * h) / vel;
      sp *= k;
      lat *= k;
    }
    v.yawRate = (v.yawRate || 0) * Math.exp(-3 * h);
  } else v.yawRate = (v.yawRate || 0) * Math.exp(-TUMBLE.airYawDamp * h);
  v.lat = lat;
  if (v.abs) v.abs = 0;
  if (v.wheelspin) v.wheelspin = 0;
  return sp;
}

/**
 * What the driver feels and hears from the tyres, not the physics: `wheelspin` (0..1, a burnout on the handbrake, a
 * launch, or flooring it on loose or soaked ground) and `abs` (0..1, the anti-lock valves chattering under a hard
 * stop) with its `absPhase` (0..1, about 15 pulses a second).
 */
function driveFeel(v, s, input, traction, wetness, loose, h) {
  if (loose || v.wrecked) {
    if (v.wheelspin) v.wheelspin = 0;
    if (v.abs) v.abs = 0;
    return;
  }
  const pedal = clamp(num(input.throttle), -1, 1);
  const drive = traction.acceleration * (wetness > 0 ? 1 - wetness * traction.wetDriveLoss / traction.acceleration : 1);
  const loosened = Math.max(0, pedal) * clamp(1 - drive, 0, 1) * (1 - smoothstep(4, 14, Math.abs(v.speed)));
  const spin = Math.max(v.launchCharge || 0, 0.85 * (v.launchPull || 0), 1.6 * loosened);
  v.wheelspin = spin > 0.02 ? Math.min(1, spin) : 0;
  const demand = input.brake ? 1 : pedal * v.speed < 0 ? Math.abs(pedal) : 0;
  const abs = Math.abs(v.speed) > 2.5 && !input.handbrake ? smoothstep(0.8, 1, demand) : 0;
  if (abs > 0) {
    v.abs = abs;
    v.absPhase = ((v.absPhase || 0) + h * ABS_RATE) % 1;
  } else if (v.abs) v.abs = 0;
}

/**
 * Wheels back on the ground after flying: the springs take it, a hard one dents the car and scrubs speed. `clean` (the
 * player's car): it came down level and straight, which costs less of both, or it did not.
 */
function touchdown(v, s, landed, hits, clean = null) {
  const m = v.impactMotion ??= { pitch: 0, roll: 0, pitchRate: 0, rollRate: 0 };
  // Whatever pitch it still had in the air is taken up by the springs.
  m.pitch = clamp(m.pitch + clamp(v.airPitch || 0, -0.16, 0.16), -0.2, 0.2);
  m.pitchRate -= clamp(0.035 * landed, 0, 0.9);
  v.airPitch = undefined;
  v.airPitchRate = undefined;
  if (clean !== null) v.cleanly = clean;
  const share = clean ? .5 : 1;
  const scrub = Math.min(Math.abs(v.speed), TUMBLE.landScrub * landed * share);
  v.speed -= Math.sign(v.speed) * scrub;
  const hard = s.landing ? s.landing * 0.75 : TUMBLE.landHard; // long springs take more
  if (landed > hard && Number.isFinite(v.health)) {
    const loss = TUMBLE.landDamage * share * (landed * landed - hard ** 2) * (s.health ?? 100) / 100;
    v.health = Math.max(0, v.health - loss);
    if (!v.health) v.wrecked = true;
  }
  if (landed > 2.5) {
    addHit(hits, 'ground', 'landing', landed, { absorbed: landed, scrape: scrub, x: v.x, z: v.z, nx: 0, nz: 0,
      material: 'metal', along: 0, across: 0, vehicleId: v.id ?? null, vehicleMass: s.mass });
  }
}

/** A bike came down on its side at `speed` m/s: bars, pegs and pipes take it. */
function dropped(v, s, speed, hits) {
  const across = Math.sign(v.lean) || 1, rx = Math.cos(v.heading), rz = Math.sin(v.heading);
  if (Number.isFinite(v.health)) {
    v.health = Math.max(0, v.health - 0.5 * speed * speed * (s.health ?? 100) / 100);
    if (!v.health) v.wrecked = true;
    const zones = v.damageZone ??= { front: 0, rear: 0, left: 0, right: 0 }, side = across > 0 ? 'right' : 'left';
    zones[side] = Math.min(1, zones[side] + 0.05 * speed);
  }
  addHit(hits, 'ground', 'roll', speed, { absorbed: speed, scrape: hypot(v.speed, v.lat), x: v.x + rx * across * s.height / 2, z: v.z + rz * across * s.height / 2,
    nx: -rx * across, nz: -rz * across, material: 'metal', along: 0, across: across * s.width / 2, vehicleId: v.id ?? null, vehicleMass: s.mass });
}

/** A face of the rolling body came down: panels crumple and it is reported as a hit on the ground. */
function faceLanded(v, s, face, lost, hits) {
  const speed = Math.sqrt(2 * Math.max(0, lost));
  const m = v.impactMotion ??= { pitch: 0, roll: 0, pitchRate: 0, rollRate: 0 };
  if (face === 3 || face === 4) {
    // Back on its wheels: the springs bounce the drop.
    m.rollRate = clamp(m.rollRate - Math.sign(ROLL_OUT.rate) * Math.min(2.5, speed * 0.8), -2.5, 2.5);
  }
  if (Number.isFinite(v.health) && lost > 0.4) {
    const loss = TUMBLE.faceDamage * lost * (s.health ?? 100) / 100 * (face >= 3 ? 0.3 : 1);
    v.health = Math.max(0, v.health - loss);
    if (!v.health) v.wrecked = true;
    if (face < 3) {
      const zones = v.damageZone ??= { front: 0, rear: 0, left: 0, right: 0 };
      const dent = Math.min(1, 0.05 * lost);
      if (face !== 2) zones.right = Math.min(1, zones.right + dent * (face === 1 ? 0.6 : 1));
      if (face !== 0) zones.left = Math.min(1, zones.left + dent * (face === 1 ? 0.6 : 1));
      if (speed > 2.4) rollGlass(v, s, face);
    }
  }
  if (speed > 1.5) {
    const rx = Math.cos(v.heading), rz = Math.sin(v.heading), dir = Math.sign(ROLL_OUT.rate) || 1;
    addHit(hits, 'ground', 'roll', speed, { absorbed: speed, scrape: hypot(v.speed, v.lat), x: v.x, z: v.z,
      nx: -rx * dir, nz: -rz * dir, material: 'metal', along: 0, across: 0, vehicleId: v.id ?? null, vehicleMass: s.mass });
  }
}

/** Put a vehicle on the ground: y from the height under its centre, pitch and roll from under its wheels. */
function settle(v, s, world, level, dt = 0) {
  const fx = Math.sin(v.heading);
  const fz = -Math.cos(v.heading);
  const hw = s.wheelbase / 2;
  const ht = halfTrack(s);
  const front = world.heightAt(v.x + fx * hw, v.z + fz * hw, level);
  const rear = world.heightAt(v.x - fx * hw, v.z - fz * hw, level);
  if (s.bike) { settleBike(v, s, front, rear, world.heightAt(v.x, v.z, level), dt); return; }
  const right = world.heightAt(v.x - fz * ht, v.z + fx * ht, level);
  const left = world.heightAt(v.x + fz * ht, v.z - fx * ht, level);
  const ground = world.heightAt(v.x, v.z, level);
  const air = v.air > 0 ? v.air : 0;
  v.y = ground + air + (v.tip ? tipLift(s, v.tip) : 0);
  let groundPitch = Math.atan2(front - rear, s.wheelbase);
  let groundRoll = Math.atan2(left - right, 2 * ht);
  if (air > 0) {
    v.pitch = groundPitch + (v.airPitch || 0) + (v.impactMotion?.pitch ?? 0);
    v.roll = groundRoll + (v.tip || 0) + (v.impactMotion?.roll ?? 0);
    return;
  }
  const d = v.deflation;
  if (Array.isArray(d) && d.length === 4) {
    // A flat tyre lets its corner down onto the rim.
    const k = PUNCTURE.drop;
    groundPitch -= Math.atan2(k * (d[0] + d[1] - d[2] - d[3]) / 2, s.wheelbase);
    groundRoll -= Math.atan2(k * (d[0] + d[2] - d[1] - d[3]) / 2, 2 * ht);
    v.rideDrop = k * (d[0] + d[1] + d[2] + d[3]) / 4;
  }
  // The sprung body lags sharp ground changes; settleImpact springs it back.
  absorbTerrain(v, s, groundPitch, groundRoll, v.y, dt);
  v.pitch = groundPitch + (v.impactMotion?.pitch ?? 0);
  v.roll = groundRoll + (v.tip || 0) + (v.impactMotion?.roll ?? 0);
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
 * @param {{others?: object[], bodies?: Array<{id:*, x:number, z:number, r:number, protected?:boolean}>, wetness?:number,
 *   snow?:number, fixtures?: Array<{id:*, x1:number, z1:number, x2?:number, z2?:number, r:number, y?:number,
 *   material?:string}>, openings?: Array<{x:number, z:number, r:number, y?:number}>,
 *   onImpact?: (event: object) => ({broke?:boolean, mass?:number, energy?:number, radius?:number}|null|void)}} [near]
 *   `others`: vehicles (newVehicle objects, or anything with x, z, heading and kind or length/width, such as traffic
 *   cars). They are pushed apart from this one by mass and their `speed`/`lat` take a share of a crash when they have
 *   them; one marked `protected` is solid but never moved or damaged. `bodies`: pedestrians and players as discs.
 *   `wetness`: surface moisture from 0 (dry) to 1 (saturated), clamped for finite numbers.
 *   `snow`: local surface cover from 0 (none) to 1 (packed snow).
 *   `fixtures`: solid street furniture near the car as capsules (posts, hydrants and poles with one point; fences and
 *   rails from x1,z1 to x2,z2) of radius r; material defaults to 'metal'. Drop one from the list once it is broken.
 *   `openings`: breaches (discs) where building walls and trees no longer collide, kept by the destruction side.
 *   `onImpact(event)`: called synchronously when the car closes on a wall, tree or fixture at over 0.5 m/s, before the
 *   response. event = {kind, id, vehicleId, vehicleKind, mass (kg), x, z, y, nx, nz (unit normal out of the
 *   obstacle, toward the car), speed (closing m/s), scrape (m/s along the face), energy (J a rigid stop would take),
 *   material, along/across (contact point in metres forward of and right of the car's centre)}. Return
 *   {broke: true, mass?, energy?, radius?} when the part gives way: the car shoves the loose part (kg), spends
 *   `energy` J tearing it free and carries on through an opening of `radius` m (default 1.4) with the rest of its
 *   speed. Anything else, or an exception, keeps the rigid response (masonry stops the car hard). It must not step
 *   the vehicle; it is called again on the next frame if the part still collides, so keep broken parts open.
 * @returns {{hits: Array<{kind:'wall'|'tree'|'fixture'|'vehicle'|'body', id:*, speed:number, dir?:[number, number],
 *   absorbed?:number, scrape?:number, x?:number, z?:number, nx?:number, nz?:number, material?:string, broke?:boolean,
 *   along?:number, across?:number, vehicleId?:*, vehicleMass?:number}>}}
 *   For solid contacts, x/z is the contact point, nx/nz the outward unit normal, absorbed the normal speed
 *   change before rebound, and scrape the relative speed along the surface. Both speeds are in metres per second.
 *   along/across place the contact on this car (a fuel-tank or rear-quarter hit has along < 0), and broke marks a
 *   part that gave way.
 *   at most one hit per obstacle per call, with the closing speed (bodies: the vehicle's speed and unit direction of
 *   travel [x, z]). Walls are building ids (or indices), null for the world edge; trees are tree indices. A body is
 *   reported when the vehicle first reaches it at over 3 m/s; `v.touching` remembers the ids in contact between calls.
 */
export function vehicleStep(v, input, world, dt,
  { others = [], bodies = [], wetness = 0, snow = 0, fixtures = NONE, openings = NONE, onImpact = null, assist = false } = {}) {
  const s = vehicleSpec(v);
  const total = clamp(Number.isFinite(dt) ? dt : 0, 0, MAX_DT);
  const n = Math.max(1, Math.ceil(total / SUB_DT - 1e-9));
  const h = total / n;
  const hits = new Map();
  if (!Number.isFinite(v.lat)) v.lat = 0;
  if (!Number.isFinite(v.yawRate)) v.yawRate = 0;
  if (v.spill) v.spill = v.flung = undefined;
  const hadHealth = v.health;
  const wasX = Math.sin(v.heading) * v.speed + Math.cos(v.heading) * v.lat, wasZ = Math.sin(v.heading) * v.lat - Math.cos(v.heading) * v.speed;
  if (v.damageZone && v.health >= s.health) {
    // Repaired: the glass and the wheels a crash took are back too.
    v.damageZone = v.lastHit = v.glassBroken = undefined;
    if (wheelsGone(v)) repairTyres(v);
  }
  // Everyone else, and how far each one's corners reach from its middle.
  // Most of the town's vehicles are nowhere near: at 200 m/s neither side could cover the distance left out here.
  const rest = [], reaches = [], away = (48 + 200 * total) ** 2;
  for (const o of others) {
    if (!o || o === v || (o.x - v.x) * (o.x - v.x) + (o.z - v.z) * (o.z - v.z) > away || (o.id != null && o.id === v.id)) continue;
    rest.push(o);
    reaches.push(hypot(lengthOf(o), widthOf(o)) / 2);
  }
  const ctx = { others: rest, reaches, bodies,
    wetness: Number.isFinite(wetness) ? clamp(wetness, 0, 1) : 0,
    snow: Number.isFinite(snow) ? clamp(snow, 0, 1) : 0,
    ignore: new Set(), touching: new Set(), touchedBefore: Array.isArray(v.touching) && v.touching.length ? new Set(v.touching) : NOBODY, ghost: false,
    fixtures: Array.isArray(fixtures) ? fixtures : NONE, openings: Array.isArray(openings) ? openings : NONE,
    onImpact: typeof onImpact === 'function' ? onImpact : null, assist: !!assist, passed: [] };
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
      if (!s.cart && !s.pedals) driveGears(v, input ?? {}, h);
      ctx.level = world.heightAt(v.x, v.z, ctx.level);
    }
  }
  if (s.bike && h > 0 && hits.size && ridden(v, input)) crashSpill(v, s, hits.values());
  // A crash is over once the rider is off: the bike can be picked up and ridden again, until it is beaten to nothing.
  if (v.spill && hadHealth > 0.16 * s.health) { v.health = Math.max(v.health, 0.6 * hadHealth); v.wrecked = false; }
  if (v.spill) v.flung = throwOff(v, wasX, wasZ);
  if (h > 0 && (ctx.touching.size || !Array.isArray(v.touching) || v.touching.length)) v.touching = [...ctx.touching];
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
  ...BIKE_SEATS,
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
  const s = vehicleSpec(v);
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
// With the pilot's assist (input.assist: the helicopter the player flies) it stays where it is let go, flares out of a
// dash by itself, sets down softly and carves through turns, and tilts further and quicker when thrown about.
const ASSIST = { tilt: 0.56, rate: 2.3, spin: 1 / 1.7, climb: 10.5, sink: 9.5, quick: 3.4, flare: 0.042, hold: 1.5, carve: 1.5, bank: 0.62, soft: 0.62 };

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
 * its footprint (`top`, with what it is). Below a bridge deck the ground is the road down there and `over` its underside.
 */
function heliFloor(world, x, z, y = Infinity) {
  const ground = world.heightAt(x, z, y + 0.6);
  const over = world.bridgeCeilingAt?.(x, z, y) ?? Infinity;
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
      if (hypot(tx - x, tz - z) >= t[n * 5 + 3] + HELI_R) continue;
      const crown = world.heightAt(tx, tz) + t[n * 5 + 2];
      if (crown > top) { top = crown; kind = 'tree'; id = n; }
    }
  }
  return { ground, top, kind, id, over };
}

function heliSub(c, input, world, h, hits) {
  if (c.health <= 0) { c.health = 0; c.wrecked = true; }
  const alive = !c.wrecked;
  const engine = alive && input.engine !== false;
  const easy = alive && !!input.assist;
  c.rotor = clamp(c.rotor + (engine ? easy ? ASSIST.spin : SPIN_UP : -SPIN_DOWN) * h, 0, 1);
  const power = smoothstep(0.75, 1, c.rotor);
  const lift = alive ? clamp(num(input.lift), -1, 1) : -1;
  const pIn = alive ? clamp(num(input.pitch), -1, 1) : 0;
  const rIn = alive ? clamp(num(input.roll), -1, 1) : 0;
  const yIn = alive ? clamp(num(input.yaw), -1, 1) : 0;

  // Attitude follows the sticks in the air and levels itself when they are centred.
  const air = !c.landed;
  const most = easy ? ASSIST.tilt : MAX_TILT, tilts = (easy ? ASSIST.rate : TILT_RATE) * h;
  let tp = air ? -pIn * most : 0;
  let tr = air ? rIn * most : 0;
  let yawTarget = air || power > 0.5 ? yIn * YAW_RATE * Math.max(power, 0.2) : 0;
  if (easy && air) {
    // sticks let go: it leans against the way it is going until it stands still
    const along = c.vx * Math.sin(c.heading) - c.vz * Math.cos(c.heading), across = c.vx * Math.cos(c.heading) + c.vz * Math.sin(c.heading);
    if (pIn === 0) tp = clamp(along * ASSIST.flare, -most * 0.85, most * 0.85);
    if (rIn === 0) tr = clamp(-across * ASSIST.flare, -most * 0.7, most * 0.7);
    // a turn at speed is flown in a bank, and slower than one on the spot
    const quick = smoothstep(9, 26, along);
    yawTarget *= 1.5 - 0.72 * quick;
    tr = clamp(tr + yIn * quick * ASSIST.bank, -ASSIST.bank, ASSIST.bank);
  }
  c.pitch += clamp(tp - c.pitch, -tilts, tilts);
  c.roll += clamp(tr - c.roll, -tilts, tilts);
  c.yawRate += clamp(yawTarget - c.yawRate, -YAW_EASE * h, YAW_EASE * h);
  c.heading += c.yawRate * h;

  const fx = Math.sin(c.heading);
  const fz = -Math.cos(c.heading);
  let thrust = power * G * (1 + LIFT_GAIN * lift);
  if (easy) {
    // the collective asks for a rate of climb; near whatever is below it settles instead of dropping
    const above = c.y - (c.floor ?? -Infinity);
    const want = lift >= 0 ? lift * ASSIST.climb : Math.max(lift * ASSIST.sink, -(1.1 + ASSIST.soft * Math.max(0, above)));
    thrust = power * (G + clamp((want - c.vy) * ASSIST.quick, -15, 9.5) + VERT_DRAG * c.vy);
  }
  let ax = 0;
  let az = 0;
  const vh = hypot(c.vx, c.vz);
  if (air) {
    const af = power * G * Math.sin(-c.pitch);
    const ar = power * G * Math.sin(c.roll);
    ax = af * fx - ar * fz;
    az = af * fz + ar * fx;
    const drag = LIN_DRAG + QUAD_DRAG * vh + (pIn === 0 && rIn === 0 ? easy ? 0.13 + ASSIST.hold * (1 - smoothstep(0, 9, vh)) : HOVER_HOLD : 0);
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
  if (easy && air && vh > 6) { // where the nose goes it goes, without losing speed over it
    const going = Math.atan2(c.vx, -c.vz), off = Math.atan2(Math.sin(c.heading - going), Math.cos(c.heading - going));
    if (Math.abs(off) < 1.3 && rIn === 0) {
      const turn = off * (1 - Math.exp(-ASSIST.carve * smoothstep(6, 18, vh) * h)), ct = Math.cos(turn), st = Math.sin(turn), vx = c.vx;
      c.vx = vx * ct - c.vz * st;
      c.vz = c.vz * ct + vx * st;
    }
  }
  c.vy += (thrust - G - VERT_DRAG * c.vy) * h;

  // Horizontal move: blocked by any roof or crown above the skids (beyond a small step up).
  const b = world.bounds;
  let nx = c.x + c.vx * h;
  let nz = c.z + c.vz * h;
  const m = HELI_R + 0.5;
  if (nx < b.minX + m || nx > b.maxX - m) { nx = clamp(nx, b.minX + m, b.maxX - m); c.vx = 0; }
  if (nz < b.minZ + m || nz > b.maxZ - m) { nz = clamp(nz, b.minZ + m, b.maxZ - m); c.vz = 0; }
  let here = heliFloor(world, nx, nz, c.y);
  if (here.top > c.y + STEP_UP || here.over < c.y + HELI.height || here.ground > c.y + STEP_UP + 1) {
    const strike = hypot(c.vx, c.vz);
    if (strike > HIT_REPORT) addHit(hits, here.top > c.y + STEP_UP ? here.kind : 'wall', here.top > c.y + STEP_UP ? here.id : null, strike);
    if (strike > STRIKE_FROM) c.health = Math.max(0, c.health - STRIKE_K * (strike * strike - STRIKE_FROM * STRIKE_FROM));
    c.vx *= -0.2;
    c.vz *= -0.2;
    here = heliFloor(world, c.x, c.z, c.y);
  } else {
    c.x = nx;
    c.z = nz;
  }

  // Vertical move: land on the ground, a roof or a crown, whichever is highest; never above the ceiling.
  c.y += c.vy * h;
  if (c.y + HELI.height > here.over) { c.y = Math.min(c.y, Math.max(here.ground, here.over - HELI.height)); c.vy = Math.min(c.vy, 0); }
  const floor = (c.floor = Math.max(here.ground, here.top));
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
 * With `assist` it is easier to hold and quicker to throw about: see ASSIST. It stays inside the world (soft push within 40 m of the edge) and at most 250 m above the ground.
 *
 * @param {object} c from newHeli
 * @param {{lift?:number, pitch?:number, roll?:number, yaw?:number, engine?:boolean, assist?:boolean}} input each -1..1; `engine`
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
  c.speed = hypot(c.vx, c.vz);
  c.steer = c.yawRate;
  return { hits: [...hits.values()] };
}
