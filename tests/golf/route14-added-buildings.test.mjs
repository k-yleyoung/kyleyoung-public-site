// Buildings the map lacks that the route 14 pictures show: they stand in the loaded city once, build cleanly and replace the trees the
// laser scan had made of them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { STREET_VIEW_PASSES } from '../../public/golf/js/street-view-blocks.js';
import { landmarkBusinessIds } from '../../public/golf/js/landmark-business-fronts.js';
import { dec21cRoute14Pass } from '../../public/golf/js/dec21c-route14-photo-homes.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ADDED = [[-2114001, -313.4, 1869.2], [-2114002, -1020.9, -2626.5], [-2114003, 1281.4, 377], [-2114004, 1675.8, 1390.4], [-2114005, 1679.8, 1390.4], [-2114006, 1470, 3040],
  [-2114007, 862.2, 1914.4], [-2114008, -300.2, 1875], [-2114009, -919.5, -1458.9], [-2114010, 2706.1, 3633.5], [-2114011, -1031.1, 226.6], [-2114012, -1026.3, 233.6], [-2114013, 1458, 1079]];

test('each added building stands in the city once, solid and within budget', () => {
  for (const [id, x, z] of ADDED) {
    const [b, twin] = w.course.buildings.filter(b => b.id === id);
    assert.ok(b && !twin, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.ok(w.buildingAt(x, z), `${id} can be walked through`);
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer(), built = buildBuilding(mesh, b, { ground: (x, z) => w.heightAt(x, z), lod, yardWorld: w }), hall = id === -2114006;
      assert.deepEqual(built.warnings, [], `${id} ${lod}`);
      assert.ok(built.triangles > 12 && built.triangles <= (lod === 'near' ? (hall ? 2500 : 1500) : hall ? 120 : 60), `${id} ${lod} ${built.triangles}`);
      assert.ok(mesh.pos.every(Number.isFinite), String(id));
    }
  }
});

test('the scan trees on them are out, and running the pass again adds nothing', () => {
  // The trees really planted, not the list of what should go: a wrong crown radius in that list leaves the tree standing.
  const planted = new Set(); for (let i = 0; i < w.trees.length; i += 5) planted.add(w.trees[i] + ',' + w.trees[i + 1]);
  for (const at of ['-314.5,1875.5', '-1021.5,-2629.5', '-1021.5,-2623.5', '-1019.5,-2626.5', '1439.5,3037.5', '1439.5,2995.5', '1439.5,3083.5', '865.5,1911.5', '861.5,1917.5', '855.5,1916.5', '-922.5,-1466.5']) assert.ok(!planted.has(at), at);
  const course = { buildings: [...w.course.buildings], photoTreeExclusions: w.course.photoTreeExclusions };
  dec21cRoute14Pass.finish(course);
  assert.equal(course.buildings.length, w.course.buildings.length);
});

test('the lane that the plant hall closed ends in front of it, and the yard behind it keeps its own way in', () => {
  const lane = w.course.roads.filter(r => r.id === 852670080), south = lane.find(r => r.pts[0][1] > 3200 && r.pts.at(-1)[1] < 3200);
  assert.equal(south.b, -1);
  for (const r of lane) for (let i = 1; i < r.pts.length; i++) for (let t = 0; t <= 1; t += .02) {
    const [x, z] = [0, 1].map(k => r.pts[i - 1][k] + (r.pts[i][k] - r.pts[i - 1][k]) * t);
    assert.notEqual(w.buildingAt(x, z)?.id, -2114006, `${x},${z}`);
  }
  assert.ok(lane.some(r => r.pts.at(-1)[1] < 2960), 'the piece from the yard to Corporate Drive stays');
});

test('no other pass claims a building of this one', () => {
  const mine = new Set([...dec21cRoute14Pass.homeIds, ...dec21cRoute14Pass.lightIds]);
  assert.ok(mine.size > 60);
  assert.deepEqual([...landmarkBusinessIds].filter(id => mine.has(id)), []);
  for (const p of STREET_VIEW_PASSES) if (p !== dec21cRoute14Pass) assert.deepEqual([...(p.homeIds ?? []), ...(p.lightIds ?? [])].filter(id => mine.has(id)), [], p.name);
});
