// Rolling stock dimensions and the make-up of each train. Pure: no DOM, no three.js; a seed fixes every choice.
// Lengths are over the couplers (local/gameplay-dec12/train/NOTES.md section 6); heights are above the rail top.

/** Car types. length over couplers, truck centres, width, height, mass loaded (t), axles per truck, wheel diameter. */
export const CAR = Object.freeze({
  loco:     { length: 22.30, trucks: 15.24, width: 3.13, height: 4.72, mass: 195, axles: 3, wheel: 1.067, axleSpacing: 2.03 },
  hopper:   { length: 18.90, trucks: 13.60, width: 3.20, height: 4.66, mass: 129, axles: 2, wheel: 0.914, axleSpacing: 1.78 },
  boxcar:   { length: 17.73, trucks: 12.30, width: 3.20, height: 4.75, mass: 70, axles: 2, wheel: 0.914, axleSpacing: 1.78 },
  tank:     { length: 18.20, trucks: 12.90, width: 3.25, height: 4.60, mass: 129, axles: 2, wheel: 0.914, axleSpacing: 1.78 },
  well:     { length: 23.39, trucks: 19.10, width: 3.20, height: 6.10, mass: 85, axles: 2, wheel: 0.914, axleSpacing: 1.78 },
  autorack: { length: 28.90, trucks: 19.80, width: 3.20, height: 5.70, mass: 58, axles: 2, wheel: 0.914, axleSpacing: 1.78 },
  gondola:  { length: 17.70, trucks: 12.30, width: 3.20, height: 2.60, mass: 110, axles: 2, wheel: 0.914, axleSpacing: 1.78 },
});

/** Coupler slack per coupling, metres either way of the nominal length (about 6 in in all). */
export const SLACK = 0.075;

// Liveries: generic, no railroad names or marks. Body colour per car; locomotives share one orange-and-black scheme.
const HOPPER = [0xa7a59e, 0xbab7ae, 0x8f8b84, 0x6f4a38, 0x9c9a93, 0x5e5b57, 0xc2bba8];
const BOXCAR = [0x7b3424, 0x6a2e22, 0x5c3a2c, 0x2f5847, 0x34507a, 0xa88a2c, 0x8a3b26];
const TANK = [0x1d1d1f, 0x1d1d1f, 0x262628, 0xd5d4cf, 0xb9b9b5];
const GONDOLA = [0x2a2725, 0x4b3428, 0x3a2d26, 0x5a4636];
const AUTORACK = [0xc4c7c9, 0xb5b8bb, 0x8c3324, 0xa9adb0];
const CONTAINER = [0xe3e3de, 0xd9d7cf, 0x9b2b24, 0x1f4c88, 0x2c6a43, 0xc65f26, 0x7f8486, 0xc9a12c, 0x6b3d2a, 0x236c74, 0x4a4f57];

/** Deterministic 32-bit generator (mulberry32). */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable hash of short strings and numbers to a 32-bit seed. */
export function hashSeed(...parts) {
  let h = 2166136261 >>> 0;
  for (const part of parts) {
    const text = String(part);
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
    h = Math.imul(h ^ 0x9e3779b9, 16777619) >>> 0;
  }
  return h;
}

const pick = (rng, list) => list[Math.floor(rng() * list.length) % list.length];
const between = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

function car(type, rng, extra = {}) {
  const spec = CAR[type];
  const colour = type === 'hopper' ? pick(rng, HOPPER) : type === 'boxcar' ? pick(rng, BOXCAR)
    : type === 'tank' ? pick(rng, TANK) : type === 'gondola' ? pick(rng, GONDOLA)
      : type === 'autorack' ? pick(rng, AUTORACK) : type === 'loco' ? 0xd8611e : 0x55585c;
  const out = { type, length: spec.length, colour, grime: rng(), loaded: true, ...extra };
  if (type === 'well') out.boxes = [pick(rng, CONTAINER), rng() < .9 ? pick(rng, CONTAINER) : null];
  if (type === 'gondola') out.load = rng() < .55 ? 'scrap' : rng() < .5 ? 'coil' : null;
  return out;
}

function locos(rng, count, number, reverse = false) {
  return Array.from({ length: count }, (_, i) => ({ ...car('loco', rng), number: number + i * 7, reverse: reverse !== (i % 2 === 1 && rng() < .25) }));
}

/**
 * The cars of one train, front (direction of travel) first.
 * @param {'intermodal'|'manifest'|'grain'|'ethanol'|'local'} kind
 * @param {number} seed
 * @returns {{kind:string, cars:object[], length:number, mass:number, power:number}}
 */
export function makeConsist(kind, seed, { maxLength = Infinity } = {}) {
  const rng = seeded(seed);
  const number = 4500 + Math.floor(rng() * 4400);
  const cars = [];
  const lead = kind === 'local' ? 1 : rng() < .45 ? 3 : 2;
  cars.push(...locos(rng, lead, number));
  if (kind === 'ethanol') cars.push(car('hopper', rng)); // a buffer car between the engines and the tank cars
  const add = (type, n, extra) => { for (let i = 0; i < n; i++) cars.push(car(type, rng, extra)); };
  if (kind === 'intermodal') add('well', between(rng, 26, 40));
  else if (kind === 'grain') add('hopper', between(rng, 84, 110), { grain: true });
  else if (kind === 'ethanol') add('tank', between(rng, 60, 86));
  else if (kind === 'local') {
    const n = between(rng, 5, 11);
    for (let i = 0; i < n; i++) cars.push(car(rng() < .62 ? 'hopper' : rng() < .6 ? 'boxcar' : 'tank', rng));
  } else {
    // Mixed freight comes in blocks of like cars for the yards they are bound for.
    let n = between(rng, 55, 95);
    while (n > 0) {
      const r = rng();
      const type = r < .26 ? 'hopper' : r < .48 ? 'boxcar' : r < .68 ? 'tank' : r < .84 ? 'gondola' : 'autorack';
      const block = Math.min(n, type === 'autorack' ? between(rng, 4, 10) : between(rng, 2, 9));
      add(type, block, { loaded: rng() < .8 });
      n -= block;
    }
  }
  // Long unit trains carry a remote engine on the rear, facing back.
  if ((kind === 'grain' || kind === 'ethanol') && rng() < .6) cars.push(...locos(rng, 1, number + 3, true));
  if (kind === 'local') cars.push(...locos(rng, 1, number + 1, true)); // engines at both ends for the run back
  let total = cars.reduce((sum, c) => sum + c.length, 0);
  while (total > maxLength && cars.length > 3) {
    const at = cars.findLastIndex((c, i) => c.type !== 'loco' && i > 0);
    if (at < 0) break;
    total -= cars[at].length;
    cars.splice(at, 1);
  }
  const mass = cars.reduce((sum, c) => sum + (c.loaded === false ? CAR[c.type].mass * .3 : CAR[c.type].mass), 0) * 1000;
  const power = cars.filter(c => c.type === 'loco').length * 3.1e6;
  return { kind, cars, length: total, mass, power };
}

/** A consist turned round: the rear car leads (engines facing the other way). */
export function reversedConsist(consist) {
  return { ...consist, cars: consist.cars.map(c => c.type === 'loco' ? { ...c, reverse: !c.reverse } : c).reverse() };
}
