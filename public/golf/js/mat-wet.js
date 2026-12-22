// Rain on hard ground: darker soaked albedo, a glossy film, and standing water in low spots
// that mirrors the sky and the surrounding block (street-reflections.js), with rain ripples.
// Shared by the road ribbons, the ground tiles and the street paving of the building material.
//
// Host contract: include NOISE_GLSL, MAT_PBR_GLSL and the environment hook first, declare
// uWetness, uZenith and uHorizon, and pass `matWetUniforms()` into the material.
import { MAT_CLOCK } from './mat-pbr.js';
import { PUDDLE_BLOCK, PUDDLE_REFLECTION_GLSL } from './street-reflections.js';

export function matWetUniforms(weather = {}) {
  return { uRain: weather.uRain ?? { value: 0 }, uMatClock: MAT_CLOCK, ...PUDDLE_BLOCK };
}

export const MAT_WET_GLSL = /* glsl */ `
uniform float uRain, uMatClock;
// Hosts short of texture units define MAT_NO_PUDDLE_BLOCK: puddles then mirror only the sky.
#ifndef MAT_NO_PUDDLE_BLOCK
${PUDDLE_REFLECTION_GLSL}
#endif
// The street direction on road ribbons (unit xz), zero elsewhere: the open corridor of sky
// down a street reflects brighter than the roofs and crowns either side of it.
vec2 matCorridor = vec2(0.0);
float matValue1(float x) {
  float i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(matHash(vec2(i, 7.0)), matHash(vec2(i + 1.0, 7.0)), f);
}
// How much of the reflected ray R is blocked by the town skyline (roofs and tree crowns a
// few degrees above the horizon), softened by the film's roughness.
float matSkyline(vec3 R, float rough) {
  float az = atan(R.z, R.x);
  float n = 0.6 * matValue1(az * 7.0) + 0.4 * matValue1(az * 23.0 + 3.0);
  float along = abs(dot(normalize(R.xz + vec2(1e-5)), matCorridor));
  float top = mix(0.07 + 0.17 * n, 0.012 + 0.05 * n, smoothstep(0.86, 0.985, along));
  float blur = 0.012 + 0.35 * rough * rough;
  return 1.0 - smoothstep(top - blur, top + blur, R.y);
}
// Water collects where 'pool' (0 dry crown .. 1 pothole) exceeds a level set by wetness.
// Porosity is how much darker the soaked material gets.
float matWetness(inout vec3 albedo, inout float rough, inout float f0, float porosity, float pool, float dist) {
  #ifdef MAT_OFF
  return 0.0;
  #endif
  float wet = clamp(uWetness, 0.0, 1.0);
  if (wet <= 0.001) return 0.0;
  // As it dries the crown and the high spots go pale first; hollows, ruts and gutters stay dark longest.
  float damp = clamp((1.5 * wet - 0.55 * (1.0 - clamp(1.4 * pool, 0.0, 1.0))) / 0.95, 0.0, 1.0) * smoothstep(0.0, 0.1, wet);
  float soak = damp * (0.55 + 0.45 * smoothstep(0.15, 0.55, pool));
  albedo *= 1.0 - porosity * soak;
  // While it rains a running film covers the crown too, and the whole street shines towards the sky;
  // once it stops the stones stand out of the water again and only the hollows keep their gloss.
  float film = max(soak, 0.92 * damp * smoothstep(0.05, 0.6, uRain));
  rough = mix(rough, min(rough, 0.13 + 0.22 * (1.0 - pool)), film);
  f0 = max(f0, 0.02);
  float level = 1.06 - 0.50 * wet;
  float puddle = smoothstep(level, level + 0.05 + 0.0015 * dist, pool) * (1.0 - smoothstep(140.0, 230.0, dist));
  albedo *= 1.0 - 0.45 * puddle;
  // Rain on distant puddles blurs their mirror where single ripples are below a pixel.
  rough = mix(rough, 0.02 + 0.1 * clamp(uRain, 0.0, 1.0) * smoothstep(8.0, 25.0, dist), puddle);
  return puddle;
}
// The water surface normal: flat, with rain ripples close to the camera.
vec3 matWaterNormal(vec3 N, vec2 p, float puddle, float dist) {
  #ifdef MAT_OFF
  return N;
  #endif
  if (puddle <= 0.0) return N;
  // Ripples are a few centimetres across: past ~14 m they alias into speckle at grazing view.
  vec2 rip = dist < 14.0 ? matRipples(p, uMatClock, clamp(uRain, 0.0, 1.0)) * (1.0 - smoothstep(6.0, 14.0, dist)) : vec2(0.0);
  return normalize(mix(N, normalize(vec3(rip.x, 1.0, rip.y)), puddle));
}
// After lighting: environment and block reflection by the specular film.
vec3 matReflect(vec3 lit, vec3 pos, vec3 N, vec3 V, float rough, float f0, float puddle, float dist, float sky) {
  #ifdef MAT_OFF
  return lit;
  #endif
  float nv = max(dot(N, V), 1e-3);
  float F = matFresnel(f0, nv);
  float gloss = 1.0 - clamp(rough, 0.0, 1.0);
  gloss *= gloss * gloss;
  if (F * gloss < 0.002 || dist > 210.0) return lit;
  vec3 R = reflect(-V, N);
  vec3 env = matEnvironment(R, rough, matSky(R, rough));
  // Distant roofs and crowns: dark, lit by the sky like the facades.
  env = mix(env, uHorizon * vec3(0.20, 0.23, 0.20), 0.85 * matSkyline(R, rough));
  #ifndef MAT_NO_PUDDLE_BLOCK
  // Close up, puddles and the wet film mirror the actual block: facades and crowns.
  if ((puddle > 0.02 || uWetness > 0.3) && dist < 44.0) {
    // A rough film smears the image along the view direction, into vertical streaks on screen:
    // jitter the ray's elevation by noise that varies only across the view.
    vec2 across = normalize(vec2(-V.z, V.x) + vec2(1e-5));
    float smear = clamp(rough * (1.0 - puddle) + 0.04 * clamp(uRain, 0.0, 1.0), 0.0, 0.5);
    // Streaks a few centimetres wide close by, wider far off, so they never alias to speckle.
    float freq = 4.0 / (1.0 + 0.12 * dist);
    vec3 Rb = R;
    Rb.y = max(0.004, Rb.y * (1.0 + 3.0 * smear * (vnoise(vec2(dot(pos.xz, across) * freq, 3.1)) - 0.35)));
    vec3 block = puddleBlock(pos + vec3(0.0, 0.02, 0.0), normalize(Rb), env, dist);
    env = mix(env, block, mix(1.0, 0.7, smear));
  }
  #endif
  // Open sky above the surface; tree cover and night darken it through 'sky'.
  return mix(lit, env * sky * (1.0 + 0.14 * smoothstep(0.1, 0.7, puddle)), clamp(F * gloss, 0.0, 1.0));
}
`;
