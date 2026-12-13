import './three-register.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { layoutFor } from '../../public/golf/js/interiors.js';
import {
  castInterior, interiorFire, interiorSolids, personAlong, aimPoint, assistTarget, clearLine, propMaterial, targetable, bodyPart, capInterior,
} from '../../public/golf/js/interior-combat.js';

// A 10 x 8 m room: a partition at x = 0 from the south wall to z = 1 (open beyond), a window on
// the east wall, a doorway with a lintel in a short north partition, a low counter and a glass case.
const room = {
  size: [10, 8], height: 3, wallHeight: 3,
  walls: [[-5, -4, 5, -4], [5, -4, 5, 4], [5, 4, -5, 4], [-5, 4, -5, -4], [0, -4, 0, 1], [2, 4, 2, 2.6], [2, 1.4, 2, 1.2]],
  wallFinishes: ['paint', 'window', 'paint', 'paint', 'paint', 'paint', 'paint'],
  doors: [{ x: -3, z: 4, heading: 0, width: 1.2, exit: true }, { x: 2, z: 2, heading: Math.PI / 2, width: 1.2 }],
  props: [
    { kind: 'counter', x: -3, z: 0, w: 0.6, d: 2, h: 0.95, rot: 0 },
    { kind: 'display-case', x: 3, z: -2, w: 1, d: 0.6, h: 1.1, rot: 0 },
  ],
};
const rng = (seed = 1) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const adult = (id, x, z, extra = {}) => ({ id, x, z, y: 0, state: 'calm', ...extra });

test('bullets stop at walls, partitions and lintels and pass over low counters', () => {
  let hit = castInterior(room, [-4.5, 1.4, -2], [1, 0, 0]);
  assert.equal(hit.kind, 'wall');
  assert.ok(Math.abs(hit.point[0] + 0.075) < 1e-6, 'the partition face');
  assert.deepEqual(hit.normal, [-1, 0, 0]);
  // Chest height clears the 0.95 m counter; knee height does not.
  hit = castInterior(room, [-4.5, 1.4, 0], [1, 0, 0]);
  assert.equal(hit.kind, 'wall');
  hit = castInterior(room, [-4.5, 0.6, 0], [1, 0, 0]);
  assert.equal(hit.kind, 'prop');
  assert.equal(hit.solid.propKind, 'counter');
  assert.ok(Math.abs(hit.point[0] + 3.3) < 1e-6);
  // Through the doorway below the lintel, into the lintel above it.
  hit = castInterior(room, [1, 1.4, 2], [1, 0, 0]);
  assert.equal(hit.kind, 'glass', 'on to the east window');
  hit = castInterior(room, [1, 2.6, 2], [1, 0, 0]);
  assert.equal(hit.kind, 'wall', 'the lintel');
  assert.ok(Math.abs(hit.point[0] - 1.925) < 1e-6);
  // Floor, ceiling and the exit doorway (the only way out of the box).
  assert.equal(castInterior(room, [0, 1.4, 2], [0, -1, 0]).kind, 'floor');
  assert.equal(castInterior(room, [0, 1.4, 2], [0, 1, 0]).kind, 'ceiling');
  assert.equal(castInterior(room, [-3, 1.4, 3], [0, 0, 1]).kind, 'wall', 'the wall above and around a perimeter door is solid here');
});

test('the window and the glass case are breakable glass; materials follow the prop', () => {
  const hit = castInterior(room, [3, 1.4, 0], [1, 0, 0]);
  assert.equal(hit.material, 'glass');
  assert.equal(hit.solid.breakable, 'pane');
  const glass = castInterior(room, [3, 0.8, 1], [0, 0, -1]);
  assert.equal(glass.solid.breakable, 'case');
  assert.equal(propMaterial({ kind: 'fridge' }).breakable, 'cooler');
  assert.equal(propMaterial({ kind: 'shelf' }).breakable, 'goods');
  assert.equal(propMaterial({ kind: 'bar' }).breakable, 'bottles');
  assert.equal(propMaterial({ kind: 'tv' }).breakable, 'screen');
  assert.equal(propMaterial({ kind: 'sofa' }).material, 'fabric');
  assert.equal(propMaterial({ kind: 'something-new' }).material, 'wood');
  assert.equal(interiorSolids(room), interiorSolids(room), 'cached per layout');
});

test('people behind a wall cannot be shot; those in the open can; children never', () => {
  const behind = adult(1, 2, -2);
  assert.equal(personAlong([-4.5, 1.4, -2], [1, 0, 0], [behind], castInterior(room, [-4.5, 1.4, -2], [1, 0, 0]).t), null);
  let hits = interiorFire('pistol', [-4.5, 1.4, -2], [1, 0, 0], room, [behind], rng());
  assert.equal(hits.length, 1);
  assert.equal(hits[0].kind, 'world');
  const open = adult(2, 3.5, 2.5);
  hits = interiorFire('pistol', [-4, 1.4, 2.5], [1, 0, 0], room, [open], rng());
  assert.equal(hits[0].kind, 'person');
  assert.equal(hits[0].id, 2);
  assert.ok(hits[0].damage > 0);
  assert.equal(hits[0].part, 'torso');
  for (const child of [adult(3, 3.5, 2.5, { child: true }), adult(4, 3.5, 2.5, { protected: true }), adult(5, 3.5, 2.5, { state: 'gone' })]) {
    assert.equal(targetable(child), false);
    hits = interiorFire('pistol', [-4, 1.4, 2.5], [1, 0, 0], room, [child], rng());
    assert.ok(hits.every((h) => h.kind !== 'person'), 'never hit');
  }
});

test('a shotgun blast stops at the wall; a cowering person is a smaller target; a body on the floor can be hit', () => {
  const hits = interiorFire('shotgun', [-4.5, 1.4, -2], [1, 0, 0], room, [], rng(7));
  assert.ok(hits.length >= 6);
  for (const h of hits) assert.ok(h.point[0] <= -0.07, 'no pellet beyond the partition');
  const crouched = adult(6, 3.5, 2.5, { state: 'cower' });
  assert.equal(interiorFire('pistol', [-4, 1.6, 2.5], [1, 0, 0], room, [crouched], rng()).filter((h) => h.kind === 'person').length, 0);
  assert.equal(interiorFire('pistol', [-4, 0.8, 2.5], [1, 0, 0], room, [crouched], rng())[0].kind, 'person');
  const lying = adult(13, 3.5, 2.5, { state: 'down', heading: 0 });
  const down = [3.5 - 1, 0.17 - 1.4, 0];
  const l = Math.hypot(...down);
  assert.equal(interiorFire('pistol', [1, 1.4, 2.5], down.map((v) => v / l), room, [lying], rng())[0].kind, 'person');
  assert.equal(interiorFire('pistol', [-4, 1.4, 2.5], [1, 0, 0], room, [lying], rng())[0].kind, 'world', 'a level shot passes over');
  assert.equal(bodyPart(adult(7, 0, 0), [0, 1.65, 0]), 'head');
  assert.equal(bodyPart(adult(7, 0, 0), [0, 0.4, 0]), 'legs');
});

test('fists reach only the nearest adult in front with nothing solid between', () => {
  const front = adult(8, -4, -1.2);
  const across = adult(9, 0.5, -2);
  assert.equal(interiorFire('fist', [-4, 1.2, -2], [0, 0, 1], room, [front], rng())[0].id, 8);
  assert.equal(interiorFire('fist', [-0.5, 1.2, -2], [1, 0, 0], room, [across], rng()).length, 0, 'the partition is between');
  assert.equal(interiorFire('fist', [-4, 1.2, -2], [0, 0, 1], room, [{ ...front, child: true }], rng()).length, 0);
});

test('aim assist and the crosshair point find adults in clear sight only', () => {
  const target = adult(10, 3.5, 2.5), hidden = adult(11, 2.5, -2), child = adult(12, 3.5, 2.2, { child: true });
  const from = [-4, 1.4, 2.5];
  const east = Math.PI / 2; // heading +x
  assert.equal(assistTarget(room, from, east, [hidden, child, target]).person.id, 10);
  assert.equal(assistTarget(room, from, east, [hidden, child]), null);
  const at = aimPoint(room, from, [1, 0, 0], [target]);
  assert.ok(at[0] > 3 && at[0] < 3.5, 'the crosshair rests on the person');
  assert.equal(clearLine(room, [-4, 1.4, -2], [2, 1.4, -2]), false);
  assert.equal(clearLine(room, [-4, 1.4, 2.5], [4, 1.4, 2.5]), true);
});

/** A rotated rectangle footprint centred at (cx, cz). */
function box(cx, cz, w, d, a = 0) {
  const c = Math.cos(a), s = Math.sin(a);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, z]) => [cx + x * c - z * s, cz + x * s + z * c]);
}

test('in generated shops, offices and homes no shot leaves the room except through a doorway', () => {
  for (const kind of ['commercial', 'industrial', 'civic', 'house', 'apartments']) {
    for (const [w, d, a] of [[16, 11, 0.3], [24, 18, 1.1], [9, 7, 0]]) {
      const b = { id: 4242 + w, poly: box(100, 200, w, d, a), height: 4, kind };
      const layout = layoutFor(b, b.id);
      const [hw, hd] = layout.size.map((v) => v / 2);
      const [ex, ez] = layout.entry;
      for (let i = 0; i < 120; i++) {
        const t = (i / 120) * Math.PI * 2;
        const rd = [Math.sin(t), -0.04, -Math.cos(t)];
        const hit = castInterior(layout, [ex, 1.4, ez], rd, 200);
        assert.ok(hit, `${kind} ray ${i}`);
        assert.ok(Math.abs(hit.point[0]) <= hw + 1e-6 && Math.abs(hit.point[2]) <= hd + 1e-6, 'inside the box');
        if (hit.kind !== 'outside') continue;
        const door = layout.doors.some((dr) => {
          const ux = Math.cos(dr.heading), uz = Math.sin(dr.heading);
          const along = (hit.point[0] - dr.x) * ux + (hit.point[2] - dr.z) * uz;
          const across = Math.abs(-(hit.point[0] - dr.x) * uz + (hit.point[2] - dr.z) * ux);
          return Math.abs(along) <= dr.width / 2 + 0.08 && across < 0.3;
        });
        assert.ok(door, `${kind} ${w}x${d}: ray ${i} left the room at ${hit.point.map((v) => v.toFixed(2))} away from any door`);
      }
    }
  }
});

test('a cutaway room (2.6 m walls under a taller roof) is closed at its walls: nothing flies over a partition', () => {
  const open = { ...room, height: 4.5, wallHeight: 2.6, walls: room.walls.map((w) => [...w]) };
  // Aimed up from behind the partition: over the 2.6 m wall top before the room is closed...
  const up = [0.8, 0.6, 0];
  const l = Math.hypot(...up);
  const dir = up.map((v) => v / l);
  let hit = castInterior(open, [-2, 1.5, -2], dir);
  assert.ok(hit.kind === 'ceiling' && hit.point[0] > 0, 'passes over the partition');
  assert.equal(capInterior(open), 2.6);
  hit = castInterior(open, [-2, 1.5, -2], dir);
  assert.equal(hit.kind, 'ceiling');
  assert.ok(hit.point[0] < 0 && Math.abs(hit.point[1] - 2.6) < 1e-6, 'meets the ceiling on its own side');
  assert.equal(capInterior(open, 5), 2.6, 'never raised again');
});
