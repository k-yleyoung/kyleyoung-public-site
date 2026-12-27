// Motorcycles and bicycles: what each one is, where its parts sit and how it rides.
// Pure data and small sums: no DOM, no three.js. The mesh is built by bike-body.js, the riding is in bike-dynamics.js and
// the rider's pose in bike-pose.js; all three read the same points, so hands meet grips and feet meet pegs.
//
// Model space as for the cars: x right, y up, z back, forward -z, the origin on the ground midway between the axles.
// Lengths in metres with the rider aboard (static sag), angles in radians.
import { realCarName } from './car-models.js';

const deg = Math.PI / 180;
const spec = (s) => Object.freeze(s);

/**
 * Geometry. `rake` leans the steering axis back, `trail` is how far ahead of the front contact patch it meets the
 * ground. Each wheel is [tyre radius, tyre width]. `grip`, `peg`, `seat` and the passenger's `hold`, `rest`, `pillion`
 * are for the right-hand side or the middle. `torso` is how far the rider leans forward, `knee` how far the knees point
 * out, `eye` the first-person eye.
 * `chain`: [x, front sprocket y, z, radius, rear sprocket radius] or null for a belt. A bicycle's `pedals` turn about
 * [y, z] on cranks of that length, `x` out to the middle of the pedal; its `peg` is the pedal at the bottom.
 */
export const BIKES = Object.freeze({
  cruiser: spec({
    length: 2.45, width: 0.96, height: 1.29, wheelbase: 1.625, rake: 26 * deg, trail: 0.17,
    front: [0.325, 0.13], rear: [0.325, 0.18], pivot: [0.35, 0.34], wheels: ['bike-laced-front', 'bike-laced-rear'],
    seat: [0, 0.70, 0.20], grip: [0.40, 1.10, -0.18], gripAim: [0.36, -0.12, 0.92], peg: [0.31, 0.325, -0.25], heel: 0.05, torso: -0.06, knee: 0.5,
    pillion: [0, 0.83, 0.56], rest: [0.31, 0.44, 0.30], torso2: 0.02, eye: [0, 1.46, 0.22],
    stand: [-0.15, 0.25, -0.10, 0.28], standLean: -0.17, chain: null, helmet: 'open',
    lamps: { head: [0, 0.90, -0.745], tail: [0, 0.66, 1.185], front: [0.275, 0.83, -0.65], back: [0.155, 0.66, 1.15], size: [0.05, 0.05, 0.05] },
    smoke: [0, 0.55, 0], tail: [0.25, 0.30, 1.2],
  }),
  dirtbike: spec({
    length: 2.24, width: 0.83, height: 1.26, wheelbase: 1.5, rake: 28.5 * deg, trail: 0.116,
    front: [0.347, 0.085], rear: [0.325, 0.12], pivot: [0.47, 0.14], wheels: ['bike-knob-front', 'bike-knob-rear'],
    seat: [0, 0.925, 0.13], grip: [0.345, 1.165, -0.235], gripAim: [0.93, 0.05, 0.36], peg: [0.205, 0.40, 0.13], heel: 0.03, torso: 0.16, knee: 0.35,
    pillion: null, rest: null, torso2: 0, eye: [0, 1.52, 0.16],
    stand: [-0.13, 0.40, 0.15, 0.40], standLean: -0.19, chain: [-0.082, 0.45, 0.062, 0.034, 0.124], helmet: 'peak',
    lamps: { head: [0, 0.935, -0.614], tail: [0, 0.945, 1.075], front: [0.185, 0.93, -0.50], back: [0.13, 0.86, 1.02], size: [0.05, 0.035, 0.05] },
    smoke: [0, 0.6, -0.05], tail: [0.15, 0.80, 0.86],
  }),
  sportbike: spec({
    length: 2.03, width: 0.71, height: 1.135, wheelbase: 1.39, rake: 23.75 * deg, trail: 0.097,
    front: [0.3, 0.12], rear: [0.315, 0.18], pivot: [0.42, 0.13], wheels: ['bike-cast-front', 'bike-cast-rear'],
    seat: [0, 0.80, 0.21], grip: [0.31, 0.875, -0.335], gripAim: [0.88, -0.2, 0.43], peg: [0.235, 0.40, 0.25], heel: 0.05, torso: 0.72, knee: 0.22,
    pillion: null, rest: null, torso2: 0, eye: [0, 1.34, -0.06],
    stand: [-0.12, 0.30, 0.06, 0.30], standLean: -0.19, chain: [-0.095, 0.40, 0.03, 0.036, 0.105], helmet: 'full',
    lamps: { head: [0, 0.884, -0.89], tail: [0, 0.905, 0.955], front: [0.235, 0.80, -0.66], back: [0.14, 0.74, 0.90], size: [0.045, 0.02, 0.05] },
    smoke: [0, 0.5, -0.1], tail: [0.17, 0.36, 0.72],
  }),
  standard: spec({
    length: 2.02, width: 0.78, height: 1.10, wheelbase: 1.32, rake: 26 * deg, trail: 0.085,
    front: [0.305, 0.08], rear: [0.3165, 0.094], pivot: [0.36, 0.15], wheels: ['bike-wire-front', 'bike-wire-rear'],
    seat: [0, 0.775, 0.15], grip: [0.325, 1.02, -0.165], gripAim: [0.9, -0.06, 0.43], peg: [0.28, 0.305, 0.03], heel: 0.04, torso: 0.13, knee: 0.3,
    pillion: [0, 0.785, 0.46], rest: [0.26, 0.35, 0.36], torso2: 0.05, eye: [0, 1.39, 0.24],
    stand: [-0.12, 0.27, 0.05, 0.27], standLean: -0.18, chain: [-0.07, 0.36, 0.05, 0.034, 0.088], helmet: 'open',
    lamps: { head: [0, 0.875, -0.475], tail: [0, 0.665, 0.965], front: [0.2, 0.86, -0.40], back: [0.17, 0.675, 0.90], size: [0.038, 0.038, 0.05] },
    smoke: [0, 0.55, -0.1], tail: [0.2, 0.30, 0.95],
  }),
  mountainbike: spec({
    length: 1.86, width: 0.74, height: 1.06, wheelbase: 1.12, rake: 22 * deg, trail: 0.095,
    front: [0.368, 0.057], rear: [0.368, 0.057], pivot: [0.30, 0.125], wheels: ['bicycle-trail', 'bicycle-trail'],
    seat: [0, 0.90, 0.305], grip: [0.325, 1.02, -0.235], gripAim: [0.97, 0, 0.25], peg: [0.125, 0.13, 0.125], heel: 0.03, torso: 0.5, knee: 0.12,
    pillion: null, rest: null, torso2: 0, eye: [0, 1.44, 0.12],
    stand: null, standLean: -0.13, chain: [0.052, 0.30, 0.125, 0.064, 0.036], pedals: { at: [0.30, 0.125], crank: 0.17, x: 0.125 }, helmet: 'cycle',
    lamps: { head: [0, 1.0, -0.405], tail: [0, 0.80, 0.335], front: null, back: null, size: [0.02, 0.02, 0.02] },
    smoke: [0, 0.5, 0], tail: [0, 0.4, 0.5],
  }),
  bicycle: spec({
    length: 1.80, width: 0.68, height: 1.10, wheelbase: 1.12, rake: 22 * deg, trail: 0.07,
    front: [0.33, 0.054], rear: [0.33, 0.054], pivot: [0.285, 0.10], wheels: ['bicycle-balloon', 'bicycle-balloon'],
    seat: [0, 0.86, 0.35], grip: [0.30, 1.03, -0.03], gripAim: [0.28, -0.1, 0.95], peg: [0.12, 0.12, 0.10], heel: 0.03, torso: 0.06, knee: 0.18,
    pillion: null, rest: null, torso2: 0, eye: [0, 1.43, 0.34],
    stand: [-0.05, 0.27, 0.16, 0.27], standLean: -0.15, chain: [0.05, 0.285, 0.10, 0.09, 0.036], pedals: { at: [0.285, 0.10], crank: 0.165, x: 0.12 }, helmet: null,
    lamps: { head: [0, 0.745, -0.64], tail: [0, 0.60, 0.80], front: null, back: null, size: [0.02, 0.02, 0.02] },
    smoke: [0, 0.5, 0], tail: [0, 0.4, 0.5],
  }),
});

const share = { openCabin: true, bike: true, seatHeight: 0.8, taper: 0.8, steerReturn: 4, steerRate: 3.2 };
/**
 * Handling, in the fields of vehicle.js VEHICLES plus a bike's own: `leanMax` (rad, footboards or the tyre's edge),
 * `leanRate` (rad/s it drops into a bend), `wheelie` and `stoppie` (rad it is held at), `cgHeight` and `frontWeight` with
 * the rider aboard, `forkHz`/`shockHz` and `travel` [front, rear] of the springs, `landing` (m/s of drop a rider can stay
 * on through), `restLean` and `restLift` (how it lies on its side: where a tyre and the engine guard or a peg touch together).
 * Mass includes a rider.
 */
export const BIKE_SPECS = Object.freeze({
  cruiser: spec({ ...share,
    name: realCarName('cruiser', 'Harley-Davidson Road King'), length: 2.45, width: 0.96, height: 1.29, mass: 460, topSpeed: 47, accel: 5.4, brake: 8.6,
    seats: 2, health: 85, wheelbase: 1.625, maxSteer: 0.62, reverseSpeed: 1.3, reverseAccel: 1.2, fade: 0.84, engineBrake: 1.2,
    steerLat: 6.9, grip: 9.0, offroad: 0.72, seatHeight: 0.70,
    leanMax: 36 * deg, leanRate: 1.7, wheelie: 0.16, stoppie: 0, abs: true, landing: 5.5, restLean: 0.72, restLift: 0.006, forkHz: 1.7, shockHz: 1.9, travel: [0.117, 0.076], cgHeight: 0.58, frontWeight: 0.47,
  }),
  dirtbike: spec({ ...share,
    name: realCarName('dirtbike', 'Honda CRF450RL'), length: 2.24, width: 0.83, height: 1.26, mass: 212, topSpeed: 39, accel: 7.4, brake: 9.2,
    seats: 1, health: 70, wheelbase: 1.5, maxSteer: 0.6, reverseSpeed: 1.6, reverseAccel: 1.6, fade: 0.88, engineBrake: 1.6,
    steerLat: 8.8, grip: 9.6, offroad: 1.5, trailTires: true, seatHeight: 0.925,
    leanMax: 46 * deg, leanRate: 2.7, wheelie: 0.72, stoppie: 0.42, landing: 11, restLean: 1.07, restLift: 0.006, forkHz: 1.45, shockHz: 1.55, travel: [0.3, 0.3], cgHeight: 0.72, frontWeight: 0.5,
  }),
  // The table speed keeps it, turbo and all, under the 90 m/s the online relay allows a vehicle.
  sportbike: spec({ ...share,
    name: realCarName('sportbike', 'Suzuki GSX-R750'), length: 2.03, width: 0.71, height: 1.135, mass: 270, topSpeed: 66, accel: 9.4, brake: 10.4,
    seats: 1, health: 70, wheelbase: 1.39, maxSteer: 0.42, reverseSpeed: 1.3, reverseAccel: 1.2, fade: 0.8, engineBrake: 1.5,
    steerLat: 10.6, grip: 11.6, offroad: 0.45, seatHeight: 0.80,
    leanMax: 53 * deg, leanRate: 2.9, wheelie: 0.6, stoppie: 0.5, landing: 6.5, restLean: 1.05, restLift: 0.008, forkHz: 2.2, shockHz: 2.4, travel: [0.12, 0.13], cgHeight: 0.64, frontWeight: 0.51,
  }),
  standard: spec({ ...share,
    name: realCarName('standard', 'Honda CB350'), length: 2.02, width: 0.78, height: 1.10, mass: 250, topSpeed: 41, accel: 5.0, brake: 7.6,
    seats: 2, health: 65, wheelbase: 1.32, maxSteer: 0.62, reverseSpeed: 1.5, reverseAccel: 1.4, fade: 0.88, engineBrake: 1.4,
    steerLat: 7.6, grip: 8.8, offroad: 0.85, seatHeight: 0.775,
    leanMax: 41 * deg, leanRate: 2.3, wheelie: 0.22, stoppie: 0.12, landing: 6, restLean: 0.76, restLift: 0.004, forkHz: 1.7, shockHz: 1.8, travel: [0.115, 0.07], cgHeight: 0.6, frontWeight: 0.47,
  }),
  // Pedalled: `pedals` leaves out the engine, its sound, gears and lamps; the turbo is the rider sprinting.
  mountainbike: spec({ ...share, pedals: true,
    name: realCarName('mountainbike', 'Trek Marlin'), length: 1.86, width: 0.74, height: 1.06, mass: 95, topSpeed: 11.5, accel: 2.5, brake: 6.4,
    seats: 1, health: 45, wheelbase: 1.12, maxSteer: 0.7, reverseSpeed: 1, reverseAccel: 1, fade: 0.8, engineBrake: 0.35,
    steerLat: 7.4, grip: 8.6, offroad: 1.35, trailTires: true, seatHeight: 0.90,
    leanMax: 40 * deg, leanRate: 3.2, wheelie: 0.5, stoppie: 0.4, landing: 7.5, restLean: 1.23, restLift: 0.004, forkHz: 1.9, shockHz: 3, travel: [0.1, 0.03], cgHeight: 0.95, frontWeight: 0.44,
  }),
  bicycle: spec({ ...share, pedals: true,
    name: realCarName('bicycle', 'Schwinn Typhoon'), length: 1.80, width: 0.68, height: 1.10, mass: 100, topSpeed: 9.5, accel: 2.0, brake: 4.6,
    seats: 1, health: 45, wheelbase: 1.12, maxSteer: 0.72, reverseSpeed: 1, reverseAccel: 1, fade: 0.8, engineBrake: 0.35,
    steerLat: 6, grip: 7.8, offroad: 0.8, seatHeight: 0.86,
    leanMax: 33 * deg, leanRate: 2.5, wheelie: 0.12, stoppie: 0, landing: 5, restLean: 1.26, restLift: 0.004, forkHz: 3, shockHz: 3, travel: [0.02, 0.02], cgHeight: 0.95, frontWeight: 0.38,
  }),
});

/** Rows for vehicle.js SEATS: [ahead of the middle, right of it], the rider's first. */
export const BIKE_SEATS = Object.fromEntries(Object.entries(BIKES).map(([kind, B]) => [kind, [B.seat, ...(B.pillion ? [B.pillion] : [])].map(([x, , z]) => [-z, x])]));

export const BIKE_KINDS = Object.freeze(Object.keys(BIKES));
/** Whether it is pedalled. */
export const isPedalled = (kind) => !!BIKES[kind]?.pedals;
/** Whether a vehicle kind is ridden, not driven. */
export const isBike = (kind) => typeof kind === 'string' && Object.hasOwn(BIKES, kind);

/** z of the steering axis at height y. */
export const axisZ = (B, y) => -B.wheelbase / 2 - B.trail + y * Math.tan(B.rake);
/** z of the fork legs, which run through the front axle, at height y. */
export const legZ = (B, y) => -B.wheelbase / 2 + (y - B.front[0]) * Math.tan(B.rake);
/** Turn a point [x, y, z] with the bars by `angle` (+ right) about the steering axis; writes `out`. */
export function steered(B, p, angle, out = [0, 0, 0]) {
  const c = Math.cos(B.rake), s = Math.sin(B.rake), z0 = axisZ(B, 0);
  // Rodrigues about the unit axis (0, c, s); right is clockwise from above, so the turn is by -angle.
  const x = p[0], y = p[1], z = p[2] - z0, ca = Math.cos(angle), sa = -Math.sin(angle), along = (y * c + z * s) * (1 - ca);
  out[0] = x * ca + (c * z - s * y) * sa;
  out[1] = y * ca + s * x * sa + c * along;
  out[2] = z * ca - c * x * sa + s * along + z0;
  return out;
}
