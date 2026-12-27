// People on the street who are startled say so: a gasp, a yelp, a cry, "whoa!" and "hey!" when a car nearly has them,
// "ow!" when one does. Each voice is made here from a throat and a mouth (a pulse train, breath and four resonances
// that move from vowel to vowel); a person keeps their own pitch. Nothing is downloaded, and nobody says a word more.
//
// street-audio.js calls update() with everyone about; a change of state (peds.js) is what makes someone call out.
// listener.isWoman(id) says whose voice it is (roam.js).

const EARSHOT = 45; // m
const AGAIN = 6; // s before the same person calls out again
const SCARED = { cower: 1, call: 2, dodge: 3 }; // peds.js: how someone alarmed reacts
const HANDS_UP = 1; // peds.js: standing with the hands raised

/** Vowels as a grown man's resonances, Hz. A woman's lie a sixth higher. */
const VOWEL = { a: [760, 1220, 2550], e: [540, 1800, 2520], i: [310, 2200, 2950], o: [560, 880, 2430], u: [330, 900, 2280], uh: [630, 1190, 2400] };

/** length s; pitch: [share of the length, times the voice's own]; mouth: [share, vowel]; breath 0 to 1; voiced: false for breath alone; h: seconds of breath before the voice. */
export const CALLS = Object.freeze({
  gasp: { length: 0.34, voiced: false, breath: 1, pitch: [[0, 1]], mouth: [[0, 'uh'], [1, 'e']], rise: 0.6 },
  yelp: { length: 0.24, breath: 0.16, pitch: [[0, 0.96], [0.35, 1.3], [1, 1.02]], mouth: [[0, 'uh'], [0.4, 'a'], [1, 'a']] },
  cry: { length: 0.68, breath: 0.2, pitch: [[0, 1], [0.18, 1.36], [0.55, 1.28], [1, 0.86]], mouth: [[0, 'uh'], [0.2, 'a'], [1, 'uh']], rough: 0.5 },
  whoa: { length: 0.52, breath: 0.12, pitch: [[0, 0.82], [0.35, 1.12], [1, 0.72]], mouth: [[0, 'u'], [0.3, 'o'], [0.65, 'a'], [1, 'o']] },
  hey: { length: 0.42, breath: 0.14, h: 0.06, pitch: [[0, 0.95], [0.4, 1.16], [1, 0.86]], mouth: [[0, 'e'], [0.55, 'e'], [1, 'i']] },
  ow: { length: 0.44, breath: 0.2, pitch: [[0, 1.12], [0.25, 1.18], [1, 0.7]], mouth: [[0, 'a'], [0.45, 'a'], [1, 'u']], rough: 0.35 },
});

/** The value of a [share, value] line at `x`. */
function along(points, x, read = (v) => v) {
  for (let i = 1; i < points.length; i++) {
    const [x1, b] = points[i], [x0, a] = points[i - 1];
    if (x <= x1) { const k = (x - x0) / (x1 - x0 || 1), s = k * k * (3 - 2 * k); return read(a) + (read(b) - read(a)) * s; }
  }
  return read(points.at(-1)[1]);
}

/** One call as samples from -1 to 1. */
export function callSamples(name, female, rate) {
  const c = CALLS[name], n = Math.round((c.length + 0.05) * rate), out = new Float32Array(n), size = female ? 1.17 : 1, base = female ? 330 : 196;
  let seed = 7919 + name.length * 131 + name.charCodeAt(0) * 17 + (female ? 1 : 0), phase = 0, soft = 0, wander = 0, peak = 0;
  const noise = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >> 17; seed ^= seed << 5; seed >>>= 0; return seed / 2147483648 - 1; };
  const mouth = [0, 1, 2, 3].map(() => ({ k: 0, r2: 0, g: 0, y1: 0, y2: 0 })), share = [1, 0.85, 0.8, 0.55], width = [95, 120, 170, 260];
  let hz = base;
  for (let i = 0; i < n; i++) {
    const t = i / rate, x = Math.min(1, t / c.length);
    if (i % 48 === 0) {
      wander = wander * 0.8 + noise() * 0.012;
      hz = base * along(c.pitch, x) * (1 + wander + 0.012 * Math.sin(38 * t));
      for (let f = 0; f < 4; f++) {
        const at = (f === 3 ? 3500 : along(c.mouth, x, (v) => VOWEL[v][f])) * size, r = Math.exp(-Math.PI * width[f] * (c.voiced === false ? 2.2 : 1) / rate);
        const m = mouth[f];
        m.k = 2 * r * Math.cos(2 * Math.PI * at / rate); m.r2 = r * r; m.g = (1 - r) * share[f];
      }
    }
    phase += hz / rate;
    if (phase >= 1) phase -= 1;
    // The folds open slowly and shut at once; a frightened voice is pressed, so little of the top is lost.
    const open = phase < 0.52 ? Math.sin(Math.PI * phase / 1.04) ** 2 : phase < 0.6 ? Math.cos(Math.PI * (phase - 0.52) / 0.16) ** 2 : 0, w = noise();
    const pulse = (open - soft) * 6;
    soft = open;
    const throat = c.voiced === false || t < (c.h ?? 0) ? 0 : pulse * rate / 48000 * (1 - (c.rough ?? 0) * 0.5 * (phase < 0.3 ? 0 : Math.abs(w)));
    const source = throat * 4 + w * (t < (c.h ?? 0) ? 0.7 : c.breath * (0.3 + open));
    let sum = 0;
    for (const m of mouth) { const y = source + m.k * m.y1 - m.r2 * m.y2; m.y2 = m.y1; m.y1 = y; sum += y * m.g; }
    const rise = c.rise ? Math.min(1, x / c.rise) ** 1.5 * Math.min(1, (1 - x) / 0.12) : Math.min(1, t / 0.022) * Math.min(1, (1 - x) / 0.3) ** 1.2;
    out[i] = sum * Math.max(0, rise);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  for (let i = 0; i < n; i++) out[i] = Math.tanh(1.5 * out[i] / (peak || 1)) / Math.tanh(1.5);
  return out;
}

const from = (list, id, turn) => list[(Math.imul(id + 1, 2654435761) + turn * 40503 >>> 8) % list.length];

/** What a person calls out as they change from `was` to `now` ({ state, react, health }), or null. `turn` varies it. */
export function callFor(id, was, now, turn = 0) {
  if (now.state === 'down') return was.state !== 'down' && now.health > 0 ? 'ow' : null;
  if (now.state === 'flee' && was.state !== 'flee') {
    if (now.react === SCARED.dodge) return from(['whoa', 'hey', 'yelp', 'whoa'], id, turn);
    if (now.react === SCARED.cower) return from(['gasp', 'yelp', 'cry'], id, turn);
    if (now.react === SCARED.call) return 'gasp';
    return from(['cry', 'yelp', 'gasp', 'cry', 'yelp'], id, turn);
  }
  if (now.state === 'stand' && now.react === HANDS_UP && !(was.state === 'stand' && was.react === HANDS_UP)) return 'gasp';
  return null;
}

export class StreetVoices {
  /** @param {(source: object, listener: object, range: number) => object|null} place street-audio.js streetPosition */
  constructor(ctx, output, place) {
    Object.assign(this, { ctx, output, place });
    this.known = new Map(); // person id -> their state at the last look
    this.buffers = new Map();
    this.look = 0;
    this.next = 0;
    this.turn = 0;
    this.#warm();
  }

  /** Make the voices one at a time while the page has nothing else to do: no frame waits for one. */
  #warm() {
    const idle = globalThis.requestIdleCallback, names = Object.keys(CALLS).flatMap((name) => [[name, true], [name, false]]);
    const next = () => { const one = names.shift(); if (one) { this.#buffer(...one); idle(next, { timeout: 8000 }); } };
    if (idle) idle(next, { timeout: 8000 });
  }

  #buffer(name, female) {
    const key = name + (female ? 'w' : 'm');
    let buffer = this.buffers.get(key);
    if (!buffer) {
      const samples = callSamples(name, female, this.ctx.sampleRate);
      buffer = this.ctx.createBuffer(1, samples.length, this.ctx.sampleRate);
      buffer.getChannelData(0).set(samples);
      this.buffers.set(key, buffer);
    }
    return buffer;
  }

  update(listener, now) {
    const { known } = this, look = ++this.look;
    for (const p of listener.walkers ?? []) {
      if (p.child || Math.abs(p.x - listener.x) > EARSHOT || Math.abs(p.z - listener.z) > EARSHOT) continue;
      const react = p._react ?? 0, was = known.get(p.id);
      if (!was) { known.set(p.id, { state: p.state, react, look, at: -AGAIN }); continue; }
      was.look = look;
      if (was.state === p.state && was.react === react) continue;
      const name = callFor(p.id, was, { state: p.state, react, health: p.health ?? 100 }, this.turn);
      was.state = p.state; was.react = react;
      if (!name || now - was.at < AGAIN || now < this.next) continue;
      const at = this.place(p, listener, EARSHOT);
      if (!at || at.gain < 0.02) continue;
      was.at = now;
      this.turn++;
      this.next = now + 0.09; // a crowd does not call out as one
      this.call(name, p.id, at, { woman: !!listener.isWoman?.(p.id), cabin: listener.cabin, delay: name === 'ow' ? 0.03 : 0.08 + 0.3 * Math.random() });
    }
    for (const [id, was] of known) if (was.look !== look) known.delete(id);
  }

  call(name, id, at, { woman = false, cabin = false, delay = 0 } = {}) {
    const { ctx } = this, source = ctx.createBufferSource(), gain = ctx.createGain(), tone = ctx.createBiquadFilter(), pan = ctx.createStereoPanner?.();
    source.buffer = this.#buffer(name, woman);
    source.playbackRate.value = 0.9 + 0.2 * ((Math.imul(id + 3, 40503) >>> 4) % 97) / 96; // their own pitch
    gain.gain.value = (name === 'gasp' ? 0.2 : 0.4) * at.gain * (cabin ? 0.45 : 1);
    tone.type = 'lowpass';
    tone.frequency.value = cabin ? 1300 : 9000 / (1 + (at.distance ?? 0) / 40);
    tone.Q.value = 0.4;
    source.connect(tone).connect(gain);
    if (pan) { pan.pan.value = at.pan; gain.connect(pan).connect(this.output); } else gain.connect(this.output);
    source.onended = () => { source.disconnect(); tone.disconnect(); gain.disconnect(); pan?.disconnect(); };
    source.start(ctx.currentTime + delay);
  }
}
