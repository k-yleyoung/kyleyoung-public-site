import assert from 'node:assert/strict';
import test from 'node:test';
import { CircuitTrial } from '../../public/golf/js/circuit.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { LocalWallet, WALLET_KEY } from '../../public/golf/js/roam-economy.js';
import { StreetRace } from '../../public/golf/js/street-race.js';
import { cleanTogether } from '../../public/golf/js/together-wire.js';

const plan = { id: 'straight', name: 'Straight', entry: 20, distance: 400, route: [[0, 0], [400, 0]], after: [[400, 0], [600, 0]],
  gates: [0, 200, 400].map(x => ({ pos: [x, 0], y: 0, halfWidth: 4, forward: [1, 0], right: [0, 1], approach: [x - 14, 0] })) };
const flush = () => new Promise(resolve => setImmediate(resolve));

// A guest at a paid race, or an offline driver on the same pretend road.
function grid(t, { solo = false, cash = 100 } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const host = { id: 'p1', name: 'Host', connected: true }, sent = [], ledger = [];
  const car = { id: 'park:1', kind: 'car', x: 0, z: 0, health: 100 };
  const circuit = new CircuitTrial(plan, () => null); // As in Roam, the same trial survives a rematch.
  const wallet = { cash,
    async spend(n) { if (this.cash < n) return 'unaffordable'; ledger.push(-n); this.cash -= n; return 'paid'; },
    async awardCash(n) { ledger.push(n); this.cash += n; return n; } };
  const roam = {
    wallet, time: 0, player: { mode: 'foot', x: 0, z: 0 }, vehicles: new Map([[car.id, car]]), circuit, circuits: new Map([[plan.id, circuit]]),
    world: { streetSurfaceAt: () => SURFACE.ROAD, surfaceAt: () => SURFACE.ROAD, heightAt: () => 0, inBounds: () => true },
    env: { blocked: () => false }, hud: { setCash() {}, showNotice() {} },
    net: { me: solo ? null : 'p2', remote: new Map(solo ? [] : [[host.id, host]]), changed() {}, syncPosition() {} },
    async teleport(x, z) { circuit.sample(null); Object.assign(roam.player, { x, z }); },
    myVehicle: () => roam.player.mode === 'vehicle' ? car : null,
    enterVehicle() { roam.player.mode = 'vehicle'; return true; },
    exitVehicle() { roam.player.mode = 'foot'; },
    startCircuit(id) { return roam.circuits.get(id).start(roam.myVehicle()); },
    stopCircuit() { circuit.cancel(); },
  };
  const together = { roam, now: 0, peer: () => true, blocked: () => false, send(msg) { sent.push(msg); return true; }, toast() {} };
  const race = new StreetRace(together);
  const receive = (r, data) => race.receive(cleanTogether({ k: 'tg', a: 'race', id: 'p1-a', r, ...data }), host);
  const rivals = (...times) => receive('ai', { p: times.map((ms, i) => [(i + 2) * 1000, 0, 0, 0, 0, 0, 1, ms]) });
  function join(id) {
    receive('offer', { id, c: plan.id });
    assert.equal(race.join(), '');
    receive('go', { id, c: plan.id, g: [host.id, roam.net.me], f: 3 });
    assert.equal(race.phase, 'count');
  }
  if (solo) assert.equal(race.enter(plan.id, 3), '');
  else join('p1-a');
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
    car.speed = (plan.distance + 1 - car.x) / (seconds - race.state.goAt);
    for (const gate of plan.gates) {
      const x = gate.pos[0] + 1, dt = (x - car.x) / car.speed;
      roam.player.x = car.x = x;
      circuit.step(dt, car);
    }
    assert.equal(circuit.phase, 'complete');
    tick(seconds);
    assert.equal(race.phase, 'done');
  }
  return { roam, race, circuit, wallet, ledger, sent, host, receive, rivals, join, start, finish, tick };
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

test('a guest paused past the cutoff keeps second place when a stale rival finish arrives', async t => {
  const { roam, race, wallet, ledger, host, receive, rivals, start, finish, tick } = grid(t);
  await start();
  tick(24);
  receive('fin', { ms: 16_000 });
  rivals(0, 0, 0);
  host.connected = false;
  race.gone(host.id);
  finish(28);
  roam.paused = true;
  tick(30.5);
  await flush();
  assert.deepEqual(race.state.prize, { place: 2, cash: 25 });
  tick(115);
  host.connected = true;
  rivals(17_000, 0, 0);
  roam.paused = false;
  tick(116);
  assert.equal(race.place, 2);
  assert.equal(race.state.racers.get('r2').out, true);
  assert.equal(wallet.cash, 105);
  assert.deepEqual(ledger, [-20, 25]);
});

test('no finisher: missing rivals time out only after the last human leaves', async t => {
  const { race, circuit, ledger, sent, host, rivals, start, tick } = grid(t);
  await start();
  tick(12);
  rivals(0, 0, 0);
  circuit.cancel();
  tick(13);
  assert.equal(race.phase, 'done');
  tick(104);
  assert.equal(race.state.racers.get(host.id).out, false, 'the guest dropping out starts no deadline for the host');

  host.connected = false;
  race.gone(host.id);
  tick(105);
  tick(195);
  assert.equal(race.state.racers.get('r2').out, false);
  tick(196);
  assert.ok(race.order.every(q => q.out && q.time === null));
  tick(226);
  assert.equal(race.state, null);
  assert.deepEqual(ledger, [-20]);
  assert.deepEqual(sent.map(msg => msg.r), ['in', 'out']);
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

test('same-course rematch: a disconnect and delayed seat cannot replay the previous finish', async t => {
  const { race, ledger, sent, host, join, start, finish, tick } = grid(t);
  await start();
  finish(28);
  tick(31);
  await flush();
  assert.deepEqual(ledger, [-20, 50]);

  join('p1-b');
  await flush(); // Waiting for this seat while the shared clock reaches GO.
  host.connected = false;
  race.gone(host.id);
  tick(39);
  tick(40);
  tick(43);
  await flush();
  const finishes = () => sent.filter(msg => msg.r === 'fin').map(msg => [msg.id, msg.ms]);
  assert.deepEqual(finishes(), [['p1-a', 20_000]]);
  assert.deepEqual(ledger, [-20, 50]);
  assert.equal(race.state.mine.time, null);

  t.mock.timers.tick(450);
  await flush();
  assert.deepEqual(ledger, [-20, 50, -20]);
  finish(59);
  tick(62);
  await flush();
  assert.deepEqual(finishes(), [['p1-a', 20_000], ['p1-b', 20_000]]);
  assert.deepEqual(ledger, [-20, 50, -20, 50]);
});

test('a delayed entry refusal cannot pay a prize even if the guest has already finished', async t => {
  const { wallet, ledger, race, start, finish, tick } = grid(t, { cash: 5 });
  const spend = wallet.spend.bind(wallet);
  let unlock;
  const lock = new Promise(resolve => { unlock = resolve; });
  wallet.spend = async n => { await lock; return spend(n); };
  await start();
  finish(28);
  tick(31);
  tick(32);
  await flush();
  assert.deepEqual(ledger, []);
  unlock();
  await flush();
  tick(33);
  assert.deepEqual(race.state.prize, { place: 1, cash: 0 });
  assert.deepEqual(ledger, []);
  assert.equal(wallet.cash, 5);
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

for (const cancelled of [true, false]) {
  test('a delayed wallet lock respects a ' + (cancelled ? 'cancelled' : 'completed') + ' countdown', async t => {
    const { roam, race, tick } = grid(t);
    const data = new Map([[WALLET_KEY, '100']]), notices = [];
    const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
    let unlock;
    const lock = new Promise(resolve => { unlock = resolve; });
    roam.wallet = new LocalWallet(storage, work => lock.then(work));
    roam.hud.toast = message => notices.push(message);
    await flush();
    t.mock.timers.tick(450);
    await flush();
    const { payment } = race.state;
    assert.ok(payment);
    assert.equal(race.phase, 'count');
    if (cancelled) race.leave();
    tick(8);
    unlock();
    await payment;
    assert.equal(new LocalWallet(storage).cash, cancelled ? 100 : 80);
    assert.deepEqual(notices, cancelled ? [] : ['Entry paid · $20']);
  });
}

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

for (const action of ['close', 'new offer', 'rematch', 'solo']) {
  test('a paid finish survives ' + action + ' during the scoring window', async t => {
    const { race, wallet, ledger, receive, start, finish, tick } = grid(t);
    await start();
    finish(28);
    tick(29);
    const result = race.state;
    assert.deepEqual(ledger, [-20]);
    if (action === 'close') race.leave();
    if (action === 'new offer') receive('offer', { id: 'p1-b', c: plan.id, again: 1 });
    if (action === 'rematch') assert.match(race.propose(plan.id, true, 'cars'), /results/i);
    if (action === 'solo') assert.match(race.enter(plan.id, 3, 'cars'), /results/i);
    assert.equal(race.state, result);
    assert.equal(race.settling, true);
    // A faster opponent can still report before the final ranking.
    if (action === 'new offer') receive('fin', { ms: 19_000 });
    tick(30.5);
    await flush();
    assert.equal(race.settling, false);
    const prize = action === 'new offer' ? 25 : 50;
    assert.deepEqual(ledger, [-20, prize]);
    assert.equal(wallet.cash, 80 + prize);
    race.leave();
    assert.equal(race.phase, null);
    tick(34);
    assert.deepEqual(ledger, [-20, prize]);
  });
}
