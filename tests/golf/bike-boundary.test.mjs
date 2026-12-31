import test from 'node:test';
import assert from 'node:assert/strict';
import { BIKES, BIKE_SPECS } from '../../public/golf/js/bike-designs.js';
import { balance, settleBike } from '../../public/golf/js/bike-dynamics.js';

const road = { mu: 1, ay: 0, accel: 0, firm: 1, landed: 0 };
const dt = 1 / 60;

function step(v) {
  const spec = BIKE_SPECS[v.kind];
  const hit = balance(v, spec, {}, road, dt);
  settleBike(v, spec, 0, 0, 0, dt);
  return hit;
}

for (const [side, frames] of [[-1, 18], [1, 30]]) {
  test(`a bicycle released ${frames} frames into a pickup falls back and can be lifted again`, () => {
    // A rolling dismount, then the bicycle comes to a stop on its side.
    const v = { kind: 'bicycle', speed: 3, lean: side * 0.1, driver: null };
    const rest = side * BIKE_SPECS[v.kind].restLean;
    for (let i = 0; i < 120 && !v.fallen; i++) step(v);
    v.speed = 0;
    assert.equal(v.fallen, side);
    assert.equal(v.roll, rest);
    assert.equal(v.unsettled, false);

    v.driver = 'me';
    for (let i = 0; i < frames; i++) step(v);
    assert.equal(v.fallen, side);
    assert.ok(v.roll * side > 0 && v.roll * side < Math.abs(rest));

    // At rest, roam only steps the empty bike while it is unsettled.
    v.driver = null;
    for (let i = 0; i < 120 && v.unsettled; i++) assert.equal(step(v), 0, 'no second damage from the same fall');
    assert.equal(v.roll, rest);
    assert.equal(v.unsettled, false);

    v.driver = 'me';
    for (let i = 0; i < 60 && v.fallen; i++) step(v);
    assert.equal(v.fallen, 0);
    assert.ok(Math.abs(v.roll) < 0.1 && !v.spill);

    // Letting go as soon as the lift finishes should park it on its stand.
    v.driver = null;
    for (let i = 0; i < 120 && v.unsettled; i++) step(v);
    assert.equal(v.stand, 1);
    assert.equal(v.roll, BIKES[v.kind].standLean);
    assert.equal(v.unsettled, false);
  });
}
