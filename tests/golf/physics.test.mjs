import test from 'node:test';
import assert from 'node:assert/strict';
import { BallSim, BALL, CUP_RADIUS, simulateShot, flatWorld as planeWorld } from '../../public/golf/js/physics.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { makeWorld } from './helpers.mjs';
import { flatWorld, shot, seededRng, flatDist } from './physics-helpers.mjs';

const GROUND = 10;
const start = (x, z) => [x, GROUND + BALL.radius, z];
const noWind = { wind: [0, 0], rng: seededRng(7) };

function hit(world, from, launch, opts, env = noWind) {
  return simulateShot(world, env, { pos: from, ...launch }, opts);
}

const within = (value, target, frac, what) =>
  assert.ok(Math.abs(value - target) <= target * frac, `${what}: ${value.toFixed(1)} m is not within ${frac * 100}% of ${target} m`);

const DRIVER = shot(74.7, 10.9, 2686);
const IRON7 = shot(53.6, 16.3, 7097);
const WEDGE = shot(45.6, 24.2, 9304);

test('driver carries 251 m (TrackMan tour average) with a plausible peak height', () => {
  const from = start(0, 190);
  const r = hit(flatWorld(), from, DRIVER);
  within(flatDist(r.carry, from), 251, 0.04, 'driver carry');
  assert.ok(r.apex > 25 && r.apex < 40, `driver apex ${r.apex}`);
});

test('7-iron carries 157 m', () => {
  const from = start(0, 190);
  const r = hit(flatWorld(), from, IRON7);
  within(flatDist(r.carry, from), 157, 0.04, '7-iron carry');
  assert.ok(r.apex > 22 && r.apex < 38, `7-iron apex ${r.apex}`);
});

test('pitching wedge carries 124 m', () => {
  const from = start(0, 190);
  const r = hit(flatWorld(), from, WEDGE);
  within(flatDist(r.carry, from), 124, 0.04, 'wedge carry');
  assert.ok(r.apex > 22 && r.apex < 38, `wedge apex ${r.apex}`);
});

test('a 10 m/s headwind costs the driver more than 12%, and a tailwind gains less than that', () => {
  const from = start(0, 190);
  const calm = flatDist(hit(flatWorld(), from, DRIVER).carry, from);
  const head = flatDist(hit(flatWorld(), from, DRIVER, {}, { wind: [0, 10], rng: Math.random }).carry, from);
  const tail = flatDist(hit(flatWorld(), from, DRIVER, {}, { wind: [0, -10], rng: Math.random }).carry, from);
  assert.ok(head < calm * 0.88, `headwind ${head} vs calm ${calm}`);
  assert.ok(tail > calm, `tailwind ${tail} vs calm ${calm}`);
  assert.ok(tail - calm < calm - head, `tail gain ${tail - calm} vs head loss ${calm - head}`);
});

test('side spin curves the ball towards the side the front of the ball turns', () => {
  const from = start(0, 190);
  const base = shot(53.6, 16.3, 7097);
  // Ball flying north. Spin about -Y turns its front east, so it curves east (+X); +Y curves it west.
  const fade = { vel: base.vel, spin: [base.spin[0], -150, 0] };
  const draw = { vel: base.vel, spin: [base.spin[0], 150, 0] };
  const right = hit(flatWorld(), from, fade);
  const left = hit(flatWorld(), from, draw);
  assert.ok(right.carry[0] > 5, `fade finished at x=${right.carry[0]}`);
  assert.ok(left.carry[0] < -5, `draw finished at x=${left.carry[0]}`);
});

test('a ball rolled at 1.83 m/s on a flat green stops after 2.7 to 3.4 m (stimp 9-11)', () => {
  const from = start(0, 0);
  const r = hit(flatWorld(SURFACE.GREEN), from, { vel: [0, 0, -1.83], spin: [0, 0, 0] });
  const d = flatDist(r.rest, from);
  assert.ok(d >= 2.7 && d <= 3.4, `rolled ${d} m`);
  assert.equal(r.result, 'ok');
});

test('a putt across a 3% side slope finishes downhill of its start line', () => {
  const world = makeWorld({ height: (x) => 30 + 0.03 * x, paint: () => SURFACE.GREEN }); // rises to the east
  const from = [0, world.heightAt(0, 0) + BALL.radius, 0];
  const r = hit(world, from, { vel: [0, 0, -2.5], spin: [0, 0, 0] });
  assert.ok(r.rest[0] < -0.1, `finished at x=${r.rest[0]}`);
  assert.ok(r.rest[2] < -2, 'it still travelled forwards');
});

test('a ball comes to rest on steep rough and on a moderate fairway slope', () => {
  const steep = makeWorld({ height: (x) => 40 + 0.28 * x, paint: () => SURFACE.ROUGH });
  const r1 = hit(steep, [0, steep.heightAt(0, 0) + BALL.radius, 0], { vel: [0, 0, -3], spin: [0, 0, 0] }, { maxTime: 60 });
  assert.ok(r1.time < 30, `rough slope took ${r1.time} s`);
  const mid = makeWorld({ height: (x) => 40 + 0.12 * x, paint: () => SURFACE.FAIRWAY });
  const r2 = hit(mid, [0, mid.heightAt(0, 0) + BALL.radius, 0], { vel: [0, 0, -3], spin: [0, 0, 0] }, { maxTime: 60 });
  assert.ok(r2.time < 30, `fairway slope took ${r2.time} s`);
});

test('a driver on a firm fairway rolls out 8 to 30 m', () => {
  const from = start(0, 190);
  const r = hit(flatWorld(), from, DRIVER);
  const roll = flatDist(r.rest, r.carry);
  assert.ok(roll > 8 && roll < 30, `roll-out ${roll} m`);
});

test('a wedge onto a green checks up within 6 m, the same shot onto a cart path runs on more than 15 m', () => {
  const from = start(0, 190);
  const green = hit(flatWorld(SURFACE.GREEN), from, WEDGE);
  const path = hit(flatWorld(SURFACE.PATH), from, WEDGE);
  assert.ok(flatDist(green.rest, green.carry) < 6, `green roll ${flatDist(green.rest, green.carry)}`);
  assert.ok(flatDist(path.rest, path.carry) > 15, `path roll ${flatDist(path.rest, path.carry)}`);
});

test('a shot into a pond ends in the water and records where it crossed the bank', () => {
  const world = makeWorld({ paint: (x, z) => (z < -50 ? SURFACE.WATER : SURFACE.FAIRWAY) });
  const from = start(0, 100);
  const r = hit(world, from, IRON7);
  assert.equal(r.result, 'water');
  assert.ok(r.waterEntry, 'waterEntry is set');
  assert.ok(Math.abs(r.waterEntry[1] + 50) < 3, `waterEntry ${r.waterEntry}`);
});

test('a ball rolling into a pond is in the water', () => {
  const world = makeWorld({ paint: (x, z) => (z < -3 ? SURFACE.WATER : SURFACE.FAIRWAY) });
  const r = hit(world, start(0, 0), { vel: [0, 0, -6], spin: [0, 0, 0] });
  assert.equal(r.result, 'water');
  assert.ok(Math.abs(r.waterEntry[1] + 3) < 1, `waterEntry ${r.waterEntry}`);
});

test('a ball stopping outside the boundary polygon is out of bounds; inside it is ok', () => {
  // The synthetic boundary is the square |x|, |z| <= 150; the world reaches 200.
  const out = hit(flatWorld(), start(0, 0), IRON7);
  assert.ok(out.rest[2] < -150 && out.rest[2] > -200, `rest ${out.rest}`);
  assert.equal(out.result, 'ob');
  const ok = hit(flatWorld(), start(0, 100), IRON7);
  assert.equal(ok.result, 'ok');
});

test('a shot leaving the modelled world is out of bounds within 60 s', () => {
  const r = hit(flatWorld(), start(0, -100), shot(90, 20, 3000));
  assert.equal(r.result, 'ob');
  assert.ok(r.time < 60);
  const sim = new BallSim(flatWorld(), noWind);
  sim.launch({ pos: start(150, 0), vel: [80, 5, 0], spin: [0, 0, 0] });
  let t = 0;
  while (sim.state !== 'rest' && t < 60) { sim.step(1 / 60); t += 1 / 60; }
  assert.equal(sim.result, 'ob');
});

test('simulateShot always stops by maxTime', () => {
  const r = hit(flatWorld(), start(0, 190), DRIVER, { maxTime: 2 });
  assert.ok(r.time <= 2 + 1e-9, `time ${r.time}`);
  assert.ok(r.rest.every(Number.isFinite));
});

test('step(2) after a stalled tab stays finite and above ground', () => {
  const world = makeWorld({ height: (x, z) => 20 + 3 * Math.sin(x / 15) * Math.cos(z / 20), paint: () => SURFACE.FAIRWAY });
  const sim = new BallSim(world, noWind);
  sim.launch({ pos: [0, world.heightAt(0, 120) + BALL.radius, 120], ...DRIVER });
  for (let i = 0; i < 80 && sim.state !== 'rest'; i++) {
    sim.step(2);
    assert.ok(sim.pos.every(Number.isFinite) && sim.vel.every(Number.isFinite), `non-finite at call ${i}`);
    assert.ok(sim.pos[1] >= world.heightAt(sim.pos[0], sim.pos[2]) - 1e-6, `below ground at call ${i}`);
  }
  assert.equal(sim.state, 'rest');
});

test('a ball hit straight at a tree trunk does not pass through it', () => {
  const trees = new Float32Array([0, -30, 12, 3, 0]);
  const world = flatWorld(SURFACE.FAIRWAY, { trees });
  const sim = new BallSim(world, noWind);
  sim.launch({ pos: start(0, 0), vel: [0, 6, -30], spin: [0, 0, 0] });
  let minZ = 0;
  for (let i = 0; i < 6000 && sim.state !== 'rest'; i++) {
    sim.step(1 / 120);
    minZ = Math.min(minZ, sim.pos[2]);
  }
  const trunk = 0.07 + 0.016 * 12;
  assert.ok(minZ > -30 + trunk - 0.01, `ball reached z=${minZ}`);
  assert.ok(sim.events.some((e) => e.type === 'tree'), 'tree event');
});

test('a ball through a tree crown is sometimes knocked down', () => {
  const from = start(0, 190);
  // Place the crown centre where the clean 7-iron flight is 8.7 m up.
  const clean = new BallSim(flatWorld(), noWind);
  clean.launch({ pos: from, ...IRON7 });
  while (clean.pos[1] - GROUND < 8.7) clean.step(1 / 240);
  const tz = clean.pos[2];
  const cleanCarry = flatDist(hit(flatWorld(), from, IRON7).carry, from);
  const world = flatWorld(SURFACE.FAIRWAY, { trees: new Float32Array([0, tz, 15, 4, 0]) });
  const rng = seededRng(42);
  let knocked = 0;
  const trials = 200;
  for (let i = 0; i < trials; i++) {
    const r = hit(world, from, IRON7, {}, { wind: [0, 0], rng });
    if (flatDist(r.carry, from) < cleanCarry / 2) knocked++;
  }
  const frac = knocked / trials;
  assert.ok(frac > 0.2 && frac < 0.95, `knocked down ${frac * 100}%`);
});

test('a ball flying into a building wall bounces off it', () => {
  const world = flatWorld(SURFACE.FAIRWAY, { key: 'b' , trees: new Float32Array(0) });
  world.course = { ...world.course, buildings: [{ poly: [[-20, -45], [20, -45], [20, -60], [-20, -60]], height: 5, ridge: 8, roof: 'gable' }] };
  const sim = new BallSim(world, noWind);
  sim.launch({ pos: start(0, 0), vel: [0, 6, -30], spin: [0, 0, 0] });
  let minZ = 0;
  for (let i = 0; i < 8000 && sim.state !== 'rest'; i++) { sim.step(1 / 120); minZ = Math.min(minZ, sim.pos[2]); }
  assert.ok(minZ > -45.01, `ball reached ${minZ}`);
  assert.ok(sim.events.some((e) => e.type === 'wall'));
});

function putt(cupX, speed) {
  const sim = new BallSim(flatWorld(SURFACE.GREEN), noWind);
  sim.setHole([cupX, -1]);
  sim.launch({ pos: start(0, 0), vel: [0, 0, -speed], spin: [0, 0, 0] });
  for (let i = 0; i < 20000 && sim.state !== 'rest'; i++) sim.step(1 / 60);
  return sim;
}

// 1.4 m/s is the pace that carries a 1 m putt to the hole with a little to spare on a stimp-10 green.
test('a 1 m putt at 1.4 m/s dead centre is holed', () => {
  const sim = putt(0, 1.4);
  assert.equal(sim.result, 'holed');
  assert.ok(sim.events.some((e) => e.type === 'cup'));
  assert.ok(Math.abs(sim.pos[0]) < 0.06 && Math.abs(sim.pos[2] + 1) < 0.06);
});

test('the same putt at 4 m/s lips out or runs over', () => {
  assert.notEqual(putt(0, 4).result, 'holed');
});

test('a slow putt missing the centre by 0.08 m stays out', () => {
  assert.notEqual(putt(0.08, 1.4).result, 'holed');
});

/** Roll a measured line through the vicinity of the cup at different display frame intervals. */
function rollPastLip({ x, z, speed }, dt) {
  const sim = new BallSim(flatWorld(SURFACE.GREEN), noWind);
  sim.setHole([0, 0]);
  sim.launch({ pos: start(x, z), vel: [0, 0, -speed] });
  let turn = 0;
  for (let elapsed = 0; elapsed < 10 && sim.state !== 'rest'; elapsed += dt) {
    sim.step(dt);
    if (sim.vel[0]) turn = Math.atan2(sim.vel[0], -sim.vel[2]);
  }
  return { result: sim.result, pos: sim.pos, turn };
}

test('a glancing lip-out is gentle and stays on the same line across frame intervals', () => {
  const line = { x: 0.0537, z: 0.2535, speed: 3 };
  const reference = rollPastLip(line, 1 / 60);
  assert.equal(reference.result, 'ok');
  assert.ok(reference.turn > 0.02 && reference.turn < 0.07, `lip turn ${reference.turn} rad`);
  for (const dt of [1 / 30, 1 / 144, 0.035]) {
    const after = rollPastLip(line, dt);
    assert.equal(after.result, 'ok');
    assert.ok(Math.abs(after.turn - reference.turn) < 1e-6);
    assert.ok(Math.hypot(after.pos[0] - reference.pos[0], after.pos[2] - reference.pos[2]) < 0.005);
  }
  const mirrored = rollPastLip({ ...line, x: -line.x }, 1 / 144);
  assert.ok(Math.abs(mirrored.turn + reference.turn) < 1e-6);
  assert.equal(rollPastLip({ ...line, x: CUP_RADIUS }, 1 / 144).turn, 0);
});

test('a nearly tangent slow putt stays out while a wider line still drops at a dying pace', () => {
  for (const dt of [1 / 60, 1 / 144]) {
    const graze = rollPastLip({ x: 0.053999, z: 0.0262, speed: 0.32 }, dt);
    assert.equal(graze.result, 'ok');
    assert.ok(graze.turn > 0 && graze.turn < 0.01);
    assert.equal(rollPastLip({ x: 0.03, z: 0.12, speed: 0.65 }, dt).result, 'holed');
  }
});

test('a rolling ball that goes airborne off a crest can clear the cup without a lip deflection', () => {
  const world = { ...planeWorld(SURFACE.GREEN), heightAt: (_x, z) => z > 0.025 ? GROUND + 0.04 : GROUND };
  const sim = new BallSim(world, noWind);
  sim.setHole([0, 0]);
  sim.launch({ pos: [0.05, GROUND + 0.04 + BALL.radius, 0.03], vel: [0, 0, -3] });
  sim.step(1 / 240);
  assert.equal(sim.state, 'flight');
  assert.ok(Math.hypot(sim.pos[0], sim.pos[2]) < CUP_RADIUS);
  assert.ok(sim.pos[1] > GROUND + BALL.radius + 0.03);
  assert.equal(sim.vel[0], 0);
  assert.ok(sim.vel[2] < -2.99);
  assert.deepEqual(sim.events, []);
});

test('a ball that comes to rest over the opening drops and records one cup event', () => {
  const sim = new BallSim(flatWorld(SURFACE.GREEN), noWind);
  sim.setHole([0, 0]);
  sim.launch({ pos: start(0.03, 0), vel: [0, 0, 0] });
  sim.step(1 / 60);
  sim.step(1 / 60);
  assert.equal(sim.result, 'holed');
  assert.deepEqual(sim.events.map(e => e.type), ['cup']);
});

test('events report bounces with a position and speed', () => {
  const sim = new BallSim(flatWorld(), noWind);
  sim.launch({ pos: start(0, 100), ...IRON7 });
  for (let i = 0; i < 4000 && sim.state !== 'rest'; i++) sim.step(1 / 60);
  const b = sim.events.find((e) => e.type === 'bounce');
  assert.ok(b && b.pos.length === 3 && b.speed > 1);
  assert.ok(sim.carry && sim.apex > 20);
});
