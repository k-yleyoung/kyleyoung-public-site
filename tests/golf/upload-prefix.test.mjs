import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { uploadPrefix } from '../../public/golf/js/upload-prefix.js';

test('a batch refilled every frame uploads its used part through one kept range', () => {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(160), 16);
  uploadPrefix(a, 3);
  const range = a.updateRanges[0];
  assert.deepEqual([range.start, range.count, a.version], [0, 48, 1]);
  a.clearUpdateRanges(); // what three.js does after each upload
  uploadPrefix(a, 7);
  assert.equal(a.updateRanges.length, 1);
  assert.equal(a.updateRanges[0], range, 'no new range');
  assert.deepEqual([range.start, range.count, a.version], [0, 112, 2]);
});
