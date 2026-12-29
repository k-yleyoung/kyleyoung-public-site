import test from 'node:test';
import assert from 'node:assert/strict';
import { beginProgress, CODE_KEY, GENERATION, progressAccount, progressLocks } from '../../public/golf/js/progress-session.js';
import { snapshot } from '../../public/golf/js/cloud-save.js';
import { CLASSIC, savedLook, savedStyle, saveLook, saveStyle } from '../../public/golf/js/appearance.js';
import { DRIFT, DriftChain } from '../../public/golf/js/drive-dynamics.js';
import { OwnedVehicles, VEHICLES_KEY } from '../../public/golf/js/owned-vehicles.js';
import { Collection } from '../../public/golf/js/pawn-collection.js';
import { loadPortfolio, PORTFOLIO_KEY, trade } from '../../public/golf/js/phone-stocks.js';
import { Hangers } from '../../public/golf/js/retail.js';
import { LocalWallet, WALLET_KEY } from '../../public/golf/js/roam-economy.js';

// Track gameplay access separately from the session's own bookkeeping.
const gameplayKeys = new Set([WALLET_KEY, PORTFOLIO_KEY, VEHICLES_KEY, DRIFT.key,
  'cta.appearance.v1', 'cta.wardrobe.v1', 'cta.pawn-paint.v1', 'cta.shop-hangers.v1']);

function page(data = new Map()) {
  const accesses = [], writes = [];
  const storage = {
    get length() { return data.size; },
    key(index) { return [...data.keys()][index] ?? null; },
    getItem(key) {
      if (gameplayKeys.has(key)) accesses.push(['read', key]);
      this.beforeRead?.(key);
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      writes.push(key);
      if (gameplayKeys.has(key)) accesses.push(['write', key]);
      if (key === this.full) throw new Error('Quota exceeded');
      data.set(key, String(value));
      this.afterWrite?.(key);
    },
    removeItem(key) {
      writes.push(key);
      if (gameplayKeys.has(key)) accesses.push(['remove', key]);
      if (key !== this.keep) data.delete(key);
    },
  };
  // Another tab installs progress before the storage event reaches this page.
  function replace(records, marker = GENERATION) {
    data.set(marker, marker === CODE_KEY ? 'second-slot' : JSON.stringify({ revision: 1, account: 1 }));
    for (const [key, value] of Object.entries(records)) data.set(key, JSON.stringify(value));
    accesses.length = 0;
  }
  return { data, storage, accesses, writes, replace };
}

// One browser queues conflicting requests by name. Shared page leases can
// coexist, and each grant belongs to its callback until that callback settles.
function lockManager() {
  const queued = new Set();
  return {
    request(name, options, grant) {
      if (typeof options === 'function') { grant = options; options = {}; }
      const { mode = 'exclusive', ifAvailable, signal } = options;
      const blockers = [...queued].filter(l => l.name === name && (mode === 'exclusive' || l.mode === 'exclusive'));
      if (ifAvailable && blockers.length) return Promise.resolve().then(() => grant(null));
      const lease = { name, mode };
      const result = Promise.all(blockers.map(l => l.done)).then(() => {
        signal?.throwIfAborted();
        return grant({ name, mode });
      });
      const release = () => queued.delete(lease);
      lease.done = result.then(release, release);
      queued.add(lease);
      return result;
    },
  };
}

async function tab(data, locks) {
  const current = page(data);
  assert.equal(await beginProgress(current.storage, locks), 'ready');
  if (locks) assert.equal(progressLocks(current.storage), locks);
  return current;
}

test('a guest cannot load or save the next account’s palette or wardrobe', async () => {
  const { storage, replace, accesses } = await tab();
  const look = [2, 5, 1, 3], style = { face: 4, outfit: 1, pack: true };
  assert.equal(saveLook(look, storage), true);
  assert.equal(saveStyle(style, storage), true);
  assert.deepEqual(savedLook(storage), look);
  assert.deepEqual(savedStyle(storage), style);

  replace({ 'cta.appearance.v1': [0, 1, 2, 3], 'cta.wardrobe.v1': { ...style, face: 7 } }, CODE_KEY);
  assert.equal(savedLook(storage), null);
  assert.deepEqual(savedStyle(storage), CLASSIC);
  assert.equal(saveLook(look, storage), false);
  assert.equal(saveStyle(style, storage), false);
  assert.deepEqual(accesses, []);
});

test('a look serialized during a switch cannot overwrite the replacement palette', async () => {
  const { storage, replace, accesses } = await tab();
  const look = [2, 5, 1, 3];
  assert.equal(saveLook(look, storage), true);
  look.toJSON = () => {
    replace({ 'cta.appearance.v1': [0, 1, 2, 3] });
    return look.slice();
  };
  assert.equal(saveLook(look, storage), false);
  assert.deepEqual(accesses, []);
});

test('cached finishes and fitting room slots cannot cross a generation change', async () => {
  const { storage, replace, accesses } = await tab();
  const collection = new Collection(storage), hangers = new Hangers(storage);
  const clothes = [1, 6, 1, false];
  assert.equal(collection.choose('pistol', 2), true);
  assert.equal(hangers.save(0, clothes), true);
  assert.equal(new Collection(storage).selected.pistol, 2);
  assert.deepEqual(new Hangers(storage).slots[0], clothes);

  replace({ 'cta.pawn-paint.v1': { pistol: 5 }, 'cta.shop-hangers.v1': [null, clothes, null] });
  assert.equal(collection.choose('pistol', 3), false);
  assert.equal(collection.selected.pistol, 2);
  assert.equal(new Collection(storage).selected.pistol, 0);
  assert.equal(hangers.save(2, clothes), false);
  assert.deepEqual(hangers.slots, [null, null, null]);
  assert.deepEqual(accesses, []);
});

test('a quota error keeps the previous pawn finish both in the shop and on reload', async () => {
  const { storage } = await tab();
  const collection = new Collection(storage);
  assert.equal(collection.choose('pistol', 2), true);
  storage.full = 'cta.pawn-paint.v1';
  assert.equal(collection.choose('pistol', 3), false);
  assert.equal(collection.selected.pistol, 2);
  assert.equal(new Collection(storage).selected.pistol, 2);
  storage.full = null;
  assert.equal(collection.choose('pistol', 3), true);
  assert.equal(new Collection(storage).selected.pistol, 3);
});

const car = { id: 'dealer:sample01', kind: 'sedan' };

test('a vehicle change rechecks the session after the garage callback', async () => {
  const { storage, replace, accesses } = await tab();
  const garage = new OwnedVehicles(storage);
  assert.equal(garage.add(car), true);
  assert.equal(garage.change(state => {
    state.cars[0].status = 'delivering';
    replace({ [VEHICLES_KEY]: { cars: [{ ...car, id: 'dealer:sample02' }] } });
    return true;
  }), false);
  assert.equal(garage.save(), false);
  assert.equal(garage.change(() => assert.fail('stale garage callback')), false);
  assert.equal(garage.add(car), false);
  assert.equal(garage.syncBays([]), false);
  assert.deepEqual(garage.refresh().cars, []);
  assert.deepEqual(accesses, []);
});

function slide(storage, speed) {
  const chain = new DriftChain({ storage });
  for (let i = 0; i <= 5; i++) chain.step({ heading: i * 0.05, speed, slip: 0.4 }, 0.1);
  assert.equal(chain.active, true);
  return chain;
}

test('a drift that banks after an account switch scores only in memory', async () => {
  const { storage, data, replace, accesses } = await tab();
  const coast = { heading: 0.25, speed: 0, slip: 0 };
  const first = slide(storage, 12).step(coast, DRIFT.grace + 0.1);
  assert.equal(data.get(DRIFT.key), String(first.points));
  const pending = slide(storage, 24);
  assert.equal(pending.best, first.points);
  replace({ [DRIFT.key]: 900 }, CODE_KEY);
  const result = pending.step(coast, DRIFT.grace + 0.1);
  assert.equal(result.type, 'bank');
  assert.ok(result.points > first.points);
  assert.equal(result.saved, false);
  assert.match(pending.view().sub, /not saved/);
  assert.equal(new DriftChain({ storage }).best, 0);
  assert.deepEqual(accesses, []);
});

test('a drift best without storage is labeled as unsaved', () => {
  const chain = slide(null, 12);
  const result = chain.step({ heading: 0.25, speed: 0, slip: 0 }, DRIFT.grace + 0.1);
  assert.equal(result.record, true);
  assert.equal(chain.best, result.points);
  assert.match(chain.view().sub, /not saved/);
});

const order = { symbol: 'TEST', side: 'buy', price: 5, amount: 10 };
const bought = { TEST: { shares: 2, cost: 10 } };

function assertWholeTrade(cash, book) {
  assert.ok(cash === 50 || cash === 40);
  assert.deepEqual(book, cash === 40 ? bought : {});
}

// Serialize the real cloud snapshot locally. Pending recovery may withhold
// the entire body, but must never expose just one leg of the trade.
function checkSnapshot(storage, mayBlock = false) {
  const body = JSON.stringify(snapshot(storage));
  if (mayBlock && body === '{}') return;
  const values = JSON.parse(body);
  assertWholeTrade(JSON.parse(values[WALLET_KEY]).cash, JSON.parse(values[PORTFOLIO_KEY] ?? '{}'));
}

function stockAccount() {
  return new Map([
    [CODE_KEY, 'stock-owner-a'],
    [GENERATION, JSON.stringify({ revision: 3, account: 2 })],
    [WALLET_KEY, JSON.stringify({ cash: 50 })],
  ]);
}

let recoveryPage = 0;
async function repairPage(storage) {
  // Each recovery document has a new cloud controller. Its session is still
  // bound to this exact Storage object and the manager passed to beginProgress.
  const { repairSave } = await import(`../../public/golf/js/cloud-save.js?stockRecovery=${++recoveryPage}`);
  let reloads = 0;
  const restored = await repairSave(storage, () => { reloads++; });
  assert.equal(reloads, restored ? 1 : 0);
  return restored;
}

async function reopenTrade(data, before) {
  // A crashed browser has lost its leases. Recovery and the subsequent reload
  // share a new lock manager but each document gets its own Storage facade.
  const locks = lockManager();
  let { storage } = page(data);
  const status = await beginProgress(storage, locks);
  if (before) assert.equal(status, 'recovery');
  if (status === 'recovery') {
    assert.deepEqual(snapshot(storage), {});
    assert.equal(await repairPage(storage), true);
    storage = (await tab(data, locks)).storage;
  } else {
    assert.equal(status, 'ready');
  }
  const wallet = new LocalWallet(storage);
  assert.equal(wallet.storage, storage);
  const cash = wallet.cash;
  if (before) {
    assert.equal(data.get(CODE_KEY), before.get(CODE_KEY));
    assert.equal(progressAccount(storage), JSON.parse(before.get(GENERATION)).account);
    assert.equal(data.get(WALLET_KEY), before.get(WALLET_KEY));
    assert.equal(data.get(PORTFOLIO_KEY), before.get(PORTFOLIO_KEY));
    assert.deepEqual(snapshot(storage), Object.fromEntries([...before].filter(([key]) => gameplayKeys.has(key))));
  }
  assertWholeTrade(cash, loadPortfolio(storage));
  checkSnapshot(storage);
  return cash;
}

for (const side of ['buy', 'sell']) {
  test('an opened guest without Web Locks refuses a stock ' + side + ' without writing any records', async () => {
    const before = new Map([
      [WALLET_KEY, ' { "cash": 40, "readyAt": 1000 } '],
      [PORTFOLIO_KEY, JSON.stringify(bought)],
    ]);
    const { storage, data, writes } = await tab(new Map(before), null);
    assert.equal(progressLocks(storage), null);
    const wallet = new LocalWallet(storage);
    const result = await trade(wallet, storage, { ...order, side });
    assert.equal(result.ok, false);
    assert.equal(result.status, 'storage');
    assert.equal(wallet.storage, storage);
    assert.equal(wallet.cash, 40);
    assert.equal(wallet.readyAt, 1000);
    assert.deepEqual(loadPortfolio(storage), bought);
    assert.deepEqual(writes, []);
    assert.deepEqual(data, before);
  });

  test('an unreadable wallet verification after a ' + side + ' never splits cash and shares', async () => {
    const { storage, data } = await tab(new Map(), lockManager());
    data.set(WALLET_KEY, JSON.stringify({ cash: side === 'buy' ? 50 : 40 }));
    if (side === 'sell') data.set(PORTFOLIO_KEY, JSON.stringify(bought));
    const wallet = new LocalWallet(storage);
    let written = false, interrupted = false;
    storage.afterWrite = key => { if (key === WALLET_KEY) written = true; };
    storage.beforeRead = key => {
      if (key === WALLET_KEY && written && !interrupted) {
        interrupted = true;
        throw new Error('Wallet read interrupted');
      }
    };
    const result = await trade(wallet, storage, { ...order, side });
    assert.equal(interrupted, true);
    checkSnapshot(storage, true);
    const cash = await reopenTrade(data);
    if (result.ok) assert.equal(cash, side === 'buy' ? 40 : 50);
    else assert.equal(result.status, 'storage');
  });
}

async function interruptedBuy(before) {
  const locks = lockManager();
  const { storage, data } = await tab(new Map(before), locks);
  let crash;
  storage.afterWrite = key => {
    if (!crash && (key === PORTFOLIO_KEY || key === WALLET_KEY)) crash = new Map(data);
  };
  assert.equal((await trade(new LocalWallet(storage), storage, order)).ok, true);
  assert.ok(crash);
  assert.deepEqual(JSON.parse(crash.get(PORTFOLIO_KEY)), bought);
  assert.equal(crash.get(WALLET_KEY), before.get(WALLET_KEY));
  return { crash, data };
}

test('a crash after the first stock write restores the original account before play or export', async () => {
  const before = stockAccount();
  const { crash, data } = await interruptedBuy(before);
  assert.equal(await reopenTrade(crash, before), 50);
  assert.equal(crash.has(PORTFOLIO_KEY), false);
  assert.equal(await reopenTrade(data), 40);
});

test('quota during repair keeps the trade blocked until the original bytes can be restored', async () => {
  const before = stockAccount();
  before.set(PORTFOLIO_KEY, ' { } '); // Require a write and preserve the original whitespace.
  const { crash } = await interruptedBuy(before);
  const locks = lockManager(), { storage, accesses } = page(crash);
  storage.full = PORTFOLIO_KEY;
  assert.equal(await beginProgress(storage, locks), 'recovery');
  assert.equal(await repairPage(storage), false);
  assert.ok(accesses.some(([op, key]) => op === 'write' && key === PORTFOLIO_KEY));
  assert.deepEqual(JSON.parse(crash.get(PORTFOLIO_KEY)), bought);
  assert.deepEqual(snapshot(storage), {});
  const wallet = new LocalWallet(storage);
  const balance = wallet.cash;
  assert.equal((await trade(wallet, storage, order)).status, 'storage');
  assert.equal(wallet.storage, storage);
  assert.equal(wallet.cash, balance);
  assert.equal(await reopenTrade(crash, before), 50);
});

test('a coordinated recovery cannot apply a crashed trade to another owner', async () => {
  const { crash } = await interruptedBuy(stockAccount());
  crash.set(CODE_KEY, 'stock-owner-b');
  crash.set(GENERATION, JSON.stringify({ revision: 4, account: 3 }));
  const untouched = new Map(crash);
  const { storage } = page(crash);
  assert.equal(await beginProgress(storage, lockManager()), 'recovery');
  assert.equal(await repairPage(storage), false);
  assert.deepEqual(crash, untouched);
  assert.deepEqual(snapshot(storage), {});
});

test('a silently refused portfolio rollback cannot leak into a late snapshot', async () => {
  const locks = lockManager(), before = stockAccount();
  const { storage, data, accesses } = await tab(new Map(before), locks);
  const follower = await tab(data, locks);
  const wallet = new LocalWallet(storage);
  storage.full = WALLET_KEY;
  storage.keep = PORTFOLIO_KEY;
  const result = await trade(wallet, storage, order);
  assert.equal(result.status, 'storage');
  assert.equal(wallet.storage, storage);
  assert.equal(wallet.cash, 50);
  assert.ok(accesses.some(([op, key]) => op === 'write' && key === WALLET_KEY));
  assert.ok(accesses.some(([op, key]) => op === 'remove' && key === PORTFOLIO_KEY));
  assert.deepEqual(JSON.parse(data.get(PORTFOLIO_KEY)), bought);
  // A second page can start its upload as soon as the wallet lock releases.
  assert.deepEqual(snapshot(follower.storage), {});
  assert.deepEqual(snapshot(storage), {});
  assert.equal(await reopenTrade(data, before), 50);
  assert.equal(data.has(PORTFOLIO_KEY), false);
});

for (const cash of [50, 15]) {
  test('a suspended buyer refreshes both records after another tab buys from $' + cash, async () => {
    const data = new Map([[WALLET_KEY, JSON.stringify({ cash })]]);
    const locks = lockManager();
    const leader = await tab(data, locks), follower = await tab(data, locks);
    let resume;
    const gate = new Promise(resolve => { resume = resolve; });
    // Suspend before requesting the wallet so the other tab can buy first.
    const wallet = new LocalWallet(follower.storage, run => gate.then(() => locks.request(WALLET_KEY, run)));
    const pending = trade(wallet, follower.storage, order);
    assert.equal((await trade(new LocalWallet(leader.storage), leader.storage, order)).ok, true);
    assert.equal(wallet.cash, cash);
    resume();
    const result = await pending;
    const both = cash >= 2 * order.amount;
    assert.equal(result.status, both ? 'bought' : 'unaffordable');
    const reopened = await tab(data, locks);
    assert.equal(new LocalWallet(reopened.storage).cash, cash - (both ? 20 : 10));
    assert.deepEqual(loadPortfolio(reopened.storage), both ? { TEST: { shares: 4, cost: 20 } } : bought);
  });
}

test('a suspended LocalWallet cannot trade on the account installed while it waited', async () => {
  const locks = lockManager();
  const { storage, replace, accesses, data } = await tab(new Map(), locks);
  data.set(WALLET_KEY, JSON.stringify({ cash: 50 }));
  const wallet = new LocalWallet(storage);
  const pending = trade(wallet, storage, order);
  replace({ [WALLET_KEY]: { cash: 90 }, [PORTFOLIO_KEY]: bought });
  assert.equal((await pending).ok, false);
  assert.deepEqual(accesses, []);
  const reopened = await tab(data, locks);
  assert.equal(new LocalWallet(reopened.storage).cash, 90);
  assert.deepEqual(loadPortfolio(reopened.storage), bought);
});

test('a refused joint commit refreshes cash and never writes a separate portfolio or wallet', async () => {
  const { storage, data, accesses } = await tab();
  const raw = ' { "TEST": { "shares": 1, "cost": 5 } } ';
  data.set(PORTFOLIO_KEY, raw);
  const calls = [];
  const wallet = {
    storage, cash: 50,
    refresh() { calls.push(['refresh', this.cash]); },
    commit(rows) { calls.push(['commit', this.cash, rows]); return false; },
    save() { calls.push(['save']); },
  };
  assert.equal((await trade(wallet, storage, order)).status, 'storage');
  assert.deepEqual(calls, [
    ['refresh', 50],
    ['commit', 40, [[PORTFOLIO_KEY, raw, JSON.stringify({ TEST: { shares: 3, cost: 15 } })]]],
    ['refresh', 50],
  ]);
  assert.deepEqual(accesses, [['read', PORTFOLIO_KEY]]);
  assert.equal(data.get(PORTFOLIO_KEY), raw);
});

test('a wallet-only quota failure and retry cannot leave new shares with the original cash', async () => {
  const locks = lockManager();
  const { storage, data, accesses } = await tab(new Map(), locks);
  data.set(WALLET_KEY, JSON.stringify({ cash: 50 }));
  const before = new Map(data);
  const wallet = new LocalWallet(storage);
  storage.full = WALLET_KEY;
  for (let attempt = 0; attempt < 2; attempt++) {
    const start = accesses.length;
    const result = await trade(wallet, storage, order);
    assert.equal(result.ok, false);
    assert.equal(result.status, 'storage');
    assert.ok(accesses.slice(start).some(([op, key]) => op === 'write' && key === WALLET_KEY));
    assert.equal(wallet.cash, 50);
    assert.equal(data.has(PORTFOLIO_KEY), false);
    assert.deepEqual(data, before);
  }
  const reopened = await tab(data, locks);
  assert.equal(new LocalWallet(reopened.storage).cash, 50);
  assert.deepEqual(loadPortfolio(reopened.storage), {});

  // Clearing quota must allow an immediate retry on the very same wallet.
  storage.full = null;
  assert.equal((await trade(wallet, storage, order)).ok, true);
  const after = await tab(data, locks);
  assert.equal(new LocalWallet(after.storage).cash, 40);
  assert.deepEqual(loadPortfolio(after.storage), { TEST: { shares: 2, cost: 10 } });
});

test('a memory-only guest can spend cash but cannot trade against a durable portfolio', async () => {
  const { storage, accesses } = await tab();
  const guest = new LocalWallet(null);
  const before = guest.cash;
  assert.equal((await trade(guest, storage, order)).status, 'storage');
  assert.deepEqual(accesses, []);
  assert.equal(guest.cash, before);
  assert.equal(await guest.spend(10), 'paid');
  assert.equal(guest.cash, before - 10);
});

test('a wallet that silently detaches during save cannot confirm a sale', async () => {
  const { storage, data } = await tab();
  const prior = JSON.stringify({ TEST: { shares: 2, cost: 10 } });
  data.set(PORTFOLIO_KEY, prior);
  const wallet = { cash: 40, storage, refresh() {}, save() { this.storage = null; } };
  const result = await trade(wallet, storage, { ...order, side: 'sell' });
  assert.equal(result.status, 'storage');
  assert.equal(wallet.cash, 40);
  assert.equal(data.get(PORTFOLIO_KEY), prior);
});

test('a queued buy fails under the wallet lock without charging cash or touching the new portfolio', async () => {
  const { storage, replace, accesses } = await tab();
  let saves = 0;
  const wallet = {
    cash: 50, refresh() {}, save() { saves++; },
    lock: run => Promise.resolve().then(run),
  };
  assert.equal((await trade(wallet, storage, order)).ok, true);
  assert.deepEqual(loadPortfolio(storage), { TEST: { shares: 2, cost: 10 } });
  const pending = trade(wallet, storage, order);
  replace({ [PORTFOLIO_KEY]: { OTHER: { shares: 1, cost: 5 } } });
  const result = await pending;
  assert.equal(result.ok, false);
  assert.equal(result.status, 'storage');
  assert.equal(wallet.cash, 40);
  assert.equal(saves, 1);
  assert.deepEqual(loadPortfolio(storage), {});
  assert.deepEqual(accesses, []);
});

test('a refused wallet refresh stops a trade before any portfolio access', async () => {
  const { storage, accesses } = await tab();
  const wallet = { cash: 50, refresh: () => false, save: () => true };
  assert.equal((await trade(wallet, storage, order)).status, 'storage');
  assert.equal(wallet.cash, 50);
  assert.deepEqual(accesses, []);
});

test('a failed wallet save undoes only the current session’s portfolio write', async () => {
  const { storage, data, replace, accesses } = await tab();
  const wallet = { cash: 50, refresh() {}, save: () => false };
  assert.equal((await trade(wallet, storage, order)).status, 'storage');
  assert.equal(wallet.cash, 50);
  assert.equal(data.has(PORTFOLIO_KEY), false);

  const prior = '{"TEST":{"shares":1,"cost":5}}';
  data.set(PORTFOLIO_KEY, prior);
  assert.equal((await trade(wallet, storage, order)).status, 'storage');
  assert.equal(data.get(PORTFOLIO_KEY), prior);

  wallet.save = () => {
    replace({ [PORTFOLIO_KEY]: { OTHER: { shares: 3, cost: 15 } } }, CODE_KEY);
    return false;
  };
  const result = await trade(wallet, storage, order);
  assert.equal(result.status, 'storage');
  assert.match(result.message, /Reload/);
  assert.equal(wallet.cash, 50);
  assert.deepEqual(accesses, []);
});

test('quota failures do not award a car or debit a stock purchase', async () => {
  const { storage } = await tab();
  storage.full = VEHICLES_KEY;
  const garage = new OwnedVehicles(storage);
  assert.equal(garage.add(car), false);
  assert.deepEqual(garage.list(), []);
  storage.full = PORTFOLIO_KEY;
  let saves = 0;
  const wallet = { cash: 50, refresh() {}, save() { saves++; } };
  assert.equal((await trade(wallet, storage, order)).status, 'storage');
  assert.equal(wallet.cash, 50);
  assert.equal(saves, 0);
});

test('unbound single-record storage still supports garage purchases and updates', () => {
  let record = null;
  const storage = { getItem: () => record, setItem(key, value) { record = value; } };
  const garage = new OwnedVehicles(storage);
  assert.equal(garage.add(car), true);
  assert.equal(garage.update(car.id, { colour: 123 }), true);
  assert.equal(new OwnedVehicles(storage).personal.colour, 123);
});
