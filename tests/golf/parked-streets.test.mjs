// parked-streets.js: drive and lot cars at the 2026 captures' densities, clear of everything that must stay
// open, the same for every player, and dormant (no per-frame work, drawn in three batches) until the player
// comes near, when they become ordinary stealable, destructible vehicles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { buildLanes } from '../../public/golf/js/traffic.js';

const LANE_W = 3.5; // traffic.js
import { streetJobPlans } from '../../public/golf/js/street-job-plans.js';
import { EMS } from '../../public/golf/js/ems-core.js';
import { VEHICLES, vehicleStep } from '../../public/golf/js/vehicle.js';
import { parkedLock } from '../../public/golf/js/car-theft-rules.js';
import { Roam } from '../../public/golf/js/roam.js';
import {
  ParkedFleet, sidewalkStrip, WAKE, WAKE_NOW, WAKE_BATCH, SLEEP, DRAW, LOT_ID, MARKED_ID, KEEP_CLEAR, JUNCTION_CLEAR, DOOR_CLEAR, FIXTURE_CLEAR,
  bodyDistance, bodiesOverlap, lotParking, markedStalls, streetClearance, KERB_ID, HOME_KERB_ID, HOME_KERB_CORNER, HOME_KERB_OPPOSITE,
} from '../../public/golf/js/parked-streets.js';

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
const isLot = (v) => idNumber(v) >= MARKED_ID && idNumber(v) < 1000000;
const isKerb = (v) => idNumber(v) >= KERB_ID && idNumber(v) < HOME_KERB_ID;
const isHomeKerb = (v) => idNumber(v) >= HOME_KERB_ID && idNumber(v) < MARKED_ID;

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
  const lots = cars.filter(isLot), drives = cars.filter((v) => idNumber(v) >= 1000000);
  const kerbs = cars.filter(isKerb), homes = cars.filter(isHomeKerb);
  assert.equal(lots.length + drives.length + kerbs.length + homes.length, cars.length);
  assert.ok(kerbs.length >= 140 && kerbs.length <= 200, `${kerbs.length} downtown kerb cars`);
  assert.ok(homes.length >= 50 && homes.length <= 120, `${homes.length} cars at residential kerbs`);
  assert.ok(drives.length >= 300, `${drives.length} drive cars`);
  assert.ok(lots.length >= 400, `${lots.length} lot cars`);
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

test('no parked car stands in a traffic lane, on a road or sidewalk, or on another car', () => {
  const lanes = buildLanes(course.roads, course.junctions);
  const grid = new Map(), key = (x, z) => `${Math.floor(x / 50)},${Math.floor(z / 50)}`;
  for (const l of lanes) for (let i = 0; i + 1 < l.pts.length; i++) {
    const [a, b] = [l.pts[i], l.pts[i + 1]];
    for (const p of [a, b, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]) {
      const k = key(...p);
      if (!grid.has(k)) grid.set(k, new Set());
      grid.get(k).add([a, b]);
    }
  }
  const room = streetClearance(course.roads.filter((r) => !['footway', 'path', 'steps', 'cycleway'].includes(r.kind)));
  for (const v of cars) {
    for (const p of outline(v)) {
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        for (const [a, b] of grid.get(`${Math.floor(p[0] / 50) + i},${Math.floor(p[1] / 50) + j}`) ?? []) {
          // Residential streets have no parking lane: a car at the kerb stands in the edge of the traffic lane, as in
          // the photos, and drivers ease round it (its own test below).
          if (!isHomeKerb(v)) assert.ok(segDistance(p, a, b) >= LANE_W / 2, `${v.id} in a lane`);
        }
      }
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

test('parked cars keep clear of hydrants, junctions, doors, the EMS bay, stations, job stops and the spawn', () => {
  const items = [...streetItems.values()].flat();
  const hydrants = items.filter((it) => it.type === 'hydrant');
  assert.ok(hydrants.length >= 20);
  const stops = streetJobPlans(world, env).flatMap((p) => p.stops.flatMap((s) => [s.pos, s.contact, ...(s.approach ?? [])]));
  assert.ok(stops.length >= 5);
  const doors = course.buildings.filter((b) => Array.isArray(b.door)).map((b) => b.door);
  const stations = course.buildings.filter((b) => [104748739, 87529062].includes(b.id));
  assert.equal(stations.length, 2);
  for (const v of cars) {
    for (const h of hydrants) assert.ok(bodyDistance(v, h.x, h.z) >= FIXTURE_CLEAR.hydrant, `${v.id} at a hydrant`);
    for (const it of items) if (FIXTURE_CLEAR[it.type] && Math.abs(it.x - v.x) < 8 && Math.abs(it.z - v.z) < 8) assert.ok(bodyDistance(v, it.x, it.z) >= FIXTURE_CLEAR[it.type], `${v.id} on a ${it.type}`);
    for (const j of course.junctions) assert.ok(bodyDistance(v, j[0], j[1]) >= JUNCTION_CLEAR, `${v.id} in a junction`);
    for (const p of [EMS.bay, [350.69, -885.47], course.spawn.pos, ...stops, ...stations.flatMap((b) => b.door ? [b.door] : b.poly)]) {
      assert.ok(bodyDistance(v, p[0], p[1]) >= KEEP_CLEAR - 3, `${v.id} near ${p}`);
    }
    if (isLot(v)) for (const d of doors) if (Math.abs(d[0] - v.x) < 9 && Math.abs(d[1] - v.z) < 9) assert.ok(bodyDistance(v, d[0], d[1]) >= DOOR_CLEAR - 0.5, `${v.id} at a door`);
  }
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
  const u = f.all().find((c) => idNumber(c) >= 1000000);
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

test('the occupants\' cars on the player\'s own home stay away, as home-life.js clearDriveway wants', () => {
  const h = spawn();
  const f = h.parkedFleet;
  const v = f.all().find((c) => idNumber(c) >= 1000000);
  h.homes = { homes: [{ buildingId: idNumber(v) - 1000000 }] };
  f.update(v.x, v.z);
  assert.equal(h.vehicles.has(v.id), false);
  assert.equal(f.cars.has(v.id), false);
});

test('a full lot wakes a few cars per frame, the nearest at once', () => {
  const h = spawn();
  const f = h.parkedFleet;
  const count = (v, r) => f.all().filter((c) => Math.hypot(c.x - v.x, c.z - v.z) < r).length;
  const v = f.all().filter(isLot).sort((a, b) => count(b, WAKE) - count(a, WAKE))[0];
  f.update(v.x, v.z);
  const first = f.awake.size, near = count(v, WAKE_NOW), all = count(v, WAKE);
  assert.ok(all > near + 2 * WAKE_BATCH, `${near} near, ${all} in all`);
  assert.equal(first, near + WAKE_BATCH);
  f.update(v.x, v.z);
  assert.equal(f.awake.size, first + WAKE_BATCH);
  settle(f, v.x, v.z);
  assert.equal(f.awake.size, all);
});

test('dormant cars draw in three instanced batches, out to DRAW, rebuilt only after a move', () => {
  const h = spawn();
  const f = h.parkedFleet;
  const v = f.all()[0];
  settle(f, v.x, v.z);
  const batches = h.scene.children.filter((m) => m.isInstancedMesh && m.name.startsWith('parked-'));
  assert.equal(batches.length, 3);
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
    assert.ok(Math.hypot(p.x - v.x, p.z - v.z) >= WAKE - 1);
  }
  const version = batches[0].instanceMatrix.version;
  f.update(v.x + 3, v.z + 3);
  assert.equal(batches[0].instanceMatrix.version, version);
  assert.ok(f.drawCalls <= 3);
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
