import { test } from 'node:test';
import assert from 'node:assert/strict';

// The production relay accepts a driver only in the world's own vehicles (park:, cart:, heli:, traffic:, garage:). A
// player in one of the car park's exotics or the Twin Towers helicopter sent positions it answered with bad-request,
// so everyone else saw them frozen where they got in. The client now sends the real vehicle (a relay that knows these
// ids carries it, local/play/qa/server-next.mjs) and, once a relay refuses it, travels as a seated walker instead.
const bounds = { minX: -2000, minZ: -2000, maxX: 2000, maxZ: 2000 };
const TESLA = { id: 'exotic:tesla', kind: 'coupe', x: 120, y: 42, z: -300, heading: 0.5, speed: 111 };
const WTC_HELI = { id: 'wtc:heli', kind: 'heli', x: -90, y: 300, z: 610, heading: 0.5, speed: 30 };

async function netFor(vehicle) {
  const { packPlayer } = await import('../../public/golf/js/roam-sync.js');
  const { RoamNet } = await import('../../public/golf/js/roam-net.js');
  const player = { x: vehicle.x, y: 42, z: vehicle.z, heading: 0.5, mode: 'vehicle', anim: 'sit', vehicleId: vehicle.id, seat: 0, health: 100 };
  const roam = {
    player,
    vehicles: new Map([[vehicle.id, vehicle]]),
    wire: () => packPlayer({ ...player, mode: 1, armed: false, protected: false }),
    vehicleWire: () => [vehicle.id, vehicle.kind, vehicle.x, vehicle.y, vehicle.z, vehicle.heading, 0, 0, vehicle.speed, 0, 100],
  };
  let clock = 1000;
  const net = Object.assign(Object.create(RoamNet.prototype), { roam, session: { me: 'p1' }, now: () => clock });
  return { net, later: (ms) => { clock += ms; } };
}

test('a car park exotic or the Twin Towers helicopter goes out as the real vehicle, which others can read', async () => {
  const { unpackPlayer, unpackVehicle } = await import('../../public/golf/js/roam-sync.js');
  for (const vehicle of [TESLA, WTC_HELI]) {
    const { net } = await netFor(vehicle);
    const p = net.myWire();
    assert.equal(p.length, 11, vehicle.id);
    assert.equal(p[4], 1, 'vehicle mode');
    assert.equal(p[6], vehicle.id);
    assert.ok(unpackPlayer(p.slice(0, 10), bounds));
    const v = unpackVehicle(p[10], bounds);
    assert.deepEqual([v.id, v.kind], [vehicle.id, vehicle.kind]);
    assert.equal(v.speed, Math.min(89, vehicle.speed), 'the wire speed stays inside every relay\'s limit');
  }
});

test('when the relay refuses it, the driver travels as a seated walker at the car, which old relays accept', async () => {
  const { unpackPlayer } = await import('../../public/golf/js/roam-sync.js');
  for (const vehicle of [TESLA, WTC_HELI]) {
    const { net, later } = await netFor(vehicle);
    net.myWire();
    later(150);
    net.onRefused({ t: 'error', reason: 'bad-request' });
    const p = net.myWire();
    assert.equal(p.length, 10, `${vehicle.id}: no vehicle entry the relay would refuse`);
    assert.deepEqual([p[4], p[6], p[7]], [0, null, -1], 'on foot, no vehicle, no seat');
    const seen = unpackPlayer(p, bounds);
    assert.deepEqual([seen.x, seen.z, seen.anim], [vehicle.x, vehicle.z, 'sit']);
  }
});

test('an unrelated refusal long after does not switch the exotics off, and other unknown cars never go out', async () => {
  const { net, later } = await netFor(TESLA);
  net.myWire();
  later(5000);
  net.onRefused({ t: 'error', reason: 'bad-request' });
  net.onRefused({ t: 'error', reason: 'rate' });
  assert.equal(net.myWire().length, 11);
  const odd = await netFor({ ...TESLA, id: 'odd:1' });
  assert.equal(odd.net.myWire().length, 10);
});

test('the world vehicles still go out as vehicles', async () => {
  const { unpackVehicle } = await import('../../public/golf/js/roam-sync.js');
  const { net } = await netFor({ id: 'park:8', kind: 'car', x: 10, y: 1, z: 20, heading: 0.5, speed: 12 });
  const p = net.myWire();
  assert.equal(p.length, 11);
  assert.equal(p[6], 'park:8');
  assert.equal(unpackVehicle(p[10], bounds).id, 'park:8');
});

test('another player driving an exotic moves this copy\'s car of the same name', async () => {
  const { RoamNet } = await import('../../public/golf/js/roam-net.js');
  const car = { id: 'exotic:tesla', kind: 'coupe', x: 166, z: -474, heading: 0 };
  const net = Object.assign(Object.create(RoamNet.prototype), {
    roam: { systems: { traffic: {} }, vehicles: new Map([[car.id, car]]), world: {} }, releasedAt: new Map(),
  });
  const r = { id: 'p2', state: { mode: 1, anim: 'sit' } };
  net.claim(r, car.id, null);
  assert.equal(car.driver, 'p2');
  assert.equal(r.vehicleId, car.id);
});

test('a challenge that puts my helicopter elsewhere sends a seated walker there first, then the helicopter, so the relay keeps my seat', async () => {
  const { net } = await netFor(WTC_HELI), sent = [];
  net.session = { me: 'p1', connected: true, sendPosNow: (p) => sent.push(p) };
  Object.defineProperty(net, 'online', { value: true });
  net.vehicleMoved();
  assert.deepEqual(sent.map((p) => [p.length, p[4], p[6]]), [[10, 0, null], [11, 1, WTC_HELI.id]]);
  assert.deepEqual(sent[0].slice(0, 3), sent[1].slice(0, 3), 'the walker is where the helicopter is, within the relay\'s nine metres');
  net.roam.player.mode = 'foot';
  net.vehicleMoved();
  assert.equal(sent.length, 2, 'on foot there is nothing to move');
});
