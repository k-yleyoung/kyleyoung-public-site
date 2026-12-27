import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { shaftStrength, webglPost } from '../../public/golf/js/gfx-webgl-post.js';
import { GFX_TIERS } from '../../public/golf/js/gfx-quality.js';
import { createCanvasAA } from '../../public/golf/js/gfx-canvas-aa.js';
import { DAY_GRADE, postParameters } from '../../public/golf/js/gfx-post.js';

// Keep the real render targets and materials. Snapshot uniforms at draw time
// because the same downsample and upsample quads service every bloom level.
function fixture(t, tier) {
  const settings = GFX_TIERS[tier].webgl;
  const world = new THREE.Scene(), view = new THREE.PerspectiveCamera(68, 1.5, .2, 825);
  const extension = tier === 'medium' ? 'EXT_color_buffer_half_float' : 'EXT_color_buffer_float';
  const original = new THREE.WebGLRenderTarget(16, 16);
  const calls = [];
  const renderer = {
    target: original, autoClear: true, info: { autoReset: true }, extensions: new Set([extension]),
    size: new THREE.Vector2(960, 640),
    getDrawingBufferSize(out) { return out.copy(this.size); },
    getPixelRatio() { return 1.5; },
    getRenderTarget() { return this.target; },
    setRenderTarget(target) { this.target = target; },
    compiled: [],
    compile(object) { this.compiled.push({ mat: object.material, target: this.target }); },
    render(object, camera) {
      const mat = object.material;
      const u = Object.fromEntries(Object.entries(mat?.uniforms ?? {}).map(([key, { value }]) =>
        [key, value?.toArray ? value.toArray() : value]));
      const pass = object === world ? 'scene' : u.tScene ? 'final' : u.uBright ? 'down' : u.tSource ? 'up' : 'ao';
      if (pass === this.fail) throw new Error('draw failed at ' + pass);
      calls.push({ pass, mat, camera, u, target: this.target, clear: this.autoClear, reset: this.info.autoReset });
    },
  };
  const post = webglPost(renderer, settings);
  assert.ok(post);
  t.after(() => { post.dispose(); original.dispose(); });
  function draw(weather = {}) {
    calls.length = 0;
    post.render(world, view, weather);
    return calls;
  }
  return { settings, post, renderer, draw, original, view, world };
}

for (const tier of ['medium', 'high']) {
  test(tier + ' WebGL draws contact shadows, bloom and the final grade across a resize', t => {
    const { settings, post, renderer, draw, original, view } = fixture(t, tier);
    const n = settings.bloomLevels;
    for (const [w, h, night] of [[960, 640, 0], [755, 413, 1], [3, 5, .4]]) {
      renderer.size.set(w, h);
      const weather = { night, mist: night / 2 };
      const { bloom, grade, exposure } = postParameters(weather, settings, 0);
      assert.ok(Math.abs(exposure - DAY_GRADE.exposure * (1 + .1 * night)) < 1e-12, 'the day exposure with a mild night lift');
      const calls = draw(weather);
      assert.deepEqual(calls.map(c => c.pass), ['scene', 'ao', ...Array(n).fill('down'), ...Array(n - 1).fill('up'), 'final']);
      const [scene, ao] = calls, final = calls.at(-1);
      assert.equal(scene.camera, view);
      assert.equal(scene.target.samples, settings.samples);
      assert.deepEqual([scene.target.width, scene.target.height], [w, h]);
      assert.equal(ao.u.tDepth, scene.target.depthTexture);
      assert.deepEqual(ao.u.uTexel, [1 / w, 1 / h]);
      assert.deepEqual(ao.u.uLens, [view.near, view.far, 2 / (view.projectionMatrix.elements[5] * h), 1.5]);
      assert.deepEqual([ao.target.width, ao.target.height], [Math.ceil(w / 2), Math.ceil(h / 2)]);
      assert.ok(calls.slice(1).every(c => !c.reset && c.clear === (c.pass !== 'up')));
      const down = calls.slice(2, 2 + n), up = calls.slice(2 + n, -1);
      for (const pass of [down[0], up[0]]) {
        assert.match(pass.mat.fragmentShader, /texture2D\(tSource/);
        assert.doesNotMatch(pass.mat.fragmentShader, /\$\{|undefined|NaN/);
      }
      assert.match(down[0].mat.fragmentShader, /uBright/);
      assert.match(up[0].mat.fragmentShader, /uRadius/);
      let source = scene.target;
      for (const { u, target } of down) {
        assert.equal(u.tSource, source.texture);
        assert.deepEqual(u.uBright, [bloom[1], bloom[2], source === scene.target ? exposure : 0]);
        assert.deepEqual(u.uTexel, [1 / source.width, 1 / source.height]);
        assert.deepEqual([target.width, target.height], [Math.ceil(source.width / 2), Math.ceil(source.height / 2)]);
        assert.equal(target.texture.type, THREE.HalfFloatType);
        source = target;
      }
      for (const [i, { u, mat, target }] of up.entries()) {
        assert.equal(u.tSource, source.texture);
        assert.equal(u.uRadius, bloom[3]);
        assert.deepEqual(u.uTexel, [1 / source.width, 1 / source.height]);
        assert.equal(mat.blending, THREE.AdditiveBlending);
        assert.equal(target, down[n - 2 - i].target);
        source = target;
      }
      assert.equal(final.target, null);
      assert.equal(final.u.tScene, scene.target.texture);
      assert.equal(final.u.tBloom, down[0].target.texture);
      assert.equal(final.u.tAO, ao.target.texture);
      assert.deepEqual(final.u.uAoSize, [ao.target.width, ao.target.height]);
      assert.equal(final.u.uExposure, exposure);
      assert.equal(final.u.uBloom, bloom[0]);
      assert.deepEqual(final.u.uGrade, grade);
      assert.equal(final.mat.defines.AO, 1);
      assert.equal(!!final.mat.defines.FXAA, settings.samples === 0);
      assert.equal(renderer.target, original);
      assert.equal(renderer.info.autoReset, true);
      assert.equal(renderer.autoClear, true);
    }
    assert.equal(post.presented, 3);
  });
}

test('depth of field has its shader from the start: switching it never builds one', t => {
  const { post, draw, renderer } = fixture(t, 'high');
  assert.equal(renderer.compiled.length, 1);
  const [made] = renderer.compiled;
  assert.equal(made.target, null, 'made for the canvas, where it is drawn');
  assert.equal(made.mat.defines.DOF, 1);
  const plain = draw().at(-1).mat, versions = [plain.version, made.mat.version];
  assert.equal(plain.defines.DOF, undefined);
  post.setFocus(4.2, 2);
  let last = draw().at(-1);
  assert.equal(last.mat, made.mat);
  assert.deepEqual(last.u.uFocus, [4.2, 1]);
  assert.equal(last.u.tScene, draw()[0].target.texture, 'both draw the same frame');
  post.setFocus(15, .35);
  last = draw().at(-1);
  assert.deepEqual(last.u.uFocus, [15, .35]);
  post.setFocus(Infinity);
  last = draw().at(-1);
  assert.equal(last.mat, plain);
  assert.deepEqual(last.u.uFocus, [0, 0]);
  assert.deepEqual([plain.version, made.mat.version], versions, 'nothing is rebuilt');
  assert.equal(renderer.compiled.length, 1);
});

test('the edge blend for cockpits and rooms has its shader before the first such frame', () => {
  const compiled = [], target = {};
  const renderer = { target, getRenderTarget() { return this.target; }, setRenderTarget(t) { this.target = t; },
    compile(quad) { compiled.push([quad.material, this.target]); }, render() {} };
  createCanvasAA(renderer).dispose();
  assert.equal(compiled.length, 1);
  assert.equal(compiled[0][1], null);
  assert.equal(renderer.target, target, 'the caller target is put back');
});

test('draw errors restore the caller target and clear flags, and the next frame can present', t => {
  const { post, draw, renderer, original } = fixture(t, 'medium');
  for (const pass of ['scene', 'ao', 'down', 'up', 'final']) {
    renderer.fail = pass;
    // Always start with the opposite of the failing full-screen pass's clear mode.
    renderer.autoClear = pass === 'up';
    renderer.info.autoReset = pass !== 'down';
    assert.throws(() => draw(), new RegExp('draw failed at ' + pass));
    assert.equal(renderer.getRenderTarget(), original);
    assert.equal(renderer.autoClear, pass === 'up');
    assert.equal(renderer.info.autoReset, pass !== 'down');
    assert.equal(post.presented, 0);
  }
  renderer.fail = null;
  draw();
  assert.equal(post.presented, 1);
  assert.equal(renderer.autoClear, false);
});

test('without a renderable floating-point color target both WebGL tiers fall back cleanly', () => {
  for (const tier of ['medium', 'high']) {
    assert.equal(webglPost({ extensions: new Set() }, GFX_TIERS[tier].webgl), null);
  }
});

test('light shafts follow the sun: none behind the camera, far outside the picture or at night, faint in rain', () => {
  const slope = Math.tan(THREE.MathUtils.degToRad(30)), at = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
  const clear = shaftStrength(at(0, .1, -1), slope, 1.6, {});
  assert.ok(clear > .1);
  assert.equal(shaftStrength(at(0, .1, 1), slope, 1.6, {}), 0);
  assert.equal(shaftStrength(at(3, .1, -1), slope, 1.6, {}), 0);
  assert.equal(shaftStrength(at(0, .1, -1), slope, 1.6, { night: 1 }), 0);
  assert.ok(shaftStrength(at(0, .1, -1), slope, 1.6, { cloud: .91, rain: .78 }) < .2 * clear);
  // Fades as the sun leaves the picture instead of switching off.
  const edge = [1, 1.2, 1.4, 1.8].map(x => shaftStrength(at(x * slope * 1.6, 0, -1), slope, 1.6, {}));
  assert.ok(edge[0] >= edge[1] && edge[1] > edge[2] && edge[2] > edge[3] && edge[3] === 0, edge.join());
});

for (const tier of ['medium', 'high']) {
  test(tier + ' WebGL shafts and motion blur use the passes that are there and stop on a struggling device', t => {
    const { post, draw, view, world, renderer } = fixture(t, tier);
    let clock = 1000;
    t.mock.method(performance, 'now', () => clock);
    const sun = new THREE.Vector3(0, .1, -1).normalize();
    const dome = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
      uniforms: { uGfxSun: { value: sun }, uGfxSunLight: { value: new THREE.Vector3(1, .7, .4) } } }));
    dome.name = 'daylight sky';
    world.add(dome);
    const drive = metres => { clock += 16; view.position.z -= metres; view.updateMatrixWorld(); return draw(); };
    let calls = drive(0);
    const programs = new Set(calls.filter(c => c.pass !== 'scene').map(c => c.mat)), find = pass => calls.find(c => c.pass === pass);
    assert.ok(find('ao').u.uSun[3] > .1);
    assert.deepEqual(find('ao').u.uSun, find('final').u.uSun);
    assert.ok(find('final').u.uSunTint[0] > find('final').u.uSunTint[2], 'a warm sun');
    assert.equal(find('final').u.uMotion, 0, 'nothing blurs standing still');
    for (let i = 0; i < 60; i++) calls = drive(.5); // 31 m/s
    assert.ok(find('final').u.uMotion > .4);
    // A point 20 m ahead was 20.5 m ahead one frame ago.
    const past = new THREE.Vector4(4, 0, -20, 1).applyMatrix4(find('final').mat.uniforms.uReproject.value);
    const wanted = new THREE.Vector4(4, 0, -20.5, 1).applyMatrix4(view.projectionMatrix);
    assert.ok(Math.abs(past.x / past.w - wanted.x / wanted.w) < 1e-6);
    assert.ok(calls.every(c => c.pass === 'scene' || programs.has(c.mat)), 'no program of their own');
    post.ease(1);
    calls = drive(.5);
    assert.equal(find('final').u.uMotion, 0);
    assert.equal(find('ao').u.uSun[3], 0);
    post.ease(0);
    calls = drive(.5);
    assert.ok(find('final').u.uMotion > .4 && find('ao').u.uSun[3] > .1);
    calls = drive(50);
    assert.equal(find('final').u.uMotion, 0, 'a teleport does not smear');
    assert.equal(renderer.compiled.length, 1);
    dome.geometry.dispose(); dome.material.dispose();
  });
}
