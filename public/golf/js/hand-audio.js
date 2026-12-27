// Things handled and struck close by, each made once per audio context: car doors and the starter, blows with the fist,
// getting over a wall, a hard landing, the golf ball off the club, on the ground and in the hole, and what breaks in
// town (a live wire, a transformer, boards, brick). Nothing is downloaded. audio.js handle() plays them.
import { CHIMES } from './chime-audio.js';
import { dice, strike, weight } from './strike-synth.js';

const TAU = Math.PI * 2;
const room = (seconds, rate) => new Float32Array(Math.round(seconds * rate));

/** Adds a brush of noise between two frequencies: cloth, air, grass. `shape(t)` is its loudness. */
function brush(out, rate, at, seconds, low, high, shape, rnd) {
  const from = Math.round(at * rate), n = Math.min(out.length - from, Math.round(seconds * rate)), a = 1 - Math.exp(-TAU * high / rate), b = 1 - Math.exp(-TAU * low / rate);
  let top = 0, bottom = 0;
  for (let i = 0; i < n; i++) {
    top += (rnd() * 2 - 1 - top) * a;
    bottom += (top - bottom) * b;
    out[from + i] += (top - bottom) * shape(i / rate);
  }
}
/** Rises over `up` seconds and falls away with `tau`. */
const puff = (level, up, tau) => (t) => level * Math.min(1, t / up) * Math.exp(-Math.max(0, t - up) / tau);

/** The handle lifts the latch out of its striker, the seal lets go. */
function doorOpen(rate) {
  const out = room(0.36, rate), rnd = dice(301);
  strike(out, rate, 0, 0.5, [[1650, 0.008, 0.6], [2900, 0.006, 0.5], [4300, 0.004, 0.3]], [0.0012, 0.5], rnd);
  strike(out, rate, 0.034, 0.9, [[295, 0.022, 0.5], [820, 0.014, 0.6], [1500, 0.009, 0.5], [2450, 0.005, 0.3]], [0.002, 0.5], rnd);
  strike(out, rate, 0.052, 0.4, [[164, 0.04, 0.6], [243, 0.03, 0.4]], [0.004, 0.1], rnd);
  brush(out, rate, 0.05, 0.28, 300, 2600, puff(0.35, 0.03, 0.06), rnd);
  return out;
}

/** A car door shut: the weight of it, the panel, and the latch catching twice. */
function doorShut(rate) {
  const out = room(0.55, rate), rnd = dice(307);
  weight(out, rate, 0.55, [94, 52], 0.05, 280, rnd);
  strike(out, rate, 0, 0.75, [[148, 0.05, 0.6], [231, 0.04, 0.5], [372, 0.025, 0.4], [610, 0.014, 0.3], [1040, 0.008, 0.2]], [0.003, 0.35], rnd);
  strike(out, rate, 0.005, 0.5, [[1900, 0.007, 0.5], [3200, 0.005, 0.35]], [0.001, 0.4], rnd);
  strike(out, rate, 0.021, 0.34, [[1720, 0.007, 0.5], [2850, 0.005, 0.35]], [0.001, 0.4], rnd);
  for (let i = 0; i < 6; i++) strike(out, rate, 0.03 + 0.1 * rnd(), 0.05 * (1 + rnd()), [[2100 + 1900 * rnd(), 0.004, 0.6]], [0.0008, 0.4], rnd); // the glass in its channel
  brush(out, rate, 0, 0.2, 200, 1500, puff(0.4, 0.004, 0.035), rnd);
  return out;
}

const TURN = 0.133; // s from one compression to the next

/** The starter: its pinion goes in with a clunk, then it labours over every compression. */
function crank(rate) {
  const out = room(1.12, rate), rnd = dice(311);
  strike(out, rate, 0, 0.8, [[240, 0.02, 0.6], [905, 0.01, 0.5], [2100, 0.006, 0.3]], [0.002, 0.5], rnd);
  let phase = 0, turn = 0, rough = 0, low = 0;
  for (let i = Math.round(0.02 * rate); i < out.length; i++) {
    const t = i / rate, beat = t / TURN, push = 0.5 - 0.5 * Math.cos(TAU * beat), hard = push ** 2 * (0.9 + 0.2 * ((Math.floor(beat) * 7) % 4) / 3); // no two cylinders alike
    const speed = Math.min(1, t / 0.07) * (1 - 0.3 * hard);
    phase += 372 * speed / rate; turn += 96 * speed / rate;
    rough += ((rnd() * 2 - 1) - rough) * 0.2;
    low += ((rnd() * 2 - 1) - low) * 0.09;
    const whine = Math.sin(TAU * phase) + 0.6 * Math.sin(2 * TAU * phase + 0.6) + 0.42 * Math.sin(3 * TAU * phase + 1.9) + 0.26 * Math.sin(5 * TAU * phase + 0.4);
    out[i] += 0.17 * whine * (0.6 + 0.4 * hard) * (1 + 0.5 * rough) + (1.1 * low + 0.2 * Math.sin(TAU * turn)) * (0.35 + 0.9 * hard) + 0.1 * rough;
  }
  return out;
}

/** A fist landing: dull and short, with the slap of skin or cloth on top. */
function punch(rate, seed) {
  const out = room(0.24, rate), rnd = dice(seed), deep = 118 + 34 * rnd();
  weight(out, rate, 0.8, [deep, deep * 0.45], 0.026 + 0.01 * rnd(), 700, rnd);
  strike(out, rate, 0.001, 0.4, [[210 + 60 * rnd(), 0.02, 0.6], [430 + 120 * rnd(), 0.011, 0.4]], [0.0035, 0.3], rnd);
  brush(out, rate, 0, 0.09, 700, 4200, puff(1.5, 0.001, 0.008 + 0.005 * rnd()), rnd);
  brush(out, rate, 0.012, 0.2, 500, 2600, puff(0.22, 0.02, 0.05), rnd);
  return out;
}

/** An arm or a bat through the air. */
function swing(rate) {
  const out = room(0.3, rate), rnd = dice(331);
  let y1 = 0, y2 = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, fast = Math.exp(-(((t - 0.13) / 0.05) ** 2)), hz = 380 + 1150 * fast, r = Math.exp(-Math.PI * hz * 0.5 / rate);
    const y = (rnd() * 2 - 1) * (1 - r) + 2 * r * Math.cos(TAU * hz / rate) * y1 - r * r * y2;
    y2 = y1; y1 = y;
    out[i] = y * fast;
  }
  return out;
}

/** Palms on the wall, clothes, and a shoe that scuffs it. `effort` 0 for a vault, 1 for hauling yourself up. */
function over(rate, effort) {
  const out = room(0.55 + 0.6 * effort, rate), rnd = dice(337 + effort);
  const palm = (at, level) => { strike(out, rate, at, level, [[176, 0.02, 0.6], [324, 0.013, 0.5], [590, 0.007, 0.3]], [0.004, 0.5], rnd); brush(out, rate, at, 0.06, 600, 3200, puff(level, 0.001, 0.007), rnd); };
  palm(0.01, 0.8); palm(0.045 + 0.05 * effort, 0.65);
  for (const at of effort ? [0.26, 0.45, 0.7] : [0.2]) brush(out, rate, at, 0.16, 900, 3600, puff(0.5, 0.03, 0.035), rnd);
  let slow = 0;
  brush(out, rate, 0.03, out.length / rate - 0.03, 700, 4200, (t) => { slow += (rnd() - 0.5 - slow) * 0.0016; return Math.max(0, 0.13 + 6 * slow) * Math.min(1, t / 0.05) * Math.min(1, (out.length / rate - 0.03 - t) / 0.12); }, rnd);
  return out;
}

/** Coming down hard: both feet, not quite together, and the rest of you. */
function landing(rate) {
  const out = room(0.42, rate), rnd = dice(347);
  weight(out, rate, 0.8, [108, 50], 0.045, 420, rnd);
  for (const [at, level] of [[0, 0.7], [0.017, 0.55]]) strike(out, rate, at, level, [[182, 0.018, 0.6], [355, 0.011, 0.5], [820, 0.005, 0.3]], [0.005, 0.7], rnd);
  brush(out, rate, 0.02, 0.36, 600, 3400, puff(0.5, 0.03, 0.07), rnd);
  return out;
}

/** A club on a ball. `tones`: what the head rings with; `turf`: how much ground it takes. */
function club(rate, tones, turf, seed) {
  const out = room(0.34, rate), rnd = dice(seed);
  strike(out, rate, 0, 1, tones, [0.0009, 0.8], rnd);
  strike(out, rate, 0, 0.5, [[640, 0.005, 0.7], [1180, 0.004, 0.5]], [0.002, 0.3], rnd); // the ball itself
  if (turf) { weight(out, rate, 0.35 * turf, [120, 60], 0.03, 500, rnd); brush(out, rate, 0.004, 0.2, 500, 3000, puff(0.9 * turf, 0.006, 0.035), rnd); }
  return out;
}

/** The ball in the hole: over the lip, round the cup, still. */
function cup(rate) {
  const out = room(0.75, rate), rnd = dice(367);
  let at = 0.0, gap = 0.12, level = 0.9;
  for (let k = 0; k < 7; k++, at += gap, gap *= 0.62, level *= 0.68) {
    strike(out, rate, at, level, [[438 + 14 * rnd(), 0.03, 0.6], [905, 0.018, 0.5], [1480 + 60 * rnd(), 0.01, 0.4], [2700, 0.005, 0.25]], [0.001, 0.35], rnd);
  }
  return out;
}

/** The ball coming down on turf. */
function bounce(rate) {
  const out = room(0.2, rate), rnd = dice(373);
  weight(out, rate, 0.7, [140, 78], 0.018, 420, rnd);
  brush(out, rate, 0, 0.12, 500, 2600, puff(0.7, 0.001, 0.012), rnd);
  return out;
}

/** Into a tree: a branch, then leaves. */
function leaves(rate) {
  const out = room(0.85, rate), rnd = dice(379);
  strike(out, rate, 0, 0.9, [[520, 0.012, 0.7], [1130, 0.008, 0.5]], [0.002, 0.6], rnd);
  brush(out, rate, 0.01, 0.8, 1800, 9000, puff(0.5, 0.03, 0.17), rnd);
  for (let i = 0; i < 14; i++) strike(out, rate, 0.03 + 0.5 * rnd() ** 1.5, 0.08 + 0.22 * rnd(), [[900 + 2600 * rnd(), 0.004, 0.6]], [0.0014, 0.6], rnd);
  return out;
}

/** Against a wall: a hard little knock. */
function knock(rate) {
  const out = room(0.2, rate), rnd = dice(383);
  strike(out, rate, 0, 1, [[710, 0.009, 0.7], [1560, 0.006, 0.5], [3050, 0.003, 0.3]], [0.0012, 0.7], rnd);
  weight(out, rate, 0.2, [170, 110], 0.02, 500, rnd);
  return out;
}

/** Into the water: the hole it makes closes with a rising note, and the drops come down. */
function plop(rate) {
  const out = room(0.95, rate), rnd = dice(389);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate - 0.045;
    if (t < 0) continue;
    phase += (330 + 900 * t) / rate;
    out[i] += 0.65 * Math.sin(TAU * phase) * Math.min(1, t / 0.006) * Math.exp(-t / 0.05);
  }
  brush(out, rate, 0, 0.6, 700, 6500, puff(0.8, 0.012, 0.09), rnd);
  for (let i = 0; i < 26; i++) { const hz = 700 * 3.4 ** rnd(); strike(out, rate, 0.12 + 0.6 * rnd() ** 1.3, 0.05 + 0.16 * rnd(), [[hz, 0.012, 0.8], [hz * 1.12, 0.01, 0.5]], [0.0012, 0.3], rnd); }
  return out;
}

/** A live wire touching: the mains humming through the arc, torn into spits that come with every half wave. */
function arc(rate) {
  const out = room(0.34, rate), rnd = dice(397);
  let spit = 0, on = 0, last = 0, edge = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, half = Math.floor(t * 120);
    if (half !== last || !i) { last = half; on = rnd() < 0.78 ? 0.35 + 0.65 * rnd() : 0; }
    const within = t * 120 - half, n = rnd() * 2 - 1;
    spit += (on * Math.exp(-within * 3.2) - spit) * 0.25;
    edge += (n - edge) * 0.3;
    out[i] = (0.75 * (n - edge) + 0.5 * edge) * spit * Math.min(1, (0.34 - t) / 0.12) + 0.16 * Math.sign(Math.sin(TAU * 60 * t)) * spit;
  }
  return out;
}

/** A transformer going: the bang, its tank ringing, the arc dying away and oil hissing. */
function transformer(rate) {
  const out = room(1.9, rate), rnd = dice(401);
  weight(out, rate, 1, [96, 34], 0.16, 700, rnd);
  strike(out, rate, 0, 0.7, [[212, 0.12, 0.5], [347, 0.09, 0.4], [618, 0.05, 0.3], [1240, 0.02, 0.2]], [0.008, 1], rnd);
  brush(out, rate, 0, 0.7, 250, 3800, puff(1.5, 0.003, 0.09), rnd);
  const buzz = arc(rate);
  for (let k = 0; k < 3; k++) for (let i = 0, from = Math.round((0.12 + 0.3 * k + 0.08 * rnd()) * rate); i < buzz.length && from + i < out.length; i++) out[from + i] += buzz[i] * 0.5 / (k + 1);
  brush(out, rate, 0.25, 1.6, 1600, 7000, puff(0.24, 0.12, 0.45), rnd);
  return out;
}

/** A board splitting: a few fibres, then the whole of it, then splinters. */
function split(rate) {
  const out = room(0.4, rate), rnd = dice(409);
  strike(out, rate, 0, 0.35, [[1450, 0.005, 0.6]], [0.001, 0.8], rnd);
  strike(out, rate, 0.013, 1, [[388, 0.02, 0.6], [820, 0.013, 0.5], [1630, 0.007, 0.4]], [0.0035, 0.9], rnd);
  for (let i = 0; i < 9; i++) strike(out, rate, 0.03 + 0.24 * rnd() ** 1.4, 0.1 + 0.2 * rnd(), [[900 + 2400 * rnd(), 0.004, 0.6]], [0.001, 0.8], rnd);
  return out;
}

/** A flake of brick knocked off, and the crumbs of it. */
function chip(rate) {
  const out = room(0.26, rate), rnd = dice(411);
  strike(out, rate, 0, 1, [[1180, 0.004, 0.6], [2450, 0.003, 0.5]], [0.0016, 1], rnd);
  for (let i = 0; i < 7; i++) strike(out, rate, 0.04 + 0.18 * rnd(), 0.06 + 0.16 * rnd(), [[1900 + 2600 * rnd(), 0.003, 0.6]], [0.0008, 0.7], rnd);
  return out;
}

/** Every sound: how it is made, how hard it is pressed, and 2 where half the sample rate will do. A list is variations of one, never the same twice running. */
export const HANDLED = Object.freeze({
  'door-open': [doorOpen, 1.2], 'door-shut': [doorShut, 1.7], crank: [crank, 1.5, 2], swing: [swing, 1],
  punch: [(r) => punch(r, 313), 1.7], 'punch-2': [(r) => punch(r, 317), 1.7], 'punch-3': [(r) => punch(r, 319), 1.7],
  vault: [(r) => over(r, 0), 1.4], climb: [(r) => over(r, 1), 1.4], landing: [landing, 1.6],
  drive: [(r) => club(r, [[3150, 0.032, 0.6], [4720, 0.02, 0.4], [1930, 0.012, 0.5], [6900, 0.01, 0.2]], 0.35, 353), 1.4],
  iron: [(r) => club(r, [[2250, 0.007, 0.6], [3900, 0.005, 0.4]], 0.9, 357), 1.4],
  putt: [(r) => club(r, [[1720, 0.009, 0.7], [2980, 0.005, 0.35]], 0, 359), 1.1],
  bounce: [bounce, 1.3], cup: [cup, 1.1], tree: [leaves, 1.2], wall: [knock, 1.2], splash: [plop, 1.2],
  arc: [arc, 1.4], transformer: [transformer, 2, 2], split: [split, 1.4], chip: [chip, 1.3],
  ...CHIMES,
});
const VARIED = { punch: ['punch', 'punch-2', 'punch-3'] };

/** One of them as samples from -1 to 1. */
export function handledSamples(name, rate) {
  const [make, press] = HANDLED[name], out = make(rate), full = Math.tanh(press), fade = Math.min(out.length, Math.round(0.012 * rate));
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(press * out[i] / (peak || 1)) / full;
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}

export class HandAudio {
  constructor(ctx) {
    this.ctx = ctx;
    this.buffers = new Map();
    this.turn = 0;
  }

  #buffer(name) {
    let buffer = this.buffers.get(name);
    if (!buffer) {
      const rate = this.ctx.sampleRate / (HANDLED[name][2] ?? 1), samples = handledSamples(name, rate);
      buffer = this.ctx.createBuffer(1, samples.length, rate);
      buffer.getChannelData(0).set(samples);
      this.buffers.set(name, buffer);
    }
    return buffer;
  }

  /** Make them ahead of time, one at a time, while the page has nothing else to do. */
  warm(names = Object.keys(HANDLED), idle = globalThis.requestIdleCallback) {
    if (!idle) return;
    const list = names.filter((name) => !this.buffers.has(name)), next = () => { const name = list.shift(); if (name) { this.#buffer(name); idle(next, { timeout: 6000 }); } };
    if (list.length) idle(next, { timeout: 6000 });
  }

  /** @param {{ at?: number, rate?: number, seconds?: number }} [how] `at` on the audio clock; `seconds` cuts a long one short */
  play(name, gain, output, { at = this.ctx.currentTime, rate = 1, seconds } = {}) {
    const { ctx } = this, list = VARIED[name];
    if (list) name = list[this.turn = (this.turn + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length];
    const source = ctx.createBufferSource(), level = ctx.createGain();
    source.buffer = this.#buffer(name);
    source.playbackRate.value = CHIMES[name] ? rate : rate * (0.96 + 0.08 * Math.random());
    level.gain.value = gain;
    source.connect(level).connect(output);
    source.onended = () => { source.disconnect(); level.disconnect(); };
    source.start(at);
    if (seconds) { level.gain.setTargetAtTime(0, at + seconds, 0.02); source.stop(at + seconds + 0.12); }
  }
}
