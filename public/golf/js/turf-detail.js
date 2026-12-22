// Golf finish strengths, kept small so measured outlines and lies read as before.
// sheen: stripe contrast added by viewing along the cut; collar/step: darker longer
// cuts around greens and fairway edges; lip: shaded turf face and damp sand at bunkers.
export const TURF_FINISH = Object.freeze({
  sheen: 0.055,
  collar: [0.90, 0.955, 0.90],
  step: [0.93, 0.965, 0.935],
  lipTurf: [0.84, 0.885, 0.83],
  lipSand: [0.92, 0.91, 0.89],
});

const v3 = c => `vec3(${c.map(n => n.toFixed(3)).join(', ')})`;

// Only arithmetic, no extra texture reads: these run in the high-quality ground path.
const TURF_FINISH_GLSL = /* glsl */ `
// Mown blades lean with the mower, so stripes are strongest looking along the cut
// at a grazing angle and nearly vanish from overhead. stripe is a grassBands value.
float mowSheen(vec2 bands, vec3 toEye, float stripe) {
  vec2 run = bands.yx * vec2(-1.0, 1.0);
  float level = dot(toEye.xz, toEye.xz) * max(dot(run, run), 1e-6);
  float along = level > 1e-6 ? abs(dot(toEye.xz, run)) * inversesqrt(level) : 0.0;
  float grazing = 1.0 - abs(toEye.y) * inversesqrt(max(dot(toEye, toEye), 1e-6));
  return 1.0 + ${TURF_FINISH.sheen.toFixed(3)} * clamp(stripe, -1.0, 1.0)
    * (0.30 + 0.70 * along) * (0.30 + 0.70 * grazing * grazing);
}

// Band inside the filtered transition of a coverage mask (0 outside, 0 fully inside).
float maskBand(float coverage, float lo, float mid, float hi) {
  return smoothstep(lo, mid, coverage) * (1.0 - smoothstep(mid, hi, coverage));
}

// Collar around the bent putting surface and the step cut where fairway meets rough.
vec3 collarTone(float band) { return mix(vec3(1.0), ${v3(TURF_FINISH.collar)}, band); }
vec3 stepCutTone(float band) { return mix(vec3(1.0), ${v3(TURF_FINISH.step)}, band); }

// Grass overhang shades the face outside the sand; the sand just inside stays damper.
vec3 bunkerLipTurf(float sandMask) { return mix(vec3(1.0), ${v3(TURF_FINISH.lipTurf)}, maskBand(sandMask, 0.03, 0.22, 0.50)); }
vec3 bunkerLipSand(float sandMask) { return mix(${v3(TURF_FINISH.lipSand)}, vec3(1.0), smoothstep(0.50, 0.92, sandMask)); }
`;

// Fine turf and bunker grain share one texture unit. Both atlas regions have 32px of
// wrapped padding, so filtering at the join reads the edges of the same material.
export const TURF_DETAIL_GLSL = TURF_FINISH_GLSL + /* glsl */ `
#ifdef GROUND_MATERIALS
#ifndef MT_TURF_ATLAS
uniform sampler2D tLawn;
#endif

vec3 detailTile(vec2 uv, vec2 dx, vec2 dy, vec2 origin, float size) {
  vec2 dims = vec2(768.0, 448.0);
  float footprint = size * max(length(dx), length(dy));
  float visible = 1.0 - smoothstep(22.0, 51.0, footprint);
  if (visible <= 0.0) return vec3(0.0);
  vec2 scale = vec2(size) / dims;
  return visible * (textureGrad(tLawn, origin / dims + fract(uv) * scale, dx * scale, dy * scale).rgb - 0.5);
}

vec3 sandGrain(vec2 p, vec2 dx, vec2 dy) {
  return detailTile(p * 1.58, dx * 1.58, dy * 1.58, vec2(480.0, 32.0), 256.0);
}

vec2 turfDetail(vec2 p, vec2 dx, vec2 dy, float tileVariation, float distanceToEye, float cloud) {
  float footprint = max(length(dx), length(dy));
  #ifdef MT_TURF_ATLAS
  mtTuftLod = max(0.0, 0.25 * log2(max(dot(dx, dx) * dot(dy, dy), 1e-12)) + 6.02);
  #endif
  float visible = (1.0 - smoothstep(42.0, 150.0, distanceToEye))
    * (1.0 - smoothstep(0.115, 0.48, footprint));
  if (visible <= 0.0) return vec2(1.0);

  // The second scale and rotation break repetitions without a UV discontinuity.
  mat2 turn = mat2(0.7648, -0.6442, 0.6442, 0.7648);
  vec2 origin = vec2(32.0);
  vec2 shift = vec2(.42, -.24) * (tileVariation - .5);
  vec3 broad = detailTile((p + shift) / 1.55, dx / 1.55, dy / 1.55, origin, 384.0);
  vec3 fine = detailTile(turn * p / 0.53 + vec2(0.23, 0.61),
    turn * dx / 0.53, turn * dy / 0.53, origin, 384.0);
  #ifdef MT_TURF_ATLAS
  // The lawns (mat-ground.js) use the same two reads at their full contrast.
  float fades = 1.0 - smoothstep(42.0, 150.0, distanceToEye);
  mtBroad = broad * fades;
  mtFine = fine.r * fades;
  #endif
  float variation = mix(0.25, 0.52, tileVariation);
  float relief = broad.b * mix(0.37, 0.12, cloud);
  float lawn = 1.23 * mix(broad.r, fine.r, variation) + relief;
  float mown = 1.13 * mix(fine.g, broad.g, 0.29);
  return vec2(1.0) + visible * vec2(lawn, mown);
}
#endif

vec3 tintTurf(vec3 color, float condition, float strength) {
  // Dry leaf tips, darker dense turf, and gentle changes in colour across the slope.
  vec3 dry = vec3(1.13, 0.97, 0.72);
  vec3 lush = vec3(0.87, 1.015, 1.052);
  return color * mix(vec3(1.0), mix(dry, lush, smoothstep(0.12, 0.86, condition)), strength);
}
`;
