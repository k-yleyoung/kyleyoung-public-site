// Random moments on the street (street-events.js) on a pretend stage, and the crowd's side of them (peds.js place):
// the town is not loaded.
import assert from 'node:assert/strict';
import test from 'node:test';
import { beginMoment, EventClock, inHours, partOfTown, STREET_EVENTS } from '../../public/golf/js/street-events.js';
import { CityNavigation } from '../../public/golf/js/city-navigation.js';
import { Peds, pedestrianAnimation } from '../../public/golf/js/peds.js';
import { CALL_NATURES, callNature } from '../../public/golf/js/police-crime.js';

const dt = 1 / 30;
function seeded(seed = 7) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

class Actor {
  constructor(x, z) { Object.assign(this, { x, z, heading: 0, down: false, gone: false, hidden: false, does: null, pace: 0, blows: 0 }); }
  cue(what, x, z, pace = 0, anim = null) { Object.assign(this, { does: what, tx: x, tz: z, pace, anim }); }
  swing() { this.blows++; }
  board() { this.hidden = true; }
  alight() { this.hidden = false; }
  step() {
    if (this.down || (this.does !== 'go' && this.does !== 'flee')) return;
    const k = this.does === 'flee' ? -1 : 1, dx = this.tx - this.x, dz = this.tz - this.z, d = Math.hypot(dx, dz) || 1;
    this.x += k * dx / d * this.pace * dt;
    this.z += k * dz / d * this.pace * dt;
  }
}
/** An open plain with a sidewalk along z = 0; everything asked for is there. */
function stageFor(over = {}) {
  const log = { said: [], police: [], ambulance: 0, sounds: [], lent: [], departed: 0, people: [], props: [] };
  const spot = (min) => ({ x: min + 5, z: 0, tx: 1, tz: 0 });
  const car = (x, z) => ({ x, z, y: 0, heading: 0, speed: 0, health: 100, kind: 'car', id: 'park:9', wrecked: false, driver: null, colour: 1 });
  return Object.assign({
    log, rng: seeded(), time: 0, player: { x: 0, z: 0, foot: true, speed: 0, down: false }, car: null, wanted: false,
    walk: spot, road: (min) => ({ x: min + 5, z: 0, heading: 0 }), shop: (min) => ({ x: min + 5, z: 0, name: 'Mint Comet' }),
    curb: (min) => ({ ...spot(min), stop: [min + 5, 3], y: 0 }), parked: (min) => car(min + 5, 0), standing: (x, z) => car(x, z),
    destination: () => ({ name: 'Hedrick Medical Center', pos: [900, 0], x: 900, z: 0, y: 0, distance: 900 }),
    person(x, z) { const a = new Actor(x, z); log.people.push(a); return a; },
    knock(a) { a.down = true; }, stagger(a) { a.staggered = true; }, injure(a) { a.down = a.hurt = true; }, free() {},
    say: (text) => log.said.push(text), sound: (name) => log.sounds.push(name), police: (x, z, nature) => log.police.push(nature), officer: () => false,
    ambulance: () => { log.ambulance++; }, treated: () => false, prop(kind, x, z) { const p = { kind, x, z, shown: true }; log.props.push(p); return p; },
    donor: () => null, lend: (c) => log.lent.push(c), depart: () => { log.departed++; }, chase: () => null,
  }, over);
}
/** Steps until `until` holds or the moment is over. `move`: metres a second the player runs at `aim()`. */
function play(moment, stage, { seconds = 60, aim = null, pace = 6.4, until = () => false } = {}) {
  const p = stage.player;
  for (let t = 0; t < seconds && !moment.over && !until(); t += dt) {
    const to = aim?.();
    if (to) {
      const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz), step = Math.min(d, pace * dt);
      if (d > 0.01) { p.x += dx / d * step; p.z += dz / d * step; }
      p.speed = d > 0.5 ? pace : 0;
    } else p.speed = 0;
    moment.step(dt);
    for (const a of stage.log.people) a.step();
  }
  return moment;
}
const press = (moment) => { const { prompt } = moment; assert.ok(prompt, 'nothing to do in ' + moment.phase); prompt.run(); };

test('a dozen kinds, each with its hours, its parts of town and a fair reward', () => {
  const all = Object.values(STREET_EVENTS);
  assert.equal(all.length, 12);
  for (const e of all) {
    assert.ok(e.pay >= 25 && e.pay <= 150, e.id);
    assert.ok(e.where.length && e.where.every((w) => ['downtown', 'town', 'highway', 'country'].includes(w)), e.id + ' never by a school');
  }
  assert.ok(inHours([20, 4], 23) && inHours([20, 4], 3) && !inHours([20, 4], 12) && inHours([9, 23], 9) && !inHours([9, 23], 23));
  assert.equal(partOfTown(104, -1693, true), null, 'nothing round a school');
  assert.equal(partOfTown(235, 1690, true), 'downtown');
  assert.equal(partOfTown(-4000, 900, false), 'country');
});

test('minutes apart, one at a time, not the same few again, and only when the player is free', () => {
  const clock = new EventClock(seeded(3));
  let waited = 0;
  while (!clock.tick(1, true)) waited++;
  assert.ok(waited >= 85 && waited <= 185, 'the first after ' + waited + ' s');
  assert.equal(clock.tick(1, false), false);
  assert.ok(clock.wait >= 20, 'not the moment a job ends');
  const seen = [];
  for (let n = 0; n < 200; n++) {
    const [first] = clock.order({ hour: 21, part: 'downtown', host: true });
    assert.ok(!seen.slice(-4).includes(first), first + ' again');
    clock.began(first);
    seen.push(first);
    clock.ended(false);
    assert.ok(clock.wait >= 150 && clock.wait <= 330);
  }
  assert.ok(new Set(seen).size >= 7, 'variety: ' + [...new Set(seen)]);
  assert.ok(!seen.includes('breakdown') && !seen.includes('spill'), 'by hour and part of town');
  assert.deepEqual(new EventClock(seeded()).order({ hour: 12, part: null, host: true }), []);
  for (const id of new EventClock(seeded()).order({ hour: 12, part: 'town', host: false })) assert.ok(!STREET_EVENTS[id].crowd, id + ' needs the crowd');
});

test('a purse snatcher: run them down, pick up the bag, bring it back', () => {
  const stage = stageFor(), m = beginMoment('purse', stage), [owner, thief] = stage.log.people;
  play(m, stage, { aim: () => thief, pace: 6.6, until: () => m.phase === 'fetch' });
  assert.ok(thief.down, 'a running player is faster');
  assert.equal(m.joined, true);
  assert.deepEqual(m.culprits, [thief]);
  play(m, stage, { aim: () => m.at });
  assert.equal(m.over.won, true);
  assert.equal(m.over.pay, STREET_EVENTS.purse.pay);
  assert.equal(stage.log.props[0].shown, false);
  assert.ok(Math.hypot(stage.player.x - owner.x, stage.player.z - owner.z) < 3);
});

test('whoever passes by hears nothing more of it', () => {
  for (const kind of Object.keys(STREET_EVENTS)) {
    const stage = stageFor({ chase: () => ({ x: 200, z: 0, stopped: false, away: false }) }), m = beginMoment(kind, stage);
    assert.ok(m, kind);
    stage.player.x = -300;
    play(m, stage, { seconds: 400 });
    assert.ok(m.over, kind + ' ends by itself');
    assert.equal(m.over.pay, 0, kind);
    assert.equal(m.over.text, '', kind + ' said: ' + m.over.text);
  }
});

test('nothing starts where there is no place for it', () => {
  const nowhere = stageFor({ walk: () => null, road: () => null, shop: () => null, curb: () => null, parked: () => null });
  for (const kind of Object.keys(STREET_EVENTS)) assert.equal(beginMoment(kind, nowhere), null, kind);
  const full = stageFor({ person: () => null });
  for (const kind of ['purse', 'robbery', 'vandal', 'brawl', 'collapse', 'breakdown', 'hospital', 'hotCar', 'wallet', 'spill']) assert.equal(beginMoment(kind, full), null, kind);
});

test('a robbery brings the police, and they can end it themselves', () => {
  const stage = stageFor(), m = beginMoment('robbery', stage);
  assert.deepEqual(stage.log.police, ['holdup']);
  assert.equal(callNature('robbery'), 'holdup');
  assert.ok(CALL_NATURES.holdup.urgent);
  stage.officer = () => true;
  play(m, stage);
  assert.equal(m.over.pay, 0, 'without the player nobody is paid');
  assert.equal(stage.log.people[0].anim, 'hands-up');
  const other = stageFor(), caught = beginMoment('robbery', other);
  play(caught, other, { aim: () => other.log.people[0], pace: 6.8 });
  assert.equal(caught.over.pay, STREET_EVENTS.robbery.pay);
});

test('an argument becomes a fight, unless somebody steps in or honks', () => {
  const ignored = stageFor(), a = beginMoment('brawl', ignored);
  ignored.player.x = ignored.log.people[0].x - 20;
  play(a, ignored, { seconds: 90 });
  assert.ok(ignored.log.people.some((q) => q.hurt), 'one of them is hurt');
  assert.ok(ignored.log.people.reduce((n, q) => n + q.blows, 0) > 8);
  assert.deepEqual(ignored.log.police, ['fight']);
  assert.equal(a.over.pay, 0);
  const calm = stageFor(), b = beginMoment('brawl', calm);
  play(b, calm, { seconds: 2 });
  press(b);
  play(b, calm);
  assert.equal(b.over.won, true);
  const horn = stageFor(), c = beginMoment('brawl', horn);
  horn.player.x = c.at.x - 8;
  play(c, horn, { seconds: 1 });
  c.horn();
  play(c, horn);
  assert.equal(c.over.won, true);
});

test('somebody collapses: call for help and stay until the ambulance is there', () => {
  const stage = stageFor(), m = beginMoment('collapse', stage), [person] = stage.log.people;
  play(m, stage, { until: () => m.phase === 'lying' });
  assert.equal(person.hurt, true);
  play(m, stage, { seconds: 1 });
  stage.player.x = person.x;
  press(m);
  assert.equal(stage.log.ambulance, 1);
  play(m, stage, { seconds: 20 });
  assert.equal(m.over, null);
  stage.treated = () => true;
  play(m, stage);
  assert.equal(m.over.won, true);
});

test('a dead battery needs a car next to it and a moment of patience', () => {
  const stage = stageFor(), m = beginMoment('breakdown', stage);
  play(m, stage, { seconds: 0.2 });
  press(m);
  play(m, stage, { seconds: 3 });
  assert.equal(m.phase, 'bring', 'no car, no charge');
  stage.donor = () => ({});
  play(m, stage, { seconds: 1, aim: () => m.hood, pace: 60 });
  press(m);
  play(m, stage, { seconds: 2 });
  assert.ok(m.meter.value > 30 && m.meter.value < 50);
  play(m, stage);
  assert.equal(m.over.won, true);
  assert.equal(stage.log.departed, 1);
});

test('a fast ride pays for time and comfort, on the street jobs’ own rules', () => {
  const ride = (speed) => {
    const stage = stageFor(), m = beginMoment('hospital', stage), [person] = stage.log.people;
    const car = { id: 'park:1', kind: 'car', x: 0, z: 3, y: 0, heading: Math.PI / 2, speed: 0, health: 100 };
    Object.assign(stage, { car });
    stage.player.foot = false;
    const drive = (to) => { for (let t = 0; t < 400 && !m.over && Math.abs(to - car.x) > 0.5; t += dt) { car.speed = Math.min(speed, car.speed + 3 * dt, 1 + Math.abs(to - car.x) * 0.5); car.x += car.speed * dt; stage.player.x = car.x; m.step(dt); } car.speed = 0; };
    drive(person.x);
    for (let t = 0; t < 2; t += dt) m.step(dt);
    assert.equal(m.joined, true);
    assert.equal(person.hidden, true, 'in the car');
    assert.equal(m.passenger, 'park:1');
    drive(900);
    for (let t = 0; t < 2 && !m.over; t += dt) m.step(dt);
    assert.equal(m.over.won, true);
    assert.equal(person.hidden, false);
    return m.over.pay;
  };
  assert.ok(ride(24) > ride(7) + 20);
});

test('a stolen car comes back, worth what is left of it', () => {
  const bring = (health) => {
    const stage = stageFor(), m = beginMoment('hotCar', stage), [owner] = stage.log.people;
    play(m, stage, { seconds: 0.2 });
    press(m);
    assert.equal(stage.log.lent.length, 1, 'with the spare key it is no theft');
    const [car] = stage.log.lent;
    stage.car = car;
    play(m, stage, { seconds: 0.2 });
    Object.assign(car, { x: owner.x, z: 4, health });
    play(m, stage, { seconds: 1 });
    return m.over;
  };
  assert.equal(bring(100).pay, STREET_EVENTS.hotCar.pay);
  assert.ok(bring(30).pay < 60);
});

test('a found wallet is given back or kept', () => {
  const stage = stageFor(), m = beginMoment('wallet', stage), [owner] = stage.log.people;
  play(m, stage, { seconds: 0.2 });
  press(m);
  play(m, stage, { aim: () => owner });
  assert.equal(m.over.won, true);
  const greedy = stageFor(), k = beginMoment('wallet', greedy);
  play(k, greedy, { seconds: 0.2 });
  press(k);
  play(k, greedy, { aim: () => ({ x: -500, z: 0 }), seconds: 90 });
  assert.equal(k.over.won, false);
  assert.ok(k.over.pay >= 12 && k.over.pay < STREET_EVENTS.wallet.pay, 'keeping it pays less than giving it back');
});

test('boxes on the road, a vandal scared off, and a car that runs from the police', () => {
  const stage = stageFor(), spill = beginMoment('spill', stage);
  play(spill, stage, { aim: () => spill.at, seconds: 70 });
  assert.equal(spill.over.won, true);
  assert.equal(stage.log.departed, 1);
  const night = stageFor(), vandal = beginMoment('vandal', night), [who] = night.log.people;
  play(vandal, night, { seconds: 3 });
  assert.ok(who.blows >= 2);
  play(vandal, night, { aim: () => who, pace: 6.8 });
  assert.equal(vandal.over.won, true);
  const run = { x: 80, z: 0, stopped: false, away: false }, road = stageFor({ chase: () => run, car: {} }), getaway = beginMoment('getaway', road);
  play(getaway, road, { seconds: 1 });
  run.x = 20;
  play(getaway, road, { seconds: 1 });
  run.stopped = true;
  play(getaway, road, { seconds: 1 });
  assert.equal(getaway.over.pay, STREET_EVENTS.getaway.pay);
});

test('somebody on cue stands, goes and runs where they are told, falls like anyone, and goes on with their day', () => {
  const world = { inBounds: () => true, heightAt: () => 0, buildingAt: () => null, waterAt: () => null, safeZoneAt: () => null, solidAt: () => null, surfaceAt: () => 'grass', streetSurfaceAt: () => 'grass' };
  const ways = [{ pts: [[-200, 0], [200, 0]], width: 2, crossing: false }];
  const peds = new Peds(ways, world, { rng: seeded(5), max: 0 });
  const p = peds.place(10, 0, { look: [1, 2, 3, 4], heading: 0 }), ctx = { players: [{ id: 'me', x: 0, z: 5, onFoot: true }] };
  assert.ok(p && p.robbed, 'not to be held up too');
  p._cue.do = 'go'; p._cue.x = 20; p._cue.pace = 1.3;
  for (let t = 0; t < 12; t += dt) peds.step(dt, ctx);
  assert.ok(Math.abs(p.x - 20) < 0.8 && p._cue.there, 'at ' + p.x);
  p._cue.do = 'flee'; p._cue.x = 25; p._cue.pace = 5; p._cue.anim = 'run';
  for (let t = 0; t < 2; t += dt) peds.step(dt, ctx);
  assert.ok(p.x < 13, 'away from it: ' + p.x);
  assert.equal(pedestrianAnimation(p), 'run');
  peds.hit(p.id, { from: [p.x + 1, p.z], force: 0.6 });
  assert.equal(p.state, 'down');
  assert.equal(pedestrianAnimation(p), 'down');
  peds.letGo(p);
  assert.equal(p._cue, null);
  for (let t = 0; t < 16; t += dt) peds.step(dt, ctx);
  assert.ok(['walk', 'stand', 'flee'].includes(p.state), p.state);
  assert.equal(p.robbed, false);
});

test('the way ahead keeps to the streets and never turns back', () => {
  const road = (id, a, b, pts, oneway = false) => ({ id, name: 'Street ' + id, a, b, pts, oneway });
  const nav = new CityNavigation([road(1, 1, 2, [[0, 0], [100, 0]]), road(2, 2, 3, [[100, 0], [200, 0]]), road(3, 2, 4, [[100, 0], [100, 100]]), road(4, 5, 3, [[300, 0], [200, 0]], true)]);
  const on = nav.ahead(20, 2, Math.PI / 2, 160);
  assert.deepEqual(on.pts, [[20, 0], [100, 0], [200, 0]]);
  assert.deepEqual([...on.ways], [1, 2]);
  assert.equal(nav.ahead(20, 2, Math.PI / 2, 260).length, 180, 'not against a one-way street');
  assert.equal(nav.ahead(20, 2, Math.PI / 2, 260, { against: true }).length, 280);
  let turned = 0;
  const rng = seeded(11);
  for (let n = 0; n < 40; n++) if (nav.ahead(20, 2, Math.PI / 2, 150, { turn: 1, rng }).ways.has(3)) turned++;
  assert.ok(turned > 4 && turned < 36, 'sometimes: ' + turned);
});
