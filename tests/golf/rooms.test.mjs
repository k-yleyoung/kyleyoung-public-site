// The rooms' code loads after the city is on screen (rooms.js); a door opened before that waits for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as rooms from '../../public/golf/js/rooms.js';
import { layoutFor } from '../../public/golf/js/interiors.js';
import { guestOf } from '../../public/golf/js/interior-guests.js';
import { packIndoorPresence, packIndoorShot } from '../../public/golf/js/interior-wire.js';
import { ModelLoader } from '../../public/golf/js/model-loader.js';

const source = name => readFileSync(new URL('../../public/golf/js/' + name, import.meta.url), 'utf8');

test('nothing on the start-up path imports the room views directly', () => {
  const seen = new Set(), queue = ['main.js', 'map-files.js', 'world.js', 'city.js'];
  while (queue.length) {
    const name = queue.pop();
    if (seen.has(name)) continue;
    seen.add(name);
    for (const [, spec] of source(name).matchAll(/(?:^|[;\n}])\s*(?:import|export)\s*(?:[\w*{}\s,$]*?[\s}*]from\s*)?['"]\.\/([^'"]+)['"]/g)) queue.push(spec);
  }
  assert.ok(seen.has('rooms.js') && seen.size > 700);
  for (const late of ['interior-view.js', 'interior-fray.js', 'nightclub-view.js', 'blackwater-view.js']) assert.ok(!seen.has(late), late);
});

test('a room can be built, and a second request reuses the first load', async () => {
  assert.ok(rooms.roomsReady());
  assert.equal(rooms.loadRooms(), rooms.loadRooms());
  const group = rooms.buildInterior(layoutFor({ id: 7, kind: 'house', poly: [[0, 0], [12, 0], [12, 9], [0, 9]], front: 0, storeys: 1 }, 7));
  assert.ok(group.children.length > 0);
  rooms.disposeInterior(group);
});

test('a door tapped before the rooms arrive opens when they do, but not behind a player who walked off', async () => {
  const { Roam } = await import('../../public/golf/js/roam.js');
  const opened = [], notices = [];
  const roam = { player: { x: 5, z: 5 }, hud: { showNotice: text => notices.push(text) }, enterInterior: b => opened.push(b) };
  const near = {}, far = {};
  assert.equal(Roam.prototype.enterWhenLoaded.call(roam, near), true);
  await rooms.loadRooms(); await null;
  assert.deepEqual(opened, [near]);
  Roam.prototype.enterWhenLoaded.call(roam, far);
  roam.player.x = 40;
  await rooms.loadRooms(); await null;
  assert.equal(opened.length, 1);
  assert.match(notices[0], /Opening/);
});

/** How many parameters a function declares. `length` stops at the first with a default, which hid the missing second one of buildInterior. */
function parameters(fn) {
  let text = String(fn);
  if (/^class\b/.test(text)) text = text.slice(text.search(/\bconstructor\s*\(/));
  return split(text.slice(text.indexOf('(') + 1)).length;
}
/** The items up to the closing bracket, split at the commas that are not inside brackets of their own. */
function split(text) {
  const items = ['']; let depth = 0;
  for (const c of text) {
    if ('([{'.includes(c)) depth++;
    if (')]}'.includes(c) && depth-- === 0) break;
    if (c === ',' && depth === 0) items.push(''); else items[items.length - 1] += c;
  }
  return items.filter(item => item.trim());
}

test('what is loaded late gets every argument the real function takes', async () => {
  assert.equal(parameters((a, b = {}, { c, d } = {}) => a ?? b ?? c ?? d), 3);
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const real = { ...await import('../../public/golf/js/interior-view.js'), ...await import('../../public/golf/js/interior-fray.js') };
  const calls = (file, pattern) => [...source(file).matchAll(pattern)].map(m => [m[1], split(m.input.slice(m.index + m[0].length)).length]);
  const late = calls('rooms.js', /\brooms\.(\w+)\(/g);
  assert.deepEqual([...new Set(late.map(([name]) => name))].sort(), ['InteriorFray', 'buildInterior', 'disposeInterior', 'interiorRemote', 'interiorSteps']);
  for (const [name, given] of late) assert.equal(given, parameters(real[name]), name);
  assert.deepEqual(calls('model-loader.js', /\bgltf\.(load)\(/g), [['load', parameters(GLTFLoader.prototype.load)]]);
  // The wrappers themselves take as many, so that a caller's last argument is not lost on the way in.
  for (const name of ['buildInterior', 'disposeInterior', 'interiorRemote', 'interiorSteps']) assert.equal(rooms[name].length, parameters(real[name]), name);
  assert.equal(rooms.createFray.length, parameters(real.InteriorFray));
  assert.equal(ModelLoader.prototype.load.length, parameters(GLTFLoader.prototype.load));
});

test('what another player does inside before the rooms are here is told once they are', async () => {
  const node = globalThis.process;
  let fresh;
  globalThis.process = undefined; // as in a browser: rooms.js then waits to be asked
  try { fresh = await import('../../public/golf/js/rooms.js?early'); } finally { globalThis.process = node; }
  assert.equal(fresh.roomsReady(), false);
  let noises = 0;
  const roam = { time: 5, player: { mode: 'foot', x: 0, z: 0 }, inside: null, world: {}, game: { sound: { ctx: {}, enabled: true, noise: () => { noises++; } } } };
  const shooter = { id: 'p2', state: { mode: 3, x: 40, z: 0 } }, fallen = { id: 'p3', state: { mode: 5, x: 20, z: 0 } };
  const shot = packIndoorShot({ building: 857, weapon: 'pistol', origin: [1, 1.4, -2], ends: [[1, 1.3, -9]] });
  const fall = packIndoorPresence({ building: 857, floor: 0, at: [1, 0, -2, 0], anim: 'down', weapon: 'fist' });
  assert.equal(fresh.interiorRemote(roam, { msg: shot, remote: shooter }), false);
  assert.equal(fresh.interiorRemote(roam, { msg: fall, remote: fallen }), false);
  assert.equal(noises, 0);
  await fresh.loadRooms();
  assert.ok(noises > 0, 'the shot is heard on the street');
  assert.equal(guestOf(fallen)?.anim, 'down');
  assert.equal(fresh.interiorRemote(roam, { msg: fall, remote: { id: 'p4', state: { mode: 5, x: 20, z: 0 } } }), true);
});
