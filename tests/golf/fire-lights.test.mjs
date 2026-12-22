// The two firelights stay in the scene and visible, dark while nothing burns. three.js counts only visible lights and
// the count is part of every lit program's key, so hiding them recompiled every program in view at the first fire.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FireFx, makeFirelights } from '../../public/golf/js/fire-fx.js';

const visiblePointLights = scene => {
  let n = 0;
  scene.traverseVisible(o => { if (o.isPointLight) n++; });
  return n;
};

test('the firelights are always counted: dark with no fire, lit by the two strongest fires', () => {
  const scene = new THREE.Scene();
  const fx = new FireFx(scene, 'medium');
  assert.equal(fx.lights.length, 2);
  const states = [
    [],
    [{ x: 10, y: 2, z: -4, power: 0.1 }],
    [{ x: 10, y: 2, z: -4, power: 6 }],
    [{ x: 10, y: 2, z: -4, power: 6 }, { x: -30, y: 1, z: 8, power: 3, light: 0.5 }, { x: 0, y: 0, z: 0, power: 9 }],
    [],
  ];
  const lit = [];
  for (const [step, fires] of states.entries()) {
    fx.setFires(fires, step * 0.37);
    assert.equal(visiblePointLights(scene), 2, `step ${step}`);
    assert.ok(fx.lights.every(l => l.visible));
    lit.push(fx.lights.map(l => l.intensity > 0));
  }
  assert.deepEqual(lit, [[false, false], [false, false], [true, false], [true, true], [false, false]]);
  fx.setFires([{ x: 10, y: 2, z: -4, power: 6 }], 1);
  assert.deepEqual(fx.lights[0].position.toArray(), [10, 4.5, -4]);
});

test("city.js's dark pair for the early shader pass matches the firelights FireFx adds", () => {
  const fx = new FireFx(new THREE.Scene());
  const kind = l => [l.type, l.castShadow, l.intensity, l.visible];
  assert.deepEqual(makeFirelights().map(kind), fx.lights.map(kind));
  assert.deepEqual(makeFirelights().map(kind), [['PointLight', false, 0, true], ['PointLight', false, 0, true]]);
});
