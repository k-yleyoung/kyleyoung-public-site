import { CityNavigation } from './city-navigation.js';
import { SURFACE } from './config.js';

// Local map coordinates and usable half-widths measured across the road surface.
const PARK_LANE = {
  id: 'park-lane-circuit',
  name: 'Park Lane Circuit',
  colour: '#83f1db',
  note: 'Start by the country club and wind through the curves on Park Lane, Strategy, Youssef and Red Bud.',
  entry: 15, law: 0.4,
  roads: [18570343, 18568325, 18568722, 18568326, 18570342, 550181766],
  gates: [
    [195, 205.95, 3.6],
    [283.76, 155.02, 3.7],
    [368.01, 103.08, 3.7],
    [442.09, 151.1, 3.7],
    [416.2, 230.13, 3.8],
    [310.5, 290.36, 3.8],
    [263.6, 250.96, 3.6],
    [198, 205.96, 3.6],
  ],
  runoff: [110, 206],
};

const POLK_STREET = {
  id: 'polk-street-loop',
  name: 'Polk Street Loop',
  colour: '#ffcb79',
  note: 'Four tight turns through downtown. Follow West Polk, Locust, Bryan and Cherry back to the finish.',
  entry: 20, law: 0.6,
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
  entry: 30, law: 0.3,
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

const AFTER_DARK = {
  id: 'square-after-dark',
  name: 'Square After Dark',
  colour: '#c79bff',
  note: '1.6 km · Six right-angle corners past the courthouse and down to 3rd Street. Drivers meet here once it is dark.',
  entry: 40, law: 0.7, night: true,
  roads: [18570239, 18569729, 199051756, 18568646, 550185230, 18569507],
  gates: [
    [90.11, 1643.83, 3.4],
    [290, 1644.2, 3.4],
    [339.6, 1740, 3.4],
    [290, 1839.2, 3.4],
    [248.05, 1929.99, 3.4],
    [248, 2080.04, 3.4],
    [130.07, 2155.85, 3.8],
    [49.95, 2060.01, 3.4],
    [49.73, 1900.05, 3.4],
    [50.08, 1739.96, 3.4],
    [86.09, 1643.78, 3.4],
  ],
};

const HARVESTER = {
  id: 'harvester-loop',
  name: 'Harvester Loop',
  colour: '#ffd75e',
  note: 'Wide southside streets past the yards: Ryan Lane, Brunswick, McCormick, Harvester and a long run up South Washington.',
  entry: 30, law: 0.45,
  roads: [18569284, 18569801, 18569250, 18570263, 142747266, 1529362718, 550181761],
  gates: [
    [639.98, 2966.95, 3.65],
    [811.07, 3059.98, 3.65],
    [811.86, 3330.04, 3.65],
    [870.06, 3454.18, 3.4],
    [929.76, 3600.01, 3.4],
    [800.3, 3771.35, 3.65],
    [420.44, 3781.33, 3.65],
    [214.88, 3600.03, 9.2],
    [211.88, 3199.97, 9.2],
    [330.13, 2976.2, 3.65],
    [619.92, 2967.36, 3.65],
  ],
};

const HIGHWAY = {
  id: 'thirty-six-loop',
  name: 'Highway 36 Loop',
  colour: '#8fc2ff',
  note: '5.1 km · Down Mitchell and flat out along the eastbound highway, then left across it onto a gravel road and home on the county blacktop.',
  entry: 50, law: 0.4,
  roads: [550185228, 1529362717, 550185227, 407549551, 116657024, 1464428461, 18569611, 18569885, 18569224, 18569889, 479777039, 479777035, 18569142],
  gates: [
    [1352.1, 3650, 3.8],
    [1393.83, 3839.71, 3.8],
    [1638.73, 3943.71, 5.3],
    [2050.2, 3821.69, 4.05],
    [2600.06, 3762.47, 4.05],
    [2996.4, 3690, 3.2],
    [2993.6, 3419.95, 3.2],
    [2988.99, 3099.99, 3.2],
    [2800.09, 2930.5, 3.4],
    [2200.08, 2939.85, 3.4],
    [1600.24, 2953.81, 3.4],
    [1342.73, 3080, 3.8],
    [1348.56, 3399.99, 3.8],
    [1352.03, 3640.05, 3.8],
  ],
};

const GRAVEL = {
  id: 'north-county-gravel',
  name: 'North County Gravel',
  colour: '#e9b872',
  note: '5.6 km, start to finish · Loose, narrow and hilly. A farm lane north, a short piece of highway, then gravel all the way east.',
  entry: 35, law: 0.1,
  roads: [18569633, 18568224, 18570528, 18569132, 18570227],
  gates: [
    [-1057.69, 295.16, 3.3],
    [-1115.08, 151.99, 3],
    [-1141.68, -212.54, 3],
    [-1318.19, -420.04, 3],
    [-1318.62, -699.56, 3],
    [-1214.74, -1019.86, 3],
    [-1079.95, -1072.99, 3.83],
    [-929.57, -1080.47, 3.56],
    [-859.92, -1290.04, 3.4],
    [-986.96, -1522.03, 3.4],
    [-1096.7, -1900, 3.4],
    [-1094.06, -2400, 3.2],
    [-900, -2668.01, 3.2],
    [-300.01, -2682.4, 3.2],
    [299.98, -2689.58, 3.2],
    [700, -2697.4, 3.2],
  ],
  runoff: [960, -2701],
};

const RIVER_BOTTOM = {
  id: 'river-bottom-run',
  name: 'River Bottom Run',
  colour: '#7fe39a',
  note: '2.2 km, start to finish · East on Old 36, over the highway on Washington, then west along the edge of the river bottom.',
  entry: 25, law: 0.2,
  roads: [1177420489, 116656658, 550180640, 1529362719, 550179264, 550179268, 550179267, 550179262, 199023548],
  gates: [
    [-708.99, 3831.17, 3.4],
    [-396.97, 3815.5, 3.4],
    [2.03, 3797.66, 3.65],
    [215.79, 3859.91, 9.2],
    [215.33, 4040.1, 3.8],
    [179, 4121.08, 3.4],
    [-22.09, 4024.32, 3.4],
    [-398.08, 3973.77, 3.4],
    [-698.96, 3943.32, 3.4],
  ],
  runoff: [-930, 3963],
};

/**
 * A course with its gates on the real streets. `entry` (dollars), `law` (how likely the police take an interest) and
 * `night` belong to races against other drivers (street-race.js); `runoff` is where a course that does not end where
 * it began leaves room to stop.
 */
function measuredCircuit(world, { roads: roadIds, gates: marks, runoff, ...description }) {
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
  const after = runoff ? nav.between(positions.at(-1), nav.snap(runoff).pos)?.street ?? null : null;
  return { ...description, gates, legs, route, distance, streets: roads, ...(after && { after }) };
}

export const parkLaneRoute = (world) => measuredCircuit(world, PARK_LANE);

export function cityCircuitPlans(world) {
  return [PARK_LANE, POLK_STREET, LAKEVIEW, AFTER_DARK, HARVESTER, HIGHWAY, GRAVEL, RIVER_BOTTOM]
    .map((course) => measuredCircuit(world, course)).filter(Boolean);
}
