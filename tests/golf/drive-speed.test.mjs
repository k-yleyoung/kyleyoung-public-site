// The feel of speed (drive-motion.js, drive-passes.js, drive-play.js): small, bounded, off with reduced motion.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as motion from '../../public/golf/js/drive-motion.js';
import { RideMotion, roadCamera } from '../../public/golf/js/drive-motion.js';
import { PASS, passes, passLoudness } from '../../public/golf/js/drive-passes.js';
import { DrivePlay } from '../../public/golf/js/drive-play.js';
import { newVehicle, VEHICLES } from '../../public/golf/js/vehicle.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { makeWorld } from './helpers.mjs';

const MPH = 0.44704;
const peak = (car, seconds = 4, dt = 1 / 60) => {
  const m = new RideMotion();
  let most = 0;
  for (let t = 0; t < seconds; t += dt) { m.step(car, dt); most = Math.max(most, Math.abs(m.pitch), Math.abs(m.bank)); }
  return most;
};

// Kyle, 27 Dec 2026: "get rid of that camera shake when driving i dont like it".
test('the picture does not shake while driving: steady at every speed, sliding or not, and there is no ground roughness left to shake it', () => {
  for (const mph of [0, 20, 45, 60, 100, 130]) {
    assert.equal(peak({ speed: mph * MPH, lat: 0, yawRate: 0 }), 0, `${mph} mph`);
    assert.equal(peak({ speed: mph * MPH, lat: 9, yawRate: 0 }), 0, `${mph} mph, sliding`);
  }
  assert.equal(motion.ROUGH, undefined);
  assert.equal(DrivePlay.prototype.rough, undefined);
  assert.equal(new RideMotion().roll, undefined, 'nothing rolls the picture from side to side');
});

test('a landing drops the picture once and lets it settle; a bend leans it into the turn', () => {
  const m = new RideMotion(), car = { speed: 20, lat: 0, yawRate: 0, air: 1 };
  for (let i = 0; i < 30; i++) m.step(car, 1 / 60);
  assert.equal(m.pitch, 0);
  car.air = 0; car.landed = 6;
  let low = 0;
  for (let i = 0; i < 90; i++) { m.step(car, 1 / 60); low = Math.min(low, m.pitch); }
  assert.ok(low < -.004 && low > -.02, `${low}`);
  assert.ok(Math.abs(m.pitch) < 2e-4, 'and it is level again');
  const bend = (yawRate) => { const b = new RideMotion(); for (let i = 0; i < 120; i++) b.step({ speed: 25, lat: 0, yawRate }, 1 / 60); return b.bank; };
  assert.ok(bend(.4) > .01 && bend(.4) < .022 && Math.abs(bend(.4) + bend(-.4)) < 1e-9);
});

test('the chase camera falls back under power, closes up under braking, sits lower at speed and follows a held slide', () => {
  const cam = { yaw: 0, idle: 3 }, car = { id: 'a', speed: 0, heading: 0 };
  let view, back = 0;
  for (let i = 0; i < 300; i++) { car.speed = i / 300 * 40; view = roadCamera(cam, car, 1 / 60, false, false); back = Math.max(back, view.extension); }
  const fast = view;
  assert.ok(back > .7 && back < 1.6, `${back}`);
  assert.ok(fast.tilt < -.035 && fast.wide > 8);
  for (let i = 0; i < 60; i++) { car.speed -= 9 / 60; view = roadCamera(cam, car, 1 / 60, false, false); }
  assert.ok(view.extension < fast.extension - .6);
  const look = (drift) => { const c = { yaw: 0, idle: 3 }; for (let i = 0; i < 120; i++) roadCamera(c, { id: 'b', speed: 18, heading: 0, slip: -.8, drift }, 1 / 60, false, false); return c.yaw; };
  assert.ok(look(1) < look(0) - .15, 'turned further toward the way it is going');
  const calm = { yaw: 0, idle: 3 };
  for (let i = 0; i < 120; i++) view = roadCamera(calm, { id: 'c', speed: i / 3, heading: 0 }, 1 / 60, true, false);
  assert.deepEqual(view, { wide: 0, extension: 0, tilt: 0, lead: 0 });
});

test('something passed is noticed once, on its side, with the gap and how fast it went by', () => {
  const v = newVehicle('car', [0, 0], 0, { id: 'x' });
  v.speed = 25;
  const near = VEHICLES.car.width / 2 + 1 + VEHICLES.car.width / 2;
  const cars = [{ kind: 'car', x: near, z: -20, y: 0, heading: Math.PI, speed: 15 }, { kind: 'car', x: -near, z: -30, y: 0, heading: 0, speed: 0 },
    { kind: 'car', x: 2.9, z: -25, y: 0, heading: 0, speed: 24 }, { kind: 'car', x: 9, z: -20, y: 0, heading: 0, speed: 0 }];
  const seen = [];
  for (let i = 0; i < 90; i++) {
    v.z -= 25 / 60;
    for (const c of cars) c.z -= Math.cos(c.heading) * c.speed / 60;
    for (const p of passes(v, 1 / 60, { cars, posts: [{ x: 2, z: -14 }] })) seen.push({ ...p });
  }
  assert.deepEqual(seen.map((p) => [p.kind, p.side]), [['car', 1], ['post', 1], ['car', -1]]);
  assert.ok(Math.abs(seen[0].gap - 1) < .05 && Math.abs(seen[0].closing - 40) < .01);
  assert.ok(Math.abs(seen[2].closing - 25) < .01);
  assert.ok(passLoudness(seen[0]) > passLoudness(seen[2]) && passLoudness(seen[0]) <= 1);
  v.speed = PASS.speed - 1;
  assert.equal(passes(v, 1 / 60, { cars }).length, 0);
});

test('a straight drive and reduced motion leave the camera where it was placed; a fast bend leans it; the sound of passing things stays', () => {
  const world = makeWorld({ paint: () => SURFACE.ROAD });
  const turned = [], heard = [];
  const r = { world, course: world.course, cam: {}, aiming: false, reducedMotion: { matches: true }, player: { mode: 'vehicle' }, game: { sound: { passBy: (...a) => heard.push(a) } },
    camera: { rotateX: (a) => turned.push(a), rotateZ: (a) => turned.push(a) } };
  const v = newVehicle('car', [0, 0], 0, { id: 'x' });
  v.speed = 30;
  r.seatedIn = () => v;
  const play = new DrivePlay(r), cars = [{ kind: 'car', x: 2.6, z: -10, y: v.y, heading: 0, speed: 0 }];
  const drive = () => { v.z = 0; for (let i = 0; i < 40; i++) { v.z -= .5; play.step(v, 1 / 60, cars); play.frame(1 / 60); } };
  drive();
  assert.equal(turned.length, 0);
  assert.equal(heard.length, 1);
  assert.ok(heard[0][0] === 1 && heard[0][1] > .2);
  r.reducedMotion.matches = false;
  drive();
  assert.equal(turned.length, 0, 'straight down a road at 67 mph: not turned at all');
  for (const ground of [SURFACE.ROUGH, SURFACE.SAND, SURFACE.PATH]) {
    const rough = makeWorld({ paint: () => ground });
    r.world = rough; r.course = rough.course;
    drive();
    assert.equal(turned.length, 0, `nor on ground ${ground}`);
  }
  v.yawRate = .4;
  drive();
  assert.ok(turned.length > 0 && turned.every((a) => Math.abs(a) < .03), 'the lean into a bend stays');
  r.reducedMotion.matches = true; turned.length = 0;
  drive();
  assert.equal(turned.length, 0);
});
