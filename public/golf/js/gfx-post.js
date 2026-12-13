// Shared camera look for both frame pipelines: ACES filmic tone mapping with an exact
// inverse (the city's display-referred frame expands back to scene light, so exposure and
// bloom act on real highlights and an unexposed frame returns unchanged), and a restrained
// photographic grade. postParameters() turns the weather into those settings. Pure: no
// DOM, no three.js.

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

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

export const ACES_WGSL = /* wgsl */ `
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
 * Camera settings for the weather and the camera speed (m/s). `sunLight` is the sun's
 * colour relative to noon (uGfxSunLight), used for light shafts.
 */
export function postParameters(weather = {}, settings = {}, speed = 0, sunLight = null, focus = null) {
  const night = weather.night ?? 0, twilight = weather.twilight ?? 0;
  const cloud = weather.cloud ?? 0, rain = weather.rain ?? 0, mist = Math.min(1, weather.mist ?? 0);
  const snow = weather.snow ?? 0, wet = weather.wetness ?? rain;
  const dark = smooth(.25, .75, night);
  const grey = Math.max(cloud, rain);
  const golden = twilight * (1 - dark);
  // White balance: warm low sun, neutral-cool overcast, moonlit blue at night.
  const tint = [
    1 + .06 * golden - .02 * grey - .015 * dark,
    1 + .01 * golden - .005 * dark,
    1 - .08 * golden + .03 * grey + .02 * dark,
    0,
  ];
  const saturation = 1 - .03 - .08 * grey - .05 * dark + .04 * golden;
  const contrast = .46 - .12 * grey - .1 * mist + .06 * dark;
  const vignette = .16 + .1 * dark;
  // Bloom: only near-white highlights by day; lamps, signs and headlights at night;
  // wider, brighter halos in mist, fog and rain glare.
  const humid = Math.max(mist, .6 * rain);
  const bloom = [
    .045 + .12 * dark + .05 * humid + .02 * wet * dark,
    mix(2.4, 1.15, dark) - .4 * humid,
    .55,
    1 + 1.1 * humid,
  ];
  // Rayleigh-like extinction per metre, bluer than the squared material fog: far
  // buildings lose contrast and pick up the sky. Mist and rain thicken it.
  const thick = (1 + 2.2 * mist + 1.2 * rain) * (1 - .5 * dark);
  const haze = [2.2e-5 * thick, 3.1e-5 * thick, 4.8e-5 * thick, 0];
  const motion = settings.motionBlur ? .5 * smooth(12, 30, speed) : 0;
  const s = sunLight ?? { x: 1, y: 1, z: 1 };
  const m = Math.max(s.x, s.y, s.z, 1e-3);
  return {
    // Partial eye adaptation: night opens up a little, snow and glare close down.
    key: .165 * (1 - .3 * dark),
    exposureMin: mix(.86, .9, dark),
    exposureMax: mix(1.2, 1.38, dark),
    aerial: 1 - .85 * dark,
    haze,
    grade: [saturation, contrast, vignette, .435],
    tone: [.03 * golden, .012 * golden, -.015 * golden + .006 * dark, 0],
    bloom,
    // Depth of field only when a cutscene or the phone camera sets a focus.
    lens: [focus?.strength > 0 ? focus.strength : 0, motion, focus?.distance ?? 0, settings.taa ? .4 : 0],
    tint,
    // Golden-hour sun grade in the deferred pass: warm lit faces, sky-blue shade.
    golden: golden * (1 - .9 * grey),
    shadowTint: [-.004 - .004 * golden, .002, .012 + .006 * golden + .004 * dark, 0],
    taaBlend: .09,
    sunTint: { x: s.x / m, y: .79 * s.y / m, z: .53 * s.z / m },
  };
}
