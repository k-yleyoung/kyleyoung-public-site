import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { streetProbe } from './street-probe.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { fixtureType } from '../../public/golf/js/destruct-fixtures.js';
import { GeoBuffer } from '../../public/golf/js/houses.js';
import { drawnRoads } from '../../public/golf/js/roads.js';
import { collisionBuildings } from '../../public/golf/js/simpson-pavilions.js';
import { PHOTO_SOURCE } from '../../public/golf/js/street-photo-fixtures.js';
import * as rows from '../../public/golf/js/street-photo-rows.js';
import { PHOTO_BEDS, PHOTO_FLAGPOLES, PHOTO_SHEDS } from '../../public/golf/js/street-photo-sheds.js';
import { isStreetYard, streetYardSolid } from '../../public/golf/js/street-photo-yard.js';
import { buildStreetItems, planStreets, roadIndex } from '../../public/golf/js/streetkit.js';
import { poleAttachments, poleSpans, surveySamples } from '../../public/golf/js/utility-lines.js';
import { CLEAR_VIEWS, UTILITY_SURVEY } from '../../public/golf/js/utility-survey.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const items = planStreets(world, () => 'city').get('city');
const poles = items.filter(i => i.type === 'pole' && i.survey === PHOTO_SOURCE);
const small = items.filter(i => i.source === PHOTO_SOURCE);
const ALLEY_POLES = new Set(['sp:pole:290.30,1561.32']); // at the mouth of an alley between two walks, on the walk
const nearest = roadIndex(drawnRoads(world.course));
const ground = (x, z) => world.heightAt(x, z);
const where = i => `${i.type} ${i.photo} ${i.x},${i.z}`;
const rowPoles = rows.PHOTO_POLES.flatMap(([, , , list]) => list);

test('each row names a photo and stands on its own spot', () => {
  const onPole = rows.PHOTO_SIGNS.filter(r => r[6] === 'pole');
  const spots = [...rowPoles, ...rows.PHOTO_STOPS, ...rows.PHOTO_HYDRANTS, ...rows.PHOTO_MAILBOXES, ...rows.PHOTO_SIGNS.filter(r => r[6] !== 'pole'), ...rows.PHOTO_HOOPS, ...rows.PHOTO_LAMPS];
  assert.ok(rowPoles.length > 150);
  assert.equal(new Set(spots.map(([x, z]) => `${x},${z}`)).size, spots.length);
  for (const [x, z, photo] of spots) assert.ok(Number.isFinite(x) && Number.isFinite(z) && Number.isInteger(photo), `${x},${z}`);
  // A sign bolted to a pole shares the pole's place.
  for (const [x, z, photo] of onPole) {
    const sign = items.find(i => i.type === 'road-sign' && i.photo === photo && Math.hypot(i.x - x, i.z - z) < 2.7);
    assert.ok(sign && items.some(i => (i.type === 'pole' || i.type === 'steel-pole') && Math.hypot(i.x - sign.x, i.z - sign.z) < .1), `sign ${photo} hangs on a pole`);
  }
  // Most poles are seen; the rest fill gaps between them.
  assert.ok(rowPoles.filter(r => r[2] > 0).length > rowPoles.length * .6);
  assert.equal(poles.length, rowPoles.length);
});

test('poles, signs, hydrants and boxes stand on open verge, clear of road, walk, drive, wall and trunk', () => {
  for (const i of [...poles, ...small]) {
    if (i.type === 'light' && i.mount === 'pole') continue;
    // A parking-lot lamp stands on the lot itself, everything else but a downtown lamp on grass.
    // Downtown the street lamps stand on the walk, at its kerb, with room to pass between them and the wall.
    const surface = world.streetSurfaceAt(i.x, i.z), ring = (r) => Array.from({ length: 16 }, (_, k) => [i.x + r * Math.cos(k * Math.PI / 8), i.z + r * Math.sin(k * Math.PI / 8)]);
    if (i.type === 'light' && i.form !== 'lot' && surface === SURFACE.PATH) {
      // (the one of photo 2174 stands behind the painted stalls on Webster Street)
      assert.ok(i.photo === 2174 || ring(2).some(p => world.streetSurfaceAt(...p) === SURFACE.ROAD), `${where(i)}: away from the kerb`);
      assert.ok(ring(.35).every(p => world.streetSurfaceAt(...p) !== SURFACE.ROAD) && ring(1.1).every(p => !world.buildingAt(...p)), where(i));
    } else if (['stop-fixture', 'hydrant'].includes(i.type) && i.x > 140 && i.x < 350 && i.z > 1620 && i.z < 1770 || ALLEY_POLES.has(i.id)) {
      assert.ok([SURFACE.ROUGH, SURFACE.PATH].includes(surface), where(i)); // there the walk runs from the kerb to the walls
    } else {
      const expected = i.form === 'lot' && surface === SURFACE.PATH ? SURFACE.PATH : SURFACE.ROUGH;
      assert.equal(surface, expected, surface === expected ? where(i) : `${where(i)} ${streetProbe(world, i.x, i.z)}`);
    }
    assert.ok(!world.buildingAt(i.x, i.z), where(i));
    assert.equal(world.treesNear(i.x, i.z, i.type === 'pole' ? .9 : .5).length, 0, where(i));
    const hit = nearest(i.x, i.z, 16);
    assert.ok(!hit || hit.d >= hit.road.width / 2 + (i.type === 'pole' ? .9 : .3), where(i));
  }
  const things = items.filter(i => ['pole', 'steel-pole', 'light', 'hydrant', 'mailbox', 'stop', 'stop-fixture', 'road-sign', 'street-name', 'signal'].includes(i.type) && i.mount !== 'pole' && i.post !== 'pole');
  for (const i of [...poles, ...small.filter(s => s.mount !== 'pole' && s.post !== 'pole')]) {
    for (const o of things) if (o !== i && Math.abs(o.x - i.x) < .8 && Math.hypot(o.x - i.x, o.z - i.z) < .8) assert.fail(`${where(i)} touches ${where(o)}`);
  }
});

test('the lines hang together: spans of 6 to 62 m, on a country line up to its reach, and nearly every pole carries one', () => {
  const held = new Set(items.filter(i => i.type === 'pole' && i.prev).map(i => i.prev));
  const drawn = items.filter(i => i.type === 'pole' || i.type === 'steel-pole');
  for (const p of poles) if (p.prev) {
    const span = Math.hypot(p.x - p.prev.x, p.z - p.prev.z);
    assert.ok(span >= 6 && span <= (p.maxSpan ?? 62), `${where(p)} ${span}`);
    assert.ok(held.has(p.prev) && drawn.some(o => Math.hypot(o.x - p.prev.x, o.z - p.prev.z) < .7), `${where(p)} hangs on a pole that is there`);
  }
  assert.ok(poles.filter(p => !p.prev && !held.has(p)).length <= poles.length * .06);
  // No loops: each pole leads back to the start of its line.
  for (const p of poles) { let q = p, n = 0; while (q.prev && n < 400) { q = q.prev; n++; } assert.ok(n < 400, where(p)); }
  for (const p of poles) for (const s of poleSpans(p, ground)) for (const t of [.25, .5, .75]) {
    const x = s.a[0] + (s.b[0] - s.a[0]) * t, z = s.a[2] + (s.b[2] - s.a[2]) * t;
    assert.ok(s.a[1] + (s.b[1] - s.a[1]) * t - 4 * s.sag * t * (1 - t) - ground(x, z) > 4.8, where(p));
  }
});

test('everything breaks as its kind, and stop signs face the drivers who must stop', () => {
  for (const i of [...poles, ...small]) if (i.type !== 'park-drive-goal') assert.ok(fixtureType(i), where(i));
  for (const [x, z, photo, side, junction] of rows.PHOTO_STOPS) {
    const [jx, jz] = world.course.junctions[junction];
    assert.ok(Math.hypot(x - jx, z - jz) < 22, String(photo));
    const [fx, fz] = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[side];
    assert.ok((x - jx) * fx + (z - jz) * fz > 0, `${photo}: a stop faces away from its junction`);
  }
});

test('fences and walls stop a car or a person, and leave walks and drives open', () => {
  const solids = collisionBuildings(world.course.buildings);
  const byId = new Map(world.course.buildings.map(b => [b.id, b]));
  const panels = items.filter(i => i.type === 'surveyed-yard' && i.feature.source === PHOTO_SOURCE);
  assert.ok(panels.length >= rows.PHOTO_FENCES.length);
  const beams = panels.filter(p => p.feature.finish === 'beam');
  assert.equal(beams.length, 48);
  for (const p of panels) {
    if (p.feature.finish === 'beam') {
      assert.equal(p.feature.kind, 'board-fence');
      assert.equal(fixtureType(p), null);
    } else assert.equal(fixtureType(p), p.feature.kind === 'board-fence' ? 'fence' : null);
  }
  for (const [list, open] of [[rows.PHOTO_FENCES, .6], [rows.PHOTO_WALLS, .6]]) for (const [id, photo, finish, , height, x0, z0, x1, z1, lot] of list) {
    assert.ok(byId.get(id)?.fit?.features?.some(f => f.photo === photo), `${photo} on ${id}`);
    for (let t = 0; t <= 1; t += .125) {
      const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      // `lot`: round a paved yard the fence stands on its paving, well back from every road, so off walks and mouths of drives.
      if (lot === 'lot') for (const [dx, dz] of [[2.4, 0], [-2.4, 0], [0, 2.4], [0, -2.4]]) assert.notEqual(world.streetSurfaceAt(x + dx, z + dz), SURFACE.ROAD, `${photo} ${x},${z} at the road`);
      else if (lot === 'edge') for (const d of [-.35, 0, .35]) assert.notEqual(world.streetSurfaceAt(x + d, z), SURFACE.ROAD, `${photo} ${x},${z} in the road`);
      else {
        const clear = ![SURFACE.ROAD, SURFACE.PATH].includes(world.streetSurfaceAt(x, z));
        assert.ok(clear, clear ? undefined : `${photo} ${streetProbe(world, x, z)}`);
      }
      assert.ok(!world.buildingAt(x, z), `${photo} ${x},${z}`);
    }
    if (list === rows.PHOTO_WALLS && height < .35) continue;
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    const solidId = finish === 'beam' ? `beam:${x0},${z0}:${x1},${z1}` : id;
    assert.ok(solids.some(s => s.id === solidId && s.poly.length === 4 && s.poly.every(q => Math.hypot(q[0] - mx, q[1] - mz) < 30) &&
      s.poly.some((q, i) => { const r = s.poly[(i + 1) % 4]; return (q[0] - mx) * (r[0] - mx) + (q[1] - mz) * (r[1] - mz) < open; })), `${photo} is solid`);
  }
});

test('the steel faces traffic and its full footprint clears roads, walks and drives', () => {
  const solids = collisionBuildings(world.course.buildings);
  for (const [id, photo, finish, , height, x, z, u, v] of rows.PHOTO_FENCES) {
    if (finish !== 'beam') continue;
    const tag = `${photo} at ${x},${z}`, dx = u - x, dz = v - z, length = Math.hypot(dx, dz);
    const features = world.course.buildings.find(b => b.id === id).fit.features;
    assert.equal(features.filter(f => f.finish === 'beam' && f.photo === photo &&
      f.path[0][0] === x && f.path[0][1] === z && f.path[1][0] === u && f.path[1][1] === v).length, 1, tag);
    const matches = solids.filter(s => s.id === `beam:${x},${z}:${u},${v}`);
    assert.equal(matches.length, 1, tag);
    const [solid] = matches;
    assert.equal(solid.material, 'metal', tag);
    assert.equal(solid.top, height, tag);
    const mx = (x + u) / 2, mz = (z + v) / 2, road = nearest(mx, mz, 20);
    assert.ok(road && (road.p[0] - mx) * dz - (road.p[1] - mz) * dx > 0, tag);
    const [a, b, c, d] = solid.poly, n = Math.ceil(length / .25);
    for (const [start, end] of [[a, b], [d, c]]) for (let i = 0; i <= n; i++) {
      const px = start[0] + (end[0] - start[0]) * i / n, pz = start[1] + (end[1] - start[1]) * i / n;
      const hit = nearest(px, pz, 20);
      assert.ok(hit && hit.d >= hit.road.width / 2, `${tag} at ${px},${pz} over the road edge`);
      const clear = ![SURFACE.ROAD, SURFACE.PATH].includes(world.streetSurfaceAt(px, pz));
      assert.ok(clear, clear ? undefined : `${tag} ${streetProbe(world, px, pz)}`);
    }
  }
});

test('four approach plates meet the loaded creek deck and share its posts', () => {
  const deck = world.course.drivableBridges.find(b => b.road === 550186383);
  assert.equal(deck.rail, 'beam');
  const dx = deck.b[0] - deck.a[0], dz = deck.b[1] - deck.a[1], length = Math.hypot(dx, dz);
  const beams = items.filter(p => p.type === 'surveyed-yard' && p.feature.finish === 'beam');
  const buf = new GeoBuffer();
  buildStreetItems(buf, world, beams);
  assert.equal(buf.triangles, 1472); // 48 bays, 24 caps and 56 posts. The other four are on the bridge.
  const points = new Set();
  for (let i = 0; i < buf.pos.length; i += 3) points.add(buf.pos.slice(i, i + 3).map(Math.fround).join(','));
  for (const [x, z] of [deck.a, deck.b]) for (const side of [-1, 1]) {
    const nx = -side * dz / length, nz = side * dx / length;
    const y = world.roadHeightAt(x + nx * deck.half, z + nz * deck.half, deck.road);
    for (const [inset, h] of [[.3, .43], [.3, .55], [.27, .55], [.27, .62], [.3, .62], [.3, .74]]) {
      const point = [x + nx * (deck.half - inset), y + h, z + nz * (deck.half - inset)];
      assert.ok(points.has(point.map(Math.fround).join(',')), `gap at deck vertex ${point}`);
    }
  }
});

test('no planned pole is left where a photo shows a street without one', () => {
  const roads = drawnRoads(world.course), none = new Set(UTILITY_SURVEY.filter(r => r[4] === 'A' || r[4] === '0').map(r => r[0]));
  const planned = items.filter(i => i.type === 'pole' && i.source === 'utility-lines' && i.survey !== PHOTO_SOURCE);
  assert.ok(planned.length > 350 && none.size > 200); // fewer with each street whose poles are read from its photos
  const left = [];
  for (const s of surveySamples(roads, nearest)) if (none.has(s.photo) && s.road) {
    for (const p of planned) if (p.road === s.road.id && Math.hypot(p.x - s.x, p.z - s.z) < 24) left.push(`${s.photo} ${p.street} ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
  }
  for (const [photo, x, z, heading] of CLEAR_VIEWS) {
    const a = heading * Math.PI / 180;
    for (const p of planned) {
      const ahead = (p.x - x) * Math.sin(a) - (p.z - z) * Math.cos(a), d = Math.hypot(p.x - x, p.z - z);
      if (d < 24 && ahead > d * .55) left.push(`${photo} ${p.street} ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
    }
  }
  assert.deepEqual(left, []);
  // Beside a measured pole the plan adds none of its own.
  for (const p of poles) for (const q of planned) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 6, `${where(p)} beside ${q.x},${q.z}`);
});

test('poles of earlier runs stand where the nearer photo shows them, and not where it shows none', () => {
  const standing = (x, z, r) => items.filter(i => i.type === 'pole' && Math.hypot(i.x - x, i.z - z) < r);
  assert.ok(rows.PHOTO_CLEAR.length > 8 && rows.PHOTO_MOVED.length > 10);
  for (const [x, z, photo] of rows.PHOTO_CLEAR) assert.equal(standing(x, z, 2).length, 0, `${photo} shows ${x},${z} clear`);
  for (const [x, z, tx, tz, photo] of rows.PHOTO_MOVED) {
    assert.ok(Math.hypot(tx - x, tz - z) < 25, `${photo} moves a pole along its own verge`);
    // (1.3 m: a pole steps back where the street's real width or line reaches it, roadside-posts.js)
    assert.ok(standing(tx, tz, 1.3).length > 0, `${photo} pole at ${tx},${tz}`);
  }
});

test('no lamp is left where a photo shows none, and the photographed ones stand there instead', () => {
  assert.ok(rows.PHOTO_NO_LAMPS.length > 40);
  for (const [x, z, photo] of rows.PHOTO_NO_LAMPS) assert.ok(photo > 0 && !items.some(i => i.type === 'light' && Math.hypot(i.x - x, i.z - z) < .1), `${photo} ${x},${z}`);
  // Around the courthouse square: globes on both sides of Washington, Locust and Webster Streets.
  const globes = items.filter(i => i.type === 'light' && i.style === 'globe' && i.x > 120 && i.x < 270 && i.z > 1560 && i.z < 1830);
  assert.ok(globes.length >= 16, `${globes.length} globe lamps`);
});

test('a corrected older pole has no second one read beside it', () => {
  for (const [, , x, z, photo] of rows.PHOTO_MOVED) for (const p of poles) {
    const dx = Math.abs(p.x - x), dz = Math.abs(p.z - z), along = Math.max(dx, dz), across = Math.min(dx, dz);
    assert.ok(along >= 16 || across >= 4.5 || p.photo === photo, `${where(p)} beside the pole of ${photo} at ${x},${z}`);
  }
});

test('transformers, tanks, benches, bins and flagpoles stand in the yard, block the way as they look, and leave walks and doors free', () => {
  const solids = collisionBuildings(world.course.buildings), byId = new Map(world.course.buildings.map(b => [b.id, b]));
  const kinds = new Set(rows.PHOTO_YARD.map(r => r[2]));
  for (const kind of ['transformer', 'pedestal', 'tank', 'bench', 'planter', 'flagpole', 'cart']) assert.ok(kinds.has(kind), kind);
  for (const [id, photo, kind, x, z, side, w, d, h] of rows.PHOTO_YARD) {
    const at = `${kind} ${photo} ${x},${z}`, feature = byId.get(id)?.fit?.features?.find(f => f.photo === photo && f.c?.[0] === x && f.c[1] === z);
    assert.ok(photo > 0 && feature, at);
    assert.ok(items.some(i => kind === 'trampoline' ? i.type === 'fairview-yard-fixture' && i.kind === kind && i.x === x && i.z === z : i.type === 'surveyed-yard' && i.feature === feature), `${at} is drawn`);
    assert.equal(world.streetSurfaceAt(x, z), SURFACE.ROUGH, at);
    assert.ok(!world.buildingAt(x, z), at);
    if (!isStreetYard(feature)) continue;
    const outline = streetYardSolid(feature);
    for (const [px, pz] of outline) assert.ok(![SURFACE.ROAD, SURFACE.PATH].includes(world.streetSurfaceAt(px, pz)) && !world.buildingAt(px, pz), at);
    assert.ok('NESW'.includes(side) && w < 9 && d <= 4 && h < 13, at);
    const solid = solids.some(s => s.id === id && s.poly.length === outline.length && s.poly.every(([a, b], i) => Math.hypot(a - outline[i][0], b - outline[i][1]) < .01));
    assert.equal(solid, h >= .35, `${at} solid`); // a car drives over a lower ring of stones
  }
});

test('photographed sheds and carports stand on their own ground and are solid', () => {
  const solids = collisionBuildings(world.course.buildings);
  for (const { id, kind, photo, rect: [x0, z0, x1, z1] } of PHOTO_SHEDS) {
    const b = world.course.buildings.find(o => o.id === id), at = `${photo} ${id}`;
    assert.equal(b?.kind, kind, at);
    assert.ok(b.fit?.streetReference?.views.includes(photo) && b.fit.parts.length === 1, at);
    const corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [(x0 + x1) / 2, (z0 + z1) / 2]];
    for (const [x, z] of corners) assert.notEqual(world.streetSurfaceAt(x, z), SURFACE.ROAD, at);
    for (const o of world.course.buildings) if (o !== b) {
      assert.ok(!o.poly?.some(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1), `${at} over ${o.id}`);
    }
    // The floor meets the ground: no corner more than half a metre above or below it.
    for (const [x, z] of corners) assert.ok(Math.abs(world.heightAt(x, z) - b.fit.parts[0].datum) < .7, at);
    if (kind === 'carport') assert.ok(b.coverPosts.length >= 6 && b.coverPosts.every(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1), at);
    assert.equal(solids.filter(s => s.id === id).length, kind === 'carport' ? b.coverPosts.length : 1, `${at} is solid`);
  }
  for (const [id, photo] of PHOTO_FLAGPOLES) {
    assert.ok(world.course.buildings.find(b => b.id === id)?.fit?.planting?.some(p => p.kind === 'flagpole' && p.photo === photo), String(photo));
  }
  const beds = items.filter(i => i.type === 'garden-bed');
  for (const [, photo, cover, poly] of PHOTO_BEDS) {
    assert.ok(beds.some(b => b.cover === cover && b.poly === poly), `bed ${photo}`);
    for (const [x, z] of poly) assert.equal(world.streetSurfaceAt(x, z), SURFACE.ROUGH, `bed ${photo} at ${x},${z}`);
  }
});

test('wires to and from the photographed poles hang clear of the ground and pass over roofs', () => {
  const low = [];
  for (const p of items) if (p.type === 'pole' && p.prev && [p.survey, p.prev.survey].includes(PHOTO_SOURCE)) {
    for (const { a, b, sag } of poleSpans(p, ground)) for (let t = .05; t < 1; t += .05) {
      const x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t);
      const roof = world.buildingAt(x, z);
      if (y - ground(x, z) < (roof ? (roof.height ?? 3) + 1 : 4.8)) low.push(`${where(p)} ${(y - ground(x, z)).toFixed(2)} at ${x.toFixed(1)},${z.toFixed(1)}`);
    }
  }
  assert.deepEqual(low, []);
});

test('each photographed pole wears the top its photo shows: a crossarm, one wire on a pin, or a low pole', () => {
  const at = new Map(poles.map(p => [p.id, p])), n = { arm: 0, pin: 0, low: 0 };
  for (const [street, , , list, line] of rows.PHOTO_POLES) for (const [x, z, photo, marks = ''] of list) {
    const pole = at.get(`sp:pole:${x.toFixed(2)},${z.toFixed(2)}`); // it may have stepped aside from a street that is wider than on the road map
    assert.ok(pole, `${street} ${x},${z}`);
    assert.match(marks, /^[pb]?t?l?$/, `${photo} ${x},${z}`);
    if (marks.includes('b')) assert.ok(pole.profile === 'low' && pole.height >= 8 && pole.height <= 8.6, `${photo} ${x},${z}`);
    else assert.ok(pole.height >= (line?.height ?? 10.6) && (!marks.includes('p') || pole.profile === 'pin'), `${photo} ${x},${z}`);
    assert.equal(!!pole.transformer, marks.includes('t'), `${photo} ${x},${z}`);
    n[pole.profile]++;
  }
  assert.ok(n.low > 60 && n.pin > 300 && n.arm > 500, JSON.stringify(n));
  // A low pole has its secondary and telephone line close under the top, and no neutral of its own.
  const low = poles.find(p => p.profile === 'low'), a = poleAttachments(low, ground), y = ground(low.x, low.z);
  assert.deepEqual(Object.keys(a).sort(), ['c', 'p0', 's']);
  assert.ok(a.p0[1] > a.s[1] && a.s[1] > a.c[1] && a.c[1] - y > 5.8);
});

test('measured name posts replace the planner\'s corner', () => {
  const names = items.filter(i => i.type === 'street-name');
  const met = rows.PHOTO_NAME_POSTS.filter(([x, z]) => names.some(n => n.x === x && n.z === z));
  assert.ok(met.length >= rows.PHOTO_NAME_POSTS.length * .6, `${met.length} of ${rows.PHOTO_NAME_POSTS.length}`);
});

test('the added geometry stays small and merges into the tile meshes', () => {
  const buf = new GeoBuffer();
  // With the spans that join earlier surveyed runs to these poles.
  const joined = items.filter(p => p.prev?.survey === PHOTO_SOURCE && p.survey !== PHOTO_SOURCE);
  buildStreetItems(buf, world, [...poles, ...small, ...joined]);
  assert.ok(buf.pos.every(Number.isFinite));
  assert.ok(buf.triangles < poles.length * 190 + small.length * 420, `${buf.triangles} triangles for ${poles.length} poles and ${small.length} others`);
});

test('photo 5523 leaves the house entrance clear between solid pickets', () => {
  const front = rows.PHOTO_FENCES.filter(r => r[1] === 5523 && Math.abs(r[6]-r[8]) < .5);
  assert.equal(front.length, 2);
  const entrance = -105.27;
  assert.ok(front[0][7] < entrance - .7 && front[1][5] > entrance + .7);
  assert.ok(front[1][5] - front[0][7] <= 2);
  for (const offset of [-.45, 0, .45]) {
    assert.equal(world.streetSurfaceAt(entrance + offset, 1346.38), SURFACE.PATH);
  }
});
