import { CityNavigation } from './city-navigation.js';
import { SURFACE } from './config.js';

// Local map coordinates and usable half-widths measured across the road surface.
const PARK_LANE = {
  id: 'park-lane-circuit',
  name: 'Park Lane Circuit',
  colour: '#83f1db',
  note: 'Start by the country club and wind through the curves on Park Lane, Strategy, Youssef and Red Bud.',
  roads: [18570343, 18568325, 18568722, 18568326, 18570342, 550181766],
  gates: [
    [195, 205.95, 3.6],
    [283.76, 155.02, 3.7],
    [368.01, 103.08, 3.7],
    [442.09, 151.1, 3.7],
    [416.2, 230.13, 3.8],
    [310.5, 290.36, 3.8],
    [266.27, 250.96, 3.6],
    [198, 205.96, 3.6],
  ],
};

const POLK_STREET = {
  id: 'polk-street-loop',
  name: 'Polk Street Loop',
  colour: '#ffcb79',
  note: 'Four tight turns through downtown. Follow West Polk, Locust, Bryan and Cherry back to the finish.',
  roads: [550186374, 550186375, 18568646, 1177420893, 18570162, 18569507],
  gates: [
    [65, 1348.14, 1.9],
    [199, 1346.80, 1.9],
    [245, 1306, 3.05],
    [219.04, 1258.51, 3.1],
    [103, 1260.34, 2.8],
    [46.7, 1304, 2.9],
    [69, 1348.10, 1.9],
  ],
};

// The last few metres of Trenton merge into Central before the right-hand
// fork onto Morningside. Keep the connector so every leg follows the road graph.
const LAKEVIEW = {
  id: 'lakeview-grand-prix',
  name: 'Lakeview Grand Prix',
  colour: '#ff9977',
  note: '2.53 km · Start north on Morningside. Thread the Lakeview bends, open up on Litton and brake for the right onto Trenton.',
  roads: [18570415, 18569321, 18569863, 18569317, 18570056],
  gates: [
    [846, 610, 3.6],
    [845, 513, 3.6],
    [882, 353.5, 4.1],
    [944.7, 232, 4.1],
    [1038, 107, 4.1],
    [1145, 0, 4.1],
    [1198, -94, 4.1],
    [1304.4, -84, 3.4],
    [1304.6, 143, 3.4],
    [1304.9, 377, 3.4],
    [1306, 557, 3.4],
    [1239, 725.8, 3.4],
    [1021, 727.4, 3.4],
    [846.4, 679, 3.6],
    [846, 606, 3.6],
  ],
};

function measuredCircuit(world, { roads: roadIds, gates: marks, ...description }) {
  const course = world?.course;
  const origin = course?.origin;
  if (origin?.e !== 452450 || origin?.n !== 4406715 || origin?.zone !== 15 || !Array.isArray(course.roads)) return null;
  const roads = course.roads.filter((road) => roadIds.includes(road.id));
  if (!roadIds.every((id) => roads.some((road) => road.id === id))) return null;
  const nav = new CityNavigation(roads);
  const positions = marks.map(([x, z]) => {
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
      pos, forward, right, halfWidth: marks[i][2], y: world.heightAt(x, z),
      approach: [x - forward[0] * 14, z - forward[1] * 14],
    };
  });
  const route = legs.flatMap(({ street }, i) => i ? street.slice(1) : street);
  const distance = legs.reduce((total, leg) => total + leg.distance, 0);
  return { ...description, gates, legs, route, distance };
}

export const parkLaneRoute = (world) => measuredCircuit(world, PARK_LANE);

export function cityCircuitPlans(world) {
  return [parkLaneRoute(world), measuredCircuit(world, POLK_STREET), measuredCircuit(world, LAKEVIEW)].filter(Boolean);
}
