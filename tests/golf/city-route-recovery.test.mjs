import assert from 'node:assert/strict';
import test from 'node:test';
import { CityNavigation, cityStreets, drivingInstruction } from '../../public/golf/js/city-navigation.js';

// A straightened version of the downtown Polk Street Loop, in world metres.
// Locust can approach the junction from the north, but Polk only runs east.
const sw = [46, 1348], se = [246, 1348], ne = [246, 1258], nw = [46, 1258];
const block = [
  { a: 0, b: 1, pts: [sw, se], name: 'West Polk Street', oneway: true },
  { a: 1, b: 2, pts: [se, ne], name: 'Locust Street' },
  { a: 2, b: 3, pts: [ne, nw], name: 'Bryan Street' },
  { a: 3, b: 0, pts: [nw, sw], name: 'Cherry Street' },
];

test('moving a pin 25 cm upstream from Locust changes the entire approach to West Polk', () => {
  const nav = cityStreets({ roads: block });
  const start = [246, 1298], pin = [...se];
  const short = nav.directions(...start, pin, true);
  assert.equal(short.distance, 50);
  assert.deepEqual(short.turns, []);

  pin[0] -= 0.25;
  const loop = nav.directions(...start, pin, true);
  assert.deepEqual(short.route.at(-1), se, 'editing the pin must not rewrite the old route');
  assert.deepEqual(loop.street, [start, ne, nw, sw, pin]);
  assert.equal(loop.streetDistance, 529.75);
  assert.deepEqual(loop.streetNames, ['Locust Street', 'Bryan Street', 'Cherry Street', 'West Polk Street']);
  assert.deepEqual(drivingInstruction(loop, ...start, Math.PI), { kind: 'around' });
  const turn = drivingInstruction(loop, ...start, 0);
  assert.equal(turn.kind, 'left');
  assert.equal(turn.street, 'Bryan Street');
  assert.equal(turn.distance, 40);
  assert.deepEqual(nav.directions(...start, se, true), short);

  const walk = new CityNavigation(block, { walking: true });
  walk.directions(...start, se);
  const back = walk.directions(...start, pin);
  assert.deepEqual(back.street, [start, se, pin]);
  assert.ok(Math.abs(back.distance - 50.25) < 1e-8);
  assert.deepEqual(back.turns, []);
});

test('a nearby change of destination can both lose and restore a legal route', () => {
  const nav = new CityNavigation(block.slice(0, 2));
  const start = [246, 1298], upstream = [245.75, 1348];
  assert.equal(nav.directions(...start, upstream, true), null);
  assert.deepEqual(nav.directions(...start, se, true).street, [start, se]);
  assert.equal(nav.directions(...start, upstream, true), null);
});

test('a failed route recovers on the next street without joining overlapping road levels', () => {
  const roads = [
    { a: 0, b: 1, pts: [[-64, 0], [64, 0]] },
    { a: 2, b: 3, pts: [[0, 64], [0, -64]] },
  ];
  const finish = [0, -48];
  for (const walking of [false, true]) {
    const nav = new CityNavigation(roads, { walking });
    assert.equal(nav.directions(-2, 0, finish, !walking), null);
    assert.equal(nav.directions(0, 0, finish, !walking), null, 'the tied snap stays on the first deck');
    const trip = nav.directions(0, -2, finish, !walking);
    assert.deepEqual(trip.street, [[0, -2], finish]);
    assert.equal(trip.distance, 46);
    assert.equal(nav.between([-2, 0], finish), null, 'no new junction was invented');
  }
});

test('recovery on the same one-way segment notices a newly reachable pin or junction', () => {
  const nav = new CityNavigation([
    { a: 0, b: 1, pts: [[0, 0], [64, 0]], oneway: true },
    { a: 0, b: 2, pts: [[0, 0], [0, -64]] },
  ]);
  const pin = [32, 0];
  assert.equal(nav.directions(34, 0, pin, true), null);
  assert.equal(nav.directions(33, 0, pin, true), null);
  assert.equal(nav.directions(30, 0, pin, true).distance, 2);

  const side = [0, -48];
  assert.equal(nav.directions(1, 0, side, true), null);
  assert.deepEqual(nav.directions(0, 0, side, true).street, [[0, 0], side]);
});

class MeasuredNavigation extends CityNavigation {
  scans = [];
  work = { fullSnaps: 0, filters: 0, fullReads: 0, projections: 0, searches: 0 };

  constructor(...args) {
    super(...args);
    // Count visits to the original collection, including the bounding-box
    // filter. A local list can happen to be as long as the whole fixture.
    this.segments = new Proxy(this.segments, {
      get: (segments, key) => {
        if (key === 'filter') this.work.filters++;
        if (typeof key === 'string' && /^\d+$/.test(key)) this.work.fullReads++;
        return segments[key];
      },
    });
    // Each graph search reads the node count once to size both work arrays,
    // even if it finishes before expanding an edge.
    this.nodes = new Proxy(this.nodes, {
      get: (nodes, key) => {
        if (key === 'length') this.work.searches++;
        return nodes[key];
      },
    });
  }

  snap(point, segments = this.segments) {
    this.scans.push(segments.length);
    if (segments === this.segments) this.work.fullSnaps++;
    this.work.projections += segments.length;
    return super.snap(point, segments);
  }
}

// The horizontal road wins ties at the shared node in either survey direction.
const junction = [
  { a: 0, b: 1, pts: [[0, 0], [100, 0]] },
  { a: 0, b: 2, pts: [[0, 0], [0, 100]] },
];
const junctionDirections = [junction, junction.map(({ a, b, pts }) => ({ a: b, b: a, pts: [pts[1], pts[0]] }))];

test('31 frames with both access legs moving keep the same junction route in either direction', () => {
  for (const roads of junctionDirections) {
    for (const reverse of [false, true]) {
      const nav = new MeasuredNavigation(roads), fresh = new CityNavigation(roads);
      const history = [];
      for (let frame = 0; frame <= 30; frame++) {
        const player = [frame / 10, 80], pin = [-10 - frame / 10, -1];
        const [start, end] = reverse ? [pin, player] : [player, pin];
        const trip = nav.directions(...start, end, true);
        const expected = fresh.between(start, end);
        assert.deepEqual(trip, expected);
        assert.equal(trip.streetDistance, 80);
        const side = frame / 10, corner = Math.hypot(10 + side, 1);
        assert.equal(trip.distance, reverse ? 80 + corner + side : 80 + side + corner);
        if (frame) {
          assert.equal(trip.street, history[0].trip.street);
          assert.equal(trip.turns, history[0].trip.turns);
          assert.notEqual(trip.route, history.at(-1).trip.route);
        }
        history.push({ trip, expected });
        assert.equal(nav.directions(...start, [...end], true), trip);
      }
      for (const { trip, expected } of history) assert.deepEqual(trip, expected, 'earlier trips remain intact');
      // Four initial projections, then one candidate on the vertical road
      // and two at the tied junction on each of the 30 moving frames.
      assert.deepEqual(nav.work, { fullSnaps: 2, filters: 2, fullReads: 8, projections: 94, searches: 1 });
    }
  }
});

test('reversing off-street motion preserves direct, coincident and illegal one-way legs', () => {
  const roads = [{ a: 0, b: 1, pts: [[0, 0], [64, 0]], oneway: true }];
  const fresh = new CityNavigation(roads);
  for (const [x, target] of [[8, 48], [8, 8], [48, 8]]) {
    const nav = new MeasuredNavigation(roads);
    let first;
    for (let frame = 0; frame <= 30; frame++) {
      const offset = Math.min(frame, 30 - frame) / 10;
      const start = [x, 2 + offset], pin = [target, -1 - 2 * offset];
      const trip = nav.directions(...start, pin, true);
      assert.deepEqual(trip, fresh.between(start, pin));
      if (x > target) {
        assert.equal(trip, null);
      } else {
        first ??= trip;
        assert.equal(trip.street, first.street);
        assert.equal(trip.streetDistance, target - x);
        assert.deepEqual(first.route[0], [x, 2]);
        assert.deepEqual(first.route.at(-1), [target, -1]);
      }
    }
    // The miss retains the original start snap, reached again on frame 30.
    assert.deepEqual(nav.work, {
      fullSnaps: 2, filters: 2, fullReads: 4, projections: x > target ? 61 : 62, searches: x > target ? 1 : 0,
    });
  }
});

test('equal fractions on separate parallel roads cannot keep an old street leg alive', () => {
  const roads = [...junction, { a: 3, b: 4, pts: [[4, 0], [4, 100]] }];
  const nav = new MeasuredNavigation(roads), fresh = new CityNavigation(roads);
  for (const [frame, x] of [0, 1, 3, 3.5, 1].entries()) {
    const start = [x, 80], pin = [-10 - frame / 10, -1];
    const trip = nav.directions(...start, pin, true);
    assert.deepEqual(trip, fresh.between(start, pin));
    assert.equal(trip !== null, x < 2);
  }
  assert.equal(nav.work.searches, 3, 'initial route, failed crossing and recovery');
});

test('31 off-road pin positions at one junction change only the final access leg', () => {
  const start = [0, 80];
  for (const roads of junctionDirections) {
    const nav = new MeasuredNavigation(roads), fresh = new CityNavigation(roads);
    let first;
    for (let frame = 0; frame <= 30; frame++) {
      const pin = [-10 - frame / 10, -1];
      const trip = nav.directions(...start, pin, true);
      assert.deepEqual(trip, fresh.between(start, pin));
      assert.equal(trip.distance, 80 + Math.hypot(pin[0], pin[1]));
      first ??= trip;
      assert.equal(trip.street, first.street);
      assert.equal(trip.turns, first.turns);
      if (frame) assert.notEqual(trip.route, first.route);
    }
    assert.deepEqual(first, fresh.between(start, [-10, -1]), 'the original trip is still intact');
    assert.deepEqual(nav.work, { fullSnaps: 2, filters: 1, fullReads: 6, projections: 64, searches: 1 });
  }
});

test('starting exactly at the junction reuses either approach for 31 positions along the second road', () => {
  const start = [0, 0];
  for (const roads of junctionDirections) {
    const nav = new MeasuredNavigation(roads), fresh = new CityNavigation(roads);
    let first;
    for (let frame = 0; frame <= 30; frame++) {
      const pin = [0, 30 + frame / 10];
      const trip = nav.directions(...start, pin, true);
      assert.deepEqual(trip, fresh.between(start, pin));
      assert.equal(trip.street.length, 2);
      first ??= trip;
      assert.equal(trip.turns, first.turns);
    }
    assert.deepEqual(first, fresh.between(start, [0, 30]));
    assert.deepEqual(nav.work, { fullSnaps: 2, filters: 1, fullReads: 6, projections: 64, searches: 1 });
  }
});

test('identical projection fractions cannot conceal a changed origin or a disconnected target node', () => {
  const roads = [...junction, { a: 3, b: 4, pts: [[0, -2], [100, -2]] }];
  const nav = new MeasuredNavigation(roads), fresh = new CityNavigation(roads);
  for (const [z, pin] of [
    [80, [-10, -0.9]],
    [79, [-10.1, -0.9]],
    [79, [-10.1, -1.1]],
    [79, [-10.2, -1.1]],
    [79, [-10.2, -0.9]],
  ]) {
    const trip = nav.directions(0, z, pin, true);
    assert.deepEqual(trip, fresh.between([0, z], pin));
    assert.equal(trip !== null, pin[1] > -1);
  }
  assert.equal(nav.work.searches, 4, 'only the repeated miss on the detached street can reuse a search');
});

test('a moving pin cannot carry a route from the horizontal deck onto a disconnected crossing', () => {
  const roads = [
    { a: 0, b: 1, pts: [[-64, 0], [10, 0], [64, 0]] },
    { a: 2, b: 3, pts: [[0, -64], [0, 64]] },
  ];
  const nav = new MeasuredNavigation(roads), fresh = new CityNavigation(roads);
  for (const [start, pin] of [
    [[-2, 0], [30, 0]],
    [[0, -2], [30.3, 0]],
    [[0, -2], [30.6, 0]],
  ]) {
    const trip = nav.directions(...start, pin, true);
    assert.deepEqual(trip, fresh.between(start, pin));
    if (start[0] === -2) assert.deepEqual(trip.street, [start, [10, 0], pin]);
    else assert.equal(trip, null);
  }
  assert.deepEqual(nav.work, { fullSnaps: 2, filters: 2, fullReads: 12, projections: 15, searches: 2 });
});

test('cumulative pin drift refreshes a moving origin even when both snaps stay on their segments', () => {
  const roads = [{ pts: [[0, 0], [16, 0], [64, 0]] }];
  const nav = new MeasuredNavigation(roads);
  nav.directions(1, 0, [30, 0], true);
  nav.directions(2, 0, [30.25, 0], true);
  assert.equal(nav.work.searches, 1);
  const trip = nav.directions(2, 0, [30.5, 0], true);
  assert.deepEqual(trip, new CityNavigation(roads).between([2, 0], [30.5, 0]));
  assert.equal(trip.distance, 28.5);
  assert.equal(nav.work.searches, 2);
});

test('31 frames of direct, wrong-way and disconnected pin motion use one candidate filter each', () => {
  const roads = Array.from({ length: 8 }, (_, i) => ({
    pts: [[0, i * 100], [64, i * 100]], oneway: true,
  }));
  const fresh = new CityNavigation(roads);
  for (const start of [[0, 0], [48, 0], [0, 100]]) {
    const nav = new MeasuredNavigation(roads);
    const reachable = start[0] === 0 && start[1] === 0;
    for (let frame = 0; frame <= 30; frame++) {
      const pin = [30 + frame / 10, 0];
      const trip = nav.directions(...start, pin, true);
      assert.deepEqual(trip, fresh.between(start, pin));
      if (reachable) {
        assert.deepEqual(trip.street, [start, pin]);
        assert.equal(trip.distance, pin[0]);
      } else assert.equal(trip, null);
      assert.equal(nav.directions(...start, [...pin], true), trip);
    }
    assert.deepEqual(nav.work, {
      fullSnaps: 2, filters: 1, fullReads: 24, projections: 46, searches: reachable ? 0 : 1,
    });
  }
});

test('a moving pin crossing the driver on a one-way street can open and close the direct leg', () => {
  const nav = new MeasuredNavigation([{ pts: [[0, 0], [64, 0]], oneway: true }]);
  const trip = x => nav.directions(32, 0, [x, 0], true);
  assert.equal(trip(31.75), null);
  assert.deepEqual(trip(32).street, [[32, 0]]);
  assert.equal(trip(32.25).distance, 0.25);
  assert.equal(trip(31.875), null);
  assert.equal(trip(31.75), null);
  assert.deepEqual(nav.work, { fullSnaps: 2, filters: 1, fullReads: 3, projections: 6, searches: 2 });
});

test('a moving stop behind the driver on West Polk keeps the legal loop until it passes the car', () => {
  const nav = new MeasuredNavigation(block), fresh = new CityNavigation(block);
  const start = [146, 1348];
  for (const x of [145.75, 145.875, 146.125, 145.875]) {
    const pin = [x, 1348];
    const trip = nav.directions(...start, pin, true);
    assert.deepEqual(trip, fresh.between(start, pin));
    assert.deepEqual(trip.street, x < start[0] ? [start, se, ne, nw, sw, pin] : [start, pin]);
  }
  assert.deepEqual(nav.work, { fullSnaps: 2, filters: 1, fullReads: 12, projections: 11, searches: 2 });
});

test('passing a fixed West Polk pin switches between the direct leg and the legal loop', () => {
  const nav = new MeasuredNavigation(block), fresh = new CityNavigation(block);
  const pin = [146, 1348];
  for (const x of [145.875, 146.125, 145.875]) {
    const start = [x, 1348];
    const trip = nav.directions(...start, pin, true);
    assert.deepEqual(trip, fresh.between(start, pin));
    assert.deepEqual(trip.street, x < pin[0] ? [start, pin] : [start, se, ne, nw, sw, pin]);
  }
  assert.deepEqual(nav.work, { fullSnaps: 2, filters: 1, fullReads: 12, projections: 10, searches: 1 });
});

test('a pin leaving the candidate area can reach a previously excluded parallel street', () => {
  const roads = [0, 37].map(z => ({ pts: [[0, z], [64, z]] }));
  const nav = new MeasuredNavigation(roads), fresh = new CityNavigation(roads);
  for (const z of [0, 0.25, 17.75, 18, 18.5, 18.75, 18.875, 18.5]) {
    const pin = [30, z];
    const trip = nav.directions(0, 0, pin, true);
    assert.deepEqual(trip, fresh.between([0, 0], pin));
    assert.equal(trip !== null, z <= 18.5, 'equal distances retain the first street');
  }
  assert.deepEqual(nav.work, { fullSnaps: 2, filters: 2, fullReads: 8, projections: 16, searches: 1 });
});

test('a failed off-street start only rechecks local segments, including the far edge of the search', () => {
  const nav = new MeasuredNavigation([-6, 40, 100, 200].map(x => ({ pts: [[x, 64], [x, -64]] })));
  const pin = [40, -48];
  assert.equal(nav.directions(0, 0, pin, true), null);
  assert.equal(nav.directions(0, 0, pin, true), null);
  assert.equal(nav.directions(16, 0, pin, true), null);
  const trip = nav.directions(17.5, 0, pin, true);
  assert.deepEqual(trip.street, [[40, 0], pin]);
  assert.equal(trip.distance, 70.5);
  assert.deepEqual(nav.scans, [4, 4, 2, 2]);
  assert.deepEqual(nav.work, { fullSnaps: 2, filters: 1, fullReads: 12, projections: 12, searches: 1 });
});

test('ordinary driving reuses the trip and keeps the pin snapped across origin refreshes', () => {
  const nav = new MeasuredNavigation(block);
  const trip = nav.directions(66, 1348, se, true);
  assert.equal(nav.directions(75, 1348, [...se], true), trip);
  assert.equal(nav.directions(84, 1348, se, true).distance, 162);
  assert.equal(nav.directions(102, 1348, se, true).distance, 144);
  assert.deepEqual(nav.scans, [4, 4, 4, 4], 'three origins and one destination');
  assert.deepEqual(nav.work, { fullSnaps: 4, filters: 0, fullReads: 16, projections: 16, searches: 0 });
});

test('tracking small movements along Bryan keeps both approaches consistent with fresh routes', () => {
  const fresh = new CityNavigation(block);
  for (const start of [[246, 1298], [46, 1298]]) {
    const nav = new MeasuredNavigation(block);
    const original = nav.directions(...start, [145, 1258], true);
    for (const pin of [[145.25, 1258.25], [145.5, 1258.25], [145.75, 1258]]) {
      const trip = nav.directions(...start, pin, true);
      assert.deepEqual(trip, fresh.between(start, pin));
      assert.equal(trip.turns, original.turns, 'the approach and its turns were reused');
      assert.equal(nav.directions(...start, [...pin], true), trip);
    }
    assert.deepEqual(original.street.at(-1), [145, 1258]);
    assert.deepEqual(nav.scans, [4, 4, 1, 1, 1], 'only Bryan needs projecting after the initial snaps');
    assert.deepEqual(nav.work, { fullSnaps: 2, filters: 1, fullReads: 12, projections: 11, searches: 1 });
  }
});

test('crossing the midpoint of Bryan switches the shorter walking route to the other side of the block', () => {
  const nav = new CityNavigation(block, { walking: true });
  const start = [146, 1348], east = [146.125, 1258], west = [145.875, 1258];
  assert.deepEqual(nav.directions(...start, east).street, [start, se, ne, east]);
  assert.deepEqual(nav.directions(...start, west).street, [start, sw, nw, west]);
});
