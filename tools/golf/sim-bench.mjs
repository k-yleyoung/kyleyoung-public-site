// Per-frame simulation benchmark: the real Roam.step (traffic, people, police, collisions, driving, weather, jobs, fire,
// trains) on the real city in plain Node, without a browser. A busy downtown minute with a police chase, fixed random
// seed and fixed clock, so two versions of the code can be compared step by step.
//
//   node tools/golf/sim-bench.mjs [root] [--scene walk|chase|players|race|events] [--seconds 60] [--trace file] [--times file] [--profile] [--shapes]
//
// The race scene is the chase with seven rivals (race-field.js) racing round the same streets: compare it with chase.
// The events scene is the walk with one street event after another (street-events-view.js), each for ten seconds.
// root is a checkout or an unpacked `git archive` with public/golf/{js,vendor,data2} and tests/golf/three-*.mjs.
// Prints CPU and elapsed milliseconds per step (average, median, slowest 1 %, slowest) as one JSON line. --trace writes
// every car, person, police car and vehicle position each half second: equal files mean equal behaviour. --times writes
// each step's milliseconds: the same step does the same work in every run, so the least of several runs
// is its cost without the other work on the computer. --shapes lists the properties of each family of objects.
import { pathToFileURL, fileURLToPath } from 'node:url';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf('--' + name); return i < 0 ? fallback : args[i + 1]; };
const root = pathToFileURL(resolve(args[0] && !args[0].startsWith('--') ? args[0] : fileURLToPath(new URL('../..', import.meta.url))) + '/');
const scene = flag('scene', 'chase'), seconds = +flag('seconds', 60), traceTo = flag('trace', null), timesTo = flag('times', null);
const DT = 1 / 60;

// Fixed clock and dice: only the simulation moves time on.
const realNow = performance.now.bind(performance);
let clock = 1e6, seed = 20261221;
performance.now = () => clock;
Date.now = () => 1.7665e12 + clock;
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

// A stand-in for the page: anything asked of it answers with itself, 0, or nothing to loop over.
function standIn(over = {}) {
  const own = new Map(Object.entries(over));
  return new Proxy(function () {}, {
    get(_, k) {
      if (own.has(k)) return own.get(k);
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === Symbol.iterator) return function* () {};
      if (k === 'then' || k === 'firstChild' || k === 'length' || k === 'parentNode' || k === 'nextSibling') return k === 'length' ? 0 : undefined;
      return NOBODY;
    },
    set(_, k, v) { own.set(k, v); return true; },
    has: () => true, apply: () => NOBODY, construct: () => NOBODY,
  });
}
let NOBODY; NOBODY = standIn();
const element = () => standIn({ width: 256, height: 256, hidden: true, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, dataset: {}, style: {} });
const define = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
define('document', standIn({ hidden: false, createElement: element, createElementNS: element, getElementById: element, querySelector: () => null, querySelectorAll: () => [], body: element(), addEventListener() {}, pointerLockElement: null }));
define('window', globalThis);
define('location', new URL('http://127.0.0.1/golf/?q=high'));
define('localStorage', { getItem: () => null, setItem() {}, removeItem() {} });
define('navigator', { getGamepads: () => [], hardwareConcurrency: 8, maxTouchPoints: 0 });
define('matchMedia', () => ({ matches: false, addEventListener() {} }));
define('addEventListener', () => {});
define('requestAnimationFrame', () => 0);
define('innerWidth', 1280); define('innerHeight', 760);
define('Image', function () { return element(); });

await import(new URL('tests/golf/three-register.mjs', root));
const js = (name) => import(new URL('public/golf/js/' + name, root));
const { loadCityWorld } = await js('world.js');
const { Roam } = await js('roam.js');
const { QUALITY } = await js('config.js');
const { towerBase } = await js('local-tower.js');
const { wtcGround } = await js('local-wtc.js');
const core = await js('roam-core.js');
const THREE = await import(new URL('public/golf/vendor/three.module.js', root));
const { newVehicle, VEHICLES } = await js('vehicle.js');
const { pedestrianMover } = await js('peds.js');
const world = await loadCityWorld(new URL('public/golf/data2/', root).href, null, async (path) => new Response(await readFile(new URL(path))));
towerBase(world); wtcGround(world);

const view = { textures: {}, scenery: NOBODY, terrain: { tiles: [] }, ready: async () => {}, update() {}, stats: () => ({}), trees: { hideTree() {} } };
const hud = standIn({ overlayOpen: false, shopOpen: false, equipmentOpen: false, on() {} });
const input = standIn({ touch: null, locked: false, keys: new Set(), pressed: new Set(), surface: element() });
const game = standIn({ active: false, me: null });
const roam = new Roam({ world, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(60, 1.6, .3, 7000), renderer: NOBODY, view, input, hud, touch: null, game, quality: QUALITY.high, tier: 'high', name: 'Bench' });
const { systems } = roam;

// ---------- the scene ----------
// The loop the player follows: the courthouse square and the shopping streets round it, at town speed.
const LOOP = [[158.6, 1600], [158.6, 1760], [300, 1760], [300, 1600]];
systems.traffic.time = 300; // Friday, early evening: the busiest traffic and sidewalks (town-clock.js)
roam.avatar.x = LOOP[0][0]; roam.avatar.z = LOOP[0][1];
roam.avatar.y = world.heightAt(...LOOP[0]);
roam.syncFromAvatar();
roam.cam.yaw = Math.PI;

const onFoot = scene === 'walk' || scene === 'events';
if (!onFoot) {
  const car = roam.addVehicle(newVehicle('car', LOOP[0], Math.PI, { id: 'bench:car', colour: 0x225588 }));
  car.driver = 'me';
  core.transition(roam.player, 'vehicle');
  roam.player.vehicleId = car.id; roam.player.seat = 0;
}

// 23 other players spread over the city, two thirds of them driving, each going round their own block.
if (scene === 'players') {
  const others = [];
  const b = world.course.bounds, roads = world.course.roads.filter((r) => r.pts.length > 1 && ['residential', 'tertiary', 'secondary', 'primary'].includes(r.kind) && r.pts.every(([x, z]) => x > -700 && x < 1000 && z > -600 && z < 3600));
  for (let i = 0; i < 23; i++) {
    const road = roads[Math.floor(i * roads.length / 23)], id = 'p' + (i + 2);
    const o = { id, road, t: i * 7, x: road.pts[0][0], z: road.pts[0][1], heading: 0, v: null };
    if (i % 3) { o.v = roam.addVehicle(newVehicle('car', road.pts[0], 0, { id: `bench:${id}`, colour: 0x884422 })); o.v.driver = id; }
    others.push(o);
  }
  roam.net = {
    me: 'p1', bodies: [], mapPeers: () => [], remote: new Map(),
    tick(dt) {
      for (const o of others) {
        o.t += dt * (o.v ? 11 : 3);
        const pts = o.road.pts;
        let total = 0; for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        let s = o.t % (2 * total), back = s > total; if (back) s = 2 * total - s;
        for (let i = 1; i < pts.length; i++) {
          const dx = pts[i][0] - pts[i - 1][0], dz = pts[i][1] - pts[i - 1][1], l = Math.hypot(dx, dz);
          if (s > l && i < pts.length - 1) { s -= l; continue; }
          o.x = pts[i - 1][0] + dx * s / (l || 1); o.z = pts[i - 1][1] + dz * s / (l || 1);
          o.heading = Math.atan2(back ? -dx : dx, back ? dz : -dz);
          break;
        }
        if (o.v) Object.assign(o.v, { x: o.x, z: o.z, y: world.heightAt(o.x, o.z), heading: o.heading, speed: 11 });
      }
      this.bodies = others.filter((o) => !o.v).map((o) => ({ id: o.id, x: o.x, z: o.z, y: world.heightAt(o.x, o.z), r: .35 }));
      roam.setRemoteTargets(others.map((o) => o.v ? { kind: 'vehicle', id: o.v.id, x: o.x, y: o.v.y, z: o.z, r: 1.6, speed: 11 } : { kind: 'player', id: o.id, x: o.x, y: 0, z: o.z, r: .5 }));
    },
    context(ctx) {
      for (const o of others) {
        ctx.players.push({ id: o.id, onFoot: !o.v, x: o.x, y: 0, z: o.z, heading: o.heading });
        if (o.v) { const m = pedestrianMover(o.v, VEHICLES.car); ctx.obstacles.push(m); ctx.movers.push(m); }
        else ctx.obstacles.push({ x: o.x, y: 0, z: o.z, r: .6 });
      }
    },
  };
}

// Seven rivals on the course round the square; whoever finishes starts again, so all seven race for the whole run.
if (scene === 'race') {
  const { RaceField, holdOf } = await js('race-field.js'), { raceLine, rivalCast } = await js('race-rivals.js'), { gridSlots } = await js('street-race.js');
  const { plan } = roam.circuits.get('square-after-dark'), gate = plan.gates[0], line = raceLine(plan, holdOf(world)), field = new RaceField(roam);
  const places = gridSlots(world, roam.env, gate, 7).map(([x, z], n) => [x, z, n]), heading = Math.atan2(gate.forward[0], -gate.forward[1]);
  let race = 0;
  const open = () => field.open('p1-bench' + race, line, rivalCast('p1-bench' + race++, places.length, VEHICLES.car), places, heading);
  open();
  roam.together = standIn({ struck: null, view: null, race: { field, racing: false, hold() {} } });
  roam.on('tick', (dt) => {
    field.step(dt, { go: true, lead: () => 0 });
    for (const { rival } of field.own.drivers) if (rival.time === null && rival.s >= line.finish) rival.time = 1;
    if (field.own.drivers.every(({ rival }) => rival.time !== null || rival.out)) { field.clear(); open(); }
  });
}

// Street events back to back: how often each kind found a place, and what it had come to after ten seconds.
const staged = {};
if (scene === 'events') {
  const { STREET_EVENTS } = await js('street-events.js'), kinds = Object.keys(STREET_EVENTS), events = roam.streetEvents;
  let n = 0, asked = null, since = 0;
  roam.on('tick', () => {
    const { moment } = events;
    if (moment) {
      if (asked) { staged[asked].begun++; asked = null; }
      staged[moment.spec.id].after = moment.phase;
      if (moment.age > 10 && !moment.over) moment.lost('');
      since = 0;
      return;
    }
    if (++since % 6) return;
    if (asked && staged[asked].tries++ >= 12) asked = null;
    asked ??= kinds[n++ % kinds.length];
    staged[asked] ??= { tries: 0, begun: 0, after: '' };
    events.tries = [asked];
    events.clock.wait = 0;
  });
}

let goal = 1, still = 0, from = [0, 0];
/** Boxed in by the police or against a wall for three seconds: carry on from the next corner, so the chase lasts. */
function unstick() {
  const p = roam.player;
  if (Math.hypot(p.x - from[0], p.z - from[1]) > 4) { from = [p.x, p.z]; still = 0; }
  if ((still += DT) < 3) return;
  still = 0;
  const [x, z] = LOOP[goal], next = LOOP[(goal + 1) % LOOP.length], heading = Math.atan2(next[0] - x, z - next[1]);
  const v = roam.myVehicle();
  if (v) Object.assign(v, { x, z, y: world.heightAt(x, z), heading, speed: 0, lat: 0, crashYaw: 0, yawRate: 0 });
}
function intent() {
  const p = roam.player, i = core.neutralIntent();
  if (p.mode === 'down') return i;
  const [gx, gz] = LOOP[goal];
  if (Math.hypot(gx - p.x, gz - p.z) < (p.mode === 'vehicle' ? 14 : 3)) goal = (goal + 1) % LOOP.length;
  const want = Math.atan2(LOOP[goal][0] - p.x, p.z - LOOP[goal][1]);
  if (p.mode === 'vehicle') {
    const v = roam.myVehicle(), off = Math.atan2(Math.sin(want - v.heading), Math.cos(want - v.heading));
    i.strafe = Math.max(-1, Math.min(1, off * 2));
    i.forward = Math.abs(v.speed) > (Math.abs(off) > .5 ? 7 : 16) ? 0 : 1;
  } else { roam.cam.yaw = want; i.forward = 1; }
  return i;
}

// ---------- run ----------
const digest = (o) => o.map((v) => typeof v === 'number' ? v.toFixed(6) : String(v)).join(',');
const state = () => {
  const rows = [digest([roam.player.x, roam.player.z, roam.player.health, roam.heatState.level])];
  for (const c of systems.traffic.cars) rows.push(digest(['c', c.id, c.x, c.z, c.heading, c.speed]));
  for (const q of systems.peds.peds) rows.push(digest(['p', q.id, q.x, q.z, q.heading, q.state]));
  for (const u of systems.police.units) rows.push(digest(['u', u.id, u.vehicle.x, u.vehicle.z, u.vehicle.heading, u.state]));
  for (const v of roam.vehicles.values()) if (v.moved || v.driver) rows.push(digest(['v', v.id, v.x, v.z, v.heading]));
  return rows;
};
const steps = (n, times, trace, from = 0) => {
  for (let k = 0; k < n; k++) {
    clock += DT * 1000;
    if (!onFoot) {
      if ((k + from) % 600 === 0) roam.setHeat(3);
      roam.player.health = 100; // the chase goes on for the whole run
      const v = roam.myVehicle(); if (v) { v.health = 100; v.wrecked = false; }
      unstick();
    }
    const i = intent(), c0 = process.cpuUsage(), t0 = realNow();
    roam.net?.tick?.(DT);
    roam.step(DT, i);
    const t1 = realNow(), c1 = process.cpuUsage(c0);
    if (times) { times.wall.push(t1 - t0); times.cpu.push((c1.user + c1.system) / 1000); }
    if (trace && k % 30 === 0) trace.push(state());
  }
};
const trace = traceTo ? [] : null;
seed = 20261221; // however many dice the loading threw
steps(1200, null, trace); // twenty seconds to fill the streets and let the engine optimise
const times = { wall: [], cpu: [] };
let stopProfile = null;
if (args.includes('--profile')) {
  const { Session } = await import('node:inspector/promises');
  const session = new Session(); session.connect();
  await session.post('Profiler.enable'); await session.post('Profiler.setSamplingInterval', { interval: 200 }); await session.post('Profiler.start');
  stopProfile = async () => (await session.post('Profiler.stop')).profile;
}
steps(Math.round(seconds / DT), times, trace, 1200);
const summary = (list) => {
  const s = [...list].sort((a, b) => a - b), at = (q) => +s[Math.min(s.length - 1, Math.floor(s.length * q))].toFixed(3);
  const tail = s.slice(Math.floor(s.length * .99));
  return { avg: +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(3), p50: at(.5), p99: at(.99), worst1avg: +(tail.reduce((a, b) => a + b, 0) / tail.length).toFixed(3), max: at(1) };
};
console.log(JSON.stringify({ scene, steps: times.cpu.length, cars: systems.traffic.cars.length, peds: systems.peds.peds.length, police: systems.police.units.length, vehicles: roam.vehicles.size,
  mode: roam.player.mode, at: [Math.round(roam.player.x), Math.round(roam.player.z)], cpu: summary(times.cpu), wall: summary(times.wall),
  ...(scene === 'events' ? { staged } : {}), ...(trace ? { trace: createHash('sha1').update(JSON.stringify(trace)).digest('hex').slice(0, 12) } : {}) }));
if (traceTo) await writeFile(traceTo, trace.map((rows, i) => rows.map((r) => i + ' ' + r).join('\n')).join('\n'));
if (timesTo) await writeFile(timesTo, JSON.stringify(times));
// Objects of one family with different property lists make the engine throw away and redo its optimised code.
if (args.includes('--shapes')) {
  const families = { car: systems.traffic.cars, ped: systems.peds.peds, unit: systems.police.units, patrol: systems.police.units.map((u) => u.vehicle), vehicle: [...roam.vehicles.values()] };
  for (const [name, list] of Object.entries(families)) {
    const shapes = new Map(), keys = new Map();
    for (const o of list) {
      const own = Object.keys(o); shapes.set(own.join(), (shapes.get(own.join()) ?? 0) + 1);
      for (const k of own) keys.set(k, (keys.get(k) ?? new Set()).add(o[k] === null ? 'null' : typeof o[k]));
    }
    console.log(`SHAPES ${name}: ${list.length} objects, ${shapes.size} property lists\n  ${[...keys].map(([k, t]) => `${k}:${[...t].join('|')}`).join(' ')}`);
  }
}
if (stopProfile) {
  const profile = await stopProfile(), self = new Map();
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  for (const n of profile.nodes) for (const c of n.children ?? []) byId.get(c).parent = n;
  let all = 0;
  profile.samples.forEach((id, i) => {
    const d = profile.timeDeltas[i]; all += d;
    const f = byId.get(id).callFrame, key = `${f.functionName || '(anon)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`;
    self.set(key, (self.get(key) ?? 0) + d);
  });
  const ms = (d) => (d / 1000 / times.cpu.length).toFixed(3);
  console.log('SELF\n' + [...self].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, d]) => `${ms(d)} ms/step  ${k}`).join('\n'));
  const lines = new Map();
  for (const n of profile.nodes) for (const t of n.positionTicks ?? []) { const key = `${n.callFrame.url.split('/').pop()}:${t.line} ${n.callFrame.functionName}`; lines.set(key, (lines.get(key) ?? 0) + t.ticks); }
  console.log('LINES\n' + [...lines].sort((a, b) => b[1] - a[1]).slice(0, 70).map(([k, t]) => `${ms(t / profile.samples.length * all)} ms/step  ${k}`).join('\n'));
  // The call tree, inlined calls included, down to 1 % of the step.
  const sums = new Map(profile.nodes.map((n) => [n.id, 0]));
  profile.samples.forEach((id, i) => { for (let n = byId.get(id); n; n = n.parent) sums.set(n.id, sums.get(n.id) + profile.timeDeltas[i]); });
  const show = (nodes, depth) => {
    const by = new Map();
    for (const n of nodes) { const f = n.callFrame, key = `${f.functionName || '(anon)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`; const e = by.get(key) ?? { d: 0, kids: [] }; e.d += sums.get(n.id); e.kids.push(...(n.children ?? []).map((c) => byId.get(c))); by.set(key, e); }
    for (const [key, e] of [...by].sort((a, b) => b[1].d - a[1].d)) if (e.d > all * .008) { console.log(`${ms(e.d)} ${'  '.repeat(depth)}${key}`); show(e.kids, depth + 1); }
  };
  console.log('TREE'); show(profile.nodes.filter((n) => n.callFrame.functionName === 'steps'), 0);
}
process.exit(0);
