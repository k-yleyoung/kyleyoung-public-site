import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  CHILLICOTHE_CLUBHOUSE, GREEN_HILLS_CLUBHOUSE, INTERIOR, MULLIGANS, PROP_KINDS, layoutFor, canEnter, interiorEnv, interiorSightPitch,
  exitPoint, exteriorAccess, localToWorld, atExit,
} from '../../public/golf/js/interiors.js';
import { loadCityWorld, loadWorld, pointInPolygon } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { AVATAR, avatarStep, newAvatar, worldEnv } from '../../public/golf/js/avatar.js';
import { fightBlock } from '../../public/golf/js/roam-combat.js';
import { buildInterior, disposeInterior } from '../../public/golf/js/interior-view.js';
import { townStations } from '../../public/golf/js/town-stations.js';
import { BOWLING_DECK_LENGTH, PARK_CENTER } from '../../public/golf/js/venue-interiors.js';
import { makeWorld } from './helpers.mjs';
import { rect, seeded } from './combat-helpers.mjs';
import { DRIVE_CANOPIES } from '../../public/golf/js/drive-canopies.js';

const RADIUS = AVATAR.radius;
const KINDS = ['house', 'garage', 'shed', 'apartments', 'commercial', 'industrial', 'civic', 'clubhouse'];

/** A rotated rectangle footprint centred at (cx, cz), w along angle a. */
function box(cx, cz, w, d, a = 0) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, z]) => [cx + x * c - z * s, cz + x * s + z * c]);
}

/** An L-shaped footprint: a w x d rectangle missing a corner. */
function ell(cx, cz, w, d, a, cut) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const pts = [[-w / 2, -d / 2], [w / 2 - cut * w, -d / 2], [w / 2 - cut * w, -d / 2 + cut * d], [w / 2, -d / 2 + cut * d], [w / 2, d / 2], [-w / 2, d / 2]];
  return pts.map(([x, z]) => [cx + x * c - z * s, cz + x * s + z * c]);
}

/** Door 0.6 m outside the midpoint of edge i of a polygon, heading into the building. */
function doorOn(poly, i) {
  const [ax, az] = poly[i];
  const [bx, bz] = poly[(i + 1) % poly.length];
  const mx = (ax + bx) / 2;
  const mz = (az + bz) / 2;
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
  const cz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  let nx = bz - az;
  let nz = -(bx - ax);
  const l = Math.hypot(nx, nz);
  nx /= l;
  nz /= l;
  if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
  const x = mx + nx * 0.6;
  const z = mz + nz * 0.6;
  return [x, z, Math.atan2(-nx, nz)]; // heading pointing into the building: direction -n
}

const house = (more = {}) => ({ id: 7, poly: box(0, 0, 12, 9), height: 4, ridge: 6, roof: 'gable', kind: 'house', ...more });

/** Every grid cell (0.25 m) reachable from the entry with the avatar's radius. */
function flood(layout, env = interiorEnv(layout)) {
  const [W, D] = layout.size;
  const step = 0.25;
  const nx = Math.ceil(W / step) + 2;
  const nz = Math.ceil(D / step) + 2;
  const [ex, ez] = layout.entry;
  const si = Math.ceil((ex + W / 2) / step);
  const sj = Math.ceil((ez + D / 2) / step);
  const cell = (i, j) => [ex + (i - si) * step, ez + (j - sj) * step];
  const seen = new Uint8Array(nx * nz);
  assert.ok(!env.blocked(ex, ez, RADIUS), 'entry is blocked');
  const queue = [sj * nx + si];
  seen[queue[0]] = 1;
  const out = [];
  while (queue.length) {
    const k = queue.pop();
    const i = k % nx;
    const j = (k - i) / nx;
    out.push(cell(i, j));
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di;
      const b = j + dj;
      if (a < 0 || b < 0 || a >= nx || b >= nz || seen[b * nx + a]) continue;
      if (env.blocked(...cell(i + di / 2, j + dj / 2), RADIUS)) continue;
      seen[b * nx + a] = 1;
      if (!env.blocked(...cell(a, b), RADIUS)) queue.push(b * nx + a);
    }
  }
  return out;
}

function checkReachable(layout) {
  const cells = flood(layout);
  const [W, D] = layout.size;
  for (const [x, z] of cells) assert.ok(Math.abs(x) <= W / 2 && Math.abs(z) <= D / 2, 'escaped the box');
  for (const r of layout.rooms) {
    const inside = cells.some(([x, z]) => Math.abs(x - r.x) < r.w / 2 && Math.abs(z - r.z) < r.d / 2);
    if (!inside) return `room ${r.name} unreachable`;
  }
  const exit = layout.doors.find((d) => d.exit);
  if (!cells.some(([x, z]) => Math.hypot(x - exit.x, z - exit.z) < 1.0)) return 'exit unreachable';
  return null;
}

const overlap = (a, b, m = 0) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + m;

/** Distance from a point to a segment. */
function segDist(x, z, [ax, az, bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

function checkLayout(layout, building) {
  const [W, D] = layout.size;
  assert.ok(W > 0 && D > 0);
  // Rooms tile the box.
  let area = 0;
  for (const r of layout.rooms) {
    assert.ok(r.w > 0 && r.d > 0 && typeof r.name === 'string');
    assert.ok(Math.abs(r.x) + r.w / 2 <= W / 2 + 1e-6 && Math.abs(r.z) + r.d / 2 <= D / 2 + 1e-6, `${r.name} outside the box`);
    area += r.w * r.d;
  }
  assert.ok(Math.abs(area - W * D) < 1e-3, `rooms cover ${area} of ${W * D}`);
  for (let i = 0; i < layout.rooms.length; i++) for (let j = i + 1; j < layout.rooms.length; j++) {
    assert.ok(!overlap(layout.rooms[i], layout.rooms[j], -1e-6), 'rooms overlap');
  }
  // Exactly one exit; every door leaves a gap at least 0.95 m wide.
  assert.equal(layout.doors.filter((d) => d.exit).length, 1);
  for (const d of layout.doors) {
    assert.ok(d.width >= 0.95);
    const along = [Math.cos(d.heading), Math.sin(d.heading)]; // perpendicular to the crossing direction
    for (const t of [-0.475, 0, 0.475]) {
      const px = d.x + along[0] * t;
      const pz = d.z + along[1] * t;
      for (const w of layout.walls) assert.ok(segDist(px, pz, w) > 0.05, `door gap blocked at ${d.x},${d.z}`);
    }
  }
  // Props: known kinds, inside the box, never in front of or behind a door.
  for (const p of layout.props) {
    assert.ok(PROP_KINDS.includes(p.kind), p.kind);
    assert.ok(p.h > 0 && p.h <= 2.2);
    assert.ok(Math.abs(p.x) + p.w / 2 <= W / 2 + 1e-6 && Math.abs(p.z) + p.d / 2 <= D / 2 + 1e-6);
    for (const d of layout.doors) {
      const zone = { x: d.x, z: d.z, w: 2.2, d: 2.2 };
      assert.ok(!overlap(p, zone), `${p.kind} blocks a door`);
    }
  }
  // Fits the footprint's oriented box.
  if (building) {
    const poly = building.poly;
    const span = Math.max(...poly.flatMap((a) => poly.map((b) => Math.hypot(a[0] - b[0], a[1] - b[1]))));
    assert.ok(Math.hypot(W, D) <= span + 1e-6, 'interior larger than the footprint');
  }
}

test('layouts are deterministic', () => {
  assert.deepEqual(layoutFor(house(), 3), layoutFor(house(), 3));
  const variants = new Set([1, 2, 3, 4, 5, 6].map((s) => JSON.stringify(layoutFor(house(), s))));
  assert.ok(variants.size > 1);
});

test('a house has a living room, kitchen, hall, bedrooms and a bathroom', () => {
  const layout = layoutFor(house(), 1);
  checkLayout(layout, house());
  const names = layout.rooms.map((r) => r.name);
  for (const n of ['living room', 'kitchen', 'hall', 'bedroom', 'bathroom']) assert.ok(names.includes(n), n);
  const beds = names.filter((n) => n === 'bedroom').length;
  assert.ok(beds >= 1 && beds <= 2);
  assert.equal(layout.kind, 'house');
  assert.equal(layout.noWeapons, false);
  assert.ok(layout.props.some((p) => p.kind === 'bed'));
  assert.ok(layout.props.some((p) => p.kind === 'sofa'));
  assert.equal(checkReachable(layout), null);
});

test('garages and sheds are one room with shelves and a car-sized clear space', () => {
  for (const kind of ['garage', 'shed']) {
    const b = { id: kind, poly: box(0, 0, 7, 4.5), height: 3, kind };
    const layout = layoutFor(b, 2);
    checkLayout(layout, b);
    assert.equal(layout.rooms.length, 1);
    assert.ok(layout.props.some((p) => p.kind === 'shelf'));
    assert.ok(layout.parking, 'no parking space');
    assert.ok(layout.parking.w >= 2.2 && layout.parking.d >= 4.6 || layout.parking.d >= 2.2 && layout.parking.w >= 4.6);
    for (const p of layout.props) assert.ok(!overlap(p, layout.parking), `${p.kind} on the parking space`);
  }
});

test('apartments have a corridor and two flats', () => {
  const b = { id: 'apt', poly: box(0, 0, 18, 10), height: 8, kind: 'apartments' };
  const layout = layoutFor(b, 4);
  checkLayout(layout, b);
  const names = layout.rooms.map((r) => r.name);
  assert.equal(names.filter((n) => n === 'corridor').length, 1);
  assert.equal(names.filter((n) => n === 'flat').length, 2);
  const exit = layout.doors.find((d) => d.exit);
  const corridor = layout.rooms.find((r) => r.name === 'corridor');
  assert.ok(Math.abs(exit.x - corridor.x) <= corridor.w / 2 + 1e-6 && Math.abs(exit.z - corridor.z) <= corridor.d / 2 + 1e-6, 'exit not in the corridor');
  assert.equal(checkReachable(layout), null);
});

test('commercial and industrial have a floor, a counter and a back room', () => {
  for (const kind of ['commercial', 'industrial']) {
    const b = { id: kind, poly: box(0, 0, 20, 14), height: 5, kind };
    const layout = layoutFor(b, 5);
    checkLayout(layout, b);
    const names = layout.rooms.map((r) => r.name);
    assert.ok(names.includes(kind === 'commercial' ? 'shop floor' : 'open floor'), names.join());
    assert.ok(names.includes('back room'));
    assert.ok(layout.props.some((p) => p.kind === 'counter'));
    assert.equal(checkReachable(layout), null);
  }
});

test('civic buildings have a lobby and offices', () => {
  const b = { id: 'civ', poly: box(0, 0, 16, 12), height: 5, kind: 'civic' };
  const layout = layoutFor(b, 6);
  checkLayout(layout, b);
  const names = layout.rooms.map((r) => r.name);
  assert.ok(names.includes('lobby'));
  assert.ok(names.filter((n) => n === 'office').length >= 2);
  assert.equal(checkReachable(layout), null);
});

test('the clubhouse has a pro shop, dining room, bar and locker room, and no weapons', () => {
  const b = { id: 'club', poly: box(140, 190, 36, 22, 0.4), height: 6, kind: 'clubhouse' };
  const layout = layoutFor(b, 1);
  checkLayout(layout, b);
  assert.equal(layout.noWeapons, false); // weapons may be drawn in every interior but a school's (owner decision, Dec 2026)
  const names = layout.rooms.map((r) => r.name);
  for (const n of ['pro shop', 'dining room', 'bar', 'locker room']) assert.ok(names.includes(n), n);
  for (const k of ['counter', 'rack', 'table', 'bar', 'locker']) assert.ok(layout.props.some((p) => p.kind === k), k);
  assert.equal(checkReachable(layout), null);
});

test('huge buildings get a lobby-sized interior, not a hangar', () => {
  const b = { id: 'big', poly: box(0, 0, 80, 60), height: 9, kind: 'industrial' };
  const layout = layoutFor(b, 1);
  checkLayout(layout, b);
  assert.ok(layout.size[0] <= INTERIOR.maxSize[0] && layout.size[1] <= INTERIOR.maxSize[1], String(layout.size));
  assert.equal(checkReachable(layout), null);
});

test('X runs along the long side, and the size is the box less the walls', () => {
  const b = { id: 'rot', poly: box(30, -20, 6, 14, 0.7), height: 4, kind: 'house' };
  const layout = layoutFor(b, 1);
  assert.ok(Math.abs(layout.size[0] - (14 - 2 * INTERIOR.inset)) < 1e-6, String(layout.size));
  assert.ok(Math.abs(layout.size[1] - (6 - 2 * INTERIOR.inset)) < 1e-6, String(layout.size));
  // The interior's corners map inside the footprint.
  const [W, D] = layout.size;
  for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]]) {
    const [wx, wz] = localToWorld(layout, x, z);
    assert.ok(pointInPolygon(wx, wz, b.poly), `${wx},${wz}`);
  }
});

test('the exit door is on the wall that faces the real door', () => {
  for (let side = 0; side < 4; side++) {
    for (const a of [0, 0.5, 2, -1.2]) {
      const poly = box(10, 5, 13, 8, a);
      const b = house({ poly, door: doorOn(poly, side) });
      const layout = layoutFor(b, side + 1);
      const exit = layout.doors.find((d) => d.exit);
      const [wx, wz] = localToWorld(layout, exit.x, exit.z);
      // 0.6 m outside the wall plus the inset, and up to 0.9 m along if the door met an inside wall.
      assert.ok(Math.hypot(wx - b.door[0], wz - b.door[1]) < 1.5, `side ${side} angle ${a}: ${wx},${wz} vs ${b.door}`);
      const [px, pz, ph] = exitPoint(b);
      assert.deepEqual([px, pz], [b.door[0], b.door[1]]);
      assert.ok(Math.abs(Math.cos(ph - b.door[2] - Math.PI) - 1) < 1e-9, 'exit heading should face away from the building');
    }
  }
});

test('without a door, the exit is on the longest side and exitPoint matches it', () => {
  for (const a of [0, 0.3, 1.9]) {
    const b = { id: 'nd', poly: box(-40, 60, 15, 7, a), height: 4, kind: 'house' };
    const layout = layoutFor(b, 1);
    const exit = layout.doors.find((d) => d.exit);
    const [ex, ez] = localToWorld(layout, exit.x, exit.z);
    const [px, pz, ph] = exitPoint(b);
    assert.ok(!pointInPolygon(px, pz, b.poly), 'exit point inside the building');
    assert.ok(Math.hypot(ex - px, ez - pz) < 1.2, `${ex},${ez} vs ${px},${pz}`);
    // Long side: the exit lies 3.5 m (half the short side) from the centre, give or take the inset.
    assert.ok(Math.abs(Math.hypot(px + 40, pz - 60) - 4.1) < 0.05, String(Math.hypot(px + 40, pz - 60)));
    // Facing away from the building.
    const fx = Math.sin(ph);
    const fz = -Math.cos(ph);
    assert.ok(pointInPolygon(px - fx * 1.5, pz - fz * 1.5, b.poly));
  }
});

test('protected facilities stay closed and safe-zone buffers allow only residential entry', () => {
  const zone = { kind: 'playground', poly: rect(50, 50, 80, 80) };
  const world = makeWorld({ zones: [zone] });
  assert.equal(canEnter(world, house()), true);
  for (const kind of ['school', 'hospital', 'church', 'playground', 'childcare']) assert.equal(canEnter(world, house({ kind })), false, kind);
  const adjacent = house({ poly: box(44, 65, 8, 6), door: [50.6, 65, -Math.PI / 2] });
  assert.equal(canEnter(world, adjacent), true);
  assert.equal(canEnter(world, { ...adjacent, kind: 'commercial' }), false);
  assert.equal(canEnter(world, house({ poly: box(65, 65, 8, 6), kind: 'apartments' })), true);
  // Weapons can be drawn anywhere in free roam (a playground and interiors included); only
  // school grounds holster them, and a round of golf stays protected.
  const standing = { mode: 'foot', x: 50.6, z: 65 };
  assert.equal(fightBlock(standing, world), null);
  assert.equal(fightBlock({ ...standing, protected: true }, world)?.reason, 'golf');
  assert.equal(fightBlock({ ...standing, mode: 'golf' }, world)?.reason, 'golf');
  assert.equal(fightBlock({ ...standing, mode: 'vehicle' }, world)?.reason, 'vehicle');
  assert.equal(fightBlock({ mode: 'interior', x: 50.6, z: 65 }, world), null);
  const campus = makeWorld({ zones: [{ ...zone, kind: 'school', name: 'Test High School' }] });
  assert.equal(fightBlock(standing, campus)?.reason, 'zone');
  assert.equal(fightBlock({ mode: 'interior', x: 0, z: 0 }, world, { kind: 'school' })?.reason, 'zone');
  assert.equal(canEnter(world, house({ poly: box(0, 0, 3, 3.5), kind: 'shed' })), false, 'tiny');
  assert.equal(canEnter(world, house({ poly: box(0, 0, 4, 3.2), kind: 'shed' })), true);
  assert.equal(canEnter(world, house({ poly: box(0, 0, 4, 3.2), kind: 'shed', closed: true })), false);
  assert.equal(canEnter(world, null), false);
  assert.equal(canEnter(world, { poly: [[0, 0]], kind: 'house' }), false);
});

test('exterior access clears a blocked door and avoids occupied or wet ground', () => {
  const b = house({ door: [0, 5.1, 0] });
  const env = {
    blocked: (x, z) => Math.hypot(x, z - 5.1) < 0.6,
    waterAt: (x, z) => Math.abs(x) < 0.32 && z >= 5.6 ? { depth: 1 } : null,
  };
  const dry = exteriorAccess(b, env);
  assert.ok(dry);
  assert.equal(dry[2], Math.PI);
  assert.ok(!env.blocked(dry[0], dry[1]) && !env.waterAt(dry[0], dry[1]));
  const occupied = (x, z) => Math.hypot(x - dry[0], z - dry[1]) < 0.75;
  const alternate = exteriorAccess(b, env, occupied);
  assert.ok(alternate && !occupied(alternate[0], alternate[1]));
  assert.equal(exteriorAccess(b, { ...env, blocked: () => true }), null);
});

test('interiorEnv: flat floor, no water, walls and the box are solid', () => {
  const layout = layoutFor(house(), 1);
  const env = interiorEnv(layout);
  const [W, D] = layout.size;
  assert.equal(env.floorAt(0, 0), 0);
  assert.equal(env.waterAt(0, 0), null);
  assert.equal(env.inBounds(0, 0), true);
  assert.equal(env.inBounds(W, 0), false);
  for (const [x, z] of [[W / 2 + 0.5, 0], [0, -D / 2 - 0.5], [-W, -D], [NaN, 0]]) assert.equal(env.blocked(x, z, RADIUS), true);
  for (const w of layout.walls) assert.equal(env.blocked((w[0] + w[2]) / 2, (w[1] + w[3]) / 2, RADIUS), true);
  for (const p of layout.props) assert.equal(env.blocked(p.x, p.z, RADIUS), true);
  assert.equal(env.blocked(...layout.entry.slice(0, 2), RADIUS), false);
});

test('a wandering avatar never ends inside a wall or leaves the interior (20,000 steps)', () => {
  const rng = seeded(11);
  const layout = layoutFor({ id: 'club', poly: box(0, 0, 30, 18), height: 6, kind: 'clubhouse' }, 3);
  const env = interiorEnv(layout);
  const [W, D] = layout.size;
  let [x, z] = layout.entry;
  let h = layout.entry[2];
  let moved = 0;
  for (let n = 0; n < 20000; n++) {
    if (rng() < 0.05) h = rng() * 2 * Math.PI;
    const dx = Math.sin(h) * 0.08;
    const dz = -Math.cos(h) * 0.08;
    if (!env.blocked(x + dx, z + dz, RADIUS)) { x += dx; z += dz; moved++; }
    else if (!env.blocked(x + dx, z, RADIUS)) { x += dx; moved++; }
    else if (!env.blocked(x, z + dz, RADIUS)) { z += dz; moved++; }
    else h = rng() * 2 * Math.PI;
    assert.ok(!env.blocked(x, z, RADIUS));
    assert.ok(Math.abs(x) < W / 2 && Math.abs(z) < D / 2);
  }
  assert.ok(moved > 10000);
});

test('atExit is true only near the exit door', () => {
  const layout = layoutFor(house(), 1);
  const exit = layout.doors.find((d) => d.exit);
  assert.equal(atExit(layout, exit.x, exit.z), true);
  assert.equal(atExit(layout, ...layout.entry.slice(0, 2)), true);
  assert.equal(atExit(layout, -exit.x * 0.1, -exit.z), false);
});

test('reachability sweep: every room and the exit are reachable for hundreds of random footprints', () => {
  const rng = seeded(2026);
  let ok = 0;
  const failures = [];
  const N = 320;
  for (let n = 0; n < N; n++) {
    const kind = KINDS[n % KINDS.length];
    const big = kind === 'commercial' || kind === 'industrial' || kind === 'civic' || kind === 'clubhouse' || kind === 'apartments';
    const w = big ? 6 + rng() * 50 : 3.2 + rng() * 16;
    const d = big ? 5 + rng() * 30 : 3.2 + rng() * 10;
    const a = rng() * 2 * Math.PI;
    const poly = rng() < 0.3 ? ell(rng() * 100, rng() * 100, w, d, a, 0.2 + rng() * 0.3) : box(rng() * 100, rng() * 100, w, d, a);
    const b = { id: `b${n}`, poly, height: 3 + rng() * 6, kind };
    if (rng() < 0.6) b.door = doorOn(poly, Math.floor(rng() * poly.length));
    const layout = layoutFor(b, Math.floor(rng() * 1e6));
    checkLayout(layout, b);
    const problem = checkReachable(layout);
    if (problem) failures.push(`${kind} ${w.toFixed(1)}x${d.toFixed(1)}: ${problem}`);
    else ok++;
  }
  assert.deepEqual(failures, []);
  assert.equal(ok, N);
});

const MAP_DATA = new URL('../../public/golf/data2/', import.meta.url);
test('every accessible v2 building has a clear exterior, a walkable entry and reachable furnished rooms', {
  skip: !existsSync(new URL('course.json', MAP_DATA)),
}, async () => {
  const fsFetch = async (url) => new Response(readFileSync(new URL(String(url).split('/').at(-1), MAP_DATA)));
  const world = await loadWorld('/d/', null, fsFetch);
  const outside = worldEnv(world);
  const residential = world.course.buildings.filter((b) => b.kind === 'house' || b.kind === 'apartments');
  assert.ok(residential.length > 750, 'the fixture should include the wider neighborhood');
  for (const b of residential) assert.ok(canEnter(world, b), `residence ${b.id} is closed`);
  for (const b of world.course.buildings.filter(b => canEnter(world, b))) {
    const label = `building ${b.id}`;
    assert.ok(canEnter(world, b), `${label} is closed`);
    const exit = exteriorAccess(b, outside);
    assert.ok(exit, `${label} has no clear exterior position`);
    assert.ok(!outside.blocked(exit[0], exit[1], RADIUS) && !outside.waterAt(exit[0], exit[1]), `${label} exterior is obstructed`);
    const layout = layoutFor(b, b.id >>> 0);
    assert.equal(checkReachable(layout), null, label);
    const [x, z, heading] = layout.entry;
    const env = interiorEnv(layout);
    const avatar = newAvatar([x, z], heading, env);
    for (let i = 0; i < 30; i++) {
      avatarStep(avatar, { move: [Math.sin(heading), -Math.cos(heading)] }, env, 1 / 60);
    }
    assert.ok(Math.hypot(avatar.x - x, avatar.z - z) >= 0.7, `${label} front step is obstructed`);
  }
  for (const b of world.course.buildings.filter((b) => ['school', 'hospital', 'church'].includes(b.kind))) {
    assert.equal(canEnter(world, b), false, `${b.kind} ${b.id} should remain closed`);
  }
});

test('published roofs have collision and clear approaches and agree with the map used for home claims', {
  skip: !existsSync(new URL('course.json', MAP_DATA)),
}, async () => {
  const fsFetch = async u => new Response(readFileSync(new URL(String(u).split('/').at(-1), MAP_DATA)));
  const world = await loadWorld('/d/', null, fsFetch);
  const raw = JSON.parse(readFileSync(new URL('course.json', MAP_DATA)));
  const surveyed = raw.buildings.filter(b => b.source === 'USA Structures');
  assert.ok(surveyed.length > 0, 'published surveyed building set');
  const ids = raw.buildings.map(b => b.id);
  assert.equal(new Set(ids).size, ids.length);
  // A canopy over a drive stands on its own posts instead of inside its building (drive-canopies.js); nobody can claim it.
  const canopies = new Set(DRIVE_CANOPIES.map(c => c.id));
  assert.equal(world.course.buildings.filter(b => !canopies.has(b.id)).length, raw.buildings.length);
  for (const roof of surveyed) {
    const cx = roof.poly.reduce((sum, p) => sum + p[0], 0) / roof.poly.length;
    const cz = roof.poly.reduce((sum, p) => sum + p[1], 0) / roof.poly.length;
    const b = world.buildingAt(cx, cz);
    assert.ok(b, 'missing surveyed roof ' + roof.id);
    assert.ok(ids.includes(b.id), 'claimable and playable data share building ' + b.id);
    assert.equal(world.surfaceAt(cx, cz), SURFACE.BUILDING, 'roof collision ' + roof.id);
    if (!b.closed) assert.ok(exteriorAccess(b, worldEnv(world)), 'no exterior approach ' + b.id);
  }
  const landmark = name => world.course.buildings.find(b => b.venue === name);
  for (const [name, prop] of [['cinema', 'screen'], ['bowling alley', 'bowling-lane'], ['laundromat', 'washer'], ['drive-in', 'booth']]) {
    const b = landmark(name);
    assert.ok(b && canEnter(world, b), name + ' should be enterable');
    const l = layoutFor(b, b.id);
    assert.ok(l.props.some(p => p.kind === prop), name + ' should contain ' + prop);
  }
  const museum = landmark('museum');
  assert.ok(canEnter(world, museum));
  assert.equal(layoutFor(museum, museum.id).noWeapons, false); // weapons may be drawn in every interior but a school's (owner decision, Dec 2026)
  assert.equal(layoutFor({ ...museum, kind: 'school' }, museum.id).noWeapons, true);
  const alley = landmark('bowling alley');
  assert.equal(alley.venueName, 'The Fast Lane');
  const bowling = layoutFor(alley, alley.id);
  assert.ok(bowling.rooms.some(r => r.name === 'sports grill') && bowling.props.some(p => p.kind === 'arcade-cabinet'));
  const movie = landmark('cinema');
  assert.ok(layoutFor(movie, movie.id).rooms.some(r => r.name === 'cinema lobby'));
});

test('Fast Lane keeps the concourse, Jerseys bar and every activity reachable', {
  skip: !existsSync(new URL('course.json', MAP_DATA)),
}, async () => {
  const fromMap = async path => new Response(readFileSync(new URL(path.slice(3), MAP_DATA)));
  const world = await loadWorld('/d/', null, fromMap);
  const building = world.course.buildings.find(row => row.venueName === 'The Fast Lane');
  assert.ok(building && canEnter(world, building));
  const layout = layoutFor(building, building.id);
  const lanes = layout.props.filter(prop => prop.kind === 'bowling-lane');
  assert.equal(lanes.length, 24);
  for (const lane of lanes) assert.equal(Math.max(lane.w, lane.d), BOWLING_DECK_LENGTH);
  assert.equal(layout.props.filter(prop => prop.kind === 'bowling-return').length, 12);
  assert.ok(layout.props.filter(prop => prop.kind === 'bowling-concourse-seat').length >= 10);
  assert.equal(layout.props.filter(prop => prop.kind === 'bowling-ball-rack').length, 2);
  assert.ok(layout.props.some(prop => prop.kind === 'bar' && prop.w >= 4));
  assert.equal(layout.props.filter(prop => prop.kind === 'bar-stool').length, 4);
  assert.equal(layout.props.filter(prop => prop.kind === 'dining-set').length, 2);

  const env = interiorEnv(layout);
  const cells = flood(layout, env);
  assert.ok(cells.some(([x, z]) => atExit(layout, x, z)));
  const stations = townStations(building, layout, env);
  assert.equal(stations.filter(station => station.id === 'bowling').length, 24);
  for (const id of ['take', 'river', 'signal', 'hoops', 'pool', 'grill']) {
    assert.ok(stations.some(station => station.id === id), id);
  }
  for (const station of stations) {
    assert.ok(cells.some(([x, z]) => Math.hypot(x - station.x, z - station.z) <= .32), station.label);
  }
  const mesh = buildInterior(layout);
  try {
    mesh.traverse(child => {
      if (!child.isMesh) return;
      for (const attribute of Object.values(child.geometry.attributes)) {
        assert.ok(attribute.array.length > 0 && attribute.array.every(Number.isFinite), child.name);
      }
    });
  } finally {
    disposeInterior(mesh);
  }
});

test('the mapped Country Club and Park Center load their furnished interiors from their public doors', {
  skip: !existsSync(new URL('course.json', MAP_DATA)),
}, async () => {
  const disk = async url => new Response(readFileSync(new URL(url)));
  const world = await loadWorld(MAP_DATA.href, null, disk);
  const clubhouse = world.course.buildings.find(b => b.kind === 'clubhouse');
  const center = world.course.buildings.find(b => b.venueName === 'Park Center');
  const outside = worldEnv(world);
  for (const [building, profile, props] of [
    [clubhouse, CHILLICOTHE_CLUBHOUSE, ['banquet-table', 'lounge-table', 'folding-screen']],
    [center, PARK_CENTER, ['showroom-sofa', 'tuxedo-form', 'plate-loaded-press', 'shoe-island']],
  ]) {
    assert.ok(building?.door && canEnter(world, building), profile);
    assert.deepEqual(exteriorAccess(building, outside)?.slice(0, 2), building.door.slice(0, 2));
    const layout = layoutFor(building, building.id);
    assert.equal(layout.profile, profile);
    assert.equal(checkReachable(layout), null);
    for (const kind of props) assert.ok(layout.props.some(prop => prop.kind === kind), kind);

    const env = interiorEnv(layout);
    const cells = flood(layout, env);
    if (profile === CHILLICOTHE_CLUBHOUSE) {
      assert.ok(layout.rooms.some(room => room.name === MULLIGANS));
      const shop = layout.rooms.find(room => room.name === 'pro shop');
      const counter = layout.props.find(prop => prop.kind === 'counter' && overlap(prop, shop));
      assert.ok(counter && cells.some(([x, z]) => Math.hypot(x - counter.x, z - counter.z) <= 2.3));
    } else {
      const stations = townStations(building, layout, env);
      assert.deepEqual(stations.map(station => station.id), ['swatches', 'fitting', 'lift', 'shoes']);
      for (const station of stations) {
        assert.ok(cells.some(([x, z]) => Math.hypot(x - station.x, z - station.z) <= .32), station.label);
      }
    }

    const mesh = buildInterior(layout);
    try {
      const ceiling = mesh.getObjectByName('Public room ceilings and lights');
      assert.ok(ceiling?.geometry.getAttribute('position').count > 0);
    } finally {
      disposeInterior(mesh);
    }
  }
});

test('indoor orbit clears foreground walls and tall shop fixtures while keeping a clear doorway at the chosen pitch', () => {
  const focus = [0, 1.1, 0], pitch = 0.25;
  const room = {walls:[[-2,1,2,1]], doors:[], props:[]};
  assert.ok(interiorSightPitch(room,focus,0,pitch,8) > 1);
  assert.equal(interiorSightPitch(room,focus,Math.PI,pitch,8), pitch);
  room.walls = [[-3,1,-.6,1],[.6,1,3,1]];
  room.doors = [{x:0,z:1,heading:Math.PI,width:1.2}];
  assert.equal(interiorSightPitch(room,focus,0,pitch,8),pitch);
  assert.ok(interiorSightPitch(room,focus,0,.85,8)>.85);
  room.props = [{x:0,z:2,w:1,d:.6,h:1.95}];
  assert.ok(interiorSightPitch(room,focus,0,pitch,8)>pitch);
  assert.equal(interiorSightPitch(room,focus,0,pitch,1.3),pitch);
});


test('both mapped clubhouses open the correct pro shop from a walkable door and reach check-in', async () => {
  const disk = async url => new Response(readFileSync(new URL(url)));
  const world = await loadCityWorld(MAP_DATA.href, null, disk);
  const outside = worldEnv(world);
  for (const [id, course, profile] of [[382, 'country-club', CHILLICOTHE_CLUBHOUSE],
    [254834908, 'green-hills', GREEN_HILLS_CLUBHOUSE]]) {
    const building = world.course.buildings.find(b => b.id === id);
    assert.equal(building.kind, 'clubhouse');
    assert.equal(building.golfClub, course);
    assert.ok(canEnter(world, building));
    const exit = exteriorAccess(building, outside);
    assert.ok(exit && Math.hypot(exit[0]-building.door[0],exit[1]-building.door[1]) < .55);
    const layout = layoutFor(building, id);
    assert.equal(layout.profile, profile);
    assert.equal(checkReachable(layout), null);
    const shop = layout.rooms.find(q => q.name === 'pro shop');
    const desk = layout.props.find(p => p.kind === 'counter' && overlap(p, shop));
    assert.ok(desk && flood(layout).some(([x,z]) => Math.hypot(x-desk.x,z-desk.z) <= 2.3));
    if (id === 254834908) {
      const snack = layout.rooms.find(q => q.name === 'snack bar');
      assert.ok(layout.props.some(p => p.kind === 'bar' && overlap(p, snack)));
    }
  }
});
