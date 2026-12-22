// Finishes shared by every paved surface: the road ribbons (mat-road.js), lots and service ways on
// the ground tiles (mat-ground.js) and the street kit's drives, walks and kerbs (mat-facade.js).
// All of them read the one tile of paving-texture.js at four scales, turned against each other, so
// stones stay sharp underfoot, stains and wear run from a hand to a block wide, and nothing repeats.
// Mip maps fade every scale by itself, so nothing shimmers.
//
// Host contract: NOISE_GLSL and MAT_PBR_GLSL first; call matPavingRead() once, in uniform control
// flow, before anything else here. Every symbol starts with `mat`.
import { PAVING_CRACK } from './paving-texture.js';

const TILE = 512;
const SCALES = [1.07, 2.9, 17.3, 211]; // metres per tile
/** Metres of signed distance per unit of the crack channel, at each scale. */
export const CRACK = SCALES.map((m) => (2 * PAVING_CRACK * m) / TILE);

export const MAT_PAVING_GLSL = /* glsl */ `
// Zero-centred tiles: r aggregate, g fractal noise, b crushed stone, a signed crack distance.
vec4 matP1 = vec4(0.0), matP2 = vec4(0.0), matP3 = vec4(0.0), matP4 = vec4(0.0);
void matPavingRead(sampler2D tile, vec2 w) {
  matP1 = texture(tile, w / ${SCALES[0].toFixed(2)}) - 0.5;
  matP4 = texture(tile, mat2(0.28, 0.96, -0.96, 0.28) * w / ${SCALES[3].toFixed(1)}) - 0.5;
  #ifndef MAT_OFF
  matP2 = texture(tile, mat2(0.8, 0.6, -0.6, 0.8) * w / ${SCALES[1].toFixed(2)}) - 0.5;
  // The block cracks bend a little with the broad noise. Their tile is turned by the angle of a 5-12-13
  // triangle: along a street that runs with the compass, as nearly all do, it only lines up after 225 m.
  matP3 = texture(tile, mat2(0.9231, 0.3846, -0.3846, 0.9231) * w / ${SCALES[2].toFixed(1)} + 0.11 * matP4.g) - 0.5;
  #endif
}
// The same inside a branch, with the screen steps of w taken outside it.
void matPavingReadGrad(sampler2D tile, vec2 w, vec2 dx, vec2 dy) {
  const mat2 m2 = mat2(0.8, 0.6, -0.6, 0.8), m3 = mat2(0.9231, 0.3846, -0.3846, 0.9231), m4 = mat2(0.28, 0.96, -0.96, 0.28);
  matP1 = textureGrad(tile, w / ${SCALES[0].toFixed(2)}, dx / ${SCALES[0].toFixed(2)}, dy / ${SCALES[0].toFixed(2)}) - 0.5;
  matP4 = textureGrad(tile, m4 * w / ${SCALES[3].toFixed(1)}, m4 * dx / ${SCALES[3].toFixed(1)}, m4 * dy / ${SCALES[3].toFixed(1)}) - 0.5;
  #ifndef MAT_OFF
  matP2 = textureGrad(tile, m2 * w / ${SCALES[1].toFixed(2)}, m2 * dx / ${SCALES[1].toFixed(2)}, m2 * dy / ${SCALES[1].toFixed(2)}) - 0.5;
  matP3 = textureGrad(tile, m3 * w / ${SCALES[2].toFixed(1)} + 0.11 * matP4.g, m3 * dx / ${SCALES[2].toFixed(1)}, m3 * dy / ${SCALES[2].toFixed(1)}) - 0.5;
  #endif
}

// Jagged offset of a line drawn by hand or by frost, metres.
float matJag() { return 0.034 * matP2.g + 0.010 * matP1.g; }
// A thin open crack at signed distance d: a few millimetres, wider where the edges have spalled.
float matCrack(float d, float fw) {
  return matBand(abs(d + matJag()), 0.0022 + 0.010 * max(0.0, matP2.g + 0.04), fw);
}
// Poured sealant over a crack: a hand's width at most, thin and starved in places.
float matSeal(float d, float fw) {
  return matBand(abs(d + 0.6 * matJag()) + 0.007 * matP1.r, max(0.006, 0.021 + 0.055 * matP3.g + 0.02 * matP2.g), fw);
}
// Shrinkage cracks: the net of wandering lines, broken up so that few blocks close. 'age' 0..1.
void matBlockCracks(float age, float fw, out float open, out float seal) {
  float d = matP3.a * ${CRACK[2].toFixed(4)};
  float here = smoothstep(0.02, 0.09, 0.9 * matP4.g + 0.30 * age - 0.21 + 0.25 * matP3.g);
  float poured = smoothstep(-0.02, 0.02, matP4.a);
  seal = matSeal(d, fw) * here * poured * (1.0 - smoothstep(0.05, 0.14, fw));
  open = matCrack(d, fw) * here * (1.0 - poured) * (1.0 - smoothstep(0.03, 0.09, fw));
}
// Hairline map cracks of old concrete, two or three feet apart, inside 'zone' 0..1.
float matMapCracks(float zone, float fw) {
  float d = matP2.a * ${CRACK[1].toFixed(4)};
  return matBand(abs(d + 0.6 * matJag()), 0.0016 + 0.006 * max(0.0, matP3.g + 0.1), fw) * smoothstep(0.0, 0.10, zone + matP3.g + 0.4 * matP2.g) * (1.0 - smoothstep(0.012, 0.045, fw));
}
// Fatigue ("alligator") cracking, a hand to a foot across, inside 'zone' 0..1.
float matFatigue(float zone, float fw) {
  if (zone <= 0.0 || fw > 0.016) return 0.0;
  float a = matBand(abs(matP1.a * ${CRACK[0].toFixed(4)} + 0.006 * matP1.g), 0.0016 + 0.002 * zone, fw);
  float b = matBand(abs(matP2.a * ${CRACK[1].toFixed(4)} + 0.5 * matJag()), 0.0022 + 0.003 * zone, fw);
  return max(a * smoothstep(0.25, 0.7, zone), b) * zone * (1.0 - smoothstep(0.006, 0.016, fw));
}

// Hand-wide mottling. The two small tiles are weighted by the stones of the large ones, which break up
// their own metre-wide grid: a car park seen from a roof would show it as a weave.
float matMottle() { return 0.30 * matP2.g * (0.5 + 4.0 * matP4.r) + 1.1 * matP1.g * matP3.r; }

// Asphalt: how much paler or darker than its street, from the stones up to the block. 'age' 0 fresh
// binder over the stones, 1 bleached with the stones standing proud. Adds to 'height' (metres).
float matAsphalt(float age, inout float height) {
  float stones = matP1.r + 0.35 * matP2.r;
  height += stones * (0.0016 + 0.0022 * age);
  // Hand-wide mottling carries most of the look from standing height; the broad tones stay faint.
  float mottle = 0.24 * matP4.g + 0.17 * matP3.g + matMottle();
  return (1.0 + stones * (0.80 + 0.80 * age)) * (1.0 + mottle);
}
// Chip seal: single-size angular chips standing in the binder.
float matChips(float bleed, inout float height) {
  float chips = matP1.b + 0.25 * matP2.b;
  height += chips * 0.006 * (1.0 - bleed);
  return (1.0 + chips * 0.95 * (1.0 - 0.8 * bleed)) * (1.0 + 0.24 * matP4.g + 0.20 * matP3.g);
}
// Concrete: cement paste with fine sand and pits, stained and worn in clouds.
vec3 matConcrete(float age, inout float height) {
  float sand = matP1.r + 0.25 * matP2.r;
  float pits = smoothstep(0.30, 0.44, -matP1.b - 0.12 * matP2.g) * (0.4 + 0.6 * age);
  height += 0.0007 * sand - 0.0022 * pits;
  float cloud = 0.13 * matP4.g + 0.11 * matP3.g + 0.65 * matMottle();
  vec3 tone = vec3(1.0 + sand * (0.20 + 0.32 * age) + cloud) * (1.0 - 0.34 * pits);
  // Damp and leaf stains run brown, bleached areas a little cool.
  return tone * mix(vec3(1.0), vec3(0.90, 0.865, 0.80), smoothstep(0.05, 0.40, -0.75 * matP3.g - 0.5 * matP4.g + 0.75 * matP2.g + 0.3 * matP1.g) * (0.35 + 0.65 * age));
}
// Crushed limestone. 'packed' 0 loose on the crown and edges, 1 fines pressed in the wheel tracks.
float matGravel(float packed, inout float height) {
  float loose = 1.0 - 0.72 * packed;
  float stones = matP1.b + 0.55 * matP2.b * (1.0 - 0.6 * packed);
  height += stones * 0.0085 * loose;
  // The gaps hold pale limestone dust: they never go as dark as the stones go bright, and the average stays.
  float relief = (stones * (stones < 0.0 ? 0.85 : 1.6) - 0.045) * loose;
  return (1.0 + relief + 0.35 * matP1.r * packed) * (1.0 + 0.20 * matP4.g + 0.20 * matP3.g + matMottle());
}

// Street pavers: courses laid across the street, settled out of line. Every brick has its own colour,
// twist and tilt, worn corners and sand or grass between. Sets matBrickH (metres) and matBrickGap.
float matBrickH = 0.0, matBrickGap = 0.0;
vec3 matBrick(vec2 uv, float worn) {
  const vec2 size = vec2(0.216, 0.101);
  vec2 q = uv + vec2(0.05 * matP3.g + 0.02 * matP4.g, 0.10 * matP3.g + 0.012 * matP2.g);
  vec2 course = q / size;
  vec2 span = max(fwidth(uv) / size, vec2(0.003));
  float row = floor(course.y);
  course.x += 0.5 * mod(row, 2.0) + 0.16 * (matHash(vec2(row, 5.0)) - 0.5);
  vec2 cell = floor(course), f = fract(course) - 0.5;
  float kiln = matHash(cell + 40.0), other = matHash(cell + vec2(71.0, 13.0));
  float detail = 1.0 - smoothstep(0.45, 1.25, max(span.x, span.y));
  // A slightly different size, place and twist for each brick, then its rounded, chipped outline.
  vec2 at = (f + vec2(0.030 * (kiln - 0.5), 0.085 * (other - 0.5)) + vec2(-0.11 * f.y, 0.42 * f.x) * 0.13 * (other - kiln)) * size;
  vec2 room = abs(at) - (0.5 * size - vec2(0.0052 + 0.002 * kiln, 0.0056 + 0.002 * other) - 0.010);
  float rim = length(max(room, 0.0)) + min(max(room.x, room.y), 0.0) - 0.010 + 0.006 * max(0.0, matP2.g + 0.3 * matP1.g);
  float blur = 0.0016 + 0.5 * max(span.x * size.x, span.y * size.y);
  float body = 1.0 - smoothstep(-blur, blur, rim);
  vec3 clay = mix(vec3(0.375, 0.205, 0.158), vec3(0.268, 0.152, 0.122), kiln);
  clay = mix(clay, vec3(0.165, 0.118, 0.104), step(0.86, other));       // overburnt
  clay = mix(clay, vec3(0.455, 0.325, 0.262), step(other, 0.13) * 0.8); // pale, dusted with lime
  clay *= 1.0 + 0.50 * matP1.r + 0.35 * matP2.g;
  // Fifty years of dust and tyres pull the tops together in the wheel tracks.
  clay = mix(clay, vec3(0.330, 0.232, 0.188) * (1.0 + 0.4 * matP1.r), 0.28 + 0.24 * worn);
  vec3 joint = mix(vec3(0.150, 0.124, 0.098), vec3(0.125, 0.150, 0.060), smoothstep(0.02, 0.20, matP3.g + 0.8 * matP4.g - 0.35 * worn));
  joint *= 1.0 + 0.7 * matP1.b;
  vec3 near = mix(joint, clay, body);
  vec3 far = vec3(0.292, 0.196, 0.157);
  matBrickGap = (1.0 - body) * detail;
  matBrickH = detail * (body * (0.0055 + 0.0055 * (kiln - 0.5) + dot(f, vec2(other - 0.5, kiln - 0.5)) * 0.011) + 0.0007 * matP1.r);
  return mix(far, near, detail) * (1.0 + 0.36 * matP3.g + 0.26 * matP4.g);
}

// The broken margin of a surface without a kerb. 'e' is metres inside the nominal edge (negative
// beyond it), 'loose' how far it frays (metres). Returns metres inside the real edge.
float matFray(float e, float loose, float fw) {
  float hold = 1.0 - smoothstep(0.06, 0.16, fw);
  return e + loose * mix(1.0, 0.35 + 2.1 * matP3.g + 1.0 * matP2.g + 0.55 * matP1.b, hold);
}
`;
