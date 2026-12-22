// Homes for sale across Chillicothe: real houses already in the city, each with a garage that suits it.
// Pure (world queries only). Listings never name an owner or a house number, only the street.
//
// Price scale: 1 game dollar is about US$100, anchored on the dealer (the $285 Ferrari Roma is a
// ~$28,500 sports coupe). Job pay is $90–160, so a trailer is two jobs and the executive home with its
// six-bay shop is roughly thirty. Local values for the type (2026): trailer on a lot ~$24k, small ranch
// ~$70–90k, bungalow ~$95k, Victorian ~$165–185k, loft ~$115k, farm on 20 acres ~$295k, executive ~$460k.
import { worldEnv } from './avatar.js';
import { garageSite, siteBuilding, GARAGE_SPECS } from './home-sites.js';
import { canEnter, exteriorAccess } from './interiors.js';
import { designedHome, PLOT_ID, PLANS } from './property.js';

export const HOME_TYPES = Object.freeze({
  trailer: { label: 'Mobile home', interior: 'compact' },
  ranch: { label: 'Ranch', interior: 'ranch' },
  bungalow: { label: 'Craftsman bungalow', interior: 'bungalow' },
  victorian: { label: 'Victorian', interior: 'victorian' },
  farmhouse: { label: 'Farmhouse on acreage', interior: 'farmhouse' },
  loft: { label: 'Downtown loft', interior: 'loft' },
  upscale: { label: 'Executive home', interior: 'upscale' },
  family: { label: 'Two-storey family home', interior: 'family' },
  custom: { label: 'Custom-built home', interior: 'family' },
  house: { label: 'House', interior: 'ranch' },
});

// `near` is where the house stood when this list was made; if the map changes, the nearest house of
// the same form within 120 m takes its place (a missing listing is skipped, never mis-sited).
// `site` is the garage spot found by home-sites.js (centre x, z and door normal); it is re-checked on
// load and searched again if the ground changed.
export const LISTINGS = Object.freeze([
  { building: 948621438, near: [-126, 3019], form: 'mobile', type: 'trailer', price: 240, garage: 'carport', site: [-119.15, 3011.20, 1, 0],
    name: 'Single-wide with carport', beds: 2, baths: 1, sqft: 840, acres: 0.18, built: 1979,
    blurb: 'A tidy single-wide on a shaded corner lot. New skirting, a covered carport and a short walk to the creek.' },
  { building: 1063131046, near: [451, 1783], form: 'ranch', type: 'ranch', price: 690, garage: 'single', site: [457.00, 1792.60, -1, 0],
    name: 'Brick ranch with detached garage', beds: 2, baths: 1, sqft: 1060, acres: 0.21, built: 1961,
    blurb: 'Single-level living with an eat-in kitchen, original hardwood and a one-car garage at the end of the drive.' },
  { building: 362729160, near: [-187, 2268], form: 'ranch', type: 'ranch', price: 780, garage: 'double', site: [-174.97, 2272.15, -0.0047, -1],
    name: 'Ranch with two-car garage', beds: 3, baths: 1, sqft: 1150, acres: 0.24, built: 1968,
    blurb: 'Three bedrooms on a quiet street, a fenced back yard and a two-car garage with a workbench.' },
  { building: 871, near: [265, 1087], form: 'bungalow', type: 'bungalow', price: 880, garage: 'single', site: [275.46, 1087.91, -0.1583, 0.9874],
    name: 'Craftsman bungalow', beds: 2, baths: 1, sqft: 1240, acres: 0.17, built: 1924,
    blurb: 'Tapered porch columns, built-in bookcases and oak floors. One-car garage off the alley-side drive.' },
  { building: 353727776, near: [115, 1656], form: null, type: 'loft', price: 1150, garage: 'single', site: [114.86, 1631.98, 0.0021, -1],
    name: 'Loft above a shop on the square', beds: 1, baths: 1, sqft: 1380, acres: 0, built: 1889,
    blurb: 'Upstairs over a storefront facing the courthouse. Exposed brick, tall windows and a rented garage out back.' },
  { building: 854, near: [364, 1058], form: 'two-storey', type: 'family', price: 1350, garage: 'double', site: [365.24, 1047.00, -0.9968, -0.0799],
    name: 'Two-storey family home', beds: 3, baths: 2, sqft: 1860, acres: 0.26, built: 1976,
    blurb: 'Room for everyone: three bedrooms up, a big kitchen down and a two-car garage.' },
  { building: 587711816, near: [795, 1366], form: null, type: 'victorian', price: 1650, garage: 'double', site: [802.20, 1354.59, -0.8373, -0.5468],
    name: 'Queen Anne Victorian with turret', beds: 4, baths: 2, sqft: 2420, acres: 0.3, built: 1893,
    blurb: 'Corner turret, shingled gables and a parlor fireplace. A carriage-house garage holds two cars.' },
  { building: 479031918, near: [271, 2306], form: null, type: 'victorian', price: 1850, garage: 'double', site: [286.15, 2307.53, -0.0203, 0.9998],
    name: 'Octagon-tower Victorian', beds: 4, baths: 2, sqft: 2680, acres: 0.32, built: 1888,
    blurb: 'A landmark painted lady with an octagonal tower, a round bay and a two-car carriage house.' },
  { building: 159550771, near: [1363, 2926], form: null, type: 'farmhouse', price: 2950, garage: 'shop10', site: [1328.18, 2895.45, 0.9996, -0.0272],
    name: 'Farmhouse on 20 acres', beds: 4, baths: 2, sqft: 2240, acres: 20, built: 1912,
    blurb: 'Open country outside town: a white farmhouse, pasture and a ten-bay machine shed for every truck you own.' },
  { building: 285, near: [-548, -215], form: 'one-and-half', type: 'upscale', price: 4600, garage: 'shop6', site: [-519.61, -221.65, -0.1271, 0.9919],
    name: 'Executive home near the club', beds: 5, baths: 3, sqft: 3900, acres: 1.4, built: 1998,
    blurb: 'Five bedrooms on a big wooded lot by the country club, with a heated six-bay shop for the collection.' },
  // Round two: photo-fitted houses in every part of town.
  { building: 602194617, near: [1259, 1189], form: 'mobile', type: 'trailer', price: 210, garage: 'carport', site: [1251.6107, 1189.016, -0.0159, -0.9999],
    name: 'Metal-sided single-wide', beds: 2, baths: 1, sqft: 760, acres: 0.15, built: 1974,
    blurb: 'An honest first place on the east side: two small bedrooms, a new water heater and a carport out back.' },
  { building: 62962718, near: [792, 2865], form: 'mobile', type: 'trailer', price: 290, garage: 'carport', site: [794.054, 2878.7515, -0.9999, 0.0111],
    name: 'Double-wide with carport', beds: 3, baths: 2, sqft: 1280, acres: 0.3, built: 1996,
    blurb: 'Roomier than it looks, with a primary suite at one end and a carport beside the deck.' },
  { building: 607988104, near: [333, 2475], form: 'ranch', type: 'ranch', price: 540, garage: 'single', site: [331.9746, 2488.4371, 0.9998, 0.0213],
    name: 'Starter ranch', beds: 2, baths: 1, sqft: 840, acres: 0.14, built: 1955,
    blurb: 'Small, bright and easy to keep. A one-car garage sits at the end of the drive.' },
  { building: 513751304, near: [-264, 2491], form: 'bungalow', type: 'bungalow', price: 720, garage: 'single', site: [-242.2544, 2474.0752, -0.9968, 0.0801],
    name: 'White clapboard bungalow', beds: 2, baths: 1, sqft: 1180, acres: 0.22, built: 1938,
    blurb: 'Plaster walls, a deep front room and a detached garage across the side yard.' },
  { building: 700, near: [-675, 801], form: 'bungalow', type: 'bungalow', price: 760, garage: 'single', site: [-677.0183, 789.7644, 0.987, -0.1606],
    name: 'Bungalow with a metal roof', beds: 2, baths: 1, sqft: 1150, acres: 0.4, built: 1946,
    blurb: 'On the west edge of town, with a standing-seam roof, mature trees and a one-car garage.' },
  { building: 46, near: [-252, -1018], form: 'ranch', type: 'ranch', price: 820, garage: 'single', site: [-254.5025, -1029.4535, 0.9605, -0.2782],
    name: 'Blue ranch behind a hedge', beds: 3, baths: 1, sqft: 1250, acres: 0.25, built: 1972,
    blurb: 'Three bedrooms on the south side, a private hedged yard and a garage for one car.' },
  { building: 579879777, near: [55, 3370], form: 'ranch', type: 'ranch', price: 960, garage: 'single', site: [65.3013, 3380.4079, 0.1709, 0.9853],
    name: 'Yellow ranch on the north end', beds: 3, baths: 1, sqft: 1560, acres: 0.35, built: 1966,
    blurb: 'A long, sunny ranch with a big family room and a detached garage by the back door.' },
  { building: 2448182420, near: [2779, 3497], form: 'ranch', type: 'ranch', price: 1180, garage: 'double', site: [2777.4294, 3485.6625, -0.1789, -0.9839],
    name: 'Country ranch with a metal roof', beds: 3, baths: 2, sqft: 1900, acres: 1.1, built: 1984,
    blurb: 'Out past the edge of town on an acre, with a two-car garage and no neighbours in sight.' },
  { building: 728, near: [-26, 848], form: 'one-and-half', type: 'family', price: 1240, garage: 'double', site: [-0.8968, 857.8538, -0.9753, 0.2209],
    name: 'Story-and-a-half Cape Cod', beds: 3, baths: 2, sqft: 1780, acres: 0.28, built: 1950,
    blurb: 'Two bedrooms tucked under the roof, one down, and a two-car garage beside a hedged yard.' },
  { building: 904651729, near: [747, 1918], form: 'two-storey', type: 'family', price: 1250, garage: 'double', site: [775.6621, 1916.8415, -0.0355, -0.9994],
    name: 'Gable-front two-storey', beds: 3, baths: 2, sqft: 1790, acres: 0.24, built: 1908,
    blurb: 'A narrow old house with tall ceilings, a steep stair and a two-car garage off the back lot.' },
  { building: 559, near: [-300, 521], form: 'split-level', type: 'family', price: 1380, garage: 'double', site: [-278.3038, 502.0195, -0.9941, 0.1086],
    name: 'Brick split-level', beds: 3, baths: 2, sqft: 1820, acres: 0.3, built: 1971,
    blurb: 'Half a flight up to the bedrooms, half down to the den, with a bay window and a two-car garage.' },
  { building: 176933146, near: [887, 1097], form: 'two-storey', type: 'family', price: 1580, garage: 'double', site: [900.1519, 1096.9129, -0.0092, -1],
    name: 'American Foursquare', beds: 4, baths: 2, sqft: 2300, acres: 0.33, built: 1922,
    blurb: 'Four square rooms on each floor, sage siding and a two-car garage at the back of a deep lot.' },
  { building: 81888690, near: [1238, -2125], form: 'ranch', type: 'ranch', price: 1950, garage: 'double', site: [1249.5219, -2136.7683, 0.7083, 0.7059],
    name: 'Ranch on five acres', beds: 4, baths: 2, sqft: 2070, acres: 5, built: 1979,
    blurb: 'Room to breathe north of town: a big ranch, open ground and a two-car garage for the trucks.' },
  { building: 65, near: [9, -968], form: 'two-storey', type: 'family', price: 2250, garage: 'double', site: [-0.8189, -955.0236, 0.7171, 0.697],
    name: 'Brick colonial on Adam Drive', beds: 4, baths: 3, sqft: 2990, acres: 0.45, built: 1994,
    blurb: 'A center-hall colonial in a newer neighbourhood, with a formal dining room and a two-car garage.' },
  { building: 200, near: [308, -544], form: 'two-storey', type: 'upscale', price: 5400, garage: 'double', site: [292.5899, -521.1618, -0.9662, -0.258],
    name: 'Historic brick mansion', beds: 6, baths: 4, sqft: 8700, acres: 0.9, built: 1902,
    blurb: 'The grandest house on the market: two full floors of brick, a carriage house for two cars and a fenced lawn.' },
]);

export const listingId = (buildingId) => 'home:' + buildingId;
export const buildingOf = (id) => (typeof id === 'string' && /^home:\d+$/.test(id) ? Number(id.slice(5)) : null);

function centre(poly) {
  let x = 0, z = 0;
  for (const p of poly) { x += p[0]; z += p[1]; }
  return [x / poly.length, z / poly.length];
}

function findBuilding(course, entry) {
  const exact = course.buildings.find((b) => b.id === entry.building);
  if (exact && Math.hypot(...centre(exact.poly).map((v, i) => v - entry.near[i])) < 60) return exact;
  if (!entry.form) return null;
  let best = null, bestD = 120;
  for (const b of course.buildings) {
    if (b.kind !== 'house' || b.style?.form !== entry.form || b.name || b.venue) continue;
    const d = Math.hypot(...centre(b.poly).map((v, i) => v - entry.near[i]));
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

/** Street name (no number) nearest a point. */
export function streetNear(course, x, z) {
  let best = null, bestD = 70;
  for (const road of course.roads ?? []) {
    if (!road.name || road.kind === 'service' || !(road.pts?.length > 1)) continue;
    for (let i = 1; i < road.pts.length; i++) {
      const a = road.pts[i - 1], b = road.pts[i];
      if (Math.abs(a[0] - x) > 200 && Math.abs(b[0] - x) > 200) continue;
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
      if (d < bestD) { bestD = d; best = road.name; }
    }
  }
  // Livingston County roads are signed LIV 238 and so on; a listing says County Road 238.
  const county = /^liv\s*(\d+)$/i.exec(best ?? '');
  return county ? 'County Road ' + county[1] : best ?? 'Chillicothe';
}

/**
 * Resolve the listings against the loaded city and place their garages. Adds the garages' collision
 * covers to course.buildings (once) and returns {listings, sites}. `extra` adds owned homes that are
 * not on the market (the custom Adam Drive build, older purchases).
 */
export function resolveHomes(world, { extra = [], env = worldEnv(world) } = {}) {
  const course = world.course;
  const sites = [];
  const listings = [];
  const used = new Set();
  const add = (entry, b, owned) => {
    if (!b || used.has(b.id)) return;
    if (owned) b.ownedHome = true; // place-rooms.js, interiors.js: whatever the building is to others, an older purchase stays this player's home
    const access = exteriorAccess(b, env);
    if (!access || !canEnter(world, b) || world.safeZoneAt?.(access[0], access[1])) return;
    used.add(b.id);
    const id = listingId(b.id);
    let site = null;
    if (entry.garage) {
      try { site = garageSite(world, env, b, entry.garage, sites, entry.building === b.id ? entry.site : null); } catch { site = null; }
      if (!site && entry.garage !== 'carport' && entry.garage !== 'single') {
        try { site = garageSite(world, env, b, entry.garage === 'shop10' ? 'shop6' : 'single', sites); } catch { site = null; }
      }
      if (site) { site.home = id; sites.push(site); }
    }
    const spec = site ? GARAGE_SPECS[site.spec] : null;
    listings.push({
      id, buildingId: b.id, building: b, type: entry.type, typeLabel: HOME_TYPES[entry.type]?.label ?? 'House',
      name: entry.name, street: streetNear(course, access[0], access[1]), price: entry.price ?? 0,
      beds: entry.beds ?? 2, baths: entry.baths ?? 1, sqft: entry.sqft ?? 1000, acres: entry.acres ?? 0.2,
      built: entry.built ?? 1960, blurb: entry.blurb ?? '', market: !owned,
      garage: spec ? { kind: spec.kind, bays: spec.bays, label: spec.label } : { kind: 'none', bays: 0, label: 'Street parking' },
      door: access, pos: [access[0], access[1]], site,
    });
  };
  for (const entry of LISTINGS) add(entry, findBuilding(course, entry), false);
  for (const entry of extra) add(entry, course.buildings.find((b) => b.id === entry.building), true);
  // Garages are open covers: add them after the city view has its building list.
  let index = 0;
  for (const site of sites) {
    if (GARAGE_SPECS[site.spec].kind === 'stall') continue;
    const cover = siteBuilding(site, index++);
    if (!course.buildings.some((b) => b.id === cover.id)) course.buildings.push(cover);
  }
  world._buildingIndex = null;
  listings.sort((a, b) => a.price - b.price || a.buildingId - b.buildingId);
  return { listings, sites };
}

/** Owned homes that are not on the market: the custom Adam Drive build and earlier $90 purchases. */
export function extraHomes(property) {
  const out = [];
  if (property?.plan && designedHome(property.plan)) {
    const plan = PLANS[property.plan[0]];
    out.push({ building: PLOT_ID, type: 'custom', price: 0, garage: 'double', name: 'Your Adam Drive ' + plan.name.toLowerCase(),
      beds: plan.form === 'two-storey' ? 3 : 2, baths: plan.form === 'two-storey' ? 2 : 1, sqft: Math.round(plan.width * plan.depth * (plan.form === 'two-storey' ? 2 : 1) * 10.76),
      acres: 0.25, built: 2026, blurb: 'The house you designed and built.' });
  }
  for (const id of property?.homes ?? []) {
    if (LISTINGS.some((l) => l.building === id)) continue;
    out.push({ building: id, type: 'house', price: 90, garage: null, name: 'Your house', beds: 2, baths: 1, sqft: 1000, acres: 0.2, built: 1960,
      blurb: 'A house you bought through Homes & land.' });
  }
  return out;
}

/**
 * The city.js hook: place every home and garage before the game builds its collision indexes.
 * Never throws; on any failure the city simply has no home garages.
 */
export function addHomeSites(world, property) {
  try {
    world.homes = resolveHomes(world, { extra: extraHomes(property) });
  } catch (error) {
    console.warn('Home garages unavailable', error);
    world.homes = { listings: [], sites: [] };
  }
  return world.homes;
}
