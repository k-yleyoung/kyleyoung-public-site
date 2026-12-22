// Traffic drivers: temperament, reaction time, and what a driver does after a crash. Pure: no DOM, no three.js and no
// randomness. Times come from the traffic clock and every choice hashes the car's id, so a seeded run of traffic.js
// stays repeatable and nothing here adds to its network snapshot.
import { hypot } from './object-shape.js';

const LOOK_SIZES = [6, 10, 8, 7]; // pedestrian palette sizes [skin, top, bottom, hair], as peds.js LOOK_SIZES
const WALK = 1.35; // m/s
const RUN = 3.9;
const FLEE_GONE = 55; // a fleeing driver is out of the scene this far from where they started

/**
 * How a driver drives. `speed` scales their preferred share of the limit, `accel` and `comfort` are everyday
 * acceleration and braking (m/s²), `headway` the time gap kept to the car ahead and `standstill` the gap when stopped
 * (m), `bend` the sideways acceleration taken in bends (m/s²), `reaction` the perception-reaction time to a sudden
 * hazard (s), `stopPause` how long they stop at a stop sign and `rollSpeed` the speed that still counts as stopped
 * (a rolling stop), `patience` seconds blocked before honking, `amber` how readily they brake for an amber light
 * (below 1 runs it more often). The normal driver keeps the original traffic constants.
 */
export const TEMPERS = Object.freeze({
  cautious: Object.freeze({ name: 'cautious', speed: 0.93, accel: 1.3, comfort: 2.1, headway: 2.1, standstill: 3, bend: 2.4,
    reaction: 1.0, stopPause: 1.5, rollSpeed: 0.06, patience: 12, amber: 1.3, distracted: 0 }),
  normal: Object.freeze({ name: 'normal', speed: 1, accel: 1.6, comfort: 2.5, headway: 1.5, standstill: 2.5, bend: 2.8,
    reaction: 1.15, stopPause: 0.8, rollSpeed: 0.06, patience: 6, amber: 1, distracted: 0.5 }),
  aggressive: Object.freeze({ name: 'aggressive', speed: 1.12, accel: 2.3, comfort: 3.2, headway: 0.8, standstill: 1.8,
    bend: 3.5, reaction: 0.85, stopPause: 0.25, rollSpeed: 1.6, patience: 2.5, amber: 0.75, distracted: 0.3 }),
});

/**
 * Per class: health (as vehicle.js), emergency braking and peak tyre grip (m/s²). Traffic stays a lane follower, but
 * hard stops and swerves are bounded by what that vehicle's brakes and tyres can do.
 */
export const CLASS = Object.freeze({
  car: Object.freeze({ health: 100, brake: 9, grip: 10 }),
  suv: Object.freeze({ health: 120, brake: 8.5, grip: 9 }),
  pickup: Object.freeze({ health: 130, brake: 8, grip: 8.5 }),
  truck: Object.freeze({ health: 300, brake: 6, grip: 7 }),
  coupe: Object.freeze({ health: 95, brake: 11.2, grip: 12.4 }),
  rally: Object.freeze({ health: 112, brake: 10, grip: 11 }),
});

/** A well-mixed value in [0, 1) from a car id and a salt. */
export function idHash(id, salt = 0) {
  let h = (Math.imul((id | 0) ^ 0x5bd1e995, 0x9e3779b1) + Math.imul(salt + 1, 0x85ebca77)) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39) >>> 0;
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** About a fifth of drivers are cautious, a fifth aggressive (speeding, tailgating, rolling stops). */
export function temperOf(id) {
  const u = idHash(id, 1);
  return u < 0.22 ? TEMPERS.cautious : u < 0.8 ? TEMPERS.normal : TEMPERS.aggressive;
}

/**
 * Perception-reaction time at a moment: about a second, longer for a few seconds in every 45 while a driver who
 * gets distracted looks at the radio or a phone.
 */
export function reactionTime(car, clock) {
  const t = car.temperament ?? temperOf(car.id);
  if (t.distracted && idHash(car.id, 2) < t.distracted) {
    const phase = (clock + idHash(car.id, 3) * 45) % 45;
    if (phase < 3) return t.reaction + 0.7;
  }
  return t.reaction;
}

/** A driver's clothes and hair, as a pedestrian look [skin, top, bottom, hair]. */
export function lookOf(id) {
  return LOOK_SIZES.map((n, k) => Math.floor(idHash(id, 10 + k) * n));
}

// ---------- after a crash ----------

const fwd = (h) => [Math.sin(h), -Math.cos(h)];
const right = (h) => [Math.cos(h), Math.sin(h)];

/** Where a driver stands by their door: beside the front seat on the left. */
export function doorPoint(car, side = -1) {
  const [fx, fz] = fwd(car.heading), [rx, rz] = right(car.heading);
  const out = side * (car.width / 2 + 0.45), along = car.length * 0.08;
  return [car.x + fx * along + rx * out, car.z + fz * along + rz * out];
}

/** Where the car was hit, from its last damage (vehicle-impact.js lastHit), else its nearest corner to the culprit. */
function damagePoint(car, culprit) {
  const [fx, fz] = fwd(car.heading), [rx, rz] = right(car.heading);
  let x = 0, z = 0;
  if (car.lastHit) { x = car.lastHit.x; z = car.lastHit.z; }
  else if (culprit) {
    const dx = culprit.x - car.x, dz = culprit.z - car.z;
    z = Math.max(-car.length / 2, Math.min(car.length / 2, dx * fx + dz * fz));
    x = Math.max(-car.width / 2, Math.min(car.width / 2, dx * rx + dz * rz));
  }
  // Stand just outside the panel.
  const ax = Math.abs(x) / (car.width / 2), az = Math.abs(z) / (car.length / 2);
  const outX = ax >= az ? Math.sign(x || 1) * (car.width / 2 + 0.55) : x;
  const outZ = ax >= az ? z : Math.sign(z || 1) * (car.length / 2 + 0.55);
  return [car.x + fx * outZ + rx * outX, car.z + fz * outZ + rz * outX];
}

/**
 * Begin a driver's response to being hit.
 * @param {object} car a traffic car
 * @param {number} clock traffic time (s)
 * @param {{loss:number, impact:number, culprit?:{x:number,z:number,armed?:boolean}|null}} hit share of health lost,
 *   closing speed (m/s) and who did it (the nearest player, if any)
 */
export function startIncident(car, clock, { loss = 0, impact = 0, culprit = null } = {}) {
  const t = car.temperament ?? temperOf(car.id);
  const broken = car.wrecked || (Number.isFinite(car.health) && Number.isFinite(car.maxHealth) && car.health < 0.4 * car.maxHealth);
  const severity = broken ? 'severe' : loss > 0.04 || impact > 5 ? 'moderate' : 'minor';
  const u = idHash(car.id, 20 + Math.floor(clock));
  let plan;
  if (culprit?.armed && severity !== 'severe') plan = t.name === 'aggressive' ? 'speed-off' : 'flee';
  else if (severity === 'minor') plan = t.name === 'cautious' ? 'check' : 'honk';
  else if (severity === 'severe') plan = 'disabled';
  else if (t.name === 'aggressive' || (t.name === 'normal' && u < 0.55)) plan = culprit ? 'argue' : 'call';
  else plan = u < 0.15 ? 'drive-off' : 'call';
  const shaken = plan === 'speed-off' ? 0.3 : 1.2 + 1.3 * idHash(car.id, 21);
  car.incident = { plan, severity, phase: 'shaken', since: clock, until: clock + shaken,
    culprit: culprit ? { x: culprit.x, z: culprit.z, armed: !!culprit.armed, id: culprit.id } : null };
  car.disabled = plan !== 'honk' && plan !== 'speed-off';
  return car.incident;
}

function walkTo(d, x, z, speed, h) {
  const dx = x - d.x, dz = z - d.z, l = hypot(dx, dz);
  if (l < 0.05) { d.speed = 0; return true; }
  const step = Math.min(l, speed * h);
  d.x += dx / l * step;
  d.z += dz / l * step;
  d.heading = Math.atan2(dx, -dz);
  d.speed = speed;
  return l - step < 0.05;
}

function face(d, x, z) {
  if (hypot(x - d.x, z - d.z) > 0.05) d.heading = Math.atan2(x - d.x, -(z - d.z));
}

function nearestPlayer(players, x, z, range) {
  let best = null, bestD = range;
  for (const p of players ?? []) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
    const d = hypot(p.x - x, p.z - z);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/**
 * Advance a car's incident. The traffic keeps the car where the result says.
 * @param {object} car
 * @param {number} h seconds
 * @param {number} clock traffic time
 * @param {{players?:object[], emit:(type:string, extra?:object)=>void, aside:number, seen?:(x:number, z:number)=>boolean}} ctx
 *   seen: whether someone could see that spot (a fleeing driver only leaves out of sight); aside: how far right
 *   the car can pull over where it is (m)
 * @returns {{hold:boolean, aside:number, crawl:number, done:boolean, remove:boolean}} hold: stay stopped; aside:
 *   sideways target (m, + right) while pulling over; crawl: speed cap while pulling over; done: drive on; remove:
 *   the car can be cleared away (abandoned or towed once nobody is near)
 */
export function stepIncident(car, h, clock, ctx) {
  const inc = car.incident;
  const out = { hold: true, aside: 0, crawl: 0, done: false, remove: false };
  if (!inc) { out.hold = false; out.done = true; return out; }
  const t = car.temperament ?? temperOf(car.id);
  const kerbAside = ctx.aside;
  const drivable = !car.wrecked;
  const d = car.driver;
  const at = clock - inc.since;
  switch (inc.phase) {
    case 'shaken':
      if (clock < inc.until) break;
      if (inc.plan === 'honk' || inc.plan === 'check') {
        if (t.name !== 'cautious') ctx.emit('horn', { brief: false });
        if (t.name === 'aggressive') ctx.emit('flash');
        inc.phase = 'resume';
        inc.until = clock + (inc.plan === 'check' ? 2.5 : 0.3);
      } else if (inc.plan === 'speed-off') {
        ctx.emit('horn', { brief: false });
        inc.phase = 'resume';
        inc.until = clock;
        car._fleeUntil = clock + 25;
      } else if (inc.plan === 'drive-off') {
        inc.phase = 'resume';
        inc.until = clock + 0.5;
      } else if (drivable && (inc.plan === 'disabled' || inc.plan === 'call' || inc.plan === 'argue')) {
        inc.phase = 'aside';
        inc.until = clock + 9;
      } else {
        inc.phase = 'exit';
        inc.until = clock + 0.9;
      }
      break;
    case 'aside':
      out.aside = kerbAside;
      out.crawl = 2;
      if (Math.abs((car._shift || 0) - kerbAside) < 0.12 || clock > inc.until) {
        inc.phase = 'exit';
        inc.until = clock + 0.9;
        car._parked = true;
      }
      break;
    case 'exit': {
      out.aside = car._parked ? kerbAside : 0;
      if (clock < inc.until) break;
      const [x, z] = doorPoint(car);
      car.driver = { id: `driver:${car.id}`, carId: car.id, x, z, heading: car.heading - Math.PI / 2, anim: 'idle',
        look: lookOf(car.id), speed: 0, temper: t.name };
      ctx.emit('driver-out');
      inc.phase = inc.plan === 'flee' ? 'flee' : 'inspect-walk';
      if (inc.plan === 'flee') {
        car.abandoned = true;
        ctx.emit('flee');
        inc.fleeFrom = [x, z];
      }
      break;
    }
    case 'inspect-walk': {
      out.aside = car._parked ? kerbAside : 0;
      const [x, z] = damagePoint(car, inc.culprit);
      d.anim = 'walk';
      if (walkTo(d, x, z, WALK, h)) {
        face(d, car.x, car.z);
        d.anim = 'kneel';
        inc.phase = 'inspect';
        inc.until = clock + 2.5 + 2 * idHash(car.id, 22);
      }
      break;
    }
    case 'inspect': {
      out.aside = car._parked ? kerbAside : 0;
      d.speed = 0;
      if (clock < inc.until) break;
      const culprit = nearestPlayer(ctx.players, car.x, car.z, 40);
      if (culprit?.armed) {
        inc.phase = 'flee';
        inc.fleeFrom = [d.x, d.z];
        car.abandoned = true;
        ctx.emit('flee');
      } else if (inc.plan === 'argue' && culprit) {
        inc.phase = 'argue';
        inc.until = clock + hypot(culprit.x - d.x, culprit.z - d.z) / (WALK * 1.2) + (t.name === 'aggressive' ? 12 : 8);
      } else if (inc.plan === 'disabled') {
        inc.phase = 'wait';
        d.anim = 'phone-call';
      } else {
        inc.phase = 'call';
        d.anim = 'phone-call';
        inc.until = clock + 5 + 4 * idHash(car.id, 23);
      }
      break;
    }
    case 'argue': {
      out.aside = car._parked ? kerbAside : 0;
      const p = nearestPlayer(ctx.players, d.x, d.z, 45);
      if (!p || clock > inc.until) { inc.phase = 'return'; break; }
      if (p.armed) { inc.phase = 'flee'; inc.fleeFrom = [d.x, d.z]; car.abandoned = true; ctx.emit('flee'); break; }
      const gap = hypot(p.x - d.x, p.z - d.z);
      if (gap > 1.9) {
        d.anim = 'walk';
        walkTo(d, p.x - (p.x - d.x) / gap * 1.8, p.z - (p.z - d.z) / gap * 1.8, WALK * 1.2, h);
      } else {
        d.anim = 'chat';
        d.speed = 0;
        face(d, p.x, p.z);
      }
      break;
    }
    case 'call':
      out.aside = car._parked ? kerbAside : 0;
      d.speed = 0;
      if (clock > inc.until) inc.phase = 'return';
      break;
    case 'return': {
      out.aside = car._parked ? kerbAside : 0;
      const [x, z] = doorPoint(car);
      d.anim = 'walk';
      if (walkTo(d, x, z, WALK, h)) {
        if (!drivable || (Number.isFinite(car.health) && car.health < 0.4 * car.maxHealth)) {
          inc.phase = 'wait';
          d.anim = 'phone-call';
          break;
        }
        car.driver = null;
        ctx.emit('driver-in');
        inc.phase = 'resume';
        inc.until = clock + 1.5;
      }
      break;
    }
    case 'wait':
      // A broken car stays with its hazards on; the driver waits beside it.
      out.aside = car._parked ? kerbAside : 0;
      if (d) {
        const [x, z] = doorPoint(car, -1);
        d.anim = hypot(x - d.x, z - d.z) > 2.5 ? 'walk' : 'phone-call';
        if (d.anim === 'walk') walkTo(d, x, z, WALK, h); else d.speed = 0;
      }
      out.remove = at > 150;
      break;
    case 'flee': {
      out.aside = car._parked ? kerbAside : 0;
      if (d) {
        const from = inc.culprit ?? { x: car.x, z: car.z };
        const dx = d.x - from.x, dz = d.z - from.z, l = hypot(dx, dz) || 1;
        d.anim = 'flee';
        walkTo(d, d.x + dx / l * 5, d.z + dz / l * 5, RUN, h);
        // Out of the scene once out of everyone's sight (ctx.seen), or well down the street.
        const ran = hypot(d.x - inc.fleeFrom[0], d.z - inc.fleeFrom[1]);
        if (ran > FLEE_GONE && (ran > FLEE_GONE * 2.5 || !ctx.seen?.(d.x, d.z))) car.driver = null;
      }
      out.remove = !car.driver && at > 60;
      break;
    }
    case 'resume':
      out.aside = car._parked ? kerbAside : 0;
      if (clock < inc.until) break;
      car.incident = null;
      car.disabled = false;
      car._parked = false;
      out.hold = false;
      out.done = true;
      out.aside = 0;
      // A damaged car drives on gently.
      if (Number.isFinite(car.health) && Number.isFinite(car.maxHealth) && car.health < 0.75 * car.maxHealth) car._limp = true;
      break;
    default:
      car.incident = null;
      out.hold = false;
      out.done = true;
  }
  return out;
}
