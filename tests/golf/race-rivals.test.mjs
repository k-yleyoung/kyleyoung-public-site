// Rivals in a street race (race-rivals.js, race-field.js) and the race against them (street-race.js), on pretend
// roads: the driving is the real vehicleStep, the town is not loaded.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanTogether } from '../../public/golf/js/together-wire.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { effort, fairKinds, linePose, raceClass, raceLine, racePrize, rivalCast, RIVALS } from '../../public/golf/js/race-rivals.js';
import { RaceField } from '../../public/golf/js/race-field.js';
import { gridSlots, raceOpen } from '../../public/golf/js/street-race.js';
import { VEHICLES, newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';

const dt = 1 / 60;
/** Blocks of 300 by 200 m: east, south, west, north and across the start again. Streets 8 m wide, grass beside them. */
const CORNERS = [[0, 0], [300, 0], [300, 200], [0, 200], [0, 0]];
const STREETS = [{ id: 1, width: 8, pts: [[-120, 0], [420, 0]] }, { id: 2, width: 8, pts: [[300, -60], [300, 260]] },
  { id: 3, width: 8, pts: [[420, 200], [-60, 200]] }, { id: 4, width: 8, pts: [[0, 260], [0, -60]] }];
const onStreet = (x, z) => STREETS.some(({ pts: [a, b], width }) => {
  const along = a[0] === b[0] ? Math.abs(x - a[0]) : Math.abs(z - a[1]);
  const [lo, hi] = a[0] === b[0] ? [Math.min(a[1], b[1]), Math.max(a[1], b[1])] : [Math.min(a[0], b[0]), Math.max(a[0], b[0])], t = a[0] === b[0] ? z : x;
  return along <= width / 2 && t >= lo && t <= hi;
});
const world = { course: null, inBounds: () => true, waterAt: () => null, buildingAt: () => null, solidAt: () => null, safeZoneAt: () => null, heightAt: () => 0, treesNear: () => [],
  trees: [], surfaceAt: (x, z) => (onStreet(x, z) ? SURFACE.ROAD : SURFACE.ROUGH), streetSurfaceAt: (x, z) => (onStreet(x, z) ? SURFACE.ROAD : SURFACE.ROUGH) };
const gate = (x, z, fx, fz) => ({ pos: [x, z], y: 0, halfWidth: 3.9, forward: [fx, fz], right: [-fz, fx], approach: [x - 14 * fx, z - 14 * fz] });
const route = [[20, 0], ...CORNERS.slice(1), [16, 0]];
const PLAN = { id: 'blocks', name: 'Blocks', distance: 996, entry: 20, law: 0, route, streets: STREETS,
  gates: [gate(20, 0, 1, 0), gate(300, 100, 0, 1), gate(150, 200, -1, 0), gate(0, 100, 0, -1), gate(16, 0, 1, 0)] };

const town = () => {
  const roam = { world, time: 0, vehicles: new Map(), cam: { yaw: 0 }, systems: {}, player: { mode: 'foot', x: 0, z: 0, heading: 0 }, seatedIn: () => null };
  return roam;
};

/** Runs a field until everyone is in or `seconds` are over. `each(time, drivers)` every step. */
function run(roam, field, line, { seconds = 200, lead, each } = {}) {
  let time = 0;
  const drivers = field.own.drivers.map((d) => ({ ...d }));
  while (time < seconds && drivers.some(({ rival }) => rival.time === null && !rival.out)) {
    field.step(dt, { go: true, lead });
    time += dt;
    for (const { rival } of drivers) if (rival.time === null && rival.s >= line.finish) rival.time = time;
    each?.(time, drivers);
  }
  return drivers;
}

test('the racing line stays on the road, uses its width in the corners and passes every gate in order', () => {
  const line = raceLine(PLAN);
  assert.equal(line.gates.length, 5);
  for (let i = 1; i < 5; i++) assert.ok(line.gates[i] > line.gates[i - 1] + 90, 'gates in order');
  assert.ok(Math.abs(line.finish - line.gates[0] - 996) < 60, 'length ' + (line.finish - line.gates[0]));
  for (let s = 30; s < line.finish; s += 5) {
    const p = linePose(line, s);
    assert.ok(onStreet(p.x, p.z), 'on the street at ' + s);
  }
  const straight = linePose(line, line.gates[0] + 120);
  assert.ok(straight.z > 0.4 && straight.z < 3, 'keeps right on a two-way straight: ' + straight.z);
  assert.ok(Math.max(...line.bends) < 1 / 6.5, 'no corner tighter than ' + 1 / Math.max(...line.bends));
});

test('a course that ends elsewhere has room to stop, and gravel is driven slower', () => {
  const plan = { ...PLAN, route: [[20, 0], [300, 0], [300, 150]], after: [[300, 150], [300, 250]], gates: [PLAN.gates[0], gate(300, 150, 0, 1)] };
  const line = raceLine(plan);
  assert.ok(line.length - line.finish > 85 && line.length - line.finish < 110);
  const time = (hold) => {
    const roam = town(), field = new RaceField(roam), l = raceLine(PLAN, () => hold);
    const cast = rivalCast('p1-g', 1);
    Object.assign(cast[0], { skill: 0.8, kind: 'car' });
    field.open('p1-g', l, cast, [[8, 1.5, 0]], Math.PI / 2);
    field.own.drivers[0].rival.slipIn = Infinity;
    return run(roam, field, l)[0].rival.time;
  };
  const paved = time(1), loose = time(0.6);
  assert.ok(loose > paved + 1.5, 'paved ' + paved + ' loose ' + loose);
});

test('the cast is the same in every game, fair to the player’s car, and nobody is twice in it', () => {
  const a = rivalCast('p1-abc', 7), b = rivalCast('p1-abc', 7, VEHICLES.coupe);
  assert.deepEqual(a.map((r) => r.name), b.map((r) => r.name), 'names do not depend on the car');
  assert.equal(new Set(a.map((r) => r.name)).size, 7);
  assert.notDeepEqual(a.map((r) => r.name), rivalCast('p1-abd', 7).map((r) => r.name));
  assert.ok(a[0].skill > a[6].skill + 0.4);
  assert.ok(fairKinds(VEHICLES.coupe).includes('coupe') && !fairKinds(VEHICLES.coupe).includes('pickup'));
  assert.ok(fairKinds(VEHICLES.pickup).includes('pickup') && !fairKinds(VEHICLES.pickup).includes('coupe'));
});

test('motorcycles race motorcycles, cars race cars, and what is pedalled or flown races nobody', () => {
  assert.deepEqual(['car', 'pickup', 'sportbike', 'dirtbike', 'bicycle', 'heli', 'cart'].map(raceClass), ['cars', 'cars', 'bikes', 'bikes', null, null, null]);
  for (const kind of ['car', 'pickup', 'sportbike', 'cruiser']) {
    const kinds = fairKinds(VEHICLES[kind]);
    assert.ok(kinds.includes(kind), kind + ': ' + kinds);
    assert.ok(kinds.every((k) => raceClass(k) === raceClass(kind)), kind + ' meets only its own class: ' + kinds);
  }
});

test('a rider who comes off gets up, walks back to the bike and rides on; the others hear of it', () => {
  const roam = town(), field = new RaceField(roam), line = raceLine(PLAN), cast = rivalCast('p1-off', 1, VEHICLES.dirtbike);
  const people = [];
  roam.systems = { authority: 'host', peds: { peds: people, place: (x, z) => { const p = { id: 9, x, z, state: 'down', _cue: { do: 'wait' } }; people.push(p); return p; },
    toss: (p) => { p.x += 5; p.up = 1.5; }, mount: (p) => { people.splice(people.indexOf(p), 1); }, letGo: (p) => { people.splice(people.indexOf(p), 1); } } };
  field.open('p1-off', line, cast, [[8, 1.5, 0]], Math.PI / 2);
  const [d] = field.own.drivers, { rival, v } = d;
  assert.equal(raceClass(v.kind), 'bikes');
  rival.slipIn = Infinity;
  roam.player.z = 40;
  for (let t = 0; t < 5; t += dt) field.step(dt, { go: true });
  assert.ok(v.speed > 6 && [...field.riders()].length === 1);
  let fell = false, back = 0;
  for (let t = 0; t < 25 && !back; t += dt) {
    if (t === 0) { v.speed = 6; v.lat = 9; } // the rear is away: nobody holds that
    field.step(dt, { go: true });
    if (v.fallen && !fell) {
      fell = true;
      assert.equal(rival.news, 'fell');
      assert.equal([...field.riders()].length, 0, 'nobody is drawn on it');
      assert.ok(field.rows(1)[0][0] % 1000 >= 100, 'and other games see it lying there');
    }
    for (const p of people) {
      if ((p.up -= dt) < 0) p.state = 'cue';
      if (p.state === 'cue' && p._cue.do === 'go') { const far = Math.hypot(p._cue.x - p.x, p._cue.z - p.z); if (far > 0.1) { p.x += (p._cue.x - p.x) / far * 3.6 * dt; p.z += (p._cue.z - p.z) / far * 3.6 * dt; } }
    }
    if (fell && !d.fall) back = t;
  }
  assert.ok(fell, 'a bike on its side has lost its rider');
  assert.ok(back > 1, 'back on after ' + back);
  assert.equal(people.length, 0, 'the walker is the rider again');
  const from = rival.s;
  for (let t = 0; t < 8; t += dt) field.step(dt, { go: true });
  assert.ok(!rival.out && rival.s > from + 15, 'and rides on: ' + (rival.s - from));
});

test('a driver who overdoes a corner slides wide of it and still finishes', () => {
  const roam = town(), field = new RaceField(roam), line = raceLine(PLAN), cast = rivalCast('p1-spin', 1);
  Object.assign(cast[0], { skill: 0.6, kind: 'car' });
  field.open('p1-spin', line, cast, [[8, 1.5, 0]], Math.PI / 2);
  roam.player.z = 40;
  const [{ rival, v }] = field.own.drivers;
  let slide = 0;
  rival.slip = 'spin';
  rival.slipLeft = 60;
  rival.slipIn = Infinity;
  run(roam, field, line, { each: () => { Object.assign(roam.player, { x: v.x, z: v.z + 40 }); slide = Math.max(slide, Math.abs(Math.atan2(v.lat, Math.max(v.speed, 3)))); } });
  assert.ok(slide > 0.2, 'the tail comes round: ' + slide);
  assert.ok(rival.time !== null || field.own === null || !rival.out, 'and it is not the end of the race');
});

test('five rivals on the grid all get round, on the tyres every player has', () => {
  const roam = town(), field = new RaceField(roam), line = raceLine(PLAN), slots = gridSlots(world, { blocked: () => false }, PLAN.gates[0], 6);
  assert.equal(slots.length, 6);
  const cast = rivalCast('p1-five', 5);
  field.open('p1-five', line, cast, slots.slice(0, 5).map(([x, z], n) => [x, z, n]), Math.PI / 2);
  for (const v of roam.vehicles.values()) assert.ok(v.driver && v.id.startsWith('race:'), 'driven, under an id of its own');
  let fastest = 0;
  const drivers = run(roam, field, line, { each: (t, all) => {
    // The player stands by; everybody passes at full detail.
    for (const { v } of all) { fastest = Math.max(fastest, v.speed / VEHICLES[v.kind].topSpeed); assert.ok(Number.isFinite(v.x + v.z + v.heading)); }
  } });
  const times = drivers.map((d) => d.rival.time);
  assert.ok(times.filter((t) => t !== null).length >= 4, 'finished: ' + times);
  assert.ok(Math.min(...times.filter(Boolean)) < Math.max(...times.filter(Boolean)) - 2, 'not a procession: ' + times);
  assert.ok(fastest <= 1.33, 'no faster than a player with the turbo: ' + fastest);
});

test('a rival who loses a wheel stops and is out, a flat tyre only slows one down', () => {
  const roam = town(), field = new RaceField(roam), line = raceLine(PLAN);
  roam.player.z = 30; // beside the road, not in front of them
  field.open('p1-wheel', line, rivalCast('p1-wheel', 2), [[0, 0, 0], [-12, 0, 1]], Math.PI / 2);
  const [a, b] = field.own.drivers;
  for (let t = 0; t < 4; t += 1 / 60) field.step(1 / 60, { go: true });
  assert.ok(a.v.speed > 3 && b.v.speed > 3);
  a.v.deflation = [1.4, 0, 0, 0];
  b.v.deflation = [1, 0, 0, 0];
  for (let t = 0; t < 6; t += 1 / 60) field.step(1 / 60, { go: true });
  assert.ok(a.rival.out && Math.abs(a.v.speed) < 0.5, 'stopped at ' + a.v.speed);
  assert.ok(!b.rival.out && !b.rival.gaveUp, 'a flat one goes on');
});

test('a rival far behind tries harder, one far ahead eases off, and neither beats the car', () => {
  assert.ok(effort(0) === 0);
  assert.equal(effort(500), 1);
  assert.equal(effort(-500), -1);
  assert.ok(effort(60) > 0 && effort(60) < 0.4);
  const lap = (lead) => {
    const roam = town(), field = new RaceField(roam), line = raceLine(PLAN), cast = rivalCast('p1-c', 1);
    Object.assign(cast[0], { skill: 0.5, kind: 'car', nerve: 0.7 });
    field.open('p1-c', line, cast, [[8, 1.5, 0]], Math.PI / 2);
    field.own.drivers[0].rival.slipIn = Infinity;
    return run(roam, field, line, { lead: () => lead })[0].rival.time;
  };
  const behind = lap(400), level = lap(0), ahead = lap(-400);
  assert.ok(behind < level - 1.5 && level < ahead - 3, [behind, level, ahead].join(' / '));
});

test('a rival goes round what stands in its way and stops for somebody on the road', () => {
  const roam = town(), field = new RaceField(roam), line = raceLine(PLAN), cast = rivalCast('p1-w', 1);
  Object.assign(cast[0], { skill: 0.6, temper: 0, kind: 'car' });
  field.open('p1-w', line, cast, [[8, 1.5, 0]], Math.PI / 2);
  const parked = newVehicle('car', [130, 2], Math.PI / 2, { id: 'park:1' });
  parked.moved = true; // left in the lane
  roam.vehicles.set(parked.id, parked);
  const [{ rival, v }] = field.own.drivers;
  rival.slipIn = Infinity;
  for (let t = 0; t < 14 && v.x < 170; t += dt) field.step(dt, { go: true });
  assert.ok(v.x >= 170, 'past it at ' + v.x);
  assert.equal(Math.round(v.health), 100, 'without touching it');
  // Somebody stands across the whole width further on. (The player is near: far from everyone a rival only follows its line.)
  roam.player.x = 200; roam.player.z = 60;
  roam.systems.peds = { peds: [-3, -1.5, 0, 1.5, 3].map((z, id) => ({ id, x: 262, z, state: 'stand' })) };
  let nearest = Infinity;
  for (let t = 0; t < 8; t += dt) { field.step(dt, { go: true }); nearest = Math.min(nearest, 262 - v.x); }
  assert.ok(nearest > 2.2, 'stopped ' + nearest + ' m short');
});

test('far from everybody a rival only follows the line, and becomes a real car again nearby', () => {
  const roam = town(), field = new RaceField(roam), line = raceLine(PLAN), cast = rivalCast('p1-f', 1);
  roam.player = { mode: 'foot', x: 5000, z: 5000, heading: 0 };
  field.open('p1-f', line, cast, [[8, 1.5, 0]], Math.PI / 2);
  const [d] = field.own.drivers;
  for (let t = 0; t < 10; t += dt) field.step(dt, { go: true });
  assert.ok(d.far && d.v.speed > 10);
  const before = [d.v.x, d.v.z];
  Object.assign(roam.player, { x: d.v.x + 60, z: d.v.z });
  field.step(dt, { go: true });
  assert.equal(d.far, false);
  assert.ok(Math.hypot(d.v.x - before[0], d.v.z - before[1]) < 1.2, 'without a jump');
  assert.ok(d.v.speed > 9);
});

test('after the race the rivals drive on and go when nobody looks', () => {
  const roam = town(), field = new RaceField(roam), line = raceLine(PLAN);
  field.open('p1-e', line, rivalCast('p1-e', 3), [[8, 1.5, 0], [1, 1.5, 1], [-6, 1.5, 2]], Math.PI / 2);
  Object.assign(roam.player, { x: -100, z: 60 });
  roam.cam.yaw = Math.PI; // looking away
  field.release();
  for (let t = 0; t < 60 && field.own; t += dt) field.step(dt, { go: true });
  assert.equal(field.own, null);
  assert.equal(roam.vehicles.size, 0);
});

test('rivals in another player’s game arrive as rows, move between them and go when the rows stop', () => {
  const roam = town(), field = new RaceField(roam), line = raceLine(PLAN), cast = rivalCast('p1-n', 7);
  field.open('p1-n', line, cast, Array.from({ length: 7 }, (_, n) => [8 - n * 7, 1.5, n]), Math.PI / 2);
  for (let t = 0; t < 6; t += dt) field.step(dt, { go: true });
  const p = field.rows(1), msg = { k: 'tg', a: 'race', r: 'ai', id: 'p1-n', p };
  assert.ok(JSON.stringify(msg).length < 700, 'the relay takes 1024 bytes: ' + JSON.stringify(msg).length);
  const clean = cleanTogether(msg);
  assert.deepEqual(clean.p, p);
  assert.equal(field.rows(0.1), null, 'four times a second at most');
  assert.equal(cleanTogether({ ...msg, p: [...p, p[0]] }), null, 'no more than seven');
  assert.equal(cleanTogether({ ...msg, p: [[1, 2, 3]] }), null);
  assert.equal(cleanTogether({ ...msg, p: [[1, 0, 1e9, 0, 0, 0, 0, 0]] }), null);

  const other = town(), theirs = new RaceField(other);
  theirs.show('p1-n', 'p1', clean.p, 10);
  assert.equal(other.vehicles.size, 7);
  const mine = field.own.drivers[0].v, seen = other.vehicles.get(mine.id);
  assert.equal(seen.kind, mine.kind);
  for (let t = 0; t < 0.25; t += dt) { field.step(dt, { go: true }); theirs.follow(dt, 10 + t); }
  assert.ok(Math.hypot(mine.x - seen.x, mine.z - seen.z) < 1.5, 'off by ' + Math.hypot(mine.x - seen.x, mine.z - seen.z));
  assert.equal(theirs.show('p1-second', 'p1', clean.p, 10.3), null, 'one race at a time from one player');
  theirs.follow(dt, 15);
  assert.equal(other.vehicles.size, 0);
});

test('entry money: never more paid out than paid in, and the night race only after dark', () => {
  for (let field = 2; field <= RIVALS.max + 1; field++) {
    const paid = [1, 2, 3, 4].map((place) => racePrize(40, field, place));
    assert.ok(paid.reduce((a, b) => a + b, 0) <= 40 * field, field + ' racers: ' + paid);
    assert.ok(paid[0] > 40 && paid[0] > paid[1] && paid[3] === 0);
  }
  assert.ok(raceOpen({ night: true }, 23) && raceOpen({ night: true }, 3) && !raceOpen({ night: true }, 13) && raceOpen({}, 13));
});
