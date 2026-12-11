import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { planSurveyedYards, surveyedYardSolids } from '../../public/golf/js/dale-yard.js';
import { buildDrivewaySurface } from '../../public/golf/js/driveways.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { WEST_CHILLICOTHE } from '../../public/golf/js/west-area.js';
import { loadWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async path => new Response(await readFile(new URL(path.slice(3), data)));
const [world, downtown] = await Promise.all([
  loadWorld('/d/', null, fromMap, GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE),
  fromMap('/d/' + DOWNTOWN).then(response => response.json()),
]);
const byId = new Map(world.course.buildings.map(building => [building.id, building]));
const rawById = new Map(downtown.buildings.map(building => [building.id, building]));
const ground = (x, z) => world.heightAt(x, z);
const drivewayIds = [848147204, 743446890, 155122614, 311576048, 620336373, 460569486, 187596463, 293421511, 808462872, 795010023];
const gravelIds = new Set([620336373, 293421511, 795010023]);

test('photo fits keep the original measured footprint and roof parts in the published world', () => {
  const anchors = [
    ...drivewayIds.filter(id => id !== 795010023),
    417872602, 959093067, 539679655, 985554065, 1024771405, 988634452, 430033081, 655242324, 352127045, 507764481,
  ];
  for (const id of anchors) {
    const row = byId.get(id);
    const original = rawById.get(id);
    assert.equal(row.style.source, 'seen', String(id));
    for (const key of ['poly', 'roofParts', 'roof', 'ridge', 'height', 'front']) {
      assert.deepEqual(row[key], original[key], `${id} ${key}`);
    }
    for (const lod of ['near', 'far']) {
      const mesh = buildBuilding(new GeoBuffer(), row, { lod, ground });
      assert.ok(mesh.triangles > 0, String(id));
      assert.deepEqual(mesh.warnings, [], String(id));
    }
  }
  assert.equal(byId.get(959093067).style.wall, 'brick');
  assert.equal(byId.get(155122614).style.storeys, 2);
});

test('the new approaches stream concrete and gravel surfaces over the playable terrain', () => {
  const items = planStreets(world, () => 'map').get('map');
  for (const id of drivewayIds) {
    const { driveway } = byId.get(id);
    const sections = items.filter(item => item.type === 'driveway' && item.id === id);
    assert.equal(world.streetSurfaceAt(...driveway.path[1]), SURFACE.PATH, String(id));
    assert.ok(sections.length >= 3, String(id));
    const mesh = new GeoBuffer();
    for (const section of sections) buildDrivewaySurface(mesh, world, section);
    const material = gravelIds.has(id) ? MAT.GRAVEL : MAT.DRIVE_SLAB;
    assert.ok(mesh.mat.length && mesh.mat.every(value => value === material), String(id));
  }
  const kerbsAcrossGate = items.filter(item => item.type === 'kerb' && Math.abs(item.a[0] + 404.5) < 0.15
    && Math.min(item.a[1], item.b[1]) < 1482.4 && Math.max(item.a[1], item.b[1]) > 1482.4);
  assert.deepEqual(kerbsAcrossGate.map(item => item.sides), [[-1]]);
});

test('Walnut separates the enclosed hip from the open porches and keeps its gravel entrance', () => {
  const house = byId.get(795010023);
  assert.equal(world.buildingAt(-73, 1393), house);
  assert.equal(world.buildingAt(-66, 1393), null);
  assert.equal(world.buildingAt(-83, 1393), null);
  assert.equal(world.streetSurfaceAt(-50, 1401.3), SURFACE.ROAD);
  // The driveway, frontage sidewalk and private walk join without a turf seam.
  const approach = [[-50.5, 1401.3], [-55.7, 1401.3], [-55.69, 1392.4], [-61.17, 1392.45]];
  for (let i = 1; i < approach.length; i++) {
    const [x, z] = approach[i - 1];
    const [endX, endZ] = approach[i];
    for (let sample = 0; sample <= 40; sample++) {
      const t = sample / 40;
      assert.equal(world.streetSurfaceAt(x + (endX - x) * t, z + (endZ - z) * t), SURFACE.PATH);
    }
  }

  for (const lod of ['near', 'far']) {
    const geometry = new GeoBuffer();
    const report = buildBuilding(geometry, house, { lod, ground });
    assert.deepEqual(report.warnings, []);
    assert.ok(Math.abs(report.bounds[4] - 253.183) < 0.02);
    assert.ok(report.bounds[3] > -65, 'east veranda roof');
    if (lod === 'far') continue;
    assert.ok(report.bounds[0] < -86, 'west porch roof');
    const roofWindows = geometry.mat.flatMap((material, i) => material === MAT.GLASS && geometry.pos[3 * i + 1] > 249
      ? [[geometry.pos[3 * i], geometry.pos[3 * i + 2]]] : []);
    assert.ok(roofWindows.some(([x, z]) => x > -68.55 && z > 1390 && z < 1393.1), 'east hip dormer');
    assert.ok(roofWindows.some(([x, z]) => x > -74.4 && x < -71.3 && z > 1397.7), 'south hip dormer');
    const rampDeck = geometry.mat.flatMap((material, i) => {
      const [x, y, z] = geometry.pos.slice(3 * i, 3 * i + 3);
      return material === MAT.WOOD && x > -64.8 && z > 1391.7 && z < 1393.1 ? [[x, y, z]] : [];
    });
    assert.ok(rampDeck.some(([x, y]) => x > -61.25 && x < -61.1 && Math.abs(y - 241.1) < 0.035), 'ramp foot');
    assert.ok(rampDeck.some(([x, y]) => x > -64.75 && x < -64.60 && Math.abs(y - 241.72) < 0.01), 'veranda landing');
  }
});

test('Dickinson’s gate, Bryan’s timber ramp and the Woodrow shed reach their mapped sites', () => {
  const corner = byId.get(311576048);
  const fencePanels = [];
  planSurveyedYards([corner], panel => fencePanels.push(panel));
  assert.equal(fencePanels.length, 3);
  assert.equal(surveyedYardSolids(corner).length, 1);

  const rampMesh = new GeoBuffer();
  buildBuilding(rampMesh, byId.get(620336373), { ground });
  assert.ok(rampMesh.mat.some((material, i) => material === MAT.WOOD
    && rampMesh.pos[i * 3] >= -620.2 && rampMesh.pos[i * 3] <= -620.0
    && rampMesh.pos[i * 3 + 2] > 1263.0));

  const shed = byId.get(88012180);
  assert.equal(world.course.buildings.filter(building => building.id === shed.id).length, 1);
  assert.equal(world.buildingAt(-722.35, 1975.8), shed);
  const shedMesh = new GeoBuffer();
  const detail = buildBuilding(shedMesh, shed, { ground });
  assert.deepEqual(detail.warnings, []);
  assert.ok(shedMesh.mat.includes(MAT.WOOD) && shedMesh.mat.includes(MAT.SHINGLE));
});

test('Forest Drive puts the upper windows beneath the measured split-level roof and connects the garage to the road', () => {
  const house = byId.get(743);
  assert.equal(house.style.form, 'split-level');
  assert.equal(house.fit.parts.length, 2);
  assert.ok(house.fit.parts[0].datum + house.fit.parts[0].eave > house.fit.parts[1].datum + house.fit.parts[1].eave + 1);
  for (const lod of ['near', 'far']) {
    const geometry = new GeoBuffer();
    const report = buildBuilding(geometry, house, { lod, ground });
    assert.deepEqual(report.warnings, []);
    assert.ok(report.bounds[4] > 234);
  }
  assert.equal(world.streetSurfaceAt(-231, 870.7), SURFACE.ROAD);
  for (const x of [-226, -220, -216]) assert.equal(world.streetSurfaceAt(x, 870.7), SURFACE.PATH);
  assert.equal(house.driveway.material, 'asphalt');
});
