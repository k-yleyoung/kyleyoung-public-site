// Building and fixture destruction (destruct-state.js): breaches through the existing collision, the support graph
// (walls hold uppers and roof bays, posts hold porches), progressive collapse, fire, blasts, train-style impacts and
// street fixtures, driven through vehicle.js's impact hooks the way roam.js wires them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { VEHICLES, newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { DestructionState, WALL, PART, onDestruct, wallClass } from '../../public/golf/js/destruct-state.js';
import { notchedOutline, edgeFrames, pointInPolygon } from '../../public/golf/js/destruct-collide.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { paintedWorld, building, rect } from './vehicle-helpers.mjs';
import { seeded } from './drive-helpers.mjs';

const dt = 1 / 60;

/** A house whose south face (z = -8) a car driving north from the origin meets square on. */
function town({ wall = 'siding', kind = 'house', depth = 10, height = 6, id = 'h1', extra = [] } = {}) {
  const b = { ...building(rect(-8, -8 - depth, 8, -8), height, id), kind, style: { wall } };
  return { world: paintedWorld({ buildings: [b, ...extra] }), b };
}

function state(world, describe = null) {
  return new DestructionState(world, { rng: seeded(5), describe });
}

/** roam.js wiring in miniature: walls go to damageBuilding, the opening discs persist from frame to frame. */
function hooks(st, v) {
  const openings = [];
  return {
    openings,
    onImpact: (e) => {
      if (e.kind !== 'wall' || e.id == null) return null;
      const r = st.damageBuilding(e.id, [e.x, e.y + 0.7, e.z], e.energy, 'vehicle', { normal: [e.nx, e.nz], width: 1.8 });
      if (!r?.broke) return null;
      openings.push({ x: e.x, z: e.z, r: r.radius });
      return { broke: true, mass: r.mass * 0.35, energy: r.consumed, radius: r.radius };
    },
  };
}

function drive(world, near, speed, seconds = 1.6, throttle = 0.3) {
  const v = newVehicle('car', [0, 0], 0, { id: 'ram' });
  v.y = world.heightAt(0, 0);
  v.speed = speed;
  const hits = [];
  let after = null;
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    const out = vehicleStep(v, { throttle }, world, dt, near);
    for (const h of out.hits) { hits.push(h); if (h.broke) after ??= v.speed; }
  }
  return { v, hits, after };
}

function collect(types) {
  const seen = [];
  const offs = types.map(t => onDestruct(t, (e) => seen.push(e)));
  return { seen, off: () => offs.forEach(f => f()) };
}

test('wall classes follow the building record, and the weak classes are weaker', () => {
  assert.equal(wallClass({ kind: 'house', style: { wall: 'siding' } }), 'frame');
  assert.equal(wallClass({ kind: 'house', style: { wall: 'brick' } }), 'veneer');
  assert.equal(wallClass({ kind: 'bank', style: { wall: 'brick' } }), 'masonry');
  assert.equal(wallClass({ kind: 'school' }), 'concrete');
  assert.ok(WALL.frame.perMetre < WALL.veneer.perMetre && WALL.veneer.perMetre < WALL.masonry.perMetre && WALL.masonry.perMetre < WALL.concrete.perMetre);
  assert.ok(PART['garage-door'].perMetre < WALL.frame.perMetre);
});

test('a fast car breaks through a frame wall: the outline is notched, the cells cleared, the car slowed', () => {
  const { world, b } = town();
  const st = state(world);
  const ev = collect(['break']);
  const near = hooks(st);
  const { v, hits, after } = drive(world, near, 15);
  ev.off();
  const wall = hits.find(h => h.kind === 'wall');
  assert.equal(wall.broke, true);
  assert.ok(after < 14 && after > 3, `slowed to ${after}`);
  // The bumper (2.3 m ahead of the centre) ends well inside the room, past the wall line at z = -8.
  assert.ok(v.z - 2.3 < -9.5, `carried on into the house: z ${v.z}`);
  // The breach is open in both collision layers, the rest of the wall still stands.
  assert.equal(world.buildingAt(0, -8.4), null);
  assert.equal(world.surfaceAt(0, -8.4) === SURFACE.BUILDING, false);
  assert.equal(world.buildingAt(6.5, -8.4), b);
  assert.ok(b.poly.length > 4);
  const dmg = st.buildingDamage('h1');
  assert.equal(dmg.broken >= 1, true);
  assert.equal(dmg.holes.length >= 1, true);
  assert.ok(dmg.holes[0].y1 - dmg.holes[0].y0 > 1.8);
  assert.equal(ev.seen.length >= 1, true);
  assert.equal(ev.seen[0].material, 'frame');
});

test('masonry stops the same car and keeps its outline', () => {
  const { world, b } = town({ wall: 'brick', kind: 'bank', id: 'bank' });
  const before = b.poly.map(p => [...p]);
  const st = state(world);
  const ev = collect(['damage']);
  const { v } = drive(world, hooks(st), 15);
  ev.off();
  assert.ok(v.z > -8 && Math.abs(v.speed) < 1, `stopped at the wall: z ${v.z}, speed ${v.speed}`);
  assert.deepEqual(b.poly, before);
  assert.equal(st.buildingDamage('bank').broken, 0);
  assert.ok(ev.seen.length >= 1 && ev.seen[0].material === 'masonry', 'the hit is still reported (marks, sound)');
});

test('a garage door gives way at a speed that only dents the wall beside it', () => {
  const { world } = town({ id: 'g' });
  const describe = () => ({ parts: [{ kind: 'garage-door', a: [-1.4, -8], b: [1.4, -8], y0: 0, y1: 2.2 }] });
  const st = state(world, describe);
  const door = st.damageBuilding('g', [0, 0.9, -8], 40e3, 'vehicle', { normal: [0, 1] });
  assert.equal(door.broke, true);
  assert.equal(st.buildingDamage('g').holes[0].part, 'garage-door');
  const wall = st.damageBuilding('g', [5.5, 0.9, -8], 40e3, 'vehicle', { normal: [0, 1] });
  assert.equal(wall.broke, false);
});

test('knocking out porch posts drops the porch roof after a sag', () => {
  const { world } = town({ id: 'p' });
  const describe = () => ({ porches: [{ a: [-4, -8], b: [4, -8], depth: 2, deck: 0.3, beam: 2.7, posts: [[-3.8, -6.1], [0, -6.1], [3.8, -6.1]] }] });
  const st = state(world, describe);
  st.record('p');
  const ev = collect(['sag', 'fall']);
  const posts = [...st.fixtures.values()].filter(f => f.type === 'post');
  assert.equal(posts.length, 3);
  st.damageFixture(posts[0].id, [posts[0].x, 1, posts[0].z], 1e5, 'vehicle', { dir: [0, -1] });
  let t = 0;
  for (; t < 3; t += 0.1) st.update(0.1);
  assert.equal(ev.seen.some(e => e.type === 'fall' && e.element === 'porch'), false, 'one post of three: it holds');
  st.damageFixture(posts[1].id, [posts[1].x, 1, posts[1].z], 1e5, 'vehicle', { dir: [0, -1] });
  st.damageFixture(posts[2].id, [posts[2].x, 1, posts[2].z], 1e5, 'vehicle', { dir: [0, -1] });
  for (; t < 8; t += 0.1) st.update(0.1);
  ev.off();
  const fall = ev.seen.find(e => e.type === 'fall' && e.element === 'porch');
  assert.ok(fall, 'the porch roof fell');
  assert.ok(ev.seen.findIndex(e => e.type === 'sag') < ev.seen.indexOf(fall), 'sagged first');
  assert.equal(st.buildingDamage('p').porches[0].state, 'fallen');
});

test('losing a run of wall drops what it held part by part, then the whole house comes down progressively', () => {
  const { world, b } = town({ id: 'c', depth: 12 });
  const st = state(world);
  const ev = collect(['fall', 'collapse-start', 'collapse']);
  for (let x = -7; x <= 7; x += 2.2) st.damageBuilding('c', [x, 1, -8], 3e5, 'vehicle', { normal: [0, 1] });
  for (let t = 0; t < 4; t += 0.05) st.update(0.05);
  const partial = ev.seen.filter(e => e.type === 'fall');
  assert.ok(partial.length >= 2, `falls ${partial.length}`);
  assert.ok(new Set(partial.map(e => e.time.toFixed(2))).size >= 2, 'falls are spread over time');
  const dmg = st.buildingDamage('c');
  assert.ok(dmg.roof.fallen >= 1 && dmg.roof.fallen < dmg.roof.bays, `bays ${dmg.roof.fallen}/${dmg.roof.bays}`);
  assert.equal(dmg.collapsed, null);
  // Explicit collapse (what the fire system calls): staged, and only then is the footprint open.
  st.collapseBuilding('c', { kind: 'impact', point: [0, 1, -10] });
  assert.ok(ev.seen.some(e => e.type === 'collapse-start'));
  assert.ok(b.poly.length > 0, 'still standing walls while it comes down');
  for (let t = 0; t < 12; t += 0.05) st.update(0.05);
  ev.off();
  const done = ev.seen.find(e => e.type === 'collapse');
  assert.ok(done && done.style === 'rubble');
  assert.equal(b.poly.length, 0);
  assert.equal(world.buildingAt(0, -14), null);
  assert.equal(st.buildingDamage('c').roof.fallen, st.buildingDamage('c').roof.bays);
});

test('fire weakens without felling until the burn is total, then collapses masonry to a shell', () => {
  const { world } = town({ id: 'f' });
  const st = state(world);
  const ev = collect(['collapse-start', 'char']);
  st.setBuildingBurn('f', 0.8);
  for (let t = 0; t < 6; t += 0.1) st.update(0.1);
  assert.equal(st.buildingDamage('f').collapsed, null);
  assert.equal(st.buildingDamage('f').collapsing, false);
  assert.ok(st.buildingDamage('f').burn >= 0.8 && ev.seen.some(e => e.type === 'char'));
  st.setBuildingBurn('f', 1);
  assert.ok(ev.seen.some(e => e.type === 'collapse-start' && e.kind === 'fire'));
  const { world: w2 } = town({ wall: 'brick', kind: 'store', id: 's' });
  const s2 = state(w2);
  s2.collapseBuilding('s', { kind: 'fire' });
  for (let t = 0; t < 15; t += 0.1) s2.update(0.1);
  ev.off();
  assert.equal(s2.buildingDamage('s').collapsed.style, 'shell');
});

test('an explosion blows a hole in nearby walls, fells fixtures and reports itself', () => {
  const { world } = town({ id: 'e' });
  const st = state(world);
  st.registerFixtures([{ id: 'pole-1', type: 'pole', x: 0, z: -4 }, { id: 'mail-1', type: 'mailbox', x: 30, z: 30 }]);
  const ev = collect(['explosion', 'break']);
  st.explode([0, world.heightAt(0, -5) + 1, -5], 2.5e6, {});
  ev.off();
  assert.ok(ev.seen.some(e => e.type === 'explosion'));
  assert.ok(ev.seen.filter(e => e.type === 'break').length >= 1);
  assert.equal(st.fixtureState('pole-1'), 'down');
  assert.equal(st.fixtureState('mail-1'), 'standing');
  assert.equal(world.buildingAt(0, -8.4), null);
});

test('impactAt routes any heavy body (a train, a falling load) to the wall or fixture it meets', () => {
  const { world } = town({ id: 't', wall: 'brick', kind: 'warehouse' });
  const st = state(world);
  st.registerFixtures([{ id: 'sig', type: 'signal', x: 20, z: 0 }]);
  const wall = st.impactAt([0, 1, -8], 4e6, { kind: 'train', normal: [0, 1], width: 3 });
  assert.equal(wall.building.broke, true);
  assert.ok(wall.building.consumed < 4e6);
  const post = st.impactAt([20, 1, 0], 5e5, { kind: 'train', dir: [1, 0] });
  assert.equal(post.fixture.broke, true);
  assert.equal(st.fixtureState('sig'), 'down');
});

test('fixtures lean before they go down, and a car that snaps one keeps going', () => {
  const world = paintedWorld({});
  const st = state(world);
  st.registerFixtures([{ id: 'pole-a', type: 'pole', x: 0, z: -6 }]);
  const weak = st.damageFixture('pole-a', [0, 0.6, -6], 55e3, 'vehicle', { dir: [0, -1] });
  assert.equal(weak.broke, false);
  assert.equal(st.fixtureState('pole-a'), 'leaning');
  const fixtures = [];
  const near = {
    fixtures, openings: [],
    onImpact: (e) => {
      if (e.kind !== 'fixture') return null;
      const r = st.damageFixture(e.id, [e.x, 0.6, e.z], e.energy, 'vehicle', { dir: [-e.nx, -e.nz], speed: e.speed });
      return r?.broke ? { broke: true, mass: r.mass * 0.4, energy: r.consumed * 0.6, radius: r.radius } : null;
    },
  };
  const step = () => { fixtures.length = 0; for (const f of st.fixturesNear(0, -3, 12)) fixtures.push({ id: f.id, x1: f.x, z1: f.z, r: f.r, material: 'timber' }); };
  const v = newVehicle('car', [0, 0], 0, { id: 'ram' });
  v.y = world.heightAt(0, 0);
  v.speed = 15;
  for (let i = 0; i < 60; i++) { step(); vehicleStep(v, { throttle: 0.3 }, world, dt, near); }
  assert.equal(st.fixtureState('pole-a'), 'down');
  assert.ok(v.z < -8 && v.speed > 5, `through at ${v.speed}`);
  assert.equal(st.fixturesNear(0, -6, 2).length, 0, 'a fallen pole is no longer solid');
});

test('reset puts the outline, the cells and the record back', () => {
  const { world, b } = town({ id: 'r' });
  const before = b.poly.map(p => [...p]);
  const st = state(world);
  st.damageBuilding('r', [0, 1, -8], 2e5, 'vehicle', { normal: [0, 1] });
  assert.equal(world.buildingAt(0, -8.4), null);
  st.reset('r');
  assert.deepEqual(b.poly, before);
  assert.equal(world.buildingAt(0, -8.4), b);
  assert.equal(st.buildingDamage('r'), null);
});

test('notched outlines stay simple and keep the uncut wall in place', () => {
  const poly = rect(-8, -18, 8, -8);
  const frames = edgeFrames(poly);
  const south = frames.findIndex(f => Math.abs(f.inward[1] + 1) < 1e-6);
  const { poly: out } = notchedOutline(poly, [{ edge: south, t0: 6.5, t1: 9.5, depth: 0.5 }], frames);
  assert.ok(out.length >= 8);
  assert.equal(pointInPolygon(0, -8.2, out), false, 'notch is outside');
  assert.equal(pointInPolygon(-6, -8.2, out), true, 'wall beside it is inside');
  assert.equal(pointInPolygon(0, -9, out), true, 'interior behind the notch is inside');
});

test('a heavier vehicle class (truck) carries more energy into the wall than a car at the same speed', () => {
  const { world } = town({ id: 'k', wall: 'brick', kind: 'house' });
  const st = state(world);
  const car = 0.5 * VEHICLES.car.mass * 12 * 12, truck = 0.5 * VEHICLES.truck.mass * 12 * 12;
  assert.equal(st.damageBuilding('k', [-4, 1, -8], car, 'vehicle', { normal: [0, 1] }).broke, false);
  assert.equal(st.damageBuilding('k', [4, 1, -8], truck, 'vehicle', { normal: [0, 1] }).broke, true);
});

test('bullets at real energies chip a wall and only rifles go through siding; nothing breaks, structure barely moves', () => {
  const { world } = town({ id: 'g' });
  const st = state(world);
  const ev = collect(['bullet', 'break']);
  const at = [1, world.heightAt(1, -8) + 1.3, -8];
  const pistol = st.impactAt(at, 520, { kind: 'bullet', normal: [0, 1], dir: [0, -1] });
  assert.equal(pistol.building.bullet, true);
  assert.equal(pistol.building.penetrated, false);
  const rifle = st.impactAt(at, 3500, { kind: 'bullet', normal: [0, 1], dir: [0, -1] });
  assert.equal(rifle.building.penetrated, true);
  assert.ok(rifle.building.residual > 0 && rifle.building.residual < 3500);
  assert.ok(rifle.building.exit[2] < -8.1, 'the exit hole is on the inside face');
  const hits = ev.seen.filter(e => e.type === 'bullet');
  assert.equal(hits.length, 2);
  assert.deepEqual(hits[0].point.map(v => +v.toFixed(2)), at.map(v => +v.toFixed(2)));
  // A magazine and more of rifle fire into one spot: marked, never knocked through.
  for (let k = 0; k < 200; k++) st.damageBuilding('g', at, 3500, 'bullet', { normal: [0, 1] });
  ev.off();
  const dmg = st.buildingDamage('g');
  assert.equal(dmg.broken, 0);
  assert.equal(ev.seen.filter(e => e.type === 'break').length, 0);
  assert.ok(dmg.structural < 0.2, `structural ${dmg.structural}`);
  // Brick veneer stops a rifle round.
  const brick = town({ id: 'v', wall: 'brick' });
  const sv = state(brick.world);
  const hit = sv.impactAt([1, brick.world.heightAt(1, -8) + 1.3, -8], 3500, { kind: 'bullet', normal: [0, 1] });
  assert.equal(hit.building.penetrated, false);
});

test('a bullet through a window shatters that pane once; the next one flies through the empty frame', () => {
  const { world } = town({ id: 'w' });
  const y = world.heightAt(1, -8);
  const pane = { key: 'p1', box: [0.4, y + 0.9, -8.05, 1.6, y + 2.1, -7.95] };
  const st = new DestructionState(world, { rng: seeded(5), glassAt: (b, x, py) => (x > 0.4 && x < 1.6 && py > y + 0.9 && py < y + 2.1 ? pane : null) });
  const ev = collect(['shatter', 'bullet']);
  const first = st.impactAt([1, y + 1.5, -8], 520, { kind: 'bullet', normal: [0, 1], dir: [0, -1] }).building;
  const again = st.impactAt([1.2, y + 1.4, -8], 520, { kind: 'bullet', normal: [0, 1], dir: [0, -1] }).building;
  const wall = st.impactAt([5, y + 1.4, -8], 520, { kind: 'bullet', normal: [0, 1], dir: [0, -1] }).building;
  ev.off();
  assert.equal(first.glass, true);
  assert.equal(first.penetrated, true);
  assert.equal(again.open, true);
  assert.equal(wall.glass, false);
  assert.equal(ev.seen.filter(e => e.type === 'shatter').length, 1);
  assert.equal(ev.seen.filter(e => e.type === 'bullet').length, 1);
  assert.equal(st.buildingDamage('w').panes, 1);
  assert.equal(st.buildingDamage('w').broken, 0);
  // Another player's copy: the pane op shatters the same pane, once, and never chips a wall.
  const other = town({ id: 'w' });
  const so = new DestructionState(other.world, { rng: seeded(6), glassAt: (b, x, py) => (x > 0.4 && x < 1.6 && py > y + 0.9 && py < y + 2.1 ? pane : null) });
  const seen = collect(['shatter', 'bullet']);
  assert.equal(so.applyRemote(['g', 'w', 1, y + 1.5, -8, 0, 1]), true);
  assert.equal(so.applyRemote(['g', 'w', 1, y + 1.5, -8, 0, 1]), false);
  assert.equal(so.applyRemote(['g', 'w', 5, y + 1.4, -8, 0, 1]), false);
  seen.off();
  assert.deepEqual(seen.seen.map(e => [e.type, e.remote]), [['shatter', true]]);
  assert.equal(so.buildingDamage('w').panes, 1);
});

test('ops from another player rebuild the same damage, idempotently, and junk is ignored', () => {
  const a = town({ id: 'm', depth: 12 });
  const b = town({ id: 'm', depth: 12 });
  const sa = state(a.world), sb = state(b.world);
  sa.registerFixtures([{ id: 'pole-1', type: 'pole', x: 0, z: -4 }]);
  sb.registerFixtures([{ id: 'pole-1', type: 'pole', x: 0, z: -4 }]);
  const ops = [];
  const q = (v) => Math.round(v * 100) / 100;
  const off = onDestruct('*', (e) => {
    if (e.state !== sa || e.remote) return;
    if (e.type === 'break') ops.push(['b', e.id, e.section, q(e.depth), q(e.y1 - sa.buildings.get(e.id).floor), e.kind]);
    if (e.type === 'fall') ops.push(['r', e.id, e.element, e.index]);
    if (e.type === 'collapse-start') ops.push(['c', e.id, e.style, q(e.origin[0]), q(e.origin[1]), e.kind]);
    if (e.type === 'fixture' && e.condition === 'down') ops.push(['f', e.id, q(e.dir[0]), q(e.dir[1]), e.kind]);
  });
  for (let x = -5; x <= 5; x += 2.2) sa.damageBuilding('m', [x, 1, -8], 3e5, 'vehicle', { normal: [0, 1] });
  sa.damageFixture('pole-1', [0, 1, -4], 2e5, 'vehicle', { dir: [0, -1] });
  for (let t = 0; t < 3; t += 0.05) sa.update(0.05);
  off();
  assert.ok(ops.some(o => o[0] === 'b') && ops.some(o => o[0] === 'f'));
  const remote = collect(['break', 'fixture']);
  for (const op of ops) assert.equal(sb.applyRemote(JSON.parse(JSON.stringify(op))), true, `applied ${op}`);
  remote.off();
  assert.ok(remote.seen.length && remote.seen.every(e => e.remote === true), 'events from ops are marked remote');
  assert.deepEqual(b.b.poly.map(p => p.map(v => +v.toFixed(3))), a.b.poly.map(p => p.map(v => +v.toFixed(3))));
  assert.equal(sb.buildingDamage('m').broken, sa.buildingDamage('m').broken);
  assert.equal(sb.fixtureState('pole-1'), 'down');
  // Again: nothing changes. Junk: ignored.
  for (const op of ops) assert.equal(sb.applyRemote(op), false);
  for (const junk of [null, 'b', ['b'], ['b', {}, 0], ['b', 'm', 999, 1, 2], ['r', 'm', 'attic', 0], ['x', 'm'], ['f', 'nope', 1, 0]]) {
    assert.equal(sb.applyRemote(junk), false);
  }
  // A collapse op brings it down here too.
  assert.equal(sb.applyRemote(['c', 'm', 'rubble', 0, -10, 'impact']), true);
  for (let t = 0; t < 12; t += 0.05) sb.update(0.05);
  assert.equal(b.b.poly.length, 0);
});

test('prepare works a building out ahead of damage without touching it; the first hit uses that record', () => {
  const { world, b } = town({ id: 'p' });
  let described = 0;
  const st = state(world, () => { described++; return null; });
  assert.equal(st.prepare('p'), true);
  assert.equal(described, 1);
  assert.equal(st.buildingDamage('p'), null);
  assert.equal(b.poly.length, 4);
  const sections = st.prepared.get('p').sections;
  st.damageBuilding('p', [0, 1, -8], 3e5, 'vehicle', { normal: [0, 1] });
  assert.equal(described, 1, 'not described again');
  assert.equal(st.buildings.get('p').sections, sections);
  assert.equal(st.prepare('nope'), false);
  assert.equal(st.indexBuildings(1), true);
});
