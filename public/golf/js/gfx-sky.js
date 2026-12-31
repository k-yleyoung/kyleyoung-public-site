// Physically based sky for the city: Rayleigh and Mie scattering with ozone, a sun that
// reddens through golden hour and sets into blue hour, weather-driven cumulus and cirrus,
// stars, the moon and the glow of the town at night. The CPU half calibrates the same model
// to the existing noon palette and feeds the shared fog, reflection and sun colours, so
// every material that reads uZenith, uHorizon or uFogColor follows the real sky.
import * as THREE from 'three';
import { ATMOSPHERE_GLSL, duskFade, hazeFor, luminance, probeSky, skyRadiance, skySun, sunTransmittance } from './gfx-atmosphere.js';
import { FAR_VIEW_GLSL, GROUND_AMBIENT, GROUND_SUN, NOISE_GLSL, OVERCAST_FRAME_GAIN, PHOTO_OVERCAST, SKY, sunDirection } from './terrain.js';
import { postParameters, ungradeColour } from './gfx-post.js';
import { noiseUniforms } from './noise-map.js';
import { MOON, hourLight, lowSun } from './hour-light.js';

const RING = 6;
const NOON = sunDirection();
let noon = null;
function noonProbe() {
  return noon ??= probeSky(NOON, hazeFor({}), RING);
}
/**
 * One channel (`key`) of the haze round the whole horizon; the ring runs from the sun's side half way round, so its ends
 * count half. A geometric mean: the narrow glow under a low sun must not turn the haze orange in every other direction.
 */
export function ringMean(ring, key, scale = 1, offset = 0) {
  if (scale === 0) return offset;
  let sum = 0;
  for (let i = 0; i < ring.length; i++) sum += Math.log(Math.max(ring[i][key] * scale + offset, 1e-9)) * (i === 0 || i === ring.length - 1 ? 0.5 : 1);
  return Math.exp(sum / (ring.length - 1));
}
const around = (ring) => [0, 1, 2].map(c => ringMean(ring, c));

// The clear sky is white balanced per elevation band: the dome reads a table of colour
// weights at even steps of g = y^0.35 (y the sine of the elevation) so that, averaged round
// the horizon, the scattered noon sky has the photographed colours (terrain.js PHOTO_SKY).
// The scattering keeps everything else: the brighter sun side, the deeper sky opposite and
// every other hour, which are not calibrated.
export const SKY_KNOTS = 8;
const G = 0.35;
export const knotSine = (k) => Math.max(Math.pow(k / (SKY_KNOTS - 1), 1 / G), 0.0015);
const RING_AROUND = 12;
function ringRadiance(sun, y, haze) {
  const out = [0, 0, 0], c = Math.sqrt(1 - y * y);
  for (let i = 0; i < RING_AROUND; i++) {
    const a = 2 * Math.PI * (i + .5) / RING_AROUND;
    const r = skyRadiance({ x: Math.cos(a) * c, y, z: Math.sin(a) * c }, sun, haze);
    for (let k = 0; k < 3; k++) out[k] += r[k] / RING_AROUND;
  }
  return out;
}
let knots = null;
/** Colour weights per knot that turn the noon scattering into the photographed sky. */
export function skyWhite() {
  if (knots) return knots;
  const haze = hazeFor({});
  return knots = Array.from({ length: SKY_KNOTS }, (_, k) => {
    const y = knotSine(k);
    const target = SKY.at(Math.asin(y) * 180 / Math.PI);
    const sky = ringRadiance(NOON, y, haze);
    return target.map((v, c) => v / Math.max(sky[c], 1e-9));
  });
}

/** Uniforms shared through the weather uniforms (unique names: they are spread into many materials). */
export function skyUniforms() {
  const u = baseUniforms();
  u.uGfxOvercast = { value: new THREE.Vector3(...overcastWhite()) };
  return u;
}
function baseUniforms() {
  const u = {
    uGfxSun: { value: NOON.clone() },
    uGfxSunLight: { value: new THREE.Vector3(1, 1, 1) },
    uGfxWhite: { value: Array.from({ length: SKY_KNOTS }, () => new THREE.Vector3(1, 1, 1)) },
    uGfxAmbient: { value: new THREE.Vector3(0.5, 0.6, 0.8) },
    uGfxHaze: { value: hazeFor({}) },
    uGfxClear: { value: 1 },
    uGfxDusk: { value: 0 },
    uGfxCloud: { value: 0 },
    uGfxGlow: { value: new THREE.Vector3() },
    uGfxFogRing: { value: Array.from({ length: RING }, () => new THREE.Vector3()) },
    // Sun and sky on level ground, for the land the dome shows below the horizon (weather-light.js).
    uGfxLand: { value: new THREE.Color(...GROUND_SUN.map((v, c) => v + GROUND_AMBIENT[c])) },
  };
  // Start calibrated to the clear noon palette (pages that never set the weather).
  skyLight(u, {}, NOON);
  u.uGfxAmbient.value.set(SKY.zenith.r + SKY.horizon.r, SKY.zenith.g + SKY.horizon.g, SKY.zenith.b + SKY.horizon.b).multiplyScalar(0.5);
  return u;
}

// The overcast deck is the photographed one (terrain.js PHOTO_OVERCAST) at noon: its colour per
// unit of sky light, so it still dims through dusk. The target is taken through the overcast
// grade at the meter's floor, where a frame under a bright deck settles, with the measured gain.
export const OVERCAST = Object.freeze({ cloud: .9 });
const DECK_MEAN = .885; // mean of the deck's roll shading, mix(.78, 1, rolls)
let deck = null;
export function overcastWhite() {
  if (deck) return deck;
  const u = baseUniforms();
  skyLight(u, OVERCAST, NOON);
  const a = u.uGfxAmbient.value, light = .2126 * a.x + .7152 * a.y + .0722 * a.z;
  const look = postParameters(OVERCAST);
  const shown = [16, 8, 0].map(s => Math.min(.985, ((PHOTO_OVERCAST >> s) & 255) / 255 * OVERCAST_FRAME_GAIN));
  const target = ungradeColour(shown, look, look.exposureMin);
  return deck = target.map(v => v / (light * DECK_MEAN));
}

const sun = { x: 0, y: 0, z: 0 }, fallback = { x: 0, y: 0, z: 0 };
const near = [0, 0, 0], up = [0, 0, 0], transmission = [0, 0, 0];
let noonLight = null;
const cache = { height: null, haze: null, probe: null };
const lin = (c) => [c.r, c.g, c.b];
// The upper sky's tint (hour-light.js) sets in between 3 and 20 degrees up.
const UPPER = Array.from({ length: SKY_KNOTS }, (_, k) => THREE.MathUtils.smoothstep(k / (SKY_KNOTS - 1), .3, .7));
let noonWeights = null; // what turns the scattered noon sky into the photographed zenith, horizon and haze
function weighNoon(n) {
  const fog = around(n.ring);
  return { wz: lin(SKY.zenith).map((v, c) => v / n.zenith[c]), wh: lin(SKY.horizon).map((v, c) => v / n.horizon[c]), wf: lin(SKY.fog).map((v, c) => v / fog[c]) };
}

/**
 * Physically derived clear-sky colours for this weather and hour, on the scale of the photographed
 * noon sky and as bright at the horizon as the hour wants (hour-light.js), so the materials keep
 * their tuned exposure. The old fourth argument is a read-only palette. The
 * weather loop supplies its own output buffers in the fifth argument.
 */
export function skyLight(u, weather, low, _palette, out) {
  const hour = hourLight(weather?.night, weather?.twilight);
  const { night, twilight } = hour;
  const haze = hazeFor(weather);
  if (!Number.isFinite(low?.x) || !Number.isFinite(low?.y) || !Number.isFinite(low?.z)) low = lowSun(fallback, night, weather?.morning);
  skySun(sun, NOON, low, night, twilight);
  // Samples are relative to solar azimuth. Cache elevation and haze numerically
  // and keep the calibrated noon probe separate from the mutable weather probe.
  const n = noonProbe(), { wz, wh, wf } = noonWeights ??= weighNoon(n);
  let p = n;
  if (night || twilight || haze !== hazeFor()) {
    const heightKey = Math.round(sun.y * 1000), hazeKey = Math.round(haze * 100);
    if (cache.height !== heightKey || cache.haze !== hazeKey) {
      cache.probe = probeSky(sun, haze, RING, cache.probe);
      cache.height = heightKey; cache.haze = hazeKey;
    }
    p = cache.probe;
  }
  const exposure = hour.clear ? hour.dome * luminance(n.ambient) / Math.max(luminance(p.ambient), 1e-9) : 0;
  up[0] = hour.upR * exposure; up[1] = hour.upG * exposure; up[2] = exposure;
  near[0] = hour.lowR * exposure; near[1] = hour.lowG * exposure; near[2] = exposure;
  out ??= { zenith: [0, 0, 0], horizon: [0, 0, 0], fog: [0, 0, 0], dusk: 0 };
  for (let c = 0; c < 3; c++) {
    out.zenith[c] = p.zenith[c] * wz[c] * up[c];
    out.horizon[c] = p.horizon[c] * wh[c] * near[c];
    out.fog[c] = ringMean(p.ring, c) * wf[c] * near[c];
  }
  const dusk = duskFade(sun.y);
  if (u) {
    u.uGfxSun.value.set(sun.x, sun.y, sun.z);
    const white = skyWhite();
    for (let k = 0; k < SKY_KNOTS; k++) {
      const w = white[k], t = UPPER[k];
      u.uGfxWhite.value[k].set(w[0] * (near[0] + (up[0] - near[0]) * t), w[1] * (near[1] + (up[1] - near[1]) * t), w[2] * exposure);
    }
    u.uGfxHaze.value = haze;
    u.uGfxDusk.value = dusk;
    const t = sunTransmittance(sun.y, 1.6, haze, transmission), t0 = noonLight ??= sunTransmittance(NOON.y, 1.6, hazeFor());
    u.uGfxSunLight.value.set(t[0] / t0[0], t[1] / t0[1], t[2] / t0[2]).multiplyScalar(1 - dusk);
    for (let i = 0; i < RING; i++) u.uGfxFogRing.value[i].set(p.ring[i][0] * wf[0] * near[0], p.ring[i][1] * wf[1] * near[1], p.ring[i][2] * wf[2] * exposure);
  }
  out.dusk = dusk;
  return out;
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

// The clear sky's scattered light as a small table, drawn again when the sun or the haze changes: from the side away
// from the sun to the sun's side across, from the horizon up; the broad light in the left half, the dust's glow in the right.
const SCATTER = [48, 96];
const scatterMap = { value: null };

/** For a renderer whose frames go through the temporal pass: `draw(scene)` before the scene keeps the table current. */
export function scatterTable(renderer) {
  const target = new THREE.WebGLRenderTarget(2 * SCATTER[0], SCATTER[1], { type: THREE.HalfFloatType, depthBuffer: false });
  target.texture.name = 'sky scattering';
  const sun = { value: new THREE.Vector3() }, haze = { value: -1 };
  let drawn = false;
  const material = new THREE.ShaderMaterial({
    uniforms: { sun, haze }, defines: { ATMO_STEPS: STEPS.high }, depthTest: false, depthWrite: false,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform vec3 sun;
uniform float haze;
${ATMOSPHERE_GLSL}
void main() {
  vec2 cell = floor(gl_FragCoord.xy), size = vec2(${SCATTER[0]}., ${SCATTER[1]}.);
  bool right = cell.x >= size.x;
  if (right) cell.x -= size.x;
  vec2 at = cell / (size - 1.);
  float mu = max(at.y * at.y, .0015);
  float nu = mu * sun.y + (2. * at.x - 1.) * sqrt((1. - mu * mu) * max(0., 1. - sun.y * sun.y));
  vec3 broad, glow;
  atmoScatter(mu, nu, sun.y, haze, broad, glow);
  gl_FragColor = vec4(right ? glow : broad, 1.);
}`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material), camera = new THREE.Camera();
  quad.frustumCulled = false;
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target); // the program depends on where it draws
  renderer.compile(quad, camera);
  renderer.setRenderTarget(before);
  scatterMap.value = target.texture;
  renderer.domElement?.addEventListener?.('webglcontextrestored', () => { drawn = false; });
  return {
    draw(scene) {
      const u = skyDome(scene)?.material.uniforms;
      if (!u?.uGfxSun || (drawn && sun.value.equals(u.uGfxSun.value) && haze.value === u.uGfxHaze.value)) return;
      sun.value.copy(u.uGfxSun.value);
      haze.value = u.uGfxHaze.value;
      // A program still linking is left out of the frame (program-guard.js): draw again until it was there.
      drawn = renderer.properties.get(material).currentProgram?.isReady() ?? false;
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(quad, camera);
      renderer.setRenderTarget(before);
    },
  };
}

export const SKY_FRAGMENT = /* glsl */ `
uniform vec3 uZenith, uHorizon, uFogColor, uMoonDir;
uniform float uTime, uCloud, uNight, uRain;
uniform vec2 uDrift;
uniform vec3 uGfxSun, uGfxSunLight, uGfxAmbient, uGfxOvercast, uGfxLand;
uniform vec3 uGfxWhite[${SKY_KNOTS}];
uniform float uGfxHaze, uGfxClear, uGfxDusk, uFogDensity, uSnow;
varying vec3 vDir;
${NOISE_GLSL}
${ATMOSPHERE_GLSL}
${FAR_VIEW_GLSL}
#ifdef GFX_TAA
uniform sampler2D tGfxScatter;
vec3 gfxScatter(vec3 d) {
  const vec2 size = vec2(${SCATTER[0]}., ${SCATTER[1]}.);
  float nu = dot(d, uGfxSun);
  float across = sqrt(max(1e-8, (1. - d.y * d.y) * (1. - uGfxSun.y * uGfxSun.y)));
  vec2 at = vec2(clamp(.5 + .5 * (nu - d.y * uGfxSun.y) / across, 0., 1.), sqrt(clamp(d.y, 0., 1.)));
  at = (at * (size - 1.) + .5) / vec2(2. * size.x, size.y);
  return textureLod(tGfxScatter, at, 0.).rgb + atmoMiePhase(nu) * textureLod(tGfxScatter, at + vec2(.5, 0.), 0.).rgb;
}
#else
vec3 gfxScatter(vec3 d) { return atmoSky(d, uGfxSun, uGfxHaze); }
#endif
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
// and a low stratus sheet in rain. Distances are in kilometres; the cloud field is anchored
// to the world (uDrift carries the camera position) and drifts with the wind.
float gfxEdge;
// Field coordinates per kilometre: broad fair-weather cumulus strung out along the wind.
const vec2 GFX_FIELD = vec2(0.18, 0.25);
// A slow bend of the field, taken where the ray enters and leaves the layer, so outlines are
// irregular instead of round (two lookups per ray, not per step).
vec2 gfxBend0, gfxBend1;
vec2 gfxBend(vec2 q) { return 1.4 * (vec2(vnoise(q * 0.5 + 3.1), vnoise(q * 0.5 + 8.7)) - 0.5); }
// Relative thickness across the deck at p (km). Skip high frequencies where even their
// maximum contribution would leave clear air.
// gfxCalm is the same thickness without the turrets: heights follow it mostly, so the
// turrets roughen outlines and tops as bulges instead of standing up as fins.
float gfxCalm;
// Ragged outlines: lumps of 90 and 40 m, too fine for the march. They are looked up once per ray,
// where it meets the middle of the layer, and fade out before they get smaller than a pixel.
float gfxFray;
float gfxFrayAt(vec2 p, float range) {
  float near = 1.0 - smoothstep(9.0, 26.0, range);
  vec2 r = mat2(0.6, -0.8, 0.8, 0.6) * p;
  return (vnoise(r * 11.0 + 2.6) - 0.5) * (1.0 - smoothstep(20.0, 60.0, range))
    + near * (0.6 * (vnoise(p * 24.0 + 6.1) - 0.5));
}
float gfxThick(vec2 p, float rise) {
  vec2 q = p * GFX_FIELD + mix(gfxBend0, gfxBend1, clamp(rise, 0.0, 1.0));
  float c = 0.5 * vnoise(q);
  const float turrets = 0.12;
  gfxCalm = 0.0;
  if (c + 0.27 + 0.17 + turrets + 0.08 < gfxEdge) return 0.0;
  // Rotate the finer octaves off the lattice axes and shear the small lumps
  // with height so the sides of the cloud don't form vertical walls.
  vec2 r = mat2(0.8, -0.6, 0.6, 0.8) * p;
  c += 0.27 * vnoise(r * 0.95 + 5.2);
  if (c + 0.17 + turrets + 0.08 < gfxEdge) return 0.0;
  c += 0.17 * vnoise(p * 2.3 + 1.3 + rise * vec2(0.3, -0.2));
  gfxCalm = clamp((c - gfxEdge) / (1.0 - gfxEdge), 0.0, 1.0);
  // Cauliflower turrets on the tops and crisp, lumpy outlines (~200 m).
  c += turrets * (2.0 * vnoise(r * 5.1 + 3.7 + rise * vec2(0.5, 0.7)) - 1.0) + 0.1 * gfxFray;
  return clamp((c - gfxEdge) / (1.0 - gfxEdge), 0.0, 1.0);
}
const float GFX_BASE = 1.4;
float gfxDepth;
// Flat bases, then steep sides easing over a domed top. The power below one turns the
// smooth noise bump of a fair-weather cloud into a dome instead of a peak, while small
// fragments stay low and flat; the offset drops the thinnest fringe, which would otherwise
// stand up as droplet-shaped wisps.
float gfxTop(float thick) { float t = clamp(thick * 1.6 - 0.06, 0.0, 1.0); return gfxDepth * pow(t, 0.75) * (1.25 - 0.25 * t); }
vec2 gfxCumulus(vec3 d, vec2 origin, float t0) {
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
  gfxBend0 = gfxBend((d.xz * t0 + origin) * GFX_FIELD);
  gfxBend1 = gfxBend((d.xz * t0 * (1.0 + gfxDepth / GFX_BASE) + origin) * GFX_FIELD);
  float mid = t0 * (1.0 + 0.4 * gfxDepth / GFX_BASE);
  // Distances are drawn in, so far lumps stand up as heaps instead of lying down as streaks.
  float range = length(d.xz) * mid;
  gfxFray = gfxFrayAt(d.xz * mid * (1.45 * pow(max(range, 0.5), -0.38)) + origin, mid);
  float t = t0 * exp2((1.0 - fract(phase)) * interval);
  float stepRatio = exp2(interval) - 1.0;
  float alpha = 0.0, lit = 0.0;
  for (int i = 0; i < GFX_CLOUD_STEPS; i++) {
    float z = d.y * t - GFX_BASE;
    float rise = z / gfxDepth;
    float thick = gfxThick(d.xz * t + origin, rise);
    float inside = gfxTop(mix(gfxCalm, thick, 0.35)) - z;
    float dt = t * stepRatio;
    t += dt;
    if (inside <= 0.0) continue;
    // Flat bases stay crisp; the outlines soften over the thinnest fringe, as in the photos.
    float density = smoothstep(0.0, 0.04, min(z, inside)) * smoothstep(0.0, 0.09, thick);
    // Front-to-back extinction and shade from the column above each
    // sample. Fading both boundaries keeps shell entry and exit continuous.
    // Thin cloud lets the blue through: fringes and torn-off scraps are half transparent.
    float opacity = 1.0 - exp(-density * min(dt, 0.15) * mix(9.0, 26.0, smoothstep(0.03, 0.2, thick)));
    float weight = opacity * (1.0 - alpha);
    // Direct sun through the dome above, plus the light scattered through the whole cloud:
    // thin fair-weather cumulus overhead show light grey bases, not dark ones.
    lit += weight * (0.45 * exp(-inside * 9.0) + 0.45 * exp(-inside * 1.4) + 0.1 * rise);
    alpha += weight;
    if (alpha > 0.99) break;
  }
  // Bulges catch the light and the creases between them do not.
  lit = clamp(lit / max(alpha, 0.001) * (1.0 + 0.35 * gfxFray), 0.0, 1.0);
  return vec2(alpha * smoothstep(0.02, 0.105, d.y), lit);
}
vec4 gfxClouds(vec3 d, vec3 sky, float fade) {
  if (d.y <= 0.012) return vec4(0.);
  // World kilometres; the fixed phase starts the town under a typical fair-weather field, with
  // cumulus overhead as well as low in the sky (local/r3/sky/cloudcity.py picks it).
  vec2 wind = vec2(uTime * 0.0045 + 20.0, uTime * 0.0016 + 10.0) + uDrift * 4.0;
  float t0 = GFX_BASE / d.y;
  // Flat fair-weather cumulus when clear (about a tenth of the sky 15-40 degrees up, as in the
  // street photos), a broken deck of taller ones by half cover, nearly closed at one.
  // Fair-weather cover varies across the region (~12 km): clear stretches and cloudier patches.
  float cover = smoothstep(0.0, 1.0, uCloud);
  float region = vnoise((d.xz * t0 + wind) * 0.08 + 17.3) - 0.5;
  gfxEdge = mix(0.575, 0.3, cover) - 0.16 * region * (1.0 - cover)
    + 0.035 * smoothstep(6.0, 14.0, t0) * (1.0 - cover);
  gfxDepth = mix(0.5, 1.25, cover);
  float c = dot(d, uGfxSun);
  float skyLuma = dot(uGfxAmbient, vec3(0.2126, 0.7152, 0.0722));
  vec3 fill = mix(vec3(skyLuma), uGfxAmbient, 0.4);
  vec3 light = uGfxSunLight * (1.0 - 0.75 * uCloud);
  float silver = gfxHg(c, 0.75) * 2.2;
  float sheet = smoothstep(0.55, 0.95, uCloud) * smoothstep(0.012, 0.06, d.y);
  vec2 cloud = sheet < 1.0 && d.y > 0.02 ? gfxCumulus(d, wind, t0) : vec2(0.0);
  float alpha = cloud.x, lit = cloud.y;
  // By day the camera holds detail in the cloud: grey-blue bases, near-white tops, as measured on
  // the photos (photo-light.js). A low sun lights them far more strongly than the dim sky does.
  float noon = smoothstep(0.12, 0.5, uGfxSun.y);
  vec3 col = fill * mix(0.51 + 0.36 * lit, 0.8 + 0.1 * lit, noon) + mix(vec3(0.045, 0.04, 0.035), vec3(0.045, 0.055, 0.033), noon)
    + light * mix(vec3(0.085 + lit * 1.2), lit * vec3(0.48, 0.5, 0.38), noon) + light * lit * silver * 0.3;
  // Overcast: a low stratus sheet, the photographed bright grey-white with soft rolls, darker in rain.
  if (sheet > 0.0) {
    vec2 under = d.xz * (0.9 / d.y) * 0.6 + wind * 0.8;
    float rolls = 0.65 * fbm(under) + 0.35 * fbm(under * vec2(3.1, 1.2) + 4.0);
    vec3 stratus = uGfxOvercast * skyLuma * mix(0.78, 1.0, rolls) * (1.0 - 0.3 * uRain) + light * 0.08;
    col = mix(col, stratus, sheet);
    alpha = max(alpha, sheet);
  }
  // A town under low cloud lights the deck from below at night.
  vec3 night = mix(vec3(dot(uHorizon, vec3(0.2126, 0.7152, 0.0722))), uHorizon, 0.5) * 1.1 + vec3(0.018, 0.012, 0.007) * (0.4 + 1.6 * uCloud);
  col = mix(col, night, uGfxDusk);
  // Aerial perspective: distant cloud fades into the horizon haze.
  col = mix(col, sky, (1.0 - exp(-t0 / 24.0)) * 0.85 * (1.0 - sheet));
  alpha *= fade;
  if (uCloud >= 0.7 || d.y <= 0.05) return vec4(col, alpha);
  // Cirrus wisps at 9 km in fair weather: patches of fine streaks along the wind.
  vec2 high = d.xz * (9.0 / d.y) * 0.08 + wind * 0.25 + vec2(19.8, 36.4);
  // Curl the streaks with a slow warp so they hook and fray instead of running straight.
  high += 0.8 * (vec2(vnoise(high * 0.3), vnoise(high * 0.3 + 9.4)) - 0.5);
  vec2 along = vec2(0.94, 0.34);
  vec2 comb = vec2(dot(high, along), dot(high, vec2(-along.y, along.x)) * 2.6);
  // Most of the sky has no patch of them: below this the streaks could not show.
  float patches = smoothstep(0.6, 0.8, fbm(high * 0.4 + 7.0));
  if (patches < 0.3) return vec4(col, alpha);
  float wisps = fbm(comb * 1.7) * patches;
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
  float g = pow(clamp(d.y, 0.0, 1.0), ${G});
  // Physically scattered clear sky, white balanced per elevation band to the photographed noon sky.
  float band = g * ${(SKY_KNOTS - 1).toFixed(1)};
  int knot = int(min(band, ${(SKY_KNOTS - 2).toFixed(1)}));
  vec3 clear = gfxScatter(up) * mix(uGfxWhite[knot], uGfxWhite[knot + 1], band - float(knot));
  // The night and cloud palette leaves the horizon gently, so the haze over the land has no upper edge.
  vec3 palette = mix(uHorizon, uZenith, g * smoothstep(0.0, 0.12, d.y));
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
  // Below the horizon the farmland goes on past the camera's range, into the haze every material fades to.
  float pixel = length(fwidth(d));
  col = mix(uFogColor, col, smoothstep(-0.03, 0.02, d.y));
  if (d.y < 0.0) col = farView(d, pixel, col);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

// The sky dome, cached per scene: a lookup by name walks the whole scene graph (0.1-0.15 ms a
// frame). The cache is checked to still be the named dome in that scene, else looked up again.
const domes = new WeakMap();
function skyDome(scene) {
  if (!scene?.getObjectByName) return null;
  const cached = domes.get(scene);
  if (cached?.name === 'daylight sky') {
    let root = cached;
    while (root.parent) root = root.parent;
    if (root === scene) return cached;
  }
  const mesh = scene.getObjectByName('daylight sky') ?? null;
  if (mesh) domes.set(scene, mesh); else domes.delete(scene);
  return mesh;
}

/**
 * Whether a temporal pass (TAA) follows: the cloud march then jitters its steps per frame.
 * Returns true when the sky dome was found.
 */
export function skyTemporal(scene, on) {
  const material = skyDome(scene)?.material;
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
  const mesh = skyDome(scene);
  if (!mesh?.material?.isShaderMaterial) return false;
  const material = mesh.material;
  if (material.userData.gfxSky) return true;
  const u = material.uniforms;
  for (const [k, v] of Object.entries(weatherUniforms ?? {})) if (k.startsWith('uGfx')) u[k] = v;
  for (const [k, v] of Object.entries(skyUniforms())) u[k] ??= v;
  Object.assign(u, noiseUniforms());
  u.tGfxScatter = scatterMap;
  for (const k of ['uTime', 'uCloud', 'uNight', 'uRain', 'uSnow', 'uFogDensity']) u[k] ??= weatherUniforms?.[k] ?? { value: 0 };
  u.uZenith ??= weatherUniforms?.uZenith ?? { value: SKY.zenith.clone() };
  u.uHorizon ??= weatherUniforms?.uHorizon ?? { value: SKY.horizon.clone() };
  u.uFogColor ??= weatherUniforms?.uFogColor ?? { value: SKY.fog.clone() };
  u.uMoonDir ??= { value: new THREE.Vector3().copy(MOON) };
  u.uDrift ??= { value: new THREE.Vector2() };
  material.defines = {
    ...material.defines, ATMO_STEPS: STEPS[tier] ?? STEPS.high, ATMO_SUN: '0.0075',
    GFX_CLOUD_STEPS: CLOUD_STEPS[tier] ?? CLOUD_STEPS.high, NOISE_MAP: 1,
  };
  material.fragmentShader = SKY_FRAGMENT;
  material.userData.gfxSky = true;
  material.needsUpdate = true;
  return true;
}
