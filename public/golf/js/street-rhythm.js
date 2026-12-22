// Daily rhythm for the sidewalk crowd. Reads the host's street weather
// (960 s day, noon at t = 0, dusk 245-324, dawn 573-665) and says how busy,
// how lingering and how brisk people are at a spot. Evaluated once per step
// and only at spawn/pause decisions, never per person per frame. How many people are out at an hour is
// town-clock.js, shared with the cars; this adds venues, rain, lingering and pace.

import { DAY_CYCLE as DAY_SECONDS } from './street-weather.js';
import { crowdLevel } from './town-clock.js';
import { hypot } from './object-shape.js';
export { DAY_SECONDS };

/** Phases of the 960 s day, in clock order starting at noon. */
export const PHASES = Object.freeze(['midday', 'evening', 'night', 'morning']);

/** Activity peaks at mapped venue entrances, in world metres. */
const VENUES = [
  // breakfast: coffee, diners, quick counters, the market
  ['morning', 359.98, 280.92], ['morning', 233.48, 3317.3], ['morning', 160.59, 3866.15], ['morning', 137.63, 3005.99],
  ['morning', 10.65, 1136.61], ['morning', 329.6, 2326.55], ['morning', 332.59, 456.17],
  // browsing: gallery, library, shops, resale, the supercenter
  ['midday', 237.05, 1978.31], ['midday', 232.82, 1863.98], ['midday', 425.05, 308], ['midday', 175.22, 1155.39],
  ['midday', -38.49, 3573.81], ['midday', 241.58, 3607.9], ['midday', 331.65, 260.65],
  // an evening out: cinema, lanes, pizza, drive-in, late counters
  ['evening', 213.69, -1416.55], ['evening', 158.9, -1276.02], ['evening', 172.57, 999.07], ['evening', 157.44, 981.15],
  ['evening', 180.38, 2961.32], ['evening', 298.53, 3728.07], ['evening', 447.53, 3735.74],
].map(([phase, x, z]) => ({ phase, x, z }));

const VENUE_REACH = 85;

/** Downtown Locust/Webster blocks: storefront footpaths and sidewalks around the square. */
export const DOWNTOWN = Object.freeze({ x0: 150, x1: 340, z0: 1550, z1: 1740 });

export function inDowntown(x, z) {
  return x >= DOWNTOWN.x0 && x <= DOWNTOWN.x1 && z >= DOWNTOWN.z0 && z <= DOWNTOWN.z1;
}

/** Phase for a clock in seconds (any value; wrapped to the 960 s day). */
export function phaseAt(seconds) {
  const t = ((seconds % DAY_SECONDS) + DAY_SECONDS) % DAY_SECONDS;
  if (t < 245) return 'midday';
  if (t < 430) return 'evening';
  if (t < 610) return 'night';
  return t < 880 ? 'morning' : 'midday';
}

// Middle of a phase (s), for weather given without a clock.
const TYPICAL = { midday: 60, evening: 320, night: 520, morning: 740 };
const LINGER = { midday: 1.15, evening: .9, night: .55, morning: .75 };
const PACE = { midday: 1, evening: 1, night: 1.06, morning: 1.07 };

/**
 * Read the weather once per step. With no weather the result is neutral, so
 * existing callers see no change.
 * @param {{time?: number, night?: number, rain?: number}} [weather]
 */
export function streetRhythm(weather, out = {}) {
  const has = weather && typeof weather === 'object';
  const time = has && Number.isFinite(weather.time) ? weather.time : null;
  const night = has && Number.isFinite(weather.night) ? weather.night : 0;
  out.active = !!has;
  out.phase = time != null ? phaseAt(time) : night > .6 ? 'night' : 'midday';
  out.time = time ?? TYPICAL[out.phase];
  out.rain = has && Number.isFinite(weather.rain) ? Math.min(1, Math.max(0, weather.rain)) : 0;
  return out;
}

/**
 * How busy one spot is now, as a quota multiplier: under 1 is quieter, up to
 * 1.25 at an active venue. Shop frontage stays livelier than residential verges.
 */
export function densityAt(r, x, z, shop = false) {
  if (!r?.active) return 1;
  let d = crowdLevel(r.time, x, z, shop || inDowntown(x, z));
  for (const v of VENUES) {
    if (v.phase !== r.phase && !(r.phase === 'night' && v.phase === 'evening')) continue;
    const dist = hypot(v.x - x, v.z - z);
    if (dist < VENUE_REACH) {
      // Nightlife tails off: still a few leaving the cinema, never a crowd.
      const peak = r.phase === 'night' ? .55 : 1.25;
      d = Math.max(d, peak * (1 - .35 * dist / VENUE_REACH));
    }
  }
  return Math.min(1.25, d * (1 - .45 * r.rain));
}

/** How many of `max` people are out at this hour, where the busiest of the players is. */
export function crowdCap(r, max, players) {
  if (!r?.active) return max;
  let level = 0;
  for (const p of players ?? []) {
    level = Math.max(level, densityAt(r, p?.x, p?.z));
    if (level >= 1) break; // as full as it gets
  }
  return Math.max(2, Math.round(max * Math.min(1, level)));
}

/** Multiplier on pause length and pause chance. Rain keeps people moving. */
export function lingerFactor(r, shop = false) {
  if (!r?.active) return 1;
  const l = LINGER[r.phase] * (shop && r.phase === 'midday' ? 1.2 : 1);
  return l * (1 - .7 * r.rain);
}

/** Multiplier on ordinary walking pace (kept below the jog threshold by callers). */
export function paceFactor(r) {
  if (!r?.active) return 1;
  return PACE[r.phase] * (1 + .18 * r.rain);
}
