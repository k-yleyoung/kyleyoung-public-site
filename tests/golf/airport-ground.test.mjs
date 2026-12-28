import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { PAVED } from '../../public/golf/js/airport-ground-paved.js';
import {
  APRONS, ARP, FAMILY_HANGAR, FAMILY_PLANE, FENCE, HOLDS, RUNWAY, STANDS, TERMINAL_CARS, TURF, runwayFrame, runwayLevel,
} from '../../public/golf/js/airport-ground-layout.js';
import {
  area, buildAirportGround, conePlan, fencePlan, holdInscription, inside, lampPlan, onPavement, pavementPlan,
} from '../../public/golf/js/airport-ground-view.js';
import { airportObstacles, paintObstacle } from '../../public/golf/js/airport-ground-area.js';
import { LIGHT_POLES, TIE_DOWNS, byId, openBays, toWorld } from '../../public/golf/js/airport-buildings-data.js';
import { bbox, pavingGeometry, visitPavingCells } from '../../public/golf/js/airport-ground-paving.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const MAIN = runwayFrame('14', '32');

// Both grids walk a column at a time. Keep bounds inclusive so only the original
// ray test decides points on edges, including shared edges between materials.
function pavementColumns(polys, contains = inside) {
  const pieces = polys.map((poly) => ({ poly, box: bbox(poly) }));
  return (x) => {
    const column = pieces.filter(({ box }) => x >= box[0] && x <= box[2]);
    return (z) => column.some(({ box, poly }) => z >= box[1] && z <= box[3] && contains(poly, x, z));
  };
}

function pavementProbes(atX, x) {
  const middle = atX(x), east = atX(x + 1.5), west = atX(x - 1.5);
  return (z) => [middle(z), east(z), west(z), middle(z + 1.5), middle(z - 1.5)];
}

test('runway 14/32 matches the FAA 5010: 3899 x 75 ft on a 143.6 degree true heading, falling 5.9 m to the SE', () => {
  assert.ok(Math.abs(MAIN.length / 0.3048 - 3899) < 3);
  assert.ok(Math.abs(RUNWAY.width / 0.3048 - 75) < 1e-9);
  assert.ok(Math.abs(((Math.atan2(MAIN.f[0], -MAIN.f[1]) * 180) / Math.PI) - 143.6) < 0.1);
  assert.ok(Math.abs(runwayLevel(...RUNWAY.ends[14]) - 238.54) < 0.01 && Math.abs(runwayLevel(...RUNWAY.ends[32]) - 232.64) < 0.01);
  assert.ok(Math.abs(runwayFrame('2', '20', TURF).length / 0.3048 - 3503) < 3);
});

test('pavement pieces cover the runway, taxiways and aprons once, by material', () => {
  const plan = pavementPlan();
  const total = (pieces) => pieces.reduce((s, p) => s + Math.abs(area(p)), 0);
  assert.ok(Math.abs(total(plan.runway) - MAIN.length * RUNWAY.width) < 1);
  const apronArea = APRONS.reduce((s, a) => s + Math.abs(area(a.poly)), 0);
  assert.ok(total(plan.concrete) > apronArea * 0.9, 'aprons and pads are concrete');
  assert.ok(total(plan.asphalt) > 9000, 'taxiway A between the holds and the hangar taxilanes are asphalt');
  // No point is paved in two materials (pieces of one material may meet at joints; they draw identically).
  const materials = ['runway', 'concrete', 'asphalt'].map((k) => pavementColumns(plan[k]));
  let doubled = 0;
  for (let x = 4700; x < 5470; x += 3.7) {
    const columns = materials.map((atX) => atX(x));
    for (let z = 2520; z < 3600; z += 3.7) {
      const n = columns.filter((column) => column(z)).length;
      if (n > 1) doubled++;
    }
  }
  assert.equal(doubled, 0);
  // Hangar doors open onto paving: the row-hangar pad meets TL1 with no grass strip between them.
  for (let k = 0.1; k < 1; k += 0.1) {
    const x = 5264.3 + (5301.8 - 5264.3) * k, z = 3525 + (3497.3 - 3525) * k;
    for (let d = 0.5; d < 16; d += 0.5) assert.ok(onPavement(x + 0.592 * d, z + 0.806 * d, 0.05), `${k} ${d}`);
  }
});

test('hold signs read runway numbers from the pilot side; lights and cones follow the survey', () => {
  const by = Object.fromEntries(HOLDS.map((h) => [h.id, holdInscription(h)]));
  assert.equal(by.H14, '14-32');
  assert.equal(by.H32, '14-32');
  assert.equal(by.HT2N, '20-2');
  assert.equal(by.HT2S, '2-20');
  const lamps = lampPlan();
  const count = (fn) => lamps.filter(fn).length;
  assert.equal(count((l) => l.kind === 0 && !l.taxiway && l.y === 0.36 && l.size === 0.55), 38, 'medium-intensity runway edge lights');
  assert.equal(count((l) => l.reil), 4);
  assert.equal(count((l) => l.papi), 8);
  const blue = lamps.filter((l) => l.taxiway);
  assert.ok(blue.length > 20);
  for (const l of blue) assert.ok(!onPavement(l.x, l.z, 0.2), 'taxiway edge lights stand beside the paving');
  const cones = conePlan();
  assert.ok(cones.length > 30);
  for (const c of cones) assert.ok(!onPavement(c.x ?? c[0], c.z ?? c[1]), 'turf cones stay off the paving');
});

test('the property fence keeps the surveyed openings and posts every 4.6 m or less', () => {
  const { posts, spans, openings } = fencePlan([]);
  assert.ok(openings.length >= 2 && openings.every((g) => g.offset < 30));
  assert.ok(openings.some((g) => g.kind === 'open' && g.width > 7));
  let perimeter = 0;
  for (let i = 0; i + 1 < FENCE.length; i++) perimeter += Math.hypot(FENCE[i + 1][0] - FENCE[i][0], FENCE[i + 1][1] - FENCE[i][1]);
  assert.ok(posts.length >= perimeter / 4.6 - FENCE.length && spans.length > 0);
});

// Surveyed airport building outlines (world metres) from the airport layout survey, 12 Dec 2026.
const AIRPORT_BUILDINGS = [{"id":"terminal","poly":[[5146.14,3382.12],[5157.8,3398.56],[5145.68,3407.14],[5143.84,3404.55],[5140.81,3406.69],[5139.28,3404.53],[5144.91,3400.54],[5141.53,3395.79],[5144.56,3393.64],[5139.65,3386.72]]},{"id":"hangar-north","poly":[[5073.6,3234.35],[5070.96,3211.17],[5107.84,3206.96],[5110.49,3230.15]]},{"id":"hangar-fuel","poly":[[5172.45,3319.5],[5144.88,3320.01],[5144.51,3299.86],[5172.08,3299.35]]},{"id":"hangar-south-white","poly":[[5177.78,3463.79],[5178.08,3482.88],[5158.99,3483.18],[5158.7,3464.09]]},{"id":"hangar-green","poly":[[5211.97,3461.44],[5213.82,3466.41],[5215.81,3465.67],[5221.17,3480.09],[5217.19,3481.56],[5197.41,3472.51],[5200.54,3465.69]]},{"id":"hangar-grey","poly":[[5225.62,3499.74],[5221.34,3502.87],[5212.26,3490.47],[5224.67,3481.38],[5235.32,3495.93],[5227.19,3501.88]]},{"id":"hangar-row","poly":[[5264.4,3525],[5255,3512.4],[5292.7,3484.7],[5302.1,3497.3]]},{"id":"storage-1","poly":[[5306.9,3545.7],[5302,3539.6],[5304.5,3537.7],[5301.5,3533.9],[5307.9,3528.8],[5310.8,3532.4],[5313.1,3530.6],[5318.1,3536.8]]},{"id":"storage-2","poly":[[5318.8,3536],[5313.9,3529.9],[5316.4,3527.9],[5313.4,3524.2],[5319.8,3519.1],[5322.7,3522.7],[5325,3520.9],[5330,3527.1]]},{"id":"hangar-maint","poly":[[5290.21,3539.52],[5305,3559.59],[5289.2,3571.23],[5274.41,3551.16]]},{"id":"shed-terminal","poly":[[5132.2,3369.3],[5136.6,3366.6],[5139.4,3371.2],[5135,3373.9]]},{"id":"storage-west","poly":[[5002.65,3503.3],[5002.87,3514.97],[4994.38,3515.12],[4994.17,3503.46]]},{"id":"beacon-shed","poly":[[5070.8,3261],[5075.4,3261],[5075.4,3266],[5070.8,3266]]}];

test('visitor stands keep clear of buildings and the runway; the four apron stands are mostly on paving', () => {
  const layout = { buildings: AIRPORT_BUILDINGS };
  const sizes = { twin: [18.8, -19, 19.6], jumbo: [32.9, -35.7, 35.6], falcon: [6.5, -8.9, 8.6], cargo: [20.1, -14.8, 18], wing: [26, -9.9, 11.9], dart: [11.9, -16, 15.7] };
  for (const [id, [x, z, nose]] of Object.entries(STANDS)) {
    const [half, front, back] = sizes[id], b = (nose * Math.PI) / 180;
    let paved = 0, cells = 0;
    for (let u = -half; u <= half; u += 1) {
      for (let v = front; v <= back; v += 1) {
        const px = x + Math.cos(b) * u - Math.sin(b) * v, pz = z + Math.sin(b) * u + Math.cos(b) * v;
        cells++;
        if (onPavement(px, pz)) paved++;
        for (const building of layout.buildings) assert.ok(!inside(building.poly, px, pz), `${id} clear of ${building.id}`);
        const [s, t] = MAIN.local(px, pz);
        assert.ok(s < -60 || s > MAIN.length + 60 || Math.abs(t) > 60, `${id} clear of runway 14/32`);
      }
    }
    if (!['wing', 'jumbo'].includes(id)) assert.ok(paved / cells > 0.6, `${id} on the apron (${(paved / cells).toFixed(2)})`);
  }
});

test('the ground view builds lit paving, lamps and the parked N5807R only when the airport is on the map', () => {
  const off = buildAirportGround({ inBounds: () => false, terrainHeightAt: () => 236 });
  assert.equal(off.active, false);
  assert.equal(off.group.children.length, 0);
  const night = { value: 0.8 };
  const view = buildAirportGround({ inBounds: () => true, terrainHeightAt: () => 236 }, { uniforms: { uNight: night, uRain: { value: 0 } } });
  assert.ok(view.active && view.stats.triangles > 10000 && view.stats.lamps > 100);
  const plane = view.group.getObjectByName(FAMILY_PLANE);
  assert.ok(plane, 'N5807R stands in its bay');
  plane.traverse((o) => assert.ok(!o.castShadow, 'no sun shadow on the floor of a hangar whose roof casts none'));
  plane.updateMatrixWorld(true);
  const p = plane.getWorldPosition(plane.position.clone());
  assert.ok(Math.hypot(p.x - FAMILY_HANGAR.parked[0], p.z - FAMILY_HANGAR.parked[1]) < 1e-6);
  assert.ok(Math.abs(p.y - 236.07) < 1e-6);
  // The bay's three walls hide the plane from behind, and across town the whole field goes; the plane's own flag is left alone.
  const from = (x, z) => view.update({ position: { x, y: 238, z } }, 3);
  const [px, pz] = FAMILY_HANGAR.parked, field = view.group.getObjectByName('Airfield');
  from(px + 12, pz + 16);
  assert.ok(field.visible && plane.parent.visible);
  from(px - 30, pz - 40);
  assert.ok(field.visible && !plane.parent.visible && plane.visible);
  from(1000, 1000);
  assert.equal(field.visible, false);
  view.update(null, 3);
  assert.equal(view.group.getObjectByName('Airfield lamps').material.uniforms.uOn.value, 1);
  const without = buildAirportGround({ inBounds: () => true, terrainHeightAt: () => 236 }, { familyPlane: false });
  assert.equal(without.group.getObjectByName(FAMILY_PLANE), undefined);
  view.dispose();
  without.dispose();
});

test('small airport structures and the parked plane paint blocking cells, the bay floor stays open', () => {
  const grid = { x0: 5000, z0: 3100, cell: 1, w: 500, h: 600 };
  const surface = new Uint8Array(grid.w * grid.h);
  for (const poly of airportObstacles()) paintObstacle(surface, grid, poly);
  const at = (x, z) => surface[Math.floor(z - grid.z0) * grid.w + Math.floor(x - grid.x0)];
  for (const [x, z] of LIGHT_POLES) if (z < 3700) assert.equal(at(x, z), SURFACE.BUILDING);
  assert.equal(at(...FAMILY_HANGAR.parked), SURFACE.BUILDING);
  const b = (FAMILY_HANGAR.heading * Math.PI) / 180;
  for (const side of [-3.2, 3.2]) assert.equal(at(FAMILY_HANGAR.parked[0] + Math.cos(b) * side, FAMILY_HANGAR.parked[1] + Math.sin(b) * side), 0);
});

test('pavement bounds preserve exact vertices, edges and both sides of a seam', () => {
  const square = [[0, 0], [6, 0], [6, 6], [0, 6]];
  const atX = pavementColumns([square]);
  for (const [x, z, hit] of [[0, 0, true], [0, 3, true], [3, 0, true], [6, 3, false], [3, 6, false],
    [3, 3, true], [-1e-8, 3, false], [6 - 1e-8, 3, true], [6 + 1e-8, 3, false]]) {
    assert.equal(atX(x)(z), hit, `square at ${x}, ${z}`);
  }
  // Check each piece alone so that a neighbouring slab cannot hide a missing hit.
  for (const [piece, { poly }] of pavementPlan().pieces.entries()) {
    const column = pavementColumns([poly]);
    for (let i = 0; i < poly.length; i++) {
      const [x, z] = poly[i], [u, v] = poly[(i + 1) % poly.length];
      const mx = (x + u) / 2, mz = (z + v) / 2;
      for (const [a, b] of [[x, z], [mx, mz], [mx - 1e-7, mz], [mx + 1e-7, mz], [mx, mz - 1e-7], [mx, mz + 1e-7]]) {
        assert.equal(column(a)(b), inside(poly, a, b), `piece ${piece}, edge ${i} at ${a}, ${b}`);
      }
    }
  }
});

// Independent horizontal scan. Pair crossings of every ring, without bounds or
// inside(), and keep the original polygon order to recover the first hit of some().
function referenceSpans(polys, z) {
  const spans = [];
  polys.forEach((poly, index) => {
    const crossings = [];
    let prev = poly[poly.length - 1];
    for (const p of poly) {
      if ((p[1] > z) !== (prev[1] > z)) {
        crossings.push(p[0] + (prev[0] - p[0]) * (z - p[1]) / (prev[1] - p[1]));
      }
      prev = p;
    }
    if (!crossings.length) return;
    crossings.sort((a, b) => a - b);
    for (let i = 0; i < crossings.length; i += 2) spans.push({ lo: crossings[i], hi: crossings[i + 1], index });
  });
  return spans;
}

test('all five airport probes match unbounded scanlines with fewer point-in-polygon calls', (t) => {
  const polys = pavementPlan().pieces.map((p) => p.poly), rows = new Map();
  let calls = 0, original = 0, samples = 0;
  const atX = pavementColumns(polys, (poly, x, z) => {
    calls++;
    return inside(poly, x, z);
  });
  const offsets = [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]];
  for (let x = 4700; x < 5470; x += 3.3) {
    const probe = pavementProbes(atX, x);
    for (let z = 2520; z < 3620; z += 3.3) {
      const hits = probe(z);
      for (let i = 0; i < offsets.length; i++) {
        const px = x + offsets[i][0], pz = z + offsets[i][1];
        if (!rows.has(pz)) rows.set(pz, referenceSpans(polys, pz));
        const first = rows.get(pz).find(({ lo, hi }) => lo <= px && px < hi);
        original += first ? first.index + 1 : polys.length;
        if (hits[i] !== !!first) assert.fail(`probe ${i} at ${px}, ${pz} returned ${hits[i]}, expected ${!!first}`);
        samples++;
      }
    }
  }
  assert.equal(samples, 390780);
  t.diagnostic(`For ${samples} samples, point-in-polygon calls went from ${original} to ${calls}`);
  assert.ok(calls > 0 && calls * 10 < original);
});

test('the real map reaches the airport by road and paves, blocks and opens the right cells', async () => {
  const root = new URL('../../public/golf/data2/', import.meta.url);
  const disk = async (url) => new Response(readFileSync(new URL(url)));
  const world = await loadCityWorld(root.href, null, disk);
  assert.equal(world.course.bounds.maxX, 5696);
  for (const [x, z] of Object.values(RUNWAY.ends)) assert.ok(world.inBounds(x, z));
  assert.equal(world.surfaceAt(...MAIN.at(600, 0)), SURFACE.PATH);
  assert.equal(world.surfaceAt(...FAMILY_HANGAR.parked), SURFACE.BUILDING);
  const b = (FAMILY_HANGAR.heading * Math.PI) / 180;
  assert.equal(world.surfaceAt(FAMILY_HANGAR.parked[0] - Math.cos(b) * 3, FAMILY_HANGAR.parked[1] - Math.sin(b) * 3), SURFACE.PATH);
  assert.ok(Math.abs(world.terrainHeightAt(...RUNWAY.ends[32]) - 232.65) < 0.6);
  // The maintenance shop is walked into through its open door; its walls and benches still block.
  const shop = byId('hangar-maint');
  for (const z of [13, 9, 5, 0, -5]) assert.equal(world.surfaceAt(...toWorld(shop, 0, z)), SURFACE.PATH, `shop floor at ${z}`);
  for (const [x, z] of [[0, -12.3], [9.7, 2], [-9.7, -6], [0.6, -11.85]]) assert.equal(world.surfaceAt(...toWorld(shop, x, z)), SURFACE.BUILDING);
  // The walking surface and the drawn paving agree (cells astride an edge aside).
  const atX = pavementColumns(pavementPlan().pieces.map((p) => p.poly));
  let paved = 0, wrong = 0;
  for (let x = 4700; x < 5470; x += 3.3) {
    const probe = pavementProbes(atX, x);
    for (let z = 2520; z < 3620; z += 3.3) {
      const hits = probe(z);
      if (!hits.every(Boolean)) continue;
      paved++;
      if (![SURFACE.PATH, SURFACE.ROAD, SURFACE.BUILDING].includes(world.surfaceAt(x, z))) wrong++;
    }
  }
  assert.ok(paved > 4000 && wrong / paved < 0.002, `${wrong} of ${paved} paved points are not hard ground`);
  // The terminal's cars stay out of the index-numbered parked list (so no park:N id moves) and stand clear of buildings.
  assert.equal(world.course.airportParked, TERMINAL_CARS);
  assert.ok(!world.course.parked.some((row) => TERMINAL_CARS.includes(row)));
  for (const [x, z] of TERMINAL_CARS) assert.notEqual(world.surfaceAt(x, z), SURFACE.BUILDING);
  // Road graph: the airport access road (OSM 18569745) joins the city's network back to Courthouse Square.
  const { roads } = world.course;
  const access = roads.findIndex((r) => r.id === 18569745 || r.name === 'Airport access road (Liv 253)');
  assert.ok(access >= 0, 'access road on the map');
  const byJunction = new Map();
  roads.forEach((r, i) => {
    for (const j of [r.a, r.b]) if (Number.isInteger(j) && j >= 0) byJunction.set(j, [...(byJunction.get(j) ?? []), i]);
  });
  const seen = new Set([access]);
  const queue = [access];
  while (queue.length) {
    const r = roads[queue.shift()];
    for (const j of [r.a, r.b]) for (const k of byJunction.get(j) ?? []) if (!seen.has(k)) { seen.add(k); queue.push(k); }
  }
  const downtown = [...seen].some((i) => roads[i].pts.some(([x, z]) => Math.hypot(x - 168, z - 1730) < 250));
  assert.ok(downtown, `access road reaches downtown (${seen.size} roads connected)`);
});

// Reference the original full rectangle, clipping one axis at a time. Retain
// vertex order and exact intersection coordinates for the downstream triangle fan.
function fullPavingCells(poly) {
  const clipAxis = (ring, axis, limit, keepLower) => {
    const out = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const u = a[axis] - limit, v = b[axis] - limit;
      if (keepLower ? u <= 0 : u >= 0) out.push(a);
      if (u * v < 0) {
        const t = u / (u - v);
        out.push(a.map((value, k) => value + (b[k] - value) * t));
      }
    }
    return out;
  };
  const slice = (ring, axis, i) => clipAxis(clipAxis(ring, axis, (i + 1) * 6, true), axis, i * 6, false);
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), cells = [];
  const x0 = Math.floor(Math.min(...xs) / 6), x1 = Math.max(...xs);
  const z0 = Math.floor(Math.min(...zs) / 6), z1 = Math.max(...zs);
  let candidates = 0;
  for (let x = x0; x * 6 < x1; x++) {
    const column = slice(poly, 0, x);
    if (column.length < 3) continue;
    for (let z = z0; z * 6 < z1; z++) {
      candidates++;
      const cell = slice(column, 1, z);
      if (cell.length >= 3) cells.push([x, z, cell]);
    }
  }
  return { cells, candidates };
}

test('column bounds preserve every clipped paving cell and cut runway clipping work', (t) => {
  const { pieces, runway } = pavementPlan();
  const check = (poly, name) => {
    const { cells, candidates } = fullPavingCells(poly), actual = [];
    const clipped = visitPavingCells(poly, (x, z, ring) => actual.push([x, z, ring]));
    assert.deepEqual(actual, cells, name);
    assert.ok(clipped >= cells.length && clipped <= candidates, name);
    return { candidates, clipped };
  };
  const { candidates, clipped } = check(runway[0], 'runway 14/32');
  t.diagnostic(`Runway cell clips went from ${candidates} to ${clipped}`);
  assert.ok(clipped > 0 && clipped * 10 < candidates);
  for (const [i, { poly }] of pieces.entries()) {
    if (poly !== runway[0]) check(poly, `piece ${i}`);
  }
  check([[0, 6], [6, 0], [30, 24], [24, 30]], 'grid corners');
  check([[6, 12 - 1e-9], [24, 12 - 1e-9], [24, 12 + 1e-9], [6, 12 + 1e-9]], 'thin mark');
  check([[-18, -6], [-6, 12], [6, -6]], 'negative grid coordinates');
  check([[1, 1], [5, 17], [5, 1]], 'single column');
  check([[1, 1], [17, 5], [1, 5]], 'single row');
});

test('markings are part of the paving draw: a T at every tie-down, lines on the taxiways, bars at every hold', () => {
  const { geometry, base, triangles } = pavingGeometry(() => 236, { tieDowns: TIE_DOWNS });
  const { position, aSurf, aMark } = geometry.attributes;
  assert.equal(aSurf.count, position.count);
  assert.ok(triangles > base && triangles < 20000, `${triangles} triangles`);
  const marks = [];
  for (let i = base * 3; i < position.count; i += 3) marks.push([aMark.getX(i), position.getX(i), position.getZ(i)]);
  assert.ok(marks.filter(([k]) => k === 1).length > 14 * 4, 'yellow lines');
  assert.ok(marks.some(([k]) => k === 3), 'hold bars');
  // Without tie-downs their Ts go, and nothing else.
  const without = pavingGeometry(() => 236, { tieDowns: [] });
  assert.equal(without.base, base);
  assert.ok(triangles - without.triangles >= TIE_DOWNS.length * 4);
});

test('on uneven ground every mark lies exactly on its slab and the lawn never comes up through the paving', () => {
  // Centimetre bumps every 2 m, like the survey's.
  const bump = (i, j) => (((Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0) % 7) * 0.01;
  const ground = (x, z) => {
    const u = x / 2, v = z / 2, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
    return 230 + (bump(i, j) * (1 - f) + bump(i + 1, j) * f) * (1 - g) + (bump(i, j + 1) * (1 - f) + bump(i + 1, j + 1) * f) * g;
  };
  const { geometry, base } = pavingGeometry(ground, { tieDowns: TIE_DOWNS });
  const p = geometry.attributes.position, cells = new Map(), key = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
  const tri = (i) => [0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]);
  for (let i = 0; i < base * 3; i += 3) {
    const t = tri(i), xs = t.map((q) => q[0] + ARP.x), zs = t.map((q) => q[2] + ARP.z);
    for (let x = Math.floor(Math.min(...xs) / 4); x <= Math.floor(Math.max(...xs) / 4); x++) {
      for (let z = Math.floor(Math.min(...zs) / 4); z <= Math.floor(Math.max(...zs) / 4); z++) {
        const k = `${x},${z}`;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(t);
      }
    }
  }
  const slab = (x, z) => {
    for (const [a, b, c] of cells.get(key(x + ARP.x, z + ARP.z)) ?? []) {
      const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
      if (u > -1e-3 && v > -1e-3 && u + v < 1.001) return a[1] * u + b[1] * v + c[1] * (1 - u - v);
    }
    return null;
  };
  let seen = 0;
  for (let i = base * 3; i < p.count; i += 3) {
    const t = tri(i), x = (t[0][0] + t[1][0] + t[2][0]) / 3, z = (t[0][2] + t[1][2] + t[2][2]) / 3, y = slab(x, z);
    if (y === null) continue;
    seen++;
    assert.ok(Math.abs((t[0][1] + t[1][1] + t[2][1]) / 3 - y - 0.009) < 0.002, `mark at ${x.toFixed(1)}, ${z.toFixed(1)}: ${((t[0][1] + t[1][1] + t[2][1]) / 3 - y).toFixed(4)}`);
  }
  assert.ok(seen > 0.95 * (p.count / 3 - base), `${seen} marks found their slab`);
  for (let i = 0; i < base * 3; i += 3) {
    const t = tri(i), x = (t[0][0] + t[1][0] + t[2][0]) / 3, z = (t[0][2] + t[1][2] + t[2][2]) / 3;
    assert.ok((t[0][1] + t[1][1] + t[2][1]) / 3 > ground(x + ARP.x, z + ARP.z), `ground through the slab at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
});

test('no slab lies inside an open hangar, and the paving in front of its door runs right up to it', () => {
  const { geometry } = pavingGeometry(() => 236, { tieDowns: TIE_DOWNS }), p = geometry.attributes.position;
  for (const bay of openBays()) {
    const b = byId(bay.id), [ox, oz] = toWorld(b, 0, 0), [rx, rz] = toWorld(b, 1, 0), [fx, fz] = toWorld(b, 0, 1);
    let inFront = 0;
    for (let i = 0; i < p.count; i += 3) {
      for (const [u, v] of [[1 / 3, 1 / 3], [0.7, 0.15], [0.15, 0.7], [0.15, 0.15]]) {
        const at = (k) => p[k](i) * u + p[k](i + 1) * v + p[k](i + 2) * (1 - u - v), x = at('getX') + ARP.x - ox, z = at('getZ') + ARP.z - oz;
        const lx = x * (rx - ox) + z * (rz - oz), lz = x * (fx - ox) + z * (fz - oz);
        assert.ok(!(lx > bay.x0 + 0.06 && lx < bay.x1 - 0.06 && lz > bay.z0 + 0.06 && lz < bay.z1 - 0.01), `slab in ${bay.id} at ${lx.toFixed(2)}, ${lz.toFixed(2)}`);
        if (lx > bay.x0 + 1 && lx < bay.x1 - 1 && lz > bay.z1 && lz < bay.z1 + 4) inFront++;
      }
    }
    assert.ok(inFront > 10, `${bay.id}: paving at the door`);
  }
});

test('fence, worn edges and fixtures are one draw each, cut to the part near the eye and gone from afar', () => {
  const view = buildAirportGround({ inBounds: () => true, terrainHeightAt: () => 236, heightAt: () => 236 }, { familyPlane: false });
  const get = (n) => view.group.getObjectByName(n), names = ['Property-line fence posts', 'Property-line fence wire', 'Pavement edges', 'Airfield lights, cones and signs'];
  const parts = names.map(get);
  parts.forEach((o, i) => assert.ok(o?.geometry, names[i]));
  const drawn = (o) => (o.visible ? Math.min(o.geometry.drawRange.count, o.geometry.attributes.position.count) : 0);
  const look = (x, z, up = 1.7) => view.update({ position: { x, y: 236 + up, z } }, 0);
  const [px, pz] = fencePlan().posts[40].at;
  look(px + 3, pz + 3);
  for (const o of parts.slice(0, 2)) assert.ok(drawn(o) > 0 && drawn(o) < 0.6 * o.geometry.attributes.position.count, `${o.name}: ${drawn(o)}`);
  // The post beside the eye is in the run that is drawn.
  const { start, count } = parts[0].geometry.drawRange, p = parts[0].geometry.attributes.position;
  let nearest = Infinity;
  for (let i = start; i < start + count; i++) nearest = Math.min(nearest, Math.hypot(p.getX(i) + ARP.x - px, p.getZ(i) + ARP.z - pz));
  assert.ok(nearest < 0.5, `the post beside you is ${nearest.toFixed(1)} m off`);
  look(...MAIN.at(MAIN.length / 2, 0));
  assert.ok(drawn(parts[2]) > 0, 'worn edge at the runway');
  look(px, pz, 900);
  for (const o of parts) assert.equal(drawn(o), 0, `${o.name} from 900 m up`);
});

test('the access road runs into the grey lot without a strip of grass between them', () => {
  // The road's surveyed line (way 116656759) from where its gravel is drawn to the lot.
  const lot = PAVED.find((p) => p.id === 'lot-grey').poly, inside = (x, z) => {
    let c = false;
    for (let i = 0, j = lot.length - 1; i < lot.length; j = i++) {
      const [a, b] = lot[i], [u, v] = lot[j];
      if ((b > z) !== (v > z) && x < ((u - a) * (z - b)) / (v - b) + a) c = !c;
    }
    return c;
  };
  for (let x = 5216; x <= 5230; x += 1) assert.ok(inside(x, 3562.3 - ((x - 5162.8) * 18) / 68), `paved at ${x}`);
});
