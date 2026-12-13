import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMS, SCENE, backUp, callDelay, casualty, cumulative, drive, headingOf, kerbOffset, newScene, offsetPath, pointAt, project, sceneStep,
  sceneStepName, woundWords,
} from '../../public/golf/js/ems-core.js';
import { sirenPitch } from '../../public/golf/js/ems-audio.js';
import { PHOTO_LIMIT, keepPhoto, photosFrom, taxiFare } from '../../public/golf/js/phone-core.js';

const straight = (len = 200) => {
  const path = [[0, 0], [0, -len]];
  return { path, cum: cumulative(path), progress: 0 };
};
const car = (x, z, heading = 0, speed = 0) => ({ x, z, heading, speed });

test('only adults lying down hurt or dead are casualties; children never are', () => {
  const down = { state: 'down', _hard: false };
  assert.equal(casualty({ ...down, _hard: true }, 100, null), 'dead');
  assert.equal(casualty(down, 0, null), 'dead');
  assert.equal(casualty(down, EMS.serious - 1, null), 'hurt');
  assert.equal(casualty(down, 90, { weight: EMS.hurt + 0.1 }), 'hurt', 'a bad wound from the gore agent counts');
  assert.equal(casualty(down, 90, { weight: 0.1 }), null, 'knocked over and fine: they get up');
  assert.equal(casualty({ state: 'walk' }, 10, null), null);
  assert.equal(casualty({ ...down, _hard: true, child: true }, 0, null), null);
});

test('officers radio a casualty in at once; witnesses phone within half a minute; alone it takes longer', () => {
  assert.equal(callDelay({ officers: 1, witnesses: 0 }, 0.9), EMS.radioDelay);
  const seen = callDelay({ witnesses: 3 }, 0.5);
  assert.ok(seen >= EMS.callDelay[0] && seen <= EMS.callDelay[1], `${seen}`);
  assert.ok(callDelay({ witnesses: 0 }, 0.5) >= EMS.findDelay - 1);
  assert.ok(callDelay({ witnesses: 4 }, 0) <= callDelay({ witnesses: 1 }, 0), 'more witnesses, a sooner call');
});

test('woundWords reads like a dispatcher', () => {
  assert.match(woundWords('head', false), /head/);
  assert.match(woundWords(null, true), /\w/);
});

test('polyline helpers: points along, projection and the right-hand offset with a kerb at the end', () => {
  const path = [[0, 0], [0, -100], [100, -100]];
  const cum = cumulative(path);
  assert.equal(cum.at(-1), 200);
  assert.deepEqual(pointAt(path, cum, 150, [0, 0]).map(Math.round), [50, -100]);
  const p = project(path, cum, 3, -40);
  assert.ok(Math.abs(p.s - 40) < 1e-6 && Math.abs(p.d - 3) < 1e-6);
  // Heading north (-z), the right hand is +x.
  const off = offsetPath([[0, 0], [0, -100]], kerbOffset(1.8, 2.6, 28));
  assert.ok(Math.abs(off[0][0] - 1.8) < 1e-6, 'driving lane right of centre');
  assert.ok(Math.abs(off.at(-1)[0] - 2.6) < 1e-6, 'pulled in at the kerb');
  assert.ok(Math.abs(headingOf(1, 0) - Math.PI / 2) < 1e-9);
});

test('drive: full emergency speed on a clear road, slows for a bend and stops at the end', () => {
  const r = straight(400);
  const fast = drive(r, car(0, -20, 0, 10), { cap: EMS.emergency }, {});
  assert.equal(fast.desired, EMS.emergency);
  assert.ok(fast.throttle > 0 && fast.brake === 0 && fast.braking === 0);
  assert.ok(Math.abs(fast.steer) < 1e-6);
  const end = drive(r, car(0, -396, 0, 12), { cap: EMS.emergency }, {});
  assert.ok(end.braking > 0 && end.desired < 6, 'brakes to a stop at the end');
  const bend = { path: [[0, 0], [0, -60], [60, -60]] };
  bend.cum = cumulative(bend.path); bend.progress = 0;
  const corner = drive(bend, car(0, -30, 0, 20), { cap: EMS.emergency }, {});
  assert.ok(corner.desired < 16 && corner.braking > 0 && corner.throttle < 0, `brakes for the right-angle corner 30 m ahead (${corner.desired.toFixed(1)})`);
  const apex = drive(bend, car(0, -50, 0, 8), { cap: EMS.emergency }, {});
  assert.ok(apex.desired < 8, `and takes it at walking-pace speeds (${apex.desired.toFixed(1)})`);
  const right = drive(bend, car(0, -55, 0, 6), { cap: EMS.emergency }, {});
  assert.ok(right.steer > 0.2, 'steers right into it');
});

test('drive: follows a slower car, stops short of a person, crawls through a red light with the siren', () => {
  const r = straight(400);
  const lead = drive(r, car(0, -20, 0, 14), { cap: EMS.emergency, obstacles: [{ x: 0, z: -34, r: 2.3, heading: 0, speed: 6, halfWidth: 0.9 }] }, {});
  assert.ok(lead.desired < 12 && lead.braking > 0, 'slows behind the car');
  const beside = drive(r, car(0, -20, 0, 14), { cap: EMS.emergency, obstacles: [{ x: -4.5, z: -34, r: 2.3, heading: 0, speed: 0, halfWidth: 0.9 }] }, {});
  assert.equal(beside.desired, EMS.emergency, 'a car pulled over in the other lane is passed');
  const ped = drive(r, car(0, -20, 0, 5), { cap: EMS.emergency, obstacles: [{ x: 0.4, z: -29, r: 0.35, person: true }] }, {});
  assert.ok(ped.desired < 5 && ped.braking > 0, 'brakes for someone in the road ahead');
  const close = drive(r, car(0, -20, 0, 2), { cap: EMS.emergency, obstacles: [{ x: 0.4, z: -26, r: 0.35, person: true }] }, {});
  assert.ok(close.desired < 0.3 && close.brake === 1, 'and stops short of them');
  const red = drive(r, car(0, -20, 0, 20), { cap: EMS.emergency, stopAt: 50, crawl: EMS.junction }, {});
  assert.ok(red.desired < 20 && red.desired >= EMS.junction - 0.01, 'slows to junction speed, does not stop');
  const cab = drive(r, car(0, -40, 0, 6), { cap: 13.4, stopAt: 45, halfLength: 2.3, decel: 3.6 }, {});
  assert.ok(cab.desired < 4.5 && cab.braking > 0, 'without a siren it brakes for the line');
  const atLine = drive(r, car(0, -42, 0, 1), { cap: 13.4, stopAt: 44.5, halfLength: 2.3, decel: 3.6 }, {});
  assert.ok(atLine.desired < 0.3 && atLine.brake === 1, 'and waits there');
  const rev = backUp(0.5, {});
  assert.ok(rev.throttle < 0 && rev.brake === 0 && rev.steer < 0, 'reverses with the wheel turned away');
});

const run = (scene, target, seconds = 200) => {
  const events = [];
  for (let t = 0; t < seconds && !scene.done; t += 1 / 30) {
    sceneStep(scene, 1 / 30, target);
    events.push(...scene.events);
    scene.events.length = 0;
  }
  return events;
};

test('a living patient: assessed, treated, lifted onto the cot, wheeled back and loaded', () => {
  const park = { x: 0, z: 0, heading: 0 };
  const patient = { x: 3.5, z: 9, heading: Math.PI / 2 };
  const scene = newScene('treat', park, patient);
  const events = run(scene, patient);
  assert.ok(scene.done, `finished (${sceneStepName(scene)})`);
  for (const e of ['doors', 'assess', 'treated', 'lift', 'loaded']) assert.ok(events.includes(e), e);
  assert.ok(events.indexOf('lift') < events.indexOf('loaded'));
  assert.equal(scene.cot.loaded, true);
  assert.ok(scene.cot.inside >= 1, 'the cot is in the back');
  assert.ok(scene.doors < 0.05, 'doors shut');
  assert.ok(!scene.crew[0].visible && !scene.crew[1].visible, 'the crew climbed back in');
});

test('someone who has died is assessed and covered with a sheet; the crew goes back', () => {
  const scene = newScene('cover', { x: 0, z: 0, heading: 0 }, { x: -3, z: 8, heading: 0.3 });
  const events = run(scene, null);
  assert.ok(scene.done);
  assert.ok(events.includes('covered'));
  assert.ok(scene.sheet >= 1, 'the sheet is over them');
  assert.ok(!events.includes('lift'));
  const taken = Math.round(SCENE.assessDead + SCENE.cover);
  assert.ok(taken > 8);
});

test('a call with nobody hurt: they find the caller, talk and leave', () => {
  const caller = { x: 6, z: -4 };
  const scene = newScene('check', { x: 0, z: 0, heading: 0 }, caller);
  const events = run(scene, caller);
  assert.ok(scene.done);
  assert.ok(events.includes('checked'));
});

test('the siren wails, yelps and hi-los in a realistic band', () => {
  for (const mode of ['wail', 'yelp', 'hilo']) {
    for (let t = 0; t < 6; t += 0.37) {
      const f = sirenPitch(mode, t);
      assert.ok(f > 500 && f < 1800, `${mode} ${f}`);
    }
  }
  assert.notEqual(sirenPitch('wail', 0.5), sirenPitch('wail', 2));
});

test('the cab meter: flag fall plus distance, capped', () => {
  assert.equal(taxiFare(0), 4);
  assert.ok(taxiFare(1600) > taxiFare(800));
  assert.equal(taxiFare(1e6), 48);
});

test('the camera roll keeps the newest photos within the count and size limits', () => {
  const pic = (n) => ({ url: 'data:image/jpeg;base64,' + 'A'.repeat(n) });
  let roll = [];
  for (let i = 0; i < PHOTO_LIMIT.count + 5; i++) roll = keepPhoto(roll, pic(10));
  assert.equal(roll.length, PHOTO_LIMIT.count);
  assert.equal(roll.at(-1).id, PHOTO_LIMIT.count + 5, 'ids keep counting');
  const big = keepPhoto(keepPhoto([], pic(600)), pic(600), { chars: 1300 });
  assert.equal(big.length, 2);
  assert.equal(keepPhoto(big, pic(600), { chars: 1300 }).length, 2, 'the oldest goes to make room');
  assert.equal(keepPhoto([], pic(5000), { chars: 1000 }).length, 0, 'too big on its own');
  const saved = JSON.stringify([...roll, { url: 'javascript:alert(1)' }, null, { url: 'data:text/html;base64,AA' }]);
  assert.equal(photosFrom(saved).length, PHOTO_LIMIT.count, 'only images come back');
  assert.deepEqual(photosFrom('not json'), []);
});
