// Wheels over kerbs (kerb-strike.js): found where the street plan draws them, felt by the player's car, never a stop.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Kerbs, KerbStrike, kerbLines } from '../../public/golf/js/kerb-strike.js';
import { newVehicle, vehicleSpec, vehicleStep } from '../../public/golf/js/vehicle.js';
import { BIKE_KINDS } from '../../public/golf/js/bike-designs.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { makeWorld } from './helpers.mjs';

const flat = makeWorld({ paint: () => SURFACE.ROAD, height: () => 10 });
const COURSE = { tiles: { size: 256, x0: 0, z0: 0, cols: 4, rows: 4 } };
// A street along x at z = 100, 10 m wide, with an opening from x = 120 to 130.
const run = (x0, x1, more = {}) => ({ type: 'kerb', half: 5, a: [x0, 100], b: [x1, 100], x: (x0 + x1) / 2, z: 100, ...more });
const plan = (more) => { const items = []; for (let x = 60; x < 200; x += 5) if (x < 120 || x >= 130) items.push(run(x, x + 5, more)); return new Map([['0,0', items]]); };
const height = () => 10;

/** Drive kind over the street from the south at `speed`, `turn` radians off square, and say what happened. */
function hop(kind, speed, { turn = 0, items = plan(), x = 100, fps = 60, lat = 0, seconds = 2.2, heightAt = height, body = true } = {}) {
  const v = newVehicle(kind, [x, 100 + Math.max(8, speed * .4)], turn, { id: 'x' }), s = vehicleSpec(v), strike = new KerbStrike(), kerbs = new Kerbs(COURSE, items);
  v.y = 10; v.speed = speed; v.lat = lat; v.driver = 0;
  let hits = 0, worst = 0, pitch = 0, roll = 0, health = v.health;
  for (let t = 0; t < seconds; t += 1 / fps) {
    vehicleStep(v, { throttle: 0, steer: 0 }, flat, 1 / fps, { assist: true });
    const hard = strike.step(v, s, kerbs, heightAt, body);
    if (hard) { hits++; worst = Math.max(worst, hard); }
    pitch = Math.max(pitch, Math.abs(v.pitch)); roll = Math.max(roll, Math.abs(v.roll - (s.bike ? v.lean || 0 : 0)));
    if (v.spill || v.fallen) return { fell: v.spill || 'down', hits };
  }
  return { hits, worst, pitch, roll, v, lost: health - v.health };
}

test('a kerb is felt square on, less at an angle, and not at all where it is lowered or at a crawl', () => {
  const none = hop('car', 12, { items: new Map() }), square = hop('car', 12), along = hop('car', 12, { turn: 1.25 }), drive = hop('car', 12, { x: 125 });
  assert.equal(none.hits, 0);
  assert.equal(drive.hits, 0, 'the opening of a driveway');
  assert.equal(square.hits, 4, 'two axles, two kerbs');
  assert.ok(square.pitch > .02 && square.pitch < .12, `${square.pitch}`);
  assert.ok(along.worst < .65 * square.worst && along.roll > .008, `${along.worst} ${along.roll}`);
  assert.equal(hop('car', 1).worst ?? 0, 0);
  assert.ok(Math.abs(square.v.pitch) < .004 && square.v.impactMotion === undefined || Math.abs(square.v.pitch) < .01, 'and the springs settle');
});

test('no kerb stops, turns or damages a car', () => {
  for (const kind of ['car', 'suv', 'pickup', 'truck', 'coupe', 'roadster']) for (const speed of [5, 14, 30, 45]) {
    const free = hop(kind, speed, { items: new Map() }), over = hop(kind, speed);
    assert.equal(over.lost, 0, kind);
    assert.ok(over.v.speed > .86 * free.v.speed, `${kind} at ${speed}: ${over.v.speed} of ${free.v.speed}`);
    assert.ok(Math.abs(over.v.heading) < .01 && !(over.v.air > 0), kind);
  }
});

test('a rolled kerb is half of a square one, and the same at 30 and 120 frames a second', () => {
  const square = hop('car', 15), rolled = hop('car', 15, { items: plan({ low: true }) });
  assert.ok(rolled.worst < .6 * square.worst, `${rolled.worst} ${square.worst}`);
  const slow = hop('pickup', 15, { fps: 30 }), quick = hop('pickup', 15, { fps: 120 });
  assert.equal(slow.hits, quick.hits);
  assert.ok(Math.abs(slow.v.speed - quick.v.speed) < .3);
});

test('a slide that ends at the kerb is caught by it', () => {
  // Pointing along the street and sliding sideways over its north kerb.
  const slide = (items) => {
    const v = newVehicle('coupe', [90, 97.5], Math.PI / 2, { id: 'x' }), s = vehicleSpec(v), strike = new KerbStrike(), kerbs = new Kerbs(COURSE, items);
    v.y = 10; v.speed = 12; v.lat = -7;
    for (let t = 0; t < .35; t += 1 / 60) { vehicleStep(v, { handbrake: true }, flat, 1 / 60, { assist: true }); strike.step(v, s, kerbs, height); }
    return Math.abs(v.lat);
  };
  const free = slide(new Map()), caught = slide(plan());
  assert.ok(caught < .92 * free, `${caught} ${free}`);
});

test('every motorcycle and bicycle hops a kerb and stays up', () => {
  for (const kind of BIKE_KINDS) for (const speed of [3, 8, 16, 26]) for (const turn of [0, .9, 1.35]) {
    const over = hop(kind, speed, { turn });
    assert.equal(over.fell, undefined, `${kind} at ${speed}, ${turn}: ${over.fell}`);
    if (turn === 0 && speed > 5) assert.ok(over.pitch > .015 && over.pitch < .3, `${kind} at ${speed}: ${over.pitch}`);
  }
});

test('from the driver\'s seat the picture stays level: only speed, grip and sound answer', () => {
  for (const kind of ['car', 'pickup', 'sportbike']) {
    const inside = hop(kind, 14, { body: false }), free = hop(kind, 14, { items: new Map() });
    assert.ok(inside.hits > 0 && inside.pitch <= free.pitch + 1e-6 && inside.roll <= free.roll + 1e-6, `${kind} ${inside.pitch} ${free.pitch}`);
    assert.ok(inside.v.speed < free.v.speed);
  }
});

test('the kerb of a street on a bridge overhead is not under the wheels', () => {
  assert.equal(hop('car', 12, { heightAt: () => 16 }).hits, 0);
});

test('a tile is indexed once, and a place far from any kerb costs a look at an empty list', () => {
  const items = plan(), kerbs = new Kerbs(COURSE, items);
  assert.equal(kerbLines(items.get('0,0')), kerbLines(items.get('0,0')));
  assert.equal(kerbs.crossed(700, 700, 700, 701), null);
  assert.ok(kerbs.crossed(100, 104, 100, 106).square > .99);
});
