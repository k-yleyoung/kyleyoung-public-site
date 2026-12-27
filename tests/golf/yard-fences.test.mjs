// Every surveyed fence and yard wall of the town is planned, drawn and solid over its whole path.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { planSurveyedYards, surveyedYardSolids } from '../../public/golf/js/dale-yard.js';

const world = await loadCityWorld('/d/', null, async (p) => new Response(await readFile(new URL(`../../public/golf/data2/${p.slice(3)}`, import.meta.url))));
const features = world.course.buildings.flatMap((b) => (b.fit?.features ?? []).map((f) => [b, f]));
const gap = ([a, b], [c, d]) => Math.hypot(a - c, b - d);
const plan = (building) => { const items = []; planSurveyedYards([building], (i) => items.push(i)); return items.filter((i) => i.feature?.kind === 'board-fence'); };

/** The bays run from the first point of the path to the last, through each corner, without a gap. */
function follows(bays, path, label) {
  assert.ok(bays.length, `${label}: dropped`);
  const paths = bays.map((b) => b.feature.path);
  assert.ok(gap(paths[0][0], path[0]) < 1e-6 && gap(paths.at(-1)[1], path.at(-1)) < 0.26, `${label}: ends`);
  for (let i = 1; i < paths.length; i++) assert.ok(gap(paths[i - 1][1], paths[i][0]) < 1e-6, `${label}: gap before bay ${i}`);
  for (const corner of path) assert.ok(paths.some((p) => p.some((q) => gap(q, corner) < 0.26)), `${label}: no post at ${corner}`);
}

test('a fence follows a path of any length, with one post at each corner', () => {
  const path = [[0, 0], [6, 0], [6, 0.1], [6, 9], [-2, 9], [-2, 4]];
  for (const finish of [undefined, 'panel', 'picket', 'woven-wire', 'rail', 'iron']) {
    const building = { id: 1, fit: { features: [{ kind: 'board-fence', path, height: 1.6, colour: '#888888', ...(finish && { finish }) }] } };
    const bays = plan(building);
    follows(bays, path, finish ?? 'boards');
    assert.deepEqual(bays.map((b) => b.feature.panel), bays.map((_, i) => i));
    assert.ok(bays.every((b) => gap(...b.feature.path) <= 2.45 + 1e-9));
    assert.equal(surveyedYardSolids(building).length, 4); // one block per stretch
  }
});

test('an unusable fence row says so', () => {
  const said = [], warn = console.warn;
  console.warn = (...a) => said.push(a.join(' '));
  try {
    for (const path of [[[0, 0]], [[0, 0], [0.1, 0]], [[0, 0], [1, NaN]]]) assert.equal(plan({ id: 7, fit: { features: [{ kind: 'board-fence', path, height: 1, colour: '#888888' }] } }).length, 0);
  } finally { console.warn = warn; }
  assert.equal(said.length, 3);
  assert.match(said[0], /building 7: unusable fence/);
});

test('no fence row of the town is dropped', () => {
  const fences = features.filter(([, f]) => f.kind === 'board-fence');
  assert.ok(fences.length > 400);
  assert.ok(fences.some(([, f]) => f.path.length > 2));
  for (const [b, f] of fences) {
    const only = { ...b, fit: { ...b.fit, features: [f] } };
    follows(plan(only), f.path, `${b.id} ${JSON.stringify(f.path)}`);
    assert.ok(surveyedYardSolids(only).length >= 1, `${b.id}: not solid`);
  }
  // A new kind of fence needs a planner of its own before a row can use it.
  assert.deepEqual([...new Set(features.map(([, f]) => f.kind).filter((k) => /fence/.test(k ?? '')))], ['board-fence']);
});

test('every yard wall has an outline the wall planner takes', () => {
  const walls = features.filter(([, f]) => f.kind === 'site-wall');
  assert.ok(walls.length > 100);
  for (const [b, { poly }] of walls) {
    assert.ok(poly?.length >= 3 && poly.length <= 12 && poly.every((p) => p.length === 2 && p.every(Number.isFinite)), `${b.id}: ${JSON.stringify(poly)}`);
    const area = poly.reduce((sum, [x, z], i) => { const [u, v] = poly[(i + 1) % poly.length]; return sum + x * v - u * z; }, 0) / 2;
    assert.ok(Math.abs(area) >= 0.05, `${b.id}: wall outline of ${area} m2`);
  }
});
