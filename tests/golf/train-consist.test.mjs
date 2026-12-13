import assert from 'node:assert/strict';
import test from 'node:test';
import { CAR, SLACK, makeConsist, reversedConsist, hashSeed } from '../../public/golf/js/train-consist.js';
import { planSpeeds, profileAt, timeAtProgress, stepSlack, carProgress, tractive, MPH } from '../../public/golf/js/train-schedule.js';
import { crossingWarning, mergeWarning, protectionFor, WARN_LEAD } from '../../public/golf/js/train-crossings.js';
import { deckHeight, climbSpot } from '../../public/golf/js/train-pose.js';
import { VARIANTS, bodyGeometry, truckGeometry, cabInteriorGeometry, containerGeometry } from '../../public/golf/js/train-geometry.js';

test('rolling stock has real proportions: six-axle diesel, 53 ft wells, 89 ft autoracks', () => {
  assert.ok(Math.abs(CAR.loco.length - 22.3) < 0.2 && CAR.loco.axles === 3);
  assert.ok(CAR.loco.height > 4.6 && CAR.loco.height < 4.8 && CAR.loco.width < 3.25);
  assert.ok(CAR.well.length > 23 && CAR.autorack.length > 28 && CAR.autorack.height > 5.5);
  for (const [type, c] of Object.entries(CAR)) {
    assert.ok(c.trucks < c.length - 2, `${type} trucks inside the car`);
    assert.ok(c.width <= 3.3, `${type} inside the loading gauge`);
  }
});

test('consists are deterministic per seed, engines first, unit trains of like cars', () => {
  const a = makeConsist('grain', hashSeed('cpkc', 'grain', 3)), b = makeConsist('grain', hashSeed('cpkc', 'grain', 3));
  assert.deepEqual(a, b);
  assert.equal(a.cars[0].type, 'loco');
  assert.ok(a.cars.filter(c => c.type === 'hopper').length >= 84);
  const inter = makeConsist('intermodal', 77);
  assert.ok(inter.cars.filter(c => c.type === 'well').every(c => Array.isArray(c.boxes) && c.boxes.length >= 1 && c.boxes.length <= 2));
  const local = makeConsist('local', 5);
  assert.equal(local.cars.at(-1).type, 'loco');
  assert.equal(local.cars.at(-1).reverse, true, 'the rear engine faces back');
  const back = reversedConsist(local);
  assert.equal(back.cars[0].type, 'loco');
  assert.equal(back.cars[0].reverse, false, 'turned round, the rear engine leads facing forward');
  const short = makeConsist('manifest', 9, { maxLength: 400 });
  assert.ok(short.length <= 400 && Math.abs(short.length - short.cars.reduce((s, c) => s + c.length, 0)) < 1e-6);
  assert.ok(a.mass > 1e7 && a.power > 0);
});

test('speed profiles keep under the limit for the whole train length and start and end as asked', () => {
  const limit = (p) => (p > 400 && p < 600 ? 4 : 15);
  const plan = planSpeeds(0, 1500, { limit, length: 300, accel: () => 0.25, brake: 0.15, v0: 10, v1: 0 });
  for (let i = 0; i < plan.p.length; i++) {
    const p = plan.p[i];
    // While any part of a 300 m train is in the slow stretch, the head stays slow.
    if (p > 400 && p < 900) assert.ok(plan.v[i] <= 4 + 1e-4, `slow at ${p}`);
    assert.ok(plan.v[i] <= 15 + 1e-4);
  }
  assert.equal(plan.v.at(-1), 0);
  // Braking never exceeds the planned deceleration.
  for (let i = 1; i < plan.p.length; i++) {
    const dv2 = plan.v[i - 1] ** 2 - plan.v[i] ** 2;
    assert.ok(dv2 <= 2 * 0.15 * (plan.p[i] - plan.p[i - 1]) + 1e-3);
  }
});

test('profiles give position from time and time from position consistently', () => {
  const plan = planSpeeds(0, 800, { limit: () => 12, length: 100, accel: () => 0.3, brake: 0.2, v0: 0, v1: 0 });
  const t = new Float64Array(plan.p.length);
  for (let i = 1; i < t.length; i++) t[i] = t[i - 1] + (plan.p[i] - plan.p[i - 1]) / Math.max(1e-4, (plan.v[i] + plan.v[i - 1]) / 2);
  const profile = { ...plan, t, end: t.at(-1) };
  for (const q of [10, 200, 555, 790]) {
    const at = timeAtProgress(profile, q);
    assert.ok(Math.abs(profileAt(profile, at).p - q) < 0.05, `progress ${q}`);
  }
  assert.equal(timeAtProgress(profile, 900), null);
});

test('coupler slack stays within the knuckle play and never pulls a car backwards', () => {
  const slack = new Float32Array(40).fill(-SLACK);
  for (let k = 0; k < 400; k++) stepSlack(slack, 5, 0.3, 1 / 30);
  assert.ok(slack.every(s => s <= SLACK + 1e-6 && s >= -SLACK - 1e-6));
  assert.ok(slack[0] > SLACK * 0.9 && slack[39] > SLACK * 0.9, 'stretched under power');
  const before = Float32Array.from(slack);
  stepSlack(slack, 0, 0, 1 / 30);
  assert.ok(slack.every((s, i) => s <= before[i] + 1e-6), 'standing still: couplings only close up');
  const consist = makeConsist('local', 11);
  const ends = carProgress(consist, 1000, slack.subarray(0, consist.cars.length));
  for (let i = 1; i < consist.cars.length; i++) assert.ok(ends[i * 2] <= ends[i * 2 - 1] + 1e-9);
  assert.ok(tractive(consist, 10 * MPH) > 0);
});

test('crossing warning: lights 25 s out, gates down before the train, up after the last car', () => {
  assert.equal(protectionFor('cpkc', 'West 3rd Street'), 'gates');
  assert.equal(protectionFor('mnc', 'Asher Street'), 'flashers');
  assert.equal(protectionFor('mnc', 'Cowgill Street'), 'stop');
  assert.equal(protectionFor('mnc', 'Samuel Street'), 'crossbucks');
  const arrive = 100, clear = 160;
  const at = (t, p = 'gates') => ({ ...crossingWarning(t, arrive, clear, p) });
  assert.equal(at(arrive - WARN_LEAD - 3).flash, false);
  assert.equal(at(arrive - WARN_LEAD + 0.5).flash, true);
  assert.equal(at(arrive - WARN_LEAD + 0.5).gate, 0, 'gates wait while the lights warn');
  assert.ok(at(arrive - WARN_LEAD + 0.5).bell);
  assert.equal(at(arrive - 5).gate, 1, 'fully down well before the train');
  assert.ok(at(arrive).hold && at(clear).hold);
  assert.equal(at(clear + 30).flash, false);
  assert.equal(at(clear + 30).gate, 0);
  assert.equal(at(arrive, 'crossbucks').flash, false);
  assert.ok(at(arrive - 10, 'crossbucks').hold, 'drivers still wait for a train at passive crossings');
  const both = mergeWarning({ ...crossingWarning(arrive - 20, arrive, clear, 'gates') }, crossingWarning(arrive - 20, arrive + 200, clear + 200, 'gates'));
  assert.ok(both.flash);
});

test('people stand on decks at the right heights and climb at ladders', () => {
  const loco = { type: 'loco', length: CAR.loco.length };
  assert.ok(Math.abs(deckHeight(loco, CAR.loco.width / 2 - 0.2, 0) - 1.645) < 0.05, 'loco walkway');
  assert.ok(deckHeight(loco, 0, 0) > 4, 'long hood roof');
  const hopper = { type: 'hopper', length: CAR.hopper.length };
  assert.ok(deckHeight(hopper, 0, 0) > 4.3 && deckHeight(hopper, 0, 0) < 4.8);
  const well = { type: 'well', length: CAR.well.length, boxes: [0x335577, 0x884422] };
  assert.ok(deckHeight(well, 0, 0) > 5.8);
  for (const car of [loco, hopper, well, { type: 'boxcar', length: CAR.boxcar.length }, { type: 'tank', length: CAR.tank.length }]) {
    const spot = climbSpot(car, car.length / 2 - 1);
    assert.ok(Number.isFinite(spot.across) && Math.abs(spot.along) < car.length / 2, car.type);
    assert.ok(typeof spot.label === 'string' && spot.label.length > 3);
  }
});

test('car models: finite, within the car outline, cheap at distance', () => {
  for (const variant of VARIANTS) {
    for (const lod of [0, 1]) {
      const g = bodyGeometry(variant, lod), pos = g.attributes.position.array;
      assert.ok(pos.length > 0 && pos.every(Number.isFinite), `${variant} ${lod}`);
      g.computeBoundingBox();
      const type = variant.split('-')[0], spec = CAR[type];
      const box = g.boundingBox;
      assert.ok(box.max.x - box.min.x <= spec.width + 0.2, `${variant} width`);
      assert.ok(box.max.z - box.min.z <= spec.length + 0.05, `${variant} length`);
      const tris = (g.index ? g.index.count : pos.length / 3) / 3;
      assert.ok(lod === 1 ? tris < 400 : tris < 6000, `${variant} lod ${lod}: ${tris} triangles`);
    }
  }
  assert.ok(truckGeometry(3, CAR.loco.wheel, CAR.loco.spacing, 0).attributes.position.count > 0);
  assert.ok(containerGeometry(0).attributes.position.count > 0);
  assert.ok(cabInteriorGeometry().attributes.position.array.every(Number.isFinite));
});
