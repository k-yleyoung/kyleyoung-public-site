import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { BUSINESSES, BUSINESS_TYPES, DAY_SECONDS, SAFE_DAYS, accrue, businessId, paybackDays, readBusiness, safeCap } from '../../public/golf/js/home-business.js';

const url = new URL('../../public/golf/data2/', import.meta.url);

test('four generic businesses: an auto shop, a bar, a storefront and a car wash', async () => {
  assert.deepEqual(BUSINESSES.map((b) => b.type).sort(), ['autoshop', 'bar', 'carwash', 'storefront']);
  const world = await loadCityWorld(url.href, null, async (p) => new Response(await readFile(new URL(p))));
  for (const biz of BUSINESSES) {
    assert.ok(BUSINESS_TYPES[biz.type]);
    const b = world.course.buildings.find((x) => x.id === biz.building);
    assert.ok(b, 'building ' + biz.building);
    assert.equal(b.kind, biz.kind);
    assert.ok(!b.name && !b.brand && !b.venue && !b.venueName, 'a vacant or unnamed building, never a real named business: ' + biz.building);
    assert.ok(biz.price >= 1500 && biz.price <= 4000 && paybackDays(biz) >= 15 && paybackDays(biz) <= 30, 'GTA-like payback');
    assert.doesNotMatch(biz.name + biz.blurb, /\b\d{2,5}\s+[A-Z]/, 'no street numbers');
  }
  assert.equal(businessId(6309284), 'biz:6309284');
});

test('takings accrue with play, keep fractions and stop when the safe is full', () => {
  const biz = { income: 100 };
  let s = { cash: 0, carry: 0 };
  for (let i = 0; i < DAY_SECONDS / 10; i++) s = accrue(s, biz, 10);
  assert.equal(s.cash, 100, 'a full game day pays the daily income');
  s = accrue(s, biz, 1);
  assert.ok(s.carry > 0 && s.carry < 1);
  for (let i = 0; i < 1000; i++) s = accrue(s, biz, 10);
  assert.equal(s.cash, safeCap(biz));
  assert.equal(safeCap(biz), 100 * SAFE_DAYS);
  assert.deepEqual(accrue({ cash: 5, carry: 0 }, biz, -3), { cash: 5, carry: 0 });
  assert.equal(accrue({ cash: 0, carry: 0 }, biz, 1e9).cash, 100, 'one call never pays more than a day');
  assert.deepEqual(readBusiness({ cash: -4, carry: 3, bought: 'x' }), { cash: 0, carry: 0, bought: 0 });
});
