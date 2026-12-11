import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { canEnter } from '../../public/golf/js/interiors.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { buildCivicSurfaces } from '../../public/golf/js/civic-surfaces.js';
import { loadWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async path => new Response(await readFile(new URL(path.slice(3), data)));
const world = await loadWorld('/d/', null, fromMap, undefined, undefined, undefined, NORTH_CHILLICOTHE);
const ground = (x, z) => world.heightAt(x, z);

test('the city loads the measured school exteriors with the same geometry at both detail levels', () => {
  for (const [id, name, low, high] of [
    [24, 'Chillicothe High School', 243.9, 255.39],
    [10, 'Chillicothe R-II District Offices', 249.1, 251.1],
    [0, 'Chillicothe Elementary School', 251.5, 256.06],
  ]) {
    const building = world.course.buildings.find(b => b.id === id);
    assert.equal(building.name, name);
    assert.equal(canEnter(world, building), false);
    const far = buildBuilding(new GeoBuffer(), building, { ground, lod: 'far' });
    const nearBuffer = new GeoBuffer();
    const near = buildBuilding(nearBuffer, building, { ground });
    assert.ok(near.triangles > far.triangles);
    assert.ok(nearBuffer.mat.includes(MAT.GLASS));
    assert.deepEqual(near.warnings, []);
    assert.ok(Math.abs(near.floor + near.eave - low) < .85, name);
    assert.ok(Math.abs(far.floor + far.ridge - high) < .5, name);
    assert.equal(near.ridge, far.ridge);
    assert.ok(near.bounds.every(Number.isFinite));
  }
  assert.equal(world.buildingAt(-90, -1320)?.id, 24);
  assert.equal(world.buildingAt(290, -1879)?.id, 0);
  assert.equal(world.safeZoneAt(-25, -1320)?.kind, 'school');
});

test('the Hornet Road streetscape renders through the civic landmarks layer', () => {
  const civic = buildCivicSurfaces(world);
  const lot = civic.getObjectByName('North lot asphalt');
  const vertices = lot.geometry.getAttribute('position').count;
  assert.ok(vertices > 0 && vertices <= 24000);
  assert.ok(lot.geometry.index.count > vertices);
  assert.equal(lot.geometry.getAttribute('aMat').getX(0), MAT.ASPHALT);
  assert.equal(civic.getObjectByName('High school forecourt bollards').count, 2);
  for (const name of ['High school forecourt concrete', 'District office concrete and steps']) {
    assert.ok(civic.getObjectByName(name).geometry.boundingSphere.radius < 125);
  }
});
