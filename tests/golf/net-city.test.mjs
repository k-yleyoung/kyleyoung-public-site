// The connection's side of the shared city: a relay that speaks frames or JSON, a short drop, a restart, taking the city over
// from another host, its size, and what this device reports about itself. Fakes for the socket and the roam.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { RoomSession } from '../../public/golf/js/net.js';
import { Writer, SECTION, WIRE, packUpload, readUpload, writePlayer } from '../../public/golf/js/net-wire.js';
import { RoamNet, NET } from '../../public/golf/js/roam-net.js';
import { NetLink, GRACE_MS } from '../../public/golf/js/city-link.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const bounds = { minX: -5000, maxX: 5000, minZ: -5000, maxZ: 5000 };
const foot = (x, z) => [x, 1, z, 0, 0, 0, null, -1, 100, 0];

/** A socket whose server is this test: `Socket.all` are those opened, `say` answers. */
function sockets() {
  return class Socket {
    static all = [];
    constructor() { this.readyState = 0; this.sent = []; Socket.all.push(this); queueMicrotask(() => { this.readyState = 1; this.onopen?.(); }); }
    send(data) { this.sent.push(typeof data === 'string' ? JSON.parse(data) : data); }
    say(m) { this.onmessage?.({ data: m instanceof Uint8Array ? m.buffer.slice(m.byteOffset, m.byteOffset + m.byteLength) : JSON.stringify(m) }); }
    close(code) { if (this.readyState === 3) return; this.readyState = 3; this.onclose?.({ code: code ?? 1005 }); }
  };
}
const roomFor = (over = {}) => ({ t: 'room', code: 'CITY', public: true, you: 'p2', epoch: 1, host: 'p1', social: 0,
  players: [{ id: 'p1', name: 'Ann', color: '#112233', connected: true }, { id: 'p2', name: 'Me', color: '#445566', connected: true }], snapshot: { pos: {} }, ...over });
async function join(Socket, room) {
  const opening = RoomSession.world('ws://test', { key: 'net-city-key', WebSocketImpl: Socket });
  await sleep(0);
  Socket.all.at(-1).say(room);
  return opening;
}

test('the frames are the relay\'s (golf-server/wire.test.mjs has the same fingerprint)', () => {
  const w = new Writer();
  w.u8(SECTION.players);
  w.u8(2);
  writePlayer(w, 7, 123456, [12.34, 221.05, -987.6, 1.234, 1, 6, 'traffic:77', 0, 88, 3, ['traffic:77', 2, 12.34, 221, -987.6, 1.234, 0.01, -0.02, 13.37, 0.25, 90]], false);
  writePlayer(w, 8, 123500, foot(1, 2), false);
  const e = { t: 12.345, n: 9, tr: [[1, 'car', 5, 10.25, 8.5, 0x112233, 5, -1, 1, 0, 7]], pd: [[3, 1.5, 2.5, 0.5, 0, [1, 2, 3, 4], 3, 1.5, 1, 5, 0]], mv: [], cp: [], ph: [[3, 50]] };
  const hash = createHash('sha256').update(w.take()).update(packUpload(e, [[1, 2]])).digest('hex').slice(0, 16);
  assert.equal(hash, FINGERPRINT);
  assert.deepEqual(readUpload(packUpload(e, [[1, 2]])).e, e);
});
const FINGERPRINT = 'bc9d5b2840a89ae0';

test('with a new relay positions carry their time and frames arrive as ordinary messages', async () => {
  const Socket = sockets();
  const s = await join(Socket, roomFor({ net: WIRE }));
  const ws = Socket.all[0];
  assert.equal(ws.sent[0].net, WIRE);
  s.sendPosNow(foot(1, 2));
  const pos = ws.sent.find((m) => m.t === 'pos');
  assert.ok(Number.isInteger(pos.ts));
  const beat = ws.sent.find((m) => m.t === 'beat');
  ws.say({ t: 'beat', at: beat.at });
  assert.ok(s.ping >= 0);
  const heard = [];
  s.on('pos', (m) => heard.push([m.from, structuredClone(m.p), m.ts]));
  const w = new Writer();
  w.u8(SECTION.players);
  w.u8(1);
  writePlayer(w, 1, 5000, foot(3, 4), false);
  ws.say(w.take());
  assert.deepEqual(heard, [['p1', foot(3, 4), 5000]]);
  assert.deepEqual(s.snapshot.pos.p1, foot(3, 4));
  s.sendEntNow({ t: 1, tr: [], pd: [], mv: [], cp: [], ph: [] }, []);
  assert.ok(ws.sent.at(-1) instanceof Uint8Array || ArrayBuffer.isView(ws.sent.at(-1)));
  assert.ok(s.bytes.in > 0 && s.bytes.out > 0);
  s.leave();
});

test('with the relay before it everything stays JSON, without a heartbeat', async () => {
  const Socket = sockets();
  const s = await join(Socket, roomFor());
  const ws = Socket.all[0];
  s.sendPosNow(foot(1, 2));
  s.sendEntNow({ t: 1, tr: [], pd: [], mv: [] }, [[1, 2]]);
  assert.deepEqual(ws.sent.slice(1), [{ t: 'pos', p: foot(1, 2) }, { t: 'ent', e: { t: 1, tr: [], pd: [], mv: [] } }]);
  s.leave();
});

test('socket close: a live seat cannot send or count bytes before the close event arrives', async (t) => {
  const Socket = sockets();
  const s = await join(Socket, roomFor({ net: WIRE, host: 'p2' }));
  t.after(() => s.leave());
  const ws = Socket.all[0];
  const snapshot = { t: 1, tr: [], pd: [], mv: [], cp: [], ph: [] };
  assert.equal(s.sendPosNow(foot(1, 2)), true);
  const text = JSON.stringify(ws.sent.at(-1));
  assert.equal(s.sendEntNow(snapshot), true);
  const bytes = text.length + ws.sent.at(-1).byteLength;
  assert.equal(s.bytes.out, bytes);
  const before = ws.sent.length;
  for (const state of [2, 3]) {
    ws.readyState = state; // native sockets can silently discard writes here
    assert.equal(s.sendPosNow(foot(3, 4)), false);
    assert.equal(s.sendEntNow(snapshot), false);
    assert.equal(s.sendLive('ev', { k: 'exit' }), false);
  }
  s.leave();
  assert.equal(ws.sent.length, before);
  assert.equal(s.bytes.out, bytes);
});

test('socket close: dropped samples stay dropped and normal reconnect traffic keeps its order', async (t) => {
  const Socket = sockets();
  const s = await join(Socket, roomFor());
  t.after(() => s.leave());
  const ws = Socket.all[0];
  ws.readyState = 2;
  ws.send = () => assert.fail('send on a closing socket');
  s.sendPos(foot(2, 3));
  s.sendEnt({ t: 1 });
  s.send('m', { k: 'before-disconnect' });
  assert.equal(s.sendLive('ev', { k: 'exit' }), false);
  ws.close(1006);
  s.send('m', { k: 'first' });
  assert.equal(s.sendPosNow(foot(3, 4)), false);
  s.send('m', { k: 'second' });
  assert.equal(s.sendPosNow(foot(4, 5)), false);
  assert.equal(s.sendLive('ev', { k: 'exit' }), false);
  await sleep(180);
  const next = Socket.all[1];
  next.say(roomFor());
  assert.deepEqual(next.sent.slice(1), [
    { t: 'm', k: 'first' }, { t: 'm', k: 'second' }, { t: 'pos', p: foot(4, 5) },
  ]);
});

test('socket close: a delayed position checks the socket at flush time and adapters may omit readyState', async (t) => {
  const Socket = sockets();
  let flush;
  const clock = { now: () => 0, setTimeout(fn) { flush = fn; return 1; }, clearTimeout() {} };
  const opening = RoomSession.world('ws://test', { key: 'net-city-key', WebSocketImpl: Socket, clock });
  const ws = Socket.all[0];
  await Promise.resolve();
  ws.say(roomFor());
  const s = await opening;
  t.after(() => s.leave());
  delete ws.readyState;
  assert.equal(s.sendPosNow(foot(1, 2)), true);
  const before = s.bytes.out;
  s.sendPos(foot(4, 5));
  ws.readyState = 2;
  flush();
  assert.equal(s.bytes.out, before);
  assert.equal(ws.sent.filter(m => m.t === 'pos').length, 1);
});

test('an unseated client and an adapter refusing a write both report no delivery', (t) => {
  const s = new RoomSession('ws://test', { key: 'net-city-key', WebSocketImpl: sockets() });
  t.after(() => s.leave());
  assert.equal(s.sendLive('ev'), false);
  assert.equal(s.sendPosNow(foot(1, 2)), false);
  s._ws = { send: () => false, close() {} };
  s._live = true;
  assert.equal(s.sendLive('ev'), false);
  assert.equal(s.sendPosNow(foot(3, 4)), false);
  assert.equal(s.sendEntNow({ t: 1 }), false);
  assert.equal(s.bytes.out, 0);
});

test('a dropped connection is tried again at once, asks for the same seat, and says when it was a restart', async () => {
  const Socket = sockets();
  const s = await join(Socket, roomFor({ net: WIRE }));
  const seen = [];
  s.on('reconnecting', (m) => seen.push(m.restart));
  s.on('reconnected', () => seen.push('back'));
  Socket.all[0].close(1012);
  await sleep(180);
  assert.equal(Socket.all.length, 2);
  assert.equal(Socket.all[1].sent[0].was, 'p2');
  Socket.all[1].say(roomFor({ net: WIRE }));
  Socket.all[1].close(1006);
  assert.deepEqual(seen, [true, 'back', false]);
  s.leave();
});

test('the loading screen comes back only when the connection stays away', () => {
  const timers = [];
  const link = new NetLink(null, { url: '', RoomSession: null, setTimeout: (fn, ms) => { const t = { fn, ms }; timers.push(t); return t; }, clearTimeout: (t) => { if (t) t.off = true; } });
  const on = {};
  link.RoomSession = { world: async () => ({ me: 'p4', players: [], on: (k, fn) => { on[k] = fn; }, leave() {} }) };
  return link.start().then(() => {
    assert.equal(link.status, 'online');
    on.reconnecting({ restart: true });
    assert.equal(link.status, 'online');
    on.reconnected();
    assert.ok(timers.at(-1).off && timers.at(-1).ms === GRACE_MS);
    on.reconnecting({ restart: true });
    timers.at(-1).fn();
    assert.equal(link.status, 'restarting');
    on.reconnected();
    assert.equal(link.status, 'online');
    on.closed({});
    assert.equal(link.seat, 'p4');
    assert.equal(link.status, 'offline');
  });
});

// ---------- the roam's side ----------

const car = (id, s = 10) => [id, 'car', 5, s, 8, 0x112233, 5, -1, 1, 0];
const ped = (id, x, z = 0) => [id, x, z, 0, 0, [1, 2, 3, 4], 3, 1.5, 1, 5, 0];

/** Just enough of a city: cars stand at x = s, people where their row says; both move on by 8 and 1 m/s. */
function city() {
  const traffic = { cars: [], maxCars: 32, _id: 1, setObstacles() {}, takeCar() { return null; },
    applySnapshot(rows) { this.cars = rows.map((r) => ({ id: r[0], x: r[3], z: 0, heading: 0, row: r })); },
    step(dt) { for (const c of this.cars) c.x += 8 * dt; } };
  const peds = { peds: [], max: 30, applySnapshot(rows) { this.peds = rows.map((r) => ({ id: r[0], x: r[1], z: r[2], heading: r[3], row: r })); },
    step(dt) { for (const p of this.peds) p.x += dt; } };
  const police = { units: [], applySnapshot(rows) { this.units = rows.map((r) => ({ id: r[0], vehicle: { id: r[0], x: r[1], z: r[2], heading: r[3] } })); } };
  return { traffic, peds, police, authority: 'host', setAuthority(a) { this.authority = a; }, update() {},
    snapshot: () => ({ time: 50, nextCar: traffic._id, cars: traffic.cars.map((c) => { const r = c.row.slice(); r[3] = c.x; return r; }),
      peds: peds.peds.map((p) => { const r = p.row.slice(); r[1] = p.x; return r; }), police: [] }) };
}

function online({ me = 'p2', host = 'p1' } = {}) {
  let now = 1000;
  const handlers = {}, sent = [];
  const roam = { on() {}, emit() {}, time: 0, vehicles: new Map(), systems: city(), pedHealth: new Map(), player: { x: 0, y: 1, z: 0, mode: 'foot', heading: 0 },
    world: { heightAt: () => 0, inBounds: () => true, safeZoneAt: () => null, course: {} }, wire: () => foot(0, 0), systemsContext: () => ({ obstacles: [], players: [], movers: [] }), targets: null,
    setRemoteTargets(t) { this.targets = t; } };
  const session = { me, host, players: ['p1', 'p2', 'p3'].map((id) => ({ id, name: id, connected: true })), snapshot: { pos: {} }, bytes: { in: 0, out: 0 }, ping: 42,
    on(t, fn) { (handlers[t] ??= []).push(fn); return () => {}; }, sendPos() {}, sendPosNow() {}, sendLive: () => true,
    sendEnt(e, at) { sent.push([e, structuredClone(at)]); }, sendEntNow(e, at) { sent.push([e, structuredClone(at)]); }, send() {} };
  const net = new RoamNet(roam, { bounds, now: () => now });
  net.attach(session);
  return { net, roam, session, sent, say: (t, m = {}) => { for (const fn of handlers[t] ?? []) fn({ t, ...m }); },
    run(ms, dt = 1 / 60) { for (const end = now + ms; now < end;) { now += dt * 1000; net.tick(dt); } }, get now() { return now; } };
}

test('taking the city over keeps what is in sight where it is and adds the rest of town', () => {
  const g = online();
  g.say('ent', { from: 'p1', e: { t: 40, n: 9, tr: [car(1, 100)], pd: [ped(1, 5)], mv: [], cp: [], ph: [[1, 60]] } });
  g.run(3000); // the host has gone quiet: this copy has moved everything on
  const x = g.roam.systems.traffic.cars[0].x, px = g.roam.systems.peds.peds[0].x;
  assert.ok(x > 120);
  g.say('ent', { from: 'p1', hand: 1, e: { t: 40.2, n: 12, tr: [car(1, 101), car(8, 900)], pd: [ped(1, 5), ped(2, 2000)], mv: [], cp: [], ph: [[1, 60], [2, 30]] } });
  g.session.host = 'p2';
  g.say('players');
  assert.equal(g.roam.systems.authority, 'host');
  const cars = new Map(g.roam.systems.traffic.cars.map((c) => [c.id, c.x]));
  assert.ok(Math.abs(cars.get(1) - x) < 0.02, `the car in sight jumped ${cars.get(1) - x} m`);
  assert.equal(cars.get(8), 900);
  assert.deepEqual(g.roam.systems.peds.peds.map((p) => p.id), [1, 2]);
  assert.ok(Math.abs(g.roam.systems.peds.peds[0].x - px) < 0.02);
  assert.deepEqual([...g.roam.pedHealth], [[1, 60], [2, 30]]);
  assert.equal(g.roam.systems.traffic.maxCars, 32);
  g.run(250);
  assert.deepEqual(g.sent.at(-1)[1].length, 2, 'and sends where each car is');
});

test('snapshots from the host move nothing with a jerk', () => {
  const g = online();
  const at = [];
  let host = 100;
  for (let k = 0; k < 25; k++) {
    g.say('ent', { from: 'p1', e: { t: 40 + k / 5, n: 9, tr: [car(1, host + (k % 3) * 0.3)], pd: [], mv: [], cp: [], ph: [] } }); // each a little off
    for (let i = 0; i < 12; i++) { g.run(16); at.push(g.roam.systems.traffic.cars[0].x); }
    host += 8 * 0.2;
  }
  const steps = at.slice(1).map((v, i) => v - at[i]);
  assert.ok(Math.max(...steps.slice(5)) < 0.2 && Math.min(...steps.slice(5)) > 0.05, `${Math.min(...steps.slice(5))} to ${Math.max(...steps.slice(5))} m a frame`);
});

test('a short drop leaves everyone standing; a long one clears the street until the city is back', () => {
  const g = online();
  const pos = (x, ts) => g.say('pos', { from: 'p1', p: foot(x, 0), ts });
  for (let i = 0; i < 10; i++) { pos(i, i * 100); g.run(100); }
  g.say('reconnecting');
  assert.equal(g.net.online, false);
  g.run(300);
  assert.equal(g.net.mapPeers().length, 0, 'nobody is offered on the map');
  assert.ok(g.net.remote.get('p1').drawn, 'but they are still drawn');
  g.session.snapshot = { pos: { p1: foot(2, 0) } };
  const before = g.net.remote.get('p1').drawn.x;
  g.say('reconnected');
  pos(13, 1300);
  g.run(17);
  assert.ok(Math.abs(g.net.remote.get('p1').drawn.x - before) < 0.5, 'and go on from there');
  g.say('reconnecting');
  g.run(GRACE_MS + 50);
  assert.equal(g.net.remote.get('p1').drawn, null);
  assert.equal(g.roam.systems.authority, 'host');
  g.say('reconnected');
  assert.equal(g.roam.systems.authority, 'client');
  assert.deepEqual(g.net.remote.get('p1').state.x, 2);
});

test('a host whose connection drops for a moment goes on with its city, not back to the relay\'s copy', () => {
  const g = online({ me: 'p1', host: 'p1' });
  g.net.applyEnt({ t: 1, n: 9, tr: [car(1, 100)], pd: [], mv: [], cp: [], ph: [] });
  g.say('reconnecting');
  g.run(400);
  g.session.snapshot = { pos: {}, ent: { t: 0, n: 9, tr: [car(1, 60)], pd: [], mv: [], cp: [], ph: [] } };
  g.say('reconnected');
  g.run(50);
  assert.equal(g.roam.systems.traffic.cars[0].x, 100);
  g.say('reconnecting');
  g.run(GRACE_MS + 100);
  g.say('reconnected');
  assert.equal(g.roam.systems.traffic.cars[0].x, 60, 'after a long one the room\'s is taken');
});

test('a host that runs well fills every part of town in use, and says how well it runs', () => {
  const g = online({ me: 'p1', host: 'p1' });
  g.say('pos', { from: 'p2', p: foot(1500, 0) });
  g.say('pos', { from: 'p3', p: foot(-1500, 0) });
  g.run(9000);
  assert.equal(g.roam.systems.traffic.maxCars, Math.round(32 * (1 + 2 * NET.areaShare)));
  assert.ok(g.roam.systems.peds.max > 30 && g.roam.systems.peds.max <= NET.caps.pd);
  const r = g.session.report();
  assert.ok(r.fps >= 59 && r.fps <= 61 && r.rough === 0 && Math.abs(r.pace - 1) < 0.03 && r.hidden === false);
  assert.equal(r.cars, 32);
  g.run(5000, 1 / 20); // the computer slows down
  assert.equal(g.roam.systems.traffic.maxCars, 32);
  g.run(20000);
  assert.equal(g.roam.systems.traffic.maxCars, 32, 'and is not asked again right away');
  g.session.host = 'p2';
  g.say('players');
  assert.equal(g.roam.systems.peds.max, 30);
  assert.equal(g.roam.systems.traffic.maxCars, 0);
  g.net.detach();
  assert.equal(g.roam.systems.traffic.maxCars, 32);
  assert.equal(g.net.stats().pingMs, null);
});

test('drawing and moving the others makes no new rows each frame', () => {
  const g = online();
  for (let i = 0; i < 5; i++) { g.say('pos', { from: 'p1', p: foot(i, 0), ts: i * 100 }); g.run(100); }
  const { bodies } = g.net, body = bodies[0], { drawn } = g.net.remote.get('p1'), targets = g.roam.targets, target = targets[0];
  g.say('pos', { from: 'p1', p: foot(6, 0), ts: 500 });
  g.run(50);
  assert.ok(g.net.bodies === bodies && bodies[0] === body && g.net.remote.get('p1').drawn === drawn && g.roam.targets === targets && targets[0] === target);
  const people = [], rows = [];
  g.net.tags = { update: (list) => rows.push(list) };
  for (let i = 0; i < 2; i++) g.net.drawPeople({ add: (s) => people.push(s) });
  assert.ok(people.length === 2 && people[0] === people[1] && rows[0] === rows[1]);
  assert.equal(people[0].id, 'remote:p1');
  g.say('pos', { from: 'p1', p: foot(3000, 0), ts: 600 });
  g.run(50);
  g.net.drawPeople({ add: (s) => people.push(s) });
  assert.equal(people.length, 2, 'nobody across town is drawn');
});
