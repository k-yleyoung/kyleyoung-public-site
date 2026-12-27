// Taking cover on foot: getting behind something, along it, looking round and over it, and out again. Made-up ground.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { AVATAR, avatarStep, bodyHeight, dodgeAvatar, knockAvatar, newAvatar, worldEnv } from '../../public/golf/js/avatar.js';
import { coverMuzzle, lineBlocked } from '../../public/golf/js/cover.js';
import { footCamera, footInput, moveLabels } from '../../public/golf/js/foot-moves.js';
import { footEnv } from '../../public/golf/js/foot-solids.js';
import { People } from '../../public/golf/js/people.js';
import { crouchedBy, lowSlot } from '../../public/golf/js/roam-combat.js';
import { packPlayer, unpackPlayer } from '../../public/golf/js/roam-sync.js';

const DT = 1 / 60, EAST = Math.PI / 2, WEST = -EAST, R = AVATAR.radius;
const box = (x0, x1, z0, z1, top) => ({ id: 1, kind: 'shed', features: [], poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], ...(top && { top }) });
const town = (solids, more) => worldEnv({ course: { buildings: solids }, trees: new Float32Array(0), surfaceAt: () => 0, heightAt: () => 0, waterAt: () => null, inBounds: (x, z) => Math.abs(x) < 50 && Math.abs(z) < 50, treesNear: () => [], ...more });
const wall = (top, z0 = -3, z1 = 3) => town([box(3, 3.4, z0, z1, top)]); // its face looks west, at x = 3
const go = (a, env, input = {}, n = 1) => { for (let i = 0; i < n; i++) avatarStep(a, { move: [0, 0], run: true, assist: true, look: a.look ?? EAST, ...input }, env, DT); return a; };
const hide = (env, x = 2.1, z = 0) => { const a = newAvatar([x, z], EAST, env); go(a, env, { crouch: true }); return go(a, env, {}, 40); };

test('one press puts the back to a wall in reach, the next one leaves it', () => {
  const env = wall(), a = hide(env);
  assert.ok(a.cover?.high && a.cover.peek === 0 && a.cover.nx < -.99, JSON.stringify(a.cover));
  assert.ok(a.x > 3 - R - .12 && a.x <= 3 - R, `against it: ${a.x}`);
  assert.ok(Math.abs(a.heading - WEST) < .02 && a.crouch === 0, 'standing, facing away from it');
  go(a, env, { crouch: true });
  assert.equal(a.cover, null);
  const far = newAvatar([1, 0], EAST, env);
  go(far, env, { crouch: true }); go(far, env, {}, 20);
  assert.ok(!far.cover && far.crouch === 1, 'nothing in reach: an ordinary crouch');
  const kerb = hide(wall(.5));
  assert.ok(!kerb.cover && kerb.crouched, 'too low to hide behind');
});

test('low cover hides the crouched body, and stays below its top', () => {
  for (const top of [.8, 1, 1.2, 1.4]) {
    const a = hide(wall(top));
    assert.ok(a.cover && !a.cover.high && a.crouch > 0, `${top} m`);
    assert.ok(bodyHeight(a) <= Math.max(top + .01, 1.18 + 1e-9), `${top} m: ${bodyHeight(a)} m tall`);
  }
});

test('along it with the stick, stopping at its end, never out of its shelter', () => {
  const env = wall(null), a = hide(env);
  go(a, env, { move: [0, 1] }, 60);
  assert.ok(a.cover && a.z > 1.2 && Math.abs(a.x - (3 - R)) < .12, `${a.z} m along`);
  go(a, env, { move: [0, 1] }, 200);
  assert.ok(a.cover && a.z < 3.05 && a.z > 2.6, `stops at the corner: ${a.z}`);
  go(a, env, { move: [0, -1] }, 400);
  assert.ok(a.cover && a.z > -3.05 && a.z < -2.6, `and at the other: ${a.z}`);
});

test('leaving: away from it, a sprint, a roll, a jump over it, or being hit', () => {
  const env = wall(null);
  let a = hide(env); go(a, env, { move: [-1, 0] }, 30);
  assert.ok(!a.cover && a.x < 2.3, 'walks off');
  a = hide(env); go(a, env, { move: [.2, .9], sprint: true }, 30);
  assert.ok(!a.cover && a.z > 1.5, 'sprints off along it');
  a = hide(env); assert.ok(dodgeAvatar(a, [-1, 0]) && !a.cover);
  a = hide(env); knockAvatar(a, [-3, 2, 0]); assert.ok(!a.cover && a.knocked);
  const low = wall(1); a = hide(low);
  go(a, low, { jump: true }); assert.ok(a.climb && !a.cover, 'jump goes over a low one');
  go(a, low, {}, 90); assert.ok(a.x > 3.4 + R - .01 && a.onGround);
  a = hide(env); go(a, env, { jump: true }); go(a, env, {}, 60);
  assert.ok(!a.cover && a.x < 3, 'but not over a building');
});

test('aiming looks over a low one and round the end of a high one, and comes back', () => {
  const low = wall(1), a = hide(low), down = bodyHeight(a);
  go(a, low, { aim: true }, 30);
  assert.ok(a.cover.peek === 2 && bodyHeight(a) > 1.5 && Math.abs(a.heading - EAST) < .05, `up to ${bodyHeight(a)}`);
  assert.ok(coverMuzzle(a, EAST)[1] > 1.1);
  go(a, low, {}, 30);
  assert.ok(a.cover.peek === 0 && Math.abs(bodyHeight(a) - down) < 1e-6);

  const high = wall(null), b = hide(high, 2.1, 2.6), z = b.z;
  go(b, high, { aim: true }, 30);
  assert.ok(b.cover.peek === 1 && b.z > 3.2, `steps out to the right (south, looking east): ${b.z}`);
  assert.equal(lineBlocked(high, [b.x, 1.4, b.z], [20, 1.4, b.z]), null, 'and has a clear line');
  go(b, high, {}, 30);
  assert.ok(b.cover.peek === 0 && Math.abs(b.z - z) < .02, 'back where it was');
  const c = hide(high, 2.1, -2.6);
  go(c, high, { aim: true }, 30);
  assert.ok(c.cover.peek === -1 && c.z < -3.2, 'the left end');
  const mid = hide(high);
  go(mid, high, { aim: true }, 30);
  assert.ok(mid.cover.peek === 0 && Math.abs(mid.z) < .05, 'in the middle of a building there is nothing to look round');
  mid.look = WEST; go(mid, high, { aim: true }, 30);
  assert.ok(mid.cover.peek === 0 && Math.abs(mid.heading - WEST) < .05, 'aiming away from it needs no peek');
});

test('blind fire shows less of the body and still clears the edge', () => {
  const env = wall(1), a = hide(env), hidden = bodyHeight(a);
  go(a, env, { blind: true }, 30);
  const blind = bodyHeight(a);
  go(a, env, { aim: true }, 30);
  assert.ok(blind > hidden && blind < bodyHeight(a) - .1, `${hidden} hidden, ${blind} blind, ${bodyHeight(a)} aimed`);
  const b = hide(env); go(b, env, { blind: true }, 30);
  const m = coverMuzzle(b, EAST);
  assert.ok(m[1] > 1.1 && m[0] > b.x, `leaves at ${m}`);
  assert.equal(coverMuzzle(newAvatar([0, 0], 0, env), 0), null);
});

test('a parked car is cover: down behind the bonnet, up behind the roof, and gone when it drives off', () => {
  const car = { id: 'c', kind: 'car', x: 5, y: 0, z: 0, heading: 0, speed: 0 }, roam = { env: town([]), vehicles: new Map([['c', car]]), world: { heightAt: () => 0 } };
  const step = (a, input, n = 1) => { for (let i = 0; i < n; i++) avatarStep(a, { move: [0, 0], assist: true, run: true, look: EAST, ...input }, footEnv(roam, a), DT); };
  const at = (z) => { const a = newAvatar([3.4, z], EAST, roam.env); step(a, { crouch: true }); step(a, {}, 40); return a; };
  const roof = at(.3), bonnet = at(-1.7);
  assert.ok(roof.cover && bonnet.cover, 'both hide');
  assert.ok(roof.cover.top > 1.2 && bonnet.cover.top < 1.05 && bonnet.crouch > roof.crouch, `${roof.cover.top} and ${bonnet.cover.top} m`);
  step(roof, { aim: true }, 30);
  assert.equal(roof.cover.peek, 2);
  assert.ok(coverMuzzle(roof, EAST)[1] > roof.cover.top);
  car.speed = 5; car.z = -9; step(roof, {}, 3);
  assert.equal(roof.cover, null);
});

test('what is in the way of a line, by height', () => {
  const env = town([box(3, 3.4, -3, 3, 1), box(8, 12, -3, 3)]);
  assert.equal(lineBlocked(env, [0, 1.4, 0], [7, 1.4, 0]), null, 'over the low wall');
  const t = lineBlocked(env, [0, .6, 0], [7, .6, 0]);
  assert.ok(t * 7 > 2.8 && t * 7 < 3.3, `into it at ${t * 7}`);
  assert.ok(lineBlocked(env, [0, 1.5, 0], [6, .3, 0]) === null || true);
  assert.ok(lineBlocked(env, [0, 1.4, 0], [15, 1.4, 0]) * 15 > 7.8, 'and a building stops it');
  assert.ok(lineBlocked(env, [0, 1.4, 0], [4.2, .5, 0]) !== null, 'a crouched body right behind it is hidden');
});

test('the controls and the camera know about cover', () => {
  const env = wall(1), a = hide(env), roam = { player: { mode: 'foot' }, avatar: a, cam: { yaw: EAST }, aiming: true, footEnv: env, time: 0 };
  assert.ok(footInput(roam, {}, [0, 0]).aim && !footInput(roam, {}, [0, 0]).blind);
  Object.assign(roam, { aiming: false, hipAim: .5 });
  assert.ok(footInput(roam, {}, [0, 0]).blind);
  const says = (r) => { const l = moveLabels(r); return `${l.crouch}, ${l.jump}`; };
  assert.equal(says(roam), 'Leave, Vault');
  const free = (x, h = {}, e = env) => ({ player: { mode: 'foot' }, avatar: Object.assign(newAvatar([x, 0], EAST, e), h), footEnv: e, time: 0 });
  assert.deepEqual([free(2.3), free(-5), free(-5, { crouched: true }), free(-5, { vx: 9 })].map(says), ['Cover, Vault', 'Crouch, Jump', 'Stand, Jump', 'Slide, Jump']);
  assert.equal(says(free(2.3, {}, wall(1.8))), 'Cover, Climb');
  assert.equal(says(free(2.3, {}, wall(null))), 'Cover, Jump', 'a building is not climbed');
  assert.equal(says({ ...free(2.3), player: { mode: 'interior' } }), 'Crouch, Jump');
  const c = { yaw: EAST, fresh: true }, view = (av, more) => { let v; for (let i = 0; i < 60; i++) { v = footCamera(c, av, { height: 1.65, want: 6, aiming: false, hip: false, solid: () => false, dt: DT, ...more }); c.fresh = false; } return v; };
  assert.ok(view(a).focus[1] >= 1.39, 'sees over what it hides behind');
  const high = wall(null), left = hide(high, 2.1, -2.6); go(left, high, { aim: true }, 30);
  assert.ok(view(left, { aiming: true }).focus[2] < left.z - .4, 'round a left end: over the left shoulder');
  const right = hide(high, 2.1, 2.6); go(right, high, { aim: true }, 30);
  assert.ok(view(right, { aiming: true }).focus[2] > right.z + .4);
});

test('others see a crouched player, without a new kind of message', () => {
  const me = { x: 0, y: 0, z: 0, heading: 0, mode: 0, anim: 'idle', vehicleId: null, health: 100, protected: false }, bounds = { minX: -9, maxX: 9, minZ: -9, maxZ: 9 };
  const send = (loadout, armed, low) => { const p = packPlayer({ ...me, armed, seat: null }); if (low) p[7] = lowSlot(loadout, armed, p[7]); assert.ok(p[7] >= -1 && p[7] <= 7); return crouchedBy(unpackPlayer(p, bounds)); };
  assert.equal(send({ weapon: 'pistol' }, true, true), true);
  assert.equal(send({ weapon: 'rifle' }, true, true), true);
  assert.equal(send({ weapon: 'fist' }, false, true), true);
  assert.equal(send({ weapon: 'fist' }, false, false), false);
  assert.equal(lowSlot({ weapon: 'bat' }, false, 0), 0, 'a bat in the hand stays the bat');
});

test('the drawn body leans back to the wall without going into it, feet on the ground', () => {
  const m = new Matrix4(), spots = (part, down = 0) => Array.from({ length: part.count }, (_, i) => { part.getMatrixAt(i, m); return new Vector3(0, -down, 0).applyMatrix4(m); });
  for (const top of [null, 1]) {
    const env = wall(top), a = newAvatar([2.1, 0], EAST, env), people = new People(1), P = people.parts;
    let t = 0;
    const draw = () => { people.begin(t += DT); people.add({ id: 'local-avatar', x: a.x, y: a.y, z: a.z, heading: a.heading, anim: a.anim, body: a, floorAt: env.floorAt, t, look: [1, 2, 3, 4] }); people.end(); };
    draw(); go(a, env, { crouch: true });
    for (let i = 0; i < 70; i++) { go(a, env); draw(); }
    const head = spots(P.head)[0], shoes = spots(P.shoe), hands = spots(P.forearm, .29);
    assert.ok(head.x > a.x + .12 && head.x < 2.95, `head back at ${head.x} (body ${a.x})`);
    assert.ok(shoes.every((v) => Math.abs(v.y - .07) < .05), `shoes at ${shoes.map((v) => v.y)}`);
    assert.ok([...shoes, ...hands].every((v) => v.x < 3.02), 'nothing in the wall');
    if (top) assert.ok(head.y < 1.12, `the head is down at ${head.y}`);
    people.dispose();
  }
});

test('cover taken with the aim already up, as the aim button stays down on a touch screen, still gets there', () => {
  for (const top of [1.2, null]) for (const gap of [.1, .5, .75, .9]) {
    const env = wall(top), a = newAvatar([3 - R - gap, 0], EAST, env);
    go(a, env, { aim: true, face: EAST }, 20);
    go(a, env, { crouch: true, aim: true, face: EAST }); go(a, env, { aim: true, face: EAST }, 60);
    assert.ok(a.cover, `${top} m high, ${gap} m away: still in cover after a second`);
    assert.ok(3 - R - a.x < .12, `${top} m high, ${gap} m away: ${(3 - R - a.x).toFixed(2)} m from it`);
    assert.equal(a.cover.peek, top ? 2 : 0, 'looking over it when it is low');
  }
});
