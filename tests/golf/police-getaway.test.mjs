import assert from 'node:assert/strict';
import test from 'node:test';
import { LOSS_FLOOR, LOSS_SHARE, feeFor, getawayCard } from '../../public/golf/js/police-getaway.js';
import { SHOPS } from '../../public/golf/js/car-theft-shops.js';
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

function pursuit({ seen = false, heli = false, inside = true, cash = 500, stars = 2, kind = 'car' } = {}) {
  const car = { kind, x: 0, z: 0, heading: 0, wrecked: false };
  const roam = { player: { mode: 'vehicle', x: 0, z: 0 }, seenByPolice: seen, wallet: { cash }, myVehicle: () => car,
    heatState: { value: 40, level: 2, quiet: 4 } };
  return { roam, stars, heliSees: heli, search: { contains: () => inside }, shopRoute: () => ({ distance: 420, route: [[0, 0], [0, 400]] }) };
}

test('the getaway card says what to do: break sight, then leave the circle or go to the body shop', () => {
  const shop = [0, 400];
  assert.ok(SHOPS.spray.at.every(Number.isFinite), 'the shop is the one that already clears the heat');
  const seen = getawayCard(pursuit({ seen: true }), shop);
  assert.match(seen.text, /line of sight/);
  assert.equal(seen.pos, undefined, 'no marker to a shop that would refuse you');
  assert.match(getawayCard(pursuit({ heli: true }), shop).text, /helicopter/);
  const hidden = getawayCard(pursuit(), shop);
  assert.match(hidden.text, /Leave the red circle/);
  assert.deepEqual(hidden.pos, shop);
  assert.match(hidden.pace.text, /\$40/);
  const friend = pursuit();
  friend.roam.wallet.town = { streetJobs: { riders: { walt: { trust: 5 } } } };
  assert.match(getawayCard(friend, shop).pace.text, /\$25/, 'Walt’s price');
  assert.ok(hidden.meter.value >= 0 && hidden.meter.value <= 100);
  assert.match(getawayCard(pursuit({ inside: false }), shop).text, /outside the search/);
  for (const no of [{ cash: 5 }, { kind: 'heli' }, { kind: 'police' }]) assert.equal(getawayCard(pursuit(no), shop).pos, undefined);
  assert.equal(getawayCard(pursuit(), [0, 5000]).pos, undefined, 'too far to be worth it');
  assert.equal(getawayCard(pursuit(), null).pos, undefined);
});
