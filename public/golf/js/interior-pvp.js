// Players fighting each other inside a building. The shooter's client resolves its rounds and swings
// against the other players it draws there (interior-guests.js) and reports each hit as a claim
// ('in-fire' / 'in-blow' `v` rows, interior-wire.js); the struck player's own client checks the claim
// here before any damage, the way roam-combat.js acceptRemoteHit checks hits outdoors:
// - a shot: the point struck was on my body as the shooter saw it (lag allowed), within the gun's
//   range of the muzzle, with nothing solid between, the shooter at the muzzle, no more rounds than
//   the gun could fire since their last report, and no more damage than those rounds can do;
// - a blow: I was within the weapon's reach of where they stood, inside its swing, with nothing
//   solid between, and no more damage than the weapon does.
// Who may be hurt at all (never a golfer in a round, never at a school) is decided by the caller
// with combat.js canDamage. Pure: no DOM, no three.js, no clock.

export const PVP = Object.freeze({
  reach: 1.6, // metres between where the shooter saw me and where I am (latency)
  low: 0.35, // below my feet
  high: 2.15, // above my feet
  muzzle: 2.2, // shooter's place to their muzzle
  head: 1.8, // a head shot's damage, as the shooter's own (interior-fray.js)
  legs: 0.7,
  slack: 0.5, // rounding on the wire
  burst: 0.5, // seconds of fire one report may carry
  blowSlack: 1.1, // metres a swing may reach past the weapon's range (latency, body radius)
  coneSlack: 0.35, // radians past the weapon's swing
  height: 1.74, // a standing body
});

const finite = (...v) => v.every(Number.isFinite);

/** Which part a point at this height strikes on a standing body whose feet are at `y`. */
export function partAt(y, pointY, h = PVP.height) {
  const rel = (pointY - y) / Math.max(0.3, h);
  return rel > 0.86 ? 'head' : rel > 0.5 ? 'torso' : 'legs';
}

/** Damage scale of a body part (the shooter's own scale, interior-fray.js onFire). */
export function partScale(part) {
  return part === 'head' ? PVP.head : part === 'legs' ? PVP.legs : 1;
}

/**
 * A shot another player reports hitting me inside: what to apply, or null when refused.
 * @param {{weapon: string, origin: number[], at: number[]|null, victims: {id: string, damage: number, point: number[], shots: number}[]}} shot
 *   a shot read by interior-wire.js readIndoorShot
 * @param {{id: string, x: number, y: number, z: number}} me my player id and where I stand (interior frame)
 * @param {{weapons: object, damageAt?: (w: object, d: number) => number, clear: (a: number[], b: number[]) => boolean,
 *   since?: number}} o the weapon table, the gun's fall-off, a line-of-sight test in this room, and
 *   seconds since this player's previous report (Infinity for the first)
 * @returns {{damage: number, point: number[], from: number[], dir: number[], part: string, weapon: string}|null}
 */
export function acceptIndoorShot(shot, me, o) {
  if (!shot || !me || !o || typeof o.clear !== 'function' || !finite(me.x, me.y, me.z)) return null;
  const v = (shot.victims ?? []).find((h) => h.id === me.id);
  const w = o.weapons?.[shot.weapon];
  if (!v || !w || w.melee || w.thrown || !Array.isArray(shot.origin)) return null;
  const p = v.point, from = shot.origin;
  if (!finite(p[0], p[1], p[2], from[0], from[1], from[2])) return null;
  // Struck where I stand (as they last saw me), at a height on my body.
  if (Math.hypot(p[0] - me.x, p[2] - me.z) > PVP.reach || p[1] < me.y - PVP.low || p[1] > me.y + PVP.high) return null;
  // The shooter stood at their muzzle.
  if (shot.at && Math.hypot(shot.at[0] - from[0], shot.at[2] - from[2]) > PVP.muzzle) return null;
  const dist = Math.hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2]);
  if (!(dist <= (w.range ?? 60) + PVP.reach)) return null;
  // Nothing solid between the muzzle and the point struck.
  if (!o.clear(from, p)) return null;
  // No more rounds than the gun fires in the time since their last report (one report holds a short burst).
  const since = Number.isFinite(o.since) && o.since >= 0 ? Math.min(o.since, PVP.burst) : PVP.burst;
  const rounds = Math.max(1, Math.min(4, 1 + Math.floor(since * (w.rate ?? 1) + 1e-6)));
  if (v.shots > rounds) return null;
  const damageAt = typeof o.damageAt === 'function' ? o.damageAt : (weapon) => weapon.damage;
  const pellets = Math.max(1, Math.min(8, Math.floor(w.pellets ?? 1)));
  const each = damageAt(w, Math.max(0, dist - PVP.reach));
  if (!(each > 0) || v.damage > v.shots * pellets * each * PVP.head + PVP.slack) return null;
  const len = dist || 1;
  return { damage: v.damage, point: [p[0], p[1], p[2]], from: [from[0], from[1], from[2]],
    dir: [(p[0] - from[0]) / len, (p[1] - from[1]) / len, (p[2] - from[2]) / len], part: partAt(me.y, p[1]), weapon: shot.weapon };
}

/**
 * A punch or swing another player reports landing on me inside: what to apply, or null.
 * @param {{weapon: string, at: number[], victims: {id: string, damage: number}[]}} blow read by readIndoorBlow
 * @param {{id: string, x: number, y: number, z: number}} me
 * @param {{weapons: object, clear: (a: number[], b: number[]) => boolean}} o
 */
export function acceptIndoorBlow(blow, me, o) {
  if (!blow || !me || !o || typeof o.clear !== 'function' || !finite(me.x, me.y, me.z) || !Array.isArray(blow.at)) return null;
  const v = (blow.victims ?? []).find((h) => h.id === me.id);
  const w = o.weapons?.[blow.weapon];
  if (!v || !w || !w.melee) return null;
  const [x, y, z, h] = blow.at;
  if (!finite(x, y, z, h)) return null;
  const dx = me.x - x, dz = me.z - z, d = Math.hypot(dx, dz);
  if (d > (w.range ?? 1.6) + PVP.blowSlack) return null;
  // Inside the swing: in front of them.
  if (d > 0.4 && (dx * Math.sin(h) - dz * Math.cos(h)) / d < Math.cos(Math.min(Math.PI, (w.cone ?? 0.8) + PVP.coneSlack))) return null;
  const from = [x, y + 1.2, z];
  if (Math.abs(me.y - y) > 1.2 || !o.clear(from, [me.x, y + 1.2, me.z])) return null;
  if (v.damage > (w.damage ?? 10) + PVP.slack) return null;
  const len = d || 1;
  return { damage: v.damage, point: [me.x - (dx / len) * 0.2, me.y + 1.45, me.z - (dz / len) * 0.2], from,
    dir: [dx / len, 0, dz / len], part: 'torso', weapon: blow.weapon };
}
