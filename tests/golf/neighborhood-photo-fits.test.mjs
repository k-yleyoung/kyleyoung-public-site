import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { frontage, neighborhoodPhotoFit } from '../../public/golf/js/neighborhood-photo-fits.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { assertSameDrive } from './carried-drive.mjs';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const original = JSON.parse(await readFile(new URL('course.json', data)));
const ground = (x, z) => world.heightAt(x, z);
const ids = [61, 65, 68, 73, 76, 78, 87, 114, 124, 127, 128, 133, 134, 135, 136, 145, 146, 147, 172, 173,
  183, 193, 195, 204, 205, 212, 216, 227, 229, 230, 285, 310, 314, 317, 326, 333, 341, 349, 365, 374, 390,
  568, 570, 571, 587, 598, 609, 610, 613, 640, 641, 648, 652, 653, 670, 700, 706, 710, 717, 729, 734, 737,
  754, 802, 813, 823, 827, 830, 946, 960];
const houses = ids.map(id => world.course.buildings.find(b => b.id === id));
const house = id => houses.find(b => b.id === id);

test('neighborhood surveys retain 70 footprints and roof measurements on 23 streets', () => {
  const streets = new Set(), cameras = new Set(), photos = new Set();
  for (const b of houses) {
    const before = original.buildings.find(o => o.id === b.id);
    const { street, views, camera: [x, z] } = b.fit.streetReference;
    streets.add(street);
    cameras.add(x + ',' + z);
    for (const view of views) photos.add(view);
    assert.ok(b.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39));
    assert.equal(b.style.source, 'seen');
    assert.equal(neighborhoodPhotoFit(b), b);
    for (const key of ['poly', 'front', 'roofParts', 'ridge', 'height', 'entryWalk']) {
      if (b.id === 670 && key === 'poly') continue;
      assert.deepEqual(b[key], before[key], b.id + ' ' + key);
    }
    assert.equal(b.driveways?.length, before.driveways?.length, b.id + ' driveways');
    before.driveways?.forEach((drive, i) => assertSameDrive(b.driveways[i], drive, `${b.id} driveways ${i}`));
    if (![124, 310, 653, 700].includes(b.id)) assert.deepEqual(b.door, before.door);
    // A home whose survey has no drive may take one traced from the aerial (paving-survey.js); 670's runs to its white
    // garage in photo 425.
    if (b.id !== 610 && !(before.driveway === undefined && b.driveway?.source === 'paving-survey')) {
      if (before.driveway) assertSameDrive(b.driveway, before.driveway, b.id);
      else assert.equal(b.driveway, before.driveway);
    }
    assert.ok(b.fit.features.some(f => f.kind === 'door'));
    assert.ok(b.fit.features.some(f => f.kind === 'window' && f.projectingCasing));
  }
  assert.equal(streets.size, 23);
  assert.equal(cameras.size, 24);
  assert.equal(photos.size, 86);
  // Photo 425: the right half of 670's front is an open porch under the roof. Its walls are the surveyed footprint less that
  // corner, and the roof still covers the whole of it.
  const porched = house(670), surveyed = original.buildings.find(b => b.id === 670).poly;
  assert.deepEqual(porched.poly.slice(0, 3), surveyed.slice(0, 3));
  assert.equal(porched.poly.length, 6);
  assert.deepEqual(porched.fit.roofOutline, surveyed);
  const other = { ...original.buildings.find(b => b.id === 135), poly: [[0, 0], [1, 0], [1, 1]] };
  assert.equal(neighborhoodPhotoFit(other), other);
  const stale = { ...original.buildings.find(b => b.id === 653), entryWalks: [] };
  assert.equal(neighborhoodPhotoFit(stale), stale);
});

test('neighborhood openings stay on their walls and the far meshes omit facade details', () => {
  let count = 0;
  for (const b of houses) {
    const near = new GeoBuffer(), far = new GeoBuffer();
    const report = buildBuilding(near, b, { ground });
    const distant = buildBuilding(far, b, { ground, lod: 'far' });
    assert.deepEqual(report.warnings, [], String(b.id));
    assert.deepEqual(distant.warnings, [], String(b.id));
    assert.ok(report.triangles <= 1550 && distant.triangles <= 60, String(b.id));
    count += report.triangles;
    for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(near[key].every(Number.isFinite));
    assert.ok(near.idx.every(i => i >= 0 && i < near.mat.length));
    assert.ok(near.mat.includes(MAT.PORCH_LAMP), String(b.id));
    for (const mat of [MAT.GLASS, MAT.GARAGE, MAT.PORCH_LAMP, MAT.MULCH]) assert.ok(!far.mat.includes(mat));
    const isGlass = b.fit.features.some(f => f.kind === 'door' && f.glass);
    const openings = near.mat.flatMap((m, i) => m === MAT.DOOR || (isGlass && m === MAT.GLASS)
      ? [Math.hypot(near.pos[i * 3] - b.door[0], near.pos[i * 3 + 2] - b.door[1])] : []);
    assert.ok(Math.min(...openings) < 1.85, b.id + ' entry');
  }
  assert.ok(count / houses.length < 830);
});

test('registered garages, 15th side entrance and Park approach follow the corresponding street views', () => {
  const open = houses.filter(b => b.fit.features.some(f => f.kind === 'garage-door' && f.openDepth > 3));
  assert.deepEqual(open.map(b => b.id), [65, 124, 195, 204, 216, 314, 317, 341, 648]);
  for (const b of open) {
    const buf = new GeoBuffer();
    buildBuilding(buf, b, { ground });
    if (b.fit.features.filter(f => f.kind === 'garage-door').length === 1) assert.ok(!buf.mat.includes(MAT.GARAGE));
  }
  const side = house(653);
  assert.equal(side.fit.features.find(f => f.kind === 'door').face, 'right');
  assert.equal(side.fit.planting.filter(f => f.kind === 'shrub').length, 5);
  const [x, z] = side.entryWalks[1].path.at(-1);
  assert.ok(Math.hypot(x - side.door[0], z - side.door[1]) < .4);
  const approach = house(610).driveway;
  assert.ok(approach.path[1][0] - .5 * approach.widths[1] > 345.3, 'leave room for utility pole at x 344.84');
});

test('procedural bungalow heads distinguish masonry lintels, wood cornices and thin drip caps', () => {
  const render = (id, wall) => {
    const house = { id, kind: 'house', poly: [[-7, 0], [7, 0], [7, 9], [-7, 9]], front: Math.PI,
      door: [0, 9.75, 0], roof: 'gable', ridge: 4.6, height: 3.2, storeys: 1,
      style: { doorPos: 'centre', wall, wallColour: '#b9a877', wall2: null, trim: '#fdfdfd', form: 'bungalow',
        windows: 'small', frontWindows: 4, shutters: '#4e574f', garage: { type: 'none' },
        porch: 'none', shrubs: 'none', chimney: 'none' } };
    const mesh = new GeoBuffer();
    const report = buildBuilding(mesh, house, { ground: () => 0 });
    assert.deepEqual(report.warnings, []);
    assert.ok(report.triangles < 400);
    return mesh;
  };
  const wood = render(1001, 'siding');
  const plain = render(1002, 'siding');
  const brick = render(1001, 'brick');
  const projects = (mesh, depth, material) => mesh.mat.some((m, i) =>
    m === material && Math.abs(mesh.pos[3 * i]) > 1 && mesh.pos[3 * i + 1] > 2.3 &&
    mesh.pos[3 * i + 1] < 2.6 && Math.abs(mesh.pos[3 * i + 2] - 9 - depth) < .001);
  assert.ok(projects(brick, .065, MAT.CONCRETE));
  assert.ok(projects(wood, .116, MAT.PLAIN));
  assert.ok(projects(plain, .082, MAT.PLAIN));
  assert.deepEqual(render(1001, 'siding').pos, wood.pos);
});

test('a shrub given a face is planted on that wall, otherwise on the front', () => {
  assert.equal(frontage.bush(.5, 1, .8).face, 'front');
  assert.equal(frontage.bush(.5, 1, .8, '#4a6a30', 1.2, 'left').face, 'left');
  assert.ok(frontage.row([.2, .4], 1, .7).every(f => f.face === 'front'));
  // Photo fits that pass the face: the side shrubs of 1145, 1146, 4346 and 4353
  // stand beside those walls in the live world, not along the street front.
  const faces = id => world.course.buildings.find(b => b.id === id).fit.planting
    .filter(f => f.kind === 'shrub').map(f => f.face);
  assert.deepEqual(faces(604461235), ['left']);
  assert.deepEqual(faces(686030197), ['right']);
  assert.deepEqual(faces(667335402), ['right']);
  assert.deepEqual(faces(19632499), ['left', 'left']);
  for (const id of [604461235, 686030197, 667335402, 19632499]) {
    const b = world.course.buildings.find(b => b.id === id);
    const built = buildBuilding(new GeoBuffer(), b, { ground, lod: 'near', yardWorld: world });
    assert.deepEqual(built.warnings, [], String(id));
  }
});
