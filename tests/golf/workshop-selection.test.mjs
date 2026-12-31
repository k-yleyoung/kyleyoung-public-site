import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalWallet } from '../../public/golf/js/roam-economy.js';
import { TownLife } from '../../public/golf/js/town-life.js';
import { PRICES, VENUES } from '../../public/golf/js/town-progress.js';
import { carName } from '../../public/golf/js/town-workshop.js';
import { VEHICLES } from '../../public/golf/js/vehicle.js';

// Keep the real panel, button handlers and angle controls, without drawing the model.
function createElement(tag) {
  return {
    tag, nodes: [], style: { setProperty() {} }, classList: { add() {}, toggle() {} },
    append(child) { this.nodes.push(child, ...child.nodes); },
    addEventListener(name, fn) { this[name] = fn; },
    setAttribute(name, value) { this[name] = value; },
    querySelector() {},
  };
}

async function start(t, action) {
  const previous = globalThis.document;
  globalThis.document = { createElement };
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });

  const wallet = new LocalWallet(null);
  const checkIn = action === 'check-in', refused = action === 'refused repair';
  const car = { id: 'park:1', kind: 'car', colour: 0x123456, condition: 40 };
  wallet.cash = refused ? 0 : 100;
  wallet.town.bays[1] = { ...car, id: 'park:2', condition: 80 };
  const outside = { kind: 'car', health: 1 };
  const vehicles = new Map();
  if (checkIn) {
    // A confirmed deposit whose first save failed offers "Finish saving bay".
    const save = t.mock.method(wallet, 'save', () => false);
    await wallet.keepCar(0, car, () => true);
    save.mock.restore();
    assert.equal(wallet.pendingCar(0).confirmed, 1);
  } else {
    wallet.town.bays[0] = car;
    vehicles.set('garage:p1:0', outside);
  }

  let release, calls = 0;
  const gate = new Promise(resolve => { release = resolve; });
  wallet.lock = work => { calls++; return gate.then(work); };
  const town = Object.assign(Object.create(TownLife.prototype), {
    wallet, doors: {}, tapeView: { dispose() {} },
    r: { vehicles, player: { mode: 'interior' }, inside: { b: { venue: VENUES.garage.type } },
      input: { surface: { focus() {} } } },
    hud: {
      open(panel) { this.close(); this.panel = panel; panel.isConnected = true; },
      close() { if (this.panel) this.panel.isConnected = false; },
      setCash(value) { this.cash = value; },
    },
    modal() {},
    showModel(title, content, sub, name, index, angles, preview, view) {
      TownLife.prototype.showModel.call(this, title, content, sub, name, index, angles, () => {}, view);
    },
    retrieve: slot => slot,
  });
  const button = label => town.panel.nodes.find(n => n.tag === 'button' && n.textContent.startsWith(label));
  const click = label => {
    const node = button(label);
    assert.ok(node && node.disabled === undefined, label);
    return node.click();
  };
  town.openGarage(0);
  const pending = click(checkIn ? 'Finish saving bay' : 'Repair ·');
  assert.equal(calls, 1);
  async function finish() {
    release();
    await pending;
    assert.equal(calls, 1);
    assert.equal(wallet.cash, refused ? 0 : checkIn ? 100 : 100 - PRICES.repair);
    assert.equal(wallet.town.bays[0].id, car.id);
    assert.equal(wallet.town.bays[0].condition, refused || checkIn ? 40 : 100);
    assert.equal(wallet.town.bays[1].condition, 80);
    if (checkIn) {
      assert.equal(wallet.pendingCar(0), null);
      assert.equal(town.checkingIn, false);
    } else {
      assert.equal(outside.health, refused ? 1 : VEHICLES.car.health);
      assert.equal(town.hud.cash, wallet.cash);
    }
  }
  const status = () => town.panel.nodes.find(n => n.role === 'status').textContent;
  const condition = () => town.panel.nodes.find(n => n.textContent?.startsWith('Condition '))?.textContent;
  return { town, button, click, finish, status, condition };
}

for (const [action, notice] of [
  ['repair', 'Repairs complete.'],
  ['check-in', 'Car checked in.'],
  ['refused repair', 'Cash balance is too low.'],
]) {
  test(action + ' leaves bay 2, its rear view and retrieval target selected', async t => {
    const { town, button, click, finish, status, condition } = await start(t, action);
    click('Bay 2');
    click('Rear');
    const panel = town.panel;
    assert.equal(status(), 'Wallet · $' + town.wallet.cash);
    await finish();
    assert.equal(town.selected, 1);
    assert.equal(town.panel, panel);
    assert.equal(button('Rear')['aria-pressed'], 'true');
    assert.equal(status(), 'Wallet · $' + town.wallet.cash);
    assert.equal(button('Bay 1').textContent, 'Bay 1 · ' + carName(town.state.bays[0]));
    assert.match(condition(), /^Condition 80%/);
    assert.equal(click('Take out car'), 1);
    click('Leave bench');
    town.openGarage();
    assert.match(button('Bay 2').className, /primary/);
    assert.equal(click('Take out car'), 1);
  });

  test(action + ' refreshes the original panel when still current', async t => {
    const { town, finish, status } = await start(t, action);
    await finish();
    assert.equal(town.selected, 0);
    assert.equal(status(), notice);
  });
}

test('returning to bay 1 before repair settles refreshes the controls in the chosen view', async t => {
  const { town, button, click, finish, condition, status } = await start(t, 'repair');
  click('Bay 2');
  click('Bay 1');
  click('Rear');
  assert.match(condition(), /^Condition 40%/);
  assert.equal(button('Repair').disabled, undefined);
  await finish();
  assert.match(condition(), /^Condition 100%/);
  assert.notEqual(button('Repair').disabled, undefined);
  assert.equal(status(), 'Wallet · $75');
  assert.equal(button('Rear')['aria-pressed'], 'true');
  assert.equal(town.selected, 0);
  assert.equal(click('Bring to forecourt'), 0);
});

test('returning to the pending bay replaces Finish saving with the checked-in car', async t => {
  const { town, button, click, finish, condition } = await start(t, 'check-in');
  click('Bay 2');
  click('Bay 1');
  assert.ok(button('Finish saving bay'));
  await finish();
  assert.ok(!button('Finish saving bay'));
  assert.equal(button('Bay 1').textContent, 'Bay 1 · ' + carName(town.state.bays[0]));
  assert.match(condition(), /^Condition 40%/);
  assert.equal(click('Take out car'), 0);
});

test('changing the view on the original panel during repair keeps that angle', async t => {
  const { button, click, finish } = await start(t, 'repair');
  click('Side');
  await finish();
  assert.equal(button('Side')['aria-pressed'], 'true');
});

test('a changed car in the refreshed wallet replaces stale options without resetting the view', async t => {
  const { town, button, click, finish, condition } = await start(t, 'repair');
  click('Bay 2');
  click('Rear');
  // The queued wallet action reads the latest collection under its lock.
  town.state.bays[1] = { ...town.state.bays[1], id: 'park:3', kind: 'pickup', tune: true };
  await finish();
  assert.equal(button('Bay 2').textContent, 'Bay 2 · ' + carName(town.state.bays[1]));
  assert.match(condition(), /Street tune installed/);
  assert.notEqual(button('Tune engine').disabled, undefined);
  assert.equal(button('Rear')['aria-pressed'], 'true');
  assert.equal(click('Take out car'), 1);
});

test('an empty bay stays selected while another bay finishes saving', async t => {
  const { town, button, click, finish, status } = await start(t, 'check-in');
  click('Bay 3');
  await finish();
  assert.equal(town.selected, 2);
  assert.match(button('Bay 3').className, /primary/);
  assert.equal(button('Bay 1').textContent, 'Bay 1 · ' + carName(town.state.bays[0]));
  assert.equal(status(), 'Wallet · $100');
  assert.ok(!button('Take out car'));
});

test('a new deposit receipt and room state refresh controls in the occupied bay', async t => {
  const { town, button, click, finish, status } = await start(t, 'repair');
  click('Bay 2');
  click('Rear');
  assert.equal(button('Finish saving bay'), undefined);
  const receipt = { car: town.state.bays[1], confirmed: 1, attempt: 'pending-transfer' };
  t.mock.method(town.wallet, 'pendingCar', slot => slot === 1 ? receipt : null);
  town.r.net = { online: true };
  await finish();
  assert.equal(town.selected, 1);
  assert.equal(status(), 'Wallet · $75');
  assert.equal(button('Finish saving bay')?.disabled, '');
  assert.equal(button('Release bay')?.disabled, '');
  assert.equal(button('Rear')['aria-pressed'], 'true');
});

test('closing the bench during repair leaves it closed', async t => {
  const { town, click, finish } = await start(t, 'repair');
  click('Leave bench');
  await finish();
  assert.equal(town.panel, null);
});

test('check-in cannot replace a newer panel even if the original remains connected', async t => {
  const { town, finish } = await start(t, 'check-in');
  const original = town.panel;
  town.show('Personal garage', []); // A matching title does not establish ownership.
  original.isConnected = true;
  const newer = town.panel;
  await finish();
  assert.ok(town.panel === newer);
});

test('a detached repair panel is not reopened', async t => {
  const { town, finish } = await start(t, 'repair');
  const original = town.panel;
  town.hud.close();
  await finish();
  assert.ok(town.panel === original);
  assert.equal(original.isConnected, false);
});
