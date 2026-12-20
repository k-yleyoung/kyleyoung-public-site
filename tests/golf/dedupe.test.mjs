// One version of everything: the game's phone is the only phone, and the features ported into it from the
// removed second phone (stocks, the online save, the valet, selling a home) keep money whole and saves consistent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { LocalWallet, closeLegacyBank, LEGACY_BANK_KEY } from '../../public/golf/js/roam-economy.js';
import { MAX_CASH } from '../../public/golf/js/town-progress.js';
import { PORTFOLIO_KEY, PRESETS, UNREACHABLE, MarketError, planTrade, quote, readPortfolio, search, trade } from '../../public/golf/js/phone-stocks.js';
import { APPS } from '../../public/golf/js/phone-core.js';
import { CLOUD_KEYS, CLOUD_MAX_KEYS, CLOUD_PREFIXES, RETIRED_KEYS, CODE_KEY, applySave, clearProgress, isCloudKey, normaliseCode, snapshot } from '../../public/golf/js/cloud-save.js';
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
  for (const k of [...settings, ...RETIRED_KEYS, CODE_KEY, 'cta.park-lane-circuit.v1.replay']) assert.equal(isCloudKey(k), false, k);
  for (const k of ['cta.postcard.v1.courthouse', 'cta.sparring.wins.v1.2', 'cta.boat.best']) assert.ok(isCloudKey(k), k);
  assert.ok(RETIRED_KEYS.includes('cta.bank.v1') && RETIRED_KEYS.includes('cta.stations.v1'));
  // Every fixed key fits the server's key rule, and the save stays under its 64 values.
  for (const k of [...CLOUD_KEYS, ...CLOUD_PREFIXES.map((p) => p + 'x')]) assert.match(k, /^[A-Za-z0-9_.:-]{1,64}$/);
  assert.ok(CLOUD_MAX_KEYS < 64 && CLOUD_KEYS.length < CLOUD_MAX_KEYS);
  // Every key here is one the game really writes.
  const source = readdirSync(JS).filter((f) => f.endsWith('.js') && f !== 'cloud-save.js').map((f) => readFileSync(new URL(f, JS), 'utf8')).join('\n');
  for (const k of CLOUD_KEYS) assert.ok(source.includes(`'${k}'`) || /^cta\.[a-z-]+\.v1$/.test(k) && source.includes("'cta.' + plan.id + '.v1'"), k);
});

test('a snapshot holds only synced keys; clearing removes the same keys and keeps settings', () => {
  const store = new Memory({ 'cta.wallet.v1': '{"cash":5}', 'cta.homes.v1': '{}', 'cta.mute': '1', 'cta.bank.v1': '{"savings":3}', [CODE_KEY]: 'abcdefgh23456789',
    'cta.postcard.v1.depot': '1', 'cta.park-lane-circuit.v1.replay': 'big', 'golf.sound': 'off' });
  const snap = snapshot(store);
  assert.deepEqual(Object.keys(snap), ['cta.homes.v1', 'cta.wallet.v1', 'cta.postcard.v1.depot']);
  clearProgress(store);
  assert.deepEqual([...store.map.keys()].sort(), [CODE_KEY, 'cta.mute', 'cta.park-lane-circuit.v1.replay', 'golf.sound'].sort());
  // Loading a save replaces progress entirely and ignores anything it does not sync.
  const target = new Memory({ 'cta.wallet.v1': 'old', 'cta.portfolio.v1': '{"X":1}', 'cta.mute': '1' });
  applySave(target, { 'cta.wallet.v1': 'new', 'cta.mute': '0', 'cta.bank.v1': 'x', evil: 'y', 'cta.homes.v1': 3 });
  assert.deepEqual(Object.fromEntries(target.map), { 'cta.wallet.v1': 'new', 'cta.mute': '1' });
  assert.equal(normaliseCode(' ABCD efgh 2345 6789 '), 'abcdefgh23456789');
  assert.equal(normaliseCode('1.2.3.4'), null, 'no lookup by internet address');
  assert.equal(normaliseCode('short'), null);
});

test('clear-save erases the same progress the cloud syncs, and forgets the private key', () => {
  const text = readFileSync(new URL('clear-save.js', JS), 'utf8');
  assert.match(text, /import \{[^}]*clearProgress[^}]*\} from '\.\/cloud-save\.js'/);
  assert.match(text, /removeItem\(CODE_KEY\)/);
  assert.match(text, /RETIRED_KEYS/);
});

test('new account uploads first, then clears exactly the synced keys; loading a key replaces them', async () => {
  const urls = [];
  let online = true;
  globalThis.document = { querySelector: () => ({ content: '/golf/api/' }) };
  globalThis.fetch = async (url, init = {}) => {
    urls.push([init.method ?? 'GET', url]);
    if (!online) throw new TypeError('offline');
    if (init.method === 'PUT') return Response.json({ code: 'abcdefgh23456789' });
    return Response.json({ code: 'zzzzzzzz23456789', data: { 'cta.wallet.v1': '{"cash":77}', 'cta.homes.v1': '{}' } });
  };
  try {
    const cloud = await import('../../public/golf/js/cloud-save.js?new-account');
    assert.equal(cloud.SAVE_API, '/golf/api');
    // Offline: nothing changes.
    online = false;
    const kept = new Memory({ 'cta.wallet.v1': '{"cash":5}' });
    let reloads = 0;
    assert.equal(await cloud.newAccount(kept, () => reloads++), false);
    assert.equal(kept.getItem('cta.wallet.v1'), '{"cash":5}');
    assert.equal(reloads, 0);
    online = true;
    const bad = await cloud.loadCode('not a key!', kept, () => reloads++);
    assert.equal(bad.status, 'invalid');
    assert.equal(urls.some(([m, u]) => m === 'GET' && !u.includes('?code=')), false, 'a save is never looked up without its key');
    const store = new Memory({ 'cta.wallet.v1': '{"cash":5}', 'cta.arsenal.v1': '{}', 'cta.bank.v1': '{}', 'cta.mute': '1', 'cta.postcard.v1.depot': '1' });
    assert.equal(await cloud.newAccount(store, () => reloads++), true);
    assert.deepEqual(urls.at(-1), ['PUT', '/golf/api/save']);
    assert.equal(reloads, 1);
    assert.deepEqual([...store.map.keys()], ['cta.mute'], 'the synced keys and the private key are cleared; settings stay');
    assert.equal(await cloud.push(store, { force: true }), false, 'nothing uploads over the old account before the reload');
  } finally {
    delete globalThis.document;
  }
  globalThis.document = { querySelector: () => ({ content: '/golf/api' }) };
  try {
    const cloud = await import('../../public/golf/js/cloud-save.js?load-code');
    const store = new Memory({ 'cta.wallet.v1': '{"cash":5}', 'cta.portfolio.v1': '{"A":{}}', 'cta.mute': '1' });
    let reloads = 0;
    const res = await cloud.loadCode('ZZZZ ZZZZ 2345 6789', store, () => reloads++);
    assert.deepEqual(res, { ok: true, status: 'loaded' });
    assert.deepEqual(urls.at(-1), ['GET', '/golf/api/save?code=zzzzzzzz23456789']);
    assert.deepEqual(Object.fromEntries(store.map), { 'cta.mute': '1', 'cta.wallet.v1': '{"cash":77}', 'cta.homes.v1': '{}', [CODE_KEY]: 'zzzzzzzz23456789' });
    assert.equal(reloads, 1);
  } finally {
    delete globalThis.document;
  }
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
