// The September 11 recreation attached to the World Trade Center replica.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WTC, WTC_NORTH, WTC_SOUTH, WTC_HEIGHTS } from '../../public/golf/js/local-wtc.js';
import { ATTACK_TIMES, IMPACT, RANDOM_TRIGGER, randomTriggerDelay, flightPose, airlinerModel, eventProps, September11 } from '../../public/golf/js/local-911.js';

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
