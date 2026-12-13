// How an owned home looks inside: furniture style, wall paint, flooring and garage floor. Each home type
// starts with a fitting style; the player can repaint, refloor and refurnish at home or on the phone.
// Pure data and helpers (no DOM, no three.js).

/** Furniture sets. Colours are sRGB hex; `wood` is the case-goods tone, `accent` cushions and art. */
export const STYLES = Object.freeze({
  budget: { name: 'Thrift and hand-me-down', price: 60, wood: 0xb08d62, dark: 0x6b5a48, fabric: 0x8a8273, accent: [0x6f8fa6, 0xc98d4f, 0x9aa57c],
    cabinet: 0xd8cdb4, worktop: 0x8c8271, rug: 0x8a7d6c, metal: 0x9aa0a4, art: 'photos' },
  rustic: { name: 'Farmhouse rustic', price: 110, wood: 0x8a5d38, dark: 0x4e3424, fabric: 0x9b8f78, accent: [0x7d2f2b, 0x3f5d4a, 0xd7c49a],
    cabinet: 0xe6e1d3, worktop: 0x6d5137, rug: 0x7d2f2b, metal: 0x3b3a38, art: 'landscape' },
  craftsman: { name: 'Craftsman oak', price: 120, wood: 0x8c5f33, dark: 0x51361f, fabric: 0x6d7a55, accent: [0xb4793a, 0x55704f, 0x8e3b2e],
    cabinet: 0xa77b4c, worktop: 0x615b4e, rug: 0x7b5a3a, metal: 0x6e5a3c, art: 'landscape' },
  midcentury: { name: 'Mid-century', price: 130, wood: 0xa86a3c, dark: 0x5b3a22, fabric: 0x3f7f86, accent: [0xd9822b, 0xe0b143, 0x2f5f6b],
    cabinet: 0xe9e3d1, worktop: 0x4f5658, rug: 0xc7a05b, metal: 0xb8a36a, art: 'abstract' },
  traditional: { name: 'Traditional cherry', price: 120, wood: 0x7a3e2a, dark: 0x4a2418, fabric: 0x2f3f5c, accent: [0xd8c8a2, 0x8a2f35, 0x5f7f6a],
    cabinet: 0xe4e2d9, worktop: 0x535758, rug: 0x6b3434, metal: 0xb59a5b, art: 'portrait' },
  modern: { name: 'Modern minimal', price: 160, wood: 0xcfc6b8, dark: 0x2b2c2e, fabric: 0x7b7f84, accent: [0x1f2124, 0xd9d6cf, 0xb86b45],
    cabinet: 0xf1f0ec, worktop: 0x2e3133, rug: 0xbdb7ad, metal: 0x1d1e20, art: 'abstract' },
  industrial: { name: 'Loft industrial', price: 140, wood: 0x6d4b33, dark: 0x262728, fabric: 0x5c4b3c, accent: [0xa64b2a, 0x4f6d7a, 0xe0d5bf],
    cabinet: 0x3b3f42, worktop: 0x9c9a94, rug: 0x7d6d5c, metal: 0x1f2022, art: 'abstract' },
});

export const DEFAULT_STYLE = Object.freeze({
  trailer: 'budget', ranch: 'midcentury', bungalow: 'craftsman', victorian: 'traditional', farmhouse: 'rustic',
  loft: 'industrial', upscale: 'modern', family: 'traditional', custom: 'modern', house: 'midcentury',
});

export const WALL_PAINTS = Object.freeze([
  ['Cream', 0xece3cf], ['Warm white', 0xf0ece2], ['Greige', 0xd6cfc2], ['Sage', 0xc9d3bf], ['Duck egg', 0xc8d9d6],
  ['Butter', 0xeedfae], ['Dusty rose', 0xe2c8c0], ['Terracotta', 0xc98f6f], ['Slate blue', 0x9fb0c2], ['Charcoal', 0x5b5f63],
].map(([name, value]) => Object.freeze({ name, value })));

/** Living areas and bedrooms; kitchens and baths keep tile in a matching tone. */
export const FLOORINGS = Object.freeze([
  { name: 'Oak boards', living: [0xa9784d, 'board'], bed: [0xa9784d, 'board'], tile: 0xd8cbb5 },
  { name: 'Walnut boards', living: [0x6e4b33, 'board'], bed: [0x6e4b33, 'board'], tile: 0xcfc6b5 },
  { name: 'Maple boards', living: [0xc9a77c, 'board'], bed: [0xc9a77c, 'board'], tile: 0xe1dccf },
  { name: 'Grey plank', living: [0x8f8c86, 'board'], bed: [0x8f8c86, 'board'], tile: 0xc9cbc8 },
  { name: 'Wall-to-wall carpet', living: [0xb8ab95, 'carpet'], bed: [0xb8ab95, 'carpet'], tile: 0xd6cdba },
  { name: 'Polished concrete', living: [0x9d9c97, 'plain'], bed: [0xa29f99, 'plain'], tile: 0xb9b8b2 },
].map((f) => Object.freeze(f)));

export const GARAGE_FLOORS = Object.freeze([
  ['Bare concrete', 0x8f8d88, 0], ['Grey epoxy', 0x7e8486, 1], ['Blue-grey epoxy', 0x5f6f7c, 1],
  ['Red flake epoxy', 0x8a2f2b, 1], ['Black and white checker', 0x2a2b2d, 2],
].map(([name, value, finish]) => Object.freeze({ name, value, finish })));

export const DECOR_PRICES = Object.freeze({ wall: 15, floor: 45, garageFloor: 30 });

const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

/** A home's saved decor, validated: {style, wall, floor, garageFloor} (null = the home's own default). */
export function readDecor(raw) {
  const out = { style: null, wall: null, floor: null, garageFloor: null };
  if (!raw || typeof raw !== 'object') return out;
  if (typeof raw.style === 'string' && Object.hasOwn(STYLES, raw.style)) out.style = raw.style;
  if (int(raw.wall, 0, WALL_PAINTS.length - 1)) out.wall = raw.wall;
  if (int(raw.floor, 0, FLOORINGS.length - 1)) out.floor = raw.floor;
  if (int(raw.garageFloor, 0, GARAGE_FLOORS.length - 1)) out.garageFloor = raw.garageFloor;
  return out;
}

/** The style id a home uses: its saved choice, else its type's default. */
export function styleOf(type, decor) {
  return decor?.style ?? DEFAULT_STYLE[type] ?? 'midcentury';
}

/** What a decor change costs: only the parts that differ from the current decor. */
export function decorCost(current, next) {
  const now = readDecor(current), want = readDecor({ ...now, ...next });
  let total = 0;
  if (want.style !== now.style && want.style) total += STYLES[want.style].price;
  if (want.wall !== now.wall && want.wall != null) total += DECOR_PRICES.wall;
  if (want.floor !== now.floor && want.floor != null) total += DECOR_PRICES.floor;
  if (want.garageFloor !== now.garageFloor && want.garageFloor != null) total += DECOR_PRICES.garageFloor;
  return { total, decor: want };
}

/**
 * The finish interior-view.js applies to an owned home (`layout.homeFinish`): walls, floors by room
 * type, kitchen cabinets and worktop, sofa fabric and living-room rug.
 */
export function finishFor(type, decor) {
  const d = readDecor(decor);
  const style = STYLES[styleOf(type, d)];
  const floor = d.floor != null ? FLOORINGS[d.floor] : null;
  const living = floor?.living ?? (type === 'trailer' ? [0xb7a17f, 'board'] : [0xa9784d, 'board']);
  const bed = floor?.bed ?? (type === 'trailer' || type === 'ranch' ? [0xb8ab95, 'carpet'] : living);
  const tile = floor?.tile ?? 0xd6cdba;
  const wall = d.wall != null ? WALL_PAINTS[d.wall].value : null;
  return {
    walls: wall != null ? [wall] : null,
    floors: { living, hall: living, dining: living, flat: living, office: living, bed, kitchen: [tile, 'tile'], bath: [tile, 'tile'] },
    kitchen: [style.cabinet, style.worktop],
    seating: style.fabric,
    rug: style.rug,
  };
}
