// Gunfire effects (combat-fx.js), interior shots and hit flinches (combat-play.js, impact-motion.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { SURFACE } from '../../public/golf/js/config.js';
import { CombatFx, CombatParticles, FX, IMPACT_MATERIALS, impactSurface } from '../../public/golf/js/combat-fx.js';
import { HANDLING } from '../../public/golf/js/combat-handling.js';
import { interiorRay, recordHit, hitFor } from '../../public/golf/js/combat-play.js';
import { hitFlinch } from '../../public/golf/js/impact-motion.js';
import { combatWorld } from './combat-helpers.mjs';

const GROUND = 10;

test('impacts know what they struck: wall, roof, bark, ground cover and water', () => {
  const world = combatWorld({ paint: (x) => (x > 40 ? SURFACE.ROAD : x < -40 ? SURFACE.SAND : SURFACE.ROUGH) });
  const wall = impactSurface(world, [20.05, GROUND + 2, 15], [1, 0, 0], 'building');
  assert.equal(wall.material, 'siding', 'a house is clad');
  assert.ok(wall.normal[0] < -0.99, 'the wall faces the shooter');
  const brick = impactSurface(combatWorld({ buildings: [{ id: 2, poly: [[20, 10], [30, 10], [30, 20], [20, 20]], height: 6, ridge: 6, roof: 'flat', kind: 'commercial' }] }),
    [25, GROUND + 2, 10.02], [0, 0, 1], 'building');
  assert.equal(brick.material, 'brick');
  assert.ok(brick.normal[2] < -0.99);
  const roof = impactSurface(world, [25, GROUND + 5.95, 15], [0, -1, 0], 'building');
  assert.deepEqual(roof.normal, [0, 1, 0]);
  const bark = impactSurface(world, [0, GROUND + 1, 29.7], [0, 0, 1], 'trunk');
  assert.equal(bark.material, 'bark');
  assert.ok(bark.normal[2] < -0.9);
  assert.equal(impactSurface(world, [0, GROUND, 0], [0, -1, 0], 'ground').material, 'grass');
  assert.equal(impactSurface(world, [60, GROUND, 0], [0, -1, 0], 'ground').material, 'asphalt');
  assert.equal(impactSurface(world, [-60, GROUND, 0], [0, -1, 0], 'ground').material, 'sand');
  for (const m of ['asphalt', 'brick', 'siding', 'bark', 'grass', 'sand', 'water', 'metal', 'glass', 'plaster']) assert.ok(IMPACT_MATERIALS.includes(m));
});

test('particles are written once at birth and expire on the clock', () => {
  const P = new CombatParticles(8);
  for (let i = 0; i < 10; i++) P.emit(FX.PUFF, 0, 1, 0, 0, 1, 0, 1, 0.5, 0.1, 0.2, 0, 1, 1, 1, 1, 1, 0.3);
  assert.equal(P.alive(1.2), 8, 'the ring buffer holds its capacity');
  P.update(1.2);
  assert.equal(P.mesh.visible, true);
  assert.equal(P.alive(1.6), 0);
  P.update(1.6);
  assert.equal(P.mesh.visible, false, 'nothing to draw once all are spent');
  P.emit(FX.SPARK, NaN, 0, 0, 0, 0, 0, 2, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0);
  assert.equal(P.alive(2.1), 0, 'invalid particles are skipped');
  P.dispose();
});

test('a shot flashes at the muzzle, marks the wall, ejects a casing that settles, and the recoil recovers', () => {
  const world = combatWorld();
  const scene = new THREE.Group();
  let r = 0;
  const fx = new CombatFx(scene, { world, floorAt: (x, z) => world.heightAt(x, z), random: () => ((r = (r * 9301 + 49297) % 233280) / 233280) });
  const cam = { pitch: 0.2, yaw: 0 };
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(14, GROUND + 1.7, 15);
  const origin = [15, GROUND + 1.4, 15];
  fx.shot({ weapon: 'pistol', origin, dir: [1, 0, 0], end: [20, GROUND + 1.4, 15], time: 1, local: true, aiming: true,
    hits: [{ kind: 'world', id: null, point: [20, GROUND + 1.4, 15], surface: 'building', distance: 5, damage: 0 }] });
  assert.ok(fx.spread() > 0, 'bloom opens the crosshair');
  fx.frame(1, camera, { cam });
  assert.ok(fx.particles.alive(1.01) > 5, 'flash, sparks, smoke, tracer and dust');
  assert.equal(fx.decals.count, 1, 'a bullet hole');
  assert.equal(fx.casings.length, 1);
  for (let t = 1; t < 4; t += 1 / 60) fx.frame(t, camera, { cam });
  const c = fx.casings[0];
  assert.equal(c.rest, true, 'the casing comes to rest');
  assert.ok(Math.abs(c.y - (GROUND + c.kind.r)) < 1e-6, 'on the ground');
  assert.ok(cam.pitch < 0.2 && cam.pitch > 0.2 - HANDLING.pistol.kick, 'the kick leaves a little climb');
  assert.ok(fx.spread() < 1e-3, 'the bloom settles');
  // A shotgun's casing waits for the pump.
  fx.shot({ weapon: 'shotgun', origin, dir: [1, 0, 0], time: 5, local: true, hits: [] });
  fx.frame(5, camera, { cam });
  assert.equal(fx.casings.length, 1);
  fx.frame(5.4, camera, { cam });
  assert.equal(fx.casings.length, 2);
  // Moving indoors clears everything.
  fx.space('interior:1', new THREE.Group(), () => 0);
  assert.equal(fx.decals.count, 0);
  assert.equal(fx.casings.length, 0);
  fx.dispose();
});

test('the drive-by arm shows the right gun along the aim and hides again', () => {
  const fx = new CombatFx(new THREE.Group(), {});
  fx.driveby({ weapon: 'pistol', hand: [1, 1.4, 0], shoulder: [0.4, 1.4, 0], yaw: Math.PI / 2, pitch: 0 });
  assert.equal(fx.rig.group.visible, true);
  assert.equal(fx.rig.guns.pistol.visible, true);
  assert.equal(fx.rig.guns.rifle.visible, false);
  const forward = new THREE.Vector3(1, 0, 0).applyQuaternion(fx.rig.guns.pistol.quaternion);
  assert.ok(forward.x > 0.99, 'the barrel points along the aim (+x for yaw 90 degrees)');
  fx.driveby(null);
  assert.equal(fx.rig.group.visible, false);
  fx.shatter([1, 1.4, 0], [1, 0, 0], 1);
  assert.ok(fx.particles.alive(1.05) > 10, 'the window bursts into glass');
  fx.dispose();
});

test('an interior shot stops at the first wall, the floor or the ceiling', () => {
  const env = { floorAt: () => 0, blocked: (x) => x > 3 };
  const wall = interiorRay(env, 3, [0, 1.4, 0], [1, 0, 0], 20);
  assert.ok(Math.abs(wall.point[0] - 3) < 0.1);
  assert.deepEqual(wall.normal, [-1, 0, 0]);
  const floor = interiorRay(env, 3, [0, 1.4, 0], [0.6, -0.8, 0], 20);
  assert.deepEqual(floor.normal, [0, 1, 0]);
  assert.equal(floor.point[1], 0);
  const ceiling = interiorRay({ floorAt: () => 0, blocked: () => false }, 3, [0, 1.4, 0], [0, 1, 0], 20);
  assert.deepEqual(ceiling.normal, [0, -1, 0]);
  assert.equal(interiorRay({ floorAt: () => 0, blocked: () => false }, 3, [0, 1.4, 0], [1, 0, 0], 5), null);
});

test('a bullet flinch follows where it struck and fades', () => {
  const pose = () => ({ torsoRx: 0, torsoRy: 0, headRx: 0, headRy: 0, headRoll: 0, bodyY: 0, elbowL: 0, elbowR: 0, kneeL: 0, kneeR: 0,
    armL: [0, 0], armR: [0, 0], legL: [0, 0], legR: [0, 0] });
  const hits = new Map();
  // Facing -z (heading 0); shot from the front (the bullet travels +z) on the right side.
  recordHit(hits, 1, 'arm', [0.3, 1.2, -10], [0.3, 1.2, -0.3], 0);
  const h = hitFor(hits, 1, 0.08);
  const p = pose();
  hitFlinch(p, { x: 0, z: 0, hit: h }, 0);
  assert.ok(p.armR[0] < 0 && p.armR[1] > 0, 'the right arm is flung back and out');
  assert.equal(p.armL[0], 0);
  recordHit(hits, 2, 'head', [0, 1.7, -10], [0, 1.7, -0.2], 0);
  const q = pose();
  hitFlinch(q, { x: 0, z: 0, hit: hitFor(hits, 2, 0.08) }, 0);
  assert.ok(q.headRx > 0.2, 'the head snaps back');
  recordHit(hits, 3, 'legs', [-0.1, 0.5, -10], [-0.1, 0.5, -0.2], 0);
  const r = pose();
  hitFlinch(r, { x: 0, z: 0, hit: hitFor(hits, 3, 0.08) }, 0);
  assert.ok(r.kneeL > 0.3 && r.kneeR === 0, 'the struck leg buckles');
  const late = pose();
  hitFlinch(late, { x: 0, z: 0, hit: { ...h, age: 0.5 } }, 0);
  assert.deepEqual(late, pose(), 'gone after 0.45 s');
  assert.equal(hitFor(hits, 1, 1), null, 'forgotten after its flinch');
});

test('melee blow landing adds tactile camera shake and dust burst', () => {
  const g = new THREE.Group();
  const fx = new CombatFx(g, { world: combatWorld(), floorAt: () => 0 });
  const before = fx.particles.next;
  fx.blow('bat', [1, 1.2, 1], false, 1);
  assert.equal(fx.shake, 0);
  assert.equal(fx.particles.next, before);
  fx.blow('bat', [1, 1.2, 1], true, 2);
  assert.ok(fx.shake > 0.4 && fx.particles.next > before);
  fx.dispose();
});
