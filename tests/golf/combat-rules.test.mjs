// Weapons anywhere but school grounds, body-part damage, fall damage and drive-by rules
// (combat.js, roam-combat.js, combat-driveby.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BODY_PARTS, FALL_DAMAGE, MAX_HEALTH, WEAPONS, bodyPart, canDamage, canFight, combatWorld as forCombat, damageAt,
  fallDamage, fire, noCombatZoneAt,
} from '../../public/golf/js/combat.js';
import { acceptRemoteHit, fightBlock, groupHits, newLoadout, giveWeapon } from '../../public/golf/js/roam-combat.js';
import {
  BARREL, DRIVEBY, breakOwnGlass, drivebyAim, drivebyBlock, drivebyMuzzle, drivebyPitch, drivebySway, drivebyWeapon,
} from '../../public/golf/js/combat-driveby.js';
import { ARMORY_POINTS } from '../../public/golf/js/armory-models.js';
import { combatWorld, rect, ZONE, seeded } from './combat-helpers.mjs';

const HOSPITAL = { kind: 'hospital', name: 'Test Hospital', poly: rect(-100, -20, -60, 20) };
const world = combatWorld({ zones: [ZONE, HOSPITAL] });
const GROUND = 10;

test('weapons work anywhere but school grounds, and a round of golf stays protected', () => {
  assert.equal(noCombatZoneAt(world, -80, 0), null, 'a hospital zone is no longer a no-combat zone');
  assert.equal(noCombatZoneAt(world, 80, 0)?.kind, 'school');
  assert.equal(canFight(world, [-80, 0]), true);
  assert.equal(canFight(world, [80, 0]), false);
  assert.equal(canFight(world, [0, 0], { protected: true }), false);
  assert.equal(canFight(world, [0, 0], { interior: { kind: 'school' } }), false);
  assert.equal(canDamage(world, { x: -80, z: 0 }), true);
  assert.equal(canDamage(world, { x: 80, z: 0 }), false);
  assert.equal(fightBlock({ mode: 'foot', x: -80, z: 0 }, world), null);
  assert.equal(fightBlock({ mode: 'interior', x: -80, z: 0 }, world, { kind: 'shop' }), null);
  assert.equal(fightBlock({ mode: 'foot', x: 80, z: 0 }, world)?.reason, 'zone');
  assert.equal(fightBlock({ mode: 'golf', x: 0, z: 0 }, world)?.reason, 'golf');
  // The shared world view for multiplayer checks reports only schools.
  const view = forCombat(world);
  assert.equal(view.safeZoneAt(-80, 0), null);
  assert.equal(view.safeZoneAt(80, 0)?.kind, 'school');
  assert.equal(view.heightAt(0, 0), world.heightAt(0, 0));
  assert.equal(forCombat(world), view, 'cached per world');
});

test('a remote hit claim is re-checked with the same rules: hospital allowed, school and golf refused', () => {
  const claim = (x) => ({ weapon: 'pistol', damage: 20, point: [x, GROUND + 1.2, 0], from: [x - 10, GROUND + 1.4, 0],
    shooter: { x: x - 10, y: GROUND, z: 0 } });
  assert.ok(acceptRemoteHit(claim(-75), { x: -75, y: GROUND, z: 0 }, world) > 0);
  assert.equal(acceptRemoteHit(claim(85), { x: 85, y: GROUND, z: 0 }, world), 0);
  assert.equal(acceptRemoteHit(claim(-75), { x: -75, y: GROUND, z: 0, protected: true }, world), 0);
  // A head shot may claim up to three times the body damage, only at head height.
  const w = WEAPONS.pistol;
  const most = damageAt(w, 10);
  const head = { ...claim(-75), damage: most * 2.5, point: [-75, GROUND + 1.65, 0] };
  assert.ok(acceptRemoteHit(head, { x: -75, y: GROUND, z: 0 }, world) > 0);
  assert.equal(acceptRemoteHit({ ...head, point: [-75, GROUND + 1.1, 0] }, { x: -75, y: GROUND, z: 0 }, world), 0);
});

test('bullets strike the head, torso, an arm or the legs with matching damage', () => {
  const t = { y: GROUND, h: 1.8, r: 0.35 };
  assert.equal(bodyPart(t, GROUND + 1.65), 'head');
  assert.equal(bodyPart(t, GROUND + 1.2), 'torso');
  assert.equal(bodyPart(t, GROUND + 1.2, 0.8), 'arm');
  assert.equal(bodyPart(t, GROUND + 0.5), 'legs');
  const shoot = (y, z = 0) => fire('rifle', [0, y, z], [1, 0, 0], world,
    [{ id: 7, kind: 'ped', x: 10, y: GROUND, z: 0, r: 0.35, h: 1.8 }], () => 0.5, { shooter: { x: 0, z: 0 } })[0];
  const body = shoot(GROUND + 1.2);
  assert.equal(body.part, 'torso');
  const headshot = shoot(GROUND + 1.7);
  assert.equal(headshot.part, 'head');
  assert.ok(Math.abs(headshot.damage - body.damage * BODY_PARTS.head) < 1e-9);
  const leg = shoot(GROUND + 0.4);
  assert.equal(leg.part, 'legs');
  assert.ok(leg.damage < body.damage);
  const arm = shoot(GROUND + 1.2, 0.28);
  assert.equal(arm.part, 'arm');
  // World impacts say what they struck.
  const wall = fire('pistol', [25, GROUND + 1.4, 0], [0, 0, 1], world, [], () => 0.5, { shooter: { x: 25, z: 0 } })[0];
  assert.equal(wall.kind, 'world');
  assert.equal(wall.surface, 'building');
  const ground = fire('pistol', [0, GROUND + 1.4, 0], [0.3, -1, 0], world, [], () => 0.5, { shooter: { x: 0, z: 0 } })[0];
  assert.equal(ground.surface, 'ground');
  const trunk = fire('pistol', [0, GROUND + 1.4, 20], [0, 0, 1], world, [], () => 0.5, { shooter: { x: 0, z: 20 } })[0];
  assert.equal(trunk.surface, 'trunk');
  // Pellets on one target: the head pellet's point and part win.
  const g = groupHits([{ kind: 'ped', id: 1, damage: 5, part: 'torso', point: [0, 1, 0], distance: 4 },
    { kind: 'ped', id: 1, damage: 15, part: 'head', point: [0, 1.7, 0], distance: 4.1 }]);
  assert.equal(g.length, 1);
  assert.equal(g[0].part, 'head');
  assert.equal(g[0].damage, 20);
  assert.equal(g[0].pellets, 2);
});

test('sway moves the whole shot without changing the shotgun pattern', () => {
  const rng = seeded(4);
  const plain = fire('pistol', [0, GROUND + 1.4, 0], [1, 0, 0], world, [], rng, { shooter: { x: 0, z: 0 } });
  assert.equal(plain.length, 0, 'a level shot into open ground ends at its range with no impact');
  const target = [{ id: 1, kind: 'ped', x: 30, y: GROUND, z: 0, r: 0.35, h: 1.8 }];
  let hits = 0;
  for (let i = 0; i < 40; i++) {
    hits += fire('pistol', [0, GROUND + 1.4, 0], [1, 0, 0], world, target, rng, { shooter: { x: 0, z: 0 }, sway: 0.1 }).length;
  }
  assert.ok(hits > 0 && hits < 30, `a wide sway misses a distant target most of the time (${hits}/40)`);
});

test('falls: a hop is free, 4 m hurts, 8-10 m is severe, 15 m is fatal', () => {
  const drop = (h) => fallDamage(0.5, Math.sqrt(2 * 9.81 * h));
  assert.equal(drop(1), 0);
  assert.equal(drop(2.4), 0);
  assert.ok(drop(4) >= 12 && drop(4) <= 25, `4 m: ${drop(4)}`);
  assert.ok(drop(8) >= 45 && drop(10) <= 85, `8 m: ${drop(8)}, 10 m: ${drop(10)}`);
  assert.equal(drop(15), MAX_HEALTH);
  assert.equal(drop(30), MAX_HEALTH);
  assert.equal(fallDamage(6, 1), MAX_HEALTH);
  for (let i = 1; i < FALL_DAMAGE.length; i++) assert.ok(FALL_DAMAGE[i][1] > FALL_DAMAGE[i - 1][1]);
});

test('drive-bys: drivers fire a handgun one-handed through a limited arc, passengers anything', () => {
  assert.equal(drivebyBlock('car', 0, 'pistol'), null);
  assert.equal(drivebyBlock('car', 0, 'rifle'), 'one-handed');
  assert.equal(drivebyBlock('car', 1, 'rifle'), null);
  assert.equal(drivebyBlock('heli', 0, 'pistol'), 'pilot');
  assert.equal(drivebyBlock('car', 0, 'fist'), 'unarmed');
  const l = newLoadout();
  giveWeapon(l, 'rifle', 30);
  l.weapon = 'rifle';
  assert.equal(drivebyWeapon(l, 'car', 0), null, 'no handgun, no drive-by');
  assert.equal(fightBlock({ mode: 'vehicle', x: 0, z: 0, seat: 0 }, world, null, { kind: 'car' }, l)?.text, 'Drivers can only shoot a handgun');
  giveWeapon(l, 'pistol', 12);
  assert.equal(drivebyWeapon(l, 'car', 0), 'pistol');
  assert.equal(drivebyWeapon(l, 'car', 1), 'rifle');
  assert.equal(fightBlock({ mode: 'vehicle', x: 0, z: 0, seat: 0 }, world, null, { kind: 'car' }, l), null);
  assert.equal(fightBlock({ mode: 'vehicle', x: 80, z: 0, seat: 0 }, world, null, { kind: 'car' }, l)?.reason, 'zone');
  assert.equal(fightBlock({ mode: 'vehicle', x: 0, z: 0, seat: 0 }, world, null, { kind: 'heli' }, l)?.reason, 'vehicle');
  // Arcs: the driver covers the windscreen and both sides, not the back.
  const h = 0.4;
  assert.equal(drivebyAim(h, h, 0).side, 'front');
  assert.equal(drivebyAim(h, h - Math.PI / 2, 0).side, 'left');
  assert.equal(drivebyAim(h, h + Math.PI / 2, 0).side, 'right');
  const back = drivebyAim(h, h + Math.PI, 0);
  assert.equal(back.clamped, true);
  assert.ok(Math.abs(Math.abs(back.rel) - DRIVEBY.driverArc) < 1e-9);
  assert.equal(drivebyAim(h, h + Math.PI * 0.95, 1).clamped, false, 'a passenger fires freely');
  assert.equal(drivebyPitch(-2), DRIVEBY.pitch[0]);
  // Moving spoils the aim; aiming steadies it; the driver is worse than a passenger.
  assert.ok(drivebySway(0, 20, false) > drivebySway(0, 0, false));
  assert.ok(drivebySway(0, 10, true) < drivebySway(0, 10, false));
  assert.ok(drivebySway(1, 10, false) < drivebySway(0, 10, false));
  // The barrel table matches the models.
  for (const id of ['pistol', 'shotgun', 'rifle']) assert.deepEqual(BARREL[id], ARMORY_POINTS[id].muzzle.slice(0, 2));
});

test('drive-by muzzles sit out of the near window or inside the cabin, and break the glass once', () => {
  const v = { id: 'car-1', kind: 'car', x: 0, z: 0, heading: 0 };
  const spec = { width: 1.8 };
  const seat = [-0.4, 1, 0.1]; // driver: left of the centre line
  const left = drivebyMuzzle(v, spec, seat, -Math.PI / 2, 0, 'left', 'pistol');
  assert.ok(left.hand[0] < -0.9, 'the hand is out of the driver window');
  assert.ok(left.glass[0] > -0.95 && left.glass[0] < -0.85, 'the glass is at the side of the car');
  const right = drivebyMuzzle(v, spec, seat, Math.PI / 2, 0, 'right', 'pistol');
  assert.ok(right.muzzle[0] < 0.9, 'across the cabin the gun stays inside');
  assert.ok(Math.abs(right.glass[0] - 0.9) < 0.05);
  const front = drivebyMuzzle(v, spec, seat, 0, 0, 'front', 'pistol');
  assert.ok(front.muzzle[2] < seat[2] && front.muzzle[2] > seat[2] - 0.8, 'inside, short of the windscreen');
  assert.equal(breakOwnGlass(v, 'car', 'left'), true);
  assert.equal(breakOwnGlass(v, 'car', 'left'), false);
  assert.equal(breakOwnGlass(v, 'car', 'right'), true);
  assert.deepEqual(v.glassBroken, { left: true, right: true });
  assert.equal(breakOwnGlass({}, 'cart', 'left'), false, 'an open cart has no glass');
});
