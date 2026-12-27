// The finished scene goes from WebGL to WebGPU in one copy a frame: depth and colour side by side on a canvas twice as
// wide. Everything that draws straight to the canvas (a cockpit, a room) must find it at its own size again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { widenCanvas } from '../../public/golf/js/city-lighting.js';

function fake(width, height) {
  const canvas = { sets: 0, w: width, h: height, get width() { return this.w; }, set width(v) { this.w = v; this.sets++; }, get height() { return this.h; }, set height(v) { throw new Error('the height sizes effects (roam.js drawnHeight)'); } };
  return { canvas, renderer: { domElement: canvas, getDrawingBufferSize: v => v.set(width, height) } };
}

test('the canvas is made twice as wide once, and gets its own size back once', () => {
  const { canvas, renderer } = fake(2268, 1473);
  widenCanvas(renderer, false);
  assert.equal(canvas.sets, 0, 'setting a size clears a canvas and makes it anew, so only when it changes');
  for (let i = 0; i < 3; i++) widenCanvas(renderer, true);
  assert.deepEqual([canvas.width, canvas.sets], [4536, 1]);
  for (let i = 0; i < 3; i++) widenCanvas(renderer, false);
  assert.deepEqual([canvas.width, canvas.sets], [2268, 2]);
});

test('one copy a frame crosses over, and every way out of the pipeline restores the canvas', () => {
  const code = readFileSync(new URL('../../public/golf/js/city-lighting.js', import.meta.url), 'utf8');
  assert.equal(code.match(/copyExternalImageToTexture\(/g).length, 1);
  assert.doesNotMatch(code, /for \(const texture of \[depth, colour\]\) \{[^}]*copyExternalImageToTexture/, 'not once per texture');
  for (const name of ['hide', 'dispose']) {
    const from = code.indexOf(`function ${name}()`);
    assert.match(code.slice(from, from + 500), /widenCanvas\(renderer, false\)/, name);
  }
});
