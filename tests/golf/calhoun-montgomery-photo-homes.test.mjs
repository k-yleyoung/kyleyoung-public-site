import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { calhounMontgomeryPass, calhounMontgomeryPhotoFit, calhounMontgomeryIds } =
  await import('../../public/golf/js/calhoun-montgomery-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);

// Reapply to the live map's measured walls with this pass's photo layer removed
// (fit cleared and the 'seen' mark lifted); every other building stays as loaded.
const live = new Map(w.course.buildings.map(b => [b.id, b]));
const listed = new Set(calhounMontgomeryIds);
const strip = b => ({ ...b, fit: undefined, style: { ...b.style, source: undefined } });
const raw = new Map(w.course.buildings.map(b => [b.id, listed.has(b.id) ? strip(b) : b]));
const fitted = calhounMontgomeryIds.map(id => calhounMontgomeryPhotoFit(raw.get(id)));
const fit = id => fitted[calhounMontgomeryIds.indexOf(id)];
const kinds = (id, kind) => fit(id).fit.features.filter(f => f.kind === kind);

test('the pass fits only its listed houses and leaves everything else unchanged', () => {
  assert.ok(calhounMontgomeryIds.length >= 25);
  assert.equal(new Set(calhounMontgomeryIds).size, calhounMontgomeryIds.length);
  assert.equal(calhounMontgomeryPass.fit, calhounMontgomeryPhotoFit);
  for (const id of calhounMontgomeryIds) {
    assert.ok(raw.has(id), String(id));
    assert.equal(raw.get(id).kind, 'house', String(id));
  }
  let others = 0;
  for (const b of raw.values()) {
    if (listed.has(b.id)) continue;
    assert.equal(calhounMontgomeryPass.fit(b, w.course), b);
    others++;
  }
  assert.ok(others > 1000);
  // A listed id that is not a house, or that another pass already fitted, is left alone.
  const garage = { ...raw.get(calhounMontgomeryIds[0]), kind: 'garage' };
  assert.equal(calhounMontgomeryPass.fit(garage), garage);
  const seen = { ...raw.get(calhounMontgomeryIds[0]), style: { ...raw.get(calhounMontgomeryIds[0]).style, source: 'seen' } };
  assert.equal(calhounMontgomeryPass.fit(seen), seen);
  assert.equal(calhounMontgomeryPass.fit(undefined), undefined);
  assert.deepEqual(calhounMontgomeryPass.fit({ id: 1, kind: 'house' }), { id: 1, kind: 'house' });
});

test('every fit keeps the measured outline, roof parts and front, and sits inside the camera guard', () => {
  for (const [i, b] of fitted.entries()) {
    const src = raw.get(calhounMontgomeryIds[i]);
    assert.notEqual(b, src, String(b.id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.ok(typeof street === 'string' && street.length > 3);
    assert.ok(views.length > 0 && views.every(Number.isInteger), String(b.id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(b.id));
    assert.equal(b.poly, src.poly);
    assert.equal(b.roofParts, src.roofParts);
    assert.equal(b.front, src.front);
    assert.equal(b.style.source, 'seen');
    assert.ok(b.style.wallColour && b.style.roofColour, String(b.id));
    assert.equal(b.fit.openings, 'full');
    assert.ok(b.fit.features.some(f => f.kind === 'window'), String(b.id));
  }
});

test('the fits are idempotent', () => {
  for (const b of fitted) {
    assert.equal(calhounMontgomeryPhotoFit(b), b);
    assert.equal(calhounMontgomeryPass.fit(b, w.course), b);
  }
});

test('the fitted houses are present in the live city world', () => {
  for (const b of fitted) {
    const now = live.get(b.id);
    assert.ok(now, String(b.id));
    assert.equal(now.style.source, 'seen', String(b.id));
    assert.deepEqual(now.fit.streetReference, b.fit.streetReference, String(b.id));
    assert.equal(now.style.wallColour, b.style.wallColour, String(b.id));
  }
});

test('photo details: replaced roofs, dormers, chimneys, garages and porches', () => {
  // Roofs the photos contradict are replaced; the rest keep their measured parts.
  for (const id of [404797611, 221374907, 168723810, 74339259, 841527944, 614297, 2291427727, 2269649895])
    assert.ok(fit(id).fit.parts.length >= 1 && fit(id).fit.parts.every(p => p.continuous), String(id));
  assert.equal(fit(221374907).fit.parts[0].type, 'hip');
  assert.equal(fit(168723810).fit.parts[0].ridgeDir, 3.129);
  for (const id of [221374907, 404797611, 74339259, 841527944]) assert.equal(kinds(id, 'dormer').length, 1, String(id));
  // 404797611: photo 2569 shows a full cross gable over the long side porch, the highest of its roofs; 2716 and 2722 show
  // a gabled dormer with a pair of windows over the front porch.
  const cross = fit(404797611).fit.parts;
  const [dormer] = kinds(404797611, 'dormer');
  assert.ok(dormer.face === 'front' && dormer.style === 'gable' && dormer.windowPanes[0] === 2);
  const front = kind => kinds(404797611, kind).filter(f => (f.face ?? 'front') === 'front').map(f => f.u);
  assert.ok(Math.min(...front('window')) < front('door')[0], 'under the porch the window is left of the door');
  assert.equal(cross.length, 4);
  assert.ok(cross[1].type === 'gable' && cross.every((p, i) => i === 1 || p.ridge < cross[1].ridge - .5));
  assert.ok(kinds(404797611, 'porch').some(p => p.face === 'right' && p.u0 === 0 && p.u1 === .75));
  assert.equal(kinds(225482298, 'dormer').length, 2);
  for (const id of [593591317, 168723810, 409891570, 74339259, 221374907, 505626483]) assert.equal(kinds(id, 'chimney').length, 1, String(id));
  for (const id of [225482298, 577651107, 666705107]) assert.equal(kinds(id, 'garage-door').length, 1, String(id));
  for (const id of [841527944, 614297, 557707799, 664685552]) assert.equal(fit(id).style.roofMaterial, 'metal', String(id));
  assert.equal(fit(225482298).style.wall, 'wood');
  assert.equal(fit(664685552).style.wall, 'metal');
  assert.ok(kinds(168723810, 'porch')[0].postBase);
  assert.ok(kinds(1021383294, 'porch')[0].ramp);
  assert.equal(kinds(421772027, 'awning').length, 1);
});

test('meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  for (const b of fitted) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], `${b.id} ${lod}`);
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), `${b.id} ${key}`);
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
      assert.ok(mesh.mat.every(m => m !== undefined), String(b.id));
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), `${b.id} ${lod} ${built.triangles}`);
    }
  }
});
