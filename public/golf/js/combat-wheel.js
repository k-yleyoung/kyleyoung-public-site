// The weapon wheel, pure (no DOM, no three.js, no clock): eight categories round a circle,
// clockwise from the top (combat.js CATEGORIES). A pointer or stick direction picks a sector;
// each sector holds the usable weapons of its category plus any items other systems add through
// sources (the fire agent's Molotovs and gas can, say), and remembers the one last chosen.
import { CATEGORIES, WEAPONS } from './combat.js';
import { inCategory, roundsOf } from './roam-combat.js';

/** Tuning: hold to open, time scale while open (single player), the pointer's reach and dead zone. */
export const WHEEL = Object.freeze({
  hold: 0.16, // seconds a key or bumper is held before the wheel opens (a tap does something else)
  slow: 0.3, // simulation speed while the wheel is open offline
  ease: 9, // 1/s: how fast time eases toward that speed and back
  reach: 120, // pointer units (mouse counts) from the centre to the rim
  dead: 0.32, // fraction of the reach inside which no sector is picked
});

/**
 * Which of `n` sectors a direction points at, clockwise from straight up; null inside the dead
 * zone. `dx` right and `dy` down, in any units, with `reach` the rim.
 */
export function sectorAt(dx, dy, n = CATEGORIES.length, reach = 1, dead = WHEEL.dead) {
  const r = Math.hypot(dx, dy);
  if (!(r > dead * reach) || !(n > 0)) return null;
  const a = Math.atan2(dx, -dy); // 0 up, + clockwise
  const k = Math.round(a / (2 * Math.PI / n));
  return ((k % n) + n) % n;
}

/**
 * Wheel entries for each category: usable weapons from the loadout, then the items of every
 * source registered for that category. A source is {category, list(): [{id, label, count?}],
 * select(id), active?()}.
 * @returns {Array<{cat: string, items: Array<{id: string, label: string, count: number|null, source: object|null}>}>}
 */
export function wheelEntries(loadout, sources = []) {
  return CATEGORIES.map((cat) => {
    const items = inCategory(loadout, cat).map((id) => {
      const w = WEAPONS[id];
      return { id, label: w.label, count: w.melee ? null : roundsOf(loadout, id), source: null };
    });
    for (const s of sources) {
      if (s?.category !== cat) continue;
      for (const it of s.list?.() ?? []) if (it?.id != null) items.push({ id: String(it.id), label: String(it.label ?? it.id), count: Number.isFinite(it.count) ? it.count : null, source: s });
    }
    return { cat, items };
  });
}

/** The wheel's open state: the pointer, the hovered sector and the choice in each category. */
export class WheelState {
  constructor() {
    this.open = false;
    this.x = 0;
    this.y = 0;
    this.hover = null; // sector index
    this.pick = {}; // category -> chosen id
    this.entries = [];
    this.scale = 1; // simulation time scale, eased
  }

  /** Open over the loadout, the pointer at the centre and the current weapon's sector lit. */
  show(loadout, sources) {
    this.open = true;
    this.x = this.y = 0;
    this.entries = wheelEntries(loadout, sources);
    const cat = WEAPONS[loadout.weapon]?.cat;
    this.hover = cat ? CATEGORIES.indexOf(cat) : null;
    for (const e of this.entries) {
      const cur = e.items.find((it) => (it.source ? it.source.active?.() === it.id : it.id === loadout.weapon));
      if (cur) this.pick[e.cat] = cur.id;
      else if (!e.items.some((it) => it.id === this.pick[e.cat])) this.pick[e.cat] = e.items[0]?.id;
    }
    return this;
  }

  /** Mouse counts or a stick (scaled to the reach): move the pointer, clamped to the rim. */
  point(dx, dy, absolute = false) {
    if (!this.open) return this.hover;
    if (absolute) { this.x = dx; this.y = dy; } else { this.x += dx; this.y += dy; }
    const r = Math.hypot(this.x, this.y);
    if (r > WHEEL.reach) { this.x *= WHEEL.reach / r; this.y *= WHEEL.reach / r; }
    const s = sectorAt(this.x, this.y, CATEGORIES.length, WHEEL.reach);
    if (s !== null) this.hover = s;
    return this.hover;
  }

  /** Step the hovered category's choice to the next (+1) or previous item. */
  cycle(dir) {
    const e = this.entries[this.hover];
    if (!e?.items.length) return null;
    const i = e.items.findIndex((it) => it.id === this.pick[e.cat]);
    const next = e.items[((i < 0 ? 0 : i + Math.sign(dir || 1)) + e.items.length) % e.items.length];
    this.pick[e.cat] = next.id;
    return next.id;
  }

  /** The item that closing now would choose, or null (an empty sector, nothing hovered). */
  choice() {
    const e = this.entries[this.hover];
    return e?.items.find((it) => it.id === this.pick[e.cat]) ?? e?.items[0] ?? null;
  }

  /** Close: returns the chosen item (or null). */
  close() {
    const c = this.open ? this.choice() : null;
    this.open = false;
    return c;
  }

  /** Ease the time scale toward slow while open (only when `slowable`), back to 1 when closed. */
  timeScale(dt, slowable) {
    const want = this.open && slowable ? WHEEL.slow : 1;
    const k = 1 - Math.exp(-WHEEL.ease * Math.max(0, dt || 0));
    this.scale += (want - this.scale) * k;
    if (Math.abs(this.scale - want) < 0.005) this.scale = want;
    return this.scale;
  }
}
