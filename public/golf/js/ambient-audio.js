// The town's own soundscape, under the traffic: birds by day (a dawn chorus, sparrows and crows downtown),
// dog-day cicadas swelling through summer afternoons, crickets and katydids after dark, an owl, frogs by the
// water, wind in the trees, wires and flags, the low hum of distant traffic and of US 36 to the south, dogs that
// bark as you pass their yard, nighthawks over the lights downtown and a car a few streets off, a lawnmower a few
// houses over, air conditioners, a ball game across Simpson Park on summer evenings, church bells at nine, noon and
// six and the courthouse clock on the hour. Nothing is downloaded: every sound is synthesised in idle time into a
// small buffer at 22 kHz, then replayed through a fixed
// pool of voices; birds are made afresh as they are used up, so no two songs are the same. The per-frame cost is
// one clock check; the mix is re-aimed ten times a second.
import { SURFACE } from './config.js';
import { DAY_CYCLE } from './street-weather.js';
import { inDowntown } from './street-rhythm.js';

export const AMBIENT_RATE = 22050;
const TAU = Math.PI * 2;
const TICK = 0.1; // s between mixes
const PLACE_TICK = 1; // s between surface surveys
const VOICES = 6; // one-shot channels (birds, barks, bells, owls, frogs, flutters)
const MOWER_VOICES = 2;
const HOUR = DAY_CYCLE / 24; // 40 s of game time; noon is t = 0
const BELL_HOURS = new Map([[9, 9], [12, 12], [18, 6]]); // hour -> strokes
const BELL_GAP = 2.1;
const BELL_REACH = 1100;
const COURTHOUSE_ID = 204437145; // courthouse-landmark.js: the building with the clock
const CLOCK_HOURS = [7, 21]; // the town clock keeps quiet through the night
const CLOCK_GAP = 1.7;
const CLOCK_REACH = 900;
const BALLPARK = { x: 12, z: 640 }; // the lit softball diamond in Simpson Park (simpson-softball.js)
const BALLPARK_NEAR = 120, BALLPARK_FAR = 750;
const clamp01 = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const smooth = (v, a, b) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Small seeded generator: synthesis is repeatable, so tests can pin it. */
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- synthesis (pure: Float32Arrays at each sound's own rate) ----------
// Low sounds (bells, barks, caws, frogs, mowers) are made at 11 kHz and insects and songbirds at 22 kHz,
// with block-rate filter coefficients and recursive oscillators: the whole set costs a few tens of
// milliseconds, split into idle-time slices of a few milliseconds each.

let SR = AMBIENT_RATE; // the rate of the sound being made

/** A whistled note sliding along `pitch(u)` (u from 0 to 1), added into `out` from `start` seconds. */
function note(out, start, dur, pitch, { amp = 1, harm = 0.12, attack = 0.012, release = 0.04, vib = 0, vibRate = 0, wrap = false, gains = null } = {}) {
  const n = Math.floor(dur * SR), i0 = Math.floor(start * SR), len = gains ? out[0].length : out.length;
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let j = i0 + i;
    if (j >= len) { if (!wrap) break; j %= len; }
    const f = pitch(i / n) * (vib ? 1 + vib * Math.sin(TAU * vibRate * t) : 1);
    phase += TAU * f / SR;
    const s = Math.sin(phase);
    const v = amp * Math.min(1, t / attack, (dur - t) / release) * (s + harm * 2 * s * Math.cos(phase));
    if (gains) { out[0][j] += v * gains[0]; out[1][j] += v * gains[1]; } else out[j] += v;
  }
}

const slide = (a, b, power = 1) => (u) => a + (b - a) * u ** power;
const arch = (a, peak, b, at = 0.4) => (u) => (u < at ? a + (peak - a) * Math.sin(u / at * Math.PI / 2) : b + (peak - b) * Math.cos((u - at) / (1 - at) * Math.PI / 2));

/** Two-pole resonator over white noise: a band of hiss around `tune(fc)`; coefficients are set per block. */
function resonator(bandwidth) {
  const r = Math.exp(-Math.PI * bandwidth / SR), r2 = r * r, gain = 1 - r;
  let y1 = 0, y2 = 0, c = 0;
  return {
    tune(fc) { c = 2 * r * Math.cos(TAU * fc / SR); },
    step(x) { const y = gain * x + c * y1 - r2 * y2; y2 = y1; y1 = y; return y; },
  };
}

/** Harmonic voice (barks, caws, frogs): harmonics of `pitch(u)` weighted by formant peaks, set per 64-sample block. */
function voiced(out, start, dur, pitch, formants, { amp = 1, attack = 0.006, decay = 0, harmonics = 12, rasp = 0, raspRate = 0, rng = Math.random, noise = 0 } = {}) {
  const n = Math.floor(dur * SR), i0 = Math.floor(start * SR), weights = new Float64Array(harmonics + 1);
  let phase = 0, f = 0;
  for (let i = 0; i < n && i0 + i < out.length; i++) {
    if (!(i & 63)) {
      f = pitch(i / n);
      for (let k = 1; k <= harmonics; k++) {
        const fk = f * k;
        let w = 0;
        if (fk < SR * 0.45) for (const [centre, width, gain] of formants) w += gain * Math.exp(-(((fk - centre) / width) ** 2));
        weights[k] = w / Math.sqrt(k);
      }
    }
    const t = i / SR;
    phase += TAU * f / SR;
    // sin(k phase) by the Chebyshev recurrence: one sine and one cosine per sample.
    const s1 = Math.sin(phase), c2 = 2 * Math.cos(phase);
    let prev = 0, cur = s1, v = 0;
    for (let k = 1; k <= harmonics; k++) {
      v += weights[k] * cur;
      const next = c2 * cur - prev;
      prev = cur; cur = next;
    }
    v += noise * (rng() * 2 - 1);
    const env = Math.min(1, t / attack) * (decay ? Math.exp(-t * decay) : Math.min(1, (dur - t) / 0.03));
    const am = rasp ? 1 - rasp * (0.5 + 0.5 * Math.sin(TAU * raspRate * t)) : 1;
    out[i0 + i] += amp * env * am * v;
  }
}

function normalise(channels, peak = 0.9) {
  const list = Array.isArray(channels) ? channels : [channels];
  let max = 0;
  for (const c of list) for (let i = 0; i < c.length; i++) max = Math.max(max, Math.abs(c[i]));
  if (max > 0) for (const c of list) for (let i = 0; i < c.length; i++) c[i] *= peak / max;
  return channels;
}

const mono = (seconds) => new Float32Array(Math.ceil(seconds * SR));
const stereo = (seconds) => [mono(seconds), mono(seconds)];
const panGains = (pan) => [Math.cos((pan + 1) * Math.PI / 4), Math.sin((pan + 1) * Math.PI / 4)];

/** Seamless white-noise loop for the wind, the leaves and the traffic hum (filtered by Web Audio). */
function noiseBed(rng) {
  const out = mono(4);
  for (let i = 0; i < out.length; i++) out[i] = rng() * 2 - 1;
  return normalise(out, 0.7);
}

/** One dog-day cicada: a pulsed buzz that swells, holds and winds down, written round the buffer. */
function* cicadaCall(out, start, dur, rng, { centre = 4900, rate = 125, amp = 1, gains = null } = {}) {
  const band = resonator(900);
  const n = Math.floor(dur * SR), i0 = Math.floor(start * SR), len = (gains ? out[0] : out).length;
  const step = TAU * rate / SR;
  let phase = rng() * TAU, swell = 0, speed = 1;
  for (let i = 0; i < n; i++) {
    if (!(i & 31)) {
      const t = i / SR;
      swell = smooth(t, 0, dur * 0.3) * (1 - smooth(t, dur * 0.72, dur));
      band.tune(centre * (0.88 + 0.12 * swell));
      speed = 0.8 + 0.2 * swell;
    }
    phase += step * speed;
    const lift = 0.5 + 0.5 * Math.sin(phase);
    const v = amp * swell * lift * lift * lift * band.step(rng() * 2 - 1) * 7;
    const j = (i0 + i) % len;
    if (gains) { out[0][j] += v * gains[0]; out[1][j] += v * gains[1]; } else out[j] += v;
    if ((i & 16383) === 16383) yield;
  }
}

/** A distant afternoon chorus: overlapping swells written round the loop, so it never seams. */
function* cicadaChorus(rng) {
  const out = stereo(7);
  for (let k = 0; k < 5; k++) {
    yield* cicadaCall(out, rng() * 7, 4.5 + rng() * 2.5, rng, {
      centre: 4300 + rng() * 1300, rate: 100 + rng() * 60, amp: 0.5 + rng() * 0.5, gains: panGains(rng() * 1.6 - 0.8),
    });
  }
  return normalise(out, 0.8);
}

/** Field crickets (three-pulse chirps) and a snowy tree cricket's steady beat, round a 6 s loop. */
function* crickets(rng) {
  const out = stereo(6), len = 6;
  for (let k = 0; k < 3; k++) {
    const f = 4300 + rng() * 600, period = 0.48 + rng() * 0.35, gains = panGains(rng() * 1.8 - 0.9), amp = 0.5 + rng() * 0.5;
    const pulses = 3 + (rng() < 0.4 ? 1 : 0);
    for (let t = rng() * period; t < len; t += period * (0.95 + rng() * 0.1)) {
      for (let p = 0; p < pulses; p++) note(out, t + p * 0.034, 0.018, () => f, { amp, harm: 0.05, attack: 0.004, release: 0.008, wrap: true, gains });
    }
    yield;
  }
  const tree = 2750 + rng() * 150, gains = panGains(rng() - 0.5);
  for (let t = 0; t < len; t += 0.5) {
    for (let p = 0; p < 6; p++) note(out, t + p * 0.022, 0.012, () => tree, { amp: 0.28, harm: 0, attack: 0.003, release: 0.006, wrap: true, gains });
  }
  return normalise(out, 0.8);
}

/** Two true katydids calling back and forth: "ka-ty-did", "ka-ty". */
function* katydids(rng) {
  const out = stereo(8), len = out[0].length;
  for (const [offset, pan, centre] of [[0, -0.6, 3900], [0.8, 0.55, 4300]]) {
    const gains = panGains(pan), band = resonator(1400);
    band.tune(centre);
    for (let t = offset; t < 8; t += 1.6 + rng() * 0.12) {
      const rasps = rng() < 0.6 ? 3 : 2;
      for (let r = 0; r < rasps; r++) {
        const i0 = Math.floor((t + r * 0.13) * SR), n = Math.floor(0.065 * SR);
        for (let i = 0; i < n; i++) {
          const lift = 0.5 + 0.5 * Math.sin(TAU * 140 * i / SR);
          const v = Math.sin(Math.PI * i / n) * lift * lift * band.step(rng() * 2 - 1) * 6;
          const j = (i0 + i) % len;
          out[0][j] += v * gains[0];
          out[1][j] += v * gains[1];
        }
      }
    }
    yield;
  }
  return normalise(out, 0.8);
}

function robin(rng) {
  const out = mono(2.6);
  let t = 0.02;
  const syllables = 4 + Math.floor(rng() * 3);
  for (let s = 0; s < syllables; s++) {
    const lo = 1900 + rng() * 450, hi = 2700 + rng() * 700, dur = 0.15 + rng() * 0.12;
    note(out, t, dur, arch(lo, hi, lo + (hi - lo) * 0.3, 0.3 + rng() * 0.2), { amp: 0.75 + rng() * 0.25, harm: 0.2 });
    t += dur + 0.06 + rng() * 0.09 + (s === 1 ? 0.18 : 0);
  }
  return normalise(out);
}

function cardinal(rng, purdy = rng() < 0.5) {
  const out = mono(2.6);
  if (!purdy) {
    // "cheer, cheer, cheer..." down-slurred whistles
    const repeats = 4 + Math.floor(rng() * 3);
    for (let k = 0; k < repeats; k++) note(out, 0.02 + k * 0.33, 0.24, slide(3700 + rng() * 300, 1700, 0.7), { harm: 0.08 });
  } else {
    // "birdy-birdy-birdy": an up-slur then quick rising notes
    note(out, 0.02, 0.32, slide(1600, 3900, 1.6), { harm: 0.08 });
    for (let k = 0; k < 7; k++) note(out, 0.45 + k * 0.17, 0.11, slide(1900, 3500, 1.2), { harm: 0.08, amp: 0.8 });
  }
  return normalise(out);
}

function dove(rng) {
  // Mourning dove: "coo-OO-oo... oo... oo"
  const out = mono(3.6), base = 480 + rng() * 60;
  const breath = { harm: 0.04, attack: 0.07, release: 0.12, vib: 0.006, vibRate: 7 };
  note(out, 0.02, 0.62, arch(base * 0.95, base * 1.28, base * 1.12, 0.35), breath);
  note(out, 0.72, 0.62, slide(base * 1.18, base * 1.05), breath);
  note(out, 1.95, 0.5, slide(base * 1.1, base * 1.02), { ...breath, amp: 0.9 });
  note(out, 2.75, 0.55, slide(base * 1.08, base), { ...breath, amp: 0.85 });
  return normalise(out, 0.75);
}

function sparrow(rng) {
  // House sparrows on the cornices downtown: irregular bright "cheep"s.
  const out = mono(2.2);
  let t = 0.02;
  const chirps = 4 + Math.floor(rng() * 5);
  for (let k = 0; k < chirps && t < 2; k++) {
    const peak = 3900 + rng() * 1100;
    note(out, t, 0.07 + rng() * 0.03, arch(peak * 0.8, peak, peak * 0.85, 0.35), { harm: 0.35, attack: 0.005, release: 0.02 });
    t += 0.13 + rng() * 0.22;
  }
  return normalise(out, 0.85);
}

function chickadee(rng) {
  // Carolina chickadee: "fee-bee, fee-bay"
  const out = mono(1.6), s = 0.97 + rng() * 0.06;
  [[4050, 4000], [3250, 3200], [3850, 3800], [3000, 2950]].forEach(([a, b], k) => {
    note(out, 0.02 + k * 0.34, 0.26, slide(a * s, b * s), { harm: 0.03, attack: 0.02, release: 0.05 });
  });
  return normalise(out, 0.8);
}

function jay(rng) {
  // Blue jay: two harsh "jeer"s.
  const out = mono(1.1);
  for (let k = 0; k < 2; k++) {
    voiced(out, 0.02 + k * 0.48, 0.36, slide(2150 + rng() * 200, 1550), [[2600, 1400, 1], [5200, 1600, 0.4]],
      { harmonics: 4, rasp: 0.45, raspRate: 48, noise: 0.25, rng });
  }
  return normalise(out, 0.8);
}

function crow(rng) {
  const out = mono(2);
  const caws = 2 + Math.floor(rng() * 3);
  for (let k = 0; k < caws; k++) {
    voiced(out, 0.02 + k * 0.52, 0.32, slide(560 + rng() * 60, 430), [[1250, 700, 1], [2600, 900, 0.5]],
      { harmonics: 9, rasp: 0.5, raspRate: 34, noise: 0.35, rng });
  }
  return normalise(out, 0.8);
}

function owl() {
  // Great horned owl: "hoo, h'hoo-hoo, hoo, hoo".
  const out = mono(3);
  const hoot = { harm: 0.08, attack: 0.05, release: 0.09 };
  [[0.02, 0.42, 1], [0.9, 0.16, 0.8], [1.1, 0.3, 1], [1.7, 0.36, 0.9], [2.3, 0.4, 0.85]].forEach(([at, dur, amp]) => {
    note(out, at, dur, arch(300, 335, 295, 0.3), { ...hoot, amp });
  });
  return normalise(out, 0.8);
}

function nighthawk(rng) {
  // Common nighthawk, hunting moths over the street lights: a nasal, buzzing "peent" every few wingbeats.
  const out = mono(3.4);
  for (let k = 0, t = 0.02; k < 3 && t < 3; k++, t += 1.05 + rng() * 0.35) {
    voiced(out, t, 0.24, arch(1330, 1480, 1240, 0.3), [[2900, 700, 1], [4300, 900, 0.5]], { harmonics: 5, rasp: 0.75, raspRate: 92, noise: 0.12, rng });
  }
  return normalise(out, 0.8);
}

function bullfrog(rng) {
  const out = mono(1.4);
  for (let k = 0; k < 2; k++) {
    voiced(out, 0.03 + k * 0.6, 0.48, slide(105, 92), [[260, 120, 1], [850, 300, 0.45]],
      { harmonics: 14, rasp: 0.6, raspRate: 28, noise: 0.05, rng });
  }
  return normalise(out, 0.8);
}

function greenFrog(rng) {
  const out = mono(0.3);
  voiced(out, 0, 0.25, slide(300, 280), [[300, 150, 1], [1100, 400, 0.3]], { harmonics: 10, decay: 22, rng });
  return normalise(out, 0.8);
}

function bark(rng, small) {
  const out = mono(small ? 0.16 : 0.26);
  const [f0, f1] = small ? [760, 520] : [360, 210];
  voiced(out, 0, small ? 0.14 : 0.24, (u) => f1 + (f0 - f1) * Math.exp(-u * 6),
    small ? [[1600, 600, 1], [3100, 900, 0.5]] : [[650, 300, 1], [1700, 600, 0.6]],
    { harmonics: small ? 6 : 12, decay: small ? 22 : 13, noise: 0.25, rng });
  return normalise(out, 0.9);
}

/** Single-cylinder mower: 26 firings a second over a blade whir, an exact number of firings per loop. */
function mower(rng) {
  const period = Math.round(SR / 26), out = new Float32Array(period * 52);
  const decay = Math.exp(-70 / SR), turn = TAU * 92 / SR;
  let lp = 0;
  for (let k = 0; k < 52; k++) {
    let env = 0.8 + rng() * 0.4;
    for (let i = 0; i < period; i++) {
      lp += 0.25 * ((rng() * 2 - 1) - lp);
      out[k * period + i] = env * (Math.sin(turn * i) + 0.9 * lp);
      env *= decay;
    }
  }
  for (let i = 0; i < out.length; i++) out[i] += 0.18 * Math.sin(TAU * 208 * i / SR) + 0.09 * Math.sin(TAU * 416 * i / SR);
  return normalise(out, 0.8);
}

function bell() {
  // A bronze bell: hum, prime, minor-third tierce, quint, nominal and upper partials, each with its own decay.
  // Recursive oscillators: a rotation and a decay per partial per sample.
  const out = mono(5), f = 262;
  const partials = [[0.5, 0.6, 4.5], [1, 0.5, 3.2], [1.183, 0.55, 2.8], [1.506, 0.25, 2], [2, 0.8, 2.3], [2.514, 0.3, 1.3], [2.662, 0.25, 1.1], [3.011, 0.3, 0.9], [4.166, 0.12, 0.5]];
  for (const [ratio, amp, decay] of partials) {
    const w = TAU * f * ratio / SR, cw = Math.cos(w), sw = Math.sin(w), k = Math.exp(-1 / (decay * SR));
    let c = amp, s = 0;
    for (let i = 0; i < out.length; i++) {
      out[i] += s;
      const nc = (c * cw - s * sw) * k;
      s = (s * cw + c * sw) * k;
      c = nc;
    }
  }
  for (let i = 0; i < 0.002 * SR; i++) out[i] *= i / (0.002 * SR);
  return normalise(out, 0.85);
}

/** A few birds bursting off the grass: fast wingbeats of filtered noise. */
function flutter(rng) {
  const out = mono(0.9), band = resonator(1800);
  band.tune(1500);
  for (let b = 0; b < 4; b++) {
    const rate = 15 + rng() * 6, start = rng() * 0.12;
    for (let t = start; t < 0.85; t += 1 / rate) {
      const i0 = Math.floor(t * SR), n = Math.floor(0.012 * SR), fade = Math.exp(-(t - start) * 3.2);
      for (let i = 0; i < n && i0 + i < out.length; i++) out[i0 + i] += fade * Math.sin(Math.PI * i / n) * band.step(rng() * 2 - 1);
    }
  }
  return normalise(out, 0.8);
}

/** A condenser unit behind a house: compressor hum at twice mains frequency under the fan's rush. */
function condenser(rng) {
  const n = SR * 3, out = new Float32Array(n);
  let slow = 0, low = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, seam = Math.min(1, i / 400, (n - i) / 400);
    low += 0.35 * (rng() * 2 - 1 - low);
    slow += 0.0008 * (rng() * 2 - 1 - slow);
    out[i] = 0.42 * Math.sin(TAU * 120 * t) + 0.2 * Math.sin(TAU * 60 * t) + 0.16 * Math.sin(TAU * 240 * t + 1) + 0.07 * Math.sin(TAU * 360 * t)
      + (0.55 * seam) * low * (1 + 0.25 * Math.sin(TAU * 19 * t)) + slow;
  }
  return normalise(out, 0.8);
}

/** A flag cracking in the wind: a few soft snaps of heavy cloth. */
function flag(rng) {
  const out = mono(1.5), band = resonator(700);
  band.tune(420);
  for (let k = 0; k < 7; k++) {
    const i0 = Math.floor((0.02 + k * 0.19 + rng() * 0.07) * SR), size = 0.35 + 0.65 * rng();
    for (let i = 0; i < 0.16 * SR && i0 + i < out.length; i++) out[i0 + i] += size * Math.min(1, i / 40) * Math.exp(-i / (0.035 * SR)) * band.step(rng() * 2 - 1);
  }
  return normalise(out, 0.8);
}

/** The halyard's snap hook tapping a hollow aluminium pole. */
function halyard(rng) {
  const out = mono(1.6);
  let t = 0.01;
  for (let k = 0; k < 3; k++) {
    const amp = 0.5 + 0.5 * rng();
    for (const [f, a, tau] of [[1240, 1, 0.16], [2130, 0.6, 0.1], [3480, 0.45, 0.06], [620, 0.4, 0.22]]) {
      const i0 = Math.floor(t * SR);
      for (let i = 0; i < 0.5 * SR && i0 + i < out.length; i++) out[i0 + i] += amp * a * Math.min(1, i / 12) * Math.exp(-i / SR / tau) * Math.sin(TAU * f * i / SR);
    }
    t += 0.28 + 0.25 * rng();
  }
  return normalise(out, 0.8);
}

/** An aluminium bat meeting a softball. */
function bat() {
  const out = mono(0.5);
  for (const [f, a, tau] of [[1720, 0.55, 0.07], [2310, 1, 0.12], [4420, 0.4, 0.05], [190, 0.9, 0.018]]) {
    for (let i = 0; i < out.length; i++) out[i] += a * Math.min(1, i / 6) * Math.exp(-i / SR / tau) * Math.sin(TAU * f * i / SR);
  }
  return normalise(out, 0.85);
}

/** A small crowd in the stand: twenty grown-up voices rising and falling together, and clapping. */
function* cheer(rng) {
  const out = mono(2.8);
  for (let k = 0; k < 20; k++) {
    const f = (k % 2 ? 210 : 125) * (0.85 + 0.35 * rng()), start = 0.05 + rng() * 0.5, dur = 1 + rng() * 1.1;
    voiced(out, start, dur, arch(f, f * (1.35 + 0.25 * rng()), f * 0.95, 0.35), [[750, 260, 1], [1250, 300, 0.6], [2600, 500, 0.25]],
      { harmonics: 12, amp: 0.4 + 0.6 * rng(), attack: 0.12, noise: 0.05, rng });
    if (k % 4 === 3) yield;
  }
  for (let k = 0; k < 70; k++) {
    const i0 = Math.floor((0.35 + 2.2 * rng()) * SR), size = 0.25 + 0.5 * rng();
    for (let i = 0; i < 0.02 * SR && i0 + i < out.length; i++) out[i0 + i] += size * (rng() * 2 - 1) * Math.exp(-i / (0.004 * SR));
  }
  for (let i = 0; i < out.length; i++) out[i] *= Math.min(1, (out.length - i) / (0.5 * SR));
  return normalise(out, 0.85);
}

// ---- heard indoors (indoor-audio.js) ----

/** People talking at other tables: eight grown-up voices in unhurried phrases, never a word to make out. */
function* murmur(rng) {
  const out = stereo(7), length = out[0].length, line = mono(1.7);
  for (let k = 0; k < 8; k++) {
    const base = (k % 2 ? 195 : 112) * (0.88 + 0.3 * rng()), gains = panGains(rng() * 1.5 - 0.75), near = 0.35 + 0.65 * rng();
    for (let t = rng() * 2; t < 7; t += 1.9 + rng() * 1.8) {
      line.fill(0);
      let at = 0.02;
      const words = 3 + Math.floor(rng() * 4), fall = 1.12 - 0.2 * rng();
      for (let w = 0; w < words && at < 1.4; w++) {
        const dur = 0.09 + 0.12 * rng(), f = base * (fall - 0.05 * w) * (0.95 + 0.12 * rng()), open = 330 + 420 * rng(), front = 900 + 1100 * rng();
        voiced(line, at, dur, slide(f * 1.04, f * 0.95), [[open, 130, 1], [front, 220, 0.5], [2500, 400, 0.16]],
          { harmonics: 11, attack: 0.025, amp: 0.7 + 0.3 * rng(), noise: 0.03, rng });
        at += dur + 0.02 + 0.06 * rng();
      }
      const i0 = Math.floor(t * SR);
      for (let i = 0; i < line.length; i++) {
        const j = (i0 + i) % length, v = line[i] * near;
        out[0][j] += v * gains[0];
        out[1][j] += v * gains[1];
      }
      yield;
    }
  }
  return normalise(out, 0.8);
}

/** Forks, cups and plates. */
function dishes(rng) {
  const out = mono(1.4);
  let t = 0.01;
  for (let k = 0, n = 2 + Math.floor(rng() * 4); k < n && t < 1.1; k++) {
    const f = 2300 + 1900 * rng(), amp = 0.4 + 0.6 * rng(), i0 = Math.floor(t * SR);
    for (const [ratio, a, tau] of [[1, 1, 0.05], [1.52, 0.6, 0.035], [2.31, 0.4, 0.02], [0.31, 0.5, 0.012]]) {
      const w = TAU * f * ratio / SR;
      if (f * ratio < SR * 0.47) for (let i = 0; i < 0.25 * SR && i0 + i < out.length; i++) out[i0 + i] += amp * a * Math.exp(-i / SR / tau) * Math.sin(w * i);
    }
    t += 0.05 + 0.3 * rng() ** 2;
  }
  return normalise(out, 0.8);
}

/** A wall clock: tick, tock. */
function clockTick() {
  const out = mono(2);
  for (const [at, f] of [[0.005, 2050], [1.005, 1720]]) {
    const i0 = Math.floor(at * SR);
    for (let i = 0; i < 0.05 * SR; i++) out[i0 + i] += Math.exp(-i / (0.0045 * SR)) * (Math.sin(TAU * f * i / SR) + 0.5 * Math.sin(TAU * f * 1.9 * i / SR));
  }
  return normalise(out, 0.8);
}

/** A page turned, or a bag folded. */
function paper(rng) {
  const out = mono(0.7), band = resonator(2600);
  band.tune(3400);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, crease = rng() < 0.012 ? 2.5 : 0.5;
    out[i] = crease * Math.sin(Math.PI * Math.min(1, t / 0.7)) ** 2 * band.step(rng() * 2 - 1);
  }
  return normalise(out, 0.7);
}

/** A ball running down a lane into the pins. */
function pins(rng) {
  const out = mono(2.6), rumble = resonator(120), hit = Math.floor(1.5 * SR);
  rumble.tune(150);
  for (let i = 0; i < hit; i++) out[i] = 0.9 * (i / hit) ** 0.7 * rumble.step(rng() * 2 - 1) * 8;
  for (let k = 0; k < 16; k++) {
    const i0 = hit + Math.floor(0.45 * rng() ** 2 * SR), f = 620 + 700 * rng(), amp = 0.4 + 0.6 * rng();
    for (let i = 0; i < 0.14 * SR && i0 + i < out.length; i++) out[i0 + i] += amp * Math.exp(-i / (0.022 * SR)) * (Math.sin(TAU * f * i / SR) + 0.4 * (rng() * 2 - 1));
  }
  return normalise(out, 0.85);
}

const LOW = 11025;
/** Every sound, by name: [synthesiser, sample rate]. Built lazily, a slice per idle slot. Generators yield between parts. */
export const SYNTH = {
  noise: [noiseBed, 16000], cicadaChorus: [cicadaChorus, AMBIENT_RATE], crickets: [crickets, AMBIENT_RATE], katydids: [katydids, AMBIENT_RATE],
  robin: [robin, AMBIENT_RATE], robin2: [robin, AMBIENT_RATE], cardinal: [(r) => cardinal(r, false), AMBIENT_RATE], cardinal2: [(r) => cardinal(r, true), AMBIENT_RATE],
  dove: [dove, LOW], sparrow: [sparrow, AMBIENT_RATE], sparrow2: [sparrow, AMBIENT_RATE], chickadee: [chickadee, AMBIENT_RATE],
  jay: [jay, AMBIENT_RATE], crow: [crow, LOW], owl: [owl, LOW], bullfrog: [bullfrog, LOW], greenFrog: [greenFrog, LOW],
  bigBark: [(r) => bark(r, false), LOW], smallBark: [(r) => bark(r, true), AMBIENT_RATE], mower: [mower, LOW], bell: [bell, LOW], flutter: [flutter, AMBIENT_RATE],
  nighthawk: [nighthawk, AMBIENT_RATE], condenser: [condenser, LOW], flag: [flag, LOW], halyard: [halyard, LOW], bat: [bat, LOW], cheer: [cheer, LOW],
  murmur: [murmur, LOW], dishes: [dishes, LOW], clockTick: [clockTick, LOW], paper: [paper, LOW], pins: [pins, LOW],
};
/** Songs made again with a new seed once they have been heard twice. */
const FRESH = new Set(['robin', 'robin2', 'cardinal', 'cardinal2', 'dove', 'sparrow', 'sparrow2', 'chickadee', 'jay', 'crow', 'cheer']);

/** Make one sound synchronously (tests, tools): { rate, channels: Float32Array[] }. */
export function synthesise(name, seed = name.length * 7919 + name.charCodeAt(0) * 104729) {
  const job = synthJob(name, seed);
  let done;
  while (!(done = job()));
  return done;
}

/** One sound as a resumable job: call it until it returns { rate, channels }. */
export function synthJob(name, seed = name.length * 7919 + name.charCodeAt(0) * 104729) {
  const [make, rate] = SYNTH[name];
  const rng = mulberry(seed);
  let gen = null;
  return () => {
    SR = rate;
    let data;
    if (!gen) {
      const made = make(rng);
      if (made && typeof made.next === 'function') gen = made; else data = made;
    }
    if (gen) {
      const step = gen.next();
      if (!step.done) return null;
      data = step.value;
    }
    return { rate, channels: Array.isArray(data) ? data : [data] };
  };
}

const BIRDS = {
  green: [['robin', 3], ['robin2', 2], ['cardinal', 2], ['cardinal2', 2], ['dove', 1.4], ['chickadee', 1.5], ['jay', 0.8], ['crow', 0.7], ['sparrow', 0.6]],
  city: [['sparrow', 3], ['sparrow2', 3], ['crow', 1], ['dove', 0.7], ['robin', 0.6]],
};

// ---------- what should be heard (pure) ----------

/**
 * Activity of each layer for the weather and the place, 0 to 1.
 * @param {{night?: number, twilight?: number, rain?: number, wetness?: number, cloud?: number, snow?: number, morning?: boolean,
 *   windX?: number, windZ?: number}} w the visible street weather
 * @param {{green: number, built: number, water: number, homes: number, traffic: number, downtown: boolean}} place
 */
export function soundscape(w, place, out = {}) {
  const night = clamp01(w?.night), twilight = clamp01(w?.twilight), rain = clamp01(w?.rain), cloud = clamp01(w?.cloud);
  const summer = 1 - smooth(w?.snow ?? 0, 0.02, 0.2);
  const dawn = w?.morning ? twilight : 0, dusk = w?.morning ? 0 : twilight;
  const day = 1 - night, dry = 1 - rain;
  const green = clamp01(place?.green), homes = clamp01(place?.homes), water = clamp01(place?.water);
  const city = place?.downtown ? 1 : smooth(place?.built ?? 0, 0.35, 0.7);
  out.city = city;
  // Up to 2.3 at first light: the dawn chorus.
  out.birds = Math.min(2.3, day ** 1.5 * (0.3 + 0.7 * Math.max(green, 0.6 * city)) * (1 + 1.3 * dawn) * (1 - 0.85 * rain) * (0.35 + 0.65 * summer));
  out.cicadas = clamp01(summer * green * (1 - city) * (1 - smooth(rain, 0.05, 0.35)) * (1 - 0.4 * cloud) * (w?.morning ? 0.25 : 1) * (day + 0.6 * dusk) * (1 - smooth(night, 0.55, 0.85)));
  // Tree crickets sing from the street trees and the courthouse lawn too.
  out.crickets = clamp01(summer * (0.45 + 0.55 * green) * (1 - 0.35 * city) * (1 - 0.8 * rain) * smooth(night, 0.2, 0.7));
  out.katydids = clamp01(summer * green * (1 - city) * dry * smooth(night, 0.5, 0.92));
  out.frogs = clamp01(summer * water * (1 - 0.5 * rain) * smooth(night + 0.5 * dusk, 0.25, 0.75));
  out.owls = clamp01(night * green * (1 - city) * dry);
  // Over the lit streets of downtown on summer evenings and through the night.
  out.nighthawks = clamp01(summer * city * (1 - smooth(rain, 0.02, 0.2)) * smooth(night + 0.6 * dusk, 0.3, 0.7));
  const wind = Math.hypot(w?.windX ?? 0, w?.windZ ?? 0);
  out.wind = clamp01(0.12 + (wind - 1.4) / 5);
  out.leaves = clamp01(out.wind * (0.25 + 0.75 * green) * (0.3 + 0.7 * summer));
  out.hum = clamp01((0.25 + 0.75 * clamp01(place?.traffic)) * (0.35 + 0.65 * Math.max(city, homes * 0.6)) * (1 - 0.45 * night));
  // Cars a few streets away. The day covers them; after dark, still air carries every one of them downtown.
  out.streets = clamp01((0.3 + 0.7 * smooth(night, 0.15, 0.7)) * (0.25 + 0.75 * city) * (1 - 0.6 * rain));
  // Telephone wires sing and flags crack once the wind gets up.
  out.wires = clamp01(smooth(out.wind, 0.28, 0.8) * (0.3 + 0.7 * homes));
  // Air conditioners: hot afternoons run them most, and they carry on into a warm night.
  // Downtown the coolers and freezers never stop.
  out.cooling = clamp01(summer * (0.3 + 0.3 * city * night + 0.55 * day * (1 - 0.5 * cloud) + 0.25 * dusk) * (1 - 0.5 * rain) * (w?.morning ? 0.55 : 1));
  out.dogs = clamp01(homes * (1 - city) * (day + 0.3 * night) * (1 - 0.6 * rain));
  out.mowers = clamp01(homes * (1 - city) * summer * (1 - smooth(rain, 0, 0.1)) * (1 - smooth(w?.wetness ?? 0, 0.2, 0.5)) * day * (1 - twilight) * (w?.morning ? 0.4 : 1));
  return out;
}

/** Strokes due for the hour that begins at this game clock, or 0 (noon is t = 0; an hour is 40 s). */
export function bellsAt(seconds) {
  if (!Number.isFinite(seconds)) return { hour: -1, strokes: 0 };
  const t = ((seconds % DAY_CYCLE) + DAY_CYCLE) % DAY_CYCLE;
  const hour = (Math.floor(t / HOUR) + 12) % 24;
  return { hour, strokes: BELL_HOURS.get(hour) ?? 0 };
}

/** The courthouse clock: the hour in strokes, from seven in the morning to nine at night. */
export function clockAt(seconds) {
  const { hour } = bellsAt(seconds);
  return { hour, strokes: hour >= CLOCK_HOURS[0] && hour <= CLOCK_HOURS[1] ? (hour + 11) % 12 + 1 : 0 };
}

/**
 * How loud US 36 is at a distance in metres. A road is a line of sources, so it fades slowly: about 4 dB for each
 * doubling, then the air and the ground take the rest.
 */
export const highwayLevel = (d) => (Number.isFinite(d) ? (40 / Math.max(40, d)) ** 0.5 * Math.exp(-d / 2600) : 0);

/** Is a softball game on? Dry summer evenings from half past five to a quarter to nine. */
export function ballGame(w) {
  if (!Number.isFinite(w?.time)) return false;
  const hour = ((w.time / HOUR + 12) % 24 + 24) % 24;
  return hour >= 17.5 && hour < 20.75 && clamp01(w.rain) < 0.05 && clamp01(w.wetness) < 0.4 && clamp01(w.snow) < 0.02;
}

/** Whether a condenser is running: each has its own cycle, and warmer air lengthens it. */
export function condenserOn(x, z, seconds, cooling) {
  const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
  return ((seconds / (55 + 40 * h) + h) % 1 + 1) % 1 < cooling;
}

/** Coarse 64 m cells of homes and churches, built once from the course. */
export function townIndex(course) {
  const cells = new Map(), churches = [], units = new Map(), poles = [], highway = [];
  let courthouse = null;
  const key = (x, z) => (Math.floor(x / 64) + 32768) * 65536 + (Math.floor(z / 64) + 32768);
  for (const b of course?.buildings ?? []) {
    const poly = b?.poly;
    if (!Array.isArray(poly) || poly.length < 3) continue;
    let x = 0, z = 0;
    for (const p of poly) { x += p[0]; z += p[1]; }
    x /= poly.length; z /= poly.length;
    if (b.kind === 'church') churches.push([x, z]);
    if (b.id === COURTHOUSE_ID) courthouse = [x, z];
    // Flags stand where houses.js draws them: out in front of the door.
    const flag = b.style?.planting?.find?.((p) => p.kind === 'flagpole');
    if (flag || b.style?.details?.includes?.('flagpole')) {
      const [u, v] = Array.isArray(b.door) ? b.door : [x, z], d = Math.hypot(u - x, v - z) || 1, out = Number.isFinite(flag?.out) ? flag.out : 5;
      poles.push([u + (u - x) / d * out, v + (v - z) / d * out]);
    }
    if (b.kind === 'house' || b.kind === 'apartments' || b.kind === 'commercial' || b.kind === 'civic') {
      // The unit stands by a back corner: the one farthest from the door.
      let corner = poly[0], far = -1;
      if (Array.isArray(b.door)) for (const p of poly) { const d = Math.hypot(p[0] - b.door[0], p[1] - b.door[1]); if (d > far) { far = d; corner = p; } }
      const k = key(corner[0], corner[1]), list = units.get(k);
      if (list) list.push(corner); else units.set(k, [corner]);
    }
    if (b.kind !== 'house' && b.kind !== 'apartments') continue;
    const k = key(x, z);
    let cell = cells.get(k);
    if (!cell) cells.set(k, (cell = { count: 0, homes: [] }));
    cell.count++;
    if (cell.homes.length < 8) cell.homes.push([x, z]);
  }
  for (const zone of course?.zones ?? []) {
    if (zone?.kind !== 'church' || !Array.isArray(zone.poly) || !zone.poly.length) continue;
    let x = 0, z = 0;
    for (const p of zone.poly) { x += p[0]; z += p[1]; }
    churches.push([x / zone.poly.length, z / zone.poly.length]);
  }
  for (const road of course?.roads ?? []) {
    if (road?.kind !== 'trunk') continue;
    for (let i = 1; i < (road.pts?.length ?? 0); i++) highway.push([...road.pts[i - 1], ...road.pts[i]]);
  }
  return {
    churches, courthouse, poles,
    /** Metres to US 36. */
    highwayAt(x, z) {
      let best = Infinity;
      for (const [ax, az, bx, bz] of highway) {
        const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
      }
      return best;
    },
    /** The nearest air conditioner within `reach` metres that is running, as [x, z], or null. */
    unitNear(x, z, running, reach = 34) {
      let best = null, bestD = reach;
      const i = Math.floor(x / 64), j = Math.floor(z / 64);
      for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
        for (const u of units.get((a + 32768) * 65536 + (b + 32768)) ?? []) {
          const d = Math.hypot(u[0] - x, u[1] - z);
          if (d < bestD && running(u[0], u[1])) { best = u; bestD = d; }
        }
      }
      return best;
    },
    poleNear(x, z, reach = 60) {
      let best = null, bestD = reach;
      for (const p of poles) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bestD) { best = p; bestD = d; } }
      return best;
    },
    /** Homes in the 3x3 cells round a point, and up to `limit` home centroids from them. */
    homesNear(x, z, list = null) {
      let count = 0;
      const i = Math.floor(x / 64), j = Math.floor(z / 64);
      if (list) list.length = 0;
      for (let a = i - 1; a <= i + 1; a++) {
        for (let b = j - 1; b <= j + 1; b++) {
          const cell = cells.get((a + 32768) * 65536 + (b + 32768));
          if (!cell) continue;
          count += cell.count;
          if (list) for (const h of cell.homes) list.push(h);
        }
      }
      return count;
    },
    nearestChurch(x, z) {
      let best = Infinity;
      for (const [cx, cz] of churches) best = Math.min(best, Math.hypot(cx - x, cz - z));
      return best;
    },
  };
}

const RING = Array.from({ length: 16 }, (_, i) => [Math.sin(i / 16 * TAU), -Math.cos(i / 16 * TAU)]);

/** Survey the ground around a listener: lawn, pavement and buildings, water. */
export function surveyPlace(world, x, z, index, cars = [], out = {}) {
  let green = 0, built = 0, water = 0, n = 0;
  for (const r of [28, 75]) {
    for (const [sx, sz] of RING) {
      const s = world?.surfaceAt?.(x + sx * r, z + sz * r);
      n++;
      if (s === SURFACE.WATER) water++;
      else if (s === SURFACE.ROAD || s === SURFACE.PATH || s === SURFACE.BUILDING) built++;
      else if (s != null && s !== SURFACE.OB && s !== SURFACE.SAND) green++;
    }
  }
  let traffic = 0;
  for (const c of cars) {
    const d = Math.hypot(c.x - x, c.z - z);
    if (d < 320) traffic += (0.3 + Math.min(1, Math.abs(c.speed ?? 0) / 15)) * (1 - d / 320);
  }
  out.green = n ? green / n : 0;
  out.built = n ? built / n : 0;
  out.water = n ? Math.min(1, 2.5 * water / n) : 0;
  out.homes = index ? Math.min(1, index.homesNear(x, z) / 28) : 0;
  out.traffic = Math.min(1, traffic / 6);
  out.downtown = inDowntown(x, z);
  return out;
}

// ---------- playback ----------

/** Where a world point sits for the listener: pan, distance gain and a darker tone further away. */
export function placeSound(x, z, listener, reference = 20) {
  const dx = x - listener.x, dz = z - listener.z, d = Math.hypot(dx, dz);
  const pan = Math.max(-1, Math.min(1, (dx * Math.cos(listener.yaw ?? 0) + dz * Math.sin(listener.yaw ?? 0)) / Math.max(4, d)));
  return { d, pan, gain: Math.min(1, reference / Math.max(reference, d)) * Math.exp(-d / 900), cutoff: Math.max(1400, 11000 * Math.exp(-d / 260)) };
}

export class TownAmbience {
  /**
   * @param {AudioContext} ctx
   * @param {AudioNode} output
   * @param {{rng?: () => number, schedule?: (job: () => void) => void}} [options] schedule runs synthesis in idle time
   */
  constructor(ctx, output, { rng = Math.random, schedule = null } = {}) {
    this.ctx = ctx;
    this.rng = rng;
    this.schedule = schedule ?? ((job) => (globalThis.requestIdleCallback ? globalThis.requestIdleCallback(job, { timeout: 1500 }) : setTimeout(job, 30)));
    this.bus = ctx.createGain();
    this.bus.gain.value = 0;
    this.bus.connect(output);
    this.buffers = new Map();
    this.wanted = [];
    this.building = false;
    this.nextMix = 0;
    this.nextPlace = 0;
    this.place = { green: 0.5, built: 0.2, water: 0, homes: 0, traffic: 0, downtown: false };
    this.levels = soundscape(null, this.place);
    this.index = null;
    this.course = null;
    this.voices = [];
    this.beds = null;
    this.loops = new Map();
    this.mowers = [];
    this.sources = [];
    this.cues = [];
    this.timers = { birds: 2, dogs: 20, owls: 25, nighthawks: 3, frogs: 3, mower: 50, flags: 4, game: 5 };
    this.heard = new Map(); // plays of each song since it was last made
    this.seeds = new Map();
    this.freshAt = 0;
    this.highway = Infinity;
    this.unit = null;
    this.bellHour = -1;
    this.quiet = 0; // seconds of hush after gunfire or a crash
    this.passBark = 0;
    this.muted = true;
    this.homes = [];
  }

  /** The AudioBuffer for a sound, or null while it is still being synthesised (it is queued). */
  buffer(name) {
    const ready = this.buffers.get(name);
    if (ready) return ready;
    if (ready === undefined) {
      this.buffers.set(name, null);
      this.wanted.push(name);
      this.#build();
    }
    return null;
  }

  #build() {
    if (this.building || !this.wanted.length) return;
    this.building = true;
    this.schedule((deadline) => {
      this.building = false;
      const name = this.wanted[0];
      if (!name) return;
      this.job ??= synthJob(name, this.seeds.get(name));
      // Slices of a sound until the idle time runs out (one slice when the browser gives no deadline).
      let made = null;
      do made = this.job(); while (!made && deadline?.timeRemaining?.() > 4);
      if (made) {
        this.job = null;
        this.wanted.shift();
        const buffer = this.ctx.createBuffer(made.channels.length, made.channels[0].length, made.rate);
        made.channels.forEach((c, i) => (buffer.copyToChannel ? buffer.copyToChannel(c, i) : buffer.getChannelData(i).set(c)));
        this.buffers.set(name, buffer);
      }
      this.#build();
    });
  }

  #channel(cutoff = 6000) {
    const { ctx } = this;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 0.5;
    const level = ctx.createGain();
    level.gain.value = 0;
    const stereo = ctx.createStereoPanner?.();
    filter.connect(level);
    if (stereo) level.connect(stereo).connect(this.bus); else level.connect(this.bus);
    return { filter, level, pan: stereo?.pan, busyUntil: 0 };
  }

  #beds() {
    const noise = this.buffer('noise');
    if (!noise) return null;
    const { ctx } = this;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const layer = (type, frequency, q) => {
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const level = ctx.createGain();
      level.gain.value = 0;
      source.connect(filter).connect(level).connect(this.bus);
      return { filter, level };
    };
    const beds = { source, wind: layer('lowpass', 420, 0.6), leaves: layer('bandpass', 2600, 0.55), hum: layer('lowpass', 150, 0.7),
      highway: layer('lowpass', 500, 0.4), streets: layer('bandpass', 430, 0.45), wires: layer('bandpass', 520, 18) };
    source.start();
    return beds;
  }

  #loop(name, level) {
    let loop = this.loops.get(name);
    if (!loop) {
      if (level < 0.002) return;
      const buffer = this.buffer(name);
      if (!buffer) return;
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      source.connect(gain).connect(this.bus);
      source.start(this.ctx.currentTime, this.rng() * buffer.duration);
      this.loops.set(name, (loop = { source, gain }));
    }
    loop.gain.gain.setTargetAtTime(level, this.ctx.currentTime, 1.2);
  }

  /**
   * Play a sound once. `at` is a world point (with `listener`) or a {pan, d} placement; `when` delays the start.
   * Returns false when no voice is free or the sound is not ready yet.
   */
  play(name, at, { gain = 1, rate = 1, when = 0, times = null, listener = this.listener, reference = 20 } = {}) {
    const buffer = this.buffer(name);
    if (!buffer || this.muted) return false;
    const { ctx } = this;
    const now = ctx.currentTime;
    let voice = this.voices.find((v) => v.busyUntil <= now);
    if (!voice) {
      if (this.voices.length >= VOICES) return false;
      voice = this.#channel();
      this.voices.push(voice);
    }
    const place = Number.isFinite(at?.x) && listener ? placeSound(at.x, at.z, listener, reference) : { pan: at?.pan ?? 0, d: at?.d ?? 40, gain: at?.gain ?? 1, cutoff: at?.cutoff ?? 6000 };
    const cabin = listener?.cabin ? 0.35 : 1;
    const level = gain * place.gain * cabin;
    if (!(level > 0.0015)) return false;
    const start = now + when;
    voice.filter.frequency.setValueAtTime((listener?.cabin ? 0.4 : 1) * place.cutoff, start);
    voice.level.gain.setValueAtTime(level, start);
    voice.pan?.setValueAtTime(place.pan, start);
    // A run of calls (barks, a peal) shares one voice.
    let end = start;
    for (const [delay, pitch] of times ?? [[0, 1]]) {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate * pitch;
      source.connect(voice.filter);
      source.start(start + delay);
      source.onended = () => source.disconnect();
      end = Math.max(end, start + delay + buffer.duration / (rate * pitch));
    }
    voice.busyUntil = end + 0.05;
    if (FRESH.has(name)) this.#freshen(name, now);
    return true;
  }

  /** Have a song sung differently next time. The old one stays until the new one is ready. */
  #freshen(name, now) {
    const n = (this.heard.get(name) ?? 0) + 1;
    this.heard.set(name, n);
    if (n < 2 || now < this.freshAt || this.wanted.includes(name)) return;
    this.freshAt = now + 6;
    this.heard.set(name, 0);
    this.seeds.set(name, Math.floor(this.rng() * 4294967296));
    this.wanted.push(name);
    this.#build();
  }

  /** A sound made by something in the world (a flock taking off, a dog in its yard). */
  cue(name, x, z, gain = 1) {
    if (this.cues.length < 8) this.cues.push({ name, x, z, gain });
  }

  /** Continuous sources in the world, e.g. [{id, kind: 'mower', x, z, load}] from yard life; replaced each frame. */
  setSources(list) {
    this.sources = Array.isArray(list) ? list : [];
  }

  /**
   * @param {object|null} listener roam's street listener, with `weather` (visible street weather) and `world`
   * @param {Array<object>} cars traffic, for the distant hum
   */
  update(listener, cars = []) {
    const { ctx } = this;
    const now = ctx.currentTime;
    if (!listener || !listener.weather) {
      if (this.muted) return;
      this.muted = true;
      this.bus.gain.setTargetAtTime(0, now, 0.25);
      this.cues.length = 0;
      return;
    }
    if (this.muted) {
      this.muted = false;
      this.bus.gain.setTargetAtTime(1, now, 0.6);
    }
    if (now < this.nextMix) return;
    const dt = Math.min(0.5, this.nextMix ? now - this.nextMix + TICK : TICK);
    this.nextMix = now + TICK;
    this.listener = listener;
    const world = listener.world;
    if (world?.course && world.course !== this.course) {
      this.course = world.course;
      this.index = townIndex(world.course);
    }
    if (now >= this.nextPlace) {
      this.nextPlace = now + PLACE_TICK;
      this.buffer('noise');
      this.buffer('flutter');
      const clock = this.index?.courthouse;
      if (this.index?.nearestChurch(listener.x, listener.z) < BELL_REACH || (clock && Math.hypot(clock[0] - listener.x, clock[1] - listener.z) < CLOCK_REACH)) this.buffer('bell');
      if (this.index?.poleNear(listener.x, listener.z)) { this.buffer('halyard'); this.buffer('flag'); }
      const fresh = surveyPlace(world, listener.x, listener.z, this.index, cars, {});
      const k = this.placeSeen ? 0.35 : 1;
      this.placeSeen = true;
      for (const key of ['green', 'built', 'water', 'homes', 'traffic']) this.place[key] += (fresh[key] - this.place[key]) * k;
      this.place.downtown = fresh.downtown;
      this.highway = this.index?.highwayAt(listener.x, listener.z) ?? Infinity;
      const cooling = this.levels.cooling ?? 0;
      this.unit = this.index?.unitNear(listener.x, listener.z, (x, z) => condenserOn(x, z, listener.weather.time ?? 0, cooling)) ?? null;
    }
    const L = soundscape(listener.weather, this.place, this.levels);
    // Gunfire, a crash or a panicking crowd silences the birds and sets the dogs off.
    let alarmed = false;
    for (const p of listener.walkers ?? []) {
      if (p.state === 'flee' && Math.abs(p.x - listener.x) < 70 && Math.abs(p.z - listener.z) < 70) { alarmed = true; break; }
    }
    if (alarmed && this.quiet <= 0) this.timers.dogs = Math.min(this.timers.dogs, 0.6);
    this.quiet = alarmed ? 25 : Math.max(0, this.quiet - dt);
    const hush = this.quiet > 0 ? 0.15 : 1;
    const cabin = listener.cabin ? 0.3 : 1;

    this.beds ??= this.#beds();
    if (this.beds) {
      const t = now;
      const gust = 0.65 + 0.25 * Math.sin(t * 0.31) + 0.1 * Math.sin(t * 1.13 + 1.7);
      const { wind, leaves, hum, highway, streets, wires } = this.beds;
      wind.level.gain.setTargetAtTime(cabin * 0.25 * L.wind * gust, t, 0.5);
      wind.filter.frequency.setTargetAtTime(260 + 380 * L.wind * gust, t, 0.6);
      leaves.level.gain.setTargetAtTime(cabin * 0.06 * L.leaves * gust * gust, t, 0.45);
      hum.level.gain.setTargetAtTime((listener.cabin ? 0.15 : 1) * 0.18 * L.hum, t, 1.5);
      // US 36: lorries come and go in it; at night there is less traffic but still air carries it further.
      const flow = (0.75 + 0.17 * Math.sin(t * 0.21) + 0.08 * Math.sin(t * 0.57 + 2)) * (1 - 0.3 * clamp01(listener.weather.night));
      highway.level.gain.setTargetAtTime(cabin * 0.3 * highwayLevel(this.highway) * flow, t, 1.2);
      highway.filter.frequency.setTargetAtTime(230 + 1300 * Math.exp(-this.highway / 260), t, 1.2);
      // One car comes and goes as another does, so it swells and nearly stops, never at a steady beat.
      const passing = Math.max(0, 0.5 + 0.32 * Math.sin(t * 0.37) + 0.27 * Math.sin(t * 0.143 + 1.1) + 0.12 * Math.sin(t * 0.83 + 0.4));
      streets.level.gain.setTargetAtTime(cabin * 0.06 * L.streets * (0.25 + passing), t, 0.9);
      streets.filter.frequency.setTargetAtTime(340 + 260 * passing, t, 1.1);
      wires.level.gain.setTargetAtTime(cabin * 0.34 * L.wires * gust * gust, t, 0.7);
      wires.filter.frequency.setTargetAtTime(300 + 420 * L.wind * gust, t, 0.9);
    }
    this.#loop('cicadaChorus', cabin * 0.14 * L.cicadas * hush);
    this.#loop('crickets', cabin * 0.19 * L.crickets);
    this.#loop('katydids', cabin * 0.24 * L.katydids);

    // Cues from the world first: they are what the player just did.
    for (const c of this.cues.splice(0)) this.play(c.name, c, { gain: c.gain, rate: 0.92 + this.rng() * 0.16, reference: 12 });
    this.#mowers(listener, L, cabin);
    this.#cooling(listener, cabin);
    this.#events(listener, L, dt, hush);
    this.#game(listener, dt);
    this.#bells(listener);
  }

  /** The running air conditioner nearest to the listener. */
  #cooling(listener, cabin) {
    const { ctx, unit } = this, now = ctx.currentTime;
    let voice = this.conditioner;
    if (!unit) { voice?.level.gain.setTargetAtTime(0, now, 0.5); return; }
    const buffer = this.buffer('condenser');
    if (!buffer) return;
    if (!voice) {
      voice = this.conditioner = this.#channel(2600);
      voice.source = ctx.createBufferSource();
      voice.source.buffer = buffer;
      voice.source.loop = true;
      voice.source.connect(voice.filter);
      voice.source.start(now, this.rng() * buffer.duration);
    }
    const place = placeSound(unit[0], unit[1], listener, 5);
    voice.level.gain.setTargetAtTime(cabin * 0.055 * place.gain, now, 0.5);
    voice.pan?.setTargetAtTime(place.pan * Math.min(1, place.d / 8), now, 0.3);
    voice.source.playbackRate.setTargetAtTime(0.985 + 0.03 * (Math.abs(unit[0] * 7 + unit[1]) % 1), now, 0.3);
  }

  /** A game under the lights, heard from the streets round the park. It is over by the time anyone walks up. */
  #game(listener, dt) {
    const d = Math.hypot(BALLPARK.x - listener.x, BALLPARK.z - listener.z);
    if (d < BALLPARK_NEAR) this.gameOver = 90;
    this.gameOver = Math.max(0, (this.gameOver ?? 0) - dt);
    if (this.gameOver > 0 || d > BALLPARK_FAR || !ballGame(listener.weather)) return;
    this.buffer('bat');
    this.buffer('cheer');
    if ((this.timers.game -= dt) > 0) return;
    const hit = this.rng() < 0.6, far = { gain: 0.5, reference: 60 };
    if (hit) this.play('bat', BALLPARK, { ...far, rate: 0.96 + 0.08 * this.rng() });
    if (!hit || this.rng() < 0.55) this.play('cheer', BALLPARK, { ...far, gain: hit ? 0.5 : 0.25, when: hit ? 0.9 : 0, rate: 0.95 + 0.1 * this.rng() });
    this.timers.game = 5 + 9 * this.rng();
  }

  #around(listener, near, far) {
    const a = this.rng() * TAU, d = near + (far - near) * this.rng() ** 1.5;
    return { x: listener.x + Math.sin(a) * d, z: listener.z - Math.cos(a) * d };
  }

  #events(listener, L, dt, hush) {
    const T = this.timers, rng = this.rng;
    const due = (key, rate) => {
      if (!(rate > 0)) return false;
      T[key] -= dt * rate;
      if (T[key] > 0) return false;
      T[key] = 0.4 + rng() * 1.2;
      return true;
    };
    if (due('birds', 0.6 * L.birds * hush)) {
      const bank = BIRDS[L.city > 0.5 ? 'city' : 'green'];
      let pick = rng() * bank.reduce((s, b) => s + b[1], 0), name = bank[0][0];
      for (const [n, w] of bank) if ((pick -= w) <= 0) { name = n; break; }
      const loud = name === 'crow' || name === 'jay';
      this.play(name, this.#around(listener, 14, loud ? 140 : 60), { gain: loud ? 0.15 : 0.105, rate: 0.94 + rng() * 0.12, reference: 18 });
    }
    // Dogs: a resident barking somewhere on the block, and the one whose yard you just walked past.
    const moving = Math.hypot(listener.vx ?? 0, listener.vz ?? 0);
    this.passBark = Math.max(0, this.passBark - dt);
    if (L.dogs > 0.25 && moving > 1.2 && !listener.cabin && this.passBark <= 0 && this.index) {
      this.passBark = 6;
      if (rng() < 0.12 * L.dogs) {
        this.index.homesNear(listener.x, listener.z, this.homes);
        let best = null, bestD = Infinity;
        for (const h of this.homes) {
          const d = Math.hypot(h[0] - listener.x, h[1] - listener.z);
          if (d > 10 && d < 40 && d < bestD) { best = h; bestD = d; }
        }
        if (best) { this.#barks({ x: best[0], z: best[1] }, 3 + Math.floor(rng() * 4), rng() < 0.5); this.passBark = 30; }
      }
    }
    if (due('dogs', (this.quiet > 0 ? 0.6 : 0.022) * L.dogs)) this.#barks(this.#around(listener, 40, 160), 2 + Math.floor(rng() * 5), rng() < 0.4);
    if (due('owls', 0.03 * L.owls)) this.play('owl', this.#around(listener, 45, 130), { gain: 0.15, rate: 0.95 + rng() * 0.1, reference: 25 });
    if (due('nighthawks', 0.07 * L.nighthawks)) this.play('nighthawk', this.#around(listener, 25, 90), { gain: 0.085, rate: 0.95 + rng() * 0.1, reference: 22 });
    if (due('frogs', 0.8 * L.frogs)) {
      const big = rng() < 0.35;
      this.play(big ? 'bullfrog' : 'greenFrog', this.#around(listener, 15, 70), { gain: big ? 0.2 : 0.14, rate: 0.9 + rng() * 0.2, reference: 15 });
    }
    // A flag and its rope, where one is flying.
    const pole = this.index?.poleNear(listener.x, listener.z);
    if (pole && due('flags', 0.05 + 0.55 * L.wind ** 2)) {
      const at = { x: pole[0], z: pole[1] };
      if (rng() < 0.45 + 0.4 * (1 - L.wind)) this.play('halyard', at, { gain: 0.07, rate: 0.93 + rng() * 0.14, reference: 9 });
      else this.play('flag', at, { gain: 0.05 + 0.16 * L.wind, rate: 0.9 + rng() * 0.2, reference: 9 });
    }
  }

  #barks(at, count, small) {
    const gap = small ? 0.32 : 0.55, times = [];
    let when = 0;
    for (let k = 0; k < count; k++) {
      times.push([when, 0.97 + this.rng() * 0.06]);
      when += gap * (0.8 + this.rng() * 0.5);
    }
    return this.play(small ? 'smallBark' : 'bigBark', at, { gain: 0.16, rate: 0.9 + this.rng() * 0.2, times, reference: 15 });
  }

  #mowers(listener, L, cabin) {
    const { ctx } = this;
    const now = ctx.currentTime;
    // Yard life's mowers where they are; otherwise one a few streets away on a summer day.
    const live = this.sources.filter((s) => s.kind === 'mower').slice(0, MOWER_VOICES);
    const far = this.farMower;
    if (!live.length && L.mowers > 0.2) {
      if (!far && (this.timers.mower -= TICK * L.mowers) <= 0) {
        const at = this.#around(listener, 70, 170);
        this.farMower = { id: 'far', x: at.x, z: at.z, until: now + 30 + this.rng() * 50, load: 1 };
      }
    }
    if (far && (now > far.until || L.mowers <= 0.05)) { this.farMower = null; this.timers.mower = 60 + this.rng() * 90; }
    if (this.farMower) live.push(this.farMower);
    const buffer = live.length ? this.buffer('mower') : null;
    for (let k = 0; k < MOWER_VOICES; k++) {
      let voice = this.mowers[k];
      const src = buffer ? live[k] : null;
      if (!src) { voice?.level.gain.setTargetAtTime(0, now, 0.8); continue; }
      if (!voice) {
        voice = this.mowers[k] = this.#channel(2000);
        voice.source = ctx.createBufferSource();
        voice.source.buffer = buffer;
        voice.source.loop = true;
        voice.source.connect(voice.filter);
        voice.source.start(now, this.rng() * buffer.duration);
      }
      const place = placeSound(src.x, src.z, listener, 10);
      const turning = src.id === 'far' ? 0.85 + 0.15 * Math.sin(now * 0.4 + 1.3 * Math.sin(now * 0.11)) : src.load ?? 1;
      voice.level.gain.setTargetAtTime(cabin * 0.12 * place.gain * turning, now, 0.4);
      voice.pan?.setTargetAtTime(place.pan, now, 0.3);
      voice.filter.frequency.setTargetAtTime(Math.min(2400, place.cutoff), now, 0.4);
      voice.source.playbackRate.setTargetAtTime(0.93 + 0.1 * turning, now, 0.5);
    }
  }

  #bells(listener) {
    const { hour, strokes } = bellsAt(listener.weather.time);
    if (hour === this.bellHour) return;
    const first = this.bellHour === -1;
    this.bellHour = hour;
    if (first || !this.index) return;
    this.#clock(listener, clockAt(listener.weather.time).strokes);
    if (!strokes) return;
    const d = this.index.nearestChurch(listener.x, listener.z);
    if (!(d < BELL_REACH)) return;
    const gain = 0.3 * Math.min(1, 120 / Math.max(120, d)) * (listener.cabin ? 0.4 : 1);
    const place = { pan: 0, d, gain, cutoff: Math.max(1600, 9000 * Math.exp(-d / 500)) };
    // The clock has just begun to strike: the church answers a moment later.
    for (let k = 0; k < strokes; k++) this.#toll(this.bell ??= this.#channel(), place, 0.9 + k * BELL_GAP);
  }

  /** The courthouse clock, deeper than the church bells and heard from the square outwards. */
  #clock(listener, strokes) {
    const at = this.index.courthouse;
    if (!at || !strokes) return;
    const place = placeSound(at[0], at[1], listener);
    if (place.d > CLOCK_REACH) return;
    place.gain = 0.24 * (70 / Math.max(70, place.d)) ** 0.8 * (listener.cabin ? 0.4 : 1);
    place.cutoff = Math.max(1300, 7000 * Math.exp(-place.d / 380));
    for (let k = 0; k < strokes; k++) this.#toll(this.clock ??= this.#channel(), place, k * CLOCK_GAP, 0.74);
  }

  #toll(channel, place, when, rate = 1) {
    // Bells get their own channels so a long peal never starves the birds.
    const buffer = this.buffer('bell');
    if (!buffer) return;
    const { ctx } = this, start = ctx.currentTime + when;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(channel.filter);
    channel.filter.frequency.setValueAtTime(place.cutoff, start);
    channel.level.gain.setValueAtTime(place.gain, start);
    channel.pan?.setValueAtTime(place.pan, start);
    source.start(start);
    source.onended = () => source.disconnect();
  }

  /** Fade everything out (sound switched off). */
  silence() {
    this.bus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    this.muted = true;
  }
}
