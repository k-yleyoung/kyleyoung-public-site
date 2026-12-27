// Small, reusable Web Audio voices for the outdoor world: passing cars, walkers and horns.
import { isPedalled } from './bike-designs.js';
import { VOICES, engineRpm, engineWaves, firingRate, whiteNoise } from './engine-voice.js';
import { StreetVoices } from './street-voices.js';

const MOTOR_RANGE = 95;
const HORN_RANGE = 160;
const SIREN_RANGE = 220;
// Horns: notes (Hz) and brightness. Cars carry a pair a major third apart around 420 and 520 Hz; a truck has air horns.
const HORNS = {
  car: [[415, 523], 2600], suv: [[370, 466], 2400], pickup: [[349, 440], 2300], coupe: [[440, 554], 2900], roadster: [[466, 587], 3000],
  rally: [[415, 494], 2800], police: [[392, 494], 2600], truck: [[185, 233, 277], 1500], cart: [[660], 2400],
  cruiser: [[370, 440], 2700], sportbike: [[494], 3000], standard: [[466], 2700], dirtbike: [[523], 3000],
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function streetPosition(source, listener, range) {
  const dx = source.x - listener.x;
  const dz = source.z - listener.z;
  const dy = (source.y ?? listener.groundY) - listener.y;
  const distance = Math.hypot(dx, dy, dz);
  if (!(distance < range)) return null;
  const pan = clamp((dx * Math.cos(listener.yaw) + dz * Math.sin(listener.yaw)) / Math.max(5, distance), -1, 1);
  const heading = source.heading ?? 0;
  const speed = source.speed ?? 0;
  const relativeX = (listener.vx ?? 0) - Math.sin(heading) * speed;
  const relativeZ = (listener.vz ?? 0) + Math.cos(heading) * speed;
  const radial = (dx * relativeX + dz * relativeZ) / Math.max(5, distance);
  return {
    distance, pan,
    gain: (1 - distance / range) ** 2 / (1 + distance * 0.017),
    doppler: 343 / (343 - clamp(radial, -38, 38)),
  };
}

function outlet(ctx, destination, cutoff) {
  const level = ctx.createGain();
  level.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  filter.Q.value = 0.45;
  const stereo = ctx.createStereoPanner?.();
  filter.connect(level);
  if (stereo) level.connect(stereo).connect(destination);
  else level.connect(destination);
  return { filter, level, stereo, pan: stereo?.pan };
}

/** A passing car: its engine (the same waves as when the player drives one) under the roar of its tyres. */
function motor(ctx, destination, noise) {
  const voice = outlet(ctx, destination, 640);
  const tone = ctx.createOscillator();
  tone.frequency.value = 55;
  const note = ctx.createGain();
  note.gain.value = 0;
  tone.connect(note).connect(voice.filter);
  tone.start();
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 800;
  band.Q.value = 0.5;
  const tires = ctx.createGain();
  tires.gain.value = 0;
  noise.connect(band).connect(tires).connect(voice.level);
  return { ...voice, tone, note, band, tires, kind: null, id: null };
}

/** What a passing car gives off at a speed (m/s): engine note, filter, engine and tyre levels. Pure. */
export function passingCar(kind, speed) {
  const voice = VOICES[kind] ?? VOICES.car, v = clamp(Math.abs(speed) || 0, 0, 45);
  // Driven gently: each gear runs from about a sixth to two fifths of the rev range.
  const gear = v < 5 ? v / 5 : 0.45 + 0.55 * (((v - 5) % 8.5) / 8.5);
  const rpm = engineRpm(voice, 0.03 + 0.34 * gear);
  return {
    voice, pitch: kind === 'cart' ? 60 + v * 45 : firingRate(voice, rpm),
    cutoff: voice.shut + 220 + v * 34,
    engine: isPedalled(kind) ? 0 : voice.level * (0.17 + 0.16 * gear) * (kind === 'cart' ? 0.25 : kind === 'truck' ? 1.8 : 1),
    tires: (v / 14) ** 1.6 * (kind === 'truck' ? 0.4 : isPedalled(kind) ? 0.06 : 0.27), band: 640 + v * 14,
  };
}

function siren(ctx, destination) {
  const voice = outlet(ctx, destination, 1350);
  const tone = ctx.createOscillator();
  const sweep = ctx.createOscillator();
  const depth = ctx.createGain();
  tone.type = 'triangle';
  tone.frequency.value = 710;
  sweep.type = 'triangle';
  sweep.frequency.value = 0.84;
  depth.gain.value = 235;
  sweep.connect(depth).connect(tone.frequency);
  tone.connect(voice.filter);
  tone.start();
  sweep.start();
  return { ...voice, tone };
}

// One short sample for the heel and the softer scrape behind it. Distance
// travelled, rather than render frequency, decides when the next shoe lands.
function sidewalkStep(ctx) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .135), ctx.sampleRate);
  const pcm = buffer.getChannelData(0);
  let seed = 5475, grit = 0;
  for (let i = 0; i < pcm.length; i++) {
    const t = i / ctx.sampleRate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    grit += .46 * (seed / 2147483648 - 1 - grit);
    const heel = Math.sin(t * (1050 - 1400*t)) * Math.exp(-78*t);
    const sole = grit * Math.exp(-38 * Math.abs(t - .041));
    pcm[i] = (.51*heel + .48*sole) * Math.min(1,t*450,(.135-t)*310);
  }
  return buffer;
}

export class StreetAudio {
  constructor(ctx, output) {
    this.ctx = ctx;
    this.bus = ctx.createGain();
    this.bus.connect(output);
    this.motors = [];
    this.noise = null; // one loop of tyre roar shared by every passing car
    this.siren = null;
    this.muted = false;
    this.nextMix = 0;
    this.strides = new Map();
  }

  update(listener, cars = [], responders = [], maxVoices = 3) {
    const { ctx, bus, motors } = this;
    const now = ctx.currentTime;
    if (!listener) {
      if (this.muted) return;
      this.muted = true;
      this.nextMix = 0;
      this.strides.clear();
      bus.gain.setTargetAtTime(0, now, 0.055);
      for (const voice of motors) voice.level.gain.setTargetAtTime(0, now, 0.06);
      this.siren?.level.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    if (this.muted) {
      this.muted = false;
      bus.gain.setTargetAtTime(1, now, 0.06);
    }
    if (now < this.nextMix) return;
    this.nextMix = now + 0.045;

    const nearby = [];
    for (const car of cars) {
      if (car.wrecked || car.kind === 'heli') continue;
      const at = streetPosition(car, listener, MOTOR_RANGE);
      if (at?.gain > 0.007) nearby.push({ car, at });
    }
    nearby.sort((a, b) => a.at.distance - b.at.distance);
    const budget = Number.isFinite(maxVoices) ? clamp(Math.floor(maxVoices), 0, 4) : 3;
    this.mixWalkers(listener, budget, now);
    if (budget && ctx.state === 'running') (this.voices ??= new StreetVoices(ctx, bus, streetPosition)).update(listener, now);
    nearby.length = Math.min(nearby.length, budget);
    if (nearby.length && !this.noise) {
      this.noise = ctx.createBufferSource();
      this.noise.buffer = whiteNoise(ctx);
      this.noise.loop = true;
      this.noise.start();
    }
    while (motors.length < nearby.length) motors.push(motor(ctx, bus, this.noise));
    const spare = new Set(motors);
    for (const row of nearby) {
      const kept = motors.find((voice) => voice.id === row.car.id && spare.has(voice));
      if (kept) { row.voice = kept; spare.delete(kept); }
    }
    const cabin = listener.cabin ? 0.67 : 1;
    for (const { car, at, voice = spare.values().next().value } of nearby) {
      spare.delete(voice);
      voice.id = car.id;
      const heard = passingCar(car.kind, car.speed);
      if (voice.kind !== heard.voice) {
        voice.kind = heard.voice;
        voice.tone.setPeriodicWave(engineWaves(ctx, heard.voice).fire);
      }
      // The top goes first with distance.
      const far = Math.exp(-at.distance / 130);
      voice.tone.frequency.setTargetAtTime(heard.pitch * at.doppler, now, 0.12);
      voice.filter.frequency.setTargetAtTime(cabin * heard.cutoff * (0.5 + 0.5 * far), now, 0.12);
      voice.note.gain.setTargetAtTime(heard.engine, now, 0.15);
      voice.band.frequency.setTargetAtTime(cabin * heard.band * at.doppler * (0.55 + 0.45 * far), now, 0.12);
      voice.tires.gain.setTargetAtTime(heard.tires, now, 0.15);
      voice.pan?.setTargetAtTime(at.pan, now, 0.08);
      voice.level.gain.setTargetAtTime(cabin * cabin * 1.15 * at.gain, now, 0.11);
    }
    for (const voice of spare) {
      voice.id = null;
      voice.level.gain.setTargetAtTime(0, now, 0.10);
    }

    let nearest = null;
    for (const unit of responders) {
      if (!unit.siren || !unit.vehicle || unit.vehicle.wrecked) continue;
      const at = streetPosition(unit.vehicle, listener, SIREN_RANGE);
      if (at && (!nearest || at.distance < nearest.distance)) nearest = at;
    }
    if (nearest) {
      const voice = this.siren ??= siren(ctx, bus);
      voice.pan?.setTargetAtTime(nearest.pan, now, 0.075);
      voice.filter.frequency.setTargetAtTime(cabin * 1510, now, 0.12);
      voice.tone.frequency.setTargetAtTime(710 * nearest.doppler, now, 0.11);
      voice.level.gain.setTargetAtTime(cabin * 0.18 * nearest.gain, now, 0.09);
    } else this.siren?.level.gain.setTargetAtTime(0, now, 0.13);
  }

  mixWalkers(listener, budget, now) {
    const { ctx, strides } = this;
    if (listener.cabin || !listener.walkers?.length || !budget || ctx.state !== 'running') {
      strides.clear();
      return;
    }
    const near = [];
    for (const p of listener.walkers) {
      if ((p.state !== 'walk' && p.state !== 'flee') || Math.abs(p.x-listener.x)>12 || Math.abs(p.z-listener.z)>12) continue;
      const at = streetPosition(p, listener, 12);
      if (at?.gain > .045) near.push({p,at});
    }
    near.sort((a,b)=>a.at.distance-b.at.distance);
    for (let i=0; i<Math.min(budget,3,near.length); i++) {
      const { p, at } = near[i];
      let step = strides.get(p.id);
      if (!step) {
        step = { x:p.x, z:p.z, phase:0, side:1 };
        strides.set(p.id, step);
      }
      const distance = Math.hypot(p.x-step.x,p.z-step.z);
      step.x=p.x; step.z=p.z; step.seen=now;
      if (distance>1.7) { step.phase=0; continue; }
      const running = p.speed>2.1;
      step.phase+=distance/(running ? .94 : .71);
      if (step.phase<1) continue;
      step.phase%=1;
      step.side*=-1;
      const source=ctx.createBufferSource();
      source.buffer=this.stepSample ??= sidewalkStep(ctx);
      source.playbackRate.value=.88 + (p.id%5)*.04 + .031*step.side + (running?.11:0);
      const volume=ctx.createGain();
      volume.gain.value=(running?.16:.115)*at.gain;
      source.connect(volume);
      if (ctx.createStereoPanner) {
        const pan=ctx.createStereoPanner();
        pan.pan.value=at.pan;
        volume.connect(pan).connect(this.bus);
      } else volume.connect(this.bus);
      source.start();
    }
    for (const [id,step] of strides) if (step.seen!==now) strides.delete(id);
  }

  /**
   * A car horn. Asking again while the player's own horn still sounds holds it on, so a held button is one long
   * note instead of a string of beeps. `output` lets the player's horn skip the walls between them and the street.
   */
  horn(vehicle, listener, brief, output = null) {
    const at = listener ? streetPosition(vehicle, listener, HORN_RANGE) : { pan: 0, gain: 1, doppler: 1 };
    if (this.muted && listener || !at || at.gain < 0.004) return;
    const { ctx } = this;
    const now = ctx.currentTime;
    if (isPedalled(vehicle.kind)) { this.#bell(at, output && !listener ? output : this.bus, now); return; }
    const [notes, bright] = HORNS[vehicle.kind] ?? HORNS.car;
    const length = brief ? 0.2 : 0.4;
    const own = !listener;
    if (own && this.held && now < this.held.until) {
      this.#release(this.held, now + length);
      return;
    }
    const voice = outlet(ctx, output && own ? output : this.bus, listener?.cabin ? 1140 : bright);
    const loud = (brief ? 0.15 : 0.2) * at.gain;
    voice.pan?.setValueAtTime(at.pan, now);
    voice.level.gain.setValueAtTime(0, now);
    voice.level.gain.linearRampToValueAtTime(loud, now + 0.018);
    voice.tones = notes.map((note, k) => {
      const tone = ctx.createOscillator();
      tone.type = 'sawtooth'; // a steel diaphragm hitting its stop is all harmonics
      // The diaphragm takes a moment to come up to pitch.
      tone.frequency.setValueAtTime?.(note * at.doppler * 0.96, now);
      tone.frequency.linearRampToValueAtTime?.(note * at.doppler * (1 + k * 0.0015), now + 0.05);
      tone.connect(voice.filter);
      tone.start(now);
      return tone;
    });
    voice.loud = loud;
    voice.tones[0].onended = () => {
      for (const tone of voice.tones) tone.disconnect();
      voice.filter.disconnect();
      voice.level.disconnect();
      voice.stereo?.disconnect();
    };
    if (own) this.held = voice;
    this.#release(voice, now + length);
  }

  /** A bicycle's bell: two strokes of the thumb on a small steel dome. */
  #bell(at, output, now) {
    const { ctx } = this, voice = outlet(ctx, output, 9000), { gain } = voice.level;
    voice.pan?.setValueAtTime(at.pan, now);
    gain.setValueAtTime(0, now);
    for (const k of [0, 0.17]) {
      gain.linearRampToValueAtTime(0.11 * at.gain, now + k + 0.004);
      gain.exponentialRampToValueAtTime?.(0.012 * at.gain, now + k + (k ? 0.6 : 0.165));
    }
    const tones = [2430, 3610, 5470].map((note) => {
      const tone = ctx.createOscillator();
      tone.type = 'sine';
      tone.frequency.setValueAtTime?.(note * at.doppler, now);
      tone.connect(voice.filter);
      tone.start(now);
      tone.stop(now + 0.8);
      return tone;
    });
    tones[0].onended = () => {
      for (const tone of tones) tone.disconnect();
      voice.filter.disconnect();
      voice.level.disconnect();
      voice.stereo?.disconnect();
    };
  }

  #release(voice, end) {
    const { gain } = voice.level, now = this.ctx.currentTime;
    gain.cancelScheduledValues?.(now + 0.02);
    gain.setValueAtTime(voice.loud, Math.max(now + 0.02, end - 0.04));
    gain.linearRampToValueAtTime(0, end);
    voice.until = end - 0.04;
    for (const tone of voice.tones) tone.stop(end + 0.02);
  }
}
