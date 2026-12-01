import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { AVATAR, avatarStep, newAvatar, worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { canEnter } from '../../public/golf/js/interiors.js';
import { heliStep, newHeli, newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { makeWorld } from './helpers.mjs';
import { building, rect } from './vehicle-helpers.mjs';

const { buildBuilding, GeoBuffer, MAT } = await import('../../public/golf/js/houses.js');
const cover = {
  id: 11, kind: 'carport', closed: true, door: null, front: Math.PI / 2, poly: rect(0, -3, 10, 3),
  roof: 'gable', height: 2.5, ridge: 3.2,
  roofParts: [{ c: [5, 0], w: 10, d: 6, angle: Math.PI / 2, eave: 2.5, ridge: 3.2,
    type: 'gable', ridgeDir: Math.PI / 2, ridgeAt: [5, 0.5], datum: 10.2 }],
  coverPosts: [[0.25, -2.75], [0.25, 2.75], [9.75, -2.75], [9.75, 2.75]],
};
const house = building(rect(-10, -4, 0, 4), 5, 12);
const ridgeY = cover.roofParts[0].datum + cover.ridge;
const west = -Math.PI / 2;
const dt = 1 / 60;

test('an open cover keeps its measured roof and has no wall panels or entry geometry', () => {
  for (const lod of ['near', 'far']) {
    const buf = new GeoBuffer();
    const roof = buildBuilding(buf, cover, { ground: () => 10, lod });
    assert.deepEqual(roof.warnings, []);
    assert.ok(Math.abs(roof.bounds[4] - ridgeY) < 1e-8);
    assert.ok(buf.mat.every(m => m === MAT.PLAIN));
    assert.ok(buf.pos.every(Number.isFinite));
    assert.ok(Math.abs(roof.bounds[0]) < 1e-8 && Math.abs(roof.bounds[3] - 10) < 1e-8);
    for (let i = 0; i < buf.pos.length; i += 3) {
      const [x, y, z] = buf.pos.slice(i, i + 3);
      if (y >= 12) continue;
      assert.equal(lod, 'near', 'only the near mesh supplies support posts');
      assert.ok(cover.coverPosts.some(([px, pz]) => Math.abs(x - px) < 0.051 && Math.abs(z - pz) < 0.051));
    }
    assert.ok(lod === 'near' ? buf.triangles > 4 : buf.triangles === 4);
  }
});

test('a low measured cover keeps its grade-based eave below the indoor floor clearance', () => {
  const part = { ...cover.roofParts[0], datum: 10, eave: 1.95, ridge: 2.55 };
  const roof = { ...cover, height: part.eave, ridge: part.ridge, roofParts: [part] };
  const ground = () => 10;
  const open = buildBuilding(new GeoBuffer(), roof, { ground });
  const enclosed = buildBuilding(new GeoBuffer(), { ...roof, kind: 'garage' }, { ground });
  assert.ok(Math.abs(open.floor + open.eave - 11.95) < 1e-8);
  assert.ok(Math.abs(open.floor + open.ridge - 12.55) < 1e-8);
  assert.equal(enclosed.eave, 2);
});

test('walk and drive under the canopy, keep the neighboring wall and register the roof above', () => {
  const world = makeWorld({ buildings: [cover, house],
    paint: (x, z) => x < 0 && x > -10 && Math.abs(z) < 4 ? SURFACE.BUILDING : SURFACE.PATH });
  assert.equal(world.buildingAt(5, 0), null);
  assert.equal(world.buildingAt(5, 0, true).id, cover.id);
  assert.equal(world.roofHeightAt(5, 0), ridgeY);
  assert.equal(canEnter(world, cover), false);

  const env = worldEnv(world);
  const person = newAvatar([14, 0], west, env);
  const car = newVehicle('car', [14, 0], west);
  let hits = [];
  for (let n = 0; n < 360; n++) {
    avatarStep(person, { move: [-1, 0], run: true }, env, dt);
    const step = vehicleStep(car, { throttle: 0.4 }, world, dt);
    hits.push(...step.hits);
  }
  assert.ok(person.x >= AVATAR.radius && person.x < 1.5, person.x);
  assert.ok(car.x >= 2 && car.x < 3.8, car.x);
  assert.ok(hits.some(h => h.kind === 'wall' && h.id === house.id));
  assert.ok(hits.every(h => h.id !== cover.id));

  const helicopter = newHeli([5, 0], west);
  heliStep(helicopter, {}, world, dt);
  assert.ok(helicopter.y >= ridgeY, helicopter.y);
});
