import test from 'node:test';
import assert from 'node:assert/strict';
import { beginProgress, GENERATION } from '../../public/golf/js/progress-session.js';
import { LocalWallet, WALLET_KEY } from '../../public/golf/js/roam-economy.js';
import { RoamNet } from '../../public/golf/js/roam-net.js';
import { MODES, packPlayer } from '../../public/golf/js/roam-sync.js';
import { TownLife } from '../../public/golf/js/town-life.js';
import { newVehicle } from '../../public/golf/js/vehicle.js';
import { makeWorld } from './helpers.mjs';

// Reopening a copy loses all page state, including in-flight promises.
function store(data = new Map([[WALLET_KEY, JSON.stringify({ cash: 185, readyAt: 41 })]])) {
  return {
    data,
    get length() { return data.size; },
    key(i) { return [...data.keys()][i] ?? null; },
    getItem(key) { return data.get(key) ?? null; },
    setItem(key, value) {
      if (this.refuse?.(key, value)) return;
      data.set(key, String(value));
    },
    removeItem(key) { data.delete(key); },
  };
}

function workshop(wallet, net = null, id = 'traffic:7') {
  const notices = [], retired = [];
  const v = newVehicle('car', [1, 1], 0, { id, colour: 0x123456 });
  v.health /= 2;
  v.tires = true;
  const r = {
    net, vehicles: new Map([[id, v]]), world: { heightAt: () => 0 },
    addVehicle(car) { this.vehicles.set(car.id, car); },
    systems: { traffic: { takeCar: n => retired.push(n) } },
  };
  const town = Object.assign(Object.create(TownLife.prototype), {
    wallet, r, lastDriven: id, stock: new Map(), issued: new Map(),
    doors: { garage: { x: 0, z: 0 } }, atGarage: () => true,
    panel: { isConnected: true }, openGarage: (_, notice) => notices.push(notice),
  });
  return { town, r, v, retired, notices };
}

const success = 'Car checked in.';
const saved = id => ({ id, kind: 'car', colour: 0x123456, condition: 50, tires: true, tune: false });

for (const failure of ['throw', 'drop']) {
  test('local check-in survives a ' + failure + ' on the wallet write, then retires traffic once', async () => {
    const storage = store();
    const wallet = new LocalWallet(storage);
    const { town, v, retired, notices, r } = workshop(wallet);
    storage.refuse = key => {
      if (key !== WALLET_KEY) return false;
      if (failure === 'throw') throw new Error('quota');
      return true;
    };
    await town.keep(0, v);
    assert.equal(town.parkedCar(), v);
    assert.equal(wallet.town.bays[0], null);
    assert.equal(new LocalWallet(storage).town.bays[0], null);
    assert.deepEqual(retired, []);
    assert.ok(!notices.includes(success));

    storage.refuse = null;
    let atRemoval;
    r.systems.traffic.takeCar = n => {
      atRemoval = new LocalWallet(store(new Map(storage.data))).town.bays[0];
      retired.push(n);
    };
    await town.keep(0, v);
    await town.keep(0, v);
    assert.deepEqual(atRemoval, saved(v.id));
    assert.deepEqual(retired, [7]);
    assert.equal(r.vehicles.has(v.id), false);
    assert.equal(town.lastDriven, null);
    assert.equal(notices.filter(n => n === success).length, 1);
    const reopened = new LocalWallet(storage);
    assert.deepEqual(reopened.town.bays, [saved(v.id), null, null, null]);
    assert.equal(reopened.cash, 185);
    assert.equal(reopened.readyAt, 41);
  });
}

test('a queued check-in revalidates the driver and the active generation before touching stock', async () => {
  const storage = store();
  await beginProgress(storage);
  let resume;
  const wallet = new LocalWallet(storage, run => new Promise(resolve => { resume = () => resolve(run()); }));
  const { town, v, r, notices } = workshop(wallet, null, 'park:9');
  town.stock.set(v.id, { kind: 'car', x: 90, z: 85, heading: 1, colour: 0x110000 });
  const moved = town.keep(0, v);
  v.driver = 'p2';
  resume();
  await moved;
  assert.equal(r.vehicles.get(v.id), v);
  assert.equal(wallet.town.bays[0], null);
  v.driver = null;
  const switched = town.keep(0, v);
  storage.setItem(GENERATION, JSON.stringify({ revision: 1, account: 1 }));
  resume();
  await switched;
  assert.equal(town.parkedCar(), v);
  assert.ok(!notices.includes(success));
  assert.equal(new LocalWallet(store(storage.data)).town.bays[0], null);
});

test('guest and single-record wallets can still check in stock and return an issued car', async () => {
  let raw = null;
  const single = { getItem: () => raw, setItem: (_, text) => { raw = text; } };
  for (const storage of [null, single]) {
    const wallet = new LocalWallet(storage);
    const { town, v, r } = workshop(wallet, null, 'park:9');
    town.stock.set(v.id, { kind: 'car', x: 90, z: 85, heading: 1, colour: 0x110000 });
    await town.keep(1, v);
    assert.deepEqual(wallet.town.bays[1], saved(v.id));
    assert.equal(r.vehicles.get(v.id).x, 90);
    assert.equal(r.vehicles.get(v.id).colour, 0x110000);
    const issued = workshop(wallet, null, 'garage:p1:1');
    issued.town.issued.set(1, issued.v);
    issued.v.health *= 2;
    await issued.town.keep(1, issued.v);
    assert.equal(issued.town.issued.size, 0);
    assert.deepEqual(wallet.town.bays[1], { ...saved(v.id), condition: 100 });
  }
  assert.equal(new LocalWallet(single).town.bays[1].id, 'park:9');
});

// Exercise the shipped client without sockets. Only the session transport
// and the parts of the world outside the workshop are stand-ins.
function room(storage, id = 'garage:p2:0', me = 'p2') {
  const game = workshop(new LocalWallet(storage), null, id);
  const { r, town, v } = game;
  const handlers = {};
  Object.assign(r, { on() {}, player: { mode: 'interior' }, inside: {}, time: 0,
    wire() {
      const driving = this.player.mode === 'vehicle';
      return packPlayer({ ...v, mode: MODES.indexOf(this.player.mode), anim: driving ? 'sit' : 'idle',
        vehicleId: driving ? v.id : null, seat: driving ? 0 : null, health: 100, protected: true });
    },
    vehicleWire: () => [v.id, v.kind, v.x, v.y, v.z, v.heading, v.pitch, v.roll, v.speed, v.steer, v.health],
  });
  Object.assign(r.systems, { setAuthority() {}, peds: { applySnapshot() {} } });
  r.systems.traffic.applySnapshot = () => {};
  const net = new RoamNet(r, { bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 } });
  net.attach({ me, host: 'p1', players: [{ id: 'p1' }, { id: 'p2' }],
    on(type, fn) { (handlers[type] ??= []).push(fn); return () => {}; },
    send() {}, sendPosNow() {} });
  if (!id) {
    r.vehicles.clear();
    town.lastDriven = null;
  } else if (id.startsWith('garage:')) {
    town.issued.set(0, v);
    town.applyCar(v, town.state.bays[0], false);
  }
  return { ...game, net, receive(type, msg) {
    for (const handler of handlers[type] ?? []) handler(structuredClone(msg));
  } };
}

function owned() {
  const storage = store();
  storage.setItem(WALLET_KEY, JSON.stringify({ cash: 185, town: { bays: [
    { ...saved('dealer:owncar123'), condition: 100, tune: true },
  ] } }));
  return storage;
}

test('two RoamNet clients retain the same private car through exit, refused check-in and recall', async () => {
  const storage = owned();
  const before = new Map(storage.data);
  const host = room(store(), null, 'p1');
  const peer = room(storage);
  const { town, v, r, net, notices } = peer;
  assert.equal(host.net.isHost, true);
  assert.equal(net.isHost, false);
  assert.equal(net.depositAtGarage, undefined);
  assert.equal(host.r.vehicles.size, 0);
  const sent = [];
  net.session.sendPosNow = p => {
    sent.push('pos');
    host.receive('pos', { from: net.me, p });
  };
  net.session.sendLive = (type, message) => {
    sent.push(message.k);
    host.receive(type, { ...message, from: net.me });
    return true;
  };
  const enter = ({ id }) => {
    assert.equal(id, 'garage:p2:0');
    assert.equal(r.vehicles.get(id), v);
    r.player.mode = 'vehicle';
    v.driver = 'me';
    net.onEnter({ vehicleId: id });
    return true;
  };
  enter(v);
  const remote = host.r.vehicles.get(v.id);
  assert.equal(remote.driver, 'p2');
  assert.equal(remote.kind, v.kind);
  r.player.mode = 'foot';
  v.driver = null;
  net.onExit({ vehicleId: v.id });
  assert.equal(remote.driver, null);
  assert.equal(host.r.vehicles.get(v.id), remote);
  assert.deepEqual(sent, ['pos', 'exit', 'pos']);
  r.player.mode = 'interior';
  const controls = benchControls(town);
  assert.ok(controls.some(node => node.textContent?.includes('only offline')));
  assert.equal(controls.find(node => node.textContent === 'Check car back in')?.disabled, true);
  assert.equal(controls.find(node => node.textContent === 'Release bay…')?.disabled, true);
  let walletCalls = 0;
  town.wallet.lock = work => { walletCalls++; return work(); };
  await town.keep(0, v);
  await town.keep(1, v);
  assert.equal(walletCalls, 0);
  assert.deepEqual(storage.data, before);
  assert.deepEqual(town.state.bays, [{ ...saved('dealer:owncar123'), condition: 100, tune: true }, null, null, null]);
  assert.equal(town.wallet.cash, 185);
  assert.equal(town.wallet.pendingCar(0), null);
  assert.equal(notices.length, 2);
  assert.ok(notices.every(message => message.includes('only offline')));
  assert.deepEqual(sent, ['pos', 'exit', 'pos']);
  assert.equal(town.parkedCar(), v);
  assert.equal(town.issued.get(0), v);
  const mv = host.net.movedList();
  assert.deepEqual(mv.map(row => row[0]), [v.id]);
  peer.receive('ent', { from: host.net.me, e: { t: 10, mv } });
  assert.equal(net.pendingEnt.mv.length, 1);
  net.applyEnt(net.pendingEnt);
  assert.equal(r.vehicles.get(v.id), v);
  assert.equal(host.r.vehicles.get(v.id), remote);

  // The ordinary forecourt action must reuse the checked-out object on
  // both clients. The synthetic floor keeps the actual vehicle step local.
  town.close = () => {};
  town.parkingSpot = () => [v.x, v.z, v.heading];
  Object.assign(r, { world: makeWorld({ height: () => 0 }), avatar: {}, syncFromAvatar() {},
    leaveInterior() { this.player.mode = 'foot'; return true; }, enterVehicle: enter,
    addVehicle() { assert.fail('second issue of the same slot'); }, hud: { toast() {} } });
  town.retrieve(0);
  assert.equal(town.issued.size, 1);
  assert.equal(town.issued.get(0), v);
  assert.equal(remote.driver, 'p2');
  assert.equal(remote.kind, v.kind);
  assert.equal(host.r.vehicles.get(v.id), remote);
  assert.equal(host.r.vehicles.size, 1);
  assert.equal(r.vehicles.size, 1);
  assert.deepEqual(storage.data, before);
});

test('solo check-in rejects foreign seats, stale identity, other drivers, replacements and reconnection', async () => {
  for (const change of [
    ({ v, r }) => { r.vehicles.delete(v.id); v.id = 'garage:p2:0'; r.vehicles.set(v.id, v); },
    ({ v }) => { v.driver = 'p1'; },
    ({ v }) => { v.foreignOwner = 'p1'; },
    ({ v }) => { v.trimId = 'dealer:othercar'; },
    ({ town, v }) => town.issued.set(0, { ...v }),
    ({ r }) => { r.net = { session: null, reconnecting: true }; },
  ]) {
    const storage = owned();
    const original = new Map(storage.data);
    const game = workshop(new LocalWallet(storage), null, 'garage:p1:0');
    const { town, r, v, notices } = game;
    town.issued.set(0, v);
    town.applyCar(v, town.state.bays[0], false);
    change(game);
    town.lastDriven = v.id;
    await town.keep(0, v);
    assert.equal(r.vehicles.get(v.id), v);
    assert.deepEqual(storage.data, original);
    assert.ok(!notices.includes(success));
  }
});

test('joining a room while queued blocks settlement, while true solo check-in saves before retirement', async () => {
  const storage = owned();
  await beginProgress(storage);
  const before = new Map(storage.data);
  const { town, r, v, notices } = workshop(new LocalWallet(storage), null, 'garage:p1:0');
  town.issued.set(0, v);
  town.applyCar(v, town.state.bays[0], false);
  assert.equal(town.checkInBlock(0, v), '');
  let resume;
  town.wallet.lock = work => new Promise(resolve => { resume = () => resolve(work()); });
  const moved = town.keep(0, v);
  r.net = { session: { me: 'p1' }, me: 'p1' };
  resume();
  await moved;
  assert.equal(town.parkedCar(), v);
  assert.equal(town.issued.get(0), v);
  assert.match(notices.at(-1), /only offline/);
  assert.deepEqual(storage.data, before);
  r.net = null;
  storage.refuse = key => key === WALLET_KEY;
  const failed = town.keep(0, v);
  resume();
  await failed;
  assert.equal(town.parkedCar(), v);
  assert.equal(town.issued.get(0), v);
  assert.equal(town.state.bays[0].condition, 100);
  storage.refuse = null;
  const waiting = town.keep(0, v);
  v.health /= 2;
  resume();
  await waiting;
  assert.equal(notices.filter(n => n === success).length, 1);
  assert.equal(town.issued.has(0), false);
  assert.equal(r.vehicles.has(v.id), false);
  const reopened = new LocalWallet(store(new Map(storage.data)));
  assert.deepEqual(reopened.town.bays, [
    { ...saved('dealer:owncar123'), condition: 25, tune: true }, null, null, null,
  ]);
  assert.equal(reopened.pendingCar(0), null);
});

function benchControls(town) {
  const previous = globalThis.document;
  const nodes = [];
  try {
    globalThis.document = { createElement(tag) {
      const element = { tag, append() {}, addEventListener() {}, setAttribute(name) { this[name] = true; },
        style: { setProperty() {} }, classList: { add() {} } };
      nodes.push(element);
      return element;
    } };
    town.show = town.showCar = () => {};
    TownLife.prototype.openGarage.call(town, 0);
    return nodes;
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
}

test('shared room stock is visibly unavailable before a click and stays playable', async () => {
  for (const id of ['traffic:7', 'park:9']) {
    const storage = store();
    const original = new Map(storage.data);
    const { town, v, retired, notices, net } = room(storage, id);
    assert.equal(net.depositAtGarage, undefined);
    const controls = benchControls(town);
    assert.ok(controls.some(node => node.textContent?.includes('only offline')));
    assert.equal(controls.find(node => node.textContent === 'Check-in unavailable')?.disabled, true);
    await town.keep(0, v);
    assert.match(notices.at(-1), /only offline/);
    assert.equal(town.parkedCar(), v);
    assert.deepEqual(retired, []);
    assert.deepEqual(storage.data, original);
  }
});

// The remaining callback tests exercise the wallet contract independently.
// The current room client has no shared deposit or receipt API.
test('a registered store without Web Locks cannot dispatch a durable request', async () => {
  const storage = store();
  await beginProgress(storage);
  const original = new Map(storage.data);
  const wallet = new LocalWallet(storage);
  let calls = 0;
  const deposit = () => { calls++; return true; };
  const car = saved('traffic:7');
  assert.equal((await wallet.keepCar(0, car, deposit, { worldId: car.id })).status, 'unavailable');
  assert.equal(calls, 0);
  assert.deepEqual(storage.data, original);
  assert.equal(wallet.pendingCar(0), null);
  assert.equal(wallet.town.bays[0], null);
  const guest = new LocalWallet(null);
  assert.equal((await guest.keepCar(0, car, deposit)).status, 'stored');
  assert.deepEqual(guest.town.bays[0], car);
});

test('a timeout releases the caller and a late receipt permits local recovery without replay', async t => {
  const storage = store(), wallet = new LocalWallet(storage);
  const car = saved('traffic:7');
  let expire, resolve, calls = 0, retired = 0;
  t.mock.method(globalThis, 'setTimeout', (fn, ms) => {
    if (ms === 5000) expire = fn;
  });
  const request = () => { calls++; return new Promise(done => { resolve = done; }); };
  const waiting = wallet.keepCar(0, car, request, { retire: () => retired++ });
  await Promise.resolve();
  assert.equal(typeof expire, 'function');
  expire();
  assert.equal((await waiting).status, 'pending');
  const retry = wallet.pendingCar(0).attempt;
  assert.equal((await wallet.keepCar(0, car, request, { retry })).status, 'pending');
  assert.equal(calls, 1);
  resolve(true);
  await new Promise(done => setImmediate(done));
  assert.equal(retired, 0);
  const next = workshop(new LocalWallet(store(new Map(storage.data))));
  assert.equal(next.town.state.bays[0], null);
  assert.equal(next.town.wallet.pendingCar(0).confirmed, 1);
  await next.town.keep(0, null, retry);
  assert.deepEqual(next.town.state.bays[0], car);
  assert.equal(next.town.parkedCar(), next.v, 'the new object with the same id is untouched');
  assert.equal(calls, 1);
});

test('rejected preparation and explicit refusal leave the original wallet unchanged', async () => {
  const storage = store();
  const original = storage.getItem(WALLET_KEY);
  const wallet = new LocalWallet(storage);
  let calls = 0;
  const refuse = async () => { calls++; return false; };
  storage.refuse = () => true;
  assert.equal((await wallet.keepCar(0, saved('traffic:7'), refuse)).status, 'unavailable');
  assert.equal(calls, 0);
  storage.refuse = null;
  assert.equal((await wallet.keepCar(0, saved('traffic:7'), refuse)).status, 'unavailable');
  assert.equal(calls, 1);
  assert.equal(storage.getItem(WALLET_KEY), original);
  const reopened = new LocalWallet(store(new Map(storage.data)));
  assert.equal(reopened.pendingCar(0), null);
  assert.equal(reopened.town.bays[0], null);
});

test('an unrecognized reply is not a positive acknowledgement, even if truthy', async () => {
  const storage = store();
  const wallet = new LocalWallet(storage);
  const answer = await wallet.keepCar(1, saved('park:44'), async () => ({ ok: false }));
  assert.deepEqual(answer, { status: 'pending', delta: 0 });
  const reopened = new LocalWallet(store(new Map(storage.data)));
  assert.equal(reopened.town.bays[1], null);
  assert.equal(reopened.pendingCar(1).confirmed, 0);
});

test('a positive reply refreshes the balance and preserves the licence through a concurrent attempt', async () => {
  const storage = store();
  let resolve;
  const answer = new Promise(done => { resolve = done; });
  const sent = [];
  const worldId = 'park:99', car = saved('dealer:garage123');
  const request = () => { sent.push(worldId); return answer; };
  const checking = new LocalWallet(storage).keepCar(2, car, request, { worldId });
  const other = new LocalWallet(storage);
  const retry = other.pendingCar(2).attempt;
  assert.equal((await other.keepCar(2, car, request, { worldId, retry })).status, 'pending');
  assert.deepEqual(sent, [worldId]);
  assert.equal(new LocalWallet(storage).town.bays[2], null);
  await new LocalWallet(storage).awardCash(20);
  resolve(true);
  assert.equal((await checking).status, 'stored');
  const reopened = new LocalWallet(store(new Map(storage.data)));
  assert.equal(reopened.cash, 205);
  assert.deepEqual(reopened.town.bays[2], car);
  assert.equal(reopened.pendingCar(2), null);
});

test('an interrupted request cannot be replayed by a replacement with the same id', async () => {
  const storage = store();
  let interrupted;
  const sent = [];
  const car = saved('traffic:7');
  const send = async () => {
    sent.push(car.id);
    interrupted = new Map(storage.data);
    throw new Error('reply lost');
  };
  assert.equal((await new LocalWallet(storage).keepCar(0, car, send)).status, 'pending');
  assert.deepEqual(sent, [car.id]);
  const wallet = new LocalWallet(store(interrupted));
  assert.equal(wallet.pendingCar(0).confirmed, 0);
  assert.equal(wallet.town.bays[0], null);
  const retry = wallet.pendingCar(0).attempt;
  assert.equal((await wallet.keepCar(0, saved('traffic:8'), send)).status, 'occupied');
  assert.equal((await wallet.keepCar(1, car, send)).status, 'occupied');
  assert.equal((await wallet.keepCar(0, car, send, { retry })).status, 'pending');
  const other = workshop(wallet, null, 'traffic:8');
  await other.town.keep(1, other.v);
  assert.deepEqual(sent, [car.id]);
  assert.equal(wallet.pendingCar(0).attempt, retry);
  assert.deepEqual(wallet.town.bays, [null, saved('traffic:8'), null, null]);
});

test('a confirmed deposit survives wallet quota and a restart with no source, without a second request', async () => {
  const storage = store();
  let requests = 0;
  const first = workshop(new LocalWallet(storage));
  const request = async () => {
    requests++;
    first.r.vehicles.delete(first.v.id);
    storage.refuse = key => key === WALLET_KEY;
    return true;
  };
  await first.town.wallet.keepCar(0, saved(first.v.id), request);
  assert.equal(requests, 1);
  assert.equal(first.town.parkedCar(), null);
  assert.equal(first.town.state.bays[0], null);
  assert.ok(!first.notices.includes(success));

  const reopened = store(new Map(storage.data));
  const next = workshop(new LocalWallet(reopened));
  next.r.vehicles.clear();
  assert.equal(next.town.state.bays[0], null);
  assert.equal(next.town.wallet.pendingCar(0).confirmed, 1);
  const before = new Map(reopened.data);
  const wallet = next.town.wallet, lock = wallet.lock;
  let resume;
  wallet.lock = work => new Promise(resolve => { resume = () => resolve(work()); });
  next.r.net = { session: null };
  next.r.inside = {};
  const queued = next.town.keep(0, null);
  next.r.net.session = { me: 'p2' };
  resume();
  await queued;
  assert.deepEqual(reopened.data, before);
  assert.equal(wallet.pendingCar(0).confirmed, 1);
  assert.equal(benchControls(next.town).find(node => node.textContent === 'Finish saving bay')?.disabled, true);
  assert.match(next.notices.at(-1), /only offline/);
  wallet.lock = lock;
  next.r.net.session = null;
  await next.town.keep(0, null);
  await next.town.keep(0, null);
  assert.equal(next.notices.filter(message => message === success).length, 1);
  assert.equal(requests, 1);
  const again = new LocalWallet(store(new Map(reopened.data)));
  assert.deepEqual(again.town.bays, [saved(first.v.id), null, null, null]);
  assert.equal(again.pendingCar(0), null);
});

test('a failed receipt write keeps a positive reply retryable in the same page', async () => {
  const storage = store();
  let requests = 0;
  const request = () => {
    requests++;
    storage.refuse = () => true;
    return true;
  };
  const wallet = new LocalWallet(storage), car = saved('traffic:7');
  assert.equal((await wallet.keepCar(0, car, request)).status, 'pending');
  assert.equal(wallet.pendingCar(0).confirmed, 1);
  assert.equal(new LocalWallet(store(new Map(storage.data))).pendingCar(0).confirmed, 0);
  storage.refuse = null;
  assert.equal((await wallet.keepCar(0, car, request)).status, 'stored');
  assert.deepEqual(new LocalWallet(storage).town.bays[0], car);
  assert.equal(requests, 1);
});

test('a late positive reply cannot write through a generation switch or transfer a pending car to another account', async () => {
  const storage = store();
  await beginProgress(storage, { async request(name, options, work) { return (work ?? options)(); } });
  let resolve;
  const request = () => new Promise(done => { resolve = done; });
  const { town, v, retired } = workshop(new LocalWallet(storage));
  const waiting = town.wallet.keepCar(0, saved(v.id), request, { retire: () => town.depositVehicle(v.id) });
  assert.equal(town.wallet.pendingCar(0).confirmed, 0);
  storage.setItem(GENERATION, JSON.stringify({ revision: 1, account: 1 }));
  storage.setItem(WALLET_KEY, JSON.stringify({ cash: 750 }));
  const switched = new Map(storage.data);
  resolve(true);
  assert.equal((await waiting).status, 'unavailable');
  assert.deepEqual(storage.data, switched);
  assert.deepEqual(retired, []);
  assert.equal(town.parkedCar(), v);
  const next = store(storage.data);
  await beginProgress(next);
  const wallet = new LocalWallet(next);
  assert.equal(wallet.pendingCar(0), null);
  assert.equal(wallet.cash, 750);
  assert.equal(wallet.town.bays[0], null);
});

test('an adapter using the original three arguments never consumes a local source on failure', async () => {
  const wallet = {
    town: { bays: [null, null, null, null] },
    async keepCar(slot, car, deposit) {
      const allowed = await deposit();
      return { status: allowed && this.accept ? 'stored' : 'unavailable', delta: 0 };
    },
  };
  const { town, v, retired } = workshop(wallet);
  await town.keep(0, v);
  assert.equal(town.parkedCar(), v);
  wallet.accept = true;
  await town.keep(0, v);
  assert.deepEqual(retired, [7]);
});
