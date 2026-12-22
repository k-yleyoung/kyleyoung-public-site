// The phone copy of the map (data2/phone, phone-map.js): the same town, close enough, from far fewer bytes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { pictureFiles, readMapFiles } from '../../public/golf/js/map-files.js';
import { phonePicture, unpackHeights, unpackHills, unpackTrees } from '../../public/golf/js/phone-map.js';
const { coarseNormals, groundNormals } = await import('../../public/golf/js/terrain.js');

const root = new URL('../../public/golf/data2/', import.meta.url);
const disk = async url => new Response(await readFile(new URL(url)));
const buffer = file => { const b = gunzipSync(readFileSync(new URL(file, root))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const [full, phone] = await Promise.all([readMapFiles(root.href, null, disk), readMapFiles(root.href, null, disk, undefined, { phone: true })]);

test('no phone file is older than the map file it was made from', () => {
  const sources = JSON.parse(readFileSync(new URL('phone/sources.json', root)));
  const stale = Object.entries(sources).filter(([file, hash]) =>
    createHash('sha256').update(readFileSync(new URL(file, root))).digest('hex').slice(0, 16) !== hash).map(([file]) => file);
  assert.deepEqual(stale, [], 'run /usr/bin/python3 tools/golf/phone_map.py');
});

test('phone heights: the golf course is exact, the town is within 11 cm and mostly within 3', () => {
  const { inner, outer } = full.data.course.height;
  assert.deepEqual(phone.data.heights.subarray(0, inner.w * inner.h), full.data.heights.subarray(0, inner.w * inner.h));
  const grids = [[full.data.heights.subarray(outer.offset), phone.data.heights.subarray(outer.offset), full.data.course.height.scale],
    ...full.areas.map((area, i) => [area[1], phone.areas[i][1], area[0].elevation.scale])];
  for (const [a, b, scale] of grids) {
    assert.equal(a.length, b.length);
    let worst = 0, near = 0;
    for (let k = 0; k < a.length; k++) { const off = Math.abs(a[k] - b[k]) * scale; if (off > worst) worst = off; if (off <= 0.03) near++; }
    assert.ok(worst <= 0.11, `${worst} m`);
    assert.ok(near / a.length > 0.75, `${near / a.length}`);
  }
});

test('everything except the heights is the same data on a phone; trees stand where they stood, to the centimetre in size', () => {
  assert.deepEqual(phone.data.surface, full.data.surface);
  for (const [a, b] of [[full.data.trees, phone.data.trees], ...full.areas.map((area, i) => [area[3], phone.areas[i][3]])]) {
    assert.equal(a.length, b.length);
    let moved = 0, resized = 0;
    for (let k = 0; k < a.length; k++) if (k % 5 === 2 || k % 5 === 3) resized = Math.max(resized, Math.abs(a[k] - b[k])); else if (a[k] !== b[k]) moved++;
    assert.equal(moved, 0);
    assert.ok(resized < 0.0051, `${resized} m`);
  }
  assert.equal(phone.data.course.buildings.length, full.data.course.buildings.length);
  assert.equal(full.data.course.phone, undefined);
});

test('a phone asks for its own pictures, all of them exist and together they are small', () => {
  const list = pictureFiles(phone), wanted = pictureFiles(full);
  const materials = list.filter(([file]) => file.startsWith('phone/materials/'));
  assert.deepEqual([materials.length, list.length], [2, wanted.length + 2]);
  const size = files => files.reduce((sum, [file]) => sum + statSync(new URL(file, root)).size, 0);
  for (const [file] of list) assert.ok(existsSync(new URL(file, root)), file);
  assert.ok(list.some(([file]) => file === 'phone/downtown/aerial.webp') && list.some(([file]) => file === 'phone/masks0.webp'));
  assert.ok(size(list) < 2e6, `${size(list)}`);
  assert.equal(phonePicture('tiles/a_3_4.jpg'), 'tiles/a_3_4.jpg');
});

test('the ground materials keep every channel at full size: each is a pattern of its own', () => {
  for (const name of ['paving', 'terrain-detail']) {
    const jpeg = Buffer.from(buffer(`phone/materials/${name}.jpg`));
    let at = 2;
    while (![0xc0, 0xc1, 0xc2].includes(jpeg[at + 1])) at += 2 + jpeg.readUInt16BE(at + 2);
    assert.equal(jpeg[at + 9], 3);
    assert.deepEqual([0, 1, 2].map(i => jpeg[at + 11 + 3 * i]), [0x11, 0x11, 0x11], name);
  }
});

test('the far hills keep their shape in 25 cm steps', () => {
  const grid = full.areas.map(area => area[0].scenicTerrain).find(Boolean).height, raw = new Uint16Array(buffer(grid.file));
  const hills = unpackHills(buffer('phone/' + grid.file), grid);
  for (let j = 0; j < hills.grid.h; j += 7) for (let i = 0; i < hills.grid.w; i += 7) {
    const metres = grid.min + grid.scale * raw[2 * j * grid.w + 2 * i];
    assert.ok(Math.abs(hills.heights[j * hills.grid.w + i] * hills.grid.scale - metres) < 0.126);
  }
});

test('a damaged phone file is refused, not played on', () => {
  const grid = full.areas[0][0].elevation, good = buffer('phone/' + grid.file);
  assert.throws(() => unpackHeights(good.slice(0, good.byteLength - 1), [grid]));
  assert.throws(() => unpackHeights(good, [grid, grid]));
  assert.throws(() => unpackHills(new ArrayBuffer(30), { w: 9, h: 9 }));
  const trees = buffer('phone/trees.bin.gz');
  assert.throws(() => unpackTrees(trees.slice(0, trees.byteLength - 1)));
});

test('coarse slopes match the fine ones on a smooth hill', () => {
  const w = 21, h = 17, heights = new Uint16Array(w * h).map((_, k) => 500 + 30 * (k % w) + 12 * Math.floor(k / w));
  const height = { min: 200, scale: 0.01, inner: { x0: 0, z0: 0, cell: 1, w: 2, h: 2, offset: 0 }, outer: { x0: 0, z0: 0, cell: 2, w, h, offset: 0 } };
  const world = { heights, course: { height }, terrainGrid: () => height, heightAt: (x, z) => 200 + 0.01 * (500 + 15 * Math.min(x, 40) + 6 * Math.min(z, 32)) };
  const { data, width, height: rows } = coarseNormals(world).image, fine = groundNormals(world).outer.image;
  assert.deepEqual([width, rows], [11, 9]);
  for (let j = 1; j < rows - 1; j++) for (let i = 1; i < width - 1; i++) for (const c of [0, 1]) {
    assert.ok(Math.abs(data[2 * (j * width + i) + c] - fine.data[2 * (2 * j * w + 2 * i) + c]) <= 1);
  }
});
