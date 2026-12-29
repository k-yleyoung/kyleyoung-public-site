import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';

const THREE = await import('three');
const { CrossingView } = await import('../../public/golf/js/train-crossing-view.js');
const { restoreGraphics } = await import('../../public/golf/js/gpu-release.js');

const site = (protection, ...xs) => ({
  protection, crossing: {}, spots: xs.map(x => ({ x, z: -35, facing: 0, arm: 5 })),
});
const surveyed = x => ({
  x, y: 0, z: -36, facing: 0, pivot: [x + .4, 1.25, -36.32], arm: 7,
  lamps: [-.66, .66].map(offset => ({ x: offset, y: 2.75, a: .19, dir: 1 })),
});
function disposals(resource) {
  let count = 0;
  resource.addEventListener('dispose', () => count++);
  return () => count;
}

// As in city-batches.test, let the real render hooks select spans and intercept the indexed draw.
function draw(mesh, camera) {
  const calls = [];
  const gl = { drawElements: () => assert.fail('expected two disjoint spans') };
  const extension = {
    multiDrawElementsWEBGL(mode, counts, a, type, offsets, b, n) {
      calls.push([Array.from(counts.subarray(a, a + n)), Array.from(offsets.subarray(b, b + n))]);
    },
  };
  const renderer = { extensions: { has: name => name === 'WEBGL_multi_draw', get: () => extension }, getContext: () => gl };
  mesh.onBeforeRender(renderer, null, camera);
  try {
    const { start, count } = mesh.geometry.drawRange;
    gl.drawElements(4, count, 0, start * mesh.geometry.index.array.BYTES_PER_ELEMENT);
  } finally {
    mesh.onAfterRender(renderer, null, camera);
  }
  return calls;
}

test('mixed crossings keep draw ranges, adopted lights and moving arms across successive uploads and resets', t => {
  const scene = new THREE.Scene(), material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const camera = new THREE.PerspectiveCamera(50, 1, .1, 130);
  const sites = [site('gates', -5, -1), site('stop', 120), site('flashers', 5)];
  const view = new CrossingView(scene, sites, material, () => 0);
  t.after(() => { view.dispose(); material.dispose(); });
  const [ordinary, adopted] = view.sites[0].devices, oldArm = disposals(adopted.arm.geometry);
  const [left, gap, right] = view.sites.map(s => s.devices[0].mesh.geometry.attributes.position.count);
  assert.ok(view.adopt(0, 1, surveyed(0)));
  assert.equal(oldArm(), 1);
  assert.equal(view.adopt(0, 1, surveyed(2)), false);
  assert.equal(adopted.mesh.visible, false);
  assert.equal(ordinary.mesh.visible, true);
  const sources = new Set(view.group.children.map(m => m.geometry));
  assert.equal(sources.size, 5, 'three mast shapes and two arms');
  const retired = Array.from(sources, disposals);
  view.join();
  const [masts, arms] = view.group.children;
  const armDisposals = disposals(arms.geometry), materialDisposals = disposals(material);
  const position = arms.geometry.attributes.position;
  assert.equal(position.usage, THREE.DynamicDrawUsage);
  assert.equal(arms.geometry.attributes.normal.usage, THREE.DynamicDrawUsage);
  assert.equal(masts.geometry.index.count, left + gap + right, 'no second mast at the surveyed spot');
  assert.ok(retired.every(count => count() === 1));
  const lights = (flash, gate, time) => {
    const out = [];
    view.update([{ flash, gate }], time, 1, camera, (...args) => out.push(args));
    return out;
  };
  for (let round = 0; round <= 2; round++) {
    view.join();
    assert.deepEqual(view.group.children, [masts, arms]);
    const g = masts.geometry, dropped = disposals(g), bytes = g.index.array.BYTES_PER_ELEMENT;
    for (const a of [...Object.values(g.attributes), g.index]) a.onUploadCallback();
    camera.position.set(0, 2, 0);
    camera.updateMatrixWorld();
    assert.deepEqual(draw(masts, camera), [[[left, right], [0, (left + gap) * bytes]]]);
    camera.position.x = 120;
    camera.updateMatrixWorld();
    masts.onBeforeRender(null, null, camera);
    assert.deepEqual(g.drawRange, { start: left, count: gap }, 'single-range fallback sees the stop sign');
    masts.onAfterRender(null, null, camera);

    const on = lights(true, 1, 0), alternate = lights(true, 1, .6);
    assert.equal(on.length, 4 + 3 + 2 + 3, 'ordinary and adopted lamps, plus both arms');
    assert.deepEqual(on[7].slice(0, 3), [-.66, 2.75, -36.19]);
    for (const i of [0, 7]) {
      assert.ok(on[i][7] > .03 && alternate[i][7] === .03);
      assert.ok(on[i + 1][7] === .03 && alternate[i + 1][7] > .03);
    }
    assert.equal(on[11][7], .85);
    assert.equal(alternate[11][7], .85);
    const down = [ordinary, adopted].map(d => position.getY(d.at));
    assert.deepEqual(lights(false, 0, 1), []);
    for (const [i, d] of [ordinary, adopted].entries()) assert.notEqual(position.getY(d.at), down[i]);
    assert.equal(armDisposals(), 0);
    if (round === 2) view.dispose();
    restoreGraphics();
    assert.equal(dropped(), 1);
    if (round < 2) assert.notEqual(masts.geometry, g);
    else assert.equal(masts.geometry, g, 'no rebuild after disposal');
  }
  view.dispose();
  assert.equal(armDisposals(), 1);
  assert.equal(materialDisposals(), 0);
  assert.ok(retired.every(count => count() === 1));
  assert.equal(scene.children.length, 0);
});

test('all surveyed gates leave only moving arms, and closing another view early frees its shared shape once', t => {
  const scene = new THREE.Scene(), material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const street = new THREE.Mesh(new THREE.BoxGeometry(), material);
  scene.add(street);
  const streetDisposals = disposals(street.geometry), materialDisposals = disposals(material);
  const make = () => new CrossingView(scene, [site('gates', -5, 5)], material, () => 0);
  const early = make(), view = make();
  t.after(() => { early.dispose(); view.dispose(); street.geometry.dispose(); material.dispose(); });
  const original = new Set(early.group.children.map(m => m.geometry));
  assert.equal(original.size, 3);
  const retired = Array.from(original, disposals);
  const mast = disposals(view.sites[0].devices[0].mesh.geometry);
  early.dispose();
  early.dispose();
  assert.ok(retired.every(count => count() === 1));
  assert.equal(mast(), 0);
  for (const i of [0, 1]) assert.ok(view.adopt(0, i, { ...surveyed(i ? 5 : -5), lamps: [] }));
  view.join();
  assert.equal(mast(), 1);
  assert.equal(view.masts, null);
  assert.deepEqual(view.bells(0, []), []);
  const [arms] = view.group.children, g = arms.geometry, dropped = disposals(g);
  for (let round = 0; round < 2; round++) {
    for (const a of [...Object.values(g.attributes), g.index]) a.onUploadCallback();
    restoreGraphics();
    view.join();
    assert.deepEqual(view.group.children, [arms]);
    assert.equal(arms.geometry, g);
    assert.ok(g.attributes.position.array.length > 0);
    assert.equal(dropped(), 0);
  }
  view.dispose();
  assert.equal(dropped(), 1);
  assert.deepEqual(scene.children, [street]);
  assert.equal(streetDisposals(), 0);
  assert.equal(materialDisposals(), 0);
});

test('a reset after only the index upload restores a passive crossing just once until its next upload', t => {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const view = new CrossingView(new THREE.Scene(), [site('crossbucks', -5, 5)], material, () => 0);
  t.after(() => { view.dispose(); material.dispose(); });
  view.join();
  const [masts] = view.group.children, first = masts.geometry, indices = first.index.array.slice();
  assert.equal(view.arms, null);
  first.index.onUploadCallback();
  assert.equal(first.index.array.byteLength, 0);
  assert.ok(first.attributes.position.array.length > 0);
  restoreGraphics();
  const second = masts.geometry;
  assert.notEqual(second, first);
  assert.deepEqual(second.index.array, indices);
  assert.deepEqual(second.attributes.position.array, first.attributes.position.array);
  restoreGraphics();
  assert.equal(masts.geometry, second);
  assert.deepEqual(view.group.children, [masts]);
});
