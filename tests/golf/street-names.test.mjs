import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GeoBuffer, buildSigns } from '../../public/golf/js/houses.js';
import { buildStreetItems, planStreets, streetStopSigns } from '../../public/golf/js/streetkit.js';
import { PHOTO_NAME_POSTS } from '../../public/golf/js/street-photo-rows.js';
import { loadWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { streetEdge } from '../../public/golf/js/drive-direction.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { WEST_CHILLICOTHE } from '../../public/golf/js/west-area.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { OUTER_WEST } from '../../public/golf/js/outer-west-area.js';
import { OUTER_SOUTH } from '../../public/golf/js/outer-south-area.js';
import { OUTER_EAST } from '../../public/golf/js/outer-east-area.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadWorld(data.href, null, async url => new Response(await readFile(new URL(url))),
  GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE, OUTER_WEST, OUTER_SOUTH, OUTER_EAST);
const { size, x0, z0 } = world.course.tiles;
const tiles = planStreets(world, (x, z) => Math.floor((x - x0) / size) + ',' + Math.floor((z - z0) / size));
const items = [...tiles.values()].flat();

test('named crossings, curbside mounts and mailboxes clear surveyed paving and trees', () => {
  const posts = items.filter(item => item.blades);
  assert.ok(posts.length > 400);
  assert.equal(new Set(posts.map(p => p.junction)).size, posts.length);
  const labels = new Set(posts.flatMap(p => p.blades.map(b => b.text)));
  assert.ok(labels.size > 210 && labels.has('N WASHINGTON ST') && labels.has('COUNTRY CLUB DR'));
  assert.ok(posts.every(p => Math.hypot(p.x - 662.22, p.z - 2068.42) > 10), 'retain the Wise and Martin survey');
  const mail = items.filter(item => item.type === 'mailbox');
  assert.ok(mail.length > 650);
  const photographed = new Set(PHOTO_NAME_POSTS.map(([x, z]) => `${x},${z}`));
  for (const { x, z, blades } of [...posts, ...mail]) {
    // This world ends before the far farm roads whose boxes 5514, 5757 and 5758 show; street-photo-fixtures checks those.
    if (world.streetSurfaceAt(x, z) === SURFACE.OB && x > 4500) continue;
    // A post read off a street photo stands where the photo has it, on a paved corner too, never in the road.
    if (photographed.has(`${x},${z}`)) assert.notEqual(world.streetSurfaceAt(x, z), SURFACE.ROAD);
    else assert.equal(world.streetSurfaceAt(x, z), SURFACE.ROUGH);
    assert.equal(world.buildingAt(x, z), null);
    assert.equal(world.treesNear(x, z, blades ? 1.25 : .55).length, 0);
  }
});

test('STOP faces arriving traffic and each street name runs along its road on both sides', () => {
  const signs = items.filter(i => i.type === 'stop');
  const expected = streetStopSigns(world.course);
  assert.equal(signs.length, expected.length);
  for (const item of signs) {
    const stop = expected.find(s => s.segment === item.segment && s.dir === item.dir);
    assert.equal(item.junction, stop.junction);
    assert.deepEqual([item.x, item.z], [stop.x, stop.z]);
    const buf = new GeoBuffer();
    const [word, ...names] = buildStreetItems(buf, world, [item]);
    assert.equal(word.text, 'STOP');
    const [a, b] = word.corners;
    const normal = [a[2] - b[2], b[0] - a[0]];
    assert.ok(normal[0] * Math.sin(item.heading) - normal[1] * Math.cos(item.heading) > .65);
    assert.equal(names.length, item.blades ? 4 : 0);
    for (const { text, dir: [dx, dz] } of item.blades ?? []) {
      const facing = names.filter(s => s.text === text).map(({ corners: [a, b] }) => {
        assert.ok(Math.abs((b[0] - a[0]) * dz - (b[2] - a[2]) * dx) < 1e-8);
        return Math.sign((b[0] - a[0]) * dx + (b[2] - a[2]) * dz);
      });
      assert.deepEqual(facing.sort(), [-1, 1]);
    }
    assert.ok(buf.triangles < 135 && buf.nrm.every(Number.isFinite));
  }
});

test('busy downtown tiles retain every label past 32 faces while sharing ink', () => {
  const faces = [...tiles.values()].map(list => buildStreetItems(new GeoBuffer(), world, list.filter(i => i.blades)))
    .sort((a, b) => b.length - a.length)[0];
  assert.ok(faces.length > 32);
  const labels = [];
  const ctx = {
    fillText(text) { labels.push(text); }, save() {}, restore() {}, clip() {}, beginPath() {}, rect() {},
    measureText: text => ({ width: 24 * text.length }),
  };
  const mesh = buildSigns(faces, (width, height) => ({ width, height, getContext: () => ctx }));
  try {
    assert.equal(labels.length, new Set(faces.map(f => f.text)).size);
    assert.equal(mesh.geometry.index.count, 6 * faces.length);
    assert.ok(mesh.geometry.attributes.uv.array.every(v => v >= 0 && v <= 1));
    assert.ok(mesh.material.map.image.height <= 2048);
  } finally {
    mesh.geometry.dispose();
    mesh.material.map.dispose();
    mesh.material.dispose();
  }
});

test('no pole, lamp, hydrant or sign stands on a carriageway', () => {
  const posts = new Set(['pole', 'steel-pole', 'light', 'hydrant', 'road-sign', 'stop-fixture', 'mailbox', 'stop']);
  const inRoad = items.filter(i => posts.has(i.type) && i.form !== 'lot' && world.streetSurfaceAt(i.x, i.z) === SURFACE.ROAD);
  assert.ok(items.filter(i => i.type === 'stop').length > 150);
  assert.deepEqual(inRoad.map(i => [i.type, i.x, i.z]), []);
});

test('kerbs stay on the edge of the streets and open at every drive', () => {
  // Kerb pieces in the roadway were left where a street was measured wider than the kerb's own survey had it.
  const streets = world.course.roads.filter(r => r.pts?.length > 1 && !['footway', 'path', 'steps', 'cycleway', 'service', 'track'].includes(r.kind));
  const edge = streetEdge(streets), kerbs = items.filter(i => i.type === 'kerb' || i.type === 'kerb-return');
  let inside = 0, all = 0;
  for (const { a, b, half, sides } of kerbs) for (const side of sides) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    if (!l) continue;
    all += l;
    if (edge([(a[0] + b[0]) / 2 - dz / l * half * side, (a[1] + b[1]) / 2 + dx / l * half * side]) < -.35) inside += l;
  }
  assert.ok(all > 60000);
  assert.ok(inside < all * .002, `${inside.toFixed(0)} m of ${all.toFixed(0)} m of kerb lie in a roadway`);
});
