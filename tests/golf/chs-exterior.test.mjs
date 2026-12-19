import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { buildBuilding, buildSigns, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { loadWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const read = async path => new Response(await readFile(new URL(path.slice(3), data)));
const world = await loadWorld('/d/', null, read, undefined, undefined, undefined, NORTH_CHILLICOTHE);
const school = world.course.buildings.find(b => b.campusExterior === 'high school');
const ground = (x, z) => world.heightAt(x, z);
const buf = new GeoBuffer();
const near = buildBuilding(buf, school, { ground });

test('CHS public lettering shares the sign atlas and stays off the unmarked road-facing gable', () => {
  const far = buildBuilding(new GeoBuffer(), school, { ground, lod: 'far' });
  assert.equal(near.ridge, far.ridge);
  assert.ok(near.triangles < 1250 && far.triangles < near.triangles);
  assert.equal(far.signs.length, 0);
  assert.ok(near.signs.every(sign => sign.corners.flat().every(Number.isFinite)));
  assert.ok(!near.signs.some(sign => sign.text === 'HOME OF THE HORNETS'));
  const ink = [];
  const ctx = new Proxy({
    measureText: text => ({ width: text.length * 12 }),
    fillText(text, x, y) { ink.push({ text, y, color: this.fillStyle }); },
  }, { get: (target, key) => target[key] ?? (() => {}) });
  const mesh = buildSigns(near.signs, (width, height) => ({ width, height, getContext: () => ctx }));
  for (const label of ['Chillicothe', 'HIGH SCHOOL']) {
    const layers = ink.filter(row => row.text === label);
    assert.equal(layers.length, 2);
    assert.ok(layers[0].y > layers[1].y && layers[0].color !== layers[1].color);
  }
  assert.equal(mesh.geometry.getAttribute('uv').count, 4 * near.signs.length);
  mesh.geometry.dispose();
  mesh.material.map.dispose();
  mesh.material.dispose();
});

test('glazing follows the surveyed oblique wall planes instead of drifting inside the masonry', () => {
  let checked = 0;
  for (const edge of [4, 6, 7, 24]) {
    const [x, z] = school.poly[edge], [bx, bz] = school.poly[edge + 1];
    const width = Math.hypot(bx - x, bz - z), nx = -(bz - z) / width, nz = (bx - x) / width;
    const offsets = [];
    for (let i = 0; i < buf.mat.length; i++) {
      if (buf.mat[i] !== MAT.GLASS) continue;
      const dx = buf.pos[3 * i] - x, dz = buf.pos[3 * i + 2] - z;
      const u = dx * nz - dz * nx, depth = dx * nx + dz * nz;
      if (u >= 0 && u <= width && Math.abs(depth) < 1) offsets.push(depth);
    }
    assert.ok(offsets.length && Math.min(...offsets) > .01 && Math.max(...offsets) < .18);
    assert.ok(Math.max(...offsets) - Math.min(...offsets) < 1e-6);
    checked += offsets.length;
  }
  assert.ok(checked > 250);
});
