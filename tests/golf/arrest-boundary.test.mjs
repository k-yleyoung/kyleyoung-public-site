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
  const before = police.snapshot();
  police.applySnapshot([cruiser.with(1, POLICE.arrestWalk)]);
  police.applySnapshot(before);
  assert.deepEqual(police.step(0.5, { suspects }).arrests, [driver.id]);
});

for (const [reason, snapshot] of [
  ['absent', []],
  ['reassigned', [cruiser.with(6, 'p2')]],
  ['leaving', [cruiser.with(5, 2)]],
  ['wrecked', [cruiser.with(7, 0)]],
  ['moving too fast', [cruiser.with(4, POLICE.pullOverSpeed)]],
  ['beyond walking range', [cruiser.with(1, POLICE.arrestWalk + 1)]],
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

test('a wall breaks one arrest while another cruiser still sees both drivers', () => {
  const police = patrol();
  police.world.buildingAt = (x) => x > -3 && x < -1;
  const other = { ...driver, id: 'p2', z: 4 };
  const second = ['police-2', 4, 4, 0, 0, 0, other.id, 100];
  const step = (dt) => police.step(dt, { suspects: [driver, other] });

  police.applySnapshot([cruiser, second]);
  assert.deepEqual(step(POLICE.arrestStill - 0.5).arrests, []);
  const before = police.snapshot();
  // While following the host, only the first cruiser goes behind a wall and returns.
  police.applySnapshot([second, cruiser.with(1, -4)]);
  const assigned = police.units.filter((u) => u.suspectId === driver.id);
  assert.equal(policeSees(assigned, driver, police.world), false);
  assert.equal(policeSees(police.units, driver, police.world), true);
  police.applySnapshot(before);
  assert.deepEqual(step(0.5).arrests, [other.id]);
  assert.deepEqual(step(POLICE.arrestStill - 0.5).arrests, [driver.id]);
});

test('losing sight cancels capture and a new alert after expiry needs a full hold', () => {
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

  world.buildingAt = () => null;
  reportPoints(heat, CRIMES.carTheft.points);
  step(0.5);
  assert.equal(search.active, true);
  assert.equal(heat.quiet, 0);
  assert.equal(arrest.t, 0.5);
  assert.equal(arrestStep(arrest, { units, me: driver, world, dt: POLICE.arrestStill - 0.5 }), true);
  assert.deepEqual(arrest, newArrest());
});
