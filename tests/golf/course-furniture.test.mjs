import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Color, Matrix4, ShaderLib, Vector3 } from 'three';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildCourseFurniture } from '../../public/golf/js/course-furniture.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { COUNTRY_CLUB, GREEN_HILLS_COURSE } from '../../public/golf/js/golf-courses.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { CUP_RADIUS } from '../../public/golf/js/physics.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { planTeeBoards } from '../../public/golf/js/tee-boards.js';
import { WEST_CHILLICOTHE } from '../../public/golf/js/west-area.js';
import { loadWorld } from '../../public/golf/js/world.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const disk = async url => new Response(await readFile(new URL(url)));

test('both courses batch surveyed pins and tee markers while preserving their positions and the physics cup diameter', async () => {
  const world = await loadWorld(root.href, null, disk, GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE);
  const night = { value: 0.35 };
  const furniture = buildCourseFurniture(world, { uNight: night });
  try {
    const [poles, cloth, cups, tees] = furniture.group.children;
    const courses = [world.course, ...world.course.golfCourses];
    const holes = courses.flatMap(course => course.holes);
    assert.ok([poles, cloth, cups, tees].every(mesh => mesh.isInstancedMesh));
    assert.deepEqual([poles.count, cloth.count, cups.count, tees.count],
      [holes.length, holes.length, holes.length, holes.reduce((n, hole) => n + 2 * hole.tees.length, 0)]);
    assert.equal(cups.material.uniforms.uNight, night);
    const vertices = cups.geometry.attributes.position;
    for (let i = 1; i < vertices.count; i++) {
      const radius = Math.hypot(vertices.getX(i), vertices.getZ(i));
      assert.ok(Math.abs(radius - CUP_RADIUS) < 1e-7);
    }

    furniture.setPins(2, COUNTRY_CLUB);
    const matrix = new Matrix4();
    const point = new Vector3();
    const slope = new Vector3();
    const north = new Vector3(0, 1, 0);
    for (const [i, flag] of furniture.flags.entries()) {
      const variant = flag.courseId === COUNTRY_CLUB ? 1 : 0;
      const [x, z] = flag.hole.pins[variant] ?? flag.hole.pins[0];
      const y = world.heightAt(x, z);
      assert.deepEqual(flag.position.toArray(), [x, y, z]);
      assert.equal(cloth.geometry.attributes.aPinPattern.getX(i), variant);
      poles.getMatrixAt(i, matrix);
      assert.ok(point.setFromMatrixPosition(matrix).distanceTo(flag.position) < 0.0002);
      cups.getMatrixAt(i, matrix);
      slope.fromArray(world.normalAt(x, z)).normalize();
      assert.ok(point.setFromMatrixPosition(matrix).distanceTo(flag.position.clone().addScaledVector(slope, 0.009)) < 0.0002);
      assert.ok(north.clone().transformDirection(matrix).dot(slope) > 0.99999);
    }

    let marker = 0;
    const paint = new Color();
    for (const course of courses) for (const hole of course.holes) for (const tee of hole.tees) {
      const [x, z] = tee.pos;
      const next = (tee.path ?? hole.path)[1];
      const dx = next[0] - x, dz = next[1] - z, length = Math.hypot(dx, dz);
      for (const side of [-1, 1]) {
        const a = x - dz / length * 1.9 * side, b = z + dx / length * 1.9 * side;
        tees.getMatrixAt(marker, matrix);
        tees.getColorAt(marker++, paint);
        assert.ok(point.setFromMatrixPosition(matrix).distanceTo(new Vector3(a, world.heightAt(a, b), b)) < 0.004);
        const officialSet = course.teeSets?.find(s => s.id === tee.set);
        assert.equal(paint.getHexString(), officialSet ? officialSet.color.slice(1) : tee.loop === 2 ? '282825' : 'd9a520');
      }
    }
    furniture.setPins(1, GREEN_HILLS_COURSE);
    assert.ok(furniture.flags.every((_, i) => cloth.geometry.attributes.aPinPattern.getX(i) === 0));

    const boards = planTeeBoards(world, [{ id: COUNTRY_CLUB, holes: world.course.holes }, ...world.course.golfCourses]);
    assert.equal(boards.length, 27);
    for (const board of boards) {
      const theta = board.yaw;
      const [tx, tz] = board.anchor;
      const surface = world.streetSurfaceAt(board.x, board.z);
      assert.ok(Math.hypot(tx - board.x, tz - board.z) < 11);
      assert.ok([SURFACE.ROUGH, SURFACE.FAIRWAY].includes(surface));
      for (const dx of [-0.60, 0.60])
        assert.equal(world.streetSurfaceAt(board.x + dx * Math.cos(theta), board.z - dx * Math.sin(theta)), surface);
      if (surface === SURFACE.FAIRWAY) {
        const forward = (board.x - tx) * Math.sin(board.bearing) + (board.z - tz) * Math.cos(board.bearing);
        assert.ok(forward < -2.8);
      }
    }
    const club = boards.find(b => b.courseId === COUNTRY_CLUB && b.number === '5 / 14');
    assert.deepEqual(club.rows.map(r => [r.name, r.par]), [['Gold', 4], ['Black', 3]]);
    const east = boards.find(b => b.courseId === GREEN_HILLS_COURSE && b.number === '1');
    assert.deepEqual(east.rows.map(r => [r.name, r.yards]), [['Gold', 415], ['Blue', 363], ['White', 313], ['Red', 304]]);
    const boardMesh = furniture.group.getObjectByName('tee board frames');
    furniture.update(1, new Vector3(east.x, east.y + 2, east.z));
    assert.equal(boardMesh.visible, true);
    furniture.update(2, new Vector3(200, 220, 3700));
    assert.equal(boardMesh.visible, false);
  } finally {
    furniture.dispose();
  }
});

test('flag wind and clock updates only change shader uniforms', () => {
  const hole = { path: [[0, 0], [0, 10]], tees: [{ pos: [0, 0], loop: 1 }], pins: [[0, 10]] };
  const world = { course: { holes: [hole] }, heightAt: () => 10, normalAt: () => [0, 1, 0] };
  const furniture = buildCourseFurniture(world);
  try {
    const flags = furniture.group.getObjectByName('pin flags');
    const shader = { vertexShader: ShaderLib.lambert.vertexShader, uniforms: {} };
    flags.material.onBeforeCompile(shader);
    const originalPositionVersion = flags.geometry.attributes.position.version;
    const originalInstanceVersion = flags.instanceMatrix.version;
    furniture.setWind([3, 4]);
    furniture.update(5.2);
    assert.deepEqual(shader.uniforms.uClothDirection.value.toArray(), [0.6, 0.8]);
    assert.equal(shader.uniforms.uClothFill.value, 1);
    assert.equal(shader.uniforms.uClothTime.value, 5.2);
    furniture.setWind([0, 0]);
    assert.deepEqual(shader.uniforms.uClothDirection.value.toArray(), [0.6, 0.8]);
    assert.equal(shader.uniforms.uClothFill.value, 0);
    assert.equal(flags.geometry.attributes.position.version, originalPositionVersion);
    assert.equal(flags.instanceMatrix.version, originalInstanceVersion);
    assert.match(shader.vertexShader, /vec3 transformed = clothVertex;/);
  } finally {
    furniture.dispose();
  }
});

test('tee marker instances follow the nearby tees as the camera crosses the course', () => {
  const hole = { path: [[0, 0], [0, 400]], tees: [{ pos: [0, 0], loop: 1 }, { pos: [0, 360], loop: 2 }], pins: [[0, 400]] };
  const world = { course: { holes: [hole] }, heightAt: () => 10, normalAt: () => [0, 1, 0] };
  const furniture = buildCourseFurniture(world);
  try {
    const tees = furniture.group.getObjectByName('tee markers');
    const camera = new Vector3(0, 12, 0);
    assert.equal(tees.count, 4);
    furniture.update(1, camera);
    assert.equal(tees.count, 2);
    const version = tees.instanceMatrix.version;
    furniture.update(2, camera.set(1, 13, 5));
    assert.equal(tees.instanceMatrix.version, version);
    furniture.update(3, camera.set(0, 13, 180));
    assert.equal(tees.count, 0);
    furniture.update(4, camera.set(0, 13, 359));
    assert.equal(tees.count, 2);
    const matrix = new Matrix4();
    tees.getMatrixAt(0, matrix);
    assert.ok(new Vector3().setFromMatrixPosition(matrix).distanceTo(new Vector3(1.9, 9.997, 360)) < 0.001);
    assert.ok(tees.boundingSphere.center.distanceTo(new Vector3(0, 10, 360)) < 0.1);
    furniture.update(5, camera.set(0, 13, 0));
    assert.equal(tees.count, 2);
    tees.getMatrixAt(0, matrix);
    assert.ok(new Vector3().setFromMatrixPosition(matrix).distanceTo(new Vector3(1.9, 9.997, 0)) < 0.001);
  } finally {
    furniture.dispose();
  }
});
