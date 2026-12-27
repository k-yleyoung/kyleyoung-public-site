import assert from 'node:assert/strict';
import * as THREE from 'three';
import test from 'node:test';
import './three-register.mjs';
import { MAT_CLOCK, MAT_PBR_GLSL, matDefines, matEnvironmentGLSL } from '../../public/golf/js/mat-pbr.js';
import { MAT_WET_GLSL, matWetUniforms } from '../../public/golf/js/mat-wet.js';
import { MAT_ROAD_GLSL } from '../../public/golf/js/mat-road.js';
import { MAT_FACADE_GLSL, matFacadeUniforms } from '../../public/golf/js/mat-facade.js';
import { MAT_GROUND_GLSL } from '../../public/golf/js/mat-ground.js';
import { PUDDLE_BLOCK, streetReflections } from '../../public/golf/js/street-reflections.js';
import { buildRoads } from '../../public/golf/js/roads.js';
import { buildingMaterial } from '../../public/golf/js/houses.js';
import { groundMaterial, groundSamplers } from '../../public/golf/js/terrain.js';
import { MAT_LIGHTS_GLSL } from '../../public/golf/js/mat-lights.js';
import { MAT_CONDITION_GLSL } from '../../public/golf/js/mat-condition.js';

const CHUNKS = { MAT_PBR_GLSL, MAT_WET_GLSL, MAT_ROAD_GLSL, MAT_FACADE_GLSL, MAT_GROUND_GLSL, MAT_LIGHTS_GLSL, MAT_CONDITION_GLSL, ENV: matEnvironmentGLSL() };
// GLSL ES 3.00 reserves these; a shader that uses one as a name fails to compile.
const RESERVED = ['cast', 'input', 'output', 'filter', 'sample', 'active', 'common', 'partition', 'half', 'fixed',
  'long', 'short', 'superp', 'namespace', 'using', 'template', 'class', 'union', 'enum', 'typedef', 'goto',
  'inline', 'noinline', 'volatile', 'public', 'static', 'extern', 'external', 'interface', 'sizeof', 'unsigned', 'asm'];

test('material chunks name every function and global with their own prefix and avoid reserved words', () => {
  for (const [name, glsl] of Object.entries(CHUNKS)) {
    const code = glsl.replace(/\/\/.*$/gm, '');
    for (const [, fn] of code.matchAll(/^(?:vec[234]|float|bool|void|int)\s+(\w+)\s*\(/gm)) {
      assert.match(fn, /^(mat|mf|mt|puddle)/, `${name}: ${fn}`);
    }
    for (const word of RESERVED) assert.doesNotMatch(code, new RegExp(`\\b${word}\\b`), `${name} uses reserved word ${word}`);
    assert.equal((code.match(/\{/g) ?? []).length, (code.match(/\}/g) ?? []).length, `${name} braces`);
    assert.equal((code.match(/\(/g) ?? []).length, (code.match(/\)/g) ?? []).length, `${name} parentheses`);
  }
});

test('road material keeps geometry and wires rain, ripples and the shared clock', () => {
  const world = {
    heightAt: (x, z) => 10 + x * 0.01,
    course: {
      bounds: { minX: -256, maxX: 256, minZ: -256, maxZ: 256 },
      junctions: [],
      roads: [{ kind: 'residential', width: 7, surface: 'asphalt', pts: [[-200, 0], [200, 0]], a: -1, b: -1 }],
    },
  };
  const weather = { uWetness: { value: 0.8 }, uRain: { value: 0.6 } };
  const { group, material, dispose } = buildRoads(world, { weatherUniforms: weather });
  try {
    assert.equal(material.uniforms.uRain, weather.uRain);
    assert.equal(material.uniforms.uWetness, weather.uWetness);
    assert.equal(material.uniforms.uMatClock, MAT_CLOCK);
    assert.equal(material.uniforms.tPuddleBlock, PUDDLE_BLOCK.tPuddleBlock);
    for (const call of ['matRoadSurface(', 'matWetness(', 'matPaintWear(', 'matBump(', 'matReflect(', 'matLampStreaks(']) {
      assert.ok(material.fragmentShader.includes(call), call);
    }
    assert.deepEqual(Object.keys(group.children[0].geometry.attributes).sort(), ['aJoinSurface', 'aRoad', 'aStyle', 'position']);
    MAT_CLOCK.value = 0;
    // As three calls it: with the camera, whose distance picks the near or the far triangles.
    const [road] = group.children, camera = new THREE.PerspectiveCamera(), { near } = road.geometry.userData;
    const seenFrom = (y) => { camera.position.set(0, y, 0); camera.updateMatrixWorld(); road.onBeforeRender(null, new THREE.Scene(), camera); return { ...road.geometry.drawRange }; };
    assert.deepEqual(seenFrom(12), { start: 0, count: near });
    assert.ok(MAT_CLOCK.value > 0);
    assert.deepEqual(seenFrom(2000), { start: near, count: road.geometry.index.count - near });
    assert.ok(road.geometry.index.count - near < near / 2, 'far away it takes fewer triangles');
  } finally {
    dispose();
  }
  // Without weather the road still builds with dry defaults.
  const dry = buildRoads(world, {});
  assert.equal(dry.material.uniforms.uRain.value, 0);
  dry.dispose();
});

test('building material shares the weather wetness and hooks the facade finishes', () => {
  const weather = { uWetness: { value: 0.4 }, uRain: { value: 0.2 }, uCloud: { value: 0.5 } };
  const material = buildingMaterial(null, null, weather);
  assert.equal(material.uniforms.uWetness, weather.uWetness);
  assert.equal(material.uniforms.uRain, weather.uRain);
  const fs = material.fragmentShader;
  assert.ok(fs.indexOf('bool matFacade(') < fs.indexOf('void main()'));
  assert.match(fs, /if \(matFacade\(m, col, base, uv, N, dist, wallSun\)\) \{\s*\} else if \(m == 1 \|\| m == 20\)/);
  // (The daylight helpers before main() have a parameter of the same name.)
  assert.ok(fs.indexOf('N = matFacadeSurface(') > fs.indexOf('void main()'));
  assert.ok(fs.indexOf('N = matFacadeSurface(') < fs.indexOf('float ndl = '));
  assert.ok(fs.indexOf('col = matFacadeSheen(') > fs.indexOf('if (lit) col *= light + lamps;'));
  assert.equal(buildingMaterial().uniforms.uWetness.value, 0);
  assert.deepEqual(Object.keys(matFacadeUniforms()).sort(), ['tMatCondition', 'tPuddleBlock', 'uMatClock', 'uMatCondition',
    'uMatLamp', 'uMatLampColour', 'uMatLampCount', 'uPuddleBlock', 'uRain', 'uWetness']);
});

test('ground material soaks hard ground and mirrors the block only where a texture unit is free', () => {
  const none = { value: null };
  const uniforms = { tCover: none, tLawn: none, tFinish: none, tGrain: none, tGolfMaterials: none, tScenic: none, ...matWetUniforms({}) };
  const material = groundMaterial(uniforms);
  const fs = material.fragmentShader;
  const guard = fs.indexOf('#define MAT_NO_PUDDLE_BLOCK');
  assert.ok(guard > 0 && guard < fs.indexOf('uniform float uRain, uMatClock;'));
  for (const call of ['matGroundLot(', 'matGroundLawn(', 'matGroundWet(', 'matGroundSheen(', 'matLampStreaks(']) assert.ok(fs.includes(call), call);
  // Without the block the shader stays within WebGL 2's 16 units; with it, one more.
  const used = groundSamplers(material.defines);
  assert.ok(used <= 16);
  assert.equal(Boolean(material.defines.MAT_GROUND_PUDDLE_BLOCK), used < 16);
  assert.equal(groundSamplers({}), 9);
  assert.equal(groundSamplers({ OUTER: 1, CANOPY_SHADOWS: 1, GROUND_MATERIALS: 1 }), 9);
  assert.equal(groundSamplers({ GROUND_COVER: 1, GROUND_MATERIALS: 1, PARKING_EDGES: 1, GOLF_MATERIALS: 1, SCENIC_PHOTO: 1, BASIN_CUTOUT: 1 }), 17);
});

test('the newest reflection grid feeds the puddle reflections of materials built earlier', (t) => {
  const world = {
    heightAt: () => 232,
    trees: new Float32Array(0),
    course: { buildings: [{ height: 6, poly: [[0, 0], [10, 0], [10, 10], [0, 10]] }] },
  };
  const before = matWetUniforms({});
  const grid = streetReflections(world, () => ({ wallColour: '#a95c3a' }));
  t.after(() => grid.texture.dispose());
  assert.equal(before.tPuddleBlock.value, grid.texture);
  assert.equal(before.uPuddleBlock.value, grid.uniforms.uBlock.value);
});

test('graphics presets: low compiles the materials pass out, medium drops the finest detail', () => {
  assert.deepEqual(matDefines('low'), { MAT_OFF: 1 });
  assert.deepEqual(matDefines('medium'), { MAT_LITE: 1, MAT_NO_PUDDLE_BLOCK: 1, MAT_LAMPS: 8 });
  assert.deepEqual(matDefines('high'), {});
  // Every entry point keeps a compiled-out path so the low preset costs nothing.
  for (const fn of ['matRoadSurface', 'matPaintWear', 'matWetness', 'matReflect', 'matBump', 'matFacade', 'matFacadeSheen', 'matGroundLot', 'matGroundSheen', 'matLampStreaks']) {
    const glsl = Object.values(CHUNKS).find(c => new RegExp(`\\b${fn}\\(`).test(c) && c.includes(` ${fn}(`));
    const body = glsl.slice(glsl.indexOf(` ${fn}(`));
    assert.ok(body.slice(0, body.indexOf('}')).includes('#ifdef MAT_OFF') || body.slice(0, 600).includes('#ifdef MAT_OFF'), fn);
  }
});

// The two functions as the graphics card runs them, on one pixel with a grey colour.
function wetGround({ hard, bare, pool, rough }) {
  const body = (glsl, name) => {
    const from = glsl.indexOf('{', glsl.indexOf(` ${name}(`));
    let depth = 0, to = from;
    do { depth += glsl[to] === '{' ? 1 : glsl[to] === '}' ? -1 : 0; to++; } while (depth);
    return glsl.slice(from + 1, to - 1).replace(/#ifdef MAT_OFF[^#]*#endif/g, '').replace(/\/\/.*$/gm, '').replace(/\bfloat /g, 'let ');
  };
  const wetness = body(MAT_WET_GLSL, 'matWetness').replace(/return ([^;]+);/g, 'return [$1, rough];');
  const ground = body(MAT_GROUND_GLSL, 'matGroundWet').replace(/mtPuddle = matWetness\(/, '[mtPuddle, mtRough] = matWetness(').replace(/return;/g, '{}');
  return new Function('hard', 'mtBare', 'mtPool', 'mtRough', `
    const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, max = Math.max, min = Math.min;
    const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const uWetness = 1, uRain = 1, dist = 12, mtF0 = 0.02, matGroundTurf = () => {};
    const matWetness = (albedo, rough, f0, porosity, pool, dist) => { ${wetness} };
    let col = 0.2, mtPuddle = 0;
    ${ground}
    return { puddle: mtPuddle, mirror: (1 - mtRough) ** 3 };`)(hard, bare, pool, rough);
}

test('in the rain paving shines and floods, and a lawn stays grass', () => {
  assert.ok(wetGround({ hard: 1, bare: 0, pool: 0.3, rough: 0.86 }).mirror > 0.25, 'a wet lot shines');
  assert.ok(wetGround({ hard: 1, bare: 0, pool: 0.9, rough: 0.86 }).puddle > 0.9, 'and holds puddles');
  assert.ok(wetGround({ hard: 0, bare: 1, pool: 0.9, rough: 0.97 }).puddle > 0.9, 'so does bare soil');
  for (const pool of [0, 0.12, 0.24, 0.5]) {
    const lawn = wetGround({ hard: 0, bare: 0, pool, rough: 0.92 });
    assert.ok(lawn.puddle === 0 && lawn.mirror < 0.06, `grass mirrors ${lawn.mirror.toFixed(3)} at pool ${pool}`);
  }
});
