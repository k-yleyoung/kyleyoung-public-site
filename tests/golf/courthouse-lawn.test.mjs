import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld, pointInPolygon } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { worldEnv } = await import('../../public/golf/js/avatar.js');
const { COURTHOUSE, KIOSK, FLAGS, STONES, LAWN_SHRUBS, LAWN_BUSHES, LAWN_GRASS, LAWN_TREES, withCourthouseLawn } = await import('../../public/golf/js/courthouse-lawn.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => world.heightAt(x, z), b = world.course.buildings.find(o => o.id === COURTHOUSE);
const draw = (building, lod) => { const buf = new GeoBuffer(), result = buildBuilding(buf, building, { ground, lod }); return { buf, result }; };

test('the lawn is on the map once: walk, pad, trees, and solids for what stands there', () => {
  assert.equal(world.course.features.surveyedPavement.filter(p => p.source === 'courthouse-lawn').length, 3);
  for (const t of LAWN_TREES) assert.equal(world.course.photoTrees.filter(p => p[0] === t[0] && p[1] === t[1]).length, 1);
  const before = b.venueSolids.length;
  withCourthouseLawn(world.course);
  assert.equal(world.course.buildings.find(o => o.id === COURTHOUSE).venueSolids.length, before);
  const env = worldEnv(world);
  for (const [x, z] of [KIOSK, ...STONES.map(s => s.c), ...FLAGS.map(f => f.c)]) assert.ok(env.blocked(x, z, .3), `${x}, ${z}`);
  // The brick walk stays open past the kiosk, from the sidewalk to the doors.
  for (let x = 163; x < 184; x += .5) assert.ok(!env.blocked(x, 1691.4, .3), String(x));
});

test('everything stands on the strip, on the pad or at its edge, clear of the building and the lot', () => {
  for (const { c: [x, z] } of LAWN_SHRUBS) assert.ok(!pointInPolygon(x, z, b.poly));
  for (const [x, z, w] of [...LAWN_BUSHES, ...LAWN_GRASS]) assert.ok(x - w / 2 > 163.8 && x + w / 2 < 168.6, `${x}, ${z}`);
  for (const [x] of LAWN_TREES) assert.ok(x > 164 && x < 168.2);
  for (const { c: [x, z] } of STONES) assert.ok(Math.hypot(x - 189.6, z - 1720.4) < 3.2, `${x}, ${z}`);
  for (const { c: [x, z] } of FLAGS) assert.ok(Math.hypot(x - 189.6, z - 1720.4) < 4.4 && x > 185, `${x}, ${z}`);
});

test('from the camera of photo 4540 each pole and the kiosk are in the photographed direction', () => {
  const bearing = ([x, z]) => Math.atan2(x - 150.24, 1678.79 - z) * 180 / Math.PI;
  [135.9, 138.2, 138.8, 139.15, 140.7].forEach((want, i) => assert.ok(Math.abs(bearing(FLAGS[i].c) - want) < .1, `${i}: ${bearing(FLAGS[i].c)}`));
  assert.ok(Math.abs(bearing(KIOSK) - 126.1) < .4, String(bearing(KIOSK)));
});

test('the courthouse itself is drawn as before; the lawn adds under 1,000 triangles, only near, inside the bounds used for culling', () => {
  const { fit, venueSolids, ...bare } = b;
  for (const lod of ['near', 'far']) {
    const plain = draw(bare, lod), full = draw(b, lod), added = full.buf.pos.length - plain.buf.pos.length;
    for (const key of ['pos', 'nrm', 'uv', 'col']) assert.ok(full.buf[key].every(Number.isFinite), key);
    if (lod === 'far') { assert.equal(added, 0); continue; }
    assert.ok(added > 0);
    assert.deepEqual(full.buf.pos.slice(added), plain.buf.pos);
    assert.ok(full.result.triangles - plain.result.triangles < 1000, `${plain.result.triangles} to ${full.result.triangles}`);
    const [x0, y0, z0, x1, y1, z1] = full.result.bounds;
    for (let i = 0; i < added; i += 3) {
      const [x, y, z] = full.buf.pos.slice(i, i + 3);
      assert.ok(x >= x0 - .01 && x <= x1 + .01 && y >= y0 - .01 && y <= y1 + .01 && z >= z0 - .01 && z <= z1 + .01, `${x}, ${y}, ${z}`);
    }
  }
});
