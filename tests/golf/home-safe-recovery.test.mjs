import test from 'node:test';
import assert from 'node:assert/strict';
import { HomeLife } from '../../public/golf/js/home-life.js';
import { HOMES_KEY, HomeStore } from '../../public/golf/js/home-store.js';
import { OwnedVehicles } from '../../public/golf/js/owned-vehicles.js';
import { beginProgress, GENERATION, recoverTransaction, TRANSACTION } from '../../public/golf/js/progress-session.js';
import { ArmoryGear, LocalWallet, WALLET_KEY } from '../../public/golf/js/roam-economy.js';
import { WEAPONS } from '../../public/golf/js/combat.js';
import { AMMO_MAX, ARSENAL, addAmmo, giveWeapon, newLoadout, roundsOf, setRounds } from '../../public/golf/js/roam-combat.js';

const GEAR = 'cta.armory.v1';
const home = {
  id: 'home:1', buildingId: 1, name: 'Garden Bungalow', type: 'bungalow', typeLabel: 'Bungalow',
  street: 'Garden Lane', market: true, price: 1000, beds: 2, baths: 1, sqft: 960, acres: 0.2, built: 1948,
  garage: { bays: 1, label: 'Detached garage' }, pos: [120, 1640], blurb: 'A bungalow with a shaded porch.',
};
const other = {
  id: 'home:2', buildingId: 2, name: 'Meadow Ranch', type: 'ranch', typeLabel: 'Ranch',
  street: 'Meadow Way', market: true, price: 1650, beds: 3, baths: 2, sqft: 1540, acres: 1.2, built: 1976,
  garage: { bays: 2, label: 'Attached garage' }, pos: [410, 1820], blurb: 'A ranch with a wide side yard.',
};
const homes = [home, other];

function seed(action, rounds = 9) {
  const stash = action === 'take' ? { [home.id]: { pistol: [0, rounds] } } : {};
  return { local: new Map([
    [WALLET_KEY, JSON.stringify({ cash: 400, readyAt: 73 })],
    [HOMES_KEY, JSON.stringify({ version: 1, owned: homes.map(h => h.id), migrated: true, stash })],
  ]), session: new Map() };
}

function storage(map, capture) {
  return {
    getItem: key => map.get(key) ?? null,
    setItem(key, value) { map.set(key, String(value)); capture?.(key); },
    removeItem(key) { map.delete(key); capture?.(key); },
  };
}

function queue() {
  let tail = Promise.resolve();
  return {
    request(key, options, run) {
      const work = run ?? options;
      if (key !== WALLET_KEY) return Promise.resolve().then(work);
      const result = tail.then(work);
      tail = result.catch(() => {});
      return result;
    },
  };
}

// Only the two maps survive navigation. Run the normal progress undo under
// the wallet lock before admitting a fresh page and reading session gear.
async function open(data, locks = queue(), capture) {
  let local = storage(data.local, capture);
  const session = storage(data.session, capture);
  const status = await beginProgress(local, locks);
  if (status === 'recovery') {
    assert.equal(await locks.request(WALLET_KEY, () => recoverTransaction(local, local.getItem(TRANSACTION))), true);
    local = storage(data.local, capture);
    assert.equal(await beginProgress(local, locks), 'ready');
  } else assert.equal(status, 'ready');
  const wallet = new LocalWallet(local);
  const loadout = newLoadout(), armoryGear = new ArmoryGear(session, local);
  assert.equal(armoryGear.restore(loadout), true);
  return Object.assign(Object.create(HomeLife.prototype), {
    wallet, store: new HomeStore(local, work => wallet.lock(work)), cars: new OwnedVehicles(local),
    homes, byId: new Map(homes.map(h => [h.id, h])), listeners: new Set(), refreshMarks() {},
    hud: { toast() {} },
    r: { wallet, player: { mode: 'interior' }, inside: { layout: { home: home.id } }, loadout, armoryGear },
  });
}

function equip({ r }, rounds = 9) {
  giveWeapon(r.loadout, 'pistol', 1);
  setRounds(r.loadout, 'pistol', rounds, 0);
  r.armoryGear.recordPurchase('pistol', r.loadout);
}

function owner(page, carried, rounds = 9, destination = home) {
  const { loadout, armoryGear } = page.r;
  assert.equal(loadout.owned.pistol, carried);
  assert.equal(armoryGear.paid.has('pistol'), carried);
  assert.equal(roundsOf(loadout, 'pistol'), carried ? rounds : 0);
  assert.deepEqual(page.store.state.stash, carried ? {} : { [destination.id]: { pistol: [0, rounds] } });
}

test('safe writes keep empty weapons and nonzero legacy entries but omit unknown zero pairs', async () => {
  const data = seed('store'), page = await open(data);
  const known = Object.fromEntries(ARSENAL.filter(id => id !== 'fist').map(id => [id, [0, 0]]));
  const contents = { ...known, legacy: [0, 7] };
  assert.equal(await page.store.setStash(home.id, { ...contents, empty: [0, 0], fist: [0, 0] }), true);
  assert.deepEqual(page.store.stash(home.id).pistol, [0, 0]);
  assert.deepEqual(page.store.stash(home.id), contents);
  assert.deepEqual((await open(data)).store.stash(home.id), contents);
});

for (const action of ['store', 'take']) {
  const carried = action === 'store';
  test(action + ' refuses dropped or throwing writes and failed reads without changing live inventory', async () => {
    for (const key of [GEAR, TRANSACTION, HOMES_KEY]) for (const mode of ['read', 'drop', 'throw']) {
      const data = seed(action), page = await open(data);
      if (carried) equip(page);
      const before = structuredClone([page.r.loadout, page.store.state, page.r.armoryGear.paid, data]);
      const target = key === GEAR ? page.r.armoryGear.storage : page.store.storage;
      const method = mode === 'read' ? 'getItem' : 'setItem';
      const original = target[method];
      let hit = false;
      target[method] = (k, ...args) => {
        if (!hit && k === key) {
          hit = true;
          if (mode === 'drop') return;
          throw new Error('storage unavailable');
        }
        return original(k, ...args);
      };
      assert.equal(await page.moveSafe(home, 'pistol', action), false, key + ' ' + mode);
      assert.ok(hit);
      assert.deepEqual([page.r.loadout, page.store.state, page.r.armoryGear.paid, data], before);
      const retry = await open(data);
      owner(retry, carried);
      assert.equal(await retry.moveSafe(home, 'pistol', action), true);
      owner(await open(data), !carried);
    }
  });

  test(action + ' has exactly one owner on two reopens at every local and session write', async () => {
    const data = seed(action), cuts = [];
    const page = await open(data, queue(), key => cuts.push({ key, image: structuredClone(data) }));
    if (carried) equip(page);
    cuts.length = 0;
    const wallet = data.local.get(WALLET_KEY);
    assert.equal(await page.moveSafe(home, 'pistol', action), true);
    assert.equal(cuts[0].key, GEAR);
    assert.ok(cuts.some(c => c.image.local.has(TRANSACTION)));
    assert.ok(cuts.some(c => c.key === HOMES_KEY && c.image.local.has(TRANSACTION)));
    let committed = false;
    for (const { key, image } of cuts) {
      if (key === TRANSACTION && !image.local.has(TRANSACTION)) committed = true;
      for (let i = 0; i < 2; i++) {
        const reopened = await open(image);
        owner(reopened, committed ? !carried : carried);
        assert.equal(image.local.get(WALLET_KEY), wallet);
        assert.equal(image.local.has(GEAR), false);
        assert.equal(image.local.has(TRANSACTION), false);
      }
    }
    assert.ok(committed);
    assert.equal(JSON.parse(data.local.get(HOMES_KEY)).safeMoves, undefined);
  });

  test(action + ' queues duplicate clicks and rejects changed inventory, home or generation', async () => {
    const data = seed(action), page = await open(data);
    if (carried) equip(page);
    const move = () => page.moveSafe(home, 'pistol', action);
    const both = [move(), move()];
    owner(page, carried);
    assert.deepEqual(await Promise.all(both), [true, false]);
    owner(await open(data), !carried);
    for (const change of [
      p => { p.r.loadout.ammo['9mm']++; },
      p => { p.r.inside = { layout: { home: other.id } }; },
      p => { p.byId.set(home.id, { ...home }); },
      p => { p.store.storage.setItem(GENERATION, JSON.stringify({ revision: 1, account: 0 })); },
      p => { p.store.storage.setItem(GENERATION, JSON.stringify({ revision: 1, account: 1 })); },
    ]) {
      const source = seed(action), stale = await open(source);
      if (carried) equip(stale);
      const pending = stale.moveSafe(home, 'pistol', action);
      change(stale);
      const expected = structuredClone(source);
      assert.equal(await pending, false);
      assert.deepEqual(source, expected);
    }
  });
}

test('a sale moves an empty paid item intact and an old panel cannot take it from the sold house', async () => {
  const data = seed('store'), locks = queue(), first = await open(data, locks);
  equip(first, 0);
  assert.equal(await first.moveSafe(home, 'pistol', 'store'), true);
  const stale = await open(data, locks);
  owner(stale, false, 0);
  const seller = await open({ local: data.local, session: new Map() }, locks);
  seller.r.player.mode = 'foot';
  seller.r.inside = null;
  const sale = seller.sellHome(home.id);
  const late = stale.moveSafe(home, 'pistol', 'take');
  const result = await sale;
  assert.equal(result.ok, true);
  assert.equal(result.listing.status, 'for-sale');
  assert.deepEqual(result.listing.pos, home.pos);
  assert.equal(result.listing.garage.bays, 1);
  assert.equal(await late, false);
  const next = await open(data);
  assert.equal(next.store.owns(home.id), false);
  assert.equal(next.listing(other.id).garage.bays, 2);
  owner(next, false, 0, other);
  next.r.inside.layout.home = other.id;
  assert.equal(await next.moveSafe(other, 'pistol', 'take'), true);
  owner(await open(data), true, 0);
});

test('two deposited bats survive a sale, a single withdrawal and restarts', async () => {
  const data = seed('store'), page = await open(data);
  for (const place of homes) {
    page.r.inside.layout.home = place.id;
    assert.equal(giveWeapon(page.r.loadout, 'bat', 1), 1);
    page.r.armoryGear.recordPurchase('bat', page.r.loadout);
    assert.equal(await page.moveSafe(place, 'bat', 'store'), true);
    assert.equal(page.r.loadout.owned.bat, false);
    assert.deepEqual(page.store.stash(place.id).bat, [1, 0]);
  }
  const seller = await open(data);
  assert.deepEqual(seller.store.state.stash, { [home.id]: { bat: [1, 0] }, [other.id]: { bat: [1, 0] } });
  seller.r.player.mode = 'foot';
  seller.r.inside = null;
  assert.equal((await seller.sellHome(home.id)).ok, true);
  const cuts = [];
  const resident = await open(data, queue(), () => cuts.push(structuredClone(data)));
  assert.equal(resident.r.loadout.owned.bat, false);
  assert.deepEqual(resident.store.state.stash, { [other.id]: { bat: [2, 0] } });
  resident.r.inside.layout.home = other.id;
  assert.equal(await resident.moveSafe(other, 'bat', 'take'), true);
  assert.equal(resident.r.loadout.owned.bat, true);
  assert.deepEqual(resident.store.stash(other.id).bat, [1, 0]);
  assert.ok(cuts.length);
  for (const image of cuts) {
    const recovered = await open(image);
    const held = Number(recovered.r.loadout.owned.bat);
    assert.equal(held + recovered.store.stash(other.id).bat[0], 2);
  }
  const reopened = await open(data);
  assert.equal(reopened.r.loadout.owned.bat, true);
  assert.deepEqual(reopened.store.state.stash, { [other.id]: { bat: [1, 0] } });
  reopened.r.inside.layout.home = other.id;
  assert.equal(await reopened.moveSafe(other, 'bat', 'take'), false);
  assert.equal(await reopened.moveSafe(other, 'bat', 'store'), true);
  const returned = await open(data);
  assert.equal(returned.r.loadout.owned.bat, false);
  assert.deepEqual(returned.store.stash(other.id).bat, [2, 0]);
});

test('a merged firearm entry still transfers its rounds together, regardless of the legacy count', async () => {
  const data = seed('store'), page = await open(data);
  assert.equal(await page.store.setStash(other.id, { pistol: [2, 19] }), true);
  page.r.inside.layout.home = other.id;
  assert.equal(await page.moveSafe(other, 'pistol', 'take'), true);
  owner(await open(data), true, 19);
  assert.equal(await page.moveSafe(other, 'pistol', 'store'), true);
  owner(await open(data), false, 19, other);
});

test('a stale deposit after a sale cannot remove the carried item', async () => {
  const data = seed('store'), locks = queue(), page = await open(data, locks);
  equip(page);
  const seller = await open({ local: data.local, session: new Map() }, locks);
  seller.r.player.mode = 'foot';
  assert.equal((await seller.sellHome(home.id)).ok, true);
  const before = structuredClone(data);
  assert.equal(await page.moveSafe(home, 'pistol', 'store'), false);
  assert.deepEqual(data, before);
  owner(await open(data), true);
});

test('parallel tabs can withdraw the same item into only one session', async () => {
  const a = seed('take'), b = { local: a.local, session: new Map() }, locks = queue();
  const first = await open(a, locks), second = await open(b, locks);
  assert.deepEqual(await Promise.all([first.moveSafe(home, 'pistol', 'take'), second.moveSafe(home, 'pistol', 'take')]),
    [true, false]);
  owner(await open(a), true);
  const stale = await open(b);
  assert.equal(stale.r.loadout.owned.pistol, false);
  assert.deepEqual(stale.store.state.stash, {});
});

test('a switch during session preparation leaves the original item available only to its owner', async () => {
  const data = seed('store'), page = await open(data);
  equip(page);
  const before = data.local.get(HOMES_KEY);
  const session = page.r.armoryGear.storage, write = session.setItem;
  session.setItem = (key, value) => {
    write(key, value);
    data.local.set(GENERATION, JSON.stringify({ revision: 1, account: 1 }));
  };
  assert.equal(await page.moveSafe(home, 'pistol', 'store'), false);
  owner(page, true);
  assert.equal(data.local.get(HOMES_KEY), before);
  assert.equal(page.r.armoryGear.save(page.r.loadout), false);
  assert.equal((await open(data)).r.loadout.owned.pistol, false);
  // A rolled-back switch restores the old account under a new revision.
  data.local.set(GENERATION, JSON.stringify({ revision: 2, account: 0 }));
  owner(await open(data), true);
});

test('wrong owners, a stale session and a partially decoded safe cannot authorize a transfer', async () => {
  for (const change of [
    (p, q) => { p.wallet = q.wallet; },
    (p, q) => { p.r.armoryGear = q.r.armoryGear; },
    p => { p.r.armoryGear.storage.setItem(GEAR, '{}'); },
    p => { p.store.storage.setItem('cta.armory.scope.v1', 'different'); },
    p => {
      const raw = JSON.parse(p.store.raw);
      raw.stash[home.id].bat = [1, -1];
      p.store.storage.setItem(HOMES_KEY, JSON.stringify(raw));
      p.store.refresh();
    },
  ]) {
    const a = seed('take'), b = seed('take');
    const first = await open(a), second = await open(b);
    change(first, second);
    const before = structuredClone([a, b]);
    assert.equal(await first.moveSafe(home, 'pistol', 'take'), false);
    assert.deepEqual([a, b], before);
  }
});

test('failed session finalization survives a later sale and failed reload without a pagehide overwrite', async () => {
  for (const action of ['store', 'take']) {
    const data = seed(action), page = await open(data);
    if (action === 'store') equip(page);
    const session = page.r.armoryGear.storage, write = session.setItem;
    let attempts = 0;
    session.setItem = (key, text) => { if (++attempts === 1) write(key, text); };
    assert.equal(await page.moveSafe(home, 'pistol', action), true);
    assert.equal(attempts, 2);
    const seller = await open({ local: data.local, session: new Map() });
    seller.r.player.mode = 'foot';
    assert.equal((await seller.sellHome(home.id)).ok, true);
    for (const key of [HOMES_KEY, GEAR]) {
      const local = storage(data.local), tab = storage(data.session);
      assert.equal(await beginProgress(local, queue()), 'ready');
      const gear = new ArmoryGear(tab, local), loadout = newLoadout();
      const target = key === GEAR ? tab : local, read = target.getItem;
      target.getItem = k => { if (k === key) throw new Error('read failed'); return read(k); };
      const before = structuredClone(data);
      assert.equal(gear.restore(loadout), false);
      target.getItem = read;
      assert.equal(gear.save(loadout), false);
      assert.deepEqual(data, before);
    }
    for (let i = 0; i < 2; i++) owner(await open(data), action === 'take', 9, other);
  }
});

test('taking a pistol uses clip space even with a full or nearly full reserve', async () => {
  const { cal, clip } = WEAPONS.pistol, cap = AMMO_MAX[cal];
  for (const [reserve, stored] of [[cap, 9], [cap, clip], [cap - 4, clip + 4]]) {
    const data = seed('take', stored), page = await open(data);
    const l = page.r.loadout;
    assert.equal(addAmmo(l, cal, reserve), reserve);
    assert.equal(await page.moveSafe(home, 'pistol', 'take'), true);
    assert.equal(l.weapon, 'pistol');
    assert.equal(l.clip.pistol, clip);
    assert.equal(l.ammo[cal], reserve + stored - clip);
    owner(page, true, reserve + stored);
    owner(await open(data), true, reserve + stored);
  }
});

test('a full clip and capped reserve survive deposit, restart, withdrawal and reload at each capacity', async () => {
  for (const id of ARSENAL) {
    const { melee, cal, clip } = WEAPONS[id];
    if (melee) continue;
    const cap = AMMO_MAX[cal], data = seed('store'), page = await open(data);
    const l = page.r.loadout;
    giveWeapon(l, id, clip);
    assert.equal(addAmmo(l, cal, cap), cap);
    assert.equal(roundsOf(l, id), clip + cap);
    assert.equal(await page.moveSafe(home, id, 'store'), true, id);
    assert.equal(roundsOf(l, id), 0);
    const stored = await open(data);
    assert.deepEqual(stored.store.stash(home.id)[id], [0, clip + cap]);
    assert.equal(stored.r.loadout.owned[id], false);
    assert.equal(await stored.moveSafe(home, id, 'take'), true, id);
    for (const current of [stored, await open(data)]) {
      assert.equal(current.r.loadout.owned[id], true, id);
      assert.equal(current.r.loadout.clip[id], clip, id);
      assert.equal(current.r.loadout.ammo[cal], cap, id);
      assert.deepEqual(current.store.stash(home.id), {});
    }
  }
});

test('an oversized stash stays intact even when starting with an empty reserve', async () => {
  const { cal, clip } = WEAPONS.pistol, rounds = AMMO_MAX[cal] + clip + 1;
  const data = seed('take', rounds), page = await open(data);
  const before = structuredClone([page.r.loadout, data]);
  assert.equal(await page.moveSafe(home, 'pistol', 'take'), false);
  assert.deepEqual([page.r.loadout, data], before);
  owner(await open(data), false, rounds);
});

test('one round over shared capacity refuses the whole move and a retry preserves both clips', async () => {
  const { cal, clip } = WEAPONS.pistol, cap = AMMO_MAX[cal], smgClip = WEAPONS.smg.clip;
  const data = seed('store'), page = await open(data);
  assert.equal(await page.store.setStash(home.id, { pistol: [0, clip + 1], smg: [0, smgClip] }), true);
  assert.equal(await page.moveSafe(home, 'smg', 'take'), true);
  const { loadout, armoryGear } = page.r;
  assert.equal(addAmmo(loadout, cal, cap), cap);
  assert.equal(armoryGear.save(loadout), true);
  const before = structuredClone([loadout, armoryGear.paid, page.store.state, data]);
  assert.equal(await page.moveSafe(home, 'pistol', 'take'), false);
  assert.deepEqual([loadout, armoryGear.paid, page.store.state, data], before);
  const retry = await open(data);
  assert.deepEqual(retry.store.stash(home.id), { pistol: [0, clip + 1] });
  assert.equal(retry.r.loadout.owned.pistol, false);
  assert.equal(retry.r.loadout.clip.smg, smgClip);
  assert.equal(retry.r.loadout.ammo[cal], cap);
  retry.r.loadout.ammo[cal]--;
  assert.equal(await retry.moveSafe(home, 'pistol', 'take'), true);
  assert.equal(retry.r.loadout.weapon, 'smg');
  for (const current of [retry, await open(data)]) {
    assert.equal(current.r.loadout.clip.smg, smgClip);
    assert.equal(current.r.loadout.clip.pistol, clip);
    assert.equal(current.r.loadout.ammo[cal], cap);
    assert.deepEqual(current.store.stash(home.id), {});
  }
});

test('shared reserves stay on the player and a refused move preserves selection and reload state', async () => {
  const data = seed('store'), page = await open(data);
  equip(page);
  const l = page.r.loadout;
  giveWeapon(l, 'smg', 30);
  l.ammo['9mm'] = 38;
  l.reload = 0.6;
  l.reloadTotal = 1;
  const before = structuredClone(l);
  const write = page.store.storage.setItem;
  page.store.storage.setItem = (k, v) => { if (k !== HOMES_KEY) write(k, v); };
  assert.equal(await page.moveSafe(home, 'pistol', 'store'), false);
  assert.deepEqual(l, before);
  page.store.storage.setItem = write;
  assert.equal(await page.moveSafe(home, 'pistol', 'store'), true);
  assert.equal(l.weapon, 'fist');
  assert.equal(l.reload, 0);
  assert.equal(l.ammo['9mm'], 38);
  assert.deepEqual(page.store.stash(home.id).pistol, [0, 9]);
  assert.equal(await page.moveSafe(home, 'pistol', 'take'), true);
  assert.equal(roundsOf(l, 'pistol'), 47);
  assert.equal(roundsOf((await open(data)).r.loadout, 'pistol'), 47);
});

test('one recovering tab cannot retire a different session’s receipt', async () => {
  const a = seed('take'), b = { local: a.local, session: new Map() };
  const raw = JSON.parse(a.local.get(HOMES_KEY));
  raw.stash[home.id].bat = [1, 0];
  a.local.set(HOMES_KEY, JSON.stringify(raw));
  for (const [data, item] of [[a, 'pistol'], [b, 'bat']]) {
    const page = await open(data);
    const session = page.r.armoryGear.storage, write = session.setItem;
    session.setItem = (key, text) => { if (JSON.parse(text).safeMove) write(key, text); };
    assert.equal(await page.moveSafe(home, item, 'take'), true);
  }
  assert.equal(JSON.parse(a.local.get(HOMES_KEY)).safeMoves.length, 2);
  const first = await open(a);
  owner(first, true);
  assert.equal(await first.moveSafe(home, 'pistol', 'store'), true);
  assert.equal(JSON.parse(a.local.get(HOMES_KEY)).safeMoves.length, 1);
  const second = await open(b);
  assert.equal(second.r.loadout.owned.bat, true);
  assert.equal(await second.moveSafe(home, 'bat', 'store'), true);
  assert.equal(JSON.parse(a.local.get(HOMES_KEY)).safeMoves, undefined);
  const final = await open(a);
  assert.deepEqual(final.store.stash(home.id), { pistol: [0, 9], bat: [1, 0] });
  assert.equal(final.r.loadout.owned.pistol, false);
  assert.equal((await open(b)).r.loadout.owned.bat, false);
});

test('a refused receipt cleanup survives a normal save and reload without consuming another receipt', async () => {
  const data = seed('take'), unrelated = 'a'.repeat(32);
  const raw = JSON.parse(data.local.get(HOMES_KEY));
  raw.safeMoves = [unrelated];
  data.local.set(HOMES_KEY, JSON.stringify(raw));
  const page = await open(data);
  const local = page.store.storage, write = local.setItem;
  let dropped = false;
  local.setItem = (key, value) => {
    if (key === HOMES_KEY && !data.local.has(TRANSACTION)) { dropped = true; return; }
    write(key, value);
  };
  assert.equal(await page.moveSafe(home, 'pistol', 'take'), true);
  assert.ok(dropped);
  assert.equal(JSON.parse(data.local.get(HOMES_KEY)).safeMoves.length, 2);
  const saved = await open(data);
  owner(saved, true);
  saved.r.loadout.armor = 23;
  assert.equal(saved.r.armoryGear.save(saved.r.loadout), true);
  const next = await open(data);
  owner(next, true);
  assert.equal(await next.moveSafe(home, 'pistol', 'store'), true);
  assert.deepEqual(JSON.parse(data.local.get(HOMES_KEY)).safeMoves, [unrelated]);
  const reopened = await open(data);
  owner(reopened, false);
  assert.equal(reopened.r.loadout.armor, 23);
});

test('lost acknowledgements commit once and stale pagehide cannot bring back deposited gear', async () => {
  const data = seed('store'), stale = await open(data);
  equip(stale);
  const page = await open(data);
  for (const target of [page.r.armoryGear.storage, page.store.storage]) {
    const write = target.setItem;
    target.setItem = (key, value) => {
      write(key, value);
      if (key === GEAR || key === HOMES_KEY) throw new Error('after write');
    };
  }
  assert.equal(await page.moveSafe(home, 'pistol', 'store'), true);
  assert.equal(stale.r.armoryGear.save(stale.r.loadout), false);
  owner(await open(data), false);
});

test('a starter home is registered with its first deposit and ordinary pickups stay temporary', async () => {
  const data = seed('store');
  data.local.delete(HOMES_KEY);
  const starter = { ...home, market: false };
  const page = await open(data);
  page.byId.set(starter.id, starter);
  giveWeapon(page.r.loadout, 'smg', 18);
  page.r.armoryGear.save(page.r.loadout);
  assert.equal((await open(data)).r.loadout.owned.smg, false);
  assert.equal(await page.moveSafe(starter, 'smg', 'store'), true);
  const next = await open(data);
  assert.deepEqual(next.store.state.owned, [starter.id]);
  assert.deepEqual(next.store.stash(starter.id).smg, [0, 18]);
  assert.equal(await next.moveSafe(home, 'smg', 'take'), true);
  const recovered = await open(data);
  assert.equal(recovered.r.loadout.owned.smg, true);
  assert.equal(roundsOf(recovered.r.loadout, 'smg'), 18);
  assert.deepEqual(recovered.store.state.stash, {});
});
