import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { SURFACE } from '../../public/golf/js/config.js';
import { idleHabit } from '../../public/golf/js/npc-habits.js';
import { Peds, pedestrianAnimation, pedestrianLook } from '../../public/golf/js/peds.js';
import { People } from '../../public/golf/js/people.js';
import { streetMotion, streetSeed } from '../../public/golf/js/street-gestures.js';

const camera = { x: .4, y: 241.6, z: 8 };
const pose = () => ({ armL: [0, 0], armR: [0, 0], elbowL: 0, elbowR: 0, headRx: 0, headRy: 0, torsoRx: 0, torsoRy: 0 });

function pair(first) {
  const world = { inBounds: () => true, heightAt: () => 240, surfaceAt: () => SURFACE.PATH };
  const paths = [{ kind: 'sidewalk', pts: [[0, 50], [0, -50]] }];
  const crowd = new Peds(paths, world, { rng: () => .4, streetLife: true, max: 2 });
  crowd.applySnapshot([6, 4.55].map((z, i) => [
    first + i, .4, z, i * 3.141, 1, [0, 0, 0, 0], 0, 50 - z, i ? -1 : 1, 10.5, 12,
  ]));
  return crowd;
}

test('street partners alternate visible speech and listening through a host transfer, with planted feet', t => {
  const people = new People(2);
  t.after(() => people.dispose());
  for (const first of [8, 9]) {
    const crowd = pair(first);
    const speakers = new Set(), nods = new Set();
    let planted, quietFrames = 0, voicedFrames = 0;
    for (let i = 0; i < 205; i++) {
      if (i === 108) crowd.applySnapshot(crowd.snapshot());
      crowd.step(.05);
      people.begin(i * .05, camera);
      let speaker = 0, listener = 0;
      for (const q of crowd.peds) {
        const anim = pedestrianAnimation(q);
        assert.ok(anim.endsWith('chat'));
        people.add({ civilian: true, id: q.id, x: q.x, y: 240, z: q.z, heading: q.heading,
          t: .05 * i + .37 * q.id, anim, look: pedestrianLook(q), chatRemaining: q._timer });
        const p = people._pose;
        assert.ok(p.speech >= 0 && p.speech <= 1 && p.listening >= 0 && p.listening <= 1);
        assert.ok(p.armL[1] < 0 && p.armR[1] > 0);
        if (p.speech > 0) {
          assert.equal(speaker, 0);
          speaker = q.id;
          if (p.speech > .8 && Math.max(p.elbowL, p.elbowR) > .95) speakers.add(q.id);
        }
        if (p.listening > 0) {
          listener = q.id;
          if (p.listening > .9 && p.headRx < -.09) nods.add(q.id);
        }
      }
      people.end();
      const mouths = people.parts['portrait-speech'].count;
      if (speaker) {
        assert.ok(listener && listener !== speaker);
        assert.ok(mouths <= 1);
        voicedFrames += mouths;
      } else {
        assert.equal(mouths, 0);
        quietFrames++;
      }
      planted ??= people.parts.shoe.instanceMatrix.array.slice();
      assert.deepEqual(people.parts.shoe.instanceMatrix.array, planted);
    }
    assert.equal(speakers.size, 2);
    assert.equal(nods.size, 2);
    assert.ok(quietFrames > 15 && voicedFrames > 80);
  }
});

test('a speaker only gestures with a free hand and holds steady in reduced motion', t => {
  const people = new People(1);
  t.after(() => people.dispose());
  const show = (time, anim, rain, reducedMotion = false) => {
    people.begin(time, camera, { rain, reducedMotion });
    people.add({ civilian: true, id: 4, x: 0, y: 240, z: 5, heading: 0, look: [0, 3, 2, 0],
      anim, t: time, chatRemaining: 12 - time });
    people.end();
    return people._pose;
  };
  const parts = people.parts;
  assert.ok(show(.44, 'chat', 1).elbowL > .95);
  assert.equal(parts.gripR.count, 1);
  assert.equal(parts.umbrella.count, 1);
  assert.ok(show(.44, 'carry-chat', 0).elbowR > .95);
  const p = show(.44, 'carry-chat', 1);
  assert.ok(p.speech > .95 && p.elbowL < .1 && p.elbowR > 1.7);
  for (const name of ['bag', 'gripL', 'umbrella', 'gripR']) assert.equal(parts[name].count, 1);
  const still = time => {
    const q = show(time, 'chat', 1, true);
    assert.equal(q.speech + q.listening, 0);
    assert.equal(parts['portrait-speech'].count, 0);
    return [people.headJoint.elements.slice(), parts.forearm.instanceMatrix.array.slice(), parts.torso.instanceMatrix.array.slice()];
  };
  assert.deepEqual(still(.44), still(2.77));
});

test('a greeting, injury or change of action clears both speech and acknowledgement', () => {
  const p = pose();
  for (const s of [{ greeting: 1 }, { hurt: { weight: .5 } }, { weapon: 'pistol' }, { punch: .4 }, { anim: 'hands-up' }]) {
    p.speech = p.listening = 1;
    streetMotion(p, { id: 4, chatRemaining: 11.55, ...s }, s.anim || 'chat', null, streetSeed(4), .45, 0);
    assert.equal(p.speech + p.listening, 0);
    if (s.greeting) assert.ok(p.elbowR > 2);
  }
});

test('idle fidgets sequence the eye line, hands and shoulders', () => {
  const at = (seed, time) => {
    const p = pose();
    idleHabit(p, seed, time);
    return p;
  };
  const lift = at(0, .22), read = at(0, .7), lower = at(0, 2.16);
  assert.ok(lift.elbowL > .5 && lift.headRx === 0);
  assert.ok(read.elbowL > 1 && read.headRx < -.3 && read.wristTurn < -1);
  assert.ok(lower.headRx === 0 && lower.elbowL > .5);
  const glance = at(3, .17), turn = at(3, .82);
  assert.ok(glance.headRy > .1 && glance.torsoRy === 0);
  assert.ok(turn.headRy > .5 && turn.torsoRy > .1);
});

test('the visible dial faces the reader and shares the cuff transform', t => {
  const people = new People(1);
  t.after(() => people.dispose());
  let readers = 0;
  for (let id = 1; id <= 60; id++) {
    // Step directly to this person's first watch slot.
    const seed = streetSeed(id), phase = ((seed >>> 5) & 1023) * .0131;
    let n = Math.ceil(phase);
    while ((seed + n * 7) % 6 !== 0) n++;
    const time = (n - phase) * (7 + (seed % 9) * .9) + 1;
    people.begin(time, camera);
    people.add({ civilian: true, id, x: 0, y: 240, z: 5, heading: 0, t: time, anim: 'idle', look: [0, 3, 2, 0] });
    people.end();
    if (!people._pose.wristTurn) continue;
    readers++;
    assert.equal(people.parts.watch.count, 1);
    const dial = new Matrix4(), cuff = new Matrix4();
    people.parts.watch.getMatrixAt(0, dial);
    people.parts.forearm.getMatrixAt(0, cuff);
    const axis = m => new Vector3(-1, 0, 0).transformDirection(m);
    const strap = m => new Vector3(0, -.229, 0).applyMatrix4(m);
    assert.ok(axis(dial).dot(axis(cuff)) > .9999 && strap(dial).distanceTo(strap(cuff)) < .0001);
    const eye = new Vector3(0, .182, -.1).applyMatrix4(people.headJoint);
    const dialToEye = eye.sub(new Vector3(-.046, -.229, 0).applyMatrix4(dial)).normalize();
    assert.ok(axis(dial).dot(dialToEye) > .58);
    assert.ok(new Vector3(0, 0, -1).transformDirection(people.headJoint).dot(dialToEye) < -.96);
  }
  assert.ok(readers >= 4);
});

test('phone attention follows the read pose, yields to glances and resets between actors', () => {
  const p = pose(), seed = 3;
  assert.equal(streetMotion(p, {}, 'idle', null, seed, 3.5, 0), 'phone');
  assert.equal(p.reading, 1);
  streetMotion(p, { glance: .8 }, 'idle', null, seed, 3.5, 0);
  assert.ok(p.reading < .21);
  p.wristTurn = -1;
  streetMotion(p, {}, 'hands-up', null, seed, 3.5, 0);
  assert.equal(p.wristTurn, 0);
  assert.equal(p.reading, 0);
});
