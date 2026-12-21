// Pursuit tactics on the real car model (police-pursuit.js with vehicle.js), roadblocks, spikes,
// the helicopter and radio chatter (police-response.js, police-scanner.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './helpers.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { newVehicle, vehicleStep, VEHICLES, puncture, repairTyres, wheelPoint } from '../../public/golf/js/vehicle.js';
import { policeVehicleApi } from '../../public/golf/js/roam-combat.js';
import { PursuitTactics, PURSUIT, driveToward } from '../../public/golf/js/police-pursuit.js';
import { chokepoints, chokeAhead, layoutRoadblock, crossesStrip, spikeTyres, Helicopter, HELI, Places, RESPONSE } from '../../public/golf/js/police-response.js';
import { Scanner, callsign, compass, describeVehicle } from '../../public/golf/js/police-scanner.js';
import { CHASE, PoliceChase } from '../../public/golf/js/police-chase.js';

const world = makeWorld({ paint: () => SURFACE.ROAD });
const api = policeVehicleApi({ newVehicle, vehicleStep });
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** A suspect holding a straight line at `speed` with a unit set up behind and to the right. */
function pitRun(kind, speed, seconds = 10) {
  const car = newVehicle('car', [0, 180], 0, { id: 'me' });
  car.speed = speed;
  const cop = newVehicle(kind, [3, 187], 0, { id: 'police-1' });
  cop.speed = speed - 1;
  const unit = { id: 'police-1', vehicle: cop, role: 'pit', state: 'chase', cap: 40 };
  const tactics = new PursuitTactics({ starsOf: () => 3, specOf: (k) => VEHICLES[k] });
  const dt = 1 / 60;
  let yaw = 0;
  for (let t = 0; t < seconds; t += dt) {
    const err = speed - car.speed;
    vehicleStep(car, { throttle: err > 0 ? Math.min(1, err / 3) : 0, brake: 0, steer: 0 }, world, dt, { others: [cop] });
    const s = { id: 'me', x: car.x, z: car.z, heading: car.heading, speed: car.speed, inVehicle: true, stars: 3, kind: 'car' };
    const input = tactics.steer(unit, s, { throttle: 0, brake: 0, steer: 0 }, { dt, visible: true, bodies: [] }) ?? { throttle: 0.3 };
    api.vehicleStep(cop, input, world, dt, { others: [car] });
    yaw = Math.max(yaw, Math.abs(wrap(car.heading)));
  }
  return { yaw, events: tactics.take() };
}

test('a PIT on the real car model turns the suspect sideways, from patrol cars, SUVs and interceptors', () => {
  for (const [kind, speed] of [['police', 14], ['police', 22], ['police', 30], ['suv', 22], ['coupe', 22]]) {
    const { yaw, events } = pitRun(kind, speed);
    assert.ok(events.some((e) => e.type === 'pit'), `${kind} at ${speed} m/s tried a PIT`);
    assert.ok(yaw > 0.45, `${kind} at ${speed} m/s: the suspect turned ${yaw.toFixed(2)} rad`);
  }
});

test('no PIT below walking pace or above highway speed; a truck never PITs', () => {
  const t = new PursuitTactics({ starsOf: () => 3 });
  const mk = (kind, x, z) => ({ id: `police-${x}`, vehicle: { ...newVehicle(kind, [x, z], 0), id: `police-${x}` }, state: 'chase', suspectId: 'me' });
  const police = { units: [mk('police', 3, 12), mk('truck', -3, 8)], graph: { nodes: [] } };
  t.assign(police, [{ id: 'me', x: 0, z: 0, heading: 0, speed: 20, inVehicle: true, stars: 3 }], 0.1);
  assert.equal(police.units[0].role, 'pit');
  assert.notEqual(police.units[1].role, 'pit');
  const slow = { units: [mk('police', 3, 12)], graph: { nodes: [] } };
  t.assign(slow, [{ id: 'me', x: 0, z: 0, heading: 0, speed: 2, inVehicle: true, stars: 3 }], 0.1);
  assert.equal(slow.units[0].role, 'box', 'a crawling suspect is boxed in');
  const u = { id: 'police-9', vehicle: newVehicle('police', [3, 8], 0), role: 'pit', state: 'chase' };
  const out = t.steer(u, { id: 'me', x: 0, z: 0, heading: 0, speed: 40, inVehicle: true, stars: 3 }, {}, { dt: 0.1, visible: true });
  assert.ok(!u.pit, 'too fast for a PIT');
  assert.ok(out, 'still follows');
});

test('one unit that can beat the suspect there blocks the junction ahead', () => {
  const t = new PursuitTactics({ starsOf: () => 3 });
  const unit = (id, x, z) => ({ id, vehicle: { ...newVehicle('police', [x, z], 0), id }, state: 'chase', suspectId: 'me', cap: 31 });
  const police = { units: [unit('police-1', 0, 20), unit('police-2', 40, -120)], graph: { nodes: [{ x: 0, z: -100 }, { x: 0, z: -400 }] } };
  t.assign(police, [{ id: 'me', x: 0, z: 0, heading: 0, speed: 15, inVehicle: true, stars: 3 }], 0.1);
  assert.equal(police.units[1].role, 'block');
  assert.deepEqual(police.units[1].blockAt, [0, -100]);
  assert.ok(t.take().some((e) => e.type === 'block'));
});

test('tactics never drive through a person on foot', () => {
  const t = new PursuitTactics({ starsOf: () => 4 });
  const u = { id: 'police-1', vehicle: { ...newVehicle('police', [0, 20], 0), speed: 15 }, role: 'follow', state: 'chase' };
  const s = { id: 'me', x: 0, z: 0, heading: 0, speed: 15, inVehicle: true, stars: 4 };
  const out = t.steer(u, s, {}, { dt: 0.1, visible: true, bodies: [{ x: 0, z: 12, r: 0.35 }] });
  assert.equal(out.throttle, 0);
  assert.equal(out.brake, 1);
});

test('driveToward steers toward the target and holds speed', () => {
  const v = { x: 0, z: 0, heading: 0, speed: 10 };
  assert.ok(driveToward(v, 10, -20, 10).steer > 0, 'a target to the right steers right');
  assert.ok(driveToward(v, -10, -20, 10).steer < 0);
  assert.ok(driveToward(v, 0, -50, 20).throttle > 0.5);
  assert.ok(driveToward(v, 0, -50, 2).brake > 0.5);
});

// ---------- roadblocks, spikes, flats, helicopter ----------

const course = {
  roads: [
    { id: 1, name: 'North Washington Street', kind: 'primary', lanes: 4, pts: [[0, 400], [0, -400]] },
    { id: 2, name: 'Ramp to Brookfield', kind: 'trunk_link', lanes: 1, oneway: true, pts: [[200, 0], [260, -60], [300, -140]] },
    { id: 3, name: 'Webster Street', kind: 'residential', pts: [[-100, -50], [100, -50]] },
  ],
  drivableBridges: [{ road: 1, a: [0, -150], b: [0, -230] }],
};

test('chokepoints are the real bridges and ramps; the one ahead gets the roadblock', () => {
  const chokes = chokepoints(course);
  assert.equal(chokes.filter((c) => c.kind === 'bridge').length, 1);
  assert.equal(chokes.filter((c) => c.kind === 'ramp').length, 1);
  assert.equal(chokes[0].name, 'the North Washington bridge', 'radio form of the street name');
  const ahead = chokeAhead(chokes, { x: 0, z: 100, heading: 0, speed: 25 });
  assert.equal(ahead?.kind, 'bridge');
  assert.equal(chokeAhead(chokes, { x: 0, z: 100, heading: Math.PI, speed: 25 }), null, 'nothing behind');
  assert.equal(chokeAhead(chokes, { x: 0, z: 100, heading: 0, speed: 25 }, new Set([1])), null, 'already blocked');
});

test('a roadblock lays cars across the near end of the bridge with spikes on the approach', () => {
  const [bridge] = chokepoints(course);
  const plan = layoutRoadblock(bridge, { x: 0, z: 100 });
  assert.ok(plan.z < -150 && plan.z > -190, `on the near end of the bridge: ${plan.z}`);
  assert.equal(plan.cars.length, 3, 'a four-lane road takes three cars');
  for (const car of plan.cars) assert.ok(Math.abs(Math.abs(wrap(car.heading)) - Math.PI / 2) < 0.6, 'cars sit across the road');
  assert.ok(plan.spikes.z > plan.z + 15, 'the strip lies on the suspect side');
  assert.ok(plan.spikes.length >= RESPONSE.spikeLength);
  // A car driving north over it crosses; one passing beside it does not.
  assert.ok(crossesStrip(plan.spikes, 0, plan.spikes.z + 2, 0, plan.spikes.z - 2));
  assert.ok(!crossesStrip(plan.spikes, 30, plan.spikes.z + 2, 30, plan.spikes.z - 2));
});

test('a spike strip punctures each tyre that rolls over it and the car slows on its rims', () => {
  // A strip across the road at z = 150; one car drives north over it, one passes beside it.
  const strip = { x: 0, z: 150, heading: Math.PI / 2, length: 7 };
  const run = (x, seconds) => {
    const car = newVehicle('car', [x, 180], 0, { id: 'c' + x });
    car.speed = 25;
    const wheels = [[0, 0], [0, 0], [0, 0], [0, 0]];
    let tyres = 0;
    for (let i = 0; i < seconds * 60; i++) {
      vehicleStep(car, { throttle: 1, brake: 0, steer: 0 }, world, 1 / 60);
      tyres += spikeTyres(car, [strip], wheels, puncture, wheelPoint);
    }
    return { car, tyres };
  };
  const spiked = run(0, 8), beside = run(12, 8);
  assert.equal(spiked.tyres, 4, 'both axles cross: all four tyres');
  assert.deepEqual(spiked.car.punctured, [true, true, true, true]);
  assert.equal(beside.tyres, 0);
  assert.equal(beside.car.punctured, undefined);
  assert.ok(spiked.car.onRim > 0, 'down to the rims after a few seconds');
  assert.ok(Math.abs(spiked.car.speed) < Math.abs(beside.car.speed) - 3, `slower on flats: ${spiked.car.speed} vs ${beside.car.speed}`);
  // A tyre already down is not counted again on a second strip.
  const again = [[0, 0], [0, 0], [0, 0], [0, 0]];
  spiked.car.x = 0;
  spiked.car.z = strip.z + 3;
  spiked.car.heading = 0;
  spikeTyres(spiked.car, [strip], again, puncture, wheelPoint);
  spiked.car.z = strip.z - 3;
  assert.equal(spikeTyres(spiked.car, [strip], again, puncture, wheelPoint), 0);
  // New tyres: the same crossing takes all four again.
  repairTyres(spiked.car);
  const fresh = [[0, 0], [0, 0], [0, 0], [0, 0]];
  spiked.car.z = strip.z + 3;
  assert.equal(spikeTyres(spiked.car, [strip], fresh, puncture, wheelPoint), 0, 'the first frame only finds the wheels');
  spiked.car.z = strip.z - 3;
  assert.equal(spikeTyres(spiked.car, [strip], fresh, puncture, wheelPoint), 4);
});

test('the helicopter flies in, orbits and holds its light on a suspect in the open', () => {
  const h = new Helicopter(-HELI.arrive, 0, 0);
  const target = { x: 0, z: 0, vx: 0, vz: 0, known: true };
  for (let i = 0; i < 30 * 30 && !h.sees; i++) h.step(1 / 30, target, () => 0);
  assert.ok(h.sees, 'the light found the suspect');
  assert.ok(Math.abs(h.y - HELI.altitude) < 15);
  assert.ok(Math.hypot(h.x, h.z) < 120);
  // Under a roof the light loses them.
  for (let i = 0; i < 60; i++) h.step(1 / 30, target, () => 0, () => true);
  assert.ok(!h.sees);
});

test('street names and radio chatter use generic callsigns and the real streets', () => {
  const places = new Places(course);
  assert.equal(places.street(3, 0), 'North Washington Street');
  assert.equal(places.place(1, -44), 'North Washington Street near Webster Street');
  assert.equal(callsign('police-3'), callsign('police-3'), 'stable');
  assert.match(callsign('police-100004'), /^County \d+$/);
  assert.match(callsign('police-200004'), /^Trooper \d+$/);
  assert.match(callsign('police-300004'), /^Tactical \d+$/);
  assert.equal(compass(0), 'northbound');
  assert.equal(compass(Math.PI / 2), 'eastbound');
  assert.equal(describeVehicle('car', 0x9c2220), 'a red sedan');
  const sc = new Scanner({ rng: () => 0 });
  sc.say('respond', { unit: 'police-1' });
  sc.say('officerDown', { unit: 'police-2', place: 'Webster Street' });
  const first = sc.step(0.1);
  assert.match(first.text, /officer down/i, 'urgent traffic first');
  assert.equal(sc.step(0.1), null, 'one voice at a time');
  assert.equal(sc.say('respond', {}), null, 'no repeats straight away');
  let second = null;
  for (let i = 0; i < 100 && !second; i++) second = sc.step(0.1);
  assert.match(second.text, /Unit \d+/);
});

test('shaking a wanted level alive awards escape cash, HUD notice, and an adrenaline breather', async () => {
  const notices = [];
  const healed = [];
  let cash = 100;
  const chase = Object.assign(Object.create(PoliceChase.prototype), {
    roam: {
      adrenalineHeal: (amt) => healed.push(amt),
      wallet: {
        get cash() { return cash; },
        awardCash: async (bonus) => { cash += bonus; return bonus; },
      },
      hud: {
        setCash: () => {},
        showNotice: (msg) => notices.push(msg),
      },
    },
  });
  chase._rewardEscape(3);
  await Promise.resolve();
  assert.equal(cash, 100 + CHASE.evadeBonus[3]);
  assert.deepEqual(healed, [12]);
  assert.deepEqual(notices, [`Escaped 3★ +$${CHASE.evadeBonus[3]}`]);
});

test('a roadblock goes up out of the suspect\'s view when there is a choice', () => {
  const chokes = [
    { kind: 'ramp', road: 1, x: 0, z: -200, heading: 0, name: 'near' },
    { kind: 'ramp', road: 2, x: 30, z: -420, heading: 0, name: 'far' },
  ];
  const s = { x: 0, z: 0, heading: 0, speed: 25 };
  assert.equal(chokeAhead(chokes, s)?.name, 'near', 'nearest by default');
  assert.equal(chokeAhead(chokes, s, null, () => true)?.name, 'far', 'the near one is in plain view');
  assert.equal(chokeAhead(chokes, s, null, (x, z) => z < -300)?.name, 'near', 'hidden near one still wins');
  assert.equal(chokeAhead([chokes[0]], s, null, () => true)?.name, 'near', 'in view only as a last resort');
});
