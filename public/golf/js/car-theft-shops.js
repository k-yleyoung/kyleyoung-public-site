// Where stolen cars go, as rules. Pure: no DOM, no three.js, no clock (the day and the time are passed in).
//
// Two real Chillicothe garages under generic names (OpenStreetMap shop=car_repair and the Street View photos):
// - The chop shop works out of the open service bay of the tire and muffler shop on Green Street (OSM way
//   1465180730; Street View 1762 and 1763; the bay is landmark-photo-fronts.js's garage door at 232.95, 3356.55,
//   facing west across the grass to the street). It buys any car that is not a police car or the player's own,
//   at a price by model and condition, with a premium for the three models on today's list.
// - The respray and plate swap is the auto body shop at the south end of the rental centre on Waples Street
//   (building 563552874; Street View 2082; corridor-photo-fronts.js johnstonRental's open overhead door on the east
//   face). New paint, new plates and the car put right; it clears the heat if no officer sees you pull in.
import { VEHICLES, vehicleTrim } from './vehicle.js';
import { vehicleCatalogue, plateFor, COLOURS } from './owned-vehicles.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const round5 = (v) => Math.round(v / 5) * 5;

export const SHOPS = Object.freeze({
  chop: Object.freeze({
    id: 'chop', name: 'Green Street Auto', what: 'the open bay at the tire shop on Green Street',
    // The bay mouth, the way out of it (west) and the apron where a car is left: the bay is 3.4 m wide.
    door: Object.freeze([232.95, 3356.55]), out: Object.freeze([-1, 0]), at: Object.freeze([228.6, 3356.55]), radius: 3.6,
  }),
  spray: Object.freeze({
    id: 'spray', name: 'Waples Street Body & Paint', what: 'the open overhead door at the body shop on Waples Street',
    door: Object.freeze([162.7, 2703.7]), out: Object.freeze([1, 0]), at: Object.freeze([167.2, 2703.7]), radius: 3.6,
  }),
});

export const TRADE = Object.freeze({
  share: 0.3, // of the showroom price, for a clean car off the street
  wanted: 1.6, // today's list
  hot: 0.85, // on a police lookout: harder to move
  minimum: 10,
  resprayCost: 40,
  stopSpeed: 0.7, // m/s: the car has stopped on the apron
  settle: 0.8, // s stopped before the shop takes it
  spraySeconds: 3.2,
  sightRange: 60, // an officer this close with a clear line sees you pull in
});

const LIST_KINDS = Object.freeze([['car', 3], ['suv', 3], ['pickup', 3], ['coupe', 1], ['rally', 1], ['roadster', 1], ['truck', 1], ['cruiser', 1], ['sportbike', 1]]);

function hash32(s) {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

/** 'YYYY-MM-DD' of a Date (local), the key for today's list. */
export function dayKey(date) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** Showroom class names ("SUV", "Sports coupe") by kind, from the dealer catalogue. */
let classes = null;
function catalogue() {
  if (classes) return classes;
  classes = new Map();
  for (const m of vehicleCatalogue()) if (m.model === m.kind) classes.set(m.kind, { name: m.class, price: m.price });
  return classes;
}

/** The model a car is sold as: its trim's catalogue entry, else its kind's. */
export function showroom(kind, id) {
  const trim = vehicleTrim(kind, id);
  if (trim) {
    const m = vehicleCatalogue().find((e) => e.name === trim.name);
    if (m) return { name: m.class, price: m.price };
  }
  return catalogue().get(kind) ?? null;
}

/** Today's three wanted kinds, the same for everyone on that day. */
export function dailyList(day) {
  const pool = LIST_KINDS.flatMap(([k, w]) => Array(w).fill(k));
  const out = [];
  let h = hash32('chop:' + day);
  while (out.length < 3) {
    const k = pool[h % pool.length];
    if (!out.includes(k) && VEHICLES[k]) out.push(k);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
    h = (h + 0x6d2b79f5) >>> 0;
  }
  return out;
}

/** Plain words for a list: "an SUV, a pickup and a sports coupe". */
export function listWords(kinds) {
  const words = kinds.map((k) => {
    const n = (catalogue().get(k)?.name ?? k).toLowerCase().replace(/^suv$/, 'SUV');
    return (/^[aeiou]|^SUV/.test(n) ? 'an ' : 'a ') + n;
  });
  return words.length > 1 ? words.slice(0, -1).join(', ') + ' and ' + words.at(-1) : words[0] ?? '';
}

/**
 * Condition 0..1 of a car: health, the dents' worst side, flat tyres, a smashed window.
 * @param {{kind: string, health?: number, damageZone?: object, punctured?: boolean[]}} v
 * @param {{glassBroken?: boolean}} [extra]
 */
export function condition(v, { glassBroken = false } = {}) {
  const max = VEHICLES[v.kind]?.health ?? 100;
  let c = clamp((Number.isFinite(v.health) ? v.health : max) / max, 0, 1);
  const zones = v.damageZone && typeof v.damageZone === 'object' ? Object.values(v.damageZone).filter(Number.isFinite) : [];
  if (zones.length) c *= 1 - 0.25 * clamp(Math.max(...zones), 0, 1);
  const flats = Array.isArray(v.punctured) ? v.punctured.filter(Boolean).length : 0;
  c *= 1 - 0.06 * flats;
  if (glassBroken) c *= 0.93;
  return clamp(c, 0, 1);
}

/**
 * What the chop shop says to a car: {ok, price, reason, wanted, name}.
 * @param {{id: string, kind: string, wrecked?: boolean, health?: number}} v
 * @param {{day: string, sold?: string[], hot?: boolean, glassBroken?: boolean, own?: boolean}} ctx
 *   sold: kinds already brought in from today's list
 */
export function chopOffer(v, { day, sold = [], hot = false, glassBroken = false, own = false } = {}) {
  const model = showroom(v.kind, v.id);
  if (!model || VEHICLES[v.kind]?.cart || v.kind === 'heli') return { ok: false, reason: 'notCar' };
  if (v.kind === 'police') return { ok: false, reason: 'police' };
  if (own) return { ok: false, reason: 'own' };
  if (v.wrecked) return { ok: false, reason: 'wrecked' };
  const c = condition(v, { glassBroken });
  const wanted = dailyList(day).includes(v.kind) && !sold.includes(v.kind);
  const price = Math.max(Math.min(TRADE.minimum, model.price), round5(model.price * TRADE.share * (0.25 + 0.75 * c) * (wanted ? TRADE.wanted : 1) * (hot ? TRADE.hot : 1)));
  return { ok: true, price, wanted, condition: c, name: model.name };
}

/** A new plate for a car after its `n`th swap (owned-vehicles.js plate style). */
export function swapPlate(id, n) {
  return plateFor(`${id}#swap${n}`);
}

/** A new colour, never the one it came in with. */
export function respray(colour, id, n) {
  const list = COLOURS.filter((c) => c.value !== (colour >>> 0 & 0xffffff));
  return list[hash32(`${id}#paint${n}`) % list.length];
}

/**
 * Is a car stopped on a shop's apron, pointing at the bay or not? Point-in-circle with a speed check.
 * @param {{x: number, z: number, speed?: number}} v
 */
export function onApron(shop, v) {
  return Math.hypot(v.x - shop.at[0], v.z - shop.at[1]) <= shop.radius && Math.abs(v.speed ?? 0) < TRADE.stopSpeed;
}
