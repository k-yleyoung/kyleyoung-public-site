import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Vector3 } from 'three';
import { HitEffects, GORE_BUDGET } from '../../public/golf/js/hit-effects.js';
import { CrashEffects } from '../../public/golf/js/crash-effects.js';
import { EffectParticles, FX } from '../../public/golf/js/effect-particles.js';
import { People } from '../../public/golf/js/people.js';
import { Peds, pedestrianAnimation } from '../../public/golf/js/peds.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { crashDamage } from '../../public/golf/js/roam-core.js';
import { seeded } from './drive-helpers.mjs';

const position = (part, i = 0) => {
  const matrix = new Matrix4();
  part.getMatrixAt(i, matrix);
  return new Vector3().setFromMatrixPosition(matrix);
};

test('the two hand animations alternate, then settle without moving the feet', () => {
  const people = new People(1);
  function pose(punch, leftHand) {
    people.begin(0);
    people.add({ id: 3, x: 0, y: 0, z: 0, heading: 0, anim: 'idle', punch, leftHand });
    people.end();
    const { forearm, shoe } = people.parts;
    return [position(forearm), position(forearm, 1), position(shoe)];
  }
  const rest = pose(1, false);
  const right = pose(.32, false);
  const left = pose(.32, true);
  assert.ok(right[1].z < right[0].z && left[0].z < left[1].z);
  assert.deepEqual(left[2], rest[2]);
  assert.ok(pose(.999999, true).every((v, i) => v.distanceTo(rest[i]) < 1e-6));
  people.dispose();
});

test('light impacts carry through pedestrian snapshots and recover without a long knockdown', () => {
  const world = { heightAt: () => 0, surfaceAt: () => SURFACE.ROUGH, buildingAt: () => null, inBounds: () => true };
  const walker = () => new Peds([{ kind: 'sidewalk', pts: [[4, -35], [4, 35]] }], world, { rng: () => .25 });
  const peds = walker();
  peds.applySnapshot([[1, 4, 0, 0, 0, [1, 1, 1, 1], 0, 35, -1, 10, 0]]);
  peds.hit(1, { force: .4, from: [3, 0], stagger: true });
  peds.step(.1);
  assert.ok(peds.peds[0].x > 4);
  const guest = walker();
  guest.applySnapshot(peds.snapshot());
  for (const crowd of [peds, guest]) {
    assert.equal(pedestrianAnimation(crowd.peds[0]), 'stagger');
    for (let i = 0; i < 7; i++) crowd.step(.1);
    assert.notEqual(pedestrianAnimation(crowd.peds[0]), 'stagger');
    crowd.hit(1, { force: 1.1, from: [5, 0], stagger: true });
    assert.equal(pedestrianAnimation(crowd.peds[0]), 'down');
  }
});

test('a fall follows the actual impulse, settles on a slope, then rises and clears its state', () => {
  for (const [vx, vz] of [[0, 2], [0, -2], [3, 0], [-3, 0]]) {
    const people = new People(1);
    function pose(time, rise = 0, anim = 'down') {
      people.begin(time);
      people.add({ id: 1, anim, rise, x: 20, y: 2, z: 0, heading: 0, vx, vz, floorAt: x => x * .1 });
      people.end();
      return position(people.parts.head);
    }
    const up = pose(0), middle = pose(.32), settled = pose(1);
    assert.ok(up.y > middle.y && middle.y > settled.y);
    assert.ok((settled.x - 20) * vx + settled.z * vz > .98);
    assert.ok(Math.abs(settled.y - .1 * settled.x - .138) < .035);
    assert.ok(pose(2).distanceTo(settled) < .002);
    assert.ok(pose(3, 1).distanceTo(up) < .001);
    pose(4, 0, 'walk');
    assert.equal(people.falls.size, 0);
    people.dispose();
  }
});

test('particle impacts are frame-rate independent, slope-aligned and bounded', () => {
  const parent = new Group();
  function run(fps) {
    const fx = new HitEffects(parent, x => x * .15, { random: seeded(17) });
    const body = { x: 0, z: 0, state: 'down' };
    fx.burst([0, 1, 0], [-2, 1, 0], 0, { intense: true, body });
    body.x = 1.2;
    for (let i = 0; i <= fps * 2; i++) fx.draw(i / fps);
    assert.ok(fx.marks.length > 8);
    assert.equal(fx.droplets.count, 0);
    assert.ok(fx.settling.every(s => s.pool)); // only the growing pool is still tracked
    const pool = fx.marks.find(m => m.pool);
    assert.ok(pool.x > 1.2);
    const normal = new Vector3(0, 0, 1).applyQuaternion(pool.rotation);
    assert.ok(normal.distanceTo(new Vector3(-.15, 1, 0).normalize()) < 1e-6);
    return fx;
  }
  const a = run(15), b = run(90);
  assert.equal(a.marks.length, b.marks.length);
  for (const mark of a.marks) assert.ok(b.marks.some(m => Math.hypot(m.x - mark.x, m.z - mark.z) < .045));
  for (let i = 0; i < 100; i++) a.burst([0, 1, 0], null, 2, { intense: true });
  a.draw(2.1);
  assert.ok(a.droplets.count <= GORE_BUDGET.drops);
  a.draw(3.1);
  assert.ok(a.stains.count <= GORE_BUDGET.stains);
  a.clear();
  assert.equal(a.stains.count + a.droplets.count + a.settling.length, 0);
  b.draw(600);
  assert.equal(b.stains.count, 0);
  a.dispose();
  b.dispose();
  assert.equal(parent.children.length, 0);
});

test('water never accumulates surface marks', () => {
  const fx = new HitEffects(new Group(), () => null);
  fx.burst([0, 1, 0], null, 0, { intense: true });
  fx.draw(.1);
  assert.ok(fx.droplets.count > 0);
  fx.draw(1);
  assert.equal(fx.stains.count, 0);
  fx.dispose();
});

test('driver injury uses peak absorbed speed and fragments originate at contact', () => {
  const contact = { kind: 'wall', speed: 18, absorbed: 8, scrape: 10, material: 'metal', nx: 0, nz: 1, x: 10, z: -2.2 };
  const v = { y: 0, heading: 0, speed: 18, lat: 1 };
  assert.equal(crashDamage([contact, contact]), crashDamage([{ kind: 'wall', speed: 8 }]));
  assert.ok(crashDamage([contact]) < crashDamage([{ kind: 'wall', speed: 18 }]));
  const P = new EffectParticles('high');
  const fx = new CrashEffects(() => P, () => 0, seeded(5));
  const flying = t => P.alive(t, FX.CHIP) + P.alive(t, FX.SPARK) + P.alive(t, FX.GLINT);
  fx.hit(v, { ...contact, material: 'timber' }, 0, 0);
  assert.equal(P.alive(0, FX.SPARK), 0);
  assert.ok(P.alive(0, FX.CHIP) > 0);
  assert.equal(P.place(P.sharpStart, 0).x, 10);
  for (let i = 0; i < 15; i++) fx.hit(v, contact, 0, 0);
  assert.ok(P.alive(.05, FX.SPARK) > 0 && P.alive(.05, FX.CHIP) > 0 && P.alive(.05, FX.GLINT) > 0 && flying(.05) <= 96);
  for (let i = 2; i <= 300; i++) {
    for (let k = 0; k < P.next && k < P.capacity; k++) {
      const p = P.place(k < P.nextSoft ? k : P.sharpStart + k - P.nextSoft, i * .025);
      assert.ok(Number.isFinite(p.x + p.z) && p.y >= 0);
    }
  }
  assert.equal(P.alive(7.5), 0);
  P.dispose();
});

test('a fire scene fades, releases its three batches and never mutates the saved house', async () => {
  const { houseFire } = await import('../../public/golf/js/house-fire.js');
  const { designedHome } = await import('../../public/golf/js/property.js');
  const plan = [1, 2, 0], b = designedHome(plan), before = structuredClone(b);
  const roam = {
    time: 7, scene: new Group(), world: { heightAt: () => 231 },
    visibleWeather: { windX: 1, windZ: 0 }, player: { x: -95, z: -853, mode: 'foot' },
  };
  const fire = houseFire(roam, { b }, plan);
  const group = roam.scene.children[0];
  assert.equal(group.children.length, 3);
  assert.equal(fire.update(), true);
  assert.equal(group.children[0].material.uniforms.strength.value, 0);
  roam.time += 4;
  fire.update();
  assert.equal(group.children[0].material.uniforms.strength.value, 1);
  roam.player.mode = 'interior';
  fire.update();
  assert.equal(group.visible, false);
  roam.time += 30;
  assert.equal(fire.update(), false);
  fire.dispose();
  assert.equal(roam.scene.children.length, 0);
  assert.deepEqual(b, before);
});

test('punchPose separates jab, cross and hook mechanics with bent elbow sweep on hook', async () => {
  const { punchPose } = await import('../../public/golf/js/impact-motion.js');
  const pose = () => ({ armL: [0, 0], armR: [0, 0], elbowL: 0, elbowR: 0, torsoRx: 0, torsoRy: 0, headRx: 0, headRy: 0 });
  const j = pose(), c = pose(), h = pose();
  punchPose(j, 0.25, true, 'jab');
  punchPose(c, 0.25, false, 'cross');
  punchPose(h, 0.25, true, 'hook');
  assert.ok(Math.abs(c.torsoRy) > Math.abs(j.torsoRy), 'cross drives deeper torso rotation than jab');
  assert.ok(h.elbowL > 0.8 && h.elbowL > j.elbowL + 0.4, `hook keeps elbow bent: hook=${h.elbowL} jab=${j.elbowL}`);
  assert.ok(j.armR[0] > 0.7 && c.armL[0] > 0.7, 'off-hand rises into chin guard on jab and cross');
});
