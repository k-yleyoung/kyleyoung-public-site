import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { CHUTE, Parachute, jumperStep, newJumper } from '../../public/golf/js/parachute.js';
import { RiverAir } from '../../public/golf/js/river-air.js';
import { Roam } from '../../public/golf/js/roam.js';
import { gpsDestinations, gpsFirstGoal, gpsGuidance } from '../../public/golf/js/flight-instruments.js';

const source = name => readFileSync(new URL('../../public/golf/js/' + name, import.meta.url), 'utf8');
const idle = { turn: 0, forward: 0, open: false };

test('freefall builds toward terminal velocity and the canopy slows it to a steerable glide', () => {
  const c = newJumper(0, 3000, 0, 0, 60);
  assert.equal(c.speed, 18);
  for (let t = 0; t < 2; t += 0.02) jumperStep(c, 0.02, idle);
  assert.ok(c.vy < -15 && c.vy > -20, 'about 1 g at first: ' + c.vy);
  for (let t = 0; t < 30; t += 0.02) jumperStep(c, 0.02, idle);
  assert.ok(c.vy < -CHUTE.terminal * 0.97 && c.vy >= -CHUTE.terminal, 'near terminal: ' + c.vy);
  assert.ok(Math.abs(c.speed - CHUTE.track.still) < 0.5);
  jumperStep(c, 0.02, { ...idle, open: true });
  assert.equal(c.open, true);
  assert.equal(c.auto, false);
  const before = c.y;
  for (let t = 0; t < 1; t += 0.02) jumperStep(c, 0.02, idle);
  assert.ok(c.vy < -35 && before - c.y > 45, 'the canopy takes time to fill: ' + c.vy);
  for (let t = 1; t < 6; t += 0.02) jumperStep(c, 0.02, idle);
  assert.equal(c.fill, 1);
  assert.ok(Math.abs(c.vy + CHUTE.sink) < 0.1, 'canopy sink: ' + c.vy);
  for (let t = 0; t < 5; t += 0.02) jumperStep(c, 0.02, { ...idle, forward: 1 });
  assert.ok(Math.abs(c.speed - CHUTE.glide.fast) < 0.1);
  for (let t = 0; t < 6; t += 0.02) jumperStep(c, 0.02, { ...idle, forward: -1 });
  assert.ok(Math.abs(c.speed - CHUTE.glide.slow) < 0.1);
  const heading = c.heading;
  for (let t = 0; t < 1; t += 0.02) jumperStep(c, 0.02, { ...idle, turn: 1 });
  assert.ok(Math.abs(c.heading - heading - CHUTE.turn) < 1e-9);
});

test('the automatic opener fires low and fast, never high or slow', () => {
  const fast = Object.assign(newJumper(0, 1000, 0, 0), { vy: -50 });
  jumperStep(fast, 0.02, idle, 400);
  assert.equal(fast.open, false);
  jumperStep(fast, 0.02, idle, CHUTE.opener.height - 1);
  assert.equal(fast.open, true);
  assert.equal(fast.auto, true);
  const slow = Object.assign(newJumper(0, 1000, 0, 0), { vy: -20 });
  jumperStep(slow, 0.02, idle, 50);
  assert.equal(slow.open, false);
});

function world(ground = 230) {
  const calls = { teleport: [], damage: [], toast: [], systems: 0 };
  const r = {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), cam: { yaw: 0 },
    world: { heightAt: () => ground, buildingAt: (x) => x > 2000 && x < 2060, waterAt: () => null },
    player: { mode: 'foot', x: 0, z: 0, y: ground }, avatar: { x: 0, z: 0, y: ground },
    hud: { visible: true, toast: (...a) => calls.toast.push(a) },
    input: { unlock() {}, keys: new Set(), touch: false },
    systems: { authority: 'host', update: () => calls.systems++ }, systemsContext: () => ({}), vehicles: new Map(),
    setRoamFov() {}, setPaused: on => calls.paused = on,
    teleport: (...at) => { calls.teleport.push(at); return Promise.resolve(); },
    damage: (...a) => calls.damage.push(a),
  };
  return { r, calls };
}
const fall = (chute, i = {}) => { let n = 0; while (chute.active && n++ < 20000) chute.step(1 / 60, { forward: 0, strafe: 0, ...i }); return n; };

test('a bail-out from RiverAir leaves the aircraft, falls, opens automatically and lands softly', async () => {
  const { r, calls } = world();
  const trip = Object.assign(Object.create(RiverAir.prototype), {
    r, chute: new Parachute(r), spec: { id: 'dart', span: 9 }, ground: () => 230, life: null,
    state: { x: 900, z: 1200, heading: Math.PI / 2, speed: 70, altitude: 1200, spec: {} },
  });
  const ended = [];
  trip.end = reason => ended.push(reason);
  trip.eject();
  assert.deepEqual(ended, ['eject']);
  assert.equal(trip.chute.active, true);
  assert.equal(trip.chute.c.x, 900);
  assert.equal(r.hud.visible, false);
  assert.equal(r.player.x, 900, 'the town loads under the jumper');
  assert.equal(trip.chute.camera(), true);
  assert.equal(r.scene.getObjectByName('Parachutist').visible, true);
  fall(trip.chute);
  assert.equal(trip.chute.active, false);
  assert.equal(trip.chute.landed.auto, true);
  assert.ok(trip.chute.landed.impact < 6);
  assert.equal(calls.teleport.length, 1);
  assert.ok(calls.teleport[0][0] > 900, 'glided east on its heading');
  await Promise.resolve();
  assert.deepEqual(calls.damage, []);
  assert.equal(r.hud.visible, true);
  assert.ok(calls.systems > 100, 'the town keeps running under the canopy');
  assert.equal(trip.chute.camera(), false);
});

test('the canopy answers the game\'s controls, a low bail-out lands hard, and buildings are stepped clear of', async () => {
  const { r, calls } = world();
  const chute = new Parachute(r);
  chute.start(0, 2000, 0, 0, 0);
  chute.step(1 / 60, { jump: true });
  assert.equal(chute.c.open, true);
  assert.equal(chute.c.auto, false);
  const heading = chute.c.heading;
  for (let n = 0; n < 60; n++) chute.step(1 / 60, { strafe: 1, forward: 1 });
  assert.ok(chute.c.heading > heading + 1.3);
  chute.step(1 / 60, { pause: true });
  assert.equal(calls.paused, true);
  fall(chute);
  await Promise.resolve();
  assert.deepEqual(calls.damage, []);

  const low = world();
  const drop = new Parachute(low.r);
  drop.start(2010, 230 + 60, 0, Math.PI / 2, 0); // above a building, too low for the canopy to fill
  drop.c.vy = -30;
  fall(drop);
  await Promise.resolve();
  assert.ok(drop.landed.harm >= 50, 'harm ' + drop.landed.harm);
  assert.deepEqual(low.calls.damage, [[drop.landed.harm, 'fall']]);
  assert.ok(low.calls.teleport[0][0] >= 2060, 'moved off the roof footprint');
});

test('roam hands its frame to the parachute and Brett\'s chute hooks are gone', () => {
  const stepped = [];
  const roam = Object.assign(Object.create(Roam.prototype), {
    emit() {}, paused: false, time: 0, roadSnow: 0, sky: 'auto', player: { mode: 'foot' },
    flight: { active: false, chute: { active: true, step: (dt, i) => stepped.push(i) } },
  });
  const intent = { forward: 1 };
  roam.step(1 / 60, intent);
  assert.deepEqual(stepped, [intent]);
  assert.match(source('roam.js'), /this\.flight\?\.chute\?\.camera\(dt\)/);
  assert.match(source('local-crime.js'), /air\?\.active \|\| air\?\.chute\?\.active/);
  assert.doesNotMatch(source('river-air.js') + source('local-crime.js'), /local\?*\.extras\?*\.planes|startChute/);
});

test('the flight GPS points to the airport runway or town with the distance and the turn to make', () => {
  const course = {
    spawn: { pos: [160, 215] },
    airportMap: { short: 'Airport', lot: [5200, 3500], runways: [{ centre: [[5000, 3000], [5400, 2600]] }] },
  };
  const goals = gpsDestinations(course);
  assert.deepEqual(goals, [{ name: 'Airport', x: 5200, z: 2800 }, { name: 'Town', x: 160, z: 215 }]);
  assert.equal(gpsFirstGoal(goals, 5100, 2900), 1, 'from the airport, head for town');
  assert.equal(gpsFirstGoal(goals, 300, 300), 0);
  const town = goals[1];
  assert.deepEqual(gpsGuidance(160, 215 + 3218.688, 0, town), { miles: 2, turn: 0, text: 'GPS · Town 2.0 mi · straight ahead' });
  assert.equal(gpsGuidance(160 - 1609.344, 215, 0, town).text, 'GPS · Town 1.0 mi · turn right 90°');
  assert.equal(Math.abs(gpsGuidance(160 + 1609.344, 215, Math.PI / 2, town).turn), 180);
  assert.equal(gpsGuidance(160 + 1609.344, 215, 0, town).text, 'GPS · Town 1.0 mi · turn left 90°');
  assert.equal(gpsGuidance(200, 215, 0, town).text, 'GPS · Town 0.0 mi · overhead');
  assert.deepEqual(gpsDestinations({}).map(g => g.name), ['Town']);
  assert.match(source('flight-instruments.js'), /gps\.textContent = guide\.text;/);
});
