import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { streetEdge, streetFirst } from '../../public/golf/js/drive-direction.js';

const street = streetEdge([{ kind: 'residential', width: 8, pts: [[-50, 0], [50, 0]] }]);

test('a drive written from the garage outwards is turned round, widths with it', () => {
  const drive = { path: [[0, 20], [0, 12], [1, 5]], widths: [6, 5, 3], material: 'concrete' };
  assert.deepEqual(streetFirst(drive, street), { path: [[1, 5], [0, 12], [0, 20]], widths: [3, 5, 6], material: 'concrete' });
  assert.deepEqual(drive.path[0], [0, 20]);
  // Behind a wide verge and a sidewalk, too.
  assert.deepEqual(streetFirst({ path: [[0, 30], [0, 10]] }, street).path, [[0, 10], [0, 30]]);
});

test('a drive already in order, or with no end at a street, is left alone', () => {
  for (const path of [[[1, 5], [0, 20]], [[0, 30], [0, 20]], [[-20, 5], [20, 5]]]) {
    const drive = { path };
    assert.equal(streetFirst(drive, street), drive);
  }
});

test('in town every drive that meets a street at one end starts there', async () => {
  const data = new URL('../../public/golf/data2/', import.meta.url);
  const world = await loadCityWorld('/d/', null, async p => new Response(await readFile(new URL(p.slice(3), data))));
  const edge = streetEdge(world.course.roads);
  let drives = 0;
  for (const b of world.course.buildings) for (const d of b.driveways ?? [b.driveway]) {
    if (!d?.path) continue;
    drives++;
    assert.equal(streetFirst(d, edge), d, String(b.id));
  }
  assert.ok(drives > 1000);
});
