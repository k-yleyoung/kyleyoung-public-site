import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, Group, Matrix4, Vector3 } from 'three';
import { HitEffects } from '../../public/golf/js/hit-effects.js';
import { seeded } from './drive-helpers.mjs';

const matrixAt = (mesh, i) => { const m = new Matrix4(); mesh.getMatrixAt(i, m); return m; };
const finite = mesh => Array.from({ length: mesh.count }, (_, i) => matrixAt(mesh, i).elements.every(Number.isFinite)).every(Boolean);

test('full impacts spray along the hit direction and add small quickly settling specks', () => {
  const fx = new HitEffects(new Group(), () => 0, { level: 'full', random: seeded(3) });
  fx.burst([0, 1, 0], [-3, 1, 0], 0, { intense: true });
  const main = fx.drops.filter(p => !p.speck), specks = fx.drops.filter(p => p.speck);
  assert.ok(main.filter(p => p.vx > 0).length / main.length > .7);
  assert.ok(specks.length >= 8 && specks.every(p => p.radius < .009 && p.vx > 0));
  for (let t = 0; t <= 1.3; t += 1 / 60) { fx.draw(t); assert.ok(finite(fx.droplets)); }
  const speckMarks = fx.marks.filter(m => m.kind === 'speck');
  assert.equal(speckMarks.length, specks.length);
  assert.ok(speckMarks.every(m => m.size < .07 && m.born < 1 && m.stretch > 1));
  assert.ok(speckMarks.reduce((s, m) => s + m.x, 0) / speckMarks.length > .4);
  fx.dispose();
});

test('a sliding body leaves evenly spaced drips that match at any frame rate', () => {
  function run(fps) {
    const fx = new HitEffects(new Group(), () => 0, { level: 'full', random: seeded(9) });
    const body = { x: 0, z: 0, state: 'down' };
    fx.burst([0, 1, 0], [-2, 1, 0], 0, { intense: true, body });
    for (let i = 0; i <= fps * 2.5; i++) {
      const t = i / fps;
      body.x = Math.min(.8, t) * 2.2;
      fx.draw(t);
    }
    return fx.marks.filter(m => m.kind === 'trail');
  }
  const slow = run(20), fast = run(120);
  assert.equal(slow.length, 5);
  assert.equal(fast.length, slow.length);
  for (const m of slow) assert.ok(fast.some(n => Math.hypot(n.x - m.x, n.z - m.z) < .03));
  const xs = slow.map(m => m.x).sort((a, b) => a - b);
  assert.ok(xs[0] > .2 && xs.at(-1) < 1.9);
  assert.ok(slow.every(m => Math.abs(m.z) < .1 && m.stretch >= 1));
});

test('pools are irregular, creep downhill on slopes and dry to a darker browner tone', () => {
  const fx = new HitEffects(new Group(), x => x * .2, { level: 'full', random: seeded(21) });
  fx.burst([0, 1, 0], [0, 1, -2], 0, { intense: true, body: { x: 0, z: 0, state: 'down' } });
  for (let t = 0; t <= 1.2; t += 1 / 30) fx.draw(t);
  const pools = fx.marks.filter(m => m.pool);
  assert.ok(pools.length >= 2 && pools.some(m => m.kind === 'lobe'));
  assert.ok(new Set(pools.map(m => m.size.toFixed(3))).size === pools.length);
  const main = pools[0];
  assert.ok(main.flow > 0 && main.fx < -.9);
  const rendered = () => {
    const i = fx.marks.indexOf(main);
    const position = new Vector3().setFromMatrixPosition(matrixAt(fx.stains, i));
    const color = new Color();
    fx.stains.getColorAt(i, color);
    return { position, color };
  };
  fx.draw(1.5);
  const early = rendered();
  fx.draw(20);
  const late = rendered();
  assert.ok(late.position.x < early.position.x - .05);
  assert.ok(Math.abs(late.position.y - (late.position.x * .2 + .026)) < .01);
  assert.ok(late.color.r < early.color.r * .7);
  assert.ok(late.color.g / late.color.r > early.color.g / early.color.r * 3);
  assert.ok(finite(fx.stains));
  fx.dispose();
});

test('pools fit interior floors and shrink back from ledges instead of overhanging', () => {
  const floors = (x, z, y) => (y >= 2.5 ? 3 : 0) + (x > 1.6 ? -2 : 0);
  const fx = new HitEffects(new Group(), floors, { level: 'full', random: seeded(4) });
  const mark = fx.stain(1.4, 3, 0, 0, 1, 0, true);
  assert.ok(mark && mark.size < .5 && mark.x + mark.size * .42 <= 1.6);
  assert.ok(Math.abs(mark.y - 3.026) < 1e-9);
  assert.equal(fx.stain(1.6, 3, 0, 0, .3, 0, true), null);
  fx.burst([0, 4, 0], [-1, 4, 0], 0, { intense: true, body: { x: 0, z: 0, state: 'down' } });
  for (let t = 0; t <= 2; t += 1 / 30) fx.draw(t);
  assert.ok(fx.marks.length > 4 && fx.marks.every(m => Math.abs(m.y - 3.026) < 1e-6 || Math.abs(m.y - 1.026) < 1e-6));
  fx.dispose();
});

test('reduced and off never trail, pool or stain, and toggles leave nothing behind', () => {
  for (const level of ['reduced', 'off']) {
    const fx = new HitEffects(new Group(), () => 0, { level, random: seeded(2) });
    const body = { x: 0, z: 0, state: 'down' };
    fx.burst([0, 1, 0], [-1, 1, 0], 0, { intense: true, body });
    assert.equal(fx.drops.length, level === 'reduced' ? 4 : 0);
    for (let t = 0; t <= 3; t += .05) { body.x = t; fx.draw(t); }
    assert.equal(fx.marks.length + fx.stains.count + fx.settling.length + fx.droplets.count, 0);
    fx.dispose();
  }
  const fx = new HitEffects(new Group(), () => 0, { level: 'full', random: seeded(5) });
  const body = { x: 0, z: 0, state: 'down' };
  fx.burst([0, 1, 0], [-1, 1, 0], 0, { intense: true, body });
  body.x = 1;
  fx.draw(.2);
  assert.ok(fx.drops.some(p => p.trail));
  fx.setLevel('reduced');
  body.x = 2;
  for (let t = .2; t <= 2; t += .05) fx.draw(t);
  assert.equal(fx.marks.length + fx.stains.count + fx.settling.length + fx.droplets.count, 0);
  fx.dispose();
});
