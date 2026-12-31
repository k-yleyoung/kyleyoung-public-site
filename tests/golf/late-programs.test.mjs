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
const { Trail } = await import('../../public/golf/js/airport-air-view.js');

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
  const source = root => {
    const list = [];
    root.traverse(o => {
      for (const m of [].concat(o.material ?? [])) if (m.isShaderMaterial) list.push([o.name, m.defines, m.vertexShader, m.fragmentShader]);
    });
    return list;
  };
  assert.equal(rain.flatMap(source).length, 2);
  for (const funnel of [false, true]) weatherParticles({ tier: 'low', scene: { add: mesh => rain.push(mesh) }, view: { textures: { weatherUniforms: lighting } }, world, cam: { yaw: 2 }, focusXZ: () => [9, 9] }, funnel);
  const trail = new Trail().mesh, inventory = source(late);
  assert.deepEqual(inventory.map(([name]) => name), ['contrail', 'Street rain', 'Pavement rain impacts', 'Snowfall', 'Storm funnel']);
  assert.deepEqual(inventory, [...source(trail), ...rain.flatMap(source)]);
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
  assert.match(only('downed wires'), /^MeshBasicMaterial,0,false,false,false,false,false,true,false/); // destruct-fixtures.js wireMesh: corners only, both sides
  const warm = late.getObjectByName('contrail');
  assert.match(only('contrail'), /^ShaderMaterial,0,false,false,false,false,false,true,true,false,true,false,/);
  assert.equal(only('contrail'), kindOf(trail, trail.material));
  assert.equal(warm.material, trail.material);
  assert.equal(warm.geometry.attributes.aLook.itemSize, 4);
  assert.equal(warm.visible && warm.material.visible, true);
  // A zero-count draw cannot exercise a pipeline. The stand-in has a transparent,
  // non-degenerate quad even before the first flight sample.
  const { index, drawRange, attributes: { position, aLook } } = warm.geometry;
  assert.deepEqual(drawRange, { start: 0, count: 6 });
  const corner = i => new THREE.Vector3().fromBufferAttribute(position, index.getX(i));
  for (const i of [0, 3]) assert.ok(new THREE.Triangle(corner(i), corner(i + 1), corner(i + 2)).getArea() > 0);
  for (let i = 0; i < drawRange.count; i++) {
    const j = index.getX(i);
    assert.equal(aLook.getY(j), 14);
    assert.equal(aLook.getZ(j), 0);
    assert.equal(aLook.getW(j), 0);
  }
});

test('what fights, crashes, fires and emergencies bring is compiled with the city', async () => {
  const from = name => import(`../../public/golf/js/${name}.js`);
  const world = await loadCityWorld(new URL('../../public/golf/data2/', import.meta.url).href, null, async p => new Response(await readFile(new URL(p))));
  const { CombatFx } = await from('combat-fx'), { CrashEffects } = await from('crash-effects'), { EmsView } = await from('ems-view');
  const { FireRuins } = await from('fire-ruins'), { FireBrigade } = await from('fire-response'), { FireKit } = await from('fire-items');
  const { Fires } = await from('local-fire'), { TheftView } = await from('car-theft-view'), { RoadsideView } = await from('roadside-assist-view');
  // Every object of a scene, as what three.js makes a program from.
  const all = root => { const list = new Map(); root.traverse(o => { if (o.material) for (const m of [o.material].flat()) list.set(o.isSprite || o.isLine ? `${m.type},${o.type},${m.transparent},${!!m.map},${m.toneMapped},${m.fog}` : kindOf(o, m), o.name || o.type); }); return list; };
  const early = new THREE.Scene(), scene = new THREE.Scene();
  // Made with the player (roam.js): no other kind may come from them once something happens.
  const fx = new CombatFx(early, { floorAt: () => 0 }), crash = new CrashEffects(() => fx.outdoors, () => 0);
  const ready = new Map([...all(early), ...all(latePrograms(world, 'low', { uStreetNight: { value: 0 } }))]);
  crash.hit({ y: 0, speed: 20, heading: 0, lat: 0 }, { x: 0, z: 0, nx: 1, nz: 0, material: 'metal', absorbed: 12, scrape: 12 }, 0, 0);
  fx.outdoors.update(.05); // what flies off is in the shared particles
  fx.explosion([0, 1, 0], 0);
  fx.grenades([{ kind: 'frag', x: 0, y: 1, z: 0 }]);
  fx.buildRig();
  const ems = new EmsView(scene);
  ems._unit(1);
  scene.add(new THREE.Mesh(ems.sheetGeos.none, ems.sheetMat));
  const poly = [[0, 0], [10, 0], [10, 8], [0, 8]];
  new FireRuins(scene).add({ id: 1, poly, floor: 0, eave: 5 }, 'rubble');
  const brigade = new FireBrigade({ roam: { scene } });
  scene.add(new THREE.Mesh(brigade.lightGeo, brigade.lightMats[0]), new THREE.Mesh(brigade.lightGeo, brigade.hoseMat));
  FireKit.prototype.buildMeshes.call({ roam: { scene } });
  new RoadsideView(scene);
  const theft = new TheftView({ scene });
  theft.glass([0, 1, 0], [1, 0], [0, 1], 0);
  new Fires({ scene, course: { buildings: [{ poly }] }, world: { heightAt: () => 0 }, player: { x: -1, z: 4 }, reportHeat() {}, hud: { toast() {} } }).light();
  const missing = [...all(early), ...all(scene)].filter(([kind]) => !ready.has(kind)).map(([kind, name]) => `${name}: ${kind}`);
  assert.ok(all(scene).size > 12, `${all(scene).size} kinds`);
  assert.deepEqual(missing, []);
});
