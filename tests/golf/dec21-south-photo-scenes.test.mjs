import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const {
  dec21SouthPass, dec21SouthIds, DEC21_SOUTH_SITES, DEC21_SOUTH_GONE, DEC21_SOUTH_ADDED, DEC21_SOUTH_TREE_RETURNS, DEC21_SOUTH_LOTS,
} = await import('../../public/golf/js/dec21-south-photo-scenes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);
const live = new Map(w.course.buildings.map(b => [b.id, b]));

// Kinds as mapped before this pass re-kinds the sites. Botts & Tye and the Birch
// Drive shop reach it as south-workshops' inferred roll-up shops.
const MAPPED = {
  1027039046: 'house', 606867081: 'house', 1063050483: 'house', 591237501: 'house', 618715458: 'commercial',
  385668987: 'house', 525247376: 'house', 144788504: 'house', 748493050: 'house', 249172246: 'house',
  878826963: 'industrial', 2463374475: 'industrial',
};
const WORKSHOPS = new Set([878826963, 2463374475]);
const unfitted = id => {
  const { industrialSite, ...b } = live.get(id);
  return { ...b, kind: MAPPED[id] ?? b.kind, fit: undefined, style: { ...b.style, source: undefined },
    ...(WORKSHOPS.has(id) ? { workshop: { ref: null, model: 'shop', baySide: null } } : {}) };
};
const raw = new Map(dec21SouthIds.map(id => [id, unfitted(id)]));
const fitted = dec21SouthIds.map(id => dec21SouthPass.fit(raw.get(id)));
const byId = id => fitted[dec21SouthIds.indexOf(id)];
const added = DEC21_SOUTH_ADDED.map(id => live.get(id));
const centre = poly => poly.reduce(([x, z], [a, c]) => [x + a / poly.length, z + c / poly.length], [0, 0]);
const outlineDistance = (poly, [x, z]) => Math.min(...poly.map(([a, c], i) => {
  const [b, d] = poly[(i + 1) % poly.length], dx = b - a, dz = d - c, l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((x - a) * dx + (z - c) * dz) / l2)) : 0;
  return Math.hypot(a + t * dx - x, c + t * dz - z);
}));

test('the south round-three pass fits only its listed ids', () => {
  assert.ok(dec21SouthIds.length >= 10, String(dec21SouthIds.length));
  assert.equal(new Set(dec21SouthIds).size, dec21SouthIds.length);
  let untouched = 0;
  for (const b of w.course.buildings) {
    if (dec21SouthIds.includes(b.id)) continue;
    const { industrialSite, ...rest } = b;
    const open = { ...rest, fit: undefined, style: { ...b.style, source: undefined } };
    assert.equal(dec21SouthPass.fit(open), open, String(b.id));
    untouched++;
  }
  assert.ok(untouched > 1000);
  for (const id of dec21SouthIds) {
    const stranger = { ...raw.get(id), id: id + 1 };
    if (!dec21SouthIds.includes(stranger.id)) assert.equal(dec21SouthPass.fit(stranger), stranger);
  }
  assert.equal(dec21SouthPass.fit({ id: 1, kind: 'house' }).id, 1);
  assert.equal(dec21SouthPass.fit(null), null);
});

test('each site is photo-referenced, guarded, keeps the measured outline and is idempotent', () => {
  for (const [i, b] of fitted.entries()) {
    const id = dec21SouthIds[i];
    const src = raw.get(id);
    assert.notEqual(b, src, String(id));
    const { street, camera, views, maxDistance } = b.fit.streetReference;
    assert.match(street, /(Street|Highway 36|Drive)$/, String(id));
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(id));
    if (maxDistance !== undefined) assert.ok(['commercial', 'industrial'].includes(b.kind) && maxDistance <= 75, String(id));
    // Every site but the two pinned grain-elevator parts is within reach of its principal pano.
    if (![1027039046, 606867081].includes(id)) assert.ok(outlineDistance(src.poly, camera) < (maxDistance ?? 39), String(id));
    assert.equal(b.poly, src.poly, String(id));
    assert.equal(b.roofParts, src.roofParts, String(id));
    assert.equal(b.front, src.front, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.equal('workshop' in b, false, String(id));
    assert.equal(b.industrialSite.district, 'street-view', String(id));
    assert.ok(b.industrialSite.groups.length > 0, String(id));
    assert.ok(b.ridge >= b.height, String(id));
    assert.equal(dec21SouthPass.fit(b), b, 'idempotent ' + id);
    const other = { ...src, fit: { streetReference: { street: 'Other', camera, views: [1] } } };
    assert.equal(dec21SouthPass.fit(other), other, String(id));
    // Moved off its measured site, nothing is fitted.
    const moved = { ...src, poly: src.poly.map(([a, c]) => [a + 3, c]) };
    assert.equal(dec21SouthPass.fit(moved), moved, String(id));
  }
  assert.ok(DEC21_SOUTH_SITES.every(id => dec21SouthIds.includes(id)));
});

test('grain bins, shops and stores mapped as houses are re-kinded', () => {
  for (const id of [1027039046, 606867081, 1063050483, 385668987, 748493050, 249172246, 2463374475]) assert.equal(byId(id).kind, 'industrial', String(id));
  for (const id of [591237501, 618715458, 525247376, 144788504, 878826963]) assert.equal(byId(id).kind, 'commercial', String(id));
  // The two south-workshops shops leave the inferred roll-up model.
  for (const id of WORKSHOPS) assert.ok(raw.get(id).workshop && !('workshop' in byId(id)) && !('workshop' in live.get(id)), String(id));
});

test('the street hook really reaches every listed building in the live world', () => {
  for (const id of dec21SouthIds) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, byId(id).fit.streetReference, String(id));
    assert.equal(b.kind, byId(id).kind, String(id));
    assert.equal(b.industrialSite.model, 'dec21-south-' + id);
  }
});

test('demolished buildings are removed once and their lots vacated; missing buildings are added once', () => {
  for (const id of DEC21_SOUTH_GONE) {
    assert.equal(live.has(id), false, String(id));
    assert.equal(w.course.vacatedLots.filter(l => l.id === id).length, 1, String(id));
  }
  assert.ok(DEC21_SOUTH_ADDED.length >= 4);
  for (const b of added) {
    assert.ok(b, 'added building present');
    assert.equal(w.course.buildings.filter(x => x.id === b.id).length, 1, String(b.id));
    assert.ok(b.id < 0 && b.poly.length >= 4, String(b.id));
    assert.equal(b.style.source, 'seen', String(b.id));
    assert.ok(b.fit.streetReference.views.length > 0, String(b.id));
    assert.equal(b.industrialSite.district, 'street-view', String(b.id));
  }
  // Guarded by outline centre: a building with a listed id elsewhere stays.
  const gone = DEC21_SOUTH_GONE[0];
  const elsewhere = { id: gone, kind: 'house', poly: [[0, 0], [10, 0], [10, 10], [0, 10]] };
  const course = { buildings: [elsewhere] };
  dec21SouthPass.finish(course);
  assert.ok(course.buildings.includes(elsewhere));
  assert.equal(course.vacatedLots, undefined);
  const count = course.buildings.length;
  dec21SouthPass.finish(course);
  assert.equal(course.buildings.length, count);
  assert.equal(course.buildings.length, 1 + DEC21_SOUTH_ADDED.length);
});

test('the photographed tree returns are dropped once, only while their building is fitted', () => {
  assert.ok(DEC21_SOUTH_TREE_RETURNS.length >= 30);
  for (const row of DEC21_SOUTH_TREE_RETURNS)
    assert.equal(w.course.photoTreeExclusions.filter(r => r.every((v, i) => v === row[i])).length, 1, row.join(','));
  const t = w.trees;
  for (const [x, z, h, r] of DEC21_SOUTH_TREE_RETURNS) {
    for (let i = 0; i < t.length; i += 5)
      assert.ok(!(t[i] === x && t[i + 1] === z && Math.abs(t[i + 2] - h) < 0.05 && Math.abs(t[i + 3] - r) < 0.05), x + ',' + z);
  }
  const course = { buildings: [byId(1063050483)] };
  dec21SouthPass.finish(course);
  const once = course.photoTreeExclusions.length;
  dec21SouthPass.finish(course);
  assert.equal(course.photoTreeExclusions.length, once);
  assert.ok(once >= 4 + 8, String(once));
  const empty = { buildings: [raw.get(1063050483)] };
  dec21SouthPass.finish(empty);
  assert.ok(!empty.photoTreeExclusions.some(r => r[0] === 513.5 && r[1] === 3499.5));
});

test('real business signs are lettered in code; no house numbers', () => {
  const labels = b => b.industrialSite.groups.flatMap(g => g.labels ?? []).map(l => l.text);
  const all = [...fitted, ...added].flatMap(labels);
  for (const name of ['CHILLICOTHE', 'EAGLE', 'CENEX', 'STATE', 'FOSTER', 'STOW-AWAY', '7th Heaven', 'HEATING', 'LENNOX']) assert.ok(all.includes(name), name);
  for (const text of all) assert.doesNotMatch(text, /^\d+$/, text);
});

test('fitted and added meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  for (const b of [...fitted, ...added]) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], b.id + ' ' + lod);
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), String(b.id));
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
      assert.ok(mesh.mat.every(m => m !== undefined), String(b.id));
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), b.id + ' ' + lod + ' ' + built.triangles);
      // Geometry stays near its own lot (the farthest is the hospital's monument sign by the drive).
      const [x0, , z0, x1, , z1] = built.bounds, xs = b.poly.map(p => p[0]), zs = b.poly.map(p => p[1]);
      const reach = Math.max(Math.min(...xs) - x0, x1 - Math.max(...xs), Math.min(...zs) - z0, z1 - Math.max(...zs));
      assert.ok(reach < 36, b.id + ' reaches ' + reach.toFixed(1));
    }
  }
  const [cx, cz] = centre(live.get(-2112004).poly);
  assert.ok(Math.abs(cx - 78.9) < 0.5 && Math.abs(cz - 2218.55) < 0.5);
});

test('paved lots and yards join the street mesh once, clear of roads, walls and trees', () => {
  const inside = (x, z, poly) => { let o = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) o = !o; } return o; };
  const onLot = (x, z, r) => inside(x, z, r.poly) && !(r.holes ?? []).some(h => inside(x, z, h));
  const seg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz); };
  const rows = w.course.features.surveyedPavement.filter(r => r.source === 'dec21-south-photo-scenes');
  assert.equal(rows.length, DEC21_SOUTH_LOTS.length);
  const hospital = rows.find(r => r.site === 591237501);
  const wall = Math.max(...live.get(823002618).poly.map(p => p[1]));
  for (const x of [528.5, 538.15, 547.8]) {
    assert.ok(onLot(x, wall + .01, hospital), 'gap at ' + x);
    assert.ok(!onLot(x, wall - .01, hospital), 'paving under shed at ' + x);
  }
  for (const r of rows) {
    assert.ok(dec21SouthIds.includes(r.site) || DEC21_SOUTH_ADDED.includes(r.site), String(r.site));
    assert.ok(['concrete', 'gravel'].includes(r.material) && r.driveable === true, String(r.site));
    assert.ok([r.poly, ...(r.holes ?? [])].every(ring => ring.length >= 3 && ring.flat().every(Number.isFinite)), String(r.site));
    const xs = r.poly.map(p => p[0]), zs = r.poly.map(p => p[1]);
    const box = [Math.min(...xs) - 30, Math.max(...xs) + 30, Math.min(...zs) - 30, Math.max(...zs) + 30];
    const near = poly => poly.some(([x, z]) => x > box[0] && x < box[1] && z > box[2] && z < box[3]);
    // Half a metre off every mapped road ribbon (the boundary is nearest any road outside it).
    const edge = r.poly.flatMap((a, i) => { const b = r.poly[(i + 1) % r.poly.length]; return Array.from({ length: 21 }, (_, k) => [a[0] + (b[0] - a[0]) * k / 20, a[1] + (b[1] - a[1]) * k / 20]); });
    for (const road of w.course.roads.filter(road => road.pts?.length > 1 && near(road.pts)))
      for (let i = 1; i < road.pts.length; i++) for (const p of edge)
        assert.ok(seg(p, road.pts[i - 1], road.pts[i]) - (road.width ?? 5) / 2 >= 0.5, r.site + ' near ' + road.name);
    // No closed footprint lies on the paving; the bank's open drive-through lanes are the one exception.
    for (const b of w.course.buildings.filter(b => Array.isArray(b.poly) && near(b.poly) && !['carport', 'pavilion'].includes(b.kind))) {
      const bx = b.poly.map(p => p[0]), bz = b.poly.map(p => p[1]);
      let on = 0;
      for (let x = Math.min(...bx) + 0.3; x < Math.max(...bx); x += 0.6) for (let z = Math.min(...bz) + 0.3; z < Math.max(...bz); z += 0.6)
        if (inside(x, z, b.poly) && !b.poly.some((a, i) => seg([x, z], a, b.poly[(i + 1) % b.poly.length]) < 0.15) && onLot(x, z, r)) on++;
      if (b.id === 525247376) assert.ok(!onLot(250, 3449, r) && (r.poly.length !== 8 || onLot(251, 3434, r)), 'bank lanes');
      else assert.equal(on, 0, r.site + ' over ' + b.id);
    }
    // No other surveyed pavement under it, and no tree standing on it.
    for (const o of w.course.features.surveyedPavement.filter(o => o.source !== 'dec21-south-photo-scenes' && near(o.poly)))
      assert.ok(!edge.some(p => onLot(p[0], p[1], o)) && !o.poly.some(p => onLot(p[0], p[1], r)), r.site + ' overlaps ' + (o.source ?? o.material));
    for (let i = 0; i < w.trees.length; i += 5) assert.ok(!onLot(w.trees[i], w.trees[i + 1], r), r.site + ' tree ' + w.trees[i] + ',' + w.trees[i + 1]);
  }
  // Added once, and only for fitted scenes (finish also adds the missing buildings, so their lots come too).
  const course = { buildings: [byId(618715458)], features: {} };
  dec21SouthPass.finish(course);
  const lots = course.features.surveyedPavement.filter(r => r.source === 'dec21-south-photo-scenes');
  const present = new Set([618715458, ...DEC21_SOUTH_ADDED]);
  assert.deepEqual(lots.map(r => r.site), DEC21_SOUTH_LOTS.filter(l => present.has(l.site)).map(l => l.site));
  assert.ok(lots.some(r => r.site === 618715458) && !lots.some(r => r.site === 591237501));
  dec21SouthPass.finish(course);
  assert.equal(course.features.surveyedPavement.length, lots.length);
  const bare = { buildings: [raw.get(618715458)], features: {} };
  dec21SouthPass.finish(bare);
  assert.ok(!bare.features.surveyedPavement.some(r => r.site === 618715458));
});
