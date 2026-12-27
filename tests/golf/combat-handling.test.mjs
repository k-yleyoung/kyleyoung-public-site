// How guns handle: recoil that can be learned and pulled down, the cone from the hip and on target,
// the click that is kept, reloads in stages that can be broken off, and the line through the crosshair.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS } from '../../public/golf/js/combat.js';
import { HANDLING, Recoil, aimStep, clearOfBody, crosshairGap, crosshairPoint, drawTime, shotCone, shotKick } from '../../public/golf/js/combat-handling.js';
import { RELOAD_STEPS } from '../../public/golf/js/combat-gun-motion.js';
import * as cmb from '../../public/golf/js/roam-combat.js';

const GUNS = Object.keys(WEAPONS).filter((id) => !WEAPONS[id].melee && !WEAPONS[id].thrown);
const half = () => 0.5;
const holding = (id, clip = WEAPONS[id].clip) => {
  const l = cmb.newLoadout();
  cmb.giveWeapon(l, id, 60);
  cmb.selectWeapon(l, id);
  l.clip[id] = clip;
  l.reload = l.reloadTotal = 0;
  l.cooldown = 0;
  return l;
};
const run = (l, seconds, dt = 1 / 60) => { for (let t = 0; t < seconds - 1e-9; t += dt) cmb.loadoutStep(l, dt); };
/** Run a reload to a share of its whole length. */
const reloadTo = (l, share) => { while (l.reload > 0 && 1 - l.reload / l.reloadTotal < share) cmb.loadoutStep(l, 1 / 240); };
const rounds = (l, id) => l.clip[id] + l.ammo[WEAPONS[id].cal];

test('every gun has its own handling, and no two feel the same', () => {
  const seen = new Set();
  for (const id of GUNS) {
    const h = HANDLING[id];
    assert.ok(h, `${id} has handling numbers`);
    assert.ok(h.kick > 0 && h.path.length > 0 && h.draw > 0 && h.up > 0 && h.back > 0 && h.back <= 1, id);
    seen.add([h.kick, h.side, h.hip, h.up].join());
  }
  assert.equal(seen.size, GUNS.length);
  assert.ok(drawTime('sniper') > drawTime('pistol'), 'a long rifle takes longer to bring up');
  assert.ok(HANDLING.hunting.hip > HANDLING.smg.hip, 'a scoped rifle is poor from the hip, a submachine gun good');
});

test('aiming is exact on a steady first shot; the hip, running, jumping and long strings open the cone', () => {
  for (const id of GUNS) {
    const aimed = { ...shotCone(id, { aim: 1 }) }, hip = { ...shotCone(id, { aim: 0 }) };
    const run_ = { ...shotCone(id, { aim: 1, speed: 6 }) }, air = { ...shotCone(id, { aim: 1, air: true }) };
    assert.equal(aimed.sway, 0, id);
    assert.ok(aimed.scale <= 1 && (WEAPONS[id].pellets > 1 || aimed.scale < 0.6), `${id} first aimed shot`);
    assert.ok(hip.sway > aimed.sway && run_.sway > aimed.sway && air.sway > run_.sway - 0.05, id);
    assert.ok(shotCone(id, { aim: 0, crouch: 1 }).sway < hip.sway, `${id} steadier crouched`);
    // Other players' games accept a hit within 0.2 rad of the shot.
    assert.ok(shotCone(id, { aim: 0, speed: 12, air: true, blind: true, bloom: 0.2 }).sway < 0.2, id);
  }
  assert.deepEqual({ ...shotCone('fist', {}) }, { sway: 0, scale: 1 });
});

test('recoil climbs, mostly comes back, and is the same at 30 and 144 frames a second', () => {
  const string = (fps) => {
    const r = new Recoil(), dt = 1 / fps;
    let pitch = 0, top = 0, due = 0;
    for (let t = 0; t < 3; t += dt) {
      if (t < 1 && t >= due - 1e-9) { r.shot('rifle', WEAPONS.rifle.rate, { aim: 1 }, half); due += 1 / WEAPONS.rifle.rate; }
      pitch += r.step(dt)[0];
      top = Math.min(top, pitch);
    }
    return { top, end: pitch };
  };
  const slow = string(30), fast = string(144);
  assert.ok(slow.top < -0.03, 'a second of fire climbs');
  assert.ok(Math.abs(slow.top - fast.top) < 0.2 * Math.abs(fast.top), `${slow.top} against ${fast.top}`);
  assert.ok(fast.end > fast.top * 0.6, 'most of the climb comes back');
  assert.ok(fast.end <= 1e-9, 'never below where the string began');
});

test('pulling down pays for the climb, so the view does not sink below the target afterwards', () => {
  const r = new Recoil(), dt = 1 / 60;
  let view = 0, last = 0;
  for (let t = 0; t < 3; t += dt) {
    if (t < 1 && Math.floor(t * 10) !== Math.floor((t - dt) * 10)) r.shot('rifle', 10, { aim: 1 }, half);
    const pull = view < 0 ? Math.min(0.02, -view) : 0; // the player holds the sight on the target
    view += pull;
    view += r.step(dt, view - last)[0];
    last = view;
  }
  assert.ok(Math.abs(view) < 0.006, `ends on target, ${view}`);
});

test('the sideways walk is a pattern, and a new string starts it over', () => {
  const a = [0, 1, 2, 3].map((n) => shotKick('smg', n, {}, half)[1]);
  const b = [0, 1, 2, 3].map((n) => shotKick('smg', n, {}, half)[1]);
  assert.deepEqual(a, b);
  assert.ok(new Set(a.map((v) => v.toFixed(5))).size > 2);
  assert.ok(shotKick('smg', 9, {}, half)[0] < shotKick('smg', 0, {}, half)[0], 'the grip settles');
  assert.ok(shotKick('rifle', 0, { device: 'touch' }, half)[0] < shotKick('rifle', 0, {}, half)[0]);
  const r = new Recoil();
  r.shot('smg', 13, {}, half); r.shot('smg', 13, {}, half);
  assert.equal(r.n, 2);
  for (let k = 0; k < 60; k++) r.step(1 / 60);
  r.shot('smg', 13, {}, half);
  assert.equal(r.n, 1);
});

test('aim comes up over the time the weapon needs and drops at once', () => {
  let k = 0, t = 0;
  while (k < 1) { k = aimStep(k, true, 'sniper', 1 / 60); t += 1 / 60; }
  assert.ok(Math.abs(t - HANDLING.sniper.up) < 0.04);
  assert.equal(aimStep(1, false, 'sniper', 0.1), 0);
});

test('a click a moment too early fires when the gun is ready; an old one does not', () => {
  const l = holding('pistol');
  assert.equal(cmb.pullTrigger(l, { pressed: true }).fired, true);
  run(l, 1 / WEAPONS.pistol.rate - 0.1);
  assert.equal(cmb.pullTrigger(l, { pressed: true }).fired, false, 'not ready yet');
  let fired = 0;
  for (let t = 0; t < 0.5; t += 1 / 60) { cmb.loadoutStep(l, 1 / 60); if (cmb.pullTrigger(l).fired) fired++; }
  assert.equal(fired, 1, 'the kept click fires once');
  const slow = holding('hunting');
  cmb.pullTrigger(slow, { pressed: true });
  cmb.loadoutStep(slow, 0.05);
  cmb.pullTrigger(slow, { pressed: true }); // far too early
  fired = 0;
  for (let t = 0; t < 2; t += 1 / 60) { cmb.loadoutStep(slow, 1 / 60); if (cmb.pullTrigger(slow).fired) fired++; }
  assert.equal(fired, 0);
});

test('a magazine swap with rounds left is quicker than from empty, and no round is lost or made', () => {
  for (const id of GUNS.filter((g) => RELOAD_STEPS[g]?.gone != null)) {
    const time = (clip) => {
      const l = holding(id, clip), had = rounds(l, id);
      assert.ok(cmb.startReload(l), id);
      let t = 0;
      while (l.reload > 0) { cmb.loadoutStep(l, 1 / 240); t += 1 / 240; assert.equal(rounds(l, id), had, id); }
      assert.equal(l.clip[id], WEAPONS[id].clip, id);
      return t;
    };
    const part = time(1), empty = time(0);
    assert.ok(part < empty - 0.05, `${id}: ${part} against ${empty}`);
    assert.ok(Math.abs(empty - WEAPONS[id].reload) < 0.02, id);
  }
});

test('a shot breaks off a reload while there is a round to fire, not with the magazine out', () => {
  const s = RELOAD_STEPS.pistol, early = holding('pistol', 4);
  cmb.startReload(early);
  early.reload = early.reloadTotal * (1 - s.gone * 0.5);
  if (early.reloadTotal * s.gone * 0.5 >= 0.3) assert.equal(cmb.pullTrigger(early, { pressed: true }).fired, true);
  const out = holding('pistol', 4);
  cmb.startReload(out);
  reloadTo(out, (s.gone + s.seat) / 2);
  assert.equal(out.clip.pistol, 0);
  assert.equal(cmb.pullTrigger(out, { pressed: true }).fired, false);
  assert.ok(out.reload > 0, 'the reload goes on');
  const seated = holding('pistol', 4);
  cmb.startReload(seated);
  reloadTo(seated, s.seat + 0.01);
  assert.equal(seated.clip.pistol, WEAPONS.pistol.clip);
  assert.equal(cmb.pullTrigger(seated, { pressed: true }).fired, true, 'a fresh magazine on a chambered round');
});

test('a reload broken off by a switch carries on with the magazine already out', () => {
  const l = holding('rifle', 5), had = rounds(l, 'rifle');
  cmb.startReload(l);
  reloadTo(l, RELOAD_STEPS.rifle.gone + 0.02);
  cmb.giveWeapon(l, 'pistol', 20);
  cmb.selectWeapon(l, 'pistol');
  assert.equal(l.reload, 0);
  assert.equal(l.out.rifle, true);
  cmb.selectWeapon(l, 'rifle');
  if (!(l.reload > 0)) cmb.startReload(l);
  assert.ok(l.reload < WEAPONS.rifle.reload * 0.9, 'does not start from nothing');
  while (l.reload > 0) cmb.loadoutStep(l, 1 / 120);
  assert.equal(l.clip.rifle, WEAPONS.rifle.clip);
  assert.equal(l.out.rifle, false);
  assert.equal(rounds(l, 'rifle'), had);
});

test('an open cylinder is snapped shut before it fires what is left', () => {
  const l = holding('revolver', 3);
  cmb.startReload(l);
  reloadTo(l, 0.3);
  assert.equal(cmb.pullTrigger(l, { pressed: true }).fired, false);
  assert.equal(l.reload, 0);
  let t = 0, fired = false;
  while (!fired && t < 1) { cmb.loadoutStep(l, 1 / 60); t += 1 / 60; fired = cmb.pullTrigger(l).fired; }
  assert.ok(fired && t > 0.2 && t < 0.35, `${t}`);
  assert.equal(l.clip.revolver, 2);
});

test('the crosshair ignores what is beside or behind the player', () => {
  const body = { x: 0, y: 0, z: 0 }, f = [0, 0, 1];
  const over = clearOfBody([0.6, 1.7, -2.2], f, body);
  assert.equal(over.through, false);
  assert.ok(over.from > 2.2 && over.from < 3);
  assert.equal(clearOfBody([0, 1.6, -4], f, body).through, true, 'the plain camera looks at the back of the head');
  // A wall 1 m from the camera, beside the player, is not aimed at; the one 10 m ahead is.
  const walls = [-1.2, 10], solid = (o, max) => { const t = Math.min(...walls.map((z) => z - o[2]).filter((d) => d >= 0)); return t <= max ? t : Infinity; };
  const at = crosshairPoint([0.6, 1.7, -2.2], f, over.from, 50, solid, () => Infinity);
  assert.ok(Math.abs(at.point[2] - 10) < 1e-9);
  assert.equal(crosshairPoint([0, 1.7, 0], f, 0, 50, () => Infinity, () => Infinity).distance, 50);
});

test('the crosshair opens to where the rounds land on the screen', () => {
  // 0.05 rad at 60 degrees over 720 px: tan(.05) / tan(30 deg) * 360 = 31 px.
  assert.equal(crosshairGap(0.05, 60, 720), 31);
  assert.ok(crosshairGap(0.05, 46, 720) > 31, 'zoomed in, the same cone looks wider');
  assert.equal(crosshairGap(0, 60, 720), 3);
  assert.ok(crosshairGap(5, 60, 720) <= 144);
});
