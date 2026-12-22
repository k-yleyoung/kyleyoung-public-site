// Rolling N5807R out of the family hangar with W (or the touch Up pedal) held used to go to full power by itself after
// half a second: the plane reached 26 mph in 28 m, met the hangar row across the lane, blew up and the pilot woke in
// hospital. On the apron W now taxis, and a taxiing aircraft that meets a wall below GROUND_BUMP is stopped by it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLEET } from '../../public/golf/js/airshow-fleet.js';
import { takeoff } from '../../public/golf/js/airshow-pilot.js';
import { taxiStart } from '../../public/golf/js/municipal-ramp.js';
import { FAMILY_HANGAR, RUNWAY, runwayFrame } from '../../public/golf/js/airport-ground-layout.js';
import { GROUND_BUMP, onApron } from '../../public/golf/js/airport-ground-roll.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { RiverAir } from '../../public/golf/js/river-air.js';

const sky = FLEET[0];

test('the apron is the airport inside the fence, off both runways', () => {
  assert.equal(onApron(...FAMILY_HANGAR.parked), true, 'the family hangar bay');
  assert.equal(onApron(5302.3, 3527.6), true, 'the lane in front of it');
  const main = runwayFrame('14', '32');
  assert.equal(onApron(...main.at(main.length / 2)), false, 'runway 14/32');
  assert.equal(onApron(...main.at(40, RUNWAY.width / 2 - 1)), false, 'its edge');
  assert.equal(onApron(300, 300), false, 'a field in town');
  assert.equal(onApron(NaN, 0), false);
});

/** RiverAir on the wheels at the bay door, W held, with a wall `wall` m ahead of where it starts. */
function rollOut({ wall = 28, run = false, at = null } = {}) {
  const f = { ...takeoff(sky), ...taxiStart(), phase: 'ground', engine: 1, power: 0.4, manual: true };
  delete f.spec; // no free-flight crash probe here: only the ground roll and its wall
  if (at) Object.assign(f, at);
  const x0 = f.x, z0 = f.z;
  const air = Object.create(RiverAir.prototype);
  const log = { crash: null, hints: [] };
  Object.assign(air, {
    active: true, spec: sky, state: f,
    r: { hud: { overlayOpen: false }, socialOpen: false, player: { mode: 'foot' }, input: { keys: new Set() },
      world: { surfaceAt: () => SURFACE.ROAD }, systems: { authority: 'host', update() {} }, systemsContext: () => ({}) },
  });
  air.groundHit = (s) => (Math.hypot(s.x - x0, s.z - z0) > wall ? { kind: 'building', point: [s.x, 1.5, s.z], parts: ['nose'] } : null);
  air.crash = (hit) => { log.crash = { hit, speed: f.speed }; air.active = false; };
  air.hint = (text) => log.hints.push(text);
  let top = 0;
  for (let t = 0; t < 15 && air.active; t += 1 / 60) {
    air.step(1 / 60, { forward: 1, run });
    top = Math.max(top, f.speed);
  }
  return { f, log, top };
}

test('W held in the hangar taxis out and is stopped by the hangar row opposite, no crash', () => {
  const { log, top, f } = rollOut();
  assert.equal(log.crash, null, `crashed at ${log.crash?.speed?.toFixed(1)} m/s`);
  assert.ok(top < GROUND_BUMP, `taxi speed ${top.toFixed(1)} m/s`);
  assert.ok(log.hints.some((h) => h.startsWith('Bumped into a building')));
  assert.equal(f.speed, 0);
  assert.equal(f.apron, true);
});

test('Shift on the apron is still full power, and fast enough into a wall it is still a crash', () => {
  const { log } = rollOut({ wall: 120, run: true });
  assert.ok(log.crash && log.crash.speed >= GROUND_BUMP, `crash at ${log.crash?.speed}`);
});

test('on the runway W alone still goes to takeoff power', () => {
  const main = runwayFrame('14', '32');
  const [x, z] = main.at(200);
  const { top, f } = rollOut({ wall: 1e9, at: { x, z, heading: main.heading } });
  assert.equal(onApron(x, z), false);
  assert.ok(top > 20 || f.phase !== 'ground', `reached ${top.toFixed(1)} m/s`);
});
