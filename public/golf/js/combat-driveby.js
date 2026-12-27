// Drive-by rules, pure (no DOM, no three.js, no clock): who may shoot from which seat of which
// vehicle, the arc an occupant can cover, where the muzzle sits (out of the side window or
// through the windscreen), how much a moving car spoils accuracy, and the vehicle's own glass
// that the first shot out of each window breaks.
//
// Frames follow vehicle.js: heading h faces (sin h, -cos h); the right-hand side is
// (cos h, sin h); seat 0 is the driver, on the left.

import { isBike } from './bike-designs.js';
import { WEAPONS } from './combat.js';

const TAU = Math.PI * 2;
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/**
 * The rules. The driver keeps one hand on the wheel: a handgun or an SMG only, and an arc that
 * covers the windscreen and both side windows but not the back. Passengers use any firearm in any
 * direction. Nobody throws a grenade or swings a bat from a seat.
 */
export const DRIVEBY = Object.freeze({
  driverWeapons: Object.freeze(['pistol', 'revolver', 'smg']),
  driverArc: 1.92, // radians either side of straight ahead (about 110 degrees)
  passengerArc: Math.PI,
  pitch: Object.freeze([-0.55, 0.42]),
  // Aim error (radians) from a seat: base + per m/s of speed, aiming halves the base error.
  sway: Object.freeze({ driver: [0.03, 0.0011, 0.075], passenger: [0.014, 0.0006, 0.05] }),
  front: 0.42, // within this many radians of straight ahead, a shot goes through the windscreen
  shoulder: 0.58, // a seated adult's shoulder above the seat cushion (m)
  noGlass: Object.freeze(['cart']),
  never: Object.freeze(['heli']), // a pilot needs both hands
});

/** Whether an occupant in `seat` of a vehicle of `kind` may fire `weapon`; a reason when not. */
export function drivebyBlock(kind, seat, weapon) {
  const driver = !(seat > 0);
  if (!kind) return 'vehicle';
  if (driver && DRIVEBY.never.includes(kind)) return 'pilot';
  if (isBike(kind)) return 'both hands'; // the rider's are on the bars, the passenger's round the rider
  const w = WEAPONS[weapon];
  if (!w || w.melee || w.thrown) return 'unarmed';
  if (driver && !DRIVEBY.driverWeapons.includes(weapon)) return 'one-handed';
  return null;
}

/** A passenger's preference when the drawn weapon cannot be used from a seat. */
const PASSENGER_ORDER = ['compact', 'rifle', 'smg', 'shotgun', 'doublebarrel', 'pistol', 'revolver', 'rimfire', 'hunting', 'sniper'];

/**
 * The firearm to use from a seat: the selected one when the seat allows it, else the first
 * allowed weapon owned with rounds, else null.
 * @param {{weapon: string, owned: object, clip: object, ammo: object}} loadout
 */
export function drivebyWeapon(loadout, kind, seat) {
  if (!loadout) return null;
  if (!drivebyBlock(kind, seat, loadout.weapon)) return loadout.weapon;
  const list = seat > 0 ? PASSENGER_ORDER : DRIVEBY.driverWeapons;
  for (const w of list) {
    const rounds = (loadout.clip?.[w] ?? 0) + (loadout.ammo?.[WEAPONS[w]?.cal] ?? 0);
    if (loadout.owned?.[w] && rounds > 0 && !drivebyBlock(kind, seat, w)) return w;
  }
  return null;
}

/**
 * Clamp a wanted aim yaw to what the seat can cover. Returns the yaw used, the angle relative
 * to the vehicle's heading, the window it goes through ('left' | 'right' | 'front') and
 * whether it had to be clamped.
 */
export function drivebyAim(heading, yaw, seat = 0) {
  const arc = seat > 0 ? DRIVEBY.passengerArc : DRIVEBY.driverArc;
  const want = wrap(yaw - heading);
  const rel = clamp(want, -arc, arc);
  const side = Math.abs(rel) <= DRIVEBY.front ? 'front' : rel < 0 ? 'left' : 'right';
  return { yaw: wrap(heading + rel), rel, side, clamped: Math.abs(want - rel) > 1e-6 };
}

/** Grip to muzzle along the bore and bore height above the grip (armory-models.js ARMORY_POINTS). */
export const BARREL = Object.freeze({ pistol: [0.156, 0.027], shotgun: [0.598, 0.019], rifle: [0.585, 0.018], revolver: [0.161, 0.022],
  smg: [0.312, 0.022], compact: [0.43, 0.018], rimfire: [0.62, 0.02], hunting: [0.72, 0.022], sniper: [0.84, 0.022], doublebarrel: [0.74, 0.02] });

/** Pitch limits through a car window. */
export const drivebyPitch = (pitch) => clamp(pitch, DRIVEBY.pitch[0], DRIVEBY.pitch[1]);

/**
 * Aim error in radians from a seat at `speed` m/s, aiming or not.
 */
export function drivebySway(seat, speed, aiming) {
  const [base, perSpeed, most] = seat > 0 ? DRIVEBY.sway.passenger : DRIVEBY.sway.driver;
  return Math.min(most, base * (aiming ? 0.55 : 1) + perSpeed * Math.abs(Number.isFinite(speed) ? speed : 0));
}

/**
 * Where the muzzle and the window it fires through sit, in world space, for an occupant at
 * `seatAt` ([x, y, z] of the seat from vehicle.js seatPosition) aiming along `yaw`.
 * @param {{x: number, z: number, heading: number}} v
 * @param {{width: number}} spec the vehicle kind's dimensions
 * @returns {{muzzle: number[], glass: number[], side: string, hand: number[], shoulder: number[]}}
 */
export function drivebyMuzzle(v, spec, seatAt, yaw, pitch, side, weapon = 'pistol') {
  const h = v.heading;
  const fx = Math.sin(h), fz = -Math.cos(h);
  const rx = Math.cos(h), rz = Math.sin(h);
  // How far the seat sits right of the centre line, and the shooter's shoulder.
  const across = (seatAt[0] - v.x) * rx + (seatAt[2] - v.z) * rz;
  const half = (spec?.width ?? 1.8) / 2;
  const shoulder = [seatAt[0], seatAt[1] + DRIVEBY.shoulder, seatAt[2]];
  const cp = Math.cos(pitch);
  const a = [Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp];
  const lateral = a[0] * rx + a[2] * rz;
  const ahead = a[0] * fx + a[2] * fz;
  // Distance along the aim to the glass it leaves through.
  let toGlass;
  if (side === 'front') toGlass = 0.78 / Math.max(0.3, ahead);
  else toGlass = Math.abs((side === 'right' ? half : -half) - across) / Math.max(0.3, Math.abs(lateral));
  toGlass = Math.min(2.5, toGlass);
  // Out of one's own window the hand goes just past the glass; across the cabin or through the
  // windscreen it stays inside, at arm's length.
  const near = side !== 'front' && (side === 'right') === (across > 0);
  const reach = near ? Math.min(0.8, toGlass + 0.2) : Math.max(0.3, Math.min(0.6, toGlass - 0.25));
  const hand = [shoulder[0] + a[0] * reach, shoulder[1] + a[1] * reach, shoulder[2] + a[2] * reach];
  const [bore, rise] = BARREL[weapon] ?? BARREL.pistol;
  const muzzle = [hand[0] + a[0] * bore, hand[1] + rise + a[1] * bore, hand[2] + a[2] * bore];
  const glass = [shoulder[0] + a[0] * toGlass, shoulder[1] + a[1] * toGlass, shoulder[2] + a[2] * toGlass];
  return { muzzle, glass, side, hand, shoulder };
}

/**
 * Break a vehicle's own window for a shot out of `side`. Returns true the first time only.
 * Open cabins have nothing to break. The state lives on the vehicle as `v.glassBroken`.
 */
export function breakOwnGlass(v, kind, side) {
  if (!v || DRIVEBY.noGlass.includes(kind)) return false;
  const g = v.glassBroken ??= {};
  if (g[side]) return false;
  g[side] = true;
  return true;
}
