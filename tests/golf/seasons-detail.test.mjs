import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { seasonsLayout } from '../../public/golf/js/seasons-interior.js';
import { buildSeasons } from '../../public/golf/js/seasons-view.js';

const building = {
  id: 104326408, poly: [[257.36, 1922.07], [258.09, 1849.55], [290.67, 1849.89], [289.94, 1922.41]],
  kind: 'commercial', venue: 'event hall', venueKey: 'seasons', height: 9.3, ridge: 9.3, roof: 'flat',
  door: [256.84, 1896.5, 1.5708],
};
const layout = seasonsLayout(building, null);
const s = layout.seasons;
const group = buildSeasons(layout);
const mesh = name => group.getObjectByName(name);

test('photo nook glows blue/violet behind the portrait spot', () => {
  const lit = mesh('Seasons backlit niche, lamp shades and candles').geometry;
  const pos = lit.getAttribute('position'), col = lit.getAttribute('color');
  let violet = 0;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getX(i) < s.east - 0.05 || Math.abs(pos.getZ(i) - s.nook[1]) > 1.3) continue;
    if (col.getZ(i) > col.getX(i) + 0.08 && col.getZ(i) > col.getY(i) + 0.08) violet++;
  }
  assert.ok(violet >= 400, `violet backlight vertices ${violet}`);
  // Avatar spot (east - 1.38, -0.2) stays clear of solid furnishing above ankle height.
  const body = mesh('interior-lit').geometry.getAttribute('position');
  for (let i = 0; i < body.count; i++) {
    const near = Math.hypot(body.getX(i) - (s.east - 1.38), body.getZ(i) + 0.2) < 0.22;
    assert.ok(!(near && body.getY(i) > 0.05), 'portrait spot is unobstructed');
  }
});

test('contact shadows multiply above every rug layer without z-fighting', () => {
  const sh = mesh('Seasons contact shadows');
  assert.equal(sh.material.blending, THREE.MultiplyBlending);
  assert.equal(sh.material.depthWrite, false);
  const pos = sh.geometry.getAttribute('position'), col = sh.geometry.getAttribute('color');
  let minY = Infinity, maxY = -Infinity, dark = 0;
  for (let i = 0; i < pos.count; i++) {
    minY = Math.min(minY, pos.getY(i)); maxY = Math.max(maxY, pos.getY(i));
    if (col.getX(i) < 0.6) dark++;
  }
  assert.equal(minY, maxY);
  const body = mesh('interior-lit').geometry; body.computeBoundingBox();
  let rugTop = 0; const bp = body.getAttribute('position');
  for (let i = 0; i < bp.count; i++) if (bp.getY(i) < 0.04) rugTop = Math.max(rugTop, bp.getY(i));
  assert.ok(minY - rugTop >= 0.008, `shadow plane ${minY} vs rug top ${rugTop}`);
  assert.ok(dark > 100, 'fixtures cast soft dark cores');
});

test('art pass stays within draw and triangle budgets, no textures', () => {
  assert.ok(group.children.length <= 6);
  let tris = 0;
  group.traverse(o => {
    if (!o.geometry) return;
    tris += o.geometry.getAttribute('position').count / 3;
    assert.ok(!o.material.map, `${o.name} uses no image texture`);
    assert.ok([...o.geometry.getAttribute('color').array].every(Number.isFinite), o.name);
  });
  assert.ok(tris < 90000, `triangles ${tris}`);
});
