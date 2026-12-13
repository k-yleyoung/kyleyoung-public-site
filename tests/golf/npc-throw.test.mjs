// Pedestrians struck by vehicles (peds.js): a launch from closing speed and both masses, a flight
// handed to human-body.js, bounces, a slide to rest and getting up.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { Peds, vehicleThrow } from '../../public/golf/js/peds.js';
import { bodyPose } from '../../public/golf/js/human-body.js';

const flat = (wall = Infinity) => ({
  inBounds: () => true,
  heightAt: () => 240,
  surfaceAt: (x, z) => z >= wall ? SURFACE.BUILDING : SURFACE.ROUGH,
  buildingAt: (x, z) => z >= wall ? {} : null,
});
const kmh = (v) => v / 3.6;

/** Strike one walker at the origin from behind with a vehicle driving +z; returns the crowd and the person. */
function strike(speed, { mass = 1400, height = 1.45, world = flat(), id = 2 } = {}) {
  const peds = new Peds([{ kind: 'sidewalk', pts: [[0, -200], [0, 200]] }], world, { rng: () => 0.3 });
  peds.applySnapshot([[id, 0, 0, Math.PI, 0, [0, 0, 0, 0], 0, 200, 1, 10, 0]]);
  peds.max = 1;
  const p = peds.peds[0];
  peds.hit(id, { from: [0, -1], force: speed / 12, vehicle: { speed, mass, height, x: 0.3, z: -2.2, heading: Math.PI } });
  return [peds, p];
}
/** Run until the body comes to rest; returns how far it went and its highest point above the ground. */
function settle(peds, p) {
  let top = 0;
  for (let t = 0; t < 10; t += 1 / 60) {
    peds.step(1 / 60, {});
    top = Math.max(top, p.y - 240);
    const b = p._body;
    if (!b || (b.onGround && !b.vx && !b.vz)) break;
  }
  return [Math.hypot(p.x, p.z), top];
}

test('throw distance grows with impact speed as in car-pedestrian reconstructions', () => {
  const at = (v) => settle(...strike(kmh(v)))[0];
  const d30 = at(30), d50 = at(50), d70 = at(70);
  assert.ok(d30 > 3.5 && d30 < 8, `30 km/h: ${d30.toFixed(1)} m`);
  assert.ok(d50 > 11 && d50 < 17, `50 km/h: ${d50.toFixed(1)} m`);
  assert.ok(d70 > 21 && d70 < 30, `70 km/h: ${d70.toFixed(1)} m`);
});

test('a heavier vehicle throws further at the same speed; a tall flat front throws low', () => {
  const cart = vehicleThrow(kmh(40), 450, 1.8);
  const car = vehicleThrow(kmh(40), 1400, 1.45);
  const truck = vehicleThrow(kmh(40), 9000, 3.4);
  assert.ok(cart[0] < car[0] && car[0] < truck[0], 'momentum share M / (M + m)');
  assert.ok(truck[1] < car[1] / 2, 'forward projection, not a wrap over the bonnet');
  const [, top] = settle(...strike(kmh(50), { mass: 9000, height: 3.4 }));
  assert.ok(top < 0.2);
});

test('a slow bump knocks someone down without throwing them', () => {
  const [along, up] = vehicleThrow(3.5, 1400);
  assert.equal(up, 0);
  const [peds, p] = strike(3.5);
  assert.equal(p.state, 'down');
  assert.equal(p._body, null);
  const [d] = settle(peds, p);
  assert.ok(d < 1.2 && along > 1);
});

test('the flight is handed to human-body.js: a knocked body squared to the push, flying, then down', () => {
  const [peds, p] = strike(kmh(50));
  const b = p._body;
  assert.ok(b && b.knocked && !b.onGround && b.vy > 0);
  assert.ok(b.knockSpeed > 10);
  // Struck from behind (driving +z into someone walking +z): pitched forward, face down.
  assert.equal(b.knockFront, false);
  assert.ok(Math.abs(Math.atan2(Math.sin(b.heading - Math.PI), Math.cos(b.heading - Math.PI))) < 0.4);
  const pose = { bodyY: 0, bodyRx: 0, torsoRx: 0, torsoRy: 0, headRx: 0, headRy: 0, roll: 0, headRoll: 0,
    armL: [0, 0], armR: [0, 0], legL: [0, 0], legR: [0, 0], elbowL: 0, elbowR: 0, kneeL: 0, kneeR: 0,
    feet: [{}, {}] };
  const floorAt = () => 240;
  let spun = 0;
  for (let t = 0; t < 2; t += 1 / 60) {
    peds.step(1 / 60, {});
    const h = bodyPose(pose, { body: p._body, t, floorAt, anim: 'down' }, p.heading, false);
    assert.ok(Number.isFinite(h) && Number.isFinite(pose.bodyRx) && Number.isFinite(pose.bodyY));
    spun = Math.max(spun, Math.abs(pose.bodyRx));
  }
  assert.ok(spun > 1.2, 'tumbles flat');
  assert.ok(p._body.onGround);
});

test('a hard hit stays down; a lighter one lies still, rises and walks on', () => {
  const [hardPeds, hard] = strike(kmh(60));
  for (let t = 0; t < 20; t += 0.1) hardPeds.step(0.1, {});
  assert.equal(hard.state, 'down');
  const [peds, p] = strike(kmh(30));
  let rose = 0;
  for (let t = 0; t < 15 && p.state === 'down'; t += 0.05) {
    peds.step(0.05, {});
    if (p._body) rose = Math.max(rose, p._body.rise);
  }
  assert.ok(rose > 0.9, 'gets up through the body pose');
  assert.notEqual(p.state, 'down');
  assert.equal(p._body, null);
});

test('a wall stops a thrown body', () => {
  const [peds, p] = strike(kmh(70), { world: flat(6) });
  settle(peds, p);
  assert.ok(p.z < 6);
});
