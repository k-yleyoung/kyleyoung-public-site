// The stand-ins of late-programs.js have to be the same kinds of material as the real things they stand in for:
// otherwise the frame that first shows one of those waits for its shader program.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const ramp = () => ({ addColorStop() {} }), image = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
const pen = new Proxy({ measureText: () => ({ width: 9 }), createRadialGradient: ramp, createLinearGradient: ramp, createImageData: image, getImageData: (x, y, w, h) => image(w, h) }, { get: (t, k) => t[k] ?? (() => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
const THREE = await import('three');
const { latePrograms } = await import('../../public/golf/js/late-programs.js');
const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { Tower } = await import('../../public/golf/js/local-tower.js');
const { WorldTradeCenter } = await import('../../public/golf/js/local-wtc.js');
const { StreetWeatherEffects } = await import('../../public/golf/js/street-weather-effects.js');
const { weatherParticles } = await import('../../public/golf/js/seasonal-weather.js');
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
  const lighting = { uStreetNight: { value: 0 }, uNight: { value: 0 } }, late = latePrograms(world, 'low', lighting);
  assert.equal(latePrograms(world, 'low', lighting), late, 'made once, and kept');
  const rain = []; // as roam.js makes them when it first rains
  new StreetWeatherEffects({ add: (...list) => rain.push(...list) }, 'low', world, lighting);
  const source = root => { const list = []; root.traverse(o => { if (o.material?.isShaderMaterial) list.push([o.name, o.material.defines, o.material.vertexShader, o.material.fragmentShader]); }); return list; };
  assert.equal(rain.flatMap(source).length, 2);
  for (const funnel of [false, true]) weatherParticles({ tier: 'low', scene: { add: mesh => rain.push(mesh) }, view: { textures: { weatherUniforms: lighting } }, world, cam: { yaw: 2 }, focusXZ: () => [9, 9] }, funnel);
  assert.deepEqual(source(late), rain.flatMap(source));
  assert.ok(kinds(late.getObjectByName('police-chase')).size > 5);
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
  assert.match(only('downed wires'), /^MeshBasicMaterial,0,false,false,false,false,false,false,false/); // destruct-fixtures.js wireMesh: corners only
  // Vertex colours with alpha, no normals, both sides: airport-air-view.js Trail itself.
  assert.match(only('contrail'), /^MeshBasicMaterial,4,false/);
});
