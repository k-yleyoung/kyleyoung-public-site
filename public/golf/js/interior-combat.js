// Gunfire inside the standalone interior scenes. Interiors live in their own local frame (see
// interiors.js), so the world-space hit-scan in combat.js cannot see their walls, furniture or the
// people inside. This module casts rays against the interior's walls, lintels, shut doors, props,
// floor and ceiling and against the occupants as vertical capsules, using combat.js's weapons and
// damage fall-off. Children are never eligible targets.
// Pure module: no DOM, no three.js, no clock; randomness only through a passed-in rng.
import { INTERIOR, poolWater } from './interiors.js';
import * as combat from './combat.js';

/** Tuning (metres, radians). */
export const INTERIOR_FIRE = Object.freeze({
  bodyRadius: 0.27,
  standing: 1.74,
  crouched: 1.02,
  seated: 1.3,
  lying: 0.34,
  assistCone: 0.36, // hip-fire assist half-angle in plan
  assistRange: 24,
  chest: 1.28, // aim point above the feet
});

const finite = (...v) => v.every(Number.isFinite);
const SKIP_PROPS = new Set(['dancer']); // people drawn elsewhere stand on these blocking marks

const GLASS_CASES = new Set(['display-case', 'bakery-case', 'armory-showcase', 'pie-counter', 'pizza-warmer',
  'window-display', 'bottle-display', 'shoe-island', 'display island', 'armory-wall-display']);
const COOLERS = new Set(['fridge', 'soda-fountain', 'shake-mixer']);
const SCREENS = new Set(['tv', 'screen', 'arcade-cabinet', 'search-terminal', 'library-computers', 'computer carrels',
  'order screen', 'prize-claw', 'computer pier', 'printer unit', 'oak counter terminal', 'console']);
const BOTTLES = new Set(['bar', 'back-bar', 'bar-counter', 'espresso-machine', 'coffee-island', 'condiments', 'condiment-stand']);
const GOODS = new Set(['shelf', 'rack', 'retail-shelf', 'armory-stock-shelf', 'pickup shelf', 'pizza-pickup', 'book shelving',
  'library-stack', 'library stacks', 'shoe-wall', 'guide-rack', 'record-crate', 'golf-merchandise-rack', 'pawn-records',
  'tire-display', 'china-cabinet', 'library-cabinets', 'catalog cabinet', 'new-book display', 'book-table', 'gift table',
  'brochure cabinet', 'bakery', 'flower-stand', 'basketball-rack', 'bowling-ball-rack', 'skate-cubbies', 'rental-skates']);
const METAL = new Set(['locker', 'lockers', 'washer', 'stacked-dryer', 'tool-bench', 'weight-rack', 'plate-loaded-press',
  'lifting-platform', 'parts-counter', 'pizza-oven', 'speaker', 'steam-table', 'kitchen line', 'trash-can', 'floor-fan',
  'basketball-hoop', 'air-hockey-table', 'tray return', 'highway-cabinet', 'depot-counter']);
const FABRIC = new Set(['sofa', 'banquette', 'booth', 'showroom-sofa', 'showroom-armchair', 'library-sofa', 'library-ottoman',
  'seat-row', 'bed', 'service booth', 'booth-pair', 'bar-seat', 'lounge', 'ring chair', 'library-nook', 'wall-booth',
  'booth-wall', 'gown-form', 'tuxedo-form', 'dress-rail', 'fabric-samples', 'linen table']);
const CERAMIC = new Set(['toilet', 'tub', 'vanity', 'planter', 'fireplace', 'parlor-organ']);

/**
 * What a prop is made of when a bullet strikes it, and how it breaks.
 * material: 'glass' | 'metal' | 'wood' | 'fabric' | 'ceramic' | 'goods' | 'electronics';
 * breakable: 'case' (glass shatters once), 'cooler' (glass door), 'screen' (shatters and sparks),
 * 'bottles' (glassware bursts), 'goods' (stock falls) or null.
 * @param {{kind: string}} prop
 * @returns {{material: string, breakable: string|null}}
 */
export function propMaterial(prop) {
  const kind = String(prop?.kind ?? '');
  if (GLASS_CASES.has(kind)) return { material: 'glass', breakable: 'case' };
  if (COOLERS.has(kind)) return { material: 'glass', breakable: 'cooler' };
  if (SCREENS.has(kind)) return { material: 'electronics', breakable: 'screen' };
  if (BOTTLES.has(kind)) return { material: 'wood', breakable: 'bottles' };
  if (GOODS.has(kind)) return { material: 'goods', breakable: 'goods' };
  if (METAL.has(kind)) return { material: 'metal', breakable: null };
  if (FABRIC.has(kind)) return { material: 'fabric', breakable: null };
  if (CERAMIC.has(kind)) return { material: 'ceramic', breakable: null };
  return { material: 'wood', breakable: null };
}

const solidCache = new WeakMap();

/**
 * Every solid an interior bullet can strike, as boxes oriented in plan: walls (glass where the
 * layout's wall finish is a window), the lintel over each open doorway, shut doors, and props.
 * Cached per layout object.
 * @param {object} layout from interiors.js layoutFor
 * @returns {{solids: object[], half: number[], height: number, wallHeight: number}}
 */
export function interiorSolids(layout) {
  const cached = solidCache.get(layout);
  if (cached) return cached;
  const solids = [];
  const wallHeight = layout.wallHeight ?? INTERIOR.wallHeight;
  const height = Math.max(wallHeight, Number.isFinite(layout.height) ? layout.height : wallHeight);
  const t = INTERIOR.wall;
  const add = (cx, cz, ux, uz, hl, hw, y0, y1, info) => {
    if (!finite(cx, cz, ux, uz, hl, hw, y0, y1) || !(hl > 0) || !(hw > 0) || !(y1 > y0)) return;
    solids.push({ cx, cz, ux, uz, hl, hw, y0, y1, kind: 'wall', material: 'plaster', breakable: null, prop: -1, ...info });
  };
  (layout.walls ?? []).forEach(([x1, z1, x2, z2], i) => {
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    if (!(len > 1e-6)) return;
    const finish = String(layout.wallFinishes?.[i] ?? '');
    const glass = /window|glass/.test(finish);
    add((x1 + x2) / 2, (z1 + z2) / 2, dx / len, dz / len, len / 2 + t / 2, t / 2, 0, finish.endsWith('-eave') ? 1.4 : wallHeight,
      { kind: glass ? 'glass' : 'wall', material: glass ? 'glass' : 'plaster', breakable: glass ? 'pane' : null, wall: i });
  });
  for (const d of layout.doors ?? []) {
    if (!finite(d?.x, d?.z, d?.heading)) continue;
    const ux = Math.cos(d.heading), uz = Math.sin(d.heading);
    const w = Number.isFinite(d.width) ? d.width : INTERIOR.door;
    const top = Number.isFinite(d.height) ? d.height : INTERIOR.doorHeight;
    if (d.kind === 'garage' || d.kind === 'entry') {
      add(d.x, d.z, ux, uz, w / 2, t / 2, 0, wallHeight, { kind: 'door', material: d.kind === 'garage' ? 'metal' : 'wood' });
    } else if (top < wallHeight) add(d.x, d.z, ux, uz, w / 2, t / 2, top, wallHeight, { kind: 'wall' });
  }
  (layout.props ?? []).forEach((p, i) => {
    if (SKIP_PROPS.has(p.kind) || !(p.h > 0.05)) return;
    const base = Number.isFinite(p.y) ? p.y : 0;
    const m = propMaterial(p);
    add(p.x, p.z, 1, 0, p.w / 2, p.d / 2, base, base + p.h, { kind: 'prop', prop: i, propKind: p.kind, material: m.material, breakable: m.breakable });
  });
  const [W, D] = layout.size ?? [8, 8];
  const out = { solids, half: [W / 2, D / 2], height, wallHeight };
  solidCache.set(layout, out);
  return out;
}

/**
 * Close a room whose drawn ceiling sits on top of its walls (the cutaway rooms, and rooms with a
 * public ceiling at wall height): bullets then meet that ceiling instead of passing over a wall.
 * @param {object} layout
 * @param {number} [height] the ceiling height (default: the wall height)
 */
export function capInterior(layout, height) {
  const s = interiorSolids(layout);
  const top = Number.isFinite(height) ? height : s.wallHeight;
  if (top > 0.5) s.height = Math.min(s.height, top);
  return s.height;
}

const _hit = { t: 0, nx: 0, ny: 0, nz: 0 };

/** Ray (unit rd) against one plan-oriented box; nearest entry t in (0, tmax] into _hit, or -1. */
function rayBox(s, ro, rd, tmax) {
  const ox = ro[0] - s.cx, oz = ro[2] - s.cz;
  const lx = ox * s.ux + oz * s.uz, lz = -ox * s.uz + oz * s.ux;
  const dx = rd[0] * s.ux + rd[2] * s.uz, dz = -rd[0] * s.uz + rd[2] * s.ux;
  let t0 = 0, t1 = tmax, axis = -1, sign = 0;
  // x slab (along the box)
  if (Math.abs(dx) < 1e-12) { if (lx < -s.hl || lx > s.hl) return -1; } else {
    let a = (-s.hl - lx) / dx, b = (s.hl - lx) / dx, sg = -1;
    if (a > b) { const c = a; a = b; b = c; sg = 1; }
    if (a > t0) { t0 = a; axis = 0; sign = sg; }
    if (b < t1) t1 = b;
    if (t0 > t1) return -1;
  }
  if (Math.abs(dz) < 1e-12) { if (lz < -s.hw || lz > s.hw) return -1; } else {
    let a = (-s.hw - lz) / dz, b = (s.hw - lz) / dz, sg = -1;
    if (a > b) { const c = a; a = b; b = c; sg = 1; }
    if (a > t0) { t0 = a; axis = 2; sign = sg; }
    if (b < t1) t1 = b;
    if (t0 > t1) return -1;
  }
  if (Math.abs(rd[1]) < 1e-12) { if (ro[1] < s.y0 || ro[1] > s.y1) return -1; } else {
    let a = (s.y0 - ro[1]) / rd[1], b = (s.y1 - ro[1]) / rd[1], sg = -1;
    if (a > b) { const c = a; a = b; b = c; sg = 1; }
    if (a > t0) { t0 = a; axis = 1; sign = sg; }
    if (b < t1) t1 = b;
    if (t0 > t1) return -1;
  }
  // A ray that starts inside a box (axis -1) passes out of it: the shooter's own cover.
  if (axis < 0 || !(t0 > 0)) return -1;
  _hit.t = t0;
  if (axis === 0) { _hit.nx = sign * s.ux; _hit.ny = 0; _hit.nz = sign * s.uz; }
  else if (axis === 2) { _hit.nx = -sign * s.uz; _hit.ny = 0; _hit.nz = sign * s.ux; }
  else { _hit.nx = 0; _hit.ny = sign; _hit.nz = 0; }
  return t0;
}

/**
 * The first solid along a ray in an interior's local frame: a wall, lintel, door or prop, the
 * floor (or the pool's surface), the ceiling, or the edge of the interior box ('outside').
 * @param {object} layout
 * @param {number[]} ro origin [x, y, z] (local)
 * @param {number[]} rd unit direction
 * @param {number} [max] reach in metres
 * @returns {{t: number, point: number[], normal: number[], kind: string, material: string, solid: object|null}|null}
 */
export function castInterior(layout, ro, rd, max = 120) {
  if (!layout || !finite(...ro, ...rd)) return null;
  const { solids, half, height } = interiorSolids(layout);
  const floorY = Number.isFinite(layout.levelY) ? 0 : 0;
  let best = Infinity, solid = null, nx = 0, ny = 0, nz = 0, kind = null, material = null;
  for (let i = 0; i < solids.length; i++) {
    const t = rayBox(solids[i], ro, rd, Math.min(best, max));
    if (t > 0 && t < best) { best = t; solid = solids[i]; nx = _hit.nx; ny = _hit.ny; nz = _hit.nz; }
  }
  if (solid) { kind = solid.kind; material = solid.material; }
  // Floor and ceiling planes.
  if (rd[1] < -1e-9) {
    const t = (floorY - ro[1]) / rd[1];
    if (t > 0 && t < best && t <= max) {
      best = t; solid = null; nx = 0; ny = 1; nz = 0; kind = 'floor'; material = 'floor';
      const x = ro[0] + rd[0] * t, z = ro[2] + rd[2] * t;
      const water = poolWater(layout.pool, x, z);
      if (water) {
        const tw = (water.level - ro[1]) / rd[1];
        if (tw > 0) { best = Math.min(best, tw); material = 'water'; kind = 'water'; }
      }
    }
  } else if (rd[1] > 1e-9) {
    const t = (height - ro[1]) / rd[1];
    if (t > 0 && t < best && t <= max) { best = t; solid = null; nx = 0; ny = -1; nz = 0; kind = 'ceiling'; material = 'ceiling'; }
  }
  // The edge of the interior box: nothing beyond it is drawn.
  let edge = Infinity, ex = 0, ez = 0;
  for (const [axis, h] of [[0, half[0]], [2, half[1]]]) {
    const d = rd[axis];
    if (Math.abs(d) < 1e-12) continue;
    const t = ((d > 0 ? h : -h) - ro[axis]) / d;
    if (t > 0 && t < edge) { edge = t; ex = axis === 0 ? -Math.sign(d) : 0; ez = axis === 2 ? -Math.sign(d) : 0; }
  }
  if (edge < best && edge <= max) { best = edge; solid = null; nx = ex; ny = 0; nz = ez; kind = 'outside'; material = 'outside'; }
  if (!(best <= max)) return null;
  return { t: best, point: [ro[0] + rd[0] * best, ro[1] + rd[1] * best, ro[2] + rd[2] * best], normal: [nx, ny, nz], kind, material, solid };
}

/** Height of an occupant's hit capsule for its pose. */
export function bodyHeight(person) {
  if (person?.state === 'down') return INTERIOR_FIRE.lying;
  if (person?.state === 'cower' || person?.state === 'duck' || person?.crouch) return INTERIOR_FIRE.crouched;
  if (person?.seated) return INTERIOR_FIRE.seated;
  return Number.isFinite(person?.h) ? person.h : INTERIOR_FIRE.standing;
}

/** May this occupant be hurt? Never a child, a person who has left, or anyone flagged protected. */
export function targetable(person) {
  return !!person && !person.child && !person.protected && person.state !== 'gone' && finite(person.x, person.z);
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function raySphere(ro, rd, c, r) {
  const oc = sub(ro, c);
  const b = dot(rd, oc);
  const h = b * b - (dot(oc, oc) - r * r);
  if (h < 0) return -1;
  const t = -b - Math.sqrt(h);
  return t >= 0 ? t : -1;
}

/** Ray against a vertical capsule standing at {x, y, z}; nearest t >= 0 or -1. */
export function rayPerson(ro, rd, person) {
  const r = Number.isFinite(person.r) ? person.r : INTERIOR_FIRE.bodyRadius;
  const h = Math.max(bodyHeight(person), 2 * r);
  const y = Number.isFinite(person.y) ? person.y : 0;
  if (person.state === 'down') {
    // Lying: a chain of three spheres along the body's heading.
    const hx = Math.sin(person.heading ?? 0), hz = -Math.cos(person.heading ?? 0);
    let best = -1;
    for (const k of [-0.62, 0, 0.62]) {
      const t = raySphere(ro, rd, [person.x + hx * k, y + 0.17, person.z + hz * k], 0.22);
      if (t >= 0 && (best < 0 || t < best)) best = t;
    }
    return best;
  }
  const pa = [person.x, y + r, person.z], pb = [person.x, y + h - r, person.z];
  const ba = sub(pb, pa), baba = dot(ba, ba), oa = sub(ro, pa);
  const bard = dot(ba, rd), baoa = dot(ba, oa), a = baba - bard * bard;
  let best = -1;
  if (a > 1e-12) {
    const b = baba * dot(rd, oa) - baoa * bard;
    const c = baba * dot(oa, oa) - baoa * baoa - r * r * baba;
    const disc = b * b - a * c;
    if (disc >= 0) {
      const t = (-b - Math.sqrt(disc)) / a;
      const yy = baoa + t * bard;
      if (t >= 0 && yy > 0 && yy < baba) best = t;
    }
  }
  for (const cap of [pa, pb]) {
    const t = raySphere(ro, rd, cap, r);
    if (t >= 0 && (best < 0 || t < best)) best = t;
  }
  return best;
}

/** Which part of a standing body a hit point is on, for reactions and blood. */
export function bodyPart(person, point) {
  const h = bodyHeight(person), rel = (point[1] - (person.y ?? 0)) / Math.max(0.3, h);
  if (person.state === 'down') return 'torso';
  return rel > 0.86 ? 'head' : rel > 0.5 ? 'torso' : 'legs';
}

/** Direction jittered uniformly within a cone of half-angle `spread`. */
function jitter(d, spread, rng) {
  if (!(spread > 0)) return d;
  const theta = spread * Math.sqrt(rng());
  const phi = 2 * Math.PI * rng();
  let u = Math.abs(d[1]) < 0.99 ? [d[2], 0, -d[0]] : [0, -d[2], d[1]];
  const ul = Math.hypot(...u);
  u = u.map((v) => v / ul);
  const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const s = Math.sin(theta), c = Math.cos(theta);
  return [0, 1, 2].map((i) => d[i] * c + (u[i] * Math.cos(phi) + v[i] * Math.sin(phi)) * s);
}

/** Nearest occupant along a ray before `max`: {person, t} or null. */
export function personAlong(ro, rd, people, max) {
  let best = null, bt = max;
  for (const q of people ?? []) {
    if (!targetable(q)) continue;
    const t = rayPerson(ro, rd, q);
    if (t >= 0 && t < bt) { bt = t; best = q; }
  }
  return best ? { person: best, t: bt } : null;
}

/** Is the straight line between two local points clear of walls and furniture (low props excepted)? */
export function clearLine(layout, a, b, { ignoreBelow = 0 } = {}) {
  const d = sub(b, a), len = Math.hypot(...d);
  if (!(len > 1e-6)) return true;
  const rd = d.map((v) => v / len);
  const hit = castInterior(layout, a, rd, len);
  if (!hit || hit.t >= len - 1e-3) return true;
  if (hit.kind === 'outside') return true;
  return hit.solid ? hit.solid.y1 <= ignoreBelow : false;
}

/**
 * One trigger pull inside an interior. The weapon is a combat.js WEAPONS key or entry; `origin` is
 * the shooter's body centre at muzzle height (so a muzzle poked through a wall still hits that
 * wall); `dir` the aim direction. Returns one hit per pellet: people {kind: 'person', id, person,
 * point, distance, damage, part} and surfaces {kind: 'world', point, normal, distance, material,
 * surface, solid}; a pellet leaving the interior box returns nothing. Children are never hit.
 * Fists punch the nearest eligible person in a cone within reach with nothing solid between.
 * @returns {object[]}
 */
export function interiorFire(weapon, origin, dir, layout, people, rng) {
  const w = typeof weapon === 'string' ? combat.WEAPONS?.[weapon] : weapon;
  if (!w || !layout || !Array.isArray(origin) || !Array.isArray(dir) || !finite(...origin, ...dir)) return [];
  const l = Math.hypot(dir[0], dir[1], dir[2]);
  if (!(l > 1e-9)) return [];
  const rd = [dir[0] / l, dir[1] / l, dir[2] / l];
  const damageAt = combat.damageAt ?? ((weapon) => weapon.damage);
  if (w.melee) {
    const hl = Math.hypot(rd[0], rd[2]);
    if (hl < 1e-6) return [];
    const fx = rd[0] / hl, fz = rd[2] / hl;
    let best = null;
    for (const q of people ?? []) {
      if (!targetable(q) || q.state === 'down') continue;
      const dx = q.x - origin[0], dz = q.z - origin[2], centre = Math.hypot(dx, dz);
      const reach = Math.max(0, centre - INTERIOR_FIRE.bodyRadius);
      if (reach > w.range) continue;
      if (centre > 1e-6 && (dx * fx + dz * fz) / centre < Math.cos(w.cone ?? 0.8)) continue;
      if (!clearLine(layout, origin, [q.x, origin[1], q.z], { ignoreBelow: 0.95 })) continue;
      if (!best || reach < best.reach) best = { q, reach, centre };
    }
    if (!best) return [];
    const k = best.centre > 1e-6 ? best.reach / best.centre : 0;
    const point = [origin[0] + (best.q.x - origin[0]) * k, origin[1], origin[2] + (best.q.z - origin[2]) * k];
    return [{ kind: 'person', id: best.q.id, person: best.q, point, distance: best.reach,
      damage: damageAt(w, Math.min(best.reach, w.range)), part: 'torso' }];
  }
  const hits = [];
  const pellets = Math.max(1, Math.floor(w.pellets ?? 1));
  for (let i = 0; i < pellets; i++) {
    const d = jitter(rd, w.spread, rng);
    const wall = castInterior(layout, origin, d, w.range);
    const reach = wall ? wall.t : w.range;
    const body = personAlong(origin, d, people, reach);
    if (body) {
      const point = [origin[0] + d[0] * body.t, origin[1] + d[1] * body.t, origin[2] + d[2] * body.t];
      hits.push({ kind: 'person', id: body.person.id, person: body.person, point, dir: d, distance: body.t,
        damage: damageAt(w, body.t), part: bodyPart(body.person, point) });
    } else if (wall && wall.kind !== 'outside') {
      hits.push({ kind: 'world', id: null, point: wall.point, normal: wall.normal, dir: d, distance: wall.t, damage: 0,
        material: wall.material, surface: wall.kind, solid: wall.solid });
    }
  }
  return hits;
}

/**
 * Where the crosshair rests: the first wall, prop or (adult) person along the camera ray.
 * @returns {number[]} local point
 */
export function aimPoint(layout, ro, rd, people, max = 90) {
  const wall = castInterior(layout, ro, rd, max);
  const reach = wall ? wall.t : max;
  const body = personAlong(ro, rd, people, reach);
  const t = body ? body.t : reach;
  return [ro[0] + rd[0] * t, ro[1] + rd[1] * t, ro[2] + rd[2] * t];
}

/**
 * Hip fire from an overhead view: the adult nearest the facing direction inside a small cone and
 * in clear sight, or null. Returns the point to aim at (the chest).
 */
export function assistTarget(layout, from, heading, people) {
  const fx = Math.sin(heading), fz = -Math.cos(heading);
  let best = null, score = Infinity;
  for (const q of people ?? []) {
    if (!targetable(q) || q.state === 'down') continue;
    const dx = q.x - from[0], dz = q.z - from[2], dist = Math.hypot(dx, dz);
    if (dist < 0.4 || dist > INTERIOR_FIRE.assistRange) continue;
    const off = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / dist)));
    if (off > INTERIOR_FIRE.assistCone) continue;
    const chest = [q.x, (q.y ?? 0) + Math.min(INTERIOR_FIRE.chest, bodyHeight(q) * 0.72), q.z];
    if (!clearLine(layout, from, chest)) continue;
    const s = off * 6 + dist * 0.05;
    if (s < score) { score = s; best = { person: q, point: chest }; }
  }
  return best;
}
