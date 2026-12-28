// Terrain meshes and the ground shader.
import * as THREE from 'three';
import { TURF_DETAIL_GLSL } from './turf-detail.js';
import { LAND_GRADE_GLSL } from './land-grade.js';
import { FIELD_GLSL } from './land-fields.js';
import { vegUniforms } from './veg-uniforms.js';
import { GOLF_TURF_GLSL, PAVING_GLSL, WET_PAVEMENT_GLSL } from './surface-material.js';
import { CANOPY_SHADOW_GLSL } from './canopy-shadows.js';
import { HEADLIGHT_GLSL } from './headlight-shader.js';
import { STREET_LIGHT_GLSL } from './street-lights.js';
import { MAT_PBR_GLSL, matDefines, matEnvironmentGLSL } from './mat-pbr.js';
import { MAT_WET_GLSL, matWetUniforms } from './mat-wet.js';
import { MAT_GROUND_GLSL } from './mat-ground.js';
import { MAT_CONDITION, matConditionMap } from './mat-condition.js';
import { releaseTexture } from './gpu-release.js';
import { MAT_LIGHTS_GLSL, matLightUniforms } from './mat-lights.js';
import { NOISE_LOOKUP_GLSL } from './noise-map.js';
import { SUN } from './config.js';
import { EXTINCTION_GLSL, postParameters, ungradeColour } from './gfx-post.js';

export const SCENIC_EDGE_WIDTH = 13;

/** Unit vector pointing at the sun (X east, Y up, Z south). */
export function sunDirection() {
  const az = THREE.MathUtils.degToRad(SUN.azimuth);
  const el = THREE.MathUtils.degToRad(SUN.elevation);
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
}

/**
 * The clear summer sky as the Chillicothe Street View photos show it: display sRGB by
 * elevation in degrees, the median of 430 sunny photos read column by column from the top
 * (local/next/light/skystats.py; nothing above 45 degrees, so the zenith carries the trend on).
 * Pale haze at the horizon, a steady blue (hue ~215) that deepens overhead; no cyan band.
 */
export const PHOTO_SKY = Object.freeze([
  [0, 0xd8e2ea], [1, 0xd4e3f0], [3, 0xd0e3f4], [5, 0xc8daf5], [7, 0xb7d0f6], [9, 0xb2ccf7],
  [12, 0xa6c4f7], [15, 0x99bbf6], [20, 0x8eb1f4], [25, 0x86aaf1], [31, 0x81a6f0], [40, 0x7fa2ed], [90, 0x7295e4],
]);
// The overcast deck of the street photos (9 overcast frames): bright, nearly neutral grey-white.
export const PHOTO_OVERCAST = 0xd2d8dd;
// Measured display gain on that target for the WebGPU frame (9 overcast pairs, local/r3/sky/oc.py).
export const OVERCAST_FRAME_GAIN = 1.1;

// The full WebGPU frame (scattered sunlight, TAA, the exposure meter) shows the dome a trace
// darker than the grade alone predicts. Measured against the photos (36 clear pairs, 6-45
// degrees; local/next/light/measure.py), the dome's targets are pre-compensated by this gain.
export const SKY_FRAME_GAIN = Object.freeze([1.015, 1.02, 1.01]);
const DAY_LOOK = postParameters({});
const domeColour = (hex) => {
  const display = [16, 8, 0].map((s, i) => Math.min(.985, ((hex >> s) & 255) / 255 * SKY_FRAME_GAIN[i]));
  const rgb = ungradeColour(display, DAY_LOOK);
  return new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2], THREE.LinearSRGBColorSpace);
};

/** Display sRGB hex of the photographed clear sky at this elevation (degrees). */
export function photoSkyAt(degrees) {
  const table = PHOTO_SKY;
  let i = 0;
  while (i < table.length - 2 && degrees > table[i + 1][0]) i++;
  const [a, ca] = table[i], [b, cb] = table[i + 1];
  const t = Math.min(1, Math.max(0, (degrees - a) / (b - a)));
  const ch = (c, s) => (c >> s) & 255;
  return [16, 8, 0].reduce((hex, s) => hex | (Math.round(ch(ca, s) + (ch(cb, s) - ch(ca, s)) * t) << s), 0);
}

// Scene-linear colours that the camera grade (gfx-post.js DAY_GRADE) shows as the photos.
export const SKY = {
  zenith: domeColour(photoSkyAt(90)),
  horizon: domeColour(photoSkyAt(3)),
  // Clear haze ends in the sky's own colour at the horizon, so far land meets the sky without an edge.
  fog: domeColour(photoSkyAt(0.086)),
  sun: new THREE.Color(0xfff0d8),
  // Ground fog of a clear day: none. Weather brings its own (weather-light.js); clear air is AERIAL_EXTINCTION.
  fogDensity: 0,
  /** Scene-linear clear sky [r, g, b] at this elevation (degrees). */
  at: (degrees) => domeColour(photoSkyAt(degrees)).toArray(),
};

// Clear-day light on the ground (linear, before exposure). The sun carries most of it, as at a
// Missouri summer noon, so sunlit lawns reach the photographed fresh green while shade, which
// the WebGPU cascades take the sun's share from, stays deep (photo 0070).
export const GROUND_SUN = Object.freeze([0.86, 0.82, 0.69]);
export const GROUND_AMBIENT = Object.freeze([0.38, 0.44, 0.53]);
// Sky light left under a full crown.
export const CROWN_SKY = .65;

export const NOISE_GLSL = /* glsl */ `
// Reduce each lattice point before multiplying. At the edges of town adjacent
// centimetre samples can otherwise round to the same floating-point value.
float hash21(vec2 p) { p = fract(mod(p, 251.0) * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
#ifdef NOISE_MAP
${NOISE_LOOKUP_GLSL}
#else
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}
#endif
float fbm(vec2 p) { return 0.5 * vnoise(p) + 0.25 * vnoise(p * 2.03 + 7.1) + 0.125 * vnoise(p * 4.01 + 3.3) + 0.0625 * vnoise(p * 8.07 + 1.7); }
`;

export const ATMOSPHERE_GLSL = /* glsl */ `
// Clear air along the whole line of sight, and the low fog of rain, mist and snow. A view down from a
// helicopter spends more of its sightline above that fog.
vec3 aerialHaze(float range, float eyeHeight, float surfaceHeight, float density) {
  float fog = range * density * mix(1.0, 0.43, smoothstep(32.0, 205.0, eyeHeight - surfaceHeight));
  return 1.0 - exp(-range * ${EXTINCTION_GLSL} - fog * fog);
}`;

// The camera draws land up to 7 km away. From the air the farmland goes on for another 40 km to the
// horizon: the sky dome shows it there (gfx-sky.js), and the drawn land turns into the same fields on
// its last kilometres, so the place where one takes over from the other can't be seen.
export const FAR_LAND = Object.freeze({
  height: 228, // m: the plain round Chillicothe, between its creeks and its ridges
  from: 4600, to: 6700, // m over the ground from the eye: the drawn land turns into farFields
  field: [0.145, 0.168, 0.072], // linear albedo: the mean of farFields' pattern, which it fades to
});
export const FAR_LAND_GLSL = /* glsl */ `
// Fields of 40 and 80 acres between hedgerows, and woods along the creeks. blur: metres of land under a pixel.
vec3 farFields(vec2 p, float blur) {
  float lie = hash21(floor(p / 804.0) + 40.0);
  vec2 size = lie < 0.3 ? vec2(402.0, 804.0) : lie < 0.6 ? vec2(804.0, 402.0) : vec2(402.0);
  vec2 cell = floor(p / size), at = p - cell * size;
  vec2 side = min(at, size - at);
  vec3 land = mix(vec3(0.120, 0.160, 0.052), vec3(0.262, 0.262, 0.128), hash21(cell));
  float wood = smoothstep(0.555, 0.59 + 0.0004 * blur, 0.62 * vnoise(p * 0.0019) + 0.38 * vnoise(p * 0.0091 + 3.7));
  wood = max(wood, 0.45 * (1.0 - smoothstep(6.0, 14.0 + blur, min(side.x, side.y))));
  land = mix(land, vec3(0.068, 0.094, 0.042), wood);
  return mix(land, vec3(${FAR_LAND.field.join(', ')}), smoothstep(60.0, 420.0, blur));
}`;
const LAND_SNOW_GLSL = /* glsl */ `
vec3 landSnow(vec3 col) { return mix(col, vec3(0.76, 0.82, 0.90), 0.86 * smoothstep(0.0, 0.45, uSnow)); }`;
/** For the sky dome: the land it shows below the horizon, seen along d, in uGfxLand's light and the haze of its distance. */
export const FAR_VIEW_GLSL = /* glsl */ `
${ATMOSPHERE_GLSL}
${FAR_LAND_GLSL}
${LAND_SNOW_GLSL}
vec3 farView(vec3 d, float pixel, vec3 air) {
  float down = max(-d.y, 1e-4), range = max(cameraPosition.y - ${FAR_LAND.height.toFixed(1)}, 2.0) / down;
  vec3 land = farFields(cameraPosition.xz + d.xz * range, range * pixel * (1.0 + 1.0 / down));
  return mix(landSnow(land) * uGfxLand, air, aerialHaze(range, cameraPosition.y, ${FAR_LAND.height.toFixed(1)}, uFogDensity));
}`;

const VERT = /* glsl */ `
attribute vec2 yardProfile;
varying vec2 vYard;
varying vec3 vWorld;
void main() {
  vYard = yardProfile;
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

export const SCENIC_GLSL = /* glsl */ `
${LAND_GRADE_GLSL}
#ifdef SCENIC_PHOTO
uniform sampler2D tScenic;
uniform vec4 uScenic;
vec3 scenicColor(vec2 p) {
  return landColour(texture2D(tScenic, clamp((p - uScenic.xy) / uScenic.zw, 0.0, 1.0)).rgb);
}
#endif
`;

export const LAWN_GLSL = /* glsl */ `
${TURF_DETAIL_GLSL}
#ifdef GROUND_MATERIALS
uniform sampler2D tGrain, tFinish;
float hardCoverage(float d) {
  float feather = clamp(0.60 * fwidth(d), 0.032, 0.24);
  return smoothstep(0.5 - feather, 0.5 + feather, d);
}
#endif
`;

export const SCENIC_SURFACE_GLSL = /* glsl */ `
${LAND_SNOW_GLSL}
// Level land with no relief of its own in the light of the ground beside it, and under its snow.
vec3 landLit(vec3 col) { return landSnow(col) * (uAmbient + uSunColor); }
#if defined(GROUND_MATERIALS) && defined(SCENIC_PHOTO)
vec3 scenicGround(vec2 p, vec3 photo, float dist, vec2 dx, vec2 dy, float cloud) {
  float close = 1.0 - smoothstep(55.0, 210.0, dist);
  float grass = smoothstep(-0.003, 0.038, photo.g - max(photo.r, photo.b));
  float patternMix = vnoise(p * 0.42);
  vec3 ground = mix(vec3(0.225, 0.175, 0.115), vec3(0.200, 0.243, 0.072), grass);
  ground *= mix(1.0, turfDetail(p, dx, dy, patternMix, dist, cloud).x, 0.39 + 0.46 * grass);
  float neutral = 1.0 - smoothstep(0.011,0.070,max(max(photo.r,photo.g),photo.b) - min(min(photo.r,photo.g),photo.b));
  ground = mix(ground, lotSurface(smoothstep(0.10,0.32,photo.r), pavingDetail(tGrain,p), patternMix, p), neutral);
  return mix(photo, ground * (0.80 + 0.28 * clamp(dot(photo,vec3(.3,.5,.2)) / .16,.5,1.4)), close);
}
#endif
`;

const FRAG = /* glsl */ `
varying vec2 vYard;
uniform sampler2D tAerial, tShade, tNormalIn, tNormalOut, tM0, tM1, tM2;
uniform vec4 uWorld, uInner, uNIn, uNOut;
#ifdef COURSE_CUTS
uniform vec4 uMowing[COURSE_CUTS];
#endif
#ifdef PARKING_EDGES
uniform sampler2D tParkingEdges;
uniform vec4 uParkingBounds[PARKING_EDGES], uParkingUV[PARKING_EDGES];
uniform int uParkingEdges;
#endif
#ifdef SCENIC_DEPTH
uniform vec2 uScenicDepth;
#endif
#ifdef MOWN_LAWNS
uniform vec4 uLawnBounds[MOWN_LAWNS];
uniform float uLawnSpacing[MOWN_LAWNS];
uniform int uLawns;
#endif
uniform vec3 uSunDir, uSunColor, uAmbient, uFogColor;
uniform vec3 cRough, cFairway, cGreen, cFringe, cTee, cSand, cPath, cMud;
uniform vec3 cGrass, cDryGrass, cLitter, cWoodland;
#ifdef GROUND_COVER
uniform vec3 cSoil;
#endif
uniform float uFogDensity, uNOutCell, uNight, uSnow;
#ifdef GROUND_COVER
uniform sampler2D tCover;
#endif
#ifdef GOLF_MATERIALS
uniform sampler2D tGolfMaterials;
uniform vec4 uGolfMaterials;
#ifdef GOLF_MOWING
uniform vec2 uGolfMowing[GOLF_MOWING];
#endif
#endif
#ifdef TILED
uniform sampler2D tTile;
uniform vec4 uTile, uTileBounds;
uniform float uHasTile;
#endif
#ifdef BASIN_CUTOUT
uniform sampler2D tBasinCutout;
uniform vec4 uBasinCutout;
#endif
varying vec3 vWorld;
${NOISE_GLSL}
${SCENIC_GLSL}
${PAVING_GLSL}
${WET_PAVEMENT_GLSL}
${MAT_PBR_GLSL}
${matEnvironmentGLSL()}
// Puddles mirror the block (buildings, crowns) only where a texture unit is free.
#if !defined(MAT_GROUND_PUDDLE_BLOCK) && !defined(MAT_NO_PUDDLE_BLOCK)
#define MAT_NO_PUDDLE_BLOCK 1
#endif
${MAT_WET_GLSL}
${MAT_GROUND_GLSL}
${LAWN_GLSL}
${GOLF_TURF_GLSL}
${SCENIC_SURFACE_GLSL}
${CANOPY_SHADOW_GLSL}
${ATMOSPHERE_GLSL}
${HEADLIGHT_GLSL}
${STREET_LIGHT_GLSL}
${MAT_LIGHTS_GLSL}
${FIELD_GLSL}
float edge(float m) { float w = max(fwidth(m) * 0.8, 0.015); return smoothstep(0.5 - w, 0.5 + w, m); }
void main() {
  vec2 p = vWorld.xz;
#ifdef BASIN_CUTOUT
  vec2 uvCut = (p - uBasinCutout.xy) / uBasinCutout.zw;
  if (texture2D(tBasinCutout, uvCut).r > 0.5) discard;
#endif
  vec2 wuv = (p - uWorld.xy) / uWorld.zw;
#ifndef OUTER
  vec2 iuv = (p - uInner.xy) / uInner.zw;
  float inInner = step(0.0, iuv.x) * step(iuv.x, 1.0) * step(0.0, iuv.y) * step(iuv.y, 1.0);
  vec3 m0 = texture2D(tM0, iuv).rgb * inInner;
  vec3 m1 = texture2D(tM1, iuv).rgb * inInner;
  vec3 m2 = texture2D(tM2, iuv).rgb * inInner;
#endif
  float dist = distance(cameraPosition, vWorld);

  vec3 aerial = texture2D(tAerial, wuv).rgb;
#ifdef TILED
  if (uHasTile > 0.0) {
    vec2 tuv = (p - uTile.xy) / uTile.zw;
    vec2 seam = min(p - uTileBounds.xy, uTileBounds.zw - p);
    // Blend to the overview at the rendered edge, including tiles cut across the middle of a photo.
    float tiled = uHasTile * smoothstep(0.0, 1.5, min(seam.x, seam.y));
    aerial = mix(aerial, texture2D(tTile, clamp(tuv, 0.0, 1.0)).rgb, tiled);
  }
#endif
  const vec3 luma = vec3(0.28, 0.57, 0.15);
  float lum = dot(aerial, luma);
  vec3 photo = landColour(aerial);
  // Fade detail by its footprint as well as distance to avoid aliasing at grazing angles.
  vec2 dx = dFdx(p), dy = dFdy(p);
  float footprint = max(length(dx), length(dy));
  float visibleGrain = 1.0 - smoothstep(0.015, 0.061, footprint);
  float visibleClumps = 1.0 - smoothstep(0.087, 0.31, footprint);
  float nearGround = 1.0 - smoothstep(30.0, 170.0, dist);
  float nLarge = vnoise(p * 0.052);
  float nMed = vnoise(p * 0.61 + 19.2);
  float turfCondition = 0.57 * nLarge + 0.43 * nMed;
  #ifdef GROUND_MATERIALS
  vec2 lawn = turfDetail(p, dx, dy, nMed, dist, clamp(uCloud, 0.0, 1.0));
  vec3 grit = pavingDetail(tGrain, p);
  float speckle = (nMed - 0.5) * visibleClumps * nearGround;
  float grain = grit.b * nearGround;
  #else
  float speckle = (vnoise(p * 6.2) - 0.5) * visibleClumps * nearGround;
  float grain = (vnoise(p * vec2(29.0, 21.0)) - 0.5) * visibleGrain * nearGround;
  #endif
  // Streaks between cut blades add near-field detail without a repeating grass image.
  vec2 bladeGrid = vec2(dot(p, vec2(0.91, 0.41)), dot(p, vec2(-0.41, 0.91)));
  float blades = 0.;
  if (footprint < .092 && nearGround > 0.) {
    blades = (vnoise(bladeGrid * vec2(12., 22.)) - .5)
      * (1. - smoothstep(.022, .092, footprint)) * nearGround;
  }
  // Reuse the close turf atlas in the residential and surveyed lawn layers.
  // These used to cover up the blade relief with pavement grain, then run
  // two more sets of procedural grass noise over the same fragment.
  float cutDetail = 0., clumps = 0., tips = 0.;
  #ifdef GROUND_MATERIALS
  cutDetail = .42 * (lawn.x - 1.) + .64 * (lawn.y - 1.);
  #endif
  if (footprint < .55 && nearGround > 0.) {
    float tuftShape = vnoise(bladeGrid * vec2(4.6, 6.8) + nMed);
    clumps = (tuftShape - .5) * (1. - smoothstep(.12, .55, footprint));
    if (footprint < .14) {
      tips = (vnoise(bladeGrid * vec2(22., 31.) + tuftShape * 2.5) - .5)
        * (1. - smoothstep(.027, .14, footprint));
    }
  }
  vec3 cover;
#ifdef GROUND_COVER
  cover = texture2D(tCover, wuv).rgb;
  float grassSeed = cover.b;
  // In a field the red channel tells the way of the rows, not grass (land-fields.js).
  float crop = cropCover(cover);
  vec3 field = vec3(0.0);
  if (crop > 0.0) field = landField(p, cover, footprint, dist, nLarge, nMed, speckle);
  cover = vec3(cover.r * (1.0 - crop), cover.g, crop);
#else
  cover = vec3(smoothstep(0.002, 0.028, aerial.g - max(aerial.r, aerial.b)), 0.0, 0.0);
#endif
  // Keep aerial markings on paving and add aggregate that stays sharp down at street level.
  float vegetation = max(max(cover.r, cover.g), cover.b);
  float chroma = max(aerial.r, max(aerial.g, aerial.b)) - min(aerial.r, min(aerial.g, aerial.b));
  float paving = (1.0 - vegetation) * (1.0 - smoothstep(0.026, 0.105, chroma)) * nearGround;
  float aggregate = (0.36 + 0.24 * paving) * speckle + (0.22 + 0.30 * paving) * grain;
  vec3 col = photo * (1.0 + aggregate);
  float exposure = clamp(lum / 0.157, 0.64, 1.25);
  float turfTone = smoothstep(0.12, 0.87, nLarge * 0.7 + nMed * 0.3);
  vec3 turf = mix(cDryGrass, cGrass, turfTone) * mix(0.82, 1.13, nMed);
  turf *= (0.88 + 0.18 * exposure) * (1.0 + 0.43 * speckle + 0.56 * grain + 0.45 * blades);
  vec3 litter = mix(cWoodland, cLitter, smoothstep(0.28, 0.77, nMed)) * (0.83 + 0.30 * nLarge);
  litter *= 1.0 + 0.66 * speckle + 0.46 * grain;
  col = mix(col, turf, cover.r * mix(0.31, 0.89, nearGround));
  col = mix(col, litter, cover.g * nearGround * 0.86);
#ifdef GROUND_COVER
  // From the air a field keeps some of the photo: its wet spots, terraces and wheel tracks.
  col = mix(col, field, cover.b * mix(0.70, 1.0, 1.0 - smoothstep(130.0, 410.0, dist)));
#endif
  float drawn = max(max(cover.r, cover.b), cover.g * 0.74) * mix(0.4, 0.78, nearGround);
  vec2 nOut = texture2D(tNormalOut, ((p - uNOut.xy) / uNOutCell + 0.5) / uNOut.zw).rg;
  vec2 nSide = nOut * 2.0 - 1.0;
  vec3 N = vec3(nOut.x, 0.5 + 0.5 * sqrt(max(1.0 - dot(nSide, nSide), 0.0)), nOut.y);
#ifndef OUTER
  vec4 nIn = texture2D(tNormalIn, ((p - uNIn.xy) + 0.5) / uNIn.zw);
  N = mix(N, nIn.xyz, inInner);
#endif
  N = N * 2.0 - 1.0;
  N = normalize(vec3(N.x, max(N.y, 0.05), N.z));
#ifdef GROUND_MATERIALS
  vec3 finish = texture2D(tFinish, wuv).rgb;
  // Use the surveyed quarter-metre edge beside a raised curb. Other tiles use the citywide map.
  #ifdef PARKING_EDGES
  for (int i = 0; i < PARKING_EDGES; i++) {
    if (i >= uParkingEdges) break;
    vec2 local = (p - uParkingBounds[i].xy) / uParkingBounds[i].zw;
    if (all(greaterThanEqual(local, vec2(0.0))) && all(lessThanEqual(local, vec2(1.0)))) {
      vec2 edgeData = texture2D(tParkingEdges, uParkingUV[i].xy + local * uParkingUV[i].zw).rg;
      finish.r = mix(finish.r, edgeData.r, edgeData.g);
      finish.b = mix(finish.b, mix(1.0, 0.5, smoothstep(0.43, 0.57, edgeData.r)), edgeData.g);
    }
  }
  #endif
  if (finish.r > 0.02) {
    matPavingReadGrad(tGrain, p, dx, dy);
    finish.r = matGroundEdge(finish.r, footprint);
  }
  float hard = hardCoverage(finish.r);
  float close = 1.0 - smoothstep(62.0, 245.0, dist);
  // The near surface is made from grass, soil or a measured paving finish. Imagery supplies the
  // regional colour from above, without projecting photographed cars or crowns onto the player.
  float lush = smoothstep(0.09, 0.77, max(cover.r, cover.g * 0.49));
  lush = max(lush, smoothstep(0.52, 0.94, finish.b));
  // The atlas knows lawn by how green its photo was, and misses the grass that was dormant or
  // hazy there. Wherever the corrected photo is greener than it is red, grass grows.
  lush = max(lush, 0.9 * smoothstep(0.0, 0.028, photo.g - photo.r));
  vec3 dry = mix(cSoil, cDryGrass, 0.42 + 0.32 * nLarge);
  vec3 greenGround = mix(cDryGrass * vec3(0.85, 0.92, 0.82), cGrass, 0.26 + 0.62 * nLarge);
  vec3 localTurf = tintTurf(mix(dry, greenGround, lush), turfCondition, 0.75)
    * mix(1.0, lawn.x, 0.53 + 0.45 * lush);
  localTurf *= 0.86 + 0.24 * nMed + 0.10 * clamp(exposure - 0.9, -0.20, 0.25);
  // Broken tufts and straw at an intermediate scale keep the lawn from looking
  // like a series of identical texture tiles between the camera and the porch.
  if (dist < 45.0 && lush > 0.0 && hard < 1.0) {
    float closeLawn = lush * (1.0 - smoothstep(15.0,45.0,dist));
    localTurf *= 1. + closeLawn * (.38 * clumps + .53 * tips + .25 * blades);
    localTurf *= mix(vec3(1.), vec3(1.15,1.01,.81), closeLawn * smoothstep(.06,.39,clumps));
  }
  vec3 leafBed = mix(cWoodland, cLitter, 0.23 + 0.55 * nMed) * (1.0 + 0.44 * grit.b);
  localTurf = mix(localTurf, leafBed, smoothstep(0.40, 1.0, cover.g) * 0.81);
  #ifdef GROUND_COVER
  localTurf = mix(localTurf, field, cover.b);
  vec3 toEye = (cameraPosition - vWorld) / max(dist, 0.1);
  localTurf = seedHeads(localTurf, grassSeed, toEye, dist, nLarge, nMed);
  col = seedHeads(col, grassSeed, toEye, dist, nLarge, nMed);
  #endif
  vec3 lot = lotSurface(finish.g, grit, nMed, p);
  if (hard > 0.0) {
    lot = matGroundLot(lot, p, footprint, 1.0 - smoothstep(0.17, 0.92, finish.g), finish.r, dist);
    mtPool *= smoothstep(0.0, 0.6, hard);
    mtRough = mix(0.95, mtRough, hard);
    mtHeight *= hard;
  }
  vec3 closeGround = mix(localTurf, lot, hard);
  float landBlend = close * smoothstep(0.0, 0.5, finish.b);
  col = mix(col, closeGround, landBlend);
  drawn = max(drawn, landBlend);
#endif
#ifndef OUTER
  float prop = edge(m2.r);
  float fairway = edge(m0.r);
  float cartPath = edge(m1.b);
  vec3 aerialLow = texture2D(tAerial, wuv, 3.0).rgb;
  float patchy = clamp(dot(aerialLow, luma) / 0.13, 0.7, 1.22);
  vec3 rough = mix(cRough, turf * 0.95, 0.32) * (0.79 + 0.36 * nLarge) * (0.88 + 0.23 * nMed);
  rough *= (1.0 + 0.61 * speckle + 0.63 * grain) * mix(1.0, patchy, 0.36);
  float stripes = grassBands(p, vec2(0.385, 0.27), footprint, 0.66);
  float bladeLight = 0.11 * blades + 0.05 * grain;
  vec3 fair = shortTurf(cFairway, nLarge, speckle, 0.30 * grain + 0.37 * blades, stripes, bladeLight);
  fair *= (0.92 + 0.16 * nLarge) * mix(1.0, patchy, 0.27);
  float fineCut = grassBands(p, vec2(1.01, 1.01), footprint, 0.26);
  vec3 green = shortTurf(cGreen, nMed, 0.28 * speckle, 0.22 * grain + 0.12 * blades, 0.59 * fineCut, bladeLight);
  vec3 fringe = shortTurf(cFringe, nLarge, 0.79 * speckle, 0.31 * grain + 0.23 * blades, 0.31 * fineCut, bladeLight);
  vec3 tee = shortTurf(cTee, nLarge, 0.57 * speckle, 0.28 * grain + 0.19 * blades, 0.64 * fineCut, bladeLight);
  vec2 rakeDirection = vec2(0.819, 0.574);
  vec3 path = cPath * (0.94 + 0.10 * nMed + 0.35 * speckle + 0.40 * grain);
  #ifdef COURSE_CUTS
  // Sample the region identifier without interpolating two adjacent holes' mowing directions.
  ivec2 dims = textureSize(tM2, 0);
  ivec2 pixel = clamp(ivec2(iuv * vec2(dims)), ivec2(0), dims - 1);
  int packedCut = int(texelFetch(tM2, pixel, 0).b * 255.0 + 0.5);
  int region = packedCut / 8 - 1;
  if (region >= 0 && inInner > 0.5) {
    vec4 frequency = uMowing[clamp(region, 0, COURSE_CUTS - 1)];
    // Filter the distance inside the nearest region to soften the grass cut.
    float smoothCode = m2.b * 255.0 - float((region + 1) * 8);
    float cutDepth = clamp(smoothCode, 0.0, 5.0) * 0.5;
    float fairBands = grassBands(p, frequency.xy, footprint, 0.68);
    float greenBands = grassBands(p, frequency.zw, footprint, 0.32);
    float border = 1.0 - smoothstep(0.5, 1.6, cutDepth);
    float panel = fairBands * (1.0 - border);
    float fineGrass = 0.13 * grain + 0.26 * blades;
    // Short bentgrass, a darker cleanup pass, and longer bluegrass receive light differently.
    fair = shortTurf(cFairway, nLarge, speckle, fineGrass, 1.46 * panel, bladeLight) * (1.0 - 0.100 * border);
    green = shortTurf(cGreen, nLarge, 0.24 * speckle, 0.099 * grain + 0.040 * blades, greenBands * (1.0 - border), 0.0) * (1.0 - 0.106 * border);
    fringe = shortTurf(cFringe, nMed, 0.75 * speckle, 0.14 * grain + 0.15 * blades, 0.28 * greenBands, bladeLight);
    tee = shortTurf(cTee, nLarge, 0.56 * speckle, 0.84 * fineGrass, 0.84 * greenBands, bladeLight) * (1.0 - 0.080 * border);
    #ifdef GROUND_MATERIALS
    vec3 toEye = cameraPosition - vWorld;
    fair *= mowSheen(frequency.xy, toEye, panel);
    green *= mowSheen(frequency.zw, toEye, 0.8 * greenBands * (1.0 - border));
    #endif
    rakeDirection = normalize(frequency.xy);
  }
  #endif
  rough = tintTurf(rough, turfCondition, 0.95);
  fair = tintTurf(fair, turfCondition, 0.66);
  tee = tintTurf(tee, turfCondition, 0.56);
  fringe = tintTurf(fringe, turfCondition, 0.72);
  green = tintTurf(green, turfCondition, 0.39);
  #ifdef GROUND_MATERIALS
  rough *= lawn.x;
  fair *= mix(1.0, lawn.y, 0.85);
  tee *= mix(1.0, lawn.y, 0.78);
  fringe *= mix(lawn.y, lawn.x, 0.38);
  green *= mix(1.0, lawn.y, 0.64);
  #endif
  col = mix(col, rough, prop);
  col = mix(col, fair, fairway);
  col = mix(col, path, cartPath);
  col = mix(col, tee, edge(m1.r));
  col = mix(col, fringe, edge(m2.g));
  col = mix(col, green, edge(m0.g));
  float sandCoverage = edge(m0.b);
  if (sandCoverage > 0.0) {
    vec3 sand = groomedBunker(cSand, p, rakeDirection, m0.b, N, dx, dy, footprint, nMed, uWetness, uSunDir);
    col = mix(col, sand, sandCoverage);
  }
  col = mix(col, cMud * (0.89 + 0.19 * nMed + 0.37 * speckle), smoothstep(0.38, 0.6, m1.g));
  drawn = max(drawn, max(prop, max(fairway, cartPath)));
#endif
#ifdef GOLF_MATERIALS
  vec2 guv = (p - uGolfMaterials.xy) / uGolfMaterials.zw;
  if (all(greaterThanEqual(guv, vec2(0.0))) && all(lessThanEqual(guv, vec2(1.0)))) {
    vec4 mowing = texture2D(tGolfMaterials, guv);
    vec2 margin = min(guv, 1.0 - guv) * uGolfMaterials.zw;
    float surveyEdge = smoothstep(0.0, 2.1, min(margin.x, margin.y));
    vec2 fairDirection = vec2(0.30, 0.43), greenDirection = vec2(1.18, -1.04);
    vec2 raking = vec2(0.55, 0.835);
    #ifdef GOLF_MOWING
    ivec2 golfDims = textureSize(tGolfMaterials, 0);
    ivec2 at = clamp(ivec2(guv * vec2(golfDims)), ivec2(0), golfDims - 1);
    int region = (int(texelFetch(tGolfMaterials, at, 0).r * 255.0 + 0.5) & 31) - 1;
    if (region >= 0 && region < GOLF_MOWING) {
      vec2 across = uGolfMowing[region];
      fairDirection = across * 0.47;
      greenDirection = mat2(0.839, -0.545, 0.545, 0.839) * across * 1.42;
      raking = vec2(across.y, -across.x);
    }
    #endif
    float fairCoverage = edge(mowing.r);
    float roll = grassBands(p, fairDirection, footprint, 1.20);
    float cut = grassBands(p, greenDirection, footprint, 0.49);
    float closeTurf = smoothstep(0.025, 0.23, mowing.g);
    float putting = smoothstep(0.61, 0.98, mowing.g);
    vec3 linksFair = shortTurf(cFairway * vec3(1.02, 1.03, 0.94), nLarge, speckle, 0.45 * grain + 0.41 * blades, 1.08 * roll, 0.0);
    vec3 linksClose = mix(cTee, cGreen, putting);
    #ifdef GOLF_SURVEY
    linksClose = mix(cFringe, linksClose, smoothstep(0.29, 0.53, mowing.g));
    float straw = smoothstep(0.29, 0.73, 0.57 * nLarge + 0.43 * nMed);
    vec3 native = mix(cRough * vec3(1.08, 0.99, 0.85), vec3(0.28, 0.266, 0.101), 0.67 * straw);
    native *= 1.0 + 0.82 * speckle + 0.68 * grain + 0.54 * blades;
    native = tintTurf(native, turfCondition, 0.87);
    #ifdef GROUND_MATERIALS
    native *= lawn.x;
    #endif
    col = mix(col, native, surveyEdge * mowing.a * mix(0.33, 0.96, nearGround));
    #endif
    linksClose = shortTurf(linksClose, nLarge, 0.41 * speckle, 0.20 * grain + mix(0.14, 0.05, putting) * blades,
      mix(0.34, 0.94, putting) * cut, 0.0);
    linksFair = tintTurf(linksFair, turfCondition, 0.66);
    linksClose = tintTurf(linksClose, turfCondition, mix(0.65, 0.39, putting));
    #ifdef GROUND_MATERIALS
    linksFair *= mix(1.0, lawn.y, 0.85);
    linksClose *= mix(1.0, lawn.y, mix(0.8, 0.64, putting));
    vec3 golfEye = cameraPosition - vWorld;
    linksFair *= mowSheen(fairDirection, golfEye, roll) * stepCutTone(maskBand(mowing.r, 0.06, 0.42, 0.80));
    // Collar: the longer cut ring at the putting surface edge. Tees pack 148/255, below the band.
    linksClose *= mowSheen(greenDirection, golfEye, putting * cut) * collarTone(maskBand(mowing.g, 0.66, 0.84, 0.99));
    #endif
    col = mix(col, linksFair, surveyEdge * fairCoverage * mix(0.48, 0.83, nearGround));
    col = mix(col, linksClose, surveyEdge * closeTurf * mix(0.53, 0.90, nearGround));
    #ifdef GROUND_MATERIALS
    col *= mix(vec3(1.0), bunkerLipTurf(mowing.b), surveyEdge * nearGround);
    #endif
    float coverage = edge(mowing.b);
    if (coverage > 0.0) {
      vec3 sand = groomedBunker(cSand * vec3(1.02, 1.0, 0.94), p, raking, mowing.b, N, dx, dy, footprint, nMed, uWetness, uSunDir);
      #ifdef GROUND_MATERIALS
      sand *= mix(vec3(1.0), bunkerLipSand(mowing.b), nearGround);
      #endif
      col = mix(col, sand, surveyEdge * coverage * mix(0.73, 0.99, nearGround));
    }
    drawn = max(drawn, surveyEdge * max(max(fairCoverage, closeTurf), coverage) * 0.67);
  }
#endif
  // Cut residential lawns, including the outlying blocks where the mosaic
  // loses the short grass seen in the street references. Keep measured paving.
  float yardFade = 1. - smoothstep(38.,83.,dist);
  // A terrain triangle often straddles the hard road mask and the
  // boulevard grass. Keep the transition narrow and irregular so a
  // straight strip of aerial soil does not run along the road mesh.
  float verge = smoothstep(.01, .43 + .17 * (nMed - .5) + .12 * clumps, vYard.x);
  float yard = verge * yardFade * (1.-cover.b) * (1.-.79*cover.g);
  #ifdef GROUND_MATERIALS
    yard *= 1. - hard;
  #endif
  if (yard > .0) {
    float cuts = clumps * visibleClumps;
    float bands = sin((p.y + .04*p.x)*2.38 + nLarge*.24) * (1.-smoothstep(.23,1.1,footprint));
    vec3 mown = mix(vec3(.102,.177,.042),vec3(.211,.301,.078),turfCondition);
    mown *= .97+.08*nLarge+.049*bands+.2*grain+.1*speckle+.52*blades+.45*cuts+.57*tips+cutDetail;
    // Cured edges and individual cut ends catch more light than the
    // dark bases of the blades. Fade both before they alias in motion.
    float dry = smoothstep(.51,.87,nMed + cuts*.27 + .08*bands + .23*(1.-verge));
    mown *= mix(vec3(.88,.99,1.05),vec3(1.27,1.06,.87),dry);
    col = mix(col,mown,.90*yard);
    drawn = max(drawn,.68*yard);
  }
  #ifdef GROUND_MATERIALS
  // Worn and bare soil in the yards, and the worn strip where turf meets paving.
  if (yard > .0) col = matGroundLawn(col, p, footprint, dist, hard, cSoil, yard);
  #endif
  col *= 1.0 - .47*vYard.y*yardFade;
#ifdef MOWN_LAWNS
  for (int i = 0; i < MOWN_LAWNS; i++) {
    if (i >= uLawns) break;
    vec2 margin = min(p - uLawnBounds[i].xy, uLawnBounds[i].zw - p);
    if (min(margin.x, margin.y) > 0.0) {
      // Surveyed lawns replace low-resolution paving bleed. Paths and
      // driveway slabs are separate meshes above this layer.
      // Soften the transition into rough grass at the property line.
      // Reuse turf noise so the fringe stays in place when the camera moves.
      float edge = min(margin.x, margin.y);
      float feather = min(1.36, .18 * min(uLawnBounds[i].z - uLawnBounds[i].x,
                                         uLawnBounds[i].w - uLawnBounds[i].y));
      float edgeBlend = smoothstep(0., max(.26, feather + .56 * (nMed-.5) + .48 * speckle), edge);
      // Work along the longer dimension, leaving space for a turning pass.
      vec2 span = uLawnBounds[i].zw - uLawnBounds[i].xy;
      vec2 along = span.x > span.y ? p : p.yx;
      float row = along.y + along.x * .035 + .14 * nLarge;
      float passes = sin(row * 3.141593 / uLawnSpacing[i]);
      passes *= (1.0 - smoothstep(.40, 1.55, footprint)) * smoothstep(.2, 1.6, edge);
      float cuts = clumps * visibleClumps;
      vec3 mown = mix(vec3(.112, .182, .044), vec3(.212, .285, .091), turfCondition)
        * (.94 + .12 * nLarge + .058 * passes + .21 * grain + .1 * speckle + .49 * blades + .43 * cuts + .56 * tips + cutDetail);
      float cured = smoothstep(.49,.87,nMed + .21 * cuts + .11 * (1. - edgeBlend));
      mown *= mix(vec3(.93,1.,1.02), vec3(1.23,1.06,.87), cured);
      col = mix(col, mown, edgeBlend * mix(0.62, 1.0, nearGround));
      drawn = max(drawn, edgeBlend * 0.68);
    }
  }
#endif
  #ifdef GROUND_MATERIALS
  matGroundWet(col, hard, dist);
  #endif
  vec3 Nb = matGroundNormal(N, dist);
  float relief = clamp(1.0 + (dot(N, uSunDir) - uSunDir.y) * 1.8, 0.56, 1.48);
  float sh = clamp((texture2D(tShade, wuv).r - 0.41) / 0.59, 0.0, 1.0);
  // Near the camera the WebGPU cascades shadow buildings and trees from their geometry; the
  // baked shade and the crown map stand back there instead of darkening the ground twice.
  float baked = 0.75 * (1.0 - cascadeNear(vWorld));
  float bakedLight = mix(1.0 - baked * mix(0.28, 0.95, drawn), 1.0, sh);
  // The old heightfield shade includes buildings and relief. Its broader shapes remain
  // visible beneath the separately projected tree crowns.
  float cloud = clamp(uCloud, 0.0, 1.0);
  float sun = mix(relief, 1.0, 0.52 * cloud) * mix(1.0, bakedLight, 0.67 * (1.0 - 0.63 * cloud))
    * mix(0.10 + 0.64 * cloud, 1.0, canopySun(vWorld));
  sun *= matGroundRelief(N, Nb);
  vec3 lamps = streetLightAt(vWorld, N) + headlightAt(vWorld, N);
  if (uSnow > 0.) {
    float cover = .78+.16*nMed+.11*grain;
    #ifdef GROUND_MATERIALS
    // Light cover is frost on the grass; trodden and driven hard ground turns to slush;
    // crowns hold some snow off the ground beneath them.
    float sheltered = 1.0 - canopyLight(vWorld);
    float depth = uSnow * (1.0 - 0.45 * sheltered);
    cover = smoothstep(0.0, 0.45, depth * 1.35 - 0.35 * (1.0 - nMed) - 0.1) * (1.0 - 0.35 * hard);
    float frost = smoothstep(0.0, 0.2, uSnow) * (1.0 - cover) * (1.0 - hard) * (0.55 + 0.45 * vnoise(p * 9.0));
    col = mix(col, mix(col, vec3(.70,.76,.84), .65), frost * (1.0 - 0.6 * sheltered));
    vec3 slush = vec3(.30,.30,.29) * (.85 + .3 * nMed);
    col = mix(col, slush, hard * smoothstep(0.1, 0.5, uSnow) * (1.0 - cover) * .7);
    mtRough = mix(mtRough, 0.35, hard * smoothstep(0.1, 0.5, uSnow) * (1.0 - cover));
    mtRough = mix(mtRough, 0.75, max(cover, frost));
    mtPuddle *= 1.0 - cover;
    col = mix(col, vec3(.78,.83,.9)*(.93+.1*nMed+.12*grain), cover);
    #else
    col = mix(col, vec3(.76,.82,.9)*(.91+.14*nMed+.22*grain), cover*uSnow);
    #endif
  }
  // Crowns overhead also hide part of the sky that lights the shade.
  float skyOpen = mix(${CROWN_SKY.toFixed(2)}, 1.0, canopyLight(vWorld));
  col *= uAmbient * skyOpen + uSunColor * sun + lamps;
  col = matGroundSheen(col, Nb, uSunColor * sun, dist, canopySun(vWorld));
  #ifdef GROUND_MATERIALS
  // Wet lots and drives mirror the street lamps, signals and headlights at night.
  if (uNight > 0.02 && uWetness > 0.02) {
    vec3 Vg = normalize(cameraPosition - vWorld);
    col += matLampStreaks(vWorld, Nb, Vg, mtRough, uWetness * max(hard, mtPuddle) * uNight);
  }
  #endif

#ifdef SCENIC_PHOTO
  vec2 edgeM = min(wuv, 1.0 - wuv) * uWorld.zw;
  float toEdge = min(edgeM.x, edgeM.y);
  #ifdef SCENIC_DEPTH
  toEdge = min(toEdge, min(p.y - uScenicDepth.x, uScenicDepth.y - p.y));
  #endif
  if (toEdge < ${SCENIC_EDGE_WIDTH.toFixed(1)}) {
    vec3 boundary = scenicColor(p);
    #ifdef GROUND_MATERIALS
    boundary = scenicGround(p, boundary, dist, dx, dy, cloud);
    #endif
    col = mix(landLit(boundary), col,
      smoothstep(0.0, ${SCENIC_EDGE_WIDTH.toFixed(1)}, toEdge));
  }
#endif
  gl_FragColor = vec4(mix(col, uFogColor, aerialHaze(dist, cameraPosition.y, vWorld.y, uFogDensity)), 1.0);
  #include <colorspace_fragment>
}`;

// At an outer-grid vertex each of the four finite differences lies on a
// grid line. Precompute the 1D interpolation weights once per row/column,
// using the same world-coordinate arithmetic as sampleGrid.
function normalWeights(origin, count, cell, eps) {
  const weights = new Float64Array(count * 2);
  for (let i = 1; i < count - 1; i++) {
    const p = origin + i * cell;
    weights[2 * i] = (p - eps - origin) / cell - (i - 1);
    weights[2 * i + 1] = (p + eps - origin) / cell - i;
  }
  return weights;
}

/** `compact` keeps only the east and south parts (red, green), half the memory; the ground shader works out the upward one. */
export function normalTexture(world, x0, z0, w, h, cell, compact = false) {
  const stride = compact ? 2 : 4;
  const data = new Uint8Array(w * h * stride);
  // Match the ground mesh. Elevated bridge decks have their own geometry and lighting.
  const heightAt = (world.terrainHeightAt ?? world.heightAt).bind(world);
  const eps = cell * 0.6;
  const span = 2 * eps;
  const spanSquared = span * span;
  const { outer, inner, min, scale: metres } = world.terrainGrid?.() ?? {};
  // Keep the general sampler for custom grids, clamped borders, and the
  // whole inner course (including the 8 m blend between resolutions).
  const grid = outer && inner &&
    outer.x0 === x0 && outer.z0 === z0 && outer.w === w && outer.h === h && outer.cell === cell &&
    Number.isInteger(cell) && Number.isInteger(x0) && Number.isInteger(z0);
  const heights = grid ? world.heights : null;
  const wx = grid && normalWeights(x0, w, cell, eps);
  const wz = grid && normalWeights(z0, h, cell, eps);
  const fineRight = grid && inner.x0 + (inner.w - 1) * inner.cell + eps;
  const fineBottom = grid && inner.z0 + (inner.h - 1) * inner.cell + eps;
  for (let j = 0, k = 0; j < h; j++) {
    const z = z0 + j * cell;
    const direct = grid && j > 0 && j < h - 1;
    const fineRow = direct && z >= inner.z0 - eps && z <= fineBottom;
    const row = direct && outer.offset + j * w;
    const up = direct && wz[j * 2], down = direct && wz[j * 2 + 1];
    for (let i = 0; i < w; i++, k += stride) {
      const x = x0 + i * cell;
      let nx, nz;
      if (direct && i > 0 && i < w - 1 && !(fineRow && x >= inner.x0 - eps && x <= fineRight)) {
        const n = row + i, center = heights[n];
        const left = wx[i * 2], right = wx[i * 2 + 1];
        nx = (min + metres * (heights[n - 1] * (1 - left) + center * left))
           - (min + metres * (center * (1 - right) + heights[n + 1] * right));
        nz = (min + metres * (heights[n - w] * (1 - up) + center * up))
           - (min + metres * (center * (1 - down) + heights[n + w] * down));
      } else {
        nx = heightAt(x - eps, z) - heightAt(x + eps, z);
        nz = heightAt(x, z - eps) - heightAt(x, z + eps);
      }
      // Bounded elevation deltas need no overflow rescaling inside this per-texel loop.
      const scale = 0.5 / Math.sqrt(nx * nx + spanSquared + nz * nz);
      data[k] = Math.round((nx * scale + 0.5) * 255);
      if (compact) { data[k + 1] = Math.round((nz * scale + 0.5) * 255); continue; }
      data[k + 1] = Math.round((span * scale + 0.5) * 255);
      data[k + 2] = Math.round((nz * scale + 0.5) * 255);
      data[k + 3] = 255;
    }
  }
  return normalMap(data, w, h, compact ? THREE.RGFormat : THREE.RGBAFormat);
}

function normalMap(data, w, h, format) {
  const tex = new THREE.DataTexture(data, w, h, format);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Every second sample of the city's height grid, with the slope between its neighbours, in normalTexture's compact form. */
export function coarseNormals(world) {
  const { outer, scale } = world.terrainGrid(), { heights } = world;
  const w = (outer.w + 1) >> 1, h = (outer.h + 1) >> 1, data = new Uint8Array(2 * w * h);
  const span = 2 * outer.cell, spanSquared = span * span;
  for (let j = 0, k = 0; j < h; j++) {
    const row = outer.offset + 2 * j * outer.w, up = j ? outer.w : 0, down = 2 * j + 1 < outer.h ? outer.w : 0;
    for (let i = 0; i < w; i++, k += 2) {
      const n = row + 2 * i;
      const nx = (heights[i ? n - 1 : n] - heights[2 * i + 1 < outer.w ? n + 1 : n]) * scale;
      const nz = (heights[n - up] - heights[n + down]) * scale;
      const f = 127.5 / Math.sqrt(nx * nx + spanSquared + nz * nz);
      data[k] = nx * f + 128; // rounds: + 127.5 + 0.5
      data[k + 1] = nz * f + 128;
    }
  }
  return normalMap(data, w, h, THREE.RGFormat);
}

/** `coarse` (phones) takes the city's slopes every 4 m instead of every 2 m: a quarter of the memory. */
export function groundNormals(world, coarse = false) {
  const { inner, outer } = world.course.height;
  const make = (g, compact) => normalTexture(world, g.x0, g.z0, g.w, g.h, g.cell, compact);
  return { inner: make(inner, false), outer: coarse && world.terrainGrid?.() ? coarseNormals(world) : make(outer, true) }; // the outer grid is the whole city, 4224 x 3840
}

/** A square patch of ground on a regular grid, with a skirt that hides gaps between detail levels. */
function patchGeometry(world, x0, z0, size, step) {
  const n = Math.round(size / step);
  const side = n + 1;
  const count = side * side + 4 * side;
  const pos = new Float32Array(count * 3);
  let k = 0;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * step;
      const z = z0 + j * step;
      const y = (world.terrainHeightAt ?? world.heightAt).call(world, x, z);
      pos[k++] = x; pos[k++] = y; pos[k++] = z;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const idx = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * side + i;
      idx.push(a, a + side, a + 1, a + 1, a + side, a + side + 1);
    }
  }
  const skirt = (ring) => {
    const start = k / 3;
    for (const v of ring) { pos[k++] = pos[v * 3]; pos[k++] = pos[v * 3 + 1] - 1.5 - step * 0.5; pos[k++] = pos[v * 3 + 2]; }
    for (let i = 0; i < ring.length - 1; i++) idx.push(ring[i], ring[i + 1], start + i, ring[i + 1], start + i + 1, start + i);
  };
  const range = (f) => Array.from({ length: side }, (_, i) => f(i));
  skirt(range((i) => i));
  skirt(range((i) => n * side + i));
  skirt(range((j) => j * side));
  skirt(range((j) => j * side + n));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(count > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  const c = new THREE.Vector3(x0 + size / 2, (minY + maxY) / 2, z0 + size / 2);
  geo.boundingSphere = new THREE.Sphere(c, Math.hypot(size / 2, size / 2, (maxY - minY) / 2 + 3));
  return geo;
}

/** Uniforms shared by every ground material (the tiled ground clones these per tile). */
const conditionMapped = new WeakSet();

export function groundUniforms(world, tex, normals) {
  // The building materials' per-building wear map, made once per world from its footprints.
  if (world?.course && !conditionMapped.has(world)) {
    conditionMapped.add(world);
    // Only the graphics chip reads it; after a lost context the same footprints make the same map.
    const buildings = world.course.buildings?.slice(), { tMatCondition } = MAT_CONDITION, map = matConditionMap(buildings);
    releaseTexture(map, () => {
      const again = matConditionMap(buildings);
      tMatCondition.value = map;
      return again.image.data;
    });
  }
  const { bounds, inner } = world.course;
  const hi = world.course.height.inner;
  const ho = world.course.height.outer;
  const color = (hex) => new THREE.Color(hex);
  const scenic = tex.scenic?.bounds;
  const golf = tex.golf?.bounds;
  return {
    uMowing: { value: (world.course.mowing ?? []).map(v => new THREE.Vector4(...v)) },
    ...tex.canopyShadows?.uniforms,
    tScenic: { value: tex.scenic?.photo ?? null },
    uScenic: { value: scenic ? new THREE.Vector4(scenic.minX, scenic.minZ, scenic.maxX - scenic.minX, scenic.maxZ - scenic.minZ) : null },
    tAerial: { value: tex.aerial }, tShade: { value: tex.shade }, tM0: { value: tex.m0 }, tM1: { value: tex.m1 }, tM2: { value: tex.m2 },
    tParkingEdges: { value: tex.edgeMap ?? null },
    tCover: { value: tex.cover ?? null }, tLawn: { value: tex.lawn ?? null },
    tGrain: { value: tex.pavementGrain ?? null }, tFinish: { value: tex.finish ?? null },
    tGolfMaterials: { value: tex.golf?.mask ?? null },
    uGolfMowing: { value: (tex.golf?.mowing ?? []).map(([x, z]) => new THREE.Vector2(x, z)) },
    uGolfSurvey: { value: !!tex.golf?.survey },
    uGolfMaterials: { value: golf ? new THREE.Vector4(golf.minX, golf.minZ, golf.maxX - golf.minX, golf.maxZ - golf.minZ) : null },
    tNormalIn: { value: normals.inner }, tNormalOut: { value: normals.outer },
    uWorld: { value: new THREE.Vector4(bounds.minX, bounds.minZ, bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) },
    uInner: { value: new THREE.Vector4(inner.minX, inner.minZ, inner.maxX - inner.minX, inner.maxZ - inner.minZ) },
    uNIn: { value: new THREE.Vector4(hi.x0, hi.z0, hi.w, hi.h) },
    uNOut: { value: new THREE.Vector4(ho.x0, ho.z0, normals.outer.image.width, normals.outer.image.height) },
    uNOutCell: { value: ho.cell * Math.round(ho.w / normals.outer.image.width) },
    uSunDir: { value: sunDirection() }, uSunColor: { value: new THREE.Color(...GROUND_SUN) }, uAmbient: { value: new THREE.Color(...GROUND_AMBIENT) },
    uFogColor: { value: SKY.fog.clone() }, uFogDensity: { value: SKY.fogDensity }, uNight: { value: 0 },
    cRough: { value: color(0x526c36) }, cFairway: { value: color(0x698b48) }, cGreen: { value: color(0x759a53) }, cFringe: { value: color(0x6c904a) },
    cTee: { value: color(0x71934b) }, cSand: { value: color(0xe7d9b8) }, cPath: { value: color(0xbab3a3) }, cMud: { value: color(0x504736) },
    cGrass: { value: color(0x638640) }, cDryGrass: { value: color(0x85864c) },
    cLitter: { value: color(0x665940) }, cWoodland: { value: color(0x4c6038) },
    cSoil: { value: color(0x7d6f50) }, uVegSeason: vegUniforms().uVegSeason,
    uSnow: { value: 0 }, uWetness: { value: 0 }, uCloud: { value: 0 }, uZenith: { value: SKY.zenith.clone() }, uHorizon: { value: SKY.horizon.clone() },
    ...tex.weatherUniforms,
    ...matWetUniforms(tex.weatherUniforms ?? {}),
    ...matLightUniforms(),
  };
}

/**
 * Texture units the ground shader samples for a set of defines (WebGL 2 guarantees 16): the
 * aerial, shade, outer normals, street lights and the tile photo, plus the optional maps.
 */
export function groundSamplers(defines) {
  return 5 + (defines.OUTER ? 0 : 4) + (defines.CANOPY_SHADOWS ? 1 : 0) + (defines.GROUND_COVER ? 1 : 0)
    + (defines.GROUND_MATERIALS ? 3 : 0) + (defines.PARKING_EDGES ? 1 : 0) + (defines.GOLF_MATERIALS ? 1 : 0)
    + (defines.SCENIC_PHOTO ? 1 : 0) + (defines.BASIN_CUTOUT ? 1 : 0);
}

/**
 * Room for `count` entries of a shader's list, in few sizes. The size is part of the program, the count is a uniform: as
 * a size of its own every number of lawns on a tile made another program, 26 for the city's ground, and a first visit
 * waits for each.
 */
const roomFor = (count, least) => { let n = least; while (n < count) n *= 2; return n; };
const filled = (values, size, empty) => [...values, ...Array.from({ length: size - values.length }, empty)];
const noArea = () => new THREE.Vector4();

/** The ground shader for one streamed tile: `outer` drops the course masks; `tile` is its photo slot. */
export function groundMaterial(uniforms, { outer = false, basinCutout = null, parkingEdges = [], golfMaterials = true, mownLawns = [], scenicBlend = true, scenicDepth = null } = {}) {
  const u = { ...uniforms, tTile: { value: null }, uTile: { value: new THREE.Vector4(0, 0, 1, 1) },
    uTileBounds: { value: new THREE.Vector4(0, 0, 1, 1) }, uHasTile: { value: 0 } };
  const defines = { TILED: 1, ...matDefines() };
  if (uniforms.tCanopyShadows) defines.CANOPY_SHADOWS = 1;
  if (outer) defines.OUTER = 1;
  if (!outer && uniforms.uMowing?.value.length) defines.COURSE_CUTS = uniforms.uMowing.value.length;
  if (uniforms.tCover.value) defines.GROUND_COVER = 1;
  if (uniforms.tCover.value && uniforms.tLawn.value && uniforms.tFinish.value && uniforms.tGrain.value) defines.GROUND_MATERIALS = 1;
  // Every tile has both lists, most of them empty: with and without would be programs of their own again.
  if (uniforms.tParkingEdges?.value && defines.GROUND_MATERIALS) {
    const room = defines.PARKING_EDGES = roomFor(parkingEdges.length, 4);
    u.uParkingEdges = { value: parkingEdges.length };
    u.uParkingBounds = { value: filled(parkingEdges.map(r => new THREE.Vector4(...r.bounds)), room, noArea) };
    u.uParkingUV = { value: filled(parkingEdges.map(r => new THREE.Vector4(...r.uv)), room, noArea) };
  }
  if (golfMaterials && uniforms.tGolfMaterials.value) defines.GOLF_MATERIALS = 1;
  if (scenicDepth) {
    defines.SCENIC_DEPTH = 1;
    u.uScenicDepth = { value: new THREE.Vector2(...scenicDepth) };
  }
  {
    const room = defines.MOWN_LAWNS = roomFor(mownLawns.length, 32);
    u.uLawns = { value: mownLawns.length };
    u.uLawnBounds = { value: filled(mownLawns.map(lawn => new THREE.Vector4(...lawn.bounds)), room, noArea) };
    u.uLawnSpacing = { value: filled(mownLawns.map(lawn => lawn.spacing), room, () => 1) };
  }
  if (scenicBlend && uniforms.tScenic.value) {
    defines.SCENIC_PHOTO = 1;
  }
  if (defines.GOLF_MATERIALS && uniforms.uGolfSurvey?.value) defines.GOLF_SURVEY = 1;
  if (defines.GOLF_MATERIALS && uniforms.uGolfMowing?.value.length) defines.GOLF_MOWING = uniforms.uGolfMowing.value.length;
  if (basinCutout) {
    const { minX, minZ, maxX, maxZ, texture } = basinCutout;
    defines.BASIN_CUTOUT = 1;
    u.tBasinCutout = { value: texture };
    u.uBasinCutout = { value: new THREE.Vector4(minX, minZ, maxX - minX, maxZ - minZ) };
  }
  if (groundSamplers(defines) < 16) defines.MAT_GROUND_PUDDLE_BLOCK = 1;
  return new THREE.ShaderMaterial({ uniforms: u, defines, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });
}

// The landscape past the border: sectors of 32 columns, 8 or 16 m apart, and every fourth column from farther than this.
const APRON_SECTOR = 32;
const APRON_COARSE = 4;
const APRON_FAR = 700;

/** A low-cost landscape past the playable border, joined to the measured edge heights. */
export function createTerrainApron(world, uniforms, scenic) {
  const { minX, minZ, maxX, maxZ } = world.bounds;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const floor = world.course.height.min - 2;
  const edge = [];
  const measured = scenic?.heightAt;
  const step = measured ? 8 : 16;
  for (let x = minX; x < maxX; x += step) edge.push([x, minZ]);
  for (let z = minZ; z < maxZ; z += step) edge.push([maxX, z]);
  for (let x = maxX; x > minX; x -= step) edge.push([x, maxZ]);
  for (let z = maxZ; z > minZ; z -= step) edge.push([minX, z]);

  const measuredWidth = measured ? Math.max(0, minX - scenic.bounds.minX) : 0;
  const rings = measuredWidth > 0
    ? [...new Set([-16, 0, 6, 14, 24, 40, 64, 98, 145, measuredWidth, 255, 390, 590, 880, 1340, 2100, 4600])].sort((a, b) => a - b)
    : [-16, 0, 24, 64, 130, 235, 390, 590, 880, 1340, 2100, 4600];
  const heights = edge.map(([x, z]) => {
    const height = (world.terrainHeightAt ?? world.heightAt).call(world, x, z);
    const inner = (world.terrainHeightAt ?? world.heightAt).call(world, THREE.MathUtils.clamp(x, minX + 20, maxX - 20), THREE.MathUtils.clamp(z, minZ + 20, maxZ - 20));
    const slope = THREE.MathUtils.clamp(height - inner, -4, 4);
    return [height, slope, measured ? height - measured(x, z) : 0];
  });
  const vertices = [];
  const indices = [];
  rings.forEach(pad => {
    for (const [i, [x, z]] of edge.entries()) {
      const px = x + (x - cx) * (2 * pad / width);
      const pz = z + (z - cz) * (2 * pad / depth);
      const hills = 14 * Math.sin(px * 0.006 + pz * 0.002) * Math.cos(pz * 0.008)
        + 10 * Math.cos(px * 0.0021 - pz * 0.004) + 5 * Math.sin(px * 0.016 - pz * 0.012);
      const [height, slope, edgeShift] = heights[i];
      const beyond = Math.max(0, pad);
      const estimate = height - (pad < 0 ? 9 : 0.85) + slope * Math.min(2, beyond / 20)
        + hills * THREE.MathUtils.smoothstep(beyond, 12, 420);
      let y = estimate;
      if (measuredWidth > 0 && pad >= 0) {
        const sampleAt = Math.min(pad, measuredWidth);
        const dx = (x - cx) * 2 / width;
        const dz = (z - cz) * 2 / depth;
        const local = measured(x + dx * sampleAt, z + dz * sampleAt);
        const previous = pad > measuredWidth ? measured(x + dx * (sampleAt - 24), z + dz * (sampleAt - 24)) : local;
        const edgeSlope = THREE.MathUtils.clamp(local - previous, -3, 3);
        const projected = local + edgeSlope * Math.min((pad - sampleAt) / 24, 2.0);
        const blend = 1 - THREE.MathUtils.smoothstep(pad, measuredWidth * 0.87, measuredWidth + 180);
        const anchor = (edgeShift - 0.18) * (1 - THREE.MathUtils.smoothstep(pad, 0, 35));
        y = THREE.MathUtils.lerp(estimate, projected + anchor, blend);
      }
      vertices.push(px, y, pz);
    }
  });
  // Contiguous strips from the playable edge out to the horizon. One range
  // on each side can be drawn without rebuilding or uploading any indices.
  const stride = (rings.length - 1) * 6;
  for (let i = 0; i < edge.length; i++) {
    const next = (i + 1) % edge.length - i;
    for (let ring = 1; ring < rings.length; ring++) {
      const a = (ring - 1) * edge.length + i;
      const b = a + edge.length;
      indices.push(a, a + next, b + next, a, b + next, b);
    }
  }
  // A coarse backstop also covers real tiles the low quality tier can cull in the distance.
  const base = vertices.length / 3;
  vertices.push(minX, floor, minZ, maxX, floor, minZ, maxX, floor, maxZ, minX, floor, maxZ);
  indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  // The same hills with a quarter of the columns, for a camera far from that side. Every sector keeps the columns at
  // its two ends, so a coarse one meets a fine one without a gap.
  const sides = [], n = edge.length;
  for (let start = 0; start < n;) {
    const end = start + Math.ceil((sides.length % 2 ? depth : width) / step), parts = [];
    for (let i = start; i < end; i += APRON_SECTOR) {
      const stop = Math.min(i + APRON_SECTOR, end), part = { box: new THREE.Box3(), i, stop, farFirst: indices.length, farLast: 0 };
      for (let k = i; k < stop; k += APRON_COARSE) {
        const from = k % n, to = Math.min(k + APRON_COARSE, stop) % n;
        for (let ring = 1; ring < rings.length; ring++) {
          const a = (ring - 1) * n, b = ring * n;
          indices.push(a + from, a + to, b + to, a + from, b + to, b + from);
        }
      }
      part.farLast = indices.length;
      parts.push(part);
    }
    sides.push({ start, end, parts });
    start = end;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material = new THREE.ShaderMaterial({
    defines: { ...(scenic?.photo ? { SCENIC_PHOTO: 1 } : {}),
      ...(uniforms.tLawn.value && uniforms.tFinish.value && uniforms.tGrain.value ? { GROUND_MATERIALS: 1 } : {}) },
    uniforms: {
      ...uniforms,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld, vNormal;
      void main() {
        vWorld = position;
        vNormal = normal;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tAerial;
      uniform vec4 uWorld;
      uniform float uScenicPad;
      uniform vec3 uSunDir, uSunColor, uAmbient, uFogColor;
      uniform float uFogDensity, uCloud, uSnow;
      varying vec3 vWorld, vNormal;
      ${NOISE_GLSL}
      ${SCENIC_GLSL}
      ${PAVING_GLSL}
      ${LAWN_GLSL}
      ${SCENIC_SURFACE_GLSL}
      ${ATMOSPHERE_GLSL}
      ${FAR_LAND_GLSL}
      void main() {
        vec2 uv = (vWorld.xz - uWorld.xy) / uWorld.zw;
        vec2 dx = dFdx(vWorld.xz), dy = dFdy(vWorld.xz);
        vec2 bounded = clamp(uv, 0.0, 1.0);
        float outside = length((uv - bounded) * uWorld.zw);
        vec2 edgeUv = clamp(bounded - (uv - bounded) * 0.65, 0.0, 1.0);
        vec3 edgeColor = landColour(texture2D(tAerial, edgeUv, 1.8 + min(outside, 90.0) * 0.048).rgb);
        float range = distance(cameraPosition, vWorld);
        vec3 far = farFields(vWorld.xz, length(dx) + length(dy));
        float mottled = vnoise(vWorld.xz * 0.11) * 0.38 + vnoise(vWorld.xz * 0.031) * 0.62;
        vec3 col = mix(edgeColor, far, smoothstep(0.0, 75.0, outside));
        float light = clamp(1.0 + (dot(normalize(vNormal), uSunDir) - uSunDir.y) * 1.44, 0.58, 1.37);
        light = mix(light, 1.0, 0.52 * clamp(uCloud, 0.0, 1.0));
        col *= mix(1.0, light * (0.81 + 0.38 * mottled), smoothstep(0.0, 85.0, outside));
        #ifdef SCENIC_PHOTO
        // Fade the real aerial within its coverage to avoid smearing the last row of pixels.
        float photographed = 1.0 - smoothstep(uScenicPad * 0.76, uScenicPad, outside);
        vec3 observed = scenicColor(vWorld.xz);
        #ifdef GROUND_MATERIALS
        observed = scenicGround(vWorld.xz, observed, range, dx, dy, clamp(uCloud, 0.0, 1.0));
        #endif
        float photoLight = mix(1.0, light, 0.58 * smoothstep(0.0, 22.0, outside));
        col = mix(col, observed * photoLight, photographed);
        #endif
        // The sky dome carries on where the camera's range or the last of these hills ends.
        col = mix(col, far, max(smoothstep(${FAR_LAND.from.toFixed(1)}, ${FAR_LAND.to.toFixed(1)}, distance(cameraPosition.xz, vWorld.xz)), smoothstep(2600.0, 4300.0, outside)));
        col = mix(landLit(col), uFogColor, aerialHaze(range, cameraPosition.y, vWorld.y, uFogDensity));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  material.uniforms.uScenicPad = { value: Math.max(1, measuredWidth) };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'distant landscape';
  mesh.matrixAutoUpdate = false;
  // The two backstop triangles remain visible under all four sides. Share
  // vertex attributes so the normals at strip boundaries stay continuous.
  geometry.setDrawRange(edge.length * stride, 6);
  const point = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const clip = new THREE.Matrix4();
  const frustum = new THREE.Frustum();
  for (const { start, end, parts } of sides) {
    const side = new THREE.BufferGeometry();
    side.setAttribute('position', geometry.attributes.position);
    side.setAttribute('normal', geometry.attributes.normal);
    side.setIndex(geometry.index);
    side.setDrawRange(start * stride, (end - start) * stride);
    const bounds = new THREE.Box3();
    // Include the shared endpoint of each sector, including the wrap at
    // the last corner. Test the actual displaced hills, not just the rim.
    for (const { i, stop, box } of parts) {
      for (let k = i; k <= stop; k++) {
        for (let v = k % edge.length; v < base; v += edge.length) {
          box.expandByPoint(point.fromBufferAttribute(geometry.attributes.position, v));
        }
      }
      box.expandByScalar(0.1);
      bounds.union(box);
    }
    side.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
    const strip = new THREE.Mesh(side, material);
    strip.matrixAutoUpdate = false;
    strip.name = 'landscape border';
    // Use the current render camera, including flight, replays and TAA jitter.
    // A gap between visible sectors is harmless. Draw through it in one call.
    strip.onBeforeRender = (_renderer, _scene, camera) => {
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      eye.setFromMatrixPosition(camera.matrixWorld);
      let first = null, last = null, close = false;
      for (const part of parts) {
        if (!frustum.intersectsBox(part.box)) continue;
        first ??= part;
        last = part;
        close ||= part.box.distanceToPoint(eye) < APRON_FAR;
      }
      if (!first) side.setDrawRange(0, 0);
      else if (close) side.setDrawRange(first.i * stride, (last.stop - first.i) * stride);
      else side.setDrawRange(first.farFirst, last.farLast - first.farFirst);
    };
    mesh.add(strip);
  }
  return mesh;
}

const CHUNK = 60;
const STEPS = [1, 2, 4];

/**
 * @param {import('./world.js').World} world
 * @param {{aerial, shade, m0, m1, m2}} tex textures
 * @param {{terrainDetail: number}} quality
 */
export function buildTerrain(world, tex, quality) {
  const { bounds, inner } = world.course;
  const uniforms = groundUniforms(world, tex, groundNormals(world));
  const defines = { ...(uniforms.tCover.value ? { GROUND_COVER: 1 } : {}), ...matDefines() };
  if (uniforms.uMowing?.value.length) defines.COURSE_CUTS = uniforms.uMowing.value.length;
  const material = new THREE.ShaderMaterial({ uniforms, defines, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });
  const group = new THREE.Group();
  group.name = 'terrain';

  const chunks = [];
  for (let z = inner.minZ; z < inner.maxZ; z += CHUNK) {
    for (let x = inner.minX; x < inner.maxX; x += CHUNK) {
      chunks.push({ x, z, cx: x + CHUNK / 2, cz: z + CHUNK / 2, meshes: [null, null, null], level: -1 });
    }
  }

  // Coarse ground outside the inner region, with grid lines added on the inner region's edge.
  const lines = (lo, hi2, extra) => {
    const set = new Set(extra);
    for (let v = lo; v <= hi2 + 1e-6; v += 4) set.add(Math.round(v * 1000) / 1000);
    return [...set].sort((a, b) => a - b);
  };
  const xs = lines(bounds.minX, bounds.maxX, [inner.minX, inner.maxX]);
  const zs = lines(bounds.minZ, bounds.maxZ, [inner.minZ, inner.maxZ]);
  const pos = new Float32Array(xs.length * zs.length * 3);
  zs.forEach((z, j) => xs.forEach((x, i) => {
    const k = (j * xs.length + i) * 3;
    pos[k] = x; pos[k + 1] = (world.terrainHeightAt ?? world.heightAt).call(world, x, z); pos[k + 2] = z;
  }));
  const idx = [];
  for (let j = 0; j < zs.length - 1; j++) {
    for (let i = 0; i < xs.length - 1; i++) {
      const mx = (xs[i] + xs[i + 1]) / 2;
      const mz = (zs[j] + zs[j + 1]) / 2;
      if (mx > inner.minX && mx < inner.maxX && mz > inner.minZ && mz < inner.maxZ) continue;
      const a = j * xs.length + i;
      idx.push(a, a + xs.length, a + 1, a + 1, a + xs.length, a + xs.length + 1);
    }
  }
  const outerGeo = new THREE.BufferGeometry();
  outerGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  outerGeo.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
  outerGeo.computeBoundingSphere();
  group.add(new THREE.Mesh(outerGeo, material));

  // Flat land beyond the modelled world so the horizon is never empty.
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x6f8f52, fog: true }));
  apron.position.y = world.course.height.min + 1;
  group.add(apron);

  const near = 115 * quality.terrainDetail;
  const mid = 270 * quality.terrainDetail;
  function update(camera) {
    for (const c of chunks) {
      const d = Math.hypot(camera.position.x - c.cx, camera.position.z - c.cz);
      const level = d < near ? 0 : d < mid ? 1 : 2;
      if (level === c.level) continue;
      if (c.level >= 0) c.meshes[c.level].visible = false;
      if (!c.meshes[level]) {
        c.meshes[level] = new THREE.Mesh(patchGeometry(world, c.x, c.z, CHUNK, STEPS[level]), material);
        group.add(c.meshes[level]);
      }
      c.meshes[level].visible = true;
      c.level = level;
    }
  }
  return { group, update, uniforms, material };
}
