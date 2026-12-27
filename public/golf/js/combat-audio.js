// Gun sounds, synthesised once per audio context into buffers: a supersonic crack, the muzzle
// blast and its low thump, the action cycling, then a stereo slap-back and reverb tail from
// the street. Distance lowers and dulls the shot, adds reverb and, past 30 m, the delay of
// sound travelling at 343 m/s. Also impacts per surface, casings, reloads, dry fire and the
// crack of a bullet passing close by. Nothing is downloaded.

const SPEED_OF_SOUND = 343;

/** Seeded uniform noise so each buffer is the same every session. */
function noiseGen(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return (s / 4294967296) * 2 - 1;
  };
}

/** One-pole low-pass coefficient for a cutoff at a sample rate. */
const pole = (freq, rate) => 1 - Math.exp(-2 * Math.PI * freq / rate);

/**
 * A gunshot, mono. crack: broadband N-wave; blast: low-passed noise burst; thump: falling sine;
 * mech: the slide or bolt cycling `mechAt` seconds later.
 */
const GUNSHOTS = {
  pistol: { length: 0.55, crack: 0.65, crackTau: 0.0012, blast: 1, blastCut: 2400, blastTau: 0.022, body: 0.5, bodyCut: 700, bodyTau: 0.07,
    thump: 0.7, thumpFrom: 150, thumpTo: 55, thumpTau: 0.045, mech: 0.12, mechAt: 0.045, seed: 11 },
  shotgun: { length: 0.9, crack: 0.5, crackTau: 0.0016, blast: 1, blastCut: 1500, blastTau: 0.04, body: 0.75, bodyCut: 420, bodyTau: 0.13,
    thump: 1, thumpFrom: 110, thumpTo: 38, thumpTau: 0.085, mech: 0, mechAt: 0, seed: 23 },
  rifle: { length: 0.6, crack: 1, crackTau: 0.0009, blast: 0.95, blastCut: 3600, blastTau: 0.018, body: 0.45, bodyCut: 900, bodyTau: 0.06,
    thump: 0.6, thumpFrom: 170, thumpTo: 60, thumpTau: 0.04, mech: 0.09, mechAt: 0.035, seed: 37 },
  // A magnum revolver: no action cycling, a heavier blast and the flash from the cylinder gap.
  revolver: { length: 0.7, crack: 0.75, crackTau: 0.0012, blast: 1, blastCut: 2000, blastTau: 0.03, body: 0.65, bodyCut: 560, bodyTau: 0.09,
    thump: 0.85, thumpFrom: 130, thumpTo: 46, thumpTau: 0.06, mech: 0, mechAt: 0, seed: 13 },
  smg: { length: 0.45, crack: 0.55, crackTau: 0.001, blast: 0.9, blastCut: 2700, blastTau: 0.016, body: 0.4, bodyCut: 760, bodyTau: 0.05,
    thump: 0.55, thumpFrom: 160, thumpTo: 62, thumpTau: 0.035, mech: 0.14, mechAt: 0.03, seed: 41 },
  // A short barrel burns powder outside it: a harsher, louder blast than the rifle's.
  compact: { length: 0.62, crack: 1, crackTau: 0.0009, blast: 1, blastCut: 3000, blastTau: 0.024, body: 0.55, bodyCut: 820, bodyTau: 0.065,
    thump: 0.65, thumpFrom: 160, thumpTo: 56, thumpTau: 0.045, mech: 0.09, mechAt: 0.032, seed: 43 },
  rimfire: { length: 0.32, crack: 0.45, crackTau: 0.0007, blast: 0.6, blastCut: 4200, blastTau: 0.008, body: 0.18, bodyCut: 1200, bodyTau: 0.025,
    thump: 0.2, thumpFrom: 220, thumpTo: 90, thumpTau: 0.02, mech: 0.12, mechAt: 0.025, seed: 47 },
  hunting: { length: 1, crack: 1, crackTau: 0.001, blast: 1, blastCut: 2600, blastTau: 0.03, body: 0.7, bodyCut: 600, bodyTau: 0.1,
    thump: 0.9, thumpFrom: 140, thumpTo: 42, thumpTau: 0.07, mech: 0, mechAt: 0, seed: 53 },
  sniper: { length: 1.1, crack: 1, crackTau: 0.001, blast: 1, blastCut: 2300, blastTau: 0.034, body: 0.8, bodyCut: 520, bodyTau: 0.12,
    thump: 1, thumpFrom: 125, thumpTo: 38, thumpTau: 0.08, mech: 0, mechAt: 0, seed: 59 },
  doublebarrel: { length: 0.95, crack: 0.5, crackTau: 0.0016, blast: 1, blastCut: 1400, blastTau: 0.045, body: 0.8, bodyCut: 400, bodyTau: 0.14,
    thump: 1, thumpFrom: 105, thumpTo: 36, thumpTau: 0.09, mech: 0, mechAt: 0, seed: 61 },
};
/**
 * How hard each shot is pressed. A real one is far beyond what a speaker can do, and what tells it from a click is
 * how long it stays at the top, not how high the top is.
 */
const PRESS = { pistol: 2.6, revolver: 3, smg: 2.2, shotgun: 3.6, doublebarrel: 3.8, rimfire: 1.4, rifle: 3, compact: 3.2, hunting: 3.4, sniper: 3.6 };
/** Loudness of each gun's own shot (before distance). */
const LOUD = { pistol: 0.82, revolver: 0.95, smg: 0.78, shotgun: 1, doublebarrel: 1, rimfire: 0.55, rifle: 0.95, compact: 1, hunting: 1, sniper: 1 };

function gunshotBuffer(ctx, spec, press = 1) {
  const rate = ctx.sampleRate;
  const n = Math.round(rate * spec.length);
  const buffer = ctx.createBuffer(1, n, rate);
  const out = buffer.getChannelData(0);
  const rnd = noiseGen(spec.seed);
  const a = pole(spec.blastCut, rate), b = pole(spec.bodyCut, rate), m = pole(3800, rate);
  let lp = 0, lp2 = 0, body = 0, mech = 0, phase = 0, peak = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const white = rnd();
    // N-wave: a sharp positive edge, a ramp through zero, a sharp return.
    const nw = t < 0.0011 ? 1 - 2 * (t / 0.0011) : 0;
    const crack = spec.crack * (nw * 0.8 + white * Math.exp(-t / spec.crackTau));
    lp += (white - lp) * a;
    lp2 += (lp - lp2) * a;
    const attack = Math.min(1, t / 0.0006);
    const blast = spec.blast * lp2 * 2.6 * attack * Math.exp(-t / spec.blastTau);
    body += (white - body) * b;
    const rumble = spec.body * body * 3.2 * attack * Math.exp(-t / spec.bodyTau);
    const f = spec.thumpTo + (spec.thumpFrom - spec.thumpTo) * Math.exp(-t / 0.03);
    phase += 2 * Math.PI * f / rate;
    const thump = spec.thump * Math.sin(phase) * attack * Math.exp(-t / spec.thumpTau);
    let clack = 0;
    if (spec.mech && t >= spec.mechAt) {
      const u = t - spec.mechAt;
      mech += (white - mech) * m;
      clack = spec.mech * ((white - mech) * Math.exp(-u / 0.0025) + Math.sin(2 * Math.PI * 2900 * u) * Math.exp(-u / 0.006) * 0.6
        + (u > 0.022 ? Math.sin(2 * Math.PI * 2300 * (u - 0.022)) * Math.exp(-(u - 0.022) / 0.005) * 0.5 : 0));
    }
    const v = crack + blast + rumble + thump + clack;
    out[i] = v;
    peak = Math.max(peak, Math.abs(v));
  }
  const fade = Math.round(rate * 0.02);
  for (let i = 0; i < n; i++) {
    out[i] = Math.tanh(press * out[i] / (peak || 1)) / Math.tanh(press);
    if (i > n - fade) out[i] *= (n - i) / fade;
  }
  return buffer;
}

/** A stereo impulse response for an American small-town street: facades, then a diffuse tail. */
function streetImpulse(ctx, indoor = false) {
  const rate = ctx.sampleRate;
  const length = indoor ? 0.7 : 2.2;
  const n = Math.round(rate * length);
  const ir = ctx.createBuffer(2, n, rate);
  for (let ch = 0; ch < 2; ch++) {
    const out = ir.getChannelData(ch);
    const rnd = noiseGen(ch ? 97 : 53);
    let lp = 0;
    const cut = pole(indoor ? 3200 : 2200, rate);
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      lp += (rnd() - lp) * cut;
      const decay = indoor ? Math.exp(-t / 0.13) : Math.exp(-t / 0.5) * 0.7 + Math.exp(-t / 0.09) * 0.3;
      out[i] = lp * decay * Math.min(1, t / 0.012) * 1.8;
    }
    // Discrete reflections off the nearest buildings, different on each side.
    const taps = indoor ? [[0.011, 0.5], [0.019, 0.38], [0.027, 0.3]]
      : ch ? [[0.071, 0.55], [0.128, 0.42], [0.205, 0.3], [0.33, 0.18], [0.52, 0.1]] : [[0.058, 0.6], [0.112, 0.38], [0.176, 0.34], [0.29, 0.2], [0.61, 0.09]];
    for (const [at, g] of taps) {
      const k = Math.round(at * rate);
      for (let j = 0; j < 90 && k + j < n; j++) out[k + j] += g * (j < 2 ? 1 : rnd() * Math.exp(-j / 18));
    }
  }
  return ir;
}

/** Short one-shot sounds. Each returns a mono buffer. */
function synth(ctx, length, seed, fn) {
  const rate = ctx.sampleRate;
  const n = Math.round(rate * length);
  const buffer = ctx.createBuffer(1, n, rate);
  const out = buffer.getChannelData(0);
  const rnd = noiseGen(seed);
  const state = {};
  let peak = 0;
  for (let i = 0; i < n; i++) {
    out[i] = fn(i / rate, rnd(), state, rate);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  if (peak > 0) for (let i = 0; i < n; i++) out[i] /= peak;
  return buffer;
}

const ring = (t, freqs, tau) => freqs.reduce((s, [f, g], k) => s + g * Math.sin(2 * Math.PI * f * t + k) * Math.exp(-t / (tau * (1 - k * 0.12))), 0);

const SOUNDS = {
  'impact-concrete': (ctx) => synth(ctx, 0.16, 3, (t, w, s, r) => { s.h = (s.h ?? 0) + (w - (s.h ?? 0)) * pole(5000, r); return (w - s.h) * Math.exp(-t / 0.006) + 0.4 * s.h * Math.exp(-t / 0.03) + 0.15 * w * Math.exp(-t / 0.06); }),
  'impact-dirt': (ctx) => synth(ctx, 0.2, 5, (t, w, s, r) => { s.l = (s.l ?? 0) + (w - (s.l ?? 0)) * pole(500, r); return s.l * Math.exp(-t / 0.035) + 0.6 * Math.sin(2 * Math.PI * 95 * t) * Math.exp(-t / 0.025) + 0.08 * w * Math.exp(-t / 0.08); }),
  'impact-metal': (ctx) => synth(ctx, 0.5, 7, (t, w) => w * Math.exp(-t / 0.002) + ring(t, [[1830, 0.6], [2970, 0.45], [4410, 0.35], [6120, 0.2]], 0.09)),
  'impact-wood': (ctx) => synth(ctx, 0.2, 9, (t, w, s, r) => { s.b = (s.b ?? 0) + (w - (s.b ?? 0)) * pole(1600, r); return s.b * Math.exp(-t / 0.012) + ring(t, [[420, 0.5], [690, 0.35], [1130, 0.2]], 0.03); }),
  'impact-glass': (ctx) => synth(ctx, 0.75, 13, (t, w, s, r) => {
    s.h = (s.h ?? 0) + (w - (s.h ?? 0)) * pole(2500, r);
    const crash = (w - s.h) * (Math.exp(-t / 0.05) + 0.25 * Math.exp(-t / 0.25));
    s.k = s.k ?? Array.from({ length: 14 }, (_, i) => [0.02 + 0.6 * ((i * 0.618) % 1) ** 1.6, 2800 + 4200 * ((i * 0.377) % 1)]);
    let tink = 0;
    for (const [at, f] of s.k) if (t > at) tink += Math.sin(2 * Math.PI * f * (t - at)) * Math.exp(-(t - at) / 0.018) * 0.4;
    return crash + tink;
  }),
  'impact-flesh': (ctx) => synth(ctx, 0.18, 17, (t, w, s, r) => { s.l = (s.l ?? 0) + (w - (s.l ?? 0)) * pole(700, r); return s.l * 2 * Math.exp(-t / 0.03) + 0.8 * Math.sin(2 * Math.PI * (80 + 40 * Math.exp(-t / 0.02)) * t) * Math.exp(-t / 0.04); }),
  'impact-water': (ctx) => synth(ctx, 0.35, 19, (t, w, s, r) => { s.b = (s.b ?? 0) + (w - (s.b ?? 0)) * pole(1400, r); return s.b * Math.exp(-t / 0.06) + 0.3 * Math.sin(2 * Math.PI * (600 + 900 * t) * t) * Math.exp(-t / 0.05); }),
  'casing-brass': (ctx) => synth(ctx, 0.14, 21, (t, w) => w * Math.exp(-t / 0.0008) * 0.5 + ring(t, [[4150, 0.5], [6820, 0.4], [9310, 0.3], [11800, 0.15]], 0.03)),
  'casing-shell': (ctx) => synth(ctx, 0.08, 23, (t, w, s, r) => { s.b = (s.b ?? 0) + (w - (s.b ?? 0)) * pole(1800, r); return s.b * Math.exp(-t / 0.01) + ring(t, [[1250, 0.4], [2140, 0.25]], 0.012); }),
  click: (ctx) => synth(ctx, 0.05, 29, (t, w) => w * Math.exp(-t / 0.0015) + ring(t, [[3100, 0.5], [5200, 0.3]], 0.006)),
  clack: (ctx) => synth(ctx, 0.12, 31, (t, w, s, r) => { s.b = (s.b ?? 0) + (w - (s.b ?? 0)) * pole(3000, r); return s.b * 1.4 * Math.exp(-t / 0.006) + ring(t, [[1700, 0.4], [2600, 0.35], [3900, 0.2]], 0.02) + (t > 0.03 ? ring(t - 0.03, [[2100, 0.4], [3300, 0.3]], 0.015) : 0); }),
  'mag-out': (ctx) => synth(ctx, 0.22, 37, (t, w, s, r) => { s.b = (s.b ?? 0) + (w - (s.b ?? 0)) * pole(2400, r); return s.b * (Math.exp(-t / 0.004) + 0.35 * Math.max(0, Math.sin(Math.PI * t / 0.2)) * 0.5) + ring(t, [[2400, 0.3]], 0.008); }),
  'mag-in': (ctx) => synth(ctx, 0.16, 41, (t, w, s, r) => { s.b = (s.b ?? 0) + (w - (s.b ?? 0)) * pole(1400, r); return s.b * 1.6 * Math.exp(-t / 0.008) + 0.5 * Math.sin(2 * Math.PI * 180 * t) * Math.exp(-t / 0.02) + (t > 0.05 ? ring(t - 0.05, [[2800, 0.5], [4300, 0.3]], 0.008) : 0); }),
  slide: (ctx) => synth(ctx, 0.3, 43, (t, w, s, r) => {
    s.h = (s.h ?? 0) + (w - (s.h ?? 0)) * pole(4500, r);
    const scrape = (w - s.h) * 0.25 * (t < 0.09 ? Math.sin(Math.PI * t / 0.09) : 0);
    const back = t > 0.08 ? ring(t - 0.08, [[1900, 0.5], [3100, 0.4]], 0.012) + w * Math.exp(-(t - 0.08) / 0.003) * 0.6 : 0;
    const home = t > 0.17 ? ring(t - 0.17, [[2300, 0.6], [3600, 0.45], [5100, 0.2]], 0.015) + w * Math.exp(-(t - 0.17) / 0.003) : 0;
    return scrape + back + home;
  }),
  pump: (ctx) => synth(ctx, 0.36, 47, (t, w, s, r) => {
    s.b = (s.b ?? 0) + (w - (s.b ?? 0)) * pole(2200, r);
    const back = s.b * 1.3 * Math.exp(-Math.max(0, t) / 0.018) + ring(t, [[900, 0.35], [1500, 0.3]], 0.02);
    const fwd = t > 0.15 ? s.b * 1.6 * Math.exp(-(t - 0.15) / 0.014) + ring(t - 0.15, [[1100, 0.4], [1800, 0.35], [2700, 0.2]], 0.025) : 0;
    return back + fwd;
  }),
  'shell-in': (ctx) => synth(ctx, 0.14, 53, (t, w, s, r) => { s.b = (s.b ?? 0) + (w - (s.b ?? 0)) * pole(1600, r); return s.b * Math.exp(-t / 0.006) * 1.2 + (t > 0.04 ? ring(t - 0.04, [[1600, 0.4], [2500, 0.3]], 0.01) : 0); }),
  draw: (ctx) => synth(ctx, 0.3, 59, (t, w, s, r) => { s.h = (s.h ?? 0) + (w - (s.h ?? 0)) * pole(3500, r); return (w - s.h) * 0.3 * Math.sin(Math.PI * Math.min(1, t / 0.22)) + (t > 0.2 ? ring(t - 0.2, [[2600, 0.4], [3900, 0.3]], 0.01) : 0); }),
  bolt: (ctx) => synth(ctx, 0.42, 67, (t, w, s, r) => {
    s.b = (s.b ?? 0) + (w - (s.b ?? 0)) * pole(2600, r);
    const up = s.b * 1.2 * Math.exp(-t / 0.006) + ring(t, [[1500, 0.35], [2400, 0.3]], 0.012);
    const back = t > 0.1 ? s.b * 0.8 * Math.exp(-(t - 0.1) / 0.01) + ring(t - 0.1, [[2100, 0.4], [3300, 0.3]], 0.015) : 0;
    const home = t > 0.26 ? s.b * 1.4 * Math.exp(-(t - 0.26) / 0.008) + ring(t - 0.26, [[1800, 0.45], [2900, 0.4], [4200, 0.2]], 0.02) : 0;
    return up + back + home;
  }),
  boom: (ctx) => synth(ctx, 2.6, 71, (t, w, s, r) => {
    s.l = (s.l ?? 0) + (w - (s.l ?? 0)) * pole(320, r);
    s.m = (s.m ?? 0) + (w - (s.m ?? 0)) * pole(1400, r);
    const crack = w * Math.exp(-t / 0.004) * 0.9;
    const blast = s.m * 2.4 * Math.exp(-t / 0.08);
    const rumble = s.l * 5 * Math.min(1, t / 0.01) * (Math.exp(-t / 0.5) * 0.7 + Math.exp(-t / 1.2) * 0.3);
    const thump = Math.sin(2 * Math.PI * (32 + 60 * Math.exp(-t / 0.05)) * t) * Math.exp(-t / 0.22) * 1.2;
    return crack + blast + rumble + thump;
  }),
  // Someone shouting two short words: a throat buzz through two vowel bands, falling at the end. No words to make out.
  shout: (ctx) => synth(ctx, 0.62, 127, (t, w, s, r) => {
    const second = t > 0.27, u = second ? t - 0.27 : t, span = second ? 0.33 : 0.22;
    if (u > span) return 0;
    const f = (second ? 205 : 180) * (1 + 0.16 * Math.sin(Math.PI * Math.min(1, u / span)) - 0.12 * (u / span));
    s.p = ((s.p ?? 0) + f / r) % 1;
    const throat = (1 - 2 * s.p) * 0.8 + w * 0.22, env = Math.sin(Math.PI * Math.min(1, u / span)) ** 0.6;
    const band = (key, freq, q) => { // a two-pole resonance
      const a = Math.exp(-Math.PI * freq / q / r), y = throat * (1 - a) * 2.2 + 2 * a * Math.cos(2 * Math.PI * freq / r) * (s[key] ?? 0) - a * a * (s[key + '2'] ?? 0);
      s[key + '2'] = s[key] ?? 0;
      return s[key] = y;
    };
    return (band('one', second ? 620 : 760, 6) + 0.7 * band('two', second ? 1050 : 1350, 8) + 0.25 * band('three', 2600, 10)) * env;
  }),
  whoosh: (ctx) => synth(ctx, 0.3, 73, (t, w, s, r) => { s.b = (s.b ?? 0) + (w - (s.b ?? 0)) * pole(500 + 2500 * Math.sin(Math.PI * Math.min(1, t / 0.25)), r); return s.b * 2.4 * Math.sin(Math.PI * Math.min(1, t / 0.26)) ** 2; }),
  thud: (ctx) => synth(ctx, 0.22, 79, (t, w, s, r) => { s.l = (s.l ?? 0) + (w - (s.l ?? 0)) * pole(420, r); return s.l * 2.6 * Math.exp(-t / 0.035) + Math.sin(2 * Math.PI * (70 + 50 * Math.exp(-t / 0.02)) * t) * Math.exp(-t / 0.05) + 0.25 * w * Math.exp(-t / 0.004); }),
  clang: (ctx) => synth(ctx, 0.6, 83, (t, w) => w * Math.exp(-t / 0.002) + ring(t, [[880, 0.5], [1460, 0.45], [2510, 0.3], [3720, 0.2]], 0.12)),
  spoon: (ctx) => synth(ctx, 0.35, 89, (t, w) => w * Math.exp(-t / 0.002) * 0.6 + ring(t, [[3200, 0.4], [4700, 0.3]], 0.01) + (t > 0.12 ? ring(t - 0.12, [[5200, 0.5], [7400, 0.35], [9800, 0.2]], 0.06) : 0)),
  clink: (ctx) => synth(ctx, 0.18, 97, (t, w, s, r) => { s.b = (s.b ?? 0) + (w - (s.b ?? 0)) * pole(1200, r); return s.b * Math.exp(-t / 0.01) + ring(t, [[1350, 0.3], [2280, 0.25]], 0.02); }),
  // Grit and clods coming down after a blast: a patter of small strikes thinning out.
  debris: (ctx) => synth(ctx, 2.2, 107, (t, w, s, r) => {
    s.b = (s.b ?? 0) + (w - (s.b ?? 0)) * pole(1800, r);
    s.k ??= Array.from({ length: 34 }, (_, i) => [0.05 + 1.9 * ((i * 0.618) % 1) ** 1.7, 0.3 + 0.7 * ((i * 0.377) % 1)]);
    let v = 0;
    for (const [at, g] of s.k) if (t > at && t - at < 0.05) v += s.b * 3 * g * Math.exp(-(t - at) / 0.008);
    return v;
  }),
  // Ears ringing after a close blast: a pure high tone that fades over a few seconds.
  tinnitus: (ctx) => synth(ctx, 4, 109, (t) => Math.sin(2 * Math.PI * 3700 * t) * Math.min(1, t / 0.15) * Math.exp(-t / 1.3)),
  // A dropped magazine hitting the ground: a hollow polymer and steel clack and a small bounce.
  'mag-drop': (ctx) => synth(ctx, 0.3, 113, (t, w, s, r) => {
    s.b = (s.b ?? 0) + (w - (s.b ?? 0)) * pole(1500, r);
    return s.b * 1.5 * Math.exp(-t / 0.01) + ring(t, [[780, 0.35], [1320, 0.3], [2150, 0.15]], 0.03)
      + (t > 0.11 ? s.b * 0.6 * Math.exp(-(t - 0.11) / 0.008) + ring(t - 0.11, [[820, 0.15], [1400, 0.12]], 0.02) : 0);
  }),
  hiss: (ctx) => synth(ctx, 3.2, 101, (t, w, s, r) => { s.h = (s.h ?? 0) + (w - (s.h ?? 0)) * pole(2200, r); return (w - s.h) * Math.min(1, t / 0.08) * (t < 2.6 ? 1 : Math.max(0, 1 - (t - 2.6) / 0.6)) * (0.85 + 0.15 * Math.sin(t * 37)); }),
  dump: (ctx) => synth(ctx, 0.5, 103, (t) => { let v = 0; for (let k = 0; k < 6; k++) { const at = 0.02 + k * 0.035 + (k % 2) * 0.012; if (t > at) v += ring(t - at, [[4100 + k * 210, 0.4], [6700 - k * 150, 0.3]], 0.025); } return v; }),
  // The shooter's hit confirmation (felt more than heard): a dull body thwack, a sharper knock for the
  // head, and a heavier drop for a takedown.
  'confirm-body': (ctx) => synth(ctx, 0.09, 127, (t, w, s, r) => { s.b = (s.b ?? 0) + (w - (s.b ?? 0)) * pole(1800, r); return s.b * 2.2 * Math.exp(-t / 0.006) + 0.9 * Math.sin(2 * Math.PI * (210 + 140 * Math.exp(-t / 0.008)) * t) * Math.exp(-t / 0.018); }),
  'confirm-head': (ctx) => synth(ctx, 0.1, 131, (t, w, s, r) => { s.h = (s.h ?? 0) + (w - (s.h ?? 0)) * pole(3200, r); return (w - s.h) * 0.6 * Math.exp(-t / 0.002) + s.h * 1.4 * Math.exp(-t / 0.005) + ring(t, [[1350, 0.55], [2050, 0.3]], 0.016); }),
  'confirm-kill': (ctx) => synth(ctx, 0.28, 137, (t, w, s, r) => { s.l = (s.l ?? 0) + (w - (s.l ?? 0)) * pole(600, r); return s.l * 2.4 * Math.exp(-t / 0.02) + 1.1 * Math.sin(2 * Math.PI * (62 + 70 * Math.exp(-t / 0.03)) * t) * Math.exp(-t / 0.08); }),
  whiz: (ctx) => synth(ctx, 0.22, 61, (t, w, s, r) => { s.b = (s.b ?? 0) + (w - (s.b ?? 0)) * pole(900 + 2600 * Math.exp(-t / 0.05), r); return s.b * 3 * Math.exp(-((t - 0.05) ** 2) / 0.0012) + (t < 0.003 ? w * 0.8 : 0); }),
};

/** Reload choreography as fractions of the reload time. */
const RELOADS = {
  pistol: [[0.08, 'click', 0.5], [0.16, 'mag-out', 0.6], [0.6, 'mag-in', 0.85], [0.84, 'slide', 0.8]],
  shotgun: [[0.1, 'shell-in', 0.6], [0.25, 'shell-in', 0.6], [0.4, 'shell-in', 0.6], [0.55, 'shell-in', 0.6], [0.7, 'shell-in', 0.6], [0.86, 'pump', 0.85]],
  rifle: [[0.1, 'click', 0.5], [0.18, 'mag-out', 0.7], [0.56, 'mag-in', 0.9], [0.8, 'slide', 0.75]],
  compact: [[0.1, 'click', 0.5], [0.18, 'mag-out', 0.7], [0.56, 'mag-in', 0.9], [0.8, 'slide', 0.75]],
  smg: [[0.1, 'click', 0.5], [0.2, 'mag-out', 0.65], [0.58, 'mag-in', 0.85], [0.82, 'slide', 0.8]],
  rimfire: [[0.1, 'click', 0.4], [0.22, 'mag-out', 0.45], [0.6, 'mag-in', 0.6], [0.84, 'slide', 0.5]],
  sniper: [[0.08, 'click', 0.45], [0.18, 'mag-out', 0.7], [0.58, 'mag-in', 0.9], [0.82, 'bolt', 0.8]],
  // Swing the cylinder out, punch the empties onto the ground, the speedloader, close it.
  revolver: [[0.06, 'click', 0.6], [0.16, 'dump', 0.55], [0.58, 'shell-in', 0.7], [0.66, 'click', 0.4], [0.86, 'clack', 0.75]],
  // Break it open, the extractors throw the shells, two fresh ones, snap it shut.
  doublebarrel: [[0.06, 'clack', 0.6], [0.16, 'casing-shell', 0.5], [0.45, 'shell-in', 0.6], [0.62, 'shell-in', 0.6], [0.86, 'clack', 0.85]],
  frag: [[0.3, 'draw', 0.6]],
  gas: [[0.3, 'draw', 0.6]],
};
/** Round-at-a-time loading: the shell or cartridge sound per round and the action closing at the end. */
const PER_ROUND_SOUNDS = { shotgun: ['shell-in', 'pump'], hunting: ['shell-in', 'bolt'] };

export class CombatAudio {
  /** @param {() => object|null} sound the game's Sound (audio.js), read lazily */
  constructor(sound) {
    this.source = typeof sound === 'function' ? sound : () => sound;
    this.ctx = null;
    this.buffers = new Map();
    this.reloadNodes = [];
    this.lastImpact = 0;
  }

  /** The Sound's context with our bus, or null while audio is locked or off. */
  ready() {
    const s = this.source?.();
    const ctx = s?.ctx;
    if (!ctx || s.enabled === false || !s.master) return null;
    if (ctx !== this.ctx) {
      this.ctx = ctx;
      this.buffers.clear();
      // Gunfire is far louder than footsteps: a fast limiter keeps the peak without clipping.
      this.bus = ctx.createDynamicsCompressor();
      this.bus.threshold.value = -10;
      this.bus.knee.value = 6;
      this.bus.ratio.value = 8;
      this.bus.attack.value = 0.001;
      this.bus.release.value = 0.12;
      this.bus.connect(s.master);
      this.reverbs = {};
      for (const space of ['street', 'indoor']) {
        const conv = ctx.createConvolver();
        conv.buffer = streetImpulse(ctx, space === 'indoor');
        const g = ctx.createGain();
        g.gain.value = 1;
        conv.connect(g).connect(this.bus);
        this.reverbs[space] = conv;
      }
    }
    return ctx;
  }

  buffer(name) {
    let b = this.buffers.get(name);
    if (!b) {
      b = GUNSHOTS[name] ? gunshotBuffer(this.ctx, GUNSHOTS[name], PRESS[name]) : SOUNDS[name]?.(this.ctx);
      if (!b) return null;
      this.buffers.set(name, b);
    }
    return b;
  }

  /**
   * Play a buffer through distance filtering into the dry bus and the reverb.
   * @returns {AudioBufferSourceNode|null}
   */
  play(name, { gain = 1, distance = 0, wet = 0.2, rate = 1, delay = 0, indoor = false, cut = 20000 } = {}) {
    const ctx = this.ready();
    if (!ctx || !(gain > 0.002)) return null;
    const buffer = this.buffer(name);
    if (!buffer) return null;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.min(cut, 20000 / (1 + distance / 35));
    lp.Q.value = 0.5;
    const dry = ctx.createGain();
    dry.gain.value = gain;
    src.connect(lp).connect(dry).connect(this.bus);
    if (wet > 0) {
      const send = ctx.createGain();
      send.gain.value = gain * wet;
      lp.connect(send).connect(this.reverbs[indoor ? 'indoor' : 'street']);
    }
    src.start(ctx.currentTime + Math.max(0, delay));
    return src;
  }

  /** A gunshot heard `distance` metres away (0: the shooter's own). */
  shot(weapon, distance = 0, { indoor = false } = {}) {
    if (!GUNSHOTS[weapon]) return;
    const d = Math.max(0, distance);
    const near = 1 / (1 + d / 14) ** 1.15;
    const loud = LOUD[weapon] ?? 0.82;
    const delay = d > 30 ? d / SPEED_OF_SOUND : 0;
    this.play(weapon, { gain: loud * Math.max(0.04, near), distance: d, wet: indoor ? 0.55 : 0.34 + 0.49 * Math.min(1, d / 90),
      rate: 0.96 + Math.random() * 0.08, delay, indoor });
    // A .22 or a shot down the block dips nothing: it would take more away than it adds.
    if (this.ctx && loud * near > 0.6) this.source()?.desk?.flinch((loud * near) ** 2, delay);
  }

  impact(material, distance = 0) {
    const now = this.ctx?.currentTime ?? 0;
    // Shotgun pellets arrive together: a few voices are enough.
    if (now - this.lastImpact < 0.012) return;
    this.lastImpact = now;
    const name = material === 'metal' ? 'impact-metal' : material === 'glass' ? 'impact-glass' : material === 'flesh' ? 'impact-flesh'
      : material === 'water' ? 'impact-water' : material === 'siding' || material === 'bark' ? 'impact-wood'
        : material === 'grass' || material === 'dirt' || material === 'sand' ? 'impact-dirt' : 'impact-concrete';
    const g = (material === 'glass' ? 0.7 : material === 'metal' ? 0.45 : 0.42) / (1 + distance / 8);
    this.play(name, { gain: g, distance, wet: 0.15, rate: 0.9 + Math.random() * 0.2 });
  }

  casing(shell, distance = 0, strength = 1) {
    if (distance > 18) return;
    this.play(shell ? 'casing-shell' : 'casing-brass', { gain: 0.13 * strength / (1 + distance / 4), distance, wet: 0.05, rate: 0.85 + Math.random() * 0.35 });
  }

  pump(distance = 0, name = 'pump') { this.play(name, { gain: 0.6 / (1 + distance / 6), distance, wet: 0.1 }); }

  /** An explosion `distance` m away: heard late past 30 m, the low end carrying furthest. */
  boom(distance = 0, { ring = 0 } = {}) {
    const d = Math.max(0, distance);
    // The bang arrives at the speed of sound (a frag a block away is seen before it is heard).
    const delay = d / SPEED_OF_SOUND;
    this.play('boom', { gain: 1.25 / (1 + d / 25), distance: d * 0.6, wet: 0.45 + 0.4 * Math.min(1, d / 120), delay,
      rate: 0.92 + Math.random() * 0.1 });
    if (this.ctx) this.source()?.desk?.flinch(Math.min(1, 1.25 / (1 + d / 25)) ** 2, delay);
    if (d < 45) this.play('debris', { gain: 0.32 / (1 + d / 10), distance: d, wet: 0.12, delay: delay + 0.35, rate: 0.9 + Math.random() * 0.2 });
    if (ring > 0.05) this.play('tinnitus', { gain: 0.05 * Math.min(1, ring), wet: 0, delay: delay + 0.05 });
  }

  /** A dropped magazine landing `distance` m away. */
  magDrop(distance = 0) {
    if (distance > 20) return;
    this.play('mag-drop', { gain: 0.3 / (1 + distance / 4), distance, wet: 0.06, rate: 0.9 + Math.random() * 0.2 });
  }

  /** Close combat and throwing: 'whoosh' (a swing), 'thud' (a blunt blow), 'clang' (steel), 'spoon', 'clink', 'hiss', 'shout'. */
  effect(name, distance = 0, gain = 0.5) {
    if (distance > 60) return;
    this.play(name, { gain: gain / (1 + distance / 6), distance, wet: name === 'hiss' ? 0.2 : 0.08, rate: 0.93 + Math.random() * 0.14 });
  }

  /** My shot or blow landed on a person: a dry confirmation for the shooter alone ('head', a kill). */
  confirm({ head = false, kill = false } = {}) {
    const now = this.ctx?.currentTime ?? 0;
    // Shotgun pellets land together: one confirmation for the volley.
    if (now - (this.lastConfirm ?? -1) < 0.05) return;
    this.lastConfirm = now;
    this.play(kill ? 'confirm-kill' : head ? 'confirm-head' : 'confirm-body', { gain: kill ? 0.42 : head ? 0.3 : 0.26, wet: 0.02, rate: 0.97 + Math.random() * 0.06 });
  }

  dry() { this.play('click', { gain: 0.35, wet: 0.04 }); }

  draw() { this.play('draw', { gain: 0.28, wet: 0.04 }); }

  whiz(weapon, miss) { this.play('whiz', { gain: 0.5 / (1 + miss), wet: 0.05, rate: weapon === 'rifle' ? 1.2 : 0.9 }); }

  /** Schedule a reload's sounds over its `seconds`. */
  reload(weapon, seconds, perRound = 0, from = 0) {
    this.cancelReload();
    const each = PER_ROUND_SOUNDS[weapon];
    if (each && perRound > 0 && seconds > 0) {
      // A round every `perRound` seconds, then the action closes (reload.js: plus 0.3 s).
      const n = Math.max(1, Math.round((seconds - 0.3) / perRound));
      for (let k = 0; k < n; k++) {
        const node = this.play(each[0], { gain: 0.36, wet: 0.06, delay: (k + 0.7) * perRound, rate: 0.95 + Math.random() * 0.1 });
        if (node) this.reloadNodes.push(node);
      }
      const node = this.play(each[1], { gain: 0.5, wet: 0.06, delay: Math.max(0, seconds - 0.28) });
      if (node) this.reloadNodes.push(node);
      return;
    }
    const steps = RELOADS[weapon];
    if (!steps || !(seconds > 0)) return;
    for (const [at, name, gain] of steps) {
      if (at < from) continue;
      const node = this.play(name, { gain: gain * 0.6, wet: 0.06, delay: (at - from) * seconds, rate: 0.97 + Math.random() * 0.06 });
      if (node) this.reloadNodes.push(node);
    }
  }

  cancelReload() {
    for (const node of this.reloadNodes) { try { node.stop(); } catch { /* already finished */ } }
    this.reloadNodes.length = 0;
  }

  dispose() {
    this.cancelReload();
    try { this.bus?.disconnect(); } catch { /* closed */ }
  }
}

export { GUNSHOTS, SOUNDS, RELOADS, PER_ROUND_SOUNDS };
