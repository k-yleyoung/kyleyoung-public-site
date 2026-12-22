import test from 'node:test';
import assert from 'node:assert/strict';
import './three-register.mjs';
import { dataFiles, makeCourse } from './helpers.mjs';
import { readMapFiles, WorldLoadError } from '../../public/golf/js/map-files.js';
import { World, assembleWorld } from '../../public/golf/js/world.js';
const { normalTexture } = await import('../../public/golf/js/terrain.js');
const THREE = await import('three');
const { surfaceStream } = await import('../../public/golf/js/worldview.js');

test('the independent reader fetches the admitted city once, before world assembly', async () => {
  const source = dataFiles();
  const requests = [], progress = [];
  const files = await readMapFiles('/test/', f => progress.push(f), async url => {
    const path = url.slice(6);
    requests.push(path);
    return source[path] ? new Response(source[path]) : new Response(null, { status: 404 });
  });
  assert.equal(requests.length, new Set(requests).size);
  assert.equal(requests.filter(s => s.endsWith('/area.json')).length, 8);
  assert.equal(progress.at(-1), 1);
  assert.ok(progress.every((f, i) => f >= (progress[i-1] ?? 0) && f <= 1));
  const world = assembleWorld(files);
  assert.equal(world.terrainHeightAt(0, 0), 10);
  assert.deepEqual([...world.trees], [1, 2, 12, 4, 0]);
});

test('an unreadable required survey names the failed file even with other regions in flight', async () => {
  const source = dataFiles();
  await assert.rejects(readMapFiles('/', null, async url => {
    if (url === '/north-chillicothe/area.json') return new Response('bad JSON');
    return source[url.slice(1)] ? new Response(source[url.slice(1)]) : new Response(null, { status: 404 });
  }), err => err instanceof WorldLoadError && err.file === 'north-chillicothe/area.json');
});

test('fast outer normals match all four height probes at every texel, including the seam and borders', () => {
  const { course, heights, surface } = makeCourse({
    minHeight: 200.07,
    height: (x,z) => 225 + 9 * Math.sin(x / 7.1) + 6 * Math.cos(z / 13) + .00013 * x * z,
  });
  const world = new World(course, heights, surface, new Float32Array());
  const read = world.terrainHeightAt.bind(world);
  for (const { x0, z0, w, h, cell } of [course.height.outer, course.height.inner]) {
    const fast = normalTexture(world, x0, z0, w, h, cell);
    const reference = normalTexture({ terrainHeightAt: read }, x0, z0, w, h, cell);
    assert.deepEqual(fast.image.data, reference.image.data);
    fast.dispose();
    reference.dispose();
  }
  world.terrainHeightAt = () => 1;
  assert.equal(world.terrainGrid(), null);
});

test('the clubhouse skips distant surfaces, approaches request once and late resources are released', async () => {
  const requests = [], painted = [], disposed = [];
  const stream = surfaceStream(async file => {
    requests.push(file);
    return { image: file, dispose: () => disposed.push(file) };
  });
  const band = { minZ: 404, maxZ: 4244 };
  stream.add({ ...band, seam: 1440, maxX: 3392 }, 'fields', img => painted.push(img));
  stream.add({ ...band, seam: 3392, maxX: 5696 }, 'airport', img => painted.push(img));
  stream.add({ minX: -2752, seam: -1472, minZ: 916, maxZ: 2196 }, 'west', img => painted.push(img));
  stream.update(160, 215);
  stream.update(-235, -921);
  assert.deepEqual(requests, []);
  stream.update(-945, 1100);
  stream.update(-950, 1110);
  stream.update(1120, 470);
  await Promise.resolve();
  assert.deepEqual(painted, ['west', 'fields']);
  stream.update(5103, 3018);
  stream.dispose();
  await Promise.resolve();
  assert.deepEqual(requests, ['west', 'fields', 'airport']);
  assert.deepEqual(disposed, requests);
  assert.deepEqual(painted, ['west', 'fields']);
});

test('a late strip never sends its whole atlas again, and the atlas is free when none is left', async () => {
  const waiting = new Map(), painted = [], settle = () => new Promise(resolve => setImmediate(resolve));
  const stream = surfaceStream(file => new Promise((resolve, reject) => {
    waiting.set(file, ok => (ok ? resolve({ image: file, dispose() {} }) : reject(new Error('offline'))));
  }));
  const cover = new THREE.Texture(), finish = new THREE.Texture(), free = [];
  cover.onUpdate = () => free.push('cover');
  finish.onUpdate = () => free.push('finish');
  const far = { minX: 9000, seam: 9000, minZ: 0, maxZ: 10 };
  for (const name of ['west', 'east']) stream.add(far, name, img => painted.push(img), cover);
  stream.add(far, 'lots', img => painted.push(img), finish);
  assert.ok(!stream.update(0, 0));
  assert.equal(waiting.size, 0);
  assert.ok(!stream.update(0, 0, Infinity));
  assert.equal(waiting.size, 3);
  waiting.get('west')(true);
  waiting.get('lots')(false);
  await settle();
  assert.deepEqual([painted, cover.version, stream.busy(cover), stream.busy(finish)], [['west'], 0, true, true]);
  assert.deepEqual(free, []);
  waiting.get('east')(true);
  await settle();
  assert.deepEqual([painted, cover.version, stream.busy(cover), free], [['west', 'east'], 0, false, ['cover']]);
  assert.ok(!stream.update(0, 0, Infinity), 'the strip that failed is asked for once more, later');
  const now = performance.now;
  performance.now = () => now.call(performance) + 16000;
  try { stream.update(0, 0, Infinity); } finally { performance.now = now; }
  waiting.get('lots')(false);
  await settle();
  assert.deepEqual([finish.version, stream.busy(finish), free], [0, false, ['cover', 'finish']], 'without it the atlas stays as it is, and can be let go');
  assert.ok(stream.update(0, 0, Infinity));
  stream.dispose();
});

test('Dale retains a 60 m skyline rocket and paired fins before the large stack arrives', async () => {
  const { padSilhouette } = await import('../../public/golf/js/launch-lod.js');
  const mesh = padSilhouette();
  try {
    mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox;
    assert.equal(min.y, 0);
    assert.equal(max.y, 60);
    assert.ok(min.z < -4.75 && max.z > 4.75);
    assert.ok(mesh.geometry.attributes.position.count <= 1800);
    assert.equal(mesh.geometry.attributes.color.count, mesh.geometry.attributes.position.count);
  } finally {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});
