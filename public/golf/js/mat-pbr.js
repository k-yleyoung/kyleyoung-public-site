// Shared physically based shading helpers for the city's hand-written GLSL materials
// (roads, ground and buildings). The city draws with WebGL 2 in both renderer modes;
// the WebGPU path only post-processes that frame, so these chunks serve both.
//
// Contract for host shaders: include NOISE_GLSL (terrain.js) first, and declare
// uZenith, uHorizon (vec3) themselves. Every symbol here starts with `mat`.
import * as THREE from 'three';
import { graphicsQuality } from './config.js';

/** Seconds, advanced by the road meshes' onBeforeRender. Drives rain ripples. */
export const MAT_CLOCK = { value: 0 };

/**
 * Hook for the lighting pass: a GLSL chunk that defines
 * `vec3 matEnvironment(vec3 R, float rough, vec3 sky)` may be registered here before
 * the city materials are built, for example to add an environment probe. The default
 * returns the analytic sky passed in.
 */
export const materialHooks = { environmentGLSL: null };

export function matEnvironmentGLSL() {
  return materialHooks.environmentGLSL ?? /* glsl */ `
vec3 matEnvironment(vec3 R, float rough, vec3 sky) { return sky; }`;
}

/** The graphics preset the city materials compile for (the game's saved preset or ?q=). */
export function matTier() {
  try { return graphicsQuality(); } catch { return 'high'; }
}

/**
 * Shader defines for a preset: low compiles the materials pass out (MAT_OFF), medium drops
 * the finest crack networks and block reflections in puddles (MAT_LITE).
 */
export function matDefines(tier = matTier()) {
  return tier === 'low' ? { MAT_OFF: 1 } : tier === 'medium' ? { MAT_LITE: 1, MAT_NO_PUDDLE_BLOCK: 1, MAT_LAMPS: 8 } : {};
}

export const MAT_PBR_GLSL = /* glsl */ `
// Integer hashes: well distributed at any world coordinate (no 251-cell period).
float matHash(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)) + 65536);
  uint h = q.x * 1597334677u ^ q.y * 3812015801u;
  h ^= h >> 16; h *= 0x7feb352du; h ^= h >> 15; h *= 0x846ca68bu; h ^= h >> 16;
  return float(h) * (1.0 / 4294967295.0);
}
vec2 matHash2(vec2 p) {
  return vec2(matHash(p), matHash(p + vec2(57.0, 113.0)));
}
// Box-filtered coverage of the band |t| < w for a pixel of width fw centred at distance d >= 0.
float matBand(float d, float w, float fw) {
  fw = max(fw, 1e-5);
  return clamp((min(d + 0.5 * fw, w) - max(d - 0.5 * fw, -w)) / fw, 0.0, 1.0);
}
// Distance to the nearest Voronoi border (bisector of the two nearest jittered sites),
// in cell units, and a symmetric id for that border.
float matCellEdge(vec2 p, out float edgeId, out float cellId) {
  vec2 i = floor(p), f = fract(p);
  float d1 = 9.0, d2 = 9.0;
  vec2 c1 = vec2(0.0), c2 = vec2(1.0), k1 = vec2(0.0), k2 = vec2(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = g + 0.12 + 0.76 * matHash2(i + g);
      vec2 r = o - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; c2 = c1; k2 = k1; d1 = d; c1 = o; k1 = i + g; }
      else if (d < d2) { d2 = d; c2 = o; k2 = i + g; }
    }
  }
  edgeId = matHash(k1 + k2 + vec2(0.37, 0.71) * (k1 * k2).yx);
  cellId = matHash(k1 + 11.3);
  return abs(dot(f - 0.5 * (c1 + c2), normalize(c2 - c1)));
}
// Surface-gradient bump mapping from a world-space height field (metres). No tangents.
// Call in uniform control flow: it takes screen derivatives of 'height'.
vec3 matBump(vec3 N, vec3 pos, float height) {
  #ifdef MAT_OFF
  return N;
  #endif
  vec3 dpdx = dFdx(pos), dpdy = dFdy(pos);
  float dhdx = dFdx(height), dhdy = dFdy(height);
  vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  if (abs(det) < 1e-12) return N;
  vec3 grad = sign(det) * (dhdx * r1 + dhdy * r2);
  return normalize(abs(det) * N - grad);
}
float matFresnel(float f0, float nv) {
  float m = 1.0 - clamp(nv, 0.0, 1.0);
  float m2 = m * m;
  return f0 + (1.0 - f0) * m2 * m2 * m;
}
// GGX specular lobe times N.L (radiance scale for a unit light).
float matGGX(vec3 N, vec3 V, vec3 L, float rough) {
  vec3 H = normalize(L + V);
  float nh = max(dot(N, H), 0.0), nl = max(dot(N, L), 0.0), nv = max(dot(N, V), 1e-3);
  float a = max(rough * rough, 0.002), a2 = a * a;
  float d = nh * nh * (a2 - 1.0) + 1.0;
  float k = 0.5 * a;
  float vis = 0.25 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
  return min(a2 / (3.14159 * d * d) * vis * nl, 60.0);
}
// The weather sky gradient seen along R, softened by roughness. Below the horizon:
// dim street and lawn bounce.
vec3 matSky(vec3 R, float rough) {
  float up = R.y;
  vec3 sky = mix(uHorizon, uZenith, pow(clamp(up, 0.0, 1.0), mix(0.38, 0.85, rough)));
  vec3 ground = uHorizon * vec3(0.30, 0.31, 0.27);
  return mix(ground, sky, smoothstep(-0.10 - 0.35 * rough, 0.03 + 0.22 * rough, up));
}
// Concentric ripples from raindrops on standing water. Returns a normal offset in xz.
vec2 matRipples(vec2 p, float time, float rain) {
  if (rain <= 0.01) return vec2(0.0);
  vec2 sum = vec2(0.0);
  for (int layer = 0; layer < 2; layer++) {
    vec2 q = p * (layer == 0 ? 5.5 : 8.3) + float(layer) * 17.0;
    vec2 i = floor(q), f = fract(q);
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y));
        vec2 h = matHash2(i + g + float(layer) * 31.0);
        if (h.x > 0.35 + 0.6 * rain) continue;
        float phase = fract(time * (0.9 + 0.5 * h.y) + h.x * 7.0);
        vec2 r = g + 0.15 + 0.7 * h - f;
        float d = length(r);
        float radius = phase * 0.85;
        float ring = sin(clamp((d - radius) * 22.0, -3.14159, 3.14159)) * (1.0 - smoothstep(0.0, 0.15, abs(d - radius)));
        sum += ring * (1.0 - phase) * (1.0 - phase) * r / max(d, 1e-3);
      }
    }
  }
  return sum * 0.16 * rain;
}
`;

/** A 1x1 placeholder for optional samplers so a material never samples an unbound unit. */
export function matPlaceholderTexture(rgba = [128, 128, 128, 255]) {
  const texture = new THREE.DataTexture(new Uint8Array(rgba), 1, 1, THREE.RGBAFormat);
  texture.needsUpdate = true;
  return texture;
}
