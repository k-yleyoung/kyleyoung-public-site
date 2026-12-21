import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { Group, Mesh, MeshBasicMaterial, BoxGeometry, PerspectiveCamera, Scene } from 'three';
import { warmPrograms, within } from '../../public/golf/js/program-warmup.js';
import { groundProgramBatch } from '../../public/golf/js/tiles.js';

// A renderer double that records the render target each compile ran under.
function fakeRenderer({ ready = Promise.resolve(), fail = false } = {}) {
  const calls = [];
  let target = null;
  return {
    calls,
    info: { programs: [1, 2, 3] },
    getRenderTarget: () => target,
    setRenderTarget(t) { target = t; },
    compileAsync(object, camera, scene = null) {
      if (fail) throw new Error('bad shader');
      calls.push({ object, camera, scene, target, offscreen: !!target?.isWebGLRenderTarget });
      return ready;
    },
  };
}

test('programs compile under the pipeline render target and the target is restored', async () => {
  const renderer = fakeRenderer();
  const scene = new Scene(), camera = new PerspectiveCamera(), extra = new Group();
  const result = await warmPrograms(renderer, scene, camera, { offscreen: true, extra: [extra, null] });
  assert.equal(result.done, true);
  assert.equal(result.programs, 3);
  assert.deepEqual(renderer.calls.map(c => [c.object, c.scene, c.offscreen]), [[scene, null, true], [extra, scene, true]]);
  assert.equal(renderer.getRenderTarget(), null);
  // Direct rendering compiles for the canvas.
  const direct = fakeRenderer();
  await warmPrograms(direct, scene, camera, { offscreen: false });
  assert.equal(direct.calls[0].target, null);
});

test('a slow driver or a failing compile never holds the loading screen or stops the game', async () => {
  const slow = fakeRenderer({ ready: new Promise(() => {}) });
  const t0 = Date.now();
  assert.equal((await warmPrograms(slow, new Scene(), new PerspectiveCamera(), { timeoutMs: 30 })).done, false);
  assert.ok(Date.now() - t0 < 1000);
  const broken = fakeRenderer({ fail: true });
  const warn = console.warn;
  let warned = 0;
  console.warn = () => { warned++; };
  try {
    assert.equal((await warmPrograms(broken, new Scene(), new PerspectiveCamera(), { offscreen: true })).done, false);
  } finally {
    console.warn = warn;
  }
  assert.equal(warned, 1);
  assert.equal(broken.getRenderTarget(), null);
  const rejected = fakeRenderer({ ready: Promise.reject(new Error('lost context')) });
  assert.equal((await warmPrograms(rejected, new Scene(), new PerspectiveCamera())).done, false);
});

test('within resolves with the value or the fallback', async () => {
  assert.equal(await within(Promise.resolve(7), 1000, 'late'), 7);
  assert.equal(await within(new Promise(() => {}), 10, 'late'), 'late');
  const late = Symbol('late');
  assert.equal(await within(new Promise(() => {}), 10, late), late);
});

test('the ground batch holds one mesh per distinct shown ground program', () => {
  const geometry = new BoxGeometry();
  const tile = (mode, defines) => {
    const material = new MeshBasicMaterial();
    material.defines = defines;
    return { mode, material, far: new Mesh(geometry, material) };
  };
  const tiles = [tile('far', { TILED: 1 }), tile('chunks', { TILED: 1 }), tile('far', { TILED: 1, POOL: 1 }), tile('hidden', { GOLF: 1 })];
  const batch = groundProgramBatch(tiles);
  assert.deepEqual(batch.children.map(m => m.material), [tiles[0].material, tiles[2].material]);
  assert.ok(batch.children.every(m => m.geometry === geometry));
});
