import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { Matrix4, Vector3 } from 'three';
import { SURFACE } from '../../public/golf/js/config.js';
import { Peds, pedestrianAnimation } from '../../public/golf/js/peds.js';
import { People } from '../../public/golf/js/people.js';

const look = [1, 4, 2, 13];
const camera = new Vector3(0, 1.6, -4);

test('the final glance follows the driver into the first step and unwinds without returning a greeting', () => {
  const world = { heightAt: () => 240, inBounds: () => true,
    surfaceAt: x => Math.abs(x) < 4 ? SURFACE.ROAD : SURFACE.PATH };
  const crowd = new Peds([
    { kind: 'footpath', pts: [[-14,0],[-6,0]] },
    { kind: 'crossing', pts: [[-6,0],[6,0]] },
    { kind: 'footpath', pts: [[6,0],[14,0]] },
  ], world, { max:1, streetLife:true, rng:() => .25 });
  crowd.applySnapshot([[2, -6.1, 0, Math.PI / 2, 0, [0,0,0,0], 0, 7.9, 1, 10, 0]]);
  const [p] = crowd.peds;
  const vehicles = [{ x:-1.8, z:11, y:240, heading:0, speed:4, width:1.8, r:2.3 }];
  for (let k = 0; k < 30; k++) crowd.step(.05, { vehicles });
  assert.equal(pedestrianAnimation(p), 'watch-traffic');
  assert.ok(p.glance > .5);
  const observers = [{ id:'guest', x:-4, z:-.4, y:240, onFoot:true, heading:-Math.PI/2 }];
  let released = false;
  for (let k = 0; k < 55; k++) {
    const previous = p.glance;
    crowd.step(.025, { vehicles:[], observers });
    assert.ok(Math.abs(p.glance - previous) <= .08501);
    assert.equal(p.greeting, 0);
    if (!released && pedestrianAnimation(p) === 'walk') {
      released = true;
      assert.ok(p.glance > .35);
    }
  }
  assert.ok(released && p.x > -5.4);
  assert.equal(p.glance, 0);
  assert.equal(crowd.snapshot()[0].length, 11);
});

test('a pedestrian brakes on planted feet, keeps a cup in hand and eases out of the waiting stance', t => {
  const people = new People(1);
  t.after(() => people.dispose());
  const shoe = side => {
    const m = new Matrix4();
    people.parts.shoe.getMatrixAt(side, m);
    return new Vector3().setFromMatrixPosition(m);
  };
  function draw(frame, anim, z, glance) {
    const time = frame / 60;
    people.begin(time, camera);
    const footfall = people.add({ id:3, civilian:true, x:0, y:0, z, heading:0, anim, t:time, look, glance });
    people.end();
    assert.equal(people.parts.coffee.count, 1);
    assert.equal(people.parts.fingersCup.count, 1);
    return { footfall, left:shoe(0), right:shoe(1),
      head:new Vector3(0,0,-1).transformDirection(people.headJoint) };
  }
  for (let i = 0; i < 45; i++) draw(i, 'walk', (44 - i) * .023, 0);
  let stopped, lowest = 0;
  for (let i = 45; i < 115; i++) {
    stopped = draw(i, 'watch-traffic', 0, Math.min(.72, (i-45) * .05));
    assert.equal(stopped.footfall, -1);
    lowest = Math.min(lowest, people.gaits.get(3).motion.dip);
  }
  assert.ok(lowest < -.01);
  assert.ok(Math.abs(stopped.left.y - stopped.right.y) < .002);
  assert.ok(stopped.left.distanceTo(stopped.right) > .27);
  assert.ok(stopped.head.x > .55);
  const step = draw(115, 'walk', 0, .67);
  assert.ok(step.left.distanceTo(stopped.left) < .015 && step.right.distanceTo(stopped.right) < .015);
  assert.ok(step.head.angleTo(stopped.head) < .13);
  for (let i = 116; i < 145; i++) draw(i, 'walk', -(i - 115) * .023, Math.max(0,.67-(i-115)*.05));
  assert.equal(people.gaits.get(3).curb, 0);
});

test('reduced-motion curb waits keep a steady lane check and leave phones put away', t => {
  const people = new People(10);
  t.after(() => people.dispose());
  const draw = time => {
    people.begin(time, camera, { reducedMotion:true });
    for (let id = 1; id <= 10; id++) people.add({
      id, civilian:true, look, x:0, y:0, z:0, heading:0, anim:'watch-traffic', t:time, glance:-.68,
    });
    people.end();
    assert.equal(people.parts.phone.count, 0);
    assert.ok(people.parts.coffee.count > 0);
    assert.equal(people.parts.fingersCup.count, people.parts.coffee.count);
    return people.headJoint.clone();
  };
  assert.deepEqual(draw(.4).elements, draw(1.7).elements);
});
