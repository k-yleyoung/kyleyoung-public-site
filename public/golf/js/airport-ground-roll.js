// Hand-flown ground handling for any aircraft the player boards on foot (airport-fleet.js): engine start where it is
// parked, then the pilot taxis it (W taxi power, Shift takeoff power, S brakes, A / D nose-wheel steering), lines up
// anywhere on runway 14/32 (L puts it there at once), rotates by holding W past the rotation speed and climbs into free
// flight (flight-model.js). Touching down again returns the plane to the ground phase; stopped, E gets out and the
// plane stays where it was left. Pure: no three.js, no DOM, no clock.
import { SURFACE } from './config.js';
import { FENCE, RUNWAY, TURF, runwayFrame } from './airport-ground-layout.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Per-type ground figures. roll: metres of takeoff roll at full power to the rotation speed, short enough that every
 * type is off within about five to ten seconds (CHT's runway is 1188 m); half: fuselage half-width; door: [right, aft] metres of the crew door
 * on the left side in the model frame (nose toward -z), where the player boards and gets out.
 */
export const GROUND = Object.freeze({
  sky: Object.freeze({ roll: 124, half: 0.6, door: [-1.7, -0.4], taxi: 7 }),
  twin: Object.freeze({ roll: 235, half: 2.0, door: [-3.4, -13.5], taxi: 9 }),
  jumbo: Object.freeze({ roll: 265, half: 3.3, door: [-4.8, -24.5], taxi: 8.5 }),
  falcon: Object.freeze({ roll: 170, half: 1.0, door: [-2.3, -3.2], taxi: 9 }),
  cargo: Object.freeze({ roll: 190, half: 2.3, door: [-3.7, -9.6], taxi: 8.5 }),
  wing: Object.freeze({ roll: 270, half: 2.0, door: [-3.4, -9.0], taxi: 9 }),
  dart: Object.freeze({ roll: 250, half: 1.4, door: [-2.6, -9.5], taxi: 9.5 }),
});
const figures = (spec) => GROUND[spec?.id] ?? { roll: 500, half: 1.5, door: [-2.5, -3], taxi: 9 };

/** The guarded military exhibits: boarding one is theft of a military aircraft (airport-fleet.js reports it). */
export const MILITARY = Object.freeze(new Set(['falcon', 'wing', 'dart']));
export const isMilitary = (spec) => MILITARY.has(spec?.id ?? spec);

/** Rotation speed (m/s): about 62 % of the type's cruise, capped for the fast jets. */
export const rotateSpeed = (spec) => Math.min(spec.speed * 0.62, 64);
/** Top speed on the wheels at full power, well past rotation. */
const wheelTop = (spec) => rotateSpeed(spec) * 1.6;
/** Full-power acceleration from a standstill (m/s^2), from the type's roll to the rotation speed. */
export const takeoffAccel = (spec) => (rotateSpeed(spec) ** 2) / (2 * 0.8 * figures(spec).roll);

/** World point `right` metres to the right of and `aft` metres behind (x, z) facing `heading` (model frame offsets). */
export function local(x, z, heading, right, aft) {
  const c = Math.cos(heading), s = Math.sin(heading);
  return [x + right * c - aft * s, z + right * s + aft * c];
}

/** The crew door on the ground beside a parked or stopped aircraft. */
export function doorPoint(spec, x, z, heading) {
  const [right, aft] = figures(spec).door;
  return local(x, z, heading, right, aft);
}

/**
 * Where a player on foot at (px, pz) can board: the nearest point of the boarding line along the left side of the
 * fuselage (from the door forward to the nose), with its distance. Null when the player is not alongside it.
 */
export function boardingReach(spec, x, z, heading, px, pz) {
  const g = figures(spec);
  const [right, aft] = g.door;
  const fore = Math.min(aft, -g.half - 1);
  const [ax, az] = local(x, z, heading, right, aft + 1.5);
  const [bx, bz] = local(x, z, heading, right, fore - 0.5);
  const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz || 1;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / len2, 0, 1);
  const qx = ax + dx * t, qz = az + dz * t;
  return { x: qx, z: qz, d: Math.hypot(px - qx, pz - qz) };
}

/** Flight-state fields for a parked aircraft the player just boarded: engine off, on its wheels, under manual control. */
export function freeStart(x, z, heading) {
  return { phase: 'start', manual: true, startT: 0, engine: 0, angle: 0.37, x, z, heading, speed: 0, power: 0, altitude: 0, climb: 0,
    bank: 0, pitch: 0, side: 0, lateral: 0, orbit: Math.PI * 0.86, orbitHold: 5.5, score: null, returning: false, airborne: 0 };
}

const STRIPS = [[runwayFrame('14', '32'), RUNWAY.width], [runwayFrame('2', '20', TURF), TURF.width]];
function insideFence(x, z) {
  let hit = false;
  for (let i = 0, j = FENCE.length - 1; i < FENCE.length; j = i++) {
    const [xi, zi] = FENCE[i], [xj, zj] = FENCE[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}
/**
 * Inside the airport fence but off both runways: the ramp, taxiways and hangar rows. Holding W there taxis; full power
 * comes only with Shift (or once on a runway), so a pilot rolling out of the hangar is not run into the row opposite.
 */
export function onApron(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !insideFence(x, z)) return false;
  return !STRIPS.some(([frame, width]) => {
    const [s, t] = frame.local(x, z);
    return s >= -30 && s <= frame.length + 30 && Math.abs(t) <= width / 2 + 3;
  });
}
/** Below this (m/s) an aircraft on its wheels that meets a building is stopped by it; faster, it crashes. */
export const GROUND_BUMP = 12;

/** True when the pilot can climb down: on the wheels, (nearly) stopped. */
export const canLeave = (f) => !!f && (f.phase === 'ground' || f.phase === 'start' || f.phase === 'parked') && Math.abs(f.speed ?? 0) < 1.2;

/** Just down: whatever was asked for in the air is over. */
export const settled = () => ({ going: false, flare: true, holdW: 0 });

/**
 * What the pilot wants on the wheels: {lift, boost}. W held (off the apron, where it taxis) or Shift goes to takeoff power,
 * and that stays on without a key until S or the brakes. After a landing it rolls out by itself: W or Shift
 * still held from the air counts only once it has been let go.
 */
export function rollWish(f, dt, { lift = 0, run = false, brake = false } = {}) {
  if (f.flare && lift <= 0.25 && !run) f.flare = false;
  const up = f.flare ? Math.min(0, lift) : lift;
  f.holdW = up > 0.25 ? (f.holdW ?? 0) + dt : 0;
  if ((run && !f.flare) || (!f.apron && f.holdW > 0.45)) f.going = true;
  else if (lift < -0.05 || brake || f.apron || !(f.speed > 11)) f.going = false;
  return { lift: up, boost: !!f.going };
}

/**
 * One step on the wheels. input: {steer, lift, boost, brake} (lift: W +, S -; boost: Shift; brake: Space or handbrake).
 * env: {surfaceAt(x, z)}. Returns 'liftoff' on the step the wheels leave the ground, else null.
 */
export function groundRoll(f, spec, dt, input = {}, env = {}) {
  if (!(dt > 0)) return null;
  const g = figures(spec);
  const steer = clamp(input.steer ?? 0, -1, 1), lift = clamp(input.lift ?? 0, -1, 1);
  const vr = rotateSpeed(spec), top = wheelTop(spec), A = takeoffAccel(spec);
  const surface = env.surfaceAt?.(f.x, f.z);
  const rough = surface !== undefined && surface !== SURFACE.PATH && surface !== SURFACE.ROAD;
  const boost = !!input.boost && lift >= 0 && !(f.hurt?.engine <= 0), belly = f.hurt?.gear < 0.5; // no engine; no wheels
  const braking = lift < -0.05 || !!input.brake;
  let a;
  if (boost && !belly) {
    // takeoff power: thrust falls off toward the top wheel speed; grass drags
    a = A * (1 - (Math.max(0, f.speed) / top) ** 2) - (rough ? 0.55 : 0);
    if (f.speed < 0) a = 3;
  } else if (belly) a = f.speed > 0 ? -Math.min(6.5, f.speed / dt) : 0; // sliding on its belly
  else if (lift > 0.05 && !(f.hurt?.engine <= 0)) {
    // taxi power: a governor on the nose-wheel speed (about 14 knots for the light single, 18 for the jets)
    const want = g.taxi * (0.4 + 0.6 * lift);
    a = clamp((want - f.speed) * 0.9, -1.2, Math.min(2.2, A * 0.8));
  } else if (braking) {
    const decel = (input.brake ? 5 : 3.2) * (spec.id === 'jumbo' ? 0.75 : 1);
    f.held = f.speed > 0.05 ? 0 : (f.held ?? 0) + dt;
    if (f.speed > 0.05) a = -decel;
    else if (lift < -0.05 && !input.brake && f.held > 1.5) a = clamp((-1.6 - f.speed) * 1.2, -1, 1); // S held at a stop: slow push back
    else a = -f.speed / dt;
  } else {
    // idle: the plane rolls on and slowly stops (rolling friction, more on grass)
    const friction = (rough ? 1.1 : 0.6) + 0.004 * f.speed * f.speed;
    a = f.speed > 0 ? -Math.min(friction, f.speed / dt) : f.speed < 0 ? Math.min(friction, -f.speed / dt) : 0;
  }
  f.speed = clamp(f.speed + a * dt, -2, Math.max(top, f.speed)); // a fast arrival rolls out from its own speed
  const want = boost ? 1 : lift > 0.05 ? 0.22 + 0.16 * lift : 0.12;
  f.power = (f.power ?? 0) + (want - (f.power ?? 0)) * (1 - Math.exp(-(want > (f.power ?? 0) ? 1.6 : 2.4) * dt));
  // nose-wheel steering: tight at walking pace, the rudder only at speed
  const minRadius = Math.max(4, (spec.size ?? spec.span) * 0.32);
  const rate = (f.speed / (minRadius + (f.speed * f.speed) / 6)) * steer;
  f.heading = wrap(f.heading + rate * dt);
  f.bank += (0 - f.bank) * Math.min(1, dt * 4);
  f.pitch += (0 - f.pitch) * Math.min(1, dt * 4);
  f.altitude = 0;
  f.climb = 0;
  f.x += Math.sin(f.heading) * f.speed * dt;
  f.z -= Math.cos(f.heading) * f.speed * dt;
  f.elapsed = (f.elapsed ?? 0) + dt;
  f.angle = ((f.angle ?? 0) + (44 + f.power * 26) * dt) % (Math.PI * 2);
  // rotate: past the rotation speed, holding W lifts the nose and the plane flies (airshow-pilot.js 'cruise'); at full
  // power it comes off by itself a little later
  if (!belly && ((f.speed >= vr && lift > 0.25) || (boost && f.speed >= vr * 1.1))) {
    Object.assign(f, { phase: 'cruise', altitude: 0.3, climb: Math.max(2.2, spec.climb * 0.28), bank: 0, returning: false, y: null, air: null, airborne: (f.airborne ?? 0) + 1 });
    f.pitch = Math.atan2(f.climb, f.speed);
    return 'liftoff';
  }
  return null;
}

/** Put an aircraft on the wheels at the start of runway 14/32, engine running: the nearer end, unless `busy(x, z)`. */
export function toRunway(f, spec, busy = null) {
  const ends = [['32', '14'], ['14', '32']].map(([id, to]) => {
    const frame = runwayFrame(id, to), [x, z] = frame.at(30 + (spec.size ?? spec.span) * 0.5);
    return { id, x, z, heading: frame.heading, d: Math.hypot(x - f.x, z - f.z) + (busy?.(x, z) ? 1e5 : 0) };
  }).sort((a, b) => a.d - b.d);
  const { id, x, z, heading } = ends[0];
  Object.assign(f, { phase: 'ground', engine: 1, power: 0.3, x, z, y: null, air: null, heading, speed: 0, altitude: 0, climb: 0, bank: 0, pitch: 0, orbit: 0, orbitHold: 0, holdW: 0, score: null, returning: false });
  return id;
}

/**
 * What a hand-flown arrival is, from crashProbe's verdict (airport-ground-crash.js) and the ground below: a runway
 * touchdown stays one; an arrival on open ground that the gear can take, if only just (sink up to 5 m/s, wings level,
 * not too fast, not water), is a field landing; anything else stays a crash.
 */
export function classifyArrival(hit, f, spec, world) {
  if (!hit || hit.kind !== 'ground') return hit;
  const surface = world?.surfaceAt?.(f.x, f.z);
  if (surface === SURFACE.WATER || surface === SURFACE.BUILDING || surface === SURFACE.OB) return hit;
  if (f.climb < -5 || Math.abs(f.bank) > 0.35 || f.speed > rotateSpeed(spec) * 2) return hit;
  return { kind: 'touchdown', field: true, surface };
}
