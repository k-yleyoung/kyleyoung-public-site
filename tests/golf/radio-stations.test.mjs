// The live radio stations: songs that hold together musically, a schedule everybody shares, and sound without seams or clipping.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE, isLive, onAir } from '../../public/golf/js/radio-dial.js';
import { programAt, song } from '../../public/golf/js/radio-songs.js';
import { INSTRUMENT_NAMES, Studio, Synth, hz } from '../../public/golf/js/radio-synth.js';

const ids = Object.keys(LIVE), RATE = 24000, NOW = 1_800_000_000;

test('every song fills exactly the time the schedule gives it, and plays only instruments that exist', () => {
  for (const id of ids) for (let k = 0; k < LIVE[id].songs.length; k++) {
    const s = song(id, k);
    let t = 0, seconds = 0;
    for (let i = 0; i < LIVE[id].songs.length; i++) { const now = onAir(id, t + 1); if (now.index === k) seconds = now.length; t += now.length; }
    assert.ok(Math.abs(s.length - seconds) < 0.001, `${s.title}: ${s.length} s written, ${seconds} s scheduled`);
    assert.ok(s.length > 70 && s.length < 170, s.title);
    for (const e of s.events) {
      assert.ok(INSTRUMENT_NAMES.includes(e.name), e.name);
      assert.ok(e.t >= 0 && e.t + e.dur < s.length + 1 && e.dur > 0 && e.gain > 0 && Math.abs(e.pan) <= 1 && Number.isInteger(e.midi), `${s.title}: ${JSON.stringify(e)}`);
    }
  }
});

test('titles are all different, and the same song is written the same way twice', () => {
  const titles = ids.flatMap((id) => LIVE[id].songs.map((s) => s[0]));
  assert.equal(new Set(titles).size, titles.length);
  const before = JSON.stringify(song('gravel', 2).events);
  song('gravel', 3); song('gravel', 4);
  assert.equal(JSON.stringify(song('gravel', 2).events), before);
});

test('everybody hears the same moment: one song follows another without a gap, and all agree on when it began', () => {
  for (const id of ids) {
    let t = NOW, played = [];
    for (let k = 0; k < 7; k++) {
      const now = onAir(id, t);
      const left = now.start + now.length - t;
      for (const later of [0.001, left / 3, left - 0.001]) assert.equal(onAir(id, t + later).start, now.start);
      played.push(now.index);
      const next = onAir(id, now.start + now.length + 0.001);
      assert.ok(Math.abs(next.start - now.start - now.length) < 1e-5);
      t = now.start + now.length + 0.001;
    }
    assert.equal(new Set(played.slice(0, 6)).size, 6, id + ' plays all its songs before it repeats one');
  }
});

test('a tune sits on its chords: long notes on the strong beats belong to the bass note\'s key', () => {
  for (const id of ids) {
    const s = song(id, 0), pitched = s.events.filter((e) => e.midi > 20), names = new Map();
    // How many different notes of the twelve carry most of the sound: a key has seven.
    const weight = Array(12).fill(0);
    for (const e of pitched) weight[e.midi % 12] += e.dur * e.gain;
    const sorted = [...weight].sort((a, b) => b - a), sum = sorted.reduce((a, b) => a + b);
    assert.ok(sorted.slice(0, 8).reduce((a, b) => a + b) / sum > 0.9, `${id}: ${sorted.map((v) => (v / sum).toFixed(2))}`);
    for (const e of pitched) names.set(e.name, (names.get(e.name) ?? 0) + 1);
    assert.ok(names.size >= 3, id);
  }
});

test('pieces fit together without a seam, and the level stays under full scale', () => {
  for (const id of ids) {
    const whole = new Studio(RATE, (t) => programAt(id, t)), parts = new Studio(RATE, (t) => programAt(id, t));
    const from = Math.round((onAir(id, NOW).start + 20) * RATE), n = RATE * 4;
    const [l] = whole.render(from, n);
    let at = from, sum = 0;
    for (const size of [RATE, 777, RATE * 2, n - RATE * 3 - 777]) {
      const [a] = parts.render(at, size);
      for (let i = 0; i < size; i += 7) assert.ok(Math.abs(a[i] - l[at - from + i]) < 1e-6, `${id} at ${(at - from + i) / RATE} s`);
      at += size;
    }
    for (const v of l) { assert.ok(Math.abs(v) < 0.98); sum += v * v; }
    const db = 10 * Math.log10(sum / n);
    assert.ok(db > -26 && db < -11, `${id}: ${db.toFixed(1)} dB`);
  }
});

test('a song change is quiet on both sides and the next song starts', () => {
  const id = 'lowbeam', studio = new Studio(RATE, (t) => programAt(id, t)), now = onAir(id, NOW), end = Math.round((now.start + now.length) * RATE);
  const [l, r] = studio.render(end - RATE, RATE * 3);
  for (let i = RATE - 60; i < RATE + 20; i++) assert.ok(Math.abs(l[i]) < 0.02 && Math.abs(r[i]) < 0.02);
  assert.ok(l.subarray(RATE * 1.5).some((v) => Math.abs(v) > 0.05));
});

test('strings are in tune although their loop is a whole number of samples', () => {
  const s = new Synth(RATE);
  for (const [name, midi] of [['acoustic', 60], ['acoustic', 79], ['banjo', 74], ['accordion', 72]]) {
    const x = s.note(name, midi, 0.6), P = RATE / hz(midi), a = Math.floor(0.1 * RATE), n = Math.floor(0.2 * RATE);
    let best = -Infinity, at = 0;
    for (let L = P * 8 * 0.98; L < P * 8 * 1.02; L += 0.25) {
      const j = Math.floor(L), f = L - j;
      let q = 0;
      for (let i = a; i < a + n; i++) q += x[i] * (x[i + j] * (1 - f) + x[i + j + 1] * f);
      if (q > best) { best = q; at = L; }
    }
    assert.ok(Math.abs(1200 * Math.log2((P * 8) / at)) < 8, `${name} ${midi}`);
  }
});

test('the kept notes stay within a few megabytes', () => {
  const studio = new Studio(RATE, (t) => programAt('bluestem', t));
  studio.render(Math.round(onAir('bluestem', NOW).start * RATE), RATE * 60);
  const held = [...studio.synth.notes.values()].reduce((n, x) => n + x.byteLength, 0);
  assert.equal(held, studio.synth.bytes);
  assert.ok(held < 7.5e6, held + ' bytes');
});

// ---------- the player in the game (town-radio.js) ----------

globalThis.document ??= { addEventListener() {}, hidden: false };
globalThis.window ??= { addEventListener() {} };
const { CarRadio, PROGRAMS } = await import('../../public/golf/js/town-radio.js');
const { LiveRadio } = await import('../../public/golf/js/radio-live.js');
const { IndoorAudio, shelfStation } = await import('../../public/golf/js/indoor-audio.js');

/** An audio context and a worker that only write down what they are told. */
function studioFor(t) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: NOW * 1000 });
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const started = [], asked = [], nodes = { live: 0 };
  const ctx = {
    state: 'running', currentTime: 5,
    createGain: () => ({ gain: param(), connect() { nodes.live++; }, disconnect() { nodes.live--; } }),
    createBuffer: (channels, length, rate) => ({ length, duration: length / rate, data: [], copyToChannel(x, c) { this.data[c] = x; } }),
    createBufferSource() { const s = { connect() {}, disconnect() {}, start(at, offset) { Object.assign(s, { at, offset }); started.push(s); }, stop(at) { s.stopped = at; } }; return s; },
  };
  const sound = { ctx, own: {}, enabled: true, noise() {}, attachMedia: (el) => el };
  let worker = null;
  const makeWorker = () => (worker = { postMessage: (m) => asked.push(m), terminate() { this.gone = true; } });
  const answer = (m = asked.at(-1)) => worker.onmessage({ data: { id: m.id, from: m.from, left: new Float32Array(m.count + m.lap).fill(0.5), right: new Float32Array(m.count + m.lap).fill(0.5) } });
  const pass = (s) => { t.mock.timers.tick(s * 1000); ctx.currentTime += s; };
  return { ctx, sound, started, asked, nodes, answer, pass, makeWorker, worker: () => worker };
}

test('pieces of a live station are laid end to end on the clock and cross-fade to an even level', (t) => {
  const f = studioFor(t), radio = new LiveRadio(f.sound, f.makeWorker);
  for (let i = 0; i < 40; i++) { radio.play('lowbeam'); if (f.asked.length > f.started.length) f.answer(); f.pass(0.25); }
  assert.ok(f.started.length >= 3 && f.started.length <= 6, f.started.length + ' pieces in ten seconds');
  for (let k = 1; k < f.started.length; k++) {
    const a = f.started[k - 1], b = f.started[k], lap = a.at + a.buffer.duration - b.at;
    assert.ok(Math.abs(lap - 0.02) < 1e-4, 'lap ' + lap);
    const n = Math.round(lap * 32000), x = a.buffer.data[0], y = b.buffer.data[0];
    for (let i = 0; i < n; i++) assert.ok(Math.abs(x[x.length - n + i] + y[i] - 0.5) < 1e-5);
  }
  const m = f.asked[0];
  assert.ok(Math.abs(m.from / m.rate - f.started[0].at - (NOW - 5)) < 1e-4, 'the first piece is heard at the moment it was made for');
});

test('changing the station silences the old one, and its late piece is thrown away', (t) => {
  const f = studioFor(t), radio = new LiveRadio(f.sound, f.makeWorker);
  radio.play('lowbeam'); f.answer(); radio.play('lowbeam');
  const late = f.asked.at(-1);
  radio.play('gravel');
  assert.ok(f.started[0].stopped > 0);
  f.answer(late);
  assert.equal(f.started.length, 1);
  f.answer(f.asked.at(-1));
  assert.equal(f.started.length, 2);
  assert.equal(f.asked.at(-1).station, 'gravel');
});

test('after the tab slept the station is where the clock is, not where it stopped', (t) => {
  const f = studioFor(t), radio = new LiveRadio(f.sound, f.makeWorker);
  radio.play('backlot'); f.answer();
  t.mock.timers.tick(60000); // the clock ran, the audio context did not
  radio.play('backlot');
  const m = f.asked.at(-1);
  assert.ok(Math.abs(m.from / m.rate - (NOW + 60)) < 0.3);
});

test('a slow answer starts in the middle instead of falling behind', (t) => {
  const f = studioFor(t), radio = new LiveRadio(f.sound, f.makeWorker);
  radio.play('polkabarn');
  f.pass(0.8); f.answer();
  const [s] = f.started;
  assert.ok(s.offset > 0.6 && s.offset < 0.75, 'offset ' + s.offset);
  assert.ok(Math.abs(s.at - f.ctx.currentTime - 0.01) < 1e-6);
});

test('the worker leaves half a minute after the radio is off, and a broken one is not called again', (t) => {
  const f = studioFor(t), radio = new LiveRadio(f.sound, f.makeWorker);
  radio.play('gravel'); radio.stop();
  t.mock.timers.tick(29000); assert.ok(!f.worker().gone);
  t.mock.timers.tick(2000); assert.ok(f.worker().gone);
  assert.equal(f.nodes.live, 0, 'nothing stays connected');
  let calls = 0;
  const broken = new LiveRadio(f.sound, () => { calls++; throw Error('no workers here'); });
  broken.play('gravel'); broken.play('gravel');
  assert.equal(calls, 1);
  assert.ok(broken.failed);
});

test('the car radio names a song once, and again for the next song', (t) => {
  const f = studioFor(t), radio = new CarRadio(f.sound);
  radio.live.makeWorker = f.makeWorker;
  assert.equal(radio.announce(), null);
  radio.sync('bluestem', true);
  const line = radio.announce();
  assert.ok(line.startsWith('Bluestem Country') && line.includes(PROGRAMS.bluestem.title));
  assert.equal(radio.announce(), null);
  radio.sync('bluestem', false); f.pass(2); radio.sync('bluestem', true); // a look at the map
  assert.equal(radio.announce(), null);
  const now = onAir('bluestem');
  f.pass(now.start + now.length - Date.now() / 1000 + 0.1);
  radio.sync('bluestem', true);
  assert.notEqual(radio.announce(), line);
});

test('a diner has a radio on the shelf, always the same station, and it stops at the door', (t) => {
  const f = studioFor(t), at = { venue: 'Diner', x: 240, z: 1660 };
  f.ctx.createBiquadFilter = () => ({ frequency: { value: 0, setTargetAtTime() {} }, connect: (to) => to });
  const plain = f.ctx.createGain; f.ctx.createGain = () => Object.assign(plain(), { connect: (to) => to });
  const room = new IndoorAudio(f.ctx, {}, () => null);
  room.enter({ kind: 'shop' }, at);
  assert.equal(room.room, 'diner');
  assert.ok(isLive(room.station) && room.station === shelfStation('diner', at));
  for (const quiet of ['home', 'office', 'hall', 'shed', 'quiet']) assert.equal(shelfStation(quiet, at), null);
  globalThis.Worker = class { constructor() { return f.makeWorker(); } };
  t.after(() => { delete globalThis.Worker; });
  room.update({ people: 3 });
  assert.equal(f.asked.at(-1).station, room.station);
  f.answer();
  assert.equal(f.started.length, 1);
  f.pass(0.2); room.update(null);
  assert.ok(f.started[0].stopped > 0);
  room.enter({ kind: 'house' }, { kind: 'house', x: 1, z: 1 });
  f.pass(0.2); room.update({ people: 0 });
  assert.equal(room.shelf.station, null);
});
