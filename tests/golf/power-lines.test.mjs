import assert from 'node:assert/strict';
import test from 'node:test';
import { GeoBuffer } from '../../public/golf/js/houses.js';
import { buildStreetItems } from '../../public/golf/js/streetkit.js';
import { StreetBuffer, wireMaterial, wireMesh, wireSample } from '../../public/golf/js/power-lines.js';
import { weatherUniforms } from '../../public/golf/js/weather-light.js';

const world = { heightAt: (x) => 20 + x * 0.01 };
const prev = { type: 'pole', x: 0, z: 0, heading: 0 };
const pole = { type: 'pole', x: 6, z: 40, heading: 0, prev };
const build = buf => { buildStreetItems(buf, world, [prev, pole]); return buf; };
const corners = pos => new Set(Array.from({ length: pos.length / 3 }, (_, i) => pos.slice(i * 3, i * 3 + 3).map(v => v.toFixed(4)).join()));

test('wires leave the solid triangles, and nothing else does', () => {
  const plain = build(new GeoBuffer()), street = build(new StreetBuffer());
  assert.ok(street.wires.length >= 3 * 6 * 5, 'three wires in several pieces');
  assert.equal(street.idx.length + street.wires.length, plain.idx.length, 'every triangle is in exactly one of the two');
  // destruct-fixtures.js finds a fallen pole's vertices by position: all must still be there.
  assert.deepEqual(corners(street.pos), corners(plain.pos));
  const alone = new StreetBuffer();
  buildStreetItems(alone, world, [prev]);
  assert.equal(alone.wires.length, 0, 'a pole on its own has no wire: crossarms, braces and insulators stay solid');
});

test('a wire knows its direction and thickness, and shares the buffers of its tile', () => {
  const street = build(new StreetBuffer()), geometry = street.toGeometry(), material = wireMaterial(weatherUniforms());
  const mesh = wireMesh(street, geometry, material);
  assert.equal(mesh.geometry.attributes.position, geometry.attributes.position, 'hiding a pole there hides its wires');
  assert.equal(mesh.castShadow, false);
  const { position: p, normal: n, uv } = mesh.geometry.attributes, index = mesh.geometry.index.array;
  for (let i = 0; i < index.length; i += 6) {
    const a = index[i], b = index[i + 1], c = index[i + 2];
    const along = [p.getX(b) - p.getX(a), p.getZ(b) - p.getZ(a)], l = Math.hypot(...along);
    const flat = Math.hypot(n.getX(a), n.getZ(a));
    assert.ok((along[0] * n.getX(a) + along[1] * n.getZ(a)) / (l * flat) > 0.9999);
    assert.ok(uv.getX(a) >= 0.01 && uv.getX(a) <= 0.0175 && uv.getY(a) === 1 && uv.getY(c) === -1);
    assert.ok(Math.abs(p.getY(b) - p.getY(c) - 2 * uv.getX(b)) < 1e-4);
  }
  assert.equal(wireMesh(new StreetBuffer(), geometry, material), null);
  const sample = wireSample(material);
  assert.ok(!sample.visible && sample.material === material, 'compiled with the rest while the city loads');
});

// The surveyed wooden lines (utility-lines.js) hang every wire as two crossed ribbons, in several greys and widths.
const surveyed = { type: 'pole', source: 'utility-lines', x: 4, z: 38, heading: 0, drops: [[14, 25.5, 44]] };
const line = { ...surveyed, prev: { type: 'pole', source: 'utility-lines', x: 0, z: 0, heading: 0 } };
const wood = (buf, item) => { buildStreetItems(buf, world, [item]); return buf; };

test('every wire of a surveyed line is drawn once, turned to the camera', () => {
  const plain = wood(new GeoBuffer(), line), street = wood(new StreetBuffer(), line);
  const bare = wood(new GeoBuffer(), { ...surveyed, drops: [] }), bareStreet = wood(new StreetBuffer(), { ...surveyed, drops: [] });
  assert.equal(bareStreet.wires.length, 0, 'the pole itself is solid');
  assert.deepEqual(bareStreet.idx, bare.idx);
  // Six wires in five pieces, and the service drop in four.
  assert.equal(street.wires.length / 6, 6 * 5 + 4);
  // Their flat twins are gone; what is left besides them is the pole and the drop's clamp and small loop.
  assert.equal(plain.idx.length - street.idx.length, 2 * street.wires.length);
  const widths = new Set(), up = new Set();
  for (const i of street.wires) { widths.add((2 * street.uv[2 * i]).toFixed(3)); up.add(street.uv[2 * i + 1]); }
  assert.deepEqual([...widths].sort(), ['0.020', '0.022', '0.024', '0.042', '0.050']);
  assert.deepEqual([...up].sort(), [-1, 1]);
  for (let i = 0; i < street.wires.length; i += 6) {
    const [a, , c] = street.wires.slice(i, i + 3), y = k => street.pos[3 * k + 1];
    const d = street.wires[i + 5];
    assert.equal(street.uv[2 * a + 1], y(a) > y(d) ? 1 : -1, 'the upper edge is the upper one');
    assert.equal(street.uv[2 * a + 1], -street.uv[2 * c + 1]);
  }
  // destruct-fixtures.js takes the wires of a fallen pole out by position.
  const known = corners(plain.pos);
  for (const at of corners(street.pos)) assert.ok(known.has(at), at);
});

test('thin dark strips that are no wires stay solid', () => {
  const buf = new StreetBuffer(), dark = [.01, .01, .01];
  buf.face([[0, 0, 0], [4, 0, 0], [4, 0, .03], [0, 0, .03]], dark, 0); // a joint in the pavement: nothing hangs above it
  buf.face([[0, 1, 0], [4, 1, 0], [4, 1.03, 0], [0, 1.03, 0]], dark, 0, [[0, 0], [4, 0], [4, .03], [0, .03]]); // a box's side
  buf.face([[0, 1, 0], [4, 1, 0], [4, 1.03, 0], [0, 1.03, 0]], [.3, .3, .3], 0); // a light strip
  buf.face([[0, 1, 0], [.3, 1, 0], [.3, 1.03, 0], [0, 1.03, 0]], dark, 0); // a short one
  assert.equal(buf.wires.length, 0);
  assert.equal(buf.idx.length, 4 * 6);
});
