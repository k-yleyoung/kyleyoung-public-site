// Jumps and rollovers for road vehicles (vehicle.js). Pure maths: no DOM, no renderer, no clock, no randomness.
//
// Flight: the body follows the ground while its wheels touch it, rising with the slope under its axles. Over a
// crest taken faster than about sqrt(g * radius), the lip of a ramp, the levee or the hump of a rail crossing, the
// ground falls away faster than gravity pulls the car down. Once the wheels have hung past their droop it is in the
// air: no tyre forces, it keeps the yaw, pitch and roll it left with, and lands with a thump the springs take up
// (hard landings dent it and scrub speed).
//
// Roll: the body is a box on the ground that tips about whichever edge is lowest (a wheel track, then the side
// panels, then the roof), driven by the sideways load at its centre of mass against gravity's moment. Tyres alone
// cannot tip a low car on flat pavement (its stability factor, half track over centre-of-mass height, is above the
// tyres' grip), but a sideways slide that trips over a kerb or digs into a soft verge, a side hit from something
// taller, a ramp under one side, or a train will. Each face that lands takes energy out; a car that comes to rest
// on its side or roof is overturned and only slides.
//
// Public state on the vehicle (all optional, absent on a car that has never left its wheels): `air` (m above the
// ground), `tip` (rad, positive with the right side down, like `roll`), `tipRate`, `airPitch` (rad, nose up, on top
// of the ground's pitch while flying), `overturned` (1 on a side, 2 on the roof), `landed` (closing speed of the
// last landing, m/s), `cleanly` (the player's own car: that landing was level and straight) and `rolled` (how many faces have landed). Private flight state lives in a WeakMap.
import { hypot } from './object-shape.js';

const G = 9.81;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export const TUMBLE = Object.freeze({
  droop: 0.12,        // m the wheels hang down before they leave the ground
  slopeCap: 0.7,      // the climb rate never follows a ground step steeper than this (curbs, deck joints)
  landHard: 5.5,      // m/s landing speed before the body is damaged
  landDamage: 0.22,   // health per (m/s)^2 beyond landHard, per 100 health
  landScrub: 0.35,    // share of the landing impulse that scrubs speed (tyre friction)
  bodyFriction: 0.55, // panels and roof sliding on the ground
  softFriction: 0.7,  // ...on grass and dirt
  tripSpeed: 3.5,     // m/s sideways before a kerb or verge trips the car
  tripGrab: 0.55,     // share of the sideways speed the kerb or soft verge takes from the leading tyres
  furrowSpeed: 7,     // m/s sideways on soft ground before the rims dig in
  furrow: 0.75,       // g of extra sideways drag at full dig
  faceKeep: 0.9,      // share of the ideal rolling-polygon angular momentum kept when a face lands
  faceDamage: 0.6,    // health per J/kg of rolling energy lost when a face lands, per 100 health
  restRate: 0.35,     // rad/s: slower than this when a face lands, the body settles on it
  airYawDamp: 0.15,   // 1/s of yaw lost to the air while flying
  airAero: 0.0004,    // speed^2 drag while flying (as the coasting drag on the ground)
});

const shapes = new WeakMap(); // spec -> geometry
const flights = new WeakMap(); // vehicle -> { x, z, y, groundPitch, pitchRate, groundRoll, rollRate, face }

/** Whether this kind of vehicle rolls over as a box (not a golf cart, tracked carrier, helicopter or bike: bike-dynamics.js). */
export function tumbles(s) {
  return !!s && !s.cart && !s.tracked && !s.rotorRadius && !s.bike;
}

/**
 * Cross-section of a spec as a box tipping on its edges: corners (r, y) relative to the centre of mass in metres,
 * r to the right and y up, in order bottom-right, top-right, top-left, bottom-left; `hc` the centre-of-mass height
 * on its wheels and `k2` its radius of gyration squared about the long axis.
 */
export function rollShape(s) {
  let g = shapes.get(s);
  if (g) return g;
  const W = s.width, H = s.height ?? 1.5;
  const hc = s.cgHeight ?? clamp(0.38 * H, 0.4, 1.4);
  const a = W / 2 - 0.06;
  // A car's glasshouse narrows to the roof; vans, pickups' cabs and trucks are boxier.
  const roof = W / 2 * (s.roofShare ?? (H / W > 0.9 ? 0.9 : 0.74));
  g = {
    r: [a, roof, -roof, -a], y: [-hc, H - hc, H - hc, -hc], hc, a, height: H,
    k2: 0.85 * (W * W + H * H) / 12,
    // Static stability factor: sideways g that would lift the inside wheels.
    ssf: a / hc,
  };
  shapes.set(s, g);
  return g;
}

/** Index of the corner the body rests on at tip angle phi (the one lowest to the ground) and the centre-of-mass height. */
const LOW = { k: 0, h: 0, rp: 0 };
function lowest(g, phi) {
  const sn = Math.sin(phi), cs = Math.cos(phi);
  let best = -Infinity, k = 0;
  for (let i = 0; i < 4; i++) {
    const hh = g.r[i] * sn - g.y[i] * cs;
    if (hh > best + 1e-9) { best = hh; k = i; }
  }
  LOW.k = k;
  LOW.h = best;
  // Horizontal offset of the pivot from the centre of mass (positive: the pivot is on the rolling side).
  LOW.rp = g.r[k] * cs + g.y[k] * sn;
  return LOW;
}

/** Tip angle at which face (i, i+1) lies flat. */
function faceAngle(g, i) {
  const j = (i + 1) % 4;
  return Math.atan2(g.y[i] - g.y[j], g.r[i] - g.r[j]);
}

/** Height of the body's origin (bottom centre on its wheels) above the ground, and its sideways offset, at tip phi. */
export function tipLift(s, phi) {
  if (!phi) return 0;
  const g = rollShape(s);
  return lowest(g, phi).h - g.hc * Math.cos(phi);
}

/** Wrap an angle into (-pi, pi]. */
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Whether the body is off its wheels: in the air or resting or rolling on a side panel or the roof. */
export function looseBody(v, s) {
  if (v.air > 0) return true;
  if (!v.tip) return false;
  const g = rollShape(s);
  // Still on two wheels while the pivot is a wheel track and the centre of mass has not crossed it.
  const k = lowest(g, v.tip).k;
  return !(k === 0 || k === 3) || Math.abs(wrap(v.tip)) > Math.PI / 2;
}

/**
 * A sideways kick to the roll: `dLat` (m/s, + right) is the sideways speed change an impulse gave the car, applied
 * `height` metres above the ground. Below the centre of mass (a kerb, a post) it trips the car over toward its
 * motion; above it (a truck's bumper, a train) it pushes the top over. Returns the change in tip rate (rad/s).
 */
export function tipKick(v, s, dLat, height) {
  if (!tumbles(s) || !Number.isFinite(dLat) || !Number.isFinite(height) || v.air > 0) return 0;
  const g = rollShape(s);
  const arm = height - g.hc;
  if (Math.abs(dLat * arm) < 0.3) return 0; // a nudge: the springs take it
  const k = lowest(g, v.tip || 0);
  const k2p = g.k2 + g.r[k.k] ** 2 + g.y[k.k] ** 2;
  const d = dLat * arm / k2p;
  v.tipRate = clamp((v.tipRate || 0) + d, -12, 12);
  if (!v.tip) v.tip = Math.sign(v.tipRate) * 1e-4; // leave the rest state so the roll is integrated
  return d;
}

/**
 * The leading tyres catching a kerb or a soft verge while the car slides sideways at `lat` m/s: angular momentum
 * about the edge they catch on. Mutates `v.tipRate`, `v.tip` and returns the new sideways speed.
 */
export function trip(v, s, lat, grab = TUMBLE.tripGrab) {
  if (!tumbles(s) || Math.abs(lat) < TUMBLE.tripSpeed || v.air > 0 || v.tip) return lat;
  const g = rollShape(s);
  const k2p = g.k2 + g.a * g.a + g.hc * g.hc;
  const w = grab * lat * g.hc / k2p;
  v.tipRate = clamp((v.tipRate || 0) + w, -12, 12);
  v.tip = Math.sign(w) * 1e-4;
  return lat - grab * (lat - w * g.hc);
}

/**
 * The tyres on the side the car is sliding toward leave the pavement (`leadDig` > 0, how far they plough in) while
 * the other side's are still on it: the kerb or the soft verge trips the slide, once per crossing. Returns the new
 * sideways speed.
 */
export function edgeTrip(v, s, lat, leadDig, trailDig) {
  const f = flights.get(v);
  if (!f) return lat;
  const side = leadDig > 0 && trailDig === 0 ? Math.sign(lat) : 0;
  const was = f.edge;
  f.edge = side || (leadDig > 0 ? f.edge : 0);
  if (!side || was === side) return lat;
  return trip(v, s, lat, TUMBLE.tripGrab * Math.min(1.3, leadDig + 0.3));
}

/**
 * One substep of the roll about the long axis. `side` is the sideways load at the centre of mass in m/s^2, + toward
 * the right (the reaction to the tyres' or the ground's sideways force). Returns the energy (J/kg) a landing face
 * took out, or 0. `out.slide` is the sideways speed (m/s, + right) the rolling body moves its origin at.
 */
export function rollStep(v, s, side, h, out) {
  out.slide = 0;
  out.face = -1;
  const g = rollShape(s);
  let phi = v.tip || 0, w = v.tipRate || 0;
  if (!phi && !w) {
    // On four wheels: the inside wheels lift only when the load beats gravity's moment about the outer track.
    if (Math.abs(side) * g.hc <= G * g.a) return 0;
    phi = Math.sign(side) * 1e-4;
  }
  const before = lowest(g, phi).k;
  if (v.air > 0) {
    // Flying: nothing to tip against, the roll carries on.
    phi += w * h;
  } else {
    const p = lowest(g, phi);
    const k2p = g.k2 + g.r[p.k] ** 2 + g.y[p.k] ** 2;
    const acc = (side * p.h - G * p.rp) / k2p;
    w += acc * h;
    phi += w * h;
  }
  let lost = 0;
  const after = lowest(g, phi);
  if (after.k !== before && v.air <= 0) {
    // A face came down on the ground: the old edge leaves it and the next takes the weight. Angular momentum about
    // the new edge is kept (a rolling polygon), less the crumpling.
    const i = before, j = after.k;
    const dot = g.r[i] * g.r[j] + g.y[i] * g.y[j];
    const k2j = g.k2 + g.r[j] ** 2 + g.y[j] ** 2;
    const k2i = g.k2 + g.r[i] ** 2 + g.y[i] ** 2;
    const w2 = w * (g.k2 + dot) / k2j * TUMBLE.faceKeep;
    lost = Math.max(0, 0.5 * (k2i * w * w - k2j * w2 * w2));
    // The face between the two edges is the one that landed.
    const face = (j === (i + 1) % 4) ? i : j;
    out.face = face;
    if (Math.abs(w2) < TUMBLE.restRate || w2 * w < 0) {
      // Settles on that face.
      const rest = faceAngle(g, face);
      // Keep the number of whole turns the body has made.
      phi = rest + 2 * Math.PI * Math.round((phi - rest) / (2 * Math.PI));
      w = 0;
    } else w = w2;
    v.rolled = (v.rolled || 0) + 1;
  }
  // Back on its wheels from a tip: drop onto all four.
  const bottomRest = after.k === 0 || after.k === 3;
  if (v.air <= 0 && bottomRest && Math.abs(wrap(phi)) < 0.02 && (Math.sign(wrap(phi)) !== Math.sign(w) || Math.abs(wrap(phi)) < 1e-3)) {
    if (Math.abs(phi) > 2) v.rolled = (v.rolled || 0) + 1;
    lost += 0.5 * w * w * (g.k2 + g.a * g.a + g.hc * g.hc);
    phi = 0;
    w = 0;
    out.face = 4; // the wheels
  }
  // The rolling body walks its origin sideways (rotation about the edge on the ground).
  if (v.air <= 0 && w) {
    const l = lowest(g, phi);
    out.slide = w * (l.h - g.hc * Math.cos(phi));
  }
  v.tip = phi;
  v.tipRate = w;
  if (!phi && !w) {
    v.tip = undefined;
    v.tipRate = undefined;
  }
  return lost;
}

/** Overturned state from the face the body rests on: 0 wheels, 1 side, 2 roof. */
export function restingFace(v, s) {
  if (!v.tip || v.tipRate) return 0;
  const g = rollShape(s);
  const phi = wrap(v.tip);
  const roofAngle = Math.abs(faceAngle(g, 1));
  if (Math.abs(Math.abs(phi) - roofAngle) < 0.3) return 2;
  return Math.abs(phi) > 0.6 ? 1 : 0;
}

/**
 * Ground contact for one substep: follow the ground, leave it over a crest, fly, or land. Call after the car has
 * moved, with the ground height under its centre and the ground pitch and roll under its wheels. Mutates `v.air`,
 * `v.airPitch`, `v.tip`/`v.tipRate` (a one-sided launch carries its roll), `v.landed`. Returns the landing closing
 * speed (m/s) on the substep it lands, else 0.
 * @param {number} along forward speed of the body, for the climb up the slope under it
 */
export function flightStep(v, s, ground, groundPitch, groundRoll, along, h) {
  let f = flights.get(v);
  const moved = f ? hypot(v.x - f.x, v.z - f.z) : Infinity;
  if (!f || moved > Math.max(6, Math.abs(along) * h * 3 + 2) || !Number.isFinite(f.y)) {
    if (!f) { f = { x: 0, z: 0, y: 0, climb: 0, groundPitch: 0, pitchRate: 0, groundRoll: 0, rollRate: 0, edge: 0 }; flights.set(v, f); }
    f.x = v.x; f.z = v.z; f.y = ground; f.climb = 0;
    f.groundPitch = groundPitch; f.pitchRate = 0; f.groundRoll = groundRoll; f.rollRate = 0;
    if (v.air) v.air = 0;
    return 0;
  }
  f.x = v.x; f.z = v.z;
  const slope = clamp(Math.tan(groundPitch), -TUMBLE.slopeCap, TUMBLE.slopeCap);
  let landed = 0;
  if (!(v.air > 0)) {
    // Wheels down: the body is carried up the slope under it, or hangs off its springs as the ground drops away.
    const fall = f.y + f.climb * h - 0.5 * G * h * h;
    if (fall <= ground) {
      f.y = ground;
      f.climb = along * slope;
      // How fast the ground under the car is pitching and rolling, for a launch.
      const k = 1 - Math.exp(-h / 0.05);
      f.pitchRate += ((groundPitch - f.groundPitch) / h - f.pitchRate) * k;
      f.rollRate += ((groundRoll - f.groundRoll) / h - f.rollRate) * k;
    } else {
      f.y = fall;
      f.climb -= G * h;
      if (f.y - ground > TUMBLE.droop) {
        // Off the ground: carry the attitude and its rate into the air.
        v.air = f.y - ground;
        v.airPitch = 0;
        v.airPitchRate = clamp(f.pitchRate, -1.5, 1.5);
        const roll = clamp(f.rollRate, -4, 4);
        if (Math.abs(roll) > 0.3 && tumbles(s)) {
          v.tipRate = (v.tipRate || 0) + roll;
          if (!v.tip) v.tip = Math.sign(roll) * 1e-4;
        }
      }
    }
  } else {
    f.climb -= G * h;
    f.y += f.climb * h;
    v.airPitch = (v.airPitch || 0) + (v.airPitchRate || 0) * h - (groundPitch - f.groundPitch);
    if (f.y <= ground) {
      // Touchdown: closing speed against the slope it lands on.
      landed = Math.max(0, along * slope - f.climb);
      f.y = ground;
      f.climb = along * slope;
      f.pitchRate = f.rollRate = 0;
      v.air = 0;
      v.landed = landed;
    } else v.air = f.y - ground;
  }
  f.groundPitch = groundPitch;
  f.groundRoll = groundRoll;
  if (!(v.air > 0) && v.airPitch !== undefined && !landed) { v.airPitch = undefined; v.airPitchRate = undefined; }
  return landed;
}

// What a driver can do about it in the air (the player's own car): the throttle lifts the nose, the brakes drop it, the
// wheel turns the car, and it levels itself out when left alone, so an ordinary jump lands on its wheels.
export const AIR = Object.freeze({ up: 0.11, down: 0.17, stiff: 13, damp: 6.4, yaw: 1.9, yawMost: 1.15, level: 7, levelDamp: 3.4, flat: 0.13, straight: 0.2 });

/** One substep of it. `drive` is the throttle (0..1) or, below zero, the brakes; `steer` -1..1. Turns only the body. */
export function airControl(v, steer, drive, h) {
  const nose = v.airPitch || 0, want = drive > 0 ? drive * AIR.up : drive * AIR.down;
  v.airPitchRate = (v.airPitchRate || 0) + (AIR.stiff * (want - nose) - AIR.damp * (v.airPitchRate || 0)) * h;
  v.yawRate = clamp((v.yawRate || 0) + steer * AIR.yaw * h, -AIR.yawMost, AIR.yawMost);
  if (v.tip && Math.abs(v.tip) < 0.7) v.tipRate = (v.tipRate || 0) - (AIR.level * v.tip + AIR.levelDamp * (v.tipRate || 0)) * h;
}

/** Whether a car coming down like this lands clean: level with the ground, upright and pointing where it is going. */
export const cleanLanding = (v) => Math.abs(v.airPitch || 0) < AIR.flat && Math.abs(v.tip || 0) < 0.22
  && Math.abs(v.lat || 0) < Math.max(1, Math.abs(v.speed) * AIR.straight);

/** Forget a vehicle's flight and roll (respawn, repair, teleport). */
export function resetTumble(v) {
  flights.delete(v);
  for (const k of ['air', 'tip', 'tipRate', 'airPitch', 'airPitchRate', 'overturned', 'landed', 'cleanly', 'rolled']) if (v[k] !== undefined) v[k] = undefined;
}
