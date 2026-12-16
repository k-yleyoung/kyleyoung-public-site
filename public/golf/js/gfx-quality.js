// Quality tiers for the city frame pipeline. The game's graphics setting (low, medium,
// high; ?q= or the settings menu) picks a row; ?renderer=webgl uses the row's WebGL post.
// Pure data and helpers: no DOM, no three.js.

function halton(index, base) {
  let f = 1, r = 0;
  for (let i = index; i > 0; i = Math.floor(i / base)) { f /= base; r += f * (i % base); }
  return r;
}

/** Sub-pixel camera offsets for temporal anti-aliasing, centred on the pixel. */
export const HALTON = Object.freeze(Array.from({ length: 8 }, (_, i) => Object.freeze([halton(i + 1, 2) - .5, halton(i + 1, 3) - .5])));

export const GFX_TIERS = Object.freeze({
  // Direct WebGL with the canvas's own MSAA; the physical sky with fewer steps.
  low: Object.freeze({ sky: 6, webgpu: null, webgl: null }),
  // WebGL post: MSAA scene, half-resolution contact occlusion, bloom, exposure and grade.
  // WebGPU only with ?renderer=webgpu.
  medium: Object.freeze({
    sky: 10,
    webgpu: Object.freeze({ taa: true, motionBlur: false, farShadowEvery: 2 }),
    webgl: Object.freeze({ samples: 4, bloomLevels: 4, ao: true }),
  }),
  // WebGPU: cascaded shadows, AO, aerial perspective, TAA, auto-exposure, bloom, motion blur.
  high: Object.freeze({
    sky: 14,
    webgpu: Object.freeze({ taa: true, motionBlur: true, farShadowEvery: 2 }),
    // The WebGL fallback at pixel ratio 2: FXAA in the final pass instead of 4x MSAA.
    webgl: Object.freeze({ samples: 0, bloomLevels: 5, ao: true }),
  }),
});

export function gfxSettings(tier) {
  return GFX_TIERS[tier] ?? GFX_TIERS.medium;
}

/**
 * Which pipeline this page will try: 'webgpu', 'webgl' (post) or null (direct).
 * `gpu` is whether WebGPU is preferred (navigator.gpu present and not ?renderer=webgl).
 */
export function gfxPath(tier, gpu, search = '') {
  const settings = gfxSettings(tier);
  const forced = new URLSearchParams(search).get('renderer') === 'webgpu';
  if (gpu && (tier === 'high' || forced)) return 'webgpu';
  return settings.webgl ? 'webgl' : null;
}

/** The pipelines anti-alias themselves, so the canvas can skip multisampling. */
export function canvasAntialias(tier, gpu, search = '') {
  return gfxPath(tier, gpu, search) === null;
}
