import { nightLayout } from './nightlife.js';
import { seasonsLayout } from './seasons-interior.js';
import { rollerLayout } from './roller-interior.js';
import { bojiLayout } from './boji-interior.js';
import { kingdomLayout } from './kingdom-interior.js';
// Building interiors. Default layouts are generated from building size and kind.
// Pure module: no DOM, no three.js, no clock; generated layouts are deterministic per seed.
//
// Local frame: origin at the centre of the footprint's minimum-area oriented box, X along its
// long side, Z = X turned a quarter right (as world X to world Z), floor at height 0. Headings
// use the world convention, direction [sin h, 0, -cos h].
import { AVATAR } from './avatar.js';
import { armoryFixtures, RIDGE_RAIL_ARMORY } from './armory-layout.js';
import { GRAND_RIVER_GALLERIES, isGrandRiverMuseum } from './museum-campus.js';
import { BOWLING_DECK_LENGTH, FAST_LANE, PARK_CENTER, YOUTH_LIBRARY, YOUTH_LIBRARY_ID, isFastLane, youthLibraryLayout } from './venue-interiors.js';
import { DALE_INTERIOR, daleLayout, stairFloor, stairRails } from './dale-interior.js';
import { isMainLibrary, mainLibraryLayout } from './main-library-interior.js';
import { isMurrays, murraysLayout } from './murrays-interior.js';
import { isSlicedBreadWelcomeCenter, slicedBreadLayout } from './sliced-bread-interior.js';
import { isCulturalCorner, culturalCornerLayout } from './cultural-corner-interior.js';
import { isBlackwater, blackwaterLayout } from './blackwater-interior.js';
import { SERVICE_VENUES, serviceVenue } from './service-venues.js';
import { serviceFurniture } from './service-venue-layout.js';
import { storefrontFor } from './storefronts.js';
import { arcadeTenant, retailFurniture } from './retail.js';
import { facingPair, homeExtras } from './dwelling-plan.js';
import { knownTrade, placeBands, placeFor, placeFurniture, typedFinish, typedFurniture } from './place-rooms.js';

/** Interior tuning (metres). */
export const INTERIOR = Object.freeze({
  inset: 0.3, // footprint box to interior box, per side
  wall: 0.15, // wall thickness
  wallHeight: 2.6,
  doorHeight: 2.1,
  door: 1.2, // door gap width
  minRoom: 2.4,
  maxSize: Object.freeze([30, 20]), // big buildings get a lobby-sized interior
  hall: 1.4, // corridor width
  minArea: 12, // smaller footprints cannot be entered
  avatarRadius: AVATAR.radius,
  entryInset: 0.8,
  entryWalk: 0.85,
  exitReach: 1.0, // atExit distance from the exit door
});

export const CHILLICOTHE_CLUBHOUSE = 'chillicothe-clubhouse';
export const GREEN_HILLS_CLUBHOUSE = 'green-hills-clubhouse';
export const MULLIGANS = 'Mulligan’s';
const CHILLICOTHE_CLUBHOUSE_ID = 382;
const PARK_CENTER_GYM = 'park center gym';

export const CABINET_GAMES = ['river', 'signal', 'hoops'];

/** Prop kinds; every prop is a low box. */
export const PROP_KINDS = Object.freeze([
  'sofa', 'table', 'bed', 'counter', 'shelf', 'chair', 'tv', 'fridge', 'rack', 'locker', 'bar',
  'kitchen-counter', 'vanity', 'toilet', 'tub', 'nightstand',
  'bowling-lane', 'screen', 'seat-row', 'display-case', 'washer', 'booth', 'tool-bench', 'sales-desk', 'arcade-cabinet',
  'pool-table', 'bakery-case', 'flower-stand', 'weight-rack', 'basketball-hoop', 'basketball-rack', 'shoe-wall', 'fireplace',
  'tire-display', 'parts-counter', 'search-terminal', 'listing-board', 'house-models',
  'lifting-platform', 'tabletop-receiver', 'record-crate', 'order-pass', 'shake-mixer', 'pizza-oven', 'pizza-pickup', 'pizza-warmer', 'coffee-island', 'field-deck',
  'bread-slicer-exhibit', 'soda-fountain', 'guide-rack', 'fabric-samples', 'gown-form', 'dress-rail', 'fitting-mirror', 'espresso-machine', 'stacked-dryer',
  'depot-counter', 'museum-storefront', 'parlor-organ', 'china-cabinet',
  'banquet-table', 'lounge-table', 'folding-screen',
  'bowling-return', 'bowling-concourse-seat', 'bowling-ball-rack', 'bar-stool',
  'library-desk', 'library-cabinets', 'library-stack', 'library-nook', 'library-tree',
  'library-computers', 'library-sofa', 'library-table', 'library-slat-screen', 'library-ottoman',
  'air-hockey-table', 'prize-claw', 'shoe-island', 'plate-loaded-press',
  'showroom-sofa', 'showroom-armchair', 'showroom-side-table', 'showroom-post', 'tuxedo-form', 'golf-merchandise-rack',
  'catalog cabinet',
  'library stacks',
  'microfilm reader',
  'gallery print wall',
  'art worktable',
  'museum storefront',
  'meeting table',
  'steam-table',
  'pie-counter',
  'dining-set',
  // Furniture of the plain public rooms (place-rooms.js); `look` on the prop says which piece it is.
  'back-bar', 'bench-press', 'car', 'case', 'flag', 'forklift', 'machine', 'plant', 'service counter', 'stair', 'treadmill',
  // What people have around the main pieces at home (dwelling-plan.js).
  'armchair', 'coffee-table', 'dining-chair', 'dresser', 'floor-lamp', 'hamper', 'hutch', 'lamp-table', 'trash',
  'pawn-guitars', 'pawn-records', 'armory-feature-wall', 'armory-wall-display', 'armory-showcase', 'armory-stock-shelf',
]);

/** Kinds that can never be entered. */
const CLOSED_KINDS = new Set(['school', 'hospital', 'church', 'playground', 'childcare']);
const RESIDENTIAL_KINDS = new Set(['house', 'apartments']);
const BIG_KINDS = new Set(['commercial', 'industrial', 'civic', 'clubhouse', 'apartments', 'school', 'hospital', 'church']);

// [kind, along-wall width, depth, height]
const P = {
  sofa: ['sofa', 2.0, 0.9, 0.8],
  tv: ['tv', 1.2, 0.4, 1.0],
  table: ['table', 1.2, 0.8, 0.75],
  desk: ['table', 1.4, 0.7, 0.75],
  chair: ['chair', 0.5, 0.5, 0.9],
  bench: ['chair', 1.6, 0.4, 0.45],
  bed: ['bed', 1.6, 2.0, 0.6],
  counter: ['counter', 2.4, 0.6, 0.9],
  kitchenCounter: ['kitchen-counter', 2.4, 0.6, 0.9],
  vanity: ['vanity', 0.85, 0.5, 0.85],
  toilet: ['toilet', 0.46, 0.7, 0.8],
  tub: ['tub', 1.55, 0.72, 0.58],
  nightstand: ['nightstand', 0.48, 0.42, 0.58],
  fridge: ['fridge', 0.8, 0.7, 1.8],
  shelf: ['shelf', 1.6, 0.45, 1.8],
  rack: ['rack', 1.8, 0.6, 1.5],
  locker: ['locker', 2.0, 0.5, 1.9],
  bar: ['bar', 3.0, 0.7, 1.1],
  case: ['display-case', 2.1, 0.8, 1.25],
  washer: ['washer', 2.4, 0.83, 1.12],
  booth: ['booth', 1.75, 1.55, 1.12],
  workbench: ['tool-bench', 2.55, 0.75, 1.52],
  salesDesk: ['sales-desk', 1.65, 0.8, 1.12],
  hearth: ['fireplace', 1.8, 0.52, 1.55],
  billiards: ['pool-table', 2.5, 1.35, 0.84],
  bakery: ['bakery-case', 2.4, 0.85, 1.3],
  flowers: ['flower-stand', 1.8, 0.75, 1.2],
  weights: ['weight-rack', 2.15, 0.82, 1.22],
  hoop: ['basketball-hoop', 1.55, 0.86, 3.6],
  balls: ['basketball-rack', 1.35, 0.58, 1.04],
  samples: ['fabric-samples', 1.5, 0.56, 1.56],
  gown: ['gown-form', 0.85, 0.85, 1.72],
  dresses: ['dress-rail', 2.0, 0.65, 1.56],
  mirror: ['fitting-mirror', 0.82, 0.37, 1.83],
  espresso: ['espresso-machine', 1.65, 0.78, 1.47],
  dryer: ['stacked-dryer', 1.65, 0.83, 1.95],
  shoes: ['shoe-wall', 2.25, 0.55, 1.9],
  arcade: ['arcade-cabinet', 0.83, 0.83, 1.82],
  slicer: ['bread-slicer-exhibit', 2.1, 0.92, 1.28],
  soda: ['soda-fountain', 2.7, 1.1, 1.6],
  tireDisplay: ['tire-display', 2.25, 0.84, 1.48],
  partsCounter: ['parts-counter', 2.64, 0.88, 1.48],
  terminal: ['search-terminal', 1.56, 0.82, 1.38],
  listings: ['listing-board', 2.18, 0.62, 1.82],
  models: ['house-models', 2.12, 0.90, 1.26],
  platform: ['lifting-platform', 2.65, 2.5, 2.24],
  receiver: ['tabletop-receiver', 1.65, 0.78, 1.31],
  records: ['record-crate', 1.45, 0.8, 0.98],
  pass: ['order-pass', 2.6, 0.78, 1.85],
  shakes: ['shake-mixer', 1.65, 0.72, 1.5],
  oven: ['pizza-oven', 2.15, 1.15, 1.73],
  pickupShelf: ['pizza-pickup', 2.08, 0.77, 1.68],
  pizzaWarmer: ['pizza-warmer', 1.88, 0.80, 1.55],
  coffeeIsland: ['coffee-island', 1.68, 0.80, 1.39],
  fieldDeck: ['field-deck', 1.4, 0.7, 1.10],
  guides: ['guide-rack', 0.95, 0.48, 1.3],
  archive: ['catalog cabinet', 1.62, 0.52, 1.35],
  stacks: ['library stacks', 2.4, 0.58, 2.08],
  microfilm: ['microfilm reader', 1.55, 0.75, 1.56],
  artPrints: ['gallery print wall', 2.65, 0.32, 2.36],
  artTable: ['art worktable', 1.85, 0.88, 1.2],
  mainStreet: ['museum storefront', 3.6, 0.44, 2.55],
  eventTable: ['meeting table', 2.4, 2.4, 0.98],
  steamTable: ['steam-table', 3.9, 1.05, 1.53],
  pies: ['pie-counter', 3.15, .92, 1.47],
  diningSet: ['dining-set', 2.02, 1.92, .99],
  depot: ['depot-counter', 3.3, 0.86, 2.1],
  fashion: ['museum-storefront', 5.25, 1.2, 2.54],
  organ: ['parlor-organ', 1.33, 0.67, 2.22],
  cabinet: ['china-cabinet', 1.31, 0.57, 2.08],
  airHockey: ['air-hockey-table', 2.21, 1.26, 1.75],
  claw: ['prize-claw', .94, .88, 2.02],
  shoeIsland: ['shoe-island', 2.3, .89, 1.16],
  legPress: ['plate-loaded-press', 1.34, 2.1, 1.43],
  snackCounter: ['bar', 4.75, 1.64, 1.35],
  displaySofa: ['showroom-sofa', 2.38, .96, .92],
  recliner: ['showroom-armchair', .89, .91, .96],
  lampTable: ['showroom-side-table', .68, .63, .97],
  post: ['showroom-post', .25, .25, INTERIOR.wallHeight],
  tux: ['tuxedo-form', .86, .81, 1.84],
  golfMerchandise: ['golf-merchandise-rack', 1.67, .74, 1.60],
};

const FURNITURE = {
  'living room': [P.sofa, P.tv, P.chair],
  kitchen: [P.kitchenCounter, P.fridge, P.table],
  bedroom: [P.bed, P.nightstand, P.shelf],
  bathroom: [P.vanity, P.toilet, P.tub],
  garage: [P.shelf, P.shelf, P.rack],
  shed: [P.shelf, P.shelf],
  flat: [P.sofa, P.bed, P.kitchenCounter, P.fridge, P.table],
  'shop floor': [P.counter, P.rack, P.rack, P.rack, P.shelf],
  'open floor': [P.counter, P.rack, P.rack, P.shelf, P.shelf],
  'back room': [P.shelf, P.shelf, P.table],
  lobby: [P.counter, P.chair, P.chair],
  office: [P.desk, P.chair, P.shelf],
  'pro shop': [P.counter, P.rack, P.rack, P.rack],
  'dining room': [P.counter],
  bar: [P.bar, P.chair, P.chair],
  'snack bar': [P.snackCounter, P.table, P.chair, P.chair, P.table],
  'club room': [P.table, P.chair, P.table, P.chair, P.chair],
  'locker room': [P.locker, P.locker, P.bench],
  gallery: [P.case, P.case, P.case, P.bench],
  'invention gallery': [P.slicer, P.case, P.bench],
  'Main Street exhibit': [P.soda, P.shelf, P.bench],
  'visitor exhibit': [P.artPrints, P.case, P.bench],
  'community hall': [P.guides],
  'buffet counters': [P.salesDesk],
  'buffet dining': [P.bench, P.hearth, P.guides],
  'reading room': [P.archive, P.stacks, P.stacks, P.stacks, P.salesDesk, P.desk, P.chair, P.bench],
  'local history room': [P.microfilm, P.stacks, P.case, P.desk, P.chair],
  'exhibition gallery': [P.artPrints, P.artPrints, P.artPrints, P.case, P.salesDesk, P.bench],
  'art workshop': [P.artTable, P.artTable, P.desk, P.chair, P.shelf],
  'railroad and local history': [P.depot, P.case, P.guides, P.case, P.bench],
  'Grandma’s House': [P.organ, P.cabinet, P.bed, P.chair, P.table],
  'drinks and snacks': [P.guides, P.fridge, P.fridge, P.rack],
  'sports grill': [P.booth, P.bar, P.tv, P.hearth, P.booth],
  'event hall': [P.table, P.chair, P.table, P.chair, P.bar, P.fieldDeck],
  'bakery and deli': [P.bakery, P.kitchenCounter, P.fridge, P.bakery],
  'floral department': [P.flowers, P.flowers, P.counter],
  'lap pool': [P.bench, P.locker],
  'fitness room': [P.weights, P.weights, P.bench, P.locker],
  gymnasium: [P.hoop, P.bench, P.bench, P.salesDesk, P.balls],
  'furniture showroom': [P.samples, P.bed, P.nightstand, P.sofa, P.chair, P.shelf],
  'formalwear boutique': [P.gown, P.dresses, P.dresses, P.mirror, P.salesDesk],
  'shoe shop': [P.shoes, P.shoes, P.shoes, P.bench, P.salesDesk],
  arcade: [P.arcade, P.arcade, P.arcade, P.billiards, P.bench],
  'cinema lobby': [P.bar, P.counter, P.sofa, P.chair, P.fieldDeck],
  'wash floor': [P.washer, P.dryer, P.washer, P.table, P.bench],
  'cafe seating': [P.bar, P.espresso, P.bakery, P.booth, P.table, P.chair],
  'truck showroom': [P.tireDisplay, P.salesDesk, P.sofa, P.chair],
  'parts department': [P.partsCounter, P.tireDisplay, P.workbench, P.rack],
  'listing gallery': [P.listings, P.models, P.sofa, P.salesDesk],
  'agent office': [P.salesDesk, P.shelf, P.chair, P.chair],
  'career resource room': [P.terminal, P.terminal, P.terminal, P.guides, P.bench],
  'workshop classroom': [P.desk, P.chair, P.terminal, P.chair, P.shelf],
  'strength gym': [P.platform, P.weights, P.weights, P.bench, P.locker, P.bench],
  'collectibles floor': [P.salesDesk, P.records, P.case, P.sofa, P.shelf, P.case, P.nightstand],
  'listening corner': [P.receiver, P.records, P.bench, P.shelf],
  'carhop counter': [P.pass, P.shakes, P.booth, P.bench, P.bench, P.fridge],
  'grill kitchen': [P.kitchenCounter, P.fridge, P.workbench, P.shelf],
  'carryout lobby': [P.pickupShelf, P.salesDesk, P.bench, P.bench],
  'pizza kitchen': [P.oven, P.kitchenCounter, P.fridge, P.shelf],
  'market kitchen': [P.coffeeIsland, P.pizzaWarmer, P.fridge, P.salesDesk, P.rack, P.rack],
  'prep room': [P.oven, P.kitchenCounter, P.fridge],
  'diner seating': [P.booth, P.booth, P.booth, P.bar],
  'market aisles': [P.rack, P.rack, P.rack, P.fridge, P.counter],
  'retail floor': [P.counter, P.rack, P.shelf, P.shelf],
  'resale floor': [P.sofa, P.case, P.rack, P.shelf, P.counter],
  'service bay': [P.workbench, P.workbench, P.rack],
  showroom: [P.salesDesk, P.chair, P.chair, P.sofa],
  'activity hall': [P.bench, P.bench, P.locker, P.rack],
  salon: [P.vanity, P.chair, P.vanity, P.chair, P.counter],
  reception: [P.salesDesk, P.chair, P.chair],
};

const VENUE_ROOMS = new Map([
  ...Object.values(SERVICE_VENUES).map(site => [site.type, [site.room]]),
  ['bowling alley', ['lanes']], ['cinema', ['auditorium']], ['museum', ['invention gallery', 'Main Street exhibit']],
  ['welcome center', ['visitor exhibit', 'community hall']],
  ['buffet restaurant', ['buffet counters', 'buffet dining']],
  ['library', ['reading room', 'local history room']], ['art gallery', ['exhibition gallery', 'art workshop']],
  ['convenience shop', ['shop floor', 'drinks and snacks']],
  ['laundromat', ['wash floor', 'back room']], ['coffeehouse', ['cafe seating', 'kitchen']],
  ['diner', ['diner seating', 'kitchen']], ['grocery', ['market aisles', 'back room']],
  ['supercenter', ['market aisles', 'back room']],
  ['general store', ['retail floor', 'back room']], ['resale shop', ['collectibles floor', 'listening corner']],
  ['drive-in', ['carhop counter', 'grill kitchen']], ['pizzeria', ['carryout lobby', 'pizza kitchen']],
  ['pizza market', ['market kitchen', 'prep room']],
  ['auto parts showroom', ['truck showroom', 'parts department']], ['real estate office', ['listing gallery', 'agent office']],
  ['employment center', ['career resource room', 'workshop classroom']],
  ['service garage', ['service bay', 'office']], ['showroom', ['showroom', 'office']],
  ['recreation hall', ['activity hall', 'locker room']], ['salon', ['salon', 'back room']],
  ['public office', ['reception', 'office']], ['shopping center', ['shoe shop', 'stockroom']],
]);

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const finite = (...v) => v.every(Number.isFinite);

function validPoly(poly) {
  return Array.isArray(poly) && poly.length >= 3 && poly.every((p) => Array.isArray(p) && finite(p[0], p[1]));
}

function polyArea(poly) {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  return Math.abs(a) / 2;
}

function centroid(poly) {
  let a = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const f = poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
    a += f;
    cx += (poly[j][0] + poly[i][0]) * f;
    cz += (poly[j][1] + poly[i][1]) * f;
  }
  if (Math.abs(a) < 1e-9) return [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length];
  return [cx / (3 * a), cz / (3 * a)];
}

/** Minimum-area oriented box: {cx, cz, angle, L (along X), D (along Z)} with L >= D. */
function orientedBox(poly) {
  const measure = (a) => {
    const ux = Math.cos(a);
    const uz = Math.sin(a);
    let u0 = Infinity; let u1 = -Infinity; let v0 = Infinity; let v1 = -Infinity;
    for (const [x, z] of poly) {
      const u = x * ux + z * uz;
      const v = -x * uz + z * ux;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    return { a, u0, u1, v0, v1, area: (u1 - u0) * (v1 - v0) };
  };
  let best = null;
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % poly.length];
    if (Math.hypot(bx - ax, bz - az) < 1e-6) continue;
    const m = measure(Math.atan2(bz - az, bx - ax));
    if (!best || m.area < best.area - 1e-9) best = m;
  }
  if (!best) best = measure(0);
  let a = best.a;
  if (best.v1 - best.v0 > best.u1 - best.u0 + 1e-9) a += Math.PI / 2;
  a = wrap(a);
  if (a > Math.PI / 2 + 1e-12) a -= Math.PI;
  if (a <= -Math.PI / 2 + 1e-12) a += Math.PI;
  const m = measure(a);
  const cu = (m.u0 + m.u1) / 2;
  const cv = (m.v0 + m.v1) / 2;
  const ux = Math.cos(a);
  const uz = Math.sin(a);
  return { cx: cu * ux - cv * uz, cz: cu * uz + cv * ux, angle: a, L: m.u1 - m.u0, D: m.v1 - m.v0 };
}

const toLocal = (f, x, z) => {
  const dx = x - f.cx;
  const dz = z - f.cz;
  const c = Math.cos(f.angle);
  const s = Math.sin(f.angle);
  return [dx * c + dz * s, -dx * s + dz * c];
};
const toWorld = (f, x, z) => {
  const c = Math.cos(f.angle);
  const s = Math.sin(f.angle);
  return [f.cx + x * c - z * s, f.cz + x * s + z * c];
};

const SIDES = { '-Z': 0, '+X': 1, '+Z': 2, '-X': 3 }; // quarter turns from the canonical front (-Z)
const OUTWARD = { '-Z': [0, -1], '+X': [1, 0], '+Z': [0, 1], '-X': [-1, 0] };

const DOOR_STEP = 0.8; // a public door's point is this far out from its wall (square-venues.js)

/** The way in: where the room is entered when that is not the drawn front's surveyed door. */
const doorOf = (building) => building.roomDoor ?? building.door;

function validDoor(door) {
  return Array.isArray(door) && door.length >= 3 && finite(door[0], door[1], door[2]);
}

/** Which side of the oriented box holds the door, and where along it (local coordinates). */
function doorSide(building, f) {
  if (validDoor(doorOf(building))) {
    const [x, z, h] = doorOf(building);
    const [lx, lz] = toLocal(f, x, z);
    const ox = -Math.sin(h - f.angle); // outward = opposite of the inward heading, in local axes
    const oz = Math.cos(h - f.angle);
    if (Math.abs(ox) > Math.abs(oz)) return { side: ox > 0 ? '+X' : '-X', along: lz };
    return { side: oz > 0 ? '+Z' : '-Z', along: lx };
  }
  // No door: the side nearest the midpoint of the longest wall.
  const poly = building.poly;
  let best = -1;
  let mid = [f.cx, f.cz];
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % poly.length];
    const l = Math.hypot(bx - ax, bz - az);
    if (l > best + 1e-9) { best = l; mid = [(ax + bx) / 2, (az + bz) / 2]; }
  }
  const [mx, mz] = toLocal(f, ...mid);
  const options = [
    ['-Z', Math.abs(mz + f.D / 2), mx], ['+Z', Math.abs(mz - f.D / 2), mx],
    ['-X', Math.abs(mx + f.L / 2), mz], ['+X', Math.abs(mx - f.L / 2), mz],
  ];
  options.sort((a, b) => a[1] - b[1]);
  return { side: options[0][0], along: options[0][2] };
}

/** Deterministic rng from a seed and a building id (mulberry32 over an FNV-1a hash). */
function rngFor(seed, id) {
  let h = 0x811c9dc5;
  for (const ch of `${seed}|${id ?? ''}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Split `total` among rooms (weights jittered), each at least minRoom; drops rooms that do not fit. */
function widths(names, total, rng, weights = names.map(() => 1)) {
  const n = Math.max(1, Math.min(names.length, Math.floor(total / INTERIOR.minRoom)));
  const kept = names.slice(0, n);
  const w = weights.slice(0, n).map((x) => x * (0.85 + 0.3 * rng()));
  const spare = total - n * INTERIOR.minRoom;
  const sum = w.reduce((s, x) => s + x, 0);
  return kept.map((name, i) => ({ name, w: n === 1 ? total : INTERIOR.minRoom + (spare * w[i]) / sum }));
}

/** Bands front to back, each {depth, rooms: [{name, w}], spine}, for a canonical A x B box. */
function plan(kind, A, B, rng) {
  const hall = INTERIOR.hall;
  const min = INTERIOR.minRoom;
  const single = (name, depth = B, spine = false) => ({ depth, rooms: [{ name, w: A }], spine });
  if ((kind === 'bowling alley' || kind === 'cinema') && A >= 9 && B >= 12) {
    // The Fast Lane has an arcade and grill, and the Grand 6 has a bar. Room geometry is original.
    const front = Math.min(6, Math.max(4, B * 0.26));
    if (kind === 'cinema') {
      if (A < 18 || B < 28) return [single('cinema lobby', front), single('auditorium', B - front)];
      const width = (A - 2.4) / 2;
      return [single('cinema lobby', front), ...Array.from({ length: 3 }, (_, i) => ({
        depth: (B - front) / 3, spine: false, rooms: [
          { name: 'auditorium ' + (i * 2 + 1), w: width }, { name: 'cinema corridor', w: 2.4 },
          { name: 'auditorium ' + (i * 2 + 2), w: width },
        ],
      }))];
    }
    return [{ depth: front, rooms: widths(A >= 32 ? ['arcade', 'sports grill', 'event hall'] : ['arcade', 'sports grill'], A, rng), spine: false }, single('lanes', B - front)];
  }
  if (kind === GREEN_HILLS_CLUBHOUSE) {
    // Authored plan for the documented pro shop, snack bar and public events.
    const shop = B * .44;
    const hallDepth = 1.65;
    return [
      single('pro shop', shop),
      single('hall', hallDepth, true),
      { depth: B - shop - hallDepth, rooms: [{ name: 'snack bar', w: A * .60 },
        { name: 'club room', w: A * .40 }], spine: false },
    ];
  }
  if (kind === CHILLICOTHE_CLUBHOUSE) {
    // A game layout for the documented room types. Wide clear aisles link the pro shop and dining.
    const receptionDepth = B * .37;
    const hallDepth = 1.9;
    return [
      { depth: receptionDepth, rooms: [{ name: 'pro shop', w: A * .53 }, { name: MULLIGANS, w: A * .47 }], spine: false },
      single('hall', hallDepth, true),
      { depth: B - receptionDepth - hallDepth, rooms: [{ name: 'dining room', w: A * .76 },
        { name: 'locker room', w: A * .24 }], spine: false },
    ];
  }
  if (kind === PARK_CENTER || kind === PARK_CENTER_GYM) {
    const shops = kind === PARK_CENTER_GYM
      ? [['furniture showroom', .31], ['formalwear boutique', .22], ['strength gym', .23], ['shoe shop', .24]]
      : [['furniture showroom', .40], ['formalwear boutique', .28], ['shoe shop', .32]];
    return [single('shopping concourse', 3.5, true), {
      depth: B - 3.5, spine: false, rooms: shops.map(([name,ratio]) => ({name, w:A*ratio})),
    }];
  }
  if (kind === 'ymca') {
    const lobby = 2.8;
    const gym = (B - lobby) * 0.52;
    return [
      { depth: gym, rooms: widths(['gymnasium', 'fitness room'], A, rng), spine: false },
      single('pool lobby', lobby, true),
      { depth: B - gym - lobby, rooms: [{ name: 'lap pool', w: A - 7.5 }, { name: 'locker room', w: 7.5 }], spine: false },
    ];
  }
  if (kind === GRAND_RIVER_GALLERIES) {
    const front = B * 0.44;
    return [
      { depth: front, rooms: [{ name: 'railroad and local history', w: A * 0.61 },
        { name: 'invention gallery', w: A * 0.39 }], spine: false },
      { depth: B - front, rooms: [{ name: 'Main Street exhibit', w: A * 0.74 },
        { name: 'Grandma’s House', w: A * 0.26 }], spine: false },
    ];
  }
  if (A >= 11 && B >= 12 && (kind === 'grocery' || kind === 'supercenter' || kind === 'recreation hall')) {
    const front = B * 0.58;
    const market = kind === 'grocery' || kind === 'supercenter';
    return [single(market ? 'market aisles' : 'gymnasium', front),
      { depth: B - front, rooms: widths(market ? ['bakery and deli', 'floral department'] : ['fitness room', 'locker room'], A, rng), spine: false }];
  }
  if (kind === 'real estate office' && B < 11 && A >= 13) {
    return [{depth:B, rooms:widths(['listing gallery', 'agent office'], A, rng, [2, 1]), spine:false}];
  }
  if (VENUE_ROOMS.has(kind)) {
    const [main, back] = VENUE_ROOMS.get(kind);
    if (!back || B < 8) return [single(main)];
    const rearDepth = Math.min(B * 0.32, 6);
    return [single(main, B - rearDepth), single(back, rearDepth)];
  }
  const corridorPlan = (front, back, hallName, frontWeights, backWeights) => {
    const avail = B - hall;
    // Back rooms (bedrooms, bar) get at least 3.4 m when there is room, so a bed fits.
    const backMin = Math.max(min, Math.min(3.4, avail - min));
    const fd = clamp(avail * (0.42 + 0.12 * rng()), min, avail - backMin);
    const frontRooms = widths(shuffle(front, rng), A, rng, frontWeights);
    const backRooms = widths(back, A, rng, backWeights);
    return [
      { depth: fd, rooms: frontRooms, spine: false },
      { depth: hall, rooms: [{ name: hallName, w: A }], spine: true },
      { depth: B - fd - hall, rooms: shuffle(backRooms, rng), spine: false },
    ];
  };
  const aligned = (front, back) => {
    const fr = widths(front, A, rng);
    const br = fr.map((r, i) => ({ name: back[i] ?? back[back.length - 1], w: r.w }));
    const fd = clamp(B * (0.45 + 0.1 * rng()), min, B - min);
    return [{ depth: fd, rooms: fr, spine: false }, { depth: B - fd, rooms: br, spine: false }];
  };
  switch (kind) {
    case 'garage':
    case 'shed':
      return [single(kind)];
    case 'apartments':
      return [single('flat')]; // replaced by the corridor band in layoutFor when it fits
    case RIDGE_RAIL_ARMORY:
    case 'commercial':
    case 'industrial': {
      const floor = kind === 'industrial' ? 'open floor' : 'shop floor';
      if (B < min + 3) return [single(floor)];
      const back = clamp(B * 0.3, min, 6);
      return [single(floor, B - back), single('back room', back)];
    }
    case 'clubhouse':
      if (B >= 2 * min + hall && A >= 2 * min) return corridorPlan(['pro shop', 'dining room'], ['bar', 'locker room'], 'hall', [1, 1.4], [1, 1]);
      if (B >= 2 * min && A >= 2 * min) return aligned(['pro shop', 'dining room'], ['bar', 'locker room']);
      return [{ depth: B, rooms: widths(['pro shop', 'dining room', 'bar', 'locker room'], A, rng), spine: false }];
    case 'house':
      if (B >= 2 * min + hall && A >= 2 * min) {
        const back = A >= 10 ? ['bedroom', 'bathroom', 'bedroom'] : ['bedroom', 'bathroom'];
        return corridorPlan(['living room', 'kitchen'], back, 'hall', [1.3, 1], back.map((n) => (n === 'bathroom' ? 0.6 : 1)));
      }
      if (B >= 2 * min && A >= 2 * min) return aligned(['living room', 'kitchen'], ['bedroom', 'bathroom']);
      return [{ depth: B, rooms: widths(['living room', 'kitchen', 'bedroom', 'bathroom'], A, rng), spine: false }];
    default: { // civic, and anything else large
      if (B < min + 3) return [single('lobby')];
      const lobby = clamp(B * 0.4, 2.8, 6);
      const n = clamp(Math.floor(A / 3.2), 1, 6);
      return [single('lobby', lobby, true), { depth: B - lobby, rooms: widths(Array(n).fill('office'), A, rng), spine: false }];
    }
  }
}

const rectsOverlap = (a, b, m = 0) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + m;

/** Split a wall line into segments around door gaps. */
function wallLine(out, horizontal, fixed, from, to, gaps) {
  const cuts = gaps.map((c) => [c - INTERIOR.door / 2, c + INTERIOR.door / 2]).sort((a, b) => a[0] - b[0]);
  let at = from;
  const push = (a, b) => {
    if (b - a < 0.05) return;
    out.push(horizontal ? [a, fixed, b, fixed] : [fixed, a, fixed, b]);
  };
  for (const [a, b] of cuts) {
    push(at, Math.max(at, a));
    at = Math.max(at, b);
  }
  push(at, to);
}

/** Canonical layout: front wall at z = -B/2 with the exit at x = doorX. */
function canonical(kind, A, B, doorX, rng, planned = null) {
  const rooms = [];
  const doors = [];
  const walls = [];
  let bands;
  let exitX = doorX;
  const corridorFits = kind === 'apartments' && A >= 2 * INTERIOR.minRoom + 1.6 + 1.6;
  if (corridorFits) {
    const cx = clamp(doorX, -A / 2 + INTERIOR.minRoom + 0.8, A / 2 - INTERIOR.minRoom - 0.8);
    const left = cx - 0.8 + A / 2, right = A / 2 - cx - 0.8, row = (w) => { const n = Math.max(1, Math.round(w / 7.4)); return Array.from({ length: n }, () => ({ name: 'flat', w: w / n })); };
    // A big block has flats of an ordinary size on both sides of a passage; a small one, a flat on each side of the way in.
    bands = B >= 14 && A >= 17 ? [{ depth: (B - 1.6) / 2, spine: false, rooms: [...row(left), { name: 'corridor', w: 1.6 }, ...row(right)] }, { depth: 1.6, spine: true, rooms: [{ name: 'corridor', w: A }] }, { depth: (B - 1.6) / 2, spine: false, rooms: row(A) }]
      : [{ depth: B, spine: false, rooms: [{ name: 'flat', w: left }, { name: 'corridor', w: 1.6 }, { name: 'flat', w: right }] }];
    exitX = cx;
  } else {
    bands = planned ?? plan(kind, A, B, rng);
  }
  // Rooms.
  let z0 = -B / 2;
  for (const band of bands) {
    band.z0 = z0;
    band.z1 = z0 + band.depth;
    let x0 = -A / 2;
    band.rects = band.rooms.map((r) => {
      const rect = { x: x0 + r.w / 2, z: z0 + band.depth / 2, w: r.w, d: band.depth, name: r.name, ...(r.use ? { use: r.use } : {}), x0, x1: x0 + r.w };
      x0 += r.w;
      rooms.push(rect);
      return rect;
    });
    band.rects[band.rects.length - 1].x1 = A / 2;
    z0 = band.z1;
  }
  bands[bands.length - 1].z1 = B / 2;
  // Exit door on the front wall, inside one front room and clear of its side walls.
  const frontRoom = bands[0].rects.find((r) => exitX >= r.x0 && exitX <= r.x1) ?? bands[0].rects[0];
  exitX = clamp(exitX, frontRoom.x0 + 0.9, frontRoom.x1 - 0.9);
  if (frontRoom.x1 - frontRoom.x0 < 1.8) exitX = (frontRoom.x0 + frontRoom.x1) / 2;
  doors.push({ x: exitX, z: -B / 2, h: true, exit: true });
  // Doors between bands.
  const boundaryGaps = bands.map(() => []);
  for (let i = 0; i + 1 < bands.length; i++) {
    const lower = bands[i];
    const upper = bands[i + 1];
    const zb = lower.z1;
    const add = (x) => { doors.push({ x, z: zb, h: true, exit: false }); boundaryGaps[i].push(x); };
    // Doors onto a spine sit near one end of the room, leaving the rest of the wall for furniture.
    const nearEnd = (r) => (r.x1 - r.x0 < 3.2 ? (r.x0 + r.x1) / 2 : rng() < 0.5 ? r.x0 + 1.0 : r.x1 - 1.0);
    if (kind === 'cinema' && upper.rects.some(r => r.name === 'cinema corridor')) add(0);
    else if (kind === PARK_CENTER || kind === PARK_CENTER_GYM) for (const r of upper.rects) add(r.x);
    else if (upper.spine) for (const r of lower.rects) { if (r.use === 'hallway' || !lower.rects.some((q) => q.use === 'hallway')) add(nearEnd(r)); } // a passage serves the second corridor
    else if (lower.spine) for (const r of upper.rects) add(nearEnd(r));
    else {
      let best = null;
      for (const a of lower.rects) for (const b of upper.rects) {
        const o0 = Math.max(a.x0, b.x0);
        const o1 = Math.min(a.x1, b.x1);
        if (!best || o1 - o0 > best[1] - best[0]) best = [o0, o1];
      }
      if (best && best[1] - best[0] >= 1.8) add(best[0] + 0.9 + rng() * (best[1] - best[0] - 1.8));
    }
  }
  // Doors between neighbours in bands without a spine beside them; vertical walls.
  for (let i = 0; i < bands.length; i++) {
    const band = bands[i];
    const besideSpine = band.spine || bands[i - 1]?.spine || bands[i + 1]?.spine;
    for (let k = 0; k + 1 < band.rects.length; k++) {
      const xb = band.rects[k].x1;
      const gaps = [];
      if (!besideSpine) {
        const zc = (band.z0 + band.z1) / 2;
        doors.push({ x: xb, z: zc, h: false, exit: false });
        gaps.push(zc);
      }
      wallLine(walls, false, xb, band.z0, band.z1, gaps);
    }
  }
  // Horizontal walls: front (exit gap), band boundaries, back; outer sides.
  wallLine(walls, true, -B / 2, -A / 2, A / 2, [exitX]);
  for (let i = 0; i + 1 < bands.length; i++) wallLine(walls, true, bands[i].z1, -A / 2, A / 2, boundaryGaps[i]);
  wallLine(walls, true, B / 2, -A / 2, A / 2, []);
  wallLine(walls, false, -A / 2, -B / 2, B / 2, []);
  wallLine(walls, false, A / 2, -B / 2, B / 2, []);
  return { rooms, doors, walls, exitX };
}

/** Parking space for garages and sheds: a car-sized clear rectangle against the front wall. */
function parkingFor(A, B, exitX) {
  const car = [2.2, 4.6];
  if (B >= car[1] + 0.7 && A >= car[0] + 0.2) {
    const x = clamp(exitX, -A / 2 + car[0] / 2 + 0.1, A / 2 - car[0] / 2 - 0.1);
    return { x, z: -B / 2 + 0.1 + car[1] / 2, w: car[0], d: car[1] };
  }
  if (A >= car[1] + 0.2 && B >= car[0] + 0.7) {
    const x = clamp(exitX, -A / 2 + car[1] / 2 + 0.1, A / 2 - car[1] / 2 - 0.1);
    return { x, z: -B / 2 + 0.1 + car[0] / 2, w: car[1], d: car[0] };
  }
  return null;
}

/** Place furniture against room walls (and tables across a dining room), avoiding doors. */
function furnish(rooms, doors, parking, rng, program, profile) {
  const props = [];
  const fastLane = profile === FAST_LANE;
  const parkCenter = profile === PARK_CENTER;
  const keepOut = doors.map((d) => (d.h ? { x: d.x, z: d.z, w: 2.3, d: 2.5 } : { x: d.x, z: d.z, w: 2.5, d: 2.3 }));
  const exit = doors.find((d) => d.exit);
  const margin = INTERIOR.avatarRadius + 0.06;
  // The player spawns 0.8 m in and needs space to take the first step into the room.
  keepOut.push({ x: exit.x, z: exit.z + INTERIOR.entryInset + INTERIOR.entryWalk / 2,
    w: 2 * margin, d: INTERIOR.entryWalk + 2 * margin });
  if (parking) keepOut.push(parking);
  const free = (r) => !keepOut.some((k) => rectsOverlap(r, k)) && !props.some((p) => rectsOverlap(r, p, 0.15));
  const gap = INTERIOR.wall / 2 + 0.03;
  const inRoom = (room, [kind, width, depth, h], dx, dz, rot = 0, tint) => {
    const sideways = Math.abs(Math.sin(rot)) > .5;
    const [w, d] = sideways ? [depth, width] : [width, depth];
    if (Math.abs(dx) + w / 2 >= room.w / 2 - .8 || Math.abs(dz) + d / 2 >= room.d / 2 - .8) return;
    const prop = { kind, x: room.x + dx, z: room.z + dz, w, d, h, rot, ...(tint == null ? {} : { tint }) };
    if (free(prop)) props.push(prop);
  };
  for (const room of rooms) {
    if (program === RIDGE_RAIL_ARMORY) { armoryFixtures(room, inRoom); continue; }
    if (fastLane) {
      if (room.name === 'arcade') {
        inRoom(room, P.airHockey, room.w * .18, -.1);
        inRoom(room, P.claw, -room.w * .36, .1, Math.PI / 2);
      }
      if (room.name === 'sports grill') {
        // The wrapped service counter and freestanding dining tables face a clear cross aisle.
        const preferredBarX = -room.w * .285;
        const fromExit = room.x + preferredBarX - exit.x;
        // Leave clearance for the surveyed public entrance and shift the stools with the counter.
        const clearance = 2.05 + 1.28;
        const barX = preferredBarX + (fromExit < 0 ? -1 : 1) * Math.max(0, clearance - Math.abs(fromExit));
        inRoom(room, ['bar', 4.10, 1.38, 2.14], barX, -1.35, Math.PI);
        for (const x of [-1.55, -.52, .52, 1.55]) {
          inRoom(room, ['bar-stool', .50, .54, 1.08], barX + x, -.04);
        }
        for (const x of [room.w * .15, room.w * .335]) {
          inRoom(room, ['dining-set', 2.02, 1.78, .92], x, .96);
        }
        inRoom(room, P.hearth, room.w * .39, -1.81, Math.PI);
        continue;
      }
    }
    if (parkCenter) {
      if (room.name === 'furniture showroom') {
        for (const [row, dz] of [-.24, .095].entries()) {
          for (const [column, side] of [-1, 1].entries()) {
            const x = side * room.w * .232;
            const z = dz * room.d;
            const tint = row * 2 + column;
            inRoom(room, P.displaySofa, x, z, Math.PI, tint);
            inRoom(room, P.recliner, x + side * 1.24, z + 1.35, -side * Math.PI / 2, tint);
            inRoom(room, P.lampTable, x + side * 1.68, z + .16);
          }
        }
        for (const dz of [-.23, .18]) inRoom(room, P.post, 0, room.d * dz);
        for (const side of [-1, 1]) inRoom(room, P.bed, side * room.w * .24, room.d * .337);
      }
      if (room.name === 'formalwear boutique') {
        const z = -room.d * .22;
        inRoom(room, P.gown, -room.w * .30, z, 0, 1);
        inRoom(room, P.gown, -room.w * .17, z - .25, 0, 0);
        inRoom(room, P.tux, room.w * .11, z, 0);
        inRoom(room, P.gown, room.w * .25, z - .10, 0, 2);
        for (const side of [-1, 1]) {
          for (const dz of [.045, .24]) inRoom(room, P.dresses, side * room.w * .35, dz * room.d, Math.PI / 2);
        }
      }
      if (room.name === 'shoe shop') {
        for (const side of [-1, 1]) inRoom(room, P.shoeIsland, room.w * .15, side * room.d * .23, Math.PI / 2);
      }
      if (room.name === 'strength gym') {
        for (const side of [-1, 1]) inRoom(room, P.legPress, room.w * .19, side * room.d * .225, Math.PI / 2);
      }
    }
    if (program === GREEN_HILLS_CLUBHOUSE && room.name === 'pro shop') {
      for (const side of [-1,1]) inRoom(room, P.rack, side * room.w * .22, room.d * .08);
      inRoom(room, P.golfMerchandise, -room.w * .32, -room.d * .19, Math.PI);
    }
    if (program === CHILLICOTHE_CLUBHOUSE && room.name === 'pro shop') {
      for (const side of [-1,1]) {
        const display = { kind: 'display-case', x: room.x + side * room.w * .23, z: room.z + .3,
          w: 1.82, d: .85, h: .92, rot: 0 };
        if (free(display)) props.push(display);
      }
    }
    if (program === CHILLICOTHE_CLUBHOUSE && (room.name === 'dining room' || room.name === MULLIGANS)) {
      const banquet = room.name === 'dining room';
      const size = banquet ? 2.47 : 1.86;
      const step = banquet ? 3.45 : 2.9;
      const xPad = banquet ? 2.25 : 2.15;
      const zPad = banquet ? 2.3 : 1.65;
      const place = (prop) => { if (free(prop)) props.push(prop); };
      if (banquet) {
        for (const side of [-1,1]) {
          place({ kind: 'folding-screen', x: room.x + side * room.w * .31,
            z: room.z + room.d / 2 - .63, w: 1.66, d: .42, h: 1.78, rot: 0 });
        }
      } else {
        place({ kind: 'bar', x: room.x - room.w * .16, z: room.z + room.d / 2 - .58, w: 5.4, d: .92, h: 1.19, rot: 0 });
      }
      const firstX = room.x0 + xPad;
      const lastX = room.x1 - xPad;
      for (let x = firstX; x <= lastX; x += step) {
        if (Math.abs(x - room.x) < 1.34) continue;
        for (let z = room.z - room.d / 2 + zPad; z <= room.z + room.d / 2 - zPad; z += step) {
          place({ kind: banquet ? 'banquet-table' : 'lounge-table', x, z, w: size, d: size, h: .98, rot: 0 });
        }
      }
      continue;
    }
    if (room.name.startsWith('auditorium') || room.name === 'lanes') {
      // Both venues face the far wall. Keep a central aisle and the entrance free.
      const far = room.z + room.d / 2 - gap;
      const place = (kind, x, z, w, d, h, rot = 0) => {
        const prop = { kind, x, z, w, d, h, rot };
        if (free(prop)) props.push(prop);
      };
      if (room.name.startsWith('auditorium')) {
        place('screen', room.x, far - 0.15, Math.min(12, room.w - 0.8), 0.3, 2.5);
        const width = Math.min(4.3, room.w / 2 - 1.5);
        if (width > 1.3) {
          for (let z = far - 3.2; z >= room.z - room.d / 2 + 2; z -= 1.7) {
            for (const side of [-1, 1]) place('seat-row', room.x + side * (1 + width / 2), z, width, 0.75, 0.98, Math.PI);
          }
        }
      } else {
        const n = Math.min(24, Math.floor((room.w - 2.2) / 1.55));
        const length = fastLane ? BOWLING_DECK_LENGTH : Math.min(16, room.d - 3);
        if (length > 3) {
          for (let j = 0; j < n; j++) {
            const offset = (j - (n - 1) / 2) * 1.55;
            const x = room.x + (fastLane ? -offset : offset);
            place('bowling-lane', x, far - length / 2, 1.38, length, 0.35);
            if (fastLane && j % 2 === 0 && j + 1 < n) {
              const pair = x - 1.55 / 2;
              place('bowling-return', pair, far - length - 2.3, .53, 1.44, .91);
              inRoom(room, ['bowling-concourse-seat', 2.22, 1.46, .85], pair - room.x,
                far - length - 4.92 - room.z, 0, j / 2 % 3);
            }
          }
          if (fastLane) for (const side of [-1, 1]) {
            inRoom(room, ['bowling-ball-rack', .78, .78, 1.15], side * (n / 2 * 1.55 + 1.1),
              far - length - 4.64 - room.z);
          }
        }
      }
    }
    const authoredShowroom = parkCenter && (room.name === 'furniture showroom' || room.name === 'formalwear boutique');
    if (!authoredShowroom && room.w >= 5.5 && room.d >= 7 && ['furniture showroom', 'formalwear boutique', 'shoe shop'].includes(room.name)) {
      const displays = room.name === 'furniture showroom'
        ? [[P.sofa,-1.65,-2,0], [P.table,-1.65,-0.7,0], [P.chair,0,-1.6,Math.PI/2],
           [P.table,1.5,2,0], [P.chair,1.5,1.05,Math.PI], [P.chair,1.5,2.95,0]]
        : room.name === 'formalwear boutique'
          ? [[P.gown,-1.5,-1.65,0], [P.gown,1.5,-1.65,0], [P.dresses,-1.25,1.25,Math.PI/2]]
          : [[P.shoes,-1.4,0,Math.PI/2], [P.bench,1.15,0,-Math.PI/2]];
      for (const [spec, dx, dz, rot] of displays) inRoom(room, spec, dx, dz, rot);
    }
    if (room.name === 'collectibles floor' && room.w > 8 && room.d > 8) {
      for (const [i, spec] of [P.records, P.case, P.records, P.sofa].entries()) {
        const [kind,w,d,h] = spec;
        const p = {kind, x:room.x + (i%2 ? 1 : -1)*room.w*0.24,
          z:room.z + (i<2 ? -1 : 1)*room.d*0.22, w,d,h,rot:i<2 ? 0 : Math.PI};
        if (free(p)) props.push(p);
      }
    }
    if (room.name === 'visitor exhibit') {
      const entry = doors.find(door => door.exit);
      const inward = entry.x >= room.x ? -1 : 1;
      const front = room.z - room.d / 2;
      const displays = [[P.slicer, 2.8, 2.8], [P.salesDesk, 5.5, 4], [P.guides, 1.65, 1.22]];
      for (const [[kind, w, d, h], side, fromFront] of displays) {
        const prop = { kind, x: entry.x + inward * side, z: front + fromFront, w, d, h, rot: 0 };
        if (free(prop)) props.push(prop);
      }
    }
    if (room.name === 'community hall') {
      const [kind, w, d, h] = P.eventTable;
      for (const u of [-.32, .32]) for (const v of [-.26, 0, .26]) {
        const table = { kind, x: room.x + room.w * u, z: room.z + room.d * v, w, d, h, rot: 0 };
        if (free(table)) props.push(table);
      }
    }
    if (room.name === 'buffet counters') {
      for (const [index, [kind, w, d, h]] of [P.steamTable, P.pies].entries()) {
        const part = { kind, x: room.x, z: room.z + room.d * (index ? .23 : -.21), w, d, h, rot: 0 };
        if (free(part)) props.push(part);
      }
    }
    if (room.name === 'buffet dining') {
      const [kind, w, d, h] = P.diningSet;
      for (const side of [-1, 1]) for (const u of [-.29, 0, .29]) {
        const part = { kind, x: room.x + room.w * .23 * side, z: room.z + room.d * u, w, d, h, rot: 0 };
        if (free(part)) props.push(part);
      }
    }
    if (room.name === 'dining room') {
      for (let x = room.x0 + 1.9; x <= room.x1 - 1.9; x += 2.6) {
        for (let z = room.z - room.d / 2 + 1.9; z <= room.z + room.d / 2 - 1.9; z += 2.6) {
          const t = { kind: 'table', x, z, w: 1.0, d: 1.0, h: 0.75, rot: 0 };
          if (free(t) && props.filter((p) => p.kind === 'table').length < 8) props.push(t);
        }
      }
    }
    const display = program === GRAND_RIVER_GALLERIES && room.name === 'Main Street exhibit';
    const pair = room.name === 'living room' ? facingPair(room, free, P.sofa, P.tv) : null; // the sofa faces the television
    if (pair) props.push(...pair);
    const fixtures = display ? [P.fashion, P.soda, P.shelf, P.bench] : pair ? [P.chair] : FURNITURE[room.name] ?? [];
    for (const [kind, len, depth, h] of fixtures) {
      const x0 = room.x - room.w / 2;
      const x1 = room.x + room.w / 2;
      const z0 = room.z - room.d / 2;
      const z1 = room.z + room.d / 2;
      // Back wall first, then the sides, then the front, from a random start along each.
      const walls = [
        { horizontal: true, at: z1 - gap - depth / 2, from: x0, to: x1, rot: 0 },
        ...shuffle([
          { horizontal: false, at: x0 + gap + depth / 2, from: z0, to: z1, rot: Math.PI / 2 },
          { horizontal: false, at: x1 - gap - depth / 2, from: z0, to: z1, rot: -Math.PI / 2 },
        ], rng),
        { horizontal: true, at: z0 + gap + depth / 2, from: x0, to: x1, rot: Math.PI },
      ];
      let placed = null;
      for (const wall of walls) {
        const lo = wall.from + gap + len / 2;
        const hi = wall.to - gap - len / 2;
        if (hi < lo) continue;
        const steps = Math.floor((hi - lo) / 0.3) + 1;
        const start = Math.floor(rng() * steps);
        for (let s = 0; s < steps && !placed; s++) {
          const c = lo + ((start + s) % steps) * 0.3;
          const p = wall.horizontal
            ? { kind, x: c, z: wall.at, w: len, d: depth, h, rot: wall.rot }
            : { kind, x: wall.at, z: c, w: depth, d: len, h, rot: wall.rot };
          if (free(p)) placed = p;
        }
        if (placed) break;
      }
      if (placed) props.push(placed);
    }
  }
  return props;
}

function rotatePoint(k, x, z) {
  switch (k & 3) {
    case 1: return [-z, x];
    case 2: return [-x, -z];
    case 3: return [z, -x];
    default: return [x, z];
  }
}

function rotateRect(k, r) {
  const [x, z] = rotatePoint(k, r.x, r.z);
  return k & 1 ? { ...r, x, z, w: r.d, d: r.w } : { ...r, x, z };
}

function blockSegment([ax, az, bx, bz], padding) {
  const dx = bx - ax;
  const dz = bz - az;
  return { ax, az, dx, dz, invLength2: 1 / (dx * dx + dz * dz || 1), padding,
    minX: Math.min(ax, bx), minZ: Math.min(az, bz), maxX: Math.max(ax, bx), maxZ: Math.max(az, bz) };
}

/** Sample the pool depth from the same shallow incline used by its rendered floor. */
export function poolWater(pool, x, z) {
  if (!pool) return null;
  const longitudinal = pool.alongX ? x - pool.x : z - pool.z;
  const lateral = pool.alongX ? z - pool.z : x - pool.x;
  const fromEnd = pool.length / 2 - Math.abs(longitudinal);
  if (fromEnd < 0 || Math.abs(lateral) >= pool.width / 2) return null;
  return { level: pool.level, depth: Math.min(1.8, fromEnd * 0.66) };
}

/**
 * The avatar's walking and swimming environment in local room coordinates.
 * Walls, furniture and the perimeter block walking. The exit triggers at its door.
 * @param {object} layout from layoutFor
 * @returns {{floorAt: Function, blocked: Function, waterAt: Function, inBounds: Function}}
 */
export function interiorEnv(layout) {
  const [W, D] = layout.size;
  const half = INTERIOR.wall / 2;
  const dale = layout.profile === DALE_INTERIOR;
  const rooms = dale ? layout.rooms.filter(room => room.name !== 'stair') : layout.mainLibrary ? layout.rooms : null;
  const shutDoors = (layout.doors ?? []).filter((d) => d.kind === 'garage' || d.kind === 'entry')
    .map(({ x, z, width }) => [x - width / 2, z, x + width / 2, z]);
  const segments = [
    ...layout.walls.map(w => blockSegment(w, half)),
    ...shutDoors.map(w => blockSegment(w, half)),
    ...stairRails(layout).map(w => blockSegment(w, 0.035)),
  ];
  const inBounds = (x, z) => {
    if (!finite(x, z) || Math.abs(x) > W / 2 || Math.abs(z) > D / 2) return false;
    if (layout.library) {
      const { left, front, back, run, rise } = layout.library;
      return z <= back && (x - left) / run + (z - front) / rise >= 1 - 1e-6;
    }
    if (rooms) {
      const s = layout.stair;
      if (s && Math.abs(x - s.x) <= s.w / 2 && z >= s.bottom - 0.2 && z <= s.top + 0.2) return true;
      return rooms.some(room => Math.abs(x - room.x) <= room.w / 2 + 1e-6 && Math.abs(z - room.z) <= room.d / 2 + 1e-6);
    }
    return true;
  };
  return {
    floorAt(x, z) {
      const water = poolWater(layout.pool, x, z);
      return water ? water.level - water.depth : stairFloor(layout, x, z);
    },
    waterAt: (x, z) => poolWater(layout.pool, x, z),
    inBounds,
    blocked(x, z, radius = INTERIOR.avatarRadius) {
      if (!inBounds(x, z)) return true;
      for (const w of segments) {
        const r = radius + w.padding;
        if (r <= 0 || x <= w.minX - r || x >= w.maxX + r || z <= w.minZ - r || z >= w.maxZ + r) continue;
        const dx = x - w.ax, dz = z - w.az;
        const t = clamp((dx * w.dx + dz * w.dz) * w.invLength2, 0, 1);
        const a = dx - w.dx * t, b = dz - w.dz * t;
        if (a * a + b * b < r * r) return true;
      }
      for (const p of layout.props) {
        const dx = Math.max(0, Math.abs(x - p.x) - p.w / 2);
        if (dx >= radius) continue;
        const dz = Math.max(0, Math.abs(z - p.z) - p.d / 2);
        if (dx * dx + dz * dz < radius * radius) return true;
      }
      return false;
    },
  };
}

const WALK_NEIGHBORS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Asks whether somebody of the avatar's size gets from the entry to every room and the exit, on a 0.25 m grid. The walls
 * are looked at once per point however often the furniture is changed in between.
 * @returns {() => boolean} for the furniture `layout.props` holds at the moment
 */
function walkable(layout) {
  const env = interiorEnv({ ...layout, props: [] }), [W, D] = layout.size, [ex, ez] = layout.entry, radius = INTERIOR.avatarRadius;
  // Every other point is one to stand on, those between are the half steps.
  const half = 0.125, nx = 2 * Math.ceil(W / 0.25) + 5, nz = 2 * Math.ceil(D / 0.25) + 5, si = 2 * Math.ceil((ex + W / 2) / 0.25), sj = 2 * Math.ceil((ez + D / 2) / 0.25), x0 = ex - si * half, z0 = ez - sj * half;
  const walls = new Uint8Array(nx * nz), taken = new Uint8Array(nx * nz), seen = new Uint8Array(nx * nz), exit = layout.doors.find((d) => d.exit); // walls: 0 not asked yet, 1 free, 2 shut
  const shut = (i, j) => { const k = i + j * nx; return taken[k] === 1 || (walls[k] ||= env.blocked(x0 + i * half, z0 + j * half, radius) ? 2 : 1) === 2; };
  return () => {
    taken.fill(0); seen.fill(0);
    for (const p of layout.props) {
      const i1 = Math.min(nx - 1, Math.floor((p.x + p.w / 2 + radius - x0) / half)), j1 = Math.min(nz - 1, Math.floor((p.z + p.d / 2 + radius - z0) / half));
      for (let j = Math.max(0, Math.ceil((p.z - p.d / 2 - radius - z0) / half)); j <= j1; j++) {
        const dz = Math.max(0, Math.abs(z0 + j * half - p.z) - p.d / 2);
        for (let i = Math.max(0, Math.ceil((p.x - p.w / 2 - radius - x0) / half)); i <= i1; i++) { const dx = Math.max(0, Math.abs(x0 + i * half - p.x) - p.w / 2); if (dx * dx + dz * dz < radius * radius) taken[i + j * nx] = 1; }
      }
    }
    if (shut(si, sj)) return false;
    const left = new Set(layout.rooms), queue = [si + sj * nx];
    let out = false;
    seen[queue[0]] = 1;
    while (queue.length) {
      const k = queue.pop(), i = k % nx, j = (k - i) / nx, x = x0 + i * half, z = z0 + j * half;
      if (!out && (x - exit.x) ** 2 + (z - exit.z) ** 2 < 1) out = true;
      for (const room of left) if (Math.abs(x - room.x) < room.w / 2 && Math.abs(z - room.z) < room.d / 2) left.delete(room);
      if (out && !left.size) return true;
      for (const [di, dj] of WALK_NEIGHBORS) {
        const a = i + 2 * di, b = j + 2 * dj;
        if (a < 0 || b < 0 || a >= nx || b >= nz || seen[a + b * nx] || shut(i + di, j + dj)) continue;
        seen[a + b * nx] = 1;
        if (!shut(a, b)) queue.push(a + b * nx);
      }
    }
    return false;
  };
}

function interiorKind(building) {
  const kind = building?.kind;
  if (building?.ownedHome) return 'house'; // only houses were ever sold; some of them are shops on today's map
  if (kind === 'house' && knownTrade(building)) return 'commercial'; // the inns and a few shops are houses on the map
  if (['house', 'garage', 'shed', 'apartments', 'commercial', 'industrial', 'civic', 'clubhouse'].includes(kind)) return kind;
  if (CLOSED_KINDS.has(kind)) return 'civic';
  return 'house';
}

/**
 * The interior of a building, deterministic for (building, seed). Kinds: house (living room,
 * kitchen, hall, one or two bedrooms, bathroom), garage and shed (one room, shelves and a
 * car-sized `parking` space), apartments (two flats off a corridor), commercial and industrial
 * (shop floor or open floor with a counter, back room), civic (lobby and offices), clubhouse
 * (pro shop, dining room, bar, locker room). Everything is in the local frame (see
 * the file header): rooms are rectangles {x, z (centre), w (along X), d (along Z), name} tiling
 * the interior box; walls are segments [x1, z1, x2, z2] with door gaps INTERIOR.door wide;
 * doors are {x, z, heading (the crossing direction; into the building for the exit), width,
 * exit}; props are boxes {kind, x, z, w, d, h, rot} with w along X and d along Z (rot is the
 * way their front faces). The exit door is on the wall facing the building's real door
 * (building.door) or, without one, its longest side. entry is [x, z, heading] just inside the
 * exit; frame {origin: [x, z], angle} maps local to world (see localToWorld).
 * @param {{id?, poly: number[][], height?: number, kind?: string, door?: number[], style?: {form?: string}}} building
 * @param {number} seed
 * @returns {object} layout
 */
export function layoutFor(building, seed, floor = 0) {
  if (building.nightclub) return nightLayout(building);
  if (building.fit?.interiorProfile === DALE_INTERIOR) return daleLayout(building, floor);
  const f = orientedBox(building.poly);
  if (isMainLibrary(building, f)) return mainLibraryLayout(building, f, floor);
  if (isMurrays(building, f)) return murraysLayout(building, f);
  if (isSlicedBreadWelcomeCenter(building, f)) return slicedBreadLayout(building, f);
  if (isCulturalCorner(building, f)) return culturalCornerLayout(building, f);
  if (building.photoVenue === 'kingdom') return kingdomLayout(building, f);
  if (building.photoVenue === 'boji') return bojiLayout(building, f);
  if (building.photoVenue === 'roller') return rollerLayout(building);
  if (building.photoVenue === 'seasons') return seasonsLayout(building, f);
  if (isBlackwater(building, f)) return blackwaterLayout(building, f);
  if (building.id === YOUTH_LIBRARY_ID && building.venue === YOUTH_LIBRARY && validDoor(building.door)
    && f.D >= 29 && f.L >= 32) return youthLibraryLayout(building, f, INTERIOR.entryInset);
  const kind = interiorKind(building);
  const rng = rngFor(seed, building.id);
  const ymca = building.venue === 'recreation hall' && /YMCA/i.test(building.venueName ?? building.name ?? '');
  const museum = isGrandRiverMuseum(building);
  const parkCenter = building.venue === 'shopping center' && building.parkTenants;
  const limit = parkCenter ? [building.parkFitness ? 48 : 38, 20] : ymca ? [48, 36] : museum ? [43, 28]
    : building.venue === 'bowling alley' ? [46, 32] : building.venue === 'cinema' ? [54, 40] : INTERIOR.maxSize;
  const W = clamp(f.L - 2 * INTERIOR.inset, INTERIOR.minRoom, limit[0]);
  const D = clamp(f.D - 2 * INTERIOR.inset, INTERIOR.minRoom, limit[1]);
  const { side, along } = doorSide(building, f);
  const k = SIDES[side];
  const A = k & 1 ? D : W;
  const B = k & 1 ? W : D;
  const doorX = clamp(k < 2 ? along : -along, -A / 2, A / 2);
  const venue = VENUE_ROOMS.has(building.venue) ? building.venue : null;
  const counter = serviceVenue(building.serviceVenue), service = counter?.place ? null : counter; // a place with a counter is furnished as a place
  let program = venue ?? kind;
  if (A >= 12 && B >= 8 && storefrontFor(building)?.kind === 'armory') program = RIDGE_RAIL_ARMORY;
  if (building.id === CHILLICOTHE_CLUBHOUSE_ID && kind === 'clubhouse' && A >= 18 && B >= 16) program = CHILLICOTHE_CLUBHOUSE;
  if (building.id === 254834908 && kind === 'clubhouse' && A >= 17 && B >= 13) program = GREEN_HILLS_CLUBHOUSE;
  if (ymca && A >= 34 && B >= 28) program = 'ymca';
  if (museum && A >= 20 && B >= 18) program = GRAND_RIVER_GALLERIES;
  if (parkCenter && A >= 18 && B >= 12) program = building.parkFitness && A >= 22 ? PARK_CENTER_GYM : PARK_CENTER;
  // Ordinary shops, offices and public buildings get a room of their own kind (place-rooms.js).
  const plain = program === kind && !service && !arcadeTenant(building) ? placeFor(building, { kind, store: storefrontFor(building) }) : null;
  const typed = venue && program === venue && !service && !arcadeTenant(building) ? typedFinish(venue, building.id) : null;
  const place = plain ?? typed;
  const c = canonical(program, A, B, doorX, rng, plain && placeBands(plain, A, B, doorX));
  const parking = kind === 'garage' || kind === 'shed' ? parkingFor(A, B, c.exitX) : null;
  const fastLane = isFastLane(building) && A >= 40 && B >= 31.5;
  const roomProfile = program === PARK_CENTER_GYM ? PARK_CENTER : program;
  const photoProgram = [GRAND_RIVER_GALLERIES, 'ymca', CHILLICOTHE_CLUBHOUSE, GREEN_HILLS_CLUBHOUSE, PARK_CENTER, RIDGE_RAIL_ARMORY].includes(roomProfile);
  const profile = fastLane ? FAST_LANE : photoProgram ? roomProfile : undefined;
  const props = service ? serviceFurniture(service, c.rooms[0], c.exitX)
    : plain ? placeFurniture(plain, c.rooms, c.doors)
    : furnish(c.rooms, c.doors, parking, rng, program, profile);
  if (typed) typedFurniture(venue, typed, c.rooms[0], c.doors, props);
  if (RESIDENTIAL_KINDS.has(kind) && !profile && !venue && !service && !place) homeExtras(c.rooms, c.doors, props, rngFor(seed ^ 0x40e, building.id));
  // Keep cross aisles clear between the checkout bank and the stock gondolas.
  if (venue === 'supercenter' && A >= 30 && B >= 20) {
    const front = c.rooms[0];
    const entrance = front.z - front.d/2;
    for (let i = 0; i < 8; i++) {
      const x = (i-3.5)*3.2;
      props.push({ kind:'rack', x, z:entrance+6.9, w:.96, d:4, h:1.72, rot:Math.PI/2, aisle:i+1 });
      if (i < 6) props.push({ kind:'counter', x, z:entrance+2.6, w:2.02, d:.78, h:.92, rot:0, checkout:i+1 });
    }
  }
  const quarter = (k * Math.PI) / 2;
  const [ex, ez] = rotatePoint(k, c.exitX, -B / 2 + INTERIOR.entryInset);
  const layout = {
    id: building.id ?? null,
    kind,
    venue,
    ...(service ? { serviceVenue: building.serviceVenue } : {}),
    ...(profile ? { profile } : counter?.place ? { profile: building.serviceVenue } : {}),
    ...(place ? { place, wallHeight: Math.max(INTERIOR.wallHeight, place.finish.tall ?? INTERIOR.wallHeight), cutaway: INTERIOR.wallHeight } : {}),
    houseForm: kind === 'house' ? building.style?.form ?? null : null,
    size: [W, D],
    height: clamp(Number.isFinite(building.height) ? building.height : 3, 2.6, BIG_KINDS.has(kind) ? 4.5 : 3),
    rooms: c.rooms.map((r) => rotateRect(k, { x: r.x, z: r.z, w: r.w, d: r.d, name: r.name, ...(r.use ? { use: r.use } : {}) })),
    walls: c.walls.map(([x1, z1, x2, z2]) => [...rotatePoint(k, x1, z1), ...rotatePoint(k, x2, z2)]),
    doors: c.doors.map((d) => {
      const [x, z] = rotatePoint(k, d.x, d.z);
      return { x, z, heading: wrap((d.h ? Math.PI : Math.PI / 2) + quarter), width: INTERIOR.door, exit: d.exit };
    }),
    props: props.map((p) => ({ ...rotateRect(k, p), rot: wrap(p.rot + quarter) })),
    // Weapons can be drawn in every interior (owner decision, Dec 2026); only school buildings stay weapon-free.
    noWeapons: building?.kind === 'school',
    entry: [ex, ez, wrap(Math.PI + quarter)],
    // From a door in the corner the first look is across the room, not along the side wall.
    ...(place && Math.min(c.exitX + A / 2, A / 2 - c.exitX) < 3 && A > 9 ? { look: wrap(Math.PI + quarter + (c.exitX > 0 ? 0.62 : -0.62)) } : {}),
    parking: parking ? rotateRect(k, parking) : null,
    frame: { origin: [f.cx, f.cz], angle: f.angle },
  };
  // A big building has a smaller room (maxSize): it stands behind the building's own door, not in the middle of it.
  if (building.roomDoor && validDoor(building.roomDoor)) {
    const [x, z, h] = building.roomDoor, out = layout.doors.find((d) => d.exit);
    const [ox, oz] = toWorld({ cx: 0, cz: 0, angle: f.angle }, out.x, out.z);
    layout.frame.origin = [x + DOOR_STEP * Math.sin(h) - ox, z - DOOR_STEP * Math.cos(h) - oz];
  }
  retailFurniture(building, layout);
  const poolRoom = layout.rooms.find(room => room.name === 'lap pool');
  if (poolRoom) {
    const alongX = poolRoom.w >= poolRoom.d;
    const length = 25 * 0.9144; // Grand River YMCA's published 25-yard pool
    const width = Math.min(9, (alongX ? poolRoom.d : poolRoom.w) - 3.2);
    layout.pool = { x: poolRoom.x, z: poolRoom.z, alongX, length, width, level: -0.075 };
  }
  // Keep every room and the exit reachable. Reinsert individual furnishings when a path is blocked.
  const open = walkable(layout);
  if (!open()) {
    // (in halves: a run of furniture that leaves every path open goes back in one step)
    const all = layout.props;
    layout.props = [];
    const restore = (list) => {
      const before = layout.props;
      layout.props = [...before, ...list];
      if (open()) return;
      layout.props = before;
      if (list.length < 2) return;
      restore(list.slice(0, list.length >> 1));
      restore(list.slice(list.length >> 1));
    };
    restore(all);
  }
  let cabinet = 0;
  for (const fixture of layout.props) {
    if (fixture.kind === 'arcade-cabinet') fixture.game = CABINET_GAMES[cabinet++ % CABINET_GAMES.length];
  }
  return layout;
}

/**
 * Raise the roofless-room camera just enough to see the avatar over intervening walls or displays.
 * The camera can still look through an open doorway below its lintel.
 */
export function interiorSightPitch(layout, focus, yaw, pitch, distance) {
  const [x, baseY, z] = focus, dx = -Math.sin(yaw), dz = Math.cos(yaw);
  const y = baseY - (layout.levelY ?? 0);
  const span = Math.cos(pitch) * distance, slope = Math.tan(pitch);
  const eye = y - 0.45;
  let clear = pitch;
  function box(x0,x1,z0,z1,top,bottom = -Infinity) {
    if (top <= eye) return;
    let near = 0, far = span;
    if (Math.abs(dx) > 1e-8) {
      const a=(x0-x)/dx, b=(x1-x)/dx;
      near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
    } else if (x<x0 || x>x1) return;
    if (Math.abs(dz) > 1e-8) {
      const a=(z0-z)/dz,b=(z1-z)/dz;
      near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
    } else if (z<z0 || z>z1) return;
    if (far <= near || near < 0.02 || y + far*slope < bottom) return;
    clear=Math.max(clear,Math.atan2(top+.09-eye,near));
  }
  const t = INTERIOR.wall/2;
  const wallHeight = layout.cutaway ?? layout.wallHeight ?? INTERIOR.wallHeight;
  for (const [index, [x0,z0,x1,z1]] of layout.walls.entries()) {
    const eave = layout.wallFinishes?.[index]?.endsWith('-eave');
    box(Math.min(x0,x1)-t,Math.max(x0,x1)+t,Math.min(z0,z1)-t,Math.max(z0,z1)+t,eave ? 1.4 : wallHeight);
  }
  for (const d of layout.doors) {
    const c = Math.abs(Math.cos(d.heading)), s = Math.abs(Math.sin(d.heading));
    const w = c * d.width / 2 + s * t, depth = s * d.width / 2 + c * t;
    box(d.x-w,d.x+w,d.z-depth,d.z+depth,wallHeight,d.height ?? INTERIOR.doorHeight);
  }
  for (const p of layout.props)
    box(p.x-p.w/2,p.x+p.w/2,p.z-p.d/2,p.z+p.d/2,p.h);
  return Math.min(1.54, clear);
}

/**
 * Map a point in an interior's local frame to world X/Z (for placing the interior's view).
 * @param {object} layout @param {number} x @param {number} z @returns {[number, number]}
 */
export function localToWorld(layout, x, z) {
  const { origin: [cx, cz], angle } = layout.frame;
  return toWorld({ cx, cz, angle }, x, z);
}

/**
 * Is a local point close enough to the exit door to leave (a trigger, so a blocked doorway can
 * never trap anyone)?
 * @param {object} layout @param {number} x @param {number} z @returns {boolean}
 */
export function atExit(layout, x, z) {
  const exit = layout.doors.find((d) => d.exit);
  return !!exit && finite(x, z) && Math.hypot(x - exit.x, z - exit.z) <= INTERIOR.exitReach;
}

/** A roof on posts, or a billboard: there is no room under it to walk into (unless somebody bought it as a home before that was so). */
export const roofOnly = (building) => !building?.ownedHome && (building?.kind === 'carport' || building?.kind === 'pavilion' || building?.name === 'Billboard');

/**
 * May a player go into this building? Protected facilities and malformed or undersized
 * footprints are closed. A safe-zone buffer may cover nearby homes; the mapped building kind
 * still determines residential entry, while the outdoor zone continues to govern combat.
 * @param {object} world World (safeZoneAt)
 * @param {{poly: number[][], kind?: string, door?: number[], closed?: boolean}} building
 * @returns {boolean}
 */
export function canEnter(world, building) {
  if (!building || !validPoly(building.poly)) return false;
  if ((building.closed === true && !building.roomDoor) || CLOSED_KINDS.has(building.kind) || roofOnly(building)) return false;
  if (polyArea(building.poly) < INTERIOR.minArea) return false;
  if (building.ownedHome || RESIDENTIAL_KINDS.has(building.kind)) return true;
  const center = centroid(building.poly);
  // The United Methodist grounds clip a rear corner of this separate civic venue.
  // Check the museum's public entrance and hall center.
  const points = isGrandRiverMuseum(building) && validDoor(building.door)
    ? [center] : [center, ...building.poly];
  if (validDoor(doorOf(building))) points.push(doorOf(building));
  return points.every(([x, z]) => world.safeZoneAt(x, z) == null);
}

/**
 * Where a player stands on leaving: [x, z, heading] just outside the real door, facing away from
 * the building (building.door with its heading reversed), or without a door 0.6 m outside the
 * middle of the oriented box's side nearest the longest wall.
 * @param {{poly: number[][], door?: number[]}} building
 * @returns {[number, number, number]}
 */
export function exitPoint(building) {
  const door = doorOf(building);
  if (validDoor(door)) return [door[0], door[1], wrap(door[2] + Math.PI)];
  const f = orientedBox(building.poly);
  const { side, along } = doorSide(building, f);
  const [ox, oz] = OUTWARD[side];
  const half = ox !== 0 ? f.L / 2 : f.D / 2;
  const lim = (ox !== 0 ? f.D : f.L) / 2;
  const a = clamp(along, -lim, lim);
  const lx = ox !== 0 ? ox * (half + 0.6) : a;
  const lz = oz !== 0 ? oz * (half + 0.6) : a;
  const [x, z] = toWorld(f, lx, lz);
  return [x, z, wrap(Math.atan2(ox, -oz) + f.angle)];
}

const APPROACH_ANGLES = [0, Math.PI / 6, -Math.PI / 6, Math.PI / 3, -Math.PI / 3,
  Math.PI / 2, -Math.PI / 2, 2 * Math.PI / 3, -2 * Math.PI / 3, 5 * Math.PI / 6, -5 * Math.PI / 6, Math.PI];
const APPROACH_DISTANCES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 3, 4, 5, 6, 8];

/** A dry, body-clear exterior position near the mapped door, facing away from the building. */
export function exteriorAccess(building, env, occupied = () => false) {
  if (!building || !validPoly(building.poly)) return null;
  const original = exitPoint(building);
  const [x, z, heading] = original;
  const clear = (px, pz) => !env.blocked(px, pz, AVATAR.radius + 0.08)
    && !env.waterAt(px, pz) && !occupied(px, pz);
  if (clear(x, z)) return original;
  for (const dist of APPROACH_DISTANCES) {
    for (const angle of APPROACH_ANGLES) {
      const px = x + Math.sin(heading + angle) * dist;
      const pz = z - Math.cos(heading + angle) * dist;
      if (clear(px, pz)) return [px, pz, heading];
    }
  }
  return null;
}
