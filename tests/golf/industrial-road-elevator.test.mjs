// The grain elevator on Industrial Road (5765, 5844, 5396): every bin, leg and the headhouse stand in the loaded city and build cleanly.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { elevatorIds, elevatorPass } from '../../public/golf/js/industrial-road-elevator.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const building = id => w.course.buildings.filter(b => b.id === id);

test('the bins, legs and headhouse are in the city once each and build within budget', () => {
  assert.equal(new Set(elevatorIds).size, 15);
  for (const id of elevatorIds) {
    const [b, twin] = building(id);
    assert.ok(b?.industrialSite && !twin, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer(), built = buildBuilding(mesh, b, { ground: (x, z) => w.heightAt(x, z), lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], `${id} ${lod}`);
      assert.ok(built.triangles > 30 && built.triangles <= (lod === 'near' ? 2500 : 120), `${id} ${lod} ${built.triangles}`);
      assert.ok(mesh.pos.every(Number.isFinite), String(id));
    }
  }
});

test('nobody walks through a bin, a truck fits under the headhouse, and no tree grows from the legs', () => {
  for (const [x, z] of [[1039.4, 3627.8], [1064.9, 3627.7], [1101.3, 3622.7], [1101.9, 3648.9], [1046.5, 3632]]) assert.ok(w.buildingAt(x, z), `${x},${z}`);
  for (const x of [1059, 1062, 1065, 1068]) assert.equal(w.buildingAt(x, 3652.6), null, 'drive-through at ' + x);
  const out = w.course.photoTreeExclusions.map(String);
  assert.ok(out.includes('1093.5,3633.5,37.1160431,8.5366898,0'));
});

test('a square that has moved is left as the map draws it', () => {
  const b = { id: 394445605, kind: 'garage', poly: [[1100, 3700], [1107, 3700], [1107, 3707], [1100, 3707]] };
  assert.equal(elevatorPass.fit(b), b);
});
