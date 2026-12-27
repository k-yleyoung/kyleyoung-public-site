// Doors, the starter, fists, walls, landings and the golf ball (hand-audio.js), and the calls that lead to them.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Sound } from '../../public/golf/js/audio.js';
import { TheftSound } from '../../public/golf/js/car-theft-audio.js';
import { DestructionEffects } from '../../public/golf/js/destruct-effects.js';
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
const length = (name) => handledSamples(name, RATE / (HANDLED[name][2] ?? 1)).length;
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
  assert.ok(crank.length / (RATE / 2) > 0.8 + 0.12, 'long enough for a truck');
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
  const names = ['punch', 'swing', 'landing', 'vault', 'climb', 'pickup', 'busted'];
  for (const name of names) sfx(name, 0.5);
  assert.deepEqual(heard.map((h) => h[0]), names);
  assert.ok(heard.every((h) => h[1] > 0.05 && h[1] < 0.6));
  const { ctx, sound } = ready();
  for (const name of ['drive', 'iron', 'putt', 'bounce', 'tree', 'wall', 'cup', 'splash']) { ctx.played.length = 0; sound.play(name, 0.8); assert.equal(ctx.played[0]?.length, length(name), name); }
  sound.enabled = false; ctx.played.length = 0; sound.play('putt'); sound.handle('punch', 1); assert.equal(ctx.played.length, 0);
});

test('a chime keeps its notes: played at its true pitch every time', () => {
  const { ctx, sound } = ready();
  for (const [name, made] of [['cheer', 'cheer'], ['city-complete', 'complete'], ['bad', 'bad']]) for (let i = 0; i < 6; i++) {
    ctx.played.length = 0; sound.play(name);
    assert.equal(ctx.played.length, 1); assert.equal(ctx.played[0].length, length(made)); assert.equal(ctx.played[0].node.playbackRate.value, 1);
  }
});

test('the ball courts and the ring ask for sounds that exist', () => {
  for (const file of ['town-game-view.js', 'sparring-view.js', 'roam.js', 'audio.js', 'car-theft-audio.js']) {
    const source = readFileSync(new URL(`../../public/golf/js/${file}`, import.meta.url), 'utf8');
    const asked = [...source.matchAll(/\.handle\??\.?\('([\w-]+)'/g)].map((m) => m[1]);
    assert.ok(asked.length, file);
    for (const name of asked) assert.ok(HANDLED[name], `${file}: ${name}`);
  }
});

test('the notes of a chime come one after another, each at its moment', () => {
  const rate = 48000, power = (s, hz, at) => { // how much of a pitch there is in the 40 ms from `at`
    let re = 0, im = 0; const n = Math.round(0.04 * rate), from = Math.round(at * rate);
    for (let i = 0; i < n; i++) { const w = 2 * Math.PI * hz * i / rate, v = s[from + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)); re += v * Math.cos(w); im += v * Math.sin(w); }
    return Math.hypot(re, im) / n;
  };
  const cases = { pickup: [[0, 659.3], [0.07, 880]], complete: [[0, 440], [0.09, 587.3], [0.18, 784]], cheer: [[0, 523.3], [0.09, 659.3], [0.18, 784], [0.27, 1046.5]], bad: [[0, 233.1], [0.13, 174.6]] };
  for (const [name, notes] of Object.entries(cases)) {
    const s = handledSamples(name, rate);
    for (const [at, hz] of notes.slice(1)) assert.ok(power(s, hz, at + 0.004) > 4 * power(s, hz, at - 0.045), `${name} ${hz} at ${at}`);
    assert.ok(power(s, notes[0][1], 0.004) > 0.05, name);
  }
});

test('what breaks in town is heard, softer from further off, and not from across it', () => {
  const heard = [], dv = { time: 0, roam: { camera: { position: { x: 0, y: 0, z: 0 } }, game: { sound: { noise() {}, tone() {}, handle: (name, gain) => heard.push([name, gain]) } } } };
  const fx = { dv, soundAt: new Map() }, play = (x, kind) => { dv.time += 1; heard.length = 0; DestructionEffects.prototype.play.call(fx, [x, 0, 0], kind, 1); return heard[0]; };
  for (const kind of ['arc', 'pop', 'crack', 'chip']) {
    const near = play(2, kind), far = play(60, kind);
    assert.ok(HANDLED[near[0]], kind);
    assert.ok(near[1] > far[1] && far[1] > 0, kind);
    assert.equal(play(300, kind), undefined, kind);
  }
});
