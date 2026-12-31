// The fields round town (land-fields.js), the colour of open land (land-grade.js) and the crop
// rows that follow the outlines (field-crops.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld, pointInPolygon } from '../../public/golf/js/world.js';
import { FIELD_GLSL, hasLandFields, landFields, paintFields, rowSpans } from '../../public/golf/js/land-fields.js';
import { LAND_GRADE_GLSL } from '../../public/golf/js/land-grade.js';

import { createFieldCrops } from '../../public/golf/js/field-crops.js';
import { SCENIC_GLSL } from '../../public/golf/js/terrain.js';
import { createTallGrass, groundContext, tallPlant } from '../../public/golf/js/grass.js';
import { TURF, runwayFrame } from '../../public/golf/js/airport-ground-layout.js';
import { SURFACE } from '../../public/golf/js/config.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async url => new Response(await readFile(new URL(url))));
const at = (x, z) => landFields().find(f => pointInPolygon(x, z, f.poly))?.kind ?? null;
const middle = f => {
  // A point well inside the outline: the middle of the longest row through it.
  let best = null;
  for (let v = f.minZ + 4; v < f.maxZ; v += 8) {
    const e = rowSpans(f.poly, true, v);
    for (let i = 0; i + 1 < e.length; i += 2) if (!best || e[i + 1] - e[i] > best[2]) best = [(e[i] + e[i + 1]) / 2, v, e[i + 1] - e[i]];
  }
  return best;
};

test('fields stand where the photos have them, and only on open ground', () => {
  assert.ok(hasLandFields(world.course));
  const fields = landFields();
  assert.ok(fields.length > 180);
  const kinds = new Set(fields.map(f => f.kind));
  for (const kind of ['corn', 'soybeans', 'tilled', 'stubble', 'pasture', 'hay']) assert.ok(kinds.has(kind), kind);
  for (const f of fields.filter(f => ['corn', 'soybeans', 'tilled', 'stubble'].includes(f.kind))) {
    for (const b of world.course.buildings) {
      if (b.poly.some(([x, z]) => pointInPolygon(x, z, f.poly))) assert.fail(`${b.name || b.kind} at ${b.poly[0]} stands in ${f.kind}`);
    }
    const [x, z] = middle(f);
    assert.equal(world.waterAt?.(x, z) ?? null, null, `${f.kind} in water at ${x}, ${z}`);
  }
});

test('no yard at the edge of town is cropland (photo 4861)', () => {
  const crops = landFields().filter(f => ['corn', 'soybeans', 'tilled', 'stubble'].includes(f.kind));
  assert.equal(at(-806, 2160), null);
  const homes = world.course.buildings.filter(b => b.kind === 'house');
  let yards = 0;
  for (const h of homes) {
    const x = h.poly.reduce((a, p) => a + p[0], 0) / h.poly.length, z = h.poly.reduce((a, p) => a + p[1], 0) / h.poly.length;
    for (const [dx, dz] of [[14, 0], [-14, 0], [0, 14], [0, -14]]) {
      yards++;
      const f = crops.find(f => x + dx > f.minX && x + dx < f.maxX && z + dz > f.minZ && z + dz < f.maxZ && pointInPolygon(x + dx, z + dz, f.poly));
      assert.ok(!f, `the yard of the house at ${x | 0}, ${z | 0} is ${f?.kind}`);
      // Check the same yard samples against the tall grass on both sides of Route V.
      if (x + dx >= 2630 && x + dx <= 2790 && z + dz >= 1284 && z + dz <= 1388) {
        assert.notEqual(at(x + dx, z + dz), 'pasture', `Route V verge in a yard at ${x + dx}, ${z + dz}`);
      }
    }
  }
  assert.ok(yards > 8000);
});

test('painting replaces the atlas crop marks and codes kind and rows', () => {
  const calls = [];
  const ctx = new Proxy({ canvas: { width: 2112, height: 1920 } }, {
    get: (t, k) => k in t ? t[k] : (...a) => calls.push([k, ...a]),
    set: (t, k, v) => { t[k] = v; calls.push(['=' + k, v]); return true; },
  });
  paintFields(ctx, world, [10, 20, 30, 40]);
  const names = calls.map(c => c[0]);
  assert.deepEqual(calls.find(c => c[0] === 'rect'), ['rect', 10, 20, 30, 40]);
  assert.ok(names.indexOf('clip') < names.indexOf('fillRect'));
  assert.deepEqual(calls.find(c => c[0] === 'fillRect'), ['fillRect', 10, 20, 30, 40]);
  assert.equal(calls.find(c => c[0] === '=globalCompositeOperation')[1], 'multiply');
  assert.equal(names.filter(n => n === 'fill').length, landFields().length);
  const colours = new Set(calls.filter(c => c[0] === '=fillStyle').map(c => c[1]));
  assert.ok(colours.has('rgb(255, 0, 255)') && colours.has('rgb(0, 0, 255)') && colours.has('rgb(255, 0, 204)'));
  // A field's soft edge fades through every lower blue: the green crops lie below stubble and soil.
  const blueOf = kind => {
    calls.length = 0;
    paintFields(ctx, { ...world, course: world.course }, null);
    const fills = calls.filter(c => c[0] === '=fillStyle' && c[1].startsWith('rgb')).map(c => +c[1].match(/(\d+)\)/)[1]);
    return fills[landFields().findIndex(f => f.kind === kind)];
  };
  assert.ok(blueOf('pasture') < 87 && 112 < blueOf('corn') && blueOf('corn') < blueOf('soybeans'));
  assert.ok(blueOf('soybeans') < blueOf('stubble') && blueOf('stubble') < blueOf('tilled'));
  assert.ok(colours.has('rgb(190, 0, 48)') && colours.has('rgb(190, 0, 0)'), 'tall grass in seed, and grounds kept mown');
  // The finish atlas only loses what it took for pavement inside the fields.
  calls.length = 0;
  paintFields(ctx, world, null, true);
  assert.equal(calls.filter(c => c[0] === 'fillRect').length, 0);
  assert.deepEqual(new Set(calls.filter(c => c[0] === '=fillStyle').map(c => c[1])), new Set(['#008080', '#0080ff']));
  // Any other map keeps its own atlas.
  calls.length = 0;
  paintFields(ctx, { bounds: world.bounds, course: { origin: { e: 1, n: 2 } } });
  assert.equal(calls.length, 0);
});

test('a row is cut to the stretches inside its field', () => {
  const u = [[0, 0], [100, 0], [100, 60], [70, 60], [70, 20], [30, 20], [30, 60], [0, 60]];
  assert.deepEqual(rowSpans(u, true, 10), [0, 100]);
  assert.deepEqual(rowSpans(u, true, 40), [0, 30, 70, 100]);
  assert.deepEqual(rowSpans(u, false, 50), [0, 20]);
  assert.deepEqual(rowSpans(u, true, 80), []);
});

const playable = f => world.inBounds(...middle(f)); // on playable land

test('crops stand in their own field, along its rows, with leaves across them near the player', () => {
  for (const kind of ['corn', 'soybeans']) for (const way of [true, false]) {
    const field = landFields().filter(f => f.kind === kind && f.eastWest === way && playable(f)).sort((a, b) => (b.maxX - b.minX) * (b.maxZ - b.minZ) - (a.maxX - a.minX) * (a.maxZ - a.minZ))[0];
    const crops = createFieldCrops(world, { uVegSeason: { value: { x: 1.25 } } }, { hash: (i, j) => Math.abs(Math.sin(i * 12.9 + j * 78.2)) % 1 });
    const [x, z] = middle(field);
    crops.update(x, z);
    const { count, instanceMatrix: { array: m }, geometry } = crops.mesh, a = geometry.attributes.aCrop.array;
    assert.ok(count > 500 && count < 8600, `${count} cards in ${kind}`);
    let along = 0, across = 0;
    for (let i = 0; i < count; i++) {
      const px = m[i * 16 + 12], pz = m[i * 16 + 14], short = a[i * 4 + 2] < 0.5;
      const eastWest = Math.abs(m[i * 16]) > Math.abs(m[i * 16 + 2]);
      const own = landFields().find(f => (f.kind === 'corn' || f.kind === 'soybeans') && pointInPolygon(px, pz, f.poly));
      if (!own) continue; // the last card of a row may reach 2 m past the edge
      assert.equal(a[i * 4], own.kind === 'soybeans' ? 1 : 0);
      assert.equal(eastWest, short ? !own.eastWest : own.eastWest);
      if (short) { across++; assert.ok(Math.hypot(px - x, pz - z) < 32); } else along++;
    }
    assert.ok(along > 400 && across > 200, `${along} along, ${across} across`);
    assert.ok(along + across > count * 0.96);
    crops.dispose();
  }
});

test('one grade colours the tiles, the scenic land and the ends of the roads, without a texture', () => {
  assert.ok(SCENIC_GLSL.includes(LAND_GRADE_GLSL));
  assert.match(SCENIC_GLSL, /return landColour\(texture2D\(tScenic/);
  for (const glsl of [LAND_GRADE_GLSL, FIELD_GLSL]) assert.doesNotMatch(glsl, /sampler2D|texture/);
});

test('grass stands in seed in pasture and hay, tall on margins, and is left along yard fences', () => {
  const ctx = groundContext(world);
  const heights = kind => {
    const out = [];
    for (const f of landFields().filter(f => f.kind === kind)) {
      const [x, z] = middle(f);
      for (let i = 0; i < 12; i++) {
        const p = tallPlant(ctx, x + i * 1.7, z, 0.3, (i % 6) / 9, 0.6);
        if (p && ctx.field(x + i * 1.7, z) === kind && ctx.water(x, z) > 7) out.push(p.height);
      }
    }
    return out.sort((a, b) => a - b);
  };
  const pasture = heights('pasture');
  assert.ok(pasture.length > 50);
  assert.ok(pasture[pasture.length >> 1] > 0.55, `${pasture[pasture.length >> 1]} m in pasture`);
  const hay = heights('hay');
  assert.ok(hay.length > 20 && hay.at(-1) - hay[0] < 0.15, 'a hayfield stands even');
  assert.equal(heights('mown').length, 0, 'golf course and grounds stay mown');
  // A traced pasture is one closed stand, also where houses are near: photos 3741 and 3755.
  for (const [ex, ez] of [[1302, -1029], [1304, -835]]) {
    let stands = 0, spots = 0;
    for (let d = 20; d < 50; d += 1.15) for (let s = -8; s <= 8; s += 1.15) {
      if (ctx.field(ex + d, ez + s) !== 'pasture') continue;
      spots++;
      if (tallPlant(ctx, ex + d, ez + s, 0.5, 0.5, 0.05)?.seeded) stands++;
    }
    assert.ok(spots > 200 && stands > spots * 0.95, `${stands} of ${spots} at ${ex}, ${ez}`);
  }
  let margins = 0, tall = 0;
  for (const f of landFields().filter(f => f.kind === 'corn')) for (const [x, z] of f.poly) {
    if (ctx.building(x, z) < 20 || ctx.houses(x, z, 100) > 1 || ctx.managed(x, z)) continue;
    if (ctx.road(x, z).edge < 15 || ctx.field(x, z) === 'mown') continue; // towards a road the edge is mown: photos 4057 and 0357
    margins++;
    if (tallPlant(ctx, x, z, 0.3, 0.5, 0)?.height > 0.5) tall++;
  }
  assert.ok(margins > 100 && tall === margins, `${tall} of ${margins}`);
  // What street photos show, by place and heading: mown ground, and grass left to grow.
  const share = ([px, pz, heading]) => {
    let tall = 0, spots = 0;
    for (let a = -24; a <= 24; a += 4) for (let d = 6; d < 45; d *= 1.15) {
      const t = (heading + a) * Math.PI / 180, x = px + Math.sin(t) * d, z = pz - Math.cos(t) * d;
      spots++;
      if (tallPlant(ctx, x, z, 0.5, 0.5, 0.6)) tall++;
    }
    return tall / spots;
  };
  // 4066, 3796, 3602, 5741, 4070, 4016; 3764 and 3772 either side of the rough, 3695, 0332, 0490, 5494, 5502
  for (const at of [[163, -1219, 104], [1305, -209, 270], [-141, -1594, 74], [-345, -2764, 309], [150, -1160, 99], [168, -1097, 8],
    [1304, -719, 270], [1306, -563, 270], [677, -1962, 302], [-2156, 1598, 180], [2986, 3018, 90], [1344, 3245, 226], [-1216, -977, 301]]) {
    assert.ok(share(at) < 0.03, `${share(at).toFixed(2)} of the mown ground at ${at} stands tall`);
  }
  // 3751 and 3757 along the big pasture, 3767 along the hayfield, 0629, 3768, the bank at 4003, 5860,
  // then 0155 on Route V and a second look south from farther west.
  for (const at of [[1304, -865, 90], [1304, -806, 90], [1303, -660, 90], [1866, 3192, 270], [1303, -659, 270],
    [-243, -1113, 358], [1758, 3879, 341], [2757, 1301, 180], [2676, 1303, 180]]) {
    assert.ok(share(at) > 0.4, `${share(at).toFixed(2)} of the meadow at ${at}`);
  }
  // Beans south of Shy Drive, ploughed for them in April (0332, 5661); a bank before the corn (4003).
  assert.equal(ctx.field(-2156, 1760), 'soybeans');
  assert.equal(ctx.field(-2400, 1840), 'soybeans');
  assert.equal(ctx.field(-2400, 1780), 'mown');
  assert.equal(ctx.field(-243, -1140), 'pasture');
  assert.equal(ctx.field(-150, -1140), 'mown'); // the corner at 4035
  assert.equal(ctx.rough(-788.5, -1124), false); // the verge of Liv 237, seeded grass behind it (5986)
  assert.equal(ctx.field(-243, -1158), 'corn');
  assert.equal(ctx.field(2757, 1290), 'pasture'); // the ditch north of Route V, cut hay behind it (0157)
  assert.equal(ctx.field(2757, 1260), 'mown');
  // A house with a surveyed yard fence has a low fringe standing within a hand of it.
  const yard = world.course.buildings.find(b => b.id === 553603176);
  const { path } = yard.fit.features.find(f => f.kind === 'board-fence');
  const grass = createTallGrass(world, ctx, { uVegSeason: { value: { x: 1.25 } } });
  const [ax, az] = path[0], [bx, bz] = path[1], length = Math.hypot(bx - ax, bz - az);
  grass.update((ax + bx) / 2, (az + bz) / 2, 2);
  const m = grass.mesh.instanceMatrix.array;
  let fringe = 0;
  for (let i = 0; i < grass.mesh.count; i++) {
    const x = m[i * 16 + 12] - ax, z = m[i * 16 + 14] - az, along = (x * (bx - ax) + z * (bz - az)) / length;
    if (along > 0 && along < length && Math.abs(x * (bz - az) - z * (bx - ax)) / length < 0.12) fringe++;
  }
  assert.ok(fringe > length, `${fringe} tufts along ${length.toFixed(1)} m`);
});

test('Route V separates the ditch and cut hay (0157) from two distinct south verges (0155)', () => {
  const ctx = groundContext(world);
  const check = (x, z, kind) => {
    const where = `at ${x}, ${z}`;
    assert.equal(ctx.field(x, z), kind, where);
    // The grid stops at the first hit. A second fill would paint over it in the cover atlas.
    const fills = landFields().filter(f => pointInPolygon(x, z, f.poly)).map(f => f.kind);
    assert.deepEqual(fills, kind ? [kind] : [], where);
    const plant = tallPlant(ctx, x, z, 0.5, 0.5, 0.05); // suppress unrelated wild meadow
    if (kind === 'pasture') {
      assert.equal(world.streetSurfaceAt(x, z), SURFACE.ROUGH, where);
      assert.ok(ctx.road(x, z).edge >= 1 && ctx.building(x, z) >= 12 && !ctx.mown(x, z), where);
      assert.ok(plant?.seeded, where);
    } else {
      assert.ok(!plant?.seeded, where);
      if (kind === 'mown' || ctx.road(x, z).edge <= 0) assert.equal(plant, null, where);
    }
  };

  // The ditch follows the road. The cut field starts immediately across its back edge.
  for (const [x, z] of [[2676, 1292], [2757, 1290], [2784, 1289]]) {
    check(x, z, 'pasture');
    check(x, z - 7, 'mown');
  }
  check(2757, 1260, 'mown');
  for (const [x, z] of [[2676, 1303], [2757, 1301]]) {
    assert.ok(ctx.road(x, z).edge <= 0, `Route V at ${x}, ${z}`);
    for (let dz = -7; dz <= 7; dz++) if (ctx.road(x, z + dz).edge <= 0) check(x, z + dz, null);
  }

  // The eastern bank leaves a narrow margin before the north-south rows of beans.
  check(2757, 1312, 'pasture');
  check(2757, 1329, 'pasture');
  check(2757, 1334, null);
  assert.ok(ctx.margin(2757, 1334) < 1.7);
  check(2757, 1342, 'soybeans');
  assert.equal(ctx.margin(2757, 1342), 3);
  // The western stand is separate and extends much farther south, into open ground.
  check(2724, 1330, null);
  check(2676, 1316, 'pasture');
  check(2676, 1378, 'pasture');
  check(2676, 1390, null);
  assert.equal(ctx.margin(2676, 1390), 3);
  // Beyond the 12 m reach of either end, the verges stop encouraging roadside growth.
  for (const [x, z] of [[2616, 1330], [2804, 1310]]) {
    check(x, z, null);
    assert.equal(ctx.rough(x, z), false, `rough beyond Route V verge at ${x}, ${z}`);
  }
});

test('the airfield is kept mown: no tall grass on its runways, beside its pavement or in front of its sign', () => {
  const ctx = groundContext(world), tall = [];
  const look = (what, x, z) => {
    if (world.streetSurfaceAt(x, z) !== SURFACE.ROUGH) return;
    for (const field of [0.3, 0.9]) if (tallPlant(ctx, x, z, 0.3, 0.5, field)) { tall.push(`${what} at ${x.toFixed(0)}, ${z.toFixed(0)}`); break; }
  };
  const main = runwayFrame(), turf = runwayFrame('2', '20', TURF);
  for (let s = -40; s <= main.length + 30; s += 12) for (const t of [-55, -40, -25, -13, 13, 25, 40, 60, 80]) look('main runway', ...main.at(s, t));
  for (let s = -10; s <= turf.length + 10; s += 12) for (const t of [-20, -10, 0, 10, 20]) look('grass runway', ...turf.at(s, t));
  // Between the main apron and the taxiway, round the hangars, the park by the terminal and the lawn of the entrance sign.
  for (const [x, z] of [[5220, 3386], [5240, 3400], [5210, 3360], [5110, 3240], [5130, 3350], [5040, 3460], [5230, 3590], [5210, 3600], [5270, 3630]]) look('grounds', x, z);
  assert.deepEqual(tall.slice(0, 5), [], `${tall.length} places`);
  for (const [x, z] of [[5230, 3590], [5210, 3600], [5270, 3630]]) assert.equal(ctx.field(x, z), 'mown', 'lawn, not corn, behind the entrance sign');
  // The land beyond is hay and stands tall, as in the aerial of August 2024.
  assert.ok(tallPlant(ctx, 5030, 2700, 0.3, 0.5, 0.9), 'hay between the runways');
});

test('a jump to the airfield: nothing is laid out in its own frame, and the mown ground stays mown in all that follow', t => {
  // A clock of its own, a millisecond on at every look: a busy machine could use up a frame's time before anything
  // was laid out. Now each frame lays out the same few chunks, and one without a new chunk means all of them are there.
  let clock = 0;
  t.mock.method(performance, 'now', () => ++clock);
  const ctx = groundContext(world), tall = createTallGrass(world, ctx, {});
  try {
    tall.update(148, 1500, 1.7);
    // The main runway, the grass runway, the apron and the entrance sign.
    for (const [x, z] of [runwayFrame().at(500, 20), runwayFrame('2', '20', TURF).at(300, 0), [5210, 3380], [5230, 3595]]) {
      const before = tall.stats().tallBuilt;
      tall.update(x, z, 1.7);
      assert.equal(tall.stats().tallBuilt, before);
      let last = before, frames = 0;
      do {
        last = tall.stats().tallBuilt;
        tall.update(x, z, 1.7);
        frames++;
        const at = tall.mesh.instanceMatrix.array;
        for (let k = 0; k < tall.mesh.count; k++) {
          const px = at[k * 16 + 12], pz = at[k * 16 + 14];
          assert.equal(ctx.managed(px, pz), false, `tall grass on mown ground at ${px.toFixed(0)}, ${pz.toFixed(0)}, frame ${frames}`);
        }
      } while (tall.stats().tallBuilt > last && frames < 500);
      assert.ok(last > before + 20, `${last - before} chunks in ${frames} frames`);
    }
  } finally { tall.dispose(); }
});
