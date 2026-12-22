import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { GeoBuffer, MAT, buildBuilding, buildingMaterial, resolveStyle } from '../../public/golf/js/houses.js';
import { BLENDED_BRICK_IDS } from '../../public/golf/js/brick-blends.js';
import { MAT_FACADE_GLSL } from '../../public/golf/js/mat-facade.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => world.heightAt(x, z), rows = new Map(world.course.buildings.map(b => [b.id, b]));
const mats = (b, lod) => { const buf = new GeoBuffer(); buildBuilding(buf, b, { ground, lod, yardWorld: world }); return new Set(buf.mat); };

test('every building listed as blended brick is on the map, in brick, and drawn so near and far', () => {
  assert.equal(BLENDED_BRICK_IDS.size, 52);
  for (const id of BLENDED_BRICK_IDS) {
    const b = rows.get(id);
    assert.ok(b, String(id));
    assert.equal(resolveStyle(b).wall, 'brick', String(id));
    for (const lod of ['near', 'far']) assert.ok(mats(b, lod).has(MAT.BLENDED_BRICK), `${id} ${lod}`);
  }
});

test('other brick keeps its even material', () => {
  const plain = world.course.buildings.filter(b => b.kind === 'house' && !b.industrialSite && !BLENDED_BRICK_IDS.has(b.id) && b.style?.wall === 'brick'
    && !JSON.stringify([b.style, b.fit]).includes('variegated-brick')).slice(0, 40); // a row may ask for a blended band of its own
  assert.equal(plain.length, 40);
  for (const b of plain) assert.ok(!mats(b, 'near').has(MAT.BLENDED_BRICK), String(b.id));
  // Downtown fronts ask for world-aligned courses by number: never the blend with the black bricks.
  assert.notEqual(MAT.VARIEGATED_BRICK, MAT.BLENDED_BRICK);
});

test('the brick shader knows the blend at every distance and does no more noise work than before', () => {
  const hook = MAT_FACADE_GLSL.slice(MAT_FACADE_GLSL.indexOf('bool matFacade('));
  const swap = hook.indexOf(`bool blend = m == ${MAT.BLENDED_BRICK};`);
  assert.ok(swap > 0 && swap < hook.indexOf('dist > 180.0'), 'before the far shortcut');
  // Phones run without this chunk: there the blend is the plain chain's flashed brick.
  assert.match(buildingMaterial().fragmentShader, new RegExp(`#ifdef MAT_OFF\\s+if \\(m == ${MAT.BLENDED_BRICK}\\) m = ${MAT.VARIEGATED_BRICK};`));
  const start = MAT_FACADE_GLSL.indexOf('void mfBrick('), body = MAT_FACADE_GLSL.slice(start, MAT_FACADE_GLSL.indexOf('\nvoid ', start + 5));
  const count = (word) => body.split(word).length - 1;
  assert.deepEqual([count('mfNoise('), count('matHash('), count('matHash2('), count('mfStreaks(')], [4, 2, 1, 1]);
  // The blend's bricks average the fitted colour, so a wall does not change brightness as single bricks fade out.
  const [, lo, hi] = body.match(/blend \? mix\(([\d.]+), ([\d.]+), rnd\.x\)/).map(Number);
  const [, dark, a, b] = body.match(/blend \? ([\d.]+) \* smoothstep\(([\d.]+), ([\d.]+), fired\)/).map(Number);
  const share = 1 - (a + b) / 2;
  assert.ok(share > .18 && share < .24, String(share));
  assert.ok(Math.abs((lo + hi) / 2 * (1 - share * dark) - 1) < .02);
});
