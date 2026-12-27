// Startled people call out (street-voices.js): when, who, and how often.
import assert from 'node:assert/strict';
import test from 'node:test';
import { streetPosition } from '../../public/golf/js/street-audio.js';
import { CALLS, StreetVoices, callFor, callSamples } from '../../public/golf/js/street-voices.js';

const RATE = 24000;
const param = () => ({ value: 0 });
function setup() {
  const played = [], node = () => ({ gain: param(), frequency: param(), Q: param(), pan: param(), playbackRate: param(), connect(n) { return n; }, disconnect() {}, start(at) { played.push({ at, buffer: this.buffer, rate: this.playbackRate.value }); } });
  const ctx = { currentTime: 0, sampleRate: RATE, createGain: node, createBiquadFilter: node, createStereoPanner: node, createBufferSource: node, createBuffer: (_c, length) => { const data = new Float32Array(length); return { length, getChannelData: () => data }; } };
  const voices = new StreetVoices(ctx, node(), streetPosition), walkers = [], listener = { x: 0, y: 1.6, z: 0, yaw: 0, groundY: 0, walkers, isWoman: (id) => id % 2 === 1 };
  const person = (id, x = 5, more = {}) => { const p = { id, x, y: 0, z: 0, state: 'walk', _react: 0, health: 100, ...more }; walkers.push(p); return p; };
  const look = (seconds = 0.05) => { ctx.currentTime += seconds; voices.update(listener, ctx.currentTime); };
  return { played, voices, person, look, listener };
}
/** Pitch by autocorrelation around the middle of a call, Hz. */
function pitch(s) {
  const k = Math.floor(s.length * 0.4), w = s.slice(k - 600, k + 600); let best = 0, lag = 0;
  for (let l = 40; l < 200; l++) { let c = 0; for (let i = 0; i + l < w.length; i++) c += w[i] * w[i + l]; if (c > best) { best = c; lag = l; } }
  return RATE / lag;
}

test('each call is whole, and a woman calls out higher than a man', () => {
  for (const name of Object.keys(CALLS)) for (const female of [false, true]) {
    const s = callSamples(name, female, RATE), peak = s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    assert.ok(s.every(Number.isFinite) && peak > 0.9 && peak <= 1.0001 && Math.abs(s[0]) < 0.05 && Math.abs(s.at(-1)) < 1e-3, name);
  }
  const man = pitch(callSamples('cry', false, RATE)), woman = pitch(callSamples('cry', true, RATE));
  assert.ok(man > 200 && man < 300 && woman > man * 1.4 && woman < 500, `${man} ${woman}`);
});

test('what is called out fits what happened', () => {
  const walk = { state: 'walk', react: 0, health: 100 };
  for (let id = 0; id < 40; id++) {
    assert.ok(['whoa', 'hey', 'yelp'].includes(callFor(id, walk, { state: 'flee', react: 3, health: 100 })));
    assert.ok(['cry', 'yelp', 'gasp'].includes(callFor(id, walk, { state: 'flee', react: 0, health: 100 })));
  }
  assert.equal(callFor(1, walk, { state: 'down', react: 0, health: 40 }), 'ow');
  assert.equal(callFor(1, walk, { state: 'down', react: 0, health: 0 }), null);
  assert.equal(callFor(1, walk, { state: 'stand', react: 1, health: 100 }), 'gasp');
  assert.equal(callFor(1, walk, { state: 'stand', react: 0, health: 100 }), null, 'stopping for a rest is quiet');
  assert.equal(callFor(1, { state: 'flee', react: 0 }, walk), null, 'so is calming down');
});

test('someone frightened calls out once, not again for a while, and never a child or someone far away', () => {
  const { played, person, look } = setup(), a = person(1), child = person(2, 6, { child: true }), far = person(3, 60);
  look(); assert.equal(played.length, 0, 'nobody calls out at first sight');
  for (const p of [a, child, far]) p.state = 'flee';
  look(); assert.equal(played.length, 1);
  assert.ok(played[0].at > 0.1, 'it takes a moment');
  a.state = 'walk'; look(); a.state = 'flee'; look(0.5); assert.equal(played.length, 1);
  a.state = 'walk'; look(8); a.state = 'flee'; look(); assert.equal(played.length, 2);
});

test('a crowd does not call out as one, and those already running when they come into earshot are quiet', () => {
  const { played, voices, person, look, listener } = setup();
  const crowd = Array.from({ length: 12 }, (_, i) => person(i + 1, 3 + i));
  look(); for (const p of crowd) p.state = 'flee';
  look(); assert.equal(played.length, 1);
  person(99, 4, { state: 'flee' }); look(1); assert.equal(played.length, 1);
  assert.equal(voices.known.size, 13);
  listener.walkers.length = 0; look(); assert.equal(voices.known.size, 0, 'people who leave are forgotten');
});
