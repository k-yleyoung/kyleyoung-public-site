import { test } from 'node:test';
import assert from 'node:assert/strict';

// The relay accepts a driver only in the world's own vehicles (park:, cart:, heli:, traffic:, garage:). Before this fix a
// player in one of the car park's exotics or the Twin Towers helicopter sent positions the relay answered with
// bad-request, so everyone else saw them frozen where they got in until they climbed out.
const bounds = { minX: -2000, minZ: -2000, maxX: 2000, maxZ: 2000 };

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
  return Object.assign(Object.create(RoamNet.prototype), { roam, session: { me: 'p1' } });
}

test('driving a car the relay does not track sends a seated walker at the car, which others can read', async () => {
  const { unpackPlayer } = await import('../../public/golf/js/roam-sync.js');
  for (const vehicle of [
    { id: 'exotic:tesla', kind: 'coupe', x: 120, y: 42, z: -300, heading: 0.5, speed: 111 },
    { id: 'wtc:heli', kind: 'heli', x: -90, y: 300, z: 610, heading: 0.5, speed: 30 },
  ]) {
    const net = await netFor(vehicle);
    const p = net.myWire();
    assert.equal(p.length, 10, `${vehicle.id}: no vehicle entry the relay would refuse`);
    assert.equal(p[4], 0, 'on-foot mode');
    assert.equal(p[6], null, 'no vehicle id');
    assert.equal(p[7], -1, 'no seat');
    const seen = unpackPlayer(p, bounds);
    assert.ok(seen, 'other players accept it');
    assert.deepEqual([seen.x, seen.z, seen.anim], [vehicle.x, vehicle.z, 'sit']);
  }
});

test('the world vehicles still go out as vehicles', async () => {
  const { unpackVehicle } = await import('../../public/golf/js/roam-sync.js');
  const vehicle = { id: 'park:8', kind: 'car', x: 10, y: 1, z: 20, heading: 0.5, speed: 12 };
  const net = await netFor(vehicle);
  const p = net.myWire();
  assert.equal(p.length, 11);
  assert.equal(p[4], 1);
  assert.equal(p[6], 'park:8');
  assert.equal(unpackVehicle(p[10], bounds).id, 'park:8');
});
