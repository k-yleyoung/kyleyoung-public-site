import test from 'node:test';
import assert from 'node:assert/strict';
import './three-register.mjs';
import { buildCalhounTower, CALHOUN_TOWER, legPoint } from '../../public/golf/js/calhoun-tower.js';

const world = { heightAt: (x, z) => 237.4 + 0.02 * Math.sin(x + z) };
const [CX, CZ] = CALHOUN_TOWER.center;

function meshes(group) {
  const out = [];
  group.traverse((o) => { if (o.isMesh) out.push(o); });
  return out;
}

test('tower is a compact, low draw-count group', () => {
  const group = buildCalhounTower(world);
  const list = meshes(group);
  assert.ok(list.length >= 1 && list.length < 8, `draw calls ${list.length}`);
  for (const m of list) {
    const p = m.geometry.attributes.position;
    assert.ok(p.count > 0 && p.count % 3 === 0);
    assert.equal(m.geometry.attributes.tint.count, p.count);
    for (const v of p.array) assert.ok(Number.isFinite(v));
  }
});

test('geometry fits the surveyed footprint, height and terrain', () => {
  const group = buildCalhounTower(world);
  let maxR = 0, maxY = -Infinity, minY = Infinity;
  for (const m of meshes(group)) {
    const a = m.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      maxR = Math.max(maxR, Math.hypot(a[i] - CX, a[i + 2] - CZ));
      maxY = Math.max(maxY, a[i + 1]);
      minY = Math.min(minY, a[i + 1]);
    }
  }
  assert.ok(maxR <= 9.5, `radius ${maxR}`);
  assert.ok(Math.abs(maxY - 285.8) < 0.05, `top ${maxY}`);
  assert.ok(minY <= 237.4, `feet ${minY} reach ground`);
});

test('legs taper from ~8.55 m at grade to ~5.9 m under the tank', () => {
  for (let k = 0; k < CALHOUN_TOWER.legCount; k++) {
    const base = legPoint(k, 0), top = legPoint(k, CALHOUN_TOWER.legTop);
    assert.ok(Math.abs(Math.hypot(base[0] - CX, base[2] - CZ) - 8.55) < 1e-6);
    assert.ok(Math.abs(Math.hypot(top[0] - CX, top[2] - CZ) - 5.9) < 1e-6);
  }
});

test('CHILLICOTHE reads left-to-right and upright on both faces', () => {
  const letters = buildCalhounTower(world).userData.letters;
  const [fx, fz] = CALHOUN_TOWER.textFacing;
  const fl = Math.hypot(fx, fz);
  for (const side of [0, 1]) {
    const row = letters.filter((l) => l.side === side).sort((a, b) => a.index - b.index);
    assert.equal(row.map((l) => l.ch).join(''), 'CHILLICOTHE');
    const mid = row[5];
    const n = [mid.normal[0], mid.normal[2]];
    const sign = side === 0 ? 1 : -1;
    assert.ok((n[0] * fx + n[1] * fz) / fl * sign > 0.99, 'centered on the requested face');
    // Viewer's right when looking at the outward normal is (nz, -nx).
    const right = [n[1], -n[0]];
    for (let i = 1; i < row.length; i++) {
      const a = row[i - 1].position, b = row[i].position;
      const d = (b[0] - a[0]) * right[0] + (b[2] - a[2]) * right[1];
      assert.ok(d > 0, `letter ${i} on side ${side} advances to the viewer's right`);
      assert.ok(Math.abs(b[1] - a[1]) < 1e-6, 'single baseline');
    }
    assert.ok(row.every((l) => l.position[1] - CALHOUN_TOWER.datum > CALHOUN_TOWER.shellBottom
      && l.position[1] - CALHOUN_TOWER.datum < CALHOUN_TOWER.shellTop));
  }
  // The two inscriptions must not overlap around the shell.
  const angle = (l) => Math.atan2(l.position[2] - CZ, l.position[0] - CX);
  const front = letters.filter((l) => l.side === 0).map(angle);
  const back = letters.filter((l) => l.side === 1).map(angle);
  for (const a of front) for (const b of back) {
    const diff = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    assert.ok(diff > 0.3, 'faces are separated');
  }
});

test('works without heightAt or lighting', () => {
  const group = buildCalhounTower({});
  assert.equal(group.name, 'calhoun-tower');
  assert.ok(meshes(group).every((m) => m.material.uniforms.uFog.value));
});
