// The shared damage API for buildings and street fixtures (one browser session; nothing persists).
//
// A building is a small structure: wall sections (about 2.6 m along each outline edge) stand on the ground; the
// wall above each section (its header, or the upper storey) hangs on the sections either side once its own section
// is broken; roof/upper-floor bays rest on the walls near them and on each other; a porch roof rests on its posts and
// the wall behind it. Energy from cars, debris, trains and blasts breaks sections; fire weakens everything. When a
// support goes, what it held sags and then falls a moment later, so a collapse runs part by part. A broken section
// is a hole: the collision outline gets a notch and the painted BUILDING cells under it are cleared.
//
// Pure: no DOM, no three.js, no clock (call update(dt) every frame; pass `time` where it matters), rng injectable.
// Views subscribe with onDestruct(). Full contract: local/gameplay-dec12/destruction/NOTES.md.
//
//   import { damageBuilding, heatBuilding, impactAt, buildingDamage, onDestruct } from './destruct-state.js';
//   damageBuilding(id, [x, y, z], 120e3, 'vehicle', { normal: [nx, nz] })  -> {broke, consumed, ...}
//   heatBuilding(id, 0.8, dt)                                               -> buildingDamage(id)
//   impactAt([x, y, z], 2e6, { kind: 'train', normal: [nx, nz] })            -> what it hit
//   onDestruct('fall', e => ...)                                            -> unsubscribe()
import { SURFACE } from './config.js';
import {
  edgeFrames, nearestEdge, onEdge, edgePoint, availableDepth, notchedOutline, cutQuad, clearCells, restoreCells,
  grownOutline, pointInPolygon, signedArea,
} from './destruct-collide.js';

// ---------- tuning ----------

/** Wall classes: energy (J) per metre of wall to tear a section open, burn time at full fire, loose mass per metre. */
export const WALL = Object.freeze({
  frame:    { perMetre: 34e3, burnSeconds: 150, massPerMetre: 55, debris: 'wood', burns: 1 },
  stucco:   { perMetre: 36e3, burnSeconds: 170, massPerMetre: 80, debris: 'plaster', burns: 1 },
  veneer:   { perMetre: 80e3, burnSeconds: 190, massPerMetre: 150, debris: 'brick', burns: 0.9 },
  metal:    { perMetre: 40e3, burnSeconds: 220, massPerMetre: 45, debris: 'metal', burns: 0.7 },
  masonry:  { perMetre: 175e3, burnSeconds: 420, massPerMetre: 340, debris: 'brick', burns: 0 },
  concrete: { perMetre: 320e3, burnSeconds: 600, massPerMetre: 520, debris: 'concrete', burns: 0 },
});
/** Openings registered by the view (describe parts): weaker than the wall around them. */
export const PART = Object.freeze({
  'garage-door': { perMetre: 9e3, massPerMetre: 28, debris: 'metal', weight: 0.25, depth: 6.2 },
  storefront: { perMetre: 7e3, massPerMetre: 22, debris: 'glass', weight: 0.4, depth: 3.4 },
  door: { perMetre: 12e3, massPerMetre: 25, debris: 'wood', weight: 0.35, depth: 2.6 },
  wall: { weight: 1, depth: 2.8 },
});
const KIND_FACTOR = { shed: 0.55, garage: 0.7, carport: 0.3, pavilion: 0.5, house: 1, apartments: 1.25, commercial: 1.4,
  industrial: 1.2, clubhouse: 1.3, church: 2.6, civic: 2.6, school: 3.2, hospital: 3.6 };
const SECTION = 2.6; // m of wall per section
const IGNORE = 1500; // J below which a knock leaves no mark
// Bullets (kind 'bullet', any energy): the energy (J) that carries a round on through a wall of each class, and the
// wall's thickness for the exit hole. Pistols (~0.5 kJ) stop in siding; rifles (1.7 kJ+) go through it.
export const BULLET = Object.freeze({
  frame: { through: 1200, thick: 0.16 }, veneer: { through: 9000, thick: 0.26 },
  masonry: { through: Infinity, thick: 0.3 }, concrete: { through: Infinity, thick: 0.3 },
  'garage-door': { through: 250, thick: 0.05 }, glass: { through: 0, thick: 0.02 },
});
const CRACK = 0.3; // share of a section's strength taken before it shows cracks
const INTERIOR = 16e3; // J per metre of car width to push through an interior partition
const COLLAPSE_SHARE = 0.4; // share of the weighted wall strength whose loss brings a building down
const FALLEN_SHARE = 0.6; // share of roof bays down before the rest follows

/** Fixture classes: energy (J) to snap or uproot, mass (kg) the car shoves, collision radius (m), height (m). */
export const FIXTURE = Object.freeze({
  pole: { hp: 70e3, mass: 550, r: 0.15, height: 10.3, material: 'timber' },
  'steel-pole': { hp: 1e9, mass: 6000, r: 0.36, height: 18, material: 'metal' }, // a transmission structure on its pier: nothing in town fells it
  light: { hp: 16e3, mass: 170, r: 0.1, height: 8.3, material: 'metal' },
  'lot-light': { hp: 24e3, mass: 260, r: 0.12, height: 8.8, material: 'metal' },
  'globe-light': { hp: 6e3, mass: 70, r: 0.09, height: 3.7, material: 'metal' },
  signal: { hp: 85e3, mass: 700, r: 0.17, height: 7, material: 'metal' },
  hydrant: { hp: 8e3, mass: 85, r: 0.17, height: 0.66, material: 'metal' },
  mailbox: { hp: 700, mass: 12, r: 0.12, height: 1.15, material: 'timber' },
  sign: { hp: 1500, mass: 14, r: 0.06, height: 2.6, material: 'metal' },
  post: { hp: 2500, mass: 30, r: 0.1, height: 2.6, material: 'timber' },
  bench: { hp: 3e3, mass: 60, r: 0.3, height: 0.9, material: 'metal' },
  fence: { hp: 1.5e3, mass: 28, r: 0.06, height: 1.8, material: 'timber' }, // per 2.4 m panel; low pickets about half
  tree: { hp: 18e3, mass: 400, r: 0.2, height: 6, material: 'bark' },
});

// The kinds of damage a remote op may name (anything else becomes 'impact').
const REMOTE_KINDS = new Set(['impact', 'vehicle', 'explosion', 'train', 'fire', 'debris', 'bullet', 'person']);

// ---------- events ----------

const listeners = new Map(); // type ('*' for all) -> Set<fn>

/**
 * Subscribe to damage events. Types: 'damage', 'break', 'sag', 'fall', 'collapse', 'char', 'fixture', 'explosion',
 * 'reset'. '*' receives every one. Works before a session exists. Returns an unsubscribe function.
 */
export function onDestruct(type, fn) {
  if (!listeners.has(type)) listeners.set(type, new Set());
  listeners.get(type).add(fn);
  return () => listeners.get(type)?.delete(fn);
}

function emit(event) {
  if (event.state?.remote) event.remote = true; // caused by another player's op (applyRemote)
  for (const key of [event.type, '*']) {
    for (const fn of listeners.get(key) ?? []) {
      try { fn(event); } catch (err) { globalThis.console?.error?.(err); }
    }
  }
}

// ---------- building classification ----------

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const cellKey = (i, j) => (i + 32768) * 65536 + j + 32768; // a square of the building and fixture grids
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** The wall class of a building from its data (the view may refine it with describe). */
export function wallClass(b) {
  const wall = b?.style?.wall ?? b?.material;
  const kind = b?.kind;
  switch (wall) {
    case 'siding': case 'wood': return 'frame';
    case 'stucco': return 'stucco';
    case 'metal': return 'metal';
    case 'brick': case 'variegated-brick': return kind === 'house' || kind === 'garage' || kind === 'shed' ? 'veneer' : 'masonry';
    case 'stone': case 'block': return kind === 'house' ? 'veneer' : 'masonry';
    case 'concrete': case 'weathered-concrete': return 'concrete';
    default: break;
  }
  if (kind === 'house' || kind === 'garage' || kind === 'shed' || kind === 'carport' || kind === 'pavilion') return 'frame';
  if (kind === 'industrial') return 'metal';
  if (kind === 'school' || kind === 'hospital' || kind === 'civic') return 'concrete';
  return 'masonry';
}

function storeysOf(b) {
  if (Number.isFinite(b?.storeys)) return clamp(b.storeys, 1, 30);
  return clamp(Math.round((b?.height ?? 4) / 3.2), 1, 30);
}

const segmentDistance = (x, z, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1);
  return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
};

// ---------- the session ----------

// Untouched records kept ready: more than stand within the view's 30 m (prepareNearby) in the densest block. Each
// is about 28 kB, so the ones left behind along a drive are let go.
const PREPARED = 80;

/**
 * Damage state for one world. Create one per game session with bindDestruction(world) (the view does this); the
 * module-level helpers below forward to it.
 */
export class DestructionState {
  /**
   * @param {import('./world.js').World} world
   * @param {{rng?: () => number, describe?: (building: object) => object|null}} [options]
   *   describe(building) may return {material, floor, wallTop, parts: [{kind, a:[x,z], b:[x,z], y0, y1}],
   *   porches: [{edge?, a:[x,z], b:[x,z], depth, deck, beam, top, posts: [[x,z], ...]}]} from the built geometry.
   */
  constructor(world, { rng = Math.random, describe = null, glassAt = null } = {}) {
    this.world = world;
    this.rng = rng;
    this.describe = describe;
    // (building, x, y, z, normal) -> the window pane there {key, box: [x0, y0, z0, x1, y1, z1]} or null (the view
    // knows where the glass is); without it only storefront sections count as glass.
    this.glassAt = glassAt;
    this.buildings = new Map(); // id -> damage record (created on first damage)
    this.fixtures = new Map(); // id -> fixture record
    this.fixtureCells = new Map();
    this.byId = null;
    this.clock = 0;
    this.busy = new Set(); // records with falls pending
    this.collapsedCount = 0;
    this.prepared = new Map(); // id -> record built ahead of damage (idle frames), not yet damaged
  }

  /** The course building with this id (or index when it has none). */
  building(id) {
    if (!this.byId) {
      this.byId = new Map();
      (this.world?.course?.buildings ?? []).forEach((b, i) => { if (!this.byId.has(b.id ?? i)) this.byId.set(b.id ?? i, b); });
      // Registered extras (course.destructibles, e.g. the airport's own buildings): drawn by their own view, not listed
      // in course.buildings, so world.buildingAt does not see them; they need a string or unique id.
      for (const b of this.world?.course?.destructibles ?? []) if (b?.id != null && !this.byId.has(b.id)) this.byId.set(b.id, b);
    }
    let b = this.byId.get(id);
    if (!b && Number.isInteger(id)) b = this.world?.course?.buildings?.[id];
    return b ?? null;
  }

  /** The damage record for a building, created on first use; null for unknown ids or buildings without walls. */
  record(id) {
    let r = this.buildings.get(id);
    if (r) return r;
    r = this.prepared.get(id) ?? this.makeRecord(id);
    if (!r) return null;
    this.prepared.delete(id);
    this.buildings.set(id, r);
    return r;
  }

  /**
   * Work out a building's sections, roof bays and porches ahead of its first damage (the view calls this on idle
   * frames for buildings near the player), so the first hit costs no more than the damage itself. The building
   * stays untouched: buildingDamage(id) is still null. Returns true when a record is ready.
   */
  prepare(id) {
    if (this.buildings.has(id) || this.prepared.has(id)) return true;
    const r = this.makeRecord(id);
    if (!r) return false;
    this.prepared.set(id, r);
    while (this.prepared.size > PREPARED) this.prepared.delete(this.prepared.keys().next().value);
    return true;
  }

  isReady(id) { return this.buildings.has(id) || this.prepared.has(id); }

  makeRecord(id) {
    const b = this.building(id);
    if (!b || !Array.isArray(b.poly) || b.poly.length < 3 || b.pavilion || b.custom) return null;
    const poly0 = b.poly.map(p => [p[0], p[1]]);
    const described = (() => { try { return this.describe?.(b) ?? null; } catch { return null; } })();
    const material = WALL[described?.material] ? described.material : wallClass(b);
    const storeys = storeysOf(b);
    const factor = (KIND_FACTOR[b.kind] ?? 1) * (1 + 0.18 * (storeys - 1));
    const frames = edgeFrames(poly0);
    const floor = Number.isFinite(described?.floor) ? described.floor : this.groundOf(poly0);
    const wallTop = Number.isFinite(described?.wallTop) ? described.wallTop : floor + clamp(b.height ?? 3, 2.4, 40);
    const rise = clamp((b.ridge ?? b.height ?? 0) - (b.height ?? 0), 0.2, 8);
    const r = {
      id, building: b, poly0, frames, material, factor, floor, wallTop, rise, storeys,
      area: Math.abs(signedArea(poly0)), perimeter: frames.reduce((s, f) => s + f.length, 0),
      sections: [], uppers: [], panels: [], porches: [], pending: [],
      parts: (described?.parts ?? []).filter(p => PART[p?.kind] && p.kind !== 'wall'),
      cuts: [], cellChanges: [], panes: [], structural: 0, mechanical: 0, blast: 0, burn: 0, char: 0,
      collapsed: null, collapsing: false, version: 0, lastChar: 0, lastDamageAt: this.clock, capacity: 0, seed: (Math.abs(Number(id) || 0) * 7919) % 9973,
    };
    this.makeSections(r);
    this.makePanels(r);
    for (const p of described?.porches ?? []) this.addPorch(r, p);
    return r;
  }

  groundOf(poly) {
    if (!this.world?.heightAt) return 0;
    let low = Infinity;
    for (const [x, z] of poly) low = Math.min(low, this.world.heightAt(x, z));
    return Number.isFinite(low) ? low + 0.2 : 0;
  }

  jitter(r, k) {
    const s = Math.sin((r.seed + 1) * 12.9898 + k * 78.233) * 43758.5453;
    return s - Math.floor(s);
  }

  /** Split each edge into sections; registered openings become their own (weaker) sections. */
  makeSections(r) {
    const wall = WALL[r.material];
    for (const f of r.frames) {
      if (f.length < 0.3) continue;
      const spans = [];
      for (const p of r.parts) {
        const a = onEdge(f, p.a[0], p.a[1]), b = onEdge(f, p.b[0], p.b[1]);
        if (Math.abs(a.depth) > 0.6 || Math.abs(b.depth) > 0.6) continue;
        const t0 = clamp(Math.min(a.along, b.along), 0, f.length), t1 = clamp(Math.max(a.along, b.along), 0, f.length);
        if (t1 - t0 > 0.5) spans.push({ t0, t1, part: p });
      }
      spans.sort((a, b) => a.t0 - b.t0);
      const pieces = [];
      let at = 0;
      for (const s of spans) {
        if (s.t0 < at) continue;
        if (s.t0 > at + 0.05) pieces.push({ t0: at, t1: s.t0, kind: 'wall' });
        pieces.push({ t0: s.t0, t1: s.t1, kind: s.part.kind, part: s.part });
        at = s.t1;
      }
      if (f.length > at + 0.05) pieces.push({ t0: at, t1: f.length, kind: 'wall' });
      for (const piece of pieces) {
        const span = piece.t1 - piece.t0;
        const count = piece.kind === 'wall' ? Math.max(1, Math.round(span / SECTION)) : Math.max(1, Math.round(span / 3.2));
        for (let k = 0; k < count; k++) {
          const t0 = piece.t0 + span * k / count, t1 = piece.t0 + span * (k + 1) / count;
          const spec = piece.kind === 'wall' ? wall : PART[piece.kind];
          const length = t1 - t0;
          const maxHp = spec.perMetre * length * (piece.kind === 'wall' ? r.factor : 1);
          const section = {
            index: r.sections.length, edge: f.index, t0, t1, length, kind: piece.kind,
            a: edgePoint(f, t0), b: edgePoint(f, t1), maxHp, dealt: 0, state: 'intact',
            weight: PART[piece.kind]?.weight ?? 1, mass: (spec.massPerMetre ?? wall.massPerMetre) * length,
            debris: spec.debris ?? wall.debris, y0: 0, y1: 0, depth: 0, lastHit: null,
            top: piece.part && Number.isFinite(piece.part.y1) ? piece.part.y1 : null,
          };
          r.sections.push(section);
          r.uppers.push({ index: section.index, state: 'standing', support: 1, sag: 0 });
          r.capacity += maxHp * section.weight;
        }
      }
    }
    // Neighbours along the outline (corners count as solid supports).
    for (const s of r.sections) {
      s.prev = r.sections.find(o => o.edge === s.edge && Math.abs(o.t1 - s.t0) < 0.01) ?? null;
      s.next = r.sections.find(o => o.edge === s.edge && Math.abs(o.t0 - s.t1) < 0.01) ?? null;
    }
  }

  /** Roof (and upper floor) bays on a grid over the footprint, each resting on the walls near it. */
  makePanels(r) {
    const xs = r.poly0.map(p => p[0]), zs = r.poly0.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const size = clamp(Math.sqrt(r.area) / 3.2, 2.4, 4.5);
    const span = Math.min(x1 - x0, z1 - z0);
    const reach = Math.max(4.5, span * 0.62);
    const cells = [];
    r.bays = { x0, z0, x1, z1, size };
    for (let x = x0, i = 0; x < x1 - 0.01; x += size, i++) {
      for (let z = z0, j = 0; z < z1 - 0.01; z += size, j++) {
        const cx = x + Math.min(size, x1 - x) / 2, cz = z + Math.min(size, z1 - z) / 2;
        if (pointInPolygon(cx, cz, r.poly0)) cells.push({ x0: x, z0: z, x1: Math.min(x1, x + size), z1: Math.min(z1, z + size), x: cx, z: cz, i, j });
      }
    }
    if (!cells.length) cells.push({ x0, z0, x1, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2, i: 0, j: 0 });
    for (const c of cells) {
      const supporters = [];
      for (const s of r.sections) {
        const d = segmentDistance(c.x, c.z, s.a, s.b);
        if (d <= reach) supporters.push({ section: s.index, w: s.weight / (1 + (d / 2.5) ** 2) });
      }
      r.panels.push({ ...c, index: r.panels.length, size, supporters, neighbours: [], state: 'standing', support: 1, sag: 0,
        threshold: 0.5 + 0.1 * this.jitter(r, r.panels.length), burnAt: 0.5 + 0.35 * this.jitter(r, 100 + r.panels.length) });
    }
    for (const p of r.panels) {
      p.neighbours = r.panels.filter(q => q !== p && Math.abs(q.x - p.x) < size * 1.1 && Math.abs(q.z - p.z) < size * 1.1).map(q => q.index);
    }
  }

  /** A porch roof on posts against a wall (from describe, or registerPorch). Posts become fixtures. */
  addPorch(r, p) {
    if (!Array.isArray(p?.a) || !Array.isArray(p?.b)) return null;
    const index = r.porches.length;
    const id = `${r.id}:porch:${index}`;
    const posts = (p.posts ?? []).map((q, k) => {
      const fid = `${id}:post:${k}`;
      this.registerFixtures([{ id: fid, type: 'post', x: q[0], z: q[1], height: (p.beam ?? r.floor + 2.6) - (p.deck ?? r.floor),
        building: r.id, porch: index, y: p.deck }]);
      return fid;
    });
    const near = nearestEdge(r.frames, (p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2);
    const edge = Number.isInteger(p.edge) ? p.edge : near?.frame.index ?? 0;
    const ta = onEdge(r.frames[edge], p.a[0], p.a[1]).along, tb = onEdge(r.frames[edge], p.b[0], p.b[1]).along;
    const porch = {
      t0: Math.min(ta, tb), t1: Math.max(ta, tb), postsAt: (p.posts ?? []).map(q => [q[0], q[1]]),
      index, id, a: p.a, b: p.b, depth: p.depth ?? 2, deck: p.deck ?? r.floor, beam: p.beam ?? r.floor + 2.6, top: p.top ?? (p.beam ?? r.floor + 2.6) + 0.6,
      edge, posts, state: 'standing', support: 1, sag: 0,
      threshold: 0.45 + 0.1 * this.jitter(r, 300 + index), burnAt: 0.35 + 0.25 * this.jitter(r, 310 + index),
    };
    r.porches.push(porch);
    return porch;
  }

  /** Strength left in a section after fire weakening. */
  remaining(r, s) {
    const weak = 1 - 0.8 * r.burn;
    return Math.max(0, s.maxHp * weak - s.dealt);
  }

  /**
   * Put energy (J) into a building at a world point. kind: 'vehicle' | 'explosion' | 'debris' | 'train' | 'impact' |
   * string. opts: {normal:[nx,nz] pointing out of the wall toward the striker, width (m, contact width; default 2),
   * height (m above floor the hole should reach), time}.
   * @returns {{broke:boolean, consumed:number, residual:number, mass:number, radius:number, sections:number[],
   *   interior?:boolean, collapsed:boolean}|null} null for unknown ids or a building already down.
   */
  damageBuilding(id, point, energy, kind = 'impact', opts = {}) {
    if (kind === 'bullet') return this.bulletHit(id, point, energy, opts);
    const r = this.record(id);
    if (!r || r.collapsed || !(energy > 0) || !Array.isArray(point)) return null;
    r.lastDamageAt = this.clock;
    const [x, , z] = point.length >= 3 ? point : [point[0], 0, point[1]];
    const y = point.length >= 3 && Number.isFinite(point[1]) ? point[1] : r.floor + 0.7;
    const width = Number.isFinite(opts.width) ? opts.width : 2;
    const out = { broke: false, consumed: 0, residual: energy, mass: 0, radius: 0, sections: [], collapsed: false };
    if (energy < IGNORE && kind !== 'explosion') return out;
    r.lastDamageAt = this.clock;
    // A blow from above (falling debris) lands on the roof bays.
    if (kind === 'debris' && y > r.wallTop - 0.3 && pointInPolygon(x, z, r.poly0)) return this.hitRoof(r, x, z, energy, out, opts);
    const near = nearestEdge(r.frames, x, z);
    // Inside the original outline and away from its walls: the back of a breach, or an interior wall.
    if (!near || (near.distance > 0.75 && pointInPolygon(x, z, r.poly0))) return this.pushInterior(r, x, z, energy, kind, width, out, opts);
    const f = near.frame;
    const u = near.along;
    const hit = r.sections.filter(s => s.edge === f.index && s.t1 > u - width / 2 && s.t0 < u + width / 2)
      .sort((a, b) => Math.abs((a.t0 + a.t1) / 2 - u) - Math.abs((b.t0 + b.t1) / 2 - u));
    if (!hit.length) return out;
    let left = energy;
    const holeTop = Number.isFinite(opts.height) ? opts.height
      : kind === 'vehicle' ? 2.05 : kind === 'explosion' ? 2.9 : kind === 'train' ? 3.2 : 2.2;
    for (const [n, s] of hit.entries()) {
      if (s.state === 'broken') continue;
      // The struck section takes the blow; neighbours under the rest of the bumper take what is left over.
      const span = Math.max(0, Math.min(s.t1, u + width / 2) - Math.max(s.t0, u - width / 2));
      const overlap = span / width;
      const share = n === 0 ? left : left * clamp(overlap * 1.6, 0, 1);
      // Only the width the striker meets has to be torn; the rest of the section comes away with it.
      const need = this.remaining(r, s) * (kind === 'explosion' ? 1 : clamp(span / Math.max(0.5, s.t1 - s.t0), 0.45, 1));
      s.lastHit = { along: clamp(u, s.t0, s.t1), y };
      if (share >= need) {
        left -= need;
        out.consumed += need;
        this.breakSection(r, s, { x, z, kind, holeTop, energy: share, normal: opts.normal, time: opts.time });
        out.broke = true;
        out.mass += s.mass;
        out.sections.push(s.index);
      } else {
        // Half the blow goes into the wall; the rest crumples the striker (or is lost to the blast).
        const taken = share * (kind === 'explosion' ? 0.9 : 0.5);
        s.dealt += taken;
        out.consumed += share;
        left -= share;
        const was = s.state;
        if (s.dealt > s.maxHp * CRACK && s.state === 'intact') s.state = 'cracked';
        if (s.state !== was) r.version++;
        emit({ type: 'damage', id: r.id, state: this, section: s.index, part: s.kind, point: [x, y, z],
          normal: opts.normal ?? [-f.inward[0], -f.inward[1]], energy: share, kind, cracked: s.state === 'cracked',
          debris: s.debris, material: r.material, time: opts.time });
      }
      if (left <= 0) break;
    }
    out.residual = Math.max(0, left);
    if (out.broke) {
      const broken = out.sections.map(i => r.sections[i]);
      const t0 = Math.min(...broken.map(s => s.t0)), t1 = Math.max(...broken.map(s => s.t1));
      out.radius = Math.max(1.1, (t1 - t0) / 2 + 0.25);
    }
    this.settle(r, { kind, x, z, time: opts.time });
    out.collapsed = !!r.collapsed || r.collapsing;
    return out;
  }

  /**
   * A bullet or pellet (kind 'bullet', real energies: ~0.5 kJ pistol, ~1.7-3.8 kJ rifle) striking a building wall.
   * It never breaks a section and barely weakens one. Glass (a window pane from glassAt, or a storefront) shatters
   * at any energy and lets the round on; a wall is chipped (a hole) and the round goes through when it carries more
   * than BULLET[class].through. `dir` is the flight direction [x, z] (else -normal). Emits 'shatter' or 'bullet'.
   * Returns {bullet: true, section, part, material, glass, penetrated, residual, exit:[x,y,z]|null, open} or null.
   */
  bulletHit(id, point, energy, { normal, dir, time, glassOnly = false } = {}) {
    const r = this.record(id);
    if (!r || r.collapsed || !(energy > 0) || !Array.isArray(point)) return null;
    r.lastDamageAt = this.clock;
    const [x, , z] = point.length >= 3 ? point : [point[0], 0, point[1]];
    const y = point.length >= 3 && Number.isFinite(point[1]) ? point[1] : r.floor + 1.2;
    const near = nearestEdge(r.frames, x, z);
    if (!near || near.distance > 0.9) return null;
    const f = near.frame, u = near.along;
    const s = r.sections.find(q => q.edge === f.index && u >= q.t0 - 0.05 && u <= q.t1 + 0.05);
    if (!s) return null;
    const n = Array.isArray(normal) ? normal : [-f.inward[0], -f.inward[1]];
    const l = Array.isArray(dir) ? Math.hypot(dir[0], dir[1]) : 0;
    const d = l > 1e-6 ? [dir[0] / l, dir[1] / l] : [-n[0], -n[1]];
    const out = { bullet: true, section: s.index, part: s.kind, material: r.material, glass: false, penetrated: false,
      residual: 0, exit: null, open: false };
    // Into an opening already made (a breach, a fallen wall, a broken pane): nothing there to hit.
    const above = r.uppers[s.index]?.state === 'fallen' ? -Infinity : r.floor + (s.y1 ?? 0);
    if (s.fallen || (s.state === 'broken' && y < above)) return Object.assign(out, { open: true, penetrated: true, residual: energy });
    const storefront = () => {
      const nx = -f.inward[0], nz = -f.inward[1], ta = s.a[0] * -nz + s.a[1] * nx, tb = s.b[0] * -nz + s.b[1] * nx;
      const top = (s.top ?? r.floor + 3) - 0.15;
      return { key: `sf:${s.index}`, box: [Math.min(s.a[0], s.b[0]) - 0.3, r.floor + 0.2, Math.min(s.a[1], s.b[1]) - 0.3,
        Math.max(s.a[0], s.b[0]) + 0.3, top, Math.max(s.a[1], s.b[1]) + 0.3],
        quad: [nx, nz, s.a[0] * nx + s.a[1] * nz, Math.min(ta, tb) + 0.1, Math.max(ta, tb) - 0.1, r.floor + 0.3, top] };
    };
    const pane = s.kind === 'storefront' ? storefront()
      : (() => { try { return this.glassAt?.(r.building, x, y, z, n) ?? null; } catch { return null; } })();
    if (pane?.key != null && Array.isArray(pane.box)) {
      out.glass = true;
      out.penetrated = true;
      out.residual = energy * 0.85;
      if (r.panes.some(p => p.key === pane.key)) return Object.assign(out, { open: true, residual: energy });
      r.panes.push({ key: pane.key, box: pane.box.slice(0, 6), quad: Array.isArray(pane.quad) ? pane.quad.slice(0, 7) : null });
      r.version++;
      emit({ type: 'shatter', id: r.id, state: this, section: s.index, part: s.kind, pane: r.panes[r.panes.length - 1],
        point: [x, y, z], normal: n, dir: d, energy, kind: 'bullet', time });
      return out;
    }
    if (glassOnly) return null;
    const spec = BULLET[s.kind === 'garage-door' ? 'garage-door' : r.material] ?? BULLET.frame;
    out.penetrated = energy > spec.through;
    out.residual = out.penetrated ? (energy - spec.through * 0.5) * 0.5 : 0;
    if (out.penetrated) out.exit = [x + d[0] * spec.thick, y, z + d[1] * spec.thick];
    // A little off the section's strength, never past half of it: rounds alone mark a wall, they do not fell it.
    const was = s.state;
    s.dealt = Math.max(s.dealt, Math.min(s.dealt + energy * 0.03, s.maxHp * 0.5));
    if (s.dealt > s.maxHp * CRACK && s.state === 'intact') { s.state = 'cracked'; r.version++; }
    emit({ type: 'bullet', id: r.id, state: this, section: s.index, part: s.kind, point: [x, y, z], normal: n, dir: d, energy,
      material: r.material, penetrated: out.penetrated, exit: out.exit, cracked: s.state !== was, time });
    return out;
  }

  /** Something heavy landed on the roof: weakens (and may drop) the bay under it. */
  hitRoof(r, x, z, energy, out, opts) {
    let best = null;
    for (const p of r.panels) if (p.state !== 'fallen' && x >= p.x0 - 0.2 && x <= p.x1 + 0.2 && z >= p.z0 - 0.2 && z <= p.z1 + 0.2) best = p;
    if (!best) return out;
    const hp = 18e3 * best.size * best.size * (WALL[r.material].burns > 0.5 ? 1 : 2.5) * (1 - 0.7 * r.burn);
    best.dealt = (best.dealt ?? 0) + energy;
    out.consumed = energy;
    if (best.dealt >= hp) {
      this.schedule(r, { kind: 'roof', index: best.index }, 0);
      out.broke = true;
      out.mass = 120 * best.size * best.size;
    }
    this.settle(r, { kind: 'debris', x, z, time: opts.time });
    return out;
  }

  /** Open a section: a notch in the collision outline, cleared cells, and a 'break' event for the view. */
  breakSection(r, s, { x, z, kind, holeTop, energy, normal, time, depth, top, remote }) {
    const f = r.frames[s.edge];
    s.state = 'broken';
    s.dealt = s.maxHp;
    const spec = PART[s.kind] ?? PART.wall;
    const wanted = kind === 'explosion' || kind === 'train' ? 3.4 : spec.depth;
    const room = availableDepth(r.poly0, f, s.t0, s.t1);
    // A break another player made arrives with its own depth and height (remote), so every client cuts the same hole.
    s.depth = Number.isFinite(depth) ? Math.min(depth, room) : Math.min(wanted, room);
    s.y0 = -0.4;
    s.y1 = Number.isFinite(top) ? top : s.top != null ? s.top - r.floor + 0.05 : Math.min(holeTop, r.wallTop - r.floor - 0.25);
    s.kindOfBreak = kind;
    r.cuts.push({ edge: s.edge, t0: s.t0, t1: s.t1, depth: s.depth });
    this.applyOutline(r);
    r.version++;
    const u = (s.t0 + s.t1) / 2;
    emit({ type: 'break', id: r.id, state: this, section: s.index, part: s.kind, kind, energy,
      a: s.a, b: s.b, y0: r.floor + s.y0, y1: r.floor + s.y1, depth: s.depth,
      point: [x ?? edgePoint(f, u)[0], r.floor + Math.min(1, s.y1 / 2), z ?? edgePoint(f, u)[1]],
      normal: normal ?? [-f.inward[0], -f.inward[1]], inward: f.inward, debris: s.debris, material: r.material,
      mass: s.mass, time, remote: !!remote });
  }

  /** Deepen the breach nearest an interior contact (a car shoving through partitions and furniture). */
  pushInterior(r, x, z, energy, kind, width, out, opts) {
    let best = null;
    for (const s of r.sections) {
      if (s.state !== 'broken') continue;
      const f = r.frames[s.edge];
      const p = onEdge(f, x, z);
      if (p.along < s.t0 - 0.6 || p.along > s.t1 + 0.6 || p.depth < 0) continue;
      const gap = Math.abs(p.depth - s.depth);
      if (!best || gap < best.gap) best = { s, f, gap };
    }
    if (!best || best.gap > 1.2) return out;
    const { s, f } = best;
    const room = availableDepth(r.poly0, f, s.t0, s.t1);
    if (s.depth >= room - 0.05) return out;
    const need = INTERIOR * width * (1 - 0.6 * r.burn);
    if (energy < need) {
      out.consumed = energy * 0.5;
      return out;
    }
    const step = Math.min(room - s.depth, 2.6);
    s.depth += step;
    const cut = r.cuts.find(c => c.edge === s.edge && c.t0 === s.t0 && c.t1 === s.t1);
    if (cut) cut.depth = s.depth;
    this.applyOutline(r);
    r.version++;
    r.mechanical += 0.04;
    out.broke = true;
    out.interior = true;
    out.consumed = need;
    out.residual = energy - need;
    out.mass = 90 * width;
    out.radius = Math.max(1.1, s.length / 2);
    out.sections.push(s.index);
    emit({ type: 'break', id: r.id, state: this, section: s.index, part: 'interior', kind, energy, a: s.a, b: s.b,
      y0: r.floor + s.y0, y1: r.floor + s.y1, depth: s.depth, point: [x, r.floor + 0.8, z],
      normal: opts.normal ?? [-f.inward[0], -f.inward[1]], inward: f.inward, debris: 'interior', material: r.material,
      mass: out.mass, time: opts.time });
    this.settle(r, { kind, x, z, time: opts.time });
    out.collapsed = !!r.collapsed || r.collapsing;
    return out;
  }

  /** Rebuild the building's collision outline from its cuts and clear the BUILDING cells they uncover. */
  applyOutline(r) {
    const b = r.building;
    if (r.collapsed?.style === 'rubble') {
      b.poly = [];
      return;
    }
    const { poly, cuts } = notchedOutline(r.poly0, r.cuts, r.frames);
    b.poly = poly;
    r.openCuts = cuts;
    // Raster cells round the breach go too (the outline itself still blocks what is left of the wall); cells of
    // neighbouring buildings stay.
    const cell = this.world?.course?.surface?.cell ?? 1;
    const own = (x, z) => { const o = this.world.buildingAt?.(x, z); return !o || o === b; };
    for (const c of cuts) {
      const ring = cutQuad(r.frames[c.edge], c, cell * 0.75, cell * 0.75);
      r.cellChanges.push(...clearCells(this.world, ring, SURFACE.PATH, own));
    }
  }

  // ---------- support graph ----------

  /** How much a section's wall carries at the top: 1 whole, less when its own lower part or neighbours are gone. */
  bearing(r, s) {
    const up = r.uppers[s.index];
    if (up.state === 'fallen') return 0;
    const fire = 1 - smooth(0.45, 1, r.burn + 0.15 * this.jitter(r, 500 + s.index)) * WALL[r.material].burns;
    if (s.state !== 'broken') return (s.state === 'cracked' ? 0.85 : 1) * fire;
    return 0.55 * up.support * fire;
  }

  /** Recompute supports, mark sags and schedule what can no longer stand. Call after any change. */
  settle(r, { kind = 'impact', x, z, time } = {}) {
    if (r.collapsed) return;
    let changed = false;
    // The wall above a broken section hangs on its neighbours (a header spans one missing section).
    for (const s of r.sections) {
      const up = r.uppers[s.index];
      if (up.state !== 'standing') continue;
      let support = 1;
      if (s.state === 'broken') {
        const side = (o) => !o ? 1 : o.state === 'broken' ? 0 : (r.uppers[o.index].state === 'fallen' ? 0 : 1);
        support = 0.5 * (side(s.prev) + side(s.next));
      }
      support *= 1 - smooth(0.55, 1, r.burn + 0.15 * this.jitter(r, 600 + s.index)) * WALL[r.material].burns;
      const sag = s.state === 'broken' ? smooth(1, 0.2, support) : 0;
      if (Math.abs(sag - up.sag) > 0.08) { up.sag = sag; changed = true; }
      up.support = support;
      if (support < 0.3) this.schedule(r, { kind: 'upper', index: s.index }, 0.25 + 0.5 * this.jitter(r, 700 + s.index));
    }
    // Roof bays on the walls near them and on their neighbours.
    const interiorFire = 1 - smooth(0.3, 0.9, r.burn);
    for (const p of r.panels) {
      if (p.state !== 'standing') continue;
      let sum = 0, weight = 0.35;
      sum += 0.35 * interiorFire * (r.collapsing ? 0 : 1);
      for (const { section, w } of p.supporters) { sum += w * this.bearing(r, r.sections[section]); weight += w; }
      const walls = sum / weight;
      const standing = p.neighbours.length ? p.neighbours.filter(i => r.panels[i].state === 'standing').length / p.neighbours.length : 1;
      const own = 1 - smooth(p.burnAt - 0.25, p.burnAt + 0.1, r.burn) * (WALL[r.material].burns > 0.5 ? 1 : 0.85);
      const support = (0.7 * walls + 0.3 * standing) * own;
      const sag = smooth(0.92, p.threshold, support);
      if (Math.abs(sag - p.sag) > 0.08) { p.sag = sag; changed = true; }
      p.support = support;
      if (support < p.threshold) this.schedule(r, { kind: 'roof', index: p.index }, 0.35 + 0.8 * this.jitter(r, 800 + p.index));
    }
    // Porch roofs on their posts and the wall behind.
    for (const p of r.porches) {
      if (p.state !== 'standing') continue;
      const alive = p.posts.length ? p.posts.filter(id => this.fixtures.get(id)?.state !== 'down').length / p.posts.length : 1;
      const behind = r.sections.filter(s => s.edge === p.edge);
      const wall = behind.length ? behind.reduce((a, s) => a + this.bearing(r, s), 0) / behind.length : 1;
      const fire = 1 - smooth(p.burnAt - 0.2, p.burnAt + 0.1, r.burn);
      const support = (0.62 * alive + 0.38 * wall) * fire;
      const sag = smooth(1, p.threshold, support);
      if (Math.abs(sag - p.sag) > 0.08) { p.sag = sag; changed = true; }
      p.support = support;
      if (support < p.threshold) this.schedule(r, { kind: 'porch', index: p.index }, 0.6 + 0.9 * this.jitter(r, 900 + p.index));
    }
    if (changed) {
      r.version++;
      emit({ type: 'sag', id: r.id, state: this, time });
    }
    this.measure(r);
    const fallen = r.panels.filter(p => p.state === 'fallen').length / Math.max(1, r.panels.length);
    // Fire alone weakens and drops roof bays; the fire model decides when the rest goes (collapseBuilding), or burn 0.9.
    // (Whatever triggered this settle: bays a fire dropped earlier must not fell the house on the next knock-on.)
    const fireOnly = r.burn > 0 && r.burn < 0.9 && (r.wallShare ?? 0) + r.mechanical + r.blast < 0.3;
    if (!r.collapsing && !fireOnly && (r.structural >= 1 || fallen >= FALLEN_SHARE)) this.beginCollapse(r, { kind, x, z, time });
  }

  measure(r) {
    let lost = 0;
    for (const s of r.sections) lost += Math.min(s.dealt, s.maxHp) * s.weight;
    const wallShare = r.capacity > 0 ? lost / (r.capacity * COLLAPSE_SHARE) : 0;
    r.wallShare = wallShare;
    const fallen = r.panels.filter(p => p.state === 'fallen').length / Math.max(1, r.panels.length);
    r.structural = Math.max(wallShare + r.mechanical + r.blast, fallen / FALLEN_SHARE, r.collapsed ? 1 : 0);
  }

  /** Queue an element to fall `delay` seconds from now (sooner wins). */
  schedule(r, element, delay) {
    const at = this.clock + Math.max(0, delay);
    const old = r.pending.find(e => e.kind === element.kind && e.index === element.index);
    if (old) { old.at = Math.min(old.at, at); return; }
    r.pending.push({ ...element, at });
    this.busy.add(r);
  }

  /** Advance falls that are due. Call once a frame with the frame time. */
  update(dt, time) {
    if (!(dt > 0)) return;
    this.clock += Math.min(dt, 0.25);
    if (!Number.isFinite(time)) time = this.clock;
    for (const r of [...this.busy]) {
      const due = r.pending.filter(e => e.at <= this.clock).sort((a, b) => a.at - b.at);
      if (!due.length) continue;
      r.pending = r.pending.filter(e => e.at > this.clock);
      for (const e of due) this.fall(r, e, time);
      if (!r.collapsed) this.settle(r, { kind: r.collapsing ? r.collapsing.kind : 'impact', time });
      if (r.collapsing && !r.collapsed && !r.pending.length) this.finishCollapse(r, time);
      if (!r.pending.length) this.busy.delete(r);
    }
  }

  /** One element comes down: mark it and tell the view what fell (a box in the world). */
  fall(r, e, time) {
    const out = { type: 'fall', id: r.id, state: this, element: e.kind, index: e.index, material: r.material, time,
      debris: WALL[r.material].debris, char: r.char };
    if (e.kind === 'upper') {
      const up = r.uppers[e.index];
      if (!up || up.state === 'fallen') return;
      up.state = 'fallen';
      const s = r.sections[e.index], f = r.frames[s.edge];
      const y0 = s.state === 'broken' ? r.floor + s.y1 : r.floor + 0.5;
      up.y0 = y0;
      const mid = edgePoint(f, (s.t0 + s.t1) / 2);
      Object.assign(out, { center: [mid[0], (y0 + r.wallTop) / 2, mid[1]], size: [s.length, Math.max(0.3, r.wallTop - y0), 0.22],
        axis: f.dir, inward: f.inward, mass: s.mass * Math.max(0.3, r.wallTop - y0) / 2.6, a: s.a, b: s.b, y0, y1: r.wallTop });
    } else if (e.kind === 'wall') {
      const s = r.sections[e.index];
      if (!s || s.fallen) return;
      s.fallen = true;
      r.uppers[e.index].state = 'fallen';
      const f = r.frames[s.edge];
      const y0 = r.floor + 0.4 + 0.9 * this.jitter(r, 1000 + s.index);
      s.fallY0 = y0;
      const mid = edgePoint(f, (s.t0 + s.t1) / 2);
      Object.assign(out, { center: [mid[0], (y0 + r.wallTop) / 2, mid[1]], size: [s.length, Math.max(0.3, r.wallTop - y0), 0.22],
        axis: f.dir, inward: f.inward, mass: s.mass, a: s.a, b: s.b, y0, y1: r.wallTop, lean: r.collapsing?.lean });
    } else if (e.kind === 'roof') {
      const p = r.panels[e.index];
      if (!p || p.state === 'fallen') return;
      p.state = 'fallen';
      Object.assign(out, { center: [p.x, r.wallTop + r.rise * 0.45, p.z], size: [p.x1 - p.x0, 0.28 + 0.1 * (r.storeys - 1), p.z1 - p.z0],
        axis: [1, 0], mass: 140 * (p.x1 - p.x0) * (p.z1 - p.z0) * (r.storeys > 1 ? 2.2 : 1), x0: p.x0, z0: p.z0, x1: p.x1, z1: p.z1,
        y0: r.wallTop - 0.3, y1: r.wallTop + r.rise + 0.5, floors: r.storeys });
    } else if (e.kind === 'porch') {
      const p = r.porches[e.index];
      if (!p || p.state === 'fallen') return;
      p.state = 'fallen';
      for (const id of p.posts) { const f = this.fixtures.get(id); if (f && f.state !== 'down') { f.state = 'down'; f.dir = null; } }
      const f = r.frames[p.edge];
      const mid = [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2];
      const len = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]);
      Object.assign(out, { center: [mid[0] - f.inward[0] * p.depth / 2, (p.beam + p.top) / 2, mid[1] - f.inward[1] * p.depth / 2],
        size: [len, Math.max(0.2, p.top - p.beam), p.depth], axis: f.dir, inward: f.inward, mass: 90 * len * p.depth, a: p.a, b: p.b,
        y0: p.beam - 0.2, y1: p.top + 0.3, hinge: p.beam });
    } else return;
    r.version++;
    emit(out);
  }

  /** The rest comes down over a second or two: roof bays first, then the walls (masonry shells keep theirs). */
  beginCollapse(r, { kind = 'impact', x, z, time, style } = {}) {
    if (r.collapsing || r.collapsed) return;
    const shell = style ?? (kind === 'fire' && WALL[r.material].burns === 0 ? 'shell' : 'rubble');
    const xs = r.poly0.map(p => p[0]), zs = r.poly0.map(p => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const d = Number.isFinite(x) && Number.isFinite(z) ? Math.hypot(cx - x, cz - z) : 0;
    const lean = d > 0.5 ? [(cx - x) / d, (cz - z) / d] : [0, 0];
    r.collapsing = { kind, style: shell, lean, point: [cx, r.floor, cz] };
    // Bays fall in order of distance from where it gave way.
    const ox = Number.isFinite(x) ? x : cx, oz = Number.isFinite(z) ? z : cz;
    for (const p of r.panels) {
      if (p.state === 'fallen') continue;
      this.schedule(r, { kind: 'roof', index: p.index }, 0.15 + Math.hypot(p.x - ox, p.z - oz) * 0.09 + 0.35 * this.jitter(r, 1100 + p.index));
    }
    for (const p of r.porches) if (p.state !== 'fallen') this.schedule(r, { kind: 'porch', index: p.index }, 0.4 + 0.6 * this.jitter(r, 1200 + p.index));
    if (shell === 'rubble') {
      const last = Math.max(0.6, ...r.pending.map(e => e.at - this.clock));
      for (const s of r.sections) {
        if (s.fallen) continue;
        const mid = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
        this.schedule(r, { kind: 'wall', index: s.index }, last * 0.55 + Math.hypot(mid[0] - ox, mid[1] - oz) * 0.05 + 0.5 * this.jitter(r, 1300 + s.index));
      }
    }
    r.version++;
    emit({ type: 'collapse-start', id: r.id, state: this, kind, style: shell, lean, point: [cx, r.floor, cz], origin: [ox, oz], time });
    if (!r.pending.length) this.finishCollapse(r, time);
  }

  finishCollapse(r, time) {
    if (r.collapsed) return;
    const { kind, style, lean, point } = r.collapsing;
    r.collapsed = { kind, style, lean, time: time ?? null };
    r.lastDamageAt = this.clock;
    r.structural = Math.max(1, r.structural);
    this.collapsedCount++;
    if (style === 'rubble') {
      r.building.poly = [];
      const pad = (this.world?.course?.surface?.cell ?? 1) * 0.75;
      r.cellChanges.push(...clearCells(this.world, grownOutline(r.poly0, pad), SURFACE.PATH));
    }
    r.version++;
    emit({ type: 'collapse', id: r.id, state: this, kind, style, lean, point, material: r.material,
      area: r.area, height: r.wallTop - r.floor, time });
  }

  /** Legacy single-step entry (kept for callers): start the collapse now. */
  collapse(r, opts = {}) { this.beginCollapse(r, opts); }

  // ---------- blasts, generic impacts and fire ----------

  /**
   * Blast at a point: every building wall and fixture within reach takes energy by the solid angle it fills. A blast
   * inside a footprint is confined and hits the structure hard. energy in J (1 kg TNT is about 4.2e6 J).
   * @returns {{buildings: Array<{id, broke:boolean, sections:number[]}>, fixtures: Array<{id, state:string}>}}
   */
  explode(point, energy, { radius, time, source } = {}) {
    const [x, y, z] = point;
    const reach = Number.isFinite(radius) ? radius : clamp(Math.cbrt(energy / 4.2e6) * 14, 4, 60);
    const out = { buildings: [], fixtures: [] };
    for (const b of this.buildingsNear(x, z, reach)) {
      const id = this.idOf(b);
      const r = this.record(id);
      if (!r || r.collapsed) continue;
      const inside = pointInPolygon(x, z, r.poly0);
      const res = { id, broke: false, sections: [] };
      for (const s of r.sections) {
        if (s.state === 'broken') continue;
        const mid = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
        const d = Math.max(1, Math.hypot(mid[0] - x, mid[1] - z, (r.floor + 1.4) - (y ?? r.floor)));
        if (d > reach) continue;
        const area = s.length * Math.min(3, r.wallTop - r.floor);
        const got = energy * area / (4 * Math.PI * d * d) * (inside ? 3 : 1);
        if (got < IGNORE) continue;
        const f = r.frames[s.edge];
        const p = edgePoint(f, (s.t0 + s.t1) / 2);
        const result = this.damageBuilding(id, [p[0], r.floor + 1.2, p[1]], got, 'explosion',
          { width: s.length * 0.9, normal: inside ? [f.inward[0], f.inward[1]] : [-f.inward[0], -f.inward[1]], time, source });
        if (result?.broke) { res.broke = true; res.sections.push(...result.sections); }
        if (r.collapsing) break;
      }
      if (!r.collapsing) {
        r.blast += inside ? energy / Math.max(1, r.capacity * 0.6) : 0;
        for (const p of r.panels) {
          const d = Math.max(1, Math.hypot(p.x - x, p.z - z, r.wallTop - (y ?? r.floor)));
          if (d < reach) p.dealt = (p.dealt ?? 0) + energy * p.size * p.size / (4 * Math.PI * d * d) * (inside ? 3 : 0.6);
          if ((p.dealt ?? 0) > 18e3 * p.size * p.size) this.schedule(r, { kind: 'roof', index: p.index }, 0.05 + 0.2 * this.jitter(r, 1400 + p.index));
        }
        this.settle(r, { kind: 'explosion', x, z, time });
      }
      out.buildings.push(res);
    }
    for (const f of this.fixturesNear(x, z, reach)) {
      const d = Math.max(0.8, Math.hypot(f.x - x, f.z - z));
      const got = energy * 1.2 / (4 * Math.PI * d * d);
      const dir = [(f.x - x) / d, (f.z - z) / d];
      const r = this.damageFixture(f.id, [f.x, (y ?? 0) + 1, f.z], got, 'explosion', { dir, time });
      if (r && r.state !== 'standing') out.fixtures.push({ id: f.id, state: r.state });
    }
    emit({ type: 'explosion', state: this, point: [x, y, z], energy, radius: reach, time, source });
    return out;
  }

  /**
   * A generic blow at a world point (a train, a falling slab, a wrecking ram): the building whose wall is within
   * `radius` (default 1.2 m) takes it, else the nearest standing fixture. opts as damageBuilding plus {radius}.
   * @returns {{building?: object, fixture?: object}|null}
   */
  impactAt(point, energy, { kind = 'impact', normal, radius = 1.2, time, width, dir } = {}) {
    const [x, y, z] = point.length >= 3 ? point : [point[0], 0, point[1]];
    let best = null;
    for (const b of this.buildingsNear(x, z, radius)) {
      const id = b.id ?? this.world.course.buildings.indexOf(b);
      const poly = this.buildings.get(id)?.poly0 ?? b.poly;
      if (!poly?.length) continue;
      const frames = edgeFrames(poly);
      const near = nearestEdge(frames, x, z);
      const d = pointInPolygon(x, z, poly) ? 0 : near?.distance ?? Infinity;
      if (d <= radius && (!best || d < best.d)) best = { id, d };
    }
    if (best) {
      const result = this.damageBuilding(best.id, [x, y, z], energy, kind, { normal, time, width, dir });
      if (result) return { building: { id: best.id, ...result } };
    }
    let fixture = null;
    for (const f of this.fixturesNear(x, z, radius + 0.5)) {
      const d = Math.hypot(f.x - x, f.z - z);
      if (!fixture || d < fixture.d) fixture = { f, d };
    }
    if (fixture) {
      const result = this.damageFixture(fixture.f.id, [x, y, z], energy, kind, { dir: dir ?? (normal ? [-normal[0], -normal[1]] : null), time });
      if (result) return { fixture: { id: fixture.f.id, ...result } };
    }
    return null;
  }

  /**
   * Index the buildings on a 32 m grid, at most `count` more of them per call (idle frames pass a slice); returns
   * true when the index is complete.
   */
  indexBuildings(count = Infinity) {
    const extra = this.world?.course?.destructibles;
    const list = extra?.length ? (this.indexList ??= [...(this.world.course.buildings ?? []), ...extra]) : this.world?.course?.buildings ?? [];
    if (!this.grid) { this.grid = new Map(); this.gridAt = 0; }
    const end = Math.min(list.length, this.gridAt + count);
    for (; this.gridAt < end; this.gridAt++) {
      const b = list[this.gridAt];
      const xs = (b.poly ?? []).map(p => p[0]), zs = (b.poly ?? []).map(p => p[1]);
      if (xs.length) {
        const box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
        b.__destructBox = box;
        b.__destructId = b.id ?? this.gridAt;
        for (let gx = Math.floor(box[0] / 32); gx <= Math.floor(box[2] / 32); gx++) {
          for (let gz = Math.floor(box[1] / 32); gz <= Math.floor(box[3] / 32); gz++) {
            const k = cellKey(gx, gz);
            if (!this.grid.has(k)) this.grid.set(k, []);
            this.grid.get(k).push(b);
          }
        }
      }
    }
    return this.gridAt >= list.length;
  }

  /** A course building's damage id (its id, or its index when it has none). */
  idOf(b) { return b?.__destructId ?? b?.id ?? this.world?.course?.buildings?.indexOf(b); }

  buildingsNear(x, z, reach) {
    const out = [];
    this.indexBuildings();
    const x0 = Math.floor((x - reach) / 32), x1 = Math.floor((x + reach) / 32), z0 = Math.floor((z - reach) / 32), z1 = Math.floor((z + reach) / 32);
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const list = this.grid.get(cellKey(gx, gz));
        if (!list) continue;
        for (const b of list) {
          const box = b.__destructBox;
          const dx = Math.max(box[0] - x, 0, x - box[2]), dz = Math.max(box[1] - z, 0, z - box[3]);
          // A building in several squares is found in each of them.
          if (dx * dx + dz * dz <= reach * reach && ((x0 === x1 && z0 === z1) || !out.includes(b))) out.push(b);
        }
      }
    }
    return out;
  }

  /**
   * Fire: add heat. intensity 0..1 (1 = fully involved), dt seconds. Burning chars the building, weakens every wall
   * section and support; roof bays then fall one by one and the building comes down (masonry stands as a gutted
   * shell). Returns buildingDamage(id).
   */
  heatBuilding(id, intensity, dt, { time } = {}) {
    const r = this.record(id);
    if (!r || !(intensity > 0) || !(dt > 0)) return this.buildingDamage(id);
    if (r.collapsed && r.burn >= 1) return this.buildingDamage(id);
    this.setBurn(r, r.burn + clamp(intensity, 0, 1) * dt / WALL[r.material].burnSeconds, time);
    return this.buildingDamage(id);
  }

  /** Fire: set how far the fire has consumed the building, 0..1 (absolute, for a fire model with its own clock). */
  setBuildingBurn(id, burn, { time } = {}) {
    const r = this.record(id);
    if (!r) return null;
    this.setBurn(r, burn, time);
    return this.buildingDamage(id);
  }

  setBurn(r, burn, time) {
    const before = r.burn;
    r.burn = clamp(Number.isFinite(burn) ? burn : 0, r.burn, 1);
    const char = clamp(Math.max(r.char, r.burn * 1.6), 0, 1);
    this.setChar(r, char, time);
    if (!r.collapsed && r.burn - (r.lastSettleBurn ?? 0) >= 0.02 || (r.burn >= 1 && before < 1)) {
      r.lastSettleBurn = r.burn;
      this.settle(r, { kind: 'fire', time });
      if (r.burn >= 0.97 && !r.collapsing) this.beginCollapse(r, { kind: 'fire', time });
    }
  }

  /** Visual char only, 0..1 (soot and scorch on the walls and roof). */
  charBuilding(id, char, { time } = {}) {
    const r = this.record(id);
    if (!r) return null;
    this.setChar(r, clamp(char, r.char, 1), time);
    return this.buildingDamage(id);
  }

  setChar(r, char, time) {
    r.char = char;
    if (char - r.lastChar >= 0.05 || (char >= 1 && r.lastChar < 1)) {
      r.lastChar = char;
      r.version++;
      emit({ type: 'char', id: r.id, state: this, char, burn: r.burn, time });
    }
  }

  /**
   * Apply one op another player's game sent (destruct-view.js relays them over roam-net), so every player sees the
   * same damage. Ops are short arrays and each is idempotent:
   *   ['b', id, section, depth, top, kind]   a wall section broke (or a breach deepened): depth in from the wall,
   *                                          top = hole top above the floor
   *   ['r', id, element, index]              an element fell: 'upper' | 'wall' | 'roof' | 'porch'
   *   ['c', id, style, x, z, kind]           the building began to come down, starting from (x, z)
   *   ['f', fixtureId, dirX, dirZ, kind]     a fixture went down toward dir
   *   ['g', id, x, y, z, nx, nz]             a window pane was shot out at (x, y, z) (wall normal nx, nz)
   * The events it emits carry remote: true. Returns true when it changed anything.
   */
  applyRemote(op, { time } = {}) {
    if (!Array.isArray(op) || typeof op[0] !== 'string') return false;
    const [k, id] = op;
    if (typeof id !== 'number' && typeof id !== 'string') return false;
    const num = (v, d) => (Number.isFinite(v) ? v : d);
    const kind = typeof op[5] === 'string' && REMOTE_KINDS.has(op[5]) ? op[5] : 'impact';
    if (k === 'f') {
      const f = this.fixtures.get(id);
      if (!f || f.state === 'down') return false;
      const fk = typeof op[4] === 'string' && REMOTE_KINDS.has(op[4]) ? op[4] : 'impact';
      this.remote = true;
      try { this.damageFixture(id, [f.x, f.y ?? 0, f.z], f.hp - f.dealt + 1, fk, { dir: [num(op[2], 1), num(op[3], 0)], time }); } finally { this.remote = false; }
      return true;
    }
    const r = this.record(id);
    if (!r) return false;
    this.remote = true;
    try {
      if (k === 'b') {
        const s = r.sections[op[2]];
        if (!s || r.collapsed?.style === 'rubble') return false;
        const depth = num(op[3], NaN), top = num(op[4], NaN);
        if (s.state === 'broken') {
          if (!(depth > s.depth + 0.05)) return false;
          s.depth = Math.min(depth, availableDepth(r.poly0, r.frames[s.edge], s.t0, s.t1));
          const cut = r.cuts.find(c => c.edge === s.edge && c.t0 === s.t0 && c.t1 === s.t1);
          if (cut) cut.depth = s.depth;
          this.applyOutline(r);
          r.version++;
          const f = r.frames[s.edge];
          const m = edgePoint(f, (s.t0 + s.t1) / 2);
          emit({ type: 'break', id: r.id, state: this, section: s.index, part: 'interior', kind, energy: 0, a: s.a, b: s.b,
            y0: r.floor + s.y0, y1: r.floor + s.y1, depth: s.depth, point: [m[0] + f.inward[0] * s.depth, r.floor + 0.8, m[1] + f.inward[1] * s.depth],
            normal: [-f.inward[0], -f.inward[1]], inward: f.inward, debris: 'interior', material: r.material, mass: 0, time, remote: true });
          return true;
        }
        this.breakSection(r, s, { kind, holeTop: 2.05, depth, top: top > 0.3 ? top : undefined, energy: 0, time, remote: true });
        r.mechanical += 0.04;
        this.settle(r, { kind, time });
        return true;
      }
      if (k === 'r') {
        const element = op[2];
        if (!['upper', 'wall', 'roof', 'porch'].includes(element) || !Number.isInteger(op[3])) return false;
        const v = r.version;
        r.pending = r.pending.filter(e => !(e.kind === element && e.index === op[3]));
        this.fall(r, { kind: element, index: op[3] }, time);
        if (r.version === v) return false;
        if (!r.collapsed) this.settle(r, { kind: r.collapsing ? r.collapsing.kind : kind, time });
        if (r.collapsing && !r.collapsed && !r.pending.length) this.finishCollapse(r, time);
        return true;
      }
      if (k === 'g') {
        if (![op[2], op[3], op[4]].every(Number.isFinite)) return false;
        const v = r.panes.length;
        const nn = Number.isFinite(op[5]) && Number.isFinite(op[6]) ? [op[5], op[6]] : undefined;
        const hit = this.bulletHit(id, [op[2], op[3], op[4]], 500, { normal: nn, time, glassOnly: true });
        return !!hit?.glass && r.panes.length > v;
      }
      if (k === 'c') {
        if (r.collapsing || r.collapsed) return false;
        const style = op[2] === 'shell' || op[2] === 'rubble' ? op[2] : undefined;
        this.beginCollapse(r, { kind, style, x: num(op[3], undefined), z: num(op[4], undefined), time });
        return true;
      }
      return false;
    } finally { this.remote = false; }
  }

  /** Bring a building down on demand (e.g. a fire model's own collapse moment). It still falls part by part. */
  collapseBuilding(id, { kind = 'impact', style, point, time } = {}) {
    const r = this.record(id);
    if (!r) return null;
    this.beginCollapse(r, { kind, style, x: point?.[0], z: point?.[point.length - 1], time });
    return this.buildingDamage(id);
  }

  /**
   * A summary for game code: null when the building has never been touched.
   * {id, material, structural 0..1+, burn, char, collapsing, collapsed: null|{kind, style, lean}, broken, cracked,
   *  sections, holes: [{a:[x,z], b:[x,z], y0, y1, depth, part}], roof: {bays, fallen, sagging}, porches}
   */
  buildingDamage(id) {
    const r = this.buildings.get(id);
    if (!r) return null;
    const holes = r.sections.filter(s => s.state === 'broken')
      .map(s => ({ a: s.a, b: s.b, y0: r.floor + s.y0, y1: r.floor + s.y1, depth: s.depth, part: s.kind }));
    return {
      id, material: r.material, structural: Math.min(r.structural, 1.5), burn: r.burn, char: r.char,
      collapsing: !!r.collapsing && !r.collapsed, collapsed: r.collapsed, broken: holes.length,
      cracked: r.sections.filter(s => s.state === 'cracked').length, sections: r.sections.length, holes,
      roof: { bays: r.panels.length, fallen: r.panels.filter(p => p.state === 'fallen').length, sagging: r.panels.filter(p => p.state === 'standing' && p.sag > 0.15).length },
      porches: r.porches.map(p => ({ state: p.state, sag: p.sag, posts: p.posts.length })),
      panes: r.panes.length, version: r.version, floor: r.floor, wallTop: r.wallTop,
    };
  }

  /** Wall sections as they stand: [{index, a, b, kind, state: 'intact'|'cracked'|'broken', strength 0..1}]. */
  solidSections(id) {
    const r = this.buildings.get(id) ?? this.record(id);
    if (!r) return [];
    return r.sections.map(s => ({ index: s.index, a: s.a, b: s.b, kind: s.kind, state: r.collapsed || s.fallen ? 'broken' : s.state,
      strength: r.collapsed || s.fallen ? 0 : this.remaining(r, s) / s.maxHp }));
  }

  /** True where a building wall or footprint (after breaches and collapses) still blocks movement. */
  solidAt(x, z) {
    return !!this.world?.buildingAt?.(x, z);
  }

  /** Every damaged building id (for views and debugging). */
  damagedIds() { return [...this.buildings.keys()]; }

  /** Put one building back (or every building and fixture with no id), restoring outlines and cells. */
  reset(id) {
    const ids = id == null ? [...this.buildings.keys()] : [id];
    for (const key of ids) {
      const r = this.buildings.get(key);
      if (!r) continue;
      restoreCells(r.cellChanges);
      r.building.poly = r.poly0.map(p => [p[0], p[1]]);
      this.buildings.delete(key);
      this.busy.delete(r);
      for (const p of r.porches) for (const fid of p.posts) this.fixtures.delete(fid);
      emit({ type: 'reset', id: key, state: this });
    }
    if (this.world) this.world.wallResets = (this.world.wallResets ?? 0) + 1; // vehicle.js openGround looks again
    if (id == null) {
      for (const f of this.fixtures.values()) { f.state = 'standing'; f.dealt = 0; f.lean = 0; f.dir = null; delete f.downAt; }
      emit({ type: 'reset', id: null, state: this });
    }
  }

  /** Put one knocked-down street fixture back in place cleanly. */
  resetFixture(id) {
    const f = this.fixtures.get(id);
    if (!f || f.state === 'standing') return false;
    f.state = 'standing';
    f.dealt = 0;
    f.lean = 0;
    f.dir = null;
    delete f.downAt;
    delete f.gap;
    emit({ type: 'fixture', id, state: this, fixture: f, condition: 'reset' });
    return true;
  }

  // ---------- fixtures ----------

  /**
   * Register street fixtures: [{id, type, x, z, heading?, x2?, z2?, height?, r?, hp?, mass?, y?, source?}]. type is a
   * FIXTURE key ('pole', 'light', 'hydrant', 'mailbox', 'sign', 'post', 'fence', 'tree', ...). Re-registering an id
   * keeps its damage. Returns the number registered.
   */
  registerFixtures(list) {
    let n = 0;
    for (const item of list ?? []) {
      const spec = FIXTURE[item?.type];
      if (!spec || !Number.isFinite(item.x) || !Number.isFinite(item.z) || item.id == null) continue;
      if (this.fixtures.has(item.id)) continue;
      const f = {
        ...item, spec, hp: item.hp ?? spec.hp, mass: item.mass ?? spec.mass, r: item.r ?? spec.r,
        height: item.height ?? spec.height, material: item.material ?? spec.material, state: 'standing', dealt: 0, lean: 0, dir: null,
      };
      this.fixtures.set(item.id, f);
      const key = cellKey(Math.floor(f.x / 16), Math.floor(f.z / 16));
      if (!this.fixtureCells.has(key)) this.fixtureCells.set(key, []);
      this.fixtureCells.get(key).push(f);
      n++;
    }
    return n;
  }

  /** Standing or leaning fixtures within r metres (fills and returns `out`); `all` includes those down. */
  fixturesNear(x, z, r, out = [], all = false) {
    out.length = 0;
    for (let i = Math.floor((x - r - 8) / 16); i <= Math.floor((x + r + 8) / 16); i++) {
      for (let j = Math.floor((z - r - 8) / 16); j <= Math.floor((z + r + 8) / 16); j++) {
        const cell = this.fixtureCells.get(cellKey(i, j));
        if (!cell) continue;
        for (const f of cell) {
          if (f.state === 'down' && !all) continue;
          const fx = f.x2 != null ? (f.x + f.x2) / 2 : f.x, fz = f.z2 != null ? (f.z + f.z2) / 2 : f.z;
          const half = f.x2 != null ? Math.hypot(f.x2 - f.x, f.z2 - f.z) / 2 : 0;
          if (Math.hypot(fx - x, fz - z) <= r + half) out.push(f);
        }
      }
    }
    return out;
  }

  fixture(id) { return this.fixtures.get(id) ?? null; }
  fixtureState(id) { return this.fixtures.get(id)?.state ?? null; }

  /**
   * Hit a fixture with energy (J). dir is the push direction [x, z]. Past its strength it goes down (snapped,
   * sheared or uprooted) toward dir; past 40% it leans. Returns {broke, state, consumed, mass, radius} or null.
   */
  damageFixture(id, point, energy, kind = 'impact', { dir, time, speed } = {}) {
    const f = this.fixtures.get(id);
    if (!f || f.state === 'down' || !(energy > 0)) return null;
    const need = f.hp - f.dealt;
    const l = Array.isArray(dir) ? Math.hypot(dir[0], dir[1]) : 0;
    const push = l > 1e-6 ? [dir[0] / l, dir[1] / l] : [1, 0];
    if (energy >= need) {
      f.state = 'down';
      f.dealt = f.hp;
      f.dir = push;
      f.downAt = this.clock;
      emit({ type: 'fixture', id, state: this, fixture: f, condition: 'down', point, dir: push, energy, kind, speed, time });
      if (f.building != null) {
        const r = this.record(f.building);
        if (r) this.settle(r, { kind, time });
      }
      return { broke: true, state: 'down', consumed: need, mass: f.mass, radius: Math.max(0.6, f.r + 0.5) };
    }
    f.dealt += energy * 0.6;
    const was = f.state;
    if (f.dealt > f.hp * 0.4) {
      f.state = 'leaning';
      f.lean = clamp(f.dealt / f.hp, 0.4, 1) * 0.35;
      f.dir = push;
    }
    if (f.state !== was) emit({ type: 'fixture', id, state: this, fixture: f, condition: f.state, point, dir: push, energy, kind, time });
    return { broke: false, state: f.state, consumed: energy, mass: f.mass, radius: 0 };
  }
}

// ---------- the session singleton ----------

let active = null;

/** Start (or replace) the session's damage state for a world. The view calls this once the city is loaded. */
export function bindDestruction(world, options) {
  active = new DestructionState(world, options);
  return active;
}

/** The session's DestructionState, or null before the city has loaded. */
export function destruction() { return active; }

/** See DestructionState#damageBuilding. Null without a session. */
export function damageBuilding(id, point, energy, kind, opts) { return active?.damageBuilding(id, point, energy, kind, opts) ?? null; }
/** See DestructionState#heatBuilding. */
export function heatBuilding(id, intensity, dt, opts) { return active?.heatBuilding(id, intensity, dt, opts) ?? null; }
/** See DestructionState#setBuildingBurn. */
export function setBuildingBurn(id, burn, opts) { return active?.setBuildingBurn(id, burn, opts) ?? null; }
/** Alias of setBuildingBurn, for fire code that thinks in "burn this much". */
export const burnBuilding = setBuildingBurn;
/** See DestructionState#charBuilding. */
export function charBuilding(id, char, opts) { return active?.charBuilding(id, char, opts) ?? null; }
/** See DestructionState#collapseBuilding. */
export function collapseBuilding(id, opts) { return active?.collapseBuilding(id, opts) ?? null; }
/** See DestructionState#buildingDamage. */
export function buildingDamage(id) { return active?.buildingDamage(id) ?? null; }
/** See DestructionState#solidSections. */
export function solidSections(id) { return active?.solidSections(id) ?? []; }
/** See DestructionState#explode. */
export function explodeAt(point, energy, opts) { return active?.explode(point, energy, opts) ?? null; }
/** See DestructionState#impactAt (trains, falling debris, anything that just hits a point). */
export function impactAt(point, energy, opts) { return active?.impactAt(point, energy, opts) ?? null; }
/** See DestructionState#damageFixture. */
export function damageFixture(id, point, energy, kind, opts) { return active?.damageFixture(id, point, energy, kind, opts) ?? null; }
/** See DestructionState#fixturesNear (returns a new array). */
export function fixturesNear(x, z, r) { return active ? [...active.fixturesNear(x, z, r)] : []; }
/** See DestructionState#solidAt. */
export function solidAt(x, z) { return active?.solidAt(x, z) ?? false; }

export { smooth as smoothstep };
