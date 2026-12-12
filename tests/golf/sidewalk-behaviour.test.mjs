import assert from 'node:assert/strict';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { Peds, pedestrianAnimation } from '../../public/golf/js/peds.js';

const sidewalk = [
  {
    kind: 'sidewalk',
    pts: [
      [0, 50],
      [0, -50],
    ],
  },
];
const world = {
  inBounds: () => true,
  heightAt: () => 240,
  surfaceAt: (x) => (x < -0.78 ? SURFACE.ROAD : x > 1.1 ? SURFACE.BUILDING : SURFACE.PATH),
};
const row = (id, x, z, dir = 1, chat = false) => [
  id,
  x,
  z,
  dir === 1 ? 0 : Math.PI,
  chat ? 1 : 0,
  [0, 0, 0, 0],
  0,
  50 - z,
  dir,
  chat ? 0.5 : 40,
  chat ? 12 : 0,
];
function scene(snapshot, terrain = world, paths = sidewalk) {
  const crowd = new Peds(paths, terrain, { rng: () => 0.4, streetLife: true, max: snapshot.length });
  crowd.applySnapshot(snapshot);
  return crowd;
}
const visitor = { id: 'visitor', onFoot: true, x: 0.4, z: 0, y: 240, heading: Math.PI };
const dist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
function walk(crowd, seconds, players = [], check = () => {}) {
  for (let i = 0; i < Math.round(seconds * 20); i++) {
    crowd.step(0.05, { players });
    check(...crowd.peds);
  }
}

test('joggers overtake, opposing walkers keep right and both return to their own side', () => {
  for (const [a, b] of [
    [row(8, 0.4, 5), row(2, 0.4, 1)],
    [row(2, 0.4, 5), row(3, -0.4, -5, -1)],
  ]) {
    const crowd = scene([a, b]);
    walk(crowd, 8, [], (p, q) => {
      assert.ok(dist(p, q) > 0.72);
      for (const o of [p, q]) assert.equal(world.surfaceAt(o.x), SURFACE.PATH);
    });
    const [p, q] = crowd.peds;
    assert.ok(p.z < q.z - 5);
    assert.ok(Math.abs(p.x - 0.4) < 0.1 && Math.abs(q.x - b[1]) < 0.1);
  }
});

test('a walker notices a visitor, greets once, passes without contact and regains their pace', () => {
  const crowd = scene([row(2, 0.4, 5)]);
  let glance = 0,
    wave = 0,
    raised = false,
    count = 0;
  walk(crowd, 9, [visitor], (p) => {
    assert.ok(dist(p, visitor) > 0.8);
    assert.equal(world.surfaceAt(p.x), SURFACE.PATH);
    glance = Math.max(glance, Math.abs(p.glance));
    wave = Math.max(wave, p.greeting);
    if (!raised && p.greeting > 0.4) count++;
    raised = p.greeting > 0.4;
  });
  assert.equal(count, 1);
  assert.ok(glance > 0.2 && glance <= 0.88 && wave > 0.95);
  const [p] = crowd.peds;
  assert.ok(p.z < -5 && Math.abs(p.x - 0.4) < 0.08);
  assert.equal(p.greeting, 0);
  assert.equal(p.glance, 0);
});

test('a guest can keep attention between host updates without changing the wire state', () => {
  const rows = [row(2, 0.4, 3)];
  const guest = scene(rows);
  const observer = { ...visitor, x: 1.08 };
  for (let i = 0; i < 8; i++) {
    guest.applySnapshot(rows);
    guest.socialStep(0.05, [observer]);
    assert.deepEqual(guest.snapshot(), rows);
  }
  assert.ok(guest.peds[0].glance > 0.2 && guest.peds[0].greeting > 0.9);
  for (const player of [
    { ...observer, y: 250 },
    { ...observer, onFoot: false },
    { ...observer, z: 6 },
  ]) {
    const driver = scene(rows);
    walk(driver, 0.5, [player]);
    assert.equal(driver.peds[0].greeting, 0);
    assert.equal(driver.peds[0].glance, 0);
  }
  const wall = scene(rows, { ...world, buildingAt: () => ({}) });
  wall.socialStep(0.05, [observer]);
  assert.equal(wall.peds[0].glance, 0);
  const behindWall = scene(rows);
  walk(behindWall, 0.5, [{ ...observer, x: 1.3 }]);
  assert.equal(behindWall.peds[0].greeting, 0);
});

test('friends finishing a chat match pace, look at one another and resume side by side after a host transfer', () => {
  const friends = scene([row(1, 0.4, 6, 1, true), row(2, 0.4, 4.55, -1, true)]);
  assert.ok(friends.peds.every((p) => pedestrianAnimation(p).endsWith('chat')));
  walk(friends, 4, [], (p, q) => assert.ok(dist(p, q) > 0.7));
  const rows = friends.snapshot();
  assert.ok(rows.every((r) => r.length === 11));
  const next = scene(rows);
  let turned = false;
  walk(next, 4, [], (p, q) => {
    assert.ok(Math.abs(p.z - q.z) < 0.35);
    assert.ok(Math.abs(p.x - q.x) > 0.85 && Math.abs(p.x - q.x) < 1.12);
    if (Math.abs(p.glance) > 0.3 || Math.abs(q.glance) > 0.3) turned = true;
  });
  assert.ok(turned && next.peds.every((p) => p.z < -3));
});

test('a narrow path leaves a queue on the sidewalk until the obstruction clears', () => {
  const narrow = {
    ...world,
    surfaceAt: (x) => (x < -0.05 ? SURFACE.ROAD : x > 0.52 ? SURFACE.BUILDING : SURFACE.PATH),
  };
  const crowd = scene([row(2, 0.4, 4)], narrow);
  walk(crowd, 3.4, [visitor], (p) => {
    assert.ok(dist(p, visitor) >= 0.8);
    assert.equal(narrow.surfaceAt(p.x), SURFACE.PATH);
  });
  walk(crowd, 4);
  assert.ok(crowd.peds[0].z < -2);
});

test('a person committed to a crossing does not stop to greet or follow a visitor', () => {
  const paths = [{ ...sidewalk[0], kind: 'crossing' }];
  const crowd = scene([row(2, 0.4, 4)], { ...world, surfaceAt: () => SURFACE.ROAD }, paths);
  walk(crowd, 5, [visitor], (p) => {
    assert.equal(p.greeting, 0);
    assert.equal(p.glance, 0);
    assert.ok(p.speed > 1 && p.state === 'walk');
  });
  assert.ok(crowd.peds[0].z < -2);
});

test('a browsing walker turns to a nearby display after handoff, but not to a store across the road', () => {
  const shop = [{ ...sidewalk[0], shop: true }];
  const shops = { ...world, buildingAt: (x) => (Math.abs(x - 2.4) < 0.2 || x < -3 ? {} : null) };
  const walker = row(2, 0.4, 4);
  walker[9] = 0.05;
  const crowd = scene([walker], shops, shop);
  crowd.step(0.05);
  assert.equal(pedestrianAnimation(crowd.peds[0]), 'browse');
  const peer = scene(crowd.snapshot(), shops, shop);
  walk(peer, 0.5);
  assert.ok(Math.abs(peer.peds[0].heading - Math.PI / 2) < 0.01);
  const across = scene([walker], { ...shops, buildingAt: (x) => (x < -3 ? {} : null) }, shop);
  across.step(0.05);
  assert.equal(pedestrianAnimation(across.peds[0]), 'idle');
});

test('guest interpolation can see players without using them to spawn a local crowd', () => {
  const guest = scene([row(2, 0.4, 3)]);
  guest.max = 20;
  for (let i = 0; i < 9; i++) guest.step(0.05, { players: [], observers: [{ ...visitor, x: 1.08 }] });
  assert.equal(guest.peds.length, 1);
  assert.ok(guest.peds[0].glance > 0.2 && guest.peds[0].greeting > 0.9);
});
