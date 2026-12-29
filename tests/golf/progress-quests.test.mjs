import test from 'node:test';
import assert from 'node:assert/strict';
import { beginProgress, progressLocks, readProgress, CODE_KEY, GENERATION, JOURNAL } from '../../public/golf/js/progress-session.js';
import { FirstTeeFavor, FIRST_TEE_FAVOR_KEY as favorKey } from '../../public/golf/js/first-tee-favor.js';
import { CircuitTrial, circuitVehicle, CIRCUIT_BEST_KEY as bestKey } from '../../public/golf/js/circuit.js';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { NeighborGreeting } from '../../public/golf/js/neighbor.js';
import { POSTCARDS, PostcardTrail } from '../../public/golf/js/postcard-trail.js';
import { LakeTrip } from '../../public/golf/js/lake-trip.js';
import { recordWin } from '../../public/golf/js/sparring-view.js';
import { Crime } from '../../public/golf/js/local-crime.js';
import { GUNS } from '../../public/golf/js/local-guns.js';
import { LocalWallet, WALLET_KEY } from '../../public/golf/js/roam-economy.js';

// The other tab changes the backing map without delivering storage events.
const nextGeneration = JSON.stringify({ revision: 1, account: 1 });
function tabStorage(values = {}) {
  const data = values instanceof Map ? values : new Map(Object.entries(values));
  return {
    data, reads: [], writes: [],
    getItem(key) { this.reads.push(key); return data.get(key) ?? null; },
    setItem(key, value) { this.writes.push(key); data.set(key, value); },
    removeItem(key) { this.writes.push(key); data.delete(key); },
  };
}

async function openTab(values, locks) {
  const storage = tabStorage(values);
  assert.equal(await beginProgress(storage, locks), 'ready');
  if (locks) assert.equal(progressLocks(storage), locks);
  return storage;
}

function otherTab(storage) {
  return openTab(storage.data, progressLocks(storage));
}

function car() {
  const vehicle = { id: 1, health: 100, x: 0, y: 0, z: 0, speed: 0, heading: 0 };
  const kind = Object.keys(VEHICLES).find(kind => circuitVehicle({ ...vehicle, kind }));
  assert.ok(kind);
  return { ...vehicle, kind };
}

const favorPlan = { board: [0, 0], pickup: [8, 0], bay: [0, 0], bayRadius: 2 };
function runFavor(storage, favor = new FirstTeeFavor(favorPlan, storage)) {
  const walker = { mode: 'foot', health: 100, x: 0, z: 0 };
  const ride = car(), driver = { ...walker, mode: 'vehicle', vehicleId: ride.id };
  assert.equal(favor.interact('brief', walker).event, 'started');
  assert.equal(favor.step(8, driver, ride).event, 'vehicle-ready');
  assert.equal(favor.interact('collect', { ...walker, x: 8 }).event, 'collected');
  assert.equal(favor.step(12, driver, ride).event, 'parked');
  return () => favor.interact('deliver', walker);
}

test('First Tee turn-in cannot merge or overwrite another generation, even with the same code', async () => {
  const storage = await openTab({ [CODE_KEY]: 'A' });
  const deliver = runFavor(storage);
  storage.reads.length = 0;
  storage.data.set(GENERATION, nextGeneration);
  const other = JSON.stringify({ bestSeconds: 5, unlocked: true });
  storage.data.set(favorKey, other);
  const result = deliver();
  assert.equal(result.bestSeconds, 20);
  assert.equal(result.newlyUnlocked, true);
  assert.equal(result.saved, false);
  assert.equal(new FirstTeeFavor({}, storage).unlocked, false);
  assert.ok(!storage.reads.includes(favorKey));
  assert.deepEqual(storage.writes, []);
  assert.equal(storage.data.get(favorKey), other);
});

test('guest turn-in merges the faster time and an unbound single-record adapter still works', async () => {
  const storage = await openTab();
  const deliver = runFavor(storage);
  storage.data.set(favorKey, JSON.stringify({ bestSeconds: 9, unlocked: true }));
  assert.equal(deliver().newBest, false);
  assert.deepEqual(storage.writes, [favorKey]);
  assert.deepEqual(JSON.parse(storage.data.get(favorKey)), { bestSeconds: 9, unlocked: true });

  let value = null;
  const single = { getItem: () => value, setItem: (_, text) => { value = text; } };
  assert.equal(runFavor(single)().newBest, true);
  assert.deepEqual(JSON.parse(value), { bestSeconds: 20, unlocked: true });
  assert.equal(new FirstTeeFavor({}, single).bestSeconds, 20);
});

test('repeating First Tee after a quota error still reports the session-only result', async () => {
  const storage = await openTab();
  storage.setItem = () => { throw new Error('quota'); };
  const favor = new FirstTeeFavor(favorPlan, storage);
  assert.equal(runFavor(storage, favor)().saved, false);
  assert.equal(favor.storage, null);
  const repeat = runFavor(storage, favor)();
  assert.equal(repeat.saved, false);
  assert.equal(repeat.bestSeconds, 20);
  assert.equal(repeat.newlyUnlocked, false);
  assert.equal(storage.data.has(favorKey), false);
});

function race(storage) {
  const gate = z => ({ pos: [0, z], y: 0, forward: [0, -1], right: [1, 0], halfWidth: 4 });
  const trial = new CircuitTrial({ id: 'park-lane-circuit', gates: [gate(0), gate(-10)] }, () => storage);
  const ride = { ...car(), z: .5, speed: 10 };
  assert.ok(trial.start(ride));
  assert.equal(trial.step(.1, { ...ride, z: -.5 }), 'go');
  for (let z = -1.5; z > -10; z--) trial.step(.1, { ...ride, z });
  return { trial, finish: () => trial.step(.1, { ...ride, z: -10.5 }) };
}

test('a circuit with no storage keeps the in-memory record and flags the unsaved best', () => {
  const { trial, finish } = race(null);
  assert.equal(finish(), 'record');
  assert.equal(trial.bestMs, 1000);
  assert.equal(trial.result.saved, false);
});

test('a code change between gates protects the synced time and leaves the local ghost writable', async () => {
  const storage = await openTab({ [CODE_KEY]: 'A', [bestKey]: '2000' });
  const { trial, finish } = race(storage);
  assert.equal(trial.bestMs, 2000);
  storage.reads.length = 0;
  storage.data.set(CODE_KEY, 'B');
  storage.data.set(bestKey, '900');
  assert.equal(finish(), 'record');
  assert.equal(trial.result.bestDeltaMs, -1000);
  assert.equal(trial.result.saved, false);
  assert.ok(!storage.reads.includes(bestKey));
  assert.equal(storage.data.get(bestKey), '900');
  assert.deepEqual(storage.writes, [bestKey + '.replay']);
});

test('arrival after a switch keeps the discovery in the old session only', async () => {
  const key = 'cta.localFavorites.v1';
  const storage = await openTab({ [key]: '["coffee"]' });
  const greeting = new NeighborGreeting(() => storage);
  assert.equal(greeting.progress.count, 1);
  let notice;
  const roam = { town: { waypoint: 'library' }, hud: { toast(text) { notice = text; } } };
  greeting.route = { id: 'library' };
  greeting.arrive(roam, 'library');
  assert.deepEqual(JSON.parse(storage.data.get(key)), ['coffee', 'library']);
  roam.town.waypoint = 'gallery';
  greeting.route = { id: 'gallery' };
  storage.data.set(GENERATION, nextGeneration);
  storage.data.set(key, '["pizza"]');
  greeting.arrive(roam, 'gallery');
  assert.equal(greeting.progress.count, 3);
  assert.match(notice, /session only/);
  assert.equal(new NeighborGreeting(() => storage).progress.count, 0);
  assert.deepEqual(storage.writes, [key]);
  assert.equal(storage.data.get(key), '["pizza"]');
});

// Only the frame encoder and UI are synthetic. Use the real shutter, deferred
// finish and album paths, including the album's reads of the other cards.
function takeCard(storage, encode) {
  const site = POSTCARDS[0];
  const roam = {
    player: { mode: 'foot', x: site.pos[0], z: site.pos[1] }, cam: { yaw: site.yaw, pitch: 0 },
    town: { state: {} }, renderer: { domElement: {} }, hud: { emit() {}, open() {} }, paused: true, sfx() {},
  };
  let status;
  const trail = new PostcardTrail(roam, (_, props) => {
    if (props?.role === 'status') status = props.text;
    return { focus() {} };
  }, () => storage, encode);
  trail.track(site);
  trail.interact();
  trail.interact();
  assert.equal(trail.pending.score, 100);
  trail.finishFrame();
  assert.equal(trail.pending, null);
  return { cards: trail.cards, status };
}

test('switch during deferred postcard encoding hides the other album and reports the failed save', async () => {
  const storage = await openTab({ [CODE_KEY]: 'A' });
  const prefix = 'cta.postcard.v1.';
  const { cards, status } = takeCard(storage, () => {
    storage.data.set(CODE_KEY, 'B');
    storage.data.set(prefix + POSTCARDS[1].id, '{"score":42,"photo":"data:image/jpeg;base64,"}');
    return 'synthetic';
  });
  assert.deepEqual([...cards.keys()], [POSTCARDS[0].id]);
  assert.match(status, /Saved for this session only/);
  assert.ok(!storage.reads.some(key => key.startsWith(prefix)));
  assert.deepEqual(storage.writes, []);
});

test('postcards save in an unchanged guest session and still report quota failures', async () => {
  const storage = await openTab();
  const key = 'cta.postcard.v1.' + POSTCARDS[0].id;
  const { status } = takeCard(storage, () => 'synthetic');
  assert.doesNotMatch(status, /session only/);
  assert.deepEqual(JSON.parse(storage.data.get(key)), { score: 100, photo: 'synthetic' });
  storage.setItem = () => { throw new Error('quota'); };
  const retry = takeCard(storage, () => 'retry');
  assert.match(retry.status, /Saved for this session only/);
  assert.equal(retry.cards.get(POSTCARDS[0].id).photo, 'retry');
  assert.equal(JSON.parse(storage.data.get(key)).photo, 'synthetic');
  assert.match(takeCard(null, () => 'offline').status, /Saved for this session only/);
});

test('boat finishes compare against the current best only while the original tab is current', async () => {
  const key = 'cta.boat.lake.v1';
  const storage = await openTab({ [key]: '50' });
  const trip = new LakeTrip({ world: {} }, () => storage);
  trip.route = { id: 'lake' };
  trip.state = { elapsed: 55 };
  trip.finish();
  assert.equal(trip.record, false);
  trip.state.elapsed = 45;
  trip.finish();
  assert.equal(storage.data.get(key), '45');
  storage.reads.length = 0;
  storage.data.set(GENERATION, nextGeneration);
  storage.data.set(key, '30');
  trip.state.elapsed = 40;
  trip.finish();
  assert.equal(trip.record, true);
  assert.equal(trip.recordSaved, false);
  assert.ok(!storage.reads.includes(key));
  assert.deepEqual(storage.writes, [key]);
  assert.equal(storage.data.get(key), '30');
});

test('a switch starting inside the sparring counter read blocks its increment', async () => {
  const key = 'cta.sparring.wins.v1.1';
  const storage = await openTab({ [key]: '3' });
  assert.equal(recordWin(1, storage), true);
  assert.equal(storage.data.get(key), '4');
  const get = storage.getItem.bind(storage);
  storage.getItem = name => {
    const value = get(name);
    if (name === key) storage.data.set(JOURNAL, 'pending');
    return value;
  };
  assert.equal(recordWin(1, storage), false);
  storage.reads.length = 0;
  assert.equal(recordWin(1, storage), false);
  assert.ok(!storage.reads.includes(key));
  assert.deepEqual(storage.writes, [key]);
  assert.equal(storage.data.get(key), '4');
});

const arsenalKey = 'cta.arsenal.v1';
const initial = { owned: ['glock'], gun: 'glock', rounds: { glock: 7 }, stash: 1 };
const item = { ...GUNS.find(g => g.id !== 'glock' && g.mag > 1), price: 12 };

// Each origin shares page leases and queues conflicting requests by name.
// Keep the exclusive locks in grant order so writes can check both scopes.
function lockManager() {
  const queued = new Set(), held = new Set();
  return {
    held,
    request(name, options, grant) {
      if (typeof options === 'function') { grant = options; options = {}; }
      const { mode = 'exclusive', signal } = options;
      const blockers = [...queued].filter(l => l.name === name && (mode === 'exclusive' || l.mode === 'exclusive'));
      const lease = { name, mode };
      const result = Promise.all(blockers.map(l => l.done)).then(async () => {
        signal?.throwIfAborted();
        if (mode === 'exclusive') held.add(name);
        try { return await grant({ name, mode }); }
        finally { if (mode === 'exclusive') held.delete(name); }
      });
      const release = () => queued.delete(lease);
      lease.done = result.then(release, release);
      queued.add(lease);
      return result;
    },
  };
}

// Hold the wallet as another tab would. Signal when the buyer has actually
// requested it, after the asynchronous grant of the outer account lock.
function blockWallet(storage) {
  const locks = progressLocks(storage);
  let release, queued;
  const gate = new Promise(resolve => { release = resolve; });
  const waiting = new Promise(resolve => { queued = resolve; });
  const holder = locks.request(WALLET_KEY, () => gate);
  return {
    waiting,
    lock(work) {
      const pending = locks.request(WALLET_KEY, work);
      queued();
      return pending;
    },
    resume() { release(); return holder; },
  };
}

// Inherit the real constructor. Skip only scene, DOM and input setup.
class TestShop extends Crime {
  mount() {}
}

function atShop(storage, { lock, locks } = {}) {
  const wallet = new LocalWallet(storage, lock);
  const messages = [], shown = [];
  const roam = { wallet, hud: { setCash() {}, toast(text) { messages.push(text); } } };
  const shop = locks === undefined ? new TestShop(roam, () => storage) : new TestShop(roam, () => storage, locks);
  Object.assign(shop, {
    draw(on, alreadySaved) { shown.push([on, alreadySaved]); },
    showWeed() { shown.push('stash'); }, showShop() { shown.push('shop'); },
  });
  return { shop, wallet, messages, shown };
}

test('purchase waiting for the wallet cannot charge or grant after a switch, or read the new portfolio', async () => {
  const stocks = 'cta.portfolio.v1';
  const storage = await openTab({
    [CODE_KEY]: 'A', [stocks]: '{"A":{"shares":2}}', [arsenalKey]: JSON.stringify(initial),
  }, lockManager());
  const blocked = blockWallet(storage);
  const { shop, wallet, messages } = atShop(storage, blocked);
  assert.equal(shop.read(stocks).A.shares, 2);
  assert.equal(shop.stash, 1);
  const purchase = shop.buyStash('Item', 12);
  await blocked.waiting;
  storage.data.set(CODE_KEY, 'B');
  storage.data.set(arsenalKey, '{"stash":9}');
  storage.data.set(WALLET_KEY, '{"cash":400}');
  storage.data.set(stocks, '{"B":{"shares":4}}');
  const replacement = new Map(storage.data);
  await blocked.resume();
  assert.equal(await purchase, false);
  assert.equal(wallet.cash, 100);
  assert.equal(shop.stash, 1);
  assert.deepEqual(shop.read(stocks), {});
  assert.deepEqual(shop.read(arsenalKey), {});
  assert.deepEqual(storage.writes, []);
  assert.deepEqual(storage.data, replacement);
  assert.equal(messages.length, 1);
  assert.match(messages[0], /interrupted/);
});

test('the arsenal writer rechecks after serialization and still propagates quota exceptions', async () => {
  const storage = await openTab();
  const { shop } = atShop(storage);
  const set = storage.setItem;
  storage.setItem = () => { throw new Error('quota'); };
  assert.throws(() => shop.save(), /quota/);
  storage.setItem = set;
  shop.rounds.toJSON = () => { storage.data.set(GENERATION, nextGeneration); return {}; };
  assert.equal(shop.save(), false);
  assert.deepEqual(storage.writes, []);
});

function inventoryOf({ owned, gun, rounds, stash }) {
  return { owned, gun, rounds, stash };
}

test('the real shop rejects damaged ownership before recovery and never replaces the evidence', async () => {
  const raw = ' { "owned": {"length":1}, "stash": 7 } ';
  const storage = await openTab({ [arsenalKey]: raw, [WALLET_KEY]: '{"cash":100}' });
  let pause = false, resume;
  const wallet = new LocalWallet(storage, work => pause
    ? new Promise(resolve => { resume = () => resolve(work()); }) : work());
  const notices = [], rows = [];
  const hud = { setCash() {}, toast(text) { notices.push(text); } };
  const shop = new TestShop({ wallet, hud }, () => storage);
  // Exercise showShop itself, including the catalogue loop after recovery.
  shop.shop = {
    style: { display: 'none' }, append(row) { rows.push(row); },
    ownerDocument: { createElement() { return { style: {} }; } },
  };
  shop.showShop();
  shop.showWeed();
  shop.inventory();
  assert.equal(rows.length, 0);
  assert.equal(shop.shop.style.display, 'none');
  assert.match(notices.at(-1), /damaged/i);
  assert.equal(await shop.save(), false);
  assert.equal(storage.data.get(arsenalKey), raw);
  assert.deepEqual(storage.writes, []);

  const recovered = JSON.stringify(initial);
  storage.data.set(arsenalKey, recovered);
  shop.showShop();
  assert.equal(shop.shop.style.display, 'block');
  assert.equal(rows.length, GUNS.length + 2);
  assert.ok(rows.some(row => row.textContent.includes('owned (equip)')));
  assert.deepEqual(inventoryOf(shop), initial);
  assert.equal(storage.data.get(arsenalKey), recovered);
  assert.deepEqual(storage.writes, []);

  pause = true;
  shop.rounds.glock--;
  const pending = shop.save();
  shop.showShop();
  assert.equal(shop.rounds.glock, 6);
  resume();
  assert.equal(await pending, true);
  assert.equal(JSON.parse(storage.data.get(arsenalKey)).rounds.glock, 6);
});

test('malformed arsenal records block saves and both shop writers without debiting', async () => {
  for (const raw of [
    '{', 'null', '[]', '{"owned":{"length":1}}', '{"owned":"glock"}',
    '{"owned":["toString"]}', '{"owned":["glock","glock"]}', '{"gun":"unknown"}',
    '{"owned":["glock",["glock"]]}', '{"gun":{"id":"glock"}}', '{"stash":{"count":1}}',
    '{"rounds":{"glock":null}}', '{"rounds":{"glock":[1]}}', '{"rounds":{"glock":{"count":1}}}',
    '{"rounds":{"glock":"0"}}', '{"stash":1.5}', '{"stash":0,"extra":false}', '{"__proto__":{}}',
    JSON.stringify({ ...initial, preview: { visible: true } }),
    JSON.stringify({ ...initial, rounds: { ...initial.rounds, [item.id]: 0 } }),
    JSON.stringify({ owned: [item.id], rounds: { glock: 1 } }),
    JSON.stringify({ owned: [item.id], gun: 'glock' }),
    JSON.stringify({ owned: ['glock'], gun: item.id }),
    JSON.stringify({ owned: ['glock', item.id], rounds: { [item.id]: item.mag + 1 } }),
    '{"rounds":[]}', '{"rounds":{"unknown":0}}', '{"rounds":{"glock":-1}}',
    '{"rounds":{"glock":1.5}}', '{"rounds":{"glock":9007199254740992}}',
    '{"stash":"3"}', '{"stash":-1}', '{"stash":9007199254740992}',
  ]) {
    const storage = await openTab({ [arsenalKey]: raw, [WALLET_KEY]: '{"cash":100}' });
    const before = new Map(storage.data);
    const { shop, wallet, shown, messages } = atShop(storage);
    assert.equal(shop.refreshInventory(), false, raw);
    assert.equal(await shop.save(), false, raw);
    assert.equal(await shop.buyGun(item), false, raw);
    assert.match(messages.at(-1), /damaged/i);
    assert.equal(await shop.buyStash('Item', 12), false, raw);
    assert.match(messages.at(-1), /damaged/i);
    assert.equal(wallet.cash, 100);
    assert.deepEqual(shown, []);
    assert.deepEqual(storage.writes, []);
    assert.deepEqual(storage.data, before);
  }
});

test('optional fields and older inventory records load without a startup rewrite', async () => {
  for (const saved of [
    {}, { stash: 2 }, { rounds: { glock: 0 } },
    { owned: [item.id], rounds: { [item.id]: item.mag } },
    { ...initial, owned: [...initial.owned, item.id], gun: item.id },
  ]) {
    const raw = JSON.stringify(saved);
    const storage = await openTab({ [arsenalKey]: raw });
    const { shop } = atShop(storage);
    assert.equal(shop.refreshInventory(), true);
    assert.equal(shop.stash, saved.stash ?? 0);
    assert.equal(shop.gun, saved.gun ?? saved.owned?.[0] ?? 'glock');
    if (saved.rounds) assert.deepEqual(shop.rounds, saved.rounds);
    assert.deepEqual(storage.writes, []);
    assert.equal(storage.data.get(arsenalKey), raw);
  }
});

test('nonstarter defaults survive a purchase and reopening without adding starter ammo', async () => {
  for (const fields of [{}, { gun: item.id }, { rounds: { [item.id]: 0 } }]) {
    const raw = JSON.stringify({ owned: [item.id], ...fields });
    const storage = await openTab({ [arsenalKey]: raw }, lockManager());
    const { shop } = atShop(storage);
    const expected = { owned: [item.id], gun: item.id, rounds: fields.rounds ?? {}, stash: 0 };
    assert.deepEqual(inventoryOf(shop), expected);
    assert.equal(storage.data.get(arsenalKey), raw);
    assert.deepEqual(storage.writes, []);
    assert.equal(await shop.buyStash('Item', 12), true);
    const after = { ...expected, stash: 1 };
    assert.deepEqual(JSON.parse(storage.data.get(arsenalKey)), after);
    const reopened = atShop(await otherTab(storage));
    assert.deepEqual(inventoryOf(reopened.shop), after);
    assert.equal(reopened.wallet.cash, 88);
  }
});

test('runtime display fields are ignored but never persisted with starter equipment', async () => {
  const storage = await openTab({ [arsenalKey]: JSON.stringify(initial) });
  const { shop } = atShop(storage);
  shop.preview = { visible: true };
  assert.equal(shop.canOpenInventory(), true);
  shop.rounds.glock--;
  assert.equal(await shop.save(), true);
  assert.deepEqual(JSON.parse(storage.data.get(arsenalKey)), { ...initial, rounds: { glock: 6 } });
  const guest = atShop(null);
  guest.shop.preview = { visible: true };
  assert.equal(guest.shop.canOpenInventory(), true);
  assert.equal(await guest.shop.buyStash('Item', 12), true);
  assert.equal(guest.wallet.cash, 88);
  assert.equal(guest.shop.stash, 1);
});

test('a queued purchase cannot legitimize unowned ammo written by another tab', async () => {
  const storage = await openTab({ [arsenalKey]: JSON.stringify(initial), [WALLET_KEY]: '{"cash":100}' }, lockManager());
  const blocked = blockWallet(storage);
  const { shop, wallet, shown, messages } = atShop(storage, blocked);
  const pending = shop.buyGun(item);
  await blocked.waiting;
  const damaged = JSON.stringify({ ...initial, rounds: { glock: 7, [item.id]: 0 } });
  storage.data.set(arsenalKey, damaged);
  const before = new Map(storage.data);
  await blocked.resume();
  assert.equal(await pending, false);
  assert.match(messages.at(-1), /damaged/i);
  assert.equal(wallet.cash, 100);
  assert.deepEqual(inventoryOf(shop), initial);
  assert.deepEqual(shown, []);
  assert.deepEqual(storage.writes, []);
  assert.deepEqual(storage.data, before);
});

test('a queued purchase rereads the arsenal and leaves newly damaged bytes untouched', async () => {
  const storage = await openTab({ [arsenalKey]: JSON.stringify(initial) }, lockManager());
  const blocked = blockWallet(storage);
  const { shop, wallet, messages } = atShop(storage, blocked);
  const pending = shop.buyStash('Item', 12);
  await blocked.waiting;
  const damaged = '{"owned":{"length":1}}';
  storage.data.set(arsenalKey, damaged);
  await blocked.resume();
  assert.equal(await pending, false);
  assert.match(messages.at(-1), /damaged/i);
  assert.equal(wallet.cash, 100);
  assert.equal(shop.refreshInventory(), false);
  assert.deepEqual(inventoryOf(shop), initial);
  assert.deepEqual(storage.writes, []);
  assert.equal(storage.data.get(arsenalKey), damaged);
});

test('the last safe stash increment succeeds and the next one cannot charge or write', async () => {
  const storage = await openTab({
    [arsenalKey]: JSON.stringify({ stash: Number.MAX_SAFE_INTEGER - 1 }),
  }, lockManager());
  const { shop, wallet } = atShop(storage);
  assert.equal(await shop.buyStash('Item', 12), true);
  assert.equal(shop.stash, Number.MAX_SAFE_INTEGER);
  const before = new Map(storage.data);
  storage.writes.length = 0;
  assert.equal(await shop.buyStash('Item', 12), false);
  assert.deepEqual(storage.writes, []);
  assert.deepEqual(storage.data, before);
  assert.equal(wallet.cash, 88);
  const reopened = atShop(await otherTab(storage));
  assert.equal(reopened.shop.stash, Number.MAX_SAFE_INTEGER);
  assert.equal(reopened.wallet.cash, 88);
});

test('unsafe and over-capacity ammo cannot be purchased or saved', async () => {
  const storage = await openTab({ [arsenalKey]: JSON.stringify(initial) }, lockManager());
  const { shop, wallet } = atShop(storage);
  for (const mag of [item.mag + 1, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(await shop.buyGun({ ...item, mag }), false);
    assert.equal(wallet.cash, 100);
    assert.deepEqual(inventoryOf(shop), initial);
  }
  shop.rounds.glock = Number.MAX_SAFE_INTEGER + 1;
  assert.equal(await shop.save(), false);
  assert.deepEqual(storage.writes, []);
  assert.equal(storage.data.get(arsenalKey), JSON.stringify(initial));
});

test('standalone equipment saves still work with a single unbound record and no wallet', () => {
  let record = JSON.stringify(initial);
  const adapter = { getItem: () => record, setItem: (_, text) => { record = text; } };
  const shop = new TestShop({ hud: { toast() {} } }, () => adapter);
  assert.deepEqual(inventoryOf(shop), initial);
  shop.rounds.glock--;
  assert.equal(shop.save(), true);
  assert.deepEqual(JSON.parse(record), { ...initial, rounds: { glock: 6 } });
});

test('a storage-free guest keeps both sides of the purchase in memory', async () => {
  const { wallet, shop, messages } = atShop(null);
  assert.equal(await shop.buyStash('Item', 12), true);
  assert.equal(wallet.cash, 88);
  assert.equal(shop.stash, 1);
  assert.match(messages.at(-1), /session only/);
  assert.equal(await shop.buyGun(item), true);
  assert.equal(wallet.cash, 76);
  assert.equal(shop.gun, item.id);
  assert.equal(await shop.buyGun(item), true);
  assert.equal(wallet.cash, 76, 'equipping an owned item costs nothing');
});

for (const action of ['stash', 'gun']) {
  test('an opened guest without Web Locks refuses a ' + action + ' purchase without writing any records', async () => {
    const storage = await openTab({
      [WALLET_KEY]: ' { "cash": 81, "readyAt": 1000 } ',
      [arsenalKey]: JSON.stringify(initial),
    }, null);
    assert.equal(progressLocks(storage), null);
    const before = new Map(storage.data);
    const { wallet, shop, shown, messages } = atShop(storage);
    const paid = await (action === 'gun' ? shop.buyGun(item) : shop.buyStash('Item', 12));
    assert.equal(paid, false);
    assert.equal(wallet.storage, storage);
    assert.equal(wallet.cash, 81);
    assert.equal(wallet.readyAt, 1000);
    assert.deepEqual(inventoryOf(shop), initial);
    assert.deepEqual(shown, []);
    assert.equal(messages.length, 1);
    assert.match(messages[0], /Could not verify purchase/);
    assert.deepEqual(storage.writes, []);
    assert.deepEqual(storage.data, before);
  });
}

test('a replacement after staging cannot be debited or overwritten by the rollback', async () => {
  const storage = await openTab({ [CODE_KEY]: 'A', [arsenalKey]: JSON.stringify(initial) }, lockManager());
  const { wallet, shop, messages, shown } = atShop(storage);
  const replacement = new Map([
    [CODE_KEY, 'B'], [GENERATION, nextGeneration], [WALLET_KEY, '{"cash":420}'], [arsenalKey, '{"stash":9}'],
  ]);
  const set = storage.setItem;
  storage.setItem = (key, text) => {
    set.call(storage, key, text);
    if (key === arsenalKey) {
      storage.data.clear();
      for (const [k, v] of replacement) storage.data.set(k, v);
    }
  };
  assert.equal(await shop.buyGun(item), false);
  assert.ok(storage.writes.includes(arsenalKey));
  assert.deepEqual(storage.data, replacement);
  assert.deepEqual(inventoryOf(shop), initial);
  assert.equal(wallet.cash, 100);
  assert.deepEqual(shown, []);
  assert.match(messages.at(-1), /interrupted/);
});

test('both button promises handle a rejected lock and report failure without a grant', async () => {
  const storage = await openTab({}, lockManager());
  const { shop, wallet, messages, shown } = atShop(storage, {
    lock: () => Promise.reject(new Error('lock unavailable')),
  });
  assert.equal(await shop.buyGun(item), false);
  assert.equal(await shop.buyStash('Item', 12), false);
  assert.equal(wallet.cash, 100);
  assert.deepEqual(storage.writes, []);
  assert.deepEqual(shown, []);
  assert.equal(messages.length, 2);
  for (const text of messages) assert.match(text, /Could not verify purchase/);
});

test('a denied rollback fences the unpaid grant from the current tab and a reopened tab', async () => {
  const locks = lockManager();
  const storage = await openTab({ [CODE_KEY]: 'A', [arsenalKey]: JSON.stringify(initial) }, locks);
  const { wallet, shop, messages } = atShop(storage);
  const set = storage.setItem, refused = [];
  storage.setItem = (key, text) => {
    if (key === WALLET_KEY || text === JSON.stringify(initial)) {
      refused.push(key);
      throw new Error('quota');
    }
    set.call(storage, key, text);
  };
  assert.equal(await shop.buyStash('Item', 12), false);
  assert.deepEqual(refused, [WALLET_KEY, arsenalKey]);
  assert.match(messages.at(-1), /interrupted|verify purchase/i);
  assert.equal(shop.stash, 1);
  assert.equal(wallet.cash, 100);
  assert.equal(storage.data.has(WALLET_KEY), false);
  assert.notEqual(JSON.parse(readProgress(storage, arsenalKey))?.stash, 2);
  const other = tabStorage(storage.data);
  assert.equal(await beginProgress(other, locks), 'recovery');
  assert.equal(readProgress(other, arsenalKey), null);
  assert.equal(await atShop(other).shop.buyStash('Item', 12), false);
});

test('the account lock stays held while the wallet is queued and both records are saved', async () => {
  const locks = lockManager();
  const storage = await openTab({ [CODE_KEY]: 'A' }, locks);
  const blocked = blockWallet(storage);
  const events = [];
  const { shop } = atShop(storage, {
    locks: { async request(name, work) {
      events.push(name);
      try { return await locks.request(name, work); } finally { events.push('release'); }
    } },
    lock: blocked.lock,
  });
  const set = storage.setItem;
  storage.setItem = (key, text) => {
    if (key === arsenalKey || key === WALLET_KEY) events.push(key);
    set.call(storage, key, text);
  };
  const pending = shop.buyGun(item);
  assert.deepEqual(events, ['cta.save.v1']);
  await blocked.waiting;
  assert.ok(locks.held.has('cta.save.v1'));
  assert.equal(storage.data.has(WALLET_KEY), false);
  assert.equal(storage.data.has(arsenalKey), false);
  await blocked.resume();
  assert.equal(await pending, true);
  assert.equal(locks.held.size, 0);
  assert.equal(events[0], 'cta.save.v1');
  assert.equal(events.at(-1), 'release');
  assert.deepEqual(events.slice(1, -1).sort(), [arsenalKey, WALLET_KEY]);
});

const accountData = () => ({
  [CODE_KEY]: 'A', [WALLET_KEY]: '{"cash":100}', [arsenalKey]: JSON.stringify(initial),
});

test('a silently dropped consumption save keeps the original baseline for a locked retry', async () => {
  const locks = lockManager();
  const storage = await openTab(accountData(), locks);
  const before = new Map(storage.data), next = JSON.stringify({ ...initial, stash: 0 });
  const { shop, messages } = atShop(storage);
  const get = storage.getItem, set = storage.setItem;
  const attempts = [], checks = [];
  storage.setItem = (key, text) => {
    if (key === arsenalKey) { attempts.push([text, ...locks.held]); return; }
    set.call(storage, key, text);
  };
  storage.getItem = key => {
    if (key === arsenalKey && attempts.length) checks.push([...locks.held]);
    return get.call(storage, key);
  };

  // Observe the ordinary save started by the action without consuming twice.
  shop.say = { style: {} };
  const save = shop.save.bind(shop);
  let pending;
  shop.save = () => (pending = save());
  shop.smoke();
  assert.equal(await pending, false);
  assert.deepEqual(attempts, [[next, WALLET_KEY]]);
  assert.deepEqual(checks, [[WALLET_KEY]]);
  assert.match(messages.at(-1), /Inventory could not be saved/);
  assert.equal(shop.inventoryRaw, before.get(arsenalKey));
  assert.equal(shop.stash, 0);
  assert.deepEqual(storage.data, before);
  assert.equal(atShop(await otherTab(storage)).shop.stash, 1);

  storage.setItem = set;
  storage.getItem = get;
  assert.equal(await shop.save(), true);
  assert.equal(shop.inventoryRaw, next);
  assert.deepEqual(storage.writes, [arsenalKey]);
  assert.deepEqual(storage.data, new Map(before).set(arsenalKey, next));
  assert.equal(atShop(await otherTab(storage)).shop.stash, 0);
});

test('a guest rejects changed serialization and a retry cannot overwrite a newer inventory', async () => {
  const raw = JSON.stringify(initial);
  const storage = await openTab({ [arsenalKey]: raw }, null);
  const { shop } = atShop(storage);
  const set = storage.setItem;
  storage.setItem = (key, text) => set.call(storage, key, ' ' + text);
  shop.rounds.glock--;
  assert.equal(shop.save(), false);
  assert.equal(shop.inventoryRaw, raw);
  assert.equal(storage.data.get(arsenalKey), ' ' + JSON.stringify({ ...initial, rounds: { glock: 6 } }));

  storage.setItem = set;
  const other = atShop(await otherTab(storage));
  other.shop.stash--;
  assert.equal(other.shop.save(), true);
  const updated = new Map(storage.data);
  assert.equal(shop.save(), false);
  assert.deepEqual(storage.writes, [arsenalKey]);
  assert.deepEqual(storage.data, updated);
  assert.deepEqual(inventoryOf(shop), { ...initial, rounds: { glock: 6 }, stash: 0 });
});

test('an unreadable guest save can be reconciled without repeating the write', async () => {
  const raw = JSON.stringify(initial);
  const storage = await openTab({ [arsenalKey]: raw }, null);
  const { shop, messages } = atShop(storage);
  const get = storage.getItem;
  storage.getItem = key => {
    if (key === arsenalKey && storage.writes.includes(key)) throw new Error('readback unavailable');
    return get.call(storage, key);
  };
  shop.stash--;
  assert.equal(shop.save(), false);
  assert.equal(shop.inventoryRaw, raw);
  assert.match(messages.at(-1), /Inventory could not be saved/);
  storage.getItem = get;
  assert.equal(shop.refreshInventory(), true);
  assert.equal(shop.inventoryRaw, JSON.stringify({ ...initial, stash: 0 }));
  assert.equal(shop.save(), true);
  assert.deepEqual(storage.writes, [arsenalKey]);
});

test('matching inventory bytes cannot confirm a save across a generation switch during readback', async () => {
  const storage = await openTab(accountData(), lockManager());
  const { shop } = atShop(storage);
  const replacement = new Map(Object.entries({
    ...accountData(), [GENERATION]: nextGeneration, [arsenalKey]: JSON.stringify({ ...initial, stash: 9 }),
  }));
  const get = storage.getItem;
  let readback;
  storage.getItem = key => {
    const text = get.call(storage, key);
    if (key === arsenalKey && storage.writes.includes(key)) {
      readback = text;
      for (const [k, v] of replacement) storage.data.set(k, v);
    }
    return text;
  };
  shop.stash--;
  assert.equal(await shop.save(), false);
  assert.equal(readback, JSON.stringify({ ...initial, stash: 0 }));
  assert.equal(shop.inventoryRaw, JSON.stringify(initial));
  storage.reads.length = 0;
  assert.equal(await shop.save(), false);
  assert.ok(!storage.reads.includes(arsenalKey));
  assert.deepEqual(storage.writes, [arsenalKey]);
  assert.deepEqual(storage.data, replacement);
});

test('the constructor uses the admitted store manager across a queued switch and fresh purchase', async () => {
  // Supply the manager only to beginProgress. Serialize account operations
  // while allowing the session to hold its normal shared progress lock.
  const waits = [], walletEntries = [];
  const manager = lockManager(), request = manager.request;
  manager.request = (name, options, work) => {
    if (name === 'cta.save.v1') waits.push(options.signal);
    if (name === WALLET_KEY) walletEntries.push(manager.held.has('cta.save.v1'));
    return request(name, options, work);
  };
  const old = tabStorage(accountData());
  assert.equal(await beginProgress(old, manager), 'ready');
  assert.equal(progressLocks(old), manager);
  const stale = atShop(old);
  const replacement = {
    [CODE_KEY]: 'B', [GENERATION]: nextGeneration, [WALLET_KEY]: '{"cash":77}',
    [arsenalKey]: JSON.stringify({ ...initial, stash: 4 }),
  };
  let entered, resume;
  const started = new Promise(resolve => { entered = resolve; });
  const suspended = new Promise(resolve => { resume = resolve; });
  const switching = manager.request('cta.save.v1', async () => {
    entered();
    await suspended;
    for (const [key, value] of Object.entries(replacement)) old.data.set(key, value);
  });
  await started;
  assert.equal(manager.held.has('cta.save.v1'), true);
  waits.length = 0;
  const order = stale.shop.buyStash('Item', 12);
  assert.equal(waits.length, 1);
  assert.equal(waits[0].aborted, false);
  assert.deepEqual(walletEntries, []);
  resume();
  await switching;
  assert.equal(await order, false);
  assert.deepEqual(stale.shown, []);
  assert.equal(stale.wallet.cash, 100);
  assert.equal(stale.shop.stash, 1);
  for (const [key, value] of Object.entries(replacement)) assert.equal(old.data.get(key), value);
  assert.equal(readProgress(old, arsenalKey), null);

  const fresh = tabStorage(old.data);
  assert.equal(await beginProgress(fresh, manager), 'ready');
  const current = atShop(fresh);
  waits.length = walletEntries.length = 0;
  assert.equal(await current.shop.buyStash('Item', 12), true);
  assert.equal(waits.length, 1);
  assert.deepEqual(walletEntries, [true]);
  assert.equal(manager.held.has('cta.save.v1'), false);
  const reopened = atShop(await otherTab(fresh));
  assert.equal(reopened.wallet.cash, 65);
  assert.equal(reopened.shop.stash, 5);
});

test('denied shared lock admission protects a populated store independently of the memory guest', async () => {
  const storage = tabStorage(accountData());
  const before = new Map(storage.data);
  let denied = false;
  await beginProgress(storage, {
    async request() { denied = true; throw new Error('admission denied'); },
  });
  assert.equal(denied, true);
  assert.equal(readProgress(storage, WALLET_KEY), null);
  assert.equal(readProgress(storage, arsenalKey), null);
  const { shop, wallet, messages } = atShop(null);
  assert.equal(await shop.buyStash('Item', 12), true);
  assert.equal(wallet.cash, 88);
  assert.equal(shop.stash, 1);
  assert.match(messages.at(-1), /session only/);
  assert.deepEqual(storage.data, before);
});

test('closing a queued shop cancels the order and a double click cannot submit twice', async () => {
  const locks = lockManager();
  const storage = await openTab(accountData(), locks);
  let resume, requests = 0;
  const gate = new Promise(resolve => { resume = resolve; });
  const holder = locks.request('cta.save.v1', () => gate);
  const { shop, wallet, shown, messages } = atShop(storage, {
    locks: { request(name, work) {
      requests++;
      return locks.request(name, work);
    } },
  });
  shop.shop = { style: { display: 'block' }, firstChild: {} };
  const order = shop.buyGun(item);
  assert.equal(await shop.buyGun(item), false);
  assert.equal(requests, 1);
  assert.match(messages.at(-1), /in progress/);
  shop.shop.style.display = 'none';
  resume();
  await holder;
  assert.equal(await order, false);
  assert.equal(wallet.cash, 100);
  assert.equal(shop.purchasePending, false);
  assert.deepEqual(shown, []);
  assert.deepEqual(storage.writes, []);
});

test('closing after commit but before lock release cannot reopen the shop', async () => {
  const locks = lockManager();
  const storage = await openTab(accountData(), locks);
  let committed, release;
  const saved = new Promise(resolve => { committed = resolve; });
  const gate = new Promise(resolve => { release = resolve; });
  const { shop, shown } = atShop(storage, {
    locks: { request(name, work) {
      return locks.request(name, async () => {
        const result = await work();
        committed();
        await gate;
        return result;
      });
    } },
  });
  shop.shop = { style: { display: 'block' }, firstChild: {} };
  const order = shop.buyStash('Item', 12);
  await saved;
  assert.deepEqual([...locks.held], ['cta.save.v1']);
  assert.equal(JSON.parse(storage.data.get(WALLET_KEY)).cash, 88);
  assert.equal(JSON.parse(storage.data.get(arsenalKey)).stash, 2);
  shop.shop.style.display = 'none';
  release();
  assert.equal(await order, true);
  assert.deepEqual(shown, []);
  const reopened = atShop(await otherTab(storage));
  assert.equal(reopened.wallet.cash, 88);
  assert.equal(reopened.shop.stash, 2);
});

test('a wallet read failure immediately after the debit cannot split the two records', async () => {
  const storage = await openTab(accountData(), lockManager());
  const { shop, wallet, messages } = atShop(storage);
  const get = storage.getItem, set = storage.setItem;
  let armed = false, failed = false;
  storage.setItem = (key, text) => {
    set.call(storage, key, text);
    if (key === WALLET_KEY && JSON.parse(text).cash === 88) armed = true;
  };
  storage.getItem = key => {
    if (armed && !failed && key === WALLET_KEY) {
      failed = true;
      throw new Error('verification unavailable');
    }
    return get.call(storage, key);
  };
  const paid = await shop.buyStash('Item', 12);
  assert.equal(failed, true);
  assert.ok(!messages.some(text => /no cash was taken/i.test(text)));
  const reopened = atShop(await otherTab(storage));
  assert.equal(reopened.wallet.cash, paid ? 88 : 100);
  assert.equal(reopened.shop.stash, paid ? 2 : 1);
  assert.equal(wallet.cash, reopened.wallet.cash);
  assert.equal(shop.stash, reopened.shop.stash);
  if (!paid) assert.equal(await shop.buyStash('Item', 12), true);
  const after = atShop(await otherTab(storage));
  assert.equal(after.wallet.cash, 88);
  assert.equal(after.shop.stash, 2);
});

test('a silently dropped grant cannot result in a verified debit', async () => {
  const storage = await openTab(accountData(), lockManager());
  const { shop, wallet, shown } = atShop(storage);
  const set = storage.setItem;
  let dropped = false;
  storage.setItem = (key, text) => {
    if (key === arsenalKey && JSON.parse(text).stash === 2) { dropped = true; return; }
    set.call(storage, key, text);
  };
  assert.equal(await shop.buyStash('Item', 12), false);
  assert.equal(dropped, true);
  assert.equal(wallet.cash, 100);
  assert.equal(shop.stash, 1);
  assert.deepEqual(shown, []);
  const reopened = atShop(await otherTab(storage));
  assert.equal(reopened.wallet.cash, 100);
  assert.equal(reopened.shop.stash, 1);
});

test('a suspended buyer rechecks ownership under lock without refilling ammo or paying twice', async () => {
  const locks = lockManager();
  const storage = await openTab(accountData(), locks);
  const leader = atShop(storage);
  let resume;
  const gate = new Promise(resolve => { resume = resolve; });
  // Suspend before requesting the outer lock. Waiting inside it would
  // prevent the leader from buying and spending a round first.
  const follower = atShop(await otherTab(storage), {
    locks: { request: (name, work) => gate.then(() => locks.request(name, work)) },
  });
  const pending = follower.shop.buyGun(item);
  assert.equal(await leader.shop.buyGun(item), true);
  leader.shop.rounds[item.id]--;
  assert.equal(await leader.shop.save(), true);
  assert.equal(follower.wallet.cash, 100);
  assert.deepEqual(inventoryOf(follower.shop), initial);
  resume();
  assert.equal(await pending, true);
  const after = atShop(await otherTab(storage));
  for (const { shop, wallet } of [leader, follower, after]) {
    assert.equal(wallet.cash, 88);
    assert.deepEqual(shop.owned, [...initial.owned, item.id]);
    assert.equal(shop.rounds[item.id], item.mag - 1);
  }
});

test('an idle tab saving old equipment reloads the paid inventory before another edit', async () => {
  const storage = await openTab(accountData(), lockManager());
  const first = atShop(storage), idle = atShop(await otherTab(storage));
  assert.equal(await first.shop.buyStash('Item', 12), true);
  assert.equal(await first.shop.buyGun(item), true);
  first.shop.rounds[item.id]--;
  assert.equal(await first.shop.save(), true);
  const paid = new Map(storage.data);
  idle.shop.rounds.glock = 15;
  assert.equal(await idle.shop.save(), false);
  assert.deepEqual(storage.data, paid);
  assert.deepEqual(inventoryOf(idle.shop), inventoryOf(first.shop));
  idle.shop.gun = 'glock';
  assert.equal(await idle.shop.save(), true);
  const after = atShop(await otherTab(storage));
  assert.equal(after.wallet.cash, 76);
  assert.equal(after.shop.stash, 2);
  assert.deepEqual(after.shop.owned, [...initial.owned, item.id]);
  assert.equal(after.shop.rounds[item.id], item.mag - 1);
  assert.equal(after.shop.rounds.glock, 7);
  assert.equal(after.shop.gun, 'glock');
});

for (const account of ['guest', 'durable']) {
  for (const action of ['stash', 'gun']) {
    for (const failedKey of [arsenalKey, WALLET_KEY]) {
      test(`${account} ${action} purchase rolls back ${failedKey} quota failure and retries once`, async () => {
        const durable = account === 'durable';
        const locks = lockManager(), attempts = [];
        const request = locks.request;
        locks.request = (name, options, work) => {
          if (locks.held.has(name)) throw new Error('recursive lock');
          return request(name, options, work);
        };
        const storage = await openTab(durable ? {
          [CODE_KEY]: 'A', [WALLET_KEY]: '{"cash":81,"readyAt":1000}',
          [arsenalKey]: JSON.stringify(initial),
        } : {}, locks);
        const { shop, wallet, messages, shown } = atShop(storage);
        const before = new Map(storage.data), old = inventoryOf(shop), cash = durable ? 81 : 100;
        // Coordinated guests take the same outer save lock as coded accounts.
        const order = ['cta.save.v1', WALLET_KEY];
        const set = storage.setItem;
        let full = true;
        storage.setItem = (key, text) => {
          if (key === arsenalKey || key === WALLET_KEY) attempts.push([key, ...locks.held]);
          if (full && key === failedKey && text !== before.get(key)) throw new Error('quota');
          set.call(storage, key, text);
        };
        const click = () => action === 'gun' ? shop.buyGun(item) : shop.buyStash('Item', 12);
        // The actual button continuation must resolve a failure, never reject
        // or leave a detached grant running after the button callback finishes.
        assert.equal(await click(), false);
        assert.ok(attempts.some(([key]) => key === failedKey));
        for (const [, ...held] of attempts) assert.deepEqual(held, order);
        assert.equal(locks.held.size, 0);
        for (const key of [arsenalKey, WALLET_KEY]) assert.equal(storage.data.get(key), before.get(key));
        assert.deepEqual(storage.data, before);
        assert.equal(wallet.storage, storage);
        assert.equal(wallet.cash, cash);
        assert.deepEqual(inventoryOf(shop), old);
        assert.deepEqual(shown, []);
        assert.equal(messages.length, 1);
        assert.match(messages[0], /verify purchase|interrupted/i);
        const reopened = atShop(await otherTab(storage));
        assert.equal(reopened.wallet.cash, cash);
        assert.deepEqual(inventoryOf(reopened.shop), old);

        full = false;
        attempts.length = 0;
        assert.equal(await click(), true);
        assert.deepEqual(attempts.map(([key]) => key).sort(), [arsenalKey, WALLET_KEY]);
        for (const [, ...held] of attempts) assert.deepEqual(held, order);
        assert.equal(locks.held.size, 0);
        const granted = action === 'gun' ? {
          ...old, owned: [...old.owned, item.id], gun: item.id, rounds: { ...old.rounds, [item.id]: item.mag },
        } : { ...old, stash: old.stash + 1 };
        assert.deepEqual(shown, action === 'gun' ? [[true, true], 'shop'] : ['stash']);
        assert.equal(wallet.cash, cash - 12);
        assert.deepEqual(inventoryOf(shop), granted);
        assert.equal(JSON.parse(storage.data.get(WALLET_KEY)).cash, cash - 12);
        assert.deepEqual(JSON.parse(storage.data.get(arsenalKey)), granted);
        const after = atShop(await otherTab(storage));
        assert.equal(after.wallet.cash, cash - 12);
        assert.deepEqual(inventoryOf(after.shop), granted);
        if (durable) assert.equal(after.wallet.readyAt, 1000);
      });
    }
  }
}
