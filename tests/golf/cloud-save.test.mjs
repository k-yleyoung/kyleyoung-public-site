import test from 'node:test';
import assert from 'node:assert/strict';
import { CODE_KEY, GENERATION, JOURNAL, TRANSACTION, createCloud, snapshot } from '../../public/golf/js/cloud-save.js';

const uploads = [];
let reply = () => ({ ok: true, json: async () => ({ code: 'k'.repeat(32) }) });
const { push } = createCloud({ online: true, fetcher: async (url, init) => {
  uploads.push(init.body ?? null);
  return reply({ method: init.method, url });
} });
const map = new Map([['cta.wallet.v1', '100']]);
function tab(data = new Map()) {
  return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k),
    key: i => [...data.keys()][i] ?? null, get length() { return data.size; } };
}
const storage = tab(map);
/** Fails instead of hanging: an endless chain of resolved promises never lets a timer run, so count the turns. */
const settles = async (promise, turns = 2000) => { let done = false, value; promise.then(v => { done = true; value = v; });
  for (let i = 0; i < turns && !done; i++) await null; assert.ok(done, 'the upload never finished'); return value; };

test('an unchanged save is uploaded once, and asking again and again never locks the page', async () => {
  assert.equal(await push(storage), true);
  for (let i = 0; i < 5; i++) assert.equal(await settles(push(storage)), true);
  assert.equal(uploads.length, 1);
});

test('calls during a PUT wait for an acknowledged follow-up with the latest cash', { timeout: 5000 }, async () => {
  assert.equal(await push(storage), true);
  assert.equal(uploads.length, 1);
  const success = reply;
  const gate = () => {
    let start, release;
    const begun = new Promise(resolve => { start = resolve; });
    const response = new Promise(resolve => { release = () => resolve(success()); });
    return { begun, release, fetch(request) { start(request); return response; } };
  };
  const initial = gate(), latest = gate();
  const cash = body => JSON.parse(JSON.parse(body)['cta.wallet.v1']).cash;
  const done = [];
  const send = i => push(storage).then(ok => { done.push(i); return ok; });
  try {
    reply = initial.fetch;
    map.set('cta.wallet.v1', '250');
    const first = send(1);
    const put = { method: 'PUT', url: '/save?code=' + 'k'.repeat(32) };
    assert.deepEqual(await initial.begun, put);
    assert.deepEqual(uploads.map(cash), [100, 250]);
    reply = latest.fetch;
    map.set('cta.wallet.v1', '300');
    const second = send(2), third = send(3);
    await Promise.resolve();
    assert.deepEqual(done, []);
    assert.equal(uploads.length, 2);
    initial.release();
    assert.deepEqual(await latest.begun, put);
    assert.deepEqual(uploads.map(cash), [100, 250, 300]);
    assert.ok(done.every(i => i === 1));
    latest.release();
    assert.deepEqual(await Promise.all([first, second, third]), [true, true, true]);
    assert.equal(await push(storage), true);
    assert.equal(uploads.length, 3);
  } finally {
    reply = success;
    initial.release();
    latest.release();
  }
});

test('an unreachable server is tried again at the next call', async () => {
  reply = () => { throw new Error('offline'); };
  map.set('cta.wallet.v1', '400');
  assert.equal(await settles(push(storage)), false);
  assert.equal(await settles(push(storage)), false);
  reply = () => ({ ok: true, json: async () => ({}) });
  assert.equal(await settles(push(storage)), true);
  assert.match(uploads.at(-1), /400/);
});

const WALLET = 'cta.wallet.v1', HOMES = 'cta.homes.v1', ARSENAL = 'cta.arsenal.v1';
const payment = 'a'.repeat(32), move = 'b'.repeat(32);
const oldIds = count => Array.from({ length: count }, (_, i) => i.toString(16).padStart(32, '0'));
const game = (receipts, safeMoves) => ({
  [WALLET]: JSON.stringify({ cash: 400, readyAt: 123, town: { bays: [null] }, receipts }),
  [HOMES]: JSON.stringify({ owned: ['home:7'], stash: { 'home:7': { pistol: [4, 7], knife: [0, 0] } }, safeMoves }),
  [ARSENAL]: JSON.stringify({ owned: ['glock', 'mp5'], gun: 'mp5', rounds: { glock: 0, mp5: 30 }, stash: 23 }),
});

test('another tab can retry a portable upload without consuming interrupted checkout or safe IDs', async () => {
  const original = game([payment], [move]);
  const data = new Map(Object.entries(original)), origin = tab(data), uploader = tab(data);
  const sent = [];
  const cloud = createCloud({ online: true, request: async (code, body) => {
    sent.push(JSON.parse(body));
    return sent.length === 1 ? { ok: false } : { code: 'test-key' };
  } });
  origin.setItem(TRANSACTION, 'busy');
  assert.deepEqual(snapshot(uploader), {});
  assert.equal(await cloud.push(uploader), false);
  assert.equal(sent.length, 0);
  origin.removeItem(TRANSACTION);
  assert.equal(cloud.saveStatus(uploader), 'ready');
  assert.deepEqual(snapshot(uploader), game());
  assert.equal(await cloud.push(uploader), false);
  assert.deepEqual(Object.fromEntries(data), original);
  assert.equal(await cloud.push(uploader), true);
  assert.deepEqual(sent, [game(), game()]);
  assert.deepEqual(Object.fromEntries(data), { ...original, [CODE_KEY]: 'test-key' });
});

test('invalid recovery records block upload, direct install and download before any local write', async () => {
  const bad = [null, payment, {}, ['bad'], [payment, 1], ['A'.repeat(32)], ['g'.repeat(32)], ['a'.repeat(33)]];
  for (const [key, field] of [[WALLET, 'receipts'], [HOMES, 'safeMoves']]) {
    const cases = key === WALLET ? [...bad, oldIds(65)] : bad;
    for (const ids of cases) {
      const saved = game([payment], [move]);
      saved[key] = JSON.stringify({ ...JSON.parse(saved[key]), [field]: ids });
      const damaged = tab(new Map(Object.entries(saved)));
      const local = tab(new Map(Object.entries(game([move], [payment]))));
      let requests = 0, writes = 0, reloads = 0;
      local.setItem = local.removeItem = () => { writes++; };
      const cloud = createCloud({ online: true, request: async () => { requests++; return { data: saved }; } });
      assert.equal(cloud.saveStatus(damaged), 'malformed');
      assert.deepEqual(snapshot(damaged), {});
      assert.equal(await cloud.push(damaged), false);
      assert.equal(requests, 0);
      assert.equal(await cloud.applySave(local, saved), 'malformed');
      assert.deepEqual(await cloud.loadCode('test-key', local, () => { reloads++; }), { ok: false, status: 'malformed' });
      assert.equal(requests, 1);
      assert.equal(writes, 0);
      assert.equal(reloads, 0);
    }
  }
});

test('receipt-only changes in another tab still cancel a download', async () => {
  const data = new Map(Object.entries(game([payment], [move])));
  const other = tab(data);
  const cloud = createCloud({ online: true, request: async () => {
    other.setItem(WALLET, game([payment, move])[WALLET]);
    return { data: game() };
  } });
  assert.deepEqual(await cloud.loadCode('test-key', tab(data), assert.fail), { ok: false, status: 'conflict' });
  assert.deepEqual(Object.fromEntries(data), game([payment, move], [move]));
});

// Exercise the real session reader and counter only in these tests.
async function openShop(local, session = tab()) {
  const { LocalWallet, ArmoryGear } = await import('../../public/golf/js/roam-economy.js');
  const { newLoadout } = await import('../../public/golf/js/roam-combat.js');
  const gear = new ArmoryGear(session, local), loadout = newLoadout();
  assert.equal(gear.restore(loadout), true);
  return { gear, loadout, wallet: new LocalWallet(local) };
}

test('a wallet with 64 orphan payments transfers and permits a new checkout', async () => {
  const saved = game(oldIds(64), oldIds(65));
  const original = new Map(Object.entries(saved));
  let uploaded;
  const sender = createCloud({ online: true, request: async (code, body) => {
    uploaded = JSON.parse(body);
    return { code: 'test-key' };
  } });
  assert.equal(await sender.push(tab(original)), true);
  assert.deepEqual(uploaded, game());
  assert.equal(original.get(WALLET), saved[WALLET]);

  // An older server can still return the full list, even on a fresh browser.
  const receiver = createCloud({ online: true, request: async () => ({ data: saved }) });
  const data = new Map();
  let reloads = 0;
  assert.deepEqual(await receiver.loadCode('test-key', tab(data), () => { reloads++; }), { ok: true, status: 'loaded' });
  assert.equal(reloads, 1);
  for (const [key, text] of Object.entries(game())) assert.equal(data.get(key), text);
  const { gear, loadout, wallet } = await openShop(tab(data));
  assert.equal((await wallet.purchase('bat', loadout, () => true, gear)).status, 'bought');
  assert.equal(loadout.owned.bat, true);
  assert.equal(JSON.parse(data.get(WALLET)).cash, 375);
  assert.equal(data.get(HOMES), game()[HOMES]);
  assert.equal(data.get(ARSENAL), saved[ARSENAL]);
});

test('failed switch restores both interrupted sessions byte for byte after writing the portable copy', async () => {
  const original = game([...oldIds(63), payment], [move]);
  original[WALLET] = ' ' + original[WALLET];
  const owner = { account: 2, scope: 'device' };
  const data = new Map(Object.entries({ ...original, [CODE_KEY]: 'old-test', [GENERATION]: '{"revision":3,"account":2}',
    'cta.armory.scope.v1': owner.scope }));
  const counter = tab(), safe = tab(), local = tab(data);
  counter.setItem('cta.armory.v1', JSON.stringify({ ...owner, purchase: {
    id: payment, before: owner, after: { ...owner, payment, bat: [0, 0] },
  } }));
  safe.setItem('cta.armory.v1', JSON.stringify({ ...owner, safeMove: {
    id: move, before: { ...owner, knife: [0, 0] }, after: { ...owner, safeReceipt: move },
  } }));

  // Refuse the commit once, after both new records and the new code were written.
  const remove = local.removeItem;
  let staged;
  local.removeItem = key => {
    if (key === JOURNAL && !staged) {
      staged = [data.get(WALLET), data.get(HOMES), data.get(CODE_KEY)];
      throw new Error('interrupted');
    }
    remove(key);
  };
  const cloud = createCloud({ online: true, request: async () => ({ data: game([move], [payment]) }) });
  assert.deepEqual(await cloud.loadCode('new-test', local, assert.fail), { ok: false, status: 'storage' });
  assert.deepEqual(staged, [game()[WALLET], game()[HOMES], 'new-test']);
  assert.equal(data.has(JOURNAL), false);
  assert.equal(data.get(CODE_KEY), 'old-test');
  assert.deepEqual(JSON.parse(data.get(GENERATION)), { revision: 4, account: 2 });
  for (const [key, text] of Object.entries(original)) assert.equal(data.get(key), text);
  const paid = await openShop(tab(data), counter), moved = await openShop(tab(data), safe);
  assert.equal(paid.loadout.owned.bat, true);
  assert.equal(paid.wallet.cash, 400);
  assert.equal((await paid.wallet.purchase('knife', paid.loadout, () => true, paid.gear)).status, 'bought');
  assert.deepEqual(JSON.parse(data.get(WALLET)).receipts, oldIds(63));
  assert.equal(moved.gear.receipt, move);
  assert.equal(moved.loadout.owned.knife, false);
});

test('direct install drops browser IDs while retaining legacy bank credit and inventory', async () => {
  const client = createCloud({ online: false });
  const local = tab(), saved = game([payment], [move]);
  saved['cta.bank.v1'] = JSON.stringify({ savings: 20, owed: 5 });
  assert.equal(await client.applySave(local, saved), undefined);
  assert.deepEqual(JSON.parse(local.getItem(WALLET)), { ...JSON.parse(game()[WALLET]), cash: 415 });
  assert.equal(local.getItem('cta.bank.v1'), null);
  assert.equal(local.getItem(HOMES), game()[HOMES]);
  assert.equal(local.getItem(ARSENAL), saved[ARSENAL]);
  const legacy = { [WALLET]: ' { "cash": 7.5 } ', [HOMES]: '{"owned":[]}' };
  assert.equal(await client.applySave(local, legacy), undefined);
  assert.equal(await client.applySave(local, { [WALLET]: '100' }), 'malformed');
  assert.equal(await client.applySave(local, { ...saved, [HOMES]: '{"owned":[],"safeMoves":[],"stash":{"home:7":{}}}' }), 'malformed');
  assert.deepEqual(snapshot(local), legacy);
});

test('a local digit-only balance stays intact when the upload upgrades it', async () => {
  const local = tab(new Map([[WALLET, '007']]));
  let uploaded;
  const cloud = createCloud({ online: true, request: async (code, body) => {
    uploaded = JSON.parse(body);
    return { code: 'test-key' };
  } });
  assert.deepEqual(snapshot(local), { [WALLET]: '007' });
  assert.equal(await cloud.push(local), true);
  assert.deepEqual(uploaded, { [WALLET]: '{"cash":7}' });
  assert.equal(local.getItem(WALLET), '007');
});
