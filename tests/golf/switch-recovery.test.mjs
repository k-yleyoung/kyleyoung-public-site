import test from 'node:test';
import assert from 'node:assert/strict';
import { createCloud, snapshot } from '../../public/golf/js/cloud-save.js';
import { CODE_KEY, GENERATION, JOURNAL, PREPARING, TRANSACTION, beginProgress,
  commitProgress, localPaymentPending, progressChanged, progressStatus, settledProgressStatus } from '../../public/golf/js/progress-session.js';
import { ArmoryGear, LEGACY_BANK_KEY, LocalWallet, WALLET_KEY, closeLegacyBank } from '../../public/golf/js/roam-economy.js';
import { HomeStore, HOMES_KEY } from '../../public/golf/js/home-store.js';
import { PhoneSystem } from '../../public/golf/js/phone-system.js';
import { newLoadout } from '../../public/golf/js/roam-combat.js';

const A = 'fixture_a', B = 'fixture_b', PHONE = 'cta.phone.v1';
const SAVE = 'cta.save.v1', PLAY = 'cta.progress.v1';
const cash = amount => JSON.stringify({ cash: amount });
const initial = () => new Map([[CODE_KEY, A], [WALLET_KEY, cash(125)], ['cta.mute', '1']]);
const noop = () => {};
const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};
async function until(condition) {
  // Web Crypto completes on the event loop. A chain of resolved promises
  // starves it before the switch can queue its wallet or gameplay lock.
  for (let i = 0; i < 1000 && !condition(); i++) await new Promise(resolve => setImmediate(resolve));
  assert.ok(condition(), 'expected a lock or request boundary');
}

// FIFO per name, shared grants can overlap, and an exclusive waiter prevents
// later admissions from cutting the line. Expiry is explicit, never timed.
function manager() {
  const held = new Set(), queue = [];
  function pump() {
    for (const entry of [...queue]) {
      const { name, shared, run, resolve, reject } = entry;
      if (queue.find(q => q.name === name) !== entry
        || [...held].some(h => h.name === name && !(shared && h.shared))) continue;
      queue.splice(queue.indexOf(entry), 1);
      held.add(entry);
      const finish = (settle, value) => { held.delete(entry); settle(value); pump(); };
      Promise.resolve().then(run).then(value => finish(resolve, value), err => finish(reject, err));
    }
  }
  return {
    request(name, options, run) {
      if (name === SAVE) assert.ok(options.signal, 'bound the wait for a frozen save holder');
      if (name === WALLET_KEY && run) assert.ok(options.signal, 'bound the wait for a frozen payment');
      return new Promise((resolve, reject) => {
        queue.push({ name, shared: options.mode === 'shared', run: run ?? options, resolve, reject });
        pump();
      });
    },
    waiting: name => queue.some(q => q.name === name),
    active: name => [...held].some(h => h.name === name),
    expire(name) {
      const entry = queue.find(q => q.name === name);
      assert.ok(entry);
      queue.splice(queue.indexOf(entry), 1);
      entry.reject(new Error('frozen'));
      pump();
    },
  };
}

function view(data) {
  return {
    getItem: key => data.get(key) ?? null, key: i => [...data.keys()][i] ?? null,
    get length() { return data.size; },
    setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key),
  };
}
async function open(data, locks, request, online = true, database) {
  const storage = view(data), calls = [];
  let stopped = 0;
  const status = await beginProgress(storage, locks, () => { stopped++; }, database);
  const cloud = createCloud({ online, request: async (code, body) => {
    calls.push({ code, values: body && JSON.parse(body) });
    return request ? request(code, body) : body ? { code: code ?? A } : { data: { [WALLET_KEY]: cash(400) } };
  } });
  return { storage, cloud, status, calls, stopped: () => stopped };
}

for (const operation of ['load', 'reset']) {
  test(operation + ' rejects a final write after network acknowledgement but before the shared lock drains', async () => {
    const data = initial(), locks = manager();
    const old = await open(data, locks), switching = await open(data, locks);
    const { cloud, storage } = switching;
    const pending = operation === 'load' ? cloud.loadCode(B, storage, noop) : cloud.newAccount(storage, noop);
    await until(() => locks.waiting(PLAY));
    assert.ok(locks.active(SAVE) && locks.active(WALLET_KEY));
    assert.ok(data.has(PREPARING));
    assert.equal(data.has(JOURNAL), false);
    if (operation === 'reset') assert.equal(switching.calls[0].values[WALLET_KEY], cash(125));
    // The writer passed its last synchronous guard before the marker was set.
    old.storage.setItem(WALLET_KEY, cash(170));
    assert.equal(progressChanged(old.storage, PREPARING), true);
    assert.deepEqual(await pending, operation === 'load' ? { ok: false, status: 'conflict' } : false);
    assert.deepEqual(data, initial().set(WALLET_KEY, cash(170)));
    assert.equal(switching.stopped(), 1);
    assert.equal(cloud.saveCode(storage), null);
    assert.equal(await cloud.push(storage), false);
  });
}

test('a frozen reader cannot authorize undo, and recovery of a lone preparation only cancels it', async () => {
  const data = initial(), locks = manager();
  const frozen = await open(data, locks), other = await open(data, locks);
  const pending = other.cloud.loadCode(B, other.storage, noop);
  await until(() => locks.waiting(PLAY));
  const crash = new Map(data);
  assert.ok(crash.has(PREPARING) && !crash.has(JOURNAL));
  locks.expire(PLAY);
  assert.equal((await pending).ok, false);
  assert.deepEqual(data, initial());
  assert.equal(other.cloud.saveStatus(other.storage), 'restart');
  assert.equal(progressStatus(frozen.storage), 'ready');
  assert.equal(await new LocalWallet(frozen.storage).awardCash(1), 1);

  crash.set(WALLET_KEY, cash(186));
  const boot = await open(crash, manager());
  assert.equal(boot.status, 'recovery');
  assert.equal(new LocalWallet(boot.storage).cash, 100);
  assert.equal(await boot.cloud.repairSave(boot.storage, noop), true);
  assert.deepEqual(crash, initial().set(WALLET_KEY, cash(186)));
  assert.deepEqual(boot.calls, []);
});

test('migration holds the wallet across credit and removal, before any preparation can start', async () => {
  const data = initial().set(LEGACY_BANK_KEY, '{"savings":50}'), locks = manager();
  const bank = await open(data, locks), other = await open(data, locks);
  const wallet = new LocalWallet(bank.storage);
  const start = deferred();
  wallet.lock = work => locks.request(WALLET_KEY, async () => { await start.promise; return work(); });
  const payment = closeLegacyBank(wallet, bank.storage);
  const switching = other.cloud.loadCode(B, other.storage, noop);
  await until(() => locks.waiting(WALLET_KEY));
  const remove = bank.storage.removeItem;
  let between;
  bank.storage.removeItem = key => {
    if (key === TRANSACTION) between = new Map(data);
    remove(key);
  };
  start.resolve();
  assert.equal(await payment, 50);
  assert.equal(JSON.parse(between.get(WALLET_KEY)).cash, 175);
  assert.ok(!between.has(LEGACY_BANK_KEY) && between.has(TRANSACTION));
  assert.ok(!between.has(PREPARING) && !between.has(JOURNAL));
  assert.equal((await switching).status, 'conflict');
  assert.equal(await closeLegacyBank(wallet, bank.storage), 0);
  assert.equal(new LocalWallet(bank.storage).cash, 175);
  assert.equal(data.get(CODE_KEY), A);
});

test('a same-key reload rejects old game writers, a queued offline reset and an old push, then exports only the survivor', async () => {
  const data = initial(), locks = manager();
  const old = await open(data, locks), other = await open(data, locks);
  const wallet = new LocalWallet(old.storage), homes = new HomeStore(old.storage);
  const phone = Object.assign(Object.create(PhoneSystem.prototype), { storage: old.storage });
  phone.load();
  phone.messages.push({ text: 'pending' });
  phone.saveSoon();
  const switching = other.cloud.loadCode(A, other.storage, noop);
  const queued = createCloud({ online: false }).newAccount(old.storage, noop);
  const push = old.cloud.push(old.storage);
  await until(() => locks.waiting(PLAY));
  assert.equal(progressChanged(old.storage, PREPARING), true);
  assert.equal((await switching).ok, true);
  assert.equal(await queued, false);
  assert.equal(await push, false);
  assert.deepEqual(old.calls, []);
  assert.equal(phone.save(), false);
  assert.equal(homes.addOwned('home:1'), false);
  assert.equal(wallet.save(), false);
  assert.equal(old.cloud.saveCode(old.storage), null);
  const survivor = await open(data, locks);
  assert.equal(await survivor.cloud.push(survivor.storage), true);
  assert.deepEqual(survivor.calls, [{ code: A, values: { [WALLET_KEY]: cash(400) } }]);
  assert.equal(data.has(PHONE) || data.has(HOMES_KEY), false);
});

test('a failed rollback blocks startup and repair checks generation metadata before writing', async () => {
  const data = initial(), locks = manager(), first = await open(data, locks);
  const write = first.storage.setItem;
  first.storage.setItem = (key, value) => {
    if (key === CODE_KEY || (key === WALLET_KEY && value === cash(125))) throw new Error('quota');
    write(key, value);
  };
  assert.equal((await first.cloud.loadCode(B, first.storage, noop)).status, 'recovery');
  assert.equal(data.get(WALLET_KEY), cash(400));
  const journal = data.get(JOURNAL);
  const boot = await open(data, locks);
  assert.equal(boot.status, 'recovery');
  assert.deepEqual(snapshot(boot.storage), {});
  assert.equal(new LocalWallet(boot.storage).cash, 100);
  assert.equal(await boot.cloud.push(boot.storage), false);
  const invalid = JSON.parse(journal);
  invalid.generation = JSON.stringify({ revision: 1, account: 9 });
  data.set(JOURNAL, JSON.stringify(invalid));
  const before = new Map(data);
  assert.equal(await boot.cloud.repairSave(boot.storage, noop), false);
  assert.deepEqual(data, before);
  data.set(JOURNAL, journal);
  assert.equal(await boot.cloud.repairSave(boot.storage, noop), true);
  assert.equal(data.has(JOURNAL), false);
  assert.deepEqual(JSON.parse(data.get(GENERATION)), { account: 0, revision: 1 });
  assert.equal(data.get(WALLET_KEY), cash(125));
  assert.equal(progressStatus(boot.storage), 'restart');
  assert.deepEqual(boot.calls, []);
});

test('first-key collision assigns once, keeps the winner live and rejects the waiting guest', async () => {
  const data = new Map([[WALLET_KEY, cash(90)]]), locks = manager();
  const first = await open(data, locks), second = await open(data, locks);
  const a = first.cloud.makeKey(first.storage), b = second.cloud.makeKey(second.storage);
  assert.deepEqual(await Promise.all([a, b]), [A, null]);
  assert.equal(second.calls.length, 0);
  assert.equal(second.cloud.saveCode(second.storage), null);
  assert.equal(await new LocalWallet(first.storage).awardCash(4), 4);
  assert.equal(new LocalWallet(second.storage).save(), false);
  assert.equal(data.get(CODE_KEY), A);
  assert.equal(data.has(GENERATION), false);
});

test('uncoordinated local play works, while shared replacement, first-key assignment and repair fail closed', async () => {
  const data = new Map(), guest = await open(data, undefined);
  assert.equal(guest.status, 'ready');
  const wallet = new LocalWallet(guest.storage);
  assert.equal(wallet.awardCash(5), 5);
  assert.equal(new LocalWallet(guest.storage).cash, 105);
  const before = new Map(data);
  assert.equal(await guest.cloud.makeKey(guest.storage), null);
  assert.equal((await guest.cloud.loadCode(B, guest.storage, noop)).status, 'unsupported');
  assert.equal(await createCloud({ online: false }).newAccount(guest.storage, noop), false);
  assert.equal(await guest.cloud.clearProgress(guest.storage, { forget: true }), 'unsupported');
  assert.equal(await guest.cloud.applySave(guest.storage, {}), 'unsupported');
  assert.deepEqual(data, before);
  data.set(PREPARING, 'draining-v2');
  assert.equal(await guest.cloud.repairSave(guest.storage, noop), false);
  assert.deepEqual(guest.calls, []);

  const rejected = await open(initial(), { request: async () => { throw new Error('denied'); } });
  assert.equal(rejected.status, 'ready', 'admit in memory without an uncoordinated writer');
  assert.equal(new LocalWallet(rejected.storage).save(), false);
  assert.equal(new LocalWallet(null).awardCash(5), 5);
  const adapter = view(initial());
  assert.equal(await createCloud({ online: false }).newAccount(adapter, noop), true);
  assert.equal(adapter.getItem(CODE_KEY), null);
});

test('a queued wallet purchase finishes before the switch and invalidates its source', async () => {
  const data = initial(), locks = manager();
  const buyer = await open(data, locks), other = await open(data, locks);
  const wallet = new LocalWallet(buyer.storage), paid = deferred();
  const purchase = wallet.spend(25, () => paid.promise);
  const loading = other.cloud.loadCode(B, other.storage, noop);
  await until(() => locks.waiting(WALLET_KEY));
  assert.equal(data.has(PREPARING), false);
  paid.resolve(true);
  assert.equal(await purchase, 'paid');
  assert.equal((await loading).status, 'conflict');
  assert.equal(new LocalWallet(buyer.storage).cash, 100);
  assert.equal(data.get(CODE_KEY), A);
});

test('wallet-only quota failures cannot turn the second debit into an in-memory success', async () => {
  const data = initial(), storage = view(data), write = storage.setItem;
  const wallet = new LocalWallet(storage);
  storage.setItem = (key, value) => {
    if (key === WALLET_KEY) throw new Error('quota');
    write(key, value);
  };
  for (let i = 0; i < 2; i++) {
    assert.equal(await wallet.spend(20), 'unavailable');
    assert.equal(wallet.storage, storage);
    assert.equal(wallet.cash, 125);
    assert.equal(new LocalWallet(storage).cash, 125);
  }
  storage.setItem = write;
  assert.equal(await wallet.spend(20), 'paid');
  assert.equal(new LocalWallet(storage).cash, 105);
});

test('same-tab erase and full site-data clear cannot revive account-zero session gear', async () => {
  const data = initial(), session = view(new Map()), locks = manager();
  const owner = await open(data, locks), gear = new ArmoryGear(session, owner.storage);
  const loadout = newLoadout();
  loadout.armor = 75;
  gear.save(loadout);
  assert.equal(JSON.parse(session.getItem('cta.armory.v1')).armor, 75);
  assert.equal(await owner.cloud.clearProgress(owner.storage, { forget: true }), undefined);
  assert.equal(data.has(CODE_KEY), false);
  assert.equal(data.get('cta.mute'), '1');
  const check = async () => {
    const next = await open(data, locks), fresh = newLoadout();
    new ArmoryGear(session, next.storage).restore(fresh);
    assert.equal(fresh.armor, 0);
    assert.deepEqual(snapshot(next.storage), {});
  };
  await check();
  data.clear();
  await check();
});

test('a suspended save holder times out before fetching or preparing any replacement', async () => {
  const data = initial(), locks = manager(), hold = deferred();
  const held = locks.request(SAVE, { signal: new AbortController().signal }, () => hold.promise);
  const page = await open(data, locks);
  const load = page.cloud.loadCode(B, page.storage, noop);
  await until(() => locks.waiting(SAVE));
  locks.expire(SAVE);
  assert.equal((await load).ok, false);
  assert.deepEqual(page.calls, []);
  assert.deepEqual(data, initial());
  assert.equal(progressStatus(page.storage), 'ready');
  hold.resolve();
  await held;
});

// Reopen from actual write boundaries. Each admission uses a new client,
// Storage facade and wallet. No state from the interrupted document survives.
async function recover(data) {
  const page = await open(data, manager());
  assert.equal(page.status, 'recovery');
  assert.deepEqual(snapshot(page.storage), {});
  assert.equal(await page.cloud.push(page.storage, { force: true }), false);
  assert.equal(await page.cloud.newAccount(page.storage, noop), false);
  assert.equal((await page.cloud.loadCode(B, page.storage, noop)).status, 'recovery');
  assert.equal(await page.cloud.clearProgress(page.storage, { forget: true }), 'recovery');
  assert.equal(await page.cloud.repairSave(page.storage, noop), true);
  assert.equal(data.has(TRANSACTION), false);
  assert.deepEqual(page.calls, []);
}

function trace(storage, data) {
  const frames = [];
  for (const method of ['setItem', 'removeItem']) {
    const write = storage[method];
    storage[method] = (...args) => { write(...args); frames.push(new Map(data)); };
  }
  return frames;
}

const bankSave = () => initial().set(LEGACY_BANK_KEY, '{"savings":50}');
async function verifyBank(data) {
  for (let i = 0; i < 2; i++) {
    const page = await open(data, manager());
    assert.equal(page.status, 'ready');
    const wallet = new LocalWallet(page.storage);
    await closeLegacyBank(wallet, page.storage);
    assert.equal(wallet.cash, 175);
    assert.equal(data.has(LEGACY_BANK_KEY), false);
    assert.equal(JSON.parse(data.get(WALLET_KEY)).cash, 175);
    assert.equal(await page.cloud.push(page.storage), true);
    const [{ values }] = page.calls;
    assert.deepEqual(Object.keys(values), [WALLET_KEY]);
    assert.equal(JSON.parse(values[WALLET_KEY]).cash, 175);
  }
}

test('every migration frame and every interrupted undo pays the old bank exactly once on disk and on upload', async () => {
  const data = bankSave(), page = await open(data, manager());
  const frames = trace(page.storage, data);
  assert.equal(await closeLegacyBank(new LocalWallet(page.storage), page.storage), 50);
  assert.equal(frames.length, 4);
  const committed = frames.pop();
  assert.equal(committed.has(TRANSACTION), false);
  await verifyBank(committed);
  const interrupted = new Map(frames.at(-1));
  const restart = await open(interrupted, manager());
  const undo = trace(restart.storage, interrupted);
  assert.equal(await restart.cloud.repairSave(restart.storage, noop), true);
  assert.deepEqual(undo.pop(), bankSave());
  for (const frame of [...frames, ...undo]) {
    await recover(frame);
    assert.deepEqual(frame, bankSave());
    await verifyBank(frame);
  }
});

for (const mode of ['silent', 'throw before', 'throw after']) {
  test('legacy bank removal ' + mode + ' preserves exactly one credit', async () => {
    const data = bankSave(), page = await open(data, manager());
    const remove = page.storage.removeItem;
    page.storage.removeItem = key => {
      if (key !== LEGACY_BANK_KEY) return remove(key);
      if (mode === 'silent') return;
      if (mode === 'throw after') remove(key);
      throw new Error('denied');
    };
    assert.equal(await closeLegacyBank(new LocalWallet(page.storage), page.storage), mode === 'throw after' ? 50 : 0);
    if (mode !== 'throw after') assert.deepEqual(data, bankSave());
    await verifyBank(data);
  });
}

const book = 'cta.portfolio.v1', holding = '{"TEST":{"shares":2,"cost":10}}';

// Stop at the last real write before marker removal. The unbound adapter
// produces the untagged v1 bytes left by the older local-only implementation.
async function beforeCommit(legacy = false) {
  const data = initial();
  const storage = legacy ? view(data) : (await open(data, manager())).storage;
  const frames = trace(storage, data);
  const wallet = new LocalWallet(storage);
  wallet.cash -= 10;
  assert.equal(await wallet.lock(() => wallet.commit([[book, null, holding]])), true);
  return frames.at(-2);
}

for (const interrupted of [false, true]) {
  test('startup and foreground wait for a ' + (interrupted ? 'crashed' : 'live') + ' payment', async () => {
    const data = initial(), locks = manager();
    const paying = await open(data, locks), visible = await open(data, locks);
    const frame = await beforeCommit(), finish = deferred();
    const payment = new LocalWallet(paying.storage).lock(async () => {
      for (const [key, value] of frame) paying.storage.setItem(key, value);
      await finish.promise;
      if (!interrupted) paying.storage.removeItem(TRANSACTION);
    });
    await until(() => data.has(TRANSACTION));
    const starting = open(data, locks);
    await until(() => locks.waiting(WALLET_KEY));
    const foreground = settledProgressStatus(visible.storage);
    assert.equal(visible.stopped(), 0);
    assert.deepEqual(snapshot(visible.storage), {});
    assert.equal(await visible.cloud.push(visible.storage), false);
    assert.deepEqual(data, frame);
    finish.resolve();
    await payment;
    const next = await starting;
    assert.equal(next.status, interrupted ? 'recovery' : 'ready');
    assert.equal(await foreground, next.status);
    if (interrupted) {
      assert.equal(await next.cloud.repairSave(next.storage, noop), true);
      assert.deepEqual(data, initial());
    } else {
      assert.equal(next.stopped(), 0);
      assert.equal(visible.stopped(), 0);
      assert.equal(await next.cloud.repairSave(next.storage, noop), false);
      assert.equal(new LocalWallet(next.storage).cash, 115);
      assert.equal(data.get(book), holding);
      assert.equal(await new LocalWallet(visible.storage).awardCash(2), 2);
      assert.equal(new LocalWallet(next.storage).cash, 117);
    }
  });
}

test('a frozen payment times out without an undo or a permanent foreground failure', async () => {
  const data = initial(), locks = manager(), page = await open(data, locks);
  const frame = await beforeCommit(), release = deferred();
  const paying = locks.request(WALLET_KEY, () => release.promise);
  for (const [key, value] of frame) data.set(key, value);
  const starting = open(data, locks);
  await until(() => locks.waiting(WALLET_KEY));
  locks.expire(WALLET_KEY);
  const other = await starting;
  assert.equal(other.status, 'busy');
  const foreground = settledProgressStatus(page.storage);
  locks.expire(WALLET_KEY);
  assert.equal(await foreground, 'busy');
  assert.equal(page.stopped(), 0);
  const retry = page.cloud.repairSave(page.storage, noop);
  await until(() => locks.waiting(WALLET_KEY));
  assert.deepEqual(data, frame);
  data.delete(TRANSACTION);
  release.resolve();
  await paying;
  assert.equal(await retry, false);
  assert.equal(await beginProgress(other.storage, locks), 'ready');
  assert.equal(await settledProgressStatus(page.storage), 'ready');
  assert.equal(new LocalWallet(other.storage).cash, 115);
  assert.equal(data.get(book), holding);
});

test('a retired page cannot repair a later payment under the same account key', async () => {
  const data = initial(), locks = manager(), old = await open(data, locks);
  const generation = '{"revision":2,"account":1}';
  data.set(GENERATION, generation);
  assert.equal(progressStatus(old.storage), 'restart');
  const later = await open(data, locks);
  const frames = trace(later.storage, data), wallet = new LocalWallet(later.storage);
  wallet.cash -= 10;
  assert.equal(await wallet.lock(() => wallet.commit([[book, null, holding]])), true);
  const crash = frames.at(-2);
  data.set(TRANSACTION, crash.get(TRANSACTION));
  assert.deepEqual(data, crash);
  assert.equal(await old.cloud.repairSave(old.storage, noop), false);
  assert.deepEqual(data, crash);
  const fresh = await open(data, locks);
  assert.equal(await fresh.cloud.repairSave(fresh.storage, noop), true);
  assert.deepEqual(data, initial().set(GENERATION, generation));
});

test('uncoordinated guests never publish competing journals, even for a one-record payment', async () => {
  const data = new Map(), a = await open(data), b = await open(data);
  const frames = trace(a.storage, data), others = trace(b.storage, data);
  const wallet = new LocalWallet(a.storage), second = new LocalWallet(b.storage);
  wallet.cash -= 10;
  second.cash -= 10;
  const read = a.storage.getItem;
  let competing;
  a.storage.getItem = key => {
    const raw = read(key);
    if (key === book && competing === undefined) competing = second.commit([[book, null, holding]]);
    return raw;
  };
  assert.equal(wallet.commit([[book, null, holding]]), false);
  assert.equal(competing, false);
  a.storage.getItem = read;
  assert.equal(commitProgress(b.storage, [[book, null, holding], [HOMES_KEY, null, '{}']]), false);
  assert.deepEqual([...frames, ...others], []);
  assert.equal(new LocalWallet(a.storage).awardCash(5), 5);
  assert.equal(second.awardCash(2), 2);
  assert.equal(frames.length, 1);
  assert.equal(others.length, 1);
  for (const [i, frame] of [frames[0], others[0]].entries()) {
    assert.deepEqual([...frame.keys()], [WALLET_KEY]);
    const fresh = await open(frame);
    assert.equal(fresh.status, 'ready');
    assert.equal(new LocalWallet(fresh.storage).cash, i ? 107 : 105);
  }
});

// Two separate document facades share only the database's readwrite queue.
// There is no persistent payload in the gate and no real browser storage.
function recoveryDatabase() {
  const queue = [];
  let paused = false, scheduled = false;
  function pump() {
    if (paused || scheduled || !queue.length) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      queue.shift().onsuccess();
      pump();
    });
  }
  return {
    pause() { paused = true; }, resume() { paused = false; pump(); }, waiting: () => queue.length,
    open() {
      const request = { result: {
        close() {},
        transaction(name, mode) {
          assert.equal(name, 'gate');
          assert.equal(mode, 'readwrite');
          return { objectStore: () => ({ get() {
            const read = {};
            queue.push(read);
            pump();
            return read;
          } }) };
        },
      } };
      queueMicrotask(() => request.onsuccess());
      return request;
    },
  };
}

test('an older interrupted guest award recovers both before and after the wallet write without Web Locks', async () => {
  const data = new Map(), storage = view(data), frames = trace(storage, data);
  const database = recoveryDatabase();
  assert.equal(await new LocalWallet(storage).awardCash(5), 5);
  assert.equal(frames.length, 3);
  const committed = frames.pop();
  assert.equal(new LocalWallet((await open(committed)).storage).cash, 105);
  for (const frame of frames) {
    const page = await open(frame, undefined, undefined, false, () => database);
    assert.equal(page.status, 'recovery');
    assert.equal(localPaymentPending(page.storage), true);
    assert.deepEqual(snapshot(page.storage), {});
    assert.equal(await page.cloud.repairSave(page.storage, noop), true);
    assert.deepEqual(frame, new Map());
    const fresh = await open(frame);
    assert.equal(fresh.status, 'ready');
    assert.equal(new LocalWallet(fresh.storage).cash, 100);
  }
});

test('two local-only reloads serialize recovery of an existing untagged payment, offline', async () => {
  const data = await beforeCommit(true), database = recoveryDatabase();
  assert.ok(data.has(TRANSACTION) && data.has(book));
  const reopen = () => open(data, undefined, undefined, false, () => database);
  const [a, b] = await Promise.all([reopen(), reopen()]);
  assert.equal(a.status, 'recovery');
  assert.equal(b.status, 'recovery');
  assert.deepEqual(snapshot(b.storage), {});
  assert.equal(new LocalWallet(a.storage).awardCash(9), 0);
  const before = new Map(data);
  database.pause();
  const one = a.cloud.repairSave(a.storage, noop), two = b.cloud.repairSave(b.storage, noop);
  await until(() => database.waiting() === 2);
  assert.deepEqual(data, before);
  database.resume();
  assert.deepEqual(await Promise.all([one, two]), [true, false]);
  assert.deepEqual(data, initial());
  const fresh = await reopen();
  assert.equal(fresh.status, 'ready');
  assert.equal(new LocalWallet(fresh.storage).cash, 125);
  assert.equal(new LocalWallet(fresh.storage).awardCash(3), 3);
  assert.equal(new LocalWallet((await reopen()).storage).cash, 128);
  assert.deepEqual([...a.calls, ...b.calls, ...fresh.calls], []);
});

test('local recovery rechecks the exact marker after waiting and respects other coordinators', async () => {
  const data = await beforeCommit(true), database = recoveryDatabase();
  const blocked = await open(data);
  assert.equal(blocked.status, 'recovery');
  assert.equal(await blocked.cloud.repairSave(blocked.storage, noop), false);
  const page = await open(data, undefined, undefined, false, () => database);
  database.pause();
  const retry = page.cloud.repairSave(page.storage, noop);
  await until(() => database.waiting() === 1);
  data.delete(TRANSACTION);
  database.resume();
  assert.equal(await retry, false);
  assert.equal(data.get(book), holding);
  assert.equal(new LocalWallet((await open(data)).storage).cash, 115);
  const coordinated = await beforeCommit(), before = new Map(coordinated);
  const local = await open(coordinated, undefined, undefined, false, () => database);
  assert.equal(local.status, 'recovery');
  assert.equal(localPaymentPending(local.storage), false);
  assert.equal(await local.cloud.repairSave(local.storage, noop), false);
  assert.deepEqual(coordinated, before);
  await recover(coordinated);
  assert.deepEqual(coordinated, initial());
});

test('failed local coordination never runs a late undo or publishes a partial save', async () => {
  const data = await beforeCommit(true), before = new Map(data);
  const database = recoveryDatabase();
  const page = await open(data, undefined, undefined, true, () => database);
  let gate, read;
  database.open = () => {
    const request = { result: {
      close() {},
      transaction() {
        read = {};
        gate = { objectStore: () => ({ get: () => read }) };
        return gate;
      },
    } };
    queueMicrotask(() => request.onsuccess());
    return request;
  };
  const repair = page.cloud.repairSave(page.storage, noop);
  await until(() => gate?.onabort);
  gate.onabort();
  assert.equal(await repair, false);
  read.onsuccess();
  assert.deepEqual(data, before);
  assert.deepEqual(snapshot(page.storage), {});
  assert.equal(await page.cloud.push(page.storage), false);
  assert.deepEqual(page.calls, []);
});

test('a purchase interrupted at any write boundary reopens as the original pair or the committed pair', async () => {
  const data = initial(), { storage } = await open(data, manager());
  const frames = trace(storage, data);
  const wallet = new LocalWallet(storage);
  wallet.cash -= 10;
  assert.equal(await wallet.lock(() => wallet.commit([[book, null, holding]])), true);
  const done = frames.pop();
  assert.equal(done.has(TRANSACTION), false);
  assert.equal(done.get(book), holding);
  assert.equal(new LocalWallet(view(done)).cash, 115);
  assert.ok(frames.some(frame => frame.has(book) && frame.get(WALLET_KEY) === cash(125)));
  for (const frame of frames) {
    await recover(frame);
    assert.deepEqual(frame, initial());
  }
});

test('the four garage settlement slots commit and undo locally and never enter a cloud save', async () => {
  const data = initial(), page = await open(data, manager()), { storage, cloud } = page;
  const keys = [0, 1, 2, 3].map(i => 'cta.garage.pending.v1.' + i);
  const rows = keys.map((key, slot) => [key, null, JSON.stringify({ account: 0, slot })]);
  const wallet = new LocalWallet(storage);
  const frames = trace(storage, data);
  assert.equal(await wallet.lock(() => commitProgress(storage, rows)), true);
  const pending = new Map(data);
  for (const frame of frames.filter(frame => frame.has(TRANSACTION))) {
    await recover(frame);
    assert.deepEqual(frame, initial());
  }
  assert.deepEqual(snapshot(storage), { [WALLET_KEY]: cash(125) });
  assert.equal(await cloud.push(storage), true);
  assert.deepEqual(page.calls, [{ code: A, values: { [WALLET_KEY]: cash(125) } }]);
  for (const key of [...keys, TRANSACTION]) {
    assert.equal(await cloud.applySave(storage, { [key]: '{}', [WALLET_KEY]: cash(400) }), 'malformed');
  }
  for (const suffix of ['4', '01', '0.extra']) {
    assert.equal(await wallet.lock(() => wallet.commit([['cta.garage.pending.v1.' + suffix, null, '{}']])), false);
  }
  assert.deepEqual(data, pending);
  frames.length = 0;
  wallet.cash -= 10;
  assert.equal(await wallet.lock(() => wallet.commit(rows.map(([key, , text]) => [key, text, null]))), true);
  for (const frame of frames.filter(frame => frame.has(TRANSACTION))) {
    await recover(frame);
    assert.deepEqual(frame, pending);
  }
  assert.ok(keys.every(k => !data.has(k)));
  assert.equal(new LocalWallet(storage).cash, 115);
  assert.equal(await cloud.push(storage), true);
  assert.deepEqual(Object.keys(page.calls[1].values), [WALLET_KEY]);
});

test('two failed reads after marker removal retire the payer and reopen the committed pair once', async () => {
  const data = initial(), page = await open(data, manager()), { storage } = page;
  const wallet = new LocalWallet(storage), get = storage.getItem, remove = storage.removeItem;
  let failures = 0;
  storage.removeItem = key => { remove(key); if (key === TRANSACTION) failures = 2; };
  storage.getItem = key => {
    if (key === TRANSACTION && failures) { failures--; throw new Error('lost acknowledgement'); }
    return get(key);
  };
  wallet.cash -= 10;
  assert.equal(await wallet.lock(() => wallet.commit([[book, null, holding]])), false);
  assert.equal(failures, 0);
  assert.equal(page.stopped(), 1);
  assert.equal(progressStatus(storage), 'restart');
  assert.equal(await wallet.spend(10), 'unavailable');
  assert.equal(await page.cloud.push(storage), false);
  assert.equal(data.has(TRANSACTION), false);
  const next = await open(data, manager());
  assert.equal(next.status, 'ready');
  assert.equal(next.storage.getItem(book), holding);
  assert.equal(new LocalWallet(next.storage).cash, 115);
});

test('the commit marker handles rejected publication, refused removal and a lost removal acknowledgement', async () => {
  for (const fault of ['quota', 'silent remove', 'throw after remove']) {
    const data = initial(), { storage } = await open(data, manager());
    const set = storage.setItem, remove = storage.removeItem;
    storage.setItem = (key, value) => {
      if (key === TRANSACTION && fault === 'quota') throw new Error('full');
      set(key, value);
    };
    storage.removeItem = key => {
      if (key === TRANSACTION && fault === 'silent remove') return;
      remove(key);
      if (key === TRANSACTION && fault === 'throw after remove') throw new Error('lost acknowledgement');
    };
    const wallet = new LocalWallet(storage);
    wallet.cash -= 10;
    const ok = await wallet.lock(() => wallet.commit([[book, null, holding]]));
    if (fault === 'throw after remove') {
      assert.equal(ok, true);
      assert.equal(new LocalWallet(view(data)).cash, 115);
      assert.equal(data.get(book), holding);
      assert.equal(data.has(TRANSACTION), false);
    } else {
      assert.equal(ok, false);
      if (fault === 'silent remove') await recover(data);
      assert.deepEqual(data, initial());
    }
  }
});

for (const sale of [false, true]) {
  test((sale ? 'sale' : 'purchase') + ' reconciles an unreadable first wallet acknowledgement', async () => {
    const data = initial(), { storage } = await open(data, manager());
    if (sale) data.set(book, holding);
    const wallet = new LocalWallet(storage);
    const get = storage.getItem, set = storage.setItem;
    let unreadable = false, failed = 0;
    storage.setItem = (k, value) => { set(k, value); if (k === WALLET_KEY) unreadable = true; };
    storage.getItem = key => {
      if (unreadable && key === WALLET_KEY) { unreadable = false; failed++; throw new Error('lost acknowledgement'); }
      return get(key);
    };
    const committed = await wallet.lock(() => {
      assert.equal(wallet.refresh(), true);
      wallet.cash += sale ? 10 : -10;
      return wallet.commit([[book, sale ? holding : null, sale ? null : holding]]);
    });
    assert.equal(failed, 1);
    assert.equal(committed, true);
    const next = await open(data, manager());
    assert.equal(new LocalWallet(next.storage).cash, sale ? 135 : 115);
    assert.equal(next.storage.getItem(book), sale ? null : holding);
    assert.equal(data.has(TRANSACTION), false);
  });
}

test('unpaid holdings and refused rollback remain fenced across reload and cannot repair a different owner', async () => {
  const data = initial(), page = await open(data, manager());
  const { storage } = page, wallet = new LocalWallet(storage);
  const set = storage.setItem, remove = storage.removeItem;
  storage.setItem = (key, text) => {
    if (key === WALLET_KEY) throw new Error('full');
    set(key, text);
  };
  storage.removeItem = key => { if (key !== book) remove(key); };
  wallet.cash -= 10;
  assert.equal(await wallet.lock(() => wallet.commit([[book, null, holding]])), false);
  assert.equal(data.get(book), holding);
  assert.equal(data.get(WALLET_KEY), cash(125));
  assert.equal(page.cloud.saveStatus(storage), 'recovery');
  assert.deepEqual(snapshot(storage), {});
  assert.equal(await page.cloud.push(storage), false);
  assert.equal(await page.cloud.repairSave(storage, noop), false, 'silently dropped undo cannot clear recovery');
  for (const [key, value] of [[CODE_KEY, B], [GENERATION, '{"revision":1,"account":1}'], [book, '{}']]) {
    const wrong = new Map(data).set(key, value);
    const state = new Map(wrong);
    const stale = await open(wrong, manager());
    assert.equal(await stale.cloud.repairSave(stale.storage, noop), false);
    assert.deepEqual(wrong, state);
  }
  await recover(data);
  assert.deepEqual(data, initial());
  const next = await open(data, manager());
  assert.equal(await next.cloud.push(next.storage), true);
  assert.deepEqual(next.calls[0].values, { [WALLET_KEY]: cash(125) });
});

test('stale bytes, duplicate rows, metadata and a silently dropped grant cannot buy anything', async () => {
  const data = initial(), page = await open(data, manager()), { storage } = page;
  const wallet = new LocalWallet(storage);
  const set = storage.setItem;
  storage.setItem = (key, value) => { if (key !== book) set(key, value); };
  wallet.cash -= 10;
  for (const changes of [[[book, '{}', holding]], [[book, null, holding], [book, null, '{}']],
    [[CODE_KEY, A, B]], [[book, null, holding]]]) {
    assert.equal(await wallet.lock(() => wallet.commit(changes)), false);
    assert.deepEqual(data, initial());
  }
  storage.setItem = set;
  assert.equal(await wallet.lock(() => commitProgress(storage, [[HOMES_KEY, null, '{"owned":[]}']])), true);
  assert.equal(await wallet.lock(() => commitProgress(storage, [[HOMES_KEY, null, '{}']])), false);
});

for (const dollars of [0, 250]) {
  test('bare local dollars ' + dollars + ' survive an action before the first export', async () => {
    const data = initial().set(WALLET_KEY, String(dollars)), page = await open(data, manager());
    const wallet = new LocalWallet(page.storage);
    assert.equal(wallet.cash, dollars);
    assert.equal(await wallet.awardCash(3), 3);
    assert.equal(await page.cloud.push(page.storage), true);
    assert.equal(JSON.parse(page.calls[0].values[WALLET_KEY]).cash, dollars + 3);
    assert.equal(new LocalWallet(view(data)).cash, dollars + 3);
  });
}
