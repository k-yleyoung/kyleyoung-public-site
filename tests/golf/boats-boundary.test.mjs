import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { BANK, BEACH, LAKE, launch, cruise, navigable } from '../../public/golf/js/lake-route.js';

const water = { kind: 'lake', level: 7, depth: 2 };
const lake = { waterAt: (x, z) => z > 15 && z < 39 ? water : null };

test('the runabout cannot straddle the end of the dock between bow and stern', () => {
  // Broadside to the pier, both ends clear its width but the middle covers the planks.
  for (const heading of [Math.PI / 2, -Math.PI / 2]) {
    assert.equal(navigable(lake, water.level, 828, 24.9, heading), true);
    assert.equal(navigable(lake, water.level, 828, 25.8, heading), false);
  }
});

test('the runabout clears the dock, stops at the bank and can reverse into open water', () => {
  const b = launch(LAKE);
  const afloat = () => navigable(lake, water.level, b.x, b.z, b.heading);
  assert.ok(afloat());
  for (let i = 0; i < 8; i++) cruise(b, .25, { forward: 1 }, LAKE, lake, water.level);
  assert.ok(b.z < 26 && b.x > LAKE.start[0]);
  assert.equal(b.warning, 0);
  for (let i = 0; i < 16; i++) cruise(b, .25, { forward: 1 }, LAKE, lake, water.level);
  assert.ok(b.warning > 0);
  assert.ok(afloat());
  const stop = b.z;
  for (let i = 0; i < 12; i++) cruise(b, .25, { brake: 1 }, LAKE, lake, water.level);
  assert.ok(b.z > stop + 1);
  assert.equal(b.warning, 0);
  assert.ok(afloat());
});

// The controller mounts its instruments on boarding. No renderer or city tiles are needed.
const THREE = await import('three').catch(error => {
  if (existsSync(new URL('../../public/golf/vendor/three.module.js', import.meta.url))) throw error;
  return null;
});
const withView = { skip: !THREE && 'vendored Three build absent' };

async function outing(t) {
  const { LakeTrip } = await import('../../public/golf/js/lake-trip.js');
  const frames = new Set();
  const previous = { document: globalThis.document, Path2D: globalThis.Path2D };
  globalThis.document = {
    body: { append(frame) { frames.add(frame); } },
    createElement: () => ({
      style: {}, append() {}, setAttribute() {}, addEventListener() {}, getContext() {},
      remove() { frames.delete(this); },
    }),
  };
  globalThis.Path2D = class { lineTo() {} closePath() {} };
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });

  const player = { mode: 'foot', x: 828, z: 31 };
  const landings = [];
  const beach = { flooded: false, blocked: false };
  const atBeach = (x, z) => x === BEACH[0] && z === BEACH[1];
  const poly = [[800, -426], [1040, -426], [1040, 39], [800, 39]];
  const world = {
    course: { water: [{ ...water, poly }] },
    heightAt: () => 0,
    waterAt(x, z) {
      if (beach.flooded && atBeach(x, z)) return water;
      return x > 800 && x < 1040 && z > -426 && z < 39 ? water : null;
    },
  };
  const r = {
    world, player, scene: new THREE.Scene(), cam: {}, town: { state: {}, close() {} },
    env: { floorAt: world.heightAt, waterAt: world.waterAt, blocked: (x, z) => beach.blocked && atBeach(x, z) },
    input: { keys: new Set(), unlock() {} }, hud: { toast() {} }, updateCityAudio() {},
    systems: { update() {} }, vehicles: new Map(),
    teleport(x, z) { landings.push([x, z]); Object.assign(player, { x, z }); },
  };
  const trip = new LakeTrip(r, () => null);
  assert.equal(trip.candidate(player)?.kind, 'boat');
  assert.equal(r.env.waterAt(player.x, player.z), null);
  assert.equal(world.waterAt(player.x, player.z), water);
  return { r, trip, player, frames, landings, beach };
}

function finishLake(trip) {
  const b = trip.state;
  for (let i = 0; i < 3600 && !b.finished; i++) {
    const [x, z] = LAKE.gates[b.next];
    const angle = Math.atan2(x - b.x, b.z - z) - b.heading;
    const steer = 1.65 * Math.atan2(Math.sin(angle), Math.cos(angle));
    trip.step(1 / 30, { forward: 1, strafe: Math.max(-1, Math.min(1, steer)) });
  }
  assert.ok(b.finished);
}

test('boarding from the dock and finishing the lake course lands once on a clear beach', withView, async t => {
  const { r, trip, player, frames, landings } = await outing(t);
  await trip.board(r.town);
  assert.ok(trip.active);
  assert.equal(frames.size, 1);
  finishLake(trip);
  trip.step(1 / 60, { interact: true });
  trip.end();
  assert.equal(trip.active, false);
  assert.equal(frames.size, 0);
  assert.deepEqual(landings, [BANK, BEACH]);
  assert.deepEqual([player.x, player.z], BEACH);
});

test('cancelled boarding, a dock collision and unsafe beach returns still allow reboarding', withView, async t => {
  const { r, trip, player, frames, landings, beach } = await outing(t);
  const boarding = trip.board(r.town);
  assert.equal(trip.candidate(player), null);
  const duplicate = trip.board(r.town);
  r.hud.overlayOpen = true;
  await boarding;
  await duplicate;
  assert.deepEqual(landings, [BANK]);
  assert.equal(trip.active, false);
  assert.equal(frames.size, 0);
  r.hud.overlayOpen = false;

  assert.equal(trip.candidate(player)?.kind, 'boat');
  for (const hazard of ['dock', 'blocked', 'flooded']) {
    await trip.board(r.town);
    assert.deepEqual(trip.state, launch(LAKE));
    assert.equal(frames.size, 1);
    if (hazard === 'dock') {
      for (let i = 0; i < 24; i++) trip.step(.25, { brake: 1 });
      assert.ok(trip.state.warning > 0);
      assert.ok(trip.state.z < 36, 'the dock stops the stern before the bank');
    } else {
      finishLake(trip);
    }
    beach.blocked = hazard === 'blocked';
    beach.flooded = hazard === 'flooded';
    trip.step(1 / 60, { interact: true });
    assert.equal(frames.size, 0);
    assert.deepEqual([trip.craft.group.position.x, trip.craft.group.position.z], LAKE.start);
    assert.deepEqual([player.x, player.z], BANK);
    assert.equal(r.env.waterAt(player.x, player.z), null);
    assert.equal(r.env.blocked(player.x, player.z, .4), false);
    assert.equal(trip.candidate(player)?.kind, 'boat');
  }
  assert.deepEqual(landings, [BANK, BANK, BANK, BANK]);
});
