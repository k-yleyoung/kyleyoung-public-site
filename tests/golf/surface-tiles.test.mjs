import test from 'node:test';
import assert from 'node:assert/strict';
import { SURFACE } from '../../public/golf/js/config.js';
import { clearCells, restoreCells } from '../../public/golf/js/destruct-collide.js';
import { SurfaceTiles, surfaceCode } from '../../public/golf/js/surface-tiles.js';

const W = 203, H = 117; // no multiple of a square's side
function ground() {
  const raw = new Uint8Array(W * H).fill(SURFACE.ROUGH);
  for (let z = 30; z < 34; z++) for (let x = 0; x < W; x++) raw[z * W + x] = SURFACE.ROAD;
  for (let z = 60; z < 80; z++) for (let x = 90; x < 120; x++) raw[z * W + x] = SURFACE.BUILDING;
  raw[W * H - 1] = SURFACE.PATH;
  return raw;
}
const read = t => Uint8Array.from({ length: W * H }, (_, k) => t.get(k));

test('the packed ground answers as the plain grid does, in less memory', () => {
  const plain = ground(), t = new SurfaceTiles(ground(), W, H);
  assert.deepEqual(read(t), plain);
  assert.equal(t.pack(), true);
  assert.equal(t.raw, null);
  assert.deepEqual(read(t), plain);
  assert.equal(t.at(W - 1, H - 1), SURFACE.PATH);
  assert.equal(surfaceCode(t, 31 * W + 5), surfaceCode(plain, 31 * W + 5));
  assert.ok(t.used < t.index.length / 2);
});

test('packing takes steps, and a change is kept whether its row is packed already or not', () => {
  const plain = ground(), t = new SurfaceTiles(ground(), W, H);
  assert.equal(t.pack(-1), false, 'one row of squares, then a pause');
  assert.equal(t.row, 1);
  for (const [x, z, code] of [[3, 2, SURFACE.PATH], [150, 100, SURFACE.PATH], [100, 70, SURFACE.PATH]]) {
    plain[z * W + x] = code; t.set(z * W + x, code);
    assert.deepEqual(read(t), plain);
  }
  while (!t.pack(-1));
  assert.deepEqual(read(t), plain);
  t.set(5, SURFACE.ROAD); plain[5] = SURFACE.ROAD;
  assert.deepEqual(read(t), plain);
});

test('a fallen building is cleared and put back on the packed ground', () => {
  const grid = { x0: 0, z0: 0, w: W, h: H, cell: 1 }, ring = [[90, 60], [120, 60], [120, 80], [90, 80]];
  const make = surface => ({ surface, course: { surface: grid } });
  const plain = make(ground()), packed = make(new SurfaceTiles(ground(), W, H));
  packed.surface.pack();
  const a = clearCells(plain, ring), b = clearCells(packed, ring);
  assert.equal(a.length, 600);
  assert.equal(b.length, a.length);
  assert.deepEqual(read(packed.surface), plain.surface);
  restoreCells(b);
  assert.deepEqual(read(packed.surface), ground());
});
