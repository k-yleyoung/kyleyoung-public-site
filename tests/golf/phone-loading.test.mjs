import test from 'node:test';
import assert from 'node:assert/strict';
import './three-register.mjs';
import { readFileSync } from 'node:fs';
import { pictureFiles } from '../../public/golf/js/map-files.js';
import { packedPhoto, redTexture, unpackPhoto } from '../../public/golf/js/atlas-memory.js';
import * as THREE from 'three';
import { makeCourse } from './helpers.mjs';
import { World } from '../../public/golf/js/world.js';
const { normalTexture } = await import('../../public/golf/js/terrain.js');

const data = file => JSON.parse(readFileSync(new URL('../../public/golf/data2/' + file, import.meta.url)));
const regions = { east: 'green-hills', south: 'downtown', west: 'west-chillicothe', north: 'north-chillicothe',
  outerSouth: 'outer-south', outerWest: 'outer-west', outerEast: 'outer-east', airport: 'airport' };

test('pictures start downloading early: each once, all on disk, none that the city fetches on approach', () => {
  const expansions = Object.entries(regions), areas = expansions.map(([, dir]) => [data(dir + '/area.json')]);
  const files = pictureFiles({ data: { course: data('course.json') }, expansions, areas });
  const names = files.map(([file]) => file);
  assert.equal(new Set(names).size, names.length);
  for (const [file, as] of files) {
    assert.ok(readFileSync(new URL('../../public/golf/data2/' + file, import.meta.url)).length, file);
    assert.equal(as, file.endsWith('.gz') ? 'fetch' : 'image');
  }
  for (const dir of Object.values(regions)) assert.ok(names.includes(dir + '/aerial.jpg'), dir);
  for (const dir of ['outer-west', 'outer-east', 'airport']) assert.ok(!names.includes(dir + '/ground-cover.webp'));
  assert.ok(names.includes('downtown/scenic-aerial.webp') && !names.includes('green-hills/scenic-aerial.webp'), 'only the hills that are drawn');
  // The airport is optional.
  const without = pictureFiles({ data: { course: data('course.json') }, expansions, areas: areas.map((a, i) => expansions[i][0] === 'airport' ? null : a) });
  assert.ok(without.length < files.length && !without.some(([file]) => file.startsWith('airport/')));
});

/** A canvas holding `rgba(i)` at pixel i. */
function picture(width, height, rgba) {
  const canvas = { width, height };
  canvas.getContext = () => ({ getImageData(x, y, w, h) {
    const out = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) out.set(rgba(y * width + i), 4 * i);
    return { data: out };
  } });
  return canvas;
}

test('the tree shade keeps its values and its sampling in one channel, and lets the canvas go', () => {
  const canvas = picture(6, 600, i => [i % 251, 9, 9, 255]); // more rows than one strip
  const from = new THREE.Texture(canvas);
  Object.assign(from, { flipY: false, colorSpace: THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const to = redTexture(from);
  assert.equal(to.format, THREE.RedFormat);
  assert.deepEqual([to.image.width, to.image.height, to.image.data.length], [6, 600, 3600]);
  assert.ok(to.image.data.every((v, i) => v === i % 251));
  for (const key of ['flipY', 'colorSpace', 'generateMipmaps', 'minFilter', 'magFilter', 'wrapS', 'wrapT']) assert.equal(to[key], from[key], key);
  assert.ok(to.version > 0, 'uploaded');
  assert.equal(canvas.width, 0);
  const plain = new THREE.Texture({ width: 4, height: 4 });
  assert.equal(redTexture(plain), plain);
});

test('packed photo colours stay within 7 of 255, and transparent stays outside', () => {
  const at = i => i === 5 ? [0, 0, 0, 0] : [i * 7 % 256, i * 13 % 256, i * 29 % 256, 255];
  const packed = packedPhoto(picture(32, 300, at).getContext('2d'), 32, 300), rgb = [0, 0, 0];
  assert.equal(unpackPhoto(packed[5], rgb), null);
  for (let i = 0; i < packed.length; i++) {
    if (i === 5) continue;
    assert.ok(unpackPhoto(packed[i], rgb), 'even black is inside the photo');
    const want = at(i);
    for (let c = 0; c < 3; c++) assert.ok(Math.abs(rgb[c] - want[c]) <= 7);
  }
});

test('on a touch device the city map fits the canvas of an older iPhone', async () => {
  globalThis.matchMedia = query => ({ matches: query === '(pointer: coarse)' });
  const { MAP_PX } = await import('../../public/golf/js/roam-map.js?touch');
  delete globalThis.matchMedia;
  const desktop = (await import('../../public/golf/js/roam-map.js')).MAP_PX;
  assert.equal(desktop, .60);
  // The whole city: 8,448 by 7,680 m (its ground pictures are 4,224 by 3,840 at 2 m).
  assert.ok(Math.ceil(8448 * MAP_PX) * Math.ceil(7680 * MAP_PX) <= 4096 * 4096);
});

test('the two-channel ground normals carry the same slopes, and the upward part can be worked out from them', () => {
  const { course, heights, surface } = makeCourse({ height: (x, z) => 225 + 9 * Math.sin(x / 7.1) + 6 * Math.cos(z / 13) });
  const world = new World(course, heights, surface, new Float32Array()), g = course.height.outer;
  const full = normalTexture(world, g.x0, g.z0, g.w, g.h, g.cell), compact = normalTexture(world, g.x0, g.z0, g.w, g.h, g.cell, true);
  assert.equal(compact.format, THREE.RGFormat);
  assert.equal(compact.image.data.length * 2, full.image.data.length);
  for (let i = 0; i < g.w * g.h; i++) {
    const [x, y, z] = full.image.data.subarray(4 * i, 4 * i + 3), [r, s] = compact.image.data.subarray(2 * i, 2 * i + 2);
    assert.deepEqual([r, s], [x, z]);
    const a = r / 255 * 2 - 1, b = s / 255 * 2 - 1; // the shader's own arithmetic (terrain.js nSide)
    assert.ok(Math.abs((.5 + .5 * Math.sqrt(Math.max(0, 1 - a * a - b * b))) * 255 - y) < 1.6);
  }
});
