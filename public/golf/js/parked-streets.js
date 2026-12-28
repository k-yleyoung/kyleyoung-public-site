// Parked cars beyond the surveyed bays, as many and of the same kinds as 271 street photos of 2025 and 2026 show from the
// same places (591 vehicles within 45 m; R/local/next/cars/park has the count): on the drives and beside the houses
// (driveway-parking.js), in marked and painted stalls, along the aisles and edges of the lots of shops, plants, flats and
// other destinations, in the downtown kerb stalls (kerb-parking.js) and at the kerb of residential streets. Campers, boats
// and trailers are fixtures (yard-vehicles.js).
//
// Placement is pure and seeded by ids, so every player sees the same cars. Lot cars stand only on
// paving clear of every street's carriageway and sidewalk (so never in a traffic lane or on a
// sidewalk) and of building doors; every car keeps clear of hydrants, poles, signs and mailboxes,
// junctions, the EMS bay, the fire and police stations, street job stops and the spawn point.
//
// Downtown stalls lie outside both traffic lanes. A residential street is 7 m wide with two lanes, so a car at
// its kerb does stand in a lane, as in the photos (32 in 110 views of houses): never two abreast,
// clear of driveways, and traffic.js setKerbCars tells the drivers to ease round them.
//
// Cost: a parked car stays dormant (out of roam.vehicles, no per-frame work) until the player comes
// within WAKE metres (just past vehicles-view.js's mid-detail radius), when it becomes an ordinary
// vehicle (stealable, destructible, saved by id); an untouched one goes dormant again beyond SLEEP.
// Dormant cars within DRAW are drawn by four instanced batches (a fifth where a truck stands), listed again only when the player has moved
// CELL/2 or a car changed state, and filled each frame with those that can be in the picture (view-cull.js). Looking a car up by id (network claims, saves) wakes it.
import { DEALER_ROWS } from './dealer-rows.js';
import * as THREE from 'three';
import { SURFACE } from './config.js';
import { bodiesOverlap, bodyFree, buckets, carHouse, drivewayParking, homeParkingIndex, openAlong, SERVICE_LANES, streetClearance } from './driveway-parking.js';
export { bodiesOverlap, streetClearance };
import { EMS, cumulative, pointAt, project } from './ems-core.js';
import { newVehicle, vehicleSpec, vehicleStep, VEHICLES } from './vehicle.js';
import { localModel } from './vehicle-variants.js';
import { simplify } from './mesh-simplify.js';
import { M, Mesher, vehicleGeometry, vehicleWheelMounts } from './vehicles-view.js';
import { shadeOutdoorInstances } from './canopy-shadows.js';
import { insideSite } from './home-sites.js';
import { frontOf, resolveStyle } from './houses.js';
import { FOOT_FEATURES } from './peds.js';
import { surveyedSidewalk } from './sidewalk-survey.js';
import { streetJobPoints } from './street-job-plans.js';

export const WAKE = 70;
export const SLEEP = 100;
export const DRAW = 460;
/** Beyond this (m) every kind shares one plain shape without a shadow: a car is about 25 pixels wide there. */
export const PLAIN = 180;
/** Cars this near wake at once; the rest of WAKE a few per frame, nearest first, so a full lot costs no hitch. */
export const WAKE_NOW = 32;
export const WAKE_BATCH = 2;
const CELL = 64;

/** Walks under the canopies of the South Washington shopping centre (6294, 5687): cars stand before them, never on them. [x0, z0, x1, z1] */
export const SHOP_WALKS = [[107, 3057, 166, 3063.2], [152, 3072, 158, 3109.5], [152, 3108, 158, 3139], [155, 3138, 162, 3171], [156, 3170, 162.5, 3204]];
const onShopWalk = (x, z) => SHOP_WALKS.some(([a, b, c, d]) => x > a && z > b && x < c && z < d);

/**
 * Share of a destination's stalls taken by day, by building kind, set so that the game shows as many vehicles as 271 street
 * photos of 2025 and 2026 do from the same places (R/local/next/cars/park counts them): 178 round shops, 91 at plants,
 * 40 at flats, 19 at public buildings, 11 at schools.
 */
export const LOT_SHARE = Object.freeze({ commercial: .33, church: .16, school: .05, civic: .34, hospital: .45, apartments: .76, industrial: .34, pavilion: .45 });
// Traced forecourts give shops and plants more usable stalls. Keep the old layout so an empty
// stall cannot be taken by a later aisle or edge car. Apply the lower occupancy only in park().
const LAYOUT_SHARE = { ...LOT_SHARE, commercial: .38, industrial: .38 };
const MOST_SHARE = Math.max(...Object.values(LAYOUT_SHARE));
/**
 * Lots the street photos show emptier than their kind (building id, share taken; the photo in R/local/r5/photo-index.json), lowest first:
 * self-storage rows, yards that keep machines and trailers, and shops with their goods on the lot.
 */
export const LOT_SHARES = new Map([
  // Self-storage rows: nobody parked between the doors.
  [428917596, 0], [823001474, 0], // 5950, July 2023
  [518291269, 0], [703024851, 0], [820912169, 0], // 1359, 1360 and 5895, June 2026
  [748493050, 0], // 0241, May 2026
  [147519094, 0], // 4536, July 2023
  [810000032, .02], [121910722, .04], // 1815, May 2026: one car
  // Yards and lots that stand open.
  [1055636405, 0], [1060487875, 0], // 1543, May 2026
  [812593149, 0], [894444114, 0], [-2112124, 0], // 0417, June 2026
  [582832985, .04], [794225726, .07], // 5306, May 2026: a dump truck, and two pickups behind
  [1066146741, .06], // 1763, June 2026: one pickup
  [849606175, .1], // 5949, June 2026: mowers in the rows, a lorry behind
  [773644965, .12], // 4770, May 2026: one pickup
]);
/** First save id of lot cars: below the driveway range (park:1000000 + house id) that car-theft-play.js reads as a drive. */
export const LOT_ID = 700000;
const LOT_SLOTS = 60;
/** First save id of the cars for sale in the dealers' rows (dealer-rows.js): 200 places a dealer, between the kerb cars and the marked stalls. */
export const SALES_ID = 680000;
/** First save id of the downtown kerb stalls (100 per kerb of kerb-parking.js) and of cars at a house's kerb. */
export const KERB_ID = 600000;
export const HOME_KERB_ID = 610000;
/** Share of houses with a car at the kerb where the street has room for one (32 such cars in 110 photos of 2025 and 2026 that face a house). */
export const HOME_KERB_SHARE = .46;
/** What stands where, by the counts of the same photos; 'kind:model' asks for one road model (vehicle-variants.js). */
const mix = (list) => Object.freeze(Object.entries(list).flatMap(([name, n]) => Array(n).fill(name)));
// Models not named here are those of the part of town (vehicle-variants.js localModel): vans come with the pickups.
const LOT_KINDS = mix({ car: 16, 'car:sedan2000': 1, suv: 7, pickup: 6, truck: 1, coupe: 1 });
const PLANT_KINDS = mix({ car: 10, 'car:sedan2000': 1, suv: 5, pickup: 10, 'pickup:service': 2, 'pickup:flatbed': 1, truck: 3 });
const KERB_KINDS = mix({ car: 14, 'car:sedan2000': 1, suv: 10, pickup: 6, coupe: 1 });
const pick = (kinds, seed) => { const [kind, variant = null] = kinds[(seed >>> 10) % kinds.length].split(':'); return { kind, variant }; };
const PAINTS = [0xf2eee5, 0xbcc3c8, 0x314454, 0x296179, 0x8a3126, 0xc2bbb0, 0x282a2e, 0x415749, 0x772836, 0xe5e4df, 0x5b6168, 0x78909d, 0x9a9da0, 0x1f2c45];
/** Work trucks are mostly white. */
const TRUCK_PAINTS = [0xf0efe9, 0xf0efe9, 0xe8e6de, 0xdfe0df, 0x9a9da0, 0x314454];
const STATION_BUILDINGS = [104748739, 87529062]; // fire station, police department
export const KEEP_CLEAR = 18;
export const JUNCTION_CLEAR = 6;
export const DOOR_CLEAR = 4;

function hash(n) {
  const a = Math.imul(n | 0, 0x9e3779b1);
  return Math.imul(a ^ (a >>> 16), 0x85ebca6b) >>> 0;
}

/** Paving this shallow (m) from a street's edge to a wall is a sidewalk, not a lot. */
export const FRONT_STRIP = 9;

/** A test for the strip of paving between a building and the street it fronts, as along the downtown shops. */
export function sidewalkStrip(world, roads) {
  const grid = buckets(40);
  for (const r of roads) {
    if (r.kind === 'service' || r.kind === 'track') continue;
    const reach = r.width / 2 + FRONT_STRIP;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1];
      grid.add(Math.min(ax, bx) - reach, Math.min(az, bz) - reach, Math.max(ax, bx) + reach, Math.max(az, bz) + reach, [ax, az, bx, bz, r.width / 2]);
    }
  }
  return (x, z) => {
    for (const [ax, az, bx, bz, half] of grid.at(x, z)) {
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const ox = x - ax - t * dx, oz = z - az - t * dz, far = Math.hypot(ox, oz), edge = far - half;
      if (edge > FRONT_STRIP || far < 0.1) continue;
      for (let d = 0.5; d <= FRONT_STRIP - edge; d += 0.5) if (world.buildingAt(x + ox / far * d, z + oz / far * d)) return true;
    }
    return false;
  };
}

/** Street fixtures (streetkit.js planStreets items) and the room a parked car's body leaves round each (m). */
export const FIXTURE_CLEAR = Object.freeze({ hydrant: 3, pole: 0.7, 'steel-pole': 0.7, light: 0.7, signal: 0.7, 'road-sign': 0.7,
  stop: 0.7, 'stop-fixture': 0.7, mailbox: 0.5, 'storm-inlet': 0.7, 'school-crossing-sign': 0.7, 'crosswalk-ramp': 1 });

/** Distance (m) from a point to a parked car's body. */
export function bodyDistance(v, x, z) {
  const spec = VEHICLES[v.kind], c = Math.cos(v.heading), s = Math.sin(v.heading), dx = x - v.x, dz = z - v.z;
  const u = c * dx + s * dz, f = s * dx - c * dz;
  return Math.hypot(Math.max(0, Math.abs(u) - spec.width / 2), Math.max(0, Math.abs(f) - spec.length / 2));
}

/**
 * A test for parked cars: the body keeps clear of the hydrants, poles, signs and mailboxes the world
 * view plans (streetItems: a Map of tiles to items, or an array), JUNCTION_CLEAR of every junction and
 * KEEP_CLEAR of the EMS bay, the fire and police stations, the spawn point and street job stops.
 */
export function parkingClearance(course, streetItems) {
  const grid = buckets(16);
  for (const it of streetItems instanceof Map ? [...streetItems.values()].flat() : streetItems ?? []) {
    const clear = FIXTURE_CLEAR[it?.type];
    if (clear && Number.isFinite(it.x) && Number.isFinite(it.z)) grid.add(it.x, it.z, it.x, it.z, [it.x, it.z, clear]);
  }
  for (const j of course.junctions ?? []) {
    if (Array.isArray(j) && Number.isFinite(j[0])) grid.add(j[0], j[1], j[0], j[1], [j[0], j[1], JUNCTION_CLEAR]);
  }
  const points = keyPoints(course);
  return (v) => {
    for (const [x, z, clear] of grid.around(v.x, v.z, 10)) if (bodyDistance(v, x, z) < clear) return false;
    // No body reaches 12 m from its middle, so most points are out of the question at a glance.
    return points.every(([x, z]) => Math.abs(x - v.x) > KEEP_CLEAR + 12 || Math.abs(z - v.z) > KEEP_CLEAR + 12 || bodyDistance(v, x, z) >= KEEP_CLEAR);
  };
}

/** The EMS bay, the fire and police stations, the spawn point and street job stops. */
export function keyPoints(course) {
  return [...streetJobPoints(), [...EMS.bay], course.spawn?.pos ?? [160, 215],
    // A station without a surveyed door keeps every corner clear: its apparatus bays face the street.
    ...(course.buildings ?? []).filter(b => STATION_BUILDINGS.includes(b.id)).flatMap(b => (Array.isArray(b.door) ? [b.door] : b.poly ?? []).map(p => [p[0], p[1]]))];
}

/** Points no parked car may stand near: doors, the EMS bay, stations, job stops and the spawn point. */
function keepClear(course) {
  const spots = buckets(16), add = ([x, z], room) => spots.add(x - room, z - room, x + room, z + room, [x, z, room]);
  for (const b of course.buildings ?? []) {
    if (Array.isArray(b.door) && Number.isFinite(b.door[0])) add(b.door, DOOR_CLEAR);
  }
  for (const p of keyPoints(course)) add(p, KEEP_CLEAR);
  return (x, z) => {
    for (const [px, pz, room] of spots.at(x, z)) if (Math.hypot(px - x, pz - z) < room) return false;
    return true;
  };
}

const FOOTPRINT = [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1], [0, -1], [0, 1], [-1, 0], [1, 0]];

/** Whether a car of `kind` at x, z with `heading` stands on clear, level lot paving; `rim`: its edges may hang over the lot's rim. */
function lotFits(world, env, clear, room, kind, x, z, heading, rim = false) {
  const spec = VEHICLES[kind];
  const c = Math.cos(heading), s = Math.sin(heading);
  // The cheap questions of every point first: most stalls of the grid fail one of them.
  for (const dear of [false, true]) {
    if (dear && openAlong(env, { x, z, heading }, -spec.length / 2 - 0.6, spec.length / 2 + 0.6, spec.width / 2 + 0.55)) env = null;
    if (dear && env && !bodyFree(env, { kind, x, z, heading })) return false;
    const y = dear ? world.heightAt(x, z) : 0;
    for (const [side, end] of FOOTPRINT) {
      const u = side * (spec.width / 2 + 0.25), f = end * (spec.length / 2 + 0.3);
      const px = x + c * u + s * f, pz = z + s * u - c * f;
      if (dear) {
        if (env?.blocked(px, pz, 0.3) || Math.abs(world.heightAt(px, pz) - y) > 0.35) return false;
        continue;
      }
      if (room(px, pz) < 0 || !clear(px, pz)) return false;
      const surface = world.streetSurfaceAt(px, pz);
      if (surface !== SURFACE.ROAD && surface !== SURFACE.PATH && !(rim && (side || end) && surface <= SURFACE.FAIRWAY)) return false;
    }
  }
  return true;
}

/** First save id of cars in the surveyed marked lots (course.parkingMarkings): 400 stalls per lot. */
export const MARKED_ID = 690000;
/** The number the stalls painted on photographed lots go by, after those of course.parkingMarkings. */
const PAINTED_LOT = 10;
/** Share of marked stalls taken: the 2026 captures of Simpson Park's lot show it nearly full. */
export const MARKED_SHARE = .6;

/**
 * Stalls of the surveyed marked lots and of those with painted lines: each pair of neighbouring parallel stall lines 2.3-3.5 m apart
 * bounds one stall, a line longer than 8 m two back to back. { lot, n, x, z, heading } in a stable order.
 */
export function markedStalls(course) {
  const out = [];
  const lots = (course.parkingMarkings ?? []).slice(0, PAINTED_LOT).map(lot => lot?.lines ?? []);
  // The lines drawn on lots from photos are thin four-cornered pieces of paving: a line from the middle of one short side
  // to the middle of the other.
  lots[PAINTED_LOT] = (course.features?.surveyedPavement ?? []).filter(p => p.material === 'stall-paint' && p.poly?.length === 4).map(({ poly: [a, b, c, d] }) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) > Math.hypot(c[0] - b[0], c[1] - b[1]);
    return long ? [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2, (b[0] + c[0]) / 2, (b[1] + c[1]) / 2] : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (c[0] + d[0]) / 2, (c[1] + d[1]) / 2];
  });
  lots.forEach((lines, li) => {
    const pieces = [];
    for (const line of lines) {
      if (!Array.isArray(line) || line.length < 4 || !line.every(Number.isFinite)) continue;
      const [ax, az, bx, bz] = line, len = Math.hypot(bx - ax, bz - az);
      if (len < 2 || len > 14) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len, parts = len > 8 ? 2 : 1;
      for (let k = 0; k < parts; k++) {
        const t = (k + 0.5) / parts;
        pieces.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx, dz, len: len / parts });
      }
    }
    let n = 0;
    for (const p of pieces) {
      let best = null;
      for (const q of pieces) {
        if (q === p || Math.abs(p.dx * q.dx + p.dz * q.dz) < 0.97) continue;
        const ox = q.x - p.x, oz = q.z - p.z;
        const across = ox * -p.dz + oz * p.dx, along = ox * p.dx + oz * p.dz;
        if (across < 2.3 || across > 3.5 || Math.abs(along) > 1.2) continue;
        if (!best || across < best.across) best = { q, across };
      }
      if (!best || p.len < 4.2 || n >= (li === PAINTED_LOT ? 5600 : 400)) continue;
      out.push({ lot: li, n: n++, x: (p.x + best.q.x) / 2, z: (p.z + best.q.z) / 2, heading: Math.atan2(p.dx, -p.dz) });
    }
  });
  return out;
}

/** Destination buildings with a car park, in a stable order (their ids index the lot cars' save ids). */
export function lotDestinations(course) {
  return (course.buildings ?? []).filter(b => LOT_SHARE[b.kind] && Number.isInteger(b.id) && b.poly?.length >= 3)
    .sort((a, b) => a.id - b.id);
}

/** First save id of cars along the edge of a paved lot: EDGE_SLOTS for each of the first EDGE_LOTS pieces of paving. */
export const EDGE_ID = 800000;
const EDGE_SLOTS = 24, EDGE_LOTS = 6600;
/** First save id of cars beside the aisles of a lot, AISLE_SLOTS for each service road. */
export const AISLE_ID = 960000;
const AISLE_SLOTS = 40;
/** A piece of paving smaller than this (m²) is a drive, a walk or a pad. */
const LOT_AREA = 45;
/** A lot belongs to the nearest destination within this many metres of its walls. */
const LOT_REACH = 32;

/**
 * Cars in the dealers' rows and in the marked and painted stalls, then in the lots round destination buildings, taken by the building kind's share:
 * stalls 2.8 m wide in double rows 5.5 m deep with 7 m aisles, laid out square to the building's longest wall in front of,
 * behind and beside it, then along the lots' aisles, and nose to the edge of the paved lots near it, kept where the paving, the streets and the doors allow.
 * `taken`: vehicles already placed ({x, z, heading, kind}), whose bodies stay 0.8 m away.
 * `shares`: the lots emptier than their kind. Their other stalls are planned as before and stay empty, so no car elsewhere moves.
 */
export function lotParking(world, env, taken = [], shares = LOT_SHARES) {
  const course = world.course;
  if (!course?.outerEastAtlas || !world.streetSurfaceAt || !env) return [];
  const room = streetClearance((course.roads ?? []).filter(r => !['footway', 'path', 'steps', 'cycleway'].includes(r.kind)));
  const strip = sidewalkStrip(world, (course.roads ?? []).filter(r => !['footway', 'path', 'steps', 'cycleway'].includes(r.kind)));
  const clear = keepClear(course);
  const placed = buckets(16), ways = buckets(16);
  for (const v of taken) placed.add(v.x, v.z, v.x, v.z, v);
  const meets = (grid, car, gap) => grid.some(car.x, car.z, 8, u => Math.abs(u.x - car.x) < 13 && Math.abs(u.z - car.z) < 13 && bodiesOverlap(u, car, gap ?? (u.lot ? 0.4 : 0.8)));
  const out = [];
  const paved = (x, z) => { const s = world.streetSurfaceAt(x, z); return s === SURFACE.PATH || s === SURFACE.ROAD; };
  /** The first of a stall's vehicles that fits there; `stand` gives its place. A truck needs more room than most stalls have. */
  const park = (id, seed, kinds, stand, owner) => {
    const first = pick(kinds, seed);
    for (const { kind, variant } of first.kind === 'truck' ? [first, { kind: 'pickup', variant: 'service' }] : [first]) {
      const { x, z, heading } = stand(kind), car = { x, z, heading, kind, lot: true };
      // Most stalls of the grid fall on lawn and fail at once.
      if (!paved(x, z) || meets(placed, car) || meets(ways, car, 0) || !lotFits(world, env, clear, room, kind, x, z, heading) || id >= LOT_ID && strip(x, z) || onShopWalk(x, z)) continue;
      const occupancy = shares.get(owner?.id) ?? LOT_SHARE[owner?.kind] ?? 1;
      if ((seed & 1023) < occupancy * 1024) out.push(newVehicle(kind, [x, z], heading, { id: 'park:' + id, colour: kind === 'truck' ? TRUCK_PAINTS[(seed >>> 4) % TRUCK_PAINTS.length] : PAINTS[(seed >>> 4) % PAINTS.length], variant: variant ?? localModel(kind, x, z, id) }));
      placed.add(x, z, x, z, car);
      return car;
    }
    return null;
  };
  // Dealers first: their rows are known, and the stalls guessed round other buildings keep clear of them.
  const dealers = new Set();
  const crowded = (car) => placed.some(car.x, car.z, 8, u => Math.abs(u.x - car.x) < 13 && Math.abs(u.z - car.z) < 13 && bodiesOverlap(u, car, u.lot ? 0.3 : 0.8)); // cars for sale stand close
  DEALER_ROWS.forEach(([building, rows], k) => {
    if (!course.buildings?.some(b => b.id === building)) return;
    dealers.add(building);
    let n = 0;
    for (const [x0, z0, x1, z1, count, degrees] of rows) for (let i = 0; i < count; i++) {
      const id = SALES_ID + k * 200 + n++, seed = hash(id), t = count > 1 ? i / (count - 1) : 0;
      const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, first = pick(LOT_KINDS, seed);
      const { kind, variant } = first.kind === 'truck' ? { kind: 'pickup', variant: null } : first; // no box trucks for sale
      const heading = degrees * Math.PI / 180 + (seed & 0x100000 ? Math.PI : 0), car = { x, z, heading, kind, lot: true };
      if (crowded(car) || !lotFits(world, env, clear, room, kind, x, z, heading, true)) continue;
      out.push(newVehicle(kind, [x, z], heading, { id: 'park:' + id, colour: PAINTS[(seed >>> 4) % PAINTS.length], variant: variant ?? localModel(kind, x, z, id) }));
      placed.add(x, z, x, z, car);
    }
  });
  const stalls = markedStalls(course);
  for (const stall of stalls) {
    const id = MARKED_ID + stall.lot * 400 + stall.n;
    const seed = hash(id);
    if ((seed & 1023) < MARKED_SHARE * 1024) park(id, seed, LOT_KINDS, () => ({ x: stall.x, z: stall.z, heading: stall.heading + (seed & 0x100000 ? Math.PI : 0) }));
  }
  // An empty stall stays empty: nobody parks across its lines.
  for (const { x, z, heading } of stalls) if (!meets(placed, { x, z, heading, kind: 'car' }, 0)) placed.add(x, z, x, z, { x, z, heading, kind: 'car', lot: true });
  lotDestinations(course).forEach((b, index) => {
    if (dealers.has(b.id)) return;
    const share = LAYOUT_SHARE[b.kind], kinds = b.kind === 'industrial' ? PLANT_KINDS : LOT_KINDS;
    // The longest wall sets the lot's grid.
    let ux = 1, uz = 0, best = 0;
    for (let i = 0; i < b.poly.length; i++) {
      const [ax, az] = b.poly[i], [bx, bz] = b.poly[(i + 1) % b.poly.length];
      const len = Math.hypot(bx - ax, bz - az);
      if (len > best) { best = len; ux = (bx - ax) / len; uz = (bz - az) / len; }
    }
    const vx = -uz, vz = ux;
    const us = b.poly.map(([x, z]) => x * ux + z * uz), vs = b.poly.map(([x, z]) => x * vx + z * vz);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    const rows = [1.2 + 2.75, 1.2 + 2.75 + 5.5, 1.2 + 2.75 + 18, 1.2 + 2.75 + 23.5];
    let slot = 0;
    const tryStall = (a, d, along) => {
      // a: position along the wall's axis; d: depth axis. along: true when the car's length runs along u.
      const n = slot++;
      if (n >= LOT_SLOTS) return;
      const id = LOT_ID + index * LOT_SLOTS + n;
      const seed = hash(id);
      if ((seed & 1023) >= share * 1024) return;
      const x = a * ux + d * vx, z = a * uz + d * vz;
      // Nose in or backed in; the car's forward is (sin h, -cos h).
      const [fx, fz] = along ? [ux, uz] : [vx, vz];
      const flip = seed & 0x100000 ? 1 : -1;
      const heading = Math.atan2(fx * flip, -fz * flip);
      park(id, seed, kinds, () => ({ x, z, heading }), b);
    };
    // Front and back: cars square to the long wall, stalls along it.
    for (const side of [1, -1]) {
      for (const r of rows) {
        const d = side > 0 ? v1 + r : v0 - r;
        for (let a = u0 - 6; a <= u1 + 6; a += 2.8) tryStall(a, d, false);
      }
    }
    // Ends: cars square to the end walls.
    for (const side of [1, -1]) {
      for (const r of rows.slice(0, 2)) {
        const a = side > 0 ? u1 + r : u0 - r;
        for (let d = v0; d <= v1; d += 2.8) tryStall(a, d, true);
      }
    }
  });
  edgeParking(course, world, env, { paved, strip, park, ways, dealers, blocked: (car) => meets(placed, car, 0) });
  return out;
}

/** Cars nose to the edge of the paved lots near destination buildings, each with an open way behind it. */
function edgeParking(course, world, env, { paved, strip, park, ways, dealers, blocked }) {
  const owners = buckets(40);
  for (const b of course.buildings ?? []) {
    if (!LOT_SHARE[b.kind] && b.kind !== 'house' || !(b.poly?.length >= 3)) continue;
    const xs = b.poly.map(p => p[0]), zs = b.poly.map(p => p[1]), box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    owners.add(box[0] - LOT_REACH, box[1] - LOT_REACH, box[2] + LOT_REACH, box[3] + LOT_REACH, { b, box });
  }
  const ownerOf = (x, z) => {
    let best = null, near = LOT_REACH;
    for (const o of owners.at(x, z)) {
      const d = Math.hypot(Math.max(o.box[0] - x, 0, x - o.box[2]), Math.max(o.box[1] - z, 0, z - o.box[3]));
      if (d < near) { near = d; best = o.b; }
    }
    return best && dealers.has(best.id) ? null : best; // a dealer's cars all stand in the dealer's rows
  };
  const lots = (course.features?.surveyedPavement ?? []).slice(0, EDGE_LOTS).map((p, i) => [i, /^(asphalt|concrete|gravel)$/.test(p.material) ? p.poly : null]);
  (course.features?.parking ?? []).slice(0, 60).forEach((poly, i) => lots.push([EDGE_LOTS + i, poly]));
  const aisles = (course.roads ?? []).filter(r => r.kind === 'service' && r.pts?.length > 1).sort((a, b) => a.id - b.id || a.pts[0][0] - b.pts[0][0] || a.pts[0][1] - b.pts[0][1]).slice(0, 990);
  aisles.forEach((road, index) => {
    let slot = 0;
    for (let i = 0; i + 1 < road.pts.length; i++) {
      const [ax, az] = road.pts[i], [bx, bz] = road.pts[i + 1], len = Math.hypot(bx - ax, bz - az), count = Math.floor(len / 2.8);
      const ux = (bx - ax) / len, uz = (bz - az) / len;
      for (const side of [1, -1]) for (let k = 0; k < count && slot < AISLE_SLOTS; k++) {
        const nx = -uz * side, nz = ux * side, at = len / 2 + (k - (count - 1) / 2) * 2.8, x = ax + ux * at, z = az + uz * at, edge = Math.max(road.width / 2 + .6, SERVICE_LANES) + .4;
        if (!paved(x + nx * (edge + 2.4), z + nz * (edge + 2.4))) continue;
        const id = AISLE_ID + index * AISLE_SLOTS + slot++, seed = hash(id), owner = ownerOf(x, z), share = LAYOUT_SHARE[owner?.kind];
        if (!share || (seed & 1023) >= share * 1024 || strip(x + nx * (edge + 2.4), z + nz * (edge + 2.4))) continue;
        park(id, seed, owner.kind === 'industrial' ? PLANT_KINDS : LOT_KINDS, (kind) => {
          const d = edge + VEHICLES[kind].length / 2, flip = seed & 0x300000 ? 1 : -1;
          return { x: x + nx * d, z: z + nz * d, heading: Math.atan2(nx * flip, -nz * flip) };
        }, owner);
      }
    }
  });
  for (const [index, poly] of lots) {
    if (!(poly?.length >= 3)) continue;
    let area = 0;
    for (let i = 0; i < poly.length; i++) { const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length]; area += ax * bz - az * bx; }
    if (Math.abs(area) / 2 < LOT_AREA) continue;
    let slot = 0;
    for (let i = 0; i < poly.length && slot < EDGE_SLOTS; i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length], len = Math.hypot(bx - ax, bz - az), count = Math.floor((len - .6) / 2.8);
      if (count < 1) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len, inward = area > 0 ? 1 : -1, nx = -uz * inward, nz = ux * inward;
      for (let k = 0; k < count && slot < EDGE_SLOTS; k++) {
        const at = len / 2 + (k - (count - 1) / 2) * 2.8, ex = ax + ux * at, ez = az + uz * at, id = EDGE_ID + index * EDGE_SLOTS + slot++, seed = hash(id);
        if ((seed & 1023) >= MOST_SHARE * 1024) continue;
        const owner = ownerOf(ex, ez), share = LAYOUT_SHARE[owner?.kind];
        // A joint with more paving is no edge.
        if (!share || (seed & 1023) >= share * 1024 || paved(ex - nx * .7, ez - nz * .7) || strip(ex, ez)) continue;
        const way = (kind) => { const d = .45 + VEHICLES[kind].length + 3; return { x: ex + nx * d, z: ez + nz * d, heading: Math.atan2(nx, -nz), kind: 'car' }; };
        const open = (w) => [-2, 0, 2].every(t => paved(w.x + nx * t, w.z + nz * t)) && !blocked(w) && [-2, 0, 2].every(t => !env.blocked(w.x + nx * t, w.z + nz * t, .9));
        if (!open(way('car'))) continue;
        const car = park(id, seed, owner.kind === 'industrial' ? PLANT_KINDS : LOT_KINDS, (kind) => {
          const d = .45 + VEHICLES[kind].length / 2, flip = seed & 0x300000 ? -1 : 1; // three in four nose to the edge
          return { x: ex + nx * d, z: ez + nz * d, heading: Math.atan2(nx * flip, -nz * flip) };
        }, owner);
        if (car) { const w = way(car.kind); ways.add(w.x, w.z, w.x, w.z, w); }
      }
    }
  }
}

/** Room (m) from a stall's kerb line to a parallel car's side, and from the carriageway to an angled car's tail. */
const KERB_GAP = .2;
const TAIL_GAP = .28;

/** Half of a car's extent (m) across the street when it stands at `turn` radians to it. */
const halfAcross = (kind, turn) => (Math.abs(Math.sin(turn)) * VEHICLES[kind].length + Math.abs(Math.cos(turn)) * VEHICLES[kind].width) / 2;

/** Room (m) between a kerb car and the line people walk along: the crowd gives a parked car .34 m (sidewalk-life.js). */
export const WALK_ROOM = .4;

/** A test for kerb cars: WALK_ROOM of every mapped walk and crossing (the lines peds.js sends people along). */
function clearOfWalks(course) {
  const near = buckets(16), dots = buckets(16);
  for (const s of course.kerbStalls) near.add(s.x - 8, s.z - 8, s.x + 8, s.z + 8, true);
  const walks = FOOT_FEATURES.flatMap((name) => course.features?.[name] ?? []);
  for (const r of course.roads) for (const side of ['left', 'right']) walks.push(surveyedSidewalk(r, side)?.pts ?? []);
  for (const line of walks) {
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, az] = line[i], dx = line[i + 1][0] - ax, dz = line[i + 1][1] - az, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .4));
      for (let k = 0; k <= n; k++) {
        const x = ax + dx * k / n, z = az + dz * k / n;
        if (near.at(x, z).length) dots.add(x, z, x, z, [x, z]);
      }
    }
  }
  return (v) => { for (const [x, z] of dots.around(v.x, v.z, 4)) if (bodyDistance(v, x, z) < WALK_ROOM) return false; return true; };
}

/** Cars in the downtown kerb stalls (course.kerbStalls), as full as the photos show each kerb. */
export function kerbParking(world, env, taken = []) {
  const course = world.course;
  if (!course?.kerbStalls?.length || !env) return [];
  const placed = buckets(16), walkable = clearOfWalks(course);
  for (const v of taken) placed.add(v.x, v.z, v.x, v.z, v);
  const out = [];
  for (const stall of course.kerbStalls) {
    const id = KERB_ID + stall.kerb * 100 + stall.n, seed = hash(id);
    // Golden-ratio steps spread the empty stalls along the kerb and hold each kerb to its surveyed share.
    if ((stall.n * .618034 + (hash(stall.kerb + 1) & 1023) / 1024) % 1 >= stall.share) continue;
    // Nobody parks exactly on the marks.
    const jitter = ((seed >>> 14) & 63) / 63 - .5, lean = ((seed >>> 20) & 63) / 63 - .5;
    const heading = stall.heading + lean * (stall.style === 'parallel' ? .03 : .07);
    const stand = ({ kind, variant }) => {
      if (stall.style === 'square') return { x: stall.x, z: stall.z, heading, kind, variant };
      // x, z lies on the carriageway's edge of the bay; nx, nz points to the kerb.
      const across = stall.style === 'angle'
        ? Math.max(stall.depth / 2, halfAcross(kind, Math.PI / 4) + TAIL_GAP)
        : stall.depth - KERB_GAP - halfAcross(kind, lean * .03);
      const along = jitter * (stall.style === 'angle' ? .2 : Math.max(0, stall.length - VEHICLES[kind].length - .5) * .8);
      return { x: stall.x + stall.nx * across + stall.nz * along, z: stall.z + stall.nz * across - stall.nx * along, heading, kind, variant };
    };
    // Where a long one would hang over the walk or a wide one over the line of the parking lane, a smaller one parks, or nobody.
    const inLane = ({ kind }) => stall.style !== 'parallel' || stall.depth - KERB_GAP - 2 * halfAcross(kind, lean * .03) >= .12;
    const car = [pick(KERB_KINDS, seed), { kind: 'car', variant: null }, { kind: 'coupe', variant: null }].map(stand).find((spot) => inLane(spot) && walkable(spot));
    if (!car) continue;
    const { x, z, kind } = car;
    if (env.blocked(x, z, VEHICLES[kind].width / 2 - .1)) continue;
    let crowded = false;
    for (const u of placed.around(x, z, 8)) if (bodiesOverlap(u, car, .3)) { crowded = true; break; }
    if (crowded) continue;
    out.push(newVehicle(kind, [x, z], heading, { id: 'park:' + id, colour: PAINTS[(seed >>> 4) % PAINTS.length], variant: car.variant ?? localModel(kind, x, z, id) }));
    placed.add(x, z, x, z, car);
  }
  return out;
}

/** Where and how big the cars standing in a traffic lane are, for traffic.js setKerbCars; `car` is the live vehicle. */
export const kerbFootprints = (cars) => cars.map((car) => ({ car, x: car.x, z: car.z, heading: car.heading,
  length: VEHICLES[car.kind].length, width: VEHICLES[car.kind].width }));

/** Distance (m) a residential kerb car keeps from a junction's centre, and from the next one across the street. */
export const HOME_KERB_CORNER = 14;
export const HOME_KERB_OPPOSITE = 18;
/** Room (m) a residential kerb car leaves between its side and the far edge of the street: a wide one stays off a narrow street. */
export const HOME_KERB_PASS = 4.45;

/** Cars the photos show at a residential kerb (world metres): one always stands within 28 m of these places. */
const HOME_KERB_SEEN = [
  [-515.6, 1457.8], // Cooper Street, photo 4548
  [626.8, 284.7], // Hickory Drive, photo 4725
  [543, 798.7], // Burnam Road, photo 4580
  [963.9, 959.1], // 11th Street, photo 4677
  [589.3, 2097.1], // Hill St, photo 3065
];

const HOUSE_STEPS = [0, 4, -4, 8, -8, 12, -12]; // m along the street tried in front of a house
const SEEN_STEPS = [...HOUSE_STEPS, 16, -16, 20, -20, 24, -24, 28, -28];

/**
 * Cars at the kerb of residential streets: about every other house where there is room (one in five of all), in front of the house, facing
 * along the street's right side. Never across from another kerb car (the way through stays one lane and a half wide), at a
 * driveway, near a corner, or on a street too narrow to pass.
 */
export function homeKerbParking(world, env, taken = [], clear = () => true) {
  const course = world.course;
  if (!course?.outerEastAtlas || !world.streetSurfaceAt || !env) return [];
  const streets = buckets(40), corners = buckets(40), arms = new Map();
  for (const r of course.roads ?? []) {
    if (['service', 'track', 'footway', 'path', 'steps', 'cycleway'].includes(r.kind)) continue;
    for (const j of [r.a, r.b]) if (j >= 0 && course.junctions[j]) arms.set(j, [...(arms.get(j) ?? []), r.id]);
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], len = Math.hypot(bx - ax, bz - az);
      if (len < 1) continue;
      streets.add(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz),
        { r, ax, az, len, dx: (bx - ax) / len, dz: (bz - az) / len });
    }
  }
  for (const [j, ids] of arms) {
    if (ids.length < 3 && ids.every(id => id === ids[0])) continue; // an alley's mouth or a mapping join
    const [x, z] = course.junctions[j];
    corners.add(x, z, x, z, [x, z]);
  }
  const nearest = (x, z, reach) => {
    let best = null;
    for (const g of streets.around(x, z, reach)) {
      const s = Math.max(0, Math.min(g.len, (x - g.ax) * g.dx + (z - g.az) * g.dz));
      const d = Math.hypot(x - g.ax - s * g.dx, z - g.az - s * g.dz);
      if (d <= reach && (!best || d < best.d)) best = { g, s, d };
    }
    return best;
  };
  const houses = (course.buildings ?? []).filter(b => b.kind === 'house' && Number.isInteger(b.id) && b.poly?.length >= 3)
    .sort((a, b) => a.id - b.id);
  // Where driveways meet the street: a surveyed drive's own street end, or the end of the front where houses.js puts
  // the garage or carport.
  const mouths = buckets(16);
  const centre = (b) => {
    const xs = b.poly.map(p => p[0]), zs = b.poly.map(p => p[1]);
    return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  };
  for (const b of course.buildings ?? []) {
    const drives = (b.driveways ?? [b.driveway]).filter(d => d?.path?.length);
    for (const d of drives) for (const [x, z] of [d.path[0], d.path.at(-1)]) mouths.add(x, z, x, z, [x, z, (d.widths?.[0] ?? d.width ?? 3.4) / 2 + 1.2]);
    if (drives.length || b.kind !== 'house' || !b.poly?.length) continue;
    const garage = resolveStyle(b).garage;
    if (garage.type === 'none' || garage.type === 'detached') continue; // a detached one is a building of its own
    const [x, z] = centre(b), hit = nearest(x, z, 45);
    if (!hit) continue;
    const { g } = hit, along = b.poly.map(([px, pz]) => (px - g.ax) * g.dx + (pz - g.az) * g.dz);
    let from = Math.min(...along) - 1, to = Math.max(...along) + 1;
    // Which way along the street the garage's side of the house lies (houses.js: right is -cos, -sin of the front).
    const front = frontOf(b), right = -Math.cos(front) * g.dx - Math.sin(front) * g.dz;
    if (Math.abs(right) > .8 && garage.side !== 'centre' && garage.dir === null) {
      const past = garage.type === 'carport' || garage.faces === 'side' ? 5 : 1, deep = garage.type === 'carport' ? 1 : (to - from) * .6;
      if ((garage.side === 'right') === right > 0) { from = to - deep; to += past - 1; } else { to = from + deep; from -= past - 1; }
    }
    const mid = (from + to) / 2, mx = g.ax + mid * g.dx, mz = g.az + mid * g.dz;
    mouths.add(mx, mz, mx, mz, [mx, mz, (to - from) / 2, true]);
  }
  const placed = buckets(24);
  for (const v of taken) placed.add(v.x, v.z, v.x, v.z, v);
  const seen = new Map(), middles = houses.map(centre);
  for (const spot of HOME_KERB_SEEN) {
    let near = -1, best = 40;
    middles.forEach(([x, z], i) => { const d = Math.hypot(x - spot[0], z - spot[1]); if (d < best) { best = d; near = i; } });
    if (near >= 0) seen.set(near, spot);
  }
  const out = [], own = buckets(24), lengths = new Map();
  // In a bend a car at the kerb stands in front of whoever comes round it: the street runs on straight for 24 m each way,
  // with nothing solid in it that would leave no way round both.
  const straight = (road, x, z, g) => {
    if (!lengths.has(road)) lengths.set(road, cumulative(road.pts));
    const cum = lengths.get(road), at = project(road.pts, cum, x, z);
    if (!at) return true;
    const spot = (d) => pointAt(road.pts, cum, Math.min(cum[cum.length - 1], Math.max(0, at.s + d)), [0, 0]);
    for (const d of [-24, -12, 12, 24]) { const p = spot(d); if (Math.abs((p[0] - x) * -g.dz + (p[1] - z) * g.dx) >= 1) return false; }
    for (let d = -24; d <= 24; d += 3) { const p = spot(d); if (env.blocked(p[0], p[1], 2.4)) return false; }
    return true;
  };
  const parkingIndex = homeParkingIndex(course);
  houses.forEach((b, index) => {
    const id = HOME_KERB_ID + parkingIndex(b.id, index), seed = hash(id);
    const spot = seen.get(index);
    if (!spot && (seed & 1023) >= HOME_KERB_SHARE * 1024) return;
    const [hx, hz] = spot ?? middles[index], hit = nearest(hx, hz, 40);
    if (!hit) return;
    const { kind, variant } = pick(KERB_KINDS, seed), spec = VEHICLES[kind];
    for (const step of spot ? SEEN_STEPS : HOUSE_STEPS) {
      // A house keeps to its own stretch of street; a place from a photo may slide on to the next.
      const at = spot ? nearest(hx + hit.g.dx * step, hz + hit.g.dz * step, 12) : hit;
      if (!at) continue;
      const { g } = at, { r } = g, s = spot ? at.s : hit.s + step;
      if (r.kind !== 'residential' || r.oneway || r.lanes > 2 || r.width < 6.4 || r.width > 9 || r.surfaceChanges) continue;
      const bend = r.width < 7 ? 9 : 2; // on a narrow street an ambulance needs the straight to ease round the car
      if (s < bend || s > g.len - bend) continue;
      const sign = (hx - g.ax) * -g.dz + (hz - g.az) * g.dx > 0 ? 1 : -1;
      const nx = -g.dz * sign, nz = g.dx * sign;
      // Against the kerb, or two wheels on the grass where the street has none.
      const off = r.width / 2 - spec.width / 2 + (r.kerb === 'none' ? .45 : -.18);
      if (r.width / 2 + off - spec.width / 2 < HOME_KERB_PASS) continue;
      const heading = Math.atan2(g.dx * sign, -g.dz * sign);
      const cx = g.ax + s * g.dx, cz = g.az + s * g.dz, x = cx + nx * off, z = cz + nz * off;
      const y = world.heightAt(x, z);
      let open = corners.around(cx, cz, HOME_KERB_CORNER).every(([jx, jz]) => Math.hypot(jx - cx, jz - cz) >= HOME_KERB_CORNER)
        && Math.abs(world.heightAt(cx, cz) - y) < .4 && !world.bridgeAt?.(x, z) && !env.blocked(x, z, spec.width / 2);
      // Lawn or a walk beside it, never a driveway, a lot or a side street.
      let walk = 0;
      for (let a = -spec.length / 2 - .6; open && a <= spec.length / 2 + .6; a += .8) {
        const px = cx + g.dx * a, pz = cz + g.dz * a, verge = r.width / 2 + .6;
        const beside = world.streetSurfaceAt(px + nx * verge, pz + nz * verge);
        if (beside === SURFACE.PATH) walk++;
        else if (beside !== SURFACE.ROUGH) open = false;
        if (world.streetSurfaceAt(px + nx * off, pz + nz * off) !== SURFACE.ROAD) open = false;
      }
      // Paving at the edge is a sidewalk if it runs on past both ends of the car, else a drive.
      for (let a = -13; open && walk && a <= 13; a += 1) {
        const px = cx + g.dx * a + nx * (r.width / 2 + .6), pz = cz + g.dz * a + nz * (r.width / 2 + .6);
        if (world.streetSurfaceAt(px, pz) !== SURFACE.PATH) open = false;
      }
      if (!open) continue;
      for (const [mx, mz, room, onLine] of mouths.around(x, z, 18)) {
        const along = Math.abs((mx - x) * g.dx + (mz - z) * g.dz), across = (mx - cx) * nx + (mz - cz) * nz;
        if (along < room + spec.length / 2 && (onLine ? Math.abs(across) < 1 : across > 0 && across < 9)) { open = false; break; }
      }
      const car = { x, z, heading, kind };
      if (open) for (const u of placed.around(x, z, 8)) if (bodiesOverlap(u, car, .8)) { open = false; break; }
      if (open) for (const u of own.around(x, z, HOME_KERB_OPPOSITE)) if (Math.hypot(u.x - x, u.z - z) < HOME_KERB_OPPOSITE) { open = false; break; }
      if (!open || !clear(car) || !bodyFree(env, car) || !straight(r, cx, cz, g)) continue;
      const v = newVehicle(kind, [x, z], heading, { id: 'park:' + id, colour: PAINTS[(seed >>> 4) % PAINTS.length], variant: variant ?? localModel(kind, x, z, id) });
      out.push(v);
      own.add(x, z, x, z, v);
      return;
    }
  });
  return out;
}

/** Drawn shapes for dormant cars: a car, an SUV (also for a van), a pickup and a box truck with wheels, scaled to the model's size. */
const SHAPE_OF = ({ kind, variant }) => (variant === 'van' ? 'suv' : ['pickup', 'suv', 'truck'].includes(kind) ? kind : 'car');
function shapeGeometry(shape) {
  const m = new Mesher();
  // Past WAKE a car is under 45 pixels long: the far body with every edge that moves its surface less than a pixel gone.
  m.geometry(simplify(vehicleGeometry(shape, VEHICLES, false), { error: .08, underside: false }), null);
  // Of the tyres only what shows: an eight-sided outer face, and the tread below the arch.
  for (const w of vehicleWheelMounts(shape, VEHICLES)) {
    const side = Math.sign(w.x), out = w.x + side * w.w / 2, inner = w.x - side * w.w / 2;
    const at = (x, k) => { const a = (k + .5) * Math.PI / 4; return [x, w.y + w.r * Math.sin(a), w.z + w.r * Math.cos(a)]; };
    for (let k = 1; k < 7; k++) m.tri(at(out, 0), at(out, k), at(out, k + 1), TYRE, [side, 0, 0]);
    for (let k = 3; k < 8; k++) { const a = (k + 1) * Math.PI / 4; m.quad(at(out, k), at(out, k + 1), at(inner, k + 1), at(inner, k), TYRE, [0, Math.sin(a), Math.cos(a)]); }
  }
  return m.build();
}
const TYRE = [0.07, 0.07, 0.075];
const PANES = [0.035, 0.045, 0.06];
/** The plain shape, one metre each way: a body on dark wheels, a glass cabin and its roof. */
function plainGeometry() {
  const m = new Mesher(), box = new THREE.BoxGeometry(1, 1, 1), cabin = new THREE.CylinderGeometry(.56, .7, 1, 4, 1, true).rotateY(Math.PI / 4);
  m.geometry(box, TYRE, M(0, .15, 0, 0, 0, 0, .94, .3, .8));
  m.geometry(box, [1, 1, 1], M(0, .42, 0, 0, 0, 0, 1, .36, 1));
  m.geometry(cabin, PANES, M(0, .76, .06, 0, 0, 0, .88, .32, .56));
  m.geometry(box, [1, 1, 1], M(0, .94, .06, 0, 0, 0, .7, .06, .45));
  return m.build();
}

const ONE = Object.freeze({ width: 1, height: 1, length: 1 });

/** The dormant parked cars of a roam session, and the batches that draw them. */
export class ParkedFleet {
  /**
   * @param {object} roam needs world, vehicles (Map), addVehicle; uses scene, view, vviews, dropVehicle,
   *   stolen and carTheft when present
   * @param {object[]} cars vehicles from newVehicle, each with a unique id
   */
  constructor(roam, cars) {
    this.roam = roam;
    this.cars = new Map(cars.map(v => [v.id, v]));
    this.awake = new Set();
    this.spot = new Map(); // where each woken car settled
    this.grid = buckets(CELL);
    for (const v of this.cars.values()) this.grid.add(v.x, v.z, v.x, v.z, v);
    this.at = null;
    this.drawnAt = null;
    this.dirty = true;
    this.waiting = false; // cars within WAKE still to be woken
    this.placed = new Map(); // id -> what #list made of a dormant car: it doesn't move while it sleeps
    this.near = []; // the dormant cars within DRAW, each with its batch, matrix and colour
    this.shown = null; // which of them the batches hold
    this.drawn = 0;
    this.batches = null;
    const map = roam.vehicles, get = map.get.bind(map), has = map.has.bind(map);
    this.has = has;
    // A lookup by id (a network claim, a save, a mission) wakes a dormant car wherever it is.
    map.get = (id) => get(id) ?? this.wake(id);
    map.has = (id) => has(id) || !!this.wake(id);
    // From the start, so that their shader program is made behind the loading screen (program-warmup.js).
    if (roam.scene) this.batches = this.#build();
  }

  /** Every car of the fleet, dormant or awake. */
  all() { return [...this.cars.values()]; }

  /** The cars not in roam.vehicles now. */
  dormant() { return [...this.cars.values()].filter(v => !this.awake.has(v.id)); }

  /**
   * Whether a car stands on the drive or plot of one of the player's homes, where home-life.js
   * clearDriveway removes the occupants' cars: such a car leaves the fleet.
   */
  #cleared(v) {
    for (const home of this.roam.homes?.homes ?? []) {
      if (carHouse(this.roam.world?.course, Number(v.id.slice(5))) === home.buildingId || (home.site && insideSite(home.site, v.x, v.z, -2))) {
        this.cars.delete(v.id);
        return true;
      }
    }
    return false;
  }

  /** Make a dormant car an ordinary vehicle; returns it, or undefined for ids not in the fleet. */
  wake(id) {
    const v = this.cars.get(id);
    if (!v || (!this.awake.has(id) && this.#cleared(v))) return undefined;
    if (!this.awake.has(id)) {
      if (!this.spot.has(id)) {
        vehicleStep(v, {}, this.roam.world, 1 / 60);
        this.spot.set(id, [v.x, v.z, v.heading]);
      }
      this.awake.add(id);
      this.placed.delete(id);
      this.roam.addVehicle(v);
      this.#hide(id);
    }
    return v;
  }

  /** Whether a car has changed in any way the game keeps: then it never goes dormant again. */
  touched(v) {
    const r = this.roam, theft = r.carTheft?.cars?.get?.(v.id), [x, z, heading] = this.spot.get(v.id) ?? [v.x, v.z, v.heading];
    return !!(Math.abs(v.x - x) > 0.05 || Math.abs(v.z - z) > 0.05 || Math.abs(v.heading - heading) > 0.01 || v.speed
      || v.driver || v.remote || v.wrecked || v.burning || v.burnt || v.glassBroken || v.damageZone || v.lastHit
      || v.punctured?.some?.(Boolean) || v.deflation?.some?.(d => d > 0) || v.health < VEHICLES[v.kind].health
      || r.stolen?.has?.(v.id) || r.lastRide === v.id || r.carHeatAt?.has?.(v.id)
      || (theft && (theft.broken || theft.hotwired || theft.alarm || theft.tripped || theft.occupied
        || theft.glass?.left || theft.glass?.right || theft.doors?.some(d => d))));
  }

  /**
   * Per frame, from roam's render: a few comparisons unless the focus has moved 6 m since the last
   * check, then wake cars within WAKE (the farther ones over some frames), put untouched ones beyond SLEEP to sleep and, after 32 m or a
   * change, list the dormant cars out to DRAW anew. `show` then fills the batches.
   */
  update(x, z) {
    if (this.at && Math.abs(x - this.at[0]) < 6 && Math.abs(z - this.at[1]) < 6 && !this.dirty && !this.waiting) return;
    this.at = [x, z];
    const far = [];
    for (const v of this.grid.near(x, z, WAKE)) {
      if (this.awake.has(v.id) || !this.cars.has(v.id)) continue;
      const d = Math.hypot(v.x - x, v.z - z);
      if (d < WAKE_NOW) this.wake(v.id); else if (d < WAKE) far.push([d, v.id]);
    }
    far.sort((a, b) => a[0] - b[0]);
    for (const [, id] of far.slice(0, WAKE_BATCH)) this.wake(id);
    this.waiting = far.length > WAKE_BATCH;
    for (const id of this.awake) {
      const v = this.cars.get(id);
      if (!this.has(id)) { this.awake.delete(id); this.cars.delete(id); this.dirty = true; continue; } // dropped by the game
      if (Math.hypot(v.x - x, v.z - z) <= SLEEP) continue;
      if (this.touched(v)) { this.awake.delete(id); this.cars.delete(id); continue; } // an ordinary vehicle from now on
      this.awake.delete(id);
      if (this.roam.dropVehicle) this.roam.dropVehicle(id); else this.roam.vehicles.delete(id);
      this.dirty = true;
    }
    if (this.dirty || !this.drawnAt || Math.hypot(x - this.drawnAt[0], z - this.drawnAt[1]) > CELL / 2) this.#list(x, z);
  }

  /** Take a woken car out of the list. */
  #hide(id) {
    const i = this.near.findIndex(c => c.id === id);
    if (i < 0) return;
    this.near.splice(i, 1);
    this.shown = null;
  }

  /** List the dormant cars within DRAW and the shape each is drawn as. */
  #list(x, z) {
    this.dirty = false;
    this.drawnAt = [x, z];
    this.near.length = 0;
    this.shown = null;
    if (!this.roam.scene) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
    const lift = this.roam.vviews?.streetLift;
    if (this.lift !== lift) { this.lift = lift; this.placed.clear(); }
    for (const v of this.grid.near(x, z, DRAW)) {
      const d = Math.hypot(v.x - x, v.z - z);
      if (this.awake.has(v.id) || !this.cars.has(v.id) || d > DRAW || this.#cleared(v)) continue;
      const shape = d > PLAIN ? 'plain' : SHAPE_OF(v), kept = this.placed.get(v.id);
      if (kept?.shape === shape) { this.near.push(kept); continue; }
      const a = vehicleSpec(v), b = VEHICLES[shape] ?? ONE;
      p.set(v.x, this.roam.world.heightAt(v.x, v.z) + (lift?.(v.x, v.z) ?? 0), v.z);
      q.setFromEuler(e.set(0, -v.heading, 0, 'YXZ'));
      s.set(a.width / b.width, a.height / b.height, a.length / b.length);
      const entry = { id: v.id, shape, x: v.x, y: p.y + a.height / 2, z: v.z, r: .6 * a.length, h: a.height + 1,
        matrix: m.compose(p, q, s).toArray(), colour: new THREE.Color().setHex(Number.isFinite(v.colour) ? v.colour : 0xb0b4b8) };
      this.placed.set(v.id, entry);
      this.near.push(entry);
    }
    this.show();
  }

  /** Fill the batches with the listed cars that can be in the picture; nothing to do while those stay the same. */
  show(view = null) {
    const { near } = this;
    let same = this.shown?.length === near.length;
    this.shown = same ? this.shown : new Uint8Array(near.length);
    for (let i = 0; i < near.length; i++) {
      const c = near[i], on = !view || view.has(c.x, c.y, c.z, c.r, c.h) ? 1 : 0;
      if (this.shown[i] !== on) { this.shown[i] = on; same = false; }
    }
    if (same || !this.batches) return;
    for (const mesh of Object.values(this.batches)) mesh.count = 0;
    this.drawn = 0;
    for (let i = 0; i < near.length; i++) {
      if (!this.shown[i]) continue;
      const mesh = this.batches[near[i].shape], n = mesh.count++;
      mesh.instanceMatrix.array.set(near[i].matrix, n * 16);
      near[i].colour.toArray(mesh.instanceColor.array, n * 3);
      this.drawn++;
    }
    for (const mesh of Object.values(this.batches)) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      for (const a of [mesh.instanceMatrix, mesh.instanceColor]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, mesh.count * a.itemSize);
        a.needsUpdate = true;
      }
    }
  }

  /** The batches every dormant car shares: four shapes with wheels and a shadow (trucks stand at few places), and the plain far one. */
  #build() {
    const textures = this.roam.view?.textures;
    // The far paint of vehicles-view.js (vehicle-paint.js) without its per-car state: these cars are untouched.
    const material = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xabaeaf, shininess: 58 });
    shadeOutdoorInstances(material, textures?.canopyShadows ?? null, textures?.weatherUniforms ?? null);
    const counts = { car: 0, suv: 0, pickup: 0, truck: 0 }, batches = {};
    for (const v of this.cars.values()) counts[SHAPE_OF(v)]++;
    counts.plain = this.cars.size;
    for (const shape of Object.keys(counts)) {
      const n = Math.max(1, counts[shape]), mesh = new THREE.InstancedMesh(shape === 'plain' ? plainGeometry() : shapeGeometry(shape), material, n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
      mesh.name = 'parked-' + shape;
      mesh.castShadow = shape !== 'plain';
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.visible = false;
      this.roam.scene.add(mesh);
      batches[shape] = mesh;
    }
    return batches;
  }

  /** Draw calls the dormant batches add this frame. */
  get drawCalls() { return this.batches ? Object.values(this.batches).filter(m => m.visible).length : 0; }
}

/**
 * roam.js buildVehicles: the drive, lot and kerb cars, dormant until the player comes near, kept clear of
 * street fixtures, junctions and the places parkingClearance names.
 */
export function parkStreets(roam) {
  const steps = parkSteps(roam);
  for (;;) { const { done, value } = steps.next(); if (done) return value; }
}

export function* parkSteps(roam) {
  const clear = parkingClearance(roam.world.course, roam.view?.streetItems);
  yield;
  const drives = drivewayParking(roam.world, roam.env).filter(clear);
  yield;
  const kerbs = kerbParking(roam.world, roam.env, [...roam.vehicles.values()]).filter(clear);
  yield;
  const homes = homeKerbParking(roam.world, roam.env, [...roam.vehicles.values(), ...drives, ...kerbs], clear);
  yield;
  const lots = lotParking(roam.world, roam.env, [...roam.vehicles.values(), ...drives, ...kerbs, ...homes]).filter(clear);
  yield;
  const fleet = new ParkedFleet(roam, [...drives, ...lots, ...kerbs, ...homes]);
  fleet.inLane = kerbFootprints(homes); // the cars drivers must ease round (traffic.js setKerbCars)
  return fleet;
}
