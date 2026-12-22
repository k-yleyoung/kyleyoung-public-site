import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Movers, MOVERS_WGSL, MOVER_FLOATS, MOVER_LIMIT } from '../../public/golf/js/gfx-movers.js';

const CAR = [2.2, 4.8, 1.7];
const camera = (x = 0, y = 1.6, z = 0) => {
  const c = new THREE.PerspectiveCamera(60, 16 / 9, .2, 800);
  c.position.set(x, y, z);
  c.updateMatrixWorld();
  return c;
};
const projection = c => new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
/** The shader's `wayBack`, for a point of the world: where on last frame's screen it was, or null for the camera's own way. */
function wayBack(out, c, world) {
  const view = new THREE.Vector4(...world, 1).applyMatrix4(c.matrixWorldInverse).toArray();
  const dot = at => view.reduce((s, v, k) => s + v * out[at + k], 0);
  for (let i = 0; i < out[0]; i++) {
    const at = 4 + 28 * i;
    if ([dot(at), dot(at + 4), dot(at + 8)].every(v => Math.abs(v) < 1)) {
      const p = new THREE.Vector4(...view).applyMatrix4(new THREE.Matrix4().fromArray(out, at + 12));
      return [p.x / p.w, p.y / p.w];
    }
  }
  return null;
}
const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-4, `${a} is not ${b}`));

test('a point on a moving, turning car finds its place on the last frame', () => {
  const movers = new Movers(), out = new Float32Array(MOVER_FLOATS);
  const then = camera(), now = camera(.1, 1.6, -.3);
  const pose = (x, z, heading) => ({ x, y: 0, z, heading, pitch: .02, roll: -.01 });
  movers.begin(); movers.note('car', pose(1, -9, .4), ...CAR);
  movers.begin(); movers.note('car', pose(1.2, -9.4, .43), ...CAR);
  assert.equal(movers.write(now, projection(then), out), 1);
  const world = (p, local) => new THREE.Vector3(...local)
    .applyEuler(new THREE.Euler(p.pitch, -p.heading, -p.roll, 'YXZ')).add(new THREE.Vector3(p.x, p.y, p.z));
  for (const local of [[0, .8, 2.2], [.9, .5, -2], [-1, 1.5, 0]]) {
    const before = world(pose(1, -9, .4), local).project(then);
    near(wayBack(out, now, world(pose(1.2, -9.4, .43), local).toArray()), [before.x, before.y]);
  }
  assert.equal(wayBack(out, now, [1.2, 0, -9.4]), null, 'the road under the car keeps its own past');
  assert.equal(wayBack(out, now, [4.5, .8, -9.4]), null, 'the car in the next lane too');
});

test('only what moved since the last frame is listed', () => {
  const movers = new Movers(), out = new Float32Array(MOVER_FLOATS), c = camera(), last = projection(c);
  const frame = (...cars) => { movers.begin(); for (const [id, x] of cars) movers.note(id, { x, y: 0, z: -8, heading: 0 }, ...CAR); return movers.write(c, last, out); };
  assert.equal(frame(['parked', 0], ['driving', 4]), 0, 'nothing is known about new ones');
  assert.equal(frame(['parked', 0], ['driving', 4.2]), 1);
  assert.equal(frame(['parked', 0], ['driving', 40]), 0, 'moved by the game');
  assert.equal(frame(['parked', 0]), 0);
  assert.equal(frame(['parked', 0], ['driving', 40.2]), 0, 'out of sight for a frame');
  movers.begin();
  movers.note('driving', { x: 40.4, y: 0, z: -8, heading: 0 }, ...CAR);
  movers.note('driving', { x: 40.4, y: 0, z: -8, heading: 0 }, ...CAR);
  movers.note(undefined, { x: 3, y: 0, z: -8, heading: 0 }, ...CAR);
  assert.equal(movers.write(c, last, out), 1, 'drawn twice, for a mirror');
  assert.equal(movers.write(c, last, out), 0, 'a second picture of the same frame');
});

test('a crowd keeps the movers that fill most of the picture', () => {
  const movers = new Movers(), out = new Float32Array(MOVER_FLOATS), c = camera();
  for (const step of [0, .1]) {
    movers.begin();
    for (let i = 0; i < 40; i++) movers.note(i, { x: step, y: 0, z: -100 + 2.4 * i, heading: 0 }, 1.2, 1.2, 2.1);
  }
  assert.equal(movers.write(c, projection(c), out), MOVER_LIMIT);
  assert.ok(wayBack(out, c, [.1, 1, -100 + 2.4 * 39]), 'the closest is in');
  assert.equal(wayBack(out, c, [.1, 1, -100]), null, 'the farthest is not');
  assert.ok(MOVERS_WGSL.includes(`array<Mover, ${MOVER_LIMIT}>`));
});

test('an aircraft in the drawn scene brings its own way back, a parked or hidden one none', () => {
  const movers = new Movers(), out = new Float32Array(MOVER_FLOATS), scene = new THREE.Scene(), traffic = new THREE.Group();
  const plane = (name) => {
    const root = new THREE.Group(), skin = new THREE.Mesh(new THREE.BoxGeometry(11, 2.6, 8.2).translate(0, 1.5, 0));
    skin.name = name + ' skin'; root.add(skin); traffic.add(root); return root;
  };
  const flying = plane('flying'), parked = plane('parked'), hidden = plane('hidden');
  scene.add(traffic); hidden.visible = false;
  const then = camera(), now = camera(0, 1.6, -.2), local = [4.8, 1.2, 3.1];
  const frame = (x) => {
    flying.position.set(x, 42, -120); flying.rotation.set(.04, -1.5, -.2, 'YXZ'); parked.position.set(20, 0, -40); hidden.position.set(x, 9, -60);
    scene.updateMatrixWorld(); movers.begin(); movers.noteAircraft(scene);
    return flying.localToWorld(new THREE.Vector3(...local));
  };
  const before = frame(10).project(then);
  const here = frame(11.4);
  assert.equal(movers.write(now, projection(then), out), 1);
  near(wayBack(out, now, here.toArray()), [before.x, before.y]);
  assert.equal(wayBack(out, now, [11.4, 60, -120]), null, 'the sky above it keeps its own past');
});
