// The game's own signals and the sounds of its two ball courts and the boxing ring, made like the rest (strike-synth.js):
// a wooden mallet instrument for good news, a low falling chord for an arrest. hand-audio.js plays them.
import { dice, strike, weight } from './strike-synth.js';

const TAU = Math.PI * 2;
const room = (seconds, rate) => new Float32Array(Math.round(seconds * rate));

/** One bar of the mallet instrument: its note, the two overtones a tuned bar has, and the soft knock of the mallet. */
function bar(out, rate, at, hz, level, ring, rnd) {
  strike(out, rate, at, level, [[hz, ring, 0.8], [hz * 2, ring * 0.3, 0.1], [hz * 3.98, ring * 0.22, 0.17], [hz * 9.4, ring * 0.06, 0.05]], [0.0025, 0.16], rnd);
}
/** Bars struck one after another: [second, Hz, how hard, how long it rings]. */
const bars = (seconds, seed, notes) => (rate) => {
  const out = room(seconds, rate), rnd = dice(seed);
  for (const [at, hz, level, ring] of notes) bar(out, rate, at, hz, level, ring, rnd);
  return out;
};

/** Arrested: a drum, and a chord that sags. */
function busted(rate) {
  const out = room(1.5, rate), rnd = dice(409), notes = [98, 146.8, 174.6, 233.1], phase = notes.map(() => rnd());
  weight(out, rate, 0.7, [92, 41], 0.12, 260, rnd);
  let low = 0, lower = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, sag = 1 - 0.11 * Math.min(1, Math.max(0, (t - 0.18) / 0.7)) ** 2, open = 300 + 1500 * Math.exp(-t / 0.22), a = 1 - Math.exp(-TAU * open / rate);
    let sum = 0;
    for (let k = 0; k < notes.length; k++) { phase[k] = (phase[k] + notes[k] * sag / rate) % 1; sum += 2 * phase[k] - 1; }
    low += (0.16 * sum - low) * a; lower += (low - lower) * a;
    out[i] += lower * Math.min(1, t / 0.012) * Math.exp(-t / 0.42);
  }
  return out;
}

/** The bell by the ring: a brass dome struck once, two of its tones beating. */
function bell(rate) {
  const out = room(1.9, rate), rnd = dice(419);
  strike(out, rate, 0, 1, [[788, 0.55, 0.5], [793, 0.5, 0.35], [1186, 0.36, 0.4], [1816, 0.24, 0.3], [2630, 0.14, 0.22], [4110, 0.06, 0.14]], [0.0012, 0.35], rnd);
  return out;
}

/** A ball on the hoop: the ring of the steel, the board behind it shaking. */
function rim(rate) {
  const out = room(0.6, rate), rnd = dice(421);
  strike(out, rate, 0, 1, [[286, 0.09, 0.6], [471, 0.12, 0.5], [934, 0.07, 0.35], [1490, 0.04, 0.22]], [0.003, 0.35], rnd);
  weight(out, rate, 0.4, [120, 82], 0.04, 400, rnd);
  for (let k = 1; k < 5; k++) strike(out, rate, 0.045 * k + 0.012 * rnd(), 0.16 / k, [[640 + 500 * rnd(), 0.01, 0.6]], [0.002, 0.5], rnd);
  return out;
}

/** Nothing but the net: the cords drawn down, then let go. */
function net(rate) {
  const out = room(0.42, rate), rnd = dice(431);
  let top = 0, bottom = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, high = 1400 + 3600 * Math.min(1, t / 0.09), draw = Math.min(1, t / 0.02) * Math.exp(-(((t - 0.05) / 0.06) ** 2)), snap = t > 0.12 ? 0.55 * Math.exp(-(t - 0.12) / 0.05) : 0;
    top += (rnd() * 2 - 1 - top) * (1 - Math.exp(-TAU * high / rate));
    bottom += (top - bottom) * (1 - Math.exp(-TAU * 900 / rate));
    out[i] = (top - bottom) * (draw + snap) * (0.75 + 0.25 * Math.sin(TAU * 62 * t));
  }
  return out;
}

/** A basketball on the floor: the slap, and the air ringing inside it. */
function dribble(rate) {
  const out = room(0.3, rate), rnd = dice(433);
  weight(out, rate, 0.8, [128, 84], 0.04, 500, rnd);
  strike(out, rate, 0, 0.6, [[212, 0.03, 0.6], [640, 0.018, 0.3], [1010, 0.03, 0.22]], [0.003, 0.4], rnd);
  return out;
}

/** A blow taken on the gloves; and one turned aside, which rings a little so that it is noticed. */
function block(rate) {
  const out = room(0.22, rate), rnd = dice(439);
  weight(out, rate, 0.6, [176, 96], 0.022, 900, rnd);
  strike(out, rate, 0, 0.6, [[330, 0.016, 0.6], [560, 0.01, 0.4]], [0.005, 0.8], rnd);
  return out;
}
function parry(rate) {
  const out = room(0.45, rate), rnd = dice(443);
  strike(out, rate, 0, 0.7, [[420, 0.012, 0.6]], [0.004, 0.9], rnd);
  bar(out, rate, 0.012, 880, 0.6, 0.1, rnd);
  return out;
}

/** Each with how it is made and pressed, as in HANDLED (hand-audio.js). Played at their true pitch, always the same. */
export const CHIMES = Object.freeze({
  pickup: [bars(0.6, 401, [[0, 659.3, 0.8, 0.09], [0.07, 880, 1, 0.15]]), 0.7],
  complete: [bars(1.3, 403, [[0, 440, 0.8, 0.14], [0.09, 587.3, 0.85, 0.16], [0.18, 784, 1, 0.3], [0.18, 392, 0.5, 0.26]]), 0.7],
  cheer: [bars(1.4, 405, [[0, 523.3, 0.8, 0.14], [0.09, 659.3, 0.8, 0.14], [0.18, 784, 0.85, 0.16], [0.27, 1046.5, 1, 0.32], [0.27, 523.3, 0.5, 0.3]]), 0.7],
  bad: [bars(0.8, 407, [[0, 233.1, 1, 0.12], [0.13, 174.6, 1, 0.18]]), 1],
  busted: [busted, 1.1, 2], bell: [bell, 0.8], rim: [rim, 1], net: [net, 0.9], dribble: [dribble, 1.3], block: [block, 1.3], parry: [parry, 0.9],
});
