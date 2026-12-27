import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { walnutPhotoFit } from '../../public/golf/js/walnut-photo-fits.js';
import { withResidentialPhotoFits } from '../../public/golf/js/residential-photo-fits.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { assertSameDrive } from './carried-drive.mjs';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const original = JSON.parse(await readFile(new URL('course.json', data)));
const { course } = world;
const ground = (x, z) => world.heightAt(x, z);
const homes = [789, 807, 809, 820, 836, 845, 861, 873, 876, 885, 890, 897, 900, 911, 915, 936, 950, 952, 962, 965];
// Corners of the survey that give way to the photos. It draws 900, 915 and 962 with their porches as part of the
// house (1071, 1076 and 1089 show the wall set back behind the porch), and 809 with a vehicle on the drive as a wing
// (1057 and 1058 show the garage door in line with the house, so its drive runs on to that door).
const movedCorners = {
  809: [[-32.2, 994.8], [-32.3, 997.9]],
  900: [[-61.1, 1143.5]],
  915: [[-63.4, 1160.6], [-63.2, 1155.5]],
  962: [[-13.2, 1219.6], [-30.8, 1229.4], [-13.1, 1229.3]],
};
const house = id => course.buildings.find(b => b.id === id);
const mesh = (id, lod = 'near') => {
  const buf = new GeoBuffer();
  const report = buildBuilding(buf, house(id), { ground, lod });
  assert.deepEqual(report.warnings, [], String(id));
  return buf;
};

test('twenty Walnut facades preserve the source footprints, surveyed paths and playable entries', () => {
  const cameras = new Set();
  for (const id of homes) {
    const b = house(id);
    const raw = original.buildings.find(row => row.id === id);
    const { street, camera: [x, z], views } = b.fit.streetReference;
    cameras.add([x, z].join('/'));
    assert.equal(street, 'Walnut');
    assert.ok(views.length && views.every(n => n === 926 || n === 927 || n === 1102 || (n >= 1054 && n <= 1089)));
    assert.ok(b.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39));
    assert.equal(b.style.source, 'seen');
    for (const key of ['front', 'poly', 'height', 'ridge', 'roofParts', 'door', 'entryWalk']) {
      if (key === 'poly' && id in movedCorners) continue;
      assert.deepEqual(b[key], raw[key], id + ' ' + key);
    }
    if (id in movedCorners) {
      // Every other surveyed corner stays where it is, and the house stays on its surveyed ground.
      const kept = raw.poly.filter(p => !movedCorners[id].some(q => q[0] === p[0] && q[1] === p[1]));
      assert.deepEqual(b.poly.filter(p => kept.some(q => q[0] === p[0] && q[1] === p[1])), kept, id + ' kept corners');
      for (const k of [0, 1]) for (const p of b.poly) {
        assert.ok(p[k] > Math.min(...raw.poly.map(q => q[k])) - .15 && p[k] < Math.max(...raw.poly.map(q => q[k])) + .15, id + ' plot');
      }
    }
    if (raw.driveway && id !== 809) assertSameDrive(b.driveway, raw.driveway, id);
    else if (id !== 809) assert.equal(b.driveway, raw.driveway, id);
    if (id === 809) assertSameDrive({ path: b.driveway.path.slice(0, 3) }, { path: raw.driveway.path.slice(0, 3) }, '809 keeps its way to the street');
    assert.equal(walnutPhotoFit(b), b);
    const reused = { ...raw, poly: raw.poly.map(([a, c]) => [a + 400, c]) };
    assert.equal(walnutPhotoFit(reused), reused);
  }
  assert.equal(cameras.size, 10);
  const again = withResidentialPhotoFits(course);
  for (const key of ['photoTreeExclusions', 'treeCrownProfiles', 'mownLawns']) assert.deepEqual(again[key], course[key]);
  assert.ok(house(831).fit.features.some(f => f.kind === 'porch' && f.wallSpan));
  assert.ok(house(818).fit.features.some(f => f.layout === 'arched-over-three'));
});

test('the Walnut street meshes keep registered entrances and small distant silhouettes', () => {
  for (const id of homes) {
    const b = house(id);
    const near = mesh(id), far = mesh(id, 'far');
    assert.ok(near.triangles <= 1150 && far.triangles <= 60, String(id));
    for (const buffer of [near, far]) {
      for (const key of ['pos', 'nrm', 'uv', 'col']) assert.ok(buffer[key].every(Number.isFinite), id + ' ' + key);
      assert.ok(buffer.idx.every(i => i >= 0 && i < buffer.mat.length));
    }
    const door = near.mat.flatMap((m, i) => m === MAT.DOOR
      ? [Math.hypot(near.pos[i * 3] - b.door[0], near.pos[i * 3 + 2] - b.door[1])] : []);
    // The door of 962 is at the back of its porch; the surveyed walk ends at the porch steps in front of it.
    assert.ok(Math.min(...door) < (id === 962 ? 3.6 : 1.75), id + ' entry');
    for (const m of [MAT.GLASS, MAT.PORCH_LAMP]) assert.ok(near.mat.includes(m));
    for (const m of [MAT.GLASS, MAT.LATTICE, MAT.MULCH, MAT.PORCH_LAMP]) assert.ok(!far.mat.includes(m));
  }
});

test('carport supports meet their individual sloped roofs and footing grades', () => {
  for (const id of [876, 890, 952]) {
    const { supports, plane } = house(id).fit.features.find(f => f.kind === 'awning');
    const near = mesh(id);
    for (const [x, z] of supports) {
      const top = plane.elevation + (x - plane.origin[0]) * plane.gradient[0] + (z - plane.origin[1]) * plane.gradient[1];
      const heights = near.mat.flatMap((m, i) => m === MAT.PLAIN
        && Math.hypot(x - near.pos[i * 3], z - near.pos[i * 3 + 2]) < .10 ? [near.pos[i * 3 + 1]] : []);
      assert.ok(Math.min(...heights) <= ground(x, z));
      assert.ok(Math.abs(Math.max(...heights) - top) < .10);
    }
  }
});

test('individual features distinguish the corners and remove false trunks on the wire run', () => {
  assert.equal(house(911).fit.features.filter(f => f.style === 'bay').length, 2);
  assert.ok(house(911).fit.features.some(f => f.kind === 'dormer'));
  assert.ok(house(900).fit.features.some(f => f.screen && f.postBase.colour === '#874533'));
  assert.ok(mesh(900).mat.includes(MAT.BRICK));
  assert.ok(mesh(936).mat.includes(MAT.LATTICE));
  assert.ok(mesh(873).mat.includes(MAT.METALROOF));
  assert.ok(mesh(952).mat.includes(MAT.VARIEGATED_BRICK));
  for (let i = 0; i < world.trees.length; i += 5) {
    const [x, z] = world.trees.subarray(i, i + 2);
    assert.ok(!(x === -53.5 && z >= 1106.5 && z <= 1147.5));
  }
});
