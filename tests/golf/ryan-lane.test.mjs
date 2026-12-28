import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { CityNavigation } from '../../public/golf/js/city-navigation.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { moveLines } from '../../public/golf/js/street-lines.js';

// Use the downtown street and rail network without loading a second terrain model.
const data = new URL('../../public/golf/data2/', import.meta.url);
const { roads: original, junctions, railway } = JSON.parse(await readFile(new URL(DOWNTOWN, data), 'utf8'));
const course = { junctions };
const roads = moveLines(course, original);
const navigation = new CityNavigation(roads);
const west = [1108.8, 2963.7];
// East Ryan Lane shifts from +.5 m at x=1149 to +.9 m at x=1165.
const east = [1149.7, 2963.5 + .5 + .4 * .7 / 16];

test('the Ryan Lane survey moves only the east bridge end and keeps both ends on their own streets', () => {
  for (const [id, end, before, after] of [[18569284, -1, west, west], [315253669, 0, [1149.7, 2963.5], east]]) {
    const index = original.findIndex(road => road.id === id && road.pts.at(end)[0] === before[0]);
    assert.ok(index >= 0, `missing original Ryan Lane end on ${id}`);
    assert.deepEqual(original[index].pts.at(end), before);
    const road = roads[index];
    const [x, z] = road.pts.at(end);
    assert.ok(Math.hypot(x - after[0], z - after[1]) < 1e-6, `surveyed end of ${id} at ${x}, ${z}`);
    assert.deepEqual(course.junctions[end === 0 ? road.a : road.b], [x, z], `junction follows the end of ${id}`);
    assert.equal(navigation.snap(after)?.segment.way.id, id);
  }
});

// The railway goes over US 36 Business here. Require a street leg to cross
// this span, since just visiting a southern street cannot identify the crossing.
const railBridge = railway.find(line => line.id === 116656860);
const side = ([x, z], [u, v], [px, pz]) => (u - x) * (pz - z) - (v - z) * (px - x);

for (const [direction, start, end] of [['eastbound', west, east], ['westbound', east, west]]) {
  test(`Ryan Lane ${direction} from the surveyed bridge end uses the open southern rail crossing`, () => {
    const detour = navigation.between(start, end);
    assert.ok(detour?.streetDistance > 2000 && detour.streetDistance < 2700);
    assert.ok(Math.abs(detour.distance - detour.streetDistance) < 1e-6, 'the street route reaches both bridge ends');
    assert.ok(railBridge?.bridge && railBridge.pts.every(([, z]) => z > 3700), 'the southern rail span is mapped');
    const [c, d] = railBridge.pts;
    assert.ok(detour.streetNames.some((name, i) => {
      if (name !== 'US 36 Business') return false;
      const a = detour.street[i], b = detour.street[i + 1];
      return (b[0] - a[0]) * (end[0] - start[0]) > 0
        && side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
    }), `the route passes ${direction} under the rail bridge on US 36 Business`);
  });
}
