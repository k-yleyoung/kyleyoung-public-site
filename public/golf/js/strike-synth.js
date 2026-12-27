// What struck things are made of: seeded noise, a few damped tones with the tick of the blow, and the low weight behind
// a heavy one. crash-audio.js and hand-audio.js build their sounds from these.

const TAU = Math.PI * 2;

/** Seeded noise from 0 to 1, so every session sounds the same. */
export function dice(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/** Adds a struck part: a few damped tones [Hz, seconds, level] and the tick of the blow. */
export function strike(out, rate, at, level, tones, tick, rnd) {
  const from = Math.round(at * rate);
  for (const [hz, tau, share] of tones) {
    if (hz > rate * 0.45) continue;
    const r = Math.exp(-1 / (tau * rate)), k = 2 * r * Math.cos(TAU * hz / rate), n = Math.min(out.length - from, Math.round(tau * rate * 6));
    let y1 = level * share * Math.sin(TAU * hz / rate), y2 = 0; // a damped sine, two multiplications a sample
    for (let i = 0; i < n; i++) { out[from + i] += y1; const y = k * y1 - r * r * y2; y2 = y1; y1 = y; }
  }
  const [tau, share] = tick, n = Math.min(out.length - from, Math.round(tau * rate * 6));
  const step = Math.exp(-1 / (tau * rate));
  for (let i = 0, loud = level * share; i < n; i++, loud *= step) out[from + i] += loud * (rnd() * 2 - 1);
}

/** Adds the weight behind a blow: a falling low note under a dull burst. */
export function weight(out, rate, level, [from, to], tau, cut, rnd) {
  const n = Math.min(out.length, Math.round(tau * rate * 6)), pole = 1 - Math.exp(-TAU * cut / rate);
  const step = Math.exp(-1 / (tau * rate)), slide = Math.exp(-1 / (tau * 0.6 * rate));
  let phase = 0, low = 0;
  for (let i = 0, fall = 1, above = from - to; i < n; i++, fall *= step, above *= slide) {
    const t = i / rate;
    phase += TAU * (to + above) / rate;
    low += (rnd() * 2 - 1 - low) * pole;
    out[i] += level * Math.min(1, t * 900) * fall * (Math.sin(phase) + 2.2 * low);
  }
}
