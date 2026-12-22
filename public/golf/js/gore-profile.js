// How much blood a hit throws, by weapon, range and speed. Pure: no DOM, no three.js, no clock.
// A handgun round leaves a small entry and a larger exit with a forward cone of spray and mist;
// a rifle round exits almost always, faster and wider; buckshot at close range tears a cluster
// of wounds and may blow through, at distance it only peppers; fists and cars are blunt.
//
// drops/speed/cone: entry-side spray (m/s, cone half-angle rad); back: backspatter toward the
// shooter; mist: fine aerosol puffs; exit*: the same for the far side; reach: metres the exit
// spray can carry to a wall or car; wound/exitWound: wound decal diameter (m); bleed: how hard
// the wounds keep bleeding (0..1.5, scales drips and pools).

const BASE = Object.freeze({
  fist: { drops: 5, speed: 1.4, cone: 1.1, size: .9, mist: 1, back: 0, exit: 0, exitDrops: 0, exitSpeed: 0, exitCone: 0, exitMist: 0, reach: 0, wound: .045, exitWound: 0, bleed: .18, blunt: true },
  blunt: { drops: 18, speed: 2.3, cone: 1.2, size: 1.18, mist: 3, back: 0, exit: 0, exitDrops: 0, exitSpeed: 0, exitCone: 0, exitMist: 0, reach: 0, wound: .07, exitWound: 0, bleed: .48, blunt: true },
  pistol: { drops: 18, speed: 2.9, cone: .75, size: 1.32, mist: 11, back: 8, exit: .9, exitDrops: 54, exitSpeed: 5.8, exitCone: .48, exitMist: 18, reach: 3.5, wound: .023, exitWound: .056, bleed: 1.08 },
  shotgun: { drops: 38, speed: 3.2, cone: 1.05, size: 1.34, mist: 20, back: 14, exit: .72, exitDrops: 78, exitSpeed: 6.6, exitCone: .8, exitMist: 26, reach: 4.2, wound: .019, exitWound: .092, bleed: 1.5, pellets: true },
  rifle: { drops: 20, speed: 3.1, cone: .72, size: 1.28, mist: 16, back: 9, exit: .99, exitDrops: 94, exitSpeed: 9.8, exitCone: .4, exitMist: 36, reach: 6.0, wound: .021, exitWound: .112, bleed: 1.62 },
  vehicle: { drops: 52, speed: 3.6, cone: 1.75, size: 1.55, mist: 10, back: 0, exit: 0, exitDrops: 0, exitSpeed: 0, exitCone: 0, exitMist: 0, reach: 0, wound: .092, exitWound: 0, bleed: 1.22, blunt: true },
});

/** Full-energy range and the range past which a round has lost most of its punch (metres). */
const FALLOFF = Object.freeze({ fist: [2, 2], blunt: [2, 2], pistol: [15, 60], shotgun: [5, 30], rifle: [45, 160], vehicle: [1, 1] });

export const GORE_WEAPONS = Object.freeze(Object.keys(BASE));

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Where the round lands changes everything: a head shot throws a heavy spray and a red mist out
// of a large exit; a limb is thin (it nearly always passes through) but bleeds less.
// [drops, mist, exit chance, exit drops, exit mist, exit wound, bleed]
const PART = Object.freeze({
  head: [1.5, 2.7, 1.2, 1.95, 3.1, 1.5, 1.42],
  torso: [1, 1, 1, 1, 1, 1, 1],
  arm: [.74, .72, 1.2, .68, .72, .82, .58],
  legs: [.78, .72, 1.12, .78, .78, .86, .72],
  leg: [.78, .72, 1.12, .78, .78, .86, .72],
});

/** Which profile a hit uses: a known weapon, else blunt for melee or a pistol-like round. */
export function goreKind(weapon, light = false) {
  if (Object.hasOwn(BASE, weapon)) return weapon;
  if (light) return 'fist';
  if (weapon === 'bat' || weapon === 'club' || weapon === 'melee') return 'blunt';
  return 'pistol';
}

/**
 * Scaled numbers for one hit, written into `out` (reused by callers to avoid garbage).
 * @param {string} weapon fist|blunt|pistol|shotgun|rifle|vehicle (anything else: pistol, or fist when light)
 * @param {{distance?: number, intense?: boolean, light?: boolean, speed?: number, pellets?: number, part?: string}} [o]
 *   part: head | torso | arm | legs (combat.js BODY_PARTS); anything else counts as torso.
 */
export function goreProfile(weapon, { distance = 0, intense = false, light = false, speed = 0, pellets = 1, part = null } = {}, out = {}) {
  const kind = goreKind(weapon, light);
  const b = BASE[kind];
  const m = (!b.blunt || kind === 'blunt' || kind === 'fist') && Object.hasOwn(PART, part) ? PART[part] : PART.torso;
  const [near, far] = FALLOFF[kind];
  const d = Number.isFinite(distance) ? Math.max(0, distance) : 0;
  // Energy left at this range: 1 up close, about 0.45 at the far limit.
  let energy = d <= near ? 1 : 1 - .55 * clamp((d - near) / Math.max(1, far - near), 0, 1);
  let exit = b.exit;
  if (kind === 'vehicle') energy = clamp((Number.isFinite(speed) ? speed : 8) / 13, .25, 1.7);
  if (kind === 'shotgun') {
    // Buckshot only blows through at contact range; past a few metres it peppers.
    exit *= clamp(1 - (d - 2.5) / 5, 0, 1);
    energy *= clamp(.45 + .55 * (Number.isFinite(pellets) ? pellets : 8) / 8, .45, 1);
  }
  const boost = intense ? 1.3 : 1;
  out.kind = kind;
  out.blunt = !!b.blunt;
  out.energy = energy;
  out.part = Object.hasOwn(PART, part) ? part : null;
  out.drops = Math.round(b.drops * (.55 + .45 * energy) * boost * m[0]);
  out.speed = b.speed * (.7 + .3 * energy);
  out.cone = b.cone;
  out.size = b.size;
  out.mist = Math.round(b.mist * energy * boost * m[1]);
  // Backspatter is a close-range thing: a fine mist toward the muzzle inside about 2 m.
  out.back = Math.round(b.back * clamp(1.6 - d / 3, .25, 1.6));
  out.exit = clamp(exit * m[2], 0, 1);
  out.exitDrops = Math.round(b.exitDrops * (.45 + .55 * energy) * boost * m[3]);
  out.exitSpeed = b.exitSpeed * (.6 + .4 * energy);
  out.exitCone = b.exitCone;
  out.exitMist = Math.round(b.exitMist * energy * boost * m[4]);
  out.reach = b.reach * (.5 + .5 * energy);
  out.wound = b.wound;
  out.exitWound = b.exitWound * (.7 + .3 * energy) * m[5];
  // Shotgun pellets spread about 3 cm per metre of range.
  out.spread = kind === 'shotgun' ? clamp(.025 + d * .03, .025, .32) : 0;
  out.bleed = clamp(b.bleed * (.6 + .4 * energy) * (intense ? 1.3 : 1) * m[6], 0, 2.2);
  return out;
}
