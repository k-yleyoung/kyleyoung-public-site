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
