// Overkill gore: bigger blood volume, arterial spurts after fatal hits, and meat/brain/bone gibs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { HitEffects, GORE_BUDGET } from '../../public/golf/js/hit-effects.js';
import { goreProfile } from '../../public/golf/js/gore-profile.js';
import { seeded } from './drive-helpers.mjs';

const step = (fx, from, to, fps = 60) => { for (let t = from; t <= to + 1e-9; t += 1 / fps) fx.draw(t); };

test('overkill gore throws far more blood than the original baseline', () => {
  const rifle = goreProfile('rifle', { distance: 10, part: 'head' });
  const pistol = goreProfile('pistol', { distance: 10, part: 'torso' });
  assert.ok(rifle.drops >= 25 && rifle.exitDrops >= 150 && rifle.exitMist >= 40, 'rifle headshot volume');
  assert.ok(pistol.drops >= 15 && pistol.exitDrops >= 45 && pistol.exitMist >= 15, 'pistol volume');
  assert.ok(rifle.exitWound >= .1 && pistol.exitWound >= .05, 'larger exit wounds');
  assert.ok(goreProfile('shotgun', { distance: 2, pellets: 8 }).bleed >= 1.4, 'buckshot bleed');
  assert.ok(GORE_BUDGET.drops >= 900 && GORE_BUDGET.gibs >= 200, 'larger budgets');
});

test('fatal headshots throw meat, brain and bone gibs that bounce, settle and fade', () => {
  const parent = new Group();
  const fx = new HitEffects(parent, () => 0, { random: seeded(31) });
  const body = { x: 0, z: 0, state: 'down' };
  fx.burst([0, 1.5, 0], [-5, 1.5, 0], 0, { weapon: 'rifle', intense: true, part: 'head', body });
  assert.ok(fx.gibBits.length >= 12, 'a proper spray of chunks');
  const kinds = fx.gibBits.reduce((a, g) => { a[g.kind] = (a[g.kind] ?? 0) + 1; return a; }, {});
  assert.ok(kinds.meat > 0 && kinds.brain > 0 && kinds.bone > 0, 'meat, brain and bone');
  assert.ok(fx.gibBits.every((g) => g.r >= .02 && g.r < .1));
  fx.draw(0);
  assert.equal(fx.gibMesh.count, fx.gibBits.length);
  step(fx, 1 / 60, 5.0);
  assert.ok(fx.gibBits.length > 0 && fx.gibBits.every((g) => g.settled), 'all chunks come to rest');
  assert.ok(fx.gibBits.every((g) => Math.abs(g.y - g.r * .55 - .018) < .12));
  step(fx, 5.1, 420, 10);
  assert.equal(fx.gibBits.length, 0);
  assert.equal(fx.gibMesh.count, 0);
  fx.dispose();
  assert.equal(parent.children.length, 0);
});

test('gibs respect their budget under sustained fire and children never get any', () => {
  const fx = new HitEffects(new Group(), () => 0, { random: seeded(17) });
  for (let i = 0; i < 120; i++) {
    fx.burst([(i % 5), 1.3, (i % 3)], [-5, 1.3, 0], i * .04, { weapon: i % 2 ? 'shotgun' : 'rifle', intense: true, part: 'head' });
    fx.draw(i * .04);
  }
  assert.ok(fx.gibBits.length <= GORE_BUDGET.gibs && fx.gibMesh.count <= GORE_BUDGET.gibs);
  fx.clear();
  assert.equal(fx.gibBits.length, 0);
  assert.equal(fx.gibMesh.count, 0);
  fx.burst([0, 1, 0], [-3, 1, 0], 1, { weapon: 'shotgun', intense: true, body: { child: true, x: 0, z: 0, state: 'down' } });
  assert.equal(fx.gibBits.length, 0, 'no gore on children');
  fx.dispose();
});

test('fatal hits keep spurting blood briefly after the shot', () => {
  const fx = new HitEffects(new Group(), () => 0, { random: seeded(44) });
  const body = { x: 0, z: 0, state: 'down' };
  fx.burst([0, 1.2, 0], [-4, 1.2, 0], 0, { weapon: 'pistol', intense: true, body });
  const first = fx.spawned;
  step(fx, 0, 1.2);
  assert.ok((fx.settling[0]?.spurts ?? 0) >= 3, 'several arterial spurts over the first second');
  assert.ok(fx.spawned > first + 30, 'additional arterial drops after the initial burst');
  fx.dispose();
});
