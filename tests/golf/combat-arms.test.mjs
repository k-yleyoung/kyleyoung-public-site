// Round-2 arsenal: weapons and ammunition by calibre, per-weapon reloads, the weapon wheel, melee,
// grenades and tear gas, body armour, remote blast claims, bullets and blasts on the city
// (combat-impacts.js against an injected destruction API), the pawn counter, and the models.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { WEAPONS, CATEGORIES, armorAbsorb, blastDamage, fire } from '../../public/golf/js/combat.js';
import * as cmb from '../../public/golf/js/roam-combat.js';
import { WHEEL, WheelState, sectorAt, wheelEntries } from '../../public/golf/js/combat-wheel.js';
import { COMBO, nextBlow, swingFor } from '../../public/golf/js/combat-melee.js';
import { GRENADE, launch, stepGrenade, blastHits, newCloud, stepCloud, cloudShape, gasAt, zoneWithin } from '../../public/golf/js/combat-grenades.js';
import { Shockwave } from '../../public/golf/js/combat-shockwave.js';
import { CombatImpacts, ENERGY, bulletEnergy } from '../../public/golf/js/combat-impacts.js';
import { COUNTER, GUN_PRICES, SUPPLIES, applyPurchase, counterBlock } from '../../public/golf/js/combat-shop.js';
import { CombatArms, fireKitSources } from '../../public/golf/js/combat-arms.js';
import { Roam } from '../../public/golf/js/roam.js';
import { MOUSE_SENS, neutralIntent } from '../../public/golf/js/roam-core.js';
import { ARMORY_POINTS, ARMORY_STYLES, armoryModel } from '../../public/golf/js/armory-models.js';
import { LocalWallet } from '../../public/golf/js/roam-economy.js';
import { combatWorld, rect } from './combat-helpers.mjs';

const owning = (...ids) => {
  const l = cmb.newLoadout();
  for (const id of ids) cmb.giveWeapon(l, id, cmb.PICKUP_AMMO[id]);
  return l;
};

test('every weapon is generic, in a wheel category, and its numbers are sane', () => {
  for (const [id, w] of Object.entries(WEAPONS)) {
    assert.ok(CATEGORIES.includes(w.cat), `${id} category`);
    assert.ok(w.range > 0 && w.rate > 0, id);
    assert.ok(!/glock|colt|remington|ruger|winchester|smith|beretta|mossberg|sig|kalash|ak-?47|ar-?15|m4\b/i.test(w.label), `${id} label is generic`);
    if (!w.melee) assert.ok(Object.hasOwn(cmb.AMMO_MAX, w.cal) && w.clip >= 1, `${id} feeds ${w.cal}`);
  }
  // Heavier calibres hit harder at range; the scoped rifles reach furthest.
  assert.ok(WEAPONS.sniper.damage > WEAPONS.hunting.damage && WEAPONS.hunting.damage > WEAPONS.rifle.damage);
  assert.ok(WEAPONS.rimfire.damage < WEAPONS.pistol.damage && WEAPONS.revolver.damage > WEAPONS.pistol.damage);
  assert.ok(WEAPONS.hunting.scope >= 3 && WEAPONS.sniper.scope > WEAPONS.hunting.scope);
  assert.equal(WEAPONS.revolver.clip, 6);
  assert.equal(WEAPONS.doublebarrel.clip, 2);
  for (const id of ['fist', 'bat', 'knife', 'crowbar', 'pistol', 'revolver', 'rimfire', 'doublebarrel', 'shotgun', 'hunting', 'smg', 'compact', 'sniper', 'frag', 'gas']) {
    assert.ok(cmb.ARSENAL.includes(id), `${id} on the wheel`);
  }
});

test('guns of one calibre share their ammunition and each feed reloads its own way', () => {
  const l = owning('pistol', 'smg');
  assert.equal(cmb.reserveOf(l, 'pistol'), cmb.reserveOf(l, 'smg'), 'one 9 mm reserve');
  const before = cmb.reserveOf(l, 'smg');
  cmb.selectWeapon(l, 'smg');
  l.clip.pistol = 0;
  cmb.selectWeapon(l, 'pistol');
  assert.ok(l.reload > 0, 'an empty magazine is changed when drawn');
  while (l.reload > 0) cmb.loadoutStep(l, 0.1);
  assert.equal(l.clip.pistol, WEAPONS.pistol.clip);
  assert.equal(cmb.reserveOf(l, 'smg'), before - WEAPONS.pistol.clip);

  // The pump gun's tube takes one shell at a time, and the trigger can stop the loading.
  const s = owning('shotgun');
  cmb.selectWeapon(s, 'shotgun');
  s.clip.shotgun = 1;
  s.cooldown = 0;
  assert.ok(cmb.startReload(s) !== false);
  const total = s.reloadTotal;
  assert.ok(Math.abs(total - ((WEAPONS.shotgun.clip - 1) * WEAPONS.shotgun.perRound + 0.3)) < 0.35, 'time grows with the shells');
  let loaded = 0;
  for (let i = 0; i < 12 && s.reload > 0; i++) loaded += cmb.loadoutStep(s, 0.1).rounds;
  assert.ok(loaded >= 1 && s.clip.shotgun === 1 + loaded && s.clip.shotgun < WEAPONS.shotgun.clip, 'shells go in one by one');
  assert.ok(cmb.reloadProgress(s) > 0 && cmb.reloadProgress(s) < 1);
  const r = cmb.pullTrigger(s, { pressed: true });
  assert.ok(r.fired && s.reload === 0, 'firing stops a tube reload');

  // A revolver's cylinder: all six at once (a speed loader), only after the reload ends.
  const v = owning('revolver');
  cmb.selectWeapon(v, 'revolver');
  v.clip.revolver = 2;
  v.cooldown = 0;
  cmb.startReload(v);
  cmb.loadoutStep(v, WEAPONS.revolver.reload / 2);
  assert.equal(v.clip.revolver, 2);
  cmb.loadoutStep(v, WEAPONS.revolver.reload);
  assert.equal(v.clip.revolver, 6);
});

test('digits pick a wheel category, cycling inside it; a grenade is gone once thrown', () => {
  const l = owning('pistol', 'revolver', 'shotgun', 'frag');
  cmb.giveWeapon(l, 'bat', 1);
  cmb.selectWeapon(l, 'fist');
  assert.equal(cmb.selectSlot(l, 1), 'pistol', 'the handgun last drawn (GTA V top slot)');
  assert.equal(cmb.selectSlot(l, 1), 'revolver', 'again: the next handgun');
  assert.equal(cmb.selectSlot(l, 5), 'fist', 'GTA V melee slot');
  assert.equal(cmb.selectSlot(l, 5), 'bat');
  assert.equal(cmb.selectSlot(l, 3), null, 'no scoped rifle owned');
  cmb.selectSlot(l, 8);
  assert.equal(l.weapon, 'frag');
  const n = cmb.roundsOf(l, 'frag');
  l.cooldown = 0;
  assert.ok(cmb.pullTrigger(l, { pressed: true }).fired);
  assert.equal(cmb.roundsOf(l, 'frag'), n - 1);
  assert.equal(cmb.poseClass('revolver'), 'pistol');
  assert.equal(cmb.poseClass('sniper'), 'rifle');
  assert.equal(cmb.poseClass('doublebarrel'), 'shotgun');
  assert.equal(cmb.poseClass('bat'), null);
});

test('the wheel maps the pointer to eight categories and eases time only offline', () => {
  assert.equal(sectorAt(0, -100, 8, 120), 0, 'up');
  assert.equal(sectorAt(100, 0, 8, 120), 2, 'right');
  assert.equal(sectorAt(0, 100, 8, 120), 4, 'down');
  assert.equal(sectorAt(-100, 0, 8, 120), 6, 'left');
  assert.equal(sectorAt(5, 5, 8, 120), null, 'the dead centre');
  const l = owning('pistol', 'revolver');
  const kit = { category: 'special', list: () => [{ id: 'lighter', label: 'Lighter' }], select() {} };
  const entries = wheelEntries(l, [kit]);
  assert.deepEqual(entries.map((e) => e.cat), CATEGORIES);
  assert.deepEqual(entries[0].items.map((i) => i.id), ['pistol', 'revolver']);
  assert.equal(entries[6].items[0].source, kit);
  const w = new WheelState().show(l, [kit]);
  assert.equal(w.hover, 0, 'opens on the drawn weapon (handguns at the top)');
  w.cycle(1);
  assert.equal(w.choice().id, 'revolver');
  let s = 1;
  for (let i = 0; i < 60; i++) s = w.timeScale(1 / 60, true);
  assert.ok(Math.abs(s - WHEEL.slow) < 0.02);
  const online = new WheelState().show(l, []);
  for (let i = 0; i < 60; i++) s = online.timeScale(1 / 60, false);
  assert.equal(s, 1);
  assert.equal(w.close().id, 'revolver');
});

function fakeRoam(world = combatWorld()) {
  const handlers = new Map();
  const r = {
    world, time: 0, paused: false, rng: () => 0.5, loadout: cmb.newLoadout(), net: { online: false },
    player: { mode: 'foot', x: 0, z: 0, heading: 0 }, avatar: { x: 0, y: 10, z: 0, vx: 0, vz: 0, heading: 0 },
    cam: { yaw: 0, pitch: 0 }, input: { keys: new Set() }, notices: [],
    hud: { overlayOpen: false, showNotice(t) { r.notices.push(t); } },
    blaze: { kit: { stock: { gas: 10, molotov: 2 }, item: null, select(id) { this.item = id; } } },
    on(name, fn) { (handlers.get(name) ?? handlers.set(name, []).get(name)).push(fn); },
    emit(name, v) { for (const fn of handlers.get(name) ?? []) fn(v); },
  };
  return r;
}

test('hold Q for the wheel, point and release to draw; tap Q to swap back; Molotovs and the gas can join it', () => {
  const r = fakeRoam();
  for (const id of ['pistol', 'shotgun']) cmb.giveWeapon(r.loadout, id, cmb.PICKUP_AMMO[id]);
  cmb.selectWeapon(r.loadout, 'pistol');
  const arms = new CombatArms(r);
  const keys = new Set(['KeyQ']);
  const frame = (extra = {}) => { const i = { ...neutralIntent(), ...extra }; arms.wheelFrame(i, { keys, dt: 0.05 }); return i; };
  frame();
  assert.equal(arms.wheel.open, false, 'not on the first instant');
  for (let k = 0; k < 4; k++) frame();
  assert.equal(arms.wheel.open, true);
  assert.ok(arms.timeScale(0.5) < 0.6, 'time slows offline');
  // Point at the shotgun sector (GTA V index 5, bottom-left) with the mouse; the trigger is held back.
  const a = (5 / 8) * Math.PI * 2;
  const i = frame({ lookX: Math.sin(a) * 100 * MOUSE_SENS, lookY: -Math.cos(a) * 100 * MOUSE_SENS, fire: true, firePressed: true });
  assert.equal(arms.wheel.hover, 5);
  assert.ok(!i.fire && !i.firePressed && i.lookX === 0, 'the wheel takes the mouse and trigger');
  keys.clear();
  frame();
  assert.equal(arms.wheel.open, false);
  assert.equal(r.loadout.weapon, 'shotgun');
  // A quick tap swaps back.
  keys.add('KeyQ'); frame(); keys.clear(); frame();
  assert.equal(r.loadout.weapon, 'pistol');
  // The fire agent's kit: Molotovs with the thrown weapons, the gas can and lighter as specials.
  const sources = fireKitSources(() => r.blaze.kit);
  assert.deepEqual(sources.map((s) => s.category), ['thrown', 'special']);
  assert.equal(arms.slot(8), 'molotov');
  assert.equal(r.blaze.kit.item, 'molotov');
  assert.equal(r.loadout.weapon, 'fist', 'the gun goes away for the kit');
  assert.equal(arms.slot(6), 'shotgun');
  assert.equal(r.blaze.kit.item, null, 'and the kit for a gun');
  r.net.online = true;
  arms.openWheel('toggle');
  let s = 0;
  for (let k = 0; k < 30; k++) s = arms.timeScale(0.05);
  assert.equal(s, 1, 'no slow motion in a shared room');
});

test('fists throw a jab, cross and hook; melee weapons swing and land partway', () => {
  const st = { index: -1, at: -Infinity };
  const seq = [0, 0.3, 0.6, 0.9].map((t) => nextBlow(st, t).name);
  assert.deepEqual(seq, ['jab', 'cross', 'hook', 'jab']);
  assert.equal(nextBlow(st, 5).name, 'jab', 'a pause starts over');
  assert.ok(COMBO.blows[2].power > COMBO.blows[0].power);
  const world = combatWorld();
  const target = { id: 7, kind: 'ped', x: 0, y: 10, z: -0.9, r: 0.35, h: 1.8 };
  const hit = (power) => fire('fist', [0, 11.2, 0], [0, 0, -1], world, [target], () => 0.5, { shooter: { x: 0, z: 0 }, power })[0]?.damage ?? 0;
  assert.ok(hit(1.7) > hit(0.85) * 1.9);
  for (const id of ['bat', 'knife', 'crowbar']) {
    const s = swingFor(id);
    assert.ok(s && s.strike > 0.2 && s.strike < 0.6, id);
    assert.ok(WEAPONS[id].damage > WEAPONS.fist.damage, `${id} hits harder than a fist`);
  }
  assert.equal(swingFor('frag').length, swingFor('gas').length);
  assert.equal(swingFor('fist'), null);
});

test('a thrown grenade flies about thirty metres, bounces, rolls, glances off walls and goes off on its fuse', () => {
  const world = combatWorld();
  const g = launch('frag', [0, 11.75, 0], [0, 0, -1], { id: 1 });
  let events = [];
  for (let t = 0; t < 6 && !g.done; t += 1 / 60) { const e = stepGrenade(g, world, 1 / 60, () => 0.5); if (e) events.push(e); }
  assert.ok(events.includes('bounce'));
  assert.equal(events.at(-1), 'fuse');
  assert.ok(g.done && Math.abs(g.age - WEAPONS.frag.fuse) < 0.05);
  const range = Math.hypot(g.x, g.z);
  assert.ok(range > 18 && range < 42, `landed ${range.toFixed(1)} m away`);
  assert.ok(g.y >= world.heightAt(g.x, g.z) && g.y < world.heightAt(g.x, g.z) + 0.2);
  // Into the house wall (x 20..30, z 10..20): it comes back off it.
  const w = launch('frag', [25, 11.2, 4], [0, -0.05, 1], { id: 2 });
  for (let t = 0; t < 3; t += 1 / 60) stepGrenade(w, world, 1 / 60, () => 0.5);
  assert.ok(w.z < 10, 'stayed outside the wall');
  assert.ok(GRENADE.speed > 12 && GRENADE.speed < 25);
});

test('a frag hurts by distance, buildings shield, school grounds stop it; tear gas grows, drifts and thins', () => {
  const world = combatWorld({ buildings: [{ id: 2, poly: rect(5, -5, 6, 5), height: 6, ridge: 6, roof: 'flat', kind: 'shed' }] });
  const ped = (id, x, z) => ({ id, kind: 'ped', x, y: 10, z, r: 0.35, h: 1.8 });
  const hits = blastHits('frag', [3, 10.05, 0], world, [ped('near', 3, 1.5), ped('mid', 3, 6), ped('behind', 8, 0), ped('far', 3, 20)]);
  const by = Object.fromEntries(hits.map((h) => [h.id, h.damage]));
  assert.ok(by.near > 100 && by.mid > 0 && by.mid < by.near, JSON.stringify(by));
  assert.equal(by.behind, undefined, 'the shed wall took it');
  assert.equal(by.far, undefined);
  assert.equal(blastDamage('frag', 0), WEAPONS.frag.damage);
  assert.equal(blastDamage('frag', WEAPONS.frag.radius), 0);
  assert.deepEqual(blastHits('frag', [80, 10, 0], world, [ped('kid', 81, 0)]), [], 'no blast on school grounds');
  assert.deepEqual(blastHits('gas', [3, 10, 0], world, [ped('near', 3, 1)]), [], 'tear gas does no blast damage');
  const c = newCloud([0, 10, 0], 'gas', 1);
  stepCloud(c, 0.5, [0, 0]);
  const young = cloudShape(c).size;
  stepCloud(c, 5, [2, 0]);
  assert.ok(cloudShape(c).size > young && c.x > 0, 'grows and drifts downwind');
  assert.ok(gasAt([c], c.x, 11, c.z) > 0.8 && gasAt([c], c.x + 50, 11, c.z) === 0);
  stepCloud(c, WEAPONS.gas.lasts, [0, 0]);
  assert.ok(cloudShape(c).density < 0.5, 'thinning');
  assert.equal(stepCloud(c, 5, [0, 0]), false, 'gone');
});

test('body armour stops most handgun and buckshot damage to the torso, less against rifles, none to the head', () => {
  const pistol = armorAbsorb(100, 30, { part: 'torso', weapon: 'pistol' });
  assert.ok(Math.abs(pistol.damage - 4.5) < 1e-9 && Math.abs(pistol.armor - 74.5) < 1e-9);
  const rifle = armorAbsorb(100, 40, { part: 'torso', weapon: 'rifle' });
  assert.ok(rifle.damage > 25 && rifle.armor < 100 - 12 * 1.5, 'rifle rounds go through and wear it fast');
  assert.deepEqual(armorAbsorb(100, 30, { part: 'head', weapon: 'pistol' }), { damage: 30, armor: 100 });
  assert.equal(armorAbsorb(100, 20, { part: 'torso', weapon: 'bat' }).damage, 20, 'blunt blows are not stopped');
  assert.ok(armorAbsorb(100, 20, { part: 'torso', weapon: 'knife' }).damage < 5, 'a vest turns a blade');
  assert.ok(armorAbsorb(100, 80, { part: 'legs', weapon: 'frag' }).damage < 20, 'fragments on the vest');
  assert.deepEqual(armorAbsorb(5, 30, { part: 'torso', weapon: 'pistol' }), { damage: 25, armor: 0 }, 'worn through');
  assert.deepEqual(armorAbsorb(0, 30), { damage: 30, armor: 0 });
});

test("another player's punches count in full, up to the hardest of the combination", () => {
  const world = combatWorld(), me = { x: 1.2, y: 10, z: 0 };
  const punch = (damage) => cmb.acceptRemoteHit({ weapon: 'fist', damage, from: [0, 11.2, 0], point: [0.9, 11.2, 0], shooter: { x: 0, y: 10, z: 0 }, pellets: 1 }, me, world);
  for (const blow of COMBO.blows) assert.equal(punch(WEAPONS.fist.damage * blow.power), WEAPONS.fist.damage * blow.power, blow.name);
  assert.equal(punch(WEAPONS.fist.damage * 1.8), 0, 'nobody hits harder than a hook');
});

test('a child cannot be hurt or run over by another player, whatever their game claims', () => {
  const struck = [], person = { id: 7, x: 0.9, z: 0, state: 'walk' };
  const roam = Object.assign(Object.create(Roam.prototype), { world: combatWorld(), time: 1, pedHealth: new Map(), pedHits: new Map(), vehicles: new Map([['park:1', { kind: 'car', x: 0, z: 0, heading: 0 }]]),
    systems: { authority: 'host', peds: { peds: [person], hit: (id) => { struck.push(id); return true; } } } });
  const shot = { kind: 'ped', id: 7, weapon: 'pistol', damage: 26, from: [-4, roam.world.heightAt(0, 0) + 1.4, 0], point: [0.9, roam.world.heightAt(0, 0) + 1.2, 0], shooter: { x: -4, y: roam.world.heightAt(0, 0), z: 0 }, pellets: 1 };
  const ram = { id: 7, speed: 12, at: [0.9, 0, 0, 0] };
  person.child = true;
  assert.equal(roam.applyHit(shot), false);
  assert.equal(roam.receiveRam(ram, 'park:1'), false);
  assert.deepEqual(struck, []);
  person.child = false;
  assert.equal(roam.applyHit(shot), true, 'the same shot at an adult counts');
  assert.equal(roam.receiveRam(ram, 'park:1'), true);
});

test('remote grenade claims are re-checked: inside the radius, within a throw, no more than the blast does', () => {
  const world = combatWorld();
  const me = { x: 3, y: 10, z: 0 };
  const shooter = { x: 0, y: 10, z: -20 };
  const at = [0, 10.05, 0];
  const d = Math.hypot(3, 1 - 0.05);
  const fair = blastDamage('frag', Math.max(0, d - 3));
  const claim = (extra) => ({ weapon: 'frag', damage: fair, from: at, point: [3, 11, 0], shooter, pellets: 1, ...extra });
  assert.equal(cmb.acceptRemoteHit(claim(), me, world), fair);
  assert.equal(cmb.acceptRemoteHit(claim({ damage: fair * 2 + 10 }), me, world), 0, 'inflated');
  assert.equal(cmb.acceptRemoteHit(claim({ shooter: { x: 0, y: 10, z: -200 } }), me, world), 0, 'thrown too far');
  assert.equal(cmb.acceptRemoteHit(claim(), { x: 30, y: 10, z: 0 }, world), 0, 'out of reach');
  assert.equal(cmb.acceptRemoteHit(claim({ from: [80, 10, 0], shooter: { x: 80, y: 10, z: -10 } }), { x: 81, y: 10, z: 0 }, world), 0, 'school grounds');
});

function fakeDestruction({ kind = 'wall', fixtures = [] } = {}) {
  const calls = [];
  return {
    calls,
    destruction: () => ({}),
    solidAt: () => true,
    solidSections: () => [{ index: 0, a: [20, 10], b: [20, 20], kind, state: 'intact', strength: 1 }],
    // A stand-in for destruct-state.js bulletHit on a frame wall: glass lets the round on with
    // 85 %, siding above 1.2 kJ with (E - 600) / 2.
    impactAt: (point, energy, opts) => {
      calls.push(['impactAt', point, energy, opts]);
      if (opts?.kind !== 'bullet') return { building: { broke: false } };
      const glass = kind === 'storefront', penetrated = glass || energy > 1200;
      const residual = glass ? energy * 0.85 : penetrated ? (energy - 600) * 0.5 : 0;
      return { building: { bullet: true, section: 0, part: kind, material: 'frame', glass, penetrated, residual, exit: null, open: false } };
    },
    damageBuilding: (...a) => { calls.push(['damageBuilding', ...a]); return null; },
    fixturesNear: () => fixtures,
    damageFixture: (id, point, energy, kind2, opts) => { calls.push(['damageFixture', id, point, energy, kind2, opts]); return { broke: energy > 900 }; },
    explodeAt: (point, energy, opts) => { calls.push(['explodeAt', point, energy, opts]); return { buildings: [], fixtures: [] }; },
  };
}

test('each round goes to impactAt at its real energy and the wall says what got through; fixtures take damageFixture; frags call explodeAt', () => {
  const world = combatWorld();
  const wallHit = [{ kind: 'world', id: null, surface: 'building', point: [20.05, 11, 15], distance: 20.6, damage: 0 }];
  const impacts = (api) => new CombatImpacts({ world, destruct: api, rng: () => 0.1 });
  const shot = (api, weapon, raw = wallHit) => impacts(api).bullet(weapon, [0, 11, 10], [0.97, 0, 0.243], raw);
  // Energy falls off with range, rifle rounds more slowly.
  assert.equal(bulletEnergy('pistol'), ENERGY['9mm']);
  assert.ok(bulletEnergy('pistol', 100) < ENERGY['9mm']);
  assert.ok(bulletEnergy('rifle', 200) / ENERGY['5.56'] > bulletEnergy('pistol', 200) / ENERGY['9mm']);
  let api = fakeDestruction();
  let out = shot(api, 'pistol');
  assert.equal(api.calls.length, 1);
  const [name, point, energy, opts] = api.calls[0];
  assert.equal(name, 'impactAt');
  assert.deepEqual(point, wallHit[0].point);
  assert.equal(energy, bulletEnergy('pistol', wallHit[0].distance));
  assert.equal(opts.kind, 'bullet');
  assert.ok(opts.normal[0] < 0 && opts.dir[0] > 0, 'the normal faces the shooter; the round flies on');
  assert.deepEqual(out.buildings.map((b) => [b.energy, b.result.penetrated]), [[energy, false]], 'a pistol round stops in siding');
  out = shot(fakeDestruction(), 'rifle');
  assert.ok(out.buildings[0].result.penetrated && out.buildings[0].result.residual > 0, 'a rifle round goes on');
  // Even a .22 is sent (and marks the wall); the destruction model decides what a round does.
  api = fakeDestruction();
  shot(api, 'rimfire');
  assert.ok(api.calls.length === 1 && api.calls[0][2] < ENERGY['.22'] + 1e-9);
  // A storefront pane shatters and lets the round on.
  out = shot(fakeDestruction({ kind: 'storefront' }), 'pistol');
  assert.ok(out.buildings[0].result.glass && out.buildings[0].result.penetrated);
  // Each pellet of a charge makes its own hole, at one pellet's energy, nine at most.
  const pellets = (n) => Array.from({ length: n }, (_, k) => ({ ...wallHit[0], point: [20.05, 11 + k * 0.02, 15] }));
  api = fakeDestruction();
  shot(api, 'shotgun', pellets(8));
  assert.equal(api.calls.filter((c) => c[0] === 'impactAt').length, 8);
  assert.ok(api.calls.every((c) => c[2] === bulletEnergy('shotgun', 20.6)));
  api = fakeDestruction();
  shot(api, 'doublebarrel', pellets(12));
  assert.equal(api.calls.length, 9);
  // Rounds combat-arms.js already sent through the wall are not sent again.
  api = fakeDestruction();
  shot(api, 'pistol', [{ ...wallHit[0], walled: true }]);
  assert.equal(api.calls.length, 0);
  // No bullet answer (no wall there, an older destruction model): null.
  assert.equal(impacts({ impactAt: () => ({ building: { broke: false } }) }).wallRound(wallHit[0].point, [1, 0, 0], 500), null);
  // A mailbox on the way.
  const box = { id: 'mb', type: 'mailbox', x: 6, z: 11.5, r: 0.12, height: 1.15, material: 'timber', state: 'standing' };
  api = fakeDestruction({ fixtures: [box] });
  out = shot(api, 'revolver');
  const fx = api.calls.find((c) => c[0] === 'damageFixture');
  assert.ok(fx && fx[1] === 'mb' && fx[4] === 'bullet');
  assert.ok(Math.abs(fx[3] - bulletEnergy('revolver', out.fixture.t) * 0.9) < 1e-6);
  // A frag's blast, marked so the fire system does not add a fuel explosion, sometimes starts a fire.
  api = fakeDestruction();
  const lit = [];
  const imp = new CombatImpacts({ world, destruct: api, fire: () => ({ igniteAt: (...a) => lit.push(a) }), rng: () => 0.1 });
  imp.blast('frag', [0, 10, 0], 'me');
  const ex = api.calls.find((c) => c[0] === 'explodeAt');
  assert.equal(ex[3].source, 'grenade');
  assert.equal(ex[3].radius, WEAPONS.frag.radius);
  assert.equal(lit.length, 1);
  api = fakeDestruction();
  new CombatImpacts({ world, destruct: api }).blast('gas', [0, 10, 0]);
  assert.equal(api.calls.length, 0, 'tear gas breaks nothing');
  // No destruction session: harmless.
  assert.doesNotThrow(() => new CombatImpacts({ world, destruct: {} }).bullet('rifle', [0, 11, 10], [1, 0, 0], wallHit));
});

test('the pawn counter sells guns, ammunition by calibre, a vest and hand tools', async () => {
  assert.equal(COUNTER.length, Object.keys(GUN_PRICES).length + SUPPLIES.length);
  for (const id of ['smg', 'compact', 'frag', 'gas']) assert.ok(!COUNTER.some((i) => i.weapon === id), `${id}: pickups only`);
  const l = cmb.newLoadout();
  const box = COUNTER.find((i) => i.weapon === 'ammo:.308');
  assert.equal(counterBlock(box, l), null, 'ammunition can be bought before the gun');
  applyPurchase(box, l);
  assert.equal(l.ammo['.308'], 20);
  l.ammo['.308'] = cmb.AMMO_MAX['.308'];
  assert.equal(counterBlock(box, l), 'full');
  const vest = COUNTER.find((i) => i.kind === 'armor');
  applyPurchase(vest, l);
  assert.equal(l.armor, 100);
  assert.equal(counterBlock(vest, l), 'full');
  const wallet = new LocalWallet(null, (f) => f());
  wallet.cash = 1000;
  const bought = await wallet.purchase('sniper', l, () => true);
  assert.equal(bought.status, 'bought');
  assert.ok(l.owned.sniper && l.clip.sniper > 0);
  assert.equal((await wallet.purchase('sniper', l, () => true)).status, 'owned');
  assert.equal((await wallet.purchase('crowbar', l, () => true)).status, 'bought');
  assert.equal(wallet.cash, 1000 - GUN_PRICES.sniper - 14);
  cmb.loseWeapons(l);
  assert.equal(l.armor, 0, 'busted: the vest goes too');
});

test('the new guns, tools and grenades are modelled at real size', () => {
  const sizes = { revolver: [0.21, 0.27], smg: [0.5, 0.7], compact: [0.65, 0.8], rimfire: [0.9, 1.0], hunting: [1.05, 1.15],
    sniper: [1.1, 1.26], doublebarrel: [1.05, 1.16], bat: [0.8, 0.88], knife: [0.2, 0.3], crowbar: [0.58, 0.7], frag: [0.08, 0.12], gas: [0.13, 0.19] };
  for (const [id, [lo, hi]] of Object.entries(sizes)) {
    assert.ok(Object.hasOwn(ARMORY_STYLES, id), id);
    const g = armoryModel(id);
    g.computeBoundingBox();
    const size = g.boundingBox.getSize(new Vector3());
    const length = Math.max(size.x, size.y, size.z);
    assert.ok(length >= lo && length <= hi, `${id} ${length.toFixed(3)} m`);
    assert.ok(g.attributes.position.count < 6000 && g.attributes.position.array.every(Number.isFinite), `${id} vertices`);
    if (ARMORY_POINTS[id]?.muzzle) assert.ok(Math.abs(ARMORY_POINTS[id].muzzle[0] - g.boundingBox.max.x) < 0.012, `${id} muzzle at the front`);
    g.dispose();
  }
  assert.ok(ARMORY_POINTS.hunting.eye && ARMORY_POINTS.sniper.eye, 'scopes have an eye point');
});

test('school grounds: a grenade there is a dud, gas is never let out near them, and a blast outside moves nobody inside', () => {
  const world = combatWorld(); // the campus is x 60..100, z -20..20
  assert.ok(zoneWithin(world, 70, 0) && zoneWithin(world, 53, 0, 8.5) && !zoneWithin(world, 53, 0) && !zoneWithin(world, 40, 0, 8.5));
  const make = () => {
    const seen = [];
    const roam = { time: 0, world, player: { mode: 'foot', x: 58, z: 0 }, avatar: { x: 58, y: 10, z: 0 }, shotTargetsFor: () => [], applyMyHit: () => seen.push('hit'), emit: (n) => seen.push(n), damage: () => seen.push('hurt'),
      reportHeat() {}, addThreat() {}, combatFx: { explosion: () => seen.push('bang'), audio: { effect() {} } } };
    const arms = Object.assign(Object.create(CombatArms.prototype), { roam, clouds: [], impacts: { blast() {}, api: {} }, shock: { blast: () => seen.push('wave') } });
    return { arms, seen };
  };
  const inside = make();
  for (const kind of ['frag', 'gas']) inside.arms.detonate({ kind, x: 61, y: 10, z: 0 });
  assert.deepEqual([inside.seen, inside.arms.clouds.length], [[], 0]);
  const beside = make();
  beside.arms.detonate({ kind: 'gas', x: 54, y: 10, z: 0 });
  assert.equal(beside.arms.clouds.length, 0, 'gas would have drifted in');
  beside.arms.detonate({ kind: 'frag', x: 56, y: 10, z: 0 });
  assert.ok(beside.seen.includes('hurt') && beside.seen.includes('wave'), 'outside it goes off as ever');
  const struck = [];
  const people = [{ id: 1, x: 57, y: 10, z: 1, state: 'walk' }, { id: 2, x: 61, y: 10, z: 0, state: 'walk' }, { id: 3, x: 56, y: 10, z: 2, state: 'walk', child: true }];
  const shock = new Shockwave({ world, rng: () => 0.5, vehicles: new Map(), player: { mode: 'foot' }, avatar: { x: 61, y: 10, z: 1 }, systems: { authority: 'host', peds: { peds: people, hit: (id) => struck.push(id) }, traffic: { cars: [] } } });
  for (const k of ['findWindows', 'light', 'smoke']) shock[k] = () => {};
  shock.knockMe = () => struck.push('me');
  shock.blast('frag', [58, 10.1, 0], { local: true });
  assert.deepEqual([...new Set(struck)], [1]);
});
