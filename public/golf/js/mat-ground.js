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
import { LOT_ASPHALT, PAVING, paveVec } from './paving-colours.js';
import { LAWN, LAWN_TONE_GLSL } from './lawn-ground.js';
export { LAWN };
const v3 = c => `vec3(${c.map(n => n.toFixed(3)).join(', ')})`;

export const MAT_GROUND_GLSL = /* glsl */ `
float mtHeight = 0.0, mtRough = 0.95, mtF0 = 0.02, mtPuddle = 0.0, mtPool = 0.0, mtCavity = 0.0;
// Left by matGroundLawn for the grass grade: yard weight, bare soil and mowing-stripe sheen.
float mtYard = 0.0, mtBare = 0.0, mtStripe = 0.0;
// The patch fields of lawn-ground.js at this spot, read once by whichever function needs them.
vec3 mtWide = vec3(0.5), mtClose = vec3(0.5);
bool mtPatched = false;
#ifdef GROUND_MATERIALS
// Tells turf-detail.js that the atlas is declared, and to leave its two reads here (centred
// on zero: blades at 1.55 m and 0.53 m a tile, and fallen bits) for the lawn below.
#define MT_TURF_ATLAS 1
uniform sampler2D tLawn;
vec3 mtBroad = vec3(0.0);
float mtFine = 0.0, mtTuftLod = 9.0;
#endif
// Tufts: the same grass at four times the size, centred on zero.
vec3 mtTufts = vec3(0.0);

float mtNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(matHash(i), matHash(i + vec2(1.0, 0.0)), f.x),
             mix(matHash(i + vec2(0.0, 1.0)), matHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
${LAWN_TONE_GLSL}
void mtPatches(vec2 p) {
  if (mtPatched) return;
  mtPatched = true;
  mtWide = mtWideField(p);
  mtClose = mtCloseField(p);
  #ifdef MT_TURF_ATLAS
  // Pushed about by the wide field, so no two tiles line up, and read at the mip of the
  // pixel's mean width. The tufts also fray the edges of every patch.
  vec2 q = vec2(0.616 * p.x + 0.788 * p.y, 0.616 * p.y - 0.788 * p.x) / 5.9 + 0.32 * mtWide.rg;
  mtTufts = (textureLod(tLawn, (fract(q) * 384.0 + 32.0) / vec2(768.0, 448.0), mtTuftLod).rgb - 0.5)
    * (1.0 - smoothstep(3.6, 5.2, mtTuftLod));
  #endif
  mtClose = mtClose + 0.42 * mtTufts;
}
// How dry this yard is (lawn-profiles.js): both bytes of the yard profile carry it, each where
// the other is busy with the edge of the grounds or the foot of a wall. Three levels, with
// the property line drawn crisp but a little uneven, as two mowers leave it.
float mtLot() {
  return mtLotLevel(min(vYard.y * 5.0, (1.0 - vYard.x) * 3.3333) + 0.10 * (mtClose.b - 0.5));
}

// Lawns, as the Street View photos show them: mown turf with stripes from the mower, thin
// and bare where big trees shade it and along the paving, and now and then in the open.
vec3 matGroundLawn(vec3 turf, vec2 p, float footprint, float dist, float hard, vec3 soilColour, float weight) {
  mtYard = weight;
  #ifdef MAT_OFF
  return turf;
  #endif
  float near = (1.0 - smoothstep(25.0, 70.0, dist)) * weight;
  mtPatches(p);
  // Alternate passes lean their blades opposite ways along the cut: a pass leaning away
  // from the eye (or the sun) shows the lit blade sides, one leaning toward it the darker
  // bases. A yard is mown one way; the next one often the other.
  float stripeFade = (1.0 - smoothstep(0.2, 0.75, footprint)) * (1.0 - smoothstep(50.0, 90.0, dist));
  if (stripeFade > 0.0) {
    float pick = step(0.5, fract(matHash(floor(p / 52.0) + 41.0) + 0.5 * step(0.25, mtLot())));
    vec2 eye = normalize(cameraPosition.xz - p + 1e-4);
    float grazing = 1.0 - abs(cameraPosition.y - vWorld.y) * inversesqrt(dot(cameraPosition - vWorld, cameraPosition - vWorld) + 1e-4);
    float sharp = clamp(0.8 / max(footprint * 3.3069, 1e-3), 1.0, 4.0);
    // No mower keeps a straight line: passes wander and fade in and out.
    float wander = 0.9 * mtWide.b;
    float alongX = clamp(sin((p.y + 0.03 * p.x + wander) * 3.3069) * sharp, -1.0, 1.0) * (eye.x + 0.6 * uSunDir.x);
    float alongZ = clamp(sin((p.x - 0.03 * p.y + wander) * 3.3069) * sharp, -1.0, 1.0) * (eye.y + 0.6 * uSunDir.z);
    mtStripe = clamp(mix(alongX, alongZ, pick), -1.0, 1.0) * (0.45 + 0.55 * grazing) * (0.35 + 0.9 * mtWide.g) * stripeFade * weight;
  }
  if (near <= 0.0) return turf;
  float crown = 0.0;
  #ifdef GROUND_COVER
  crown = smoothstep(0.25, 0.8, textureLod(tCover, (p - uWorld.xy) / uWorld.zw, 0.0).g);
  #endif
  float edgeWear = smoothstep(0.03, 0.3, hard) * (1.0 - smoothstep(0.55, 0.95, hard));
  // Bare soil is rare in the open and small; under crowns it takes more of the lawn.
  float shape = 0.45 * mtWide.b + 0.40 * mtClose.b + 0.15 * mtClose.r + 0.12 * crown - 0.035;
  #ifdef MT_TURF_ATLAS
  shape += 0.13 * mtTufts.r - 0.12 * mtBroad.r - 0.05 * mtFine;  // single tufts hold out in the bare spots
  #endif
  float bare = max(0.8 * smoothstep(0.755, 0.845, shape), smoothstep(0.55, 0.8, edgeWear) * 0.55) * near;
  float worn = max(smoothstep(0.66, 0.78, shape), 0.6 * edgeWear) * near;
  vec3 soil = soilColour * (0.72 + 0.5 * mtClose.g);
  float clods = 0.0;
  #ifdef MT_TURF_ATLAS
  clods = mtBroad.g;
  #endif
  soil = mix(soil * (1.0 + 0.9 * clods), vec3(0.42, 0.40, 0.36), 0.5 * smoothstep(0.33, 0.45, clods));
  soil = mix(soil, ${v3(LAWN.straw)}, 0.3);  // dry clippings and dead stems lie on it
  mtBare = bare;
  mtHeight = mix(mtHeight, 0.004 * clods * bare, near);
  mtPool = mix(mtPool, 0.3 * bare + 0.6 * smoothstep(0.62, 0.86, mtWide.r) * (0.4 + 0.6 * bare), weight);
  mtRough = mix(mtRough, mix(0.92, 0.97, bare), weight);
  mtCavity = mix(mtCavity, 0.25 * bare * (0.5 - clods), near);
  return mix(turf, mix(mix(turf, soil * 1.1, 0.45 * worn), soil, bare), weight);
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

// Grass colour as the street photos show it (lawn-ground.js). Every grass-coloured albedo
// (lawns, verges, lots, fields, aerial-tinted land) is mapped onto one hue family; far away
// its brightness pattern is kept but pulled toward the target level, and nearer the lawn has
// its own: blades from the turf atlas, tufts, and patches of clover, straw and thin turf.
// Soil, litter, paving, crop fields and golf turf keep their colours.
void matGroundTurf(inout vec3 col, float hard) {
  vec2 p = vWorld.xz;
  // Footprint before any branch: derivatives need uniform control flow.
  vec2 dpx = dFdx(p), dpy = dFdy(p);
  float sx = dot(dpx, dpx), sy = dot(dpy, dpy);
  float footprint = sqrt(max(sx, sy));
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
  mtPatches(p);
  float clover, thin;
  vec3 tone = mtLawnTone(mtWide, mtClose, mtLot(), clover, thin);
  const float target = ${(0.2126 * LAWN.base[0] + 0.7152 * LAWN.base[1] + 0.0722 * LAWN.base[2]).toFixed(4)};
  // The darkest aerial (crowns and their shadows seen from above) keeps its depth.
  w *= smoothstep(0.18, 0.42, l / target);
  float away = smoothstep(0.03, 0.5, footprint);
  float level = pow(clamp(l / target, 0.05, 4.0), mix(${LAWN.near.toFixed(2)}, ${LAWN.keep.toFixed(2)}, away));
  float lawn = 0.0;
  #ifdef MT_TURF_ATLAS
  lawn = ${LAWN.tufts.toFixed(2)} * (mtTufts.r + 0.6 * mtTufts.g);
  float blade = 0.62 * mtBroad.r + 0.38 * mtFine;
  lawn += ${LAWN.blades.toFixed(2)} * blade * (1.0 - 0.35 * clover);
  // Dry stems and leaves lying in the grass, more of them where it is thin.
  float stems = smoothstep(0.16, 0.42, mtBroad.b + 0.10 * mtTufts.b) * (0.22 + 0.6 * thin);
  tone = mix(tone, ${v3(LAWN.straw)}, stems);
  if (clover > 0.0 && footprint < 0.035) {
    // White clover heads, a centimetre or two across, in loose clusters.
    vec2 g = floor(p * 8.3), o = p * 8.3 - g - 0.5;
    float r = matHash(g), size = 0.045 + 0.05 * fract(r * 31.0);
    o += 0.7 * (vec2(r, fract(r * 57.0)) - 0.5);
    float head = 1.0 - smoothstep(size, size + 0.03 + 4.0 * footprint, length(o));
    tone = mix(tone, vec3(0.50, 0.50, 0.42), 0.85 * head * clover * step(fract(r * 13.0), 0.8 * mtClose.b)
      * (1.0 - smoothstep(0.012, 0.035, footprint)));
  }
  #else
  lawn = 0.3 * (vnoise(p * 9.3) - 0.5) * (1.0 - smoothstep(0.035, 0.14, footprint));
  #endif
  // Between the blades it is dark and green; their tips are pale and yellow.
  vec3 graded = tone * max(0.12, 1.0 + lawn) * mix(vec3(1.0), vec3(1.10, 1.0, 0.86), clamp(1.6 * lawn, -1.0, 1.0));
  graded *= level * (1.0 + ${LAWN.stripe.toFixed(3)} * mtStripe);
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
  vec3 tar = ${paveVec(LOT_ASPHALT)} * mix(0.86, 1.18, age) * matAsphalt(age, stones);
  // Panels of slightly different pours between sawn joints (the grid of lotSurface).
  vec2 panel = mat2(0.9996, -0.028, 0.028, 0.9996) * p / vec2(5.1, 5.8);
  vec2 toJoint = abs(fract(panel + 0.5) - 0.5) * vec2(5.1, 5.8);
  float joint = max(matBand(toJoint.x + 0.006 * matP2.g, 0.0065, fw), matBand(toJoint.y + 0.006 * matP2.g, 0.0065, fw));
  vec3 cement = ${paveVec(PAVING.concrete)} * matConcrete(0.35 + 0.5 * age, sand) * (0.93 + 0.13 * matHash(floor(panel) + 3.0));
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
  // A car's drips are a hand to a metre wide; no lot in the photos has larger ones (4040, 3620, 5627, 1810).
  float oil = smoothstep(0.24, 0.36, matP2.g + 0.35 * matP1.g) * smoothstep(0.02, 0.16, matP3.g + 0.4 * matP4.g);
  #ifdef GROUND_COVER
  vec3 green = textureLod(tCover, (p - uWorld.xy) / uWorld.zw, 0.0).rgb;
  oil *= 1.0 - smoothstep(0.2, 0.55, max(max(green.r, green.g), green.b));
  #endif
  ground *= mix(vec3(1.0), vec3(0.60, 0.58, 0.55), oil * 0.45);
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
  // Water sinks in between the blades: a lawn darkens and gleams a little, it carries no film that mirrors the houses.
  float grass = (1.0 - hard) * (1.0 - mtBare), matt = 0.62;
  mtPuddle = matWetness(col, mtRough, mtF0, porosity, mtPool * (1.0 - 0.6 * grass), dist);
  mtRough = mix(mtRough, max(mtRough, matt), grass * (1.0 - mtPuddle));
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
