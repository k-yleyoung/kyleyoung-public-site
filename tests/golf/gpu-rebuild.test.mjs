import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { asBuilt, restoreGraphics } from '../../public/golf/js/gpu-release.js';
import { MAT_CONDITION } from '../../public/golf/js/mat-condition.js';
import { buildCanopyShadows } from '../../public/golf/js/canopy-shadows.js';
import { SurfaceTiles } from '../../public/golf/js/surface-tiles.js';
import { addHomeSites } from '../../public/golf/js/home-listings.js';
import { towerBase } from '../../public/golf/js/local-tower.js';
import { wtcBase } from '../../public/golf/js/local-wtc.js';
import { buildRoads } from '../../public/golf/js/roads.js';
import { groundNormals, groundUniforms, sunDirection } from '../../public/golf/js/terrain.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const same = (a, b) => Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.from(b.buffer, b.byteOffset, b.byteLength)) === 0;

test('what lost graphics build again equals the first, although the game has changed the city since', async () => {
  const data = new URL('../../public/golf/data2/', import.meta.url);
  const world = await loadCityWorld(data.href, null, async (url) => new Response(await readFile(new URL(url))));
  const shade = (w) => buildCanopyShadows(w, sunDirection(), 1);
  const roads = (w) => { const list = []; buildRoads(w, {}).group.traverse((m) => { if (m.isMesh) list.push(m.geometry); }); return list; };
  const first = { shade: shade(world), normals: groundNormals(world), roads: roads(world) };
  groundUniforms(world, {}, first.normals);
  const wear = MAT_CONDITION.tMatCondition.value, worn = wear.image.data.slice(), bounds = MAT_CONDITION.uMatCondition.value.clone();
  wear.onUpdate(wear); // uploaded: the pixels are let go
  assert.equal(wear.image.data, null);
  const built = asBuilt(world), count = world.course.buildings.length;
  // The order of city.js and roam.js.
  addHomeSites(world, {});
  towerBase(world);
  wtcBase(world);
  assert.ok(world.course.buildings.length >= count + 2, 'the towers are buildings of the city now');
  assert.equal(built.course.buildings.length, count);
  assert.equal(built.trees, world.trees, 'nothing large is copied');

  const again = { shade: shade(built), normals: groundNormals(built), roads: roads(built) };
  for (const side of ['width', 'height']) assert.equal(again.shade.texture.image[side], first.shade.texture.image[side]);
  for (const name of ['uCanopyBounds', 'uCanopyHeights']) assert.deepEqual(again.shade.uniforms[name].value, first.shade.uniforms[name].value);
  assert.ok(same(again.shade.texture.image.data, first.shade.texture.image.data), 'tree and roof shade');
  for (const part of ['outer', 'inner']) assert.ok(same(again.normals[part].image.data, first.normals[part].image.data), `${part} ground normals`);
  assert.equal(again.roads.length, first.roads.length);
  again.roads.forEach((g, i) => {
    for (const [name, a] of Object.entries(g.attributes)) assert.ok(same(a.array, first.roads[i].attributes[name].array), `road mesh ${i} ${name}`);
    assert.ok(same(g.index.array, first.roads[i].index.array), `road mesh ${i} index`);
  });
  restoreGraphics();
  assert.equal(MAT_CONDITION.tMatCondition.value, wear);
  assert.ok(same(wear.image.data, worn), "the walls' wear");
  assert.deepEqual(MAT_CONDITION.uMatCondition.value, bounds);
  // The fault this guards against: from the changed city the picture has another scale.
  assert.notDeepEqual(shade(world).uniforms.uCanopyHeights.value, first.shade.uniforms.uCanopyHeights.value);
});

test('the copy kept for lost graphics does not hold on to the plain ground grid once the game has packed it', () => {
  const plain = new Uint8Array(64 * 32).fill(3), world = { surface: plain, course: { buildings: [] } }, built = asBuilt(world);
  assert.equal(built.surface, plain);
  world.surface = new SurfaceTiles(plain, 64, 32);
  assert.equal(built.surface, world.surface);
  assert.ok(built.surface.pack());
  assert.equal(built.surface.raw, null);
  assert.equal(built.surface.at(40, 20), 3);
});
