import './three-register.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildNightclub, NIGHTCLUB_POLES } from '../../public/golf/js/nightclub-view.js';

const meshesOf = (g) => { const out = []; g.traverse((o) => { if (o.isMesh) out.push(o); }); return out; };
const tris = (m) => (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;

for (const style of ['rail', 'glow', 'gilt']) {
  test(`${style}: builds a batched room with cutaway ceiling and update hook`, () => {
    const g = buildNightclub({ nightclub: style });
    assert.ok(g instanceof THREE.Group);
    assert.equal(typeof g.userData.updateNight, 'function');
    assert.equal(g.userData.theme, style);
    assert.equal(g.userData.bpm, style === 'rail' ? 102 : style === 'glow' ? 122 : 112);
    const ceiling = g.getObjectByName('Cutaway ceiling');
    assert.ok(ceiling && meshesOf(ceiling).length > 0, 'ceiling group with meshes');
    const meshes = meshesOf(g);
    assert.ok(meshes.length < 65, `draws ${meshes.length}`);
    const total = meshes.reduce((s, m) => s + tris(m), 0);
    assert.ok(total < 160000, `triangles ${total}`);
    let lights = 0; g.traverse((o) => { if (o.isLight) lights++; });
    assert.ok(lights <= 4, `lights ${lights}`);
  });

  test(`${style}: geometry stays inside the room shell and poles reach the ceiling`, () => {
    const g = buildNightclub({ nightclub: style });
    g.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const m of meshesOf(g)) {
      // Additive light volumes may intentionally clip into the floor/stage.
      if (m.name === 'Nightclub sweep beam' || m.name === 'Nightclub light volumes') continue;
      const b = new THREE.Box3().setFromObject(m);
      for (const v of [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z]) assert.ok(Number.isFinite(v), m.name);
      box.union(b);
    }
    assert.ok(box.min.x >= -9.05 && box.max.x <= 9.05, `x ${box.min.x}..${box.max.x}`);
    assert.ok(box.min.z >= -11.05 && box.max.z <= 11.05, `z ${box.min.z}..${box.max.z}`);
    assert.ok(box.min.y >= -0.01 && box.max.y <= 4.66, `y ${box.min.y}..${box.max.y}`);
    const brass = g.getObjectByName('Nightclub brass').geometry.attributes.position;
    for (const [x, z] of NIGHTCLUB_POLES) {
      let top = 0, bottom = 9;
      for (let i = 0; i < brass.count; i++) {
        if (Math.hypot(brass.getX(i) - x, brass.getZ(i) - z) < 0.03) { top = Math.max(top, brass.getY(i)); bottom = Math.min(bottom, brass.getY(i)); }
      }
      assert.ok(bottom <= 0.79 && top >= 4.6, `pole ${x},${z} spans ${bottom}..${top}`);
    }
  });

  test(`${style}: updateNight animates smoothly and is NaN-safe`, () => {
    const g = buildNightclub({ nightclub: style });
    const dyn = g.getObjectByName('Nightclub animated lights');
    const col = dyn.geometry.attributes.color.array;
    g.userData.updateNight(1, 1 * g.userData.bpm / 60, 0);
    const a = Float32Array.from(col);
    g.userData.updateNight(2.3, 2.3 * g.userData.bpm / 60, 1);
    let diff = 0; for (let i = 0; i < col.length; i++) diff += Math.abs(col[i] - a[i]);
    assert.ok(diff > 0.5, 'dynamic lights change over time');
    g.userData.updateNight(NaN, undefined, 'x');
    for (const v of col) assert.ok(Number.isFinite(v) && v >= 0);
    // No strobes: a 1/60 s step changes brightness only slightly.
    g.userData.updateNight(10, 10 * g.userData.bpm / 60, 0);
    const p = Float32Array.from(col);
    g.userData.updateNight(10 + 1 / 60, (10 + 1 / 60) * g.userData.bpm / 60, 0);
    let maxStep = 0; for (let i = 0; i < col.length; i++) maxStep = Math.max(maxStep, Math.abs(col[i] - p[i]));
    assert.ok(maxStep < 0.35, `max per-frame step ${maxStep}`);
  });
}

test('themes are distinct and builds share no GPU resources', () => {
  const r = buildNightclub({ nightclub: 'rail' }), g = buildNightclub({ nightclub: 'glow' }), gg = buildNightclub({ nightclub: 'gilt' }), r2 = buildNightclub({ nightclub: 'rail' });
  assert.notEqual(r.userData.clubName, g.userData.clubName);
  assert.notEqual(gg.userData.clubName, r.userData.clubName);
  assert.notEqual(gg.userData.clubName, g.userData.clubName);
  const tint = (grp) => { const c = grp.getObjectByName('Nightclub walls').geometry.attributes.color; return [c.getX(0), c.getY(0), c.getZ(0)]; };
  const [rr, , rb] = tint(r), [gr, , gb] = tint(g);
  assert.ok(rr > rb && gb > gr * 0.6, 'rail walls warm, glow walls cool');
  const geos = new Set(), mats = new Set();
  for (const m of [...meshesOf(r), ...meshesOf(g), ...meshesOf(gg)]) { geos.add(m.geometry); mats.add(m.material); }
  for (const m of meshesOf(r2)) { assert.ok(!geos.has(m.geometry)); assert.ok(!mats.has(m.material)); }
  // Mirrors disposeInterior: dispose everything without throwing.
  for (const grp of [r, g, gg, r2]) grp.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); o.userData.ownedTexture?.dispose(); });
});

test('defaults to rail for missing layout', () => {
  assert.equal(buildNightclub().userData.theme, 'rail');
  assert.equal(buildNightclub({ nightclub: 'glow' }).getObjectByName('Cutaway ceiling').name, 'Cutaway ceiling');
});
