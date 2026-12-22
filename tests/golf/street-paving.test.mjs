import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { MAT_PAVING_GLSL } from '../../public/golf/js/mat-paving.js';
import { MAT_ROAD_GLSL } from '../../public/golf/js/mat-road.js';
import { PAVING_CRACK, pavingTexels } from '../../public/golf/js/paving-texture.js';
import { roadRed, roadTone } from '../../public/golf/js/road-tones.js';
import { buildRoads } from '../../public/golf/js/roads.js';
import { ARROWS, CROSSINGS, LANE_LINES, STOP_BARS, streetMarkings } from '../../public/golf/js/street-markings.js';
import { washingtonMarkings } from '../../public/golf/js/washington-crossings.js';
import { loadWorld } from '../../public/golf/js/world.js';

const city = await loadWorld();

test('the paving tile is seamless, neutral and has no tone of its own to repeat', () => {
  const size = 256, texels = pavingTexels(size);
  assert.equal(texels.length, size * size * 4);
  const at = (x, y, c) => texels[(((y + size) % size) * size + (x + size) % size) * 4 + c];
  for (let c = 0; c < 4; c++) {
    let sum = 0, inside = 0, across = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) sum += at(x, y, c);
    assert.ok(Math.abs(sum / size / size / 255 - 0.5) < 0.02, `channel ${c} averages ${sum / size / size / 255}`);
    // The step over the tile's edge is no larger than a step anywhere else.
    for (let i = 0; i < size; i++) {
      across += Math.abs(at(size - 1, i, c) - at(0, i, c)) + Math.abs(at(i, size - 1, c) - at(i, 0, c));
      inside += Math.abs(at(99, i, c) - at(100, i, c)) + Math.abs(at(i, 99, c) - at(i, 100, c));
    }
    assert.ok(across < inside * 1.35 + size, `channel ${c}: ${across} over the edge, ${inside} inside`);
  }
  // Stones: any eighth of the tile has the same tone, so a street shows no grid of blotches.
  for (const c of [0, 2]) for (let by = 0; by < 8; by++) for (let bx = 0; bx < 8; bx++) {
    let sum = 0;
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) sum += at(bx * 32 + x, by * 32 + y, c);
    assert.ok(Math.abs(sum / 1024 / 255 - 0.5) < 0.03, `channel ${c}, block ${bx},${by}`);
  }
  // Cracks are where the signed distance crosses zero: both signs, a small part of the tile.
  let near = 0;
  for (let i = 3; i < texels.length; i += 4) near += Math.abs(texels[i] / 255 - 0.5) * 2 * PAVING_CRACK < 1;
  assert.ok(near / size / size > 0.01 && near / size / size < 0.2, `${near / size / size}`);
  assert.deepEqual(pavingTexels(64), pavingTexels(64), 'the same tile on every machine');
});

test('streets keep their measured tone, and only named streets are laid with red stone', () => {
  for (const { id } of city.course.roads) {
    const tone = roadTone({ id });
    assert.ok(tone === null || (tone >= 0 && tone <= 1));
  }
  const known = city.course.roads.filter(road => roadTone(road) !== null).length;
  assert.ok(known > 250, `${known} streets measured`);
  assert.equal(roadTone({ id: -5 }), null);
  assert.equal(roadTone({ id: -5, tone: 0.7 }), 0.7);
  assert.ok(roadTone({ id: 550181764 }) < 0.3, 'downtown Washington was repaved');
  assert.equal(roadRed({ id: 18570528 }), 1);
  assert.equal(roadRed({ id: 550181764 }), 0);
  assert.equal(roadRed(undefined), 0);
});

test('surface, tone and stone survive packing into the vertex data', () => {
  const road = (extra) => ({ kind: 'residential', width: 7, pts: [[-40, 0], [40, 0]], a: -1, b: -1, ...extra });
  const style = (extra) => {
    const world = { heightAt: () => 0, course: { bounds: { minX: -64, maxX: 64, minZ: -64, maxZ: 64 }, junctions: [], roads: [road(extra)] } };
    const { group, dispose } = buildRoads(world, {});
    const { aStyle } = group.children[0].geometry.attributes, out = [aStyle.getZ(0), aStyle.getW(0)];
    dispose();
    return out;
  };
  for (const tone of [0, 0.4, 1]) for (const [surface, code] of [['asphalt', 0], ['concrete', 1], ['gravel', 2]]) {
    const [z, w] = style({ tone, surface });
    assert.equal(Math.floor(z + 0.5), code);
    assert.ok(Math.abs((w - (w > 0.7 ? 1 : 0)) / 0.45 - tone) < 1e-5, `${surface} ${tone}: ${w}`);
  }
  const [red] = style({ id: 18570528, surface: 'asphalt' });
  assert.ok(Math.abs(red - 0.4) < 1e-6 && Math.floor(red + 0.5) === 0);
});

test('downtown crossings, stop lines and arrows are painted on the drawn streets only', () => {
  const shapes = streetMarkings(city.course);
  assert.ok(shapes.length > 300, `${shapes.length} painted pieces`);
  assert.ok(shapes.some(({ yellow }) => yellow) && shapes.some(({ yellow }) => !yellow));
  for (const { poly } of shapes) {
    let area = 0;
    for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length];
      area += ax * bz - bx * az;
      assert.ok(Math.hypot(bx - ax, bz - az) < 1.9, 'short enough to follow the ground');
    }
    assert.ok(area > 0, 'every piece is wound the same way, so it faces up');
  }
  // Nothing lies across North Washington's own crossings.
  for (const { minX, maxX, minZ, maxZ } of washingtonMarkings(city.course).flatMap(({ crossings }) => crossings ?? []).filter(row => row?.minX !== undefined)) {
    assert.ok(!shapes.some(({ poly }) => poly.some(([x, z]) => x > minX && x < maxX && z > minZ && z < maxZ)));
  }
  assert.deepEqual(streetMarkings({ roads: [] }), [], 'other maps have none');
  assert.ok(CROSSINGS.length > 12 && STOP_BARS.length && LANE_LINES.length && ARROWS.length === 3);

  const { group, dispose } = buildRoads(city, {});
  let painted = 0, up = 0;
  for (const { geometry: { index, attributes: { position, aStyle } } } of group.children) {
    for (let i = 0; i < position.count; i++) if (aStyle.getX(i) === 12) {
      painted++;
      const x = position.getX(i), z = position.getZ(i);
      assert.ok([SURFACE.ROAD, SURFACE.PATH].includes(city.streetSurfaceAt(x, z)) || city.surfaceAt(x, z) !== SURFACE.WATER);
    }
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => index.getX(i + k));
      if (aStyle.getX(a) !== 12) continue;
      const ny = (position.getZ(b) - position.getZ(a)) * (position.getX(c) - position.getX(a)) - (position.getX(b) - position.getX(a)) * (position.getZ(c) - position.getZ(a));
      up += ny > 0 ? 1 : -1;
    }
  }
  dispose();
  assert.equal(painted, shapes.reduce((n, { poly }) => n + poly.length, 0));
  assert.equal(up, shapes.reduce((n, { poly }) => n + poly.length - 2, 0), 'all paint faces up');
});

test('the shared paving code reads one texture, and the cheap path skips it', () => {
  assert.match(MAT_PAVING_GLSL, /void matPavingReadGrad/);
  assert.ok(!/uniform sampler2D/.test(MAT_PAVING_GLSL), 'no sampler of its own');
  assert.match(MAT_ROAD_GLSL, /#ifdef MAT_OFF/);
});
