// Fire sound: a roar and crackle bed that follows the nearest and biggest fires, one-shots (glass bursting, a
// roof or wall coming down, a fuel tank going up, the whoosh of petrol catching, a lighter, a bottle breaking),
// the hiss of hoses and the fire engines' wailing siren and air horn. Everything rides on the game's Sound
// context (audio.js) and stays silent until the player has unlocked audio.

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class FireAudio {
  constructor(sound) {
    this.sound = sound;
    this.nodes = null;
    this.crackleAt = 0;
    this.hornAt = 0;
    this.lastOneShot = new Map();
  }

  get live() {
    const s = this.sound;
    return !!(s && s.ctx && s.enabled && s.master && s.ctx.state === 'running');
  }

  build() {
    const s = this.sound, ctx = s.ctx;
    const n = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buffer.getChannelData(0);
    let b = 0;
    for (let i = 0; i < n; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 6 + (Math.random() * 2 - 1) * 0.15; }
    const loop = (filterType, freq, q) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.playbackRate.value = 0.8 + Math.random() * 0.4;
      const f = ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(f).connect(g).connect(s.world ?? s.master);
      src.start();
      return { src, f, g };
    };
    const roar = loop('lowpass', 380, 0.7);
    const hiss = loop('bandpass', 2600, 0.8);
    const sirenOsc = ctx.createOscillator();
    sirenOsc.type = 'sawtooth';
    const sirenF = ctx.createBiquadFilter();
    sirenF.type = 'lowpass';
    sirenF.frequency.value = 2400;
    const sirenG = ctx.createGain();
    sirenG.gain.value = 0;
    sirenOsc.connect(sirenF).connect(sirenG).connect(s.alert ?? s.master);
    sirenOsc.start();
    this.nodes = { roar, hiss, siren: { osc: sirenOsc, g: sirenG } };
  }

  /**
   * Per frame. loud: summed fire loudness at the listener (0..), hose: 0..1, siren: {distance, phase} or null.
   */
  update(time, { loud = 0, hose = 0, siren = null, reduced = false } = {}) {
    if (!this.live) {
      if (this.nodes && this.sound?.ctx) {
        const now = this.sound.ctx.currentTime;
        for (const g of [this.nodes.roar.g, this.nodes.hiss.g, this.nodes.siren.g]) g.gain.setTargetAtTime(0, now, 0.1);
      }
      return;
    }
    if (!this.nodes) this.build();
    const ctx = this.sound.ctx, now = ctx.currentTime;
    const roar = clamp(loud, 0, 1.6);
    this.nodes.roar.g.gain.setTargetAtTime(0.32 * roar, now, 0.25);
    this.nodes.roar.f.frequency.setTargetAtTime(260 + 260 * Math.min(1, roar), now, 0.4);
    this.nodes.hiss.g.gain.setTargetAtTime(0.09 * clamp(hose, 0, 1), now, 0.15);
    // Crackle: random pops, more of them the bigger and nearer the fire.
    if (loud > 0.02 && time >= this.crackleAt) {
      const pops = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < pops; i++) {
        this.sound.noise(0.02 + Math.random() * 0.05, { type: 'bandpass', freq: 900 + Math.random() * 3200, q: 2.5 + Math.random() * 3,
          gain: clamp(0.05 + 0.25 * loud, 0, 0.32) * (0.4 + Math.random() * 0.6), attack: 0.001 });
      }
      this.crackleAt = time + (0.03 + Math.random() * 0.22) / clamp(0.3 + loud, 0.3, 2);
    }
    // Siren: a wail between 650 and 1450 Hz, quieter with distance.
    const sg = this.nodes.siren;
    if (siren && siren.distance < 700) {
      const k = 1 / (1 + (siren.distance / 70) ** 2);
      const wail = 0.5 - 0.5 * Math.cos(siren.phase * Math.PI * 2 / 5.2);
      sg.osc.frequency.setTargetAtTime(650 + 800 * wail, now, 0.05);
      sg.g.gain.setTargetAtTime(0.11 * k, now, 0.1);
      if (time > this.hornAt && siren.horn && siren.distance < 250) {
        this.hornAt = time + 6 + Math.random() * 8;
        for (const f of [233, 311, 370]) this.sound.tone(f, 0.9, { type: 'sawtooth', gain: 0.05 * k });
      }
    } else sg.g.gain.setTargetAtTime(0, now, 0.2);
    if (reduced) this.nodes.roar.g.gain.setTargetAtTime(0.2 * roar, now, 0.25);
  }

  /** A one-shot at a distance (m). Kinds: glass, collapse, roof, explosion, whoosh, lighter, smash, glug, spray. */
  play(kind, distance = 0, strength = 1) {
    if (!this.live) return;
    const t = performance.now();
    if (t - (this.lastOneShot.get(kind) ?? 0) < (kind === 'glass' ? 90 : 160)) return;
    this.lastOneShot.set(kind, t);
    const k = strength / (1 + (distance / 25) ** 2);
    if (k < 0.01) return;
    const s = this.sound;
    switch (kind) {
      case 'glass':
        s.noise(0.25, { type: 'highpass', freq: 3800, q: 0.7, gain: 0.35 * k });
        for (let i = 0; i < 3; i++) s.tone(2800 + Math.random() * 3500, 0.12 + Math.random() * 0.2, { gain: 0.05 * k });
        break;
      case 'smash':
        s.noise(0.3, { type: 'highpass', freq: 3000, q: 0.8, gain: 0.4 * k });
        s.noise(0.5, { type: 'bandpass', freq: 600, q: 0.6, gain: 0.3 * k, attack: 0.02 });
        break;
      case 'roof':
      case 'collapse':
        s.noise(kind === 'roof' ? 1.6 : 2.6, { type: 'lowpass', freq: 220, q: 0.8, gain: 0.9 * k, attack: 0.05 });
        s.noise(1.2, { type: 'bandpass', freq: 900, q: 0.6, gain: 0.35 * k, attack: 0.02 });
        s.tone(70, 1.8, { type: 'sine', gain: 0.35 * k, slide: -30 });
        break;
      case 'explosion':
        s.noise(1.8, { type: 'lowpass', freq: 160, q: 0.7, gain: 1.2 * Math.min(1, k * 1.5), attack: 0.004 });
        s.noise(0.6, { type: 'bandpass', freq: 1200, q: 0.5, gain: 0.5 * k });
        s.tone(55, 1.4, { type: 'sine', gain: 0.5 * Math.min(1, k * 1.5), slide: -25 });
        break;
      case 'whoosh':
        s.noise(0.9, { type: 'bandpass', freq: 500, q: 0.6, gain: 0.55 * k, attack: 0.12 });
        s.noise(0.5, { type: 'lowpass', freq: 220, q: 0.7, gain: 0.4 * k, attack: 0.05 });
        break;
      case 'lighter':
        s.noise(0.03, { type: 'highpass', freq: 4500, q: 1, gain: 0.25 * k });
        s.noise(0.25, { type: 'bandpass', freq: 1800, q: 0.8, gain: 0.06 * k, attack: 0.03 });
        break;
      case 'glug':
        s.noise(0.12, { type: 'bandpass', freq: 260 + Math.random() * 140, q: 4, gain: 0.16 * k, attack: 0.02 });
        break;
      case 'scream':
        // A short, distant-sounding cry (filtered and wordless).
        s.tone(520 + Math.random() * 180, 0.7, { type: 'triangle', gain: 0.05 * k, slide: -160 });
        break;
      default:
        break;
    }
  }

  dispose() {
    if (!this.nodes) return;
    try {
      this.nodes.roar.src.stop(); this.nodes.hiss.src.stop(); this.nodes.siren.osc.stop();
    } catch { /* already stopped */ }
    this.nodes = null;
  }
}
