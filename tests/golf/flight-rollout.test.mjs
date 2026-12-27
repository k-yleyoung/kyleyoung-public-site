import test from 'node:test';
import assert from 'node:assert/strict';
import { freeStart, groundRoll, rollWish, settled } from '../../public/golf/js/airport-ground-roll.js';
import { FLEET } from '../../public/golf/js/airshow-fleet.js';

const DT = 1 / 30;
/** Rolls on from a touchdown at landing speed; keys(t) gives the wish. Returns the speed after every second, or 'up' when it flew. */
function roll(spec, keys, seconds) {
  const f = { ...freeStart(0, 0, 0), phase: 'ground', engine: 1, power: 0.3, speed: spec.speed * 0.95, elapsed: 0, ...settled() }, out = [];
  for (let t = 0; t < seconds; t += DT) {
    const k = keys(t);
    if (groundRoll(f, spec, DT, { steer: 0, brake: !!k.brake, ...rollWish(f, DT, k) }) === 'liftoff') return { up: t, f };
    out.push(f.speed);
  }
  return { up: null, f, out };
}

test('after a landing every type rolls out and stops by itself, with nothing held or with W or Shift still held from the air', () => {
  assert.ok(FLEET.length >= 6);
  for (const spec of FLEET) for (const keys of [() => ({}), () => ({ lift: 1 }), () => ({ run: true })]) {
    const { up, out } = roll(spec, keys, 60);
    assert.equal(up, null, `${spec.id} stays down`);
    assert.ok(out.every((v, i) => !i || v <= out[i - 1] + 1e-6), `${spec.id} only slows down`);
    assert.ok(out[Math.round(12 / DT)] < spec.speed * 0.5, `${spec.id} is slow after twelve seconds: ${out[Math.round(12 / DT)]}`);
  }
});

test('W let go and pressed again is a touch and go, and a takeoff once begun needs no key held', () => {
  for (const spec of FLEET) {
    const again = roll(spec, (t) => (t < 1 ? { lift: 1 } : t < 1.2 ? {} : { lift: 1 }), 40);
    assert.ok(again.up > 1.2, `${spec.id} flies again: ${again.up}`);
    const f = { ...freeStart(0, 0, 0), phase: 'ground', engine: 1, elapsed: 0 };
    let up = null;
    for (let t = 0; t < 60 && up === null; t += DT) if (groundRoll(f, spec, DT, { steer: 0, ...rollWish(f, DT, { lift: f.speed < 14 ? 1 : 0 }) }) === 'liftoff') up = t;
    assert.ok(up !== null, `${spec.id} takes off by itself after W was let go at 14 m/s`);
  }
});
