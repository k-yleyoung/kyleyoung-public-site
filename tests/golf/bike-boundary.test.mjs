import test from 'node:test';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { BIKES, BIKE_SPECS } from '../../public/golf/js/bike-designs.js';
import { balance, settleBike } from '../../public/golf/js/bike-dynamics.js';

const road = { mu: 1, ay: 0, accel: 0, firm: 1, landed: 0 };
const dt = 1 / 60;

function step(v) {
  const spec = BIKE_SPECS[v.kind];
  const hit = balance(v, spec, {}, road, dt);
  settleBike(v, spec, 0, 0, 0, dt);
  return hit;
}

for (const [side, frames] of [[-1, 18], [1, 30]]) {
  test(`a bicycle released ${frames} frames into a pickup falls back and can be lifted again`, () => {
    // A rolling dismount, then the bicycle comes to a stop on its side.
    const v = { kind: 'bicycle', speed: 3, lean: side * 0.1, driver: null };
    const rest = side * BIKE_SPECS[v.kind].restLean;
    for (let i = 0; i < 120 && !v.fallen; i++) step(v);
    v.speed = 0;
    assert.equal(v.fallen, side);
    assert.equal(v.roll, rest);
    assert.equal(v.unsettled, false);

    v.driver = 'me';
    for (let i = 0; i < frames; i++) step(v);
    assert.equal(v.fallen, side);
    assert.ok(v.roll * side > 0 && v.roll * side < Math.abs(rest));

    // At rest, roam only steps the empty bike while it is unsettled.
    v.driver = null;
    for (let i = 0; i < 120 && v.unsettled; i++) assert.equal(step(v), 0, 'no second damage from the same fall');
    assert.equal(v.roll, rest);
    assert.equal(v.unsettled, false);

    v.driver = 'me';
    for (let i = 0; i < 60 && v.fallen; i++) step(v);
    assert.equal(v.fallen, 0);
    assert.ok(Math.abs(v.roll) < 0.1 && !v.spill);

    // Letting go as soon as the lift finishes should park it on its stand.
    v.driver = null;
    for (let i = 0; i < 120 && v.unsettled; i++) step(v);
    assert.equal(v.stand, 1);
    assert.equal(v.roll, BIKES[v.kind].standLean);
    assert.equal(v.unsettled, false);
  });
}

// Roam imports the renderer even for a synthetic world. Keep the physics tests runnable without it.
const needsThree = { skip: !existsSync(new URL('../../public/golf/vendor/three.module.js', import.meta.url)) && 'requires vendored Three.js' };

async function street(buildings = []) {
  await import('./three-register.mjs');
  const { Roam, Systems } = await import('../../public/golf/js/roam.js');
  const { newPlayer, pickInteraction } = await import('../../public/golf/js/roam-core.js');
  const { newVehicle, vehicleStep } = await import('../../public/golf/js/vehicle.js');
  const { newAvatar, worldEnv } = await import('../../public/golf/js/avatar.js');
  const { SURFACE } = await import('../../public/golf/js/config.js');
  const { makeWorld } = await import('./helpers.mjs');
  const world = makeWorld({ paint: () => SURFACE.ROAD, buildings });
  const v = newVehicle('bicycle', [0, 0], 0, { id: 'bike' });
  vehicleStep(v, {}, world, dt);
  const systems = Object.assign(Object.create(Systems.prototype), {
    world, authority: 'client', weather: { wetness: 0 }, traffic: { cars: [] }, police: { units: [] }, peds: { peds: [] },
  });
  const r = Object.assign(Object.create(Roam.prototype), {
    systems, world, env: worldEnv(world), vehicles: new Map([[v.id, v]]), player: newPlayer({ pos: [1.4, 0] }),
    time: 0, tees: [], doorsClose: { around: () => [] }, game: {}, handlers: new Map(), cam: {}, hud: { showNotice() {} },
    indicators: { update() {}, clear() {} }, driveView: 0, driveLean: {}, chassis: { reset() {}, step() {} },
    roadSnow: 0, comfort: { bonus: 'off' }, driftChain: { cancel() {} }, drivePlay: { reset() {}, step() {} }, tireTrails: { observe() {} },
  });
  r.avatar = newAvatar([r.player.x, r.player.z], 0, r.env);
  r.syncFromAvatar();

  function interact() {
    r.target = pickInteraction(r.player, r.candidates());
    assert.equal(r.target?.id, v.id);
    r.interact();
  }
  function advance(frames, input = {}) {
    for (let i = 0; i < frames; i++) {
      r.time += dt;
      if (r.player.mode === 'vehicle') r.stepVehicle(input, dt);
      systems.update(dt, { idle: r.vehicles.values() });
    }
  }
  return { r, v, interact, advance };
}

test('a stationary dismount parks the bicycle within reach for another ride', needsThree, async () => {
  const { r, v, interact, advance } = await street();
  interact();
  advance(30);
  interact();
  advance(90);
  assert.equal(r.player.mode, 'foot');
  assert.equal(r.player.vehicleId, null);
  assert.equal(v.driver, null);
  assert.deepEqual([v.x, v.z, v.stand, v.unsettled], [0, 0, 1, false]);
  interact();
  advance(90, { forward: 1 });
  assert.equal(r.myVehicle(), v);
  assert.ok(v.speed > 1 && v.z < -1);
});

test('a rolling dismount beside a wall allows another pickup during the fall back', needsThree, async () => {
  const wall = { id: 'wall', height: 4, poly: [[-3, -40], [-1, -40], [-1, 5], [-3, 5]] };
  const { r, v, interact, advance } = await street([wall]);
  const { avatarStep } = await import('../../public/golf/js/avatar.js');
  interact();
  advance(180, { forward: 1 });
  assert.ok(v.speed > 4);
  interact();
  assert.equal(r.myVehicle(), v, 'too fast to get off');
  for (let i = 0; i < 90 && v.speed > 3; i++) advance(1, { brake: 1 });
  assert.ok(v.speed > 1.2 && v.speed <= 3);
  interact();
  assert.equal(r.player.mode, 'foot');
  assert.ok(!r.avatar.stuck && r.avatar.x > v.x, 'exit on the open side');
  advance(240);
  assert.ok(v.fallen && !v.unsettled && Math.abs(v.speed) <= 0.05);

  // Walk alongside the stopped bike, lift partway and release it twice.
  const { x, z, health, roll } = v;
  for (let i = 0; i < 240 && r.avatar.z > z; i++) avatarStep(r.avatar, { move: [0, -1] }, r.env, dt);
  r.syncFromAvatar();
  interact();
  advance(24);
  interact();
  const partial = Math.abs(v.roll);
  advance(6);
  assert.ok(Math.abs(v.roll) > partial && Math.abs(v.roll) < Math.abs(roll));
  interact();
  advance(6);
  assert.ok(Math.abs(v.roll) < partial, 'the rider catches it');
  interact();
  advance(90);
  assert.ok(Math.hypot(v.x - x, v.z - z) < 0.01, 'the interrupted pickups leave the bike in place');
  assert.deepEqual([v.health, v.roll, v.unsettled], [health, roll, false]);
  interact();
  advance(120, { forward: 1 });
  assert.equal(r.myVehicle(), v);
  assert.ok(!v.fallen && !v.spill && v.speed > 1 && v.z < z - 1);
});

test('a bike dismounted after a short drop can still settle on its stand', needsThree, async () => {
  const { r, v, interact, advance } = await street();
  interact();
  advance(20);
  const height = r.world.heightAt.bind(r.world);
  r.world.heightAt = (...args) => height(...args) - 0.25;
  advance(45);
  assert.ok(v.landed > 2 && !v.air, 'the wheels are down and the landing speed is still recorded');
  interact();
  assert.equal(v.driver, null);
  advance(120);
  assert.equal(v.unsettled, false);
  assert.equal(v.stand, 1);
  assert.equal(v.roll, BIKES.bicycle.standLean);
});

for (const frames of [18, 30, 60]) {
  test(`a remote bicycle pickup released at frame ${frames} settles like the rider’s copy`, needsThree, async () => {
    const { r, advance } = await street();
    const { RoamNet } = await import('../../public/golf/js/roam-net.js');
    const { packVehicle, unpackVehicle } = await import('../../public/golf/js/roam-sync.js');
    const { newVehicle, vehicleStep } = await import('../../public/golf/js/vehicle.js');
    const { bikeId } = await import('../../public/golf/js/bike-places.js');
    const id = bikeId(2, 'bicycle'), spec = BIKE_SPECS.bicycle;
    const net = Object.assign(Object.create(RoamNet.prototype), {
      roam: r, now: () => 1000, guarded: () => false, releasedAt: new Map(),
    });
    for (const side of [-1, 1]) {
      const bike = () => Object.assign(newVehicle('bicycle', [0, 0], 0, { id }), {
        lean: side * spec.restLean, roll: side * spec.restLean, fallen: side, unsettled: false,
      });
      const rider = bike(), observer = bike(), remote = { id: 'p2' };
      r.vehicles.set(id, observer);
      rider.driver = 'me';
      for (let k = 0; k < frames; k++) vehicleStep(rider, {}, r.world, dt);
      const row = packVehicle({ ...rider, health: 100 * rider.health / spec.health });
      const message = unpackVehicle(row, { minX: -200, maxX: 200, minZ: -200, maxZ: 200 });
      net.claim(remote, id, message);
      assert.equal(observer.driver, remote.id);
      const sample = remote.vinterp.sample(1100);
      observer.roll = sample[5];
      observer.speed = sample[6];
      net.release(remote);
      rider.driver = null;
      for (let k = 0; k < 120; k++) r.systems.update(dt, { idle: [rider] });
      advance(120);
      assert.equal(rider.fallen, frames < 60 ? side : 0);
      assert.equal(observer.health, rider.health, 'the same fall causes no extra damage');
      assert.equal(observer.fallen, rider.fallen);
      assert.equal(observer.roll, rider.roll);
      assert.equal(observer.unsettled, false);
    }
  });
}

test('a prior remote pickup does not mask a new fall or survive another handoff', needsThree, async () => {
  const { takenOver, leftAlone } = await import('../../public/golf/js/bike-ride.js');
  for (const change of [{ x: 1 }, { speed: 2 }, { roll: -0.7 }, { roll: 0.05 }]) {
    const bike = { kind: 'bicycle', x: 0, z: 0, fallen: 1, roll: 0.7, speed: 0 };
    takenOver(bike);
    Object.assign(bike, change);
    leftAlone(bike);
    assert.equal(bike.fallen, 0);
    takenOver(bike);
    Object.assign(bike, { x: 0, speed: 0, roll: 0.7 });
    leftAlone(bike);
    assert.equal(bike.fallen, 0);
  }
});
