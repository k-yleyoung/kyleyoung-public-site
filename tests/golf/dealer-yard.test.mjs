// Randy’s Auto Sales (town-dealer-yard.js): the yard the note promises, laid out clear of the sales desk and the cars.
import test from 'node:test';
import assert from 'node:assert/strict';
import { yardPlan, yardSolids, yardBlocked, placeYard, RANDY_LOOK } from '../../public/golf/js/town-dealer-yard.js';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { DEALER_CATALOG } from '../../public/golf/js/town-progress.js';
import { LOOKS } from '../../public/golf/js/people.js';

// The vacated lot on N Washington St and the desk spot dealerLot() picks there (in game, 21 Dec 2026).
const LOT = [[164.3, 887.8], [163.7, 911.7], [183.8, 912.2], [184.4, 888.3]];
const DESK = [169.3, 901.4];

test('the yard fits the lot: sheds, office, sign and three more cars, none on the desk or each other', () => {
  const plan = yardPlan(LOT), solids = yardSolids(plan);
  const [x0, z0, x1, z1] = plan.bounds;
  assert.equal(plan.sheds.length, 4);
  for (const { rect: [a, b, c, d], id } of solids) assert.ok(a >= x0 - 0.2 && c <= x1 + 0.2 && b >= z0 - 0.2 && d <= z1 + 0.2, `${id} inside the lot`);
  assert.equal(yardBlocked(solids, ...DESK, 0.7), false, 'the desk spot stays clear');
  assert.equal(yardBlocked(solids, plan.randy.x, plan.randy.z, 0.3), false, 'Randy stands in the open');
  assert.ok(Math.hypot(plan.randy.x - DESK[0], plan.randy.z - DESK[1]) < 2.5, 'beside the desk');
  // no two solids overlap
  for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) {
    const [a, b, c, d] = solids[i].rect, [e, f, g, h] = solids[j].rect;
    assert.ok(c <= e || g <= a || d <= f || h <= b, `${solids[i].id} and ${solids[j].id} overlap`);
  }
  // the cars for sale: real catalogue cars, inside the lot, clear of the solids, the desk and each other
  assert.deepEqual(plan.stock.map((s) => s.kind).sort(), ['coupe', 'rally', 'vesper']);
  for (const s of plan.stock) {
    const v = VEHICLES[DEALER_CATALOG[s.kind].kind];
    assert.ok(v, s.kind);
    assert.equal(yardBlocked(solids, s.x, s.z, Math.hypot(v.length, v.width) / 2), false, `${s.kind} clear of the sheds`);
    assert.ok(s.x - v.length / 2 >= x0 && s.x + v.length / 2 <= x1 && s.z - v.width / 2 >= z0 && s.z + v.width / 2 <= z1, `${s.kind} on the lot`);
    assert.ok(Math.hypot(s.x - DESK[0], s.z - DESK[1]) > 5, `${s.kind} away from the desk`);
  }
  for (let i = 0; i < plan.stock.length; i++) for (let j = i + 1; j < plan.stock.length; j++) {
    assert.ok(Math.hypot(plan.stock[i].x - plan.stock[j].x, plan.stock[i].z - plan.stock[j].z) > 5);
  }
});

test('a customer has a bay straight off the street, clear of the desk, the stock and the demonstrators', () => {
  const plan = yardPlan(LOT), solids = yardSolids(plan), { bay } = plan;
  const { length, width } = VEHICLES.car, half = length / 2;
  // nose to the desk, and all the way in from N Washington St (its edge is at x 154)
  for (let x = 156; x <= bay.x + half; x += 0.5) for (const dz of [-1, 0, 1]) {
    assert.equal(yardBlocked(solids, x, bay.z + dz * width / 2, 0.3), false, 'open at ' + x);
  }
  assert.ok(DESK[0] - (bay.x + half) > 1.5, 'room to stand at the desk');
  assert.ok(Math.hypot(bay.x - DESK[0], bay.z - DESK[1]) < 9, 'and a short walk to it');
  // the demonstrator town-life parks by the same lot, where the marker used to stand
  for (const [x, z] of [...plan.stock.map((s) => [s.x, s.z]), [176.3, 901.4]]) assert.ok(Math.hypot(bay.x - x, bay.z - z) > length + 1);
});

test('placeYard makes the sheds solid to walkers and cars, once, and draws Randy by the office', () => {
  const buildings = [];
  const handlers = {};
  const roam = {
    world: { heightAt: () => 229.5, course: { buildings } },
    env: { blocked: () => false },
    player: { mode: 'foot', x: 170, z: 905 }, time: 3,
    on: (k, fn) => { (handlers[k] ??= []).push(fn); },
  };
  const yard = placeYard(roam, LOT);
  assert.ok(yard);
  assert.equal(placeYard(roam, LOT), yard, 'once');
  const shed = yard.plan.sheds[0];
  assert.equal(roam.env.blocked(shed.x + 1, shed.z + 1, 0.3), true, 'a walker meets the shed');
  assert.equal(roam.env.blocked(...DESK, 0.35), false);
  assert.ok(buildings.length >= 5 && buildings.every((b) => b.custom && b.poly.length === 4 && b.height > 2), 'course records for cars and the camera');
  const drawn = [];
  for (const fn of handlers['draw-people']) fn({ add: (p) => drawn.push(p) });
  assert.equal(drawn.length, 1);
  assert.deepEqual(drawn[0].look, RANDY_LOOK);
  RANDY_LOOK.forEach((n, i) => assert.ok(n < Object.values(LOOKS)[i].length));
  roam.player.mode = 'interior';
  for (const fn of handlers['draw-people']) fn({ add: (p) => drawn.push(p) });
  assert.equal(drawn.length, 1, 'not drawn from indoors');
});
