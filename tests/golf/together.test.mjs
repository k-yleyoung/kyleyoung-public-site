// What players of the shared city do together: rides, races, horns, emotes, coming and going, blocking.
// Two pretend games are joined by a wire that delivers what one sends to the other, as the relay does.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { CircuitTrial } from '../../public/golf/js/circuit.js';
import { cityCircuitPlans } from '../../public/golf/js/circuit-route.js';
import { Act } from '../../public/golf/js/emotes.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { NameTags } from '../../public/golf/js/hud-net.js';
import { gridSlots, standings } from '../../public/golf/js/street-race.js';
import { Together, meetFrom } from '../../public/golf/js/together.js';
import { cleanTogether, EMOTES, PAY_MAX, seatsFor } from '../../public/golf/js/together-wire.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const tg = (o) => cleanTogether({ k: 'tg', ...o });
const PLAN = { id: 'polk-street-loop', name: 'Polk Street Loop', distance: 400,
  gates: [0, 40, 80].map((x) => ({ pos: [x, 0], y: 0, halfWidth: 3.5, forward: [1, 0], right: [0, 1], approach: [x - 14, 0] })) };

/** One player's game, as much of it as together.js touches. */
function city(me, clock) {
  const listeners = new Map(), changes = new Set(), said = [], shown = [], left = [];
  const roam = {
    time: 0, device: 'keyboard', vehicles: new Map(), world: { inBounds: () => true, waterAt: () => null, buildingAt: () => null, streetSurfaceAt: () => SURFACE.ROAD, heightAt: () => 0 },
    env: { blocked: () => false }, cam: {}, seatOffsets: null, driveLoad: 0, heatState: { level: 0 }, circuits: new Map(),
    player: { mode: 'foot', x: 0, y: 0, z: 0, heading: 0, vehicleId: null, seat: null, health: 100 },
    loadout: { weapon: 'fist', holstered: true }, avatar: { x: 0, y: 0, z: 0, anim: 'idle', onGround: true }, systems: { authority: 'host', peds: { warnOfHorn: (v) => { roam.warned = v.id; } } },
    game: { sound: { listener: {}, horn: (v) => said.push('horn ' + v.id) } }, wallet: { cash: 0, awardCash: async (n) => { roam.wallet.cash += n; return n; } },
    hud: { toast: (text) => shown.push(text), showNotice: (text) => shown.push(text), setCash() {} },
    on: (k, f) => listeners.set(k, [...(listeners.get(k) ?? []), f]), emit: (k, e) => { for (const f of listeners.get(k) ?? []) f(e); },
    seatedIn: () => roam.vehicles.get(roam.player.vehicleId) ?? null, myVehicle: () => (roam.player.seat > 0 ? null : roam.seatedIn()),
    syncFromAvatar() { Object.assign(roam.player, { x: roam.avatar.x, z: roam.avatar.z }); },
    enterVehicle({ id }) { const v = roam.vehicles.get(id); if (!v || v.driver || roam.player.mode !== 'foot') return false; left.push('in'); v.driver = me; Object.assign(roam.player, { mode: 'vehicle', vehicleId: id, seat: 0 }); return true; },
    exitVehicle() { left.push('out'); const v = roam.myVehicle(); if (v) v.driver = null; Object.assign(roam.player, { mode: 'foot', vehicleId: null, seat: null }); return true; },
    vehicleExitHint: () => '', standUp() { roam.exitVehicle(); }, stopCircuit() { roam.circuit.cancel(); },
    teleport: async (x, z) => { Object.assign(roam.player, { x, z }); const v = roam.myVehicle(); if (v) Object.assign(v, { x, z, speed: 0 }); },
    startCircuit(id) { roam.circuit = roam.circuits.get(id); return roam.circuit.start(roam.myVehicle()); },
  };
  roam.circuits.set(PLAN.id, new CircuitTrial(PLAN, () => null));
  const net = { me, online: true, remote: new Map(), now: () => clock.t * 1000, onChange: (f) => changes.add(f), changed: () => { for (const f of changes) f(); }, syncPosition() { left.push('pos'); },
    session: { togetherSupported: true }, social: { me: 'guest-' + me, crew: null, blocked: new Set(), isBlocked: (id) => net.social.blocked.has(id) }, sendLiveEv: (msg) => { net.sent?.(JSON.parse(JSON.stringify({ ...msg, t: 'ev' }))); /* as net.js sendLive does */ return true; } };
  roam.net = net;
  return { roam, net, said, shown, left, me };
}

const remoteOf = (g) => ({ id: g.me, name: 'Guest ' + g.me.slice(1), socialId: 'guest-' + g.me, connected: true, drawn: { x: 0, y: 0, z: 0 }, state: { mode: 0 }, vehicleId: null, wardrobe: {} });

/** Two games in one city that have said hello. */
function pair() {
  const clock = { t: 100 }, a = city('p1', clock), b = city('p2', clock);
  for (const [me, other] of [[a, b], [b, a]]) {
    me.net.remote.set(other.me, remoteOf(other));
    other.net.sent = (msg) => { if (!msg.to || msg.to === me.me) me.roam.emit('remote-together', { msg, remote: me.net.remote.get(other.me) }); };
  }
  a.t = new Together(a.roam, a.net);
  b.t = new Together(b.roam, b.net);
  const step = (dt = 1) => { clock.t += dt; for (const g of [a, b]) { g.roam.time += dt; g.roam.emit('tick', dt); } };
  step(); step();
  a.shown.length = b.shown.length = 0;
  return { a, b, step, clock };
}

/** The same car in both games, driven by `driver`. */
function car(id, driver, ...games) {
  for (const g of games) {
    const v = { id, kind: 'car', x: 1.5, y: 0, z: 0, heading: 0, speed: 0, health: 100, driver };
    g.roam.vehicles.set(id, v);
    if (driver === g.me) Object.assign(g.roam.player, { mode: 'vehicle', vehicleId: id, seat: 0 });
    else if (driver) g.net.remote.get(driver).vehicleId = id;
  }
}

test('only well-formed actions are taken from another game, and no text comes with them', () => {
  assert.deepEqual(tg({ a: 'hi', v: 1, ride: 1, name: '<b>' }), { a: 'hi', to: null, v: 1, ride: 1 });
  assert.equal(tg({ a: 'em', e: EMOTES.length }), null);
  assert.equal(tg({ a: 'ride', v: 'golf:p1', s: 1 }), null, 'a golf cart has no seat to take');
  assert.equal(tg({ a: 'ride', v: 'park:4', s: 0 }), null, 'nobody can claim the wheel this way');
  assert.equal(tg({ a: 'pay', to: 'p2', s: PAY_MAX + 1 }), null);
  assert.equal(tg({ a: 'pay', s: 10 }), null, 'pay is always for one player');
  assert.equal(tg({ a: 'mark', p: [1, Infinity] }), null);
  assert.equal(tg({ a: 'race', r: 'go', id: 'p1-a', c: 'polk-street-loop', g: ['p1', 'p1'] }), null);
  assert.equal(tg({ a: 'horn', to: 'everyone' }), null);
  assert.equal(cleanTogether({ k: 'appearance', a: 'horn' }), null);
  assert.equal(seatsFor({ id: 'golf:p2', kind: 'cart' }), 0);
  assert.ok(seatsFor({ id: 'park:2', kind: 'car' }) > 1);
});

test('coming, leaving and coming back are announced once each, and not those already here', () => {
  const { a, b, step } = pair(), r = a.net.remote.get('p2');
  a.net.changed();
  assert.deepEqual(a.shown, [], 'the player who was here when I arrived');
  r.connected = false;
  a.net.changed();
  step(3);
  assert.deepEqual(a.shown, [], 'a short drop in the connection says nothing');
  r.connected = true;
  a.net.changed();
  step(9);
  assert.deepEqual(a.shown, []);
  r.connected = false;
  a.net.changed();
  step(8); step(2);
  assert.deepEqual(a.shown, ['Guest 2 left the city']);
  r.connected = true;
  a.net.changed();
  assert.deepEqual(a.shown.splice(0), ['Guest 2 left the city', 'Guest 2 is back']);
  a.net.remote.set('p3', { ...remoteOf(b), id: 'p3', name: 'Guest 3', socialId: 'guest-p3' });
  a.net.changed();
  a.net.remote.delete('p3');
  a.net.changed();
  assert.deepEqual(a.shown, ['Guest 3 joined the city', 'Guest 3 left the city']);
});

test('a car that is run into is pushed and damaged in its own driver’s game', () => {
  const setup = () => {
    const p = pair();
    car('park:1', 'p1', p.a, p.b); car('park:2', 'p2', p.a, p.b);
    for (const g of [p.a, p.b]) { Object.assign(g.roam.vehicles.get('park:1'), { x: 0, heading: Math.PI / 2, speed: 14, lat: 0 }); Object.assign(g.roam.vehicles.get('park:2'), { x: 4.6, heading: 0, speed: 0, lat: 0 }); }
    p.ram = (speed = 14) => p.a.roam.emit('hit', { by: 'me', target: 'vehicle', id: 'park:2', speed, vehicleId: 'park:1', weapon: 'vehicle', nx: -1, nz: 0 });
    return p;
  };
  let p = setup();
  p.ram();
  const v = p.b.roam.vehicles.get('park:2'), hits = p.b.t.takeStruck(v);
  assert.equal(p.b.t.struck, null);
  assert.equal(hits.length, 1);
  assert.ok(Math.abs(hits[0].speed - 14) < 0.2, 'closing at ' + hits[0].speed);
  assert.ok(v.lat > 4 && v.lat < 12, 'pushed east, to its right: ' + v.lat);
  assert.ok(v.health < 100 && v.health > 60, 'health ' + v.health);
  p.ram();
  assert.equal(p.b.t.struck, null, 'one crash counts once');
  p.step();
  p.ram(80);
  assert.ok(p.b.t.struck.speed <= 14 + v.lat + 3.1, 'no harder than that car was going');
  // Refused: the car is elsewhere, on school grounds, the driver blocked, or another car is meant.
  p = setup(); p.b.roam.vehicles.get('park:1').x = -30; p.ram(); assert.equal(p.b.t.struck, null, 'too far away');
  p = setup(); p.b.roam.world.safeZoneAt = () => ({ kind: 'school' }); p.ram(); assert.equal(p.b.t.struck, null, 'school grounds');
  p = setup(); p.b.net.social.blocked.add('guest-p1'); p.ram(); assert.equal(p.b.t.struck, null, 'blocked');
  p = setup(); p.b.roam.player.vehicleId = null; p.ram(); assert.equal(p.b.t.struck, null, 'not in it any more');
  p = setup(); p.a.t.peers.clear(); const heard = []; const send = p.a.net.sent; p.a.net.sent = (m) => { heard.push(m); send(m); }; p.ram(); assert.deepEqual(heard, [], 'nothing for an older game');
  for (const bad of [{ v: 'park:2', s: 5000, n: 0 }, { v: 'x', s: 100, n: 0 }, { v: 'park:2', s: 100, n: 9000 }]) assert.equal(tg({ a: 'bump', to: 'p2', ...bad }), null);
});

test('the relay is told who is blocked, again after a new connection, and an older relay never', () => {
  const { a, step } = pair(), sent = [];
  a.net.sent = (m) => { if (m.a === 'block') sent.push([m.who, m.on]); };
  a.net.social.blocked.add('guest-p2');
  a.net.social.onBlocked('guest-p2', true);
  assert.deepEqual(sent, [['guest-p2', 1]]);
  a.net.online = false; a.net.changed();
  a.net.online = true; a.net.changed(); step();
  assert.deepEqual(sent, [['guest-p2', 1], ['guest-p2', 1]]);
  a.net.session.togetherSupported = false;
  a.net.social.onBlocked('guest-p2', false);
  assert.equal(sent.length, 2);
});

test('a horn is heard near its car only, and never from a blocked player', () => {
  const { a, b, step } = pair();
  car('park:1', 'p2', a, b);
  b.roam.emit('horn');
  assert.deepEqual(a.said, ['horn park:1']);
  assert.equal(a.roam.warned, 'park:1', 'the host’s pedestrians hear it too');
  b.roam.emit('horn');
  assert.equal(a.said.length, 1, 'a held horn does not flood the city');
  step();
  a.roam.player.x = 500;
  b.roam.emit('horn');
  assert.equal(a.said.length, 1);
  step();
  a.roam.player.x = 0;
  a.net.social.blocked.add('guest-p2');
  b.roam.emit('horn');
  assert.equal(a.said.length, 1);
});

test('an emote plays on both sides, ends by itself and stops for walking or a drawn weapon', () => {
  const { a, b } = pair();
  assert.equal(b.t.emote(EMOTES.indexOf('dance')), true);
  assert.deepEqual(a.t.theirs(a.net.remote.get('p2'), 'idle'), { anim: 'dance', danceBeat: 0 }, 'from its first beat');
  a.roam.time = b.roam.time += 1;
  assert.equal(b.t.mine().anim, 'dance');
  assert.ok(a.t.theirs(a.net.remote.get('p2'), 'idle').danceBeat > 0);
  assert.equal(a.t.theirs(a.net.remote.get('p2'), 'walk'), null);
  b.roam.loadout = { weapon: 'pistol', holstered: false };
  assert.equal(b.t.emote(0), false);
  const act = new Act();
  act.start(EMOTES.indexOf('cheer'), 0);
  const pose = { armL: [0, 0], armR: [0, 0], elbowL: 0, elbowR: 0, headRx: 0, torsoRx: 0, torsoRy: 0 };
  const extra = act.extra(1);
  extra.ringPose(pose);
  assert.ok(pose.armL[0] > 2, 'arms up');
  assert.equal(act.extra(1.1), extra, 'the same object every frame');
  assert.equal(act.extra(60), null);
});

test('two players on one spot step apart, and no further than an arm’s length', () => {
  const { a, b } = pair();
  for (const g of [a, b]) Object.assign(g.roam.avatar, { x: 0, z: 0 });
  a.t.makeRoom(2);
  assert.ok(Math.abs(a.roam.avatar.x) < 0.3, 'a long frame throws nobody across the street');
  a.roam.avatar.x = 0;
  for (let n = 0; n < 120; n++) {
    a.net.remote.get('p2').drawn = { ...b.roam.avatar };
    b.net.remote.get('p1').drawn = { ...a.roam.avatar };
    a.t.makeRoom(1 / 60); b.t.makeRoom(1 / 60);
  }
  const apart = Math.hypot(a.roam.avatar.x - b.roam.avatar.x, a.roam.avatar.z - b.roam.avatar.z);
  assert.ok(apart > 0.5 && apart < 0.6, String(apart));
  assert.equal(a.roam.player.x, a.roam.avatar.x);
});

test('a passenger gets a free seat of another player’s car, and the car stays its driver’s', () => {
  const { a, b, step } = pair();
  car('park:1', 'p1', a, b);
  const offers = [];
  b.t.ride.candidates(b.roam.player, offers);
  assert.equal(offers.length, 1);
  assert.equal(offers[0].label, 'Ride with Guest 1');
  assert.equal(b.t.ride.board('park:1'), true);
  assert.equal(b.roam.player.seat, 1);
  assert.equal(b.roam.myVehicle(), null);
  assert.equal(b.roam.vehicles.get('park:1').driver, 'p1');
  assert.deepEqual(a.t.ride.riders.get('p2').v, 'park:1');
  assert.deepEqual(a.shown, ['Guest 2 is riding with you']);
  const row = [0, 0, 0, 0, 1, 6, 'park:1', 1, 100, 0];
  assert.equal(b.t.ride.wire(row), true);
  assert.deepEqual(row.slice(4, 8), [3, 6, null, 1], 'sent as somebody indoors, which every relay takes');
  const v = b.roam.vehicles.get('park:1');
  v.speed = 15;
  b.t.ride.ask();
  assert.equal(b.roam.player.mode, 'vehicle', 'a fast car asks twice');
  b.t.ride.ask();
  assert.equal(b.roam.player.mode, 'foot');
  step();
  assert.equal(a.t.ride.riders.size, 0);
  assert.equal(a.shown.at(-1), 'Guest 2 got out');
  offers.length = 0;
  b.t.ride.candidates(b.roam.player, offers);
  assert.equal(offers.length, 0, 'not into a car at speed');
});

test('a rider steps out on the side they sat on', () => {
  const { a, b } = pair();
  car('park:1', 'p1', a, b);
  b.roam.seatOffsets = { car: [[-0.4, 0.6, 0], [0.4, 0.6, 0], [-0.4, 0.6, 0.9], [0.4, 0.6, 0.9]] };
  b.t.ride.board('park:1');
  const body = { x: 0, z: 0, heading: 0, width: 1.8 }, seat = b.roam.player.seat;
  const [x] = b.t.ride.way(body, () => false);
  assert.equal(Math.sign(x), Math.sign(b.roam.seatOffsets.car[seat][0]));
  assert.ok(Math.abs(x) > 1.5);
  assert.equal(b.t.ride.way(body, () => true), null, 'a wall there: any free side will do');
});

test('a name tag close to the camera does not fill the screen, and nobody’s stays behind', () => {
  const tags = new NameTags({ add() {} });
  tags.make = () => ({ scale: { set(x) { this.x = x; } }, position: { set() {} }, material: { dispose() {}, map: { dispose() {} } } });
  tags.group = { add() {}, remove() {} };
  const one = { id: 'p2', name: 'Guest 2', color: '#fff', x: 0, y: 2, z: 0 }, me = { x: 0, z: 0 };
  tags.update([one], me, { x: 0, y: 2, z: 20 });
  const far = tags.tags.get('p2').sprite.scale.x;
  tags.update([one], me, { x: 0, y: 2, z: 1.4 });
  assert.ok(tags.tags.get('p2').sprite.scale.x < far / 4);
  tags.update([], me);
  assert.equal(tags.tags.size, 0);
});

test('a driver can refuse riders, and a rider can take the wheel only once it is free', () => {
  const { a, b, step } = pair();
  car('park:1', 'p1', a, b);
  b.t.ride.board('park:1');
  const v = b.roam.vehicles.get('park:1'), go = { throttle: 1 };
  b.t.ride.step(go, 0.1);
  assert.equal(b.roam.player.seat, 1, 'the driver is still there');
  a.t.ride.setWelcome(false);
  assert.equal(b.roam.player.mode, 'foot');
  assert.match(b.shown.at(-1), /isn’t taking riders/);
  const offers = [];
  b.t.ride.candidates(b.roam.player, offers);
  assert.equal(offers.length, 0);
  a.t.ride.setWelcome(true);
  step();
  assert.equal(b.t.ride.board('park:1'), true);
  a.roam.exitVehicle();
  v.driver = null;
  b.t.ride.step(go, 0.1);
  assert.equal(b.roam.player.seat, 0);
  assert.equal(v.driver, 'p2');
});

test('two riders who take one seat end up in two', () => {
  const { a, b } = pair();
  for (const g of [a, b]) g.net.remote.set('p3', { ...remoteOf(g), id: 'p3', name: 'Guest 3', socialId: 'guest-p3' });
  car('park:1', 'p3', a, b);
  for (const g of [a, b]) Object.assign(g.roam.player, { mode: 'vehicle', vehicleId: 'park:1', seat: 1 });
  a.t.ride.tell();
  b.t.ride.tell();
  assert.equal(a.roam.player.seat, 1, 'the lower player number keeps it');
  assert.notEqual(b.roam.player.seat, 1);
  assert.equal(b.roam.player.mode, 'vehicle');
});

test('a crew member riding along is paid for a job, a stranger is not', async () => {
  const { a, b } = pair();
  car('park:1', 'p1', a, b);
  b.t.ride.board('park:1');
  a.roam.emit('job-paid', { delta: 120 });
  await null;
  assert.equal(b.roam.wallet.cash, 0);
  for (const g of [a, b]) g.net.social.crew = { members: ['guest-p1', 'guest-p2'] };
  a.roam.emit('job-paid', { delta: 120 });
  await null; await null;
  assert.equal(b.roam.wallet.cash, 60);
  a.net.sendLiveEv({ k: 'tg', a: 'pay', to: 'p2', s: 60 });
  await null; await null;
  assert.equal(b.roam.wallet.cash, 60, 'not again right away');
});

test('a race runs from the invitation to places and a rematch', async () => {
  const { a, b, step } = pair();
  for (const [g, id] of [[a, 'park:1'], [b, 'park:2']]) car(id, g.me, g);
  assert.equal(a.t.race.propose(PLAN.id), '');
  assert.equal(b.t.race.phase, 'offered');
  assert.equal(a.t.race.start(), false, 'not alone');
  assert.equal(b.t.race.join(), '');
  assert.equal(a.t.race.state.racers.size, 2);
  assert.equal(a.t.race.start(), true);
  await new Promise((done) => setTimeout(done, 700));
  assert.equal(b.t.race.phase, 'count');
  assert.deepEqual(a.left.slice(-3), ['out', 'pos', 'in'], 'to the line on foot, and into the car there: the relay takes no car that jumps');
  assert.equal(b.roam.circuit.active, true);
  assert.notDeepEqual([a.roam.player.x, a.roam.player.z], [b.roam.player.x, b.roam.player.z], 'their own place on the grid');
  const pedals = { throttle: 1, brake: 1, strafe: 1 };
  a.t.race.hold(pedals);
  assert.deepEqual([pedals.throttle, pedals.brake, pedals.strafe, pedals.handbrake], [0, 0, 0, true]);
  for (let n = 0; n < 7; n++) step();
  assert.equal(a.t.race.phase, 'count', 'nobody goes early');
  step();
  assert.equal(a.t.race.phase, 'run');
  const free = { throttle: 1 };
  a.t.race.hold(free);
  assert.deepEqual(free, { throttle: 1 });
  const drive = (g, x) => { Object.assign(g.roam.myVehicle(), { x, z: 0, speed: 20, heading: Math.PI / 2 }); g.roam.player.x = x; g.roam.circuit.step(0.5, g.roam.myVehicle()); };
  for (const g of [a, b]) { g.roam.myVehicle().x = -1; g.roam.circuit.sample(g.roam.myVehicle()); }
  drive(b, 1); drive(a, 1); step();
  drive(b, 41); step(); step(); // B's gate reaches A in the next frame
  assert.equal(b.t.race.place, 1);
  assert.equal(a.t.race.place, 2);
  drive(b, 81); step();
  assert.equal(b.t.race.phase, 'done');
  assert.equal(a.shown.at(-1), 'Guest 2 finished');
  drive(a, 41); step(); drive(a, 81); step(); step();
  assert.deepEqual(a.t.race.order.map((q) => q.name), ['Guest 2', 'You']);
  assert.deepEqual(b.t.race.order.map((q) => q.name), ['You', 'Guest 1']);
  assert.ok(a.t.race.order[1].time > a.t.race.order[0].time);
  assert.equal(b.t.race.propose(PLAN.id, true), '');
  assert.equal(a.t.race.phase, 'offered');
  assert.equal(a.t.race.state.again, true);
  assert.equal(a.t.race.join(), '');
  assert.equal(b.t.race.phase, 'count', 'both have said yes: it starts by itself');
});

test('a race on motorcycles is offered as one, and a bicycle is no way to enter', () => {
  const { a, b } = pair();
  car('park:1', a.me, a);
  a.roam.myVehicle().kind = 'sportbike';
  assert.equal(a.t.race.propose(PLAN.id), '');
  assert.deepEqual([a.t.race.state.ride, b.t.race.state.ride], ['bikes', 'bikes']);
  a.t.race.leave();
  a.roam.myVehicle().kind = 'bicycle';
  assert.equal(a.t.race.ride, 'cars', 'a car is lent instead');
});

/** A course with an entry, so rivals come: 700 m of straight road with a gate in the middle. */
const PAID = { ...PLAN, id: 'paid', name: 'Paid', entry: 20, law: 1, distance: 700, route: [[0, 0], [700, 0]], after: [[700, 0], [900, 0]],
  gates: [0, 350, 700].map((x) => ({ ...PLAN.gates[0], pos: [x, 0], approach: [x - 14, 0] })) };
function paid(g, cash = 100) {
  Object.assign(g.roam.world, { solidAt: () => null, surfaceAt: () => SURFACE.ROAD, safeZoneAt: () => null, treesNear: () => [], trees: [] });
  g.roam.circuits.set(PAID.id, new CircuitTrial(PAID, () => null));
  g.roam.wallet.cash = cash;
  g.roam.wallet.spend = async (n) => { if (g.roam.wallet.cash < n) return 'unaffordable'; g.roam.wallet.cash -= n; return 'paid'; };
  g.calls = [];
  g.roam.chase = { reportCrime: (...args) => { g.calls.push(args); return { status: 'called' }; } };
}

test('alone in the city: a race for money against rivals, with the entry, the places and the prize', async () => {
  const clock = { t: 100 }, g = city('p1', clock);
  g.net.online = false;
  g.net.me = null;
  const t = new Together(g.roam, g.net), { race } = t;
  paid(g, 15);
  car('park:1', null, g);
  const step = (dt = 1 / 30, n = 1) => { for (let k = 0; k < n; k++) { clock.t += dt; g.roam.time += dt; g.roam.emit('tick', dt); } };
  assert.match(race.enter(PAID.id), /\$20/, 'cannot pay');
  assert.match(race.enter(PLAN.id), /can’t start/, 'no rivals on a course without an entry');
  g.roam.wallet.cash = 100;
  assert.equal(race.enter(PAID.id), '');
  assert.equal([...g.roam.vehicles.values()].filter((v) => v.driver === 'rival').length, 5, 'they are on the grid when the player gets there');
  await new Promise((done) => setTimeout(done, 700));
  assert.equal(g.roam.wallet.cash, 80);
  assert.equal(race.phase, 'count');
  assert.equal(race.state.racers.size, 6);
  const held = [...g.roam.vehicles.values()].map((v) => v.x);
  step(1 / 30, 100);
  assert.deepEqual([...g.roam.vehicles.values()].map((v) => Math.round(v.x)), held.map(Math.round), 'nobody moves before GO');
  step(1 / 30, 60);
  assert.equal(race.phase, 'run');
  g.roam.paused = true;
  const { time } = g.roam, xs = [...g.roam.vehicles.values()].map((v) => v.x);
  clock.t += 30; g.roam.emit('tick', 1 / 30);
  assert.deepEqual([...g.roam.vehicles.values()].map((v) => v.x), xs, 'a pause stops the race');
  assert.equal(g.roam.time, time);
  g.roam.paused = false;
  // The player drives a steady 36 m/s, faster than anybody gets there from a standing start.
  const mine = g.roam.myVehicle();
  const drive = () => { mine.x += 36 / 30; Object.assign(mine, { speed: 36, heading: Math.PI / 2 }); Object.assign(g.roam.player, { x: mine.x, z: mine.z }); g.roam.circuit.step(1 / 30, mine); step(); };
  let guard = 0;
  while (race.phase === 'run' && guard++ < 1200) drive();
  assert.equal(race.phase, 'done');
  assert.equal(race.place, 1);
  await new Promise((done) => setTimeout(done, 5));
  assert.deepEqual(race.state.prize, { place: 1, cash: 60 });
  assert.equal(g.roam.wallet.cash, 140);
  assert.ok(g.calls.length <= 1, 'one call at most');
  step(1 / 30, 900);
  assert.ok(race.state === null || race.order.filter((q) => q.ai).every((q) => q.time > 0), 'the others come in after');
  race.leave();
  Object.assign(g.roam.player, { x: -4000 });
  step(1 / 10, 200);
  assert.equal([...g.roam.vehicles.values()].filter((v) => v.driver === 'rival').length, 0, 'and are gone');
});

test('two players and rivals: one game drives them, the other sees the same cars and places', async () => {
  const { a, b, step } = pair();
  for (const g of [a, b]) paid(g);
  b.roam.wallet.cash = 5; // cannot pay: races for the place only
  for (const [g, id] of [[a, 'park:1'], [b, 'park:2']]) car(id, g.me, g);
  a.t.race.propose(PAID.id);
  b.t.race.join();
  assert.equal(a.t.race.start(), true);
  await new Promise((done) => setTimeout(done, 700));
  assert.equal(a.t.race.state.racers.size, 7);
  assert.deepEqual([...b.t.race.state.racers.values()].map((q) => q.name).slice(2), [...a.t.race.state.racers.values()].map((q) => q.name).slice(2), 'the same names');
  assert.deepEqual([a.roam.wallet.cash, b.roam.wallet.cash], [80, 5]);
  for (let n = 0; n < 9 * 30; n++) step(1 / 30);
  assert.equal(b.t.race.phase, 'run');
  // The two humans leave the road, in both games.
  for (const g of [a, b]) for (const id of ['park:1', 'park:2']) { const v = g.roam.vehicles.get(id); if (v) v.z = 60; }
  for (let n = 0; n < 6 * 30; n++) step(1 / 30);
  const rivals = (g) => [...g.roam.vehicles.values()].filter((v) => v.driver === 'rival');
  assert.equal(rivals(b).length, 5);
  for (const v of rivals(a)) {
    const seen = b.roam.vehicles.get(v.id);
    assert.ok(v.x > 20 && Math.hypot(seen.x - v.x, seen.z - v.z) < 3, 'the same place: ' + [v.x, seen.x]);
  }
  a.t.race.leave(); // the one who started it goes: the rivals still finish for the other
  for (let n = 0; n < 60 * 30; n++) step(1 / 30);
  const came = [...b.t.race.state.racers.values()].filter((q) => q.ai);
  assert.ok(came.every((q) => q.time > 0 || q.out), 'all in: ' + came.map((q) => q.time));
});

test('a race goes on without someone who leaves, and jobs and police keep a player out', () => {
  const { a, b } = pair();
  b.roam.heatState.level = 1;
  a.t.race.propose(PLAN.id);
  assert.match(b.t.race.join(), /police/);
  b.roam.heatState.level = 0;
  b.t.race.join();
  b.t.race.leave();
  assert.equal(a.t.race.state.racers.size, 1);
  a.t.race.leave();
  assert.equal(a.t.race.state, null);
  const row = (id, gate, left, time = null, out = false) => ({ id, slot: 0, gate, left, time, out });
  assert.deepEqual(standings([row('a', 2, 5), row('b', 3, 90), row('c', 5, 0, 9000), row('d', 4, 1, null, true), row('e', 5, 0, 8000)]).map((q) => q.id), ['e', 'c', 'b', 'a', 'd']);
});

test('a friend’s link stands the newcomer near that friend, and says so when they have gone', async () => {
  assert.equal(meetFrom('#meet=' + encodeURIComponent('guest-p2')), 'guest-p2');
  assert.equal(meetFrom('#meet=%E0%A4%A'), null);
  assert.equal(meetFrom('#other'), null);
  const { a, b, step } = pair();
  b.net.remote.get('p1').drawn = { x: 300, y: 0, z: 40 };
  b.t.meet = 'guest-p1';
  step(2);
  assert.ok(Math.hypot(b.roam.player.x - 300, b.roam.player.z - 40) < 19);
  assert.equal(a.shown.at(-1), 'Guest 2 came through your link');
  b.t.meet = 'guest-gone';
  b.t.meetUntil = null;
  step(2); step(40);
  assert.equal(b.t.meet, null);
  assert.match(b.shown.at(-1), /isn’t in the city/);
});

test('every course has room on the road behind its start for a full race', async () => {
  const world = await loadCityWorld(new URL('../../public/golf/data2/', import.meta.url).href, null, async (url) => new Response(await readFile(new URL(url))));
  const env = worldEnv(world), plans = cityCircuitPlans(world);
  assert.equal(plans.length, 8);
  for (const plan of plans) {
    const slots = gridSlots(world, env, plan.gates[0], 8), gate = plan.gates[0];
    assert.ok(slots.length >= 6, plan.name + ' has ' + slots.length);
    for (const [x, z] of slots) assert.ok((x - gate.pos[0]) * gate.forward[0] + (z - gate.pos[1]) * gate.forward[1] <= -6.9, 'behind the line');
    for (const [what, [x, z]] of [['start', gate.pos], ...slots.map((q) => ['grid', q]), ['finish', plan.gates.at(-1).pos], ...(plan.after ?? []).map((q) => ['run-off', q])]) {
      assert.notEqual(world.safeZoneAt(x, z)?.kind, 'school', plan.name + ': no ' + what + ' on school grounds');
    }
    for (let i = 0; i < slots.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(slots[i][0] - slots[j][0], slots[i][1] - slots[j][1]) > 2.8);
  }
});
