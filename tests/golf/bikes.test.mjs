// Motorcycles: riding rules, the rider's body, controls and the size of the models.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VEHICLES, newVehicle, vehicleStep, seatPosition } from '../../public/golf/js/vehicle.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { BIKES, BIKE_KINDS, isBike, isPedalled, steered } from '../../public/golf/js/bike-designs.js';
import { RIDING } from '../../public/golf/js/bike-dynamics.js';
import { Rider, place } from '../../public/golf/js/bike-pose.js';
import { bikeHint, bikeWeight, drawRiders, onBike, spillDamage, throwRider, trafficRide } from '../../public/golf/js/bike-ride.js';
import { BIKE_DESIGNS, bikeLamps, bikeStance, bikeWheelMatrix, liftOf, packStance, roadLift } from '../../public/golf/js/bike-view.js';
import { VOICES, engineOrders, voiceOf } from '../../public/golf/js/engine-voice.js';
import { ROAD_ENGINES } from '../../public/golf/js/drive-gears.js';
import { VehicleViews, vehicleGeometry, vehicleSeatOffsets } from '../../public/golf/js/vehicles-view.js';
import { newAvatar } from '../../public/golf/js/avatar.js';
import { newPlayer } from '../../public/golf/js/roam-core.js';
import { Traffic, buildLanes } from '../../public/golf/js/traffic.js';
import { parkedBikes, modelOf, trafficBike, wireKind } from '../../public/golf/js/bike-places.js';
import { VEHICLE_KINDS, packVehicle, unpackVehicle } from '../../public/golf/js/roam-sync.js';
import { RoamNet } from '../../public/golf/js/roam-net.js';
import { PLANS } from '../../public/golf/js/car-theft-net.js';
import * as theft from '../../public/golf/js/car-theft-rules.js';
import { passingCar } from '../../public/golf/js/street-audio.js';
import { makeWorld } from './helpers.mjs';

const ground = (code, height) => makeWorld({ paint: () => code, height });
const ROAD = ground(SURFACE.ROAD), GRASS = ground(SURFACE.ROUGH);
const MOTOR = BIKE_KINDS.filter((kind) => !isPedalled(kind)), PEDAL = BIKE_KINDS.filter(isPedalled);
const seeded = (n) => () => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 | 0; return ((n ^ (n >>> 14)) >>> 0) / 4294967296; };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Ride for `seconds`; `script(t, v)` is the input. Kept inside the small test world by moving it back, level ground only. */
function ride(kind, speed, script, seconds, { world = ROAD, wetness = 0, others = [], roll = false } = {}) {
  const v = newVehicle(kind, [0, 0], Math.PI / 2, { id: 'me' }), log = [];
  vehicleStep(v, {}, world, 1 / 60);
  v.driver = 'me'; v.speed = speed;
  if (speed) { v.lean = 0; v.stand = 0; }
  let spill = null;
  for (let i = 0; i < seconds * 60; i++) {
    vehicleStep(v, v.driver ? script(i / 60, v) : {}, world, 1 / 60, { assist: true, wetness, others });
    if (v.spill && !spill) { spill = { why: v.spill, t: i / 60, thrown: v.flung, speed: v.speed }; v.driver = null; }
    if (!roll) for (const axis of ['x', 'z']) if (Math.abs(v[axis]) > 120) v[axis] -= Math.sign(v[axis]) * 240;
    log.push({ t: i / 60, speed: v.speed, lean: v.lean, yaw: v.yawRate, wheelie: v.wheelie || 0, foot: v.foot || 0, air: v.air || 0, y: v.y, crank: v.crank, slip: Math.abs(Math.atan2(v.lat, Math.max(5, Math.abs(v.speed)))) });
  }
  for (const k of ['x', 'y', 'z', 'speed', 'lean', 'pitch', 'roll', 'heading']) assert.ok(Number.isFinite(v[k]), `${kind} ${k}`);
  return { v, log, spill, max: (k) => Math.max(...log.map((r) => r[k])), min: (k) => Math.min(...log.map((r) => r[k])) };
}

test('a bike pulls away, holds its line and stops with a foot down', () => {
  for (const [kind, quick] of [['cruiser', 24], ['dirtbike', 26], ['sportbike', 34], ['standard', 20], ['mountainbike', 8], ['bicycle', 6.5]]) {
    const r = ride(kind, 0, (t) => ({ throttle: t < 5 ? 1 : -1, steer: 0 }), 11);
    assert.equal(r.spill, null, kind);
    assert.ok(r.max('speed') > quick && r.max('speed') < VEHICLES[kind].topSpeed, `${kind} reached ${r.max('speed')}`);
    assert.ok(Math.abs(wrap(r.v.heading - Math.PI / 2)) < 0.02);
    const stop = r.log.find((q) => q.t > 5 && Math.abs(q.speed) < 0.1);
    assert.ok(stop, `${kind} stops`);
    const stood = r.log.find((q) => q.t > stop.t + 0.25);
    assert.ok(Math.abs(stop.foot) > 0.3 && Math.abs(stood.foot) > 0.8, `${kind} foot ${stop.foot}, then ${stood.foot}`);
    assert.ok(Math.abs(stop.lean) < 0.12);
  }
});

test('in a bend the lean balances the turn, to the side it turns, and no further than the bike allows', () => {
  for (const kind of BIKE_KINDS) for (const side of [-1, 1]) {
    const pace = isPedalled(kind) ? 7.5 : 15, r = ride(kind, pace, (t, v) => ({ throttle: v.speed < pace ? 0.6 : 0.1, steer: side }), 4);
    assert.equal(r.spill, null, `${kind} stays up`);
    const steady = r.log.slice(-40), mean = (f) => steady.reduce((s, q) => s + f(q), 0) / steady.length;
    const lean = mean((q) => q.lean), pull = Math.atan(mean((q) => q.yaw * q.speed) / 9.81);
    assert.ok(lean * side > 0.4, `${kind} leans ${lean}`);
    assert.ok(Math.abs(lean) <= VEHICLES[kind].leanMax + 0.02);
    assert.ok(Math.abs(lean - pull) < 0.12, `${kind} lean ${lean.toFixed(2)} for a turn of ${pull.toFixed(2)}`);
  }
});

test('the dirt bike leans further and tips in faster than the cruiser', () => {
  const at = (kind) => {
    const r = ride(kind, 18, () => ({ throttle: 0.4, steer: 1 }), 3);
    return { most: r.max('lean'), quick: r.log.find((q) => q.lean > 0.4).t };
  };
  const cruiser = at('cruiser'), dirt = at('dirtbike');
  assert.ok(dirt.most > cruiser.most + 0.08);
  assert.ok(dirt.quick < cruiser.quick);
});

test('at walking pace the bars steer it round tightly without a fall', () => {
  for (const kind of BIKE_KINDS) {
    const r = ride(kind, 3, (t, v) => ({ throttle: v.speed < 3 ? 0.15 : 0, steer: 1 }), 4), q = r.log.at(-1);
    assert.equal(r.spill, null);
    const lock = VEHICLES[kind].wheelbase / Math.tan(VEHICLES[kind].maxSteer); // what the bars allow: little on a sport bike
    assert.ok(q.speed / q.yaw > 0.9 * lock && q.speed / q.yaw < 1.4 * lock && lock < 3.2, `${kind} radius ${(q.speed / q.yaw).toFixed(1)} m of ${lock.toFixed(1)}`);
    assert.ok(q.lean > 0.12 && q.lean < 0.5, `${kind} lean ${q.lean}`);
  }
});

test('weight back lifts the front wheel of the dirt bike, and too much of it throws the rider', () => {
  const up = ride('dirtbike', 5, (t) => ({ throttle: 1, steer: 0, lean: t < 2.5 ? -1 : 0 }), 5);
  assert.equal(up.spill, null);
  assert.ok(up.max('wheelie') > 0.5 && up.max('wheelie') < RIDING.loop, `${up.max('wheelie')} rad`);
  assert.equal(up.log.at(-1).wheelie, 0, 'and it comes back down');
  assert.ok(ride('dirtbike', 5, () => ({ throttle: 1, steer: 0 }), 3).max('wheelie') < 0.2, 'gas alone does not');
  assert.ok(ride('cruiser', 5, () => ({ throttle: 1, steer: 0, lean: -1, boost: true }), 3).max('wheelie') < 0.3, 'nor does a cruiser go up');
  assert.equal(ride('dirtbike', 5, () => ({ throttle: 1, steer: 0, lean: -1, boost: true }), 3).spill?.why, 'loop');
});

test('weight forward on the brakes lifts the rear of the dirt bike and it still stops', () => {
  const r = ride('dirtbike', 17, () => ({ throttle: -1, brake: true, steer: 0, lean: 1 }), 4);
  assert.equal(r.spill, null);
  assert.ok(r.min('wheelie') < -0.25, `${r.min('wheelie')} rad`);
  assert.ok(Math.abs(r.v.speed) < 0.5);
});

test('less grip, less lean; locking the rear wheel in a bend on grass or a wet road goes down', () => {
  for (const kind of BIKE_KINDS) {
    const [bend, fast] = isPedalled(kind) ? [8, 10] : [14, 18];
    const lean = (world, wetness = 0) => { const r = ride(kind, bend, () => ({ throttle: 0.3, steer: 1 }), 3, { world, wetness }); return Math.max(...r.log.filter((q) => !r.spill || q.t < r.spill.t).map((q) => q.lean)); };
    const dry = lean(ROAD), grass = lean(GRASS), soaked = lean(GRASS, 1);
    assert.ok(grass < dry - 0.05 && soaked < grass - 0.15, `${kind} ${dry.toFixed(2)} ${grass.toFixed(2)} ${soaked.toFixed(2)}`);
    for (const [world, wetness] of [[GRASS, 0], [ROAD, 1]]) {
      if (isPedalled(kind)) { // slow and light: the rear steps out and is caught
        const r = ride(kind, fast, (t) => ({ throttle: 0.4, steer: t < 0.4 ? 0 : 1, handbrake: t > 0.9 && t < 2.4 }), 4, { world, wetness });
        assert.ok(r.max('slip') > 0.25 && !r.spill, `${kind} slides ${r.max('slip')} ${r.spill?.why}`);
        continue;
      }
      const r = ride(kind, fast, (t) => ({ throttle: 0.4, steer: t < 0.4 ? 0 : 1, handbrake: t > 0.9 && t < 2.4 }), 7, { world, wetness });
      assert.ok(['slide', 'wash'].includes(r.spill?.why), `${kind} wet ${wetness}: ${r.spill?.why}`);
      assert.ok(r.v.fallen, 'the bike ends up on its side');
    }
  }
});

test('a jump: the dirt bike lands it, the cruiser does not', () => {
  const ramp = ground(SURFACE.ROUGH, (x) => (x > 20 && x < 32 ? (x - 20) * 0.28 : 0));
  const go = (kind) => ride(kind, 17, () => ({ throttle: 0.6, steer: 0 }), 4, { world: ramp, roll: true });
  const dirt = go('dirtbike'), cruiser = go('cruiser');
  assert.ok(dirt.max('air') > 0.5, `${dirt.max('air')} s in the air`);
  assert.equal(dirt.spill, null);
  assert.equal(cruiser.spill?.why, 'landing');
});

test('a hard hit throws the rider on along the road; a nudge does not', () => {
  const car = (x) => [{ id: 'parked', kind: 'car', x, z: 0, heading: 0, speed: 0, length: 4.6, width: 1.85 }];
  const hit = ride('cruiser', 16, () => ({ throttle: 0.2, steer: 0 }), 2, { others: car(20), roll: true });
  assert.equal(hit.spill?.why, 'crash');
  const [x, y, z] = hit.spill.thrown;
  assert.ok(x > 10 && Math.abs(z) < 3, 'forward, at about the speed they were doing');
  assert.ok(y > 3 && y <= 6.2, 'and up');
  assert.equal(ride('cruiser', 3, () => ({ throttle: 0, steer: 0 }), 3, { others: car(8), roll: true }).spill, null);
});

test('after a crash at full speed the bike can be ridden again, though not for ever', () => {
  for (const kind of BIKE_KINDS) {
    const full = VEHICLES[kind].health;
    let health = full, crashes = 0, wrecked = false;
    while (!wrecked && crashes < 12) { // the same bike each time, stood up again: only its damage stays
      const v = newVehicle(kind, [0, 0], Math.PI / 2, { id: 'me' }), car = [{ id: 'parked', kind: 'car', x: 14, z: 0, heading: 0, speed: 0, length: 4.6, width: 1.85 }]; // a new car too: a struck one is pushed away
      Object.assign(v, { speed: VEHICLES[kind].topSpeed, driver: 'me', health });
      let spill = null;
      for (let i = 0; i < 180 && !spill; i++) { vehicleStep(v, { throttle: 0.5, steer: 0 }, ROAD, 1 / 60, { others: car, assist: true }); spill = v.spill; }
      assert.ok(spill, `${kind} crash ${crashes + 1} at ${health} health`);
      ({ health, wrecked } = v); crashes++;
      if (crashes === 1) assert.ok(!wrecked && health >= 0.5 * full, `${kind} ${health}`);
    }
    assert.ok(crashes >= 3 && (crashes < 12 || isPedalled(kind)), `${kind} wrecked after ${crashes}`); // a bicycle hits too softly to be beaten to nothing soon
  }
});

test('left alone, a rolling bike falls over, comes to rest and is then left out of the simulation; a parked one stands', () => {
  for (const kind of BIKE_KINDS) {
    const r = ride(kind, 9, (t, v) => { if (t > 0.4) v.driver = null; return { throttle: 0.3, steer: 0.4 }; }, 8);
    assert.ok(r.v.fallen, `${kind} is down`);
    assert.ok(Math.abs(r.v.speed) < 0.05 && !r.v.unsettled, `${kind} at rest`);
    // Someone picks it up and rides on.
    r.v.driver = 'me';
    for (let i = 0; i < 180; i++) vehicleStep(r.v, { throttle: i > 100 ? 0.5 : 0, steer: 0 }, ROAD, 1 / 60, { assist: true });
    assert.ok(!r.v.fallen && Math.abs(r.v.lean) < 0.3 && r.v.speed > 1, `${kind} rides again`);
    const parked = newVehicle(kind, [0, 0], 0, { id: 'p' });
    for (let i = 0; i < 120; i++) vehicleStep(parked, {}, ROAD, 1 / 60);
    assert.ok(!parked.fallen && !parked.unsettled && parked.speed === 0);
    assert.equal(parked.lean, BIKES[kind].standLean, 'on its stand');
  }
});

/** Where people.js puts hands and ankles for a pose, in the bike's own frame. */
function limbs(v, seat, k = 1, breadth = 1.05) {
  const HIP_Y = 0.92, r = new Rider(seat), at = { ...r.ride(v, 0) };
  const p = { armL: [0, 0], armR: [0, 0], legL: [0, 0, 0], legR: [0, 0, 0], feet: [{}, {}] };
  r.pose(p, k, breadth);
  const joint = (m, x, y, z, rx, ry, rz, order = 'XYZ') => m.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, order)).setPosition(x, y, z));
  const turn = (y) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), y), one = new THREE.Vector3(1, 1, 1);
  const root = new THREE.Matrix4().compose(new THREE.Vector3(at.x, at.y, at.z), turn(-at.heading), one.clone().multiplyScalar(k));
  const frame = joint(root, 0, HIP_Y + p.bodyY, 0, p.bodyRx, p.bodyRy, p.bodyRz).multiply(new THREE.Matrix4().makeTranslation(0, -HIP_Y, 0));
  const bike = new THREE.Matrix4().compose(new THREE.Vector3(v.x, v.y, v.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(v.pitch, -v.heading, -v.roll, 'YXZ')), one).invert();
  return [0, 1].map((n) => {
    const leg = n ? p.legR : p.legL, arm = n ? p.armR : p.armL, s = n ? 1 : -1;
    const knee = joint(joint(frame, s * 0.1, HIP_Y, 0, leg[0], leg[2], leg[1], 'ZXY'), 0, -0.42, 0, -(n ? p.kneeR : p.kneeL), 0, 0);
    const upper = joint(joint(frame, 0, HIP_Y, 0, p.torsoRx, p.torsoRy, p.roll), s * 0.19 * breadth, 0.49, 0, arm[0], 0, arm[1]).multiply(new THREE.Matrix4().makeRotationY(n ? p.twistR : p.twistL));
    const fore = joint(upper, 0, -0.3, 0, n ? p.elbowR : p.elbowL, 0, 0);
    return { ankle: new THREE.Vector3(0, -0.43, 0).applyMatrix4(knee).applyMatrix4(bike), fist: new THREE.Vector3(0, -0.318, 0).applyMatrix4(fore).applyMatrix4(bike) };
  });
}

test('hands stay on the grips and feet on the pegs, whatever the bike does', () => {
  for (const kind of BIKE_KINDS) for (const [steer, roll, pitch, k] of [[0, 0, 0, 1], [0.35, 0.5, 0.1, 0.96], [-0.35, -0.6, -0.2, 1.03], [0, 0.1, 0.6, 1]]) {
    const B = BIKES[kind], v = { kind, x: 40, y: 3, z: -12, heading: 2.1, pitch, roll, steer, speed: 9, foot: 0 }, sides = limbs(v, 0, k);
    for (const [n, s] of [[0, -1], [1, 1]]) {
      const grip = new THREE.Vector3(...steered(B, [s * B.grip[0], B.grip[1], B.grip[2]], steer));
      assert.ok(sides[n].fist.distanceTo(grip) < 0.09, `${kind} hand ${n} is ${(sides[n].fist.distanceTo(grip) * 100).toFixed(1)} cm off at steer ${steer}`);
      assert.ok(Math.abs(sides[n].ankle.x - s * B.peg[0]) < 0.02 && Math.abs(sides[n].ankle.z - B.peg[2]) < 0.12 && sides[n].ankle.y > B.peg[1], `${kind} foot ${n}`);
    }
  }
});

test('stopped, one foot reaches the ground; the passenger holds on to the rider', () => {
  for (const kind of BIKE_KINDS) {
    const [left, right] = limbs({ kind, x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: -0.055, steer: 0, speed: 0, foot: -1 }, 0);
    assert.ok(left.ankle.y < 0.24, `${kind} ankle at ${left.ankle.y.toFixed(2)} m`);
    assert.ok(right.ankle.y > BIKES[kind].peg[1]);
  }
  const [l, r] = limbs({ kind: 'cruiser', x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, steer: 0, speed: 9 }, 1);
  assert.ok(r.fist.x - l.fist.x < 0.45 && l.fist.z < BIKES.cruiser.pillion[2]);
  assert.equal(VEHICLES.cruiser.seats, 2);
  assert.equal(vehicleSeatOffsets('cruiser').length, 2);
  assert.equal(vehicleSeatOffsets('dirtbike').length, 1);
});

test('getting on starts beside the bike and ends in the saddle', () => {
  const v = { kind: 'cruiser', x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, steer: 0, speed: 0, foot: -1 }, r = new Rider(0);
  assert.ok(r.ride(v, 0, 0, -1).x < -0.5);
  assert.ok(Math.abs(r.ride(v, 1, 1, -1).x) < 0.1);
  assert.equal(onBike({ kind: 'car' }, 0, 0), null);
  assert.deepEqual(place({ x: 1, y: 2, z: 3, heading: 0 }, [0, 0, 0]), [1, 2, 3]);
  for (const kind of BIKE_KINDS) for (let n = 0; n < VEHICLES[kind].seats; n++) assert.ok(seatPosition({ ...v, kind }, n).every(Number.isFinite));
});

test('weight comes from X, X with S, and a stick pulled well back or pushed forward', () => {
  const keys = (...codes) => ({ keys: new Set(codes) });
  assert.equal(bikeWeight(keys('KeyW')), 0);
  assert.equal(bikeWeight(keys('KeyW', 'KeyX')), -1);
  assert.equal(bikeWeight(keys('KeyS', 'KeyX')), 1);
  assert.equal(bikeWeight({ pad: { lx: 0, ly: 0.3 } }), 0);
  assert.equal(bikeWeight({ pad: { lx: 0, ly: 1 } }), -1);
  assert.equal(bikeWeight({ pad: { lx: 0, ly: -1 } }), 1);
  assert.equal(bikeWeight({ pad: { lx: 0.9, ly: 0.7 } }), 0, 'steering is not leaning');
  assert.equal(bikeWeight({ touch: { stick: { x: 0.2, y: 0.55 } } }), 0);
  assert.equal(bikeWeight({ touch: { stick: { x: 0.1, y: 0.95 } } }), -1);
  assert.equal(bikeWeight(), 0);
  for (const device of ['keys', 'pad', 'touch']) assert.ok(bikeHint(VEHICLES.dirtbike, device));
  assert.doesNotMatch(bikeHint(VEHICLES.dirtbike, 'touch'), /Hold X/);
  assert.equal(bikeHint(VEHICLES.cruiser, 'keys'), '');
});

test('coming off goes through the same tumble as being knocked down on foot', () => {
  const v = newVehicle('dirtbike', [5, 5], 0, { id: 'b' }), heard = [], p = newPlayer?.() ?? {};
  Object.assign(p, { mode: 'vehicle', vehicleId: 'b', seat: 0, health: 100 });
  Object.assign(v, { driver: 'me', spill: 'crash', flung: [0, 3, -14], speed: 14 });
  const env = { floorAt: () => 0, waterAt: () => null, blocked: () => false, inBounds: () => true };
  const roam = { player: p, time: 1, env, avatar: newAvatar([5, 5], 0, env), indicators: { clear() {} }, touchingMe: new Set(), cam: {}, game: {}, vehicles: new Map([['b', v]]),
    syncFromAvatar() {}, emit: (name, e) => heard.push([name, e]), damage: (n) => { roam.hurt = n; } };
  throwRider(roam, v);
  assert.equal(v.driver, null);
  assert.equal(p.mode, 'foot');
  assert.ok(roam.avatar.knocked && roam.avatar.vz < -10 && roam.avatar.vy > 2);
  assert.equal(roam.avatar.sweep, -1, 'over the bars, head first');
  assert.ok(roam.hurt > 0 && roam.hurt <= 25);
  assert.ok(roam.touchingMe.has('b'));
  assert.equal(heard[0][0], 'exit');
  assert.ok(spillDamage('wash', 20) < spillDamage('crash', 20));
  assert.equal(spillDamage('crash', 4), 0);
  assert.equal(spillDamage('crash', 60), 25);
  Object.assign(p, { mode: 'vehicle', vehicleId: 'b', health: 12 }); Object.assign(v, { driver: 'me', spill: 'crash', flung: [0, 5, -14] });
  throwRider(roam, v);
  assert.equal(roam.hurt, 2, 'a crash is never what kills');
});

test('on the network a bike goes by a kind the relay knows, and everyone finds the same bike behind its id', () => {
  const bounds = { minX: -9999, maxX: 9999, minZ: -9999, maxZ: 9999 }, known = ['car', 'suv', 'pickup', 'truck', 'police', 'cart', 'heli', 'coupe', 'rally', 'roadster'];
  assert.deepEqual(VEHICLE_KINDS.slice(0, 10), known, 'the codes of the live relay and of older clients');
  const ids = parkedBikes().map((row) => row[0]);
  assert.equal(new Set(ids).size, ids.length);
  for (const [id, x, z, heading, kind, colour] of parkedBikes()) {
    const v = { id, kind, x, y: 0, z, heading, pitch: 0.7, roll: -0.8, speed: VEHICLES[kind].topSpeed, steer: 0.3, health: 80, colour };
    const row = JSON.parse(JSON.stringify(packVehicle(v)));
    assert.match(id, /^park:\d{1,9}$/, 'an id the relay carries');
    assert.ok(row[1] >= 0 && row[1] <= 9, 'and a code it carries');
    assert.ok(VEHICLES[known[row[1]]], 'an old client draws a small car instead');
    assert.equal(unpackVehicle(row, bounds).kind, kind);
    assert.equal(unpackVehicle(row, bounds).roll, -0.8);
  }
  assert.equal(modelOf('park:12', 'roadster'), 'roadster', 'a real roadster stays one');
  assert.equal(modelOf('traffic:96000', 'car'), 'car');
  assert.equal(wireKind('pickup'), 'pickup');
  for (const kind of BIKE_KINDS) assert.ok(VEHICLES[kind].topSpeed * 1.32 < 90, 'inside the relay speed limit with boost');
});

test('a parked bike is stolen without doors or windows', () => {
  for (const kind of BIKE_KINDS) {
    const locks = new Set(Array.from({ length: 200 }, (_, n) => theft.parkedLock('park:' + (96000 + n), { kind })));
    assert.deepEqual([...locks].sort(), isPedalled(kind) ? ['keys'] : ['keys', 'locked']); // a bicycle is just taken
    for (const lock of locks) {
      const plan = theft.plan(theft.theftKind({ id: 'park:96000', kind, lock }), false, true), beats = theft.BEATS[plan];
      assert.ok(beats && !beats.some(([phase]) => ['strike', 'open', 'close', 'getin'].includes(phase)), plan);
      assert.ok(theft.cancellable(plan, beats[0][0]));
    }
  }
  for (const kind of ['jack', 'gunpoint']) { // a rider in the traffic: no doors either, and everyone sees the same beats
    const plan = theft.plan(kind, false, true), beats = theft.BEATS[plan];
    assert.ok(beats && !beats.some(([phase]) => ['open', 'close', 'getin'].includes(phase)), plan);
  }
  for (const plan of Object.keys(theft.BEATS)) assert.ok(PLANS.includes(plan), `${plan} can be shown to others`);
  assert.equal(theft.plan('unlocked', false), 'unlockedIn', 'cars as before');
  assert.equal(theft.plan('jack', false), 'jack');
});

test('each bike has an engine of its own, with finite waves', () => {
  for (const kind of MOTOR) {
    assert.ok(ROAD_ENGINES[kind]);
    assert.equal(voiceOf({ kind }), VOICES[kind]);
    const { fire, lump } = engineOrders(VOICES[kind]);
    for (const w of [fire, lump]) assert.ok(w.real.every(Number.isFinite) && w.imag.every(Number.isFinite));
  }
  const { fire, lump } = engineOrders(VOICES.cruiser), power = (w) => w.real.reduce((s, x, i) => s + x * x + w.imag[i] ** 2, 0);
  assert.ok(power(lump) > 0.1 * power(fire), 'the V-twin gallops');
});

test('a bicycle: the pedals go round under the feet, stand level when coasting, and there is no engine', () => {
  for (const kind of PEDAL) {
    assert.equal(ROAD_ENGINES[kind], undefined);
    assert.equal(passingCar(kind, 5).engine, 0);
    const r = ride(kind, 0, (t) => ({ throttle: t < 6 ? 1 : 0, steer: 0 }), 8), at = (t) => r.log.find((q) => q.t >= t);
    assert.equal(r.spill, null);
    assert.equal(r.v.driveGear, newVehicle(kind, [0, 0], 0, { id: 'n' }).driveGear, 'no gears are changed');
    const turns = (at(6).crank - at(2).crank) / (Math.PI * 2) / 4;
    assert.ok(turns > 0.8 && turns < 2, `${kind} ${turns.toFixed(2)} turns a second`);
    assert.ok(Math.abs(Math.cos(r.v.crank)) < 0.2, `${kind} pedals level, ${Math.cos(r.v.crank).toFixed(2)}`);
    // The shoe goes where the drawn pedal is, all the way round, and forward over the top.
    const P = BIKES[kind].pedals, foot = (crank) => limbs({ kind, x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, steer: 0, speed: 6, foot: 0, crank }, 0)[1].ankle;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, q = foot(a);
      assert.ok(Math.abs(q.y - (P.at[0] - P.crank * Math.cos(a))) < 0.15 && Math.abs(q.z - (P.at[1] + P.crank * Math.sin(a))) < 0.12, `${kind} foot at ${i}/8`);
    }
    assert.ok(foot(Math.PI + 0.3).z < foot(Math.PI - 0.3).z, 'forward over the top');
    // Someone else's go round with the speed alone.
    const other = { kind, x: 0, y: 0, z: 0, heading: 0, speed: 6 }, body = new Rider(0);
    for (let i = 0; i < 60; i++) body.ride(other, i / 60);
    assert.ok(other.crank > 4 && other.crank < 14);
    assert.deepEqual(bikeLamps(kind).signals.front, []);
  }
  for (const kind of BIKE_KINDS) { // the bytes the shader reads
    const bytes = new Uint8Array(4);
    bikeStance({ kind, crank: 5 * Math.PI, stand: 0 }, 0, 0); packStance(bytes, 0);
    assert.equal(bytes[2], 128);
    bikeStance({ kind, crank: 4 * Math.PI, stand: 0 }, 0, 0); packStance(bytes, 0);
    assert.equal(bytes[2], isPedalled(kind) ? 0 : 128);
  }
});

test('models: near bodies within budget, far ones cheap, all finite', () => {
  assert.ok(isBike('cruiser') && !isBike('car') && !isBike(undefined) && !isBike('toString'));
  for (const kind of BIKE_KINDS) {
    const near = vehicleGeometry(kind, undefined, true), mid = vehicleGeometry(kind);
    const triangles = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
    assert.ok(triangles(near) < 11000 && triangles(near) > 3000, `${kind} near ${triangles(near)}`);
    assert.ok(triangles(mid) < 2800, `${kind} mid ${triangles(mid)}`);
    for (const g of [near, mid]) assert.ok(g.attributes.position.array.every(Number.isFinite) && g.attributes.normal.array.every(Number.isFinite));
  }
});

test('the wheel that is down stays on the ground, and a fallen bike rests on it, whatever the bike does', () => {
  const M = new THREE.Matrix4(), P = new THREE.Vector3();
  const sunk = (v) => {
    bikeStance(v, 0, 0);
    const cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), cr = Math.cos(v.roll), B = BIKES[v.kind];
    return [B.front, B.rear].map(([r, w], n) => {
      P.setFromMatrixPosition(bikeWheelMatrix(v.kind, n, 0, M));
      return (r - w / 2) * cr + w / 2 + ROAD.heightAt(v.x, v.z) - v.y - P.y * cr * cp + P.z * sp;
    });
  };
  for (const kind of BIKE_KINDS) for (const [name, speed, input] of [['ride', 12, { throttle: 0.4 }], ['bend', 15, { throttle: 0.5, steer: 1 }],
    ['brake', 17, { throttle: -1, brake: true }], ['stoppie', 17, { throttle: -1, brake: true, lean: 1 }], ['wheelie', 6, { throttle: 1, lean: -1 }]]) {
    const v = newVehicle(kind, [0, 0], Math.PI / 2, { id: 'me' });
    vehicleStep(v, {}, ROAD, 1 / 60);
    Object.assign(v, { driver: 'me', speed, lean: 0, stand: 0 });
    for (let i = 0; i < 80 && !v.spill; i++) {
      vehicleStep(v, input, ROAD, 1 / 60, { assist: true });
      const [front, rear] = sunk(v);
      assert.ok(Math.max(front, rear) < 0.03 && Math.max(front, rear) > -0.02, `${kind} ${name} at ${i}: ${front.toFixed(3)} ${rear.toFixed(3)}`);
    }
  }
  // On its side the tyres and the guard or peg touch together: nothing hovers.
  for (const kind of BIKE_KINDS) {
    const { v } = ride(kind, 8, () => ({ throttle: 0 }), 0.1);
    v.driver = null;
    for (let i = 0; i < 1200 && !v.fallen; i++) vehicleStep(v, {}, ROAD, 1 / 60, {});
    assert.ok(v.fallen, `${kind} falls`);
    vehicleStep(v, {}, ROAD, 1 / 60, {});
    assert.ok(Math.max(...sunk(v)) > -0.02, `${kind} lies ${Math.max(...sunk(v))} above the ground`);
  }
});

test('a bike is drawn on the road each of its wheels is on, eased over the edge', () => {
  const kerb = (x) => (x > 0 ? 0.07 : 0), v = { kind: 'dirtbike', x: -5, z: 0, heading: Math.PI / 2 };
  assert.equal(roadLift(v, kerb, 1 / 60).y, 0);
  let last = 0;
  for (; v.x < 5; v.x += 0.2) { const e = roadLift(v, kerb, 1 / 60); assert.ok(e.y >= last - 1e-9 && e.y - last < 0.02); last = e.y; if (Math.abs(v.x) < 0.05) assert.ok(e.pitch > 0.01); }
  assert.ok(Math.abs(last - 0.07) < 0.002 && Math.abs(liftOf(v) - last) < 1e-9);
});

test('some of the traffic is motorcycles, worked out from the car number alike by every client', () => {
  const numbers = Array.from({ length: 6000 }, (_, i) => i + 1), bikes = numbers.filter(trafficBike);
  assert.ok(bikes.length > 120 && bikes.length < 300, `${bikes.length} of 6000`);
  assert.deepEqual([...new Set(bikes.map(trafficBike))].sort(), ['cruiser', 'sportbike', 'standard']);
  const road = { id: 1, name: 'Main', kind: 'primary', lanes: 2, width: 9, speed: 12, oneway: false, pts: [[-400, 0], [400, 0]], a: -1, b: -1 }, box = [-400, -200, 400, 200];
  const make = (bikes) => { const t = new Traffic(buildLanes([road], [], box), { rng: seeded(3), maxCars: 0, bikes }); return t; };
  const host = make(true), guest = make(true), old = make(false);
  host._id = bikes[0] - 1;
  for (let i = 0; i < 3; i++) host._newCar(host.lanes[0], 60 + 40 * i, 9);
  const bike = host.cars.find((c) => c.id === bikes[0]);
  assert.equal(bike.kind, trafficBike(bikes[0]));
  assert.ok(bike.length < 2.6 && bike.width < 1.1, 'and it is as small as it looks');
  const row = host.snapshot();
  assert.ok(row.every((e) => ['car', 'suv', 'pickup', 'truck', 'coupe', 'rally'].includes(e[1])), 'the network knows cars only');
  assert.ok(guest.applySnapshot(row, 0) && old.applySnapshot(row, 0));
  assert.deepEqual(guest.cars.map((c) => c.kind), host.cars.map((c) => c.kind));
  assert.equal(modelOf(`traffic:${bikes[0]}`, wireKind(bike.kind)), bike.kind, 'taken from its rider it stays that bike');
  assert.equal(modelOf('traffic:' + numbers.find((n) => !trafficBike(n)), 'roadster'), 'roadster');
});

test('a bike in the traffic leans into its bend, puts a foot down at a stop and carries a rider', () => {
  const car = { id: 7, kind: 'standard', x: 0, y: 0, z: 0, heading: 0, speed: 10 }, roam = { time: 0, world: { heightAt: () => 0 }, systems: { traffic: { cars: [car, { id: 8, kind: 'suv', x: 1, z: 1 }] } } };
  let q;
  const run = (seconds, yaw) => { for (let i = 0; i < seconds * 60; i++) { roam.time += 1 / 60; car.heading += yaw / 60; q = trafficRide(roam, car); } };
  run(2, 0.5);
  assert.ok(Math.abs(q.roll - Math.atan(0.5 * 10 / 9.81)) < 0.03 && q.steer > 0 && q.foot > -0.05);
  car.speed = 0; run(1, 0);
  assert.ok(q.foot < -0.95 && Math.abs(q.roll) < 0.08);
  const drawn = [];
  drawRiders(roam, { add: (p) => drawn.push(p) }, 0, 0);
  assert.equal(drawn.length, 1);
  assert.ok(drawn[0].look.length >= 4 && Number.isFinite(drawn[0].x));
  car.driver = {}; run(1, 0);
  drawRiders(roam, { add: (p) => drawn.push(p) }, 0, 0);
  assert.ok(drawn.length === 1 && q.stand > 0.95 && Math.abs(q.roll - BIKES.standard.standLean) < 0.02, 'left on its stand');
  assert.equal(trafficRide(roam, { kind: 'suv' }), null);
});

test('the wheels are drawn where the simulation has them, on the raised road, and the rider goes up with the bike', (t) => {
  const views = new VehicleViews(VEHICLES, { max: 4 }), M = new THREE.Matrix4(), P = new THREE.Vector3();
  t.after(() => views.dispose());
  views.streetLift = () => 0.07;
  const v = newVehicle('dirtbike', [0, 0], Math.PI / 2, { id: 'park:96001' });
  vehicleStep(v, {}, ROAD, 1 / 60);
  Object.assign(v, { driver: 'me', speed: 17, lean: 0, stand: 0 });
  let squeezed = 0, up = 0;
  for (let i = 0; i < 40; i++) {
    vehicleStep(v, { throttle: -1, brake: true, lean: 1 }, ROAD, 1 / 60, { assist: true });
    views.begin({ x: v.x, y: v.y + 1, z: v.z + 2 });
    views.add({ kind: v.kind, id: v.id, x: v.x, y: v.y, z: v.z, heading: v.heading, pitch: v.pitch, roll: v.roll, speed: v.speed, steer: v.steer, occupied: true, rig: v }); // as roam.js does
    views.end(i / 60);
    const front = views.detailWheels.get(BIKE_DESIGNS.dirtbike.wheelStyles?.[0] ?? BIKES.dirtbike.wheels[0]);
    assert.equal(front?.count, 1);
    front.getMatrixAt(0, M);
    const bottom = P.setFromMatrixPosition(M).y - BIKES.dirtbike.front[0] - ROAD.heightAt(v.x, v.z) - 0.07;
    assert.ok(Math.abs(bottom) < 0.03, `front tyre ${bottom.toFixed(3)} m off the road at ${i}`);
    squeezed = Math.max(squeezed, v.fork); up = Math.min(up, v.wheelie);
  }
  assert.ok(squeezed > 0.08 && up < -0.3, `fork ${squeezed}, rear up ${up}`);
  assert.ok(Math.abs(onBike(v, 0, 1).swing.lift - 0.07) < 1e-6);
});

test('a parked bike another player gets on lifts its stand, puts a foot down at a halt and turns its cranks', () => {
  for (const kind of BIKE_KINDS) {
    const v = newVehicle(kind, [0, 0], 0, { id: 'park:96025' }), r = { id: 'p2', name: 'Two', vehicleId: null, state: {} };
    vehicleStep(v, {}, ROAD, 1 / 60);
    assert.equal(v.stand, 1, `${kind} stands parked`);
    const roam = { vehicles: new Map([[v.id, v]]), systems: { traffic: {} } };
    const net = Object.assign(Object.create(RoamNet.prototype), { roam, remote: new Map([['p2', r]]), releasedAt: new Map(), now: () => 1000, guarded: () => false });
    net.claim(r, v.id, null, undefined);
    assert.equal(v.driver, 'p2');
    assert.equal(bikeStance(v, 0, 0).stand, 0, `${kind}: nobody rides with the stand down`);
    const rider = new Rider(0);
    v.speed = 0;
    for (let i = 0; i < 60; i++) rider.ride(v, i / 60);
    assert.ok(rider.foot < -0.9, `${kind}: a foot on the ground at a halt`);
    v.speed = -1;
    for (let i = 0; i < 60; i++) rider.ride(v, 1 + i / 60);
    assert.ok(rider.foot < -0.9, `${kind}: and while they push it back`);
    v.speed = 5;
    for (let i = 0; i < 60; i++) rider.ride(v, 2 + i / 60);
    assert.ok(Math.abs(rider.foot) < 0.1, `${kind}: both feet up on the way`);
    if (isPedalled(kind)) assert.ok(v.crank > 1, `${kind}: the cranks turn`);
    v.speed = 0;
    net.release(r);
    for (let i = 0; i < 240; i++) vehicleStep(v, {}, ROAD, 1 / 60);
    assert.equal(v.stand, 1, `${kind} is let down onto its stand again`);
  }
});
