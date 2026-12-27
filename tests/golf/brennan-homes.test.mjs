import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { fitBrennanHomes } from '../../public/golf/js/brennan-homes.js';
import { GeoBuffer, buildBuilding, MAT } from '../../public/golf/js/houses.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { pavementStations } from '../../public/golf/js/pavement.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { assertSameDrive } from './carried-drive.mjs';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const before = JSON.parse(await readFile(new URL('course.json', data))).buildings;
const home = id => world.course.buildings.find(b => b.id === id);
const ground = (x, z) => world.heightAt(x, z);
const homes = [[225, 3253], [235, 3252], [243, 3296], [244, 273], [246, 3303], [247, 3302],
  [250, 3254], [256, 3295], [257, 3259], [259, 3304], [267, 3263]];

test('the Brennan and Country Club references retain measured lots, doors and entry walks', () => {
  for (const [id, view] of homes) {
    const b = home(id), source = before.find(v => v.id === id);
    const { views, camera: [x, z] } = b.fit.streetReference;
    assert.ok(views.includes(view));
    assert.ok(b.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39));
    for (const key of ['poly', 'front', 'door', 'roofParts', 'entryWalk'])
      assert.deepEqual(b[key], source[key], id + ' ' + key);
    if (id !== 244 && id !== 246) assertSameDrive(b.driveway, source.driveway, `${id} driveway`);
    assert.deepEqual(b.driveway.path.at(-1), source.driveway.path.at(-1));
    const stale = { ...source, poly: [[12, 7], ...source.poly.slice(1)] };
    const course = { buildings: [stale, b] };
    fitBrennanHomes(course);
    assert.equal(course.buildings[0], stale);
    assert.equal(course.buildings[1], b);
  }
});

test('the garage eaves, gable windows and braced porch fit without clipping or exceeding either mesh budget', () => {
  for (const [id] of homes) {
    const b = home(id), mesh = new GeoBuffer();
    const near = buildBuilding(mesh, b, { ground, yardWorld: world });
    const far = buildBuilding(new GeoBuffer(), b, { ground, yardWorld: world, lod: 'far' });
    assert.deepEqual(near.warnings, [], String(id));
    assert.deepEqual(far.warnings, [], String(id));
    assert.ok(near.triangles <= 1500 && far.triangles <= 60, String(id));
    assert.ok(mesh.mat.includes(MAT.GLASS));
    for (const key of ['pos', 'nrm', 'uv', 'col']) assert.ok(mesh[key].every(Number.isFinite));
    if (id === 235) {
      assert.ok(near.faces.front.walls.some(w => w.u0 < .66 && w.u1 > .85 && w.top >= 4.12));
      assert.ok(near.faces.front.walls.some(w => w.u1 < .56 && w.top < 3));
    }
  }
  assert.equal(home(247).fit.parts[0].type, 'hip');
  assert.ok(home(247).fit.features.some(f => f.kind === 'porch' && f.columns === 3 && f.braces));
  const end = home(259).fit.features.filter(f => f.face === 'left' && f.kind === 'window');
  assert.equal(end.length, 1);
  assert.equal(end[0].gable, true);
});

test('the drive tracks, fences and condenser stay clear of trunks and one another', () => {
  assert.equal(world.streetSurfaceAt(-208.1, -373.41), SURFACE.PATH);
  let panels = 0;
  for (const [id] of homes) {
    const b = home(id), stations = pavementStations(b.driveway, 1.6);
    assert.ok(stations.length > 4);
    for (const { x, z, width, along } of stations) {
      assert.equal(world.treesNear(x, z, width / 2 + .25).length, 0, String(id));
      if (along > 1 && along < stations.at(-1).along - 1)
        assert.equal(world.streetSurfaceAt(x, z), SURFACE.PATH, String(id));
    }
    for (const feature of b.fit.features) {
      if (!['board-fence', 'yard-ac'].includes(feature.kind)) continue;
      if (feature.kind === 'board-fence') panels++;
      const [[x, z], [u, v]] = feature.path ?? [feature.c, feature.c];
      for (let step = 1; step < 40; step++) {
        const a = x + (u - x) * step / 40, c = z + (v - z) * step / 40;
        assert.equal(world.streetSurfaceAt(a, c), SURFACE.ROUGH);
        assert.equal(world.treesNear(a, c, .43).length, 0);
      }
    }
  }
  assert.equal(panels, 6);
});
