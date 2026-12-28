import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';

const THREE = await import('three');
const { UploadFeed } = await import('../../public/golf/js/stream-work.js');

// Two 36-byte attributes fit in a 72-byte frame, but the 6-byte index has to wait.
function block(normals = true) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  if (normals) geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));
  geometry.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2]), 1));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  mesh.visible = false;
  mesh.castShadow = true;
  return mesh;
}

// Only the listed meshes get a draw. A fresh context has no resident attributes, even
// if the previous context had drawn the same mesh immediately before the loss.
function context(feed, revealed = () => false) {
  const resident = new Set();
  const draw = (...meshes) => {
    const sends = [];
    function send(attribute) {
      if (resident.has(attribute)) return;
      resident.add(attribute);
      sends.push(attribute.array.byteLength);
      attribute.onUploadCallback();
    }
    for (const attribute of Object.values(feed.mesh.geometry.attributes)) send(attribute);
    for (const mesh of meshes) {
      if (!mesh.visible) continue;
      mesh.onBeforeRender();
      assert.equal(mesh.geometry.drawRange.count, revealed() ? Infinity : 0);
      for (const attribute of Object.values(mesh.geometry.attributes)) send(attribute);
      send(mesh.geometry.index);
      mesh.onAfterRender();
    }
    return sends;
  };
  draw.resident = ({ geometry }) => resident.has(geometry.index)
    && Object.values(geometry.attributes).every(attribute => resident.has(attribute));
  return draw;
}

// As in a near cell, neither member is shown until both empty draws have retired.
function cell() {
  const feed = new UploadFeed({ initTexture() {} }, { bytes: 72 });
  const first = block(), second = block(), reveals = [];
  const newContext = () => context(feed, () => reveals.length > 0);
  let draw = newContext();
  feed.add([first, second], 10, () => {
    reveals.push([draw.resident(first), draw.resident(second)]);
    first.visible = second.visible = true;
  });
  function frame() {
    feed.step();
    return draw(first, second); // includes ordinary visible draws after the callback
  }
  function retireFirst() {
    assert.deepEqual(frame(), [36, 36]);
    assert.deepEqual(frame(), [36, 6]); // carrier first, then the first block's index
    assert.deepEqual([draw.resident(first), draw.resident(second)], [true, false]);
    feed.step(); // retire the first block and prime the second, before its draw
    assert.deepEqual([first.visible, second.visible, feed.pending, reveals.length], [false, true, 1, 0]);
  }
  function lose() {
    feed.lost();
    draw = newContext();
  }
  return { feed, first, second, reveals, frame, retireFirst, lose };
}

test('two 78-byte blocks stay within 72 bytes per frame through recovery and visible reveal', () => {
  for (const losses of [1, 2]) {
    const { feed, second, reveals, frame, retireFirst, lose } = cell();
    for (let i = 0; i < losses; i++) {
      retireFirst();
      const before = second.onBeforeRender, after = second.onAfterRender;
      lose();
      if (losses === 2) {
        before();
        after();
        assert.equal(second.geometry.drawRange.count, Infinity);
        assert.equal(feed.up.has(second.geometry.attributes.normal), false);
      }
    }
    const frames = [frame(), frame(), frame(), frame(), frame()];
    assert.deepEqual(frames, [[36, 36], [36, 6], [36, 6], [], []]);
    assert.deepEqual(reveals, [[true, true]], 'both sets of buffers resident at the only reveal');
    assert.equal(feed.pending, 0);
    lose();
    assert.equal(feed.pending, 0, 'a revealed cell no longer belongs to the feed');
  }
});

test('a retired building and its signs recover between nearer and farther transfers', () => {
  const building = block(), signs = block(false), sends = [], events = [];
  const sheet = new THREE.CanvasTexture({ width: 4, height: 2 });
  signs.material.map = sheet;
  let uploaded = false, shown = false;
  const feed = new UploadFeed({
    initTexture(texture) {
      sends.push(texture.image.width * texture.image.height * 4);
      if (texture === sheet) uploaded = true;
    },
  }, { bytes: 72 });
  let draw = context(feed, () => shown);
  feed.add([building, signs], 10, () => {
    assert.ok(uploaded && draw.resident(building) && draw.resident(signs));
    events.push('cell');
    shown = building.visible = signs.visible = true;
  });
  function frame() {
    sends.length = 0;
    feed.step();
    return sends.concat(draw(building, signs));
  }
  assert.deepEqual(frame(), [36, 36]);
  assert.deepEqual(frame(), [32, 6]);
  feed.step(); // building retired, sign map sent, sign geometry primed
  feed.addTexture({ image: { width: 2, height: 1 } }, 1, () => events.push('near'));
  feed.addPortions([{ bytes: 64, send() { sends.push(64); } }], 20, () => events.push('far'));
  feed.lost();
  uploaded = false;
  draw = context(feed, () => shown);
  // Only 30 bytes remain after priming the building, so the 32-byte map must wait.
  assert.deepEqual([frame(), frame(), frame(), frame(), frame()], [
    [8, 36], [36, 6], [32, 36], [64, 6], [],
  ]);
  assert.deepEqual(events, ['near', 'far', 'cell']);
  assert.equal(feed.pending, 0);
});

test('cancelling an unfinished cell cannot resurrect a retired sibling or hold up another block', () => {
  for (const action of ['drop retired', 'dispose retired', 'drop pending', 'drop while carrying']) {
    const { feed, first, second, reveals, frame, retireFirst, lose } = cell();
    retireFirst();
    lose();
    if (action === 'drop while carrying') {
      assert.deepEqual(frame(), [36, 36]);
      feed.step(); // first primed, second on the carrier
      assert.equal(feed.waiting, 1);
    } else retireFirst();
    const next = block(false);
    let done = 0;
    feed.add([next], 20, () => done++);
    if (action === 'dispose retired') first.geometry.dispose();
    else feed.drop(action === 'drop retired' ? first : second);
    assert.deepEqual([feed.waiting, feed.pending, first.visible, second.visible], [0, 1, false, false]);
    lose();
    const draw = context(feed);
    feed.step();
    assert.deepEqual(draw(first, second, next), [36, 6]);
    feed.step();
    assert.deepEqual([reveals.length, done, feed.pending], [0, 1, 0]);
  }
});

test('a completion can drop another primed group without stopping the queue', () => {
  const feed = new UploadFeed({ initTexture() {} }, { bytes: 126 });
  const first = block(false), second = block(false), trigger = block(false), next = block(false);
  const draw = context(feed), events = [];
  feed.add([first, second], 1, () => assert.fail('cancelled group revealed'));
  feed.add([trigger], 2, () => { events.push('trigger'); feed.drop(first); });
  feed.add([next], 3, () => events.push('next'));
  feed.step();
  assert.deepEqual(draw(first, second, trigger, next), [36, 6, 36, 6, 36, 6]);
  feed.step();
  assert.deepEqual(draw(first, second, trigger, next), [36, 6]);
  feed.step();
  assert.deepEqual(events, ['trigger', 'next']);
  assert.equal(feed.pending, 0);
});

test('after loss between draws, both meshes share the frame budget behind nearer work', () => {
  const events = [], frames = [], sends = [];
  const feed = new UploadFeed({
    initTexture(t) {
      sends.push(t.image.width * t.image.height * 4);
      events.push('texture');
    },
  }, { bytes: 72 });
  const large = block(), small = block(false), before = large.onBeforeRender;
  const old = context(feed);
  feed.add([large, small], 30, () => events.push('group'));
  feed.step();
  assert.deepEqual(old(), [36, 36]);
  feed.step();
  assert.deepEqual(old(small), [36, 6]); // the large mesh was primed but missed its draw
  feed.addPortions([20, 56].map(size => ({
    bytes: size, send() { sends.push(size); events.push(size); },
  })), 1, () => events.push('strip'));
  feed.addTexture({ image: { width: 4, height: 1 } }, 1, () => events.push('closed'));

  feed.lost();
  assert.equal(large.onBeforeRender, before);
  assert.deepEqual([large.visible, small.visible, large.castShadow, large.frustumCulled], [false, false, true, true]);
  const draw = context(feed);
  for (let i = 0; i < 5; i++) {
    sends.length = 0;
    feed.step();
    frames.push([sends.concat(draw(large, small)), feed.pending, feed.waits(2)]);
  }
  assert.deepEqual(frames, [
    [[20], 4, true],         // 56 cannot fit in the remaining 52
    [[56, 16], 2, false],    // finish the strip, then the equal-priority texture
    [[36, 36], 2, false],    // carry both large attributes again
    [[6, 36, 6], 2, false],  // large index and the entire small mesh
    [[], 0, false],
  ]);
  assert.deepEqual(events, [20, 56, 'strip', 'texture', 'closed', 'group']);
  assert.equal(large.onBeforeRender, before);
});

test('a lost carrier yields to a nearer arrival and cannot acknowledge a later attempt', () => {
  const events = [], feed = new UploadFeed({ initTexture() { events.push('init'); } }, { bytes: 72 });
  const mesh = block(), { position, normal } = mesh.geometry.attributes;
  const original = () => events.push('position');
  position.onUpload(original);
  normal.onUpload(() => events.push('normal'));
  feed.add([mesh], 40, () => events.push('mesh'));
  feed.step();
  const stale = position.onUploadCallback;
  feed.addTexture({ image: { width: 5, height: 4 } }, 5, () => events.push('ready'));
  feed.lost();
  assert.equal(position.onUploadCallback, original);
  feed.step(); // the indivisible 80-byte texture gets a frame of its own
  assert.deepEqual(events, ['init', 'ready']);
  assert.equal(feed.waiting, 0);
  feed.step();
  stale.call(position);
  assert.equal(feed.waiting, 2);
  position.onUploadCallback();
  feed.step();
  assert.deepEqual([feed.waiting, mesh.visible], [1, false]);
  normal.onUploadCallback();
  feed.step();
  assert.equal(mesh.visible, true);
  mesh.onBeforeRender();
  mesh.onAfterRender();
  feed.step();
  assert.deepEqual(events, ['init', 'ready', 'position', 'normal', 'mesh']);
  assert.deepEqual([feed.waiting, feed.pending], [0, 0]);
});

test('dropping a primed block leaves the next block on the carrier', () => {
  const feed = new UploadFeed({ initTexture() {} }, { bytes: 72 });
  const draw = context(feed), leaving = block(), arriving = block();
  let done = 0;
  feed.add([leaving], 1, () => assert.fail('cancelled block completed'));
  feed.add([arriving], 2, () => done++);
  feed.step();
  assert.deepEqual(draw(), [36, 36]);
  feed.step(); // prime the first index and stage the next position
  feed.drop(leaving);
  assert.deepEqual([leaving.visible, feed.pending, feed.waiting], [false, 1, 1]);
  feed.step(); // still waiting for a draw
  assert.deepEqual(draw(arriving), [36]);
  feed.step();
  assert.deepEqual(draw(arriving), [36, 6]);
  feed.step();
  assert.deepEqual([done, feed.pending], [1, 0]);
});

test('two resets keep only unsent strip portions and the live tile texture', () => {
  const events = [], cancelled = { image: { width: 1, height: 1 } };
  const live = { image: { width: 2, height: 2 }, open: true };
  const feed = new UploadFeed({
    initTexture(texture) {
      assert.equal(texture, live);
      assert.equal(texture.open, true);
      events.push('upload');
    },
  }, { bytes: 72 });
  feed.addPortions([48, 32, 24].map(size => ({
    bytes: size, send() { events.push(size); },
  })), 1, () => events.push('strip'));
  feed.addTexture(cancelled, 2, () => assert.fail('tile left range'));
  feed.addTexture(live, 3, () => { live.open = false; events.push('close'); });
  feed.step();
  assert.deepEqual(events, [48]);
  feed.drop(cancelled);
  feed.lost();
  feed.lost();
  assert.equal(feed.pending, 2);
  feed.step(); // 32 + 24 + 16
  assert.deepEqual(events, [48, 32, 24, 'strip', 'upload', 'close']);
  assert.equal(feed.pending, 0);
});

test('a sign sheet restarts at row zero even after its last band was sent', () => {
  const saved = globalThis.document;
  try {
    // Lose the context mid-sheet, between sheet and geometry, or at the empty draw.
    for (const steps of [1, 2, 3]) {
      const rows = [], copies = [], frames = [], sends = [];
      let allocations = 0, done = 0;
      const canvas = { width: 6, height: 5 };
      globalThis.document = { createElement: () => ({ getContext: () => ({
        drawImage(source, x, y, width, height) {
          assert.equal(source, canvas);
          rows.push([y, height]);
        },
      }) }) };
      const mesh = block(false), sheet = new THREE.CanvasTexture(canvas);
      mesh.material.map = sheet;
      const feed = new UploadFeed({
        initTexture(texture) {
          assert.equal(texture, sheet);
          assert.equal(texture.source.dataReady, false);
          allocations++;
        },
        copyTextureToTexture(from, to) {
          assert.equal(to, sheet);
          sends.push(from.image.width * from.image.height * 4);
          copies.push(to.mipmapsAutoUpdate);
        },
      }, { bytes: 72 });
      feed.add([mesh], 1, () => done++);
      for (let i = 0; i < steps; i++) feed.step();
      feed.lost();
      rows.length = copies.length = 0;
      const draw = context(feed);
      for (let i = 0; i < 4; i++) {
        sends.length = 0;
        feed.step();
        frames.push(sends.concat(draw(mesh)));
      }
      assert.deepEqual(frames, [[72], [48], [36, 6], []]);
      assert.deepEqual(rows, [[0, 3], [3, 2]]);
      assert.deepEqual(copies, [false, true]);
      assert.deepEqual([allocations, sheet.source.dataReady, done, feed.pending], [2, true, 1, 0]);
    }
  } finally { globalThis.document = saved; }
});

test('stall fallback, drop and disposal detach unacknowledged attributes without firing their hooks', () => {
  for (const action of ['stall', 'drop', 'dispose']) {
    const feed = new UploadFeed({ initTexture() {} }, { bytes: 72 });
    const mesh = block(), { position } = mesh.geometry.attributes;
    const original = () => assert.fail('the carrier never rendered');
    position.onUpload(original);
    let done = 0;
    feed.add([mesh], 1, () => done++);
    feed.step();
    if (action === 'stall') {
      for (let i = 0; i < 90; i++) feed.step();
      assert.deepEqual([feed.waiting, feed.pending, done], [2, 1, 0]);
      feed.step();
    } else if (action === 'drop') feed.drop(mesh);
    else feed.dispose();
    assert.equal(position.onUploadCallback, original);
    assert.equal(feed.up.has(position), false);
    assert.deepEqual([feed.waiting, feed.pending, done], [0, 0, action === 'stall' ? 1 : 0]);
  }
});
