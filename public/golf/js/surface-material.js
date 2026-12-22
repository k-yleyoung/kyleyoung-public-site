import { SURFACE } from './config.js';
import { GREEN_HILLS_COURSE } from './golf-courses.js';
import { surfaceCode } from './surface-tiles.js';
import { LOT_ASPHALT, PAVING, paveVec } from './paving-colours.js';

const CUT_CELL = 12;
const CUT_MASK = 31;
const FAIRWAY_MASK = 224;

function plannedCuts(course, bounds) {
  const cuts = [];
  for (const hole of (course.holes ?? []).slice(0, CUT_MASK)) {
    if (!hole.path?.length) continue;
    const first = hole.path[0], end = hole.path.at(-1);
    const length = Math.hypot(end[0] - first[0], end[1] - first[1]);
    if (!(length > 0)) continue;
    const segments = [];
    for (let i = 1; i < hole.path.length; i++) {
      const [x, z] = hole.path[i - 1], [endX, endZ] = hole.path[i];
      const dx = endX - x, dz = endZ - z;
      const square = dx * dx + dz * dz;
      if (square) segments.push({ x, z, dx, dz, inverse: 1 / square });
    }
    cuts.push({ segments, across: [(end[1] - first[1]) / length, (first[0] - end[0]) / length] });
  }
  if (!cuts.length) return null;

  const { minX, minZ, maxX, maxZ } = bounds;
  const width = Math.ceil((maxX - minX) / CUT_CELL), height = Math.ceil((maxZ - minZ) / CUT_CELL);
  const regions = new Uint8Array(width * height);
  // Use each surveyed playing line to assign directions. Coarser cells are sufficient
  // here because the lie grid still draws the exact material boundaries.
  for (let row = 0; row < height; row++) {
    const z = minZ + (row + 0.5) * CUT_CELL;
    for (let column = 0; column < width; column++) {
      const x = minX + (column + 0.5) * CUT_CELL;
      let best = Infinity, index = 0;
      for (let cut = 0; cut < cuts.length; cut++) {
        for (const s of cuts[cut].segments) {
          const localX = x - s.x, localZ = z - s.z;
          const t = Math.max(0, Math.min(1, (localX * s.dx + localZ * s.dz) * s.inverse));
          const distance = (localX - t * s.dx) ** 2 + (localZ - t * s.dz) ** 2;
          if (distance >= best) continue;
          best = distance;
          index = cut + 1;
        }
      }
      regions[row * width + column] = index;
    }
  }
  return { regions, width, directions: cuts.map(cut => cut.across) };
}

// Build the Green Hills material channels from the same one-metre cells that determine the lie.
export function golfSurfaceData(world, bounds, { holeCuts = false } = {}) {
  const course = world.course.golfCourses?.find(c => c.id === GREEN_HILLS_COURSE);
  const grid = world.course.surface;
  if (!course?.boundary?.length || !bounds || !(grid?.cell > 0) || !world.surface?.length) return null;
  const { minX, minZ, maxX, maxZ } = bounds;
  const width = Math.ceil((maxX - minX) / grid.cell), height = Math.ceil((maxZ - minZ) / grid.cell);
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0) return null;
  const startX = Math.floor((minX - grid.x0) / grid.cell), startZ = Math.floor((minZ - grid.z0) / grid.cell);
  const data = new Uint8Array(width * height * 4);
  const cuts = holeCuts ? plannedCuts(course, bounds) : null;
  const cutColumns = cuts ? Uint16Array.from({ length: width }, (_, i) =>
    Math.min(cuts.width - 1, Math.floor((i + 0.5) * grid.cell / CUT_CELL))) : null;
  const boundary = course.boundary;
  const crossings = [];
  for (let row = 0; row < height; row++) {
    const z = minZ + (row + 0.5) * grid.cell;
    const cutRow = cuts ? Math.floor((row + 0.5) * grid.cell / CUT_CELL) * cuts.width : 0;
    crossings.length = 0;
    for (let i = 0, previous = boundary.length - 1; i < boundary.length; previous = i++) {
      const [ax, az] = boundary[previous], [bx, bz] = boundary[i];
      if ((az > z) !== (bz > z)) crossings.push(ax + (bx - ax) * (z - az) / (bz - az));
    }
    crossings.sort((a, b) => a - b);
    const gridZ = startZ + row;
    if (gridZ < 0 || gridZ >= grid.h) continue;
    const source = gridZ * grid.w + startX;
    let next = 0;
    for (let column = 0; column < width; column++) {
      const gridX = startX + column;
      if (gridX < 0 || gridX >= grid.w) continue;
      const x = minX + (column + 0.5) * grid.cell;
      while (next < crossings.length && x >= crossings[next]) next++;
      const offset = (row * width + column) * 4;
      // Low red bits carry the cut direction and high bits carry fairway coverage.
      // The green, sand and native rough channels retain their full precision.
      const cut = cuts ? cuts.regions[cutRow + cutColumns[column]] ?? 0 : 0;
      switch (surfaceCode(world.surface, source + column)) {
        case SURFACE.FAIRWAY: data[offset] = cuts ? FAIRWAY_MASK | cut : 255; break;
        case SURFACE.GREEN: data[offset] = cut; data[offset + 1] = 255; break;
        case SURFACE.FRINGE: data[offset] = cut; data[offset + 1] = 64; break;
        case SURFACE.TEE: data[offset] = cut; data[offset + 1] = 148; break;
        case SURFACE.SAND: data[offset] = cut; data[offset + 2] = 255; break;
        case SURFACE.ROUGH: if (next % 2) data[offset + 3] = 255; break;
      }
    }
  }
  return { data, width, height, mowing: cuts?.directions ?? [] };
}

// World-space mowing and rake passes fade with the pixel's footprint at shallow angles.
export const GOLF_TURF_GLSL = /* glsl */ `
float grassBands(vec2 p, vec2 bands, float footprint, float turn) {
  vec2 across = bands.yx * vec2(-1.0, 1.0);
  float soft = 1.0 - smoothstep(0.23, 0.85, length(bands) * footprint);
  float wave = sin(dot(p, bands) + turn * sin(dot(p, across) * 0.075));
  return soft * wave * (1.22 - 0.22 * wave * wave);
}
vec3 shortTurf(vec3 base, float large, float clump, float grain, float bands, float sheen) {
  vec3 warm = vec3(1.04, 0.982, 0.89);
  vec3 cool = vec3(0.91, 1.035, 1.11);
  vec3 cut = mix(warm, cool, clamp(0.48 + 0.39 * bands + 0.17 * sheen, 0.0, 1.0));
  return base * cut * (0.96 + 0.085 * large + 0.24 * clump + grain + 0.077 * bands);
}
vec3 groomedBunker(vec3 base, vec2 p, vec2 along, float coverage, vec3 normal, vec2 dx, vec2 dy,
                    float footprint, float broad, float wetness, vec3 sun) {
  vec2 across = along.yx * vec2(-1.0, 1.0);
  vec2 rake = vec2(dot(p, along), dot(p, across));
  float worn = vnoise(rake * vec2(0.83, 0.49) + 7.3);
  float lip = 1.0 - smoothstep(0.53, 0.99, coverage);
  float steep = 1.0 - smoothstep(0.82, 0.998, normal.y);
  float fresh = (1.0 - 0.72 * lip) * mix(0.19, 0.84, smoothstep(0.24, 0.69, worn));
  float curve = 0.84 * sin(rake.x * 0.39) + 0.71 * sin(rake.x * 0.95 + rake.y * 0.21) + 2.05 * broad;
  float tooth = sin(rake.y * 68.0 + curve);
  float groove = tooth * (0.57 + 0.43 * abs(tooth)) * (1.0 - smoothstep(0.010, 0.043, footprint));
  float passes = sin(rake.y * 4.6 + curve * 0.12) * (1.0 - smoothstep(0.10, 0.32, footprint));
  float particles = 0.0;
  #ifdef GROUND_MATERIALS
  vec3 grain = sandGrain(p, dx, dy);
  particles = 0.69 * grain.r + 0.29 * dot(grain.gb, sun.xz);
  #else
  particles = 0.12 * (vnoise(p * 23.0) - 0.5) * (1.0 - smoothstep(0.01, 0.044, footprint));
  #endif
  float damp = wetness * (0.13 + 0.14 * (1.0 - steep) + 0.12 * (1.0 - worn));
  float compaction = clamp(0.63 * lip + 0.57 * steep + 0.075 * worn, 0.0, 0.87);
  vec3 sand = mix(base, base * vec3(0.69, 0.61, 0.47), compaction);
  return sand * (0.94 + 0.105 * broad + particles + fresh * (0.094 * groove + 0.025 * passes)) * (1.0 - damp);
}
`;

// The generated paving tile (paving-texture.js) as plain stone speckle, one scale: for the low preset, distant
// ground and the grit in soil and leaf litter. mat-paving.js has the full set of finishes.
export const PAVING_GLSL = /* glsl */ `
vec3 pavingDetail(sampler2D grain, vec2 p) {
  vec2 stone = texture2D(grain, p * 0.48).rb - 0.5;
  return vec3(stone.x, 0.7 * stone.x, stone.y);
}
vec3 lotSurface(float finish, vec3 grit, float variation, vec2 p) {
  float concrete = smoothstep(0.17, 0.92, finish);
  vec3 asphalt = ${paveVec(LOT_ASPHALT)} * (1.0 + 0.54 * grit.r);
  vec3 cement = ${paveVec(PAVING.concrete)} * (1.0 + 0.33 * grit.g);
  // Survey-grey concrete lots have sawn panel joints. Filter the physical groove at shallow angles.
  vec2 panel = mat2(0.9996, -0.028, 0.028, 0.9996) * p / vec2(5.1, 5.8);
  vec2 footprint = max(fwidth(panel), vec2(0.0001));
  vec2 edge = abs(fract(panel + 0.5) - 0.5);
  vec2 groove = (1.0 - smoothstep(vec2(0.0), footprint + 0.0027, edge)) * min(vec2(1.0), 0.0038 / footprint);
  cement *= 1.0 - max(groove.x, groove.y) * 0.37 * smoothstep(0.58, 0.92, finish);
  return mix(asphalt, cement, concrete) * (0.92 + 0.16 * variation);
}
`;

// Analytic reflection of the sky gradient. The rain film shares world-space coverage across
// road ribbons and ground tiles, using the actual surface grade to shed water from slopes.
export const WET_PAVEMENT_GLSL = /* glsl */ `
uniform float uWetness, uCloud;
uniform vec3 uZenith, uHorizon;
vec3 wetPavement(vec3 dry, vec3 point, vec3 normal, float range, float asphalt, vec3 sunDir, vec3 sunColor) {
  float water = clamp(uWetness, 0.0, 1.0);
  float broad = vnoise(point.xz * vec2(0.29, 0.36) + vec2(23.1, 61.7));
  float breakup = vnoise(point.xz * 0.86 + vec2(32.6, 11.3));
  float basin = 0.70 * broad + 0.30 * breakup;
  float absorbed = water * (1.0 - smoothstep(106.0, 215.0, range));
  vec3 damp = dry * (1.0 - absorbed * (0.20 + 0.23 * basin + 0.08 * asphalt));

  float gloss = 1.0 - smoothstep(45.0, 142.0, range);
  if (gloss <= 0.0) return damp;
  float runoff = 1.0 - smoothstep(0.978, 0.9996, normal.y);
  float pooled = smoothstep(0.60, 0.88, water * 0.58 + basin * 0.57 - runoff * 0.29);
  vec3 N = normalize(mix(normal, vec3(0.0, 1.0, 0.0), pooled * 0.54));
  vec3 V = normalize(cameraPosition - point);
  vec3 R = reflect(-V, N);
  float angle = 1.0 - clamp(dot(N, V), 0.0, 1.0);
  float angle2 = angle * angle;
  float fresnel = 0.024 + 0.91 * angle2 * angle2 * angle;
  vec3 sky = mix(uHorizon, uZenith, pow(clamp(R.y, 0.0, 1.0), 0.35));
  float glint = pow(max(dot(R, sunDir), 0.0), 45.0) * (1.0 - 0.90 * clamp(uCloud, 0.0, 1.0));
  sky = sky * 0.86 + sunColor * (0.24 * glint);
  float reflection = gloss * fresnel * (0.17 * water + 0.79 * pooled) * smoothstep(-0.14, 0.02, R.y);
  return mix(damp, sky, reflection);
}
`;
