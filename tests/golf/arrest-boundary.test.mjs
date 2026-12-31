import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HEAT, POLICE, Police, arrestStep, heatStep, newArrest, newHeat, policeSees,
  reportPoints, starsFor, timeToClearHeat,
} from '../../public/golf/js/wanted.js';
import { CRIMES, SearchArea } from '../../public/golf/js/police-crime.js';
import { fakeVehicles } from './combat-helpers.mjs';

const driver = { id: 'p1', x: 0, z: 0, level: 1, speed: 0, grounded: true, inVehicle: true };
const cruiser = ['police-1', 4, 0, 0, 0, 0, driver.id, 100];

function patrol() {
  const police = new Police({}, { buildingAt: () => null }, {
    rng: () => 0.5, vehicleApi: { ...fakeVehicles, vehicleStep() {} },
  });
  police.applySnapshot([cruiser]);
  return police;
}

test('evasion raises the shared wanted level while the driver remains in sight', () => {
  const dt = 1 / 30;
  const gain = CRIMES.evading.points * dt;
  for (const level of [2, 3]) {
    const heat = newHeat();
    reportPoints(heat, HEAT.levels[level - 1] - gain);
    assert.equal(heat.level, level - 1);
    // PoliceChase.step adds evasion directly before roam calls heatStep.
    heat.value += gain;
    heatStep(heat, dt, { seen: true });
    assert.equal(starsFor(heat.value), level);
    assert.equal(heat.level, level);
    assert.equal(heat.quiet, 0);
  }
});

test('host arrest progress survives a snapshot with continuous contact', () => {
  const police = patrol();
  const suspects = [driver];
  assert.deepEqual(police.step(POLICE.arrestStill - 0.5, { suspects }).arrests, []);
  police.applySnapshot(police.snapshot());
  assert.deepEqual(police.step(0.5, { suspects }).arrests, [driver.id]);
});

for (const [reason, snapshot] of [
  ['absent', []],
  ['reassigned', [cruiser.with(6, 'p2')]],
  ['leaving', [cruiser.with(5, 2)]],
  ['wrecked', [cruiser.with(7, 0)]],
  ['moving too fast', [cruiser.with(4, POLICE.pullOverSpeed)]],
]) {
  test(`host arrest starts over if the cruiser was ${reason} between steps`, () => {
    const police = patrol();
    const step = (dt) => police.step(dt, { suspects: [driver] }).arrests;
    assert.deepEqual(step(POLICE.arrestStill - 0.5), []);
    police.applySnapshot(snapshot);
    police.applySnapshot([cruiser]);
    assert.deepEqual(step(0.5), []);
    assert.deepEqual(step(POLICE.arrestStill - 0.5), [driver.id]);
  });
}

test('breaking sight behind a wall cancels capture and lets the search expire', () => {
  const { units, world } = patrol();
  const heat = newHeat(), arrest = newArrest(), search = new SearchArea();
  reportPoints(heat, CRIMES.carTheft.points);
  const step = (dt) => {
    const seen = policeSees(units, driver, world);
    heatStep(heat, dt, { seen });
    search.update(dt, { stars: starsFor(heat.value), seen, suspect: driver });
    assert.equal(arrestStep(arrest, { units, me: driver, world, dt }), false);
  };
  step(POLICE.arrestStill - 0.5);
  assert.ok(arrest.progress > 0);
  world.buildingAt = (x) => x > 1 && x < 3;
  step(0.5);
  assert.deepEqual(arrest, newArrest());
  assert.equal(heat.quiet, 0.5);
  assert.ok(search.active);
  step(timeToClearHeat(heat) + 0.1);
  assert.equal(heat.level, 0);
  assert.equal(heat.value, 0);
  assert.equal(search.active, false);
});
