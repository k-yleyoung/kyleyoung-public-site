// Small, reusable Web Audio voices for the outdoor world.
const MOTOR_RANGE = 95;
const HORN_RANGE = 72;
const SIREN_RANGE = 220;
const MOTOR_BASE = { truck: 36, pickup: 47, suv: 51, coupe: 70, roadster: 66, rally: 61, cart: 72, police: 53 };
const HORN_BASE = { truck: 232, pickup: 327, suv: 355, coupe: 452, roadster: 430, rally: 392, cart: 606 };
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

function motor(ctx, destination) {
  const voice = outlet(ctx, destination, 640);
  const tone = ctx.createOscillator();
  tone.type = 'triangle';
  tone.frequency.value = 55;
  tone.connect(voice.filter);
  tone.start();
  return { ...voice, tone, id: null };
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
    nearby.length = Math.min(nearby.length, budget);
    while (motors.length < nearby.length) motors.push(motor(ctx, bus));
    const spare = new Set(motors);
    for (const row of nearby) {
      const kept = motors.find((voice) => voice.id === row.car.id && spare.has(voice));
      if (kept) { row.voice = kept; spare.delete(kept); }
    }
    const cabin = listener.cabin ? 0.67 : 1;
    for (const { car, at, voice = spare.values().next().value } of nearby) {
      spare.delete(voice);
      voice.id = car.id;
      const speed = Math.min(45, Math.abs(car.speed));
      voice.tone.frequency.setTargetAtTime(((MOTOR_BASE[car.kind] ?? 55) + speed * 3.6) * at.doppler, now, 0.09);
      voice.filter.frequency.setTargetAtTime(cabin * (550 + speed * 19), now, 0.12);
      voice.pan?.setTargetAtTime(at.pan, now, 0.08);
      voice.level.gain.setTargetAtTime(cabin * (0.045 + speed * 0.0015) * at.gain, now, 0.11);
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

  horn(vehicle, listener, brief) {
    const at = listener ? streetPosition(vehicle, listener, HORN_RANGE) : { pan: 0, gain: 1, doppler: 1 };
    if (this.muted || !at || at.gain < 0.009) return;
    const { ctx, bus } = this;
    const now = ctx.currentTime;
    const length = brief ? 0.18 : 0.27;
    const base = (HORN_BASE[vehicle.kind] ?? 415) * at.doppler;
    const voice = outlet(ctx, bus, listener?.cabin ? 1140 : 1700);
    voice.pan?.setValueAtTime(at.pan, now);
    voice.level.gain.setValueAtTime(0, now);
    voice.level.gain.linearRampToValueAtTime((brief ? 0.16 : 0.22) * at.gain, now + 0.025);
    voice.level.gain.setValueAtTime((brief ? 0.14 : 0.19) * at.gain, now + length - 0.07);
    voice.level.gain.linearRampToValueAtTime(0, now + length);
    for (const [ratio, wave] of [[1, 'triangle'], [1.27, 'sawtooth']]) {
      const tone = ctx.createOscillator();
      tone.type = wave;
      tone.frequency.value = base * ratio;
      tone.connect(voice.filter);
      tone.start(now);
      tone.stop(now + length + 0.01);
      tone.onended = () => {
        tone.disconnect();
        if (ratio > 1) {
          voice.filter.disconnect();
          voice.level.disconnect();
          voice.stereo?.disconnect();
        }
      };
    }
  }
}
