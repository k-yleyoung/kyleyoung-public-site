// Gunfire and grenades against the city: the adapter between combat and the destruction and fire
// systems (destruct-state.js, local/gameplay-dec12/destruction/NOTES.md). Each round or pellet
// that strikes a wall goes to impactAt as kind 'bullet' with its real energy: it holes and chips
// the siding (a wall is marked, never felled, by gunfire), shatters a window or storefront pane,
// and the result says whether it went on through (penetrated, residual J, exit), which
// combat-arms.js follows. Rounds that meet street furniture on the way (signs, mailboxes,
// lights, poles, hydrants, fence panels) go to damageFixture with their real energy, and a frag's
// blast goes to explodeAt (walls, roofs, fixtures) with a chance of lighting spilled fuel or dry
// grass through the fire system's igniteAt. Fuel tanks need nothing here: the fire system reads
// every roam 'hit' on a vehicle (fire-system.js onHit).
//
// No DOM and no three.js. The destruction and fire APIs are injected (tests pass fakes); every
// call is guarded, so the adapter is harmless while either system is missing.
import * as destructApi from './destruct-state.js';
import { WEAPONS } from './combat.js';
import { MUZZLE_J } from './combat-penetration.js';

/** Muzzle energy per pellet or bullet (J) by calibre, and a frag's blast energy (J, about 0.24 kg TNT). */
export const ENERGY = Object.freeze({ ...MUZZLE_J, frag: 1.0e6 });
/** Share of a bullet's energy a fixture takes (a round passes through sheet steel; timber stops it). */
const COUPLING = Object.freeze({ timber: 0.9, bark: 0.9, metal: 0.45 });
/** Most pellets of one shotgun charge sent to the wall one by one (each makes its own hole). */
const PELLET_HOLES = 9;

const finite = (...v) => v.every((n) => typeof n === 'number' && Number.isFinite(n));

/** Energy (J) a weapon's bullet or pellet still carries at `distance` m (about 1% per 10 m lost to drag; slower for rifles). */
export function bulletEnergy(weapon, distance = 0) {
  const w = WEAPONS[weapon];
  const e = ENERGY[w?.cal] ?? 0;
  const loss = w?.cat === 'rifle' || w?.cat === 'sniper' ? 0.0006 : 0.0012;
  return e * Math.exp(-loss * Math.max(0, distance));
}

/** First crossing of a ray with a vertical cylinder (centre x, z; radius r; from y0 to y1), or -1. */
function rayPost(ro, rd, x, z, r, y0, y1, max) {
  const a = rd[0] * rd[0] + rd[2] * rd[2];
  if (a < 1e-12) return -1;
  const ox = ro[0] - x, oz = ro[2] - z;
  const b = ox * rd[0] + oz * rd[2];
  const c = ox * ox + oz * oz - r * r;
  const h = b * b - a * c;
  if (h < 0) return -1;
  const t = (-b - Math.sqrt(h)) / a;
  if (t < 0 || t > max) return -1;
  const y = ro[1] + rd[1] * t;
  return y >= y0 && y <= y1 ? t : -1;
}

/** A ray against a thin vertical panel from (x, z) to (x2, z2), from y0 to y1, or -1. */
function rayPanel(ro, rd, x, z, x2, z2, y0, y1, max) {
  const ex = x2 - x, ez = z2 - z;
  const den = rd[0] * ez - rd[2] * ex;
  if (Math.abs(den) < 1e-9) return -1;
  const ox = x - ro[0], oz = z - ro[2];
  const t = (ox * ez - oz * ex) / den;
  const u = (ox * rd[2] - oz * rd[0]) / den;
  if (t < 0 || t > max || u < 0 || u > 1) return -1;
  const y = ro[1] + rd[1] * t;
  return y >= y0 && y <= y1 ? t : -1;
}

export class CombatImpacts {
  /**
   * @param {{world: object, destruct?: object, fire?: () => object|null, rng?: () => number}} opts
   *   destruct: the destruction module's functions (impactAt, solidSections, damageFixture,
   *   fixturesNear, explodeAt); fire: returns the fire system (igniteAt) or null.
   */
  constructor({ world, destruct = destructApi, fire = () => null, rng = Math.random } = {}) {
    this.world = world;
    this.api = destruct ?? {};
    this.fire = fire;
    this.rng = rng;
    this.seen = new Set();
    this.near = [];
  }

  /** Is the destruction session up? */
  get live() { return typeof this.api.destruction === 'function' ? !!this.api.destruction() : true; }

  /**
   * The nearest standing fixture a ray crosses before `max` m: {fixture, t, point} or null.
   * Looks in 16 m steps along the ray (fixturesNear's grid).
   */
  fixtureAlong(ro, rd, max) {
    if (typeof this.api.fixturesNear !== 'function' || !(max > 0)) return null;
    const seen = this.seen;
    seen.clear();
    let best = null;
    for (let s = 0; s <= max + 8; s += 16) {
      const k = Math.min(s, max);
      const list = this.api.fixturesNear(ro[0] + rd[0] * k, ro[2] + rd[2] * k, 9) ?? [];
      for (const f of list) {
        if (!f || seen.has(f.id) || f.state === 'down' || f.type === 'tree') continue;
        seen.add(f.id);
        const base = this.world?.heightAt?.(f.x, f.z) ?? 0;
        const top = base + (f.height ?? 2);
        const t = f.x2 != null && f.z2 != null ? rayPanel(ro, rd, f.x, f.z, f.x2, f.z2, base, top, max)
          : rayPost(ro, rd, f.x, f.z, (f.r ?? 0.1) + 0.02, base, top, max);
        if (t >= 0 && (!best || t < best.t)) best = { fixture: f, t };
      }
      if (k >= max) break;
    }
    if (best) best.point = [ro[0] + rd[0] * best.t, ro[1] + rd[1] * best.t, ro[2] + rd[2] * best.t];
    return best;
  }

  /**
   * One shot's world effects. `raw` are combat.js fire() pellets (world hits carry surface
   * 'building'); each round or pellet in a wall is its own hole (PELLET_HOLES at most). Returns
   * what was struck: {fixture: {fixture, t, point, energy, result}|null, buildings: [{energy, result}]}
   * (result: wallRound's).
   */
  bullet(weapon, origin, dir, raw, reach) {
    const out = { fixture: null, buildings: [] };
    const w = WEAPONS[weapon];
    if (!w || w.melee || w.thrown || !Array.isArray(origin) || !Array.isArray(dir) || !finite(...origin, ...dir)) return out;
    const pellets = Math.max(1, w.pellets ?? 1);
    let first = Infinity, slack = 0;
    for (const h of raw ?? []) if (h.distance < first) { first = h.distance; slack = h.surface === 'fixture' ? 0.3 : 0; }
    // A round stopped by a fixture (combat-penetration.js) ends on it: look a little past.
    const max = Math.min(Number.isFinite(first) ? first + slack : reach ?? w.range, w.range);
    const fx = this.fixtureAlong(origin, dir, max);
    if (fx) {
      const f = fx.fixture;
      // Pellets of one shot arrive together on a post: about a third of a spread pattern, close up.
      const share = pellets > 1 ? Math.min(1, 0.33 * 6 / Math.max(1, fx.t)) * pellets : 1;
      const energy = bulletEnergy(weapon, fx.t) * share * (COUPLING[f.material] ?? 0.6);
      const result = this.api.damageFixture?.(f.id, fx.point, energy, 'bullet', { dir: [dir[0], dir[2]] }) ?? null;
      out.fixture = { ...fx, energy, result };
    }
    // Each round or pellet into the wall at its own energy; rounds combat-arms.js already sent
    // (to follow them through) are marked `walled`.
    let holes = 0;
    for (const h of raw ?? []) {
      if (h.kind !== 'world' || h.surface !== 'building' || !Array.isArray(h.point) || h.walled) continue;
      if (fx && h.distance > fx.t && pellets === 1) continue;
      if (holes++ >= PELLET_HOLES) break;
      const energy = bulletEnergy(weapon, h.distance);
      const result = this.wallRound(h.point, dir, energy);
      out.buildings.push({ energy, result });
    }
    return out;
  }

  /**
   * One round (or pellet) of `energy` J into a building wall at `point`, flying along `dir`:
   * impactAt's bullet result {bullet, section, part, material, glass, penetrated, residual,
   * exit, open} (destruction NOTES, round 3), or null (no destruction session, or no wall there).
   */
  wallRound(point, dir, energy) {
    if (typeof this.api.impactAt !== 'function' || !(energy > 0) || !Array.isArray(point) || !Array.isArray(dir)) return null;
    const hl = Math.hypot(dir[0], dir[2]) || 1;
    const flat = [dir[0] / hl, dir[2] / hl];
    const res = this.api.impactAt(point, energy, { kind: 'bullet', normal: [-flat[0], -flat[1]], dir: flat, radius: 0.6 });
    return res?.building?.bullet ? res.building : null;
  }

  /** The wall section of a building nearest a point ({kind, state, ...} from solidSections), or null. */
  sectionAt(id, x, z) {
    if (typeof this.api.solidSections !== 'function') return null;
    let best = null, bd = Infinity;
    for (const s of this.api.solidSections(id) ?? []) {
      if (!s?.a || !s?.b || s.state === 'broken') continue;
      const ex = s.b[0] - s.a[0], ez = s.b[1] - s.a[1];
      const l2 = ex * ex + ez * ez || 1;
      const u = Math.max(0, Math.min(1, ((x - s.a[0]) * ex + (z - s.a[1]) * ez) / l2));
      const d = Math.hypot(s.a[0] + ex * u - x, s.a[1] + ez * u - z);
      if (d < bd) { bd = d; best = s; }
    }
    return bd < 1 ? best : null;
  }

  /**
   * A grenade's blast at `point`: walls, roofs and fixtures through explodeAt (marked as a
   * grenade, so the fire system does not treat it as a fuel explosion), then sometimes a fire
   * where it went off (spilled fuel, a car, dry grass). Returns {destruction, fire}.
   */
  blast(kind, point, owner = null) {
    const w = WEAPONS[kind];
    if (!w?.thrown || !Array.isArray(point) || !finite(...point)) return { destruction: null, fire: null };
    if (!(w.damage > 0)) return { destruction: null, fire: null };
    const destruction = this.api.explodeAt?.(point, ENERGY[w.cal] ?? 1e6, { radius: w.radius, source: 'grenade' }) ?? null;
    let fire = null;
    const sys = this.fire?.();
    if (sys && typeof sys.igniteAt === 'function' && this.rng() < 0.35) fire = sys.igniteAt(point, 0.6, owner, 'grenade');
    return { destruction, fire };
  }
}
