// The survey's crowns at their real reach (veg-crown-survey.js), crown starts and closed woods (veg-trees.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SURFACE } from '../../public/golf/js/config.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { crownStart, grownTree, residentialCrownLookup } from '../../public/golf/js/residential-photo-trees.js';
import { CROWN_REACH, MEASURED_REACH, ROADSIDE_UNKNOWN, SURVEYED_POLES, WALL_RETURNS, WOODS_GAPS, trueCrowns } from '../../public/golf/js/veg-crown-survey.js';
import { treeHome } from '../../public/golf/js/tree-steps.js';
import { EVERGREENS, FALSE_RETURNS, LEAF_DROPPERS, MISSED_CROWNS, MOWN_ROWS, PHOTO_THICKETS, THICKET_REACH } from '../../public/golf/js/veg-survey-check.js';

const { groundContext } = await import('../../public/golf/js/grass.js');
const { thicketChunk } = await import('../../public/golf/js/veg-hedges.js');
const { crownFoot, leafAlbedo, woodsGrid } = await import('../../public/golf/js/veg-trees.js');
const { SPECIES } = await import('../../public/golf/js/veg-species.js');
const { Color } = await import('three');
const data = new URL('../../public/golf/data2/', import.meta.url);
const city = () => loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const { floor } = CROWN_REACH;
CROWN_REACH.floor = 0;
const before = await city();
CROWN_REACH.floor = floor;
const after = await city();
// A trunk that a street's real line runs over steps back on to the verge (roadside-posts.js); it counts here where the survey has it.
const list = w => { const home = treeHome(w.course); return Array.from({ length: w.trees.length / 5 }, (_, i) => { const [x, z, ...rest] = w.trees.subarray(i * 5, i * 5 + 5); return { id: w.treeSourceIds[i], row: [...home(x, z), ...rest] }; }); };
const old = list(before), now = list(after), at = (rows, step) => new Set(Array.from({ length: rows.length / step }, (_, i) => rows[i * step] + ',' + rows[i * step + 1]));
const spot = ({ row: [x, z] }) => Math.floor(x) + ',' + Math.floor(z);
const poles = at(SURVEYED_POLES, 2), profile = residentialCrownLookup(after.course);
const reasons = new Map(Object.entries(FALSE_RETURNS).flatMap(([why, rows]) => [...at(rows, 2)].map(k => [k, why])));
const shedding = at(LEAF_DROPPERS, 2), evergreen = new Map(Object.entries(EVERGREENS).flatMap(([id, rows]) => [...at(rows, 2)].map(k => [k, id])));
const byHand = at([...before.course.treeSpecies ?? [], ...before.course.photoTrees ?? []].flatMap(r => [Math.floor(r[0]), Math.floor(r[1])]), 2);

// Metres from a point to the nearest building wall within reach, and that building's ridge.
const beside = (x, z, reach = WALL_RETURNS.reach) => {
  let near = [Infinity, 0];
  for (const b of after.course.buildings) for (const [i, [ax, az]] of (b.poly ?? []).entries()) {
    if (Math.abs(ax - x) > 400 || Math.abs(az - z) > 400) break;
    const [bx, bz] = b.poly[(i + 1) % b.poly.length], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(x - ax - t * dx, z - az - t * dz);
    if (d < reach && (d < near[0] || b.ridge > near[1])) near = [d, Math.max(near[1], b.ridge)];
  }
  return near;
};

test('poles, roof edges and checked false returns go, every other tree keeps its place, height, order and id, and no crown shrinks', () => {
  const left = new Map(now.map(t => [t.id, t]));
  let last = -1, wasPole = 0, wasRoof = 0, wasFalse = 0;
  for (const t of old) {
    const u = left.get(t.id);
    if (!u) {
      const why = reasons.get(spot(t));
      // A laser crown profile means a real crown was measured: such a tree goes only with its own reason in the checked list.
      if (profile(...t.row)) assert.ok(why, `${t.row} has a crown profile and no reason to go`);
      if (why) {
        assert.ok(t.id < 0x40000000 && !byHand.has(spot(t)), String(t.row));
        const inside = after.buildingAt(t.row[0], t.row[1]), [d, ridge] = beside(t.row[0], t.row[1], 3.2);
        if (why === 'roof') assert.ok((inside || d < 3.2) && t.row[2] <= Math.max(ridge, inside?.ridge ?? 0) + 2.1, `${t.row} is no roof edge`);
        if (why === 'pole') assert.ok(t.row[3] <= 2.5, `${t.row} is too wide for a pole`);
        // A second mark on one crown: the taller tree it belongs to stays, and its reach covers the spot.
        if (why === 'double') assert.ok(now.some(o => o.row[2] > t.row[2] && Math.hypot(o.row[0] - t.row[0], o.row[1] - t.row[1]) < o.row[3] * 1.2), `${t.row} is no double`);
        wasFalse++;
        continue;
      }
      if (poles.has(spot(t))) { wasPole++; continue; }
      // Within a stride of a wall, small, and no higher than its roof.
      const [d, ridge] = beside(t.row[0], t.row[1]);
      assert.ok(d < WALL_RETURNS.reach && t.row[3] <= WALL_RETURNS.radius && t.row[2] <= ridge + WALL_RETURNS.above, String(t.row));
      wasRoof++;
      continue;
    }
    assert.deepEqual(u.row.slice(0, 3), t.row.slice(0, 3));
    const kind = t.id >= 0x40000000 || byHand.has(spot(t)) ? t.row[4] : evergreen.has(spot(t)) ? 1 : shedding.has(spot(t)) ? 0 : t.row[4];
    assert.equal(u.row[4], kind, String(t.row));
    assert.ok(u.row[3] >= t.row[3], String(t.row));
    const k = now.indexOf(u, last + 1);
    assert.ok(k > last, 'order');
    last = k;
  }
  assert.ok(wasPole > poles.size * .8, `${wasPole} of ${poles.size}`);
  assert.equal(wasFalse, reasons.size);
  assert.ok(wasRoof > 900 && wasRoof < 1300, String(wasRoof));
});

test('trees that a photo module placed, shaped or named are left alone', () => {
  const theirs = new Set([before.course.treeCrownProfiles, before.course.treeSpecies, before.course.photoTrees].flatMap(r => r ?? []).map(r => Math.floor(r[0]) + ',' + Math.floor(r[1])));
  const was = new Map(old.map(t => [t.id, t.row]));
  let checked = 0;
  for (const t of now) if (theirs.has(spot(t)) && (byHand.has(spot(t)) || !evergreen.has(spot(t)))) { assert.deepEqual(t.row, was.get(t.id)); checked++; }
  const left = new Set(now.map(spot));
  for (const t of old) if (byHand.has(spot(t)) && !poles.has(spot(t))) assert.ok(left.has(spot(t)), String(t.row));
  assert.ok(checked > 1500, String(checked));
  // A laser crown profile is found by its tree's listed radius: every one that matched still does.
  // Only a checked false return is gone, and only a checked evergreen has changed its kind.
  const here = new Map(now.map(t => [t.id, t.row])), fitted = old.filter(t => profile(...t.row) && !poles.has(spot(t)) && !reasons.has(spot(t)) && !evergreen.has(spot(t)));
  for (const t of old) if (profile(...t.row) && evergreen.has(spot(t))) assert.deepEqual(here.get(t.id)?.slice(0, 3), t.row.slice(0, 3));
  assert.ok(fitted.length > 9000, String(fitted.length));
  for (const t of fitted) assert.deepEqual(here.get(t.id), t.row);
  // The scan's own fits reach .23 of the height at least; rows of a photo module or of the airport sheet are as given.
  const thin = fitted.filter(t => !theirs.has(spot(t))).filter(({ row }) => { const c = profile(...row); return row[2] >= 9 && !c.colour && Math.sqrt(c.major * c.minor) < row[2] * .2; });
  assert.ok(thin.length < 40, String(thin.length));
});

test('the crowns of the outer woods cover their ground as the town survey does', () => {
  // Share of 2 m squares under a crown, in the wood west of National Street (photo 0629), and the town's thin tall trees.
  const cover = trees => {
    const near = trees.map(t => t.row).filter(([x, z]) => x > 1770 && x < 1830 && z > 3240 && z < 3320);
    let under = 0, all = 0;
    for (let x = 1781; x < 1820; x += 2) for (let z = 3251; z < 3310; z += 2) { all++; if (near.some(t => Math.hypot(t[0] - x, t[1] - z) < t[3])) under++; }
    return under / all;
  };
  assert.ok(cover(now) > cover(old) * 1.5, `${cover(old)} to ${cover(now)}`);
  const thin = trees => trees.filter(({ row }) => !row[4] && row[2] >= 14 && row[3] < row[2] * .16 && !profile(...row)).length;
  assert.ok(thin(now) < thin(old) * .12, `${thin(old)} to ${thin(now)}`);
});

test('the trees that close the woods have their own ids and stand on open ground away from the runways', () => {
  const known = new Set(old.map(t => t.id)), added = now.filter(t => !known.has(t.id)), woods = added.filter(t => t.id >= 0x7d000000);
  assert.equal(added.length, WOODS_GAPS.length / 3 + MISSED_CROWNS.length / 4);
  assert.equal(woods.length, WOODS_GAPS.length / 3);
  assert.equal(new Set(now.map(t => t.id)).size, now.length);
  const runway = [[4752.4, 2540.6, 5457.1, 3496.9], [4768.3, 3530.7, 5239.2, 2573]];
  for (const { row: [x, z, h, r] } of added) {
    assert.equal(after.buildingAt(x, z), null, `${x},${z}`);
    for (const [ax, az, bx, bz] of runway) {
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
      assert.ok(Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)) > 100, `${x},${z}`);
    }
  }
  for (const { row: [x, z, h, r] } of woods) {
    assert.equal(after.streetSurfaceAt(x, z), SURFACE.ROUGH, `${x},${z}`);
    assert.ok(h >= 5 && h <= 20 && r <= h * .42, `${x},${z}`);
  }
});

test('the yard trees the survey list lacks stand on open ground, clear of every other trunk', () => {
  const missed = now.filter(t => t.id >= 0x7c000000 && t.id < 0x7d000000);
  assert.ok(missed.length > 100, String(missed.length));
  for (const { id, row: [x, z, h, r] } of missed) {
    assert.ok([SURFACE.ROUGH, SURFACE.OB].includes(after.streetSurfaceAt(x, z)), `${x},${z}`);
    assert.ok(r > 3.5 && r <= 8.5 && r <= h * .43 && h >= 10 && h <= 32, `${x},${z}`);
    // Not the rim of a crown that is there already: no other trunk within half its reach.
    const near = now.find(t => t.id !== id && Math.hypot(t.row[0] - x, t.row[1] - z) < Math.max(2, r * .45));
    assert.equal(near, undefined, `${x},${z} beside ${near?.row}`);
  }
});

test('the measured tables hold each tree once, at a believable size', () => {
  assert.equal(poles.size * 2, SURVEYED_POLES.length);
  assert.equal(at(MEASURED_REACH, 3).size * 3, MEASURED_REACH.length);
  assert.equal([...at(ROADSIDE_UNKNOWN, 2)].filter(k => poles.has(k)).length, 0);
  for (let i = 2; i < MEASURED_REACH.length; i += 3) assert.ok(MEASURED_REACH[i] >= 2 && MEASURED_REACH[i] <= 11);
  // The checked tables name each survey tree once, and every one of them is in the list.
  const checked = [...reasons.keys(), ...shedding, ...evergreen.keys()], here = new Set(old.map(spot));
  assert.equal(checked.length * 2, Object.values(FALSE_RETURNS).flat().length + LEAF_DROPPERS.length + Object.values(EVERGREENS).flat().length);
  assert.equal(new Set(checked).size, checked.length);
  assert.deepEqual([...new Set(reasons.values())].filter(why => !['roof', 'object', 'pole', 'bare', 'double'].includes(why)), []);
  assert.deepEqual(checked.filter(k => !here.has(k)), []);
  assert.equal(checked.filter(k => byHand.has(k)).length, 0);
  const given = { trees: new Float32Array(5), treeSourceIds: new Uint32Array(1) };
  assert.equal(trueCrowns({}, given), given, 'other courses are left alone');
});

test('tall town trees fork low, woods hang to the ground, and no leaf is greener than the photos show', () => {
  // Leaves in the photos of 2023 to 2026, not the bare branches of the survey's November flight.
  assert.ok(crownStart(10) >= 1.7 && crownStart(24) <= 4.2);
  const oak = SPECIES.find(s => s.id === 'pin-oak'), elm = SPECIES.find(s => s.id === 'american-elm');
  for (const h of [6, 12, 20, 28]) {
    assert.ok(crownFoot(oak, h) < crownFoot(elm, h) && crownFoot(elm, h) < h * .3, 'leaves start low at ' + h);
    assert.ok(crownFoot(elm, h, { base: h * .5 }) < h * .35, 'a leafless profile does not lift the leaves');
  }
  assert.equal(crownFoot(oak, 9, { base: .9, colour: 0x32241f }), .9);
  const grove = Float32Array.from(Array.from({ length: 9 }, (_, i) => [i % 3 * 8, Math.floor(i / 3) * 8, 12, 4, 0]).flat());
  assert.ok(woodsGrid(grove, () => ({ town: false }))(8, 8));
  assert.ok(!woodsGrid(grove, () => ({ town: true }))(8, 8));
  assert.ok(!woodsGrid(grove, () => ({ town: false }))(80, 80));
  for (const c of [0x46692f, 0x4c7a33, 0x3f6630, 0x637f46]) { const { r, g } = leafAlbedo(new Color(c)); assert.ok(g / r < 1.42, c.toString(16) + ' ' + g / r); }
});

test('survey trees are drawn as tall and wide as six summers made them, trees sized from a photo as they are', () => {
  const small = grownTree(7, 5, 1.5, 0), tall = grownTree(7, 18, 5, 0), fir = grownTree(7, 18, 5, 1);
  assert.ok(small.h > 5.5 && small.h < 6.4 && small.r > 1.5 && small.r < 2.1);
  assert.ok(Math.abs(tall.h - 19.4) < 1e-9 && Math.abs(tall.r - 5.85) < 1e-9 && fir.r < tall.r);
  const fit = { height: 18, radius: 5, major: 6, minor: 4, angle: .3, base: 5 }, grown = grownTree(7, 18, 5, 0, fit).fit;
  assert.ok(Math.abs(grown.major / grown.minor - 1.5) < 1e-9 && grown.major > 6 && grown.angle === .3 && grown.base === 5);
  assert.deepEqual(grownTree(0x50000001, 9, 3, 0), { h: 9, r: 3, fit: null });
  assert.equal(grownTree(7, 9, 3, 0, { colour: 0x553344 }).h, 9);
});

test('the photographed thickets close under their own trees and stay off paving', () => {
  const ctx = groundContext(after), chunk = 32; let grown = 0;
  assert.equal(at(PHOTO_THICKETS, 2).size * 2, PHOTO_THICKETS.length);
  for (let i = 0; i < PHOTO_THICKETS.length; i += 2) {
    const x = PHOTO_THICKETS[i], z = PHOTO_THICKETS[i + 1];
    assert.ok(after.treesNear(x, z, THICKET_REACH).length > 0, `${x},${z} has no trees`);
    const clumps = thicketChunk(after, ctx, Math.floor(x / chunk), Math.floor(z / chunk));
    for (let k = 0; k < clumps.length; k += 5) assert.ok([SURFACE.ROUGH, SURFACE.OB].includes(after.streetSurfaceAt(clumps[k], clumps[k + 1])), `${x},${z}`);
    if (clumps.length) grown++;
  }
  assert.ok(grown > PHOTO_THICKETS.length / 2 * .9, `${grown} plots closed`);
});

test('no missed yard tree brings back one that a street photo had taken out', () => {
  const out = after.course.photoTreeExclusions.map(e => [e[0] ?? e.x, e[1] ?? e.z]), back = [];
  assert.ok(out.length > 1000 && out.every(e => e.every(Number.isFinite)));
  for (let i = 0; i < MISSED_CROWNS.length; i += 4) {
    const [x, z] = [MISSED_CROWNS[i], MISSED_CROWNS[i + 1]], reach = MISSED_CROWNS[i + 3] / 10 + 1.5;
    if (out.some(e => Math.hypot(e[0] - x, e[1] - z) < reach)) back.push(`${x},${z}`);
  }
  assert.deepEqual(back, []);
});

test('no undergrowth stands under the rows on mown ground', () => {
  const ctx = groundContext(after), chunk = 32;
  for (let i = 0; i < MOWN_ROWS.length; i += 2) {
    const x = MOWN_ROWS[i], z = MOWN_ROWS[i + 1];
    assert.ok(after.treesNear(x, z, 3).length > 0, `${x},${z} has no tree`);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const clumps = thicketChunk(after, ctx, Math.floor(x / chunk) + a, Math.floor(z / chunk) + b, { wooded: () => true });
      for (let k = 0; k < clumps.length; k += 5) assert.ok(Math.hypot(clumps[k] - x, clumps[k + 1] - z) > 8, `${x},${z}`);
    }
  }
});
