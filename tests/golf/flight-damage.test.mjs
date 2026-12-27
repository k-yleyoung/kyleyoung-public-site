// Knocks on a hand-flown aircraft (flight-damage.js): what breaks shows and is felt, and it can still be brought down.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLEET } from '../../public/golf/js/airshow-fleet.js';
import { PART, PARTS } from '../../public/golf/js/aircraft-geo.js';
import { Rig } from '../../public/golf/js/aircraft-motion.js';
import { arrival, hurtNote, isHurt, lostParts, soundAirframe, strike, wear } from '../../public/golf/js/flight-damage.js';
import { airStep, flightStick, knock } from '../../public/golf/js/flight-model.js';
import { brushWith } from '../../public/golf/js/airport-ground-crash.js';
import { groundRoll } from '../../public/golf/js/airport-ground-roll.js';
import { RiverAir } from '../../public/golf/js/river-air.js';
import { SURFACE } from '../../public/golf/js/config.js';

const LEVEL = 230, groundAt = () => LEVEL, DT = 1 / 60, sky = FLEET[0];
const up = (spec, extra = {}) => ({ spec, manual: true, phase: 'cruise', x: 0, z: 0, heading: 0, bank: 0, pitch: 0.05, climb: 0, speed: spec.speed, altitude: 300, y: LEVEL + 300, power: 0.75, elapsed: 0, hurt: soundAirframe(), ...extra });
const run = (f, seconds, input = {}, full = false, each = null) => { for (let t = 0; t < seconds; t += DT) { airStep(f, DT, flightStick(input, { full }), { full, groundAt, hurt: f.hurt }); if (each?.(f, t) === false) break; } return f; };

test('an engine that took a blow runs rough, loses oil and stops about half a minute later, once', () => {
  const h = soundAirframe();
  assert.equal(isHurt(h), false);
  assert.match(strike(h, 'nose', 0.35), /Losing oil/);
  let t = 0, said = [];
  for (; t < 60; t += DT) { const line = wear(h, DT); if (line) said.push([t, line]); }
  assert.equal(said.length, 1);
  assert.ok(said[0][0] > 20 && said[0][0] < 40, `${said[0][0].toFixed(0)} s`);
  assert.equal(h.engine, 0);
  assert.equal(hurtNote(h), 'Engine out');
  const fine = soundAirframe();
  strike(fine, 'nose', 0.1);
  for (t = 0; t < 60; t += DT) assert.equal(wear(fine, DT), null, 'a small knock is only a knock');
});

test('with the engine out every type glides on and can be put down gently, simple flying or full control', () => {
  for (const spec of FLEET) {
    const dead = { ...soundAirframe(), engine: 0, out: true };
    const f = up(spec, { hurt: dead });
    let sink = 0;
    run(f, 200, {}, false, (g) => { if (g.altitude > 0) { sink = g.climb; return true; } return false; });
    assert.equal(f.altitude, 0, `${spec.id} comes down`);
    assert.ok(sink > -5 && Math.abs(f.bank) < 0.1, `${spec.id} hands off at ${sink.toFixed(1)} m/s`);
    assert.ok(Math.hypot(f.x, f.z) > 1200, `${spec.id} glides ${Math.hypot(f.x, f.z).toFixed(0)} m from 300 m`);
  }
});

test('a damaged wing drags to its side, less than the stick can hold; both sides of the sky stay reachable', () => {
  for (const spec of FLEET) {
    const h = soundAirframe();
    assert.match(strike(h, 'left', 0.5), /pulls to the left/);
    const f = run(up(spec, { hurt: h }), 3, {}, true);
    assert.ok(f.bank < -0.12, `${spec.id} falls to the left by itself: ${f.bank.toFixed(2)}`);
    const g = run(up(spec, { hurt: h }), 6, { strafe: 1 }, false);
    assert.ok(g.bank > 0.3, `${spec.id} still banks right: ${g.bank.toFixed(2)}`);
    const level = run(up(spec, { hurt: h }), 20, {}, false);
    assert.ok(Math.abs(level.bank) < 0.35 && level.altitude > 200, `${spec.id} simple flying holds it: bank ${level.bank.toFixed(2)}, ${level.altitude.toFixed(0)} m`);
  }
});

test('what is broken is gone from the picture, and nothing else', () => {
  const rig = new Rig(sky, { uParts: { value: new Float32Array(PARTS * 12) } }, Array.from({ length: PARTS }, () => ({ at: [0, 1, 0], axis: [1, 0, 0] })));
  rig.m[PART.BODY * 12] = 1; // the body itself never moves
  const shown = (p) => rig.m[p * 12] !== 0 || rig.m[p * 12 + 5] !== 0;
  rig.write();
  assert.ok(shown(PART.AIL_L) && shown(PART.LEG_N));
  const h = soundAirframe();
  strike(h, 'left', 0.4);
  strike(h, 'gear', 1);
  lostParts(h, rig.lost);
  rig.dirty = true;
  rig.write();
  assert.ok(!shown(PART.AIL_L) && !shown(PART.LEG_N) && shown(PART.AIL_R) && shown(PART.BODY));
  assert.equal(hurtNote(h), 'Left wing damaged, no landing gear');
});

test('landings from a kiss to a wreck, and a slide on the belly', () => {
  assert.equal(arrival(0.5).name, 'Greased it');
  assert.equal(arrival(1.5).gear, 0);
  assert.ok(arrival(4.2).gear > 0 && arrival(4.2).gear < 0.5 && arrival(4.2).bounce > 0);
  assert.equal(arrival(5.8).gear, 1);
  assert.ok(arrival(4.5, true).gear > arrival(4.5).gear, 'a field is harder on it than the runway');
  const h = soundAirframe();
  strike(h, 'gear', 1);
  const f = up(sky, { phase: 'ground', speed: 35, altitude: 0, y: null, hurt: h });
  let t = 0;
  for (; t < 30 && f.speed > 0; t += DT) groundRoll(f, sky, DT, { lift: 1, boost: true });
  assert.ok(f.speed === 0 && t < 9, `slides ${t.toFixed(1)} s`);
  assert.equal(f.phase, 'ground', 'it does not fly again');
});

const wood = (trees) => ({ trees: new Float32Array(trees.flat()), treesNear: () => trees.map((_, i) => i), terrainHeightAt: groundAt, course: {}, bridgeSolidAt: () => false });
test('low flying: the top of a tree costs a part, its middle the aircraft; a wingtip on the ground, a bridge, a water tower', () => {
  const tree = wood([[0, -6, 12, 4, 0]]); // 12 m tall right ahead
  const at = (h, extra = {}) => up(sky, { altitude: h, y: LEVEL + h, z: -3, ...extra });
  assert.equal(brushWith(at(14), sky, tree, groundAt), null, 'over it');
  const top = brushWith(at(10.6), sky, tree, groundAt);
  assert.ok(top.part === 'nose' && top.amount < 0.6 && top.tree === 0, JSON.stringify(top));
  assert.equal(brushWith(at(10.6), sky, tree, groundAt, 0), null, 'the same tree only once');
  assert.equal(brushWith(at(4), sky, tree, groundAt).crash.kind, 'tree');
  const side = brushWith(at(8, { x: -6 }), sky, tree, groundAt);
  assert.equal(side.part, 'right');
  assert.equal(brushWith(at(8, { x: 6 }), sky, tree, groundAt).part, 'left');
  const open = wood([]);
  assert.equal(brushWith(at(1), sky, open, groundAt), null);
  assert.equal(brushWith(at(1, { bank: 0.6 }), sky, open, groundAt).part, 'right');
  assert.equal(brushWith(at(1, { bank: -1.1 }), sky, open, groundAt).crash.kind, 'ground');
  assert.equal(brushWith(at(6), sky, { ...open, bridgeSolidAt: (x, y) => y > LEVEL + 7 }, groundAt).crash.kind, 'bridge');
  assert.equal(brushWith(at(4), sky, { ...open, bridgeSolidAt: (x, y) => y > LEVEL + 9 }, groundAt), null, 'under it is free');
  const towers = { ...open, course: { waterTowers: [{ center: [0, 0], datum: LEVEL }] } };
  assert.equal(brushWith(at(42), sky, towers, groundAt).crash.kind, 'tower');
  assert.equal(brushWith(at(56), sky, towers, groundAt), null);
});

/** RiverAir in the air with a plain world, no picture. */
function flying(extra = {}, world = {}) {
  const air = Object.create(RiverAir.prototype), said = [], f = up(sky, { altitude: 20, y: LEVEL + 20, ...extra });
  Object.assign(air, { active: true, spec: sky, state: f, wheels: LEVEL + 20, ground: groundAt, bird: { rig: { lost: new Set() } }, display: { radio: (t) => said.push(t) },
    r: { time: 0, comfort: { flight: 'full', look: '1', vertical: 'normal' }, hud: { overlayOpen: false }, socialOpen: false, player: { mode: 'foot' }, input: { keys: new Set() },
      world: { ...wood([]), heightAt: groundAt, buildingAt: () => null, roofHeightAt: groundAt, inBounds: () => true, surfaceAt: () => SURFACE.ROUGH, ...world }, systems: { authority: 'host', update() {} }, systemsContext: () => ({}) } });
  let crash = null;
  air.crash = (hit) => { crash = hit; air.active = false; };
  return { air, f, said, crash: () => crash };
}

test('in the game: a clipped tree is felt and told, a hard landing bounces in full control, a very hard one folds the legs', () => {
  const a = flying({ altitude: 10.6, y: LEVEL + 10.6, z: -3 }, wood([[0, -6, 12, 4, 0]]));
  const speed = a.f.speed;
  a.air.step(DT, { forward: 0 });
  assert.equal(a.crash(), null);
  assert.ok(a.f.hurt.engine < 1 && a.f.hurt.jolt > 0 && a.f.speed < speed - 2, JSON.stringify(a.f.hurt));
  assert.ok(a.said.length > 0, 'and it is said');
  const land = (climb) => { const b = flying({ altitude: 0.02, y: LEVEL + 0.02, climb, speed: 32, pitch: 0.02 }); b.air.step(DT, { forward: 0 }); return b; };
  const soft = land(-1);
  assert.deepEqual([soft.f.phase, soft.f.hurt.gear, soft.crash()], ['ground', 1, null]);
  assert.match(soft.f.arrived, /Greased|Smooth/);
  const hard = land(-3.6);
  assert.equal(hard.f.phase, 'cruise', 'back in the air');
  assert.ok(hard.f.climb > 0.5 && hard.f.hurt.gear < 1, JSON.stringify([hard.f.climb, hard.f.hurt.gear]));
  const heavy = land(-4.7);
  assert.equal(heavy.f.phase, 'ground');
  assert.ok(heavy.f.hurt.gear < 0.5 && heavy.crash() === null);
  assert.ok(heavy.air.bird.rig.lost.has(PART.LEG_N));
  assert.ok(land(-12).crash(), 'and falling out of the sky is still a crash');
});

test('a knock changes the way it flies, not where it is', () => {
  const f = up(sky);
  airStep(f, DT, flightStick({}), { groundAt });
  const { x, z, speed } = f;
  knock(f, { slow: 0.1, roll: 1 });
  assert.ok(f.x === x && f.z === z && Math.abs(f.speed - speed * 0.9) < 0.01);
  airStep(f, DT, flightStick({}, { full: true }), { full: true, groundAt });
  assert.ok(f.bank > 0.005, 'it rolls');
});
