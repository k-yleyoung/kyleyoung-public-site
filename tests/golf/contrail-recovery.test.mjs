// CPU checks of the submitted ribbon and shader inputs. Pixel output, shader linking,
// draw calls and frame cost still need paired captures in both rendering pipelines.
// A/B with be664783 at 60 steps/s. Start a northbound jet at (1500,10530,24600),
// 236 m/s, persist 110. Use 80° vertical FOV from (1500,240,1000) or (13500,10528,1000),
// both aimed at (1500,10528,7600). Inspect 0.5, 2.5, 35, 97.5 and 100 s, then a 120 s gap.
// Compare cold compile and first visibility separately from the last 600 frames before 100 s.
// Check program count, draws, triangles, texture memory, allocations and JS/GPU frame times.
// Include low quality, dusk, night and rain. Look for shimmer, seams, clipping and abrupt ends.
// At 100 s also look from (1500,6000,1000) to (1500,10528,12860) with far 7000.
// On the direct, WebGL post and WebGPU post paths, record DEPTH_BITS on the bound scene
// framebuffer. Compare sky against opaque strips at view depths 6900 and 6990, sweep the
// 40–42.5 s segment over 6970 m cover, and check foreground depth with MSAA on and off.
// Trace warmRest submission, link readiness, guard skips and the first actual trail draw.
// Compare program IDs and CPU/GPU times with subsequent frames, including heavy occlusion
// since writing gl_FragDepth can prevent early depth rejection.
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';

const THREE = await import('three');
const { AirTrafficView, SHELL, Trail } = await import('../../public/golf/js/airport-air-view.js');
const { AirTraffic } = await import('../../public/golf/js/airport-air-traffic.js');
const { shape } = await import('../../public/golf/js/airshow-fleet.js');
const { Vector3 } = THREE;

const near = (actual, expected, eps = 1e-4) => assert.ok(Math.abs(actual - expected) <= eps, [actual, expected].join(' vs '));
const flight = () => ({ x: 1500, y: 10530, z: 1000, heading: 0, speed: 236, vy: 0, persist: 110 });
const ground = new Vector3(1500, 240, 1000);

function advance(trail, p, dt, cam = ground) {
  p.z -= p.speed * dt;
  p.y += p.vy * dt;
  const at = new Vector3(p.x, p.y, p.z);
  const k = Math.min(1, SHELL / at.distanceTo(cam));
  at.sub(cam).multiplyScalar(k).add(cam);
  trail.update(dt, p, at, k, cam);
}

function pair(trail, i) {
  const { position, aLook } = trail.mesh.geometry.attributes;
  const a = new Vector3().fromBufferAttribute(position, 2 * i);
  const b = new Vector3().fromBufferAttribute(position, 2 * i + 1);
  const center = a.clone().add(b).multiplyScalar(0.5), across = a.sub(b).multiplyScalar(0.5);
  assert.equal(aLook.getX(2 * i), 1);
  assert.equal(aLook.getX(2 * i + 1), -1);
  for (const key of ['getY', 'getZ', 'getW']) assert.equal(aLook[key](2 * i), aLook[key](2 * i + 1));
  near(across.length(), aLook.getY(2 * i), 0.002);
  return { center, across, along: aLook.getZ(2 * i), fraction: aLook.getW(2 * i) };
}

test('the wake stays in the air while the camera moves below and alongside a climbing jet', () => {
  const trail = new Trail(), p = flight();
  p.vy = 10;
  advance(trail, p, 0);
  advance(trail, p, 2.5);
  advance(trail, p, 0.125); // still less than 60 m past the sampling point
  const before = trail.look.slice(), below = pair(trail, 0).across.normalize();
  const path = new Vector3(0, -p.vy, p.speed).normalize();
  for (const cam of [ground, new Vector3(p.x + 9000, p.y - 2, p.z + 60)]) {
    advance(trail, p, 0, cam);
    const { mesh } = trail;
    assert.equal(mesh.geometry.drawRange.count, 12);
    assert.deepEqual(trail.look, before);
    near(mesh.position.distanceTo(cam), SHELL);
    for (const [i, seconds] of [0, 0.125, 2.625].entries()) {
      const { center, across, along } = pair(trail, i);
      const expected = new Vector3(0, -2 - seconds * p.vy, 60 + seconds * p.speed);
      near(center.distanceTo(expected), 0);
      near(along, (2.625 - seconds) * Math.hypot(p.speed, p.vy));
      const ray = center.multiply(mesh.scale).add(mesh.position).sub(cam).normalize();
      near(across.normalize().dot(ray), 0);
      near(across.dot(path), 0);
      near(across.dot(below), cam === ground ? 1 : 0);
    }
  }
});

function elevatedWake(nearPlane) {
  const camera = new THREE.PerspectiveCamera(80, 1, nearPlane, 7000);
  camera.position.set(1500, 6000, 1000);
  camera.lookAt(1500, 10528, 12860);
  camera.updateMatrixWorld();
  const trail = new Trail(), p = { ...flight(), z: 24600 };
  advance(trail, p, 0, camera.position);
  for (let i = 0; i < 40; i++) advance(trail, p, 2.5, camera.position);
  assert.equal(p.z, 1000);
  const { mesh } = trail, { position } = mesh.geometry.attributes;
  mesh.updateMatrixWorld();
  const project = v => new THREE.Vector4(v.x, v.y, v.z, 1).applyMatrix4(mesh.matrixWorld)
    .applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
  const cap = clip => {
    const out = clip.clone(), m = camera.projectionMatrix.elements;
    if (m[11] < 0 && out.w > 0) out.z = m[14] > 0 ? Math.max(out.z, 0) : Math.min(out.z, out.w);
    return out;
  };
  return { camera, trail, p, mesh, position, project, cap };
}

test('the 50 s wake survives the elevated 7 km camera without moving its projected vertices', () => {
  const { camera, trail, p, mesh, position, project, cap } = elevatedWake(0.1);
  // Bind the CPU calculation below to the shared vertex shader. Changing W would
  // also change perspective interpolation of the real samples' ages and distances.
  const shader = mesh.material.vertexShader.replace(/\s+/g, ' ');
  assert.deepEqual(shader.match(/gl_Position(?:\.\w+)? =/g), ['gl_Position =', 'gl_Position.z =']);
  assert.ok(shader.includes('gl_Position = projectionMatrix * viewMatrix * world;'));
  assert.ok(shader.includes('vDepthRestore = 0.0; if (projectionMatrix[2][3] < 0.0 && gl_Position.w > 0.0) {'
    + ' bool reversed = projectionMatrix[3][2] > 0.0; float z = gl_Position.z;'
    + ' gl_Position.z = reversed ? max(z, 0.0) : min(z, gl_Position.w);'));
  assert.ok(shader.includes('vDepthRestore = (z - gl_Position.z) * (reversed ? 1.0 : 0.5);'));
  assert.ok(mesh.material.fragmentShader.includes('gl_FragDepth = clamp(gl_FragCoord.z + vDepthRestore * gl_FragCoord.w, 0.0, 1.0);'));
  const sample = pair(trail, 20), axis = project(sample.center);
  near(sample.fraction, 50 / 97.5);
  near(sample.along, 50 * p.speed);
  near(axis.x / axis.w, 0);
  near(axis.y / axis.w, 0);
  assert.ok(axis.w > 8406 && axis.w < 8408 && axis.z > axis.w);
  const inside = cap(axis).applyMatrix4(camera.projectionMatrixInverse);
  const depth = -inside.z / inside.w;
  near(depth, camera.far);
  const edge = i => cap(project(new Vector3().fromBufferAttribute(position, i)));
  const left = edge(40), right = edge(41);
  const width = 2 * (14 + 50 * 1.15);
  near(Math.abs(left.x / left.w - right.x / right.w), width * camera.projectionMatrix.elements[0] / Math.hypot(4528, 11860), 1e-7);

  const last = mesh.geometry.drawRange.count / 6;
  assert.equal(pair(trail, last).fraction, 1);
  for (let i = 0; i < 2 * (last + 1); i++) {
    const raw = project(new Vector3().fromBufferAttribute(position, i)), clipped = cap(raw);
    assert.ok(clipped.w > 0 && clipped.z >= -clipped.w);
    assert.equal(clipped.z, Math.min(raw.z, raw.w));
    assert.equal(clipped.w, raw.w);
    assert.equal(clipped.x / clipped.w, raw.x / raw.w);
    assert.equal(clipped.y / clipped.w, raw.y / raw.w);
    if (raw.w < camera.far) assert.equal(clipped.z, raw.z);
  }
  // Three's reversed perspective uses zero as the far boundary instead of +W.
  const m = camera.projectionMatrix.elements;
  m[10] = camera.near / (camera.far - camera.near);
  m[14] = m[10] * camera.far;
  const reverse = project(sample.center);
  assert.ok(reverse.z < 0);
  assert.equal(cap(reverse).z, 0);
  const close = project(pair(trail, 1).center);
  assert.ok(close.z > 0);
  assert.deepEqual(cap(close), close);
  camera.far = 14000;
  camera.updateProjectionMatrix();
  const longer = project(sample.center);
  assert.ok(longer.z < longer.w);
  assert.deepEqual(cap(longer), longer);

  // Move inside the shell. An opaque surface halfway to the first sample must still win.
  camera.far = 7000;
  camera.updateProjectionMatrix();
  camera.position.set(1500, 10328, 1000);
  camera.lookAt(1500, 10528, 1650);
  camera.updateMatrixWorld();
  advance(trail, p, 0, camera.position);
  mesh.updateMatrixWorld();
  assert.equal(mesh.scale.x, 1);
  const wake = project(pair(trail, 1).center), cover = project(new Vector3(0, -102, 325));
  near(wake.w, cover.w * 2);
  assert.deepEqual(cap(wake), wake);
  assert.ok(cover.z / cover.w < wake.z / wake.w);
});

test('distant wakes tie sky and lose to distinguishable cover, including across the far plane', () => {
  // Model a 24-bit normalized buffer. An equal-depth tie also passes for cover
  // quantized to clear depth. The actual framebuffer precision needs a browser.
  const d24 = depth => Math.round(depth * 0xffffff);
  for (const nearPlane of [0.3, 0.1]) {
    const { camera, trail, mesh, position, project, cap } = elevatedWake(nearPlane);
    const windowZ = clip => 0.5 * (1 + clip.z / clip.w);
    const depthAt = distance => windowZ(new THREE.Vector4(0, 0, -distance, 1).applyMatrix4(camera.projectionMatrix));
    const cover = distance => d24(depthAt(distance));
    const axis = project(pair(trail, 20).center);
    assert.ok(axis.w > 8406 && axis.w < 8408);
    const tail = windowZ(cap(axis));
    assert.equal(tail, 1);
    assert.equal(mesh.material.depthFunc, THREE.LessEqualDepth);
    assert.ok(d24(tail) > cover(6900));
    assert.equal(d24(tail) - cover(6990), nearPlane === 0.3 ? 1 : 0);

    // Take the actual indexed triangle from 40 s to 42.5 s. t is the screen
    // weight of the far corner, splitting the remainder between the near pair.
    const { index, attributes: { aLook } } = mesh.geometry;
    const tri = [0, 1, 2].map(i => {
      const j = index.getX(16 * 6 + i);
      near(aLook.getW(j) * 97.5, i === 1 ? 42.5 : 40);
      const raw = project(new Vector3().fromBufferAttribute(position, j)), clipped = cap(raw);
      return { w: raw.w, raster: windowZ(clipped), restore: 0.5 * (raw.z - clipped.z) };
    });
    assert.ok(tri[0].w < camera.far && tri[1].w > camera.far && tri[2].w < camera.far);
    function fragment(t) {
      const weights = [(1 - t) / 2, t, (1 - t) / 2];
      const blend = value => tri.reduce((sum, v, i) => sum + weights[i] * value(v), 0);
      const reciprocalW = blend(v => 1 / v.w);
      const raster = blend(v => v.raster);
      const varying = blend(v => v.restore / v.w) / reciprocalW;
      const restored = Math.min(1, raster + varying * reciprocalW);
      // Independent reference: reconstruct eye depth and project it without the vertex cap.
      near(restored, Math.min(1, depthAt(1 / reciprocalW)), 1e-12);
      return { raster: d24(raster), restored: d24(restored), distance: 1 / reciprocalW };
    }
    const inside = fragment(0.1), outside = fragment(0.25);
    assert.ok(inside.distance > 6970 && inside.distance < 6990);
    assert.ok(inside.restored > cover(6900) && inside.restored <= cover(6990));
    if (nearPlane === 0.3) {
      assert.ok(inside.raster <= cover(6970), 'vertex clamping alone would draw through cover');
      assert.ok(inside.restored > cover(6970));
    }
    assert.ok(outside.distance > camera.far);
    assert.ok(outside.raster < cover(6990));
    assert.equal(outside.restored, d24(tail));
  }
});

test('coincident samples and an eye on the flight axis keep finite, repeatable widths', () => {
  const trail = new Trail(), p = flight();
  p.speed = 0;
  for (let i = 0; i < 4; i++) advance(trail, p, 2.5);
  const g = trail.mesh.geometry;
  assert.equal(g.drawRange.count, 0);
  p.speed = 236;
  advance(trail, p, 0.5);
  const eye = new Vector3(p.x, p.y - 2, p.z + 60);
  advance(trail, p, 0, eye);
  assert.equal(g.drawRange.count, 6);
  near(pair(trail, 0).across.length(), 14);
  near(pair(trail, 1).across.length(), 14 + 0.5 * 1.15);
  const first = trail.pos.slice();
  eye.z += 500;
  advance(trail, p, 0, eye);
  assert.deepEqual(trail.pos, first);
  assert.ok(trail.pos.every(Number.isFinite) && trail.look.every(Number.isFinite));
});

test('a single indexed strip reuses its buffers through repeated full histories', () => {
  const trail = new Trail(), p = flight(), g = trail.mesh.geometry;
  const { position, aLook } = g.attributes, index = g.index;
  const storage = () => [trail.pts, trail.age, trail.way, trail.pos, trail.look, position.array, aLook.array, index.array];
  const original = storage();
  assert.deepEqual(original.map(a => a.length), [120, 40, 40, 246, 328, 246, 328, 240]);
  assert.equal(position.array, trail.pos);
  assert.equal(aLook.array, trail.look);
  assert.equal(position.usage, THREE.DynamicDrawUsage);
  assert.equal(aLook.usage, THREE.DynamicDrawUsage);
  assert.equal(position.count, 82);
  assert.equal(aLook.count, 82);
  assert.equal(g.groups.length, 0);
  assert.equal(trail.mesh.children.length, 0);
  for (let i = 0; i < 40; i++) {
    const a = 2 * i;
    assert.deepEqual([...index.array.slice(6 * i, 6 * i + 6)], [a, a + 2, a + 1, a + 1, a + 2, a + 3]);
  }
  advance(trail, p, 0);
  for (let i = 1; i <= 120; i++) {
    advance(trail, p, 2.5);
    assert.equal(trail.n, Math.min(40, i + 1));
    assert.equal(g.drawRange.count, 6 * Math.min(39, i));
  }
  advance(trail, p, 0.25);
  assert.deepEqual(g.drawRange, { start: 0, count: 240 });
  assert.equal(trail.mesh.geometry, g);
  assert.equal(g.attributes.position, position);
  assert.equal(g.attributes.aLook, aLook);
  assert.equal(g.index, index);
  storage().forEach((array, i) => {
    assert.equal(array, original[i]);
    assert.ok(array.every(Number.isFinite));
  });
  assert.ok(position.version >= 121 && aLook.version >= 121);
  let previous = pair(trail, 0);
  assert.equal(previous.fraction, 0);
  for (let i = 1; i <= 40; i++) {
    const next = pair(trail, i);
    assert.ok(next.center.z > previous.center.z && next.along < previous.along);
    assert.ok(next.fraction > previous.fraction && next.across.length() > previous.across.length());
    assert.ok(next.across.dot(previous.across) > 0);
    previous = next;
  }
  assert.equal(previous.fraction, 1);
  near(previous.center.z, 60 + 97.5 * p.speed);
});

test('persistence ends at zero opacity between samples and gaps never connect to an expired path', () => {
  const trail = new Trail(), p = flight(), { geometry, material } = trail.mesh;
  p.persist = 36.25;
  advance(trail, p, 0);
  for (let i = 0; i < 14; i++) advance(trail, p, 2.5);
  const end = () => pair(trail, geometry.drawRange.count / 6);
  near(end().fraction, 35 / p.persist);
  assert.equal(end().along, 0);
  assert.match(material.fragmentShader, /a \*= smoothstep\(0\.0, 120\.0, vLook\.z\)/);
  advance(trail, p, 2.25);
  assert.equal(end().fraction, 1);
  near(end().along, p.speed);
  near(end().center.z, 60 + p.persist * p.speed);
  near(end().across.length(), 14 + 1.15 * p.persist);
  // Check both endpoints of the actual shader's opacity envelope against the submitted inputs.
  assert.match(material.fragmentShader, /a \*= smoothstep\(0\.0, 0\.5, age\) \* \(1\.0 - smoothstep\(0\.88, 1\.0, vLook\.w\)\)/);
  assert.match(material.fragmentShader, /gl_FragColor = vec4\(uLight, clamp\(a \* 0\.9 \* vAir, 0\.0, 1\.0\)\)/);
  // The second gap finishes the lifetime of a sample already 0.25 s old.
  for (const gap of [p.persist, p.persist - 0.25, 300]) {
    p.x += 5000;
    advance(trail, p, gap);
    assert.equal(geometry.drawRange.count, 0);
    assert.equal(trail.n, 1);
    assert.equal(trail.age[0], 0);
    assert.equal(trail.way[0], 0);
    advance(trail, p, 0.25);
    assert.equal(geometry.drawRange.count, 6);
    near(end().center.x, 0);
    near(end().center.z, 60 + 0.25 * p.speed);
    near(end().fraction, 0.25 / p.persist);
  }
  p.persist = 0;
  advance(trail, p, 0.1);
  assert.equal(geometry.drawRange.count, 0);
  assert.equal(trail.n, 0);
  assert.ok(trail.look.every(Number.isFinite));
});

test('live trails share the prewarm material through daylight, night, culling and disposal', () => {
  shape('twin', 0); // have the model ready even if a test harness installed a document
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.1, 7000);
  camera.position.copy(ground);
  const sun = new Vector3(1, 1, 1), uniforms = { uSunLight: { value: sun } };
  const view = new AirTrafficView(scene, null, { combatFx: { outdoors: { uniforms } } });
  const traffic = new AirTraffic({ rng: () => 0.5 });
  const a = traffic.make('airliner', { ...flight(), contrail: true });
  const b = traffic.make('airliner', { ...flight(), x: 4500, heading: Math.PI / 2, contrail: true });
  const dry = traffic.make('airliner', flight());
  const local = traffic.make('bizjet', { ...flight(), contrail: true });
  const visible = () => {
    const list = [];
    scene.traverseVisible(o => { if (o.name === 'contrail' && o.material.visible) list.push(o); });
    return list;
  };
  const material = new Trail().mesh.material, light = material.uniforms.uLight.value, version = material.version;
  assert.equal(material.isShaderMaterial, true);
  assert.equal(material.transparent, true);
  assert.equal(material.depthTest, true);
  assert.equal(material.depthFunc, THREE.LessEqualDepth);
  assert.equal(material.depthWrite, false);
  assert.equal(material.polygonOffset, false);
  assert.equal(material.fog, false);
  assert.equal(material.side, THREE.DoubleSide);
  assert.equal(material.forceSinglePass, true);
  assert.match(material.vertexShader, /attribute vec4 aLook/);
  assert.match(material.fragmentShader, /#include <tonemapping_fragment>/);
  assert.match(material.fragmentShader, /#include <colorspace_fragment>/);
  view.update(0, traffic, camera, { night: 1 });
  near(light.distanceTo(new Vector3(0.07, 0.07, 0.07)), 0);
  const first = view.slots.get(a.id).trail.mesh, second = view.slots.get(b.id).trail.mesh;
  assert.equal(view.slots.get(dry.id).trail, null);
  assert.equal(view.slots.get(local.id).trail, null);
  assert.equal(first.material, material);
  assert.equal(second.material, material);
  assert.notEqual(first.geometry, second.geometry);
  assert.notEqual(first.geometry.attributes.position.array, second.geometry.attributes.position.array);
  assert.deepEqual(visible(), []);
  a.z -= a.speed;
  b.x += b.speed;
  view.update(1, traffic, camera, { night: 0 });
  assert.deepEqual(visible(), [first, second]);
  const east = view.slots.get(b.id).trail;
  near(pair(east, 0).center.distanceTo(new Vector3(-60, -2, 0)), 0);
  near(pair(east, 1).center.distanceTo(new Vector3(-60 - b.speed, -2, 0)), 0);
  near(light.distanceTo(new Vector3(1, 1, 1)), 0);
  near(first.position.distanceTo(camera.position), SHELL);
  near(first.position.distanceTo(view.slots.get(a.id).root.position), 0);
  near(first.scale.x, SHELL / new Vector3(a.x, a.y, a.z).distanceTo(camera.position));
  sun.set(2, 1, 0.5);
  view.update(0, traffic, camera, { night: 0.5 });
  near(light.distanceTo(new Vector3(1, 0.65, 0.475).multiplyScalar(0.535)), 0);
  assert.deepEqual(sun.toArray(), [2, 1, 0.5]);
  sun.setScalar(0);
  view.update(0, traffic, camera, { night: 1 });
  near(light.distanceTo(new Vector3(0.07, 0.07, 0.07)), 0);
  assert.deepEqual(visible(), [first, second]);
  delete uniforms.uSunLight;
  camera.position.set(a.x + 65000, a.y, a.z);
  view.update(0, traffic, camera, { night: 0 });
  near(light.distanceTo(new Vector3(1, 1, 1)), 0);
  assert.equal(view.slots.get(a.id).root.visible, false);
  assert.equal(first.visible, true);
  camera.position.x += 20000;
  view.update(0, traffic, camera);
  assert.deepEqual(visible(), []);
  assert.equal(material.uniforms.uLight.value, light);
  assert.equal(material.version, version);

  const disposed = [];
  for (const resource of [first.geometry, second.geometry, material]) resource.addEventListener('dispose', () => disposed.push(resource));
  camera.position.copy(ground);
  traffic.planes.shift();
  view.update(0, traffic, camera);
  assert.equal(first.parent, null);
  assert.deepEqual(disposed, [first.geometry]);
  assert.deepEqual(visible(), [second]);
  view.dispose();
  assert.equal(second.parent, null);
  assert.deepEqual(disposed, [first.geometry, second.geometry]);
});
