import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './helpers.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { ChassisLean, DriftChain, DRIFT, ackermann, surfaceGrip, gearLabel } from '../../public/golf/js/drive-dynamics.js';

const road = makeWorld({paint:()=>SURFACE.ROAD});
const memory = () => { let value = 0; return { get: () => value, set: (v) => { value = v; }, peek: () => value }; };

// A scripted car state: forward speed, slip angle and yaw rate per frame.
function drive(chain, car, frames, { speed, slip, yaw = 0, impact = 0 }) {
  let last = null;
  for (let i = 0; i < frames; i++) {
    car.speed = speed; car.slip = slip; car.heading += yaw / 60;
    const r = chain.step(car, 1 / 60, { impact });
    if (r) last = r;
  }
  return last;
}

test('chassis leans outward through a right turn, is capped by grip and settles without jitter', () => {
  const v = { ...newVehicle('car', [0, 0]), speed: 22 };
  const lean = new ChassisLean();
  const snowy = new ChassisLean();
  const snowCar = { ...v };
  for (let i = 0; i < 90; i++) {
    vehicleStep(v, { steer: 1, throttle: .6 }, road, 1 / 60);
    lean.step(v, 1 / 60, { grip: surfaceGrip(0, 0) });
    vehicleStep(snowCar, { steer: 1, throttle: .6 }, road, 1 / 60, { snow: 1 });
    snowy.step(snowCar, 1 / 60, { grip: surfaceGrip(0, 1) });
  }
  assert.ok(lean.roll < -.03 && lean.roll >= -.13, `roll ${lean.roll}`);
  assert.ok(Math.abs(snowy.roll) < Math.abs(lean.roll));
  for (let i = 0; i < 240; i++) { vehicleStep(v, { throttle: .6 }, road, 1 / 60); lean.step(v, 1 / 60); }
  assert.ok(Math.abs(lean.roll) < .01 && Math.abs(lean.rv) < .05);
  // Hard braking dives the nose (negative pitch) and stays bounded.
  for (let i = 0; i < 20; i++) { vehicleStep(v, { brake: true }, road, 1 / 60); lean.step(v, 1 / 60); }
  assert.ok(lean.pitch < -.02 && lean.pitch >= -.1);
  // A respawn teleport is not an acceleration.
  v.x += 400;
  lean.step(v, 1 / 60);
  assert.equal(lean.pitch, 0);
  assert.equal(lean.roll, 0);
});

test('ackermann turns the inside wheel tighter and keeps sign', () => {
  const right = ackermann(.4, 2.7, 1.6);
  assert.ok(right.right > right.left && right.left > 0);
  const left = ackermann(-.4, 2.7, 1.6);
  assert.ok(left.left < left.right && left.right < 0);
  assert.deepEqual(ackermann(0, 2.7, 1.6), { left: 0, right: 0 });
  assert.equal(gearLabel(3), '3');
  assert.equal(gearLabel('R'), 'R');
  assert.equal(gearLabel(undefined), '');
});

test('straight-line, reverse and low-speed sliding never score', () => {
  const chain = new DriftChain({ store: memory() });
  const car = { heading: 0, speed: 0, slip: 0 };
  drive(chain, car, 300, { speed: 40, slip: 0 });
  drive(chain, car, 300, { speed: 30, slip: .4, yaw: 0 });     // sideways but not rotating
  drive(chain, car, 300, { speed: 4, slip: .6, yaw: 1 });      // too slow
  drive(chain, car, 300, { speed: -8, slip: .6, yaw: 1 });     // reverse
  assert.equal(chain.points, 0);
  assert.equal(chain.view(), null);
  // Flicking the wheel faster than the settle time is jitter, not a drift.
  for (let i = 0; i < 40; i++) drive(chain, car, Math.floor(DRIFT.settle * 60) - 3, { speed: 18, slip: i % 2 ? .4 : -.4, yaw: i % 2 ? 1 : -1 });
  assert.equal(chain.points, 0);
});

test('linked opposite drifts raise the multiplier and bank into a persisted best', () => {
  const store = memory();
  const chain = new DriftChain({ store });
  const car = { heading: 0, speed: 0, slip: 0 };
  drive(chain, car, 90, { speed: 18, slip: .45, yaw: .9 });
  assert.ok(chain.points > 0 && chain.multiplier === 1);
  assert.equal(chain.view().tone, 'live');
  drive(chain, car, 30, { speed: 18, slip: .05 });              // transition inside the grace window
  assert.equal(chain.view().tone, 'hold');
  drive(chain, car, 90, { speed: 18, slip: -.45, yaw: -.9 });
  assert.equal(chain.multiplier, 1.5);
  const banked = drive(chain, car, 150, { speed: 18, slip: 0 });
  assert.equal(banked.type, 'bank');
  assert.ok(banked.record && banked.points > 0);
  assert.equal(store.peek(), banked.points);
  assert.equal(chain.view().sub, 'New best');
  assert.equal(new DriftChain({ store }).best, banked.points);
});

test('contact or spinning out drops the unbanked chain and keeps the best', () => {
  const store = memory();
  store.set(500);
  const chain = new DriftChain({ store });
  const car = { heading: 0, speed: 0, slip: 0 };
  drive(chain, car, 120, { speed: 20, slip: .5, yaw: 1 });
  const lost = drive(chain, car, 1, { speed: 20, slip: .5, yaw: 1, impact: 6 });
  assert.equal(lost.type, 'fail');
  assert.equal(lost.reason, 'Contact');
  assert.equal(chain.points, 0);
  drive(chain, car, 120, { speed: 20, slip: .5, yaw: 1 });
  assert.equal(drive(chain, car, 1, { speed: 12, slip: 1.6, yaw: 2 }).reason, 'Spun out');
  assert.equal(chain.best, 500);
  assert.equal(store.peek(), 500);
  chain.cancel();
  assert.equal(chain.view(), null);
});

test('a real handbrake turn in the simulation registers a drift', () => {
  const v = { ...newVehicle('rally', [0, 0]), speed: 24 };
  const chain = new DriftChain({ store: memory() });
  let peak = 0;
  for (let i = 0; i < 150; i++) {
    const input = i < 25 ? { steer: 1, handbrake: true, throttle: .3 } : { steer: .6, throttle: .8 };
    vehicleStep(v, input, road, 1 / 60);
    chain.step(v, 1 / 60);
    peak = Math.max(peak, Math.abs(v.slip));
  }
  assert.ok(peak > DRIFT.minAngle, `peak slip ${peak}`);
  assert.ok(chain.points > 0 || chain.result?.type, 'drift should score or resolve');
});

test('brief flicks cannot inflate an existing score or prolong the window', () => {
  const chain = new DriftChain({store:memory()});
  const car = {heading:0, speed:0, slip:0};
  drive(chain, car, 70, {speed:18, slip:.39, yaw:.9});
  const points = Math.round(chain.points);
  let result;
  for (let i=0; i<125; i++) {
    const event = drive(chain, car, 1, {speed:18, slip:i%2 ? 0 : -.45, yaw:.95});
    if (event) result=event;
  }
  assert.equal(result?.type,'bank');
  assert.equal(result.points,points);
});
