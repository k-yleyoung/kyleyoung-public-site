import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalWallet } from '../../public/golf/js/roam-economy.js';
import { TownLife } from '../../public/golf/js/town-life.js';
import { VENUES } from '../../public/golf/js/town-progress.js';
import { TownWorkshop } from '../../public/golf/js/town-workshop.js';

function counter(t, site = 'parts') {
  const previous = globalThis.document;
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  globalThis.document = {
    createElement(tag) {
      return {
        tag, children: [], style: { setProperty() {} }, classList: { add() {} },
        append(child) { this.children.push(child); },
        setAttribute(key, value) { this[key] = value; },
        addEventListener(event, fn) { this[event] = fn; },
        querySelector() { return null; },
      };
    },
  };

  // Delay only the lock. The button, availability check and wallet action are real.
  let resume, reject;
  const wait = new Promise((resolve, fail) => { resume = resolve; reject = fail; });
  const wallet = new LocalWallet(null, work => wait.then(work));
  wallet.cash = 125;
  wallet.town.bays[0] = { id: 'park:1', kind: 'car', condition: 100, colour: 1 };
  wallet.town.bays[1] = { id: 'park:2', kind: 'pickup', condition: 100, colour: 2 };
  let mounted;
  const town = Object.assign(Object.create(TownLife.prototype), {
    wallet, doors: {}, tapeView: { dispose() {} }, showCar: TownLife.prototype.show,
    r: {
      vehicles: new Map(), inside: { b: { venue: VENUES[site].type } }, player: { mode: 'interior' },
      input: { keys: new Set(), unlock() {}, surface: { focus() {} } },
    },
    hud: {
      setCash() {},
      close() { if (mounted) mounted.isConnected = false; },
      open(panel) { this.close(); mounted = panel; panel.isConnected = true; },
    },
  });
  town.workshop = new TownWorkshop(town);
  const update = t.mock.method(town, 'update');
  const nodes = (node = town.panel) => [node, ...node.children.flatMap(child => nodes(child))];
  const button = label => nodes().find(n => n.tag === 'button' && n.textContent.startsWith(label));
  function click(label) {
    const btn = button(label);
    assert.ok(btn && btn.disabled === undefined, label);
    return btn.click();
  }
  function checkBay(number, status) {
    const selected = nodes().filter(n => n.className === 'btn primary' && n.textContent.startsWith('Bay '));
    assert.deepEqual(selected.map(n => n.textContent.split(' · ')[0]), ['Bay ' + number]);
    assert.equal(nodes().find(n => n.role === 'status').textContent, status);
  }
  town.workshop.open(0);
  return { town, wallet, click, button, checkBay, resume, reject, update };
}

test('a brake fit charges bay 1 once and refreshes the wallet and parts on bay 2', async t => {
  const { wallet, click, button, checkBay, resume, update } = counter(t);
  const fit = click('Fit Sport brakes');
  click('Bay 2');
  checkBay(2, 'Wallet · $125');
  wallet.town.bays[1].tires = true;
  resume();
  await fit;
  assert.equal(update.mock.callCount(), 1);
  assert.deepEqual(update.mock.calls[0].arguments[0], { type: 'brakes', slot: 0, id: 'park:1' });
  assert.equal(wallet.cash, 75);
  assert.equal(wallet.town.bays[0].brakes, true);
  assert.equal(wallet.town.bays[1].brakes, undefined);
  checkBay(2, 'Wallet · $75');
  assert.equal(button('Installed').disabled, '');
  assert.ok(button('Fit Sport brakes'));
});

test('a refused tire fit leaves bay 2 selected without a bay 1 error', async t => {
  const { wallet, click, checkBay, resume } = counter(t);
  const fit = click('Fit Road tires');
  click('Bay 2');
  wallet.cash = 59;
  resume();
  await fit;
  assert.equal(wallet.cash, 59);
  assert.equal(wallet.town.bays[0].tires, undefined);
  checkBay(2, 'Wallet · $59');
});

test('a rejected update does not take over the next bay', async t => {
  const { wallet, click, checkBay, reject } = counter(t);
  const fit = click('Fit Sport brakes');
  click('Bay 2');
  reject(new Error('Lock unavailable'));
  await fit;
  assert.equal(wallet.cash, 125);
  assert.equal(wallet.town.bays[0].brakes, undefined);
  checkBay(2, 'Wallet · $125');
});

test('returning to bay 1 while tires are pending shows the fitted tires and new balance', async t => {
  const { click, checkBay, button, resume } = counter(t);
  const fit = click('Fit Road tires');
  click('Bay 2');
  click('Bay 1');
  resume();
  await fit;
  checkBay(1, 'Wallet · $65');
  assert.equal(button('Installed').disabled, '');
  assert.equal(button('Fit Road tires'), undefined);
});

test('back to garage keeps the garage open on bay 2 after a fit', async t => {
  const { town, wallet, click, resume, checkBay } = counter(t, 'garage');
  const fit = click('Fit Sport brakes');
  click('Bay 2');
  click('Back to garage');
  const garage = town.panel;
  assert.equal(garage['aria-label'], 'Personal garage');
  resume();
  await fit;
  assert.equal(town.panel === garage, true);
  assert.equal(town.selected, 1);
  checkBay(2, 'Wallet · $75');
  assert.equal(wallet.cash, 75);
  assert.equal(wallet.town.bays[0].brakes, true);
});

test('an outstanding garage repair refreshes the selected parts page without returning to the garage', async t => {
  const { town, wallet, click, resume, checkBay, button } = counter(t, 'garage');
  wallet.town.bays[0].condition = 50;
  town.openGarage(0);
  const repair = click('Repair ·');
  click('Brakes & tires');
  click('Bay 2');
  checkBay(2, 'Wallet · $125');
  resume();
  await repair;
  assert.equal(wallet.town.bays[0].condition, 100);
  assert.ok(button('Fit Sport brakes'));
  assert.ok(button('Back to garage'));
  checkBay(2, 'Wallet · $100');
});

test('a pending parts request cannot overwrite another town dialog', async t => {
  const { town, wallet, click, resume } = counter(t, 'garage');
  const fit = click('Fit Sport brakes');
  town.show('Town guide', []);
  const other = town.panel;
  resume();
  await fit;
  assert.equal(town.panel === other, true);
  assert.equal(wallet.cash, 75);
});

test('leaving the counter does not reopen it when the fit completes', async t => {
  const { town, wallet, click, resume } = counter(t);
  const fit = click('Fit Road tires');
  click('Leave parts counter');
  resume();
  await fit;
  assert.equal(town.panel, null);
  assert.equal(wallet.cash, 65);
});

test('an uninterrupted fit still shows its result on the original bay', async t => {
  const { click, checkBay, button, resume } = counter(t);
  const fit = click('Fit Sport brakes');
  resume();
  await fit;
  checkBay(1, 'Sport brakes fitted.');
  assert.equal(button('Installed').disabled, '');
});
