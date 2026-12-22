import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { Peds, buildWalkways, pedestrianLook, pedestrianAnimation, LOOK_SIZES } from '../../public/golf/js/peds.js';
import { SidewalkObstacles } from '../../public/golf/js/sidewalk-life.js';
import { People } from '../../public/golf/js/people.js';
import { Traffic, buildLanes } from '../../public/golf/js/traffic.js';
import { StreetAudio } from '../../public/golf/js/street-audio.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async (path) => new Response(await readFile(new URL(path))));
const paths = buildWalkways(world.course, world);
const square = { id: 'visitor', x: 136.4, z: 1714, heading: 0 };
const store = { ...square, x: -18, z: 3586, heading: -2.03 };
const seeded = () => {
  let seed = 1717;
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
};
const createCrowd = (max = 30) => new Peds(paths, world, { rng: seeded(), max, streetLife: true });
const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);

test('Washington and the Supercenter feel occupied on arrival, without spawning inside visitors or parked cars', () => {
  assert.ok(paths.filter((path) => path.shop).length >= 8);
  const crowd = createCrowd();
  for (const focus of [square, store]) {
    const car = { x: focus === square ? 136.9 : -40, z: focus.z + 14, heading: 0, width: 2, length: 5 };
    const parked = new Map([[1, car]]);
    crowd.step(0.033, { players: [focus], parked });
    const near = crowd.peds.filter((p) => distance(p, focus) < 55);
    assert.ok(near.length >= 6);
    assert.ok(near.every((p) => distance(p, focus) >= 6 && !world.buildingAt(p.x, p.z) && !crowd._ww[p._w].crossing));
    for (let i = 0; i < 120; i++) {
      assert.ok(crowd.peds.every((p) => !crowd._parking.overlaps(p.x, p.z)));
      crowd.step(1 / 30, { players: [focus], parked });
    }
    assert.ok(crowd.peds.length <= 30);
  }
});

test('a restock respects both viewing directions and low crowd limits', () => {
  const crowd = createCrowd(8);
  const players = [square, { ...square, id: 'friend', x: square.x + 1, heading: Math.PI }];
  crowd.step(0.033, { players });
  assert.ok(crowd.peds.length <= 8);
  crowd.peds.length = 0;
  crowd.step(0.6, { players });
  assert.ok(crowd.peds.length <= 8);
  for (const p of crowd.peds.filter((p) => distance(p, square) < 55)) {
    for (const pl of players) assert.ok(distance(p, pl) > 15 && Math.abs(p.z - pl.z) < 0.16 * distance(p, pl));
  }
});

test('shoppers and conversation partners keep their poses, appearance and compact network payload on handoff', () => {
  const crowd = createCrowd();
  crowd.step(0.033, { players: [store] });
  const poses = crowd.peds.map(pedestrianAnimation);
  assert.ok(poses.filter((a) => a.endsWith('chat')).length >= 2);
  assert.ok(poses.some((a) => a.startsWith('carry-')));
  const saved = crowd.snapshot();
  for (const row of saved) {
    assert.equal(row.length, 11);
    assert.ok(row[5].every((n, i) => n >= 0 && n < LOOK_SIZES[i]));
  }
  const peer = createCrowd();
  peer.applySnapshot(saved);
  assert.deepEqual(peer.peds.map(pedestrianAnimation), poses);
  assert.deepEqual(peer.peds.map(pedestrianLook), crowd.peds.map(pedestrianLook));
  const people = new People(32);
  try {
    people.begin();
    for (const p of peer.peds) people.add({ ...p, t: 1, anim: pedestrianAnimation(p), look: pedestrianLook(p) });
    people.end();
    assert.equal(people.parts.bag.count, poses.filter((a) => a.startsWith('carry-')).length);
    assert.ok(people.parts.bag.instanceMatrix.array.every(Number.isFinite));
    people.begin();
    people.end();
    assert.equal(people.parts.bag.count, 0);
  } finally {
    people.dispose();
  }
});

test('a stationary vehicle across the grid boundary blocks the long axis until driven away', () => {
  const index = new SidewalkObstacles();
  const car = { x: 11, z: 11, heading: Math.PI / 2, width: 2, length: 6 };
  const parked = new Map([[1, car]]);
  index.update(parked, 0);
  assert.ok(index.overlaps(14, 11));
  assert.ok(!index.overlaps(11, 13));
  car.driver = 'driver';
  index.update(parked, 0.51);
  assert.ok(!index.overlaps(14, 11));
});

test('nearby traffic enters with clearance, then follows ordinary off-camera rules', () => {
  const { roads, junctions, bounds } = world.course;
  const traffic = new Traffic(buildLanes(roads, junctions, bounds), { rng: seeded(), maxCars: 14, streetLife: true });
  traffic.step(0.033, 0, [square]);
  const near = traffic.cars.filter((p) => distance(p, square) < 116);
  assert.ok(near.length && near.length <= 4);
  assert.ok(near.every((p) => distance(p, square) > 37));
  for (let i = 0; i < 150; i++) traffic.step(1 / 30, 0, [square]);
  assert.ok(traffic.cars.length <= 14);
});

test('a bounded set of stereo footsteps follows actual stride distance, drops discontinuities and mutes in a cabin', () => {
  const pans = [];
  let calls = 0,
    buffers = 0;
  const ctx = {
    state: 'running',
    sampleRate: 8000,
    currentTime: 0,
    createBuffer: (_, n) => {
      buffers++;
      return { getChannelData: () => new Float32Array(n) };
    },
    createGain: () => ({
      gain: { value: 0, setTargetAtTime() {} },
      connect(o) {
        return o;
      },
    }),
    createStereoPanner: () => ({
      pan: { value: 0 },
      connect(o) {
        pans.push(this.pan.value);
        return o;
      },
    }),
    createBufferSource: () => ({
      playbackRate: { value: 1 },
      connect(o) {
        return o;
      },
      start() {
        calls++;
      },
    }),
  };
  const mix = new StreetAudio(ctx, {});
  const walkers = [-1, 2, 3, 4, 5].map((x, id) => ({ id, x, state: 'walk', z: 1, speed: 1.45 }));
  const listener = { x: 0, y: 1, z: 0, groundY: 0, yaw: 0, walkers };
  const advance = (d) => {
    ctx.currentTime += 0.1;
    walkers.forEach((p) => (p.z += d));
    mix.update(listener);
  };
  advance(0);
  advance(0.8);
  assert.equal(calls, 3);
  assert.equal(buffers, 1);
  assert.ok(pans[0] < 0 && pans[1] > 0);
  advance(0);
  advance(2.2);
  assert.equal(calls, 3);
  listener.cabin = true;
  advance(0.8);
  assert.equal(mix.strides.size, 0);
  assert.equal(calls, 3);
  mix.update(null);
});

test('every walkway is the same whether its ground is looked over in stretches or asked at each half metre', () => {
  // A stand-in for the ground has no raster to look over, so each sample is asked by itself.
  const asked = Object.create(world, { surfaceAt: { value: (x, z) => world.surfaceAt(x, z) } });
  assert.ok(paths.length > 5000);
  assert.equal(JSON.stringify(buildWalkways(world.course, asked)), JSON.stringify(paths));
});
