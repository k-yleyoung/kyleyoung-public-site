// Night lights mirrored by wet ground: street lamps, signal lenses and oncoming headlights
// drawn as the long, narrow streaks a rain-soaked road makes (tight across the view,
// stretched along it), collapsing to sharp points in standing water.
//
// The lamp list is read each frame from the scene the road is drawn in: the street-light halo
// batch (street-lights.js, the instanced attribute `aLamp`) and the lit signal lenses
// (traffic-signals.js, 'active signal lenses'). Nothing in those modules changes. Another
// module can register its own light source with `matLightSources.push(fn)`, where
// fn(out, max) writes [x, y, z, r, g, b, strength] rows into `out` and returns the count.
//
// Host contract: include after HEADLIGHT_GLSL (uHeadlight* uniforms), MAT_PBR_GLSL; pass
// `matLightUniforms()` into the material and call `matCollectLights` from onBeforeRender.
import * as THREE from 'three';
import { MAX_VEHICLE_HEADLIGHTS } from './headlight-shader.js';

export const MAT_MAX_LAMPS = 16;
export const matLightSources = [];

const lamps = Array.from({ length: MAT_MAX_LAMPS }, () => new THREE.Vector4());
const colours = Array.from({ length: MAT_MAX_LAMPS }, () => new THREE.Vector3());
export const MAT_LIGHTS = {
  uMatLamp: { value: lamps },
  uMatLampColour: { value: colours },
  uMatLampCount: { value: 0 },
};

export const matLightUniforms = () => MAT_LIGHTS;

// Street lamp colours (linear), matched to the halo palette in street-lights.js.
const LED = [1.0, 0.93, 0.80];
const GLOBE = [1.0, 0.62, 0.30];
const ROW = 7;
const candidates = new Float32Array(160 * ROW);
const order = new Int32Array(160);
const dist2 = new Float32Array(160);
const extra = new Float32Array(32 * ROW);
let glow = null, lenses = null, searchedAt = -1e9, lastFrame = -1;

function findSources(scene, frame) {
  // Forget sources removed from the scene (a rebuilt town) and look again every few seconds.
  if (glow && !glow.parent) glow = null;
  if (lenses && !lenses.parent) lenses = null;
  if ((glow && lenses) || frame - searchedAt < 240) return;
  searchedAt = frame;
  scene.traverse(o => {
    if (!glow && o.geometry?.attributes?.aLamp && o.geometry.isInstancedBufferGeometry) glow = o;
    if (!lenses && o.isInstancedMesh && o.name === 'active signal lenses') lenses = o;
  });
}

/** Copy the lights nearest the camera into the shared uniforms; once per rendered frame. */
export function matCollectLights(renderer, scene, camera) {
  if (!renderer?.info || !scene?.traverse || !camera) return;
  const frame = renderer.info.render.frame;
  if (frame === lastFrame) return;
  lastFrame = frame;
  findSources(scene, frame);
  const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
  let n = 0;
  const push = (x, y, z, r, g, b, s) => {
    if (n >= 160) return;
    const o = n * ROW;
    candidates[o] = x; candidates[o + 1] = y; candidates[o + 2] = z;
    candidates[o + 3] = r; candidates[o + 4] = g; candidates[o + 5] = b; candidates[o + 6] = s;
    dist2[n] = (x - cx) * (x - cx) + (y - cy) * (y - cy) + (z - cz) * (z - cz);
    order[n] = n;
    n++;
  };
  if (glow?.parent && glow.visible !== false) {
    const a = glow.geometry.attributes.aLamp.array;
    const count = Math.min(glow.geometry.instanceCount, a.length / 4);
    for (let i = 0; i < count; i++) {
      const warm = a[4 * i + 3] > 0.5;
      const c = warm ? GLOBE : LED;
      push(a[4 * i], a[4 * i + 1], a[4 * i + 2], c[0], c[1], c[2], warm ? 0.8 : 1.0);
    }
  }
  if (lenses?.parent && lenses.count > 0 && lenses.instanceColor) {
    const m = lenses.instanceMatrix.array, c = lenses.instanceColor.array;
    for (let i = 0; i < lenses.count; i++) {
      const r = c[3 * i], g = c[3 * i + 1], b = c[3 * i + 2];
      const peak = Math.max(r, g, b);
      if (peak < 0.05) continue;
      push(m[16 * i + 12], m[16 * i + 13], m[16 * i + 14], r / peak, g / peak, b / peak, 0.9);
    }
  }
  for (const source of matLightSources) {
    const k = Math.min(source(extra, 32) | 0, 32);
    for (let i = 0; i < k; i++) {
      const o = i * ROW;
      push(extra[o], extra[o + 1], extra[o + 2], extra[o + 3], extra[o + 4], extra[o + 5], extra[o + 6]);
    }
  }
  // Partial selection of the nearest MAT_MAX_LAMPS (n is small).
  const keep = Math.min(n, MAT_MAX_LAMPS);
  for (let i = 0; i < keep; i++) {
    let best = i;
    for (let j = i + 1; j < n; j++) if (dist2[order[j]] < dist2[order[best]]) best = j;
    const t = order[i]; order[i] = order[best]; order[best] = t;
    const o = order[i] * ROW;
    lamps[i].set(candidates[o], candidates[o + 1], candidates[o + 2], candidates[o + 6]);
    colours[i].set(candidates[o + 3], candidates[o + 4], candidates[o + 5]);
  }
  MAT_LIGHTS.uMatLampCount.value = keep;
}

export const MAT_LIGHTS_GLSL = /* glsl */ `
#ifndef MAT_LAMPS
#define MAT_LAMPS ${MAT_MAX_LAMPS}
#endif
uniform vec4 uMatLamp[${MAT_MAX_LAMPS}];
uniform vec3 uMatLampColour[${MAT_MAX_LAMPS}];
uniform int uMatLampCount;
// One light seen in the wet surface: angular offsets of the light from the mirror direction,
// narrow across the view and long along it ('stretch' grows with the film's roughness).
float matStreak(vec3 R, vec3 L, float across, float along) {
  vec2 r = normalize(R.xz + vec2(1e-6)), l = normalize(L.xz + vec2(1e-6));
  float side = r.x * l.y - r.y * l.x;
  if (dot(r, l) <= 0.0) return 0.0;
  float rise = L.y - R.y;
  return exp(-side * side / (across * across) - rise * rise / (along * along));
}
// Night reflections of lamps, signals and headlights in a wet surface at P (normal N).
// 'wet' scales the film, 'rough' its blur; the result adds to the lit colour.
vec3 matLampStreaks(vec3 P, vec3 N, vec3 V, float rough, float wet) {
  #ifdef MAT_OFF
  return vec3(0.0);
  #endif
  if (wet <= 0.01) return vec3(0.0);
  vec3 R = reflect(-V, N);
  if (R.y <= 0.0) return vec3(0.0);
  float nv = max(dot(N, V), 1e-3);
  float F = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
  float film = clamp(rough, 0.02, 0.6);
  float across = 0.0025 + 0.03 * film;
  float along = 0.006 + 0.55 * film * film + 0.05 * film;
  // A narrow lobe holds more light at its peak.
  float peak = (0.35 + 2.4 * (1.0 - smoothstep(0.02, 0.35, film))) * F * wet;
  vec3 sum = vec3(0.0);
  // Constant loop bounds per preset. Stop before reading unused slots from a previous frame.
  int count = min(uMatLampCount, MAT_LAMPS);
  for (int i = 0; i < MAT_LAMPS; i++) {
    if (i >= count) break;
    vec4 lamp = uMatLamp[i];
    vec3 d = lamp.xyz - P;
    float r2 = dot(d, d);
    if (d.y <= 0.2 || r2 > 32400.0) continue;
    float s = matStreak(R, d * inversesqrt(r2), across, along);
    sum += uMatLampColour[i] * (lamp.w * s * (1.0 - smoothstep(9000.0, 32400.0, r2)));
  }
  // Oncoming headlights: each lens shines toward the surface only inside its beam.
  int cars = min(uHeadlightCount, ${MAX_VEHICLE_HEADLIGHTS});
  for (int i = 0; i < ${MAX_VEHICLE_HEADLIGHTS}; i++) {
    if (i >= cars) break;
    vec3 o = uHeadlightOrigin[i].xyz;
    vec3 side = uHeadlightSide[i].xyz * uHeadlightSide[i].w;
    vec3 aim = uHeadlightAim[i].xyz;
    for (int k = 0; k < 2; k++) {
      vec3 lens = o + (k == 0 ? side : -side);
      vec3 d = lens - P;
      float r2 = dot(d, d);
      if (r2 > 14400.0 || d.y <= 0.05) continue;
      vec3 l = d * inversesqrt(r2);
      float beam = smoothstep(0.55, 0.92, dot(aim, -l));
      if (beam <= 0.0) continue;
      sum += vec3(1.0, 0.92, 0.80) * (2.2 * uHeadlightOrigin[i].w * beam * matStreak(R, l, across, along));
    }
  }
  return sum * peak;
}
`;
