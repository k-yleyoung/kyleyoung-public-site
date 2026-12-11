// Reusable local engine, road, tire scrub and air layers. All sound is synthesised.
import { SURFACE } from './config.js';

const ROAD_ENGINES = Object.freeze({
  car: { idle: 28, range: 88, gearing: 1, brightness: 0, body: 0.39 },
  suv: { idle: 27, range: 80, gearing: 0.96, brightness: -55, body: 0.48 },
  pickup: { idle: 24, range: 74, gearing: 0.89, brightness: -100, body: 0.57 },
  truck: { idle: 19, range: 55, gearing: 0.73, brightness: -180, body: 0.67 },
  police: { idle: 30, range: 94, gearing: 1.06, brightness: 55, body: 0.47 },
  coupe: { idle: 34, range: 125, gearing: 1.18, brightness: 220, body: 0.29 },
  roadster: { idle: 31, range: 115, gearing: 1.12, brightness: 145, body: 0.27 },
  rally: { idle: 33, range: 111, gearing: 1.04, brightness: 128, body: 0.38 },
});
const GEAR_LIMITS = [6.5, 13.5, 23, 34, 52];
const MIX_INTERVAL = 1 / 30;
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

function wave(ctx, harmonics) {
  // Non-sinusoidal firing and blade pulses without the bright edge of a stock sawtooth.
  return ctx.createPeriodicWave(new Float32Array(harmonics.length + 1), Float32Array.of(0, ...harmonics));
}

function contact(surface) {
  switch (surface) {
    case true:
    case SURFACE.ROAD: return ASPHALT;
    case SURFACE.PATH: return PATH;
    case SURFACE.SAND: return SAND;
    case SURFACE.WATER: return WATER;
    default: return GRASS;
  }
}
const ASPHALT = { center: 490, rate: 24, level: 0.0022, scrub: 1, spray: 1 };
const PATH = { center: 580, rate: 21, level: 0.0028, scrub: 0.85, spray: 0.8 };
const GRASS = { center: 190, rate: 17, level: 0.0041, scrub: 0 };
const SAND = { center: 280, rate: 21, level: 0.0056, scrub: 0 };
const WATER = { center: 695, rate: 18, level: 0.0072, scrub: 0 };

export class VehicleAudio {
  constructor(ctx, output) {
    this.ctx = ctx;
    this.engine = outlet(ctx, output, 'lowpass', 460, 0.5);
    this.tire = outlet(ctx, output, 'bandpass', 520, 0.64);
    this.scrub = outlet(ctx, output, 'bandpass', 1800, 4.2, true);
    this.air = outlet(ctx, output, 'lowpass', 370, 0.4);
    this.waves = {
      combustion: wave(ctx, [1, 0.71, 0.39, 0.30, 0.20, 0.16, 0.08]),
      electric: wave(ctx, [1, 0.16, 0.075]),
      rotor: wave(ctx, [1, 0.87, 0.69, 0.49, 0.31, 0.29, 0.21, 0.17, 0.11]),
    };

    const pulse = ctx.createOscillator();
    const body = ctx.createOscillator();
    this.pulse = pulse;
    this.body = body;
    const bodyGain = ctx.createGain();
    this.bodyAmount = bodyGain.gain;
    pulse.frequency.value = 28;
    body.frequency.value = 14;
    pulse.connect(this.engine.filter);
    body.connect(bodyGain).connect(this.engine.filter);
    pulse.start();
    body.start();

    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    for (const lane of [this.tire, this.scrub, this.air]) noise.connect(lane.filter);
    noise.start();
    this.vehicle = null;
    this.waveName = null;
    this.cockpit = false;
    this.gear = 0;
    this.nextMix = 0;
  }

  silence() {
    if (!this.vehicle) return;
    this.vehicle = null;
    const now = this.ctx.currentTime;
    for (const lane of [this.engine, this.tire, this.scrub, this.air]) lane.level.gain.setTargetAtTime(0, now, 0.075);
  }

  update(vehicle, throttle = 0, surface = SURFACE.ROAD, braking = false, cockpit = false, wetness = 0) {
    if (!vehicle || vehicle.wrecked) { this.silence(); return; }
    const now = this.ctx.currentTime;
    if (this.vehicle !== vehicle) {
      this.vehicle = vehicle;
      this.gear = 0;
    } else if (this.cockpit === cockpit && now < this.nextMix) return;
    this.cockpit = cockpit;
    this.nextMix = now + MIX_INTERVAL;

    const speed = magnitude(vehicle.speed, 62);
    const lift = magnitude(throttle, 1);
    const heli = vehicle.kind === 'heli';
    const cart = vehicle.kind === 'cart';
    const open = heli || cart || vehicle.kind === 'roadster';
    const interior = cockpit && !open;
    const waveName = heli ? 'rotor' : cart ? 'electric' : 'combustion';
    if (this.waveName !== waveName) {
      this.waveName = waveName;
      this.pulse.setPeriodicWave(this.waves[waveName]);
    }

    const powered = braking || (speed > 0.35 && vehicle.speed * throttle < 0) ? 0 : lift;
    const profile = ROAD_ENGINES[vehicle.kind] ?? ROAD_ENGINES.car;
    const reverse = vehicle.speed < -0.1;
    const upshift = profile.gearing * (0.88 + 0.22 * powered);
    if (reverse || heli || cart) this.gear = 0;
    else {
      // Dead band keeps the automatic note from hopping between gears around a shift point.
      while (this.gear < GEAR_LIMITS.length - 1 && speed > GEAR_LIMITS[this.gear] * upshift + 0.5) this.gear++;
      while (this.gear > 0 && speed < GEAR_LIMITS[this.gear - 1] * upshift - 1.4) this.gear--;
    }

    const rotor = magnitude(vehicle.rotor, 1);
    const band = clamp(speed / (GEAR_LIMITS[this.gear] * profile.gearing), 0, 1.12);
    const rev = profile.idle + profile.range * 0.76 * band + powered * (28 - Math.min(12, speed * 0.62));
    const pitch = heli ? 12 + rotor * 20 + lift * rotor * 2.5 : cart ? 60 + speed * 16 + powered * 5 : rev;
    const motorLevel = heli ? rotor * (0.065 + lift * 0.032)
      : cart ? Math.min(0.055, speed * 0.005 + powered * 0.006)
      : 0.047 + powered * 0.057 + speed * 0.00065;
    const cutoff = heli ? 230 + rotor * 210 : cart ? 400 + speed * 31
      : 465 + profile.brightness + powered * 720 + 3 * pitch + (vehicle.engineTune ? 85 : 0);
    this.pulse.frequency.setTargetAtTime(pitch, now, 0.075);
    this.body.frequency.setTargetAtTime(pitch * (heli ? 2 : 0.51), now, 0.085);
    this.bodyAmount.setTargetAtTime(heli ? 0.44 : cart ? 0.12 : profile.body * (interior ? 1.12 : 1), now, 0.10);
    this.engine.filter.frequency.setTargetAtTime(cutoff * (interior ? 0.80 : 1), now, 0.105);
    this.engine.level.gain.setTargetAtTime(motorLevel, now, 0.07);

    const ground = contact(surface);
    const slip = magnitude(vehicle.lat, 9);
    const drift = clamp((slip - 0.7) / 4.2, 0, 1);
    const brakeScrub = braking ? 0.32 * clamp((speed - 3.5) / 9, 0, 1) : 0;
    const skid = heli ? 0 : ground.scrub * Math.max(drift, brakeScrub) * clamp((speed - 1.2) / 4.5, 0, 1);
    // Moving tires lift a film of water off pavement, adding high-frequency noise to the rolling sound.
    const spray = !heli && ground.spray && Number.isFinite(wetness)
      ? ground.spray * clamp(wetness, 0, 1) * clamp((speed - 2) / 20, 0, 1) : 0;
    const roll = heli ? 0 : Math.min(0.104, ground.level * (Math.max(0, speed - 0.25) + 1.7 * drift) + 0.027 * spray);
    const tireCenter = ground.center + ground.rate * speed + spray * (480 + 9 * speed);
    const rush = (speed / 42) ** 1.55 * (open ? 0.068 : 0.033);
    this.tire.filter.frequency.setTargetAtTime(tireCenter * (interior ? 0.77 : 1), now, 0.12);
    this.tire.level.gain.setTargetAtTime(roll * (interior ? 0.81 : 1), now, 0.095);
    this.scrub.filter.frequency.setTargetAtTime((1000 + speed * 31 + 780 * skid) * (interior ? 0.73 : 1), now, 0.065);
    this.scrub.level.gain.setTargetAtTime(0.093 * skid * (interior ? 0.75 : 1) * (1 - 0.26 * spray), now, 0.055);
    this.scrub.pan?.setTargetAtTime(drift > 0 ? clamp(vehicle.lat / 14, -0.35, 0.35) : 0, now, 0.09);
    this.air.filter.frequency.setTargetAtTime((open ? 470 : 290) + 15 * speed, now, 0.11);
    this.air.level.gain.setTargetAtTime(Math.min(0.12, rush + (heli ? rotor * 0.02 : 0)) * (interior ? 0.58 : 1), now, 0.12);
  }
}
