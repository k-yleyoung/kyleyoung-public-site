import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { People } from '../../public/golf/js/people.js';
import { advanceGait, ANKLE_Y, gaitState, HIP_X, gaitFoot } from '../../public/golf/js/person-gait.js';

const close = (actual, expected, tolerance = 1e-6) =>
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} should be within ${tolerance} of ${expected}`);

test('a stride follows displacement independent of the session clock or render frequency', () => {
  const run = (start, hz) => {
    const gait = gaitState(0, 0, 0, start);
    for (let i = 1; i <= 3 * hz; i++) {
      const t = i / hz;
      advanceGait(gait, 0, 0, -1.9 * t, 0, start + t, 1);
    }
    return gait;
  };
  const reference = run(0, 60);
  for (const gait of [run(6000, 60), run(6000, 30), run(6000, 144)]) {
    close(gait.phase, reference.phase);
    close(gait.weight, 1);
  }

  const before = reference.phase;
  advanceGait(reference, 0, 0, -5.76, 0, 3 + 1 / 60, 1);
  assert.ok((reference.phase - before + 1) % 1 < 0.05, 'acceleration can advance a stride without rephasing it');
  advanceGait(reference, 800, 2, 640, 0, 3 + 2 / 60, 1);
  assert.deepEqual(reference, gaitState(800, 2, 640, 3 + 2 / 60), 'a teleport does not trigger a step');
});

test('stance feet stay planted as the rendered character advances across a grade', () => {
  const people = new People(10);
  const angle = Math.PI / 3;
  const floorAt = (x, z) => 7 + x * 0.11 - z * 0.06;
  const shoe = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  let planted = null;
  let samples = 0;
  let sawSwing = false;
  for (let i = 0; i <= 360; i++) {
    const t = i / 120;
    const x = t * 1.9 * Math.sin(angle);
    const z = -t * 1.9 * Math.cos(angle);
    people.begin(t);
    people.add({ id: 'player', x, z, y: floorAt(x, z), heading: angle, anim: 'walk', floorAt, look: [2, 5, 1, 3] });
    people.end();
    if (t < 1.5) continue;
    people.parts.shoe.getMatrixAt(0, shoe);
    pos.setFromMatrixPosition(shoe);
    const gait = people.gaits.get('player');
    if (gait.phase < 0.61) {
      const scale = Math.hypot(...shoe.elements.slice(0, 3));
      close(pos.y, floorAt(pos.x, pos.z) + ANKLE_Y * scale, 2e-5);
      if (planted) {
        close(pos.x, planted.x, 1e-5);
        close(pos.z, planted.z, 1e-5);
        samples++;
      }
      planted = pos.clone();
    } else {
      planted = null;
      sawSwing ||= pos.y - floorAt(pos.x, pos.z) > ANKLE_Y + 0.06;
    }
  }
  assert.ok(samples > 80);
  assert.ok(sawSwing);
  people.dispose();
});

test('side travel stays clear of the opposite hip and unused people buffers are skipped', () => {
  const gait = gaitState(0, 0, 0, 0);
  for (let i = 1; i <= 90; i++) advanceGait(gait, i * 0.03, 0, 0, 0, i / 60, 1);
  const left = {}, right = {};
  gaitFoot(left, gait, 0, 0, 1);
  gaitFoot(right, gait, 1, 0, 1);
  assert.ok(right.x + HIP_X - (left.x - HIP_X) >= 0.078);
  close(left.forward, 0);
  close(right.forward, 0);

  const people = new People(64);
  people.begin(1);
  people.add({ id: 'test', x: 0, y: 0, z: 0, heading: 0, anim: 'walk' });
  people.end();
  for (const mesh of Object.values(people.parts)) {
    if (mesh.count > 0) {
      assert.deepEqual(mesh.instanceMatrix.updateRanges, [{ start: 0, count: mesh.count * 16 }]);
      if (mesh !== people.parts.shoe) {
        assert.deepEqual(mesh.instanceColor.updateRanges, [{ start: 0, count: mesh.count * 3 }]);
      }
    } else {
      assert.equal(mesh.instanceMatrix.version, 0);
      assert.equal(mesh.instanceColor.version, 0);
    }
  }
  people.begin(5);
  assert.equal(people.gaits.size, 0);
  people.dispose();
});

test('feet take turns landing and one paused render cannot replay a step', () => {
  const footsteps = speed => {
    const gait = gaitState(0, 0, 0, 0);
    const contacts = [];
    for (let i = 1; i <= 180; i++) {
      const time = i / 60;
      advanceGait(gait, 0, 0, -speed * time, 0, time, 1);
      if (time <= 0.8 || gait.footfall < 0) continue;
      contacts.push(gait.footfall);
      advanceGait(gait, 0, 0, -speed * time, 0, time, 1);
      assert.equal(gait.footfall, -1);
    }
    assert.ok(contacts.every((side, i) => i === 0 || side !== contacts[i - 1]));
    return contacts.length;
  };
  const walking = footsteps(1.9);
  assert.ok(walking >= 5 && walking <= 7);
  assert.ok(footsteps(5.6) > walking);
});

test('late-stance running foot pushes off through the ball of the shoe before toe-off', () => {
  const foot = {};
  const gait = { x: 0, y: 0, z: 0, time: 1, phase: 0.25, footfall: -1, weight: 1, run: 1, sprint: 0.6, grade: 0, side: 0, forward: 1, stride: 3.4 };
  gaitFoot(foot, gait, 0, 0, 1, null);
  assert.ok(foot.shoePitch < -0.05, `expected push-off heel rise pitch < -0.05, got ${foot.shoePitch}`);
});
