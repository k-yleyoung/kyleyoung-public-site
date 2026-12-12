import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { locustFit } from '../../public/golf/js/locust-row.js';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
const root = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(root.href, null, async (url) => new Response(readFileSync(new URL(url))));
const ids = [617705753, 984417914];
const pair = ids.map((id) => world.course.buildings.find((b) => b.id === id));
function render(b, lod = 'near') {
  const buf = new GeoBuffer(),
    result = buildBuilding(buf, b, { ground: world.heightAt.bind(world), lod });
  for (const source of [buf.pos, buf.uv, buf.nrm, buf.col, buf.mat, result.bounds])
    assert.ok(source.every(Number.isFinite), String(b.id));
  return { buf, ...result };
}
test('west Webster pair beside the art court renders as red brick commercial blocks', () => {
  let near = 0;
  for (const b of pair) {
    assert.ok(b?.locustRow, String(b?.id));
    assert.equal(b.kind, 'commercial');
    assert.equal(b.roof, 'flat');
    assert.equal(b.storeys, 2);
    assert.equal(b.style.wall, 'brick');
    const a = render(b),
      d = render(b, 'far');
    near += a.triangles;
    assert.ok(a.triangles > d.triangles);
    assert.equal(d.signs.length, 0);
    assert.ok(a.buf.mat.includes(MAT.GLASS));
    assert.ok(a.buf.mat.includes(MAT.BRICK));
  }
  assert.ok(near < 9000, String(near));
});
test('storefronts face Webster west-to-east and the east block returns brick along the court', () => {
  for (const b of pair) {
    const { i, j } = b.locustRow,
      [a, e] = [b.poly[i], b.poly[j]];
    assert.ok(Math.abs(a[1] - 1632.6) < 0.05 && Math.abs(e[1] - 1632.6) < 0.05);
    assert.ok(e[0] - a[0] > 6.5, 'west end first');
  }
  const east = pair[0];
  assert.ok(east.poly[0][0] > 195.6 && east.poly[1][0] > 195.6 && east.poly[1][1] < 1601);
  // Ring, collision and the x 198 service alley stay unchanged.
  assert.equal(world.buildingAt(192, 1620)?.id, 617705753);
  assert.equal(world.buildingAt(184, 1620)?.id, 984417914);
  assert.equal(world.buildingAt(198, 1620), null);
});
test('Webster fit is guarded by surveyed coordinates and leaves fitted or named rings alone', () => {
  for (const b of pair) {
    const raw = { ...b, locustRow: null, frontage: null };
    assert.ok(locustFit(raw));
    for (const change of [
      { poly: b.poly.map(([x, z]) => [x - 1, z]) },
      { poly: b.poly.slice(0, -1) },
      { name: 'Other tenant' },
      { fit: {} },
      { door: b.poly[0] },
    ])
      assert.equal(locustFit({ ...raw, ...change }), undefined);
  }
  for (const id of [1036534371, 229496300]) {
    const b = world.course.buildings.find((x) => x.id === id);
    assert.ok(!b?.locustRow || b.locustRow.key === 'coffee');
  }
});
