import test from 'node:test';
import assert from 'node:assert/strict';
import { createCloud, snapshot } from '../../public/golf/js/cloud-save.js';
import { CODE_KEY, GENERATION, JOURNAL, PREPARING, RECEIPT, TRANSACTION, WALLET_KEY, beginProgress, commitProgress, progressChanged,
  progressStatus, readProgress, writeProgress } from '../../public/golf/js/progress-session.js';
import { ArmoryGear } from '../../public/golf/js/roam-economy.js';
import { newLoadout } from '../../public/golf/js/roam-combat.js';

const A = 'sample_a', B = 'sample_b', C = 'sample_c';
const game = cash => ({ [WALLET_KEY]: JSON.stringify({ cash }) });
const legacy = () => new Map(Object.entries({ ...game(10), [CODE_KEY]: A }));
const locks = { async request(name, options, work) { return work(); } };

// Each document gets a new Storage object. Only persisted bytes survive.
function page(data, capture = () => {}) {
  return {
    get length() { return data.size; },
    key: i => [...data.keys()][i] ?? null,
    getItem: k => data.get(k) ?? null,
    setItem(k, v) { data.set(k, v); capture(k); },
    removeItem(k) { data.delete(k); capture(k); },
  };
}

async function install(data, capture) {
  const storage = page(data, capture);
  assert.equal(await beginProgress(storage, locks), 'ready');
  const loader = createCloud({ online: true, request: async () => ({ data: game(90) }) });
  assert.equal((await loader.loadCode(B, storage, () => {})).ok, true);
}

test('a released tab rewrites the key after install, before a fresh document or a storage event', async () => {
  const data = legacy();
  await install(data);
  const active = page(data);
  assert.equal(await beginProgress(active, locks), 'ready');
  assert.deepEqual(snapshot(active), game(90));
  assert.match(data.get(RECEIPT), /^1:1:[a-f0-9]{64}$/);
  let requests = 0;
  const cloud = createCloud({ online: true, request: async () => { requests++; } });
  assert.equal(await cloud.applySave(active, { ...game(1), [RECEIPT]: 'foreign' }), 'malformed');

  data.set(CODE_KEY, A); // late old PUT acknowledgement
  assert.equal(await cloud.push(active, { force: true }), false);
  assert.equal(progressStatus(active), 'restart');
  let disconnecting;
  const fresh = page(data, key => { if (key === RECEIPT) disconnecting = new Map(data); });
  assert.equal(await cloud.push(fresh), false); // cannot bypass admission
  const opening = beginProgress(fresh, locks);
  assert.equal(readProgress(fresh, WALLET_KEY), null);
  assert.equal(await opening, 'mismatch');
  assert.equal(readProgress(fresh, WALLET_KEY), null);
  assert.equal(writeProgress(fresh, WALLET_KEY, '{}'), false);
  assert.deepEqual(snapshot(fresh), {});
  assert.equal(cloud.saveCode(fresh), null);
  assert.equal(await cloud.push(fresh, { force: true }), false);
  assert.equal(await cloud.makeKey(fresh), null);
  assert.equal(await cloud.clearProgress(fresh, { forget: true }), 'mismatch');
  assert.equal(await cloud.repairSave(fresh, assert.fail), false);
  const generation = data.get(GENERATION);
  assert.equal(await cloud.keepLocalGame(fresh, () => {}), true);
  // The guest receipt was published but removal of the disputed key had
  // not yet happened. A crash here must still require confirmation.
  const interrupted = page(disconnecting);
  const reopened = createCloud({ online: true, request: async () => { requests++; } });
  assert.equal(await beginProgress(interrupted, locks), 'mismatch');
  assert.equal(await reopened.push(interrupted, { force: true }), false);
  assert.equal(await reopened.keepLocalGame(interrupted, () => {}), true);
  assert.equal(disconnecting.has(CODE_KEY), false);
  assert.equal(disconnecting.get(WALLET_KEY), game(90)[WALLET_KEY]);
  assert.equal(requests, 0);
  assert.equal(data.has(CODE_KEY), false);
  assert.equal(data.get(GENERATION), generation);
  const guest = page(data);
  assert.equal(await beginProgress(guest, locks), 'ready');
  assert.deepEqual(snapshot(guest), game(90));
  data.set(CODE_KEY, A);
  assert.equal(await beginProgress(page(data), locks), 'mismatch');
});

test('first key publication is fenced before the key write, including a silent interruption', async () => {
  const data = new Map(Object.entries(game(15)));
  const guest = page(data);
  assert.equal(await beginProgress(guest, locks), 'ready');
  const cloud = createCloud({ online: true, request: async () => ({ code: B }) });
  const write = guest.setItem;
  guest.setItem = (key, value) => { if (key !== RECEIPT) write(key, value); };
  assert.equal(await cloud.makeKey(guest), null);
  assert.equal(data.has(CODE_KEY), false);
  guest.setItem = (key, value) => { if (key !== CODE_KEY) write(key, value); };
  assert.equal(await cloud.makeKey(guest), null);
  assert.equal(data.has(RECEIPT), true);
  const interrupted = page(data);
  assert.equal(await beginProgress(interrupted, locks), 'mismatch');
  assert.equal(await cloud.keepLocalGame(interrupted, () => {}), true);
  const retry = page(data);
  assert.equal(await beginProgress(retry, locks), 'ready');
  const next = createCloud({ online: true, request: async () => ({ code: B }) });
  assert.ok(await next.makeKey(retry));
  assert.deepEqual(snapshot(retry), game(15));
  assert.equal(await beginProgress(page(data), locks), 'ready');
  data.set(CODE_KEY, A);
  assert.equal(await beginProgress(page(data), locks), 'mismatch');
});

test('each interrupted install repairs offline before identity checks, including after receipt publication', async () => {
  const data = legacy(), frames = [];
  await install(data, () => frames.push(new Map(data)));
  assert.ok(frames.some(frame => frame.has(RECEIPT) && frame.has(JOURNAL) && frame.get(CODE_KEY) === A));
  let requests = 0;
  for (const frame of frames.slice(0, -1)) {
    const journal = frame.has(JOURNAL);
    assert.ok(journal || frame.has(PREPARING));
    const cloud = createCloud({ online: true, request: async () => { requests++; } });
    const interrupted = page(frame);
    assert.equal(await beginProgress(interrupted, locks), 'recovery');
    assert.equal(await cloud.keepLocalGame(interrupted, assert.fail), false);
    assert.equal(await cloud.repairSave(interrupted, () => {}), true);
    const restored = page(frame);
    assert.equal(await beginProgress(restored, locks), 'ready');
    assert.deepEqual(snapshot(restored), game(10));
    if (journal) {
      frame.set(CODE_KEY, B);
      assert.equal(await beginProgress(page(frame), locks), 'mismatch');
    }
  }
  assert.equal(requests, 0);
});

test('receipt drift retires an active page and changes during digest cancel admission or replacement', async () => {
  const data = legacy();
  await install(data);
  const active = page(data), opening = page(data);
  assert.equal(await beginProgress(active, locks), 'ready');
  const admission = beginProgress(opening, locks);
  const receipt = data.get(RECEIPT);
  data.delete(RECEIPT);
  assert.equal(progressChanged(active, RECEIPT), true);
  assert.equal(await admission, 'restart');
  data.set(RECEIPT, receipt);
  assert.equal(progressStatus(active), 'restart');
  const fresh = page(data);
  assert.equal(await beginProgress(fresh, locks), 'ready');
  const replacing = createCloud().applySave(fresh, game(80));
  data.set(WALLET_KEY, game(95)[WALLET_KEY]);
  assert.equal(await replacing, 'conflict');
  assert.deepEqual(snapshot(fresh), game(95));
});

test('a dropped receipt during both install and rollback leaves the journal recoverable offline', async () => {
  const data = legacy();
  await install(data);
  const failing = page(data);
  assert.equal(await beginProgress(failing, locks), 'ready');
  const write = failing.setItem;
  failing.setItem = (key, value) => { if (key !== RECEIPT) write(key, value); };
  const cloud = createCloud({ online: false });
  assert.equal(await cloud.clearProgress(failing, { forget: true }), 'recovery');
  assert.ok(data.has(JOURNAL));
  const retry = page(data);
  assert.equal(await beginProgress(retry, locks), 'recovery');
  assert.equal(await cloud.repairSave(retry, () => {}), true);
  const fresh = page(data);
  assert.equal(await beginProgress(fresh, locks), 'ready');
  assert.deepEqual(snapshot(fresh), game(90));
  data.set(CODE_KEY, A);
  assert.equal(await beginProgress(page(data), locks), 'mismatch');
});

test('recovery rechecks the disputed identity inside the final lock and leaves a corrected game alone', async () => {
  const data = legacy(), order = [], writes = [];
  await install(data);
  data.set(CODE_KEY, A);
  const current = page(data, key => writes.push(key));
  const waiting = { async request(name, options, work) {
    order.push(name);
    if (options.mode === 'exclusive') data.set(CODE_KEY, B);
    return work();
  } };
  assert.equal(await beginProgress(current, waiting), 'mismatch');
  assert.equal(await createCloud().keepLocalGame(current, assert.fail), false);
  assert.deepEqual(order, ['cta.save.v1', WALLET_KEY, 'cta.progress.v1']);
  assert.deepEqual(writes, []);
  assert.equal(await beginProgress(page(data), locks), 'ready');
});

// Capture the actual journal and partial writes. Only the released tab's
// unconditional response is simulated, after the interrupted document exits.
async function disputed(kind, guest = false) {
  const data = legacy();
  await install(data);
  if (guest) {
    data.set(CODE_KEY, A);
    const mismatch = page(data);
    assert.equal(await beginProgress(mismatch, locks), 'mismatch');
    assert.ok(await createCloud({ online: false }).keepLocalGame(mismatch, () => {}));
    assert.equal(data.has(CODE_KEY), false);
    assert.equal(data.get(RECEIPT), '1:1:guest');
  }
  data.set('cta.armory.scope.v1', 'device');
  let frame;
  const storage = page(data, key => {
    if (key === (kind === 'payment' ? WALLET_KEY : CODE_KEY)) frame = new Map(data);
  });
  assert.equal(await beginProgress(storage, locks), 'ready');
  if (kind === 'payment') {
    assert.ok(commitProgress(storage, [[WALLET_KEY, data.get(WALLET_KEY), game(20)[WALLET_KEY]],
      ['cta.homes.v1', null, '{"owned":[]}']]));
  } else {
    const switcher = createCloud({ online: true, request: async () => ({ data: game(20) }) });
    assert.ok((await switcher.loadCode(C, storage, () => {})).ok);
  }
  frame.set(CODE_KEY, A);
  return frame;
}

for (const guest of [false, true]) for (const kind of ['payment', 'switch']) {
  const scenario = guest ? 'guest ' + kind : kind;
  test('only explicit recovery restores the marked ' + scenario + ' owner, wallet and scoped gear offline', async () => {
    const data = await disputed(kind, guest), order = [], writes = [];
    const storage = page(data, key => writes.push(key));
    const gate = { async request(name, options, work) { order.push(name); return work(); } };
    let requests = 0, reloads = 0;
    const cloud = createCloud({ online: true, request: async () => { requests++; } });
    assert.equal(await beginProgress(storage, gate), 'recovery');
    assert.equal(await cloud.repairSave(storage, assert.fail), false);
    assert.equal(await cloud.keepLocalGame(storage, assert.fail), false);
    const offer = await cloud.prepareAccountRecovery(storage);
    assert.equal(offer?.kind, kind);
    assert.equal(cloud.saveCode(storage), null);
    assert.equal(await cloud.push(storage, { force: true }), false);
    assert.equal(await cloud.clearProgress(storage, { forget: true }), 'recovery');
    assert.deepEqual(writes, []);
    order.length = 0;
    assert.equal(await offer.recover(() => { reloads++; }), true);
    assert.deepEqual(order, ['cta.save.v1', WALLET_KEY, 'cta.progress.v1']);
    assert.equal(reloads, 1);
    assert.equal(await cloud.push(storage, { force: true }), false);
    assert.equal(requests, 0);
    const fresh = page(data);
    assert.equal(await beginProgress(fresh, locks), 'ready');
    if (guest) {
      assert.equal(data.has(CODE_KEY), false);
      assert.equal(cloud.saveCode(fresh), null);
      assert.equal(data.get(RECEIPT), kind === 'payment' ? '1:1:guest' : '2:1:guest');
    } else assert.ok(cloud.saveCode(fresh) === B);
    assert.equal(data.get(WALLET_KEY), game(90)[WALLET_KEY]);
    assert.deepEqual(snapshot(fresh), game(90));
    const gear = page(new Map([['cta.armory.v1', '{"account":1,"scope":"device","armor":37}']]));
    const loadout = newLoadout();
    assert.ok(new ArmoryGear(gear, fresh).restore(loadout));
    assert.equal(loadout.armor, 37);
    data.set(CODE_KEY, A);
    assert.equal(await beginProgress(page(data), locks), 'mismatch');
  });

  test('unverified ' + scenario + ' and drift during confirmation never authorize writes', async () => {
    const original = await disputed(kind, guest);
    const journal = kind === 'payment' ? TRANSACTION : JOURNAL;
    const cloud = createCloud({ online: false });
    const unmarked = new Map(original);
    if (kind === 'payment') unmarked.delete(RECEIPT);
    else {
      const prior = JSON.parse(unmarked.get(JOURNAL));
      delete prior.receipt;
      unmarked.set(JOURNAL, JSON.stringify(prior));
    }
    for (const [data, manager] of [[unmarked, locks], [new Map(original), undefined]]) {
      const writes = [], storage = page(data, key => writes.push(key));
      assert.equal(await beginProgress(storage, manager), 'recovery');
      assert.equal(await cloud.repairSave(storage, assert.fail), false);
      assert.equal(await cloud.prepareAccountRecovery(storage), null);
      assert.deepEqual(writes, []);
    }
    for (const [key, value] of [[RECEIPT, 'bad'], [GENERATION, '{"revision":8,"account":8}'],
      [journal, JSON.stringify({ ...JSON.parse(original.get(journal)), code: guest ? B : null })],
      kind === 'payment' ? [WALLET_KEY, game(77)[WALLET_KEY]]
        : [journal, JSON.stringify({ ...JSON.parse(original.get(journal)), receipt: null })]]) {
      const data = new Map(original).set(key, value), writes = [];
      const storage = page(data, k => writes.push(k));
      assert.equal(await beginProgress(storage, locks), 'recovery');
      assert.equal(await cloud.prepareAccountRecovery(storage), null);
      assert.deepEqual(writes, []);
    }
    for (const [key, value] of [[CODE_KEY, B], [journal, original.get(journal) + ' '], [PREPARING, 'draining-v2'.padEnd(208)],
      [GENERATION, null], [RECEIPT, 'changed'], [WALLET_KEY, game(90)[WALLET_KEY]]]) {
      const data = new Map(original), writes = [];
      const storage = page(data, k => writes.push(k));
      const gate = { async request(name, options, work) {
        if (options.mode === 'exclusive') value === null ? data.delete(key) : data.set(key, value);
        return work();
      } };
      assert.equal(await beginProgress(storage, gate), 'recovery');
      const offer = await cloud.prepareAccountRecovery(storage);
      assert.equal(await offer.recover(assert.fail), false);
      assert.deepEqual(writes, []);
    }
  });
}

test('legacy rollback fits its original reservation while an explicit null receipt gets a binding', async () => {
  for (const fields of [{ version: 1 }, { version: 2, generation: null }, { version: 2, generation: null, receipt: null }]) {
    const marked = Object.hasOwn(fields, 'receipt');
    const data = legacy();
    data.set(JOURNAL, JSON.stringify({ ...fields, code: A, target: B, progress: game(10) }));
    data.set(PREPARING, 'draining-v2'.padEnd(marked ? 208 : 80));
    const size = () => [...data].reduce((n, [k, v]) => n + k.length + v.length, 0);
    const capacity = size(), storage = page(data);
    storage.setItem = (k, v) => {
      const delta = data.has(k) ? v.length - data.get(k).length : k.length + v.length;
      if (size() + delta > capacity) throw new Error('quota');
      data.set(k, v);
    };
    assert.equal(await beginProgress(storage, locks), 'recovery');
    assert.ok(await createCloud({ online: false }).repairSave(storage, () => {}));
    assert.equal(data.size, marked ? 4 : 3);
    assert.equal(data.has(RECEIPT), marked);
    const fresh = page(data);
    assert.equal(await beginProgress(fresh, locks), 'ready');
    assert.deepEqual(snapshot(fresh), game(10));
  }
});
