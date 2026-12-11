// Terrain meshes and the ground shader.
import * as THREE from 'three';
import { PAVING_GLSL } from './surface-material.js';
import { CANOPY_SHADOW_GLSL } from './canopy-shadows.js';
import { SUN } from './config.js';

/** Unit vector pointing at the sun (X east, Y up, Z south). */
export function sunDirection() {
  const az = THREE.MathUtils.degToRad(SUN.azimuth);
  const el = THREE.MathUtils.degToRad(SUN.elevation);
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
}

export const SKY = {
  zenith: new THREE.Color(0x548df0),
  horizon: new THREE.Color(0xd0e5fa),
  fog: new THREE.Color(0xb8d1e2),
  sun: new THREE.Color(0xfff0d8),
  fogDensity: 0.00088,
};

export const NOISE_GLSL = /* glsl */ `
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { return 0.5 * vnoise(p) + 0.25 * vnoise(p * 2.03 + 7.1) + 0.125 * vnoise(p * 4.01 + 3.3) + 0.0625 * vnoise(p * 8.07 + 1.7); }
`;

export const ATMOSPHERE_GLSL = /* glsl */ `
float hazeDistance(float range, float eyeHeight, float surfaceHeight) {
  // A view down from a helicopter spends more of its sightline above the low haze.
  float heightAboveSurface = eyeHeight - surfaceHeight;
  return range * mix(1.0, 0.43, smoothstep(32.0, 205.0, heightAboveSurface));
}
float aerialHaze(float range, float eyeHeight, float surfaceHeight, float density) {
  return 1.0 - exp(-pow(hazeDistance(range, eyeHeight, surfaceHeight) * density, 2.0));
}`;

const VERT = /* glsl */ `
varying vec3 vWorld;
void main() {
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

export const SCENIC_GLSL = /* glsl */ `
#ifdef SCENIC_PHOTO
uniform sampler2D tScenic;
uniform vec4 uScenic;
vec3 scenicColor(vec2 p) {
  vec3 raw = texture2D(tScenic, clamp((p - uScenic.xy) / uScenic.zw, 0.0, 1.0)).rgb;
  return mix(vec3(dot(raw, vec3(0.28, 0.57, 0.15))), raw, 1.14);
}
#endif
`;

// Tiled in world metres. Switch between two rotated samples gradually to break up visible repeats.
const LAWN_GLSL = /* glsl */ `
#ifdef GROUND_MATERIALS
uniform sampler2D tLawn, tGrain, tFinish;
vec3 grassDetail(vec2 p, float patternMix) {
  vec3 a = texture2D(tLawn, p / 1.4).rgb;
  vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * p;
  vec3 b = texture2D(tLawn, q / 1.67 + vec2(0.23, 0.61)).rgb;
  vec3 variation = mix(a, b, smoothstep(0.31, 0.69, patternMix)) / vec3(0.063, 0.114, 0.024);
  return clamp(mix(vec3(dot(variation, vec3(0.22,0.66,0.12))), variation, 0.36), 0.16, 2.9);
}
float hardCoverage(float d) {
  float feather = clamp(0.60 * fwidth(d), 0.032, 0.24);
  return smoothstep(0.5 - feather, 0.5 + feather, d);
}
#endif
`;

const SCENIC_SURFACE_GLSL = /* glsl */ `
#if defined(GROUND_MATERIALS) && defined(SCENIC_PHOTO)
vec3 scenicGround(vec2 p, vec3 photo, float dist) {
  float close = 1.0 - smoothstep(55.0, 210.0, dist);
  float grass = smoothstep(-0.003, 0.038, photo.g - max(photo.r, photo.b));
  float patternMix = vnoise(p * 0.42);
  vec3 ground = mix(vec3(0.155, 0.12, 0.074), vec3(0.12, 0.174, 0.068), grass);
  ground *= mix(vec3(1.0), grassDetail(p, patternMix), 0.39 + 0.46 * grass);
  float neutral = 1.0 - smoothstep(0.011,0.070,max(max(photo.r,photo.g),photo.b) - min(min(photo.r,photo.g),photo.b));
  ground = mix(ground, lotSurface(smoothstep(0.10,0.32,photo.r), pavingDetail(tGrain,p), patternMix, p), neutral);
  return mix(photo, ground * (0.80 + 0.28 * clamp(dot(photo,vec3(.3,.5,.2)) / .16,.5,1.4)), close);
}
#endif
`;

const FRAG = /* glsl */ `
uniform sampler2D tAerial, tShade, tNormalIn, tNormalOut, tM0, tM1, tM2;
uniform vec4 uWorld, uInner, uNIn, uNOut;
#ifdef COURSE_CUTS
uniform vec4 uMowing[COURSE_CUTS];
#endif
#ifdef PARKING_EDGES
uniform sampler2D tParkingEdges;
uniform vec4 uParkingBounds[PARKING_EDGES], uParkingUV[PARKING_EDGES];
#endif
#ifdef SCENIC_DEPTH
uniform vec2 uScenicDepth;
#endif
#ifdef MOWN_LAWNS
uniform vec4 uLawnBounds[MOWN_LAWNS];
uniform float uLawnSpacing[MOWN_LAWNS];
#endif
uniform vec3 uSunDir, uSunColor, uAmbient, uFogColor;
uniform vec3 cRough, cFairway, cGreen, cFringe, cTee, cSand, cPath, cMud;
uniform vec3 cGrass, cDryGrass, cLitter, cWoodland;
#ifdef GROUND_COVER
uniform vec3 cCrop, cSoil;
#endif
uniform float uFogDensity, uNOutCell;
#ifdef GROUND_COVER
uniform sampler2D tCover;
#endif
#ifdef GOLF_MATERIALS
uniform sampler2D tGolfMaterials;
uniform vec4 uGolfMaterials;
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
${LAWN_GLSL}
${SCENIC_SURFACE_GLSL}
${CANOPY_SHADOW_GLSL}
${ATMOSPHERE_GLSL}
float edge(float m) { float w = max(fwidth(m) * 0.8, 0.015); return smoothstep(0.5 - w, 0.5 + w, m); }
void main() {
  vec2 p = vWorld.xz;
#ifdef SCENIC_ONLY
  {
    float range = distance(cameraPosition, vWorld);
    vec3 observed = scenicColor(p);
    #ifdef GROUND_MATERIALS
    observed = scenicGround(p, observed, range);
    #endif
    float haze = aerialHaze(range, cameraPosition.y, vWorld.y, uFogDensity);
    gl_FragColor = vec4(mix(observed, uFogColor, haze), 1.0);
    #include <colorspace_fragment>
    return;
  }
#endif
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
  vec3 photo = mix(vec3(lum), aerial, 1.1);
  // Fade detail by its footprint as well as distance to avoid aliasing at grazing angles.
  float footprint = max(length(dFdx(p)), length(dFdy(p)));
  float visibleGrain = 1.0 - smoothstep(0.015, 0.061, footprint);
  float visibleClumps = 1.0 - smoothstep(0.087, 0.31, footprint);
  float nearGround = 1.0 - smoothstep(30.0, 170.0, dist);
  float nLarge = vnoise(p * 0.052);
  float nMed = vnoise(p * 0.61 + 19.2);
  #ifdef GROUND_MATERIALS
  vec3 lawn = grassDetail(p, nMed);
  vec3 grit = pavingDetail(tGrain, p);
  float speckle = (nMed - 0.5) * visibleClumps * nearGround;
  float grain = grit.b * nearGround;
  #else
  float speckle = (vnoise(p * 6.2) - 0.5) * visibleClumps * nearGround;
  float grain = (vnoise(p * vec2(29.0, 21.0)) - 0.5) * visibleGrain * nearGround;
  #endif
  // Streaks between cut blades add near-field detail without a repeating grass image.
  vec2 bladeGrid = vec2(dot(p, vec2(0.91, 0.41)), dot(p, vec2(-0.41, 0.91)));
  float blades = (vnoise(bladeGrid * vec2(12.0, 22.0)) - 0.5)
    * (1.0 - smoothstep(0.022, 0.092, footprint)) * nearGround;
  vec3 cover;
#ifdef GROUND_COVER
  cover = texture2D(tCover, wuv).rgb;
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
  // Close crop rows follow a gently curved line. Their broad colour still reads from a helicopter.
  float contour = dot(p, vec2(0.92, -0.39)) + 1.4 * sin(p.y * 0.028) + 2.3 * sin(p.x * 0.012);
  float rows = sin(contour * 6.55) * (1.0 - smoothstep(0.17, 0.52, footprint));
  float passes = sin(contour * 0.63 + nLarge * 2.7) * (1.0 - smoothstep(1.7, 5.0, footprint));
  #ifdef TILLED_FIELDS
  // A field classified as exposed soil retains its pale clods and shallow furrows.
  vec3 field = mix(vec3(0.224, 0.171, 0.113), vec3(0.372, 0.304, 0.218),
    clamp(0.55 + 0.18 * rows + 0.37 * (nMed - 0.5), 0.0, 1.0));
  #else
  vec3 field = mix(cSoil, cCrop, clamp(0.66 + rows * 0.24 + (nMed - 0.5) * 0.26, 0.0, 1.0));
  #endif
  field *= (0.81 + 0.30 * nLarge) * (1.0 + 0.075 * rows + 0.04 * passes + 0.3 * speckle);
  col = mix(col, field, cover.b * mix(0.44, 0.94, 1.0 - smoothstep(130.0, 410.0, dist)));
#endif
  float drawn = max(max(cover.r, cover.b), cover.g * 0.74) * mix(0.4, 0.78, nearGround);
#ifdef GROUND_MATERIALS
  vec3 finish = texture2D(tFinish, wuv).rgb;
  // Use the surveyed quarter-metre edge beside a raised curb. Other tiles use the citywide map.
  #ifdef PARKING_EDGES
  for (int i = 0; i < PARKING_EDGES; i++) {
    vec2 local = (p - uParkingBounds[i].xy) / uParkingBounds[i].zw;
    if (all(greaterThanEqual(local, vec2(0.0))) && all(lessThanEqual(local, vec2(1.0)))) {
      vec2 edgeData = texture2D(tParkingEdges, uParkingUV[i].xy + local * uParkingUV[i].zw).rg;
      finish.r = mix(finish.r, edgeData.r, edgeData.g);
      finish.b = mix(finish.b, mix(1.0, 0.5, smoothstep(0.43, 0.57, edgeData.r)), edgeData.g);
    }
  }
  #endif
  float hard = hardCoverage(finish.r);
  float close = 1.0 - smoothstep(62.0, 245.0, dist);
  // The near surface is made from grass, soil or a measured paving finish. Imagery supplies the
  // regional colour from above, without projecting photographed cars or crowns onto the player.
  float lush = smoothstep(0.09, 0.77, max(cover.r, cover.g * 0.49));
  lush = max(lush, smoothstep(0.52, 0.94, finish.b));
  vec3 dry = mix(cSoil, cDryGrass, 0.42 + 0.32 * nLarge);
  vec3 greenGround = mix(cDryGrass * vec3(0.85, 0.92, 0.82), cGrass, 0.26 + 0.62 * nLarge);
  vec3 localTurf = mix(dry, greenGround, lush) * mix(vec3(1.0), lawn, 0.76 + 0.22 * lush);
  localTurf *= 0.86 + 0.24 * nMed + 0.10 * clamp(exposure - 0.9, -0.20, 0.25);
  vec3 leafBed = mix(cWoodland, cLitter, 0.23 + 0.55 * nMed) * (1.0 + 0.44 * grit.b);
  localTurf = mix(localTurf, leafBed, smoothstep(0.40, 1.0, cover.g) * 0.81);
  #ifdef GROUND_COVER
  localTurf = mix(localTurf, field * mix(vec3(1.0), lawn, 0.32), cover.b);
  #endif
  vec3 closeGround = mix(localTurf, lotSurface(finish.g, grit, nMed, p), hard);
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
  float stripes = sin(dot(p, vec2(0.819, 0.574)) * 0.47 + nLarge * 0.4);
  vec3 fair = cFairway * (1.0 + 0.062 * stripes + 0.27 * speckle + 0.42 * grain + 0.32 * blades);
  fair *= (0.92 + 0.16 * nLarge) * mix(1.0, patchy, 0.27);
  float fineCut = sin(dot(p, vec2(0.707, 0.707)) * 1.43) * (1.0 - smoothstep(0.45, 1.5, footprint));
  vec3 green = cGreen * (1.0 + 0.044 * fineCut + 0.11 * speckle + 0.32 * grain);
  vec3 fringe = cFringe * (1.0 + 0.26 * speckle + 0.44 * grain);
  vec3 tee = cTee * (1.0 + 0.045 * fineCut + 0.24 * speckle + 0.41 * grain);
  vec3 sand = cSand * (0.87 + 0.15 * nMed + 0.35 * speckle + 0.47 * grain);
  sand *= mix(0.76, 1.0, smoothstep(0.49, 0.82, m0.b));
  vec3 path = cPath * (0.94 + 0.10 * nMed + 0.35 * speckle + 0.40 * grain);
  #ifdef GROUND_MATERIALS
  rough *= mix(vec3(1.0), lawn, close * 0.75);
  fair *= mix(vec3(1.0), lawn, close * 0.54);
  tee *= mix(vec3(1.0), lawn, close * 0.40);
  fringe *= mix(vec3(1.0), lawn, close * 0.36);
  green *= mix(vec3(1.0), lawn, close * 0.18);
  #endif
  #ifdef COURSE_CUTS
  // Sample the region identifier without interpolating two adjacent holes' mowing directions.
  ivec2 dims = textureSize(tM2, 0);
  ivec2 pixel = clamp(ivec2(iuv * vec2(dims)), ivec2(0), dims - 1);
  int packedCut = int(texelFetch(tM2, pixel, 0).b * 255.0 + 0.5);
  int region = packedCut / 8 - 1;
  float rakeGrain = 0.0;
  if (region >= 0 && inInner > 0.5) {
    vec4 frequency = uMowing[clamp(region, 0, COURSE_CUTS - 1)];
    // Filter the distance inside the nearest region to soften the grass cut.
    float smoothCode = m2.b * 255.0 - float((region + 1) * 8);
    float cutDepth = clamp(smoothCode, 0.0, 5.0) * 0.5;
    float fairBands = sin(dot(p, frequency.xy) + 0.36 * sin(dot(p, frequency.yx) * 0.055));
    float greenBands = sin(dot(p, frequency.zw));
    float bandAA = 1.0 - smoothstep(0.55, 2.0, footprint);
    float border = 1.0 - smoothstep(0.5, 1.6, cutDepth);
    float panel = mix(fairBands, 0.0, border) * (1.0 - smoothstep(1.8, 5.0, footprint));
    float fineGrass = speckle * 0.15;
    #ifdef GROUND_MATERIALS
    fineGrass += (texture2D(tLawn, p * 2.65 + 0.37).g / 0.114 - 1.0) * nearGround * 0.075;
    #endif
    // Short bentgrass, a darker cleanup pass, and longer bluegrass receive light differently.
    fair = cFairway * (0.96 + 0.11 * nLarge + 0.123 * panel - 0.095 * border + fineGrass);
    green = cGreen * (0.97 + 0.07 * nLarge + 0.079 * greenBands * bandAA * (1.0 - border) - 0.125 * border + 0.44 * fineGrass);
    fringe = cFringe * (0.91 + 0.15 * nMed + 1.25 * fineGrass);
    tee = cTee * (0.93 + 0.12 * nLarge + 0.065 * greenBands * bandAA - 0.09 * border + fineGrass);
    #ifdef GROUND_MATERIALS
    fair *= mix(vec3(1.0), lawn, 0.35 * nearGround);
    tee *= mix(vec3(1.0), lawn, 0.21 * nearGround);
    #endif
    vec2 rake = vec2(dot(p, normalize(frequency.xy)), dot(p, normalize(frequency.xy).yx * vec2(-1.0,1.0)));
    rakeGrain = sin(rake.x * 148.0 + 3.2 * sin(rake.y * 0.57) + 1.7 * nMed);
    rakeGrain *= 1.0 - smoothstep(0.009, 0.031, footprint);
  }
  // The antialiased bunker outline gives the lip a continuous rim across region boundaries.
  sand = mix(vec3(0.46,0.36,0.24), cSand, smoothstep(0.46, 0.98, m0.b));
  sand *= 0.89 + 0.095 * nLarge + 0.095 * nMed + 0.25 * grain + 0.042 * rakeGrain;
  #endif
  col = mix(col, rough, prop);
  col = mix(col, fair, fairway);
  col = mix(col, path, cartPath);
  col = mix(col, tee, edge(m1.r));
  col = mix(col, fringe, edge(m2.g));
  col = mix(col, green, edge(m0.g));
  col = mix(col, sand, edge(m0.b));
  col = mix(col, cMud * (0.89 + 0.19 * nMed + 0.37 * speckle), smoothstep(0.38, 0.6, m1.g));
  drawn = max(drawn, max(prop, max(fairway, cartPath)));
#endif
#ifdef GOLF_MATERIALS
  vec2 guv = (p - uGolfMaterials.xy) / uGolfMaterials.zw;
  if (all(greaterThanEqual(guv, vec2(0.0))) && all(lessThanEqual(guv, vec2(1.0)))) {
    // Low-contrast variation at turf height, with the orthophoto still visible on the hillside.
    vec3 mowing = texture2D(tGolfMaterials, guv).rgb;
    float roll = sin(dot(p, vec2(0.55, 0.835)) * 0.54) * (1.0 - smoothstep(0.8, 2.2, footprint));
    vec3 fairCut = cFairway * (0.92 + 0.11 * nLarge + 0.026 * roll + 0.26 * speckle + 0.35 * grain + 0.32 * blades);
    vec3 closeCut = mix(cTee, cGreen, smoothstep(0.5, 0.96, mowing.g)) * (0.94 + 0.08 * nMed + 0.25 * grain);
    vec3 bunker = mix(cSand, photo * 1.15, 0.58) * (0.91 + 0.14 * nMed + 0.35 * speckle + 0.30 * grain);
    col = mix(col, fairCut, mowing.r * mix(0.26, 0.73, nearGround));
    col = mix(col, closeCut, min(mowing.g * 1.75, 1.0) * mix(0.36, 0.8, nearGround));
    col = mix(col, bunker, mowing.b * mix(0.36, 0.88, nearGround));
    drawn = max(drawn, max(max(mowing.r, mowing.g), mowing.b) * 0.5);
  }
#endif
#ifdef MOWN_LAWNS
  for (int i = 0; i < MOWN_LAWNS; i++) {
    vec2 margin = min(p - uLawnBounds[i].xy, uLawnBounds[i].zw - p);
    if (min(margin.x, margin.y) > 0.0) {
      float edgeBlend = smoothstep(0.0, 0.9, p.x - uLawnBounds[i].x)
        * smoothstep(0.0, 7.0, uLawnBounds[i].z - p.x) * smoothstep(0.0, 5.0, margin.y);
      float passes = sin((p.y + p.x * 0.035) * 3.141593 / uLawnSpacing[i]);
      passes *= 1.0 - smoothstep(0.40, 1.55, footprint);
      vec3 mown = vec3(0.177, 0.268, 0.066)
        * (0.91 + 0.14 * nLarge + 0.085 * passes + 0.43 * grain + 0.32 * speckle + 0.29 * blades);
      col = mix(col, mown, edgeBlend * mix(0.58, 0.91, nearGround));
      drawn = max(drawn, edgeBlend * 0.68);
    }
  }
#endif
  vec4 nOut = texture2D(tNormalOut, ((p - uNOut.xy) / uNOutCell + 0.5) / uNOut.zw);
  vec3 N = nOut.xyz;
#ifndef OUTER
  vec4 nIn = texture2D(tNormalIn, ((p - uNIn.xy) + 0.5) / uNIn.zw);
  N = mix(N, nIn.xyz, inInner);
#endif
  N = N * 2.0 - 1.0;
  N = normalize(vec3(N.x, max(N.y, 0.05), N.z));
  float relief = clamp(1.0 + (dot(N, uSunDir) - uSunDir.y) * 1.8, 0.56, 1.48);
  float sh = clamp((texture2D(tShade, wuv).r - 0.41) / 0.59, 0.0, 1.0);
  float bakedLight = mix(1.0 - 0.75 * mix(0.28, 0.95, drawn), 1.0, sh);
  // The old heightfield shade includes buildings and relief. Its broader shapes remain
  // visible beneath the separately projected tree crowns.
  float skyOpen = canopyLight(vWorld);
  float sun = relief * mix(1.0, bakedLight, 0.67) * mix(0.24, 1.0, skyOpen);
  vec3 diffuseLight = vec3(0.82, 0.86, 0.90) * mix(0.75, 1.0, skyOpen);
  col *= mix(uAmbient + uSunColor * sun, diffuseLight, diffuseWeather() * 0.91);

#ifdef SCENIC_PHOTO
  vec2 edgeM = min(wuv, 1.0 - wuv) * uWorld.zw;
  float toEdge = min(edgeM.x, edgeM.y);
  #ifdef SCENIC_DEPTH
  toEdge = min(toEdge, min(p.y - uScenicDepth.x, uScenicDepth.y - p.y));
  #endif
  if (toEdge < 13.0) {
    vec3 boundary = scenicColor(p);
    #ifdef GROUND_MATERIALS
    boundary = scenicGround(p, boundary, dist);
    #endif
    col = mix(boundary, col, smoothstep(0.0, 13.0, toEdge));
  }
#endif
  float f = aerialHaze(dist, cameraPosition.y, vWorld.y, uFogDensity);
  gl_FragColor = vec4(mix(col, uFogColor, f), 1.0);
  #include <colorspace_fragment>
}`;

export function normalTexture(world, x0, z0, w, h, cell) {
  const data = new Uint8Array(w * h * 4);
  // Match the ground mesh. Elevated bridge decks have their own geometry and lighting.
  const heightAt = (world.terrainHeightAt ?? world.heightAt).bind(world);
  const eps = cell * 0.6;
  const span = 2 * eps;
  for (let j = 0; j < h; j++) {
    const z = z0 + j * cell;
    for (let i = 0; i < w; i++) {
      const x = x0 + i * cell;
      const nx = heightAt(x - eps, z) - heightAt(x + eps, z);
      const nz = heightAt(x, z - eps) - heightAt(x, z + eps);
      const scale = 0.5 / Math.hypot(nx, span, nz);
      const k = (j * w + i) * 4;
      data[k] = Math.round((nx * scale + 0.5) * 255);
      data[k + 1] = Math.round((span * scale + 0.5) * 255);
      data[k + 2] = Math.round((nz * scale + 0.5) * 255);
      data[k + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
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
export function groundUniforms(world, tex, normals) {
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
    uGolfMaterials: { value: golf ? new THREE.Vector4(golf.minX, golf.minZ, golf.maxX - golf.minX, golf.maxZ - golf.minZ) : null },
    tNormalIn: { value: normals.inner }, tNormalOut: { value: normals.outer },
    uWorld: { value: new THREE.Vector4(bounds.minX, bounds.minZ, bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) },
    uInner: { value: new THREE.Vector4(inner.minX, inner.minZ, inner.maxX - inner.minX, inner.maxZ - inner.minZ) },
    uNIn: { value: new THREE.Vector4(hi.x0, hi.z0, hi.w, hi.h) },
    uNOut: { value: new THREE.Vector4(ho.x0, ho.z0, ho.w, ho.h) }, uNOutCell: { value: ho.cell },
    uSunDir: { value: sunDirection() }, uSunColor: { value: new THREE.Color(0.73, 0.69, 0.62) }, uAmbient: { value: new THREE.Color(0.31, 0.37, 0.46) },
    uFogColor: { value: SKY.fog.clone() }, uFogDensity: { value: SKY.fogDensity },
    cRough: { value: color(0x526c36) }, cFairway: { value: color(0x698b48) }, cGreen: { value: color(0x759a53) }, cFringe: { value: color(0x6c904a) },
    cTee: { value: color(0x71934b) }, cSand: { value: color(0xe7d9b8) }, cPath: { value: color(0xbab3a3) }, cMud: { value: color(0x504736) },
    cGrass: { value: color(0x638640) }, cDryGrass: { value: color(0x85864c) },
    cLitter: { value: color(0x665940) }, cWoodland: { value: color(0x4c6038) },
    cCrop: { value: color(0x626e3c) }, cSoil: { value: color(0x7d6f50) },
  };
}

/** The ground shader for one streamed tile: `outer` drops the course masks; `tile` is its photo slot. */
export function groundMaterial(uniforms, { outer = false, basinCutout = null, parkingEdges = [], golfMaterials = true, mownLawns = [], scenicOnly = false, scenicDepth = null, tilledFields = false } = {}) {
  const u = { ...uniforms, tTile: { value: null }, uTile: { value: new THREE.Vector4(0, 0, 1, 1) },
    uTileBounds: { value: new THREE.Vector4(0, 0, 1, 1) }, uHasTile: { value: 0 } };
  const defines = { TILED: 1 };
  if (uniforms.tCanopyShadows) defines.CANOPY_SHADOWS = 1;
  if (outer) defines.OUTER = 1;
  if (!outer && uniforms.uMowing?.value.length) defines.COURSE_CUTS = uniforms.uMowing.value.length;
  if (uniforms.tCover.value) defines.GROUND_COVER = 1;
  if (uniforms.tCover.value && uniforms.tLawn.value && uniforms.tFinish.value && uniforms.tGrain.value) defines.GROUND_MATERIALS = 1;
  if (uniforms.tParkingEdges?.value && defines.GROUND_MATERIALS && parkingEdges.length) {
    defines.PARKING_EDGES = parkingEdges.length;
    u.uParkingBounds = { value: parkingEdges.map(r => new THREE.Vector4(...r.bounds)) };
    u.uParkingUV = { value: parkingEdges.map(r => new THREE.Vector4(...r.uv)) };
  }
  if (golfMaterials && uniforms.tGolfMaterials.value) defines.GOLF_MATERIALS = 1;
  if (tilledFields) defines.TILLED_FIELDS = 1;
  if (scenicDepth) {
    defines.SCENIC_DEPTH = 1;
    u.uScenicDepth = { value: new THREE.Vector2(...scenicDepth) };
  }
  if (mownLawns.length) {
    defines.MOWN_LAWNS = mownLawns.length;
    u.uLawnBounds = { value: mownLawns.map(lawn => new THREE.Vector4(...lawn.bounds)) };
    u.uLawnSpacing = { value: mownLawns.map(lawn => lawn.spacing) };
  }
  if (uniforms.tScenic.value) {
    defines.SCENIC_PHOTO = 1;
    if (scenicOnly) defines.SCENIC_ONLY = 1;
  }
  if (basinCutout) {
    const { minX, minZ, maxX, maxZ, texture } = basinCutout;
    defines.BASIN_CUTOUT = 1;
    u.tBasinCutout = { value: texture };
    u.uBasinCutout = { value: new THREE.Vector4(minX, minZ, maxX - minX, maxZ - minZ) };
  }
  return new THREE.ShaderMaterial({ uniforms: u, defines, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });
}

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
  rings.forEach((pad, ring) => {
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
      if (!ring) continue;
      const a = (ring - 1) * edge.length + i;
      const b = a + edge.length;
      const next = (i + 1) % edge.length - i;
      indices.push(a, a + next, b + next, a, b + next, b);
    }
  });
  // A coarse backstop also covers real tiles the low quality tier can cull in the distance.
  const base = vertices.length / 3;
  vertices.push(minX, floor, minZ, maxX, floor, minZ, maxX, floor, maxZ, minX, floor, maxZ);
  indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material = new THREE.ShaderMaterial({
    defines: { ...(scenic?.photo ? { SCENIC_PHOTO: 1 } : {}),
      ...(uniforms.tLawn.value && uniforms.tFinish.value && uniforms.tGrain.value ? { GROUND_MATERIALS: 1 } : {}) },
    uniforms: {
      ...uniforms,
      cMeadow: { value: new THREE.Color(0x787e51) }, cGrove: { value: new THREE.Color(0x505f3f) },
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
      uniform vec3 uSunDir, uFogColor, cMeadow, cGrove;
      uniform float uFogDensity;
      varying vec3 vWorld, vNormal;
      ${NOISE_GLSL}
      ${SCENIC_GLSL}
      ${PAVING_GLSL}
      ${LAWN_GLSL}
      ${SCENIC_SURFACE_GLSL}
      ${ATMOSPHERE_GLSL}
      void main() {
        vec2 uv = (vWorld.xz - uWorld.xy) / uWorld.zw;
        vec2 bounded = clamp(uv, 0.0, 1.0);
        float outside = length((uv - bounded) * uWorld.zw);
        vec2 edgeUv = clamp(bounded - (uv - bounded) * 0.65, 0.0, 1.0);
        vec3 edgeColor = texture2D(tAerial, edgeUv, 1.8 + min(outside, 90.0) * 0.048).rgb;
        float field = smoothstep(0.33, 0.62, fbm(vWorld.xz * 0.006));
        float mottled = vnoise(vWorld.xz * 0.11) * 0.38 + vnoise(vWorld.xz * 0.031) * 0.62;
        vec3 col = mix(edgeColor, mix(cGrove, cMeadow, field), smoothstep(0.0, 75.0, outside));
        float light = clamp(1.0 + (dot(normalize(vNormal), uSunDir) - uSunDir.y) * 1.44, 0.58, 1.37);
        col *= mix(1.0, light * (0.81 + 0.38 * mottled), smoothstep(0.0, 85.0, outside));
        #ifdef SCENIC_PHOTO
        // Fade the real aerial within its coverage to avoid smearing the last row of pixels.
        float photographed = 1.0 - smoothstep(uScenicPad * 0.76, uScenicPad, outside);
        vec3 observed = scenicColor(vWorld.xz);
        #ifdef GROUND_MATERIALS
        observed = scenicGround(vWorld.xz, observed, distance(cameraPosition, vWorld));
        #endif
        float photoLight = mix(1.0, light, 0.58 * smoothstep(0.0, 22.0, outside));
        col = mix(col, observed * photoLight, photographed);
        #endif
        float distanceFog = hazeDistance(length(cameraPosition - vWorld), cameraPosition.y, vWorld.y) * uFogDensity;
        float rangeFog = outside * 0.00057;
        col = mix(col, uFogColor, 1.0 - exp(-pow(distanceFog + rangeFog, 2.0)));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  material.uniforms.uScenicPad = { value: Math.max(1, measuredWidth) };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'distant landscape';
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
  const hi = world.course.height.inner;
  const ho = world.course.height.outer;
  const uniforms = groundUniforms(world, tex, {
    inner: normalTexture(world, hi.x0, hi.z0, hi.w, hi.h, hi.cell),
    outer: normalTexture(world, ho.x0, ho.z0, ho.w, ho.h, ho.cell),
  });
  const defines = uniforms.tCover.value ? { GROUND_COVER: 1 } : {};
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
