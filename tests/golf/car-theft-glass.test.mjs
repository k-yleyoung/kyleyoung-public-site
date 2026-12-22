import test from 'node:test';
import assert from 'node:assert/strict';
import { vehicleGeometry } from '../../public/golf/js/vehicles-view.js';
import { markDoorGlass } from '../../public/golf/js/car-theft-glass.js';

// The window a thief smashes is the front door window: the front-most side pane on each side of the chassis.
function sidePanes(g) {
  const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), fin = g.getAttribute('aFinish'), mark = g.getAttribute('aDoorGlass');
  const out = { left: [], right: [], other: [] };
  for (let i = 0; i < pos.count; i++) {
    // Side glass faces sideways at all three corners; a windscreen that wraps round only does so at its edge.
    const t = i - i % 3;
    if (Math.round(fin.getX(i)) !== 2 || [t, t + 1, t + 2].some((k) => Math.abs(nor.getX(k)) < 0.55)) continue;
    const m = mark.getX(i);
    (m < 0 ? out.left : m > 0 ? out.right : out.other).push([pos.getX(i), pos.getZ(i)]);
  }
  return out;
}
const mean = (list, k) => list.reduce((s, p) => s + p[k], 0) / list.length;

// Kinds still on the chassis mesher (car-body.js lofted bodies mark their own door panes).
for (const kind of ['truck', 'coupe', 'rally']) {
  for (const close of [true, false]) {
    test(`markDoorGlass: ${kind} (${close ? 'near' : 'far'}) marks one front door window per side`, () => {
      const g = vehicleGeometry(kind, undefined, close);
      const counts = markDoorGlass(g);
      assert.ok(counts.left > 0 && counts.right > 0, JSON.stringify(counts));
      const s = sidePanes(g);
      assert.equal(s.left.length, counts.left);
      assert.equal(s.right.length, counts.right);
      // Left is the driver's side (-x), right +x, and each marked pane sits ahead of (or is) the side glass behind it.
      assert.ok(mean(s.left, 0) < 0 && mean(s.right, 0) > 0);
      if (s.other.length) assert.ok(Math.min(mean(s.left, 1), mean(s.right, 1)) <= mean(s.other, 1) + 1e-6);
    });
  }
}

test('markDoorGlass: no side glass, nothing marked (a golf cart)', () => {
  const g = vehicleGeometry('cart', undefined, true);
  assert.deepEqual(markDoorGlass(g), { left: 0, right: 0 });
});

test('markDoorGlass: quick enough to run once per chassis batch', () => {
  const g = vehicleGeometry('truck', undefined, true);
  const t0 = process.cpuUsage(); // its own work, not the wait for a processor on a busy machine
  for (let i = 0; i < 5; i++) markDoorGlass(g);
  const { user, system } = process.cpuUsage(t0);
  assert.ok((user + system) / 1000 / 5 < 40);
});
