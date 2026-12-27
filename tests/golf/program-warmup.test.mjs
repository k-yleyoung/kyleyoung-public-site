import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { Group, InstancedMesh, Mesh, MeshBasicMaterial, BoxGeometry, PerspectiveCamera, Scene } from 'three';
import { nearby, warmPrograms, warmRest, withoutLogs, within } from '../../public/golf/js/program-warmup.js';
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

test('a slow driver or a failing compile never holds the loading screen or stops the game', () => {
  const slow = fakeRenderer({ linkAfter: Infinity }), scene = new Scene();
  scene.add(mesh('a'));
  assert.equal(warmPrograms(slow, scene, new PerspectiveCamera()).done, true); // handed over; nobody waits, or even asks
  assert.equal(slow.asks.ready, 0);
  assert.ok([...slow.programs.values()].every(p => p.uses.length === 0));
  const broken = fakeRenderer({ fail: true });
  const warn = console.warn;
  let warned = 0;
  console.warn = () => { warned++; };
  try {
    assert.equal(warmPrograms(broken, new Scene(), new PerspectiveCamera(), { offscreen: true }).done, false);
  } finally {
    console.warn = warn;
  }
  assert.equal(warned, 1);
  assert.equal(broken.getRenderTarget(), null);
});

test('only what the first view may draw is handed over before the city shows', () => {
  const scene = new Scene(), at = (name, x, z) => { const m = mesh(name); m.position.set(x, 0, z); m.geometry.computeBoundingSphere(); scene.add(m); return m; };
  at('door', 5, 5); at('ahead', 0, -900); at('behind', 0, 900); at('hidden', 1, 1).visible = false; at('sky', 0, 4000).frustumCulled = false;
  const people = new Group(), nobody = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial({ name: 'person' }), 4), sparks = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial({ name: 'sparks' }), 4);
  nobody.count = sparks.count = 0;
  people.add(nobody); scene.add(people, sparks);
  scene.updateMatrixWorld();
  const names = (place, soon) => nearby(scene, place, soon).map(o => o.material.name);
  assert.deepEqual(names({ x: 0, z: 0, radius: 100 }), ['door', 'sky']);
  assert.deepEqual(names({ x: 0, z: 0, radius: 100, yaw: 0 }, [people]), ['door', 'ahead', 'sky', 'person']);
  assert.deepEqual(names({ x: 0, z: 0, radius: 100, yaw: Math.PI }), ['door', 'behind', 'sky']);
  const renderer = fakeRenderer();
  warmPrograms(renderer, scene, new PerspectiveCamera(), { objects: nearby(scene, { x: 0, z: 0, radius: 100 }) });
  assert.deepEqual([...renderer.programs.keys()], ['door', 'sky']);
  assert.equal(renderer.calls[0].scene, scene, 'with the scene\'s own lights and fog');
});

test('the rest follows during play, two programs at a time, each used once outside a frame', async () => {
  const renderer = fakeRenderer({ linkAfter: 1 }), scene = new Scene(), extra = new Group();
  for (const name of ['a', 'b', 'c', 'd', 'a']) scene.add(mesh(name));
  extra.add(mesh('rain'));
  const list = [], push = renderer.compile;
  let most = 0;
  renderer.info = { programs: list };
  renderer.compile = function (...args) {
    const had = renderer.programs.size, set = push.apply(this, args);
    for (const program of [...renderer.programs.values()].slice(had)) list.push(program);
    most = Math.max(most, list.filter(p => !p.uses.length).length);
    return set;
  };
  warmPrograms(renderer, scene, new PerspectiveCamera(), { objects: [scene.children[0]] });
  list[0].uses.push('drawn');
  await warmRest(renderer, scene, new PerspectiveCamera(), { extra: [extra, null] });
  assert.deepEqual([...renderer.programs.keys()].sort(), ['a', 'b', 'c', 'd', 'rain']);
  assert.ok(most <= 2, `${most} at once`);
  assert.ok(list.slice(1).every(p => p.uses.length === 1));
});

test('a first use reads no logs, unless the link failed', () => {
  const renderer = fakeRenderer({ failedLink: 'bad' }), scene = new Scene();
  for (const name of ['a', 'bad']) scene.add(mesh(name));
  warmPrograms(renderer, scene, new PerspectiveCamera());
  for (const program of renderer.programs.values()) withoutLogs(renderer, program, () => program.getUniforms());
  assert.deepEqual(renderer.programs.get('a').uses, [['uniforms', false]]);
  assert.deepEqual(renderer.programs.get('bad').uses, [['uniforms', true]], 'three reports it');
  assert.equal(renderer.debug.checkShaderErrors, true);
  assert.equal(renderer.asks.link, 2);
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
