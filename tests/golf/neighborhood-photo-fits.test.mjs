import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { frontage, neighborhoodPhotoFit } from '../../public/golf/js/neighborhood-photo-fits.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { ownPieces } from '../../public/golf/js/paving-own.js';
import { pavingSurvey } from '../../public/golf/js/paving-survey.js';
import { loadCityWorld, pavementPolygon, pointInPolygon } from '../../public/golf/js/world.js';
import { AVATAR, worldEnv } from '../../public/golf/js/avatar.js';
import { reconcileSurveyLots } from '../../public/golf/js/survey-alignment.js';
import { assertSameDrive } from './carried-drive.mjs';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const env = worldEnv(world);
const original = JSON.parse(await readFile(new URL('course.json', data)));
const ground = (x, z) => world.heightAt(x, z);
const ids = [61, 65, 68, 73, 76, 78, 87, 114, 124, 127, 128, 133, 134, 135, 136, 145, 146, 147, 172, 173,
  183, 193, 195, 204, 205, 212, 216, 227, 229, 230, 285, 310, 314, 317, 326, 333, 341, 349, 365, 374, 390,
  568, 570, 571, 587, 598, 609, 610, 613, 640, 641, 648, 652, 653, 670, 700, 706, 710, 717, 729, 734, 737,
  754, 802, 813, 823, 827, 830, 946, 960];
const houses = ids.map(id => world.course.buildings.find(b => b.id === id));
const house = id => houses.find(b => b.id === id);

// Only these two approaches share a concrete strip with an unowned aerial trace.
// The home fit keeps the original drive. Paving follows the trace for turnAt metres
// from the street, then returns to the measured garage line for the last 90 cm.
const retraced = new Map([
  [729, {
    reference: { street: 'Oak', camera: [-466.38, 873.84], views: [1023, 1026] },
    home: { material: 'concrete', widths: [3.15, 3.2, 3.25, 3.4],
      path: [[-461.836, 853.003], [-456.7, 853.65], [-452.75, 853.85], [-448.172, 853.996]] },
    trace: [[-461.8, 856], [-448, 856.3]], turnAt: 9.921565, stationCount: 17,
    lastRoadSample: { raw: -.25, street: 0 },
    westWall: [[-447.6, 840.1], [-448.1, 858.8]],
    staleColumn: { x: -448.5, first: 850, last: 856 },
  }],
  [960, {
    reference: { street: 'Edgewood', camera: [-716.31, 1195.55], views: [672, 914] },
    home: { material: 'concrete', widths: [3.49, 3.1, 3.14, 3.05],
      path: [[-709.05, 1217.59], [-706.22, 1217.51], [-702.38, 1217.29], [-698.11, 1216.84]] },
    trace: [[-710.3, 1215.9], [-697.1, 1214.5]], turnAt: 8.459841, stationCount: 15,
    lastRoadSample: { raw: .25, street: .25 },
    westWall: [[-697.1, 1214], [-697.4, 1229.8]],
    staleColumn: { x: -697.5, first: 1214, last: 1219 },
  }],
]);

function along([x, z], [a, b], metres) {
  const t = metres / Math.hypot(a - x, b - z);
  return [x + t * (a - x), z + t * (b - z)];
}

function assertRetracedDrive(b, before, { reference, home, trace, turnAt }) {
  assert.deepEqual(before.driveway, home);
  assert.deepEqual(b.fit.streetReference, reference);
  const rows = pavingSurvey().filter(r => (r.kind === 'd' || r.kind === 'D') &&
    r.path[0][0] === trace[0][0] && r.path[0][1] === trace[0][1]);
  assert.equal(rows.length, 1, b.id + ' traced entrance');
  const [row] = rows;
  assert.deepEqual([row.kind, row.id, row.likely, row.material], ['d', null, false, 'concrete']);
  assert.deepEqual(row.path, trace);
  assert.deepEqual(row.widths, [2.4, 2.4]);
  const matches = ownPieces(original.buildings, [{ use: 'drive', spec: row }]);
  assert.deepEqual(matches.map(({ index }) => original.buildings[index].id), [b.id]);

  const { path, ...details } = b.driveway, width = home.widths.at(-1);
  assert.deepEqual(details, { material: home.material, widths: [...row.widths, width, width] });
  assert.equal(path.length, 4);
  assert.deepEqual(path[0], trace[0]);
  assert.deepEqual(path[3], home.path.at(-1));
  const near = ([x, z], [a, c]) => Math.hypot(x - a, z - c) < 1e-6;
  assert.ok(near(path[1], along(trace[0], trace[1], turnAt)), b.id + ' turn off the trace');
  assert.ok(near(path[2], along(path[3], home.path.at(-2), .9)), b.id + ' return to the garage line');
}

test('neighborhood surveys retain 70 footprints and roof measurements on 23 streets', () => {
  const streets = new Set(), cameras = new Set(), photos = new Set();
  assert.equal(new Set(ids).size, 70);
  for (const b of houses) {
    const before = original.buildings.find(o => o.id === b.id);
    const fitted = neighborhoodPhotoFit(structuredClone(before));
    assert.deepEqual(fitted.fit.streetReference, b.fit.streetReference, b.id + ' street reference');
    // Park's measured approach comes from the home fit itself.
    if (b.id === 610) {
      assert.equal(before.driveway, undefined);
      assert.deepEqual(fitted.driveway, { material: 'concrete', widths: [5.1, 4.81, 5.33, 6.24],
        path: [[348.14, 586.93], [347.97, 590.21], [346.76, 594.54], [346.26, 598.84]] });
    } else assert.deepEqual(fitted.driveway, before.driveway, b.id + ' pre-paving drive');
    assert.deepEqual(fitted.driveways, before.driveways, b.id + ' pre-paving drives');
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
    if (retraced.has(b.id)) assertRetracedDrive(b, before, retraced.get(b.id));
    else if (fitted.driveway) assertSameDrive(b.driveway, fitted.driveway, b.id);
    // A home with no drive may take one traced from the aerial, as at 670's white garage in photo 425.
    else if (fitted.driveway !== undefined || b.driveway?.source !== 'paving-survey') assert.equal(b.driveway, fitted.driveway);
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

function assertClearance([x, z], wallDistance = Infinity) {
  for (const radius of [.32, AVATAR.radius]) {
    assert.equal(env.blocked(x, z, radius), wallDistance < radius, `collision at ${x},${z} with radius ${radius}`);
  }
}

for (const [id, { reference, stationCount, lastRoadSample, westWall, staleColumn }] of retraced) {
  test(`${reference.street} clears the stale grid column and keeps the measured garage wall solid`, () => {
    const b = house(id), { x, first, last } = staleColumn;
    assert.equal(AVATAR.radius, .35);
    assert.deepEqual(b.poly.slice(1, 3), westWall);
    // All probes here project onto the interior of the west wall segment.
    const [[a, c], [u, v]] = westWall;
    const gap = ([px, pz]) => Math.abs((u - a) * (pz - c) - (v - c) * (px - a)) / Math.hypot(u - a, v - c);
    for (let row = first; row <= last; row++) {
      const outside = [x, row + .5], inside = [x + 1, row + .5];
      assert.equal(world.buildingAt(...outside), null);
      assert.equal(world.surfaceAt(...outside), SURFACE.ROUGH, `stale building at ${outside}`);
      assertClearance(outside, gap(outside));
      assert.equal(world.buildingAt(...inside)?.id, id);
      assert.equal(world.surfaceAt(...inside), SURFACE.BUILDING, `lost building at ${inside}`);
      assert.equal(world.streetSurfaceAt(...inside), SURFACE.BUILDING);
      assertClearance(inside, 0);
    }

    const end = b.driveway.path.at(-1);
    assert.equal(world.buildingAt(...end), null);
    assert.equal(world.surfaceAt(...end), SURFACE.ROUGH);
    // Oak stops about 20 cm from the wall. Edgewood leaves nearly a metre.
    assert.equal(gap(end) < AVATAR.radius, id === 729);
    assertClearance(end, gap(end));
    assert.equal(env.blocked(...end, .15), false, 'a smaller probe clears the wall');
  });

  test(`${reference.street} refresh requires the listed home and its street fit and preserves paving`, () => {
    const { x, first } = staleColumn, { BUILDING, ROUGH, PATH, ROAD } = SURFACE;
    // Three pairs of outside/inside cells at the measured wall, with paving controls.
    const grid = { x0: x - .5, z0: first, w: 2, h: 3, cell: 1 };
    const land = Uint8Array.of(BUILDING, BUILDING, PATH, BUILDING, ROAD, BUILDING);
    const refresh = b => reconcileSurveyLots({ buildings: [b] }, grid, land, pointInPolygon);
    assert.equal(refresh(original.buildings.find(b => b.id === id)), land);
    assert.equal(refresh({ ...house(id), id: -1 }), land, 'an unlisted fit cannot clear the grid');
    assert.deepEqual(refresh(house(id)), Uint8Array.of(ROUGH, BUILDING, PATH, BUILDING, ROAD, BUILDING));
    assert.equal(land[0], BUILDING, 'the original grid stays intact');
  });

  test(`${reference.street} has one clear approach from the road to the original garage and entry walk`, () => {
    const b = house(id), drive = b.driveway;
    const drives = buildingPavements(b).filter(([kind]) => kind === 'driveway');
    assert.deepEqual(drives.map(([, spec]) => spec), [drive]);
    const stations = pavementStations(drive, drives[0][2]);
    assert.equal(stations.length, stationCount);
    const [mouth, turn, approach, end] = drive.path;
    const checkAccess = (x, z, surface) => {
      assert.equal(world.streetSurfaceAt(x, z), surface, `loaded surface at ${x},${z}`);
      assertClearance([x, z]);
    };
    // Sample every 12.5 cm, positive towards the garage. Oak's surveyed road
    // covers raw rough at the mouth. Edgewood's road extends into the apron.
    for (let step = -4; step <= 4; step++) {
      const metres = step / 8, [x, z] = along(mouth, turn, metres);
      assert.equal(world.surfaceAt(x, z), metres <= lastRoadSample.raw ? SURFACE.ROAD : SURFACE.ROUGH,
        `raw surface ${metres} m from the mouth`);
      checkAccess(x, z, metres <= lastRoadSample.street ? SURFACE.ROAD : SURFACE.PATH);
    }
    // The cap can sit closer to the garage wall than the probe radius.
    // Check every interior station and halfway along the final 90 cm.
    for (const { x, z } of stations.slice(1, -1)) checkAccess(x, z, SURFACE.PATH);
    checkAccess(...along(end, approach, .45), SURFACE.PATH);
    const middle = along(mouth, turn, 5);
    checkAccess(...middle, SURFACE.PATH);
    assert.ok(!world.course.features.surveyedPavement.some(row => row.driveable && row.path &&
      pointInPolygon(...middle, row.poly)), 'no second strip under the joined drive');

    const boundary = margin => pavementPolygon(stations.map(({ x, z, nx, nz, width }) =>
      [-1, 1].map(side => [x + nx * side * (width / 2 + margin), z + nz * side * (width / 2 + margin)])));
    const outline = boundary(0);
    for (const [x, z] of outline) assert.equal(world.buildingAt(x, z), null, `paving edge at ${x},${z}`);
    for (const { x, z } of stations) assert.equal(world.buildingAt(x, z), null, `drive at ${x},${z}`);
    assert.ok(pointInPolygon(...b.entryWalk.path[0], outline), 'the walk starts on the apron');
    const walk = b.entryWalk.path;
    for (let i = 1; i < walk.length; i++) {
      const [x, z] = walk[i - 1], [u, v] = walk[i];
      checkAccess(x, z, SURFACE.PATH);
      checkAccess((x + u) / 2, (z + v) / 2, SURFACE.PATH);
    }
    assertClearance(walk.at(-1));
    assertClearance(b.door);

    const clear = boundary(.45); // paving-clear.js leaves 45 cm beside the strip
    for (const i of world.treesNear(...middle, 12)) {
      assert.ok(!pointInPolygon(world.trees[5 * i], world.trees[5 * i + 1], clear), 'trunk clearance');
    }
    for (const road of world.course.roads) for (const [x, z] of road.utilityPoles ?? []) {
      assert.ok(!pointInPolygon(x, z, clear), `pole at ${x},${z}`);
    }

    // Both garage openings are measured along the west wall, from vertex 1 to 2.
    assert.equal(world.buildingAt(...along(end, approach, -1.1))?.id, id, 'the final run faces its own house');
    const garage = b.fit.features.find(f => f.kind === 'garage-door');
    assert.equal(garage.face, id === 729 ? 'right' : 'front');
    const [, [x, z], [a, c]] = b.poly, last = stations.at(-1);
    const offset = (x + garage.u * (a - x) - last.x) * last.nx + (z + garage.u * (c - z) - last.z) * last.nz;
    assert.ok(Math.abs(offset) + garage.w / 2 <= last.width / 2, 'the apron spans the garage opening');
  });
}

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
