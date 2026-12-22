// Ground surface finishes for the terrain shader (terrain.js FRAG): worn and bare soil in
// lawns, cracked and stained lots, a micro height field for bump lighting, rain soaking with
// puddles in low spots, and a specular/sky term after lighting. Grass blades and plants
// belong to the vegetation layer; this is only the surface underneath them.
//
// Host contract: include after NOISE_GLSL, PAVING_GLSL, WET_PAVEMENT_GLSL (it declares
// uWetness, uCloud, uZenith, uHorizon), MAT_PBR_GLSL, the environment hook and MAT_WET_GLSL,
// and after the course mask uniforms (uWorld, uInner, tM0, tM2; the masks are read outside
// OUTER tiles), the cover atlas (tCover, with GROUND_COVER) and the golf material uniforms
// (with GOLF_MATERIALS).
// Every symbol here starts with `mt` or `matGround`.
import { MAT_PAVING_GLSL } from './mat-paving.js';

// Grass albedo (linear) for the grade below. base: the average mown lawn; lush and cured:
// the ends of its natural variation. keep: how much of the incoming brightness pattern
// survives (1 = all); tufts: close clump relief; stripe: mowing-stripe sheen; open: grade
// strength away from the yards.
export const LAWN = Object.freeze({
  base: [0.246, 0.287, 0.067],
  lush: [0.212, 0.287, 0.067],
  cured: [0.287, 0.287, 0.072],
  keep: 0.7,
  tufts: 0.2,
  stripe: 0.12,
  open: 0.85,
});
const v3 = c => `vec3(${c.map(n => n.toFixed(3)).join(', ')})`;

export const MAT_GROUND_GLSL = /* glsl */ `
float mtHeight = 0.0, mtRough = 0.95, mtF0 = 0.02, mtPuddle = 0.0, mtPool = 0.0, mtCavity = 0.0;
// Left by matGroundLawn for the grass grade: yard weight, bare soil and mowing-stripe sheen.
float mtYard = 0.0, mtBare = 0.0, mtStripe = 0.0;

float mtNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(matHash(i), matHash(i + vec2(1.0, 0.0)), f.x),
             mix(matHash(i + vec2(0.0, 1.0)), matHash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// Lawns, as the Street View photos show them: even mown turf with stripes from the mower
// and only the odd small bare patch. Bare soil sits in rare spots and in a thin worn strip
// where turf meets paving; elsewhere the turf only thins and cures a little.
vec3 matGroundLawn(vec3 turf, vec2 p, float footprint, float dist, float hard, vec3 soilColour, float weight) {
  mtYard = weight;
  #ifdef MAT_OFF
  return turf;
  #endif
  float near = (1.0 - smoothstep(25.0, 70.0, dist)) * weight;
  // Alternate passes lean their blades opposite ways along the cut: a pass leaning away
  // from the eye (or the sun) shows the lit blade sides, one leaning toward it the darker
  // bases. Each ~50 m cell is mown one way or the other, crossfading over a few metres.
  float stripeFade = (1.0 - smoothstep(0.2, 0.75, footprint)) * (1.0 - smoothstep(50.0, 90.0, dist));
  if (stripeFade > 0.0) {
    vec2 cell = p / 52.0 + 0.2 * vec2(mtNoise(p * 0.05), mtNoise(p * 0.05 + 7.0));
    vec2 f = abs(fract(cell) - 0.5);
    float pick = matHash(floor(cell) + 41.0);
    float seam = smoothstep(0.42, 0.5, max(f.x, f.y));
    vec2 eye = normalize(cameraPosition.xz - p + 1e-4);
    float grazing = 1.0 - abs(cameraPosition.y - vWorld.y) * inversesqrt(dot(cameraPosition - vWorld, cameraPosition - vWorld) + 1e-4);
    float sharp = clamp(0.8 / max(footprint * 3.3069, 1e-3), 1.0, 4.0);
    float alongX = clamp(sin((p.y + 0.03 * p.x) * 3.3069) * sharp, -1.0, 1.0) * (eye.x + 0.6 * uSunDir.x);
    float alongZ = clamp(sin((p.x - 0.03 * p.y) * 3.3069) * sharp, -1.0, 1.0) * (eye.y + 0.6 * uSunDir.z);
    float ways = pick < 0.5 ? alongX : alongZ;
    mtStripe = clamp(mix(ways, 0.5 * (alongX + alongZ), seam), -1.0, 1.0) * (0.45 + 0.55 * grazing) * stripeFade * weight;
  }
  if (near <= 0.0) return turf;
  float detail = 1.0 - smoothstep(0.01, 0.05, footprint);
  float rare = smoothstep(0.80, 0.93, mtNoise(p * 0.031 + 17.0));
  float patchShape = mtNoise(p * 0.62 + 3.0) * 0.62 + mtNoise(p * 2.4 + 11.0) * 0.38;
  float edgeWear = smoothstep(0.03, 0.3, hard) * (1.0 - smoothstep(0.55, 0.95, hard));
  float bare = max(smoothstep(0.64, 0.76, patchShape) * rare, smoothstep(0.55, 0.8, edgeWear) * 0.55) * near;
  float thin = max(smoothstep(0.5, 0.7, patchShape) * rare, 0.6 * edgeWear) * near;
  vec3 soil = soilColour * (0.62 + 0.5 * mtNoise(p * 2.3)) * mix(vec3(1.0), vec3(0.88, 0.86, 0.9), mtNoise(p * 0.5));
  float clods = detail > 0.001 ? (mtNoise(p * 26.0) - 0.5) * detail : 0.0;
  float pebbles = detail > 0.001 ? smoothstep(0.78, 0.9, mtNoise(p * 41.0 + 5.0)) * detail : 0.0;
  soil *= 1.0 + 0.5 * clods;
  soil = mix(soil, vec3(0.42, 0.40, 0.36), pebbles * 0.6);
  vec3 cured = turf * vec3(1.12, 1.03, 0.8);
  vec3 ground = mix(mix(turf, cured, 0.55 * thin), soil, bare);
  mtBare = bare;
  float clumps = mtNoise(p * 7.0) - 0.5;
  mtHeight = mix(mtHeight, (0.004 * clumps * (1.0 - bare) + 0.002 * clods * bare + 0.003 * pebbles) * detail, near);
  mtPool = mix(mtPool, 0.3 * bare + 0.6 * smoothstep(0.62, 0.86, mtNoise(p * 0.33 + 7.0)) * (0.4 + 0.6 * bare), weight);
  mtRough = mix(mtRough, mix(0.92, 0.97, bare), weight);
  mtCavity = mix(mtCavity, 0.25 * bare * (0.5 - clods), near);
  return mix(turf, ground, weight);
}

// Golf turf keeps its own surveyed cuts and colours (fairway, rough, greens, native areas).
float mtGolfTurf(vec2 p) {
  float golf = 0.0;
  #ifndef OUTER
  vec2 iuv = (p - uInner.xy) / uInner.zw;
  if (all(greaterThanEqual(iuv, vec2(0.0))) && all(lessThanEqual(iuv, vec2(1.0)))) {
    // Fairway, green, bunker and fringe keep theirs; the course rough is graded halfway.
    vec3 a = textureLod(tM0, iuv, 0.0).rgb, c = textureLod(tM2, iuv, 0.0).rgb;
    golf = max(max(a.r, a.g), max(a.b, max(c.g, 0.5 * c.r)));
  }
  #endif
  #ifdef GOLF_MATERIALS
  vec2 guv = (p - uGolfMaterials.xy) / uGolfMaterials.zw;
  if (all(greaterThanEqual(guv, vec2(0.0))) && all(lessThanEqual(guv, vec2(1.0)))) {
    vec4 m = textureLod(tGolfMaterials, guv, 0.0);
    golf = max(golf, max(max(m.r, m.g), max(m.b, 0.7 * m.a)));
  }
  #endif
  return smoothstep(0.1, 0.45, golf) * max(golf, 0.5);
}

// Grass colour as the street photos show it. Lawns there are an even, light yellow-green
// (sRGB 112,123,77 on average in the round-three audit); the render came out darker, bluer
// and blotched with olive aerial tints and soil mixes. Every grass-coloured albedo (lawns,
// verges, lots, fields, aerial-tinted land) is mapped onto one hue family with gentle
// natural variation; its brightness pattern is kept but pulled toward the target level.
// Soil, litter, paving, crop fields and golf turf keep their colours.
void matGroundTurf(inout vec3 col, float hard) {
  vec2 p = vWorld.xz;
  // Footprint before any branch: derivatives need uniform control flow.
  vec2 dpx = dFdx(p), dpy = dFdy(p);
  float footprint = sqrt(max(dot(dpx, dpx), dot(dpy, dpy)));
  float mx = max(col.r, max(col.g, col.b)), mn = min(col.r, min(col.g, col.b)), d = mx - mn;
  if (mx < 1e-4 || d < 0.08 * mx) return;
  float hue = mx == col.r ? 60.0 * (col.g - col.b) / d
    : mx == col.g ? 60.0 * (col.b - col.r) / d + 120.0 : 240.0;
  float w = smoothstep(44.0, 58.0, hue) * (1.0 - smoothstep(150.0, 175.0, hue)) * smoothstep(0.12, 0.24, d / mx);
  w *= (1.0 - hard) * (1.0 - mtBare);
  if (w <= 0.0) return;
  w *= 1.0 - mtGolfTurf(p);
  #ifdef GROUND_COVER
  // Crop and ploughed fields keep the terrain's own field colour: rows, soil and stubble.
  w *= 1.0 - 0.85 * smoothstep(0.15, 0.6, textureLod(tCover, (p - uWorld.xy) / uWorld.zw, 0.0).b);
  #endif
  const vec3 luma = vec3(0.2126, 0.7152, 0.0722);
  float l = dot(col, luma);
  float broad = mtNoise(p * 0.043 + 5.0), patchy = mtNoise(p * 0.29 + 9.0);
  vec3 tone = mix(${v3(LAWN.lush)}, ${v3(LAWN.cured)}, smoothstep(0.2, 0.9, 0.62 * broad + 0.38 * patchy));
  tone = mix(tone, ${v3(LAWN.base)}, 0.45);
  float target = dot(tone, luma);
  // The darkest aerial (crowns and their shadows seen from above) keeps its depth.
  w *= smoothstep(0.18, 0.42, l / target);
  float level = pow(clamp(l / target, 0.05, 4.0), ${LAWN.keep.toFixed(2)});
  // Tufts a hand to a stride across, faded before they shimmer.
  float tufts = (mtNoise(p * 2.9 + 1.7) - 0.5) * (1.0 - smoothstep(0.12, 0.45, footprint))
    + 0.7 * (mtNoise(p * 9.3 + 4.2) - 0.5) * (1.0 - smoothstep(0.035, 0.14, footprint));
  vec3 graded = tone * level * (1.0 + ${LAWN.tufts.toFixed(3)} * tufts) * (1.0 + ${LAWN.stripe.toFixed(3)} * mtStripe);
  col = mix(col, graded, w * mix(${LAWN.open.toFixed(2)}, 1.0, mtYard));
}

${MAT_PAVING_GLSL}
// The finish map is a soft metre-wide ramp from lawn to paving: break its edge up into tufts and crumbs.
float matGroundEdge(float cover, float fw) {
  #ifdef MAT_OFF
  return cover;
  #endif
  float hold = (1.0 - smoothstep(0.05, 0.22, fw)) * smoothstep(0.02, 0.30, cover) * (1.0 - smoothstep(0.75, 0.98, cover));
  return cover + hold * (0.62 * matP2.g + 0.32 * matP3.g + 0.22 * matP1.b);
}
// Lots, alleys and hard standing on the ground tiles, with the same stones, stains, cracks and oil as
// the streets. The host reads the paving tile first (matPavingReadGrad).
vec3 matGroundLot(vec3 lot, vec2 p, float fw, float asphalt, float cover, float dist) {
  #ifdef MAT_OFF
  return lot;
  #endif
  float near = 1.0 - smoothstep(60.0, 130.0, dist);
  mtRough = mix(0.84, 0.88, asphalt);
  mtF0 = 0.03;
  mtPool = 0.27 + 0.95 * matP4.g + 0.8 * matP3.g;
  if (near <= 0.0) return lot;
  float age = clamp(0.58 + 1.3 * matP4.g, 0.0, 1.0), stones = 0.0, sand = 0.0, open, seal;
  vec3 tar = vec3(0.176, 0.163, 0.148) * mix(0.86, 1.18, age) * matAsphalt(age, stones);
  // Panels of slightly different pours between sawn joints (the grid of lotSurface).
  vec2 panel = mat2(0.9996, -0.028, 0.028, 0.9996) * p / vec2(5.1, 5.8);
  vec2 toJoint = abs(fract(panel + 0.5) - 0.5) * vec2(5.1, 5.8);
  float joint = max(matBand(toJoint.x + 0.006 * matP2.g, 0.0065, fw), matBand(toJoint.y + 0.006 * matP2.g, 0.0065, fw));
  vec3 cement = vec3(0.392, 0.372, 0.334) * matConcrete(0.35 + 0.5 * age, sand) * (0.93 + 0.13 * matHash(floor(panel) + 3.0));
  cement = mix(cement, mix(vec3(0.115, 0.099, 0.077), vec3(0.140, 0.160, 0.060), smoothstep(0.08, 0.18, matP3.g)), 0.8 * joint);
  matBlockCracks(age * mix(0.55, 1.0, asphalt), fw, open, seal);
  #ifndef MAT_LITE
  open = max(open, 0.8 * asphalt * matFatigue(smoothstep(0.42, 0.85, 1.5 * matP3.g + 1.0 * matP4.g + 0.5 * age), fw));
  #endif
  vec3 ground = mix(cement, tar, asphalt);
  // Old utility cuts and overlays: whole areas a shade darker or paler.
  ground *= 1.0 + 0.16 * asphalt * (step(0.0, matP4.a) - 0.5);
  ground = mix(ground, vec3(0.070, 0.065, 0.060) * (1.0 + 0.8 * matP1.r), 0.8 * seal * asphalt);
  ground *= 1.0 - 0.66 * max(open, seal * (1.0 - asphalt));
  // Oil drips: small, faint, and none where the cover map sees vegetation (a grass bank the
  // finish map reads as paved, as north of MO 190 at photo 3971, gets no stains).
  float oil = smoothstep(0.20, 0.38, matP3.g + 0.45 * matP2.g + 0.3 * matP4.g);
  #ifdef GROUND_COVER
  vec3 green = textureLod(tCover, (p - uWorld.xy) / uWorld.zw, 0.0).rgb;
  oil *= 1.0 - smoothstep(0.2, 0.55, max(max(green.r, green.g), green.b));
  #endif
  ground *= mix(vec3(1.0), vec3(0.60, 0.58, 0.55), oil * 0.6);
  mtHeight = (mix(sand - 0.004 * joint, stones, asphalt) + 0.0012 * seal * asphalt - 0.005 * open) * near;
  mtCavity = 0.5 * max(open, 0.6 * joint * (1.0 - asphalt)) * near;
  mtRough -= 0.22 * seal * asphalt + 0.2 * oil;
  mtPool += 0.2 * open + 0.2 * joint * (1.0 - asphalt);
  // Grit and washed-in soil along the ragged edge.
  float rim = 1.0 - smoothstep(0.50, 0.80, cover + 0.3 * matP2.b);
  ground = mix(ground, mix(vec3(0.158, 0.132, 0.096), vec3(0.262, 0.232, 0.190), step(0.02, matP1.b)) * (1.0 + 0.9 * matP1.b), 0.75 * rim);
  return mix(lot, ground, near);
}

// Rain: soak and puddles on hard ground and bare soil, darker grass elsewhere.
// The grass grade runs first, on the final albedo of every ground layer (including the
// surveyed mown lawns, which are drawn after matGroundLawn).
void matGroundWet(inout vec3 col, float hard, float dist) {
  matGroundTurf(col, hard);
  #ifdef MAT_OFF
  return;
  #endif
  if (uWetness <= 0.001) return;
  float porosity = mix(0.22, 0.45, hard);
  mtPuddle = matWetness(col, mtRough, mtF0, porosity, mtPool, dist);
}

// Bumped normal and the ratio it puts on direct sun. Uniform control flow.
vec3 matGroundNormal(vec3 N, float dist) {
  #ifdef MAT_OFF
  return N;
  #endif
  vec3 Nb = matBump(N, vWorld, mtHeight * (1.0 - smoothstep(40.0, 90.0, dist)));
  return matWaterNormal(normalize(mix(Nb, N, mtPuddle)), vWorld.xz, mtPuddle, dist);
}
float matGroundRelief(vec3 N, vec3 Nb) {
  return clamp(dot(Nb, uSunDir) / max(dot(N, uSunDir), 0.12), 0.0, 2.0);
}

vec3 matGroundSheen(vec3 col, vec3 N, vec3 sunLight, float dist, float open) {
  #ifdef MAT_OFF
  return col;
  #endif
  vec3 V = normalize(cameraPosition - vWorld);
  col *= 1.0 - 0.5 * mtCavity;
  col += sunLight * matFresnel(mtF0, max(dot(N, V), 0.0)) * matGGX(N, V, uSunDir, mtRough);
  return matReflect(col, vWorld, N, V, mtRough, mtF0, mtPuddle, dist, mix(0.45, 1.0, open));
}
`;
