// The airport's living side: boarding any parked aircraft, hand-flown ground handling, theft of the military exhibits,
// the bounded air traffic and its crashes and wrecks, and the airport on the maps.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FLEET } from '../../public/golf/js/airshow-fleet.js';
import { FleetBook, FLEET_RULES, homeOf } from '../../public/golf/js/airport-fleet.js';
import { GROUND, boardingReach, canLeave, classifyArrival, doorPoint, freeStart, groundRoll, isMilitary, rotateSpeed } from '../../public/golf/js/airport-ground-roll.js';
import { AIR, AirTraffic, KINDS, RAMP, TAXI_GRAPH, activeRunway, onRunwayArea, taxiPath } from '../../public/golf/js/airport-air-traffic.js';
import { AirportLife, WRECK } from '../../public/golf/js/airport-life.js';
import { airportMapFeatures } from '../../public/golf/js/airport-ground-map.js';
import { RUNWAY, runwayFrame } from '../../public/golf/js/airport-ground-layout.js';
import { SURFACE } from '../../public/golf/js/config.js';

const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const RUNWAY_LENGTH = runwayFrame('14', '32').length;

test('every parked aircraft offers a boarding prompt at its door, and only there', () => {
  const book = new FleetBook();
  assert.equal(book.frames.length, FLEET.length);
  for (const f of book.frames) {
    const [x, z] = doorPoint(f.spec, f.x, f.z, f.heading);
    const c = book.candidate(x, z);
    assert.ok(c, `${f.spec.id}: prompt at the door`);
    assert.equal(c.kind, 'plane');
    assert.equal(c.frame, f);
    assert.match(c.label, isMilitary(f.spec) ? /^Steal / : f.spec.id === 'sky' ? /^Fly N5807R$/ : /^Board /);
    assert.ok(Math.hypot(c.x - x, c.z - z) < FLEET_RULES.reach);
    // well off the far wingtip there is no prompt for it
    const [fx, fz] = doorPoint(f.spec, f.x, f.z, f.heading + Math.PI);
    const far = book.candidate(fx + (fx - f.x) * 3, fz + (fz - f.z) * 3);
    assert.ok(!far || far.frame !== f, `${f.spec.id}: no prompt from the far side`);
  }
  assert.deepEqual([...FLEET.filter(isMilitary).map((s) => s.name)].sort(), ['Eclipse', 'Kestrel', 'Nightfall']);
});

test('taken, left and restored airframes; empty stands refill only far away and out of view', () => {
  const book = new FleetBook();
  const kestrel = book.frames.find((f) => f.spec.id === 'falcon');
  assert.equal(book.take(kestrel), kestrel);
  assert.equal(book.take(kestrel), null, 'not twice');
  assert.equal(book.candidate(...doorPoint(kestrel.spec, kestrel.x, kestrel.z, kestrel.heading)), null, 'no prompt for a plane in flight');
  book.leave(kestrel, 4000, 2500, 1.2, 10);
  assert.equal(kestrel.state, 'parked');
  assert.equal(kestrel.home, false);
  const [hx, hz] = homeOf(kestrel.spec);
  // the player is near the stand: nothing appears
  book.tidy(hx + 100, hz, () => false);
  assert.equal(book.frames.filter((f) => f.spec.id === 'falcon').length, 1);
  // far, but the stand is in view: nothing appears
  book.tidy(hx + 2000, hz, () => true);
  assert.equal(book.frames.filter((f) => f.spec.id === 'falcon').length, 1);
  // far and out of view: a fresh Kestrel on its stand, and the one left at 4000, 2500 stays
  book.tidy(hx + 2000, hz, () => false);
  const kestrels = book.frames.filter((f) => f.spec.id === 'falcon');
  assert.equal(kestrels.length, 2);
  assert.ok(kestrels.some((f) => f.home && f.x === hx) && kestrels.some((f) => f.x === 4000));
  // restore puts an airframe ended in the air back where it was boarded
  const twin = book.frames.find((f) => f.spec.id === 'twin');
  const at = [twin.x, twin.z];
  book.take(twin);
  book.restore(twin);
  assert.deepEqual([twin.x, twin.z, twin.state], [...at, 'parked']);
  // lost airframes go, and the number of aircraft left around the map is bounded
  book.lose(twin);
  for (let i = 0; i < 12; i++) {
    const f = book.frames.find((a) => a.state === 'parked' && a.home && a.spec.id === 'sky') ?? book.frames.find((a) => a.state === 'parked' && a.home);
    book.take(f);
    book.leave(f, 100 * i, 0, 0, i);
    book.tidy(1e5, 1e5, () => false);
  }
  assert.ok(!book.frames.includes(twin));
  assert.ok(book.frames.filter((f) => f.state === 'parked' && !f.home).length <= FLEET_RULES.keepLeft);
  assert.ok(book.frames.length <= FLEET.length + FLEET_RULES.keepLeft);
});

test('hand-flown ground handling: taxi, brake, steer, and every type lifts off inside runway 14/32', () => {
  for (const spec of FLEET) {
    const f = { ...freeStart(0, 0, 0), phase: 'ground' };
    let t = 0;
    while (f.phase === 'ground' && t < 120) { groundRoll(f, spec, 1 / 30, { lift: f.speed >= rotateSpeed(spec) ? 1 : 0, boost: true }); t += 1 / 30; }
    assert.equal(f.phase, 'cruise', `${spec.id} flies`);
    const roll = Math.hypot(f.x, f.z);
    assert.ok(roll < RUNWAY_LENGTH - 150, `${spec.id} rolls ${roll.toFixed(0)} m`);
    assert.ok(f.altitude > 0 && f.climb > 0);
    assert.ok(GROUND[spec.id], spec.id);
  }
  const spec = FLEET[0];
  const f = { ...freeStart(0, 0, 0), phase: 'ground' };
  for (let i = 0; i < 300; i++) groundRoll(f, spec, 1 / 30, { lift: 1 });
  assert.ok(f.speed > 5 && f.speed <= GROUND.sky.taxi + 0.01, `taxi speed ${f.speed}`);
  assert.equal(f.phase, 'ground', 'taxi power alone never flies');
  const h0 = f.heading;
  for (let i = 0; i < 60; i++) groundRoll(f, spec, 1 / 30, { lift: 1, steer: 1 });
  assert.ok(f.heading - h0 > 0.4, 'steers right');
  assert.equal(canLeave(f), false, 'no getting out while rolling');
  for (let i = 0; i < 84; i++) groundRoll(f, spec, 1 / 30, { lift: -1 });
  assert.ok(Math.abs(f.speed) < 1.2);
  assert.equal(canLeave(f), true);
  for (let i = 0; i < 120; i++) groundRoll(f, spec, 1 / 30, { lift: -1 });
  assert.ok(f.speed < -0.5, 'holding S at a stop pushes back slowly');
});

test('hand-flown arrivals: gentle field landings are landings, steep ones and water are crashes', () => {
  const spec = FLEET[0];
  const world = (s) => ({ surfaceAt: () => s });
  const ground = { kind: 'ground', point: [0, 0, 0] };
  const f = { x: 0, z: 0, climb: -1.2, bank: 0.05, speed: 30 };
  assert.equal(classifyArrival(ground, f, spec, world(SURFACE.ROUGH)).kind, 'touchdown');
  assert.equal(classifyArrival(ground, { ...f, climb: -6 }, spec, world(SURFACE.ROUGH)).kind, 'ground');
  assert.equal(classifyArrival(ground, f, spec, world(SURFACE.WATER)).kind, 'ground');
  assert.equal(classifyArrival({ kind: 'building' }, f, spec, world(SURFACE.ROUGH)).kind, 'building');
});

test('boarding reach runs along the left of the fuselage', () => {
  for (const spec of FLEET) {
    const [x, z] = doorPoint(spec, 0, 0, 0);
    assert.ok(x < 0, `${spec.id} door on the left`);
    assert.ok(boardingReach(spec, 0, 0, 0, x, z).d < 0.01);
  }
});

test('air traffic stays bounded over an hour and a half and uses runway 14/32 and its taxiways', () => {
  for (const spot of RAMP) {
    const i = TAXI_GRAPH.nodes.findIndex((n) => Math.hypot(n.x - spot.at[0], n.z - spot.at[1]) < 2);
    for (const end of [TAXI_GRAPH.runway[0], TAXI_GRAPH.runway.at(-1)]) assert.ok(taxiPath(i, end)?.length > 2, `${spot.id} to the runway`);
  }
  assert.equal(activeRunway([0, 0]).id, '14');
  const t = new AirTraffic({ rng: seeded(11) });
  const seen = new Set();
  let landings = 0, departures = 0;
  for (let s = 0; s < 5400; s += 0.2) {
    t.step(0.2, { wind: [0, 0], focus: [5150, 3330] });
    assert.ok(t.planes.length <= AIR.max);
    assert.ok(t.count((p) => KINDS[p.kind].cruiseLevel) <= AIR.cruise);
    assert.ok(t.count((p) => KINDS[p.kind].local) <= AIR.local);
    for (const p of t.planes) {
      seen.add(p.kind);
      assert.ok(Math.hypot(p.x - 1500, p.z - 1000) <= AIR.despawn + 300, `despawned beyond the ring: ${p.kind} ${p.phase} ${p.x | 0},${p.z | 0} at ${s | 0}`);
      if (p.kind === 'heavy' || p.kind === 'airliner') assert.ok(p.y > 9000 && p.phase === 'transit', 'airliners stay at cruise level');
      if (p.onGround) assert.ok(onRunwayArea(p.x, p.z, 80) || Math.hypot(p.x - 5150, p.z - 3300) < 300, 'on the field');
    }
    for (const e of t.takeEvents()) {
      if (e.type === 'touchdown') { landings++; assert.ok(onRunwayArea(e.x, e.z, 2)); }
      if (e.type === 'radio' && /departing/.test(e.text)) departures++;
      assert.doesNotMatch(e.text ?? '', /United|Delta Air|American|Southwest|Cessna|Beech|Boeing|Airbus|King Air|Skyhawk|Citation/);
    }
  }
  for (const kind of ['airliner', 'fighter', 'single']) assert.ok(seen.has(kind), kind);
  assert.ok(landings >= 1 && departures >= 1, `${landings} landings, ${departures} departures`);
  const b = new AirTraffic({ rng: seeded(3) });
  assert.ok(b.spawn('bomber'));
  assert.ok(b.planes[0].y - 238 > 600 && b.planes[0].y - 238 < 1400, 'the bomber passes low');
  assert.equal(b.spawn('fighter') && b.planes.filter((p) => p.kind === 'fighter').length, 2, 'fighters come in pairs');
});

test('arrivals go around when the player is on the runway; traffic turns away from the player in the air', () => {
  const t = new AirTraffic({ rng: seeded(5) });
  t.enabled = false;
  const p = t.spawn('single', { runway: '14', distance: 2500 });
  for (let s = 0; s < 20 && p.phase === 'final'; s += 0.1) t.step(0.1, { blockRunway: true });
  assert.equal(p.phase, 'transit');
  assert.ok(t.takeEvents().some((e) => e.type === 'radio' && /going around/.test(e.text)));
  const q = t.spawn('fighter', { bearing: 90, offset: 0, along: -3000 });
  const me = { flying: true, x: q.x + 1500, y: q.y, z: q.z, heading: -Math.PI / 2, speed: 60, vy: 0, span: 11 };
  let closest = Infinity;
  for (let s = 0; s < 20; s += 0.05) {
    me.x += Math.sin(me.heading) * me.speed * 0.05;
    t.step(0.05, { player: me });
    closest = Math.min(closest, Math.hypot(q.x - me.x, q.y - me.y, q.z - me.z));
  }
  assert.ok(q.avoided >= 1, 'the fighter saw the player');
  assert.ok(closest > 30, `missed by ${closest.toFixed(0)} m`);
});

test('shot-down traffic burns, the crew ejects from a military jet, and the wreck is cleared', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.5, 7000);
  camera.position.set(5150, 300, 3300);
  camera.lookAt(5150, 300, 2000); // looking north, away from where the jet comes down
  const calls = [];
  let focus = [5150, 3300];
  const r = {
    scene, camera, time: 0, paused: false, player: { x: 5150, z: 3300, mode: 'foot' }, playerId: 'me', heatState: { value: 0, level: 0, quiet: 0 },
    world: { terrainHeightAt: () => 240, heightAt: () => 240, buildingAt: () => null, course: { destructibles: [] }, surfaceAt: () => 0, inBounds: () => true },
    game: { sound: null }, hud: { toast: (t) => calls.push(['toast', t]) }, renderer: null, focusXZ: () => focus, myVehicle: () => null,
    blaze: { pourAt: (...a) => calls.push(['pour', ...a]), igniteAt: (...a) => calls.push(['ignite', ...a]) },
    reportHeat: () => {}, systems: { police: { noteIncident: (...a) => calls.push(['incident', ...a]) } },
    chase: { reportCrime: (...a) => { calls.push(['crime', ...a]); r.heatState.value += 40; r.heatState.level = 2; } },
  };
  const air = { active: false, state: null, spec: null };
  const life = new AirportLife(r, air);
  life.traffic.enabled = false;
  const jet = life.traffic.spawn('fighter', { bearing: 180, offset: 0, along: 23000 });
  jet.y = 600;
  life.step(0.1);
  // a rifle burst from below: smoke, then fire and the engines out
  const origin = [jet.x, jet.y - 200, jet.z + 40];
  const dir = [jet.x - origin[0], jet.y - origin[1], jet.z - origin[2]];
  const len = Math.hypot(...dir);
  for (let i = 0; i < 12 && !jet.stricken; i++) life.shot({ weapon: 'rifle', origin, dir: dir.map((d) => d / len), hits: [], t: 0 });
  assert.ok(jet.stricken && jet.fire && jet.engineOut);
  let crashed = false, ejected = 0;
  for (let s = 0; s < 120 && !crashed; s += 0.1) {
    life.step(0.1);
    ejected = Math.max(ejected, life.traffic.chutes.length);
    crashed = life.wrecks.length > 0;
  }
  assert.ok(crashed, 'came down');
  assert.ok(ejected >= 1 && ejected <= 4, 'the crew got out');
  assert.ok(calls.some((c) => c[0] === 'pour') && calls.some((c) => c[0] === 'ignite'), 'fuel fire through the fire system');
  const w = life.wrecks[0];
  assert.ok(w.burning);
  // the player stands 300 m east of the wreck, looking further east
  focus = [w.x + 300, w.z];
  camera.position.set(w.x + 300, w.y + 2, w.z);
  camera.lookAt(w.x + 1300, w.y + 2, w.z);
  for (let s = 0; s < WRECK.burn + 5; s += 0.5) life.step(0.5);
  assert.ok(!w.burning, 'burns out');
  for (let s = 0; s < WRECK.smoulder; s += 0.5) life.step(0.5);
  assert.equal(life.wrecks.length, 0, 'cleared once out of view');
  // far away, a fresh wreck is cleared soon
  life.addWreck([focus[0] + 5000, 240, focus[1]], 'sky', 0);
  for (let s = 0; s < 25; s += 0.5) life.step(0.5);
  assert.equal(life.wrecks.length, 0);
  // stealing a military exhibit brings a three-star response
  const kestrel = life.fleet.book.frames.find((f) => f.spec.id === 'falcon');
  life.stolen(kestrel);
  const crime = calls.find((c) => c[0] === 'crime');
  assert.ok(crime && crime[5].officers >= 1 && crime[6].immediate);
  assert.ok(r.heatState.value >= 70 && r.heatState.level >= 3, `heat ${r.heatState.value}`);
  assert.ok(life.lines.some((t) => /military aircraft/.test(t)));
  life.dispose();
});

test('the airport is drawn on the maps: runway, taxiways, aprons, buildings and a label', () => {
  const air = airportMapFeatures();
  assert.equal(air.runways.length, 1);
  assert.equal(air.runways[0].poly.length, 4);
  const [a, b] = air.runways[0].centre;
  assert.ok(Math.abs(Math.hypot(b[0] - a[0], b[1] - a[1]) - RUNWAY_LENGTH) < 1);
  assert.ok(air.taxiways.length > 3 && air.aprons.length > 0 && air.buildings.length > 5);
  assert.ok(Math.hypot(air.label[0] - 5150, air.label[1] - 3100) < 600, 'label by the runway');
  assert.ok(Math.hypot(air.lot[0] - air.terminal[0], air.lot[1] - air.terminal[1]) < 40, 'the car park is at the terminal');
  assert.ok(RUNWAY.width > 20);
});
