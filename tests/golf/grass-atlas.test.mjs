// grass.js reads each ground atlas once per texture version (atlasPixels) and builds its density windows from those
// pixels, instead of drawing both atlases again for every window. These tests keep the previous lawnMask as a
// reference and compare densities over many windows, through texture updates, on a stand-in canvas that scales like
// drawImage.
import test from 'node:test';
import assert from 'node:assert/strict';
import './three-register.mjs';
import { atlasPixels, fieldCore, lawnMask } from '../../public/golf/js/grass.js';

// ---------- a 2D canvas stand-in: drawImage samples the source at each destination pixel centre ----------
class Canvas {
  #w = 0; #h = 0;
  constructor() { this.data = new Uint8ClampedArray(0); this.reads = 0; }
  get width() { return this.#w; }
  set width(v) { this.#w = v; this.data = new Uint8ClampedArray(this.#w * this.#h * 4); }
  get height() { return this.#h; }
  set height(v) { this.#h = v; this.data = new Uint8ClampedArray(this.#w * this.#h * 4); }
  getContext() {
    const canvas = this;
    return {
      clearRect() { canvas.data.fill(0); },
      drawImage(image, dx, dy, dw, dh) {
        canvas.reads++;
        const W = canvas.width, H = canvas.height;
        for (let Y = 0; Y < H; Y++) {
          for (let X = 0; X < W; X++) {
            const u = Math.floor((X + 0.5 - dx) * image.width / dw), v = Math.floor((Y + 0.5 - dy) * image.height / dh);
            if (u < 0 || v < 0 || u >= image.width || v >= image.height) continue;
            const s = (v * image.width + u) * 4, d = (Y * W + X) * 4;
            for (let c = 0; c < 4; c++) canvas.data[d + c] = image.data[s + c];
          }
        }
      },
      getImageData(x, y, w, h) {
        const out = new Uint8ClampedArray(w * h * 4);
        for (let r = 0; r < h; r++) out.set(canvas.data.subarray(((y + r) * canvas.width + x) * 4, ((y + r) * canvas.width + x + w) * 4), r * w * 4);
        return { data: out };
      },
    };
  }
}
const canvases = [];
globalThis.document = { createElement: () => { const c = new Canvas(); canvases.push(c); return c; } };

// ---------- the previous lawnMask (r3-merge), as the reference ----------
function oldLawnMask(cover, finish, { minX, minZ, maxX, maxZ }, margin = 16) {
  const { width, height } = cover.image;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const column = x => Math.floor((x - minX) * width / (maxX - minX));
  const row = z => Math.floor((z - minZ) * height / (maxZ - minZ));
  let area = null;
  function prepare(x0, z0, x1, z1) {
    const left = Math.max(0, column(x0)), top = Math.max(0, row(z0));
    const right = Math.min(width, column(x1) + 1), bottom = Math.min(height, row(z1) + 1);
    if (right <= left || bottom <= top) return;
    if (area && left >= area.x && top >= area.z && right <= area.right && bottom <= area.bottom) return;
    const x = Math.max(0, left - margin), z = Math.max(0, top - margin);
    const endX = Math.min(width, right + margin), endZ = Math.min(height, bottom + margin);
    const w = endX - x, h = endZ - z;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const pixels = image => {
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(image, -x, -z, width, height);
      return ctx.getImageData(0, 0, w, h).data;
    };
    const plants = pixels(cover.image), surface = pixels(finish.image);
    const density = new Uint8Array(w * h);
    for (let i = 0; i < density.length; i++) {
      const p = i * 4;
      if (plants[p + 2] > 56) { if (surface[p] <= 82) density[i] = 3; continue; }
      if (surface[p] > 82 || surface[p + 2] < 100) continue;
      const island = surface[p + 2] > 193;
      if (island || (plants[p] > 132 && plants[p + 1] < 124)) density[i] = island ? 2 : 1;
    }
    fieldCore(density, w, h, 3, 0.7, i => surface[i * 4] <= 82 && surface[i * 4 + 2] >= 100 ? 1 : 0);
    area = { x, z, right: endX, bottom: endZ, width: w, density };
  }
  function densityAt(x, z) {
    const c = column(x), r = row(z);
    if (!area || c < area.x || r < area.z || c >= area.right || r >= area.bottom) return 0;
    return area.density[(r - area.z) * area.width + c - area.x];
  }
  return { prepare, densityAt, invalidate() { area = null; } };
}

// ---------- synthetic atlases: values on both sides of every threshold, fields in blocks ----------
const LEVELS = [0, 40, 56, 57, 82, 83, 99, 100, 123, 124, 132, 133, 193, 194, 230, 255];
let seed = 7;
const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
const pick = () => LEVELS[Math.floor(rand() * LEVELS.length)];
function image(width, height, paint) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) paint(data, (y * width + x) * 4, x, y);
  return { image: { width, height, data }, version: 1 };
}
const coverPaint = (d, k, x, y) => {
  const fieldBlock = ((x >> 3) + (y >> 3) * 3) % 4 === 0;
  d[k] = pick(); d[k + 1] = pick(); d[k + 2] = fieldBlock ? (rand() < 0.85 ? 200 : 30) : (rand() < 0.08 ? 90 : pick() % 57); d[k + 3] = 255;
};
const finishPaint = (d, k) => { d[k] = rand() < 0.6 ? 40 : pick(); d[k + 1] = pick(); d[k + 2] = pick(); d[k + 3] = 255; };
const BOUNDS = { minX: -480, maxX: 480, minZ: -360, maxZ: 360 }; // 4 m per cover pixel

for (const compact of [false, true]) {
  const kind = compact ? 'compact (medium)' : 'full (high)';

  test(`${kind}: every threshold combination gives the previous per-pixel density`, () => {
    const v = [0, 56, 57, 82, 83, 99, 100, 123, 124, 132, 133, 193, 194, 255];
    for (const r of v) for (const g of v) for (const b of v) for (const sr of v) for (const sb of v) {
      const cover = { image: { width: 1, height: 1, data: new Uint8ClampedArray([r, g, b, 255]) }, version: 0 };
      const finish = { image: { width: 1, height: 1, data: new Uint8ClampedArray([sr, 0, sb, 255]) }, version: 0 };
      const bounds = { minX: 0, maxX: 4, minZ: 0, maxZ: 4 };
      const a = oldLawnMask(cover, finish, bounds, 0), n = lawnMask(atlasPixels(cover, finish, { compact }), bounds, 0);
      a.prepare(1, 1, 2, 2); n.prepare(1, 1, 2, 2);
      assert.equal(n.densityAt(2, 2), a.densityAt(2, 2), `${[r, g, b, sr, sb]}`);
    }
  });

  test(`${kind}: lawn and field windows match the previous reads, through atlas updates, each atlas read once per version`, () => {
    seed = 7;
    const cover = image(240, 180, coverPaint), finish = image(480, 360, finishPaint);
    const atlas = atlasPixels(cover, finish, { compact });
    const reader = canvases.at(-1);
    const pairs = [16, 48].map(margin => [oldLawnMask(cover, finish, BOUNDS, margin), lawnMask(atlas, BOUNDS, margin)]);
    let checked = 0, field = 0, lawn = 0;
    for (let step = 0; step < 160; step++) {
      if (step === 60 || step === 110) {
        // A streamed strip arrives: repaint part of one atlas and bump its version, as worldview.js does.
        const target = step === 60 ? finish : cover, paint = step === 60 ? finishPaint : coverPaint;
        const { width, data } = target.image;
        for (let y = 20; y < 90; y++) for (let x = 0; x < width / 2; x++) paint(data, (y * width + x) * 4, x, y);
        target.version++;
        for (const pair of pairs) for (const m of pair) m.invalidate();
      }
      const x = -470 + rand() * 940, z = -350 + rand() * 700, reach = step % 3 ? 10 : 72;
      for (const [a, n] of pairs) {
        a.prepare(x - reach, z - reach, x + reach, z + reach);
        n.prepare(x - reach, z - reach, x + reach, z + reach);
        for (let px = x - reach - 70; px <= x + reach + 70; px += 1.7) {
          for (let pz = z - reach - 70; pz <= z + reach + 70; pz += 1.9) {
            const d = n.densityAt(px, pz);
            assert.equal(d, a.densityAt(px, pz));
            checked++; if (d === 3) field++; if (d === 1) lawn++;
          }
        }
      }
    }
    assert.ok(checked > 400000 && field > 1000 && lawn > 1000, `${checked} ${field} ${lawn}`);
    // One read per atlas version (the cover once and again after its update, the finish likewise), none in between.
    assert.equal(reader.reads, 4);
    atlas.release();
    pairs[0][1].invalidate();
    pairs[0][1].prepare(0, 0, 4, 4);
    assert.equal(reader.reads, 6);
  });
}
