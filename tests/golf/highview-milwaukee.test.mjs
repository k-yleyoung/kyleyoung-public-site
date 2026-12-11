import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { OUTER_EAST } from '../../public/golf/js/outer-east-area.js';
import { withOuterEastPhotoFits } from '../../public/golf/js/outer-east-photo-fits.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async url => new Response(await readFile(new URL(url.slice(3), data)));
const [world, raw] = await Promise.all([
  loadCityWorld('/d/', null, fromMap),
  fromMap('/d/' + OUTER_EAST).then(response => response.json()),
]);

test('Highview keeps the earlier hall and East Bridge door, with an open measured west canopy', () => {
  const hallId = 2428174752;
  const sourceHall = withOuterEastPhotoFits(raw).buildings.find(row => row.id === hallId);
  const hall = world.course.buildings.find(row => row.id === hallId);
  assert.deepEqual(hall, sourceHall);
  assert.ok(hall.fit.features.some(feature => feature.kind === 'door' && feature.wallAt?.[0] === 1678.55));

  const canopyId = 2452204245;
  const rawCanopy = raw.buildings.find(row => row.id === canopyId);
  const canopy = world.course.buildings.find(row => row.id === canopyId);
  assert.equal(canopy.kind, 'carport');
  assert.deepEqual(canopy.poly, rawCanopy.poly);
  assert.equal(world.surfaceAt(1642.65, 1510.25), SURFACE.PATH);
  assert.ok(!worldEnv(world).blocked(1642.65, 1510.25, .35));
  assert.equal(world.surfaceAt(1650, 1515), SURFACE.BUILDING);
  for (const lod of ['near', 'far']) {
    const buffer = new GeoBuffer();
    const report = buildBuilding(buffer, canopy, { lod, ground: world.terrainHeightAt.bind(world) });
    assert.deepEqual(report.warnings, [], lod);
    assert.ok(buffer.mat.includes(MAT.METALROOF) && buffer.pos.every(Number.isFinite), lod);
    assert.ok(Math.abs(report.bounds[4] - 233.31) < .06, lod);
  }
});

test('the Milwaukee photo fixture renders the signed west entrance and its steeple', () => {
  const items = planStreets(world, () => 'highview').get('highview')
    .filter(item => item.type === 'highview-milwaukee-fixture');
  assert.equal(items.length, 1);
  const buffer = new GeoBuffer();
  const [sign] = buildStreetItems(buffer, world, items);
  assert.deepEqual(sign.lines, ['Highview', 'Baptist', 'Church']);
  assert.ok(buffer.pos.every(Number.isFinite));
  assert.ok(buffer.mat.includes(MAT.VARIEGATED_BRICK) && buffer.mat.includes(MAT.GLASS));
  const tip = Math.max(...buffer.pos.filter((_, i) => i % 3 === 1));
  assert.ok(Math.abs(tip - 243.64) < .02);
});
