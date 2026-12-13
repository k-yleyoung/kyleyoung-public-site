import assert from 'node:assert/strict';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { snowCover, localForecast } from '../../public/golf/js/seasonal-weather.js';
import { streetWeatherAt } from '../../public/golf/js/street-weather.js';
import { TireTrails } from '../../public/golf/js/tire-trails.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { makeWorld } from './helpers.mjs';

const road = makeWorld({ paint: () => SURFACE.ROAD });
const start = (speed = 22, kind = 'car', id = 'park:27') => ({ ...newVehicle(kind, [0, 0], 0, { id }), speed });
function drive(v, input, seconds, conditions, world = road, dt = 1 / 60) {
  for (let i = 0; i < Math.round(seconds / dt); i++) vehicleStep(v, input, world, dt, conditions);
  return v;
}
const packed = { snow: 1 };
const wet = { wetness: 1 };

test('cover and thaw ease at consistent rates without mutating the shared forecast', () => {
  const shared = streetWeatherAt(225);
  const before = { ...shared };
  assert.equal(localForecast(shared, 'snow').rain, 0);
  let cover;
  for (let i = 0; i < 60; i++) cover = snowCover(cover, true, 1 / 60);
  assert.ok(cover > 0.5 && cover < 0.8);
  assert.ok(Math.abs(cover - snowCover(0, true, 1)) < 1e-10);
  assert.ok(snowCover(cover, false, 0.2) < cover);
  assert.equal(snowCover(cover, false, 6), 0);
  assert.equal(snowCover(undefined, false, 1 / 60), 0);
  assert.deepEqual(shared, before);
});

test('snow lengthens a stop progressively, limits launch in either gear and replaces rain losses', () => {
  const stop = (conditions) => -drive(start(), { brake: true }, 6, conditions).z;
  assert.ok(stop({}) < stop(wet) && stop(wet) < stop(packed));
  assert.ok(stop(packed) > 49 && stop(packed) < 54);
  assert.ok(stop({ snow: 0.4 }) < stop({ snow: 0.8 }));
  for (const throttle of [-1, 1]) {
    const launch = (conditions) => Math.abs(drive(start(0), { throttle }, 1, conditions).speed);
    assert.ok(launch(packed) > 0 && launch(packed) < launch(wet) && launch(wet) < launch({}));
  }
  const corner = (conditions) => drive(start(), { steer: 0.91, throttle: 0.58 }, 1, conditions);
  assert.deepEqual(corner(packed), corner({ snow: 1, wetness: 1 }));
  assert.deepEqual(corner(packed), corner({ snow: 1.4 }));
  for (const snow of [0, -1, NaN, Infinity, '1']) assert.deepEqual(corner({ snow, ...wet }), corner(wet));
});

test('snow steering keeps parking manoeuvres precise and allows recovery from a handbrake slide', () => {
  const turn = (speed, conditions, handbrake = false) =>
    drive(start(speed), { steer: 1, throttle: 0.67, handbrake }, 0.7, conditions);
  const parking = turn(5, packed);
  assert.ok(Math.abs(parking.slip) < 0.05);
  const rain = turn(22, wet),
    snow = turn(22, packed);
  assert.ok(snow.heading < rain.heading && Math.abs(snow.slip) > Math.abs(rain.slip));
  const drift = turn(22, packed, true);
  assert.ok(Math.abs(drift.slip) > 0.3);
  // Packed snow has about half the grip of a dry road, so catching the slide takes a little longer than on rain
  // (0.8 s here, 0.65 s on a wet road) since the tyre model replaced the kinematic yaw.
  const counter = drive({ ...drift }, { steer: -1, throttle: 0.58 }, 0.8, packed);
  const released = drive({ ...drift }, { throttle: 0.58 }, 0.8, packed);
  assert.ok(Math.abs(counter.slip) < 0.08 && Math.abs(released.slip) > 0.15);
  assert.equal(counter.rearLock, 0);
});

test('each snowy wheel follows its own surface and substep rates remain stable', () => {
  const edge = makeWorld({ paint: (x) => (x < 0 ? SURFACE.ROAD : SURFACE.ROUGH) });
  const travel = (x, dt) => drive({ ...start(16), x }, { brake: true }, 2, packed, edge, dt);
  const middle = travel(0);
  assert.ok(travel(-3).z > middle.z && travel(3).z < middle.z);
  assert.ok(Math.abs(travel(0, 1 / 30).speed - middle.speed) < 1e-9);
  const stop = drive(start(10, 'cart'), { brake: true }, 5, packed);
  assert.equal(stop.speed, 0);
  const tuned = drive(start(16, 'suv', 'park:8'), { brake: true }, 1, packed);
  assert.ok(tuned.speed < drive(start(16, 'suv'), { brake: true }, 1, packed).speed);
});

test('straight snowy travel prints bounded paired tracks, skips grass and thaws without turning into skid marks', () => {
  const models = {
    car: {
      wheels: [
        { x: -0.81, z: 1, w: 0.22 },
        { x: 0.81, z: 1, w: 0.22 },
      ],
    },
  };
  const trails = new TireTrails(road, models, 4);
  const v = start(7);
  try {
    const draw = (time, snow, z) => {
      trails.observe({ ...v, z }, time, snow);
      trails.update(time, snow);
    };
    draw(0, 0, 0);
    draw(0.1, 0, -0.7);
    assert.equal(trails.used, 0);
    for (let i = 2; i <= 9; i++) draw(i / 10, 0.9, -i * 0.7);
    assert.equal(trails.used, 4);
    assert.equal(trails.mesh.geometry.drawRange.count, 48);
    assert.ok(trails.marks.getZ(0) < 0 && trails.marks.getZ(6) < 0);
    assert.ok(trails.tread.getX(2) > trails.tread.getX(0));
    draw(1, 0, -7);
    assert.equal(trails.mesh.material.uniforms.uSnow.value, 0);
    assert.equal(trails.mesh.material.uniforms.uThaw.value, 1);
    trails.world = { surfaceAt: () => SURFACE.ROUGH };
    draw(1.1, 1, -7.7);
    draw(1.2, 1, -8.4);
    assert.ok(trails.lastMark < 1);
    trails.update(40, 1);
    assert.equal(trails.mesh.visible, false);
  } finally {
    trails.mesh.geometry.dispose();
    trails.mesh.material.dispose();
  }
});
