import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { locustFit, locustPeaks, locustTrees } from '../../public/golf/js/locust-row.js';
import { LOCUST_SURVEY } from '../../public/golf/js/washington-district.js';
import { GeoBuffer, MAT, buildBuilding, buildSigns } from '../../public/golf/js/houses.js';
import { SURFACE } from '../../public/golf/js/config.js';
const root = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(root.href, null, async (url) => new Response(readFileSync(new URL(url))));
// The west Webster pair has its own budget in webster-brick.test.mjs.
const sites = world.course.buildings.filter((b) => b.locustRow && !b.locustRow.key.startsWith('webster'));
function render(b, lod = 'near') {
  const buf = new GeoBuffer(),
    result = buildBuilding(buf, b, { ground: world.heightAt.bind(world), lod });
  for (const source of [buf.pos, buf.uv, buf.nrm, buf.col, buf.mat, result.bounds])
    assert.ok(source.every(Number.isFinite), b.locustRow.key);
  return { buf, ...result };
}
test('twenty Locust storefronts use surveyed commercial walls instead of residential roofs', () => {
  assert.equal(sites.length, 20);
  let near = 0,
    far = 0;
  for (const b of sites) {
    const a = render(b),
      d = render(b, 'far');
    near += a.triangles;
    far += d.triangles;
    assert.equal(b.kind, 'commercial');
    assert.equal(b.roof, 'flat');
    assert.ok(a.triangles > d.triangles, b.locustRow.key);
    assert.equal(d.signs.length, 0);
    assert.ok(a.buf.mat.includes(MAT.GLASS), b.locustRow.key);
    assert.ok(a.signs.every((s) => s.corners.flat().every(Number.isFinite)));
    assert.equal(locustFit(b), undefined);
    const raw = { ...b, locustRow: null, frontage: null };
    assert.ok(locustFit(raw));
    for (const change of [
      { poly: b.poly.map(([x, z]) => [x + 1, z]) },
      { name: 'Other tenant' },
      { door: b.poly[0] },
      { fit: {} },
    ])
      assert.equal(locustFit({ ...raw, ...change }), undefined);
  }
  assert.ok(near < 27000 && far < 850, [near, far].join('/'));
});
test('Webster and Locust corner, framed by its bank pediment, has its cast lettering, and four original wall illustrations are in the lettering atlas', () => {
  const bank = render(sites.find((b) => b.id === 396332311));
  assert.ok(bank.ridge > 11.41);
  // The date stone in photo 2174 reads 1887 / FIRST / National / BANK.
  for (const word of ['1887', 'FIRST', 'National', 'BANK']) assert.ok(bank.signs.some((s) => s.text === word), word);
  const signs = sites.flatMap((b) => render(b).signs);
  const paintings = signs.filter((s) => s.mural);
  // Locomotive (2179, 5874), Milbank Mills, Palace of Fashion and the trolley depot on Krystal's north wall (2182, 5873).
  assert.equal(paintings.length, 4);
  // Milbank Mills scene on the plaza side of the cream shop (photo 5073).
  assert.ok(paintings.find((s) => s.text === 'MILBANK MILLS').corners.every(([x]) => x > 217.9 && x < 218.2));
  assert.ok(paintings.find((s) => s.text === 'PALACE OF FASHION').corners.every(([x]) => x > 234.6 && x < 234.8));
  const ctx = new Proxy({ measureText: (t) => ({ width: t.length * 12 }) }, { get: (o, k) => o[k] ?? (() => {}) });
  const mesh = buildSigns(signs, (width, height) => ({ width, height, getContext: () => ctx }));
  assert.ok(mesh);
});
test('Locust frontage lamps and trees stay off the carriageway and clear of buildings', () => {
  const props = LOCUST_SURVEY.flatMap((s) => s.props);
  // Photos 5606, 2178, 5873, 5872 and 5822 show no lamp at (253.9, 1627.2), (252, 1578.5), (236.8, 1605.4), (253.9, 1599.9)
  // and (214, 1634.5), where five more once stood.
  assert.equal(props.filter((p) => p.type === 'light').length, 7);
  for (const row of props) {
    // A street that lies or ends elsewhere than on the road map takes its lamps along (roadside-posts.js).
    const p = world.course.surveyedStreetProps.find((q) => q.type === row.type && Math.hypot(q.x - row.x, q.z - row.z) < 1.6);
    assert.ok(p, `${row.x},${row.z}`);
    assert.equal(world.streetSurfaceAt(p.x, p.z), SURFACE.PATH);
    assert.equal(world.buildingAt(p.x, p.z), null);
  }
  for (const [x, z] of locustPeaks) assert.equal(world.treesNear(x, z, 0.15).length, 0);
  for (const [x, z] of locustTrees) {
    assert.equal(world.treesNear(x, z, 0.15).length, 1);
    assert.equal(world.streetSurfaceAt(x, z), SURFACE.PATH);
  }
});
