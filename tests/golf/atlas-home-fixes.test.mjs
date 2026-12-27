import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { encloseHome, enclosedHomeIds } from '../../public/golf/js/atlas-home-fixes.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/golf/data2/', null, async path => new Response(await readFile(new URL(path.replace('/golf/data2/', ''), data))));
const homes = enclosedHomeIds.map(id => world.course.buildings.find(b => b.id === id));

test('homes mapped with their porch stand on the wall behind it, facing the street', () => {
  assert.equal(homes.length, 19);
  for (const b of homes) {
    assert.ok(b, 'still in town');
    const out = ([x, z]) => x * Math.sin(b.front) - z * Math.cos(b.front), edge = Math.max(...b.poly.map(out));
    const openings = b.fit.features.filter(f => f.wallAt && !f.face && ['door', 'window'].includes(f.kind));
    // Two on Elm Street were rebuilt from photo 6207 on the cut outline: their openings sit on its walls, so their measured
    // roofs have to end there.
    const rebuilt = [28126706, 466345755].includes(b.id), roofs = b.fit.parts ?? [];
    assert.ok(rebuilt ? !openings.length && roofs.length >= 4 && roofs.every(p => Math.abs(p.angle - b.front) < .001) : openings.length >= 2, String(b.id));
    const wall = Math.max(...rebuilt ? roofs.map(p => out(p.c) + p.w / 2) : openings.map(f => out(f.wallAt)));
    assert.ok(Math.abs(edge - wall) < .1, b.id + ' front wall');
    const turn = b.door[2] + Math.PI - b.front;
    assert.ok(Math.cos(turn) > .999, b.id + ' faces its door');
    assert.equal(encloseHome(b).poly, b.poly, b.id + ' is only cut once');
  }
});

test('no photo-matched home loses a door or window from its walls', () => {
  const lost = [];
  for (const b of world.course.buildings) {
    if (b.style?.source !== 'seen' || !b.fit?.features?.length) continue;
    const { warnings = [] } = buildBuilding(new GeoBuffer(), b, { ground: (x, z) => world.heightAt(x, z), lod: 'near', yardWorld: world });
    if (warnings.some(w => /^(door|window|wall-light) .*(off the face|unknown kind)/.test(w))) lost.push(b.id + ': ' + warnings.join('; '));
  }
  assert.deepEqual(lost, []);
});
