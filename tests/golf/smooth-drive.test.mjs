// Driving across town without hitches: what a drive needs is made ahead of it, in slices, or kept from the last time.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Radar, drawWorldMap } from '../../public/golf/js/roam-map.js';
import { RoomPrograms } from '../../public/golf/js/interior-warmup.js';
import { ParkedFleet } from '../../public/golf/js/parked-streets.js';
import { KINGDOM_ID } from '../../public/golf/js/kingdom-interior.js';
import { newVehicle } from '../../public/golf/js/vehicle.js';

/** Canvases of the map's squares (514 pixels a side) are counted, with the drawing calls on them. */
function pens() {
  const made = { squares: 0, strokes: 0 };
  const canvas = (width, height) => {
    const c = { width, height }, square = width === 514;
    let m = [1, 0, 0, 1, 0, 0];
    const own = { canvas: c, measureText: (t) => ({ width: t.length * 6 }), setTransform: (...t) => { m = t; }, translate: (x, y) => { m = [m[0], m[1], m[2], m[3], m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; },
      getTransform: () => ({ a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }), stroke: () => { if (square) made.strokes++; } };
    const g = new Proxy(own, { get: (o, k) => k in o ? o[k] : () => {}, set: (o, k, v) => { o[k] = v; return true; } });
    if (square) made.squares++;
    c.getContext = () => g;
    return c;
  };
  return { made, canvas };
}
/** Idle callbacks that the test runs itself, each with the time it is given. */
async function withIdle(run) {
  const before = globalThis.requestIdleCallback, waiting = [];
  globalThis.requestIdleCallback = (job) => waiting.push(job);
  try { await run((ms = 50) => { const end = performance.now() + ms, job = waiting.shift(); job?.({ didTimeout: false, timeRemaining: () => Math.max(0, end - performance.now()) }); return !!job; }); }
  finally { globalThis.requestIdleCallback = before; }
}
const city = { bounds: { minX: -3000, minZ: -3000, maxX: 3000, maxZ: 3000 }, places: [], features: {}, buildings: [],
  roads: Array.from({ length: 4000 }, (_, i) => ({ kind: 'residential', width: 8, pts: [[-2900 + i % 50 * 110, -2900 + Math.floor(i / 50) * 70], [-2820 + i % 50 * 110, -2900 + Math.floor(i / 50) * 70]] })) };

test('the radar\'s next piece of map is painted before the car gets there, not in the frame that needs it', () => withIdle(async (idle) => {
  const { made, canvas } = pens(), map = drawWorldMap(city, null, canvas);
  let now = 0;
  const radar = new Radar(map, city.bounds, { makeCanvas: canvas, makePath: () => ({ moveTo() {}, lineTo() {} }), now: () => now });
  const screen = canvas(1, 1);
  let late = 0, speed = 0;
  for (let i = 0, x = -2000, z = 0; i < 1200; i++) { // two minutes: away from a stop to 55 mph, a corner half way, to a stop again
    speed = i < 1100 ? Math.min(24.6, speed + .5) : Math.max(0, speed - .8);
    if (i < 600) x += speed / 10; else z += speed / 10;
    now += 100;
    const before = made.strokes;
    radar.draw(screen, [], [], x, z, 0, 0, Math.min(420, 170 + speed * 6), null, null, undefined, [232, 148]);
    if (i > 0 && made.strokes > before) late++;
    for (let k = 0; k < 6; k++) idle(3);
  }
  assert.ok(radar.drawn.tiles > 8, `${radar.drawn.tiles} tiles`);
  assert.equal(late, 0, 'ticks that had to paint streets themselves');
}));

test('a square of the map is painted a little at a time while the game has little time to spare, and comes out the same', () => withIdle(async (idle) => {
  const whole = pens(), all = drawWorldMap(city, null, whole.canvas);
  all._square(.25, 0, 0);
  const { made, canvas } = pens(), map = drawWorldMap(city, null, canvas);
  map.next = [[.25, 0, 0]];
  map._ahead();
  let turns = 0;
  while (turns < 500 && idle(0)) turns++;
  assert.ok(turns > 5, `${turns} slices`);
  assert.equal(made.strokes, whole.made.strokes);
  assert.equal(made.squares, 1);
  // Asked for half way, it is finished instead of begun again.
  const half = pens(), again = drawWorldMap(city, null, half.canvas);
  again.next = [[.25, 0, 0]];
  again._ahead(); idle(0); idle(0);
  again._square(.25, 0, 0);
  assert.deepEqual([half.made.squares, half.made.strokes], [1, whole.made.strokes]);
}));

test('driving past a cafe makes no shader programs; slowing down for it or walking up does', () => {
  const rooms = new RoomPrograms({ extensions: { get: () => ({}) } }, new THREE.Scene(), null), begun = [];
  rooms.made = (name) => name === 'common';
  rooms.done = () => true;
  rooms.make = (name) => { begun.push(name); rooms.sets[name] = { waiting: new Set() }; return true; };
  const cafe = [{ b: { id: KINGDOM_ID }, x: 0, z: 0 }];
  for (let i = 0; i < 90; i++) rooms.near(-40 + i, 0, cafe, 15); // 34 mph
  for (let i = 0; i < 90; i++) rooms.near(-40 + i, 0, cafe, -15);
  assert.deepEqual(begun, []);
  for (let i = 0; i < 20; i++) rooms.near(30, 0, cafe, 6); // braking for the kerb
  assert.equal(begun[0], 'few');
  begun.length = 0; rooms.sets = {}; rooms.making = null;
  for (let i = 0; i < 20; i++) rooms.near(30, 0, cafe); // on foot
  assert.equal(begun[0], 'few');
});

test('a parked car keeps its place in the batches from one block to the next', () => {
  let asked = 0;
  const world = { heightAt: (x) => { asked++; return x / 100; }, course: null };
  const cars = Array.from({ length: 200 }, (_, i) => newVehicle('car', [i * 4 - 400, 200], 1, { id: `park:${i + 1}`, colour: 0x204060 }));
  const fleet = () => { const vehicles = new Map(); return new ParkedFleet({ world, vehicles, scene: new THREE.Scene(), addVehicle: (v) => vehicles.set(v.id, v) }, cars.map((c) => ({ ...c }))); };
  const f = fleet();
  f.update(0, 0);
  const first = asked, was = new Set(f.near.map((c) => c.id));
  asked = 0;
  f.update(40, 0);
  const fresh = f.near.filter((c) => !was.has(c.id)).length;
  assert.ok(first > 100 && f.near.length > 100);
  assert.ok(asked <= fresh + 2, `${asked} heights read for ${fresh} new cars`);
  // The same list as a fleet that comes there first.
  const g = fleet();
  g.update(40, 0);
  const plain = (c) => ({ ...c, colour: c.colour.getHex() });
  assert.deepEqual(f.near.map(plain), g.near.map(plain));
});
