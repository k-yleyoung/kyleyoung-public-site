// The player's car makes a street corner with the foot down and the wheel simply held over (vehicle.js with `assist`,
// drive-character.js cornerHelp): too quick for the corner, the front tyres plough the speed off and the engine eases.
// A tap of the wheel, a lane change, half a stick and a driver who works the pedals are left alone, and nobody but the
// player gets it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { VEHICLES, newVehicle, vehicleFeel, vehicleSpec, vehicleStep } from '../../public/golf/js/vehicle.js';
import { CORNER, cornerSpeed } from '../../public/golf/js/drive-character.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { makeWorld } from './helpers.mjs';

const MPH = 0.44704, DEG = 180 / Math.PI;
const road = makeWorld({ paint: () => SURFACE.ROAD });
const CARS = { sedan: ['car'], hatch: ['car', 'x', 'hatchback'], suv: ['suv'], pickup: ['pickup'], police: ['police'], coupe: ['coupe'], roadster: ['roadster'],
  rally: ['rally'], muscle: ['coupe', 'exotic:mustang'], exotic: ['coupe', 'exotic:mclaren'] };
const make = (name, speed = 0) => { const [kind, id = 'x', variant] = CARS[name], v = newVehicle(kind, [0, 0], 0, { id, variant }); v.speed = speed; v.y = 10; return v; };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Is the corner help at work on this car (it has turned past a lane change's angle with the wheel held over)? */
const HELP_AT = (v) => Math.abs(v.plough || 0) > CORNER.lane;

/** A driver on a flat road that never ends: `drive(input)` steps once, `at` is where the car has got to. */
function driver(name, speed, { dt = 1 / 60, assist = true, wetness = 0 } = {}) {
  const v = make(name, speed), at = { x: 0, z: 0, turned: 0, t: 0 };
  let last = v.heading;
  return { v, at, dt, drive(input) {
    const x = v.x, z = v.z;
    vehicleStep(v, input, road, dt, { assist, wetness });
    at.x += v.x - x; at.z += v.z - z; at.t += dt;
    at.turned += wrap(v.heading - last); last = v.heading;
    if (Math.abs(v.x) > 90) v.x -= Math.sign(v.x) * 180;
    if (Math.abs(v.z) > 90) v.z -= Math.sign(v.z) * 180;
  } };
}

/** The wheel held hard over from `mph` until the car has turned a right angle: metres of road it took straight ahead
 *  (heading 0 is +z), the seconds, and the car. Infinity if it has not turned in 12 s. */
function rightAngle(name, mph, pedal = { throttle: 1 }, near) {
  const d = driver(name, mph * MPH, near);
  for (let i = 0; i < 20; i++) d.drive({ throttle: .3 }); // settled on its springs, going straight
  const z0 = d.at.z, t0 = d.at.t; d.at.turned = 0;
  while (d.at.t - t0 < 12 && Math.abs(d.at.turned) < Math.PI / 2) d.drive({ steer: 1, ...pedal });
  return { ahead: Math.abs(d.at.turned) < Math.PI / 2 ? Infinity : Math.abs(d.at.z - z0), seconds: d.at.t - t0, v: d.v };
}

test('foot flat and the wheel held over, every car turns a right angle in the room a street corner has', () => {
  // What the same turn took before: 28 to 44 m of road from 30 mph, 45 to 69 m from 40 and 84 to 128 m from 60, because
  // the car went on gaining speed all the way round.
  for (const name of Object.keys(CARS)) {
    const from30 = rightAngle(name, 30), from40 = rightAngle(name, 40), from60 = rightAngle(name, 60);
    const say = `${name}: ${from30.ahead.toFixed(1)} m, ${from40.ahead.toFixed(1)} m, ${from60.ahead.toFixed(1)} m`;
    assert.ok(from30.ahead < 19.5, say);
    assert.ok(from40.ahead < 26.5, say);
    assert.ok(from60.ahead < 50, say);
    assert.ok(from30.ahead < from40.ahead && from40.ahead < from60.ahead, say); // slowing down first still pays
  }
});

test('held over, a car settles at the speed its tyres take a street corner at, and goes round on it', () => {
  for (const name of Object.keys(CARS)) {
    const d = driver(name, 60 * MPH);
    for (let i = 0; i < 6 * 60; i++) d.drive({ throttle: 1, steer: 1 });
    let speed = 0, turn = 0, most = 0, n = 0;
    for (let i = 0; i < 2 * 60; i++) { d.drive({ throttle: 1, steer: 1 }); speed += Math.hypot(d.v.speed, d.v.lat); turn += Math.abs(d.v.yawRate); most = Math.max(most, Math.abs(d.v.slip) * DEG); n++; }
    const s = vehicleSpec(d.v), corner = cornerSpeed(s, vehicleFeel(d.v));
    const say = `${name}: ${(speed / n).toFixed(1)} m/s on ${(speed / turn).toFixed(1)} m, corner speed ${corner.toFixed(1)}`;
    // A car made to slide ends up holding its own slide instead (the rally car), at that slide's pace: before, held
    // over from 60 mph, these cars went round on 140 to 235 m at 60 to 135 mph.
    if (d.v.drift > .5) { assert.ok(speed / n < 1.15 * vehicleFeel(d.v).pace && speed / turn < 40 && most < 30, `${say}, ${most.toFixed(0)} degrees`); continue; }
    // A car whose throttle is meant to break the rear away (the muscle car) is left its engine a little longer.
    const feel = vehicleFeel(d.v), late = CORNER.slide * Math.min(1, Math.max(0, (feel.loose - 1) / 1.4));
    assert.ok(speed / n > .8 * corner && speed / n < (1.15 + late) * corner, say);
    // ...on its tyres, not running wide: the cornering it does is most of what they hold.
    const cornering = (speed / n) * (turn / n);
    assert.ok(cornering > .7 * CORNER.use * s.grip * feel.grip, `${say}, ${cornering.toFixed(1)} m/s2`);
    assert.ok(speed / turn < 1.6 * CORNER.radius, say);
  }
});

test('a driver who lifts or feeds the throttle in drives the corner himself', () => {
  for (const name of Object.keys(CARS)) {
    for (const throttle of [0, .35, .6]) {
      const d = driver(name, 45 * MPH);
      for (let i = 0; i < 150; i++) { d.drive({ throttle, steer: 1 }); assert.ok(!d.v.plough, `${name} at ${throttle}`); }
    }
    // Lifting in the middle of a helped corner gives the car back within a moment.
    const d = driver(name, 45 * MPH);
    for (let i = 0; i < 60; i++) d.drive({ throttle: 1, steer: 1 });
    for (let i = 0; i < 20; i++) d.drive({ throttle: 0, steer: 1 });
    assert.ok(!d.v.plough, `${name} after lifting: ${d.v.plough}`);
  }
});

test('a tap of the wheel costs nothing and a lane change at 65 mph next to nothing', () => {
  for (const name of Object.keys(CARS)) {
    const straight = driver(name, 65 * MPH), tap = driver(name, 65 * MPH), lane = driver(name, 65 * MPH);
    for (let i = 0; i < 120; i++) {
      straight.drive({ throttle: 1 });
      tap.drive({ throttle: 1, steer: i < 12 ? 1 : 0 });
      lane.drive({ throttle: 1, steer: i < 24 ? 1 : i < 48 ? -1 : 0 });
      if (i < 12) assert.ok(!HELP_AT(tap.v), `${name} tap`);
    }
    // The tyres' own drag in a swerve was there before (0.3 to 0.8 m/s for these cars); the help adds little to it.
    assert.ok(straight.v.speed - tap.v.speed < .5, `${name} tap: ${(straight.v.speed - tap.v.speed).toFixed(2)} m/s`);
    assert.ok(straight.v.speed - lane.v.speed < 2, `${name} lane change: ${(straight.v.speed - lane.v.speed).toFixed(2)} m/s`);
    assert.ok(Math.abs(lane.at.x) > 1.4, `${name} moved over ${lane.at.x.toFixed(1)} m`); // and it is one
  }
});

test('half a stick through a fast bend is left alone, and so is a car that is not too quick for the corner', () => {
  for (const name of Object.keys(CARS)) {
    const bend = driver(name, 50 * MPH);
    for (let i = 0; i < 180; i++) { bend.drive({ throttle: 1, steer: .5 }); assert.ok(!bend.v.plough, name); }
    assert.ok(bend.v.speed > 50 * MPH, `${name}: ${bend.v.speed.toFixed(1)} m/s`);
    const slow = driver(name, 6);
    for (let i = 0; i < 45; i++) slow.drive({ throttle: .2, steer: 1 });
    assert.ok(Math.hypot(slow.v.speed, slow.v.lat) > 5, `${name} from 6 m/s: ${slow.v.speed.toFixed(1)}`);
  }
});

test('braking and the handbrake are the driver\'s own: the help stays out of both', () => {
  for (const name of ['sedan', 'coupe', 'muscle']) {
    const braked = driver(name, 50 * MPH), pulled = driver(name, 50 * MPH);
    for (let i = 0; i < 60; i++) {
      braked.drive({ brake: true, steer: 1 }); assert.ok(!braked.v.plough, `${name} braking`);
      pulled.drive({ throttle: .3, steer: 1, handbrake: true }); assert.ok(!pulled.v.plough, `${name} handbrake`);
    }
  }
});

test('traffic, police and everyone else without the player\'s assist drive as before', () => {
  for (const name of Object.keys(CARS)) {
    const d = driver(name, 50 * MPH, { assist: false });
    for (let i = 0; i < 180; i++) d.drive({ throttle: 1, steer: 1 });
    assert.equal(d.v.plough, undefined, name);
    assert.ok(d.v.speed > 50 * MPH - 3, `${name}: ${d.v.speed.toFixed(1)} m/s`);
  }
  // Carts, tracked carriers and big trucks without a character keep their own steering too.
  for (const kind of Object.keys(VEHICLES)) {
    if (kind === 'heli') continue;
    const v = newVehicle(kind, [0, 0], 0, { id: 'x' });
    if (vehicleFeel(v)) continue;
    v.speed = Math.min(12, VEHICLES[kind].topSpeed); v.y = 10;
    for (let i = 0; i < 120; i++) vehicleStep(v, { throttle: 1, steer: 1 }, road, 1 / 60, { assist: true });
    assert.equal(v.plough, undefined, kind);
  }
});

test('the same corner at 30, 60 and 144 frames a second', () => {
  for (const name of ['sedan', 'coupe', 'pickup']) {
    const [a, b, c] = [1 / 30, 1 / 60, 1 / 144].map((dt) => rightAngle(name, 45, { throttle: 1 }, { dt }).ahead);
    assert.ok(Math.abs(a - b) < .12 * b && Math.abs(c - b) < .12 * b, `${name}: ${a.toFixed(1)}, ${b.toFixed(1)}, ${c.toFixed(1)} m`);
  }
});

test('on a wet road the corner speed is lower, and the car is brought down to that', () => {
  for (const name of ['sedan', 'coupe']) {
    const dry = driver(name, 50 * MPH), wet = driver(name, 50 * MPH, { wetness: 1 });
    for (let i = 0; i < 6 * 60; i++) { dry.drive({ throttle: 1, steer: 1 }); wet.drive({ throttle: 1, steer: 1 }); }
    if (dry.v.drift > .5 || wet.v.drift > .5) continue;
    assert.ok(wet.v.speed < dry.v.speed - .3, `${name}: wet ${wet.v.speed.toFixed(1)}, dry ${dry.v.speed.toFixed(1)}`);
  }
});
