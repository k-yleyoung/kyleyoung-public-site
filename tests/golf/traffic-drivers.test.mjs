import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLanes, Traffic } from '../../public/golf/js/traffic.js';
import { TEMPERS, temperOf, reactionTime, idHash, lookOf } from '../../public/golf/js/traffic-drivers.js';
import { trafficSignalSide, SIGNAL_HAZARD } from '../../public/golf/js/car-signals.js';
import { streetStopSigns } from '../../public/golf/js/streetkit.js';
import { seeded, realCourse } from './drive-helpers.mjs';

const road = (over) => ({
  id: 1, name: 'Main', kind: 'tertiary', lanes: 2, width: 7.5, speed: 13.4, oneway: false, turnLane: false, ...over,
});
const BOX = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
const LONG_BOX = { minX: -100, maxX: 100, minZ: -400, maxZ: 400 };
// A straight two-way street; lane 0 runs north (toward -z) with its centre at x = +1.75.
const STREET = buildLanes([road({ pts: [[0, 400], [0, -400]], a: -1, b: -1 })], [], LONG_BOX);
const NORTH = STREET.find((l) => l.dir === 1);
const SOUTH = STREET.find((l) => l.dir === -1);
const CROSS = buildLanes([
  road({ id: 1, name: 'NS', pts: [[0, 0], [0, -100]], a: 0, b: -1 }),
  road({ id: 1, name: 'NS', pts: [[0, 100], [0, 0]], a: -1, b: 0 }),
  road({ id: 2, name: 'EW', pts: [[0, 0], [100, 0]], a: 0, b: -1 }),
  road({ id: 2, name: 'EW', pts: [[-100, 0], [0, 0]], a: -1, b: 0 }),
], [[0, 0]], BOX);

const DT = 1 / 30;
/** The first car id from `from` whose driver has this temperament. */
const idOf = (name, from = 1) => { let id = from; while (temperOf(id).name !== name) id++; return id; };
/** A snapshot row for a car on a lane: [id, kind, lane, s, speed, colour, path, back, factor, held]. */
const row = (id, lane, s, speed, kind = 'car') => [id, kind, lane, s, speed, 0x335577, lane, -1, 1, 0];
const street = (rows, opts = {}) => {
  const t = new Traffic(STREET, { rng: seeded(3), maxCars: 0, drivers: true, ...opts });
  assert.ok(t.applySnapshot(rows, 0));
  return t;
};
const find = (t, id) => t.cars.find((c) => c.id === id);

test('drivers: temperaments come from the car id, about a fifth cautious and a fifth aggressive', () => {
  const n = { cautious: 0, normal: 0, aggressive: 0 };
  for (let id = 1; id <= 5000; id++) n[temperOf(id).name]++;
  assert.ok(n.cautious > 900 && n.cautious < 1300, `${n.cautious} cautious`);
  assert.ok(n.aggressive > 800 && n.aggressive < 1200, `${n.aggressive} aggressive`);
  assert.equal(temperOf(77), temperOf(77));
  // The normal driver keeps the original traffic constants.
  assert.equal(TEMPERS.normal.accel, 1.6);
  assert.equal(TEMPERS.normal.headway, 1.5);
  assert.equal(TEMPERS.normal.stopPause, 0.8);
  // Aggressive drivers speed, tailgate and roll through stop signs; cautious ones leave room.
  assert.ok(TEMPERS.aggressive.speed > 1.05 && TEMPERS.aggressive.headway < 1 && TEMPERS.aggressive.rollSpeed > 1);
  assert.ok(TEMPERS.cautious.speed < 1 && TEMPERS.cautious.headway > 1.8);
  // Reaction times are about a second, longer while a distracted driver looks away.
  for (const t of Object.values(TEMPERS)) assert.ok(t.reaction >= 0.8 && t.reaction <= 1.2);
  const distracted = [];
  for (let id = 1; id < 400 && distracted.length < 1; id++) {
    if (temperOf(id).name !== 'normal') continue;
    for (let clock = 0; clock < 45; clock += 0.5) if (reactionTime({ id }, clock) > 1.5) { distracted.push(id); break; }
  }
  assert.equal(distracted.length, 1, 'some drivers are sometimes distracted');
  assert.ok(idHash(5, 1) >= 0 && idHash(5, 1) < 1);
  assert.equal(lookOf(12).length, 4);
});

test('drivers: the same seed spawns the same traffic with or without drivers (no random numbers used)', () => {
  const a = new Traffic(STREET, { rng: seeded(9), maxCars: 8 });
  const b = new Traffic(STREET, { rng: seeded(9), maxCars: 8, drivers: true });
  assert.deepEqual(b.snapshot(), a.snapshot());
  assert.ok(b.cars.every((c) => ['cautious', 'normal', 'aggressive'].includes(c.temper) && c.health === c.maxHealth));
  assert.ok(a.cars.every((c) => c.health === undefined), 'without drivers traffic cars take no damage, as before');
  // The snapshot wire format is unchanged: a host with drivers hands over to one without, and back.
  for (let i = 0; i < 20 * 30; i++) b.step(DT);
  const snap = b.snapshot();
  const plain = new Traffic(STREET, { rng: seeded(1), maxCars: 0 });
  assert.ok(plain.applySnapshot(snap, b.time));
  assert.deepEqual(plain.snapshot(), snap);
  assert.ok(snap.every((r) => r.length === snap[0].length || r.length >= 10));
});

test('drivers: a sudden stop ahead is met after a reaction time, then with hard braking, and no collision', () => {
  const run = (drivers, wet = 0) => {
    const follower = idOf('normal', 100), leader = idOf('normal', follower + 1);
    const t = street([row(leader, NORTH.id, 150, 13), row(follower, NORTH.id, 125.5, 13)], { drivers });
    for (let i = 0; i < 2 * 30; i++) t.step(DT, wet);
    const back = find(t, follower);
    t.hold(leader); // slams on the brakes
    if (!drivers) find(t, leader)._holdUntil = 1e9;
    let firstBrake = null, peak = 0, minGap = Infinity, prev = back.speed, coastMax = 0;
    for (let i = 0; i < 8 * 30; i++) {
      t.step(DT, wet);
      const time = (i + 1) * DT;
      const decel = (prev - back.speed) / DT;
      prev = back.speed;
      if (decel > 1 && firstBrake === null) firstBrake = time;
      if (firstBrake === null) coastMax = Math.max(coastMax, decel);
      peak = Math.max(peak, decel);
      const front = find(t, leader);
      minGap = Math.min(minGap, Math.hypot(front.x - back.x, front.z - back.z) - (front.length + back.length) / 2);
    }
    return { firstBrake, peak, minGap, coastMax };
  };
  const dry = run(true);
  assert.ok(dry.firstBrake > 1.1 && dry.firstBrake < 1.6, `the driver began braking after ${dry.firstBrake} s`);
  assert.ok(dry.coastMax < 1, `only coasted (${dry.coastMax} m/s²) while reacting`);
  assert.ok(dry.peak > 6 && dry.peak <= 8 + 1e-6, `emergency braking ${dry.peak} m/s²`);
  assert.ok(dry.minGap > 0.5, `stopped ${dry.minGap} m short`);
  const wet = run(true, 1);
  assert.ok(wet.peak <= 8 * 0.73 + 1e-6, `wet emergency braking ${wet.peak} m/s²`);
  // The old steady drivers braked at once.
  const plain = run(false);
  assert.ok(plain.firstBrake < 0.5, `steady driver braked after ${plain.firstBrake} s`);
});

test('drivers: tailgaters follow close behind a slow car and cautious drivers leave more room', () => {
  const gapFor = (name) => {
    const id = idOf(name, 300), lead = idOf('normal', id + 1);
    const t = street([row(lead, NORTH.id, 150, 9), row(id, NORTH.id, 110, 12)]);
    find(t, lead)._factor = 0.65; // a slow car ahead
    for (let i = 0; i < 30 * 30; i++) t.step(DT);
    const a = find(t, lead), b = find(t, id);
    return (Math.hypot(a.x - b.x, a.z - b.z) - (a.length + b.length) / 2) / Math.max(1, b.speed);
  };
  const cautious = gapFor('cautious'), normal = gapFor('normal'), aggressive = gapFor('aggressive');
  assert.ok(cautious > normal && normal > aggressive, `time gaps ${cautious}, ${normal}, ${aggressive} s`);
  assert.ok(aggressive < 1.2 && cautious > 2, `tailgater ${aggressive} s, cautious ${cautious} s`);
});

test('drivers: real roads with drivers keep moving, keep apart, and differ by temperament', async () => {
  const course = await realCourse();
  const signals = (course.signals ?? []).flatMap((j) => course.junctions?.[j] ? [{ x: course.junctions[j][0], z: course.junctions[j][1], junction: j }] : []);
  const lanes = buildLanes(course.roads, course.junctions, course.bounds);
  const t = new Traffic(lanes, { rng: seeded(21), maxCars: 36, signals, stopSigns: streetStopSigns(course), performanceCars: true, drivers: true });
  const pace = { cautious: [0, 0], normal: [0, 0], aggressive: [0, 0] };
  let overlaps = 0, distance = 0;
  for (let i = 0; i < 150 * 30; i++) {
    const before = new Map(t.cars.map((c) => [c.id, c.speed]));
    t.step(DT);
    t.drainEvents();
    for (const c of t.cars) {
      assert.ok(Number.isFinite(c.x) && Number.isFinite(c.z) && Number.isFinite(c.speed) && c.speed >= 0);
      const v0 = before.get(c.id);
      if (v0 !== undefined) assert.ok((v0 - c.speed) / DT <= 8 + 1e-6, `car ${c.id} braked at ${(v0 - c.speed) / DT}`);
      distance += c.speed * DT;
      if (c.speed > 8 && !c.via) { pace[c.temper][0] += c.speed / lanes[c.lane].speed; pace[c.temper][1]++; }
    }
    if (i % 30 === 0) {
      for (let a = 0; a < t.cars.length; a++) for (let b = a + 1; b < t.cars.length; b++) {
        const A = t.cars[a], B = t.cars[b];
        if (Math.hypot(A.x - B.x, A.z - B.z) < 2 && Math.abs((A.y ?? 0) - (B.y ?? 0)) < 2) overlaps++;
      }
    }
  }
  assert.equal(t.removedStuck, 0);
  assert.equal(overlaps, 0);
  assert.ok(distance > 60000, `${(distance / 1000).toFixed(1)} km driven`);
  const mean = (k) => pace[k][0] / pace[k][1];
  assert.ok(mean('aggressive') > mean('normal') && mean('normal') > mean('cautious'),
    `pace ${mean('cautious').toFixed(2)} / ${mean('normal').toFixed(2)} / ${mean('aggressive').toFixed(2)} of the limit`);
});

test('drivers: ease round someone at the roadside, swerve when they step out, and stop for a person in the lane', () => {
  // Standing near the kerb: there is room to pass by moving over a little.
  const id = idOf('normal', 500);
  const kerb = { x: 1.75 + 1.3, z: 200, r: 0.5 };
  const t = street([row(id, NORTH.id, 100, 12)]);
  t.setObstacles([kerb]);
  let minClear = Infinity, maxShift = 0, minSpeed = Infinity;
  for (let i = 0; i < 20 * 30; i++) {
    t.step(DT);
    const c = find(t, id);
    if (!c) break;
    minClear = Math.min(minClear, Math.hypot(c.x - kerb.x, c.z - kerb.z));
    maxShift = Math.max(maxShift, -c._shift);
    if (Math.abs(c.z - kerb.z) < 6) minSpeed = Math.min(minSpeed, c.speed);
  }
  assert.ok(find(t, id).z < kerb.z - 20, 'drove on past');
  assert.ok(maxShift > 0.25 && maxShift <= 1.3 + 1e-9, `moved over ${maxShift} m`);
  assert.ok(minClear > 0.5 + 0.9, `kept ${minClear} m from them`);
  assert.ok(minSpeed > 6, `kept going at ${minSpeed} m/s`);
  assert.equal(find(t, id)._shift, 0, 'back to the lane centre');
  // Without drivers the same car stops and waits.
  const plain = street([row(id, NORTH.id, 100, 12)], { drivers: false });
  plain.setObstacles([kerb]);
  for (let i = 0; i < 20 * 30; i++) plain.step(DT);
  assert.ok(find(plain, id).z > kerb.z && find(plain, id).speed < 0.1);

  // Stepping out close ahead: an evasive swerve on the edge of the tyres' grip, with a blast of the horn.
  const t2 = street([row(id, NORTH.id, 100, 13)]);
  for (let i = 0; i < 30; i++) t2.step(DT);
  const c2 = find(t2, id);
  const out = { x: 1.75 + 0.9, z: c2.z - 22, r: 0.5 };
  t2.setObstacles([out]);
  let peakLat = 0, clear2 = Infinity;
  for (let i = 0; i < 6 * 30; i++) {
    const v0 = c2._shiftV;
    t2.step(DT);
    peakLat = Math.max(peakLat, Math.abs(c2._shiftV - v0) / DT);
    clear2 = Math.min(clear2, Math.hypot(c2.x - out.x, c2.z - out.z));
  }
  assert.ok(peakLat > 4 && peakLat <= 10 * 0.7 + 1e-6, `swerved at ${peakLat} m/s² sideways`);
  assert.ok(clear2 > 1.4, `missed by ${clear2} m`);
  assert.ok(t2.drainEvents().some((e) => e.type === 'horn' && e.id === id), 'honked');

  // In the middle of the lane: no way round. Stop, wait, then honk once patience runs out.
  for (const name of ['aggressive', 'cautious']) {
    const who = idOf(name, 700);
    const t3 = street([row(who, NORTH.id, 100, 12)]);
    const player = { x: 1.75, z: 220, r: 0.6 };
    t3.setObstacles([player]);
    let honkAt = null;
    for (let i = 0; i < 25 * 30 && honkAt === null; i++) {
      t3.step(DT);
      const c = find(t3, who);
      assert.ok(c.z - c.length / 2 >= player.z + player.r - 1e-6, 'never runs into them');
      if (t3.drainEvents().some((e) => e.type === 'horn')) honkAt = t3.time;
    }
    assert.ok(honkAt !== null, `${name} honked`);
    if (name === 'aggressive') assert.ok(honkAt < 12, `aggressive honked at ${honkAt}`);
    else assert.ok(honkAt > 14, `cautious honked at ${honkAt}`);
  }
});

test('drivers: four-way stops go in arrival order, and the driver on the right goes first on a tie', () => {
  const into = CROSS.filter((l) => l.to === 0);
  const stopSigns = into.map((l) => {
    const [x, z] = l.pts.at(-1);
    return { segment: l.segment, dir: l.dir, junction: 0, x, z };
  });
  const straight = (t, lane) => t._conns.find((c) => c.fromLane === lane.id && Math.abs(c.turn) < 0.6);
  const ew = into.find((l) => l.name === 'EW'), ns = into.find((l) => l.name === 'NS');
  const at = (t, lane, id, back, speed) => {
    const conn = straight(t, lane);
    const station = t._stopAt[lane.id];
    return [id, 'car', lane.id, station - back, speed, 0x224466, lane.id, -1, 1, 0, t._ref(conn), conn.toLane];
  };
  const order = (rows) => {
    const t = new Traffic(CROSS, { rng: seeded(2), maxCars: 0, stopSigns, drivers: true });
    assert.ok(t.applySnapshot(rows(t), 0));
    const entered = [];
    for (let i = 0; i < 20 * 30; i++) {
      t.step(DT);
      for (const c of t.cars) if (c.via && !entered.includes(c.id)) entered.push(c.id);
    }
    return entered;
  };
  const first = idOf('normal', 900), second = idOf('normal', first + 1);
  // EW arrives well before NS: EW goes first even though NS would have priority on the right.
  assert.deepEqual(order((t) => [at(t, ew, first, 12, 6), at(t, ns, second, 40, 9)]), [first, second]);
  assert.deepEqual(order((t) => [at(t, ew, first, 40, 9), at(t, ns, second, 12, 6)]), [second, first]);
  // Together: the one on the other's right goes first.
  const tie = order((t) => [at(t, ew, first, 20, 7), at(t, ns, second, 20, 7)]);
  assert.equal(tie.length, 2);
  const [ax, az] = ew.pts.at(-2), [bx, bz] = ew.pts.at(-1);
  const ewHeading = Math.atan2(bx - ax, -(bz - az));
  const nsEnd = ns.pts.at(-1);
  const nsOnRightOfEw = (nsEnd[0] - bx) * Math.cos(ewHeading) + (nsEnd[1] - bz) * Math.sin(ewHeading) > 0;
  assert.equal(tie[0], nsOnRightOfEw ? second : first);
});

test('drivers: a right turn on red after a full stop when the way is clear', () => {
  const into = CROSS.filter((l) => l.to === 0);
  const t = new Traffic(CROSS, { rng: seeded(6), maxCars: 0, signals: [{ x: 0.5, z: -0.5 }], drivers: true });
  // Find a moment early in a red phase for some approach with a right turn.
  let lane = null;
  for (let i = 0; i < 46 * 30 && !lane; i++) {
    t.step(DT);
    lane = into.find((l) => t.signalAt(l.id) === 'red' && t._signalSeconds(t._signalOf[l.id]) < 24);
  }
  assert.ok(lane, 'an approach turns red');
  const right = t._conns.find((c) => c.fromLane === lane.id && c.turn > 0.6);
  const id = idOf('normal', 1200);
  assert.ok(t.applySnapshot([[id, 'car', lane.id, lane.length - 30, 8, 0x224466, lane.id, -1, 1, 0, t._ref(right), right.toLane]], t.time));
  const car = t.cars[0];
  let stoppedFor = 0, turnedOnRed = false;
  for (let i = 0; i < 15 * 30 && !car.via; i++) {
    t.step(DT);
    if (car.speed < 0.05 && !car.via) stoppedFor += DT;
    if (car.via && t.signalAt(lane.id) === 'red') turnedOnRed = true;
  }
  assert.ok(turnedOnRed, 'turned right on red');
  assert.ok(stoppedFor >= 1.1, `stopped ${stoppedFor} s first`);
  // A straight-on driver at the same light waits for green.
  const t2 = new Traffic(CROSS, { rng: seeded(6), maxCars: 0, signals: [{ x: 0.5, z: -0.5 }], drivers: true });
  for (let i = 0; i < Math.round(t.time * 30) - 15 * 30; i++) t2.step(DT);
  const ahead = t2._conns.find((c) => c.fromLane === lane.id && Math.abs(c.turn) < 0.6);
  if (t2.signalAt(lane.id) === 'red') {
    assert.ok(t2.applySnapshot([[id, 'car', lane.id, lane.length - 30, 8, 0x224466, lane.id, -1, 1, 0, t2._ref(ahead), ahead.toLane]], t2.time));
    for (let i = 0; i < 8 * 30; i++) {
      t2.step(DT);
      if (t2.cars[0].via) assert.notEqual(t2.signalAt(lane.id), 'red');
    }
  }
});

test('drivers: everyone pulls over and stops for a siren, then drives on once it has passed', () => {
  const ahead = idOf('normal', 1500), oncoming = idOf('aggressive', ahead + 1);
  const t = street([row(ahead, NORTH.id, 200, 12), row(oncoming, SOUTH.id, 560, 12)]);
  const a = find(t, ahead), b = find(t, oncoming);
  const siren = { x: 1.75, z: a.z + 70, heading: 0, speed: 22 }; // heading 0 is north (toward -z)
  let maxShiftA = 0, maxShiftB = 0, stopA = false, stopB = false, rightIndicator = false;
  for (let i = 0; i < 14 * 30; i++) {
    siren.z -= siren.speed * DT;
    t.setSirens([siren]);
    t.step(DT);
    maxShiftA = Math.max(maxShiftA, a._shift);
    maxShiftB = Math.max(maxShiftB, b._shift);
    if (a.speed < 0.1) stopA = true;
    if (b.speed < 0.1) stopB = true;
    if (a.indicator === 1) rightIndicator = true;
    assert.ok(trafficSignalSide(a, t) !== SIGNAL_HAZARD);
  }
  assert.ok(maxShiftA > 0.3 && maxShiftA <= 1.4, `pulled over ${maxShiftA} m`);
  assert.ok(maxShiftB > 0.3, `oncoming pulled over ${maxShiftB} m`);
  assert.ok(stopA && stopB, 'both stopped');
  assert.ok(rightIndicator, 'indicated right while pulling over');
  t.setSirens([]);
  for (let i = 0; i < 12 * 30; i++) t.step(DT);
  assert.ok(a.speed > 6 && Math.abs(a._shift) < 0.05, `drives on (${a.speed} m/s, ${a._shift} m aside)`);
  assert.ok(b.speed > 6 && Math.abs(b._shift) < 0.05);
});

test('drivers: after a crash a driver stops with hazards, gets out, inspects the damage and argues or calls', () => {
  // A moderate hit with the other driver standing near: an aggressive driver argues.
  const hot = idOf('aggressive', 1700);
  const t = street([row(hot, NORTH.id, 200, 11)]);
  const c = find(t, hot);
  for (let i = 0; i < 30; i++) t.step(DT);
  const player = { id: 'p1', x: c.x - 4, z: c.z + 6, armed: false };
  c.health -= 22;
  c.lastHit = { x: 0, z: -2.2, side: 'rear', energy: 4e4 };
  c.lat = 1.5;
  t.step(DT, 0, [player]);
  assert.ok(t.drainEvents().some((e) => e.type === 'crash' && e.id === hot));
  assert.equal(c.incident.plan, 'argue');
  assert.equal(trafficSignalSide(c, t), SIGNAL_HAZARD, 'hazard lights');
  const anims = new Set();
  let closest = Infinity, outAt = null;
  for (let i = 0; i < 40 * 30; i++) {
    t.step(DT, 0, [player]);
    for (const e of t.drainEvents()) if (e.type === 'driver-out') outAt ??= t.time;
    const d = t.walkers.find((w) => w.carId === hot);
    if (d) {
      anims.add(d.anim);
      if (d.anim === 'chat') closest = Math.min(closest, Math.hypot(d.x - player.x, d.z - player.z));
    }
  }
  assert.ok(outAt !== null && outAt < 15, `got out at ${outAt}`);
  assert.ok(anims.has('kneel'), `inspected the damage (${[...anims]})`);
  assert.ok(anims.has('chat') && closest < 2.6, `argued face to face (${closest.toFixed(2)} m)`);

  // A gun: a normal driver runs and leaves the car; an aggressive one speeds off.
  const calm = idOf('normal', 1800);
  const t2 = street([row(calm, NORTH.id, 200, 11)]);
  const c2 = find(t2, calm);
  for (let i = 0; i < 30; i++) t2.step(DT);
  const gunman = { id: 'p2', x: c2.x - 4, z: c2.z + 6, armed: true };
  c2.health -= 22;
  t2.step(DT, 0, [gunman]);
  let fled = false, start = null;
  for (let i = 0; i < 20 * 30; i++) {
    t2.step(DT, 0, [gunman]);
    const d = t2.walkers.find((w) => w.carId === calm);
    if (d && d.anim === 'flee') { start ??= Math.hypot(d.x - gunman.x, d.z - gunman.z); fled ||= Math.hypot(d.x - gunman.x, d.z - gunman.z) > start + 10; }
  }
  assert.ok(fled, 'the driver ran from the armed player');
  assert.ok(c2.abandoned);
  // Nobody near: the abandoned car is cleared away.
  for (let i = 0; i < 90 * 30 && t2.cars.length; i++) t2.step(DT, 0, []);
  assert.equal(t2.cars.length, 0);
  assert.equal(t2.towed, 1);
  const t3 = street([row(hot, NORTH.id, 200, 11)]);
  const c3 = find(t3, hot);
  for (let i = 0; i < 30; i++) t3.step(DT);
  const z0 = c3.z;
  c3.health -= 22;
  for (let i = 0; i < 8 * 30; i++) t3.step(DT, 0, [{ id: 'p3', x: c3.x, z: z0 + 8, armed: true }]);
  assert.equal(t3.walkers.length, 0, 'stayed in the car');
  assert.ok(z0 - c3.z > 40 && c3.speed > 9, `sped off (${(z0 - c3.z).toFixed(0)} m, ${c3.speed.toFixed(1)} m/s)`);
});

test('drivers: a badly damaged car pulls over to the kerb and waits; a light knock gets a horn and drives on', () => {
  const id = idOf('normal', 1900);
  const t = street([row(id, NORTH.id, 200, 12)]);
  const c = find(t, id);
  for (let i = 0; i < 30; i++) t.step(DT);
  c.health = 25; // smoking
  t.step(DT);
  assert.equal(c.incident.plan, 'disabled');
  let maxShift = 0;
  for (let i = 0; i < 30 * 30; i++) { t.step(DT); maxShift = Math.max(maxShift, c._shift); }
  assert.ok(maxShift > 0.5, `pulled over ${maxShift} m`);
  assert.ok(c.speed < 0.05 && c.disabled, 'waits with hazards');
  const d = t.walkers.find((w) => w.carId === id);
  assert.ok(d && d.anim === 'phone-call', 'calls for help beside the car');
  // Following traffic goes round the pulled-over car.
  const behind = idOf('normal', id + 1);
  const s = NORTH.length - (c.z - -400) - 60;
  assert.ok(t.applySnapshot([...t.snapshot(), row(behind, NORTH.id, s, 11)], t.time));
  const c1 = find(t, id), b = find(t, behind);
  Object.assign(c1, { incident: c.incident, driver: c.driver, disabled: true, _parked: true, _shift: c._shift, _shiftTo: c._shiftTo, health: 25 });
  for (let i = 0; i < 20 * 30; i++) t.step(DT);
  assert.ok(b.z < c1.z - 10, 'passed the broken-down car');

  // A light knock: honk and carry on.
  const pushy = idOf('aggressive', 2100);
  const t2 = street([row(pushy, NORTH.id, 200, 10)]);
  const k = find(t2, pushy);
  for (let i = 0; i < 30; i++) t2.step(DT);
  k.lat = 1.6;
  let honk = false;
  for (let i = 0; i < 8 * 30; i++) {
    t2.step(DT);
    if (t2.drainEvents().some((e) => e.type === 'horn')) honk = true;
  }
  assert.ok(honk, 'honked');
  assert.equal(k.incident, null);
  assert.ok(k.speed > 6, 'drove on');

  // A dented car: the driver pulls over, looks, phones it in, then limps on.
  const dented = idOf('normal', 2200);
  const t3 = street([row(dented, NORTH.id, 100, 12)]);
  const m = find(t3, dented);
  for (let i = 0; i < 30; i++) t3.step(DT);
  m.health = 70;
  const phases = new Set();
  for (let i = 0; i < 70 * 30 && (m.incident || phases.size === 0); i++) { t3.step(DT); if (m.incident) phases.add(m.incident.phase); }
  for (const p of ['shaken', 'aside', 'exit', 'inspect', 'call', 'return', 'resume']) assert.ok(phases.has(p), `${p} (${[...phases]})`);
  assert.equal(m.incident, null);
  assert.ok(m._limp && !m.disabled && !m.driver);
  for (let i = 0; i < 20 * 30; i++) t3.step(DT);
  assert.ok(m.speed > 5 && m.speed < 0.7 * 13.4, `limps on at ${m.speed} m/s`);
});

test('drivers: hooks for police and car thieves: carsNear, hold, release, pullOver, ejectDriver, struck', () => {
  const id = idOf('normal', 2300);
  const t = street([row(id, NORTH.id, 200, 12)]);
  const c = find(t, id);
  t.step(DT);
  assert.deepEqual(t.carsNear(c.x, c.z + 5, 10).map((x) => x.id), [id]);
  assert.equal(t.carsNear(c.x + 50, c.z, 10).length, 0);
  const [dx, dz] = t.doorOf(id);
  assert.ok(Math.abs(Math.hypot(dx - c.x, dz - c.z) - 1.43) < 0.1, 'the door is beside the driver');
  assert.equal(t.ejectDriver(id), null, 'not while moving');
  assert.ok(t.hold(id));
  for (let i = 0; i < 4 * 30; i++) t.step(DT);
  assert.ok(c.speed < 0.01, 'held still');
  assert.ok(t.release(id));
  for (let i = 0; i < 6 * 30; i++) t.step(DT);
  assert.ok(c.speed > 4, 'released');
  assert.ok(t.pullOver(id));
  for (let i = 0; i < 12 * 30; i++) t.step(DT);
  assert.ok(c.speed < 0.01 && c._shift > 0.3, `pulled over (${c._shift} m)`);
  t.release(id);
  for (let i = 0; i < 10 * 30; i++) t.step(DT);
  assert.ok(c.speed > 4 && Math.abs(c._shift) < 0.05, 'back in lane');
  // A carjacking: hold, pull the driver out, take the car.
  t.hold(id);
  for (let i = 0; i < 4 * 30; i++) t.step(DT);
  const thief = { x: c.x - 3, z: c.z };
  const driver = t.ejectDriver(id, { from: thief });
  assert.ok(driver && driver.look.length === 4 && driver.carId === id);
  assert.ok(c.abandoned);
  const taken = t.takeCar(id);
  assert.equal(taken.id, id);
  assert.equal(taken.health, c.maxHealth);
  const startGap = Math.hypot(driver.x - thief.x, driver.z - thief.z);
  for (let i = 0; i < 3 * 30; i++) t.step(DT);
  assert.equal(t.walkers[0], driver);
  assert.equal(driver.anim, 'flee');
  assert.ok(Math.hypot(driver.x - thief.x, driver.z - thief.z) > startGap + 8, 'runs away');
  // struck: a hit the traffic could not see.
  const other = idOf('cautious', 2400);
  const t2 = street([row(other, NORTH.id, 200, 12)]);
  assert.ok(t2.struck(other, { x: 0, z: 0, speed: 6 }));
  assert.equal(t2.struck(-1), false);
  assert.ok(find(t2, other).incident);
  assert.ok(t2.drainEvents().some((e) => e.type === 'crash'));
  assert.equal(t2.drainEvents().length, 0, 'drained');
});
