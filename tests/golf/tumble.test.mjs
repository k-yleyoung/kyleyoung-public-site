// A body off its feet: thrown, on the ground, getting up. Drawn with the real people.js, on made-up ground.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { avatarStep, knockAvatar, newAvatar, struckByVehicle } from '../../public/golf/js/avatar.js';
import { People } from '../../public/golf/js/people.js';
import { newTumble, posePoints, stepTumble, throwTumble, tumblePose } from '../../public/golf/js/tumble.js';

const DT = 1 / 60, EAST = Math.PI / 2, m = new Matrix4();
const pose = () => ({ bodyY: 0, bodyRx: 0, bodyRy: 0, torsoRx: 0, torsoRy: 0, roll: 0, headRx: 0, headRy: 0, headRoll: 0, armL: [.02, -.08], armR: [.02, .08], elbowL: .12, elbowR: .12, legL: [0, -.02], legR: [0, .02], kneeL: .03, kneeR: .03, twistL: 0, twistR: 0 });
const NAMES = ['hipL', 'hipR', 'shoulderL', 'shoulderR', 'head', 'elbowL', 'elbowR', 'handL', 'handR', 'kneeL', 'kneeR', 'footL', 'footR'];

test('a pose made from the points gives the points back, whatever way the body lies', () => {
  let seed = 7; const rnd = (a, b) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);
  for (let n = 0; n < 200; n++) {
    const p = pose(), h = rnd(-3, 3), x = rnd(-5, 5), y = rnd(0, 3), z = rnd(-5, 5);
    p.bodyRx = rnd(-3, 3); p.bodyRy = rnd(-3, 3); p.bodyY = rnd(-.7, .5);
    for (const [a, s] of [['armL', -1], ['armR', 1]]) { p[a][0] = rnd(-1, 2.5); p[a][1] = s * rnd(0, 1.4); }
    for (const [a, s] of [['legL', -1], ['legR', 1]]) { p[a][0] = rnd(-.4, 2); p[a][1] = s * rnd(0, .6); }
    p.elbowL = rnd(.2, 2); p.elbowR = rnd(.2, 2); p.kneeL = rnd(.2, 2); p.kneeR = rnd(.2, 2); p.twistL = rnd(-1, 1); p.twistR = rnd(-1, 1);
    const k = rnd(.9, 1.1), was = posePoints(p, h, x, y, z, k), b = newTumble(was, k), q = pose(), heading = tumblePose(b, q, x, y, z);
    const now = posePoints(q, heading, x + q.shift[0], y, z + q.shift[1], k);
    for (let i = 0; i < 39; i++) assert.ok(Math.abs(now[i] - was[i]) < 1e-6, `${NAMES[Math.floor(i / 3)]} ${was[i]} -> ${now[i]}`);
  }
});

const flat = () => 0, hill = (x) => .18 * x, stairs = (x) => (x < 1 ? 0 : -Math.min(6, Math.floor((x - 1) / .3) + 1) * .18);
const land = (floorAt = flat, wall = Infinity) => ({ floorAt, blocked: (x, z, r) => x + r > wall, topAt: () => null, waterAt: () => null, inBounds: () => true });
const car = (v) => (a) => struckByVehicle(a, { x: -2, z: .1, heading: EAST, speed: v }, v);
const drop = (h) => (a) => { a.y = h; a.onGround = false; a.vx = 3; };
// The drawn parts, and how far their skin reaches past the joint.
const TIPS = { head: [.1, .16], torso: [.1, 0], shoe: [.04, 0], forearm: [.035, -.27], shin: [.045, 0] };
/** Play one fall to the end with the real drawing; `each` sees every frame. */
function play(env, start, { heading = EAST, input = {}, each, seconds = 9 } = {}) {
  const people = new People(1), a = newAvatar([0, 0], heading, env); let t = 0, prev = null;
  const draw = () => { people.begin(t += DT); people.add({ id: 'local-avatar', x: a.x, y: a.y, z: a.z, heading: a.heading, anim: a.anim, body: a, floorAt: env.floorAt, blocked: env.blocked, t, look: [1, 2, 3, 4] }); people.end();
    return Object.fromEntries(Object.entries(TIPS).map(([n, [r, up]]) => [n, Array.from({ length: people.parts[n].count }, (_, i) => { people.parts[n].getMatrixAt(i, m); const v = new Vector3(0, up, 0).applyMatrix4(m); v.gap = v.y - r - env.floorAt(v.x, v.z); return v; })])); };
  const step = (more) => { avatarStep(a, { move: [0, 0], assist: true, ...more }, env, DT); return draw(); };
  for (let i = 0; i < 30; i++) prev = step();
  start(a);
  let was = false, i = 0;
  for (; i < seconds * 60; i++) { const now = step(input); was ||= a.knocked; each?.({ a, now, prev, t: i * DT }); prev = now; if (was && !a.knocked) break; }
  people.dispose();
  return { a, was, seconds: i * DT, end: prev };
}
const parts = (now) => Object.entries(now).flatMap(([n, l]) => l.map((v, i) => [`${n} ${i}`, v, n, i]));
const CASES = { 'a car at 6 m/s': [land(), car(6)], '10 m/s': [land(), car(10)], '15 m/s': [land(), car(15)], '22 m/s': [land(), car(22)], '15 m/s from behind': [land(), car(15), -EAST],
  'an explosion': [land(), (a) => knockAvatar(a, [6, 5, 2])], 'up a slope': [land(hill), car(15)], 'down stairs': [land(stairs), car(10)], 'into a wall': [land(flat, 3), car(15)], 'off a roof': [land(), drop(8)] };

for (const [name, [env, start, heading]] of Object.entries(CASES)) test(`thrown by ${name}: nothing goes into the ground, nothing jumps, and it ends on its feet`, () => {
  let deepest = 0, where = '', fastest = 0, which = '', flat = Infinity;
  const { a, was, end } = play(env, start, { heading, each: ({ a, now, prev, t }) => {
    if (!a.knocked) return;
    if (a.restT > .55 && !a.rise) flat = Math.min(flat, now.head[0].y - env.floorAt(now.head[0].x, 0));
    for (const [n, v, k, i] of parts(now)) {
      if (v.gap < deepest) { deepest = v.gap; where = `${n} at ${t.toFixed(2)} s`; }
      const own = v.distanceTo(prev[k][i]) / DT - Math.hypot(a.vx, a.vy, a.vz);
      if (own > fastest) { fastest = own; which = `${n} at ${t.toFixed(2)} s`; }
    }
  } });
  assert.ok(was && !a.knocked && a.onGround);
  assert.ok(deepest > -.06, `${-deepest * 100} cm into the ground: ${where}`);
  assert.ok(fastest < 20, `${fastest} m/s: ${which}`);
  assert.ok(flat < .45, `lies down: the head is ${flat} m up`);
  assert.ok(end.head[0].gap > 1.2 && end.shoe.every((v) => Math.abs(v.gap - .037) < .05), 'standing, both feet down');
});

test('a wall stops the arms and the head as well as the body', () => {
  play(land(flat, 3), car(15), { each: ({ a, now }) => { if (a.knocked) for (const [n, v] of parts(now)) assert.ok(v.x < 3.12, `${n} at ${v.x}`); } });
});

test('a hard drop ends on the ground, a smaller one on the feet, and a run rolls out of more', () => {
  const fall = (h, vx = 0) => { const a = newAvatar([0, 0], EAST, land()); Object.assign(a, { y: h, onGround: false, vx }); let hit = 0; for (let i = 0; i < 200 && !hit; i++) { avatarStep(a, { move: [vx ? 1 : 0, 0], run: true, assist: true }, land(), DT); hit = a.impact; } return { a, hit }; };
  assert.ok(!fall(6).a.knocked && fall(8).a.knocked);
  assert.ok(fall(8, 6).a.rolling && !fall(8, 6).a.knocked && fall(11, 6).a.knocked);
  assert.ok(Math.abs(fall(8).hit - Math.sqrt(2 * 9.81 * 8)) < .3, 'the landing still counts for its damage');
  const plain = newAvatar([0, 0], EAST, land()); Object.assign(plain, { y: 8, onGround: false });
  for (let i = 0; i < 120; i++) avatarStep(plain, {}, land(), DT);
  assert.ok(!plain.knocked, 'the plain body is as it was');
});

test('pushing the stick gets the player up sooner, and they face the way they lay', () => {
  const slow = play(land(), car(10)), eager = play(land(), car(10), { input: { move: [1, 0], run: true } });
  assert.ok(eager.seconds < slow.seconds - .5, `${eager.seconds} against ${slow.seconds} s`);
  assert.ok(eager.seconds < 2.6);
});

test('it runs the same at 20 frames a second as at 120', () => {
  const run = (dt) => { const b = newTumble(posePoints(pose(), EAST, 0, 0, 0)), a = { x: 0, y: 0, z: 0, vx: 0, vz: 0, onGround: true, rise: 0 }; throwTumble(b, [2, 1, 0], 3, .3); for (let t = 0; t < 3 - 1e-9; t += dt) stepTumble(b, a, land(), dt); return b; };
  const slow = run(1 / 20), fast = run(1 / 120);
  assert.ok(slow.asleep && fast.asleep, 'both come to rest');
  for (const b of [slow, fast]) { let top = 0; for (let i = 0; i < 13; i++) top = Math.max(top, b.x[3 * i + 1]); assert.ok(top < .62, `lying, ${top} m high`); }
  const before = Float64Array.from(slow.x); stepTumble(slow, { x: 0, y: 0, z: 0, vx: 0, vz: 0, onGround: true, rise: 0 }, land(), DT);
  assert.deepEqual(slow.x, before, 'and costs nothing more');
});

test('somebody who only goes down folds at the knees; someone first seen on the ground lies there already', () => {
  const people = new People(2), neck = (extra) => { const out = []; for (let i = 0; i < 90; i++) { people.begin(i * DT, { x: 3, y: 2, z: 3 }); people.add({ id: 9, anim: 'down', x: 0, y: 0, z: 0, heading: 0, floorAt: flat, t: i * DT, vx: 1, vz: 0, ...extra }); people.end(); people.parts.torso.getMatrixAt(0, m); out.push(new Vector3(0, .56, 0).applyMatrix4(m).y); } return out; };
  const shot = neck({});
  assert.ok(shot[2] > 1.2 && shot[12] > .6 && shot.at(-1) < .4, `${shot[2]}, ${shot[12]}, ${shot.at(-1)}`);
  const old = neck({ id: 10, body: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, knocked: true, onGround: true, knockT: 9, rise: 0, knockSpeed: 0 } });
  assert.ok(old[0] < .45, `${old[0]} m`);
  people.dispose();
});

test('a spec that is used again every frame draws the same as a new one, sliding, lying and walking on', () => {
  const again = new People(1), fresh = new People(1), kept = { id: 7, look: [1, 2, 3, 4], floorAt: flat };
  for (let i = 0; i < 240; i++) {
    const t = i * DT, down = t < 2, now = { anim: down ? 'down' : 'walk', x: Math.min(t, .6) * 3 + (down ? 0 : (t - 2) * 1.4), y: 0, z: 0, heading: EAST, vx: t < .6 ? 3 : down ? 0 : 1.4, vz: 0, t };
    const [a, b] = [[again, Object.assign(kept, now)], [fresh, { id: 7, look: [1, 2, 3, 4], floorAt: flat, ...now }]].map(([people, s]) => { people.begin(t, { x: 2, y: 2, z: 4 }); people.add(s); people.end(); people.parts.torso.getMatrixAt(0, m); return new Vector3().setFromMatrixPosition(m); });
    assert.ok(a.distanceTo(b) < 1e-9, `${a.distanceTo(b)} m apart at ${t.toFixed(2)} s`);
    assert.equal(kept.body, undefined);
  }
  again.dispose(); fresh.dispose();
});

for (const v of [0, 2, 4, 5, -2, -4, -5]) test(`the version for people far away stays on the ground too, thrown at ${v} m/s`, () => {
  const people = new People(1); let deepest = 0, where = '', floats = 0;
  for (let i = 0; i < 240; i++) {
    const t = i * DT, rise = Math.max(0, Math.min(1, (t - 2.4) / 1.2));
    people.begin(t); people.add({ id: 5, anim: rise < 1 ? 'down' : 'idle', x: 0, y: 0, z: 0, heading: 0, vx: 0, vz: v, rise, t, floorAt: flat, look: [1, 2, 3, 4] }); people.end(); // no camera: as far as can be
    let least = 9;
    for (const [n, [r, up]] of Object.entries(TIPS)) for (let k = 0; k < people.parts[n].count; k++) { people.parts[n].getMatrixAt(k, m); const gap = new Vector3(0, up, 0).applyMatrix4(m).y - r; least = Math.min(least, gap); if (gap < deepest) { deepest = gap; where = `${n} at ${t.toFixed(2)} s`; } }
    if (t > 1.2 && t < 2.4) floats = Math.max(floats, least);
  }
  people.dispose();
  assert.ok(deepest > -.03, `${-deepest * 100} cm into the ground: ${where}`);
  assert.ok(floats < .04, `lies ${floats * 100} cm above it`);
});
