import assert from 'node:assert/strict';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { StreetRace } from '../../public/golf/js/street-race.js';

const plan = { id: 'straight', name: 'Straight', entry: 20, distance: 400, route: [[0, 0], [400, 0]], after: [[400, 0], [600, 0]],
  gates: [0, 200, 400].map(x => ({ pos: [x, 0], y: 0, halfWidth: 4, forward: [1, 0], right: [0, 1], approach: [x - 14, 0] })) };
const flush = () => new Promise(resolve => setImmediate(resolve));

// A guest at a paid race, or an offline driver on the same pretend road.
function grid(t, { solo = false, cash = 100 } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const host = { id: 'p1', name: 'Host', connected: true }, sent = [], ledger = [];
  const car = { id: 'park:1', kind: 'car', x: 0, z: 0, health: 100 };
  const wallet = { cash,
    async spend(n) { if (this.cash < n) return 'unaffordable'; ledger.push(-n); this.cash -= n; return 'paid'; },
    async awardCash(n) { ledger.push(n); this.cash += n; return n; } };
  const roam = {
    wallet, time: 0, player: { mode: 'foot', x: 0, z: 0 }, vehicles: new Map([[car.id, car]]), circuits: new Map([[plan.id, { plan }]]),
    world: { streetSurfaceAt: () => SURFACE.ROAD, surfaceAt: () => SURFACE.ROAD, heightAt: () => 0, inBounds: () => true },
    env: { blocked: () => false }, hud: { setCash() {}, showNotice() {} },
    net: { me: solo ? null : 'p2', remote: new Map(solo ? [] : [[host.id, host]]), changed() {}, syncPosition() {} },
    teleport: async (x, z) => Object.assign(roam.player, { x, z }),
    myVehicle: () => roam.player.mode === 'vehicle' ? car : null,
    enterVehicle() { roam.player.mode = 'vehicle'; return true; },
    startCircuit() { roam.circuit = { plan, active: true, phase: 'running', next: 1 }; return true; },
  };
  const together = { roam, now: 0, send(msg) { sent.push(msg); return true; }, toast() {} };
  const race = new StreetRace(together);
  const receive = (r, data) => race.receive({ a: 'race', id: 'p1-a', r, ...data }, host);
  const rivals = (...times) => receive('ai', { p: times.map((ms, i) => [(i + 2) * 1000, 0, 0, 0, 0, 0, 1, ms]) });
  if (solo) assert.equal(race.enter(plan.id, 3), '');
  else {
    receive('offer', { c: plan.id });
    assert.equal(race.join(), '');
    receive('go', { c: plan.id, g: [host.id, roam.net.me], f: 3 });
  }
  function tick(seconds) {
    if (solo) roam.time = seconds;
    else together.now = seconds;
    race.tick();
  }
  async function start() {
    await flush();
    t.mock.timers.tick(450); // seat confirmed
    await flush();
    assert.equal(race.phase, 'count');
    tick(solo ? 5 : 8);
    assert.equal(race.phase, 'run');
  }
  function finish(seconds) {
    roam.player.x = car.x = plan.distance;
    Object.assign(roam.circuit, { active: false, phase: 'complete' });
    tick(seconds);
    assert.equal(race.phase, 'done');
  }
  return { race, wallet, ledger, sent, host, receive, rivals, start, finish, tick };
}

test('host disconnects mid-race: missing rivals time out without erasing a finish or changing the purse', async t => {
  const { race, wallet, ledger, host, rivals, start, finish, tick } = grid(t);
  await start();
  tick(24);
  rivals(16_000, 0, 0);
  host.connected = false;
  race.gone(host.id);
  finish(28);
  tick(30);
  assert.equal(race.state.prize, null);
  tick(30.5);
  await flush();
  assert.deepEqual(race.state.prize, { place: 2, cash: 25 });
  assert.equal(wallet.cash, 105);
  assert.equal(race.field.shown.size, 0, 'the remote cars have expired');
  const { racers } = race.state;
  tick(114);
  assert.equal(racers.get('r3').out, false, 'still within 90 seconds of the first finish');
  tick(115);
  assert.deepEqual(race.order.filter(q => q.out).map(q => q.id).sort(), ['p1', 'r3', 'r4']);
  assert.equal(racers.get('r2').time, 16_000);
  rivals(18_000, 0, 15_000); // stale rows cannot reopen the result
  tick(116);
  assert.equal(race.place, 2);
  assert.equal(racers.get('r4').time, null);
  assert.equal(racers.get('r3').out, true);
  tick(145);
  assert.equal(race.state, null, 'the result closes after 30 seconds');
  assert.deepEqual(ledger, [-20, 25]);
});

test('normal finish: duplicate finish and departure after crossing count once', async t => {
  const { race, ledger, host, receive, rivals, sent, start, finish, tick } = grid(t);
  await start();
  tick(26);
  receive('fin', { ms: 18_000 });
  receive('fin', { ms: 21_000 });
  race.gone(host.id);
  rivals(0, 0, 0);
  finish(28);
  tick(30.5);
  tick(31);
  await flush();
  assert.equal(race.order[0].time, 18_000);
  assert.equal(race.order[0].out, false);
  assert.deepEqual(race.state.prize, { place: 2, cash: 25 });
  assert.equal(sent.filter(msg => msg.r === 'fin').length, 1);
  assert.deepEqual(ledger, [-20, 25]);
  rivals(23_000, 24_000, 25_000);
  tick(34);
  tick(64);
  assert.equal(race.state, null);
});

test('a host who leaves the race can keep driving rivals, and an unpaid guest races for place only', async t => {
  const { race, wallet, ledger, receive, rivals, start, finish, tick } = grid(t, { cash: 5 });
  await start();
  receive('out');
  tick(25);
  rivals(17_000, 0, 0);
  finish(28);
  tick(31);
  await flush();
  assert.deepEqual(race.state.prize, { place: 2, cash: 0 });
  assert.equal(wallet.cash, 5);
  assert.deepEqual(ledger, []);
  tick(114);
  rivals(17_000, 0, 0);
  tick(116); // past the cutoff, but the remaining rivals are still being driven
  assert.equal(race.state.racers.get('r3').out, false);
  rivals(17_000, 107_000, 108_000);
  tick(117);
  assert.equal(race.order.filter(q => q.ai && q.time !== null).length, 3);
});

test('leaving the countdown before seat confirmation never charges an entry', async t => {
  const { race, ledger, sent, tick } = grid(t);
  await flush();
  assert.equal(race.phase, 'count');
  race.leave();
  t.mock.timers.tick(450);
  await flush();
  tick(10);
  assert.equal(race.state, null);
  assert.deepEqual(ledger, []);
  assert.deepEqual(sent.map(msg => msg.r), ['in', 'out']);
});

test('offline solo finish pays once immediately and sends no messages', async t => {
  const { race, wallet, ledger, sent, start, finish, tick } = grid(t, { solo: true });
  await start();
  finish(25);
  await flush();
  tick(116);
  assert.ok(race.order.every(q => !q.out), 'locally driven rivals remain in the race');
  assert.deepEqual(race.state.prize, { place: 1, cash: 40 });
  assert.deepEqual(ledger, [-20, 40]);
  assert.equal(wallet.cash, 120);
  assert.deepEqual(sent, []);
});
