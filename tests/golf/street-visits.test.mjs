// Benches, stools and shop doors (street-visits.js), the seated pose (people.js) and heads turning to a loud car (peds.js).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as THREE from 'three';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { buildWalkways, Peds, pedestrianAnimation, pedestrianMover } from '../../public/golf/js/peds.js';
import { People } from '../../public/golf/js/people.js';
import { ANKLE_Y, SEATING } from '../../public/golf/js/person-gait.js';
import { SEATS, seatAt } from '../../public/golf/js/street-visits.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async (path) => new Response(await readFile(new URL(path))));
const paths = buildWalkways(world.course, world);
const BENCH = SEATS.find(s => s.kind === 'bench' && !s.via.length);
const DRY = { time: 12, rain: 0 }, WET = { time: 12, rain: .8 };

function crowdNear(seat, max = 1) {
  const calls = { n: 0 };
  const crowd = new Peds(paths, world, { rng: () => { calls.n++; return .4; }, max, streetLife: true });
  const way = crowd._visits._way(seat)[0], f = crowd._nearest(way[0], way[1]);
  crowd._id = 3; // every third person carries shopping and never sits
  const p = crowd._newPed(f.w, f.s, 1, f.x, f.z);
  p._pace = 1.3; p._walkFor = 1000;
  crowd.peds.push(p);
  crowd._localWait = 1e9; // nobody else turns up
  return { crowd, p, calls, ctx: { players: [{ id: 'me', x: f.x + 20, z: f.z, y: 0, onFoot: false, heading: 0 }], weather: DRY, threats: [], vehicles: [] } };
}
const run = (crowd, ctx, until, most = 90) => {
  crowd._anchors.set('me', { x: ctx.players[0].x, z: ctx.players[0].z });
  for (let i = 0; i < most * 30; i++) { crowd.step(1 / 30, ctx); if (until()) return true; }
  return false;
};
const sit = (it) => {
  const seat = it.crowd._visits.seatNear(it.crowd, it.p.x, it.p.z);
  assert.ok(seat, 'the bench is within reach of the sidewalk');
  for (let i = 0; i < 12 && !it.p._visit?.seat; i++) { it.crowd._visits.cancel(it.p); it.crowd._visits.offer(it.crowd, it.p, true); }
  assert.ok(it.p._visit?.seat);
  assert.ok(run(it.crowd, it.ctx, () => it.p._seat), 'they sit down');
};

test('someone walks to a bench, sits on it a while, gets up and goes back to the sidewalk', () => {
  const it = crowdNear(BENCH), { crowd, p, ctx, calls } = it;
  sit(it);
  const before = calls.n, seat = seatAt(p.x, p.z);
  assert.equal(pedestrianAnimation(p), seat.kind);
  assert.equal(p.heading, seat.heading);
  assert.ok(Math.abs(p.y - world.heightAt(p.x, p.z) - seat.h) < .05);
  assert.equal(crowd._visits.seatNear(crowd, p.x, p.z)?.id === seat.id, false, 'a taken seat is not offered again');
  assert.ok(run(crowd, ctx, () => !p._visit));
  assert.equal(p.state, 'walk');
  assert.ok(crowd._nearest(p.x, p.z).d < 1.5);
  assert.ok(Math.abs(p.y - world.heightAt(p.x, p.z)) < .01);
  assert.equal(calls.n, before, 'a visit draws no random numbers, so crowds stay repeatable');
});

test('danger, a blow and rain all get someone off a bench at once', () => {
  let it = crowdNear(BENCH);
  sit(it);
  it.ctx.threats = [{ x: it.p.x + 6, z: it.p.z, r: 20 }];
  it.crowd.step(1 / 30, it.ctx); it.crowd.step(1 / 30, it.ctx);
  assert.equal(it.p.state, 'flee');
  assert.equal(it.p._seat, null);
  assert.ok(Math.abs(it.p.y - world.heightAt(it.p.x, it.p.z)) < .01, 'and nobody runs at cushion height');

  it = crowdNear(BENCH);
  sit(it);
  assert.ok(it.crowd.hit(it.p.id, { from: [it.p.x + 1, it.p.z], force: 1 }));
  assert.notEqual(pedestrianAnimation(it.p), 'bench');
  it.crowd.step(1 / 30, it.ctx);
  assert.equal(it.p._visit, null);

  it = crowdNear(BENCH);
  sit(it);
  it.ctx.weather = WET;
  assert.ok(run(it.crowd, it.ctx, () => !it.p._seat, 3));
  for (let i = 0; i < 20; i++) { it.crowd._visits.cancel(it.p); it.crowd._visits.offer(it.crowd, it.p, false); assert.ok(!it.p._visit?.seat); }
});

test('shoppers go in at a real door, leave the street, and come back out of the same one', () => {
  const crowd = new Peds(paths, world, { rng: () => .4, max: 30, streetLife: true });
  const ctx = { players: [{ id: 'me', x: 160, z: 1598, y: 0, onFoot: false, heading: 0 }], weather: DRY };
  let entered = null, out = null;
  for (let i = 0; i < 30 * 400 && !out; i++) {
    crowd.step(1 / 30, ctx);
    assert.ok(crowd.peds.length <= crowd.max);
    entered ??= crowd._visits.indoors[0] && { p: crowd._visits.indoors[0].p, door: crowd._visits.indoors[0].p._visit.door };
    if (entered && !entered.p._inside && crowd.peds.includes(entered.p)) out = entered;
    if (entered?.p._inside && i % 30 === 0) assert.ok(!crowd.snapshot().some(e => e[0] === entered.p.id) || crowd.peds.includes(entered.p));
  }
  assert.ok(entered, 'somebody goes in');
  assert.ok(['commercial', 'civic', 'church'].includes(entered.door.b.kind) && entered.door.b.closed !== true);
  assert.ok(out, 'and comes out again');
  assert.ok(Math.hypot(out.p.x - out.door.x, out.p.z - out.door.z) < 2.5);
});

test('another player sees the same person seated, from the ordinary snapshot', () => {
  const it = crowdNear(BENCH);
  sit(it);
  const guest = new Peds(paths, world, { rng: () => .5, max: 30, streetLife: true });
  guest.applySnapshot(JSON.parse(JSON.stringify(it.crowd.snapshot())));
  const q = guest.peds[0];
  assert.equal(pedestrianAnimation(q), 'bench');
  assert.ok(Math.abs(q.y - it.p.y) < .05);
});

test('the hips go down onto the seat while both shoes stay where they were', () => {
  const people = new People(2), m = new THREE.Matrix4(), v = new THREE.Vector3(), { h, out } = SEATING.bench;
  const draw = (t, anim) => {
    people.begin(t);
    people.add({ id: 7, civilian: true, look: [1, 2, 3, 0], t, x: 0, y: anim === 'bench' ? h : 0, z: anim === 'bench' ? 0 : -out, heading: 0, anim, floorAt: () => 0 });
    people.end();
    const shoes = [0, 1].map(i => { people.parts.shoe.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m); });
    people.parts.torso.getMatrixAt(0, m);
    return { shoes, hip: v.setFromMatrixPosition(m).clone(), calls: people.list.filter(p => p.visible).length };
  };
  let last;
  for (let i = 0; i < 90; i++) last = draw(i / 60, 'idle');
  const stood = last;
  let drop = 0;
  for (let i = 90; i < 180; i++) {
    const now = draw(i / 60, 'bench');
    drop = Math.max(drop, last.hip.y - now.hip.y);
    now.shoes.forEach((s, k) => assert.ok(s.distanceTo(stood.shoes[k]) < .03, 'shoes keep their place'));
    last = now;
  }
  assert.ok(Math.abs(last.hip.y - h - .1) < .02 && Math.abs(last.hip.z) < .03, 'seated on the cushion');
  assert.ok(last.shoes.every(s => Math.abs(s.y - ANKLE_Y) < .02), 'feet on the ground');
  assert.ok(drop < .035, `no jump on the way down (${drop})`);
  assert.equal(last.calls, stood.calls);
  // Someone first seen already seated is simply seated.
  people.begin(9); people.add({ id: 8, civilian: true, look: [1, 2, 3, 0], t: 9, x: 5, y: h, z: 0, heading: 0, anim: 'bench' }); people.end();
  people.parts.torso.getMatrixAt(0, m);
  assert.ok(Math.abs(v.setFromMatrixPosition(m).y - h - .1) < .02);
  people.dispose();
});

test('a loud car turns heads from further away than ordinary traffic, and an idler turns round to it', () => {
  const car = (speed, slip = 0) => pedestrianMover({ x: 0, y: 0, z: 0, heading: 0, speed, slip }, { width: 1.8, length: 4.5 });
  assert.equal(car(10).loud, 0);
  assert.ok(car(24).loud > .8);
  assert.ok(car(9, .5).loud > .7, 'tyres squealing in a slide');
  assert.equal(car(0, .5).loud, 0);
  const look = (mover, behind) => {
    const { crowd, p, ctx } = crowdNear(BENCH);
    p.state = 'stand'; p._why = 1; p._timer = 100; p.heading = 0;
    const a = behind ? 2.4 : 1;
    ctx.vehicles = [{ ...mover, x: p.x + Math.sin(a) * 25, z: p.z - Math.cos(a) * 25, y: p.y, heading: a + Math.PI / 2 }];
    for (let i = 0; i < 45; i++) crowd.step(1 / 30, ctx);
    return { glance: p.glance, turned: p.heading };
  };
  assert.equal(look(car(10), false).glance, 0);
  assert.ok(look(car(24), false).glance > .6);
  assert.ok(look(car(24), true).turned > .8);
});
