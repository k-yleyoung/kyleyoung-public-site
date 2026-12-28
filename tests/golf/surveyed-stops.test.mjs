import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { streetStopSigns } from '../../public/golf/js/streetkit.js';
import { drawnRoads } from '../../public/golf/js/roads.js';
import { NO_STOPS_SEEN, STOPS_SEEN, surveyedStop } from '../../public/golf/js/surveyed-stops.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

// Kyle, 27 Dec 2026: "make sure all the streets and signs and everything look the exact same as they do in real life".
const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const { course } = world;
const bearing = (dx, dz) => (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
const apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
// The ends of the drawn streets at each junction: [bearing of the street as it leaves, road].
const arms = new Map();
for (const road of drawnRoads(course)) {
  const p = road.pts;
  for (const [j, a, b] of [[road.a, p[0], p[1]], [road.b, p[p.length - 1], p[p.length - 2]]]) {
    if (!arms.has(j)) arms.set(j, []);
    arms.get(j).push([bearing(b[0] - a[0], b[1] - a[1]), road]);
  }
}
const signs = streetStopSigns(course), byRule = streetStopSigns(course, undefined, () => undefined);
const at = (list, junction, toward) => list.filter(s => s.junction === junction && apart(s.heading * 180 / Math.PI, toward) < 30);

test('every row names a junction that is where the row says, and one of its streets', () => {
  const seen = new Set();
  for (const [junction, x, z, toward, photo] of [...STOPS_SEEN, ...NO_STOPS_SEEN]) {
    const place = course.junctions[junction];
    assert.ok(place, 'junction ' + junction);
    assert.ok(Math.hypot(place[0] - x, place[1] - z) < 3, `junction ${junction} has moved: ${place}`);
    assert.ok(!(course.signals ?? []).includes(junction), `junction ${junction} has signals`);
    assert.equal(arms.get(junction).filter(([b]) => apart(b, toward) < 30).length, 1, `junction ${junction}, the street towards ${toward}`);
    assert.ok(Number.isInteger(photo) && photo > 0, 'the photo that shows it');
    assert.ok(!seen.has(junction + ':' + Math.round(toward / 45)), `junction ${junction} towards ${toward} is listed twice`);
    seen.add(junction + ':' + Math.round(toward / 45));
  }
});

test('a photographed STOP stands at its approach, also where the streets are of one class', () => {
  assert.ok(STOPS_SEEN.length >= 2);
  for (const [junction, , , toward] of STOPS_SEEN) {
    assert.equal(at(signs, junction, toward).length, 1, `junction ${junction} towards ${toward}`);
    const [dx, dz] = [Math.sin(toward * Math.PI / 180), -Math.cos(toward * Math.PI / 180)];
    assert.equal(surveyedStop(junction, dx, dz), true);
    assert.equal(surveyedStop(junction, -dx, -dz) === true, STOPS_SEEN.some(([j, , , t]) => j === junction && apart(t, toward + 180) < 30));
  }
  // Mack Street at Linn Street and Springhill Street at Monroe Street (photos 446 and 5996): the rule gives neither.
  for (const [junction, toward] of [[690, 89], [115, 89]]) {
    assert.equal(at(byRule, junction, toward).length, 0);
    const [sign] = at(signs, junction, toward), [jx, jz] = course.junctions[junction];
    const [dx, dz] = [Math.sin(sign.heading), -Math.cos(sign.heading)], out = (sign.x - jx) * dx + (sign.z - jz) * dz, right = (sign.x - jx) * dz - (sign.z - jz) * dx;
    assert.ok(out > 4 && out < 12 && right > 3 && right < 8, `on the arriving driver's right-hand verge: ${out.toFixed(1)} out, ${right.toFixed(1)} right`);
    assert.ok(Number.isInteger(sign.segment) && Math.abs(sign.dir) === 1, 'traffic stops there too');
  }
});

test('an approach the photos show without a STOP has none, and nothing else changes', () => {
  for (const [junction, , , toward] of NO_STOPS_SEEN) {
    assert.equal(at(signs, junction, toward).length, 0, `junction ${junction} towards ${toward}`);
    assert.equal(surveyedStop(junction, Math.sin(toward * Math.PI / 180), -Math.cos(toward * Math.PI / 180)), false);
  }
  const key = s => s.segment + ':' + s.dir;
  const ruled = new Map(byRule.map(s => [key(s), s])), now = new Map(signs.map(s => [key(s), s]));
  const added = signs.filter(s => !ruled.has(key(s))), gone = byRule.filter(s => !now.has(key(s)));
  assert.equal(added.length, STOPS_SEEN.filter(([j, , , t]) => !at(byRule, j, t).length).length);
  assert.equal(gone.length, NO_STOPS_SEEN.filter(([j, , , t]) => at(byRule, j, t).length).length);
  for (const s of signs) if (ruled.has(key(s))) assert.deepEqual(s, ruled.get(key(s)));
  assert.equal(surveyedStop(690, 0, 1), undefined);
  assert.equal(surveyedStop(-1, 1, 0), undefined);
});
