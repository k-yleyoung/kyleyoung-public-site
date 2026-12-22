// The grain elevator on Industrial Road (5765, 5844, 5396): every bin, leg and the headhouse stand in the loaded city and build cleanly.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { elevatorIds, elevatorPass } from '../../public/golf/js/industrial-road-elevator.js';
import { storageBinsPass } from '../../public/golf/js/storage-bins.js';
import { STREET_VIEW_PASSES } from '../../public/golf/js/street-view-blocks.js';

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
  // The trees really planted, not the list of what should go: a wrong crown radius in that list leaves the tree standing.
  const standing = [];
  for (let i = 0; i < w.trees.length; i += 5) { const [x, z, h] = w.trees.slice(i, i + 3); if (x > 1018 && x < 1108 && z > 3614 && z < 3657) standing.push([x, z, h]); }
  assert.deepEqual(standing, []);
});

test('a square that has moved is left as the map draws it', () => {
  const b = { id: 394445605, kind: 'garage', poly: [[1100, 3700], [1107, 3700], [1107, 3707], [1100, 3707]] };
  assert.equal(elevatorPass.fit(b), b);
});

test('each outline the map has there has one owner, and every bin stands once', async () => {
  // Three agents once drew this yard at the same time, so the map's own squares are put to every pass.
  const map = new Map(JSON.parse(await readFile(new URL('downtown/area.json', data))).buildings.map(b => [b.id, b]));
  for (const [id, owner] of [[394445605, elevatorPass], [139661318, elevatorPass], [693532064, elevatorPass], [156890106, elevatorPass], [245548072, storageBinsPass]]) {
    const b = map.get(id);
    assert.ok(b, id + ' is on the map');
    assert.deepEqual(STREET_VIEW_PASSES.filter(p => p.fit && p.fit(b) !== b).map(p => p.name), [owner.name], String(id));
  }
  const inYard = w.course.buildings.filter(b => b.poly.every(([x, z]) => x > 1015 && x < 1110 && z > 3612 && z < 3660));
  assert.deepEqual(inYard.map(b => b.id).sort((a, b) => a - b), [...elevatorIds, 245548072].sort((a, b) => a - b));
  const mid = b => b.poly.reduce(([x, z], [a, c]) => [x + a / b.poly.length, z + c / b.poly.length], [0, 0]), bins = inYard.filter(b => b.roof === 'cone');
  assert.equal(bins.length, 13);
  for (const a of bins) for (const b of bins) if (a !== b) assert.ok(Math.hypot(...mid(a).map((v, i) => v - mid(b)[i])) > 7, `${a.id} and ${b.id}`);
  assert.equal(new Set(w.course.buildings.map(b => b.id)).size, w.course.buildings.length, 'no id is used twice in the city');
});

test('the elevator reaches its real height', () => {
  // Taken over from dec21d-from-the-air.test.mjs with the aerial version it checked.
  let top = 0;
  for (const id of elevatorIds) {
    const [b] = building(id), mesh = new GeoBuffer();
    assert.equal(b.industrialSite.district, 'street-view', String(id));
    buildBuilding(mesh, b, { ground: (x, z) => w.heightAt(x, z), lod: 'near', yardWorld: w });
    for (let i = 0; i < mesh.pos.length; i += 3) top = Math.max(top, mesh.pos[i + 1] - w.heightAt(mesh.pos[i], mesh.pos[i + 2]));
  }
  assert.ok(top > 30 && top < 45, `${top} m`);
});
