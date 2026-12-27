// Quality tiers for the city frame pipeline. The game's graphics setting (low, medium,
// high; ?q= or the settings menu) picks a row; ?renderer=webgl uses the row's WebGL post.
// Pure data and helpers: no DOM, no three.js.

function halton(index, base) {
  let f = 1, r = 0;
  for (let i = index; i > 0; i = Math.floor(i / base)) { f /= base; r += f * (i % base); }
  return r;
}

/**
 * Sub-pixel camera offsets for temporal anti-aliasing, centred on the pixel. A scene drawn smaller than the picture
 * needs more of them, so every pixel of the picture gets samples close to its centre (JITTER, 16).
 */
export const JITTER = Object.freeze(Array.from({ length: 16 }, (_, i) => Object.freeze([halton(i + 1, 2) - .5, halton(i + 1, 3) - .5])));
export const HALTON = Object.freeze(Array.from({ length: 8 }, (_, i) => Object.freeze([halton(i + 1, 2) - .5, halton(i + 1, 3) - .5])));

export const GFX_TIERS = Object.freeze({
  // Direct WebGL with the canvas's own MSAA; the physical sky with fewer steps.
  low: Object.freeze({ sky: 6, webgpu: null, webgl: null }),
  // WebGL post: MSAA scene, half-resolution contact occlusion, bloom, exposure and grade; light shafts and motion
  // blur until the device steps down a rung (gfx-webgl-post.js ease).
  // WebGPU only with ?renderer=webgpu.
  medium: Object.freeze({
    sky: 10,
    webgpu: Object.freeze({ taa: true, motionBlur: false, farShadowEvery: 2 }),
    webgl: Object.freeze({ samples: 4, bloomLevels: 4, ao: true, shafts: true, motionBlur: true }),
  }),
  // WebGPU: cascaded shadows, AO, aerial perspective, TAA, auto-exposure, bloom, motion blur.
  high: Object.freeze({
    sky: 14,
    // The scene is drawn at `scale` of the picture's width and height; temporal anti-aliasing rebuilds the rest. In motion
    // 80 % looks as good as full size, but brick courses and number plates are softer standing still, so only a device
    // that has stepped down gets it: its canvas is at .875 by then (display-quality.js), and .875 * .915 = .8.
    webgpu: Object.freeze({ taa: true, scale: 1, easedScale: .915, motionBlur: true, farShadowEvery: 3 }),
    // The WebGL fallback: FXAA in the final pass instead of 4x MSAA.
    webgl: Object.freeze({ samples: 0, bloomLevels: 5, ao: true, shafts: true, motionBlur: true }),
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
