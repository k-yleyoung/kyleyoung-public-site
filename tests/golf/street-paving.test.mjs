import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { MAT_PAVING_GLSL } from '../../public/golf/js/mat-paving.js';
import { MAT_ROAD_GLSL } from '../../public/golf/js/mat-road.js';
import { PAVING_CRACK, pavingTexels } from '../../public/golf/js/paving-texture.js';
import { LOT_ASPHALT, PAVED_BASE_GLSL, PAVING } from '../../public/golf/js/paving-colours.js';
import { roadRed, roadTone, toneRoads } from '../../public/golf/js/road-tones.js';
import { buildRoads, drawnRoads, surfaceOf } from '../../public/golf/js/roads.js';
import { ARROWS, CROSSINGS, LANE_LINES, STOP_BARS, streetMarkings } from '../../public/golf/js/street-markings.js';
import { washingtonMarkings } from '../../public/golf/js/washington-crossings.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { paintServiceLanes } from '../../public/golf/js/worldview.js';

const city = await loadCityWorld(new URL('../../public/golf/data2/', import.meta.url).href, null, async url => new Response(await readFile(new URL(url))));

// Phones and light settings use the small tile, all others the large one: different lines, so both are checked.
for (const size of [256, 512]) test(`the ${size} paving tile is seamless, neutral and has no tone of its own to repeat`, () => {
  const texels = pavingTexels(size);
  assert.equal(texels.length, size * size * 4);
  const at = (x, y, c) => texels[(((y + size) % size) * size + (x + size) % size) * 4 + c];
  for (let c = 0; c < 4; c++) {
    let sum = 0, above = 0;
    for (let i = c; i < texels.length; i += 4) { sum += texels[i]; above += texels[i] > 127.5; }
    // The crack channel is a distance with a sign, not a tone: its two signs, which shade old and new asphalt, share the tile.
    if (c < 3) assert.ok(Math.abs(sum / size / size / 255 - 0.5) < 0.02, `channel ${c} averages ${sum / size / size / 255}`);
    else assert.ok(Math.abs(above / size / size - 0.5) < 0.06, `${above / size / size} of the crack channel is positive`);
    // The step over the tile's edge is no larger than the average step between two lines inside it.
    const step = (k) => {
      let total = 0;
      for (let i = 0; i < size; i++) total += Math.abs(at(k - 1, i, c) - at(k, i, c)) + Math.abs(at(i, k - 1, c) - at(i, k, c));
      return total;
    };
    let inside = 0;
    for (let k = 1; k < size; k++) inside += step(k) / (size - 1);
    assert.ok(step(size) < inside * 1.35, `channel ${c}: ${step(size)} over the edge, ${inside} inside`);
  }
  // Stones: any eighth of the tile has the same tone, so a street shows no grid of blotches.
  const eighth = size / 8;
  for (const c of [0, 2]) for (let by = 0; by < 8; by++) for (let bx = 0; bx < 8; bx++) {
    let sum = 0;
    for (let y = 0; y < eighth; y++) for (let x = 0; x < eighth; x++) sum += at(bx * eighth + x, by * eighth + y, c);
    assert.ok(Math.abs(sum / eighth / eighth / 255 - 0.5) < 0.03, `channel ${c}, block ${bx},${by}`);
  }
  // Cracks are where the signed distance crosses zero: both signs, a small part of the tile.
  let near = 0;
  for (let i = 3; i < texels.length; i += 4) near += Math.abs(texels[i] / 255 - 0.5) * 2 * PAVING_CRACK < 1;
  assert.ok(near / size / size > 0.01 && near / size / size < 0.2, `${near / size / size}`);
  assert.deepEqual(pavingTexels(64), pavingTexels(64), 'the same tile on every machine');
});

test('each block keeps its measured tone, old and pale unless the street was laid new', () => {
  const streets = drawnRoads(city.course), tones = streets.map(roadTone);
  assert.ok(tones.every(tone => tone === null || (tone >= 0 && tone <= 1)));
  assert.ok(tones.filter(tone => tone !== null).length > 1000, 'nearly every block was measured');
  const asphalt = streets.filter(road => surfaceOf(road) === 0 && roadTone(road) !== null);
  const dark = new Set(asphalt.filter(road => roadTone(road) < 0.28).map(road => road.id));
  assert.deepEqual([...dark].sort((a, b) => a - b), [18569633, 18570115, 18570528, 550181764], 'only downtown Washington, Saint Louis Avenue north of Bridge, MO 190 and Old Highway 190 are dark');
  // Saint Louis Avenue: black north of Bridge (photos 4707, 5592), grey south of it (4708), bare chip seal further on (4824).
  const avenue = z => roadTone(city.course.roads.find(road => road.id === 18570115 && Math.min(...road.pts.map(p => p[1])) <= z && Math.max(...road.pts.map(p => p[1])) >= z));
  assert.equal(avenue(1400), 0);
  assert.ok(Math.abs(avenue(1500) - 0.42) < 0.03 && avenue(1700) > 0.8, `${avenue(1500)}, ${avenue(1700)}`);
  assert.equal(roadTone({ id: 550181764 }), null, 'the tone is data on the block, not on the name');
  assert.equal(roadTone({ id: -5, tone: 0.7 }), 0.7);
  const given = [{ id: 45 }, { id: 9 }, { id: 45 }, { id: 45, tone: 0.2 }, { id: 46 }];
  assert.deepEqual(toneRoads(given, '19_V-0A 1_G').map(roadTone), [1, null, null, 0.2, 16 / 31]);
  assert.equal(roadRed({ id: 18570528 }), 1);
  assert.equal(roadRed({ id: 550181764 }), 0);
  assert.equal(roadRed(undefined), 0);
});

test('streets have the surface their newest photos show', () => {
  const near = (id, x, z) => city.course.roads.filter(road => road.id === id)
    .map(road => [Math.min(...road.pts.slice(1).map(([bx, bz], i) => {
      const [ax, az] = road.pts[i], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
      return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az));
    })), road]).sort((a, b) => a[0] - b[0])[0][1];
  const seen = [ // photo, way, x, z, surface code
    [4657, 18569808, -1523, 1436, 1], [5174, 18570415, null, null, 1], [5269, 550185228, null, null, 1], [5194, 18570056, 700, 914, 1],
    [4654, 845498169, -1031, 1246, 4], [4978, 845498169, -837, 1264, 1], [4824, 18570115, 1532, 1640, 4], [4649, 18570371, null, null, 4], [5569, 18569513, null, null, 4],
    [5582, 18569260, null, null, 2], [5121, 18570004, null, null, 0], [3319, 18569608, -140, -612, 0], [5292, 18569503, null, null, 0], [4895, 550186374, -900, 1370, 0],
  ];
  for (const [photo, id, x, z, code] of seen) {
    const roads = x === null ? city.course.roads.filter(road => road.id === id) : [near(id, x, z)];
    assert.ok(roads.length && roads.every(road => surfaceOf(road) === code), `photo ${photo}: ${roads.map(surfaceOf)}`);
  }
});

test('one palette: old asphalt is tan and pale, concrete paler, new asphalt dark', () => {
  const y = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  assert.ok(y(PAVING.asphaltNew) < 0.14 && y(LOT_ASPHALT) > 0.25 && y(LOT_ASPHALT) < 0.33);
  assert.ok(y(PAVING.asphaltOld) < y(PAVING.sealBare) && y(PAVING.sealBare) < y(PAVING.concrete));
  for (const [name, [r, g, b]] of Object.entries(PAVING)) assert.ok(r > g && g > b, `${name} is warm`);
  for (const m of [21, 22, 23, 24]) assert.match(PAVED_BASE_GLSL, new RegExp(`m == ${m}`));
});

test('surface, tone and stone survive packing into the vertex data', () => {
  const road = (extra) => ({ kind: 'residential', width: 7, pts: [[-40, 0], [40, 0]], a: -1, b: -1, ...extra });
  const style = (extra) => {
    const world = { heightAt: () => 0, course: { bounds: { minX: -64, maxX: 64, minZ: -64, maxZ: 64 }, junctions: [], roads: [road(extra)] } };
    const { group, dispose } = buildRoads(world, {});
    const { aStyle } = group.children[0].geometry.attributes, out = [aStyle.getZ(0), aStyle.getW(0)];
    dispose();
    return out;
  };
  for (const tone of [0, 0.4, 1]) for (const [surface, code] of [['asphalt', 0], ['concrete', 1], ['gravel', 2]]) {
    const [z, w] = style({ tone, surface });
    assert.equal(Math.floor(z + 0.5), code);
    assert.ok(Math.abs((w - (w > 0.7 ? 1 : 0)) / 0.45 - tone) < 1e-5, `${surface} ${tone}: ${w}`);
  }
  // The junction's byte: surface, tone and red stone of its widest street, unknown tones as zero.
  const join = (extra) => {
    const world = { heightAt: () => 0, course: { bounds: { minX: -64, maxX: 64, minZ: -64, maxZ: 64 }, junctions: [[-40, 0]], roads: [road({ a: 0, ...extra })] } };
    const { group, dispose } = buildRoads(world, {}), code = group.children[0].geometry.attributes.aJoinSurface.getX(0);
    dispose();
    return code;
  };
  assert.equal(join({ surface: 'concrete' }), 1);
  assert.equal(join({ surface: 'asphalt', tone: 0.01 }), 8, 'a black street is not an unknown one');
  assert.equal(join({ surface: 'concrete', tone: 1 }), 1 + 8 * 15);
  assert.equal(join({ id: 18570528, surface: 'asphalt', tone: 1 }), 128 + 8 * 15);
  const [red] = style({ id: 18570528, surface: 'asphalt' });
  assert.ok(Math.abs(red - 0.4) < 1e-6 && Math.floor(red + 0.5) === 0);
});

test('the street that runs on paves a junction, not the side street that ends there', () => {
  const { group, dispose } = buildRoads(city, {}), corners = [
    [-227.6, 1083, 0, 'McNally Street past Normal Street'], [431, 1233, 0, 'John F Kennedy Avenue past Vine Street'], [703, 726.4, 0, 'Maple Street past 15th Street'],
    [-258, 977, 1, 'Irving Avenue past Forest Drive'], [1022, 727, 1, 'Trenton Road past McVey Street'], [299, 2760, 0, 'Curtis Street past Church Street'],
  ];
  for (const [x, z, surface, name] of corners) { // all seen on the aerial photos
    const found = new Set();
    for (const { geometry: { attributes: { position, aStyle } } } of group.children) for (let i = 0; i < position.count; i++)
      if (aStyle.getX(i) === 4 && Math.hypot(position.getX(i) - x, position.getZ(i) - z) < 1) found.add(aStyle.getZ(i));
    assert.deepEqual([...found].map(Math.floor), [surface], name);
  }
  dispose();
});

test('crossings, stop lines and arrows are painted on the drawn streets only', () => {
  const ribbon = [...drawnRoads(city.course), ...city.course.parkingBays, ...city.course.sidePaving], shapes = streetMarkings(city.course, ribbon); // as buildRoads draws them
  assert.ok(shapes.length > 300, `${shapes.length} painted pieces`);
  assert.ok(shapes.some(({ yellow }) => yellow) && shapes.some(({ yellow }) => !yellow));
  for (const { poly } of shapes) {
    let area = 0;
    for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length];
      area += ax * bz - bx * az;
      assert.ok(Math.hypot(bx - ax, bz - az) < 1.9, 'short enough to follow the ground');
    }
    assert.ok(area > 0, 'every piece is wound the same way, so it faces up');
  }
  // Every arrow is there, whole: heads are the only triangles, two on an arrow for two ways.
  const heads = ARROWS.map(({ x, z }) => shapes.filter(({ poly }) => poly.length === 3 && Math.hypot(poly[0][0] - x, poly[0][1] - z) < 2).length);
  assert.deepEqual(heads, ARROWS.map(({ ways }) => ways.length));
  // Each surveyed place has its marks: downtown, Business 36 at South Washington, MO 190 at Hornet Road.
  const within = (x0, z0, x1, z1) => shapes.filter(({ poly: [[x, z]] }) => x > x0 && x < x1 && z > z0 && z < z1).length;
  for (const [x, z] of [...STOP_BARS.map(([ax, az, bx, bz]) => [(ax + bx) / 2, (az + bz) / 2]), ...ARROWS.map((arrow) => [arrow.x, arrow.z])]) assert.ok(within(x - 3, z - 3, x + 3, z + 3), `no mark at ${x}, ${z}`);
  // Nothing lies across North Washington's own crossings.
  for (const { minX, maxX, minZ, maxZ } of washingtonMarkings(city.course).flatMap(({ crossings }) => crossings ?? []).filter(row => row?.minX !== undefined)) {
    assert.ok(!shapes.some(({ poly }) => poly.some(([x, z]) => x > minX && x < maxX && z > minZ && z < maxZ)));
  }
  assert.deepEqual(streetMarkings({ roads: [] }), [], 'other maps have none');
  assert.ok(CROSSINGS.length > 12 && STOP_BARS.length && LANE_LINES.length && ARROWS.length === 10);

  const { group, dispose } = buildRoads(city, {});
  const ribbons = ribbon.flatMap(road => road.pts.slice(1).map((b, i) => [...road.pts[i], ...b, (road.halves ? Math.max(road.halves[i], road.halves[i + 1]) : road.width / 2) + 0.3]));
  const onStreet = (x, z) => ribbons.some(([ax, az, bx, bz, reach]) => {
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
    return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)) < reach;
  });
  let painted = 0, off = 0;
  const up = [0, 0]; // near and far: each chunk holds an index list for either, and draws one of them
  for (const { geometry: { index, userData, attributes: { position, aStyle } } } of group.children) {
    for (let i = 0; i < position.count; i++) if (aStyle.getX(i) === 12) {
      painted++;
      const x = position.getX(i), z = position.getZ(i);
      off += !onStreet(x, z);
    }
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => index.getX(i + k));
      if (aStyle.getX(a) !== 12) continue;
      const ny = (position.getZ(b) - position.getZ(a)) * (position.getX(c) - position.getX(a)) - (position.getX(b) - position.getX(a)) * (position.getZ(c) - position.getZ(a));
      up[i < userData.near ? 0 : 1] += ny > 0 ? 1 : -1;
    }
  }
  dispose();
  assert.equal(off, 0, 'no paint beside a street');
  // The rest belong to Washington Street (street-lanes.test.mjs): turn arrows of six pieces, 23 corners and 11 triangles
  // each, and the bars of the hatched medians, 4 corners and 2 triangles each.
  const corners = painted - shapes.reduce((n, { poly }) => n + poly.length, 0), rest = up[0] - shapes.reduce((n, { poly }) => n + poly.length - 2, 0);
  const arrows = corners - 2 * rest, bars = (corners - 23 * arrows) / 4;
  assert.ok(arrows > 60 && bars >= 0 && Number.isInteger(bars), `${arrows} turn arrows, ${bars} bars`);
  const triangles = shapes.reduce((n, { poly }) => n + poly.length - 2, 0) + 11 * arrows + 2 * bars;
  assert.deepEqual(up, [triangles, triangles], 'all paint faces up, near and far');
});

test('the shared paving code reads one texture, and the cheap path skips it', () => {
  assert.match(MAT_PAVING_GLSL, /void matPavingReadGrad/);
  assert.ok(!/uniform sampler2D/.test(MAT_PAVING_GLSL), 'no sampler of its own');
  // The crack net is turned against the compass, or a street would show the same crack every tile.
  const turns = [...MAT_PAVING_GLSL.matchAll(/matP3 = texture(?:Grad)?\(tile, (mat2\(0\.9231, 0\.3846,|m3) /g)];
  assert.equal(turns.length, 2);
  assert.match(MAT_ROAD_GLSL, /#ifdef MAT_OFF/);
});

test('lanes behind shops keep their mapped width on the ground, whatever the coarse atlas says', () => {
  const strokes = [], calls = [];
  let line = [];
  const ctx = { canvas: { width: 2048, height: 1024 }, save: () => calls.push('save'), restore: () => calls.push('restore'),
    scale: (...v) => calls.push(v), translate: (...v) => calls.push(v), beginPath: () => { line = []; }, moveTo: (...p) => line.push(p), lineTo: (...p) => line.push(p),
    stroke() { strokes.push({ line, width: ctx.lineWidth, how: `${ctx.globalCompositeOperation} ${ctx.strokeStyle}` }); } };
  paintServiceLanes(ctx, { course: { roads: [{ kind: 'residential', pts: [[0, 0], [9, 0]], width: 7 }] } });
  assert.deepEqual(calls, [], 'streets have their own mesh');
  paintServiceLanes(ctx, city);
  const lanes = city.course.roads.filter(({ kind }) => kind === 'service'), { minX, minZ, maxX, maxZ } = city.bounds;
  assert.ok(lanes.length > 500);
  assert.deepEqual(calls, ['save', [2048 / (maxX - minX), 1024 / (maxZ - minZ)], [-minX, -minZ], 'restore']);
  // Hard surface goes up and turf goes down; neither touches the green channel, the atlas's tone of the paving.
  assert.deepEqual([...new Set(strokes.map(({ how }) => how))], ['lighten #ff0000', 'darken #ffff80']);
  for (const pass of [strokes.slice(0, lanes.length), strokes.slice(lanes.length)]) assert.deepEqual(pass.map(({ line, width }) => [line, width]), lanes.map(({ pts, width }) => [pts, width]));
});
