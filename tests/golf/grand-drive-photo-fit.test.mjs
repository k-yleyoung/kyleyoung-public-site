import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { canEnter, exteriorAccess } from '../../public/golf/js/interiors.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { loadWorld, pointInPolygon } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async path => new Response(await readFile(new URL(path.slice(3), data)));

test('Grand Drive loads the registered Fast Lane shell, parking and usable public door', async () => {
  const [world, original] = await Promise.all([
    loadWorld('/d/', null, fromMap),
    fromMap('/d/course.json').then(response => response.json()),
  ]);
  const building = world.course.buildings.find(row => row.id === 25);
  const old = original.buildings.find(row => row.id === building.id);
  assert.equal(building.venueName, 'The Fast Lane');
  assert.ok(canEnter(world, building));
  assert.deepEqual(exteriorAccess(building, worldEnv(world))?.slice(0, 2), building.door.slice(0, 2));
  assert.ok(Math.hypot(building.door[0] - 158.9, building.door[1] + 1276.0) < .15);

  const correctedBack = [110.11, -1290.09];
  const freedParking = [162.77, -1274.95];
  assert.ok(!pointInPolygon(...correctedBack, old.poly) && pointInPolygon(...freedParking, old.poly));
  assert.equal(world.buildingAt(...correctedBack)?.id, building.id);
  assert.equal(world.surfaceAt(...correctedBack), SURFACE.BUILDING);
  assert.equal(world.surfaceAt(...freedParking), SURFACE.ROAD);
  assert.equal(world.surfaceAt(159.59, -1275.76), SURFACE.PATH);
  assert.equal(world.surfaceAt(187.29, -1320.14), SURFACE.ROAD);

  for (const lod of ['near', 'far']) {
    const mesh = new GeoBuffer();
    const roof = buildBuilding(mesh, building, { lod, ground: world.terrainHeightAt.bind(world) });
    assert.deepEqual(roof.warnings, [], lod);
    assert.ok(mesh.pos.every(Number.isFinite) && mesh.mat.includes(MAT.METALROOF), lod);
    assert.ok(Math.abs(roof.bounds[4] - 243.61) < .12 && roof.bounds[5] > -1241, lod);
  }

  const items = planStreets(world, () => 'grand-drive').get('grand-drive');
  const geometry = new GeoBuffer();
  const signs = buildStreetItems(geometry, world, items.filter(item => item.type === 'grand-drive-frontage'));
  assert.deepEqual(signs.map(sign => sign.text ?? sign.lines.join(' ')),
    ['FAST LANE', 'ENTERTAINMENT CENTER', 'JERSEYS SPORTS GRILL']);
  assert.ok(geometry.mat.includes(MAT.ASPHALT) && geometry.mat.includes(MAT.CONCRETE));
  assert.ok(geometry.pos.every(Number.isFinite));
});
