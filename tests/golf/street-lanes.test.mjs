import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { buildRoads, drawnRoads, pavementSections, styleOf } from '../../public/golf/js/roads.js';
import { LANE_SURVEY, lanePaint, surveyedStretches } from '../../public/golf/js/street-lanes.js';
import { SIDE_PAVING, sideStrips, straightenPair } from '../../public/golf/js/side-paving.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildLanes } from '../../public/golf/js/traffic.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const city = await loadCityWorld(root.href, null, async url => new Response(await readFile(new URL(url))));
const { group, dispose } = buildRoads(city, {});
test.after(dispose);
const NAMES = { 14: 'white', 15: 'white dashed', 16: 'white dotted', 22: 'yellow', 25: 'double yellow', 26: 'turn lane, broken on the east', 27: 'turn lane, broken on the west' };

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
const check = (z, expected, list, x0 = 130, x1 = 170) => {
  const found = across(z, x0, x1, list);
  assert.deepEqual(found.map(([name]) => name), expected.map(([name]) => name), `z ${z}: ${found.map(([n, x]) => `${n} ${x.toFixed(1)}`).join(', ')}`);
  found.forEach(([name, x], i) => assert.ok(Math.abs(x - expected[i][1]) < .2, `${name} at z ${z}: x ${x.toFixed(2)}, not ${expected[i][1]}`));
};

test('the downtown blocks have the lines of the photos and the orthophoto, near and far', () => {
  for (const list of [0, 1]) {
    // Photo 4622: a hatched median between two double yellow lines, two lanes each way and a parking lane at each kerb.
    check(1596.5, [['white', 139.05], ['white dashed', 141.7], ['double yellow', 144.6], ['double yellow', 147.2], ['white dashed', 150.9], ['white', 154.75]], list);
    // Photo 6214: four parallel stalls on the east side, north of Calhoun.
    check(1485.5, [['white', 138.25], ['white dashed', 141.4], ['double yellow', 144.6], ['double yellow', 146.5], ['white dashed', 150.9], ['white', 154.1]], list);
    // By the courthouse: the left bay for Webster and the right-turn lane; then the left bay for Jackson.
    check(1662, [['white', 139.55], ['white dashed', 142.6], ['double yellow', 145.6], ['white', 149.3], ['white dashed', 152.9], ['white', 156.4], ['white', 159.8]], list);
    check(1716, [['white', 139.45], ['white dashed', 142.8], ['white', 146.4], ['double yellow', 149.6], ['white dashed', 153], ['white dashed', 156.4], ['white', 159.8]], list);
    check(1765, [['white', 139.75], ['white dashed', 143.3], ['double yellow', 146.8], ['white', 149.85], ['white dashed', 153.4], ['white', 157.1]], list);
  }
});

test('surveyed paint lies on the streets it belongs to, just above them', () => {
  const paved = [...drawnRoads(city.course), ...city.course.parkingBays, ...city.course.sidePaving].filter(({ name, width }) => !name || width < 5 || /Washington|US 65/.test(name))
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
    const arms = drawnRoads(city.course).filter(({ a, b }) => a === j || b === j), main = arms.filter((road) => [0, 11].includes(styleOf(road)) && /Washington/.test(road.name));
    if (main.length === 2 && arms.length > 2) passed.push([x, z, arms.find((road) => !main.includes(road))]);
  });
  assert.ok(passed.length > 20 && roads.length, `${passed.length} side streets`);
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
  assert.deepEqual(lanePaint({ ...road, id: 1 }, 9.3, sections), { lines: [], arrows: [], shapes: [] });
});

test('the one-way pair and US 65 south of the bridge have the lanes of the orthophoto', () => {
  for (const list of [0, 1]) {
    // The left bay before the signal, with the yellow edge line on the paving beside it; two lanes with shoulders beyond it.
    check(262, [['white', 234.35], ['white dashed', 238.1], ['white', 241.9]], list, 228, 250);
    check(180, [['white', 234.4], ['white dashed', 238.15], ['yellow', 241.85]], list, 228, 250);
    check(4214, [['white', 214.4], ['white dashed', 217.4], ['yellow', 220.5], ['yellow', 223.3], ['white dashed', 226.4], ['white', 229.4]], list, 205, 240);
  }
  const lanes = buildLanes(city.course.roads, city.course.junctions, city.course.bounds);
  const crossing = (z, x0, x1) => lanes.flatMap(({ pts }) => pts.slice(1).flatMap(([bx, bz], i) => {
    const [ax, az] = pts[i], x = ax + (bx - ax) * (z - az) / (bz - az || 1);
    return (az - z) * (bz - z) < 0 && x > x0 && x < x1 ? [Math.sign(bz - az)] : [];
  }));
  assert.deepEqual(crossing(4220, 205, 240).sort(), [-1, -1, 1, 1], 'two lanes each way');
  assert.deepEqual(crossing(120, 230, 245), [1, 1]);
  assert.deepEqual(crossing(120, 250, 275), [-1, -1]);
});

test('turning bays and shoulders join the street, are road underfoot and keep their shape', () => {
  const strips = sideStrips(city.course.roads);
  assert.ok(strips.length >= SIDE_PAVING.length, `${strips.length} strips`);
  for (const { road, side, sections, ribbon } of strips) {
    assert.equal(ribbon.halves.length, ribbon.pts.length);
    for (const [k, [inner, outer]] of sections.entries()) {
      const wide = Math.hypot(outer[0] - inner[0], outer[1] - inner[1]);
      assert.ok(wide > .05 && wide < 9, `${road.name} ${wide}`);
      const eastward = Math.abs(road.pts.at(-1)[0] - road.pts[0][0]) > Math.abs(road.pts.at(-1)[1] - road.pts[0][1]);
      assert.ok((eastward ? outer[1] - inner[1] : outer[0] - inner[0]) * side > 0, 'on its own side');
      if (k && k < sections.length - 1 && wide > 1.5) {
        const x = inner[0] + (outer[0] - inner[0]) * .7, z = inner[1] + (outer[1] - inner[1]) * .7;
        assert.equal(city.streetSurfaceAt(x, z), SURFACE.ROAD, `${road.name} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      }
    }
  }
  // The ribbon of a bay is as wide at each point as the survey says.
  const bay = strips.find(({ road, side }) => road.id === 550181770 && side < 0).ribbon, at = bay.pts.length - 1;
  const near = group.children.flatMap(({ geometry: { attributes: { position: p } } }) => Array.from({ length: p.count }, (_, i) => Math.hypot(p.getX(i) - bay.pts[at][0], p.getZ(i) - bay.pts[at][1])))
    .filter(d => Math.abs(d - bay.halves[at]) < .02);
  assert.ok(near.length >= 2);
});

test('a street has no kerb of its own along a shoulder or bay, and the new kerb faces the verge', () => {
  const strips = sideStrips(city.course.roads), kerbed = new Set(SIDE_PAVING.filter(({ kerb }) => kerb).flatMap(({ ids }) => ids));
  const open = strips.filter(({ kerb }) => kerb);
  assert.ok(open.length >= kerbed.size && open.some(({ road }) => Math.abs(road.pts.at(-1)[0] - road.pts[0][0]) > Math.abs(road.pts.at(-1)[1] - road.pts[0][1])), 'eastward streets as well');
  for (const { road, facing, sections } of open) {
    const k = Math.max(1, sections.length >> 1), at = [0, 1].map(i => (sections[k - 1][0][i] + sections[k][0][i]) / 2), away = [0, 1].map(i => sections[k][1][i] - sections[k][0][i]);
    const step = [0, 1].map(i => sections[k][1][i] - sections[k - 1][1][i]);
    assert.ok((away[0] * -step[1] + away[1] * step[0]) * facing > 0, `${road.name}: the kerb's back is to the verge`);
    // The piece of the street beside the middle of the strip leaves its kerb out on that side.
    const hits = pavementSections(road).flatMap(piece => piece.pts.slice(1).map((b, i) => {
      const a = piece.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((at[0] - a[0]) * dx + (at[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      return { off: Math.hypot(at[0] - a[0] - t * dx, at[1] - a[1] - t * dz), sides: piece.kerbSides ?? [-1, 1], sign: Math.sign(away[0] * -dz + away[1] * dx) };
    })).sort((p, q) => p.off - q.off);
    assert.ok(!hits[0].sides.includes(hits[0].sign), `${road.name} keeps a kerb at ${at.map(v => v.toFixed(1))}`);
  }
});

test('the pair leaves and joins the two-way street in line with its lanes', () => {
  const pieces = id => city.course.roads.filter(road => road.id === id).sort((a, b) => Math.min(...a.pts.map(p => p[1])) - Math.min(...b.pts.map(p => p[1])));
  for (const [id, first, last] of [[550181767, 237.8, 219.4], [550181766, 249.8, 230.9]]) {
    const lines = pieces(id).map(({ pts }) => (pts[0][1] < pts.at(-1)[1] ? pts : pts.slice().reverse()));
    assert.ok(Math.abs(lines[0][0][0] - first) < .01 && Math.abs(lines.at(-1).at(-1)[0] - last) < .01);
    lines.forEach((pts, i) => {
      if (i) assert.ok(Math.hypot(pts[0][0] - lines[i - 1].at(-1)[0], pts[0][1] - lines[i - 1].at(-1)[1]) < .01, 'no gap');
      for (let k = 1; k < pts.length; k++) assert.ok(pts[k][1] > pts[k - 1][1] && Math.abs(pts[k][0] - pts[k - 1][0]) < 1.2 * (pts[k][1] - pts[k - 1][1]), 'and no fold');
    });
  }
  const other = { id: 1, pts: [[0, 0], [0, 50]] };
  assert.equal(straightenPair([other])[0], other);
});

test('no street lamp or signal mast stands in a turning bay, a shoulder or a widened street', () => {
  const posts = [...planStreets(city, () => 'all').values()].flat().filter(({ type }) => type === 'light' || type === 'signal');
  assert.ok(posts.length > 500, `${posts.length} posts`);
  // Lamps that a photo survey placed itself are that survey's own business, and a store's lot has its own islands.
  const surveyed = new Set(city.course.surveyedStreetProps ?? []);
  assert.deepEqual(posts.filter(p => !surveyed.has(p) && p.form !== 'lot' && city.streetSurfaceAt(p.x, p.z) === SURFACE.ROAD).map(p => `${p.type} ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`), []);
});
