import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Systems } from '../../public/golf/js/roam.js';
import { packEnt, unpackEnt } from '../../public/golf/js/roam-net.js';
import { automaticHeadlights, blendStreetWeather, DAY_CYCLE, streetWeatherAt, WEATHER_CYCLE } from '../../public/golf/js/street-weather.js';
import { applyWeatherLight, weatherUniforms } from '../../public/golf/js/weather-light.js';
import { SKY } from '../../public/golf/js/terrain.js';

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
  const packet = unpackEnt(packEnt({ time: 229.675, cars: [], peds: [] }), bounds);
  system.applySnapshot({ time: packet.t, cars: packet.tr });
  system.setAuthority('host');
  assert.equal(system.authority, 'host');
  assert.equal(system.pending, null);
  assert.deepEqual(system.weather, streetWeatherAt(229.675));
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
