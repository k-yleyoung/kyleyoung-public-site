// Physically based clear-sky model shared by the sky dome (GLSL), the WebGPU post
// pass (WGSL) and the CPU probe that colours fog, reflections and sunlight.
// Single scattering by air (Rayleigh) and haze (Mie) with ozone absorption,
// integrated along the view ray with an analytic Chapman function for the
// light path to the sun. Units are kilometres. Pure: no DOM, no three.js.

export const EARTH = 6360;
export const TOP = 6420;
export const EYE = 0.3; // Chillicothe sits about 240 m above sea level; eye a little above.
export const RAYLEIGH = [5.802e-3, 13.558e-3, 33.1e-3];
export const RAYLEIGH_HEIGHT = 8;
export const MIE = 3.996e-3;
export const MIE_EXTINCTION = 4.44e-3;
export const MIE_HEIGHT = 1.2;
export const MIE_G = 0.78;
export const OZONE = [0.65e-3, 1.881e-3, 0.085e-3];
// Vertical ozone column (tent profile centred at 25 km, 15 km half width).
const OZONE_COLUMN = 15;
const OZONE_LAYER = 25;
// Multiple scattering, approximated as isotropic light from a sun lifted a few degrees:
// it keeps the anti-solar sky and Earth's shadow blue-grey through twilight, and evens the
// clear day sky round the horizon (the street photos show the blue away from the sun nearly
// as bright as toward it).
export const MULTIPLE = 0.4;
export const MULTIPLE_LIFT = 0.1;
const SKYLIGHT = [0.72, 0.86, 1.0];
// Share of the multiply scattered light that keeps the colour of the sunlight feeding it:
// pink and peach low skies at golden hour instead of a uniformly blue dome.
export const MULTIPLE_WARM = 0.5;
// The sun's angular radius in radians (rendered a little large, as the eye perceives it).
export const SUN_RADIUS = 0.0065;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// A missing channel in a partial forecast has the clear-day value.
export const weatherFraction = value => Number.isFinite(value) ? clamp(value, 0, 1) : 0;

/** Schüler's Chapman approximation: relative optical depth to the top of an exponential layer. */
export function chapman(X, h, cosZenith) {
  const c = Math.sqrt(Math.PI / 2 * (X + h));
  if (cosZenith >= 0) return c / ((c - 1) * cosZenith + 1) * Math.exp(-h);
  const s = Math.sqrt(Math.max(0, 1 - cosZenith * cosZenith));
  const x0 = s * (X + h);
  return 2 * Math.sqrt(Math.PI / 2 * x0) * Math.exp(X - x0) - c / ((c - 1) * -cosZenith + 1) * Math.exp(-h);
}

function ozoneAirmass(h, mu) {
  if (h < OZONE_LAYER) {
    const k = (EARTH + h) / (EARTH + OZONE_LAYER);
    return 1 / Math.max(Math.sqrt(Math.max(0, 1 - (1 - mu * mu) * k * k)), 0.02);
  }
  return clamp((40 - h) / 15, 0, 1) / Math.max(Math.abs(mu), 0.02);
}

/** Optical depth (r, g, b) from altitude h (km) toward a direction with cosine mu to the local zenith. */
export function sunOpticalDepth(h, mu, haze = 1, out = [0, 0, 0]) {
  const r = EARTH + h;
  if (mu < -Math.sqrt(Math.max(0, 1 - (EARTH / r) ** 2))) { out[0] = out[1] = out[2] = Infinity; return out; }
  const air = RAYLEIGH_HEIGHT * chapman(EARTH / RAYLEIGH_HEIGHT, h / RAYLEIGH_HEIGHT, mu);
  const dust = MIE_EXTINCTION * haze * MIE_HEIGHT * chapman(EARTH / MIE_HEIGHT, h / MIE_HEIGHT, mu);
  const ozone = OZONE_COLUMN * ozoneAirmass(h, mu);
  for (let i = 0; i < 3; i++) out[i] = RAYLEIGH[i] * air + dust + OZONE[i] * ozone;
  return out;
}

/** Direct sunlight reaching altitude h (relative to 1 above the atmosphere). */
export function sunTransmittance(mu, h = EYE, haze = 1, out = [0, 0, 0]) {
  sunOpticalDepth(h, mu, haze, out);
  for (let i = 0; i < 3; i++) out[i] = Math.exp(-out[i]);
  return out;
}

export function rayleighPhase(nu) { return 3 / (16 * Math.PI) * (1 + nu * nu); }
export function miePhase(nu, g = MIE_G) {
  const g2 = g * g;
  return 3 / (8 * Math.PI) * (1 - g2) * (1 + nu * nu) / ((2 + g2) * Math.pow(1 + g2 - 2 * g * nu, 1.5));
}

const tau = [0, 0, 0], lifted = [0, 0, 0], view = [0, 0, 0];
/**
 * Single-scattered sky radiance seen from the eye along unit direction d with the sun at
 * unit direction s (both {x, y, z}). Rays below the horizon end at the ground.
 */
export function skyRadiance(d, s, haze = 1, steps = 24, out = [0, 0, 0]) {
  const r0 = EARTH + EYE;
  const mu = d.y;
  const b = r0 * mu;
  let length = -b + Math.sqrt(b * b - r0 * r0 + TOP * TOP);
  const ground = b * b - r0 * r0 + EARTH * EARTH;
  if (mu < 0 && ground > 0) length = Math.min(length, -b - Math.sqrt(ground));
  const nu = d.x * s.x + d.y * s.y + d.z * s.z;
  const pr = rayleighPhase(nu), pm = miePhase(nu);
  view[0] = view[1] = view[2] = 0;
  out[0] = out[1] = out[2] = 0;
  let previous = 0;
  for (let i = 0; i < steps; i++) {
    const f = (i + 1) / steps;
    const t1 = length * f * f;
    const dt = t1 - previous;
    const t = previous + dt * 0.5;
    previous = t1;
    const r = Math.sqrt(r0 * r0 + t * t + 2 * r0 * t * mu);
    const h = Math.max(0, r - EARTH);
    const air = Math.exp(-h / RAYLEIGH_HEIGHT);
    const dust = Math.exp(-h / MIE_HEIGHT) * haze;
    const ozone = Math.max(0, 1 - Math.abs(h - OZONE_LAYER) / 15);
    const muSun = (r0 * s.y + t * nu) / r;
    sunOpticalDepth(h, muSun, haze, tau);
    sunOpticalDepth(h, Math.min(1, muSun + MULTIPLE_LIFT), haze, lifted);
    // Light scattered many times arrives from the blue sky above, not reddened from the sun.
    const fed = Number.isFinite(lifted[1]);
    const grey = fed ? Math.exp(-(lifted[0] + lifted[1] + lifted[2]) / 3) : 0;
    for (let c = 0; c < 3; c++) {
      const ambient = fed ? grey * SKYLIGHT[c] * (1 - MULTIPLE_WARM) + Math.exp(-lifted[c]) * MULTIPLE_WARM : 0;
      const extinction = RAYLEIGH[c] * air + MIE_EXTINCTION * dust + OZONE[c] * ozone;
      const scatter = RAYLEIGH[c] * air * pr + MIE * dust * pm;
      const step = Math.exp(-extinction * dt);
      // Energy-conserving segment integral: stable with the long steps toward the horizon.
      const source = (Number.isFinite(tau[c]) ? scatter * Math.exp(-tau[c]) : 0)
        + MULTIPLE / (4 * Math.PI) * (RAYLEIGH[c] * air + MIE * dust) * ambient;
      out[c] += Math.exp(-view[c]) * source * (1 - step) / Math.max(extinction, 1e-9);
      view[c] += extinction * dt;
    }
  }
  return out;
}

/** Haze multiplier for Mie scattering: humid Missouri air, thicker in mist, rain, cloud and evening. */
export function hazeFor(weather) {
  // Evening air holds more moisture and dust: a paler, warmer low sky at golden hour.
  return 1.7 + 2.6 * weatherFraction(weather?.mist) + 0.9 * weatherFraction(weather?.cloud)
    + 1.2 * weatherFraction(weather?.rain) + 1.4 * weatherFraction(weather?.twilight);
}

/**
 * The sun for the sky and its colour. The existing clock carries daylight, a low sun at
 * twilight and night; continue the descent below the horizon so blue hour follows sunset.
 * daylight and low are unit {x,y,z}; returns out (unit).
 */
export function skySun(out, daylight, low, night = 0, twilight = 0) {
  night = weatherFraction(night);
  // The forecast blends night and twilight separately on a clock change. Meet the
  // low arc continuously even when twilight hasn't reached its peak at half night.
  const w = night >= .5 ? 1 : Math.max(weatherFraction(twilight), 4 * night * (1 - night));
  if (!w) { out.x = daylight.x; out.y = daylight.y; out.z = daylight.z; return out; }
  // Use the same elevation east and west. Interpolating straight from the eastern
  // horizon to the western noon would take the rising sun almost through the zenith.
  const rising = daylight.x * low.x < 0;
  const x = daylight.x * (1 - w) + (rising ? -low.x : low.x) * w;
  const y = daylight.y * (1 - w) + low.y * w;
  const z = daylight.z * (1 - w) + low.z * w;
  const n = Math.hypot(x, y, z) || 1;
  out.y = y / n;
  if (rising || night > .95) {
    const start = Math.atan2(daylight.x, -daylight.z);
    // Meet due north at midnight, while the disc is entirely below the horizon.
    const az = (start + (Math.atan2(low.x, -low.z) - start) * w) * (1 - smooth(night, .95, 1));
    const flat = Math.hypot(x, z) / n;
    out.x = Math.sin(az) * flat;
    out.z = -Math.cos(az) * flat;
  } else {
    out.x = x / n; out.z = z / n;
  }
  return out;
}

const linear = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export const luminance = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
export { linear as srgbToLinear };

const ray = { x: 0, y: 1, z: 0 }, sample = [0, 0, 0];
/**
 * Probe the sky for a sun direction: zenith, mean horizon, a ring of horizon colours from
 * the sun's side round to the opposite side, ground-level sunlight and mean skylight.
 * Colours are linear radiance before calibration. Reuse an output of the same ring size.
 */
export function probeSky(sun, haze = 1, ring = 8, out) {
  out ??= { zenith: [0, 0, 0], horizon: [0, 0, 0], ring: Array.from({ length: ring }, () => [0, 0, 0]),
    sunlight: [0, 0, 0], ambient: [0, 0, 0] };
  const { zenith, horizon, ambient } = out;
  ray.x = ray.z = 0; ray.y = 1;
  skyRadiance(ray, sun, haze, 24, zenith);
  horizon[0] = horizon[1] = horizon[2] = 0;
  const az = Math.atan2(sun.z, sun.x);
  const el = Math.sin(3 * Math.PI / 180), cel = Math.cos(3 * Math.PI / 180);
  const low = 0.0015, clow = Math.sqrt(1 - low * low); // where the dome meets the land (gfx-sky.js)
  for (let i = 0; i < ring; i++) {
    // i = 0 faces the sun's azimuth, i = ring - 1 faces directly away.
    const a = az + Math.PI * i / (ring - 1);
    const x = Math.cos(a), z = Math.sin(a);
    ray.x = x * cel; ray.y = el; ray.z = z * cel;
    const h = skyRadiance(ray, sun, haze, 24, sample);
    const w = i === 0 || i === ring - 1 ? 0.5 : 1;
    for (let c = 0; c < 3; c++) horizon[c] += h[c] * w / (ring - 1);
    ray.x = x * clow; ray.y = low; ray.z = z * clow;
    skyRadiance(ray, sun, haze, 24, out.ring[i]);
  }
  ray.x = Math.cos(az + Math.PI / 2) * .7071; ray.y = .7071; ray.z = Math.sin(az + Math.PI / 2) * .7071;
  const middle = skyRadiance(ray, sun, haze, 24, sample);
  sunTransmittance(sun.y, EYE, haze, out.sunlight);
  for (let c = 0; c < 3; c++) ambient[c] = 0.25 * zenith[c] + 0.45 * middle[c] + 0.3 * horizon[c];
  return out;
}

/** Darkness of the sky after sunset (0 day, 1 deep night) from the sun's elevation sine. */
export function duskFade(sunY) {
  return smooth(-sunY, -0.02, 0.2);
}

// ---------------------------------------------------------------------------
// GLSL (WebGL sky dome). Same model with fewer steps; the CPU probe supplies
// calibration so the dome agrees with the fog and reflection colours.
const f = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(x));
const v3 = (a) => `vec3(${a.map(x => x.toExponential(4)).join(', ')})`;

export const ATMOSPHERE_GLSL = /* glsl */ `
const float ATMO_EARTH = ${f(EARTH)};
const float ATMO_TOP = ${f(TOP)};
const float ATMO_EYE = ${f(EYE)};
const vec3 ATMO_RAYLEIGH = ${v3(RAYLEIGH)};
const vec3 ATMO_OZONE = ${v3(OZONE)};
float atmoChapman(float X, float h, float c) {
  float k = sqrt(1.5707963 * (X + h));
  if (c >= 0.) return k / ((k - 1.) * c + 1.) * exp(-h);
  float s = sqrt(max(0., 1. - c * c));
  float x0 = s * (X + h);
  return 2. * sqrt(1.5707963 * x0) * exp(X - x0) - k / ((k - 1.) * -c + 1.) * exp(-h);
}
vec3 atmoSunDepth(float h, float mu, float haze) {
  float r = ATMO_EARTH + h;
  if (mu < -sqrt(max(0., 1. - (ATMO_EARTH / r) * (ATMO_EARTH / r)))) return vec3(1e4);
  float air = ${f(RAYLEIGH_HEIGHT)} * atmoChapman(${f(EARTH / RAYLEIGH_HEIGHT)}, h / ${f(RAYLEIGH_HEIGHT)}, mu);
  float dust = ${MIE_EXTINCTION.toExponential(4)} * haze * ${f(MIE_HEIGHT)} * atmoChapman(${f(EARTH / MIE_HEIGHT)}, h / ${f(MIE_HEIGHT)}, mu);
  float k = r / (ATMO_EARTH + ${f(OZONE_LAYER)});
  float ozone = h < ${f(OZONE_LAYER)} ? 1. / max(sqrt(max(0., 1. - (1. - mu * mu) * k * k)), .02)
    : clamp((40. - h) / 15., 0., 1.) / max(abs(mu), .02);
  return ATMO_RAYLEIGH * air + dust + ATMO_OZONE * ${f(OZONE_COLUMN)} * ozone;
}
float atmoMiePhase(float nu) {
  const float g = ${MIE_G.toFixed(3)};
  return .1193662 * (1. - g * g) * (1. + nu * nu) / ((2. + g * g) * pow(1. + g * g - 2. * g * nu, 1.5));
}
// Single scattering along a ray of elevation sine mu, nu the cosine of its angle to a sun of elevation
// sine sunUp. 'broad' changes slowly across the sky; 'glow' is the dust's, still to be multiplied by its phase.
void atmoScatter(float mu, float nu, float sunUp, float haze, out vec3 broad, out vec3 glow) {
  float r0 = ATMO_EARTH + ATMO_EYE;
  float b = r0 * mu;
  float len = -b + sqrt(b * b - r0 * r0 + ATMO_TOP * ATMO_TOP);
  float pr = .0596831 * (1. + nu * nu);
  vec3 view = vec3(0.);
  broad = glow = vec3(0.);
  float previous = 0.;
  for (int i = 0; i < ATMO_STEPS; i++) {
    float f = float(i + 1) / float(ATMO_STEPS);
    float t1 = len * f * f;
    float dt = t1 - previous;
    float t = previous + dt * .5;
    previous = t1;
    float r = sqrt(r0 * r0 + t * t + 2. * r0 * t * mu);
    float h = max(0., r - ATMO_EARTH);
    float air = exp(-h / ${f(RAYLEIGH_HEIGHT)});
    float dust = exp(-h / ${f(MIE_HEIGHT)}) * haze;
    float ozone = max(0., 1. - abs(h - ${f(OZONE_LAYER)}) / 15.);
    vec3 extinction = ATMO_RAYLEIGH * air + ${MIE_EXTINCTION.toExponential(4)} * dust + ATMO_OZONE * ozone;
    float muSun = (r0 * sunUp + t * nu) / r;
    vec3 lifted = atmoSunDepth(h, min(1., muSun + ${MULTIPLE_LIFT.toFixed(2)}), haze);
    vec3 sunlight = exp(-atmoSunDepth(h, muSun, haze));
    vec3 source = ATMO_RAYLEIGH * (air * pr) * sunlight
      + ${(MULTIPLE / (4 * Math.PI)).toFixed(5)} * (ATMO_RAYLEIGH * air + ${MIE.toExponential(4)} * dust)
      * mix(exp(-(lifted.x + lifted.y + lifted.z) / 3.) * ${v3(SKYLIGHT)}, exp(-lifted), ${MULTIPLE_WARM.toFixed(2)});
    vec3 seen = exp(-view) * (1. - exp(-extinction * dt)) / max(extinction, vec3(1e-9));
    broad += seen * source;
    glow += seen * sunlight * (${MIE.toExponential(4)} * dust);
    view += extinction * dt;
  }
}
// Linear single-scattered radiance along d (unit) with the sun at s (unit).
vec3 atmoSky(vec3 d, vec3 s, float haze) {
  vec3 broad, glow;
  float nu = dot(d, s);
  atmoScatter(max(d.y, -.02), nu, s.y, haze, broad, glow);
  return broad + atmoMiePhase(nu) * glow;
}
`;
