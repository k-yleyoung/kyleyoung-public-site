import assert from 'node:assert/strict';
import test from 'node:test';
import { bikeId } from '../../public/golf/js/bike-places.js';
import { CarTheft } from '../../public/golf/js/car-theft-play.js';
import { Garages } from '../../public/golf/js/car-theft-garage.js';
import { SHOPS, TRADE } from '../../public/golf/js/car-theft-shops.js';
import { HomeLife } from '../../public/golf/js/home-life.js';
import { GARAGE_SPECS } from '../../public/golf/js/home-sites.js';
import { HomeStore } from '../../public/golf/js/home-store.js';
import { OwnedVehicles } from '../../public/golf/js/owned-vehicles.js';
import { Roam } from '../../public/golf/js/roam.js';
import { newPlayer } from '../../public/golf/js/roam-core.js';
import { LocalWallet, WALLET_KEY } from '../../public/golf/js/roam-economy.js';
import { TownLife } from '../../public/golf/js/town-life.js';
import { newVehicle } from '../../public/golf/js/vehicle.js';
import { makeWorld } from './helpers.mjs';

const fullWorkshop = [
  { id: 'dealer:bike001', kind: 'cruiser', colour: 0x14161a, brakes: true },
  { id: 'dealer:coupe01', kind: 'coupe', colour: 0x367998, tune: true },
  { id: 'dealer:truck01', kind: 'truck', colour: 0xffffff },
  { id: 'dealer:pickup1', kind: 'pickup', colour: 0x123456 },
];

function game(bays) {
  const data = new Map([[WALLET_KEY, JSON.stringify({ cash: 185, readyAt: 41, town: { bays } })]]);
  const storage = {
    getItem: key => data.get(key) ?? null,
    setItem(key, value) { if (key !== this.blocked) data.set(key, value); },
    removeItem: key => data.delete(key),
  };
  const wallet = new LocalWallet(storage);
  const notices = [];
  const r = Object.assign(Object.create(Roam.prototype), {
    wallet, vehicles: new Map(), world: makeWorld({ height: () => 0 }), avatar: {}, player: newPlayer(),
    env: { blocked: () => false, floorAt: () => 0, waterAt: () => null, inBounds: () => true },
    systems: { traffic: { cars: [] } }, handlers: new Map(), time: 0, game: {}, cam: {}, driveView: 0,
    driveLean: {}, chassis: { reset() {} }, drivePlay: { reset() {} }, driftChain: { cancel() {} }, indicators: { clear() {} },
    hud: { toast() {}, showNotice: message => notices.push(message) },
    addVehicle(v) { this.vehicles.set(v.id, v); return v; },
    leaveInterior: () => true,
  });
  r.on('enter', ({ vehicleId }) => { r.town.lastDriven = vehicleId; });
  const town = r.town = Object.assign(Object.create(TownLife.prototype), {
    r, wallet, issued: new Map(), stock: new Map(), doors: { garage: { x: 0, z: 0, heading: 0 } },
    atGarage: () => true, close() {}, openGarage: (_, message) => notices.push(message),
  });
  const homes = r.homes = Object.assign(Object.create(HomeLife.prototype), {
    r, town, wallet, hud: r.hud, world: r.world, store: new HomeStore(storage), cars: new OwnedVehicles(storage),
    worldIds: new Map(), byWorld: new Map(), live: new Map(), changed() {},
  });
  return { data, storage, wallet, town, homes, r, notices };
}

function visitChopShop(t) {
  const visit = game(fullWorkshop);
  const { storage, wallet, town, homes, r } = visit;
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => previous ? Object.defineProperty(globalThis, 'localStorage', previous) : delete globalThis.localStorage);

  assert.equal(homes.cars.syncBays(wallet.town.bays), true);
  const before = new Map(visit.data);
  town.retrieve(0);
  const bike = town.issued.get(0);
  assert.match(bike.id, /^park:/);
  assert.equal(homes.vehicle(bike.trimId).worldId, bike.id);
  const shops = new Garages({ roam: r, cars: new Map(), hot: { isHot: () => false }, view: { cue() {} } });
  [bike.x, bike.z] = SHOPS.chop.at;
  const refusals = () => visit.notices.filter(message => message.startsWith(SHOPS.chop.name));
  return { ...visit, shops, bike, refusals, before };
}

test('the chop shop refuses a checked-out bike with a park id but still takes a street bike', t => {
  const { data, before, r, shops, bike, refusals } = visitChopShop(t);
  shops.step(TRADE.settle, {});
  assert.equal(shops.state().busy, null);
  assert.equal(shops.state().refused, 'chop');
  shops.step(TRADE.settle, {});
  assert.equal(refusals().length, 1);
  assert.equal(r.vehicles.get(bike.id), bike);
  assert.deepEqual(data, before);

  bike.x += 20;
  shops.step(TRADE.settle, {});
  assert.ok(r.exitVehicle());
  shops.idle();
  const street = r.addVehicle(newVehicle(bike.kind, SHOPS.chop.at, 0, { id: bikeId(0, bike.kind) }));
  assert.ok(r.enterVehicle(street));
  shops.step(TRADE.settle, {});
  assert.equal(shops.state().busy?.kind, 'chop');
  assert.ok(r.exitVehicle());
  shops.idle();
  assert.deepEqual(data, before);
});

test('a refusal stays with the parked bike across a switch and re-entry until it leaves the apron', t => {
  const { data, before, town, r, shops, bike, refusals } = visitChopShop(t);
  const street = r.addVehicle(newVehicle(bike.kind, [bike.x + 2, bike.z], 0, { id: bikeId(0, bike.kind) }));
  shops.step(TRADE.settle, {});
  assert.equal(shops.state().refused, 'chop');
  assert.ok(r.exitVehicle());
  shops.idle();

  assert.ok(r.enterVehicle(street));
  shops.step(TRADE.settle, {});
  assert.equal(shops.state().busy?.kind, 'chop');
  assert.equal(shops.state().refused, null);
  assert.ok(r.exitVehicle());
  shops.idle();
  assert.equal(shops.state().busy, null);

  assert.ok(r.enterVehicle(bike));
  shops.step(TRADE.settle, {});
  assert.equal(shops.state().busy, null);
  assert.equal(shops.state().refused, 'chop');
  assert.equal(refusals().length, 1, 'the original bike never left the apron');

  bike.z += SHOPS.chop.radius + 1;
  shops.step(TRADE.settle, {});
  assert.equal(shops.state().refused, null);
  bike.z = SHOPS.chop.at[1];
  shops.step(TRADE.settle, {});
  assert.equal(refusals().length, 2);
  assert.equal(town.issued.get(0), bike);
  assert.equal(r.vehicles.get(bike.id), bike);
  assert.equal(r.vehicles.get(street.id), street);
  assert.deepEqual(data, before);
});

test('a body shop refusal and an interrupted respray stay separate for two checked-out vehicles', () => {
  const { data, town, r, wallet } = game(fullWorkshop);
  const before = new Map(data);
  const shops = new Garages({ roam: r, describe: v => ({ id: v.id }), view: { cue() {}, mist() {} }, audio: { spray() {} } });
  const [x, z] = SHOPS.spray.at;
  town.retrieve(1);
  const car = r.myVehicle();
  Object.assign(car, { x: x + 2, z });
  assert.ok(r.exitVehicle());
  shops.idle();

  town.retrieve(0);
  const bike = r.myVehicle();
  Object.assign(bike, { x, z });
  r.seenByPolice = true;
  shops.step(TRADE.settle, {});
  assert.equal(shops.state().refused, 'spray');
  assert.ok(r.exitVehicle());
  shops.idle();

  r.seenByPolice = false;
  assert.ok(r.enterVehicle(car));
  shops.step(TRADE.settle, {});
  assert.equal(shops.state().busy?.kind, 'spray');
  shops.step(TRADE.spraySeconds / 2, {});
  assert.notEqual(car.colour, fullWorkshop[1].colour);
  assert.ok(r.exitVehicle());
  shops.idle();
  assert.equal(shops.state().busy, null);
  assert.equal(car.colour, fullWorkshop[1].colour);
  assert.equal(bike.colour, fullWorkshop[0].colour);
  assert.equal(town.issued.get(0), bike);
  assert.equal(town.issued.get(1), car);
  assert.equal(r.vehicles.size, 2);
  assert.equal(wallet.cash, 185);
  assert.deepEqual(data, before);
});

test('two checkouts from a full workshop survive blocked retrieval, wrong bay, failed save and repeats', async () => {
  const { data, storage, wallet, town, r, notices } = game(fullWorkshop);
  const before = new Map(data);
  const bays = structuredClone(wallet.town.bays);
  town.retrieve(0);
  const bike = town.issued.get(0);
  assert.ok(r.exitVehicle());
  r.env.blocked = () => true;
  town.retrieve(1);
  assert.match(notices.at(-1), /forecourt is full/);
  assert.deepEqual([...r.vehicles.values()], [bike]);
  r.env.blocked = () => false;
  town.retrieve(1);
  const car = town.issued.get(1);
  assert.ok(r.exitVehicle());
  town.retrieve(0);
  assert.equal(town.issued.get(0), bike);
  assert.equal(r.vehicles.size, 2);
  assert.deepEqual([bike.trimId, car.trimId], [bays[0].id, bays[1].id]);

  assert.ok(r.exitVehicle());
  await town.keep(1, bike);
  bike.health /= 2;
  storage.blocked = WALLET_KEY;
  await town.keep(0, bike);
  assert.deepEqual(data, before);
  assert.deepEqual(wallet.town.bays, bays);
  assert.equal(town.parkedCar(), bike);
  assert.equal(town.issued.get(1), car);

  storage.blocked = null;
  await town.keep(0, bike);
  await town.keep(0, bike);
  assert.equal(r.vehicles.size, 1);
  assert.equal(r.vehicles.get(car.id), car);
  town.retrieve(1);
  assert.equal(town.issued.get(1), car);
  assert.ok(r.exitVehicle());
  await town.keep(1, car);
  assert.equal(town.issued.size, 0);
  assert.equal(r.vehicles.size, 0);
  const reopened = new LocalWallet(storage);
  bays[0].condition = 50;
  assert.deepEqual(reopened.town.bays, bays);
  assert.equal(reopened.cash, 185);
  assert.equal(reopened.readyAt, 41);
});

test('a full home bay stays reserved until the mechanic takes its car, then accepts the other car once', async () => {
  const { data, storage, homes, r, notices } = game([]);
  const garage = GARAGE_SPECS.single;
  const site = { spec: 'single', w: garage.w, d: garage.d, dx: 0, dz: 0, ax: 1, az: 0, nx: 0, nz: 1 };
  const home = { id: 'home:1', name: 'Cottage', market: true, garage, site };
  homes.homes = [home];
  homes.byId = new Map([[home.id, home]]);
  assert.equal(homes.store.addOwned(home.id), true);
  const first = 'dealer:first01', second = 'dealer:second02';
  assert.ok(homes.cars.add({ id: first, kind: 'car', status: 'garage', home: home.id, bay: 0 }));
  assert.ok(homes.cars.add({ id: second, kind: 'coupe', status: 'street', pos: [0, 8] }));
  const parked = homes.spawn(homes.cars.get(first));
  const incoming = homes.spawn(homes.cars.get(second));
  const before = new Map(data);
  incoming.z = 0;
  await homes.onExit({ vehicleId: second });
  assert.match(notices.at(-1), /is full/);
  assert.deepEqual(data, before);
  assert.equal(homes.veh({ id: first }), parked);
  assert.equal(homes.veh({ id: second }), incoming);

  assert.equal((await homes.requestDelivery(first)).ok, true);
  assert.equal((await homes.requestDelivery(first)).ok, false);
  assert.equal(r.vehicles.has(first), false);
  incoming.z = -3;
  await homes.onExit({ vehicleId: second });
  await homes.onExit({ vehicleId: second });
  assert.equal(homes.garages()[0].cars[0].id, second);
  assert.equal(await homes.arrive(first, [0, 8, 0]), true);
  assert.equal(await homes.arrive(first, [0, 12, 0]), false);
  assert.equal(r.vehicles.size, 2);
  assert.equal(r.vehicles.get(second), incoming);

  const reopened = new OwnedVehicles(storage);
  assert.equal(reopened.personal.id, first);
  assert.deepEqual(reopened.list().map(c => [c.id, c.status, c.home, c.bay, c.pos]), [
    [first, 'street', null, null, [0, 8]], [second, 'garage', home.id, 0, [0, -3]],
  ]);
  assert.equal(data.get(WALLET_KEY), before.get(WALLET_KEY));
});

test('a refused bike leaving the apron while unoccupied can be presented again', t => {
  const { r, shops, bike, refusals } = visitChopShop(t);
  shops.step(TRADE.settle, {});
  assert.equal(refusals().length, 1);
  for (const onFoot of [false, true]) {
    assert.ok(r.exitVehicle());
    shops.idle();
    if (!onFoot) {
      const other = r.addVehicle(newVehicle(bike.kind, [bike.x + 25, bike.z], 0, { id: bikeId(0, bike.kind) }));
      assert.ok(r.enterVehicle(other));
    }
    bike.x += 20;
    if (onFoot) shops.idle();
    else shops.step(TRADE.settle, {});
    bike.x = SHOPS.chop.at[0];
    if (!onFoot) assert.ok(r.exitVehicle());
    shops.idle();
    assert.ok(r.enterVehicle(bike));
    assert.equal(shops.state().refused, null);
    shops.step(TRADE.settle, {});
    shops.step(TRADE.settle, {});
    assert.equal(refusals().length, onFoot ? 3 : 2);
  }
});

test('checking out a workshop bike stays legal with a witness and after a room seat change', () => {
  const { r, town } = game(fullWorkshop);
  const reports = [];
  r.stolen = new Set();
  r.systems.peds = { peds: [{ x: 0, z: 0 }] };
  r.systems.police = { units: [] };
  r.reportHeat = kind => reports.push(kind);
  r.on('enter', e => r.reportTheft(e));
  const theft = Object.assign(Object.create(CarTheft.prototype), { roam: r, cars: new Map() });
  town.retrieve(0);
  const bike = town.issued.get(0);
  assert.equal(r.myVehicle(), bike);
  assert.equal(r.stolen.has(bike.id), false);
  assert.equal(theft.exempt(bike.id), true);
  const first = bike.id;
  r.net = { me: 'p2', syncPosition() {} };
  town.changeSeat('p2');
  assert.notEqual(first, bike.id);
  assert.equal(theft.exempt(bike.id), true);
  r.reportTheft({ vehicleId: bike.id });
  assert.deepEqual(reports, []);
  const street = bikeId(0, 'cruiser');
  assert.equal(theft.exempt(street), false);
  r.reportTheft({ vehicleId: street });
  assert.equal(r.stolen.has(street), true);
  assert.deepEqual(reports, ['theft']);
});

test('a borrowed workshop bike cannot be sold even after another vehicle was refused', t => {
  const { r, shops, bike, data, before } = visitChopShop(t);
  shops.step(TRADE.settle, {});
  assert.equal(shops.state().refused, 'chop');
  assert.ok(r.exitVehicle());
  shops.idle();
  const peer = game(fullWorkshop);
  peer.r.net = { me: 'p2', syncPosition() {} };
  peer.town.retrieve(0);
  const id = peer.town.issued.get(0).id;
  assert.notEqual(id, bike.id);
  const borrowed = r.addVehicle(newVehicle(bike.kind, SHOPS.chop.at, 0, { id }));
  assert.ok(r.enterVehicle(borrowed));
  for (const visit of [1, 2]) {
    if (visit === 2) {
      borrowed.x += 25;
      shops.step(TRADE.settle, {});
      assert.equal(shops.state().refused, null);
      borrowed.x = SHOPS.chop.at[0];
    }
    shops.step(TRADE.settle, {});
    assert.equal(shops.state().busy, null);
    assert.equal(shops.state().refused, 'chop');
    assert.equal(r.vehicles.get(id), borrowed);
    assert.deepEqual(data, before);
  }
});

for (const suffix of [88, 89]) for (const first of [0, 1]) {
  test(`workshop cruisers 69/${suffix} retain distinct identities, bay ${first} first`, () => {
    const pair = [69, suffix].map(n => ({ ...fullWorkshop[0], id: 'dealer:testbike' + n }));
    const { town, r, wallet } = game([...pair, ...fullWorkshop.slice(2)]);
    const ids = pair.map((_, i) => town.privateId(i));
    const recall = slot => {
      town.retrieve(slot);
      const bike = town.issued.get(slot);
      assert.ok(bike);
      assert.equal(r.myVehicle(), bike);
      assert.equal(bike.trimId, wallet.town.bays[slot].id);
      assert.equal(town.slotFor(bike.id), slot);
      assert.ok(r.exitVehicle());
      return bike;
    };
    const a = recall(first), b = recall(1 - first);
    assert.notEqual(a, b);
    assert.deepEqual(pair.map((_, i) => town.issued.get(i).id), ids);
    assert.equal(r.vehicles.size, 2);
    const seat = me => {
      r.net = { me, syncPosition() {} };
      town.changeSeat(me);
      for (const [slot, bike] of town.issued) {
        assert.equal(r.vehicles.get(town.privateId(slot)), bike);
        assert.equal(town.slotFor(bike.id), slot);
      }
    };
    seat('p2');
    assert.notEqual(a.id, ids[first]);
    assert.equal(recall(first), a);
    assert.equal(recall(1 - first), b);
    seat('p1');
    const kept = town.issued.get(1);
    town.depositVehicle(town.issued.get(0).id);
    wallet.town.bays[0] = null;
    assert.ok(wallet.commit());
    assert.equal(recall(1), kept);
    assert.equal(kept.id, ids[1]);
    wallet.town.bays[0] = { ...wallet.town.bays[1], id: 'dealer:replacement' };
    assert.ok(wallet.commit());
    seat('p2');
    seat('p1');
    assert.equal(recall(1), kept);
    assert.equal(kept.id, ids[1]);
    assert.notEqual(recall(0), kept);
    assert.equal(town.slotFor(kept.id), 1);
  });
}

test('a newly filled bay cannot claim a cruiser already checked out from a later bay', () => {
  const bike = { ...fullWorkshop[0], id: 'dealer:testbike88' };
  const { town, r, wallet } = game([null, bike]);
  town.retrieve(1);
  const live = town.issued.get(1), original = live.id;
  wallet.town.bays[0] = { ...wallet.town.bays[1], id: 'dealer:testbike69' };
  assert.ok(wallet.commit());
  assert.equal(town.slotFor(original), 1);
  r.net = { me: 'p2', syncPosition() {} };
  town.changeSeat('p2');
  assert.equal(r.player.vehicleId, live.id);
  assert.equal(town.lastDriven, live.id);
  assert.equal(town.slotFor(live.id), 1);
  assert.ok(r.exitVehicle());
  town.retrieve(0);
  assert.notEqual(r.myVehicle(), live);
  assert.equal(r.vehicles.get(live.id), live);
  assert.equal(r.vehicles.size, 2);
});
