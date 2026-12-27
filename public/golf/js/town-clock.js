// How busy Chillicothe is, by the hour, the day of the week and the part of town. One policy for the cars
// (traffic.js `demand`) and the people on the sidewalks (street-rhythm.js, peds.js).
//
// It reads only the town's shared seconds (systems.traffic.time: the host's, sent to everyone in a room), through
// the same clock face the phone shows. A player's own sky choice (roam.js `sky`) never reaches it.

import { gameClock } from './phone-core.js';

/** Sunday first. The town's clock starts at noon on a Friday, so a new game runs into the busiest evening. */
export const WEEKDAYS = Object.freeze(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
const FIRST_DAY = 5;
const DAY = 960;

/**
 * The hour (0-24) and day of the week (0 = Sunday, changing at midnight) at a moment of the shared clock.
 * @param {number} seconds systems.traffic.time
 */
export function townTime(seconds, out = {}) {
  const { hours, day } = gameClock(seconds);
  out.hours = hours;
  // Game days are counted from noon: the morning half already belongs to the next date.
  out.weekday = ((FIRST_DAY + day + (hours < 12 ? 1 : 0)) % 7 + 7) % 7;
  return out;
}

/** The courthouse square and the shopping streets round it, out to where the kerb parking ends. */
const DOWNTOWN = { x: 235, z: 1690, r: 230 };
/** Streets round the high, elementary, technical and parochial schools fill when classes start and end. */
const SCHOOLS = [[104, -1693], [207, -1953], [-421, 1099], [419, 1159]];
const SCHOOL_REACH = 260;
/** US 36 across the south of town: through traffic runs all night. */
const HIGHWAY = { z0: 3620, z1: 4060 };

/** The part of town a spot belongs to: 'downtown', 'school', 'highway' or 'town'. */
export function areaAt(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 'town';
  if ((x - DOWNTOWN.x) ** 2 + (z - DOWNTOWN.z) ** 2 < DOWNTOWN.r ** 2) return 'downtown';
  if (z > HIGHWAY.z0 && z < HIGHWAY.z1) return 'highway';
  for (let i = 0; i < SCHOOLS.length; i++) if ((x - SCHOOLS[i][0]) ** 2 + (z - SCHOOLS[i][1]) ** 2 < SCHOOL_REACH ** 2) return 'school';
  return 'town';
}

// Levels at hours of the day, joined by straight lines and wrapping at midnight. Cars: 1 is every car the
// graphics quality allows. Work and school start about 8, school lets out about 3:15, work at 5.
const CARS = {
  weekday: [[0, .1], [3, .05], [5, .14], [6.5, .5], [7.5, 1], [8.25, 1], [9.5, .7], [11, .75], [12, .92], [13.5, .75],
    [15, .92], [16, .9], [17, 1], [17.75, 1], [19, .65], [21, .4], [22.5, .22]],
  friday: [[0, .1], [3, .05], [5, .14], [6.5, .5], [7.5, 1], [8.25, 1], [9.5, .7], [11, .78], [12, .94], [13.5, .8],
    [15, .95], [17, 1], [20, .8], [22, .55], [23.25, .3]],
  saturday: [[0, .22], [3, .06], [6, .16], [9, .6], [11, .85], [14, .85], [17, .75], [20, .65], [22.5, .35]],
  sunday: [[0, .2], [3, .05], [7, .15], [9.25, .55], [10.5, .45], [12, .75], [15, .55], [18, .45], [21, .22]],
};
const CARS_DOWNTOWN = {
  weekday: [[18, .7], [20, .42], [22, .18]],
  friday: [[17, 1], [21.5, 1], [23, .5]],
  saturday: [[17, .85], [21.5, .85], [23, .4]],
  sunday: [[18, .3], [21, .15]],
};
/** Trucks and through traffic keep US 36 moving. */
const HIGHWAY_FLOOR = .3;

// People out walking: 1 is an ordinary full sidewalk, up to 1.25 when a place is at its busiest.
const WALKERS = {
  town: [[0, .14], [3, .05], [5.5, .12], [6.75, .5], [8, .75], [10, .8], [12, 1], [15, 1], [18, .95], [20, .72], [22, .32]],
  downtown: [[0, .16], [3, .05], [5.5, .12], [7, .6], [8, .85], [10, 1], [11.75, 1.25], [13.75, 1.22], [15, 1.05],
    [17.25, 1.15], [18.5, .9], [20, .8], [22, .34]],
  nightOut: [[17, 1.2], [19, 1.25], [21.5, 1.2], [23, .6]], // Friday, and most of it again on Saturday
  school: [[7, .7], [7.4, 1.2], [8.1, 1.2], [8.5, .7], [14.75, .9], [15.1, 1.25], [15.75, 1.2], [16.25, .95]],
};
/** Sunday mornings: shops shut, people in church. */
const SUNDAY = [[5, 1], [7, .6], [11, .6], [13, 1]];

function curve(knots, hours) {
  const n = knots.length;
  let i = 0;
  while (i < n && knots[i][0] <= hours) i++;
  const [h0, a] = knots[(i + n - 1) % n], [h1, b] = knots[i % n];
  const span = (h1 - h0 + 24) % 24 || 24;
  return a + (b - a) * ((hours - h0 + 24) % 24) / span;
}
/** A curve that covers only part of the day; null outside it. */
const during = (knots, hours) => (hours >= knots[0][0] && hours <= knots.at(-1)[0] ? curve(knots, hours) : null);

const kindOfDay = (weekday) => (weekday === 0 ? 'sunday' : weekday === 5 ? 'friday' : weekday === 6 ? 'saturday' : 'weekday');
const schoolDay = (weekday) => weekday > 0 && weekday < 6;
const NOW = {};

/**
 * Share (0-1) of the cars the graphics quality allows that are out on the streets round a spot.
 * @param {number} seconds the shared clock (systems.traffic.time)
 */
export function trafficLevel(seconds, x, z) {
  const { hours, weekday } = townTime(seconds, NOW);
  const area = areaAt(x, z), day = kindOfDay(weekday);
  let level = curve(CARS[day], hours);
  if (area === 'downtown') level = during(CARS_DOWNTOWN[day], hours) ?? level;
  if (area === 'highway') level = Math.max(level, HIGHWAY_FLOOR);
  if (area === 'school' && schoolDay(weekday)) level = Math.max(level, Math.min(1, during(WALKERS.school, hours) ?? 0));
  return level;
}

/**
 * How full the sidewalks are round a spot (0-1.25). `shop` marks a storefront walk anywhere in town.
 * @param {number} seconds the shared clock (systems.traffic.time)
 */
export function crowdLevel(seconds, x, z, shop = false) {
  const area = shop ? 'downtown' : areaAt(x, z);
  if (seconds !== CROWD.seconds) { CROWD.seconds = seconds; CROWD.downtown = CROWD.town = CROWD.highway = CROWD.school = -1; }
  return CROWD[area] < 0 ? (CROWD[area] = crowdIn(area, seconds)) : CROWD[area];
}

/** The levels at one moment: the same for everybody in a part of town, so they are worked out once a step. */
const CROWD = { seconds: NaN, downtown: -1, town: -1, highway: -1, school: -1 };
function crowdIn(area, seconds) {
  const { hours, weekday } = townTime(seconds, NOW);
  let level = curve(area === 'downtown' ? WALKERS.downtown : WALKERS.town, hours);
  if (area === 'downtown' && (weekday === 5 || weekday === 6)) {
    const out = during(WALKERS.nightOut, hours);
    if (out !== null) level = Math.max(level, weekday === 5 ? out : out * .85);
  }
  if (area === 'school' && schoolDay(weekday)) level = Math.max(level, during(WALKERS.school, hours) ?? 0);
  if (weekday === 0) level *= during(SUNDAY, hours) ?? 1;
  return level;
}
