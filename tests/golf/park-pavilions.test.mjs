import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { loadWorld } from '../../public/golf/js/world.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { PARK_PAVILIONS, pavilionPoint } from '../../public/golf/js/simpson-pavilions.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { canEnter } from '../../public/golf/js/interiors.js';
import { emptyTown, JOBS, readTown, townAction } from '../../public/golf/js/town-progress.js';

test('the four mapped picnic shelters open through both ends, retain their roofs and have solid picnic furniture', async () => {
  const dir = new URL('../../public/golf/data2/', import.meta.url);
  const world = await loadWorld(
    '/d/',
    null,
    async (u) => new Response(readFileSync(new URL(u.split('/').at(-1), dir)))
  );
  const env = worldEnv(world);
  const buildings = world.course.buildings.filter((b) => b.kind === 'pavilion');
  assert.equal(buildings.length, 4);
  assert.deepEqual(buildings.map((b) => b.name).sort(), Object.values(PARK_PAVILIONS).sort());
  for (const b of buildings) {
    const p = b.pavilion,
      point = (u, v) => pavilionPoint(p, u, v);
    // From outside one end to outside the other on the actual terrain, at avatar clearance.
    for (let u = -p.length / 2 - 0.6; u <= p.length / 2 + 0.6; u += 0.13)
      assert.equal(env.blocked(...point(u, p.stamp[1]), 0.35), false, b.name + ' aisle at ' + u);
    assert.equal(canEnter(world, b), false);
    assert.equal(world.buildingAt(...point(...p.stamp)), null);
    assert.equal(world.buildingAt(...point(...p.stamp), true)?.id, b.id);
    assert.ok(world.roofHeightAt(...point(...p.stamp)) > world.heightAt(...point(...p.stamp)) + 2);
    assert.notEqual(world.surfaceAt(...point(...p.stamp)), SURFACE.BUILDING);
    assert.ok(b.roofParts?.length);
    for (const table of p.tables) assert.equal(env.blocked(...point(...table), 0.25), true);
    for (const post of b.coverPosts) assert.equal(env.blocked(...post, 0.12), true);
    // Start on the lawn outside the roof: the Rotary shelter has low walls (photo 5854), and a car placed inside one may drive out of it.
    const [tu] = p.tables[0],
      pos = point(tu, -p.width / 2 - 2.9);
    const car = newVehicle('roadster', pos, Math.atan2(-p.uz, -p.ux));
    let hit = false;
    for (let i = 0; i < 130; i++)
      if (vehicleStep(car, { throttle: 0.7 }, world, 1 / 60).hits.some((h) => h.id === b.id)) hit = true;
    assert.ok(hit, b.name + ' tables or walls stop vehicles');
  }
});

test('the park passport remembers its shelter sequence and pays once on the final return', () => {
  let t = emptyTown();
  const step = () => townAction(t, 100, { type: 'job-step', ...t.active });
  assert.equal(townAction(t, 100, { type: 'job-start', id: 'parkPassport' }).status, 'started');
  assert.equal(step().status, 'advanced');
  const sequence = [];
  for (let stop = 0; stop < 4; stop++) {
    t = readTown(JSON.parse(JSON.stringify(t)));
    const [site, key] = JOBS.parkPassport.steps[t.active.stage];
    sequence.push(site);
    assert.equal(key, 'stamp');
    assert.equal(step().delta, 0);
  }
  assert.equal(new Set(sequence).size, 4);
  const final = { type: 'job-step', ...t.active };
  assert.equal(townAction(t, 100, final).delta, 160);
  assert.equal(townAction(t, 260, final).delta, 0);
});
