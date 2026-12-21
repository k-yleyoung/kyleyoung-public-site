// Small synthesised sound effects. Nothing is downloaded.

import { SURFACE } from './config.js';
import { RainAudio } from './rain-audio.js';
import { StreetAudio } from './street-audio.js';
import { TownAmbience } from './ambient-audio.js';
import { VehicleAudio } from './vehicle-audio.js';

// [duration, heel frequency, heel weight, scuff level, scuff bandwidth]
const FOOTSTEPS = {
  pavement: [0.102, 135, 0.41, 0.44, 0.54],
  floor: [0.126, 171, 0.50, 0.37, 0.32],
  earth: [0.124, 91, 0.26, 0.55, 0.16],
  sand: [0.145, 109, 0.15, 0.64, 0.40],
  water: [0.188, 85, 0.14, 0.71, 0.71],
};

function synthStep(ctx, [duration, pitch, weight, scuff, bandwidth]) {
  const rate = ctx.sampleRate;
  const count = Math.round(rate * duration);
  const buffer = ctx.createBuffer(1, count, rate);
  const samples = buffer.getChannelData(0);
  let texture = 0;
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    texture += (2 * Math.random() - 1 - texture) * bandwidth;
    const heel = Math.sin(2 * Math.PI * pitch * t) * weight * Math.exp(-t * 75);
    const sole = texture * scuff * Math.exp(-t * 4 / duration);
    samples[i] = (heel + sole) * Math.min(1, t * 420, (duration - t) * 85);
  }
  return buffer;
}

export class Sound {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.motor = null;
    this.roadSound = null;
    this.streetMixer = null;
    this.rainMix = null;
    this.ambience = null; // birds, insects, wind, dogs, bells (ambient-audio.js)
    this.stepBuffers = new Map();
    this.media = new Set(); // <audio> players outside the Web Audio graph (the car radio, the Grand 6 tape deck)
  }

  /** Put an audio element under the master switch: muted now if sound is off, and whenever it is turned off. */
  attachMedia(el) {
    if (!el) return el;
    this.media.add(el);
    el.muted = !this.enabled;
    return el;
  }

  detachMedia(el) {
    this.media.delete(el);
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
    for (const el of this.media) el.muted = !on;
    if (!this.master) return;
    const now = this.ctx.currentTime;
    if (!on) {
      this.motor?.g.gain.setTargetAtTime(0, now, 0.06);
      this.roadSound?.silence();
      this.streetMixer?.update(null);
      this.ambience?.silence();
      this.rainMix?.update(0);
    }
    this.master.gain.setTargetAtTime(on ? 0.5 : 0, now, 0.025);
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
    else if (name === 'city-complete') {
      this.tone(440, 0.13, { type: 'triangle', gain: 0.15 });
      setTimeout(() => this.tone(587, 0.16, { type: 'triangle', gain: 0.14 }), 80);
      setTimeout(() => this.tone(784, 0.24, { type: 'triangle', gain: 0.13 }), 160);
    }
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
    // The town under the traffic; roam's listener carries the visible weather and the world.
    if (listener?.weather || this.ambience) (this.ambience ??= new TownAmbience(this.ctx, this.master)).update(listener, cars);
  }

  /** Something in the world made a sound (a flock taking off, a dog in its yard): ambient-audio.js SYNTH names. */
  ambientCue(name, x, z, gain = 1) {
    if (this.ctx && this.enabled) this.ambience?.cue(name, x, z, gain);
  }

  /** Continuous ambient sources this frame, e.g. [{id, kind: 'mower', x, z, load}]. */
  ambientSources(list) {
    this.ambience?.setSources(list);
  }

  rain(intensity, shelter = 0) {
    if (!this.ctx || !this.enabled || (intensity <= 0 && !this.rainMix)) return;
    const mix = this.rainMix ??= new RainAudio(this.ctx, this.master);
    mix.update(intensity, shelter);
  }

  horn(vehicle, listener = null, brief = false) {
    if (!this.ctx || !this.enabled) return;
    const street = this.streetMixer ??= new StreetAudio(this.ctx, this.master);
    street.horn(vehicle, listener, brief);
  }

  /** One heel strike from the local character's planted foot. */
  footfall(surface, speed, side) {
    const ctx = this.ctx;
    if (!ctx || !this.enabled || ctx.state !== 'running') return;
    let material = 'earth';
    if (surface === SURFACE.ROAD || surface === SURFACE.PATH) material = 'pavement';
    else if (surface === SURFACE.BUILDING) material = 'floor';
    else if (surface === SURFACE.SAND) material = 'sand';
    else if (surface === SURFACE.WATER) material = 'water';
    if (!this.stepBuffers.has(material)) this.stepBuffers.set(material, synthStep(ctx, FOOTSTEPS[material]));
    const effort = Math.min(1, Math.max(0, (speed - 0.65) / 4.95));
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = this.stepBuffers.get(material);
    source.playbackRate.value = 0.91 + effort * 0.18 + (side ? 0.035 : -0.035);
    gain.gain.value = 0.21 + effort * 0.22;
    source.connect(gain).connect(this.master);
    source.start();
  }

  /** Free-roam vehicle audio uses one mixer for every vehicle the local player drives. */
  drive(vehicle, throttle = 0, surface = undefined, braking = false, cockpit = false, wetness = 0) {
    if (!this.ctx || !this.enabled || (!vehicle && !this.roadSound)) return;
    if (vehicle?.wrecked && !this.roadSound) return;
    const road = this.roadSound ??= new VehicleAudio(this.ctx, this.master);
    road.update(vehicle, throttle, surface, braking, cockpit, wetness);
  }
}
