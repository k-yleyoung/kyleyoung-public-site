import test from 'node:test';
import assert from 'node:assert/strict';
import { HEAT, POLICE, newHeat, report, heatStep, clearHeat, levelFor, timeToClearHeat, Police } from '../../public/golf/js/wanted.js';
import { makeWorld } from './helpers.mjs';
import { pointInPolygon } from '../../public/golf/js/world.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { policeVehicleApi } from '../../public/golf/js/roam-combat.js';
import { rect, seeded, fakeVehicles, ZONE } from './combat-helpers.mjs';
import { distToPolyline } from './drive-helpers.mjs';

// --- Heat ------------------------------------------------------------------------------------

test('heat starts cold', () => {
  assert.deepEqual(newHeat(), { value: 0, level: 0, quiet: 0 });
});

test('events add their documented amounts and map to levels', () => {
  assert.deepEqual(Object.keys(HEAT.events).sort(), ['brandish', 'hitCar', 'hitPed', 'kill', 'register', 'robbery', 'shot', 'theft']);
  assert.equal(levelFor(HEAT.events.brandish), 1);
  assert.equal(report(newHeat(), 'robbery'), 18);
  for (const [event, points] of Object.entries(HEAT.events)) {
    const h = newHeat();
    assert.equal(report(h, event), points, event);
    assert.equal(h.value, points);
  }
  assert.ok(HEAT.events.shot < HEAT.events.hitCar && HEAT.events.hitCar < HEAT.events.theft);
  assert.ok(HEAT.events.theft < HEAT.events.hitPed && HEAT.events.hitPed < HEAT.events.kill);
  const register = newHeat();
  report(register, 'register');
  assert.equal(register.level, 2);
  const h = newHeat();
  assert.equal(report(h, 'nonsense'), 0);
  assert.equal(h.value, 0);
  report(h, 'shot');
  assert.equal(h.level, 0);
  report(h, 'shot');
  report(h, 'shot');
  assert.equal(h.level, 1);
  report(h, 'kill');
  assert.equal(h.level, 2);
  report(h, 'kill');
  assert.equal(h.level, 3);
  for (let i = 0; i < 20; i++) report(h, 'kill');
  assert.equal(h.value, HEAT.max);
  assert.equal(h.level, 3);
  assert.equal(levelFor(0), 0);
  assert.equal(levelFor(HEAT.levels[0]), 1);
  assert.equal(levelFor(HEAT.levels[1]), 2);
  assert.equal(levelFor(HEAT.levels[2]), 3);
});

test('events by or against protected players, or inside safe zones, add nothing', () => {
  const world = makeWorld({ zones: [ZONE] });
  for (const event of Object.keys(HEAT.events)) {
    const h = newHeat();
    assert.equal(report(h, event, { protected: true }), 0);
    assert.equal(report(h, event, { targetProtected: true }), 0);
    assert.equal(report(h, event, { world, at: [80, 0] }), 0);
    assert.equal(h.value, 0);
    assert.ok(report(h, event, { world, at: [0, 0] }) > 0);
  }
});

test('heat holds for a grace period, decays out of sight, and level 0 clears it', () => {
  const h = newHeat();
  report(h, 'kill');
  report(h, 'kill');
  assert.equal(h.level, 2);
  const start = h.value;
  for (let t = 0; t < HEAT.grace - 0.5; t += 0.1) heatStep(h, 0.1, { seen: false });
  assert.equal(h.value, start);
  // Seen: no decay, and the grace starts again.
  for (let t = 0; t < 30; t += 0.1) heatStep(h, 0.1, { seen: true });
  assert.equal(h.value, start);
  for (let t = 0; t < HEAT.grace - 0.5; t += 0.1) heatStep(h, 0.1, { seen: false });
  assert.equal(h.value, start);
  // Out of sight long enough: falls through the levels to zero.
  const levels = [];
  for (let t = 0; t < 120; t += 0.1) {
    heatStep(h, 0.1, { seen: false });
    if (levels.at(-1) !== h.level) levels.push(h.level);
  }
  assert.deepEqual(levels, [2, 1, 0]);
  assert.deepEqual(h, { value: 0, level: 0, quiet: h.quiet });
});

test('dropping to level 0 clears the leftover heat at once', () => {
  const h = newHeat();
  report(h, 'theft');
  assert.equal(h.level, 1);
  let cleared = false;
  for (let t = 0; t < 60 && !cleared; t += 0.1) {
    heatStep(h, 0.1, { seen: false });
    if (h.level === 0) { assert.equal(h.value, 0); cleared = true; }
  }
  assert.ok(cleared);
  clearHeat(report(h, 'kill') && h);
  assert.deepEqual([h.value, h.level], [0, 0]);
});

test('small incidents survive intervening frames and can build into an alert', () => {
  const heat = newHeat();
  report(heat, 'shot');
  for (let i = 0; i < 60; i++) heatStep(heat, 1 / 60);
  assert.equal(heat.value, HEAT.events.shot);
  assert.equal(heat.level, 0);
  report(heat, 'shot');
  assert.equal(heat.level, 1);
  heatStep(heat, HEAT.grace + 0.1);
  assert.equal(heat.level, 0);
  assert.equal(heat.value, 0);

  report(heat, 'shot');
  heatStep(heat, HEAT.grace + 1);
  assert.ok(heat.value > 0 && heat.value < HEAT.events.shot);
  heatStep(heat, 3);
  assert.equal(heat.value, 0);
});

test('heatStep tolerates a long frame', () => {
  const h = newHeat();
  report(h, 'kill');
  heatStep(h, 1000, { seen: false });
  assert.deepEqual([h.value, h.level], [0, 0]);
});

test('clearance time includes the current grace period and resets when police see the player', () => {
  const heat = newHeat();
  assert.equal(timeToClearHeat(heat), 0);
  report(heat, 'register');
  const initial = HEAT.grace + (HEAT.events.register - HEAT.levels[0]) / HEAT.decay;
  assert.equal(timeToClearHeat(heat), initial);
  heatStep(heat, 4);
  assert.equal(timeToClearHeat(heat), initial - 4);
  heatStep(heat, 1, { seen: true });
  assert.equal(timeToClearHeat(heat), initial);
  heatStep(heat, initial + 0.1);
  assert.equal(timeToClearHeat(heat), 0);
});

test('a dispatched car gets a bounded response window and lost contact uses the normal search timer', () => {
  const heat = newHeat();
  report(heat, 'theft');
  assert.ok(timeToClearHeat(heat, { dispatching: true }) > timeToClearHeat(heat));
  heatStep(heat, HEAT.grace + 3, { dispatching: true });
  assert.equal(heat.level, 1);
  heatStep(heat, 0.5, { seen: true, dispatching: true });
  assert.equal(heat.quiet, 0);
  heatStep(heat, HEAT.grace, { seen: false });
  assert.equal(heat.level, 1);
  heatStep(heat, 1, { seen: false });
  assert.equal(heat.level, 0, 'losing sight after contact has no additional dispatch hold');
});

// --- Police ----------------------------------------------------------------------------------

/** A 5 x 5 grid of junctions 90 m apart with roads between neighbours. */
function gridCourse() {
  const G = [-180, -90, 0, 90, 180];
  const junctions = [];
  for (const z of G) for (const x of G) junctions.push([x, z]);
  const roads = [];
  const idx = (i, k) => k * 5 + i;
  let id = 1;
  for (let k = 0; k < 5; k++) for (let i = 0; i < 5; i++) {
    const add = (j2) => {
      const [ax, az] = junctions[idx(i, k)];
      const [bx, bz] = junctions[j2];
      const pts = [[ax, az], [(2 * ax + bx) / 3, (2 * az + bz) / 3], [(ax + 2 * bx) / 3, (az + 2 * bz) / 3], [bx, bz]];
      roads.push({ id: id++, name: '', kind: 'residential', lanes: 2, width: 7, speed: 11, oneway: false, pts, a: idx(i, k), b: j2 });
    };
    if (i < 4) add(idx(i + 1, k));
    if (k < 4) add(idx(i, k + 1));
  }
  return { roads, junctions };
}

const course = gridCourse();
const roadDist = (x, z) => Math.min(...course.roads.map((r) => distToPolyline(x, z, r.pts)));
const plainWorld = makeWorld({});

function newPolice(world = plainWorld, seed = 7, extra = {}) {
  return new Police(course, world, { rng: seeded(seed), vehicleApi: fakeVehicles, ...extra });
}

/** Run the police for `seconds`, calling `each(result, t)` after every step. */
function run(police, suspects, seconds, each, ctx = {}, dt = 1 / 30) {
  for (let t = 0; t < seconds; t += dt) {
    const s = typeof suspects === 'function' ? suspects(t) : suspects;
    const result = police.step(dt, { suspects: s, ...ctx });
    if (each?.(result, t) === false) return t;
  }
  return seconds;
}

const suspect = (more = {}) => ({ id: 'p1', x: -87, z: -40, heading: 0, level: 1, protected: false, inVehicle: false, ...more });
const stationaryVehicles = { ...fakeVehicles, vehicleStep() {} };

test('the Police needs an injected vehicle API', () => {
  assert.throws(() => new Police(course, plainWorld, { rng: seeded(1) }), TypeError);
});

test('no heat, no police', () => {
  const police = newPolice();
  run(police, [suspect({ level: 0 })], 5);
  assert.equal(police.units.length, 0);
});

test('units are requested by level, with a global cap', () => {
  for (const level of [1, 2, 3]) {
    const police = newPolice();
    run(police, [suspect({ level })], 6);
    assert.equal(police.units.length, level, `level ${level}`);
  }
  const police = newPolice();
  run(police, [suspect({ level: 3 }), suspect({ id: 'p2', x: 87, z: 40, level: 3 })], 10);
  assert.equal(police.units.length, 5);
});

test('units spawn on a road 150 to 300 m away and behind the suspect when possible', () => {
  let behind = 0;
  let total = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const police = newPolice(plainWorld, seed);
    const s = suspect({ level: 3, heading: Math.PI / 2 }); // facing east
    police.step(1 / 30, { suspects: [s] });
    for (const u of police.units) {
      const v = u.vehicle;
      const d = Math.hypot(v.x - s.x, v.z - s.z);
      assert.ok(d >= 150 && d <= 300, `spawned ${d.toFixed(1)} m away`);
      assert.ok(roadDist(v.x, v.z) < 0.5, 'on a road');
      assert.equal(v.kind, 'police');
      total++;
      if (v.x < s.x) behind++;
    }
  }
  assert.ok(total > 0);
  assert.ok(behind / total > 0.8, `${behind} of ${total} behind`);
});

test('dispatch uses a connected drive instead of spawning on an isolated parallel road', () => {
  const disconnected = { roads: [
    { kind: 'residential', pts: [[-180, 0], [180, 0]] },
    { kind: 'residential', pts: [[140, 25], [180, 25]] },
  ] };
  const police = new Police(disconnected, plainWorld, { rng: () => 0.25, vehicleApi: stationaryVehicles });
  police.step(1 / 30, { suspects: [suspect({ x: 0, z: 0, heading: Math.PI })] });
  const [unit] = police.units;
  assert.ok(unit, 'found a reachable origin');
  assert.equal(unit.vehicle.z, 0);
  assert.ok(Math.abs(unit.vehicle.x) >= POLICE.spawnMin);
  assert.deepEqual(unit.path.at(-1), [0, 0]);
  assert.ok(unit.vehicle.x * Math.sin(unit.vehicle.heading) < 0, 'starts facing down the chosen route');
});

test('failed dispatch attempts back off and a blocked assigned cruiser cannot hold an alert indefinitely', () => {
  const tiny = { roads: [{ kind: 'residential', pts: [[-8, 0], [8, 0]] }] };
  const stranded = new Police(tiny, plainWorld, { rng: () => 0.25, vehicleApi: stationaryVehicles });
  const spawn = stranded._spawn.bind(stranded);
  let attempts = 0;
  stranded._spawn = (wanted) => { attempts++; return spawn(wanted); };
  run(stranded, [suspect({ x: 0, z: 0 })], 3.5);
  assert.equal(stranded.units.length, 0);
  assert.ok(attempts >= 3 && attempts <= 4, `only retries once a second, got ${attempts}`);

  const heat = newHeat();
  report(heat, 'theft');
  const police = newPolice(plainWorld, 7, { vehicleApi: stationaryVehicles });
  const target = suspect({ x: -90, z: -30 });
  run(police, () => [{ ...target, level: heat.level }], HEAT.dispatchGrace + 1.5, ({ seen }, t) => {
    assert.deepEqual(seen, []);
    const dispatching = police.units.some(u => u.suspectId === target.id && u.state === 'chase');
    heatStep(heat, 1 / 30, { dispatching });
    if (t < HEAT.dispatchGrace - 0.1) assert.equal(heat.level, 1);
  });
  assert.equal(heat.level, 0);
  assert.ok(police.units.every(u => u.state === 'leave'));
});

test('a unit drives the roads to a suspect on foot, leaves the road near them and arrests them', () => {
  const police = newPolice();
  const s = suspect();
  let arrestAt = null;
  let closest = Infinity;
  let offRoadFar = 0;
  let sirenSeen = false;
  run(police, [s], 120, (r, t) => {
    for (const u of police.units) {
      const v = u.vehicle;
      const d = Math.hypot(v.x - s.x, v.z - s.z);
      closest = Math.min(closest, d);
      if (d > 45 && roadDist(v.x, v.z) > 4.5) offRoadFar++;
    }
    if (r.sirens.length) sirenSeen = true;
    if (r.arrests.length) { assert.deepEqual(r.arrests, ['p1']); arrestAt = t; return false; }
    return true;
  });
  assert.ok(sirenSeen);
  assert.equal(offRoadFar, 0, 'cut across country while far away');
  assert.ok(closest < POLICE.footFrom + 1, `closest ${closest.toFixed(1)}`);
  assert.ok(arrestAt != null && arrestAt < 90, `arrest at ${arrestAt}`);
});

test('a police car stops a car length short of someone standing on foot, on a wet road too', () => {
  for (const wetness of [0, 1]) {
    const police = newPolice(), s = suspect();
    let closest = Infinity;
    for (let k = 0; k < 90 * 60; k++) {
      police.step(1 / 60, { suspects: [s], wetness });
      for (const u of police.units) closest = Math.min(closest, Math.hypot(u.vehicle.x - s.x, u.vehicle.z - s.z));
    }
    assert.ok(closest > 5 && closest < POLICE.footFrom + 3, `wetness ${wetness}: ${closest.toFixed(1)} m`);
  }
});

test('a car stops short only where it sees someone on foot: with a house between them it keeps coming', () => {
  const house = [{ id: 1, height: 6, poly: rect(-100, -20, -80, -12) }];
  for (const [world, off] of [[plainWorld, POLICE.footFrom], [makeWorld({ buildings: house }), POLICE.stopFrom]]) {
    const police = newPolice(world, 7, { vehicleApi: stationaryVehicles }), s = suspect({ x: -90, z: -35 });
    police.applySnapshot([['police-1', -90, -70, 0, 0, 0, 'p1', 100]]);
    assert.deepEqual(police.step(0.1, { suspects: [s] }).seen, ['p1']); // first seen from the open side
    police.applySnapshot([['police-1', -90, 0, 0, 0, 0, 'p1', 100]]);
    police.units[0].replanIn = 0;
    police.step(0.1, { suspects: [s] });
    const [x, z] = police.units[0].path.at(-1);
    assert.ok(Math.abs(Math.hypot(x + 90, z + 35) - off) < 0.6, `${off} m: ${Math.hypot(x + 90, z + 35).toFixed(1)}`);
  }
});

test('no arrest of a suspect who keeps moving on foot or in a vehicle', () => {
  for (const variant of ['moving', 'vehicle']) {
    const police = newPolice();
    let arrests = 0;
    run(police, (t) => [variant === 'moving'
      ? suspect({ x: -87, z: -40 + 3 * Math.sin(t), heading: 0 })
      : suspect({ inVehicle: true, speed: 8 })], 90, (r) => { arrests += r.arrests.length; });
    assert.equal(arrests, 0, variant);
  }
});

test('host capture needs sustained contact, including when a driver stops', () => {
  const police = newPolice(plainWorld, 7, { vehicleApi: stationaryVehicles });
  const s = suspect({ inVehicle: true, speed: 0, grounded: true });
  police.applySnapshot([['police-1', -90, 90, 0, 0, 0, 'p1', 100]]);
  assert.deepEqual(police.step(5, { suspects: [s] }).arrests, []);
  police.applySnapshot([['police-1', -87, -36, 0, 0, 0, 'p1', 100]]);
  assert.deepEqual(police.step(1.5, { suspects: [s] }).arrests, []);
  assert.deepEqual(police.step(0.5, { suspects: [{ ...s, grounded: false }] }).arrests, []);
  assert.deepEqual(police.step(1.5, { suspects: [s] }).arrests, []);
  assert.deepEqual(police.step(0.5, { suspects: [s] }).arrests, ['p1']);
});

test('a wrecked cruiser frees a pursuit slot and cannot see, arrest or sound a siren', () => {
  const police = newPolice(plainWorld, 7, { max: 1, vehicleApi: stationaryVehicles });
  police.applySnapshot([['police-1', -87, -36, 0, 8, 0, 'p1', 0]]);
  assert.equal(police.units[0].siren, false);
  assert.equal(police.units[0].vehicle.speed, 0);
  const result = police.step(3, { suspects: [suspect()] });
  const [mobile, wreck] = police.units;
  assert.equal(wreck.id, 'police-1');
  assert.equal(wreck.vehicle.health, 0);
  assert.ok(mobile && mobile.id !== wreck.id);
  assert.deepEqual(result.seen, []);
  assert.deepEqual(result.arrests, []);
  assert.ok(!result.sirens.includes(wreck.id));
  // 12 Dec 2026: a wreck the player can see stays until they look away (despawn-sight.js), for at most wreckKeep.
  police.step(POLICE.wreckTime, { suspects: [suspect()] });
  assert.deepEqual(police.units.map((u) => u.id), [mobile.id, wreck.id], 'kept while in view, 4 m away');
  police.step(1 / 30, { suspects: [suspect()], players: [{ x: 300, z: 300, heading: 0 }] });
  assert.deepEqual(police.units.map((u) => u.id), [mobile.id]);
});

test('police never chase a protected suspect, and units already chasing give up', () => {
  const police = newPolice();
  run(police, [suspect({ level: 3, protected: true })], 10);
  assert.equal(police.units.length, 0);
  run(police, [suspect({ level: 3 })], 10);
  assert.equal(police.units.length, 3);
  let arrests = 0;
  run(police, [suspect({ level: 3, protected: true })], 60, (r) => {
    arrests += r.arrests.length;
    assert.deepEqual(r.sirens, []);
  });
  assert.equal(arrests, 0);
  for (const u of police.units) assert.equal(u.state, 'leave');
});

test('units give up when heat reaches 0 and are removed 250 m from every player', () => {
  const police = newPolice();
  const s = suspect({ x: -170, z: -170, level: 2 });
  run(police, [s], 40);
  assert.equal(police.units.length, 2);
  let gone = null;
  // 12 Dec 2026: nothing despawns in view (despawn-sight.js). These fake cars never move, so they stay beside the
  // player: given up after giveUpAfter, they wait to be out of sight, and go anyway at three times that.
  // 27 Dec: units stop 9 m from someone on foot and can drive off from there, so the test puts them bumper to toe.
  for (const [k, u] of police.units.entries()) Object.assign(u.vehicle, { x: s.x + (k ? 4 : -4), z: s.z, heading: k ? -Math.PI / 2 : Math.PI / 2, speed: 0 });
  run(police, [{ ...s, level: 0 }], 400, (r, t) => {
    assert.deepEqual(r.sirens, []);
    for (const u of police.units) assert.equal(u.state, 'leave');
    if (police.units.length === 0) { gone = t; return false; }
    return true;
  });
  assert.ok(gone != null, 'units never left');
  assert.ok(gone > POLICE.giveUpAfter * 3 - 1, `gone at ${gone}`);
  // Out of the player's sight they go at giveUpAfter (or at once 250 m from every player).
  const again = newPolice();
  run(again, [s], 40);
  let left = null;
  run(again, [{ ...s, level: 0 }], 200, (r, t) => {
    if (again.units.length === 0) { left = t; return false; }
    return true;
  }, { players: [{ x: s.x + 40, z: s.z, heading: 0 }] }); // 40 m off, looking north, away from them
  assert.ok(left != null && left < POLICE.giveUpAfter + 1, `left at ${left}`);
});

test('a unit is not removed while one of its officers on foot is in view, even with the car out of sight', () => {
  // npc-officers.js drops a crew with its unit: an officer in view would vanish on the spot.
  const s = suspect({ x: -170, z: -170, level: 2 });
  const players = [{ x: s.x + 40, z: s.z, heading: 0 }]; // looking north, away from the cars
  const leaveAll = (police) => { run(police, [s], 40); return run(police, [{ ...s, level: 0 }], 200, () => police.units.length > 0, { players }); };
  let watched = true;
  const police = newPolice();
  police.crewSeen = () => watched;
  const t = leaveAll(police);
  assert.equal(t, 200, 'kept while an officer is seen');
  assert.ok(police.units.length > 0);
  watched = false;
  run(police, [{ ...s, level: 0 }], 1, null, { players });
  assert.equal(police.units.length, 0, 'gone once nobody can see them');
});

test('units hold at the edge of a safe zone and never drive into it', () => {
  // Only school grounds are off limits to police (owner decision, 12 Dec 2026).
  const zone = { kind: 'school', name: 'Test School', poly: rect(-130, -75, -50, -5) };
  const world = makeWorld({ zones: [zone] });
  const police = newPolice(world);
  const s = suspect({ level: 3 }); // (-87, -40) is inside the zone
  let waitingNearEdge = 0;
  run(police, [s], 120, (r) => {
    assert.deepEqual(r.arrests, []);
    for (const u of police.units) {
      const v = u.vehicle;
      assert.ok(!pointInPolygon(v.x, v.z, zone.poly), `unit inside the zone at ${v.x.toFixed(1)},${v.z.toFixed(1)}`);
      if (r.sirens.includes(u.id)) assert.notEqual(u.state, 'hold');
    }
  });
  for (const u of police.units) {
    const v = u.vehicle;
    const edge = Math.min(Math.abs(v.x + 130), Math.abs(v.x + 50), Math.abs(v.z + 75), Math.abs(v.z + 5));
    if (v.speed < 0.5 && edge < 25) waitingNearEdge++;
  }
  assert.equal(police.units.length, 3);
  assert.ok(waitingNearEdge >= 2, `${waitingNearEdge} waiting near the edge`);
});

test('a unit brakes for a pedestrian on the road instead of running them down', () => {
  const police = newPolice();
  // A unit heading north up the x = -90 road from z = 160 toward a suspect far up the road.
  police.applySnapshot([['police-1', -90, 160, 0, 15, 0, 'p1', 100]]);
  const ped = { id: 'ped', x: -90, z: 110, r: 0.35 };
  let closest = Infinity;
  run(police, [suspect({ x: -87, z: -170, level: 1 })], 12, () => {
    const v = police.units[0].vehicle;
    closest = Math.min(closest, Math.hypot(v.x - ped.x, v.z - ped.z));
  }, { bodies: [ped] });
  assert.ok(closest > 2.5, `came within ${closest.toFixed(2)} m`);
});

test('snapshot and applySnapshot round-trip as plain arrays', () => {
  const police = newPolice();
  run(police, [suspect({ level: 3 })], 8);
  const snap = police.snapshot();
  assert.ok(Array.isArray(snap) && snap.every(Array.isArray));
  assert.deepEqual(JSON.parse(JSON.stringify(snap)), snap);
  const copy = newPolice(plainWorld, 99);
  copy.applySnapshot(snap);
  assert.deepEqual(copy.snapshot(), snap);
  assert.equal(copy.units.length, 3);
  // Garbage entries are dropped, never thrown on.
  copy.applySnapshot([null, [1, 2], ['x', NaN, 0, 0, 0, 0, null, 100], ...snap]);
  assert.equal(copy.units.length, 3);
  // New units after a restore get fresh ids.
  run(copy, [suspect({ level: 3 }), suspect({ id: 'p2', x: 87, z: 40, level: 2 })], 6);
  assert.equal(new Set(copy.units.map((u) => u.id)).size, copy.units.length);
});

test('the police are deterministic for a given rng', () => {
  const a = newPolice(plainWorld, 5);
  const b = newPolice(plainWorld, 5);
  run(a, [suspect({ level: 3 })], 20);
  run(b, [suspect({ level: 3 })], 20);
  assert.deepEqual(a.snapshot(), b.snapshot());
});

test('step reports which suspects a unit can see within 120 m', () => {
  const police = newPolice();
  police.applySnapshot([['police-1', -90, 0, 0, 0, 0, 'p1', 100]]);
  const r = police.step(1 / 30, { suspects: [suspect({ x: -87, z: -40 })] });
  assert.deepEqual(r.seen, ['p1']);
  const far = police.step(1 / 30, { suspects: [suspect({ x: 170, z: 170 })] });
  assert.deepEqual(far.seen, []);
});

test('units hold at the last observed location when contact drops and resume when it returns', () => {
  const police = newPolice(plainWorld, 7, { vehicleApi: stationaryVehicles });
  police.applySnapshot([['police-1', -90, 0, 0, 0, 0, 'p1', 100]]);
  const seen = suspect({ x: -90, z: -35 });
  assert.deepEqual(police.step(0.1, { suspects: [seen] }).seen, ['p1']);
  const unit = police.units[0];
  const lastStop = unit.path.at(-1);
  assert.deepEqual(police.step(0.1, { suspects: [{ ...seen, x: 170, z: 170 }] }).seen, []);
  assert.equal(unit.state, 'hold');
  assert.equal(unit.siren, false);
  assert.deepEqual(unit.path.at(-1), lastStop);
  assert.deepEqual(police.step(0.1, { suspects: [{ ...seen, z: -25 }] }).seen, ['p1']);
  assert.equal(unit.state, 'chase');
  assert.notDeepEqual(unit.path.at(-1), lastStop);
});

test('two cruisers sweep different streets after losing sight and resume pursuit on contact', () => {
  const world = makeWorld({ zones: [{ ...ZONE, poly: rect(-96, -133, -84, -100) }] });
  const police = newPolice(world, 7, { vehicleApi: policeVehicleApi({ newVehicle, vehicleStep }) });
  const initial = [['police-1', -90, -40, 0, 0, 0, 'p1', 100],
    ['police-2', -90, -17, Math.PI, 0, 0, 'p1', 100]];
  police.applySnapshot(initial);
  const observed = suspect({ x: -90, z: -29, inVehicle: true, speed: 6, level: 2 });
  assert.deepEqual(police.step(1 / 30, { suspects: [observed] }).seen, ['p1']);
  const hidden = { ...observed, x: 140, z: 140, indoors: true };
  const first = police.step(1 / 30, { suspects: [hidden] });
  assert.deepEqual(first.sirens, []);
  const goals = police.units.map(u => u.path.at(-1));
  assert.ok(Math.hypot(goals[0][0] - goals[1][0], goals[0][1] - goals[1][1]) >= 25);
  run(police, [hidden], 11, result => {
    assert.deepEqual(result.seen, []);
    assert.deepEqual(result.arrests, []);
    assert.ok(police.units.every(u => u.state === 'hold' && !u.siren && !world.safeZoneAt(u.vehicle.x, u.vehicle.z)));
  });
  for (const [i, { vehicle }] of police.units.entries()) {
    assert.ok(Math.hypot(vehicle.x - initial[i][1], vehicle.z - initial[i][2]) > 40);
  }
  assert.ok(police.units.some((u, i) => u.path.at(-1)[0] !== goals[i][0] || u.path.at(-1)[1] !== goals[i][1]));
  const snapshot = police.snapshot();
  const replica = newPolice(world);
  replica.applySnapshot(snapshot);
  assert.deepEqual(replica.snapshot(), snapshot);

  const visibleAgain = { ...observed, x: -90, z: 8 };
  const contact = police.step(1 / 30, { suspects: [visibleAgain] });
  assert.deepEqual(contact.seen, ['p1']);
  assert.ok(contact.sirens.length > 0);
});

test('the search depends on the last observed point and a fresh report restarts the approach', () => {
  const initial = [['police-1', -90, -40, 0, 0, 0, 'p1', 100]];
  const observed = suspect({ x: -90, z: -29, inVehicle: true, speed: 6 });
  const fixtures = [newPolice(), newPolice()];
  for (const police of fixtures) {
    police.applySnapshot(initial);
    police.step(1 / 30, { suspects: [observed] });
  }
  run(fixtures[0], [{ ...observed, x: 145, z: 145, indoors: true, heading: 0 }], 8);
  run(fixtures[1], [{ ...observed, x: 145, z: -145, indoors: true, heading: Math.PI }], 8);
  assert.deepEqual(fixtures[0].snapshot(), fixtures[1].snapshot());
  assert.deepEqual(fixtures[0].units[0].path, fixtures[1].units[0].path);
  const [police] = fixtures;
  const oldGoal = police.units[0].path.at(-1);
  police.noteIncident('p1', [0, 60]);
  police.step(1 / 30, { suspects: [{ ...observed, x: 145, z: 145, indoors: true }] });
  const [x, z] = police.units[0].path.at(-1);
  assert.notDeepEqual([x, z], oldGoal);
  assert.ok(Math.hypot(x, z - 60) <= POLICE.stopFrom + 0.1);
});

test('an indoor incident dispatches toward the report point without sight or capture', () => {
  const police = newPolice(plainWorld, 7, { vehicleApi: stationaryVehicles });
  police.applySnapshot([['police-1', -90, 0, 0, 0, 0, 'p1', 100]]);
  police.noteIncident('p1', [-90, -18]);
  const r = police.step(4, { suspects: [suspect({ x: -90, z: -4, indoors: true })] });
  assert.deepEqual(r.seen, []);
  assert.deepEqual(r.arrests, []);
  assert.equal(police.units[0].path.at(-1)[1], -14);
});

test('heat and police ignore churches and hospitals: only school grounds are off limits', () => {
  const church = { kind: 'church', name: 'Test Church', poly: rect(-130, -75, -50, -5) };
  const world = makeWorld({ zones: [church, ZONE] });
  const h = newHeat();
  assert.ok(report(h, 'kill', { world, at: [-87, -40] }) > 0, 'a crime at a church raises heat');
  assert.equal(report(newHeat(), 'kill', { world, at: [80, 0] }), 0, 'school grounds stay off limits');
  const police = newPolice(world);
  let seen = false;
  run(police, [suspect({ level: 2 })], 60, (r) => { if (r.seen.includes('p1')) seen = true; });
  assert.ok(seen, 'units reach and see a suspect standing in a church lot');
});

// --- Stars, unit types and pursuit hooks (police agent, 12 Dec 2026) ---------------------------

test('unit types travel in the unit id and keep the snapshot id format', async () => {
  const { UNIT_TYPES, unitType } = await import('../../public/golf/js/wanted.js');
  assert.equal(unitType('police-3'), 'patrol');
  assert.equal(unitType('police-100007'), 'sheriff');
  assert.equal(unitType('police-200001'), 'trooper');
  assert.equal(unitType('police-300042'), 'tactical');
  assert.equal(unitType('car-3'), 'patrol');
  for (const [type, spec] of Object.entries(UNIT_TYPES)) {
    const id = `police-${spec.code * 100000 + 12}`;
    assert.match(id, /^police-\d{1,9}$/);
    assert.equal(unitType(id), type);
  }
});

test('the response grows by stars: patrol, then sheriff, troopers and tactical units', async () => {
  const { RESPONSE, nextUnitType } = await import('../../public/golf/js/wanted.js');
  assert.deepEqual([...RESPONSE[1]], ['patrol']);
  assert.ok(RESPONSE[3].includes('sheriff') && !RESPONSE[3].includes('trooper'));
  assert.ok(RESPONSE[4].includes('trooper'));
  assert.ok(RESPONSE[5].includes('tactical'));
  for (let s = 1; s < 5; s++) assert.ok(RESPONSE[s + 1].length >= RESPONSE[s].length);
  assert.equal(nextUnitType(RESPONSE[3], [{ type: 'patrol' }]), 'sheriff');
  assert.equal(nextUnitType(RESPONSE[3], [{ type: 'patrol' }, { type: 'sheriff' }]), 'patrol');
});

test('starsOf drives the response: five stars send more cars, of the right types', async () => {
  const { heatForStars, unitType } = await import('../../public/golf/js/wanted.js');
  const police = newPolice(plainWorld, 3);
  police.starsOf = () => 5;
  const s = suspect({ level: 3, x: -87, z: -40 });
  police.noteIncident('p1', [s.x, s.z]);
  run(police, [s], 60);
  const mine = police.units.filter((u) => u.suspectId === 'p1');
  assert.ok(mine.length > POLICE.perLevel[3], `${mine.length} units`);
  const types = new Set(mine.map((u) => unitType(u.id)));
  assert.ok(types.has('trooper') || types.has('tactical'), [...types].join());
  assert.ok(heatForStars(5) > heatForStars(4));
});

test('placeUnit parks a roadblock car up to the cap; tactics hooks see every unit', () => {
  const police = newPolice(plainWorld, 5);
  const placed = [];
  for (let i = 0; i < POLICE.roadblocks + 2; i++) placed.push(police.placeUnit({ type: 'sheriff', x: -87 + i * 4, z: 40, heading: 0, suspectId: 'p1' }));
  assert.equal(placed.filter(Boolean).length, POLICE.roadblocks);
  assert.ok(placed[0].parked);
  assert.match(placed[0].id, /^police-1\d{5}$/);
  const seen = { assign: 0, steer: 0 };
  police.tactics = {
    assign: (p, suspects) => { seen.assign++; assert.equal(p, police); assert.ok(Array.isArray(suspects)); },
    steer: (u, s, input) => { seen.steer++; return input; },
  };
  const [x0, z0] = [placed[0].vehicle.x, placed[0].vehicle.z];
  run(police, [suspect({ level: 2, x: -87, z: 30 })], 2);
  assert.ok(seen.assign > 0);
  assert.ok(Math.hypot(placed[0].vehicle.x - x0, placed[0].vehicle.z - z0) < 0.5, 'a parked unit stays put');
});

test('a call for service sends a unit to the place, it waits on scene, clears and is never an arrest', async () => {
  const { CALLS } = await import('../../public/golf/js/wanted.js');
  const police = newPolice(plainWorld, 4);
  const res = police.respondTo(0, 0, { nature: 'shots', urgent: true });
  assert.ok(res?.unit, 'a unit is sent at once');
  assert.ok(res.eta > 0 && res.eta < 120, `eta ${res.eta}`);
  assert.equal(res.unit.suspectId, res.call.id);
  assert.equal(police.respondTo(20, 15, { nature: 'suspicious' }).joined, true, 'a call next to an open one joins it');
  assert.equal(police.respondTo(NaN, 0), null);
  const players = [{ id: 'p1', x: 170, z: 170 }];
  let arrests = 0, arrived = false, siren = false;
  run(police, [], CALLS.onScene + 90, (result) => {
    arrests += result.arrests.length;
    const u = police.units.find((q) => q.id === res.unit.id);
    if (u?.siren) siren = true;
    if (u && Math.hypot(u.vehicle.x, u.vehicle.z) < CALLS.arrive) arrived = true;
  }, { players });
  assert.equal(arrests, 0, 'nobody is arrested at an empty call');
  assert.ok(siren, 'an urgent call goes code 3');
  assert.ok(arrived, 'the unit reaches the scene');
  assert.equal(police.calls.length, 0, 'the call clears');
  const u = police.units.find((q) => q.id === res.unit.id);
  assert.ok(!u || u.state === 'leave', 'and the unit goes back in service');
});

test('a unit on a call that sees a wanted suspect drops the call and chases', () => {
  const police = newPolice(plainWorld, 6);
  const res = police.respondTo(0, 0, { nature: 'check' });
  assert.ok(res?.unit);
  const s = suspect({ id: 'p9', level: 2, x: 0, z: 0 });
  police.noteIncident('p9', [180, 180]);
  run(police, [s], 30, () => res.unit.suspectId !== 'p9');
  assert.equal(res.unit.suspectId, 'p9');
  assert.equal(res.unit.call, null);
});

test('cover cuts how far units see a suspect; city SUVs fill patrol slots; leaving units wait for their crew', async () => {
  const { nextUnitType, RESPONSE, UNIT_TYPES, unitType } = await import('../../public/golf/js/wanted.js');
  assert.equal(unitType(`police-${UNIT_TYPES.city.code * 100000 + 5}`), 'city');
  assert.equal(UNIT_TYPES.city.kind, 'suv');
  assert.equal(nextUnitType(RESPONSE[2], [{ type: 'city' }]), 'patrol', 'one more patrol car wanted');
  assert.equal(nextUnitType(RESPONSE[3], [{ type: 'city' }, { type: 'patrol' }]), 'sheriff');
  // A unit 60 m away sees a suspect in the open, but not in an alley (30 m).
  const police = newPolice(plainWorld, 8);
  const unit = police.placeUnit({ type: 'patrol', x: 0, z: 60, heading: 0, suspectId: 'p1' });
  const s = suspect({ level: 2, x: 0, z: 0 });
  let seen = 0;
  run(police, [s], 0.2, (r) => { seen += r.seen.length; });
  assert.ok(seen > 0, 'seen in the open');
  police.coverOf = () => 30;
  seen = 0;
  run(police, [s], 0.2, (r) => { seen += r.seen.length; });
  assert.equal(seen, 0, 'lost in the alley');
  // Waiting for the crew before driving off.
  unit.parked = false;
  let aboard = false;
  police.crewAboard = () => aboard;
  const x0 = unit.vehicle.x, z0 = unit.vehicle.z;
  run(police, [{ ...s, level: 0 }], 3, null, { players: [{ id: 'p1', x: 0, z: 0 }] });
  assert.equal(unit.state, 'leave');
  assert.ok(Math.hypot(unit.vehicle.x - x0, unit.vehicle.z - z0) < 0.5, 'held while officers walk back');
  aboard = true;
  run(police, [{ ...s, level: 0 }], 4, null, { players: [{ id: 'p1', x: 0, z: 0 }] });
  assert.ok(Math.hypot(unit.vehicle.x - x0, unit.vehicle.z - z0) > 1, 'then drives off');
});

// --- Chase tension (action agent, Dec 21) ------------------------------------------------------

test('a suspect driving away fast gets units sent in on the roads ahead, not from behind', () => {
  let ahead = 0;
  let total = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const police = newPolice(plainWorld, seed);
    const s = suspect({ level: 3, heading: Math.PI / 2, inVehicle: true, speed: 25 }); // driving east
    // Nobody watching (in town, side streets ahead are hidden by buildings; the next test is open country).
    police.step(1 / 30, { suspects: [s], players: [] });
    for (const u of police.units) {
      const d = Math.hypot(u.vehicle.x - s.x, u.vehicle.z - s.z);
      assert.ok(d >= POLICE.spawnMin && d <= POLICE.spawnMax, `spawned ${d.toFixed(1)} m away`);
      total++;
      if (u.vehicle.x > s.x) ahead++;
    }
  }
  assert.ok(total > 0);
  assert.ok(ahead / total > 0.7, `${ahead} of ${total} ahead`);
});

test('in open country a fleeing driver still never sees a unit pop up ahead', async () => {
  const { inSight } = await import('../../public/golf/js/despawn-sight.js');
  let inView = 0;
  let total = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const police = newPolice(plainWorld, seed);
    const s = suspect({ level: 3, heading: Math.PI / 2, inVehicle: true, speed: 25 });
    const players = [{ id: 'p1', x: s.x, z: s.z, heading: s.heading, view: s.heading }];
    police.step(1 / 30, { suspects: [s], players });
    for (const u of police.units) { total++; if (inSight(players, u.vehicle.x, u.vehicle.z)) inView++; }
  }
  assert.ok(total > 0);
  assert.equal(inView, 0, `${inView} of ${total} in view`);
});

test('units do not pop into the camera view: spawn points the player is looking at are a last resort', async () => {
  const { inSight } = await import('../../public/golf/js/despawn-sight.js');
  let inView = 0;
  let total = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const police = newPolice(plainWorld, seed);
    // Standing still facing east, but the camera looks back west, where spawns are usually preferred.
    const s = suspect({ level: 3, heading: Math.PI / 2 });
    const players = [{ id: 'p1', x: s.x, z: s.z, heading: s.heading, view: -Math.PI / 2 }];
    police.step(1 / 30, { suspects: [s], players });
    for (const u of police.units) {
      total++;
      if (inSight(players, u.vehicle.x, u.vehicle.z)) inView++;
    }
  }
  assert.ok(total > 0);
  assert.ok(inView / total < 0.2, `${inView} of ${total} appeared in view`);
});

test('a unit closing on a runner pulls up so its officers can get out, waits for them, then drives on', () => {
  const police = newPolice(plainWorld, 5);
  // A runner heading east along the z = 0 road, a cruiser 30 m behind them on it.
  const unit = police.placeUnit({ type: 'patrol', x: -60, z: 0, heading: Math.PI / 2, suspectId: 'p1' });
  unit.parked = false;
  let aboard = true;
  police.crewAboard = () => aboard;
  const runner = (t) => [suspect({ level: 2, x: -30 + 5.6 * t, z: 0, heading: Math.PI / 2 })];
  let still = 0;
  let stoppedAt = null;
  run(police, runner, 12, (r, t) => {
    still = Math.abs(unit.vehicle.speed) < 1.1 ? still + 1 / 30 : 0;
    if (still > 0.4 && stoppedAt == null) { stoppedAt = t; return false; }
  });
  assert.ok(stoppedAt != null, 'stopped long enough for the doors to open (npc-officers.js needs < 1.1 m/s for 0.35 s)');
  assert.equal(unit.state, 'hold');
  assert.ok(unit.siren, 'lights stay on');
  // The officers are out: the car waits for them even once the runner is past the stopping distance.
  aboard = false;
  const x0 = unit.vehicle.x;
  const later = (t) => runner(stoppedAt + 6 + t);
  run(police, later, 4);
  assert.ok(Math.abs(unit.vehicle.x - x0) < 1.5, 'held while its officers are out');
  // Back in: it drives on after the suspect.
  aboard = true;
  run(police, (t) => runner(stoppedAt + 10 + t), 4);
  assert.ok(unit.vehicle.x - x0 > 3, `drove on (${(unit.vehicle.x - x0).toFixed(1)} m)`);
});

test('a cruiser catching a runner at speed stops for good, close enough for its officers, instead of pacing at 21 m', () => {
  // In play a car arriving at 15-20 m/s braked at footStop, the runner (6.5 m/s) was past footStop again before the
  // car was below the 1.1 m/s its doors need, so it drove on and braked again: it trailed at about 21 m for minutes
  // and nobody got out.
  const police = newPolice(plainWorld, 5, { vehicleApi: policeVehicleApi({ newVehicle, vehicleStep }) }); // real brakes
  const unit = police.placeUnit({ type: 'patrol', x: -100, z: 0, heading: Math.PI / 2, suspectId: 'p1' });
  unit.parked = false;
  unit.vehicle.speed = 9; // closing slowly, as it does once it has caught up
  police.crewAboard = () => true;
  const runner = (t) => [suspect({ level: 2, x: -70 + 6.5 * t, z: 0, heading: Math.PI / 2, speed: 6.5 })];
  let still = 0, stopped = null;
  run(police, runner, 30, (r, t) => {
    still = Math.abs(unit.vehicle.speed) < 1.1 ? still + 1 / 30 : 0;
    // npc-officers.js: doors open after 0.35 s below 1.1 m/s, the second a quarter second later, 0.75 s to get out
    if (still > 1.4) { stopped = { t, gap: -70 + 6.5 * t - unit.vehicle.x }; return false; }
  });
  assert.ok(stopped, 'the car came to a stop long enough for both officers to get out');
  assert.ok(stopped.gap < 46, `the runner was within the officers' reach (${stopped.gap.toFixed(1)} m; npc-officers.js CREW.engage 46)`);
});

test('the foot hold is only for a runner: never a driver or someone standing still, and gives up after footHoldMax', () => {
  const police = newPolice(plainWorld, 5);
  const unit = police.placeUnit({ type: 'patrol', x: -40, z: 0, heading: Math.PI / 2, suspectId: 'p1' });
  unit.parked = false;
  const driver = suspect({ level: 2, x: -25, z: 0, heading: Math.PI / 2, inVehicle: true, speed: 6 });
  assert.equal(police._footHold(unit, driver, true, 1 / 30), false);
  const standing = suspect({ level: 2, x: -25, z: 0, speed: 0 });
  assert.equal(police._footHold(unit, standing, true, 1 / 30), false, 'driven up to and arrested from the car instead');
  const runner = suspect({ level: 2, x: -25, z: 0, speed: 5.6 });
  assert.equal(police._footHold(unit, runner, false, 1 / 30), false, 'not while out of sight');
  police.crewAboard = () => false;
  assert.equal(police._footHold(unit, runner, true, 1 / 30), true);
  unit.footHold = POLICE.footHoldMax;
  assert.equal(police._footHold(unit, runner, true, 1 / 30), false, 'capped');
});

test('out of sight, units follow the drifting search centre (searchOf) instead of the stale last sighting', () => {
  const police = newPolice(plainWorld, 3, { vehicleApi: stationaryVehicles });
  const s = suspect({ level: 2, x: -90, z: 0 });
  const area = { x: -90, z: 0 };
  police.searchOf = () => area;
  police.noteIncident('p1', [-90, 0]);
  run(police, [s], 0.5);
  const t = police._track.get('p1');
  assert.deepEqual(t.lastKnown, [-90, 0]);
  area.x = -90 + POLICE.searchFollow - 5; // small drift: no re-aim
  run(police, [s], 0.2);
  assert.deepEqual(t.lastKnown, [-90, 0]);
  area.x = 60; // dispatch now predicts the suspect is up the road
  run(police, [s], 0.2);
  assert.deepEqual(t.lastKnown, [60, 0]);
});

test('heat.grace and heat.cool (set by police-chase.js) drive both the decay and the clearance countdown', () => {
  const heat = newHeat();
  report(heat, 'kill');
  report(heat, 'kill');
  heat.grace = 18;
  const start = heat.value;
  for (let i = 0; i < 17; i++) heatStep(heat, 1);
  assert.equal(heat.value, start, 'nothing lost inside the longer grace');
  assert.equal(Math.round(timeToClearHeat(heat)), Math.round(1 + (start - HEAT.levels[0]) / HEAT.decay));
  heat.cool = 2;
  assert.equal(Math.round(timeToClearHeat(heat)), Math.round(1 + (start - HEAT.levels[0]) / (2 * HEAT.decay)));
  heatStep(heat, 3);
  assert.ok(Math.abs(heat.value - (start - 2 * 2 * HEAT.decay)) < 1e-9);
  // Without the override the documented grace applies.
  const plain = newHeat();
  report(plain, 'kill');
  for (let i = 0; i < HEAT.grace; i++) heatStep(plain, 1);
  assert.equal(plain.value, HEAT.events.kill);
});
