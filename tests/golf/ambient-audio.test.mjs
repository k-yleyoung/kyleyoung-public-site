import assert from 'node:assert/strict';
import test from 'node:test';
import { SYNTH, TownAmbience, bellsAt, mulberry, placeSound, soundscape, surveyPlace, synthesise, synthJob, townIndex } from '../../public/golf/js/ambient-audio.js';
import { Sound } from '../../public/golf/js/audio.js';
import { SURFACE } from '../../public/golf/js/config.js';

class Param {
  value = 0;
  target = null;
  setTargetAtTime(v) { assert.ok(Number.isFinite(v)); this.target = v; }
  setValueAtTime(v) { assert.ok(Number.isFinite(v)); this.value = v; }
}

class Node {
  gain = new Param(); frequency = new Param(); Q = new Param(); pan = new Param(); playbackRate = new Param();
  connect(n) { return n; }
  disconnect() {}
  start(when = 0) { this.started = when; }
}

function context() {
  return {
    currentTime: 0, sampleRate: 48000, sources: [], destination: new Node(),
    createGain: () => new Node(), createBiquadFilter: () => new Node(), createStereoPanner: () => new Node(),
    createBufferSource() { const n = new Node(); this.sources.push(n); return n; },
    createBuffer: (channels, length, rate) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { numberOfChannels: channels, length, sampleRate: rate, duration: length / rate, getChannelData: (i) => data[i], copyToChannel: (c, i) => data[i].set(c) };
    },
  };
}

const summerDay = { time: 60, night: 0, twilight: 0, rain: 0, wetness: 0, cloud: 0.05, windX: 1.5, windZ: 0, morning: false, snow: 0 };
const summerNight = { ...summerDay, night: 1 };
const residential = { green: 0.75, built: 0.25, water: 0, homes: 0.6, traffic: 0.4, downtown: false };
const downtown = { green: 0.3, built: 0.7, water: 0, homes: 0.2, traffic: 0.8, downtown: true };

test('every ambient sound synthesises to finite audio within its peak, repeatably', () => {
  for (const name of Object.keys(SYNTH)) {
    const { rate, channels } = synthesise(name);
    assert.ok(rate === 22050 || rate === 16000 || rate === 11025, name);
    for (const c of channels) {
      assert.ok(c.length > rate * 0.1, name);
      let peak = 0, energy = 0;
      for (const v of c) { assert.ok(Number.isFinite(v), name); peak = Math.max(peak, Math.abs(v)); energy += v * v; }
      assert.ok(peak <= 0.91 && peak > 0.3, `${name} peak ${peak}`);
      assert.ok(energy > 0, name);
    }
    assert.deepEqual(synthesise(name).channels[0].slice(0, 400), channels[0].slice(0, 400), name);
  }
});

test('long sounds are made in slices so idle time is never blocked by one big job', () => {
  for (const name of ['cicadaChorus', 'crickets', 'katydids']) {
    const job = synthJob(name);
    let slices = 1;
    while (!job()) slices++;
    assert.ok(slices >= 3, `${name} took ${slices} slices`);
  }
});

test('the day sounds like day and the night like night', () => {
  const day = soundscape(summerDay, residential);
  const night = soundscape(summerNight, residential);
  assert.ok(day.birds > 0.5 && day.cicadas > 0.4 && day.crickets === 0 && day.owls === 0);
  assert.ok(night.birds < 0.01 && night.cicadas === 0 && night.crickets > 0.6 && night.katydids > 0.5 && night.owls > 0.4);
  assert.ok(day.mowers > 0.3 && night.mowers === 0);
  // The dawn chorus is louder than midday birdsong.
  const dawn = soundscape({ ...summerDay, night: 0.42, twilight: 1, morning: true }, residential);
  assert.ok(dawn.birds > day.birds);
});

test('rain, snow, downtown and the river change what is heard', () => {
  const rain = soundscape({ ...summerDay, rain: 0.8, wetness: 0.9, cloud: 0.9, windX: 2.7, windZ: 0.84 }, residential);
  assert.ok(rain.cicadas < 0.1 && rain.mowers === 0 && rain.wind > soundscape(summerDay, residential).wind);
  const winter = soundscape({ ...summerNight, snow: 0.6 }, residential);
  assert.equal(winter.crickets, 0);
  assert.equal(winter.katydids, 0);
  const city = soundscape(summerDay, downtown);
  assert.ok(city.city === 1 && city.cicadas === 0 && city.dogs === 0 && city.hum > soundscape(summerDay, residential).hum);
  assert.ok(soundscape(summerNight, { ...residential, water: 0.9 }).frogs > 0.8);
  assert.equal(soundscape(summerNight, residential).frogs, 0);
});

test('church bells ring nine, twelve and six on the game clock', () => {
  assert.deepEqual(bellsAt(0), { hour: 12, strokes: 12 });
  assert.deepEqual(bellsAt(40 * 6 + 1), { hour: 18, strokes: 6 });
  assert.deepEqual(bellsAt(40 * 21 + 5), { hour: 9, strokes: 9 });
  assert.equal(bellsAt(40 * 2).strokes, 0);
  assert.equal(bellsAt(NaN).strokes, 0);
});

test('the place survey reads lawns, pavement, water and homes from the course', () => {
  const course = {
    buildings: [
      ...Array.from({ length: 30 }, (_, i) => ({ kind: 'house', poly: [[i * 4, 0], [i * 4 + 3, 0], [i * 4 + 3, 3], [i * 4, 3]] })),
      { kind: 'church', poly: [[500, 500], [510, 500], [510, 510], [500, 510]] },
    ],
    zones: [{ kind: 'church', poly: [[-900, 0], [-890, 0], [-890, 10]] }],
  };
  const index = townIndex(course);
  assert.equal(index.churches.length, 2);
  assert.ok(index.nearestChurch(505, 512) < 10);
  const list = [];
  assert.ok(index.homesNear(40, 0, list) >= 28 && list.length > 0);
  const world = { surfaceAt: (x) => (x > 0 ? SURFACE.ROUGH : SURFACE.WATER) };
  const place = surveyPlace(world, 0, 0, index, [{ x: 10, z: 0, speed: 15 }]);
  assert.ok(place.green > 0.3 && place.water > 0.5 && place.homes > 0.9 && place.traffic > 0);
});

test('placed sounds pan to the side they come from and fade with distance', () => {
  const listener = { x: 0, z: 0, yaw: 0 };
  const east = placeSound(30, 0, listener);
  const west = placeSound(-30, 0, listener);
  assert.ok(east.pan > 0.9 && west.pan < -0.9);
  assert.ok(placeSound(200, 0, listener).gain < east.gain);
  assert.ok(placeSound(200, 0, listener).cutoff < east.cutoff);
});

function ambience() {
  const ctx = context();
  const jobs = [];
  const amb = new TownAmbience(ctx, ctx.destination, { rng: mulberry(3), schedule: (job) => jobs.push(job) });
  const run = () => { while (jobs.length) jobs.shift()({ timeRemaining: () => 50 }); };
  const world = { surfaceAt: () => SURFACE.ROUGH, course: { buildings: Array.from({ length: 40 }, (_, i) => ({ kind: 'house', poly: [[i * 3, 10], [i * 3 + 2, 10], [i * 3 + 2, 12]] })), zones: [] } };
  const step = (listener, seconds) => {
    for (let t = 0; t < seconds; t += 0.1) { ctx.currentTime += 0.1; amb.update(listener, []); run(); }
  };
  return { ctx, amb, world, step };
}

test('the ambience fades in outdoors, plays birds by day and insects at night, and fades out indoors', () => {
  const { ctx, amb, world, step } = ambience();
  const listener = { x: 0, z: 0, yaw: 0, weather: summerDay, world };
  step(listener, 30);
  assert.equal(amb.bus.gain.target, 1);
  assert.ok(amb.beds, 'wind and hum beds start');
  assert.ok(amb.loops.has('cicadaChorus'), 'cicadas by day');
  assert.ok(!amb.loops.has('crickets'), 'no crickets by day');
  const birdsong = ctx.sources.filter((s) => s.buffer?.sampleRate === 22050 && !s.loop).length;
  assert.ok(birdsong >= 5, `birds sang ${birdsong} times in 30 s`);
  step({ ...listener, weather: summerNight }, 20);
  assert.ok(amb.loops.has('crickets') && amb.loops.has('katydids'));
  assert.ok(amb.loops.get('cicadaChorus').gain.gain.target < 0.001, 'cicadas stop after dark');
  amb.update(null);
  assert.equal(amb.bus.gain.target, 0);
  assert.ok(amb.voices.length <= 6, 'one-shot voices are pooled');
});

test('panic in the street silences the birds and sets the dogs barking', () => {
  const { ctx, amb, world, step } = ambience();
  const listener = { x: 0, z: 0, yaw: 0, weather: summerDay, world, walkers: [{ state: 'flee', x: 5, z: 5 }] };
  step({ ...listener, walkers: [] }, 3);
  const before = ctx.sources.length;
  step(listener, 6);
  assert.ok(amb.quiet > 0);
  const barks = ctx.sources.slice(before).filter((s) => s.buffer && /Bark/.test([...amb.buffers].find(([, b]) => b === s.buffer)?.[0] ?? ''));
  assert.ok(barks.length > 0, 'dogs bark');
});

test('cues from the world and mowers are placed where they happen', () => {
  const { ctx, amb, world, step } = ambience();
  const listener = { x: 0, z: 0, yaw: 0, weather: summerDay, world };
  step(listener, 2);
  amb.cue('flutter', 10, 0, 1);
  amb.setSources([{ id: 7, kind: 'mower', x: -20, z: 0, load: 1 }]);
  step(listener, 1);
  assert.ok(ctx.sources.some((s) => s.buffer && amb.buffers.get('flutter') === s.buffer));
  const mower = amb.mowers[0];
  assert.ok(mower && mower.pan.target < -0.9 && mower.level.gain.target > 0);
});

test('the master switch silences the ambience with everything else', () => {
  const sound = new Sound();
  sound.ctx = context();
  sound.master = sound.ctx.createGain();
  const world = { surfaceAt: () => SURFACE.ROUGH, heightAt: () => 0, course: { buildings: [], zones: [] } };
  sound.street({ x: 0, y: 1.5, z: 0, yaw: 0, weather: summerDay, world }, [], [], 3);
  assert.ok(sound.ambience);
  sound.setEnabled(false);
  assert.equal(sound.ambience.bus.gain.target, 0);
  // Without the weather (older callers) nothing is created.
  const plain = new Sound();
  plain.ctx = context();
  plain.master = plain.ctx.createGain();
  plain.street({ x: 0, y: 1.5, z: 0, yaw: 0 }, [], [], 3);
  assert.equal(plain.ambience, null);
});

test('downtown is not silent at night: nighthawks over the lights, a car a few streets off, coolers that never stop', () => {
  const night = soundscape(summerNight, downtown), day = soundscape(summerDay, downtown), homes = soundscape(summerNight, residential);
  assert.ok(night.nighthawks > 0.8 && day.nighthawks === 0 && homes.nighthawks < 0.4);
  assert.ok(night.streets > 2 * day.streets && night.streets > homes.streets);
  assert.ok(night.cooling > 1.5 * homes.cooling);
  assert.ok(night.crickets > 0.2 && night.crickets < 0.5 * homes.crickets, 'crickets in the street trees, far fewer than on the lawns');
  assert.equal(soundscape({ ...summerNight, snow: 0.6 }, downtown).nighthawks, 0);
  assert.equal(soundscape({ ...summerNight, rain: 0.6 }, downtown).nighthawks, 0);
});
