// A worker unpacks the map files while the page loads the city's modules (map-unpack.js mapUnpacker).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { readMapFiles, WorldLoadError } from '../../public/golf/js/map-files.js';
import { mapUnpacker, unpackFile } from '../../public/golf/js/map-unpack.js';

const root = new URL('../../public/golf/data2/', import.meta.url), disk = async url => new Response(await readFile(new URL(url)));
/** map-worker.js, run here: what it is sent and what it answers go through the same copying. */
function worker({ answer = true, fail = () => false } = {}) {
  const w = {
    ended: 0, jobs: [], terminate() { w.ended++; },
    postMessage(message) {
      const { id, bytes, how } = structuredClone(message);
      w.jobs.push(how.as);
      if (fail(w.jobs.length)) { setTimeout(() => w.onerror({})); return; }
      if (answer) unpackFile(bytes, how).then(out => w.onmessage({ data: structuredClone({ id, out }) }), err => w.onmessage({ data: { id, error: String(err.message) } }));
    },
  };
  return w;
}
const read = (phone, start, fetchImpl = disk) => readMapFiles(root.href, null, fetchImpl, undefined, { phone, unpacker: () => mapUnpacker(start) });
const pieces = ({ data, inner, areas }) => [data.heights, data.surface, data.trees, inner, ...areas.flatMap(([, ...arrays]) => arrays)];
function same(a, b, what) {
  const [x, y] = [pieces(a), pieces(b)];
  assert.equal(x.length, y.length);
  x.forEach((array, i) => assert.ok(array.constructor === y[i].constructor
    && Buffer.compare(new Uint8Array(array.buffer, array.byteOffset, array.byteLength), new Uint8Array(y[i].buffer, y[i].byteOffset, y[i].byteLength)) === 0, `${what}: piece ${i}`));
}

for (const phone of [false, true]) test(`the ${phone ? 'small' : 'full'} map from the worker is the one the page unpacks itself`, async () => {
  const w = worker(), here = await read(phone, () => null);
  same(await read(phone, () => w), here, 'worker');
  assert.equal(w.jobs.length, pieces(here).length, 'the worker had every file');
  assert.equal(w.ended, 1, 'and is gone afterwards');
  const broken = worker({ fail: n => n === 5 });
  same(await read(phone, () => broken), here, 'the worker broke off at the fifth file');
  same(await read(phone, () => { throw new Error('no workers on this page'); }), here, 'no worker');
});

test('a worker that never says it is there is given up; one that has may take its time', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const bytes = await readFile(new URL('trees.bin.gz', root)), right = await unpackFile(bytes, { as: 'trees' });
  const silent = worker({ answer: false }), left = mapUnpacker(() => silent).unpack(bytes, { as: 'trees' });
  t.mock.timers.tick(6001);
  assert.deepEqual(await left, right);
  assert.equal(silent.ended, 1);
  const slow = worker({ answer: false }), { unpack } = mapUnpacker(() => slow), wait = unpack(bytes, { as: 'trees' });
  slow.onmessage({ data: null });
  t.mock.timers.tick(60000);
  assert.equal(slow.ended, 0);
  slow.onmessage({ data: { id: 1, out: right } });
  assert.equal(await wait, right);
});

test('a damaged file is named, and the worker is stopped', async () => {
  const w = worker();
  await assert.rejects(read(true, () => w, async url => url.endsWith('/phone/trees.bin.gz') ? new Response('not gzip') : disk(url)),
    err => err instanceof WorldLoadError && err.file.endsWith('trees.bin.gz'));
  assert.equal(w.ended, 1);
});

test('the files of every area are asked for at once, without waiting for its list, and none twice', async () => {
  for (const phone of [false, true]) {
    const asked = [];
    readMapFiles('/', null, (url) => { asked.push(url); return new Promise(() => {}); }, undefined, { phone, unpacker: () => mapUnpacker(() => null) });
    const small = phone ? 'phone/' : '', areas = asked.filter(url => url.endsWith('/area.json')).map(url => url.slice(1, -'area.json'.length));
    assert.equal(areas.length, 8);
    for (const area of areas) for (const file of [small + area + 'height.bin.gz', area + 'surface.bin.gz', small + area + 'trees.bin.gz']) assert.ok(asked.includes('/' + file), file);
    // The real lists name the same files: what is asked for early is what is used.
    const real = [];
    await read(phone, () => null, (url) => { real.push(url); return disk(url); });
    assert.equal(new Set(real).size, real.length);
    assert.equal(real.length, 5 + 8 * 4);
  }
});
