// The vehicle the player drives: engine, exhaust, tyres on each surface, skids, wind, bumps, starting and stopping.
// Everything is synthesised from two oscillators (the firing rate and the engine cycle, engine-voice.js) and one
// loop of noise shared by all the noise lanes; bumps, joints and hisses are short one-shots.
import { isBike, isPedalled } from './bike-designs.js';
import { SURFACE } from './config.js';
import { ROAD_ENGINES, forwardGear, revBand } from './drive-gears.js';
import { BLADES, ELECTRIC, ROTOR, TURBINE, engineRpm, engineWaves, firingRate, voiceOf, waveFor, whiteNoise } from './engine-voice.js';

const MIX_INTERVAL = 1 / 30;
const JOINT = 4.6; // m between the joints of a concrete street
const BRISK = 18; // m/s, 40 mph: up to here tyres get louder as they do in life
const TRIM = 0.43; // the whole vehicle against the rest of the mix
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const magnitude = (value, max) => clamp(Number.isFinite(value) ? Math.abs(value) : 0, 0, max);

function outlet(ctx, output, type, cutoff, resonance, stereo = false) {
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = cutoff;
  filter.Q.value = resonance;
  const level = ctx.createGain();
  level.gain.value = 0;
  const panner = stereo ? ctx.createStereoPanner?.() : null;
  filter.connect(level);
  if (panner) level.connect(panner).connect(output);
  else level.connect(output);
  return { filter, level, pan: panner?.pan };
}

// center, rate: the roar's pitch and how it climbs with speed; level: loudness at 30 m/s; low: loudness at a crawl
// (loose ground is heard at once); grit: stones, grass and spray above 2 kHz; scrub: how well it squeals.
const ASPHALT = { center: 520, rate: 15, level: 0.62, low: 0, grit: 0.05, scrub: 1, spray: 1 };
const CONCRETE = { center: 640, rate: 18, level: 0.74, low: 0, grit: 0.06, scrub: 1, spray: 1, joints: true };
const PATH = { center: 580, rate: 17, level: 0.68, low: 0.004, grit: 0.06, scrub: 0.85, spray: 0.8 };
const GRAVEL = { center: 420, rate: 14, level: 0.9, low: 0.05, grit: 0.34, scrub: 0.12, spray: 0.3 };
const GRASS = { center: 190, rate: 9, level: 0.95, low: 0.045, grit: 0.12, scrub: 0 };
const SAND = { center: 280, rate: 12, level: 0.95, low: 0.05, grit: 0.2, scrub: 0 };
const WATER = { center: 1000, rate: 10, level: 1.2, low: 0.08, grit: 0.3, scrub: 0 };

/** The ground a tyre is on. `paving` refines a street: 'concrete' or 'gravel' (paving.js). */
export function contact(surface, paving = null) {
  switch (surface) {
    case true:
    case SURFACE.ROAD: return paving === 'concrete' ? CONCRETE : paving === 'gravel' ? GRAVEL : ASPHALT;
    case SURFACE.PATH: return paving === 'gravel' ? GRAVEL : PATH;
    case SURFACE.SAND: return SAND;
    case SURFACE.WATER: return WATER;
    default: return GRASS;
  }
}

/** Rolling noise against speed: about 10 dB for each doubling, as measured beside real roads, and less once it is brisk. */
export const rollLoudness = (ground, speed) => {
  if (!(speed > 0.25)) return 0;
  // As in life to the end, tyres alone would drown a flat-out engine from 80 mph.
  const town = Math.min(speed, BRISK), more = Math.min(Math.max(speed, BRISK), 60) / BRISK;
  return ground.low * Math.min(1, speed / 3) + ground.level * (town / 30) ** 1.65 * more ** 0.6;
};

/**
 * How hard a wheel hits when the ground under the axles turns by `step` radians between two frames. Hills turn
 * slowly and score nothing; a kerb is a step of about 0.04.
 */
export const joltStrength = (step, speed) => clamp((Math.abs(step) - 0.012) / 0.05, 0, 1) * clamp(speed / 5, 0.25, 1);

/** A wheel dropping off a kerb: the tyre's thud, the springs, and a rattle of trim. */
function thumpBuffer(ctx) {
  const n = Math.round(ctx.sampleRate * 0.3), buffer = ctx.createBuffer(1, n, ctx.sampleRate), out = buffer.getChannelData(0);
  let low = 0;
  for (let i = 0; i < n; i++) {
    const t = i / ctx.sampleRate, white = Math.random() * 2 - 1;
    low += 0.09 * (white - low);
    out[i] = Math.min(1, t * 700) * (0.75 * Math.sin(t * (430 - 420 * t)) * Math.exp(-t * 19)
      + 1.5 * low * Math.exp(-t * 26) + 0.13 * white * Math.exp(-Math.abs(t - 0.035) * 45)) * Math.min(1, (0.3 - t) * 40);
  }
  return buffer;
}

export class VehicleAudio {
  constructor(ctx, output) {
    this.ctx = ctx;
    this.trim = ctx.createGain();
    this.trim.gain.value = TRIM;
    this.trim.connect(output);
    output = this.output = this.trim;
    // Exhaust: both oscillators and the combustion rasp through a throttle-controlled filter and two pipe resonances.
    this.engine = outlet(ctx, output, 'lowpass', 460, 0.5);
    this.pipes = [0, 1].map(() => {
      const pipe = ctx.createBiquadFilter();
      pipe.type = 'peaking';
      return pipe;
    });
    this.engine.filter.disconnect?.();
    this.engine.filter.connect(this.pipes[0]).connect(this.pipes[1]).connect(this.engine.level);
    this.tire = outlet(ctx, output, 'bandpass', 520, 0.5);
    this.grit = outlet(ctx, output, 'highpass', 2200, 0.4);
    this.scrub = outlet(ctx, output, 'bandpass', 1800, 4.2, true);
    this.air = outlet(ctx, output, 'lowpass', 370, 0.4);
    this.whine = outlet(ctx, output, 'bandpass', 2400, 26);

    const pulse = this.pulse = ctx.createOscillator();
    const body = this.body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    this.bodyAmount = bodyGain.gain;
    pulse.frequency.value = 28;
    body.frequency.value = 14;
    pulse.connect(this.engine.filter);
    body.connect(bodyGain).connect(this.engine.filter);

    const noise = ctx.createBufferSource();
    noise.buffer = whiteNoise(ctx);
    noise.loop = true;
    for (const lane of [this.tire, this.grit, this.scrub, this.air, this.whine]) noise.connect(lane.filter);
    // Combustion noise: hiss let through by each firing pulse.
    this.breath = ctx.createBiquadFilter();
    this.breath.type = 'bandpass';
    this.breath.Q.value = 0.7;
    const chop = ctx.createGain(), rasp = ctx.createGain();
    chop.gain.value = 0;
    noise.connect(this.breath).connect(chop).connect(rasp).connect(this.engine.filter);
    pulse.connect(chop.gain);
    this.rasp = rasp.gain;
    this.rasp.value = 0;
    // No two revolutions are quite alike: slow noise wanders the pitch, most of all at idle.
    const wander = ctx.createBiquadFilter(), unsteady = ctx.createGain();
    wander.type = 'lowpass';
    wander.frequency.value = 8;
    this.unsteady = unsteady.gain;
    this.unsteady.value = 0;
    noise.connect(wander).connect(unsteady);
    for (const o of [pulse, body]) if (o.detune) unsteady.connect(o.detune);
    this.sources = [pulse, body, noise];
    for (const source of this.sources) source.start();

    this.vehicle = null;
    this.voice = null;
    this.paving = null;
    this.cockpit = false;
    this.gear = 0;
    this.nextMix = 0;
    this.load = 0;
    this.spool = 0;
    this.ground = null;
    this.air0 = 0;
    this.airPeak = 0;
    this.rolled = 0;
    this.lastAt = 0;
    this.shots = 0;
    this.shotsAt = 0;
    this.ignition = null;
  }

  silence() {
    if (!this.vehicle) return;
    this.vehicle = null;
    const now = this.ctx.currentTime;
    for (const lane of [this.engine, this.tire, this.grit, this.scrub, this.air, this.whine]) lane.level.gain.setTargetAtTime(0, now, 0.075);
  }

  /** Let the graph go once it has faded (aircraft come and go; the cars' mixer is kept). */
  dispose(seconds = 0.5) {
    const at = this.ctx.currentTime + seconds;
    for (const source of this.sources) source.stop?.(at);
    this.sources[0].onended = () => {
      this.trim.disconnect();
    };
  }

  /** The key turned: the engine stays quiet for `delay` seconds, then catches with a flare and settles. */
  ignite(vehicle, delay) {
    this.ignition = { vehicle, at: this.ctx.currentTime + delay };
  }

  /** Switched off: the revs run down and it shudders to a stop. */
  shutdown() {
    if (!this.vehicle) return;
    // Helicopters, carts and jets have no cylinders: their voice is only a name.
    const now = this.ctx.currentTime, fires = this.voice?.fires ?? 0, slow = fires ? firingRate(this.voice, this.voice.idle) * 0.3 : 4;
    this.silence();
    this.pulse.frequency.setTargetAtTime(slow, now, 0.2);
    this.body.frequency.setTargetAtTime(slow / (fires || 1), now, 0.2);
    this.engine.level.gain.setTargetAtTime(0, now + 0.12, 0.13);
  }

  #setVoice(vehicle) {
    const heli = vehicle.kind === 'heli', cart = vehicle.kind === 'cart', jet = vehicle.kind === 'jet', pedals = isPedalled(vehicle.kind);
    const voice = heli || cart || jet ? vehicle.kind : pedals ? 'pedals' : voiceOf(vehicle);
    if (this.voice === voice) return;
    this.voice = voice;
    const { ctx } = this;
    const { fire, lump } = heli ? { fire: waveFor(ctx, ROTOR), lump: waveFor(ctx, BLADES) }
      : pedals ? { fire: waveFor(ctx, BLADES), lump: waveFor(ctx, BLADES) }
      : cart ? { fire: waveFor(ctx, ELECTRIC), lump: waveFor(ctx, BLADES) }
      : jet ? { fire: waveFor(ctx, TURBINE), lump: waveFor(ctx, BLADES) } : engineWaves(ctx, voice);
    this.pulse.setPeriodicWave(fire);
    this.body.setPeriodicWave(lump);
    const pipes = heli ? [[62, 5, 1], [240, 4, 1]] : cart ? [[420, 3, 1], [1600, 3, 1]] : jet ? [[240, 5, 0.7], [1300, 4, 0.8]] : pedals ? [[900, 0, 1], [2400, 0, 1]] : voice.pipe;
    pipes.forEach(([hz, db, q], i) => {
      const pipe = this.pipes[i];
      pipe.frequency.value = hz;
      if (pipe.gain) pipe.gain.value = db;
      pipe.Q.value = q;
    });
    this.breath.frequency.value = heli ? 260 : cart ? 900 : jet ? 520 : pedals ? 1400 : voice.breath;
  }

  /** A short sound from the car's own body: at most eight a second. */
  #shot(gain, rate, when = 0) {
    const { ctx } = this, now = ctx.currentTime;
    if (now - this.shotsAt > 1) { this.shotsAt = now; this.shots = 0; }
    if (++this.shots > 8 || gain < 0.01) return;
    const source = ctx.createBufferSource(), level = ctx.createGain();
    source.buffer = this.thump ??= thumpBuffer(ctx);
    if (source.playbackRate) source.playbackRate.value = rate;
    level.gain.value = gain;
    source.connect(level).connect(this.output);
    source.start(now + when);
    source.onended = () => { source.disconnect(); level.disconnect(); };
  }

  /** Air let go: a truck's brakes, a turbo's relief valve. */
  #hiss(gain, seconds, frequency) {
    const { ctx } = this, now = ctx.currentTime;
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), level = ctx.createGain();
    if (!level.gain.linearRampToValueAtTime) return;
    source.buffer = whiteNoise(ctx);
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.6;
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(gain, now + 0.02);
    level.gain.exponentialRampToValueAtTime(0.0008, now + seconds);
    source.connect(filter).connect(level).connect(this.output);
    source.start(now, Math.random() * 2);
    source.stop(now + seconds);
    source.onended = () => { source.disconnect(); level.disconnect(); };
  }

  /** A wheel over a kerb, 0..1: the tyre's thump, lower and louder the harder it was met. */
  kerb(hard) {
    if (this.vehicle) this.#shot((0.16 + 0.7 * hard) * (this.cockpit ? 1.15 : 0.85), 1.25 - 0.35 * hard);
  }

  /** The rush of air off something passed close by: a car, a pole, a tree. `side` -1 left to 1 right, `strength` 0..1. */
  pass(side, strength) {
    const { ctx } = this, now = ctx.currentTime;
    if (!this.vehicle || !(strength > 0.04) || now - (this.passedAt ?? -1) < 0.09) return;
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), level = ctx.createGain(), pan = ctx.createStereoPanner?.();
    if (!level.gain.linearRampToValueAtTime) return;
    this.passedAt = now;
    source.buffer = whiteNoise(ctx);
    filter.type = 'bandpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(980, now);
    filter.frequency.exponentialRampToValueAtTime(360, now + 0.3); // falling, as it goes by
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(0.62 * strength * (this.cockpit ? 0.6 : 1), now + 0.05);
    level.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);
    source.connect(filter).connect(level);
    if (pan) { pan.pan.value = clamp(side, -1, 1) * 0.75; level.connect(pan).connect(this.output); } else level.connect(this.output);
    source.start(now, Math.random() * 1.5);
    source.stop(now + 0.35);
    source.onended = () => { source.disconnect(); level.disconnect(); pan?.disconnect(); };
  }

  /** Kerbs, potholes, landings and concrete joints, read from how the ground moves under the car. */
  #bumps(vehicle, speed, ground, interior) {
    const soft = interior ? 1.15 : 0.85;
    const pitch = (vehicle.pitch ?? 0) - (vehicle.impactMotion?.pitch ?? 0), roll = (vehicle.roll ?? 0) - (vehicle.impactMotion?.roll ?? 0);
    const last = this.ground;
    if (last && !(vehicle.air > 0) && !this.air0) {
      const hit = joltStrength(Math.hypot(pitch - last.pitch, roll - last.roll), speed);
      if (hit > 0) this.#shot(0.8 * hit * soft, 0.9 + 0.25 * Math.random());
    }
    this.ground = last ?? {};
    this.ground.pitch = pitch;
    this.ground.roll = roll;
    // Wheels back on the road after a jump.
    const air = vehicle.air > 0 ? vehicle.air : 0;
    if (air) this.airPeak = Math.max(this.airPeak, air);
    else if (this.air0) {
      const drop = clamp(this.airPeak / 1.6, 0.15, 1);
      this.#shot(1.15 * drop, 0.72);
      this.#shot(0.6 * drop, 1.05, 0.07);
      this.airPeak = 0;
    }
    this.air0 = air;
    if (ground.joints && speed > 4 && !air) {
      const now = this.ctx.currentTime;
      this.rolled += speed * clamp(now - this.lastAt, 0, 0.1);
      if (this.rolled > JOINT) { this.rolled %= JOINT; this.#shot(0.045 + 0.1 * clamp(speed / 25, 0, 1), 1.7 + 0.2 * Math.random()); }
    }
    this.lastAt = this.ctx.currentTime;
  }

  update(vehicle, throttle = 0, surface = SURFACE.ROAD, braking = false, cockpit = false, wetness = 0) {
    if (!vehicle || vehicle.wrecked) { this.silence(); return; }
    const now = this.ctx.currentTime;
    const speed = magnitude(vehicle.speed, 62);
    const heli = vehicle.kind === 'heli', cart = vehicle.kind === 'cart', boat = vehicle.kind === 'boat', jet = vehicle.kind === 'jet';
    const wheels = !heli && !boat && !jet && vehicle.kind !== 'plane'; // skids, kerbs and gears
    const open = heli || cart || boat || vehicle.kind === 'roadster' || isBike(vehicle.kind), pedals = isPedalled(vehicle.kind);
    const interior = cockpit && !open;
    const ground = contact(surface, this.paving);
    const fresh = this.vehicle !== vehicle;
    if (fresh) {
      this.vehicle = vehicle;
      this.gear = 0;
      this.ground = null;
      this.air0 = this.airPeak = 0;
      this.load = 0;
      this.spool = 0;
      this.lastAt = now;
      this.pace = { speed, at: now };
      this.#setVoice(vehicle);
    }
    if (wheels) this.#bumps(vehicle, speed, ground, interior);
    if (!fresh && this.cockpit === cockpit && now < this.nextMix) return;
    this.cockpit = cockpit;
    this.nextMix = now + MIX_INTERVAL;
    const slowing = (this.pace.speed - speed) / Math.max(MIX_INTERVAL, now - this.pace.at); // m/s²
    this.pace.speed = speed; this.pace.at = now;

    // A differential pivot still turns the belts at zero road speed.
    const tracked = Number.isFinite(vehicle.trackYaw);
    const pivot = magnitude(vehicle.trackYaw, 1.6);
    const beltSpeed = Math.max(speed, pivot * 0.745);
    const lift = Math.max(magnitude(throttle, 1), pivot * 0.45);
    const profile = tracked ? ROAD_ENGINES.truck : ROAD_ENGINES[vehicle.kind] ?? ROAD_ENGINES.car;
    const powered = braking || (speed > 0.35 && vehicle.speed * throttle < 0) ? 0 : lift;
    const reverse = vehicle.speed < -0.1;
    this.gear = reverse || cart || pedals || !wheels ? 0 : Number.isInteger(vehicle.driveGear) ? vehicle.driveGear - 1
      : forwardGear(profile, speed, powered, this.gear);
    const rotor = magnitude(vehicle.rotor, 1);
    const stage = magnitude(vehicle.launchCharge, 1);
    const load = Math.max(stage, powered);
    const shift = clamp(vehicle.shiftPulse || 0, -1, 1);
    const voice = this.voice;

    // ---- engine ----
    let pitch, turn, motorLevel, cutoff, lump, rasp, unsteady, tach = 0;
    if (heli) {
      // Two blades at 390 rpm pass 13 times a second; the tail rotor buzzes at about six times that.
      pitch = 3 + rotor * 10.2 + lift * rotor * 0.5;
      turn = pitch * 6.1;
      motorLevel = rotor * (0.36 + lift * 0.12);
      cutoff = 260 + rotor * 1100;
      lump = 0.34; rasp = 5 * rotor; unsteady = 200;
    } else if (pedals) {
      // Only the freewheel ticking while the rider coasts, 24 to a turn of the wheel.
      pitch = 2 + speed * 11; turn = pitch;
      motorLevel = powered < 0.05 && speed > 1 ? 0.014 : 0;
      cutoff = 3200; lump = 0; rasp = 0; unsteady = 0;
    } else if (cart) {
      // An electric golf car: motor whine climbing with the wheels over a gear buzz.
      pitch = 48 + speed * 58 + powered * 10;
      turn = 30 + speed * 21;
      motorLevel = Math.min(0.2, speed * 0.022 + powered * 0.045);
      cutoff = 900 + speed * 190;
      lump = 0.5; rasp = 0.5; unsteady = 300;
    } else if (jet) {
      // Mostly roar: the shaft tone and the fan's whine climb with power.
      pitch = 58 + load * 85;
      turn = pitch * 2.41;
      motorLevel = 0.09 + load * 0.25;
      cutoff = 700 + load * 3600;
      lump = 0.3; rasp = 3.4 + 4 * load; unsteady = 300;
    } else {
      tach = Number.isFinite(vehicle.engineRate) ? clamp((vehicle.engineRate - 0.11) / 0.83, 0, 1.12) : revBand(profile, speed, this.gear, powered);
      let rpm = engineRpm(voice, tracked ? Math.max(tach, pivot * 0.32) : tach);
      const start = this.ignition?.vehicle === vehicle ? this.ignition : null, since = start ? now - start.at : 9;
      if (since > 2) this.ignition = null;
      // It catches, flares past idle and settles.
      if (start && since >= 0) rpm += (voice.red - voice.idle) * 0.17 * Math.exp(-since * 3.2) * (1 - Math.exp(-since * 26));
      pitch = firingRate(voice, rpm);
      turn = pitch / voice.fires;
      const rev = clamp((rpm - voice.idle) / (voice.red - voice.idle), 0, 1);
      // Off the throttle an engine drops by about 10 dB and turns dark and lumpy; under load it opens up with the revs.
      motorLevel = voice.level * (0.115 + 0.075 * rev + load * (0.15 + 0.17 * rev)) * (1 - 0.45 * Math.abs(shift)) * (since < 0 ? 0 : 1);
      const push = clamp(load * 0.72 + rev * 0.28 * (0.35 + load), 0, 1);
      cutoff = voice.shut + (voice.open - voice.shut) * push + pitch * 1.6 + (vehicle.engineTune ? voice.open * 0.12 : 0);
      lump = 1.5 - 0.5 * load - 0.25 * rev;
      rasp = voice.rasp * (0.8 + 2.4 * load) * (0.5 + 0.5 * rev);
      unsteady = 1500 * (1 - rev) + 260;
      this.#whine(voice, vehicle, rev, load, speed, reverse, interior, now);
      if (this.load > 0.6 && load < 0.1 && rev > 0.45) this.#overrun(voice, rev, interior);
      this.load += (load - this.load) * 0.5;
      if (voice === voiceOf({ kind: 'truck' }) && !tracked) {
        // Air brakes let go once a truck has stopped.
        if (speed > 3) this.rolling = true;
        else if (speed < 0.25 && this.rolling) { this.rolling = false; this.#hiss(interior ? 0.15 : 0.28, 0.7, 2600); }
      }
    }
    if (heli || cart || jet) {
      this.whine.filter.frequency.setTargetAtTime(heli ? 2500 + rotor * 2600 : jet ? 1900 + load * 2700 : 700 + speed * 300, now, 0.3);
      this.whine.level.gain.setTargetAtTime(heli ? 0.16 * rotor : jet ? 0.15 + 0.28 * load : Math.min(0.12, speed * 0.016), now, 0.2);
    }
    const quick = Math.abs(shift) > 0.14;
    this.pulse.frequency.setTargetAtTime(pitch, now, quick ? 0.028 : 0.06);
    // A tracked carrier's belts beat on the road instead of the engine's lump.
    const contactRate = beltSpeed / 0.169;
    this.body.frequency.setTargetAtTime(tracked ? Math.max(18, contactRate) : turn, now, quick ? 0.028 : 0.06);
    this.bodyAmount.setTargetAtTime(tracked ? 0.6 + 3 * clamp(beltSpeed / 3, 0, 1) : lump, now, 0.1);
    this.rasp.setTargetAtTime(rasp, now, 0.08);
    this.unsteady.setTargetAtTime(unsteady, now, 0.2);
    this.engine.filter.frequency.setTargetAtTime(cutoff * (interior ? 0.5 : 1), now, 0.09);
    this.engine.level.gain.setTargetAtTime(motorLevel * (interior ? 0.85 : 1), now, quick ? 0.022 : 0.07);

    // ---- tyres and wind ----
    const slip = magnitude(vehicle.lat, 9);
    const aloft = vehicle.air > 0 ? 0 : 1;
    const drift = clamp((slip - 0.7) / 4.2, 0, 1);
    const brakeScrub = braking ? 0.32 * clamp((speed - 3.5) / 9, 0, 1) : 0;
    // Too fast into a corner, the front tyres plough the speed off (drive-character.js cornerHelp). Unheard, the car would seem to brake itself.
    const ploughScrub = Math.abs(vehicle.plough || 0) > 0.1 ? 0.42 * clamp((slowing - 1) / 8, 0, 1) : 0;
    const launchScrub = 0.47 * magnitude(vehicle.launchPull, 1) * clamp(speed * 1.6, 0, 1);
    const skid = !wheels || tracked ? 0 : aloft * ground.scrub * Math.max(launchScrub,
      Math.max(drift, brakeScrub, ploughScrub) * clamp((speed - 1.2) / 4.5, 0, 1));
    // Moving tires lift a film of water off pavement, adding high-frequency noise to the rolling sound.
    const spray = !heli && ground.spray && Number.isFinite(wetness)
      ? ground.spray * clamp(wetness, 0, 1) * clamp((speed - 2) / 20, 0, 1) : 0;
    const roll = heli ? 0 : aloft * (tracked ? Math.min(0.9, 0.05 * beltSpeed + 0.1 * pivot + 0.2 * spray)
      : Math.min(1.5, rollLoudness(ground, speed) * (1 + 0.5 * drift) + 0.15 * spray) * (cart ? 0.6 : 1));
    const tireCenter = tracked ? 218 + contactRate * 2.47 + spray * 270 : ground.center + ground.rate * speed + spray * (480 + 9 * speed);
    this.tire.filter.frequency.setTargetAtTime(tireCenter * (interior ? 0.6 : 1), now, 0.12);
    this.tire.level.gain.setTargetAtTime(roll * (interior ? 0.7 : 1), now, 0.095);
    const grit = heli ? 0 : aloft * (ground.grit * clamp(speed / 16, 0, 1) ** 1.2 * (1 + drift) + 0.085 * spray);
    this.grit.level.gain.setTargetAtTime(grit * (interior ? 0.35 : 1), now, 0.09);
    // Rubber sticking and slipping: a narrow band that wavers, tighter the harder it slides.
    this.scrub.filter.Q.setTargetAtTime(5 + skid * 13, now, 0.065);
    this.scrub.filter.frequency.setTargetAtTime((760 + speed * 9 + (260 + 90 * Math.sin(now * 41)) * skid) * (interior ? 0.85 : 1), now, 0.065);
    this.scrub.level.gain.setTargetAtTime(4.8 * skid * (interior ? 0.55 : 1) * (1 - 0.5 * spray), now, 0.055);
    this.scrub.pan?.setTargetAtTime(drift > 0 ? clamp(vehicle.lat / 14, -0.35, 0.35) : 0, now, 0.09);
    // Wind noise power climbs with the fourth power of speed here (the fifth or sixth in life), so the engine stays with it.
    // It gusts and buffets as well, and sounds rougher when the car goes through it sideways.
    const gust = 1 + clamp((speed - 14) / 40, 0, 1) * (0.13 * Math.sin(now * 2.3) + 0.09 * Math.sin(now * 5.9 + 1)) + 0.25 * drift;
    const rush = (speed / 42) ** 2 * (open ? 0.8 : 0.72) * gust;
    this.air.filter.frequency.setTargetAtTime((open ? 520 : 330) + 21 * speed, now, 0.11);
    this.air.level.gain.setTargetAtTime(Math.min(0.95, rush + (heli ? rotor * 0.2 : 0)) * (interior ? 0.5 : 1), now, 0.12);
  }

  /** Turbo, or the straight-cut gears of reverse. */
  #whine(voice, vehicle, rev, load, speed, reverse, interior, now) {
    this.spool += (load * (0.35 + 0.65 * rev) - this.spool) * (load > this.spool ? 0.06 : 0.12);
    const [from, to, level] = voice.whine ?? [2000, 2000, 0];
    const gears = reverse ? clamp(speed / 4, 0, 1) * 0.02 : 0;
    this.whine.filter.frequency.setTargetAtTime(gears ? 260 + speed * 190 : from + (to - from) * this.spool, now, 0.1);
    this.whine.level.gain.setTargetAtTime((gears || level * this.spool) * 7 * (interior ? 0.6 : 1), now, 0.1);
  }

  /** The throttle snapped shut at high revs: a relief valve, or a soft crackle from a sports exhaust. */
  #overrun(voice, rev, interior) {
    if (voice.whine) this.#hiss((interior ? 0.05 : 0.08) * rev, 0.32, 3400);
    else if (voice.open > 4000) for (let k = 0; k < 3; k++) this.#shot((0.05 + 0.06 * Math.random()) * rev, 2.6 + Math.random(), 0.05 + k * 0.09 + Math.random() * 0.05);
  }
}
