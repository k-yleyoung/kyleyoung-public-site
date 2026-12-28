import assert from 'node:assert/strict';
import test from 'node:test';
import { interiorEnv, layoutFor } from '../../public/golf/js/interiors.js';
import { reachOf } from '../../public/golf/js/room-reach.js';

const KIND = { hall: 'civic', storage: 'industrial' };
const shop = (placeKind, w, d, door = 0.4, id = Math.round(w * 100 + d * 7 + door * 10)) => layoutFor({ id, kind: KIND[placeKind] ?? 'commercial', ...(placeKind && { placeKind }), poly: [[0, 0], [w, 0], [w, d], [0, d]], height: 5, door: [w * door, d + 0.8, 0] }, id);
const count = (l, look) => l.props.filter((p) => p.look === look).length;
/** Where somebody of the player's size gets to from the front door. */
function walked(l) {
  const env = interiorEnv(l), step = 0.25, seen = new Set(), queue = [[0, 0]], at = (i, j) => [l.entry[0] + i * step, l.entry[1] + j * step];
  while (queue.length) { const [i, j] = queue.pop(), k = i * 1000 + j; if (seen.has(k) || Math.abs(i) > 240 || Math.abs(j) > 240 || env.blocked(...at(i, j), 0.3)) continue; seen.add(k); queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
  return [...seen].map((k) => { const i = Math.round(k / 1000); return at(i, k - i * 1000); });
}

test('a big floor has more on it than an ordinary one', () => {
  for (const [kind, look, most] of [['salon', 'styling', 5], ['phones', 'phone-table', 7], ['clinic', 'waiting', 20], ['hall', 'oak-bench', 5], ['storage', 'unit-block', 4], ['gifts', 'hutch', 20], ['antiques', 'cabinet', 14]]) {
    const small = count(shop(kind, 12, 8), look), big = count(shop(kind, 30, 20), look);
    assert.ok(big >= most && big > small, `${kind}: ${big} ${look} in a big one, ${small} in a small one`);
  }
});

test('whatever stands free on such a floor can be walked up to, and every shop has its counter', () => {
  const free = new Set(['gift-table', 'rocker', 'waiting', 'oak-bench', 'phone-table', 'desk', 'unit-block', 'till', 'reception', 'desk-dark', 'styling']);
  for (const kind of ['salon', 'phones', 'clinic', 'hall', 'storage', 'gifts', 'antiques', 'boutique']) for (const w of [8, 13, 19, 25, 30]) for (const [d, door] of [[6, 0.5], [9, 0.15], [14, 0.8], [20, 0.4]]) {
    const l = shop(kind, w, d, door), spots = walked(l), name = `${kind} ${w} x ${d}, door ${door}`;
    assert.ok(l.props.some((p) => /counter|desk/.test(p.kind)), `${name}: a counter`);
    for (const r of l.rooms) assert.ok(spots.some(([x, z]) => Math.abs(x - r.x) < r.w / 2 - 0.4 && Math.abs(z - r.z) < r.d / 2 - 0.4), `${name}: the ${r.use ?? r.name}`);
    const shut = l.props.filter((p) => free.has(p.look) && !spots.some(([x, z]) => Math.abs(x - p.x) < p.w / 2 + 0.7 && Math.abs(z - p.z) < p.d / 2 + 0.7));
    assert.deepEqual(shut.map((p) => p.look), [], name);
  }
});

test('the rooms furnished after a photograph stay as they are', () => {
  const images = shop(null, 12.5, 11.1, 0.5, 857651857), cityHall = shop(null, 24, 18, 0.5, 564517815);
  assert.equal(images.place.key, 'salon'); assert.equal(count(images, 'basin-chair'), 0); assert.ok(count(images, 'styling') && count(images, 'dryer-chair') === 3);
  assert.equal(cityHall.place.key, 'hall'); assert.equal(count(cityHall, 'water-cooler') + count(cityHall, 'rope'), 0);
});

test('walking a room: around things, not through them', () => {
  const room = { x: 0, z: 0, w: 6, d: 6 }, wall = { x: 0, z: 0, w: 6, d: 0.4 }, behind = { x: 0, z: 2.5, w: 1, d: 0.5 };
  assert.equal(reachOf(room, { x: 0, z: -2.4 }, [behind]).beside(behind, 0.6), true);
  const shut = reachOf(room, { x: 0, z: -2.4 }, [wall, behind]);
  assert.equal(shut.beside(behind, 0.6), false); assert.equal(shut.at(0, -1.5), true); assert.equal(shut.beside(wall, 0.6), true);
  assert.equal(reachOf(room, { x: 0, z: 0 }, [wall]), null, 'the way in is blocked');
});
