// Local-only September 11 recreation attached to the World Trade Center replica.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WTC, WTC_NORTH, WTC_SOUTH, WTC_HEIGHTS } from '../../public/golf/js/local-wtc.js';
import { ATTACK_TIMES, IMPACT, RANDOM_TRIGGER, randomTriggerDelay, flightPose, airlinerModel } from '../../public/golf/js/local-911.js';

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
