// A worker paints the leaf atlas and the far view of the trees while the city is built (veg-tree-impostors.js paintAtlases).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { impostorAtlas, paintAtlases } from '../../public/golf/js/veg-tree-impostors.js';
import { leafAtlasData, speciesTemplates } from '../../public/golf/js/veg-tree-models.js';
import { blankLeafAtlas, impostorPixels, paintLeaves } from '../../public/golf/js/veg-tree-paint.js';

const templates = speciesTemplates(true), equal = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
/** A worker of the page, run here: what it is sent and what it answers go through the same copying. */
function worker(answer) {
  const w = { ended: false, terminate() { w.ended = true; }, postMessage(kinds) { const sent = structuredClone(kinds); setTimeout(() => answer(w, sent)); } };
  return w;
}

test('the pictures are blank until the worker answers, then equal to those painted here', async () => {
  const held = blankLeafAtlas();
  assert.ok(held.every(v => v === 0));
  let made;
  const w = worker((self, kinds) => {
    // As in the worker, whose own leaf atlas is painted while this page's is still blank.
    const page = held.slice();
    paintLeaves(held);
    made = { far: impostorPixels(kinds).data, leaves: held.slice() };
    held.set(page);
    self.onmessage({ data: made });
  });
  const kit = paintAtlases(templates, () => w);
  assert.ok(kit.data.every(v => v === 0) && leafAtlasData() === held, 'everybody holds the array that will be filled');
  await kit.painted;
  assert.ok(w.ended);
  assert.ok(equal(held, made.leaves) && held.some(v => v));
  assert.equal(kit.texture.image.data, kit.data);
  assert.ok(equal(kit.data, impostorAtlas(templates).data), 'the far view is the one painted without a worker');
});

test('without a worker, or when it fails, the pictures are painted here', async () => {
  const right = impostorAtlas(templates).data;
  const none = paintAtlases(templates, () => { throw new Error('no workers on this page'); });
  assert.equal(none.painted, null);
  assert.ok(equal(none.data, right));
  const failed = paintAtlases(templates, () => worker(self => self.onerror({})));
  await failed.painted;
  assert.ok(equal(failed.data, right));
});

test('a worker that has said it is there may take longer than one that never answers', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const right = impostorAtlas(templates).data, slow = { terminate() { slow.ended = true; }, postMessage() {} };
  const kit = paintAtlases(templates, () => slow);
  t.mock.timers.tick(5000);
  slow.onmessage({ data: null });
  t.mock.timers.tick(20000);
  assert.ok(!slow.ended, 'still painting');
  slow.onmessage({ data: { far: right.slice(), leaves: blankLeafAtlas().slice() } });
  await kit.painted;
  assert.ok(slow.ended && equal(kit.data, right));
  const silent = { terminate() { silent.ended = true; }, postMessage() {} }, here = paintAtlases(templates, () => silent);
  t.mock.timers.tick(6001);
  await here.painted;
  assert.ok(silent.ended && equal(here.data, right), 'painted here instead');
});

test('the worker needs no import map: neither it nor the painting asks for the graphics library', () => {
  const read = name => readFileSync(new URL('../../public/golf/js/' + name, import.meta.url), 'utf8');
  const seen = new Set(), look = name => {
    if (seen.has(name)) return;
    seen.add(name);
    for (const [, from] of read(name).matchAll(/^(?:import|export)[^;]*?from\s*'([^']+)'/gm)) { assert.ok(from.startsWith('./'), `${name} imports ${from}`); look(from.slice(2)); }
  };
  look('veg-tree-worker.js');
  assert.ok(seen.has('veg-tree-paint.js') && seen.has('veg-species.js'));
});
