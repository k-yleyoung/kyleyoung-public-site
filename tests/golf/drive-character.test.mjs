// The player's cars (vehicle.js with `assist`, drive-character.js): every class has a character of its own, and a slide
// can be started on purpose, held on keys or a stick, and caught. AI drivers keep the plain tyre model.
import assert from 'node:assert/strict';
import test from 'node:test';
import { VEHICLES, newVehicle, vehicleFeel, vehicleStep } from '../../public/golf/js/vehicle.js';
import { CHARACTER, MODELS } from '../../public/golf/js/drive-character.js';
import { CAR_MODELS } from '../../public/golf/js/vehicle-variants.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { makeWorld } from './helpers.mjs';

const DEG = 180 / Math.PI, MPH = 0.44704, G = 9.81;
const road = makeWorld({ paint: () => SURFACE.ROAD });
const gravel = makeWorld({ paint: () => SURFACE.ROAD });
gravel.course.roads = [{ pts: [[-200, 0], [200, 0]], width: 420, surface: 'gravel' }];
const CARS = { sedan: ['car'], hatch: ['car', 'x', 'hatchback'], suv: ['suv'], pickup: ['pickup'], police: ['police'], coupe: ['coupe'], roadster: ['roadster'],
  rally: ['rally'], muscle: ['coupe', 'exotic:mustang'], exotic: ['coupe', 'exotic:mclaren'] };
const make = (name, speed = 0) => { const [kind, id = 'x', variant] = CARS[name], v = newVehicle(kind, [0, 0], 0, { id, variant }); v.speed = speed; v.y = 10; return v; };
function step(v, input, { world = road, dt = 1 / 60, wetness = 0, assist = true } = {}) {
  vehicleStep(v, input, world, dt, { assist, wetness });
  if (Math.abs(v.x) > 90) v.x -= Math.sign(v.x) * 180;
  if (Math.abs(v.z) > 90) v.z -= Math.sign(v.z) * 180;
}
const travel = (v) => Math.hypot(v.speed, v.lat);

/** A handbrake turn from 40 mph, then a driver holding about `target` degrees on the throttle: keys (three wheel positions,
 *  decided ten times a second) or a stick. Seconds past 12 degrees, the worst angle, and the car. */
function hold(name, { stick = false, target = 26, seconds = 6, ...near } = {}) {
  const v = make(name, 40 * MPH);
  let held = 0, worst = 0, steer = 1;
  for (let i = 0; i < seconds * 60; i++) {
    const out = -v.slip * DEG;
    if (stick) steer = Math.max(-1, Math.min(1, (target - out) / 16));
    else if (i % 6 === 0) steer = out > target + 4 ? -1 : out < target - 4 ? 1 : 0;
    step(v, i < 30 ? { throttle: .3, steer: 1, handbrake: true } : { throttle: 1, steer }, near);
    worst = Math.max(worst, Math.abs(v.slip) * DEG);
    if (Math.abs(v.slip) * DEG > 12) held += 1 / 60;
  }
  return { held, worst, v };
}
/** Foot flat and the wheel hard over from 33 mph, with or without the handbrake first: what it settles at. */
function keysDown(name, { handbrake = true, ...near } = {}) {
  const v = make(name, 15);
  let angle = 0, speed = 0, turn = 0, n = 0;
  for (let i = 0; i < 390; i++) {
    step(v, handbrake && i < 27 ? { throttle: .3, steer: 1, handbrake: true } : { throttle: 1, steer: 1 }, near);
    if (i > 240) { angle -= v.slip * DEG; speed += travel(v); turn += Math.abs(v.yawRate); n++; }
  }
  return { angle: angle / n, mph: speed / n / MPH, radius: speed / turn };
}

test('every car holds a slide for more than four seconds, on keys and on a stick, dry, wet and on gravel, without spinning', () => {
  for (const name of Object.keys(CARS)) {
    for (const near of [{}, { stick: true }, { wetness: 1 }, { world: gravel }]) {
      const { held, worst } = hold(name, near);
      assert.ok(held > 4, `${name} ${JSON.stringify(Object.keys(near))} held ${held.toFixed(1)} s`);
      assert.ok(worst < 65, `${name} worst angle ${worst.toFixed(0)}`);
    }
  }
});

test('letting the wheel go straightens a held slide, opposite lock does it sooner, and neither swings the other way', () => {
  for (const name of Object.keys(CARS)) {
    const time = (steer) => {
      const { v } = hold(name, { seconds: 2.5 });
      let t = 0, other = 0;
      const from = Math.abs(v.slip) * DEG;
      for (; t < 4 && Math.abs(v.slip) * DEG > 3; t += 1 / 60) step(v, { throttle: .6, steer });
      for (let i = 0; i < 40; i++) { step(v, { throttle: .6, steer: 0 }); other = Math.max(other, v.slip * DEG); }
      return { t, from, other };
    };
    const free = time(0), caught = time(-.6);
    assert.ok(free.from > 12, `${name} was sliding (${free.from.toFixed(0)})`);
    assert.ok(free.t > .15 && free.t < 1.8, `${name} runs straight after ${free.t.toFixed(2)} s`);
    assert.ok(caught.t < free.t, `${name} opposite lock ${caught.t.toFixed(2)} s against ${free.t.toFixed(2)} s`);
    assert.ok(free.other < 6, `${name} swings back ${free.other.toFixed(1)}`);
  }
});

test('half a stick holds a shallower slide than a whole one', () => {
  for (const name of ['coupe', 'rally', 'muscle', 'pickup']) {
    const settle = (steer) => {
      const v = make(name, 16);
      for (let i = 0; i < 200; i++) step(v, i < 27 ? { throttle: .3, steer: 1, handbrake: true } : { throttle: 1, steer });
      return -v.slip * DEG;
    };
    const half = settle(.4), full = settle(1);
    assert.ok(half > 8 && full > half + 6, `${name}: ${half.toFixed(0)} at .4, ${full.toFixed(0)} at 1`);
  }
});

test('each class slides in its own way: angle, pace and size of the arc', () => {
  const r = Object.fromEntries(Object.keys(CARS).map((name) => [name, keysDown(name)]));
  const say = JSON.stringify(r);
  // The muscle car hangs its tail out furthest; an exotic slides shallow and fast; front drive washes its speed off.
  assert.ok(r.muscle.angle > r.roadster.angle + 5 && r.roadster.angle > r.rally.angle + 4 && r.rally.angle > r.exotic.angle, say);
  assert.ok(r.exotic.mph > 1.8 * r.hatch.mph && r.coupe.mph > 1.5 * r.sedan.mph && r.rally.mph > 1.5 * r.hatch.mph, say);
  assert.ok(r.hatch.angle > r.sedan.angle + 4, say);
  assert.ok(r.muscle.radius > 1.2 * r.roadster.radius, say);
});

test('only big power and rear drive break away on the throttle; an exotic corners far harder than the muscle car', () => {
  const floored = (name) => { const v = make(name, 11); let out = 0; for (let i = 0; i < 180; i++) { step(v, i < 60 ? { throttle: .25, steer: 1 } : { throttle: 1, steer: 1 }); out = Math.max(out, -v.slip * DEG); } return out; };
  assert.ok(floored('muscle') > 25, `muscle ${floored('muscle')}`);
  for (const name of ['sedan', 'hatch', 'suv', 'police', 'exotic', 'rally']) assert.ok(floored(name) < 9, `${name} ${floored(name)}`);
  const pad = (name) => { const v = make(name, 18); let g = 0; for (let i = 0; i < 150; i++) { step(v, { throttle: .35, steer: 1 }); if (i > 90) g += Math.abs(v.yawRate) * travel(v) / 59 / G; } return g; };
  assert.ok(pad('muscle') < 1.25 && pad('exotic') > 1.6 * pad('muscle'), `muscle ${pad('muscle')}, exotic ${pad('exotic')}`);
  assert.ok(pad('hatch') > 1.03 * pad('sedan') && pad('sedan') > 1.1 * pad('pickup'), `${pad('hatch')} ${pad('sedan')} ${pad('pickup')}`);
});

test('throwing the weight across brings the tail round without the handbrake, in the cars made for it', () => {
  // Steer away for a third of a second, brake and steer in, then the throttle.
  const flick = (name) => { const v = make(name, 50 * MPH); let out = 0; for (let i = 0; i < 110; i++) { step(v, i < 21 ? { throttle: .4, steer: -1 } : i < 45 ? { brake: true, steer: 1 } : { throttle: 1, steer: 1 }); out = Math.max(out, -v.slip * DEG); } return out; };
  for (const name of ['rally', 'roadster', 'muscle', 'hatch']) assert.ok(flick(name) > 12, `${name} ${flick(name).toFixed(1)}`);
  for (const name of ['sedan', 'suv']) assert.ok(flick(name) < 8, `${name} ${flick(name).toFixed(1)}`);
});

test('a beginner stays on the road: a swerve at 60 mph and a tap of the wheel on gravel, foot flat, settle by themselves', () => {
  for (const name of Object.keys(CARS)) {
    const v = make(name, 60 * MPH);
    let worst = 0;
    for (let i = 0; i < 105; i++) { step(v, { throttle: 1, steer: i < 21 ? 1 : i < 45 ? -1 : 0 }); worst = Math.max(worst, Math.abs(v.slip) * DEG); }
    assert.ok(worst < 9, `${name} swerve ${worst.toFixed(1)}`);
    assert.ok(Math.abs(v.slip) * DEG < 1.5 && Math.abs(v.yawRate) < .06, `${name} settled: ${(v.slip * DEG).toFixed(1)}, ${v.yawRate.toFixed(3)}`);
    const g = make(name, 12);
    for (let i = 0; i < 240; i++) step(g, { throttle: 1, steer: i < 15 ? .5 : 0 }, { world: gravel });
    assert.ok(Math.abs(g.slip) * DEG < 1.5 && Math.abs(g.yawRate) < .05, `${name} on gravel: ${(g.slip * DEG).toFixed(1)}, ${g.yawRate.toFixed(3)}`);
  }
});

test('the same slide at 30, 60 and 144 frames a second', () => {
  for (const name of ['coupe', 'sedan', 'muscle']) {
    const at = (hz) => { const v = make(name, 16); for (let i = 0; i < 3 * hz; i++) step(v, i < .45 * hz ? { throttle: .3, steer: 1, handbrake: true } : { throttle: 1, steer: 1 }, { dt: 1 / hz }); return [-v.slip * DEG, travel(v)]; };
    const [a, b, c] = [30, 60, 144].map(at);
    for (const o of [a, c]) assert.ok(Math.abs(o[0] - b[0]) < 4 && Math.abs(o[1] - b[1]) < 1.5, `${name}: ${[a, b, c].map((q) => q.map((n) => n.toFixed(1)).join('/')).join(' ')}`);
  }
});

test('drivers other than the player keep the plain model, and nothing on wheels outruns the online server', () => {
  for (const name of Object.keys(CARS)) {
    const v = make(name, 18);
    for (let i = 0; i < 120; i++) step(v, i < 27 ? { throttle: .3, steer: 1, handbrake: true } : { throttle: 1, steer: 1 }, { assist: false });
    assert.equal(v.drift || 0, 0, name);
    assert.equal(v.sway, undefined, name);
  }
  const fast = newVehicle('coupe', [0, 0], 0, { id: 'exotic:jesko' });
  fast.speed = 105; fast.y = 10;
  for (let i = 0; i < 300; i++) { step(fast, { throttle: 1, boost: true }); assert.ok(travel(fast) < 112, `${travel(fast)}`); }
});

/** A right-angle street corner, from 45 mph 70 m before it to 70 m past it on 11 m of road: seconds, or Infinity off it. */
function corner(name, slide, entry, turnAt) {
  const v = make(name, 45 * MPH);
  v.z = 70;
  let turned = false, pulled = 0;
  for (let t = 0; t < 14; t += 1 / 60) {
    turned ||= v.z <= turnAt;
    let input;
    if (!turned) input = v.speed > entry && (v.speed ** 2 - entry ** 2) / 2 / Math.max(.1, v.z - turnAt) > 6 ? { brake: true } : { throttle: v.speed < 45 * MPH ? .6 : 0 };
    else if (v.heading < (slide ? 1.25 : 1.35)) {
      if (slide && pulled < 21) { pulled++; input = { steer: 1, handbrake: true }; } else input = { steer: 1, throttle: slide ? 1 : v.speed < entry ? .6 : 0 };
    } else input = { throttle: 1, steer: Math.max(-1, Math.min(1, 3 * (Math.PI / 2 - v.heading) + .12 * v.z)) };
    vehicleStep(v, input, road, 1 / 60, { assist: true });
    if (Math.max(v.x > 5.5 && v.z > 5.5 ? Math.min(v.x, v.z) : 0, -v.x, -v.z) > 5.6) return Infinity;
    if (v.x >= 70) return t;
  }
  return Infinity;
}

test('a slide is for show: the best one through a street corner is slower than the best line on grip', () => {
  for (const name of ['sedan', 'coupe', 'muscle']) {
    const best = [false, true].map((slide) => { let b = Infinity; for (let mph = 20; mph <= 42; mph += 2) for (let at = -2; at <= 24; at += 2) b = Math.min(b, corner(name, slide, mph * MPH, at)); return b; });
    assert.ok(Number.isFinite(best[1]) && best[1] > best[0] + .15, `${name}: ${best.map((b) => b.toFixed(2))}`);
  }
});

test('no car that can be kept in a garage passes the 90 m/s the online server allows it, turbo and all', () => {
  for (const kind of Object.keys(VEHICLES)) {
    if (kind === 'heli') continue;
    for (const [variant] of CAR_MODELS[kind] ?? [[]]) {
      const v = newVehicle(kind, [0, 0], 0, { id: 'garage:p1:0', variant });
      v.y = 10;
      for (let i = 0; i < 2400; i++) { if (v.boost !== undefined) v.boost = 1; step(v, { throttle: 1, boost: true }); }
      assert.ok(travel(v) < 90, `${kind} ${variant} ${travel(v).toFixed(1)}`);
    }
  }
});

test('every kind, road model and test-car style has a character, and carts, carriers and helicopters have none', () => {
  for (const [kind, list] of Object.entries(CAR_MODELS)) for (const [variant] of list) assert.ok(vehicleFeel(newVehicle(kind, [0, 0], 0, { id: 'x', variant })), `${kind} ${variant}`);
  assert.equal(vehicleFeel(newVehicle('car', [0, 0], 0, { id: 'x', variant: 'hatchback' })), MODELS.hatchback);
  assert.equal(vehicleFeel(newVehicle('car', [0, 0], 0, { id: 'x' })), CHARACTER.car);
  assert.equal(vehicleFeel(newVehicle('coupe', [0, 0], 0, { id: 'exotic:mustang' })), CHARACTER.muscle);
  assert.equal(vehicleFeel(newVehicle('coupe', [0, 0], 0, { id: 'exotic:rb22' })), CHARACTER.track);
  assert.equal(vehicleFeel(newVehicle('cart', [0, 0])), null);
  assert.equal(vehicleFeel({ kind: 'heli', id: 'h' }), null);
  for (const [name, c] of [...Object.entries(CHARACTER), ...Object.entries(MODELS)]) for (const [k, n] of Object.entries(c)) assert.ok(Number.isFinite(n) && n > 0, `${name}.${k}`);
});
