import assert from 'node:assert/strict';
import test from 'node:test';
import { Sound } from '../../public/golf/js/audio.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { Roam } from '../../public/golf/js/roam.js';
import { StreetAudio, streetPosition } from '../../public/golf/js/street-audio.js';

class Param {
  value = 0;
  target = null;

  setTargetAtTime(value) {
    assert.ok(Number.isFinite(value));
    this.target = value;
  }
}

class AudioNode {
  gain = new Param();
  frequency = new Param();
  Q = new Param();
  pan = new Param();

  connect(node) { return node; }
  start() {}
  setPeriodicWave(wave) { this.wave = wave; }
}

function context() {
  return {
    currentTime: 0, sampleRate: 4000, oscillators: 0, sources: 0, destination: new AudioNode(),
    createGain: () => new AudioNode(),
    createBiquadFilter: () => new AudioNode(),
    createStereoPanner: () => new AudioNode(),
    createOscillator() { this.oscillators++; return new AudioNode(); },
    createBufferSource() { this.sources++; return new AudioNode(); },
    createPeriodicWave: (_real, imaginary) => imaginary,
    createBuffer: (_channels, length) => ({ getChannelData: () => new Float32Array(length) }),
  };
}

function soundFixture() {
  const sound = new Sound();
  sound.ctx = context();
  sound.master = sound.ctx.createGain();
  const mix = (vehicle, throttle = 0, surface = SURFACE.ROAD, braking = false, cockpit = false, wetness = 0) => {
    sound.ctx.currentTime += 0.05;
    sound.drive(vehicle, throttle, surface, braking, cockpit, wetness);
    return sound.roadSound;
  };
  return { sound, mix };
}

test('engine loads under power and changes gears without hopping around a shift point', () => {
  const { sound, mix } = soundFixture();
  const car = { kind: 'car', speed: 0, lat: 0 };
  mix(null);
  mix({ ...car, wrecked: true });
  assert.equal(sound.ctx.oscillators, 0);

  const mixer = mix(car);
  const idle = mixer.pulse.frequency.target;
  car.speed = 6.4;
  mix(car, 1);
  const first = mixer.pulse.frequency.target;
  assert.ok(first > idle + 65);

  car.speed = 8;
  mix(car, 1);
  assert.equal(mixer.gear, 1);
  assert.ok(mixer.pulse.frequency.target < first - 15);
  car.speed = 7.1;
  mix(car, 1);
  assert.equal(mixer.gear, 1);
  const powered = mixer.engine.level.gain.target;
  mix(car, -1, SURFACE.ROAD, true);
  assert.ok(mixer.engine.level.gain.target < powered);

  const coupe = { ...car, kind: 'coupe', speed: 14 };
  mix(coupe, 0.7);
  const bright = mixer.engine.filter.frequency.target;
  mix({ ...coupe, kind: 'truck' }, 0.7);
  assert.ok(mixer.engine.filter.frequency.target < bright - 250);
  assert.equal(sound.ctx.oscillators, 2);
  assert.equal(sound.ctx.sources, 1);
});

test('footfalls reuse a short buffer per surface and respond to stride effort', () => {
  const { sound } = soundFixture();
  const ctx = sound.ctx;
  const sources = [];
  ctx.state = 'running';
  ctx.createBufferSource = () => {
    const source = new AudioNode();
    source.playbackRate = new Param();
    sources.push(source);
    return source;
  };
  sound.footfall(SURFACE.ROAD, 1.9, 0);
  sound.footfall(SURFACE.PATH, 5.6, 1);
  sound.footfall(SURFACE.ROUGH, 1.9, 0);
  sound.footfall(SURFACE.BUILDING, 1.9, 1);
  assert.equal(sources[0].buffer, sources[1].buffer);
  assert.notEqual(sources[0].buffer, sources[2].buffer);
  assert.notEqual(sources[2].buffer, sources[3].buffer);
  assert.ok(sources[1].playbackRate.value > sources[0].playbackRate.value);
  sound.setEnabled(false);
  sound.footfall(SURFACE.SAND, 1.9, 1);
  assert.equal(sources.length, 4);
});

test('rain uses one reusable sound bed and is filtered under cover', () => {
  const { sound } = soundFixture();
  sound.rain(0);
  assert.equal(sound.ctx.sources, 0);
  sound.rain(0.85);
  const { air, roof } = sound.rainMix;
  const airGain = air.level.gain.target;
  const openCutoff = air.filter.frequency.target;
  assert.ok(airGain > 0.10);
  assert.equal(roof.level.gain.target, 0);
  sound.rain(0.85, 0.65);
  assert.ok(air.filter.frequency.target < openCutoff);
  assert.ok(air.level.gain.target < airGain);
  assert.ok(roof.level.gain.target > 0);
  assert.equal(sound.ctx.sources, 1);
  sound.setEnabled(false);
  assert.equal(air.level.gain.target, 0);
  assert.equal(roof.level.gain.target, 0);
});

test('enclosed driver view filters the road and wind but an open car keeps its outdoor mix', () => {
  const { sound, mix } = soundFixture();
  const car = { kind: 'car', speed: 24, lat: 0 };
  const mixer = mix(car, 0.45);
  const exterior = mixer.tire.filter.frequency.target;
  const wind = mixer.air.level.gain.target;
  sound.drive(car, 0.45, SURFACE.ROAD, false, true);
  assert.ok(mixer.tire.filter.frequency.target < exterior);
  assert.ok(mixer.air.level.gain.target < wind);
  const roadster = { ...car, kind: 'roadster' };
  mix(roadster, 0.45);
  const openWind = mixer.air.level.gain.target;
  sound.drive(roadster, 0.45, SURFACE.ROAD, false, true);
  assert.equal(mixer.air.level.gain.target, openWind);
});

test('rolling on wet pavement adds a speed-dependent hiss through the existing tire lane', () => {
  const { sound, mix } = soundFixture();
  const car = { kind: 'car', speed: 20, lat: 0 };
  const sample = (surface, wetness, cockpit = false) => {
    const mixer = mix(car, -0.5, surface, true, cockpit, wetness);
    return {
      center: mixer.tire.filter.frequency.target,
      roll: mixer.tire.level.gain.target,
      scrub: mixer.scrub.level.gain.target,
    };
  };
  for (const surface of [SURFACE.ROAD, SURFACE.PATH]) {
    const dry = sample(surface, 0);
    const damp = sample(surface, 0.5);
    const wet = sample(surface, 1);
    assert.ok(wet.center > damp.center + 150 && damp.center > dry.center + 150);
    assert.ok(wet.roll > damp.roll && damp.roll > dry.roll && wet.scrub < dry.scrub);
    assert.deepEqual(sample(surface, 3), wet);
    assert.deepEqual(sample(surface, Infinity), dry);
    assert.ok(sample(surface, 1, true).roll < wet.roll);
  }
  for (const surface of [SURFACE.SAND, SURFACE.ROUGH, SURFACE.WATER]) {
    assert.deepEqual(sample(surface, 1), sample(surface, 0));
  }
  car.speed = 0;
  assert.equal(sample(SURFACE.ROAD, 1).roll, 0);
  car.speed = 20;
  car.kind = 'heli';
  assert.equal(sample(SURFACE.ROAD, 1).roll, 0);
  assert.equal(sound.ctx.sources, 1);
});

test('front tyres squeal while they scrub off the speed of a corner taken too fast, and only then', () => {
  const { mix } = soundFixture();
  // drive-character.js cornerHelp: `plough` is the turn made with the foot down and the wheel hard over.
  const car = { kind: 'car', speed: 22, lat: 0.4, plough: 0.26 };
  const mixer = mix(car, 1), squeal = () => mixer.scrub.level.gain.target;
  assert.equal(squeal(), 0, 'nothing yet to tell the speed by');
  car.speed -= 0.45; mix(car, 1);
  const hard = squeal();
  assert.ok(hard > 0.5);
  car.speed -= 0.1; mix(car, 1);
  assert.ok(squeal() > 0 && squeal() < hard / 2, 'softer as the car comes down to the speed of the corner');
  mix(car, 1);
  assert.equal(squeal(), 0, 'round it at a steady speed');
  car.plough = 0.05; car.speed -= 0.45; mix(car, 1);
  assert.equal(squeal(), 0, 'a lane change');
  car.plough = 0.26; car.speed -= 0.45; mix(car, 1, SURFACE.ROUGH);
  assert.equal(squeal(), 0, 'grass');
});

test('brake and drift feedback follow grip, and rotor, tires and mute states stay separate', () => {
  const { sound, mix } = soundFixture();
  const car = { kind: 'car', speed: 20, lat: 0 };
  const mixer = mix(car);
  const pavedRoll = mixer.tire.level.gain.target;
  const pavedCutoff = mixer.tire.filter.frequency.target;
  assert.equal(mixer.scrub.level.gain.target, 0);

  mix(car, -0.9, SURFACE.ROAD, true);
  const braking = mixer.scrub.level.gain.target;
  assert.ok(braking > 0.015);
  car.lat = 5.4;
  mix(car, 0.45);
  assert.ok(mixer.scrub.level.gain.target > braking);
  assert.ok(mixer.scrub.pan.target > 0.2);
  mix(car, 0.45, SURFACE.ROUGH);
  assert.equal(mixer.scrub.level.gain.target, 0);
  assert.ok(mixer.tire.level.gain.target > pavedRoll);
  assert.ok(mixer.tire.filter.frequency.target < pavedCutoff);
  mix(car, 0.45, SURFACE.WATER);
  assert.ok(mixer.tire.filter.frequency.target > pavedCutoff);

  const heli = { kind: 'heli', speed: 0, rotor: 0 };
  mix(heli);
  assert.equal(mixer.engine.level.gain.target, 0);
  heli.rotor = 1;
  mix(heli, 0.7);
  assert.ok(mixer.engine.level.gain.target > 0.07);
  assert.ok(mixer.air.level.gain.target > 0);
  assert.equal(mixer.tire.level.gain.target, 0);

  sound.setEnabled(false);
  for (const lane of [mixer.engine, mixer.tire, mixer.scrub, mixer.air]) assert.equal(lane.level.gain.target, 0);
  assert.equal(sound.master.gain.target, 0);
  sound.setEnabled(true);
  assert.equal(sound.master.gain.target, 0.5);
  mix(null);
  assert.equal(mixer.engine.level.gain.target, 0);
});

test('traffic enters a bounded stereo mix using velocity relative to the listener', () => {
  const ctx = context();
  const street = new StreetAudio(ctx, ctx.destination);
  const listener = { x: 0, y: 1.5, z: 0, groundY: 0, yaw: 0 };
  const approaching = { id: 'approaching', x: 12, z: 20, heading: 0, speed: 16, kind: 'pickup' };
  const cars = [approaching, ...Array.from({ length: 7 }, (_, i) => ({ id: i, x: 14 + i, z: -5 - i, heading: Math.PI, speed: 10 }))];
  const hear = streetPosition(approaching, listener, 95);
  assert.ok(hear.pan > 0);
  assert.ok(hear.doppler > 1);
  assert.ok(streetPosition(approaching, { ...listener, vz: 14 }, 95).doppler > hear.doppler);
  assert.ok(streetPosition(approaching, { ...listener, vz: -14 }, 95).doppler < hear.doppler);
  assert.equal(streetPosition(approaching, { ...listener, y: 150 }, 95), null);

  const responder = { siren: true, vehicle: approaching };
  street.update(listener, cars, [responder], 99);
  assert.equal(street.motors.length, 4);
  const outdoors = street.siren.level.gain.target;
  assert.ok(outdoors > 0);
  ctx.currentTime += 0.1;
  street.update({ ...listener, cabin: true }, cars, [responder], 2);
  assert.equal(street.motors.filter(voice => voice.id !== null).length, 2);
  assert.ok(street.siren.level.gain.target < outdoors);
  street.update(null);
  assert.equal(street.bus.gain.target, 0);
  assert.ok(street.motors.every(voice => voice.level.gain.target === 0));
  street.update(listener, cars, [], 2);
  assert.equal(street.bus.gain.target, 1);
  assert.equal(street.siren.level.gain.target, 0);
});

test('the roam audio call forwards real tire surfaces and mutes the world in menus and indoors', () => {
  const player = { mode: 'vehicle', x: 24, y: 62, z: -51, heading: Math.PI / 2 };
  const vehicle = { kind: 'pickup', speed: 13, lat: 1.5, heading: player.heading, x: 24, z: -51 };
  const drives = [], street = [], radio = [];
  const sound = { drive: (...args) => drives.push(args), street: (...args) => street.push(args) };
  const cars = [{ id: 10 }], units = [{ id: 'patrol' }];
  const roam = Object.assign(Object.create(Roam.prototype), {
    player, game: { sound }, avatar: { vx: 0, vz: 0 }, cam: { yaw: 0.5 }, tier: 'low',
    driveLoad: 0.9, driveBraking: true, town: { driveAudio: (...args) => radio.push(args) },
    world: { streetSurfaceAt: () => SURFACE.PATH, heightAt: () => 60 },
    systems: { traffic: { cars }, police: { units } },
  });

  roam.updateCityAudio(vehicle, true);
  assert.deepEqual(drives[0], [vehicle, 0.9, SURFACE.PATH, true]);
  const [listener, traffic, responders, budget] = street[0];
  assert.equal(listener.vx, 13);
  assert.ok(Math.abs(listener.vz - 1.5) < 1e-9);
  assert.equal(listener.cabin, true);
  assert.equal(listener.yaw, 0.5);
  assert.equal(traffic, cars);
  assert.equal(responders, units);
  assert.equal(budget, 2);
  assert.equal(radio[0][1], true);

  roam.updateCityAudio(vehicle, false);
  assert.deepEqual(drives[1], [null]);
  assert.deepEqual(street[1], [null]);
  assert.equal(radio[1][1], false);
  player.mode = 'interior';
  roam.updateCityAudio(null, true);
  assert.deepEqual(street[2], [null]);
});
