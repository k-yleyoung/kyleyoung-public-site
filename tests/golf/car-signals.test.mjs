import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildLanes, Traffic } from '../../public/golf/js/traffic.js';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { VehicleViews, vehicleGeometry } from '../../public/golf/js/vehicles-view.js';
import {
  trafficSignalSide, signalLit, signalMounts, pathBend, SIGNAL_ANNOUNCE, SIGNAL_PERIOD,
} from '../../public/golf/js/car-signals.js';
import { seeded } from './drive-helpers.mjs';

const road = (over) => ({
  id: 1, name: 'Main', kind: 'tertiary', lanes: 2, width: 7.5, speed: 13.4, oneway: false, turnLane: false, ...over,
});
// T junction: Main runs north (-z) through the origin, Side runs east (+x) from it to the world edge.
const T_ROADS = [
  road({ id: 1, pts: [[0, 100], [0, 0]], a: -1, b: 0 }),
  road({ id: 1, pts: [[0, 0], [0, -100]], a: 0, b: -1 }),
  road({ id: 2, name: 'Side', kind: 'residential', width: 7, speed: 11.2, pts: [[0, 0], [100, 0]], a: 0, b: -1 }),
];
const BOX = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };

function junction(maxCars = 0) {
  const lanes = buildLanes(T_ROADS, [[0, 0]], BOX);
  const traffic = new Traffic(lanes, { rng: seeded(7), maxCars });
  const conn = (fromSeg, fromDir, toSeg) => traffic._conns.find(c =>
    lanes[c.fromLane].segment === fromSeg && lanes[c.fromLane].dir === fromDir && lanes[c.toLane].segment === toSeg);
  const car = (c, s, onConn = false) => {
    const from = traffic._paths[c.fromLane], to = traffic._paths[c.toLane];
    return onConn ? { _route: [c, to], _s: s, via: c.conn } : { _route: [from, c, to], _s: s, via: null };
  };
  return { lanes, traffic, conn, car };
}

test('northbound right onto Side and southbound left onto Side announce the correct side ahead of the junction', () => {
  const { traffic, conn, car } = junction();
  const right = conn(0, 1, 2), left = conn(1, -1, 2);
  assert.ok(right && left, 'both turns exist');
  const len = traffic._paths[right.fromLane].length;
  assert.equal(trafficSignalSide(car(right, len - 10), traffic), 1);
  assert.equal(trafficSignalSide(car(left, traffic._paths[left.fromLane].length - 10), traffic), -1);
  // Too far out: dark until within the announce distance.
  assert.equal(trafficSignalSide(car(right, len - SIGNAL_ANNOUNCE - 5), traffic), 0);
  assert.equal(trafficSignalSide(car(right, Math.max(0, len - SIGNAL_ANNOUNCE + 2)), traffic), 1);
});

test('signals hold through the curve and self-cancel as the car straightens', () => {
  const { conn, car, traffic } = junction();
  const right = conn(0, 1, 2);
  assert.equal(trafficSignalSide(car(right, 0.2, true), traffic), 1);
  assert.equal(trafficSignalSide(car(right, right.length * 0.4, true), traffic), 1);
  assert.equal(trafficSignalSide(car(right, right.length, true), traffic), 0);
  // Without a plan, the curve in progress still tells the side.
  assert.equal(trafficSignalSide({ via: right.conn }, traffic), 1);
});

test('straight-on traffic, plain lanes, missing cars and wrecks', () => {
  const { lanes, traffic } = junction();
  const north = lanes.find(l => l.segment === 0 && l.dir === 1);
  const onward = lanes.find(l => l.segment === 1 && l.dir === 1);
  const link = traffic._links.get(north.id * 100000 + onward.id);
  const route = link ? [traffic._paths[north.id], link, traffic._paths[onward.id]] : [traffic._paths[north.id], traffic._paths[onward.id]];
  assert.equal(trafficSignalSide({ _route: route, _s: traffic._paths[north.id].length - 5 }, traffic), 0);
  assert.equal(trafficSignalSide({ _route: [traffic._paths[north.id]], _s: 3 }, traffic), 0);
  assert.equal(trafficSignalSide(null, traffic), 0);
  assert.equal(trafficSignalSide({ wrecked: true }, traffic), 2);
});

test('U-turn bends keep their side and a gentle road bend is not a turn', () => {
  const uLeft = [[0, 0], [0, -4], [-1, -6], [-3, -7], [-5, -6], [-6, -4], [-6, 0]];
  assert.ok(pathBend(uLeft) < -2.8);
  assert.equal(trafficSignalSide({ via: { pts: uLeft } }), -1);
  assert.equal(trafficSignalSide({ via: { pts: [[0, 0], [0.3, -5], [1, -10]] } }), 0);
});

test('live traffic signals deterministically, never mutates cars, and only toward a planned turn', () => {
  const run = () => {
    const { traffic } = junction(8);
    const log = [];
    for (let i = 0; i < 600; i++) {
      traffic.step(0.05);
      const before = JSON.stringify(traffic.snapshot());
      for (const c of traffic.cars) {
        const side = trafficSignalSide(c, traffic);
        if (side === 1 || side === -1) {
          const turn = c._route.find(p => !(p.lane >= 0));
          assert.ok(turn, 'signalling car has a junction turn planned');
          assert.equal(Math.sign(pathBend(turn.pts)), side);
        }
        log.push(side);
      }
      assert.equal(JSON.stringify(traffic.snapshot()), before);
    }
    return log;
  };
  const a = run();
  assert.deepEqual(a, run());
  assert.ok(a.includes(1) || a.includes(-1), 'some car signalled');
  assert.ok(a.filter(s => s === 0).length > a.length / 3, 'straight traffic stays dark');
});

test('lamp mounts sit on the rendered corners of every road model', () => {
  for (const kind of ['car', 'suv', 'pickup', 'police', 'truck', 'rally', 'cart']) {
    const g = vehicleGeometry(kind, VEHICLES);
    g.computeBoundingBox();
    const b = g.boundingBox;
    const m = signalMounts(g.attributes.position.array);
    assert.ok(m, kind);
    for (const [ends, sign] of [[m.front, -1], [m.rear, 1]]) {
      assert.ok(ends[0][0] < 0 && ends[1][0] > 0, `${kind} left/right`);
      assert.equal(ends[0][0], -ends[1][0]);
      for (const p of ends) {
        assert.ok(p[1] > b.min.y && p[1] < b.max.y, `${kind} height`);
        const z = sign < 0 ? b.min.z : b.max.z;
        assert.ok(Math.abs(p[2] - z) < 0.45 * (b.max.z - b.min.z), `${kind} near its end`);
        assert.ok(sign < 0 ? p[2] < 0 : p[2] > 0);
      }
    }
  }
  assert.equal(signalMounts(new Float32Array(6)), null);
});

test('flash is shared, deliberate and well-defined', () => {
  assert.equal(signalLit(0.1), true);
  assert.equal(signalLit(SIGNAL_PERIOD * 0.8), false);
  assert.equal(signalLit(10 * SIGNAL_PERIOD + 0.1), true);
  assert.equal(signalLit(NaN), false);
  assert.ok(SIGNAL_PERIOD >= 0.5 && SIGNAL_PERIOD <= 1);
});

test('renderer draws amber lamps only for signalling vehicles, on lit frames, within its shared batch', () => {
  const views = new VehicleViews(VEHICLES, { max: 40 });
  assert.equal(views.signals.material, views.glow.material);
  assert.equal(views.signals.geometry, views.glow.geometry);
  const frame = (t, cars) => { views.begin({ x: 0, y: 1, z: 0 }); for (const c of cars) views.add(c); views.end(t); return views.signals.count; };
  const base = { kind: 'car', x: 0, y: 0, z: 0, heading: 0 };
  assert.equal(frame(0.1, [{ ...base, id: 1 }, { ...base, id: 2, kind: 'police', siren: true }]), 0);
  assert.equal(frame(0.1, [{ ...base, id: 1, signal: 1 }]), 2);
  assert.equal(frame(0.1, [{ ...base, id: 1, signal: 2, wrecked: true }]), 4);
  assert.equal(frame(SIGNAL_PERIOD * 0.8, [{ ...base, id: 1, signal: 2 }]), 0);
  assert.equal(frame(0.1, [{ ...base, id: 1, signal: 7 }]), 0);
  // Left lamps sit on the left (-x) of a car facing -z.
  frame(0.1, [{ ...base, id: 1, signal: -1 }]);
  const m = new THREE.Matrix4(), p = new THREE.Vector3();
  for (let i = 0; i < 2; i++) assert.ok(p.setFromMatrixPosition((views.signals.getMatrixAt(i, m), m)).x < 0);
  // Bounded: many hazard cars never overflow the batch.
  const many = Array.from({ length: 40 }, (_, i) => ({ ...base, id: 100 + i, x: i * 6, signal: 2 }));
  const n = frame(0.1, many);
  assert.ok(n > 0 && n <= views.signals.instanceMatrix.count);
  views.dispose();
});
