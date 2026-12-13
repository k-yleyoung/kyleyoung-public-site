import './three-register.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { FRIGHT_POSES, frightPose } from '../../public/golf/js/interior-poses.js';
import { genericOccupants, wantsOccupants } from '../../public/golf/js/interior-occupants.js';
import { layoutFor, interiorEnv } from '../../public/golf/js/interiors.js';
import * as gait from '../../public/golf/js/person-gait.js';
import { clearLine } from '../../public/golf/js/interior-combat.js';

/** Can someone walk from the entrance to (x, z)? A coarse flood fill over the open floor. */
function walkTo(layout, env, x, z) {
  const [W, D] = layout.size, cell = 0.25, nx = Math.ceil(W / cell), nz = Math.ceil(D / cell);
  const key = (px, pz) => Math.floor((pz + D / 2) / cell) * nx + Math.floor((px + W / 2) / cell);
  const goal = key(x, z), seen = new Set();
  let start = null;
  for (let r = 0; r < 2.5 && !start; r += 0.25) for (let a = 0; a < 16 && !start; a++) {
    const px = layout.entry[0] + Math.cos(a * Math.PI / 8) * r, pz = layout.entry[1] + Math.sin(a * Math.PI / 8) * r;
    if (Math.abs(px) < W / 2 && Math.abs(pz) < D / 2 && !env.blocked(px, pz, 0.22)) start = [px, pz];
  }
  const queue = [start];
  seen.add(key(...start));
  for (let h = 0; h < queue.length; h++) {
    const [px, pz] = queue[h];
    if (Math.abs(key(px, pz) - goal) <= 1 || Math.hypot(px - x, pz - z) < 0.4) return true;
    for (const [dx, dz] of [[cell, 0], [-cell, 0], [0, cell], [0, -cell]]) {
      const qx = px + dx, qz = pz + dz, k = key(qx, qz);
      if (Math.abs(qx) >= W / 2 || Math.abs(qz) >= D / 2 || seen.has(k) || env.blocked(qx, qz, 0.22)) continue;
      seen.add(k);
      queue.push([qx, qz]);
    }
  }
  return false;
}

const base = () => ({
  bodyY: 0, torsoRx: 0, torsoRy: 0.1, headRx: 0, headRy: 0.2, armL: [0.1, -0.1], armR: [0.1, 0.1], elbowL: 0.2, elbowR: 0.2,
  legL: [0, 0], legR: [0, 0], kneeL: 0, kneeR: 0, feet: [{ shoePitch: 0.1 }, { shoePitch: 0.1 }],
});

test('fright poses ease in and out over the pose people.js drew', () => {
  const person = { pose: 'hands-up', poseW: 0, prevPose: null, prevW: 0, seed: 3, clock: 1 };
  const pose = frightPose(person);
  let p = base();
  pose(p);
  assert.deepEqual(p.armL, [0.1, -0.1], 'no weight, no change');
  person.poseW = 1;
  p = base();
  pose(p);
  assert.ok(p.armL[0] > 2 && p.armR[0] > 2, 'both hands up');
  assert.ok(p.armL[1] < 0 && p.armR[1] > 0, 'spread outward');
  // Halfway into a crouch from hands up: between the two.
  Object.assign(person, { pose: 'cower', poseW: 0.5, prevPose: 'hands-up', prevW: 0.5 });
  p = base();
  pose(p);
  assert.ok(p.bodyY < -0.05 && p.bodyY > FRIGHT_POSES.cower.bodyY);
  for (const v of [p.bodyY, p.torsoRx, p.headRx, ...p.armL, ...p.armR, p.elbowL, p.elbowR, ...p.legL, ...p.legR, p.kneeL, p.kneeR]) {
    assert.ok(Number.isFinite(v));
  }
});

test('crouches keep the feet on the floor under the hips', () => {
  const T = gait.THIGH ?? 0.42, S = gait.SHIN ?? 0.43, HIP = gait.HIP_Y ?? 0.92, ANKLE = gait.ANKLE_Y ?? 0.077;
  for (const key of ['cower', 'duck']) {
    const { bodyY, legs: [a, k] } = FRIGHT_POSES[key];
    // Thigh pitched forward by a, shin folded back by k: the ankle's height and reach under the hip.
    const drop = T * Math.cos(a) + S * Math.cos(a - k);
    const reach = T * Math.sin(a) + S * Math.sin(a - k);
    assert.ok(Math.abs(HIP + bodyY - drop - ANKLE) < 0.01, `${key}: ankle on the floor`);
    assert.ok(Math.abs(reach) < 0.12, `${key}: feet under the body`);
    assert.ok(k > 1.5 && k < 2.9, `${key}: knees deeply bent`);
  }
  for (const [name, target] of Object.entries(FRIGHT_POSES)) {
    for (const v of Object.values(target).flat()) assert.ok(Number.isFinite(v), name);
  }
});

/** A rotated rectangle footprint centred at (cx, cz). */
function box(cx, cz, w, d, a = 0) {
  const c = Math.cos(a), s = Math.sin(a);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, z]) => [cx + x * c - z * s, cz + x * s + z * c]);
}

test('ordinary shops, workshops and offices get a clerk and a few adult customers clear of the furniture', () => {
  let total = 0, routes = 0;
  for (const kind of ['commercial', 'industrial', 'civic']) {
    for (const [w, d, a, id] of [[16, 11, 0.3, 501], [24, 18, 1.1, 502], [9, 7, 0, 503], [30, 22, 0.7, 504]]) {
      const b = { id, poly: box(300, 100, w, d, a), height: 4, kind };
      const layout = layoutFor(b, id);
      const env = interiorEnv(layout);
      assert.equal(wantsOccupants(layout), true);
      const cast = genericOccupants(layout, env.blocked, { seed: id });
      assert.deepEqual(cast, genericOccupants(layout, env.blocked, { seed: id }), 'deterministic');
      assert.ok(cast.length >= 1 && cast.length <= 4, `${kind} ${w}x${d}: ${cast.length}`);
      total += cast.length;
      const staff = cast.filter((o) => o.role === 'staff');
      assert.ok(staff.length <= 1);
      for (const o of cast) {
        assert.ok(['staff', 'patron'].includes(o.role), 'adults only');
        assert.equal(env.blocked(o.x, o.z, 0.25), false, `${kind}: ${o.role} at ${o.x.toFixed(2)}, ${o.z.toFixed(2)}`);
        assert.ok(Number.isFinite(o.heading) && Array.isArray(o.look));
        const [ex, ez] = layout.entry;
        assert.ok(Math.hypot(o.x - ex, o.z - ez) > 2, 'the doorway stays clear');
        assert.ok(walkTo(layout, env, o.x, o.z), `${kind} ${w}x${d}: ${o.role} can be reached from the door`);
      }
      for (const o of staff.filter((s) => s.counter)) {
        const desk = layout.props.filter((p) => /counter|desk|bar|case|pass/.test(p.kind))
          .sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z))[0];
        assert.ok(desk && Math.hypot(desk.x - o.x, desk.z - o.z) < Math.max(desk.w, desk.d) / 2 + 1.2, 'the clerk stands at a counter');
        assert.ok(clearLine(layout, [o.x, 1.6, o.z], [desk.x, 1.6, desk.z]), 'no wall between the clerk and the counter');
      }
      for (let i = 0; i < cast.length; i++) for (let j = i + 1; j < cast.length; j++) {
        assert.ok(Math.hypot(cast[i].x - cast[j].x, cast[i].z - cast[j].z) > 1, 'not on top of each other');
      }
      // Browsers drift along their shelf: every spot clear, reachable, and a straight walk from the last.
      for (const o of cast.filter((c) => c.route)) {
        assert.deepEqual(o.route[0].slice(0, 2), [o.x, o.z]);
        routes++;
        for (let k = 1; k < o.route.length; k++) {
          const [x, z, h] = o.route[k], [px, pz] = o.route[k - 1];
          assert.equal(env.blocked(x, z, 0.3), false);
          assert.ok(Number.isFinite(h) && walkTo(layout, env, x, z));
          for (let f = 0.1; f < 1; f += 0.1) assert.equal(env.blocked(px + (x - px) * f, pz + (z - pz) * f, 0.28), false, 'a clear walk');
          for (const other of cast) if (other !== o) assert.ok(Math.hypot(other.x - x, other.z - z) > 1, 'clear of the others');
        }
      }
    }
  }
  assert.ok(total >= 24);
  assert.ok(routes >= 4, `browsing routes: ${routes}`);
});

test('homes, clubs and venues that draw their own people get no generic occupants', () => {
  const home = layoutFor({ id: 7, poly: box(0, 0, 12, 9), height: 3, kind: 'house' }, 7);
  assert.equal(wantsOccupants(home), false);
  assert.deepEqual(genericOccupants(home, interiorEnv(home).blocked), []);
  assert.equal(wantsOccupants({ kind: 'commercial', nightclub: 'glow' }), false);
  assert.equal(wantsOccupants({ kind: 'commercial', venue: 'supercenter' }), false);
  assert.equal(wantsOccupants({ kind: 'commercial', kingdom: {} }), false);
  assert.equal(wantsOccupants({ kind: 'clubhouse' }), false);
});
