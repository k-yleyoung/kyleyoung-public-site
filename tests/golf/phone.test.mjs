import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APPS, CONTACTS, DRIVING_LIMIT, PAD_HOLD, PHONE_KEY, SITES, batteryStep, carQuote, classOf, gameClock, gridMove, ledgerEntry, money,
  phoneAllowed, phoneIntent, pushMessage, signalBars, specSheet, taxiFare, threads, unreadCount,
} from '../../public/golf/js/phone-core.js';
import { PhoneHomes, polyArea, succeeded } from '../../public/golf/js/phone-homes.js';
import { PhoneSystem } from '../../public/golf/js/phone-system.js';
import { PadEdges } from '../../public/golf/js/gamepad.js';
import { driveControl, intentFrom } from '../../public/golf/js/roam-core.js';
import { LocalWallet } from '../../public/golf/js/roam-economy.js';
import { DEALER_CATALOG } from '../../public/golf/js/town-progress.js';
import { VEHICLES } from '../../public/golf/js/vehicle.js';

test('the phone comes out on foot and as a passenger, but not for a driver at speed or mid-round', () => {
  assert.equal(phoneAllowed({ mode: 'foot' }).ok, true);
  assert.equal(phoneAllowed({ mode: 'interior' }).ok, true);
  assert.equal(phoneAllowed({ mode: 'vehicle', seat: 0, speed: DRIVING_LIMIT - 0.5 }).ok, true, 'nearly stopped');
  const driving = phoneAllowed({ mode: 'vehicle', seat: 0, speed: 14 });
  assert.equal(driving.ok, false);
  assert.match(driving.reason, /road/);
  assert.equal(phoneAllowed({ mode: 'vehicle', seat: 0, speed: -9 }).ok, false, 'reversing fast counts too');
  assert.equal(phoneAllowed({ mode: 'vehicle', seat: 1, speed: 30 }).ok, true, 'passengers can scroll');
  assert.equal(phoneAllowed({ mode: 'golf' }).ok, false);
  assert.equal(phoneAllowed({ mode: 'down' }).ok, false);
  assert.equal(phoneAllowed({ mode: 'swim' }).ok, false);
  assert.equal(phoneAllowed({ mode: 'foot', paused: true }).ok, false);
  assert.equal(phoneAllowed({ mode: 'foot', overlay: true }).ok, false);
  assert.equal(phoneAllowed({ mode: 'vehicle', flying: true, seat: 0 }).ok, false);
  assert.equal(PHONE_KEY, 'KeyN');
});

test('the phone clock follows the 16-minute day: noon at the start, evening at dusk, morning after dawn', () => {
  const noon = gameClock(0);
  assert.equal(noon.text + ' ' + noon.suffix, '12:00 PM');
  const dusk = gameClock(285);
  assert.equal(dusk.h, 19);
  assert.equal(dusk.suffix, 'PM');
  const dawn = gameClock(619);
  assert.equal(dawn.h, 6);
  assert.equal(dawn.suffix, 'AM');
  assert.equal(gameClock(960).text, '12:00');
  assert.equal(gameClock(960 * 2 + 1).day, 2);
  for (let t = 0; t < 960; t += 7) {
    const c = gameClock(t);
    assert.ok(c.h >= 0 && c.h < 24 && c.m >= 0 && c.m < 60, `t=${t}`);
  }
  assert.ok(gameClock(30, 'night').h >= 23 || gameClock(30, 'night').h < 1, 'a fixed night sky reads as late evening');
  assert.equal(gameClock(400, 'clear').suffix, 'PM', 'a fixed afternoon stays afternoon');
  assert.ok(gameClock(500, 'clear').hours > gameClock(100, 'clear').hours, 'and still moves on');
  assert.equal(gameClock(NaN).text, '12:00');
});

test('status bar: signal is strongest downtown and weaker indoors; battery drains, charges and never dies', () => {
  assert.equal(signalBars(245, 1645), 4);
  assert.ok(signalBars(245, 1645, true) < 4);
  assert.ok(signalBars(5000, -4000) <= 2);
  assert.ok(signalBars(5000, -4000, true) >= 1);
  assert.ok(batteryStep(80, 60, { screen: true }) < 80);
  assert.ok(batteryStep(80, 60, { screen: true }) < batteryStep(80, 60, {}), 'the screen costs more than standby');
  assert.ok(batteryStep(50, 60, { charging: true }) > 50);
  assert.equal(batteryStep(4, 10_000, { screen: true }), 3, 'enough left for 911');
  assert.equal(batteryStep(99, 10_000, { charging: true }), 100);
});

test('with the phone out you can walk and look but not run, fight, use, jump or honk', () => {
  const i = { forward: 1, strafe: -1, run: true, jump: true, interact: true, aim: true, fire: true, firePressed: true, reload: true,
    weaponNext: 1, weaponSlot: 2, horn: true, driveFire: true, pause: true, zoom: 1, lookX: 0.3 };
  const out = phoneIntent(i);
  assert.equal(out, i);
  assert.equal(out.forward, 0.6);
  assert.equal(out.strafe, -0.6);
  for (const k of ['run', 'jump', 'interact', 'aim', 'fire', 'firePressed', 'reload', 'horn', 'driveFire', 'pause']) assert.equal(out[k], false, k);
  assert.equal(out.weaponNext, 0);
  assert.equal(out.weaponSlot, 0);
  assert.equal(out.zoom, 0);
  assert.equal(out.lookX, 0.3, 'looking around is untouched');
  assert.equal(phoneIntent({ forward: 1, strafe: 0 }, { driving: true }).forward, 1, 'a slow driver keeps the pedal');
});

// Exercise the phone's input and open/close paths without constructing the browser UI.
function phoneControls(mode = 'vehicle') {
  const vehicle = { speed: 0 }, commands = [], edges = new PadEdges();
  const noop = () => {};
  const phone = Object.assign(Object.create(PhoneSystem.prototype), {
    r: { player: { mode, seat: 0 }, myVehicle: () => vehicle },
    isOpen: false, holdUp: 0, stack: [], cab: { filter: noop },
    homes: { connect: noop }, watchWallet: noop, home: noop, browser: { cleanup: noop },
    audio: { unlock: noop, lock: noop }, hand: { setUse: noop }, touchBtn: { setAttribute: noop }, setCameraMode: noop,
    view: { setOpen: noop, showHint: noop, move: dir => commands.push(dir), activate: () => commands.push('select') },
  });
  function input(pad, keys = [], dt = 1 / 60) {
    const padPressed = edges.update(pad).pressed;
    const i = intentFrom({ pad, padPressed, keys: new Set(keys) }, dt);
    return phone.intent(i, { pad, padPressed, dt }) ?? i;
  }
  const frame = (pad, keys, dt) => driveControl(input(pad, keys, dt));
  return { vehicle, commands, phone, input, frame };
}

test('D-pad directions navigate once and never steer while the phone handles the frame', () => {
  const { vehicle, commands, phone, frame } = phoneControls();
  for (const [dir, steer] of [['left', -1], ['right', 1]]) {
    const held = { [dir]: true };
    vehicle.speed = steer * (DRIVING_LIMIT + 1);
    assert.equal(phone.open(), false);
    assert.equal(frame(held).steer, steer, 'full steering when opening is denied');
    vehicle.speed = steer * DRIVING_LIMIT;
    assert.equal(frame({ ...held, up: true }, [], PAD_HOLD).steer, 0, 'opening frame');
    assert.equal(phone.isOpen, true);
    assert.equal(frame({}).steer, 0, 'release');
    assert.equal(frame(held).steer, 0, dir);
    assert.equal(frame(held).steer, 0, 'held without a new press');
    assert.equal(frame({ ...held, a: true }).steer, 0, 'select');
    assert.equal(frame({ ...held, back: true }).steer, 0, 'closing frame');
    assert.equal(phone.isOpen, false);
    assert.equal(frame(held).steer, steer, 'steering resumes on the next closed frame');
    assert.equal(frame({}).steer, 0, 'released after closing');
  }
  assert.deepEqual(commands, ['left', 'select', 'right', 'select']);
});

test('phone navigation preserves stick, keyboard and pedals through simultaneous inputs and releases', () => {
  const { vehicle, phone, frame } = phoneControls();
  for (const speed of [0, 2, -DRIVING_LIMIT]) {
    vehicle.speed = speed;
    assert.ok(phone.open());
    const gas = { left: true, rt: 0.75 };
    assert.deepEqual(frame({ ...gas, lx: 0.4 }), { steer: 0.4, throttle: 0.75, brake: false, handbrake: false });
    assert.deepEqual(frame(gas), { steer: 0, throttle: 0.75, brake: false, handbrake: false }, 'stick centered');
    assert.deepEqual(frame({ right: true }, ['KeyA', 'KeyW']), { steer: -1, throttle: 1, brake: false, handbrake: false });
    assert.deepEqual(frame({ right: true, lt: 0.6 }), { steer: 0, throttle: -0.6, brake: false, handbrake: false });
    assert.deepEqual(frame({ ...gas, lt: 0.6 }), { steer: 0, throttle: 0, brake: true, handbrake: false });
    assert.equal(frame({ left: true, right: true }).steer, 0, 'opposing directions');
    assert.equal(frame({ right: true }).steer, 0, 'releasing left while right stays held');
    phone.close();
  }
});

test('Start + Right + Y pauses without steering or interacting when the phone consumes the buttons', () => {
  const { phone, commands, input } = phoneControls();
  const buttons = { start: true, right: true, y: true, lx: 0 };
  const closed = input(buttons);
  assert.equal(driveControl(closed).steer, 1);
  assert.equal(closed.interact, true);
  assert.equal(closed.pause, true);
  input({}); // release before pressing the same buttons with the phone open

  assert.ok(phone.open());
  phone.home = () => commands.push('home');
  const start = input(buttons);
  assert.deepEqual(commands, ['right', 'home']);
  assert.equal(phone.isOpen, false);
  assert.equal(start.pause, true);
  assert.equal(start.interact, false);
  assert.equal(start.dpadSteer, 0);
  assert.equal(driveControl(start).steer, 0);
});

test('Start filters an already held Left when the stick centers and keeps the pedal', () => {
  const { phone, commands, input } = phoneControls();
  assert.ok(phone.open());
  const held = { left: true, rt: 0.75 };
  assert.equal(driveControl(input({ ...held, lx: 0.4 })).steer, 0.4);
  const start = input({ ...held, lx: 0, start: true });
  assert.deepEqual(commands, ['left']);
  assert.equal(phone.isOpen, false);
  assert.equal(start.pause, true);
  assert.equal(start.interact, false);
  assert.equal(start.dpadSteer, 0);
  assert.deepEqual(driveControl(start), { steer: 0, throttle: 0.75, brake: false, handbrake: false });
});

test('Start keeps stick and keyboard driving intact and applies the phone walking limits on foot', () => {
  const car = phoneControls();
  assert.ok(car.phone.open());
  const stick = car.input({ start: true, left: true, lx: 0.4, lt: 0.6 });
  assert.equal(stick.pause, true);
  assert.deepEqual(driveControl(stick), { steer: 0.4, throttle: -0.6, brake: false, handbrake: false });
  car.input({});
  assert.ok(car.phone.open());
  const keys = car.input({ start: true, right: true }, ['KeyA', 'KeyW']);
  assert.equal(keys.pause, true);
  assert.equal(keys.dpadSteer, 0);
  assert.deepEqual(driveControl(keys), { steer: -1, throttle: 1, brake: false, handbrake: false });

  const foot = phoneControls('foot');
  assert.ok(foot.phone.open());
  const walking = foot.input({ start: true, y: true }, ['KeyD', 'KeyW', 'ShiftLeft']);
  assert.equal(walking.pause, true);
  assert.equal(walking.interact, false);
  assert.equal(walking.run, false);
  assert.equal(walking.forward, 0.6);
  assert.equal(walking.strafe, 0.6);
});

test('home grid navigation wraps sideways and stops at the top and bottom rows', () => {
  assert.equal(gridMove(0, 'left', 4, 12), 11);
  assert.equal(gridMove(11, 'right', 4, 12), 0);
  assert.equal(gridMove(5, 'up', 4, 12), 1);
  assert.equal(gridMove(1, 'up', 4, 12), 1);
  assert.equal(gridMove(5, 'down', 4, 12), 9);
  assert.equal(gridMove(9, 'down', 4, 12), 9);
  assert.equal(gridMove(3, 'down', 4, 6), 3);
  assert.equal(gridMove(0, 'down', 4, 0), 0);
});

test('apps, sites and contacts are fictional and complete', () => {
  const ids = APPS.map((a) => a.id);
  for (const id of ['phone', 'messages', 'browser', 'maps', 'camera', 'music', 'settings', 'autos', 'homes', 'bank', 'stocks']) assert.ok(ids.includes(id), id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(APPS.filter((a) => a.dock).length, 4);
  for (const s of Object.values(SITES)) assert.match(s.host, /\.cta$/, 'no real domains');
  assert.ok(CONTACTS.some((c) => c.number === '911'));
  assert.ok(CONTACTS.some((c) => c.id === 'mechanic'));
  for (const c of CONTACTS.filter((x) => x.number !== '911')) assert.match(c.number, /^660-555-01\d\d$/, 'reserved fictional numbers');
});

test('messages thread by sender, count unread and stay bounded', () => {
  const log = [];
  pushMessage(log, { from: 'Dale', text: 'On my way' });
  pushMessage(log, { from: 'Grand River Autos', text: 'Receipt' });
  pushMessage(log, { from: 'Dale', text: 'Parked outside' });
  pushMessage(log, { from: 'Me', text: 'Thanks', mine: true });
  assert.equal(unreadCount(log), 3);
  const t = threads(log);
  assert.equal(t[0].from, 'Me');
  assert.equal(t.find((x) => x.from === 'Dale').count, 2);
  assert.equal(t.find((x) => x.from === 'Dale').last.text, 'Parked outside');
  for (let k = 0; k < 100; k++) pushMessage(log, { from: 'Spam', text: String(k) }, 60);
  assert.equal(log.length, 60);
  assert.ok(log.at(-1).id > log[0].id);
});

test('bank history, quotes, fares and money read like a real phone', () => {
  const ledger = [];
  assert.equal(ledgerEntry(ledger, 0, 'nothing'), null);
  ledgerEntry(ledger, -285, 'Grand River Autos');
  ledgerEntry(ledger, 160, '');
  assert.equal(ledger[0].label, 'Deposit');
  assert.equal(ledger[1].delta, -285);
  assert.deepEqual(carQuote(285, { paint: 15, options: [{ price: 65 }, { price: 40 }] }), { subtotal: 405, tax: 0, delivery: 0, total: 405 });
  assert.equal(carQuote(100, { taxRate: 0.1 }).total, 110);
  assert.equal(taxiFare(0), 4);
  assert.ok(taxiFare(1000) > taxiFare(200));
  assert.equal(taxiFare(1e6), 48, 'fares are capped');
  assert.equal(money(1234), '$1,234');
  assert.equal(money(-15), '−$15');
});

test('every vehicle gets a dealer class and a readable spec sheet', () => {
  for (const [kind, spec] of Object.entries(VEHICLES)) {
    assert.ok(classOf(kind), kind);
    if (!spec.topSpeed) continue;
    const sheet = specSheet(spec);
    assert.equal(sheet.length, 6, kind);
    for (const [, v] of sheet) assert.ok(v && !/NaN|undefined/.test(v), `${kind}: ${v}`);
  }
  assert.equal(classOf('coupe', 'vesper'), 'sports');
  assert.equal(classOf('suv', 'crawler'), 'suv');
  assert.equal(specSheet(VEHICLES.coupe, 150)[0][1], '150 mph');
});

const memoryWallet = () => {
  const map = new Map();
  const storage = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  let pending = Promise.resolve();
  const lock = (work) => { const r = pending.then(work); pending = r.catch(() => {}); return r; };
  const wallet = new LocalWallet(storage, lock);
  wallet.cash = 900;
  wallet.save();
  return { wallet, map };
};

test('without the homes API the phone buys through the wallet: one bay, paint, parts, and no copy of its own', async () => {
  const { wallet, map } = memoryWallet();
  const roam = { wallet, town: null, doors: [], player: { x: 0, z: 0 } };
  const homes = new PhoneHomes(roam);
  assert.equal(homes.live, false);
  const models = homes.models();
  assert.equal(models.length, Object.keys(DEALER_CATALOG).length);
  const coupe = models.find((m) => m.id === 'coupe');
  assert.ok(coupe.paints.length > 3 && coupe.options.length >= 2);
  const paint = coupe.paints.find((p) => p.id !== 'factory');
  const res = await homes.buyCar({ model: coupe, paint, options: ['tune'], garage: homes.garages()[0] });
  assert.equal(res.status, 'purchased');
  assert.equal(res.ok, true);
  assert.equal(res.paid, coupe.price + paint.price + 65);
  assert.equal(wallet.cash, 900 - res.paid);
  const bay = wallet.town.bays.find(Boolean);
  assert.equal(bay.kind, 'coupe');
  assert.equal(bay.tune, true);
  assert.equal(bay.colour, paint.colour);
  assert.equal(homes.cars().length, 1);
  assert.equal(homes.garages()[0].free, homes.garages()[0].capacity - 1);
  assert.deepEqual([...map.keys()], ['cta.wallet.v1'], 'the phone keeps no ownership store');
  wallet.cash = 50;
  wallet.save();
  const poor = await homes.buyCar({ model: models.find((m) => m.id === 'vesper'), paint: null, options: [], garage: null });
  assert.equal(poor.ok, false);
  assert.equal(poor.status, 'unaffordable');
  assert.equal(wallet.town.bays.filter(Boolean).length, 1);
});

test('with the homes API the phone only forwards orders and reads garages from it', async () => {
  const calls = [];
  const api = {
    onChange: (fn) => { calls.push(['onChange']); return () => {}; },
    vehicleCatalogue: () => [{ model: 'vesper', kind: 'coupe', name: 'Vesper Twelve', price: 425, class: 'Grand tourer', seats: 2, topSpeedMph: 132,
      colours: [{ name: 'Factory', value: 0x1d82d5 }, { name: 'Lake blue', value: 0x367998 }], parts: [{ id: 'tune', name: 'Engine tune', price: 65 }], curbDelivery: false, fitsGarage: true }],
    garages: () => [{ homeId: 'home:7', name: 'Bungalow on Clay Street', kind: 'single', bays: 1, cars: [null] }],
    listing: (id) => ({ id, pos: [10, 20] }),
    purchaseVehicle: async (model, opts) => { calls.push(['purchaseVehicle', model, opts]); return { ok: true, status: 'purchased', cash: 10, total: 490, vehicle: { id: 'dealer:vesper-abc123', status: 'garage', bay: 0 } }; },
    listings: () => [{ id: 'home:7', buildingId: 7, name: 'Bungalow on Clay Street', type: 'bungalow', typeLabel: 'Bungalow', street: 'Clay Street', price: 260, beds: 2, baths: 1, sqft: 980,
      garage: { kind: 'single', bays: 1, label: 'Garage' }, pos: [10, 20], status: 'for-sale' }],
    buyHome: async (id) => { calls.push(['buyHome', id]); return { ok: false, status: 'unaffordable', message: 'Not enough' }; },
    ownedHomes: () => [],
    requestDelivery: (id) => { calls.push(['requestDelivery', id]); return { ok: true, status: 'scheduled', eta: 30 }; },
    personalVehicle: () => ({ id: 'dealer:vesper-abc123' }),
  };
  const roam = { homes: api, wallet: { cash: 500, refresh() {} }, course: { buildings: [] } };
  const homes = new PhoneHomes(roam);
  assert.equal(homes.live, true);
  const [m] = homes.models();
  assert.equal(m.name, 'Vesper Twelve');
  assert.equal(m.class, 'sports');
  assert.equal(m.paints[1].colour, 0x367998);
  const g = homes.garages(m);
  assert.equal(g[0].id, 'home:7');
  assert.equal(g[0].free, 1);
  assert.deepEqual(g[0].pos, [10, 20]);
  assert.equal(g.some((x) => x.curb), false, 'no curb drop for a car too dear for the flatbed');
  const res = await homes.buyCar({ model: m, paint: m.paints[1], options: ['tune'], garage: g[0] });
  assert.equal(res.ok, true);
  assert.equal(res.paid, 490);
  assert.deepEqual(calls.find((c) => c[0] === 'purchaseVehicle').slice(1), ['vesper', { colour: 0x367998, parts: ['tune'], deliverTo: 'home:7' }]);
  const home = homes.listings()[0];
  assert.equal(home.garage, 1);
  assert.equal(home.address, 'Bungalow · Clay Street');
  const bought = await homes.buyHome(home);
  assert.equal(bought.ok, false);
  assert.equal(bought.message, 'Not enough');
  const sent = await homes.deliverCar(null, { x: 0, z: 0, heading: 0 });
  assert.equal(sent.ok, true);
  assert.deepEqual(calls.find((c) => c[0] === 'requestDelivery'), ['requestDelivery', 'dealer:vesper-abc123']);
  assert.equal(succeeded({ status: 'scheduled' }), true);
  assert.equal(succeeded({ ok: false, status: 'full' }), false);
});

test('listing floor area comes from the footprint', () => {
  assert.equal(polyArea([[0, 0], [10, 0], [10, 8], [0, 8]]), 80);
  assert.equal(polyArea([]), 0);
});
