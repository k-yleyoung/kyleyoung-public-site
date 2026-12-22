// The colour of open land seen in the aerial photos.
// The photos come from flights that don't match: a hazy, bluish one of August (most of the
// county) and a leaf-off one of early spring (downtown and the land south of it), where grass
// is olive and the woods are bare. Used raw, fields are grey-blue on one side of a survey line
// and tan on the other. landColour takes the haze off, gives both flights the same summer
// greens, and leaves roofs, roads, gravel and bare soil in their own colours. It is arithmetic
// on a colour already read: no texture, no uniform.
// Every ground layer uses it: the streamed tiles, the scenic land round them, the land beyond
// the border (terrain.js) and the ends of the roads (roads.js, through SCENIC_GLSL).

/** Linear albedo of summer land from its darkest (woods) to its brightest (dry pasture). */
export const LAND = Object.freeze({
  woods: [0.050, 0.078, 0.030],
  grass: [0.205, 0.246, 0.076],
  // Light scattered in by the August haze, and the contrast it took away.
  haze: [0.060, 0.071, 0.088],
  gain: [1.62, 1.60, 1.42],
});
const v3 = c => `vec3(${c.map(n => n.toFixed(3)).join(', ')})`;

export const LAND_GRADE_GLSL = /* glsl */ `
vec3 landColour(vec3 c) {
  float mx = max(max(c.r, c.g), c.b), lum = dot(c, vec3(0.28, 0.57, 0.15));
  float warm = (c.r - c.b) / max(mx, 0.001), ruddy = c.r / max(c.g, 0.001);
  // Not a roof, a road or gravel. Grey metal roofs are colder than any grass as bright.
  float cold = 1.0 - smoothstep(-0.06, 0.0, warm);
  float plain = 1.0 - smoothstep(0.30 - 0.09 * cold, 0.46 - 0.19 * cold, lum);
  // Bluish land and brown soil of the hazy flight; neutral paving stays as it is.
  float hazy = max(1.0 - smoothstep(-0.06, 0.03, warm),
    smoothstep(1.02, 1.09, ruddy) * (1.0 - smoothstep(0.20, 0.32, warm)));
  // Bare soil under that haze is as neutral as paving, but half as bright.
  hazy = max(hazy, (1.0 - smoothstep(0.17, 0.23, lum)) * (1.0 - smoothstep(0.10, 0.16, warm)));
  vec3 clear = max(c - ${v3(LAND.haze)}, 0.0) * ${v3(LAND.gain)};
  vec3 col = mix(c, clear, hazy * plain);
  // Leaves and grass of the hazy flight: greener than they are red, if only by a little.
  float green = smoothstep(1.0, 1.06, 1.0 / max(ruddy, 0.001)) * plain;
  vec3 summer = mix(${v3(LAND.woods)}, ${v3(LAND.grass)}, clamp((lum - 0.112) / 0.073, 0.0, 1.35));
  col = mix(col, mix(clear, summer, 0.8), green);
  // Olive grass and bare brown crowns of the spring flight; bare crowns are redder.
  float dormant = smoothstep(0.14, 0.27, warm) * plain
    * (1.0 - smoothstep(1.10, 1.22, ruddy - 0.42 * (1.0 - smoothstep(0.10, 0.26, lum))));
  summer = mix(${v3(LAND.woods)}, ${v3(LAND.grass)}, clamp((lum - 0.10) / 0.15, 0.0, 1.3));
  // Pale paving burns out in the photos: a road that goes on in one keeps the tone of the drawn streets.
  float burnt = max(lum - 0.30, 0.0) * (1.0 - smoothstep(0.16, 0.30, warm));
  return mix(col, summer, dormant) * (1.0 - 0.64 * burnt / max(lum, 0.001));
}
`;
