// Surveyed ground layout of Chillicothe Municipal Airport (CHT / KCHT) in CTA world metres
// (x = easting - 452450, z = 4406715 - northing, y = NAVD88 metres). Pure data and geometry helpers.
//
// Sources (local/airport-dec12/layout.json and NOTES.md): FAA 5010 runway ends and dimensions (AirNav, effective
// 26 Nov 2026), MoDOT project 22-015A-1 plans (2023), OpenStreetMap taxiway/apron/boundary ways, MSDIS 2023–24
// 0.15 m leaf-off and NAIP 2024 orthophotos (PAPI, hold lines, markings), USGS 3DEP 1 m DEM (runway profile).

import { KIND, PAVED } from './airport-ground-paved.js';

export const FT = 0.3048;
/** Airport reference point and field elevation (FAA: 39-46-55.2556N 093-29-46.4499W, 783.3 ft). */
export const ARP = { x: 5056.96, z: 3033.73, y: 238.75 };

/** Runway 14/32: concrete, 3899 x 75 ft, non-precision markings, MIRL, 4-light PAPI and REIL at both ends. */
export const RUNWAY = {
  id: '14/32',
  ends: { 14: [4752.4, 2540.63], 32: [5457.1, 3496.85] },
  width: 75 * FT,
  // Centreline elevation every 1/24 of the length from the RWY 14 threshold (3DEP 1 m DEM, matches FAA end elevations).
  profile: [238.54, 238.52, 238.5, 238.47, 238.44, 238.43, 238.41, 238.32, 238, 237.62, 237.25, 236.88, 236.51,
    236.15, 235.77, 235.42, 235.08, 234.73, 234.38, 234.03, 233.69, 233.33, 232.99, 232.77, 232.64],
  crown: 0.13,
  // Paint and lights measured on the 0.15 m orthophoto, in metres along (s) and across (t, + = right) from each threshold.
  bars: { from: 6.5, length: 150 * FT, width: 5.75 * FT, offsets: [2.63, 6.13, 9.64] },
  numerals: { from: 63.6, height: 60 * FT, width: 20 * FT, gap: 3.4, stroke: 1.55 },
  // 17 centreline stripes from 94.6 m to 1093.3 m (measured from the RWY 14 threshold).
  centreline: { first: 94.6, last: 1093.3, count: 17, width: 18 * 0.0254 },
  edgeLights: { first: 56.6, count: 19, offset: 14.4 },
  thresholdLights: { s: -0.9, offsets: [5.19, 7.89, 10.59] },
  reil: { s: -1.0, offset: 23.6 },
  papi: {
    14: { side: 'left', glide: 3, units: [[4910.7, 2709.6], [4915, 2706.4], [4920.3, 2702.8], [4925, 2699.6]] },
    32: { side: 'right', glide: 3.5, units: [[5358.5, 3316.7], [5363.4, 3313], [5368.2, 3309.5], [5373.3, 3305.8]] },
  },
};

/** Turf runway 2/20: 3503 x 110 ft, edges marked with yellow cones, thresholds displaced 206 / 389 ft. */
export const TURF = {
  id: '2/20',
  ends: { 2: [4768.31, 3530.71], 20: [5239.21, 2572.95] },
  width: 110 * FT,
  displaced: { 2: 206 * FT, 20: 389 * FT },
};

/** Turf edge cones every 250 ft along both edges, and three cones each side of each displaced threshold. */
export const TURF_CONES = { spacing: 250 * FT, offset: 16.76, displaced: [12.75, 14.25, 15.75] };

/** Taxiway centrelines (OSM, checked on the orthophoto). Widths: 35 ft taxiways, 25 ft hangar taxilanes. */
export const TAXIWAYS = [
  { id: 'A', width: 35 * FT, surface: 'asphalt', pts: [[4761, 2553.8], [4744.1, 2555.1], [4735.8, 2557.9], [4706.1, 2582.4],
    [4704.4, 2587], [4703.4, 2592.3], [4704.3, 2597.8], [4707.4, 2605.1], [5017.7, 3024.5], [5161.1, 3217.3], [5222.4, 3316.5],
    [5321.3, 3452.8], [5344.3, 3484.5], [5365.6, 3513.9], [5373.4, 3524.5], [5378.9, 3530.1], [5385.5, 3532.8], [5392.7, 3533.6],
    [5400.5, 3531.4], [5440.7, 3501.5], [5443.1, 3492.8], [5444.5, 3480.3]] },
  { id: 'N', width: 35 * FT, surface: 'concrete', pts: [[5143, 3229], [5161.1, 3215.7], [5218.5, 3173.6]] },
  { id: 'M', width: 35 * FT, surface: 'concrete', pts: [[5199.7, 3331.3], [5205.9, 3326.6], [5221.6, 3314.9], [5240, 3300.9], [5264.7, 3283.3], [5287.4, 3267.4]] },
  { id: 'X', width: 40 * FT, surface: 'concrete', pts: [[5015.53, 3027.89], [5053.51, 2950.66]] },
  { id: 'TL1', width: 25 * FT, surface: 'asphalt', pts: [[5344.3, 3484.5], [5273.4, 3534.9]] },
  { id: 'TL2', width: 25 * FT, surface: 'asphalt', pts: [[5365.6, 3513.9], [5315.4, 3552.1]] },
];
// Taxiway A is concrete from each runway end to its holding position (H14, H32) and asphalt between them.

/** Runway holding positions on the orthophoto, with the runway they protect. */
export const HOLDS = [
  { id: 'H14', at: [4708.1, 2581.7], runway: '14/32', taxiway: 'A' },
  { id: 'HN', at: [5169.5, 3207.5], runway: '14/32', taxiway: 'N' },
  { id: 'HM', at: [5239, 3301], runway: '14/32', taxiway: 'M' },
  { id: 'H32', at: [5405.7, 3528], runway: '14/32', taxiway: 'A' },
  { id: 'HT2N', at: [4977, 2970], runway: '2/20', taxiway: 'A' },
  { id: 'HT2S', at: [5056, 3078], runway: '2/20', taxiway: 'A' },
];

/** Concrete aprons, hangar pads and drives, from the traced outlines (airport-ground-paved.js). */
export const APRONS = PAVED.filter((p) => p.kind === KIND.APRON || p.kind === KIND.PAD || p.kind === KIND.OLD).map(({ id, poly }) => ({ id, poly }));

/** Property line (OSM aerodrome way 199023549, MoDOT "property line fence"): four-strand farm fence. */
export const FENCE = [[5316.2, 3653.6], [5318.1, 3639.8], [5421.6, 3573.9], [5466.3, 3629], [5583.2, 3546.1], [5120.8, 2922.3],
  [5300, 2552.5], [5220.7, 2517.7], [5064.4, 2828.6], [4755.4, 2425.4], [4641, 2507.1], [4646.7, 2583.7], [4971.5, 3017.5],
  [4711.2, 3551.4], [4838.6, 3616.1], [4965, 3658.9], [5316.2, 3653.6]];

/** Property-line openings: the open entrance on the access road and two farm tube gates (orthophoto). */
export const GATES = [
  { at: [5182, 3664], width: 7.3, kind: 'open' },
  { at: [4842, 2885], width: 4.9, kind: 'tube' },
  { at: [4994, 3436], width: 4.9, kind: 'tube' },
];

/** Yellow taxilane centreline on the main apron: from taxiway M round the terminal and down the tie-down rows. */
export const APRON_TAXILANE = [[5199.7, 3333.1], [5186, 3340.4], [5175, 3348], [5168.6, 3356.2], [5166.5, 3364.5],
  [5234.6, 3463.4]];

/** N5807R's home: bay 2 of the four-bay hangar on taxilane TL1 (approximated; the owner did not name the hangar). */
// Bay 2 is the row's wide bay (12.9 m, 40 ft door: airport-buildings-data.js rowBays); the plane stands on its centreline.
export const FAMILY_HANGAR = { building: 'hangar-row', bay: 2, door: [5287.76, 3507.82], parked: [5285.04, 3504.11], heading: 143.7 };

/** Where the visiting air-show aircraft park: [x, z, nose bearing in degrees]. The four that fit stand on the main apron
 * tie-down row (noses SW like the painted T marks) and its SE pad; the two widest are static displays on the turf
 * runway 2/20, closed for the visitor day. Checked against pavement, buildings and runway clearances in the tests. */
export const STANDS = {
  falcon: [5196.5, 3385.7, 233.6],
  dart: [5212, 3408, 233.6],
  cargo: [5230.6, 3436.4, 233.6],
  twin: [5262, 3466, 323.6],
  wing: [4900.67, 3261.5, 26.2],
  jumbo: [4821.25, 3423.02, 26.2],
};

/**
 * Cars at the terminal on the 0.15 m orthophoto (core-terminal.png): two nosed in on the apron edge and a pickup along it,
 * three in the asphalt lot on the SW side. [x, z, heading (radians, bearing), kind, colour]; drivable like any parked car.
 */
export const TERMINAL_CARS = [
  [5158.4, 3383.3, 4.077, 'suv', 0xe9e9e4],
  [5161.7, 3389.4, 4.077, 'car', 0xdfe1df],
  [5166.6, 3395.3, 5.882, 'pickup', 0x8f1e24],
  [5159.5, 3405.6, 5.585, 'car', 0xb3242b],
  [5155.0, 3408.7, 5.672, 'car', 0x9ea3a6],
  [5152.6, 3410.6, 5.672, 'car', 0xeceeed],
  // By the maintenance shop's office door and at the end of the row hangar.
  [5273.2, 3555.4, 0.937, 'pickup', 0x23262a],
  [5277.6, 3561.1, 0.937, 'suv', 0x2c3036],
  [5279.5, 3564.4, 0.937, 'car', 0xb4b8ba],
  [5252.2, 3514.6, 0.785, 'pickup', 0xe8e8e4],
];

/** Electrical cabinets on pads by the taxiways and thresholds, from the 0.15 m orthophoto: [x, z, bearing of the long side]. */
export const CABINETS = [
  [5160, 3196.5, 143.6], [5231, 3292.5, 143.6], [5398, 3519, 53.6], [5445.5, 3520.5, 143.6], [4699.5, 2572.5, 143.6], [4725.5, 2545, 53.6],
];

/** Object name of the parked N5807R in the open world (airport-ground-view.js); river-air.js hides it while it flies. */
export const FAMILY_PLANE = 'N5807R parked';

/** N5807R's ground footprint in its bay (fuselage, struts and tail; the high wing clears a walking adult). Local metres
 * across (x, + = right wing) and along (z, + = tail) the parked plane, as the solid cells under it. */
export const FAMILY_PLANE_SOLID = [[-0.6, -3.4], [0.6, -3.4], [0.6, 5.2], [-0.6, 5.2]];

/** Taxi route from the family bay to the RWY 32 line-up: out of the door, NE on TL1, SE on taxiway A past hold H32,
 * onto the runway and 45 m up the centreline. */
export const TAXI_OUT = [
  [5285.04, 3504.11], [5287.26, 3507.13], [5289.9, 3510.3], [5294.5, 3514.6], [5302.5, 3514.2], [5336.15, 3490.29],
  [5344.3, 3484.5], [5350.2, 3492.6], [5365.6, 3513.9], [5373.4, 3524.5], [5378.9, 3530.1], [5385.5, 3532.8],
  [5392.7, 3533.6], [5400.5, 3531.4], [5440.7, 3501.5], [5443.1, 3492.8], [5442.3, 3476.7], [5430.4, 3460.6],
];

const rad = (deg) => (deg * Math.PI) / 180;

/** Frame of a runway from end `from` to end `to`: unit forward f, right r (looking along f), length. */
export function runwayFrame(from = '14', to = '32', runway = RUNWAY) {
  const a = runway.ends[from], b = runway.ends[to];
  const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
  const f = [dx / length, dz / length];
  const r = [-f[1], f[0]];
  return {
    a, b, f, r, length,
    // Flight heading: x += sin(h) v, z -= cos(h) v.
    heading: Math.atan2(dx, -dz),
    at: (s, t = 0) => [a[0] + f[0] * s + r[0] * t, a[1] + f[1] * s + r[1] * t],
    local: (x, z) => [(x - a[0]) * f[0] + (z - a[1]) * f[1], (x - a[0]) * r[0] + (z - a[1]) * r[1]],
  };
}

const MAIN = runwayFrame('14', '32');

const strip = (frame, before, after, left, right) => [[before, left], [after, left], [after, right], [before, right]].map(([s, t]) => frame.at(s, t));

/**
 * What the airport keeps mown, from the aerial of August 2024: the main runway's strip out past taxiway A, the strip of
 * the grass runway, and the grounds round the hangars, the terminal and the entrance. The rest inside the fence is hay.
 */
export const MOWN = [
  strip(MAIN, -95, 1235, -60, 105),
  strip(runwayFrame('2', '20', TURF), -45, 1097, -25, 25),
  [[5089, 3149], [5050, 3165], [5050, 3290], [5085, 3370], [4975, 3405], [4975, 3540], [5000, 3560], [4990, 3660], [5300, 3662],
    [5300, 3640], [5400, 3575], [5420, 3500], [5300, 3330], [5140, 3140]],
];

/** Runway centreline elevation at the projection of (x, z), clamped to the thresholds. */
export function runwayLevel(x, z) {
  const [s] = MAIN.local(x, z);
  const u = Math.min(Math.max(s / MAIN.length, 0), 1) * (RUNWAY.profile.length - 1);
  const i = Math.min(Math.floor(u), RUNWAY.profile.length - 2);
  return RUNWAY.profile[i] + (RUNWAY.profile[i + 1] - RUNWAY.profile[i]) * (u - i);
}

/** Bearing in degrees (0 = grid north, clockwise) to a flight heading in radians. */
export const bearingToHeading = (deg) => Math.atan2(Math.sin(rad(deg)), Math.cos(rad(deg)));
