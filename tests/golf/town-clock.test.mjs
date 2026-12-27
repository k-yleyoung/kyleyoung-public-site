// town-clock.js: believable daily patterns for cars and people, from the shared clock alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { townTime, trafficLevel, crowdLevel, areaAt, WEEKDAYS } from '../../public/golf/js/town-clock.js';
import { gameClock } from '../../public/golf/js/phone-core.js';
import { streetRhythm, crowdCap } from '../../public/golf/js/street-rhythm.js';
import { streetWeatherAt } from '../../public/golf/js/street-weather.js';
import { localForecast } from '../../public/golf/js/seasonal-weather.js';
import { Traffic, buildLanes } from '../../public/golf/js/traffic.js';

/** Shared seconds at an hour of a weekday (0 = Sunday) in the first two weeks. */
function at(weekday, hour) {
  let best = 0, off = Infinity;
  for (let s = 0; s < 960 * 9; s += 1) {
    const t = townTime(s);
    const d = Math.abs(t.hours - hour);
    if (t.weekday === weekday && d < off) { off = d; best = s; }
  }
  assert.ok(off < .05, `no ${hour} h on day ${weekday}`);
  return best;
}
const [SUN, MON, TUE, , , FRI, SAT] = [0, 1, 2, 3, 4, 5, 6];
const SQUARE = [245, 1650], HOME = [900, 900], SCHOOL = [104, -1693], US36 = [600, 3990];

test('the hour is the phone\'s, the date changes at midnight, and a new game starts at noon on a Friday', () => {
  assert.equal(WEEKDAYS[townTime(0).weekday], 'Friday');
  assert.equal(townTime(0).hours, 12);
  let last = townTime(0).weekday, changes = 0;
  for (let s = 1; s < 960 * 8; s++) {
    const t = townTime(s);
    assert.equal(t.hours, gameClock(s).hours);
    if (t.weekday === last) continue;
    assert.equal(t.weekday, (last + 1) % 7);
    assert.ok(t.hours < .1, `the date changed at ${t.hours}`);
    last = t.weekday;
    changes++;
  }
  assert.equal(changes, 8);
  assert.ok(Number.isFinite(trafficLevel(NaN)) && Number.isFinite(crowdLevel(undefined)));
});

test('quiet at 3 a.m., rushes round work and school, a busy Friday evening downtown', () => {
  const cars = (d, h, p) => trafficLevel(at(d, h), ...p), people = (d, h, p) => crowdLevel(at(d, h), ...p);
  for (const day of [SUN, MON, FRI, SAT]) {
    assert.ok(cars(day, 3, HOME) < .1 && cars(day, 3, SQUARE) < .1, 'hardly a car at 3');
    assert.ok(people(day, 3, SQUARE) < .1, 'nobody out at 3');
  }
  assert.ok(cars(MON, 3, US36) >= .25, 'trucks on US 36 all night');
  assert.ok(cars(TUE, 7.75, HOME) > cars(TUE, 10, HOME) + .2, 'morning rush');
  assert.ok(cars(TUE, 17.25, HOME) > cars(TUE, 13.5, HOME) + .2, 'evening rush');
  assert.ok(cars(TUE, 7.75, HOME) > cars(SAT, 7.75, HOME) + .4, 'nobody commutes on a Saturday');
  assert.ok(people(TUE, 15.2, SCHOOL) > people(TUE, 13, SCHOOL) + .1 && people(TUE, 15.2, SCHOOL) > people(SAT, 15.2, SCHOOL) + .1, 'school lets out');
  assert.ok(cars(FRI, 20.5, SQUARE) > 2 * cars(TUE, 20.5, SQUARE), 'Friday night downtown');
  assert.ok(people(FRI, 20.5, SQUARE) > people(TUE, 20.5, SQUARE) + .3);
  assert.ok(cars(FRI, 20.5, SQUARE) > cars(FRI, 20.5, HOME), 'downtown, not everywhere');
  assert.ok(people(SUN, 10, SQUARE) < people(SAT, 10, SQUARE), 'shops shut on Sunday');
});

test('the level of a part of town is the same whoever asks first, and moves on with the clock', () => {
  const noon = at(TUE, 12), night = at(TUE, 3), places = [SQUARE, HOME, SCHOOL, US36];
  const alone = [noon, night].map((t) => places.map((p) => { crowdLevel(-1, 0, 0); return crowdLevel(t, ...p); }));
  for (let n = 0; n < 3; n++) for (const [k, t] of [noon, night].entries()) {
    assert.deepEqual([...places].reverse().map((p) => crowdLevel(t, ...p)).reverse(), alone[k]);
    assert.equal(crowdLevel(t, ...HOME, true), alone[k][0], 'a storefront walk is as full as downtown');
  }
  assert.ok(alone[0][1] > alone[1][1] * 4);
});

test('levels stay in range and never jump', () => {
  for (const [x, z] of [SQUARE, HOME, SCHOOL, US36]) {
    let c = trafficLevel(0, x, z), p = crowdLevel(0, x, z);
    for (let s = 1; s < 960 * 7; s++) {
      const a = trafficLevel(s, x, z), b = crowdLevel(s, x, z);
      assert.ok(a >= .03 && a <= 1 && b >= .03 && b <= 1.25, `${s}: ${a} ${b}`);
      assert.ok(Math.abs(a - c) < .4 && Math.abs(b - p) < .45, `jump at ${townTime(s).hours.toFixed(2)} on ${WEEKDAYS[townTime(s).weekday]}: ${c}>${a} ${p}>${b}`);
      c = a; p = b;
    }
  }
  assert.equal(areaAt(...SQUARE), 'downtown');
  assert.equal(areaAt(...US36), 'highway');
  assert.equal(areaAt(...SCHOOL), 'school');
  assert.equal(areaAt(undefined, 3), 'town');
});

test('a chosen sky changes what one player sees, never the crowd or the traffic', () => {
  const shared = streetWeatherAt(60), seen = localForecast(streetWeatherAt(60), 'night');
  assert.ok(seen.night > shared.night);
  assert.equal(streetRhythm(shared).time, 60);
  // The policy has no way to learn of a sky, and the game hands it the shared clock and weather.
  const read = (f) => readFileSync(new URL(`../../public/golf/js/${f}`, import.meta.url), 'utf8');
  assert.ok(!/visibleWeather|\.sky\b(?! choice)/.test(read('town-clock.js').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')));
  const systems = read('roam.js').match(/export class Systems \{[\s\S]*?\n\}/)[0];
  assert.match(systems, /demand: trafficLevel/);
  assert.match(systems, /peds\.step\(dt, \{ weather: this\.weather/);
  assert.ok(!/visibleWeather|this\.sky/.test(systems));
});

const loop = () => {
  const roads = [], junctions = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) junctions.push([i * 150, j * 150]);
  let id = 1;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    const n = i * 5 + j;
    if (i < 4) roads.push({ id: id++, kind: 'secondary', lanes: 2, width: 7, speed: 11, a: n, b: n + 5, pts: [junctions[n], junctions[n + 5]] });
    if (j < 4) roads.push({ id: id++, kind: 'secondary', lanes: 2, width: 7, speed: 11, a: n, b: n + 1, pts: [junctions[n], junctions[n + 1]] });
  }
  return buildLanes(roads, junctions);
};
const seeded = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

test('traffic follows the demand: cars thin out unseen, never in view, and come back', () => {
  let share = 1;
  const t = new Traffic(loop(), { rng: seeded(5), maxCars: 24, streetLife: true, drivers: true, demand: () => share });
  const me = [{ id: 'me', x: 300, z: 300, heading: 0 }];
  const settle = (s) => { for (let i = 0; i < s * 20; i++) t.step(.05, 0, me); };
  settle(60);
  assert.ok(t.cars.length >= 18, `${t.cars.length} cars by day`);
  share = .1;
  let before = new Map(t.cars.map((c) => [c.id, c]));
  for (let i = 0; i < 240 * 20; i++) {
    t.step(.05, 0, me);
    const now = new Map(t.cars.map((c) => [c.id, c]));
    for (const [id, c] of before) if (!now.has(id)) {
      const ahead = -(c.z - 300), d = Math.hypot(c.x - 300, c.z - 300);
      assert.ok(d > 100 && !(ahead > .9 * d && d < 200), `car ${id} vanished in view at ${Math.round(c.x)},${Math.round(c.z)}`);
    }
    before = now;
  }
  assert.ok(t.cars.length <= 4, `${t.cars.length} cars at night`);
  assert.equal(t.maxCars, 24, 'the quality setting is untouched');
  share = 1;
  settle(120);
  assert.ok(t.cars.length >= 18, `${t.cars.length} cars again`);
  // A guest's own setting (no cars of its own) still wins.
  t.maxCars = 0;
  const n = t.cars.length;
  settle(20);
  assert.ok(t.cars.length <= n);
});

test('the crowd has a size for the hour, and none of its own without weather', () => {
  const players = [{ x: SQUARE[0], z: SQUARE[1] }];
  const cap = (s) => crowdCap(streetRhythm({ time: s, night: 0, rain: 0 }), 30, players);
  assert.equal(cap(at(FRI, 12.5)), 30);
  assert.ok(cap(at(TUE, 3)) <= 3);
  assert.ok(cap(at(FRI, 20.5)) > cap(at(TUE, 20.5)));
  assert.equal(crowdCap(streetRhythm(null), 30, players), 30);
});
