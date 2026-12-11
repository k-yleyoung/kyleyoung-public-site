// Two filtered, differently scaled samples of a packed RGB material.
// R is lawn leaf contrast, G is close-cut leaf contrast, B is lawn relief, all centred at 0.5.
export const TURF_DETAIL_GLSL = /* glsl */ `
#ifdef GROUND_MATERIALS
uniform sampler2D tLawn;

vec2 turfDetail(vec2 p, vec2 dx, vec2 dy, float tileVariation, float distanceToEye, float cloud) {
  float footprint = max(length(dx), length(dy));
  float visible = (1.0 - smoothstep(42.0, 150.0, distanceToEye))
    * (1.0 - smoothstep(0.115, 0.48, footprint));
  if (visible <= 0.0) return vec2(1.0);

  // The second scale and rotation break repetitions without a UV discontinuity.
  mat2 turn = mat2(0.7648, -0.6442, 0.6442, 0.7648);
  vec3 broad = textureGrad(tLawn, p / 1.55, dx / 1.55, dy / 1.55).rgb - 0.5;
  vec3 fine = textureGrad(tLawn, turn * p / 0.53 + vec2(0.23, 0.61),
    turn * dx / 0.53, turn * dy / 0.53).rgb - 0.5;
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
