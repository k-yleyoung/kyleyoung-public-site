// paving-mesh.js: broad paving follows the lawn as drawn, covers exactly its outline and shows a closed, low edge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { broadPaving } from '../../public/golf/js/paving-mesh.js';
import { inside } from '../../public/golf/js/kerb-parking.js';

const LIFT = .05;
/** The lawn between its one-metre points, as terrain.js draws it. */
function lawn(world, x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, h = world.heightAt;
  return u + v <= 1 ? h(i, j) * (1 - u - v) + h(i + 1, j) * u + h(i, j + 1) * v : h(i + 1, j + 1) * (u + v - 1) + h(i, j + 1) * (1 - u) + h(i + 1, j) * (1 - v);
}
const flat = { heightAt: () => 3 }, slope = { heightAt: (x, z) => .22 * x - .1 * z };
const rough = { heightAt: (x, z) => 1.5 * Math.sin(x / 7) * Math.cos(z / 9) + .25 * Math.sin(x * .9 + z * .7) };
const gentle = { heightAt: (x, z) => .8 * Math.sin(x / 9) * Math.cos(z / 13) };
const bank = { heightAt: (x) => Math.min(2, Math.max(0, (x - 14) * .5)) };
const box = (x, z, w, d = w) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
const angle = [[-3.2, 1.1], [31.7, 4.9], [35.4, 22.3], [18.1, 20.6], [16.9, 41.2], [2.3, 38.8]];
const comb = [[0, 0], [30, 0], [30, 25], [26, 25], [26, 5], [21, 5], [21, 25], [17, 25], [17, 5], [11, 5], [11, 25], [6.3, 25], [6.3, 5], [0, 5]];
const strip = [[-7.1, 3.3], [58.4, 9.9], [58.3, 11.2], [-7.2, 4.6]];
const cases = [
  ['a plain square', box(.5, .5, 30), []], ['a skew outline', angle, []], ['a comb', comb, []], ['a sidewalk', strip, []],
  ['an island', box(0, 0, 40), [box(11.3, 12.4, 9)]], ['openings over the rim and each other', angle, [box(-5, 10, 12), box(3, 14, 9, 14), box(20.2, 7.1, 1), box(17, 19, 4)]],
  ['a building with a wing', box(-2, -2, 44), [[[5, 5], [25, 5], [25, 14], [15, 14], [15, 30], [5, 30]]]],
];
function build(world, poly, openings, lift = LIFT) {
  const top = [], edge = [];
  broadPaving((points, uvs, down) => { assert.equal(uvs.length, points.length); assert.ok(points.flat().every(Number.isFinite)); (down ? edge : top).push(points); }, world, poly, openings, lift);
  return { top, edge };
}
const area = p => p.reduce((s, [x, , z], i) => { const q = p[(i + 1) % p.length]; return s + x * q[2] - q[0] * z; }, 0) / 2;

test('the surface covers its outline once and leaves every opening free', () => {
  for (const world of [flat, slope, rough, bank]) for (const [name, poly, openings] of cases) {
    const { top } = build(world, poly, openings), rings = top.map(p => { const ring = p.map(([x, , z]) => [x, z]), xs = ring.map(q => q[0]), zs = ring.map(q => q[1]); return { ring, x: [Math.min(...xs), Math.max(...xs)], z: [Math.min(...zs), Math.max(...zs)] }; });
    assert.ok(top.every(p => area(p) < 0), `${name}: every piece faces up`);
    let free = 0;
    for (let x = -10.03; x < 62; x += .5) for (let z = -5.02; z < 48; z += .5) {
      const paved = inside(x, z, poly) && !openings.some(o => inside(x, z, o)), n = rings.filter(r => x >= r.x[0] && x <= r.x[1] && z >= r.z[0] && z <= r.z[1] && inside(x, z, r.ring)).length;
      if (n !== (paved ? 1 : 0)) assert.ok(++free < 3, `${name}: ${n} pieces at ${x},${z}, not ${paved ? 1 : 0}`);
    }
  }
});

test('it follows the lawn within a few centimetres, on a bank and on rough ground too', () => {
  for (const world of [flat, slope, rough, bank]) for (const [name, poly, openings] of cases) {
    let high = -1, low = 1;
    for (const p of build(world, poly, openings).top) for (let k = 1; k + 1 < p.length; k++) for (const [a, b, c] of [[1, 0, 0], [.5, .5, 0], [0, .5, .5], [1 / 3, 1 / 3, 1 / 3]]) {
      const [x, y, z] = [0, 1, 2].map(i => p[0][i] * a + p[k][i] * b + p[k + 1][i] * c), gap = y - lawn(world, x, z);
      high = Math.max(high, gap); low = Math.min(low, gap);
    }
    assert.ok(low > .005 && high < .1, `${name}: ${low.toFixed(3)} to ${high.toFixed(3)} m above the lawn`);
  }
});

test('an edge that stands high is closed into the ground all the way round, facing out', () => {
  const HIGH = .12;
  for (const world of [flat, slope]) for (const [name, poly, openings] of cases) {
    const { edge } = build(world, poly, openings, HIGH);
    let length = 0;
    for (const [a, b, c, d] of edge) {
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l, x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2;
      length += l;
      assert.ok(Math.abs(a[1] - lawn(world, a[0], a[2]) - HIGH) < .03 && c[1] < lawn(world, c[0], c[2]) - .015 && d[1] < lawn(world, d[0], d[2]) - .015, name);
      const paved = (x, z) => inside(x, z, poly) && !openings.some(o => inside(x, z, o));
      const sign = (b[2] - a[2]) * (d[1] - a[1]) !== 0 || (b[0] - a[0]) !== 0 ? 1 : 0;
      assert.ok(sign && paved(x + nx * .03, z + nz * .03) !== paved(x - nx * .03, z - nz * .03), `${name}: an edge stands inside the paving`);
      // The face looks away from the paving: its normal is (b - a) x down.
      const ox = -(b[2] - a[2]) * -1, oz = -(b[0] - a[0]);
      assert.ok(!paved(x + ox / l * .03, z + oz / l * .03), `${name}: an edge faces in`);
    }
    if (!openings.length) assert.ok(Math.abs(length - poly.reduce((s, [x, z], i) => { const q = poly[(i + 1) % poly.length]; return s + Math.hypot(q[0] - x, q[1] - z); }, 0)) < .2, `${name}: ${length} m of edge`);
  }
});

test('squares of different sizes share their corners, so no crack opens between them', () => {
  for (const world of [gentle, bank]) {
    const { top } = build(world, box(0, 0, 48), []), at = new Map(), sides = [];
    for (const p of top) p.forEach((a, i) => { at.set(`${a[0]},${a[2]}`, a[1]); sides.push([a, p[(i + 1) % p.length]]); });
    assert.ok(new Set(top.map(p => Math.round(Math.sqrt(Math.abs(area(p)))))).size > 1, 'the ground bends, so the squares differ');
    for (const [a, b] of sides) for (const [k, y] of at) {
      const [x, z] = k.split(',').map(Number), l = Math.hypot(b[0] - a[0], b[2] - a[2]), t = ((x - a[0]) * (b[0] - a[0]) + (z - a[2]) * (b[2] - a[2])) / (l * l);
      if (t <= 1e-6 || t >= 1 - 1e-6 || Math.abs((x - a[0]) * (b[2] - a[2]) - (z - a[2]) * (b[0] - a[0])) / l > 1e-6) continue;
      assert.ok(Math.abs(a[1] + (b[1] - a[1]) * t - y) < 1e-6, `a crack at ${k}`);
    }
  }
});

test('flat ground costs next to nothing', () => {
  const { top, edge } = build(flat, box(0, 0, 64), []);
  assert.equal(top.length, 16);
  assert.equal(edge.length, 0, 'an edge of a few centimetres needs no side');
  assert.equal(build(flat, box(0, 0, 64), [], .12).edge.length, 16);
});
