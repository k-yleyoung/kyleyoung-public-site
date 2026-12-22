import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import * as THREE from 'three';
import { CONDITION_WORDS, MAT_CONDITION, buildingWear, fittedCondition, matConditionMap } from '../../public/golf/js/mat-condition.js';
import { MAT_LIGHTS, MAT_MAX_LAMPS, matCollectLights, matLightSources } from '../../public/golf/js/mat-lights.js';
import { MAT_FACADE_GLSL } from '../../public/golf/js/mat-facade.js';
import { MAT_ROAD_GLSL } from '../../public/golf/js/mat-road.js';
import { PUDDLE_REFLECTION_GLSL } from '../../public/golf/js/street-reflections.js';

const square = (x, z, s = 10, extra = {}) => ({ poly: [[x, z], [x + s, z], [x + s, z + s], [x, z + s]], ...extra });

test('building wear follows a fitted condition, else a stable per-building value', () => {
  assert.equal(fittedCondition({ style: { condition: 'worn' } }), CONDITION_WORDS.worn);
  assert.equal(fittedCondition({ condition: 1.4 }), 1);
  assert.equal(fittedCondition({ style: { condition: 'sparkly' } }), null);
  assert.equal(buildingWear({ style: { condition: 'new' } }), 0);
  assert.ok(Math.abs(buildingWear({ style: { condition: 0.25 } }) - 0.75) < 1e-9);
  const values = [];
  for (let id = 0; id < 400; id++) {
    const w = buildingWear({ id, poly: [] });
    assert.equal(w, buildingWear({ id, poly: [] }), 'stable');
    assert.ok(w >= 0.12 && w <= 0.88, `range ${w}`);
    values.push(w);
  }
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  assert.ok(Math.abs(mean - 0.5) < 0.06, `mean ${mean}`);
  assert.ok(Math.max(...values) - Math.min(...values) > 0.6, 'spread');
  // Without an id the footprint centre keys the value.
  assert.equal(buildingWear(square(5, 5)), buildingWear(square(5, 5)));
});

test('the condition map holds each footprint (dilated past the eaves) and nothing between', (t) => {
  const old = square(0, 0, 10, { style: { condition: 'derelict' } });
  const fresh = square(40, 0, 10, { style: { condition: 'new' } });
  const texture = matConditionMap([old, fresh, { poly: [[1, 1]] }]);
  t.after(() => texture.dispose());
  assert.equal(MAT_CONDITION.tMatCondition.value, texture);
  const [x0, z0, iw, id] = MAT_CONDITION.uMatCondition.value.toArray();
  const { width, height, data } = texture.image;
  const at = (x, z) => data[Math.floor((z - z0) * id * height) * width + Math.floor((x - x0) * iw * width)];
  assert.equal(at(5, 5), 1 + Math.round(254 * 0.95));
  assert.equal(at(45, 5), 1);
  assert.equal(at(-1, 5), at(5, 5), 'eave overhang');
  assert.equal(at(25, 5), 0, 'open ground');
  assert.equal(texture.magFilter, THREE.NearestFilter);
  assert.equal(matConditionMap([]), null);
});

test('night reflections collect the nearest lamps and lit lenses once per frame', () => {
  const scene = new THREE.Scene();
  const geometry = new THREE.InstancedBufferGeometry();
  const lamps = [];
  for (let i = 0; i < 30; i++) lamps.push(i * 10, 8, 0, i % 2);
  geometry.setAttribute('aLamp', new THREE.InstancedBufferAttribute(new Float32Array(lamps), 4));
  geometry.instanceCount = 30;
  const glow = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  scene.add(glow);
  const lenses = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2);
  lenses.name = 'active signal lenses';
  lenses.setMatrixAt(0, new THREE.Matrix4().makeTranslation(3, 5, 1));
  lenses.setColorAt(0, new THREE.Color(0.8, 0.1, 0.05));
  lenses.setMatrixAt(1, new THREE.Matrix4().makeTranslation(4, 5, 1));
  lenses.setColorAt(1, new THREE.Color(0, 0, 0));
  scene.add(lenses);
  const extra = (out) => { out.set([1000, 5, 0, 0, 1, 0, 2]); return 1; };
  matLightSources.push(extra);
  try {
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 6, 0);
    const renderer = { info: { render: { frame: 1 } } };
    matCollectLights(renderer, scene, camera);
    assert.equal(MAT_LIGHTS.uMatLampCount.value, MAT_MAX_LAMPS);
    const got = MAT_LIGHTS.uMatLamp.value.slice(0, MAT_MAX_LAMPS);
    // Nearest first: lamp at x=0, the red lens at x=3, then lamps at 10, 20 ...
    assert.deepEqual(got[0].toArray(), [0, 8, 0, 1]);
    assert.deepEqual(got[1].toArray().slice(0, 3), [3, 5, 1]);
    const red = MAT_LIGHTS.uMatLampColour.value[1];
    assert.equal(red.x, 1);
    assert.ok(red.y < 0.2 && red.z < 0.1);
    assert.ok(got.every(v => v.x !== 4), 'dark lens skipped');
    assert.ok(got.every(v => v.x !== 1000), 'far registered source cut by the nearest-16 selection');
    const d = v => Math.hypot(v.x, v.y - 6, v.z);
    for (let i = 1; i < MAT_MAX_LAMPS; i++) assert.ok(d(got[i]) >= d(got[i - 1]));
    // Globe lamps (odd) are warm and a little dimmer than LED heads.
    assert.ok(Math.abs(got[2].w - 0.8) < 1e-6 && got[2].x === 10);
    // The same frame is not collected twice; a removed glow is dropped.
    camera.position.set(290, 2, 0);
    matCollectLights(renderer, scene, camera);
    assert.deepEqual(MAT_LIGHTS.uMatLamp.value[0].toArray(), [0, 8, 0, 1]);
    scene.remove(glow);
    renderer.info.render.frame = 2;
    matCollectLights(renderer, scene, camera);
    assert.ok(MAT_LIGHTS.uMatLamp.value.slice(0, MAT_LIGHTS.uMatLampCount.value).every(v => v.y !== 8));
    // Hosts that render without a renderer (tests, offscreen) are ignored.
    matCollectLights(undefined, scene, camera);
  } finally {
    matLightSources.splice(matLightSources.indexOf(extra), 1);
    geometry.dispose();
  }
});

test('weathering, snow and night glow live in the material chunks, not the geometry', () => {
  // Per-building wear drives the facade and roof weathering.
  assert.match(MAT_FACADE_GLSL, /mfWear = matWearAt\(vWorld, N\);/);
  for (const piece of ['void mfWallWeather(', 'mildew', 'moss', 'uSnow']) assert.ok(MAT_FACADE_GLSL.includes(piece), piece);
  // Brick keeps the fitted colour: mortar is added on top, never subtracted from the brick.
  const brick = MAT_FACADE_GLSL.slice(MAT_FACADE_GLSL.indexOf('void mfBrick('), MAT_FACADE_GLSL.indexOf('void mfStone('));
  assert.match(brick, /vec3 body = base;/);
  assert.doesNotMatch(brick, /\/ \(0\.81 \* lb\)/);
  // Every street has crack sealant bands by its age and, without a kerb, a ravelled edge.
  assert.match(MAT_ROAD_GLSL, /seal = max\(seal, matSeal\(/);
  assert.match(MAT_ROAD_GLSL, /matLaneCracks\([^;]*age \* \(1\.0 - 0\.6 \* sound\)/);
  assert.match(MAT_ROAD_GLSL, /float ravel = [^;]*fray/);
  // Reflected facades are lit by the current sky, so dusk puddles are never daylight orange.
  assert.match(PUDDLE_REFLECTION_GLSL, /uHorizon \/ \.76/);
  assert.match(PUDDLE_REFLECTION_GLSL, /smoothstep\(\.55, \.9, uNight\)/);
});
