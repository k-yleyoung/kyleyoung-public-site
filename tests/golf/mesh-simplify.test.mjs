import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { simplify } from '../../public/golf/js/mesh-simplify.js';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { vehicleGeometry } from '../../public/golf/js/vehicles-view.js';

const count = g => (g.index?.count ?? g.attributes.position.count) / 3;
/** Largest distance from the corners and face centres of `a` to the surface of `b`. */
function strays(a, b) {
  const A = a.index ? a.toNonIndexed() : a, B = b.index ? b.toNonIndexed() : b, p = A.attributes.position, q = B.attributes.position;
  const tris = []; for (let i = 0; i < q.count; i += 3) tris.push(new THREE.Triangle(...[0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(q, i + k))));
  const at = new THREE.Vector3(), near = new THREE.Vector3(); let worst = 0;
  const test = v => { let d = Infinity; for (const t of tris) d = Math.min(d, t.closestPointToPoint(v, near).distanceTo(v)); worst = Math.max(worst, d); };
  for (let i = 0; i < p.count; i += 3) {
    const c = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(p, i + k));
    c.forEach(test); test(at.copy(c[0]).add(c[1]).add(c[2]).divideScalar(3));
  }
  return worst;
}

test('a flat grid comes down to a handful of triangles and keeps its outline', () => {
  const g = new THREE.PlaneGeometry(10, 6, 20, 12), s = simplify(g, { error: .001 });
  assert.ok(count(s) <= 6, `${count(s)} triangles`);
  assert.ok(strays(g, s) < 1e-5 && strays(s, g) < 1e-5);
});

test('two colours never bleed over the line between them', () => {
  const g = new THREE.PlaneGeometry(8, 4, 16, 8).toNonIndexed(), c = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < g.attributes.position.count; i += 3) {
    const red = (g.attributes.position.getX(i) + g.attributes.position.getX(i + 1) + g.attributes.position.getX(i + 2)) / 3 < 1;
    for (let k = 0; k < 3; k++) c[(i + k) * 3 + (red ? 0 : 2)] = 1;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const s = simplify(g, { error: .01 }), p = s.attributes.position, area = { red: 0, blue: 0 };
  for (let i = 0; i < p.count; i += 3) {
    const t = new THREE.Triangle(...[0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(p, i + k)));
    area[s.attributes.color.getX(i) ? 'red' : 'blue'] += t.getArea();
  }
  assert.ok(Math.abs(area.red - 20) < .01 && Math.abs(area.blue - 12) < .01, JSON.stringify(area));
  assert.ok(count(s) < 20);
});

test('the far car bodies lose about half their triangles and stay where they were', () => {
  for (const kind of ['car', 'suv', 'pickup']) {
    const g = vehicleGeometry(kind, VEHICLES, false), s = simplify(g, { error: .08, underside: false });
    assert.ok(count(s) < count(g) * .56, `${kind}: ${count(g)} to ${count(s)}`);
    assert.ok(strays(s, g) < .16, `${kind} ${strays(s, g).toFixed(3)} m off the body`);
    g.computeBoundingBox();
    for (const k of ['x', 'y', 'z']) assert.ok(Math.abs(g.boundingBox.max[k] - s.boundingBox.max[k]) < .05, `${kind} ${k}`);
    const n = s.attributes.normal.array;
    for (let i = 0; i < n.length; i += 3) assert.ok(Math.abs(Math.hypot(n[i], n[i + 1], n[i + 2]) - 1) < .01);
  }
});
