// Every sound in the game is made in code: nothing is downloaded. This file is the one door to it: it opens the
// audio context after the first tap, sends each source to its bus on the mixing desk (audio-mix.js), and holds the
// short effects (golf, steps, doors, signals) that need no module of their own.

import { isBike, isPedalled } from './bike-designs.js';
import { TownAmbience } from './ambient-audio.js';
import { MIX, admit, createDesk } from './audio-mix.js';
import { doorClose, doorOpen, starter } from './car-theft-audio.js';
import { SURFACE } from './config.js';
import { CrashAudio } from './crash-audio.js';
import { whiteNoise } from './engine-voice.js';
import { airOf } from './flight-model.js';
import { IndoorAudio, sceneOf } from './indoor-audio.js';
import { pavingIndex } from './paving.js';
import { RainAudio, wiperBeat, wipers } from './rain-audio.js';
import { StreetAudio } from './street-audio.js';
import { VehicleAudio } from './vehicle-audio.js';

const STEPS = 4; // different steps kept in each material's buffer
// [duration, heel frequency, heel weight, scuff level, scuff bandwidth, crunch: grains of grit, grass or water per step]
const FOOTSTEPS = {
  pavement: [0.102, 135, 0.41, 0.44, 0.54, 5],
  floor: [0.126, 171, 0.50, 0.37, 0.32, 0],
  earth: [0.150, 91, 0.26, 0.42, 0.16, 26],
  gravel: [0.190, 100, 0.22, 0.40, 0.46, 60],
  sand: [0.165, 109, 0.15, 0.64, 0.40, 18],
  water: [0.260, 85, 0.14, 0.71, 0.71, 34],
};

/**
 * One buffer per material holding a few different steps one after another, so a walk does not repeat one sample.
 * Each is made the first time it is wanted (about a millisecond), never all in one frame.
 */
function stepSampler(ctx, [duration, pitch, weight, scuff, bandwidth, crunch]) {
  const rate = ctx.sampleRate, count = Math.round(rate * duration), made = new Set();
  const buffer = ctx.createBuffer(1, count * STEPS, rate), samples = buffer.getChannelData(0);
  const make = (step) => {
    const heelPitch = pitch * (0.93 + 0.14 * Math.random()), roll = 0.022 + 0.02 * Math.random(), toe = 0.35 + 0.25 * Math.random();
    let texture = 0;
    for (let i = 0; i < count; i++) {
      const t = i / rate;
      texture += (2 * Math.random() - 1 - texture) * bandwidth;
      const heel = Math.sin(2 * Math.PI * heelPitch * t) * weight * Math.exp(-t * 75);
      // The sole rolls on after the heel lands.
      const sole = texture * scuff * (Math.exp(-t * 4 / duration) * 0.7 + toe * Math.exp(-(((t - roll - 0.03) / 0.018) ** 2)));
      samples[step * count + i] = (heel + sole) * Math.min(1, t * 420, (duration - t) * 85);
    }
    for (let k = 0; k < crunch; k++) {
      // A stone, a stem or a drop: a click of a millisecond or two.
      const at = Math.floor((0.004 + 0.75 * duration * Math.random() ** 1.4) * rate), size = 0.05 + 0.2 * Math.random() ** 3, length = Math.floor(rate * (0.0007 + 0.0016 * Math.random()));
      for (let i = 0; i < length && at + i < count - rate * 0.01; i++) samples[step * count + at + i] += size * (2 * Math.random() - 1) * (1 - i / length);
    }
  };
  return { buffer, ready(step) { if (!made.has(step)) { made.add(step); make(step); } } };
}

const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'];

export class Sound {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.desk = null; // buses, limiter and walls (audio-mix.js)
    this.motor = null; // the golf cart in a round
    this.roadSound = null;
    this.streetMixer = null;
    this.rainMix = null;
    this.ambience = null; // birds, insects, wind, dogs, bells (ambient-audio.js)
    this.rooms = null; // inside shops, diners and homes (indoor-audio.js)
    this.stepBuffers = new Map();
    this.media = new Set(); // <audio> players outside the Web Audio graph (the car radio, the Grand 6 tape deck)
    this.shots = []; // finish times of the one-shots now playing
    this.delay = 0; // seconds added to the start of noise() and tone() while a sequence is laid out
    this.scene = null; // the room or golf course the player is in, when not out in the street
    this.building = null; // the last building entered, until the player is back in the street
    this.place = {}; // { cabin } or { indoors, depth }: what is between the listener and the street
    this.waiting = false;
  }

  // Buses. Before the desk exists, and in tests, everything goes to the master gain.
  get world() { return this.desk?.world ?? this.master; }
  get own() { return this.desk?.own ?? this.master; }
  get alert() { return this.desk?.alert ?? this.master; }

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
    if (!this.ctx) {
      if (!this.enabled) return;
      const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Ctx) return;
      this.adopt(new Ctx());
      const doc = globalThis.document;
      doc?.addEventListener?.('visibilitychange', () => this.#visible(!doc.hidden));
      globalThis.addEventListener?.('pageshow', () => this.#visible(!doc?.hidden));
      // A phone call, Siri or a lock screen stops the context on its own; the next tap brings it back.
      this.ctx.addEventListener?.('statechange', () => { if (this.enabled && !doc?.hidden && this.ctx.state !== 'running') this.#awaitTap(); });
    }
    this.#wake();
  }

  /** Play through this context: builds the desk on it. */
  adopt(ctx) {
    this.ctx = ctx;
    this.desk = createDesk(ctx);
    this.master = this.desk.master;
    this.master.gain.value = this.enabled ? MIX.master : 0;
  }

  #wake() {
    const { ctx } = this;
    if (!ctx || !ctx.state || ctx.state === 'running' || ctx.state === 'closed') return;
    ctx.resume?.()?.catch?.(() => {});
    this.#awaitTap();
  }

  /**
   * On a touch screen the start of a tap does not count as permission to play, only its end does. Listen for every
   * kind of gesture, ahead of any handler that might stop the event, until the context is running.
   */
  #awaitTap() {
    if (this.waiting || !globalThis.addEventListener) return;
    this.waiting = true;
    const options = { capture: true, passive: true };
    const tap = () => {
      if (this.ctx.state !== 'running') this.ctx.resume?.()?.catch?.(() => {});
    };
    const done = () => {
      if (this.ctx.state !== 'running') return;
      this.waiting = false;
      for (const type of GESTURES) globalThis.removeEventListener(type, tap, options);
      this.ctx.removeEventListener?.('statechange', done);
    };
    for (const type of GESTURES) globalThis.addEventListener(type, tap, options);
    this.ctx.addEventListener?.('statechange', done);
    done();
  }

  /** A hidden tab stops drawing, so nothing would steer the sirens and engines still sounding: stop the clock instead. */
  #visible(shown) {
    const { ctx } = this;
    if (!ctx) return;
    clearTimeout(this.sleeping);
    if (shown) {
      if (!this.enabled) return;
      this.#wake();
      this.master.gain.setTargetAtTime(MIX.master, ctx.currentTime, 0.08);
    } else {
      this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
      this.sleeping = setTimeout(() => ctx.suspend?.()?.catch?.(() => {}), 80);
    }
  }

  setEnabled(on) {
    this.enabled = on;
    for (const el of this.media) el.muted = !on;
    if (!this.master) return;
    const now = this.ctx.currentTime;
    if (!on) {
      this.motor?.silence();
      this.roadSound?.silence();
      this.streetMixer?.update(null);
      this.ambience?.silence();
      this.rooms?.update(null);
      this.rainMix?.update(0);
    } else this.#wake();
    this.master.gain.setTargetAtTime(on ? MIX.master : 0, now, 0.025);
  }

  /** Dip the engine and the street for a moment so that a message is heard. */
  duck(seconds) {
    if (this.enabled) this.desk?.duck(seconds);
  }

  /**
   * A burst of filtered noise that dies away. `when` delays the start; `bus` picks where it is heard.
   * Bursts share a few stored seconds of noise, played faster to fit the length.
   */
  noise(duration, { type = 'bandpass', freq = 1200, q = 1, gain = 0.5, attack = 0.002, when = 0, bus = this.own } = {}) {
    if (!this.ctx || !this.enabled) return;
    const start = this.ctx.currentTime + when + this.delay;
    if (!admit(this.shots, this.ctx.currentTime, start + duration, gain)) return;
    const src = this.ctx.createBufferSource();
    const stored = duration > 1 ? 3 : 1;
    src.buffer = this.#burst(stored);
    src.playbackRate.value = stored / duration;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain * 1.22, start + attack); // reading between samples loses 1.8 dB
    src.connect(filter).connect(g).connect(bus);
    src.start(start);
    src.onended = () => { src.disconnect(); g.disconnect(); };
  }

  /** A stored burst of white noise with a falling envelope: one of four lasting a second, or the one lasting three. */
  #burst(seconds) {
    const bursts = (this.bursts ??= { 1: [], 3: [] })[seconds];
    if (bursts.length < (seconds > 1 ? 1 : 4)) {
      const rate = this.ctx.sampleRate, n = rate * seconds, buffer = this.ctx.createBuffer(1, n, rate), data = buffer.getChannelData(0);
      for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
      bursts.push(buffer);
      return buffer;
    }
    return bursts[Math.floor(Math.random() * bursts.length)];
  }

  tone(freq, duration, { type = 'sine', gain = 0.3, slide = 0, when = 0, bus = this.own } = {}) {
    if (!this.ctx || !this.enabled) return;
    const start = this.ctx.currentTime + when + this.delay;
    if (!admit(this.shots, this.ctx.currentTime, start + duration, gain)) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), start + duration);
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + 0.0015); // no click at the start
    g.gain.exponentialRampToValueAtTime(0.0005, start + duration);
    o.connect(g).connect(bus);
    o.start(start);
    o.stop(start + duration);
    o.onended = () => { o.disconnect(); g.disconnect(); };
  }

  play(name, strength = 1) {
    const s = Math.min(1, Math.max(0.15, strength));
    if (name === 'drive') { this.noise(0.09, { freq: 2600, q: 0.7, gain: 0.9 * s }); this.tone(900, 0.06, { type: 'triangle', gain: 0.35 * s, slide: -500 }); this.#swish(0.16, s); }
    else if (name === 'iron') { this.noise(0.08, { freq: 1700, q: 0.8, gain: 0.7 * s }); this.tone(520, 0.05, { type: 'triangle', gain: 0.25 * s, slide: -260 }); this.#swish(0.1, s); }
    else if (name === 'putt') this.tone(1250, 0.045, { type: 'triangle', gain: 0.22 * s, slide: -500 });
    else if (name === 'bounce') this.noise(0.07, { type: 'lowpass', freq: 380, gain: 0.5 * s });
    else if (name === 'tree') { this.noise(0.12, { freq: 900, q: 2.5, gain: 0.6 * s }); this.noise(0.5, { type: 'highpass', freq: 2800, gain: 0.1 * s, attack: 0.04, when: 0.05 }); }
    else if (name === 'wall') this.tone(240, 0.09, { type: 'square', gain: 0.18 * s, slide: -120 });
    else if (name === 'splash') { this.noise(0.5, { type: 'highpass', freq: 900, gain: 0.5, attack: 0.03 }); this.tone(190, 0.16, { gain: 0.2, slide: 260, when: 0.05 }); }
    else if (name === 'cup') { this.tone(520, 0.07, { type: 'triangle', gain: 0.3 }); this.tone(390, 0.12, { type: 'triangle', gain: 0.25, when: 0.07 }); }
    else if (name === 'cheer') [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, { type: 'triangle', gain: 0.22, when: i * 0.09 }));
    else if (name === 'city-complete') {
      this.duck(0.5);
      [[440, 0.13, 0.15], [587, 0.16, 0.14], [784, 0.24, 0.13]].forEach(([f, d, gain], i) => this.tone(f, d, { type: 'triangle', gain, when: i * 0.08, bus: this.alert }));
    }
    else if (name === 'tick') this.tone(880, 0.03, { type: 'square', gain: 0.07 });
    else if (name === 'bad') this.tone(220, 0.3, { type: 'sawtooth', gain: 0.12, slide: -110 });
  }

  /** The club cutting the air as it follows through. */
  #swish(gain, s) {
    this.noise(0.24, { freq: 1500, q: 0.8, gain: gain * s, attack: 0.05 });
  }

  /** The golf cart in a round; call every frame with its speed (0 silences it). In the city carts use drive(). */
  cart(speed) {
    if (!this.ctx || !this.enabled) return;
    const v = Math.abs(speed);
    if (v < 0.2) { this.motor?.silence(); return; }
    const motor = this.motor ??= new VehicleAudio(this.ctx, this.own);
    const car = this.golfCart ??= { kind: 'cart', speed: 0, lat: 0 };
    car.speed = v;
    motor.update(car, 0.5, SURFACE.PATH);
  }

  /** Learn the town's streets the first time a listener brings its world. */
  #learn(world) {
    if (!world?.course || world.course === this.course) return;
    this.course = world.course;
    this.paving = pavingIndex(world.course);
  }

  street(listener, cars, responders, voiceLimit) {
    if (!this.ctx || !this.enabled || (!listener && !this.streetMixer)) return;
    const street = this.streetMixer ??= new StreetAudio(this.ctx, this.world);
    if (listener) {
      this.#learn(listener.world);
      this.#leaveScene();
      this.place = { cabin: !!listener.cabin };
      this.desk?.place(null); // traffic and town voices muffle themselves in a car
      this.listener = listener;
      this.#water(listener);
      this.#falling(listener.fall);
    }
    street.update(listener, cars, responders, voiceLimit);
    if (!listener && this.scene) return; // around() has the town's voices
    // The town under the traffic; roam's listener carries the visible weather and the world.
    if (listener?.weather || this.ambience) (this.ambience ??= new TownAmbience(this.ctx, this.world)).update(listener, cars);
  }

  /**
   * Where the player is when not out in the street: a room, or a round of golf. Call every frame with
   * { mode: 'interior'|'golf', x, z, yaw, weather, world, layout, building, depth, people, alarmed } or null in a menu. The town goes on
   * outside, through the walls.
   */
  around(scene) {
    if (!this.ctx || !this.enabled) return;
    if (!scene) {
      if (!this.scene) return;
      this.scene = null;
      this.rooms?.update(null);
      this.ambience?.update(null);
      return;
    }
    this.scene = scene;
    this.#learn(scene.world);
    const town = this.ambience ??= new TownAmbience(this.ctx, this.world);
    if (scene.mode === 'interior' && scene.layout) {
      const rooms = this.rooms ??= new IndoorAudio(this.ctx, this.own, (name) => town.buffer(name));
      this.place = { indoors: true, depth: scene.depth, thick: rooms.enter(scene.layout, scene.building) };
      if (this.building !== scene.building) this.#shopDoor(true);
      this.building = scene.building;
      rooms.update(scene);
    } else this.place = {};
    this.desk?.place(this.place);
    town.update(scene, scene.cars);
  }

  #leaveScene() {
    if (this.building != null) this.#shopDoor(false);
    this.building = null;
    if (!this.scene) return;
    this.scene = null;
    this.rooms?.update(null);
  }

  /** A building's door: the latch, the swing and the closer; a bell over a shop's. */
  #shopDoor(entering) {
    const kind = this.rooms?.kind, shop = kind === 'commercial' || kind === 'clubhouse';
    this.noise(0.05, { freq: 1500, q: 1.6, gain: 0.2 });
    this.noise(0.4, { freq: 420, q: 1.2, gain: 0.07, attack: 0.12, when: 0.06 });
    this.noise(0.13, { type: 'lowpass', freq: shop ? 420 : 300, gain: 0.42, when: 0.55 });
    if (shop && entering) for (const [f, when] of [[2480, 0.12], [2960, 0.2], [2480, 0.34]]) this.tone(f, 0.5, { type: 'triangle', gain: 0.035, when });
  }

  /** Swimming: a stroke's wash every second or so, a splash on going in. */
  #water(listener) {
    const now = this.ctx.currentTime, swim = !!listener.swim;
    if (swim && !this.swimming) { this.noise(0.7, { type: 'highpass', freq: 700, gain: 0.3, attack: 0.02 }); this.noise(0.25, { type: 'lowpass', freq: 300, gain: 0.4 }); this.strokeAt = now + 0.8; }
    this.swimming = swim;
    if (!swim || now < (this.strokeAt ?? 0)) return;
    const speed = Math.hypot(listener.vx ?? 0, listener.vz ?? 0);
    this.strokeAt = now + (speed > 0.4 ? 1.25 - Math.min(0.55, speed * 0.2) : 2.6);
    this.noise(0.5, { freq: 900 + 500 * Math.random(), q: 0.6, gain: speed > 0.4 ? 0.13 : 0.045, attack: 0.14 });
  }

  /** The rush of a parachute jump: { vy, open } while falling, else nothing. */
  #falling(jump) {
    if (!jump && !this.gale) return;
    const { ctx } = this, now = ctx.currentTime;
    if (!this.gale) {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), level = ctx.createGain();
      source.buffer = whiteNoise(ctx);
      source.loop = true;
      filter.type = 'lowpass';
      level.gain.value = 0;
      source.connect(filter).connect(level).connect(this.own);
      source.start();
      this.gale = { filter, level, open: false };
    }
    const v = Math.min(60, Math.abs(jump?.vy ?? 0)), { filter, level } = this.gale;
    filter.frequency.setTargetAtTime(300 + 26 * v, now, 0.15);
    level.gain.setTargetAtTime(jump ? 0.85 * (v / 54) ** 1.8 + (jump.open ? 0.03 : 0) : 0, now, 0.15);
    if (jump?.open && !this.gale.open) { this.noise(0.5, { type: 'lowpass', freq: 380, gain: 0.6, attack: 0.06 }); this.noise(0.35, { freq: 1300, q: 0.7, gain: 0.2, attack: 0.03 }); }
    this.gale.open = !!jump?.open;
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
    const mix = this.rainMix ??= new RainAudio(this.ctx, this.own);
    mix.update(intensity, shelter);
  }

  horn(vehicle, listener = null, brief = false) {
    if (!this.ctx || !this.enabled) return;
    const street = this.streetMixer ??= new StreetAudio(this.ctx, this.world);
    street.horn(vehicle, listener, brief, listener ? this.world : this.own);
  }

  /** One heel strike from the local character's planted foot. */
  footfall(surface, speed, side) {
    const ctx = this.ctx;
    if (!ctx || !this.enabled || ctx.state !== 'running') return;
    const paving = this.listener && surface !== SURFACE.BUILDING ? this.paving?.at(this.listener.x, this.listener.z) : null;
    let material = 'earth';
    if (surface === SURFACE.ROAD || surface === SURFACE.PATH) material = paving === 'gravel' ? 'gravel' : 'pavement';
    else if (surface === SURFACE.BUILDING) material = 'floor';
    else if (surface === SURFACE.SAND) material = 'sand';
    else if (surface === SURFACE.WATER) material = 'water';
    if (!this.stepBuffers.has(material)) this.stepBuffers.set(material, stepSampler(ctx, FOOTSTEPS[material]));
    const effort = Math.min(1, Math.max(0, (speed - 0.65) / 4.95));
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    const sampler = this.stepBuffers.get(material);
    source.buffer = sampler.buffer;
    source.playbackRate.value = 0.91 + effort * 0.18 + (side ? 0.035 : -0.035) + (Math.random() - 0.5) * 0.06;
    gain.gain.value = (0.3 + effort * 0.32) * (0.88 + 0.24 * Math.random());
    source.connect(gain).connect(this.own);
    const length = FOOTSTEPS[material][0];
    this.step = ((this.step ?? 0) + 1 + Math.floor(Math.random() * (STEPS - 1))) % STEPS;
    sampler.ready(this.step);
    source.start(0, this.step * length, length);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
  }

  /** Free-roam vehicle audio uses one mixer for every vehicle the local player drives. */
  drive(vehicle, throttle = 0, surface = undefined, braking = false, cockpit = false, wetness = 0) {
    if (!this.ctx || !this.enabled || (!vehicle && !this.roadSound)) return;
    if (vehicle?.wrecked && !this.roadSound) return;
    const road = this.#road();
    road.paving = vehicle && (surface === SURFACE.ROAD || surface === SURFACE.PATH) ? this.paving?.at(vehicle.x, vehicle.z) ?? null : null;
    road.update(vehicle, throttle, surface, braking, cockpit, wetness);
    const sweep = cockpit ? wipers.sweep : -1, beat = wiperBeat(this.wiped ?? -1, sweep);
    this.wiped = sweep;
    if (!beat) return;
    if (beat !== 'park') this.noise(0.5, { freq: beat === 'out' ? 620 : 540, q: 1.1, gain: 0.05, attack: 0.09 }); // rubber on wet glass
    this.noise(0.06, { type: 'lowpass', freq: 260, gain: beat === 'out' ? 0.1 : 0.17 });
  }

  /** Something passed close beside the car being driven (drive-passes.js). */
  passBy(side, strength) {
    if (this.ctx && this.enabled) this.roadSound?.pass(side, strength);
  }

  #road() {
    return this.roadSound ??= new VehicleAudio(this.ctx, this.own);
  }

  /**
   * An aircraft under the player's control, through the same mixer as the cars. `spec.prop` picks propeller or jet.
   * update() takes the flight state: engine 0 to 1 (0 until it catches), power, speed, altitude and view (1 is the cockpit).
   */
  air(spec) {
    if (!this.ctx || !this.enabled) return null;
    const mixer = new VehicleAudio(this.ctx, this.own), craft = { kind: spec?.prop ? 'plane' : 'jet', speed: 0, lat: 0, air: 0, engineRate: 0.11 };
    return {
      mixer,
      update: (f) => {
        const run = f.engine ?? 1, power = (f.power ?? 0.74) * run;
        if (!this.enabled || !(run > 0)) { mixer.silence(); return; }
        // the wind is loudest at the type's own top speed; a propeller speeds up in a dive and labours in a hard pull
        const v = f.speed ?? 0, quick = v / (f.spec ? airOf(f.spec).top : 100), flying = f.altitude > 0.3;
        // and louder close to the ground, where it comes back from below; it reaches the mixer's limit only there or in a dive
        const near = flying ? Math.max(0, Math.min(1, (60 - f.altitude) / 52)) * Math.min(1, quick) : 0;
        craft.speed += ((flying ? 46 * Math.min(1.2, quick) * (1 + 0.14 * near) * (1 + 0.05 * Math.min(4, Math.abs((f.load ?? 1) - 1))) : v) - craft.speed) * (craft.speed ? 0.12 : 1);
        craft.air = f.altitude ?? 0;
        craft.engineRate = 0.11 + 0.83 * Math.max(0, Math.min(1.06, 0.12 + power * (0.7 + 0.26 * quick) - (flying ? 0.035 * Math.max(0, (f.load ?? 1) - 1) : 0)));
        mixer.update(craft, power, SURFACE.ROAD, false, f.view === 1);
      },
      stop: () => { mixer.shutdown(); mixer.dispose(1.2); },
    };
  }

  /** The motor boat at the lake: { speed, thrust } every frame, or null while the trip is paused. */
  boat(state, roam) {
    this.around(state ? sceneOf(roam, true) : null);
    if (!state) { this.drive(null); return; }
    const craft = this.launch ??= { kind: 'boat', speed: 0, lat: 0, engineRate: 0.11 }, push = Math.min(1, Math.abs(state.thrust ?? 0));
    craft.speed = state.speed;
    const rate = 0.11 + 0.83 * Math.min(1, 0.55 * push + 0.42 * Math.min(1, Math.abs(state.speed) / 11));
    craft.engineRate += (rate - craft.engineRate) * 0.08;
    this.drive(craft, push, SURFACE.WATER);
  }

  #crashes() { return this.crashSound ??= new CrashAudio(this.ctx, this.master, this.desk); }

  /** A blow of `force` 0 to 1: a car into something, or something coming down (crash-audio.js crashLayers). */
  crash(force, what = {}) { if (this.ctx && this.enabled) this.#crashes().hit(force, what); }

  /** A person run into at `speed` m/s. */
  struck(speed, place) { if (this.ctx && this.enabled) this.#crashes().person(speed, place); }

  /** A broken hydrant's water (crash-audio.js gush). */
  gush(level, side) { if (this.ctx && this.enabled) this.#crashes().gush(level, side); }

  /** Someone gets into or out of a car. */
  door(gain = 0.8) {
    if (!this.ctx || !this.enabled) return;
    doorOpen(this, gain);
    this.after(0.45, () => doorClose(this, gain));
  }

  /** Getting in: the door, and the starter unless the engine is already running. */
  board(vehicle, running = false) {
    if (!this.ctx || !this.enabled || !vehicle) return;
    this.#crashes().warm();
    // Car theft has just played its own door, wires and starter for this seat.
    if (this.ctx.currentTime - (this.theftAt ?? -Infinity) < 4) return;
    const open = vehicle.kind === 'cart' || vehicle.kind === 'boat' || isPedalled(vehicle.kind);
    const bike = isBike(vehicle.kind); // no door, only the starter
    if (!open && !bike) { doorOpen(this, 0.9); this.after(0.42, () => doorClose(this, 0.8)); }
    if (running || open || vehicle.kind === 'heli' || vehicle.wrecked) return;
    const slow = vehicle.kind === 'truck';
    this.after(0.62, () => starter(this, 0.85, slow ? 0.8 : 0.45));
    this.#road().ignite(vehicle, slow ? 1.4 : 1.05);
  }

  /** Getting out: the engine is switched off and the door shut. */
  leave(vehicle) {
    if (!this.ctx || !this.enabled) return;
    this.roadSound?.shutdown();
    if (!vehicle || vehicle.kind === 'cart' || vehicle.kind === 'boat' || isBike(vehicle.kind)) return;
    this.after(0.08, () => doorOpen(this, 0.8));
    this.after(0.55, () => doorClose(this, 0.85));
  }

  /** Lay out `make`'s noises and tones to start `seconds` from now, on the audio clock (never a page timer). */
  after(seconds, make) {
    const before = this.delay;
    this.delay = before + seconds;
    try { make(); } finally { this.delay = before; }
  }

  /** The indicator relay: a tick as the lamps light and a duller tock as they go out. */
  signals(side, lit) {
    const on = !!side && lit;
    if (on === this.relay || (!side && !this.relay)) { this.relay = on; return; }
    this.relay = on;
    if (!this.ctx || !this.enabled || !this.roadSound?.vehicle) return;
    this.noise(0.022, { freq: on ? 2900 : 2100, q: 2.5, gain: on ? 0.2 : 0.15 });
    this.tone(on ? 1150 : 860, 0.018, { type: 'triangle', gain: 0.03 });
  }
}
