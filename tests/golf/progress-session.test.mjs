import test from 'node:test';
import assert from 'node:assert/strict';
import { createCloud, snapshot } from '../../public/golf/js/cloud-save.js';
import { CODE_KEY, GENERATION, JOURNAL, assignFirstCode, beginProgress, PREPARING,
  progressAccount, progressChanged, progressStatus } from '../../public/golf/js/progress-session.js';
import { ArmoryGear, LEGACY_BANK_KEY, LocalWallet, WALLET_KEY, closeLegacyBank } from '../../public/golf/js/roam-economy.js';
import { giveWeapon, newLoadout, roundsOf } from '../../public/golf/js/roam-combat.js';
import { HOMES_KEY, HomeStore } from '../../public/golf/js/home-store.js';
import { PhoneSystem } from '../../public/golf/js/phone-system.js';

const PHONE = 'cta.phone.v1';
const values = cash => ({
  [WALLET_KEY]: JSON.stringify({ cash }),
  [HOMES_KEY]: JSON.stringify({ owned: [], migrated: true }),
  [PHONE]: JSON.stringify({ v: 1, messages: [], ledger: [{ delta: cash }], recents: [] }),
});

// Each document has its own Storage object, event delivery and game instances.
// Only the backing map survives navigation or is shared between tabs.
function tab(data = new Map()) {
  return {
    reads: [], writes: [],
    get length() { return data.size; },
    key(i) { return [...data.keys()][i] ?? null; },
    getItem(k) { this.reads.push(k); return data.get(k) ?? null; },
    setItem(k, v) { this.writes.push(k); data.set(k, String(v)); },
    removeItem(k) { this.writes.push(k); data.delete(k); },
  };
}

function game(storage) {
  const phone = Object.assign(Object.create(PhoneSystem.prototype), {
    storage, isOpen: true, r: {}, stack: [], setCameraMode() {}, browser: { cleanup() {} },
    view: { setOpen() {} }, touchBtn: { setAttribute() {} }, audio: { lock() {} },
  });
  phone.load();
  return { phone, wallet: new LocalWallet(storage, work => work()), homes: new HomeStore(storage) };
}

// A pre-upgrade journal left behind by an interrupted page.
function publish(storage, target) {
  const progress = snapshot(storage);
  const bank = storage.getItem(LEGACY_BANK_KEY);
  if (bank != null) progress[LEGACY_BANK_KEY] = bank;
  const journal = JSON.stringify({ version: 1, code: storage.getItem(CODE_KEY), target,
    account: progressAccount(storage), progress });
  storage.setItem(JOURNAL, journal);
  return journal;
}

const localLocks = { async request(name, options, run) { return (run ?? options)(); } };

async function replace(storage, target, rollback = false) {
  const client = createCloud({ online: target !== null, request: async () => ({ data: values(700) }) });
  const remove = storage.removeItem;
  let refuse = rollback;
  storage.removeItem = function (key) {
    if (refuse && key === JOURNAL) { refuse = false; throw new Error('interrupted'); }
    remove.call(this, key);
  };
  const ok = target === null ? await client.newAccount(storage, () => {})
    : (await client.loadCode(target, storage, () => {})).ok;
  assert.equal(ok, !rollback);
  assert.equal(storage.getItem(JOURNAL), null);
}

for (const [scenario, target, rollback] of [
  ['account switch', 'account_b', false], ['same-key restore', 'account_a', false], ['rollback', 'account_a', true],
]) {
  test(scenario + ' rejects pending and cached writers before any storage event', async () => {
    const data = new Map(Object.entries({ ...values(120), [CODE_KEY]: 'account_a', 'cta.mute': '1' }));
    const a = tab(data), b = tab(data);
    await beginProgress(a);
    await beginProgress(b, localLocks);
    const old = game(a);
    old.phone.messages.push({ text: 'pending' });
    old.phone.saveSoon();
    old.homes.state.owned.push('home:1');
    let finish;
    const pending = old.wallet.spend(10, () => new Promise(resolve => { finish = resolve; }));
    await replace(b, target, rollback);
    assert.equal(progressStatus(b), 'restart', 'the initiating page is stale until reload too');

    const reloaded = tab(data);
    assert.equal(await beginProgress(reloaded), 'ready');
    const current = game(reloaded);
    const cash = rollback ? 120 : 700;
    assert.equal(current.wallet.awardCash(5), 5);
    assert.equal(current.homes.addOwned('home:2'), true);
    current.phone.messages.push({ text: 'current' });
    current.phone.save();
    const expected = snapshot(reloaded);
    assert.equal(JSON.parse(expected[WALLET_KEY]).cash, cash + 5);
    assert.deepEqual(JSON.parse(expected[HOMES_KEY]).owned, ['home:2']);
    assert.deepEqual(JSON.parse(expected[PHONE]).messages, [{ text: 'current' }]);

    old.phone.close(); // the real deferred flush
    assert.equal(old.phone.savePending, false);
    assert.equal(old.homes.save(), false);
    assert.equal(old.homes.addOwned('home:3'), false);
    assert.equal(old.wallet.save(), false);
    finish(true);
    assert.equal(await pending, 'unavailable');
    assert.equal(old.wallet.awardCash(90), 0);
    assert.equal(old.wallet.cash, 120, 'refresh did not adopt the new wallet');
    assert.equal(game(a).homes.migrate([9], ['home:9']), false, 'late construction cannot rebind a tab');
    assert.deepEqual(a.writes, []);
    assert.deepEqual(snapshot(reloaded), expected);
    assert.deepEqual(Object.keys(expected).sort(), [HOMES_KEY, PHONE, WALLET_KEY]);
    assert.equal(data.get('cta.mute'), '1');
  });
}

test('a partial recovery cannot hydrate a page or become usable after journal removal', async () => {
  const data = new Map(Object.entries({ ...values(130), [CODE_KEY]: 'account_a' }));
  const a = tab(data), b = tab(data);
  await beginProgress(a, localLocks);
  publish(a, 'account_b');
  data.set(WALLET_KEY, values(700)[WALLET_KEY]);
  data.set(HOMES_KEY, JSON.stringify({ owned: ['home:1'] }));
  assert.equal(await beginProgress(b), 'recovery');
  const partial = game(b);
  assert.equal(partial.wallet.cash, 100);
  assert.deepEqual(partial.homes.state.owned, []);
  assert.deepEqual(partial.phone.ledger, []);
  assert.ok(!b.reads.some(k => [WALLET_KEY, HOMES_KEY, PHONE].includes(k)));
  assert.equal(await createCloud().repairSave(a, () => {}), true);
  assert.equal(await beginProgress(b), 'restart');
  partial.phone.save();
  partial.wallet.save();
  partial.homes.save();
  assert.deepEqual(b.writes, []);
  const fresh = tab(data);
  assert.equal(await beginProgress(fresh), 'ready');
  assert.equal(game(fresh).wallet.cash, 130);
});

test('a journal published during phone serialization blocks the final write and stays latched', async () => {
  const data = new Map(Object.entries(values(40)));
  const a = tab(data), b = tab(data);
  await beginProgress(a, localLocks);
  await beginProgress(b, localLocks);
  const { phone } = game(a);
  phone.messages.push({ toJSON() { publish(b, null); return { text: 'late' }; } });
  phone.save();
  assert.equal(progressStatus(a), 'recovery');
  data.delete(JOURNAL);
  phone.messages = [];
  phone.save();
  assert.equal(progressStatus(a), 'restart');
  assert.deepEqual(a.writes, []);
});

test('a delayed bank migration cannot credit or remove the replacement account’s record', async () => {
  const data = new Map([[LEGACY_BANK_KEY, '{"savings":30}']]);
  const a = tab(data), b = tab(data);
  await beginProgress(a, localLocks);
  await beginProgress(b, localLocks);
  let resume;
  const wallet = new LocalWallet(a, work => new Promise(resolve => { resume = () => resolve(work()); }));
  const pending = closeLegacyBank(wallet, a);
  await replace(b, null);
  data.set(LEGACY_BANK_KEY, '{"savings":30}'); // same bytes, different guest
  resume();
  assert.equal(await pending, 0);
  assert.equal(data.get(LEGACY_BANK_KEY), '{"savings":30}');
  assert.deepEqual(a.writes, []);
});

test('ordinary shared games keep writing until preparation drains both shared locks', async () => {
  const data = new Map(), a = tab(data), b = tab(data);
  const readers = [];
  const locks = {
    async request(name, options, run) {
      if (!run) return options();
      if (name === 'cta.save.v1' || name === WALLET_KEY) return run();
      const { mode } = options;
      assert.equal(name, 'cta.progress.v1');
      if (mode === 'exclusive') return Promise.all(readers).then(run);
      assert.equal(mode, 'shared');
      const done = run();
      readers.push(done);
      return done;
    },
  };
  await beginProgress(a, locks);
  await beginProgress(b, locks);
  const one = game(a), two = game(b);
  one.wallet.awardCash(1);
  two.wallet.awardCash(2);
  assert.equal(two.wallet.cash, 103);
  assert.equal(progressChanged(a, WALLET_KEY), false);
  const waiting = createCloud().clearProgress(b);
  assert.ok(data.has(PREPARING));
  assert.equal(data.has(JOURNAL), false);
  assert.equal(data.has(GENERATION), false);
  assert.equal(progressChanged(a, PREPARING), true);
  assert.equal(await waiting, undefined);
  assert.ok(data.has(GENERATION));
  assert.equal(one.wallet.save(), false);
  assert.equal(two.homes.save(), false);
});

test('only the issuing guest follows a verified first key, and a clear retires even a guest', async () => {
  const data = new Map(), a = tab(data), b = tab(data);
  await beginProgress(a, localLocks);
  await beginProgress(b, localLocks);
  const one = game(a), two = game(b);
  assert.equal(one.wallet.awardCash(3), 3);
  assert.equal(assignFirstCode(a, 'account_a'), true);
  assert.equal(assignFirstCode(b, 'account_b'), false);
  assert.equal(one.wallet.awardCash(5), 5);
  assert.equal(two.wallet.awardCash(9), 0);
  assert.equal(JSON.parse(data.get(WALLET_KEY)).cash, 108);
  assert.equal(data.has(GENERATION), false);
  data.delete(CODE_KEY);
  assert.equal(one.wallet.save(), false);
  assert.equal(two.wallet.save(), false);
  const guest = tab();
  await beginProgress(guest, localLocks);
  assert.equal(progressChanged(guest, null), true);
  assert.equal(game(guest).homes.save(), false);
});

test('denied identity reads and silently dropped metadata never authorize a replacement', async () => {
  const unreadable = { getItem() { throw new Error('denied'); } };
  assert.equal(await beginProgress(unreadable), 'storage');
  const data = new Map(), a = tab(data), b = tab(data);
  await beginProgress(a, localLocks);
  await beginProgress(b, localLocks);
  const set = b.setItem;
  b.setItem = function (key, value) { if (key !== GENERATION) set.call(this, key, value); };
  assert.equal(await createCloud().clearProgress(b), 'recovery');
  assert.ok(data.has(JOURNAL));
  assert.equal(game(a).wallet.save(), false);
  assert.deepEqual(a.writes, []);
  const guest = tab();
  guest.setItem = () => {};
  await beginProgress(guest, localLocks);
  assert.equal(assignFirstCode(guest, 'account_a'), false);
  assert.equal(progressStatus(guest), 'ready');
});

test('offline and single-record adapters keep their original semantics', async () => {
  assert.equal(await beginProgress(null), 'ready');
  assert.equal(new LocalWallet(null, work => work()).awardCash(4), 4);
  let raw = '{"cash":50}';
  const single = { getItem: () => raw, setItem: (_, text) => { raw = text; } };
  new LocalWallet(single, work => work()).awardCash(8);
  assert.equal(JSON.parse(raw).cash, 58);
  raw = '{"owned":["home:1"]}';
  assert.equal(new HomeStore(single).owns('home:1'), true);
});

test('paid gear survives reload, first key and rollback but never follows an account switch or guest reset', async () => {
  const data = new Map(), session = tab();
  const open = async () => {
    const storage = tab(data);
    assert.equal(await beginProgress(storage, localLocks), 'ready');
    const gear = new ArmoryGear(session, storage), loadout = newLoadout();
    gear.restore(loadout);
    return { storage, gear, loadout };
  };
  const first = await open();
  giveWeapon(first.loadout, 'pistol', 7);
  first.loadout.armor = 46;
  first.gear.recordPurchase('pistol', first.loadout);
  assert.equal((await open()).loadout.armor, 46, 'ordinary offline reload');
  assert.equal(assignFirstCode(first.storage, 'account_a'), true);
  const same = await open();
  assert.equal(roundsOf(same.loadout, 'pistol'), 7);
  await replace(same.storage, 'account_b', true);
  const repaired = await open();
  assert.equal(repaired.loadout.armor, 46);
  assert.equal(roundsOf(repaired.loadout, 'pistol'), 7);
  await replace(repaired.storage, 'account_b');
  repaired.gear.save(repaired.loadout); // pagehide fires after the switch
  const next = await open();
  assert.equal(next.loadout.owned.pistol, false);
  assert.equal(next.loadout.armor, 0);
  next.loadout.armor = 31;
  next.gear.save(next.loadout);
  await replace(next.storage, null, true);
  const kept = await open();
  assert.equal(kept.loadout.armor, 31, 'rollback also preserves a non-initial account');
  await replace(kept.storage, null);
  const reset = await open();
  assert.equal(reset.loadout.armor, 0);
  assert.equal(data.has('cta.armory.v1'), false);
  assert.deepEqual(snapshot(reset.storage), {});
});
