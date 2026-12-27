// Things to do in the air (flight-runs.js, flight-runs-view.js): the scores, that the places exist and can be flown, and
// that a crash in one costs the attempt only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FLEET } from '../../public/golf/js/airshow-fleet.js';
import { fly, takeoff, APPROACHES, TOUCH_POINT } from '../../public/golf/js/airshow-pilot.js';
import { fieldLevel } from '../../public/golf/js/municipal-ramp.js';
import { brushWith, crashProbe } from '../../public/golf/js/airport-ground-crash.js';
import { newHeli, heliStep } from '../../public/golf/js/vehicle.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { RiverAir } from '../../public/golf/js/river-air.js';
import { Bests, GREEN, HIGHWAY, OPENINGS, PAD, RIVER, ROOFS, RUNS, Track, Tricks, beginRun, landingScore, lowPays, offNose, runsFor, showValue } from '../../public/golf/js/flight-runs.js';

const DT = 1 / 60, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const craftOf = (spec) => ({ kind: 'plane', id: spec.id, speed: spec.speed, height: spec.height, span: spec.span });
const sky = FLEET.find((s) => s.id === 'sky'), HELI = { kind: 'heli', id: 'heli', speed: 58 };
const root = new URL('../../public/golf/data2/', import.meta.url);
let town;
const city = () => (town ??= loadCityWorld(root.href, null, async (u) => new Response(readFileSync(new URL(u)))));

test('lower pays more, a softer and more exact landing scores more, and each craft is offered what it can do', () => {
  assert.deepEqual([5, 12, 25, 40].map(lowPays), [3, 2, 1, 0]);
  assert.equal(landingScore(0, 0, 0.9), 1000);
  assert.ok(landingScore(20, 1, 1.2) > landingScore(60, 1, 1.2) && landingScore(20, 1, 1.2) > landingScore(20, 5, 1.2) && landingScore(20, 1, 1.2) > landingScore(20, 1, 3));
  assert.ok(landingScore(10, 1, 1) > landingScore(10, 1, 1, 1), 'a bounce costs');
  assert.equal(landingScore(900, 40, 9), 0);
  const of = (id) => runsFor(craftOf(FLEET.find((s) => s.id === id))).map((r) => r.id);
  assert.deepEqual(of('sky'), ['river', 'highway', 'bridges', 'show', 'spot', 'grass', 'glide', 'drop']);
  assert.ok(!of('jumbo').includes('bridges') && !of('jumbo').includes('river') && of('jumbo').length === 6);
  assert.deepEqual(runsFor(HELI).map((r) => r.id), ['river', 'highway', 'bridges', 'roofs']);
  for (const r of RUNS) assert.ok(r.brief.length < 100 && beginRun(r.id, r.craft[0] === 'heli' ? HELI : craftOf(sky)), r.id);
  assert.equal(showValue(RUNS[2], 57.914), '57.91 s');
});

test('best values are kept apart for each craft, only a better one replaces them, and broken storage does no harm', () => {
  const box = new Map(), storage = () => ({ getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) });
  const b = new Bests(storage), [river, , bridges] = RUNS;
  assert.ok(b.offer(river, 'sky', 3000) && !b.offer(river, 'sky', 2900) && b.offer(river, 'sky', 3100) && b.offer(river, 'heli', 50));
  assert.ok(b.offer(bridges, 'sky', 60) && !b.offer(bridges, 'sky', 61) && b.offer(bridges, 'sky', 58.25));
  const again = new Bests(storage);
  assert.deepEqual([again.get('river', 'sky'), again.get('river', 'heli'), again.get('bridges', 'sky'), again.get('river', 'dart')], [3100, 50, 58.25, null]);
  for (const bad of ['{', '[]', 'null', '{"river":7}']) { box.set('cta.flight-runs.v1', bad); const c = new Bests(storage); assert.equal(c.get('river', 'sky'), null); assert.ok(c.offer(river, 'sky', 10)); }
  assert.ok(new Bests(() => { throw new Error('private'); }).offer(river, 'sky', 1));
});

test('loops, rolls and flying upside down are told apart from turns', () => {
  const at = (extra) => ({ ...takeoff(sky), manual: true, engine: 1, phase: 'cruise', x: 0, z: 0, y: 700, altitude: 500, heading: 0, speed: 66, climb: 0, bank: 0, pitch: 0.02, power: 1, lever: 1, ...extra });
  const watch = (input, seconds, f = at()) => { const t = new Tricks(), seen = []; for (let k = 0; k < seconds * 60; k++) { fly(f, DT, typeof input === 'function' ? input(f) : input, { full: true, groundAt: () => 200 }); const d = t.step(f.air.q, f.altitude, DT); if (d) seen.push(d); } return seen; };
  assert.deepEqual(watch({ forward: 1, run: true }, 10).map((d) => d.name).filter((n) => n !== 'Upside down'), ['Loop']);
  assert.ok(watch({ strafe: 1, run: true }, 7).filter((d) => d.name === 'Roll').length >= 1);
  const turn = watch((f) => ({ strafe: clamp((1.1 - f.bank) * 2, -1, 1), forward: 0.45, run: true }), 26);
  assert.ok(!turn.some((d) => d.name === 'Loop' || d.name === 'Roll'), `a steep turn is not a trick: ${turn.map((d) => d.name)}`);
  const rolls = watch({ strafe: 1, run: true }, 13).filter((d) => d.name === 'Roll');
  assert.ok(rolls.length >= 2 && rolls[1].points < rolls[0].points, 'the same again pays less');
});

test('every place is real: water under the river line, room under the bridges, flat roofs, a clear green', async () => {
  const w = await city();
  const river = new Track(RIVER);
  let wet = 0;
  for (let s = 0; s <= river.length; s += 10) { const p = river.at(s); wet += w.waterAt(p.x, p.z) ? 1 : 0; }
  assert.ok(wet / (river.length / 10) > 0.75, `${Math.round((wet / (river.length / 10)) * 100)}% of the line is over water`);
  for (const o of OPENINGS) { const g = w.terrainHeightAt(...o.at), top = w.bridgeCeilingAt(...o.at, g + 0.5); assert.ok(top - g > 4 || o.name === 'US 65', `${o.name} ${top - g}`); }
  assert.ok(w.bridgeCeilingAt(224, 3991, w.terrainHeightAt(224, 3991) + 0.5) - w.terrainHeightAt(224, 3991) > 4);
  const road = new Track(HIGHWAY);
  let on = 0, n = 0;
  for (let s = 0; s < road.length; s += 20, n++) { const p = road.at(s); let near = false; for (const d of [-22, -16, -10, 0, 10, 16, 22]) near ||= w.surfaceAt(p.x + Math.cos(p.heading) * d, p.z + Math.sin(p.heading) * d) === 7 || w.surfaceAt(p.x + Math.cos(p.heading) * d, p.z + Math.sin(p.heading) * d) === w.surfaceAt(...HIGHWAY[8].map((v, k) => v + (k ? 11 : 0))); on += near ? 1 : 0; }
  assert.ok(on / n > 0.8, `road beside ${on} of ${n}`);
  for (const p of ROOFS) {
    const y = w.roofHeightAt(...p.at);
    assert.ok(w.buildingAt(...p.at, true) && y > w.heightAt(...p.at) + 3, p.name);
    for (let a = 0; a < 6.3; a += 0.4) assert.ok(Math.abs(w.roofHeightAt(p.at[0] + Math.cos(a) * 7, p.at[1] + Math.sin(a) * 7) - y) < 0.3, `${p.name} is flat for 7 m around`);
  }
  assert.ok([...w.treesNear(...GREEN.at, 30)].length === 0 && !w.buildingAt(...GREEN.at, true));
  assert.ok(w.course.helipads.some(([x, z]) => x === PAD.at[0] && z === PAD.at[1]));
});

test('the light single can really be flown along the river, down the highway and under both bridges', async () => {
  const w = await city(), top = (x, z) => Math.max(w.terrainHeightAt(x, z), w.waterAt(x, z)?.level ?? -1e9);
  const line = new Track([[1156, 2412], [852, 2376], [754, 2368], [638, 2370], [468, 2396], [385, 2416], [291, 2440], [206, 2474], [158, 2493], [60, 2545], [-40, 2660], [-110, 2850], [-150, 3200], [-190, 3700], [-150, 3880], [-60, 3962], [40, 3988], [130, 3992], [219, 3992], [400, 3992]]);
  for (const id of ['river', 'highway', 'bridges']) {
    const run = beginRun(id, craftOf(sky)), a = run.from;
    let wheels = Infinity, s = 0, hit = null, over = false, t = 0;
    const ground = (x, z, y = wheels) => Math.max(w.heightAt(x, z, y + 0.5), w.waterAt(x, z)?.level ?? -1e9);
    const f = Object.assign(takeoff(sky), { manual: true, engine: 1, power: 0.75, phase: 'cruise', x: a.x, z: a.z, y: top(a.x, a.z) + a.height, altitude: a.height, heading: a.heading, speed: a.speed, climb: 0, bank: 0, pitch: 0.02 });
    wheels = f.y;
    for (; t < 120 && !over && !hit; t += DT) {
      const track = run.track ?? line, gone = run.track ? run.along : (s = Math.max(s, line.locate(f.x, f.z, s).s)), aim = track.at(Math.min(track.length, gone + Math.max(45, f.speed * 1.25)));
      const near = (p) => Math.hypot(f.x - p[0], f.z - p[1]), under = id !== 'river' && (id === 'bridges' && run.next === 0 ? near(OPENINGS[0].at) < 330 : near(OPENINGS[1].at) < 420);
      const goal = under ? 1.4 : id === 'bridges' ? (run.next ? 26 : 18) : id === 'river' && gone > 700 && gone < 1030 ? 24 : 5;
      let high = -1e9;
      for (const d of under ? [22] : [0, 12, 25, 40, 60]) high = Math.max(high, top(f.x + Math.sin(f.heading) * d, f.z - Math.cos(f.heading) * d));
      const climb = clamp((high + goal - wheels) * 0.9, -9, 12);
      fly(f, DT, { strafe: clamp(offNose({ x: f.x, z: f.z, heading: f.heading }, aim) * 2.4, -1, 1), forward: clamp(climb / 14 + (climb - f.climb) * 0.12, -1, 1) }, { groundAt: ground });
      wheels = fieldLevel(f, ground) + f.altitude;
      hit = crashProbe(f, sky, w, ground) ?? brushWith(f, sky, w, ground);
      over = run.step({ x: f.x, z: f.z, height: f.altitude, speed: f.speed, q: f.air?.q, under: f.altitude < 12 && w.bridgeCeilingAt(f.x, f.z, wheels + 0.3) != null, landed: false }, DT);
    }
    assert.ok(over && !hit && run.value !== null, `${id}: ${run.note} ${hit ? JSON.stringify(hit) : ''} at ${f.x.toFixed(0)}, ${f.z.toFixed(0)} after ${t.toFixed(0)} s`);
    if (id !== 'bridges') assert.ok(run.value > 2000 && t < 75, `${id} ${run.value} in ${t.toFixed(0)} s`);
    if (id === 'highway') assert.match(run.note, /Under the bridge/);
  }
});

test('the helicopter goes under a bridge, not through it, and can sit on every roof of the round', async () => {
  const w = await city(), h = newHeli([320, 3991], -Math.PI / 2);
  Object.assign(h, { y: w.terrainHeightAt(320, 3991) + 0.7, rotor: 1, landed: false });
  let low = 0;
  for (let t = 0; t < 14 && h.x > 160; t += DT) { heliStep(h, { assist: true, pitch: 0.5, lift: clamp((w.terrainHeightAt(h.x, h.z) + 0.7 - h.y) * 0.4, -1, 1) }, w, DT); if (w.bridgeCeilingAt(h.x, h.z, h.y + 0.3) != null) low++; }
  assert.ok(h.x < 160 && low > 5 && h.health === 150, `x ${h.x.toFixed(0)}, ${low} steps underneath, health ${h.health}`);
  for (const p of ROOFS) {
    const v = newHeli(p.at, 0);
    Object.assign(v, { y: w.roofHeightAt(...p.at) + 25, rotor: 1, landed: false });
    for (let t = 0; t < 30 && !v.landed; t += DT) heliStep(v, { assist: true, lift: -1 }, w, DT);
    assert.ok(v.landed && v.health === 150 && Math.abs(v.y - w.roofHeightAt(v.x, v.z)) < 0.1, `${p.name}: ${v.y} ${v.health}`);
  }
});

test('in the game: R opens the list, a number starts, a crash costs the attempt only, R starts it again at once', async () => {
  const w = await city(), said = [], spec = sky;
  const r = { world: w, player: { mode: 'foot', x: 0, z: 0 }, time: 0, hud: { toast: (x) => said.push(x), showNotice() {} }, comfort: { flight: 'simple' }, heatState: { level: 0 }, input: { keys: new Set() }, game: {}, systems: { authority: 'client', update() {} }, vehicles: new Map(), cam: {}, sfx() {} };
  const air = new RiverAir(r);
  Object.assign(air, { active: true, spec, state: { ...takeoff(spec), manual: true, engine: 1, phase: 'cruise', x: 3000, z: 2000, altitude: 200 }, wheels: Infinity, bird: { rig: { lost: new Set() } }, life: null, display: { radio: (x) => said.push(x) } });
  air.ground = (x, z, y = air.wheels) => w.heightAt(x, z, y + 0.5);
  const idle = { forward: 0, strafe: 0, throttle: 0, dpadSteer: 0, zoom: 0 }, step = (i = {}, dt = DT) => { const got = air.runs.step(dt, { ...idle, ...i }); air.step(dt, got); return got; };
  step({ reload: true });
  assert.ok(air.runs.open && air.runs.holds);
  const x = air.state.x;
  step({ forward: 1 });
  assert.equal(air.state.x, x, 'the aircraft waits while the list is open');
  step();
  step({ weaponSlot: 2 });
  assert.equal(air.runs.run.def.id, 'highway');
  assert.ok(Math.hypot(air.state.x - HIGHWAY[0][0], air.state.z - HIGHWAY[0][1]) < 300 && !air.runs.loading);
  for (let t = 0; t < 2; t += DT) step();
  assert.ok(air.runs.run.time > 1 && air.runs.run.along > 0 || air.runs.run.time > 1);
  air.crash({ kind: 'tree', point: [0, 0, 0], parts: ['nose'] });
  assert.ok(air.active && air.state.crashed && air.runs.result.title === 'Into a tree', 'still in the aircraft');
  for (let t = 0; t < 0.5; t += DT) step();
  step({ reload: true });
  assert.ok(!air.state.crashed && air.runs.busy && air.runs.run.time === 0);
  // loops force full control for as long as they last
  air.runs.begin('show');
  assert.ok(air.full && r.comfort.flight === 'simple');
  air.runs.leave();
  assert.ok(!air.full && !air.runs.run);
  // the engine-out glide starts with a dead engine, and flying on gives a whole aircraft back
  air.runs.begin('glide');
  assert.equal(air.state.hurt.engine, 0);
  air.runs.flyOn();
  assert.ok(air.state.hurt.engine === 1 && !air.runs.run && air.state.altitude >= 159);
  // a landing on the mark
  air.runs.begin('spot');
  for (let t = 0; t < 0.5; t += DT) step();
  const a = APPROACHES[0], [mx, mz] = a.frame.at(a.displaced + TOUCH_POINT + 5);
  Object.assign(air.state, { x: mx, z: mz, phase: 'ground', altitude: 0, y: null, speed: 20, climb: 0 });
  air.runs.touched(1.1);
  for (let t = 0; t < 1; t += DT) air.runs.step(DT, idle);
  assert.ok(air.runs.run.over && air.runs.run.value > 900 && air.runs.best.get('spot', 'sky') === air.runs.run.value, `${air.runs.run.value} ${air.runs.run.note}`);
  // not with the police after you
  r.heatState.level = 2;
  air.runs.step(DT, { ...idle, reload: true });
  assert.ok(!air.runs.open && !air.runs.run && !air.runs.begin('spot'));
});
