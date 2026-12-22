// surveyed-pavement.js: every traced piece of paving finishes. A piece that splits for ever hangs the whole game when a
// player comes near it (28 did when the town-wide survey landed).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { planSurveyedPavement, buildSurveyedPavement } from '../../public/golf/js/surveyed-pavement.js';

const root = new URL('../../public/golf/data2/', import.meta.url);

test('every traced piece of paving is drawn in a bounded number of faces', async () => {
  const world = await loadCityWorld('/d/', null, async (path) => new Response(await readFile(new URL(path.slice(3), root))));
  const rows = [], failed = [];
  planSurveyedPavement(world.course, (row) => rows.push(row));
  assert.ok(rows.length > 1000, `${rows.length} pieces`);
  for (const row of rows) {
    let faces = 0;
    const buf = { face() { if (++faces > 60000) throw new RangeError('too many faces'); } };
    try { buildSurveyedPavement(buf, world, row); } catch (error) {
      failed.push(`${row.material} at ${row.x.toFixed(0)},${row.z.toFixed(0)}: ${error.message}`);
    }
  }
  assert.deepEqual(failed, []);
});
