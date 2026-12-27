// Flying N5807R from the real airport: engine start in the bay, the wide bay door, the optional landing assist,
// hand-flown touchdowns, crashes through the shared damage API (destruct-state.js) and the ground effects batch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { FLEET } from '../../public/golf/js/airshow-fleet.js';
import { ENGINE_START, FIELD, engineStart, fieldAt, landingAssist, onRunway, taxiStart } from '../../public/golf/js/municipal-ramp.js';
import { takeoff, fly, lineUp } from '../../public/golf/js/airshow-pilot.js';
import { byId, rowBays, toWorld } from '../../public/golf/js/airport-buildings-data.js';
import { runwayFrame } from '../../public/golf/js/airport-ground-layout.js';
import { crashLoads, crashProbe, fuelBlast, planeMass, roofAt, thrownClear } from '../../public/golf/js/airport-ground-crash.js';
import { FlightFx } from '../../public/golf/js/airport-ground-flightfx.js';
import { EffectParticles } from '../../public/golf/js/effect-particles.js';
import { bindDestruction, onDestruct } from '../../public/golf/js/destruct-state.js';
import { paintedWorld, building, rect } from './vehicle-helpers.mjs';
import { seeded } from './drive-helpers.mjs';

const sky = FLEET[0];
const hangarFlight = () => ({ ...takeoff(sky), ...taxiStart() });

test('N5807R starts its engine in the bay before it taxis: crank, catch, run-up, idle', () => {
  const f = hangarFlight();
  const at = [f.x, f.z];
  assert.equal(f.phase, 'start');
  assert.equal(f.engine, 0);
  let t = 0, turnedBeforeCrank = false, turnedCranking = false, caughtAt = null;
  while (f.phase === 'start' && t < 10) {
    const angle = f.angle;
    fly(f, 1 / 60, {});
    t += 1 / 60;
    if (t < ENGINE_START.crank - 0.02 && f.angle !== angle) turnedBeforeCrank = true;
    if (t > ENGINE_START.crank + 0.05 && t < ENGINE_START.catch - 0.05) {
      if (f.angle !== angle) turnedCranking = true;
      assert.equal(f.engine, 0);
      assert.ok(f.power < 0.01);
    }
    if (caughtAt === null && f.engine > 0) caughtAt = t;
    assert.ok(Math.hypot(f.x - at[0], f.z - at[1]) < 1e-9, 'the plane stays put while it starts');
  }
  assert.ok(!turnedBeforeCrank && turnedCranking);
  assert.ok(Math.abs(caughtAt - ENGINE_START.catch) < 0.05);
  assert.equal(f.phase, 'taxi');
  assert.equal(f.engine, 1);
  assert.ok(Math.abs(t - ENGINE_START.done) < 0.05);
  assert.ok(f.power > 0.1 && f.power < 0.2, String(f.power)); // fast idle
  // and the prop keeps spinning once it runs
  const a0 = f.angle;
  engineStart({ ...f, phase: 'start' }, 0); // harmless on a running engine
  fly(f, 1 / 60, {});
  assert.notEqual(f.angle, a0);
});

test('the wide family bay lets the wingtips past the door posts and partitions on the way out', () => {
  const b = byId('hangar-row'), bay = rowBays(b).find((r) => r.family);
  assert.ok(bay.door.width >= 12 && bay.door.width <= 13, 'a 40 ft T-hangar door');
  assert.ok(bay.width > bay.door.width && Math.abs(rowBays(b).reduce((s, r) => s + r.width, 0) - b.width) < 1e-9);
  const o = toWorld(b, 0, 0), ax = toWorld(b, 1, 0), az = toWorld(b, 0, 1);
  const local = (x, z) => [(x - o[0]) * (ax[0] - o[0]) + (z - o[1]) * (ax[1] - o[1]), (x - o[0]) * (az[0] - o[0]) + (z - o[1]) * (az[1] - o[1])];
  const d = b.depth / 2, half = sky.span / 2;
  const f = hangarFlight();
  let crossed = 0, minDoor = Infinity;
  while (f.phase !== 'roll' && f.taxi < 30) {
    fly(f, 1 / 60, { forward: 1 });
    const rx = Math.cos(f.heading), rz = Math.sin(f.heading), fx = Math.sin(f.heading), fz = -Math.cos(f.heading);
    for (const side of [-half, half]) for (const back of [-0.4, 0.9]) {
      const [lx, lz] = local(f.x + rx * side - fx * back, f.z + rz * side - fz * back);
      const off = Math.abs(lx - bay.xc);
      if (Math.abs(lz - d) < 0.5) {
        crossed++;
        minDoor = Math.min(minDoor, bay.door.width / 2 - off);
        assert.ok(off < bay.door.width / 2 - 0.15, `wingtip at the door ${off.toFixed(2)} m from the centreline`);
      } else if (lz < d - 0.5) assert.ok(off < bay.width / 2 - 0.25, `wingtip inside the bay ${off.toFixed(2)} m from the centreline`);
    }
  }
  assert.ok(crossed > 10 && minDoor > 0.15, String(minDoor));
});

test('the optional landing assist holds the centre stripe on final; without it the pilot must steer', () => {
  const land = (assist, input = () => ({})) => {
    const f = takeoff(sky);
    for (let i = 0; i < 40 * 60 && f.phase !== 'cruise'; i++) fly(f, 1 / 60, {});
    f.assist = assist;
    lineUp(f);
    assert.equal(f.phase, 'final');
    for (let i = 0; i < 90 * 60 && f.phase === 'final'; i++) fly(f, 1 / 60, input(f));
    assert.equal(f.phase, 'brake');
    return f;
  };
  const helped = land(true), alone = land(false);
  assert.ok(Math.abs(helped.side) < 1 && helped.score >= 90, JSON.stringify([helped.side, helped.score]));
  assert.ok(Math.abs(alone.side) > 8 && alone.score < 50);
  // the pilot's own steering wins over the assist
  const pushed = land(true, () => ({ strafe: -1 }));
  assert.ok(pushed.side < -8, String(pushed.side));
  assert.equal(landingAssist({ assist: true, side: 4 }, 0.5, 1), 0.5);
  assert.ok(landingAssist({ assist: true, side: 4 }, 0, 1) < 0);
  assert.equal(landingAssist({ assist: false, side: 4 }, 0, 1), 0);
});

test('free flight goes all the way down: holding S in cruise reaches the ground instead of stopping at 68 m', () => {
  const f = takeoff(sky);
  for (let i = 0; i < 40 * 60 && f.phase !== 'cruise'; i++) fly(f, 1 / 60, {});
  for (let i = 0; i < 60 * 60 && f.altitude > 0; i++) fly(f, 1 / 60, { forward: -1 });
  assert.equal(f.altitude, 0);
});

test('crashProbe: low over a house the plane meets its wall; high above it, nothing; the ground or the runway below', () => {
  const house = { ...building(rect(-10, -20, 10, -8), 7, 'h1'), kind: 'house' };
  const world = paintedWorld({ buildings: [house] });
  const groundAt = (x, z) => world.terrainHeightAt(x, z);
  const ground = groundAt(0, 0);
  // flying north (heading 0) toward the house at 3 m
  const f = { ...takeoff(sky), phase: 'cruise', x: 0, z: -2, heading: 0, altitude: 3, speed: 50, climb: 0, bank: 0 };
  assert.equal(crashProbe(f, sky, world, groundAt), null, 'still short of the wall');
  f.z = -9.5;
  const hit = crashProbe(f, sky, world, groundAt);
  assert.equal(hit?.kind, 'building');
  assert.equal(hit.building.id, 'h1');
  assert.ok(hit.parts.includes('nose'));
  assert.ok(hit.point[1] > ground + 0.9 && hit.point[1] < ground + 7);
  assert.ok(Math.abs(hit.point[2] - -8) < 0.3, 'the impact is on the wall the nose went through');
  assert.equal(crashProbe({ ...f, altitude: 40 }, sky, world, groundAt), null, 'well above the roof');
  assert.equal(roofAt(world, 0, -14, groundAt).building.id, 'h1');
  // wheels on open ground
  const down = crashProbe({ ...f, z: 30, altitude: 0, climb: -2 }, sky, world, groundAt);
  assert.equal(down.kind, 'ground');
  const [cx, cz] = thrownClear({ ...f }, hit, world);
  assert.ok(!world.buildingAt(cx, cz, true) && Math.hypot(cx - hit.point[0], cz - hit.point[2]) >= 5);
  // on runway 14/32, lined up and gentle: a touchdown; too steep: a crash
  const rw = runwayFrame('32', '14');
  const [rx, rz] = rw.at(400, 3);
  const real = { inBounds: () => true, buildingAt: () => null, roofHeightAt: () => 0, heightAt: () => 236 };
  const flat = () => 236;
  const on = { ...f, x: rx, z: rz, heading: FIELD.heading + 0.1, altitude: 0, climb: -1.5, bank: 0.05 };
  assert.equal(crashProbe(on, sky, real, flat).kind, 'touchdown');
  assert.ok(Math.abs(crashProbe(on, sky, real, flat).runway.offset - -3) < 0.01);
  assert.equal(crashProbe({ ...on, heading: FIELD.heading + Math.PI }, sky, real, flat).kind, 'touchdown', 'runway 14 the other way');
  assert.equal(crashProbe({ ...on, climb: -9 }, sky, real, flat).kind, 'ground');
  assert.equal(crashProbe({ ...on, heading: FIELD.heading + 1.2 }, sky, real, flat).kind, 'ground', 'across the runway');
  assert.equal(onRunway(...rw.at(400, 20), FIELD.heading), null, 'off the 75 ft paving');
  // assisted phases are never probed
  assert.equal(crashProbe({ ...on, phase: 'final' }, sky, real, flat), null);
});

test('a crash breaks the wall it hits and sets off the fuel through the shared damage API', () => {
  const house = { ...building(rect(-10, -20, 10, -8), 7, 'h1'), kind: 'house', style: { wall: 'siding' } };
  const world = paintedWorld({ buildings: [house] });
  bindDestruction(world, { rng: seeded(3) });
  const seen = [];
  const off = onDestruct('*', (e) => seen.push(e.type === 'explosion' ? `explosion:${e.source}` : e.type));
  const f = { ...takeoff(sky), phase: 'cruise', x: 0, z: -9.5, heading: 0, altitude: 3, speed: 50, climb: -1, bank: 0 };
  const hit = crashProbe(f, sky, world, (x, z) => world.terrainHeightAt(x, z));
  const loads = crashLoads(f, sky, hit);
  off();
  assert.ok(loads.energy > 1.2e6 && loads.energy < 1.5e6, String(loads.energy)); // 1040 kg at 50 m/s
  assert.ok(loads.impact?.building?.broke, 'a light plane at 110 mph goes through a frame wall');
  assert.ok(seen.includes('break') && seen.includes('explosion:aircraft'), seen.join());
  assert.ok(Math.abs(fuelBlast(sky) - 5.3e6) < 2e5); // about 100 kg of avgas
  assert.ok(fuelBlast(FLEET.find((s) => s.id === 'jumbo')) > 1e8);
  assert.ok(planeMass(sky) < planeMass(FLEET.find((s) => s.id === 'twin')));
});

test('ground effects: the engine catch coughs exhaust, the prop wash blows dust, touchdown smokes both tyres', () => {
  const scene = new Scene();
  const town = () => { const P = new EffectParticles('high'); return { time: 0, combatFx: { outdoors: P }, live() { return P.alive(this.time); }, dispose: () => P.dispose() }; };
  const here = town(), fx = new FlightFx(scene, null, here);
  assert.equal(scene.children.length, 0, 'nothing of its own to draw');
  const env = { groundAt: () => 236, paved: () => false, night: 0, viewport: 800 };
  const f = hangarFlight();
  const run = (seconds, state, step = () => {}) => { for (let t = 0; t < seconds; t += 1 / 60) { here.time += 1 / 60; step(); fx.update(1 / 60, state, sky, env); } };
  run(ENGINE_START.catch - 0.1, f, () => fly(f, 1 / 60, {}));
  assert.equal(here.live(), 0, 'nothing before the engine catches');
  run(0.3, f, () => fly(f, 1 / 60, {}));
  const puff = here.live();
  assert.ok(puff >= 14, String(puff));
  // takeoff roll at full power on grass-side dust
  const roll = { ...takeoff(sky), engine: 1 };
  run(1, roll, () => fly(roll, 1 / 60, {}));
  assert.ok(here.live() > puff, 'prop wash');
  // touchdown from final
  const there = town(), fresh = new FlightFx(new Scene(), null, there);
  const landing = { ...takeoff(sky), phase: 'final', speed: 40, altitude: 0.5 };
  fresh.update(1 / 60, landing, sky, env);
  landing.phase = 'brake';
  fresh.update(1 / 60, landing, sky, env);
  assert.ok(there.live() >= 18, String(there.live()));
  for (let t = 0; t < 4; t += 1 / 30) { there.time += 1 / 30; fresh.update(1 / 30, { ...landing, phase: 'parked', power: 0, engine: 0 }, sky, env); }
  assert.equal(there.live(), 0, 'the smoke clears');
  fx.dispose();
  fresh.dispose();
  here.dispose(); there.dispose();
  new FlightFx(scene).tyreSmoke(landing, sky, 0, 1, 1, 1, 4, 1); // without a town: nothing, and no error
});
