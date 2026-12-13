// The city's environment probe for glossy materials (wet roads and puddles, paving, glass,
// gore pools): the materials' hook in mat-pbr.js gets the physical sky the dome draws, with
// the forward-scattered glow around the sun, broken cloud, and the town's sodium and LED
// glow low on the horizon at night. Registered on import: modules that bake the hook into
// module-level shader strings must load after this one, so the city entry modules import it
// first. Hosts without the shared sky uniforms (uGfxHaze stays 0) keep their analytic sky.
// Helper names carry the materials' 'mat' prefix (mat-surfaces.test.mjs).
import { materialHooks } from './mat-pbr.js';

export const ENVIRONMENT_GLSL = /* glsl */ `
uniform vec3 uGfxSun, uGfxSunLight, uGfxAmbient, uGfxGlow;
uniform float uGfxHaze, uGfxCloud, uGfxDusk;
float matGfxNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(matHash(i), matHash(i + vec2(1.0, 0.0)), f.x),
             mix(matHash(i + vec2(0.0, 1.0)), matHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 matEnvironment(vec3 R, float rough, vec3 sky) {
  if (uGfxHaze <= 0.0) return sky;
  float up = R.y;
  float open = smoothstep(-0.02, 0.12, up);
  // Haze lit from behind by the sun: the long warm glare on wet streets at golden hour.
  vec3 level = normalize(vec3(R.x, max(up, 0.0), R.z));
  float toward = max(dot(level, uGfxSun), 0.0);
  float aureole = exp((toward - 1.0) * mix(38.0, 5.0, rough));
  float low = 1.0 - smoothstep(0.0, 0.5, uGfxSun.y);
  vec3 env = sky + uGfxSunLight * aureole * (0.35 + 0.9 * low) * (1.0 - 0.85 * uGfxCloud)
    * smoothstep(-0.15, 0.05, up);
  // Cloud in the reflected sky: shapes on smooth water, the average cover on rough films.
  float cover = uGfxCloud;
  if (rough < 0.35 && up > 0.02) {
    vec2 q = R.xz / (up + 0.12) * 1.6;
    float n = 0.65 * matGfxNoise(q) + 0.35 * matGfxNoise(q * 2.7 + 5.0);
    float shapes = smoothstep(0.66 - 0.5 * uGfxCloud, 0.84 - 0.3 * uGfxCloud, n);
    cover = mix(shapes, cover, smoothstep(0.05, 0.35, rough));
  }
  vec3 cloud = uGfxAmbient * 1.1 + uGfxSunLight * 0.3;
  env = mix(env, cloud, cover * open * 0.7 * (1.0 - 0.5 * uGfxDusk));
  // Night: the town's lamps light the low haze and cloud.
  env += uGfxGlow * exp(-max(up, 0.0) * 7.0) * smoothstep(-0.25, 0.0, up);
  return env;
}`;

materialHooks.environmentGLSL ??= ENVIRONMENT_GLSL;

/** Night glow of the town's lights on the low sky (linear colour), for uGfxGlow. */
export function townGlow(out, { night = 0, cloud = 0, rain = 0, mist = 0 }) {
  const k = night * (0.6 + 1.3 * cloud + 0.8 * rain + 0.6 * Math.min(1, mist));
  return out.set(0.03 * k, 0.022 * k, 0.013 * k);
}
