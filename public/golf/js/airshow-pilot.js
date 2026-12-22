// Arcade handling stays local, separate from ground traffic and the room protocol.
import { MathUtils } from 'three';
import { FIELD, engineStart, fieldAlong, fieldAt, fieldLevel, fieldMove, groundLevel, landingAssist, taxi } from './municipal-ramp.js';
import { AIR, airOf, airStep, flightStick } from './flight-model.js';
import { RUNWAY, TURF, runwayFrame } from './airport-ground-layout.js';
const { damp, clamp, smoothstep } = MathUtils;
// Takeoffs and landings use runway 32 at Chillicothe Municipal (u along its heading from FIELD, side to the right).
const west = FIELD.heading;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const approach = 1480,
  contact = 510;
export function takeoff(spec) {
  return {
    spec,
    ...fieldAt(-793, 0),
    heading: west,
    bank: 0,
    pitch: 0,
    altitude: 0,
    climb: 0,
    along: 0,
    side: 0,
    lateral: 0,
    speed: 0,
    phase: 'roll',
    view: 0,
    orbit: 0,
    orbitHold: 0,
    elapsed: 0,
    angle: 0,
    power: 0,
    returning: false,
    score: null,
  };
}
/** Every way onto the airport's two strips: from the threshold (s = 0) along the landing direction, t to the right. */
export const APPROACHES = [['32', '14', RUNWAY], ['14', '32', RUNWAY], ['2', '20', TURF], ['20', '2', TURF]].map(([id, to, strip]) => ({
  id, grass: strip === TURF, width: strip.width, displaced: strip.displaced?.[id] ?? 0, frame: strip === TURF ? runwayFrame(id, to, TURF) : runwayFrame(id, to),
}));
const SLOPE = Math.tan((3.5 * Math.PI) / 180); // the glide path the runway lights show (RUNWAY.papi)
/** Where the wheels should meet the strip: this far past the threshold (m). */
export const TOUCH_POINT = 150;
/** Height above the touchdown point of a strip: over falling or rising country the approach is flown to the strip. */
function aboveStrip(f, a, groundAt) {
  if (f.y == null) return f.altitude;
  return f.y - groundLevel(...a.frame.at(a.displaced + TOUCH_POINT), groundAt);
}
/**
 * The strip a flight is coming in to: within 4 km, roughly ahead and roughly lined up, with how far it is to the
 * threshold, how far right of the centreline, and how far above the glide path. Null when it is not on an approach.
 */
export function approachTo(f, groundAt) {
  let best = null;
  for (const a of APPROACHES) {
    const [s, t] = a.frame.local(f.x, f.z), off = wrap(f.heading - a.frame.heading);
    if (s > a.frame.length * 0.7 || s < -4000 || Math.abs(off) > 0.6 || Math.abs(t) > 40 + Math.max(0, -s) * 0.3) continue;
    const miss = Math.abs(t) + Math.abs(off) * 400;
    if (!best || miss < best.miss) best = { strip: a, miss, to: -s, side: t, off, high: aboveStrip(f, a, groundAt) - Math.max(0, a.displaced + TOUCH_POINT - s) * SLOPE };
  }
  return best;
}
/** Put a hand-flown aircraft on the approach to a strip, `out` metres before its touchdown point, slowed for landing. */
export function onApproach(f, groundAt, id = '32', out = 1300) {
  const a = APPROACHES.find((b) => b.id === id) ?? APPROACHES[0], t = AIR[f.spec.id] ?? AIR.sky;
  const [x, z] = a.frame.at(a.displaced + TOUCH_POINT - out);
  const speed = Math.max(t.stall * 1.45, Math.min(f.spec.speed * 0.8, 78));
  const y = groundLevel(...a.frame.at(a.displaced + TOUCH_POINT), groundAt) + out * SLOPE;
  Object.assign(f, { phase: 'cruise', x, z, y, heading: a.frame.heading, bank: 0, pitch: 0.02, altitude: y - groundLevel(x, z, groundAt), climb: -speed * SLOPE, speed, side: 0, lateral: 0, orbit: 0, orbitHold: 0, returning: false, air: null, score: null });
  return a;
}
/** What the approach assist adds when the pilot's hands are still: back to the centreline, onto the glide path, slowed down. */
function approachAssist(f, stick, groundAt) {
  const a = f.altitude < 260 && approachTo(f, groundAt);
  if (!a || a.to < -a.strip.frame.length * 0.5) return;
  const t = airOf(f.spec), T = 1.6 + 1.5 * t.lag;
  if (Math.abs(stick.steer) < 0.05) {
    const aim = clamp(-a.side / (f.speed * T * 4), -0.5, 0.5);
    stick.bank = clamp(Math.atan((f.speed * (aim - a.off)) / (9.81 * T)), -0.5, 0.5);
  }
  if (Math.abs(stick.lift) < 0.05) stick.climb = Math.min(-SLOPE * f.speed - a.high * 0.25, a.to < 0 ? -0.8 : 3);
  if (!stick.boost && !stick.slow) stick.power = clamp(0.42 + (t.stall * 1.35 - f.speed) * 0.09, 0.04, 0.9);
}
/** Straight to the approach: a hand-flown aircraft flies it, a visitor-day flight gets the approach coach. */
export function lineUp(f, groundAt) {
  if (!f.spec || f.phase !== 'cruise') return;
  if (f.manual) return onApproach(f, groundAt);
  Object.assign(f, {
    y: null,
    air: null,
    phase: 'final',
    ...fieldAt(-approach, -10),
    heading: west,
    bank: 0,
    pitch: -0.042,
    side: -10,
    lateral: 0,
    altitude: 83,
    climb: 0,
    orbit: 0,
    orbitHold: 0,
    returning: false,
    speed: Math.min(78, f.spec.speed * 0.77),
  });
}
export function flightControls(f, dt, input) {
  if (input.camera) f.view = (f.view + 1) % 4;
  if (input.lookX) {
    f.orbit = wrap(f.orbit + input.lookX);
    f.orbitHold = 2.3;
  } else if ((f.orbitHold -= dt) <= 0) f.orbit = damp(f.orbit, 0, 2.2, dt);
  if (input.lookY) { f.tilt = clamp((f.tilt ?? 0) - input.lookY, -0.9, 0.7); f.orbitHold = 2.3; }
  else if (f.tilt && f.orbitHold <= 0) f.tilt = Math.abs(f.tilt) < 0.002 ? 0 : damp(f.tilt, 0, 2.2, dt);
  const steer = clamp(input.strafe || input.dpadSteer || 0, -1, 1),
    lift = clamp((input.forward || 0) + (input.throttle || 0) - (input.brake || 0), -1, 1);
  f.stick = [steer, lift]; // where the pilot's hands are: the yoke and the control surfaces show it (aircraft-motion.js)
  return [steer, lift];
}
/** env, for a hand-flown aircraft: {full, back, groundAt(x, z, y)} (flight-model.js). */
export function fly(f, dt, input = {}, env = {}) {
  if (!(dt > 0)) return f;
  const spec = f.spec;
  let [steer, lift] = flightControls(f, dt, input);
  const cruise = spec.speed;
  f.elapsed = (f.elapsed ?? 0) + dt;
  if (input.beams) lineUp(f, env.groundAt);
  if (f.phase === 'start') engineStart(f, dt);
  else if (f.phase === 'taxi') taxi(f, dt, lift);
  else if (f.phase === 'roll' || f.phase === 'rotate') {
    const v = Math.min(cruise * 0.69, 60);
    f.speed = Math.min(f.speed + (dt * v) / 6, cruise);
    fieldMove(f, f.speed * dt);
    f.power = damp(f.power, 1, 1.65, dt);
    if (f.speed >= v) f.phase = 'rotate';
    if (f.phase === 'rotate') {
      f.climb = damp(f.climb, Math.min(spec.climb, 17) * (1 + lift * 0.22), 1.31, dt);
      f.pitch = damp(f.pitch, Math.atan2(f.climb, f.speed), 2.41, dt);
      f.altitude += dt * f.climb;
      if (f.altitude > 78) f.phase = 'cruise';
    }
  } else if (f.phase === 'cruise') {
    // flown by hand through the air (flight-model.js), in the simple or the full way; the visitor-day flights from the
    // menu have the same airframe with less power, a lower ceiling and a smaller stretch of country
    const free = !!f.manual, far = free ? Math.max(0, (f.speed - 80) * 6) : 0;
    if (free ? (f.x > 7400 - far || f.x < far - 3200 || f.z < far - 3400 || f.z > 5400 - far) : (f.x > 6420 || f.x < -2380 || f.z < -2540 || f.z > 4570)) f.returning = true;
    const home = wrap(Math.atan2(530 - f.x, f.z - 1650) - f.heading);
    if (Math.abs(home) < 0.26) f.returning = false;
    const full = free && !!env.full && !f.returning, stick = flightStick(input, { full, back: !!env.back }), t = airOf(spec);
    if (f.returning) Object.assign(stick, { steer: clamp(home * 1.75, -1, 1), boost: false, slow: f.speed > cruise * 1.05 });
    else if (free && f.assist && !full) approachAssist(f, stick, env.groundAt);
    if (env.groundAt && f.y == null) f.y = fieldLevel(f, env.groundAt) + f.altitude;
    airStep(f, dt, stick, { full, groundAt: env.groundAt, hurt: f.hurt, ceiling: free ? 1500 : 550, lean: f.returning ? Math.acos(1 / (t.pull * 0.82)) : undefined });
  } else if (f.phase === 'final') {
    // The approach coach brings the plane down. Line up the centre stripe and
    // settle the bank before contact. The last few metres ease into the flare.
    const dist = Math.max(0, -fieldAlong(f) - contact),
      ease = smoothstep(dist, 0, 94);
    steer = landingAssist(f, steer, ease); // optional: B toggles it (river-air.js)
    f.power = damp(f.power, 0.32, 1, dt);
    f.lateral = damp(f.lateral, steer * 8 * ease, 2.3, dt);
    f.side = clamp(f.side + dt * f.lateral, -10, 10); // main wheels stay on the 75 ft runway
    f.heading = west + Math.atan2(f.lateral, f.speed);
    f.bank = damp(f.bank, steer * 0.164 * ease, 3, dt);
    Object.assign(f, fieldAt(fieldAlong(f) + dt * f.speed, f.side));
    const d = Math.max(0, -fieldAlong(f) - contact);
    const y = 83 * (d / (approach - contact)) * (0.48 + 0.52 * smoothstep(d, 0, 110));
    f.climb = (y - f.altitude) / dt;
    f.altitude = y;
    f.pitch = damp(f.pitch, 0.051 - 0.093 * ease, 2, dt);
    if (d === 0) {
      f.phase = 'brake';
      f.score = Math.max(0, Math.round(100 - 5.7 * Math.abs(f.side) - Math.abs(f.lateral) * 3));
    }
  } else if (f.phase === 'brake') {
    f.speed = Math.max(0, f.speed - (input.jumpHeld || input.handbrake ? 13 : 8) * dt);
    f.power = damp(f.power, 0.05, 2.12, dt);
    f.pitch = damp(f.pitch, 0, 2.4, dt);
    f.bank = damp(f.bank, 0, 3, dt);
    f.climb = 0;
    if (f.free) {
      // a touchdown flown by hand rolls out straight ahead, either way along the runway
      f.x += dt * f.speed * Math.sin(f.heading);
      f.z -= dt * f.speed * Math.cos(f.heading);
    } else {
      f.heading = damp(f.heading, west, 3, dt);
      fieldMove(f, dt * f.speed);
    }
    if (!f.speed) f.phase = 'parked';
  }
  if (f.phase !== 'start') f.angle = (f.angle + ((f.engine ? 44 : 2) + f.power * 26) * dt) % (Math.PI * 2);
  return f;
}
