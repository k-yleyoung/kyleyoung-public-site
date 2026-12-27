// What a crash sounds like, made once per audio context: the blow itself, sheet metal folding, glass going, trim and
// plastic raining down, and what was hit: another car, brick, timber, a steel pole, a person. A car grinding along a
// wall scrapes. How hard the blow was decides which of these are heard and how loud. Nothing is downloaded.
//
// audio.js crash() plays them. They go past the engine to the master, with a limiter of their own, and dip the rest
// for an instant like a shot does (audio-mix.js flinch).
import { panesGone } from './crash-damage.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Seeded noise from 0 to 1, so every session sounds the same. */
function dice(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/** Adds a struck part: a few damped tones [Hz, seconds, level] and the tick of the blow. */
function strike(out, rate, at, level, tones, tick, rnd) {
  const from = Math.round(at * rate);
  for (const [hz, tau, share] of tones) {
    if (hz > rate * 0.45) continue;
    const r = Math.exp(-1 / (tau * rate)), k = 2 * r * Math.cos(TAU * hz / rate), n = Math.min(out.length - from, Math.round(tau * rate * 6));
    let y1 = level * share * Math.sin(TAU * hz / rate), y2 = 0; // a damped sine, two multiplications a sample
    for (let i = 0; i < n; i++) { out[from + i] += y1; const y = k * y1 - r * r * y2; y2 = y1; y1 = y; }
  }
  const [tau, share] = tick, n = Math.min(out.length - from, Math.round(tau * rate * 6));
  for (let i = 0; i < n; i++) out[from + i] += level * share * (rnd() * 2 - 1) * Math.exp(-i / (tau * rate));
}

/** Adds the weight behind a blow: a falling low note under a dull burst. */
function weight(out, rate, level, [from, to], tau, cut, rnd) {
  const n = Math.min(out.length, Math.round(tau * rate * 6)), pole = 1 - Math.exp(-TAU * cut / rate);
  let phase = 0, low = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate, fall = Math.exp(-t / tau);
    phase += TAU * (to + (from - to) * Math.exp(-t / (tau * 0.6))) / rate;
    low += (rnd() * 2 - 1 - low) * pole;
    out[i] += level * Math.min(1, t * 900) * fall * (Math.sin(phase) + 2.2 * low);
  }
}

/** Sheet metal folding: hundreds of small buckles, thick at first, then fewer, over the weight of the car. */
function crunch(rate, { length, buckles, heavy, seed }) {
  const out = new Float32Array(Math.round(length * rate)), rnd = dice(seed);
  weight(out, rate, 0.42 * heavy, [120, 46], 0.05 + 0.05 * heavy, 260, rnd);
  for (let i = 0; i < buckles; i++) {
    const t = i ? length * 0.62 * rnd() ** 1.9 : 0, hz = 300 * 8 ** rnd(), tau = 0.006 + 0.024 * rnd() ** 2;
    const level = (i ? 0.14 + 0.66 * rnd() ** 2 : 0.9) * Math.exp(-t / (length * 0.34));
    // A dented panel's tones do not line up as a bell's do, and folding metal rings only for a moment.
    strike(out, rate, t, level, [[hz, tau, 0.6], [hz * 1.47, tau * 0.8, 0.45], [hz * 2.09, tau * 0.6, 0.35], [hz * 3.3, tau * 0.5, 0.2]], [0.0035, 0.5], rnd);
  }
  return out;
}

/** A pane: the burst, then its pieces on the road. */
function glass(rate) {
  const out = new Float32Array(Math.round(1.3 * rate)), rnd = dice(41);
  let last = 0;
  for (let i = 0, n = Math.round(0.22 * rate); i < n; i++) {
    const w = rnd() * 2 - 1, t = i / rate;
    out[i] += 0.5 * (w - last) * (Math.exp(-t / 0.018) + 0.22 * Math.exp(-t / 0.07)); // only the top of the noise
    last = w;
  }
  for (let i = 0; i < 110; i++) {
    const t = 0.004 + 1.1 * rnd() ** 2.1, hz = 2600 * 3.3 ** rnd();
    strike(out, rate, t, (0.08 + 0.34 * rnd() ** 3) * Math.exp(-t / 0.5), [[hz, 0.004 + 0.016 * rnd(), 0.8], [hz * 1.62, 0.005, 0.4]], [0.0007, 0.3], rnd);
  }
  return out;
}

/** Trim, lamps and plastic coming down: a few pieces, each bouncing quicker and quicker. */
function bits(rate) {
  const out = new Float32Array(Math.round(1.5 * rate)), rnd = dice(67);
  for (let piece = 0; piece < 7; piece++) {
    let t = 0.12 + 0.5 * rnd(), gap = 0.11 + 0.12 * rnd(), level = 0.35 + 0.5 * rnd();
    const hz = 620 * 4 ** rnd(), hard = rnd() < 0.35; // a third of them metal
    for (let b = 0; b < 6 && t < 1.4; b++, t += gap, gap *= 0.62, level *= 0.6) {
      strike(out, rate, t, level, [[hz, hard ? 0.02 : 0.006, 0.7], [hz * 1.83, hard ? 0.012 : 0.004, 0.4]], [0.002, 0.45], rnd);
    }
  }
  return out;
}

/** A steel pole or post: it rings, low and a little sour. */
function clank(rate) {
  const out = new Float32Array(Math.round(1.1 * rate)), rnd = dice(83);
  weight(out, rate, 0.35, [150, 70], 0.04, 400, rnd);
  strike(out, rate, 0, 0.9, [[212, 0.24, 0.5], [563, 0.2, 0.6], [1094, 0.14, 0.5], [1790, 0.09, 0.4], [2655, 0.06, 0.3], [3720, 0.04, 0.2]], [0.003, 0.6], rnd);
  strike(out, rate, 0.085, 0.22, [[563, 0.15, 0.6], [1094, 0.1, 0.5], [1790, 0.06, 0.3]], [0.002, 0.4], rnd); // it whips back
  return out;
}

/** Boards and posts: one hard crack and the splinters after it. */
function snap(rate) {
  const out = new Float32Array(Math.round(0.6 * rate)), rnd = dice(97);
  weight(out, rate, 0.5, [170, 80], 0.035, 600, rnd);
  strike(out, rate, 0.003, 1, [[410, 0.012, 0.7], [760, 0.009, 0.6], [1370, 0.006, 0.5]], [0.005, 0.9], rnd);
  for (let i = 0; i < 26; i++) {
    const t = 0.012 + 0.42 * rnd() ** 1.8, hz = 340 * 6 ** rnd();
    strike(out, rate, t, (0.1 + 0.5 * rnd() ** 2) * Math.exp(-t / 0.16), [[hz, 0.007, 0.6], [hz * 1.7, 0.004, 0.4]], [0.0025, 0.7], rnd);
  }
  return out;
}

/** Brick and stone: a dead knock, then what crumbles off. */
function rubble(rate) {
  const out = new Float32Array(Math.round(1.2 * rate)), rnd = dice(113);
  weight(out, rate, 0.55, [135, 52], 0.06, 420, rnd);
  for (let i = 0; i < 70; i++) {
    const t = 0.02 + 1.05 * rnd() ** 1.7, hz = 260 * 5 ** rnd();
    strike(out, rate, t, (0.1 + 0.6 * rnd() ** 2.4) * Math.exp(-t / 0.42), [[hz, 0.005, 0.8], [hz * 1.9, 0.003, 0.4]], [0.005, 0.8], rnd);
  }
  return out;
}

/** Bodywork dragged along something hard: it catches and lets go some ninety times a second. */
function grind(rate) {
  const out = new Float32Array(Math.round(0.62 * rate)), rnd = dice(131);
  const bands = [[640, 0.5], [1480, 0.8], [2650, 0.6], [4300, 0.35]].map(([hz, share]) => {
    const r = Math.exp(-Math.PI * hz / 5 / rate);
    return { k: 2 * r * Math.cos(TAU * hz / rate), r2: r * r, share: share * (1 - r), y1: 0, y2: 0 };
  });
  let grip = 0, next = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    if (t >= next) { grip = 0.35 + 0.65 * rnd(); next = t + (0.6 + 0.8 * rnd()) / 90; }
    grip *= Math.exp(-1 / (0.012 * rate));
    const w = (rnd() * 2 - 1) * (0.25 + grip);
    let sum = 0;
    for (const b of bands) { const y = w + b.k * b.y1 - b.r2 * b.y2; b.y2 = b.y1; b.y1 = y; sum += y * b.share; }
    out[i] = sum * Math.min(1, t / 0.03) * Math.min(1, (0.62 - t) / 0.25);
  }
  return out;
}

/** Someone struck by a car: a dull, soft blow and the bonnet giving. */
function body(rate) {
  const out = new Float32Array(Math.round(0.4 * rate)), rnd = dice(151);
  weight(out, rate, 1, [105, 55], 0.045, 520, rnd);
  strike(out, rate, 0.006, 0.4, [[168, 0.045, 0.7], [312, 0.03, 0.5], [505, 0.016, 0.3]], [0.004, 0.15], rnd);
  return out;
}

/** A pole or a trunk hitting the road: heavy, hollow, and it settles. */
function log(rate) {
  const out = new Float32Array(Math.round(0.8 * rate)), rnd = dice(173);
  weight(out, rate, 0.8, [100, 48], 0.07, 340, rnd);
  strike(out, rate, 0, 0.7, [[131, 0.07, 0.7], [247, 0.05, 0.6], [418, 0.03, 0.45], [890, 0.012, 0.3]], [0.006, 0.6], rnd);
  strike(out, rate, 0.19, 0.28, [[139, 0.05, 0.7], [262, 0.035, 0.5], [450, 0.02, 0.4]], [0.005, 0.5], rnd);
  return out;
}

/** A tree coming down: the trunk, its twigs breaking, and the leaves, which hiss and go quiet last. */
function boughs(rate) {
  const out = new Float32Array(Math.round(1.7 * rate)), rnd = dice(191), pole = 1 - Math.exp(-TAU * 1500 / rate);
  weight(out, rate, 0.5, [88, 42], 0.09, 300, rnd);
  let low = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, w = rnd() * 2 - 1;
    low += (w - low) * pole;
    out[i] += 0.32 * (w - low) * Math.min(1, t / 0.07) * Math.exp(-t / 0.38);
  }
  for (let i = 0; i < 44; i++) {
    const t = 0.01 + 0.95 * rnd() ** 1.6, hz = 420 * 5 ** rnd();
    strike(out, rate, t, (0.1 + 0.42 * rnd() ** 2) * Math.exp(-t / 0.36), [[hz, 0.005, 0.6], [hz * 1.7, 0.003, 0.4]], [0.0018, 0.7], rnd);
  }
  return out;
}

/** Water thrown up by a broken hydrant and falling back on the road. Its end runs into its start, to be looped. */
function jet(rate) {
  const n = Math.round(2.4 * rate), blend = Math.round(0.2 * rate), long = new Float32Array(n + blend), rnd = dice(211);
  const soft = 1 - Math.exp(-TAU * 3400 / rate), deep = 1 - Math.exp(-TAU * 260 / rate);
  let a = 0, b = 0, slow = 0;
  for (let i = 0; i < long.length; i++) {
    const w = rnd() * 2 - 1;
    a += (w - a) * soft; b += (a - b) * deep; slow += (w - slow) * 0.0012;
    long[i] = (a - 0.8 * b) * (0.8 + 9 * slow);
  }
  for (let i = 0; i < 260; i++) strike(long, rate, (long.length / rate - 0.05) * rnd(), 0.12 + 0.3 * rnd() ** 3, [[700 * 5 ** rnd(), 0.004, 0.5]], [0.0025, 0.5], rnd);
  const out = long.slice(0, n);
  for (let i = 0; i < blend; i++) { const k = i / blend; out[i] = long[i] * Math.sqrt(k) + long[n + i] * Math.sqrt(1 - k); }
  return out;
}

/** Every sound: how it is made, and how hard it is pressed (a denser sound is louder at the same peak). */
export const CRASHES = Object.freeze({
  dent: { make: (r) => crunch(r, { length: 0.28, buckles: 14, heavy: 0.55, seed: 7 }), press: 1.4 },
  crunch: { make: (r) => crunch(r, { length: 0.6, buckles: 90, heavy: 0.85, seed: 19 }), press: 2.2 },
  wreck: { make: (r) => crunch(r, { length: 1.05, buckles: 220, heavy: 1.2, seed: 29 }), press: 3 },
  glass: { make: glass, press: 1.6 }, bits: { make: bits, press: 1 }, clank: { make: clank, press: 1.5 }, snap: { make: snap, press: 1.8 },
  rubble: { make: rubble, press: 1.8 }, grind: { make: grind, press: 1.6 }, body: { make: body, press: 1.8 },
  log: { make: log, press: 1.6 }, boughs: { make: boughs, press: 1.6 }, jet: { make: jet, press: 1.4, loop: true },
});

/** One of them as samples from -1 to 1. */
export function crashSamples(name, rate) {
  const { make, press, loop } = CRASHES[name], out = make(rate);
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const full = Math.tanh(press), fade = loop ? 0 : Math.min(out.length, Math.round(0.01 * rate));
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(press * out[i] / (peak || 1)) / full;
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}

const HIT = { timber: 'snap', bark: 'snap', metal: 'clank', masonry: 'rubble', stone: 'rubble', glass: 'glass', log: 'log', tree: 'boughs' };

/**
 * What is heard of one blow: [sound, level, seconds from now, speed of play].
 * @param {number} force 0 to 1, 1 being a stop from about 30 mph
 * @param {{ car?: boolean, material?: string, scrape?: number, panes?: number, heavy?: number }} what `car`: bodywork is
 *   in it (else a wall falling, say); `broke`: it gave way, and is
 *   heard for itself; `scrape`: sliding speed along it, m/s; `panes`: windows that went; `heavy`: 1 for a car, 5 for a truck, 0.15 for a
 *   motorcycle, which has no panels to fold
 */
export function crashLayers(force, { car = true, material = 'masonry', broke = false, scrape = 0, panes = 0, heavy = 1 } = {}) {
  const f = clamp(force, 0, 1), deep = Math.max(0.4, heavy) ** -0.22, out = [];
  if (car) {
    if (f < 0.3 || heavy < 0.3) out.push(['dent', 0.2 + 1.5 * Math.min(f, 0.45), 0, deep]);
    else if (f < 0.68) out.push(['crunch', 0.42 + 0.55 * f, 0, deep]);
    else out.push(['wreck', 0.5 + 0.4 * f, 0, deep]);
    if (f > 0.42) out.push(['bits', 0.1 + 0.28 * f, 0.05, 1]);
    if (panes) out.push(['glass', 0.4 + 0.1 * Math.min(3, panes), 0.012, 1]);
  }
  if (material === 'vehicle') out.push([f < 0.3 ? 'dent' : 'crunch', 0.55 * (0.2 + 0.8 * f), 0.014, 0.86]); // the other car's side of it
  else if (HIT[material] && !(car && broke)) out.push([HIT[material], (car ? 0.55 : 1) * (0.15 + 0.85 * f), 0, 1]);
  if (scrape > 5) out.push(['grind', clamp(scrape / 70, 0.07, 0.26), 0.02, 0.9 + scrape / 120]);
  return out;
}

export class CrashAudio {
  /** @param {AudioContext} ctx @param {AudioNode} master @param {object} [desk] audio-mix.js: dips the rest for a moment */
  constructor(ctx, master, desk = null) {
    this.ctx = ctx;
    this.desk = desk;
    this.buffers = new Map();
    this.panes = new WeakMap(); // vehicle -> windows already gone
    this.bodyAt = -1;
    this.out = ctx.createGain();
    const limit = ctx.createDynamicsCompressor?.();
    if (limit) {
      for (const [key, value] of [['threshold', -10], ['knee', 6], ['ratio', 8], ['attack', 0.001], ['release', 0.12]]) limit[key].value = value;
      this.out.connect(limit).connect(master);
    } else this.out.connect(master);
  }

  #buffer(name) {
    let buffer = this.buffers.get(name);
    if (!buffer) {
      const rate = this.ctx.sampleRate, samples = crashSamples(name, rate);
      buffer = this.ctx.createBuffer(1, samples.length, rate);
      buffer.getChannelData(0).set(samples);
      this.buffers.set(name, buffer);
    }
    return buffer;
  }

  /** Make them all while nothing else is going on, one at a time, so that the first crash costs no frame. */
  warm(later = globalThis.requestIdleCallback ? (job) => globalThis.requestIdleCallback(job, { timeout: 4000 }) : (job) => setTimeout(job, 60)) {
    if (this.warming) return;
    this.warming = true;
    const names = Object.keys(CRASHES), next = () => { const name = names.shift(); if (name) { this.#buffer(name); later(next); } };
    later(next);
  }

  #play(layers, { distance = 0, side = 0, inside = false } = {}) {
    const { ctx } = this, now = ctx.currentTime, near = 1 / (1 + distance / 16) ** 1.1;
    const cut = ctx.createBiquadFilter(), pan = ctx.createStereoPanner?.();
    cut.type = 'lowpass';
    cut.Q.value = 0.4;
    cut.frequency.value = (inside ? 6500 : 19000) / (1 + distance / 40);
    if (pan) { pan.pan.value = clamp(side || 0, -1, 1) * 0.5; cut.connect(pan).connect(this.out); } else cut.connect(this.out);
    const arrives = now + (distance > 30 ? distance / 343 : 0);
    let last = null, ends = 0;
    for (const [name, level, delay, rate] of layers) {
      const source = ctx.createBufferSource(), gain = ctx.createGain(), speed = rate * (0.94 + 0.12 * Math.random());
      source.buffer = this.#buffer(name);
      source.playbackRate.value = speed;
      gain.gain.value = level * near;
      source.connect(gain).connect(cut);
      source.start(arrives + delay);
      const end = delay + (source.buffer.duration || 1) / speed;
      if (end >= ends) { ends = end; last = source; }
    }
    if (last) last.onended = () => { cut.disconnect(); pan?.disconnect(); };
    return near;
  }

  /** A blow. `vehicle`: the car it happened to, for its glass and its weight; the rest as for crashLayers and #play. */
  hit(force, { vehicle = null, mass = 1400, ...what } = {}) {
    if (!(force > 0.02)) return;
    let panes = 0;
    if (vehicle) { const gone = panesGone(vehicle); panes = Math.max(0, gone - (this.panes.get(vehicle) ?? 0)); this.panes.set(vehicle, gone); }
    const near = this.#play(crashLayers(force, { panes, heavy: clamp(mass / 1400, 0.01, 7), ...what }), what);
    this.desk?.flinch?.(clamp(force, 0, 1) * 0.9 * near, what.distance > 30 ? what.distance / 343 : 0);
  }

  /** The water of a broken hydrant, for as long as this keeps being called. `level` 0 to 1 where you stand, `side` -1 to 1. */
  gush(level, side = 0) {
    const { ctx } = this, now = ctx.currentTime;
    if (!(level > 0.004)) { this.water?.source.stop(now + 0.8); this.water?.gain.gain.setTargetAtTime(0, now, 0.15); this.water = null; return; }
    if (this.water && now - this.water.at < 0.1) return;
    if (!this.water) {
      const source = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner?.();
      source.buffer = this.#buffer('jet');
      source.loop = true;
      gain.gain.value = 0;
      if (pan) source.connect(gain).connect(pan).connect(this.desk?.world ?? this.out); else source.connect(gain).connect(this.desk?.world ?? this.out);
      source.onended = () => { source.disconnect(); gain.disconnect(); pan?.disconnect(); };
      source.start(now);
      this.water = { source, gain, pan };
    }
    const g = this.water.gain.gain;
    this.water.at = now;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(0.22 * level, now, 0.12);
    g.setTargetAtTime(0, now + 0.7, 0.2); // nobody keeps it going while the game is paused
    this.water.pan?.pan.setTargetAtTime(clamp(side || 0, -1, 1) * 0.7, now, 0.1);
  }

  /** A person struck at `speed` m/s. Once for one blow, however many frames it lasts. */
  person(speed, { distance = 0, side = 0, inside = false } = {}) {
    const now = this.ctx.currentTime;
    if (!(speed > 2) || now - this.bodyAt < 0.35) return;
    this.bodyAt = now;
    const f = clamp(speed / 16, 0.15, 1), layers = [['body', 0.25 + 0.6 * f, 0, 1]];
    if (f > 0.5) layers.push(['dent', 0.3 * f, 0.02, 0.9]);
    this.#play(layers, { distance, side, inside });
  }
}
