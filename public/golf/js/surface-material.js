// Packed scans are linear data: asphalt, exposed-aggregate concrete and gravel.
export const PAVING_GLSL = /* glsl */ `
vec3 pavingDetail(sampler2D grain, vec2 p) {
  return texture2D(grain, p * 0.48).rgb - 0.5;
}
vec3 lotSurface(float finish, vec3 grit, float variation, vec2 p) {
  float concrete = smoothstep(0.17, 0.92, finish);
  vec3 asphalt = vec3(0.095, 0.105, 0.115) * (1.0 + 0.54 * grit.r);
  vec3 cement = vec3(0.35, 0.342, 0.314) * (1.0 + 0.33 * grit.g);
  // Survey-grey concrete lots have sawn panel joints. Filter the physical groove at shallow angles.
  vec2 panel = mat2(0.9996, -0.028, 0.028, 0.9996) * p / vec2(5.1, 5.8);
  vec2 footprint = max(fwidth(panel), vec2(0.0001));
  vec2 edge = abs(fract(panel + 0.5) - 0.5);
  vec2 groove = (1.0 - smoothstep(vec2(0.0), footprint + 0.0027, edge)) * min(vec2(1.0), 0.0038 / footprint);
  cement *= 1.0 - max(groove.x, groove.y) * 0.37 * smoothstep(0.58, 0.92, finish);
  return mix(asphalt, cement, concrete) * (0.92 + 0.16 * variation);
}
`;
