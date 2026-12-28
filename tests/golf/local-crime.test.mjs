import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import * as THREE from 'three';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { canEnter, exteriorAccess, layoutFor } from '../../public/golf/js/interiors.js';
import { Crime, KEYS, gameRoom, routeKey, routePointer } from '../../public/golf/js/local-crime.js';
import { giveWeapon, newLoadout, selectWeapon } from '../../public/golf/js/roam-combat.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { storefrontFor } from '../../public/golf/js/storefronts.js';
import { loadWorld } from '../../public/golf/js/world.js';

// Just enough of a page for Brett's module: its overlays, sign canvases, storage and window listeners.
const listeners = {};
const el = () => ({ style: {}, textContent: '', children: [], append(...n) { this.children.push(...n); }, blur() {} });
const ctx = { fillRect() {}, fillText() {}, measureText: () => ({ width: 100 }) };
Object.assign(globalThis, {
  document: { createElement: tag => tag === 'canvas' ? { width: 0, height: 0, getContext: () => ctx } : el(), body: el(), activeElement: null, pointerLockElement: null, exitPointerLock() {} },
  addEventListener: (type, fn) => (listeners[type] ??= []).push(fn),
  innerWidth: 1280, innerHeight: 720,
});
const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };

function make(roam) {
  for (const k of Object.keys(listeners)) delete listeners[k];
  store.clear();
  return new Crime(roam);
}
function fakeRoam(world = { course: { buildings: [] }, heightAt: () => 0 }) {
  return {
    course: world.course, world, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(),
    player: { mode: 'foot', x: 0, y: 0, z: 0 }, cam: { yaw: 0 }, avatar: { x: 0, y: 0, z: 0 }, myVehicle: () => null,
    hud: { toasts: [], toast(t) { this.toasts.push(t); }, mapLabels: [] }, input: { keys: new Set() },
    renderer: { domElement: { style: {} } }, loadout: newLoadout(), arms: { prev: null, wheel: { open: false } }, target: null,
    wallet: { cash: 0, refresh() {} }, local: { extras: {}, bank: { savings: 0, accrue() {} } },
  };
}
// Run an event through the window listeners as the browser would; `eaten` means a listener stopped it.
function fire(type, init) {
  const e = { repeat: false, eaten: false, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; },
    stopImmediatePropagation() { this.eaten = true; }, ...init };
  for (const fn of listeners[type] ?? []) { fn(e); if (e.eaten) break; }
  return e;
}
const key = (code, init) => fire('keydown', { code, ...init });
const canvas = { tagName: 'CANVAS', requestPointerLock() {} };

// ---- Bug 1: the game's own interiors -------------------------------------------------------

const root = new URL('../../public/golf/data2/', import.meta.url);
const disk = async url => new Response(await readFile(new URL(url)));
const world = await loadWorld(root.href, null, disk, GREEN_HILLS, DOWNTOWN);
const env = worldEnv(world);
const buildings = world.course.buildings;
// roam.js builds a door for a building with a clear exterior access and lets the player in when canEnter allows.
const gameCanEnter = b => b.closed !== true && !!exteriorAccess(b, env) && canEnter(world, b);
// roam.js enterInterior: Brett's takeOver first, otherwise the game's interior (layoutFor).
function opens(crime, b) {
  if (!gameCanEnter(b)) return 'none';
  const brett = crime.takeOver(b);
  const room = crime.room?.site;
  if (brett) crime.leave();
  return brett ? room : 'game';
}
const named = name => buildings.find(b => (b.venueName ?? b.name) === name);
const BANKS = ['Southern Bank', 'Investors Community Bank', 'Bank Midwest', 'BTC Bank', 'State Bank'];

test("every venue with the game's own interior opens it, not Brett's room", () => {
  const crime = make(fakeRoam(world));
  const venues = ['Waystop Fuel', 'Walmart Supercenter', 'CODES Dispensary', 'Kingdom Coffee', 'Boji Stone Café',
    'Sonic Drive-In', 'Pizza Hut', 'Taco Bell', 'Burger King', 'McDonald’s', 'Hy-Vee', 'Dollar General',
    'Blackwater Restaurant & Lounge', 'N.V. Nails and Wax', 'Park Center', 'Missouri Coffee Company', 'Murray’s Buffet & Grill'];
  for (const name of venues) {
    const b = named(name);
    assert.ok(b, name);
    assert.ok(gameRoom(b), name);
    assert.equal(opens(crime, b), 'game', name);
    assert.ok(layoutFor(b, (b.id ?? 0) >>> 0).rooms.length, name);
  }
  // Waystop's register and the fire kit's gas can refill hang off its storefront; Walmart's sporting goods counter off its venue.
  assert.equal(storefrontFor(named('Waystop Fuel'))?.kind, 'fuel');
  assert.equal(named('Walmart Supercenter').venue, 'supercenter');
  // Brett's shop words no longer replace any of the game's own interiors.
  const SHOPPY = /dispensary|cannabis|codes|shop|store|market|super|mart|pharm|dollar|gas|fuel|restaurant|diner|grill|cafe|coffee|bakery|pizza|pawn|parts|salon|hardware|grocer|liquor|bank|dealer|florist|boutique|walmart|casey/i;
  const own = buildings.filter(b => gameRoom(b) && gameCanEnter(b) && SHOPPY.test(`${b.venueName || b.name || ''} ${b.venue ?? ''}`));
  assert.ok(own.length >= 20, String(own.length));
  for (const b of own) assert.equal(opens(crime, b), 'game', b.venueName ?? b.name);
});

test("the five banks, the gun store and the weed shop keep Brett's room", () => {
  const roam = fakeRoam(world), crime = make(roam);
  for (const name of BANKS) {
    const b = named(name);
    assert.ok(gameCanEnter(b) && !gameRoom(b), name); // the game would give it only a plain room for its kind
    const room = opens(crime, b);
    assert.deepEqual([room.name, room.kind], [name, 'bank'], name);
  }
  const sites = crime.sites();
  for (const kind of ['guns', 'weed']) {
    const site = sites.find(s => s.kind === kind), b = buildings.find(q => q.poly === site.poly);
    assert.ok(b && gameCanEnter(b) && !gameRoom(b) && !site.gameRoom, kind);
    assert.equal(opens(crime, b).name, site.name, kind); // through the game's own door (E, F, pad Y or touch)
  }
  assert.equal(sites.find(s => s.kind === 'guns').name, 'Grand River Outfitters');
  // Locust Leaf shares CODES's street address but stands on its own lot 2 km north of it.
  const weed = sites.find(s => s.kind === 'weed'), codes = named('CODES Dispensary');
  assert.notEqual(weed.poly, codes.poly);
  assert.equal(opens(crime, codes), 'game');
});

test('a name board stands on its building, and only where the building has no lettering of its own', () => {
  const roam = fakeRoam(world), crime = make(roam), sites = crime.sites();
  roam.scene.updateMatrixWorld(true);
  const boards = roam.scene.children.filter(o => o.name.startsWith('name board '));
  assert.deepEqual(boards.map(o => o.name).sort(), ['name board Grand River Outfitters', 'name board Locust Leaf Dispensary']);
  assert.equal(roam.scene.children.length, boards.length); // a named bank is lettered by houses.js or its own row
  for (const board of boards) {
    const site = sites.find(s => board.name.endsWith(s.name)), b = buildings.find(q => q.poly === site.poly);
    const box = new THREE.Box3().setFromObject(board), xs = b.poly.map(p => p[0]), zs = b.poly.map(p => p[1]);
    const eave = world.heightAt(...site.pos) + b.height;
    assert.ok(box.min.y < eave && box.min.y > eave - 1.5, `${site.name}: its posts reach the roof (${(box.min.y - eave).toFixed(2)} m)`);
    assert.ok(box.max.y < eave + 2, `${site.name}: ${(box.max.y - eave).toFixed(2)} m above the eave`);
    assert.ok(box.min.x > Math.min(...xs) && box.max.x < Math.max(...xs) && box.min.z > Math.min(...zs) && box.max.z < Math.max(...zs), `${site.name}: over its own roof`);
  }
  crime.places = null; crime.sites();
  assert.equal(roam.scene.children.length, boards.length); // hung once
});

test("E walks into a bank unless the game has something of its own to use", () => {
  const roam = fakeRoam(world), crime = make(roam), b = named('Southern Bank');
  const [x, z] = exteriorAccess(b, env);
  Object.assign(roam.player, { x, z });
  roam.target = { kind: 'vehicle', target: {} };
  assert.equal(key('KeyE').eaten, false);
  assert.equal(crime.room, null);
  roam.target = { kind: 'door', allowed: true, target: { building: b } };
  assert.equal(key('KeyE').eaten, false); // the game's door: enterInterior, then takeOver
  assert.equal(crime.option().text, 'E · go into Southern Bank');
  roam.target = null;
  assert.equal(key('KeyE').eaten, true);
  assert.equal(crime.room?.site.name, 'Southern Bank');
});

// ---- Bug 2: Brett's keys ---------------------------------------------------------------------

test("none of Brett's keys is bound anywhere else in the game", async () => {
  const dir = new URL('../../public/golf/js/', import.meta.url), used = new Set();
  for (const file of await readdir(dir)) {
    if (!file.endsWith('.js') || file === 'local-crime.js') continue;
    const src = await readFile(new URL(file, dir), 'utf8');
    // Quoted codes ('KeyE') and code-keyed maps (input.js: Tab: 'card').
    for (const m of src.matchAll(/(['"`])(Key[A-Z]|Digit\d|Numpad\d|Tab|Backquote|Semicolon|Quote|Comma|Period|Slash|Backslash|Minus|Equal)\1|\b(Key[A-Z]|Tab|Backquote|Semicolon|Quote|Comma|Period|Slash|Backslash|Minus|Equal)\s*:\s*['"]/g)) used.add(m[2] ?? m[3]);
  }
  for (const code of ['KeyH', 'KeyJ', 'Tab', 'KeyE', 'KeyQ', 'KeyR', 'KeyK']) assert.ok(used.has(code), code);
  for (const [action, code] of Object.entries(KEYS)) assert.equal(used.has(code), false, `${action}: ${code}`);
});

test('the routing takes a key only while Brett acts on it', () => {
  const street = { foot: true, mode: 'foot', guns: 3 }, armed = { ...street, armed: true, reload: true };
  const states = [street, armed, { mode: 'vehicle' }, { mode: 'vehicle', armed: true }, { mode: 'golf' }];
  for (const s of states) for (const code of ['KeyH', 'KeyJ', 'Tab', 'KeyQ', 'KeyF', 'Digit1', 'Digit9', 'Digit0', 'KeyW', 'Space'])
    assert.equal(routeKey(code, s), null, `${code} ${JSON.stringify(s)}`);
  assert.equal(routeKey(KEYS.draw, street), 'draw');
  assert.equal(routeKey(KEYS.draw, { mode: 'vehicle' }), 'draw');
  assert.equal(routeKey(KEYS.draw, { mode: 'golf' }), null);
  assert.equal(routeKey(KEYS.draw, { ...street, repeat: true }), null);
  assert.equal(routeKey(KEYS.smoke, { mode: 'golf' }), 'smoke');
  assert.equal(routeKey(KEYS.stuff, street), 'stuff');
  assert.equal(routeKey(KEYS.stuff, { mode: 'golf' }), null);
  assert.equal(routeKey(KEYS.fire, street), 'fire');
  assert.equal(routeKey(KEYS.next, armed), 'next');
  assert.equal(routeKey(KEYS.next, { ...armed, guns: 1 }), null);
  assert.equal(routeKey(KEYS.next, street), null);
  assert.equal(routeKey('KeyR', armed), 'reload');
  assert.equal(routeKey('KeyR', { ...armed, reload: false }), null); // full or already loading: the game's
  assert.equal(routeKey('KeyR', street), null);
  assert.equal(routeKey('KeyE', street), 'use');
  assert.equal(routeKey('KeyE', { ...street, game: true }), null);
  // An open list closes with Escape or its own key; on the street everything else carries on to the game.
  const list = { ...street, panel: true };
  assert.equal(routeKey('Escape', list), 'close');
  assert.equal(routeKey(KEYS.stuff, list), 'close');
  for (const code of ['KeyE', 'Tab', 'KeyW', 'KeyH']) assert.equal(routeKey(code, list), null, code);
  // In his own room (a separate scene with the city paused behind it) the keyboard is his.
  const room = { ...armed, room: true };
  assert.equal(routeKey('Digit2', room), 'pick');
  assert.equal(routeKey('KeyE', { ...room, game: true }), 'use');
  assert.equal(routeKey('Escape', room), 'leave');
  assert.equal(routeKey('KeyW', room), 'hold');
  assert.equal(routeKey('KeyE', { ...room, panel: true }), 'close');
  // The mouse: his room's, his trigger finger while his gun is out, otherwise the game's.
  assert.equal(routePointer(2, { room: true }), 'room');
  assert.equal(routePointer(0, { armed: true }), 'shoot');
  assert.equal(routePointer(2, { armed: true }), null);
  assert.equal(routePointer(0, { armed: true, wheel: true }), null);
  assert.equal(routePointer(0, { armed: true, panel: true }), null);
  assert.equal(routePointer(0, {}), null);
});

test('H, J, Tab, Q and the weapon digits reach the game, and only one gun is ever out', () => {
  const roam = fakeRoam(), crime = make(roam), l = roam.loadout;
  giveWeapon(l, 'pistol', 12);
  assert.equal(l.weapon, 'pistol');
  for (const code of ['KeyH', 'KeyJ', 'Tab']) {
    const e = key(code);
    assert.equal(e.eaten || e.defaultPrevented, false, code);
  }
  assert.equal(crime.armed, false);
  assert.equal(key(KEYS.draw).eaten, true);
  assert.equal(crime.armed, true);
  assert.equal(l.weapon, 'fist'); // drawing Brett's gun holsters the game's
  assert.equal(roam.arms.prev, 'pistol');
  for (const code of ['KeyH', 'KeyJ', 'Tab', 'KeyQ', 'Digit1', 'Digit2']) assert.equal(key(code).eaten, false, code);
  assert.equal(fire('wheel', { deltaY: 100 }).eaten, false);
  assert.equal(fire('pointerdown', { target: canvas, button: 2 }).eaten, false);
  assert.equal(fire('pointerdown', { target: canvas, button: 0 }).eaten, true);
  roam.arms.wheel.open = true;
  assert.equal(fire('pointerdown', { target: canvas, button: 0 }).eaten, false);
  roam.arms.wheel.open = false;
  // The game draws its pistol (slot 1, the Q wheel, the wheel or a pickup): Brett's gun goes away.
  selectWeapon(l, 'pistol');
  crime.render(1 / 60);
  assert.equal(crime.armed, false);
  assert.equal(l.weapon, 'pistol');
  assert.equal(fire('pointerdown', { target: canvas, button: 0 }).eaten, false);
});

test("Brett's on-screen hints name his new keys", async () => {
  const src = await readFile(new URL('../../public/golf/js/local-crime.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /Press J|press J|H draws|H to draw|Close \(Tab\)/);
  const crime = make(fakeRoam());
  crime.stash = 2;
  crime.inventory();
  const text = crime.shop.children.map(c => c.textContent).join('\n');
  assert.match(text, /press ;/);
  assert.match(text, /Close \(`\)/);
});

test("Brett's gun hurts nobody on school grounds, as with the game's weapons", () => {
  const school = { kind: 'school', poly: [[-50, -50], [50, -50], [50, 50], [-50, 50]] };
  const world = { course: { buildings: [] }, heightAt: () => 0, safeZoneAt: (x, z) => Math.abs(x) < 50 && Math.abs(z) < 50 ? school : null };
  const roam = fakeRoam(world);
  const hits = [];
  roam.systems = { peds: { peds: [], hit: (id) => hits.push(id), witnessIncident() {} } };
  roam.reportHeat = () => {};
  roam.time = 0;
  const crime = make(roam);
  crime.hit({ p: { id: 1, x: 10, z: 10 }, x: 10, y: 0, z: 10 }, 200, { x: 80, z: 80 });
  crime.hit({ p: { id: 2, x: 90, z: 90 }, x: 90, y: 0, z: 90 }, 30, { x: 20, z: 20 });
  assert.deepEqual(hits, [], 'a target or a shooter on school grounds takes and deals nothing');
  crime.hit({ p: { id: 3, x: 90, z: 90 }, x: 90, y: 0, z: 90 }, 30, { x: 80, z: 80 });
  assert.deepEqual(hits, [3], 'off school grounds the gun works as before');
});

test("Brett's gun never hurts a child, outdoors or in his rooms", () => {
  const world = { course: { buildings: [] }, heightAt: () => 0, safeZoneAt: () => null };
  const roam = fakeRoam(world);
  const hits = [];
  roam.systems = { peds: { peds: [], hit: (id) => hits.push(id), witnessIncident() {} } };
  roam.reportHeat = () => {};
  roam.time = 0;
  const crime = make(roam);
  crime.hit({ p: { id: 7, x: 90, z: 90, child: true }, x: 90, y: 0, z: 90 }, 300, { x: 80, z: 80 });
  assert.deepEqual(hits, [], 'a child outdoors');
  const kid = { child: true, hp: 100, mesh: { position: { x: 0, z: 0 } } };
  crime.room = { people: [kid] };
  crime.hit({ p: kid, x: 0, y: 0, z: 0 }, 300, { x: 1, z: 1 });
  assert.equal(kid.hp, 100, 'a child in a room');
  assert.equal(kid.dead, undefined);
  crime.room = null;
});
