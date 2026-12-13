// Respond-and-despawn soak (12 Dec 2026): several simulated minutes of street chaos on the real city, driving the
// real Systems (traffic, pedestrians, police) the game runs, with gunfire, blasts, bodies, carjackings, wrecked police
// cars and a fast travel away and back. Counts must stay bounded, things must go away, and nothing may vanish while
// the player is looking at it (despawn-sight.js). Smaller checks cover the leak fixes in fire, EMS, police roadblocks,
// blood tracks and far building damage. Budget: well under 20 s.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { Systems, Roam } from '../../public/golf/js/roam.js';
import { inSight, nearestPlayer, SIGHT } from '../../public/golf/js/despawn-sight.js';
import { GoreTracks } from '../../public/golf/js/gore-tracks.js';
import { EmsSystem } from '../../public/golf/js/ems-system.js';
import { FireBrigade } from '../../public/golf/js/fire-response.js';
import { FireSystem } from '../../public/golf/js/fire-system.js';
import { PoliceChase } from '../../public/golf/js/police-chase.js';
import { DestructionView } from '../../public/golf/js/destruct-view.js';
import { POLICE } from '../../public/golf/js/wanted.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async (path) => new Response(await readFile(new URL(path))));

const seeded = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const HOME = [158.6, 1600]; // downtown, Washington St
const AWAY = [1595, 532]; // a road 1.6 km off
const bodyRange = 160; // people are drawn this far (peds.js BODY_SEEN)

test('inSight: close by, or ahead of the camera within the draw distance; nearestPlayer', () => {
  const me = [{ x: 0, z: 0, heading: 0, view: 0 }]; // facing north (-z)
  assert.equal(inSight(me, 0, -200), true);
  assert.equal(inSight(me, 0, 200), false); // behind
  assert.equal(inSight(me, 0, 20), true); // behind but close
  assert.equal(inSight(me, 0, -SIGHT.far - 1), false);
  assert.equal(inSight([{ x: 0, z: 0, heading: Math.PI, view: 0 }], 0, -100), true, 'the camera, not the body, decides');
  assert.equal(inSight([{ x: 0, z: 0 }], 0, -100), false, 'no facing: only close counts');
  assert.equal(inSight([], 0, 0), false);
  assert.equal(nearestPlayer(me, 3, 4), 5);
  assert.equal(nearestPlayer([], 3, 4), Infinity);
});

test('Roam.addThreat merges repeats and keeps the most urgent when full', () => {
  const r = { threats: [] };
  const add = (...a) => Roam.prototype.addThreat.apply(r, a);
  for (let i = 0; i < 200; i++) add(10, 10, 30, 2, 'fire'); // a fire's steady pulses
  assert.equal(r.threats.length, 1);
  for (let i = 0; i < 40; i++) add(i * 10, 0, 20, 0.2 + i * 0.01, 'drawn');
  assert.equal(r.threats.length, 32);
  add(500, 500, 60, 4); // a gunshot always gets in
  assert.ok(r.threats.some((t) => t.x === 500 && t.kind === undefined));
  assert.ok(r.threats.length <= 32);
});

test('a long chaotic session stays bounded, clears up, and never despawns in view', () => {
  const rng = seeded(4242);
  const systems = new Systems({ world, quality: { cars: 20 }, tier: 'medium', rng });
  const { traffic, peds, police } = systems;
  // The roam side that keeps vehicles taken out of traffic (roam.js sweepVehicles / dropVehicle / addThreat).
  const dropped = [];
  const roam = Object.assign(Object.create(Roam.prototype), {
    vehicles: new Map(), stolen: new Map(), carHeatAt: new Map(), carTheft: { cars: new Map() },
    blaze: { forgetVehicle: (id) => dropped.push(id) }, systems: { authority: 'host' }, threats: [],
    player: { x: HOME[0], z: HOME[1], heading: 0, vehicleId: null }, cam: { yaw: 0 },
  });
  const me = { id: 'me', x: HOME[0], z: HOME[1], heading: 0, view: 0, armed: true };
  const players = [me];
  roam.sightPlayers = players;
  const dt = 0.1;
  const cap = Math.max(4, Math.ceil(peds.max / 4));
  const max = { cars: 0, loose: 0, peds: 0, bodies: 0, threats: 0, police: 0, vehicles: 0 };
  const gone = { bodies: 0, loose: 0, wrecks: 0, towed: 0, swept: 0 };
  const popped = [];
  const spooked = new Set();
  let watched = null, watchedUntil = Infinity, stillThere = false;
  let lastBodies = new Map(), lastLoose = new Map(), lastWrecks = new Map();
  const place = (x, z) => { me.x = roam.player.x = x; me.z = roam.player.z = z; };
  const near = (list, r) => list.filter((o) => Math.hypot(o.x - me.x, o.z - me.z) < r);
  const standing = () => peds.peds.filter((p) => p.state !== 'down' && p.state !== 'gone');
  // Nearly three minutes: 90 s of gunfire, blasts, bodies, carjackings and a police chase downtown; a fast travel
  // 1.6 km away for 35 s; back for 45 s more, watching one body past its time and then looking away.
  const T = 170;
  for (let step = 0; step * dt < T; step++) {
    const t = step * dt;
    const home = t < 90 || t >= 125;
    if (step === 0 || step === 900 || step === 1250) place(...(home ? HOME : AWAY));
    // The camera sweeps round, except while watching one body.
    if (!watched) me.view = me.heading = (t * 0.35) % (2 * Math.PI);
    roam.cam.yaw = me.view;
    const chaos = home && t < 130;
    const tick = (every) => step % Math.round(every / dt) === 0;
    if (chaos && tick(2)) roam.addThreat(me.x + 8, me.z, 40, 3); // gunfire
    if (chaos && tick(9)) roam.addThreat(me.x, me.z - 20, 30, 4, 'explosion');
    if (chaos && tick(4)) {
      const target = near(standing(), 45)[0];
      if (target) peds.hit(target.id, { from: [me.x, me.z], force: 2 });
    }
    if (chaos && tick(8)) {
      const car = near(traffic.cars, 80)[0];
      const st = car && traffic.takeCar(car.id, { bail: true }); // shot up or blasted: the driver bails and runs
      if (st) roam.vehicles.set(`traffic:${st.id}`, { id: `traffic:${st.id}`, x: st.x, z: st.z, driver: null });
    }
    // One body at the end of its time (down 100 s already): it stays while watched, and goes once the camera turns.
    if (step === 1320) {
      const p = near(standing(), 60).find((q) => Math.hypot(q.x - me.x, q.z - me.z) > SIGHT.close + 2);
      if (p) {
        peds.hit(p.id, { from: [me.x, me.z], force: 2 });
        p.downFor = 5;
        watched = p;
        me.view = me.heading = Math.atan2(p.x - me.x, -(p.z - me.z));
        watchedUntil = t + 30;
      }
    }
    if (watched && t >= watchedUntil && !stillThere) {
      stillThere = watched.state === 'down' && peds.peds.includes(watched);
      me.view = me.heading = me.view + Math.PI; // look away
    }
    const level = t >= 8 && t < 85 ? 2 : 0;
    if (tick(20)) { // a police car wrecked now and then
      const u = police.units.find((q) => !q.vehicle.wrecked && q.vehicle.health > 0);
      if (u) u.vehicle.health = 0;
    }
    roam.threats = roam.threats.filter((q) => (q.t -= dt) > 0);
    systems.update(dt, { obstacles: [], players, movers: [], idle: [], parked: new Map(), threats: roam.threats,
      suspects: [{ id: 'me', x: me.x, z: me.z, heading: me.heading, level, inVehicle: false, speed: 0 }] });
    roam.sweepVehicles(dt);
    for (const c of traffic.cars) if (c._spooked > 0) spooked.add(c.id);
    for (const e of systems.trafficEvents) {
      if (e.type !== 'towed') continue;
      gone.towed++;
      if (inSight(players, e.x, e.z)) popped.push(`towed in view at ${t.toFixed(1)}`);
    }
    // What went away this step, and whether the player could see it.
    const bodies = new Map(peds.peds.filter((p) => p.state === 'down' && p._hard).map((p) => [p.id, p]));
    for (const [id, p] of lastBodies) {
      if (bodies.has(id)) continue;
      gone.bodies++;
      if (!(p._overtime >= 240) && inSight(players, p.x, p.z, bodyRange) && nearestPlayer(players, p.x, p.z) < 220) {
        popped.push(`body ${id} at ${t.toFixed(1)}`);
      }
    }
    const loose = new Map(traffic._loose.map((l) => [l.driver, l.t ?? 0]));
    for (const [d, waited] of lastLoose) {
      if (loose.has(d)) continue;
      gone.loose++;
      // Where they were when they went (the driver object keeps its last place).
      if (waited + dt < 160 && inSight(players, d.x, d.z, 160)) popped.push(`driver at ${t.toFixed(1)}`);
    }
    const wrecks = new Map(police.units.filter((u) => u.vehicle.wrecked).map((u) => [u.id, u]));
    for (const [id, u] of lastWrecks) {
      if (wrecks.has(id)) continue;
      gone.wrecks++;
      if (u.wreckAge < POLICE.wreckKeep && inSight(players, u.vehicle.x, u.vehicle.z)) popped.push(`wreck ${id} at ${t.toFixed(1)}`);
    }
    lastBodies = bodies;
    lastLoose = loose;
    lastWrecks = wrecks;
    max.cars = Math.max(max.cars, traffic.cars.length);
    max.loose = Math.max(max.loose, traffic._loose.length);
    max.peds = Math.max(max.peds, peds.peds.length);
    max.bodies = Math.max(max.bodies, bodies.size);
    max.threats = Math.max(max.threats, roam.threats.length);
    max.police = Math.max(max.police, police.units.length);
    max.vehicles = Math.max(max.vehicles, roam.vehicles.size);
  }
  gone.swept = dropped.length;
  const report = JSON.stringify({ max, gone, spooked: spooked.size, left: roam.vehicles.size });
  // Bounded.
  assert.ok(max.cars <= 20, report);
  assert.ok(max.loose <= 24, report);
  assert.ok(max.peds <= peds.max, report);
  assert.ok(max.bodies <= cap + 4, report);
  assert.ok(max.threats <= 32, report);
  assert.ok(max.police <= POLICE.maxPursuit + POLICE.wreckLimit + 2 + 4, report);
  assert.ok(max.vehicles <= 13, report);
  // Things went away: bodies, runaway drivers, wrecked police cars, taken cars (all out of view).
  assert.ok(gone.bodies >= 5, report);
  assert.ok(gone.loose >= 3, report);
  assert.ok(gone.wrecks >= 1, report);
  assert.ok(gone.swept >= 5, report);
  assert.ok(roam.vehicles.size < max.vehicles, report);
  // Drivers react to the gunfire and blasts (flee, or bail out and run).
  assert.ok(spooked.size >= 3, report);
  // The watched body outlasted its time in view and went once the camera turned away.
  assert.ok(watched && stillThere, `watched body still down while in view: ${report}`);
  assert.ok(!(watched.state === 'down' && peds.peds.includes(watched)), 'gone after looking away');
  assert.deepEqual(popped, [], 'nothing vanished in view');
});

test('blood tracks let go of a walker that left the game', () => {
  const placed = [];
  const walker = { x: 0, z: 0, state: 'walk' };
  let list = [walker];
  const g = new GoreTracks({ place: (...a) => placed.push(a), pools: (out) => { out[0] = 0; out[1] = 0; out[2] = 1; out[3] = 0; return 1; },
    walkers: () => list });
  g.update(0);
  assert.equal(g.count, 1);
  list = []; // despawned where they stood: the object is never updated again
  for (let t = 0.1; t < 12; t += 0.1) g.update(t);
  assert.equal(g.count, 0);
});

test('EMS: one queue place per casualty, at most eight waiting', () => {
  const ems = Object.assign(Object.create(EmsSystem.prototype), { units: [{}, {}], queue: [] });
  for (let i = 0; i < 40; i++) assert.deepEqual(ems.request({ patient: { id: i % 12 } }), { queued: true });
  assert.ok(ems.queue.length <= 8);
  assert.equal(new Set(ems.queue.map((q) => q.patient.id)).size, ems.queue.length);
});

test('fire brigade: a fire that is out can be called in again; fire records of gone cars and cold buildings go', () => {
  const brigade = Object.assign(Object.create(FireBrigade.prototype), { called: new Map([['s:1', 1], ['c:2', 1]]), engines: [] });
  brigade.engines.push({ inc: { key: 'c:2' }, state: 'working' });
  brigade.review([]);
  assert.deepEqual([...brigade.called.keys()], ['c:2'], 'still being fought');
  brigade.engines[0].state = 'leaving';
  brigade.review([]);
  assert.equal(brigade.called.size, 0);

  const live = { id: 'a', burnt: false }, goneCar = { id: 'b', burnt: true };
  const point = (o) => ({ flame: 0, heat: 0, burnt: 0, ...o });
  const struct = (o) => ({ idle: 200, peak: 0, soot: [], soak: new Map(), s: { burning: 0, charred: 0, collapsed: false, roofCollapsed: false, broken: new Uint8Array(4), ...o } });
  const fire = Object.assign(Object.create(FireSystem.prototype), {
    vehicles: function* () { yield live; },
    cars: new Map([['a', { v: live, t: 3, p: point({ flame: 1 }) }], ['b', { v: goneCar, t: 9, p: point({ burnt: 1 }) }], ['c', { v: live, t: 0, p: point() }]]),
    points: new Set(), structures: new Map([[1, struct()], [2, struct({ charred: 0.4 })], [3, { ...struct(), idle: 10 }]]),
    decalsDirty: false,
  });
  for (const c of fire.cars.values()) fire.points.add(c.p);
  fire.prune();
  assert.deepEqual([...fire.cars.keys()], ['a']);
  assert.equal(fire.points.size, 1);
  assert.deepEqual([...fire.structures.keys()], [2, 3], 'only the untouched, long-cold record goes');
  fire.forgetVehicle('a');
  assert.equal(fire.cars.size, 0);
  assert.equal(fire.points.size, 0);
});

test('a lifted roadblock leaves its flares and strips until nobody can see them', () => {
  const chase = Object.assign(Object.create(PoliceChase.prototype), {
    roam: { player: { x: 0, z: 0, heading: 0 }, cam: { yaw: 0 } }, roadblocks: [], strips: [], leftovers: [],
    remote: { roadblocks: () => [], strips: () => [] },
  });
  const block = { x: 0, z: -60, flares: [[1, -55], [-1, -55]], units: [] };
  chase.strips.push({ x: 0, z: -50, heading: 0, length: 6, block });
  chase._leaveBehind(block);
  chase.strips.length = 0;
  assert.equal(chase.allRoadblocks().length, 1);
  assert.equal(chase.drawnStrips().length, 1);
  assert.equal(chase.allStrips().length, 0, 'lifted strips no longer puncture');
  chase._stepLeftovers(1);
  assert.equal(chase.leftovers.length, 1, 'still in view');
  chase.roam.cam.yaw = Math.PI;
  chase._stepLeftovers(1);
  assert.equal(chase.leftovers.length, 0);
});

test('far damaged buildings out of view are put back, a few at a time; near or visible damage stays', () => {
  const reset = [];
  const rec = (cx, cz) => ({ poly0: [[cx - 5, cz - 5], [cx + 5, cz - 5], [cx + 5, cz + 5], [cx - 5, cz + 5]] });
  const buildings = new Map([[1, rec(0, -50)], [2, rec(0, -900)], [3, rec(0, 900)], [4, rec(900, 900)], [5, rec(-900, 900)],
    [6, rec(700, 700)], [7, rec(-700, 700)]]);
  const dv = Object.assign(Object.create(DestructionView.prototype), {
    time: 10, roam: { player: { x: 0, z: 0, heading: 0, mode: 'foot' }, cam: { yaw: 0 }, blaze: null },
    state: { buildings, busy: new Set(), prepared: new Map(), reset: (id) => { reset.push(id); buildings.delete(id); } },
    dirty: new Map(), physics: { bodies: [] }, palettes: new Map(), origin: new Map(),
  });
  dv.restoreFar();
  assert.equal(reset.length, 4, 'four at a time');
  assert.ok(!reset.includes(1) && !reset.includes(2), 'near, or far ahead in view, stays');
  dv.time = 13;
  dv.restoreFar();
  assert.deepEqual([...buildings.keys()].sort(), [1, 2]);
});
