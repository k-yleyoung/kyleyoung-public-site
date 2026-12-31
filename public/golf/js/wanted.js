// Heat (how much the police want a player) and the police response.
// Pure module: no DOM, no three.js, no clock; randomness only through a passed-in rng.
// Police cars come from an injected vehicle API (vehicle.js: newVehicle, vehicleStep) so this
// module never imports it directly. Only school grounds are off limits (combat.js no-combat
// zones): crimes anywhere else, indoors included, raise heat, and police go everywhere else.

import { NO_COMBAT_ZONES, noCombatZoneAt } from './combat.js';
import { inSight } from './despawn-sight.js';
import { hypot, settleShape } from './object-shape.js';

/**
 * Heat tuning. events: points each event adds; levels: the heat at which levels 1, 2 and 3
 * start; max: heat cap; grace: seconds out of sight (and without new events) before heat decays;
 * dispatchGrace: longer initial grace while an assigned cruiser is still responding. Decay
 * is points per second after the applicable grace. Two witnessed shots reach level 1; a kill
 * is level 1, two kills level 2, three level 3. A 911 call about a drawn gun (brandish) is level 1.
 */
export const HEAT = Object.freeze({
  events: Object.freeze({ shot: 4, brandish: 8, hitCar: 6, theft: 10, hitPed: 12, robbery: 18, kill: 30, register: 35 }),
  levels: Object.freeze([8, 35, 70]),
  // Five wanted stars on the same heat scale: the first three match the three levels (and the
  // two-bit level on the wire); 4 and 5 stars need a sustained rampage or killing officers.
  stars: Object.freeze([8, 35, 70, 115, 165]),
  max: 200,
  grace: 10,
  dispatchGrace: 26, // an assigned responding cruiser has a bounded chance to reach the incident
  decay: 2.5,
});

/** Police tuning (metres, seconds, m/s). */
export const POLICE = Object.freeze({
  max: 5, // units in the world at once
  perLevel: Object.freeze([0, 1, 2, 3]),
  spawnMin: 150,
  spawnMax: 300,
  spawnEvery: 1, // seconds between spawns for one suspect
  dispatchRouteMax: 380,
  sight: 120,
  offRoad: 40, // leave the road this close to the suspect
  stopFrom: 4, // stop this far from the suspect
  footFrom: 9, // ...and this far from one on foot: a car length to spare, also on wet grass
  footDecel: 2.6, // m/s2: how gently a unit closes on someone on foot in sight
  arrestRange: 6,
  arrestStill: 2,
  arrestWalk: 16,
  arrestWalkTime: 3.5,
  stillSpeed: 0.6,
  pullOverSpeed: 1.5,
  removeAt: 250,
  giveUpAfter: 120, // a leaving unit still near players is removed after this long, once out of their sight
  chaseSpeed: 22,
  searchSpeed: 12,
  searchArrival: 18,
  searchRadius: 110,
  searchLegMax: 155,
  searchSpacing: 25,
  leaveSpeed: 12,
  decel: 6,
  lateral: 5,
  wheelbase: 2.7,
  maxSteer: 0.55, // wheel angle at steer = 1 (steer +1 turns right, heading increasing)
  replan: 1.5,
  zoneMargin: 5, // stop this far (centre) before a safe zone
  wreckTime: 8, // a wreck nobody is looking at is towed off after this long...
  wreckKeep: 300, // ...one in someone's view stays until they look away, for at most this long
  wreckLimit: 3, // leave room for five mobile cars in the existing eight-car snapshots (more while all are in view)
  maxPursuit: 9, // mobile units at once when a suspect has four or five stars
  roadblocks: 6, // parked units (roadblocks) at once
  pursuitReplan: 0.9, // seconds between road routes while a unit can see its suspect
  boardWait: 20, // s a leaving unit waits for its officers to get back in
  suvShare: 0.45, // share of patrol cars sent as the city's SUVs
  interceptSpeed: 8, // m/s: a suspect driving away this fast gets units sent in on the roads ahead
  interceptCone: 0.35, // cos of the half-angle ahead that counts as "ahead"
  spawnSeen: 320, // m of score added to a spawn point the player could watch a car appear at
  footStop: 22, // m: a unit that sees its suspect running on foot this close stops so its officers get out
  footRunning: 2, // m/s: faster than this on foot counts as running away
  footHoldMax: 40, // s: the longest a unit waits for its officers on foot before driving on
  footReach: 44, // m: once pulling up for a runner, it stops for good while they are this close (npc-officers.js engage 46)
  footPull: 6, // s: and gives the doors this long to open
  searchFollow: 30, // m the predicted search centre must move before units re-aim at it
});

/**
 * Calls for service: a place to check with no known offender (a 911 call about shots heard or a
 * suspicious person). Units drive there (lights and siren when urgent), stay on scene a while and
 * clear. onScene: s within `arrive` m before clearing; expire: s before an unanswered call drops;
 * merge: m within which a new call joins an open one.
 */
export const CALLS = Object.freeze({ max: 4, onScene: 40, arrive: 22, expire: 180, merge: 70, urgentUnits: 2, routineSpeed: 14 });

/**
 * Unit types with generic, fictional department markings (police-view.js): a city patrol sedan,
 * a county sheriff SUV, a highway patrol interceptor and a tactical-unit truck. The type travels
 * in the unit id (`police-<code * 100000 + n>`), so snapshots keep their eight-entry format.
 * cap: top chase speed (m/s); crew: officers aboard; weapon: what they carry on foot.
 */
export const UNIT_TYPES = Object.freeze({
  patrol: Object.freeze({ code: 0, kind: 'police', cap: 31, crew: 2, weapon: 'pistol' }),
  sheriff: Object.freeze({ code: 1, kind: 'suv', cap: 30, crew: 2, weapon: 'shotgun' }),
  trooper: Object.freeze({ code: 2, kind: 'coupe', cap: 45, crew: 1, weapon: 'pistol' }),
  tactical: Object.freeze({ code: 3, kind: 'suv', cap: 34, crew: 4, weapon: 'rifle' }),
  // The city's patrol SUVs (black and white), sent in place of about half the patrol sedans.
  // Clients that predate it decode code 4 as a patrol sedan.
  city: Object.freeze({ code: 4, kind: 'suv', cap: 31, crew: 2, weapon: 'pistol' }),
});
const TYPE_BY_CODE = ['patrol', 'sheriff', 'trooper', 'tactical', 'city'];
const ID_BLOCK = 100000;

/** The unit type a police id carries ('patrol' for plain ids such as police-3). */
export function unitType(id) {
  const n = Number(/^police-(\d{1,9})$/.exec(id ?? '')?.[1]);
  return Number.isFinite(n) ? TYPE_BY_CODE[Math.floor(n / ID_BLOCK) % 10] ?? 'patrol' : 'patrol';
}

/**
 * The response by wanted stars: the mobile units wanted for one suspect, in the order they are
 * sent. One star brings a patrol car; three add county sheriff SUVs; four add highway patrol
 * interceptors; five add tactical units. Roadblocks, spike strips and the helicopter come from
 * police-response.js.
 */
export const RESPONSE = Object.freeze([
  Object.freeze([]),
  Object.freeze(['patrol']),
  Object.freeze(['patrol', 'patrol']),
  Object.freeze(['patrol', 'sheriff', 'patrol', 'sheriff']),
  Object.freeze(['patrol', 'trooper', 'sheriff', 'trooper', 'patrol', 'sheriff']),
  Object.freeze(['trooper', 'tactical', 'sheriff', 'patrol', 'trooper', 'tactical', 'sheriff', 'patrol']),
]);

/** The next type to send: the first entry of `list` not already matched by a unit of that type. */
export function nextUnitType(list, units) {
  const have = new Map();
  for (const u of units) {
    const t = u.type === 'city' || !u.type ? 'patrol' : u.type; // a city SUV fills a patrol slot
    have.set(t, (have.get(t) ?? 0) + 1);
  }
  for (const type of list) {
    const n = have.get(type) ?? 0;
    if (n > 0) have.set(type, n - 1);
    else return type;
  }
  return list[0] ?? 'patrol';
}

const PARKED_INPUT = Object.freeze({ throttle: 0, brake: 1, steer: 0, handbrake: true });

const STATES = ['chase', 'hold', 'leave'];
const WALK_ONLY = new Set(['footway', 'path', 'pedestrian', 'steps', 'cycleway']);
const MAJOR_ROADS = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary']);
const GRID_STEP = 80;
const SHORTLIST = 12;

/** A fresh, cold heat record. @returns {{value: number, level: number, quiet: number}} */
export function newHeat() {
  return { value: 0, level: 0, quiet: 0 };
}

/** Level 0..3 for a heat value. @param {number} value @returns {number} */
export function levelFor(value) {
  let level = 0;
  for (const t of HEAT.levels) if (value >= t) level++;
  return level;
}

/** Wanted stars 0..5 for a heat value (levelFor is the same scale capped at 3). */
export function starsFor(value) {
  let stars = 0;
  for (const t of HEAT.stars) if (value >= t) stars++;
  return stars;
}

/** The heat value at the bottom of a star (0 for none). */
export function heatForStars(stars) {
  const n = Math.max(0, Math.min(HEAT.stars.length, Math.round(stars)));
  return n ? HEAT.stars[n - 1] : 0;
}

/** Seconds until the alert clears if contact stays broken. */
export function timeToClearHeat(heat, { dispatching = false } = {}) {
  if (heat.level === 0) return 0;
  const grace = Math.max(0, graceOf(heat, dispatching) - heat.quiet);
  const decay = Math.max(0, heat.value - HEAT.levels[0]) / (HEAT.decay * coolOf(heat));
  return grace + decay;
}

/** Seconds out of sight before heat starts to fall: `heat.grace` (a controller's override, police-chase.js) or HEAT.grace. */
function graceOf(heat, dispatching = false) {
  const base = Number.isFinite(heat.grace) && heat.grace >= 0 ? heat.grace : HEAT.grace;
  return dispatching && heat.level > 0 ? Math.max(base, HEAT.dispatchGrace) : base;
}

/** `heat.cool` (optional, default 1) scales the decay: slower hiding inside the search area, faster outside it. */
function coolOf(heat) {
  return Number.isFinite(heat.cool) && heat.cool > 0 ? heat.cool : 1;
}

/**
 * Add heat for an event. Nothing is added for unknown events, when the actor or the victim is
 * protected (in a golf round), or when the event happened on school grounds (`world` and `at`; other
 * protected places such as churches and hospitals no longer stop heat).
 * @param {{value, level, quiet}} heat mutated
 * @param {'shot'|'brandish'|'hitPed'|'hitCar'|'theft'|'kill'|'register'} event
 * @param {{protected?: boolean, targetProtected?: boolean, world?: object, at?: [number, number]}} [ctx]
 * @returns {number} points added
 */
export function report(heat, event, ctx = {}) {
  return reportPoints(heat, Object.hasOwn(HEAT.events, event) ? HEAT.events[event] : 0, ctx);
}

/**
 * Add a raw number of heat points (police-crime.js scores crimes beyond the HEAT.events list) with
 * the same protections as report().
 * @returns {number} points added
 */
export function reportPoints(heat, points, ctx = {}) {
  if (!(points > 0) || !Number.isFinite(points) || ctx.protected || ctx.targetProtected) return 0;
  if (ctx.at) {
    if (!Number.isFinite(ctx.at[0]) || !Number.isFinite(ctx.at[1])) return 0;
    if (ctx.world && noCombatZoneAt(ctx.world, ctx.at[0], ctx.at[1])) return 0;
  }
  const before = heat.value;
  heat.value = Math.min(HEAT.max, heat.value + points);
  heat.quiet = 0;
  heat.level = Math.max(heat.level, levelFor(heat.value));
  return heat.value - before;
}

/**
 * Advance heat by dt. It decays only while no unit sees the player (`seen` false) and after
 * HEAT.grace seconds of quiet. Subthreshold incidents can accumulate during grace;
 * dropping from an active alert to level 0 clears that alert completely.
 * @param {{value, level, quiet}} heat mutated
 * @param {number} dt seconds
 * @param {{seen?: boolean, dispatching?: boolean}} [ctx] dispatching applies only before first contact with an assigned unit
 * @returns {object} heat
 */
export function heatStep(heat, dt, { seen = false, dispatching = false } = {}) {
  if (!(dt > 0)) return heat;
  if (seen) {
    // Evasion can raise heat between reports while the suspect stays in sight.
    heat.level = levelFor(heat.value);
    heat.quiet = 0;
    return heat;
  }
  const before = heat.quiet;
  heat.quiet += dt;
  const grace = graceOf(heat, dispatching);
  const decaying = Math.max(0, heat.quiet - Math.max(before, grace));
  // `heat.cool` (optional, default 1) scales the decay: slower hiding inside the search area, faster outside it.
  const cool = Number.isFinite(heat.cool) && heat.cool >= 0 ? heat.cool : 1;
  if (decaying > 0) heat.value = Math.max(0, heat.value - HEAT.decay * cool * decaying);
  const wasWanted = heat.level > 0;
  heat.level = levelFor(heat.value);
  if (wasWanted && heat.level === 0) heat.value = 0;
  return heat;
}

/** Reset heat to cold (after an arrest or a respawn). @param {object} heat @returns {object} heat */
export function clearHeat(heat) {
  heat.value = 0;
  heat.level = 0;
  heat.quiet = 0;
  return heat;
}

// --- Shared police contact rules ------------------------------------------------------------

const isWrecked = (v) => v.wrecked || v.health <= 0;

export function activePolice(unit) {
  return !!unit?.vehicle && (unit.state === 'chase' || unit.state === 'hold') && !isWrecked(unit.vehicle);
}

function canContact(me, world) {
  return !!me && !me.protected && !me.indoors && Number.isFinite(me.x) && Number.isFinite(me.z)
    && !noCombatZoneAt(world, me.x, me.z);
}

function clearLine(world, ax, az, bx, bz, spacing = 2) {
  const n = Math.max(2, Math.ceil(hypot(bx - ax, bz - az) / spacing));
  for (let i = 1; i < n; i++) {
    if (world.buildingAt(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false;
  }
  return true;
}

/** No building between two ground points (sampled every `spacing` metres). */
export function lineOfSight(world, ax, az, bx, bz, spacing = 2) {
  return clearLine(world, ax, az, bx, bz, spacing);
}

/** Can police make contact with this suspect at all (not protected, indoors or in a safe zone)? */
export function reachable(me, world) {
  return canContact(me, world);
}

/** Do any active units have a clear view of the player outside protected places? */
export function policeSees(units, me, world, range = POLICE.sight) {
  if (!canContact(me, world)) return false;
  return (units ?? []).some((u) => {
    if (!activePolice(u)) return false;
    const v = u.vehicle;
    return hypot(v.x - me.x, v.z - me.z) <= range && clearLine(world, v.x, v.z, me.x, me.z);
  });
}

/** Distance to a cruiser in arrest contact, or null if it cannot hold the suspect. */
function arrestDistance(unit, me, world, walk = POLICE.arrestWalk) {
  if (!activePolice(unit)) return null;
  const v = unit.vehicle;
  if (!(hypot(v.speed ?? 0, v.lat ?? 0) < POLICE.pullOverSpeed)) return null;
  const d = hypot(v.x - me.x, v.z - me.z);
  return d <= walk && clearLine(world, v.x, v.z, me.x, me.z, 0.5) ? d : null;
}

export function newArrest() {
  return { t: 0, progress: 0 };
}

export function clearArrest(arrest) {
  arrest.t = 0;
  arrest.progress = 0;
}

/**
 * Advance capture progress during continuous, slow, grounded contact with an active cruiser.
 * A cruiser stopped farther away takes longer. Both distances require a clear line.
 */
export function arrestStep(arrest, {
  units, me, world, dt,
  range = POLICE.arrestRange, need = POLICE.arrestStill,
  walk = POLICE.arrestWalk, needFar = POLICE.arrestWalkTime,
}) {
  if (!canContact(me, world) || me.grounded === false
      || !(Math.abs(me.speed ?? 0) < (me.inVehicle ? POLICE.pullOverSpeed : POLICE.stillSpeed))) {
    clearArrest(arrest);
    return false;
  }
  let contactTime = Infinity;
  for (const u of units ?? []) {
    const d = arrestDistance(u, me, world, walk);
    if (d !== null) contactTime = Math.min(contactTime, d <= range ? need : needFar);
  }
  if (contactTime === Infinity) {
    clearArrest(arrest);
    return false;
  }
  if (!(dt > 0)) return false;
  arrest.progress = (arrest.t > 0 ? arrest.progress ?? 0 : 0) + dt / contactTime;
  arrest.t += dt;
  if (arrest.progress < 1 - 1e-9) return false;
  clearArrest(arrest);
  return true;
}

// --- Road graph ------------------------------------------------------------------------------

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const headingOf = (dx, dz) => Math.atan2(dx, -dz);

/** Cumulative arc lengths of a polyline. */
function cumulative(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return cum;
}

/** Point at arc length s along a polyline with cumulative lengths cum. */
function pointAt(pts, cum, s) {
  if (s <= 0) return pts[0];
  const total = cum[cum.length - 1];
  if (s >= total) return pts[pts.length - 1];
  let i = 1;
  while (cum[i] < s) i++;
  const t = (s - cum[i - 1]) / Math.max(1e-9, cum[i] - cum[i - 1]);
  return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
}

/** pointAt written into `out`, looking from the point `from` on (the points before it lie short of s). Returns where it was. */
function spotAt(pts, cum, s, from, out) {
  let p = null, i = from;
  if (s <= 0) p = pts[0];
  else if (s >= cum[cum.length - 1]) p = pts[pts.length - 1];
  if (p) { out[0] = p[0]; out[1] = p[1]; return from; }
  while (cum[i] < s) i++;
  const a = pts[i - 1], b = pts[i], t = (s - cum[i - 1]) / Math.max(1e-9, cum[i] - cum[i - 1]);
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  return i;
}
const AT_A = [0, 0], AT_B = [0, 0], AT_C = [0, 0], AT_D = [0, 0];

/** Points of a polyline between arc lengths s0 and s1 (either direction), ends included. */
function subPath(pts, cum, s0, s1) {
  const out = [pointAt(pts, cum, s0)];
  if (s1 >= s0) {
    for (let i = 0; i < pts.length; i++) if (cum[i] > s0 && cum[i] < s1) out.push(pts[i]);
  } else {
    for (let i = pts.length - 1; i >= 0; i--) if (cum[i] < s0 && cum[i] > s1) out.push(pts[i]);
  }
  out.push(pointAt(pts, cum, s1));
  return out;
}

/** Closest point on a polyline: {s, x, z, d}. */
function project(pts, cum, x, z, sMin = -Infinity, sMax = Infinity) {
  let best = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    if (cum[i + 1] < sMin || cum[i] > sMax) continue;
    const [ax, az] = pts[i];
    const dx = pts[i + 1][0] - ax;
    const dz = pts[i + 1][1] - az;
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
    t = Math.min(1, Math.max(0, t));
    const px = ax + dx * t;
    const pz = az + dz * t;
    const d = hypot(x - px, z - pz);
    const s = cum[i] + t * (cum[i + 1] - cum[i]);
    if (s < sMin || s > sMax) continue;
    if (!best || d < best.d) best = { s, x: px, z: pz, d };
  }
  return best;
}

/** Graph nodes to look at next, the least priority first and of equals the lowest number (a binary heap). */
class NodeHeap {
  constructor() { this.keys = []; this.nodes = []; this.size = 0; }

  clear() { this.size = 0; }

  push(node, key) {
    const { keys, nodes } = this;
    let i = this.size++;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (keys[up] < key || keys[up] === key && nodes[up] <= node) break;
      keys[i] = keys[up]; nodes[i] = nodes[up];
      i = up;
    }
    keys[i] = key; nodes[i] = node;
  }

  /** The first node, or -1 when none is left. */
  pop() {
    if (!this.size) return -1;
    const { keys, nodes } = this, first = nodes[0], n = --this.size, key = keys[n], node = nodes[n];
    for (let i = 0; ;) {
      let c = 2 * i + 1;
      if (c < n && c + 1 < n && (keys[c + 1] < keys[c] || keys[c + 1] === keys[c] && nodes[c + 1] < nodes[c])) c++;
      if (c >= n || key < keys[c] || key === keys[c] && node <= nodes[c]) { keys[i] = key; nodes[i] = node; break; }
      keys[i] = keys[c]; nodes[i] = nodes[c];
      i = c;
    }
    return first;
  }
}

class RoadGraph {
  constructor(course, zoneAt) {
    const junctions = course?.junctions ?? [];
    this.nodes = junctions.map(([x, z]) => ({ x, z }));
    this.adj = this.nodes.map(() => []);
    this.edges = [];
    this.edgeCells = new Map();
    this.sampleCells = new Map();
    const J = junctions.length;
    const addNode = ([x, z]) => {
      this.nodes.push({ x, z });
      this.adj.push([]);
      return this.nodes.length - 1;
    };
    for (const road of course?.roads ?? []) {
      const pts = road?.pts;
      if (!Array.isArray(pts) || pts.length < 2) continue;
      const a = Number.isInteger(road.a) && road.a >= 0 && road.a < J ? road.a : addNode(pts[0]);
      const b = Number.isInteger(road.b) && road.b >= 0 && road.b < J ? road.b : addNode(pts[pts.length - 1]);
      const cum = cumulative(pts);
      const length = cum[cum.length - 1];
      let zoned = false;
      for (let s = 0; s <= length && !zoned; s += 2) zoned = !!zoneAt(...pointAt(pts, cum, s));
      const e = this.edges.length;
      this.edges.push({ pts, cum, length, a, b, zoned, searchable: !zoned && !WALK_ONLY.has(road.kind), kind: road.kind ?? '', name: road.name ?? '' });
      this.adj[a].push(e);
      if (b !== a) this.adj[b].push(e);
      const xs = pts.map(([x]) => x), zs = pts.map(([, z]) => z);
      for (const key of this._cells(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs))) {
        this._index(this.edgeCells, key, e);
      }
    }
    // Spawn candidates every 10 m with the road direction there.
    for (const [ei, e] of this.edges.entries()) {
      if (!e.searchable) continue;
      for (let s = 0; s <= e.length; s += 10) {
        const [x, z] = pointAt(e.pts, e.cum, s);
        const key = this._key(Math.floor(x / GRID_STEP), Math.floor(z / GRID_STEP));
        this._index(this.sampleCells, key, { x, z, edge: ei, s });
      }
    }
  }

  _key(i, j) { return `${i},${j}`; }

  *_cells(x0, z0, x1, z1) {
    for (let i = Math.floor(x0 / GRID_STEP); i <= Math.floor(x1 / GRID_STEP); i++) {
      for (let j = Math.floor(z0 / GRID_STEP); j <= Math.floor(z1 / GRID_STEP); j++) yield this._key(i, j);
    }
  }

  _index(cells, key, value) {
    const bucket = cells.get(key);
    if (bucket) bucket.push(value);
    else cells.set(key, [value]);
  }

  *nearbySamples(x, z, radius) {
    for (const key of this._cells(x - radius, z - radius, x + radius, z + radius)) {
      const points = this.sampleCells.get(key);
      if (points) yield* points;
    }
  }

  /** Nearest point on any road: {edge, s, x, z, d} or null. */
  nearest(x, z, searchRoads = false) {
    let best = null;
    const consider = (ei) => {
      const e = this.edges[ei];
      if (searchRoads && !e.searchable) return;
      const p = project(e.pts, e.cum, x, z);
      if (p && (!best || p.d < best.d || p.d === best.d && ei < best.edge)) best = { ...p, edge: ei };
    };
    const local = new Set();
    for (const key of this._cells(x - GRID_STEP, z - GRID_STEP, x + GRID_STEP, z + GRID_STEP)) {
      for (const edge of this.edgeCells.get(key) ?? []) local.add(edge);
    }
    for (const edge of local) consider(edge);
    // A closer point fits inside the indexed square. Only sparse outskirts need a full scan.
    if (!best || best.d > GRID_STEP) {
      for (let edge = 0; edge < this.edges.length; edge++) if (!local.has(edge)) consider(edge);
    }
    return best;
  }

  /** A* over the road graph; avoids edges through safe zones unless `allowZoned`. */
  _search(from, to, allowZoned, limit = Infinity) {
    const ea = this.edges[from.edge];
    const eb = this.edges[to.edge];
    const N = this.nodes.length;
    // Searches never overlap, so they share their notes. `came`: edge used to reach the node.
    const { g, came, closed, priority, open } = this._notes ??= {
      g: new Float64Array(N), came: new Int32Array(N), closed: new Uint8Array(N), priority: new Float64Array(N), open: new NodeHeap() };
    g.fill(Infinity); came.fill(-1); closed.fill(0); open.clear();
    const h = (n) => hypot(this.nodes[n].x - to.x, this.nodes[n].z - to.z);
    g[ea.a] = Math.min(g[ea.a], from.s);
    g[ea.b] = Math.min(g[ea.b], ea.length - from.s);
    for (const n of [ea.a, ea.b]) open.push(n, priority[n] = g[n] + h(n));
    const goalA = eb.a, goalB = eb.b;
    const extraB = goalA === goalB ? Math.min(to.s, eb.length - to.s) : eb.length - to.s;
    const extraA = goalA === goalB ? extraB : to.s;
    let best = limit;
    let bestNode = -1;
    for (;;) {
      const n = open.pop(); // the least priority, and of equals the lowest number
      if (n < 0) break;
      if (closed[n]) continue; // reached again by a shorter way since
      if (priority[n] >= best) break;
      closed[n] = 1;
      if (n === goalA || n === goalB) {
        const whole = g[n] + (n === goalA ? extraA : extraB);
        if (whole < best) { best = whole; bestNode = n; }
      }
      for (const e of this.adj[n]) {
        const edge = this.edges[e];
        if ((edge.zoned && !allowZoned) || (limit !== Infinity && !edge.searchable)) continue;
        const m = edge.a === n ? edge.b : edge.a;
        if (!closed[m] && g[n] + edge.length < g[m]) {
          g[m] = g[n] + edge.length;
          came[m] = e;
          open.push(m, priority[m] = g[m] + h(m));
        }
      }
    }
    if (bestNode < 0) return null;
    // Walk back from the goal node to a start node of the first edge.
    const chain = [];
    let n = bestNode;
    for (let guard = 0; came[n] >= 0 && guard < N; guard++) {
      const e = came[n];
      const edge = this.edges[e];
      const prev = edge.a === n ? edge.b : edge.a;
      if (g[prev] + edge.length > g[n] + 1e-6) break;
      chain.push({ e, from: prev, to: n });
      n = prev;
      if ((n === ea.a && g[n] === from.s) || (n === ea.b && g[n] === ea.length - from.s)) break;
    }
    chain.reverse();
    return { startNode: n, goalNode: bestNode, chain };
  }

  /** Road route as a polyline from (px, pz) to (tx, tz). */
  route(px, pz, tx, tz) {
    const from = this.nearest(px, pz);
    const to = this.nearest(tx, tz);
    const start = [px, pz], end = [tx, tz];
    return (from && to && this.roadPath(start, end, from, to)) || [start, end];
  }

  /** A bounded route uses connected driving streets outside safe zones. */
  roadPath(start, end, from, to, limit = Infinity) {
    let pts;
    if (from.edge === to.edge) {
      const e = this.edges[from.edge];
      if (limit !== Infinity && (!e.searchable || Math.abs(from.s - to.s) > limit)) return null;
      pts = subPath(e.pts, e.cum, from.s, to.s);
    } else {
      const found = this._search(from, to, false, limit)
        ?? (limit === Infinity ? this._search(from, to, true) : null);
      if (!found) return null;
      const ea = this.edges[from.edge];
      const eb = this.edges[to.edge];
      pts = subPath(ea.pts, ea.cum, from.s, found.startNode === ea.a ? 0 : ea.length);
      for (const { e, from: a } of found.chain) {
        const edge = this.edges[e];
        pts.push(...(edge.a === a ? edge.pts : [...edge.pts].reverse()));
      }
      pts.push(...subPath(eb.pts, eb.cum, found.goalNode === eb.a ? 0 : eb.length, to.s));
    }
    const out = [start];
    for (const p of [...pts, end]) {
      const last = out[out.length - 1];
      if (hypot(p[0] - last[0], p[1] - last[1]) > 0.05) out.push([p[0], p[1]]);
    }
    if (out.length === 1) out.push(end);
    return out;
  }
}

// --- Police ----------------------------------------------------------------------------------

/** Every property a police unit ever has (object-shape.js says why); undefined means "not so far". */
function unitRecord(id, vehicle, type) {
  return {
    id, vehicle, suspectId: null, state: 'chase', siren: true, path: null, cum: null, progress: 0,
    replanIn: POLICE.replan, dest: null, leaving: 0, offRoad: false, type, maxHealth: vehicle.health,
    parked: undefined, role: undefined, cap: undefined, slot: undefined, call: undefined, boxed: undefined, ramming: undefined,
    blockAt: undefined, footHold: undefined, pit: undefined, pitCool: undefined, searchAim: undefined, sweep: undefined, wreckAge: undefined,
  };
}
settleShape(unitRecord('', { health: 0 }, 'patrol'));

/**
 * The police response. Units are police cars from the injected vehicle API, requested per
 * suspect by heat level (1, 2 or 3 cars, at most POLICE.max in all). They spawn on a road 150 to
 * 300 m from the suspect, out of the suspect's facing when possible, drive the road graph (A*
 * over junctions, pure-pursuit steering), and approach the last reported or observed position.
 * Cruisers that lose contact sweep nearby streets from that last known position.
 * A grounded suspect is arrested after sustained slow contact with an active unit. Units hold
 * at safe-zone edges with their sirens off and brake for people ahead. Units drive away when
 * their suspect is no longer wanted and are removed once far from every player.
 */
export class Police {
  /**
   * @param {object} course course.json (roads, junctions)
   * @param {object} world World (safeZoneAt, buildingAt, inBounds)
   * @param {{rng: () => number, vehicleApi: {newVehicle: Function, vehicleStep: Function}, max?: number}} opts
   *   vehicleApi: vehicle.js's newVehicle(kind, [x, z], heading, {id}) and
   *   vehicleStep(v, {throttle, steer, brake, handbrake}, world, dt, {others, bodies}).
   */
  constructor(course, world, { rng, vehicleApi, max = POLICE.max } = {}) {
    if (typeof vehicleApi?.newVehicle !== 'function' || typeof vehicleApi?.vehicleStep !== 'function') {
      throw new TypeError('Police needs a vehicleApi with newVehicle and vehicleStep');
    }
    if (typeof rng !== 'function') throw new TypeError('Police needs an rng');
    this.world = world;
    this.rng = rng;
    this.api = vehicleApi;
    this.max = max;
    this._zones = (world?.course?.zones ?? []).filter((zone) => NO_COMBAT_ZONES.includes(zone.kind)).map((zone) => {
      const xs = zone.poly.map((p) => p[0]);
      const zs = zone.poly.map((p) => p[1]);
      return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    });
    this.graph = new RoadGraph(course, (x, z) => this._zoneAt(x, z));
    /** @type {Array<{id: string, vehicle: object, suspectId: *, state: 'chase'|'hold'|'leave', siren: boolean}>} */
    this.units = [];
    this._nextId = 1;
    this._track = new Map();
    // Snapshots carry health on the patrol car's scale (the wire checks it against that maximum).
    this._wireHealth = vehicleApi.newVehicle('police', [0, 0], 0, { id: 'police-probe' })?.health ?? 100;
    /**
     * Optional pursuit tactics (police-pursuit.js): `goal(unit, suspect, police)` may return a road
     * goal [x, z] while the suspect is in sight, and `steer(unit, suspect, input, ctx)` may return
     * replacement controls for close-quarters driving (follow, PIT, ram, box in).
     */
    this.tactics = null;
    /** Optional `(suspect) => stars` (0..5); sets `suspect.stars` each step. */
    this.starsOf = null;
    /** Open calls for service (respondTo). */
    this.calls = [];
    /** Optional `(unit) => boolean`: its officers are back in the car (a unit waits for them before driving off). */
    this.crewAboard = null;
    /** Optional `(unit, players) => boolean`: one of its officers on foot is in someone's view (a unit is removed with
     * its crew, so it stays while they would be seen to vanish). */
    this.crewSeen = null;
    /** Optional `(suspect) => metres|null`: ground units' sight range where the suspect is (alleys, lots). */
    this.coverOf = null;
    this._nextCall = 1;
  }

  /**
   * Send a unit to check a place with no known offender (a 911 call). Urgent calls (shots heard)
   * get two units with lights and siren; routine ones one unit at road speed. A call within
   * CALLS.merge of an open one joins it. The first unit is sent at once when a car is free.
   * @param {number} x @param {number} z
   * @param {{nature?: string, urgent?: boolean}} [opts]
   * @returns {{call: object, unit: object|null, eta: number|null, joined: boolean}|null} null when x, z is unusable
   */
  respondTo(x, z, { nature = 'check', urgent = false } = {}) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || this._zoneAt(x, z)) return null;
    const open = this.calls.find((c) => hypot(c.x - x, c.z - z) < CALLS.merge);
    if (open) {
      open.urgent ||= !!urgent;
      const unit = this.units.find((u) => u.suspectId === open.id && activePolice(u)) ?? null;
      return { call: open, unit, eta: unit ? this._eta(unit) : null, joined: true };
    }
    if (this.calls.length >= CALLS.max) this.calls.shift();
    const call = { id: `call:${this._nextCall++}`, x, z, nature: String(nature).slice(0, 40), urgent: !!urgent, age: 0, onScene: 0, closed: false };
    this.calls.push(call);
    const free = this.units.filter((u) => !isWrecked(u.vehicle) && !u.parked).length < this.max;
    const unit = free ? this._spawn({ id: call.id, x, z }, 'patrol') : null;
    if (unit) this._fitCall(unit, call);
    const t = this._tracker(call.id);
    t.lastKnown = [x, z];
    t.spawnIn = POLICE.spawnEvery;
    return { call, unit, eta: unit ? this._eta(unit) : null, joined: false };
  }

  _fitCall(unit, call) {
    unit.call = call.id;
    unit.cap = call.urgent ? UNIT_TYPES.patrol.cap * 0.8 : CALLS.routineSpeed;
  }

  /** Seconds for a unit to drive the rest of its route at about two thirds of its cap. */
  _eta(unit) {
    const left = unit.cum?.length ? Math.max(0, unit.cum.at(-1) - (unit.progress ?? 0)) : 0;
    return left / Math.max(6, 0.66 * (unit.cap ?? POLICE.chaseSpeed));
  }

  /** Calls as suspects for the step (a place to go to, never seen, chased or arrested). */
  _callSuspects(dt) {
    const out = [];
    for (const c of this.calls) {
      c.age += dt;
      const units = this.units.filter((u) => u.suspectId === c.id && activePolice(u));
      if (units.some((u) => hypot(u.vehicle.x - c.x, u.vehicle.z - c.z) < CALLS.arrive && Math.abs(u.vehicle.speed) < 3)) c.onScene += dt;
      if (c.onScene >= CALLS.onScene || (c.onScene === 0 && c.age > CALLS.expire)) c.closed = true;
      if (!c.closed) out.push({ id: c.id, x: c.x, z: c.z, level: c.urgent ? CALLS.urgentUnits : 1, call: true, urgent: c.urgent, inVehicle: false, speed: 0 });
    }
    if (this.calls.some((c) => c.closed)) this.calls = this.calls.filter((c) => !c.closed);
    return out;
  }

  _newId(type) {
    const n = this._nextId++;
    if (this._nextId >= ID_BLOCK) this._nextId = 1;
    return `police-${(UNIT_TYPES[type]?.code ?? 0) * ID_BLOCK + n}`;
  }

  _unit(id, vehicle, type, extra) {
    return Object.assign(unitRecord(id, vehicle, type), extra);
  }

  /**
   * Park a unit (a roadblock car) at a point with its lights on. It stays put, sees and can make
   * arrests like any active unit, and drives off once its suspect is no longer wanted.
   * @param {{type?: string, x: number, z: number, heading: number, suspectId: *, role?: string}} spec
   * @returns {object|null} the unit, or null at the parked-unit cap
   */
  placeUnit({ type = 'patrol', x, z, heading = 0, suspectId = null, role = 'roadblock' }) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || !UNIT_TYPES[type]) return null;
    if (this.units.filter((u) => u.parked && !isWrecked(u.vehicle)).length >= POLICE.roadblocks) return null;
    const id = this._newId(type);
    const vehicle = this.api.newVehicle(UNIT_TYPES[type].kind, [x, z], heading, { id });
    vehicle.y = this.world.heightAt?.(x, z) ?? vehicle.y;
    const unit = this._unit(id, vehicle, type, { suspectId, parked: true, role, cap: UNIT_TYPES[type].cap,
      path: [[x, z], [x, z]], cum: [0, 0] });
    this.units.push(unit);
    return unit;
  }

  /** Safe zone at a point (bounding boxes first, then the world's own test). */
  _zoneAt(x, z) {
    const zones = this._zones;
    for (let i = 0; i < zones.length; i++) {
      const b = zones[i];
      if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3]) return noCombatZoneAt(this.world, x, z);
    }
    return null;
  }

  /** Whether any zone's box comes within `reach` of a point. */
  _zoneNear(x, z, reach) {
    for (const b of this._zones) if (x + reach >= b[0] && x - reach <= b[2] && z + reach >= b[1] && z - reach <= b[3]) return true;
    return false;
  }

  _tracker(id) {
    let track = this._track.get(id);
    if (!track) {
      track = { x: null, z: null, moved: 0, walker: false, spawnIn: 0, arrestIn: 0, arrest: newArrest(), lastKnown: null,
        lastHeading: null, observed: false, sweep: null };
      this._track.set(id, track);
    }
    return track;
  }

  /** Seed a dispatch point when the simulation receives an in-game incident. */
  noteIncident(id, at) {
    if (id == null || !Number.isFinite(at?.[0]) || !Number.isFinite(at?.[1])) return;
    const track = this._tracker(id);
    track.lastKnown = [at[0], at[1]];
    track.lastHeading = null;
    track.sweep = null;
  }

  _recordSight(track, suspect) {
    track.lastKnown = [suspect.x, suspect.z];
    track.lastHeading = suspect.heading;
    track.observed = true;
    track.sweep = null;
  }

  _spawn(s, type = null) {
    const goal = this.graph.nearest(s.x, s.z, true);
    if (!goal) return null;
    const highway = type === 'trooper' ? 90 : 0; // troopers come in off the main roads
    const headed = Number.isFinite(s.heading);
    const fx = headed ? Math.sin(s.heading) : 0;
    const fz = headed ? -Math.cos(s.heading) : 0;
    // A suspect driving away: units come in on the roads ahead of them (an intercept), not from behind
    // where they could never catch up. Otherwise they come from behind, out of the suspect's way.
    const fleeing = headed && Math.abs(s.speed ?? 0) >= POLICE.interceptSpeed;
    // Players who could watch a car appear (the camera's view, despawn-sight.js): such points are a last resort.
    const viewers = this._viewers ?? null;
    const byRoad = new Map();
    for (const p of this.graph.nearbySamples(s.x, s.z, POLICE.spawnMax)) {
      const dx = p.x - s.x, dz = p.z - s.z;
      const distance = hypot(dx, dz);
      if (distance < POLICE.spawnMin || distance > POLICE.spawnMax) continue;
      if (!this.world.inBounds(p.x, p.z) || this._zoneAt(p.x, p.z) || this.world.buildingAt(p.x, p.z)
          || this.units.some((u) => hypot(u.vehicle.x - p.x, u.vehicle.z - p.z) < 25)) continue;
      const cos = headed ? (dx * fx + dz * fz) / distance : 0;
      const facing = !headed ? 0 : fleeing ? (cos >= POLICE.interceptCone ? -90 * cos : cos < -0.2 ? 70 : 0) : cos >= 0 ? 55 : 0;
      const major = highway && MAJOR_ROADS.has(this.graph.edges[p.edge].kind) ? highway : 0;
      // In someone's view with no building in between (a coarse check here, a fine one for the shortlist).
      const open = !!viewers && inSight(viewers, p.x, p.z) && viewers.some((w) => Number.isFinite(w?.x) && clearLine(this.world, w.x, w.z, p.x, p.z, 12));
      const score = distance + facing - major + (open ? POLICE.spawnSeen : 0);
      const old = byRoad.get(p.edge);
      if (!old || score < old.score) byRoad.set(p.edge, { p, facing, open, score });
    }
    const pool = [...byRoad.values()].sort((a, b) => a.score - b.score || a.p.edge - b.p.edge).slice(0, SHORTLIST);
    let best = null;
    for (const { p, facing, open } of pool) {
      const path = this.graph.roadPath([p.x, p.z], [goal.x, goal.z], p, goal, POLICE.dispatchRouteMax);
      if (!path) continue;
      const cum = cumulative(path);
      if (cum.at(-1) > POLICE.dispatchRouteMax) continue;
      // In the view cone and with nothing in between: the car would pop into sight.
      const seen = open && viewers.some((w) => Number.isFinite(w?.x) && clearLine(this.world, w.x, w.z, p.x, p.z, 4));
      const score = cum.at(-1) + facing + (seen ? POLICE.spawnSeen : 0) + this.rng() * 10;
      if (!best || score < best.score) best = { p, path, cum, score };
    }
    if (!best) return null;
    const { p, path, cum } = best;
    const [aimX, aimZ] = pointAt(path, cum, 5);
    let kindOf = type ?? 'patrol';
    // The city's own fleet is part sedans, part SUVs.
    if (type === 'patrol' && this.rng() < POLICE.suvShare) kindOf = 'city';
    const id = this._newId(kindOf);
    const vehicle = this.api.newVehicle(UNIT_TYPES[kindOf].kind, [p.x, p.z], headingOf(aimX - p.x, aimZ - p.z), { id });
    vehicle.y = this.world.heightAt?.(p.x, p.z) ?? vehicle.y;
    // Units sent by stars (type given) drive at their type's pursuit speed; plain level requests keep the old pace.
    const unit = this._unit(id, vehicle, kindOf, { suspectId: s.id, path, cum, ...(type ? { cap: UNIT_TYPES[type].cap } : {}) });
    this.units.push(unit);
    return unit;
  }

  _setPath(u, pts) {
    u.path = pts;
    u.cum = cumulative(pts);
    u.progress = 0;
  }

  _pickDest(u, players) {
    let best = null;
    let bestD = -1;
    // The junction whose nearest player is furthest away. One player nearer than the best so far rules a junction out.
    for (const n of this.graph.nodes) {
      let d = players.length ? Infinity : 0;
      for (let i = 0; i < players.length && d > bestD; i++) d = Math.min(d, hypot(players[i].x - n.x, players[i].z - n.z));
      if (d > bestD && !this._zoneAt(n.x, n.z)) { bestD = d; best = n; }
    }
    u.dest = best ? [best.x, best.z] : [u.vehicle.x, u.vehicle.z];
  }

  _searchLeg(vehicle, anchor, checked) {
    const { x, z, heading } = vehicle;
    const from = this.graph.nearest(x, z, true);
    if (!from || from.d > POLICE.searchArrival || !clearLine(this.world, x, z, from.x, from.z)) return null;
    const fx = Math.sin(heading), fz = -Math.cos(heading);
    const candidates = [];
    for (const sample of this.graph.nearbySamples(anchor[0], anchor[1], POLICE.searchRadius)) {
      const around = hypot(sample.x - anchor[0], sample.z - anchor[1]);
      if (around < POLICE.searchSpacing || around > POLICE.searchRadius) continue;
      const dx = sample.x - x, dz = sample.z - z;
      const distance = hypot(dx, dz);
      if (distance < POLICE.searchSpacing || distance > POLICE.searchLegMax) continue;
      if (checked.some(point => hypot(sample.x - point.x, sample.z - point.z) < POLICE.searchSpacing)) continue;
      const forward = (dx * fx + dz * fz) / distance;
      candidates.push({ sample, score: Math.abs(distance - 48) + 28 * (1 - forward) });
    }
    candidates.sort((a, b) => a.score - b.score);
    for (const { sample } of candidates.slice(0, 8)) {
      if (!this.world.inBounds(sample.x, sample.z) || this.world.buildingAt(sample.x, sample.z)) continue;
      const path = this.graph.roadPath([x, z], [sample.x, sample.z], from, sample, POLICE.searchLegMax);
      if (!path) continue;
      const cum = cumulative(path);
      const length = cum.at(-1);
      if (length > POLICE.searchLegMax) continue;
      const [aheadX, aheadZ] = pointAt(path, cum, 9);
      const turn = wrap(headingOf(aheadX - x, aheadZ - z) - heading);
      if (Math.abs(turn) > 1.75) continue;
      return { sample, path, length };
    }
    return null;
  }

  _sweepRoads(unit, track) {
    const sweep = track.sweep ??= { checked: [] };
    const vehicle = unit.vehicle;
    const aim = unit.searchAim;
    if (unit.sweep === sweep && unit.replanIn > 0
      && (!aim || hypot(aim.x - vehicle.x, aim.z - vehicle.z) > POLICE.stopFrom)) return;
    unit.sweep = sweep;
    const leg = this._searchLeg(vehicle, track.lastKnown, sweep.checked);
    unit.searchAim = leg?.sample ?? null;
    if (leg) {
      sweep.checked.push(leg.sample);
      this._setPath(unit, leg.path);
      unit.replanIn = 5 + leg.length / (0.66 * POLICE.searchSpeed);
    } else {
      const point = [vehicle.x, vehicle.z];
      this._setPath(unit, [point, point]);
      unit.replanIn = 4;
    }
  }

  /** Throttle, brake and steer to follow the unit's path; returns the controls and whether it holds at a zone. */
  _drive(u, ctx, cap) {
    const v = u.vehicle;
    const total = u.cum[u.cum.length - 1];
    const near = project(u.path, u.cum, v.x, v.z, u.progress - 5, u.progress + 30);
    if (near) u.progress = Math.max(u.progress, near.s);
    const speed = Math.max(0, v.speed);
    const L = Math.min(16, Math.max(5, 3 + 0.5 * speed));
    const { path, cum, progress } = u, a = AT_A, b = AT_B, c = AT_C, d = AT_D;
    const from = spotAt(path, cum, progress, 1, a), startX = a[0], startZ = a[1];
    spotAt(path, cum, progress + L, from, a);
    const lx = a[0], lz = a[1];
    const alpha = wrap(headingOf(lx - v.x, lz - v.z) - v.heading);
    const dist = Math.max(1e-3, hypot(lx - v.x, lz - v.z));
    const wheel = Math.atan((POLICE.wheelbase * 2 * Math.sin(alpha)) / dist);
    const steer = Math.max(-1, Math.min(1, wheel / POLICE.maxSteer));
    const reach = (d, vEnd = 0) => Math.sqrt(vEnd * vEnd + 2 * POLICE.decel * Math.max(0, d));

    let desired = cap;
    // Corners ahead: heading change over 10 m spans.
    const bends = Math.min(total, progress + 60);
    for (let s = progress, i = from; s < bends; s += 5) {
      i = spotAt(path, cum, s, i, a);
      spotAt(path, cum, s + 15, spotAt(path, cum, s + 10, spotAt(path, cum, s + 5, i, b), c), d);
      if (hypot(b[0] - a[0], b[1] - a[1]) < 1 || hypot(d[0] - c[0], d[1] - c[1]) < 1) continue;
      const turn = Math.abs(wrap(headingOf(d[0] - c[0], d[1] - c[1]) - headingOf(b[0] - a[0], b[1] - a[1])));
      if (turn > 0.05) desired = Math.min(desired, reach(s - u.progress, Math.sqrt(POLICE.lateral / (turn / 10))));
    }
    // Stop at the end of the path.
    desired = Math.min(desired, reach(total - u.progress - 0.5));
    if (Math.abs(alpha) > 1.6 && total - u.progress < 15) desired = 0;
    // Safe zones ahead, along the path and straight ahead: stop before them.
    const horizon = (speed * speed) / (2 * POLICE.decel) + POLICE.zoneMargin + 12;
    let zoneAhead = Infinity;
    // No point of either line is further than the horizon from where it starts: usually no zone is that near.
    if (this._zoneNear(startX, startZ, horizon + 0.1) || this._zoneNear(v.x, v.z, horizon + 0.1)) {
      for (let s = 0, i = from; s <= horizon; s += 1.5) {
        i = spotAt(path, cum, progress + s, i, a);
        const hx = v.x + Math.sin(v.heading) * s;
        const hz = v.z - Math.cos(v.heading) * s;
        if (this._zoneAt(a[0], a[1]) || this._zoneAt(hx, hz)) { zoneAhead = s; break; }
      }
    }
    let holding = false;
    if (zoneAhead < Infinity) {
      desired = Math.min(desired, reach(zoneAhead - POLICE.zoneMargin));
      holding = zoneAhead - POLICE.zoneMargin < 8;
    }
    // Anyone in the way: never run people down on purpose.
    const fx = Math.sin(v.heading);
    const fz = -Math.cos(v.heading);
    for (const body of ctx.bodies) {
      const dx = body.x - v.x;
      const dz = body.z - v.z;
      const ahead = dx * fx + dz * fz;
      const side = Math.abs(dx * -fz + dz * fx);
      if (ahead > 0 && ahead < horizon + 10 && side < 1.6 + (body.r ?? 0.35)) desired = Math.min(desired, reach(ahead - 4));
    }
    const err = desired - speed;
    const input = { throttle: 0, brake: 0, steer, handbrake: false };
    if (desired < 0.3) input.brake = 1;
    else if (err > 0) input.throttle = Math.min(1, err / 3);
    else input.brake = Math.min(1, -err / 3);
    return { input, holding };
  }

  /**
   * Advance the police by dt.
   * @param {number} dt seconds
   * @param {{suspects: Array<{id, x, z, level, protected?, indoors?, grounded?, inVehicle?, heading?, speed?}>,
   *   vehicles?: object[], bodies?: Array<{id, x, z, r, protected?}>, players?: Array<{x, z}>}} ctx
   *   suspects: every player with their heat level; vehicles: other vehicles (for vehicleStep);
   *   bodies: pedestrians and players on foot; players: positions for despawning (defaults to suspects).
   * @returns {{arrests: Array<*>, sirens: string[], seen: Array<*>}} arrests: suspects to respawn and
   *   clear; sirens: units with sirens on; seen: suspects a unit can see within 120 m (feed heatStep).
   */
  step(dt, ctx = {}) {
    const result = { arrests: [], sirens: [], seen: [] };
    if (!(dt > 0)) return result;
    const given = (ctx.suspects ?? []).filter((s) => s && Number.isFinite(s.x) && Number.isFinite(s.z));
    const players = (ctx.players ?? given).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.z));
    // Wanted stars (0..5) for each suspect, when a controller knows more than the 0..3 level.
    if (this.starsOf) for (const s of given) { const st = this.starsOf(s); if (Number.isFinite(st)) s.stars = st; }
    // Calls for service ride along as places to go (respondTo).
    const suspects = this.calls.length ? [...given, ...this._callSuspects(dt)] : given;
    const byId = new Map(suspects.map((s) => [s.id, s]));
    const wanted = (s) => s && !s.protected && (s.level | 0) > 0;

    // Record motion for arrests, and seed the first dispatch from the alert position.
    for (const s of suspects) {
      const t = this._tracker(s.id);
      t.moved = t.x == null ? 0 : hypot(s.x - t.x, s.z - t.z) / dt;
      t.x = s.x;
      t.z = s.z;
      t.spawnIn = Math.max(0, t.spawnIn - dt);
      t.arrestIn = Math.max(0, t.arrestIn - dt);
      if (wanted(s)) t.lastKnown ??= [s.x, s.z];
      else {
        t.lastKnown = null;
        t.lastHeading = null;
        t.observed = false;
        t.sweep = null;
        clearArrest(t.arrest);
      }
    }
    for (const id of [...this._track.keys()]) if (!byId.has(id)) this._track.delete(id);

    // Units whose suspect is gone, cold or protected give up (a roadblock pulls out and drives off).
    for (const u of this.units) {
      if (u.state !== 'leave' && !wanted(byId.get(u.suspectId))) {
        u.state = 'leave';
        u.siren = false;
        u.parked = false;
        u.dest = null;
        u.sweep = null;
        u.searchAim = null;
        u.replanIn = 0;
      }
    }

    // Requests: one, two or three units per suspect by level, or by RESPONSE when the suspect
    // carries wanted stars. Wrecks and parked roadblock cars do not take a mobile slot.
    let mobile = this.units.filter((u) => !isWrecked(u.vehicle) && !u.parked && !(u.state === 'leave' && u.leaving > POLICE.giveUpAfter)).length;
    this._viewers = players.length ? players : null; // spawn points out of everyone's view (_spawn)
    const visible = new Set();
    for (const s of suspects) {
      if (!wanted(s)) continue;
      const t = this._track.get(s.id);
      if (!s.call && policeSees(this.units, s, this.world, this.coverOf?.(s) ?? POLICE.sight)) {
        visible.add(s.id);
        this._recordSight(t, s);
        // A unit on a call that sees a wanted suspect drops the call and goes after them.
        for (const u of this.units) {
          if (u.call && activePolice(u) && !u.parked && policeSees([u], s, this.world, this.coverOf?.(s) ?? POLICE.sight)) {
            u.suspectId = s.id;
            u.call = null;
            u.cap = UNIT_TYPES[u.type]?.cap ?? u.cap;
            u.replanIn = 0;
          }
        }
      }
      // Out of sight, units head for where dispatch predicts the suspect went (the drifting search area of
      // police-crime.js, through the `searchOf` hook), not only the spot they were last seen at.
      if (!visible.has(s.id) && !s.call && t.lastKnown && this.searchOf) {
        const area = this.searchOf(s);
        if (area && Number.isFinite(area.x) && Number.isFinite(area.z)
          && hypot(area.x - t.lastKnown[0], area.z - t.lastKnown[1]) > POLICE.searchFollow) t.lastKnown = [area.x, area.z];
      }
      const list = Number.isFinite(s.stars) && s.stars > 0 ? RESPONSE[Math.min(5, Math.max(1, Math.round(s.stars)))] : null;
      const want = list ? list.length : POLICE.perLevel[Math.min(3, s.level | 0)];
      const mine = this.units.filter((u) => u.suspectId === s.id && activePolice(u) && !u.parked);
      const cap = list && s.stars > 3 ? Math.max(this.max, POLICE.maxPursuit) : this.max;
      if (mine.length < want && mobile < cap && t.spawnIn <= 0) {
        t.spawnIn = POLICE.spawnEvery;
        const [x, z] = t.lastKnown;
        const u = this._spawn({ id: s.id, x, z, heading: t.observed ? t.lastHeading : s.heading, speed: s.inVehicle ? s.speed : 0 },
          s.call ? 'patrol' : list ? nextUnitType(list, mine) : null);
        if (u) {
          mobile++;
          if (s.call) this._fitCall(u, s);
        }
      }
    }

    const bodies = (ctx.bodies ?? []).filter((b) => b && Number.isFinite(b.x) && Number.isFinite(b.z));
    const footBodies = [...bodies, ...suspects.filter((s) => !s.inVehicle && !bodies.some((b) => b.id === s.id)).map((s) => ({ id: s.id, x: s.x, z: s.z, r: 0.35, protected: !!s.protected }))];
    // Pursuit roles (follow, PIT, block, box) are shared out before anyone drives.
    this.tactics?.assign?.(this, given.filter(wanted), dt);

    // Lists every unit shares: the vehicles about (vehicleStep leaves out the one it drives) and who is in the way.
    const others = this.units.map((u) => u.vehicle);
    if (ctx.vehicles) for (const o of ctx.vehicles) others.push(o);
    const marks = this.units.map((unit) => ({ id: unit.id, x: 0, z: 0, r: 1.2, unit }));
    const obstacles = [...footBodies];

    for (const u of this.units) {
      const v = u.vehicle;
      if (isWrecked(v)) continue;
      u.replanIn -= dt;
      if (u.state === 'leave' && this.crewAboard && u.leaving < POLICE.boardWait && !this.crewAboard(u)) {
        // Officers walking back to the car: wait with the brakes on.
        u.leaving += dt;
        u.siren = false;
        this.api.vehicleStep(v, PARKED_INPUT, this.world, dt, { others, bodies: footBodies, wetness: ctx.wetness });
        continue;
      }
      if (u.parked) {
        // A roadblock car: lights on, brakes set; it can still be shoved.
        u.siren = true;
        u.state = 'chase';
        this.api.vehicleStep(v, PARKED_INPUT, this.world, dt, { others, bodies: footBodies, wetness: ctx.wetness });
        continue;
      }
      let cap = u.cap ?? POLICE.chaseSpeed;
      let searching = false;
      const suspect = byId.get(u.suspectId);
      if (u.state === 'leave') {
        cap = POLICE.leaveSpeed;
        u.leaving += dt;
        if (!u.dest) this._pickDest(u, players);
        if (!u.path || u.replanIn <= 0) {
          this._setPath(u, this.graph.route(v.x, v.z, u.dest[0], u.dest[1]));
          u.replanIn = 5;
        }
      } else {
        const t = this._track.get(u.suspectId);
        if (u.sweep && u.sweep !== t.sweep) {
          u.sweep = null;
          u.searchAim = null;
          u.replanIn = 0;
        }
        const seenNow = visible.has(u.suspectId);
        // In sight, tactics may aim the route ahead of the suspect (an intercept or a junction to block).
        const goal = seenNow && suspect && this.tactics?.goal ? this.tactics.goal(u, suspect, this) : null;
        const [x, z] = goal ?? t.lastKnown;
        const d = hypot(x - v.x, z - v.z);
        if (seenNow) t.walker = !!suspect && !suspect.inVehicle && !suspect.call; // as last seen
        const open = d < POLICE.offRoad && clearLine(this.world, v.x, v.z, x, z);
        const walker = open && !goal && !!t.walker; // round a corner from them it drives on
        const k = Math.min(1, (goal ? 1 : walker ? POLICE.footFrom : POLICE.stopFrom) / Math.max(d, 1e-6));
        const stop = [x + (v.x - x) * k, z + (v.z - z) * k];
        searching = !seenNow && (t.observed || d < POLICE.offRoad);
        if (suspect?.call) searching = false; // a call is a place to go to and wait at
        if (searching) cap = POLICE.searchSpeed;
        else if (u.cap && suspect && !suspect.inVehicle && !suspect.call) cap = Math.min(cap, 17); // a suspect on foot
        if (walker) cap = Math.min(cap, 1.5 + Math.sqrt(2 * POLICE.footDecel * Math.max(0, d - POLICE.footFrom)));
        if (searching && t.observed && (u.sweep || d <= POLICE.searchArrival)) {
          this._sweepRoads(u, t);
        } else if (open) {
          this._setPath(u, [[v.x, v.z], stop]);
          u.offRoad = true;
        } else if (!u.path || u.offRoad || u.replanIn <= 0) {
          this._setPath(u, this.graph.route(v.x, v.z, stop[0], stop[1]));
          u.replanIn = u.cap && seenNow ? POLICE.pursuitReplan : POLICE.replan;
          u.offRoad = false;
        }
      }
      // A suspect running on foot: a unit that gets close pulls up so its officers can get out after them
      // (npc-officers.js only opens the doors of a car that has stopped), waits while they are out and picks
      // them up again before it drives on. Without this it trails a runner at walking pace for ever.
      if (u.state !== 'leave' && this._footHold(u, suspect, visible.has(u.suspectId), dt)) {
        u.state = 'hold';
        u.siren = true;
        this.api.vehicleStep(v, PARKED_INPUT, this.world, dt, { others, bodies: footBodies, wetness: ctx.wetness });
        continue;
      }
      // People on foot, then the other units where they are now.
      obstacles.length = footBodies.length;
      for (const o of marks) {
        if (o.unit === u) continue;
        o.x = o.unit.vehicle.x; o.z = o.unit.vehicle.z;
        obstacles.push(o);
      }
      let { input, holding } = this._drive(u, { bodies: obstacles }, cap);
      if (u.state !== 'leave') u.state = holding || searching ? 'hold' : 'chase';
      u.siren = u.state === 'chase' && (!suspect?.call || suspect.urgent);
      if (this.tactics?.steer && u.state === 'chase' && suspect && !suspect.call && !holding) {
        input = this.tactics.steer(u, suspect, input, { dt, units: this.units, bodies: obstacles, world: this.world,
          visible: visible.has(u.suspectId), graph: this.graph }) ?? input;
      }
      const px = v.x;
      const pz = v.z;
      this.api.vehicleStep(v, input, this.world, dt, { others, bodies: footBodies, wetness: ctx.wetness });
      // Last line of defence: a police car never ends a step inside a safe zone.
      if (this._zoneAt(v.x, v.z) && !this._zoneAt(px, pz)) {
        v.x = px;
        v.z = pz;
        v.speed = 0;
      }
    }

    // Leave a few wrecks visible briefly. Mobile cars stay first in the room snapshot.
    const wrecks = [];
    this.units = this.units.filter((u) => {
      const v = u.vehicle;
      if (isWrecked(v)) {
        v.wrecked = true;
        v.health = v.speed = v.lat = 0;
        u.state = 'leave';
        u.siren = false;
        u.wreckAge = (u.wreckAge ?? 0) + dt;
        if (u.wreckAge < POLICE.wreckTime || (u.wreckAge < POLICE.wreckKeep && this._watched(u, players))) wrecks.push(u);
        return false;
      }
      if (u.state !== 'leave') return true;
      // Gone once well away or given up, and only out of everyone's sight (despawn-sight.js), its officers on foot too.
      if (this._watched(u, players) && u.leaving < POLICE.giveUpAfter * 3) return true;
      const far = players.every((p) => hypot(p.x - v.x, p.z - v.z) > POLICE.removeAt);
      return !far && u.leaving < POLICE.giveUpAfter;
    });
    // Over the limit, wrecks out of sight go first; while everyone can see them a few more stay.
    let kept = wrecks;
    if (wrecks.length > POLICE.wreckLimit) {
      const seen = wrecks.filter((u) => this._watched(u, players)).slice(-(POLICE.wreckLimit + 2));
      const hidden = wrecks.filter((u) => !seen.includes(u)).slice(-Math.max(0, POLICE.wreckLimit - seen.length));
      kept = wrecks.filter((u) => seen.includes(u) || hidden.includes(u));
    }
    this.units.push(...kept);

    // Sight, arrests, sirens.
    for (const s of given) {
      if (!wanted(s)) continue;
      const t = this._track.get(s.id);
      if (policeSees(this.units, s, this.world, this.coverOf?.(s) ?? POLICE.sight)) {
        result.seen.push(s.id);
        this._recordSight(t, s);
      }
      const units = this.units.filter((u) => u.suspectId === s.id);
      const me = { ...s, speed: Math.max(t.moved, Math.abs(s.speed ?? 0)) };
      if (t.arrestIn <= 0 && arrestStep(t.arrest, { units, me, world: this.world, dt })) {
        result.arrests.push(s.id);
        t.arrestIn = 5;
      }
    }
    for (const u of this.units) if (u.siren) result.sirens.push(u.id);
    return result;
  }

  /** The car or one of its officers out on foot is in someone's view (despawn-sight.js). */
  _watched(u, players) {
    return inSight(players, u.vehicle.x, u.vehicle.z) || !!this.crewSeen?.(u, players);
  }

  /**
   * Should this unit stand on its brakes for a suspect on foot? True while the suspect runs in sight within
   * POLICE.footStop with a clear line, and afterwards while its officers are still out of the car
   * (crewAboard hook), up to POLICE.footHoldMax seconds in all.
   */
  _footHold(u, s, seen, dt) {
    const v = u.vehicle;
    // Only a runner: a suspect standing still is driven up to and arrested from the car (arrestStep).
    const running = !!s && Math.max(this._track.get(s.id)?.moved ?? 0, Math.abs(s.speed ?? 0)) > POLICE.footRunning;
    const onFoot = !!s && !s.inVehicle && !s.call && !s.protected;
    const d = s ? hypot(s.x - v.x, s.z - v.z) : Infinity;
    const close = onFoot && running && seen && d < POLICE.footStop && clearLine(this.world, v.x, v.z, s.x, s.z);
    const out = this.crewAboard ? !this.crewAboard(u) : false;
    const held = u.footHold ?? 0;
    // Once it has started to pull up it stands until its officers are out: the doors only open on a stopped car, and
    // a runner gets past footStop again while it brakes. Letting go there, it drove on, braked again and trailed the
    // runner at about 21 m for minutes with nobody getting out.
    const pulling = held > 0 && !out && onFoot && d < POLICE.footReach && held < POLICE.footPull;
    if (held < POLICE.footHoldMax && (close || pulling || (held > 0 && out))) {
      u.footHold = held + dt;
      return true;
    }
    if (!out) u.footHold = 0;
    return false;
  }

  /**
   * Units as plain arrays: [id, x, z, heading, speed, state (0 chase, 1 hold, 2 leave), suspectId, health].
   * @returns {Array<Array>}
   */
  snapshot() {
    return this.units.map((u) => [u.id, u.vehicle.x, u.vehicle.z, u.vehicle.heading, u.vehicle.speed, STATES.indexOf(u.state), u.suspectId ?? null, this._wireHealthOf(u)]);
  }

  /** Health on the patrol car's scale; other types are scaled from their own maximum. */
  _wireHealthOf(u) {
    const h = u.vehicle.health;
    if ((u.type ?? 'patrol') === 'patrol' || !(u.maxHealth > 0)) return h;
    return Math.round(Math.max(0, Math.min(1, h / u.maxHealth)) * this._wireHealth * 100) / 100;
  }

  checkHolds(units, local) {
    // A client can receive several snapshots before it resumes stepping as host.
    // Check each hold against the last suspect position recorded by step().
    for (const [id, t] of this._track) {
      if (t.arrest.t <= 0) continue;
      if (!units.some((u) => u.suspectId === id && arrestDistance(u, t, this.world) !== null)) clearArrest(t.arrest);
    }
    if (local) {
      const mine = units.filter(u => u.suspectId === local.me.id);
      arrestStep(local.arrest, { ...local.terms, units: mine, me: local.me, world: this.world, dt: 0 });
    }
  }

  /** An already validated packet superseded before rendering can still interrupt contact. */
  checkSkippedSnapshot(rows, local) {
    if (!local && !this._track.size) return;
    const units = rows.map(([, x, z, , speed, state, suspectId, health]) => ({
      suspectId, state: STATES[state], vehicle: { x, z, speed: Math.max(0, speed), health },
    }));
    this.checkHolds(units, local);
  }

  /**
   * Replace the units with those in a snapshot (from another host). Malformed entries are dropped.
   * @param {Array<Array>} snap
   */
  applySnapshot(snap, local = null) {
    const units = [];
    const seen = new Set();
    for (const row of Array.isArray(snap) ? snap : []) {
      if (!Array.isArray(row) || row.length < 8) continue;
      const [id, x, z, heading, speed, state, suspectId, health] = row;
      if (typeof id !== 'string' || seen.has(id)) continue;
      if (![x, z, heading, speed, health].every(Number.isFinite) || !STATES[state]) continue;
      seen.add(id);
      const type = unitType(id);
      const vehicle = this.api.newVehicle(UNIT_TYPES[type].kind, [x, z], heading, { id });
      const maxHealth = vehicle.health ?? 100;
      vehicle.speed = Math.min(60, Math.max(0, speed));
      const scaled = type === 'patrol' ? health : (health / this._wireHealth) * maxHealth;
      vehicle.health = Math.min(maxHealth, Math.max(0, scaled));
      vehicle.wrecked = vehicle.health === 0;
      if (vehicle.wrecked) vehicle.speed = 0;
      units.push(this._unit(id, vehicle, type, { suspectId, state: STATES[state], siren: state === 0 && !vehicle.wrecked, replanIn: 0, maxHealth }));
      const n = Number(/^police-(\d+)$/.exec(id)?.[1]);
      if (Number.isFinite(n)) this._nextId = Math.max(this._nextId, (n % ID_BLOCK) + 1);
    }
    this.checkHolds(units, local);
    this.units = units;
  }
}

