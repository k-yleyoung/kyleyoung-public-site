import assert from 'node:assert/strict';
import test from 'node:test';
import { beginProgress, CODE_KEY, GENERATION, recoverTransaction, TRANSACTION } from '../../public/golf/js/progress-session.js';
import { ArmoryGear, LocalWallet, WALLET_KEY } from '../../public/golf/js/roam-economy.js';
import { giveWeapon, newLoadout, roundsOf } from '../../public/golf/js/roam-combat.js';

const GEAR = 'cta.armory.v1';
const SCOPE = 'cta.armory.scope.v1';
const QUEST = 'cta.arsenal.v1';
const open = () => true;
const walletText = cash => JSON.stringify({ cash, readyAt: 123 });
const generation = account => JSON.stringify({ account, revision: account });

function initial() {
  return {
    local: new Map([[CODE_KEY, 'player_a'], [GENERATION, generation(1)], [SCOPE, 'device'], [WALLET_KEY, walletText(400)]]),
    session: new Map([[GEAR, JSON.stringify({ account: 1, scope: 'device', pistol: [4, 7] })]]),
  };
}

// Each document gets fresh Storage objects. Only the backing maps survive.
function storage(data) {
  return {
    get length() { return data.size; },
    key(i) { return [...data.keys()][i] ?? null; },
    getItem(key) { this.read?.(key); return data.get(key) ?? null; },
    setItem(key, value) {
      if (this.refuse?.(key, value)) return;
      data.set(key, String(value));
      this.wrote?.(key, value);
    },
    removeItem(key) {
      if (this.refuse?.(key, null)) return;
      data.delete(key);
      this.wrote?.(key, null);
    },
  };
}

// Shared game leases can coexist. Serialize cash callbacks in request order.
function manager() {
  let queue = Promise.resolve();
  return {
    request(name, options, grant) {
      const work = grant ?? options;
      if (name !== WALLET_KEY) return Promise.resolve().then(work);
      const result = queue.then(() => work());
      queue = result.catch(() => {});
      return result;
    },
  };
}

async function page(state, locks = manager(), configure = () => {}) {
  const local = storage(state.local), session = storage(state.session);
  assert.equal(await beginProgress(local, locks), 'ready');
  const wallet = new LocalWallet(local), gear = new ArmoryGear(session, local), loadout = newLoadout();
  configure(session, local);
  const restored = gear.restore(loadout);
  const buy = (id, available = open) => wallet.purchase(id, loadout, available, gear);
  return { local, session, wallet, gear, loadout, restored, buy };
}

async function reload(state) {
  const locks = manager(), journal = state.local.get(TRANSACTION);
  if (journal) {
    const local = storage(state.local);
    assert.equal(await beginProgress(local, locks), 'recovery');
    const repair = () => locks.request(WALLET_KEY, () => recoverTransaction(local, journal));
    assert.equal(await repair(), true);
    assert.equal(await repair(), false, 'old journal cannot be applied twice');
  }
  const next = await page(state, locks);
  assert.equal(next.restored, true);
  assert.equal(next.wallet.readyAt, 123);
  return next;
}

test('a failed gear read blocks the real counter, pickup sound and pagehide until reload', async () => {
  const { Roam } = await import('../../public/golf/js/roam.js');
  const state = initial(), before = structuredClone(state);
  const p = await page(state, manager(), session => {
    session.read = () => { session.read = null; throw new Error('read denied'); };
  });
  assert.equal(p.restored, false);
  const sounds = [];
  const shop = {
    inside: { checkout: { kind: 'armory', store: {} } }, atCheckout: open, showArmory() {},
    hud: { shopOpen: true, setCash(cash) { this.cash = cash; } }, sfx: sound => sounds.push(sound),
    wallet: p.wallet, loadout: p.loadout, armoryGear: p.gear,
  };
  await Roam.prototype.buyFromArmory.call(shop, 'bat');
  assert.equal(shop.hud.cash, 400);
  assert.equal(shop.economyBusy, false);
  assert.doesNotMatch(shop.armoryNotice, /purchased/i);
  assert.match(shop.armoryNotice, /reload/i);
  assert.deepEqual(sounds, []);
  assert.equal(p.loadout.owned.bat, false);
  assert.equal(p.gear.save(p.loadout), false);
  assert.deepEqual(state, before);
  const retry = await reload(state);
  assert.equal(roundsOf(retry.loadout, 'pistol'), 11);
  Object.assign(shop, { wallet: retry.wallet, loadout: retry.loadout, armoryGear: retry.gear });
  await Roam.prototype.buyFromArmory.call(shop, 'bat');
  assert.match(shop.armoryNotice, /purchased/i);
  assert.deepEqual(sounds, ['pickup']);
  assert.equal(shop.hud.cash, 375);
  assert.equal((await reload(state)).loadout.owned.bat, true);
});

for (const key of [GEAR, WALLET_KEY, TRANSACTION]) {
  for (const mode of ['throw', 'drop']) {
    test(mode + ' on ' + key + ' leaves the original cash and gear, then permits one retry', async () => {
      const state = initial(), before = structuredClone(state), p = await page(state);
      const store = key === GEAR ? p.session : p.local;
      store.refuse = k => {
        if (k !== key) return false;
        if (mode === 'throw') throw new Error('quota');
        return true;
      };
      assert.equal((await p.buy('shotgun')).status, 'unavailable');
      assert.equal(p.wallet.cash, 400);
      assert.equal(p.loadout.owned.shotgun, false);
      assert.deepEqual([...p.gear.paid], ['pistol']);
      assert.deepEqual(state, before);
      const retry = await reload(state);
      assert.equal((await retry.buy('shotgun')).status, 'bought');
      assert.equal((await retry.buy('shotgun')).status, 'owned');
      const done = await reload(state);
      assert.equal(done.wallet.cash, 235);
      assert.equal(roundsOf(done.loadout, 'shotgun'), 18);
    });
  }
}

test('replay every write boundary, including journal removal and receipt cleanup', async () => {
  const state = initial(), p = await page(state), crashes = [];
  let committed = false;
  const capture = (key, value) => {
    if (key === TRANSACTION && value === null) committed = true;
    crashes.push({ state: structuredClone(state), committed });
  };
  p.session.wrote = p.local.wrote = capture;
  assert.equal((await p.buy('ammo:9mm')).status, 'bought');
  assert.ok(crashes.some(c => !c.committed && JSON.parse(c.state.local.get(WALLET_KEY)).cash === 382));
  assert.ok(crashes.some(c => c.committed && JSON.parse(c.state.session.get(GEAR)).purchase));
  for (const crash of crashes) {
    for (let replay = 0; replay < 2; replay++) {
      const recovered = await reload(crash.state);
      assert.equal(recovered.wallet.cash, crash.committed ? 382 : 400);
      assert.equal(roundsOf(recovered.loadout, 'pistol'), crash.committed ? 61 : 11);
    }
  }
});

test('a refused rollback cannot turn staged gear into a free purchase', async () => {
  const state = initial(), p = await page(state);
  p.local.refuse = key => key === WALLET_KEY;
  p.session.refuse = (key, text) => !JSON.parse(text).purchase;
  assert.equal((await p.buy('armor')).status, 'unavailable');
  assert.ok(JSON.parse(state.session.get(GEAR)).purchase);
  assert.equal(p.gear.save(p.loadout), false);
  const retry = await reload(state);
  assert.equal(retry.loadout.armor, 0);
  assert.equal((await retry.buy('armor')).status, 'bought');
  assert.equal((await reload(state)).wallet.cash, 280);
});

test('a first payment with no prior wallet restores the empty guest after interruption', async () => {
  const state = { local: new Map(), session: new Map() }, p = await page(state);
  let interrupted;
  p.session.wrote = () => { interrupted ??= structuredClone(state); };
  assert.equal((await p.buy('bat')).status, 'bought');
  assert.equal(interrupted.local.has(WALLET_KEY), false);
  const retry = await page(interrupted);
  assert.equal(retry.restored, true);
  assert.equal(retry.wallet.cash, 100);
  assert.equal(retry.loadout.owned.bat, false);
  assert.equal((await retry.buy('bat')).status, 'bought');
  assert.equal((await page(interrupted)).wallet.cash, 75);
});

test('lost write acknowledgements and a refused final session write survive later wallet transactions', async () => {
  const a = initial(), b = { local: a.local, session: new Map() }, locks = manager();
  const first = await page(a, locks), second = await page(b, locks);
  for (const p of [first, second]) {
    p.session.refuse = (key, text) => !JSON.parse(text).purchase;
    p.session.wrote = p.local.wrote = () => { throw new Error('after write'); };
  }
  // Model the durable quest's other record under the same wallet lock.
  const quest = () => second.wallet.lock(() => {
    assert.ok(second.wallet.refresh());
    second.wallet.cash -= 30;
    return second.wallet.commit([[QUEST, null, '{"owned":["reward"]}']]);
  });
  const [one, saved, two] = await Promise.all([first.buy('bat'), quest(), second.buy('armor')]);
  assert.equal(one.status, 'bought');
  assert.equal(saved, true);
  assert.equal(two.status, 'bought');
  assert.equal(second.wallet.cash, 225);
  assert.equal(first.gear.save(first.loadout), false);
  assert.equal(await first.wallet.awardCash(175), 175); // original balance again
  assert.equal(a.local.get(QUEST), '{"owned":["reward"]}');
  assert.equal(a.local.has(GEAR), false);
  assert.doesNotMatch(a.local.get(WALLET_KEY), /"(pistol|armor|bat|loadout)"/);
  const left = await reload(a), right = await reload(b);
  assert.equal(left.wallet.cash, 400);
  assert.equal(left.loadout.owned.bat, true);
  assert.equal(left.loadout.armor, 0);
  assert.equal(right.loadout.armor, 100);
  assert.equal(right.loadout.owned.bat, false);
  assert.equal((await left.buy('bat')).status, 'owned');
  assert.equal((await left.buy('crowbar')).status, 'bought');
  assert.equal((await reload(b)).loadout.armor, 100);
});

test('a pending receipt that cannot be read stays intact through pagehide and another attempt', async () => {
  const state = initial(), p = await page(state);
  p.session.refuse = (key, text) => !JSON.parse(text).purchase;
  assert.equal((await p.buy('bat')).status, 'bought');
  const before = structuredClone(state);
  const interrupted = await page(state, manager(), (session, local) => {
    local.read = key => {
      if (key === WALLET_KEY) { local.read = null; throw new Error('payment read interrupted'); }
    };
  });
  assert.equal(interrupted.restored, false);
  assert.equal((await interrupted.buy('knife')).status, 'unavailable');
  assert.equal(interrupted.gear.save(interrupted.loadout), false);
  assert.deepEqual(state, before);
  const done = await reload(state);
  assert.equal(done.wallet.cash, 375);
  assert.equal(done.loadout.owned.bat, true);
  assert.equal(done.loadout.owned.knife, false);
});

test('a refused cleanup survives reload and the next checkout retires the old proof', async () => {
  const state = initial(), p = await page(state);
  p.local.refuse = (key, text) => key === WALLET_KEY && !JSON.parse(text).receipts;
  assert.equal((await p.buy('bat')).status, 'bought');
  assert.equal(JSON.parse(state.local.get(WALLET_KEY)).receipts.length, 1);
  assert.equal(p.gear.save(p.loadout), true);
  const again = await reload(state);
  assert.equal((await again.buy('knife')).status, 'bought');
  assert.equal(JSON.parse(state.local.get(WALLET_KEY)).receipts, undefined);
  const done = await reload(state);
  assert.equal(done.wallet.cash, 357);
  assert.ok(done.loadout.owned.bat && done.loadout.owned.knife);
});

test('a queued checkout cannot spend for the replacement account or overwrite its session', async () => {
  const state = initial(), first = await page(state);
  const pending = first.buy('bat');
  state.local.set(GENERATION, generation(2));
  state.local.set(CODE_KEY, 'player_b');
  state.local.set(WALLET_KEY, walletText(500));
  assert.notEqual((await pending).status, 'bought');
  const other = await reload(state);
  assert.equal(other.wallet.cash, 500);
  assert.equal(other.loadout.owned.pistol, false);
  assert.equal((await other.buy('knife')).status, 'bought');
  assert.equal(first.gear.save(first.loadout), false);
  const next = await reload(state);
  assert.equal(next.wallet.cash, 482);
  assert.equal(next.loadout.owned.knife, true);
  assert.equal(next.loadout.owned.bat, false);
});

test('offline boxes survive without a paid gun, ordinary pickups stay out and safe receipts survive', async () => {
  const state = initial(), safeReceipt = 'a'.repeat(32);
  state.session.set(GEAR, JSON.stringify({ account: 1, scope: 'device', safeReceipt, reclaimed: { compact: [2, 5] } }));
  const p = await page(state, null);
  giveWeapon(p.loadout, 'smg', 90);
  assert.equal((await p.buy('ammo:9mm')).status, 'bought');
  assert.equal(p.gear.save(p.loadout), true);
  const next = await reload(state);
  assert.equal(next.wallet.cash, 382);
  assert.equal(next.loadout.ammo['9mm'], 50);
  assert.equal(next.loadout.owned.smg, false);
  assert.equal(roundsOf(next.loadout, 'compact'), 7);
  assert.equal(next.gear.receipt, safeReceipt);
});

test('a wholly in-memory guest keeps ordinary checkout, price, duplicate and availability rules', async () => {
  const wallet = new LocalWallet(null), loadout = newLoadout(), gear = new ArmoryGear(null, null);
  gear.restore(loadout);
  assert.equal((await wallet.purchase('bat', loadout, () => false, gear)).status, 'canceled');
  assert.equal((await wallet.purchase('bat', loadout, open, gear)).status, 'bought');
  assert.equal((await wallet.purchase('bat', loadout, open, gear)).status, 'owned');
  assert.equal((await wallet.purchase('pistol', loadout, open, gear)).status, 'unaffordable');
  assert.equal(wallet.cash, 75);
});

test('a guest with only session storage verifies the gear before spending in-memory cash', async () => {
  const session = storage(new Map()), gear = new ArmoryGear(session, null);
  const wallet = new LocalWallet(null), loadout = newLoadout();
  assert.equal(gear.restore(loadout), true);
  session.refuse = () => true;
  assert.equal((await wallet.purchase('bat', loadout, open, gear)).status, 'unavailable');
  assert.equal(wallet.cash, 100);
  assert.equal(loadout.owned.bat, false);
  session.refuse = null;
  assert.equal((await wallet.purchase('bat', loadout, open, gear)).status, 'bought');
  const restored = newLoadout();
  assert.equal(new ArmoryGear(session, null).restore(restored), true);
  assert.equal(restored.owned.bat, true);
  assert.equal(wallet.cash, 75);
});

test('a detached guest cannot erase scoped gear when the local wallet is inaccessible', async () => {
  const state = initial(), before = structuredClone(state);
  const gear = new ArmoryGear(storage(state.session), null), loadout = newLoadout();
  assert.equal(gear.restore(loadout), false);
  assert.equal(loadout.owned.pistol, false);
  const wallet = new LocalWallet(null);
  assert.equal((await wallet.purchase('bat', loadout, open, gear)).status, 'bought');
  assert.equal(gear.save(loadout), false);
  assert.deepEqual(state, before);
  assert.equal(roundsOf((await reload(state)).loadout, 'pistol'), 11);
});
