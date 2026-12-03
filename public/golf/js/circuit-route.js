import { CityNavigation } from './city-navigation.js';
import { SURFACE } from './config.js';

export const CIRCUIT_NAME = 'Park Lane Circuit';
export const CIRCUIT_COLOUR = '#83f1db';

// Park Lane, Strategy Lane, Youssef Drive, Red Bud Lane, and northbound North Washington.
const COURSE_ROADS = [18570343, 18568325, 18568722, 18568326, 18570342, 550181766];
// Local map coordinates and usable half-widths measured across the road surface.
const GATES = [
  [195, 205.95, 3.6],
  [283.76, 155.02, 3.7],
  [368.01, 103.08, 3.7],
  [442.09, 151.1, 3.7],
  [416.2, 230.13, 3.8],
  [310.5, 290.36, 3.8],
  [266.27, 250.96, 3.6],
  [198, 205.96, 3.6],
];

export function parkLaneRoute(world) {
  const course = world?.course;
  const origin = course?.origin;
  if (origin?.e !== 452450 || origin?.n !== 4406715 || origin?.zone !== 15 || !Array.isArray(course.roads)) return null;
  const roads = course.roads.filter((road) => COURSE_ROADS.includes(road.id));
  if (!COURSE_ROADS.every((id) => roads.some((road) => road.id === id))) return null;
  const nav = new CityNavigation(roads);
  const positions = GATES.map(([x, z]) => {
    const pos = nav.snap([x, z])?.pos;
    if (!pos || Math.hypot(pos[0] - x, pos[1] - z) > 2 || world.streetSurfaceAt(...pos) !== SURFACE.ROAD) return null;
    return pos;
  });
  if (positions.some((pos) => !pos)) return null;

  const legs = positions.slice(1).map((pos, i) => nav.between(positions[i], pos));
  if (legs.some((leg) => !leg || leg.street.length < 2)) return null;
  const gates = positions.map((pos, i) => {
    const street = legs[Math.max(0, i - 1)].street;
    const [from, to] = i === 0 ? street : street.slice(-2);
    const [x, z] = pos;
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const forward = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    const right = [-forward[1], forward[0]];
    return {
      pos, forward, right, halfWidth: GATES[i][2], y: world.heightAt(x, z),
      approach: [x - forward[0] * 14, z - forward[1] * 14],
    };
  });
  const route = legs.flatMap(({ street }, i) => i ? street.slice(1) : street);
  const distance = legs.reduce((total, leg) => total + leg.distance, 0);
  return { gates, legs, route, distance, colour: CIRCUIT_COLOUR };
}
