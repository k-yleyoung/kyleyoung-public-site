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
const drivewayIds = [848147204, 743446890, 155122614, 311576048, 620336373, 460569486, 187596463];

test('photo fits keep the original measured footprint and roof parts in the published world', () => {
  const anchors = [...drivewayIds, 417872602, 959093067, 539679655, 985554065, 1024771405, 988634452, 430033081];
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
    const material = id === 620336373 ? MAT.GRAVEL : MAT.DRIVE_SLAB;
    assert.ok(mesh.mat.length && mesh.mat.every(value => value === material), String(id));
  }
  const kerbsAcrossGate = items.filter(item => item.type === 'kerb' && Math.abs(item.a[0] + 404.5) < 0.15
    && Math.min(item.a[1], item.b[1]) < 1482.4 && Math.max(item.a[1], item.b[1]) > 1482.4);
  assert.deepEqual(kerbsAcrossGate.map(item => item.sides), [[-1]]);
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
