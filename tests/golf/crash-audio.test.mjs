// Crashes are heard for what they are (crash-audio.js), and the game's calls for a door, a horn or a blow all lead to a sound.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Sound } from '../../public/golf/js/audio.js';
import { CRASHES, CrashAudio, crashLayers, crashSamples } from '../../public/golf/js/crash-audio.js';
import { Roam } from '../../public/golf/js/roam.js';

const RATE = 22050;
const param = () => ({ value: 0, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
function context() {
  const played = [], node = () => ({ gain: param(), frequency: param(), Q: param(), pan: param(), playbackRate: param(), detune: param(), connect(n) { return n; }, disconnect() {}, stop() {}, setPeriodicWave() {},
    start(at) { if (this.buffer) played.push({ at, buffer: this.buffer }); } });
  return { played, currentTime: 1, sampleRate: RATE, state: 'running', destination: node(), createGain: node, createBiquadFilter: node, createStereoPanner: node, createOscillator: node, createBufferSource: node, createPeriodicWave: () => 0,
    createBuffer: (_c, length, rate) => { const data = new Float32Array(length); return { length, duration: length / rate, getChannelData: () => data }; } };
}
const names = (layers) => layers.map((l) => l[0]);

test('every crash sound is made whole: no gap, no clipping, no click at its end', () => {
  for (const name of Object.keys(CRASHES)) {
    const s = crashSamples(name, RATE), peak = s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    assert.ok(s.every(Number.isFinite) && peak > 0.9 && peak <= 1.0001, `${name} ${peak}`);
    if (!CRASHES[name].loop) assert.ok(Math.abs(s.at(-1)) < 1e-3, name);
    else { const step = s.reduce((m, v, i) => Math.max(m, i ? Math.abs(v - s[i - 1]) : 0), 0); assert.ok(Math.abs(s[0] - s.at(-1)) < step, `${name}: its end runs into its start`); }
  }
});

test('a harder blow is a bigger crash, and what was hit can be told from it', () => {
  const loud = (f, what) => Math.hypot(...crashLayers(f, what).map((l) => l[1]));
  for (const material of ['masonry', 'timber', 'metal', 'vehicle']) {
    const steps = [0.1, 0.25, 0.5, 0.75, 1].map((f) => loud(f, { material }));
    assert.ok(steps.every((v, i) => !i || v > steps[i - 1]), `${material} ${steps.map((v) => v.toFixed(2))}`);
  }
  assert.deepEqual(names(crashLayers(0.2, { material: 'masonry' })), ['dent', 'rubble']);
  assert.deepEqual(names(crashLayers(0.5, { material: 'metal' })), ['crunch', 'bits', 'clank']);
  assert.deepEqual(names(crashLayers(1, { material: 'vehicle', panes: 2 })), ['wreck', 'bits', 'glass', 'crunch']);
  assert.deepEqual(names(crashLayers(0.3, { material: 'timber', scrape: 12 })), ['crunch', 'snap', 'grind']);
  assert.deepEqual(names(crashLayers(0.9, { car: false, material: 'stone' })), ['rubble'], 'a wall coming down has no bodywork in it');
  assert.ok(crashLayers(0.8, { heavy: 6 })[0][3] < crashLayers(0.8)[0][3], 'a truck sounds deeper');
});

test('glass is heard when a window goes, not again at the next blow', () => {
  const ctx = context(), crash = new CrashAudio(ctx, ctx.destination), car = { glassBroken: { front: true } }, glass = Math.round(1.3 * RATE);
  const panes = () => ctx.played.splice(0).filter((p) => p.buffer.length === glass).length;
  crash.hit(0.8, { vehicle: car }); assert.equal(panes(), 1);
  crash.hit(0.8, { vehicle: car }); assert.equal(panes(), 0);
  car.glassBroken.left = true;
  crash.hit(0.8, { vehicle: car }); assert.equal(panes(), 1);
});

test('a post that gives way is heard for itself, not a second time in the car', () => {
  assert.deepEqual(names(crashLayers(0.5, { material: 'metal', broke: true })), ['crunch', 'bits']);
  assert.deepEqual(names(crashLayers(0.5, { car: false, material: 'tree' })), ['boughs']);
  assert.deepEqual(names(crashLayers(0.5, { car: false, material: 'log' })), ['log']);
});

test("a hydrant's water runs in one loop while it is kept going, and stops", () => {
  const ctx = context(), crash = new CrashAudio(ctx, ctx.destination);
  for (let i = 0; i < 20; i++) { crash.gush(0.6, 0.2); ctx.currentTime += 0.05; }
  assert.equal(ctx.played.length, 1); assert.ok(crash.water.source.loop);
  let stopped = 0; crash.water.source.stop = () => stopped++;
  crash.gush(0); crash.gush(0);
  assert.equal(stopped, 1); assert.equal(crash.water, null);
});

test('someone run into is heard once per blow, and a nudge not at all', () => {
  const ctx = context(), crash = new CrashAudio(ctx, ctx.destination);
  crash.person(1); assert.equal(ctx.played.length, 0);
  crash.person(6); assert.equal(ctx.played.length, 1);
  ctx.currentTime += 0.1; crash.person(6); assert.equal(ctx.played.length, 1);
  ctx.currentTime += 0.5; crash.person(6); assert.equal(ctx.played.length, 2);
});

test('a far crash is quieter and arrives late; all sounds are made one at a time before they are needed', () => {
  const ctx = context(), jobs = [], crash = new CrashAudio(ctx, ctx.destination);
  crash.warm((job) => jobs.push(job)); crash.warm((job) => jobs.push(job));
  let turns = 0; while (jobs.length) { jobs.shift()(); turns++; }
  assert.equal(crash.buffers.size, Object.keys(CRASHES).length);
  assert.ok(turns >= crash.buffers.size);
  crash.hit(1, { material: 'vehicle', side: NaN }); ctx.played.length = 0; // another player's car says nothing about where
  crash.hit(1, { car: false, material: 'stone', distance: 100 });
  assert.ok(Math.abs(ctx.played[0].at - 1 - 100 / 343) < 1e-9);
});

test("the game's own calls lead to a sound: a blow, a person, a door, a horn", () => {
  const heard = [], game = { sound: { noise() {}, tone() {}, crash: (f, what) => heard.push(['crash', f, what]), struck: (v) => heard.push(['struck', v]), door: () => heard.push(['door']), horn: (v, from) => heard.push(['horn', v.kind, from.yaw]), listener: { yaw: 2 } } };
  const sfx = (...args) => Roam.prototype.sfx.call({ game }, ...args);
  sfx('impact', 0.5, { material: 'metal' }); sfx('person', 0.5, { speed: 8 }); sfx('door', 0.7); sfx('horn', 0.5, { kind: 'car', x: 4, z: 1 });
  assert.deepEqual(heard, [['crash', 0.5, { material: 'metal' }], ['struck', 8], ['door'], ['horn', 'car', 2]]);
  const ctx = context(), sound = new Sound();
  sound.adopt(ctx);
  sound.crash(0.6, { material: 'vehicle' }); assert.ok(ctx.played.length >= 2);
  const before = ctx.played.length; sound.struck(9); sound.door(); assert.ok(ctx.played.length > before + 1);
  sound.enabled = false; const now = ctx.played.length; sound.crash(1); sound.struck(9); sound.door(); assert.equal(ctx.played.length, now);
});
