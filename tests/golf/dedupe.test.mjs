// One version of everything: the game's phone is the only phone, and the features ported into it from the
// removed second phone (stocks, the online save, the valet, selling a home) keep money whole and saves consistent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { LocalWallet, closeLegacyBank, LEGACY_BANK_KEY } from '../../public/golf/js/roam-economy.js';
import { MAX_CASH } from '../../public/golf/js/town-progress.js';
import { PORTFOLIO_KEY, PRESETS, UNREACHABLE, MarketError, planTrade, quote, readPortfolio, search, trade } from '../../public/golf/js/phone-stocks.js';
import { APPS } from '../../public/golf/js/phone-core.js';
import { CLOUD_KEYS, CLOUD_MAX_KEYS, CLOUD_PREFIXES, RETIRED_KEYS, CODE_KEY, GENERATION, PREPARING, TRANSACTION,
  JOURNAL, applySave, clearProgress, createCloud, isCloudKey, normaliseCode, snapshot } from '../../public/golf/js/cloud-save.js';
import { HomeLife, SELL_SHARE, sellPrice } from '../../public/golf/js/home-life.js';
import { HomeStore } from '../../public/golf/js/home-store.js';
import { OwnedVehicles } from '../../public/golf/js/owned-vehicles.js';

const JS = new URL('../../public/golf/js/', import.meta.url);
const GOLF = new URL('../../public/golf/', import.meta.url);

/** A Storage double with key()/length, as localStorage has. */
class Memory {
  constructor(entries = {}) { this.map = new Map(Object.entries(entries)); }
  getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
  setItem(k, v) { this.map.set(k, String(v)); }
  removeItem(k) { this.map.delete(k); }
  key(i) { return [...this.map.keys()][i] ?? null; }
  get length() { return this.map.size; }
}

/** A wallet over memory with a real queue for a lock, counting the locked sections. */
function memoryWallet(cash = 900, storage = new Memory()) {
  let pending = Promise.resolve();
  const stats = { locked: 0 };
  const lock = (work) => { stats.locked++; const r = pending.then(work); pending = r.catch(() => {}); return r; };
  const wallet = new LocalWallet(storage, lock);
  wallet.cash = cash;
  wallet.save();
  return { wallet, storage, stats };
}

// ---------- one phone ----------

test('there is one phone: the second phone, its bank, realty screen and cloud module are gone and nothing loads them', () => {
  for (const f of ['local-phone.js', 'local-bank.js', 'local-estate.js', 'local-cloud.js', 'data-listings.json']) assert.equal(existsSync(new URL(f, JS)), false, f);
  const files = [...readdirSync(JS).filter((f) => f.endsWith('.js')).map((f) => new URL(f, JS)),
    ...readdirSync(GOLF).filter((f) => f.endsWith('.html')).map((f) => new URL(f, GOLF))];
  const removed = /local-(phone|bank|estate|cloud)\.js|data-listings\.json/;
  for (const url of files) assert.doesNotMatch(readFileSync(url, 'utf8'), removed, url.pathname.split('/').pop());
  // Only the game's phone binds the phone key.
  const binders = readdirSync(JS).filter((f) => f.endsWith('.js') && /KeyN|PHONE_KEY/.test(readFileSync(new URL(f, JS), 'utf8')));
  assert.deepEqual(binders.sort(), ['phone-core.js', 'phone-system.js']);
  const menu = readFileSync(new URL('local-menu.js', JS), 'utf8');
  assert.doesNotMatch(menu, /phone|bank/i, 'the Tab menu no longer builds a phone or a bank');
  const crime = readFileSync(new URL('local-crime.js', JS), 'utf8');
  assert.doesNotMatch(crime, /local\.bank|bank\.(spend|accrue|savings|card|owed)/, 'guns and weed are paid from the wallet');
  assert.match(readFileSync(new URL('index.html', GOLF), 'utf8'), /<meta name="golf-save"/, 'the online save stays configured');
});

test('the phone has a Stocks app with its own icon', () => {
  const stocks = APPS.find((a) => a.id === 'stocks');
  assert.ok(stocks);
  assert.match(readFileSync(new URL('phone-view.js', JS), 'utf8'), /\n  stocks: 'M[^']+'/, 'a Stocks glyph');
  assert.deepEqual(PRESETS, [10, 50, 100, 500, 'all'], 'amount buttons so a controller can trade without typing');
});

// ---------- stocks ----------

test('stock trades are whole dollars: buys floor the amount, never exceed cash, and need $1', () => {
  const buy = (amount, cash = 100, price = 3) => planTrade({ side: 'buy', amount, price, cash, holding: null });
  assert.equal(buy(10.9).dollars, 10);
  assert.ok(Math.abs(buy(10.9).shares - 10 / 3) < 1e-12);
  assert.equal(buy(0.6).ok, false);
  assert.equal(buy(0.6).status, 'amount');
  assert.equal(buy(101).status, 'unaffordable');
  assert.equal(buy('all', 99.75).dollars, 99, 'all buys with the whole dollars you have');
  assert.equal(buy('all', 0.5).ok, false);
  assert.equal(buy(10, 100, 0).status, 'price');
  assert.equal(buy(10, 100, NaN).status, 'price');
});

test('selling everything pays the value rounded to the dollar; part sales keep the cost basis in proportion', () => {
  const held = { shares: 10 / 3, cost: 10 };
  const all = planTrade({ side: 'sell', amount: 'all', price: 3, cash: 0, holding: held });
  assert.equal(all.dollars, 10, 'floating error (9.999…) still pays $10');
  assert.equal(all.holding, null);
  const part = planTrade({ side: 'sell', amount: 4, price: 3, cash: 0, holding: held });
  assert.equal(part.dollars, 4);
  assert.ok(Math.abs(part.holding.shares - 2) < 1e-9);
  assert.ok(Math.abs(part.holding.cost - 6) < 1e-9);
  const more = planTrade({ side: 'sell', amount: 50, price: 3, cash: 0, holding: held });
  assert.equal(more.dollars, 10, 'asking for more than it is worth sells it all');
  assert.equal(more.holding, null);
  assert.equal(planTrade({ side: 'sell', amount: 10, price: 3, cash: 0, holding: null }).status, 'none');
  const capped = planTrade({ side: 'sell', amount: 'all', price: 100, cash: MAX_CASH - 50, holding: { shares: 10, cost: 500 } });
  assert.equal(capped.dollars, 50, 'never past the wallet limit');
  assert.ok(Math.abs(capped.holding.shares - 9.5) < 1e-9);
  assert.equal(planTrade({ side: 'sell', amount: 'all', price: 100, cash: MAX_CASH, holding: { shares: 1, cost: 1 } }).status, 'full');
});

test('trades run under the wallet lock: two buys at once cannot both spend the same cash', async () => {
  const { wallet, storage, stats } = memoryWallet(900);
  const [a, b] = await Promise.all([
    trade(wallet, storage, { symbol: 'aapl', side: 'buy', amount: 500, price: 250 }),
    trade(wallet, storage, { symbol: 'AAPL', side: 'buy', amount: 500, price: 250 }),
  ]);
  assert.equal(stats.locked, 2);
  assert.deepEqual([a.ok, b.ok], [true, false]);
  assert.equal(b.status, 'unaffordable');
  wallet.refresh();
  assert.equal(wallet.cash, 400);
  assert.ok(Number.isInteger(wallet.cash));
  const book = readPortfolio(storage.getItem(PORTFOLIO_KEY));
  assert.deepEqual(Object.keys(book), ['AAPL']);
  assert.equal(book.AAPL.shares, 2);
  assert.equal(book.AAPL.cost, 500);
  const sold = await trade(wallet, storage, { symbol: 'AAPL', side: 'sell', amount: 'all', price: 251.4 });
  assert.equal(sold.dollars, 503);
  assert.equal(wallet.cash, 903);
  assert.equal(storage.getItem(PORTFOLIO_KEY), '{}');
  // A wallet that cannot be saved to never takes the money.
  const broken = { ...memoryWallet(50), storage: { getItem: () => null, setItem: () => { throw new Error('full'); } } };
  const res = await trade(broken.wallet, broken.storage, { symbol: 'SPY', side: 'buy', amount: 10, price: 500 });
  assert.equal(res.ok, false);
  assert.equal(broken.wallet.cash, 50);
});

test('the holdings record is read defensively', () => {
  assert.deepEqual(readPortfolio('not json'), {});
  assert.deepEqual(readPortfolio('[1,2]'), {});
  assert.deepEqual(readPortfolio(JSON.stringify({ spy: { shares: 1.5, cost: 700 }, 'bad symbol!': { shares: 1 }, NEG: { shares: -1 }, NOCOST: { shares: 2 } })),
    { SPY: { shares: 1.5, cost: 700 }, NOCOST: { shares: 2, cost: 0 } });
});

test('without the price service, quotes and searches fail with a short message, not an uncaught error', async () => {
  await assert.rejects(quote('AAPL', '1d', { api: '' }), (e) => e instanceof MarketError && e.message === UNREACHABLE);
  const down = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(quote('AAPL', '1d', { api: '/golf/api', fetchFn: down }), (e) => e.message === UNREACHABLE);
  await assert.rejects(search('apple', { api: '/golf/api', fetchFn: down }), (e) => e.message === UNREACHABLE);
  const html = async () => new Response('<html>502</html>', { status: 502, headers: { 'content-type': 'text/html' } });
  await assert.rejects(quote('AAPL', '1d', { api: '/golf/api', fetchFn: html }), (e) => e.message === UNREACHABLE);
  const missing = async () => new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain' } });
  await assert.rejects(quote('AAPL', '1d', { api: '/golf/api', fetchFn: missing }), (e) => e.message === UNREACHABLE, 'no price service at all');
  const unknown = async () => new Response('Unknown symbol.', { status: 404, headers: { 'content-type': 'text/plain' } });
  await assert.rejects(quote('ZZZZ', '1d', { api: '/golf/api', fetchFn: unknown }), (e) => e.message === 'Unknown symbol.');
  const urls = [];
  const ok = async (url) => { urls.push(url); return Response.json({ symbol: 'AAPL', name: 'Apple Inc.', price: 250.5, prev: 248, points: [248, 249, 'x', 250.5] }); };
  const q = await quote('aapl', '6mo', { api: '/golf/api', fetchFn: ok });
  assert.equal(urls[0], '/golf/api/quote?symbol=AAPL&range=6mo');
  assert.deepEqual(q.points, [248, 249, 250.5]);
  assert.equal(q.price, 250.5);
  await assert.rejects(quote('AAPL', '1d', { api: '/golf/api', fetchFn: async () => Response.json({ price: 0 }) }), (e) => e.message === UNREACHABLE);
});

// ---------- the online save ----------

test('the online save syncs the game\'s real progress and none of the removed systems', () => {
  const settings = ['cta.mute', 'cta.night', 'cta.paint', 'cta.footsteps', 'cta.comfort.v1', 'cta.phone.photos.v1', 'cta.chop.v1'];
  for (const k of ['cta.wallet.v1', 'cta.homes.v1', 'cta.vehicles.v1', 'cta.appearance.v1', 'cta.wardrobe.v1', 'cta.phone.v1', 'cta.portfolio.v1', 'cta.arsenal.v1']) assert.ok(isCloudKey(k), k);
  for (const k of [...settings, ...RETIRED_KEYS, CODE_KEY, GENERATION, PREPARING, TRANSACTION, JOURNAL,
    'cta.park-lane-circuit.v1.replay']) assert.equal(isCloudKey(k), false, k);
  for (const k of ['cta.postcard.v1.courthouse', 'cta.sparring.wins.v1.2', 'cta.boat.best']) assert.ok(isCloudKey(k), k);
  assert.ok(RETIRED_KEYS.includes('cta.bank.v1') && RETIRED_KEYS.includes('cta.stations.v1'));
  // Every fixed key fits the server's key rule, and the save stays under its 64 values.
  for (const k of [...CLOUD_KEYS, ...CLOUD_PREFIXES.map((p) => p + 'x')]) assert.match(k, /^[A-Za-z0-9_.:-]{1,64}$/);
  assert.equal(CLOUD_MAX_KEYS, 64);
  assert.ok(CLOUD_KEYS.length < CLOUD_MAX_KEYS);
  // Every key here is one the game really writes.
  const source = readdirSync(JS).filter((f) => f.endsWith('.js') && f !== 'cloud-save.js').map((f) => readFileSync(new URL(f, JS), 'utf8')).join('\n');
  for (const k of CLOUD_KEYS) assert.ok(source.includes(`'${k}'`) || /^cta\.[a-z-]+\.v1$/.test(k) && source.includes("'cta.' + plan.id + '.v1'"), k);
});

const example = {
  'cta.wallet.v1': '{"cash":5}', 'cta.homes.v1': '{"owned":["home:1"]}',
  'cta.postcard.v1.depot': JSON.stringify({ score: 80, photo: 'data:image/jpeg;base64,AA==' }),
};
const idle = store => {
  for (const key of [PREPARING, TRANSACTION, JOURNAL]) assert.equal(store.getItem(key), null);
};

test('snapshot and awaited replacement preserve settings and reject an invalid envelope without changes', async () => {
  const store = new Memory({ ...example, 'cta.mute': '1', 'cta.bank.v1': '{"savings":3}', [CODE_KEY]: 'fixture_a',
    'cta.park-lane-circuit.v1.replay': 'big', 'golf.sound': 'off' });
  assert.deepEqual(snapshot(store), example);
  assert.equal(await clearProgress(store), undefined);
  assert.deepEqual([...store.map.keys()].sort(), [CODE_KEY, GENERATION, 'cta.mute', 'cta.park-lane-circuit.v1.replay', 'golf.sound'].sort());
  assert.equal(store.getItem(CODE_KEY), 'fixture_a');
  idle(store);
  const target = new Memory({ 'cta.wallet.v1': '{"cash":11}', [PORTFOLIO_KEY]: '{"AAA":{"shares":1,"cost":5}}', 'cta.mute': '1' });
  const original = new Map(target.map);
  for (const bad of [{ 'cta.mute': '0' }, { 'cta.bank.v1': 'broken' }, { 'cta.homes.v1': 3 }, { [TRANSACTION]: 'private' }]) {
    assert.equal(await applySave(target, { ...example, ...bad }), 'malformed');
    assert.deepEqual(target.map, original);
  }
  assert.equal(await applySave(target, { ...example, historical: 'unused' }), undefined);
  assert.deepEqual(snapshot(target), example);
  assert.equal(target.getItem('cta.mute'), '1');
  assert.equal(target.getItem(PORTFOLIO_KEY), null);
  idle(target);
  assert.equal(normaliseCode(' ABCD efgh 2345 6789 '), 'abcdefgh23456789');
  assert.equal(normaliseCode('1.2.3.4'), null, 'no lookup by internet address');
  assert.equal(normaliseCode('short'), null);
});

test('the 64th record survives, a 65th is neither installed nor silently dropped on upload', async () => {
  const store = new Memory({ [CODE_KEY]: 'fixture_a' });
  const full = Object.fromEntries(Array.from({ length: 64 }, (_, i) => ['cta.sparring.wins.v1.' + i, '1']));
  const extra = { ...full, 'cta.boat.test.v1': '3' };
  assert.equal(await applySave(store, full), undefined);
  assert.deepEqual(snapshot(store), full);
  const before = new Map(store.map);
  assert.equal(await applySave(store, extra), 'malformed');
  assert.deepEqual(store.map, before);
  const calls = [];
  const client = createCloud({ online: true, request: async (code, body) => { calls.push(JSON.parse(body)); return { code }; } });
  assert.equal(await client.push(store), true);
  store.setItem('cta.boat.test.v1', '3');
  assert.equal(await client.push(store), false);
  assert.deepEqual(calls, [full]);
  assert.deepEqual(snapshot(store), extra);
});

test('explicit clear removes retired progress and its key together, including a damaged key', async () => {
  for (const code of ['fixture_a', '!']) {
    const store = new Memory({ ...example, [CODE_KEY]: code, 'cta.bank.v1': '{}', 'cta.mute': '1' });
    if (code === '!') {
      const client = createCloud();
      assert.equal(client.saveStatus(store), 'identity');
      assert.equal(client.saveCode(store), null);
      assert.equal(await clearProgress(store), 'identity');
      const remove = store.removeItem;
      store.removeItem = function (key) {
        remove.call(this, key);
        if (key === CODE_KEY) throw new Error('interrupted erase');
      };
      assert.equal(await clearProgress(store, { forget: true }), 'storage');
      assert.equal(store.getItem(CODE_KEY), '!');
      assert.deepEqual(snapshot(store), example);
      assert.equal(store.getItem('cta.bank.v1'), '{}');
      idle(store);
      store.removeItem = remove;
    }
    assert.equal(await clearProgress(store, { forget: true }), undefined);
    assert.deepEqual([...store.map.keys()].sort(), ['cta.mute', GENERATION].sort());
    idle(store);
  }
});

test('guest, unavailable server, keyed follow-up, acknowledged reset and reload use the actual client', async () => {
  const calls = [];
  let online = false, reloads = 0;
  const reload = () => { reloads++; };
  const request = async (code, body) => {
    calls.push({ code, values: body && JSON.parse(body) });
    if (!online) throw new Error('offline');
    return body ? { code: code ?? 'fixture_a' } : { code, data: example };
  };
  const client = createCloud({ online: true, request });
  const store = new Memory({ ...example, 'cta.mute': '1' });
  assert.equal(await client.newAccount(store, reload), false);
  assert.equal((await client.loadCode('!', store, reload)).status, 'invalid');
  assert.equal(calls.length, 0);
  online = true;
  assert.equal(await client.makeKey(store), 'fixture_a');
  assert.deepEqual(calls[0], { code: null, values: example });
  store.setItem('cta.wallet.v1', '{"cash":77}');
  const changed = { ...example, 'cta.wallet.v1': '{"cash":77}' };
  assert.equal(await client.push(store), true);
  assert.deepEqual(calls[1], { code: 'fixture_a', values: changed });
  const before = new Map(store.map);
  online = false;
  assert.equal(await client.newAccount(store, reload, 'fixture_a'), false);
  assert.deepEqual(calls[2], calls[1]);
  assert.deepEqual(store.map, before);
  assert.equal(reloads, 0);
  online = true;
  assert.equal(await client.newAccount(store, reload, 'fixture_a'), true);
  assert.deepEqual(calls[3], calls[1]);
  assert.equal(reloads, 1);
  assert.deepEqual([...store.map.keys()].sort(), ['cta.mute', GENERATION].sort());
  assert.equal(await client.push(store, { force: true }), false);
  const next = createCloud({ online: true, request });
  assert.deepEqual(await next.loadCode('FIXTURE_B', store, reload), { ok: true, status: 'loaded' });
  assert.deepEqual(calls[4], { code: 'fixture_b', values: undefined });
  assert.equal(store.getItem(CODE_KEY), 'fixture_b');
  assert.deepEqual(snapshot(store), example);
  assert.equal(store.getItem('cta.mute'), '1');
  assert.equal(reloads, 2);
  idle(store);
});

// ---------- money ----------

test('the wallet keeps whole dollars: an old fractional balance is floored, and spend runs under the lock', async () => {
  const storage = new Memory({ 'cta.wallet.v1': JSON.stringify({ cash: 120.75 }) });
  const { wallet, stats } = (() => {
    let pending = Promise.resolve();
    const stats = { locked: 0 };
    const lock = (work) => { stats.locked++; const r = pending.then(work); pending = r.catch(() => {}); return r; };
    return { wallet: new LocalWallet(storage, lock), stats };
  })();
  wallet.refresh();
  assert.equal(wallet.cash, 120);
  const results = await Promise.all([wallet.spend(70.4), wallet.spend(70)]);
  assert.deepEqual(results, ['paid', 'unaffordable']);
  assert.equal(wallet.cash, 50);
  assert.equal(stats.locked, 2);
  assert.equal(await wallet.spend(10, () => false), 'unavailable');
  assert.equal(wallet.cash, 50);
});

test('the removed bank is closed once: savings less card debt go into the wallet', async () => {
  const { wallet, storage } = memoryWallet(100);
  storage.setItem(LEGACY_BANK_KEY, JSON.stringify({ savings: 250.9, owed: 40.2, card: 1 }));
  assert.equal(await closeLegacyBank(wallet, storage), 209);
  assert.equal(wallet.cash, 309);
  assert.equal(storage.getItem(LEGACY_BANK_KEY), null);
  assert.equal(await closeLegacyBank(wallet, storage), 0, 'only once');
  storage.setItem(LEGACY_BANK_KEY, JSON.stringify({ savings: 10, owed: 500 }));
  assert.equal(await closeLegacyBank(wallet, storage), 0, 'debt is forgiven, never taken from cash');
  assert.equal(wallet.cash, 309);
  storage.setItem(LEGACY_BANK_KEY, 'garbage');
  assert.equal(await closeLegacyBank(wallet, storage), 0);
  assert.equal(storage.getItem(LEGACY_BANK_KEY), null);
});

// ---------- selling a home ----------

function homeLife({ cash = 100, mode = 'foot', heat = 0 } = {}) {
  const storage = new Memory();
  const { wallet } = memoryWallet(cash, storage);
  const toasts = [];
  const life = Object.create(HomeLife.prototype);
  const home = (id, price, market = true) => ({ id, buildingId: Number(id.slice(5)), name: 'House ' + id.slice(5), type: 'ranch', typeLabel: 'Ranch', street: 'Elm', price,
    beds: 2, baths: 1, sqft: 900, acres: 0, built: 1950, blurb: '', garage: { kind: 'single', bays: 1, label: 'Garage' }, pos: [0, 0], market, site: null });
  const homes = [home('home:1', 999), home('home:2', 400), home('home:3', 0, false)];
  Object.assign(life, {
    r: { player: { mode, x: 0, z: 0 }, heatState: { level: heat }, inside: null, vehicles: new Map(), loadout: null, sfx: () => {} },
    wallet, hud: { setCash: () => {}, toast: (t) => toasts.push(t) }, store: new HomeStore(storage), cars: new OwnedVehicles(storage),
    homes, byId: new Map(homes.map((h) => [h.id, h])), listeners: new Set(), scenery: null, refreshMarks: () => {},
    roadSpot: () => [5, 6, 1], spawn: () => null, despawn: () => {}, veh: () => null,
  });
  return { life, wallet, storage, toasts };
}

test('a bought home sells back for 70% of its price into the wallet, under the lock', async () => {
  const { life, wallet, toasts } = homeLife({ cash: 100 });
  assert.equal(SELL_SHARE, 0.7);
  assert.equal(sellPrice({ price: 999 }), 699);
  assert.equal((await life.buyHome('home:1')).ok, false, 'cannot afford it at $100');
  life.store.addOwned('home:1');
  life.store.addOwned('home:2');
  life.store.setSpawn('home:1');
  life.store.setStash('home:1', { pistol: [0, 24] });
  assert.equal(life.publicListing(life.byId.get('home:1')).sellPrice, 699);
  assert.equal(life.publicListing(life.byId.get('home:3')).sellPrice, null, 'a home that came with the game is not for sale');
  const res = await life.sellHome('home:1');
  assert.equal(res.ok, true, res.message);
  assert.equal(res.paid, 699);
  assert.equal(wallet.cash, 799);
  assert.ok(Number.isInteger(wallet.cash));
  assert.equal(life.store.owns('home:1'), false);
  assert.equal(life.store.state.spawn, null, 'no longer where you wake up');
  assert.deepEqual(life.store.stash('home:2'), { pistol: [0, 24] }, 'the gun safe moved to the other home');
  assert.match(res.message, /gun safe/);
  assert.equal(toasts.length, 1);
  assert.equal((await life.sellHome('home:1')).ok, false, 'not twice');
  assert.equal((await life.sellHome('home:3')).status, 'invalid');
});

test('selling a home moves its garaged car out, and is refused in the middle of a chase or from inside it', async () => {
  const { life, wallet } = homeLife();
  life.store.addOwned('home:2');
  assert.ok(life.cars.add({ id: 'dealer:vesper-abc123', kind: 'coupe', status: 'garage', home: 'home:2', bay: 0 }));
  life.r.heatState.level = 2;
  assert.equal((await life.sellHome('home:2')).status, 'unavailable');
  life.r.heatState.level = 0;
  life.r.player.mode = 'interior';
  life.r.inside = { layout: { home: 'home:2' } };
  assert.equal((await life.sellHome('home:2')).status, 'unavailable');
  life.r.player.mode = 'foot';
  life.r.inside = null;
  const res = await life.sellHome('home:2');
  assert.equal(res.ok, true);
  assert.equal(wallet.cash, 100 + 280);
  const car = life.cars.get('dealer:vesper-abc123');
  assert.equal(car.status, 'street');
  assert.equal(car.home, null);
  assert.deepEqual(car.pos, [5, 6]);
  // A cap: the wallet never passes its limit.
  const rich = homeLife({ cash: MAX_CASH - 10 });
  rich.life.store.addOwned('home:1');
  assert.equal((await rich.life.sellHome('home:1')).paid, 10);
  assert.equal(rich.wallet.cash, MAX_CASH);
});
