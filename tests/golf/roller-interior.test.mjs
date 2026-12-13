import './three-register.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ROLLER_ID, rollerLayout } from '../../public/golf/js/roller-interior.js';
import { buildRoller } from '../../public/golf/js/roller-view.js';

const building = { id: 235620253, poly: [[77.24,1620.46],[77.08,1592.89],[74.18,1592.9],[74.14,1587.13],[92.17,1587.02],[92.37,1620.36]],
  kind: 'commercial', venue: 'roller rink', venueKey: 'roller', door: [84.8,1621.2,0] };
const frame = { origin: [84.75,1603.74], angle: 0, cx: 84.75, cz: 1603.74, L: 14.5, D: 32.6 };
const layout = rollerLayout(building, frame);

// Distance from point to segment.
const segDist = (px, pz, [ax, az, bx, bz]) => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
};
const inProp = (x, z, p, pad = 0) => Math.abs(x - p.x) < p.w / 2 + pad && Math.abs(z - p.z) < p.d / 2 + pad;

test('identity, frame and profile are exact', () => {
  assert.equal(layout.id, ROLLER_ID);
  assert.equal(layout.profile, 'roller');
  assert.equal(layout.venue, 'roller rink');
  assert.equal(layout.noWeapons, false); // weapons may be drawn in every interior but a school's (owner decision, Dec 2026)
  assert.deepEqual(layout.frame, { origin: [84.75,1603.74], angle: 0 });
  assert.ok(Math.abs(layout.size[0] - 14.5) < 1e-9 && Math.abs(layout.size[1] - 32.6) < 1e-9);
});

test('south entry is aligned with the door, has clearance and an exit', () => {
  const door = layout.doors[0];
  assert.equal(door.exit, true);
  assert.ok(Math.abs(door.x - .05) < .01 && door.z === 16.3 && door.width >= 1.5);
  assert.equal(layout.entry[2], 0);
  assert.ok(Math.abs(layout.entry[0] - door.x) < 1e-9 && layout.entry[1] < 16.3 && layout.entry[1] > 14.5);
  for (const w of layout.walls) assert.ok(segDist(layout.entry[0], layout.entry[1], w) > .6, 'entry clear of colliders');
  for (let z = 10; z < 16.2; z += .25) for (const p of layout.props) assert.ok(!inProp(door.x, z, p, .5), `${p.kind} blocks entry lane`);
  // the doorway itself is open in the collider set
  for (const w of layout.walls) assert.ok(segDist(door.x, door.z, w) > door.width / 2 - .01);
});

test('rink bounds are clear floor and reachable through a broad centred barrier gap', () => {
  const { rink, roller } = layout;
  assert.ok(rink.x1 - rink.x0 > 12.5 && rink.z1 - rink.z0 > 24);
  for (const p of layout.props) {
    const overlap = p.x + p.w / 2 > rink.x0 && p.x - p.w / 2 < rink.x1 && p.z + p.d / 2 > rink.z0 && p.z - p.d / 2 < rink.z1;
    assert.ok(!overlap, `${p.kind} intrudes into rink`);
  }
  for (const w of layout.walls) {
    assert.ok(segDist((rink.x0 + rink.x1) / 2, (rink.z0 + rink.z1) / 2, w) > 6);
    for (const [x, z] of [[rink.x0, rink.z0], [rink.x1, rink.z1], [rink.x0, rink.z1], [rink.x1, rink.z0]])
      assert.ok(segDist(x, z, w) >= .5, 'rink corner clear of walls');
  }
  assert.ok(roller.gapHalf * 2 >= 3);
  for (let x = -1.3; x <= 1.3; x += .1) for (const w of layout.walls) assert.ok(segDist(x, roller.barrierZ, w) > .25);
  for (let z = roller.barrierZ - 1; z < 16; z += .2) for (const p of layout.props) assert.ok(!inProp(0, z, p, 1.0));
});

test('rental counter is a reachable counter prop in the front strip', () => {
  const counter = layout.props.find(p => p.kind === 'counter');
  assert.ok(counter && counter.z > layout.roller.barrierZ && counter.h > .9 && counter.h < 1.2);
  const serve = [layout.roller.counter.serveX, counter.z];
  for (const p of layout.props) assert.ok(!inProp(serve[0], serve[1], p, .2), `serve spot blocked by ${p.kind}`);
  for (const w of layout.walls) assert.ok(segDist(serve[0], serve[1], w) > .6);
  assert.ok(layout.props.some(p => p.kind === 'skate-cubbies') && layout.props.some(p => p.kind === 'rental-skates'));
});

test('buildRoller renders a self-contained finite group headlessly', () => {
  const group = buildRoller(layout);
  assert.ok(group instanceof THREE.Group);
  assert.deepEqual(group.userData.rink, layout.rink);
  let tris = 0, lights = 0;
  group.traverse(o => {
    if (o.isLight) lights++;
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    assert.ok(pos.count > 0, o.name);
    tris += pos.count / 3;
    for (let i = 0; i < pos.array.length; i++) assert.ok(Number.isFinite(pos.array[i]), o.name);
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox;
    assert.ok(b.min.x > -7.6 && b.max.x < 7.6 && b.min.z > -16.7 && b.max.z < 16.7 && b.min.y > -.05 && b.max.y < 5.6, o.name);
  });
  assert.ok(tris > 5000 && tris < 200000, `triangles ${tris}`);
  assert.ok(lights >= 3 && lights <= 6);
  assert.ok(group.getObjectByName('interior-lit'));
});
