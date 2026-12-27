// What the five live stations (radio-dial.js) play. Every song is written by the rules below from its own seed, so
// nothing is downloaded and nothing is anybody else's.
import { LIVE, SIGN, onAir, schedule } from './radio-dial.js';
import { seeded } from './radio-synth.js';

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], BLUES = [0, 3, 5, 7, 10], PENTA = [0, 2, 4, 7, 9];
const TRIAD = { M: [0, 4, 7], m: [0, 3, 7], M7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], m9: [0, 3, 7, 10, 14], M9: [0, 4, 7, 11, 14], 13: [0, 4, 10, 14, 21] };
const mod = (v, n) => ((v % n) + n) % n;

/** Collects a song's notes. Beats are counted from the start; off-beats can lean back (`swing`). */
class Score {
  constructor(bpm, r, { swing = 0, grid = 0.5, loose = 0.004 } = {}) {
    Object.assign(this, { beat: 60 / bpm, r, swing, grid, loose, events: [], end: 0 });
  }

  add(name, beat, midi, beats, gain, { pan = 0, wet = 0.1, echo = 0, pump = false, late = 0 } = {}) {
    const { grid, swing } = this, step = Math.round(beat / grid);
    const lean = swing && Math.abs(beat - step * grid) < 1e-6 && step % 2 ? swing * grid : 0;
    const t = Math.max(0, (beat + lean) * this.beat + late + (this.r() - 0.5) * 2 * this.loose);
    this.events.push({ t, name, midi: Math.round(midi), dur: beats * this.beat, gain: gain * (0.94 + 0.12 * this.r()), pan, wet, echo, pump });
    this.end = Math.max(this.end, (beat + beats) * this.beat);
  }
}

const pick = (r, list) => list[Math.floor(r() * list.length)];

/** `[root, quality]` pairs, one per bar, over a key. */
const chords = (key, list) => list.map(([root, q]) => ({ root: key + root, tones: TRIAD[q].map((v) => key + root + v) }));

/** The chord's notes in the octave around `centre`, moving as little as possible from the last ones. */
function voicing(chord, centre, count = 3) {
  const out = [];
  for (const tone of chord.tones) {
    const v = centre + mod(tone - centre + 6, 12) - 6;
    if (!out.includes(v)) out.push(v);
  }
  return out.sort((a, b) => a - b).slice(-Math.max(count, 3)).slice(0, count);
}

const nearest = (v, tones) => {
  let best = v, far = 99;
  for (const t of tones) for (let o = -5; o <= 5; o++) {
    const d = Math.abs(t + 12 * o - v);
    if (d < far) { far = d; best = t + 12 * o; }
  }
  return best;
};

/**
 * A tune over `bars` chords: two short ideas, asked and answered (A B A C). Strong beats sit on the chord,
 * the notes between walk the scale, and each half comes to rest.
 * @returns {{bar: number, beat: number, beats: number, midi: number}[]}
 */
function tune(r, { bars, key, scale, low, high, rhythms, beats, rest = 0.1, leap = 0.2 }) {
  const steps = [];
  for (let m = low; m <= high; m++) if (scale.includes(mod(m - key, 12))) steps.push(m);
  const ideas = [0, 1].map(() => ({ rhythm: pick(r, rhythms), moves: Array.from({ length: 16 }, () => (r() < leap ? pick(r, [-3, -2, 2, 3]) : pick(r, [-1, -1, 1, 1, 0]))) }));
  const order = [0, 1, 0, 1];
  const starts = [Math.floor(steps.length * (0.35 + 0.25 * r())), Math.floor(steps.length * (0.45 + 0.3 * r()))];
  const out = [];
  let at = starts[0];
  bars.forEach((chord, bar) => {
    const last = bar % 4 === 3, idea = ideas[order[bar % 4]];
    if (bar % 4 < 2) at = starts[bar % 2] + (bar >= 4 && bar % 8 >= 4 ? 1 : 0);
    const rhythm = last ? [[0, beats * 0.5], [beats * 0.5, beats * 0.4]] : idea.rhythm;
    rhythm.forEach(([beat, long], i) => {
      if (!last && i && r() < rest) return;
      at = Math.max(0, Math.min(steps.length - 1, at + (i || last ? idea.moves[i] : 0)));
      let midi = steps[at];
      const strong = beat % (beats / 2) === 0 || long >= beats / 2;
      if (strong) midi = nearest(midi, bar === bars.length - 1 && i ? [chord.root] : chord.tones.slice(0, 3));
      while (midi > high) midi -= 12;
      while (midi < low) midi += 12;
      const to = steps.findIndex((s) => s >= midi);
      if (to >= 0) at = to;
      out.push({ bar, beat, beats: long, midi });
    });
  });
  return out;
}

const form = (list) => {
  const out = [];
  let bar = 0;
  for (const [name, bars] of list) { out.push({ name, bars, from: bar }); bar += bars; }
  return out;
};

// ---------- Bluestem Country ----------

function country(r, { bpm, key }) {
  const s = new Score(bpm, r, { swing: 0.12, loose: 0.006 });
  const verse = chords(key, pick(r, [
    [[0, 'M'], [0, 'M'], [5, 'M'], [0, 'M'], [0, 'M'], [9, 'm'], [7, 'M'], [7, '7']],
    [[0, 'M'], [5, 'M'], [0, 'M'], [7, 'M'], [0, 'M'], [5, 'M'], [7, '7'], [0, 'M']],
    [[0, 'M'], [4, 'm'], [5, 'M'], [0, 'M'], [2, 'm'], [5, 'M'], [7, 'M'], [7, '7']],
  ]));
  const chorus = chords(key, pick(r, [
    [[5, 'M'], [5, 'M'], [0, 'M'], [0, 'M'], [5, 'M'], [7, 'M'], [0, 'M'], [0, 'M']],
    [[0, 'M'], [7, 'M'], [9, 'm'], [5, 'M'], [0, 'M'], [7, '7'], [5, 'M'], [0, 'M']],
  ]));
  const rhythms = [[[0, 1], [1, 0.5], [1.5, 0.5], [2, 1.5], [3.5, 0.5]], [[0, 1.5], [1.5, 0.5], [2, 1], [3, 1]], [[0, 0.5], [0.5, 0.5], [1, 1], [2, 2]]];
  const said = { key, scale: MAJOR, low: 62, high: 79, rhythms, beats: 4 };
  const themes = { verse: tune(r, { ...said, bars: verse, rest: 0.18 }), chorus: tune(r, { ...said, bars: chorus, low: 66, high: 83 }), solo: tune(r, { ...said, scale: PENTA, bars: verse, leap: 0.35, rhythms: [[[0, 0.5], [0.5, 0.5], [1, 0.5], [1.5, 0.5], [2, 0.5], [2.5, 0.5], [3, 1]], [[0, 0.5], [0.5, 0.5], [1, 1], [2, 0.5], [2.5, 0.5], [3, 0.5], [3.5, 0.5]]] }) };
  const parts = form([['intro', 4], ['verse', 8], ['chorus', 8], ['verse', 8], ['chorus', 8], ['solo', 8], ['chorus', 8], ['end', 2]]);
  const roll = [2, 1, 0, 2, 1, 0, 2, 1];
  for (const p of parts) {
    const bars = p.name === 'chorus' ? chorus : verse, full = p.name === 'chorus' || p.name === 'solo';
    for (let b = 0; b < p.bars; b++) {
      const o = (p.from + b) * 4, chord = p.name === 'end' ? chords(key, [[0, 'M']])[0] : bars[p.name === 'intro' ? 4 + b : b % 8];
      const low = 36 + mod(chord.root - 36, 12), strum = voicing(chord, 60, 3);
      if (p.name === 'end' && b) {
        s.add('upright', o, low, 3, 0.55);
        [low + 12, ...strum, strum[0] + 12].forEach((m, i) => s.add('acoustic', o, m, 3.5, 0.3, { late: i * 0.03, pan: -0.2, wet: 0.2 }));
        break;
      }
      s.add('upright', o, low, 1.6, 0.62, { wet: 0.03 });
      s.add('upright', o + 2, low + (low > 43 ? -5 : 7), 1.4, 0.56, { wet: 0.03 });
      if (b % 4 === 3 && p.name !== 'intro') s.add('upright', o + 3, low + 4, 0.8, 0.42, { wet: 0.03 });
      for (const q of [1, 3]) strum.forEach((m, i) => s.add('acoustic', o + q, m, 0.7, 0.24, { late: i * 0.009, pan: -0.35 }));
      if (p.name !== 'intro') for (const q of [1.5, 2.5, 3.5]) strum.slice(1).forEach((m, i) => s.add('acoustic', o + q, m, 0.35, 0.12, { late: i * 0.006, pan: -0.35 }));
      s.add('acoustic', o, low + 12, 0.9, 0.3, { pan: -0.35 });
      if (full) {
        const tones = voicing(chord, 67, 3);
        for (let q = 0; q < 8; q++) s.add('banjo', o + q / 2, tones[roll[q]] + (q === 7 ? 12 : 0), 0.4, q % 4 ? 0.12 : 0.17, { pan: 0.45 });
      }
      if (p.name !== 'intro' || b > 1) {
        s.add('kick', o, 0, 0.2, full ? 0.5 : 0.36, { wet: 0.02 });
        s.add('kick', o + 2, 0, 0.2, full ? 0.44 : 0.3, { wet: 0.02 });
        for (let q = 0; q < 16; q++) s.add('brush', o + q / 4, q % 3, 0.1, q % 8 === 4 ? 0.42 : q % 2 ? 0.07 : 0.13, { pan: 0.12 });
        if (full) for (const q of [1, 3]) s.add('snare', o + q, b % 2, 0.1, 0.26, { wet: 0.12 });
      }
    }
    const lead = p.name === 'solo' ? themes.solo : p.name === 'chorus' ? themes.chorus : p.name === 'verse' ? themes.verse : null;
    const voice = p.name === 'solo' ? 'banjo' : p.name === 'chorus' ? 'steel' : 'acoustic';
    for (const n of lead ?? []) {
      const o = (p.from + n.bar) * 4 + n.beat;
      s.add(voice, o, n.midi, n.beats * 0.95, voice === 'steel' ? 0.25 : 0.42, { pan: voice === 'acoustic' ? 0.2 : 0.1, wet: 0.24 });
    }
  }
  return s;
}

// ---------- Low Beam ----------

function lowbeam(r, { bpm, key }) {
  const s = new Score(bpm, r, { loose: 0.001 });
  const a = chords(key, pick(r, [[[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M']], [[0, 'm'], [0, 'm'], [8, 'M'], [10, 'M']], [[0, 'm'], [5, 'm'], [8, 'M'], [10, 'M']]]));
  const b = chords(key, pick(r, [[[8, 'M'], [10, 'M'], [0, 'm'], [3, 'M']], [[5, 'm'], [8, 'M'], [0, 'm'], [10, 'M']]]));
  const rhythms = [[[0, 1.5], [1.5, 1], [2.5, 1.5]], [[0, 0.75], [0.75, 0.75], [1.5, 0.5], [2, 2]], [[0, 2], [2, 1], [3, 1]]];
  const said = { key, scale: MINOR, rhythms, beats: 4, rest: 0.05 };
  const long = (list) => [...list, ...list];
  const themes = { b: tune(r, { ...said, bars: long(b), low: 67, high: 84 }), a: tune(r, { ...said, bars: long(a), low: 60, high: 76, rest: 0.25 }) };
  const up = pick(r, [[0, 1, 2, 3, 2, 1, 2, 3], [0, 2, 1, 3, 0, 2, 1, 3], [0, 1, 2, 1, 3, 2, 1, 2]]);
  const parts = form([['intro', 8], ['a', 8], ['b', 8], ['a', 8], ['b', 8], ['break', 4], ['b', 8], ['end', 4]]);
  for (const p of parts) {
    const list = p.name === 'b' ? b : a, drums = !['intro', 'break', 'end'].includes(p.name);
    for (let i = 0; i < p.bars; i++) {
      const o = (p.from + i) * 4, chord = list[i % 4], low = 33 + mod(chord.root - 33, 12), tones = voicing(chord, 62, 3);
      tones.forEach((m, k) => {
        s.add('pad', o, m, 3.9, 0.15, { pan: -0.7, wet: 0.35, pump: true });
        s.add('padRight', o, m + (k ? 0 : 12), 3.9, 0.15, { pan: 0.7, wet: 0.35, pump: true });
      });
      if (p.name !== 'intro' || i > 3) for (let q = 0; q < 8; q++) s.add('pulse', o + q / 2, low + (q % 4 === 3 && p.name === 'b' ? 12 : 0), 0.42, 0.5, { wet: 0.02, pump: true });
      const notes = [...tones, tones[0] + 12];
      if (p.name !== 'end') for (let q = 0; q < 16; q++) s.add('arp', o + q / 4, notes[up[q % 8]] + (p.name === 'b' ? 12 : 0), 0.2, q % 4 ? 0.1 : 0.14, { pan: q % 2 ? 0.4 : -0.4, wet: 0.1, echo: 0.3 });
      if (drums) {
        for (const q of p.name === 'b' ? [0, 1, 2, 3] : [0, 2, 2.5]) s.add('kick', o + q, 0, 0.2, 0.74, { wet: 0 });
        for (const q of [1, 3]) s.add('gated', o + q, i % 2, 0.2, 0.5, { wet: 0.2 });
        for (let q = 0; q < 8; q++) s.add(q % 2 && p.name === 'b' ? 'open' : 'hat', o + q / 2, q % 3, 0.1, q % 2 ? 0.2 : 0.13, { pan: 0.2, wet: 0.03 });
        if (i === 7) [57, 57, 53, 53, 48, 48].forEach((m, k) => s.add('tom', o + 2.5 + k / 4, m - 5, 0.2, 0.5, { pan: 0.5 - k * 0.2, wet: 0.25 }));
        if (i === 0) s.add('crash', o, 0, 1, 0.34, { pan: -0.3, wet: 0.2 });
      } else if (p.name === 'break') s.add('kick', o, 0, 0.2, 0.6);
    }
    for (const n of themes[p.name] ?? []) s.add(p.name === 'b' ? 'glow' : 'vibes', (p.from + n.bar) * 4 + n.beat, n.midi, n.beats * 0.92, p.name === 'b' ? 0.27 : 0.26, { wet: 0.25, echo: 0.34 });
  }
  s.echo = s.beat * 0.75;
  s.pump = { beat: s.beat, depth: 0.5 };
  return s;
}

// ---------- Back Lot Beats ----------

function backlot(r, { bpm, key }) {
  const s = new Score(bpm, r, { swing: 0.28, grid: 0.25, loose: 0.007 });
  const loop = chords(key, pick(r, [
    [[2, 'm9'], [7, '13'], [0, 'M9'], [9, 'm7']],
    [[0, 'm9'], [5, 'm9'], [8, 'M7'], [7, '7']],
    [[5, 'M9'], [4, 'm7'], [2, 'm9'], [0, 'M9']],
    [[9, 'm9'], [2, 'm9'], [5, 'M7'], [4, '7']],
  ]));
  const minor = loop[0].root === key && loop[0].tones[1] === key + 3;
  const said = { key, scale: minor ? MINOR : MAJOR, beats: 4, rest: 0.22, leap: 0.3 };
  const line = tune(r, { ...said, bars: [...loop, ...loop], low: 67, high: 84, rhythms: [[[0.5, 0.5], [1, 0.5], [1.75, 0.75], [3, 1]], [[0, 1], [1.5, 0.5], [2, 1]], [[0.75, 0.25], [1, 1], [2.5, 0.5], [3, 0.75]]] });
  const kicks = pick(r, [[0, 1.75, 2.5], [0, 0.75, 2.5], [0, 2.25, 2.75]]), stabs = pick(r, [[[0, 1.4], [1.75, 0.5], [2.5, 1.2]], [[0, 0.9], [1.5, 0.4], [2.75, 1]], [[0, 2.4], [2.75, 0.9]]]);
  const parts = form([['intro', 4], ['a', 8], ['b', 8], ['a', 8], ['drop', 4], ['b', 8], ['end', 2]]);
  for (const p of parts) for (let i = 0; i < p.bars; i++) {
    const o = (p.from + i) * 4, chord = loop[i % 4], low = 31 + mod(chord.root - 31, 12), tones = voicing(chord, 63, 4);
    s.add('crackle', o, i % 5, 1, 0.09, { wet: 0 });
    s.add('crackle', o + 2, (i + 3) % 5, 1, 0.09, { pan: 0.3, wet: 0 });
    for (const [q, long] of stabs) tones.forEach((m, k) => s.add('keys', o + q, m, long, 0.21, { pan: (k - 1.5) * 0.18, wet: 0.16, late: k * 0.004 }));
    if (p.name === 'intro' && i < 2) continue;
    const quiet = p.name === 'drop' || p.name === 'end' || i === 7;
    if (p.name !== 'drop') for (const q of kicks) s.add('sub', o + q, low + (q > 2.6 && i % 2 ? 7 : 0), q ? 0.7 : 1.4, 0.62, { wet: 0 });
    if (!quiet || (i === 7 && p.name !== 'drop')) {
      for (const q of i === 7 ? [0] : kicks) s.add('boom', o + q, 0, 0.2, 0.72, { wet: 0.02 });
      for (const q of [1, 3]) {
        if (i === 7 && q === 3) continue;
        s.add('dusty', o + q, i % 2, 0.2, 0.56, { wet: 0.12, late: 0.008 });
        if (p.name === 'b') s.add('clap', o + q, 0, 0.2, 0.22, { wet: 0.15, late: 0.012 });
      }
      if (i % 2) s.add('dusty', o + 1.75, 1, 0.1, 0.12, { wet: 0.1 });
      for (let q = 0; q < 8; q++) s.add('hat', o + q / 2, q % 4, 0.1, q % 2 ? 0.2 : 0.28, { pan: -0.25, wet: 0.03 });
      if (i % 4 === 2) s.add('hat', o + 3.25, 2, 0.1, 0.14, { pan: -0.25 });
    }
  }
  for (const p of parts) if (p.name === 'b' || p.name === 'drop') for (const n of line) if (n.bar < p.bars) s.add(p.name === 'b' ? 'muted' : 'vibes', (p.from + n.bar) * 4 + n.beat, n.midi, n.beats * 0.9, 0.25, { pan: 0.15, wet: 0.25, echo: 0.3 });
  s.echo = s.beat * 0.75;
  return s;
}

// ---------- Gravel 104 ----------

function gravel(r, { bpm, key }) {
  const s = new Score(bpm, r, { loose: 0.005 });
  const chorus = pick(r, [[0, 10, 5, 0], [0, 8, 10, 0], [0, 3, 10, 5]]), verse = pick(r, [[0, 0, 0, 10], [0, 0, 3, 5], [0, 0, 5, 3]]);
  const riff = pick(r, [[1, 0, 1, 1, 0, 1, 1, 0], [1, 1, 0, 1, 1, 0, 1, 1], [1, 0, 0, 1, 0, 1, 1, 1]]);
  const turn = pick(r, [[3, 5], [10, 12], [5, 3]]);
  const bars = [...chorus, ...chorus].map((root) => ({ root: key + root, tones: [key + root, key + root + 7, key + root + 12] }));
  const solo = tune(r, { bars, key, scale: BLUES, low: 64, high: 83, beats: 4, rest: 0.08, leap: 0.3, rhythms: [[[0, 0.5], [0.5, 0.5], [1, 0.5], [1.5, 1], [2.5, 0.5], [3, 1]], [[0, 1.5], [1.5, 0.5], [2, 0.5], [2.5, 0.5], [3, 0.5], [3.5, 0.5]], [[0, 0.5], [0.5, 1.5], [2, 1], [3, 1]]] });
  const hook = tune(r, { bars, key, scale: BLUES, low: 62, high: 77, beats: 4, rest: 0, rhythms: [[[0, 1], [1, 0.5], [1.5, 1.5], [3, 1]], [[0, 1.5], [1.5, 1.5], [3, 1]]] });
  const parts = form([['intro', 4], ['verse', 8], ['chorus', 8], ['verse', 8], ['chorus', 8], ['solo', 8], ['break', 4], ['chorus', 8], ['end', 1]]);
  for (const p of parts) for (let i = 0; i < p.bars; i++) {
    const o = (p.from + i) * 4;
    if (p.name === 'end') {
      for (const pan of [-0.6, 0.6]) s.add('crunch', o, key - 12, 6, 0.34, { pan, wet: 0.12 });
      s.add('picked', o, key - 24, 6, 0.5); s.add('kick', o, 0, 0.2, 0.8); s.add('crash', o, 1, 1, 0.42, { wet: 0.2 });
      break;
    }
    const open = p.name === 'chorus' || p.name === 'solo', root = (open ? chorus : verse)[i % 4], g = key - 12 + (root > 7 ? root - 12 : root), low = g - 12;
    if (open) {
      for (const pan of [-0.62, 0.62]) { s.add('crunch', o, g, 1.9, 0.27, { pan, wet: 0.07 }); s.add('crunch', o + 2, g, i % 4 === 3 ? 0.9 : 1.9, 0.27, { pan, wet: 0.07 }); }
      if (i % 4 === 3) for (const pan of [-0.62, 0.62]) turn.forEach((v, k) => s.add('crunch', o + 3 + k / 2, key - 12 + (v > 7 ? v - 12 : v), 0.45, 0.25, { pan, wet: 0.07 }));
    } else if (p.name !== 'break') {
      riff.forEach((on, q) => s.add(on ? 'chug' : 'crunch', o + q / 2, on ? g : g + (q % 3 ? 3 : 0), 0.45, on ? 0.4 : 0.25, { pan: -0.5, wet: 0.05 }));
      if (p.name === 'verse' || i > 1) riff.forEach((on, q) => s.add('chug', o + q / 2, g, 0.45, on ? 0.34 : 0.15, { pan: 0.55, wet: 0.05 }));
    }
    for (let q = 0; q < 8; q++) s.add('picked', o + q / 2, low + (q === 7 && i % 4 === 3 ? 10 : 0), 0.46, q % 2 ? 0.42 : 0.5, { wet: 0.02 });
    if (p.name === 'intro' && i < 2) { for (let q = 0; q < 4; q++) s.add('hat', o + q, q, 0.1, 0.4); continue; }
    if (i % 8 === 0 || (open && i % 4 === 0)) s.add('crash', o, i % 3, 1, 0.4, { pan: 0.35, wet: 0.12 });
    const fill = i === p.bars - 1;
    for (const q of p.name === 'break' ? [0, 1, 2, 3] : open ? [0, 1.5, 2, 2.5] : [0, 2, 2.5]) s.add('kick', o + q, 1, 0.2, 0.76, { wet: 0.03 });
    if (fill) [[1, 'snare', 0], [2, 'snare', 1], [2.25, 'snare', 0], [2.5, 'tom', 52], [2.75, 'tom', 52], [3, 'tom', 47], [3.25, 'tom', 47], [3.5, 'tom', 42], [3.75, 'snare', 1]].forEach(([q, name, m], k) => s.add(name, o + q, m, 0.2, 0.55, { pan: 0.4 - k * 0.09, wet: 0.14 }));
    else if (p.name !== 'break') for (const q of [1, 3]) s.add('snare', o + q, i % 2, 0.2, 0.68, { wet: 0.14 });
    for (let q = 0; q < 8; q++) s.add(open ? 'open' : 'hat', o + q / 2, q % 4, 0.1, open ? (q % 2 ? 0.1 : 0.17) : q % 2 ? 0.22 : 0.34, { pan: 0.3, wet: 0.03 });
    for (const n of open ? (p.name === 'solo' ? solo : hook) : []) if (n.bar === i) s.add('solo', o + n.beat, n.midi, n.beats * 0.95, p.name === 'solo' ? 0.3 : 0.2, { pan: 0.08, wet: 0.2, echo: 0.22 });
  }
  s.echo = s.beat * 0.75;
  return s;
}

// ---------- Polka Barn ----------

function polka(r, { bpm, key }) {
  const s = new Score(bpm, r, { loose: 0.004 });
  const strain = (at, list) => chords(at, list.map((v) => (v === 7 ? [7, '7'] : [v, 'M'])));
  const a = strain(key, pick(r, [[0, 0, 7, 7, 7, 7, 0, 0], [0, 0, 5, 5, 7, 7, 0, 0], [0, 5, 0, 7, 0, 5, 7, 0]]));
  const b = strain(key, pick(r, [[7, 7, 0, 0, 7, 7, 0, 0], [5, 5, 0, 0, 7, 7, 0, 0]]));
  const c = strain(key + 5, pick(r, [[0, 0, 5, 5, 0, 7, 7, 0], [0, 0, 7, 7, 5, 0, 7, 0]]));
  const rhythms = [[[0, 0.5], [0.5, 0.25], [0.75, 0.25], [1, 0.5], [1.5, 0.5]], [[0, 0.25], [0.25, 0.25], [0.5, 0.5], [1, 0.5], [1.5, 0.5]], [[0, 1], [1, 0.5], [1.5, 0.5]], [[0, 0.5], [0.5, 0.5], [1, 1]]];
  const say = (at, bars, low, high) => tune(r, { bars, key: at, scale: MAJOR, low, high, rhythms, beats: 2, rest: 0, leap: 0.3 });
  const themes = { a: say(key, a, 69, 86), b: say(key, b, 71, 88), c: say(key + 5, c, 67, 84) };
  const parts = form([['a', 8], ['a', 8], ['b', 8], ['b', 8], ['a', 8], ['c', 8], ['c', 8], ['b', 8], ['a', 8], ['a', 8], ['end', 1]]);
  const home = { a, b, c };
  parts.forEach((p, turn) => {
    if (p.name === 'end') {
      const o = p.from * 2;
      s.add('tuba', o, 36 + mod(key - 36, 12), 0.5, 0.6); s.add('crash', o, 2, 1, 0.24);
      voicing({ tones: [key, key + 4, key + 7] }, 67, 3).forEach((m) => s.add('accordion', o, m, 0.5, 0.26, { pan: -0.3 }));
      return;
    }
    const again = turn && parts[turn - 1].name === p.name;
    for (let i = 0; i < p.bars; i++) {
      const o = (p.from + i) * 2, chord = home[p.name][i % 8], low = 34 + mod(chord.root - 34, 12), tones = voicing(chord, 63, 3);
      s.add('tuba', o, low, 0.62, 0.62, { wet: 0.06 });
      s.add('tuba', o + 1, low + (low > 40 ? -5 : 7), 0.62, 0.55, { wet: 0.06 });
      if (i % 8 === 7) s.add('tuba', o + 1.5, low + 2, 0.4, 0.46, { wet: 0.06 });
      for (const q of [0.5, 1.5]) {
        tones.forEach((m) => s.add('accordion', o + q, m, 0.24, 0.16, { pan: -0.42 }));
        s.add('snare', o + q, i % 2, 0.1, 0.25, { wet: 0.1, pan: 0.1 });
      }
      s.add('kick', o, 0, 0.2, 0.46, { wet: 0.03 }); s.add('kick', o + 1, 0, 0.2, 0.4, { wet: 0.03 });
      if (i % 8 === 7) for (const q of [1, 1.25, 1.75]) s.add('snare', o + q, 1, 0.1, 0.22, { wet: 0.1 });
      if (i === 0) s.add('crash', o, 2, 1, 0.16, { pan: 0.3 });
    }
    const scale = steps(p.name === 'c' ? key + 5 : key);
    for (const n of themes[p.name]) {
      const o = (p.from + n.bar) * 2 + n.beat;
      s.add(p.name === 'c' ? 'clarinet' : 'accordion', o, n.midi, n.beats * 0.88, p.name === 'c' ? 0.36 : 0.33, { pan: 0.12, wet: 0.16 });
      if (again || p.name === 'c') s.add('clarinet', o, scale[Math.max(0, scale.indexOf(n.midi) - 2)] ?? n.midi, n.beats * 0.88, 0.2, { pan: 0.42, wet: 0.18 });
    }
  });
  return s;
}
const steps = (key) => Array.from({ length: 60 }, (_, i) => 48 + i).filter((m) => MAJOR.includes(mod(m - key, 12)));

// ---------- how each station is played ----------

/**
 * `mix` holds the faders: what each instrument is turned up or down by. `level` makes all stations equally loud
 * (measured, about -15.5 LUFS). `sign` and `bell` are the four notes between two songs.
 * @type {Record<string, {write: Function, room: {seconds: number, damp: number, level: number}, level: number, mix: Record<string, number>, sign: number[], bell: string}>}
 */
const DESK = {
  bluestem: {
    write: country, room: { seconds: 1.1, damp: 0.4, level: 0.16 }, level: 0.88, sign: [67, 71, 74, 79], bell: 'acoustic',
    mix: { upright: 0.75, kick: 0.75, snare: 1.5, banjo: 2.2, acoustic: 1.5 },
  },
  lowbeam: {
    write: lowbeam, room: { seconds: 2.1, damp: 0.3, level: 0.14 }, level: 0.6, sign: [69, 76, 74, 81], bell: 'vibes',
    mix: { kick: 0.8, pulse: 0.75, gated: 1.6, pad: 1.3, padRight: 1.4, hat: 1.4, glow: 1.1 },
  },
  backlot: {
    write: backlot, room: { seconds: 0.9, damp: 0.5, level: 0.15 }, level: 0.5, sign: [72, 75, 79, 82], bell: 'keys',
    mix: { sub: 0.55, keys: 1.4, muted: 1.5, vibes: 1.3, dusty: 2.1, hat: 1.5, clap: 2.6, crackle: 5 },
  },
  gravel: {
    write: gravel, room: { seconds: 0.8, damp: 0.45, level: 0.12 }, level: 0.55, sign: [52, 55, 57, 64], bell: 'crunch',
    mix: { kick: 0.75, picked: 0.8, crunch: 1.3, snare: 1.4, chug: 1.4 },
  },
  polkabarn: {
    write: polka, room: { seconds: 1.3, damp: 0.35, level: 0.13 }, level: 0.58, sign: [72, 76, 79, 84], bell: 'bell',
    mix: { tuba: 0.72, clarinet: 0.85, accordion: 1.25, snare: 1.7, crash: 1.6 },
  },
};

const written = new Map(); // the last two songs asked for

/** Write song `index` of a station. */
export function song(id, index) {
  const key = id + index;
  let made = written.get(key);
  if (made) return made;
  const desk = DESK[id], [title, band, bpm, tonic] = LIVE[id].songs[index], length = schedule(id)[index];
  let seed = 2166136261;
  for (const c of title) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  const s = desk.write(seeded(seed), { bpm, key: tonic });
  for (const e of s.events) e.gain *= desk.mix[e.name] ?? 1;
  // The last chord rings, then the station says who it is.
  desk.sign.forEach((m, i) => s.events.push({ t: length - SIGN + i * 0.2, name: desk.bell, midi: m, dur: i === 3 ? 0.9 : 0.19, gain: 0.3, pan: 0, wet: 0.35, echo: 0, pump: false }));
  s.events.sort((a, b) => a.t - b.t);
  const longest = s.events.reduce((n, e) => Math.max(n, e.dur), 0) + 1.8;
  made = { id, index, title, band, events: s.events, longest, length, echo: s.echo ?? 0, pump: s.pump ?? null, room: desk.room, level: desk.level };
  if (written.size >= 2) written.delete(written.keys().next().value);
  written.set(key, made);
  return made;
}

/** The song on the air at `seconds` on the clock, with its notes, and when it began. */
export function programAt(id, seconds) {
  const now = onAir(id, seconds);
  return { song: song(id, now.index), start: now.start };
}
