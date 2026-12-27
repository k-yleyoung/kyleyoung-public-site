import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { drawnRoads } from '../../public/golf/js/roads.js';
import { buildStreetItems, planStreets, roadIndex } from '../../public/golf/js/streetkit.js';
import { LINE_ROADS, poleAttachments, poleSpans, surveySamples } from '../../public/golf/js/utility-lines.js';
import { NO_LINE_AREAS, UTILITY_SURVEY } from '../../public/golf/js/utility-survey.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const items = planStreets(world, () => 'city').get('city');
const poles = items.filter(i => i.type === 'pole' && i.source === 'utility-lines');
const roads = drawnRoads(world.course);
const nearest = roadIndex(roads);
const samples = surveySamples(roads, nearest);
const COMPASS = { N: [0, -1], NE: [1, -1], E: [1, 0], SE: [1, 1], S: [0, 1], SW: [-1, 1], W: [-1, 0], NW: [-1, -1] };
const ground = (x, z) => world.heightAt(x, z);

test('the survey rows are well formed and cite each photo once', () => {
  assert.ok(UTILITY_SURVEY.length >= 300);
  const seen = new Set();
  for (const row of UTILITY_SURVEY) {
    const [photo, x, z, heading, side, extra = ''] = row;
    assert.ok(Number.isInteger(photo) && !seen.has(photo), String(photo));
    seen.add(photo);
    assert.ok([x, z, heading].every(Number.isFinite) && heading >= 0 && heading < 360, String(photo));
    assert.ok(['A', 'B', '0', '-', ...Object.keys(COMPASS)].includes(side), String(photo));
    assert.match(extra, /^[LST]*$/, String(photo));
  }
  // Every sector of the photo set is represented, lines and underground streets alike.
  assert.ok(UTILITY_SURVEY.filter(r => r[4] === '0').length > 60);
  assert.ok(UTILITY_SURVEY.filter(r => COMPASS[r[4]]).length > 150);
  assert.ok(samples.filter(s => s.road).length > 250);
});

test('the lines reach the residential streets across town', () => {
  assert.ok(poles.length > 1500, `${poles.length} poles`);
  const linked = poles.filter(p => p.prev);
  assert.ok(linked.length > poles.length * 0.7);
  const kinds = new Set(poles.map(p => roads.find(r => r.id === p.road)?.kind));
  assert.ok(kinds.has('residential') && kinds.has('tertiary'));
  // The plan keeps off the highways; a pole measured in a photo stands where the photo has it (5515, 5671, 5730).
  for (const p of poles) if (p.survey !== 'street-photos') assert.ok(LINE_ROADS.has(roads.find(r => r.id === p.road)?.kind));
  // Spacing along a run stays within the photographed 30-62 m; a photographed country line says how far its poles reach.
  for (const p of linked) {
    const span = Math.hypot(p.x - p.prev.x, p.z - p.prev.z);
    assert.ok(span >= 6 && span <= (p.maxSpan ?? 62), `${span} m span at ${p.x},${p.z}`);
  }
  // A transformer on about one pole in five, guys at line ends and corners, service drops to houses.
  const share = f => poles.filter(f).length / poles.length;
  assert.ok(share(p => p.transformer) > 0.06 && share(p => p.transformer) < 0.25);
  assert.ok(share(p => p.guy) > 0.05);
  assert.ok(poles.reduce((n, p) => n + (p.drops?.length ?? 0), 0) > 1000);
});

test('each surveyed street has its line on the photographed side, and none where the photos show none', () => {
  // A pole answers to the closest photo on its street (same road id or name, within 120 m), as the planner
  // reads them; the photographed compass side is taken against the street where the pole stands.
  let checked = 0;
  const wrong = [], unwanted = [];
  // A pole measured in a street photo (survey 'street-photos') answers to that photo instead, since lines do change
  // sides within a block: it stands on the side of its street its own row names.
  for (const p of poles) {
    if (p.survey === 'street-photos') {
      const hit = nearest(p.x, p.z, 30);
      if (!hit || hit.road.id !== p.road && hit.road.name !== p.street) continue;
      const [nx, nz] = [-hit.dir[1], hit.dir[0]], away = -p.toRoad[0] * nx - p.toRoad[1] * nz;
      if (Math.abs(away) < 0.4) continue;
      checked++;
      if (Math.sign((p.x - hit.p[0]) * nx + (p.z - hit.p[1]) * nz) !== Math.sign(away)) wrong.push(`${p.photo} ${p.street}`);
      continue;
    }
    const near = samples.filter(s => s.road && s.known && (s.road.id === p.road || (p.street && s.road.name === p.street)));
    if (!near.length) continue;
    const s = near.reduce((a, b) => Math.hypot(a.x - p.x, a.z - p.z) <= Math.hypot(b.x - p.x, b.z - p.z) ? a : b);
    if (Math.hypot(s.x - p.x, s.z - p.z) > 120) continue;
    if (!s.line) { unwanted.push(`${s.photo} ${p.street}`); continue; }
    const hit = nearest(p.x, p.z, 30);
    if (!s.v || hit?.road.id !== p.road) continue;
    const [nx, nz] = [-hit.dir[1], hit.dir[0]];
    const expected = s.v[0] * nx + s.v[1] * nz;
    if (Math.abs(expected) < 0.4) continue;
    checked++;
    if (Math.sign((p.x - hit.p[0]) * nx + (p.z - hit.p[1]) * nz) !== Math.sign(expected)) wrong.push(`${s.photo} ${p.street}`);
  }
  assert.ok(checked > 300, `${checked} poles checked`);
  assert.ok(wrong.length <= checked * 0.03, `${wrong.length} of ${checked}: ${wrong.join(', ')}`);
  assert.ok(unwanted.length <= 3, unwanted.join(', '));
  for (const [x0, z0, x1, z1] of NO_LINE_AREAS) {
    // No planned line downtown; single poles behind the shops are measured (4855, 4856, 5226, 5227).
    assert.equal(poles.filter(p => p.survey !== 'street-photos' && p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1).length, 0);
  }
});

test('poles stand in the open verge, clear of carriageways, buildings and trunks', () => {
  for (const p of poles) {
    const msg = `${p.street} ${p.x.toFixed(1)},${p.z.toFixed(1)}`;
    // The one of photo 6222 stands on the walk, at the mouth of an alley between two walks.
    assert.equal(world.streetSurfaceAt(p.x, p.z), p.id === 'sp:pole:290.30,1561.32' ? SURFACE.PATH : SURFACE.ROUGH, msg);
    assert.ok(!world.buildingAt(p.x, p.z), msg);
    assert.equal(world.treesNear(p.x, p.z, 0.9).length, 0, msg);
    const hit = nearest(p.x, p.z, 30);
    assert.ok(!hit || hit.d >= hit.road.width / 2 + 0.9, msg);
  }
});

test('no wire anywhere in town hangs within reach of the street', () => {
  const low = [];
  for (const p of poles) for (const span of poleSpans(p, ground)) for (let t = 0.1; t < 1; t += 0.1) {
    const x = span.a[0] + (span.b[0] - span.a[0]) * t, z = span.a[2] + (span.b[2] - span.a[2]) * t;
    const y = span.a[1] + (span.b[1] - span.a[1]) * t - 4 * span.sag * t * (1 - t);
    if (y - ground(x, z) <= 4.8) low.push(`${span.key} ${(y - ground(x, z)).toFixed(2)} m at ${x.toFixed(1)},${z.toFixed(1)}`);
  }
  assert.deepEqual(low, []);
});

test('no line and no house wire runs through a roof or a trunk, or lower than 5 m over a roadway', () => {
  const wrong = [], trees = world.trees;
  const look = (name, a, b, sag, own = null) => {
    const span = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(4, Math.ceil(span / .5));
    for (let i = 1; i < n; i++) {
      const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), over = world.buildingAt(x, z);
      const top = over && over !== own ? Math.min(...over.poly.map(p => ground(...p))) + (over.height ?? 3) : -Infinity;
      const trunk = [...world.treesNear(x, z, .8)].some(k => Math.hypot(trees[k * 5] - x, trees[k * 5 + 1] - z) < .08 + .016 * trees[k * 5 + 2] && y - ground(x, z) < .55 * trees[k * 5 + 2]);
      if (y < top + .2 || trunk || (y - ground(x, z) < 5 && world.streetSurfaceAt(x, z) === SURFACE.ROAD)) { wrong.push(`${name} at ${x.toFixed(1)},${z.toFixed(1)}`); return; }
    }
  };
  for (const p of items.filter(i => i.type === 'pole')) {
    for (const s of poleSpans(p, ground)) look(`${s.key} of ${p.x},${p.z}`, s.a, s.b, s.sag);
    for (const [x, y, z, nx, nz] of p.drops ?? []) {
      const a = poleAttachments(p, ground).s, b = [x + nx * .17, y, z + nz * .17];
      look(`house wire of ${p.x},${p.z}`, a, b, Math.max(.12, Math.hypot(b[0] - a[0], b[2] - a[2]) * .016), world.buildingAt(x - nx * .4, z - nz * .4));
    }
  }
  assert.deepEqual(wrong, []);
});

test('a pole stays within 80 triangles and its wires hang well above the street', () => {
  let most = 0;
  for (const p of poles.filter((_, i) => i % 7 === 0)) {
    const bare = new GeoBuffer();
    buildStreetItems(bare, world, [{ ...p, prev: null, guy: null, drops: [] }]);
    most = Math.max(most, bare.triangles);
    const buf = new GeoBuffer();
    buildStreetItems(buf, world, [p]);
    for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(buf[key].every(Number.isFinite));
    for (const span of poleSpans(p, ground)) {
      // Lowest point of the catenary against the ground under it.
      for (let t = 0.1; t < 1; t += 0.2) {
        const x = span.a[0] + (span.b[0] - span.a[0]) * t, z = span.a[2] + (span.b[2] - span.a[2]) * t;
        const y = span.a[1] + (span.b[1] - span.a[1]) * t - 4 * span.sag * t * (1 - t);
        assert.ok(y - ground(x, z) > 4.8, `${span.key} ${y - ground(x, z)} m over ground at ${x},${z}`);
      }
    }
  }
  assert.ok(most <= 80, `${most} triangles`);
  // Crossarm poles carry three primaries; the top pin carries one. Both carry the neutral and secondary.
  const arm = poles.find(p => p.profile === 'arm'), pin = poles.find(p => p.profile === 'pin');
  assert.deepEqual(Object.keys(poleAttachments(arm, ground)).filter(k => k[0] === 'p').sort(), ['p0', 'p1', 'p2']);
  assert.deepEqual(Object.keys(poleAttachments(pin, ground)).filter(k => k[0] === 'p'), ['p0']);
});

test('pole wires stay in the tile mesh, so a felled pole takes its own spans with it', () => {
  const p = poles.find(q => q.prev && q.drops?.length);
  const whole = new GeoBuffer(), bare = new GeoBuffer();
  buildStreetItems(whole, world, [p]);
  buildStreetItems(bare, world, [{ ...p, prev: null }]);
  const wires = whole.triangles - bare.triangles;
  // Three to six conductors, each two crossed ribbons of three to five segments.
  assert.ok(wires >= 3 * 12 && wires <= 6 * 20, `${wires} wire triangles`);
  assert.ok(whole.mat.some(m => m === MAT.PLAIN));
});

test('corner cobra heads hang from the line poles and davit lights mark the underground streets', () => {
  // Where a measured pole replaced a planned one the corner light moved over with it (source 'street-photos').
  const lights = items.filter(i => i.type === 'light' && ['utility-lines', 'street-photos'].includes(i.source));
  const cobras = lights.filter(l => l.mount === 'pole');
  assert.ok(cobras.length > 200, `${cobras.length} cobra heads`);
  for (const l of cobras) assert.ok(poles.some(p => p.x === l.x && p.z === l.z));
  const davits = lights.filter(l => l.mount !== 'pole');
  assert.ok(davits.length > 10, `${davits.length} davit lights`);
  for (const l of davits) {
    // A parking-lot lamp stands on its lot or in a bed there, a downtown one on the walk at the kerb (2174: behind the painted stalls), every other one on grass.
    const ground = world.streetSurfaceAt(l.x, l.z);
    const kerb = Array.from({ length: 16 }, (_, k) => k * Math.PI / 8).some(a => world.streetSurfaceAt(l.x + 2 * Math.cos(a), l.z + 2 * Math.sin(a)) === SURFACE.ROAD);
    assert.ok(ground === SURFACE.ROUGH || ground === SURFACE.PATH && (l.form === 'lot' || kerb || l.photo === 2174), `${l.x},${l.z}`);
    assert.ok(!world.buildingAt(l.x, l.z));
  }
  // No two lights crowd a corner.
  const all = items.filter(i => i.type === 'light');
  for (const l of lights) assert.ok(!all.some(o => o !== l && Math.hypot(o.x - l.x, o.z - l.z) < 3));
});
