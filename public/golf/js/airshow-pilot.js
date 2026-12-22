// Arcade handling stays local, separate from ground traffic and the room protocol.
import { MathUtils } from 'three';
import { FIELD, engineStart, fieldAlong, fieldAt, fieldMove, landingAssist, taxi } from './municipal-ramp.js';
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
export function lineUp(f) {
  if (!f.spec || f.phase !== 'cruise') return;
  Object.assign(f, {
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
  const steer = clamp(input.strafe || input.dpadSteer || 0, -1, 1),
    lift = clamp((input.forward || 0) + (input.throttle || 0) - (input.brake || 0), -1, 1);
  f.stick = [steer, lift]; // where the pilot's hands are: the yoke and the control surfaces show it (aircraft-motion.js)
  return [steer, lift];
}
export function fly(f, dt, input = {}) {
  if (!(dt > 0)) return f;
  const spec = f.spec;
  let [steer, lift] = flightControls(f, dt, input);
  const cruise = spec.speed,
    turn = spec.roll;
  f.elapsed += dt;
  if (input.beams) lineUp(f);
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
    const free = !!f.manual;
    // A damped roll drives yaw, with turn drag and energy traded on climb.
    // Free GTA flight lets the pilot soar high, bank fast, and punch an afterburner boost with Shift.
    if (free ? (f.x > 7400 || f.x < -3200 || f.z < -3400 || f.z > 5400) : (f.x > 6420 || f.x < -2380 || f.z < -2540 || f.z > 4570)) f.returning = true;
    const home = wrap(Math.atan2(530 - f.x, f.z - 1650) - f.heading);
    if (Math.abs(home) < 0.26) f.returning = false;
    const stick = f.returning ? clamp(home * 1.75, -1, 1) : steer;
    const bank = f.returning ? Math.max(0.84, turn) : turn * (free ? 1.18 : 1);
    f.bank = damp(f.bank, stick * bank, (free ? 3.5 : 2.27) + turn * (free ? 1.8 : 1), dt);
    f.heading = wrap(f.heading + dt * Math.tan(f.bank) * Math.max((free ? 24 : 19) / Math.max(f.speed, 1), free ? 0.34 : 0.245));
    f.power = damp(f.power, input.run ? 1 : input.jumpHeld || input.handbrake ? 0.18 : (free ? 0.78 : 0.7), free ? 3.2 : 2, dt);
    const boostTop = free && input.run ? 1.48 : 0.47 + f.power * 0.75;
    const target = cruise * boostTop - f.climb * (free ? 0.32 : 0.48) - cruise * Math.sin(f.bank) ** 2 * 0.084;
    f.speed = damp(f.speed, Math.max(0.48 * cruise, target), free ? 1.35 : 0.91, dt);
    const climbTarget = spec.climb * (free ? 1.3 : 1) * lift;
    f.climb = damp(f.climb, climbTarget, free ? 3.8 : 2, dt);
    // Gentle arcade level-off near terrain when flying hands-off with assist enabled.
    if (free && f.assist && f.altitude < 36 && Math.abs(lift) < 0.05 && f.climb < 0) f.climb = damp(f.climb, 0, 5, dt);
    const ceiling = free ? 1200 : 550;
    f.altitude = clamp(f.altitude + f.climb * dt, 0, ceiling);
    if (f.altitude === ceiling) f.climb = 0;
    f.pitch = damp(f.pitch, Math.atan2(f.climb, f.speed) + 0.013, free ? 4.2 : 3, dt);
    f.x += dt * f.speed * Math.sin(f.heading);
    f.z -= dt * f.speed * Math.cos(f.heading);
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
