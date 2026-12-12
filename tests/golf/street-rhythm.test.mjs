import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { Peds, buildWalkways } from '../../public/golf/js/peds.js';
import { streetWeatherAt } from '../../public/golf/js/street-weather.js';
import { phaseAt, streetRhythm, densityAt, lingerFactor, paceFactor, inDowntown } from '../../public/golf/js/street-rhythm.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async (path) => new Response(await readFile(new URL(path))));
const paths = buildWalkways(world.course, world);
const seeded = () => {
  let seed = 4242;
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
};
const dry = (t) => ({ ...streetWeatherAt(t), rain: 0 });
const NOON = 60, EVENING = 300, NIGHT = 500, MORNING = 700;
const coffee = [359.98, 280.92], cinema = [213.69, -1416.55], gallery = [237.05, 1978.31];

test('the 960 s clock maps onto the host day/night cycle', () => {
  assert.equal(phaseAt(0), 'midday');
  assert.equal(phaseAt(EVENING), 'evening');
  assert.equal(phaseAt(NIGHT), 'night');
  assert.equal(phaseAt(MORNING), 'morning');
  assert.equal(phaseAt(950), 'midday');
  assert.equal(phaseAt(960 + NIGHT), 'night');
  assert.ok(streetWeatherAt(NIGHT).night > .9);
  assert.equal(streetRhythm(undefined).active, false);
  assert.equal(densityAt(streetRhythm(null), 0, 0), 1);
});

test('venues peak in their own hour and the town is quiet at night', () => {
  const at = (t, [x, z], shop) => densityAt(streetRhythm(dry(t)), x, z, shop);
  assert.ok(at(MORNING, coffee) > at(NIGHT, coffee));
  assert.ok(at(MORNING, coffee) > 1);
  assert.ok(at(NOON, gallery) > at(EVENING, gallery));
  assert.ok(at(EVENING, cinema) > at(NOON, cinema));
  assert.ok(at(NIGHT, cinema) < .6, 'nightlife never crowds');
  assert.ok(at(NIGHT, [0, 600]) < .35, 'residential is quiet at night');
  assert.ok(at(NOON, [240, 1640]) >= 1.2, 'downtown browsers at midday');
  for (const t of [NOON, EVENING, NIGHT, MORNING]) assert.ok(at(t, cinema) <= 1.25 && at(t, coffee) <= 1.25);
});

test('rain shortens lingering, quickens pace and thins the street', () => {
  const sun = streetRhythm(dry(NOON));
  const wet = streetRhythm({ ...dry(NOON), rain: 1 });
  assert.ok(lingerFactor(wet, true) < .5 && lingerFactor(sun, true) > 1);
  assert.ok(paceFactor(wet) > paceFactor(sun));
  assert.ok(1.6 * paceFactor(wet) * 1.07 < 2.1, 'a brisk walk, not a jog');
  assert.ok(densityAt(wet, 240, 1640, true) < densityAt(sun, 240, 1640, true));
});

test('downtown Locust and Webster footpaths are tagged shop', () => {
  const crowd = new Peds(paths, world, { rng: seeded(), max: 30, streetLife: true });
  const downtown = crowd._ww.filter((w) => !w.crossing && inDowntown(w.mx, w.mz));
  assert.ok(downtown.length > 4);
  assert.ok(downtown.filter((w) => w.shop).length >= 4);
  assert.ok(crowd._ww.filter((w) => w.crossing).every((w) => !w.shop));
});

test('a crowd follows the clock without despawning anyone nearby', () => {
  const visitor = { id: 'v', x: 240, z: 1645, heading: 0, onFoot: true };
  const count = (t, rain = 0) => {
    const crowd = new Peds(paths, world, { rng: seeded(), max: 30, streetLife: true });
    const weather = { ...dry(t), rain };
    for (let i = 0; i < 300; i++) crowd.step(.1, { players: [visitor], weather });
    for (const p of crowd.peds) {
      assert.ok(!world.buildingAt(p.x, p.z));
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z));
    }
    return { n: crowd.peds.filter((p) => Math.hypot(p.x - visitor.x, p.z - visitor.z) < 55).length, crowd };
  };
  const noon = count(NOON).n, night = count(NIGHT).n;
  assert.ok(noon > night, `noon ${noon} vs night ${night}`);
  assert.ok(noon <= 14, 'no excessive crowding');

  // Moving from noon to night never removes a nearby person outright.
  const crowd = new Peds(paths, world, { rng: seeded(), max: 30, streetLife: true });
  for (let i = 0; i < 100; i++) crowd.step(.1, { players: [visitor], weather: dry(NOON) });
  const before = new Set(crowd.peds.filter((p) => Math.hypot(p.x - visitor.x, p.z - visitor.z) < 40).map((p) => p.id));
  crowd.step(.1, { players: [visitor], weather: dry(NIGHT) });
  const after = new Set(crowd.peds.map((p) => p.id));
  for (const id of before) assert.ok(after.has(id), `ped ${id} vanished at dusk`);
});

test('rain keeps people moving instead of idling', () => {
  const visitor = { id: 'v', x: 240, z: 1645, heading: 0, onFoot: true };
  const idle = (rain) => {
    const crowd = new Peds(paths, world, { rng: seeded(), max: 30, streetLife: true });
    let standing = 0, total = 0;
    for (let i = 0; i < 400; i++) {
      crowd.step(.1, { players: [visitor], weather: { ...dry(NOON), rain } });
      if (i > 100 && i % 10 === 0) for (const p of crowd.peds) { total++; if (p.state === 'stand') standing++; }
    }
    return standing / Math.max(1, total);
  };
  const dryShare = idle(0), wetShare = idle(1);
  assert.ok(wetShare < dryShare, `rain ${wetShare.toFixed(2)} vs dry ${dryShare.toFixed(2)}`);
});

test('the Locust footpath over asphalt is for crossing, never a place for a conversation', () => {
  const peds = new Peds(paths, world, {rng:seeded(), streetLife:true});
  assert.equal(peds._clearForStop(242.49,1634.64),false);
  assert.equal(peds._clearForStop(243.94,1634.64),false);
  assert.equal(peds._clearForStop(234.37,1645.5),false);
  assert.equal(peds._clearForStop(237.37,1607.98),true);
});
