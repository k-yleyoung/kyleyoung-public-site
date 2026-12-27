// Going over and onto things on foot: fences, low walls, parked cars and truck beds, and everything that must stay
// closed. Made-up ground; climb-town.test.mjs tries the real fences.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { AVATAR, avatarStep, knockAvatar, newAvatar, worldEnv } from '../../public/golf/js/avatar.js';
import { carSurfaces } from '../../public/golf/js/car-body.js';
import { planClimb } from '../../public/golf/js/climb.js';
import { footEnv } from '../../public/golf/js/foot-solids.js';
import { People } from '../../public/golf/js/people.js';

const DT = 1 / 60, EAST = Math.PI / 2, R = AVATAR.radius;
const box = (x0, x1, z0, z1, top, more) => ({ id: 1, kind: 'shed', features: [], poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], ...(top && { top }), ...more });
const land = (solids, more = {}) => ({ course: { buildings: solids }, trees: new Float32Array(0), surfaceAt: () => 0, heightAt: () => 0, waterAt: () => null, inBounds: (x, z) => Math.abs(x) < 50 && Math.abs(z) < 50, treesNear: () => [], ...more });
const town = (solids, more) => worldEnv(land(solids, more));
/** Run east at what stands at x = 3 and press jump at `at`; every frame's body is checked against the solids it is beside. */
function over(env, { speed = { run: true }, at = 2, frames = 240, until = null, x = 0 } = {}) {
  const a = newAvatar([x, 0], EAST, env), seen = { kinds: new Set(), top: 0, a, deep: 0 };
  let asked = false;
  for (let i = 0; i < frames; i++) {
    const jump = !asked && a.x >= at; asked ||= jump;
    avatarStep(a, { move: until != null && a.x >= until ? [0, 0] : [1, 0], assist: true, ...speed, jump }, env, DT);
    if (a.climb) seen.kinds.add(a.climb.kind);
    seen.top = Math.max(seen.top, a.y);
    if (!a.climb && env.blocked(a.x, a.z, R - .02, a.y)) seen.deep++;
  }
  return seen;
}

test('a low fence is vaulted at a run, a tall one climbed, a taller one stays shut', () => {
  const fence = (h) => town([box(3, 3.15, -8, 8, h)]);
  for (const h of [.6, .9, 1.1]) {
    const { a, kinds, deep } = over(fence(h));
    assert.deepEqual([...kinds], ['vault'], `${h} m`);
    assert.ok(a.x > 10 && a.onGround && a.y === 0 && deep === 0, `${h} m: at ${a.x}`);
  }
  for (const h of [1.3, 1.8, 2.15]) {
    const { a, kinds, deep } = over(fence(h));
    assert.deepEqual([...kinds], ['climb'], `${h} m`);
    assert.ok(a.x > 8 && a.onGround && a.y === 0 && deep === 0, `${h} m: at ${a.x}`);
    assert.ok(a.impact < 5, `${h} m: comes down gently (${a.impact} m/s)`);
  }
  const { a, kinds } = over(fence(2.4));
  assert.ok(kinds.size === 0 && a.x < 3 - R + 1e-6, 'too high');
  assert.ok(over(fence(.9), { speed: { run: false } }).a.x > 4, 'at a walk too');
  assert.ok(over(fence(1.8), { x: 2.4, at: 2.4 }).a.x > 4, 'and from a standstill beside it');
});

test('a vault keeps the pace, a climb takes about a second', () => {
  const time = (h, speed) => { const env = town([box(3, 3.15, -8, 8, h)]), a = newAvatar([-6, 0], EAST, env); let n = 0, least = 99, out = 0, asked = false;
    for (let i = 0; i < 300; i++) { const jump = !asked && a.x > 1.9; asked ||= jump; const was = !!a.climb; avatarStep(a, { move: [1, 0], assist: true, run: true, ...speed, jump }, env, DT);
      if (a.climb) { n++; least = Math.min(least, Math.hypot(a.vx, a.vz)); } else if (was) out = Math.hypot(a.vx, a.vz); } return { s: n * DT, least, out }; };
  const run = time(1, {}), sprint = time(1, { sprint: true }), climb = time(1.8, {});
  assert.ok(run.s < .45 && run.least > 3.6 && run.out > 5, JSON.stringify(run));
  assert.ok(sprint.s < .45 && sprint.out > 7, JSON.stringify(sprint));
  assert.ok(climb.s > .7 && climb.s < 1.35, JSON.stringify(climb));
});

test('what has no height is never climbed: buildings, trees, parapets, the edge of town', () => {
  assert.equal(over(town([box(3, 9, -8, 8)])).kinds.size, 0, 'a building');
  assert.ok(over(town([box(3, 9, -8, 8)])).a.x < 3 - R + 1e-6);
  // A fence right in front of a wall, a wall a body's width behind it, and one with room to stand between.
  for (const [gap, may] of [[0, false], [.5, false], [1.2, true]]) {
    const { a } = over(town([box(3, 3.15, -8, 8, 1.2), box(3.15 + gap, 9, -8, 8)]), { until: 3.4 });
    assert.equal(a.x > 3.15, may, `${gap} m between fence and wall: at ${a.x}`);
    assert.ok(a.x < 3.15 + gap - R + 1e-6, 'never in the building');
  }
  const tree = land([box(3, 3.15, -8, 8, 1.2)], { trees: [3.6, 0, 9, 0, 0], treesNear: () => [0] });
  assert.equal(over(worldEnv(tree)).kinds.size, 0, 'a trunk where the feet would land');
  assert.equal(over(town([box(3, 3.15, -8, 8, 1.2)], { bridgeGuardAt: (x) => x > 2.6 && x < 3.4 })).kinds.size, 0, 'a parapet');
  assert.equal(over(town([box(3, 3.15, -8, 8, 1.2)], { inBounds: (x) => x < 3.5 })).kinds.size, 0, 'the edge of the town');
  assert.equal(planClimb({ x: 2.6, y: 0, z: 0, vx: 0, vz: 0 }, [1, 0], { blocked: () => true }, R), null, 'a room without heights');
});

test('no deep drop on the far side, and a corner is not climbed', () => {
  const cliff = (d) => town([box(3, 3.15, -8, 8, 1.2)], { heightAt: (x) => (x > 3.1 ? -d : 0) });
  assert.equal(over(cliff(2)).kinds.size, 1);
  assert.equal(over(cliff(4)).kinds.size, 0);
  const env = town([box(3, 3.15, .2, 8, 1.2)]);
  assert.ok(over(env).a.x > 5, 'past the end of a fence there is nothing to climb');
});

test('a wide low wall or a table is stood on, a narrow fence never is', () => {
  const { a, kinds } = over(town([box(3, 7, -4, 4, .8)]), { until: 3.4 });
  assert.ok(kinds.has('onto') && Math.abs(a.y - .8) < 1e-6 && a.onGround, `on top at ${a.y}`);
  const off = over(town([box(3, 7, -4, 4, .8)]));
  assert.ok(off.a.x > 9 && off.a.y === 0, 'and walked off at the other side');
  assert.ok(over(town([box(3, 3.7, -4, 4, .8)])).kinds.has('vault'), 'a table is vaulted at a run');
  const low = over(town([box(3, 7, -4, 4, .4)]), { until: 3.6 });
  assert.ok(low.kinds.size === 0 && Math.abs(low.a.y - .4) < 1e-6, 'an ordinary jump is enough for a kerb-high wall');
  const env = town([box(3, 3.15, -8, 8, 1)]), b = newAvatar([3.07, 0], EAST, env, 3);
  for (let i = 0; i < 200; i++) avatarStep(b, { move: [0, 0], assist: true }, env, DT);
  assert.ok(b.y === 0 && !env.blocked(b.x, b.z, R, 0), `falls to one side of a fence, not on it: ${b.x}, ${b.y}`);
  const both = town([box(3, 3.15, -8, 8, 1), box(5, 9, -8, 8)]);
  assert.ok(both.blocked(3, 0, .1) && both.blocked(3, 0, .1, 0) && !both.blocked(3, 0, .1, 1) && both.blocked(6, 0, .1, 50));
  assert.ok(both.topAt(3, 0, .1, 0) === 1 && both.topAt(6, 0, .1, 0) === Infinity && both.topAt(0, 0, .1, 0) === null);
});

const parked = (kind, more = {}) => ({ id: 'mine', kind, x: 6, y: 0, z: 0, heading: 0, speed: 0, ...more });
const street = (...vehicles) => ({ env: town([]), vehicles: new Map(vehicles.map((v, i) => [i, v])), world: { heightAt: () => 0 } });
/** As over(), at a vehicle broadside (heading 0, we come from the west) or from its tail or nose. */
function at(v, { from = [2, 0], dir = [1, 0], jumps = [0], frames = 260, stopOn = true } = {}) {
  const roam = street(v), a = newAvatar(from, Math.atan2(dir[0], -dir[1]), roam.env), out = { a, kinds: [], top: 0, jolt: 0, deep: 0 };
  let next = 0, wait = 0;
  for (let i = 0; i < frames; i++) {
    const env = footEnv(roam, a), before = [a.x, a.z], ahead = env.blocked(a.x + dir[0] * .3, a.z + dir[1] * .3, R, a.y);
    const jump = !a.climb && a.onGround && ahead && next < jumps.length && ++wait > jumps[next];
    if (jump) { next++; wait = 0; }
    const stop = stopOn && next >= jumps.length && !a.climb && a.y > .3;
    const climbing = !!a.climb;
    avatarStep(a, { move: stop ? [0, 0] : dir, assist: true, run: true, jump }, env, DT);
    if (a.climb && !climbing) out.kinds.push(a.climb.kind);
    if (!a.climb && !climbing) out.jolt = Math.max(out.jolt, Math.hypot(a.x - before[0], a.z - before[1]));
    out.top = Math.max(out.top, a.y);
  }
  return out;
}

test('parked cars: over the bonnet, up onto the roof, into a truck bed, and never through', () => {
  const bonnet = at(parked('car'), { from: [2, -1.6], stopOn: false });
  assert.ok(['vault', 'onto'].includes(bonnet.kinds[0]) && bonnet.a.x > 8 && bonnet.a.y === 0, `${bonnet.kinds} ends at ${bonnet.a.x}`);
  const roof = at(parked('car'), { from: [2, .3] });
  assert.ok(roof.kinds[0] === 'onto' && roof.a.y > 1.25 && roof.a.y < 1.5 && Math.abs(roof.a.x - 6) < .75, `${roof.kinds} at ${roof.a.x}, ${roof.a.y}`);
  const bed = at(parked('pickup'), { from: [6, 6], dir: [0, -1] });
  assert.ok(bed.kinds[0] === 'onto' && Math.abs(bed.a.y - .98) < .03 && bed.a.z > 1.2 && bed.a.z < 2.8, `in the bed: ${bed.kinds} ${bed.a.z}, ${bed.a.y}`);
  const van = at(parked('truck'), { from: [2, 2] });
  assert.ok(van.kinds.length === 0 && van.a.x < 6 - 1 - R, 'the box of a truck is too high');
  for (const run of [bonnet, roof, bed]) assert.ok(run.jolt < .3, `no jerk over ${run.jolt} m in a frame`);
});

test('walking off a car roof ends beside the car, on the ground', () => {
  for (const dir of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const run of [true, false]) {
    const roam = street(parked('car')), a = newAvatar([6, .3], 0, footEnv(roam, { x: 6, y: 1.42, z: .3 }), 1.44);
    let jolt = 0;
    for (let i = 0; i < 260; i++) { const env = footEnv(roam, a), b = [a.x, a.z]; avatarStep(a, { move: dir, assist: true, run }, env, DT); jolt = Math.max(jolt, Math.hypot(a.x - b[0], a.z - b[1])); }
    assert.ok(a.y === 0 && a.onGround && !a.stuck, `${dir} ${run ? 'run' : 'walk'}: at ${a.x}, ${a.y}, ${a.z}`);
    assert.ok(jolt < .3, `${dir} ${run ? 'run' : 'walk'}: ${jolt} m in one frame`);
  }
});

test('every road model has a bonnet below its roof and nothing open between', () => {
  for (const name of ['compact', 'midsize', 'hatchback', 'evsedan', 'smallcross', 'police', 'midsuv', 'minivan', 'offroad', 'fullsize', 'crewcab', 'lifted', 'extcab', 'pickup_mid', 'service', 'flatbed', 'van', 'box', 'semi', 'roma', 'db12', 'sti', 'miata']) {
    const s = carSurfaces(name), all = s.map((b) => [b.z0, b.z1]).sort((a, b) => a[0] - b[0]);
    assert.ok(s.every((b) => b.z1 > b.z0 && b.y0 > .5 && b.y1 > .5 && b.half > 0 && b.y0 < 4.2), name);
    let end = all[0][1]; for (const [a, b] of all) { assert.ok(a <= end + .2, `${name}: a gap at ${end}`); end = Math.max(end, b); }
    assert.ok(s[0].y1 < s[3].y0, `${name}: ${s[0].y1} against ${s[3].y0}`);
    assert.equal(carSurfaces(name), s, 'worked out once');
  }
});

test('being hit ends a climb, and the body falls from there', () => {
  const env = town([box(3, 3.15, -8, 8, 1.8)]), a = newAvatar([2.4, 0], EAST, env);
  avatarStep(a, { move: [1, 0], assist: true, jump: true }, env, DT);
  for (let i = 0; i < 40; i++) avatarStep(a, { move: [1, 0], assist: true }, env, DT);
  assert.ok(a.climb && a.y > .3);
  knockAvatar(a, [-4, 1, 0]);
  assert.ok(!a.climb && a.knocked);
  for (let i = 0; i < 600; i++) avatarStep(a, {}, env, DT);
  assert.ok(!a.knocked && a.y === 0 && a.x < 3 - R + 1e-6);
});

const m = new Matrix4();
const spots = (part, down = 0) => Array.from({ length: part.count }, (_, i) => { part.getMatrixAt(i, m); return new Vector3(0, -down, 0).applyMatrix4(m); });

test('the drawn hands take the edge, and the feet go over it, not through', () => {
  for (const h of [.9, 1.1, 1.5, 1.9]) {
    const env = town([box(3, 3.15, -8, 8, h)]), a = newAvatar([0, 0], EAST, env), people = new People(1), P = people.parts;
    let t = 0, near = 9, asked = false, through = 0, was = null, jump = 0;
    for (let i = 0; i < 200; i++) {
      const press = !asked && a.x >= 2; asked ||= press;
      avatarStep(a, { move: [1, 0], run: true, assist: true, jump: press }, env, DT);
      people.begin(t += DT);
      people.add({ id: 'local-avatar', x: a.x, y: a.y, z: a.z, heading: a.heading, anim: a.anim, body: a, floorAt: env.floorAt, t, look: [1, 2, 3, 4] });
      people.end();
      const hands = spots(P.forearm, .29), shoes = spots(P.shoe), head = spots(P.head)[0];
      if (a.climb) {
        for (const v of hands) near = Math.min(near, Math.hypot(v.x - 3, v.y - h));
        for (const v of [...shoes, ...spots(P.shin), ...spots(P.torso)]) if (v.x > 3.02 && v.x < 3.13) through = Math.max(through, h - v.y);
      }
      if (was && asked) jump = Math.max(jump, Math.abs(head.y - was));
      was = head.y;
    }
    assert.ok(near < .09, `${h} m: the nearest hand comes within ${near} m of the edge`);
    assert.ok(through < .12, `${h} m: a foot ${through} m under the top`);
    assert.ok(jump < .14, `${h} m: the head moves up to ${jump} m in a frame`);
    people.dispose();
  }
});
