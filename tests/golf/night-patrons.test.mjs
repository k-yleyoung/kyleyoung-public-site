import './three-register.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createNightPatrons } from '../../public/golf/js/night-patrons.js';

const FOOT_L = 14, FOOT_R = 15, PELVIS = 1, HEAD = 3;
const pos = (m) => new THREE.Vector3().setFromMatrixPosition(m);
const meshes = (g) => { const out = []; g.traverse((o) => { if (o.isMesh) out.push(o); }); return out; };

test('all themes build a batched, budgeted group', () => {
  for (const nightclub of ['rail', 'glow', 'gilt']) {
    const p = createNightPatrons({ nightclub });
    assert.equal(typeof p.update, 'function');
    const ms = meshes(p.group);
    assert.ok(ms.length > 0 && ms.length < 100, `draw calls ${ms.length}`);
    let tris = 0;
    for (const m of ms) {
      assert.ok(m.isInstancedMesh);
      const g = m.geometry, per = (g.index ? g.index.count : g.attributes.position.count) / 3;
      tris += per * (m.count ?? 1);
    }
    assert.ok(tris < 130000, `tris ${tris}`);
    assert.equal(p.group.userData.patrons.theme, nightclub);
  }
});

test('roster: adults only, expected roles, no performers', () => {
  const { characters } = createNightPatrons({ nightclub: 'rail' });
  const roles = characters.map((c) => c.role);
  assert.equal(roles.filter((r) => r === 'guest').length, 8);
  assert.equal(roles.filter((r) => r === 'dancer').length, 2);
  assert.equal(roles.filter((r) => r === 'dj').length, 1);
  assert.equal(roles.filter((r) => r === 'bartender').length, 1);
  assert.ok(!roles.includes('performer'));
  for (const c of characters) assert.ok(c.age >= 25 && c.age <= 55, `${c.name} ${c.age}`);
});

test('resources are fresh per room', () => {
  const a = createNightPatrons({ nightclub: 'glow' }), b = createNightPatrons({ nightclub: 'glow' });
  const ga = new Set(meshes(a.group).flatMap((m) => [m.geometry, m.material]));
  for (const m of meshes(b.group)) { assert.ok(!ga.has(m.geometry)); assert.ok(!ga.has(m.material)); }
});

test('animation is finite, deterministic, continuous and in the room', () => {
  const p = createNightPatrons({ nightclub: 'glow' }), q = createNightPatrons({ nightclub: 'glow' });
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  for (let i = 0; i < 160; i++) {
    const t = i * .173, beat = t * 122 / 60, tip = Math.max(0, 1 - (i % 40) / 20);
    p.update(t, beat, tip);
    for (const mesh of meshes(p.group)) {
      for (let k = 0; k < mesh.count; k++) {
        mesh.getMatrixAt(k, m);
        assert.ok(m.elements.every(Number.isFinite));
        v.setFromMatrixPosition(m);
        assert.ok(v.x > -9 && v.x < 9 && v.z > -11 && v.z < 11 && v.y > -.02 && v.y < 4.65, `${mesh.name} ${v.toArray()}`);
      }
    }
  }
  p.update(12.3, 25, .4); q.update(12.3, 25, .4);
  const ma = meshes(p.group), mb = meshes(q.group);
  ma.forEach((mesh, i) => assert.deepEqual(Array.from(mesh.instanceMatrix.array), Array.from(mb[i].instanceMatrix.array)));
  // Small time step -> small motion; dancers actually move across a beat.
  const dn = p.characters.find((c) => c.role === 'dancer');
  p.update(20, 40, 0); const h0 = pos(dn.world[HEAD]);
  p.update(20.004, 40.008, 0); const h1 = pos(dn.world[HEAD]);
  assert.ok(h0.distanceTo(h1) < .01);
  p.update(20.25, 40.5, 0); assert.ok(h0.distanceTo(pos(dn.world[HEAD])) > .01);
});

test('feet stay grounded and in place; dancers stay on their marks', () => {
  const p = createNightPatrons({ nightclub: 'rail' });
  for (let i = 0; i < 120; i++) {
    const t = i * .21;
    p.update(t, t * 102 / 60, i % 30 < 8 ? 1 : 0);
    for (const c of p.characters) {
      for (const f of [FOOT_L, FOOT_R]) {
        const a = pos(c.world[f]);
        assert.ok(Math.abs(a.y - c.ankle) < .03, `${c.name} ankle y ${a.y.toFixed(3)} vs ${c.ankle.toFixed(3)}`);
      }
      const pel = pos(c.world[PELVIS]);
      if (c.role === 'dancer') {
        assert.ok(Math.hypot(pel.x - c.home[0], pel.z - c.home[1]) < .12);
        assert.ok(Math.abs(c.home[0]) === 1.68 && c.home[1] === 3.45);
      }
      if (c.role === 'guest') {
        assert.ok(Math.abs(Math.abs(pel.x) - 8.24) < .01);
        assert.ok(pel.y > .5 && pel.y < .6, 'seated on cushion');
        const fx = pos(c.world[FOOT_L]).x;
        assert.ok(Math.abs(fx) < Math.abs(pel.x) && Math.abs(fx) > 6.95, 'feet toward centre, clear of table');
      }
    }
  }
});

test('works without a layout and clamps bad inputs', () => {
  const p = createNightPatrons();
  assert.equal(p.group.userData.patrons.theme, 'rail');
  p.update(NaN, undefined, 7);
  for (const mesh of meshes(p.group)) assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
});
