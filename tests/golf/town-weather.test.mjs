import test from 'node:test';
import assert from 'node:assert/strict';
import { Systems } from '../../public/golf/js/roam.js';
import { DAY_CYCLE, FAIR_CLOUD, SHORT_NIGHT, SHOWER_EVERY, WEATHER_CYCLE, automaticHeadlights, fineWeatherAt, streetWeatherAt, townWeatherAt } from '../../public/golf/js/street-weather.js';

// Kyle, 27 Dec 2026: "the environment or weather feels a little depressing so just make it really nice weather".
const FINE_CYCLES = SHOWER_EVERY - 1, FIRST_SHOWER = FINE_CYCLES * WEATHER_CYCLE;

test('a session begins with fine weather: dry streets, an open sky and no mist until the first shower cycle', () => {
  assert.ok(FIRST_SHOWER >= 45 * 60, 'three quarters of an hour of play before any rain');
  let most = 0;
  for (let t = 0; t < FIRST_SHOWER; t++) {
    const w = townWeatherAt(t);
    assert.equal(fineWeatherAt(t), true, 'fine at ' + t);
    assert.equal(w.rain, 0, 'rain at ' + t);
    assert.equal(w.wetness, 0, 'wet at ' + t);
    assert.equal(w.mist, 0, 'mist at ' + t);
    assert.ok(w.cloud >= 0 && w.cloud <= FAIR_CLOUD + 1e-12, 'cloud ' + w.cloud + ' at ' + t);
    assert.equal(automaticHeadlights(w) > 0, w.night > 0.18, 'lamps follow the dark alone at ' + t);
    most = Math.max(most, w.cloud);
  }
  assert.ok(most > 0.05 && most <= 0.1 + 1e-12, 'a few light clouds cross, no more: ' + most);
  assert.equal(townWeatherAt(0).cloud, 0);
});

test('a fine day keeps the clock and a light breeze of the shared forecast', () => {
  for (let t = 0; t < DAY_CYCLE * 2; t += 7) {
    const fine = townWeatherAt(t), shared = streetWeatherAt(t);
    assert.equal(fine.time, shared.time);
    assert.ok(fine.windX >= 1.5 && fine.windX < 1.7 && fine.windZ >= 0 && fine.windZ < 0.1, 'breeze at ' + t);
    for (const key of Object.keys(shared)) assert.ok(Number.isFinite(fine[key]), key + ' at ' + t);
    assert.deepEqual(Object.keys(fine), Object.keys(shared));
  }
  assert.ok(townWeatherAt(DAY_CYCLE / 2).night > 0.99, 'night still falls');
});

// Kyle, 27 Dec 2026, asked whether the nights should be shorter as well: "Shorter nights".
test('the night is short: dark for about two minutes of the sixteen, round midnight', () => {
  const HOUR = DAY_CYCLE / 24, MIDNIGHT = DAY_CYCLE / 2; // noon is t = 0 (ambient-audio.js, phone-core.js)
  const { dusk, dawn } = SHORT_NIGHT;
  assert.ok(dusk[0] >= 9 * HOUR && dusk[1] <= MIDNIGHT && dawn[0] >= MIDNIGHT && dawn[1] <= 15 * HOUR, 'the sun sets before midnight and rises after it');
  let dark = 0, black = 0, dim = 0, sharedDark = 0;
  for (let t = 0; t < DAY_CYCLE; t++) {
    const { night, twilight } = townWeatherAt(t), shared = streetWeatherAt(t).night;
    assert.ok(night >= 0 && night <= 1 && night <= shared + 1e-12, 'never darker than the shared forecast at ' + t);
    assert.ok(Math.abs(twilight - 4 * night * (1 - night)) < 1e-12);
    if (t < dusk[0] || t > dawn[1]) assert.equal(night, 0, 'daylight at ' + t);
    if (t >= dusk[1] && t <= dawn[0]) assert.equal(night, 1, 'dark at ' + t);
    // The low sun stands in the west while it sets and in the east while it rises (roam.js `morning`).
    if (night > 0 && night < 1) assert.equal(t > MIDNIGHT, t >= dawn[0], 'which half of the night ' + t);
    if (night > 0.5) dark++;
    if (night === 1) black++;
    if (night > 0) dim++;
    if (shared > 0.5) sharedDark++;
  }
  assert.ok(dark >= 110 && dark <= 150, `dark for ${dark} s of ${DAY_CYCLE}`);
  assert.ok(black >= 60 && black <= 90 && dim <= 210, `${black} s black, ${dim} s not full daylight`);
  assert.ok(sharedDark > 2.2 * dark, `it was ${sharedDark} s`);
  // A session starts at noon: more than six minutes of daylight before the first dusk, and light again before ten.
  assert.equal(townWeatherAt(6 * 60).night, 0);
  assert.equal(townWeatherAt(9.7 * 60).night, 0);
  // Every day and every kind of weather has the same night.
  for (const t of [400, 430, 480, 530, 570]) {
    for (let day = 1; day < 9; day++) assert.equal(townWeatherAt(t + day * DAY_CYCLE).night, townWeatherAt(t).night);
  }
  for (let t = 0; t < DAY_CYCLE * 4; t += 13) assert.equal(automaticHeadlights(townWeatherAt(t)) > 0, townWeatherAt(t).night > 0.18 || townWeatherAt(t).rain > 0.48);
});

test('the shower still passes, whole and unchanged, once in every run of weather cycles', () => {
  for (const run of [0, 1, 2, 7]) {
    const start = (run * SHOWER_EVERY + FINE_CYCLES) * WEATHER_CYCLE;
    let rained = 0, wet = 0;
    for (let t = start; t < start + WEATHER_CYCLE; t++) {
      assert.equal(fineWeatherAt(t), false);
      const w = townWeatherAt(t), shared = streetWeatherAt(t);
      for (const key of ['time', 'cloud', 'rain', 'wetness', 'mist', 'windX', 'windZ']) assert.equal(w[key], shared[key], key + ' at ' + t);
      assert.deepEqual(Object.keys(w), Object.keys(shared));
      if (w.rain > 0.3) rained++;
      if (w.wetness > 0.5) wet++;
    }
    assert.ok(rained > 120 && wet > 200, `run ${run}: ${rained} s of rain, ${wet} s of wet road`);
    assert.equal(fineWeatherAt(start + WEATHER_CYCLE), true);
    assert.equal(townWeatherAt(start + WEATHER_CYCLE + 233).rain, 0);
  }
  // Every strength of shower takes its turn.
  const peaks = new Set([0, 1, 2].map(run => Math.round(100 * Math.max(...Array.from({ length: WEATHER_CYCLE }, (_, i) => townWeatherAt((run * SHOWER_EVERY + FINE_CYCLES) * WEATHER_CYCLE + i).rain)))));
  assert.equal(peaks.size, 3);
});

test('the whole room reads the town forecast from the shared traffic clock, into the same object', () => {
  const system = Object.assign(Object.create(Systems.prototype), { weather: streetWeatherAt(0), traffic: { time: 233 } });
  const held = system.weather;
  assert.equal(system.sampleWeather(), held);
  assert.deepEqual({ ...held }, townWeatherAt(233));
  assert.equal(held.rain, 0);
  system.traffic.time = FIRST_SHOWER + 233;
  system.sampleWeather();
  assert.deepEqual({ ...held }, townWeatherAt(FIRST_SHOWER + 233));
  assert.deepEqual({ ...held, night: 0, twilight: 0 }, { ...streetWeatherAt(FIRST_SHOWER + 233), night: 0, twilight: 0 });
  assert.ok(held.rain > 0.4 && held.wetness > 0.5);
  system.traffic.time = FIRST_SHOWER + WEATHER_CYCLE + 233;
  system.sampleWeather();
  assert.equal(held.rain, 0);
  assert.equal(held.wetness, 0);
  assert.equal(held.mist, 0);
  assert.deepEqual(townWeatherAt(NaN), townWeatherAt(0));
});
