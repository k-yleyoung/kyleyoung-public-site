// What a bullet gets through, by calibre: street furniture and the walls of town buildings.
// Fixtures: each calibre carries a penetration budget in three equivalents (cm of pine, mm of
// mild steel, cm of brick); each fixture is a stack of those layers. A round spends its budget
// layer by layer: if anything is left it passes on with a share of its energy, else it stops
// there (a 9 mm goes through a mailbox and stops in a utility pole; a .22 stops in a pole or a
// lamp post; a .30-06 goes through nearly any fixture). Building walls follow the destruction
// model's bullet rule (destruct-state.js BULLET, round 3): a round carries on through a wall of
// a class when it has more than that class's `through` energy, with (E - through / 2) / 2 left;
// glass lets it on with 85 %. Pistols stop in siding, rifles cross it, brick stops everything.
//
// Pure: no DOM, no three.js, no clock (wall classes and the bullet rule come from
// destruct-state.js). Shared by the shooter's client (the pure fallback when no destruction
// session runs) and the victim's (acceptRemoteHit), so both agree which walls a hit may come through.
import { wallClass, BULLET } from './destruct-state.js';

/** Muzzle energy (J) per bullet, or per pellet for buckshot. */
export const MUZZLE_J = Object.freeze({ '9mm': 520, '.357': 780, '.22': 140, '12ga': 290, '5.56': 1750, '.30-06': 3800, '.308': 3500 });
/** Share of its energy a round keeps through a pane of glass (destruct-state.js bulletHit). */
export const GLASS_SHARE = 0.85;

/** Budget per bullet (per pellet for buckshot): wood cm (pine), steel mm (mild), masonry cm (brick). */
export const PENETRATION = Object.freeze({
  '.22': Object.freeze({ wood: 10, steel: 1.0, masonry: 0 }),
  '9mm': Object.freeze({ wood: 30, steel: 3.2, masonry: 0 }),
  '.357': Object.freeze({ wood: 40, steel: 5, masonry: 1 }),
  '12ga': Object.freeze({ wood: 12, steel: 1.2, masonry: 0 }),
  '5.56': Object.freeze({ wood: 45, steel: 8, masonry: 6 }),
  '.30-06': Object.freeze({ wood: 80, steel: 11, masonry: 13 }),
  '.308': Object.freeze({ wood: 75, steel: 10, masonry: 12 }),
});

/**
 * Street furniture (destruct-state.js FIXTURE types) as layers. Thin things are crossed twice
 * (a mailbox's two sheet-steel walls, a hollow post's two sides).
 */
export const FIXTURE_LAYERS = Object.freeze({
  mailbox: Object.freeze({ steel: 1.6 }),
  sign: Object.freeze({ steel: 0.9 }),
  fence: Object.freeze({ wood: 2.2 }),
  post: Object.freeze({ wood: 10 }),
  bench: Object.freeze({ steel: 2.5 }),
  pole: Object.freeze({ wood: 30 }),
  'steel-pole': Object.freeze({ steel: 20 }),
  light: Object.freeze({ steel: 8 }),
  'lot-light': Object.freeze({ steel: 9 }),
  'globe-light': Object.freeze({ steel: 6 }),
  signal: Object.freeze({ steel: 12 }),
  hydrant: Object.freeze({ stop: true }),
  tree: Object.freeze({ stop: true }),
});

/**
 * How a building's walls are built: the destruction model's class (destruct-state.js wallClass:
 * 'frame' | 'stucco' | 'veneer' | 'metal' | 'masonry' | 'concrete'), from the building record
 * alone so the shooter and the victim decide the same.
 */
export function buildingWalls(b) {
  return b ? wallClass(b) : 'masonry';
}

/**
 * The share of a round's energy left after `layers` (0: stopped). Each equivalent spends its
 * fraction of the calibre's budget; what is left of the budget carries energy as its 1.5 power
 * (a round that only just gets through has lost most of its punch).
 * @param {string} cal WEAPONS[...].cal
 * @param {{wood?: number, steel?: number, masonry?: number, stop?: boolean}} layers
 * @param {number} [times] the stack crossed this many times
 */
export function pierce(cal, layers, times = 1) {
  const p = PENETRATION[cal];
  if (!p || !layers || layers.stop) return 0;
  let used = 0;
  for (const key of ['wood', 'steel', 'masonry']) {
    const t = (layers[key] ?? 0) * times;
    if (!(t > 0)) continue;
    if (!(p[key] > 0)) return 0;
    used += t / p[key];
  }
  return used >= 1 ? 0 : (1 - used) ** 1.5;
}

/** A fixture by its destruct-state type: the share of energy left behind it. */
export function throughFixture(cal, type) {
  return pierce(cal, FIXTURE_LAYERS[type] ?? { wood: 8 });
}

/**
 * The energy (J) a round of `energy` J still has after crossing one wall of class `walls`
 * (destruct-state.js BULLET: 'frame', 'veneer', 'masonry', 'concrete', 'garage-door', 'glass'), or 0.
 */
export function wallCross(energy, walls) {
  if (!(energy > 0)) return 0;
  if (walls === 'glass' || walls === 'storefront') return energy * GLASS_SHARE;
  const spec = BULLET[walls] ?? BULLET.frame;
  return energy > spec.through ? (energy - spec.through * 0.5) * 0.5 : 0;
}

/**
 * Through a whole building: in at one wall and out at the other. `entry` ('storefront' or
 * 'glass', 'garage-door') replaces the wall where the round goes in. Returns the share of the
 * muzzle energy left beyond, 0 if it stays inside.
 */
export function throughBuilding(cal, walls, entry = null) {
  const e0 = MUZZLE_J[cal] ?? 0;
  const e1 = wallCross(e0, entry === 'storefront' || entry === 'glass' || entry === 'garage-door' ? entry : walls);
  return e0 > 0 ? wallCross(e1, walls) / e0 : 0;
}

/** The share of a round's damage that goes with an energy share (about its momentum: the square root). */
export const damageShare = (energyShare) => (energyShare > 0 ? Math.sqrt(energyShare) : 0);

/**
 * A view of `world` for re-checking a remote hit that came through walls: the buildings the
 * segment from `from` to `to` crosses (sampled every 0.5 m, as roam-sync acceptHit does) must
 * each be crossable by the calibre (in, perhaps through a window, and out), two at most, and then they do not
 * block in the view. Returns null when the walls would have stopped the round (or none were
 * crossed), so the ordinary check stands.
 */
export function throughWallsWorld(world, cal, from, to) {
  if (!world || !PENETRATION[cal] || !Array.isArray(from) || !Array.isArray(to) || typeof world.buildingAt !== 'function') return null;
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
  const len = Math.hypot(dx, dy, dz);
  if (!(len > 0) || len > 2000) return null;
  const steps = Math.ceil(len / 0.5);
  const runs = new Map(); // building -> metres inside it (only which buildings matters)
  for (let i = 1; i < steps; i++) {
    const k = i / steps, x = from[0] + dx * k, y = from[1] + dy * k, z = from[2] + dz * k;
    const b = world.buildingAt(x, z);
    if (!b || !(y < (world.roofHeightAt?.(x, z) ?? Infinity))) continue;
    runs.set(b, (runs.get(b) ?? 0) + len / steps);
  }
  if (!runs.size || runs.size > 2) return null;
  // The shooter may have gone in through a window: the near face of each building is taken as glass.
  let share = 1;
  for (const b of runs.keys()) share *= throughBuilding(cal, buildingWalls(b), 'glass');
  if (!(share > 0.03)) return null;
  const view = Object.create(world);
  view.buildingAt = (x, z) => {
    const b = world.buildingAt(x, z);
    return b && runs.has(b) ? null : b;
  };
  return view;
}

/**
 * A ray (unit `rd`) against an oriented box `{x, y, z, heading, length, width, height}` (centre,
 * forward (sin h, -cos h), as vehicles and train cars): the entry distance and outward normal
 * there, or null when it misses within `max` (a ray starting inside enters at t = 0).
 */
export function rayVolume(ro, rd, v, max = Infinity) {
  const s = Math.sin(v.heading ?? 0), c = Math.cos(v.heading ?? 0);
  // Box axes in world space: forward f, right r, up.
  const fx = s, fz = -c, rx = c, rz = s;
  const ox = ro[0] - v.x, oy = ro[1] - v.y, oz = ro[2] - v.z;
  const o = [ox * fx + oz * fz, ox * rx + oz * rz, oy];
  const d = [rd[0] * fx + rd[2] * fz, rd[0] * rx + rd[2] * rz, rd[1]];
  const half = [v.length / 2, v.width / 2, v.height / 2];
  let t0 = -Infinity, t1 = Infinity, axis = -1, sign = 0;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-12) {
      if (Math.abs(o[k]) > half[k]) return null;
      continue;
    }
    let a = (-half[k] - o[k]) / d[k], b = (half[k] - o[k]) / d[k];
    let n = -1;
    if (a > b) { const tmp = a; a = b; b = tmp; n = 1; }
    if (a > t0) { t0 = a; axis = k; sign = n; }
    if (b < t1) t1 = b;
    if (t0 > t1) return null;
  }
  if (t1 < 0 || t0 > max) return null;
  const t = Math.max(0, t0);
  // Outward normal of the face entered (the slab's near side faces against the ray).
  let normal = [-rd[0], -rd[1], -rd[2]];
  if (t0 >= 0 && axis >= 0) {
    const n = -Math.sign(d[axis]) || sign;
    normal = axis === 0 ? [fx * n, 0, fz * n] : axis === 1 ? [rx * n, 0, rz * n] : [0, n, 0];
  }
  return { t, normal };
}
