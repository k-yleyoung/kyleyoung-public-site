// Ground surface finishes for the terrain shader (terrain.js FRAG): worn and bare soil in
// lawns, cracked and stained lots, a micro height field for bump lighting, rain soaking with
// puddles in low spots, and a specular/sky term after lighting. Grass blades and plants
// belong to the vegetation layer; this is only the surface underneath them.
//
// Host contract: include after NOISE_GLSL, PAVING_GLSL, WET_PAVEMENT_GLSL (it declares
// uWetness, uCloud, uZenith, uHorizon), MAT_PBR_GLSL, the environment hook and MAT_WET_GLSL.
// Every symbol here starts with `mt` or `matGround`.
export const MAT_GROUND_GLSL = /* glsl */ `
float mtHeight = 0.0, mtRough = 0.95, mtF0 = 0.02, mtPuddle = 0.0, mtPool = 0.0, mtCavity = 0.0;

float mtNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(matHash(i), matHash(i + vec2(1.0, 0.0)), f.x),
             mix(matHash(i + vec2(0.0, 1.0)), matHash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// Lawns: thin and bare patches of compacted soil, worn strips where turf meets paving,
// pebbles and clods in the soil, and clump relief in the turf itself.
vec3 matGroundLawn(vec3 turf, vec2 p, float footprint, float dist, float hard, vec3 soilColour, float weight) {
  #ifdef MAT_OFF
  return turf;
  #endif
  float near = (1.0 - smoothstep(25.0, 70.0, dist)) * weight;
  if (near <= 0.0) return turf;
  float detail = 1.0 - smoothstep(0.01, 0.05, footprint);
  float patchShape = mtNoise(p * 0.21 + 3.0) * 0.55 + mtNoise(p * 0.9 + 11.0) * 0.3 + mtNoise(p * 3.7) * 0.15;
  float edgeWear = smoothstep(0.03, 0.3, hard) * (1.0 - smoothstep(0.55, 0.95, hard));
  float bare = smoothstep(0.63, 0.77, patchShape + 0.35 * edgeWear) * near;
  float thin = smoothstep(0.48, 0.7, patchShape + 0.25 * edgeWear) * near;
  vec3 soil = soilColour * (0.62 + 0.5 * mtNoise(p * 2.3)) * mix(vec3(1.0), vec3(0.88, 0.86, 0.9), mtNoise(p * 0.5));
  float clods = detail > 0.001 ? (mtNoise(p * 26.0) - 0.5) * detail : 0.0;
  float pebbles = detail > 0.001 ? smoothstep(0.78, 0.9, mtNoise(p * 41.0 + 5.0)) * detail : 0.0;
  soil *= 1.0 + 0.5 * clods;
  soil = mix(soil, vec3(0.42, 0.40, 0.36), pebbles * 0.6);
  vec3 sparse = mix(turf, soil, 0.45) * vec3(1.06, 1.0, 0.86);
  vec3 ground = mix(mix(turf, sparse, thin), soil, bare);
  float clumps = mtNoise(p * 7.0) - 0.5;
  mtHeight = mix(mtHeight, (0.004 * clumps * (1.0 - bare) + 0.002 * clods * bare + 0.003 * pebbles) * detail, near);
  mtPool = mix(mtPool, 0.3 * bare + 0.6 * smoothstep(0.62, 0.86, mtNoise(p * 0.33 + 7.0)) * (0.4 + 0.6 * bare), weight);
  mtRough = mix(mtRough, mix(0.92, 0.97, bare), weight);
  mtCavity = mix(mtCavity, 0.25 * bare * (0.5 - clods), near);
  return mix(turf, ground, weight);
}

// Lots and hard standing seen from the street: block and joint cracks, oil, patches.
vec3 matGroundLot(vec3 lot, vec2 p, float fw, float asphalt, float dist) {
  #ifdef MAT_OFF
  return lot;
  #endif
  float near = 1.0 - smoothstep(40.0, 120.0, dist);
  mtRough = mix(0.82, 0.88, asphalt);
  mtF0 = 0.03;
  mtPool = 0.25 + 0.55 * smoothstep(0.55, 0.85, mtNoise(p * 0.18 + 2.0)) + 0.2 * mtNoise(p * 0.9);
  if (near <= 0.0) return lot;
  #ifdef MAT_LITE
  return lot;
  #endif
  float edgeId, cellId;
  vec2 cw = p / mix(4.5, 2.4, asphalt) + 0.3 * (vec2(mtNoise(p * 0.6), mtNoise(p * 0.6 + 9.0)) - 0.5);
  float e = matCellEdge(cw, edgeId, cellId) * mix(4.5, 2.4, asphalt);
  float age = mtNoise(p * 0.03 + 1.0);
  float crack = matBand(e, 0.0022, fw) * step(0.5 - 0.3 * age, edgeId) * (1.0 - smoothstep(0.015, 0.05, fw));
  float sealed = matBand(e, 0.015, fw) * step(0.75, cellId) * asphalt * (1.0 - smoothstep(0.03, 0.09, fw));
  float oil = smoothstep(0.7, 0.88, mtNoise(p * 0.45 + 13.0)) * (0.6 + 0.4 * mtNoise(p * 3.0));
  float patchArea = step(0.86, matHash(floor(p / 3.7) + 3.0)) * asphalt;
  vec3 ground = lot * (1.0 - 0.1 * patchArea) * mix(vec3(1.0), vec3(0.55, 0.53, 0.5), oil * 0.55);
  ground = mix(ground, vec3(0.035), max(crack, sealed * 0.8) * near);
  mtHeight = (-0.003 * crack + 0.0008 * sealed) * near;
  mtCavity = 0.5 * crack * near;
  mtRough -= 0.2 * sealed + 0.3 * oil;
  mtPool += 0.3 * patchArea + 0.25 * crack;
  return ground;
}

// Rain: soak and puddles on hard ground and bare soil, darker grass elsewhere.
void matGroundWet(inout vec3 col, float hard, float dist) {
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
