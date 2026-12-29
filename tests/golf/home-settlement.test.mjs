import test from 'node:test';
import assert from 'node:assert/strict';
import { HomeLife, IMPOUND_LOT } from '../../public/golf/js/home-life.js';
import { HomeStore, HOMES_KEY } from '../../public/golf/js/home-store.js';
import { DAY_SECONDS } from '../../public/golf/js/home-business.js';
import { OwnedVehicles, VEHICLES_KEY, readRecord } from '../../public/golf/js/owned-vehicles.js';
import { VEHICLES, newVehicle } from '../../public/golf/js/vehicle.js';
import { TownLife } from '../../public/golf/js/town-life.js';
import { Roam } from '../../public/golf/js/roam.js';
import { newPlayer } from '../../public/golf/js/roam-core.js';
import { RoamNet } from '../../public/golf/js/roam-net.js';
import { MODES, packPlayer } from '../../public/golf/js/roam-sync.js';
import { makeWorld } from './helpers.mjs';
import { LocalWallet, WALLET_KEY } from '../../public/golf/js/roam-economy.js';
import { newLoadout, roundsOf } from '../../public/golf/js/roam-combat.js';
import { MAX_CASH } from '../../public/golf/js/town-progress.js';
import { beginProgress, CODE_KEY, GENERATION, TRANSACTION } from '../../public/golf/js/progress-session.js';
import { createCloud } from '../../public/golf/js/cloud-save.js';

const home = { id: 'home:1', name: 'Cottage', type: 'bungalow', market: true, price: 1000, garage: { bays: 0 }, pos: [0, 0] };
const second = { ...home, id: 'home:2', name: 'Loft' };
const shop = { id: 'biz:1', name: 'Storefront', income: 85, price: 1800, pos: [0, 0], door: [0, 0] };
// The two tabs share a FIFO wallet lock. Grant immediately when free so a
// request at a storage boundary can expose a missing lock on the writer.
function walletQueue() {
  const waiting = [];
  let held = false, paused = false;
  function pump() {
    if (held || paused || !waiting.length) return;
    held = true;
    const { work, resolve, reject } = waiting.shift();
    const finish = (settle, result) => { held = false; settle(result); pump(); };
    try {
      Promise.resolve(work()).then(value => finish(resolve, value), error => finish(reject, error));
    } catch (error) { finish(reject, error); }
  }
  return {
    request(name, options, run) {
      const work = run ?? options;
      if (name !== WALLET_KEY) return Promise.resolve().then(work);
      return new Promise((resolve, reject) => { waiting.push({ work, resolve, reject }); pump(); });
    },
    pause() { paused = true; },
    resume() { paused = false; pump(); },
    get waiting() { return waiting.length; },
  };
}

function seed(cash = 5000, safe = 101) {
  return new Map([
    [WALLET_KEY, JSON.stringify({ cash, readyAt: 73, town: { moonlight: 42 } })],
    [HOMES_KEY, JSON.stringify({
      version: 1, migrated: true, owned: [home.id, second.id], spawn: home.id,
      door: { [home.id]: 0x332211 }, decor: { [home.id]: { wall: 1 } },
      stash: { [home.id]: { pistol: [1, 8] }, [second.id]: { pistol: [1, 3] } },
      biz: { [shop.id]: { cash: safe, carry: 0.25, bought: 52 } },
    })],
  ]);
}

// Only storage survives a restart. Record every durable boundary, including
// journal writes and removals, without assuming the order or metadata format.
function tab(data, capture) {
  return {
    get length() { return data.size; },
    key: i => [...data.keys()][i] ?? null,
    getItem: key => data.get(key) ?? null,
    setItem(key, value) { data.set(key, String(value)); capture?.(new Map(data)); },
    removeItem(key) { data.delete(key); capture?.(new Map(data)); },
  };
}

function game(storage, lock) {
  const effects = [];
  const effect = what => () => effects.push(what);
  const wallet = new LocalWallet(storage, lock);
  return Object.assign(Object.create(HomeLife.prototype), {
    wallet, store: new HomeStore(storage, work => wallet.lock(work)), cars: new OwnedVehicles(storage),
    homes: [home, second], byId: new Map([[home.id, home], [second.id, second]]), bizById: new Map([[shop.id, shop]]),
    businesses: [shop], bizClock: 0,
    r: { player: { mode: 'foot', x: 0, z: 0 }, sfx: effect('sound'), vehicles: new Map() },
    worldIds: new Map(), byWorld: new Map(), effects, listeners: new Set([effect('change')]), refreshMarks() {},
    hud: { setCash: effect('cash'), toast: effect('toast') }, scenery: { rebuild: effect('rebuild') },
    clearDriveway: effect('driveway'), refreshInterior: effect('interior'),
  });
}

async function open(data, capture, lock, locks = walletQueue()) {
  let storage = tab(data, capture);
  const status = await beginProgress(storage, locks);
  if (status === 'recovery') {
    assert.equal(await createCloud({ online: false }).repairSave(storage, () => {}), true);
  }
  if (status === 'recovery' || status === 'restart') {
    storage = tab(data, capture);
    assert.equal(await beginProgress(storage, locks), 'ready');
  } else assert.equal(status, 'ready');
  return game(storage, lock);
}

function failOnce(storage, key, mode) {
  const method = mode === 'read' ? 'getItem' : 'setItem';
  const original = storage[method];
  let hit = false;
  storage[method] = function (k, ...args) {
    if (!hit && k === key) {
      hit = true;
      if (mode === 'drop') return;
      throw new Error('storage unavailable');
    }
    return original.call(this, k, ...args);
  };
  return () => assert.ok(hit, 'fault reached ' + key);
}

const sell = life => life.sellHome(home.id);
const collect = life => life.collectBusiness(shop.id);
const buy = life => life.buyHome(home.id);
const order = life => life.purchaseVehicle('car', { deliverTo: 'curb' });

for (const [name, act, key, fresh] of [
  ['sale', sell, HOMES_KEY], ['collection', collect, HOMES_KEY],
  ['home purchase', buy, HOMES_KEY, true], ['business purchase', l => l.buyBusiness(shop.id), HOMES_KEY, true],
  ['decor', l => l.setDecor(home.id, { wall: 2 }), HOMES_KEY],
  ['vehicle order', order, VEHICLES_KEY],
]) {
  test(name + ' fails closed on either record, with no live changes or success effects', async () => {
    for (const target of [WALLET_KEY, key]) for (const mode of ['read', 'throw', 'drop']) {
      const data = seed();
      if (fresh) data.delete(HOMES_KEY);
      const life = await open(data);
      const before = structuredClone([life.store.state, life.cars.state]);
      const hit = failOnce(life.wallet.storage, target, mode);
      const result = await act(life);
      hit();
      assert.equal(result.ok, false, target + ' ' + mode);
      assert.equal(life.wallet.cash, 5000);
      assert.deepEqual([life.store.state, life.cars.state], before);
      assert.deepEqual(life.effects, []);
      const reopened = await open(data);
      assert.equal(reopened.wallet.cash, 5000);
      assert.deepEqual([reopened.store.state, reopened.cars.state], before);
      if (fresh) assert.equal(data.has(HOMES_KEY), false);
      assert.equal(data.has(VEHICLES_KEY), false);
      assert.equal((await act(reopened)).ok, true, 'source is retryable');
    }
  });
}

test('sale moves the safe once, preserves wallet fields and cannot be repeated by a stale tab', async () => {
  const data = seed(), first = await open(data), stale = await open(data);
  assert.equal((await sell(first)).paid, 700);
  assert.equal((await sell(stale)).ok, false);
  assert.deepEqual(stale.effects, []);
  assert.equal(first.effects.filter(x => x === 'cash').length, 1);
  const { store, wallet } = await open(data);
  assert.equal(wallet.cash, 5700);
  assert.equal(wallet.readyAt, 73);
  assert.equal(wallet.town.moonlight, 42);
  assert.equal(store.owns(home.id), false);
  assert.equal(store.state.spawn, null);
  assert.deepEqual(store.state.door, {});
  assert.deepEqual(store.state.decor, {});
  assert.deepEqual(store.state.stash, { [second.id]: { pistol: [2, 11] } });
});

test('a last-home sale needs a durable destination for every item in the safe', async () => {
  const data = seed(), record = JSON.parse(data.get(HOMES_KEY));
  record.owned = [home.id];
  delete record.stash[second.id];
  data.set(HOMES_KEY, JSON.stringify(record));
  const { a, b } = await twoTabs(data);
  a.r.loadout = newLoadout();
  b.r.loadout = newLoadout();
  const before = new Map(data);
  assert.match((await sell(a)).message, /safe/);
  assert.equal((await sell(b)).ok, false);
  assert.deepEqual(a.effects, []);
  assert.deepEqual(b.effects, []);
  assert.deepEqual(data, before);
  assert.deepEqual((await open(data)).store.stash(home.id).pistol, [1, 8]);
  assert.equal(await a.store.setStash(home.id, {}), true);
  const hit = failOnce(a.wallet.storage, WALLET_KEY, 'drop');
  assert.equal((await sell(a)).ok, false);
  hit();
  assert.equal(roundsOf(a.r.loadout, 'pistol'), 0);
  assert.equal((await sell(b)).paid, 700);
  assert.equal(roundsOf(b.r.loadout, 'pistol'), 0);
  assert.equal((await sell(a)).ok, false);
  assert.equal(roundsOf(a.r.loadout, 'pistol'), 0);
  assert.equal((await open(data)).wallet.cash, 5700);
});

test('collection prices only current takings and leaves fractional income intact', async () => {
  const data = seed(), first = await open(data), stale = await open(data), third = await open(data);
  assert.equal((await collect(first)).amount, 101);
  assert.equal((await collect(stale)).status, 'empty');
  assert.equal(await first.store.updateBusiness(shop.id, () => ({ cash: 17 })), true);
  third.r.player.x = 100;
  assert.equal((await collect(third)).ok, false);
  assert.equal((await third.collectBusiness(shop.id, { remote: true })).amount, 15);
  assert.equal((await collect(first)).status, 'empty');
  const { wallet, store } = await open(data);
  assert.equal(wallet.cash, 5116);
  assert.deepEqual(store.business(shop.id), { cash: 0, carry: 0.25, bought: 52 });
});

test('a change between the safe read and commit invalidates the exact source under one lock', async () => {
  const data = seed();
  let calls = 0, sync = false;
  const life = await open(data, null, work => {
    calls++;
    const result = work();
    sync = typeof result === 'string';
    return result;
  });
  const storage = life.store.storage, get = storage.getItem;
  let switched = false;
  storage.getItem = key => {
    const raw = get(key);
    if (!switched && key === HOMES_KEY) {
      switched = true;
      const newer = JSON.parse(raw);
      newer.biz[shop.id].cash = 7;
      data.set(key, JSON.stringify(newer));
    }
    return raw;
  };
  assert.equal((await collect(life)).ok, false);
  assert.equal(calls, 1);
  assert.ok(sync && switched);
  assert.deepEqual(life.effects, []);
  const retry = await open(data);
  assert.equal(retry.wallet.cash, 5000);
  assert.equal((await collect(retry)).amount, 7);
  assert.equal((await open(data)).wallet.cash, 5007);
});

test('direct HomeStore mutations detect dropped writes and a stale save cannot refill a collected safe', async () => {
  const data = seed(), stale = await open(data), first = await open(data);
  const hit = failOnce(stale.store.storage, HOMES_KEY, 'drop');
  assert.equal(await stale.store.removeOwned(home.id), null);
  hit();
  assert.equal(stale.store.owns(home.id), true);
  assert.equal((await collect(first)).amount, 101);
  assert.equal(await stale.store.save(), false);
  assert.equal(await stale.store.setDoor(home.id, 0x334455), true);
  assert.equal((await collect(stale)).status, 'empty');
  assert.equal((await open(data)).wallet.cash, 5101);
});

async function twoTabs(data = seed()) {
  const locks = walletQueue();
  const a = await open(data, null, undefined, locks);
  const b = await open(data, null, undefined, locks);
  return { data, locks, a, b };
}

test('collection waits even between the tick’s final comparison and setItem', async () => {
  const { data, locks, a, b } = await twoTabs();
  const storage = a.store.storage, set = storage.setItem;
  let payout, waiting;
  storage.setItem = (key, value) => {
    if (key === HOMES_KEY && !payout) {
      payout = collect(b);
      waiting = locks.waiting;
    }
    set(key, value);
  };
  assert.equal(await a.stepBusinesses(DAY_SECONDS), true);
  assert.equal(waiting, 1);
  assert.equal((await payout).amount, 186);
  assert.equal((await collect(a)).status, 'empty');
  const reopened = await open(data);
  assert.equal(reopened.wallet.cash, 5186);
  assert.deepEqual(reopened.store.business(shop.id), { cash: 0, carry: 0.25, bought: 52 });
});

test('a paused tick, door, stash and direct save cannot restore a collected balance', async () => {
  const { data, locks, a, b } = await twoTabs();
  const standalone = new HomeStore(a.store.storage);
  locks.pause();
  const payout = collect(b);
  const tick = a.stepBusinesses(DAY_SECONDS);
  const paint = a.setDoorColour(home.id, 0x112233);
  const stash = standalone.setStash(home.id, { pistol: [1, 11] });
  const stale = a.store.save();
  assert.equal(locks.waiting, 5);
  assert.deepEqual(a.effects, []);
  assert.deepEqual(b.effects, []);
  locks.resume();
  assert.equal((await payout).amount, 101);
  assert.deepEqual(await Promise.all([tick, paint, stash, stale]), [true, true, true, false]);
  const page = await open(data);
  assert.equal(page.doorColour(home.id), 0x112233);
  assert.deepEqual(page.store.stash(home.id).pistol, [1, 11]);
  assert.equal((await collect(page)).amount, 85, 'only the new day of trade');
  assert.equal((await collect(b)).status, 'empty');
  assert.equal((await open(data)).wallet.cash, 5186);
});

test('a queued sale caps the actual payment at the room left by the preceding collection', async () => {
  for (const room of [101, 111]) {
    const { data, locks, a, b } = await twoTabs(seed(MAX_CASH - room));
    assert.equal(a.listing(home.id).sellPrice, room);
    locks.pause();
    const payout = collect(b), sale = sell(a);
    locks.resume();
    assert.equal((await payout).amount, 101);
    const result = await sale;
    assert.equal(result.ok, room > 101);
    if (room > 101) assert.equal(result.paid, 10);
    else assert.deepEqual(a.effects, []);
    const page = await open(data);
    assert.equal(page.wallet.cash, MAX_CASH);
    assert.equal(page.store.owns(home.id), room === 101);
    assert.equal((await collect(page)).status, 'empty');
  }
});

test('a failed capped credit can be retried after a preceding payout', async () => {
  const { data, locks, a, b } = await twoTabs(seed(MAX_CASH - 111));
  assert.equal(a.listing(home.id).sellPrice, 111);
  locks.pause();
  const payout = collect(b);
  const hit = failOnce(a.wallet.storage, WALLET_KEY, 'drop');
  const sale = sell(a);
  locks.resume();
  assert.equal((await payout).amount, 101);
  assert.equal((await sale).ok, false);
  hit();
  assert.deepEqual(a.effects, []);
  const retry = await open(data);
  assert.equal(retry.wallet.cash, MAX_CASH - 10);
  assert.equal(retry.store.owns(home.id), true);
  assert.equal((await sell(retry)).paid, 10);
  assert.equal((await sell(b)).ok, false);
  assert.equal((await open(data)).wallet.cash, MAX_CASH);
});

test('entering the property, acquiring heat or starting golf while queued cancels the sale', async () => {
  for (const change of [
    r => { r.player.mode = 'interior'; r.inside = { layout: { home: home.id } }; },
    r => { r.heatState = { level: 1 }; },
    r => { r.player.mode = 'golf'; },
  ]) {
    const { data, locks, a, b } = await twoTabs();
    const before = new Map(data);
    locks.pause();
    const pending = sell(a);
    change(a.r);
    locks.resume();
    assert.equal((await pending).status, 'unavailable');
    assert.deepEqual(a.effects, []);
    assert.deepEqual(data, before);
    assert.equal((await sell(b)).paid, 700);
    assert.equal((await open(data)).wallet.cash, 5700);
  }
});

test('a queued collection rechecks the door and paid orders recheck their original restrictions', async () => {
  const { data, locks, a, b } = await twoTabs();
  locks.pause();
  const payout = collect(a);
  const car = order(b);
  a.r.player.x = 100;
  b.r.heatState = { level: 1 };
  locks.resume();
  assert.equal((await payout).ok, false);
  assert.equal((await car).ok, false);
  assert.deepEqual(a.effects, []);
  assert.deepEqual(b.effects, []);
  const fresh = await open(data);
  assert.equal(fresh.wallet.cash, 5000);
  assert.equal(fresh.cars.list().length, 0);
  assert.equal((await collect(fresh)).amount, 101);
});

for (const [name, act, delta, applied] of [
  ['sale', sell, 700, l => !l.store.owns(home.id)],
  ['collection', collect, 101, l => l.store.business(shop.id).cash === 0],
  ['purchase', buy, -1000, l => l.store.owns(home.id)],
]) {
  test(name + ' can restart twice after every storage mutation and settle exactly once', async () => {
    const data = seed(), cuts = [];
    if (act === buy) data.delete(HOMES_KEY);
    const life = await open(data, image => cuts.push(image));
    cuts.length = 0;
    const pair = map => [map.get(WALLET_KEY), map.get(HOMES_KEY)];
    const before = new Map(data);
    assert.equal((await act(life)).ok, true);
    // Identify the transaction by its lifetime rather than duplicating the
    // session module's private key or journal format.
    const markers = [...cuts[0].keys()].filter(key => !before.has(key) && !data.has(key));
    assert.equal(markers.length, 1);
    const [transaction] = markers;
    assert.equal(cuts.at(-1).has(transaction), false);
    for (const image of cuts) {
      const done = !image.has(transaction);
      for (let restart = 0; restart < 2; restart++) {
        const page = await open(image);
        assert.deepEqual(pair(image), pair(done ? data : before));
        assert.equal(image.has(transaction), false);
        assert.equal(applied(page), done);
        assert.equal(page.wallet.cash, 5000 + (done ? delta : 0));
        if (act === sell) assert.deepEqual(page.store.stash(second.id).pistol, done ? [2, 11] : [1, 3]);
        if (act === collect) assert.equal(page.store.business(shop.id).cash, done ? 0 : 101);
      }
      const retry = await open(image);
      assert.equal((await act(retry)).ok, !done);
      const final = await open(image);
      assert.equal(final.wallet.cash, 5000 + delta);
      assert.equal(applied(final), true);
    }
  });
}

test('a sale pays the positive capped quote once, but zero room leaves the house intact', async () => {
  for (const room of [0, 10, 699, 700, 701]) {
    const data = seed(MAX_CASH - room), life = await open(data), stale = await open(data);
    const amount = Math.min(700, room);
    assert.equal(life.listing(home.id).sellPrice, amount);
    const sale = await sell(life);
    assert.equal(sale.ok, room > 0);
    if (room) {
      assert.equal(sale.paid, amount);
      assert.ok(sale.message.includes('$' + amount + '.'));
    } else assert.deepEqual(life.effects, []);
    assert.equal((await sell(stale)).ok, false);
    const { store, wallet } = await open(data);
    assert.equal(wallet.cash, MAX_CASH - room + amount);
    assert.equal(store.owns(home.id), room === 0);
    assert.equal(store.state.spawn, room ? null : home.id);
    assert.deepEqual(store.stash(second.id).pistol, room ? [2, 11] : [1, 3]);
  }
});

test('insufficient wallet room or zero net proceeds leave the business safe retryable', async () => {
  for (const room of [0, 100, 101]) {
    const data = seed(MAX_CASH - room), life = await open(data);
    assert.equal((await collect(life)).ok, room === 101);
    const { store, wallet } = await open(data);
    assert.equal(wallet.cash, room === 101 ? MAX_CASH : MAX_CASH - room);
    assert.equal(store.business(shop.id).cash, room === 101 ? 0 : 101);
    if (room < 101) assert.deepEqual(life.effects, []);
  }
  const data = seed(5000, 1), phone = await open(data);
  phone.r.player.x = 100;
  assert.equal((await phone.collectBusiness(shop.id, { remote: true })).ok, false);
  assert.equal((await collect(await open(data))).amount, 1);
  assert.equal((await open(data)).wallet.cash, 5001);
});

test('only one buyer pays, and stale decor cannot overwrite a newer quote', async () => {
  const data = seed();
  data.delete(HOMES_KEY);
  const first = await open(data), stale = await open(data);
  assert.equal((await buy(first)).ok, true);
  assert.equal((await buy(stale)).ok, false);
  const other = await open(data);
  assert.equal((await first.setDecor(home.id, { wall: 2 })).total, 15);
  assert.equal((await other.setDecor(home.id, { floor: 1 })).ok, false);
  const { store, wallet } = await open(data);
  assert.equal(wallet.cash, 3985);
  assert.equal(store.decor(home.id).wall, 2);
  assert.equal(store.decor(home.id).floor, null);
});

test('a full save cannot charge for ownership the reader would discard', async () => {
  const data = seed();
  data.set(HOMES_KEY, JSON.stringify({
    owned: Array.from({ length: 32 }, (_, i) => 'home:' + (i + 10)),
    biz: Object.fromEntries(Array.from({ length: 16 }, (_, i) => ['biz:' + (i + 10), { cash: 2 }])),
  }));
  const life = await open(data);
  assert.equal((await buy(life)).ok, false);
  assert.equal((await life.buyBusiness(shop.id)).ok, false);
  assert.deepEqual(life.effects, []);
  assert.equal((await open(data)).wallet.cash, 5000);
});

test('unaffordable or failed decorating never inserts a free house into the save', async () => {
  for (const cash of [1, 5000]) {
    const data = seed(cash);
    data.delete(HOMES_KEY);
    const life = await open(data);
    life.byId.set(home.id, { ...home, market: false });
    const hit = cash > 1 && failOnce(life.wallet.storage, WALLET_KEY, 'drop');
    const result = await life.setDecor(home.id, { wall: 2 });
    if (hit) hit();
    assert.equal(result.status, cash > 1 ? 'unavailable' : 'unaffordable');
    assert.equal(data.has(HOMES_KEY), false);
    assert.equal((await open(data)).wallet.cash, cash);
    assert.deepEqual(life.effects, []);
  }
});

test('a queued payment cannot follow a generation change, even for the same account', async () => {
  const data = seed();
  let resume;
  const old = await open(data, null, work => new Promise(resolve => { resume = () => resolve(work()); }));
  const pending = sell(old);
  data.set(GENERATION, JSON.stringify({ revision: 1, account: 0 }));
  const before = new Map(data);
  resume();
  assert.equal((await pending).ok, false);
  assert.deepEqual(old.effects, []);
  assert.deepEqual(data, before);
  assert.equal((await open(data)).store.owns(home.id), true);
});

test('a wallet cannot settle another storage owner’s identical home record', async () => {
  const a = seed(), b = seed(), life = await open(a);
  life.store = (await open(b)).store;
  const before = [new Map(a), new Map(b)];
  assert.equal((await sell(life)).ok, false);
  assert.equal((await collect(life)).ok, false);
  assert.deepEqual(life.effects, []);
  assert.deepEqual([a, b], before);
});

test('retirement after commit suppresses late HUD and sale effects without undoing proceeds', async () => {
  const data = seed();
  const old = await open(data, null, work => {
    const result = work();
    data.set(GENERATION, JSON.stringify({ revision: 1, account: 0 }));
    return Promise.resolve(result);
  });
  assert.equal((await sell(old)).ok, false);
  assert.deepEqual(old.effects, []);
  const fresh = await open(data);
  assert.equal(fresh.store.owns(home.id), false);
  assert.equal(fresh.wallet.cash, 5700);
  assert.equal((await sell(fresh)).ok, false);
});

test('a guest keeps homes and takings in memory, and void mock saves still work', async () => {
  for (const mock of [false, true]) {
    const life = game(null);
    if (mock) life.wallet = { cash: 5000, lock: work => work(), refresh() {}, save() {} };
    life.wallet.cash = 5000;
    assert.equal((await buy(life)).ok, true);
    assert.equal((await life.buyBusiness(shop.id)).ok, true);
    assert.equal(life.store.updateBusiness(shop.id, () => ({ cash: 30 })), true);
    assert.equal((await collect(life)).amount, 30);
    assert.equal((await collect(life)).status, 'empty');
    assert.equal((await sell(life)).paid, 700);
    assert.equal(life.wallet.cash, 2930);
    if (mock) {
      life.wallet.save = () => false;
      assert.equal((await buy(life)).ok, false);
      assert.equal(life.store.owns(home.id), false);
      assert.equal(life.wallet.cash, 2930);
    }
  }
});

test('a failed recovery grants no repair and a stale recovery cannot debit twice', async () => {
  const data = seed(), life = await open(data);
  const result = await order(life);
  assert.equal(result.ok, true);
  const id = result.vehicle.id;
  assert.equal(await life.cars.update(id, { status: 'impounded', condition: 35 }), true);
  const stale = await open(data), failed = await open(data);
  const hit = failOnce(failed.wallet.storage, WALLET_KEY, 'drop');
  assert.equal((await failed.recoverVehicle(id)).ok, false);
  hit();
  assert.deepEqual(failed.effects, []);
  const retry = await open(data);
  assert.equal(retry.cars.get(id).condition, 35);
  assert.equal(retry.cars.get(id).status, 'impounded');
  assert.equal((await retry.recoverVehicle(id)).fee, 45);
  assert.equal((await stale.recoverVehicle(id)).ok, false);
  const final = await open(data);
  assert.equal(final.wallet.cash, 5000 - result.total - 45);
  assert.equal(final.cars.get(id).condition, 100);
});

const garageCar = (id, patch) => readRecord({ id: 'dealer:' + id, kind: 'car', status: 'garage', home: home.id, ...patch });
const firstCar = garageCar('firstcar', { bay: 0 });
const nextCar = garageCar('secondcar', { bay: 1 });
const delivery = garageCar('pendingcar', { status: 'delivering', via: 'curb', eta: 9876, drop: [2, 3, 4] });
const parked = { id: 'dealer:othercar', kind: 'car', status: 'street', pos: [80, 5], colour: 732 };
const fleet = (cars, migrated = true) => JSON.stringify({ version: 1, cars, personal: cars[0]?.id ?? null, migrated });
function garageSeed(cars = [firstCar, nextCar, delivery, parked]) {
  return seed().set(VEHICLES_KEY, fleet(cars));
}

// Use real bay geometry and storage. The world only records visible effects.
function garages(life) {
  const site = (spec, dx, w) => ({ spec, dx, dz: 0, w, d: 7, ax: 1, az: 0, nx: 0, nz: 1 });
  life.homes = [
    { ...home, site: site('double', 0, 7.2), garage: { bays: 2, label: 'Garage' } },
    { ...second, site: site('single', 40, 4.3), garage: { bays: 1, label: 'Garage' }, pos: [40, 0] },
  ];
  life.byId = new Map(life.homes.map(h => [h.id, h]));
  life.live = new Map();
  life.roadSpot = () => [15, 8, 1];
  life.spawn = car => { life.effects.push('spawn ' + car.id); };
  life.hud.showNotice = () => life.effects.push('notice');
  life.town = {
    get state() { return life.wallet.town; },
    issued: new Map(), privateId: slot => 'garage:p1:' + slot,
    slotFor(id) { return this.state.bays.findIndex((car, i) => car && this.privateId(i) === id); },
  };
  return life;
}

function checkSold(page) {
  assert.equal(page.wallet.cash, 5700);
  assert.deepEqual(page.store.state.owned, [second.id]);
  assert.deepEqual(page.store.state.stash, { [second.id]: { pistol: [2, 11] } });
  assert.equal(page.store.state.spawn, null);
  assert.equal(page.cars.personal.id, firstCar.id);
  assert.deepEqual(page.cars.list().map(c => c.id), [firstCar, nextCar, delivery, parked].map(c => c.id));
  assert.ok(page.cars.list().every(c => c.home !== home.id));
  const first = page.cars.get(firstCar.id), next = page.cars.get(nextCar.id);
  assert.deepEqual([first.status, first.home, first.bay], ['garage', second.id, 0]);
  assert.ok(garages(page).garagePose(first));
  assert.deepEqual([next.status, next.home, next.bay, next.pos], ['street', null, null, [15, 8]]);
  assert.deepEqual(page.cars.get(delivery.id), { ...delivery, home: null, drop: null });
  assert.equal(JSON.stringify(JSON.parse(page.cars.storage.getItem(VEHICLES_KEY)).cars[3]), JSON.stringify(parked));
}

test('one journal covers payout, safe, reserved garage, overflow and pending delivery at every crash cut', async () => {
  const data = garageSeed(), before = new Map(data), cuts = [];
  const life = garages(await open(data, image => cuts.push(image)));
  const stale = garages(await open(data));
  life.r.vehicles.set(firstCar.id, { id: firstCar.id });
  life.scene = { car: delivery.id };
  life.r.vehicles.set('delivery:truck', {});
  assert.equal((await sell(life)).paid, 700);
  assert.equal(life.r.vehicles.has(firstCar.id), false);
  assert.equal(life.scene, null);
  assert.equal(life.r.vehicles.has('delivery:truck'), false);
  assert.equal((await sell(stale)).ok, false);
  assert.deepEqual(stale.effects, []);
  assert.equal(cuts.length, 5, 'marker, three records, marker removal');
  for (const [i, image] of cuts.entries()) {
    const committed = i === cuts.length - 1;
    assert.equal(image.has(TRANSACTION), !committed);
    for (let n = 0; n < 2; n++) {
      const page = await open(image);
      assert.deepEqual(image, committed ? data : before);
      if (committed) checkSold(page);
      else {
        assert.equal(page.wallet.cash, 5000);
        assert.deepEqual(page.store.stash(home.id), { pistol: [1, 8] });
        assert.equal(page.cars.get(nextCar.id).home, home.id);
      }
    }
    assert.equal((await sell(garages(await open(image)))).ok, !committed);
    checkSold(await open(image));
  }
});

test('garage sale refuses read, quota and dropped writes without touching the world, then retries in place', async () => {
  for (const key of [VEHICLES_KEY, WALLET_KEY, HOMES_KEY]) for (const mode of ['read', 'throw', 'drop']) {
    const data = garageSeed(), before = new Map(data);
    const life = garages(await open(data));
    const world = { id: firstCar.id };
    life.r.vehicles.set(world.id, world);
    const live = structuredClone([life.store.state, life.cars.state]);
    const hit = failOnce(life.wallet.storage, key, mode);
    assert.equal((await sell(life)).ok, false);
    hit();
    assert.deepEqual(life.effects, []);
    assert.deepEqual([life.store.state, life.cars.state], live);
    assert.equal(life.r.vehicles.get(world.id), world);
    assert.deepEqual(data, before);
    assert.equal((await sell(life)).paid, 700);
    checkSold(await open(data));
  }
});

test('queued sale respects a driver and a freshly occupied final bay, never assigns the same curb twice', async () => {
  const { data, a, b, locks } = await twoTabs(garageSeed());
  garages(a);
  garages(b);
  const v = { id: nextCar.id };
  a.r.vehicles.set(v.id, v);
  const before = new Map(data);
  locks.pause();
  const pending = sell(a);
  v.driver = 'me';
  locks.resume();
  assert.equal((await pending).ok, false);
  assert.deepEqual(data, before);
  assert.deepEqual(a.effects, []);
  v.driver = null;
  locks.pause();
  const purchase = b.purchaseVehicle('car', { deliverTo: second.id });
  const sale = sell(a);
  locks.resume();
  const order = await purchase;
  assert.equal(order.ok, true);
  assert.equal((await sale).paid, 700);
  const page = await open(data);
  assert.equal(page.wallet.cash, 5700 - order.total);
  const garage = page.cars.list().filter(c => c.status === 'garage');
  assert.deepEqual(garage.map(c => [c.id, c.home, c.bay]), [[order.vehicle.id, second.id, 0]]);
  assert.equal(page.cars.get(firstCar.id).status, 'street');
  assert.equal(page.cars.get(nextCar.id).via, 'mechanic');
  assert.ok(page.cars.list().every(c => c.home !== home.id));
});

test('a queued dirty pose cannot put a relocated car back outside the sold garage', async () => {
  const { data, locks, a } = await twoTabs(garageSeed());
  garages(a);
  a.r.vehicles.set(firstCar.id, { id: firstCar.id, kind: 'car', x: -1.8, z: -3, heading: 0, health: VEHICLES.car.health });
  locks.pause();
  const sale = sell(a), flush = a.flush(true);
  assert.equal(locks.waiting, 2);
  locks.resume();
  assert.equal((await sale).paid, 700);
  assert.equal(await flush, false);
  checkSold(await open(data));
});

test('retirement immediately after garage commit suppresses effects without stranding cars or paying twice', async () => {
  const data = garageSeed();
  data.set(CODE_KEY, 'same-slot');
  const old = garages(await open(data, null, work => {
    const result = work();
    data.set(GENERATION, JSON.stringify({ revision: 1, account: 0 }));
    return Promise.resolve(result);
  }));
  assert.equal((await sell(old)).ok, false);
  assert.deepEqual(old.effects, []);
  const before = new Map(data);
  assert.equal(await old.cars.syncBays([]), false);
  assert.equal(await old.cars.update(firstCar.id, { colour: 3 }), false);
  assert.deepEqual(data, before);
  for (let reopen = 0; reopen < 2; reopen++) {
    const page = await open(data);
    checkSold(page);
    assert.equal((await sell(page)).ok, false);
  }
});

test('a failed or blocked vehicle read is never evidence of an empty garage', async () => {
  for (const fault of ['throw', 'marker']) {
    const data = garageSeed([firstCar, nextCar]), before = new Map(data);
    const life = garages(await open(data)), storage = life.cars.storage;
    const state = life.cars.state;
    let hit;
    if (fault === 'throw') hit = failOnce(storage, VEHICLES_KEY, 'read');
    else {
      const get = storage.getItem;
      let checks = 0;
      storage.getItem = key => key === TRANSACTION && ++checks === 2 ? 'busy' : get(key);
      hit = () => assert.ok(checks >= 2);
    }
    assert.equal(await life.syncShop(), false);
    hit();
    assert.equal(life.cars.state, state);
    assert.deepEqual(data, before);
    assert.deepEqual(life.effects, []);
    assert.ok(!life.bayKey);
    assert.equal(await life.syncShop(), false, 'verified no-op');
    assert.ok(life.bayKey);
    assert.deepEqual(data, before);
    assert.equal(await life.cars.update(nextCar.id, { colour: 42 }), true);
    assert.equal((await open(data)).cars.personal.id, firstCar.id);
  }
});

test('malformed, duplicate or lossy records refuse migration, sale, purchase and save without replacement', async () => {
  for (const raw of ['{', 'null', '{}', '{"cars":{}}', fleet([firstCar, firstCar]),
    fleet([firstCar, { ...nextCar, condition: -1 }]), fleet([firstCar, { ...nextCar, id: 'bad' }])]) {
    const data = garageSeed(), life = garages(await open(data));
    data.set(VEHICLES_KEY, raw);
    const before = new Map(data);
    assert.equal(await life.cars.syncBays([], new Set()), false);
    assert.equal(await life.cars.save(), false);
    assert.equal((await order(life)).ok, false);
    assert.equal((await sell(life)).ok, false);
    assert.deepEqual(data, before);
    assert.deepEqual(life.effects, []);
    data.set(VEHICLES_KEY, fleet([firstCar, nextCar]));
    assert.equal(await life.cars.update(firstCar.id, { colour: 7 }), true);
  }
  const data = seed(), life = await open(data);
  assert.equal(await life.cars.syncBays([], new Set()), true, 'verified absence permits initialization');
  assert.deepEqual(JSON.parse(data.get(VEHICLES_KEY)), JSON.parse(fleet([])));
});

test('flush and a dealer purchase serialize even at the final vehicle setItem, and stale snapshots cannot replace either', async () => {
  const { data, locks, a, b } = await twoTabs(garageSeed([parked]));
  const stale = await open(data, null, undefined, locks);
  const storage = a.wallet.storage, set = storage.setItem;
  const v = { id: parked.id, x: 25, z: 10, heading: 1, health: VEHICLES.car.health, kind: 'car' };
  a.r.vehicles.set(v.id, v);
  let purchase, waiting;
  storage.setItem = (key, value) => {
    if (key === VEHICLES_KEY && !purchase) {
      purchase = order(b);
      waiting = locks.waiting;
    }
    set(key, value);
  };
  a.dirty = true;
  assert.equal(await a.flush(), true);
  assert.equal(waiting, 1);
  const result = await purchase;
  assert.equal(result.ok, true);
  const before = new Map(data);
  assert.equal(await stale.cars.save(), false);
  assert.equal(await stale.cars.update(parked.id, { colour: 3 }), false);
  assert.deepEqual(data, before);
  const page = await open(data);
  assert.equal(page.wallet.cash, 5000 - result.total);
  assert.equal(page.cars.get(result.vehicle.id).status, 'delivering');
  assert.deepEqual(page.cars.get(parked.id).pos, [25, 10]);
  v.x = 33;
  const hit = failOnce(storage, VEHICLES_KEY, 'drop');
  assert.equal(await a.flush(true), false);
  hit();
  assert.equal(a.dirty, true);
  assert.deepEqual(data, before);
  assert.equal(await a.flush(), true);
  assert.deepEqual((await open(data)).cars.get(parked.id).pos, [33, 10]);
  assert.ok((await open(data)).cars.get(result.vehicle.id));
});

// The two pages share flat terrain and storage, but never car objects.
let garageWorld;
function liveCar(life, id) {
  garageWorld ??= makeWorld({ height: () => 0 });
  life.world = life.r.world = garageWorld;
  life.r.addVehicle = Roam.prototype.addVehicle;
  life.spawn = HomeLife.prototype.spawn;
  return life.spawn(life.cars.get(id));
}

// Run Roam's synchronous seat transitions and HomeLife's real listeners.
// Only the driving controls and the avatar's walk out of the seat are stubs.
function boarding(life) {
  return Object.assign(life.r, {
    homes: life, player: newPlayer(), time: 0, game: {}, cam: {}, driveLean: {}, avatar: {},
    enterVehicle: Roam.prototype.enterVehicle, exitVehicle: Roam.prototype.exitVehicle,
    supportsDriveView: () => true, chassis: { reset() {} }, driftChain: { cancel() {} }, drivePlay: { reset() {} },
    leaveSeat() {
      const v = this.vehicles.get(this.player.vehicleId);
      v.driver = null;
      return v;
    },
    syncFromAvatar() {},
    emit(event, detail) {
      if (event === 'enter') life.onEnter(detail);
      if (event === 'exit') this.exitSave = life.onExit(detail);
    },
  });
}

for (const action of ['impound', 'sale']) {
  const events = ['street exit', 'garage exit', 'wreck', 'disappearance'];
  if (action === 'sale') events.push('mechanic request', 'tow');
  for (const event of events) test(action + ' survives a personal-car refresh and stale ' + event, async () => {
    const { a, b, data } = await twoTabs(garageSeed([firstCar, parked]));
    garages(a);
    garages(b);
    const wallet = data.get(WALLET_KEY);
    const x = liveCar(a, firstCar.id), idle = liveCar(b, firstCar.id);
    assert.notEqual(x, idle);
    x.driver = 'me';
    a.onEnter({ vehicleId: x.id });
    x.x = 18;
    x.z = 12;
    a.track();
    const observed = a.live.get(x.id).record;
    if (action === 'impound') {
      assert.equal((await b.impoundVehicle(idle.id)).ok, true);
      assert.equal(data.get(WALLET_KEY), wallet);
    } else assert.equal((await sell(b)).paid, 700);
    const settled = data.get(WALLET_KEY), moved = structuredClone(b.cars.get(x.id));
    assert.equal(moved.status, action === 'impound' ? 'impounded' : 'garage');
    assert.equal(moved.home, action === 'impound' ? null : second.id);
    assert.equal(await a.setPersonalVehicle(parked.id), true);
    assert.deepEqual(a.cars.get(x.id), moved, 'the fleet has refreshed');
    assert.equal(a.live.get(x.id).record, observed, 'the car in the world has not');
    await a.track();
    assert.equal(a.r.vehicles.get(x.id), x, 'never remove the active driver');
    const before = new Map(data);
    a.effects.length = 0;
    a.town.lastDriven = x.id;
    a.r.target = { kind: 'vehicle', target: { id: x.id } };
    x.driver = null;
    if (event === 'mechanic request') assert.equal((await a.requestDelivery(x.id)).ok, false);
    else if (event === 'tow') assert.equal((await a.impoundVehicle(x.id)).ok, false);
    else if (event === 'wreck' || event === 'disappearance') {
      if (event === 'wreck') x.wrecked = true;
      else a.r.vehicles.delete(x.id);
      await a.track();
    } else {
      if (event === 'garage exit') { x.x = 40; x.z = -3; }
      await a.onExit({ vehicleId: x.id });
    }
    assert.deepEqual(data, before);
    assert.deepEqual(a.effects, []);
    assert.notEqual(a.r.vehicles.get(x.id), x);
    assert.equal(a.town.lastDriven, null);
    assert.equal(a.r.target, null);
    if (action === 'impound') {
      assert.equal(a.r.vehicles.has(x.id), false);
      assert.equal(a.live.has(x.id), false);
      assert.equal(a.worldIds.has(x.id), false);
      assert.equal(a.byWorld.has(x.id), false);
      assert.deepEqual(a.vehiclePos(a.cars.get(x.id)), IMPOUND_LOT.pos);
      if (event === 'street exit') {
        assert.equal(Roam.prototype.enterVehicle.call(a.r, { id: x.id }), false);
        assert.equal(a.r.player.mode, 'foot');
      }
    } else {
      assert.deepEqual(a.live.get(x.id).record, moved);
      assert.deepEqual(a.vehiclePos(moved), a.garagePose(moved).slice(0, 2));
      assert.equal(a.r.vehicles.size, 1);
    }
    for (let restart = 0; restart < 2; restart++) {
      const page = await open(data);
      assert.deepEqual(page.cars.get(x.id), moved);
      assert.equal(page.cars.personal.id, parked.id);
      assert.equal(page.wallet.cash, action === 'impound' ? 5000 : 5700);
      assert.equal(data.get(WALLET_KEY), settled);
    }
  });
}

for (const action of ['impound', 'sale']) test('no re-entry while a driver exit waits on ' + action, async () => {
  const { a, b, data, locks } = await twoTabs(garageSeed([firstCar, parked]));
  const r = boarding(garages(a));
  garages(b);
  const x = liveCar(a, firstCar.id), y = liveCar(a, parked.id);
  assert.equal(r.enterVehicle({ id: x.id }), true);
  x.x = 21;
  x.z = 10;
  // A sale is already visible in the fleet. The tow is ahead of the exit
  // in the queue but still invisible even to a fresh synchronous read.
  if (action === 'sale') {
    assert.equal((await sell(b)).paid, 700);
    assert.equal(await a.setPersonalVehicle(y.id), true);
  }
  const before = new Map(data);
  locks.pause();
  const tow = action === 'impound' && b.impoundVehicle(x.id);
  assert.equal(r.exitVehicle(), true);
  const queued = action === 'impound' ? 2 : 1;
  assert.equal(locks.waiting, queued);
  for (let click = 0; click < 2; click++) {
    assert.equal(r.enterVehicle({ id: x.id }), false);
    assert.equal(r.player.mode, 'foot');
    assert.equal(r.player.vehicleId, null);
    assert.equal(x.driver, null);
    assert.equal(r.vehicles.get(x.id), x);
    assert.equal(locks.waiting, queued);
  }
  assert.equal(r.enterVehicle({ id: y.id }), true);
  assert.deepEqual(data, before);
  locks.resume();
  if (tow) assert.equal((await tow).ok, true);
  await r.exitSave;
  assert.equal(r.player.vehicleId, y.id);
  assert.equal(y.driver, 'me');
  assert.notEqual(r.vehicles.get(x.id), x);
  if (tow) assert.equal(r.vehicles.has(x.id), false);
  else assert.deepEqual(a.vehiclePos(a.cars.get(x.id)), a.garagePose(a.cars.get(x.id)).slice(0, 2));
  assert.equal(data.get(WALLET_KEY), before.get(WALLET_KEY));
});

test('entry detects an unseen impound without an exit and leaves ordinary cars usable', async () => {
  const { a, b, locks, data } = await twoTabs(garageSeed([firstCar, parked]));
  const r = boarding(garages(a));
  garages(b);
  const x = liveCar(a, firstCar.id);
  assert.equal((await b.impoundVehicle(x.id)).ok, true);
  const before = new Map(data);
  locks.pause();
  assert.equal(r.enterVehicle({ id: x.id }), false);
  assert.equal(r.enterVehicle({ id: x.id }), false);
  assert.equal(locks.waiting, 1);
  const other = r.addVehicle(newVehicle('car', [20, 10], 0, { id: 'park:9' }));
  assert.equal(r.enterVehicle({ id: other.id }), true);
  assert.equal(r.exitVehicle(), true);
  assert.equal(r.player.mode, 'foot');
  assert.equal(other.driver, null);
  assert.equal(locks.waiting, 1);
  locks.resume();
  await locks.request(WALLET_KEY, () => {});
  assert.equal(r.vehicles.has(x.id), false);
  assert.equal(r.vehicles.get(other.id), other);
  assert.deepEqual(data, before);
});

test('a dropped exit save and failed boarding read both allow a later retry on the same car', async () => {
  const { a, data } = await twoTabs(garageSeed([firstCar, parked]));
  const r = boarding(garages(a)), x = liveCar(a, firstCar.id);
  const before = new Map(data);
  assert.equal(r.enterVehicle({ id: x.id }), true);
  x.x = 23;
  x.z = 12;
  const dropped = failOnce(a.cars.storage, VEHICLES_KEY, 'drop');
  assert.equal(r.exitVehicle(), true);
  await r.exitSave;
  dropped();
  const failed = failOnce(a.cars.storage, VEHICLES_KEY, 'read');
  assert.equal(r.enterVehicle({ id: x.id }), false);
  failed();
  assert.equal(r.player.mode, 'foot');
  assert.equal(x.driver, null);
  assert.equal(r.vehicles.get(x.id), x);
  assert.deepEqual(data, before);
  assert.equal(r.enterVehicle({ id: x.id }), true);
  assert.equal(r.exitVehicle(), true);
  await r.exitSave;
  assert.deepEqual((await open(data)).cars.get(x.id).pos, [23, 12]);
  assert.equal(data.get(WALLET_KEY), before.get(WALLET_KEY));
  assert.equal(r.enterVehicle({ id: x.id }), true);
});

test('room admission takes precedence over a pending solo check', async () => {
  const { a, locks, data } = await twoTabs(garageSeed([firstCar, parked]));
  const r = boarding(garages(a)), x = liveCar(a, firstCar.id);
  assert.equal(r.enterVehicle({ id: x.id }), true);
  x.x = 22;
  x.z = 11;
  locks.pause();
  assert.equal(r.exitVehicle(), true);
  assert.equal(r.enterVehicle({ id: x.id }), false);
  r.net = { session: null, online: false };
  assert.equal(r.enterVehicle({ id: x.id }), true);
  const before = new Map(data);
  locks.resume();
  await r.exitSave;
  assert.equal(r.vehicles.get(x.id), x);
  assert.equal(x.driver, 'me');
  assert.deepEqual(data, before);
});

test('an exit detects an unseen impound, but a transient read failure leaves the car intact for retry', async () => {
  for (const refresh of [true, false]) {
    const { a, b, data } = await twoTabs(garageSeed([firstCar, parked]));
    garages(a);
    garages(b);
    const v = liveCar(a, firstCar.id);
    v.x = 21;
    v.z = 9;
    assert.equal((await b.impoundVehicle(v.id)).ok, true);
    if (refresh) assert.equal(await a.setPersonalVehicle(parked.id), true);
    const before = new Map(data), live = a.live.get(v.id);
    const hit = failOnce(a.cars.storage, VEHICLES_KEY, 'read');
    await a.onExit({ vehicleId: v.id });
    hit();
    assert.equal(a.r.vehicles.get(v.id), v);
    assert.equal(a.live.get(v.id), live);
    assert.equal(a.byWorld.get(v.id), v.id);
    assert.deepEqual(data, before);
    if (refresh) await a.track();
    else await a.flush(true);
    assert.equal(a.r.vehicles.has(v.id), false);
    assert.deepEqual(a.vehiclePos(a.cars.get(v.id)), IMPOUND_LOT.pos);
    assert.deepEqual(data, before);
  }
});

test('a sale relocation waits for a verified home read before replacing the idle car', async () => {
  const { a, b, data } = await twoTabs(garageSeed([firstCar, parked]));
  garages(a);
  garages(b);
  const old = liveCar(a, firstCar.id);
  old.x = 19;
  assert.equal((await sell(b)).paid, 700);
  assert.equal(await a.setPersonalVehicle(parked.id), true);
  const before = new Map(data), live = a.live.get(old.id);
  const hit = failOnce(a.store.storage, HOMES_KEY, 'read');
  await a.onExit({ vehicleId: old.id });
  hit();
  assert.equal(a.r.vehicles.get(old.id), old);
  assert.equal(a.live.get(old.id), live);
  assert.deepEqual(data, before);
  await a.track();
  const moved = a.cars.get(old.id);
  assert.equal(moved.home, second.id);
  assert.notEqual(a.r.vehicles.get(old.id), old);
  assert.deepEqual(a.live.get(old.id).record, moved);
  assert.deepEqual(a.vehiclePos(moved), a.garagePose(moved).slice(0, 2));
  assert.deepEqual(data, before);
});

test('a pending stale exit cannot retire an occupant, replacement object or room-controlled car', async () => {
  for (const change of [
    (a, v) => { v.driver = 'me'; },
    (a, v) => { v.driver = 'p2'; },
    (a, v) => { a.r.player = { mode: 'vehicle', seat: 1, vehicleId: v.id }; },
    (a, v) => { v.foreignOwner = 'p2'; },
    (a, v) => { v.ghostOf = 'p2'; },
    (a, v) => { v.remote = true; },
    (a, v) => { a.r.vehicles.set(v.id, { ...v }); },
    a => { a.r.systems = { authority: 'client' }; },
    a => { a.r.net = { session: null, online: false }; },
    a => { a.r.net = { session: { me: 'p1' }, reconnecting: true }; },
  ]) {
    const { a, b, data, locks } = await twoTabs(garageSeed([firstCar, parked]));
    garages(a);
    garages(b);
    const v = liveCar(a, firstCar.id);
    v.x = 22;
    assert.equal((await b.impoundVehicle(v.id)).ok, true);
    assert.equal(await a.setPersonalVehicle(parked.id), true);
    const before = new Map(data), live = a.live.get(v.id);
    locks.pause();
    const waiting = a.onExit({ vehicleId: v.id });
    assert.equal(locks.waiting, 1);
    change(a, v);
    const occupant = a.r.vehicles.get(v.id);
    locks.resume();
    await waiting;
    await a.track();
    assert.equal(a.r.vehicles.get(v.id), occupant);
    assert.equal(a.live.get(v.id), live);
    assert.equal(a.worldIds.get(v.id), v.id);
    assert.deepEqual(data, before);
  }
});

test('a queued stale exit sees a newly recovered car, and a fresh driver can save the same licence', async () => {
  const { a, b, data, locks } = await twoTabs(garageSeed([firstCar, parked]));
  const r = boarding(garages(a));
  garages(b);
  const old = liveCar(a, firstCar.id);
  old.x = 19;
  assert.equal((await b.impoundVehicle(old.id)).ok, true);
  assert.equal(await a.setPersonalVehicle(parked.id), true);
  locks.pause();
  const recovery = b.recoverVehicle(old.id);
  const stale = a.onExit({ vehicleId: old.id });
  assert.equal(locks.waiting, 2);
  locks.resume();
  assert.equal((await recovery).ok, true);
  await stale;
  const current = a.r.vehicles.get(old.id);
  assert.ok(current && current !== old);
  assert.equal(current.licence, old.id);
  assert.equal(a.cars.get(old.id).status, 'garage');
  assert.equal(a.r.vehicles.size, 1);
  const wallet = data.get(WALLET_KEY);
  assert.equal(r.enterVehicle({ id: current.id }), true);
  current.x = 28;
  current.z = 11;
  a.track();
  assert.equal(await a.flush(), true);
  for (let restart = 0; restart < 2; restart++) {
    const page = await open(data);
    assert.equal(page.cars.get(old.id).status, 'driving');
    assert.deepEqual(page.cars.get(old.id).pos, [28, 11]);
    assert.equal(page.wallet.cash, 4955);
    assert.equal(data.get(WALLET_KEY), wallet);
  }
});

test('a truck cannot write its old curb drop after a sale detaches the delivery and the fleet refreshes', async () => {
  const { a, b, data } = await twoTabs(garageSeed([delivery, parked]));
  garages(a);
  garages(b);
  const record = a.cars.get(delivery.id);
  a.scene = { car: record.id, record, drop: record.drop };
  assert.equal((await sell(b)).paid, 700);
  assert.equal(await a.setPersonalVehicle(parked.id), true);
  const before = new Map(data);
  a.effects.length = 0;
  assert.equal(await a.arrive(record.id, record.drop), false);
  assert.deepEqual(a.effects, []);
  assert.deepEqual(data, before);
  for (let restart = 0; restart < 2; restart++) {
    const page = await open(data);
    assert.deepEqual(page.cars.get(record.id), { ...record, home: null, drop: null });
    assert.equal(page.wallet.cash, 5700);
  }
});

for (const place of ['first', 'last']) test('a stale ' + place + ' car does not prevent two independent driver flushes or a later exit', async () => {
  const cars = place === 'first' ? [firstCar, parked] : [parked, firstCar];
  const { a, b, data } = await twoTabs(garageSeed(cars));
  garages(a);
  garages(b);
  const wallet = data.get(WALLET_KEY);
  const x = liveCar(a, firstCar.id), y = liveCar(a, parked.id);
  const observed = a.live.get(x.id).record;
  const other = liveCar(b, x.id);
  other.x = 27;
  other.z = 11;
  b.track();
  assert.equal(await b.flush(), true);
  // The bay pose can have a heading of -0. Other tabs see the complete
  // JSON record, where that heading is 0, even before A writes anything.
  const moved = JSON.parse(data.get(VEHICLES_KEY)).cars.find(car => car.id === x.id);
  assert.deepEqual(moved, JSON.parse(JSON.stringify(b.cars.get(x.id))));
  assert.deepEqual(moved.pos, [27, 11]);
  y.driver = 'me';
  a.onEnter({ vehicleId: y.id });
  for (const position of [[60, 10], [54, 13]]) {
    [y.x, y.z] = position;
    a.track();
    if (position[0] === 60) {
      const before = new Map(data), prior = a.live.get(y.id).record;
      const hit = failOnce(a.cars.storage, VEHICLES_KEY, 'drop');
      assert.equal(await a.flush(), false);
      hit();
      assert.equal(a.dirty, true);
      assert.equal(a.live.get(y.id).record, prior);
      assert.equal(a.live.get(x.id).record, observed);
      assert.equal(a.r.vehicles.get(x.id), x, 'a failed write cannot retire even the stale car');
      assert.deepEqual(data, before);
    }
    assert.equal(await a.flush(), true);
    assert.equal(a.dirty, false);
    assert.notEqual(a.r.vehicles.get(x.id), x);
    assert.deepEqual(a.live.get(x.id).record, moved);
    assert.deepEqual(a.vehiclePos(moved), moved.pos);
    assert.deepEqual(a.live.get(y.id).record.pos, position);
    const page = await open(data);
    assert.deepEqual(page.cars.get(x.id), moved);
    assert.deepEqual(page.cars.get(y.id).pos, position);
    assert.equal(page.cars.get(y.id).status, 'driving');
    assert.equal(data.get(WALLET_KEY), wallet);
  }
  y.driver = null;
  y.z = 16;
  await a.onExit({ vehicleId: y.id });
  for (let restart = 0; restart < 2; restart++) {
    const page = await open(data);
    assert.deepEqual(page.cars.get(x.id), moved);
    assert.deepEqual(page.cars.get(y.id).pos, [54, 16]);
    assert.equal(page.cars.get(y.id).status, 'street');
    assert.equal(data.get(WALLET_KEY), wallet);
  }
});

const workshopCar = garageCar('workshop', { status: 'shop', home: null, slot: 0, price: 205, colour: 456 });
function workshopSeed() {
  const data = garageSeed([workshopCar, parked]), wallet = JSON.parse(data.get(WALLET_KEY));
  wallet.town.bays = [{ id: workshopCar.id, kind: 'car', colour: 456, condition: 100, tune: true }, null, null, null];
  return data.set(WALLET_KEY, JSON.stringify(wallet));
}
function issue(life) {
  garages(life);
  life.town = Object.assign(Object.create(TownLife.prototype), {
    r: life.r, wallet: life.wallet, issued: new Map(), stock: new Map(),
  });
  const bay = life.town.state.bays[0];
  const v = newVehicle(bay.kind, [-1.8, -3], 0, { id: life.town.privateId(0), colour: bay.colour });
  life.town.applyCar(v, bay);
  v.moved = true;
  life.town.issued.set(0, v);
  life.town.lastDriven = v.id;
  life.r.vehicles.set(v.id, v);
  return v;
}
const convert = (page, v) => page.keepAtHome(v, page.byId.get(home.id), null);

// The two clients share only the same position, exit and entity messages the
// room uses. In particular the host never sees the peer's workshop record.
function garageClient(life, seat, v) {
  const { r, town } = life, handlers = new Map();
  Object.assign(r, {
    time: 0, world: makeWorld({ height: () => 0 }), on() {},
    systems: { setAuthority() {}, traffic: { applySnapshot() {} }, peds: { applySnapshot() {} } },
    setPlayerId(id) { town.changeSeat(id); },
    addVehicle(car) { this.vehicles.set(car.id, car); },
    wire() {
      const driving = this.player.mode === 'vehicle';
      return packPlayer({ ...v, mode: MODES.indexOf(this.player.mode), anim: driving ? 'sit' : 'idle',
        vehicleId: driving ? v.id : null, seat: driving ? 0 : null, health: 100, protected: true });
    },
    vehicleWire: () => [v.id, v.kind, v.x, v.y, v.z, v.heading, v.pitch, v.roll, v.speed, v.steer, v.health],
  });
  const net = new RoamNet(r, { bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 } });
  const attach = () => net.attach({
    me: seat, host: 'p1', players: [{ id: 'p1' }, { id: 'p2' }],
    on(type, fn) {
      if (!handlers.has(type)) handlers.set(type, new Set());
      handlers.get(type).add(fn);
      return () => handlers.get(type).delete(fn);
    },
    send() {}, sendPosNow() {},
  });
  return { net, attach, receive(type, message) {
    for (const handler of handlers.get(type) ?? []) handler(structuredClone(message));
  } };
}

test('a peer exiting a workshop car in a home garage leaves one playable car on the host and peer', async () => {
  const data = workshopSeed(), before = new Map(data), life = await open(data);
  const v = issue(life), { r, town } = life;
  const authority = garages(await open(seed()));
  authority.town = Object.assign(Object.create(TownLife.prototype), {
    r: authority.r, wallet: authority.wallet, issued: new Map(),
  });
  const host = garageClient(authority, 'p1'), peer = garageClient(life, 'p2', v);
  host.attach();
  peer.attach();
  assert.equal(host.net.isHost, true);
  assert.equal(peer.net.isHost, false);
  const id = 'garage:p2:0', sent = [], notices = [];
  assert.equal(v.id, id);
  assert.equal(life.siteHomeAt(v.x, v.z).id, home.id);
  peer.net.session.sendPosNow = p => {
    sent.push('pos');
    host.receive('pos', { from: peer.net.me, p });
  };
  peer.net.session.sendLive = (type, message) => {
    sent.push(message.k);
    host.receive(type, { ...message, from: peer.net.me });
    return true;
  };
  const drive = () => {
    r.player.mode = 'vehicle';
    v.driver = 'me';
    peer.net.onEnter({ vehicleId: id });
  };
  drive();
  const remote = authority.r.vehicles.get(id);
  assert.equal(remote.driver, 'p2');
  const lock = life.wallet.lock;
  let requests = 0;
  life.wallet.lock = work => { requests++; return lock(work); };
  life.hud.showNotice = message => notices.push(message);
  r.player.mode = 'foot';
  v.driver = null;
  const exit = life.onExit({ vehicleId: id });
  peer.net.onExit({ vehicleId: id });
  await exit;
  assert.equal(requests, 0);
  assert.match(notices.at(-1), /only offline/);
  assert.deepEqual(life.effects, []);
  assert.deepEqual(sent, ['pos', 'exit', 'pos']);
  assert.equal(remote.driver, null);
  assert.equal(town.lastDriven, id);
  assert.equal(town.issued.get(0), v);
  assert.equal(town.state.bays[0].id, workshopCar.id);
  assert.equal(life.cars.get(workshopCar.id).status, 'shop');
  assert.equal(life.worldIds.size, 0);
  assert.equal(life.byWorld.size, 0);
  assert.equal(life.live.size, 0);
  const mv = host.net.movedList();
  assert.deepEqual(mv.map(row => row[0]), [id]);
  peer.receive('ent', { from: 'p1', e: { t: 10, mv } });
  peer.net.applyEnt(peer.net.pendingEnt);
  assert.equal(r.vehicles.get(id), v);
  drive();
  assert.equal(authority.r.vehicles.get(id), remote);
  assert.equal(remote.driver, 'p2');
  assert.equal(authority.r.vehicles.size, 1);
  assert.equal(r.vehicles.size, 1);
  assert.deepEqual(data, before);
});

test('admission, host play, reconnects and joining while parked all refuse a home transfer', async () => {
  for (const phase of ['pending', 'host', 'reconnecting', 'joining', 'queued admission']) {
    const data = workshopSeed(), before = new Map(data), locks = walletQueue();
    const life = await open(data, null, undefined, locks), v = issue(life);
    const notices = [];
    life.hud.showNotice = text => notices.push(text);
    const queued = phase === 'joining' || phase === 'queued admission';
    locks.pause();
    const action = queued && convert(life, v);
    const room = garageClient(life, 'p1', v);
    if (phase !== 'pending' && phase !== 'queued admission') room.attach();
    if (phase === 'reconnecting') room.receive('reconnecting', {});
    const result = action || convert(life, v);
    assert.equal(locks.waiting, queued ? 1 : 0);
    locks.resume();
    await result;
    assert.match(notices.at(-1), /only offline/);
    assert.deepEqual(life.effects, []);
    assert.equal(life.town.issued.get(0), v);
    assert.equal(life.r.vehicles.get('garage:p1:0'), v);
    assert.equal(life.wallet.town.bays[0].id, workshopCar.id);
    assert.equal(life.cars.get(workshopCar.id).status, 'shop');
    assert.deepEqual(data, before);
  }
});

test('an existing home car can still park in a room without replacing its shared id', async () => {
  const data = garageSeed([parked]), life = garages(await open(data));
  life.r.net = { session: { me: 'p2' }, me: 'p2', online: true };
  const car = life.cars.get(parked.id), alias = life.wantId(car);
  assert.match(alias, /^park:/);
  const v = newVehicle(car.kind, [-1.8, -3], 0, { id: alias, colour: car.colour });
  life.dress(v, car);
  life.setWorld(car.id, alias);
  life.r.vehicles.set(alias, v);
  const wallet = data.get(WALLET_KEY);
  await life.onExit({ vehicleId: alias });
  assert.equal(life.veh(car), v);
  assert.equal(v.id, alias);
  assert.equal(life.r.vehicles.size, 1);
  assert.equal(data.get(WALLET_KEY), wallet);
  const saved = (await open(data)).cars.get(car.id);
  assert.deepEqual([saved.status, saved.home, saved.bay], ['garage', home.id, 0]);
});

test('a checked-out bike uses its issued park id, never the ordinary stock path', async () => {
  const data = workshopSeed(), wallet = JSON.parse(data.get(WALLET_KEY));
  wallet.town.bays[0].kind = 'bicycle';
  data.set(WALLET_KEY, JSON.stringify(wallet));
  data.set(VEHICLES_KEY, fleet([{ ...workshopCar, kind: 'bicycle', model: 'bicycle' }]));
  const before = new Map(data), life = await open(data), v = issue(life);
  const old = v.id;
  assert.match(old, /^park:/);
  life.r.net = { session: null, reconnecting: true };
  await life.onExit({ vehicleId: old });
  assert.equal(life.town.issued.get(0), v);
  assert.deepEqual(data, before);
  life.r.net = null;
  await life.onExit({ vehicleId: old });
  assert.equal(life.town.issued.size, 0);
  assert.equal(life.r.vehicles.get(workshopCar.id), v);
  const page = await open(data);
  assert.equal(page.wallet.town.bays[0], null);
  assert.equal(page.cars.get(workshopCar.id).home, home.id);
});

test('home transfer requires the same solo issuance and parked identity before and inside the lock', async () => {
  for (const change of [
    (life, v) => { v.driver = 'me'; },
    (life, v) => { v.remote = true; },
    (life, v) => { v.foreignOwner = 'p2'; },
    (life, v) => { v.ghostOf = 'p2'; },
    (life, v) => { v.trimId = 'dealer:different'; },
    (life, v) => { v.licence = 'dealer:different'; },
    (life, v) => { v.x = 12; },
    (life, v) => { v.speed = 6; },
    (life, v) => { v.kind = 'suv'; },
    (life, v) => { life.r.vehicles.set(v.id, { ...v }); },
    (life, v) => { life.town.issued.set(0, { ...v }); },
    life => life.town.issued.clear(),
    life => { life.town.lastDriven = null; },
    life => life.town.changeSeat('p2'),
  ]) for (const queued of [false, true]) {
    const data = workshopSeed(), before = new Map(data), locks = walletQueue();
    const life = await open(data, null, undefined, locks), v = issue(life);
    locks.pause();
    const pending = queued && convert(life, v);
    change(life, v);
    const world = new Map(life.r.vehicles), issued = new Map(life.town.issued);
    const result = pending || convert(life, v);
    assert.equal(locks.waiting, queued ? 1 : 0);
    locks.resume();
    await result;
    assert.deepEqual(life.effects, []);
    assert.deepEqual(life.r.vehicles, world);
    assert.deepEqual(life.town.issued, issued);
    assert.equal(life.live.size, 0);
    assert.deepEqual(data, before);
  }
});

test('solo exit converts the exact issued car after commit and before the lock hands off', async () => {
  const data = workshopSeed(), locks = walletQueue();
  const life = await open(data, null, undefined, locks), v = issue(life);
  const old = v.id, id = workshopCar.id;
  const writes = [], storage = life.wallet.storage, remove = storage.removeItem;
  storage.removeItem = key => {
    if (key === TRANSACTION) writes.push([v.id, life.town.issued.get(0) === v, life.r.vehicles.get(old) === v]);
    remove(key);
  };
  locks.pause();
  const action = life.onExit({ vehicleId: old });
  const observed = life.wallet.lock(() => ({
    id: v.id, old: life.r.vehicles.has(old), same: life.r.vehicles.get(id) === v,
    issued: life.town.issued.size, pending: data.has(TRANSACTION),
    bay: JSON.parse(data.get(WALLET_KEY)).town.bays[0],
    saved: JSON.parse(data.get(VEHICLES_KEY)).cars[0],
  }));
  v.health /= 2;
  locks.resume();
  await action;
  const { saved, ...state } = await observed;
  assert.deepEqual(writes, [[old, true, true]]);
  assert.deepEqual(state, { id, old: false, same: true, issued: 0, pending: false, bay: null });
  assert.deepEqual([saved.id, saved.status, saved.home, saved.bay, saved.condition], [id, 'garage', home.id, 0, 50]);
  assert.equal(life.r.vehicles.size, 1);
  assert.equal(life.town.lastDriven, id);
  assert.equal(life.effects.filter(effect => effect === 'toast').length, 1);
});

test('workshop release and known licence conversion share one journal and survive two restarts at every cut', async () => {
  const data = workshopSeed(), before = new Map(data), cuts = [];
  const life = await open(data, image => cuts.push(image));
  const v = issue(life), old = v.id;
  await convert(life, v);
  assert.equal(cuts.length, 4, 'marker, wallet and vehicles, marker removal');
  assert.equal(life.town.issued.size, 0);
  assert.equal(life.town.lastDriven, workshopCar.id);
  assert.equal(life.r.vehicles.has(old), false);
  assert.equal(life.r.vehicles.get(workshopCar.id), v);
  assert.equal(v.moved, false);
  assert.equal(v.engineTune, true);
  for (const image of cuts) {
    const done = !image.has(TRANSACTION);
    for (let n = 0; n < 2; n++) {
      const page = await open(image);
      assert.deepEqual(image, done ? data : before);
      assert.equal(page.wallet.cash, 5000);
      assert.deepEqual(page.cars.list().map(c => c.id), [workshopCar.id, parked.id]);
      assert.equal(page.wallet.town.bays[0]?.id ?? null, done ? null : workshopCar.id);
      const car = page.cars.get(workshopCar.id);
      assert.equal(car.price, 205);
      assert.deepEqual([car.status, car.home, car.bay, car.slot], done
        ? ['garage', home.id, 0, null] : ['shop', null, null, 0]);
    }
  }
});

test('failed workshop conversion keeps the same issued car and licence until a verified retry', async () => {
  for (const key of [VEHICLES_KEY, WALLET_KEY]) for (const mode of ['read', 'throw', 'drop']) {
    const data = workshopSeed(), before = new Map(data);
    const life = await open(data), v = issue(life), old = v.id;
    const hit = failOnce(life.wallet.storage, key, mode);
    await convert(life, v);
    hit();
    assert.deepEqual(data, before);
    assert.equal(life.town.issued.get(0), v);
    assert.equal(life.r.vehicles.get(old), v);
    assert.equal(v.id, old);
    assert.equal(v.moved, true);
    assert.equal(life.wallet.town.bays[0].id, workshopCar.id);
    assert.equal(life.cars.get(workshopCar.id).status, 'shop');
    assert.deepEqual(life.effects, []);
    await convert(life, v);
    assert.equal(v.id, workshopCar.id);
    assert.equal((await open(data)).wallet.town.bays[0], null);
    assert.equal((await open(data)).cars.get(workshopCar.id).home, home.id);
  }
});

test('stale shop sync imports the current wallet licence, and rejected writes leave an unchanged frame retryable', async () => {
  for (const [key, mode] of [[WALLET_KEY, 'read'], [VEHICLES_KEY, 'drop'], [VEHICLES_KEY, 'throw']]) {
    const { data, a, b, locks } = await twoTabs(workshopSeed());
    garages(a);
    const replacement = { ...workshopCar, id: 'dealer:changed' };
    const world = { id: replacement.id, owned: true };
    a.r.vehicles.set(replacement.id, world);
    const hit = failOnce(a.wallet.storage, key, mode);
    locks.pause();
    const replace = b.wallet.lock(() => {
      b.wallet.town.bays[0] = { ...b.wallet.town.bays[0], id: replacement.id, colour: 735 };
      return b.wallet.commit([[VEHICLES_KEY, data.get(VEHICLES_KEY), fleet([replacement, parked])]]);
    });
    const sync = a.syncShop();
    assert.equal(locks.waiting, 2);
    locks.resume();
    assert.equal(await replace, true);
    assert.equal(await sync, false);
    hit();
    assert.equal(data.get(VEHICLES_KEY), fleet([replacement, parked]));
    assert.equal(a.wallet.town.bays[0].id, workshopCar.id);
    assert.equal(a.cars.personal.id, workshopCar.id);
    assert.equal(a.r.vehicles.get(replacement.id), world);
    assert.deepEqual(a.effects, []);
    assert.ok(!a.bayKey);
    assert.equal(await a.syncShop(), true);
    assert.ok(a.bayKey);
    assert.equal(a.wallet.town.bays[0].id, replacement.id);
    assert.equal(a.r.vehicles.has(replacement.id), false);
    const page = await open(data);
    assert.deepEqual(page.cars.list().map(c => c.id), [replacement.id, parked.id]);
    assert.equal(page.cars.personal.colour, 735);
    assert.equal(page.cars.personal.parts.tune, true);
  }
});

test('exact vehicle and wallet bytes are checked again before any publication', async () => {
  for (const key of [VEHICLES_KEY, WALLET_KEY]) {
    const data = workshopSeed(), life = garages(await open(data));
    const storage = life.cars.storage, get = storage.getItem;
    const changed = data.get(key) + ' ';
    let swapped = false;
    storage.getItem = k => {
      const value = get(k);
      if (!swapped && k === key) { swapped = true; data.set(k, changed); }
      return value;
    };
    assert.equal(await life.syncShop(), false);
    assert.ok(swapped);
    assert.deepEqual(data, workshopSeed().set(key, changed));
    assert.deepEqual(life.effects, []);
    assert.ok(!life.bayKey);
    assert.equal(await life.syncShop(), true);
  }
});

test('uncoordinated pages refuse multi-record moves, while memory garage edits stay synchronous', async () => {
  const data = workshopSeed(), before = new Map(data);
  const page = await open(data, null, undefined, null);
  const v = issue(page);
  await convert(page, v);
  assert.equal(page.town.issued.get(0), v);
  assert.equal((await sell(page)).ok, false);
  assert.equal((await order(page)).ok, false);
  assert.equal(await page.syncShop(), false);
  assert.deepEqual(page.effects, []);
  assert.deepEqual(data, before);

  const guest = garages(game(null));
  assert.equal(guest.store.addOwned(home.id), true);
  assert.equal(guest.store.addOwned(second.id), true);
  assert.equal(guest.cars.add(firstCar), true);
  assert.equal(guest.cars.add(nextCar), true);
  assert.equal(guest.setPersonalVehicle(nextCar.id), true);
  assert.equal(guest.cars.update(nextCar.id, { colour: 23 }), true);
  assert.equal((await sell(guest)).paid, 700);
  assert.equal(guest.cars.get(firstCar.id).home, second.id);
  assert.equal(guest.cars.personal.colour, 23);
  assert.equal(guest.requestDelivery(nextCar.id).ok, true);
});

test('queued workshop release refuses a changed slot and a same-code replacement generation', async () => {
  for (const replaceGeneration of [false, true]) {
    const { data, a, locks } = await twoTabs(workshopSeed().set(CODE_KEY, 'same-slot'));
    const v = issue(a);
    locks.pause();
    const pending = convert(a, v);
    if (replaceGeneration) data.set(GENERATION, JSON.stringify({ account: 0, revision: 1 }));
    else {
      const wallet = JSON.parse(data.get(WALLET_KEY));
      wallet.town.bays[0].id = 'dealer:changed';
      data.set(WALLET_KEY, JSON.stringify(wallet));
    }
    const before = new Map(data);
    locks.resume();
    await pending;
    assert.deepEqual(data, before);
    assert.deepEqual(a.effects, []);
    assert.equal(a.wallet.town.bays[0].id, workshopCar.id);
    assert.equal(a.town.issued.get(0), v);
    assert.equal(a.r.vehicles.get('garage:p1:0'), v);
  }
});

test('a failed garage action leaves the live car and personal selection intact until retry', async () => {
  for (const action of ['requestDelivery', 'impoundVehicle', 'setPersonalVehicle']) {
    const data = garageSeed(), before = new Map(data), life = garages(await open(data));
    const v = { id: nextCar.id, owned: true };
    life.r.vehicles.set(v.id, v);
    const select = action === 'setPersonalVehicle';
    const hit = failOnce(life.cars.storage, VEHICLES_KEY, 'drop');
    const failed = await life[action](v.id);
    hit();
    assert.equal(select ? failed : failed.ok, false);
    assert.deepEqual(data, before);
    assert.deepEqual(life.effects, []);
    assert.equal(life.r.vehicles.get(v.id), v);
    assert.equal(life.cars.personal.id, firstCar.id);
    const retried = await life[action](v.id);
    assert.equal(select ? retried : retried.ok, true);
    assert.equal(life.r.vehicles.has(v.id), select);
    const page = await open(data);
    if (select) assert.equal(page.cars.personal.id, v.id);
    else assert.equal(page.cars.get(v.id).status, action === 'requestDelivery' ? 'delivering' : 'impounded');
  }
});
