import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import './three-register.mjs';

const { loadWorld } = await import('../../public/golf/js/world.js');
const { GeoBuffer, buildBuilding, MAT } = await import('../../public/golf/js/houses.js');
const { planStreets } = await import('../../public/golf/js/streetkit.js');
const { SURFACE } = await import('../../public/golf/js/config.js');

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadWorld(data.href, null, async url => new Response(await readFile(new URL(url))));

test('the Dorney walkout sits below the front landing at its surveyed height', () => {
  const house = world.course.buildings.find(building => building.id === 575);
  const mesh = new GeoBuffer();
  const report = buildBuilding(mesh, house, { lod: 'near', ground: world.heightAt.bind(world) });
  assert.deepEqual(report.warnings, []);
  const rearDoor = mesh.mat.flatMap((material, i) => material === MAT.DOOR && mesh.pos[i * 3 + 2] > 564
    ? [mesh.pos[i * 3 + 1]] : []);
  assert.equal(rearDoor.length, 4);
  assert.ok(Math.abs(Math.min(...rearDoor) - (report.floor - 1.48)) < 0.02);
  assert.ok(Math.abs(Math.max(...rearDoor) - Math.min(...rearDoor) - 2.02) < 0.02);
});

test('the surveyed Walnut walk remains paved across the Normal Street segment boundary', () => {
  const roads = world.course.roads.filter(road => road.id === 199051757 && road.sidewalkSurvey?.right);
  assert.equal(roads.length, 2);
  assert.ok(roads.every(road => road.sidewalk === 'both'));
  const streets = planStreets(world, () => 'all').get('all');
  const panels = streets.filter(item => item.type === 'sidewalk' && item.x > -40.4 && item.x < -38.2
    && item.z >= 1060.55 && item.z <= 1095.83);
  assert.ok(panels.length >= 18);
  assert.ok(panels.some(item => item.z < 1080) && panels.some(item => item.z > 1080));
  assert.ok(panels.every(item => world.surfaceAt(item.x, item.z) === SURFACE.PATH));
});
