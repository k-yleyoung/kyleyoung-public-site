import test from 'node:test';
import assert from 'node:assert/strict';
import { CHILLICOTHE_CLUBHOUSE, GREEN_HILLS_CLUBHOUSE } from '../../public/golf/js/interiors.js';
import { bakeGolfLight, golfRoomMaterial, golfFixtures, floorMode } from '../../public/golf/js/golf-room-light.js';

const layout = (profile = CHILLICOTHE_CLUBHOUSE) => ({
  profile, size: [20, 14], wallHeight: 2.6,
  rooms: [{ name: 'pro shop', x: -5, z: -3.5, w: 10, d: 7 }, { name: 'dining room', x: 5, z: 3.5, w: 10, d: 7 }],
  walls: [[-10, -7, 10, -7], [10, -7, 10, 7], [10, 7, -10, 7], [-10, 7, -10, -7]],
  props: [{ kind: 'table', x: 5, z: 3.5, w: 1.2, d: 1.2, rot: 0.3 }],
});
// Probe vertices: [x, y, z, nx, ny, nz, grey]
function mesh(points) {
  const p = [], n = [], c = [];
  for (const [x, y, z, a, b, d, g = 0.5] of points) { p.push(x, y, z); n.push(a, b, d); c.push(g, g, g); }
  return { p, n, c };
}
const floor = (x, z, g) => [x, 0.002, z, 0, 1, 0, g];

test('golf bake adds warm pools, perimeter daylight, contact shadow and corner AO', () => {
  const L = layout(), fx = golfFixtures(L)[0].lights[0];
  const m = mesh([floor(fx.x, fx.z), floor(-6.67, -3.5), floor(5, 3.5 + 0.7), floor(5 + 2, 3.5 - 2), floor(0, -6.95), [-10 + 0.06, 0.05, 0, 1, 0, 0]]);
  bakeGolfLight(m, L);
  const v = i => m.c[i * 3 + 1];
  assert.ok(m.c.every(Number.isFinite) && m.c.every(x => x >= 0 && x <= 1));
  assert.ok(m.c[0] > m.c[2], 'pools are warm');
  assert.ok(v(0) > v(1), 'fixture pool is brighter than between fixtures');
  assert.ok(v(2) < v(3), 'contact shadow beside the table');
  assert.ok(v(5) < 0.5, 'wall base is occluded');
});

test('bright screen and lens colours are untouched; other profiles are a no-op', () => {
  const m = mesh([floor(0, 0, 0.97), floor(1, 1, 0.4)]);
  bakeGolfLight(m, layout());
  assert.equal(m.c[0], 0.97);
  const other = mesh([floor(1, 1, 0.4)]);
  bakeGolfLight(other, { ...layout(), profile: 'commercial' });
  assert.deepEqual(other.c, [0.4, 0.4, 0.4]);
  assert.doesNotThrow(() => bakeGolfLight({}, layout()));
});

test('golf room material patches Lambert shaders for both clubhouses', () => {
  for (const profile of [CHILLICOTHE_CLUBHOUSE, GREEN_HILLS_CLUBHOUSE]) {
    const mat = golfRoomMaterial(layout(profile));
    assert.equal(mat.type, 'MeshLambertMaterial');
    assert.ok(mat.vertexColors);
    const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>' };
    mat.onBeforeCompile(shader);
    assert.match(shader.vertexShader, /vGolfSurf/);
    assert.match(shader.fragmentShader, /uGolfRooms\[8\]/);
    assert.equal(shader.uniforms.uGolfRooms.value.length, 8);
    assert.deepEqual(shader.uniforms.uGolfModes.value.slice(0, 2), [0, 0]);
  }
  assert.equal(golfRoomMaterial({ profile: 'house' }).onBeforeCompile.toString().includes('vGolfSurf'), false);
  assert.equal(floorMode('hall'), 1);
  assert.equal(floorMode("Mulligan's"), 2);
});
