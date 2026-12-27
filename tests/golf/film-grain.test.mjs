import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { webglPost } from '../../public/golf/js/gfx-webgl-post.js';
import { GFX_TIERS } from '../../public/golf/js/gfx-quality.js';
import { GRAIN, gradeColour, postParameters } from '../../public/golf/js/gfx-post.js';

const source = name => readFileSync(new URL('../../public/golf/js/' + name, import.meta.url), 'utf8');

test('a picture has no grain unless the game asks for it', () => {
  assert.equal(postParameters({}).tone[3], 0, 'review pages and picture comparisons stay clean');
  assert.equal(postParameters({ grain: 0, night: 1 }).tone[3], 0);
});

test('grain is very light by day and a little stronger at night', () => {
  const day = postParameters({ grain: 1 }).tone[3], night = postParameters({ grain: 1, night: 1 }).tone[3];
  assert.equal(day, GRAIN.day);
  assert.ok(Math.abs(night - GRAIN.night) < 1e-12);
  assert.ok(day > 0 && day < night && night <= .03, `${day} to ${night} of the display range`);
  assert.ok(day <= 3 / 255, 'by day within three levels of 255 in the darkest tones');
});

test('the grain pattern changes every frame', () => {
  const seeds = Array.from({ length: 12 }, (_, i) => postParameters({ grain: 1, grainSeed: i }).tint[3]);
  assert.equal(new Set(seeds).size, seeds.length);
  for (const s of seeds) assert.ok(s >= 0 && s < 1);
  assert.equal(postParameters({ grainSeed: 5 }).tint[3], 0, 'nothing to seed without grain');
});

test('grain leaves the grade alone', () => {
  const grey = [.2, .2, .2];
  assert.deepEqual(gradeColour(grey, postParameters({ grain: 1, grainSeed: 9 })), gradeColour(grey, postParameters({})));
});

test('a focus for the near foreground only is marked by its sign', () => {
  assert.equal(postParameters({}, {}, 0, null, { distance: 2.3, strength: .3, near: true }).lens[2], -2.3);
  assert.equal(postParameters({}, {}, 0, null, { distance: 2.3, strength: .3 }).lens[2], 2.3);
  assert.equal(postParameters({}).lens[0], 0, 'no depth of field unless something sets a focus');
});

test('both final passes add the grain after the grade and know a near-only focus', () => {
  const webgl = source('gfx-webgl-post.js'), webgpu = source('city-lighting.js');
  const order = (text, ...parts) => parts.map(p => text.indexOf(p)).every((at, i, all) => at >= 0 && (i === 0 || at > all[i - 1]));
  assert.ok(order(webgl, 'vec3 c = grade(aces(hdr), vUv);', 'uTint.w', 'uTone.w', 'gl_FragColor = vec4(c + dither / 255., 1.);'), 'WebGL');
  assert.ok(order(webgpu, 'grade(aces(hdr), pos.xy / size);', 'look.tint.w', 'look.tone.w', 'dither / 255., 1.);'), 'WebGPU');
  assert.match(webgl, /float blur\(float z\) \{[^}]*uFocus\.x < 0\./, 'WebGL blur');
  assert.match(webgpu, /fn blur\(z: f32\) -> f32 \{[^}]*look\.lens\.z < 0\./, 'WebGPU blur');
});

/** The WebGL pipeline on a renderer that records the uniforms of every draw. */
function fixture(t, tier = 'high') {
  const world = new THREE.Scene(), view = new THREE.PerspectiveCamera(68, 1.5, .2, 825);
  const original = new THREE.WebGLRenderTarget(16, 16);
  const finals = [];
  const renderer = {
    target: original, autoClear: true, info: { autoReset: true }, extensions: new Set(['EXT_color_buffer_float', 'EXT_color_buffer_half_float']),
    size: new THREE.Vector2(960, 640),
    getDrawingBufferSize(out) { return out.copy(this.size); },
    getPixelRatio() { return 1; },
    getRenderTarget() { return this.target; },
    setRenderTarget(target) { this.target = target; },
    compile() {},
    render(object) {
      const mat = object.material;
      if (!mat?.uniforms?.tScene) return;
      finals.push({ mat, u: Object.fromEntries(Object.entries(mat.uniforms).map(([key, { value }]) => [key, value?.toArray ? value.toArray() : value])) });
    },
  };
  const post = webglPost(renderer, GFX_TIERS[tier].webgl);
  assert.ok(post);
  t.after(() => { post.dispose(); original.dispose(); });
  return { post, draw(weather = {}) { finals.length = 0; post.render(world, view, weather); return finals.at(-1); } };
}

for (const tier of ['medium', 'high']) {
  test(tier + ' WebGL hands the grain and its seed to the final pass', t => {
    const { draw } = fixture(t, tier);
    assert.equal(draw({}).u.uTone[3], 0);
    const lit = draw({ grain: 1, grainSeed: 3 });
    assert.equal(lit.u.uTone[3], GRAIN.day);
    assert.ok(lit.u.uTint[3] > 0 && lit.u.uTint[3] < 1);
  });
}

test('WebGL takes a near-only focus without a new program', t => {
  const { post, draw } = fixture(t);
  const plain = draw({});
  post.setFocus(2.3, .3, true);
  const near = draw({});
  assert.deepEqual(near.u.uFocus, [-2.3, .3]);
  assert.equal(near.mat.defines.DOF, 1);
  post.setFocus(2.3, .3);
  const whole = draw({});
  assert.deepEqual(whole.u.uFocus, [2.3, .3]);
  assert.equal(whole.mat, near.mat, 'the same depth-of-field program for both kinds');
  post.setFocus(0);
  assert.equal(draw({}).mat, plain.mat);
});
