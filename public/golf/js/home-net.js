// Homes and owned cars in a shared room. Each player tells the room which homes they own (front-door
// colour) and where their cars stand (which home and bay, kind, paint and condition) with one small
// 'home' event. Old clients ignore the unknown event kind. Owned cars travel under a relay-legal
// 'park:<9 digits>' alias while online, so the relay accepts their position updates.
// Bikes have numbers and a list (`b`) of their own: a client from before them reads the rest and skips those.
// Pure: no DOM, no three.js, no clock.
import { isBike } from './bike-designs.js';
import { bikeNumber, modelOf, ownedBike } from './bike-places.js';

export const HOME_EV = 'home';
export const HOME_NET_VERSION = 1;
export const MAX_NET_HOMES = 8;
export const MAX_NET_CARS = 16;
export const MAX_NET_BIKES = 6;
export const MAX_NET_BYTES = 900; // the relay drops 'ev' messages over 1 KB including framing
/** Kinds that may be sent (vehicle kinds that are owned cars; never police, cart or helicopter). */
export const NET_KINDS = Object.freeze(['car', 'suv', 'pickup', 'truck', 'coupe', 'rally', 'roadster']);
/** Trim families: 0 plain, 1 the Vesper roadster, 2 the Pioneer crawler. */
export const NET_TRIMS = Object.freeze(['', 'vesper', 'crawler']);
const ALIAS_BASE = 400_000_000;
const ALIAS_SPAN = 10_000_000;

const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

/** FNV-1a of a string, unsigned 32 bit. */
export function hashId(s) {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

/** Player slot number from a room id ('p7' -> 7), else 1. */
export function playerNumber(me) {
  const m = /^p([1-9]\d?)$/.exec(String(me ?? ''));
  return m ? Number(m[1]) : 1;
}

/**
 * A stable alias number for an owned car while online: 400,000,000 + 10,000,000 x (player slot mod
 * 50) + hash. `taken(n)` rejects numbers already in use (another vehicle, a driveway id); the next is tried.
 * A bike's number (`kind`) also says which bike it is (bike-places.js).
 */
export function aliasNumber(licence, me, taken = () => false, kind = '') {
  if (isBike(kind)) return bikeNumber(kind, hashId(licence), playerNumber(me), taken);
  const lane = ALIAS_BASE + (playerNumber(me) % 50) * ALIAS_SPAN;
  let n = hashId(licence) % ALIAS_SPAN;
  for (let k = 0; k < 64; k++, n = (n + 7919) % ALIAS_SPAN) if (!taken(lane + n)) return lane + n;
  return -1;
}

export function isAlias(id) {
  if (typeof id !== 'string' || !/^park:\d{9}$/.test(id)) return false;
  const n = Number(id.slice(5));
  return (n >= ALIAS_BASE && n < ALIAS_BASE + 50 * ALIAS_SPAN) || ownedBike(n);
}

/**
 * Build the event. `homes` [{buildingId, door}] and `cars` [{alias, home (building id or null), bay,
 * kind, colour, trim, condition}], most important first. Rows past the caps or the byte budget are dropped.
 */
export function encodeHome(homes, cars) {
  const h = [];
  for (const home of homes ?? []) {
    if (h.length >= MAX_NET_HOMES) break;
    if (!int(home?.buildingId, 1, 2 ** 32 - 1)) continue;
    h.push([home.buildingId, int(home.door, 0, 0xffffff) ? home.door : 0]);
  }
  const c = [], b = [];
  for (const car of cars ?? []) {
    if (ownedBike(car?.alias)) {
      const at = car.home == null ? -1 : h.findIndex((row) => row[0] === car.home);
      if (b.length < MAX_NET_BIKES) b.push([car.alias, at, at >= 0 && int(car.bay, 0, 9) ? car.bay : 0, int(car.colour, 0, 0xffffff) ? car.colour : 0, int(car.condition, 0, 100) ? car.condition : 100]);
      continue;
    }
    if (c.length >= MAX_NET_CARS) continue;
    const kind = NET_KINDS.indexOf(car?.kind);
    if (!isAlias('park:' + car?.alias) || kind < 0) continue;
    const at = car.home == null ? -1 : h.findIndex((row) => row[0] === car.home);
    c.push([car.alias, at, at >= 0 && int(car.bay, 0, 9) ? car.bay : 0, kind, int(car.colour, 0, 0xffffff) ? car.colour : 0,
      Math.max(0, NET_TRIMS.indexOf(car.trim ?? '')), int(car.condition, 0, 100) ? car.condition : 100]);
  }
  const msg = { k: HOME_EV, v: HOME_NET_VERSION, h, c, ...(b.length ? { b } : {}) };
  while ((b.length || c.length) && JSON.stringify(msg).length > MAX_NET_BYTES) (b.length ? b : c).pop();
  return msg;
}

/**
 * Read another player's event; null when malformed. Returns {homes: [{buildingId, door}],
 * cars: [{id, alias, home, bay, kind, colour, trim, condition}]}.
 */
export function decodeHome(msg) {
  if (!msg || typeof msg !== 'object' || msg.k !== HOME_EV || !int(msg.v, 1, 99)) return null;
  const { h, c } = msg;
  if (!Array.isArray(h) || !Array.isArray(c) || h.length > MAX_NET_HOMES || c.length > MAX_NET_CARS) return null;
  const homes = [];
  for (const row of h) {
    if (!Array.isArray(row) || row.length < 2 || !int(row[0], 1, 2 ** 32 - 1) || !int(row[1], 0, 0xffffff)) return null;
    homes.push({ buildingId: row[0], door: row[1] });
  }
  const cars = [];
  const seen = new Set();
  for (const row of c) {
    if (!Array.isArray(row) || row.length < 7) return null;
    const [alias, at, bay, kind, colour, trim, condition] = row;
    if (!isAlias('park:' + alias) || ownedBike(alias) || seen.has(alias) || !int(at, -1, homes.length - 1) || !int(bay, 0, 9)
      || !int(kind, 0, NET_KINDS.length - 1) || !int(colour, 0, 0xffffff) || !int(trim, 0, NET_TRIMS.length - 1) || !int(condition, 0, 100)) return null;
    seen.add(alias);
    cars.push({ id: 'park:' + alias, alias, home: at >= 0 ? homes[at].buildingId : null, bay, kind: NET_KINDS[kind], colour, trim: NET_TRIMS[trim], condition });
  }
  const bikes = msg.b ?? [];
  if (!Array.isArray(bikes) || bikes.length > MAX_NET_BIKES) return null;
  for (const row of bikes) {
    if (!Array.isArray(row) || row.length < 5) return null;
    const [alias, at, bay, colour, condition] = row, id = 'park:' + alias, kind = ownedBike(alias) ? modelOf(id, 'roadster') : '';
    if (!kind || seen.has(alias) || !int(at, -1, homes.length - 1) || !int(bay, 0, 9) || !int(colour, 0, 0xffffff) || !int(condition, 0, 100)) return null;
    seen.add(alias);
    cars.push({ id, alias, home: at >= 0 ? homes[at].buildingId : null, bay, kind, colour, trim: '', condition });
  }
  return { homes, cars };
}

/** A trim id that makes vehicleTrim() pick the same family on every client. */
export function trimIdFor(trim, id) {
  return trim === 'vesper' ? 'dealer:vesper-net' : trim === 'crawler' ? 'dealer:crawler-net' : id;
}
