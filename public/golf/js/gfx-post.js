// Shared camera look for both frame pipelines: ACES filmic tone mapping with an exact
// inverse (the city's display-referred frame expands back to scene light, so exposure and
// bloom act on real highlights and an unexposed frame returns unchanged), and a restrained
// photographic grade. postParameters() turns the weather into those settings. Pure: no
// DOM, no three.js.
import { hourLight } from './hour-light.js';
import { weatherFraction } from './gfx-atmosphere.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/**
 * The clear-day camera grade, fitted to the Chillicothe Street View photos with the audit's
 * pixel metrics (mean and ground luminance, saturation, contrast). These are the knobs to
 * retune when scene colours change. The sky palette in terrain.js is stored as photo
 * colours and inverted through this grade, so the sky stays on its photographs when they move.
 */
export const DAY_GRADE = Object.freeze({
  // Scene light ahead of tone mapping, both pipelines (the WebGPU meter's target scales with it).
  // A little over 1: sunlit lawns and walls were dim against the photos; roads move ~3 levels.
  exposure: 1.04,
  // Display-space saturation of a clear day (the street photos are a little muted).
  saturation: .9,
  // Film S-curve strength round the pivot (display value).
  contrast: .44,
  pivot: .435,
  // Corner darkening. Street View frames have next to none.
  vignette: .07,
});

// What clear Missouri summer air takes from the light of far things, per metre (r, g, b), and gives
// back in the colour of the sky at the horizon: every material's haze (terrain.js aerialHaze). Black
// against the sky keeps a fiftieth of its contrast at 3.912 / extinction: 26 km in green. Blue goes
// first, so distance turns gently blue; a stronger blue made blue hills of far farmland.
export const AERIAL_EXTINCTION = Object.freeze([1.23e-4, 1.5e-4, 1.9e-4]);
export const EXTINCTION_GLSL = `vec3(${AERIAL_EXTINCTION.map(v => v.toExponential(2)).join(', ')})`;
/** The share of the haze (vec3) in materials that three.js fogs, with scene.fog as the ground fog. */
export const FOG_FACTOR_GLSL = `1.0 - exp(-vFogDepth * (${EXTINCTION_GLSL} + fogDensity * fogDensity * vFogDepth))`;

// Narkowicz's ACES fit: y = x(ax+b) / (x(cx+d)+e).
export const ACES = Object.freeze({ a: 2.51, b: .03, c: 2.43, d: .59, e: .14 });
// The brightest display value the inverse expands; 5x scene white.
export const INVERSE_LIMIT = .985;

export function aces(x) {
  const { a, b, c, d, e } = ACES;
  return Math.min(1, Math.max(0, x * (a * x + b) / (x * (c * x + d) + e)));
}
export function acesInverse(y0) {
  const { a, b, c, d, e } = ACES;
  const y = Math.min(INVERSE_LIMIT, Math.max(0, y0));
  const A = a - c * y, B = b - d * y;
  return (-B + Math.sqrt(B * B + 4 * A * e * y)) / (2 * A);
}

// Bloom brightness: luminance, with the strongest channel given only a partial say. Judged on
// the strongest channel alone, the clear sky's saturated blue (near full scale before tone
// mapping) glowed onto dark trunks, poles, wires and fascia seen against it. Lamps, headlights
// and saturated signs at night still pass the lower night threshold.
export const BLOOM_CHANNEL = .28;
export function bloomLevel([r, g, b]) {
  return Math.max(.2126 * r + .7152 * g + .0722 * b, BLOOM_CHANNEL * Math.max(r, g, b));
}

export const ACES_WGSL = /* wgsl */ `
fn bloomLevel(c: vec3f) -> f32 {
  return max(dot(c, vec3f(.2126, .7152, .0722)), ${BLOOM_CHANNEL} * max(c.r, max(c.g, c.b)));
}
fn aces(x: vec3f) -> vec3f {
  return clamp(x * (${ACES.a} * x + ${ACES.b}) / (x * (${ACES.c} * x + ${ACES.d}) + ${ACES.e}), vec3f(0.), vec3f(1.));
}
fn acesInverse(y0: vec3f) -> vec3f {
  let y = clamp(y0, vec3f(0.), vec3f(${INVERSE_LIMIT}));
  let a = ${ACES.a} - ${ACES.c} * y;
  let b = ${ACES.b} - ${ACES.d} * y;
  return (-b + sqrt(b * b + 4. * a * ${ACES.e} * y)) / (2. * a);
}`;

export const ACES_GLSL = /* glsl */ `
float bloomLevel(vec3 c) {
  return max(dot(c, vec3(.2126, .7152, .0722)), ${BLOOM_CHANNEL} * max(c.r, max(c.g, c.b)));
}
vec3 aces(vec3 x) {
  return clamp(x * (${ACES.a} * x + ${ACES.b}) / (x * (${ACES.c} * x + ${ACES.d}) + ${ACES.e}), 0., 1.);
}
vec3 acesInverse(vec3 y0) {
  vec3 y = clamp(y0, 0., ${INVERSE_LIMIT});
  vec3 a = ${ACES.a} - ${ACES.c} * y;
  vec3 b = ${ACES.b} - ${ACES.d} * y;
  return (-b + sqrt(b * b + 4. * a * ${ACES.e} * y)) / (2. * a);
}`;

// grade: saturation, contrast, vignette, pivot; tone: highlight tint (rgb);
// tint: white balance (rgb); shadowTint: added to the darker tones (rgb).
const GRADE_BODY = `
  var c = toSrgb(max(colour * look.tint.rgb, vec3f(0.)));
  c = c + look.grade.y * c * (c - look.grade.w) * (1. - c);
  let l = dot(c, vec3f(.2126, .7152, .0722));
  c = mix(vec3f(l), c, look.grade.x);
  c += look.shadowTint.rgb * (smoothstep(0., .1, l) - smoothstep(.1, .5, l));
  c += look.tone.rgb * smoothstep(.55, 1., l);
  let v = (uv - .5) * vec2f(1., .78);
  c *= 1. - look.grade.z * smoothstep(.05, .45, dot(v, v));
  return clamp(c, vec3f(0.), vec3f(1.));`;

export const GRADE_WGSL = /* wgsl */ `
struct Look { grade: vec4f, tone: vec4f, bloom: vec4f, lens: vec4f, tint: vec4f, shadowTint: vec4f };
fn toSrgb(c: vec3f) -> vec3f {
  return select(1.055 * pow(c, vec3f(1. / 2.4)) - .055, c * 12.92, c <= vec3f(.0031308));
}
// Display-space finish: white balance, a gentle film S-curve, saturation,
// split toning and a soft optical vignette.
fn grade(colour: vec3f, uv: vec2f) -> vec3f {${GRADE_BODY}
}`;

export const GRADE_GLSL = /* glsl */ `
uniform vec4 uGrade, uTone, uTint, uShadowTint;
vec3 toSrgb(vec3 c) {
  return mix(1.055 * pow(c, vec3(1. / 2.4)) - .055, c * 12.92, vec3(lessThanEqual(c, vec3(.0031308))));
}
vec3 grade(vec3 colour, vec2 uv) {${GRADE_BODY
  .replace(/var c/, 'vec3 c').replace(/let (\w+)/g, 'float $1').replace(/float v =/, 'vec2 v =')
  .replace(/vec3f/g, 'vec3').replace(/vec2f/g, 'vec2')
  .replace(/look\.grade/g, 'uGrade').replace(/look\.tone/g, 'uTone')
  .replace(/look\.tint/g, 'uTint').replace(/look\.shadowTint/g, 'uShadowTint')}
}`;

/**
 * Film grain as a share of the display range in the darkest tones (the final passes use less of it in the
 * highlights): very light by day, a little more at night. Only a frame whose weather carries `grain` gets any:
 * the game sets it (camera-feel.js); review pages and picture comparisons leave it out and stay clean.
 */
export const GRAIN = Object.freeze({ day: .01, night: .022 });

/**
 * The look panel's settings (look-panel.js) ride on the weather as `look`: a number per effect, 1 as designed, 0 off.
 * None, or an effect left out, changes nothing. This is the share of an effect to take away, for those that have no
 * more than all of themselves (contact shading, sun shadow, shafts, wet reflections).
 */
export function lookCut(look, name) {
  const value = look?.[name];
  return value >= 0 && value < 1 ? 1 - value : value < 0 ? 1 : 0;
}

const gain = value => Number.isFinite(value) ? Math.max(0, value) : 1;
/** The camera settings with the panel's look applied (changes and returns `p`). */
function lookTuned(p, look) {
  const exposure = gain(look.exposure);
  // The meter aims at (key / average)^.42, so the key takes the same factor as the exposure it aims for.
  p.key *= Math.pow(exposure, 1 / .42); p.exposureMin *= exposure; p.exposureMax *= exposure; p.exposure *= exposure;
  p.grade[0] *= gain(look.saturation); p.grade[1] *= gain(look.contrast); p.grade[2] *= gain(look.vignette);
  p.bloom[0] *= gain(look.bloom);
  p.lens[0] *= gain(look.focus); p.lens[1] *= gain(look.motionBlur); p.lens[3] *= look.taa === 0 ? 0 : gain(look.sharpen);
  p.tone[3] *= gain(look.grain);
  // Contact shading to take away, for the WebGL final pass (the WebGPU lighting pass has its own: city-lighting.js).
  p.shadowTint[3] = lookCut(look, 'ao');
  return p;
}

function set4(out, x, y, z, w) {
  out[0] = x; out[1] = y; out[2] = z; out[3] = w;
}

/**
 * Camera settings for the weather and the camera speed (m/s). `sunLight` is the sun's
 * colour relative to noon (uGfxSunLight), used for light shafts. `weather.grain` (0 to 1) and
 * `weather.grainSeed` (a frame count) ask for film grain; `focus.near` keeps the blur to what is nearer.
 * A renderer may pass its own previous result to reuse the uniform arrays.
 */
export function postParameters(weather, settings, speed = 0, sunLight = null, focus = null, p = null) {
  p ??= { tint: [], grade: [], tone: [], bloom: [], lens: [], shadowTint: [], sunTint: {} };
  const hour = hourLight(weather?.night, weather?.twilight), night = hour.night;
  const cloud = weatherFraction(weather?.cloud), rain = weatherFraction(weather?.rain), mist = weatherFraction(weather?.mist);
  const wet = weatherFraction(weather?.wetness ?? rain);
  const dark = smooth(.25, .75, night);
  const grey = Math.max(cloud, rain);
  const golden = hour.golden;
  // White balance: warm low sun, neutral-cool overcast, moonlit blue at night.
  set4(p.tint,
    1 + .06 * golden - .02 * grey - .015 * dark,
    1 + .01 * golden - .005 * dark,
    1 - .08 * golden + .03 * grey + .02 * dark,
    0,
  );
  const saturation = DAY_GRADE.saturation - .09 * grey - .05 * dark + .05 * golden;
  const contrast = DAY_GRADE.contrast - .12 * grey - .1 * mist + .06 * dark;
  const vignette = DAY_GRADE.vignette + .1 * dark;
  // Bloom: only near-white highlights by day; lamps, signs and headlights at night;
  // wider, brighter halos in mist, fog and rain glare.
  const humid = Math.max(mist, .6 * rain);
  set4(p.bloom,
    .045 + .12 * dark + .05 * humid + .02 * wet * dark,
    mix(2.4, 1.15, dark) - .4 * humid,
    .55,
    1 + 1.1 * humid,
  );
  const motion = settings?.motionBlur && Number.isFinite(speed) ? .5 * smooth(12, 30, speed) : 0;
  // Film grain: its strength rides in tone[3] and this frame's seed in tint[3], which nothing else reads.
  const grain = weatherFraction(weather?.grain) * mix(GRAIN.day, GRAIN.night, dark);
  p.tint[3] = grain > 0 && Number.isFinite(weather.grainSeed) ? (weather.grainSeed * .6180339887) % 1 : 0;
  const r = Number.isFinite(sunLight?.x) ? sunLight.x : 1;
  const g = Number.isFinite(sunLight?.y) ? sunLight.y : 1;
  const b = Number.isFinite(sunLight?.z) ? sunLight.z : 1;
  const m = Math.max(r, g, b, 1e-3);
  const bias = DAY_GRADE.exposure;
  // Partial eye adaptation: the day exposure scales the target and both limits.
  p.key = .165 * (1 - .3 * dark) * Math.pow(bias, 1 / .42);
  p.exposureMin = mix(.86, .9, dark) * bias;
  p.exposureMax = mix(1.2, 1.38, dark) * bias;
  p.exposure = bias * (1 + .1 * night); // fixed night lift on unmetered WebGL
  set4(p.grade, saturation, contrast, vignette, DAY_GRADE.pivot);
  set4(p.tone, .03 * golden, .012 * golden, -.015 * golden + .006 * dark, grain);
  // A negative distance blurs only what is nearer than the focus.
  const strength = Number.isFinite(focus?.strength) ? Math.max(0, focus.strength) : 0;
  const distance = Number.isFinite(focus?.distance) ? focus.distance : 0;
  set4(p.lens, strength, motion, (focus?.near ? -1 : 1) * distance, settings?.taa ? .4 : 0);
  p.golden = golden * (1 - .9 * grey);
  set4(p.shadowTint, -.004 - .004 * golden, .002, .012 + .006 * golden + .004 * dark, 0);
  p.taaBlend = .09;
  p.sunTint.x = r / m; p.sunTint.y = .79 * g / m; p.sunTint.z = .53 * b / m;
  return weather?.look ? lookTuned(p, weather.look) : p;
}

const toSrgb = c => (c <= .0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - .055);
const toLinear = c => (c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4));

/**
 * The frame's finish on the CPU: a linear scene colour (what the city renders, 0..1) to the
 * display sRGB value (0..1) the camera shows at the centre of the frame, through exposure,
 * ACES and the grade. Mirrors GRADE_BODY without the vignette.
 */
export function gradeColour(rgb, look = postParameters({}), exposure = look.exposure) {
  const [saturation, contrast, , pivot] = look.grade;
  const c = rgb.map((v, i) => toSrgb(Math.max(0, aces(acesInverse(v) * exposure) * look.tint[i])))
    .map(v => v + contrast * v * (v - pivot) * (1 - v));
  const l = .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  const shade = smooth(0, .1, l) - smooth(.1, .5, l), high = smooth(.55, 1, l);
  return c.map((v, i) => Math.min(1, Math.max(0, l + (v - l) * saturation + look.shadowTint[i] * shade + look.tone[i] * high)));
}

/**
 * The linear scene colour that the frame shows as this display sRGB colour (0..1): photo
 * colours measured from the street references become scene colours for the sky and haze.
 */
export function ungradeColour(display, look = postParameters({}), exposure = look.exposure) {
  const x = display.map(toLinear);
  const h = 1e-5;
  for (let iteration = 0; iteration < 40; iteration++) {
    const f = gradeColour(x, look, exposure).map((v, i) => v - display[i]);
    if (Math.max(...f.map(Math.abs)) < 1e-7) break;
    // Newton step with a numerical Jacobian (the grade is nearly diagonal).
    const J = [0, 1, 2].map(j => {
      const y = x.slice(); y[j] += h;
      return gradeColour(y, look, exposure).map((v, i) => (v - display[i] - f[i]) / h);
    });
    // J[j][i] = d f_i / d x_j; solve sum_j J[j][i] dx_j = f_i by Cramer's rule.
    const a = [0, 1, 2].map(i => [J[0][i], J[1][i], J[2][i]]);
    const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
      + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const d = det(a);
    if (!Number.isFinite(d) || Math.abs(d) < 1e-12) break;
    for (let j = 0; j < 3; j++) {
      const m = a.map((row, i) => row.map((v, k) => (k === j ? f[i] : v)));
      x[j] = Math.min(INVERSE_LIMIT, Math.max(0, x[j] - det(m) / d));
    }
  }
  return x;
}
