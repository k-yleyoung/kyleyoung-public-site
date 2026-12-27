// The streets the road map has beside their real place lie where the aerial shows them, with their junctions, ground and lawns.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { LINE_SURVEY, moveLines, redrawStreets } from '../../public/golf/js/street-lines.js';
import { SURFACE, ownGround } from '../../public/golf/js/config.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { buildLanes } from '../../public/golf/js/traffic.js';
import { ALLEY_SURVEY } from '../../public/golf/js/alley-lines.js';
import { DRIVE_CANOPIES, openDriveCanopies } from '../../public/golf/js/drive-canopies.js';
import { POSTS, movePosts } from '../../public/golf/js/roadside-posts.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async (path) => new Response(await readFile(new URL(path.slice(3), data))));
const distance = (pts, x, z) => Math.min(...pts.slice(1).map(([bx, bz], i) => {
  const [ax, az] = pts[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}));
/** Where the streets of these ids cross the line `along = t` near `near`. */
const crossing = (roads, { ids, across, near, within = 45 }, t) => {
  const k = across === 'x' ? 1 : 0, hits = [];
  for (const { id, pts } of roads) if (ids.includes(id)) for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (a[k] === b[k] || (a[k] - t) * (b[k] - t) > 0) continue;
    const c = a[1 - k] + (b[1 - k] - a[1 - k]) * (t - a[k]) / (b[k] - a[k]);
    if (near === undefined || Math.abs(c - near) < within) hits.push(c);
  }
  return hits.length ? hits.sort((p, q) => Math.abs(p - (near ?? p)) - Math.abs(q - (near ?? q)))[0] : null;
};

test('every surveyed stretch lies as far beside the road map as it was measured', () => {
  let checked = 0;
  const before = world.course.movedStreets.map(({ index, was }) => ({ id: world.course.roads[index].id, pts: was }));
  for (const row of [...LINE_SURVEY, ...ALLEY_SURVEY]) {
    assert.ok(row.shift.every(([t, d], i, all) => Math.abs(d) <= 4 && (!i || t > all[i - 1][0])), `${row.street}: places in order, no move past 4 m`);
    // The move runs out along the street, or goes on to where the street ends.
    for (const [[t, d], on] of [[row.shift[0], -1], [row.shift.at(-1), 1]]) assert.ok(!d || crossing(before, row, t + on) == null, `${row.street} jumps back at ${t}`);
    for (const [t, d] of row.shift.slice(1, -1)) {
      const was = crossing(before, row, t), is = crossing(world.course.roads, row, t);
      if (was == null || is == null) continue;
      assert.ok(Math.abs(is - was - d) < .45, `${row.street} at ${t}: ${(is - was).toFixed(2)} m, measured ${d}`);
      checked++;
    }
  }
  assert.ok(checked > 300, `${checked} places`);
});

test('moved streets and the side streets on them still meet at their junctions', () => {
  const moved = world.course.movedStreets;
  assert.ok(moved.length > 150, `${moved.length} pieces`);
  const ends = new Set(moved.flatMap(({ index }) => [world.course.roads[index].a, world.course.roads[index].b]));
  let met = 0;
  for (const road of world.course.roads) for (const [j, p] of [[road.a, road.pts[0]], [road.b, road.pts.at(-1)]]) {
    if (!(j >= 0) || !ends.has(j)) continue;
    const at = world.course.junctions[j];
    if (road.id === 550181766 || road.id === 550181767) continue; // the one-way pair keeps its own middle (straightenPair)
    assert.ok(Math.hypot(at[0] - p[0], at[1] - p[1]) < .05, `${road.name || road.id} ends beside junction ${j}`);
    met++;
  }
  assert.ok(met > 400, `${met} ends`);
});

test('the ground under a moved street is road, and the strip it left is not', () => {
  const roads = world.course.roads.filter(({ kind, pts }) => pts?.length > 1 && !['footway', 'path', 'steps', 'cycleway'].includes(kind));
  let on = 0, left = 0, stale = [];
  for (const { index, was, width } of world.course.movedStreets) {
    const { pts, width: now, name, id } = world.course.roads[index];
    for (let i = 1; i < pts.length; i++) for (const u of [.25, .5, .75]) {
      const [a, b] = [pts[i - 1], pts[i]], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 8) continue;
      for (const side of [-1, 0, 1]) {
        const e = side * (now / 2 - .8), x = a[0] + (b[0] - a[0]) * u - (b[1] - a[1]) / length * e, z = a[1] + (b[1] - a[1]) * u + (b[0] - a[0]) / length * e;
        assert.equal(world.streetSurfaceAt(x, z), SURFACE.ROAD, `${name || id} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
        on++;
      }
    }
    for (let i = 1; i < was.length; i++) {
      const [a, b] = [was[i - 1], was[i]], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 8) continue;
      for (const side of [-1, 1]) {
        const e = side * (width / 2 - .3), x = (a[0] + b[0]) / 2 - (b[1] - a[1]) / length * e, z = (a[1] + b[1]) / 2 + (b[0] - a[0]) / length * e;
        if (roads.some((road) => distance(road.pts, x, z) < road.width / 2 + 1)) continue;
        left++;
        if (world.surfaceAt(x, z) === SURFACE.ROAD) stale.push(`${name || id} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      }
    }
  }
  assert.ok(on > 1500 && left > 40, `${on} places on, ${left} beside`);
  assert.deepEqual(stale, []);
});

test('another map is left alone, and a ground map is copied before it changes', () => {
  const roads = [{ id: 1, kind: 'residential', width: 7, a: 0, b: 1, pts: [[0, 0], [100, 0]] }, { id: 2, kind: 'residential', width: 6, a: 1, b: -1, pts: [[100, 0], [100, 60]] }];
  const course = { roads, junctions: [[0, 0], [100, 0]] };
  assert.equal(moveLines(course, roads), roads);
  assert.equal(course.movedStreets, undefined);
  const land = new Uint8Array(120 * 40), grid = { x0: -10, z0: -20, cell: 1, w: 120, h: 40 };
  for (let j = 17; j < 24; j++) land.fill(SURFACE.ROAD, j * 120, (j + 1) * 120);
  assert.equal(redrawStreets(course, grid, land), land);
  const table = [{ street: 'x', ids: [1], across: 'z', near: 0, shift: [[-30, 0], [20, 2], [130, 2], [160, 0]] }], junctions = course.junctions;
  course.roads = moveLines(course, roads, table);
  assert.deepEqual(roads[0].pts, [[0, 0], [100, 0]]); assert.deepEqual(junctions[1], [100, 0]);
  assert.deepEqual(course.junctions[1], [100, 2]); assert.deepEqual(course.roads[1].pts, [[100, 2], [100, 60]]);
  assert.deepEqual(course.roads[0].pts[1], [20, 2], 'a bend where the shift ends');
  const before = land.slice(), next = redrawStreets(course, grid, land);
  assert.notEqual(next, land); assert.deepEqual(land, before);
  const at = (x, z) => next[(z + 20) * 120 + x + 10];
  assert.equal(at(60, 5), SURFACE.ROAD); assert.equal(at(60, -3), SURFACE.ROUGH);
  const mine = ownGround(land.slice()); assert.equal(redrawStreets(course, grid, mine), mine, 'a map made here is corrected in place');
});

test('no building reaches into a roadway anywhere on the map', () => {
  // Herriman Street ran 1.8 m deep through the corner of a house, and a car stood there for 50 minutes. Either the street
  // or the outline is wrong at such a place: street-lines.js, alley-lines.js and street-widths.js, or drive-canopies.js.
  const found = new Map();
  let places = 0;
  for (const { id, name, kind, pts, width } of world.course.roads) {
    if (!(pts?.length > 1) || ['footway', 'path', 'steps', 'cycleway'].includes(kind)) continue;
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      for (let s = 0; s <= length; s += .5) for (const e of [-1, -.75, -.4, 0, .4, .75, 1]) {
        const out = e * (width / 2 - .1), x = a[0] + (b[0] - a[0]) * s / length - (b[1] - a[1]) / length * out, z = a[1] + (b[1] - a[1]) * s / length + (b[0] - a[0]) / length * out;
        places++;
        const building = world.buildingAt(x, z);
        if (!building) continue;
        const key = `${name || kind} ${id}, building ${building.id}`, deep = width / 2 - Math.abs(out);
        if (!(found.get(key)?.deep >= deep)) found.set(key, { deep, at: `${deep.toFixed(1)} m at ${x.toFixed(1)}, ${z.toFixed(1)}` });
      }
    }
  }
  assert.ok(places > 1e6, `${places} places`);
  assert.deepEqual([...found].map(([key, { at }]) => `${key}: ${at}`), []);
});

test('cars keep to the paving of a street drawn narrower than the map has it', () => {
  const lanes = buildLanes(world.course.roads, world.course.junctions);
  let checked = 0;
  for (const { segment, pts } of lanes) {
    const road = world.course.roads[segment];
    if (!road.laneWidth || !(road.width < 5.5)) continue;
    for (const [x, z] of pts.slice(2, -2)) assert.ok(distance(road.pts, x, z) + .95 <= road.width / 2 + .16, `${road.name || road.id} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    checked++;
  }
  assert.ok(checked >= 12, `${checked} lanes`);
});

test('a drive under a canopy is open, with its posts beside the lane', () => {
  for (const { of, id, posts } of DRIVE_CANOPIES) {
    const cover = world.course.buildings.find((b) => b.id === id);
    assert.equal(cover?.kind, 'carport', `${of}`);
    assert.equal(world.buildingAt(...[0, 1].map((k) => cover.poly.reduce((sum, p) => sum + p[k], 0) / cover.poly.length), true)?.id, id);
    for (const [x, z] of posts) assert.ok(world.course.roads.every((road) => ['footway', 'path', 'steps', 'cycleway'].includes(road.kind) || distance(road.pts, x, z) > road.width / 2 + .2), `${of}: ${x}, ${z}`);
  }
  const other = { buildings: [{ id: 92, poly: [[0, 0], [9, 0], [9, 9]] }] }, { buildings } = other;
  assert.equal(openDriveCanopies(other).buildings, buildings, 'another map is left alone');
});

test('poles, lamps and hydrants stand beside the streets that moved or are wider, and the wires with them', () => {
  const changed = new Set(world.course.movedStreets.map(({ index }) => index));
  let near = 0;
  for (const { type, x, z, id } of world.course.surveyedStreetProps) {
    if (!POSTS.has(type)) continue;
    for (const index of changed) {
      const road = world.course.roads[index], [ax, az] = road.pts[0], [bx, bz] = road.pts.at(-1), room = road.width + 200;
      if (x < Math.min(ax, bx) - room || x > Math.max(ax, bx) + room || z < Math.min(az, bz) - room || z > Math.max(az, bz) + room) continue;
      const gap = distance(road.pts, x, z) - road.width / 2;
      if (gap < 3) near++;
      assert.ok(gap > .1, `${id ?? type} at ${x.toFixed(1)}, ${z.toFixed(1)}: ${gap.toFixed(2)} m from ${road.name || road.id}`);
    }
  }
  assert.ok(near > 60, `${near} posts`);
  const pole = { type: 'pole', x: 1, z: 0, prev: null }, next = { type: 'pole', x: 1, z: 40, prev: pole }, lamp = { type: 'light', x: 1, z: 0 };
  const [a, b, c] = movePosts([pole, next, lamp], (x, z) => (z < 10 ? [x + 2, z] : null));
  assert.deepEqual([a.x, b.x, c.x], [3, 1, 3]); assert.equal(b.prev, a); assert.equal(pole.x, 1);
});

test('traffic keeps its wheels on the paving of the ground map, on every street', () => {
  let off = 0, all = 0;
  const worst = new Map();
  for (const lane of buildLanes(world.course.roads, world.course.junctions, world.course.bounds)) for (let i = 1; i < lane.pts.length; i++) {
    const [ax, az] = lane.pts[i - 1], dx = lane.pts[i][0] - ax, dz = lane.pts[i][1] - az, l = Math.hypot(dx, dz);
    for (let s = 1; s < l; s += 3) {
      all++;
      if (world.surfaceAt(ax + dx * s / l - dz / l * .85, az + dz * s / l + dx / l * .85) === SURFACE.ROAD) continue;
      off++;
      worst.set(lane.roadId, (worst.get(lane.roadId) ?? 0) + 1);
    }
  }
  assert.ok(all > 45000);
  assert.ok(off < all * .01, `${off} of ${all} places: ${JSON.stringify([...worst].sort((a, b) => b[1] - a[1]).slice(0, 8))}`);
});
