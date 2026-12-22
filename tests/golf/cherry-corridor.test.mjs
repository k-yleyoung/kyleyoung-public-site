import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { fitCherryBlock } from '../../public/golf/js/cherry-corridor.js';
import { collisionBuildings } from '../../public/golf/js/simpson-pavilions.js';
import { loadCityWorld, pointInPolygon } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async (path) => new Response(await readFile(new URL(path.slice(3), data))));
const ground = world.heightAt.bind(world);
const blocks = world.course.buildings.filter((b) => b.cherryBlock);
const byKey = (key) => blocks.find((b) => b.cherryBlock.key === key);
function draw(b, lod = 'near') {
  const buf = new GeoBuffer();
  const result = buildBuilding(buf, b, { ground, lod });
  for (const key of ['pos', 'nrm', 'uv', 'col', 'mat']) assert.ok(buf[key].every(Number.isFinite), b.id + ' ' + key);
  assert.ok(buf.idx.every((i) => i >= 0 && i < buf.mat.length));
  assert.equal(buf.triangles, result.triangles);
  return { buf, ...result };
}

test('Cherry corridor retains its hand-fitted elevations after the city atlas is assembled', (t) => {
  // The other three sites of the eight have photo fits instead of the corridor renderer: the Polk Street "shed" 55682955 is the
  // open canopy on one row of posts that 1103 and 1101 show, "garage" 689638780 is Lindley Funeral Home (photo 5424), and the steel
  // "warehouse" 543097480 is Community Press, a cream block building with a mural on its side (6083, 5173 and 6216, Jun 2026).
  assert.equal(blocks.length, 5);
  const press = world.course.buildings.find((b) => b.id === 543097480),
    printed = draw(press);
  assert.equal(byKey('warehouse'), undefined);
  assert.equal(press.industrialSite?.model, 'community-press');
  assert.ok(printed.signs.some((s) => /Greetings from Chillicothe/.test(s.text)) && printed.signs.some((s) => /COMMUNITY PRESS/.test(s.text)));
  assert.ok(printed.triangles < 1500 && draw(press, 'far').triangles <= 120);
  assert.match(world.course.buildings.find((b) => b.id === 689638780)?.fit?.streetReference?.street ?? '', /North Washington/);
  assert.equal(byKey('shed'), undefined);
  assert.equal(byKey('garage'), undefined);
  assert.equal(world.course.buildings.find((b) => b.id === 55682955)?.kind, 'carport');
  let near = 0,
    far = 0;
  for (const b of blocks) {
    const large = draw(b),
      small = draw(b, 'far');
    assert.ok(large.triangles > small.triangles);
    assert.equal(small.signs.length, 0);
    near += large.triangles;
    far += small.triangles;
    assert.ok(large.bounds.every(Number.isFinite));
    assert.ok(small.buf.nrm.some((v, i) => i % 3 === 1 && v > 0.8));
    assert.ok(!fitCherryBlock({ ...b, venueKey: 'bakery' }));
    assert.ok(!fitCherryBlock({ ...b, poly: b.poly.map(([x, z]) => [x + 150, z]) }));
  }
  t.diagnostic('near ' + near + ', distant ' + far + ' triangles');
  assert.ok(near < 6500 && far < 1600);
  assert.ok(draw(byKey('workshop')).buf.mat.includes(MAT.METALROOF));
  assert.ok(draw(byKey('bungalow')).buf.mat.includes(MAT.SHINGLE));
  assert.ok(draw(byKey('accounts')).buf.mat.includes(MAT.LEAF));
});

test('the funeral home shows its street front and, behind, the three garage bays in cream steel', () => {
  const home = world.course.buildings.find((b) => b.id === 689638780);
  assert.deepEqual(home.fit.streetReference.views, [5424, 1108]);
  assert.equal(home.style.wall, 'metal');
  const bays = home.fit.features.filter((f) => f.kind === 'garage-door');
  assert.deepEqual(bays.map((f) => [f.face, f.w, f.openDepth > 0]), [['back', 6.48, false], ['back', 4.82, true], ['back', 2.84, false]]);
  const near = draw(home);
  assert.deepEqual(near.warnings, []);
  assert.ok(near.triangles <= 2500 && draw(home, 'far').triangles <= 120);
  // The doors are drawn on the wall that faces Cherry Street, and the open bay runs back into the building.
  const { pos, mat } = near.buf, west = Math.min(...home.poly.map(([x]) => x));
  const doors = mat.flatMap((m, i) => (m === MAT.GARAGE ? [pos[i * 3]] : []));
  assert.ok(doors.length >= 8 && doors.every((x) => Math.abs(x - west) < 0.6), `${doors.length} door corners`);
  const lettering = near.signs.map((s) => s.text).join(' ');
  assert.match(lettering, /Lindley/);
});

test('Sutton and the cleaners show both entrances and the office board reads from both directions', () => {
  const labels = (b) => draw(b).signs.map((s) => s.text);
  const dentistry = labels(byKey('dentistry'));
  for (const text of ['SUTTON DENTISTRY', 'Entrance', 'Scissors']) assert.ok(dentistry.includes(text));
  const cleaners = labels(world.course.buildings.find((b) => b.id === 743911827));
  assert.equal(cleaners.filter((s) => s === 'East Hills').length, 2);
  assert.equal(labels(byKey('accounts')).filter((s) => s === 'TRIPLE H').length, 2);
});

test('Webster teller lanes have overhead cover, clear paved approaches and solid islands', () => {
  const bank = byKey('bank');
  const solid = collisionBuildings([bank]);
  assert.equal(solid.length, 3);
  for (const z of [1657, 1666, 1671.3]) assert.ok(solid.some((s) => pointInPolygon(80, z, s.poly)));
  for (const z of [1663, 1668.7])
    for (let x = 65; x < 91; x++) {
      assert.equal(world.streetSurfaceAt(x, z), SURFACE.PATH);
      assert.equal(world.buildingAt(x, z), null);
      assert.equal(world.treesNear(x, z, 1.3).length, 0);
      if (x >= 74 && x <= 86) assert.equal(world.buildingAt(x, z, true)?.id, bank.id);
      assert.ok(!solid.some((s) => pointInPolygon(x, z, s.poly)));
    }
});

test('Cherry sidewalks, forecourts and the Calhoun corner have no false trees across the paving', () => {
  for (const [x, z] of [
    [66, 1338],
    [54, 1326.8],
    [64, 1440],
    [67, 1481],
    [38.5, 1567],
    [29, 1555],
  ]) {
    assert.equal(world.streetSurfaceAt(x, z), SURFACE.PATH);
    assert.equal(world.buildingAt(x, z), null);
    assert.equal(world.treesNear(x, z, 1).length, 0);
  }
});
