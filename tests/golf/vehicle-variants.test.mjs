import test from 'node:test';
import assert from 'node:assert/strict';
import { CAR_MODELS, carModel, LOCAL_AREA, LOCAL_MODELS, localModel, modelSize } from '../../public/golf/js/vehicle-variants.js';
import { VEHICLES, newVehicle, vehicleSpec, variantSpec, vehicleStep, overlaps, PARKED_TRIMS } from '../../public/golf/js/vehicle.js';
import { buildCarBody, carVariant, CAR_VARIANTS } from '../../public/golf/js/car-body.js';
import { Mesher } from '../../public/golf/js/vehicles-view.js';
import { buildLanes, Traffic } from '../../public/golf/js/traffic.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { makeWorld } from './helpers.mjs';
import { seeded, realCourse } from './drive-helpers.mjs';

// The physics drives each road model at the size car-body.js draws it.

test('variants: the same models, shares and choice per id as car-body.js', () => {
  assert.deepEqual(Object.keys(CAR_MODELS).sort(), Object.keys(CAR_VARIANTS).sort());
  for (const [kind, list] of Object.entries(CAR_VARIANTS)) {
    assert.deepEqual(CAR_MODELS[kind].map(([n, w]) => [n, w]), list.map(([n, w]) => [n, w]), kind);
    for (let i = 0; i < 1500; i++) {
      for (const id of [`park:${i}`, `traffic:${i}`, `dealer:${i}`, i]) assert.equal(carModel(kind, id), carVariant(kind, id), `${kind} ${id}`);
    }
    for (const [name] of list) assert.equal(carModel(kind, 'park:3', name), carVariant(kind, 'park:3', name));
    assert.equal(carModel(kind, 'park:3', null, true), carVariant(kind, 'park:3', null, true));
  }
  assert.equal(carModel('coupe', 'traffic:1'), null);
});

test('variants: a part of town has a few models, the town all of them at their shares', () => {
  for (const kind of ['car', 'suv', 'pickup']) {
    const town = {}, names = CAR_MODELS[kind].map(([n]) => n);
    for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) {
      const here = new Set();
      for (let k = 0; k < 120; k++) {
        const model = localModel(kind, (i + .1 + k / 200) * LOCAL_AREA, (j + .5) * LOCAL_AREA, 700000 + i * 5000 + j * 200 + k);
        here.add(model);
        town[model] = (town[model] ?? 0) + 1;
      }
      assert.ok(here.size >= 2 && here.size <= LOCAL_MODELS[kind], `${here.size} ${kind} models`);
      assert.ok([...here].every((n) => names.includes(n)));
      if (kind === 'car') assert.ok(here.has('sedan2000'));
    }
    for (const [name, share] of CAR_MODELS[kind]) {
      const got = (town[name] ?? 0) / (14 * 14 * 120);
      assert.ok(got > share * .5 && got < share * 1.9, `${name}: ${got.toFixed(2)} of the town, ${share} as a road model`);
    }
  }
  assert.equal(localModel('car', 10, 10, 5), localModel('car', 10, 10, 5));
  assert.equal(localModel('truck', 10, 10, 5), null);
});

test('variants: lengths, widths, heights and wheelbases are the drawn bodies\' own', () => {
  for (const [kind, list] of Object.entries(CAR_MODELS)) {
    for (const [name] of list) {
      const drawn = buildCarBody(new Mesher(), name, 'far');
      const axles = [...new Set(drawn.wheels.map((w) => w[1]))];
      const size = modelSize(kind, name);
      assert.ok(Math.abs(size.length - drawn.L) < 0.005 && Math.abs(size.width - drawn.W) < 0.005
        && Math.abs(size.height - drawn.H) < 0.005, `${name}: ${JSON.stringify(size)} vs ${drawn.L} x ${drawn.W} x ${drawn.H}`);
      assert.ok(Math.abs(size.wheelbase - Math.abs(axles[0] - axles[1])) < 0.005, `${name} wheelbase`);
    }
  }
});

test('variants: kind sizes follow the new bodies, and other models drive at their own size', () => {
  assert.deepEqual([VEHICLES.pickup.length, VEHICLES.pickup.width, VEHICLES.pickup.height, VEHICLES.pickup.wheelbase], [5.89, 2.03, 1.96, 3.68]);
  assert.deepEqual([VEHICLES.suv.height, VEHICLES.suv.wheelbase], [1.78, 2.9]);
  assert.deepEqual([VEHICLES.police.height, VEHICLES.police.width], [1.56, 1.85]);
  const minivan = variantSpec('suv', 'minivan'), crossover = variantSpec('suv', 'crossover');
  assert.equal(minivan.length, 5.17);
  assert.equal(minivan.wheelbase, 3.03);
  assert.equal(crossover.length, 4.6);
  assert.ok(minivan.mass > VEHICLES.suv.mass && crossover.mass < VEHICLES.suv.mass, `${minivan.mass} ${crossover.mass}`);
  assert.equal(variantSpec('suv', 'midsuv'), null, 'the base model is the kind itself');
  assert.equal(variantSpec('suv', 'nope'), null);

  // Parked and traffic ids get the model they are drawn as; trims, players and others the base model.
  let id = 0;
  while (carModel('suv', `park:${id}`) !== 'minivan') id++;
  const v = newVehicle('suv', [0, 0], 0, { id: `park:${id}` });
  assert.equal(v.variant, 'minivan');
  assert.equal(vehicleSpec(v).length, 5.17);
  assert.equal(newVehicle('suv', [0, 0], 0, { id: 'me' }).variant, undefined);
  assert.equal(vehicleSpec(newVehicle('suv', [0, 0], 0, { id: 'me' })), VEHICLES.suv);
  assert.equal(newVehicle('suv', [0, 0], 0, { id: 'me', variant: 'crossover' }).variant, 'crossover');
  const trimId = Object.keys(PARKED_TRIMS).find((k) => PARKED_TRIMS[k].kind === 'suv');
  assert.equal(newVehicle('suv', [0, 0], 0, { id: trimId }).variant, undefined, 'a trim keeps its own handling');
  assert.equal(newVehicle('coupe', [0, 0], 0, { id: 'traffic:9' }).variant, undefined);

  // The longer body is solid where it is drawn: 5.17 + 4.6 m nose to tail needs 4.885 m between centres.
  const other = newVehicle('car', [0, 0], 0, { id: 'me' });
  v.x = 0; v.z = -4.95;
  assert.equal(overlaps(v, other), false);
  v.z = -4.82;
  assert.equal(overlaps(v, other), true, 'a minivan is longer than the base SUV');
  const base = newVehicle('suv', [0, -4.82], 0, { id: 'me' });
  assert.equal(overlaps(base, other), false);

  // It drives: a minivan turns wider than a crossover at the same speed and lock.
  const world = makeWorld({ paint: () => SURFACE.ROAD });
  const turn = (variant) => {
    const c = newVehicle('suv', [0, 60], 0, { id: 'me', variant });
    c.speed = 6;
    for (let i = 0; i < 60; i++) vehicleStep(c, { throttle: 0.2, steer: 1 }, world, 1 / 60);
    return c.heading;
  };
  assert.ok(turn('crossover') > turn('minivan'), 'the shorter wheelbase turns tighter');
});

test('variants: traffic cars take the size of the model they are drawn as', async () => {
  const c = await realCourse();
  const t = new Traffic(buildLanes(c.roads, c.junctions, c.bounds), { rng: seeded(4), maxCars: 40 });
  for (let i = 0; i < 30 * 20; i++) t.step(1 / 30);
  const seen = new Set();
  for (const car of t.cars) {
    const size = modelSize(car.kind, carModel(car.kind, `traffic:${car.id}`));
    if (!size) continue;
    seen.add(size.model);
    const want = size.base ? VEHICLES[car.kind] : size; // the base model is drawn at its kind's size
    assert.equal(car.length, want.length, `${car.kind} ${size.model}`);
    assert.equal(car.width, want.width);
  }
  assert.ok(seen.size >= 4, [...seen].join());
  const back = new Traffic(buildLanes(c.roads, c.junctions, c.bounds), { rng: seeded(5), maxCars: 0 });
  assert.ok(back.applySnapshot(t.snapshot(), t.time));
  for (const car of back.cars) assert.equal(car.length, t.cars.find((o) => o.id === car.id).length, 'kept across a handoff');
});

test('variants: a traffic car knocked off its lane slides as the model it is drawn as', () => {
  const road = { id: 1, name: 'Main', kind: 'tertiary', lanes: 2, width: 7.5, speed: 13.4, oneway: false, turnLane: false,
    pts: [[0, 400], [0, -400]], a: -1, b: -1 };
  const lanes = buildLanes([road], [], { minX: -100, maxX: 100, minZ: -400, maxZ: 400 });
  const north = lanes.find((l) => l.dir === 1);
  let id = 1;
  while (carModel('suv', `traffic:${id}`) !== 'minivan') id++;
  const world = makeWorld({ paint: () => SURFACE.ROAD });
  const made = [];
  const t = new Traffic(lanes, { rng: seeded(2), maxCars: 0, drivers: true,
    physics: { world, vehicleStep, newVehicle: (...a) => { const v = newVehicle(...a); made.push(v); return v; } } });
  assert.ok(t.applySnapshot([[id, 'suv', north.id, 200, 12, 0x335577, north.id, -1, 1, 0]], 0));
  const car = t.cars[0];
  assert.equal(car.length, 5.17);
  const me = [{ id: 'me', x: car.x + 20, z: car.z }];
  for (let i = 0; i < 10; i++) t.step(1 / 30, 0, me);
  Object.assign(car, { lat: 5, crashYaw: 1.3 });
  t.step(1 / 30, 0, me);
  assert.ok(car.sliding, 'sliding');
  assert.equal(made.length, 1);
  assert.equal(made[0].variant, 'minivan');
  assert.equal(vehicleSpec(made[0]).length, 5.17);
});
