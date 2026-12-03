// Small synthesised sound effects. Nothing is downloaded.

import { StreetAudio } from './street-audio.js';

export class Sound {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.motor = null;
    this.roadSound = null;
    this.streetMixer = null;
  }

  /** Browsers only allow audio after a tap or key press; call this from one. */
  unlock() {
    // iOS suspends audio when the page is backgrounded or the phone locks; wake it on the next tap.
    if (this.ctx?.state === 'suspended' || this.ctx?.state === 'interrupted') this.ctx.resume().catch(() => {});
    if (this.ctx || !this.enabled) return;
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? 0.5 : 0;
  }

  noise(duration, { type = 'bandpass', freq = 1200, q = 1, gain = 0.5, attack = 0.002 } = {}) {
    if (!this.ctx || !this.enabled) return;
    const n = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, this.ctx.currentTime);
    g.gain.linearRampToValueAtTime(gain, this.ctx.currentTime + attack);
    src.connect(filter).connect(g).connect(this.master);
    src.start();
  }

  tone(freq, duration, { type = 'sine', gain = 0.3, slide = 0 } = {}) {
    if (!this.ctx || !this.enabled) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, this.ctx.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), this.ctx.currentTime + duration);
    g.gain.setValueAtTime(gain, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0005, this.ctx.currentTime + duration);
    o.connect(g).connect(this.master);
    o.start();
    o.stop(this.ctx.currentTime + duration);
  }

  play(name, strength = 1) {
    const s = Math.min(1, Math.max(0.15, strength));
    if (name === 'drive') { this.noise(0.09, { freq: 2600, q: 0.7, gain: 0.9 * s }); this.tone(900, 0.06, { type: 'triangle', gain: 0.35 * s, slide: -500 }); }
    else if (name === 'iron') { this.noise(0.08, { freq: 1700, q: 0.8, gain: 0.7 * s }); this.tone(520, 0.05, { type: 'triangle', gain: 0.25 * s, slide: -260 }); }
    else if (name === 'putt') this.tone(1250, 0.045, { type: 'triangle', gain: 0.22 * s, slide: -500 });
    else if (name === 'bounce') this.noise(0.07, { type: 'lowpass', freq: 380, gain: 0.5 * s });
    else if (name === 'tree') this.noise(0.12, { freq: 900, q: 2.5, gain: 0.6 * s });
    else if (name === 'wall') this.tone(240, 0.09, { type: 'square', gain: 0.18 * s, slide: -120 });
    else if (name === 'splash') this.noise(0.5, { type: 'highpass', freq: 900, gain: 0.5, attack: 0.03 });
    else if (name === 'cup') { this.tone(520, 0.07, { type: 'triangle', gain: 0.3 }); setTimeout(() => this.tone(390, 0.12, { type: 'triangle', gain: 0.25 }), 70); }
    else if (name === 'cheer') [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, { type: 'triangle', gain: 0.22 }), i * 90));
    else if (name === 'tick') this.tone(880, 0.03, { type: 'square', gain: 0.07 });
    else if (name === 'bad') this.tone(220, 0.3, { type: 'sawtooth', gain: 0.12, slide: -110 });
  }

  /** Electric cart hum; call every frame with the cart's speed (0 silences it). */
  cart(speed) {
    if (!this.ctx || !this.enabled) return;
    if (!this.motor) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      g.gain.value = 0;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 520;
      o.connect(f).connect(g).connect(this.master);
      o.start();
      this.motor = { o, g };
    }
    const v = Math.abs(speed);
    this.motor.o.frequency.setTargetAtTime(52 + v * 21, this.ctx.currentTime, 0.08);
    this.motor.g.gain.setTargetAtTime(v < 0.2 ? 0 : 0.035 + v * 0.006, this.ctx.currentTime, 0.1);
  }

  street(listener, cars, responders, voiceLimit) {
    if (!this.ctx || !this.enabled || (!listener && !this.streetMixer)) return;
    const street = this.streetMixer ??= new StreetAudio(this.ctx, this.master);
    street.update(listener, cars, responders, voiceLimit);
  }

  horn(vehicle, listener = null, brief = false) {
    if (!this.ctx || !this.enabled) return;
    const street = this.streetMixer ??= new StreetAudio(this.ctx, this.master);
    street.horn(vehicle, listener, brief);
  }

  /** Free-roam vehicle audio. Reuse one motor and one filtered tire loop for the local driver. */
  drive(vehicle, load = 0, paved = true) {
    if (!this.ctx || !this.enabled || (!this.roadSound && !vehicle)) return;
    const ctx = this.ctx;
    if (!this.roadSound) {
      const engine = ctx.createOscillator();
      const engineFilter = ctx.createBiquadFilter();
      const engineLevel = ctx.createGain();
      engine.type = 'triangle';
      engineFilter.type = 'lowpass';
      engineLevel.gain.value = 0;
      engine.connect(engineFilter).connect(engineLevel).connect(this.master);
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      const tires = ctx.createBufferSource();
      const tireFilter = ctx.createBiquadFilter();
      const tireLevel = ctx.createGain();
      tires.buffer = buffer;
      tires.loop = true;
      tireFilter.type = 'bandpass';
      tireFilter.Q.value = 0.75;
      tireLevel.gain.value = 0;
      tires.connect(tireFilter).connect(tireLevel).connect(this.master);
      engine.start();
      tires.start();
      this.roadSound = { engine, engineFilter, engineLevel, tireFilter, tireLevel };
    }
    const { engine, engineFilter, engineLevel, tireFilter, tireLevel } = this.roadSound;
    const now = ctx.currentTime;
    if (!vehicle || vehicle.wrecked) {
      engineLevel.gain.setTargetAtTime(0, now, 0.10);
      tireLevel.gain.setTargetAtTime(0, now, 0.10);
      return;
    }
    const speed = Math.min(50, Math.abs(vehicle.speed));
    const power = Math.min(1, Math.abs(load));
    const heli = vehicle.kind === 'heli';
    const cart = vehicle.kind === 'cart';
    const rotor = heli ? vehicle.rotor : 0;
    const slip = Math.min(1, Math.abs(vehicle.lat || 0) / 5);
    const pitch = heli ? 24 + rotor * 35 + power * 5 : cart ? 56 + speed * 17 : 40 + speed * 2.4 + power * 28;
    const motor = heli ? rotor * 0.065 : cart ? 0.018 + speed * 0.003 : 0.042 + power * 0.042 + speed * 0.0008;
    const road = heli ? rotor * 0.030 : Math.min(0.09, speed * (paved ? 0.0010 : 0.0023) + slip * 0.064);
    engine.frequency.setTargetAtTime(pitch, now, 0.09);
    engineFilter.frequency.setTargetAtTime(heli ? 260 : 480 + power * 500, now, 0.12);
    tireFilter.frequency.setTargetAtTime(heli ? 160 : paved ? 650 + slip * 1500 : 310 + speed * 12, now, 0.11);
    engineLevel.gain.setTargetAtTime(motor, now, 0.10);
    tireLevel.gain.setTargetAtTime(road, now, 0.10);
  }
}
