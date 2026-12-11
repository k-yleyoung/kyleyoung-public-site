import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { applyResidentialPhotoTrees } from '../../public/golf/js/residential-photo-trees.js';

const root = new URL('../../public/golf/data2/', import.meta.url);

test('residential photo corrections update the surveyed trees and retain their source identities', async () => {
  const course = JSON.parse(await readFile(new URL('course.json', root), 'utf8'));
  const base = gunzipSync(await readFile(new URL('trees.bin.gz', root)));
  const south = gunzipSync(await readFile(new URL('downtown/trees.bin.gz', root)));
  const bytes = Buffer.concat([base, south]);
  const trees = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
  const treeSourceIds = Uint32Array.from({ length: trees.length / 5 }, (_, i) => 0x40000000 + i);
  const outdated = new Set(['-731.5,1968.5', '-730.5,1945.5', '-727.5,1943.5', '-707.5,1939.5', '-420.5,395.5', '-497.5,26.5']);
  const keep = Array.from(treeSourceIds.keys()).filter(i => !outdated.has(`${trees[i * 5]},${trees[i * 5 + 1]}`));
  assert.equal(treeSourceIds.length - keep.length, 6);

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
