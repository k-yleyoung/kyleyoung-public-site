import test from 'node:test';
import assert from 'node:assert/strict';
import { NearList } from '../../public/golf/js/near-list.js';

test('a walk finds the same doors in the same order as a search through all of them', () => {
  let seed = 7; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const doors = Array.from({ length: 3000 }, (_, id) => ({ id, x: random() * 900, z: random() * 900 }));
  const list = new NearList(doors, 5), close = (o, x, z) => Math.abs(o.x - x) < 5 && Math.abs(o.z - z) < 5;
  let x = 20, z = 20, found = 0, searches = 0, last = NaN;
  for (let frame = 0; frame < 4000; frame++) {
    x += .21; z += .2 * Math.sin(frame / 90);
    if (frame === 2000) { x = 100; z = 800; } // a jump across town
    const some = list.around(x, z).filter(o => close(o, x, z));
    assert.deepEqual(some.map(o => o.id), doors.filter(o => close(o, x, z)).map(o => o.id));
    found += some.length;
    if (list.x !== last) { searches++; last = list.x; }
  }
  assert.ok(found > 300, `${found} doors passed`);
  assert.ok(searches < 90, `${searches} searches through the town in 4,000 frames`);
});
