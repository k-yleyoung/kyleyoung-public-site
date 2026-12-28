import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { planStreets, streetStopSigns } from '../../public/golf/js/streetkit.js';
import { drawnRoads } from '../../public/golf/js/roads.js';
import { NO_STOPS_SEEN, STOPS_SEEN, surveyedStop } from '../../public/golf/js/surveyed-stops.js';
import { buildLanes, Traffic } from '../../public/golf/js/traffic.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

// Kyle, 27 Dec 2026: "make sure all the streets and signs and everything look the exact same as they do in real life".
const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const { course } = world;
const bearing = (dx, dz) => (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
const apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
// Measure bearings out of the junction, but keep the traffic direction into it.
const arms = new Map();
for (const road of drawnRoads(course)) {
  const p = road.pts;
  for (const [j, a, b, dir] of [[road.a, p[0], p[1], -1], [road.b, p.at(-1), p.at(-2), 1]]) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    if (!arms.has(j)) arms.set(j, []);
    arms.get(j).push({ angle: bearing(dx, dz), road, dir, dx, dz });
  }
}
const signs = streetStopSigns(course), byRule = streetStopSigns(course, undefined, () => undefined);
const at = (list, junction, toward) => list.filter(s => s.junction === junction && apart(s.heading * 180 / Math.PI, toward) < 30);

// An 8 m side street meets an 8 m main road. The post is 6.5 m back and needs
// 8.5 m of usable approach. A separate road continues east beyond junction 1.
function approachStops(points, shown, { end = false, oneway = false, signal = false } = {}) {
  const origin = [0, 0], far = points.at(-1);
  const pts = [origin, ...points];
  const roads = [
    { kind: 'residential', width: 8, oneway, a: end ? 1 : 0, b: end ? 0 : 1, pts: end ? pts.reverse() : pts },
    { kind: 'primary', width: 8, a: 0, b: -1, pts: [origin, [0, -30]] },
    { kind: 'residential', width: 8, a: 1, b: -1, pts: [far, [far[0] + 30, far[1]]] },
  ];
  const layout = { roads, junctions: [origin, far], signals: signal ? [0] : [] };
  return streetStopSigns(layout, undefined, (junction, dx) => junction === 0 && dx > 0 ? shown : undefined);
}

test('a confirmed stop can finish its margin on the next aligned chord at either road end', () => {
  for (const end of [false, true]) {
    for (const points of [[[6.5, 0], [8.5, 0]], [[7.5, 0], [15.5, 1]]]) {
      assert.deepEqual(approachStops(points, true, { end }), [
        { segment: 0, dir: end ? 1 : -1, junction: 0, x: 6.5, z: -5, heading: Math.PI / 2 },
      ]);
    }
  }
});

test('neither end can borrow a post location, a bend, or distance across a junction', () => {
  for (const end of [false, true]) {
    for (const [reason, points] of [
      ['post beyond first chord', [[6.49, 0], [30, 0]]],
      ['too short overall', [[7.5, 0], [8.49, 0]]],
      ['enough arc length but too little forward progress', [[7.5, 0], [8.495, .12]]],
      ['turn just over 10 degrees', [[7.5, 0], [17.5, 1.8]]],
      ['sharp turn with ample forward progress', [[7.5, 0], [17.5, 10]]],
      ['turn back', [[7.5, 0], [2, 0]]],
      ['only the road across junction 1 continues', [[7.5, 0]]],
    ]) {
      assert.deepEqual(approachStops(points, true, { end }), [], `${reason}, end=${end}`);
    }
  }
});

test('short first chords keep the usual survey, priority, signal and one-way restrictions', () => {
  const aligned = [[7.5, 0], [20, 0]];
  assert.deepEqual(approachStops(aligned, undefined), []);
  assert.equal(approachStops([[8.5, 0]], undefined).length, 1, 'ordinary smaller street with full first chord');
  assert.deepEqual(approachStops(aligned, false), []);
  assert.deepEqual(approachStops(aligned, true, { signal: true }), []);
  assert.deepEqual(approachStops(aligned, true, { oneway: true }), []);
  assert.equal(approachStops(aligned, true, { oneway: true, end: true }).length, 1);
});

test('Park Avenue drivers approaching Locust get the first-chord post at junction 42', () => {
  assert.equal(at(byRule, 42, 80).length, 0);
  const [sign] = at(signs, 42, 80);
  assert.ok(sign, 'Park Avenue STOP');
  const park = course.roads[sign.segment];
  assert.equal(park.name, 'Park Avenue');
  assert.equal(park.a, 42);
  assert.equal(sign.dir, -1);
  const [x, z] = course.junctions[42];
  const { dx, dz } = arms.get(42).find(arm => arm.road === park);
  const first = Math.hypot(dx, dz);
  const out = ((sign.x - x) * dx + (sign.z - z) * dz) / first;
  const right = ((sign.x - x) * dz - (sign.z - z) * dx) / first;
  assert.ok(first >= 6.7 && first < 8.7, 'only the margin extends past the first chord');
  assert.ok(Math.abs(out - 6.7) < 1e-6 && Math.abs(right - 5) < 1e-6, 'full setback and right verge');

  // Build just this junction's lanes, translating the city segment index to the local road list.
  const roads = arms.get(42).map(arm => arm.road);
  const lanes = buildLanes(roads, course.junctions);
  const traffic = new Traffic(lanes, { maxCars: 0, stopSigns: [{ ...sign, segment: roads.indexOf(park) }] });
  const arriving = lanes.filter(lane => roads[lane.segment] === park && lane.to === 42);
  assert.ok(arriving.length > 0);
  for (const lane of arriving) assert.ok(Number.isFinite(traffic._stopAt[lane.id]), 'driver has a stop station');
});

test('the eleven confirmed approaches retain their street, photo and opposite-view markers', () => {
  const confirmed = [
    [42, 80, 'Park Avenue', 6892],
    [63, 89, 'Broken Arrow Road', 6848, 'o'],
    [63, 274, 'Cedar Crest Lane', 6848],
    [66, 89, 'Fairway Street', 6861],
    [70, 176, 'North Fair Street', 6838],
    [97, 83, 'Adam Drive', 6844],
    [115, 89, 'Springhill Street', 5996],
    [406, 267, 'Liv 230', 6842],
    [667, 90, 'Ann Street', 4853, 'o'],
    [690, 89, 'Mack Street', 446],
    [690, 270, 'Mack Street', 446, 'o'],
  ];
  assert.equal(STOPS_SEEN.length, confirmed.length);
  assert.deepEqual(NO_STOPS_SEEN, []);
  for (const [junction, toward, street, ...source] of confirmed) {
    const label = `${street} at ${junction} towards ${toward}`;
    const row = STOPS_SEEN.find(([j, , , t]) => j === junction && t === toward);
    assert.deepEqual(row?.slice(4), source, label);
    const [sign] = at(signs, junction, toward);
    assert.equal(course.roads[sign?.segment]?.name, street, label);
  }
});

test('every row names a junction that is where the row says, and one of its streets', () => {
  const seen = new Set();
  for (const [junction, x, z, toward, photo] of [...STOPS_SEEN, ...NO_STOPS_SEEN]) {
    const place = course.junctions[junction];
    assert.ok(place, 'junction ' + junction);
    assert.ok(Math.hypot(place[0] - x, place[1] - z) < 3, `junction ${junction} has moved: ${place}`);
    assert.ok(!(course.signals ?? []).includes(junction), `junction ${junction} has signals`);
    assert.equal(arms.get(junction).filter(({ angle }) => apart(angle, toward) < 30).length, 1, `junction ${junction}, the street towards ${toward}`);
    assert.ok(Number.isInteger(photo) && photo > 0, 'the photo that shows it');
    assert.ok(!seen.has(junction + ':' + Math.round(toward / 45)), `junction ${junction} towards ${toward} is listed twice`);
    seen.add(junction + ':' + Math.round(toward / 45));
  }
});

test('only confirmed incoming roads get overrides, leaving crossing streets to the usual rule', () => {
  for (const junction of new Set(STOPS_SEEN.map(([j]) => j))) {
    for (const { angle, road, dir, dx, dz } of arms.get(junction)) {
      const label = `${road.name} at ${junction} towards ${angle}`;
      const matches = STOPS_SEEN.filter(([j, , , t]) => j === junction && apart(t, angle) < 30);
      assert.ok(matches.length <= 1, `ambiguous approach: ${label}`);
      assert.equal(surveyedStop(junction, dx, dz), matches.length ? true : undefined, label);
      const incoming = s => course.roads[s.segment] === road && s.dir === dir;
      const posts = signs.filter(incoming);
      if (!matches.length) {
        assert.deepEqual(posts, byRule.filter(incoming), label);
        continue;
      }
      assert.ok(!road.oneway || dir === 1, label);
      assert.equal(posts.length, 1, label);
      assert.equal(posts[0].junction, junction, label);
      assert.ok(apart(posts[0].heading * 180 / Math.PI, angle) < 1e-6, label);
    }
  }
});

test('the 30 degree cutoff is exclusive on both sides of the Ann Street approach', () => {
  // The single opposite-view row faces 90 degrees. At 60 and 120 degrees the rule takes over.
  for (const [angle, expected] of [[60, undefined], [61, true], [119, true], [120, undefined]]) {
    const radians = angle * Math.PI / 180;
    assert.equal(surveyedStop(667, Math.sin(radians), -Math.cos(radians)), expected, `Ann Street towards ${angle}`);
  }
});

test('an opposite view never implies a second STOP or a STOP on the cross street', () => {
  for (const [junction, , , toward] of STOPS_SEEN) {
    const [dx, dz] = [Math.sin(toward * Math.PI / 180), -Math.cos(toward * Math.PI / 180)];
    assert.equal(surveyedStop(junction, dx, dz), true);
    const opposite = STOPS_SEEN.some(([j, , , t]) => j === junction && apart(t, toward + 180) < 30);
    assert.equal(surveyedStop(junction, -dx, -dz), opposite ? true : undefined);
    assert.equal(surveyedStop(junction, dz, -dx), undefined);
    assert.equal(surveyedStop(junction, -dz, dx), undefined);
  }
});

test('each confirmed approach has one right-hand STOP post shared by the street plan and traffic', () => {
  // Mack Street at Linn Street and Springhill Street at Monroe Street (photos 446 and 5996): the rule gives neither.
  for (const [junction, toward] of [[690, 89], [115, 89]]) {
    assert.equal(at(byRule, junction, toward).length, 0);
  }
  // Standalone STOP fixtures also draw posts, but are absent from the traffic sign list.
  const posts = planStreets(world, () => 'city').get('city').filter(p => p.type === 'stop' || p.type === 'stop-fixture');
  for (const [junction, , , toward] of STOPS_SEEN) {
    const label = `junction ${junction} towards ${toward}`;
    const approach = at(signs, junction, toward);
    assert.equal(approach.length, 1, label);
    const [sign] = approach, [jx, jz] = course.junctions[junction];
    // Use the ordinary post clearance from planStreetNames, even for fixtures without a junction id.
    const nearby = posts.filter(p => Math.hypot(p.x - sign.x, p.z - sign.z) < 1.65);
    assert.equal(nearby.length, 1, label);
    assert.equal(nearby[0].type, 'stop', label);
    for (const [key, value] of Object.entries(sign)) assert.equal(nearby[0][key], value, `${label} ${key}`);
    const dx = Math.sin(sign.heading), dz = -Math.cos(sign.heading);
    const out = (sign.x - jx) * dx + (sign.z - jz) * dz;
    const right = (sign.x - jx) * dz - (sign.z - jz) * dx;
    assert.ok(out > 4 && out < 12 && right > 3 && right < 8, `${label} on the arriving driver's right-hand verge: ${out.toFixed(1)} out, ${right.toFixed(1)} right`);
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
