// paving-clear.js: what stood there first wins over traced paving, for buildings and fixtures added after the tracing too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearPaving, stripPolygon } from '../../public/golf/js/paving-clear.js';
import { inside } from '../../public/golf/js/kerb-parking.js';
import { buildSurveyedPavement } from '../../public/golf/js/surveyed-pavement.js';
import { SURFACE } from '../../public/golf/js/config.js';

const square = (x, z, w, d = w) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
const on = (x, z, row) => inside(x, z, row.poly) && !row.holes?.some(ring => inside(x, z, ring));
/** A town with one street, north of z = 0. */
function town({ buildings = [], trees = [], props = [], rows = [], roads = [{ kind: 'residential', width: 6, pts: [[-100, -3], [100, -3]] }] } = {}) {
  return {
    course: { buildings, roads, surveyedStreetProps: props, features: { surveyedPavement: rows } },
    trees: new Float32Array(trees.flatMap(([x, z]) => [x, z, 9, 2, 0])),
    surfaceAt: (x, z) => z < 0 ? SURFACE.ROAD : SURFACE.ROUGH,
    buildingAt: (x, z) => buildings.find(b => inside(x, z, b.poly)) ?? null,
    heightAt: () => 0,
  };
}
const lot = () => ({ poly: square(0, 1, 40, 30), material: 'asphalt', driveable: true, venueLot: true, source: 'paving-survey' });
const clear = (w, rows, strips = []) => clearPaving(w, rows, strips, 'paving-survey');
const drive = (path, widths = path.map(() => 3.4)) => ({ use: 'drive', spec: { path, widths, material: 'concrete' }, poly: stripPolygon(path, widths) });
const walk = (path, widths = path.map(() => 1.1)) => ({ use: 'walk', spec: { path, widths, material: 'concrete' }, poly: stripPolygon(path, widths) });
/** Ground area of the mesh, which must agree with what feet and tyres read. */
function drawn(w, row) {
  let sum = 0;
  buildSurveyedPavement({ face(pts) { for (let i = 2; i < pts.length; i++) sum += Math.abs((pts[i - 1][0] - pts[0][0]) * (pts[i][2] - pts[0][2]) - (pts[i][0] - pts[0][0]) * (pts[i - 1][2] - pts[0][2])) / 2; } }, w, row);
  return sum;
}

test('a piece nothing stands on comes through untouched', () => {
  const row = lot(), strip = drive([[60, -.4], [60, 12]]);
  const { rows, specs } = clear(town(), [row], [strip]);
  assert.equal(rows[0], row);
  assert.deepEqual(specs[0].path, strip.spec.path);
  assert.deepEqual(specs[0].widths, strip.spec.widths);
});

test('a building raised on a traced lot is cut out of it, inside the lot or across its rim', () => {
  for (const poly of [square(10, 10, 12, 8), square(30, 20, 20, 20), [[10, 10], [22, 10], [22, 18], [16, 18], [16, 14], [10, 14]]]) {
    const w = town({ buildings: [{ id: 1, kind: 'commercial', poly }] }), { rows: [row] } = clear(w, [lot()]);
    for (let x = .5; x < 40; x++) for (let z = 1.5; z < 31; z++) assert.equal(on(x, z, row), !inside(x, z, poly), `${x},${z}`);
    const free = 1200 - (() => { let n = 0; for (let x = .05; x < 40; x += .1) for (let z = 1.05; z < 31; z += .1) if (inside(x, z, poly)) n++; return n / 100; })();
    assert.ok(Math.abs(drawn(w, row) - free) < 3, `${drawn(w, row)} of ${free} m2 drawn`);
  }
  // A lot that is all but covered goes; an open roof leaves the paving under it.
  assert.equal(clear(town({ buildings: [{ id: 1, kind: 'church', poly: square(-1, 0, 42, 28) }] }), [lot()]).rows.length, 0);
  const open = lot();
  assert.equal(clear(town({ buildings: [{ id: 1, kind: 'carport', poly: square(10, 10, 6) }] }), [open]).rows[0], open);
});

test('a small patch wholly within a building goes, one just outside its wall stays', () => {
  // No point along the wall meets either of them.
  const w = town({ buildings: [{ id: 1, kind: 'commercial', poly: square(0, 5, 40, 30) }] }), patch = (x, z) => ({ ...lot(), poly: square(x, z, 4) });
  const beside = patch(42, 15), { rows } = clear(w, [patch(18, 18), beside]);
  assert.deepEqual(rows, [beside]);
});

test('a piece goes exactly when less than a quarter of it is left, whatever its outline', () => {
  // The rule point by point, as slowly as it reads; paving-clear.js counts a row of points at a time.
  const share = ({ poly, holes = [] }, cuts) => {
    const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]), a = Math.min(...xs) - .5, b = Math.min(...zs) - .5, c = Math.max(...xs) + .5, d = Math.max(...zs) + .5;
    const step = Math.max(.4, Math.sqrt((c - a) * (d - b)) / 12);
    let all = 0, left = 0;
    for (let x = a + step / 2; x < c; x += step) for (let z = b + step / 2; z < d; z += step)
      if (inside(x, z, poly) && !holes.some(ring => inside(x, z, ring))) { all++; if (!cuts.some(ring => inside(x, z, ring))) left++; }
    return left / all;
  };
  let seed = 7;
  const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const blob = (x, z, r, n) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, far = r * (.55 + .45 * random()); return [x + far * Math.cos(a), z + far * Math.sin(a)]; });
  let kept = 0, gone = 0;
  for (let k = 0; k < 240; k++) {
    const row = { ...lot(), poly: blob(0, 40, 16, 5 + k % 30), holes: k % 3 ? undefined : [blob(3, 42, 4, 6)] };
    const buildings = Array.from({ length: 1 + k % 5 }, (_, id) => ({ id, kind: 'church', poly: blob(12 * random() - 6, 34 + 12 * random(), 9 + 7 * random(), 4 + k % 17) }));
    const { rows } = clear(town({ buildings }), [row]);
    if (rows.length) { kept++; assert.ok(share(row, rows[0].holes?.slice(row.holes?.length ?? 0) ?? []) >= .25, `piece ${k} stays`); }
    else { gone++; assert.ok(share(row, buildings.map(b => b.poly)) < .25, `piece ${k} goes`); }
  }
  assert.ok(kept > 40 && gone > 40, `${kept} stay, ${gone} go`);
});

test('trunks and surveyed posts keep open ground round them', () => {
  const w = town({ trees: [[20, 15], [90, 90]], props: [{ type: 'pole', x: 8, z: 8 }, { type: 'hydrant', x: -.2, z: 12 }, { type: 'parking-paint', x: 30, z: 20 }],
    roads: [{ kind: 'residential', width: 6, pts: [[0, -3], [50, -3]], utilityPoles: [[33, 9, 'transformer']] }] });
  const { rows: [row] } = clear(w, [lot()]);
  for (const [x, z] of [[20, 15], [8, 8], [8.1, 8], [8, 7.9], [-.1, 12], [33, 9]]) assert.ok(!on(x, z, row), `${x},${z}`);
  assert.ok(on(30, 20, row) && on(21, 15, row) && on(8.3, 8, row));
  assert.ok(Math.abs(drawn(w, row) - (1200 - 1.44 - .12 - .12)) < .5);
});

test('a lot ends at the road as it is drawn, also where the surface map has no road', () => {
  // The street is drawn 8 m wide on a bend; the map the tracing went by ends it at z = 0, a metre or two short.
  const bend = { kind: 'tertiary', width: 8, pts: [[-60, -4], [10, -2], [25, -2], [80, -5]] };
  const { rows: [row] } = clear(town({ roads: [bend] }), [{ ...lot(), poly: square(0, .2, 40, 30) }]);
  assert.ok(row.holes.length === 1);
  for (let x = 12; x < 24; x += 1.7) assert.ok(!on(x, 1.8, row) && on(x, 2.2, row), `at ${x}`);
  // Under the road: 1.5 m deep at x = 0, 1.8 m from 10 to 25 and .98 m at 40.
  assert.ok(Math.abs(drawn(town(), row) - (1200 - 16.6 - 27 - 20.9)) < 2, `${drawn(town(), row)} m2`);
  // A road through the middle, on ground the map calls grass; a footpath and a road that only touches change nothing.
  const lane = { kind: 'service', width: 4, pts: [[20, -10], [20, 60]] };
  const { rows: [cut] } = clear(town({ roads: [lane] }), [lot()]);
  assert.ok(!on(18.2, 15, cut) && !on(21.8, 15, cut) && on(17.9, 15, cut) && on(22.1, 15, cut));
  const whole = lot();
  assert.equal(clear(town({ roads: [{ ...lane, kind: 'footway' }, { kind: 'residential', width: 6, pts: [[-100, -1.95], [100, -1.95]] }] }), [whole]).rows[0], whole);
});

test('hand-laid paving wins over a traced lot, and is never laid twice', () => {
  const hand = { poly: square(25, 10, 30, 12), material: 'concrete', driveable: true, source: 'by hand' };
  const { rows: [row] } = clear(town({ rows: [hand] }), [lot()]);
  for (const [x, z] of [[26, 11], [39.9, 15], [25.01, 10.01], [30, 21.99]]) assert.ok(!on(x, z, row), `${x},${z}`);
  assert.ok(on(24.8, 15, row) && on(30, 9.8, row));
  assert.ok(!row.poly.some(([x, z]) => inside(x, z, hand.poly)));
  // The same for a house's own drive, but a sidewalk goes on across it.
  const house = { id: 5, kind: 'house', poly: square(60, 12, 10), driveway: { path: [[20, 0], [20, 14]], widths: [4, 4], material: 'gravel' } };
  const side = { poly: square(-10, 3, 60, 1.35), material: 'concrete', traction: 'path', source: 'paving-survey' };
  const both = clear(town({ buildings: [house] }), [lot(), side]).rows;
  assert.ok(!on(20, 8, both[0]) && on(24, 8, both[0]) && on(20, 3.6, both[1]));
  // A traced drive on a lot somebody laid is not needed.
  assert.equal(clear(town({ rows: [hand] }), [], [drive([[30, 9], [30, 22]])]).specs[0], null);
});

test('a lot and a sidewalk end at a kerb-side bay and at the shoulder of a street, a drive runs across them', () => {
  const w = town();
  w.course.parkingBays = [{ pts: [[5, 2.2], [25, 2.2]], width: 2.4 }];
  w.course.sidePaving = [{ pts: [[28, 1.5], [38, 1.5]], halves: [.5, 2] }]; // widens from 1 m to 4 m
  const side = { poly: square(4, 2.6, 40, 1.35), material: 'concrete', traction: 'path', source: 'paving-survey' };
  const { rows: [row, path], specs: [across] } = clear(w, [lot(), side], [drive([[15, -.4], [15, 12]])]);
  for (const [x, z] of [[6, 1.2], [15, 2.2], [24.8, 3.3], [28.5, 1.4], [37, 3]]) assert.ok(!on(x, z, row), `lot at ${x},${z}`);
  for (const [x, z] of [[2, 2.2], [15, 3.7], [26.5, 2], [28.5, 2.6], [39, 3]]) assert.ok(on(x, z, row), `no lot at ${x},${z}`);
  assert.ok(!on(15, 3, path) && on(26.5, 3, path) && on(42, 3, path));
  assert.ok(across.path[0][1] < 0 && across.path.at(-1)[1] > 11.9);
});

test('paving ends at a garden wall and at a fence a photo shows, and nothing else changes', () => {
  const yard = features => [{ poly: square(60, 60, 5), kind: 'house', fit: { features } }];
  const wall = { kind: 'site-wall', poly: [[10, 5], [14, 5], [14, 5.24], [10, 5.24]], height: .6 };
  const fence = { kind: 'board-fence', path: [[20, 10], [20, 16]], height: 1.2, photo: 5026 };
  const { rows: [row], specs } = clear(town({ buildings: yard([wall, fence]) }), [lot()], [walk([[45, 0], [45, 12]])]);
  assert.ok(!on(12, 5.12, row) && !on(20, 13, row));
  assert.ok(on(12, 4.8, row) && on(12, 5.5, row) && on(19.6, 13, row) && on(20.4, 13, row) && on(9.7, 5.12, row));
  assert.deepEqual(specs[0].path, [[45, 0], [45, 12]]);
  const pad = { kind: 'street-yard', variant: 'transformer', c: [30, 20], heading: 0, size: [1.2, 1, 1], photo: 5862 };
  const { rows: [round] } = clear(town({ buildings: yard([pad]) }), [lot()]);
  assert.ok(!on(30, 20, round) && !on(30.55, 20.4, round) && on(31, 20, round) && on(30, 20.8, round), 'ground stays open under a pad transformer');
  const { rows: [touched] } = clear(town({ buildings: yard([{ ...pad, c: [40.58, 20] }]) }), [lot()]);
  assert.ok(!on(39.99, 20, touched), 'and where only its edge reaches on to the paving');
  const garden = { kind: 'house', id: 5, poly: square(80, 40, 4), fit: { gardenBeds: [{ cover: 'stone', poly: square(10, 10, 3), photo: 4673 }] } };
  const { rows: [bedded] } = clear(town({ buildings: [garden] }), [lot()]);
  assert.ok(!on(11.5, 11.5, bedded) && on(14, 11.5, bedded), 'a photographed garden bed stays a bed');
  const kept = lot();
  assert.equal(clear(town({ buildings: yard([{ ...fence, lot: true }]) }), [kept]).rows[0], kept, "a yard's own fence stands on its paving");
  // a walk ends before the wall across it; a drive the aerial shows passes beside the wall's end
  const across = { kind: 'site-wall', poly: [[40, 8], [45.4, 8], [45.4, 8.24], [40, 8.24]], height: .6 };
  const cut = clear(town({ buildings: yard([across]) }), [], [walk([[45, 0], [45, 12]]), drive([[46.5, -.4], [46.5, 12]])]).specs;
  assert.ok(cut[0] === null || cut[0].path.at(-1)[1] < 8);
  assert.ok(cut[1].path.at(-1)[1] > 11 && cut[1].path[0][0] - cut[1].widths[0] / 2 > 45.4);
});

test('a drive reaching its street clears the post and the end of a rail on the added section', () => {
  const line = [[5, 3.5], [5, 14]];
  const w = town({ props: [{ type: 'pole', x: 6.8, z: 1.25 }] });
  const [past] = clear(w, [], [drive(line)]).specs;
  assert.ok(past && past.path[0][1] < .5);
  assert.ok(Math.min(...past.widths) >= 2.3 && Math.max(...past.widths) <= 2.7 + 1e-9);
  const fence = { kind: 'board-fence', photo: 5711, path: [[6.5, 1], [6.5, 2]] };
  const yard = { kind: 'house', poly: square(30, 30, 5), fit: { features: [fence] } };
  const [beside] = clear(town({ buildings: [yard] }), [], [drive(line, [4, 4])]).specs;
  assert.ok(beside && beside.path[0][1] < .5);
  const poly = stripPolygon(beside.path, beside.widths);
  for (const [x, z] of fence.path) assert.ok(!inside(x, z, poly));
  assert.deepEqual(line, [[5, 3.5], [5, 14]]);
});

test('a drive reaches its road, stops short of walls and narrows past a trunk', () => {
  const at = (w, strip) => clear(w, [], [strip]).specs[0];
  // Two metres of verge between the traced mouth and the road.
  const short = at(town(), drive([[5, 2], [5, 14]]));
  assert.ok(short.path[0][1] < .5 && short.path[0][1] > -.6, `mouth at ${short.path[0][1]}`);
  // No road within reach: no drive, unless it leaves from other traced paving, as a private lane is.
  assert.equal(at(town(), drive([[5, 9], [5, 20]])), null);
  const lane = { ...lot(), poly: square(0, 1, 12, 8.2) };
  assert.deepEqual(clear(town(), [lane], [drive([[5, 9], [5, 20]])]).specs[0].path[0], [5, 9]);
  const house = { id: 1, kind: 'house', poly: square(0, 10, 12) };
  const walled = at(town({ buildings: [house] }), drive([[5, 0], [5, 13]]));
  assert.ok(walled.path.at(-1)[1] <= 10 && walled.path.at(-1)[1] > 9, `ends at ${walled.path.at(-1)[1]}`);
  const past = at(town({ trees: [[7, 6]] }), drive([[5, 0], [5, 13]], [4, 4]));
  // The trunk stands 2 m from the middle: over .4 m of it must be left clear, and no more taken than that needs.
  const gap = 2 - Math.max(...past.widths) / 2;
  assert.ok(gap > .44 && gap < .5 && Math.min(...past.widths) > 2.9, `${gap} m to the trunk`);
  // Past its end a trunk takes nothing from it.
  assert.deepEqual(at(town({ trees: [[5, 14.5]] }), drive([[5, 0], [5, 13]])).widths, [3.4, 3.4]);
  assert.equal(at(town({ props: [{ type: 'pole', x: 5, z: 6 }] }), walk([[5, 0], [5, 13]])), null);
});

test('a drive the aerial shows moves aside for a trunk or post in it, a guessed one goes', () => {
  const at = (w, strip) => clear(w, [], [strip]).specs[0], line = [[5, 0], [5, 13]];
  for (const w of [town({ trees: [[5.3, 6]] }), town({ props: [{ type: 'pole', x: 5.3, z: 6 }] })]) {
    const moved = at(w, drive(line)), aside = Math.abs(moved.path[0][0] - 5), clear_ = Math.abs(5.3 - moved.path[0][0]) - Math.max(...moved.widths) / 2;
    assert.ok(aside > .1 && aside <= 1.6 && clear_ > .44 && Math.min(...moved.widths) >= 2.3, `${aside} m aside, ${clear_} m clear`);
    assert.ok(Math.abs(moved.path[0][0] - moved.path[1][0]) < 1e-9 && Math.abs(moved.path[0][1]) < .5, 'as straight as it was, and still at the road');
    const guess = drive(line);
    guess.spec.likely = true;
    assert.equal(at(w, guess), null);
  }
  // Trunks on both sides leave no room: nothing is laid between them.
  assert.equal(at(town({ trees: [[3.6, 6], [5, 6], [6.4, 6]] }), drive(line)), null);
});
