import assert from 'node:assert/strict';
import test from 'node:test';
import { interiorEnv, layoutFor } from '../../public/golf/js/interiors.js';

const cafe = (w, d, door = 0.35) => { const b = { id: Math.round(w * 100 + d * 7 + door * 10), kind: 'commercial', placeKind: 'cafe', poly: [[0, 0], [w, 0], [w, d], [0, d]], height: 5, door: [w * door, d + 0.8, 0] }; return layoutFor(b, b.id); };
const count = (l, look) => l.props.filter((p) => p.look === look).length;
/** How far q is in front of p (the way p faces) and along it. */
const ahead = (p, q) => (q.x - p.x) * Math.sin(p.rot) - (q.z - p.z) * Math.cos(p.rot), along = (p, q) => Math.abs((q.x - p.x) * Math.cos(p.rot) + (q.z - p.z) * Math.sin(p.rot));
/** Where somebody of the player's size gets to from the front door. */
function walked(l) {
  const env = interiorEnv(l), step = 0.2, seen = new Set(), queue = [[0, 0]], at = (i, j) => [l.entry[0] + i * step, l.entry[1] + j * step];
  while (queue.length) { const [i, j] = queue.pop(), k = i * 1000 + j; if (seen.has(k) || Math.abs(i) > 240 || Math.abs(j) > 240 || env.blocked(...at(i, j), 0.3)) continue; seen.add(k); queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
  return [...seen].map((k) => { const i = Math.round(k / 1000); return at(i, k - i * 1000); });
}

test('a big café is a diner: a counter with stools before the kitchen’s pass, booths, a till and pies', () => {
  for (const [w, d] of [[19, 9], [24, 11], [30, 14], [30, 20]]) {
    const l = cafe(w, d), bar = l.props.find((p) => p.look === 'diner-counter'), stools = l.props.filter((p) => p.look === 'diner-stool');
    assert.ok(bar && stools.length >= 5, `${w} x ${d}: ${stools.length} stools`);
    assert.ok(stools.every((s) => ahead(bar, s) > 0.5 && ahead(bar, s) < 0.9 && along(bar, s) < Math.max(bar.w, bar.d) / 2), 'they stand along its front');
    const pass = l.props.find((p) => p.look === 'pass-window');
    assert.ok(ahead(bar, pass) < -1.2 && along(bar, pass) < 0.1, 'whoever cooks has room behind it');
    assert.equal(count(l, 'cafe-counter'), 1, 'one till');
    assert.equal(count(l, 'pie-case'), 1);
    assert.ok(count(l, 'booth') >= 8 && (d < 12 || count(l, 'four-top') >= 4), `${w} x ${d}: ${count(l, 'booth')} booths, ${count(l, 'four-top')} tables`);
  }
  const small = cafe(11, 6);
  assert.equal(count(small, 'diner-counter'), 0, 'a small one stays a café');
  assert.ok(count(small, 'cafe-counter') === 1 && count(small, 'two-top') > 0);
});

test('everything in a café or diner can be walked up to, also the back of its counter', () => {
  for (let w = 8; w <= 30; w += 2.3) for (const d of [5, 6.5, 8, 10, 13, 17, 22]) for (const door of [0.12, 0.5, 0.8]) {
    const l = cafe(w, d, door), spots = walked(l), bar = l.props.find((p) => p.look === 'diner-counter');
    for (const p of l.props) if (['bar', 'bar-stool', 'booth', 'dining-set', 'counter'].includes(p.kind) || (bar && p.kind === 'back-bar')) assert.ok(spots.some(([x, z]) => Math.abs(x - p.x) < p.w / 2 + 0.6 && Math.abs(z - p.z) < p.d / 2 + 0.6), `${w} x ${d}, door ${door}: ${p.look}`);
    if (bar) assert.ok(spots.some(([x, z]) => along(bar, { x, z }) < 0.5 && ahead(bar, { x, z }) < -0.35 && ahead(bar, { x, z }) > -1.4), `${w} x ${d}, door ${door}: behind the counter`);
  }
});
