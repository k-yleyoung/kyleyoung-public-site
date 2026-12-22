import test from 'node:test';
import assert from 'node:assert/strict';

// A save server that counts uploads, and a browser's storage. The address comes from the page's meta tag at load.
globalThis.document = { querySelector: () => ({ content: 'https://example.test/golf/api' }), addEventListener() {} };
let uploads = [], reply = () => ({ ok: true, json: async () => ({ code: 'k'.repeat(32) }) });
globalThis.fetch = async (url, init) => { uploads.push(init.body ?? null); return reply(); };
const { push } = await import('../../public/golf/js/cloud-save.js');
const map = new Map([['cta.wallet.v1', '100']]);
const storage = { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k),
  key: i => [...map.keys()][i] ?? null, get length() { return map.size; } };
/** Fails instead of hanging: an endless chain of resolved promises never lets a timer run, so count the turns. */
const settles = async (promise, turns = 2000) => { let done = false, value; promise.then(v => { done = true; value = v; });
  for (let i = 0; i < turns && !done; i++) await null; assert.ok(done, 'the upload never finished'); return value; };

test('an unchanged save is uploaded once, and asking again and again never locks the page', async () => {
  assert.equal(await push(storage), true);
  for (let i = 0; i < 5; i++) assert.equal(await settles(push(storage)), true);
  assert.equal(uploads.length, 1);
});

test('calls during an upload wait for it, and a change in between is uploaded', async () => {
  map.set('cta.wallet.v1', '250');
  const first = push(storage), second = push(storage), third = push(storage);
  map.set('cta.wallet.v1', '300');
  assert.deepEqual(await Promise.all([first, second, third]), [true, true, true]);
  assert.match(uploads.at(-1), /300/);
  assert.equal(uploads.length, 3);
});

test('an unreachable server is tried again at the next call', async () => {
  const warn = console.warn; console.warn = () => {};
  reply = () => { throw new Error('offline'); };
  map.set('cta.wallet.v1', '400');
  assert.equal(await settles(push(storage)), false);
  assert.equal(await settles(push(storage)), false);
  reply = () => ({ ok: true, json: async () => ({}) });
  assert.equal(await settles(push(storage)), true);
  assert.match(uploads.at(-1), /400/);
  console.warn = warn;
});
