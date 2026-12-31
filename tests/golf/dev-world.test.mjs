// dev-world.js: the photo-comparison page spawns the game's parked fleet and can show the game's skies.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pageOptions, overcastClock, skyWeather, parkedContacts, parkedFleet, parkedVehicles, parkedViewState } from '../../public/golf/js/dev-world.js';
import { GroundContacts } from '../../public/golf/js/ground-contacts.js';
import { applyWeatherLight, weatherUniforms } from '../../public/golf/js/weather-light.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { Roam } from '../../public/golf/js/roam.js';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { VehicleViews } from '../../public/golf/js/vehicles-view.js';
import { SKY_OPTIONS, localForecast } from '../../public/golf/js/seasonal-weather.js';
import { streetWeatherAt } from '../../public/golf/js/street-weather.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const load = () => loadCityWorld(root.href, null, async (url) => new Response(readFileSync(new URL(url))));
const world = await load();

test('parked cars are on unless parked=0; the sky option is read as given', () => {
  assert.deepEqual(pageOptions(''), { parked: true, sky: null });
  assert.deepEqual(pageOptions('?at=1,2,0,2.5&q=high&renderer=webgpu'), { parked: true, sky: null });
  assert.deepEqual(pageOptions('?parked=0&sky=overcast'), { parked: false, sky: 'overcast' });
  assert.equal(pageOptions('?parked=1').parked, true);
});

test('sky=overcast is the shared forecast at its heaviest dry daylight overcast', () => {
  const t = overcastClock();
  const w = skyWeather('overcast');
  assert.deepEqual({ ...w, manualSky: undefined, morning: undefined, snow: undefined, name: undefined },
    { ...streetWeatherAt(t), manualSky: undefined, morning: undefined, snow: undefined, name: undefined });
  assert.ok(w.cloud > 0.85, `cloud ${w.cloud}`);
  assert.equal(w.rain, 0);
  assert.equal(w.wetness, 0);
  assert.equal(w.night, 0);
  assert.equal(w.manualSky, false); // the cloud banks of the photographs apply: this page is compared with them
  assert.equal(w.morning, false);
  assert.equal(w.name, 'overcast');
  // No clock in the first three storm cycles is greyer while still dry.
  for (let s = 0; s < 2160; s += 3) {
    const o = streetWeatherAt(s);
    if (o.rain < 1e-3 && o.wetness < 1e-3 && o.night < 1e-3) assert.ok(o.cloud <= w.cloud + 1e-9, String(s));
  }
});

test('menu skies, the automatic forecast and unknown names', () => {
  assert.equal(skyWeather(null), null);
  assert.equal(skyWeather(''), null);
  assert.equal(skyWeather('purple'), null);
  for (const name of Object.keys(SKY_OPTIONS).filter((k) => k !== 'auto')) {
    const w = skyWeather(name);
    const want = localForecast(streetWeatherAt(0), name);
    for (const [k, v] of Object.entries(want)) assert.equal(w[k], v, `${name}.${k}`);
    assert.equal(w.manualSky, true, name);
    assert.equal(w.morning, name === 'dawn', name);
    assert.equal(w.snow, name === 'snow' ? 1 : 0, name);
  }
  assert.equal(skyWeather('auto').cloud, streetWeatherAt(0).cloud);
  assert.equal(skyWeather('auto').manualSky, false);
  assert.equal(skyWeather('400').time, 400);
  assert.equal(skyWeather('400').wetness, streetWeatherAt(400).wetness);
});

test('one parked car casts west at dawn and east at dusk as the comparison sky changes', (t) => {
  const flat = { heightAt: () => 0, normalAt: () => [0, 1, 0] };
  const sky = weatherUniforms(), contacts = parkedContacts(GroundContacts, flat, sky);
  const { mesh } = contacts;
  t.after(() => { mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); });
  assert.equal(mesh.material.uniforms.uCloud, sky.uCloud);
  assert.equal(mesh.material.uniforms.uNight, sky.uNight);
  const car = { id: 'park:1', kind: 'car', x: 0, y: 0, z: 0, heading: 0 };
  const spec = { width: 1.8, length: 4.5, height: 1.5 };
  for (const name of ['dawn', 'dusk', 'dawn']) {
    applyWeatherLight(sky, {}, skyWeather(name));
    contacts.begin(0, 0);
    contacts.vehicle(car, spec);
    contacts.end();
    assert.equal(mesh.count, 1);
    assert.ok(contacts.sun.distanceTo(sky.uSunDir.value) < 1e-9, name);
    assert.ok(mesh.material.uniforms.uPrintStrength.value > 0, name);
    const shiftX = 2 * mesh.instanceMatrix.array[12];
    assert.ok(name === 'dawn' ? shiftX < 0 : shiftX > 0, `${name} projected ${shiftX} m east`);
  }
});

test('the parked fleet is exactly what free roam spawns, without the tower exotics', async () => {
  // Settling the fleet can disturb the world (vehicleStep), so each spawn gets a fresh city, as each page does.
  const fleet = parkedVehicles(await parkedFleet(world));
  const other = await load();
  const host = { world: other, course: other.course, env: worldEnv(other), vehicles: new Map(),
    addVehicle: Roam.prototype.addVehicle, findCartSpots: Roam.prototype.findCartSpots };
  Roam.prototype.buildVehicles.call(host);
  const game = [...host.vehicles.values(), ...host.parkedFleet.dormant()];
  assert.equal(game.filter((v) => v.id.startsWith('exotic:')).length > 0, true);
  const kept = game.filter((v) => !v.id.startsWith('exotic:'));
  assert.deepEqual(fleet.map((v) => v.id), kept.map((v) => v.id));
  for (const [i, v] of fleet.entries()) {
    assert.deepEqual([v.kind, v.x, v.z, v.heading, v.colour], [kept[i].kind, kept[i].x, kept[i].z, kept[i].heading, kept[i].colour], v.id);
    assert.ok(Number.isFinite(v.y), v.id); // settled on the ground by vehicleStep
  }
  // Lots, surveyed bays and driveway cars all come through.
  assert.ok(fleet.some((v) => /^park:\d+$/.test(v.id) && +v.id.slice(5) < 1000));
  assert.ok(fleet.filter((v) => +v.id.slice(5) >= 1000000).length >= 80);
  assert.equal(new Set(fleet.map((v) => v.id)).size, fleet.length);
});

test('each parked vehicle draws through the game vehicle views, unlit and unoccupied', async () => {
  const fleet = parkedVehicles(await parkedFleet(world));
  const views = new VehicleViews(VEHICLES, { max: 128 });
  views.begin();
  for (const v of fleet) {
    const s = parkedViewState(v, VEHICLES);
    assert.equal(s.lights, false);
    assert.equal(s.occupied, false);
    assert.equal(s.maxHealth, VEHICLES[v.kind].health);
    assert.equal(s.id, v.id);
    views.add(s);
  }
  views.end(1);
  const used = Object.values(views.kinds).reduce((n, k) => n + k.used, 0);
  assert.ok(used >= Math.min(fleet.length, 128), `drew ${used}`);
});
