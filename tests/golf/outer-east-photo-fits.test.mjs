import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { OUTER_EAST } from '../../public/golf/js/outer-east-area.js';
import { buildOuterEastLandmark } from '../../public/golf/js/outer-east-street-details.js';
import { OUTER_SOUTH } from '../../public/golf/js/outer-south-area.js';
import { OUTER_WEST } from '../../public/golf/js/outer-west-area.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { WEST_CHILLICOTHE } from '../../public/golf/js/west-area.js';
import { loadWorld } from '../../public/golf/js/world.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async url => new Response(await readFile(new URL(url.slice(3), root)));
const [world, raw] = await Promise.all([
  loadWorld('/d/', null, fromMap, GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE, OUTER_WEST, OUTER_SOUTH, OUTER_EAST),
  fromMap('/d/' + OUTER_EAST).then(response => response.json()),
]);
const ground = (x, z) => world.terrainHeightAt(x, z);
const byId = new Map(world.course.buildings.map(row => [row.id, row]));

test('eastern façades keep their surveyed footprints and roof peaks at both levels of detail', () => {
  const roofs = [
    [2321116345, 243.206], [2214819068, 242.640], [2458168136, 236.373],
    [2311728243, 238.486], [2434545558, 229.939], [2428174752, 237.104],
  ];
  for (const [id, peak] of roofs) {
    const parcel = byId.get(id);
    assert.equal(parcel.style.source, 'seen');
    assert.deepEqual(parcel.poly, raw.buildings.find(row => row.id === id).poly);
    for (const lod of ['near', 'far']) {
      const buffer = new GeoBuffer();
      const mesh = buildBuilding(buffer, parcel, { lod, ground });
      assert.ok(mesh.triangles > 0, id + ' ' + lod);
      assert.deepEqual(mesh.warnings, [], id + ' ' + lod);
      assert.ok(buffer.pos.every(Number.isFinite), id + ' ' + lod);
      const top = Math.max(...buffer.pos.filter((_value, index) => index % 3 === 1));
      assert.ok(Math.abs(top - peak) < 0.16, id + ' ' + lod + ' ridge at ' + top);
    }
  }
});

test('the two Route V spans join only the three surveyed transmission poles and hang below their chords', () => {
  const features = world.course.features.outerEastLandmarks;
  const spans = features.filter(row => row.kind === 'wire-span');
  assert.equal(spans.length, 2);
  assert.deepEqual(spans.map(row => [row.start.x, row.start.z, row.end.x, row.end.z]), [
    [2659.50, 1067.50, 2712.50, 1211.50],
    [2712.50, 1211.50, 2757.28, 1332.40],
  ]);
  for (const item of spans) {
    const buffer = new GeoBuffer();
    buildOuterEastLandmark(buffer, world, item);
    assert.ok(buffer.triangles > 0);
    assert.ok(buffer.pos.every(Number.isFinite));
    const dx = item.end.x - item.start.x;
    const dz = item.end.z - item.start.z;
    const y0 = ground(item.start.x, item.start.z) + item.start.height;
    const y1 = ground(item.end.x, item.end.z) + item.end.height;
    const centre = [];
    for (let i = 0; i < buffer.pos.length; i += 3) {
      const [x, y, z] = buffer.pos.slice(i, i + 3);
      const t = ((x - item.start.x) * dx + (z - item.start.z) * dz) / (dx * dx + dz * dz);
      if (Math.abs(t - 0.5) < 0.02) centre.push(y);
    }
    // The bottom hanger ends 3.61 m below its pole top before the additional sag.
    assert.ok(centre.length > 0);
    assert.ok(Math.abs(Math.min(...centre) - ((y0 + y1) / 2 - 3.61 - 2.40)) < 0.14);
  }

  const items = planStreets(world, () => 'map').get('map');
  assert.ok(items.some(item => item.kind === 'culvert' && item.x === 1735.06));
  assert.ok(items.some(item => item.kind === 'utility-pole' && item.x === 2994.80 && item.z === 3029.72));
  assert.ok(items.some(item => item.kind === 'utility-pole' && item.x === 1723.52 && item.roadsideMarker));
});
