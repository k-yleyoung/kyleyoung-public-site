import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import './three-register.mjs';
import { Matrix4, Vector3 } from 'three';
import { QUALITY } from '../../public/golf/js/config.js';
import { applyResidentialPhotoTrees, grownTree, residentialCrownLookup } from '../../public/golf/js/residential-photo-trees.js';
import { buildTrees } from '../../public/golf/js/scenery.js';
import { SOUTHWEST_CROWN_FITS } from '../../public/golf/js/southwest-crown-survey.js';

const root = new URL('../../public/golf/data2/', import.meta.url);

test('photo corrections distinguish returns sharing an easting and preserve source order across gaps', () => {
  const a = [22, 5, 13, 2, 0], b = [22, 8, 12, 2, 1];
  const course = {
    version: 2, origin: { e: 452450, n: 4406715, zone: 15 },
    photoTreeExclusions: [a, b, [22, 5, 14, 2.02], a],
    photoTrees: [[8, -3, 7, 1, 0]],
  };
  const lambert = [-489.5, 189.5, 5.78, 2, 0];
  const survivors = [[22, 8, 12, 2, 0], [22, 5, 14.1, 2, 0], [22, 5, 14, 2.1, 0], [22, 6, 13, 2, 0]];
  const records = [a, b, survivors[0], lambert, [22, 5, 14.02, 2, 0], ...survivors.slice(1), b];
  const trees = Float32Array.from(records.flat());
  const corrected = applyResidentialPhotoTrees(course, { trees });
  assert.deepEqual(corrected.treeSourceIds, Uint32Array.of(2, 3, 5, 6, 7, 0x50000000));
  assert.deepEqual(corrected.trees, Float32Array.from([
    survivors[0], [...lambert.slice(0, 4), 1], ...survivors.slice(1), ...course.photoTrees,
  ].flat()));
  assert.deepEqual(trees, Float32Array.from(records.flat()));
  const unchanged = { trees: Float32Array.from(survivors.flat()) };
  assert.equal(applyResidentialPhotoTrees({ ...course, photoTrees: [] }, unchanged), unchanged);
});

test('residential photo corrections update the surveyed trees and retain their source identities', async () => {
  const course = JSON.parse(await readFile(new URL('course.json', root), 'utf8'));
  const base = gunzipSync(await readFile(new URL('trees.bin.gz', root)));
  const south = gunzipSync(await readFile(new URL('downtown/trees.bin.gz', root)));
  const bytes = Buffer.concat([base, south]);
  const trees = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
  const treeSourceIds = Uint32Array.from({ length: trees.length / 5 }, (_, i) => 0x40000000 + i);
  const outdated = new Set([
    '-731.5,1968.5', '-730.5,1945.5', '-727.5,1943.5', '-707.5,1939.5',
    '-420.5,395.5', '-497.5,26.5', '-49.5,1417.5', '59.5,1803.5',
    '169.5,1471.5', '169.5,1477.5', '169.5,1487.5', '173.5,1491.5',
  ]);
  const keep = Array.from(treeSourceIds.keys()).filter(i => !outdated.has(`${trees[i * 5]},${trees[i * 5 + 1]}`));
  assert.equal(treeSourceIds.length - keep.length, outdated.size);

  const corrected = applyResidentialPhotoTrees(course, { trees, treeSourceIds });
  assert.equal(corrected.trees.length, keep.length * 5);
  assert.equal(corrected.treeSourceIds.length, keep.length);
  let evergreenCount = 0;
  for (const [index, source] of keep.entries()) {
    const expected = trees.slice(source * 5, source * 5 + 5);
    if (expected[0] === -489.5 && expected[1] === 189.5) {
      assert.equal(expected[4], 0);
      expected[4] = 1;
      evergreenCount++;
    }
    assert.deepEqual(corrected.trees.subarray(index * 5, index * 5 + 5), expected);
    assert.equal(corrected.treeSourceIds[index], treeSourceIds[source]);
  }
  assert.equal(evergreenCount, 1);
});

test('surveyed crown bounds attach to existing tree records and preserve the trunk position', async () => {
  const course = JSON.parse(await readFile(new URL('course.json', root), 'utf8'));
  const west = gunzipSync(await readFile(new URL('west-chillicothe/trees.bin.gz', root)));
  const trees = new Float32Array(west.buffer, west.byteOffset, west.byteLength / 4);
  const lookup = residentialCrownLookup(course);
  assert.equal(residentialCrownLookup({ ...course, origin: { ...course.origin, zone: 14 } }), null);
  let matches = 0;
  for (let i = 0; i < trees.length; i += 5) if (lookup(...trees.subarray(i, i + 5))) matches++;
  assert.equal(matches, SOUTHWEST_CROWN_FITS.length);

  const original = Float32Array.of(-1011.5, 1808.5, 21.01, 2, 0);
  const x = original[0], z = original[1];
  // Drawn as tall and wide as the summers since the flight made it.
  const { h: height, fit } = grownTree(0, original[2], original[3], 0, lookup(...original));
  assert.equal(lookup(x, z, 12, 2, 0), null);
  assert.equal(lookup(x, z, original[2], 2, 1), null);
  const scene = { course, bounds: { minX: x - 256, minZ: z - 256 }, heightAt: () => 225, trees: original };
  const model = buildTrees(scene, QUALITY.high);
  const matrix = new Matrix4();
  // Species trees: near and mid crowns are leaf-card models, the trunk a separate instance,
  // and far trees side/top impostors scaled to the crown footprint and full height.
  const meshAt = lod => model.group.children.find(mesh => mesh.count && mesh.userData.treeLod === lod);
  const checkFootprint = mesh => {
    assert.ok(mesh);
    mesh.getMatrixAt(0, matrix);
    const reference = new Vector3().setFromMatrixPosition(matrix);
    const scale = new Vector3().setFromMatrixScale(matrix);
    assert.deepEqual([reference.x, reference.z], [x, z]);
    assert.ok(Math.abs(scale.x - fit.major) < 1e-5);
    assert.ok(Math.abs(scale.z - fit.minor) < 1e-5);
    const bounds = mesh.geometry.boundingBox;
    assert.ok(bounds.max.y <= 1);
    assert.ok(reference.y + bounds.max.y * scale.y <= 225 + height + 1e-5);
  };
  try {
    model.refill(x, z);
    checkFootprint(meshAt('near'));
    meshAt('trunk').getMatrixAt(0, matrix);
    const trunk = new Vector3().setFromMatrixPosition(matrix);
    assert.deepEqual([trunk.x, trunk.z], [x, z]);
    model.refill(x + 150, z);
    checkFootprint(meshAt('mid'));
    model.refill(x + 600, z);
    const far = meshAt('far');
    far.getMatrixAt(0, matrix);
    const base = new Vector3().setFromMatrixPosition(matrix);
    const size = new Vector3().setFromMatrixScale(matrix);
    // The top stands at the tree's height. The foot is on the ground, or under it where the crown hangs lower than the
    // picture's own, never above it.
    assert.deepEqual([base.x, base.z], [x, z]);
    assert.ok(base.y <= 225 && base.y > 225 - height * .4, `foot at ${base.y}`);
    assert.ok(Math.abs(size.x - fit.major) < 1e-5 && Math.abs(size.z - fit.minor) < 1e-5);
    assert.ok(Math.abs(base.y + size.y - 225 - height) < 1e-3, `top at ${base.y + size.y}`);
    assert.equal(scene.trees[3], 2);
  } finally {
    model.dispose();
  }
});
