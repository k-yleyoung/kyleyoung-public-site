// parked-streets.js: drive and lot cars at the 2026 captures' densities, clear of everything that must stay
// open, the same for every player, and dormant (no per-frame work, drawn in a few batches) until the player
// comes near, when they become ordinary stealable, destructible vehicles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildWalkways } from '../../public/golf/js/peds.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { buildLanes } from '../../public/golf/js/traffic.js';

const LANE_W = 3.5; // traffic.js
import { streetJobPlans } from '../../public/golf/js/street-job-plans.js';
import { EMS, cumulative, drive, kerbOffset, offsetPath, pointAt, project, skirtKerb } from '../../public/golf/js/ems-core.js';
import { CAB } from '../../public/golf/js/phone-taxi.js';
import { CRAWLER_DEMO_ID, VEHICLES, newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { DEMO_ID } from '../../public/golf/js/town-progress.js';
import { DEALER_PLACE, bikeId, modelOf, ownedBike, parkedBikes, wireKind } from '../../public/golf/js/bike-places.js';
import { parkedLock } from '../../public/golf/js/car-theft-rules.js';
import { Roam } from '../../public/golf/js/roam.js';
import { HomeLife } from '../../public/golf/js/home-life.js';
import { HOME_ID, HOME_SLOTS, buckets, carHouse } from '../../public/golf/js/driveway-parking.js';
import {
  homeKerbParking,
  ParkedFleet, sidewalkStrip, PLAIN, WAKE, WAKE_NOW, WAKE_BATCH, SLEEP, DRAW, LOT_ID, MARKED_ID, EDGE_ID, KEEP_CLEAR, JUNCTION_CLEAR, DOOR_CLEAR, FIXTURE_CLEAR,
  bodyDistance, bodiesOverlap, lotParking, lotDestinations, LOT_SHARE, LOT_SHARES, SHOP_WALKS, SALES_ID, markedStalls, streetClearance, KERB_ID, HOME_KERB_ID, HOME_KERB_CORNER, HOME_KERB_OPPOSITE,
} from '../../public/golf/js/parked-streets.js';
import { DEALER_ROWS } from '../../public/golf/js/dealer-rows.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const load = () => loadCityWorld(root.href, null, async (url) => new Response(readFileSync(new URL(url))));
const world = await load();
const env = worldEnv(world);
const course = world.course;
const streetItems = planStreets(world, (x, z) => `${Math.floor(x / 64)},${Math.floor(z / 64)}`);

/** Roam's buildVehicles on a bare host, as dev-world.js runs it. */
function spawn(w = world, items = streetItems) {
  const host = { world: w, course: w.course, env: w === world ? env : worldEnv(w), vehicles: new Map(), view: { streetItems: items },
    scene: new THREE.Scene(), stolen: new Set(), carTheft: { cars: new Map() } };
  host.addVehicle = Roam.prototype.addVehicle;
  host.findCartSpots = Roam.prototype.findCartSpots;
  host.dropVehicle = (id) => { host.vehicles.delete(id); host.stolen.delete(id); host.carTheft.cars.delete(id); };
  Roam.prototype.buildVehicles.call(host);
  return host;
}
const host = spawn();
const fleet = host.parkedFleet;
const cars = fleet.all();
const fixed = [...host.vehicles.values()].filter((v) => !v.id.startsWith('exotic:'));
const idNumber = (v) => Number(v.id.slice(5));
/** As many frames at one place as the fleet needs to wake everything near. */
const settle = (f, x, z) => { do f.update(x, z); while (f.waiting); };
const isHome = (v) => carHouse(course, idNumber(v)) !== null; // on a drive, an apron, under a carport or beside a house
const isLot = (v) => idNumber(v) >= SALES_ID && idNumber(v) < HOME_ID || idNumber(v) >= EDGE_ID && idNumber(v) < 1000000;
const isKerb = (v) => idNumber(v) >= KERB_ID && idNumber(v) < HOME_KERB_ID;
const isHomeKerb = (v) => idNumber(v) >= HOME_KERB_ID && idNumber(v) < SALES_ID;

test('the gravel yard and barn leave their old driveway and kerb numbers free', () => {
  const yard = course.vacatedLots.find(b => b.id === 333828448);
  const barn = course.buildings.find(b => b.id === 2445131618);
  assert.ok(yard && !course.buildings.some(b => b.id === yard.id));
  assert.equal(barn.kind, 'shed');
  // One driveway-only record and one house by the photographed Burnam Road spot.
  const middle = { id: 500000000, kind: 'house' };
  const last = { id: 2500000000, kind: 'house', style: { garage: { type: 'none' } },
    poly: [[540, 805], [546, 805], [546, 811], [540, 811]] };
  const town = { outerEastAtlas: true, vacatedLots: [yard], buildings: [last, barn, middle],
    roads: [{ kind: 'residential', width: 8, pts: [[483, 798.7], [603, 798.7]] }] };
  assert.equal(carHouse(town, HOME_ID + 1), null);
  assert.equal(carHouse(town, HOME_ID + HOME_SLOTS + 1), middle.id);
  assert.equal(carHouse(town, HOME_ID + 2 * HOME_SLOTS), null);
  assert.equal(carHouse(town, HOME_ID + 3 * HOME_SLOTS), last.id);
  const street = { course: town, heightAt: () => 0,
    streetSurfaceAt: (x, z) => Math.abs(z - 798.7) <= 4 ? SURFACE.ROAD : SURFACE.ROUGH };
  assert.deepEqual(homeKerbParking(street, { blocked: () => false }).map(idNumber), [HOME_KERB_ID + 2]);
});

// Body outline, 0.1 m out: corners and mid-sides.
function outline(v, out = 0.1) {
  const spec = VEHICLES[v.kind], c = Math.cos(v.heading), s = Math.sin(v.heading), pts = [];
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
    const u = a * (spec.width / 2 + out), f = b * (spec.length / 2 + out);
    pts.push([v.x + c * u + s * f, v.z + s * u - c * f]);
  }
  return pts;
}
const segDistance = ([x, z], [ax, az], [bx, bz]) => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
};

test('drive and lot cars come at the captures\' densities, with stable unique ids, for every player alike', async () => {
  const lots = cars.filter(isLot), drives = cars.filter(isHome);
  const kerbs = cars.filter(isKerb), homes = cars.filter(isHomeKerb);
  assert.equal(lots.length + drives.length + kerbs.length + homes.length, cars.length);
  assert.ok(kerbs.length >= 140 && kerbs.length <= 200, `${kerbs.length} downtown kerb cars`);
  // As many as 271 photos of 2025 and 2026 show from the same places (R/local/next/cars/park): 32 at the kerb and 91 on
  // drives in 110 views of houses, 156 in lots in 46 views of shops, 83 in 31 views of plants, 26 in 14 views of flats.
  assert.ok(homes.length >= 500 && homes.length <= 800, `${homes.length} cars at residential kerbs`);
  assert.ok(drives.length >= 1700 && drives.length <= 2300, `${drives.length} cars at houses`);
  assert.ok(lots.length >= 3200 && lots.length <= 4600, `${lots.length} lot cars`);
  assert.ok(lots.some((v) => idNumber(v) < LOT_ID), 'cars in the surveyed marked lots');
  assert.ok(markedStalls(course).length >= 300);
  assert.equal(new Set([...cars, ...fixed].map((v) => v.id)).size, cars.length + fixed.length);
  for (const v of [...lots, ...kerbs, ...homes]) assert.ok(/^park:\d{6}$/.test(v.id), v.id);
  // A second player's city spawns exactly the same cars.
  const other = spawn(await load());
  assert.deepEqual(other.parkedFleet.all().map((v) => [v.id, v.kind, v.x, v.z, v.heading, v.colour]),
    cars.map((v) => [v.id, v.kind, v.x, v.z, v.heading, v.colour]));
  assert.deepEqual(lotParking(world, env, []).map((v) => v.id), lotParking(world, env, []).map((v) => v.id));
  for (const v of cars) assert.ok(VEHICLES[v.kind] && !['heli', 'cart', 'police', 'ambulance', 'firetruck'].includes(v.kind), v.id);
});

test('no two parked vehicles in town share a number, whoever parks them', () => {
  // A second vehicle with a number simply replaces the first, so watch every one being entered.
  const set = Map.prototype.set, twice = [];
  Map.prototype.set = function (key, v) {
    if (typeof key === 'string' && v?.kind && v.id === key && this.has(key) && this.get(key) !== v) twice.push(`${key}: ${this.get(key)?.kind}, then ${v.kind}`);
    return set.call(this, key, v);
  };
  let town;
  try { town = spawn(); } finally { Map.prototype.set = set; }
  assert.deepEqual(twice, []);
  // Standing from the start, asleep until the player comes near, and put on the dealer's lot later (town-life.js).
  const ids = [...town.vehicles.keys(), ...town.parkedFleet.all().map((v) => v.id), DEMO_ID, CRAWLER_DEMO_ID, ...['cruiser', 'standard', 'sportbike'].map((kind) => bikeId(DEALER_PLACE, kind)), 'park:7996', 'park:7997', 'park:7998'];
  const seen = new Set(), again = ids.filter((id) => seen.has(id) || !seen.add(id));
  assert.deepEqual(again, []);
  assert.ok(ids.length > 1000, `${ids.length} vehicles`);
  for (const [id, x, z, , kind] of parkedBikes()) {
    const v = town.vehicles.get(id);
    assert.ok(v && v.kind === kind && v.x === x && v.z === z, `${id} is the ${kind}`);
    assert.equal(modelOf(id, wireKind(kind)), kind);
  }
  // Nor may a bike somebody brings along meet a parked car, or a house's drive that is empty today.
  for (const id of ids) assert.ok(!ownedBike(Number(id.split(':')[1])), id);
  for (const b of course.buildings) assert.ok(!ownedBike(1000000 + b.id), `the driveway of building ${b.id}`);
});

test('no parked car stands in a traffic lane, on a road or sidewalk, or on another car', () => {
  const lanes = buildLanes(course.roads, course.junctions);
  // Every square a lane's half width reaches holds its pieces, so a point asks only its own square.
  const grid = buckets(10), half = LANE_W / 2;
  for (const l of lanes) for (let i = 0; i + 1 < l.pts.length; i++) {
    const [a, b] = [l.pts[i], l.pts[i + 1]];
    grid.add(Math.min(a[0], b[0]) - half, Math.min(a[1], b[1]) - half, Math.max(a[0], b[0]) + half, Math.max(a[1], b[1]) + half, [a, b, Math.min(LANE_W, course.roads[l.segment].laneWidth ?? LANE_W) / 2]); // some downtown lanes are narrower
  }
  const room = streetClearance(course.roads.filter((r) => !['footway', 'path', 'steps', 'cycleway'].includes(r.kind)));
  for (const v of cars) {
    for (const p of outline(v)) {
      // Residential streets have no parking lane: a car at the kerb stands in the edge of the traffic lane, as in
      // the photos, and drivers ease round it (its own test below).
      if (!isHomeKerb(v)) for (const [a, b, own] of grid.at(...p)) assert.ok(segDistance(p, a, b) >= own, `${v.id} in a lane`);
      assert.notEqual(world.streetSurfaceAt(...p), SURFACE.BUILDING, v.id);
      // Lot cars keep off every carriageway and its kerb and sidewalk; drive cars stand on their drives.
      if (isLot(v)) assert.ok(room(...p) >= 0, `${v.id} on a street or sidewalk`);
    }
  }
  const all = [...cars, ...fixed];
  for (const v of cars) {
    for (const u of all) if (u !== v && Math.abs(u.x - v.x) < 8 && Math.abs(u.z - v.z) < 8) assert.equal(bodiesOverlap(u, v, 0.3), false, `${u.id} ${v.id}`);
  }
});

test('a car at a residential kerb leaves the way past open: one side only, clear of corners, known to the drivers', () => {
  const homes = cars.filter(isHomeKerb);
  assert.deepEqual(fleet.inLane.map((o) => o.car), homes);
  for (const v of homes) {
    let best = null;
    for (const r of course.roads) {
      if (r.kind !== 'residential') continue;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const d = segDistance([v.x, v.z], r.pts[i], r.pts[i + 1]);
        if (!best || d < best.d) best = { d, r };
      }
    }
    const { d, r } = best, inner = d - VEHICLES[v.kind].width / 2;
    assert.ok(r.width / 2 + inner >= 4.4, `${v.id} leaves ${(r.width / 2 + inner).toFixed(2)} m`);
    assert.ok(!r.oneway && !(r.lanes > 2), v.id);
    for (const u of homes) if (u !== v) assert.ok(Math.hypot(u.x - v.x, u.z - v.z) >= HOME_KERB_OPPOSITE, `${u.id} by ${v.id}`);
    for (const j of course.junctions) {
      if (Math.hypot(j[0] - v.x, j[1] - v.z) > HOME_KERB_CORNER - 1) continue;
      assert.ok(course.roads.filter((q) => ['residential', 'tertiary', 'secondary', 'primary', 'unclassified'].includes(q.kind)
        && (course.junctions[q.a] === j || course.junctions[q.b] === j)).length < 3, `${v.id} at a corner`);
    }
  }
});

// The ambulance drives as a pickup (ems-system.js) with a wider body.
test('the ambulance and the cab drive past every car at a residential kerb without touching it or stopping', () => {
  let passed = 0;
  const streets = course.roads.filter((r) => r.kind === 'residential').map((r) => [r.pts, cumulative(r.pts)]);
  for (const c of fleet.inLane) {
    // The street it stands on, in its own direction of travel.
    let best = null;
    for (const [pts, along] of streets) {
      const at = project(pts, along, c.x, c.z);
      if (at && (!best || at.d < best.d)) best = { d: at.d, s: at.s, pts };
    }
    let raw = best.pts, s = best.s;
    const cum = cumulative(raw), a = pointAt(raw, cum, s - 1, [0, 0]), b = pointAt(raw, cum, s + 1, [0, 0]);
    if ((b[0] - a[0]) * Math.sin(c.heading) - (b[1] - a[1]) * Math.cos(c.heading) < 0) { raw = [...raw].reverse(); s = cum.at(-1) - s; }
    if (s < 30 || cum.at(-1) - s < 30) continue;
    for (const [kind, spec, lane] of [['pickup', EMS, EMS.lane], ['pickup', EMS, EMS.sirenLane], ['car', VEHICLES.car, CAB.lane]]) {
      const path = skirtKerb(offsetPath(raw, kerbOffset(lane, lane)), fleet.inLane, spec.width), length = cumulative(path);
      const route = { path, cum: length, progress: Math.max(0, s - 45) }, from = pointAt(path, length, route.progress, [0, 0]), to = pointAt(path, length, route.progress + 4, [0, 0]);
      const v = newVehicle(kind, from, Math.atan2(to[0] - from[0], -(to[1] - from[1])), { id: 'x' });
      v.y = world.heightAt(...from);
      const obstacles = [{ x: c.x, z: c.z, r: c.length / 2, heading: c.heading, speed: 0, halfWidth: c.width / 2, person: false }];
      const o = { cap: 9, obstacles, halfLength: spec.length / 2, halfWidth: spec.width / 2, ...(kind === 'car' ? { wheelbase: 2.7, maxSteer: 0.5 } : {}) };
      let t = 0;
      for (; t < 30 && (v.x - c.x) * Math.sin(c.heading) - (v.z - c.z) * Math.cos(c.heading) < 9; t += 1 / 30) {
        vehicleStep(v, drive(route, v, o), world, 1 / 30);
        assert.ok(!bodiesOverlap({ ...c, kind: c.car.kind }, { x: v.x, z: v.z, heading: v.heading, kind }, (spec.width - VEHICLES[kind].width) / 2), `${kind} touches ${c.car.id}`);
      }
      assert.ok(t < 30, `${kind} stuck behind ${c.car.id}`);
      passed++;
    }
  }
  assert.ok(passed > 150, `${passed} passes`);
});

test('no car at a kerb stands in the way of people on the walks and crossings', () => {
  const kerbs = cars.filter((v) => isKerb(v) || isHomeKerb(v));
  for (const { pts, kind } of buildWalkways(course, world)) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.3);
      for (const v of kerbs) {
        if (v.x < Math.min(ax, bx) - 4 || v.x > Math.max(ax, bx) + 4 || v.z < Math.min(az, bz) - 4 || v.z > Math.max(az, bz) + 4) continue;
        for (let k = 0; k <= n; k++) {
          const d = bodyDistance(v, ax + (bx - ax) * k / n, az + (bz - az) * k / n);
          assert.ok(d > 0.34, `${v.id} leaves ${d.toFixed(2)} m on a ${kind}`); // SidewalkObstacles' margin
        }
      }
    }
  }
});

test('parked cars keep clear of hydrants, junctions, doors, the EMS bay, stations, job stops and the spawn', () => {
  const items = [...streetItems.values()].flat();
  const hydrants = items.filter((it) => it.type === 'hydrant');
  assert.ok(hydrants.length >= 20);
  const stops = streetJobPlans(world, env).flatMap((p) => p.stops.flatMap((s) => [s.pos, s.contact, ...(s.approach ?? [])]));
  assert.ok(stops.length >= 5);
  const doors = course.buildings.filter((b) => Array.isArray(b.door)).map((b) => b.door);
  const stations = course.buildings.filter((b) => [104748739, 87529062].includes(b.id));
  assert.equal(stations.length, 2);
  // Each thing with the room it needs, by place: every car asks for all that its body could come too close to.
  const spots = buckets(16), body = Math.max(...cars.map((v) => Math.hypot(VEHICLES[v.kind].length, VEHICLES[v.kind].width) / 2));
  const keep = (x, z, room, what, lot = false) => spots.add(x - room - body, z - room - body, x + room + body, z + room + body, { x, z, room, what, lot });
  for (const it of items) if (FIXTURE_CLEAR[it.type]) keep(it.x, it.z, FIXTURE_CLEAR[it.type], it.type);
  for (const j of course.junctions) keep(j[0], j[1], JUNCTION_CLEAR, 'junction');
  for (const p of [EMS.bay, [350.69, -885.47], course.spawn.pos, ...stops, ...stations.flatMap((b) => b.door ? [b.door] : b.poly)]) keep(p[0], p[1], KEEP_CLEAR - 3, 'key place');
  for (const d of doors) keep(d[0], d[1], DOOR_CLEAR - 0.5, 'door', true);
  let asked = 0;
  for (const v of cars) for (const s of spots.at(v.x, v.z)) {
    if (s.lot && !isLot(v)) continue;
    asked++;
    assert.ok(bodyDistance(v, s.x, s.z) >= s.room, `${v.id} at ${s.what} ${s.x},${s.z}`);
  }
  assert.ok(asked > cars.length / 4, `${asked} near`);
});

test('no post, trunk or wall reaches into a parked car: it stays where it stands when somebody gets in', () => {
  for (const v of structuredClone(cars)) {
    const [x, z] = [v.x, v.z], { hits } = vehicleStep(v, {}, world, 1 / 60);
    assert.equal(hits.length, 0, `${v.id} touches something`);
    assert.ok(Math.hypot(v.x - x, v.z - z) < .001, `${v.id} is pushed ${Math.hypot(v.x - x, v.z - z).toFixed(2)} m`);
  }
});

test('the mix is the town\'s: nearly half cars, then SUVs and pickups, work trucks where the work is', () => {
  const share = (list, test) => list.filter(test).length / list.length, kind = (k) => (v) => v.kind === k;
  for (const [name, list, car, suv, pickup] of [['homes', cars.filter(isHome), .47, .25, .2], ['kerbs', cars.filter(isHomeKerb), .46, .31, .18], ['lots', cars.filter(isLot), .46, .2, .22]]) {
    for (const [k, want] of [['car', car], ['suv', suv], ['pickup', pickup]]) assert.ok(Math.abs(share(list, kind(k)) - want) < .1, `${name}: ${(share(list, kind(k)) * 100).toFixed(0)} % ${k}`);
    assert.ok(share(list, (v) => ['coupe', 'roadster', 'rally'].includes(v.kind)) < .1, `${name}: sports cars`);
  }
  const trucks = cars.filter(kind('truck')), near = (v) => course.buildings.some((b) => ['industrial', 'commercial', 'civic', 'hospital', 'apartments', 'school', 'church', 'pavilion'].includes(b.kind)
    && Math.hypot(...[0, 1].map((k) => { const p = b.poly.map((q) => q[k]), at = k ? v.z : v.x; return Math.max(Math.min(...p) - at, 0, at - Math.max(...p)); })) < 45);
  assert.ok(trucks.length >= 40 && trucks.length <= 260, `${trucks.length} box trucks`);
  for (const v of trucks) assert.ok(isLot(v) && near(v), v.id);
});

test('nobody parks across the painted lines of a lot', () => {
  const stalls = markedStalls(course);
  assert.ok(stalls.length >= 450, `${stalls.length} marked and painted stalls`);
  // Cars in the marked stalls stand where the lines are; every other one keeps out of them.
  for (const v of cars) if (isLot(v) && idNumber(v) >= LOT_ID) for (const s of stalls) {
    if (Math.abs(s.x - v.x) > 8 || Math.abs(s.z - v.z) > 8) continue;
    assert.ok(!bodiesOverlap({ x: s.x, z: s.z, heading: s.heading, kind: 'car' }, v, -.35), `${v.id} across a stall`);
  }
});

test('the dealers\' cars stand in the rows of the aerial, and nowhere else on their lots', () => {
  assert.equal(new Set(cars.map((v) => v.id)).size, cars.length, 'every parked car has a number of its own');
  assert.ok(cars.filter((v) => idNumber(v) >= SALES_ID && idNumber(v) < MARKED_ID).every((v) => idNumber(v) < SALES_ID + DEALER_ROWS.length * 200), 'only dealers use their numbers');
  DEALER_ROWS.forEach(([building, rows], k) => {
    assert.ok(course.buildings.some((b) => b.id === building), String(building));
    const wanted = rows.reduce((n, r) => n + r[4], 0), first = SALES_ID + k * 200;
    assert.ok(wanted < 200, `${building}: ids for ${wanted}`);
    const own = cars.filter((v) => idNumber(v) >= first && idNumber(v) < first + 200);
    // Rows on ground the game has not paved yet stay empty; every place on paving is taken.
    const paved = rows.flatMap(([x0, z0, x1, z1, count]) => Array.from({ length: count }, (_, i) => [x0 + (x1 - x0) * i / Math.max(1, count - 1), z0 + (z1 - z0) * i / Math.max(1, count - 1)]))
      .filter(([x, z]) => [SURFACE.ROAD, SURFACE.PATH].includes(world.streetSurfaceAt(x, z)));
    assert.ok(own.length >= paved.length * .7 && own.length >= 12, `${building}: ${own.length} of ${paved.length} paved places, ${wanted} in the aerial`);
    for (const v of own) assert.ok(rows.some(([x0, z0, x1, z1]) => v.x > Math.min(x0, x1) - .1 && v.x < Math.max(x0, x1) + .1 && v.z > Math.min(z0, z1) - .1 && v.z < Math.max(z0, z1) + .1), v.id);
  });
});

test('lower occupancy on shop and plant forecourts leaves the remaining stalls and save ids in place', () => {
  const clear = { blocked: () => false };
  for (const kind of ['commercial', 'industrial']) {
    const buildings = Array.from({ length: 10 }, (_, i) => {
      const x = 10000 + 100 * i;
      return { id: i + 1, kind, poly: [[x, 0], [x + 30, 0], [x + 30, 10], [x, 10]] };
    });
    const town = { course: { outerEastAtlas: {}, buildings }, heightAt: () => 0, streetSurfaceAt: () => SURFACE.PATH };
    const layout = lotParking(town, clear, [], new Map(buildings.map(b => [b.id, .38])));
    const occupied = lotParking(town, clear);
    assert.ok(occupied.length > 0 && occupied.length < layout.length, kind);
    const ids = new Set(occupied.map(v => v.id));
    const stall = v => [v.id, v.kind, v.x, v.z, v.heading];
    assert.deepEqual(occupied.map(stall), layout.filter(v => ids.has(v.id)).map(stall));
  }
});

test('the lots the photos show empty are empty, and no car elsewhere moves for it', () => {
  const key = (v) => [v.id, v.kind, v.x, v.z, v.heading, v.colour, v.variant].join();
  const before = lotParking(world, env, fixed, new Map()), now = new Set(lotParking(world, env, fixed).map(key)), gone = before.filter((v) => !now.has(key(v)));
  assert.equal(before.length - gone.length, now.size, 'the table only takes cars away');
  const destinations = lotDestinations(course), at = new Map(destinations.map((b, i) => [b.id, i]));
  const owner = (v) => idNumber(v) >= LOT_ID && idNumber(v) < EDGE_ID ? destinations[Math.floor((idNumber(v) - LOT_ID) / 60)] : null;
  for (const v of gone) {
    const b = owner(v);
    if (b) assert.ok(LOT_SHARES.has(b.id), `${v.id} left the lot of ${b.id}`);
    else assert.ok([...LOT_SHARES.keys()].some((id) => destinations[at.get(id)].poly.some(([x, z]) => Math.hypot(x - v.x, z - v.z) < 60)), `${v.id} left a lot of its own`);
  }
  for (const [id, share] of LOT_SHARES) {
    const b = destinations[at.get(id)];
    assert.ok(b, `${id} has a lot`);
    assert.ok(share < LOT_SHARE[b.kind], `${id} is emptier than its kind`);
    const [was, left] = [before, before.filter((v) => now.has(key(v)))].map((list) => list.filter((v) => owner(v) === b).length);
    if (share === 0) assert.equal(left, 0, `${id} stands empty`);
    else assert.ok(left <= Math.max(3, was * share / LOT_SHARE[b.kind] * 2.5), `${id}: ${left} of ${was} cars left`);
  }
  assert.ok(gone.length > 80 && gone.length < 260, `${gone.length} cars fewer`);
});

test('no lot car stands on the walks under the shopping centre\'s canopies', () => {
  const on = lotParking(world, env, fixed).filter((v) => SHOP_WALKS.some(([a, b, c, d]) => v.x > a && v.z > b && v.x < c && v.z < d));
  assert.deepEqual(on.map((v) => v.id), []);
});

test('no lot car stands on the sidewalk between the downtown shops and their street', () => {
  const strip = sidewalkStrip(world, course.roads.filter((r) => !['footway', 'path', 'steps', 'cycleway'].includes(r.kind)));
  assert.ok(strip(135.4, 1698.8) && strip(135.4, 1680.8), 'the west side of Washington Street');
  // Surveyed marked stalls are where the lines are; every other lot car keeps off the strip.
  for (const v of cars) if (isLot(v) && idNumber(v) >= LOT_ID) assert.ok(!strip(v.x, v.z), `${v.id} at ${v.x},${v.z}`);
});

test('cars sleep out of roam.vehicles until the player comes near, then are ordinary stealable vehicles', () => {
  const h = spawn();
  const f = h.parkedFleet;
  const before = h.vehicles.size;
  assert.equal(f.awake.size, 0);
  const v = f.all().find(isLot);
  // Far away: nothing wakes, and a static player costs no work.
  f.update(v.x + 2000, v.z);
  assert.equal(h.vehicles.size, before);
  let searched = 0;
  const near = f.grid.near.bind(f.grid);
  f.grid.near = function* (...a) { searched++; yield* near(...a); };
  f.update(v.x + 2000, v.z);
  f.update(v.x + 2003, v.z + 2);
  assert.equal(searched, 0);
  f.grid.near = near;
  // Near: woken into roam.vehicles, settled where it was placed.
  settle(f, v.x + WAKE - 10, v.z);
  assert.equal(h.vehicles.get(v.id), v);
  assert.ok(Number.isFinite(v.y));
  assert.equal(v.health, VEHICLES[v.kind].health);
  assert.ok(['locked', 'unlocked', 'keys'].includes(parkedLock(v.id, { kind: v.kind, driveway: false })));
  // Untouched, it sleeps again beyond SLEEP; a lookup by id (a network claim, a save) wakes it anywhere.
  f.update(v.x + SLEEP + 50, v.z);
  assert.equal(f.awake.has(v.id), false);
  assert.equal([...h.vehicles.values()].includes(v), false);
  assert.equal(h.vehicles.has(v.id), true);
  assert.equal(f.awake.has(v.id), true);
  // Stolen, moved or damaged, it stays an ordinary vehicle for good.
  v.health -= 10;
  f.update(v.x + 3000, v.z);
  assert.equal(h.vehicles.get(v.id), v);
  assert.equal(f.cars.has(v.id), false);
  const u = f.all().find(isHome);
  h.vehicles.get(u.id);
  h.stolen.add(u.id);
  vehicleStep(u, { throttle: 1 }, world, 0.1);
  f.update(u.x + 3000, u.z);
  assert.equal(h.vehicles.get(u.id), u);
  // Dropped by the game (a wreck cleared), it leaves the fleet and does not come back.
  const w = f.all().find((c) => c !== v && c !== u && isLot(c));
  f.update(w.x, w.z);
  h.dropVehicle(w.id);
  f.update(w.x + 7, w.z);
  assert.equal(h.vehicles.has(w.id), false);
});

test('the occupants\' cars on the player\'s own home stay away, every one of them and no other, as home-life.js clearDriveway wants', () => {
  const h = spawn(), f = h.parkedFleet, house = (v) => carHouse(course, idNumber(v));
  const second = f.all().find((v) => isHome(v) && idNumber(v) < 1000000 && f.all().some((u) => u !== v && house(u) === house(v)));
  const home = { buildingId: house(second) }, own = f.all().filter((v) => house(v) === home.buildingId), others = f.all().filter((v) => !own.includes(v) && Math.hypot(v.x - second.x, v.z - second.z) < WAKE_NOW - 1);
  assert.ok(own.length >= 2);
  h.homes = { homes: [home] };
  f.update(second.x, second.z);
  for (const v of own) assert.ok(!h.vehicles.has(v.id) && !f.cars.has(v.id), v.id);
  for (const v of others) assert.ok(h.vehicles.has(v.id), v.id);
  // Bought while they stand there: awake cars go the same way, and a car in a lot stays.
  const lot = cars.find(isLot), list = [...own, lot].map((v) => ({ ...v, driver: null }));
  const vehicles = new Map(list.map((v) => [v.id, v]));
  HomeLife.prototype.clearDriveway.call({ r: { vehicles, world } }, home);
  assert.deepEqual([...vehicles.keys()], [lot.id]);
});

test('a full lot wakes a few cars per frame, the nearest at once', () => {
  const h = spawn();
  const f = h.parkedFleet;
  const places = buckets(WAKE);
  for (const c of f.all()) places.add(c.x, c.z, c.x, c.z, c);
  const count = (v, r) => places.around(v.x, v.z, r).filter((c) => Math.hypot(c.x - v.x, c.z - v.z) < r).length;
  const v = f.all().filter(isLot).map((c) => [count(c, WAKE), c]).sort((a, b) => b[0] - a[0])[0][1];
  f.update(v.x, v.z);
  const first = f.awake.size, near = count(v, WAKE_NOW), all = count(v, WAKE);
  assert.ok(all > near + 2 * WAKE_BATCH, `${near} near, ${all} in all`);
  assert.equal(first, near + WAKE_BATCH);
  f.update(v.x, v.z);
  assert.equal(f.awake.size, first + WAKE_BATCH);
  settle(f, v.x, v.z);
  assert.equal(f.awake.size, all);
});

test('dormant cars draw in four instanced batches, one more where trucks stand, plain ones far off, out to DRAW, rebuilt only after a move', () => {
  const h = spawn();
  const f = h.parkedFleet;
  const v = f.all()[0];
  settle(f, v.x, v.z);
  f.show(); // as roam does each frame: the cars woken last leave the batches
  const batches = h.scene.children.filter((m) => m.isInstancedMesh && m.name.startsWith('parked-'));
  assert.deepEqual(batches.map((m) => m.name).sort(), ['parked-car', 'parked-pickup', 'parked-plain', 'parked-suv', 'parked-truck']);
  // A car woken after the batches were filled keeps its place there, shrunk to nothing.
  const matrix = new THREE.Matrix4(), p = new THREE.Vector3();
  const shown = (m, i) => { m.getMatrixAt(i, matrix); return matrix.elements[15] === 1 && matrix.elements[0] ** 2 + matrix.elements[2] ** 2 > 0; };
  const drawn = batches.reduce((n, m) => { for (let i = 0; i < m.count; i++) if (shown(m, i)) n++; return n; }, 0);
  assert.equal(drawn, f.drawn);
  const expected = f.dormant().filter((c) => Math.hypot(c.x - v.x, c.z - v.z) <= DRAW).length;
  assert.equal(drawn, expected);
  assert.ok(drawn > 20);
  assert.ok(batches.every((m) => m.geometry.index === null && m.geometry.attributes.position.count < 3000));
  // Nothing within WAKE is drawn by the batches: those are in roam.vehicles, drawn by VehicleViews.
  for (const m of batches) for (let i = 0; i < m.count; i++) {
    if (!shown(m, i)) continue;
    p.setFromMatrixPosition(matrix);
    const d = Math.hypot(p.x - v.x, p.z - v.z);
    assert.ok(d >= WAKE - 1);
    // The far ones share a plain shape that casts no shadow, as big as the car itself.
    assert.equal(m.name === 'parked-plain', d > PLAIN, `${m.name} at ${d.toFixed(0)} m`);
  }
  const plain = batches.find((m) => m.name === 'parked-plain'), size = new THREE.Box3().setFromBufferAttribute(plain.geometry.attributes.position).getSize(new THREE.Vector3());
  assert.ok(plain.count > 0 && !plain.castShadow && batches.every((m) => m === plain || m.castShadow));
  assert.ok(plain.geometry.attributes.position.count / 3 <= 60);
  for (const k of ['x', 'y', 'z']) assert.ok(Math.abs(size[k] - 1) < 0.05, `${k} ${size[k].toFixed(2)}`);
  const version = batches[0].instanceMatrix.version;
  f.update(v.x + 3, v.z + 3);
  assert.equal(batches[0].instanceMatrix.version, version);
  const truck = f.dormant().some((c) => c.kind === 'truck' && Math.hypot(c.x - v.x, c.z - v.z) <= PLAIN);
  assert.ok(f.drawCalls <= (truck ? 5 : 4), `${f.drawCalls} draws`);
});

test('a fleet of hand-made cars wakes only its own ids', () => {
  const vehicles = new Map();
  const roam = { world, vehicles, addVehicle: (v) => vehicles.set(v.id, v) };
  const f = new ParkedFleet(roam, lotParking(world, env, []).slice(0, 5));
  assert.equal(vehicles.get('park:1'), undefined);
  assert.equal(vehicles.has('nope'), false);
  assert.equal(vehicles.size, 0);
  const id = f.all()[2].id;
  assert.equal(vehicles.get(id)?.id, id);
  assert.equal(vehicles.size, 1);
});
