// The stand-ins of late-programs.js have to be the same kinds of material as the real things they stand in for:
// otherwise the frame that first shows one of those waits for its shader program.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const pen = new Proxy({ measureText: () => ({ width: 9 }) }, { get: (t, k) => t[k] ?? (() => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
const THREE = await import('three');
const { latePrograms } = await import('../../public/golf/js/late-programs.js');
const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { Tower } = await import('../../public/golf/js/local-tower.js');
const { WorldTradeCenter } = await import('../../public/golf/js/local-wtc.js');
const { buildSigns } = await import('../../public/golf/js/houses.js');

/** What tells programs apart here (three.js WebGLPrograms.getParameters). */
const kindOf = (o, m) => [m.type, m.vertexColors ? o.geometry.attributes.color.itemSize : 0, !!o.geometry.attributes.normal, !!o.isInstancedMesh, !!o.instanceColor,
  !!m.map, m.side === THREE.BackSide, m.side === THREE.DoubleSide, m.transparent, m.alphaTest > 0, m.toneMapped, m.fog, m.flatShading, m.customProgramCacheKey()].join();
const kinds = (root, name = '') => new Set((function* () {
  const list = [];
  root.traverse(o => { if (o.isMesh && o.name.startsWith(name)) for (const m of [].concat(o.material)) list.push(kindOf(o, m)); });
  yield* list;
})());

test('each stand-in is of the kind it stands in for', async () => {
  const url = new URL('../../public/golf/data2/', import.meta.url);
  const world = await loadCityWorld(url.href, null, async p => new Response(await readFile(new URL(p))));
  const late = latePrograms();
  assert.equal(latePrograms(), late, 'made once, and kept');
  const only = name => { const [kind, ...more] = kinds(late, name); assert.ok(kind && !more.length, name); return kind; };
  for (const [name, Real, pick] of [['lift shaft', Tower, kind => kind.includes('MeshLambertMaterial')], ['tower columns', WorldTradeCenter, kind => kind.includes('MeshPhongMaterial')]]) {
    const scene = new THREE.Scene(), group = new THREE.Group();
    scene.add(group);
    const real = { roam: { vviews: { group }, world, player: { mode: 'drive', x: 0, z: 0 } }, model: null };
    try { Real.prototype.tick.call(real); } catch (error) { if (!real.model) throw error; } // the prompts need a page
    assert.ok([...kinds(real.model)].filter(pick).includes(only(name)), `${name}: ${only(name)} is not among ${[...kinds(real.model)].join(' | ')}`);
  }
  const signs = buildSigns([{ kind: 'stop', text: 'STOP', corners: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]] }], (width, height) => ({ width, height, getContext: () => pen }));
  assert.equal(only('street signs'), [...kinds(signs)][0]);
  // Vertex colours with alpha, no normals, both sides: airport-air-view.js Trail itself.
  assert.match(only('contrail'), /^MeshBasicMaterial,4,false/);
});
