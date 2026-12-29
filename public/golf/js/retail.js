// Two invented tenants of previously unlabelled commercial lots. A renamed,
// reclassified or moved lot must never silently inherit the arcade game.
import { validLook, validStyle } from './appearance.js';
import { readProgress, writeProgress } from './progress-session.js';

export const TENANTS = [
  {
    id: 482,
    door: [277.44, 382.99],
    key: 'comet',
    name: 'Mint Comet',
    ink: '#123f46',
    accent: '#86efc6',
    line: 'Track jackets and weekend layers',
    game: 'Comet Run',
    targets: [0.66, 0.29, 0.78],
  },
  {
    id: 893,
    door: [164.65, 1119.55],
    key: 'orbit',
    name: 'Orbit Goods',
    ink: '#372848',
    accent: '#ffb269',
    line: 'Field gear and daypacks',
    game: 'Orbit Shift',
    targets: [0.27, 0.72, 0.41, 0.8],
  },
];

// A Street View photo fit only redraws the walls of the same lot (style.source 'seen' with a
// streetReference), so the tenant stays; any other fit or style source still rejects it.
const photoFitted = (b) => b.style?.source === 'seen' && !!b.fit?.streetReference;

export function arcadeTenant(b) {
  if (b?.kind !== 'commercial' || b.closed || b.name || b.venue || !b.door) return null;
  const unfitted = !b.fit && b.style?.source === 'rule';
  if (!unfitted && !photoFitted(b)) return null;
  return (
    TENANTS.find((shop) => shop.id === b.id && Math.hypot(b.door[0] - shop.door[0], b.door[1] - shop.door[1]) < 1) ?? null
  );
}

// Only clothing travels on hangers. The player keeps their current face,
// complexion and hair when restoring a combination from an earlier visit.
export const COLLECTIONS = {
  fitting: [
    ['Opera night', 1, 6, 1, false],
    ['Gallery opening', -1, 2, 4, false],
    ['After eight', 1, 4, 4, false],
  ],
  shoes: [
    ['Road runner', 0, 1, 1, false],
    ['Side court', -1, 0, 0, true],
    ['Track team', 1, 2, 4, true],
  ],
  comet: [
    ['Mint condition', 1, 8, 1, false],
    ['Daybreak', 0, 5, 0, false],
    ['Pink lemonade', 0, 9, 4, true],
  ],
  orbit: [
    ['Creek trail', 2, 3, 3, true],
    ['River rock', 2, 7, 5, false],
    ['Sundown', 1, 1, 2, true],
  ],
};

export function tryGarments(look, style, clothes) {
  if (!validLook(look) || !validStyle(style) || !Array.isArray(clothes) || clothes.length !== 4) return null;
  const [outfit, top, bottom, pack] = clothes;
  const draft = { look: [look[0], top, bottom, look[3]], style: { face: style.face, outfit, pack } };
  return validLook(draft.look) && validStyle(draft.style) ? draft : null;
}

const HANGERS = 'cta.shop-hangers.v1';
const valid = (clothes) => !!tryGarments([0, 0, 0, 0], { face: 0, outfit: -1, pack: false }, clothes);

export class Hangers {
  constructor(storage) {
    try {
      this.storage = storage ?? globalThis.localStorage;
    } catch {
      this.storage = null;
    }
    this.slots = [null, null, null];
    this.refresh();
  }
  refresh() {
    try {
      const raw = JSON.parse(readProgress(this.storage, HANGERS) || '[]');
      this.slots = this.slots.map((_, i) => (valid(raw?.[i]) ? raw[i] : null));
    } catch {
      /* Malformed or inaccessible storage does not block a fitting. */
    }
  }
  save(slot, clothes) {
    if (!Number.isInteger(slot) || slot < 0 || slot > 2 || !valid(clothes)) return false;
    if (this.storage) this.refresh();
    const previous = this.slots[slot];
    this.slots[slot] = clothes.slice();
    if (!this.storage) return false;
    try {
      if (writeProgress(this.storage, HANGERS, JSON.stringify(this.slots))) return true;
      this.slots[slot] = previous;
      return false;
    } catch {
      this.storage = null;
      return false;
    }
  }
}

// Matching stars on an arcade ribbon. Every decision is derived from the
// monotonic clock, independent of the frame rate. No in-world tools involved.
export class StarRun {
  constructor(shop) {
    this.shop = shop;
    this.hits = 0;
    this.misses = 0;
    this.duration = shop.targets.length * 4 + 3;
    this.state = 'ready';
  }
  start(now) {
    if (this.state !== 'ready' || !Number.isFinite(now)) return;
    this.state = 'playing';
    this.end = now + this.duration;
    this.reset(now);
  }
  reset(now) {
    this.began = now;
    this.next = now + 0.24;
    this.zone = this.shop.targets[this.hits];
    this.width = 0.135 - this.hits * 0.012;
    this.sweep = 1.96 - this.hits * 0.13;
  }
  sample(now) {
    if (this.state !== 'playing') return;
    if (now >= this.end) {
      this.state = 'lost';
      return;
    }
    const phase = Math.max(0, now - this.began) / this.sweep;
    const t = 1 - Math.abs((phase % 2) - 1);
    this.cursor = this.shop.key === 'orbit' && this.hits % 2 === 0 ? 1 - t : t;
  }
  tap(now) {
    this.sample(now);
    if (this.state !== 'playing' || now < this.next) return;
    this.next = now + 0.32;
    if (Math.abs(this.cursor - this.zone) <= this.width) {
      if (++this.hits === this.shop.targets.length) this.state = 'won';
      else this.reset(now);
      return 'hit';
    }
    if (++this.misses >= 2) this.state = 'lost';
    return 'miss';
  }
}

export function atStation(town, inside, id) {
  const r = town.r,
    p = r.player;
  if (r.inside !== inside || p.mode !== 'interior' || !p.local || !(p.health > 0) || r.paused || !r.canEnter(inside.b))
    return false;
  return town.candidates().some((s) => s.id === id && Math.hypot(p.local[0] - s.x, p.local[1] - s.z) <= s.reach);
}

export function arcadeAvailable(town, inside) {
  const r = town.r,
    p = r.player;
  return (
    !!arcadeTenant(inside?.b) &&
    atStation(town, inside, 'retail-arcade') &&
    !p.protected &&
    !r.world.safeZoneAt(p.x, p.z) &&
    !r.economyBusy &&
    !r.registerAction &&
    !r.heatState?.level &&
    !town.state.active &&
    !town.heist?.run &&
    !r.teeFavor?.active &&
    !r.streetJobs?.active &&
    !r.circuit?.active &&
    !r.roadside?.active
  );
}

// Add islands before interiorEnv builds its collision grid. These local coordinates
// refer to the two shop plans only. Keep both entry axes open through to the back.
export function retailFurniture(building, layout) {
  const tenant = arcadeTenant(building);
  if (!tenant) return;
  const room = layout.rooms.find((r) => r.name === 'shop floor');
  if (!room || layout.entry[0] > -6 || room.w < 10 || room.d < 11) return;
  const comet = tenant.key === 'comet';
  const existing = layout.props;
  // The original warehouse shelf on the window return cuts through the display.
  if (comet) layout.props = existing.filter((p) => p.kind !== 'rack' || p.x > 1);
  const place = (kind, x, z, w, d, h, rot = 0, stock = false) => {
    if (Math.abs(x - room.x) + w / 2 > room.w / 2 - 0.14 || Math.abs(z - room.z) + d / 2 > room.d / 2 - 0.14) return;
    const near = (p, margin) =>
      Math.abs(p.x - x) < (w + (p.w ?? 0)) / 2 + margin && Math.abs(p.z - z) < (d + (p.d ?? 0)) / 2 + margin;
    if (layout.props.some((p) => near(p, 0.14)) || layout.doors.some((p) => near(p, 1.5))) return;
    layout.props.push({ kind, x, z, w, d, h, rot, stock });
  };
  const island = (x, z, rot = 0) => place('table', x, z, 1.94, 0.86, 0.78, rot, true);
  const rail = (x, z, rot) => place('dress-rail', x, z, 2.26, 0.7, 1.62, rot);
  const mirror = (x, z) => place('fitting-mirror', x, z, 0.4, 1.12, 1.97, Math.PI / 2);
  if (comet) {
    for (const side of [-1, 1]) {
      island(-3.28, 2.09 * side, side < 0 ? Math.PI : 0);
      rail(-4.46, 5.03 * side, side < 0 ? Math.PI : 0);
      mirror(-6.88, side * 2.9);
    }
    place('shoe-wall', -1.45, 5.08, 2.22, 0.55, 1.86);
  } else {
    for (const z of [-5.72, -0.83, 3.82]) {
      island(-6.69, z, z < -2 ? Math.PI : 0);
      island(-2.88, z, z < -2 ? Math.PI : 0);
    }
    for (const x of [-7.42, -4.48, -1.54, 1.34]) {
      rail(x, -7.54, Math.PI);
      place('shoe-wall', x, 7.49, 2.31, 0.54, 1.88);
    }
    for (const z of [-5.92, -0.53, 3.67]) mirror(-9.58, z);
    place('shoe-island', 0.66, 3.74, 0.9, 2.3, 1.16, Math.PI / 2);
  }
}
