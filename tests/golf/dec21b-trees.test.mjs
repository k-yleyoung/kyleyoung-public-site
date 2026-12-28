// Round four: the town-wide tree corrections, checked by loading the city with and without them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { Color } from 'three';
import { SURFACE } from '../../public/golf/js/config.js';
import { treeHome } from '../../public/golf/js/tree-steps.js';
import { residentialCrownLookup } from '../../public/golf/js/residential-photo-trees.js';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const {
  clearSurveyedDrives, correctPhotoTrees, settleUnseenConifers, DRIVE_RETURNS, TREE_CORRECTIONS, FALSE_TREES, BROADLEAF_TREES, REFITTED_TREES, MISSED_TREES, STREET_PEARS, PHOTO_CROWNS, CONIFER_SHARE, KEPT_CONIFERS,
} = await import('../../public/golf/js/dec21b-trees.js');
const { buildingPavements, pavementStations } = await import('../../public/golf/js/pavement.js');
const { purpleLeaf, treeResolver } = await import('../../public/golf/js/veg-trees.js');
const { SPECIES } = await import('../../public/golf/js/veg-species.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const city = () => loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));

const all = TREE_CORRECTIONS.splice(0), unscanned = MISSED_TREES.splice(0), pears = STREET_PEARS.splice(0), share = { ...CONIFER_SHARE };
Object.assign(CONIFER_SHARE, { small: 1, large: 1 });
const { reach } = DRIVE_RETURNS;
DRIVE_RETURNS.reach = 0;
const { CROWN_REACH } = await import('../../public/golf/js/veg-crown-survey.js'); // its own test: veg-crown-survey.test.mjs
CROWN_REACH.floor = 0;
const before = await city();
TREE_CORRECTIONS.push(...all);
MISSED_TREES.push(...unscanned);
STREET_PEARS.push(...pears);
Object.assign(CONIFER_SHARE, share);
DRIVE_RETURNS.reach = reach;
const after = await city();

const spot = (x, z) => Math.fround(x) + ',' + Math.fround(z);
// A trunk that a street's real line runs over steps back on to the verge (roadside-posts.js); it counts here where the survey has it.
const list = w => { const home = treeHome(w.course); return Array.from({ length: w.trees.length / 5 }, (_, i) => { const [x, z, ...rest] = w.trees.subarray(i * 5, i * 5 + 5); return { i, id: w.treeSourceIds[i], row: [...home(x, z), ...rest] }; }); };
const old = list(before), now = list(after);
const bySpot = trees => { const m = new Map(); for (const t of trees) { const k = spot(...t.row); m.set(k, [...(m.get(k) ?? []), t]); } return m; };
const same = (t, [x, z, h, r, kind = 0]) => t.row[0] === Math.fround(x) && t.row[1] === Math.fround(z)
  && Math.abs(t.row[2] - h) < .05 && Math.abs(t.row[3] - r) < .05 && t.row[4] === kind;
const oldAt = bySpot(old), nowAt = bySpot(now);
const matches = (map, row) => (map.get(spot(...row)) ?? []).filter(t => same(t, row));
// Another photo module may settle a listed tree first; correctPhotoTrees then leaves it alone.
const elsewhere = new Set((before.course.photoTreeExclusions ?? []).map(r => spot(...r)));
const due = TREE_CORRECTIONS.filter(c => !elsewhere.has(spot(...c.from)));
const planted = [...due.filter(c => c.to), ...MISSED_TREES.map(([, to, species]) => ({ to, species }))];
// Crown shapes measured by the laser come with the east atlas; they are no module's claim on a tree.
const laser = JSON.parse(await readFile(new URL('outer-east/area.json', data))).treeCrownProfiles.map(r => spot(...r));

const PHOTOS = 6261; // the last number in the photo library, 22 December, 04:40

test('the lists name their photos and hold each tree once', () => {
  const keys = TREE_CORRECTIONS.map(c => spot(...c.from));
  assert.equal(new Set(keys).size, keys.length, String(keys.filter((k, i) => keys.indexOf(k) !== i)));
  for (const [street, photos, rows] of [...FALSE_TREES, ...BROADLEAF_TREES]) {
    assert.ok(street.length > 2 && rows.length > 0 && photos.length > 0 && photos.length <= rows.length, street);
    assert.ok(photos.every(n => Number.isInteger(n) && n > 0 && n <= PHOTOS), street);
  }
  for (const photo of [...REFITTED_TREES.map(r => r[0]), ...MISSED_TREES.flatMap(r => r[0])]) assert.ok(Number.isInteger(photo) && photo > 0 && photo <= PHOTOS);
});

test('every row matches exactly one scanned tree that no other pass placed, shaped or named', () => {
  const shaped = (before.course.treeCrownProfiles ?? []).map(r => spot(...r)).filter(k => !laser.includes(k));
  const named = new Set([...shaped, ...[...before.course.photoTrees ?? [], ...before.course.treeSpecies ?? []].map(r => spot(...r))]);
  for (const { from } of TREE_CORRECTIONS) if (elsewhere.has(spot(...from))) assert.equal(matches(oldAt, from).length, 0, String(from));
  assert.ok(due.length > TREE_CORRECTIONS.length * .95, 'most rows still do something');
  for (const { from } of due) {
    const hit = matches(oldAt, from);
    assert.equal(hit.length, 1, String(from));
    assert.ok(hit[0].id < 0x50000000, from + ' was placed by another module');
    assert.ok(!named.has(spot(...from)), from + ' is used by another module');
  }
});

const strips = after.course.buildings.flatMap(b => buildingPavements(b).flatMap(([, spec, least]) => {
  const s = pavementStations(spec, least);
  return s.slice(1).map((q, i) => [s[i], q]);
}));
// Only strips that begin within 9 m are looked at, so they are sorted into 9 m squares: every tree against every strip took minutes.
const REACH = 9, squares = new Map(), square = (i, j) => i + ',' + j;
for (const strip of strips) {
  const k = square(Math.floor(strip[0].x / REACH), Math.floor(strip[0].z / REACH));
  if (squares.has(k)) squares.get(k).push(strip); else squares.set(k, [strip]);
}
const stripsBy = (x, z) => [-1, 0, 1].flatMap(i => [-1, 0, 1].flatMap(j => squares.get(square(Math.floor(x / REACH) + i, Math.floor(z / REACH) + j)) ?? []));
const onPavement = ({ row: [x, z] }, room = 0) => stripsBy(x, z).some(([a, b]) => {
  if (Math.abs(a.x - x) > REACH || Math.abs(a.z - z) > REACH) return false;
  const dx = b.x - a.x, dz = b.z - a.z, u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a.x - dx * u, z - a.z - dz * u) < (a.width + (b.width - a.width) * u) / 2 + room - 1e-4;
});

// What the conifer share may touch: a survey conifer (they stand at the middle of 1 m cells) on none of the lists.
const settled = new Set(Object.values(KEPT_CONIFERS).flat().concat(before.course.treeSpecies ?? []).map(r => spot(...r)));
const unseen = t => t.row[4] === 1 && t.id < 0x40000000 && t.row.slice(0, 2).every(v => Math.abs(v % 1) === .5) && !settled.has(spot(...t.row));

test('only the listed trees and unseen conifers change: the rest keep their record, order, source id and species', () => {
  const placed = STREET_PEARS.map(([, at, to]) => ({ was: oldAt.get(spot(...at))[0], is: matches(nowAt, to)[0] }));
  for (const { was, is } of placed) assert.equal(is.id, was.id, 'a pear takes over the id of the tree it replaces');
  const gone = new Set([...due.map(c => matches(oldAt, c.from)[0].i), ...placed.map(p => p.was.i)]);
  const fresh = new Set([...planted.map(c => matches(nowAt, c.to)[0]?.i), ...placed.map(p => p.is.i)]);
  assert.equal(fresh.size, planted.length + placed.length);
  assert.ok(!fresh.has(undefined));
  const was = treeResolver(before), is = treeResolver(after);
  // Trees the survey marked on a drive: the low ones are gone, the others stand a little aside. Their own test is below.
  // (.3 m of room: a drive carried on to the street's real edge is that much narrower beside its old end)
  const drive = new Set(old.filter(t => onPavement(t, .3)).map(t => t.id)), ids = new Set(now.map(t => t.id));
  const kept = old.filter(t => !gone.has(t.i) && (!drive.has(t.id) || ids.has(t.id))), left = now.filter(t => !fresh.has(t.i));
  assert.equal(left.length, kept.length);
  kept.forEach((t, k) => {
    const u = left[k];
    if (drive.has(t.id)) assert.ok(Math.hypot(u.row[0] - t.row[0], u.row[1] - t.row[1]) <= DRIVE_RETURNS.reach, String(t.row));
    else assert.deepEqual(u.row.slice(0, 2), t.row.slice(0, 2));
    assert.deepEqual([u.id, ...u.row.slice(2, 4)], [t.id, ...t.row.slice(2, 4)]);
    if (u.row[4] !== t.row[4]) assert.ok(unseen(t), t.row + ' is settled and may not change type');
    else if (!drive.has(t.id)) assert.equal(is(u.i).species, was(t.i).species, String(t.row)); // a moved tree is of the kind that grows where it stands now
  });
});

test('unseen conifers fall to the share the photos show, the same way every time', () => {
  const listed = new Set(due.map(c => matches(oldAt, c.from)[0]));
  const rows = old.filter(t => unseen(t) && !listed.has(t));
  for (const [name, pick] of [['small', t => t.row[2] < CONIFER_SHARE.tall], ['large', t => t.row[2] >= CONIFER_SHARE.tall]]) {
    const some = rows.filter(pick), left = some.filter(t => matches(nowAt, t.row).length).length;
    assert.ok(some.length > 400, name + ' ' + some.length);
    assert.ok(Math.abs(left / some.length - CONIFER_SHARE[name]) < .04, `${name}: ${left} of ${some.length}`);
  }
  for (const r of Object.values(KEPT_CONIFERS).flat()) assert.ok(nowAt.get(spot(...r))?.some(t => t.row[4] === 1), String(r));
  const input = Float32Array.from(before.trees), vegetation = { trees: before.trees, treeSourceIds: before.treeSourceIds };
  const once = settleUnseenConifers(after.course, vegetation), twice = settleUnseenConifers(after.course, once);
  assert.deepEqual(before.trees, input, 'the survey itself is not written to');
  assert.deepEqual(once.trees, twice.trees);
  assert.equal(settleUnseenConifers({ origin: { e: 1, n: 2 }, outerSouthAtlas: {} }, vegetation), vegetation);
});

test('collision loses the false trees and gains the corrected ones, clear of walls and roads', () => {
  // A trunk that a street's real line runs over has stepped back on to the verge (roadside-posts.js).
  const stepped = new Map((after.course.steppedTrees ?? []).map(([x, z, ...at]) => [spot(x, z), at])), standing = (at) => (at && stepped.has(spot(...at)) ? [...stepped.get(spot(...at)), ...at.slice(2)] : at);
  for (const row of due) {
    const from = standing(row.from), to = standing(row.to);
    const hits = after.treesNear(from[0], from[1], .05).length;
    assert.equal(hits, to && spot(...to) === spot(...from) ? 1 : 0, String(from));
    if (!to) continue;
    assert.equal(after.treesNear(to[0], to[1], .05).length, 1, String(to));
    assert.ok(!after.buildingAt(to[0], to[1]), String(to));
    assert.notEqual(after.streetSurfaceAt(to[0], to[1]), SURFACE.ROAD, String(to));
  }
  for (const [, to] of MISSED_TREES) assert.equal(after.treesNear(to[0], to[1], .05).length, 1, String(to));
  for (const [, , to] of STREET_PEARS) {
    assert.equal(after.treesNear(to[0], to[1], .05).length, 1, String(to));
    assert.ok(!after.buildingAt(to[0], to[1]) && after.streetSurfaceAt(to[0], to[1]) !== SURFACE.ROAD, to + ' stands on the sidewalk');
  }
});

test('the renderer draws the photographed type', () => {
  const resolve = treeResolver(after), conifers = new Set(['red-cedar', 'spruce', 'pine']);
  for (const { to, species } of planted) {
    const id = SPECIES[resolve(matches(nowAt, to)[0].i).species].id;
    assert.equal(conifers.has(id), to[4] === 1, to + ' ' + id);
    if (species) assert.equal(id, species, String(to));
  }
  for (const [, , to] of STREET_PEARS) assert.equal(SPECIES[resolve(matches(nowAt, to)[0].i).species].id, 'callery-pear', String(to));
});

test('a crown whose base or colour a photo shows belongs to a listed tree and reaches the renderer', () => {
  const rows = after.course.treeCrownProfiles.map(r => r.join());
  for (const row of PHOTO_CROWNS) {
    const tree = planted.find(c => spot(...c.to) === spot(...row));
    assert.ok(tree, String(row));
    assert.deepEqual(row.slice(2, 4), tree.to.slice(2, 4), 'the crown has the height and radius of its tree');
    assert.equal(rows.filter(r => r === row.join()).length, 1, String(row));
  }
  const maples = PHOTO_CROWNS.filter(r => purpleLeaf(new Color(r[8])));
  assert.equal(maples.length, 11, 'the purple maples of Cooper Street, 10th Street, Spring Hill Road and by the white fence, three plums and two red Japanese maples');
  const greens = after.course.treeCrownProfiles.filter(r => r[8] != null && !purpleLeaf(new Color(r[8]))).length;
  assert.ok(greens > 150, 'green crowns keep the blend with their species: ' + greens);
});

test('no tree stands on a surveyed drive or walk: low returns go, tall trees move beside it', () => {
  assert.ok(strips.length > 20000, String(strips.length));
  assert.ok(old.filter(t => onPavement(t)).length > 30, 'the survey does mark trees on drives');
  assert.deepEqual(now.filter(t => onPavement(t)).map(t => t.row), []);
  // A wide drive with open ground beside it; in the middle of a paved lot a tall return has nowhere to go and is dropped too.
  const course = { ...after.course, treeCrownProfiles: [], treeSpecies: [] }, wide = strips.filter(([a, b]) => a.width > 3 && a.width < 4 && Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > .5);
  const beside = ([a, b]) => [-1, 1].some(s => !onPavement({ row: [(a.x + b.x) / 2 + s * a.nx * 3, (a.z + b.z) / 2 + s * a.nz * 3] }, .5)), [a, b] = wide.find(beside);
  const x = Math.floor((a.x + b.x) / 2) + .5, z = Math.floor((a.z + b.z) / 2) + .5, far = [x + 3000, z + 3000, 9, 3, 0];
  const given = { trees: Float32Array.from([x, z, 5, 2, 0, x, z, 15, 4, 0, ...far]), treeSourceIds: Uint32Array.from([7, 8, 9]) };
  const got = clearSurveyedDrives(course, given);
  assert.deepEqual([...got.treeSourceIds], [8, 9], 'the low return is gone, ids stay with their trees');
  const moved = Math.hypot(got.trees[0] - x, got.trees[1] - z);
  assert.ok(moved > 0 && moved <= DRIVE_RETURNS.reach, 'moved ' + moved);
  assert.deepEqual([...got.trees.slice(2, 5)], [15, 4, 0]);
  assert.deepEqual([...got.trees.slice(5)], far.map(Math.fround));
  assert.deepEqual([...given.trees.slice(5, 7)], [x, z].map(Math.fround), 'the input is not written to');
});

test('a driveway moves the measured crown, even when its summer foliage is wider', () => {
  const x = -280.5, z = 1567.5;
  const driveway = { material: 'concrete', path: [[x, z - 5], [x, z + 5]], widths: [3, 3] };
  const course = { version: 2, origin: { e: 452450, n: 4406715, zone: 15 },
    outerEastAtlas: {}, outerWestAtlas: {}, outerSouthAtlas: {}, buildings: [{ driveway }] };
  const trees = Float32Array.of(x, z, 18.49, 2.5, 0);
  const summer = residentialCrownLookup(course);
  assert.ok(summer(...trees).major > 4.34);
  const moved = clearSurveyedDrives(course, { trees, treeSourceIds: Uint32Array.of(42) });
  assert.deepEqual([...moved.treeSourceIds], [42]);
  assert.ok(Math.abs(moved.trees[0] - x) > 1.5);
  const crown = residentialCrownLookup(course)(...moved.trees);
  assert.deepEqual([crown.major, crown.minor, crown.base], [4.34, 2.79, 3.78]);
  assert.ok(Math.abs(crown.angle - 137.7 * Math.PI / 180) < 1e-6);
  assert.ok(summer(...trees).major > 4.34);
});

test('a second call changes nothing, and other maps and trees already settled are left alone', () => {
  const c = after.course, was = [c.photoTreeExclusions, c.photoTrees, c.treeSpecies];
  correctPhotoTrees(c);
  assert.deepEqual([c.photoTreeExclusions, c.photoTrees, c.treeSpecies].map((v, i) => v === was[i]), [true, true, true]);
  const moved = TREE_CORRECTIONS.find(t => t.to), town = { origin: { e: 452450, n: 4406715 }, outerSouthAtlas: {}, photoTreeExclusions: [moved.from] };
  correctPhotoTrees(town);
  assert.equal(town.photoTreeExclusions.length, TREE_CORRECTIONS.length);
  assert.ok(!town.photoTrees.includes(moved.to));
  const other = { origin: { e: 1, n: 2 }, outerSouthAtlas: {} };
  correctPhotoTrees(other);
  assert.equal(other.photoTreeExclusions, undefined);
});

test('a trunk steps off a drive onto dry lawn, respecting another walk and its planting island', () => {
  const x = -15.5, z = 16.5;
  const driveway = { material:'concrete', path:[[x,z-5],[x,z+5]], widths:[3,3] };
  const rectangle = (a,b) => [[a,z-6],[b,z-6],[b,z+6],[a,z+6]];
  const move = holes => {
    const course = { origin:{ e:452450, n:4406715 }, outerSouthAtlas:{}, buildings:[{ driveway }],
      features:{ surveyedPavement:[{ traction:'path', poly:rectangle(x+1,x+6), holes }] } };
    const input = { trees:Float32Array.of(x,z,14,3,0), treeSourceIds:Uint32Array.of(42) };
    const result = clearSurveyedDrives(course,input);
    assert.deepEqual([...result.treeSourceIds],[42]);
    return result.trees[0];
  };
  assert.ok(move([]) < x-1.5);
  assert.ok(move([rectangle(x+2,x+3)]) > x+2);
});
