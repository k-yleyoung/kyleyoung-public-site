// Car theft rules (pure: no DOM, no three.js, no clock; randomness only through a passed rng).
// What a parked car's owner left it like (locked, unlocked, keys in it), whether it has an alarm, who rides in a
// traffic car, how a victim reacts, which cars can be jacked, where the thief stands, and the beats of each theft.
import { isBike, isPedalled } from './bike-designs.js';

/** Tuning, seconds and metres. */
export const THEFT = Object.freeze({
  jackSpeed: 2.6, // m/s: a car rolling faster than a brisk walk cannot be jacked
  reach: 2.4, // m from the body: close enough to start (the interact reach)
  hotwire: 1.35, // s of snappy arcade work under the column
  alarmSeconds: 28, // a tripped alarm sounds this long (it keeps going while the car is driven away)
  hornOn: 0.42, // horn and lamp pulse
  hornOff: 0.38,
  hotFor: 300, // s a reported car stays hot
  witnessRange: 32, // m: someone this close with a clear line sees the theft
  standOut: 0.48, // m outside the body where the thief stands at the door
  gunpointOut: 1.8, // m outside the body where a gunman stands, behind the door's swing
  handleBack: 0.12, // m behind the driver's seat: the door handle, at the door's back edge
  approachTimeout: 6,
});

/** The beats of each kind of theft: [phase, seconds]. Walking to the door comes first and is not timed. */
export const BEATS = Object.freeze({
  // A locked car: try the handle, look round, drive an elbow through the window, reach in for the lock.
  locked: Object.freeze([['handle', .32], ['look', .2], ['windup', .22], ['strike', .1], ['recoil', .18], ['reach', .34],
    ['open', .32], ['crouch', .2], ['hotwire', THEFT.hotwire], ['rise', .2], ['getin', .56], ['close', .28]]),
  unlocked: Object.freeze([['handle', .26], ['open', .32], ['crouch', .2], ['hotwire', THEFT.hotwire], ['rise', .2], ['getin', .56], ['close', .28]]),
  keys: Object.freeze([['handle', .26], ['open', .32], ['getin', .56], ['close', .28], ['ignition', .34]]),
  // Bodies whose doors cannot swing open yet (vehicles-view.js draws door swing for some kinds only): get in and
  // shut the door first, then hotwire from the driver's seat.
  lockedIn: Object.freeze([['handle', .32], ['look', .2], ['windup', .22], ['strike', .1], ['recoil', .18], ['reach', .34],
    ['open', .32], ['getin', .56], ['close', .28], ['hotwire', THEFT.hotwire], ['started', .25]]),
  unlockedIn: Object.freeze([['handle', .26], ['open', .32], ['getin', .56], ['close', .28], ['hotwire', THEFT.hotwire], ['started', .25]]),
  // Pull the driver out of a car stopped in traffic.
  jack: Object.freeze([['open', .24], ['grab', .22], ['yank', .26], ['getin', .56], ['close', .28]]),
  // A parked bike has no doors: kneel at the ignition, or just turn the key. A leg over it comes after (vehicle-boarding.js).
  bike: Object.freeze([['crouch', .25], ['hotwire', THEFT.hotwire], ['rise', .25]]),
  bikeKeys: Object.freeze([['handle', .32]]),
  // One with a rider on it: hauled off by the jacket, or off it with their hands up.
  bikeJack: Object.freeze([['grab', .3], ['yank', .3]]),
  bikeGunpoint: Object.freeze([['standoff', .55], ['surrender', 1.1], ['walkin', 0]]),
  // A gun drawn: they get out themselves with their hands up.
  gunpoint: Object.freeze([['standoff', .55], ['surrender', 1.1], ['walkin', 0], ['getin', .56], ['close', .28]]),
});

/**
 * The last beat a movement key can still call off; after it the thief is committed. A carjacking is committed once
 * the thief reaches the car (the traffic car has stopped for them): only the walk up can be called off.
 */
export const COMMIT = Object.freeze({ locked: 'rise', unlocked: 'rise', lockedIn: 'open', unlockedIn: 'open', keys: 'open', bike: 'rise', bikeKeys: 'handle', jack: null, gunpoint: null, bikeJack: null, bikeGunpoint: null });

const TAU = Math.PI * 2;
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const finite = (v) => typeof v === 'number' && Number.isFinite(v);

/** FNV-1a over a string or number, as an unsigned 32-bit integer. */
export function hash32(value) {
  const s = String(value);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
  return h >>> 0;
}

/** A stable number in [0, 1) for an id and a purpose. */
export function unit(id, salt = '') { return hash32(`${id}|${salt}`) / 4294967296; }

/**
 * How the owner left a parked car. Most are locked; some are not; a few have the keys in them (on the seat, in the
 * cup holder, under the visor), more often in a rural driveway. Police cruisers are always locked.
 * @param {string} id vehicle id
 * @param {{kind?: string, driveway?: boolean, rural?: boolean}} [where]
 * @returns {'locked'|'unlocked'|'keys'}
 */
export function parkedLock(id, { kind = 'car', driveway = false, rural = false } = {}) {
  if (kind === 'police') return 'locked';
  if (kind === 'cart') return 'keys';
  if (isPedalled(kind)) return 'keys'; // leant against a wall, no lock on it
  if (isBike(kind)) return unit(id, 'lock') < (rural ? .3 : .1) ? 'keys' : 'locked';
  const u = unit(id, 'lock');
  const keys = rural ? .2 : driveway ? .07 : .035;
  const open = rural ? .3 : driveway ? .16 : .11;
  if (u < keys) return 'keys';
  if (u < keys + open) return 'unlocked';
  return 'locked';
}

/** Whether a car has an alarm: newer and sportier cars mostly do, old work trucks rarely. */
export function hasAlarm(id, kind = 'car') {
  const share = { police: 1, coupe: .9, roadster: .85, rally: .75, suv: .62, car: .55, pickup: .38, truck: .25, cart: 0, heli: 0 }[kind] ?? (isPedalled(kind) ? 0 : isBike(kind) ? .3 : .5);
  return unit(id, 'alarm') < share;
}

/**
 * Does this act set the alarm off? Breaking glass always does on a car with one; tampering with the ignition
 * sometimes does even when the door was open.
 * @param {'smash'|'hotwire'|'open'} act
 */
export function alarmTrips(id, kind, act) {
  if (!hasAlarm(id, kind)) return false;
  if (act === 'smash') return true;
  if (act === 'hotwire') return unit(id, 'tamper') < .45;
  return false;
}

/**
 * Who rides in a traffic car: the driver's look and 0..3 passengers (most drive alone).
 * Looks are palette indices sized by `sizes` (peds.js LOOK_SIZES).
 * @param {number|string} id traffic car id
 * @param {number[]} sizes
 * @param {number} [seats]
 * @returns {{driver: number[], passengers: number[][]}}
 */
export function occupants(id, sizes, seats = 4) {
  const look = (k) => sizes.map((n, i) => Math.floor(unit(id, `look${k}.${i}`) * n));
  const u = unit(id, 'riders');
  const count = Math.min(Math.max(0, seats - 1), u < .64 ? 0 : u < .88 ? 1 : u < .97 ? 2 : 3);
  return { driver: look(0), passengers: Array.from({ length: count }, (_, k) => look(k + 1)) };
}

/**
 * How someone robbed of their car reacts, as a peds.js victimOfCrime `react`. At gunpoint nobody fights:
 * they square up only long enough for the gun to keep their hands up ('confront'), then run.
 * @param {number|string} id
 * @param {{gunpoint?: boolean, passenger?: boolean}} [how]
 * @returns {'flee'|'cower'|'call'|'confront'}
 */
export function victimReaction(id, { gunpoint = false, passenger = false } = {}) {
  const u = unit(id, passenger ? 'rider-react' : 'react');
  if (gunpoint) return passenger ? (u < .5 ? 'flee' : 'cower') : 'confront';
  if (passenger) return u < .62 ? 'flee' : u < .82 ? 'call' : 'cower';
  return u < .24 ? 'confront' : u < .58 ? 'call' : u < .68 ? 'cower' : 'flee';
}

/** Whether a car rolling at `speed` m/s can be jacked. */
export function canJack(speed) { return Math.abs(finite(speed) ? speed : 0) <= THEFT.jackSpeed; }

/** Which kind of theft a car calls for, or null for a plain get-in (carts, helicopters, own and borrowed cars). */
export function theftKind({ id, kind, traffic = false, lock = 'locked', broken = false, armed = false }) {
  if (kind === 'heli' || kind === 'cart') return null;
  if (traffic) return armed ? 'gunpoint' : 'jack';
  if (isBike(kind)) return lock === 'keys' ? 'keys' : 'unlocked';
  if (broken) return 'unlocked'; // a window already gone: the door opens from inside
  return lock === 'keys' ? 'keys' : lock === 'unlocked' ? 'unlocked' : 'locked';
}

/** World point at `along` metres forward and `lateral` metres right of a vehicle's centre. */
export function carWorld(v, along, lateral) {
  const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
  return [v.x + fx * along - fz * lateral, v.z + fz * along + fx * lateral];
}

/** A world point in a vehicle's frame: [along (forward), lateral (right)]. */
export function carLocal(v, x, z) {
  const dx = x - v.x, dz = z - v.z;
  const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
  return [dx * fx + dz * fz, -dx * fz + dz * fx];
}

/** Heading that looks from (x, z) toward (tx, tz) (0 = north/-z, +pi/2 = east/+x). */
export function headingTo(x, z, tx, tz) { return Math.atan2(tx - x, -(tz - z)); }

/**
 * Where the thief stands for a door, facing it: at the handle by the door's back edge, just behind the seat
 * (`seatAlong`, vehicle.js SEATS), clear of the door as it swings out from its front hinge. Side -1 is the driver's.
 * @param {{x:number, z:number, heading:number}} v
 * @param {{width:number, length:number}} spec
 * @param {{side?: -1|1, seatAlong?: number, out?: number, along?: number}} [o]
 * @returns {[number, number, number]} x, z, heading
 */
export function standPoint(v, spec, { side = -1, seatAlong = 0.1, out = THEFT.standOut, along = null } = {}) {
  const a = along ?? seatAlong - THEFT.handleBack;
  const c = side * (spec.width / 2 + out);
  const [x, z] = carWorld(v, a, c);
  return [x, z, wrap(v.heading + (side < 0 ? Math.PI / 2 : -Math.PI / 2))];
}

/**
 * Waypoints from a person at (x, z) to a stand point beside the car, going round the nearer end of the body
 * instead of through it.
 * @returns {Array<[number, number]>} the last entry is the stand point
 */
export function approachPath(v, spec, x, z, [tx, tz]) {
  const [a, c] = carLocal(v, x, z);
  const [ta, tc] = carLocal(v, tx, tz);
  const halfL = spec.length / 2, halfW = spec.width / 2;
  const out = [];
  if (Math.sign(c) !== Math.sign(tc) && Math.abs(c) > halfW * .5) {
    const end = Math.sign(a || 1) * (halfL + .85);
    const lane = halfW + .7;
    if (Math.abs(a) < halfL + .5) out.push(carWorld(v, end, Math.sign(c) * lane));
    out.push(carWorld(v, end, Math.sign(tc) * lane));
  }
  out.push([tx, tz]);
  return out;
}

/** Movement intent (forward, strafe; see avatar.js moveFromInput) that walks along world direction (dx, dz) for camera yaw. */
export function walkIntent(dx, dz, yaw) {
  const l = Math.hypot(dx, dz) || 1;
  const x = dx / l, z = dz / l, s = Math.sin(yaw), c = Math.cos(yaw);
  return { forward: x * s - z * c, strafe: x * c + z * s };
}

/** Rural when few buildings stand within 150 m (farms and acreages outside town). */
export function isRural(buildingsWithin150m) { return buildingsWithin150m < 14; }

/**
 * The phase and its progress at `t` seconds into a list of beats.
 * @param {ReadonlyArray<[string, number]>} beats
 * @param {number} t
 * @returns {{phase: string|null, index: number, k: number, start: number}} phase null once every beat is done
 */
export function beatAt(beats, t) {
  let start = 0;
  for (let i = 0; i < beats.length; i++) {
    const [phase, d] = beats[i];
    if (t < start + d || (d === 0 && t <= start)) return { phase, index: i, k: d > 0 ? (t - start) / d : 0, start };
    start += d;
  }
  return { phase: null, index: beats.length, k: 1, start };
}

/** Seconds from the start to the beginning of `phase`, or -1 if the beats have no such phase. */
export function beatStart(beats, phase) {
  let t = 0;
  for (const [p, d] of beats) { if (p === phase) return t; t += d; }
  return -1;
}

/** The beats for a kind of theft on a body that can (`doors`) or cannot swing its doors open, or on a bike. */
export function plan(kind, doors = true, bike = false) {
  if (bike) return { keys: 'bikeKeys', jack: 'bikeJack', gunpoint: 'bikeGunpoint' }[kind] ?? 'bike';
  return !doors && (kind === 'locked' || kind === 'unlocked') ? kind + 'In' : kind;
}

/** Whether a movement key may still call off the theft during `phase` (kind: a BEATS key, see plan()). */
export function cancellable(kind, phase) {
  const beats = BEATS[kind];
  if (!beats || phase == null) return false;
  if (phase === 'approach') return true;
  if (COMMIT[kind] == null) return false;
  const last = beats.findIndex(([p]) => p === COMMIT[kind]);
  const at = beats.findIndex(([p]) => p === phase);
  return at >= 0 && at <= last;
}

/**
 * Alarm pulse at `t` seconds after it tripped: horn and lamps on together, or null when it has stopped.
 * @returns {{horn: boolean, lamps: boolean}|null}
 */
export function alarmPulse(t, seconds = THEFT.alarmSeconds) {
  if (!(t >= 0) || t > seconds) return null;
  const period = THEFT.hornOn + THEFT.hornOff;
  const on = (t % period) < THEFT.hornOn;
  return { horn: on, lamps: on };
}

/**
 * Report severity for the police (1 minor .. 3 serious): a parked car 1, a carjacking 2, at gunpoint 3.
 * Seen by many people or a police officer, it goes up by one (at most 3).
 */
export function severity(kind, { witnesses = 0, police = false } = {}) {
  const base = kind === 'gunpoint' ? 3 : kind === 'jack' ? 2 : 1;
  return Math.min(3, base + (police || witnesses >= 4 ? 1 : 0));
}

/**
 * Hot cars: a reported stolen car stays hot for THEFT.hotFor seconds; police who see it react.
 * Pure bookkeeping over a Map id -> {until, reportedAt}.
 */
export class HotList {
  constructor() { this.cars = new Map(); }
  mark(id, now, seconds = THEFT.hotFor) {
    const was = this.cars.get(id);
    this.cars.set(id, { until: now + seconds, reportedAt: was?.reportedAt ?? now, spotted: was?.spotted ?? -Infinity });
  }
  isHot(id, now) { const e = this.cars.get(id); return !!e && now < e.until; }
  /** True at most once per `every` seconds per car: a sighting worth reporting. */
  spot(id, now, every = 25) {
    const e = this.cars.get(id);
    if (!e || now >= e.until || now - e.spotted < every) return false;
    e.spotted = now;
    e.until = Math.max(e.until, now + 120);
    return true;
  }
  prune(now) { for (const [id, e] of this.cars) if (now >= e.until) this.cars.delete(id); }
}

/**
 * How the owner of a driveway car takes it when they run out to the alarm, by the car's id:
 * - 'fighter' runs at the thief and throws punches until the car is gone, they are knocked down or they have landed a
 *   few; then phones it in.
 * - 'chaser' runs after the thief, shoves once and stops to phone it in.
 * - 'caller' stays on the porch and phones it in.
 * - 'timid' looks, then backs off and phones it in from somewhere safe.
 */
export const OWNER = Object.freeze({
  temper: Object.freeze([['fighter', 0.18], ['chaser', 0.2], ['caller', 0.36], ['timid', 0.26]]),
  // How those who come after the thief fight (combat-foes.js start): a fighter for longer, a chaser until they land one.
  fight: Object.freeze({ fighter: Object.freeze({ nerve: 0.7, skill: 0.5, punches: 4 }), chaser: Object.freeze({ nerve: 0.45, skill: 0.25, punches: 1 }) }),
});

export function ownerTemper(id) {
  let u = unit(id, 'temper');
  for (const [t, w] of OWNER.temper) { if (u < w) return t; u -= w; }
  return 'caller';
}
