import assert from 'node:assert/strict';
import test from 'node:test';
import { CHOICES, DEFAULT_LOOK, VOLUNTEER_LOOK, saveLook, savedLook, validLook } from '../../public/golf/js/appearance.js';
import { LOOKS } from '../../public/golf/js/people.js';
import { RoamNet } from '../../public/golf/js/roam-net.js';
import { streetReadout } from '../../public/golf/js/street-readout.js';
import { cityLighting } from '../../public/golf/js/city-lighting.js';

test('city avatar preferences match the actor palettes and tolerate blocked and malformed storage', () => {
  assert(CHOICES.every(([, key, options]) => options.length === LOOKS[key].length));
  assert(validLook(DEFAULT_LOOK));
  assert(validLook(VOLUNTEER_LOOK));
  assert(!validLook([0, 2, -1, 1]));
  assert(!validLook([0, 2, 2, NaN]));
  assert(!validLook([0, 2, 3]));
  assert(!validLook(new Array(4)));
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  let value = '{';
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: () => value, setItem: (key, json) => { value = json; },
    } });
    assert.equal(savedLook(), null);
    assert.equal(saveLook([0, 11, 1, 1]), false);
    assert.equal(saveLook([0, 9, 5, 4]), true);
    assert.deepEqual(savedLook(), [0, 9, 5, 4]);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => { throw Error('blocked'); } });
    assert.equal(savedLook(), null);
    assert.equal(saveLook(DEFAULT_LOOK), false);
  } finally {
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else delete globalThis.localStorage;
  }
});

test('appearance events only apply valid palette indices to a connected guest', () => {
  const remote = { connected: true, look: DEFAULT_LOOK };
  const net = { remote: new Map([['p2', remote]]) };
  const send = look => RoamNet.prototype.onEv.call(net, { k: 'appearance', from: 'p2', look });
  send([4, 4, 2, 0]);
  send([0, 0, 0, 255]);
  send('no');
  remote.connected = false;
  send(DEFAULT_LOOK);
  assert.deepEqual(remote.look, [4, 4, 2, 0]);
});

test('street HUD uses camera bearing, excludes service roads and identifies a nearby street off-road', () => {
  const read = streetReadout([
    { name: 'North Fair Street', width: 7, pts: [[-40, 0], [40, 0]] },
    { name: 'Alley', kind: 'service', pts: [[-20, 5], [20, 5]] },
    { name: 'West Street', width: 8, pts: [[40, 0], [40, 120]] },
  ]);
  assert.equal(read(0, 5, 0), 'N · N Fair St');
  assert.equal(read(0, 15, Math.PI / 2), 'E · Near N Fair St');
  assert.equal(read(40, 50, -Math.PI / 4), 'NW · West St');
  assert.equal(read(500, 50, 0), '');
});

test('a missing WebGPU adapter leaves the original city canvas on WebGL', async () => {
  const renderer = { domElement: { dataset: {} } };
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  try {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { gpu: { requestAdapter: async () => null } } });
    assert.equal(await cityLighting(renderer, 'high'), null);
    assert.equal(renderer.domElement.dataset.renderer, 'webgl');
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
    assert.equal(await cityLighting(renderer, 'low'), null);
  } finally {
    if (nav) Object.defineProperty(globalThis, 'navigator', nav);
    else delete globalThis.navigator;
  }
});
