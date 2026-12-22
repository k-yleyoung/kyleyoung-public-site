// audio-warmup.js: the page's first AudioContext, made once and closed, before the first key press needs sound.
import test from 'node:test';
import assert from 'node:assert/strict';

test('the first AudioContext is made and closed once per page, and a missing audio device is not an error', async () => {
  const made = [];
  globalThis.AudioContext = class { constructor() { made.push(this); } close() { this.closed = true; return Promise.resolve(); } };
  const { warmAudio } = await import('../../public/golf/js/audio-warmup.js?once');
  warmAudio(); warmAudio();
  assert.equal(made.length, 1);
  assert.ok(made[0].closed);
  globalThis.AudioContext = class { constructor() { throw new Error('no device'); } };
  const again = await import('../../public/golf/js/audio-warmup.js?nodevice');
  assert.doesNotThrow(() => again.warmAudio());
  delete globalThis.AudioContext;
});

test('only code that came over the network counts as a first visit', async () => {
  const { downloading } = await import('../../public/golf/js/audio-warmup.js?visit');
  const entries = { 'https://x/js/main.js': [{ transferSize: 5120 }], 'https://x/js/cached.js': [{ transferSize: 0 }] };
  const real = globalThis.performance.getEntriesByName;
  globalThis.performance.getEntriesByName = (url) => entries[url] ?? [];
  try {
    assert.equal(downloading('https://x/js/main.js'), true);
    assert.equal(downloading('https://x/js/cached.js'), false);
    assert.equal(downloading('https://x/js/unknown.js'), false);
  } finally { globalThis.performance.getEntriesByName = real; }
});
