import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer, MAT } = await import('../../public/golf/js/houses.js');
const {
  corridorPhotoFit, corridorPhotoIds, corridorFrontsPass, finishCorridorFronts,
  CORRIDOR_TREE_EXCLUSIONS, CORRIDOR_PAVEMENT,
} = await import('../../public/golf/js/corridor-photo-fronts.js');
const { streetFitReach } = await import('../../public/golf/js/neighborhood-photo-fits.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);

const allowed = [917774644, 277890408, 82694412, 953610057, 840005546, 553133720, 680973619, 121910722,
  666868894, 264701126, 515083311, 214225917, 529816449, 402009066,
  // Second round: Ryan Lane, the South Jameson/Waples shops and North Locust.
  702570775, 286015027, 563552874, 599307525, 880051900, 708492164, 465785066, 751337852, 780767946,
  8909734, 19943536, 682162580, 369819679, 326133945, 216204258, 994151741, 206093483, 357559889, 694505938,
  // Third round: big-lot commercial.
  46801552, 613099366, 234482600];
const live = new Map(w.course.buildings.map(b => [b.id, b]));
// The live map with this pass's own fields removed.
const strip = (b) => ({ ...b, industrialSite: undefined, style: { ...b.style, source: undefined },
  fit: { ...b.fit, streetReference: undefined } });
const raw = new Map(corridorPhotoIds.map(id => [id, strip(live.get(id))]));
const fitted = corridorPhotoIds.map(id => corridorPhotoFit(raw.get(id)));

test('corridor fits only listed ids, inside the camera guard, keeping measured data', () => {
  assert.equal(corridorPhotoIds.length, allowed.length);
  assert.equal(new Set(corridorPhotoIds).size, corridorPhotoIds.length);
  for (const [i, b] of fitted.entries()) {
    const src = raw.get(corridorPhotoIds[i]);
    assert.ok(allowed.includes(b.id), String(b.id));
    assert.notEqual(b, src, String(b.id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.ok(typeof street === 'string' && street.length > 0);
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(b.id));
    // 39 m, or an opt-in reach of at most 75 m for big-lot commercial,
    // industrial, civic, church and school buildings.
    const reach = streetFitReach(src, b.fit.streetReference);
    if (reach > 39) assert.ok(['commercial', 'industrial', 'civic', 'church', 'school'].includes(src.kind) && reach <= 75, String(b.id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < reach), String(b.id));
    for (const key of ['poly', 'roofParts', 'front', 'door', 'venue', 'kind', 'name', 'height', 'ridge'])
      assert.equal(b[key], src[key], b.id + ' ' + key);
    assert.equal(b.style.source, 'seen');
    assert.equal(b.industrialSite.district, 'street-view');
    assert.equal(b.workshop, undefined, 'workshop model replaced ' + b.id);
    assert.equal(corridorPhotoFit(b), b, 'idempotent ' + b.id);
    assert.equal(corridorFrontsPass.fit(b), b);
  }
  // Every other building passes through untouched.
  for (const b of w.course.buildings) if (!allowed.includes(b.id)) assert.equal(corridorPhotoFit(b), b);
  assert.equal(corridorPhotoFit({ id: 1, kind: 'house' }).id, 1);
  // Camera guard: the same building moved away keeps its old drawing.
  const src = raw.get(917774644);
  const moved = { ...src, poly: src.poly.map(([x, z]) => [x + 500, z]) };
  assert.equal(corridorPhotoFit(moved), moved);
  // An existing site renderer or earlier photo fit wins.
  const owned = { ...src, industrialSite: { district: 'harvester' } };
  assert.equal(corridorPhotoFit(owned), owned);
  const seen = { ...src, style: { ...src.style, source: 'seen' } };
  assert.equal(corridorPhotoFit(seen), seen);
});

test('the live world carries the corridor fits', () => {
  for (const id of allowed) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.industrialSite?.district, 'street-view', String(id));
    assert.equal(b.style.source, 'seen');
    assert.ok(b.fit.streetReference.views.length > 0);
  }
  for (const row of CORRIDOR_TREE_EXCLUSIONS)
    assert.ok(w.course.photoTreeExclusions.some(r => r.every((v, i) => v === row[i])), row.join(','));
  const pavement = w.course.features.surveyedPavement ?? [];
  // A street that lies wider than the survey had it cuts a lot at its edge: the corners away from the street stay.
  for (const row of CORRIDOR_PAVEMENT) assert.ok(pavement.some(r => r.material === row.material && r.colour === row.colour
    && row.poly.filter(p => r.poly.some(q => q[0] === p[0] && q[1] === p[1])).length >= row.poly.length / 2), JSON.stringify(row.poly));
  // No excluded crown survives in the vegetation.
  const t = w.trees;
  for (const [x, z, h, r] of CORRIDOR_TREE_EXCLUSIONS) {
    for (let i = 0; i < t.length; i += 5)
      assert.ok(!(t[i] === x && t[i + 1] === z && Math.abs(t[i + 2] - h) < 0.05 && Math.abs(t[i + 3] - r) < 0.05), x + ',' + z);
  }
});

test('finish adds the tree exclusions and yards once', () => {
  const course = { buildings: [fitted[0]], features: {} };
  finishCorridorFronts(course);
  finishCorridorFronts(course);
  assert.equal(course.photoTreeExclusions.length, CORRIDOR_TREE_EXCLUSIONS.length);
  assert.equal(course.features.surveyedPavement.length, CORRIDOR_PAVEMENT.length);
  for (const row of course.features.surveyedPavement) {
    // 'paint' is a solid painted area (the blue accessible bays) under the stall lines.
    assert.ok(['gravel', 'concrete', 'asphalt', 'kerb', 'paint', 'stall-paint'].includes(row.material), row.material);
    assert.ok(row.poly.length >= 3 && row.poly.flat().every(Number.isFinite));
  }
  const empty = { buildings: [], features: {} };
  finishCorridorFronts(empty);
  assert.equal(empty.photoTreeExclusions, undefined);
});

test('site data is well formed: finite faces, known materials, four-corner labels', () => {
  for (const b of fitted) {
    const site = b.industrialSite;
    assert.ok(site.floorAt.every(Number.isFinite) && Number.isFinite(site.step ?? 0));
    assert.ok(site.groups.length > 0);
    let near = 0, far = 0;
    for (const g of site.groups) {
      if (g.near) near++;
      if (g.far) far++;
      for (const [pts, colour, mat] of g.faces) {
        assert.ok(pts.length >= 3 && pts.every(p => p.length === 3 && p.every(Number.isFinite)), String(b.id));
        assert.ok(Array.isArray(colour) || /^#[0-9a-f]{6}$/i.test(colour), b.id + ' ' + colour);
        assert.ok(mat in MAT, b.id + ' ' + mat);
      }
      for (const l of g.labels ?? []) {
        assert.ok(l.text && l.ink);
        assert.equal(l.corners.length, 4);
        assert.ok(l.corners.flat().every(Number.isFinite));
      }
    }
    assert.ok(near > 0 && far > 0, 'near and far groups ' + b.id);
  }
});

test('corridor meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  for (const b of fitted) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings ?? [], [], String(b.id));
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), b.id + ' ' + key);
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
      assert.ok(mesh.mat.every(m => m !== undefined), String(b.id));
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), b.id + ' ' + lod + ' ' + built.triangles);
    }
  }
});
