// Common gear and tachometer model for local road cars. The driver can switch
// views or mute audio without changing the displayed gear or shift timing.
export const ROAD_ENGINES = Object.freeze({
  car: { idle: 28, range: 88, gearing: 1, brightness: 0, body: 0.39 },
  suv: { idle: 27, range: 80, gearing: 0.96, brightness: -55, body: 0.48 },
  pickup: { idle: 24, range: 74, gearing: 0.89, brightness: -100, body: 0.57 },
  truck: { idle: 19, range: 55, gearing: 0.73, brightness: -180, body: 0.67 },
  police: { idle: 30, range: 94, gearing: 1.06, brightness: 55, body: 0.47 },
  coupe: { idle: 34, range: 125, gearing: 1.18, brightness: 220, body: 0.29 },
  roadster: { idle: 31, range: 115, gearing: 1.12, brightness: 145, body: 0.27 },
  rally: { idle: 33, range: 111, gearing: 1.04, brightness: 128, body: 0.38 },
  cruiser: { idle: 22, range: 70, gearing: 0.92, brightness: -70, body: 0.6 },
  dirtbike: { idle: 36, range: 118, gearing: 0.76, brightness: 180, body: 0.3 },
  sportbike: { idle: 38, range: 140, gearing: 1.3, brightness: 260, body: 0.22 },
  standard: { idle: 30, range: 104, gearing: 0.86, brightness: 60, body: 0.4 },
});
const GEAR_LIMITS = [6.5, 13.5, 23, 34, 52];

// Internal zero-based index. Separate up/down thresholds prevent hunting.
export function forwardGear(profile, speed, load, previous = 0) {
  const ratio = profile.gearing * (.88 + .22 * load);
  let gear = previous;
  while (gear < GEAR_LIMITS.length - 1 && speed > GEAR_LIMITS[gear] * ratio + .5) gear++;
  while (gear > 0 && speed < GEAR_LIMITS[gear - 1] * ratio - 1.4) gear--;
  return gear;
}

export function revBand(profile, speed, gear, load) {
  const band = Math.min(speed / (GEAR_LIMITS[gear] * profile.gearing), 1.12);
  return .76 * band + load * (28 - Math.min(12, speed * .62)) / profile.range;
}

// Run at the simulation rate for consistent transients on slower devices.
// This telemetry never goes into the network snapshot or garage save.
export function driveGears(v, input, h) {
  const profile = ROAD_ENGINES[v.kind];
  if (!profile) return;
  const sp = Math.abs(v.speed);
  const pedal = Number.isFinite(input.throttle) ? Math.max(-1, Math.min(1, input.throttle)) : 0;
  const load = v.wrecked || input.brake || input.handbrake || pedal * v.speed < -.05 ? 0 : Math.abs(pedal);
  const prev = typeof v.driveGear === 'number' ? v.driveGear - 1 : 0;
  const reverse = v.speed < -.1 || (pedal < -.12 && sp < .1 && !v.reverseHold);
  const gear = reverse ? 0 : forwardGear(profile, sp, load, prev);
  const changed = gear !== prev && typeof v.driveGear === 'number' && !reverse && sp > 3;
  v.shiftPulse = changed ? Math.sign(gear - prev) : (v.shiftPulse || 0) * Math.exp(-h * 15);
  v.driveGear = reverse ? 'R' : gear + 1;
  const staged = v.launchCharge || 0;
  const running = revBand(profile, sp, gear, load) - v.shiftPulse * .072 + (v.launchPull || 0) * .28;
  const desired = v.wrecked ? 0 : Math.min(1, Math.max(.10, .11 + .83 * running, .11 + .65 * staged));
  const lag = v.engineRate == null || sp < .1 && !staged && !load ? 1 : 1 - Math.exp(-h * 16);
  v.engineRate = (v.engineRate || 0) + (desired - (v.engineRate || 0)) * lag;
}
