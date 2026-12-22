// First Tee Favor after the club pickup is wrecked or left behind: the marker leads to a car you may take, never to a dead end.
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { Roam } from '../../public/golf/js/roam.js';

const plan = { board: [0, 0], pickup: [900, 0], parkStop: [880, 0], bay: [10, 0], bayRadius: 4, loanerId: 'park:9', outbound: [[0, 0], [880, 0]], inbound: [[880, 0], [10, 0]] };
function at(stage, player, truck, spare = { id: 'park:3', x: player.x + 30, z: 5 }) {
  let asked = 0;
  const roam = Object.assign(Object.create(Roam.prototype), { teePlan: plan, player: { mode: 'foot', ...player }, vehicles: new Map(truck ? [['park:9', truck]] : []),
    teeFavor: { stage, active: true }, town: { tapeField: { car: () => { asked++; return spare; } } }, find: () => [] });
  return { ...roam.firstTeeObjective(), asked };
}

test('on foot, the marker is the pickup while it runs, and a lent car once it does not', () => {
  const fine = { x: 12, z: 3 }, wreck = { x: 400, z: 0, wrecked: true };
  assert.deepEqual(at('ride', { x: 2, z: 0 }, fine).pos, [12, 3]);
  assert.match(at('ride', { x: 2, z: 0 }, fine).text, /marked club pickup/);
  for (const stage of ['ride', 'pickup', 'return']) {
    const o = at(stage, { x: 402, z: 0 }, wreck);
    assert.deepEqual(o.pos, [432, 5], stage);
    assert.match(o.text, /lent to you/);
  }
  const back = at('return', { x: 890, z: 0 }, { x: 880, z: 0 });
  assert.deepEqual([back.pos, back.asked], [[880, 0], 0], 'back to the pickup you came in');
});

test('at the park on foot the sign kit is the goal, and at the wheel the route is', () => {
  assert.deepEqual(at('pickup', { x: 885, z: 0 }, { x: 880, z: 0 }).pos, plan.pickup);
  const o = at('return', { mode: 'vehicle', x: 500, z: 0 }, null);
  assert.deepEqual([o.pos, o.route, o.asked], [plan.bay, plan.inbound, 0]);
  assert.deepEqual(at('return', { x: 890, z: 0 }, null, null).pos, plan.bay, 'nothing to lend: as before');
});
