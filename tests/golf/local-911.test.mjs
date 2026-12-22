// The September 11 recreation attached to the World Trade Center replica.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WTC, WTC_NORTH, WTC_SOUTH, WTC_HEIGHTS } from '../../public/golf/js/local-wtc.js';
import { ATTACK_TIMES, IMPACT, RANDOM_TRIGGER, randomTriggerDelay, flightPose, airlinerModel, eventProps, September11,
  SHARED_TURN, sharedStart, latestShowing } from '../../public/golf/js/local-911.js';

test('both flights end at their tower impact floors', () => {
  const base = 100;
  const north = flightPose('north', 1, base);
  assert.ok(Math.abs(north.x - WTC_NORTH[0]) < 1e-6);
  assert.ok(Math.abs(north.y - (base + IMPACT.north.height)) < 1e-6);
  assert.ok(Math.abs(north.z - WTC_NORTH[1]) < 1e-6);
  const south = flightPose('south', 1, base);
  assert.ok(Math.abs(south.x - WTC_SOUTH[0]) < 1e-6);
  assert.ok(Math.abs(south.y - (base + IMPACT.south.height)) < 1e-6);
  assert.ok(Math.abs(south.z - WTC_SOUTH[1]) < 1e-6);
  assert.ok(IMPACT.north.height < WTC_HEIGHTS.north && IMPACT.south.height < WTC_HEIGHTS.south);
  assert.ok(IMPACT.north.height > IMPACT.south.height);
  assert.ok(flightPose('south', 0.5, base).bank > 0.2);
});

test('attack timeline is compressed but ordered', () => {
  const T = ATTACK_TIMES;
  assert.ok(T.flight1 < T.impact1 && T.impact1 < T.impact2);
  assert.ok(T.impact2 < T.southCollapse && T.southCollapse < T.northCollapse && T.northCollapse < T.end);
  assert.ok(T.flight2 < T.impact2);
});

test('the event starts on a bounded random timer, with replays spaced out', () => {
  const { firstMin, firstMax, replayMin, replayMax } = RANDOM_TRIGGER;
  assert.ok(firstMin > 0 && firstMin < firstMax);
  assert.ok(replayMin > firstMax && replayMin < replayMax);
  assert.equal(randomTriggerDelay(() => 0), firstMin);
  assert.equal(randomTriggerDelay(() => 1), firstMax);
  assert.ok(Math.abs(randomTriggerDelay(() => 0.5) - (firstMin + firstMax) / 2) < 1e-9);
  assert.equal(randomTriggerDelay(() => 0, { replay: true }), replayMin);
  assert.equal(randomTriggerDelay(() => 1, { replay: true }), replayMax);
  for (let i = 0; i < 200; i++) {
    const delay = randomTriggerDelay();
    assert.ok(delay >= firstMin && delay < firstMax, String(delay));
    const replay = randomTriggerDelay(Math.random, { replay: true });
    assert.ok(replay >= replayMin && replay < replayMax, String(replay));
  }
});

test('the two airliners are distinct multi-part widebody models', () => {
  const a = airlinerModel({ fuselage: 0xd7dce3, stripe: 0x1e4a9a });
  const b = airlinerModel({ fuselage: 0xf0f3f6, stripe: 0x24579e });
  assert.ok(a instanceof THREE.Group && b instanceof THREE.Group);
  assert.ok(a.children.length > 20 && b.children.length > 20);
  assert.notEqual(a, b);
});

test('showings reuse the same meshes, so memory does not grow and nothing new is compiled in play', () => {
  const keep = { document: globalThis.document, listen: globalThis.addEventListener, interval: globalThis.setInterval };
  globalThis.document = { createElement: () => ({ style: {}, set textContent(v) { this.text = v; } }), body: { append() {} } };
  globalThis.addEventListener = () => {}; globalThis.setInterval = () => 0;
  try {
    const scene = new THREE.Scene(), model = new THREE.Group(); scene.add(model);
    model.userData.towers = { north: new THREE.Group(), south: new THREE.Group() };
    model.add(model.userData.towers.north, model.userData.towers.south);
    const event = new September11({ scene, world: { wtcFloor: 230 } }, { model });
    const drawn = () => { const set = new Set(); scene.traverse((o) => { if (o.isMesh) { set.add(o); set.add(o.geometry); set.add(o.material); } }); return set; };
    const before = drawn();
    let shown = 0;
    for (let showing = 0; showing < 3; showing++) {
      event.start();
      for (let t = 0; t < ATTACK_TIMES.end + 1; t += 0.2) { event.frame(0.2); if (event.props.damage.north[0].visible) shown++; }
      assert.equal(event.active, false);
    }
    assert.ok(shown > 100, 'the damage shows');
    const after = drawn();
    assert.equal(after.size, before.size);
    for (const x of after) assert.ok(before.has(x));
    event.reset();
    scene.traverse((o) => { if (o.isMesh) for (let p = o; p; p = p.parent) if (!p.visible) return; if (o.isMesh) assert.fail('something still shows after a reset'); });
  } finally { Object.assign(globalThis, { document: keep.document, addEventListener: keep.listen, setInterval: keep.interval }); }
});

test('the event makes its props hidden', () => {
  const { group, fireballs, debris } = eventProps();
  assert.ok(group.children.every((o) => !o.visible));
  assert.equal(fireballs.length, 14); assert.equal(debris.length, 48);
});

test('the city’s showings have fixed places on its clock, as far apart as they are offline', () => {
  const gaps = [];
  for (let n = 0; n < 2000; n++) {
    const start = sharedStart(n), gap = sharedStart(n + 1) - start - ATTACK_TIMES.end;
    assert.ok(start >= n * SHARED_TURN && start + ATTACK_TIMES.end < (n + 1) * SHARED_TURN);
    assert.ok(gap >= RANDOM_TRIGGER.replayMin && gap <= RANDOM_TRIGGER.replayMax, String(gap));
    gaps.push(gap);
    assert.equal(latestShowing(start), start);
    assert.equal(latestShowing(start + ATTACK_TIMES.end + 90), start);
    if (n) assert.equal(latestShowing(start - 0.01), sharedStart(n - 1));
  }
  assert.ok(Math.min(...gaps) < 115 && Math.max(...gaps) > 205, 'they vary');
  assert.equal(latestShowing(0), -1, 'a new city has not had one');
});

/** A player's game with the event in it, as much as it touches. */
function game(t, city) {
  const keep = { document: globalThis.document, addEventListener: globalThis.addEventListener, setInterval: globalThis.setInterval };
  const keys = [];
  globalThis.document = { createElement: () => ({ style: {} }), body: { append() {} } };
  globalThis.addEventListener = (type, fn) => keys.push(fn); globalThis.setInterval = () => 0;
  const scene = new THREE.Scene(), model = new THREE.Group(); scene.add(model);
  model.userData.towers = { north: new THREE.Group(), south: new THREE.Group() };
  const roam = { scene, world: { wtcFloor: 230 }, systems: { traffic: city }, net: { online: true, isHost: false, lastEntAt: 1 } };
  const event = new September11(roam, { model });
  Object.assign(globalThis, keep);
  let now = 0;
  event.clock = () => now;
  event.nextAt = 30;
  const play = (seconds, rate = 1) => { for (let n = 0; n < seconds * 10; n++) { now += 0.1; event.tick(); event.frame(0.1 * rate); } };
  return { event, roam, play, towers: model.userData.towers, press: () => { for (const f of keys) f({ code: 'Digit9', preventDefault() {}, target: null }); } };
}

test('players of one city see the same showing at the same moment, however late they come', (t) => {
  const first = sharedStart(3), city = { time: first - 5 };
  const a = game(t, city);
  a.event.from = sharedStart(2); // here since before
  const both = (games, seconds) => { for (let n = 0; n < seconds * 10; n++) { city.time += 0.1; for (const g of games) g.play(0.1); } };
  both([a], 4);
  assert.equal(a.event.active, false, 'its own timer does not start one');
  both([a], 26);
  assert.ok(a.event.active && a.event.shared && Math.abs(a.event.elapsed - 25) < 0.3, String(a.event.elapsed));
  const b = game(t, city);
  both([a, b], 1);
  assert.ok(Math.abs(b.event.elapsed - a.event.elapsed) < 0.3);
  assert.equal(b.event.fireballs.length, 0, 'no blast for what happened before');
  assert.ok(b.event.impacted.north && b.event.burning.south && b.event.props.damage.south[0].visible);
  both([a, b], 45);
  assert.ok(!a.event.active && !b.event.active);
  const c = game(t, city);
  both([a, b, c], 3);
  for (const g of [a, b, c]) assert.deepEqual([g.event.active, g.towers.north.scale.y.toFixed(2), g.towers.south.scale.y.toFixed(2)], [false, '0.26', '0.26'], 'the same after it, for a newcomer too');
  city.time = sharedStart(4) + 1;
  both([a, b, c], 1);
  for (const g of [a, b, c]) assert.ok(g.event.active && g.towers.north.scale.y === 1 && Math.abs(g.event.elapsed - 2) < 0.3);
});

test('a slow browser catches up with the city, and one that drops out goes back to its own timer', (t) => {
  const city = { time: sharedStart(1) + 1 }, g = game(t, city);
  for (let n = 0; n < 100; n++) { city.time += 0.1; g.play(0.1, 0.8); } // its frames count for less than they should
  assert.ok(Math.abs(g.event.elapsed - 11) < 1, String(g.event.elapsed));
  city.time += 20; // asleep in the background
  g.play(0.1);
  assert.ok(Math.abs(g.event.elapsed - 31) < 0.5);
  g.roam.net.online = false;
  g.play(45);
  assert.equal(g.event.active, false, 'it ends without the city');
  assert.equal(g.event.cityTime(), null);
  assert.ok(g.event.nextAt > g.event.clock() + 50, 'the next one is on its own timer');
});

test('9 still plays it for one player between the city’s showings, and not during one', (t) => {
  const city = { time: sharedStart(1) + ATTACK_TIMES.end + 5 }, g = game(t, city);
  g.play(1);
  g.press();
  g.play(3);
  assert.ok(g.event.active && !g.event.shared && g.event.elapsed < 4);
  city.time = sharedStart(2) + 10;
  g.play(0.2);
  assert.ok(g.event.shared && g.event.elapsed > 9, 'the city’s takes over');
  g.press();
  g.play(0.2);
  assert.ok(g.event.elapsed > 9);
});
