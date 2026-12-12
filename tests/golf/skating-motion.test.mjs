import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { People } from '../../public/golf/js/people.js';
import { ANKLE_Y } from '../../public/golf/js/person-gait.js';
import { SKATE_DECK, skateFoot, skateShift } from '../../public/golf/js/rink-stride.js';

test('pushing skate stays planted and alternates sides rhythmically', () => {
  const f = {};
  let pushes = 0;
  for (let i = 0; i < 64; i++) {
    const sk = { phase: i * Math.PI / 16, push: 1 };
    const l = skateFoot({}, sk, 0), r = skateFoot(f, sk, 1);
    assert.ok(l.lat < -.09 && r.lat > .09, 'skates never cross under the body');
    for (const s of [l, r]) if (s.stroke > 0) { assert.equal(s.lift, 0); pushes++; }
    assert.ok(!(l.stroke > 0 && r.stroke > 0), 'one push at a time');
    assert.ok(Math.abs(skateShift(sk)) <= .04 + 1e-9);
  }
  assert.ok(pushes > 40);
  const still = skateFoot({}, { phase: 2, push: 0 }, 1);
  assert.deepEqual([still.lift, still.edge, still.stroke], [0, 0, 0]);
});

test('people skate pose keeps both shoes on the rink skate targets without footfalls', () => {
  const people = new People(4);
  const m = new Matrix4(), v = new Vector3(), f = {};
  try {
    for (const heading of [0, 1.1, -2.4]) for (let i = 0; i < 24; i++) {
      const sk = { phase: i * .37, push: (i % 5) / 4, lean: .2 * Math.sin(i), turn: .5 };
      people.begin();
      const step = people.add({ x: 3, y: 0, z: -2, heading, anim: 'walk', id: 'skater', skate: sk });
      people.end();
      assert.equal(step, undefined, 'no footfall while skating');
      const c = Math.cos(heading), s = Math.sin(heading);
      for (let side = 0; side < 2; side++) {
        skateFoot(f, sk, side);
        people.parts.shoe.getMatrixAt(side, m);
        v.setFromMatrixPosition(m);
        assert.ok(Math.abs(v.x - (3 + c * f.lat + s * f.forward)) < .012, `x ${i}/${side}`);
        assert.ok(Math.abs(v.z - (-2 + s * f.lat - c * f.forward)) < .012, `z ${i}/${side}`);
        assert.ok(Math.abs(v.y - (SKATE_DECK + f.lift + ANKLE_Y)) < .012, `y ${i}/${side}`);
      }
      assert.ok(people.parts.shoe.instanceMatrix.array.every(Number.isFinite));
    }
  } finally { people.dispose(); }
});

test('ordinary poses are untouched when skate is absent', () => {
  const a = new People(2), b = new People(2);
  try {
    for (const p of [a, b]) p.begin();
    a.add({ x: 1, y: 0, z: 1, heading: .3, anim: 'chat', t: 2 });
    b.add({ x: 1, y: 0, z: 1, heading: .3, anim: 'chat', t: 2, skate: undefined });
    for (const p of [a, b]) p.end();
    assert.deepEqual([...a.parts.shoe.instanceMatrix.array.slice(0, 32)], [...b.parts.shoe.instanceMatrix.array.slice(0, 32)]);
    assert.deepEqual([...a.parts.torso.instanceMatrix.array.slice(0, 16)], [...b.parts.torso.instanceMatrix.array.slice(0, 16)]);
  } finally { a.dispose(); b.dispose(); }
});
