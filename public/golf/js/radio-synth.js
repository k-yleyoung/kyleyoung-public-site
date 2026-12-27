// The radio stations' instruments. Plain arithmetic on Float32Arrays: no browser objects, so the worker
// (radio-worker.js) and the tests run the same code. A note is made once, kept, and mixed in wherever it is played.

const TAU = Math.PI * 2;
const STEP = 32; // samples between two updates of a pitch or a filter

/** Small seeded generator (mulberry32): the same song sounds the same for everybody. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// Loudness of each harmonic, from the first up.
const falling = (n, power, odd = false) => Array.from({ length: n }, (_, i) => (odd && i % 2 ? 0 : (i + 1) ** -power));
const WAVES = {
  sine: [1],
  saw: falling(96, 1),
  square: falling(96, 1, true),
  soft: falling(24, 1.7),
  steel: [1, 0.5, 0.36, 0.2, 0.13, 0.08, 0.05, 0.03],
  reed: [1, 0.72, 0.85, 0.5, 0.55, 0.32, 0.36, 0.2, 0.22, 0.13, 0.12, 0.08, 0.07, 0.05, 0.04, 0.03],
  clarinet: [1, 0.05, 0.62, 0.06, 0.34, 0.07, 0.17, 0.05, 0.09, 0.04, 0.05],
  tuba: [1, 0.78, 0.5, 0.27, 0.14, 0.07, 0.04],
  horn: [1, 0.85, 0.7, 0.52, 0.36, 0.25, 0.16, 0.1, 0.06, 0.04],
};
const SIZE = 1024;
const CACHE_BYTES = 7e6;

/** State-variable low-pass over a whole buffer; `cutoff(i)` is asked every STEP samples. */
function lowpass(x, rate, cutoff, q = 0.7) {
  let a = 0, b = 0, g = 0, k = 1 / q, d = 0;
  for (let i = 0; i < x.length; i++) {
    if (i % STEP === 0) {
      g = Math.tan(Math.PI * Math.min(0.45, Math.max(20, cutoff(i)) / rate));
      d = 1 / (1 + g * (g + k));
    }
    const v3 = x[i] - b, v1 = d * (a + g * v3), v2 = b + g * v1;
    a = 2 * v1 - a;
    b = 2 * v2 - b;
    x[i] = v2;
  }
  return x;
}

function highpass(x, rate, f) {
  const c = Math.exp((-TAU * f) / rate);
  let y = 0, last = 0;
  for (let i = 0; i < x.length; i++) {
    y = c * (y + x[i] - last);
    last = x[i];
    x[i] = y;
  }
  return x;
}

/** Rise over `attack` seconds, `held` until the note ends, then fall over `release`; no click at either end. */
function shape(x, rate, attack, seconds, release, sustain = 1, decay = 0) {
  const a = Math.max(1, attack * rate), end = seconds * rate, r = Math.max(1, release * rate);
  for (let i = 0; i < x.length; i++) {
    const body = decay ? sustain + (1 - sustain) * Math.exp(-i / (decay * rate)) : 1;
    const out = i < end ? 1 : Math.max(0, 1 - (i - end) / r);
    x[i] *= Math.min(1, i / a) * body * out * out;
  }
  return x;
}

export class Synth {
  constructor(rate) {
    this.rate = rate;
    this.tables = new Map();
    this.notes = new Map(); // oldest use first
    this.bytes = 0;
  }

  /** One cycle of a wave holding only the harmonics that fit under half the sample rate. */
  table(name, f) {
    const wave = WAVES[name];
    let n = Math.max(1, Math.min(wave.length, Math.floor((0.44 * this.rate) / f)));
    if (n > 8) n = Math.floor(n / 4) * 4;
    const key = name + n;
    let t = this.tables.get(key);
    if (t) return t;
    t = new Float32Array(SIZE + 1);
    let power = 0;
    for (let k = 0; k < n; k++) {
      if (!wave[k]) continue;
      power += wave[k] ** 2;
      for (let i = 0; i <= SIZE; i++) t[i] += wave[k] * Math.sin((TAU * (k + 1) * (i % SIZE)) / SIZE);
    }
    const level = 1 / Math.sqrt(power);
    for (let i = 0; i <= SIZE; i++) t[i] *= level;
    this.tables.set(key, t);
    return t;
  }

  /** Add an oscillator to `out`. `bend(seconds)` returns semitones, asked every STEP samples. */
  osc(out, name, midi, gain, { bend, phase = 0, detune = 0 } = {}) {
    const f = hz(midi + detune / 100), t = this.table(name, f * 1.1), base = (f * SIZE) / this.rate;
    let p = phase * SIZE, step = base;
    for (let i = 0; i < out.length; i++) {
      if (bend && i % STEP === 0) step = base * 2 ** (bend(i / this.rate) / 12);
      const j = p | 0;
      out[i] += gain * (t[j] + (t[j + 1] - t[j]) * (p - j));
      p += step;
      if (p >= SIZE) p -= SIZE;
    }
    return out;
  }

  /** A plucked string: a burst of noise going round a loop that loses its top. */
  string(out, midi, { decay = 2, bright = 0.6, seed = 1, gain = 1 }) {
    const r = seeded(seed * 7919 + midi), period = this.rate / hz(midi), whole = Math.floor(period - 0.6);
    const rest = period - 0.5 - whole, c = (1 - rest) / (1 + rest); // the all-pass tunes what a whole number of samples can't
    const loop = new Float32Array(whole), keep = 10 ** (-3 / (decay * hz(midi)));
    let last = 0, mean = 0;
    for (let i = 0; i < whole; i++) { last += (2 * r() - 1 - last) * bright; loop[i] = last; mean += last / whole; }
    let power = 0, top = 1e-6;
    for (let i = 0; i < whole; i++) { loop[i] -= mean; power += loop[i] ** 2; top = Math.max(top, Math.abs(loop[i])); }
    // As loud as each other, but no pluck may stand out as a spike: a short loop (a high note) holds few samples of noise.
    const level = gain * Math.min(0.5 / Math.sqrt(power / whole + 1e-9), 0.8 / top);
    let at = 0, before = 0, xa = 0, ya = 0;
    for (let i = 0; i < out.length; i++) {
      const v = loop[at], low = 0.5 * (v + before) * keep, y = c * low + xa - c * ya;
      before = v; xa = low; ya = y;
      loop[at] = y;
      if (++at === whole) at = 0;
      out[i] += v * level;
    }
    return out;
  }

  noise(out, seed, gain = 1) {
    const r = seeded(seed);
    for (let i = 0; i < out.length; i++) out[i] += gain * (2 * r() - 1);
    return out;
  }

  /** The note `name` at `midi` for `seconds`, mono; the returned array includes its ringing out. */
  note(name, midi, seconds) {
    const long = Math.round(seconds * 50) / 50, key = name + '|' + midi + '|' + long;
    let x = this.notes.get(key);
    if (x) { this.notes.delete(key); this.notes.set(key, x); return x; }
    const make = INSTRUMENTS[name];
    if (!make) throw Error('No instrument ' + name);
    x = make(this, midi, Math.max(0.03, long), (s) => new Float32Array(Math.ceil(s * this.rate)));
    this.notes.set(key, x);
    this.bytes += x.byteLength;
    for (const [old, v] of this.notes) {
      if (this.bytes <= CACHE_BYTES || old === key) break;
      this.notes.delete(old);
      this.bytes -= v.byteLength;
    }
    return x;
  }
}

const exp = Math.exp;
/** Bring a stroke to one height, so a gain in a song means the same for every drum and cymbal. */
function level(x, peak = 0.9) {
  let top = 1e-6;
  for (let i = 0; i < x.length; i++) top = Math.max(top, Math.abs(x[i]));
  const g = peak / top;
  for (let i = 0; i < x.length; i++) x[i] *= g;
  return x;
}
/** Multiply by e^(-t / seconds). */
function fade(x, rate, seconds, attack = 0.001) {
  const k = 1 / (seconds * rate), a = attack * rate, tail = Math.min(x.length, 0.01 * rate);
  for (let i = 0; i < x.length; i++) x[i] *= Math.min(1, i / a) * exp(-i * k) * Math.min(1, (x.length - i) / tail);
  return x;
}

/** @type {Record<string, (s: Synth, midi: number, sec: number, blank: (seconds: number) => Float32Array) => Float32Array>} */
const INSTRUMENTS = {
  // ---- strings
  acoustic(s, m, sec, blank) {
    const x = s.string(blank(sec + 0.35), m, { decay: 2.2, bright: 0.4, seed: 3 });
    return shape(highpass(x, s.rate, 90), s.rate, 0.001, sec, 0.35);
  },
  banjo(s, m, sec, blank) {
    const x = s.string(blank(Math.min(0.7, sec + 0.4)), m, { decay: 0.7, bright: 0.42, seed: 5, gain: 1.35 });
    return shape(lowpass(highpass(x, s.rate, 260), s.rate, () => 4800), s.rate, 0.0015, sec, 0.3);
  },
  upright(s, m, sec, blank) {
    const x = s.string(blank(sec + 0.12), m, { decay: 1.1, bright: 0.18, seed: 7, gain: 0.8 });
    s.osc(x, 'soft', m, 0.42);
    return shape(lowpass(x, s.rate, (i) => 500 + 900 * exp(-i / (0.05 * s.rate))), s.rate, 0.004, sec, 0.12, 0.35, 0.4);
  },
  picked(s, m, sec, blank) { // electric bass with a pick
    const x = s.string(blank(sec + 0.08), m, { decay: 2.4, bright: 0.5, seed: 11, gain: 0.8 });
    s.osc(x, 'soft', m, 0.4);
    for (let i = 0; i < x.length; i++) x[i] = Math.tanh(1.8 * x[i]) * 0.7;
    return shape(lowpass(x, s.rate, () => 1500), s.rate, 0.002, sec, 0.08);
  },
  /** Fifth and octave together through one overdriven amplifier, held. */
  crunch: (s, m, sec, blank) => amplifier(s, m, blank(sec + 0.1), sec, 3.2, 9),
  /** The same with the palm on the strings. */
  chug: (s, m, sec, blank) => amplifier(s, m, blank(Math.min(sec, 0.16) + 0.06), Math.min(sec, 0.16), 0.32, 9),
  solo(s, m, sec, blank) {
    const x = blank(sec + 0.14);
    s.osc(x, 'saw', m, 0.75, { bend: (t) => -1.6 * exp(-t / 0.045) + 0.22 * Math.min(1, Math.max(0, t - 0.22) * 5) * Math.sin(TAU * 5.6 * t) });
    for (let i = 0; i < x.length; i++) x[i] = Math.tanh(5 * x[i]) * 0.62;
    highpass(x, s.rate, 180);
    return shape(lowpass(x, s.rate, () => 2900, 1.1), s.rate, 0.006, sec, 0.14);
  },
  // ---- country
  steel(s, m, sec, blank) {
    const x = blank(sec + 0.3);
    const bend = (t) => -2 * exp(-t / 0.045) + 0.16 * Math.min(1, Math.max(0, t - 0.25) * 4) * Math.sin(TAU * 5.1 * t);
    s.osc(x, 'steel', m, 0.7, { bend });
    return shape(lowpass(x, s.rate, () => 2600), s.rate, 0.05, sec, 0.3, 0.7, 0.9);
  },
  // ---- keys
  keys(s, m, sec, blank) { // two-operator electric piano
    const x = blank(sec + 0.3), f = (TAU * hz(m)) / s.rate, bark = Math.min(1.7, 90 / (m + 10));
    for (let i = 0; i < x.length; i++) {
      const t = i / s.rate, tine = 0.22 * exp(-t / 0.05) * Math.sin(f * 7 * i);
      x[i] = 0.72 * exp(-t / 1.5) * Math.sin(f * i + bark * exp(-t / 0.35) * Math.sin(f * i) + tine);
    }
    return shape(x, s.rate, 0.003, sec, 0.3);
  },
  vibes(s, m, sec, blank) {
    const x = blank(Math.max(sec, 0.5) + 0.5), f = (TAU * hz(m)) / s.rate;
    for (let i = 0; i < x.length; i++) {
      const t = i / s.rate;
      x[i] = (0.75 * exp(-t / 0.9) * Math.sin(f * i) + 0.16 * exp(-t / 0.12) * Math.sin(f * 4 * i)) * (1 + 0.16 * Math.sin(TAU * 4.6 * t));
    }
    return shape(x, s.rate, 0.002, Math.max(sec, 0.5), 0.5);
  },
  // ---- synthesizers
  pulse(s, m, sec, blank) { // the running bass
    const x = blank(sec + 0.05);
    s.osc(x, 'saw', m, 0.6);
    s.osc(x, 'square', m - 12, 0.4, { phase: 0.25 });
    lowpass(x, s.rate, (i) => 260 + 1500 * exp(-i / (0.07 * s.rate)), 1.6);
    return shape(x, s.rate, 0.003, sec, 0.05, 0.6, 0.12);
  },
  pad(s, m, sec, blank) { return padVoice(s, m, sec, blank, -7, 0.1); },
  padRight(s, m, sec, blank) { return padVoice(s, m, sec, blank, 7, 0.6); },
  arp(s, m, sec, blank) {
    const x = blank(sec + 0.12);
    s.osc(x, 'square', m, 0.5);
    s.osc(x, 'saw', m, 0.35, { detune: 6 });
    lowpass(x, s.rate, (i) => 700 + 2600 * exp(-i / (0.06 * s.rate)), 1.3);
    return shape(x, s.rate, 0.002, sec, 0.12, 0.35, 0.09);
  },
  glow(s, m, sec, blank) { // the lead
    const x = blank(sec + 0.25);
    const bend = (t) => -0.6 * exp(-t / 0.03) + 0.18 * Math.min(1, Math.max(0, t - 0.2) * 4) * Math.sin(TAU * 5.3 * t);
    s.osc(x, 'saw', m, 0.45, { bend, detune: -5 });
    s.osc(x, 'saw', m, 0.45, { bend, detune: 6, phase: 0.4 });
    return shape(lowpass(x, s.rate, (i) => 1500 + 1500 * exp(-i / (0.3 * s.rate)), 0.9), s.rate, 0.012, sec, 0.25);
  },
  sub(s, m, sec, blank) {
    const x = blank(sec + 0.07);
    s.osc(x, 'sine', m, 0.8, { bend: (t) => 1.5 * exp(-t / 0.012) });
    s.osc(x, 'soft', m, 0.22);
    return shape(x, s.rate, 0.005, sec, 0.07, 0.75, 0.5);
  },
  muted(s, m, sec, blank) { // a horn with a mute in it
    const x = blank(sec + 0.12);
    s.osc(x, 'horn', m, 0.6, { bend: (t) => -0.7 * exp(-t / 0.035) + 0.1 * Math.min(1, Math.max(0, t - 0.25) * 4) * Math.sin(TAU * 5 * t) });
    highpass(x, s.rate, 420);
    return shape(lowpass(x, s.rate, () => 2300, 1.4), s.rate, 0.025, sec, 0.12);
  },
  // ---- polka band
  tuba(s, m, sec, blank) {
    const x = blank(sec + 0.07);
    s.osc(x, 'tuba', m, 0.75, { bend: (t) => -0.9 * exp(-t / 0.018) });
    return shape(lowpass(x, s.rate, (i) => 380 + 700 * exp(-i / (0.06 * s.rate))), s.rate, 0.014, sec, 0.07, 0.7, 0.12);
  },
  accordion(s, m, sec, blank) { // three reeds a few cents apart
    const x = blank(sec + 0.05);
    s.osc(x, 'reed', m, 0.36);
    s.osc(x, 'reed', m, 0.27, { detune: 11, phase: 0.3 });
    s.osc(x, 'reed', m, 0.27, { detune: -10, phase: 0.7 });
    return shape(lowpass(x, s.rate, () => 4200), s.rate, 0.014, sec, 0.05);
  },
  clarinet(s, m, sec, blank) {
    const x = blank(sec + 0.06);
    s.osc(x, 'clarinet', m, 0.65, { bend: (t) => 0.09 * Math.min(1, t * 3) * Math.sin(TAU * 5.2 * t) });
    return shape(x, s.rate, 0.018, sec, 0.06);
  },
  bell(s, m, sec, blank) {
    const x = blank(1.4), f = (TAU * hz(m)) / s.rate;
    for (let i = 0; i < x.length; i++) {
      const t = i / s.rate;
      x[i] = 0.5 * exp(-t / 0.45) * Math.sin(f * i) + 0.2 * exp(-t / 0.2) * Math.sin(f * 2.76 * i) + 0.1 * exp(-t / 0.08) * Math.sin(f * 5.4 * i);
    }
    return shape(x, s.rate, 0.001, 1.1, 0.3);
  },
  // ---- drums; `midi` picks a slightly different stroke
  kick: (s, m, sec, blank) => thump(s, blank(0.32), 46 + m, 105, 0.03, 0.13),
  boom: (s, m, sec, blank) => thump(s, blank(0.5), 43 + m, 90, 0.04, 0.2),
  tom: (s, m, sec, blank) => thump(s, blank(0.45), hz(m), hz(m) * 0.7, 0.05, 0.16),
  snare(s, m, sec, blank) {
    const x = s.noise(blank(0.26), 21 + m, 0.62);
    fade(highpass(x, s.rate, 900), s.rate, 0.062);
    return level(addBody(s, x, 188, 0.5, 0.045));
  },
  gated(s, m, sec, blank) { // the big one that stops dead
    const n = blank(0.3), x = highpass(s.noise(n, 31 + m, 0.62), s.rate, 420);
    shape(lowpass(x, s.rate, () => 6200), s.rate, 0.001, 0.2, 0.045, 0.62, 0.05);
    return level(addBody(s, x, 172, 0.55, 0.06));
  },
  dusty(s, m, sec, blank) {
    const x = s.noise(blank(0.2), 41 + m, 0.7);
    fade(lowpass(highpass(x, s.rate, 500), s.rate, () => 4300), s.rate, 0.05);
    return level(addBody(s, x, 205, 0.5, 0.035));
  },
  brush(s, m, sec, blank) {
    const x = highpass(s.noise(blank(0.13), 51 + m, 0.5), s.rate, 1500);
    return level(fade(lowpass(x, s.rate, () => 6500), s.rate, 0.035, 0.007));
  },
  clap(s, m, sec, blank) {
    const x = lowpass(highpass(s.noise(blank(0.22), 61 + m, 0.8), s.rate, 800), s.rate, () => 3800);
    for (let i = 0; i < x.length; i++) {
      const t = i / s.rate;
      x[i] *= t < 0.027 ? exp(-(t % 0.009) / 0.003) : exp(-(t - 0.027) / 0.055);
    }
    return level(shape(x, s.rate, 0.0005, 0.19, 0.03));
  },
  hat: (s, m, sec, blank) => level(fade(highpass(highpass(s.noise(blank(0.07), 71 + m, 0.5), s.rate, 6000), s.rate, 5000), s.rate, 0.016)),
  open: (s, m, sec, blank) => level(fade(highpass(highpass(s.noise(blank(0.34), 81 + m, 0.45), s.rate, 5500), s.rate, 4500), s.rate, 0.1)),
  crash: (s, m, sec, blank) => level(fade(highpass(s.noise(blank(1.6), 91 + m, 0.42), s.rate, 3200), s.rate, 0.42)),
  crackle(s, m, sec, blank) { // a second of an old record
    const x = blank(1), r = seeded(101 + m);
    for (let k = 0; k < 9; k++) {
      const at = Math.floor(r() * (x.length - 90)), size = 0.12 + 0.5 * r() ** 3;
      for (let i = 0; i < 60; i++) x[at + i] += size * (2 * r() - 1) * exp(-i / 9);
    }
    return level(lowpass(x, s.rate, () => 5200));
  },
};

function amplifier(s, m, x, sec, decay, drive) {
  s.string(x, m, { decay, bright: 0.75, seed: 13, gain: 0.5 });
  s.string(x, m + 7, { decay, bright: 0.75, seed: 17, gain: 0.42 });
  s.string(x, m + 12, { decay, bright: 0.7, seed: 19, gain: 0.32 });
  highpass(x, s.rate, 110);
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(drive * x[i] + 0.12) * 0.62; // slightly lopsided, like a valve
  highpass(x, s.rate, 85);
  lowpass(x, s.rate, () => 3300, 0.95); // the speaker cabinet
  return shape(lowpass(x, s.rate, () => 5200), s.rate, 0.0015, sec, 0.06);
}

function padVoice(s, m, sec, blank, detune, phase) {
  const x = blank(sec + 0.6);
  s.osc(x, 'saw', m, 0.36, { detune, phase });
  s.osc(x, 'saw', m, 0.36, { detune: detune * -0.45, phase: phase + 0.3 });
  const slow = TAU * 0.11;
  return shape(lowpass(x, s.rate, (i) => 950 + 350 * Math.sin((slow * i) / s.rate + phase * 6)), s.rate, 0.22, sec, 0.6);
}

function thump(s, x, low, rise, fall, ring) {
  let p = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / s.rate;
    p += (TAU * (low + rise * exp(-t / fall))) / s.rate;
    x[i] = 0.95 * Math.sin(p) + 0.22 * exp(-t / 0.002) * Math.sin(p * 9);
  }
  return fade(x, s.rate, ring, 0.0008);
}

function addBody(s, x, f, gain, ring) {
  for (let i = 0, p = 0; i < x.length; i++) {
    const t = i / s.rate;
    p += (TAU * f * (1 + 0.35 * exp(-t / 0.012))) / s.rate;
    x[i] += gain * Math.min(1, t * 2000) * exp(-t / ring) * Math.sin(p);
  }
  return x;
}

export const INSTRUMENT_NAMES = Object.freeze(Object.keys(INSTRUMENTS));

// ---------- the studio: mixes a song's notes, with a room, an echo and a level that never goes over ----------

const COMBS = [0.0297, 0.0371, 0.0411, 0.0437], SPREAD = 0.0007;

class Room {
  constructor(rate, seconds, damp = 0.35) {
    this.damp = damp;
    this.lines = [0, 1].map((side) => COMBS.map((d) => {
      const n = Math.round((d + side * SPREAD) * rate);
      return { x: new Float32Array(n), at: 0, low: 0, keep: 10 ** ((-3 * n) / rate / seconds) };
    }));
    this.passes = [0, 1].map((side) => [0.005, 0.0017].map((d) => ({ x: new Float32Array(Math.round((d + side * 0.0003) * rate)), at: 0 })));
  }

  add(input, left, right, gain) {
    const damp = this.damp;
    for (let side = 0; side < 2; side++) {
      const out = side ? right : left, lines = this.lines[side], passes = this.passes[side];
      for (let i = 0; i < input.length; i++) {
        let sum = 0;
        for (let k = 0; k < 4; k++) {
          const c = lines[k], v = c.x[c.at];
          c.low = v * (1 - damp) + c.low * damp;
          c.x[c.at] = input[i] + c.low * c.keep;
          if (++c.at === c.x.length) c.at = 0;
          sum += v;
        }
        for (let k = 0; k < 2; k++) {
          const c = passes[k], v = c.x[c.at], y = v - 0.6 * sum;
          c.x[c.at] = sum + 0.6 * y;
          if (++c.at === c.x.length) c.at = 0;
          sum = y;
        }
        out[i] += sum * gain;
      }
    }
  }
}

class Echo {
  constructor(rate, seconds, feedback = 0.38) {
    this.x = new Float32Array(Math.max(1, Math.round(rate * seconds)));
    this.at = 0; this.side = 0; this.low = 0; this.feedback = feedback;
  }

  add(input, left, right) {
    for (let i = 0; i < input.length; i++) {
      const v = this.x[this.at];
      this.low += (v - this.low) * 0.45; // every repeat is duller
      this.x[this.at] = input[i] + this.low * this.feedback;
      if (++this.at === this.x.length) { this.at = 0; this.side ^= 1; }
      left[i] += v * (this.side ? 0.75 : 0.35);
      right[i] += v * (this.side ? 0.35 : 0.75);
    }
  }
}

/**
 * Plays one station from any moment on. Asked for pieces in order it carries the room and the echo along;
 * asked for another moment it starts them empty.
 */
export class Studio {
  /** @param {(seconds: number) => {song: object, start: number}} programAt song on the air and when it began */
  constructor(rate, programAt) {
    this.rate = rate;
    this.programAt = programAt;
    this.synth = new Synth(rate);
    this.next = NaN; // sample the last piece ended on
  }

  /** @returns {[Float32Array, Float32Array]} `count` samples starting at sample number `from` */
  render(from, count) {
    const out = [new Float32Array(count), new Float32Array(count)];
    let done = 0;
    while (done < count) {
      const { song, start } = this.programAt((from + done + 0.5) / this.rate);
      const first = Math.round(start * this.rate), end = Math.round((start + song.length) * this.rate);
      const n = Math.min(count - done, Math.max(1, end - from - done));
      this.#piece(song, from + done - first, out[0].subarray(done, done + n), out[1].subarray(done, done + n), from + done === this.next);
      done += n;
      this.next = from + done;
    }
    return out;
  }

  #piece(song, at, left, right, carryOn) {
    const { rate, synth } = this, n = left.length;
    if (!carryOn || this.song !== song) {
      this.song = song;
      this.first = 0;
      this.room = new Room(rate, song.room.seconds, song.room.damp);
      this.echo = song.echo ? new Echo(rate, song.echo) : null;
    }
    const wet = new Float32Array(n), repeat = this.echo && new Float32Array(n);
    const pl = song.pump && new Float32Array(n), pr = song.pump && new Float32Array(n);
    const events = song.events;
    while (this.first < events.length && (events[this.first].t + song.longest) * rate < at) this.first++;
    for (let k = this.first; k < events.length; k++) {
      const e = events[k], begin = Math.round(e.t * rate) - at;
      if (begin >= n) break;
      const x = synth.note(e.name, e.midi, e.dur);
      if (begin + x.length <= 0) continue;
      const a = Math.max(0, begin), b = Math.min(n, begin + x.length);
      const g = e.gain, gl = g * Math.min(1, 1 - e.pan), gr = g * Math.min(1, 1 + e.pan), gw = g * e.wet, ge = g * e.echo;
      const L = e.pump && pl ? pl : left, R = e.pump && pr ? pr : right;
      for (let i = a, j = a - begin; i < b; i++, j++) {
        const v = x[j];
        L[i] += v * gl;
        R[i] += v * gr;
        wet[i] += v * gw;
      }
      if (repeat && ge) for (let i = a, j = a - begin; i < b; i++, j++) repeat[i] += x[j] * ge;
    }
    if (pl) {
      // The pads and the bass step back for each beat of the drum.
      const beat = song.pump.beat * rate, depth = song.pump.depth, fall = 1 / (0.11 * rate);
      for (let i = 0; i < n; i++) {
        const g = 1 - depth * exp(-((at + i) % beat) * fall);
        left[i] += pl[i] * g;
        right[i] += pr[i] * g;
      }
    }
    if (repeat) {
      this.echo.add(repeat, left, right);
      for (let i = 0; i < n; i++) wet[i] += repeat[i] * 0.25;
    }
    this.room.add(wet, left, right, song.room.level);
    const g = song.level, total = song.length * rate, ends = 0.5 * rate;
    for (let i = 0; i < n; i++) {
      const edge = g * Math.min(1, (at + i) / 200, (total - at - i) / ends);
      left[i] = Math.tanh(left[i] * edge);
      right[i] = Math.tanh(right[i] * edge);
    }
  }
}
