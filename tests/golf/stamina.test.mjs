import test from 'node:test';
import assert from 'node:assert/strict';
import { STAMINA, breathe, dueSprints, newStamina, sprintLoss, sprintSeconds, stamina, staminaBar } from '../../public/golf/js/stamina.js';
import { avatarStep, newAvatar } from '../../public/golf/js/avatar.js';
import { footInput } from '../../public/golf/js/foot-moves.js';
import { emptyTown, readTown, townAction } from '../../public/golf/js/town-progress.js';
import { dayCounts } from '../../public/golf/js/town-tally.js';

const DT = 1 / 60;
const env = { floorAt: () => 0, blocked: () => false, topAt: () => null, waterAt: () => null, inBounds: () => true };
/** The player on open ground, moved the way roam.js moves them. */
function player(town = emptyTown()) {
  const sent = [], notices = [];
  const roam = { avatar: newAvatar([0, 0], 0, env), cam: { yaw: 0 }, hipAim: 0, fightBusy: 0, sent, notices, hud: { showNotice: (t) => notices.push(t) },
    town: { wallet: { town }, update: async (action) => { sent.push(action); return townAction(town, 0, action); } } };
  roam.go = (seconds, i = { run: true }) => { for (let t = 0; t < seconds - 1e-9; t += DT) { const input = footInput(roam, i, i.still ? [0, 0] : [0, -1]); avatarStep(roam.avatar, input, env, DT); stamina(roam, input, DT); } return Math.hypot(roam.avatar.vx, roam.avatar.vz); };
  return roam;
}

test('a newcomer sprints flat out for a quarter of a minute, then slows but still beats a run', () => {
  const p = player();
  assert.ok(Math.abs(p.go(14) - 9.2) < .05, 'full pace');
  const tired = p.go(12);
  assert.ok(tired > 7.5 && tired < 7.7, `${tired} m/s`);
  assert.equal(p.notices.length, 1);
  p.go(10);
  assert.equal(p.notices.length, 1, 'told once');
  assert.ok(p.go(2, {}) < tired - .8, 'a run is slower');
  p.avatar.crouched = false;
  assert.ok(tired >= 7, 'and a slide is still possible');
});

test('the pace never jumps, whether the breath runs out or comes back', () => {
  const p = player(); p.go(1);
  let before = Math.hypot(p.avatar.vx, p.avatar.vz), worst = 0;
  for (let i = 0; i < 40 * 60; i++) { const v = p.go(DT); worst = Math.max(worst, Math.abs(v - before)); before = v; }
  assert.ok(worst < .02, `${worst} m/s in a frame`);
});

test('breath comes back at rest, more slowly at a run, and not while sprinting', () => {
  const after = (i, t) => { const p = player(); p.go(30); p.go(t, i); return p.stamina.left; };
  assert.equal(after({ still: true }, 12.5), 1);
  assert.ok(after({}, 12.5) > .4 && after({}, 12.5) < .55);
  assert.equal(after({ run: true }, 5), 0);
});

test('a drive is a rest too', () => {
  const p = player(); p.time = 100; p.go(30); assert.ok(p.stamina.left < .01);
  p.time = 106; p.go(DT, {}); assert.ok(p.stamina.left > .5 && p.stamina.left < .6);
  p.time = 160; p.go(DT, {}); assert.equal(p.stamina.left, 1);
});

test('the bar shows only while some breath is gone', () => {
  const p = player();
  assert.equal(staminaBar(p.stamina), -1);
  p.go(5); assert.ok(staminaBar(p.stamina) >= 70 && staminaBar(p.stamina) <= 80);
  p.go(6, { still: true }); assert.equal(staminaBar(p.stamina), -1);
});

test('sprinting makes the breath longer, a little, and never more than a set amount', () => {
  assert.equal(sprintSeconds(0), STAMINA.seconds);
  assert.equal(sprintSeconds(STAMINA.half), STAMINA.seconds + STAMINA.more / 2);
  assert.ok(sprintSeconds(99_999) < STAMINA.seconds + STAMINA.more);
  const town = emptyTown(); town.tally.sprints = 80;
  const fit = player(town), fresh = player(); fit.go(16); fresh.go(16);
  assert.ok(fit.stamina.left > fresh.stamina.left + .1);
});

test('the metres are saved in the town save, every 500 m or when the sprint ends, and survive a restart', () => {
  const town = emptyTown(), p = player(town);
  p.go(40); assert.equal(p.sent.length, 0, 'about 330 m: not yet');
  p.go(30); assert.deepEqual(p.sent, [{ type: 'sprinted', n: 5 }]);
  p.go(20); assert.equal(p.sent.length, 1);
  p.go(1, { still: true });
  assert.equal(p.sent.length, 2, 'the sprint is over: the rest is written down');
  assert.equal(town.tally.sprints, 5 + p.sent[1].n);
  assert.equal(readTown(JSON.parse(JSON.stringify(town))).tally.sprints, town.tally.sprints);
  const s = newStamina(); s.metres = 90; assert.equal(dueSprints(s, false), 0, 'a few steps are not written down');
});

test('nobody can write a wild number, and an older save reads as a newcomer', () => {
  for (const n of [-3, 1.5, 'x', Infinity, undefined]) { const t = emptyTown(); townAction(t, 0, { type: 'sprinted', n }); assert.equal(t.tally.sprints, 0, `${n}`); }
  const t = emptyTown(); townAction(t, 0, { type: 'sprinted', n: 5000 }); assert.equal(t.tally.sprints, 20);
  const old = emptyTown(); delete old.tally.sprints; assert.equal(readTown(old).tally.sprints, 0);
  assert.ok(!('sprints' in dayCounts(emptyTown())), 'and it is no daily task');
});

test('rolling, cover, falls and swimming take no breath, and other bodies never tire', () => {
  const s = newStamina(); breathe(s, { sprinting: false, running: true, speed: 9, sprints: 0 }, 5); assert.equal(s.left, 1);
  assert.equal(sprintLoss(undefined), 0);
  const a = newAvatar([0, 0], 0, env); for (let i = 0; i < 3600; i++) avatarStep(a, { move: [0, -1], sprint: true }, env, DT);
  assert.ok(Math.hypot(a.vx, a.vz) > 9.1);
});
