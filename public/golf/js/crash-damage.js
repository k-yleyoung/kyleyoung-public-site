// What a hard crash does to a car beyond dents and lamps (vehicle-impact.js): glass goes, the hardest blows near a
// corner take the wheel off, and a bent front end is felt in the steering and a hurt engine in the pull. Pure state on
// the vehicle; vehicle.js drives with it, vehicles-view.js draws it. A repair (full health) puts all of it right.
export const CRASH = Object.freeze({
  // Speed change (m/s) that breaks the windscreen, the rear window and the windows of the struck side, and the one
  // from the front that takes the front door windows too.
  screen: 9.5, rear: 8.5, side: 6.5, all: 16,
  // ...and the one that takes a wheel off, from the side or a corner, within `reach` m of the wheel along the car.
  // It is meant to be rare: a pole that catches one corner at 60 mph or more, not a slide into one at 35.
  wheel: 16, reach: 0.75,
  // Traffic only loses a wheel when it is not going to drive on (share of its health left).
  stranded: 0.4,
  // Steering: pull to the bent side and lost lock at a crushed front; from `bent` to `crushed` (share of the panel).
  bent: 0.08, crushed: 0.7, pull: 0.22, lock: 0.24,
  // Pull of the engine left at no health; it falls from `sick` on.
  sick: 0.5, power: 0.62,
});

/** Deflation of a wheel that is not there any more (a flat is 1): the corner stands on its hub. */
export const WHEEL_GONE = 2.2;
export const wheelsGone = (v) => { let n = 0; if (v?.deflation) for (const d of v.deflation) if (d > 1) n++; return n; };
export const WHEEL_NAMES = Object.freeze(['Front left', 'Front right', 'Rear left', 'Rear right']);

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Break panes: true the first time. `glassBroken` may be a bit mask from elsewhere, which is left alone. */
function smash(v, ...panes) {
  if (v.glassBroken !== undefined && (typeof v.glassBroken !== 'object' || Array.isArray(v.glassBroken))) return false;
  const g = v.glassBroken ??= {};
  let any = false;
  for (const p of panes) if (!g[p]) { g[p] = true; any = true; }
  return any;
}

/** How many panes are out. */
export const panesGone = (v) => { let n = 0; const g = v?.glassBroken; if (g && typeof g === 'object') for (const k in g) if (g[k]) n++; return n; };

/**
 * A blow that has just been taken off the car's health.
 * @param {object} v the vehicle @param {object} spec its VEHICLES entry
 * @param {number} along contact, m forward of the middle @param {number} across m to the right
 * @param {number} absorbed speed change, m/s @param {number} endOn how much of it came along the car (0..1)
 */
export function crashParts(v, spec, along, across, absorbed, endOn) {
  if (spec.cart || spec.bike || spec.openCabin || spec.tracked || spec.power || v.kind === 'heli' || !(absorbed > CRASH.side)) return;
  const right = across > 0, front = along > 0;
  if (endOn > .7) {
    if (front && absorbed > CRASH.screen) smash(v, 'front');
    if (!front && absorbed > CRASH.rear) smash(v, 'rear');
    if (absorbed > CRASH.all) smash(v, 'left', 'right');
  } else smash(v, along > -.3 ? (right ? 'right' : 'left') : (right ? 'rearRight' : 'rearLeft'));
  if (absorbed < CRASH.wheel || Math.abs(across) < .2 * spec.width) return;
  if (Number.isFinite(v.lane) && v.health > CRASH.stranded * (v.maxHealth ?? spec.health ?? 100)) return;
  // A corner struck at the bumper is pushed back into its wheel; a blow to the flank has to land on one.
  if (endOn <= .7 && Math.abs(Math.abs(along) - spec.wheelbase / 2) > CRASH.reach) return;
  loseWheel(v, (front ? 0 : 2) + (right ? 1 : 0));
}

/** Take a wheel off (WHEELS order in vehicle.js). */
export function loseWheel(v, i) {
  const d = v.deflation ??= [0, 0, 0, 0];
  v.punctured ??= [false, false, false, false];
  if (d[i] > 1) return false;
  d[i] = WHEEL_GONE;
  v.punctured[i] = true;
  return true;
}

/** The glass that goes when a car comes down on a side (0 right, 2 left) or its roof (1). */
export function rollGlass(v, spec, face) {
  if (spec.openCabin || spec.power) return;
  if (face === 1) smash(v, 'front', 'rear');
  else if (face === 0) smash(v, 'right', 'rearRight');
  else if (face === 2) smash(v, 'left', 'rearLeft');
}

const WEAR = { pull: 0, lock: 1, power: 1 };

/** What the damage does to the driving (reused): `pull` in steering input, `lock` and `power` as shares. Null when sound. */
export function wear(v, spec) {
  const share = clamp((v.health ?? 100) / (spec.health ?? 100), 0, 1), zones = v.damageZone;
  if (share >= 1 || v.wrecked) return null;
  const front = zones ? clamp((zones.front - CRASH.bent) / (CRASH.crushed - CRASH.bent), 0, 1) : 0;
  // To the side the front was struck on; a square blow leaves it straight, only stiffer.
  const hit = v.lastHit, side = zones ? clamp((zones.right || 0) - (zones.left || 0) + (hit?.side === 'front' ? hit.x / (.5 * spec.width) * .8 : 0), -1, 1) : 0;
  WEAR.pull = CRASH.pull * front * side;
  WEAR.lock = 1 - CRASH.lock * front;
  WEAR.power = share < CRASH.sick ? CRASH.power + (1 - CRASH.power) * share / CRASH.sick : 1;
  return WEAR;
}
