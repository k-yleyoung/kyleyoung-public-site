// A strip of the ground pictures that arrives while the player is on the way: only the strip is painted and sent, in
// portions, and the plants learn what is on it without reading the big canvases back from the graphics chip.
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';

// ---------- a 2D canvas stand-in, nearest pixel, that counts what is read from it ----------
class Canvas {
  #w = 0; #h = 0;
  constructor() { this.data = new Uint8ClampedArray(0); this.reads = 0; this.dx = this.dy = 0; }
  get width() { return this.#w; }
  set width(v) { this.#w = v; this.data = new Uint8ClampedArray(this.#w * this.#h * 4); }
  get height() { return this.#h; }
  set height(v) { this.#h = v; this.data = new Uint8ClampedArray(this.#w * this.#h * 4); }
  getContext() {
    return this.ctx ??= {
      canvas: this,
      setTransform: (a, b, c, d, x, y) => { this.dx = x; this.dy = y; },
      clearRect: () => { this.data.fill(0); },
      drawImage: (image, ...at) => {
        image.reads = (image.reads ?? 0) + 1;
        const [sx, sy, sw, sh, dx, dy, dw, dh] = at.length > 4 ? at : [0, 0, image.width, image.height, at[0], at[1], at[2] ?? image.width, at[3] ?? image.height];
        for (let y = 0; y < this.#h; y++) {
          for (let x = 0; x < this.#w; x++) {
            const u = Math.floor((x + 0.5 - dx - this.dx) * sw / dw), v = Math.floor((y + 0.5 - dy - this.dy) * sh / dh);
            if (u < 0 || v < 0 || u >= sw || v >= sh) continue;
            const s = ((sy + v) * image.width + sx + u) * 4;
            this.data.set(image.data.subarray(s, s + 4), (y * this.#w + x) * 4);
          }
        }
      },
      getImageData: (x, y, w, h) => {
        this.reads++;
        const data = new Uint8ClampedArray(w * h * 4);
        for (let r = 0; r < h; r++) data.set(this.data.subarray(((y + r) * this.#w + x) * 4, ((y + r) * this.#w + x + w) * 4), r * w * 4);
        return { data };
      },
    };
  }
}
globalThis.document ??= { createElement: () => new Canvas() };

const THREE = await import('three');
const { atlasBits, atlasPixels, lawnMask } = await import('../../public/golf/js/grass.js');
const { stripPortions } = await import('../../public/golf/js/atlas-memory.js');
const { surfaceStream } = await import('../../public/golf/js/worldview.js');
const { UploadFeed } = await import('../../public/golf/js/stream-work.js');

/** Pixels alike (node's own comparison would list every difference). */
const same = (a, b, message) => assert.ok(a.length === b.length && Buffer.from(a.buffer).equals(Buffer.from(b.buffer)), message);

let seed = 11;
const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
function picture(width, height, block) {
  const canvas = Object.assign(new Canvas(), { width, height }), at = [];
  for (let k = 0; k < Math.ceil(width / block) * Math.ceil(height / block); k++) at.push([rand() * 256, rand() * 256, rand() < 0.6 ? 20 : rand() * 256, 255]);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) canvas.data.set(at[Math.floor(y / block) * Math.ceil(width / block) + Math.floor(x / block)], (y * width + x) * 4);
  return canvas;
}
const BOUNDS = { minX: -300, maxX: 180, minZ: -200, maxZ: 160 }; // 4 m per cover pixel, 2 m per finish pixel
const LEVELS = { cover: [[2, 56], [1, 140]], finish: [[0, 82]] };

/** The two atlases as the city loads them, a late strip for each, and a graphics chip that takes both. */
function atlases(bytes = 8000) {
  seed = 11;
  const canvases = { cover: picture(120, 90, 3), finish: picture(240, 180, 5) }, chip = new Map(), sent = [];
  const texture = Object.fromEntries(Object.entries(canvases).map(([k, canvas]) => [k, Object.assign(new THREE.Texture(canvas), { flipY: false })]));
  const renderer = {
    initTexture: (t) => { if (!chip.has(t)) chip.set(t, t.image.data.slice()); },
    copyTextureToTexture: (from, to, region, at) => {
      const { width, height, data } = from.image;
      sent.push({ texture: to, bytes: data.length, mipmaps: to.generateMipmaps && to.mipmapsAutoUpdate });
      for (let r = 0; r < height; r++) chip.get(to).set(data.subarray(r * width * 4, (r + 1) * width * 4), ((at.y + r) * to.image.width + at.x) * 4);
    },
  };
  const strips = { cover: { x: 80, y: 24, width: 40, height: 50 }, finish: { x: 160, y: 48, width: 80, height: 100 } };
  const late = { cover: picture(40, 50, 4), finish: picture(80, 100, 6) };
  const feed = new UploadFeed(renderer, { bytes });
  return { canvases, texture, chip, sent, strips, late, feed };
}

test('a late strip goes up in portions, by itself, and the atlas canvas has it too', () => {
  const { texture, chip, sent, strips, late, feed } = atlases();
  const { finish } = texture, { x, y, width, height } = strips.finish;
  feed.renderer.initTexture(finish);
  const whole = Object.assign(new Canvas(), { width: 240, height: 180 });
  whole.getContext().drawImage(finish.image, 0, 0);
  whole.getContext().drawImage(late.finish, x, y);
  let done = 0;
  const portions = stripPortions(finish, strips.finish, ctx => ctx.drawImage(late.finish, x, y, width, height), feed);
  feed.addPortions(portions, 0, () => { done++; });
  const frames = [];
  while (feed.pending) { const before = sent.length; feed.step(); frames.push(sent.slice(before).reduce((sum, s) => sum + s.bytes, 0)); }
  assert.equal(done, 1);
  assert.ok(frames.length >= 4 && Math.max(...frames) <= 8000, `${frames} bytes a frame`);
  assert.equal(sent.reduce((sum, s) => sum + s.bytes, 0), width * height * 4, 'nothing but the strip, and all of it once');
  same(chip.get(finish), whole.data, 'the graphics chip has the picture as if it had been painted whole');
  same(finish.image.data, whole.data, 'for after a lost context');
  assert.deepEqual(sent.map(s => s.mipmaps), sent.map((s, i) => i === sent.length - 1), 'the smaller copies are made once');
  assert.equal(finish.mipmapsAutoUpdate, true);
  assert.equal(finish.version, 0, 'the whole picture is not sent again');
});

for (const compact of [true, false]) {
  test(`plants know the late ground without another read of the big pictures (${compact ? 'compact' : 'full'} copy)`, () => {
    const { canvases, texture, strips, late, feed } = atlases();
    const bits = Object.fromEntries(['cover', 'finish'].map(k => [k, atlasBits(texture[k], BOUNDS, LEVELS[k])]));
    const lawn = lawnMask(atlasPixels(texture.cover, texture.finish, { compact }), BOUNDS);
    const pixel = (k, x, z) => {
      const { width, height, data } = canvases[k];
      const c = Math.floor((x + 300) * width / 480), r = Math.floor((z + 200) * height / 360);
      return c < 0 || r < 0 || c >= width || r >= height ? [0, 0, 0] : data.subarray((r * width + c) * 4, (r * width + c) * 4 + 3);
    };
    const check = () => {
      lawn.invalidate();
      lawn.prepare(-300, -200, 180, 160);
      const fresh = lawnMask(atlasPixels({ image: canvases.cover, version: 0 }, { image: canvases.finish, version: 0 }), BOUNDS);
      fresh.prepare(-300, -200, 180, 160);
      let over = 0, lawns = 0;
      for (let x = -309; x < 190; x += 1.7) {
        for (let z = -209; z < 170; z += 1.9) {
          for (const k of ['cover', 'finish']) LEVELS[k].forEach(([channel, level], n) => {
            const is = bits[k].over(n, x, z);
            assert.equal(is, pixel(k, x, z)[channel] > level, `${k} ${n} at ${x}, ${z}`);
            over += is;
          });
          assert.equal(lawn.densityAt(x, z), fresh.densityAt(x, z), `lawn at ${x}, ${z}`);
          assert.equal(lawn.grassAt(x, z), fresh.grassAt(x, z), `grass at ${x}, ${z}`);
          lawns += lawn.densityAt(x, z) > 0;
        }
      }
      assert.ok(over > 5000 && lawns > 500, `${over} ${lawns}`);
    };
    check();
    const reads = () => canvases.cover.reads + canvases.finish.reads, before = reads();
    for (const k of ['cover', 'finish']) {
      const s = strips[k];
      feed.addPortions(stripPortions(texture[k], s, ctx => ctx.drawImage(late[k], s.x, s.y, s.width, s.height), feed), 0, () => {});
    }
    while (feed.pending) feed.step();
    lawn.invalidate();
    lawn.prepare(-300, -200, 180, 160);
    assert.equal(reads(), before, 'the big canvases are not read again');
    check();
  });
}

test('only a lawn window that has some of the new ground is read again', () => {
  const { texture } = atlases();
  const lawn = lawnMask(atlasPixels(texture.cover, texture.finish, { compact: true }), BOUNDS, 2);
  assert.equal(lawn.covers(-300, -200, 180, 160), false, 'nothing was read yet');
  lawn.prepare(-200, -100, -150, -50);
  assert.equal(lawn.covers(-180, -90, -170, -80), true);
  assert.equal(lawn.covers(-155, -60, 100, 100), true);
  assert.equal(lawn.covers(0, -200, 180, 160), false);
  assert.equal(lawn.covers(-300, 0, 180, 160), false);
});

test('an atlas is let go when its last strip is up, not before', async () => {
  const { texture, strips, late, feed } = atlases(2000);
  const { cover } = texture, settle = () => new Promise(resolve => setImmediate(resolve));
  let free = 0, disposed = 0;
  const stream = surfaceStream(async () => ({ image: late.cover, dispose: () => { disposed++; } }), () => feed);
  cover.onUpdate = () => { if (!stream.busy(cover)) free++; };
  const s = strips.cover, far = { minX: 900, seam: 900, minZ: 0, maxZ: 10 };
  stream.add(far, 'east', (image, to) => stripPortions(cover, s, ctx => ctx.drawImage(image, s.x, s.y, s.width, s.height), to), cover);
  stream.update(0, 0);
  await settle();
  feed.step();
  assert.deepEqual([stream.busy(cover), disposed, free], [true, 0, 0], 'the picture is still being painted');
  while (feed.pending) feed.step();
  assert.deepEqual([stream.busy(cover), disposed, free], [false, 1, 1]);
  stream.dispose();
});

test('a big sheet of signs goes up in rows before the block that wears it, a small one whole', () => {
  const chip = new Map(), log = [];
  const flipped = ({ width, height, data }) => { // the graphics chip counts rows from the bottom
    const out = new Uint8ClampedArray(data.length);
    for (let y = 0; y < height; y++) out.set(data.subarray(y * width * 4, (y + 1) * width * 4), (height - 1 - y) * width * 4);
    return out;
  };
  const renderer = {
    initTexture: (t) => {
      if (chip.has(t)) return;
      const { width, height } = t.image, whole = t.source.dataReady;
      chip.set(t, whole ? flipped(t.image) : new Uint8ClampedArray(width * height * 4));
      log.push([whole ? 'whole' : 'room', whole ? width * height * 4 : 0]);
    },
    copyTextureToTexture: (from, to, region, at) => {
      const { width, height } = from.image;
      assert.ok(at.x === 0 && at.y >= 0 && at.y + height <= to.image.height && chip.has(to));
      chip.get(to).set(flipped(from.image), at.y * to.image.width * 4);
      log.push(['rows', width * height * 4, to.generateMipmaps && to.mipmapsAutoUpdate]);
    },
  };
  const feed = new UploadFeed(renderer, { bytes: 40000 });
  const signs = (width, height) => new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(picture(width, height, 5)) }));
  const big = signs(100, 230), small = signs(100, 60); // 92 and 24 KB
  let up = 0;
  feed.add([big], 1, () => { up++; });
  feed.add([small], 2, () => { up++; });
  const sent = [];
  for (let frame = 0; frame < 20 && feed.pending; frame++) {
    const before = log.length;
    feed.step();
    sent.push(log.slice(before).reduce((sum, l) => sum + l[1], 0));
    for (const m of [feed.mesh, big, small]) {
      if (m !== feed.mesh && m.visible) { m.onBeforeRender(); m.onAfterRender(); }
      if (m === feed.mesh || m.visible) for (const a of Object.values(m.geometry.attributes)) a.onUploadCallback?.();
    }
  }
  assert.equal(up, 2);
  assert.ok(Math.max(...sent) <= 40000, `${sent} bytes a frame`);
  assert.deepEqual(log.map(l => l[0]), ['room', 'rows', 'rows', 'rows', 'whole']);
  assert.deepEqual(log.filter(l => l[0] === 'rows').map(l => l[2]), [false, false, true], 'the smaller copies once, from the full sheet');
  for (const { material: { map } } of [big, small]) {
    same(chip.get(map), flipped(map.image), 'the same picture either way');
    assert.deepEqual([map.source.dataReady, map.mipmapsAutoUpdate], [true, true]);
  }
  // Half way up when the browser loses its graphics: from the start again.
  const third = signs(100, 230);
  feed.add([third], 1, () => {});
  feed.step();
  chip.clear();
  log.length = 0;
  feed.lost();
  while (feed.queue.length) feed.step();
  assert.deepEqual(log.map(l => l[0]), ['room', 'rows', 'rows', 'rows']);
  same(chip.get(third.material.map), flipped(third.material.map.image), 'after lost graphics');
});

test("three.js knows the unpacking settings before it copies, so it doesn't ask the graphics chip for them", () => {
  const known = new Map(), gl = { UNPACK_ROW_LENGTH: 1, UNPACK_IMAGE_HEIGHT: 2, UNPACK_SKIP_PIXELS: 3, UNPACK_SKIP_ROWS: 4, UNPACK_SKIP_IMAGES: 5 };
  let copies = 0;
  const feed = new UploadFeed({
    getContext: () => gl, state: { pixelStorei: (setting, value) => known.set(setting, value) }, initTexture() {},
    copyTextureToTexture() { copies++; for (const setting of Object.values(gl)) assert.equal(known.get(setting), 0); },
  });
  feed.patch(new THREE.Texture(picture(8, 8, 1)), new Uint8ClampedArray(64), 0, 0, 4, 4);
  assert.equal(copies, 1);
});
