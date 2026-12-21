// Per-frame scene walks replaced by caches (perf, round three): the shadow casters and the sky
// dome must still be exactly what a fresh walk or lookup would find.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { casterCache } from '../../public/golf/js/sunlight.js';
import { installSky, skyTemporal, skyUniforms } from '../../public/golf/js/gfx-sky.js';

const box = new THREE.BoxGeometry();
const caster = (name) => Object.assign(new THREE.Mesh(box), { name, castShadow: true });
const walk = (scene) => {
  const out = [];
  scene.traverseVisible(o => { if (o.isMesh && o.castShadow) out.push(o); });
  return out.map(o => o.name).sort();
};

test('cached shadow casters match a visible-only walk through streaming and visibility changes', () => {
  const scene = new THREE.Scene();
  const tile = new THREE.Group();
  tile.add(caster('house'), caster('tree'), Object.assign(new THREE.Mesh(box), { name: 'decal' }));
  scene.add(tile);
  const collect = casterCache();
  const check = (why) => assert.deepEqual(collect(scene, []).map(o => o.name).sort(), walk(scene), why);
  check('first frame');
  const later = new THREE.Group();
  later.add(caster('kit'));
  tile.add(later);
  check('a group streamed in deep in the tree');
  later.add(caster('bench'));
  check('an object added to the new group');
  tile.visible = false;
  check('a hidden tile');
  tile.visible = true;
  tile.children[0].castShadow = false;
  check('castShadow switched off');
  tile.children[0].castShadow = true;
  tile.remove(later);
  check('a group removed');
  const other = new THREE.Scene();
  other.add(caster('elsewhere'));
  assert.deepEqual(collect(other, []).map(o => o.name), ['elsewhere'], 'another scene');
  assert.deepEqual(collect(scene, []).map(o => o.name).sort(), walk(scene), 'back again');
});

test('the sky dome is looked up once per scene and found again when replaced', () => {
  const scene = new THREE.Scene();
  const dome = () => Object.assign(new THREE.Mesh(box, new THREE.ShaderMaterial({ uniforms: {} })), { name: 'daylight sky' });
  let lookups = 0;
  const byName = scene.getObjectByName.bind(scene);
  scene.getObjectByName = (name) => { lookups++; return byName(name); };
  assert.equal(skyTemporal(scene, true), false, 'no dome yet');
  const first = dome();
  scene.add(first);
  assert.equal(installSky(scene, skyUniforms(), 'low'), true);
  for (let i = 0; i < 5; i++) assert.equal(skyTemporal(scene, i % 2 === 0), true);
  assert.equal(lookups, 2, 'one lookup before the dome existed, one after');
  assert.equal(first.material.defines.GFX_TAA, 1);
  scene.remove(first);
  const second = dome();
  scene.add(second);
  assert.equal(installSky(scene, skyUniforms(), 'low'), true);
  assert.equal(second.material.userData.gfxSky, true, 'the replacement dome is the one installed');
  assert.equal(skyTemporal(scene, true), true);
  assert.equal(second.material.defines.GFX_TAA, 1);
});
