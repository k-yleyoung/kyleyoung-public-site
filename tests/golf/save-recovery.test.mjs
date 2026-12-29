import test from 'node:test';
import assert from 'node:assert/strict';

const WALLET = 'cta.wallet.v1';
const wallet = cash => JSON.stringify({ cash, readyAt: 0, town: {} });
const homes = JSON.stringify({ version: 1, owned: [] });
const phone = JSON.stringify({ v: 1, prefs: {}, messages: [], ledger: [], recents: [], battery: 86 });
const A = 'account_a', B = 'account_b', C = 'account_c';
const rollbackMarker = JSON.stringify({ revision: 1, account: 0 });
let tabId = 0;
const openTab = () => import(`../../public/golf/js/cloud-save.js?recovery=${++tabId}`);

function temporary(t, object, key, value) {
  const original = Object.getOwnPropertyDescriptor(object, key);
  Object.defineProperty(object, key, { configurable: true, value });
  t.after(() => {
    if (original) Object.defineProperty(object, key, original);
    else delete object[key];
  });
}

// Tabs have separate upload queues and share localStorage. Finish each fake request explicitly,
// including the case where the server takes a PUT but the browser never gets the reply.
async function setup(t, { code = A, balance = '100', online = true, locks = undefined } = {}) {
  temporary(t, globalThis, 'navigator', { locks });
  const original = globalThis.document;
  globalThis.document = { querySelector: () => online ? { content: '/golf/api' } : null };
  t.after(() => {
    if (original === undefined) delete globalThis.document;
    else globalThis.document = original;
  });
  const calls = [], unanswered = new Set();
  // An unexpected fetch may be caught and converted to an ordinary failure by the client.
  // Fail the test independently as well, identifying requests by number, never by URL.
  t.after(() => assert.deepEqual([...unanswered], [], 'Unanswered mock save requests'));
  t.mock.method(globalThis, 'fetch', (url, init) => new Promise((resolve, reject) => {
    const id = calls.length + 1;
    unanswered.add(id);
    let expired = false;
    calls.push({
      url, body: init.body && JSON.parse(init.body),
      reply(value) {
        if (!expired) unanswered.delete(id);
        resolve({ ok: true, json: async () => value });
      },
      interrupt() {
        if (!expired) unanswered.delete(id);
        reject(new Error('connection lost at ' + url));
      },
    });
    // All intentional reordering happens within promise turns. A reader that skips
    // the storage preflight must not suspend the rest of the suite waiting for a reply.
    function deadline(turns) {
      if (!unanswered.has(id)) return;
      if (turns > 0) return queueMicrotask(() => deadline(turns - 1));
      expired = true;
      reject(new Error('Unanswered mock save request ' + id));
    }
    deadline(128);
  }));
  const tab = await openTab();
  const data = new Map();
  const storage = {
    getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k),
    key: i => [...data.keys()][i] ?? null, get length() { return data.size; },
  };
  if (code) storage.setItem(tab.CODE_KEY, code);
  if (balance != null) storage.setItem(WALLET, wallet(Number(balance)));
  const reload = t.mock.fn();
  return { tab, storage, data, calls, reload };
}

test('a late upload cannot put the old key back after loading another save', async t => {
  const { tab, storage, calls, reload } = await setup(t);
  const first = tab.push(storage);
  const queued = tab.push(storage);
  const load = tab.loadCode(B, storage, reload);
  assert.equal(calls[0].url, '/golf/api/save?code=' + A);
  assert.equal(calls[1].url, '/golf/api/save?code=' + B);
  calls[1].reply({ data: { [WALLET]: wallet(500) } });
  assert.deepEqual(await load, { ok: true, status: 'loaded' });
  calls[0].reply({ code: A });
  assert.deepEqual(await Promise.all([first, queued]), [false, false]);
  assert.equal(tab.saveCode(storage), B);
  assert.equal(storage.getItem(WALLET), wallet(500));
  assert.equal(reload.mock.callCount(), 1);
  assert.equal(calls.length, 2);

  const resumed = await openTab();
  storage.setItem(WALLET, wallet(510));
  const next = resumed.push(storage);
  assert.equal(calls[2].url, '/golf/api/save?code=' + B);
  assert.deepEqual(calls[2].body, { [WALLET]: wallet(510) });
  calls[2].reply({});
  assert.equal(await next, true);
});

test('two guest tabs creating keys cannot switch accounts or clear the winning tab’s progress', async t => {
  const { tab, storage, calls, reload } = await setup(t, { code: null });
  const other = await openTab();
  const slow = tab.makeKey(storage);
  const reset = tab.newAccount(storage, reload);
  storage.setItem(WALLET, wallet(250));
  const fast = other.makeKey(storage);
  calls[1].reply({ code: B });
  assert.equal(await fast, B);
  calls[0].reply({ code: A });
  assert.equal(await slow, null);
  assert.equal(await reset, false);
  assert.equal(tab.saveCode(storage), B);
  assert.equal(storage.getItem(WALLET), wallet(250));
  assert.equal(calls.length, 2);
  assert.equal(reload.mock.callCount(), 0);
});

test('a lost PUT reply invalidates the previous success even if the wallet returns to its old value', async t => {
  const { tab, storage, calls } = await setup(t);
  const warn = t.mock.method(console, 'warn', () => {});
  const first = tab.push(storage);
  calls[0].reply({ code: A });
  assert.equal(await first, true);

  storage.setItem(WALLET, wallet(200));
  const interrupted = tab.push(storage);
  let server = calls[1].body;
  calls[1].interrupt();
  assert.equal(await interrupted, false);
  assert.deepEqual(warn.mock.calls[0].arguments, ['Online save unavailable; progress stays on this browser.']);
  assert.deepEqual(server, { [WALLET]: wallet(200) });

  storage.setItem(WALLET, wallet(100));
  const retry = tab.push(storage);
  assert.equal(calls[2].url, '/golf/api/save?code=' + A);
  server = calls[2].body;
  calls[2].reply({});
  assert.equal(await retry, true);
  assert.deepEqual(server, { [WALLET]: wallet(100) });
  assert.equal(await tab.push(storage), true);
  assert.equal(calls.length, 3);
});

test('starting over preserves changes made during the final PUT until a retry saves them', async t => {
  const { tab, storage, calls, reload } = await setup(t);
  const card = 'cta.sparring.wins.v1.1';
  storage.setItem('cta.mute', '1');
  const reset = tab.newAccount(storage, reload);
  storage.setItem(card, '1');
  calls[0].reply({ code: A });
  assert.equal(await reset, false);
  assert.equal(reload.mock.callCount(), 0);
  assert.equal(tab.saveCode(storage), A);
  assert.equal(storage.getItem(card), '1');
  assert.equal(storage.getItem(WALLET), wallet(100));

  const retry = tab.newAccount(storage, reload);
  assert.equal(calls[1].url, '/golf/api/save?code=' + A);
  assert.deepEqual(calls[1].body, { [WALLET]: wallet(100), [card]: '1' });
  calls[1].reply({ code: A });
  assert.equal(await retry, true);
  assert.equal(reload.mock.callCount(), 1);
  assert.equal(tab.saveCode(storage), null);
  assert.equal(storage.getItem(card), null);
  assert.equal(storage.getItem(WALLET), null);
  assert.equal(storage.getItem('cta.mute'), '1');
  assert.equal(await tab.push(storage, { force: true }), false);
  assert.equal(calls.length, 2);
});

test('only the latest account choice can replace progress, even if the earlier load finishes first', async t => {
  const { tab, storage, calls, reload } = await setup(t);
  const old = tab.loadCode(B, storage, reload);
  const chosen = tab.loadCode(C, storage, reload);
  calls[0].reply({ data: { [WALLET]: wallet(200) } });
  assert.deepEqual(await old, { ok: false, status: 'conflict' });
  assert.equal(tab.saveCode(storage), A);
  assert.equal(storage.getItem(WALLET), wallet(100));
  assert.equal(reload.mock.callCount(), 0);
  calls[1].reply({ data: { [WALLET]: wallet(300) } });
  assert.equal((await chosen).ok, true);
  assert.equal(tab.saveCode(storage), C);
  assert.equal(storage.getItem(WALLET), wallet(300));
  assert.equal(reload.mock.callCount(), 1);
});

test('restoring the current key discards a GET overtaken by a PUT and waits for a pending PUT on retry', async t => {
  const { tab, storage, calls, reload } = await setup(t);
  const stale = tab.loadCode(A, storage, reload);
  const upload = tab.push(storage);
  calls[1].reply({ code: A });
  assert.equal(await upload, true);
  calls[0].reply({ data: { [WALLET]: wallet(50) } });
  assert.deepEqual(await stale, { ok: false, status: 'conflict' });
  assert.equal(storage.getItem(WALLET), wallet(100));
  assert.equal(reload.mock.callCount(), 0);

  storage.setItem(WALLET, wallet(150));
  const next = tab.push(storage);
  const retry = tab.loadCode(A, storage, reload);
  assert.equal(calls.length, 3);
  calls[2].reply({ code: A });
  assert.equal(await next, true);
  assert.equal(calls[3].url, '/golf/api/save?code=' + A);
  assert.equal(calls[3].body, undefined);
  calls[3].reply({ data: calls[2].body });
  assert.equal((await retry).ok, true);
  assert.equal(storage.getItem(WALLET), wallet(150));
  assert.equal(reload.mock.callCount(), 1);
});

test('changes while a restore waits for an upload cancel the restore before it reads stale data', async t => {
  const { tab, storage, calls, reload } = await setup(t);
  const upload = tab.push(storage);
  const pending = tab.loadCode(A, storage, reload);
  storage.setItem(WALLET, wallet(275));
  calls[0].reply({ code: A });
  assert.equal(await upload, true);
  assert.equal(calls.length, 1);
  assert.deepEqual(await pending, { ok: false, status: 'conflict' });
  assert.equal(storage.getItem(WALLET), wallet(275));
  assert.equal(reload.mock.callCount(), 0);
});

test('progress earned in another tab during a load survives even when the key stays the same', async t => {
  const { tab, storage, calls, reload } = await setup(t);
  const pending = tab.loadCode(B, storage, reload);
  storage.setItem(WALLET, wallet(300));
  calls[0].reply({ data: { [WALLET]: wallet(200) } });
  assert.deepEqual(await pending, { ok: false, status: 'conflict' });
  assert.equal(tab.saveCode(storage), A);
  assert.equal(storage.getItem(WALLET), wallet(300));
  assert.equal(reload.mock.callCount(), 0);
  const retry = tab.push(storage);
  assert.equal(calls[1].url, '/golf/api/save?code=' + A);
  assert.deepEqual(calls[1].body, { [WALLET]: wallet(300) });
  calls[1].reply({ code: A });
  assert.equal(await retry, true);
});

test('another tab switching keys supersedes a pending load and invalidates a matching cached body', async t => {
  const { tab, storage, calls, reload } = await setup(t);
  const first = tab.push(storage);
  calls[0].reply({ code: A });
  assert.equal(await first, true);
  const other = await openTab();
  const stale = tab.loadCode(B, storage, reload);
  const switched = other.loadCode(C, storage, reload);
  calls[2].reply({ data: { [WALLET]: wallet(100) } });
  assert.equal((await switched).ok, true);
  calls[1].reply({ data: { [WALLET]: wallet(200) } });
  assert.deepEqual(await stale, { ok: false, status: 'conflict' });
  assert.equal(reload.mock.callCount(), 1);
  assert.equal(tab.saveCode(storage), C);
  assert.equal(storage.getItem(WALLET), wallet(100));

  const upload = tab.push(storage);
  assert.equal(calls[3].url, '/golf/api/save?code=' + C);
  calls[3].reply({ code: A });
  assert.equal(await upload, false);
  assert.equal(tab.saveCode(storage), C);
  const retry = tab.push(storage);
  assert.equal(calls[4].url, '/golf/api/save?code=' + C);
  calls[4].reply({ code: C });
  assert.equal(await retry, true);
});

test('a queued guest save follows its own newly minted key and uploads the latest values', async t => {
  const { tab, storage, calls } = await setup(t, { code: null, balance: null });
  assert.equal(await tab.push(storage), false);
  assert.equal(calls.length, 0);
  const key = tab.makeKey(storage);
  assert.equal(calls[0].url, '/golf/api/save');
  assert.deepEqual(calls[0].body, {});
  storage.setItem(WALLET, wallet(125));
  const queued = tab.push(storage);
  calls[0].reply({ code: A });
  assert.equal(await key, A);
  assert.equal(calls[1].url, '/golf/api/save?code=' + A);
  assert.deepEqual(calls[1].body, { [WALLET]: wallet(125) });
  calls[1].reply({});
  assert.equal(await queued, true);
  assert.equal(tab.saveCode(storage), A);
});

test('without a save endpoint a guest stays local and can still start over', async t => {
  const { tab, storage, calls, reload } = await setup(t, { code: null, online: false });
  assert.equal(await tab.push(storage), false);
  assert.equal(await tab.makeKey(storage), null);
  assert.deepEqual(await tab.loadCode(A, storage, reload), { ok: false, status: 'offline' });
  assert.equal(storage.getItem(WALLET), wallet(100));
  assert.equal(await tab.newAccount(storage, reload), true);
  assert.equal(storage.getItem(WALLET), null);
  assert.equal(reload.mock.callCount(), 1);
  assert.equal(calls.length, 0);
});

test('rejects malformed and mismatched saves before making any local changes', async t => {
  const { tab, storage, calls, reload } = await setup(t);
  const write = t.mock.method(storage, 'setItem');
  const remove = t.mock.method(storage, 'removeItem');
  for (const reply of [
    { data: [] }, { data: 'broken' }, { data: { [WALLET]: 500 } },
    { data: {}, error: 'denied' }, { data: {}, ok: false },
    { data: { [WALLET]: '500' } }, { data: { [WALLET]: '{"cash":' } }, { data: { [WALLET]: '{"cash":"500"}' } },
    { data: { [WALLET]: wallet(500), 'cta.phone.v1': '{"v":2}' } }, { data: { 'cta.homes.v1': '[]' } },
    { data: { [WALLET]: wallet(500), 'cta.homes.v1': null } },
    { data: { [WALLET]: wallet(500), [tab.CODE_KEY]: C } },
    { data: { 'cta.mute': '1' } }, { data: { 'cta.bank.v1': '1' } },
    { code: C, data: { [WALLET]: wallet(500) } },
  ]) {
    const load = tab.loadCode(B, storage, reload);
    calls.at(-1).reply(reply);
    assert.deepEqual(await load, { ok: false, status: 'malformed' });
  }
  assert.equal(write.mock.callCount(), 0);
  assert.equal(remove.mock.callCount(), 0);
  assert.equal(reload.mock.callCount(), 0);
  assert.equal(tab.saveCode(storage), A);
  assert.equal(storage.getItem(WALLET), wallet(100));

  // A deliberately empty account is a valid save.
  const retry = tab.loadCode(B, storage, reload);
  calls.at(-1).reply({ data: {} });
  assert.equal((await retry).ok, true);
  assert.equal(storage.getItem(WALLET), null);
  assert.equal(tab.saveCode(storage), B);
  assert.equal(reload.mock.callCount(), 1);
});

test('invalid nested records reject the entire import without even starting a journal', async t => {
  const { LocalWallet } = await import('../../public/golf/js/roam-economy.js');
  const { tab, storage, data, calls, reload } = await setup(t);
  const current = new LocalWallet(storage);
  current.cash = 735;
  current.save();
  storage.setItem('cta.phone.v1', phone);
  const before = new Map(data);
  const write = t.mock.method(storage, 'setItem');
  const remove = t.mock.method(storage, 'removeItem');
  const car = { id: 'dealer:legacy01', kind: 'car' };
  const badHomes = [
    { owned: ['home:1', 7] }, { owned: ['home:1', 'home:1'] }, { owned: ['invalid'] },
    { owned: ['home:1'], spawn: 'home:2' }, { owned: ['home:1'], door: { 'home:1': -1 } },
    { owned: ['home:1'], stash: { 'home:1': { item: [2, null] } } },
    { owned: ['home:1'], decor: { 'home:1': { floor: -1 } } },
    { owned: [], biz: { 'biz:1': { cash: 'bad' } } }, { owned: [], stash: [] },
    { owned: Array.from({ length: 33 }, (_, i) => 'home:' + i) },
  ];
  const badCars = [
    { cars: [null] }, { cars: [car, car] }, { cars: [car], personal: 'dealer:absent' },
    { cars: Array.from({ length: 41 }, (_, i) => ({ ...car, id: 'dealer:legacy' + i })) },
    ...[{ id: 'dealer:abc' }, { kind: 3 }, { kind: 'bad kind' }, { pos: [0, '1'] }, { damage: { rear: -1 } },
      { parts: { tune: 'yes' } }, { status: 'flying' }, { drop: [1, 2] }, { condition: 101 }]
      .map(patch => ({ cars: [car, { ...car, id: 'dealer:legacy02', ...patch }] })),
  ];
  const invalid = [
    { 'cta.homes.v1': '{"owned":[null]}' },
    { 'cta.vehicles.v1': '{"cars":[{}]}' },
    ...badHomes.map(raw => ({ [WALLET]: wallet(500), 'cta.homes.v1': JSON.stringify(raw) })),
    ...badCars.map(raw => ({ 'cta.phone.v1': phone, 'cta.vehicles.v1': JSON.stringify(raw) })),
    { [WALLET]: '{"cash":500,"town":{"property":{"homes":[null]}}}' },
    { [WALLET]: '{"cash":500,"town":{"bays":[{}]}}' },
    { [WALLET]: '{"cash":500,"town":{"bays":[null,{"id":"park:1","kind":"unknown"}]}}' },
    { [WALLET]: '{"cash":500,"town":{"bays":[{"id":"traffic:1","kind":"car","condition":-1}]}}' },
    { 'cta.phone.v1': '{"v":1,"messages":[null]}' }, { 'cta.phone.v1': '{"v":1,"ledger":[{"delta":"5"}]}' },
    { 'cta.phone.v1': '{"v":1,"recents":[{}]}' }, { 'cta.portfolio.v1': '{"TEST":{"shares":-2}}' },
  ];
  for (const [i, incoming] of invalid.entries()) {
    const load = tab.loadCode(B, storage, reload);
    calls[i].reply({ data: incoming });
    assert.deepEqual(await load, { ok: false, status: 'malformed' }, 'invalid case ' + i);
    assert.equal(await tab.applySave(storage, incoming), 'malformed');
  }
  assert.equal(write.mock.callCount(), 0);
  assert.equal(remove.mock.callCount(), 0);
  assert.equal(reload.mock.callCount(), 0);
  assert.deepEqual(data, before);
  assert.equal(new LocalWallet(storage).cash, 735);
  const next = tab.push(storage);
  assert.equal(calls.at(-1).url, '/golf/api/save?code=' + A);
  assert.equal(JSON.parse(calls.at(-1).body[WALLET]).cash, 735);
  calls.at(-1).reply({});
  assert.equal(await next, true);
});

test('older, current and intentionally empty ownership records survive the actual game readers', async t => {
  const { readHomes } = await import('../../public/golf/js/home-store.js');
  const { readVehicles } = await import('../../public/golf/js/owned-vehicles.js');
  const { readTown, ROAD_CARS } = await import('../../public/golf/js/town-progress.js');
  const { storage, calls, reload } = await setup(t);
  const car = { id: 'dealer:legacy01', kind: 'retired-coupe' };
  const house = { owned: ['home:1'], spawn: 'home:1', stash: { 'home:1': { item: [2, 14] } } };
  const currentHomes = readHomes({ ...house, door: { 'home:1': 0 }, decor: { 'home:1': { floor: 1 } },
    biz: { 'biz:1': { cash: 24, carry: 0.2, bought: 0 } } });
  const currentCars = readVehicles({ cars: [{ ...car, kind: 'car', pos: [0, 1], damage: { left: 0.2 }, parts: { tune: true } }] });
  for (const kind of ROAD_CARS) {
    const tab = await openTab();
    const town = { bays: [null, { id: 'traffic:1', kind, condition: 75 }] };
    const load = tab.loadCode(B, storage, reload);
    calls.at(-1).reply({ data: { [WALLET]: JSON.stringify({ cash: 100, town }) } });
    assert.equal((await load).ok, true);
    assert.equal(readTown(JSON.parse(storage.getItem(WALLET)).town).bays[1].kind, kind);
  }
  for (const [houses, cars] of [[house, { cars: [car] }], [currentHomes, currentCars], [{ owned: [] }, { cars: [] }]]) {
    const tab = await openTab();
    const incoming = {
      'cta.homes.v1': JSON.stringify(houses), 'cta.vehicles.v1': JSON.stringify(cars),
      [WALLET]: '{"cash":91.9,"town":{"property":{"homes":[1]},"bays":[null]}}',
      'cta.phone.v1': '{"v":1,"messages":[{"text":"Test"}],"ledger":[{"delta":5}]}',
      'cta.portfolio.v1': '{"TEST":{"shares":0.25}}',
    };
    const load = tab.loadCode(B, storage, reload);
    calls.at(-1).reply({ data: incoming });
    assert.equal((await load).ok, true);
    const fresh = await openTab();
    assert.equal(fresh.saveStatus(storage), 'ready');
    assert.deepEqual(fresh.snapshot(storage), incoming);
    const savedHomes = readHomes(JSON.parse(storage.getItem('cta.homes.v1')));
    const savedCars = readVehicles(JSON.parse(storage.getItem('cta.vehicles.v1')));
    assert.deepEqual(savedHomes.owned, houses.owned);
    assert.deepEqual(savedCars.cars.map(c => c.id), cars.cars.map(c => c.id));
    assert.deepEqual(savedHomes, readHomes(houses));
    assert.deepEqual(savedCars, readVehicles(cars));
  }
  assert.equal(reload.mock.callCount(), ROAD_CARS.length + 3);
});

test('malformed local ownership blocks upload and reset but an explicit good restore remains available', async t => {
  const { tab, storage, calls, reload } = await setup(t);
  storage.setItem('cta.vehicles.v1', '{"cars":[{}]}');
  assert.equal(tab.saveStatus(storage), 'malformed');
  assert.equal(await tab.push(storage, { force: true }), false);
  assert.equal(await tab.makeKey(storage), null);
  assert.equal(await tab.newAccount(storage, reload), false);
  assert.equal(calls.length, 0);
  const load = tab.loadCode(A, storage, reload);
  calls[0].reply({ data: { [WALLET]: wallet(450), 'cta.vehicles.v1': '{"cars":[]}' } });
  assert.equal((await load).ok, true);
  assert.equal((await openTab()).saveStatus(storage), 'ready');
  assert.equal(storage.getItem(WALLET), wallet(450));
  assert.equal(reload.mock.callCount(), 1);
});

test('denied access before fetching or while reading the undo list leaves storage untouched', async t => {
  const { tab, storage, calls, reload } = await setup(t);
  const retired = tab.RETIRED_KEYS[1];
  storage.setItem(retired, 'old');
  const read = storage.getItem;
  let denied = tab.CODE_KEY;
  storage.getItem = key => {
    if (key === denied) throw new Error('denied');
    return read(key);
  };
  const blocked = tab.loadCode(B, storage, reload);
  assert.equal(calls.length, 0, 'denied storage must prevent a fetch');
  assert.deepEqual(await blocked, { ok: false, status: 'storage' });
  assert.equal(calls.length, 0);
  denied = null;
  const load = tab.loadCode(B, storage, reload);
  denied = retired;
  calls[0].reply({ data: { [WALLET]: wallet(500) } });
  assert.deepEqual(await load, { ok: false, status: 'storage' });
  storage.getItem = read;
  assert.equal(storage.getItem(retired), 'old');
  assert.equal(storage.getItem(WALLET), wallet(100));
  assert.equal(tab.saveCode(storage), A);
  assert.equal(reload.mock.callCount(), 0);
  const upload = tab.push(storage);
  assert.deepEqual(calls[1].body, { [WALLET]: wallet(100) });
  calls[1].reply({ code: A });
  assert.equal(await upload, true);
});

test('quota failure restores retired keys and entries beyond 60, then a legacy save can load', async t => {
  const { tab, storage, data, calls, reload } = await setup(t);
  for (let i = 0; i < tab.CLOUD_MAX_KEYS - 1; i++) storage.setItem('cta.sparring.wins.v1.' + i, '1');
  storage.setItem('cta.bank.v1', '{"savings":0,"owed":0}');
  storage.setItem('cta.mute', '1');
  storage.setItem('cta.boat.race.replay', 'local');
  const before = new Map(data);
  const incoming = { [WALLET]: wallet(500), 'cta.phone.v1': phone, 'cta.homes.v1': homes, 'cta.bank.v1': '{"savings":0,"owed":0}' };
  const write = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === 'cta.homes.v1') throw new Error('quota exceeded');
    write(key, value);
  };
  const load = tab.loadCode(B, storage, reload);
  calls[0].reply({ data: incoming });
  assert.deepEqual(await load, { ok: false, status: 'storage' });
  assert.deepEqual(data, new Map(before).set(tab.GENERATION, rollbackMarker));
  assert.equal(reload.mock.callCount(), 0);

  storage.setItem = write;
  const retry = tab.loadCode(B, storage, reload);
  calls[1].reply({ data: incoming });
  assert.equal((await retry).ok, true);
  assert.equal(tab.saveCode(storage), B);
  assert.equal(storage.getItem(WALLET), wallet(500));
  assert.equal(storage.getItem('cta.bank.v1'), null);
  assert.equal(storage.getItem('cta.mute'), '1');
  assert.equal(storage.getItem('cta.boat.race.replay'), 'local');
  assert.equal(reload.mock.callCount(), 1);
});

test('a silently refused key change rolls back the new body and keeps the old upload path usable', async t => {
  const { tab, storage, calls, reload } = await setup(t);
  const write = storage.setItem;
  storage.setItem = (key, value) => { if (key !== tab.CODE_KEY) write(key, value); };
  const load = tab.loadCode(B, storage, reload);
  calls[0].reply({ data: { [WALLET]: wallet(500), 'cta.homes.v1': homes } });
  assert.deepEqual(await load, { ok: false, status: 'storage' });
  assert.equal(tab.saveCode(storage), A);
  assert.equal(storage.getItem(WALLET), wallet(100));
  assert.equal(storage.getItem('cta.homes.v1'), null);
  assert.equal(reload.mock.callCount(), 0);
  const upload = tab.push(storage);
  assert.equal(calls[1].url, '/golf/api/save?code=' + A);
  assert.deepEqual(calls[1].body, { [WALLET]: wallet(100) });
  calls[1].reply({ code: A });
  assert.equal(await upload, true);
});

test('failed rollback blocks uploads until an explicit retry restores the original values', async t => {
  const { tab, storage, calls, reload } = await setup(t);
  const write = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === tab.CODE_KEY || (key === WALLET && value === wallet(100))) throw new Error('denied');
    write(key, value);
  };
  const load = tab.loadCode(B, storage, reload);
  calls[0].reply({ data: { [WALLET]: wallet(500) } });
  assert.deepEqual(await load, { ok: false, status: 'recovery' });
  assert.equal(storage.getItem(WALLET), wallet(500));
  assert.equal(storage.getItem(tab.CODE_KEY), A);
  assert.equal(tab.saveCode(storage), null);
  assert.equal(await tab.push(storage, { force: true }), false);
  assert.equal(await tab.makeKey(storage), null);
  assert.equal(await tab.newAccount(storage, reload), false);
  assert.deepEqual(await tab.loadCode(B, storage, reload), { ok: false, status: 'recovery' });
  assert.equal(reload.mock.callCount(), 0);
  assert.equal(calls.length, 1);

  storage.setItem = write;
  assert.equal(await tab.push(storage), false);
  const reopened = await openTab();
  assert.equal(await reopened.push(storage), false);
  assert.deepEqual(reopened.snapshot(storage), {});
  assert.equal(await reopened.repairSave(storage, reload), true);
  assert.equal(storage.getItem(WALLET), wallet(100));
  assert.equal(tab.saveCode(storage), A);
  assert.equal(calls.length, 1);
  assert.equal(reload.mock.callCount(), 1);
});

test('a pending repair cannot undo a different account with the same wallet value', async t => {
  const { tab, storage, calls, reload } = await setup(t);
  const write = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === 'cta.homes.v1' || (key === WALLET && value === wallet(100))) throw new Error('denied');
    write(key, value);
  };
  const pending = tab.loadCode(B, storage, reload);
  calls[0].reply({ data: { [WALLET]: wallet(500), 'cta.homes.v1': homes } });
  assert.deepEqual(await pending, { ok: false, status: 'recovery' });
  storage.setItem = write;
  const other = await openTab();
  assert.deepEqual(await other.loadCode(C, storage, reload), { ok: false, status: 'recovery' });
  storage.setItem(tab.CODE_KEY, C); // simulate a writer that ignores the shared guard

  assert.equal(await other.repairSave(storage, reload), false);
  assert.equal(await tab.push(storage), false);
  assert.equal(storage.getItem(tab.CODE_KEY), C);
  assert.equal(storage.getItem(WALLET), wallet(500));
  assert.equal(reload.mock.callCount(), 0);
  assert.equal(calls.length, 1);
});

test('starting over rolls back partial removal including the private key, then retries safely', async t => {
  const { tab, storage, data, calls, reload } = await setup(t);
  storage.setItem('cta.sparring.wins.v1.1', '1');
  storage.setItem('cta.bank.v1', '{"savings":0,"owed":0}');
  storage.setItem('cta.mute', '1');
  const before = new Map(data);
  const remove = storage.removeItem;
  storage.removeItem = key => {
    remove(key);
    if (key === tab.CODE_KEY) throw new Error('interrupted');
  };
  const reset = tab.newAccount(storage, reload);
  calls[0].reply({ code: A });
  assert.equal(await reset, false);
  assert.equal(reload.mock.callCount(), 0);
  assert.deepEqual(data, new Map(before).set(tab.GENERATION, rollbackMarker));

  storage.removeItem = remove;
  storage.setItem(WALLET, wallet(125));
  const retry = tab.newAccount(storage, reload);
  assert.equal(calls[1].url, '/golf/api/save?code=' + A);
  assert.equal(calls[1].body[WALLET], wallet(125));
  calls[1].reply({ code: A });
  assert.equal(await retry, true);
  assert.equal(reload.mock.callCount(), 1);
  assert.deepEqual(data, new Map([['cta.mute', '1'], [tab.GENERATION, JSON.stringify({ revision: 2, account: 2 })]]));
});

test('a legacy wallet keeps cents-compatible cash and the old bank pays exactly once', async t => {
  const { LocalWallet, closeLegacyBank } = await import('../../public/golf/js/roam-economy.js');
  const { tab, storage, calls, reload } = await setup(t);
  const load = tab.loadCode(B, storage, reload);
  calls[0].reply({ data: {
    [WALLET]: JSON.stringify({ cash: 412.75, readyAt: 1200 }),
    'cta.bank.v1': JSON.stringify({ savings: 101.8, owed: 11.2 }),
    'cta.phone.v1': phone, 'cta.homes.v1': homes, 'cta.appearance.v1': '[2,5,1,3]',
    'cta.park-lane-circuit.v1': '81000', 'cta.sparring.wins.v1.1': '2', 'cta.obsolete.v1': 'old',
  } });
  assert.equal((await load).ok, true);
  for (let i = 0; i < 2; i++) {
    const consumer = new LocalWallet(storage);
    assert.equal(consumer.cash, 501);
    assert.equal(consumer.readyAt, 1200);
    assert.equal(await closeLegacyBank(consumer, storage), 0);
    consumer.save();
  }
  assert.equal(storage.getItem('cta.obsolete.v1'), null);
  assert.equal(storage.getItem('cta.bank.v1'), null);
  const resumed = await openTab();
  const upload = resumed.push(storage);
  assert.equal(JSON.parse(calls[1].body[WALLET]).cash, 501);
  calls[1].reply({});
  assert.equal(await upload, true);
});

function progress(count) {
  const values = { [WALLET]: wallet(350) };
  for (let i = 1; i < count; i++) values['cta.sparring.wins.v1.' + i] = '2';
  return values;
}

for (const count of [60, 61, 64]) {
  test('all ' + count + ' entries survive a load and the first upload after restart', async t => {
    const { tab, storage, calls, reload } = await setup(t);
    const data = progress(count);
    const pending = tab.loadCode(B, storage, reload);
    calls[0].reply({ data });
    assert.equal((await pending).ok, true);
    const next = await openTab();
    assert.deepEqual(next.snapshot(storage), data);
    const put = next.push(storage);
    assert.deepEqual(calls[1].body, data);
    calls[1].reply({ code: B });
    assert.equal(await put, true);
    const reset = next.newAccount(storage, reload);
    assert.deepEqual(calls[2].body, data);
    calls[2].reply({});
    assert.equal(await reset, true);
  });
}

test('new progress past entry 60 cancels a pending load or reset and overflow stays local', async t => {
  const { tab, storage, calls, reload } = await setup(t);
  for (const [k, v] of Object.entries(progress(60))) storage.setItem(k, v);
  const load = tab.loadCode(B, storage, reload);
  storage.setItem('cta.sparring.wins.v1.z1', '1');
  calls[0].reply({ data: {} });
  assert.equal((await load).status, 'conflict');
  const reset = tab.newAccount(storage, reload);
  storage.setItem('cta.sparring.wins.v1.z2', '1');
  calls[1].reply({ code: A });
  assert.equal(await reset, false);
  for (let i = 3; i <= 5; i++) storage.setItem('cta.sparring.wins.v1.z' + i, '1');
  assert.equal(Object.keys(tab.snapshot(storage)).length, 65);
  assert.equal(await tab.push(storage, { force: true }), false);
  assert.equal(await tab.newAccount(storage, reload), false);
  assert.equal((await tab.loadCode(B, storage, reload)).status, 'full');
  assert.equal(storage.getItem('cta.sparring.wins.v1.z5'), '1');
  assert.equal(calls.length, 2);
  assert.equal(reload.mock.callCount(), 0);
});

test('a reset requires the displayed key and a fresh, valid server acknowledgement', async t => {
  const { tab, storage, calls, reload } = await setup(t, { code: null });
  assert.equal(await tab.newAccount(storage, reload), false);
  const write = storage.setItem;
  storage.setItem = () => {};
  const failed = tab.push(storage);
  calls[0].reply({ code: A });
  assert.equal(await failed, false);
  storage.setItem = write;
  const minted = tab.makeKey(storage);
  calls[1].reply({ code: A });
  assert.equal(await minted, A);
  assert.equal(await tab.newAccount(storage, reload, B), false);
  assert.equal(calls.length, 2);
  for (const reply of [null, false, [], { error: 'denied' }, { code: A, ok: false }, { code: B }]) {
    const reset = tab.newAccount(storage, reload, A);
    calls.at(-1).reply(reply);
    assert.equal(await reset, false);
    assert.equal(tab.saveCode(storage), A);
    assert.equal(storage.getItem(WALLET), wallet(100));
  }
  assert.equal(reload.mock.callCount(), 0);
});

test('a denied or silently dropped recovery record prevents all progress mutations', async t => {
  const { tab, storage, data, calls, reload } = await setup(t);
  const before = new Map(data);
  const remove = t.mock.method(storage, 'removeItem');
  const write = storage.setItem;
  for (const denied of [true, false]) {
    storage.setItem = (key, value) => {
      if (key !== 'cta.save.rollback.v1') return write(key, value);
      if (denied) throw new Error('quota');
    };
    const pending = tab.loadCode(B, storage, reload);
    calls.at(-1).reply({ data: { 'cta.phone.v1': phone } });
    assert.equal((await pending).status, 'storage');
    const reset = tab.newAccount(storage, reload);
    calls.at(-1).reply({ code: A });
    assert.equal(await reset, false);
    assert.deepEqual(data, before);
  }
  assert.deepEqual(remove.mock.calls.map(call => call.arguments[0]), Array(4).fill(tab.PREPARING));
  assert.equal(reload.mock.callCount(), 0);
});

for (const operation of ['restore', 'reset']) {
  test('a crash after every ' + operation + ' write exposes no mixed save to a second tab or reload', async t => {
    const { tab, storage, data, calls, reload } = await setup(t);
    const other = await openTab();
    storage.setItem('cta.homes.v1', homes);
    storage.setItem('cta.mute', '1');
    const original = new Map(data);
    const frames = [];
    const recordWrites = () => {
      for (const method of ['setItem', 'removeItem']) {
        const write = storage[method];
        storage[method] = (...args) => { write(...args); frames.push(new Map(data)); };
      }
    };
    const set = storage.setItem, remove = storage.removeItem;
    recordWrites();
    if (operation === 'restore') {
      const load = tab.loadCode(B, storage, reload);
      calls[0].reply({ data: { [WALLET]: wallet(900), 'cta.phone.v1': phone } });
      assert.equal((await load).ok, true);
    } else {
      const reset = tab.newAccount(storage, reload);
      calls[0].reply({ code: A });
      assert.equal(await reset, true);
    }
    const committed = frames.pop();
    assert.equal(committed.has('cta.save.rollback.v1'), false);
    assert.equal(committed.get(tab.CODE_KEY), operation === 'restore' ? B : undefined);
    assert.equal(committed.get(WALLET), operation === 'restore' ? wallet(900) : undefined);
    assert.ok(frames.length >= 4);
    // Also interrupt the repair itself. Every intermediate image must still be recoverable.
    const resetTo = frame => { data.clear(); for (const [key, value] of frame) data.set(key, value); };
    const partial = frames.splice(0);
    resetTo(partial.at(-1));
    const recovering = await openTab();
    assert.equal(await recovering.repairSave(storage, reload), true);
    const repaired = new Map(original).set(tab.GENERATION, rollbackMarker);
    assert.deepEqual(data, repaired);
    frames.pop();
    storage.setItem = set;
    storage.removeItem = remove;
    for (const frame of [...partial, ...frames]) {
      resetTo(frame);
      const fresh = await openTab();
      for (const reader of [other, fresh]) {
        assert.equal(reader.saveStatus(storage), 'recovery');
        assert.equal(reader.saveCode(storage), null);
        assert.deepEqual(reader.snapshot(storage), {});
        assert.equal(await reader.push(storage, { force: true }), false);
        assert.equal(await reader.newAccount(storage, reload), false);
      }
      assert.equal(await fresh.repairSave(storage, reload), true);
      assert.deepEqual(data, frame.has(tab.JOURNAL) ? repaired : original);
    }
    assert.equal(calls.length, 1);
    const resumed = await openTab();
    const saved = resumed.push(storage);
    assert.equal(calls[1].url, '/golf/api/save?code=' + A);
    assert.deepEqual(calls[1].body, { [WALLET]: wallet(100), 'cta.homes.v1': homes });
    calls[1].reply({});
    assert.equal(await saved, true);
  });
}

test('same-origin writes serialize and reset publishes the latest local copy despite a cached success', async t => {
  let tail = Promise.resolve();
  const locks = { request(name, options, work) {
    assert.equal(name, 'cta.save.v1');
    assert.ok(options.signal);
    const current = tail.then(work);
    tail = current.catch(() => {});
    return current;
  } };
  const { tab, storage, calls, reload } = await setup(t, { locks });
  const other = await openTab();
  const waitFor = async count => {
    for (let i = 0; i < 30 && calls.length < count; i++) await null;
    assert.equal(calls.length, count);
  };
  let server;
  const accept = i => { server = calls[i].body; calls[i].reply({ code: A }); };
  const first = tab.push(storage);
  await waitFor(1);
  accept(0);
  assert.equal(await first, true);
  storage.setItem(WALLET, wallet(200));
  const slow = other.push(storage);
  await waitFor(2);
  storage.setItem(WALLET, wallet(100));
  const reset = tab.newAccount(storage, reload, A);
  await null;
  assert.equal(calls.length, 2);
  assert.equal(reload.mock.callCount(), 0);
  accept(1);
  assert.equal(await slow, true);
  assert.equal(server[WALLET], wallet(200));
  await waitFor(3);
  assert.equal(storage.getItem(WALLET), wallet(100));
  accept(2);
  assert.equal(await reset, true);
  assert.equal(server[WALLET], wallet(100));
  assert.equal(reload.mock.callCount(), 1);
});

test('lost read access immediately after commit leaves stale gameplay unable to upload', async t => {
  const { tab, storage, calls, reload } = await setup(t);
  const remove = storage.removeItem, get = storage.getItem;
  let failRead = false;
  storage.removeItem = key => {
    remove(key);
    if (key === 'cta.save.rollback.v1') failRead = true;
  };
  storage.getItem = key => {
    if (failRead) { failRead = false; throw new Error('denied'); }
    return get(key);
  };
  const load = tab.loadCode(B, storage, reload);
  calls[0].reply({ data: { [WALLET]: wallet(500) } });
  assert.equal((await load).ok, false);
  assert.equal(tab.saveStatus(storage), 'restart');
  assert.equal(await tab.push(storage), false);
  assert.equal(calls.length, 1);
  const fresh = await openTab();
  assert.equal(fresh.saveCode(storage), B);
  assert.deepEqual(fresh.snapshot(storage), { [WALLET]: wallet(500) });
});

test('startup repairs a crash after key replacement before the upload loop can run', async t => {
  const { tab, storage, calls, reload } = await setup(t);
  storage.setItem('cta.save.rollback.v1', JSON.stringify({
    version: 1, code: A, target: B, progress: { [WALLET]: wallet(100), 'cta.phone.v1': phone },
  }));
  storage.setItem(WALLET, wallet(900));
  storage.setItem(tab.CODE_KEY, B);
  temporary(t, globalThis, 'localStorage', storage);
  temporary(t, globalThis, 'location', { reload });
  const interval = t.mock.method(globalThis, 'setInterval', () => {});
  const fresh = await openTab();
  assert.equal(fresh.startCloud(), true);
  for (let i = 0; i < 20 && !reload.mock.callCount(); i++) await null;
  assert.equal(reload.mock.callCount(), 1);
  assert.equal(interval.mock.callCount(), 0);
  assert.equal(calls.length, 0);
  assert.equal(fresh.saveCode(storage), A);
  assert.equal(storage.getItem(WALLET), wallet(100));
  assert.equal(storage.getItem('cta.phone.v1'), phone);
  assert.equal(await fresh.push(storage), false);
});

test('the phone checks the displayed key, retries denied writes and handles a blocked restart', async t => {
  const { tab, storage, calls } = await setup(t, { code: null });
  temporary(t, globalThis, 'localStorage', storage);
  temporary(t, globalThis, 'location', { reload() { throw new Error('blocked'); } });
  // Only nodes reachable from the mounted page are visible. Retain old listeners
  // so tests can also exercise a delayed event after the phone replaces a page.
  let root = null;
  document.createElement = tag => ({
    tag, dataset: {}, textContent: '', style: {}, children: [],
    append(...children) {
      for (const child of children) {
        if (!child?.tag) continue;
        this.children.push(child);
        child.parentNode = this;
      }
    },
    get isConnected() { return this === root || !!this.parentNode?.isConnected; },
    addEventListener(type, handler) { this[type] = handler; },
    setAttribute(name, value) { this[name] = value; },
  });
  const rendered = () => {
    const nodes = [];
    function visit(node) { nodes.push(node); node.children.forEach(visit); }
    visit(root);
    return nodes;
  };
  const { accountPage, settingsPage } = await import('../../public/golf/js/phone-apps.js');
  function open() { root = accountPage(ph); }
  const ph = { r: {}, homes: {}, prefs: {}, save: t.mock.fn(), refresh: t.mock.fn(open) };
  const button = label => rendered().find(node => node.tag === 'button' && node.textContent === label);
  const message = () => rendered().find(node => node.role === 'status').textContent;
  document.body = { classList: { contains: () => false } };
  storage.setItem('cta.homes.v1', '{"owned":[null]}');
  root = settingsPage(ph);
  assert.ok(rendered().some(node => /Sync paused/.test(node.textContent)));
  open();
  assert.ok(rendered().some(node => /Local progress looks damaged/.test(node.textContent)));
  assert.equal(button('Start a new account'), undefined);
  assert.equal(button('Make my private key'), undefined);
  assert.ok(button('Load that save'));
  storage.removeItem('cta.homes.v1');
  open();
  const detachedMake = button('Make my private key');
  open();
  await detachedMake.click();
  assert.equal(ph.save.mock.callCount(), 0);
  assert.equal(calls.length, 0);
  await button('Start a new account').click();
  assert.match(message(), /private key/);
  assert.equal(calls.length, 0);
  const make = button('Make my private key').click();
  calls[0].reply({ code: A });
  await make;
  const detachedReset = button('Start a new account');
  await detachedReset.click();
  open();
  await detachedReset.click();
  assert.equal(ph.save.mock.callCount(), 1);
  assert.equal(calls.length, 1);
  const stale = button('Start a new account');
  await stale.click();
  storage.setItem(tab.CODE_KEY, C);
  await stale.click();
  assert.equal(calls.length, 1);
  assert.equal(ph.save.mock.callCount(), 1);

  open();
  const reset = button('Start a new account');
  await reset.click();
  assert.equal(calls.length, 1);
  const denied = reset.click();
  assert.equal(button('Tap again. Write your key down first!').disabled, true);
  await reset.click();
  assert.equal(calls.length, 2);
  calls[1].reply({ error: 'denied' });
  await denied;
  assert.equal(button('Start a new account'), reset);
  assert.equal(button('Start a new account').disabled, false);
  assert.equal(storage.getItem(WALLET), wallet(100));

  const load = button('Load that save');
  rendered().find(node => node.tag === 'input').value = B;
  await load.click();
  const invalid = load.click();
  calls[2].reply({ data: { 'cta.vehicles.v1': '{"cars":[{}]}' } });
  await invalid;
  assert.equal(button('Load that save'), load);
  assert.equal(button('Load that save').disabled, false);
  assert.match(message(), /damaged/);

  const write = storage.setItem;
  storage.setItem = (k, v) => {
    if (k === tab.CODE_KEY || (k === WALLET && v === wallet(100))) throw new Error('denied');
    write(k, v);
  };
  // Check the failed load's button while it is still mounted, just before
  // refresh replaces the account page with the recovery controls.
  ph.refresh.mock.mockImplementationOnce(() => {
    assert.equal(button('Load that save').disabled, false);
    open();
  });
  await load.click();
  const pending = load.click();
  calls[3].reply({ data: { [WALLET]: wallet(500) } });
  await pending;
  assert.ok(button('Restore previous account'));
  assert.equal(button('Load that save'), undefined);
  root = settingsPage(ph);
  assert.ok(rendered().some(node => /Sync paused/.test(node.textContent)));
  open();
  assert.equal(button('Start a new account'), undefined);
  const repair = button('Restore previous account');
  await repair.click();
  assert.equal(button('Restore previous account').disabled, false);
  storage.setItem = write;
  await repair.click();
  assert.match(message(), /Reload this page/);
  assert.equal(ph.r.paused, true);
  assert.equal(storage.getItem(WALLET), wallet(100));
  assert.equal(storage.getItem(tab.CODE_KEY), C);
  assert.equal(calls.length, 4);
});
