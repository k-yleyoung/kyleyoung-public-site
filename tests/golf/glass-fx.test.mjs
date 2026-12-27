// Broken glass and what else is shot up indoors or out of a car, on the shared particles (effect-particles.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from 'three';
import { EffectParticles, FX } from '../../public/golf/js/effect-particles.js';
import { InteriorFx } from '../../public/golf/js/interior-fx.js';
import { TheftView } from '../../public/golf/js/car-theft-view.js';
import { seeded } from './drive-helpers.mjs';

function canvas() {
  const gradient = { addColorStop() {} };
  const g = new Proxy({}, { get: (_, k) => k === 'createRadialGradient' ? () => gradient : () => {}, set: () => true });
  return { width: 0, height: 0, getContext: () => g };
}

test('a car window showers glass into the car and over the road, and it lies there a while', () => {
  const P = new EffectParticles('high'), view = new TheftView({ time: 5, combatFx: { outdoors: P } });
  view.rng = seeded(4);
  view.glass([10, 1.1, 20], [1, 0], [0, 1], 0.2);
  const all = P.alive(5.01, FX.GLINT);
  assert.ok(all >= 100, `${all}`);
  const later = P.alive(8, FX.GLINT);
  assert.ok(later > all * 0.4 && later < all * 0.75, `${later} on the road, the rest in the car`);
  let road = 0;
  for (let i = P.sharpStart; i < P.nextSharp; i++) {
    const at = P.place(i, 3);
    if (P.store[i * 24 + 7] > 1) { road++; assert.ok(at.y >= 0.2 && at.y < 0.24, `rests on the road: ${at.y}`); }
  }
  assert.ok(road > 40);
  assert.equal(P.alive(18), 0);
  view.sparks([10, 1, 20], [1, 0], 6);
  assert.equal(P.alive(5.02, FX.SPARK) >= 4, true);
  view.mist([10, 1, 20], [1, 0], 0xff0000, 3);
  const soft = P.store.subarray(12, 15);
  assert.ok(soft[0] > 0.9 && soft[1] === 0 && soft[2] === 0, 'the mist has the colour of the paint');
  P.dispose();
});

test('a room\'s breakage draws three moving batches and gives sparks, dust and splashes to the room\'s particles', () => {
  const had = globalThis.document;
  globalThis.document = { createElement: canvas };
  try {
    const P = new EffectParticles('medium'), group = new Group(), fx = new InteriorFx(group, { floorAt: () => 0, particles: () => P });
    assert.ok(!group.getObjectByName('Sparks') && !group.getObjectByName('Dust and splash'));
    fx.impact([1, 1.2, 0], [0, 0, 1], [0, 0, -1], 'plaster', 2);
    assert.ok(P.alive(2.05, FX.PUFF) >= 2);
    fx.impact([1, 1.2, 0], [0, 0, 1], [0, 0, -1], 'metal', 2);
    assert.ok(P.alive(2.02, FX.SPARK) >= 3);
    fx.shatter([1, 1.2, 0], [0, 0, 1], [0, 0, -1], 2, { kind: 'pane' });
    fx.bottles([1, 1.2, 0], [0, 0, 1], [0, 0, -1], 2, 2);
    assert.ok(P.alive(2.02, FX.GLINT) > 10 && P.alive(2.02, FX.DROP) > 20);
    assert.ok(fx.shards.n > 40);
    for (let t = 2; t < 5; t += 1 / 30) fx.update(t, 1 / 30, null);
    const y = fx.shards.f[1];
    assert.ok(y >= 0 && y < 0.1, `the shards lie on the floor: ${y}`);
    fx.dispose();
    const bare = new InteriorFx(new Group(), {}); // interior-warmup.js has no room yet
    bare.shatter([0, 1, 0], [0, 0, 1], [0, 0, -1], 1, { kind: 'screen' });
    bare.impact([0, 1, 0], [0, 0, 1], [0, 0, -1], 'metal', 1);
    bare.dispose();
    P.dispose();
  } finally { if (had === undefined) delete globalThis.document; else globalThis.document = had; }
});
