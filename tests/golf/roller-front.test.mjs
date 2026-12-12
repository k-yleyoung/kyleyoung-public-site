import assert from 'node:assert/strict';
import test from 'node:test';
import { GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { buildRollerFront, ROLLER_SIGN } from '../../public/golf/js/roller-front.js';

const RINK = { id: 235620253, poly: [[77.24, 1620.46], [77.08, 1592.89], [74.18, 1592.9], [74.14, 1587.13], [92.17, 1587.02], [92.37, 1620.36]],
  kind: 'commercial', height: 4.3, ridge: 6, roof: 'gable', door: [84.8, 1621.2, 0] };
const capture = () => ({ faces: [], face(p) { this.faces.push(p); } });
const ground = (x, z) => 240 + x * .01 - z * .004;

test('rink front stays within near and far triangle budgets', () => {
  for (const [lod, cap] of [[0, 1300], ['far', 100]]) {
    const mesh = new GeoBuffer();
    const tris = buildRollerFront(mesh, RINK, { ground, lod, mat: MAT });
    assert.ok(tris > 0 && tris <= cap, `${lod}: ${tris}`);
    assert.ok(mesh.triangles > 0 && mesh.triangles <= cap, `${lod}: ${mesh.triangles}`);
    for (const key of ['pos', 'nrm', 'uv', 'col', 'mat']) assert.ok(mesh[key].every(Number.isFinite), key);
  }
});

test('façade faces +z, spans the lot and centres the double door on the mapped door', () => {
  const buf = capture();
  buildRollerFront(buf, RINK, { ground, lod: 0 });
  const v = buf.faces.flat();
  assert.ok(v.every(p => p.every(Number.isFinite)));
  const xs = v.map(p => p[0]), zs = v.map(p => p[2]), ys = v.map(p => p[1]);
  assert.ok(Math.min(...xs) >= 74.1 && Math.max(...xs) <= 92.7);
  assert.ok(Math.max(...zs) < 1622.2, 'marquee projects < 1.6 m over sidewalk');
  const base = ground(84.8, 1620.4);
  assert.ok(Math.max(...ys) - base > 5.9 && Math.max(...ys) - base < 6.3, 'ridge ≈ 6 m');
  // Door leaves (with glass) are symmetric about the mapped door x.
  const doorish = buf.faces.filter(f => f.every(([, y]) => y - base > .2 && y - base < 2.7) && f.every(([, , z]) => z > 1620.4 && z < 1620.6));
  const dx = doorish.flat().map(p => p[0]).filter(x => Math.abs(x - 84.8) < 1.2);
  assert.ok(Math.abs((Math.min(...dx) + Math.max(...dx)) / 2 - RINK.door[0]) < .1);
  assert.equal(ROLLER_SIGN, 'SKATE O RAMA');
});

test('rejects malformed input without emitting', () => {
  const buf = capture();
  assert.equal(buildRollerFront(buf, { poly: [] }, { ground: 0 }), 0);
  assert.equal(buf.faces.length, 0);
});
