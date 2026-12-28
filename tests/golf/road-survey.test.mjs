import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { GRAVEL_LOTS, gravelLotPavement } from '../../public/golf/js/gravel-lots.js';
import { MAT_ROAD_GLSL } from '../../public/golf/js/mat-road.js';
import { ROAD_SURVEY, surveyRoads, withRoadSurvey } from '../../public/golf/js/road-survey.js';
import { GeoBuffer } from '../../public/golf/js/houses.js';
import { buildRoads, drawnRoads, hasSewers, pavementSections, styleOf, surfaceOf } from '../../public/golf/js/roads.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { WIDTH_SURVEY } from '../../public/golf/js/street-widths.js';
import { loadCityWorld, pointInPolygon } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async url => new Response(await readFile(new URL(url)));
const world = await loadCityWorld(data.href, null, fromMap);
const roads = world.course.roads;
const segments = id => roads.filter(road => road.id === id);
const nearest = (id, x, z) => {
  let best = null, bestDistance = Infinity;
  for (const road of segments(id)) {
    for (let k = 0; k < road.pts.length - 1; k++) {
      const [ax, az] = road.pts[k], [bx, bz] = road.pts[k + 1];
      const dx = bx - ax, dz = bz - az, span = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / span));
      const d = Math.hypot(x - ax - t * dx, z - az - t * dz);
      if (d < bestDistance) { best = road; bestDistance = d; }
    }
  }
  return best;
};
const area = poly => Math.abs(poly.reduce((sum, [x, z], i) => {
  const [nx, nz] = poly[(i + 1) % poly.length];
  return sum + x * nz - nx * z;
}, 0)) / 2;

test('the survey covers at least 40 streets, each with photo evidence and known values', () => {
  const streets = new Set(ROAD_SURVEY.map(record => record.street.replace(/ (concrete|kerbs|concrete and kerbs)$/, '')));
  assert.ok(streets.size >= 40, `${streets.size} streets`);
  for (const record of ROAD_SURVEY) {
    assert.ok(record.ids.length && record.ids.every(Number.isInteger), record.street);
    // A width is read off the orthophoto and the laser scan, everything else off street photos. The narrowest are alleys and
    // old lanes like Herriman Street; US 65 is the widest.
    if (record.width) assert.ok(record.width >= 3 && record.width < 16, record.street);
    else assert.ok(record.photos.length && record.photos.every(n => Number.isInteger(n) && n >= 0 && n < 10000), record.street);
    assert.ok(record.markings || record.surface || record.kerb || record.width, record.street);
    if (record.markings) assert.ok(['none', 'centre', 'rural', 'passing', 'dashed', 'turn'].includes(record.markings), record.street);
    if (record.surface) assert.ok(['asphalt', 'concrete', 'chipseal', 'gravel', 'brick'].includes(record.surface), record.street);
    if (record.kerb) assert.ok(['none', 'square', 'roll', 'low'].includes(record.kerb), record.street);
    // Every surveyed way is in the city.
    assert.ok(record.ids.every(id => segments(id).length), record.street);
  }
});

test('survey records apply per segment, keep earlier block surveys and map chip seal', () => {
  const a = { id: 1, kind: 'tertiary', surface: 'asphalt', kerb: 'none', pts: [[0, 0], [100, 0]] };
  const b = { id: 1, kind: 'tertiary', surface: 'asphalt', kerb: 'none', pts: [[100, 0], [200, 0]] };
  const prior = { id: 2, kind: 'residential', surface: 'concrete', kerb: 'roll', markings: 'none', pts: [[0, 50], [100, 50]] };
  const survey = [
    { street: 'A', ids: [1], markings: 'none', photos: [1] },
    { street: 'A east', ids: [1], at: [[150, 3]], surface: 'chipseal', kerb: 'square', photos: [2] },
    { street: 'B', ids: [2], surface: 'gravel', kerb: 'none', photos: [3] },
    { street: 'B kerb', ids: [2], kerb: 'square', override: ['kerb'], photos: [4] },
    { street: 'far', ids: [1], at: [[50, 40]], surface: 'gravel', photos: [5] },
  ];
  const input = [a, b, prior];
  const out = surveyRoads(input, survey);
  assert.equal(out[0].markings, 'none');
  assert.equal(out[0].surface, 'asphalt');
  assert.equal(out[1].markings, 'none');
  assert.equal(out[1].seal, 'chip');
  assert.equal(out[1].kerb, 'square');
  assert.equal(surfaceOf(out[1]), 4);
  // The earlier survey keeps its surface; only the explicit override lands.
  assert.equal(out[2].surface, 'concrete');
  assert.equal(out[2].kerb, 'square');
  // Inputs are not mutated, and a point far from every segment changes nothing.
  assert.equal(a.markings, undefined);
  assert.equal(out[0].surface, 'asphalt');
});

test('a surveyed surface can end part way along a road, and the rest keeps its own', () => {
  const road = { id: 1, kind: 'residential', surface: 'asphalt', kerb: 'none', pts: [[0, 0], [100, 0], [200, 0]] };
  const [out] = surveyRoads([road], [{ street: 'A', ids: [1], at: [[10, 0]], until: [40, 3], surface: 'concrete', photos: [1] }]);
  assert.deepEqual(out.pts, [[0, 0], [40, 0], [100, 0], [200, 0]]);
  assert.deepEqual(pavementSections(out).map(part => [part.surface, part.pts.length]), [['concrete', 2], ['asphalt', 3]]);
  assert.equal(road.pts.length, 3);
});

test('markings map to the painted styles; county roads have no sewers', () => {
  assert.equal(styleOf({ kind: 'tertiary' }), 2);
  assert.equal(styleOf({ kind: 'tertiary', markings: 'none' }), 3);
  assert.equal(styleOf({ kind: 'residential', markings: 'two-lane' }), 2);
  assert.equal(styleOf({ kind: 'residential', markings: 'double-yellow' }), 2);
  assert.equal(styleOf({ kind: 'secondary', markings: 'rural-two-lane' }), 8);
  assert.equal(styleOf({ kind: 'tertiary', markings: 'yellow-dashed' }), 9);
  assert.equal(styleOf({ kind: 'secondary', markings: 'yellow-dashed-edges' }), 10);
  assert.equal(hasSewers({ kind: 'unclassified' }), false);
  assert.equal(hasSewers({ kind: 'residential' }), true);
  assert.equal(hasSewers({ kind: 'unclassified', sewers: true }), true);
  // What the road shader reads: no manholes or grates on a county road, whatever the tone packed into the same number.
  for (const [kind, covers] of [['unclassified', false], ['residential', true]]) for (const tone of [undefined, 0, 1]) {
    const road = { kind, tone, width: 7, surface: 'asphalt', pts: [[-40, 0], [40, 0]], a: -1, b: -1 };
    const { group, material, dispose } = buildRoads({ heightAt: () => 0,
      course: { bounds: { minX: -64, maxX: 64, minZ: -64, maxZ: 64 }, junctions: [], roads: [road] } }, {});
    const limit = Number(/matCovers = surf < 4\.5 && vStyle\.w > ([\d.]+) \? 0\.0 : 1\.0;/.exec(material.fragmentShader)?.[1]);
    const { aStyle } = group.children[0].geometry.attributes;
    for (let i = 0; i < aStyle.count; i++) assert.equal(aStyle.getW(i) <= limit, covers, `${kind} ${tone}: ${aStyle.getW(i)}, limit ${limit}`);
    dispose();
  }
  assert.match(MAT_ROAD_GLSL, /&& matCovers > 0\.5\) \{\s*float cellM[\s\S]*matManhole\([\s\S]*matGrate\(/);
});

test('photo-surveyed streets lose the centre line and take their paving in the city', () => {
  // Jackson Street (photo 4229) and the other tertiary town streets are unmarked.
  for (const id of [845498159, 18570558, 550186379, 550186374, 550185230, 550186376, 18570025]) {
    for (const road of segments(id)) assert.equal(styleOf(road), 3, `${road.name} ${id}`);
  }
  // MO 190 and US 36 Business keep a double yellow centre line with white edge lines.
  for (const id of [18570528, 142747266]) {
    assert.ok(segments(id).some(road => styleOf(road) === 8), String(id));
  }
  assert.ok(segments(18570528).some(road => styleOf(road) === 10), 'MO 190 passing zone');
  // Old Highway 190: unmarked east of the bridge (photos 235, 237), dashed further west.
  assert.equal(styleOf(nearest(18569633, -683, 711)), 3);
  assert.ok(segments(18569633).some(road => styleOf(road) === 9));
  // Concrete blocks with square kerbs (photos 3203, 4367, 1740, 1896, 2050).
  for (const [id, x, z] of [[18568197, 599, 1765], [18568197, 597.5, 1570], [18570444, 1, 3300], [845498158, 810.5, 2799], [18569599, 49, 2965], [18570686, 482, 2241], [18570686, 272, 2243]]) {
    const road = nearest(id, x, z);
    assert.equal(road.surface, 'concrete', `${road.name} at ${x},${z}`);
    assert.equal(road.kerb, 'square', `${road.name} at ${x},${z}`);
  }
  // Ryan Lane is concrete with a kerb (photos 0203 and 0324 look straight at it); the gravel blocks of Liberia and Church Streets.
  assert.equal(nearest(18569284, 722, 2966.5).surface, 'concrete');
  assert.equal(nearest(18569284, 722, 2966.5).kerb, 'square');
  assert.equal(nearest(18569335, 469, 2700).surface, 'gravel');
  assert.equal(nearest(18569919, 529, 2262).surface, 'gravel'); // Slack Street below 2nd, photos 0726 and 5534
  assert.equal(nearest(18569246, 298.5, 2715).surface, 'gravel');
  // Pale slabs on 15th, Hickory, Southwest and Valley Vista (photos 4787, 4831, 4719, 4779, 4992), brick on Monroe (4590) and Vine; Hickory's
  // north end is a slab only at the junction (4850, 4723).
  for (const [id, x, z] of [[18569530, 747, 697], [18569529, 641, 727], [18569869, 627, 620], [18570417, -881, 2253], [18569395, -2153, 1544]]) assert.equal(nearest(id, x, z).surface, 'concrete', `${x},${z}`);
  assert.equal(nearest(18570000, -138, 1310).surface, 'brick');
  assert.equal(nearest(18570350, 431, 1300).surface, 'brick'); // photos 4973 and 4974; asphalt again south of Polk (5215)
  assert.equal(nearest(18570350, 431, 1420).surface, 'asphalt');
  assert.deepEqual(pavementSections(nearest(18569869, 630, 240)).map(part => part.surface), ['concrete', 'asphalt']);
  // Only the photographed block changes: the asphalt block of Liberia Street stays.
  assert.equal(nearest(18569335, 469, 2600).surface, 'asphalt');
  // Only South Mitchell (2008 captures only) and a 21 m stub of North Mitchell kept by the block survey
  // still carry the default centre line among the tertiary and secondary streets.
  const centre = drawnRoads(world.course).filter(road => styleOf(road) === 2 && ['tertiary', 'secondary'].includes(road.kind));
  assert.deepEqual([...new Set(centre.map(road => road.name))].sort(), ['North Mitchell Avenue', 'South Mitchell Avenue']);
});

test('gravel lots are real outlines off the buildings, driveable and grip as paths', () => {
  const rows = gravelLotPavement();
  assert.equal(rows.length, GRAVEL_LOTS.length);
  for (const lot of GRAVEL_LOTS) {
    assert.ok(lot.poly.length >= 4 && area(lot.poly) > 300, lot.name);
    assert.ok(lot.photos.length, lot.name);
    for (const building of world.course.buildings ?? []) {
      if (!building.poly) continue;
      assert.ok(!building.poly.some(([x, z]) => pointInPolygon(x, z, lot.poly)), `${lot.name} covers ${building.id}`);
    }
    const [cx, cz] = lot.poly.reduce(([sx, sz], [x, z]) => [sx + x / lot.poly.length, sz + z / lot.poly.length], [0, 0]);
    assert.equal(world.streetSurfaceAt(cx, cz), SURFACE.PATH, lot.name);
  }
  const added = world.course.features.surveyedPavement.filter(row => row.source === 'gravel-lots');
  assert.equal(added.length, GRAVEL_LOTS.length);
  assert.ok(added.every(row => row.material === 'gravel' && row.driveable));
  // The hook is idempotent on roads and only appends lots.
  const course = { roads: [{ id: 845498159, kind: 'tertiary', pts: [[0, 0], [1, 0]] }], features: {} };
  withRoadSurvey(course);
  assert.equal(course.roads[0].markings, 'none');
  assert.equal(course.features.surveyedPavement.length, GRAVEL_LOTS.length);
});

test('kerbs stand where the photos show them, block by block, and nowhere else', () => {
  // [way, x, z, kerb, photo]. The December resurvey distinguishes low, worn kerbs from full-height ones.
  for (const [id, x, z, kerb, photo] of [
    [845498153, -1027, 2181, 'square', 5263], [845498153, -920, 2179, 'square', 4986], // 3rd Street west
    [550186380, -528, 1553, 'low', 4544], [550186380, -1026, 1565, 'low', 4777], [550186381, -1159, 1569, 'none', 5153], // Calhoun
    [18570239, -268, 1645, 'low', 4632], [18570239, -588, 1647, 'none', 5230], [18570240, -1431, 1682, 'roll', 5240], // Webster
    [199073874, -267, 1741, 'low', 4692], [845498160, -588, 1745, 'none', 5288], // Jackson
    [550186374, -548, 1361, 'low', 4566], [550186375, 408, 1345, 'square', 5527], [550186574, 1200, 1335, 'none', 5462], // Polk
    [18569507, 50, 1938, 'low', 4802], [18570366, -555, 845, 'none', 5716], [18569633, -780, 544, 'none', 5713], [18570074, -60, 325, 'none', 5799],
  ]) assert.equal(nearest(id, x, z).kerb, kerb, `photo ${photo} at ${x},${z}`);
  // One side only: South Woodrow's west (6250, 6253) and the south of Liv 238 (6236).
  for (const [id, x, z, dx, dz] of [[18569305, -702, 2442, -1, 0], [18569142, 1390, 2958, 0, 1]]) {
    const { pts, kerbSides } = nearest(id, x, z), [a, b] = [pts[0], pts.at(-1)];
    assert.equal(kerbSides?.length, 1);
    assert.ok((-(b[1] - a[1]) * dx + (b[0] - a[0]) * dz) * kerbSides[0] > 0, `the side at ${x},${z}`);
  }
  // A worn kerb stands a few centimetres above the asphalt, a whole one fifteen.
  const heights = ['low', 'square'].map(kerb => {
    const flat = { heightAt: () => 0, surfaceAt: () => 0, course: { buildings: [], junctions: [], roads: [{ id: 1, kind: 'residential', name: 'Street', width: 7, kerb, sidewalk: 'none', a: -1, b: -1, pts: [[0, 0], [40, 0]] }] } };
    const kerbs = planStreets(flat, () => 'tile').get('tile').filter(item => item.type === 'kerb'), buf = new GeoBuffer();
    buildStreetItems(buf, flat, kerbs);
    return Math.max(...buf.pos.filter((_, i) => i % 3 === 1));
  });
  assert.ok(heights[0] > .1 && heights[0] < .15 && heights[1] > .2, heights.join());
});

test('West Polk is as wide as the orthophoto shows, on the ground as well as in the picture', () => {
  const polk = segments(550186374);
  assert.ok(polk.length >= 15 && polk.every(road => road.width >= 7.8 && road.width < 8.5 && road.oneway), `${polk.length} blocks`);
  for (const [x, z] of [[-880, 1369.5], [-454, 1358.7], [-22.8, 1350]]) for (const side of [-3.3, 0, 3.3]) assert.equal(world.streetSurfaceAt(x, z + side), SURFACE.ROAD, `${x},${z + side}`); // as grip and footsteps read it
});

test('the streets the orthophoto shows wider are road from kerb to kerb, with no paving left on them', () => {
  const paving = (world.course.features.surveyedPavement ?? []).filter(row => !row.holes && row.driveable !== true);
  let seen = 0;
  for (const [street, id, width, at] of WIDTH_SURVEY) {
    const blocks = at ? at.map(([x, z]) => nearest(id, x, z)) : segments(id);
    assert.ok(blocks.length, street);
    for (const road of new Set(blocks)) {
      assert.equal(road.width, width, `${street} at ${road.pts[0]}`);
      // The middle of each block, half a metre inside both kerbs.
      let run = 0, total = 0;
      for (let i = 1; i < road.pts.length; i++) total += Math.hypot(road.pts[i][0] - road.pts[i - 1][0], road.pts[i][1] - road.pts[i - 1][1]);
      for (let i = 1; i < road.pts.length; i++) {
        const [a, b] = [road.pts[i - 1], road.pts[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (run + d < total / 2) { run += d; continue; }
        const t = (total / 2 - run) / d, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, nx = -(b[1] - a[1]) / d, nz = (b[0] - a[0]) / d;
        for (const side of [-1, 1]) {
          const [u, v] = [x + nx * side * (width / 2 - .5), z + nz * side * (width / 2 - .5)];
          assert.equal(world.streetSurfaceAt(u, v), SURFACE.ROAD, `${street} ${u.toFixed(1)},${v.toFixed(1)}`);
          assert.ok(!paving.some(({ poly }) => poly?.length >= 3 && pointInPolygon(u, v, poly)), `paving on ${street} at ${u.toFixed(1)},${v.toFixed(1)}`);
        }
        seen++;
        break;
      }
    }
  }
  assert.ok(seen >= 60, `${seen} blocks`);
});
