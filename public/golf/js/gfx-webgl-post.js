// The lighter frame pipeline for WebGL (medium tier, and ?renderer=webgl): the city
// renders once into a target with a depth texture (multisampled, or FXAA at high pixel
// ratios), then half-resolution contact occlusion, bloom, ACES tone mapping with a weather
// exposure, the shared photographic grade and, when asked, depth of field. Same look as the
// WebGPU path without the shadow cascades, aerial perspective and temporal passes.
import * as THREE from 'three';
import { ACES_GLSL, GRADE_GLSL, postParameters } from './gfx-post.js';
import { FXAA_FUNCTION } from './gfx-canvas-aa.js';

const VERTEX = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

// Downsample in linear light. Only the first pass sees the display-referred
// scene. Suppress isolated hot pixels before they become large halos.
const DOWN = /* glsl */ `
${ACES_GLSL}
varying vec2 vUv;
uniform sampler2D tSource;
uniform vec2 uTexel;
uniform vec3 uBright; // threshold, knee, first pass exposure (zero on later passes)
vec4 highlight(vec2 off) {
  vec3 c = texture2D(tSource, vUv + off).rgb;
  if (uBright.z == 0.) return vec4(c, 1.);
  vec3 hdr = acesInverse(c) * uBright.z;
  float peak = max(hdr.r, max(hdr.g, hdr.b));
  float excess = peak - uBright.x;
  float soft = clamp(excess + uBright.y, 0., 2. * uBright.y);
  float gain = max(soft * soft / (4. * uBright.y + 1e-4), excess) / max(peak, 1e-4);
  vec3 light = hdr * gain;
  return vec4(light, 1.) / (1. + dot(light, vec3(.2126, .7152, .0722)));
}
void main() {
  vec2 d = uTexel * .65;
  vec2 e = vec2(d.x, -d.y);
  vec4 sum = highlight(d) + highlight(-d) + highlight(e) + highlight(-e);
  gl_FragColor = vec4(sum.rgb / sum.a, 1.);
}`;

// Four bilinear samples form a separable tent. Add each blurred level to
// the previous level without a second full-size colour buffer.
const UP = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tSource;
uniform vec2 uTexel;
uniform float uRadius;
void main() {
  vec2 d = .5 * uRadius * uTexel;
  vec2 e = vec2(d.x, -d.y);
  vec3 c = texture2D(tSource, vUv + d).rgb + texture2D(tSource, vUv - d).rgb
         + texture2D(tSource, vUv + e).rgb + texture2D(tSource, vUv - e).rgb;
  gl_FragColor = vec4(c * .25, 1.);
}`;

const DEPTH = /* glsl */ `
uniform sampler2D tDepth;
uniform vec4 uLens; // near, far, inverse focal length in pixels, pixel ratio
float viewZ(vec2 uv) {
  float d = texture2D(tDepth, uv).r;
  return uLens.x * uLens.y / (uLens.y - d * (uLens.y - uLens.x));
}`;

// Cheap contact occlusion at half resolution: six horizon pairs in fixed directions, three at
// half a metre and three at 1.4 m, as in the WebGPU contact pass. A flat road or wall cancels;
// eaves, porches, kerbs, car sills, trunks and wall-ground joins darken. Fixed directions (no
// per-pixel rotation) keep it free of grain without a temporal pass.
const AO = /* glsl */ `
${DEPTH}
uniform vec2 uTexel;
varying vec2 vUv;
float horizon(float z, float tap, float radius, float reach) {
  float gap = z - tap;
  float w = gap > 0. ? 1. - smoothstep(.15 * reach, reach, gap) : 1.;
  return gap * inversesqrt(radius * radius + gap * gap) * w;
}
void main() {
  float z = viewZ(vUv);
  float ao = 0.;
  if (z < 60.) {
    float perMetre = 1. / (uLens.z * z);
    for (int i = 0; i < 6; i++) {
      bool near = i < 3;
      float angle = float(i) * 1.0472 + (near ? 0. : .5236);
      vec2 d = vec2(cos(angle), sin(angle));
      float px = clamp((near ? .5 : 1.4) * perMetre, 3. * uLens.w, 70. * uLens.w);
      vec2 off = d * px * uTexel;
      float radius = px * uLens.z * z;
      float reach = near ? .8 : 2.4;
      float pair = horizon(z, viewZ(vUv + off), radius, reach) + horizon(z, viewZ(vUv - off), radius, reach);
      ao += clamp(pair - (near ? .07 : .1), 0., 1.) * (near ? .34 : .2);
    }
    ao = min(ao, .55) * (1. - smoothstep(28., 60., z));
  }
  gl_FragColor = vec4(ao, z / uLens.y, 0., 1.);
}`;

const FINAL = /* glsl */ `
${ACES_GLSL}
${GRADE_GLSL}
${FXAA_FUNCTION}
${DEPTH}
uniform sampler2D tScene, tBloom, tAO;
uniform float uExposure, uBloom;
uniform vec2 uTexel, uAoSize;
uniform vec2 uFocus; // focus distance (m), depth-of-field strength (0 off)
varying vec2 vUv;
// Depth-aware upsampling of the half-resolution occlusion: no dark outlines on silhouettes.
float occlusion(float z) {
  vec2 st = vUv * uAoSize - .5;
  vec2 f = fract(st), base = (floor(st) + .5) / uAoSize;
  float sum = 0., total = 1e-4;
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(float(i - 2 * (i / 2)), float(i / 2));
    vec2 t = texture2D(tAO, base + o / uAoSize).rg;
    float w = mix(1. - f.x, f.x, o.x) * mix(1. - f.y, f.y, o.y) / (1. + abs(t.y * uLens.y - z) * 8. / max(z, 1.));
    sum += t.x * w;
    total += w;
  }
  return sum / total;
}
float blur(float z) { return clamp(uFocus.y * abs(1. - uFocus.x / max(z, .01)), 0., 1.) * 14. * uLens.w; }
void main() {
#ifdef FXAA
  vec3 scene = gfxFxaa(tScene, vUv, uTexel);
#else
  vec3 scene = texture2D(tScene, vUv).rgb;
#endif
#if defined(AO) || defined(DOF)
  float z = viewZ(vUv);
#endif
#ifdef DOF
  // Depth of field (cutscenes, phone camera): a golden-angle disc whose taps join when
  // their own blur reaches this pixel or they lie behind it.
  float radius = blur(z);
  if (uFocus.y > 0. && radius > .75) {
    vec3 sum = scene;
    float total = 1.;
    for (int i = 0; i < 20; i++) {
      float r = sqrt((float(i) + .5) / 20.) * radius;
      float a = float(i) * 2.39996;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uTexel;
      float tz = viewZ(uv);
      float w = tz >= z - .05 ? 1. : smoothstep(r - 1., r + 1., blur(tz));
      sum += texture2D(tScene, uv).rgb * w;
      total += w;
    }
    scene = sum / total;
  }
#endif
#ifdef AO
  scene *= pow(1. - occlusion(z) * vec3(1., .95, .87), vec3(2.2));
#endif
  vec3 hdr = acesInverse(scene) * uExposure;
  hdr += texture2D(tBloom, vUv).rgb * uBloom;
  vec3 c = grade(aces(hdr), vUv);
  float dither = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5;
  gl_FragColor = vec4(c + dither / 255., 1.);
}`;

export function webglPost(renderer, settings) {
  if (renderer.extensions && !renderer.extensions.has('EXT_color_buffer_half_float') &&
      !renderer.extensions.has('EXT_color_buffer_float')) return null;
  const scene = new THREE.WebGLRenderTarget(1, 1, {
    samples: settings.samples ?? 4, colorSpace: THREE.SRGBColorSpace, type: THREE.UnsignedByteType,
    depthTexture: new THREE.DepthTexture(1, 1),
  });
  const ao = settings.ao ? new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, colorSpace: THREE.NoColorSpace, depthBuffer: false,
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
  }) : null;
  const lensValue = new THREE.Vector4();
  const focus = { distance: 0, strength: 0 };
  const levels = [];
  const half = { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false };
  for (let i = 0; i < (settings.bloomLevels ?? 4); i++) levels.push(new THREE.WebGLRenderTarget(1, 1, half));
  const material = (fragmentShader, uniforms) => new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false,
  });
  const down = material(DOWN, { tSource: { value: null }, uTexel: { value: new THREE.Vector2() }, uBright: { value: new THREE.Vector3() } });
  const up = material(UP, { tSource: { value: null }, uTexel: { value: new THREE.Vector2() }, uRadius: { value: 1 } });
  const contact = ao && material(AO, { tDepth: { value: scene.depthTexture }, uLens: { value: lensValue }, uTexel: { value: new THREE.Vector2() } });
  up.blending = THREE.AdditiveBlending;
  const final = material(FINAL, {
    tScene: { value: scene.texture }, tBloom: { value: levels[0].texture }, uExposure: { value: 1 }, uBloom: { value: .05 },
    uGrade: { value: new THREE.Vector4() }, uTone: { value: new THREE.Vector4() },
    uTint: { value: new THREE.Vector4() }, uShadowTint: { value: new THREE.Vector4() },
    tDepth: { value: scene.depthTexture }, tAO: { value: ao?.texture ?? null }, uLens: { value: lensValue },
    uTexel: { value: new THREE.Vector2() }, uAoSize: { value: new THREE.Vector2(1, 1) }, uFocus: { value: new THREE.Vector2() },
  });
  final.defines = { ...(settings.samples === 0 ? { FXAA: 1 } : {}), ...(ao ? { AO: 1 } : {}) };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), final);
  quad.frustumCulled = false;
  const camera = new THREE.Camera();
  const size = new THREE.Vector2();
  let presented = 0;
  function pass(mat, target, clear = true) {
    quad.material = mat;
    renderer.setRenderTarget(target);
    const autoClear = renderer.autoClear;
    renderer.autoClear = clear;
    try { renderer.render(quad, camera); }
    finally { renderer.autoClear = autoClear; }
  }
  function render(world, view, weather) {
    renderer.getDrawingBufferSize(size);
    if (scene.width !== size.x || scene.height !== size.y) {
      scene.setSize(size.x, size.y);
      ao?.setSize(Math.ceil(size.x / 2), Math.ceil(size.y / 2));
      let w = size.x, h = size.y;
      for (const level of levels) { w = Math.max(1, Math.ceil(w / 2)); h = Math.max(1, Math.ceil(h / 2)); level.setSize(w, h); }
    }
    const target = renderer.getRenderTarget(), autoReset = renderer.info.autoReset;
    const look = postParameters(weather, settings, 0);
    try {
      renderer.setRenderTarget(scene);
      renderer.render(world, view);
      renderer.info.autoReset = false;
      lensValue.set(view.near ?? .1, view.far ?? 1000, 2 / ((view.projectionMatrix?.elements[5] ?? 1) * size.y), renderer.getPixelRatio());
      if (contact) {
        contact.uniforms.uTexel.value.set(1 / size.x, 1 / size.y);
        pass(contact, ao);
      }
      let source = scene.texture, width = size.x, height = size.y;
      const exposure = 1 + .1 * (weather?.night ?? 0);
      down.uniforms.uBright.value.set(look.bloom[1], look.bloom[2], exposure);
      for (const level of levels) {
        down.uniforms.tSource.value = source;
        down.uniforms.uTexel.value.set(1 / width, 1 / height);
        pass(down, level);
        down.uniforms.uBright.value.z = 0;
        source = level.texture; width = level.width; height = level.height;
      }
      up.uniforms.uRadius.value = look.bloom[3];
      for (let i = levels.length - 1; i > 0; i--) {
        up.uniforms.tSource.value = levels[i].texture;
        up.uniforms.uTexel.value.set(1 / levels[i].width, 1 / levels[i].height);
        pass(up, levels[i - 1], false);
      }
      const u = final.uniforms;
      // No metering in this path: a fixed, mild night lift stands in for adaptation.
      u.uExposure.value = exposure;
      u.uBloom.value = look.bloom[0];
      u.uGrade.value.fromArray(look.grade);
      u.uTone.value.fromArray(look.tone);
      u.uTint.value.fromArray(look.tint);
      u.uShadowTint.value.fromArray(look.shadowTint);
      u.uTexel.value.set(1 / size.x, 1 / size.y);
      if (ao) u.uAoSize.value.set(ao.width, ao.height);
      u.uFocus.value.set(focus.distance, focus.strength);
      const dof = focus.strength > 0;
      if (!!final.defines.DOF !== dof) {
        if (dof) final.defines.DOF = 1; else delete final.defines.DOF;
        final.needsUpdate = true;
      }
      pass(final, null);
      presented++;
    } finally {
      renderer.info.autoReset = autoReset;
      renderer.setRenderTarget(target);
    }
  }
  return {
    render,
    hide() {},
    /** Depth of field for cutscenes and the phone camera: focus distance in metres, strength 0 (off) to 1. */
    setFocus(distance = 0, strength = 1) {
      focus.distance = Number.isFinite(distance) && distance > 0 ? distance : 0;
      focus.strength = focus.distance ? Math.max(0, Math.min(1, strength ?? 0)) : 0;
    },
    dispose() {
      scene.dispose();
      ao?.dispose();
      for (const level of levels) level.dispose();
      for (const m of [down, up, final, contact]) m?.dispose();
      quad.geometry.dispose();
    },
    canvas: null,
    settings,
    get presented() { return presented; },
  };
}
