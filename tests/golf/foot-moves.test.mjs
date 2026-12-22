// How the player's own body answers the controls: starting, stopping, turning, jumping, crouching, sliding, rolling
// aside, getting along walls, and the camera that follows it. Made-up ground only: the town is not loaded.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { avatarStep, bodyHeight, dodgeAvatar, knockAvatar, newAvatar } from '../../public/golf/js/avatar.js';
import { footCamera, footInput } from '../../public/golf/js/foot-moves.js';
import { People } from '../../public/golf/js/people.js';
import { Peds } from '../../public/golf/js/peds.js';
import { intentFrom } from '../../public/golf/js/roam-core.js';

const DT = 1 / 60, EAST = Math.PI / 2;
const flat = (more = {}) => ({ floorAt: () => 0, blocked: () => false, waterAt: () => null, inBounds: () => true, ...more });
const speed = (a) => Math.hypot(a.vx, a.vz);
const RUN = { run: true, assist: true }, SPRINT = { ...RUN, sprint: true };
const go = (a, env, input, n = 1) => { for (let i = 0; i < n; i++) avatarStep(a, { move: [1, 0], ...RUN, ...input }, env, DT); return a; };
const frames = (step, done, max = 300) => { for (let i = 1; i <= max; i++) { step(); if (done()) return i; } return Infinity; };

test('a run starts, stops and turns back quickly', () => {
  const env = flat(), a = newAvatar([0, 0], EAST, env);
  assert.ok(frames(() => go(a, env), () => speed(a) > 6.27) <= 16, 'at full pace in about a quarter of a second');
  go(a, env, {}, 60);
  const x = a.x;
  assert.ok(frames(() => go(a, env, { move: [0, 0] }), () => speed(a) < .05) <= 14);
  assert.ok(a.x - x > .4 && a.x - x < .8, `stops in ${a.x - x} m`);
  go(a, env, SPRINT, 120);
  assert.ok(frames(() => go(a, env, { ...SPRINT, move: [-1, 0] }), () => a.vx < -8.2) <= 32, 'a sprint turned right round in about half a second');
});

test('a jump is short, clears a kerb-side bin and lands without a stumble', () => {
  const env = flat(), a = go(newAvatar([0, 0], EAST, env), env, {}, 60);
  let top = 0;
  go(a, env, { jump: true });
  assert.ok(a.y > 0, 'off the ground in the frame it is pressed');
  const n = frames(() => { go(a, env); top = Math.max(top, a.y); }, () => a.onGround);
  assert.ok(n >= 38 && n <= 46, `${n} frames in the air`);
  assert.ok(top > 1.05 && top < 1.25, `${top} m high`);
  assert.ok(a.impact < 5 && speed(a) > 6, 'the pull that shortens a jump is not counted as a harder landing');
});

test('jumping off a roof hurts as much as the drop does, no more', () => {
  const drop = (jump) => { const env = flat({ floorAt: (x) => (x < 3 ? 6 : 0) }), a = go(newAvatar([0, 0], EAST, env, 6), env, {}, 20);
    let hit = 0; for (let i = 0; i < 200 && !hit; i++) { go(a, env, { jump: jump && a.x > 2.5 && a.onGround && a.y > 5 }); hit = a.impact; } return hit; };
  assert.ok(Math.abs(drop(false) - Math.sqrt(2 * 9.81 * 6)) < .4, `${drop(false)}`);
  assert.ok(drop(true) > drop(false) && drop(true) < Math.sqrt(2 * 9.81 * 7.3) + .5, `${drop(true)} against ${drop(false)}`);
});

test('a jump pressed just too early or just too late still happens, a much earlier one does not', () => {
  const again = (before) => { const env = flat(), a = go(newAvatar([0, 0], EAST, env), env, {}, 30); go(a, env, { jump: true });
    const copy = { ...a }, land = frames(() => go(copy, env), () => copy.onGround);
    for (let i = 1; i <= land + 12; i++) { go(a, env, { jump: i === land - before }); if (i > land && a.vy > 1) return true; } return false; };
  assert.ok(again(1) && again(6) && !again(20));
  const late = (after) => { const env = flat({ floorAt: (x) => (x < 4 ? 2 : 0) }), a = newAvatar([0, 0], EAST, env, 2); let off = 0;
    for (let i = 0; i < 120; i++) { if (!a.onGround) off++; go(a, env, { jump: off === after }); if (off && a.vy > 1) return true; if (off && a.onGround) return false; } return false; };
  assert.ok(late(3) && !late(12));
});

test('a wall at any angle is run along, a corner is slipped round, and nobody ends up inside', () => {
  for (const deg of [5, 20, 35, 50, 65]) for (const flip of [1, -1]) {
    const t = deg * Math.PI / 180;
    const inside = (x, z) => x * Math.sin(t) + flip * z * Math.cos(t); // distance past a wall leaning `deg` across the run
    const env = flat({ blocked: (x, z, r) => inside(x, z) + r > 1 }), a = go(newAvatar([0, 0], EAST, env), env, {}, 150);
    assert.ok(speed(a) > 6.6 * Math.cos(t) * .8, `${deg} degrees: ${speed(a)} m/s`);
    assert.ok(inside(a.x, a.z) + .35 <= 1 + 1e-6, `${deg} degrees: inside the wall`);
  }
  const corner = (over) => { const env = flat({ blocked: (x, z, r) => Math.hypot(Math.max(0, 3 - x), Math.max(0, -z)) < r }); return go(newAvatar([0, over - .35], EAST, env), env, {}, 120).x; };
  assert.ok(corner(.1) > 10 && corner(.2) > 10, 'a clipped shoulder slips past');
  const env = flat({ blocked: (x, z, r) => x + r > 3 });
  const head = go(newAvatar([0, 0], EAST, env), env, {}, 120);
  assert.ok(head.x <= 2.65 + 1e-6 && speed(head) < .1, 'straight into a wall still stops');
  const drift = go(newAvatar([2.5, 0], EAST, env), env, { move: [.8, .6] }, 60), z = drift.z;
  go(drift, env, {}, 60);
  assert.ok(speed(drift) < .1 && drift.z - z < 1, `and so does turning into one while running along it: ${drift.z - z} m further`);
});

test('crouch: down and up on the press, slower, lower; a sprint slides instead and runs on', () => {
  const env = flat(), a = go(newAvatar([0, 0], EAST, env), env, {}, 30);
  go(a, env, { crouch: true }); go(a, env, {}, 30);
  assert.ok(a.crouch === 1 && Math.abs(speed(a) - 2.9) < .1 && bodyHeight(a) < 1.25);
  go(a, env, { crouch: true }); go(a, env, {}, 30);
  assert.ok(a.crouch === 0 && speed(a) > 6 && bodyHeight(a) === 1.8);
  go(a, env, SPRINT, 90);
  const x = a.x;
  go(a, env, { ...SPRINT, crouch: true });
  assert.ok(a.slide && bodyHeight(a) < .9);
  const n = frames(() => go(a, env, SPRINT), () => !a.slide);
  assert.ok(n > 36 && n < 56 && a.x - x > 4 && a.x - x < 6, `${n} frames, ${a.x - x} m`);
  assert.ok(!a.crouched && frames(() => go(a, env, SPRINT), () => speed(a) > 8.7) < 22, 'straight back into the sprint');
  go(a, env, { ...SPRINT, crouch: true }); go(a, env, { move: [0, 0] }, 80);
  assert.ok(a.crouched && !a.slide, 'letting go ends the slide in a crouch');
  go(a, env, SPRINT, 5);
  assert.ok(!a.crouched, 'sprinting stands up');
});

test('a roll aside is short, cannot be repeated at once, and a wall stops it', () => {
  const env = flat(), a = newAvatar([0, 0], 0, env);
  assert.equal(dodgeAvatar(a, [0, 0]), false, 'needs a direction');
  assert.equal(dodgeAvatar(a, [1, 0]), true);
  assert.equal(dodgeAvatar(a, [1, 0]), false);
  const n = frames(() => go(a, env, { move: [0, 0] }), () => !a.dodge);
  assert.ok(n > 24 && n < 34 && a.x > 2.4 && a.x < 3.4, `${n} frames, ${a.x} m`);
  assert.equal(dodgeAvatar(a, [1, 0]), false, 'a breath between two');
  go(a, env, { move: [0, 0] }, 20);
  assert.equal(dodgeAvatar(a, [-1, 0]), true);
  const wall = flat({ blocked: (x, z, r) => x + r > 1 }), b = newAvatar([0, 0], 0, wall);
  dodgeAvatar(b, [1, 0]); go(b, wall, { move: [0, 0] }, 60);
  assert.ok(b.x <= .65 + 1e-6 && !b.dodge);
  const c = newAvatar([0, 0], 0, env); c.onGround = false;
  assert.equal(dodgeAvatar(c, [1, 0]), false, 'not in the air');
});

test('being thrown ends every move, through the call the vehicles and blasts share', () => {
  const env = flat();
  for (const start of [(a) => dodgeAvatar(a, [1, 0]), (a) => go(go(a, env, SPRINT, 90), env, { ...SPRINT, crouch: true }), (a) => go(a, env, { crouch: true, move: [0, 0] }, 20)]) {
    const a = newAvatar([0, 0], EAST, env); start(a);
    assert.equal(knockAvatar(a, [3, 4, -2]), a, 'knockAvatar(avatar, [vx, vy, vz])');
    assert.ok(a.knocked && !a.slide && !a.dodge && !a.crouched && a.vx === 3 && a.vy === 4 && a.vz === -2);
    go(a, env, { move: [0, 0] }, 400);
    assert.ok(!a.knocked && a.onGround && a.crouch === 0, 'and gets up standing');
  }
  const ped = { id: 7, state: 0, x: 1, z: 0, heading: 0 }, thrown = [];
  const crowd = { peds: [ped], witnessIncident() {}, _clearBodies() {}, _launch: (p, ...v) => thrown.push([p.id, ...v]) };
  assert.equal(Peds.prototype.hit.call(crowd, 7, { from: [0, 0], force: 1.2, stagger: false, vehicle: { speed: 14, mass: 250, height: 1.1, x: 0, z: 0, heading: EAST } }), true, 'peds.hit(id, {from, force, stagger, vehicle})');
  assert.ok(thrown.length === 1 && thrown[0][0] === 7 && thrown[0][1] > 3 && thrown[0][2] > 0, `thrown along the blow and up: ${thrown}`);
});

test('keyboard, controller and touch ask for the same moves', () => {
  const none = new Set(), set = (...v) => new Set(v), stick = { x: 0, y: 0 }, look = { dx: 0, dy: 0 };
  assert.ok(intentFrom({ keys: none, pressed: set('KeyC') }).crouch);
  const pad = { lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0 };
  const l3 = intentFrom({ pad, padPressed: set('l3') }), left = intentFrom({ pad: { ...pad, left: true }, padPressed: set('left') });
  assert.ok(l3.crouch && l3.horn && !l3.greet && left.greet && !left.crouch, 'the stick press crouches, the D-pad says hello');
  assert.ok(intentFrom({ touch: { stick, look, held: none, pressed: set('crouch') } }).crouch);
  assert.ok(!intentFrom({ keys: none, pressed: none, pad, padPressed: none, touch: { stick, look, held: none, pressed: none } }).crouch);
});

test('aiming squares the body to the view, a fight holds back the sprint, and jump rolls while aiming', () => {
  const env = flat(), a = newAvatar([0, 0], EAST, env), roam = { avatar: a, cam: { yaw: 0 }, aiming: false };
  assert.ok(footInput(roam, { run: true }, [1, 0]).sprint && footInput(roam, {}, [1, 0]).run && !footInput(roam, { walk: true }, [1, 0]).run);
  roam.fightBusy = .4;
  assert.ok(!footInput(roam, { run: true }, [1, 0]).sprint && footInput(roam, { run: true }, [1, 0]).run);
  roam.fightBusy = 0; roam.hipAim = .5;
  const hip = footInput(roam, { run: true }, [1, 0]);
  assert.ok(hip.run && !hip.sprint && hip.face === 0, 'a hip shot runs on, facing the view');
  for (let i = 0; i < 40; i++) avatarStep(a, hip, env, DT);
  assert.ok(Math.abs(a.heading) < 1e-6 && a.vx > 6, `faces north while running east: ${a.heading}`);
  roam.hipAim = 0; roam.aiming = true;
  assert.ok(!footInput(roam, { jump: true }, [1, 0]).jump && a.dodge, 'rolls');
  assert.ok(footInput({ ...roam, avatar: newAvatar([0, 0], 0, env) }, { jump: true }, [0, 0]).jump, 'standing still it jumps');
});

test('the camera glides over kerbs and stairs, and eases over the shoulder without going into a wall', () => {
  const a = newAvatar([0, 0], 0, flat()), c = { yaw: 0, fresh: true }, open = () => false;
  const see = (more = {}) => { const v = footCamera(c, a, { height: 1.65, want: 6.2, aiming: false, hip: false, solid: open, dt: DT, ...more }); c.fresh = false; return v; };
  see(); let last = c.footEye, jolt = 0;
  for (let i = 0; i < 120; i++) { if (i % 3 === 0 && i < 60) a.y += .18; see(); jolt = Math.max(jolt, Math.abs(c.footEye - last)); last = c.footEye; }
  assert.ok(jolt < .075, `at most ${jolt} m in a frame, on stairs of .18 m`);
  assert.ok(Math.abs(c.footEye - (a.y + 1.65)) < .01, 'and it arrives');
  const level = c.footEye; jolt = 0;
  for (const slide of [{ t: 0, T: 1 }, null]) { a.slide = slide; for (let i = 0; i < 40; i++) { last = c.footEye; see(); jolt = Math.max(jolt, Math.abs(c.footEye - last)); } if (slide) assert.ok(level - c.footEye > .72, 'down for a slide'); }
  assert.ok(jolt < .075 && Math.abs(level - c.footEye) < .01, `into a slide and up again: at most ${jolt} m in a frame`);
  a.y = 40; assert.equal(see().focus[1], 41.65, 'a teleport is not a glide');
  const steps = Array.from({ length: 30 }, () => see({ aiming: true }));
  assert.ok(steps[0].want > 5 && Math.abs(steps.at(-1).want - 2.2) < .05 && Math.abs(steps.at(-1).focus[0] - .55) < .01);
  assert.ok(Math.abs(Array.from({ length: 60 }, () => see({ hip: true })).at(-1).want - 3) < .05, 'a hip shot: the same shoulder, further back');
  const wall = Array.from({ length: 30 }, () => see({ aiming: true, solid: (x) => x > .3 })).at(-1);
  assert.ok(wall.focus[0] <= .3, `the pivot stays out of the wall: ${wall.focus[0]}`);
});

const m = new Matrix4();
const places = (part, down = 0) => Array.from({ length: part.count }, (_, i) => { part.getMatrixAt(i, m); return new Vector3(0, -down, 0).applyMatrix4(m); });

test('the drawn body crouches with its feet down, and slides and rolls without sinking into the ground', () => {
  const env = flat(), people = new People(1), P = people.parts;
  let t = 0;
  const draw = (a) => {
    people.begin(t += DT);
    people.add({ id: 'local-avatar', x: a.x, y: a.y, z: a.z, heading: a.heading, anim: a.anim, body: a, floorAt: env.floorAt, t, look: [1, 2, 3, 4] });
    people.end();
    const shoes = places(P.shoe).map((v) => v.y), knees = places(P.shin), hands = places(P.forearm, .25);
    return { head: places(P.head)[0].y, shoe: Math.min(...shoes), shoes, hand: Math.min(...hands.map((v) => v.y)),
      low: Math.min(...[...places(P.head), ...places(P.torso), ...places(P.upperArm), ...places(P.forearm), ...hands, ...places(P.thigh), ...knees].map((v) => v.y), ...shoes) };
  };
  const a = newAvatar([0, 0], EAST, env);
  let up, down;
  for (let i = 0; i < 30; i++) { go(a, env, { move: [0, 0] }); up = draw(a); }
  go(a, env, { move: [0, 0], crouch: true });
  for (let i = 0; i < 40; i++) { go(a, env, { move: [0, 0] }); down = draw(a); }
  assert.ok(up.head - down.head > .33, `the head comes down ${up.head - down.head} m`);
  assert.ok(down.shoes.every((y, i) => Math.abs(y - up.shoes[i]) < .02), `the shoes stay: ${down.shoes} against ${up.shoes}`);
  for (let i = 0; i < 90; i++) { go(a, env, SPRINT); draw(a); }
  let low = 9, head = 9, hand = 9;
  go(a, env, { ...SPRINT, crouch: true });
  while (a.slide) { const f = draw(a); low = Math.min(low, f.low); head = Math.min(head, f.head); hand = Math.min(hand, f.hand); go(a, env, SPRINT); }
  assert.ok(head < 1 && low > -.02 && hand < .25, `slide: head ${head}, lowest ${low}, hand ${hand}`);
  for (let i = 0; i < 40; i++) { go(a, env, { move: [0, 0] }); draw(a); }
  const upright = draw(a).head;
  assert.ok(Math.abs(upright - up.head) < .03, 'stands again after the slide');
  assert.ok(dodgeAvatar(a, [0, 1])); low = 9; head = 9;
  while (a.dodge) { const f = draw(a); low = Math.min(low, f.low); head = Math.min(head, f.head); go(a, env, { move: [0, 0] }); }
  assert.ok(head < .8 && low > -.06, `roll: head ${head}, lowest ${low}`);
  people.dispose();
});
