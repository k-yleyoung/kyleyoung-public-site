import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { People } from '../../public/golf/js/people.js';
import { streetSeed } from '../../public/golf/js/street-gestures.js';
import { hasUmbrella, rainWeight } from '../../public/golf/js/pedestrian-weather.js';
import { setVegWind, vegUniforms } from '../../public/golf/js/veg-uniforms.js';

const camera = new Vector3(0, 1.7, 3);
const walker = { id: 1, civilian: true, x: 0, y: 0, z: 0, heading: 0, anim: 'walk', look: [1, 4, 2, 13] };
const origin = m => new Vector3().setFromMatrixPosition(m);
const read = (mesh, index = 0) => {
  const m = new Matrix4();
  mesh.getMatrixAt(index, m);
  return m;
};
function rig(t) {
  const people = new People(1);
  const saved = vegUniforms().uVegWind.value.clone();
  t.after(() => {
    people.dispose();
    vegUniforms().uVegWind.value.copy(saved);
  });
  return people;
}
function show(a, overrides, time = 0, rain = .78, reducedMotion = false) {
  a.begin(time, camera, { rain, reducedMotion });
  a.add({ ...walker, t: time, ...overrides });
  a.end();
  return a.parts;
}

test('umbrellas stay in the palm and clear the face through gusts, steps, turns and curb waits', t => {
  const a = rig(t);
  for (const id of [1, 4, 9, 17, 38, 52]) {
    assert.ok(hasUmbrella(streetSeed(id), .78));
    for (let j = 0; j < 55; j++) {
      const anim = j < 24 ? 'walk' : j < 36 ? 'watch-traffic' : j < 42 ? 'sidestep' : 'carry-walk';
      const heading = j * .14;
      const z = -.05 * Math.min(j, 24);
      setVegWind(5 * Math.sin(j * .25), 4 * Math.cos(j * .19));
      const p = show(a, { id, heading, z, anim, look: [2, 1, 1, id % 20] }, j / 24);
      assert.equal(p.umbrella.count, 1);
      assert.equal(p.gripR.count, 1);
      const canopy = read(p.umbrella);
      const hand = new Vector3(-.018, -.293, -.02).applyMatrix4(a.forearmJoint);
      assert.ok(origin(canopy).distanceTo(hand) < 1e-5);
      const inv = canopy.invert();
      const head = new Vector3(0, .15, -.025).applyMatrix4(a.headJoint).applyMatrix4(inv);
      const crown = new Vector3(0, .31, 0).applyMatrix4(a.headJoint).applyMatrix4(inv);
      assert.ok(Math.hypot(head.x, head.z) > .15, 'pole outside head');
      assert.ok(crown.y < .71 && Math.hypot(crown.x, crown.z) < .46, 'hat under canopy');
    }
  }
});

test('the wind moves the canopy upwind for both directions of travel and the storm clears cleanly', t => {
  const a = rig(t);
  for (const heading of [0, Math.PI]) {
    const crown = wind => {
      setVegWind(wind, 0);
      return new Vector3(0, .95, 0).applyMatrix4(read(show(a, { heading }).umbrella)).x;
    };
    assert.ok(crown(4) + .085 < crown(-4));
  }
  assert.equal(show(a, {}, 1, 0).umbrella.count, 0);
  assert.equal(show(a, { anim: 'flee' }).umbrella.count, 0);
  assert.equal(show(a, { civilian: false }).umbrella.count, 0);
  for (const rain of [0, -.2, NaN, undefined]) assert.equal(rainWeight(rain), 0);
});

test('uncovered walkers shield their eyes with a free hand, yielding to gestures and shopping bags', t => {
  const a = rig(t);
  // #3 carries coffee on the right and #5 has a free hand on each side.
  for (const [id, anim, side] of [[3, 'walk', 0], [5, 'carry-walk', 1]]) {
    assert.ok(!hasUmbrella(streetSeed(id), .78));
    let sheltered = 0, relaxed = 0;
    for (let j = 0; j < 100; j++) {
      const p = show(a, { id, anim, z: -j * .069 }, j / 10);
      assert.equal(p.coffee.count, id === 3 ? 1 : 0);
      assert.equal(p.gripL.count, id === 5 ? 1 : 0);
      const hand = new Vector3(0, -.306, 0).applyMatrix4(read(p.forearm, side));
      const brow = new Vector3(0, .21, -.09).applyMatrix4(a.headJoint);
      if (hand.distanceTo(brow) < .22 && hand.z < brow.z - .08) sheltered++;
      if (hand.y < brow.y - .42) relaxed++;
    }
    assert.ok(sheltered > 20 && relaxed > 15);
  }
  const p = show(a, { id: 5, anim: 'carry-walk', greeting: 1 });
  assert.equal(p.wave.count, 1);
  assert.equal(p.gripL.count, 1);
});

test('reduced motion holds a steady canopy and excludes intermittent shielding', t => {
  const a = rig(t);
  const pose = (id, time) => {
    const p = show(a, { anim: 'idle', id }, time, .78, true);
    return [read(p.torso), read(p.forearm), read(p.forearm, 1), p.umbrella.count ? read(p.umbrella) : null];
  };
  for (const id of [1, 3, 5]) assert.deepEqual(pose(id, 0), pose(id, 4.1));
});

test('rain softens the knees without moving the foot targets or changing the contact clock', t => {
  const dry = rig(t), wet = rig(t);
  const floorAt = (x, z) => .05 * x + .018 * z;
  for (let j = 0; j < 60; j++) {
    const z = -j * .055;
    const s = { id: 5, z, y: floorAt(0, z), floorAt };
    const p = show(dry, s, j / 24, 0), q = show(wet, s, j / 24);
    const gait = wet.gaits.get(5);
    assert.equal(gait.phase, dry.gaits.get(5).phase);
    assert.equal(gait.footfall, dry.gaits.get(5).footfall);
    if (j > 10) assert.ok(origin(read(q.torso)).y < origin(read(p.torso)).y - .011);
    for (const i of [0, 1]) assert.ok(origin(read(q.shoe, i)).distanceTo(origin(read(p.shoe, i))) < 1e-5);
  }
});
