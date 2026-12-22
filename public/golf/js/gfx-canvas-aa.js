// Anti-aliasing for frames drawn straight to a canvas created without MSAA: cockpit and
// interior views, and outdoor frames while the display is under heavy load. A fast
// luminance-directed edge blend (FXAA-style) over a copy of the finished frame.
import * as THREE from 'three';

// Luminance-directed edge blend (FXAA-style) of texture t at uv; texel is 1 / size.
export const FXAA_FUNCTION = /* glsl */ `
float gfxLuma(vec3 c) { return dot(sqrt(max(c, 0.0)), vec3(.299, .587, .114)); }
vec3 gfxFxaa(sampler2D t, vec2 uv, vec2 texel) {
  vec3 m = texture2D(t, uv).rgb;
  vec3 nw = texture2D(t, uv + vec2(-1., -1.) * texel).rgb;
  vec3 ne = texture2D(t, uv + vec2(1., -1.) * texel).rgb;
  vec3 sw = texture2D(t, uv + vec2(-1., 1.) * texel).rgb;
  vec3 se = texture2D(t, uv + vec2(1., 1.) * texel).rgb;
  float lm = gfxLuma(m), lnw = gfxLuma(nw), lne = gfxLuma(ne), lsw = gfxLuma(sw), lse = gfxLuma(se);
  float lo = min(lm, min(min(lnw, lne), min(lsw, lse)));
  float hi = max(lm, max(max(lnw, lne), max(lsw, lse)));
  if (hi - lo < max(.035, hi * .12)) return m;
  vec2 dir = vec2(-((lnw + lne) - (lsw + lse)), (lnw + lsw) - (lne + lse));
  float reduce = max((lnw + lne + lsw + lse) * .03125, 1. / 128.);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + reduce), -8., 8.) * texel;
  vec3 a = .5 * (texture2D(t, uv - dir / 6.).rgb + texture2D(t, uv + dir / 6.).rgb);
  vec3 b = .5 * a + .25 * (texture2D(t, uv - dir * .5).rgb + texture2D(t, uv + dir * .5).rgb);
  float lb = gfxLuma(b);
  return lb < lo || lb > hi ? a : b;
}`;

export const FXAA_GLSL = /* glsl */ `
uniform sampler2D tFrame;
uniform vec2 uTexel;
varying vec2 vUv;
${FXAA_FUNCTION}
void main() { gl_FragColor = vec4(gfxFxaa(tFrame, vUv, uTexel), 1.); }`;

/** Hand the program of `material` on `quad` to the driver now, as it is drawn into `target` (null: the canvas). */
export function compileFor(renderer, target, quad, camera, material = quad.material) {
  if (!renderer.compile) return;
  const previous = renderer.getRenderTarget();
  quad.material = material;
  renderer.setRenderTarget(target);
  try { renderer.compile(quad, camera); }
  finally { renderer.setRenderTarget(previous); }
}

export function createCanvasAA(renderer) {
  let frame = null;
  const material = new THREE.ShaderMaterial({
    uniforms: { tFrame: { value: null }, uTexel: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: FXAA_GLSL, depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const camera = new THREE.Camera();
  const size = new THREE.Vector2();
  // Made while the city loads, not in the frame that first enters a cockpit or a room.
  compileFor(renderer, null, quad, camera);
  return {
    /** Smooth the edges of what is on the canvas now. `render` is the unwrapped renderer.render. */
    apply(render = renderer.render.bind(renderer)) {
      renderer.getDrawingBufferSize(size);
      if (!size.x || !size.y) return;
      if (!frame || frame.image.width !== size.x || frame.image.height !== size.y) {
        frame?.dispose();
        frame = new THREE.FramebufferTexture(size.x, size.y);
        frame.minFilter = frame.magFilter = THREE.LinearFilter;
        material.uniforms.tFrame.value = frame;
      }
      material.uniforms.uTexel.value.set(1 / size.x, 1 / size.y);
      const target = renderer.getRenderTarget(), autoClear = renderer.autoClear, autoReset = renderer.info.autoReset;
      renderer.setRenderTarget(null);
      renderer.copyFramebufferToTexture(frame);
      renderer.autoClear = false;
      renderer.info.autoReset = false;
      render(quad, camera);
      renderer.autoClear = autoClear;
      renderer.info.autoReset = autoReset;
      renderer.setRenderTarget(target);
    },
    dispose() { frame?.dispose(); material.dispose(); quad.geometry.dispose(); },
  };
}

/**
 * Wrap renderer.render to notice frames drawn straight to the canvas. Call `begin()`
 * before the game frame and `end(presented)` after it: when the frame pipeline did not
 * present (cockpit, interiors, heavy load), the canvas gets the edge blend.
 */
export function watchDirectFrames(renderer) {
  const aa = createCanvasAA(renderer);
  const render = renderer.render.bind(renderer);
  let direct = false;
  renderer.render = (scene, camera) => {
    if (renderer.getRenderTarget() === null) direct = true;
    return render(scene, camera);
  };
  return {
    begin() { direct = false; },
    end(presented) { if (direct && !presented) aa.apply(render); },
  };
}
