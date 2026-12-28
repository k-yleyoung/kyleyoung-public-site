import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { AVATAR, worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { streetEdge } from '../../public/golf/js/drive-direction.js';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { buildingPavements } from '../../public/golf/js/pavement.js';
import { pavingSurvey, stripPolygon } from '../../public/golf/js/paving-survey.js';
import { walnutPhotoFit } from '../../public/golf/js/walnut-photo-fits.js';
import { withResidentialPhotoFits } from '../../public/golf/js/residential-photo-fits.js';
import { loadCityWorld, pointInPolygon } from '../../public/golf/js/world.js';
import { assertSameDrive } from './carried-drive.mjs';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const original = JSON.parse(await readFile(new URL('course.json', data)));
const { course } = world;
const ground = (x, z) => world.heightAt(x, z);
const homes = [789, 807, 809, 820, 836, 845, 861, 873, 876, 885, 890, 897, 900, 911, 915, 936, 950, 952, 962, 965];
// Trace 1102 in tools/golf/paving/photo-fronts.mjs. The paving pass takes
// one 30 cm step back along the trace and keeps the street end fixed.
const walk950 = {
  source: 'paving-survey', material: 'concrete', widths: [1.5, 1.5],
  path: [[-43.3, 1207.3], [-35.09925537667853, 1207.8788760910581]],
};
// Corners of the survey that give way to the photos. It draws 900, 915 and 962 with their porches as part of the
// house (1071, 1076 and 1089 show the wall set back behind the porch), and 809 with a vehicle on the drive as a wing
// (1057 and 1058 show the garage door in line with the house, so its drive runs on to that door).
const movedCorners = {
  809: [[-32.2, 994.8], [-32.3, 997.9]],
  900: [[-61.1, 1143.5]],
  915: [[-63.4, 1160.6], [-63.2, 1155.5]],
  962: [[-13.2, 1219.6], [-30.8, 1229.4], [-13.1, 1229.3]],
};
const rawHouse = id => original.buildings.find(b => b.id === id);
const house = id => course.buildings.find(b => b.id === id);
const mesh = (id, lod = 'near') => {
  const buf = new GeoBuffer();
  const report = buildBuilding(buf, house(id), { ground, lod });
  assert.deepEqual(report.warnings, [], String(id));
  return buf;
};

test('Walnut fitting preserves the registered entrances before the paving survey', () => {
  assert.equal(new Set(homes).size, 20);
  assert.equal(homes.filter(id => rawHouse(id).entryWalk).length, 14);
  for (const id of homes) {
    const raw = rawHouse(id);
    const input = structuredClone(raw);
    const fitted = walnutPhotoFit(input);
    assert.notEqual(fitted, input, id + ' fit applied');
    assert.deepEqual(input, raw, id + ' untouched input');
    for (const key of ['door', 'entryWalk', 'entryWalks', 'driveways']) {
      assert.deepEqual(fitted[key], raw[key], id + ' fitted ' + key);
    }
    if (id === 809) assertSameDrive(house(id).driveway, fitted.driveway, '809 keeps the fitted garage end');
    else assert.deepEqual(fitted.driveway, raw.driveway, id + ' fitted driveway');
    assert.deepEqual(fitted.poly, house(id).poly, id + ' footprint after paving');
  }
});

test('twenty Walnut facades preserve the source footprints, surveyed paths and playable entries', () => {
  const cameras = new Set();
  for (const id of homes) {
    const b = house(id);
    const raw = rawHouse(id);
    const { street, camera: [x, z], views } = b.fit.streetReference;
    cameras.add([x, z].join('/'));
    assert.equal(street, 'Walnut');
    assert.ok(views.length && views.every(n => n === 926 || n === 927 || n === 1102 || (n >= 1054 && n <= 1089)));
    assert.ok(b.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39));
    assert.equal(b.style.source, 'seen');
    for (const key of ['front', 'poly', 'height', 'ridge', 'roofParts', 'door']) {
      if (key === 'poly' && id in movedCorners) continue;
      assert.deepEqual(b[key], raw[key], id + ' ' + key);
    }
    assert.deepEqual(b.entryWalk, id === 950 ? walk950 : raw.entryWalk, id + ' entryWalk');
    if (id in movedCorners) {
      // Every other surveyed corner stays where it is, and the house stays on its surveyed ground.
      const kept = raw.poly.filter(p => !movedCorners[id].some(q => q[0] === p[0] && q[1] === p[1]));
      assert.deepEqual(b.poly.filter(p => kept.some(q => q[0] === p[0] && q[1] === p[1])), kept, id + ' kept corners');
      for (const k of [0, 1]) for (const p of b.poly) {
        assert.ok(p[k] > Math.min(...raw.poly.map(q => q[k])) - .15 && p[k] < Math.max(...raw.poly.map(q => q[k])) + .15, id + ' plot');
      }
    }
    if (id === 809) {
      assertSameDrive({ path: b.driveway.path.slice(0, 3) }, { path: raw.driveway.path.slice(0, 3) }, '809 keeps its way to the street');
    } else if (id === 950) {
      assert.equal(raw.driveway, undefined);
      // The paving survey carries the drive 15 cm toward the curb along its own line.
      const start = [-43.5, 1199.8], end = [-27.2, 1199.4];
      const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
      const curb = start.map((v, i) => v + (v - end[i]) * .15 / length);
      const { tracks: { from, ...tracks }, ...drive } = b.driveway;
      assert.deepEqual(drive, {
        source: 'paving-survey', material: 'concrete', widths: [2.6, 2.6],
        path: [curb, end],
      });
      assert.deepEqual(tracks, { photo: 1102, gap: .75 });
      // Project the mark in drive-tracks.js onto this drive to check where the slab splits.
      const [[x0, z0], [x1, z1]] = drive.path;
      const dx = x1 - x0, dz = z1 - z0;
      const expected = ((-38.3 - x0) * dx + (1199.7 - z0) * dz) / Math.hypot(dx, dz);
      assert.ok(Math.abs(from - expected) < 1e-9, '950 start of wheel tracks');
    } else if (raw.driveway) {
      assertSameDrive(b.driveway, raw.driveway, id);
      if (![820, 897, 962].includes(id)) assert.deepEqual(b.driveway, raw.driveway, id + ' driveway');
    } else assert.equal(b.driveway, raw.driveway, id);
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

test('950 receives exactly one measured front walk from the paving survey', () => {
  const raw = rawHouse(950), b = house(950);
  assert.equal(raw.entryWalk, undefined);
  assert.equal(raw.entryWalks, undefined);
  assert.equal(b.entryWalks, undefined);
  assert.ok(b.fit.streetReference.views.includes(1102));
  const traces = pavingSurvey().filter(row => row.id === 950 && row.kind === 'w');
  assert.equal(traces.length, 1);
  const [trace] = traces;
  assert.deepEqual(trace.path, [[-43.3, 1207.3], [-34.8, 1207.9]]);
  assert.deepEqual(trace.widths, walk950.widths);
  assert.equal(trace.material, walk950.material);
  const walks = buildingPavements(b).filter(([use]) => use === 'entry-walk');
  assert.deepEqual(walks.map(([, spec]) => spec), [walk950]);
  const [street, end] = b.entryWalk.path;
  const wall = trace.path[1];
  assert.deepEqual(street, trace.path[0]);
  assert.equal(world.buildingAt(wall[0] + .01, wall[1])?.id, 950, 'trace reaches the front wall');
  assert.ok(Math.abs(Math.hypot(end[0] - wall[0], end[1] - wall[1]) - .3) < 1e-9, 'setback from trace endpoint');
});

test('950 has a clear paved route from the Walnut curb to the registered door', () => {
  const { door: [x, z], entryWalk: { path, widths } } = house(950);
  const [street, end] = path;
  const strip = stripPolygon(path, widths);
  const edge = streetEdge(course.roads.filter(r => r.id === 199051757));
  const env = worldEnv(world);
  // The trace is in decimetres. Its street end meets the adjusted curb to half a unit.
  assert.ok(Math.abs(edge(street)) < .05, 'street end at the Walnut curb');
  assert.ok(pointInPolygon(x, z, strip), 'door inside the walk');
  assert.ok(Math.hypot(x - end[0], z - end[1]) < .6, 'walk ends at the entrance');
  assert.equal(world.streetSurfaceAt(x, z), SURFACE.PATH, 'paved at the door');
  assert.equal(env.blocked(x, z, AVATAR.radius), false, 'room to stand at the door');

  const dx = end[0] - street[0], dz = end[1] - street[1];
  const length = Math.hypot(dx, dz);
  const at = metres => [street[0] + dx * metres / length, street[1] + dz * metres / length];
  // The first road cell extends onto the strip. Across the verge the walk itself supplies the paving.
  for (const d of [0, .25, .375, 1.5]) {
    const p = at(d);
    assert.equal(world.surfaceAt(...p), d <= .25 ? SURFACE.ROAD : SURFACE.ROUGH, 'ground at ' + d);
    assert.equal(world.streetSurfaceAt(...p), d <= .25 ? SURFACE.ROAD : SURFACE.PATH, 'traction at ' + d);
  }
  // Station 32 clears the smaller probe. The avatar must turn toward the door at 31.
  const steps = Math.ceil(length / .25), turn = 31;
  assert.equal(steps, 33, '34 stations including both ends');
  assert.equal(AVATAR.radius, .35);
  for (let i = 0; i <= steps; i++) {
    const p = at(length * i / steps);
    const note = '950 walk station ' + i;
    assert.equal(world.buildingAt(...p), null, note);
    assert.equal(env.blocked(...p, .32), i === steps, note + ' at 32 cm');
    assert.equal(env.blocked(...p, AVATAR.radius), i > turn, note + ' at avatar radius');
    if (i < steps) assert.equal(world.streetSurfaceAt(...p), i < 2 ? SURFACE.ROAD : SURFACE.PATH, note);
  }

  const [tx, tz] = at(length * turn / steps);
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const p = [tx + (x - tx) * t, tz + (z - tz) * t];
    const note = '950 from station 31 to the door, sample ' + i;
    assert.ok(pointInPolygon(...p, strip), note);
    assert.equal(world.streetSurfaceAt(...p), SURFACE.PATH, note);
    assert.equal(env.blocked(...p, AVATAR.radius), false, note);
  }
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
