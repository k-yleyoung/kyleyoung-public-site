// Aim help for a gamepad and a touch screen: what it may do, and above all what it may not.
import assert from 'node:assert/strict';
import test from 'node:test';
import { AIM_HELP, aimHelp, helpTargets, helpedTurn, pickTarget } from '../../public/golf/js/aim-help.js';
import { COMFORT_DEFAULTS, COMFORT_OPTIONS, comfortSettings } from '../../public/golf/js/player-comfort.js';

const DT = 1 / 60, DEG = Math.PI / 180, open = () => true;
const free = { blocked: () => false, topAt: () => null };
const person = (deg, d = 12, more = {}) => ({ id: 'a', x: Math.sin(deg * DEG) * d, y: 0, z: -Math.cos(deg * DEG) * d, state: 'walk', ...more });
/** A player at the origin looking north, the camera at their head. */
function game({ peds = [], remote = [], police = [], device = 'pad', aim, aiming = true, env = free, mode = 'foot' } = {}) {
  return { player: { mode }, avatar: { x: 0, y: 0, z: 0 }, camera: { position: { x: 0, y: 1.6, z: 0 } }, cam: { yaw: 0, pitch: 0.03 }, aiming, hipAim: 0, device, env,
    comfort: comfortSettings({ aim }), systems: { peds: { peds } }, remoteTargets: remote, chase: { targets: () => police }, world: { heightAt: () => 0 } };
}
/** Play `n` frames of a stick; the view turns by what comes out. Returns degrees turned. */
function turn(r, { x = 0, y = 0, forward = 0, n = 30, each } = {}) {
  const from = r.cam.yaw;
  for (let k = 0; k < n; k++) { each?.(k); const i = { lookX: x * DT, lookY: y * DT, forward, strafe: 0 }; aimHelp(r, i, DT); r.cam.yaw += i.lookX; r.cam.pitch += i.lookY; }
  return (r.cam.yaw - from) / DEG;
}

test('a mouse is never helped, nor anyone who switched it off or is not aiming', () => {
  for (const o of [{ device: 'keys' }, { aim: 'off' }, { aiming: false }, { mode: 'golf' }, { mode: 'interior' }]) {
    const r = game({ peds: [person(2)], ...o });
    assert.equal(turn(r, { x: .5 }), turn(game({ ...o }), { x: .5 }), JSON.stringify(o));
  }
  assert.ok(turn(game({ peds: [person(2)], device: 'touch' }), { forward: 1 }) > .8, 'a touch screen is');
});

test('it draws gently towards somebody near the crosshair while the player steers, never by itself', () => {
  const r = game({ peds: [person(3)] });
  assert.ok(turn(r, { forward: 1, n: 60 }) > 1 && r.cam.yaw / DEG < 3.05, `${r.cam.yaw / DEG} degrees, not past them`);
  const still = game({ peds: [person(3)] });
  turn(still, { n: 20 }); // the first moment of aiming
  assert.equal(turn(still, { n: 60 }), 0, 'hands off the sticks: the view stays');
  assert.equal(turn(game({ peds: [person(20)] }), { forward: 1 }), 0, 'nobody near the crosshair');
  assert.equal(turn(game({ peds: [person(3, 200)] }), { forward: 1 }), 0, 'too far away');
});

test('over a target the view turns slower, but a push away always gets away', () => {
  const across = (r) => turn(r, { x: 1.5, n: 6 });
  assert.ok(across(game({ peds: [person(0)] })) < .75 * across(game()));
  const r = game({ peds: [person(0)] });
  assert.ok(turn(r, { x: 1.5, n: 40 }) > 25, `${r.cam.yaw / DEG} degrees after two thirds of a second`);
});

test('it follows part of the way when they walk past, and does not aim for the player', () => {
  const walker = person(0), r = game({ peds: [walker] });
  turn(r, { n: 20 });
  const got = turn(r, { n: 60, each: () => { walker.x += 1.4 * DT; } }), full = Math.atan2(walker.x, -walker.z) / DEG;
  assert.ok(got > .1 * full && got < .6 * full, `${got} of ${full} degrees`);
});

test('weaker against other players, weaker still on Light, and nothing for a protected one', () => {
  const pull = (o) => turn(game(o), { forward: 1, n: 4 });
  const ped = pull({ peds: [person(3)] }), other = pull({ remote: [{ kind: 'player', ...person(3) }] }), light = pull({ peds: [person(3)], aim: 'light' });
  assert.ok(other > 0 && other < .6 * ped, `${other} against ${ped}`);
  assert.ok(light > 0 && light < .7 * ped);
  assert.equal(pull({ remote: [{ kind: 'player', protected: true, ...person(3) }] }), 0);
});

test('never towards a child, somebody down, a car, or through a wall', () => {
  const pull = (o) => turn(game(o), { forward: 1 });
  assert.equal(pull({ peds: [person(3, 12, { child: true })] }), 0);
  assert.equal(pull({ peds: [person(3, 12, { state: 'down' })] }), 0);
  assert.equal(pull({ police: [{ kind: 'vehicle', ...person(3) }] }), 0);
  assert.ok(pull({ police: [{ kind: 'player', ...person(3), h: 1.8 }] }) > 0, 'an officer');
  const wall = { blocked: (x, z, r) => Math.abs(z + 6) < .2 + r, topAt: () => Infinity }, fence = { ...wall, topAt: () => 1 };
  assert.equal(pull({ peds: [person(3)], env: wall }), 0);
  assert.ok(pull({ peds: [person(3)], env: fence }) > 0, 'over a low fence');
  assert.deepEqual(helpTargets(game({ peds: [person(1, 9, { child: true })] })), []);
});

test('of two it keeps the one it had, and the setting is offered', () => {
  const a = person(-2, 12, { id: 'a' }), b = person(1.8, 12, { id: 'b' }), eye = { x: 0, y: 1.6, z: 0 }, cam = { yaw: 0, pitch: .03 };
  assert.equal(pickTarget(eye, cam, [a, b], open).id, 'b');
  assert.equal(pickTarget(eye, cam, [a, b], open, 'a').id, 'a');
  assert.deepEqual(helpedTurn({ held: 1 }, null, { dx: .1, dy: .2, busy: true }, 1, DT), { dx: .1, dy: .2 });
  assert.ok(COMFORT_DEFAULTS.aim === 'on' && COMFORT_OPTIONS.aim[1].off && comfortSettings({ aim: 'x' }).aim === 'on');
  assert.ok(AIM_HELP.player < .5);
});
