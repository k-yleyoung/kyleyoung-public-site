// Police officers on foot (npc-officers.js): crews leave a stopped cruiser near a wanted suspect,
// cover, flank, arrest or chase by wanted level, and climb back in when the car moves on.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { CREW, PoliceCrews } from '../../public/golf/js/npc-officers.js';

const world = {
  inBounds: () => true,
  heightAt: () => 240,
  surfaceAt: (x) => x > 40 ? SURFACE.BUILDING : SURFACE.ROAD,
};
const unit = (id, x, z, speed = 0, extra = {}) => ({
  id, state: 'chase', suspectId: 'me', vehicle: { x, y: 240, z, heading: 0, speed, health: 140 }, ...extra,
});
const suspect = (x, z, level = 2, extra = {}) => ({ id: 'me', x, z, level, inVehicle: false, speed: 0, ...extra });
function play(crews, units, suspects, seconds, from = crews.time ?? 0) {
  let list = [];
  for (let t = 0; t <= seconds + 1e-9; t += 0.05) list = crews.update(from + t, units, suspects);
  return list;
}

test('a cruiser that stops near a wanted suspect lets its crew out with pistols drawn', () => {
  const crews = new PoliceCrews(world);
  const units = [unit('u1', 0, 0)];
  assert.equal(crews.update(0, units, [suspect(0, -12)]).length, 0, 'nobody is out the instant the car stops');
  const out = play(crews, units, [suspect(0, -12)], 3);
  assert.equal(out.length, 2);
  for (const o of out) {
    assert.equal(o.uniform, true);
    assert.equal(o.weapon, 'pistol');
    assert.match(o.id, /^officer:u1:[01]$/);
    assert.ok(Math.hypot(o.x, o.z) > 1, 'stepped out clear of the car body');
  }
  const driver = out.find((o) => o.seat === 0);
  assert.equal(driver.role, 'arrest', 'level 2, suspect standing still: the driver walks up');
  assert.equal(out.find((o) => o.seat === 1).role, 'flank');
  play(crews, units, [suspect(0, -12)], 10);
  assert.ok(Math.abs(Math.hypot(driver.x, driver.z + 12) - CREW.arrestGap) < 0.2, 'stops at arm\'s length');
  const facing = Math.atan2(0 - driver.x, driver.z + 12);
  assert.ok(Math.abs(Math.atan2(Math.sin(driver.heading - facing), Math.cos(driver.heading - facing))) < 0.1, 'facing the suspect');
});

test('no response without a wanted, reachable suspect, or while the car is moving', () => {
  const crews = new PoliceCrews(world);
  assert.equal(play(crews, [unit('u1', 0, 0)], [suspect(0, -12, 0)], 3).length, 0, 'not wanted');
  assert.equal(play(crews, [unit('u1', 0, 0)], [suspect(0, -12, 2, { indoors: true })], 3).length, 0, 'indoors');
  assert.equal(play(crews, [unit('u1', 0, 0)], [suspect(0, -80)], 3).length, 0, 'too far');
  assert.equal(play(crews, [unit('u1', 0, 0, 9)], [suspect(0, -12)], 3).length, 0, 'still driving');
  assert.equal(play(crews, [unit('u1', 0, 0)], [suspect(0, -12, 2, { inVehicle: true, speed: 15 })], 3).length, 0,
    'the suspect is fleeing by car');
  assert.equal(play(crews, [unit('u1', 0, 0, 0, { state: 'leave' })], [suspect(0, -12)], 3).length, 0, 'giving up');
});

test('wanted level 3: drivers kneel in cover behind the door, partners flank wider', () => {
  const crews = new PoliceCrews(world);
  const units = [unit('u1', 0, 0)];
  const out = play(crews, units, [suspect(0, -14, 3)], 5);
  const driver = out.find((o) => o.seat === 0);
  const partner = out.find((o) => o.seat === 1);
  assert.equal(driver.role, 'cover');
  assert.equal(driver.anim, 'kneel');
  assert.ok(Math.abs(driver.x) < 2 && Math.abs(driver.z) < 2, 'behind the door, not in the open');
  assert.ok(driver.pitch > 0, 'aims up at a standing suspect from one knee');
  assert.equal(partner.role, 'flank');
  const r = Math.hypot(partner.x, partner.z + 14);
  assert.ok(Math.abs(r - CREW.flank * 1.4) < 1.2, `flanks at ${r.toFixed(1)} m`);
});

test('a suspect running on foot is chased; at level 1 the pistol stays holstered', () => {
  const crews = new PoliceCrews(world);
  const units = [unit('u1', 0, 0)];
  play(crews, units, [suspect(0, -12, 1)], 2);
  let s = suspect(0, -12, 1, { speed: 4 });
  let out = [];
  for (let t = 0; t < 4; t += 0.05) {
    s = { ...s, z: s.z - 4 * 0.05 };
    out = crews.update(2.05 + t, units, [s]);
  }
  for (const o of out) {
    assert.equal(o.role, 'chase');
    assert.equal(o.weapon, null);
    assert.equal(o.anim, 'run');
  }
  const lead = Math.min(...out.map((o) => Math.hypot(o.x - s.x, o.z - s.z)));
  assert.ok(lead < 12, `keeps up (${lead.toFixed(1)} m behind)`);
});

test('two cruisers on one suspect: only the first crew makes the arrest, flankers spread out', () => {
  const crews = new PoliceCrews(world);
  const units = [unit('u1', -6, 0), unit('u2', 6, 0)];
  const out = play(crews, units, [suspect(0, -12)], 4);
  assert.equal(out.length, 4);
  assert.equal(out.filter((o) => o.role === 'arrest').length, 1);
  const flankers = out.filter((o) => o.role === 'flank');
  assert.equal(flankers.length, 2);
  assert.ok(Math.hypot(flankers[0].x - flankers[1].x, flankers[0].z - flankers[1].z) > 3, 'not on top of each other');
});

test('when the cruiser pulls away the crew runs back and climbs in', () => {
  const crews = new PoliceCrews(world);
  const units = [unit('u1', 0, 0)];
  play(crews, units, [suspect(0, -12)], 3);
  const gone = { ...suspect(0, -12), level: 0 };
  let out = play(crews, units, [gone], 0.2);
  assert.ok(out.every((o) => o.state === 'return' || o.state === 'enter'));
  out = play(crews, units, [gone], 8);
  assert.equal(out.length, 0, 'everyone back inside');
  // A car that drives off leaves nobody standing in the road.
  play(crews, units, [suspect(0, -12)], 3);
  units[0].vehicle.speed = 12;
  assert.equal(play(crews, units, [suspect(0, -12)], 0.3).length, 0);
});

test('an officer the cruiser leaves behind is not put back in their seat in plain view', () => {
  const crews = new PoliceCrews(world);
  let watched = true;
  crews.seen = () => watched;
  const units = [unit('u1', 0, 0)];
  // Out and chasing a runner up the road, well away from the car.
  play(crews, units, [suspect(0, -12)], 3);
  const runner = suspect(0, -12, 1, { speed: 4 });
  for (let t = 0; t < 4; t++) { runner.z -= 4; play(crews, units, [runner], 1); }
  const far = crews.officers.filter((o) => Math.hypot(o.x, o.z) > CREW.board + 2);
  assert.ok(far.length > 0, 'someone is out of reach of the car');
  // The car drives off while the player is looking: they stay out and run after it.
  units[0].vehicle.speed = 9;
  const before = far.map((o) => [o.x, o.z]);
  let out = play(crews, units, [{ ...runner, level: 0 }], 1);
  for (const o of far) assert.ok(out.includes(o) && o.state !== 'seated', 'still out where the player can see');
  far.forEach((o, i) => assert.ok(Math.hypot(o.x - before[i][0], o.z - before[i][1]) < 7, 'no jump'));
  // The player looks away: now they are back in.
  watched = false;
  out = play(crews, units, [{ ...runner, level: 0 }], 0.2);
  assert.equal(out.length, 0);
  assert.ok(far.every((o) => o.state === 'seated'));
});

test('officers keep out of buildings and off the cruiser body', () => {
  const crews = new PoliceCrews(world);
  const units = [unit('u1', 36, 0)];
  const out = play(crews, units, [suspect(44, -6)], 6);
  for (const o of out) assert.ok(o.x <= 40, `officer ${o.seat} at x ${o.x.toFixed(2)}`);
  for (const o of out) {
    const inside = Math.abs(o.x - 36) < crews.halfWidth && Math.abs(o.z) < crews.half;
    assert.ok(!inside);
  }
});

test('the same inputs give the same officers (every client derives the crews itself)', () => {
  const a = new PoliceCrews(world), b = new PoliceCrews(world);
  const run = (crews) => play(crews, [unit('u1', 0, 0), unit('u9', 9, 3)], [suspect(2, -12, 2)], 5)
    .map((o) => [o.id, o.x.toFixed(4), o.z.toFixed(4), o.heading.toFixed(4), o.anim, o.look.join()]);
  assert.deepEqual(run(a), run(b));
  const crews = new PoliceCrews(world);
  const out = play(crews, [unit('u1', 0, 0)], [suspect(0, -12)], 3);
  assert.notDeepEqual(out[0].look, undefined);
  assert.equal(out[0].look.length, 4);
});

// --- Officers as participants (police agent, 12 Dec 2026) -------------------------------------

test('crew size and weapons follow the unit type', () => {
  const crews = new PoliceCrews(world);
  const units = [unit('police-300001', 0, 0), unit('police-100002', 30, 0), unit('police-200003', -30, 0)];
  const out = play(crews, units, [suspect(0, -12, 3)], 4);
  const of = (u) => out.filter((o) => o.id.startsWith(`officer:${u}:`));
  assert.equal(of('police-300001').length, 4, 'a tactical unit carries four');
  assert.ok(of('police-300001').every((o) => o.gun === 'rifle'));
  assert.equal(of('police-100002').length, 2);
  assert.ok(of('police-100002').some((o) => o.gun === 'shotgun'));
  assert.equal(of('police-200003').length, 1, 'a trooper rides alone');
});

test('officers can be shot down, stay where they fell, and fire only when allowed', () => {
  const crews = new PoliceCrews(world);
  const units = [unit('u1', 0, 0)];
  let out = play(crews, units, [suspect(0, -14, 3)], 4);
  assert.ok(out.length === 2);
  assert.ok(out.every((o) => !o.canShoot), 'not without leave to fire');
  crews.shootAt = (s) => s.level >= 3;
  out = play(crews, units, [suspect(0, -14, 3)], 1);
  assert.ok(out.some((o) => o.canShoot), 'drawn and allowed');
  const target = out[0];
  const first = crews.hit(target.id, 40, { from: [0, -14] });
  assert.equal(first.down, false);
  assert.ok(target.stagger > 0, 'a hit staggers');
  const second = crews.hit(target.id, 80, { from: [0, -14] });
  assert.equal(second.down, true);
  assert.equal(crews.hit(target.id, 10).killed, false, 'already down: no second kill');
  out = play(crews, units, [suspect(0, -14, 3)], 1);
  const fallen = out.find((o) => o.id === target.id);
  assert.ok(fallen?.down, 'still drawn where they fell, on the ground');
  assert.equal(fallen.canShoot, false);
  // The unit leaves: the downed officer stays.
  out = play(crews, [], [], 1);
  assert.ok(out.some((o) => o.id === target.id && o.down));
  assert.equal(crews.hit('officer:nobody:0', 50), null);
});

test('on a call for service the crew gets out and checks round the scene: no arrest, no firing', () => {
  const crews = new PoliceCrews(world);
  crews.shootAt = () => true;
  const scene = { id: 'call:1', x: 0, z: -14, call: true, urgent: true, level: 1, inVehicle: false, speed: 0 };
  crews.sceneOf = (u) => (u.suspectId === 'call:1' ? scene : null);
  const units = [unit('police-400003', 0, 0, 0, { suspectId: 'call:1' })];
  const out = play(crews, units, [], 12);
  assert.equal(out.length, 2, 'both officers out');
  for (const o of out) {
    assert.equal(o.dept, 'city', 'a city SUV crew');
    assert.equal(o.role, 'check');
    assert.equal(o.canShoot, false);
    assert.equal(o.kneel, false);
    assert.equal(o.reach, Infinity, 'nobody to cuff');
    assert.ok(Math.hypot(o.x - scene.x, o.z - scene.z) < 14, 'walking round the scene');
  }
  assert.ok(out.every((o) => o.drawn), 'shots heard: weapons at the ready');
  scene.urgent = false;
  assert.ok(play(crews, units, [], 1).every((o) => !o.drawn), 'a routine call: holstered');
});
