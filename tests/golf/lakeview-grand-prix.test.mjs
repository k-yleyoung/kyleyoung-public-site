import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { cityCircuitPlans } from '../../public/golf/js/circuit-route.js';
import { CircuitTrial } from '../../public/golf/js/circuit.js';
import { circuitMedal, readCircuitAwards, recordCircuitAward } from '../../public/golf/js/circuit-awards.js';
import { drivingInstruction } from '../../public/golf/js/city-navigation.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(root.href, null, async url => new Response(readFileSync(new URL(url))));
const circuits = cityCircuitPlans(world);
const id = 'lakeview-grand-prix';
const plan = circuits.find(c => c.id === id);

// Walk every leg in order, including a run-up and a few metres beyond FINISH.
// Small samples exercise the actual swept gate planes, including the tight bends.
function traverse(visit) {
  const finish = plan.gates.at(-1);
  const points = [plan.gates[0].approach, ...plan.route, finish.pos.map((p, i) => p + 3 * finish.forward[i])];
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i];
    const distance = Math.hypot(bx - ax, bz - az);
    const steps = Math.ceil(distance / 1.8);
    for (let j = 1; j <= steps; j++) {
      const x = ax + (bx - ax) * j / steps, z = az + (bz - az) * j / steps;
      visit({ x, z, y: world.heightAt(x, z), heading: Math.atan2(bx - ax, az - bz) }, distance / steps);
    }
  }
}

test('Lakeview threads the mapped streets well clear of schools, with every gate on the pavement', () => {
  assert.equal(circuits.length, 8);
  assert.ok(plan.distance > 2500 && plan.distance < 2550);
  assert.ok(circuits.slice(0, 3).every(c => c === plan || c.distance < plan.distance / 3));
  assert.equal(plan.gates.length, 15);
  for (const c of circuits) for (const gate of c.gates) assert.equal(world.streetSurfaceAt(...gate.pos), SURFACE.ROAD, c.id);
  const schools = world.course.buildings.filter(b => b.kind === 'school').map(({ poly }) => {
    const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
    return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  });
  assert.ok(schools.length > 0);
  const fromSchool = (x, z) => Math.min(...schools.map(([west, east, north, south]) => Math.hypot(Math.max(0, west - x, x - east), Math.max(0, north - z, z - south))));
  for (const c of circuits) for (const gate of [c.gates[0], c.gates.at(-1)]) // people gather at the start and the finish
    assert.ok(fromSchool(...gate.pos) > 150, c.id + ' ' + fromSchool(...gate.pos).toFixed(0) + ' m from a school');
  traverse(({ x, z }) => {
    assert.ok([SURFACE.ROAD, SURFACE.PATH].includes(world.streetSurfaceAt(x, z)));
    for (const [west, east, north, south] of schools)
      assert.ok(Math.hypot(Math.max(0, west - x, x - east), Math.max(0, north - z, z - south)) > 300);
  });
});

test('long fixed race legs keep turn directions beyond the normal route refresh distance', () => {
  const approach = plan.legs[10];
  const location = [1306.7, 710, Math.PI];
  assert.equal(drivingInstruction(approach, ...location), null);
  const hint = drivingInstruction(approach, ...location, true);
  assert.equal(hint.kind, 'right');
  assert.equal(hint.street, 'Trenton Road');
  assert.ok(Math.abs(hint.distance - 14.3) < 0.2);
  assert.equal(drivingInstruction(approach, 1280, 725, -Math.PI / 2, true), null);
});

test('all Lakeview gates count in sequence, the ghost reloads separately and medals pay once', () => {
  const saved = new Map();
  const storage = () => ({ getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) });
  const trial = new CircuitTrial(plan, storage);
  const [x, z] = plan.gates[0].approach;
  const car = { id: 'test', kind: 'car', x, z, y: world.heightAt(x, z), speed: 18, heading: 0, health: 100 };
  trial.start(car);
  traverse((pose, distance) => trial.step(distance / car.speed, Object.assign(car, pose)));
  assert.equal(trial.phase, 'complete');
  assert.equal(trial.result.medal.name, 'Gold');
  const reopened = new CircuitTrial(plan, storage);
  assert.equal(reopened.bestMs, trial.lastMs);
  assert.equal(reopened.replay.splits.length, plan.gates.length);
  for (const c of circuits) if (c !== plan) assert.equal(new CircuitTrial(c, storage).bestMs, null);
  const progress = {};
  const result = { id, elapsedMs: trial.lastMs };
  assert.equal(recordCircuitAward(progress, result, 1000).delta, 100);
  assert.equal(recordCircuitAward(readCircuitAwards(progress), result, 1000).delta, 0);
  assert.equal(circuitMedal(id, 156_001).name, 'Silver');
  assert.equal(circuitMedal(id, 275_000).name, 'Bronze');
  assert.equal(circuitMedal(id, 275_001), null);
});
