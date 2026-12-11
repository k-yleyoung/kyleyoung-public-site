import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector2, Vector3 } from 'three';
import { buildCourseShadows } from '../../public/golf/js/course-shadows.js';
import { sunDirection } from '../../public/golf/js/terrain.js';

const sun = sunDirection();
const cast = new Vector2(-sun.x, -sun.z).normalize();
const cross = new Vector2(-cast.y, cast.x);
const terrain = (x, z) => 100 + 0.24 * (x * cast.x + z * cast.y) + 0.12 * Math.sin(x * cross.x + z * cross.y);

function fixture(t) {
  const world = { terrainHeightAt: terrain, heightAt() { throw new Error('Only project onto the terrain'); } };
  const at = (x, z) => ({ x, y: terrain(x, z), z });
  const weather = { uNight: { value: 0 }, uCloud: { value: 0 } };
  const wind = { uClothDirection: { value: new Vector2(0, 1) }, uClothFill: { value: 0.3 } };
  const shadows = buildCourseShadows(world, {
    markers: [at(-7, 3)], boards: [{ ...at(7, 1), yaw: 1.3 }], flagHeight: 2.2, flagWidth: 0.60, weather, wind,
  });
  const { geometry, material } = shadows.mesh;
  t.after(() => { geometry.dispose(); material.dispose(); });
  const pin = (x, z) => ({ position: at(x, z) });
  return { ...shadows, geometry, material, weather, wind, pin };
}

test('furniture shadows follow the existing sun on curved terrain and cover the distinct fixtures in one batch', t => {
  const { mesh, geometry, material, weather, wind, setPins, pin } = fixture(t);
  setPins([pin(0, 0)]);
  const { position, aShadow, aShadowOffset } = geometry.attributes;
  assert.ok(mesh.isMesh && !mesh.isInstancedMesh);
  assert.equal(geometry.groups.length, 0);
  assert.ok(geometry.drawRange.count / 3 <= 80);
  assert.equal(material.transparent, true);
  assert.equal(material.depthTest, true);
  assert.equal(material.depthWrite, false);
  assert.equal(material.uniforms.uNight, weather.uNight);
  assert.equal(material.uniforms.uCloud, weather.uCloud);
  assert.equal(material.uniforms.uClothDirection, wind.uClothDirection);
  assert.equal(material.uniforms.uClothFill, wind.uClothFill);

  const run = aShadow.getX(0);
  const expected = 2.2 / (sun.y / Math.hypot(sun.x, sun.z) + 0.24);
  assert.ok(Math.abs(run - expected) < 0.003, `${run} m versus ${expected} m uphill`);
  let cloth = false, marker = false, board = false;
  for (let i = 0; i < geometry.drawRange.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const lift = y - terrain(x, z);
    assert.ok(lift > 0.005 && lift < 0.035, `${lift} m over turf`);
    if (aShadow.getX(i) === run) {
      assert.ok(Math.abs(x * cast.x + z * cast.y - aShadowOffset.getX(i)) < 0.00001);
      assert.ok(Math.abs(x * cross.x + z * cross.y - aShadowOffset.getY(i)) < 0.00001);
    }
    cloth ||= aShadow.getX(i) < 0;
    marker ||= Math.hypot(x + 7, z - 3) < 0.22;
    board ||= Math.hypot(x - 7, z - 1) < 1.8;
  }
  assert.ok(cloth && marker && board);
});

test('camera culling, night and alternate pins reuse the same geometry and upload only when coverage changes', t => {
  const { mesh, geometry, weather, wind, setPins, update, pin } = fixture(t);
  const original = pin(0, 0), alternate = pin(10, 2), away = pin(360, 1);
  const near = new Vector3(0, 105, 0);
  setPins([original, away]);
  const { data } = geometry.attributes.position;
  assert.ok(geometry.boundingSphere.radius > 170);
  update(near);
  const visible = geometry.drawRange.count;
  assert.ok(geometry.boundingSphere.radius < 12);
  const revision = data.version;
  assert.equal(mesh.visible, true);

  weather.uCloud.value = 0.97;
  wind.uClothDirection.value.set(-1, 0);
  wind.uClothFill.value = 0.85;
  update(near);
  assert.equal(data.version, revision);
  weather.uNight.value = 1;
  update(near);
  assert.equal(mesh.visible, false);
  weather.uNight.value = 0;
  update(near);
  assert.equal(mesh.visible, true);
  assert.equal(data.version, revision);

  const previous = data.array[0];
  setPins([alternate, away]);
  assert.equal(geometry.drawRange.count, visible);
  assert.equal(data.version, revision + 1);
  assert.ok(Math.abs(data.array[0] - previous - 10) < 0.00001);
  setPins([alternate, away]);
  assert.equal(data.version, revision + 1);

  update(new Vector3(360, 150, 1));
  assert.ok(geometry.boundingSphere.radius < 2);
  assert.ok(geometry.drawRange.count < visible);
  update(new Vector3(850, 150, 1));
  assert.equal(geometry.drawRange.count, 0);
  assert.equal(mesh.visible, false);
});
