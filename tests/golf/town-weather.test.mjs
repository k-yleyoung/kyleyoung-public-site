import test from 'node:test';
import assert from 'node:assert/strict';
import { Systems } from '../../public/golf/js/roam.js';
import { DAY_CYCLE, FAIR_CLOUD, SHOWER_EVERY, WEATHER_CYCLE, automaticHeadlights, fineWeatherAt, streetWeatherAt, townWeatherAt } from '../../public/golf/js/street-weather.js';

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

test('a fine day keeps the clock, the dark and a light breeze of the shared forecast', () => {
  for (let t = 0; t < DAY_CYCLE * 2; t += 7) {
    const fine = townWeatherAt(t), shared = streetWeatherAt(t);
    assert.equal(fine.time, shared.time);
    assert.equal(fine.night, shared.night);
    assert.equal(fine.twilight, shared.twilight);
    assert.ok(fine.windX >= 1.5 && fine.windX < 1.7 && fine.windZ >= 0 && fine.windZ < 0.1, 'breeze at ' + t);
    for (const key of Object.keys(shared)) assert.ok(Number.isFinite(fine[key]), key + ' at ' + t);
    assert.deepEqual(Object.keys(fine), Object.keys(shared));
  }
  assert.ok(townWeatherAt(DAY_CYCLE * 0.45).night > 0.9, 'night still falls');
});

test('the shower still passes, whole and unchanged, once in every run of weather cycles', () => {
  for (const run of [0, 1, 2, 7]) {
    const start = (run * SHOWER_EVERY + FINE_CYCLES) * WEATHER_CYCLE;
    let rained = 0, wet = 0;
    for (let t = start; t < start + WEATHER_CYCLE; t++) {
      assert.equal(fineWeatherAt(t), false);
      const w = townWeatherAt(t);
      assert.deepEqual(w, streetWeatherAt(t));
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
  assert.deepEqual({ ...held }, streetWeatherAt(FIRST_SHOWER + 233));
  assert.ok(held.rain > 0.4 && held.wetness > 0.5);
  system.traffic.time = FIRST_SHOWER + WEATHER_CYCLE + 233;
  system.sampleWeather();
  assert.equal(held.rain, 0);
  assert.equal(held.wetness, 0);
  assert.equal(held.mist, 0);
  assert.deepEqual(townWeatherAt(NaN), townWeatherAt(0));
});
