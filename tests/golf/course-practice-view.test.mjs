import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Raycaster, Vector3 } from 'three';
import { buildPracticeScenery } from '../../public/golf/js/course-practice-view.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { GREEN_HILLS_COURSE, golfWorld } from '../../public/golf/js/golf-courses.js';
import { countryClubPracticeGreen, practiceFacilities } from '../../public/golf/js/golf-practice.js';
import { CUP_RADIUS } from '../../public/golf/js/physics.js';
import { loadWorld } from '../../public/golf/js/world.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const disk = async (url) => new Response(await readFile(new URL(url)));
const atlas = await loadWorld(root.href, null, disk, GREEN_HILLS);
const world = golfWorld(atlas, GREEN_HILLS_COURSE);
const { drivingRange, puttingGreen } = world.course;

function hitAt(mesh, [x, z]) {
  const ground = world.heightAt(x, z);
  const ray = new Raycaster(new Vector3(x, ground + 4, z), new Vector3(0, -1, 0), 0, 5);
  return ray.intersectObject(mesh)[0]?.point.y - ground;
}

function dispose(meshes) {
  for (const mesh of meshes) {
    mesh.geometry.dispose();
    mesh.material.map?.dispose();
    mesh.material.dispose();
  }
}

test('the Green Hills slab uses the mapped corners and leaves both playable tees and four targets fixed', () => {
  const before = structuredClone(practiceFacilities(atlas));
  const recordedRange = structuredClone(drivingRange);
  const meshes = buildPracticeScenery(world, drivingRange, null);
  try {
    const [slab, flags] = meshes;
    assert.equal(meshes.length, 2);
    assert.equal(slab.material.map.image.width, 64);
    const [a, b, c, d] = drivingRange.concrete;
    const bounds = slab.geometry.attributes.position;
    for (const [x, z] of [a, b, c, d]) {
      assert.ok(Array.from({ length: bounds.count }, (_, i) => i).some(i =>
        Math.hypot(bounds.getX(i) - x, bounds.getZ(i) - z) < .0001));
    }
    const sample = a.map((v, i) => .67 * v + .12 * b[i] + .05 * c[i] + .16 * d[i]);
    const lift = hitAt(slab, sample);
    assert.ok(lift > -.02 && lift < .03, lift);
    const grassTee = drivingRange.stations[0].tee;
    const matTee = drivingRange.stations[1].tee;
    assert.ok(Number.isNaN(hitAt(slab, grassTee)));
    assert.ok(Math.abs(hitAt(slab, matTee) - .021) < .008);
    for (const { pos } of drivingRange.targets) {
      const flagHeight = hitAt(flags, pos);
      assert.ok(flagHeight > 2.1 && flagHeight < 2.2);
    }
    assert.deepEqual(practiceFacilities(atlas), before);
    assert.deepEqual(drivingRange, recordedRange);
  } finally {
    dispose(meshes);
  }
});

test('both practice greens keep their visual cups on the pins and their small marks clear of the putting lines', () => {
  for (const plan of [puttingGreen, countryClubPracticeGreen(atlas)]) {
    assert.ok(plan);
    const meshes = buildPracticeScenery(world, null, plan);
    try {
      assert.equal(meshes.length, 1);
      const [green] = meshes;
      assert.ok(green.frustumCulled);
      assert.ok(green.geometry.boundingSphere.radius < 15);
      for (const { tee, pin } of plan.putts) {
        const poleHeight = hitAt(green, pin);
        assert.ok(poleHeight > .58 && poleHeight < .61);
        assert.ok(Math.abs(hitAt(green, [pin[0] + CUP_RADIUS * .92, pin[1]]) - .014) < .003);
        assert.ok(Number.isNaN(hitAt(green, [pin[0] + CUP_RADIUS * 1.03, pin[1]])));
        for (let i = 0; i <= 10; i++) {
          const at = tee.map((value, axis) => value + (pin[axis] - value) * i / 11);
          assert.ok(Number.isNaN(hitAt(green, at)));
        }
      }
    } finally {
      dispose(meshes);
    }
  }
  assert.deepEqual(buildPracticeScenery(world, null, null), []);
});
