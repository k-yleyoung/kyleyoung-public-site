// The rooms' code loads after the city is on screen (rooms.js); a door opened before that waits for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as rooms from '../../public/golf/js/rooms.js';
import { layoutFor } from '../../public/golf/js/interiors.js';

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
