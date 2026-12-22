// Brett's additions (local-launch.js, local-tower.js, local-wtc.js, local-roadster.js) draw their own prompts
// above the HUD and read keys on the window. They must step aside for the City menu, the map and the phone,
// pause with the game, work by tap or click as well as by key, and not set off the game's own keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Launch } from '../../public/golf/js/local-launch.js';
import { Tower } from '../../public/golf/js/local-tower.js';
import { WorldTradeCenter } from '../../public/golf/js/local-wtc.js';
import { Roadster } from '../../public/golf/js/local-roadster.js';
import { ignoreKey, menuOpen, screenBusy, typing } from '../../public/golf/js/local-gate.js';
import { RoamHud } from '../../public/golf/js/hud-roam.js';

/** Just enough DOM for these modules: elements with style, text, children, attributes and click handlers. */
class El {
  constructor(tag) {
    this.tagName = tag.toUpperCase(); this.style = { cssText: '', display: '' }; this.children = []; this.attrs = {};
    this.textContent = ''; this.classList = { set: new Set(), add: (c) => this.classList.set.add(c), contains: (c) => this.classList.set.has(c), toggle() {} };
  }
  append(...c) { for (const x of c) { this.children.push(x); x.parent = this; } }
  remove() { const p = this.parent; if (p) p.children.splice(p.children.indexOf(this), 1); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(type, fn) { this['on' + type] = fn; }
  blur() {}
  closest() { return null; }
  getContext() { return null; }
  get childElementCount() { return this.children.length; }
  get firstElementChild() { return this.children[0] ?? null; }
  get lastElementChild() { return this.children.at(-1) ?? null; }
  set className(v) { for (const c of String(v).split(/\s+/).filter(Boolean)) this.classList.add(c); }
}
const listeners = [];
const timers = [];
globalThis.document = { createElement: (t) => new El(t), body: new El('body'), querySelector: () => null };
globalThis.addEventListener = (type, fn, capture) => listeners.push({ type, fn, capture: !!capture });
globalThis.setInterval = (fn) => { timers.push(fn); return timers.length; };
globalThis.innerWidth = 800; globalThis.innerHeight = 600;

/** A key event as the window sees it; `target` stands in for where focus was. */
function key(code, { target = null, repeat = false } = {}) {
  const e = { code, repeat, target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
  for (const l of listeners.filter((x) => x.type === 'keydown' && x.capture)) l.fn(e);
  for (const l of listeners.filter((x) => x.type === 'keydown' && !x.capture)) l.fn(e);
  return e;
}
const tick = () => { for (const fn of timers) fn(); };

function fakeRoam(at = [0, 0]) {
  const camera = { far: 1000, position: { set() {} }, up: { set() {} }, lookAt() {}, updateProjectionMatrix() {} };
  return {
    paused: false, hud: { overlayOpen: false, toast() {}, visible: true }, phone: { isOpen: false }, socialOpen: false, town: null,
    player: { mode: 'foot', x: at[0], z: at[1], y: 0 }, avatar: {}, cam: {}, camera, vehicles: new Map(),
    input: { touch: false, keys: new Set(), unlock() {} }, world: { heightAt: () => 0, course: { bounds: { minX: -1e4, maxX: 1e4, minZ: -1e4, maxZ: 1e4 } } },
    myVehicle: () => null, setRoamFov() {}, teleport: async () => {},
  };
}

test('the gate: menus and the phone hold the add-ons, and typing in a box never reaches them', () => {
  const r = fakeRoam();
  assert.equal(screenBusy(r), false);
  for (const [k, v] of [['paused', true], ['socialOpen', true], ['homeAccountOpen', true]]) {
    assert.equal(menuOpen({ ...r, [k]: v }), true, k);
  }
  assert.equal(menuOpen({ ...r, hud: { overlayOpen: true } }), true);
  assert.equal(menuOpen({ ...r, town: { atlas: { active: true } } }), true);
  assert.equal(menuOpen({ ...r, phone: { isOpen: true } }), false); // the phone does not pause the game…
  assert.equal(screenBusy({ ...r, phone: { isOpen: true } }), true); // …but prompts must not cover it
  const field = { closest: (sel) => (sel.includes('input') ? {} : null) };
  assert.equal(typing({ target: field }), true);
  assert.equal(ignoreKey(r, { target: field }), true);
  assert.equal(ignoreKey(r, { target: null }), false);
});

test('the Starship waits while the game is paused, and its cockpit gets out of the way of the City menu', () => {
  const r = fakeRoam([201, -493]);
  const extras = { rocket: { position: { y: 5, set() {} }, rotation: { set() {} }, rotateX() {}, parent: { add() {} } } };
  const launch = new Launch(r, extras, [201, -493]);
  tick();
  assert.equal(launch.boardBtn.style.display, 'block');
  r.paused = true;
  tick();
  assert.equal(launch.boardBtn.style.display, 'none', 'no Board button over the City menu');
  key('KeyE');
  assert.equal(launch.state, null, 'E behind the menu does not board');
  r.paused = false;
  key('KeyE');
  assert.equal(launch.state, 'ready');
  launch.start = function () { this.state = 'count'; this.t = 10; this.gain = { gain: { value: 1 } }; };
  launch.start();
  launch.draw = () => {};
  launch.frame(0.1);
  const t = launch.t;
  assert.equal(launch.canvas.style.display, 'block');
  r.paused = true;
  for (let i = 0; i < 50; i++) assert.equal(launch.frame(0.1), true);
  assert.equal(launch.t, t, 'the countdown holds while paused');
  assert.equal(launch.canvas.style.display, 'none', 'the full-screen cockpit no longer covers the menu');
  assert.equal(launch.exitBtn.style.display, 'none');
  assert.equal(launch.gain.gain.value, 0, 'the engines go quiet');
  r.paused = false;
  launch.frame(0.1);
  assert.ok(launch.t < t, 'and carries on after Resume');
  assert.equal(launch.canvas.style.display, 'block');
  r.phone.isOpen = true;
  launch.frame(0.1);
  assert.equal(launch.canvas.style.display, 'none', 'the phone shows over the flight');
  assert.ok(launch.t < t - 0.15, 'which keeps going behind it');
});

test('on a touch screen the Starship flies by hold buttons that press the flight keys', () => {
  const r = fakeRoam([201, -493]);
  r.input.touch = true;
  r.touch = { visible: true };
  const extras = { rocket: { position: { y: 5, set() {} }, rotation: { set() {} }, rotateX() {}, parent: { add() {} } } };
  const launch = new Launch(r, extras, [201, -493]);
  launch.draw = () => {};
  launch.board();
  Object.assign(launch, { state: 'fly', t: 10, gain: { gain: { value: 0 } } });
  launch.frame(0.1);
  assert.equal(launch.touchPad.style.display, 'flex');
  assert.equal(r.hud.visible, false, 'the HUD does not show through the cockpit windows');
  assert.equal(r.touch.visible, false, 'nor the walking stick and Punch button under the Starship\'s own pad');
  assert.deepEqual([launch.boardBtn, launch.launchBtn, launch.ejectBtn].map((b) => b.textContent), ['Board Starship', 'LAUNCH', 'EJECT DRAGON'],
    'no key letters on a touch screen');
  assert.doesNotMatch(launch.help.textContent, /Space|Shift/, 'no keyboard keys in the touch help');
  const buttons = launch.touchPad.children.flatMap((g) => g.children);
  const byLabel = (label) => buttons.find((b) => b.textContent === label);
  assert.deepEqual(buttons.map((b) => b.textContent), ['◀', '▶', 'Faster', 'Slower', 'Up', 'Down', 'View']);
  const up = byLabel('Up');
  up.onpointerdown({ preventDefault() {}, pointerId: 1 });
  const alt = launch.alt;
  for (let i = 0; i < 10; i++) launch.frame(0.1);
  assert.ok(launch.alt > alt + 20, 'holding Up climbs');
  up.onpointerup();
  assert.equal(launch.keys.has('Space'), false);
  // the flight keys are the capsule's alone; menu keys and browser shortcuts still reach the game
  assert.equal(key('KeyE').defaultPrevented, true, 'E does not also enter a car or door under the craft');
  assert.equal(key('Digit2').defaultPrevented, true, 'nor pick a weapon');
  assert.equal(key('KeyB').defaultPrevented, true, 'nor sound a horn');
  assert.equal(key('Escape').defaultPrevented, false, 'Esc still pauses');
  assert.equal(key('KeyM').defaultPrevented, false, 'M still opens the map');
  assert.equal(key('Tab').defaultPrevented, false);
  byLabel('View').onclick();
  assert.equal(launch.outside, true);
  r.paused = true;
  launch.frame(0.1);
  assert.equal(launch.touchPad.style.display, 'none', 'not over the City menu');
  r.paused = false;
  launch.leave();
  assert.equal(launch.touchPad.style.display, 'none');
  assert.equal(r.hud.visible, true);
  assert.equal(r.touch.visible, true);
});

test('the car park lift opens by tap, closes with Esc without pausing, and steps through an empty floor', () => {
  const r = fakeRoam([166, -474]);
  const tower = new Tower(r);
  tower.model = { userData: { lift: { position: { y: 0 } } } };
  tower.tick();
  assert.equal(tower.near, true);
  assert.equal(tower.hint.style.display, 'block');
  assert.equal(tower.hint.tagName, 'BUTTON');
  r.input.touch = true;
  tower.tick();
  assert.match(tower.hint.textContent, /^Tap/);
  r.paused = true;
  tower.tick();
  assert.equal(tower.hint.style.display, 'none', 'not over the City menu');
  key('KeyG');
  assert.equal(tower.open, false, 'G behind the menu does nothing');
  r.paused = false;
  const g = key('KeyG');
  assert.equal(tower.open, true, 'G calls the lift');
  assert.equal(g.defaultPrevented, true, 'and is not also the fire kit\'s G (fire-items.js skips a claimed key)');
  key('KeyG');
  assert.equal(tower.open, false, 'G again closes it');
  tower.hint.onclick();
  assert.equal(tower.open, true, 'a tap on the prompt calls the lift');
  tower.tick();
  assert.equal(tower.panel.style.display, 'block');
  const buttons = tower.panel.children[1].children.map((b) => b.textContent);
  assert.deepEqual(buttons, ['1', '2', '3', '‹', '›', 'Drive it', 'Leave']);
  key('KeyD'); key('ArrowLeft');
  assert.ok(Number.isFinite(tower.pick), 'no NaN on a floor with no cars');
  const digit = key('Digit2');
  assert.equal(digit.defaultPrevented, true, 'a floor key does not also pick a weapon');
  assert.equal(tower.floor, 1);
  const esc = key('Escape');
  assert.equal(esc.defaultPrevented, true, 'Esc leaves the lift without also pausing the game');
  assert.equal(tower.open, false);
  tower.hint.onclick();
  r.phone.isOpen = true;
  tower.tick();
  assert.equal(tower.open, false, 'taking out the phone closes the lift');
  r.phone.isOpen = false;
  const walk = key('KeyD');
  assert.equal(walk.defaultPrevented, false, 'with the lift closed its keys are the game\'s again');
});

test('the Twin Towers elevator prompt is a button, hides behind menus, and G is ignored while typing', async () => {
  const r = fakeRoam([-75, 619]);
  r.world.wtcFloor = 0;
  let rides = 0;
  const made = new WorldTradeCenter(r);
  made.model = { userData: {} };
  made.rideElevator = async () => { rides++; };
  made.tick();
  assert.equal(made.nearDoor, true);
  assert.equal(made.hint.tagName, 'BUTTON');
  assert.equal(made.hint.style.display, 'block');
  made.hint.onclick();
  assert.equal(rides, 1);
  key('KeyG', { target: { closest: () => ({}) } });
  assert.equal(rides, 1, 'G typed into a text box does not ride the elevator');
  r.phone.isOpen = true;
  made.tick();
  assert.equal(made.hint.style.display, 'none', 'not over the phone');
  key('KeyG');
  assert.equal(rides, 1);
  r.phone.isOpen = false;
  assert.equal(key('KeyG').defaultPrevented, true, 'the elevator\'s G is not also the fire kit\'s');
  assert.equal(rides, 2);
});

test('in the Roadster, X boosts without flashing the hazards and the help hides behind the menu', () => {
  const r = fakeRoam();
  r.myVehicle = () => ({ id: 'exotic:tesla' });
  const roadster = new Roadster(r);
  const x = key('KeyX');
  assert.equal(x.defaultPrevented, true);
  assert.ok(roadster.keys.has('KeyX'));
  tick();
  assert.equal(roadster.help.style.display, 'block');
  r.hud.overlayOpen = true;
  tick();
  assert.equal(roadster.help.style.display, 'none');
  r.hud.overlayOpen = false;
  r.myVehicle = () => ({ id: 'park:3' });
  assert.equal(key('KeyX').defaultPrevented, false, 'other cars keep X for the hazards');
});

test('on a touch screen the Roadster flies with Lift, Hold, Boost and Flip above the pedals', () => {
  const r = fakeRoam(), car = { id: 'exotic:tesla', x: 0, z: 0, y: 0, speed: 0, heading: 0 };
  let mine = car;
  r.input.touch = true;
  r.touch = { plan: { top: 200, buttons: { gas: { x: 310, w: 66 } }, dash: { x: 14, w: 150, up: 120 } }, held: new Set(), lefty: false };
  r.myVehicle = () => mine;
  const roadster = new Roadster(r), press = (name) => roadster.pad.children.find((b) => b.textContent === name);
  const finger = { pointerId: 1, preventDefault() {} };
  const fly = (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) roadster.step(car, {}, 1 / 60); };
  tick();
  assert.equal(roadster.pad.style.display, 'grid');
  assert.equal(roadster.pad.style.bottom, '200px');
  assert.equal(roadster.pad.style.gridTemplateColumns, 'repeat(4,47px)', 'the row ends where the dash begins');
  assert.match(roadster.pad.style.cssText, /pointer-events:none/, 'the Radio button under the row can be tapped');
  assert.match(press('Lift').style.cssText, /pointer-events:auto/);
  r.touch.plan.buttons.gas = { x: 280, w: 66 }; // a 360 px phone: no room for four fingers side by side
  tick();
  assert.equal(roadster.pad.style.gridTemplateColumns, 'repeat(2,58px)');
  r.touch.plan.dash = { x: 338, w: 168, up: 9 }; // landscape: the dash is below
  tick();
  assert.equal(roadster.pad.style.gridTemplateColumns, 'repeat(4,58px)');
  press('Lift').onpointerdown(finger);
  fly(2);
  press('Lift').onpointerup(finger);
  assert.ok(roadster.hover > 10, `${roadster.hover} m`);
  press('Hold').onpointerdown(finger);
  fly(0.5);
  const height = roadster.hover;
  fly(0.5);
  assert.ok(Math.abs(roadster.hover - height) < 1);
  // Browsers send no click for a finger that joins others: the press itself has to do it, and once.
  press('Flip').onpointerdown(finger);
  press('Flip').onclick({ detail: 1 });
  assert.equal(roadster.flip.kind, 'back');
  assert.equal(roadster.flips, 1);
  assert.ok(roadster.keys.has('ShiftLeft'), 'Hold is still held');
  press('Flip').onclick({ detail: 0 }); // a keyboard or a screen reader
  assert.equal(roadster.flips, 2);
  tick();
  assert.doesNotMatch(roadster.help.textContent, /Space|Shift/, 'no key names on a phone');
  r.paused = true;
  tick();
  assert.equal(roadster.pad.style.display, 'none');
  assert.equal(roadster.keys.size, 0, 'a button hidden under a finger lets go');
  r.paused = false;
  mine = null;
  tick();
  assert.equal(roadster.pad.style.display, 'none');
  assert.equal(car.y, 0, 'getting out drops the car back onto the ground');
});

test('city toasts: at most three at once and no repeat of the one on screen', () => {
  const hud = Object.create(RoamHud.prototype);
  hud.toasts = new El('div');
  for (const text of ['+$50', '+$50', 'Landed.', 'Hard landing.', 'Splashdown.']) hud.toast(text);
  assert.deepEqual(hud.toasts.children.map((t) => t.textContent), ['Landed.', 'Hard landing.', 'Splashdown.']);
});

test('the fire kit leaves a G that the car park lift or the Twin Towers elevator already took', async () => {
  const { FireKit } = await import('../../public/golf/js/fire-items.js');
  globalThis.Element ??= class {};
  const kit = Object.create(FireKit.prototype);
  kit.roam = fakeRoam();
  let cycles = 0;
  kit.cycle = () => { cycles++; };
  kit.listen();
  kit.onKey({ code: 'KeyG', repeat: false, defaultPrevented: true, target: null });
  assert.equal(cycles, 0, 'a claimed G does not also take out the gas can');
  kit.onKey({ code: 'KeyG', repeat: false, defaultPrevented: false, target: null });
  assert.equal(cycles, 1, 'anywhere else G still cycles the kit');
});

test('the City menu Controls guide explains the Starship, the lifts and the Roadster on every device', async () => {
  const { readFileSync } = await import('node:fs');
  const guide = readFileSync(new URL('../../public/golf/js/hud-roam.js', import.meta.url), 'utf8').match(/const CITY_CONTROLS = \[([\s\S]*?)\n\];/)[1];
  const row = (name) => guide.split('\n').find((line) => line.includes(`['${name}`));
  for (const [name, keys] of [['Starship', ['E to board', 'Space to launch', 'J eject', 'K parachutes']],
    ['Car park lift', ['G, then 1–3', 'Enter to drive']], ['Roadster thrusters', ['Space lifts off', 'X boost', '1 2 3 flips']]]) {
    const line = row(name);
    assert.ok(line, name);
    for (const k of keys) assert.ok(line.includes(k), `${name}: ${k}`);
    assert.equal(line.match(/'[^']*'/g).length, 4, `${name}: a name and a column for keyboard, controller and touch`);
  }
});

test('Drive it tells the relay where I stand before I get in (a relay refuses a driver 30 m from their last spot)', async () => {
  const r = fakeRoam([166, -474]);
  const order = [];
  r.teleport = async () => { order.push('teleport'); };
  r.net = { syncPosition: () => order.push('sync') };
  r.enterVehicle = ({ id }) => order.push('enter ' + id);
  const tower = new Tower(r);
  tower.model = { userData: { lift: { position: { y: 0 } } } };
  tower.cars = () => [{ id: 'exotic:tesla' }];
  tower.start();
  await tower.drive();
  assert.deepEqual(order, ['teleport', 'sync', 'enter exotic:tesla']);
});
