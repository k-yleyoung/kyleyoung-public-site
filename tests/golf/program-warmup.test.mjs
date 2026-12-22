import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { Group, Mesh, MeshBasicMaterial, BoxGeometry, PerspectiveCamera, Scene } from 'three';
import { warmPrograms, within } from '../../public/golf/js/program-warmup.js';
import { groundProgramBatch } from '../../public/golf/js/tiles.js';

// A renderer double: compile records the render target and gives each material a program; programs link after
// `linkAfter` readiness asks (never with Infinity); GL asks and first uses are counted.
function fakeRenderer({ fail = false, linkAfter = 0, failedLink = null } = {}) {
  const calls = [], asks = { ready: 0, link: 0 };
  const props = new WeakMap(), programs = new Map();
  let target = null;
  const debug = { checkShaderErrors: true };
  const programFor = key => {
    if (!programs.has(key)) {
      let polls = 0;
      programs.set(key, {
        key, program: { key }, uses: [],
        isReady() { asks.ready++; return ++polls > linkAfter; },
        getUniforms() { this.uses.push(['uniforms', debug.checkShaderErrors]); return {}; },
        getAttributes() { this.uses.push(['attributes', debug.checkShaderErrors]); return {}; },
      });
    }
    return programs.get(key);
  };
  return {
    calls, asks, programs, debug,
    info: { get programs() { return [...programs.values()]; } },
    extensions: { get: name => (name === 'KHR_parallel_shader_compile' ? {} : null) },
    getContext: () => ({ LINK_STATUS: 0x8b82, getProgramParameter(p, what) { asks.link++; return p.key !== failedLink; } }),
    properties: { get: m => props.get(m) ?? props.set(m, {}).get(m) },
    getRenderTarget: () => target,
    setRenderTarget(t) { target = t; },
    compile(object, camera, scene = null) {
      if (fail) throw new Error('bad shader');
      calls.push({ object, camera, scene, target, offscreen: !!target?.isWebGLRenderTarget });
      const materials = new Set();
      object.traverse(o => { if (o.material) materials.add(o.material); });
      for (const m of materials) props.set(m, { currentProgram: programFor(m.name || m.type) });
      return materials;
    },
  };
}

const mesh = (name, extra = {}) => { const m = new MeshBasicMaterial(extra); m.name = name; return new Mesh(new BoxGeometry(), m); };

test('programs compile under the pipeline render target and the target is restored', async () => {
  const renderer = fakeRenderer();
  const scene = new Scene(), camera = new PerspectiveCamera(), extra = new Group();
  scene.add(mesh('a'));
  extra.add(mesh('b'));
  const result = await warmPrograms(renderer, scene, camera, { offscreen: true, extra: [extra, null] });
  assert.equal(result.done, true);
  assert.equal(result.programs, 2);
  assert.deepEqual(renderer.calls.map(c => [c.object, c.scene, c.offscreen]), [[scene, null, true], [extra, scene, true]]);
  assert.equal(renderer.getRenderTarget(), null);
  // Direct rendering compiles for the canvas.
  const direct = fakeRenderer();
  await warmPrograms(direct, scene, camera, { offscreen: false });
  assert.equal(direct.calls[0].target, null);
});

test('a slow driver or a failing compile never holds the loading screen or stops the game', async () => {
  const slow = fakeRenderer({ linkAfter: Infinity });
  const scene = new Scene();
  scene.add(mesh('a'));
  const t0 = Date.now();
  assert.equal((await warmPrograms(slow, scene, new PerspectiveCamera(), { timeoutMs: 30 })).done, false);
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
});

test('readiness is asked once per program per poll, not once per material', async () => {
  const renderer = fakeRenderer({ linkAfter: 3 });
  const scene = new Scene();
  // 40 meshes over 3 programs.
  for (let i = 0; i < 40; i++) scene.add(mesh(['a', 'b', 'c'][i % 3]));
  const result = await warmPrograms(renderer, scene, new PerspectiveCamera());
  assert.equal(result.done, true);
  assert.equal(renderer.asks.ready, 3 * 4); // three not-ready asks then a ready one, per program
  // Without useWhileWaiting nothing is put to use: the first frame does it, as before.
  assert.equal(result.used, 0);
  assert.ok([...renderer.programs.values()].every(p => p.uses.length === 0));
});

test('while some programs still link, linked ones are put to first use once; the rest are left to the first frame', async () => {
  // 'slow' links after 6 asks, the others after 1: they are put to use while 'slow' links, 'slow' itself is not.
  const renderer = fakeRenderer({ linkAfter: 1, failedLink: 'bad' });
  const programFor = renderer.programs;
  const scene = new Scene();
  for (const name of ['a', 'b', 'bad', 'slow', 'a']) scene.add(mesh(name));
  const compile = renderer.compile;
  renderer.compile = function (...args) {
    const set = compile.apply(this, args);
    const slow = programFor.get('slow');
    if (slow) { let n = 0; slow.isReady = () => { renderer.asks.ready++; return ++n > 6; }; }
    return set;
  };
  const result = await warmPrograms(renderer, scene, new PerspectiveCamera(), { useWhileWaiting: true });
  assert.equal(result.done, true);
  assert.equal(result.used, 3);
  const a = programFor.get('a'), bad = programFor.get('bad'), slow = programFor.get('slow');
  // Read without three's log checks (the link status was asked instead), and the setting is put back.
  assert.deepEqual(a.uses, [['uniforms', false], ['attributes', false]]);
  assert.equal(renderer.debug.checkShaderErrors, true);
  assert.equal(renderer.asks.link, 3);
  // A failed link goes to three's own checked first use, which reports it.
  assert.deepEqual(bad.uses, [['uniforms', true]]);
  assert.deepEqual(slow.uses, []);
  // A later pass leaves used programs alone.
  const again = await warmPrograms(renderer, scene, new PerspectiveCamera(), { useWhileWaiting: true });
  assert.equal(again.used, 0);
  assert.equal(renderer.asks.link, 3);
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
