// Doors, the starter, fists, walls, landings and the golf ball (hand-audio.js), and the calls that lead to them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Sound } from '../../public/golf/js/audio.js';
import { TheftSound } from '../../public/golf/js/car-theft-audio.js';
import { HANDLED, HandAudio, handledSamples } from '../../public/golf/js/hand-audio.js';
import { Roam } from '../../public/golf/js/roam.js';

const RATE = 22050;
const param = () => ({ value: 0, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
function context() {
  const played = [], node = () => ({ gain: param(), frequency: param(), Q: param(), pan: param(), playbackRate: param(), detune: param(), connect(n) { return n; }, disconnect() {}, stop(at) { this.ends = at; }, setPeriodicWave() {},
    start(at) { if (this.buffer) played.push({ at, length: this.buffer.length, node: this }); } });
  return { played, currentTime: 1, sampleRate: RATE, state: 'running', destination: node(), createGain: node, createBiquadFilter: node, createStereoPanner: node, createOscillator: node, createBufferSource: node, createPeriodicWave: () => 0,
    createBuffer: (_c, length, rate) => { const data = new Float32Array(length); return { length, duration: length / rate, getChannelData: () => data }; } };
}
const length = (name) => handledSamples(name, RATE).length;
function ready() { const ctx = context(), sound = new Sound(); sound.adopt(ctx); return { ctx, sound }; }

test('every sound is whole: it starts at once, does not clip and ends without a click', () => {
  for (const name of Object.keys(HANDLED)) {
    const s = handledSamples(name, RATE), peak = s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    assert.ok(s.every(Number.isFinite) && peak > 0.9 && peak <= 1.0001, `${name} ${peak}`);
    assert.ok(Math.abs(s.at(-1)) < 1e-3, name);
    if (name !== 'swing' && name !== 'splash') assert.ok(s.subarray(0, RATE * 0.03).some((v) => Math.abs(v) > 0.15), `${name} waits`);
  }
});

test('one punch does not sound like the last', () => {
  const ctx = context(), hands = new HandAudio(ctx);
  let last = null;
  for (let i = 0; i < 30; i++) { hands.play('punch', 0.5, ctx.destination); const { buffer } = ctx.played.at(-1).node; assert.notEqual(buffer, last); last = buffer; }
});

test('getting in: the door opens, then shuts, then the starter turns as long as it should', () => {
  const { ctx, sound } = ready();
  sound.board({ kind: 'car', speed: 0, lat: 0 });
  const by = (name) => ctx.played.find((p) => p.length === length(name));
  const open = by('door-open'), shut = by('door-shut'), crank = by('crank');
  assert.ok(open && shut && crank && open.at < shut.at && shut.at < crank.at, 'in that order');
  assert.ok(crank.node.ends - crank.at > 0.4 && crank.node.ends - crank.at < 0.7);
});

test('a window broken to get in is heard once, not again at the first crash', () => {
  const { ctx, sound } = ready(), car = { kind: 'car', speed: 0, lat: 0, glassBroken: {} };
  const glass = () => ctx.played.splice(0).filter((p) => p.length === Math.round(1.3 * RATE)).length;
  new TheftSound({ game: { sound }, camera: { position: { x: 0, y: 0, z: 0 } } }).smash(0, 0);
  car.glassBroken.left = true;
  assert.equal(glass(), 1);
  sound.board(car); glass();
  sound.crash(0.3, { vehicle: car, material: 'metal' });
  assert.equal(glass(), 0);
});

test('fists, walls and landings reach the new sounds, golf shots too', () => {
  const heard = [], sfx = (...args) => Roam.prototype.sfx.call({ game: { sound: { noise() {}, tone() {}, handle: (name, gain) => heard.push([name, gain]) } } }, ...args);
  for (const name of ['punch', 'swing', 'landing', 'vault', 'climb']) sfx(name, 0.5);
  assert.deepEqual(heard.map((h) => h[0]), ['punch', 'swing', 'landing', 'vault', 'climb']);
  assert.ok(heard.every((h) => h[1] > 0.05 && h[1] < 0.6));
  const { ctx, sound } = ready();
  for (const name of ['drive', 'iron', 'putt', 'bounce', 'tree', 'wall', 'cup', 'splash']) { ctx.played.length = 0; sound.play(name, 0.8); assert.equal(ctx.played[0]?.length, length(name), name); }
  sound.enabled = false; ctx.played.length = 0; sound.play('putt'); sound.handle('punch', 1); assert.equal(ctx.played.length, 0);
});
