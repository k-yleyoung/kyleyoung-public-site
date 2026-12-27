// The controller's motors while driving (pad-rumble.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { PadRumble, ROUGH, RUMBLE, steadyRumble } from '../../public/golf/js/pad-rumble.js';
import { DrivePlay } from '../../public/golf/js/drive-play.js';
import { COMFORT_OPTIONS, comfortSettings } from '../../public/golf/js/player-comfort.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { makeWorld } from './helpers.mjs';

const pad = (playEffect) => { const got = []; return { got, nav: { getGamepads: () => [null, { connected: true, vibrationActuator: { playEffect: playEffect ?? ((type, p) => { got.push({ type, ...p }); return Promise.resolve('complete'); }) } }] } }; };
const v = (more) => ({ kind: 'car', id: 'x', x: 0, z: 0, y: 0, heading: 0, speed: 20, lat: 0, air: 0, health: 100, ...more });

test('gravel, slides and anti-lock brakes tremble, a smooth street and the air do not', () => {
  const on = (more, rough = ROUGH.asphalt) => { const { strong, weak } = steadyRumble(v(more), rough); return Math.max(strong, weak); };
  assert.ok(on({}) < RUMBLE.least && on({ speed: 0 }, ROUGH.gravel) < RUMBLE.least && on({ air: 1 }, ROUGH.gravel) === 0);
  assert.ok(on({}, ROUGH.gravel) > .2 && on({ lat: 8 }) > .15 && on({ abs: 1 }) > .2);
});

test('a crash is felt at once, dies away, and the motors get no more than one order every 80 ms', () => {
  const { got, nav } = pad(), r = new PadRumble(nav);
  for (let i = 0; i < 30; i++) r.step(1 / 60, v(), ROUGH.asphalt);
  assert.equal(got.length, 0);
  r.hit(.9);
  r.step(1 / 60, v(), ROUGH.asphalt);
  assert.ok(got.length === 1 && got[0].type === 'dual-rumble' && got[0].strongMagnitude > .85);
  for (let i = 0; i < 60; i++) r.step(1 / 60, v(), ROUGH.asphalt);
  assert.ok(got.length > 3 && got.length <= 14, `${got.length}`);
  for (let i = 1; i < got.length; i++) assert.ok(got[i].strongMagnitude < got[i - 1].strongMagnitude);
  r.hit(.5, 1); r.step(1 / 60, v(), ROUGH.asphalt);
  assert.ok(got.at(-1).weakMagnitude > got.at(-1).strongMagnitude, 'a kerb is sharper than a wall');
});

test('no pad, no motor, one that refuses or throws: nothing happens', async () => {
  for (const nav of [undefined, {}, { getGamepads: () => [] }, { getGamepads: () => [{ connected: true }] }, pad(() => Promise.reject(new Error('NotSupportedError'))).nav, pad(() => { throw new TypeError('no such effect'); }).nav]) {
    const r = new PadRumble(nav);
    r.nav = nav;
    r.hit(1);
    r.step(1 / 60, v(), ROUGH.gravel);
  }
  await new Promise((done) => setTimeout(done, 5));
});

test('only for someone driving with a pad, and the setting switches it off', () => {
  const world = makeWorld({ paint: () => SURFACE.ROAD, height: () => 0 }), { got, nav } = pad();
  const r = { world, course: { roads: [] }, comfort: comfortSettings(), device: 'keys', game: {}, hud: { showNotice() {}, setCash() {} }, driftChain: { view: () => null } };
  const play = new DrivePlay(r), crash = () => { play.reset(); play.step(v(), 1 / 60, [], [{ kind: 'building', speed: 9, absorbed: 9 }]); return got.length; };
  play.rumble.nav = nav;
  assert.equal(crash(), 0);
  r.device = 'pad';
  assert.equal(crash(), 1);
  r.comfort = comfortSettings({ rumble: 'off' });
  assert.equal(r.comfort.rumble, 'off');
  assert.equal(crash(), 1);
  assert.ok(COMFORT_OPTIONS.rumble);
});
