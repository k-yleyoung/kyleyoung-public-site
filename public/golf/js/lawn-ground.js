// What a Chillicothe lawn is made of, shared by the ground shader (mat-ground.js) and the
// blades standing on it (grass.js), so the two always show the same patch in the same colour.
//
// Everything is measured from the June 2026 street photos (18 front yards, stats in
// local/next/lawns): grass averages sRGB 153,165,93 with a hue spread of 8 degrees, and its
// brightness varies by about 16 % between blades, 9 % between tufts and 7 to 8 % between
// patches a stride to a few metres across. Yards differ: well kept ones are greener, others
// dry to tan (photos 4826, 4657), and clover grows in darker patches with white heads (4710).
//
// Grass albedo (linear). base: the average mown lawn; lush and cured: the ends of its natural
// variation; dry, clover, straw: what grows in poor yards, in the damp and in thin spots.
// keep: how much of the incoming brightness pattern (aerial, relief) survives far away, near:
// the same underfoot, where the lawn has its own pattern; blades, tufts: contrast of those;
// stripe: mowing-stripe sheen; open: grade strength away from the yards.
export const LAWN = Object.freeze({
  base: [0.246, 0.287, 0.067],
  lush: [0.196, 0.284, 0.060],
  cured: [0.274, 0.288, 0.071],
  dry: [0.318, 0.278, 0.102],
  clover: [0.150, 0.232, 0.058],
  straw: [0.400, 0.330, 0.170],
  keep: 0.7,
  near: 0.2,
  blades: 1.45,
  tufts: 0.65,
  stripe: 0.12,
  open: 0.85,
});
const v3 = c => `vec3(${c.map(n => n.toFixed(3)).join(', ')})`;

/** Size (m) of one cell of the wide and the close patch fields. */
export const LAWN_FIELDS = Object.freeze({ wide: 5.3, close: 0.83 });

// Host contract: NOISE_GLSL first; define MT_TURF_ATLAS and declare tLawn where the turf
// atlas is bound. Every symbol starts with `mt`.
export const LAWN_TONE_GLSL = /* glsl */ `
// Three unrelated smooth random fields (0..1) from one read. The turf atlas holds a different
// grass pattern in each channel, so its texels make a good lattice; bending the coordinate
// turns the bilinear filter into the usual smooth interpolation. Repeats after 384 cells.
vec3 mtField(vec2 p) {
  #ifdef MT_TURF_ATLAS
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return textureLod(tLawn, (mod(i, 384.0) + 32.5 + f) / vec2(768.0, 448.0), 0.0).rgb;
  #else
  float n = vnoise(p);
  return vec3(n, vnoise(p + 31.7), fract(n * 7.0) * 0.5 + 0.25);
  #endif
}
vec3 mtWideField(vec2 p) { return mtField(p * ${(1 / LAWN_FIELDS.wide).toFixed(4)} + 11.3); }
vec3 mtCloseField(vec2 p) { return mtField(vec2(0.891 * p.x - 0.454 * p.y, 0.454 * p.x + 0.891 * p.y) * ${(1 / LAWN_FIELDS.close).toFixed(4)}); }

// Three kinds of yard (0 green, 0.5 mixed, 1 dry) from the sliding dryness of lawn-profiles.js.
float mtLotLevel(float t) { return 0.5 * smoothstep(0.18, 0.32, t) + 0.5 * smoothstep(0.68, 0.82, t); }

// Colour of the turf at one spot. lot: 0 a green yard, 0.5 mixed, 1 dry. Returns the clover
// share and how thin the grass stands as well.
vec3 mtLawnTone(vec3 wide, vec3 close, float lot, out float clover, out float thin) {
  float condition = 0.56 + 0.85 * (wide.r - 0.5) + 0.60 * (close.r - 0.5) - 0.20 * lot;
  vec3 tone = mix(${v3(LAWN.cured)}, ${v3(LAWN.lush)}, smoothstep(0.12, 0.88, condition));
  tone = mix(tone, ${v3(LAWN.dry)}, lot * (0.10 + 0.12 * lot + 0.45 * lot * smoothstep(0.3, 0.7, 0.6 * wide.b + 0.4 * close.b)));
  clover = smoothstep(0.60, 0.78, 0.50 * wide.g + 0.50 * close.g);
  thin = smoothstep(0.54, 0.76, 0.45 * wide.b + 0.55 * close.b + 0.10 * lot);
  tone = mix(tone, ${v3(LAWN.clover)}, 0.62 * clover);
  tone = mix(tone, ${v3(LAWN.straw)}, thin * (0.20 + 0.30 * lot) * (1.0 - clover));
  return tone * (1.0 + 0.36 * (close.r - 0.5) + 0.26 * (wide.g - 0.5));
}
`;
