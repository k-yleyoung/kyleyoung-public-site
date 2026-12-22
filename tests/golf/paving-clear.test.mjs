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
function town({ buildings = [], trees = [], props = [], rows = [], roads = [] } = {}) {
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

test('trunks and surveyed posts keep open ground round them', () => {
  const w = town({ trees: [[20, 15], [90, 90]], props: [{ type: 'pole', x: 8, z: 8 }, { type: 'hydrant', x: -.2, z: 12 }, { type: 'parking-paint', x: 30, z: 20 }],
    roads: [{ pts: [[0, -3], [50, -3]], utilityPoles: [[33, 9, 'transformer']] }] });
  const { rows: [row] } = clear(w, [lot()]);
  for (const [x, z] of [[20, 15], [8, 8], [8.3, 8], [8, 7.7], [.1, 12], [33, 9]]) assert.ok(!on(x, z, row), `${x},${z}`);
  assert.ok(on(30, 20, row) && on(21, 15, row) && on(9, 8, row));
  assert.ok(Math.abs(drawn(w, row) - (1200 - 1.44 - 1 - 1 - .3)) < 1);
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

test('a drive reaches its road, stops short of walls and narrows past a trunk', () => {
  const at = (w, strip) => clear(w, [], [strip]).specs[0];
  // Two metres of verge between the traced mouth and the road.
  const short = at(town(), drive([[5, 2], [5, 14]]));
  assert.ok(short.path[0][1] < .5 && short.path[0][1] > -.6, `mouth at ${short.path[0][1]}`);
  // No road within reach: the drive stays as it was traced.
  assert.deepEqual(at(town(), drive([[5, 9], [5, 20]])).path[0], [5, 9]);
  const house = { id: 1, kind: 'house', poly: square(0, 10, 12) };
  const walled = at(town({ buildings: [house] }), drive([[5, 0], [5, 13]]));
  assert.ok(walled.path.at(-1)[1] <= 10 && walled.path.at(-1)[1] > 9, `ends at ${walled.path.at(-1)[1]}`);
  const past = at(town({ trees: [[7, 6]] }), drive([[5, 0], [5, 13]], [4, 4]));
  // The trunk stands 2 m from the middle: over .4 m of it must be left clear, and no more taken than that needs.
  const gap = 2 - Math.max(...past.widths) / 2;
  assert.ok(gap > .44 && gap < .5 && Math.min(...past.widths) > 2.9, `${gap} m to the trunk`);
  // A trunk or a post in the middle of it: there is no drive there.
  assert.equal(at(town({ trees: [[5.3, 6]] }), drive([[5, 0], [5, 13]])), null);
  assert.equal(at(town({ props: [{ type: 'pole', x: 5, z: 6 }] }), walk([[5, 0], [5, 13]])), null);
});
