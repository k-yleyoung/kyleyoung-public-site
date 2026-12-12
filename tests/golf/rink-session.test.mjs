import test from 'node:test';
import assert from 'node:assert/strict';
import { rollerLayout } from '../../public/golf/js/roller-interior.js';
import { glide, lapStep, onRink, rinkOval, skaterAt } from '../../public/golf/js/rink-motion.js';

const layout = rollerLayout(null);
const oval = rinkOval(layout.rink);

test('skating applies on the rink floor only, not the rental strip', () => {
  assert.ok(onRink(0, 0, layout));
  assert.ok(onRink(5.9, -14, layout));
  assert.ok(!onRink(0, layout.roller.barrierZ + .2, layout));
  assert.ok(!onRink(-4.35, 12.7, layout), 'rental counter is walking ground');
});

test('glide builds speed, coasts, and stops quickly on brake', () => {
  const m = { x: 0, z: 0 };
  glide(m, [0, -1], false, 1 / 60);
  assert.ok(Math.abs(m.z) < .1, 'no instant top speed');
  for (let i = 0; i < 180; i++) glide(m, [0, -1], false, 1 / 60);
  assert.ok(m.z < -.9);
  for (let i = 0; i < 60; i++) glide(m, null, false, 1 / 60);
  assert.ok(m.z < -.6, 'coasts after release');
  for (let i = 0; i < 90; i++) glide(m, null, true, 1 / 60);
  assert.ok(Math.hypot(m.x, m.z) < .05, 'brake stops within 1.5 s');
  const r = { x: 0, z: -1 };
  for (let i = 0; i < 50; i++) glide(r, [0, 1], false, 1 / 60);
  assert.ok(Math.abs(r.z) < .1, 'reversed stick T-stops');
});

test('lap counts a full one-way loop and resets on reversal', () => {
  const lap = { sum: 0, laps: 0 };
  let hit = null;
  for (let i = 0; i <= 120 && !hit; i++) {
    const th = i / 100 * Math.PI * 2;
    hit = lapStep(lap, oval, oval.cx + oval.ax * Math.cos(th), oval.cz + oval.az * Math.sin(th), i * .2);
  }
  assert.ok(hit && hit.laps === 1 && hit.best && Math.abs(hit.time - 20) < .5);
  const back = { sum: 0, laps: 0 };
  let any = null;
  for (let i = 0; i < 400; i++) {
    const th = Math.sin(i / 40) * 2.5; // back and forth, never a clean loop
    any ||= lapStep(back, oval, oval.cx + oval.ax * Math.cos(th), oval.cz + oval.az * Math.sin(th), i * .1);
  }
  assert.equal(any, null);
});

test('NPC skaters stay inside the rink boards and face their travel', () => {
  for (let k = 0; k < 4; k++) for (let t = 0; t < 120; t += .7) {
    const s = skaterAt(oval, k, t);
    assert.ok(onRink(s.x, s.z, layout));
    assert.ok(s.x > layout.rink.x0 + .3 && s.x < layout.rink.x1 - .3 && s.z > layout.rink.z0 + .3 && s.z < layout.rink.z1 - .3);
    const n = skaterAt(oval, k, t + .05);
    const dir = Math.atan2(n.x - s.x, -(n.z - s.z));
    assert.ok(Math.abs(Math.atan2(Math.sin(dir - s.heading), Math.cos(dir - s.heading))) < .15);
    assert.ok(s.speed > 1 && s.speed < 4.5);
  }
});
