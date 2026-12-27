// What behind-buildings.js leaves out of the picture must really be out of sight: every line from the eye to it ends at a wall.
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';

const THREE = await import('three');
const { Outlook, hideBehindBuildings, wallOf } = await import('../../public/golf/js/behind-buildings.js');

let seed = 7;
const random = (a, b) => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return a + (b - a) * ((seed >>> 8) / 0x1000000); };
const level = () => 0;

/** Walls and a flat roof on an outline, as triangles; `leave` skips a wall. */
function house(poly, height, leave = -1) {
  const pos = [], idx = [], n = poly.length;
  poly.forEach(([x, z], i) => {
    if (i === leave) return;
    const [u, w] = poly[(i + 1) % n], k = pos.length / 3;
    pos.push(x, 0, z, u, 0, w, u, height, w, x, height, z);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  return { pos, idx };
}
function rectangle(x, z, w, d, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]);
}
/** Whether the line from `e` to `p` passes below the top of one of the houses while over its outline. */
function blocked(e, p, houses) {
  return houses.some(({ poly, height }) => {
    let from = 0, to = 1;
    poly.forEach(([x, z], i) => {
      const [u, w] = poly[(i + 1) % poly.length], nx = w - z, nz = x - u, a = (e.x - x) * nx + (e.z - z) * nz, b = (p.x - x) * nx + (p.z - z) * nz;
      if (a > 0 && b > 0) from = 2;
      else if (a > 0) from = Math.max(from, a / (a - b));
      else if (b > 0) to = Math.min(to, a / (a - b));
    });
    return from < to && Math.min(e.y + (p.y - e.y) * from, e.y + (p.y - e.y) * to) <= height;
  });
}

test('only what no line of sight reaches counts as hidden', () => {
  let hidden = 0, seen = 0;
  for (let round = 0; round < 60; round++) {
    const houses = Array.from({ length: 70 }, () => ({ poly: rectangle(random(-220, 220), random(-220, 220), random(3, 14), random(3, 14), random(0, 3)), height: random(2.5, 12) }))
      .filter(h => Math.min(...h.poly.map(([x, z]) => Math.hypot(x, z))) > (round % 2 ? 3 : 22));
    const walls = houses.map(h => wallOf({ poly: h.poly, height: h.height }, house(h.poly, h.height), level)), outlook = new Outlook();
    assert.ok(walls.every(Boolean), 'a closed box counts');
    const high = round % 3 === 2 ? random(15, 90) : random(1.6, 4);
    outlook.look(0, high, 0, 1, () => walls);
    // The outlook still serves a little way from where it was taken.
    const way = random(0, 7), eye = { x: .4 * Math.cos(way), y: high + random(-.28, .28), z: .4 * Math.sin(way) };
    outlook.look(eye.x, eye.y, eye.z, 1, () => assert.fail('taken again too soon'));
    for (let k = 0; k < 400; k++) {
      // Anywhere, or small things just over or beside a house, near and far.
      const { poly, height } = houses[k % houses.length], t = random(0, 1), at0 = poly[k & 3], at1 = poly[k + 1 & 3], u = at0[0] + (at1[0] - at0[0]) * t, v = at0[1] + (at1[1] - at0[1]) * t, at = Math.hypot(u, v), small = k % 4 > 0;
      const a = small ? Math.atan2(v, u) + random(-.02, .02) : random(0, 7), d = small ? at * random(1, 1.3) + random(0, k & 4 ? 300 : 30) : random(20, 700);
      const x = d * Math.cos(a), z = d * Math.sin(a), w = random(.1, small ? .5 : 20), l = random(.1, small ? .5 : 20), 
        top = small ? Math.max(.2, eye.y + (height - eye.y) * d / at * random(.5, 1.3)) : random(0, 14); // about where the line over the eaves ends
      if (!outlook.hides(x - w, z - l, x + w, z + l, top)) { seen++; continue; }
      hidden++;
      for (let i = 0; i < 12; i++) {
        const p = i < 4 ? { x: x + (i & 1 ? w : -w), y: top, z: z + (i & 2 ? l : -l) } : { x: x + random(-w, w), y: top * random(.5, 1), z: z + random(-l, l) };
        assert.ok(blocked(eye, p, houses), `round ${round}: ${JSON.stringify(p)} is in sight from ${JSON.stringify(eye)}`);
      }
    }
  }
  assert.ok(hidden > 2000 && seen > 2000, `${hidden} hidden, ${seen} in sight`);
});

test('a building one can see through hides nothing', () => {
  const poly = rectangle(0, 60, 8, 6, .3), b = { poly, height: 4 };
  assert.ok(wallOf(b, house(poly, 4), level));
  const roof = { pos: poly.flatMap(([x, z]) => [x, 4, z]), idx: [0, 1, 2, 0, 2, 3] };
  assert.equal(wallOf(b, roof, level), null, 'a roof on posts');
  const two = [rectangle(-6, 60, 4, 6, 0), rectangle(6, 60, 4, 6, 0)].map(p => house(p, 4)), k = two[0].pos.length / 3;
  assert.equal(wallOf({ poly: rectangle(0, 60, 10, 6, 0), height: 4 }, { pos: [...two[0].pos, ...two[1].pos], idx: [...two[0].idx, ...two[1].idx.map(i => i + k)] }, level), null, 'a passage through the middle');
  const low = wallOf({ poly, height: 8 }, house(poly, 5.6), level);
  assert.ok(low === null || low[0] <= 5.6, 'walls that end below the roof hide no more than they cover');
});

test('a wall that ends above falling ground hides nothing: one looks through under it', () => {
  const poly = rectangle(0, 60, 12, 8, .2), b = { poly, height: 5 }, slope = x => -Math.max(0, x) * .08; // the middle and the west side are level
  const hung = house(poly, 5), down = { ...hung, pos: hung.pos.map((v, i) => i % 3 === 1 && !v ? -1.2 : v) };
  assert.ok(wallOf(b, hung, level), 'closed on level ground');
  assert.equal(wallOf(b, hung, slope), null, 'open under the east side');
  assert.ok(wallOf(b, down, slope), 'closed again with a foundation');
});

test('the camera inside or right at a building sees everything', () => {
  const poly = rectangle(0, 0, 8, 6, 0), outlook = new Outlook(), wall = wallOf({ poly, height: 4 }, house(poly, 4), level);
  for (const z of [0, -5.9, -6.8]) { outlook.look(0, 2, z, z, () => [wall]); assert.equal(outlook.hides(-2, 100, 2, 104, 1), false); }
  outlook.look(0, 2, -12, 1, () => [wall]);
  assert.equal(outlook.hides(-2, 100, 2, 104, 1), true);
});

test('the scene leaves it out for its own camera only, and shows it again when the wall is gone', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 2, .1, 1000), mirror = camera.clone();
  for (const c of [camera, mirror]) { c.position.set(0, 2, 0); c.lookAt(0, 2, 10); c.updateMatrixWorld(); }
  const poly = rectangle(0, 20, 12, 5, 0);
  let walls = [wallOf({ poly, height: 6 }, house(poly, 6), level)], version = 1;
  hideBehindBuildings(scene, camera, () => version, () => walls);
  const far = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 4)), tall = new THREE.Mesh(new THREE.BoxGeometry(4, 60, 4)), crowd = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), undefined, 2);
  far.position.set(0, 1.5, 150); tall.position.set(0, 30, 150);
  crowd.setMatrixAt(0, new THREE.Matrix4().makeTranslation(-3, 1, 160)); crowd.setMatrixAt(1, new THREE.Matrix4().makeTranslation(3, 1, 160));
  scene.add(far, tall, crowd); scene.updateMatrixWorld();
  const frustum = c => new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
  const drawn = c => { scene.onBeforeRender(null, scene, c); const list = [far, tall, crowd].map(o => o.intersectsFrustum(frustum(c))); scene.onAfterRender(); return list; };
  assert.deepEqual(drawn(camera), [false, true, false]);
  assert.deepEqual(drawn(mirror), [true, true, true]);
  assert.equal(far.intersectsFrustum(frustum(camera)), true, 'outside a picture nothing is left out');
  walls = []; version++;
  assert.deepEqual(drawn(camera), [true, true, true]);
});

test('marks drawn through walls stay, and a shape is judged by where it is drawn, not by its stored corners', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 2, .1, 1000);
  camera.position.set(0, 2, 0); camera.lookAt(0, 2, 10); camera.updateMatrixWorld();
  const poly = rectangle(0, 20, 12, 5, 0), wall = wallOf({ poly, height: 6 }, house(poly, 6), level);
  hideBehindBuildings(scene, camera, () => 1, () => [wall]);
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const drawn = mesh => { mesh.updateMatrixWorld(); scene.onBeforeRender(null, scene, camera); const seen = mesh.intersectsFrustum(frustum); scene.onAfterRender(); return seen; };
  const at = (geometry, material = new THREE.MeshBasicMaterial()) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(0, 1.5, 150); return mesh; };
  const box = () => new THREE.BoxGeometry(4, 3, 4);
  assert.equal(drawn(at(box())), false);
  assert.equal(drawn(at(box(), new THREE.MeshBasicMaterial({ depthTest: false }))), true, 'a mark');
  assert.equal(drawn(at(box(), [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial({ depthTest: false })])), true, 'a mark with two materials');
  const lifted = box(); lifted.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 40, 0), 12); // a shader draws it up there
  assert.equal(drawn(at(lifted)), true, 'lifted by its shader');
  const field = new THREE.InstancedBufferGeometry().copy(box()); field.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60);
  assert.equal(drawn(at(field)), true, 'one plant repeated over a field');
  const moving = box(), mesh = at(moving);
  assert.equal(drawn(mesh), false);
  for (let i = 0; i < 24; i++) moving.attributes.position.setY(i, moving.attributes.position.getY(i) + 50);
  moving.attributes.position.needsUpdate = true; moving.computeBoundingSphere();
  assert.equal(drawn(mesh), true, 'corners that were moved');
  const tile = new THREE.PlaneGeometry(64, 64).rotateX(-Math.PI / 2); tile.computeBoundingSphere(); tile.boundingSphere.radius += 3;
  assert.equal(drawn(at(tile)), false, 'a ground tile is still judged by its box');
});
