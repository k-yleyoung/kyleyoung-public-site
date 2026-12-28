// Small rewards while driving (drive-rewards.js): near misses and clean fast stretches, and the drift chain's donuts.
import assert from 'node:assert/strict';
import test from 'node:test';
import { DriveRewards, REWARD } from '../../public/golf/js/drive-rewards.js';
import { DriftChain } from '../../public/golf/js/drive-dynamics.js';
import { COMFORT_DEFAULTS, COMFORT_OPTIONS, comfortSettings } from '../../public/golf/js/player-comfort.js';

const pass = (over = {}) => ({ kind: 'car', side: 1, gap: .5, closing: 30, speed: 12, object: {}, ...over });
const run = (r, seconds, v, seen = () => ({})) => { const got = []; for (let i = 0; i < seconds * 60; i++) { const e = r.step(v, 1 / 60, seen(i)); if (e) got.push(e); } return got; };

test('a close pass counts half a second later if nothing was touched, and adds up while they keep coming', () => {
  const r = new DriveRewards(), v = { speed: 25, lat: 0 };
  assert.deepEqual(run(r, .4, v, (i) => (i ? {} : { near: [pass()] })), []);
  const [one] = run(r, .2, v);
  assert.ok(one.type === 'near' && one.chain === 1 && one.pay === 5);
  assert.match(r.view().text, /^Near miss$/);
  const [two] = run(r, 1, v, (i) => (i ? {} : { near: [pass()] }));
  assert.ok(two.chain === 2 && two.pay === 10 && two.boost > one.boost);
  run(r, REWARD.chain + 1, v);
  assert.equal(r.view(), null, 'shown briefly');
  assert.equal(run(r, 1, v, (i) => (i ? {} : { near: [pass()] }))[0].chain, 1);
});

test('no near miss for a touch, a parked car, a wide or slow pass, a pole, or the same car again', () => {
  const v = { speed: 25, lat: 0 };
  const once = (near, impact = 0) => run(new DriveRewards(), 1.5, v, (i) => ({ near: i ? [] : near, impact: i === 12 ? impact : 0 })).length;
  assert.equal(once([pass()]), 1);
  assert.equal(once([pass()], 4), 0);
  for (const over of [{ speed: 0 }, { gap: 1.4 }, { closing: 12 }, { kind: 'post' }]) assert.equal(once([pass(over)]), 0, JSON.stringify(over));
  const same = {}, r = new DriveRewards();
  assert.equal(run(r, 6, v, (i) => ({ near: i % 60 ? [] : [pass({ object: same })] })).length, 1);
});

test('a clean fast run pays at half a mile and at every mile; a knock, the grass or dawdling starts it again', () => {
  const v = { speed: 30, lat: 0 }, r = new DriveRewards();
  const got = run(r, 2.1 * REWARD.mile / 30, v);
  assert.deepEqual(got.map((e) => [e.miles, e.pay]), [[.5, 10], [1, 20], [2, 40]]);
  const broken = (seen, speed = 30) => { const q = new DriveRewards(); run(q, 20, v); run(q, 4, { speed, lat: 0 }, seen); return q.metres; };
  assert.ok(broken(() => ({})) > 700);
  assert.ok(broken((i) => ({ impact: i ? 0 : 6 })) < 130);
  assert.equal(broken(() => ({ road: false })), 0);
  assert.equal(broken(() => ({}), 8), 0);
  assert.ok(broken((i) => ({ road: i > 20 })) > 600, 'a wheel on the verge is forgiven');
});

test('going round in circles stops paying after a turn or so; changing direction pays in full again', () => {
  const slide = (yaw, seconds) => { const d = new DriftChain({ store: null }), v = { speed: 12, slip: -.5, heading: 0 }; for (let i = 0; i < seconds * 60; i++) { v.heading += yaw(i / 60) / 60; v.slip = -.5 * Math.sign(yaw(i / 60)); d.step(v, 1 / 60); } return d.points * d.multiplier; };
  const donut = slide(() => 1.2, 24), once = slide(() => 1.2, 6), linked = slide((t) => (Math.floor(t / 4) % 2 ? -1.2 : 1.2), 24);
  assert.ok(donut < 1.6 * once, `${once} ${donut}`);
  assert.ok(linked > 4 * donut, `${linked} ${donut}`);
});

test('the bonuses have a switch among the settings, on unless turned off', () => {
  assert.equal(COMFORT_DEFAULTS.bonus, 'on');
  assert.deepEqual(Object.keys(COMFORT_OPTIONS.bonus[1]), ['on', 'off']);
  assert.equal(comfortSettings({ bonus: 'off' }).bonus, 'off');
  assert.equal(comfortSettings({ bonus: 'loud' }).bonus, 'on');
});

test('a wheelie or a stoppie pays once it is down again, by its length, and not when the rider comes off', () => {
  const ride = (r, wheelie, seconds, speed = 15, more = {}) => run(r, seconds, { speed, lat: 0, wheelie, ...more })[0] ?? null;
  const r = new DriveRewards();
  assert.equal(ride(r, .5, 4.1), null, 'nothing while it is up');
  assert.deepEqual([r.view().text, r.view().sub], ['Wheelie', '202 ft']);
  const won = ride(r, 0, 1);
  assert.ok(won.type === 'lift' && won.way === 1 && Math.abs(won.metres - 61.5) < 1 && won.pay === 20 && !won.best && won.boost > .1, JSON.stringify(won));
  assert.equal(r.view().text, 'Wheelie');
  ride(r, .5, 6);
  assert.ok(ride(r, 0, 1).best);
  assert.equal(r.view().text, 'Best wheelie');
  ride(r, .5, .5);
  assert.equal(ride(r, 0, 1), null, 'too short');
  ride(r, -.3, 1);
  assert.equal(ride(r, 0, 1).way, -1);
  ride(r, .5, 60);
  assert.equal(ride(r, 0, 1).pay, 25, 'the most one pays');
  for (const end of [{ spill: 'loop' }, { fallen: 1 }, { wrecked: true }]) {
    ride(r, .5, 4);
    ride(r, 0, .1, 15, end);
    assert.equal(ride(r, 0, 1), null, Object.keys(end)[0]);
  }
  ride(r, .05, 4);
  assert.equal(ride(r, 0, 1), null, 'a wheel barely off the road is no wheelie');
});
