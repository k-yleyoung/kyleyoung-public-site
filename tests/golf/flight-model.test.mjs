// Hand flying (flight-model.js): one airframe per type with weight, lift, drag and thrust, flown the simple way (let go
// and it holds its height, it cannot stall) or in full control (it stalls, loops and rolls). The same model for both.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLEET } from '../../public/golf/js/airshow-fleet.js';
import { APPROACHES, TOUCH_POINT, approachTo, fly, onApproach } from '../../public/golf/js/airshow-pilot.js';
import { AIR, airOf, airStep, flightStick } from '../../public/golf/js/flight-model.js';
import { freeStart, groundRoll, toRunway } from '../../public/golf/js/airport-ground-roll.js';
import { RiverAir } from '../../public/golf/js/river-air.js';

const DT = 1 / 60, LEVEL = 230;
const groundAt = () => LEVEL;
const up = (spec, extra = {}) => ({ ...freeStart(0, 0, 0), spec, phase: 'cruise', altitude: 400, y: LEVEL + 400, speed: spec.speed, climb: 0, bank: 0, pitch: 0.03, power: 0.75, elapsed: 0, ...extra });
const run = (f, seconds, input, env = {}, each = null) => {
  for (let t = 0; t < seconds; t += DT) { airStep(f, DT, flightStick(typeof input === 'function' ? input(f, t) : input ?? {}, env), { groundAt, ...env }); if (each?.(f, t) === false) break; }
  return f;
};

test('hands off, every type keeps its height and its listed cruise speed; flat out it reaches its top speed', () => {
  for (const spec of FLEET) {
    const f = run(up(spec), 30, {});
    assert.ok(Math.abs(f.altitude - 400) < 3, `${spec.id} height ${f.altitude.toFixed(1)}`);
    assert.ok(Math.abs(f.speed - spec.speed) < spec.speed * 0.03, `${spec.id} ${f.speed.toFixed(1)} of ${spec.speed} m/s`);
    run(f, 60, { run: true });
    assert.ok(Math.abs(f.speed - AIR[spec.id].top) < AIR[spec.id].top * 0.06, `${spec.id} top ${f.speed.toFixed(1)}`);
  }
});

test('the types differ: a light single turns tighter than the airliner, the fighter rolls and climbs fastest', () => {
  const lean = {}, climb = {};
  for (const spec of FLEET) {
    const f = up(spec);
    lean[spec.id] = 9;
    run(f, 6, { strafe: 1 }, {}, (g, t) => { if (g.bank > 0.7 && lean[spec.id] === 9) lean[spec.id] = t; });
    climb[spec.id] = run(up(spec), 10, { forward: 1, run: true }).altitude - 400;
  }
  assert.ok(lean.falcon < lean.sky && lean.sky < lean.cargo && lean.cargo < lean.jumbo, JSON.stringify(lean));
  assert.ok(climb.falcon > climb.wing && climb.wing > climb.jumbo && climb.jumbo > 100, JSON.stringify(climb));
});

test('simple flying cannot be stalled, turned over or driven into the ground by holding a key', () => {
  for (const spec of FLEET) {
    for (const input of [{ forward: 1, jumpHeld: true }, { forward: 1, strafe: 1, jumpHeld: true }, { strafe: -1, run: true }]) {
      let worst = 0;
      const f = run(up(spec), 40, input, {}, (g) => { worst = Math.max(worst, g.stall); });
      assert.ok(worst < 0.5, `${spec.id} stalls at ${worst.toFixed(2)} with ${JSON.stringify(input)}`);
      assert.ok(Math.abs(f.bank) < 1.5 && f.altitude > 150, `${spec.id} bank ${f.bank.toFixed(2)} height ${f.altitude.toFixed(0)}`);
    }
    // S and Space all the way down is a landing on the wheels, for every type
    const f = up(spec, { altitude: 60, y: LEVEL + 60, speed: spec.speed * 0.8 });
    let sink = 0;
    run(f, 60, { forward: -1, jumpHeld: true }, {}, (g) => { if (g.altitude > 0) { sink = g.climb; return true; } return false; });
    assert.equal(f.altitude, 0);
    assert.ok(sink > -2.2 && Math.abs(f.bank) < 0.05, `${spec.id} arrives at ${sink.toFixed(1)} m/s`);
  }
});

test('full control: loops and rolls come round, a held pull at idle stalls, letting go recovers', () => {
  for (const spec of FLEET) {
    const t = airOf(spec);
    // a roll: once round, still flying
    const r = up(spec, { altitude: 900, y: LEVEL + 900 });
    let turned = 0, last = 0;
    run(r, 14, { strafe: 1 }, { full: true }, (g) => { turned += Math.atan2(Math.sin(g.bank - last), Math.cos(g.bank - last)); last = g.bank; return turned < Math.PI * 2; });
    assert.ok(turned >= Math.PI * 2, `${spec.id} rolls ${turned.toFixed(1)}`);
    // a loop from a fast start: the nose goes over the top and comes back to the horizon
    const l = up(spec, { altitude: 900, y: LEVEL + 900, speed: Math.min(t.top, spec.speed * 1.3) });
    let over = false, back = false;
    run(l, 40, { forward: 1, run: true }, { full: true }, (g, s) => { if (Math.abs(g.bank) > 2.5) over = true; if (over && Math.abs(g.bank) < 0.6 && g.pitch > -0.1) back = true; return !back; });
    assert.ok(over && back, `${spec.id} loop over ${over} back ${back}`);
    // a stall and out of it again
    const s = up(spec, { altitude: 1200, y: LEVEL + 1200, lever: 0, power: 0 });
    let stalled = 0;
    run(s, 45, { forward: 1 }, { full: true }, (g) => { stalled = Math.max(stalled, g.stall); return stalled < 0.98; });
    assert.ok(stalled > 0.95, `${spec.id} never stalls (${stalled.toFixed(2)})`);
    const from = s.altitude;
    run(s, 7, { forward: -0.4, run: true }, { full: true });
    run(s, 3, {}, { full: true });
    assert.ok(s.stall < 0.3 && s.speed > t.stall, `${spec.id} flies again at ${s.speed.toFixed(0)} m/s`);
    assert.ok(from - s.altitude < 500, `${spec.id} loses ${(from - s.altitude).toFixed(0)} m`);
  }
});

test('one model for both: the same trimmed flight either way, and changing over in mid-air is smooth', () => {
  const spec = FLEET[0], simple = run(up(spec), 20, {}), full = { ...simple, air: null };
  run(full, 20, {}, { full: true }); // hands off in full control: the nose stays where it is, the speed with it
  assert.ok(Math.abs(simple.speed - full.speed) < 2 && Math.abs(full.altitude - simple.altitude) < 15, `${full.speed} m/s at ${full.altitude} m`);
  const f = run(up(spec), 2, { strafe: 1 });
  const { x, bank, speed } = f;
  airStep(f, DT, flightStick({ strafe: 1 }, { full: true }), { full: true, groundAt });
  assert.ok(Math.abs(f.bank - bank) < 0.1 && Math.abs(f.speed - speed) < 0.5 && Math.abs(f.x - x) < 2);
  // a frame rate is not a flying aid
  const at = (hz) => { const g = up(spec); for (let i = 0; i < 6 * hz; i++) airStep(g, 1 / hz, flightStick({ strafe: 1, forward: 0.5 }), { groundAt }); return g; };
  const a = at(30), b = at(120);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 12 && Math.abs(a.altitude - b.altitude) < 3, `${Math.hypot(a.x - b.x, a.z - b.z).toFixed(1)} m apart`);
});

test('the stick: climb by pushing up or pulling back as set, pedals and triggers never turn over', () => {
  assert.equal(flightStick({ forward: 1 }).lift, 1);
  assert.equal(flightStick({ forward: 1 }, { back: true }).lift, -1);
  assert.equal(flightStick({ throttle: 1 }, { back: true }).lift, 1);
  const pad = flightStick({ device: 'pad', throttle: 1, strafe: 0.5, roll: -1 }, { full: true });
  assert.deepEqual([pad.lift, pad.lever, pad.steer, pad.rudder], [0, 1, 0.5, -1]);
});

test('L puts a parked aircraft on the runway; from there every type is flying within seconds of full power', () => {
  for (const spec of FLEET) {
    const f = { ...freeStart(5302, 3527, 1), spec };
    const id = toRunway(f, spec);
    assert.ok(['14', '32'].includes(id) && f.phase === 'ground' && f.speed === 0);
    assert.notEqual(toRunway({ ...f }, spec, (x, z) => Math.hypot(x - f.x, z - f.z) < 50), id, 'somebody is on it: the other end');
    let t = 0;
    while (f.phase === 'ground' && t < 30) { groundRoll(f, spec, DT, { boost: true }); t += DT; } // Shift alone, no W
    assert.equal(f.phase, 'cruise', `${spec.id} comes off by itself`);
    assert.ok(t < 13, `${spec.id} ${t.toFixed(1)} s`);
    const g = { ...freeStart(0, 0, 0), spec, phase: 'ground' };
    for (t = 0; g.phase === 'ground' && t < 30; t += DT) groundRoll(g, spec, DT, { boost: true, lift: 1 }); // with W it is sooner
    assert.ok(t < 11.5, `${spec.id} ${t.toFixed(1)} s with W held`);
    for (let k = 0; k < 6; k += DT) fly(f, DT, { run: true, forward: 1 }, { groundAt });
    assert.ok(f.altitude > 12, `${spec.id} climbs away: ${f.altitude.toFixed(0)} m`);
  }
});

test('Land puts a hand-flown aircraft on the glide path; with the assist, hands off, it finds each strip and lands', () => {
  for (const spec of FLEET) for (const strip of APPROACHES) {
    const f = up(spec, { manual: true, assist: true });
    onApproach(f, groundAt, strip.id);
    const a = approachTo(f, groundAt);
    assert.equal(a.strip.id, strip.id);
    assert.ok(Math.abs(a.side) < 0.1 && Math.abs(a.high) < 0.2, `${a.side} ${a.high}`);
    f.x += 25; // blown off the line
    f.y = LEVEL + f.altitude;
    let sink = 0;
    for (let t = 0; t < 90 && f.altitude > 0; t += DT) { sink = f.climb; fly(f, DT, {}, { groundAt }); }
    const [s, t] = strip.frame.local(f.x, f.z);
    assert.ok(f.altitude === 0 && Math.abs(t) < strip.width / 2 && s > 0 && s < strip.frame.length - 200, `${spec.id} on ${strip.id}: ${s.toFixed(0)} m along, ${t.toFixed(1)} m off`);
    assert.ok(sink > -3.2, `${spec.id} ${sink.toFixed(1)} m/s`);
    assert.ok(Math.abs(s - strip.displaced - TOUCH_POINT) < 260 && Math.abs(t) < 3, `${spec.id} on ${strip.id}: ${s.toFixed(0)} m, ${t.toFixed(1)} m off`);
  }
});

test('H changes between simple flying and full control, and it is kept with the comfort settings', () => {
  const saved = {};
  globalThis.localStorage = { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } };
  try {
    const air = Object.create(RiverAir.prototype);
    air.r = { hud: { toast() {} } };
    assert.equal(air.full, false);
    air.toggleControls();
    assert.equal(air.full, true);
    assert.equal(JSON.parse(saved['cta.comfort.v1']).flight, 'full');
    air.toggleControls();
    assert.equal(air.full, false);
  } finally { delete globalThis.localStorage; }
});
