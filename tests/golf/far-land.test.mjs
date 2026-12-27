// The far land: hills under the hidden tiles, land past the playable map, and woods (far-land.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { photoTiles, tileGrid } from '../../public/golf/js/tile-layout.js';
import { farLandGeometry, farRoads, outerWoods, plantedWoods } from '../../public/golf/js/far-land.js';
import { landFields } from '../../public/golf/js/land-fields.js';
import { ATMOSPHERE_GLSL, FAR_LAND, FAR_LAND_GLSL } from '../../public/golf/js/terrain.js';
import { SKY_FRAGMENT } from '../../public/golf/js/gfx-sky.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld(data.href, null, async url => new Response(await readFile(new URL(url))));
const tiles = [...photoTiles(w.course, tileGrid(w.course), true)];
const woods = outerWoods().concat(plantedWoods(w));
const strips = farLandGeometry(tiles, (x, z) => w.heightAt(x, z), woods, farRoads(w));

test('the far land covers every tile at its real height, with no plate under the hills', () => {
  const { position, aCrown } = strips[0].geometry.attributes, corners = new Map();
  for (let i = 0; i < position.count; i++) if (!aCrown.getX(i)) corners.set(`${position.getX(i)},${position.getZ(i)}`, Math.max(position.getY(i), corners.get(`${position.getX(i)},${position.getZ(i)}`) ?? 0));
  for (const t of tiles) for (const [x, z] of [[t.x0, t.z0], [t.x1, t.z1]]) {
    assert.ok(Math.abs(corners.get(`${x},${z}`) - w.heightAt(x, z)) < 0.01, `${x}, ${z}`);
  }
});

test('far land and woods stay within a small budget', () => {
  const triangles = strips.reduce((sum, { geometry }) => sum + geometry.index.count / 3, 0);
  assert.ok(strips.length <= 4);
  assert.ok(triangles < 125000, `${triangles} triangles`);
  for (const { geometry, parts } of strips) {
    assert.equal(parts.at(-1).end, geometry.index.count);
    assert.equal(geometry.attributes.position, strips[0].geometry.attributes.position);
    for (let i = 0; i < geometry.index.count; i += 97) assert.ok(geometry.index.getX(i) < geometry.attributes.position.count);
  }
});

test('only what the tiles and trees draw themselves is folded away near the viewer', () => {
  const { aFar, position, aCrown } = strips[0].geometry.attributes;
  let always = 0, folded = 0;
  for (let i = 0; i < aFar.count; i++) {
    const playable = aFar.getX(i) < aFar.getZ(i);
    if (playable) folded++; else always++;
    const x = position.getX(i), z = position.getZ(i);
    // Land outside the playable map has no other mesh, and must never fold.
    if (playable && !aCrown.getX(i)) assert.ok(tiles.some(t => !t.scenic && x >= t.x0 && x <= t.x1 && z >= t.z0 && z <= t.z1), `${x}, ${z}`);
  }
  assert.ok(always > 20000 && folded > 20000);
});

test('woods stand where the photo has them: on creeks and hedgerows, not on fields or houses', () => {
  const outer = outerWoods();
  assert.ok(outer.length > 4000);
  let inside = 0;
  for (const { x0, z0, x1, z1 } of outer) if (w.inBounds((x0 + x1) / 2, (z0 + z1) / 2)) inside++;
  assert.ok(inside < outer.length * 0.02, `${inside} on playable land`);
  const crops = landFields().filter(f => f.kind === 'corn' || f.kind === 'soybeans');
  const planted = plantedWoods(w);
  assert.ok(planted.length > 2000);
  for (const { x0, z0, x1, z1, height } of planted) {
    assert.ok(x1 - x0 < 150 && z1 - z0 < 60 && height > 4 && height < 30);
  }
  // Downtown keeps its street trees as they are: no hull over its blocks.
  const downtown = planted.filter(h => h.x1 > -200 && h.x0 < 300 && h.z1 > 1800 && h.z0 < 2500);
  assert.ok(downtown.length < 12, `${downtown.length} hulls downtown`);
  assert.ok(crops.length > 50);
});

test('the drawn land turns into the fields of the sky dome before the camera stops drawing it', async () => {
  const reach = [];
  for (const file of ['city.js', 'dev-world.js']) {
    const source = await readFile(new URL(`../../public/golf/js/${file}`, import.meta.url), 'utf8');
    reach.push(+source.match(/new THREE\.PerspectiveCamera\([^)]*, (\d+)\)/)[1]);
  }
  assert.ok(FAR_LAND.from < FAR_LAND.to && FAR_LAND.to < Math.min(...reach), `${reach}`);
  const handOver = `smoothstep(${FAR_LAND.from.toFixed(1)}, ${FAR_LAND.to.toFixed(1)}, `;
  for (const file of ['far-land.js', 'terrain.js']) {
    const source = await readFile(new URL(`../../public/golf/js/${file}`, import.meta.url), 'utf8');
    assert.ok(source.replaceAll('${FAR_LAND.from.toFixed(1)}', FAR_LAND.from.toFixed(1)).replaceAll('${FAR_LAND.to.toFixed(1)}', FAR_LAND.to.toFixed(1)).includes(handOver), file);
  }
  // The dome draws the same fields, in the same haze, as the land it carries on from.
  assert.ok(SKY_FRAGMENT.includes(FAR_LAND_GLSL) && SKY_FRAGMENT.includes(ATMOSPHERE_GLSL));
  assert.match(SKY_FRAGMENT, /if \(d\.y < 0\.0\) col = farView\(d, pixel, col\);/);
});

test('highways and country roads go on where the ground tiles end, each piece folded with its own tile', () => {
  const { aFar, position, aCrown } = strips[0].geometry.attributes, spots = new Map(), near = (x, z) => `${Math.round(x / 32)},${Math.round(z / 32)}`;
  let bands = 0, onward = 0;
  for (let i = 0; i < position.count; i++) {
    if (aCrown.getX(i) < 3) continue;
    bands++;
    const x = position.getX(i), z = position.getZ(i);
    if (aFar.getX(i) >= aFar.getZ(i)) { onward++; continue; }
    assert.ok(x > aFar.getX(i) - 45 && x < aFar.getZ(i) + 45 && z > aFar.getY(i) - 45 && z < aFar.getW(i) + 45, `${x}, ${z}`);
  }
  assert.ok(bands > 1500 && bands < 6000, `${bands} corners`);
  for (const { geometry: { index } } of strips) for (let i = 0; i < index.count; i += 3) {
    const [a, b] = [index.getX(i), index.getX(i + 1)];
    if (aCrown.getX(a) < 3) continue;
    for (let k = 0; k <= 1; k += 1 / 16) {
      const [x, y, z] = ['getX', 'getY', 'getZ'].map(get => position[get](a) + (position[get](b) - position[get](a)) * k);
      spots.set(near(x, z), Math.max(y, spots.get(near(x, z)) ?? -Infinity));
    }
  }
  // US 36 goes on past the end of the map's line at x = -960, both ways, also over the gap in the aerial.
  assert.ok(onward > 100 && onward < bands / 2, `${onward} corners past the map's lines`);
  const far = farRoads(w).filter(r => r.onward);
  for (const [x, z] of [[-1300, 3880], [-1300, 3909], [-2000, 3937], [-2100, -1042], [4612, -400]]) {
    const off = Math.min(...far.flatMap(({ pts }) => pts.map(p => Math.hypot(p[0] - x, p[1] - z))));
    assert.ok(off < 22, `no road at ${x}, ${z}: ${off.toFixed(0)} m`);
  }
  for (const { pts, half } of far) assert.ok(half > 2 && half < 8 && pts.every(([x, z]) => x >= -2752 && x <= 5696 && z >= -2924 && z <= 4756));
  for (const road of w.course.roads.filter(r => r.kind === 'trunk' || r.kind === 'primary')) for (let i = 1; i < road.pts.length; i++) {
    const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 32);
    for (let k = 0; k < n; k++) {
      const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
      const y = [-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => spots.get(near(x + 32 * a, z + 32 * b)) ?? -Infinity));
      assert.ok(Math.max(...y) > w.heightAt(x, z) - 9, `${road.name} at ${x}, ${z}`);
    }
  }
  // The streets of the town stay in the photo, under their trees.
  const streets = farRoads(w).filter(({ pts }) => pts.every(([x, z]) => x > -150 && x < 250 && z > 1850 && z < 2450));
  assert.ok(streets.length < 25, `${streets.length} downtown`);
});
