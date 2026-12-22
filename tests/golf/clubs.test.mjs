import test from 'node:test';
import assert from 'node:assert/strict';
import { CLUBS, fullCarry, launchFor, lieEffect, suggestClub, powerForCarry, puttPower, PUTT_MAX_SPEED, warmCarry, warmPutts } from '../../public/golf/js/clubs.js';
import { simulateShot, BALL } from '../../public/golf/js/physics.js';
import { SURFACE, YARD } from '../../public/golf/js/config.js';
import { flatWorld, flatDist } from './physics-helpers.mjs';

const from = [0, 10 + BALL.radius, 190];
const calm = { wind: [0, 0], rng: () => 0.5 };

function fly(clubId, opts = {}) {
  const l = launchFor(clubId, { power: 1, aim: 0, ...opts });
  return simulateShot(flatWorld(), calm, { pos: from, ...l });
}

test('the bag has 14 clubs in order', () => {
  assert.deepEqual(CLUBS.map((c) => c.id), ['DR', '3W', '5W', '4I', '5I', '6I', '7I', '8I', '9I', 'PW', 'GW', 'SW', 'LW', 'PT']);
  for (const c of CLUBS) for (const k of ['name', 'short', 'loft', 'speed', 'launch', 'spin', 'carryYards']) assert.ok(k in c, `${c.id}.${k}`);
});

test('every full swing carries within 5% of its card distance', () => {
  for (const c of CLUBS.filter((c) => c.id !== 'PT')) {
    const carry = flatDist(fly(c.id).carry, from);
    const target = c.carryYards * YARD;
    assert.ok(Math.abs(carry - target) <= 0.05 * target, `${c.id}: ${carry.toFixed(1)} m vs ${target.toFixed(1)} m`);
  }
});

test('carries strictly decrease from driver to lob wedge', () => {
  const carries = CLUBS.filter((c) => c.id !== 'PT').map((c) => flatDist(fly(c.id).carry, from));
  for (let i = 1; i < carries.length; i++) assert.ok(carries[i] < carries[i - 1], `club ${i}: ${carries[i]} >= ${carries[i - 1]}`);
});

test('suggestClub picks the shortest club that reaches, and the driver beyond its range', () => {
  const full = CLUBS.filter((c) => c.id !== 'PT').map((c) => ({ id: c.id, carry: flatDist(fly(c.id).carry, from) }));
  for (const yards of [60, 100, 133, 140, 165, 200, 240]) {
    const d = yards * YARD;
    const pick = suggestClub(d, SURFACE.FAIRWAY);
    const i = full.findIndex((c) => c.id === pick);
    assert.ok(full[i].carry >= d - 1, `${pick} (${full[i].carry}) does not reach ${d}`);
    if (i + 1 < full.length) assert.ok(full[i + 1].carry < d + 1, `${full[i + 1].id} also reaches ${d}`);
  }
  assert.equal(suggestClub(60 * YARD, SURFACE.FAIRWAY), 'LW');
  assert.equal(suggestClub(400, SURFACE.FAIRWAY), 'DR');
  // From sand everything goes shorter, so the same distance needs more club.
  const fw = CLUBS.findIndex((c) => c.id === suggestClub(140, SURFACE.FAIRWAY));
  const sand = CLUBS.findIndex((c) => c.id === suggestClub(140, SURFACE.SAND));
  assert.ok(sand < fw);
  assert.notEqual(suggestClub(1, SURFACE.FAIRWAY), 'PT');
});

test('rough and sand lies carry a 7-iron less than the fairway', () => {
  const fw = flatDist(fly('7I', { lie: SURFACE.FAIRWAY }).carry, from);
  const rough = flatDist(fly('7I', { lie: SURFACE.ROUGH }).carry, from);
  const sand = flatDist(fly('7I', { lie: SURFACE.SAND }).carry, from);
  assert.ok(rough < fw * 0.95, `rough ${rough} vs ${fw}`);
  assert.ok(sand < rough, `sand ${sand} vs rough ${rough}`);
  assert.equal(lieEffect(SURFACE.TEE).power, 1);
  assert.equal(lieEffect(SURFACE.FAIRWAY).power, 1);
  assert.ok(lieEffect(SURFACE.FRINGE).power < 1);
});

test('a slice finishes right of the line and a hook left, more so the worse the strike', () => {
  const x = (acc) => fly('DR', { accuracy: acc }).rest[0];
  assert.ok(x(1) > 10, `slice x=${x(1)}`);
  assert.ok(x(-1) < -10, `hook x=${x(-1)}`);
  assert.ok(Math.abs(x(0)) < 0.5, `pure x=${x(0)}`);
  assert.ok(x(1) > x(0.5) && x(0.5) > x(0.2) && x(0.2) > 0);
  assert.ok(x(-1) < x(-0.5) && x(-0.5) < x(-0.2) && x(-0.2) < 0);
  // Wedges are more forgiving than the driver.
  const wedge = fly('PW', { accuracy: 1 }).rest[0];
  assert.ok(wedge < x(1) / 2, `PW ${wedge} vs DR ${x(1)}`);
});

test('powerForCarry finds the power for a 120 m 7-iron', () => {
  const p = powerForCarry('7I', 120, SURFACE.FAIRWAY);
  assert.ok(p > 0.5 && p < 1);
  const carry = flatDist(fly('7I', { power: p }).carry, from);
  assert.ok(Math.abs(carry - 120) < 4, `carried ${carry}`);
});

test('puttPower(6) rolls a putt 5.3 to 6.7 m on a flat green', () => {
  const p = puttPower(6);
  const l = launchFor('PT', { power: p, aim: 0 });
  assert.ok(Math.hypot(l.vel[0], l.vel[2]) <= PUTT_MAX_SPEED * 1.1 + 1e-9);
  assert.ok(Math.abs(l.vel[1]) < 0.05);
  const r = simulateShot(flatWorld(SURFACE.GREEN), calm, { pos: [0, 10 + BALL.radius, 0], ...l });
  const d = flatDist(r.rest, [0, 0, 0]);
  assert.ok(d >= 5.3 && d <= 6.7, `rolled ${d}`);
});

test('aim = pi/2 sends the ball east', () => {
  const l = launchFor('7I', { power: 1, aim: Math.PI / 2 });
  assert.ok(l.vel[0] > 40 && Math.abs(l.vel[2]) < 1e-6);
  const r = simulateShot(flatWorld(), calm, { pos: [-150, 10 + BALL.radius, 0], ...l });
  assert.ok(r.carry[0] > -10 && Math.abs(r.carry[1]) < 1, `carry ${r.carry}`);
});

test('a bad lie with an rng spreads shots out', () => {
  let s = 9;
  const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const xs = [];
  for (let i = 0; i < 20; i++) {
    const l = launchFor('7I', { power: 1, aim: 0, lie: SURFACE.SAND, rng });
    xs.push(Math.atan2(l.vel[0], -l.vel[2]));
  }
  assert.ok(Math.max(...xs) - Math.min(...xs) > 0.03);
  const clean = launchFor('7I', { power: 1, aim: 0, lie: SURFACE.FAIRWAY, rng });
  assert.ok(Math.abs(clean.vel[0]) < 1e-9);
});

test('warming a table one shot at a time ends with the same table, however far it got', async () => {
  const whole = await import('../../public/golf/js/clubs.js?whole');
  let shots = 0;
  while (!warmCarry('8I', SURFACE.ROUGH)) shots++;
  assert.equal(shots, 22, 'one shot a call');
  for (let i = 0; i < 7; i++) warmCarry('GW', SURFACE.ROUGH);
  for (let i = 0; i < 9; i++) warmPutts();
  for (const id of ['8I', 'GW']) {
    assert.equal(fullCarry(id, SURFACE.ROUGH), whole.fullCarry(id, SURFACE.ROUGH));
    for (const metres of [5, 40, 90, 200]) assert.equal(powerForCarry(id, metres, SURFACE.ROUGH), whole.powerForCarry(id, metres, SURFACE.ROUGH));
  }
  for (const metres of [0, 1, 6, 25]) assert.equal(puttPower(metres), whole.puttPower(metres));
});
