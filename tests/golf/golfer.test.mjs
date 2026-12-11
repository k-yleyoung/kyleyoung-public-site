import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Triangle, Vector3 } from 'three';
import { CLUBS } from '../../public/golf/js/clubs.js';
import { makeGolfer } from '../../public/golf/js/golfer.js';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const part = (golfer, name) => golfer.group.getObjectByName(name);
const worldPoint = (golfer, name, point = V()) => part(golfer, name).localToWorld(point);

test('all bag clubs meet the ball and draw a distinct, bounded shape through one active mesh', () => {
  const golfer = makeGolfer(0xbb5269);
  const families = ['wood', 'iron', 'putter'];
  const clubSignatures = new Set();
  for (const { id } of CLUBS) {
    golfer.setClub(id);
    golfer.setSwing(0);
    golfer.group.updateMatrixWorld(true);
    const active = families.map(kind => part(golfer, kind)).filter(mesh => mesh.visible);
    assert.equal(active.length, 1, id);
    const mesh = active[0];
    const vertices = mesh.geometry.attributes.position;
    let closest = Infinity;
    const point = V(), ball = V(0, 0.02135, 0), triangle = new Triangle();
    for (let i = 0; i < vertices.count; i += 3) {
      triangle.a.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld);
      triangle.b.fromBufferAttribute(vertices, i + 1).applyMatrix4(mesh.matrixWorld);
      triangle.c.fromBufferAttribute(vertices, i + 2).applyMatrix4(mesh.matrixWorld);
      closest = Math.min(closest, triangle.closestPointToPoint(ball, point).distanceTo(ball));
    }
    assert.ok(closest >= 0.020 && closest < 0.024, id + ' has a face at the ball');
    mesh.geometry.computeBoundingBox();
    const gripAndHead = mesh.geometry.boundingBox.getSize(V());
    clubSignatures.add(gripAndHead.toArray().map(n => n.toFixed(4)).join(','));
  }
  assert.equal(clubSignatures.size, CLUBS.length);
  let calls = 0, triangles = 0;
  golfer.group.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    calls++;
    triangles += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
  });
  assert.ok(calls <= 17);
  assert.ok(triangles < 2500);
});

test('the golfer turns away in the backswing, transfers weight to the lead foot, and keeps both wrists on the grip', () => {
  const world = { heightAt: (x, z) => 0.17 * x - 0.09 * z + 3 };
  const golfer = makeGolfer(0xbb5269, world);
  golfer.place([5, world.heightAt(5, 8), 8], 0.74);
  const leadToe = () => worldPoint(golfer, 'lead shoe', V(0.121, 0.008, 0));
  const trailToe = () => worldPoint(golfer, 'trail shoe', V(0.121, 0.008, 0));
  const trailHeel = () => worldPoint(golfer, 'trail shoe', V(-0.13, 0.014, 0));
  const lead = leadToe(), trail = trailToe(), heel = trailHeel();
  assert.ok(Math.abs(lead.y - world.heightAt(lead.x, lead.z)) < 0.02);
  assert.ok(Math.abs(trail.y - world.heightAt(trail.x, trail.z)) < 0.02);
  for (const id of ['DR', '7I', 'LW', 'PT']) {
    golfer.setClub(id);
    for (const pose of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]) {
      golfer.setSwing(pose);
      for (const side of ['lead', 'trail']) {
        const wrist = worldPoint(golfer, side + ' forearm', V(0, 1, 0));
        const grip = worldPoint(golfer, side + ' hand');
        assert.ok(wrist.distanceTo(grip) < 1e-6, id + ' grip ' + pose);
        assert.ok(part(golfer, side + ' forearm').scale.y < 0.33);
      }
    }
  }
  golfer.setClub('DR');
  golfer.setSwing(-1);
  assert.equal(golfer.swingPose, -1);
  assert.ok(part(golfer, 'golfer torso').rotation.y < -0.55);
  assert.ok(part(golfer, 'golfer pelvis').position.z > 0.08);
  assert.ok(trailHeel().distanceTo(heel) < 1e-6);
  golfer.setSwing(1);
  assert.equal(golfer.swingPose, 1);
  assert.ok(part(golfer, 'golfer torso').rotation.y > 0.90);
  assert.ok(part(golfer, 'golfer pelvis').position.z < -0.10);
  assert.ok(leadToe().distanceTo(lead) < 1e-6);
  assert.ok(trailToe().distanceTo(trail) < 1e-6);
  assert.ok(trailHeel().y - heel.y > 0.16);

  golfer.setClub('PT');
  golfer.setSwing(0);
  const puttingHeel = trailHeel();
  golfer.setSwing(1);
  assert.ok(Math.abs(part(golfer, 'golfer torso').rotation.y) < 0.10);
  assert.ok(trailHeel().distanceTo(puttingHeel) < 1e-6);
});

test('changing clubs keeps the pose, caches the current club in each family, and releases replaced shapes', () => {
  const golfer = makeGolfer(0xbb5269);
  const driver = part(golfer, 'wood');
  let replaced = 0;
  driver.geometry.addEventListener('dispose', () => { replaced++; });
  golfer.setSwing(-0.8);
  golfer.setClub('LW');
  golfer.setClub('DR');
  assert.equal(golfer.swingPose, -0.8);
  assert.equal(replaced, 0);
  golfer.setClub('5W');
  assert.equal(driver.userData.clubId, '5W');
  assert.equal(replaced, 1);
  assert.equal(golfer.swingPose, -0.8);
  golfer.setSwing(2);
  assert.equal(golfer.swingPose, 1);
  golfer.setSwing(NaN);
  assert.equal(golfer.swingPose, 0);
});
