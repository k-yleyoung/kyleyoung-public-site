// Every car in the game is named after the real model it is based on, and nothing claims a licence for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { CAR_MODELS } from '../../public/golf/js/vehicle-variants.js';
import { VEHICLES, PARKED_TRIMS, VESPER, PIONEER } from '../../public/golf/js/vehicle.js';
import { EXOTICS } from '../../public/golf/js/exotics.js';
import { EXOTIC_NAMES, exoticName } from '../../public/golf/js/phone-core.js';
import { ROAD_CARS, SHOWROOM_CARS, carModel, realCarName } from '../../public/golf/js/car-models.js';

test('every road model and showroom car has a real make, model and year', () => {
  const models = new Set(Object.values(CAR_MODELS).flatMap((list) => list.map(([name]) => name)));
  for (const name of [...models, 'box', 'semi', 'coupe', 'roadster', 'rally', 'vesper', 'crawler', 'park:8', 'park:11', 'park:18']) assert.ok(ROAD_CARS[name], name);
  assert.deepEqual(Object.keys(SHOWROOM_CARS).sort(), [...EXOTICS].sort());
  for (const car of [...Object.values(ROAD_CARS), ...Object.values(SHOWROOM_CARS)]) {
    const oldest = /cycle/i.test(car.category) ? 1960 : 1980; // the older bikes are a 1965 Schwinn and a 1971 Honda
    assert.ok(car.make && car.model && car.year > oldest && car.name === car.make + ' ' + car.model, car.name);
  }
  for (const name of EXOTICS) { assert.equal(EXOTIC_NAMES[name], realCarName(name)); assert.equal(exoticName('exotic:' + name), realCarName(name)); }
});

test('names shown in the game come from that list', () => {
  for (const kind of ['coupe', 'roadster', 'rally']) assert.equal(VEHICLES[kind].name, realCarName(kind));
  for (const trim of ['park:8', 'park:11', 'park:18']) assert.equal(PARKED_TRIMS[trim].name, realCarName(trim));
  assert.equal(VESPER.name, realCarName('vesper'));
  assert.equal(PIONEER.name, realCarName('crawler'));
  assert.equal(carModel('dealer:vesper-abc')?.make, 'Aston Martin');
  assert.equal(carModel('nope'), null);
});

test('nothing in the game says the cars are officially licensed', () => {
  const root = new URL('../../public/golf/', import.meta.url);
  const files = ['index.html', 'about.html', ...readdirSync(new URL('js/', root)).filter((f) => f.endsWith('.js')).map((f) => 'js/' + f)];
  for (const file of files) assert.doesNotMatch(readFileSync(new URL(file, root), 'utf8'), /officially licen[sc]ed|official vehicle licen[sc]e/i, file);
  assert.ok(!existsSync(new URL('vehicles.html', root)));
});
