import assert from 'node:assert/strict';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { TireTrails, TIRE_TRAIL_SECONDS } from '../../public/golf/js/tire-trails.js';

const kind = { car: { wheels: [{ x: -0.8, z: 1.4, w: 0.2 }, { x: 0.8, z: 1.4, w: 0.2 }] } };
const base = { kind: 'car', id: 'a', x: 0, y: 235, z: 0, heading: 0, speed: 13, rearLock: 0.65, slip: 0.2 };

test('tire trails follow wheel placement and shade paved tracks within a fixed vertex budget', () => {
  const world = { surfaceAt: (x) => x < 0 ? SURFACE.ROAD : SURFACE.ROUGH, heightAt: (x, z, grade) => grade + z / 100 };
  const trail = new TireTrails(world, kind, 3);
  try {
    for (let i = 0; i < 9; i++) trail.observe({ ...base, z: i / 2 }, i * 0.035);
    trail.update(0.35);
    assert.equal(trail.used, 3);
    assert.equal(trail.mesh.geometry.drawRange.count, 36);
    assert.equal(trail.mesh.visible, true);
    const p = trail.positions;
    const mark = trail.marks;
    assert.ok(p.getX(0) < -0.7 && p.getX(0) > -1);
    assert.ok(Math.abs(p.getY(0) - (235 + p.getZ(0) / 100 + 0.082)) < 0.0001);
    assert.ok(mark.getZ(0) > 0);
    assert.equal(mark.getZ(6), 0, 'the wheel on grass does not leave rubber');
    trail.update(TIRE_TRAIL_SECONDS + 1);
    assert.equal(trail.mesh.visible, false);
    assert.equal(trail.mesh.geometry.drawRange.count, 0);
  } finally {
    trail.mesh.geometry.dispose();
    trail.mesh.material.dispose();
  }
});

test('a teleport, different car or ordinary corner cannot connect to an earlier skid', () => {
  const trail = new TireTrails({ surfaceAt: () => SURFACE.ROAD, heightAt: () => 235 }, kind);
  try {
    trail.observe(base, 0);
    trail.observe({ ...base, z: 70 }, 0.05);
    trail.observe({ ...base, id: 'b', z: 70.5 }, 0.10);
    trail.observe({ ...base, id: 'b', z: 71, slip: 0.04, rearLock: 0 }, 0.15);
    assert.equal(trail.used, 0);
    trail.observe({ ...base, id: 'b', z: 71.5 }, 0.20);
    trail.observe({ ...base, id: 'b', z: 72 }, 0.25);
    assert.equal(trail.used, 1);
  } finally {
    trail.mesh.geometry.dispose();
    trail.mesh.material.dispose();
  }
});

test('high wheelspin burnouts mark pavement even during low-speed launches', () => {
  const trail = new TireTrails({ surfaceAt: () => SURFACE.ROAD, heightAt: () => 235 }, kind, 8);
  try {
    const burnout = { kind: 'car', id: 'spin', x: 0, y: 235, z: 0, heading: 0, speed: 3.2, slip: 0, rearLock: 0, wheelspin: 0.9 };
    trail.observe(burnout, 0);
    trail.observe({ ...burnout, z: 0.5 }, 0.1);
    assert.equal(trail.used, 1);
    assert.ok(trail.marks.getZ(0) > 0.4);
  } finally {
    trail.mesh.geometry.dispose();
    trail.mesh.material.dispose();
  }
});
