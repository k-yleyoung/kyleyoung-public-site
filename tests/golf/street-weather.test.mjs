import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Systems } from '../../public/golf/js/roam.js';
import { packEnt, unpackEnt } from '../../public/golf/js/roam-net.js';
import { automaticHeadlights, blendStreetWeather, DAY_CYCLE, SHOWER_EVERY, streetWeatherAt, WEATHER_CYCLE } from '../../public/golf/js/street-weather.js';
import { applyWeatherLight, weatherUniforms } from '../../public/golf/js/weather-light.js';
import { SKY } from '../../public/golf/js/terrain.js';
import { AERIAL_EXTINCTION } from '../../public/golf/js/gfx-post.js';
import { localForecast } from '../../public/golf/js/seasonal-weather.js';

test('rain builds as the sky closes, with wet roads drying after the shower passes', () => {
  const clear = streetWeatherAt(0);
  assert.equal(clear.cloud, 0);
  assert.equal(clear.rain, 0);
  assert.equal(clear.wetness, 0);
  const coming = streetWeatherAt(100);
  assert.ok(coming.cloud > 0.3);
  assert.equal(coming.rain, 0);
  const storm = streetWeatherAt(233);
  assert.ok(storm.cloud > 0.9 && storm.rain > 0.67 && storm.wetness > 0.9);
  const lingering = streetWeatherAt(370);
  assert.equal(lingering.rain, 0);
  assert.ok(lingering.wetness > 0.8);
  assert.equal(streetWeatherAt(515).wetness, 0);
  assert.deepEqual(streetWeatherAt(NaN), clear);

  for (let i = 0; i <= WEATHER_CYCLE * 3; i++) {
    const { rain, cloud, wetness, mist } = streetWeatherAt(i);
    for (const value of [rain, cloud, wetness, mist]) assert.ok(value >= 0 && value <= 1);
  }
  assert.notEqual(streetWeatherAt(233 + WEATHER_CYCLE).rain, storm.rain);
});

test('a joining guest and the next host use the shared traffic timestamp for rain', () => {
  const system = Object.assign(Object.create(Systems.prototype), {
    authority: 'client', weather: streetWeatherAt(0),
    traffic: { time: 0, applySnapshot(rows, time) { this.time = time; } },
  });
  const bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
  // The town's forecast is fine in four weather cycles of five (town-weather.test.mjs): this is the same moment of the
  // shower in the first cycle that has one.
  const SHOWER = (SHOWER_EVERY - 1) * WEATHER_CYCLE + 229.675;
  const packet = unpackEnt(packEnt({ time: SHOWER, cars: [], peds: [] }), bounds);
  system.applySnapshot({ time: packet.t, cars: packet.tr });
  system.setAuthority('host');
  assert.equal(system.authority, 'host');
  assert.equal(system.pending, null);
  assert.deepEqual(system.weather, streetWeatherAt(SHOWER));
  const view = streetWeatherAt(0);
  blendStreetWeather(view, system.weather, 1 / 60);
  assert.ok(view.rain > 0 && view.rain < system.weather.rain * 0.1);
  for (let i = 0; i < 150; i++) blendStreetWeather(view, system.weather, 1 / 60);
  assert.equal(view.rain, system.weather.rain);
});

test('overcast updates existing fog and shared sky colours and can return to the clear palette', () => {
  const scene = new THREE.Scene();
  scene.background = SKY.fog.clone();
  scene.fog = new THREE.FogExp2(SKY.fog, SKY.fogDensity * 0.85);
  const shared = weatherUniforms();
  const colourRef = shared.uFogColor.value;
  applyWeatherLight(shared, scene, streetWeatherAt(230));
  assert.equal(shared.uFogColor.value, colourRef);
  assert.ok(scene.fog.density > 0.003 && scene.fog.density < 0.0055);
  assert.ok(scene.fog.color.equals(scene.background));
  assert.ok(!shared.uZenith.value.equals(SKY.zenith));
  applyWeatherLight(shared, scene, streetWeatherAt(0));
  assert.equal(scene.fog.density, SKY.fogDensity * 0.85);
  assert.ok(shared.uZenith.value.equals(SKY.zenith));
  assert.ok(scene.background.equals(SKY.fog));
});

test('rain, mist and snow keep their old fog and only dry air is clear', () => {
  // The haze before clear air was split from the ground fog (22 Dec): 1 - exp(-(range * density)^2).
  const before = (range, { cloud, mist }) => 1 - Math.exp(-((range * 0.00088 * (1 + cloud * 0.78 + mist * 3.4)) ** 2));
  const now = (range, density) => 1 - Math.exp(-range * AERIAL_EXTINCTION[1] - (range * density) ** 2);
  const shared = weatherUniforms(), density = weather => { applyWeatherLight(shared, {}, weather); return shared.uFogDensity.value; };
  const dry = { cloud: 0.05, rain: 0, wetness: 0, mist: 0 };
  for (const weather of [streetWeatherAt(233), localForecast(dry, 'rain'), localForecast(dry, 'snow'), localForecast(dry, 'funnel'), { ...dry, mist: 1 }]) {
    const d = density(weather);
    for (const range of [50, 200, 500, 1000, 3000]) {
      const gain = now(range, d) - before(range, weather);
      assert.ok(gain > -1e-9 && gain < 0.05, `${range} m: ${gain}`);
    }
  }
  assert.ok(now(3000, density(dry)) < 0.4, 'a town 3 km away is plain to see on a dry day');
  let last = 0;
  for (let rain = 0; rain <= 0.5; rain += 0.02) {
    const d = density({ cloud: 0.5, rain, wetness: rain, mist: 0.78 * rain + 0.19 * rain });
    assert.ok(d >= last && d - last < 0.0006, 'the fog closes in without a jump');
    last = d;
  }
});

test('night and twilight turn up and fade smoothly while automatic lamps follow darkness and rain', () => {
  const noon = streetWeatherAt(25);
  const rainyDay = streetWeatherAt(235);
  const dusk = streetWeatherAt(283);
  const dark = streetWeatherAt(529);
  const dawn = streetWeatherAt(619);
  const sunrise = streetWeatherAt(670);
  assert.equal(noon.night, 0);
  assert.equal(automaticHeadlights(noon), 0);
  assert.equal(rainyDay.night, 0);
  assert.ok(automaticHeadlights(rainyDay) > 0);
  assert.ok(dusk.night > 0.4 && dusk.night < 0.6 && dusk.twilight > 0.97);
  assert.equal(dark.night, 1);
  assert.equal(dark.twilight, 0);
  assert.equal(automaticHeadlights(dark), 1);
  assert.equal(dawn.night, 0.5);
  assert.equal(dawn.twilight, 1);
  assert.equal(sunrise.night, 0);
  assert.equal(automaticHeadlights(sunrise), 0);
  assert.equal(streetWeatherAt(529 + DAY_CYCLE).night, dark.night);
  assert.equal(streetWeatherAt(DAY_CYCLE - 0.001).night, streetWeatherAt(DAY_CYCLE).night);

  const view = streetWeatherAt(25);
  blendStreetWeather(view, dark, 1 / 60);
  assert.ok(view.night > 0 && view.night < 0.1);
  for (let i = 0; i < 150; i++) blendStreetWeather(view, dark, 1 / 60);
  assert.equal(view.night, 1);
});
