import { SURFACE, YARD } from './config.js';
import { COUNTRY_CLUB, GREEN_HILLS_COURSE, golfWorld } from './golf-courses.js';
import { pointInPolygon } from './world.js';

const metres = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const position = (at) => Array.isArray(at) && at.length >= 2 && Number.isFinite(at[0]) && Number.isFinite(at[1]);
const PUTTS = ['Short putt', 'Medium putt', 'Long putt'];

// The putting surface is surveyed. These are game practice positions within its outline.
const COUNTRY_CLUB_PUTTING = {
  name: 'Country Club Putting Green',
  access: [77.8, 204.1],
  putts: [
    { tee: [89.1, 206.4], pin: [90.93, 206.4], color: '#f4cc62' },
    { tee: [89, 201.1], pin: [84.6, 202.4], color: '#7edec3' },
    { tee: [82.5, 208.5], pin: [90.12, 203.435], color: '#8fc5fa' },
  ],
};

const dryGround = (world, at) => position(at) && world.inBounds(...at) && world.inProperty(...at)
  && !world.buildingAt(...at) && !world.waterAt(...at);
const onGreen = (world, at) => dryGround(world, at) && world.surfaceAt(...at) === SURFACE.GREEN;

/** Shared putting positions for the practice session and the course furniture. */
export function countryClubPracticeGreen(world) {
  const plan = COUNTRY_CLUB_PUTTING;
  const green = world.course?.features?.green?.find(poly => pointInPolygon(...plan.putts[0].pin, poly));
  if (!green || !dryGround(world, plan.access)) return null;
  const playable = (at) => pointInPolygon(...at, green) && onGreen(world, at);
  return plan.putts.every(({ tee, pin }) => playable(tee) && playable(pin)) ? plan : null;
}

function shot(kind, station, tee, pin) {
  const distance = metres(tee, pin);
  const target = kind === 'putting' ? `${Math.round(distance * 3 / YARD)} ft` : `${Math.round(distance / YARD)} yd`;
  return { kind, station, tee: tee.slice(0, 2), pin: pin.slice(0, 2), target };
}

function puttingFacility(world, courseId, puttingGreen) {
  if (!dryGround(world, puttingGreen?.access)) return null;
  const stations = (puttingGreen.putts ?? []).flatMap(({ tee, pin }, i) => {
    if (!onGreen(world, tee) || !onGreen(world, pin)) return [];
    const name = PUTTS[i] ?? 'Practice putt';
    const plan = shot('putting', name, tee, pin);
    return [{ name: `${name} · ${plan.target}`, shots: [plan] }];
  });
  return stations.length ? {
    kind: 'putting', id: `${courseId}-putting`, courseId, title: puttingGreen.name, label: 'Practice putting',
    x: puttingGreen.access[0], z: puttingGreen.access[1], reach: 4, stations,
  } : null;
}

/** Playable stations come from surveyed range and putting surfaces on the course terrain. */
export function practiceFacilities(atlasWorld) {
  const facilities = [];
  const world = golfWorld(atlasWorld, GREEN_HILLS_COURSE);
  if (world) {
    const { drivingRange, puttingGreen } = world.course;
    if (dryGround(world, drivingRange?.access)) {
      const targets = (drivingRange.targets ?? []).filter(target => dryGround(world, target.pos));
      const stations = (drivingRange.stations ?? []).filter(station => dryGround(world, station.tee)).map(station => ({
        name: station.name, shots: targets.map(target => shot('range', station.name, station.tee, target.pos)),
      }));
      if (stations.length && targets.length) facilities.push({
        kind: 'range', id: 'green-hills-range', courseId: GREEN_HILLS_COURSE,
        title: drivingRange.name, label: 'Practice at the driving range',
        x: drivingRange.access[0], z: drivingRange.access[1], reach: 4, stations,
      });
    }
    const putting = puttingFacility(world, GREEN_HILLS_COURSE, puttingGreen);
    if (putting) facilities.push(putting);
  }
  const clubPutting = puttingFacility(atlasWorld, COUNTRY_CLUB, countryClubPracticeGreen(atlasWorld));
  if (clubPutting) facilities.push(clubPutting);
  return facilities;
}

/** The shot engine uses a hole shape for its aim, camera and map, even during practice. */
export function practiceCourse({ tee, pin }) {
  return {
    singleLoop: true,
    holes: [{ n: 1, tees: [{ pos: tee, par: 1, yards: Math.round(metres(tee, pin) / YARD), hcp: 1 }],
      pins: [pin], path: [tee, pin] }],
  };
}
