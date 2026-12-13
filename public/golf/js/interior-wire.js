// Players inside a building, shared with the other players in the city. Small live events, relayed
// like the other roam events (old clients ignore the kinds):
//   { k: 'in-fire', b: building id, f: floor (left out on the ground floor), p: shooter [x, y, z, heading],
//     w: weapon, o: muzzle [x, y, z] in the interior's own frame, e: where each pellet ended (up to 8
//     points), h: people hit as [id, damage, 1 if killed], v: players hit (optional) as
//     [player id, damage, x, y, z where the last round struck, shots] }
//   { k: 'in-blow', b, f, p, w: melee weapon, h: people hit, v: players hit } — a punch or a swing
//   { k: 'in-pos', b, f, p, a: animation, w: weapon in hand, m: 1 gun out, 2 aiming, 4 reloading, 8 fists up }
// Someone inside the same building and floor sees the other player, their shots land and their
// people react; anyone outside close by hears the shots muffled. A player hit (`v`) is only a claim:
// the struck player's own client checks it (interior-pvp.js) before any damage.
// Pure: packing and validation only.

export const IN_FIRE = 'in-fire';
export const IN_BLOW = 'in-blow';
export const IN_POS = 'in-pos';
export const IN_FIRE_LIMITS = Object.freeze({ pellets: 8, hits: 8, reach: 90, height: 40, length: 80, damage: 500, id: 32, blows: 3, floors: [-4, 60],
  victims: 3, shots: 4 });
/** Animations a player inside may be drawn with. */
export const IN_ANIMS = Object.freeze(['idle', 'walk', 'run', 'jump', 'fall', 'swim', 'sit', 'down', 'dance']);
/** The `m` bits of a presence event. */
export const IN_POSE = Object.freeze({ armed: 1, aiming: 2, reloading: 4, guard: 8 });

const cm = (v) => Math.round(v * 100) / 100;
const finite = (...v) => v.every(Number.isFinite);

function point(p, near = null, reach = IN_FIRE_LIMITS.reach) {
  if (!Array.isArray(p) || p.length !== 3 || !finite(p[0], p[1], p[2])) return null;
  if (Math.abs(p[1]) > IN_FIRE_LIMITS.height) return null;
  if (near ? Math.hypot(p[0] - near[0], p[2] - near[2]) > IN_FIRE_LIMITS.length : Math.abs(p[0]) > reach || Math.abs(p[2]) > reach) return null;
  return [p[0], p[1], p[2]];
}

const point3 = (p) => point(p);

function personId(id) {
  if (Number.isInteger(id) && id >= 0 && id < 2 ** 31) return id;
  if (typeof id === 'string' && id.length > 0 && id.length <= IN_FIRE_LIMITS.id && /^[\w:.-]+$/.test(id)) return id;
  return null;
}

/** A building id as sent: an integer or a short plain string. */
export function buildingKey(id) {
  return personId(id);
}

/** A floor as sent (missing means the ground floor), or null. */
export function floorKey(f) {
  if (f == null) return 0;
  return Number.isInteger(f) && f >= IN_FIRE_LIMITS.floors[0] && f <= IN_FIRE_LIMITS.floors[1] ? f : null;
}

/** Where a player stands inside: [x, y, z, heading] rounded for the wire, or null. */
export function packPlace(x, y, z, heading) {
  if (!finite(x, y, z, heading)) return null;
  const h = heading - Math.PI * 2 * Math.floor((heading + Math.PI) / (Math.PI * 2));
  const p = [cm(x), cm(y), cm(z), Math.round(h * 1000) / 1000];
  return readPlace(p);
}

function readPlace(p) {
  if (!Array.isArray(p) || p.length !== 4 || !finite(p[0], p[1], p[2], p[3])) return null;
  if (Math.abs(p[0]) > IN_FIRE_LIMITS.reach || Math.abs(p[2]) > IN_FIRE_LIMITS.reach || Math.abs(p[1]) > IN_FIRE_LIMITS.height
    || Math.abs(p[3]) > Math.PI + 0.01) return null;
  return [p[0], p[1], p[2], p[3]];
}

/** The building, floor and optional place every indoor event starts with, or null. */
function header(msg) {
  const building = buildingKey(msg.b), floor = floorKey(msg.f);
  if (building == null || floor == null) return null;
  const at = msg.p == null ? null : readPlace(msg.p);
  if (msg.p != null && !at) return null;
  return { building, floor, at };
}

function weaponEntry(name, weapons) {
  return typeof name === 'string' && Object.prototype.hasOwnProperty.call(weapons ?? {}, name) ? weapons[name] : null;
}

function packHits(hits, max) {
  const h = [];
  const seen = new Set();
  for (const hit of hits ?? []) {
    if (h.length >= max) break;
    const id = personId(hit?.id);
    if (id == null || seen.has(id) || !(hit.damage > 0)) continue;
    seen.add(id);
    h.push([id, Math.round(Math.min(IN_FIRE_LIMITS.damage, hit.damage) * 10) / 10, hit.kill ? 1 : 0]);
  }
  return h;
}

/** Hit rows read back, or null when any is malformed. */
function readHits(rows, max, cap = IN_FIRE_LIMITS.damage) {
  const hits = [];
  if (rows == null) return hits;
  if (!Array.isArray(rows) || rows.length > max) return null;
  const seen = new Set();
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 3) return null;
    const id = personId(row[0]);
    const damage = row[1];
    if (id == null || seen.has(id) || !Number.isFinite(damage) || damage <= 0 || damage > cap || (row[2] !== 0 && row[2] !== 1)) return null;
    seen.add(id);
    hits.push({ id, damage, kill: row[2] === 1 });
  }
  return hits;
}

/** A player's id as roam-net names them (p1, p2 ...), or null. */
export function playerKey(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= 24 && /^[\w.-]+$/.test(id) ? id : null;
}

function packVictims(victims) {
  const v = [];
  const seen = new Set();
  for (const hit of victims ?? []) {
    if (v.length >= IN_FIRE_LIMITS.victims) break;
    const id = playerKey(hit?.id), p = hit?.point;
    if (id == null || seen.has(id) || !(hit.damage > 0) || !Array.isArray(p) || !finite(p[0], p[1], p[2])) continue;
    const shots = Math.max(1, Math.min(IN_FIRE_LIMITS.shots, Math.round(hit.shots ?? 1)));
    seen.add(id);
    v.push([id, Math.round(Math.min(IN_FIRE_LIMITS.damage, hit.damage) * 10) / 10, cm(p[0]), cm(p[1]), cm(p[2]), shots]);
  }
  return v;
}

/** Player hits read back ([] when there are none), or null when any is malformed. */
function readVictims(rows, cap = IN_FIRE_LIMITS.damage, maxShots = IN_FIRE_LIMITS.shots) {
  const out = [];
  if (rows == null) return out;
  if (!Array.isArray(rows) || rows.length > IN_FIRE_LIMITS.victims) return null;
  const seen = new Set();
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 6) return null;
    const [raw, damage, x, y, z, shots] = row;
    const id = playerKey(raw);
    const point = point3([x, y, z]);
    if (id == null || seen.has(id) || !point || !Number.isFinite(damage) || damage <= 0 || damage > cap
      || !Number.isInteger(shots) || shots < 1 || shots > maxShots) return null;
    seen.add(id);
    out.push({ id, damage, point, shots });
  }
  return out;
}

function withHeader(msg, { building, floor = 0, at = null }) {
  const b = buildingKey(building), f = floorKey(floor);
  if (b == null || f == null) return null;
  msg.b = b;
  if (f) msg.f = f;
  if (at) {
    const p = packPlace(at[0], at[1], at[2], at[3]);
    if (p) msg.p = p;
  }
  return msg;
}

/**
 * The live event for one shot fired indoors, or null when it cannot be described.
 * @param {{building: number|string, weapon: string, origin: number[], ends: number[][],
 *   hits?: {id: number|string, damage: number, kill?: boolean}[]}} shot
 */
export function packIndoorShot({ building, floor = 0, at = null, weapon, origin, ends, hits = [], victims = [] } = {}) {
  const b = buildingKey(building);
  const o = point(origin);
  if (b == null || floorKey(floor) == null || typeof weapon !== 'string' || !o || !Array.isArray(ends) || !ends.length) return null;
  const e = [];
  for (const p of ends) {
    if (e.length >= IN_FIRE_LIMITS.pellets) break;
    if (!Array.isArray(p) || !finite(p[0], p[1], p[2])) continue;
    // Shots that leave the room are cut to a short reach: only the direction matters.
    const dx = p[0] - o[0], dy = p[1] - o[1], dz = p[2] - o[2], len = Math.hypot(dx, dy, dz);
    const k = len > IN_FIRE_LIMITS.length - 1 ? (IN_FIRE_LIMITS.length - 1) / len : 1;
    e.push([cm(o[0] + dx * k), cm(Math.max(-IN_FIRE_LIMITS.height, Math.min(IN_FIRE_LIMITS.height, o[1] + dy * k))), cm(o[2] + dz * k)]);
  }
  if (!e.length) return null;
  const msg = { k: IN_FIRE, b, w: weapon, o: o.map(cm), e, h: packHits(hits, IN_FIRE_LIMITS.hits) };
  const v = packVictims(victims);
  if (v.length) msg.v = v;
  return withHeader(msg, { building, floor, at });
}

/**
 * A received indoor shot, checked field by field, or null.
 * @param {object} msg the live event
 * @param {Record<string, {melee?: boolean, pellets?: number}>} weapons the weapon table (combat.js WEAPONS)
 */
export function readIndoorShot(msg, weapons) {
  if (!msg || msg.k !== IN_FIRE) return null;
  const head = header(msg);
  const w = weaponEntry(msg.w, weapons);
  const origin = point(msg.o);
  if (!head || !w || w.melee || !origin) return null;
  if (!Array.isArray(msg.e) || !msg.e.length || msg.e.length > Math.min(IN_FIRE_LIMITS.pellets, Math.max(1, w.pellets ?? 1))) return null;
  const ends = [];
  for (const p of msg.e) {
    const q = point(p, origin);
    if (!q) return null;
    ends.push(q);
  }
  const hits = readHits(msg.h, IN_FIRE_LIMITS.hits);
  const victims = readVictims(msg.v);
  if (!hits || !victims) return null;
  return { building: head.building, floor: head.floor, at: head.at, weapon: msg.w, origin, ends, hits, victims };
}

/**
 * The live event for a punch or a swing thrown indoors, or null.
 * @param {{building: number|string, floor?: number, at: number[], weapon: string,
 *   hits?: {id: number|string, damage: number, kill?: boolean}[]}} blow
 */
export function packIndoorBlow({ building, floor = 0, at, weapon, hits = [], victims = [] } = {}) {
  if (typeof weapon !== 'string' || !Array.isArray(at) || !packPlace(at[0], at[1], at[2], at[3])) return null;
  const msg = { k: IN_BLOW, w: weapon, h: packHits(hits, IN_FIRE_LIMITS.blows) };
  const v = packVictims(victims);
  if (v.length) msg.v = v;
  return withHeader(msg, { building, floor, at });
}

/** A received blow, checked, or null. Damage is capped at three times the weapon's own. */
export function readIndoorBlow(msg, weapons) {
  if (!msg || msg.k !== IN_BLOW) return null;
  const head = header(msg);
  const w = weaponEntry(msg.w, weapons);
  if (!head || !head.at || !w || !w.melee) return null;
  const cap = Math.max(1, (w.damage ?? 10) * 3);
  const hits = readHits(msg.h, IN_FIRE_LIMITS.blows, cap);
  const victims = readVictims(msg.v, cap, 1);
  if (!hits || !victims) return null;
  return { building: head.building, floor: head.floor, at: head.at, weapon: msg.w, hits, victims };
}

/**
 * Where a player inside stands and what they hold: the live event, or null.
 * @param {{building: number|string, floor?: number, at: number[], anim?: string, weapon?: string|null,
 *   aiming?: boolean, reloading?: boolean, guard?: boolean}} s
 */
export function packIndoorPresence({ building, floor = 0, at, anim = 'idle', weapon = null, aiming = false, reloading = false, guard = false } = {}) {
  if (!Array.isArray(at) || !packPlace(at[0], at[1], at[2], at[3])) return null;
  const msg = withHeader({ k: IN_POS }, { building, floor, at });
  if (!msg) return null;
  msg.a = IN_ANIMS.includes(anim) ? anim : 'idle';
  const armed = typeof weapon === 'string' && weapon !== 'fist';
  if (armed) msg.w = weapon;
  msg.m = (armed ? IN_POSE.armed : 0) | (armed && aiming ? IN_POSE.aiming : 0) | (armed && reloading ? IN_POSE.reloading : 0)
    | (!armed && guard ? IN_POSE.guard : 0);
  return msg;
}

/** A received presence, checked, or null. An unknown weapon is drawn as bare hands. */
export function readIndoorPresence(msg, weapons) {
  if (!msg || msg.k !== IN_POS) return null;
  const head = header(msg);
  if (!head || !head.at || !IN_ANIMS.includes(msg.a) || !Number.isInteger(msg.m) || msg.m < 0 || msg.m > 15) return null;
  if (msg.w != null && typeof msg.w !== 'string') return null;
  const w = msg.w != null && msg.w !== 'fist' && weaponEntry(msg.w, weapons) ? msg.w : null;
  const armed = !!w && (msg.m & IN_POSE.armed) !== 0;
  return { building: head.building, floor: head.floor, at: head.at, anim: msg.a, weapon: armed ? w : null,
    aiming: armed && (msg.m & IN_POSE.aiming) !== 0, reloading: armed && (msg.m & IN_POSE.reloading) !== 0,
    guard: !armed && (msg.m & IN_POSE.guard) !== 0 };
}

/**
 * How loud indoor shots are for someone outside: 0 beyond earshot, else a gain for a muffled report.
 * @param {number} distance metres from the building's door
 * @param {boolean} listenerInside whether the listener is inside another building
 */
export function muffledGain(distance, listenerInside = false) {
  if (!Number.isFinite(distance) || distance < 0) return 0;
  const reach = listenerInside ? 35 : 160;
  if (distance >= reach) return 0;
  const g = (listenerInside ? 0.25 : 0.6) / (1 + distance / 14);
  return g * (1 - distance / reach);
}
