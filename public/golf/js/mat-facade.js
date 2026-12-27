// Physically based facade, roof and street-paving finishes for the building material
// (houses.js buildingMaterial). The host keeps its own lighting; this chunk supplies
// per-material albedo detail, a height field for bump lighting, roughness, metalness,
// rain wetting with puddles on paving, and a sun/sky specular term after lighting.
//
// Host contract (houses.js): include after NOISE_GLSL and the host's own helpers and
// before main(); the host declares vWorld, vEaveDistance, uSunDir, uZenith, uHorizon,
// uCloud, uNight. Hooks in main():
//   if (matFacade(m, col, base, uv, N, dist, wallSun)) {} else ...   material chain
//   N = matFacadeSurface(col, N, V, dist);                            before lighting
//   col = matFacadeSheen(col, N, V, direct, diffuse, skyOpen, dist);  after lighting
// Every symbol here starts with `mf` or `matFacade`.
import { MAT_PBR_GLSL, matDefines, matEnvironmentGLSL } from './mat-pbr.js';
import { MAT_WET_GLSL, matWetUniforms } from './mat-wet.js';
import { MAT_CONDITION, MAT_CONDITION_GLSL } from './mat-condition.js';
import { MAT_LIGHTS_GLSL, matLightUniforms } from './mat-lights.js';
import { CRACK, MAT_PAVING_GLSL } from './mat-paving.js';
import { LAWN } from './mat-ground.js';

const v3 = (c) => `vec3(${c.map((n) => n.toFixed(3)).join(', ')})`;

/** Preset defines for the building material (see matDefines). */
export const matFacadeDefines = () => matDefines();

export function matFacadeUniforms(weather = null) {
  return { uWetness: weather?.uWetness ?? { value: 0 }, ...matWetUniforms(weather ?? {}), ...MAT_CONDITION, ...matLightUniforms() };
}

export const MAT_FACADE_GLSL = /* glsl */ `
uniform float uWetness;
${MAT_PBR_GLSL}
${matEnvironmentGLSL()}
${MAT_WET_GLSL}
${MAT_CONDITION_GLSL}
${MAT_LIGHTS_GLSL}
bool mfActive = false;
float mfRough = 0.85, mfF0 = 0.04, mfMetal = 0.0, mfHeight = 0.0, mfCavity = 0.0;
float mfPool = -1.0, mfPorosity = 0.0, mfPuddle = 0.0, mfExposure = 0.0;
vec3 mfAlbedo = vec3(0.5);
float mfWear = 0.5, mfRunoff = 0.0;
float mfLapTilt = 0.0;

float mfNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(matHash(i), matHash(i + vec2(1.0, 0.0)), f.x),
             mix(matHash(i + vec2(0.0, 1.0)), matHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// Box-filtered repeating strip of the given width at each integer, preserving coverage.
float mfCourse(float x, float width, float fw) {
  float span = max(fw, 0.002);
  vec2 ends = x + vec2(-0.5, 0.5) * span + width * 0.5;
  vec2 area = floor(ends) * width + min(fract(ends), vec2(width));
  return clamp((area.y - area.x) / span, 0.0, 1.0);
}
// Lap profile: a short step up at the butt (fy < e), then a long taper. Continuous, so the
// bump shading never sees a jump.
float mfLap(float fy, float e) {
  return fy < e ? fy / e : (1.0 - fy) / (1.0 - e);
}
// Height above the wall base in metres for wall uvs; large for absolute-height uvs.
float mfWallHeight(vec2 uv) { return uv.y < -2.0 || uv.y > 40.0 ? 99.0 : uv.y; }
// Rain runoff streaks hanging down a wall.
float mfStreaks(float along, float h, float seed) {
  float s = mfNoise(vec2(along * 2.3 + seed, h * 0.16)) * 0.62 + mfNoise(vec2(along * 9.0 + seed, h * 0.5)) * 0.38;
  return smoothstep(0.58, 0.86, s);
}
// Sunlight blocked by a step of 'depth' metres facing down a vertical wall: the
// shadow it casts below itself, in metres.
float mfWallShadow(vec3 N, float depth) {
  float facing = dot(uSunDir, N);
  if (facing <= 0.02 || uSunDir.y <= 0.0) return 0.0;
  return depth * uSunDir.y / facing;
}
// Seeds a whole surface from its vertex colour.
float mfColourSeed(vec3 c) { return fract(dot(c, vec3(91.7, 47.3, 13.1))); }

// ---- masonry ----
const vec3 MF_LUMA = vec3(0.2126, 0.7152, 0.0722);
// Mortar for a wall of fitted colour 'base': a lighter, greyer tone of the same colour.
vec3 mfMortar(vec3 base) {
  float l = dot(base, MF_LUMA);
  return min(mix(base, vec3(l), 0.5) * 1.35 + 0.025, vec3(0.62));
}
void mfBrick(inout vec3 col, vec3 base, vec2 uv, vec3 N, bool variegated, bool blend, float dist) {
  vec2 masonry = variegated ? vec2(abs(N.x) > abs(N.z) ? vWorld.z : vWorld.x, vWorld.y) : uv;
  float h = mfWallHeight(uv);
  // Modular brick: 203 x 57 mm with 10 mm joints.
  vec2 b = masonry / vec2(0.2135, 0.0677);
  vec2 fw = fwidth(b);
  float row = floor(b.y);
  b.x += mod(row, 2.0) * 0.5;
  vec2 id = floor(b), f = fract(b);
  float fade = 1.0 - smoothstep(0.45, 1.15, max(fw.x, fw.y));
  float bed = mfCourse(b.y, 0.148, fw.y);
  float head = mix(mfCourse(b.x, 0.047, fw.x), 0.047, smoothstep(0.4, 1.0, fw.y));
  float mortar = bed + (1.0 - bed) * head;
  // The fitted colour is the brick. Grey mortar goes on top, about a fifth of the face
  // (10 mm joints on 57 x 203 mm bricks), at every distance: from the street it mutes the
  // wall towards the brown-red of the 2026 captures. It is the buff of river sand, set so that
  // a sunlit wall keeps the average of 112 photographed ones; tones, tints and patches below are
  // fitted to the spread inside 21 of them at 33, 66, 132 and 264 mm.
  float blot = mfNoise(masonry * 2.1) - 0.5;
  vec3 mor = mix(vec3(0.38, 0.35, 0.27), base, 0.12) * (1.0 + 0.1 * blot);
  vec3 body = base;
  vec2 rnd = matHash2(id + (variegated ? 17.0 : 3.0));
  // Brightness and warmth vary brick to brick. In a blend one brick in five came out of the
  // kiln nearly black, and the rest are paler so that the wall keeps its fitted average.
  float tone = blend ? mix(0.87, 1.47, rnd.x) : mix(0.75, 1.25, rnd.x);
  float fired = matHash(id + 41.0);
  tone *= 1.0 - (blend ? 0.7 * smoothstep(0.76, 0.82, fired) : smoothstep(0.82, 0.98, fired) * (0.1 + 0.14 * abs(f.x - 0.5)));
  vec3 brick = body * tone * (1.0 + (blend ? 0.35 : 0.15) * (rnd.y - 0.5) * vec3(1.0, -0.3, -0.8));
  float close = 1.0 - smoothstep(0.12, 0.55, max(fw.y, fw.x * 2.8));
  float sand = mfNoise(masonry * vec2(61.0, 83.0)) - 0.5;
  brick *= 1.0 + close * sand * 0.22;
  vec3 wall = mix(mix(base, mor, 0.19), mix(brick, mor, mortar), fade);
  // Patches half a metre wide, which last when single bricks can no longer be told apart.
  wall *= (1.0 + (blend ? 0.3 : 0.2) * blot) * (1.0 + (blend ? 0.15 : 0.1) * blot * vec3(-1.0, 0.2, 1.0));
  // Weathering by age: runoff from the top, splash grime and a faint salt bloom low down.
  float streak = mfStreaks(masonry.x, h, 3.0);
  float splash = 1.0 - smoothstep(0.0, 0.5 + 0.3 * mfWear, h);
  // Efflorescence only on old walls, as a bloom along the joints rather than pale blotches.
  float salts = smoothstep(0.62, 0.85, mfNoise(masonry * vec2(1.4, 3.1) + 7.0) + 0.3 * splash - 0.15)
    * (1.0 - smoothstep(0.15, 1.2, h)) * smoothstep(0.55, 0.9, mfWear) * (0.25 + 0.75 * mortar * fade);
  wall *= 1.0 - (0.05 + 0.12 * mfWear) * streak - (0.06 + 0.12 * mfWear) * splash * mfNoise(masonry * vec2(2.0, 6.0));
  wall = mix(wall, mor * 1.15 + 0.02, salts * 0.3);
  // Old soft brick: joints eroded deeper, the odd spalled face.
  float spall = step(0.97 - 0.05 * mfWear, matHash(id + 63.0)) * close;
  wall *= 1.0 - 0.12 * spall;
  col = wall;
  float relief = 1.0 - smoothstep(0.25, 0.8, max(fw.x, fw.y));
  mfHeight = (-(0.005 + 0.004 * mfWear) * mortar + 0.0006 * sand * close - 0.003 * spall) * relief;
  mfCavity = (0.45 + 0.2 * mfWear) * mortar * relief;
  mfRough = mix(0.82, 0.93, mortar);
  mfPorosity = 0.32;
}

void mfStone(inout vec3 col, vec3 base, vec2 uv) {
  float h = mfWallHeight(uv);
  float row = floor(uv.y / 0.30);
  float y = uv.y / 0.30;
  float len = 0.42 + 0.38 * matHash(vec2(row, 1.7));
  float x = uv.x / len + matHash(vec2(row, 9.2)) * 3.0;
  vec2 id = vec2(floor(x), row);
  vec2 f = vec2(fract(x), fract(y));
  vec2 fw = vec2(fwidth(x), fwidth(y));
  float fade = 1.0 - smoothstep(0.1, 0.4, max(fw.x, fw.y));
  // Rough-sawn limestone: pillowed face, chisel marks, recessed joints.
  vec2 edge = min(f, 1.0 - f) * vec2(len, 0.30);
  float inset = min(edge.x, edge.y);
  float joint = 1.0 - smoothstep(0.006, 0.012 + 0.3 * max(fw.x * len, fw.y * 0.30), inset);
  float pillow = smoothstep(0.0, 0.06, inset);
  float chisel = mfNoise(uv * vec2(28.0, 9.0) + id * 3.1) - 0.5;
  vec2 rnd = matHash2(id + 5.3);
  vec3 stone = base * (0.80 + 0.36 * rnd.x) * mix(vec3(1.0), vec3(1.05, 1.0, 0.9), rnd.y);
  stone *= 0.92 + 0.16 * mfNoise(uv * 4.0 + id) + 0.12 * chisel * fade;
  float lichen = smoothstep(0.62, 0.85, mfNoise(uv * 1.7 + 13.0)) * (1.0 - smoothstep(0.0, 2.5, h));
  stone = mix(stone, stone * vec3(0.78, 0.80, 0.70), lichen * 0.6);
  stone *= 1.0 - 0.18 * mfStreaks(uv.x, h, 11.0);
  col = mix(mix(base, stone, fade), base * 0.60, joint * fade);
  mfHeight = (0.012 * pillow + 0.0025 * chisel - 0.01 * joint) * fade;
  mfCavity = 0.5 * joint * fade;
  mfRough = 0.86;
  mfPorosity = 0.3;
}

void mfBlock(inout vec3 col, vec3 base, vec2 uv) {
  float h = mfWallHeight(uv);
  vec2 b = vec2(uv.x / 0.406, uv.y / 0.203);
  b.x += mod(floor(b.y), 2.0) * 0.5;
  vec2 fw = fwidth(b);
  float fade = 1.0 - smoothstep(0.12, 0.4, max(fw.x, fw.y));
  float bed = mfCourse(b.y, 0.05, fw.y), head = mfCourse(b.x, 0.025, fw.x);
  float mortar = bed + (1.0 - bed) * head;
  float pores = mfNoise(uv * 70.0) - 0.5;
  float close = 1.0 - smoothstep(0.004, 0.02, length(fwidth(uv)));
  vec3 block = base * (0.96 + 0.08 * matHash(floor(b) + 2.0)) * (1.0 + 0.18 * pores * close);
  block *= 1.0 - (0.04 + 0.1 * mfWear) * mfStreaks(uv.x, h, 5.0);
  col = mix(block, mix(block, mfMortar(base), 0.5) * 0.92, mortar * fade);
  mfHeight = (-0.004 * mortar + 0.0007 * pores * close) * fade;
  mfCavity = 0.4 * mortar * fade;
  mfRough = 0.9;
  mfPorosity = 0.3;
}

void mfStucco(inout vec3 col, vec3 base, vec2 uv) {
  float h = mfWallHeight(uv);
  float close = 1.0 - smoothstep(0.004, 0.03, length(fwidth(uv)));
  float trowel = fbm(uv * 3.0);
  float sand = mfNoise(uv * 55.0) - 0.5;
  float swirl = mfNoise(uv * vec2(7.0, 5.0)) - 0.5;
  col = base * (0.92 + 0.12 * trowel + 0.10 * sand * close);
  col *= 1.0 - (0.04 + 0.12 * mfWear) * mfStreaks(uv.x, h, 7.0);
  mfHeight = (0.0018 * swirl + 0.0006 * sand) * close;
  mfRough = 0.92;
  mfPorosity = 0.25;
}

// ---- siding ----
// Height of one course in metres. houses.js adds 512 m to u per class (siding-courses.js):
// double-four and double-five vinyl show 10 to 13 cm, aluminium and hardboard 15 to 23 cm.
float mfLapCourse(inout float along) {
  float k = floor((along + 64.0) / 512.0);
  if (k < 0.5 || k > 5.5) return 0.1143;
  along -= 512.0 * k;
  return k < 1.5 ? 0.1016 : k < 2.5 ? 0.127 : k < 3.5 ? 0.1524 : k < 4.5 ? 0.2032 : 0.2286;
}
void mfLapSiding(inout vec3 col, vec3 base, vec2 uv, vec3 N, float wallSun, float course) {
  float h = mfWallHeight(uv);
  // Vinyl hangs in panels of two courses, 3.66 m long, on a starter strip. Wide siding and the
  // wooden boards of old neglected houses go up one course at a time in longer pieces.
  bool wide = course > 0.14;
  bool boards = !wide && mfWear > 0.82;
  float laps = wide || boards ? 1.0 : 2.0;
  float y = uv.y / (course * laps);
  float lapAt = y * laps;
  float fw = fwidth(lapAt);
  float fade = 1.0 - smoothstep(0.45, 1.0, fw);
  float detail = 1.0 - smoothstep(0.045, 0.26, fw);
  // Integrate the lip and its shadow across the pixel. Sampling a steep
  // 12 mm return with dFdx/dFdy darkens whole 2x2 quads on oblique walls.
  float shadowLength = min(mfWallShadow(N, 0.012) / course, 0.58);
  float shadowed = mfCourse(lapAt + 0.5 * shadowLength, shadowLength, fw);
  float lip = 0.007 / course;
  float butt = mfCourse(lapAt - 0.5 * lip, lip, fw);
  // The crevice right under each butt stays dark on shaded walls too.
  float crevice = mfCourse(lapAt + 0.4 * lip, 0.8 * lip, fw);
  // A long outward-facing taper and a rounded underside, expressed as
  // the vertical component of the surface gradient on the wall.
  mfLapTilt = (0.009 / course - 0.6 * butt) * (1.0 - smoothstep(0.14, 0.59, fw));
  float face = 0.985 + 0.03 * mfNoise(vec2(uv.x * 0.8, floor(lapAt) * 7.0));
  // End joints step along from one panel to the next, never less than a stud bay apart.
  float piece = wide ? 3.81 : boards ? 4.27 : 3.66;
  float offset = fract(floor(y) * 0.382) + 0.16 * matHash(vec2(floor(y), 18.31));
  float jointAt = uv.x / piece + offset;
  float along = fwidth(uv.x);
  float seam = matBand(abs(fract(jointAt + 0.5) - 0.5) * piece, 0.0014, along) * (1.0 - smoothstep(0.012, 0.03, along));
  // Ageing: each 3.66 m panel has faded and gathered dirt a little differently (and the odd
  // replaced one is fresher), so an old wall reads as a patchwork of near-equal tones.
  float panelAge = (matHash(vec2(floor(jointAt), floor(y) + 41.0)) - 0.5) * (0.02 + 0.06 * mfWear);
  face *= 1.0 - panelAge;
  float grain = detail > 0.0 ? mfNoise(uv * vec2(2.4, 64.0)) - 0.5 : 0.0;
  // Mildew and splash on the lowest courses.
  float splash = 1.0 - smoothstep(-0.2, 0.9, h);
  float mildew = smoothstep(0.45, 0.8, mfNoise(uv * vec2(0.9, 2.2) + 3.0)) * splash * (0.3 + 0.7 * mfWear);
  col = base * mix(1.0, face, fade) * (1.04 + (boards ? 0.16 : 0.05) * grain * detail - 0.3 * seam)
    * (1.0 - 0.10 * butt * fade) * (1.0 - 0.34 * mix(0.8 * lip, crevice, fade));
  col *= 1.0 - mix(shadowLength, shadowed, fade) * 0.40 * wallSun * (1.0 - uCloud);
  col = mix(col, col * vec3(0.80, 0.84, 0.76), mildew * 0.55);
  mfCavity = 0.3 * crevice * fade;
  mfRough = 0.55 + 0.2 * mildew;
  mfPorosity = 0.08;
}

void mfBoardBatten(inout vec3 col, vec3 base, vec2 uv, vec3 N, float wallSun) {
  float h = mfWallHeight(uv);
  // Battens 63 mm wide on 406 mm (16 inch) centres.
  float x = uv.x / 0.4064;
  float fw = fwidth(x);
  float fade = 1.0 - smoothstep(0.2, 0.5, fw);
  float e = abs(fract(x) - 0.5);
  float batten = 1.0 - smoothstep(0.074, 0.081 + fw, e);
  // Fence pickets restart their UVs on every board. Anchor the fibres and
  // water streaks to the wall instead, keeping local UVs for the battens.
  vec3 T = cross(vec3(0.0, 1.0, 0.0), N);
  T /= max(length(T), 0.001);
  float along = abs(N.y) < 0.6 ? dot(T.xz, vWorld.xz) : uv.x;
  float grain = mfNoise(vec2(along * 37.0, uv.y * 2.2)) - 0.5;
  float fibres = 0.0;
  if (fw < 0.07) {
    fibres = (mfNoise(vec2(along * 124.0 + grain * 1.6, uv.y * 4.7)) - 0.5)
      * (1.0 - smoothstep(0.014, 0.07, fw));
  }
  float boards = matHash(vec2(floor(x * 2.0), 3.0));
  // A soft shadow beside each batten, on the side away from the sun.
  float sideSun = dot(uSunDir, T);
  float s = fract(x) - 0.5;
  float away = sideSun * s < 0.0 ? 1.0 : 0.0;
  float shadowWidth = 0.019 * abs(sideSun) / max(dot(uSunDir, N), 0.05) / 0.4064;
  float shadowed = away * (1.0 - batten) * (1.0 - smoothstep(0.081, 0.081 + min(shadowWidth, 0.3) + fw, e));
  float textureFade = 1.0 - smoothstep(0.04, 0.17, fw);
  float timber = grain * textureFade + fibres;
  col = base * (1.0 + (0.06 * (boards - 0.5) + 0.06 * batten - 0.01) * fade + 0.19 * timber);
  col *= 1.0 - shadowed * 0.5 * wallSun * (1.0 - uCloud) * fade;
  col *= 1.0 - (0.04 + 0.1 * mfWear) * mfStreaks(along, h, 2.0);
  // Worn paint lets the paler timber show through along raised fibres.
  float worn = smoothstep(0.28, 0.67, timber) * mfWear;
  col = mix(col, vec3(0.41, 0.31, 0.21), 0.28 * worn);
  mfHeight = (0.001 + 0.019 * batten) * fade + 0.00045 * timber;
  mfCavity = 0.2 * (1.0 - smoothstep(0.081, 0.12, e)) * (1.0 - batten) * fade;
  mfRough = 0.7 + 0.12 * worn;
  mfPorosity = 0.2;
}

void mfMetalRibs(inout vec3 col, vec3 base, vec2 uv) {
  // Ryan and Second: three 30 cm bays per sheet, each with two shallow
  // stiffening beads. Filter the folded edges before they become subpixel.
  vec2 footprint = max(fwidth(uv), vec2(0.0001));
  float x = uv.x / 0.3;
  float fw = footprint.x / 0.3;
  float fade = 1.0 - smoothstep(0.22, 0.55, fw);
  float sheet = (matHash(vec2(x / 3.0, 12.0)) - 0.5) * fade;
  float across = fract(x + 0.5) - 0.5;
  float rib = 1.0 - smoothstep(0.022 - 0.5 * fw, 0.09 + 0.5 * fw, abs(across));
  float fold = matBand(abs(across), 0.09, fw) - matBand(abs(across), 0.029, fw);
  float bead = 0.0;
  if (fw < 0.15) {
    bead = mfCourse(x * 3.0, 0.098, fw * 3.0) * (1.0 - rib) * (1.0 - smoothstep(0.04, 0.15, fw));
  }
  float h = mfWallHeight(uv);
  // Painted hex heads and sealing washers sit on the flat beside the fold.
  // Rows start 10 cm above the sill. Unmapped metal trim has absolute heights.
  float row = (h - 0.10) / 1.52;
  float pixel = max(footprint.x, footprint.y);
  float washer = 0.0, head = 0.0;
  if (pixel < 0.022 && h < 90.0) {
    vec2 p = abs(vec2(across * 0.3 - 0.043, (fract(row + 0.5) - 0.5) * 1.52));
    float detail = 1.0 - smoothstep(0.007, 0.022, pixel);
    washer = matBand(length(p), 0.009, pixel) * detail;
    head = matBand(max(p.x, dot(p, vec2(0.5, 0.866))), 0.0045, pixel) * detail;
  }
  // Rust: a corroded band at the base, runs below each girt's fastener line, more with age.
  float age = mfWear * mfWear;
  float below = h < 90.0 ? (1.0 - fract(row)) * 1.52 : 9.0;
  float streak = mfNoise(vec2(uv.x * 13.0, h * 0.4));
  float run = smoothstep(0.55, 0.85, mfNoise(vec2(uv.x * 2.7, 5.0)) * 0.7 + streak * 0.3);
  float drip = run * (1.0 - smoothstep(0.05, 0.25 + 0.9 * mfNoise(vec2(uv.x * 1.3, floor(row))), below));
  float foot = smoothstep(0.6, 0.85, mfNoise(uv * vec2(3.0, 0.4) + 2.0) + 0.4 * (1.0 - smoothstep(0.0, 0.6, h))) * (1.0 - smoothstep(0.0, 1.2, h));
  float rust = clamp(age * (0.8 * drip + foot) + 0.25 * foot, 0.0, 1.0);
  float mottling = 0.0;
  if (pixel < 0.04) {
    mottling = (mfNoise(uv * 31.0) - 0.5) * (1.0 - smoothstep(0.012, 0.04, pixel));
  }
  float paint = 1.0 + 0.052 * sheet + (streak - 0.5) * 0.052 * fade + 0.053 * mottling;
  col = base * (paint + (0.055 * rib - 0.22 * fold) * fade - 0.055 * bead);
  col = mix(col * (1.0 - 0.54 * washer), base * 1.1 + 0.04, head);
  col = mix(col, vec3(0.30, 0.15, 0.07) * (1.0 + 0.4 * mottling), rust * 0.65);
  // Lose relief before colour at oblique angles to avoid sparkling highlights.
  mfHeight = (0.001 + 0.015 * rib) * (1.0 - smoothstep(0.055, 0.22, fw))
    + 0.0009 * bead + 0.001 * washer + 0.003 * head;
  float grey = 1.0 - smoothstep(0.04, 0.14, max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b)));
  // Factory paint is a satin dielectric that chalks with age, and only unpainted grey sheet is
  // metal, dulled by its oxide. The folds scatter what is left of the sky reflection, so an old
  // shop wall never mirrors the sky as a blue sheen.
  mfMetal = 0.3 * grey * (1.0 - 0.6 * mfWear) * (1.0 - rust);
  mfAlbedo = col;
  mfRough = 0.58 + 0.18 * mfWear + 0.3 * rust + 0.04 * sheet - 0.08 * head;
  mfF0 = 0.05;
}

// Roof colours were read off street photos by eye, mostly from the darker ones. Against lawn, road and walls of the
// same photo a sunlit shingle roof is 0.4 stops brighter than its row (151 roofs in 100 photos, median error
// 0.60 stops before and 0.43 after); pale roofs were read right.
vec3 mfShingleBase(vec3 c) { return c * mix(1.32, 1.0, smoothstep(0.25, 0.5, dot(c, MF_LUMA))); }

// ---- roofs ----
void mfShingles(inout vec3 col, vec3 base, vec2 uv, vec3 N) {
  float seed = mfColourSeed(base);
  bool laminated = seed > 0.3;
  vec2 s = uv / vec2(laminated ? 0.25 : 0.3048, 0.143);
  vec2 fw = fwidth(s);
  float row = floor(s.y);
  s.x += laminated ? matHash(vec2(row, 2.0)) * 7.0 : mod(row, 2.0) * 0.5 + 0.04 * matHash(vec2(row, 2.0));
  float fy = fract(s.y);
  float fade = 1.0 - smoothstep(0.40, 1.1, max(fw.x, fw.y));
  float close = 1.0 - smoothstep(0.07, 0.27, fw.y);
  float tab, slot, shadowBand = 0.0;
  if (laminated) {
    // Random-width tabs with a darker laminated shadow strip along each butt.
    float w = 0.55 + 0.9 * matHash(vec2(floor(s.x), row + 3.0));
    float x = s.x / w;
    tab = matHash(vec2(floor(x), row));
    slot = mix(mfCourse(x, 0.035, fwidth(x)), 0.035, smoothstep(0.4, 1.0, fw.y));
    float bandTop = 0.18 + 0.32 * matHash(vec2(floor(x), row + 9.0));
    shadowBand = (1.0 - smoothstep(bandTop - fw.y, bandTop + fw.y, fy)) * step(0.35, tab);
  } else {
    tab = matHash(floor(s) + 4.0);
    slot = mix(mfCourse(s.x, 0.02, fw.x), 0.02, smoothstep(0.4, 1.0, fw.y)) * (1.0 - smoothstep(0.86, 0.9, fy));
  }
  // Mixed granule colours, speckled at arm's length.
  float g1 = mfNoise(uv * 160.0), g2 = mfNoise(uv * 97.0 + 5.0);
  vec3 granules = base * (1.0 + close * (0.55 * (g1 - 0.5)))
    * mix(vec3(1.0), vec3(1.12, 1.05, 0.92), close * smoothstep(0.75, 0.95, g2))
    * mix(vec3(1.0), vec3(0.6), close * smoothstep(0.8, 0.97, 1.0 - g2));
  // Butt edge shadow on the course below and the lap line itself.
  float lap = mfCourse(s.y, 0.12, fw.y);
  float under = 1.0 - smoothstep(0.86, 0.995, fy);
  // Black algae streaks run down some roofs from the ridge; granule loss lightens others.
  float north = smoothstep(-0.1, 0.5, -N.z);
  float algae = smoothstep(0.55, 0.82, mfNoise(vec2(uv.x * 0.9 + seed * 50.0, uv.y * 0.11)))
    * smoothstep(0.3, 0.75, mfWear + 0.15 * north + 0.2 * mfNoise(uv * 0.07));
  // Moss cushions on old north slopes, thickest along the lower courses and in the valleys.
  float moss = smoothstep(0.68, 0.84, mfNoise(uv * 1.1 + 31.0) * 0.6 + mfNoise(uv * 4.3) * 0.4)
    * smoothstep(0.55, 0.9, mfWear) * (0.35 + 0.65 * north);
  float worn = smoothstep(0.62, 0.9, mfNoise(uv * vec2(0.6, 1.4) + 9.0)) * 0.5;
  vec3 roof = granules * (1.0 + (tab - 0.5) * (laminated ? 0.30 : 0.18) * fade);
  roof *= 1.0 - (0.42 * shadowBand + 0.5 * slot) * fade;
  roof = mix(roof, roof * vec3(0.42, 0.44, 0.42), algae * 0.7);
  roof *= 1.0 + (0.06 + 0.16 * mfWear) * worn;
  // Granule loss and sun fade: older roofs go paler and greyer.
  float lr = dot(roof, MF_LUMA);
  roof = mix(roof, vec3(lr) * 1.12 + 0.01, 0.3 * mfWear * mfWear);
  vec3 mossCol = vec3(0.13, 0.16, 0.06) * (0.75 + 0.6 * g2);
  roof = mix(roof, mossCol, moss * 0.85);
  float edgeShadow = (1.0 - under) * 0.35 + 0.25 * lap;
  col = mix(mix(base * (1.0 - 0.06 - 0.12 * algae), mossCol, moss * 0.5), roof * (1.03 - edgeShadow * fade), fade);
  mfHeight = ((laminated ? 0.007 : 0.004) * mfLap(fy, 0.05) - 0.003 * slot + 0.0004 * (g1 - 0.5) * close + 0.006 * moss) * fade;
  mfCavity = (0.35 * slot + 0.25 * (1.0 - under)) * fade;
  mfRough = 0.9;
  mfPorosity = 0.22;
}

void mfMetalRoof(inout vec3 col, vec3 base, vec2 uv, float panel) {
  float x = uv.x / panel;
  float fw = fwidth(x);
  float fade = 1.0 - smoothstep(0.24, 0.63, fw);
  float px = fract(x);
  float seam = mfCourse(x, 0.07, fw);
  float shoulder = 1.0 - smoothstep(0.035, 0.10, min(px, 1.0 - px));
  float stria = mfCourse(x * 3.0 + 0.5, 0.04, fw * 3.0) * (1.0 - seam);
  // Oil canning: shallow waves across each flat pan.
  float canning = mfNoise(vec2(x * 3.0, uv.y * 0.9) + floor(x) * 7.0) - 0.5;
  float chroma = max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b));
  float bare = 1.0 - smoothstep(0.03, 0.1, chroma);
  float pan = 0.96 + 0.08 * matHash(vec2(floor(x), 2.1));
  col = base * mix(1.0, pan - 0.25 * seam, fade);
  float chalk = smoothstep(0.5, 0.9, mfNoise(uv * vec2(0.5, 0.2) + 4.0) + 0.3 * mfWear) * (1.0 - bare);
  col = mix(col, col * 1.12 + 0.03, chalk * (0.15 + 0.4 * mfWear));
  // Galvanised panels rust from the seams and laps as they age.
  float rust = bare * mfWear * mfWear * smoothstep(0.55, 0.85, mfNoise(uv * vec2(1.6, 0.5) + 8.0) * 0.6 + seam * 0.6);
  col = mix(col, vec3(0.28, 0.14, 0.06) * (0.8 + 0.4 * mfNoise(uv * 11.0)), rust * 0.7);
  mfHeight = (0.022 * shoulder + 0.0012 * stria + 0.0025 * canning * (1.0 - shoulder)) * fade;
  // Weathered galvanising and chalked paint: a dull sheen, not a mirror of the sky.
  mfMetal = 0.55 * bare * (1.0 - 0.5 * mfWear) * (1.0 - rust);
  mfAlbedo = col;
  mfRough = mix(0.5, 0.64, chalk) + 0.12 * mfWear + 0.08 * bare * mfNoise(uv * 20.0) + 0.3 * rust;
  mfF0 = 0.05;
  mfPorosity = 0.0;
}

// ---- street paving ----
#ifdef STREET_PAVING
${MAT_PAVING_GLSL}
// Lots and fitted slabs carry world coordinates; strips carry -1..1 across and metres along.
bool mfLot(vec2 uv) { return distance(uv, vWorld.xz) < 0.05; }
// 1 where the ground beside the paving is lawn, 0 downtown where it is paved wall to kerb.
float mfVerge() {
  #ifdef STREET_FINISH
  return 1.0 - smoothstep(0.30, 0.75, textureLod(tGroundFinish, (vWorld.xz - uGroundBounds.xy) / uGroundBounds.zw, 2.0).r);
  #else
  return 1.0;
  #endif
}
// Dirt and turf creeping over an edge: 'over' is metres of cover at this point, before it frays.
void mfOvergrow(inout vec3 col, float over, float turf) {
  float cover = smoothstep(-0.012, 0.018, over + 0.20 * matP2.g + 0.08 * matP3.g + 0.035 * matP1.b);
  vec3 soil = vec3(0.158, 0.132, 0.096) * (1.0 + 0.9 * matP1.r + 0.8 * matP2.g);
  vec3 blades = ${v3(LAWN.base)} * (0.70 + 0.9 * matP1.b + 0.5 * matP2.g);
  float green = smoothstep(-0.10, 0.10, turf + 0.5 * matP3.g + 1.1 * matP2.g + 0.25 * matP1.b);
  col = mix(col, mix(soil, blades, green), cover * 0.94);
  mfHeight += cover * (0.004 + 0.010 * matP1.b);
  mfRough = mix(mfRough, 0.95, cover);
}
#endif

void mfConcreteSurface(inout vec3 col, vec3 base, vec2 w, float fw, float age) {
  #ifdef STREET_PAVING
  mfHeight = 0.0;
  col = base * matConcrete(age, mfHeight);
  #else
  float close = 1.0 - smoothstep(0.004, 0.03, fw);
  float pores = mfNoise(w * 90.0) - 0.5;
  float mottle = mfNoise(w * 0.9) * 0.6 + mfNoise(w * 3.7) * 0.4;
  col = base * (0.97 + 0.30 * (mfNoise(w * 23.0 + 3.0) - 0.5) + 0.10 * (mottle - 0.5) + 0.16 * pores * close);
  mfHeight = 0.0004 * pores * close;
  #endif
  // Old concrete darkens a little; the cement paste wears off exposing sand.
  col *= 1.0 - 0.08 * age;
}

#ifdef STREET_PAVING
void mfWalk(inout vec3 col, vec3 base, vec2 uv, vec3 N, float dist) {
  // Street walks carry their length in uv.y; uv.x only spans a strip of the mesh, so
  // everything across the walk is placed in world space.
  vec2 w = vWorld.xz;
  float fw = max(length(fwidth(w)), 1e-4);
  matPavingRead(tPavingGrain, w);
  bool lot = mfLot(uv);
  // Slabs are five feet long on a walk; lots are sawn into ten-foot squares.
  float spacing = lot ? 3.05 : 1.5;
  vec2 grid = lot ? mat2(0.9996, -0.028, 0.028, 0.9996) * w / spacing : vec2(0.5, uv.y / spacing);
  float along = grid.y;
  float slab = floor(along) + 131.0 * floor(grid.x);
  vec2 id = vec2(slab, floor(base.r * 31.0 + base.b * 7.0));
  vec2 rnd = matHash2(id + 24.0);
  float age = 0.35 + 0.65 * rnd.x;
  bool replaced = rnd.y > 0.92;
  mfConcreteSurface(col, base, w, fw, replaced ? 0.0 : age);
  col *= replaced ? 1.10 : 0.90 + 0.16 * rnd.y;
  // Wider expansion gaps interrupt the run of fine tooled joints. Filter
  // the full width of each groove so the rows don't shimmer down the block.
  float fa = fwidth(along);
  float expansion = 1.0 - step(0.5, mod(floor(along + 0.5), 6.0));
  float joint = mfCourse(along + 0.004 * matP2.g, (0.010 + 0.012 * expansion) / spacing, fa);
  float margin = mfCourse(along, 0.085 / spacing, fa);
  // Grass keeps to the joint itself: a finger wide at most, not the hand's width of the tooled margin.
  float tuft = mfCourse(along + 0.006 * matP1.g, 0.030 / spacing, fa);
  if (lot) {
    joint = max(joint, mfCourse(grid.x + 0.004 * matP2.g, 0.010 / spacing, fwidth(grid.x)));
    margin = max(margin, mfCourse(grid.x, 0.085 / spacing, fwidth(grid.x)));
    tuft = max(tuft, mfCourse(grid.x + 0.006 * matP1.g, 0.030 / spacing, fwidth(grid.x)));
  }
  margin *= 1.0 - joint;
  // Heaving: roots and frost tilt whole slabs; one edge stands proud of the next.
  float f = fract(along);
  float heave = smoothstep(0.72, 0.95, matHash(id + 7.0));
  float tilt = heave * 0.014 * (f - 0.5) * (matHash(id + 9.0) > 0.5 ? 1.0 : -1.0);
  // Cracks wander across older slabs.
  float broken = replaced ? 0.0 : step(0.55, age);
  float crack = max(matCrack(matP3.a * ${CRACK[2].toFixed(4)}, fw), matCrack(matP2.a * ${CRACK[1].toFixed(4)}, fw) * step(0.78, rnd.x) * step(0.02, matP3.g))
    * broken * (1.0 - smoothstep(0.015, 0.04, fw));
  // Leaf tannin; dirt in low corners; weeds in the joints where lawn is near.
  float verge = mfVerge();
  float dirt = smoothstep(-0.02, 0.22, matP3.g + 0.6 * matP4.g);
  float stain = margin * (replaced ? 0.0 : age * dirt);
  col *= 1.0 + 0.05 * margin;
  col = mix(col, col * vec3(0.76, 0.72, 0.64), dirt * 0.36 + 0.50 * stain);
  float gap = max(joint, crack);
  // Silt fills the joints; grass finds the wet ones.
  vec3 fill = mix(vec3(0.120, 0.102, 0.080), ${v3(LAWN.base)} * 0.62, smoothstep(0.0, 0.10, matP3.g + 0.5 * matP2.g - 0.04) * (replaced ? 0.0 : verge));
  col = mix(col, fill, gap * 0.86);
  if (!replaced) col = mix(col, ${v3(LAWN.base)} * (0.7 + 0.8 * matP1.b), 0.75 * verge * tuft * smoothstep(0.20, 0.32, matP3.g + 0.6 * matP2.g));
  mfHeight += tilt - 0.004 * joint - 0.003 * crack;
  mfCavity = 0.6 * gap;
  mfRough = mix(0.84, 0.72, margin);
  mfPool = 0.15 + 0.7 * matP4.g + 0.8 * matP3.g + 0.6 * heave * (1.0 - f) * (1.0 - f) + 0.25 * joint;
  mfPorosity = 0.36;
  // The lawn creeps over both sides of the walk.
  if (!lot && verge > 0.0) mfOvergrow(col, (abs(uv.x) - 1.0) * 0.66 - 0.005 - 0.25 * (1.0 - verge), 0.05);
}

void mfDriveway(inout vec3 col, vec3 base, vec2 uv, vec3 N, int m) {
  vec2 w = vWorld.xz;
  float fw = max(length(fwidth(w)), 1e-4);
  matPavingRead(tPavingGrain, w);
  // A lot has no tracks, centre strip or sides of its own.
  bool lot = mfLot(uv);
  float across = lot ? 0.8 : abs(uv.x);
  float track = (1.0 - smoothstep(0.10, 0.46, abs(across - 0.52 + 0.2 * matP3.g))) * (0.8 + 1.1 * matP3.g);
  if (lot) track = 0.35 + matP3.g;
  float centre = lot ? 0.55 + 1.2 * matP3.g : 1.0 - smoothstep(0.0, 0.32, across);
  // Oil drips where cars stand: near the house end of the drive, between the tracks.
  float oil = smoothstep(0.02, 0.20, matP3.g + 0.7 * matP4.g) * centre;
  oil *= 0.5 + 0.5 * smoothstep(-0.02, 0.18, matP2.g);
  float open, seal;
  if (m == 21) {
    float age = clamp(0.5 + 1.2 * matP4.g, 0.0, 1.0);
    mfConcreteSurface(col, base, w, fw, age);
    vec2 grid = lot ? mat2(0.9996, -0.028, 0.028, 0.9996) * w / 3.6 : vec2(0.5, uv.y / 3.6);
    float slab = floor(grid.y) + 131.0 * floor(grid.x);
    float joint = mfCourse(grid.y + 0.002 * matP2.g, 0.0045, fwidth(grid.y));
    if (lot) joint = max(joint, mfCourse(grid.x + 0.002 * matP2.g, 0.0045, fwidth(grid.x)));
    float rnd = matHash(vec2(slab, floor(base.g * 53.0)));
    col *= 0.94 + 0.11 * rnd;
    matBlockCracks(0.55 * age + 0.4 * rnd, fw, open, seal);
    open = max(open, 0.7 * seal);
    col *= 1.0 - 0.07 * clamp(track, 0.0, 1.0);
    col = mix(col, col * vec3(0.47, 0.44, 0.40), oil * 0.55);
    vec3 fill = mix(vec3(0.130, 0.110, 0.084), ${v3(LAWN.base)} * 0.62, smoothstep(0.03, 0.12, matP3.g + 0.4 * matP2.g));
    col = mix(col, fill, joint * 0.8);
    col *= 1.0 - 0.6 * open;
    mfHeight += (rnd - 0.5) * 0.006 - 0.004 * joint - 0.003 * open;
    mfCavity = 0.5 * max(joint, open);
    mfRough = 0.84 - 0.25 * oil;
    mfPool = 0.17 + 0.8 * matP4.g + 0.8 * matP3.g + 0.14 * track + 0.25 * joint;
    mfPorosity = 0.36;
  } else if (m == 22) {
    float age = clamp(0.55 + 1.5 * matP4.g, 0.0, 1.0);
    mfHeight = 0.0;
    col = base * matAsphalt(age, mfHeight) * mix(vec3(0.94), vec3(1.14, 1.11, 1.06), age);
    matBlockCracks(age, fw, open, seal);
    open = max(open, 0.8 * matFatigue(smoothstep(0.5, 0.9, 0.35 * track + 1.4 * matP3.g + 0.9 * matP4.g + 0.45 * age), fw));
    col = mix(col, vec3(0.068, 0.063, 0.058) * (1.0 + 0.8 * matP1.r), 0.8 * seal);
    col *= 1.0 - 0.68 * open;
    col *= 1.0 - 0.38 * oil;
    mfHeight += 0.0012 * seal - 0.005 * open;
    mfCavity = 0.5 * open;
    mfRough = 0.86 - 0.2 * seal - 0.22 * oil;
    mfPool = 0.26 + 0.9 * matP4.g + 0.8 * matP3.g + 0.2 * track * age;
    mfPorosity = 0.45;
  } else {
    // Gravel: crushed limestone, compacted in the wheel tracks, loose with grass down the centre.
    float packed = clamp(0.25 + 0.6 * track + 0.9 * matP3.g + 0.6 * matP4.g, 0.0, 1.0);
    mfHeight = 0.0;
    // The fines are limestone dust, only a little darker than the stones, so a drive stays pale
    // (the 2026 captures).
    col = base * matGravel(packed, mfHeight) * mix(vec3(1.0), vec3(0.88, 0.86, 0.81), packed);
    mfHeight -= 0.010 * track;
    mfCavity = 0.25 * step(matP1.b, -0.16) * (1.0 - packed);
    mfRough = 0.94;
    mfPool = 0.24 + 0.6 * matP4.g + 0.7 * matP3.g + 0.22 * track;
    mfPorosity = 0.3;
    if (!lot) mfOvergrow(col, 0.16 * centre - 0.19, 0.04);
  }
  // Turf and dirt eat into both sides; a kerbless drive has no straight edge.
  if (!lot) mfOvergrow(col, (across - 1.0) * 1.5 + (m == 23 ? 0.10 : m == 22 ? 0.02 : 0.0), m == 23 ? 0.0 : 0.05);
}
#else
void mfWalk(inout vec3 col, vec3 base, vec2 uv, vec3 N, float dist) { mfConcreteSurface(col, base, vWorld.xz, 0.01, 0.5); }
void mfDriveway(inout vec3 col, vec3 base, vec2 uv, vec3 N, int m) { mfConcreteSurface(col, base, vWorld.xz, 0.01, 0.5); }
#endif

// Curbs, gutters and other cast-in-place concrete in world space.
void mfConcrete(inout vec3 col, vec3 base, vec2 uv, vec3 N, float dist) {
  vec2 w = abs(N.y) > 0.6 ? vWorld.xz : vec2(abs(N.x) > abs(N.z) ? vWorld.z : vWorld.x, vWorld.y);
  float fw = max(length(fwidth(w)), 1e-4);
  mfRough = 0.82;
  mfPorosity = 0.3;
  #ifdef STREET_PAVING
  matPavingRead(tPavingGrain, w);
  mfConcreteSurface(col, base, w, fw, clamp(0.55 + matP4.g, 0.0, 1.0));
  bool level = abs(N.y) > 0.6;
  // Kerbs carry metres along in uv.x and up to 0.4 across the face or the top in uv.y.
  if (uv.y >= -0.01 && uv.y <= 0.45 && !mfLot(uv)) {
    // Contraction joints every 3 m, chipped arrises, road grime and tyre scuffs low down.
    float along = uv.x / 3.0;
    float joint = mfCourse(along + 0.002 * matP2.g, 0.0032, fwidth(along)) * step(0.25, matHash(vec2(floor(along + 0.5), 3.0)));
    float arris = level ? uv.y : 0.20 - uv.y;
    float chip = smoothstep(0.0, 0.012, 0.17 * max(0.0, matP3.g + 0.8 * matP2.g - 0.02) + 0.03 * matP1.g - max(arris, 0.0)) * (1.0 - smoothstep(0.02, 0.06, fw));
    col = mix(col, vec3(0.245, 0.218, 0.182) * (1.0 + 1.1 * matP1.b), 0.75 * chip);
    if (level) {
      // Square tops are 0.2 wide, rolled ones 0.4; the verge hangs over the back edge.
      float verge = mfVerge();
      if (verge > 0.0) mfOvergrow(col, uv.y - (N.y > 0.985 ? 0.165 : 0.365) - 0.2 * (1.0 - verge), 0.08);
      mfPool = 0.1;
    } else {
      float grime = 1.0 - smoothstep(0.03, 0.21 + 0.25 * matP3.g + 0.15 * matP2.g, uv.y);
      float scuff = smoothstep(0.12, 0.24, matP3.g + 0.4 * matP4.g) * (1.0 - smoothstep(0.03, 0.14, uv.y));
      col = mix(col, col * vec3(0.50, 0.45, 0.38), grime * 0.85);
      col = mix(col, vec3(0.07), scuff * 0.4);
    }
    col = mix(col, vec3(0.085, 0.076, 0.064), joint * 0.7);
    mfHeight -= 0.003 * joint + 0.006 * chip;
    mfCavity = 0.5 * joint + 0.2 * chip;
    // The sun rakes along a kerb face: keep its grain from sparkling.
    if (!level) mfHeight *= 0.25;
  } else if (level) {
    // Flat work: gutter pans and pads collect silt, grit and leaf stains.
    float silt = clamp(0.42 + 1.6 * matP3.g + 0.5 * matP2.g, 0.0, 1.0);
    col = mix(col, col * vec3(0.72, 0.67, 0.58), silt * 0.55);
    mfPool = 0.26 + 0.8 * matP3.g + 0.7 * matP4.g;
  }
  #else
  if (abs(N.y) <= 0.6) {
    // Foundation and wall faces keep their fitted colour: only fine variation, no blotches.
    float close = 1.0 - smoothstep(0.004, 0.03, fw);
    col = base * (0.98 + 0.10 * (mfNoise(w * 23.0 + 3.0) - 0.5) * close + 0.06 * (mfNoise(w * 1.3) - 0.5));
    float h = mfWallHeight(uv);
    col *= 1.0 - (0.04 + 0.08 * mfWear) * mfStreaks(w.x, h, 13.0);
    // Siding hangs 2 cm proud of the foundation (0 is its bottom edge) and shades the top of it.
    if (h <= 0.0 && h > -0.12) {
      float reach = 0.012 + min(mfWallShadow(N, 0.02), 0.1);
      col *= 1.0 - 0.42 * (1.0 - smoothstep(reach * 0.6, reach, -h));
    }
  } else {
    mfConcreteSurface(col, base, w, fw, mfNoise(w * 0.08 + 1.0) * 0.7);
    float silt = smoothstep(0.4, 0.8, mfNoise(w * 0.7 + 2.0));
    col = mix(col, col * vec3(0.70, 0.66, 0.58), silt * 0.4);
    mfPool = 0.35 + 0.4 * silt;
  }
  #endif
}

void mfMulch(inout vec3 col, vec3 base) {
  vec2 w = vWorld.xz;
  float fw = max(length(fwidth(w)), 1e-4);
  float detail = 1.0 - smoothstep(0.006, 0.04, fw);
  // Shredded hardwood: elongated chips in random directions over dark soil.
  float a = mfNoise(w * 3.0) * 6.283;
  vec2 dir = vec2(cos(a), sin(a));
  vec2 q = vec2(dot(w, dir), dot(w, vec2(-dir.y, dir.x)));
  float chips = mfNoise(q * vec2(12.0, 45.0)) * 0.6 + mfNoise(w * 30.0 + 3.0) * 0.4;
  float gaps = smoothstep(0.32, 0.18, chips);
  vec3 chip = base * (0.78 + 0.5 * chips) * mix(vec3(1.0), vec3(1.1, 1.0, 0.85), smoothstep(0.6, 0.9, mfNoise(w * 6.0)));
  col = mix(base * (0.9 + 0.2 * mfNoise(w * 2.7)), mix(chip, base * 0.32, gaps), detail);
  mfHeight = 0.008 * (chips - 0.5) * detail;
  mfCavity = 0.5 * gaps * detail;
  mfRough = 0.95;
  mfPorosity = 0.4;
}

// Soiling film of a lived-in wall (the 2026 captures): dust, pollen and traffic film grey and
// darken it unevenly in metre-scale clouds, heaviest in the splash zone near the ground and in
// the sheltered band under the eave that rain never rinses. White walls go warm grey; colours
// lose part of their saturation. h: height above the wall base (99 when unknown); e: distance
// below the eave in metres.
void mfSoil(inout vec3 col, vec2 wp, float h, float e, float wear) {
  float low = h < 90.0 ? 1.0 - smoothstep(0.0, 1.3 + 0.9 * wear, h) : 0.0;
  float sheltered = (1.0 - smoothstep(0.06, 0.5 + 0.5 * wear, e)) * smoothstep(0.0, 0.04, e);
  float cloud = mfNoise(wp * vec2(0.42, 0.75) + 21.0);
  float soil = clamp(wear * (0.42 + 0.36 * cloud + 0.5 * low + 0.65 * sheltered), 0.0, 0.85);
  vec3 film = mix(vec3(dot(col, MF_LUMA)), col, 0.62) * vec3(0.86, 0.845, 0.80);
  col = mix(col, film, soil);
}

// Weathering shared by walls, by the building's wear: splashback grime at the base, runoff
// below the eave, mildew on north faces, faded and chalky paint where the sun reaches
// ('painted' 0..1), flaking on timber worn past 'flakesFrom'. Also leaves mfRunoff for the rain.
void mfWallWeather(inout vec3 col, vec2 uv, vec3 N, float painted, float flakesFrom) {
  float wear = mfWear;
  float h = mfWallHeight(uv);
  vec2 wp = vec2(abs(N.x) > abs(N.z) ? vWorld.z : vWorld.x, vWorld.y);
  float along = wp.x;
  if (h < 90.0) {
    // Rain throws soil 10 to 40 cm up the wall: densest at the bottom, ending in fine spatter.
    float top = 0.14 + 0.26 * wear + 0.12 * mfNoise(vec2(along * 1.3, 4.0));
    float splash = (1.0 - smoothstep(0.0, top, h)) * (0.2 + 0.5 * wear);
    float speck = smoothstep(0.35, 0.75, mfNoise(wp * vec2(37.0, 43.0)));
    col = mix(col, col * vec3(0.66, 0.60, 0.52), splash * (0.6 + 0.4 * speck));
  }
  // Runoff from the eave and gutter: a few narrow tails of varying length, longer on old houses.
  float e = vEaveDistance;
  float s = smoothstep(0.62, 0.9, mfNoise(vec2(along * 1.7, 1.0)) * 0.6 + mfNoise(vec2(along * 19.0, 3.0)) * 0.4);
  float tail = mix(0.35, 2.4, mfNoise(vec2(along * 0.9, 2.0))) * (0.45 + 0.8 * wear);
  float drip = s * (1.0 - smoothstep(0.1, tail, e)) * smoothstep(0.0, 0.06, e);
  col *= 1.0 - drip * (0.04 + 0.2 * wear);
  mfRunoff = s * (1.0 - smoothstep(0.2, 1.0 + 2.0 * tail, e));
  // Mildew and algae on shaded north walls, thickest low down.
  float north = smoothstep(0.25, 0.85, -N.z);
  if (north > 0.0) {
    float low = h < 90.0 ? 1.0 - smoothstep(0.0, 1.6, h) : 0.0;
    float m = smoothstep(0.42, 0.8, mfNoise(wp * vec2(0.8, 1.6) + 5.0) + 0.3 * low);
    col = mix(col, col * vec3(0.74, 0.81, 0.68), north * m * wear * 0.6);
  }
  if (painted > 0.0) {
    float sunny = clamp(0.6 * N.z + 0.35 * abs(N.x) + 0.25, 0.0, 1.0);
    float fade = painted * wear * sunny;
    float l = dot(col, MF_LUMA);
    col = mix(col, mix(vec3(l), col, 0.55) * 1.1 + 0.025, fade * 0.55);
    mfRough = mix(mfRough, 0.92, fade);
  }
  mfSoil(col, wp, h, e, wear);
  if (wear > flakesFrom) {
    // Old paint lets go in flakes a few centimetres long that follow the boards, in patches
    // that spread as it ages. Vinyl and factory finishes fade instead.
    float patches = mfNoise(wp * vec2(0.7, 1.1) + 9.0) + 0.11 * (1.0 - smoothstep(0.0, 1.2, h));
    float flakes = mfNoise(wp * vec2(9.0, 41.0)) * 0.6 + mfNoise(wp * vec2(27.0, 90.0)) * 0.4;
    float peel = smoothstep(0.86, 0.97, patches * 0.62 + flakes * 0.55 + 0.35 * (wear - 0.6)) * painted;
    col = mix(col, mix(vec3(0.34, 0.31, 0.27), col, 0.35) * (0.75 + 0.5 * flakes), peel * 0.38);
    mfHeight -= 0.0008 * peel;
  }
}

// The material chain hook: true when this chunk handled material m.
bool matFacade(int m, inout vec3 col, vec3 base, vec2 uv, vec3 N, float dist, float wallSun) {
  #ifdef MAT_OFF
  return false;
  #endif
  // Blended brick (houses.js BLENDED_BRICK) is brick in everything but the spread of its tones.
  bool blend = m == 39;
  if (blend) m = 1;
  // Distant facades sit well beyond every micro-detail fade; keep macro tinting without heavy noise ALU.
  if (dist > 180.0 && ((m >= 1 && m <= 8) || m == 12 || m == 13 || m == 20 || m == 24)) {
    col = base;
    mfAlbedo = base;
    mfRough = m == 13 ? 0.45 : m == 2 || m == 7 ? 0.58 : 0.85;
    mfPorosity = (m == 1 || m == 20 || m == 3 || m == 6 || m == 12 || m == 24) ? 0.28 : 0.1;
    mfActive = true;
    return true;
  }
  float course = m == 2 ? mfLapCourse(uv.x) : 0.0;
  // Faces written without uvs carry (0, 0): map them in world space at absolute height.
  if (length(fwidth(uv)) < 1e-7) uv = abs(N.y) > 0.6 ? vWorld.xz : vec2(abs(N.x) > abs(N.z) ? vWorld.z : vWorld.x, vWorld.y);
  mfWear = matWearAt(vWorld, N);
  if (m == 1 || m == 20) mfBrick(col, base, uv, N, m == 20, blend, dist);
  else if (m == 2) mfLapSiding(col, base, uv, N, wallSun, course);
  else if (m == 3) mfStone(col, base, uv);
  else if (m == 4) mfStucco(col, base, uv);
  else if (m == 5) mfMetalRibs(col, base, uv);
  else if (m == 6) mfBlock(col, base, uv);
  else if (m == 7) mfBoardBatten(col, base, uv, N, wallSun);
  else if (m == 8) mfShingles(col, base, uv, N);
  else if (m == 13) mfMetalRoof(col, base, uv, 0.45);
  else if (m == 12) mfConcrete(col, base, uv, N, dist);
  else if (m == 21 || m == 22 || m == 23) mfDriveway(col, base, uv, N, m);
  else if (m == 24) mfWalk(col, base, uv, N, dist);
  else if (m == 35) mfMulch(col, base);
  else return false;
  bool wall = (m >= 1 && m <= 7) || m == 20 || (m == 12 && abs(N.y) <= 0.6);
  #ifdef STREET_PAVING
  wall = wall && m != 12;
  #endif
  if (wall && abs(N.y) < 0.6) mfWallWeather(col, uv, N, m == 2 ? 0.8 : m == 7 ? 1.0 : m == 4 ? 0.6 : m == 5 ? 0.5 : m == 6 ? 0.25 : 0.0,
    m == 7 ? 0.6 : m == 2 && course < 0.14 ? 0.82 : 2.0);
  #ifdef STREET_PAVING
  if (m == 12 || (m >= 21 && m <= 24)) {
    vec2 groundUV = (vWorld.xz - uGroundBounds.xy) / uGroundBounds.zw;
    float sun = clamp((texture(tGroundShade, clamp(groundUV, 0.0, 1.0)).r - 0.41) / 0.59, 0.0, 1.0);
    if (any(lessThan(groundUV, vec2(0))) || any(greaterThan(groundUV, vec2(1)))) sun = 1.0;
    col *= mix(vec3(0.54, 0.60, 0.68), vec3(1.0), sun);
    mfHeight += 0.1; // matFacadeSurface skips heights of zero and less
  }
  #endif
  mfActive = true;
  return true;
}

// Before lighting: rain wetting, puddles on paving, and the bumped normal for the host's
// lighting. Called in uniform control flow (screen derivatives).
vec3 matFacadeSurface(inout vec3 col, vec3 N, vec3 V, float dist) {
  #ifdef MAT_OFF
  return N;
  #endif
  float height = mfActive ? mfHeight : 0.0;
  vec3 bumped = N;
  if (mfLapTilt != 0.0) bumped = normalize(N + vec3(0.0, mfLapTilt, 0.0));
  else if (dist < 120.0 && height > 1e-5)
    bumped = matBump(N, vWorld, height * (1.0 - smoothstep(60.0, 120.0, dist)));
  if (!mfActive) return N;
  col *= 1.0 - 0.45 * mfCavity * mfCavity;
  float wet = clamp(uWetness, 0.0, 1.0);
  if (wet > 0.001) {
    if (mfPool >= 0.0) {
      float f0 = mfF0;
      mfPuddle = matWetness(col, mfRough, f0, mfPorosity, mfPool, dist);
      bumped = normalize(mix(bumped, N, mfPuddle));
      bumped = matWaterNormal(bumped, vWorld.xz, mfPuddle, dist);
    } else {
      // Roofs take the full rain, walls mostly the splash zone and runoff, eaves shelter.
      // Rain soaks roofs fully; walls get the blown rain away from the eaves and dark
      // streaks where the gutters and eaves shed water.
      float roof = smoothstep(0.2, 0.5, N.y);
      float shelter = 1.0 - smoothstep(0.15, 1.6, vEaveDistance);
      float exposure = mix(0.3 * (1.0 - shelter), 1.0, roof);
      float soak = wet * max(exposure, 0.95 * mfRunoff * (1.0 - roof));
      col *= 1.0 - max(mfPorosity, 0.22 * (1.0 - roof)) * soak;
      mfRough = mix(mfRough, min(mfRough, 0.3), soak * 0.8);
      mfExposure = soak;
    }
  }
  // Snow and frost: light cover is rime on exposed tops, deeper cover fills roofs and
  // ledges and drifts thin on steep pitches and under the eaves.
  float snow = clamp(uSnow, 0.0, 1.0);
  if (snow > 0.001) {
    float up = smoothstep(0.3, 0.75, N.y) * (1.0 - 0.8 * (1.0 - smoothstep(0.1, 0.9, vEaveDistance)));
    float drift = mfNoise(vWorld.xz * 0.35) * 0.5 + mfNoise(vWorld.xz * 1.7) * 0.3 + mfNoise(vWorld.xz * 7.0) * 0.2;
    float cover = up * smoothstep(0.0, 0.35, snow * 1.3 - 0.45 * (1.0 - drift) - 0.15);
    float frost = up * smoothstep(0.0, 0.2, snow) * (1.0 - cover);
    col = mix(col, vec3(0.80, 0.85, 0.92) * (0.93 + 0.1 * drift), cover);
    col = mix(col, mix(col, vec3(0.74, 0.79, 0.86), 0.6), frost * (0.5 + 0.5 * mfNoise(vWorld.xz * 23.0)));
    mfRough = mix(mfRough, 0.7, max(cover, frost));
    mfMetal *= 1.0 - max(cover, frost);
    mfCavity *= 1.0 - cover;
    if (mfPool >= 0.0) mfPuddle *= 1.0 - cover;
  }
  return bumped;
}

// After lighting: sun glints and sky reflection through the specular layer.
vec3 matFacadeSheen(vec3 col, vec3 N, vec3 V, float direct, float diffuse, float skyOpen, float dist) {
  #ifdef MAT_OFF
  return col;
  #endif
  if (!mfActive) return col;
  float nv = max(dot(N, V), 1e-3);
  vec3 f0 = mix(vec3(mfF0), mfAlbedo, mfMetal);
  float fres = pow(1.0 - nv, 5.0);
  vec3 F = f0 + (1.0 - f0) * fres;
  float sunAmount = direct * (1.0 - 0.82 * diffuse);
  col *= 1.0 - 0.6 * mfMetal;
  col += vec3(1.0, 0.96, 0.9) * 0.62 * F * matGGX(N, V, uSunDir, mfRough) * sunAmount;
  float gloss = 1.0 - clamp(mfRough, 0.0, 1.0);
  gloss *= gloss * gloss;
  if (gloss * max(F.r, max(F.g, F.b)) < 0.003) return col;
  vec3 R = reflect(-V, N);
  vec3 env = matEnvironment(R, mfRough, matSky(R, mfRough));
  env = mix(env, uHorizon * vec3(0.20, 0.23, 0.20), 0.85 * matSkyline(R, mfRough));
  // Walls leave out the two loops for puddles, which cost them about 2 ms a frame just by being in
  // the program, wet or dry. Their wet steps and porches still mirror the sky.
  #if !defined(MAT_WALLS) && !defined(MAT_NO_PUDDLE_BLOCK)
  if (mfPuddle > 0.02 && dist < 44.0) env = puddleBlock(vWorld + vec3(0.0, 0.02, 0.0), R, env, dist);
  #endif
  env *= mix(0.45, 1.0, skyOpen) * (1.0 - 0.85 * uNight) * (1.0 - 0.6 * mfCavity);
  vec3 k = clamp(F * gloss, 0.0, 1.0);
  vec3 lit = mfMetal > 0.0 ? col + env * k * mfMetal + (env - col) * k * (1.0 - mfMetal) : mix(col, env, k);
  #ifndef MAT_WALLS
  // Night: lamps and headlights in wet paving.
  if (mfPool >= 0.0 && uNight > 0.02) lit += matLampStreaks(vWorld, N, V, mfRough, clamp(uWetness, 0.0, 1.0) * uNight);
  #endif
  return lit;
}
`;
