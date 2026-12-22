// Original synthesized club grooves for the three fictional night venues.
// Lookahead-scheduled WebAudio voices locked to the caller's paused-aware clock.
// No samples, no timers, no dependencies.

const AHEAD = 0.18;        // seconds of song time scheduled ahead of `time`
const MAX_STEPS = 10;      // per update, guards against bursts after hitches
const FLOOR = 0.0001;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const clamp01 = (v) => (v > 0 ? (v < 1 ? v : 1) : 0);

function steps(entries, length = 16) {
  const out = new Array(length).fill(null);
  for (const e of entries) out[e[0]] = e.slice(1);
  return out;
}

function voicing(root, tones, lo) {
  return tones.map((t) => {
    let m = root + t;
    while (m < lo) m += 12;
    while (m >= lo + 12) m -= 12;
    return m;
  }).sort((a, b) => a - b);
}

// [chordRoot, intervals]
const STYLES = {
  rail: {
    bpm: 102, level: 0.55, swing: 1 / 6, bassLo: 31, duck: 0.72, echoBeats: 0.75,
    progs: [
      [[50, [0, 3, 7, 10]], [55, [0, 3, 7, 10]], [48, [0, 4, 7, 10]], [57, [0, 4, 7, 10]]],
      [[55, [0, 3, 7, 10]], [48, [0, 4, 7, 10]], [53, [0, 4, 7, 11]], [57, [0, 4, 7, 10]]],
      [[50, [0, 3, 7, 9]], [46, [0, 4, 7, 10]], [57, [0, 4, 7, 10]], [50, [0, 3, 7, 10]]],
    ],
    // [step, chordToneIndex, octave, lengthSteps]
    bass: [
      steps([[0, 0, 0, 3], [3, 0, 12, 1], [4, 2, 0, 2], [7, 3, 0, 1], [8, 0, 0, 2], [10, 1, 0, 2], [12, 2, 0, 2], [14, 3, 0, 1], [15, 2, 0, 1]]),
      steps([[0, 0, 0, 2], [2, 0, 12, 1], [3, 0, 0, 1], [6, 2, 0, 1], [8, 0, 0, 2], [10, 3, 0, 1], [11, 0, 12, 1], [14, 2, 0, 2]]),
      steps([[0, 0, 0, 4], [6, 2, 0, 1], [8, 0, 0, 3], [11, 3, 0, 1], [12, 2, 0, 2], [14, 1, 0, 2]]),
    ],
    chops: [[2, 6, 10, 14], [2, 6, 7, 10, 14], [6, 14]],
    // [step, semitones from D4, lengthSteps] across two bars
    hooks: [
      steps([[0, 7, 2], [2, 10, 1], [3, 12, 2], [6, 10, 1], [7, 7, 2], [10, 5, 1], [11, 3, 1], [12, 5, 3],
        [16, 7, 1], [18, 6, 1], [19, 5, 2], [22, 3, 2], [24, 0, 6]], 32),
      steps([[0, 10, 2], [2, 12, 1], [3, 14, 2], [6, 12, 2], [8, 10, 1], [10, 7, 2], [12, 3, 3],
        [16, 11, 2], [18, 7, 1], [19, 5, 2], [22, 2, 2], [24, 7, 4], [28, 11, 2], [30, 14, 2]], 32),
    ],
    leadRoot: 62,
  },
  glow: {
    bpm: 122, level: 0.5, swing: 0, bassLo: 28, duck: 0.3, echoBeats: 0.75,
    progs: [
      [[45, [0, 3, 7, 10]], [41, [0, 4, 7, 11]], [48, [0, 4, 7, 11]], [43, [0, 4, 7, 9]]],
      [[41, [0, 4, 7, 11]], [43, [0, 4, 7, 10]], [40, [0, 3, 7, 10]], [45, [0, 3, 7, 10]]],
      [[50, [0, 3, 7, 10]], [45, [0, 3, 7, 10]], [41, [0, 4, 7, 11]], [40, [0, 4, 7, 10]]],
    ],
    bass: [
      steps([[0, 0, 0, 1], [2, 0, 12, 1], [4, 0, 0, 1], [6, 0, 12, 1], [8, 0, 0, 1], [10, 0, 12, 1], [12, 0, 0, 1], [14, 2, 0, 1]]),
      steps([1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15].map((s) => [s, 0, s === 7 || s === 15 ? 12 : 0, 1])),
      steps([[0, 0, 0, 2], [3, 0, 12, 1], [6, 0, 0, 1], [8, 2, 0, 2], [10, 0, 0, 1], [11, 0, 12, 1], [14, 3, 0, 2]]),
    ],
    hooks: [
      steps([[0, 7, 3], [3, 5, 1], [4, 3, 2], [6, 0, 2], [8, 3, 2], [10, 5, 2], [12, 7, 4],
        [16, 8, 3], [19, 7, 2], [22, 3, 2], [24, 0, 5], [30, 2, 2]], 32),
      steps([[0, 10, 2], [2, 7, 2], [4, 14, 4], [8, 12, 2], [10, 10, 2], [12, 7, 4],
        [16, 10, 3], [19, 7, 1], [20, 5, 2], [22, 7, 2], [24, 2, 4], [28, 5, 2], [30, 7, 2]], 32),
    ],
    arp: [0, 1, 2, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 2],
    leadRoot: 69,
  },
};
STYLES.gilt = {
  ...STYLES.rail, bpm: 112, level: 0.54, swing: 1 / 8,
  progs: [
    [[48, [0, 4, 7, 10]], [55, [0, 3, 7, 10]], [53, [0, 4, 7, 11]], [50, [0, 3, 7, 10]]],
    [[53, [0, 4, 7, 10]], [50, [0, 3, 7, 10]], [48, [0, 4, 7, 11]], [55, [0, 3, 7, 10]]],
  ],
  hooks: STYLES.glow.hooks,
  leadRoot: 64,
};

export function createNightScore(context, destination, key) {
  const ctx = context;
  const style = STYLES[key] || STYLES.rail;
  const isGlow = style === STYLES.glow;
  const beatDur = 60 / style.bpm;
  const stepDur = beatDur / 4;

  // ---- persistent graph: epoch(dry|wet) -> bus -> comp -> destination
  const bus = ctx.createGain();
  bus.gain.value = 0;
  const comp = typeof ctx.createDynamicsCompressor === 'function' ? ctx.createDynamicsCompressor() : null;
  if (comp) {
    comp.threshold?.setValueAtTime?.(-14, ctx.currentTime);
    comp.ratio?.setValueAtTime?.(3, ctx.currentTime);
    bus.connect(comp); comp.connect(destination);
  } else bus.connect(destination);

  const echoIn = ctx.createGain();
  echoIn.gain.value = isGlow ? 0.42 : 0.3;
  const delay = ctx.createDelay(2);
  delay.delayTime.value = beatDur * style.echoBeats;
  const echoTone = ctx.createBiquadFilter();
  echoTone.type = 'lowpass';
  echoTone.frequency.value = isGlow ? 3200 : 2200;
  const feedback = ctx.createGain();
  feedback.gain.value = isGlow ? 0.38 : 0.28;
  echoIn.connect(delay); delay.connect(echoTone); echoTone.connect(feedback); feedback.connect(delay); echoTone.connect(bus);

  // one second of deterministic noise per room instance
  const rate = ctx.sampleRate || 44100;
  const noise = ctx.createBuffer(1, rate, rate);
  const data = noise.getChannelData(0);
  let seed = 0x2f6b1d;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    data[i] = seed / 2147483648 - 1;
  }

  let ep = newEpoch();
  const retired = [];
  let disposed = false, synced = false;
  let next = 0, lastTime = 0, lastNow = 0, lastLevel = -1, scheduledUntil = 0, tipUntil = 0, noiseSeed = 0;
  let track = 0;

  function newEpoch() {
    const dry = ctx.createGain(), wet = ctx.createGain(), pad = ctx.createGain();
    dry.connect(bus); wet.connect(echoIn); pad.connect(dry);
    return { dry, wet, pad };
  }
  function cut(e) { for (const n of [e.dry, e.wet, e.pad]) { try { n.disconnect(); } catch { /* already gone */ } } }
  function retire(now) {
    ep.dry.gain.setTargetAtTime(0, now, 0.02);
    ep.wet.gain.setTargetAtTime(0, now, 0.02);
    retired.push({ e: ep, until: now + 0.3 });
    ep = newEpoch();
  }

  // ---- voice helpers
  function amp(t, peak, attack, hold, release) {
    const g = ctx.createGain(), p = g.gain;
    p.setValueAtTime(FLOOR, t);
    p.linearRampToValueAtTime(peak, t + attack);
    if (hold > 0) p.setValueAtTime(peak, t + attack + hold);
    p.exponentialRampToValueAtTime(FLOOR, t + attack + hold + release);
    return [g, t + attack + hold + release + 0.02];
  }
  function route(node, wet, dest) {
    node.connect(dest || ep.dry);
    if (wet) node.connect(ep.wet);
  }
  function filter(type, f, q, t) {
    const b = ctx.createBiquadFilter();
    b.type = type; b.Q.value = q;
    b.frequency.setValueAtTime(f, t);
    return b;
  }
  function note(t, midi, dur, o) {
    const a = o.a ?? 0.005;
    const f = filter(o.ft || 'lowpass', o.cut, o.q ?? 0.8, t);
    if (o.cutTo) f.frequency.exponentialRampToValueAtTime(o.cutTo, t + (o.cutT || dur));
    const [g, end] = amp(t, o.peak, a, Math.max(0, dur - a), o.r ?? 0.08);
    f.connect(g);
    let lfo = null, depth = null;
    if (o.vib && dur > 0.2) {
      lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.setValueAtTime(o.vib, t);
      depth = ctx.createGain();
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(o.vibDepth || 18, t + Math.min(dur, 0.35));
      lfo.connect(depth); lfo.start(t); lfo.stop(end);
    }
    const target = hz(midi);
    for (const d of o.det || [0]) {
      const v = ctx.createOscillator();
      v.type = o.type;
      if (o.scoop) {
        v.frequency.setValueAtTime(target * 0.944, t);
        v.frequency.exponentialRampToValueAtTime(target, t + o.scoop);
      } else v.frequency.setValueAtTime(target, t);
      if (d) v.detune.setValueAtTime(d, t);
      if (depth) depth.connect(v.detune);
      v.connect(f); v.start(t); v.stop(end);
    }
    route(g, o.wet, o.dest);
  }
  function hiss(t, peak, type, freq, q, decay, o = {}) {
    const s = ctx.createBufferSource();
    s.buffer = noise; s.loop = true;
    const f = filter(type, freq, q, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + (o.toT || decay));
    let g, end;
    if (o.clap) {
      g = ctx.createGain(); const p = g.gain;
      p.setValueAtTime(peak, t); p.exponentialRampToValueAtTime(peak * 0.15, t + 0.009);
      p.setValueAtTime(peak, t + 0.011); p.exponentialRampToValueAtTime(peak * 0.15, t + 0.02);
      p.setValueAtTime(peak * 0.9, t + 0.022); p.exponentialRampToValueAtTime(FLOOR, t + decay);
      end = t + decay + 0.02;
    } else [g, end] = amp(t, peak, o.a ?? 0.001, o.hold ?? 0, decay);
    s.connect(f); f.connect(g); route(g, o.wet);
    noiseSeed = (noiseSeed + 1) % 7;
    s.start(t, noiseSeed * 0.131); s.stop(end);
  }
  function kick(t, peak, f0) {
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(47, t + 0.11);
    const [g, end] = amp(t, peak, 0.002, 0.04, 0.34);
    o.connect(g); g.connect(ep.dry); o.start(t); o.stop(end);
    const c = ctx.createOscillator(); c.type = 'triangle';
    c.frequency.setValueAtTime(1500, t);
    c.frequency.exponentialRampToValueAtTime(200, t + 0.02);
    const [cg, ce] = amp(t, peak * 0.22, 0.001, 0, 0.028);
    c.connect(cg); cg.connect(ep.dry); c.start(t); c.stop(ce);
    const d = ep.pad.gain;
    d.setValueAtTime(style.duck, t);
    d.setTargetAtTime(1, t + 0.03, beatDur * 0.18);
  }
  function snare(t, peak) {
    hiss(t, peak, 'bandpass', 1900, 0.7, 0.17, { wet: peak > 0.3 && !isGlow });
    note(t, 52, 0.02, { type: 'triangle', peak: peak * 0.5, cut: 900, r: 0.07 });
  }
  function chord(t, root, tones, lo, dur, o) {
    for (const m of voicing(root, tones, lo)) note(t, m, dur, o);
  }

  // ---- The Velvet Rail: warm electroswing / brass funk
  function railStep(st, pb, t, tr, ch) {
    const drop = pb === 15 && st >= 8;
    const build = pb >= 12;
    if (st % 4 === 0 && !drop) kick(t, 0.95, 118);
    if (st === 4 || st === 12) snare(t, 0.42);
    else if (tr !== 2 && !build && (st === 7 || st === 15)) snare(t, 0.07);
    if (build) {
      const every = pb < 14 ? 4 : pb < 15 ? 2 : 1;
      if (st % every === 0) snare(t, 0.08 + 0.22 * ((pb - 12) * 16 + st) / 64);
    }
    // ding-ding-a-ding ride plus brushed closed hats
    if (st === 0 || st === 4 || st === 8 || st === 12 || st === 6 || st === 14) {
      hiss(t, st % 4 === 2 ? 0.07 : 0.1, 'bandpass', 6800, 1.4, 0.26);
    }
    if (st % 4 === 2 || (tr === 1 && st % 2)) hiss(t, 0.05, 'highpass', 8000, 0.7, 0.04);
    if ((pb === 0 || pb === 8) && st === 0) hiss(t, 0.16, 'highpass', 5200, 0.6, 1.4, { wet: true });

    const b = style.bass[tr][st];
    if (b && !drop) {
      const m = ((ch[0] - style.bassLo) % 12 + 12) % 12 + style.bassLo + ch[1][b[0]] + b[1];
      note(t, m, b[2] * stepDur * 0.8, { type: 'sawtooth', peak: 0.2, cut: 1300, cutTo: 380, cutT: 0.18, q: 2.2, r: 0.06 });
    }
    if (st === 0) chord(t, ch[0], ch[1].slice(1), 53, beatDur * 3.8, { type: 'triangle', peak: 0.035, a: 0.12, r: 0.4, cut: 1400, dest: ep.pad });
    if (style.chops[tr].includes(st) && !drop) {
      chord(t, ch[0], ch[1], 60, stepDur * 0.7, { type: 'square', peak: 0.024, cut: 2300, cutTo: 900, r: 0.05, q: 1.2 });
    }
    if (pb >= 4 && pb < 12) {
      const cb = pb % 4;
      const h = style.hooks[cb < 2 ? 0 : 1][(cb % 2) * 16 + st];
      if (h) {
        const dur = h[1] * stepDur;
        note(t, style.leadRoot + h[0], dur, {
          type: 'sawtooth', det: [-6, 7], peak: 0.06, a: 0.02, r: 0.1, cut: 700, cutTo: 2600, cutT: 0.07, q: 1.6,
          scoop: h[1] >= 2 ? 0.05 : 0, vib: h[1] >= 3 ? 5.6 : 0, vibDepth: 22, wet: true,
        });
      }
    }
    if (build && (st === 0 || st === 3 || st === 6) && !(pb === 15 && st === 0)) {
      chord(t, ch[0], ch[1], 62, stepDur * 1.4, { type: 'sawtooth', det: [-5, 5], peak: 0.03, a: 0.012, cut: 900, cutTo: 2800, cutT: 0.06, r: 0.08, wet: true });
    }
  }

  // ---- Afterglow: melodic synthwave dance
  function glowStep(st, pb, t, tr, ch) {
    const drop = pb === 15 && st >= 8;
    const build = pb >= 12;
    if (st % 4 === 0 && !drop) kick(t, 1, 165);
    if (st === 4 || st === 12) hiss(t, 0.36, 'bandpass', 1350, 0.9, 0.2, { clap: true, wet: true });
    if (build) {
      const every = pb < 14 ? 4 : pb < 15 ? 2 : 1;
      if (st % every === 0) snare(t, 0.06 + 0.2 * ((pb - 12) * 16 + st) / 64);
    }
    if (st % 4 === 2) hiss(t, 0.1, 'highpass', 7600, 0.8, 0.13);
    else hiss(t, st % 2 ? 0.035 : 0.05, 'highpass', 9000, 0.7, 0.03);
    if (pb === 12 && st === 0) hiss(t, 0.12, 'bandpass', 400, 1.8, 0.25, { a: beatDur * 15, to: 7000, toT: beatDur * 15.5, wet: true });
    if ((pb === 0 || pb === 4) && st === 0) hiss(t, 0.15, 'highpass', 5600, 0.6, 1.6, { wet: true });

    const b = style.bass[tr][st];
    if (b && !drop) {
      const m = ((ch[0] - style.bassLo) % 12 + 12) % 12 + style.bassLo + ch[1][b[0]] + b[1];
      note(t, m, b[2] * stepDur * 0.85, { type: 'sawtooth', det: [0, 8], peak: 0.13, cut: 1600, cutTo: 260, cutT: 0.14, q: 3, r: 0.04 });
    }
    if (st === 0) chord(t, ch[0], ch[1], 57, beatDur * 3.9, { type: 'sawtooth', det: [-9, 9], peak: 0.022, a: 0.25, r: 0.45, cut: 1700, q: 0.6, dest: ep.pad });
    if ((pb >= 4 || tr === 2) && !drop) {
      const tones = voicing(ch[0], ch[1], 69);
      note(t, tones[style.arp[st]], stepDur * 0.5, { type: 'square', peak: 0.028, cut: 3400, cutTo: 700, cutT: 0.1, r: 0.05, wet: true });
    }
    if (tr < 2 && pb >= 4 && pb < 12) {
      const cb = pb % 4;
      const h = style.hooks[cb < 2 ? 0 : 1][(cb % 2) * 16 + st];
      if (h) {
        note(t, style.leadRoot + h[0] + (tr === 1 ? 12 : 0), h[1] * stepDur, {
          type: 'sawtooth', det: [-7, 7], peak: 0.045, a: 0.01, r: 0.16, cut: 3000, cutTo: 1500, cutT: 0.3, q: 1.4,
          vib: h[1] >= 3 ? 6 : 0, vibDepth: 14, wet: true,
        });
      }
    }
  }

  function playStep(s, at) {
    const st = s % 16, bar = Math.floor(s / 16), pb = bar % 16;
    const sw = style.swing * beatDur * (st % 4 === 2 ? 1 : st % 2 ? 0.5 : 0);
    const ch = style.progs[track][bar % 4];
    (isGlow ? glowStep : railStep)(st, pb, at + sw, track, ch);
  }

  function songTimeNow(now) { return lastTime + (now - lastNow); }

  return {
    update(time, mix = 0, trackIndex = 0) {
      if (disposed) return;
      const t = Number.isFinite(time) && time > 0 ? time : 0;
      const m = clamp01(mix);
      const now = ctx.currentTime;
      track = Math.min(2, Math.max(0, Math.floor(trackIndex) || 0));
      for (let i = retired.length - 1; i >= 0; i--) {
        if (retired[i].until <= now) { cut(retired[i].e); retired.splice(i, 1); }
      }
      const level = m * style.level;
      if (Math.abs(level - lastLevel) > 0.002) {
        bus.gain.setTargetAtTime(level, now, 0.06);
        lastLevel = level;
      }
      const running = !ctx.state || ctx.state === 'running';
      if (!running || m <= 0.001) { synced = false; lastTime = t; lastNow = now; return; }
      if (!synced || t < lastTime - 0.03 || t > lastTime + 0.6) {
        if (scheduledUntil > now) retire(now);
        next = Math.ceil(t / stepDur - 1e-6);
        synced = true;
      }
      lastTime = t; lastNow = now;
      for (let n = 0; n < MAX_STEPS && next * stepDur < t + AHEAD; n++, next++) {
        const songAt = next * stepDur;
        if (songAt < t - 0.03) continue; // late after a hitch: skip, never cram
        const at = now + Math.max(0, songAt - t);
        playStep(next, at);
        scheduledUntil = Math.max(scheduledUntil, at + stepDur);
      }
      if (next * stepDur < t - 0.03) next = Math.ceil(t / stepDur - 1e-6);
    },

    tip() {
      if (disposed) return false;
      if (ctx.state && ctx.state !== 'running') return false;
      const now = ctx.currentTime;
      if (now < tipUntil) return false;
      let at = now + 0.01;
      if (synced) {
        const tau = songTimeNow(now);
        const q = Math.ceil((tau + 0.015) / stepDur) * stepDur;
        at = now + Math.max(0.01, q - tau);
      }
      const half = stepDur / 2;
      if (isGlow) {
        [69, 72, 76, 79, 81, 84, 88].forEach((m, i) => {
          const last = i === 6;
          note(at + i * half * 0.75, m, last ? 0.5 : half, { type: 'triangle', peak: last ? 0.07 : 0.05, cut: 6000, r: last ? 0.5 : 0.12, wet: true });
          note(at + i * half * 0.75, m + 12, 0.03, { type: 'sine', peak: 0.03, cut: 8000, r: 0.25, wet: true });
        });
        hiss(at, 0.08, 'highpass', 8500, 0.6, 0.7, { a: 0.05, wet: true });
      } else {
        [62, 65, 69, 74].forEach((m, i) => {
          const last = i === 3;
          note(at + i * half, m, last ? 0.42 : half * 0.8, {
            type: 'sawtooth', det: [-6, 6], peak: last ? 0.08 : 0.06, a: 0.012, r: last ? 0.2 : 0.05,
            cut: 900, cutTo: 3200, cutT: 0.06, q: 1.4, vib: last ? 6.2 : 0, vibDepth: 30, scoop: last ? 0.06 : 0, wet: true,
          });
        });
        hiss(at + 3 * half, 0.14, 'bandpass', 7000, 1.2, 0.6, { wet: true });
        snare(at, 0.25);
      }
      tipUntil = at + 0.35;
      return true;
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      try {
        bus.gain.cancelScheduledValues?.(ctx.currentTime);
        bus.gain.setValueAtTime(0, ctx.currentTime);
      } catch { /* closed context */ }
      for (const r of retired) cut(r.e);
      retired.length = 0;
      cut(ep);
      for (const n of [echoIn, delay, echoTone, feedback, bus, comp]) {
        if (!n) continue;
        try { n.disconnect(); } catch { /* already gone */ }
      }
    },
  };
}
