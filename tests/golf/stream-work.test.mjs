// Building in slices and taking blocks up to the graphics chip in portions while the city streams in.
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { QUALITY } from '../../public/golf/js/config.js';
import { makeWorld } from './helpers.mjs';

const THREE = await import('three');
const { StreamJob, Lead, UploadFeed, finish } = await import('../../public/golf/js/stream-work.js');
const { GeoBuffer } = await import('../../public/golf/js/houses.js');
const { createGround } = await import('../../public/golf/js/tiles.js');
const { buildSurveyedPavement, pavementSteps } = await import('../../public/golf/js/surveyed-pavement.js');

const quiet = async run => {
  const real = console.error, said = [];
  console.error = (...args) => said.push(args.join(' '));
  try { await run(); } finally { console.error = real; }
  return said;
};

test('a job stops at its deadline, goes on where it was and can be started again', () => {
  const done = [];
  const job = new StreamJob('block', function* () { for (let i = 0; i < 3; i++) { done.push(i); yield; } });
  assert.equal(job.run(-Infinity), false, 'one step at least');
  assert.deepEqual(done, [0]);
  assert.equal(job.begun, true);
  assert.equal(job.run(Infinity), true);
  assert.deepEqual(done, [0, 1, 2]);
  assert.equal(job.begun, false);
  job.run(-Infinity);
  job.reset();
  job.run(-Infinity);
  assert.deepEqual(done, [0, 1, 2, 0, 0]);
});

test('a block that fails or never ends is given up, once, until it is reset', async () => {
  let starts = 0;
  const broken = new StreamJob('broken block', function* () { starts++; yield; throw new Error('no roof'); });
  const endless = new StreamJob('endless block', function* () { for (;;) yield; });
  const said = await quiet(() => {
    assert.equal(broken.run(Infinity), true);
    assert.equal(broken.run(Infinity), true);
    assert.equal(endless.run(Infinity, 5), true, 'does not run for ever');
  });
  assert.equal(starts, 1);
  assert.equal(said.length, 2);
  assert.match(said[0], /broken block/);
  assert.match(said[1], /endless block.*still not built after 5 ms/);
  broken.reset();
  assert.equal(broken.failed, false);
});

test('the look-ahead grows with speed, has a limit and is dropped by a jump', () => {
  const lead = new Lead(2, 120);
  lead.update(0, 0, 1 / 60);
  assert.equal(lead.jumped, true);
  assert.deepEqual([lead.x, lead.z], [0, 0]);
  let z = 0;
  for (let i = 0; i < 180; i++) lead.update(0, z += 44.7 / 60, 1 / 60);
  assert.equal(lead.jumped, false);
  assert.ok(Math.abs(lead.z - z - 89.4) < 2, `${lead.z - z} m ahead at 100 mph`);
  for (let i = 0; i < 180; i++) lead.update(0, z += 100 / 60, 1 / 60);
  assert.ok(Math.abs(lead.z - z - 120) < 1);
  lead.update(3000, 3000, 1 / 60);
  assert.equal(lead.jumped, true);
  assert.deepEqual([lead.x, lead.z], [3000, 3000]);
});

const block = (vertices, name) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertices * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(vertices * 3), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(vertices), 1));
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
  mesh.name = name;
  mesh.visible = false;
  return mesh;
};

/** What three.js uploads in one frame: the attributes of meshes in view, then index and map of those it draws. */
function screen(feed, ...meshes) {
  const up = new Set();
  const drawn = [];
  const camera = new THREE.PerspectiveCamera();
  const send = attribute => {
    if (up.has(attribute)) return 0;
    up.add(attribute);
    attribute.onUploadCallback?.();
    return attribute.array.byteLength;
  };
  const frame = () => {
    let bytes = 0;
    for (const mesh of [feed.mesh, ...meshes]) {
      if (!mesh.visible) continue;
      for (const attribute of Object.values(mesh.geometry.attributes)) bytes += send(attribute);
      if (mesh === feed.mesh) continue;
      mesh.onBeforeRender(null, null, camera);
      drawn.push([mesh.name, mesh.geometry.drawRange.count]);
      bytes += send(mesh.geometry.index);
      mesh.onAfterRender(null, null, camera);
    }
    return bytes;
  };
  return { frame, up, drawn };
}

test('a finished block goes up in portions and is shown only when all of it is there', () => {
  const textures = [];
  const feed = new UploadFeed({ initTexture: t => textures.push(t) }, { bytes: 50000 });
  const big = block(4000, 'big'), small = block(100, 'small');
  big.castShadow = true;
  const { frame, up, drawn } = screen(feed, big, small);
  let shown = 0, ready = 0;
  feed.add([small], 200, () => { ready++; });
  feed.add([big], 10, () => { shown++; assert.ok([...Object.values(big.geometry.attributes), big.geometry.index].every(a => up.has(a))); });
  const sent = [];
  for (let i = 0; i < 12 && feed.pending; i++) { feed.step(); if (feed.pending) sent.push(frame()); }
  assert.deepEqual([shown, ready], [1, 1]);
  assert.ok(Math.max(...sent) <= 50000, `${sent} bytes a frame`);
  assert.equal(sent.reduce((a, b) => a + b, 0), 4000 * 26 + 100 * 26);
  assert.deepEqual(drawn, [['big', 0], ['small', 0]], 'one empty draw each, the nearest first');
  assert.deepEqual([big.visible, big.castShadow, big.frustumCulled, big.geometry.drawRange.count], [false, true, true, Infinity]);
});

test('blocks out of range leave the feed, and nothing waits for a scene that is not drawn', () => {
  const feed = new UploadFeed({ initTexture() {} }, { bytes: 50000 });
  const a = block(4000, 'a'), b = block(4000, 'b');
  const { frame } = screen(feed, a, b);
  let done = '';
  feed.add([a], 1, () => { done += 'a'; });
  feed.add([b], 2, () => { done += 'b'; });
  feed.step();
  frame();
  let freed = 0;
  feed.mesh.geometry.addEventListener('dispose', () => { freed = Object.keys(feed.mesh.geometry.attributes).length; });
  feed.drop(a, null, undefined);
  assert.equal(freed, 1, 'the part that was up is freed');
  assert.equal(feed.pending, 1);
  for (let i = 0; i < 200; i++) feed.step(); // no frames
  assert.equal(done, 'b');
  assert.equal(b.visible, false);
  assert.equal(feed.pending, 0);

  const without = new UploadFeed(null);
  without.add([a], 1, () => { done += '!'; });
  assert.equal(done, 'b!', 'no renderer: at once');
});

test('ground on its way to the graphics chip leaves no hole', () => {
  const feed = new UploadFeed({ initTexture() {} });
  const ground = createGround(makeWorld(), {}, QUALITY.high, { dataUrl: '/golf/data2/', feed });
  const meshes = () => ground.group.children.filter(o => o !== feed.mesh && o.name.startsWith('ground '));
  const covered = () => ground.tiles.every(t => t.scenic || t.far.visible !== t.chunks.every(c => c.meshes.filter(m => m?.visible).length === 1));
  try {
    for (let i = 0; i < 400; i++) {
      ground.update(0, 0, 1 / 60);
      ground.build(-Infinity, -Infinity);
      feed.step();
      assert.ok(covered(), `frame ${i}`);
      if (!feed.pending && ground.build(performance.now() + 2) === 0 && !feed.pending) break;
      screen(feed, ...meshes()).frame();
    }
    assert.equal(feed.pending, 0);
    ground.update(0, 0);
    assert.ok(covered());
    assert.equal(ground.tileAt(0, 0).far.visible, false);
  } finally {
    ground.dispose();
  }
});

test('ground ahead is built in spare time only, and what is behind is let go', () => {
  const ground = createGround(makeWorld(), {}, QUALITY.low, { dataUrl: '/golf/data2/' });
  try {
    ground.update(-190, 0);
    ground.build(Infinity);
    const chunk = ground.tileAt(190, 0).chunks.at(-1);
    assert.equal(chunk.meshes[0], null);
    ground.lookAhead(190, 0);
    ground.update(-190, 0);
    assert.ok(ground.build(Infinity, -Infinity) > 0, 'no spare time');
    assert.equal(chunk.meshes[0], null);
    assert.equal(ground.build(Infinity), 0);
    assert.ok(chunk.meshes[0], 'the finest level is ready before the player is there');
    assert.equal(chunk.meshes[0].visible, false);
    ground.lookAhead(5000, 5000);
    ground.update(5000, 5000);
    assert.equal(chunk.meshes[0], null);
  } finally {
    ground.dispose();
  }
});

test('paving comes out the same in slices, and a shape that keeps splitting ends', () => {
  const world = makeWorld({ height: (x, z) => 10 + Math.sin(x / 9) * 2 + Math.cos(z / 7) });
  const item = { material: 'asphalt', poly: [[-60, -50], [55, -45], [60, 48], [-50, 52]] };
  const whole = new GeoBuffer(), sliced = new GeoBuffer();
  buildSurveyedPavement(whole, world, item);
  let slices = 0;
  for (const steps = pavementSteps(sliced, world, item); !steps.next().done;) slices++;
  assert.ok(slices > 1);
  assert.deepEqual([sliced.pos, sliced.idx, sliced.col], [whole.pos, whole.idx, whole.col]);

  // A surface with a step no edge can follow asks for ever finer pieces.
  const cliff = Object.assign(Object.create(world), { heightAt: (x, z) => (x * 7919 + z * 104729) % 1 * 9 });
  const rough = new GeoBuffer();
  finish(pavementSteps(rough, cliff, { material: 'asphalt', poly: [[-190, -190], [190, -190], [190, 190], [-190, 190]] }));
  assert.ok(rough.idx.length / 3 <= 250000);
});
