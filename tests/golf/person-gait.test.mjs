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

// The sole's lowest corner in the world, for one drawn shoe: heel, ball and toe of the outline.
const SOLE = [[0, .055], [0, -.12], [0, -.178]];
function sole(people, side, floorAt) {
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  people.parts.shoe.getMatrixAt(side, m);
  return SOLE.map(([x, z]) => {
    v.set(x, -ANKLE_Y, z);
    if (z < -.15) { // the toes, bent at the ball as person-material.js does
      const a = people._pose.feet[side].toe, dy = -ANKLE_Y + .07, dz = z + .125;
      v.y = -.07 + Math.cos(a) * dy - Math.sin(a) * dz; v.z = -.125 + Math.sin(a) * dy + Math.cos(a) * dz;
    }
    v.applyMatrix4(m);
    return { x: v.x, z: v.z, clear: v.y - floorAt(v.x, v.z) };
  });
}

/** Walk `path(t) -> {x, z, heading, anim}` and return how far soles slid while touching the ground, and how deep they sank. */
function slide(path, seconds, { hz = 120, floorAt = () => 0, from = 0 } = {}) {
  const people = new People(2);
  let slid = 0, sunk = 0, travelled = 0, airborne = 0, frames = 0, last = null, spot = null, lag = 0;
  for (let i = 0; i <= seconds * hz; i++) {
    const t = i / hz, p = path(t);
    people.begin(t);
    people.add({ id: 'player', y: floorAt(p.x, p.z), floorAt, look: [2, 5, 1, 3], ...p });
    people.end();
    const now = [0, 1].map(side => sole(people, side, floorAt));
    const torso = new THREE.Vector3().setFromMatrixPosition(people.parts.torso.instanceMatrix.count
      ? new THREE.Matrix4().fromArray(people.parts.torso.instanceMatrix.array) : new THREE.Matrix4());
    lag = Math.max(lag, Math.hypot(torso.x - p.x, torso.z - p.z));
    if (last && t > from) {
      travelled += Math.hypot(p.x - spot.x, p.z - spot.z);
      let down = 0;
      for (const side of [0, 1]) {
        const touching = now[side].map((c, k) => [c, last[side][k]]).filter(([c, d]) => c.clear < .004 && d.clear < .004);
        if (touching.length) { down++; slid += Math.min(...touching.map(([c, d]) => Math.hypot(c.x - d.x, c.z - d.z))); }
        sunk = Math.max(sunk, ...now[side].map(c => -c.clear));
      }
      frames++;
      if (!down) airborne++;
    }
    last = now; spot = p;
  }
  people.dispose();
  return { slid, sunk, travelled, airborne: airborne / frames, lag };
}

test('soles roll heel to toe on the ground without sliding or sinking, on the flat and across a grade', () => {
  // The old rig held the ankle still for the first 61% of a stride and dragged the foot after that;
  // now the heel, the flat sole and the ball take the ground in turn, so contact is measured at the sole.
  const floorAt = (x, z) => 7 + x * 0.11 - z * 0.06, angle = Math.PI / 3;
  const along = v => t => ({ x: t * v * Math.sin(angle), z: -t * v * Math.cos(angle), heading: angle, anim: v > 3 ? 'run' : 'walk' });
  for (const [v, most] of [[.6, .012], [1.4, .006], [1.9, .006], [5, .003], [8, .003]]) {
    const flat = slide(along(v), 5, { from: 1.5 });
    assert.ok(flat.slid / flat.travelled < most, `${v} m/s slides ${(100 * flat.slid / flat.travelled).toFixed(2)} cm per metre`);
    assert.ok(flat.sunk < .004, `${v} m/s sinks ${flat.sunk}`);
    assert.equal(flat.airborne > .1, v > 3, 'only a run leaves the ground');
  }
  const grade = slide(along(1.9), 5, { floorAt, from: 1.5 });
  assert.ok(grade.slid / grade.travelled < .012 && grade.sunk < .012);
});

test('starting, stopping and turning on the spot step the feet round instead of skating them', () => {
  const stopStart = slide(t => {
    const u = t % 3, v = u < 1.5 ? u : 1.5;
    return { x: 0, z: -1.4 * (Math.floor(t / 3) * 1.5 + v), heading: 0, anim: u < 1.5 ? 'walk' : 'idle' };
  }, 9);
  assert.ok(stopStart.slid / stopStart.travelled < .008, String(stopStart.slid));
  // The rig it replaces turned both planted feet with the body: 308 cm for the same two turns.
  const turning = slide(t => ({ x: 0, z: 0, heading: 1.2 * t, anim: 'idle' }), 11);
  assert.ok(turning.slid < .12, String(turning.slid));
  const curve = slide(t => ({ x: 3 - 3 * Math.cos(t * .5), z: -3 * Math.sin(t * .5), heading: t * .5, anim: 'walk' }), 6);
  assert.ok(curve.slid / curve.travelled < .012, String(curve.slid));
});

test('animation never holds back the player: the body is drawn where control puts it on the same frame', () => {
  // A dead stop from a sprint, an instant start and a reversal.
  const v = t => t < 1 ? 0 : t < 2 ? 8 : t < 2.5 ? 0 : t < 3.5 ? -5 : 0;
  let z = 0, at = 0;
  const r = slide(t => { z -= v(t) * (t - at); at = t; return { x: 0, z, heading: 0, anim: v(t) ? 'run' : 'idle' }; }, 4, { hz: 60 });
  assert.ok(r.lag < .06, `the trunk lags ${r.lag} m behind the simulated position`);
  // The first frame of movement already has a foot off the ground.
  const people = new People(1);
  const draw = (t, z) => { people.begin(t); people.add({ id: 'player', x: 0, y: 0, z, heading: 0, anim: z ? 'walk' : 'idle', floorAt: () => 0, look: [0, 0, 0, 0] }); people.end(); };
  for (let i = 0; i < 60; i++) draw(i / 60, 0);
  draw(1, -.05);
  const { L, R } = people.gaits.get('player').feet;
  assert.ok(L.air !== R.air);
  people.dispose();
});

test('the thigh and shin, and the upper arm and forearm, meet on one shared ring', () => {
  const people = new People(1);
  const ring = (geometry, y) => {
    const p = geometry.attributes.position, seen = new Set();
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < 1e-5) seen.add([p.getX(i), p.getZ(i)].map(v => (v + 0).toFixed(4)).join());
    return [...seen].map(k => k.replace('-0.0000', '0.0000')).sort();
  };
  const { thigh, shin, upperArm, forearm } = people.parts;
  assert.deepEqual(ring(thigh.geometry, -.42), ring(shin.geometry, 0));
  assert.deepEqual(ring(upperArm.geometry, -.3), ring(forearm.geometry, 0));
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

test('a sudden start takes a quick first step instead of sinking into a lunge', () => {
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const speed of [.7, 1.4, 2.2, 3.5, 5, 8]) {
    const crowd = new People(1), dt = 1 / 60;
    let t = 5, z = 0, low = Infinity;
    const step = (s) => {
      t += dt; z -= s * dt;
      crowd.begin(t, { x: 0, y: 1.5, z: z + 4 });
      crowd.add({ id: 'start', x: 0, y: 0, z, heading: 0, anim: s > 3 ? 'run' : s ? 'walk' : 'idle', t, look: [1, 0, 0, 1], outfit: -1, floorAt: () => 0 });
      crowd.end();
      crowd.parts.torso.getMatrixAt(0, m);
      return v.setFromMatrixPosition(m).y;
    };
    let stand = 0;
    for (let i = 0; i < 60; i++) stand = step(0);
    for (let i = 0; i < 72; i++) low = Math.min(low, step(speed));
    assert.ok(stand - low < .11, `hips sink ${(100 * (stand - low)).toFixed(1)} cm setting off at ${speed} m/s`);
    crowd.dispose();
  }
});
