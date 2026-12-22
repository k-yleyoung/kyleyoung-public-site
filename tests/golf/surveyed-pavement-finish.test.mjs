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

test('paving spends its triangles where the ground bends and still lies on it', async () => {
  const world = await loadCityWorld('/d/', null, async (path) => new Response(await readFile(new URL(path.slice(3), root))));
  const LIFT = { asphalt: 0.064, concrete: 0.089, gravel: 0.058 }, rows = [];
  planSurveyedPavement(world.course, (row) => { if (LIFT[row.material]) rows.push(row); });
  let faces = 0, paved = 0, buried = 0, away = 0; // square metres, so that the size of the triangles does not matter
  for (const row of rows) {
    const lift = row.lift ?? LIFT[row.material];
    buildSurveyedPavement({ face([a, b, c]) {
      faces++;
      const area = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2;
      const points = Math.ceil(area * 2), each = area / points;
      for (let q = 0; q < points; q++) {
        let u = (q * 0.754877666 + 0.5) % 1, v = (q * 0.569840291 + 0.5) % 1;
        if (u + v > 1) { u = 1 - u; v = 1 - v; }
        const [x, y, z] = [0, 1, 2].map((k) => a[k] + u * (b[k] - a[k]) + v * (c[k] - a[k]));
        const above = y - world.heightAt(x, z);
        paved += each;
        if (above < 0) buried += each;
        if (Math.abs(above - lift) > 0.04) away += each;
      }
    } }, world, row);
  }
  // Cutting every edge to 2.8 m took 1,542,029 triangles, with 335 square metres buried and 2,417 more than 4 cm off.
  assert.ok(faces < 700000, `${faces} triangles`);
  assert.ok(buried / paved < 0.0003, `${buried} of ${paved} square metres under the ground`);
  assert.ok(away / paved < 0.002, `${away} of ${paved} square metres more than 4 cm off`);
});
