// The view side of destruction that runs without a renderer: yard fence panels a person on foot can shoulder
// through (destruct-fixtures.js), the window pane finder (destruct-mesh.js paneAt), street lights and signal heads
// going out with a downed post (street-lights.js, traffic-signals.js hide/show) and the pooled small debris and
// sparks (destruct-effects.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { DestructionState } from '../../public/golf/js/destruct-state.js';
import { FixtureView } from '../../public/golf/js/destruct-fixtures.js';
import { paneAt } from '../../public/golf/js/destruct-mesh.js';
import { DestructionEffects } from '../../public/golf/js/destruct-effects.js';
import { EffectParticles, FX } from '../../public/golf/js/effect-particles.js';
import { StreetLights } from '../../public/golf/js/street-lights.js';
import { TrafficSignals } from '../../public/golf/js/traffic-signals.js';
import { GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { paintedWorld, building, rect } from './vehicle-helpers.mjs';
import { seeded } from './drive-helpers.mjs';

/** A fixture view with nothing from the street plan, on a world with one house and a yard fence of two panels. */
function yard() {
  const house = { ...building(rect(-8, -18, 8, -8), 6, 'h'), kind: 'house', style: { wall: 'siding' } };
  const world = paintedWorld({ buildings: [house] });
  const state = new DestructionState(world, { rng: seeded(3) });
  const fence = (id, x1, x2, height = 1.8) => ({ id, type: 'fence', x: x1, z: 0, x2, z2: 0, height, solid: true, hp: (height < 1.3 ? 0.45 : 1) * 2.2e3 });
  state.registerFixtures([fence('f1', -2.4, 0), fence('f2', 0, 2.4), fence('low', 6, 8.4, 1)]);
  const roam = { player: { mode: 'foot', x: 0, z: 0 }, avatar: { vx: 0, vz: 0 } };
  const dv = { world, state, view: { streetItems: new Map() }, scene: new THREE.Scene(), group: new THREE.Group(), roam, time: 0,
    dust() {}, sound() {}, effects: null, physics: { spawn: () => null } };
  return { world, state, roam, fixtures: new FixtureView(dv) };
}

test('a sprint shoulders a board fence panel down, a jog only leans it, and the gap lets a person through', () => {
  const { state, roam, fixtures } = yard();
  // Running north (+z) into the panel f1 from 0.5 m south of it.
  const run = (speed, x) => {
    Object.assign(roam.player, { x, z: -0.5 });
    Object.assign(roam.avatar, { vx: 0, vz: speed });
    fixtures.barge(1 / 60, 10 + Math.random());
  };
  run(2.4, -1.2);
  assert.equal(state.fixtureState('f1'), 'standing', 'walking into it bumps off');
  run(4.4, -1.2);
  assert.equal(state.fixtureState('f1'), 'leaning');
  fixtures.run = 0;
  run(5.6, 1.2);
  assert.equal(state.fixtureState('f2'), 'down', 'a sprint puts a fresh panel down');
  // Through the gap: only the broken panel is met; at the joint with a standing panel, still blocked.
  assert.equal(fixtures.gapAt(1.6, 0, 0.35), true);
  assert.equal(fixtures.gapAt(0.1, 0, 0.35), false);
  assert.equal(fixtures.gapAt(-1.2, 0, 0.35), false);
  // Low picket-height runs go at a jog.
  fixtures.run = 0;
  run(4.4, 7.2);
  assert.equal(state.fixtureState('low'), 'down');
});

test('a felled small tree falls as the vegetation\'s own model, hidden by record index, not matched instances', () => {
  const { world, state, fixtures } = yard();
  world.trees = new Float32Array([4, 6, 7, 2.5, 0]);
  const calls = [];
  const model = new THREE.Group();
  fixtures.view = { streetItems: new Map(), trees: {
    treeModel: (n, opts) => { calls.push(['model', n, opts.origin]); return model; },
    hideTree: (n) => { calls.push(['hide', n]); return true; },
  } };
  const id = fixtures.treeFixture(0);
  assert.equal(id, 'tree:0');
  state.damageFixture(id, [4, 1, 6], 1e6, 'vehicle', { dir: [1, 0], speed: 12 });
  fixtures.onFixture({ type: 'fixture', id, fixture: state.fixture(id), condition: 'down', dir: [1, 0], speed: 12 });
  fixtures.hideTrees();
  assert.deepEqual(calls, [['model', 0, 'centre'], ['hide', 0]]);
  assert.equal(model.parent, fixtures.dv.group, 'the tree model is what falls');
  assert.equal(model.position.y, world.heightAt(4, 6) + 3.5);
});

test('paneAt finds the window glass a point lies on, and the pane round it', () => {
  const buf = new GeoBuffer();
  const quad = (x0, x1, y0, y1, z, mat) => {
    const base = buf.pos.length / 3;
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
      buf.pos.push(x, y, z); buf.nrm.push(0, 0, 1); buf.col.push(1, 1, 1); buf.uv.push(0, 0); buf.mat.push(mat); buf.cell.push(0); buf.eave.push(0);
    }
    buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  quad(-4, 4, 0, 3, 0, MAT.SIDING);
  quad(-1, 0, 1, 2, 0.01, MAT.GLASS);
  quad(2, 3, 1, 2, 0.01, MAT.GLASS);
  const p = paneAt(buf, -0.3, 1.2, 0.05);
  assert.ok(p, 'found');
  assert.deepEqual(p.box.map(v => +v.toFixed(2)), [-1, 1, 0.01, 0, 2, 0.01]);
  assert.equal(paneAt(buf, 1, 1.5, 0.05), null, 'siding between the windows');
  assert.notEqual(paneAt(buf, 2.5, 1.5, 0.05).key, p.key);
});

test('a downed lamp post takes its halo and pool of light with it; a downed signal its lit lenses', () => {
  const world = { heightAt: () => 0 };
  const items = new Map([['t', [{ type: 'light', x: 0, z: 0, heading: 0 }, { type: 'light', x: 60, z: 0, heading: 0 }]]]);
  const lights = new StreetLights(world, items, {});
  const tex = lights.uniforms.tStreetLights.value;
  const lit = () => tex.image.data.reduce((s, v, i) => s + (i % 4 < 2 ? v : 0), 0);
  const before = lit();
  const version = tex.version;
  assert.equal(lights.hide(0.3, 0.2), 1);
  const after = lit();
  assert.ok(after < before * 0.7 && after > before * 0.3, `light field ${before} -> ${after}`);
  assert.ok(tex.version > version, 'texture re-uploaded');
  lights.update(0, 0, 1);
  assert.equal(lights.mesh.geometry.instanceCount, 1, 'one halo left');
  assert.equal(lights.show(), 1);
  assert.equal(lit(), before);

  const signals = new TrafficSignals(world, new Map([['t', [{ type: 'signal', x: 5, z: 5, heading: 0, reach: 5, segment: 1, dir: 1 }]]]), {});
  const traffic = { signalLampAt: () => 'green' };
  signals.update(traffic, 0, 0);
  assert.equal(signals.mesh.count, 2);
  assert.equal(signals.hide(5, 5), 1);
  signals.update(traffic, 0, 0);
  assert.equal(signals.mesh.count, 0);
});

test('small debris flies, lands and settles; sparks die out; holes come and go per building', () => {
  const group = new THREE.Group();
  const P = new EffectParticles(256), roam = { time: 0, combatFx: { outdoors: P } };
  const dv = { world: { heightAt: () => 2 }, group, time: 0, roam, dust() {} };
  const fx = new DestructionEffects(dv);
  fx.rng = seeded(9);
  fx.burst(0, 4, 0, { n: 20, kind: 'grit', dir: [1, 0], speed: 3, up: 2 });
  fx.burst(0, 4, 0, { n: 5, kind: 'tuft' });
  fx.spark(0, 3, 0, { n: 30 });
  fx.flash(0, 3, 0, 2, 0.1);
  assert.equal(P.alive(0.05, FX.SPARK) + P.alive(0.05, FX.STAR), 31);
  fx.glassBox([0, 3, 0, 1, 4, 0.02], { dir: [0, 1], n: 10 });
  fx.hole('a', 0, 3, 0, 0, 1);
  fx.hole('b', 1, 3, 0, 0, 1);
  for (let t = 0; t < 6; t += 1 / 30) { dv.time = roam.time = t; fx.update(1 / 30); }
  const st = fx.stats();
  assert.equal(st.sparks, 0);
  assert.equal(st.grit, 25);
  assert.equal(st.glass, 10);
  const rest = fx.grits.filter(p => p.live && p.kind === 'grit');
  assert.ok(rest.every(p => p.settled && Math.abs(p.y - 2 - p.sy / 2) < 1e-6), 'grit at rest on the ground');
  assert.ok(rest.some(p => p.x > 1), 'thrown the way it was hit');
  assert.equal(fx.holeMesh.count, 4);
  fx.clearHoles('a');
  fx.update(1 / 30);
  assert.equal(fx.holeMesh.count, 2);
  fx.clearHoles(null);
  fx.update(1 / 30);
  assert.equal(fx.holeMesh.count, 0);
  fx.dispose();
});
