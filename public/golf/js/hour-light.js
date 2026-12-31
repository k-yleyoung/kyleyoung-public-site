// The light of every hour, by the height of the sun: what direct sun, sky and moon give, how bright the
// clear dome stands, and how much of the golden-hour grade the camera adds. The street photos show midday
// and overcast only, so the hours between follow the scattering model (gfx-atmosphere.js) at the exposure
// a camera would choose: sunlight stays white until the sun is low, reddens over its last twenty degrees
// and is gone once it has set; then the sky is the only light until the moon takes over. Pure: no DOM, no three.js.
import { SUN } from './config.js';
import { skySun, weatherFraction } from './gfx-atmosphere.js';

const rad = Math.PI / 180, unit = v => { const n = Math.hypot(...v); return Object.freeze({ x: v[0] / n, y: v[1] / n, z: v[2] / n }); };
const NOON = unit([Math.sin(SUN.azimuth * rad) * Math.cos(SUN.elevation * rad), Math.sin(SUN.elevation * rad), -Math.cos(SUN.azimuth * rad) * Math.cos(SUN.elevation * rad)]);
/** Where the full moon stands: over the north-east, 26 degrees up. */
export const MOON = unit([.59, .44, -.67]);
export const MOONLIGHT = Object.freeze({ r: .11, g: .14, b: .2 });

/** The low sun of dusk (or of the morning), sinking as the night comes on. Writes a unit {x, y, z}. */
export function lowSun(out, night, morning = false) {
  const y = .105 + (.42 - weatherFraction(night)) * .63, n = Math.hypot(.99, y, .139);
  out.x = (morning ? .99 : -.99) / n; out.y = y / n; out.z = -.139 / n;
  return out;
}

// sun: direct light on a face turned to it; ground: the share of that on level ground, whose grass still
// catches a low sun; sky: skylight; dome: mean brightness of the clear sky. All relative to a clear noon.
// up, low: red and green of the scattered sky against its blue, overhead and at the horizon: the model has
// too little ozone blue once the sun is low. clear: how far the dome is that sky, not the night palette.
// golden: the camera's golden-hour grade. shade: how much of its noon depth a cast shadow has. dark: night.
const FIELDS = ['sunR', 'sunG', 'sunB', 'ground', 'skyR', 'skyG', 'skyB', 'dome', 'upR', 'upG', 'lowR', 'lowG', 'clear', 'golden', 'shade', 'dark'];
const ROWS = [
  // height  sun            ground  sky              dome  up          low         clear golden shade dark
  [65.9,   1, 1, 1,           1,   1, 1, 1,           1,    1, 1,       1, 1,       1,   0,   1,   0],
  [50,     1, .99, .97,       .97, 1, 1, 1,           .98,  1, 1,       1, 1,       1,   0,   1,   0],
  [37,     1, .95, .89,       .92, .97, .99, 1.02,    .95,  1, 1,       1, 1,       1,   .08, .99, 0],
  [22,     1, .87, .71,       .82, .93, .97, 1.05,    .88,  .98, 1.04,  1, 1,       1,   .35, .96, 0],
  [12,     .99, .74, .49,     .70, .90, .94, 1.08,    .78,  .95, 1.08,  1, 1,       1,   .75, .90, 0],
  [6,      .92, .58, .31,     .60, .87, .91, 1.09,    .66,  .87, 1.13,  1, 1,       1,   1,   .84, 0],
  [1.4,    .56, .28, .11,     .46, .84, .87, 1.05,    .48,  .74, 1.05,  1, 1,       1,   .8,  .55, 0],
  [-.6,    .14, .06, .02,     .41, .82, .85, 1.03,    .35,  .65, .99,   1, 1,       1,   .45, .12, 0],
  [-1.8,   0, 0, 0,           .40, .80, .83, 1.01,    .28,  .6, .94,    1, 1,       1,   .3,  0,   0],
  [-4,     0, 0, 0,           .40, .72, .78, .97,     .18,  .5, .84,    .95, .92,    .9,  .1,  0,   .15],
  [-6,     0, 0, 0,           .40, .62, .69, .88,     .115, .36, .72,   .45, .66,    .7,  0,   0,   .4],
  [-9,     0, 0, 0,           .40, .50, .57, .72,     .05,  .3, .62,    .3, .5,     .25, 0,   0,   .8],
  [-12,    0, 0, 0,           .40, .45, .52, .62,     .03,  .3, .62,    .3, .5,     0,   0,   0,   1],
];

const low = { x: 0, y: 0, z: 0 }, sun = { x: 0, y: 0, z: 0 }, hour = { height: 66, night: 0, twilight: 0 };
/** Degrees the sun stands above the horizon in this weather's hour (gfx-atmosphere.js skySun). */
export const sunHeight = (night = 0, twilight = 0) => Math.asin(skySun(sun, NOON, lowSun(low, night), night, twilight).y) / rad;

/** The light of this hour: the columns above by name, and `height` in degrees. One shared object: read it at once. */
export function hourLight(night = 0, twilight = 0) {
  night = weatherFraction(night);
  twilight = weatherFraction(twilight);
  if (hour.sunR !== undefined && hour.night === night && hour.twilight === twilight) return hour;
  const height = sunHeight(night, twilight);
  let i = 1;
  while (i < ROWS.length - 1 && height < ROWS[i][0]) i++;
  const a = ROWS[i - 1], b = ROWS[i], t = Math.min(1, Math.max(0, (a[0] - height) / (a[0] - b[0])));
  for (let k = 0; k < FIELDS.length; k++) hour[FIELDS[k]] = a[k + 1] + (b[k + 1] - a[k + 1]) * t;
  // Turn the light between the last sun and the first moonlight. The sky keeps
  // fading throughout, including the interval without a directional source.
  hour.moon = Math.max(0, (hour.dark - .15) / .85);
  hour.height = height;
  hour.night = night;
  hour.twilight = twilight;
  return hour;
}
