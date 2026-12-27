// Drives the rivals of a street race round the real courses, without a browser: lap times, mistakes, cost per step.
//   node --import ./tests/golf/three-register.mjs tools/golf/race-bench.mjs [course ids…] [--rivals 5] [--kind car,sportbike] [--alone]
// --alone: one driver at the limit of the stock sedan and nobody else, which is what the medal times are set from.
import { readFile } from 'node:fs/promises';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { cityCircuitPlans } from '../../public/golf/js/circuit-route.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { holdOf, RaceField } from '../../public/golf/js/race-field.js';
import { raceLine, rivalCast } from '../../public/golf/js/race-rivals.js';
import { gridSlots } from '../../public/golf/js/street-race.js';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const args = process.argv.slice(2), value = (name, or) => { const i = args.indexOf(name); return i < 0 ? or : args.splice(i, 2)[1]; };
const count = Number(value('--rivals', 5)), kinds = value('--kind', 'car').split(','), alone = args.includes('--alone'), only = args.filter((a) => !a.startsWith('--'));
const world = await loadCityWorld(new URL('../../public/golf/data2/', import.meta.url).href, null, async (url) => new Response(await readFile(new URL(url))));
const env = worldEnv(world), dt = 1 / 60, clock = (s) => Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0');
for (const kind of kinds) for (const plan of cityCircuitPlans(world)) {
  if (only.length && !only.includes(plan.id)) continue;
  const t0 = performance.now(), line = raceLine(plan, holdOf(world)), built = performance.now() - t0, gate = plan.gates[0];
  const slots = gridSlots(world, env, gate, 8), n = alone ? 1 : Math.min(count, slots.length - 1);
  const roam = { world, vehicles: new Map(), player: { x: gate.pos[0], z: gate.pos[1], mode: 'vehicle' }, systems: {}, cam: {} };
  const field = new RaceField(roam), cast = rivalCast(plan.id + '-bench', n, VEHICLES[kind]);
  if (alone) Object.assign(cast[0], { skill: 3.1, nerve: 1, kind }); // everything the car has
  const drivers = field.open('p1-bench', line, cast, slots.slice(0, n).map(([x, z], i) => [x, z, i]), Math.atan2(gate.forward[0], -gate.forward[1]));
  if (alone) drivers[0].slipIn = Infinity;
  let time = 0, spent = 0, steps = 0, off = 0, back = 0, air = 0, top = 0;
  const told = {}, slips = {}, was = [];
  while (time < 900 && drivers.some((d) => d.time === null && !d.out)) {
    const a = performance.now();
    field.step(dt, { go: true });
    spent += performance.now() - a;
    steps++;
    time += dt;
    field.own.drivers.forEach(({ rival, v }, i) => {
      if (rival.time === null && rival.s >= line.finish) rival.time = Math.round(time * 1000);
      if (rival.time !== null) return;
      if (i === 0) { roam.player.x = v.x; roam.player.z = v.z; }
      if (rival.news) { (told[rival.news] ??= []).push(rival.name + ' ' + time.toFixed(0) + (v.spill ? ' ' + v.spill + ' ' + Math.hypot(...(v.flung ?? [0, 0]).filter((_, k) => k !== 1)).toFixed(0) + ' m/s' + (world.streetSurfaceAt(v.x, v.z) === SURFACE.ROAD ? '' : ' beside the road') : '')); rival.news = null; }
      if (rival.slip && rival.slip !== was[i]) slips[rival.slip] = (slips[rival.slip] ?? 0) + 1;
      was[i] = rival.slip;
      if (world.streetSurfaceAt(v.x, v.z) !== SURFACE.ROAD) off += dt;
      if (rival.reversing > 0) back += dt;
      if (v.air > 0) air += dt;
      top = Math.max(top, v.speed);
    });
  }
  console.log(`${kind} · ${plan.name} · ${(plan.distance / 1000).toFixed(2)} km · grid ${slots.length} · line ${built.toFixed(0)} ms · top ${top.toFixed(0)} m/s · off the road ${off.toFixed(1)} s · backing ${back.toFixed(1)} s · in the air ${air.toFixed(1)} s · ${(spent / steps).toFixed(3)} ms a step`);
  console.log('   mistakes', JSON.stringify(slips), 'seen', JSON.stringify(told));
  for (const { rival, v } of field.own.drivers) console.log(`   ${rival.name.padEnd(11)} ${v.kind.padEnd(9)} skill ${rival.skill.toFixed(2)}  ${rival.time !== null ? clock(rival.time / 1000) : rival.out ? 'out at ' + Math.round(rival.s) + ' m' : 'still at ' + Math.round(rival.s) + ' m'}  health ${Math.round(v.health)}`);
}
