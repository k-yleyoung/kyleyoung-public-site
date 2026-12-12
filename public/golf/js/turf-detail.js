// Fine turf and bunker grain share one texture unit. Both atlas regions have 32px of
// wrapped padding, so filtering at the join reads the edges of the same material.
export const TURF_DETAIL_GLSL = /* glsl */ `
#ifdef GROUND_MATERIALS
uniform sampler2D tLawn;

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
