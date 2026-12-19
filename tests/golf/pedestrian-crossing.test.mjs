import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Peds, pedestrianAnimation } from '../../public/golf/js/peds.js';
import { People } from '../../public/golf/js/people.js';
import { SURFACE } from '../../public/golf/js/config.js';

const world = {
  heightAt: () => 240, inBounds: () => true,
  surfaceAt: x => Math.abs(x) < 4 ? SURFACE.ROAD : SURFACE.PATH,
};
const mark = { west: -4, east: 4, z: 0, halfWidth: .95, path: [[-6, 0], [6, 0]] };
const car = { x: -1.8, y: 240, z: 7, heading: 0, speed: 1.4, width: 1.8, r: 2.3 };
const visitor = { id: 'guest', x: -4, z: -.4, y: 240, onFoot: true, heading: -Math.PI / 2 };
const tick = (crowd, vehicles, n) => {
  for (let i = 0; i < n; i++) crowd.step(.05, { vehicles, observers: [visitor] });
};
function street(marked = false, path = mark.path) {
  const crowd = new Peds([
    { kind: 'footpath', pts: [[-14, 0], [-6, 0]] },
    { kind: 'crossing', pts: path, marking: marked ? mark : undefined },
    { kind: 'footpath', pts: [[6, 0], [14, 0]] },
  ], world, { max: 1, streetLife: true, rng: () => .25 });
  crowd.applySnapshot([[2, -6.1, 0, Math.PI / 2, 0, [0, 0, 0, 0], 0, 7.9, 1, 10, 0]]);
  return crowd;
}

test('rolling, reversing and fast approaches all hold an unmarked crossing until clear', () => {
  for (const v of [car, { ...car, speed: -1.4, heading: Math.PI }, { ...car, z: 42, speed: 18 }]) {
    const crowd = street();
    tick(crowd, [v], 25);
    const [p] = crowd.peds;
    assert.equal(pedestrianAnimation(p), 'watch-traffic');
    assert.ok(p.x < -5.9 && p.speed === 0);
    tick(crowd, [{ ...v, z: -7 }], 70);
    assert.equal(p.state, 'walk');
    assert.ok(p.x > -4);
  }
});

test('a parallel lane, a distant crawl or a vehicle on another level leaves a usable gap', () => {
  for (const v of [
    { ...car, speed: 10, heading: Math.PI / 2, z: 5, x: -18 },
    { ...car, speed: .75, z: 16 },
    { ...car, speed: 9, y: 246 },
    { ...car, speed: 9, airborne: true },
    { ...car, speed: -8 },
  ]) {
    const crowd = street();
    tick(crowd, [v], 60);
    assert.ok(crowd.peds[0].x > -4);
  }
});

test('a car across a bend in the crossing holds the curb even when clear of the chord', () => {
  const crowd = street(false, [[-6, 0], [0, 4], [6, 0]]);
  tick(crowd, [{ ...car, x: 0, z: 4, speed: 0 }], 18);
  assert.equal(pedestrianAnimation(crowd.peds[0]), 'watch-traffic');
});

test('when both lanes arrive together the nearer lane gets the first look from either curb', () => {
  const near = { ...car, z: 11, speed: 4 };
  const far = { ...near, x: -near.x, z: -near.z, heading: Math.PI };
  for (const dir of [1, -1]) {
    const crowd = street(true), reversed = street(true);
    if (dir < 0) {
      const row = [[2, 6.1, 0, -Math.PI / 2, 0, [0, 0, 0, 0], 2, .1, -1, 10, 0]];
      crowd.applySnapshot(row);
      reversed.applySnapshot(row);
    }
    tick(crowd, [near, far], 20);
    tick(reversed, [far, near], 20);
    assert.deepEqual(crowd.snapshot(), reversed.snapshot());
    assert.ok(crowd.peds[0].glance > .5);
  }
});

test('waiting walkers follow the earlier arrival, then check the other lane without waving', () => {
  const near = { ...car, z: 11, speed: 4 };
  const fast = { ...car, x: 1.8, z: -18, speed: 14, heading: Math.PI };
  for (const marked of [true, false]) {
    const crowd = street(marked), reversed = street(marked);
    tick(crowd, [near, fast], 20);
    tick(reversed, [fast, near], 20);
    assert.deepEqual(crowd.snapshot(), reversed.snapshot());
    const [p] = crowd.peds;
    assert.equal(p.greeting, 0);
    assert.ok(p.glance < -.5 && p.heading < Math.PI / 2);
    assert.equal(crowd.snapshot()[0].length, 11);
    for (let i = 0; i < 35; i++) {
      const before = p.glance;
      tick(crowd, [near], 1);
      assert.ok(Math.abs(p.glance - before) <= .17001);
      assert.equal(p.greeting, 0);
    }
    assert.ok(p.glance > .5 && p.heading > Math.PI / 2);
    tick(crowd, [], 60);
    assert.equal(p.glance, 0);
    assert.ok(p.x > -4);
  }
});

test('the actual head turns toward either lane and reduced motion removes the timed scan', t => {
  const people = new People(1);
  t.after(() => people.dispose());
  const draw = (glance, time, reducedMotion) => {
    people.begin(time, new Vector3(0, 1.6, -3), { rain: .8, reducedMotion });
    people.add({ id: 1, civilian: true, x: 0, y: 0, z: 0, heading: 0, anim: 'watch-traffic',
      look: [1, 4, 2, 13], t: time, glance });
    people.end();
    assert.equal(people.items.batches.umbrella.count, 1);
    return new Vector3(0, 0, -1).transformDirection(people.headJoint);
  };
  for (const side of [-1, 1]) {
    const glance = side * .72;
    assert.ok(draw(glance, .8, false).x * side > .55);
    assert.ok(draw(glance, .8, true).distanceTo(draw(glance, 1.8, true)) < .00001);
  }
});
