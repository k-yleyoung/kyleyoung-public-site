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
const { buildSigns } = await import('../../public/golf/js/houses.js');
const { releaseGeometry } = await import('../../public/golf/js/gpu-release.js');
const { buildSurveyedPavement, pavementSteps } = await import('../../public/golf/js/surveyed-pavement.js');
const { broadPaving, broadPavingSteps } = await import('../../public/golf/js/paving-mesh.js');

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

test('main memory is let go when the graphics chip really has the numbers, and not before', () => {
  const feed = new UploadFeed({ initTexture() {} }, { bytes: 50000 });
  const mesh = block(4000, 'far'), { position, normal } = mesh.geometry.attributes;
  releaseGeometry(mesh.geometry);
  const { frame } = screen(feed, mesh);
  let done = 0;
  feed.add([mesh], 1, () => { done++; });
  feed.step();
  assert.deepEqual([position.array.length, normal.array.length], [12000, 12000], 'planned is not uploaded');
  frame();
  assert.deepEqual([position.array.length, normal.array.length], [0, 12000]);
  while (feed.pending) { feed.step(); if (feed.pending) frame(); }
  assert.deepEqual([normal.array.length, mesh.geometry.index.array.length, mesh.geometry.index.count, done], [0, 0, 4000, 1]);

  // Not drawn at all: shown whole, and still in main memory until three.js uploads it by itself.
  const other = block(4000, 'other');
  releaseGeometry(other.geometry);
  feed.add([other], 1, () => { done++; });
  feed.flush();
  assert.deepEqual([done, other.geometry.attributes.position.array.length], [2, 12000]);

  // Lost graphics while a block is part way up: all of it goes up again.
  const near = block(4000, 'near'), again = screen(feed, near);
  feed.add([near], 1, () => { done++; });
  feed.step();
  again.frame();
  again.up.clear();
  feed.lost();
  while (feed.pending) { feed.step(); if (feed.pending) assert.ok(again.frame() <= 50000); }
  assert.ok([...Object.values(near.geometry.attributes), near.geometry.index].every(a => again.up.has(a)));
});

test('a ground photo is on the graphics chip before its picture is closed, also when no frame is drawn', () => {
  for (const give of [feed => feed.flush(), feed => { while (feed.pending) feed.step(); }]) {
    const seen = [], picture = { width: 512, height: 512, open: true }, texture = { image: picture };
    const feed = new UploadFeed({ initTexture: t => seen.push(t.image.open) }, { bytes: 50000 });
    feed.addTexture(texture, 1, () => { picture.open = false; });
    give(feed);
    assert.deepEqual([seen, picture.open, feed.pending], [[true], false, 0]);
  }
});

test('signs share a sheet without touching each other, and it stays small enough for a phone', () => {
  const sign = (text, width, height, more) => ({ text, corners: [[0, 0, 0], [width, 0, 0], [width, height, 0], [0, height, 0]], ...more });
  const sheet = signs => {
    let size;
    const context = new Proxy({ measureText: text => ({ width: text.length * 20 }) }, { get: (o, k) => k in o ? o[k] : () => {}, set: (o, k, v) => (o[k] = v, true) });
    const mesh = buildSigns(signs, (width, height) => { size = [width, height]; return { width, height, getContext: () => context }; });
    const uv = mesh.geometry.attributes.uv;
    const rects = signs.map((_, i) => [uv.getX(i * 4) * size[0], (1 - uv.getY(i * 4 + 2)) * size[1], uv.getX(i * 4 + 1) * size[0], (1 - uv.getY(i * 4)) * size[1]]);
    return { size, rects };
  };
  const apart = ({ rects, size: [width, height] }) => {
    assert.ok(width <= 1024 && height <= 2048, `${width} x ${height}`);
    for (const [i, a] of rects.entries()) {
      assert.ok(a[0] >= -1e-3 && a[1] >= -1e-3 && a[2] <= width + 1e-3 && a[3] <= height + 1e-3, `sign ${i} is on the sheet`);
      for (const b of rects.slice(i + 1)) {
        const beside = a[2] + 7.9 <= b[0] || b[2] + 7.9 <= a[0], above = a[3] <= b[1] + 1e-3 || b[3] <= a[1] + 1e-3;
        assert.ok(beside || above, `${a} and ${b}`);
      }
    }
  };
  const few = sheet([sign('OPEN', 1, .5), sign('CAFE', 3, .5), sign('BANK', 6, 1), sign('SHOES', 2, .4)]);
  apart(few);
  for (const [i, aspect] of [2, 6, 6, 5].entries()) {
    const [x0, y0, x1, y1] = few.rects[i];
    assert.ok(Math.abs((x1 - x0) / (y1 - y0) - aspect) < 1e-3, 'as wide as the board, not stretched');
  }
  // One under the other, these would need a sheet of 40 x 64 rows, 1024 wide.
  const many = sheet(Array.from({ length: 40 }, (_, i) => sign('SHOP ' + i, 1 + i % 7, .5, i % 13 === 0 ? { mural: true } : {})));
  apart(many);
  const plain = sheet(Array.from({ length: 24 }, (_, i) => sign('STORE ' + i, 1 + i % 3, .5)));
  apart(plain);
  assert.ok(plain.size[0] * plain.size[1] < 384 * 24 * 64 * .8, 'side by side takes less room than one under the other');
});

test('the trains\' picture is painted as it goes up, a little per frame, once a train is near, and again after lost graphics', async () => {
  const { TrainView } = await import('../../public/golf/js/train-view.js');
  const { ATLAS } = await import('../../public/golf/js/train-livery.js');
  const before = globalThis.document, made = [];
  globalThis.document = { createElement: () => { const c = { width: 0, height: 0 }; c.context = new Proxy({ measureText: () => ({ width: 40 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) }, { get: (o, k) => k in o ? o[k] : () => {}, set: () => true }); c.getContext = () => c.context; made.push(c); return c; } };
  try {
    let sent = [], room = 0;
    const renderer = {
      initTexture: texture => { assert.equal(texture.source.dataReady, false, 'only its size'); room++; },
      copyTextureToTexture: (from, to, _, at) => sent.push({ x: at.x, y: at.y, width: from.image.width, height: from.image.height, small: to.mipmapsAutoUpdate }),
    };
    const feed = new UploadFeed(renderer, { bytes: 1e6 }), asked = [];
    const trains = new TrainView(new THREE.Scene(), (texture, pieces, priority) => { asked.push(priority); feed.addPicture(texture, pieces, priority); });
    const camera = new THREE.PerspectiveCamera();
    const body = z => ({ count: 1, dir: 1, consist: { cars: [{ type: 'hopper', length: 16, grime: 0.5, colour: 0x808080 }] }, x: [0], y: [0], z: [z], heading: [0], pitch: [0], roll: [0],
      th: [0, 0], tr: [0, 0], tx: [0, 0], ty: [0, 0], tz: [z, z], ts: [0, 0], couplerPivot() {} });
    const look = z => { trains.begin(camera); trains.draw(body(z), { night: 0 }); trains.end(); };
    look(3000);
    assert.deepEqual(asked, [], 'no train is near: nothing is painted');
    look(1800); look(900);
    assert.deepEqual(asked, [1800], 'before it is in view, and once');
    const all = () => {
      let most = 0, frames = 0;
      while (feed.pending) { const had = sent.length; feed.step(); frames++; most = Math.max(most, sent.slice(had).reduce((n, p) => n + p.width * p.height * 4, 0)); assert.ok(frames < 200); }
      assert.ok(most <= 1e6 && frames > 20, `${most} bytes in a frame, ${frames} frames`);
      const there = new Uint8Array((ATLAS / 64) ** 2);
      for (const { x, y, width, height } of sent) for (let v = y; v < y + height; v += 64) for (let u = x; u < x + width; u += 64) there[v / 64 * ATLAS / 64 + u / 64]++;
      assert.ok(there.every(n => n === 1), 'every part of it once');
      assert.deepEqual(sent.map(p => p.small), sent.map((_, i) => i === sent.length - 1), 'its smaller copies are made at the end');
    };
    all();
    assert.equal(room, 1);
    assert.ok(made.length === 1 && made[0].width === 0, 'one small canvas, let go');
    sent = [];
    feed.lost();
    all();
    trains.dispose();
    feed.lost();
    assert.equal(feed.pending, 0);
  } finally { globalThis.document = before; }
});

test('ground photos are fetched again after lost graphics, the closed pictures are never sent twice', async () => {
  const had = { createImageBitmap: globalThis.createImageBitmap, fetch: globalThis.fetch };
  const asked = [], sent = [], wait = () => new Promise(resolve => setTimeout(resolve, 0));
  globalThis.fetch = async url => { asked.push(String(url)); return { ok: true, blob: async () => ({}) }; };
  globalThis.createImageBitmap = async () => ({ width: 64, height: 64, open: true, close() { this.open = false; } });
  const page = new EventTarget();
  const renderer = { capabilities: { getMaxAnisotropy: () => 1 }, domElement: page, initTexture: texture => { assert.ok(texture.image.open, 'a closed picture is black'); sent.push(texture); } };
  const feed = new UploadFeed(renderer), world = makeWorld();
  const ground = createGround(world, {}, QUALITY.high, { dataUrl: 'http://127.0.0.1/', renderer, feed });
  for (const t of ground.tiles) t.path ??= 'tile-{col}-{row}.jpg';
  const run = async until => {
    for (let i = 0; i < 400 && !until(); i++) { ground.update(0, 0, 1 / 60); if (feed.pending) feed.flush(); await wait(); }
    assert.ok(until());
  };
  const photos = () => ground.tiles.filter(t => t.state === 'loaded');
  try {
    await run(() => photos().length && !ground.tiles.some(t => t.state === 'loading'));
    const before = photos(), old = before.map(t => t.tex);
    assert.ok(old.every(texture => !texture.image.open), 'the graphics chip has them, main memory does not');
    page.dispatchEvent(new Event('webglcontextrestored'));
    assert.ok(before.every(t => t.tex === null && t.material.uniforms.uHasTile.value === 0 && t.material.uniforms.tTile.value === null), 'the plain ground until the photo is back');
    const count = asked.length;
    await run(() => before.every(t => t.state === 'loaded' && t.fade === 1));
    assert.ok(asked.length >= count + before.length && before.every(t => !old.includes(t.tex) && sent.includes(t.tex) && t.material.uniforms.tTile.value === t.tex));
  } finally {
    ground.dispose();
    Object.assign(globalThis, had);
  }
});

test('a phone decodes its ground photos at 512 pixels, other screens at full size', async () => {
  const had = { createImageBitmap: globalThis.createImageBitmap, fetch: globalThis.fetch };
  globalThis.fetch = async () => ({ ok: true, blob: async () => ({}) });
  try {
    for (const phone of [true, false]) {
      const asked = [];
      globalThis.createImageBitmap = async (_, options) => { asked.push(options); return { width: 64, height: 64, close() {} }; };
      const renderer = { capabilities: { getMaxAnisotropy: () => 1 }, domElement: new EventTarget(), initTexture() {} };
      const feed = new UploadFeed(renderer), world = makeWorld();
      if (phone) world.course.phone = true;
      const ground = createGround(world, {}, phone ? QUALITY.low : QUALITY.high, { dataUrl: 'http://127.0.0.1/size-' + phone + '/', renderer, feed });
      for (const t of ground.tiles) t.path ??= 'tile-{col}-{row}.jpg';
      try {
        for (let i = 0; i < 400 && !ground.tiles.some(t => t.state === 'loaded'); i++) {
          ground.update(0, 0, 1 / 60);
          if (feed.pending) feed.flush();
          await new Promise(resolve => setTimeout(resolve, 0));
        }
        assert.ok(ground.tiles.some(t => t.state === 'loaded') && asked.length);
        for (const o of asked) {
          assert.deepEqual([o.resizeWidth, o.resizeHeight], phone ? [512, 512] : [undefined, undefined]);
          assert.equal(o.premultiplyAlpha, 'none');
        }
      } finally { ground.dispose(); }
    }
  } finally { Object.assign(globalThis, had); }
});

test('ground on its way to the graphics chip leaves no hole', () => {
  const feed = new UploadFeed({ initTexture() {} });
  const ground = createGround(makeWorld(), {}, QUALITY.high, { dataUrl: '/golf/data2/', feed });
  const meshes = () => ground.group.children.filter(o => o !== feed.mesh && o.name.startsWith('ground '));
  const covered = () => ground.tiles.every(t => t.far.visible !== t.chunks.every(c => c.meshes.filter(m => m?.visible).length === 1));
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

test('crossing a town at speed: every building is there in every frame, once', async () => {
  // Enough of a browser for the textures; nothing looks at the pictures.
  const canvas = () => {
    const c = { width: 300, height: 150, style: {}, addEventListener() {} };
    const context = new Proxy({
      canvas: c,
      getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
      measureText: text => ({ width: text.length * 20 }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
    }, { get: (o, k) => k in o ? o[k] : () => {}, set: (o, k, v) => (o[k] = v, true) });
    c.getContext = () => context;
    return c;
  };
  const load = THREE.TextureLoader.prototype.load, before = globalThis.document;
  globalThis.document = { createElement: canvas, createElementNS: canvas };
  THREE.TextureLoader.prototype.load = (url, done) => {
    const texture = new THREE.Texture(Object.assign(canvas(), { width: 64, height: 64 }));
    setTimeout(() => done?.(texture), 1);
    return texture;
  };
  const { createWorldView } = await import('../../public/golf/js/worldview.js');
  const buildings = [];
  for (let x = -180; x <= 170; x += 25) for (let z = -180; z <= 170; z += 25) {
    buildings.push({ id: buildings.length + 1, kind: 'house', height: 4, ridge: 6, roof: 'gable', poly: [[x, z], [x + 9, z], [x + 9, z + 12], [x, z + 12]] });
  }
  const trees = new Float32Array(buildings.flatMap(({ poly: [[x, z]] }) => [x - 5, z - 5, 9, 3, 0]));
  const world = makeWorld({ buildings, trees }), scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 7000);
  const page = new EventTarget();
  const renderer = { initTexture() {}, capabilities: { getMaxAnisotropy: () => 1 }, domElement: page };
  let view = null;
  try {
    view = await createWorldView({ world, scene, renderer, camera, quality: 'high', dataUrl: '/d/' });
    const group = scene.getObjectByName('buildings');
    const cells = new Set();
    /** Each block shows either its close version or its part of the distant tile. */
    const check = when => {
      const near = new Set(), far = new Map();
      for (const mesh of group.children) {
        const [, kind, tile, cell] = /^buildings (near|far) (\d+,\d+),?(\d+)?/.exec(mesh.name) ?? [];
        if (kind === 'near') cells.add(`${tile},${cell}`);
        if (!mesh.visible || !mesh.frustumCulled) continue; // hidden, or in its empty first draw
        if (kind === 'near') near.add(`${tile},${cell}`);
        if (kind === 'far') far.set(tile, mesh.material.uniforms.uHide.value);
      }
      for (const key of cells) {
        const [col, row, cell] = key.split(','), hidden = far.get(`${col},${row}`);
        const distant = hidden !== undefined && !(hidden >> cell & 1);
        assert.notEqual(near.has(key), distant, `${key} ${when}`);
      }
      return near.size;
    };
    let up = new WeakSet();
    const send = attribute => {
      if (!attribute || up.has(attribute)) return;
      if (attribute.count) assert.ok(attribute.array.length, 'nothing is let go before it is up');
      up.add(attribute);
      attribute.onUploadCallback?.();
    };
    const draw = () => scene.traverseVisible(mesh => {
      if (!mesh.isMesh || mesh.isInstancedMesh) return;
      for (const attribute of Object.values(mesh.geometry.attributes)) send(attribute);
      if (mesh.name === 'upload feed' || !/^(buildings|ground|street|signs)/.test(mesh.name)) return;
      mesh.onBeforeRender(renderer, scene, camera, mesh.geometry, mesh.material);
      send(mesh.geometry.index);
      mesh.onAfterRender(renderer, scene, camera, mesh.geometry, mesh.material);
    });
    const frame = (x, z) => {
      camera.position.set(x, 12, z);
      camera.updateMatrixWorld();
      view.update(x, z, 1 / 60);
      draw();
    };
    await view.ready(-190, -190);
    assert.ok(check('on arrival') > 4);
    let least = Infinity;
    for (let i = 0; i <= 500; i++) {
      const at = -190 + i * 45 / 60;
      frame(at, at);
      if (i === 200) assert.equal(view.replaceBuilding(100, null), true);
      least = Math.min(least, check(`at ${at.toFixed(0)}`));
    }
    assert.ok(cells.size > 30 && least > 4);
    for (let i = 0; i < 400 && view.stats().pending; i++) frame(185, 185);
    assert.equal(view.stats().pending, 0);
    check('at rest');

    // The browser takes the graphics away and gives them back: what was let go is built again.
    const far = () => group.children.filter(mesh => mesh.name.startsWith('buildings far'));
    const old = far();
    assert.ok(old.length && old.some(mesh => !mesh.geometry.attributes.position.array.length), 'distant buildings were let go');
    up = new WeakSet();
    page.dispatchEvent(new Event('webglcontextrestored'));
    for (let i = 0; i < 400 && (i < 2 || view.stats().pending); i++) frame(185, 185);
    assert.equal(view.stats().pending, 0);
    assert.ok(far().length === old.length && far().every(mesh => !old.includes(mesh)));
    check('after lost graphics');

    // Fast travel back to where the drive began: built in the dark, with no frame drawn meanwhile.
    const { Arrival } = await import('../../public/golf/js/arrival.js');
    const fades = [], arrival = new Arrival({ view, hud: { setFade: f => fades.push(f), setFadeText() {} } });
    const now = performance.now;
    let looks = 0, there = false, dark = 0;
    performance.now = () => now.call(performance) + looks++ / 4; // a slow computer
    try {
      void arrival.to(-190, -190).then(() => { there = true; });
      assert.ok(arrival.building, 'the screen is dark before the next frame');
      assert.deepEqual(fades, [1]);
      while (!there) {
        await new Promise(resolve => setTimeout(resolve, 5));
        if (there) break;
        if (arrival.building) continue;
        assert.ok(arrival.dark, 'it stays dark until the city is there');
        frame(-190, -190);
        dark++;
      }
      assert.ok(dark > 2, `${dark} frames drawn in the dark`);
      assert.equal(arrival.dark, false);
      assert.ok(check('after fast travel') > 4);
      frame(-190, -190);
      assert.equal(view.stats().pending, 0, 'nothing is left to appear in the light');
      await arrival.to(-150, -150);
      assert.deepEqual(fades, [1], 'a short hop stays in the light');

      // So much to do that it takes too long: the light comes back with what is near, and all of that is up.
      page.dispatchEvent(new Event('webglcontextrestored'));
      up = new WeakSet();
      let t = now.call(performance), left = null;
      performance.now = () => t += 1.5;
      const settled = arrival.built;
      arrival.built = function () { left = view.stats().pending; settled.call(this); };
      there = false;
      void arrival.to(185, 185).then(() => { there = true; });
      while (!there) {
        await new Promise(resolve => setTimeout(resolve, 1));
        if (!there && !arrival.building) frame(185, 185);
      }
      assert.ok(left > 0, `${left} pieces left`);
      const shown = check('back in the light');
      for (let i = 0; i < 900 && view.stats().pending; i++) frame(185, 185);
      assert.equal(view.stats().pending, 0);
      assert.ok(shown > 4 && shown === check('later'), 'no block nearby comes after the light');
    } finally { performance.now = now; }
  } finally {
    view?.dispose();
    THREE.TextureLoader.prototype.load = load;
    globalThis.document = before;
  }
});

test('a parking lot is laid in short steps, exactly as in one go', () => {
  let heights = 0;
  const world = { heightAt(x, z) { heights++; return Math.sin(x / 9) * Math.cos(z / 13); } };
  // A frayed outline round 180 x 140 m, with islands in it.
  const rim = Array.from({ length: 300 }, (_, i) => { const a = i / 300 * Math.PI * 2, r = 1 + .06 * Math.sin(i * 1.7); return [90 * r * Math.cos(a), 70 * r * Math.sin(a)]; });
  const islands = Array.from({ length: 12 }, (_, i) => { const x = -50 + i % 4 * 30, z = -30 + Math.floor(i / 4) * 28; return [[x, z], [x + 9.3, z + 1], [x + 9, z + 3.2], [x, z + 2]]; });
  const whole = [], sliced = [];
  broadPaving((...piece) => whole.push(piece), world, rim, islands, .06);
  const all = heights;
  let steps = 0, most = 0, before = heights = 0, drawn = 0;
  for (const lot = broadPavingSteps((...piece) => sliced.push(piece), world, rim, islands, .06); !lot.next().done; steps++) {
    most = Math.max(most, heights - before, 5 * (sliced.length - drawn));
    before = heights;
    drawn = sliced.length;
  }
  assert.deepEqual(sliced, whole);
  assert.ok(steps > 20 && most < 2500 && all > 5 * most, `${steps} pauses, ${most} of ${all} heights in one step`);
});
