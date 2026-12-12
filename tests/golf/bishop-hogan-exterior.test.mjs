import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { BISHOP_HOGAN, edgeFrame, isBishopHogan } from '../../public/golf/js/bishop-hogan-exterior.js';

import { loadWorld } from '../../public/golf/js/world.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadWorld(root.href, null, async url => new Response(await readFile(new URL(url))));
const school = world.course.buildings.find(b => b.id === 924);
const ground = (x,z) => world.heightAt(x,z);

test('Bishop Hogan uses the photographed school footprint (924) and matches its roof heights', () => {
  assert.ok(isBishopHogan(school));
  const poly = school.poly.map(String);
  for (const ring of [BISHOP_HOGAN.gym, BISHOP_HOGAN.north, BISHOP_HOGAN.wing]) {
    const shared = ring.filter(p => poly.includes(String(p))).length;
    assert.ok(shared >= 3, 'masses reuse surveyed footprint vertices');
  }
  const parts = school.roofParts.map(p => p.eave).sort();
  assert.deepEqual([BISHOP_HOGAN.low, BISHOP_HOGAN.high], parts);
});

test('Bishop Hogan builds a stable silhouette with richer near detail', () => {
  const far = buildBuilding(new GeoBuffer(), school, { ground, lod: 'far' });
  const buffer = new GeoBuffer();
  const near = buildBuilding(buffer, school, { ground });
  assert.deepEqual(near.warnings, []);
  assert.ok(near.triangles > far.triangles * 3);
  assert.ok(near.triangles < 6000, `near budget ${near.triangles}`);
  assert.ok(far.triangles < 400, `far budget ${far.triangles}`);
  assert.ok(buffer.mat.includes(MAT.GLASS));
  assert.equal(near.ridge, far.ridge);
  assert.ok(Math.abs(near.ridge - 5.8) < 1e-9);
  assert.ok(near.bounds.every(Number.isFinite));
});

test('elevation frames follow skewed footprint edges so trim neither floats nor buries', () => {
  const a = [442.8, 1181.3], b = [403.4, 1181.8];
  const P = edgeFrame(a, b, [0, 1]);
  const half = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2;
  for (const u of [-half, half]) {
    const [x, , z] = P(u, 0, 0);
    const end = [a, b].find(p => Math.hypot(p[0] - x, p[1] - z) < 1e-6);
    assert.ok(end, 'frame ends land on the edge vertices');
  }
  const [, , zOut] = P(0, 0, .1);
  assert.ok(zOut > 1181.55, 'positive depth faces the street');
});
