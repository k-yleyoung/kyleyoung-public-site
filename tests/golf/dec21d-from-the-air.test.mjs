// Buildings no street photo shows: their roofs are read from the shipped imagery and LiDAR (dec21d-from-the-air.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const data = new URL('../../public/golf/data2/', import.meta.url);
const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { STREET_VIEW_PASSES } = await import('../../public/golf/js/street-view-blocks.js');
const { dec21dAirPass: pass } = await import('../../public/golf/js/dec21d-from-the-air.js');
const { dec21dHiddenPass: hidden } = await import('../../public/golf/js/dec21d-hidden-photo-homes.js');
const { grainElevatorIds } = await import('../../public/golf/js/dec21d-grain-elevator.js');
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const live = new Map(w.course.buildings.map(b => [b.id, b])), far = new Set(pass.farIds);
const ground = (x, z) => w.heightAt(x, z);
const mine = [...new Set([...pass.airIds, ...pass.farIds])];

test('every row reaches the city, marked as taken from the air or as seen in the distance', () => {
  assert.equal(new Set(pass.airIds).size, pass.airIds.length);
  for (const id of mine) {
    const b = live.get(id);
    assert.ok(b, id + ' is in the loaded city');
    if (far.has(id)) {
      assert.equal(b.style.source, 'seen', String(id));
      const { camera, views, distance } = b.style.photoReference;
      assert.ok(views.every(n => Number.isInteger(n) && n > 0 && n < 7000), String(id));
      assert.ok(Math.abs(Math.min(...b.poly.map(([x, z]) => Math.hypot(x - camera[0], z - camera[1]))) - distance) < 15, String(id));
    } else {
      assert.match(b.aerial?.imagery ?? '', /^(MSDIS 2023|NAIP 2024)$/, String(id));
      assert.notEqual(b.style.source, 'seen', id + ' is not passed off as photographed');
      // neighbour-style.js deals no walls to open pavilions and carports: they have none
      if (!['pavilion', 'carport'].includes(b.kind)) assert.ok(b.fit || b.likely, id + ' takes its walls from matched neighbours');
    }
    for (const k of ['wallColour', 'roofColour', 'trim']) if (b.style[k] != null) assert.match(b.style[k], /^#[0-9a-f]{6}$/, id + ' ' + k);
    assert.equal(pass.fit(live.get([...far][0])), live.get([...far][0]));
  }
});

test('an open shelter stands on posts, not on air', () => {
  const open = mine.map(id => live.get(id)).filter(b => b.kind === 'pavilion');
  assert.ok(open.length > 5);
  for (const b of open) assert.ok(b.coverPosts?.length >= 4, String(b.id));
});

test('the doors and windows a distant photo shows replace the guessed ones', () => {
  const b = live.get(799061536), doors = b.fit.features.filter(f => f.kind === 'garage-door');
  assert.equal(doors.length, 8, 'the row of eight doors of the brick garage');
  assert.deepEqual(b.style.photoReference.views, [1530]);
});

test('lots the imagery shows empty are cleared', () => {
  const vacated = new Set(w.course.vacatedLots.map(l => l.id));
  for (const id of pass.goneIds) { assert.ok(!live.has(id), String(id)); assert.ok(vacated.has(id), String(id)); }
});

test('a street photo takes the place of a row, and a row only fits the outline it was measured for', () => {
  const order = STREET_VIEW_PASSES.indexOf(pass);
  assert.ok(STREET_VIEW_PASSES.every((p, i) => !p.homeIds || !p.lightIds || p.name === pass.name || i < order || i === STREET_VIEW_PASSES.length - 1));
  const id = pass.airIds.find(id => !far.has(id)), b = live.get(id);
  const photographed = { ...b, style: { ...b.style, source: 'seen' } };
  assert.equal(pass.fit(photographed), photographed);
  const elsewhere = { ...b, poly: b.poly.map(([x, z]) => [x + 9, z]) };
  assert.equal(pass.fit(elsewhere), elsewhere);
});

test('buildings a neighbour\'s photo shows from behind are matched to that photo', () => {
  for (const id of [...hidden.homeIds, ...hidden.lightIds]) {
    const b = live.get(id);
    assert.ok(b, id + ' is in the loaded city');
    assert.equal(b.style.source, 'seen', String(id));
    assert.ok(hidden.homeIds.includes(id) ? b.fit?.streetReference : b.style.photoReference, id + ' was fitted by this pass');
  }
  for (const id of hidden.goneIds) assert.ok(!live.has(id), String(id));
});

test('the grain elevator stands as bins and silos where the map has garages', () => {
  let top = 0;
  for (const id of grainElevatorIds) {
    const b = live.get(id), mesh = new GeoBuffer();
    assert.equal(b?.industrialSite?.district, 'street-view', String(id));
    buildBuilding(mesh, b, { ground, lod: 'near', yardWorld: w });
    for (let i = 0; i < mesh.pos.length; i += 3) top = Math.max(top, mesh.pos[i + 1] - ground(mesh.pos[i], mesh.pos[i + 2]));
  }
  assert.ok(top > 30 && top < 45, `${top} m`);
});

test('meshes build without warnings inside the triangle budgets', () => {
  for (const id of [...mine, ...hidden.homeIds, ...grainElevatorIds]) {
    const b = live.get(id), big = !['house', 'garage', 'shed', 'carport'].includes(b.kind);
    for (const [lod, limit] of [['near', big ? 2500 : 1500], ['far', big ? 120 : 60]]) {
      const mesh = new GeoBuffer(), built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], `${id} ${lod}`);
      assert.ok(mesh.pos.every(Number.isFinite), String(id));
      assert.ok(built.triangles > 0 && built.triangles <= limit, `${id} ${b.kind} ${lod} ${built.triangles}`);
    }
  }
});
