// Physically based sky for the city: Rayleigh and Mie scattering with ozone, a sun that
// reddens through golden hour and sets into blue hour, weather-driven cumulus and cirrus,
// stars, the moon and the glow of the town at night. The CPU half calibrates the same model
// to the existing noon palette and feeds the shared fog, reflection and sun colours, so
// every material that reads uZenith, uHorizon or uFogColor follows the real sky.
import * as THREE from 'three';
import { ATMOSPHERE_GLSL, duskFade, hazeFor, luminance, probeSky, skySun, sunTransmittance } from './gfx-atmosphere.js';
import { NOISE_GLSL, SKY, sunDirection } from './terrain.js';

const RING = 6;
const NOON = sunDirection();
let noon = null;
function noonProbe() {
  return noon ??= probeSky(NOON, hazeFor({}), RING);
}
const mean = (list) => [0, 1, 2].map(c => list.reduce((s, v) => s + v[c], 0) / list.length);

/** Uniforms shared through the weather uniforms (unique names: they are spread into many materials). */
export function skyUniforms() {
  const u = {
    uGfxSun: { value: NOON.clone() },
    uGfxSunLight: { value: new THREE.Vector3(1, 1, 1) },
    uGfxWhiteZenith: { value: new THREE.Vector3(1, 1, 1) },
    uGfxWhiteHorizon: { value: new THREE.Vector3(1, 1, 1) },
    uGfxAmbient: { value: new THREE.Vector3(0.5, 0.6, 0.8) },
    uGfxHaze: { value: hazeFor({}) },
    uGfxClear: { value: 1 },
    uGfxDusk: { value: 0 },
    uGfxCloud: { value: 0 },
    uGfxGlow: { value: new THREE.Vector3() },
    uGfxFogRing: { value: Array.from({ length: RING }, () => new THREE.Vector3()) },
  };
  // Start calibrated to the clear noon palette (pages that never set the weather).
  skyLight(u, {}, NOON, { zenith: SKY.zenith, horizon: SKY.horizon, fog: SKY.fog });
  u.uGfxAmbient.value.set(SKY.zenith.r + SKY.horizon.r, SKY.zenith.g + SKY.horizon.g, SKY.zenith.b + SKY.horizon.b).multiplyScalar(0.5);
  return u;
}

const sun = { x: 0, y: 0, z: 0 };
let noonLight = null;
const cache = { key: '', probe: null };
const lin = (c) => [c.r, c.g, c.b];

/**
 * Physically derived clear-sky colours for this weather, matched in brightness to the
 * artist palette (`clear`: {zenith, horizon, fog} THREE.Colors without cloud) so the
 * materials keep their tuned exposure. Writes the gfx uniforms; returns linear colours.
 */
export function skyLight(u, weather, low, clear) {
  const night = weather.night ?? 0, twilight = weather.twilight ?? 0;
  const haze = hazeFor(weather);
  skySun(sun, NOON, low, night, twilight);
  const key = `${sun.x.toFixed(3)},${sun.y.toFixed(3)},${sun.z.toFixed(3)},${haze.toFixed(2)}`;
  if (cache.key !== key) { cache.key = key; cache.probe = probeSky(sun, haze, RING); }
  const p = cache.probe, n = noonProbe();
  const wz = lin(SKY.zenith).map((v, c) => v / n.zenith[c]);
  const wh = lin(SKY.horizon).map((v, c) => v / n.horizon[c]);
  const fogNoon = mean(n.ring);
  const wf = lin(SKY.fog).map((v, c) => v / fogNoon[c]);
  const horizon = p.horizon.map((v, c) => v * wh[c]);
  const exposure = luminance(lin(clear.horizon)) / Math.max(luminance(horizon), 1e-9);
  const zenith = p.zenith.map((v, c) => v * wz[c] * exposure);
  for (let c = 0; c < 3; c++) horizon[c] *= exposure;
  const ringMean = mean(p.ring).map((v, c) => v * wf[c]);
  const fogExposure = luminance(lin(clear.fog)) / Math.max(luminance(ringMean), 1e-9);
  const fog = ringMean.map(v => v * fogExposure);
  const dusk = duskFade(sun.y);
  if (u) {
    u.uGfxSun.value.set(sun.x, sun.y, sun.z);
    u.uGfxWhiteZenith.value.set(wz[0] * exposure, wz[1] * exposure, wz[2] * exposure);
    u.uGfxWhiteHorizon.value.set(wh[0] * exposure, wh[1] * exposure, wh[2] * exposure);
    u.uGfxHaze.value = haze;
    u.uGfxDusk.value = dusk;
    const t = sunTransmittance(sun.y, 1.6, haze), t0 = noonLight ??= sunTransmittance(NOON.y, 1.6, hazeFor({}));
    u.uGfxSunLight.value.set(t[0] / t0[0], t[1] / t0[1], t[2] / t0[2]).multiplyScalar(1 - dusk);
    for (let i = 0; i < RING; i++) u.uGfxFogRing.value[i].set(...p.ring[i].map((v, c) => v * wf[c] * fogExposure));
  }
  return { zenith, horizon, fog, dusk };
}

/** After the cloud and night blends: the probe the materials read, and the cloud ambient. */
export function finishSkyLight(u, clear) {
  const weight = clear;
  u.uGfxClear.value = weight;
  const a = u.uGfxAmbient.value;
  a.set(u.uZenith.value.r + u.uHorizon.value.r, u.uZenith.value.g + u.uHorizon.value.g, u.uZenith.value.b + u.uHorizon.value.b).multiplyScalar(0.5);
}

const STEPS = { low: 6, medium: 10, high: 14 };
const CLOUD_STEPS = { low: 8, medium: 12, high: 16 };

export const SKY_FRAGMENT = /* glsl */ `
uniform vec3 uZenith, uHorizon, uFogColor, uMoonDir;
uniform float uTime, uCloud, uNight, uRain;
uniform vec2 uDrift;
uniform vec3 uGfxSun, uGfxSunLight, uGfxWhiteZenith, uGfxWhiteHorizon, uGfxAmbient;
uniform float uGfxHaze, uGfxClear, uGfxDusk;
varying vec3 vDir;
${NOISE_GLSL}
${ATMOSPHERE_GLSL}
float gfxHg(float c, float g) { return (1. - g * g) / (12.566 * pow(1. + g * g - 2. * g * c, 1.5)); }
float gfxStars(vec3 d) {
  vec2 p = d.xz / (1.0 + d.y) * 345.0;
  vec2 cell = floor(p);
  float seed = hash21(cell);
  vec2 shift = 0.23 + 0.54 * vec2(hash21(cell + 28.8), hash21(cell - 42.1));
  float distance = length(fract(p) - shift);
  float aa = max(length(fwidth(p)) * 0.58, 0.022);
  float point = 1.0 - smoothstep(0.028, 0.028 + aa, distance);
  // Few bright stars, many faint ones, a slow scintillation near the horizon.
  float magnitude = pow(hash21(cell + 6.9), 3.0);
  float twinkle = 1.0 + 0.35 * sin(uTime * (2.0 + 5.0 * hash21(cell + 3.1)) + seed * 40.0) * (1.0 - smoothstep(0.1, 0.6, d.y));
  return point * step(0.978, seed) * (0.18 + 0.82 * magnitude) * twinkle * smoothstep(0.05, 0.35, d.y);
}
// Cumulus grows from a common condensation level, with high cirrus behind it
// and a low stratus sheet in rain. Distances are in kilometres.
float gfxBillow(vec2 p) { return 1.0 - abs(2.0 * vnoise(p) - 1.0); }
float gfxEdge;
// Relative thickness across the deck. Skip high frequencies where even their
// maximum contribution would leave clear air.
float gfxThick(vec2 xz, vec2 wind, float rise) {
  vec2 q = xz * 0.62 + wind;
  float c = 0.59 * vnoise(q);
  const float billow = 0.055;
  if (c + 0.26 + 0.15 + 0.5 * billow < gfxEdge) return 0.0;
  // Rotate the finer octaves off the lattice axes and shear the small billows
  // with height so the sides of the cloud don't form vertical walls.
  vec2 r = mat2(0.8, -0.6, 0.6, 0.8) * q;
  c += 0.26 * vnoise(r * 2.13 + 5.2);
  if (c + 0.15 + 0.5 * billow < gfxEdge) return 0.0;
  c += 0.15 * vnoise(q * 4.37 + 1.3 + rise * vec2(0.42, -0.21));
  c += billow * (gfxBillow(r * 9.8 + 3.7 + rise * vec2(1.3, 1.7)) - 0.5);
  return clamp((c - gfxEdge) / (1.0 - gfxEdge), 0.0, 1.0);
}
const float GFX_BASE = 1.4;
float gfxDepth;
// Rounded domes: near-vertical at the outline, easing over the top. The square root turns
// the smooth noise bump of a small fair-weather cloud into a round dome instead of a peak.
float gfxTop(float thick) { float t = min(thick * 1.6, 1.0); return gfxDepth * sqrt(t) * (1.25 - 0.25 * t); }
vec2 gfxCumulus(vec3 d, vec2 wind, float t0) {
  // Anchor samples to horizontal distances from the viewer. With a fixed
  // vertical step, adjacent rows see unrelated slices of a distant cloud,
  // leaving horizontal gaps. A geometric progression fits the whole layer
  // into the same step budget at every elevation.
  float interval = log2(1.0 + gfxDepth / GFX_BASE) / float(GFX_CLOUD_STEPS);
  float radius = max(length(d.xz) * t0, 0.5);
  float phase = log2(radius) / interval;
#ifdef GFX_TAA
  phase += fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))) + fract(uTime * 37.0));
#endif
  float t = t0 * exp2((1.0 - fract(phase)) * interval);
  float stepRatio = exp2(interval) - 1.0;
  float alpha = 0.0, lit = 0.0;
  for (int i = 0; i < GFX_CLOUD_STEPS; i++) {
    float z = d.y * t - GFX_BASE;
    float rise = z / gfxDepth;
    float thick = gfxThick(d.xz * t, wind, rise);
    float inside = gfxTop(thick) - z;
    float dt = t * stepRatio;
    t += dt;
    if (inside <= 0.0) continue;
    float density = smoothstep(0.0, 0.075, min(z, inside)) * smoothstep(0.0, 0.12, thick);
    // Front-to-back extinction and shade from the column above each
    // sample. Fading both boundaries keeps shell entry and exit continuous.
    float opacity = 1.0 - exp(-density * min(dt, 0.15) * 15.0);
    float weight = opacity * (1.0 - alpha);
    lit += weight * (0.78 * exp(-inside * 9.0) + 0.22 * rise);
    alpha += weight;
    if (alpha > 0.99) break;
  }
  lit /= max(alpha, 0.001);
  return vec2(alpha * smoothstep(0.02, 0.105, d.y), lit);
}
vec4 gfxClouds(vec3 d, vec3 sky, float fade) {
  if (d.y <= 0.012) return vec4(0.);
  vec2 wind = vec2(uTime * 0.0045, uTime * 0.0016) + uDrift * 4.0;
  // A few flat fair-weather cumulus when clear, a broken deck of taller ones by half cover,
  // nearly closed at one.
  float cover = smoothstep(0.0, 1.0, uCloud);
  gfxEdge = mix(0.75, 0.3, cover);
  gfxDepth = mix(0.38, 1.25, cover);
  float t0 = GFX_BASE / d.y;
  float c = dot(d, uGfxSun);
  float skyLuma = dot(uGfxAmbient, vec3(0.2126, 0.7152, 0.0722));
  vec3 fill = mix(vec3(skyLuma), uGfxAmbient, 0.4);
  vec3 light = uGfxSunLight * (1.0 - 0.75 * uCloud);
  float silver = gfxHg(c, 0.75) * 2.2;
  float sheet = smoothstep(0.55, 0.95, uCloud) * smoothstep(0.012, 0.06, d.y);
  vec2 cloud = sheet < 1.0 && d.y > 0.02 ? gfxCumulus(d, wind, t0) : vec2(0.0);
  float alpha = cloud.x, lit = cloud.y;
  vec3 col = fill * (0.51 + 0.36 * lit) + vec3(0.045, 0.04, 0.035)
    + light * (0.085 + lit * (1.2 + silver * 0.33));
  // Overcast: a low stratus sheet, soft grey undulation, darker in rain.
  if (sheet > 0.0) {
    vec2 under = d.xz * (0.9 / d.y) * 0.6 + wind * 0.8;
    float rolls = 0.65 * fbm(under) + 0.35 * fbm(under * vec2(3.1, 1.2) + 4.0);
    vec3 stratus = mix(vec3(skyLuma), fill, 0.5) * mix(0.6, 1.0, rolls) * (1.0 - 0.3 * uRain) + light * 0.08;
    col = mix(col, stratus, sheet);
    alpha = max(alpha, sheet);
  }
  // A town under low cloud lights the deck from below at night.
  vec3 night = mix(vec3(dot(uHorizon, vec3(0.2126, 0.7152, 0.0722))), uHorizon, 0.5) * 1.1 + vec3(0.018, 0.012, 0.007) * (0.4 + 1.6 * uCloud);
  col = mix(col, night, uGfxDusk);
  // Aerial perspective: distant cloud fades into the horizon haze.
  col = mix(col, sky, (1.0 - exp(-t0 / 38.0)) * 0.75);
  alpha *= fade;
  if (uCloud >= 0.7 || d.y <= 0.05) return vec4(col, alpha);
  // Cirrus wisps at 9 km in fair weather: patches of fine streaks along the wind.
  vec2 high = d.xz * (9.0 / d.y) * 0.08 + wind * 0.25 + vec2(19.8, 36.4);
  // Curl the streaks with a slow warp so they hook and fray instead of running straight.
  high += 0.8 * (vec2(vnoise(high * 0.3), vnoise(high * 0.3 + 9.4)) - 0.5);
  vec2 along = vec2(0.94, 0.34);
  vec2 comb = vec2(dot(high, along), dot(high, vec2(-along.y, along.x)) * 2.6);
  float wisps = fbm(comb * 1.7) * smoothstep(0.6, 0.8, fbm(high * 0.4 + 7.0));
  float cirrus = smoothstep(0.3, 0.6, wisps) * smoothstep(0.05, 0.3, d.y) * (1.0 - smoothstep(0.3, 0.7, uCloud)) * 0.26;
  vec3 cirrusCol = mix(fill * 1.2 + light * 0.55, night, uGfxDusk);
  float behind = (1.0 - alpha) * cirrus * fade;
  alpha += behind;
  col = mix(col, cirrusCol, behind / max(alpha, 0.001));
  return vec4(col, alpha);
}
void main() {
  vec3 d = normalize(vDir);
  vec3 up = normalize(vec3(d.x, max(d.y, 0.0015), d.z));
  float g = pow(clamp(d.y, 0.0, 1.0), 0.35);
  // Physically scattered clear sky, white balanced to the noon palette at zenith and horizon.
  vec3 clear = atmoSky(up, uGfxSun, uGfxHaze) * mix(uGfxWhiteHorizon, uGfxWhiteZenith, g);
  vec3 palette = mix(uHorizon, uZenith, g);
  vec3 col = mix(palette, clear, uGfxClear);
  // The sun's disc, limb darkened, reddened by the same air.
  float c = dot(d, uGfxSun);
  float angle = sqrt(max(0.0, 2.0 * (1.0 - c)));
  float aa = max(fwidth(angle), 1e-5);
  float disc = 1.0 - smoothstep(ATMO_SUN - aa, ATMO_SUN + aa, angle);
  float limb = sqrt(max(0.0, 1.0 - min(1.0, angle / ATMO_SUN) * min(1.0, angle / ATMO_SUN)));
  vec3 sunDisc = uGfxSunLight / max(max(uGfxSunLight.r, uGfxSunLight.g), max(uGfxSunLight.b, 0.02))
    * disc * (0.55 + 0.45 * limb) * 2.4 * smoothstep(-0.01, 0.005, d.y);
  float fade = smoothstep(0.012, 0.02, d.y);
  vec4 cloud = gfxClouds(d, col, fade);
  col += sunDisc * (1.0 - cloud.a) * (1.0 - uGfxDusk) * (1.0 - 0.9 * uCloud);
  col = mix(col, cloud.rgb, cloud.a);
  if (uGfxDusk > 0.05) {
    float open = (1.0 - cloud.a) * (1.0 - 0.97 * uCloud);
    float lunar = max(dot(d, uMoonDir), 0.0);
    float moonAA = clamp(fwidth(lunar), 0.000003, 0.000027);
    float moon = smoothstep(0.999988 - moonAA, 0.999988 + moonAA, lunar);
    // Light pollution: sodium and LED glow low over town, stronger under cloud.
    float glow = exp(-max(d.y, 0.0) * 9.0);
    col += uGfxDusk * glow * vec3(0.024, 0.018, 0.014) * (0.6 + 1.3 * uCloud + 0.8 * uRain);
    col += uGfxDusk * open * (vec3(0.68, 0.78, 1.0) * gfxStars(d) * 0.75 * (1.0 - 0.6 * glow)
      + vec3(0.78, 0.84, 0.92) * (moon * 0.95 + pow(lunar, 300.0) * 0.05 + pow(lunar, 24.0) * 0.012 * (1.0 + 3.0 * uGfxHaze / 4.0)));
  }
  // Ground below the horizon meets the fogged terrain.
  col = mix(uFogColor, col, smoothstep(-0.03, 0.02, d.y));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

/**
 * Whether a temporal pass (TAA) follows: the cloud march then jitters its steps per frame.
 * Returns true when the sky dome was found.
 */
export function skyTemporal(scene, on) {
  const material = scene?.getObjectByName?.('daylight sky')?.material;
  if (!material?.userData?.gfxSky) return false;
  if (!!material.defines.GFX_TAA !== !!on) {
    if (on) material.defines.GFX_TAA = 1; else delete material.defines.GFX_TAA;
    material.needsUpdate = true;
  }
  return true;
}

/**
 * Replace the city's sky dome shader in place, keeping its shared uniforms. Idempotent;
 * returns false when the scene has no sky dome yet.
 */
export function installSky(scene, weatherUniforms, tier = 'high') {
  const mesh = scene?.getObjectByName?.('daylight sky');
  if (!mesh?.material?.isShaderMaterial) return false;
  const material = mesh.material;
  if (material.userData.gfxSky) return true;
  const u = material.uniforms;
  for (const [k, v] of Object.entries(weatherUniforms ?? {})) if (k.startsWith('uGfx')) u[k] = v;
  for (const [k, v] of Object.entries(skyUniforms())) u[k] ??= v;
  u.uRain ??= weatherUniforms?.uRain ?? { value: 0 };
  material.defines = {
    ...material.defines, ATMO_STEPS: STEPS[tier] ?? STEPS.high, ATMO_SUN: '0.0075',
    GFX_CLOUD_STEPS: CLOUD_STEPS[tier] ?? CLOUD_STEPS.high,
  };
  material.fragmentShader = SKY_FRAGMENT;
  material.userData.gfxSky = true;
  material.needsUpdate = true;
  return true;
}
