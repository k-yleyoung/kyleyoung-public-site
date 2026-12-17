import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { AVATAR, avatarStep, knockAvatar, newAvatar, struckByVehicle } from '../../public/golf/js/avatar.js';
import { People } from '../../public/golf/js/people.js';
import { staggerPose } from '../../public/golf/js/impact-motion.js';
import { bodyPose, resetBody } from '../../public/golf/js/human-body.js';

const flat = (extra = {}) => ({ floorAt: () => 0, blocked: () => false, waterAt: () => null, inBounds: () => true, ...extra });
const speed = (a) => Math.hypot(a.vx, a.vz);
const DT = 1 / 60;

const matrix = new Matrix4();
const at = (part, i = 0) => { part.getMatrixAt(i, matrix); return new Vector3().setFromMatrixPosition(matrix); };

test('on foot, speed builds and bleeds off like a person, and a run reverses by planting first', () => {
  const env = flat();
  const a = newAvatar([0, 0], Math.PI / 2, env);
  const trace = [];
  for (let i = 1; i <= 60; i++) { avatarStep(a, { move: [1, 0], run: true }, env, DT); trace.push(speed(a)); }
  assert.ok(trace[5] < 2, `0.1 s into a run ${trace[5]}`);
  const full = trace.findIndex((v) => v >= AVATAR.run - 1e-6) + 1;
  assert.ok(full >= 24 && full <= 36, `full run after ${full} frames`);
  // Stopping: no instant halt, about 0.4 s and a metre.
  const x0 = a.x;
  let frames = 0;
  while (speed(a) > 1e-3 && frames < 120) { avatarStep(a, { move: [0, 0] }, env, DT); frames++; }
  assert.ok(frames >= 18 && frames <= 30, `stopped in ${frames} frames`);
  assert.ok(a.x - x0 > 0.7 && a.x - x0 < 1.5, `stopping distance ${a.x - x0}`);
  // Reversing at a run: brakes along the old line (never snaps backward), then runs back.
  for (let i = 0; i < 60; i++) avatarStep(a, { move: [1, 0], run: true }, env, DT);
  let reversedAt = -1;
  for (let i = 1; i <= 70; i++) {
    const before = a.vx;
    avatarStep(a, { move: [-1, 0], run: true }, env, DT);
    assert.ok(before - a.vx < 0.5, 'no instant change of velocity');
    if (reversedAt < 0 && a.vx < 0) reversedAt = i;
  }
  assert.ok(reversedAt >= 12, `still braking for ${reversedAt} frames`);
  assert.ok(a.vx < -AVATAR.run + 0.05, 'runs back at full pace within 1.2 s');
});

test('a run curves through a turn instead of strafing, and the body follows the path', () => {
  const env = flat();
  const a = newAvatar([0, 0], Math.PI / 2, env);
  for (let i = 0; i < 60; i++) avatarStep(a, { move: [1, 0], run: true }, env, DT);
  let last = a.heading;
  let maxRate = 0;
  let minSpeed = Infinity;
  const dirs = [];
  for (let i = 0; i < 40; i++) {
    avatarStep(a, { move: [0, -1], run: true }, env, DT);
    maxRate = Math.max(maxRate, Math.abs(Math.atan2(Math.sin(a.heading - last), Math.cos(a.heading - last))) / DT);
    last = a.heading;
    minSpeed = Math.min(minSpeed, speed(a));
    dirs.push(Math.atan2(a.vx, -a.vz));
  }
  assert.ok(maxRate < 9.5, `facing turns at ${maxRate} rad/s at a run`);
  assert.ok(dirs[2] > 1, 'the path is still mostly east a few frames in');
  assert.ok(Math.abs(dirs.at(-1)) < 0.02, 'then runs north');
  assert.ok(minSpeed > 3.5 && minSpeed < AVATAR.run - 0.3, `a corner scrubs some speed (${minSpeed})`);
});

test('hard landings are absorbed: slowed, no jumping meanwhile, and a forward roll at speed', () => {
  const env = flat();
  const drop = (height, run) => {
    const a = newAvatar([0, 0], Math.PI / 2, env);
    for (let i = 0; i < 40; i++) avatarStep(a, { move: run ? [1, 0] : [0, 0], run }, env, DT);
    a.y = height;
    a.onGround = false;
    let impact = 0;
    for (let i = 0; i < 300 && !impact; i++) { avatarStep(a, { move: run ? [1, 0] : [0, 0], run }, env, DT); impact = a.impact; }
    return a;
  };
  const hop = drop(1, false);
  assert.ok(hop.landing < 0.1 && hop.recover === 0, 'a hop lands clean');
  const wall = drop(2.5, true);
  assert.ok(wall.landing > 0.3 && wall.landing < 0.5 && wall.recover > 0.15 && !wall.rolling);
  assert.ok(speed(wall) < AVATAR.run * 0.85, 'a 2.5 m drop costs some pace');
  avatarStep(wall, { move: [1, 0], run: true, jump: true }, env, DT);
  assert.ok(wall.onGround, 'no jump while absorbing a landing');
  const still = drop(6, false);
  assert.ok(still.landing > 0.7 && !still.rolling && still.recover > 0.5, 'a big drop standing ends in a deep crouch');
  const roll = drop(6, true);
  assert.ok(roll.rolling && roll.recover > 0.6, 'a big drop at a run rolls');
  const before = speed(roll);
  for (let i = 0; i < 20; i++) avatarStep(roll, { move: [0, 1], run: true }, env, DT);
  assert.ok(roll.vx > 0 && speed(roll) > before - 1.2, 'the roll carries the run on, ignoring the stick');
  for (let i = 0; i < 60; i++) avatarStep(roll, { move: [1, 0], run: true }, env, DT);
  assert.ok(!roll.rolling && roll.recover === 0);
});

test('a thrown avatar flies, slides, lies still, then gets up; it takes no input and walls stop it', () => {
  const env = flat();
  const a = newAvatar([0, 0], 0, env);
  knockAvatar(a, [9, 2, 0]);
  assert.equal(a.anim, 'down');
  assert.ok(a.knocked && !a.onGround);
  let peak = 0;
  let restAt = -1;
  let riseAt = -1;
  let i = 0;
  for (; i < 900 && a.knocked; i++) {
    avatarStep(a, { move: [0, 1], run: true, jump: true }, env, DT);
    peak = Math.max(peak, a.y);
    if (restAt < 0 && a.restT > 0) restAt = i;
    if (riseAt < 0 && a.rise > 0) riseAt = i;
    if (a.knocked) assert.equal(a.anim, 'down');
  }
  assert.ok(peak > 0.15 && peak < 0.5, `tossed ${peak} m up`);
  assert.ok(Math.abs(a.z) < 1e-9, 'the stick did nothing');
  assert.ok(a.x > 4 && a.x < 10, `thrown ${a.x} m`);
  assert.ok(restAt > 30 && riseAt - restAt >= 36, 'lies still a moment before getting up');
  assert.ok(i - riseAt >= 60 && i - riseAt <= 75, 'getting up takes about 1.15 s');
  assert.equal(a.anim, 'idle');
  for (let k = 0; k < 30; k++) avatarStep(a, { move: [0, 1] }, env, DT);
  assert.ok(a.vz > 1, 'control returns once standing');

  const walled = newAvatar([0, 0], 0, flat({ blocked: (x) => x > 2 }));
  knockAvatar(walled, [12, 1.5, 0]);
  for (let k = 0; k < 200; k++) avatarStep(walled, {}, flat({ blocked: (x) => x > 2 }), DT);
  assert.ok(walled.x <= 2 + 1e-9, 'a wall stops the slide');
});

test('a vehicle shoves at walking pace and throws along its travel when fast', () => {
  const env = flat();
  const a = newAvatar([0, 0], 0, env);
  assert.equal(struckByVehicle(a, { x: -2, z: 0, heading: Math.PI / 2, speed: 3.5 }, 3.5), false);
  assert.ok(!a.knocked && a.vx > 1.5, 'nudged east');
  const b = newAvatar([0, 0], 0, env);
  assert.equal(struckByVehicle(b, { x: -2, z: 0.3, heading: Math.PI / 2, speed: 14 }, 14), true);
  assert.ok(b.vx > 9 && b.vz < -1 && b.vy > 1.5, 'thrown east, off the bumper line, and up');
  // It squares up to the push: facing along it or against it.
  const along = (Math.sin(b.heading) * b.vx - Math.cos(b.heading) * b.vz) / Math.hypot(b.vx, b.vz);
  assert.ok(Math.abs(Math.abs(along) - 1) < 1e-9);
  const c = newAvatar([0, 0], 0, env);
  struckByVehicle(c, { x: 2, z: 0, heading: Math.PI / 2, speed: -8 }, 8);
  assert.ok(c.knocked && c.vx < -4, 'a reversing car throws backward');
  const swim = newAvatar([0, 0], 0, env);
  swim.swimming = true;
  knockAvatar(swim, [10, 3, 0]);
  assert.ok(!swim.knocked && swim.vx > 2 && swim.vx < 4, 'in deep water only a shove');
});

test('the drawn player tumbles clear of the ground, lands flat, and stands up facing its heading', () => {
  const env = flat();
  const people = new People(1);
  const a = newAvatar([0, 0], Math.PI / 2, env);
  const draw = (t) => {
    people.begin(t);
    people.add({ id: 'local-avatar', x: a.x, y: a.y, z: a.z, heading: a.heading, anim: a.anim, t, body: a, floorAt: env.floorAt, look: [1, 2, 3, 4] });
    people.end();
    return { head: at(people.parts.head), torso: at(people.parts.torso) };
  };
  let t = 0;
  for (let i = 0; i < 20; i++) { avatarStep(a, {}, env, DT); draw(t += DT); }
  const upright = draw(t += DT).head.y;
  knockAvatar(a, [-11, 2.2, 0]); // struck from the east by a car heading west
  let lowest = Infinity;
  let lyingHead = null;
  let i = 0;
  for (; i < 900 && a.knocked; i++) {
    avatarStep(a, {}, env, DT);
    const { head } = draw(t += DT);
    lowest = Math.min(lowest, head.y);
    if (a.restT > 0.3 && a.rise === 0) lyingHead = head.y;
  }
  assert.ok(lowest > 0.02, `the head stays above the ground (${lowest})`);
  assert.ok(lyingHead !== null && lyingHead < 0.35, `lies flat (head at ${lyingHead})`);
  const { head } = draw(t += DT);
  assert.ok(Math.abs(head.y - upright) < 0.06, `back on its feet (head at ${head.y}, ${upright} before)`);
  people.dispose();
});

test('a hard landing folds the legs under the hips with the shoes kept planted', () => {
  const env = flat();
  const people = new People(1);
  const a = newAvatar([0, 0], 0, env);
  const draw = (t) => {
    people.begin(t);
    people.add({ id: 'local-avatar', x: a.x, y: a.y, z: a.z, heading: a.heading, anim: a.anim, t, body: a, floorAt: env.floorAt, look: [1, 2, 3, 4] });
    people.end();
    return { torso: at(people.parts.torso), shoeL: at(people.parts.shoe, 0), shoeR: at(people.parts.shoe, 1) };
  };
  let t = 0;
  for (let i = 0; i < 30; i++) { avatarStep(a, {}, env, DT); draw(t += DT); }
  const standing = draw(t += DT);
  a.y = 5;
  a.onGround = false;
  for (let i = 0; i < 200 && !a.onGround; i++) { avatarStep(a, {}, env, DT); draw(t += DT); }
  const touch = draw(t);
  let deepest = touch;
  for (let i = 0; i < 12; i++) { avatarStep(a, {}, env, DT); const f = draw(t += DT); if (f.torso.y < deepest.torso.y) deepest = f; }
  assert.ok(standing.torso.y - deepest.torso.y > 0.25, `crouches ${standing.torso.y - deepest.torso.y} m`);
  for (const side of ['shoeL', 'shoeR']) {
    assert.ok(Math.hypot(deepest[side].x - standing[side].x, deepest[side].z - standing[side].z) < 0.13, `${side} stays put`);
    assert.ok(Math.abs(deepest[side].y - standing[side].y) < 0.03, `${side} stays on the ground`);
  }
  for (let i = 0; i < 90; i++) { avatarStep(a, {}, env, DT); draw(t += DT); }
  assert.ok(Math.abs(draw(t += DT).torso.y - standing.torso.y) < 0.03, 'and stands back up');
  people.dispose();
});

test('a fast vehicle tosses a pedestrian clear of the ground and they land face down', () => {
  const people = new People(1);
  const draw = (t) => {
    people.begin(t);
    people.add({ id: 5, anim: 'down', x: 0, y: 0, z: 0, heading: 0, vx: 0, vz: 5, floorAt: () => 0 });
    people.end();
    people.parts.torso.getMatrixAt(0, matrix);
    const front = new Vector3(0, 0, -1).transformDirection(matrix);
    return { head: at(people.parts.head), torso: at(people.parts.torso), shoe: at(people.parts.shoe), front };
  };
  let airborne = 0;
  let lowest = Infinity;
  for (let t = 0; t <= 2; t += DT) {
    const f = draw(t);
    lowest = Math.min(lowest, f.head.y);
    airborne = Math.max(airborne, Math.min(f.head.y, f.torso.y, f.shoe.y));
  }
  assert.ok(airborne > 0.35, `whole body off the ground (${airborne} m)`);
  assert.ok(lowest > -0.02, `never through the ground (${lowest})`);
  const rest = draw(2);
  assert.ok(rest.head.y < 0.35 && rest.front.y < -0.8, 'lying face down');
  people.dispose();
});

test('a stagger gives way along the blow', () => {
  const pose = () => ({ bodyY: 0, bodyRx: 0, torsoRx: 0, torsoRy: 0, headRx: 0, headRy: 0, roll: 0, headRoll: 0,
    armL: [0.02, -0.08], armR: [0.02, 0.08], elbowL: 0.12, elbowR: 0.12, legL: [0, -0.02], legR: [0, 0.02], kneeL: 0, kneeR: 0 });
  // Facing north (heading 0); vx/vz is the push.
  const front = pose(); staggerPose(front, 0.15, 1, { vx: 0, vz: 2 }, 0);
  const behind = pose(); staggerPose(behind, 0.15, 1, { vx: 0, vz: -2 }, 0);
  const left = pose(); staggerPose(left, 0.15, 1, { vx: 2, vz: 0 }, 0);
  assert.ok(front.torsoRx > 0.15, 'hit from the front: the chest snaps back');
  assert.ok(behind.torsoRx < -0.15, 'hit from behind: a lurch forward');
  assert.ok(left.torsoRy > 0.1 && left.roll < -0.05, 'hit from the left: twists away and leans with the push');
  assert.ok(left.elbowL > left.elbowR, 'the struck side pulls in');
  const legacy = pose(); staggerPose(legacy, 0.15, 2);
  assert.ok(Number.isFinite(legacy.torsoRx) && legacy.torsoRx > 0, 'still works without a direction');
});

test('a fast turn on foot banks the torso into the corner while stabilizing head roll', () => {
  const env = flat();
  const a = newAvatar([0, 0], 0, env);
  a.vx = 5.4;
  a.vz = 0;
  const pose = () => ({ bodyY: 0, bodyRx: 0, torsoRx: 0, torsoRy: 0, headRx: 0, headRy: 0, roll: 0, headRoll: 0,
    armL: [0, 0], armR: [0, 0], elbowL: 0, elbowR: 0, legL: [0, 0], legR: [0, 0], kneeL: 0, kneeR: 0, feet: [{}, {}] });
  bodyPose(pose(), { body: a, t: 1.0, anim: 'run' }, 0, false);
  const banked = pose();
  bodyPose(banked, { body: a, t: 1.05, anim: 'run' }, 0.2, false);
  assert.ok(banked.roll < -0.02, `right turn banks into turn (${banked.roll})`);
  assert.ok(banked.headRoll > 0.01, `head counters body bank (${banked.headRoll})`);
  resetBody(a);
});
