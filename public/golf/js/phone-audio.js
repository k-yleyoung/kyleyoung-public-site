// Phone sounds on the game's own audio graph (audio.js Sound: ctx + master). Synthesised, nothing downloaded.
// Taps, the notification buzz, ringtones, the ringback and keypad tones, the camera shutter.

const RINGTONES = {
  // [semitones from A4, beat length] notes of a soft marimba figure; null is a rest.
  riverside: [[3, 1], [10, 1], [7, 1], [15, 2], [null, 1], [10, 1], [12, 1], [7, 3]],
  porch: [[0, 1], [4, 1], [7, 1], [12, 2], [7, 1], [4, 1], [0, 3], [null, 1]],
  classic: [[24, .5], [19, .5], [24, .5], [19, .5], [24, .5], [19, .5], [null, 3]],
};
export const RINGTONE_NAMES = { riverside: 'Riverside', porch: 'Front Porch', classic: 'Classic Bell' };
const DTMF = { 1: [697, 1209], 2: [697, 1336], 3: [697, 1477], 4: [770, 1209], 5: [770, 1336], 6: [770, 1477],
  7: [852, 1209], 8: [852, 1336], 9: [852, 1477], '*': [941, 1209], 0: [941, 1336], '#': [941, 1477] };

export class PhoneAudio {
  constructor(sound) {
    this.sound = sound;
    this.loop = null;
    this.volume = 0.8;
    this.vibrate = true;
  }

  get ctx() {
    const s = this.sound;
    return s?.ctx && s.enabled !== false && s.master ? s.ctx : null;
  }

  /** One voice: an oscillator through a quick envelope, optionally with a soft second partial. */
  voice(freq, start, length, { type = 'sine', gain = 0.12, partial = 0, attack = 0.004, pan = 0 } = {}) {
    const ctx = this.ctx;
    if (!ctx) return;
    const g = ctx.createGain();
    const v = gain * this.volume;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(v, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0004, start + length);
    let out = g;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      out = p;
    }
    out.connect(this.sound.alert ?? this.sound.master);
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    o.connect(g);
    o.start(start);
    o.stop(start + length + 0.02);
    if (partial) {
      const o2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      g2.gain.value = partial;
      o2.frequency.setValueAtTime(freq * 4, start);
      o2.connect(g2).connect(g);
      o2.start(start);
      o2.stop(start + Math.min(length, 0.12));
    }
  }

  tap() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    this.voice(2200, t, 0.028, { type: 'triangle', gain: 0.045 });
    this.voice(1250, t + 0.004, 0.022, { gain: 0.03 });
  }

  key(digit) {
    const ctx = this.ctx;
    const pair = DTMF[digit];
    if (!ctx || !pair) return this.tap();
    const t = ctx.currentTime;
    for (const f of pair) this.voice(f, t, 0.16, { gain: 0.05, attack: 0.006 });
  }

  /** Vibration motor: a buzzy low pulse train, then the message chime. */
  buzz(chime = true) {
    const ctx = this.ctx;
    if (!ctx) return;
    this.sound.duck?.(0.7);
    const t = ctx.currentTime;
    if (this.vibrate) for (let k = 0; k < 2; k++) {
      const start = t + k * 0.19;
      this.voice(152, start, 0.13, { type: 'square', gain: 0.022, attack: 0.012 });
      this.voice(76, start, 0.13, { type: 'sawtooth', gain: 0.03, attack: 0.012 });
    }
    if (chime) {
      this.voice(1318.5, t + 0.05, 0.38, { gain: 0.07, partial: 0.12 });
      this.voice(1975.5, t + 0.15, 0.55, { gain: 0.06, partial: 0.1 });
    }
  }

  unlock() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    this.voice(880, t, 0.07, { type: 'triangle', gain: 0.035 });
    this.voice(1320, t + 0.05, 0.09, { type: 'triangle', gain: 0.03 });
  }

  lock() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    this.voice(420, t, 0.05, { type: 'square', gain: 0.025 });
    this.voice(210, t + 0.01, 0.06, { gain: 0.04 });
  }

  shutter() {
    const s = this.sound;
    if (!this.ctx) return;
    s.noise?.(0.05, { type: 'highpass', freq: 2400, gain: 0.25 });
    s.noise?.(0.07, { type: 'bandpass', freq: 1500, q: 0.7, gain: 0.22, when: 0.07 });
  }

  /** Loop a ringtone (incoming) until stop(). */
  ring(name = 'riverside') {
    this.stop();
    const notes = RINGTONES[name] ?? RINGTONES.riverside;
    const beat = 0.15;
    const bar = notes.reduce((s, [, n]) => s + n, 0) * beat + 0.6;
    const play = () => {
      const ctx = this.ctx;
      if (!ctx) return;
      this.sound.duck?.(bar - 0.5); // the street and the engine step back while it rings
      let t = ctx.currentTime + 0.03;
      for (const [semi, len] of notes) {
        if (semi != null) {
          const f = 440 * 2 ** (semi / 12);
          this.voice(f, t, len * beat * 2.6, { gain: 0.1, partial: 0.18, attack: 0.003 });
          this.voice(f / 2, t, len * beat * 1.8, { type: 'triangle', gain: 0.035 });
        }
        t += len * beat;
      }
      if (this.vibrate) this.buzz(false);
    };
    play();
    this.loop = setInterval(play, bar * 1000);
  }

  /** The North American ringback heard while calling out: 440 + 480 Hz, 2 s on, 4 s off. */
  ringback() {
    this.stop();
    const play = () => {
      const ctx = this.ctx;
      if (!ctx) return;
      const t = ctx.currentTime;
      this.voice(440, t, 1.9, { gain: 0.035, attack: 0.03 });
      this.voice(480, t, 1.9, { gain: 0.035, attack: 0.03 });
    };
    play();
    this.loop = setInterval(play, 4000);
  }

  connected() {
    const ctx = this.ctx;
    if (!ctx) return;
    this.stop();
    const t = ctx.currentTime;
    this.voice(620, t, 0.09, { gain: 0.04 });
  }

  hangup() {
    const ctx = this.ctx;
    this.stop();
    if (!ctx) return;
    const t = ctx.currentTime;
    for (let k = 0; k < 3; k++) this.voice(480, t + k * 0.22, 0.14, { gain: 0.04 });
  }

  stop() {
    if (this.loop) clearInterval(this.loop);
    this.loop = null;
  }
}
