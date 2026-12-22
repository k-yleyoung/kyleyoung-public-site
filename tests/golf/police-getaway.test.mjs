import assert from 'node:assert/strict';
import test from 'node:test';
import { LOSS_FLOOR, LOSS_SHARE, PLATES, feeFor, getawayCard, platesStep } from '../../public/golf/js/police-getaway.js';
import { CHASE } from '../../public/golf/js/police-chase.js';

test('an arrest never takes more than its share of the wallet, or more than the listed fine', () => {
  for (const cash of [0, 60, 215, 749, 5000, 200_000]) for (const listed of CHASE.fine.slice(1)) {
    const fee = feeFor(listed, cash, LOSS_SHARE.fine);
    assert.ok(fee <= listed);
    assert.ok(fee <= Math.max(LOSS_FLOOR, Math.round(cash * LOSS_SHARE.fine)));
    assert.ok(fee > 0);
  }
  assert.equal(feeFor(480, 749, LOSS_SHARE.fine), 225, 'the four-star arrest from the playtest cost 480 of 749');
  assert.equal(feeFor(480, 90_000, LOSS_SHARE.fine), 480);
});

test('Prenger’s changes plates only unseen, stopped, paid for and below five stars', () => {
  const at = { stars: 2, distance: 3, speed: 0, unseen: 10, cash: 500 };
  assert.equal(platesStep(0, 0.1, { ...at, stars: 0 }).status, 'no');
  assert.equal(platesStep(0, 0.1, { ...at, stars: 5 }).status, 'no');
  assert.equal(platesStep(0, 0.1, { ...at, distance: 40 }).status, 'no');
  assert.equal(platesStep(0, 0.1, { ...at, distance: NaN }).status, 'no');
  assert.equal(platesStep(1, 0.1, { ...at, speed: 6 }).hold, 0, 'driving off starts it over');
  assert.equal(platesStep(1, 0.1, { ...at, unseen: 1 }).status, 'seen');
  assert.equal(platesStep(1, 0.1, { ...at, cash: PLATES.price[2] - 1 }).status, 'poor');
  let hold = 0, status = 'working', time = 0;
  while (status === 'working' && time < 10) { ({ hold, status } = platesStep(hold, 0.1, at)); time += 0.1; }
  assert.equal(status, 'done');
  assert.ok(time <= PLATES.hold + 0.11);
});

function pursuit({ seen = false, heli = false, inside = true, cash = 500, stars = 2, kind = 'car' } = {}) {
  const car = { kind, x: 0, z: 0, heading: 0, wrecked: false };
  const roam = { player: { mode: 'vehicle', x: 0, z: 0 }, seenByPolice: seen, wallet: { cash }, myVehicle: () => car,
    heatState: { value: 40, level: 2, quiet: 4 } };
  return { roam, stars, heliSees: heli, search: { contains: () => inside }, shopRoute: () => ({ distance: 420, route: [[0, 0], [0, 400]] }) };
}

test('the getaway card says what to do: break sight, then leave the circle or go to Prenger’s', () => {
  const shop = [0, 400];
  const seen = getawayCard(pursuit({ seen: true }), shop);
  assert.match(seen.text, /line of sight/);
  assert.equal(seen.pos, undefined, 'no marker to a garage that would refuse you');
  assert.match(getawayCard(pursuit({ heli: true }), shop).text, /helicopter/);
  const hidden = getawayCard(pursuit(), shop);
  assert.match(hidden.text, /Leave the red circle/);
  assert.deepEqual(hidden.pos, shop);
  assert.match(hidden.pace.text, /\$60/);
  assert.ok(hidden.meter.value >= 0 && hidden.meter.value <= 100);
  assert.match(getawayCard(pursuit({ inside: false }), shop).text, /outside the search/);
  for (const poor of [{ cash: 5 }, { stars: 5 }, { kind: 'heli' }]) assert.equal(getawayCard(pursuit(poor), shop).pos, undefined);
  assert.equal(getawayCard(pursuit(), null).pos, undefined);
});
