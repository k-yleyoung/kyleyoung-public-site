// Smoke test for the world renderer's builders (no browser): houses, street furniture and ground tiles.
// Run from the repo root: node --import ./tests/golf/three-register.mjs --test tests/golf/worldview.smoke.mjs
import { test } from 'node:test';
import { buildAquaticPark, chilliBayCutout } from '../../public/golf/js/aquatic-park.js';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Matrix4, PerspectiveCamera } from 'three';
import { QUALITY } from '../../public/golf/js/config.js';
import { loadWorld } from '../../public/golf/js/world.js';
import { buildBuilding, GeoBuffer, resolveStyle, rectangles, frontOf, MAT } from '../../public/golf/js/houses.js';
import { buildTrees } from '../../public/golf/js/scenery.js';
import { BARK_STYLES } from '../../public/golf/js/veg-species.js';
import { grownTree } from '../../public/golf/js/residential-photo-trees.js';
import { planStreets, buildStreetItems } from '../../public/golf/js/streetkit.js';
import { gridGeometry, tileGrid, rectDistance } from '../../public/golf/js/tiles.js';
import { STYLE_SAMPLES } from '../../public/golf/js/dev-styles.js';
import { makeWorld } from './helpers.mjs';

const DATA = new URL('../../public/golf/data2/', import.meta.url);
const haveData = existsSync(new URL('course.json', DATA));
const world = haveData ? await loadWorld('/d/', null, async (u) => new Response(readFileSync(new URL(String(u).split('/').pop(), DATA)))) : null;
const ground = (x, z) => world.heightAt(x, z);

test('the water park replaces terrain under the surveyed deck without changing pool occupancy', { skip: !haveData }, () => {
  const park = buildAquaticPark(world);
  assert.equal(park.managed.size, 5);
  const cutout = chilliBayCutout(world.course);
  const sample = (x, z) => {
    const { width, height, data } = cutout.texture.image;
    const col = Math.floor((x - cutout.minX) / (cutout.maxX - cutout.minX) * width);
    const row = Math.floor((z - cutout.minZ) / (cutout.maxZ - cutout.minZ) * height);
    return data[row * width + col];
  };
  for (const [x, z] of [[-120.5, 269], [-101.2, 284], [-105, 298], [-58.3, 281], [-61.7, 308]]) {
    assert.equal(sample(x, z), 255);
  }
  assert.equal(sample(-58, 291), 255);
  assert.equal(world.waterAt(-58, 291), null);
  assert.equal(world.waterAt(-58.3, 281)?.kind, 'pool');
  assert.equal(sample(-75, 300), 0);
  assert.equal(chilliBayCutout({ water: [] }), null);
  cutout.texture.dispose();
  for (const item of park.group.children) {
    assert.ok(item.geometry.attributes.position.array.every(Number.isFinite));
    item.geometry.dispose();
    item.material.dispose();
  }
});

function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];
const hex = (r) => `#${Math.floor(r() * 0xffffff).toString(16).padStart(6, '0')}`;

/** A random style drawing from the whole vocabulary. */
function randomStyle(r) {
  const mats = ['brick', 'siding', 'stone', 'stucco', 'metal', 'block', 'wood'];
  const details = ['flagpole', 'arched-windows', 'copper-bay-roof', 'double-door', 'sidelights', 'awning', 'brick-planter', 'stone-accent', 'deck',
    'walkout-basement', 'breezeway', 'picket-rail', 'wrought-iron', 'garage-windows', 'cupola', 'solar', 'lamp-post', 'retaining-wall'];
  return {
    form: pick(r, ['ranch', 'raised-ranch', 'split-level', 'two-storey', 'one-and-half', 'bungalow', 'duplex', 'mobile', 'commercial', 'other']),
    storeys: pick(r, [1, 1.5, 2]), wall: pick(r, mats), wallColour: hex(r),
    wall2: r() < 0.5 ? null : { material: pick(r, mats), colour: hex(r), where: pick(r, ['lower', 'upper', 'gables', 'garage', 'accent']) },
    trim: hex(r), roof: pick(r, ['gable', 'hip', 'flat', 'gambrel', 'mixed']), roofColour: hex(r), roofMaterial: pick(r, ['shingle', 'tile', 'metal', 'membrane']),
    ridge: pick(r, ['along-street', 'toward-street', 'complex']), frontGable: r() < 0.5,
    garage: { type: pick(r, ['attached', 'detached', 'carport', 'tuck-under', 'none', 'unseen']), doors: Math.floor(r() * 4), wide: r() < 0.5, side: pick(r, ['left', 'right', 'centre']), faces: pick(r, ['street', 'side']), colour: hex(r) },
    porch: pick(r, ['none', 'stoop', 'portico', 'full', 'recessed']), porchPosts: r() < 0.5 ? hex(r) : null,
    chimney: pick(r, ['none', 'brick', 'stone', 'siding']), chimneySide: pick(r, ['left', 'right', 'centre', null]),
    door: hex(r), shutters: r() < 0.5 ? hex(r) : null, windows: pick(r, ['small', 'picture', 'bay', 'tall', 'mixed']),
    dormers: { count: Math.floor(r() * 5), style: pick(r, ['gable', 'shed', 'arched', 'hip']) },
    frontWindows: Math.floor(r() * 11), upperWindows: Math.floor(r() * 11), doorPos: pick(r, ['left', 'centre', 'right']),
    bay: pick(r, ['none', 'left', 'centre', 'right']), columns: Math.floor(r() * 9), shrubs: pick(r, ['none', 'few', 'row']),
    details: details.filter(() => r() < 0.25), note: r() < 0.2 ? 'brick church with a steeple' : '',
  };
}

/** Run one building and check it: finite, inside its footprint plus allowance, within the budget. */
function check(b, opts, { budgetNear = 1500, budgetFar = 60 } = {}) {
  const out = {};
  for (const lod of ['near', 'far']) {
    const buf = new GeoBuffer();
    const r = buildBuilding(buf, b, { ground, lod, ...opts });
    for (const v of buf.pos) assert.ok(Number.isFinite(v), `building ${b.id} ${lod}: non-finite position`);
    for (const v of buf.nrm) assert.ok(Number.isFinite(v), `building ${b.id} ${lod}: non-finite normal`);
    for (const v of buf.col) assert.ok(Number.isFinite(v) && v >= 0, `building ${b.id} ${lod}: bad colour`);
    const xs = b.poly.map((p) => p[0]);
    const zs = b.poly.map((p) => p[1]);
    const allow = r.allowance + 0.05;
    const [x0, , z0, x1, , z1] = r.bounds;
    if (buf.pos.length) {
      assert.ok(x0 >= Math.min(...xs) - allow && x1 <= Math.max(...xs) + allow && z0 >= Math.min(...zs) - allow && z1 <= Math.max(...zs) + allow,
        `building ${b.id} ${lod} reaches outside its footprint plus ${allow.toFixed(1)} m: ${r.bounds.map((v) => v.toFixed(1))}`);
    }
    const residential = r.style.treatment === 'residential';
    if (lod === 'far') assert.ok(r.triangles <= (residential ? budgetFar : 100), `building ${b.id} far: ${r.triangles} triangles`);
    else if (residential) assert.ok(r.triangles <= budgetNear, `building ${b.id} near: ${r.triangles} triangles`);
    out[lod] = r;
  }
  return out;
}

test('every building in data v2 builds with no style, within footprint and budget', { skip: !haveData }, () => {
  const tris = [];
  for (const b of world.course.buildings) {
    const r = check(b, {});
    if (r.near.style.treatment === 'residential') tris.push(r.near.triangles);
  }
  tris.sort((a, c) => a - c);
  const median = tris[tris.length >> 1];
  assert.ok(median >= 150 && median <= 900, `median detailed house ${median} triangles`);
});

test('every building builds with each invented sample style', { skip: !haveData }, () => {
  STYLE_SAMPLES.forEach((style, k) => {
    for (const b of world.course.buildings.filter(x => x.id % STYLE_SAMPLES.length === k)) check(b, { style: resolveStyle(b, style) });
  });
});

test('random styles across the whole vocabulary never break a building', { skip: !haveData }, () => {
  const r = rng(42);
  const list = world.course.buildings;
  for (let i = 0; i < 1600; i++) {
    const b = list[Math.floor(r() * list.length)];
    check(b, { style: resolveStyle({ ...b, kind: r() < 0.8 ? 'house' : b.kind }, randomStyle(r)) }, { budgetNear: 2200 });
  }
});

test('a building with no style always looks the same and neighbours differ', { skip: !haveData }, () => {
  const houses = world.course.buildings.filter((b) => b.kind === 'house').slice(0, 60);
  const a = houses.map((b) => JSON.stringify(resolveStyle(b, undefined)));
  const b2 = houses.map((b) => JSON.stringify(resolveStyle(b, undefined)));
  assert.deepEqual(a, b2);
  const walls = new Set(houses.map((b) => resolveStyle(b, undefined).wallColour));
  assert.ok(walls.size >= 15, `only ${walls.size} wall colours over 60 houses`);
});

test('the front faces away from the door and snaps to the walls', () => {
  const poly = [[0, 0], [12, 0], [12, 8], [0, 8]];
  // Door on the south wall (z = 8), heading into the building (north, 0).
  const F = frontOf({ poly, door: [6, 8.6, 0] });
  assert.ok(Math.abs(Math.sin(F)) < 1e-6 && Math.cos(F) < 0, `front ${F} should face south (pi)`);
});

test('an L-shaped footprint becomes a main block and a wing with no holes', () => {
  const ring = [[0, 0], [14, 0], [14, 6], [6, 6], [6, 12], [0, 12]];
  const { rects, coverage } = rectangles(ring);
  assert.ok(rects.length >= 2 && coverage > 0.93, `${rects.length} rects cover ${coverage}`);
});

test('a cutout on raster sample centres preserves the roof blocks and coverage', () => {
  const ring = [[0, 0], [4, 0], [4, 5], [2.125, 5], [2.125, 2], [0.625, 2], [0.625, 5], [0, 5]];
  assert.deepEqual(rectangles(ring), {
    rects: [
      { u0: 2.125, u1: 4, v0: 0, v1: 5 },
      { u0: 0, u1: 2.125, v0: 0, v1: 2 },
    ],
    coverage: 14 / 15.5,
    area: 15.5,
  });
});

test('styles change what is built: storeys, garages, porches, dormers and cladding', () => {
  const w = makeWorld({ height: () => 30 });
  const b = { id: 9, kind: 'house', poly: [[-8, -5], [8, -5], [8, 5], [-8, 5]], height: 3, ridge: 5, roof: 'gable', door: [0, 5.6, 0] };
  const g = (x, z) => w.heightAt(x, z);
  const build = (style) => { const buf = new GeoBuffer(); const r = buildBuilding(buf, b, { ground: g, style: resolveStyle(b, style) }); return { buf, r }; };
  const ranch = build({ form: 'ranch', garage: { type: 'none', doors: 0 } });
  const two = build({ form: 'two-storey', garage: { type: 'none', doors: 0 } });
  assert.ok(two.r.bounds[4] > ranch.r.bounds[4] + 2, 'a two-storey house is taller');
  const garage = build({ form: 'ranch', garage: { type: 'attached', doors: 2, wide: true, side: 'left', faces: 'street' } });
  assert.ok(garage.buf.mat.includes(MAT.GARAGE), 'garage door drawn');
  const dorm = build({ form: 'one-and-half', dormers: { count: 2, style: 'arched' } });
  assert.ok(dorm.r.triangles > ranch.r.triangles + 40, 'dormers add geometry');
  const brick = build({ wall: 'brick', wallColour: '#8a4a3a' });
  assert.ok(brick.buf.mat.includes(MAT.BRICK));
  const tile = build({ roof: 'hip', roofMaterial: 'tile', roofColour: '#b4633c' });
  assert.ok(tile.buf.mat.includes(MAT.TILE));
});

test('one wide garage door uses the double width and fits a short garage wall', () => {
  const garageWidth = (width) => {
    const b = { id: 9, kind: 'house', poly: [[0, 0], [width, 0], [width, 10], [0, 10]], height: 3, ridge: 5, roof: 'gable', door: [width / 2, 10.6, 0] };
    const buf = new GeoBuffer();
    const garage = { type: 'attached', doors: 1, wide: true, side: 'left', faces: 'street' };
    buildBuilding(buf, b, { ground: () => 30, style: { form: 'ranch', garage, details: [] } });
    const widths = buf.mat.flatMap((material, i) => material === MAT.GARAGE ? [buf.uv[i * 2]] : []);
    assert.ok(widths.length > 0, 'garage door drawn');
    return Math.max(...widths);
  };
  assert.equal(garageWidth(16), 4.9);
  const short = garageWidth(7);
  assert.ok(short > 2.5 && short < 4.9, `the short wall still holds one door, width ${short}`);
});

test('automatic ground-floor windows stay below a low measured eave', () => {
  const b = { id: 9, kind: 'house', poly: [[-8, -5], [8, -5], [8, 5], [-8, 5]], height: 2.0, ridge: 4.2, roof: 'gable', door: [0, 5.6, 0],
    roofParts: [{ c: [0, 0], w: 16, d: 10, angle: Math.PI / 2, eave: 2, ridge: 4.2, type: 'gable', ridgeDir: Math.PI / 2 }] };
  const buf = new GeoBuffer();
  const style = { form: 'ranch', windows: 'picture', bay: 'none', garage: { type: 'none' }, details: [] };
  const r = buildBuilding(buf, b, { ground: () => 30, style });
  const tops = buf.mat.flatMap((material, i) => material === MAT.GLASS ? [buf.pos[i * 3 + 1]] : []);
  assert.ok(tops.length > 0, 'windows drawn');
  assert.ok(Math.max(...tops) <= r.floor + r.eave - 0.16, 'window glass clears the eave and leaves room for trim');
});

test('explicit fit features replace automatic placement on their face and report misfits', () => {
  const w = makeWorld({ height: () => 30 });
  const b = { id: 11, kind: 'house', poly: [[-9, -5], [9, -5], [9, 5], [-9, 5]], height: 3, ridge: 5.5, roof: 'hip', door: [0, 5.6, 0] };
  const g = (x, z) => w.heightAt(x, z);
  const fit = {
    features: [
      { kind: 'window', face: 'front', u: 0.2, y: 0.9, w: 1.8, h: 1.3, style: 'picture' },
      { kind: 'door', face: 'front', u: 0.5, w: 1.0, h: 2.1, colour: '#20304b' },
      { kind: 'garage-door', face: 'front', u: 0.82, w: 4.9, h: 2.1 },
      { kind: 'dormer', face: 'front', u: 0.3, w: 1.6, style: 'arched' },
      { kind: 'porch', face: 'front', u0: 0.42, u1: 0.58, depth: 1.8, roof: 'gable', columns: 2 },
      { kind: 'chimney', u: 0.2, at: 'left-end', material: 'brick' },
      { kind: 'cladding', face: 'front', u0: 0.0, u1: 0.35, y0: 0, y1: 2.6, material: 'siding', colour: '#e7dcbc', vertical: true },
    ],
    planting: [{ kind: 'shrub', face: 'front', u: 0.3, out: 1, h: 0.9 }, { kind: 'flagpole', face: 'front', u: 0.1, out: 4 }],
  };
  const buf = new GeoBuffer();
  const r = buildBuilding(buf, b, { ground: g, style: resolveStyle(b, { form: 'ranch', garage: { type: 'none', doors: 0 }, shutters: null }), fit });
  assert.deepEqual(r.warnings, []);
  const glass = buf.mat.filter((m) => m === MAT.GLASS).length;
  assert.ok(buf.mat.includes(MAT.GARAGE) && buf.mat.includes(MAT.FLAG) && buf.mat.includes(MAT.WOOD));
  // Front windows are only the explicit one (plus the dormer's), side and back walls still get automatic windows.
  assert.ok(glass > 0);
  assert.equal(r.faces.front.walls.length, 1);
  assert.ok(Math.abs(r.faces.front.length - 18) < 0.01);
  const bad = new GeoBuffer();
  const r2 = buildBuilding(bad, b, { ground: g, fit: { features: [{ kind: 'window', face: 'front', u: 0.99, w: 3 }, { kind: 'teapot' }, { kind: 'door', face: 'front', u: 0.98, w: 1 }] } });
  assert.ok(r2.warnings.some((m) => /off the end/.test(m)), r2.warnings.join('; '));
  assert.ok(r2.warnings.some((m) => /unknown kind/.test(m)));
  assert.ok(r2.warnings.some((m) => /overlaps/.test(m)));
});

test('roof parts from lidar replace the guessed wings', () => {
  const w = makeWorld({ height: () => 30 });
  const g = (x, z) => w.heightAt(x, z);
  const b = { id: 12, kind: 'house', poly: [[0, 0], [20, 0], [20, 10], [0, 10]], height: 3, ridge: 5, roof: 'gable', door: [10, 10.6, 0],
    roofParts: [{ c: [7, 5], w: 14, d: 10, angle: 0, eave: 3.0, ridge: 6.0, type: 'gable', ridgeDir: Math.PI / 2 }, { c: [17, 5], w: 6, d: 10, angle: 0, eave: 2.6, ridge: 4.0, type: 'hip' }] };
  for (const lod of ['near', 'far']) {
    const buf = new GeoBuffer();
    const r = buildBuilding(buf, b, { ground: g, lod });
    assert.ok(Math.abs(r.bounds[4] - (30 + 6)) < 0.5, `${lod} ridge at ${r.bounds[4]}`);
  }
});

test('street furniture plans and builds on the real streets', { skip: !haveData }, () => {
  const grid = tileGrid(world.course);
  const key = (x, z) => `${Math.floor((x - grid.x0) / grid.size)},${Math.floor((z - grid.z0) / grid.size)}`;
  const items = planStreets(world, key);
  const all = [...items.values()].flat();
  const count = (t) => all.filter((i) => i.type === t).length;
  assert.ok(count('mailbox') > 300, `${count('mailbox')} mailboxes`);
  assert.ok(count('kerb') > 1000);
  assert.ok(count('pole') > 20);
  assert.ok(count('stop') > 20, `${count('stop')} stop signs`);
  assert.equal(count('signal'), all.filter((i) => i.type === 'signal').length);
  assert.ok(count('signal') >= (world.course.signals?.length ?? 0) * 2);
  assert.equal(count('helipad'), world.course.helipads.length);
  for (const it of all) if (it.type === 'mailbox') assert.equal(world.buildingAt(it.x, it.z), null);
  let tris = 0;
  for (const list of items.values()) {
    const buf = new GeoBuffer();
    buildStreetItems(buf, world, list);
    for (const v of buf.pos) assert.ok(Number.isFinite(v));
    tris = Math.max(tris, buf.triangles);
  }
  assert.ok(tris < 60000, `busiest tile has ${tris} street triangles`);
});

test('ground tiles: grid covers the world and patches follow the heights', { skip: !haveData }, () => {
  const grid = tileGrid(world.course);
  const b = world.course.bounds;
  assert.ok(grid.x0 <= b.minX && grid.x0 + grid.cols * grid.size >= b.maxX);
  assert.ok(grid.z0 <= b.minZ && grid.z0 + grid.rows * grid.size >= b.maxZ);
  const geo = gridGeometry(world, 0, 0, 128, 128, 4);
  const p = geo.attributes.position;
  for (let i = 0; i < 33 * 33; i += 97) assert.ok(Math.abs(p.getY(i) - world.heightAt(p.getX(i), p.getZ(i))) < 1e-3);
  assert.equal(rectDistance(5, 5, 0, 0, 10, 10), 0);
  assert.equal(rectDistance(13, 14, 0, 0, 10, 10), 5);
});

test('tree streaming keeps surveyed anchors and overlaps detail levels without duplicating trunks', () => {
  const treeWorld = {
    bounds: { minX: 0, minZ: 0 },
    course: { features: { sycamore: [[10, 0]] } },
    heightAt: () => 3,
    trees: Float32Array.of(10, 0, 14, 4, 0, 116, 0, 16, 5, 1, 360, 0, 8, 3, 0),
  };
  const trees = buildTrees(treeWorld, QUALITY.high);
  try {
    trees.refill(0, 0);
    const near = [], far = [], trunks = [];
    const matrix = new Matrix4();
    for (const mesh of trees.group.children) {
      // Species trees: treeLod names the level; the surveyed sycamore keeps its pale mottled bark.
      const type = mesh.userData.treeLod;
      if (!type) continue;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        const [x, y] = matrix.elements.slice(12, 14);
        const pale = mesh.geometry.attributes.aBark.getW(i) === BARK_STYLES.indexOf('mottled') ? 1 : 0;
        if (type === 'trunk') {
          assert.ok(Math.abs(y - 2.7) < 1e-6);
          trunks.push([x, pale]);
        } else if (type === 'far') {
          far.push(x);
        } else {
          near.push([x, pale]);
          mesh.geometry.computeBoundingBox();
          const top = mesh.geometry.boundingBox.clone().applyMatrix4(matrix).max.y;
          // As tall as the survey has it plus what it grew since (residential-photo-trees.js grownTree).
          const id = x === 10 ? 0 : 1, [h, r] = id ? [16, 5] : [14, 4];
          assert.ok(top <= 3 + grownTree(id, h, r, 0, null).h + 1e-6, `${x}: ${top}`);
          assert.ok(top > 3 + h);
        }
      }
    }
    assert.equal(trees.trees.length, 3);
    assert.deepEqual(near, [[10, 1], [116, 0]]);
    // The near, mid and far models cross-fade over short bands, so 116 m is mid detail only.
    assert.deepEqual(far.sort((a, b) => a - b), [360]);
    assert.deepEqual(trunks, [[10, 1], [116, 0]]);
  } finally {
    trees.dispose();
  }
});

test('tree streaming keeps crowns across screen edges and responds to camera turns and resizing', () => {
  const world = {
    bounds: { minX: -512, minZ: -512 },
    heightAt: () => 0,
    trees: Float32Array.of(
      0, -180, 16, 6, 0,
      115, -180, 16, 12, 0,
      225, -180, 16, 6, 0,
      0, 180, 16, 6, 0,
    ),
  };
  const trees = buildTrees(world, QUALITY.high);
  const camera = new PerspectiveCamera(60, 1, 0.3, 1000);
  camera.position.y = 12;
  const matrix = new Matrix4();
  const crowns = () => {
    trees.update(camera, 0);
    const result = new Set();
    for (const mesh of trees.group.children) {
      // Crowns of every species level (mid-detail models at 180 m, impostors past 230 m); not trunks.
      if (!['near', 'mid', 'far'].includes(mesh.userData.treeLod) || !mesh.count) continue;
      assert.deepEqual(mesh.instanceMatrix.updateRanges, [{ start: 0, count: mesh.count * 16 }]);
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        result.add(`${matrix.elements[12]},${matrix.elements[14]}`);
      }
    }
    return result;
  };
  try {
    assert.deepEqual(crowns(), new Set(['0,-180', '115,-180']));
    camera.aspect = 3;
    camera.updateProjectionMatrix();
    assert.deepEqual(crowns(), new Set(['0,-180', '115,-180', '225,-180']));
    camera.lookAt(0, 12, 180);
    assert.deepEqual(crowns(), new Set(['0,180']));
    camera.lookAt(0, 200, 0);
    assert.deepEqual(crowns(), new Set());

    for (let i = 0; i < 5; i++) {
      camera.rotation.set(0, i * 0.1, 0);
      crowns();
    }
    const uploads = trees.group.children.map((mesh) => mesh.instanceMatrix.version);
    for (let i = 5; i < 20; i++) {
      camera.rotation.set(0, i * 0.1, 0);
      assert.equal(crowns().size, 4);
    }
    assert.deepEqual(trees.group.children.map((mesh) => mesh.instanceMatrix.version), uploads);
    camera.lookAt(0, 12, 180);
    for (let i = 0; i < 6; i++) crowns();
    assert.deepEqual(crowns(), new Set(['0,180']));
  } finally {
    trees.dispose();
  }
});

test('water depth samples stay inside their own padded tile', async () => {
  const { waterDepthAtlas } = await import('../../public/golf/js/scenery.js');
  const bounds = { minX: 0, minZ: 0, maxX: 4096, maxZ: 4096 };
  const body = (x, level) => ({ level, poly: [[x, 0], [x + 12, 0], [x + 12, 10], [x, 10]] });
  const bodies = [body(0, 1.0), body(4000, 0.25), { ...body(122, 3), kind: 'pool' }];
  const atlas = waterDepthAtlas({ heightAt: () => 0 }, bodies, bounds);
  const sample = (t, i, j) => atlas.texture.image.data[(t.y + j) * atlas.width + t.x + i];
  assert.equal(atlas.tiles.size, 2);
  assert.ok(atlas.texture.image.data.length < 240);
  for (const pond of bodies.slice(0, 2)) {
    const t = atlas.tiles.get(pond);
    assert.equal(sample(t, 2, 2), Math.round(pond.level * 255 / 2));
    assert.equal(sample(t, 0, 3), 0);
    assert.equal(sample(t, t.w - 1, 3), 0);
    assert.equal(sample(t, 3, t.h - 1), 0);
  }
  atlas.texture.dispose();
});
