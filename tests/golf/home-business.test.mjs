import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { HomeLife } from '../../public/golf/js/home-life.js';
import { HomeStore } from '../../public/golf/js/home-store.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { BUSINESSES, BUSINESS_TYPES, DAY_SECONDS, SAFE_DAYS, accrue, businessId, paybackDays, readBusiness, safeCap } from '../../public/golf/js/home-business.js';

const url = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(url.href, null, async (p) => new Response(await readFile(new URL(p))));
const sited = (id) => world.course.buildings.find((x) => x.id === id);
const wordsOn = (b) => buildBuilding(new GeoBuffer(), b, { ground: (x, z) => world.heightAt(x, z), lod: 'near', yardWorld: world }).signs.map((s) => s.text);
/** Metres from a point to a footprint's wall line. */
const toWalls = (poly, x, z) => Math.min(...poly.map(([ax, az], i) => {
  const [bx, bz] = poly[(i + 1) % poly.length], dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}));
const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('four generic businesses: an auto shop, a bar, a storefront and a car wash', () => {
  assert.deepEqual(BUSINESSES.map((b) => b.type).sort(), ['autoshop', 'bar', 'carwash', 'storefront']);
  for (const biz of BUSINESSES) {
    assert.ok(BUSINESS_TYPES[biz.type]);
    const b = sited(biz.building);
    assert.ok(b, 'building ' + biz.building);
    assert.equal(b.kind, biz.kind);
    assert.ok(!b.name && !b.brand && !b.venue && !b.venueName, 'a vacant or unnamed building, never a real named business: ' + biz.building);
    assert.ok(biz.price >= 1500 && biz.price <= 4000 && paybackDays(biz) >= 15 && paybackDays(biz) <= 30, 'GTA-like payback');
    assert.doesNotMatch(biz.name + biz.blurb, /\b\d{2,5}\s+[A-Z]/, 'no street numbers');
  }
  assert.equal(businessId(6309284), 'biz:6309284');
});

test('no building for sale carries a real business sign, on its walls or on a post beside it', () => {
  // The check sees lettering: these two are the steakhouse and the fitness shop that used to be for sale.
  assert.ok(wordsOn(sited(6309284)).some((t) => t.includes('Elkhorn')));
  assert.ok(wordsOn(sited(485216769)).length > 0);
  const posts = (world.course.surveyedStreetProps ?? []).filter((p) => p.text && p.type !== 'road-sign');
  for (const biz of BUSINESSES) {
    const b = sited(biz.building);
    assert.deepEqual(wordsOn(b), [], biz.name + ' has lettering');
    assert.ok(!b.serviceVenue && !b.storefront, biz.name);
    for (const p of posts) assert.ok(toWalls(b.poly, p.x, p.z) > 8, `${biz.name} stands beside a sign that reads ${p.text}`);
  }
  assert.equal(new Set(BUSINESSES.map((b) => b.building)).size, BUSINESSES.length);
});

test('a save that owns the storefront or the car wash keeps it, its safe and its income at the new building', () => {
  const storage = memory();
  storage.setItem('cta.homes.v1', JSON.stringify({ version: 1, owned: [], spawn: null, stash: {}, door: {}, slept: 0, migrated: true,
    biz: { 'biz:6309284': { cash: 40, carry: 0.5, bought: 5 }, 'biz:485216769': { cash: 7, carry: 0, bought: 6 } } }));
  const life = Object.assign(Object.create(HomeLife.prototype), { store: new HomeStore(storage), bizClock: 0, listeners: new Set() });
  life.businesses = life.findBusinesses(world.course);
  life.bizById = new Map(life.businesses.map((b) => [b.id, b]));
  assert.equal(life.businesses.length, BUSINESSES.length);
  assert.deepEqual(BUSINESSES.map((b) => businessId(b.id)), ['biz:1002702879', 'biz:153006745', 'biz:6309284', 'biz:485216769'], 'the keys saves already hold');
  const shop = life.business('biz:6309284'), wash = life.business('biz:485216769');
  assert.deepEqual([shop.status, shop.type, shop.price, shop.incomePerDay, shop.safe], ['owned', 'storefront', 1800, 85, 40]);
  assert.deepEqual([wash.status, wash.type, wash.price, wash.incomePerDay, wash.safe], ['owned', 'carwash', 2200, 105, 7]);
  assert.ok(![6309284, 485216769].includes(shop.buildingId) && ![6309284, 485216769].includes(wash.buildingId), 'moved');
  const [x, z] = life.bizDoor(life.bizById.get('biz:6309284'));
  assert.ok(z < 1756.7 && toWalls(sited(737084055).poly, x, z) < 1.6 && !worldEnv(world).blocked(x, z, .4), 'at its front door on Jackson Street, on open ground');
  life.stepBusinesses(DAY_SECONDS);
  assert.deepEqual([life.business('biz:6309284').safe, life.business('biz:485216769').safe], [125, 112], 'a day of play still pays');
  assert.equal(new HomeStore(storage).business('biz:6309284').cash, 125, 'and is saved');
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
