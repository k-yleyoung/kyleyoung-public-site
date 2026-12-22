import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Color, Group, Matrix4, Vector3 } from 'three';
import { HitEffects, GORE_BUDGET, isChild } from '../../public/golf/js/hit-effects.js';
import { goreProfile } from '../../public/golf/js/gore-profile.js';
import { wallAlong, vehicleAlong } from '../../public/golf/js/gore-surfaces.js';
import { hurtPose } from '../../public/golf/js/gore-pose.js';
import { People } from '../../public/golf/js/people.js';
import { seeded } from './drive-helpers.mjs';
import { ShaderLib } from 'three';
import '../../public/golf/js/gfx-environment.js';
import { weatherUniforms } from '../../public/golf/js/weather-light.js';

const matrixAt = (mesh, i) => { const m = new Matrix4(); mesh.getMatrixAt(i, m); return m; };
const at = (mesh, i) => new Vector3().setFromMatrixPosition(matrixAt(mesh, i));
const finite = mesh => Array.from({ length: mesh.count }, (_, i) => matrixAt(mesh, i).elements.every(Number.isFinite)).every(Boolean);
const run = (fx, from, to, step = 1 / 60, each = null) => { for (let t = from; t <= to + 1e-9; t += step) { each?.(t); fx.draw(t); } };

// A house whose west wall is the plane x = 1.5 (z from -5 to 5), 6 m tall.
const house = { poly: [[1.5, -5], [10, -5], [10, 5], [1.5, 5]], height: 6, kind: 'house' };
const inside = (x, z) => x >= 1.5 && x <= 10 && z >= -5 && z <= 5;
const world = { buildingAt: (x, z) => (inside(x, z) ? house : null), terrainHeightAt: () => 0, heightAt: () => 0 };

test('a gunshot sprays out of the exit along the shot, with backspatter and mist at the entry', () => {
  const fx = new HitEffects(new Group(), () => 0, { random: seeded(3) });
  fx.burst([0, 1.2, 0], [-6, 1.2, 0], 0, { weapon: 'rifle', part: 'torso' });
  const forward = fx.drops.filter(p => p.vx > .5), back = fx.drops.filter(p => p.vx < -.5);
  assert.ok(forward.length > 2 * back.length && back.length >= 2);
  assert.ok(back.filter(p => p.kind === 'speck').every(p => p.r < .007));
  assert.ok(fx.mists.length >= 6);
  run(fx, 0, 3);
  assert.ok(finite(fx.droplets) && finite(fx.stains));
  assert.equal(fx.drops.length, 0);
  assert.equal(fx.mists.length, 0);
  const marks = fx.marks.filter(m => m.kind === 'drop' || m.kind === 'speck');
  assert.ok(marks.length >= 12);
  // Most of the blood lands beyond the victim, the far reach a couple of metres out.
  assert.ok(marks.filter(m => m.x > .2).length > marks.length * .6);
  assert.ok(Math.max(...marks.map(m => m.x)) > 1.2);
  assert.ok(marks.every(m => Math.abs(m.y - .018) < 1e-9 && m.stretch >= 1));
  fx.dispose();
});

test('weapon, range and body part decide how much blood a hit throws', () => {
  const p = (weapon, o) => ({ ...goreProfile(weapon, o) });
  const torso = p('rifle', { distance: 10, part: 'torso' }), head = p('rifle', { distance: 10, part: 'head' });
  assert.ok(head.exitDrops > 1.5 * torso.exitDrops && head.exitMist > 2 * torso.exitMist && head.exitWound > torso.exitWound);
  assert.ok(p('rifle', { distance: 10, part: 'leg' }).bleed < torso.bleed);
  assert.ok(p('pistol', { distance: 10 }).exitDrops < torso.exitDrops);
  assert.ok(p('pistol', { distance: 55 }).exitSpeed < p('pistol', { distance: 5 }).exitSpeed);
  // Buckshot tears through only up close; at range it peppers.
  assert.ok(p('shotgun', { distance: 2 }).exit > .4 && p('shotgun', { distance: 9 }).exit === 0);
  assert.ok(p('shotgun', { distance: 12 }).spread > p('shotgun', { distance: 3 }).spread);
  const fist = p('fist', { distance: 1 });
  assert.ok(fist.blunt && fist.exit === 0 && fist.drops < 6);
  assert.ok(p('vehicle', { speed: 20 }).drops > p('vehicle', { speed: 5 }).drops);
  assert.equal(p('mystery').kind, 'pistol');
  assert.equal(p('mystery', { light: true }).kind, 'fist');
});

test('a sliding body leaves evenly spaced drips that match at any frame rate', () => {
  function slide(fps) {
    const fx = new HitEffects(new Group(), () => 0, { random: seeded(9) });
    const body = { x: 0, z: 0, state: 'down' };
    fx.burst([0, 1, 0], [-2, 1, 0], 0, { intense: true, body });
    run(fx, 0, 2.5, 1 / fps, (t) => { body.x = Math.min(.8, t) * 2.2; });
    return fx.marks.filter(m => m.kind === 'trail');
  }
  const slow = slide(20), fast = slide(120);
  assert.equal(slow.length, 5);
  assert.equal(fast.length, slow.length);
  for (const m of slow) assert.ok(fast.some(n => Math.hypot(n.x - m.x, n.z - m.z) < .03));
  const xs = slow.map(m => m.x).sort((a, b) => a - b);
  assert.ok(xs[0] > .2 && xs.at(-1) < 1.9);
  assert.ok(slow.every(m => Math.abs(m.z) < .1 && m.stretch >= 1));
});

test('a pool grows for half a minute under a body at rest, creeps downhill and dries darker', () => {
  const fx = new HitEffects(new Group(), x => x * .2, { random: seeded(21) });
  const body = { x: 0, z: 0, state: 'down' };
  fx.burst([0, 1, 0], [0, 1, -2], 0, { intense: true, body, weapon: 'pistol' });
  run(fx, 0, 1.5, 1 / 30);
  const pool = fx.marks.find(m => m.kind === 'pool');
  assert.ok(pool && pool.flow > 0 && pool.fx < -.9);
  assert.ok(pool.skew >= .7 && pool.skew <= 1.3 && !fx.marks.some(m => m.kind === 'lobe')); // one pool, spreading unevenly
  const rendered = (m) => {
    const color = new Color();
    fx.pools.getColorAt(m.slot, color);
    const scale = new Vector3().setFromMatrixScale(matrixAt(fx.pools, m.slot));
    return { position: at(fx.pools, m.slot), color, scale };
  };
  run(fx, 1.6, 4, 1 / 30);
  const early = rendered(pool);
  run(fx, 4.1, 40, 1 / 10);
  const late = rendered(pool);
  // Grows slowly: a fraction of its size after a few seconds, nearly all of it after 40.
  assert.ok(early.scale.y < late.scale.y * .5);
  assert.ok(late.scale.y > pool.size * pool.aspect * .85);
  assert.ok(late.position.x < early.position.x - .05);
  assert.ok(Math.abs(late.position.y - (late.position.x * .2 + .018)) < .01);
  assert.ok(late.color.r < early.color.r * .8);
  assert.ok(late.color.g / late.color.r > early.color.g / early.color.r * 2);
  assert.ok(finite(fx.pools));
  // Someone who gets back up stops the pool growing where it is.
  const fx2 = new HitEffects(new Group(), () => 0, { random: seeded(4) });
  const hurt = { x: 0, z: 0, state: 'down' };
  fx2.burst([0, 1, 0], [-2, 1, 0], 0, { body: hurt, weapon: 'pistol' });
  run(fx2, 0, 3, 1 / 30);
  const small = fx2.marks.find(m => m.kind === 'pool');
  assert.ok(small && small.size < .5);
  hurt.state = 'walk';
  run(fx2, 3.1, 30, 1 / 10);
  assert.ok(small.cap > 0 && small.cap < .5);
  fx.dispose();
  fx2.dispose();
});

test('pools fit interior floors and shrink back from ledges instead of overhanging', () => {
  const floors = (x, z, y) => (y >= 2.5 ? 3 : 0) + (x > 1.6 ? -2 : 0);
  const fx = new HitEffects(new Group(), floors, { random: seeded(4) });
  const mark = fx.stain(1.4, 3, 0, 0, 1, 0, true);
  assert.ok(mark && mark.size < .5 && mark.x + mark.size * .42 <= 1.6);
  assert.ok(Math.abs(mark.y - 3.018) < 1e-9);
  assert.equal(fx.stain(1.6, 3, 0, 0, .3, 0, true), null);
  fx.burst([0, 4, 0], [-1, 4, 0], 0, { intense: true, body: { x: 0, z: 0, state: 'down' } });
  run(fx, 0, 3, 1 / 30);
  assert.ok(fx.marks.length > 4 && fx.marks.every(m => Math.abs(m.y - 3.018) < 1e-6 || Math.abs(m.y - 1.018) < 1e-6));
  fx.dispose();
});

test('exit spray marks the wall behind the victim, and heavy drops run down it', () => {
  const wall = wallAlong(world, 0, 1.3, 0, 1, 0, 3);
  assert.ok(wall && Math.abs(wall.t - 1.5) < .02 && wall.nx === -1 && wall.y1 === 6);
  assert.equal(wallAlong(world, 0, 1.3, 0, -1, 0, 3), null);
  const fx = new HitEffects(new Group(), () => 0, { random: seeded(8), world });
  fx.burst([.5, 1.3, 0], [-5, 1.3, 0], 0, { weapon: 'rifle', part: 'head' });
  run(fx, 0, 8);
  const splats = fx.marks.filter(m => m.kind === 'wall');
  assert.ok(splats.length >= 6);
  // One dense exit splash (with its mist halo) where the cone meets the wall, at head height.
  const splash = splats.filter(m => m.size > .35);
  assert.ok(splash.length >= 1 && splash.every(m => m.y > 1 && m.y < 1.4));
  for (const m of splats) {
    assert.ok(Math.abs(m.x - (1.5 - .068)) < .002 && m.y > 0 && m.y < 6 && Math.abs(m.z) < 5);
    // The decal faces back out of the wall.
    assert.ok(new Vector3(0, 0, 1).applyQuaternion(m.q).distanceTo(new Vector3(-1, 0, 0)) < 1e-6);
  }
  const runs = fx.marks.filter(m => m.kind === 'run');
  assert.ok(runs.length >= 1);
  const r = runs[0];
  const length = new Vector3().setFromMatrixScale(matrixAt(fx.smears, r.slot)).y;
  assert.ok(length > r.size && at(fx.smears, r.slot).y < r.top);
  // No building, no wall marks: the same spray lands on the ground.
  const open = new HitEffects(new Group(), () => 0, { random: seeded(8) });
  open.burst([.5, 1.3, 0], [-5, 1.3, 0], 0, { weapon: 'rifle', part: 'head' });
  run(open, 0, 8);
  assert.equal(open.marks.filter(m => m.kind === 'wall').length, 0);
  fx.dispose();
  open.dispose();
});

test('a run-over marks the bumper, bonnet and windscreen, and the blood rides with the car', () => {
  const car = { kind: 'car', x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, speed: 15 };
  const hit = vehicleAlong(null, [0, .6, -6], [0, 0, 1], 8, car);
  assert.ok(hit && Math.abs(hit.point.z + 2.3) < .01 && hit.normal.z < -.99);
  const fx = new HitEffects(new Group(), () => 0, { random: seeded(6) });
  fx.burst([0, .9, -2.6], [0, 1.2, -1.6], 0, { weapon: 'vehicle', speed: 15, vehicle: car, intense: true });
  run(fx, 0, .5);
  const marks = fx.marks.filter(m => m.vehicle === car);
  assert.ok(marks.length >= 10);
  const local = marks.map(m => new Vector3().setFromMatrixPosition(m.local));
  assert.ok(local.some(p => p.y > 1.2 && p.z < 0)); // bonnet top or windscreen
  assert.ok(local.some(p => p.y < 1 && Math.abs(p.z + 2.3) < .05)); // the front
  assert.ok(local.every(p => p.z < 0)); // all on the front half
  const before = marks.map(m => at(m.batch, m.slot));
  car.x += 10;
  car.heading = Math.PI / 2;
  fx.draw(.6);
  const after = marks.map(m => at(m.batch, m.slot));
  for (let i = 0; i < marks.length; i++) {
    // Turned a quarter: local -Z (the front) now points along +X.
    assert.ok(Math.abs(after[i].x - (10 - local[i].z)) < .02 && Math.abs(after[i].y - before[i].y) < .02);
  }
  // A slow bump only marks the bumper.
  const fx2 = new HitEffects(new Group(), () => 0, { random: seeded(6) });
  const slow = { ...car, x: 0, heading: 0, speed: 3 };
  fx2.burst([0, .9, -2.6], [0, 1.2, -1.6], 0, { weapon: 'vehicle', speed: 3, vehicle: slow });
  run(fx2, 0, .5);
  const bumps = fx2.marks.filter(m => m.vehicle === slow).map(m => new Vector3().setFromMatrixPosition(m.local));
  assert.ok(bumps.length >= 2 && bumps.every(p => p.y < 1.3));
  fx.dispose();
  fx2.dispose();
});

test('wounds stay on the body part that was hit and soak outward into the clothing', () => {
  const people = new People(4);
  const pose = (t, x) => { people.begin(t); people.add({ id: 1, x, y: 0, z: 0, heading: 0, anim: 'idle', t }); people.end(); };
  pose(0, 0);
  const torso = new Vector3().setFromMatrixPosition(matrixAt(people.parts.torso, 0));
  const fx = new HitEffects(new Group(), () => 0, { random: seeded(12), people });
  const body = { x: 0, z: 0, state: 'stand' };
  const chest = [0, torso.y + .3, 0];
  fx.burst(chest, [0, torso.y + .3, 8], 0, { weapon: 'pistol', part: 'torso', body, distance: 8 });
  const w = fx.wounds;
  assert.ok(w.count >= 1 && w.wounds.every(x => x.part === 'torso'));
  fx.draw(.05);
  const holes = w.holes;
  assert.ok(holes.count >= 1 && finite(holes));
  // The entry is on the shooter's side (+Z) of the chest, near where the shot struck.
  const entry = at(holes, 0);
  assert.ok(entry.z > .05 && Math.abs(entry.y - chest[1]) < .05 && Math.abs(entry.x) < .05);
  // The person walks 5 m: the wound goes with them.
  for (let t = .1; t <= 6; t += .1) { pose(t, Math.min(5, t)); body.x = Math.min(5, t); fx.draw(t); }
  const moved = at(holes, 0);
  assert.ok(Math.abs(moved.x - entry.x - 5) < .06 && Math.abs(moved.z - entry.z) < .06);
  // The clothing has soaked: several growing blots, largest after a while.
  assert.ok(w.soaks.count >= 2);
  const worst = fx.woundOf(body);
  assert.equal(worst.part, 'torso');
  // Someone gone from view for a while loses their wounds (a respawn starts clean).
  for (let t = 6.1; t <= 9; t += .1) { people.begin(t); people.end(); fx.draw(t); }
  assert.equal(w.count, 0);
  assert.equal(holes.count, 0);
  fx.dispose();
  people.dispose();
});

test('the wounded press a hand to the wound or favour a hurt leg; the dead and the unhurt do not', () => {
  const people = new People(4);
  const bodies = [{ x: 0, z: 0, state: 'walk' }, { x: 3, z: 0, state: 'walk' }, { x: 6, z: 0, state: 'down' }];
  const pose = (t) => {
    people.begin(t);
    bodies.forEach((b, i) => people.add({ id: i + 1, x: b.x, y: 0, z: 0, heading: 0, anim: 'idle', t }));
    people.end();
  };
  pose(0);
  const torso = new Vector3().setFromMatrixPosition(matrixAt(people.parts.torso, 0));
  const fx = new HitEffects(new Group(), () => 0, { random: seeded(5), people });
  fx.burst([0, torso.y + .25, 0], [0, torso.y + .25, 8], 0, { weapon: 'pistol', part: 'torso', body: bodies[0], distance: 8 });
  fx.burst([3, .62, 0], [3, .62, 8], 0, { weapon: 'pistol', part: 'leg', body: bodies[1], distance: 8 });
  fx.burst([6, torso.y + .25, 0], [6, torso.y + .25, 8], 0, { weapon: 'rifle', part: 'torso', body: bodies[2], intense: true });
  fx.draw(.05);
  assert.equal(fx.hurtOf(bodies[0]), null); // the flinch plays first
  for (let t = .1; t <= 1.6; t += .1) { pose(t); fx.draw(t); }
  const base = () => ({ bodyY: 0, torsoRx: 0, torsoRy: 0, headRx: 0, headRy: 0, armL: [.02, -.08], armR: [.02, .08],
    elbowL: .12, elbowR: .12, legL: [.3, -.02], legR: [.3, .02], kneeL: .6, kneeR: .6 });
  const chest = fx.hurtOf(bodies[0]);
  assert.ok(chest && chest.part === 'torso' && chest.weight > .9 && chest.height > .3);
  const a = base();
  hurtPose(a, chest, 'walk', 0);
  const hand = chest.lateral > .35 ? 1 : chest.lateral < -.35 ? -1 : 1;
  const arm = hand > 0 ? a.armR : a.armL, elbow = hand > 0 ? a.elbowR : a.elbowL;
  assert.ok(arm[0] > .3 && elbow > 1.4 && a.torsoRx > .1);
  assert.ok(hand > 0 ? arm[1] < 0 : arm[1] > 0); // across the body
  const leg = fx.hurtOf(bodies[1]);
  assert.ok(leg && (leg.part === 'thigh' || leg.part === 'shin'));
  const b = base();
  hurtPose(b, leg, 'walk', 0);
  const knee = leg.side > 0 ? b.kneeR : b.kneeL, other = leg.side > 0 ? b.kneeL : b.kneeR;
  assert.ok(knee < .4 && other === .6 && b.torsoRx > .1);
  // The dead, the unhurt and anyone lying down are left alone.
  assert.equal(fx.hurtOf(bodies[2]), null);
  assert.equal(fx.hurtOf({ x: 9, z: 0 }), null);
  const c = base();
  hurtPose(c, chest, 'down', 0);
  assert.deepEqual(c, base());
  // It fades within a minute and a half.
  for (let t = 2; t <= 92; t += 2) { pose(t); fx.draw(t); }
  assert.equal(fx.hurtOf(bodies[0]), null);
  fx.dispose();
  people.dispose();
});

test('children are never shown with any blood or wounds', () => {
  assert.ok(isChild({ child: true }) && isChild({ age: 9 }) && isChild({ minor: true }));
  assert.ok(!isChild({ age: 30 }) && !isChild(null));
  const fx = new HitEffects(new Group(), () => 0, { random: seeded(1) });
  for (const body of [{ child: true, x: 0, z: 0, state: 'down' }, { age: 8, x: 0, z: 0, state: 'down' }]) {
    fx.burst([0, 1, 0], [-3, 1, 0], 0, { weapon: 'shotgun', intense: true, body });
  }
  fx.burst([0, 1, 0], [-3, 1, 0], 0, { weapon: 'rifle', child: true });
  run(fx, 0, 5, 1 / 20);
  assert.equal(fx.drops.length + fx.mists.length + fx.marks.length + fx.settling.length, 0);
  fx.dispose();
});

test('budgets hold under sustained fire, old blood fades away and nothing is left over', () => {
  const parent = new Group();
  const fx = new HitEffects(parent, x => x * .1, { random: seeded(17), world });
  for (let i = 0; i < 150; i++) {
    const t = i * .05;
    fx.burst([(i % 7) - 3, 1.2, (i % 5) - 2], [-6, 1.2, 0], t, { weapon: ['pistol', 'shotgun', 'rifle'][i % 3], intense: i % 4 === 0,
      body: i % 4 === 0 ? { x: (i % 7) - 3, z: (i % 5) - 2, state: 'down' } : null, part: i % 6 === 0 ? 'head' : 'torso' });
    fx.draw(t);
    assert.ok(fx.drops.length <= GORE_BUDGET.drops && fx.mists.length <= GORE_BUDGET.mist);
  }
  run(fx, 7.5, 20, 1 / 20);
  for (const [mesh, cap] of [[fx.stains, GORE_BUDGET.stains], [fx.pools, GORE_BUDGET.pools], [fx.smears, GORE_BUDGET.smears], [fx.spatter, GORE_BUDGET.spatter]]) {
    assert.ok(mesh.count <= cap && finite(mesh));
  }
  assert.ok(fx.marks.length > 100);
  // Blood lingers for minutes (pools longest) and then fades out completely.
  run(fx, 20, 120, 1);
  assert.ok(fx.marks.some(m => m.kind === 'pool'));
  run(fx, 120, 420, 1);
  assert.equal(fx.marks.length, 0);
  assert.equal(fx.stains.count + fx.pools.count + fx.smears.count + fx.spatter.count + fx.droplets.count, 0);
  fx.dispose();
  assert.equal(parent.children.length, 0);
});

test('gore is always on: there is no setting, stored or shown', () => {
  const store = new Map([['golf.hitEffects', 'off']]);
  const saved = globalThis.localStorage;
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  try {
    const fx = new HitEffects(new Group(), () => 0, { random: seeded(2), level: 'off' });
    fx.setLevel('off');
    assert.equal(fx.level, 'full');
    fx.burst([0, 1, 0], [-1, 1, 0], 0, {});
    assert.ok(fx.drops.length > 0);
    assert.equal(store.get('golf.hitEffects'), 'off'); // never written
    fx.dispose();
  } finally {
    globalThis.localStorage = saved;
  }
  const hud = readFileSync(new URL('../../public/golf/js/hud-roam.js', import.meta.url), 'utf8');
  const roam = readFileSync(new URL('../../public/golf/js/roam.js', import.meta.url), 'utf8');
  assert.ok(!/hit-effects'|Hit effects|HIT_EFFECTS/.test(hud));
  assert.ok(!/'hit-effects'|setLevel/.test(roam));
});

test('fatal pools are large and glossy, clot dark from the rim, and landings throw satellite drops', () => {
  const fx = new HitEffects(new Group(), () => 0, { random: seeded(31) });
  const body = { x: 0, z: 0, state: 'down' };
  fx.burst([0, 1, 0], [-6, 1, 0], 0, { intense: true, body, weapon: 'rifle', part: 'torso' });
  run(fx, 0, 6, 1 / 30);
  const pool = fx.marks.find(m => m.kind === 'pool');
  assert.ok(pool && pool.size >= 1.3 && pool.grow >= 10);
  // The wet film reflects the sky (gloss) and clots (goreInfo.w) over a minute or two.
  const { z: gloss, w: clots } = fx.pools.material.userData.dials;
  assert.deepEqual([gloss, clots], [1, 1]);
  assert.equal(new Set([fx.pools, fx.stains, fx.smears, fx.spatter, fx.prints].map((m) => m.material.customProgramCacheKey())).size, 1, 'one program for all wet decals');
  const clot = () => fx.pools.userData.goreInfo.array[pool.slot * 4 + 3];
  const early = clot();
  run(fx, 6.5, 90, 1);
  assert.ok(early < .12 && clot() > .65);
  // Fast drops leave small streaked satellites ahead of their splats.
  const satellites = fx.marks.filter(m => m.kind === 'speck' && m.tile === 1);
  assert.ok(satellites.length >= 3 && satellites.every(m => m.size < .04 && m.stretch > 1.2));
  fx.dispose();
});

test('anyone who walks or drives through a wet pool prints it onward, fainter with every step', () => {
  const walker = { x: -.3, z: 0, state: 'walk' };
  const car = { kind: 'car', x: -.2, y: 0, z: 12, heading: Math.PI / 2, speed: 8 };
  const host = { vehicles: new Map([[1, car]]), systems: {}, player: null, vviews: { dims: { car: { length: 4.6, width: 1.85, height: 1.5 } } } };
  const fx = new HitEffects(new Group(), () => 0, { random: seeded(14), host, walkers: () => [walker] });
  fx.stain(0, 0, 0, 0, 1.4, 0, true, { flowing: true, grow: .5 });
  fx.stain(0, 0, 12, 0, 1.6, 0, true, { flowing: true, grow: .5 });
  run(fx, 0, 3, 1 / 30);
  assert.equal(fx.marks.filter(m => m.kind === 'print' || m.kind === 'tyre').length, 0); // standing in it
  run(fx, 3, 11, 1 / 30, (t) => { walker.x = -.3 + (t - 3) * 1.3; car.x = -.2 + (t - 3) * 6; });
  const prints = fx.marks.filter(m => m.kind === 'print').sort((a, b) => a.x - b.x);
  assert.ok(prints.length >= 6 && prints.length <= 14);
  assert.ok(prints[0].x > .35 && prints.every(m => Math.abs(m.z) < .15 && m.batch === fx.prints));
  for (let i = 1; i < prints.length; i++) {
    assert.ok(Math.sign(prints[i].z) !== Math.sign(prints[i - 1].z)); // left, right, left...
    assert.ok(prints[i].alpha < prints[i - 1].alpha); // fainter each step
    assert.ok(Math.abs(prints[i].x - prints[i - 1].x - .7) < .08);
  }
  const tyres = fx.marks.filter(m => m.kind === 'tyre');
  const left = tyres.filter(m => m.z > 12), right = tyres.filter(m => m.z < 12);
  assert.ok(left.length >= 10 && left.length <= 40 && left.length === right.length);
  assert.ok(tyres.every(m => Math.abs(Math.abs(m.z - 12) - .705) < .02));
  assert.ok(Math.max(...tyres.map(m => m.x)) > 15 && Math.min(...tyres.map(m => m.alpha)) < .5);
  assert.ok(fx.prints.count <= GORE_BUDGET.prints && finite(fx.prints));
  fx.clear();
  assert.equal(fx.tracks.count, 0);
  fx.dispose();
});

test('indoors, blood marks walls, glass and counter tops, and runs down to the floor', () => {
  // A window wall at x = 1.5 and a counter top 0.9 m up over x -2..-1, z -1..1.
  const cast = (ro, rd, max) => {
    let best = null;
    if (rd[0] > 1e-6) {
      const t = (1.5 - ro[0]) / rd[0], y = ro[1] + rd[1] * t;
      if (t > 0 && t <= max && y > 0 && y < 2.6) best = { t, point: [1.5, y, ro[2] + rd[2] * t], normal: [-1, 0, 0], kind: 'prop', material: 'glass' };
    }
    if (rd[1] < -1e-6) {
      const t = (.9 - ro[1]) / rd[1], x = ro[0] + rd[0] * t, z = ro[2] + rd[2] * t;
      if (t > 0 && t <= max && (!best || t < best.t) && x > -2 && x < -1 && Math.abs(z) < 1) best = { t, point: [x, .9, z], normal: [0, 1, 0], kind: 'prop', material: 'wood' };
    }
    return best;
  };
  const fx = new HitEffects(new Group(), () => 0, { random: seeded(8), cast });
  fx.burst([.6, 1.3, 0], [-5, 1.3, 0], 0, { weapon: 'rifle', part: 'head' });
  fx.burst([-1.5, 1.35, 0], [-1.5, 1.35, 6], 0, { weapon: 'pistol', part: 'torso' });
  run(fx, 0, 9);
  const glass = fx.marks.filter(m => m.kind === 'wall');
  assert.ok(glass.length >= 8 && glass.every(m => Math.abs(m.x - 1.496) < .003 && m.y > 0 && m.y < 2.6));
  assert.ok(glass.some(m => m.size > .3)); // the exit splash
  const runs = fx.marks.filter(m => m.kind === 'run');
  assert.ok(runs.length >= 2 && runs.every(r => r.top - r.run >= -.001));
  const counter = fx.marks.filter(m => (m.kind === 'drop' || m.kind === 'speck') && Math.abs(m.y - .904) < .002);
  assert.ok(counter.length >= 1 && counter.every(m => m.x > -2.05 && m.x < -.95));
  assert.ok(new Vector3(0, 0, 1).applyQuaternion(counter[0].q).y > .99);
  fx.dispose();
});

test("the player's own blood stays until they heal or change clothes, and goes indoors with them", () => {
  const people = new People(4), room = new People(4);
  const me = { x: 0, y: 0, z: 0, mode: 'foot', health: 100 };
  const host = { player: me, people, systems: {}, wardrobe: { top: 1 } };
  let shown = true;
  const pose = (t) => { people.begin(t); if (shown) people.add({ id: 'local-avatar', x: me.x, y: 0, z: me.z, heading: 0, anim: 'idle', t }); people.end(); };
  pose(0);
  const torso = new Vector3().setFromMatrixPosition(matrixAt(people.parts.torso, 0));
  const fx = new HitEffects(new Group(), () => 0, { random: seeded(19), host });
  fx.burst([0, torso.y + .3, 0], [0, torso.y + .3, 8], 0, { weapon: 'pistol', part: 'torso', distance: 8 }); // no body: it is me
  me.health = 55;
  for (let t = .05; t <= 5; t += .05) { pose(t); fx.draw(t); }
  const w = fx.wounds;
  assert.ok(w.count >= 1 && w.holes.count >= 1 && w.soaks.count >= 3);
  const hurt = fx.hurtOf(me);
  assert.ok(hurt && hurt.weight > .8 && hurt.hand);
  assert.ok(w.owners[0].handBlood > .6); // the hand pressed to it is bloody
  // Out of sight (in a car, indoors) for a while: still there when the avatar is seen again.
  shown = false;
  for (let t = 5; t <= 12; t += .1) { pose(t); fx.draw(t); }
  assert.ok(w.count >= 1);
  // Indoors, the interior's own HitEffects draws the same wounds on the avatar there.
  const avatar = { x: 3, y: 0, z: 3 };
  const inside = new HitEffects(new Group(), () => 0, { random: seeded(2), people: room, player: () => avatar });
  const roomPose = (t) => { room.begin(t); room.add({ id: 'local-avatar', x: 3, y: 0, z: 3, heading: 0, anim: 'idle', t }); room.end(); };
  roomPose(12); inside.draw(12); roomPose(12.1); inside.draw(12.1);
  assert.ok(inside.wounds.count === w.count && inside.wounds.holes.count >= 1);
  assert.ok(Math.abs(at(inside.wounds.holes, 0).x - 3) < .3 && Math.abs(at(inside.wounds.holes, 0).z - 3) < .3);
  // Back to full health: the holes close and the bleeding stops; the blood stays on the clothes.
  shown = true;
  me.health = 100;
  for (let t = 12.2; t <= 13; t += .1) { pose(t); fx.draw(t); roomPose(t); inside.draw(t); }
  assert.equal(fx.hurtOf(me), null);
  assert.ok(w.count >= 1 && w.holes.count === 0 && w.soaks.count >= 3);
  assert.ok(inside.wounds.holes.count === 0 && inside.wounds.soaks.count >= 3);
  // A change of clothes takes it off, here and indoors.
  host.wardrobe = { top: 2 };
  for (let t = 13.1; t <= 13.5; t += .1) { pose(t); fx.draw(t); roomPose(t); inside.draw(t); }
  assert.equal(w.count, 0);
  assert.equal(inside.wounds.count, 0);
  // Going down and getting up again starts clean too.
  fx.burst([0, torso.y + .3, 0], [0, torso.y + .3, 8], 14, { weapon: 'pistol', part: 'torso', distance: 8 });
  me.health = 40;
  pose(14.1); fx.draw(14.1);
  assert.ok(w.count >= 1);
  me.mode = 'down'; pose(15); fx.draw(15);
  me.mode = 'foot'; me.health = 100; pose(16); fx.draw(16);
  assert.equal(w.count, 0);
  fx.dispose(); inside.dispose(); people.dispose(); room.dispose();
});

test('wounds sit on the body as it is drawn: a belly carries the entry forward, the back stays put', () => {
  const people = new People(4);
  people.enableDetail();
  const shape = people.parts.torso.geometry.attributes.aBody;
  assert.ok(shape, 'people.js writes per-instance torso shaping (aBody)');
  const pose = (t) => {
    people.begin(t);
    people.add({ id: 1, x: 0, y: 0, z: 0, heading: 0, anim: 'idle', t });
    people.add({ id: 2, x: 3, y: 0, z: 0, heading: 0, anim: 'idle', t });
    people.end();
    shape.array.set([1, 0, 0, 0], 4); // the second person has a full belly (person-material.js)
  };
  pose(0);
  const hip = new Vector3().setFromMatrixPosition(matrixAt(people.parts.torso, 0)).y;
  const fx = new HitEffects(new Group(), () => 0, { random: seeded(4), people });
  const bodies = [{ x: 0, z: 0, state: 'stand' }, { x: 3, z: 0, state: 'stand' }];
  // Shot through the belly from the front (local -Z faces forward at heading 0).
  for (const b of bodies) fx.burst([b.x, hip + .15, -.1], [b.x, hip + .15, -8], 0, { weapon: 'pistol', part: 'torso', body: b, distance: 8 });
  fx.draw(.05);
  const holes = Array.from({ length: fx.wounds.holes.count }, (_, i) => at(fx.wounds.holes, i));
  const front = (x) => holes.filter(p => Math.abs(p.x - x) < .2).sort((a, b) => a.z - b.z)[0];
  const back = (x) => holes.filter(p => Math.abs(p.x - x) < .2).sort((a, b) => b.z - a.z)[0];
  assert.equal(holes.length, 4);
  const lean = front(0).z - front(3).z;
  assert.ok(lean > .028 && lean < .042, `the entry rides the belly forward (${lean.toFixed(3)} m)`);
  assert.ok(Math.abs(back(0).z - back(3).z) < .004, 'the exit on the back is where it was');
  fx.dispose();
  people.dispose();
});

test('pools reflect the shared sky and environment probe outdoors, and the room indoors', () => {
  const weather = weatherUniforms();
  const host = { view: { textures: { weatherUniforms: weather } }, player: null, systems: {} };
  const compile = (material) => {
    const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
    material.onBeforeCompile(shader, null);
    return shader;
  };
  const street = new HitEffects(new Group(), () => 0, { random: seeded(2), host });
  const pool = compile(street.pools.material);
  // The very same uniform objects the weather and the sky dome update, not copies.
  for (const key of ['uZenith', 'uHorizon', 'uGfxSun', 'uGfxSunLight', 'uGfxHaze', 'uGfxCloud', 'uGfxGlow']) {
    assert.equal(pool.uniforms[key], weather[key], key);
  }
  assert.match(pool.fragmentShader, /vec3 matEnvironment\(vec3 R, float rough, vec3 sky\)\s*{\s*if \(uGfxHaze/);
  assert.match(pool.fragmentShader, /goreEnv = matEnvironment\(goreR/);
  const room = compile(new HitEffects(new Group(), () => 0, { random: seeded(2) }).pools.material);
  assert.equal(room.uniforms.uGfxHaze.value, 0);
  street.dispose();
});
