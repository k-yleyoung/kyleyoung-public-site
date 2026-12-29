import assert from 'node:assert/strict';
import test from 'node:test';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import {
  CURB_DELIVERY_MAX, IMPOUND_FEE, MAX_OWNED, OwnedVehicles, VEHICLES_KEY, catalogueModel, importBays, licence, newRecord,
  plateFor, quote, readRecord, readVehicles, recoveryFee, validLicence, vehicleCatalogue,
} from '../../public/golf/js/owned-vehicles.js';
import { DOOR_COLOURS, HOMES_KEY, HomeStore, readHomes } from '../../public/golf/js/home-store.js';
import { emptyTown, townAction } from '../../public/golf/js/town-progress.js';

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    data,
  };
}

test('the online catalogue is read from vehicle.js: every road car, none of the service vehicles', () => {
  const list = vehicleCatalogue();
  const kinds = new Set(list.map((m) => m.kind));
  for (const kind of Object.keys(VEHICLES)) {
    if (['heli', 'cart', 'police'].includes(kind) || VEHICLES[kind].cart) assert.equal(kinds.has(kind), false, kind);
    else assert.ok(kinds.has(kind), kind + ' is for sale');
  }
  assert.ok(list.some((m) => m.model === 'vesper') && list.some((m) => m.model === 'crawler'));
  for (let i = 1; i < list.length; i++) assert.ok(list[i].price >= list[i - 1].price, 'sorted by price');
  for (const m of list) {
    const [least, most] = VEHICLES[m.kind].pedals ? [2, 20] : VEHICLES[m.kind].bike ? [25, 250] : [100, 600];
    assert.ok(m.price >= least && m.price <= most, m.model + ' priced on the 1 game $ = US$100 scale');
    assert.equal(m.curbDelivery, m.price <= CURB_DELIVERY_MAX);
    assert.equal(m.colours[0].name, 'Factory');
    assert.equal(new Set(m.colours.map((c) => c.value)).size, m.colours.length);
  }
  // A new body type added to vehicle.js appears with a formula price.
  const extra = vehicleCatalogue({ ...VEHICLES, wagon: { ...VEHICLES.car, name: 'Test Wagon', accel: 5, topSpeed: 45 } });
  const wagon = extra.find((m) => m.model === 'wagon');
  assert.ok(wagon && wagon.price >= 110 && wagon.price <= 520 && wagon.name === 'Test Wagon');
});

test('quotes add parts once, keep only catalogue colours and refuse unknown models', () => {
  const coupe = catalogueModel('coupe');
  const q = quote('coupe', { colour: 0x367998, parts: ['tune', 'tune', 'brakes', 'rockets'] });
  assert.equal(q.ok, true);
  assert.equal(q.colour, 0x367998);
  assert.deepEqual(q.parts, { tune: true, brakes: true, tires: false });
  assert.ok(q.total > coupe.price);
  assert.equal(quote('coupe', { colour: 0x123456 }).colour, coupe.colours[0].value);
  assert.equal(quote('heli').ok, false);
  assert.equal(quote('heli').status, 'missing');
});

test('records are validated: bad licences are dropped, damage and fields are clamped', () => {
  assert.equal(readRecord({ id: 'park:12', kind: 'car' }), null);
  assert.equal(readRecord({ id: 'dealer:abc', kind: 'car' }), null, 'licence too short');
  const r = readRecord({ id: 'dealer:abcdef12', kind: 'coupe', colour: -4, condition: 140, status: 'flying', damage: { front: 4, rear: 'x' }, pos: [1, NaN] });
  assert.equal(r.colour, 0x8a8f94);
  assert.equal(r.condition, 100);
  assert.equal(r.status, 'garage');
  assert.deepEqual(r.damage, { front: 1, rear: 0, left: 0, right: 0 });
  assert.equal(r.pos, null);
  assert.match(r.plate, /^[A-Z]{2}\d [A-Z]\d[A-Z]$/);
  assert.equal(plateFor('dealer:abcdef12'), plateFor('dealer:abcdef12'));
  assert.ok(validLicence(licence('vesper', 'A1b2c3')) && licence('vesper', 'A1b2c3').startsWith('dealer:vesper-'));
  const saved = readVehicles({ cars: [r, r, { id: 'nope' }], personal: 'dealer:missing' });
  assert.equal(saved.cars.length, 1);
  assert.equal(saved.personal, r.id);
});

test('recovery costs an impound fee or an insurance deductible', () => {
  assert.equal(recoveryFee({ status: 'impounded', price: 400 }), IMPOUND_FEE);
  assert.equal(recoveryFee({ status: 'destroyed', price: 285 }), 60);
  assert.equal(recoveryFee({ status: 'garage', price: 285 }), 0);
});

test('Prenger\'s bays import as owned cars, follow paint and parts, and a released bay gives the car up', () => {
  const state = readVehicles(null);
  const bays = [{ id: 'dealer:shopcar01', kind: 'car', colour: 0xcc583e, tune: true, condition: 80 }, null, null, null];
  assert.equal(importBays(state, bays), true);
  assert.equal(state.cars[0].status, 'shop');
  assert.equal(state.cars[0].slot, 0);
  assert.equal(state.cars[0].parts.tune, true);
  assert.equal(state.personal, 'dealer:shopcar01');
  assert.equal(importBays(state, bays), false, 'no change when nothing changed');
  bays[0] = { ...bays[0], colour: 0x3a7260 };
  assert.equal(importBays(state, bays), true);
  assert.equal(state.cars[0].colour, 0x3a7260);
  // Out on the road the record keeps its own status and position.
  state.cars[0].status = 'street';
  assert.equal(importBays(state, bays, new Set(['dealer:shopcar01'])), false);
  state.cars[0].status = 'shop';
  state.cars.push(readRecord({ id: 'dealer:homecar01', kind: 'suv', status: 'garage', home: 'home:871', bay: 0 }));
  assert.equal(importBays(state, [null, null, null, null]), true);
  assert.deepEqual(state.cars.map((c) => c.id), ['dealer:homecar01']);
  assert.equal(state.personal, 'dealer:homecar01');
});

test('a refused add preserves malformed vehicle storage byte for byte', () => {
  const storage = memoryStorage({ [VEHICLES_KEY]: '{not json' });
  const store = new OwnedVehicles(storage);
  assert.equal(store.list().length, 0);
  assert.equal(store.add(newRecord(catalogueModel('pickup'), { token: 'pickup01' })), false);
  assert.equal(storage.getItem(VEHICLES_KEY), '{not json');
  assert.deepEqual(store.list(), []);
  assert.equal(store.personal, null);
});

test('healthy vehicle storage persists additions, updates, selection and removal and caps the fleet', () => {
  const storage = memoryStorage();
  const store = new OwnedVehicles(storage);
  const m = catalogueModel('pickup');
  const rec = newRecord(m, { colour: 0xe7e4d6, parts: { tires: true }, token: 'pickup01', now: 5 });
  assert.equal(store.add(rec), true);
  assert.equal(store.add(rec), false, 'no duplicates');
  assert.equal(store.update(rec.id, { status: 'street', pos: [3, 4], damage: { left: 0.3 } }), true);
  const again = new OwnedVehicles(storage);
  assert.deepEqual(again.get(rec.id).pos, [3, 4]);
  assert.equal(again.get(rec.id).damage.left, 0.3);
  assert.equal(again.personal.id, rec.id);
  for (let i = 0; i < MAX_OWNED + 3; i++) again.add(newRecord(m, { token: 'fleet' + String(i).padStart(3, '0') }));
  assert.equal(again.list().length, MAX_OWNED);
  assert.equal(again.remove(rec.id), true);
  assert.notEqual(new OwnedVehicles(storage).state.personal, rec.id);
});

test('the home store keeps owned homes, spawn, stash and door colour, and migrates older purchases once', () => {
  const storage = memoryStorage();
  const homes = new HomeStore(storage);
  assert.equal(homes.migrate([871, 12345], ['home:871', 'home:285']), true);
  assert.deepEqual(homes.state.owned, ['home:871']);
  assert.equal(homes.migrate([285], ['home:285']), false, 'migration runs once');
  assert.equal(homes.addOwned('home:285'), true);
  assert.equal(homes.addOwned('home:285'), false);
  assert.equal(homes.setSpawn('home:999'), false);
  assert.equal(homes.setSpawn('home:285'), true);
  assert.equal(homes.setStash('home:285', { pistol: [1, 24], bat: [1, 0], empty: [0, 0], 'BAD NAME': [1, 1] }), true);
  assert.deepEqual(homes.stash('home:285'), { pistol: [1, 24], bat: [1, 0] });
  assert.equal(homes.setDoor('home:871', DOOR_COLOURS[2].value), true);
  assert.equal(homes.setDoor('home:999', DOOR_COLOURS[2].value), false);
  const raw = JSON.parse(storage.getItem(HOMES_KEY));
  const back = readHomes(raw);
  assert.deepEqual(back.owned, ['home:871', 'home:285']);
  assert.equal(back.spawn, 'home:285');
  assert.equal(back.door['home:871'], DOOR_COLOURS[2].value);
  assert.equal(readHomes({ owned: ['home:1', 'x', 'home:1'], spawn: 'home:2' }).spawn, null);
});

test('an owned car checked in at Prenger\'s keeps the tune and parts it was bought with', () => {
  const town = emptyTown();
  const car = { id: 'dealer:vesper-abc123', kind: 'coupe', colour: 0x9c1f24, condition: 88, tune: true, tires: true };
  assert.equal(townAction(town, 0, { type: 'store', slot: 2, car }).status, 'stored');
  assert.equal(town.bays[2].tune, true);
  assert.equal(town.bays[2].tires, true);
  assert.equal(town.bays[2].brakes, undefined);
  const state = readVehicles(null);
  importBays(state, town.bays);
  assert.deepEqual(state.cars[0].parts, { tune: true, brakes: false, tires: true });
  // A plain street car still arrives stock.
  townAction(town, 0, { type: 'store', slot: 0, car: { id: 'park:1000871', kind: 'car', colour: 0x6f7c86, condition: 100 } });
  assert.equal(town.bays[0].tune, false);
});
