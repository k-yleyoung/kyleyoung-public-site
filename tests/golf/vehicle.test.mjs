import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VEHICLES, PARKED_TRIMS, vehicleTrim, newVehicle, vehicleStep, isDeepVehicleWater, newHeli, heliStep, seatPosition, doorPosition, overlaps,
} from '../../public/golf/js/vehicle.js';
import { packVehicle, unpackVehicle } from '../../public/golf/js/roam-sync.js';
import { CART, newCart, cartStep } from '../../public/golf/js/cartmodel.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { World } from '../../public/golf/js/world.js';
import { makeCourse, makeWorld } from './helpers.mjs';
import { seeded } from './drive-helpers.mjs';
import { building, rect, paintedWorld, townWorld, footprintProblem, rectDistance, circle } from './vehicle-helpers.mjs';

const KINDS = Object.keys(VEHICLES).filter((kind) => kind !== 'heli');
const EAST = Math.PI / 2;
const flat = (code = SURFACE.ROAD, height) => makeWorld({ paint: () => code, height });
const worlds = new Map();
const flatOf = (code) => { if (!worlds.has(code)) worlds.set(code, flat(code)); return worlds.get(code); };
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Drive on an empty uniform world, wrapping x so long runs never reach its edge. */
function drive(v, input, world, seconds, dt = 1 / 60, each, near) {
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) {
    const r = vehicleStep(v, typeof input === 'function' ? input(i * dt) : input, world, dt, near);
    if (v.x > 120) v.x -= 240;
    if (v.x < -120) v.x += 240;
    if (v.z > 120) v.z -= 240;
    if (v.z < -120) v.z += 240;
    if (each && each(r, i * dt) === false) break;
  }
}

/** Top speed, seconds from 0 to 27 m/s (or Infinity), and metres to stop from 27 m/s (or from top speed if lower). */
function performance(kind, code = SURFACE.ROAD) {
  const world = flatOf(code);
  const v = newVehicle(kind, [0, 0], EAST, { id: 'm' });
  let t27 = Infinity;
  drive(v, { throttle: 1 }, world, 90, 1 / 60, (r, t) => { if (t27 === Infinity && v.speed >= 27) t27 = t; });
  const top = v.speed;
  const from = Math.min(27, top);
  v.speed = from;
  v.lat = 0;
  let dist = 0;
  let px = v.x;
  drive(v, { brake: true }, world, 30, 1 / 60, () => {
    let dx = v.x - px;
    if (Math.abs(dx) > 100) dx -= Math.sign(dx) * 240;
    dist += Math.abs(dx);
    px = v.x;
    return v.speed > 0;
  });
  return { top, t27, from, dist };
}

// ---------- table and state ----------

test('the Clubsport and Trail trims have distinct traction and fit the existing network vehicle kinds', () => {
  const launch = (id, kind, surface, seconds, wetness = 0) => {
    const v = newVehicle(kind, [0, 0], EAST, { id });
    drive(v, { throttle: 1 }, flatOf(surface), seconds, 1 / 60, null, { wetness });
    return v;
  };
  const wren = launch('park:11', 'roadster', SURFACE.ROAD, 3);
  const wrenStock = launch('park:8000', 'roadster', SURFACE.ROAD, 3);
  assert.ok(wren.speed > wrenStock.speed + 1.5, 'shorter gearing improves the launch');
  const ironwood = launch('park:8', 'suv', SURFACE.ROUGH, 24, 0.75);
  const suvStock = launch('park:3', 'suv', SURFACE.ROUGH, 24, 0.75);
  assert.ok(ironwood.speed > suvStock.speed + 2.0, 'better tires and lower gearing help on wet rough');
  assert.ok(launch('park:8', 'suv', SURFACE.ROAD, 45).speed < launch('park:3', 'suv', SURFACE.ROAD, 45).speed);
  const nightjar = launch('park:18', 'rally', SURFACE.ROAD, 3);
  const rallyStock = launch('park:4', 'rally', SURFACE.ROAD, 3);
  assert.ok(nightjar.speed > rallyStock.speed + 1.2, 'the Sprint pulls harder on pavement');
  assert.ok(launch('park:18', 'rally', SURFACE.ROUGH, 25).speed < launch('park:4', 'rally', SURFACE.ROUGH, 25).speed - 8);
  for (const v of [wren, ironwood, nightjar]) {
    const trim = PARKED_TRIMS[v.id];
    const stock = VEHICLES[v.kind];
    for (const key of ['length', 'height', 'width', 'seats', 'health']) assert.equal(trim.handling[key], stock[key]);
    const packed = packVehicle({ ...v, health: 100, colour: trim.colour });
    assert.equal(packed.length, 12);
    const bounds = flatOf(SURFACE.ROAD).bounds;
    const received = unpackVehicle(packed, bounds);
    assert.equal(vehicleTrim(received.kind, received.id), trim);
    assert.equal(received.colour, trim.colour);
  }
  assert.equal(vehicleTrim('car', 'park:11'), null, 'a legacy sedan is never handled like a roadster');
});

test('VEHICLES: every kind has believable numbers', () => {
  for (const kind of [...KINDS, 'heli']) {
    const s = VEHICLES[kind];
    assert.ok(s, kind);
    for (const k of ['length', 'width', 'height', 'mass', 'topSpeed', 'accel', 'brake', 'seats', 'health']) {
      assert.ok(Number.isFinite(s[k]) && s[k] > 0, `${kind}.${k} = ${s[k]}`);
    }
    assert.ok(Number.isInteger(s.seats));
  }
  assert.equal(VEHICLES.cart.length, CART.length);
  assert.equal(VEHICLES.cart.width, CART.width);
  assert.equal(VEHICLES.cart.topSpeed, CART.topSpeed);
  assert.ok(VEHICLES.police.topSpeed > VEHICLES.car.topSpeed);
  assert.ok(VEHICLES.truck.topSpeed < VEHICLES.car.topSpeed);
  assert.ok(VEHICLES.truck.mass > 3 * VEHICLES.car.mass);
});


test('the free-roam golf cart can stop and hold with the driving handbrake', () => {
  const world = flatOf(SURFACE.ROAD);
  const cart = newVehicle('cart', [0, 0], EAST);
  drive(cart, { throttle: 1 }, world, 5);
  const start = cart.x;
  assert.ok(cart.speed > 14.3 && cart.speed <= CART.topSpeed);
  drive(cart, { handbrake: true }, world, 2);
  assert.equal(cart.speed, 0);
  assert.ok(cart.x - start > 10 && cart.x - start < 12);
  drive(cart, { handbrake: true }, world, 1);
  assert.equal(cart.speed, 0);
});

test('newVehicle: a vehicle at rest with full health', () => {
  const v = newVehicle('suv', [3, 4], 1, { id: 'v1', colour: 0x123456 });
  for (const k of ['id', 'kind', 'x', 'y', 'z', 'heading', 'speed', 'slip', 'steer', 'pitch', 'roll', 'health', 'colour', 'driver', 'wrecked']) {
    assert.ok(k in v, k);
  }
  assert.equal(v.id, 'v1');
  assert.equal(v.kind, 'suv');
  assert.equal(v.x, 3);
  assert.equal(v.z, 4);
  assert.equal(v.heading, 1);
  assert.equal(v.speed, 0);
  assert.equal(v.health, VEHICLES.suv.health);
  assert.equal(v.colour, 0x123456);
  assert.equal(v.driver, null);
  assert.equal(v.wrecked, false);
  assert.throws(() => newVehicle('boat', [0, 0], 0));
});

// ---------- driving ----------

test('top speed, 0-27 m/s and braking distance per kind on a road', () => {
  const res = {};
  for (const kind of KINDS) {
    const p = performance(kind);
    res[kind] = p;
    const s = VEHICLES[kind];
    assert.ok(p.top > 0.97 * s.topSpeed && p.top < 1.01 * s.topSpeed, `${kind} top ${p.top}`);
    const ideal = (p.from * p.from) / (2 * s.brake);
    assert.ok(p.dist > 0.9 * ideal && p.dist < 1.15 * ideal, `${kind} stops from ${p.from} in ${p.dist} (ideal ${ideal})`);
  }
  assert.ok(res.car.t27 > 7 && res.car.t27 < 9.5, `car 0-27 in ${res.car.t27}`);
  assert.ok(res.police.t27 < res.car.t27);
  assert.ok(res.coupe.t27 < res.rally.t27 && res.rally.t27 < res.car.t27);
  assert.ok(res.coupe.top > res.police.top && res.coupe.dist < res.car.dist);
  assert.ok(res.truck.t27 > res.car.t27 * 1.5);
  assert.ok(res.car.dist > 35 && res.car.dist < 50, `car 27-0 in ${res.car.dist} m`);
});

test('off-road surfaces cut top speed and grip', () => {
  const road = performance('car', SURFACE.ROAD).top;
  const fair = performance('car', SURFACE.FAIRWAY).top;
  const rough = performance('car', SURFACE.ROUGH).top;
  const sand = performance('car', SURFACE.SAND).top;
  assert.ok(fair < 0.75 * road && rough < fair && sand < rough, `${road} ${fair} ${rough} ${sand}`);
  assert.ok(performance('car', SURFACE.PATH).top > 0.97 * VEHICLES.car.topSpeed);
  const slide = (code) => {
    const v = newVehicle('car', [0, 0], EAST);
    v.speed = 14;
    let max = 0;
    drive(v, { throttle: 14 / VEHICLES.car.topSpeed, steer: 1 }, flatOf(code), 2, 1 / 60, () => { max = Math.max(max, Math.abs(v.slip)); });
    return max;
  };
  assert.ok(slide(SURFACE.ROUGH) > slide(SURFACE.ROAD) + 0.02, `rough ${slide(SURFACE.ROUGH)} road ${slide(SURFACE.ROAD)}`);
});

test('road vehicles blend braking and grip across the surveyed pavement edge at each wheel', () => {
  const { course, heights, surface } = makeCourse();
  course.frontagePavement = [{ sections: [[[-80, -20], [-80, 0]], [[80, -20], [80, 0]]] }];
  const world = new World(course, heights, surface, new Float32Array());
  assert.equal(world.surfaceAt(0, -0.25), SURFACE.ROUGH);
  assert.equal(world.streetSurfaceAt(0, -0.25), SURFACE.PATH);
  assert.equal(world.streetSurfaceAt(0, 0.5), SURFACE.ROUGH);

  function stoppingDistance(z, input, wetness) {
    const v = newVehicle('car', [0, z], EAST);
    v.speed = 15;
    drive(v, input, world, 6, 1 / 60, () => v.speed > 0, { wetness });
    assert.ok(v.speed <= 0, `vehicle should stop at z=${z}`);
    return v.x;
  }
  for (const input of [{ brake: true }, { throttle: -1 }]) {
    const paved = stoppingDistance(-2, input);
    const edge = stoppingDistance(-0.25, input);
    const grass = stoppingDistance(2, input);
    assert.ok(paved * 1.1 < edge && edge * 1.1 < grass, `stopping distances ${paved}, ${edge}, ${grass}`);
    const wetPaved = stoppingDistance(-2, input, 1);
    const wetEdge = stoppingDistance(-0.25, input, 1);
    const wetGrass = stoppingDistance(2, input, 1);
    assert.ok(wetPaved > paved && wetEdge > edge && wetGrass > grass);
    assert.ok(wetPaved * 1.15 < wetEdge && wetEdge * 1.15 < wetGrass,
      `wet stopping distances ${wetPaved}, ${wetEdge}, ${wetGrass}`);
  }

  function sidewaysSpeed(z, tires, wetness) {
    const v = newVehicle('car', [0, z], EAST);
    Object.assign(v, { tires, speed: 10, lat: 2 });
    vehicleStep(v, {}, world, 1 / 60, { wetness });
    return v.lat;
  }
  const paved = sidewaysSpeed(-2, false);
  const edge = sidewaysSpeed(-0.25, false);
  const grass = sidewaysSpeed(2, false);
  assert.ok(paved < edge && edge < grass, `sideways speeds ${paved}, ${edge}, ${grass}`);
  assert.ok(sidewaysSpeed(-0.25, true) < edge, 'the paved wheels still benefit from road tires');
  assert.equal(sidewaysSpeed(2, true), grass, 'road tires offer no benefit on grass');
  assert.ok(sidewaysSpeed(-2, false, 1) < sidewaysSpeed(-0.25, false, 1));
  assert.ok(sidewaysSpeed(-0.25, false, 1) < sidewaysSpeed(2, false, 1));
  assert.ok(sidewaysSpeed(-0.25, true, 1) < sidewaysSpeed(-0.25, false, 1));
});

test('wetness clamps finite values and omitted wetness preserves the dry trajectory', () => {
  const world = makeWorld({ paint: (_x, z) => z < 0 ? SURFACE.ROAD : SURFACE.ROUGH });
  const controls = t => t < 1 ? { throttle: 1 } : t < 1.4 ? { steer: 1, handbrake: true } : { throttle: -0.6 };
  const trajectory = near => {
    const v = newVehicle('car', [0, -0.2], EAST);
    v.speed = 12;
    const positions = [];
    drive(v, controls, world, 2, 1 / 60, () => { positions.push({ ...v }); }, near);
    return positions;
  };
  const dry = trajectory();
  for (const wetness of [0, -0.5, NaN, Infinity, -Infinity, '1']) {
    assert.deepEqual(trajectory({ wetness }), dry);
  }
  const saturated = trajectory({ wetness: 1 });
  assert.notDeepEqual(saturated, dry);
  assert.deepEqual(trajectory({ wetness: 4 }), saturated);
});

test('wet road and grass reduce braking grip and drive traction more than damp sand', () => {
  const stop = (kind, surface, wetness, speed = 15, input = { brake: true }) => {
    const v = newVehicle(kind, [0, 0], EAST);
    v.speed = speed;
    drive(v, input, flatOf(surface), 8, 1 / 60, () => v.speed > 0, { wetness });
    assert.equal(v.speed, 0);
    return v.x;
  };
  const launch = (kind, surface, wetness, throttle, duration) => {
    const v = newVehicle(kind, [0, 0], EAST);
    drive(v, { throttle }, flatOf(surface), duration, 1 / 60, undefined, { wetness });
    return Math.abs(v.speed);
  };
  const surfaces = [SURFACE.ROAD, SURFACE.PATH, SURFACE.FAIRWAY, SURFACE.ROUGH, SURFACE.SAND];
  const stopFactors = surfaces.map(surface => {
    const dry = stop('car', surface, 0);
    const damp = stop('car', surface, 0.5);
    const wet = stop('car', surface, 1);
    assert.ok(dry < damp && damp < wet, `distances on ${surface}: ${dry}, ${damp}, ${wet}`);
    return wet / dry;
  });
  const [road, path, fairway, grass, sand] = stopFactors;
  assert.ok(road > 1.3 && road < 1.45);
  assert.equal(road, path);
  assert.ok(grass > fairway && fairway > road && sand > 1.04 && sand < 1.12);
  assert.ok(stop('car', SURFACE.ROAD, 1, 15, { handbrake: true }) > 1.2 * stop('car', SURFACE.ROAD, 0, 15, { handbrake: true }));

  for (const [throttle, duration] of [[1, 2], [-1, 1]]) {
    const retainedAcceleration = surfaces.map(surface => {
      const dry = launch('car', surface, 0, throttle, duration);
      const damp = launch('car', surface, 0.5, throttle, duration);
      const wet = launch('car', surface, 1, throttle, duration);
      assert.ok(dry > damp && damp > wet && wet > 0);
      return wet / dry;
    });
    const [road, path, fairway, grass, sand] = retainedAcceleration;
    assert.ok(road > 0.85 && road < 0.92);
    assert.equal(road, path);
    assert.ok(grass < fairway && fairway < road && road < sand);
  }

  const patrol = stop('police', SURFACE.ROAD, 1, 10);
  const delivery = stop('truck', SURFACE.ROAD, 1, 10);
  assert.ok(patrol > 1.3 * stop('police', SURFACE.ROAD, 0, 10));
  assert.ok(delivery > 1.3 * stop('truck', SURFACE.ROAD, 0, 10) && delivery > 1.4 * patrol);
  const cartDry = stop('cart', SURFACE.ROAD, 0, 10, { handbrake: true });
  const cartWet = stop('cart', SURFACE.ROAD, 1, 10, { handbrake: true });
  assert.ok(cartWet > 1.1 * cartDry && cartWet < 1.25 * cartDry);
  const cart = newVehicle('cart', [0, 0]);
  drive(cart, { handbrake: true }, flatOf(SURFACE.ROAD), 1, 1 / 60, undefined, { wetness: 1 });
  assert.equal(cart.speed, 0);
});

test('wet steering retains parking authority and a wet handbrake turn can be caught', () => {
  const world = flatOf(SURFACE.ROAD);
  const corner = (speed, wetness, handbrake = false) => {
    const v = newVehicle('car', [0, 0]);
    v.speed = speed;
    drive(v, { throttle: 0.67, steer: 1, handbrake }, world, 0.7, 1 / 60, undefined, { wetness });
    return v;
  };
  const dryParking = corner(5, 0);
  const wetParking = corner(5, 1);
  assert.ok(wetParking.heading > 0.9 * dryParking.heading && Math.abs(wetParking.slip) < 0.05);

  const dry = corner(22, 0);
  const damp = corner(22, 0.5);
  const wet = corner(22, 1);
  assert.ok(Math.abs(dry.slip) < Math.abs(damp.slip) && Math.abs(damp.slip) < Math.abs(wet.slip));
  assert.ok(wet.heading < dry.heading && wet.heading > 0.8 * dry.heading && Math.abs(wet.slip) < 0.12);

  const drift = corner(22, 1, true);
  assert.ok(Math.abs(drift.slip) > 0.35 && Math.abs(drift.slip) < 0.6);
  const straight = { ...drift };
  drive(straight, { throttle: 0.58 }, world, 0.65, 1 / 60, undefined, { wetness: 1 });
  drive(drift, { throttle: 0.58, steer: -1 }, world, 0.65, 1 / 60, undefined, { wetness: 1 });
  assert.equal(drift.rearLock, 0);
  assert.ok(Math.abs(drift.slip) < 0.08 && Math.abs(drift.slip) < 0.5 * Math.abs(straight.slip));
});

test('the cart drives like the golf cart on open ground, and is not stopped by greens', () => {
  const script = (t) => (t < 4 ? { throttle: 1 } : t < 7 ? { throttle: 1, steer: 0.5 } : t < 9 ? { throttle: 0 }
    : t < 10 ? { brake: true } : { throttle: -1, steer: -0.3 });
  for (const code of [SURFACE.FAIRWAY, SURFACE.ROUGH, SURFACE.PATH]) {
    const world = flatOf(code);
    const a = newVehicle('cart', [0, 0], 0.3);
    const b = newCart([0, 0], 0.3);
    for (let i = 0; i < 12 * 60; i++) {
      vehicleStep(a, script(i / 60), world, 1 / 60);
      cartStep(b, script(i / 60), world, 1 / 60);
      assert.ok(Math.abs(a.speed - b.speed) < 0.05, `surface ${code} t ${i / 60}: ${a.speed} vs ${b.speed}`);
    }
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.3, `surface ${code}: ${a.x},${a.z} vs ${b.x},${b.z}`);
    assert.ok(Math.abs(wrapAngle(a.heading - b.heading)) < 0.02);
  }
  const greens = paintedWorld({ base: SURFACE.FAIRWAY, surface: (x) => (x > 10 && x < 30 ? SURFACE.GREEN : SURFACE.FAIRWAY) });
  const c = newVehicle('cart', [0, 0], EAST);
  for (let i = 0; i < 20 * 60; i++) vehicleStep(c, { throttle: 1 }, greens, 1 / 60);
  assert.ok(c.x > 40, `cart stopped at ${c.x}`);
});

test('steering: tight at walking pace, wide at speed', () => {
  const radius = (speed) => {
    const v = newVehicle('car', [0, 0], 0);
    v.speed = speed;
    const s = VEHICLES.car;
    drive(v, { throttle: speed / s.topSpeed, steer: 1 }, flatOf(SURFACE.ROAD), 2);
    const h0 = v.heading;
    let turned = 0;
    let prev = h0;
    drive(v, { throttle: speed / s.topSpeed, steer: 1 }, flatOf(SURFACE.ROAD), 2, 1 / 60, () => { turned += wrapAngle(v.heading - prev); prev = v.heading; });
    return (Math.hypot(v.speed, v.lat) * 2) / turned;
  };
  const s = VEHICLES.car;
  const ideal = s.wheelbase / Math.tan(s.maxSteer);
  const r5 = radius(5);
  assert.ok(r5 > 0.85 * ideal && r5 < 1.25 * ideal && r5 < 7, `radius at 5 m/s ${r5} (ideal ${ideal})`);
  assert.ok(radius(30) > 50, `radius at 30 m/s ${radius(30)}`);
});

test('handbrake turns slide the rear out; ordinary turns do not', () => {
  const run = (handbrake) => {
    const v = newVehicle('car', [0, 0], 0);
    v.speed = 22;
    let max = 0;
    drive(v, { throttle: 0.5, steer: 1, handbrake }, flatOf(SURFACE.ROAD), 1.2, 1 / 60, () => { max = Math.max(max, Math.abs(v.slip)); });
    return { max, speed: Math.hypot(v.speed, v.lat) };
  };
  const plain = run(false);
  const slide = run(true);
  assert.ok(plain.max < 0.12, `plain turn slip ${plain.max}`);
  assert.ok(slide.max > 0.25, `handbrake slip ${slide.max}`);
  assert.ok(slide.speed < plain.speed - 3, `handbrake scrubs speed: ${slide.speed} vs ${plain.speed}`);
});

test('the handbrake builds yaw at speed and keeps the ordinary turning radius in a parking manoeuvre', () => {
  const world = flatOf(SURFACE.ROAD);
  const spec = VEHICLES.car;
  const dt = 1 / 60;
  // The tyre model gives the body yaw inertia, so compare with the same turn without the handbrake rather than with
  // the wheel angle's kinematic yaw (changed deliberately with the dynamic tyre model).
  function turn(speed, steerAngle, throttle, handbrake, frames) {
    const v = newVehicle('car', [0, 0]);
    Object.assign(v, { speed, steer: steerAngle });
    for (let i = 0; i < frames; i++) vehicleStep(v, { throttle, steer: 1, handbrake }, world, dt);
    return v.heading;
  }
  assert.ok(spec.wheelbase > 0);
  const parkingYaw = turn(4, 0.42, 0.16, true, 1) / turn(4, 0.42, 0.16, false, 1);
  const firstFastYaw = turn(22, 0.05, 0.67, true, 1) / turn(22, 0.05, 0.67, false, 1);
  const builtFastYaw = turn(22, 0.05, 0.67, true, 20) / turn(22, 0.05, 0.67, false, 20);
  assert.ok(Math.abs(parkingYaw - 1) < 0.08, `parking yaw factor ${parkingYaw}`);
  assert.ok(firstFastYaw > 1 && firstFastYaw < 1.3, `first high-speed yaw factor ${firstFastYaw}`);
  assert.ok(builtFastYaw > 1.6, `high-speed yaw after a third of a second ${builtFastYaw}`);
});

test('rear grip returns over multiple frames after a handbrake release', () => {
  const world = flatOf(SURFACE.ROAD);
  const v = newVehicle('car', [0, 0]);
  v.speed = 20;
  drive(v, { throttle: 0.6, handbrake: true }, world, 0.45);
  v.lat = 5.5;
  vehicleStep(v, { throttle: 0.6 }, world, 1 / 60);
  const first = 5.5 - v.lat;
  assert.ok(first > 0.04 && first < 0.09, `first frame of grip ${first * 60} m/s²`);
  drive(v, { throttle: 0.6 }, world, 0.35);
  const before = v.lat;
  vehicleStep(v, { throttle: 0.6 }, world, 1 / 60);
  assert.ok(before - v.lat > 0.155, `settled grip ${(before - v.lat) * 60} m/s²`);
});

test('countersteering catches a slide while holding the turn still leaves a controllable drift', () => {
  const world = flatOf(SURFACE.ROAD);
  const v = newVehicle('car', [0, 0]);
  v.speed = 22;
  drive(v, { throttle: 0.67, steer: 1, handbrake: true }, world, 0.7);
  const initialSlip = Math.abs(v.slip);
  assert.ok(initialSlip > 0.32 && initialSlip < 0.64, `initiated slide ${initialSlip}`);

  const opposite = { ...v };
  const continuing = { ...v };
  drive(opposite, { throttle: 0.58, steer: -1 }, world, 0.65);
  drive(continuing, { throttle: 0.58, steer: 1 }, world, 0.65);
  assert.ok(Math.abs(opposite.slip) < 0.08, `remaining slip while countersteering ${opposite.slip}`);
  assert.ok(Math.abs(continuing.slip) < initialSlip + 0.06, `continuing to steer raised slip to ${continuing.slip}`);
});


test('braking pressure is progressive on the controller across the road fleet and the course cart', () => {
  const world = flatOf(SURFACE.ROAD);
  for (const kind of KINDS) {
    const result = [0.25, 0.6, 1].map(pressure => {
      const v = newVehicle(kind, [0, 0], EAST);
      v.speed = 10;
      drive(v, { throttle: -pressure }, world, 0.5);
      return v.speed;
    });
    assert.ok(result[0] > result[1] + 0.25 && result[1] > result[2] + 0.25, kind + ' ' + result);
    if (kind === 'cart') {
      for (const [index, pressure] of [0.25, 0.6, 1].entries()) {
        const cart = newCart([0, 0], EAST);
        cart.speed = 10;
        for (let tick = 0; tick < 30; tick++) cartStep(cart, { throttle: -pressure }, world, 1 / 60);
        assert.ok(Math.abs(cart.speed - result[index]) < 0.001);
      }
    }
  }
});

test('reverse, engine braking and brakes', () => {
  const world = flatOf(SURFACE.ROAD);
  const v = newVehicle('car', [0, 0], 0);
  drive(v, { throttle: -1 }, world, 10);
  assert.ok(v.speed < -0.95 * VEHICLES.car.reverseSpeed && v.speed >= -VEHICLES.car.reverseSpeed - 1e-9, `reverse ${v.speed}`);
  const coast = newVehicle('car', [0, 0], 0);
  coast.speed = 20;
  drive(coast, {}, world, 3);
  assert.ok(coast.speed < 18 && coast.speed > 10, `coasting ${coast.speed}`);
  const stop = newVehicle('car', [0, 0], 0);
  stop.speed = 20;
  drive(stop, { brake: true }, world, 3);
  assert.equal(stop.speed, 0);
});

test('follows the ground: height, pitch and roll from the wheels; rolls back down a slope', () => {
  const world = flat(SURFACE.ROAD, (x) => 10 + 0.1 * x);
  const v = newVehicle('car', [0, 0], EAST);
  vehicleStep(v, {}, world, 1 / 60);
  assert.ok(Math.abs(v.y - world.heightAt(v.x, v.z)) < 0.02, `y ${v.y}`);
  assert.ok(Math.abs(v.pitch - Math.atan(0.1)) < 0.01, `pitch ${v.pitch}`);
  assert.ok(Math.abs(v.roll) < 0.01);
  const n = newVehicle('car', [0, 0], 0);
  vehicleStep(n, {}, world, 1 / 60);
  assert.ok(Math.abs(n.roll + Math.atan(0.1)) < 0.01, `facing north the left (west) side is lower: roll ${n.roll}`);
  drive(v, {}, world, 3);
  assert.ok(v.speed < -1, `rolls back: ${v.speed}`);
  const held = newVehicle('car', [0, 0], EAST);
  drive(held, { brake: true }, world, 3);
  assert.equal(held.speed, 0);
  // On a gentle grade (3%) a car at rest stays put with nobody on the pedals, as an automatic at idle does.
  const gentle = flat(SURFACE.ROAD, (x) => 10 + 0.03 * x);
  const idle = newVehicle('car', [0, 0], EAST);
  drive(idle, {}, gentle, 5);
  assert.equal(idle.speed, 0);
  assert.ok(Math.abs(idle.x) < 0.01, `stays where it stopped: ${idle.x}`);
});

// ---------- collisions ----------

const wallWorld = paintedWorld({ buildings: [building(rect(40, -20, 60, 20), 6, 'b1')] });

test('a wall at 20 m/s wrecks a car; at 3 m/s it only scratches it', () => {
  const fast = newVehicle('car', [0, 0], EAST);
  fast.speed = 20;
  const hits = [];
  for (let i = 0; i < 180; i++) {
    hits.push(...vehicleStep(fast, { throttle: 20 / VEHICLES.car.topSpeed }, wallWorld, 1 / 60).hits);
    assert.equal(footprintProblem(wallWorld, fast.x, fast.z, fast.heading, 4.6, 1.8), null);
  }
  const wall = hits.filter((h) => h.kind === 'wall');
  assert.ok(wall.length >= 1);
  assert.ok(Math.abs(wall[0].speed - 20) < 1.5, `closing speed ${wall[0].speed}`);
  assert.equal(wall[0].id, 'b1');
  assert.equal(fast.health, 0);
  assert.equal(fast.wrecked, true);
  assert.ok(fast.x < 40 - 2.3 + 0.3 && fast.x > 40 - 2.3 - 2, `stopped at ${fast.x}`);

  const slow = newVehicle('car', [30, 0], EAST);
  slow.speed = 3;
  const slowHits = [];
  for (let i = 0; i < 300; i++) slowHits.push(...vehicleStep(slow, { throttle: 3 / VEHICLES.car.topSpeed }, wallWorld, 1 / 60).hits);
  assert.ok(slowHits.some((h) => h.kind === 'wall' && Math.abs(h.speed - 3) < 0.5), JSON.stringify(slowHits.slice(0, 2)));
  assert.ok(slow.health < VEHICLES.car.health && slow.health > 0.9 * VEHICLES.car.health, `health ${slow.health}`);
  assert.equal(slow.wrecked, false);
});

test('a glancing blow slides along the wall', () => {
  const v = newVehicle('car', [37.2, 15], 0.2);
  v.speed = 15;
  for (let i = 0; i < 240; i++) {
    vehicleStep(v, { throttle: 0.4 }, wallWorld, 1 / 60);
    assert.equal(footprintProblem(wallWorld, v.x, v.z, v.heading, 4.6, 1.8), null);
  }
  assert.ok(v.speed > 3, `still moving: ${v.speed}`);
  assert.equal(v.wrecked, false);
});

test('tree trunks are solid', () => {
  const world = paintedWorld({ trees: [[30, 0.3, 12, 4]] });
  const v = newVehicle('pickup', [0, 0], EAST);
  v.speed = 10;
  const hits = [];
  for (let i = 0; i < 300; i++) {
    hits.push(...vehicleStep(v, { throttle: 10 / VEHICLES.pickup.topSpeed }, world, 1 / 60).hits);
    assert.equal(footprintProblem(world, v.x, v.z, v.heading, VEHICLES.pickup.length, VEHICLES.pickup.width), null);
  }
  const t = hits.find((h) => h.kind === 'tree');
  assert.ok(t, 'tree hit reported');
  assert.equal(t.id, 0);
  assert.ok(t.speed > 8);
  assert.ok(v.health < VEHICLES.pickup.health);
});

test('vehicles are solid to each other; a crash shares speed by mass', () => {
  const world = flatOf(SURFACE.ROAD);
  const crash = (kind, otherKind) => {
    const me = newVehicle(kind, [0, 0], EAST, { id: 'me' });
    const other = newVehicle(otherKind, [20, 0], 0, { id: 'other' });
    me.speed = 10;
    const hits = [];
    for (let i = 0; i < 120; i++) {
      hits.push(...vehicleStep(me, { throttle: 0 }, world, 1 / 60, { others: [other] }).hits);
      vehicleStep(other, {}, world, 1 / 60, { others: [me] });
      assert.ok(!overlaps(me, other), `overlap at step ${i}`);
    }
    return { me, other, hit: hits.find((h) => h.kind === 'vehicle') };
  };
  const a = crash('car', 'car');
  assert.ok(a.hit && a.hit.id === 'other' && a.hit.speed > 8, JSON.stringify(a.hit));
  assert.ok(a.other.x > 20.5, `the struck car is shoved east: ${a.other.x}`);
  const b = crash('truck', 'car');
  const c = crash('car', 'truck');
  assert.ok(b.other.x - 20 > 3 * (c.other.x - 20), `truck shoves a car ${b.other.x - 20} m, a car shoves a truck ${c.other.x - 20} m`);
  assert.ok(b.me.speed > c.me.speed);
  // Overlapping at the start: both are pushed apart, the lighter one further.
  const car = newVehicle('car', [0, 0], 0, { id: 'c' });
  const truck = newVehicle('truck', [2.0, 0], 0, { id: 't' });
  assert.ok(overlaps(car, truck));
  vehicleStep(car, {}, world, 1 / 60, { others: [truck] });
  assert.ok(!overlaps(car, truck));
  assert.ok(car.x < 0 && truck.x > 2 && -car.x > 3 * (truck.x - 2), `car ${car.x} truck ${truck.x}`);
  // A protected vehicle (a golfer's cart) is solid but never pushed or damaged.
  const cart = newVehicle('cart', [20, 0], 0, { id: 'golfcart' });
  cart.protected = true;
  const me = newVehicle('truck', [0, 0], EAST);
  me.speed = 15;
  for (let i = 0; i < 120; i++) vehicleStep(me, { throttle: 1 }, world, 1 / 60, { others: [cart] });
  assert.equal(cart.x, 20);
  assert.equal(cart.speed, 0);
  assert.equal(cart.health, VEHICLES.cart.health);
  assert.ok(!overlaps(me, cart));
});

test('bodies: hits above 3 m/s are reported; protected bodies are ignored completely', () => {
  const world = flatOf(SURFACE.ROAD);
  const run = (speed, bodies) => {
    const v = newVehicle('car', [0, 0], EAST);
    v.speed = speed;
    const hits = [];
    const path = [];
    for (let i = 0; i < 240; i++) {
      hits.push(...vehicleStep(v, { throttle: speed / VEHICLES.car.topSpeed }, world, 1 / 60, { bodies }).hits);
      path.push([v.x, v.z, v.speed]);
    }
    return { hits, path };
  };
  const ped = { id: 'p1', x: 20, z: 0.5, r: 0.35 };
  const fast = run(10, [ped]);
  const hit = fast.hits.find((h) => h.kind === 'body');
  assert.ok(hit, 'hit reported');
  assert.equal(hit.id, 'p1');
  assert.ok(Math.abs(hit.speed - 10) < 0.5);
  assert.ok(Math.abs(hit.dir[0] - 1) < 0.01 && Math.abs(hit.dir[1]) < 0.01, `dir ${hit.dir}`);
  assert.equal(fast.hits.filter((h) => h.kind === 'body').length, 1, 'reported once per step at most, and here once');
  assert.deepEqual(fast.path, run(10, []).path, 'bodies never block the vehicle');
  assert.ok(!run(2.5, [ped]).hits.some((h) => h.kind === 'body'), 'no report below 3 m/s');
  const golfer = { id: 'g1', x: 20, z: 0, r: 0.35, protected: true };
  const through = run(25, [golfer]);
  assert.equal(through.hits.length, 0, 'a protected body is never reported');
  assert.deepEqual(through.path, run(25, []).path);
});

test('water: shallow slows the vehicle, deep stalls and wrecks it', () => {
  const pond = { poly: rect(30, -40, 90, 40), level: 10 };
  const world = paintedWorld({ ponds: [pond], height: (x) => (x < 30 ? 10.2 : x < 55 ? 9.7 : 8.5) });
  const v = newVehicle('car', [0, 0], EAST);
  v.speed = 18;
  let shallowSpeed = null;
  for (let i = 0; i < 600; i++) {
    vehicleStep(v, { throttle: 1 }, world, 1 / 60);
    if (shallowSpeed == null && v.x > 50) shallowSpeed = v.speed;
  }
  assert.ok(shallowSpeed != null && shallowSpeed < 9, `in shallow water at ${shallowSpeed}`);
  assert.equal(v.wrecked, true);
  assert.equal(v.speed, 0);
  assert.ok(v.x > 53 && v.x < 70, `stalled at ${v.x}`);
});

test('water: shared deep-water predicate agrees with vehicle wrecks at the half-metre boundary', () => {
  assert.equal(isDeepVehicleWater(null), false);
  for (const [level, wrecked] of [[10.49, false], [10.50, true], [10.55, true]]) {
    const world = paintedWorld({ height: () => 10, ponds: [{ poly: rect(-8, -8, 8, 8), level }] });
    const v = newVehicle('car', [0, 0]);
    assert.equal(isDeepVehicleWater(world.waterAt(v.x, v.z)), wrecked);
    vehicleStep(v, { throttle: 1 }, world, 1 / 60);
    assert.equal(v.wrecked, wrecked);
  }
});

test('a wrecked vehicle has no drive and rolls to a stop', () => {
  const v = newVehicle('car', [0, 0], EAST);
  v.speed = 15;
  v.health = 0;
  let prev = v.speed;
  drive(v, { throttle: 1, steer: 1 }, flatOf(SURFACE.ROAD), 12, 1 / 60, () => {
    assert.ok(v.speed <= prev + 1e-9);
    prev = v.speed;
  });
  assert.equal(v.wrecked, true);
  assert.equal(v.speed, 0);
});

test('a long random drive with repeated collisions never ends inside an obstacle or outside the world', () => {
  const { world, buildings, trees } = townWorld();
  const rng = seeded(2026);
  const targets = [...buildings.map((b) => b.poly[0]), ...trees.map((t) => [t[0], t[1]]), [-200, 0], [200, 50], [0, 200]];
  let aim = null;
  const problem = (v) => footprintProblem(world, v.x, v.z, v.heading, VEHICLES[v.kind].length, VEHICLES[v.kind].width);
  const parked = [newVehicle('car', [0, -30], 0.4, { id: 'p1' }), newVehicle('truck', [-60, -100], 1.2, { id: 'p2' })];
  let kinds = 0;
  const spawn = () => {
    for (;;) {
      // Near a building, a tree or the edge, so the drive meets them often.
      const [tx, tz] = targets[Math.floor(rng() * targets.length)];
      const x = Math.max(-195, Math.min(195, tx - 30 + 60 * rng()));
      const z = Math.max(-195, Math.min(195, tz - 30 + 60 * rng()));
      const v = newVehicle(KINDS[kinds % KINDS.length], [x, z], rng() * 6.3, { id: 'me' });
      if (!problem(v) && !world.waterAt(v.x, v.z) && !parked.some((p) => overlaps(p, v))) { kinds++; return v; }
    }
  };
  let v = spawn();
  let input = {};
  let hold = 0;
  let hits = 0;
  let respawns = 0;
  const requiredHits = 26;
  // Vehicle tuning changes when the same input stream reaches a wall. Keep a fixed minimum run
  // and allow extra steps to exercise the same number of impacts.
  for (let i = 0; i < 20_000 || (hits < requiredHits && i < 30_000); i++) {
    if ((hold -= 1) <= 0) {
      hold = 30 + Math.floor(rng() * 300);
      input = { throttle: rng() < 0.8 ? 0.3 + 0.7 * rng() : -rng(), steer: rng() < 0.5 ? 0 : 2 * rng() - 1,
        handbrake: rng() < 0.1, brake: rng() < 0.05 };
      aim = rng() < 0.6 ? targets[Math.floor(rng() * targets.length)] : null;
    }
    if (aim && input.throttle > 0) {
      // Head for a building, a tree or the edge, to find the walls often.
      const err = wrapAngle(Math.atan2(aim[0] - v.x, -(aim[1] - v.z)) - v.heading);
      input.steer = Math.max(-1, Math.min(1, 2 * err));
    }
    const dt = rng() < 0.02 ? 0.25 : 1 / 120 + rng() / 20;
    const got = vehicleStep(v, input, world, dt, { others: parked }).hits.length;
    if (got) {
      // Back off and pick somewhere else, as a player would.
      hits += got;
      hold = 20 + Math.floor(rng() * 60);
      input = { throttle: -1, steer: 2 * rng() - 1 };
      aim = null;
    }
    for (const p of parked) vehicleStep(p, {}, world, dt, { others: [v, ...parked.filter((q) => q !== p)] });
    for (const x of [v, ...parked]) {
      const why = problem(x);
      assert.equal(why, null, `step ${i}: ${x.kind} ${x.id} ${why}`);
      assert.ok(Number.isFinite(x.x + x.z + x.y + x.heading + x.speed + x.pitch + x.roll));
    }
    assert.ok(!overlaps(v, parked[0]) && !overlaps(v, parked[1]) && !overlaps(parked[0], parked[1]), `overlap at step ${i}`);
    if (v.wrecked || rng() < 0.002) {
      v = spawn();
      respawns++;
    }
  }
  assert.ok(hits >= requiredHits, `only ${hits} hits: the drive should find the walls`);
  assert.ok(respawns > 5);
});

test('2,000 launches at walls, corners, trunks, parked vehicles and the edge never get inside', () => {
  const { world, buildings, trees } = townWorld();
  const rng = seeded(31);
  const parked = [newVehicle('car', [0, -30], 0.4, { id: 'p1' }), newVehicle('truck', [-60, -100], 1.2, { id: 'p2' })];
  const targets = [...buildings.flatMap((b) => b.poly), ...trees.map((t) => [t[0], t[1]]), [0, -30], [-60, -100],
    [199, 120], [-199, -20], [40, 199], [5, -199], [11.5, -110]];
  let hits = 0;
  let wrecked = 0;
  for (let n = 0; n < 2000; n++) {
    const kind = KINDS[n % KINDS.length];
    const [tx, tz] = targets[Math.floor(rng() * targets.length)];
    const dist = 6 + 20 * rng();
    const ang = rng() * 2 * Math.PI;
    const v = newVehicle(kind, [Math.max(-197, Math.min(197, tx + dist * Math.sin(ang))), Math.max(-197, Math.min(197, tz - dist * Math.cos(ang)))],
      ang + Math.PI + 0.6 * (rng() - 0.5), { id: 'me' });
    const problem = () => footprintProblem(world, v.x, v.z, v.heading, VEHICLES[kind].length, VEHICLES[kind].width);
    if (problem() || world.waterAt(v.x, v.z) || parked.some((p) => overlaps(p, v))) continue;
    v.speed = VEHICLES[kind].topSpeed * (0.2 + 0.9 * rng());
    const input = { throttle: 1, steer: 2 * rng() - 1, handbrake: rng() < 0.3 };
    for (let i = 0; i < 90; i++) {
      hits += vehicleStep(v, input, world, rng() < 0.1 ? 0.25 : 1 / 60, { others: parked }).hits.length;
      const why = problem();
      assert.equal(why, null, `launch ${n} step ${i}: ${kind} ${why}`);
      assert.ok(!parked.some((p) => overlaps(p, v)), `launch ${n} step ${i}: inside a parked vehicle`);
    }
    if (v.wrecked) wrecked++;
    for (const p of parked) Object.assign(p, { speed: 0, lat: 0 });
  }
  assert.ok(hits > 1000, `${hits} hits`);
  assert.ok(wrecked > 100, `${wrecked} wrecked`);
});

// ---------- seats, doors, overlaps ----------

test('seatPosition and doorPosition are consistent with the body', () => {
  const v = newVehicle('car', [10, 20], 0);
  v.y = 5;
  assert.deepEqual(doorPosition(v, 'left').map((n) => +n.toFixed(6)), [10 - 0.9 - 1.1, 20]);
  assert.deepEqual(doorPosition(v, 'right').map((n) => +n.toFixed(6)), [10 + 0.9 + 1.1, 20]);
  const e = newVehicle('car', [0, 0], EAST);
  const [lx, lz] = doorPosition(e, 'left');
  assert.ok(Math.abs(lx) < 1e-9 && Math.abs(lz + 2) < 1e-9, 'facing east the left door is to the north');
  const seats = [];
  for (let s = 0; s < VEHICLES.car.seats; s++) {
    const [x, y, z] = seatPosition(v, s);
    assert.ok(rectDistance(v.x, v.z, v.heading, 4.6, 1.8, x, z) === 0, `seat ${s} inside the body`);
    assert.ok(y > v.y + 0.2 && y < v.y + VEHICLES.car.height);
    seats.push([x, z]);
  }
  assert.ok(seatPosition(v, 0)[0] < v.x, 'the driver sits on the left');
  for (let i = 0; i < seats.length; i++) for (let j = i + 1; j < seats.length; j++) {
    assert.ok(Math.hypot(seats[i][0] - seats[j][0], seats[i][1] - seats[j][1]) > 0.5);
  }
  const h = newHeli([0, 0], 0);
  const [, hy] = seatPosition(h, 0);
  assert.ok(hy > h.y);
});

test('overlaps: oriented rectangles', () => {
  const a = newVehicle('car', [0, 0], 0);
  assert.ok(overlaps(a, newVehicle('car', [1.7, 0], 0)));
  assert.ok(!overlaps(a, newVehicle('car', [1.9, 0], 0)));
  assert.ok(!overlaps(a, newVehicle('car', [0, 4.7], 0)));
  assert.ok(overlaps(a, newVehicle('car', [0, 4.5], 0)));
  assert.ok(overlaps(a, newVehicle('car', [1.6, 2.6], 0.7)));
  assert.ok(!overlaps(a, newVehicle('car', [2.4, 3.3], Math.PI / 4)));
  assert.ok(overlaps(a, { x: 1.5, z: 0, heading: 0, length: 4, width: 1.5 }), 'traffic cars with their own sizes');
});

// ---------- helicopter ----------

const heliIn = (world, n, input, h, each) => {
  for (let i = 0; i < n; i++) {
    const r = heliStep(h, typeof input === 'function' ? input(i / 60) : input, world, 1 / 60);
    if (each && each(r, i / 60) === false) break;
  }
};

test('heli: the rotor needs about three seconds to spin up before lift-off', () => {
  const world = flatOf(SURFACE.ROAD);
  const h = newHeli([0, 0], 0, { id: 'h' });
  assert.equal(h.kind, 'heli');
  assert.equal(h.rotor, 0);
  heliIn(world, 120, { lift: 1 }, h);
  assert.ok(Math.abs(h.y - world.heightAt(0, 0)) < 1e-6, `left the ground at ${h.y} after 2 s`);
  assert.ok(h.rotor > 0.5 && h.rotor < 1);
  heliIn(world, 240, { lift: 1 }, h);
  assert.ok(h.y > world.heightAt(h.x, h.z) + 5, `airborne after 6 s: ${h.y}`);
});

test('heli: climbs, hovers with centred sticks, flies forward and turns', () => {
  const world = flatOf(SURFACE.ROAD);
  const h = newHeli([0, 0], 0);
  heliIn(world, 300, { lift: 1 }, h);
  let climb = 0;
  heliIn(world, 120, { lift: 1 }, h, () => { climb = h.vy; });
  assert.ok(climb > 5 && climb < 12, `climb rate ${climb}`);
  heliIn(world, 300, { lift: 0 }, h);
  const y0 = h.y;
  heliIn(world, 600, {}, h);
  assert.ok(Math.abs(h.y - y0) < 1.5, `hover drifted ${h.y - y0}`);
  assert.ok(Math.hypot(h.vx, h.vz) < 1);
  assert.ok(Math.abs(h.pitch) < 0.02 && Math.abs(h.roll) < 0.02, 'levels itself');
  heliIn(world, 600, { pitch: 1 }, h, () => {
    if (h.z < -150) h.z += 250;
  });
  assert.ok(-h.vz > 20 && Math.abs(h.vx) < 1, `forward (north) at ${h.vx},${h.vz}`);
  const fast = newHeli([0, 0], EAST);
  heliIn(world, 300, { lift: 1 }, fast);
  heliIn(world, 60 * 60, { pitch: 1 }, fast, () => { if (fast.x > 150) fast.x -= 250; });
  assert.ok(fast.speed > 45 && fast.speed < 70, `top speed ${fast.speed}`);
  const yaw = newHeli([0, 0], 0);
  heliIn(world, 300, { lift: 1 }, yaw);
  heliIn(world, 60, { yaw: 1 }, yaw);
  assert.ok(yaw.heading > 0.5, `turned to ${yaw.heading}`);
});

test('heli: a ceiling 250 m above the ground and a soft wall at the world edge', () => {
  const world = flatOf(SURFACE.ROAD);
  const h = newHeli([150, 0], EAST);
  heliIn(world, 60 * 60, { lift: 1, pitch: 1 }, h, () => {
    assert.ok(world.inBounds(h.x, h.z), `left the world at ${h.x}`);
    assert.ok(h.y - world.heightAt(h.x, h.z) <= 250 + 1e-6);
  });
  assert.ok(h.y - world.heightAt(h.x, h.z) > 240);
});

test('heli: lands on a roof without damage; a hard landing damages it', () => {
  const world = paintedWorld({ buildings: [building(rect(30, -15, 60, 15), 8, 'roof')] });
  const h = newHeli([45, 0], 0);
  h.y = world.heightAt(45, 0) + 30;
  h.rotor = 1;
  let landed = false;
  heliIn(world, 60 * 40, { lift: -0.3 }, h, () => { if (h.landed) { landed = true; return false; } });
  assert.ok(landed, 'landed');
  assert.ok(Math.abs(h.y - world.roofHeightAt(45, 0)) < 0.05, `rests at ${h.y}`);
  assert.equal(h.health, VEHICLES.heli.health);
  heliIn(world, 120, {}, h);
  assert.ok(Math.abs(h.y - world.roofHeightAt(45, 0)) < 0.05, 'stays on the roof');

  const hard = newHeli([0, 0], 0);
  hard.y = world.heightAt(0, 0) + 60;
  hard.rotor = 1;
  const hits = [];
  heliIn(world, 60 * 20, { lift: -1 }, hard, (r) => { hits.push(...r.hits); });
  assert.ok(hard.health < VEHICLES.heli.health, `health ${hard.health}`);
  assert.ok(hits.some((x) => x.kind === 'ground' && x.speed > 4));
  assert.ok(Math.abs(hard.y - world.heightAt(hard.x, hard.z)) < 0.05);
});

test('heli: building sides and tree crowns are solid; destroyed at zero health it falls', () => {
  const world = paintedWorld({ buildings: [building(rect(40, -30, 70, 30), 25, 'tower')], trees: [[0, -60, 15, 4]] });
  const h = newHeli([0, 0], EAST);
  h.y = world.heightAt(0, 0) + 10;
  h.rotor = 1;
  const hits = [];
  heliIn(world, 60 * 10, { pitch: 1 }, h, (r) => {
    hits.push(...r.hits);
    assert.ok(h.x < 40, `inside the tower at ${h.x}`);
  });
  const wall = hits.find((x) => x.kind === 'wall');
  assert.ok(wall && wall.id === 'tower' && wall.speed > 5, JSON.stringify(hits));
  assert.ok(h.health < VEHICLES.heli.health);

  const t = newHeli([0, 0], 0);
  t.y = world.heightAt(0, 0) + 8;
  t.rotor = 1;
  const thits = [];
  heliIn(world, 60 * 10, { pitch: 1 }, t, (r) => {
    thits.push(...r.hits);
    if (t.y < 10 + 15) assert.ok(Math.hypot(t.x, t.z + 60) >= 4, 'inside a crown');
  });
  assert.ok(thits.some((x) => x.kind === 'tree' && x.id === 0), JSON.stringify(thits));

  const dead = newHeli([-100, 0], 0);
  dead.y = world.heightAt(-100, 0) + 40;
  dead.rotor = 1;
  dead.health = 0;
  heliIn(world, 60 * 15, { lift: 1 }, dead);
  assert.equal(dead.wrecked, true);
  assert.ok(Math.abs(dead.y - world.heightAt(dead.x, dead.z)) < 0.05, `fell to ${dead.y}`);
});

test('heli with the pilot assist: hovers where it is let go, turns in a bank, stops and sets down by itself', () => {
  const world = flatOf(SURFACE.ROAD), ground = world.heightAt(0, 0), up = () => { const h = newHeli([0, 0], 0); h.y = ground + 60; h.rotor = 1; h.landed = false; return h; };
  const fly = (h, seconds, input, each) => heliIn(world, Math.round(seconds * 60), { assist: true, ...input }, h, (r, t) => { if (h.z < -150) h.z += 250; if (h.x > 150) h.x -= 250; return each?.(r, t); });
  const off = newHeli([0, 0], 0);
  fly(off, 2.6, { lift: 1 });
  assert.ok(off.y > ground + 1, `off the ground within 2.6 s: ${(off.y - ground).toFixed(1)}`);
  const h = up();
  fly(h, 2, { lift: 1 });
  const y = h.y;
  fly(h, 5, {});
  assert.ok(h.y - y < 5 && Math.abs(h.vy) < 0.05, `keeps its height: ${(h.y - y).toFixed(1)} m further up`);
  fly(h, 16, { pitch: 1 });
  assert.ok(h.speed > 45, `fast after 16 s: ${h.speed}`);
  fly(h, 1.2, { pitch: 1, yaw: 1 });
  assert.ok(h.roll > 0.3, `leans into the turn: ${h.roll}`);
  fly(h, 1.5, { pitch: 1 });
  const course = Math.atan2(h.vx, -h.vz);
  assert.ok(Math.abs(Math.atan2(Math.sin(course - h.heading), Math.cos(course - h.heading))) < 0.12, 'and goes where its nose points');
  let t = 0;
  fly(h, 14, {}, (r, s) => { t = s; return h.speed > 1; });
  assert.ok(t < 9, `stands still after ${t.toFixed(1)} s`);
  fly(h, 3, {});
  assert.ok(h.speed < 0.1);
  fly(h, 40, { lift: -1 }, () => !h.landed);
  assert.ok(h.landed && h.health === VEHICLES.heli.health, `down held all the way is a soft landing: ${h.health}`);
});

test('heli: 6,000 random steps stay out of buildings, crowns, the ground and the void', () => {
  const { world, trees } = townWorld();
  const rng = seeded(4);
  let h = newHeli([0, -40], 0);
  let input = {};
  for (let i = 0; i < 6000; i++) {
    if (i % 60 === 0) input = { lift: 2 * rng() - 0.8, pitch: 2 * rng() - 1, roll: 2 * rng() - 1, yaw: 2 * rng() - 1 };
    heliStep(h, input, world, rng() < 0.02 ? 0.25 : 1 / 60);
    assert.ok(world.inBounds(h.x, h.z));
    assert.ok(Number.isFinite(h.x + h.y + h.z + h.vx + h.vy + h.vz));
    assert.ok(h.y >= world.heightAt(h.x, h.z) - 1e-6, `below ground at step ${i}`);
    for (const p of circle(h.x, h.z, 2.5, 12).concat([[h.x, h.z]])) {
      if (world.buildingAt(p[0], p[1])) assert.ok(h.y >= world.roofHeightAt(p[0], p[1]) - 1e-6, `in a building at step ${i}`);
    }
    for (const [x, z, th, cr] of trees) {
      if (Math.hypot(h.x - x, h.z - z) < cr + 2.5 - 0.05) assert.ok(h.y >= world.heightAt(x, z) + th - 1e-3, `in a crown at step ${i}`);
    }
    if (h.wrecked && h.landed) h = newHeli([0, -40], 0);
  }
});

test('arcade assist: turbo boost surges acceleration and steering rocks an overturned car upright', () => {
  const world = flatOf(SURFACE.ROAD);
  const normal = newVehicle('car', [0, 0]);
  const boosted = newVehicle('car', [0, 0]);
  for (let i = 0; i < 120; i++) {
    vehicleStep(normal, { throttle: 1 }, world, 1 / 60, { assist: true });
    vehicleStep(boosted, { throttle: 1, boost: true }, world, 1 / 60, { assist: true });
  }
  assert.ok(boosted.speed > normal.speed + 2, `boosted ${boosted.speed} <= normal ${normal.speed}`);
  assert.ok(boosted.boost < 0.5 && boosted.boosting, `boost drained to ${boosted.boost}`);
  for (let i = 0; i < 180; i++) vehicleStep(boosted, { throttle: 0 }, world, 1 / 60, { assist: true });
  assert.ok(boosted.boost > 0.7 && !boosted.boosting, `boost recharged to ${boosted.boost}`);

  const flipped = newVehicle('car', [0, 0]);
  flipped.tip = Math.PI;
  flipped.tipRate = 0;
  for (let i = 0; i < 150; i++) vehicleStep(flipped, { steer: 1 }, world, 1 / 60, { assist: true });
  assert.ok(!flipped.tip || Math.abs(Math.sin(flipped.tip)) < 0.05, `still flipped: tip=${flipped.tip}`);
});
