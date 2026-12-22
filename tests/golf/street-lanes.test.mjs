import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { buildRoads, drawnRoads, styleOf } from '../../public/golf/js/roads.js';
import { LANE_SURVEY, lanePaint, surveyedStretches } from '../../public/golf/js/street-lanes.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const city = await loadCityWorld(root.href, null, async url => new Response(await readFile(new URL(url))));
const { group, dispose } = buildRoads(city, {});
test.after(dispose);
const NAMES = { 14: 'white', 15: 'white dashed', 16: 'white dotted', 22: 'yellow bar', 25: 'double yellow', 26: 'turn lane, broken on the east', 27: 'turn lane, broken on the west' };

/** The surveyed strips a line at z crosses between two x, west to east: [name, x of the middle]. `list` 0 near, 1 far. */
function across(z, x0, x1, list = 0) {
  const spans = [];
  for (const { geometry: { index, boundingBox, userData, attributes: { position: p, aStyle } } } of group.children) {
    if (boundingBox.min.z > z || boundingBox.max.z < z || boundingBox.min.x > x1 || boundingBox.max.x < x0) continue;
    for (let i = list ? userData.near : 0; i < (list ? index.count : userData.near); i += 3) {
      const v = [0, 1, 2].map(k => index.getX(i + k)), kind = aStyle.getX(v[0]);
      if (kind < 14) continue;
      const xs = v.flatMap((a, k) => {
        const b = v[(k + 1) % 3], az = p.getZ(a) - z, bz = p.getZ(b) - z;
        return az * bz < 0 ? [p.getX(a) + (p.getX(b) - p.getX(a)) * az / (az - bz)] : [];
      });
      if (xs.length) spans.push([kind, Math.min(...xs), Math.max(...xs)]);
    }
  }
  const out = [];
  for (const [kind, a, b] of spans.filter(([, a, b]) => a > x0 && b < x1).sort((p, q) => p[0] - q[0] || p[1] - q[1])) {
    const last = out.at(-1);
    if (last?.[0] === kind && a < last[2] + .01) last[2] = Math.max(last[2], b); else out.push([kind, a, b]);
  }
  return out.map(([kind, a, b]) => [NAMES[kind], (a + b) / 2]).sort((p, q) => p[1] - q[1]);
}
const check = (z, expected, list) => {
  const found = across(z, 130, 170, list);
  assert.deepEqual(found.map(([name]) => name), expected.map(([name]) => name), `z ${z}: ${found.map(([n, x]) => `${n} ${x.toFixed(1)}`).join(', ')}`);
  found.forEach(([name, x], i) => assert.ok(Math.abs(x - expected[i][1]) < .2, `${name} at z ${z}: x ${x.toFixed(2)}, not ${expected[i][1]}`));
};

test('the downtown blocks have the lines of the photos and the orthophoto, near and far', () => {
  for (const list of [0, 1]) {
    // Photo 4622: a hatched median between two double yellow lines, two lanes each way and a parking lane at each kerb.
    check(1596.5, [['white', 139.05], ['white dashed', 141.7], ['double yellow', 144.6], ['double yellow', 147.2], ['white dashed', 150.9], ['white', 154.75]], list);
    // By the courthouse: the left bay for Webster and the right-turn lane; then the left bay for Jackson.
    check(1662, [['white', 139.55], ['white dashed', 142.6], ['double yellow', 145.6], ['white', 149.3], ['white dashed', 152.9], ['white', 156.4], ['white', 159.8]], list);
    check(1716, [['white', 139.45], ['white dashed', 142.8], ['white', 146.4], ['double yellow', 149.6], ['white dashed', 153], ['white dashed', 156.4], ['white', 159.8]], list);
    check(1765, [['white', 139.75], ['white dashed', 143.3], ['double yellow', 146.8], ['white', 149.85], ['white dashed', 153.4], ['white', 157.1]], list);
  }
});

test('surveyed paint lies on the streets it belongs to, just above them', () => {
  const paved = [...drawnRoads(city.course), ...city.course.parkingBays].filter(({ name, width }) => !name || width < 5 || /Washington/.test(name))
    .flatMap(road => road.pts.slice(1).map((b, i) => [...road.pts[i], ...b, road.width / 2 + .45]));
  let count = 0;
  for (const { geometry: { attributes: { position: p, aStyle, aRoad } } } of group.children) for (let i = 0; i < p.count; i++) {
    if (aStyle.getX(i) < 14) continue;
    count++;
    const x = p.getX(i), z = p.getZ(i), above = p.getY(i) - city.roadHeightAt(x, z);
    assert.ok(above > .09 && above < .16 || Math.abs(above) > 2, `${above.toFixed(3)} at ${x.toFixed(1)}, ${z.toFixed(1)}`); // the last: over the railway
    assert.ok(Number.isFinite(aRoad.getX(i)) && Number.isFinite(aRoad.getY(i)));
    assert.ok(paved.some(([ax, az, bx, bz, reach]) => {
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
      return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)) < reach;
    }), `beside the street at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
  assert.ok(count > 800 && count < 9000, `${count} corners`);
});

test('the shader paints the ordinary stretches and leaves the surveyed ones alone', () => {
  let on = 0, off = 0;
  for (const { geometry: { attributes: { position: p, aStyle } } } of group.children) for (let i = 0; i < p.count; i++) {
    const style = Math.round(aStyle.getX(i)), own = aStyle.getX(i) - style;
    if (own === 0 || style > 11) continue;
    const z = p.getZ(i), inside = LANE_SURVEY.some(({ from, to, own: keep }) => !keep && z > from + 12 && z < to - 12);
    if (inside) { assert.ok(own > .001, `off at z ${z}`); off++; }
    if (own < 0) on++;
  }
  assert.ok(off > 500 && on > 20, `${off} off, ${on} beside a stretch`);
  assert.deepEqual(surveyedStretches({ id: 18568646, pts: [[244, 1240], [248, 2080]] }), [], 'other streets keep their paint');
  for (const road of city.course.roads.filter(({ id }) => id === 550181765 || id === 550181761)) assert.ok([0, 11].includes(styleOf(road)));
});

test('Washington Street\'s lines run past the side streets that end at it, and nothing covers them', () => {
  const { roads, junctions, signals } = city.course, passed = [];
  junctions.forEach(([x, z], j) => {
    if (signals.includes(j)) return;
    const arms = drawnRoads(city.course).filter(({ a, b }) => a === j || b === j), main = arms.filter((road) => [0, 11].includes(styleOf(road)));
    if (main.length === 2 && arms.length > 2) passed.push([x, z, arms.find((road) => !main.includes(road))]);
  });
  assert.ok(passed.length > 25 && roads.length, `${passed.length} side streets`);
  for (const [x, z] of passed) for (const { geometry: { boundingBox: box, attributes: { position: p, aStyle, aRoad } } } of group.children) {
    if (x < box.min.x || x > box.max.x || z < box.min.z || z > box.max.z) continue;
    for (let i = 0; i < p.count; i++) {
      if (Math.hypot(p.getX(i) - x, p.getZ(i) - z) > 6.5) continue; // the lane lines lie 5.8 m out
      const style = Math.round(aStyle.getX(i));
      assert.ok([0, 11, 12].includes(style) || style > 13, `style ${style} over the lines at ${x}, ${z}`);
      if (style === 0 || style === 11) assert.ok(aRoad.getZ(i) >= 2.5 && aRoad.getW(i) >= 2.5, `the lines fade at ${x}, ${z}`);
    }
  }
});

test('arrows point where their traffic goes, in the middle lane', () => {
  const road = { id: 550181761, pts: [[200, 2800], [200, 2900]] }; // runs south
  const sections = Array.from({ length: 11 }, (_, i) => ({ x: 200, z: 2800 + 10 * i, nx: -1, nz: 0, along: 10 * i }));
  const { arrows, lines } = lanePaint(road, 9.3, sections);
  assert.deepEqual(arrows.map(({ x, z, heading, ways }) => [x, z, +Math.cos(heading).toFixed(3), ways]), [[200, 2862, -1, 'L'], [200, 2867, 1, 'L']], 'one for each direction');
  assert.equal(lines.length, 0, 'an ordinary stretch');
  assert.deepEqual(lanePaint({ ...road, id: 1 }, 9.3, sections), { lines: [], arrows: [] });
});
