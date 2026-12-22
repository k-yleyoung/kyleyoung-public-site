import { fitFreightYard } from './edgerton-freight.js';
import { fitEdgerton } from './edgerton-photo-homes.js';
import { applyMartinHerrimanPhotoFit } from './martin-herriman-photo-homes.js';
import { applyHerrimanBungalowFit } from './herriman-bungalows.js';
import { fitHerrimanBlocks } from './herriman-photo-homes.js';
import { fitHillBlocks } from './hill-photo-homes.js';
import { fitRyanBlocks } from './ryan-photo-fronts.js';
import { fitThirdWest } from './third-west-photo-homes.js';
import { fitBrunswickBlocks } from './brunswick-photo-homes.js';
import { applyEastGardens } from './east-gardens.js';
import { fitMackBlocks } from './mack-photo-homes.js';
import { fitJacksonBlocks } from './jackson-photo-homes.js';
import { fitThirdStreet } from './third-street-fronts.js';
import { applyPaulGardens, fitPaulBlocks } from './paul-photo-homes.js';
import { fitEastSide, eastSideTrees } from './east-side-fronts.js';
import { fitWoodwardBlocks } from './woodward-blocks.js';
// Street panorama references, from the 11th Street green
// south to Mechanic. Verge widths and the locations between views are estimated.
import { polkPhotoFit } from './polk-photo-homes.js';
import { eastonPhotoFit } from './easton-photo-homes.js';
import { northmaplePhotoFit } from './northmaple-photo-homes.js';
import { tenthPhotoFit } from './tenth-photo-homes.js';
import { SURFACE, groundCopy } from './config.js';
import { hasChillicotheCivicMap } from './civic-geometry.js';

// Easton runs north in the road graph. Use the same centrelines for the
// pedestrian routes, street texture, map and the surface underfoot.
function easton(from, to, left, right, extra) {
  const sidewalkSurvey = {};
  const walks = [];
  for (const [side, path] of [['left', left], ['right', right]]) {
    if (!path) continue;
    const width = side === 'left' ? 1.17 : 1.24;
    const pts = path.slice().reverse();
    sidewalkSurvey[side] = { width, pts };
    walks.push([width, pts]);
  }
  return { road: 18568197, from, to, walks, finish: { sidewalkSurvey }, ...extra };
}

export const EASTON_STREETS = [
  // 2362, 2363, 2365. The short section near Maple joins the existing north walk.
  { road: 18568184, from: [594, 1118.2], to: [700.4, 1116.9],
    walks: [[1.2, [[657.4, 1110.5], [674.1, 1110.2], [691.8, 1110], [695.9, 1111.6]]],
      [1.2, [[704.9, 1111.1], [708.1, 1109.8], [724.6, 1109.5], [735, 1109.3]]]],
    poles: [[647.9, 1112.5], [682.2, 1111.85], [707.6, 1111.56], [731.2, 1111.23]] },
  // 2403, 2404 and 2410 show an uncurbed narrow street and tall utility poles.
  // The line meets 10th Street at the pole on its north verge (trenton-details.js); 2353 is clear at the west corner.
  { road: 18568197, from: [594, 1118.2], to: [593.1, 1006.7],
    poles: [[588, 1016.8], [588.5, 1046.4], [588.7, 1078.7, 'service loops']] },
  // 2413–2428. Maintain the break at the alley by the garages.
  easton([595.2, 1285.2], [594.9, 1240],
    [[588, 1235.6], [587.8, 1250], [588, 1265.2], [588.2, 1281.7]],
    [[601.4, 1235.2], [601.8, 1251.3], [602.4, 1267.7], [602.5, 1281.7]], {
      poles: [[600, 1239.6], [600.4, 1264.1], [600.6, 1294.5], [600.9, 1329.8, 'transformers'],
        [601.2, 1352.1], [601.4, 1385.9], [601.6, 1418.4], [601.8, 1447.1]],
      lawn: { bounds:[599, 1240, 613, 1282], spacing:1.47 },
    }),
  // 2425–2433. West Polk junction, distinct walks both sides of Easton.
  easton([595.7, 1343.5], [595.2, 1285.2],
    [[588.3, 1289.1], [588.5, 1308.4], [588.7, 1336.5], [590.7, 1338.7]],
    [[602.6, 1289.1], [602.8, 1310.2], [603, 1336.3], [600.5, 1338.2]]),
  { road: 550186375, from:[499, 1344.7], to:[595.7, 1343.5],
    walks:[[1.14, [[554, 1337.1], [575, 1336.8], [588.7, 1336.5]]],
      [1.2, [[544, 1352.1], [569, 1351.8], [588.8, 1351.5]]]],
    poles:[[541.2, 1349.9], [571.6, 1349.5], [588.1, 1349.2]] },
  // 2465–2475. Narrow unmarked asphalt with a footway along the north lawns.
  { road:550186375, from:[647.3,1342.5], to:[701.4,1342],
    finish:{markings:'none'}, walks:[[1.13, [[650,1335.1],[669.4,1334.55],[692.3,1334],[696.5,1336.3]]]] },
  { road:550186375, from:[701.4,1342], to:[770.4,1340.9],
    finish:{markings:'none'}, walks:[[1.16, [[706.8,1336.4],[710.4,1334.1],[737.6,1333.7],[761.3,1333.4],[785,1332.7]]]],
    poles:[[708.2,1347.7], [736.7,1347], [763.6,1346.54], [800.2,1346.1]] },
  // 2434–2440. The hall and the open field have one continuous walk.
  easton([596.2, 1407], [595.7, 1343.5],
    [[591.1, 1348.6], [588.8, 1351.5], [589, 1370.1], [589.3, 1403.1]],
    [[600.6, 1348.4], [603, 1351.2], [603.4, 1386.7], [603.5, 1407]]),
  easton([596.5, 1455.1], [596.2, 1407],
    [[589.3, 1410.9], [589.5, 1433.5], [589.7, 1448], [591.7, 1450.5]],
    [[603.5, 1407], [603.6, 1432.8], [603.7, 1447.5], [601.6, 1450.3]], {
      lawn: { bounds:[601, 1406, 657, 1451], spacing:1.52 },
    }),
  // 2441–2449. The walk continues east along the edge of the open field.
  { road:18570518, from:[649.9, 1457.5], to:[596.5, 1455.1],
    walks:[[1.2, [[603.7, 1447.5], [624.4, 1449.1], [645.8, 1449.8]]]],
    poles:[[606.8, 1461.7], [636, 1462.1], [665.8, 1462]] },
];

// Frames 2383 and 2386 look across this lot from opposite directions.
// Both show mown grass, trees and a remnant drive in place of this old
// footprint. Require the exact old Overture ring so a later survey wins.
const oldRing = [[772.92,988.47],[772.98,979.59],[764.07,979.53],[764.09,976.76],[753.3,976.69],[753.23,988.35]];
export function withEleventhGreen(course) {
  if (!hasChillicotheCivicMap(course) || course.eleventhGreen) return course;
  const old = course.buildings?.find(b => b.id === 708289095);
  if (old?.kind !== 'house' || old.src !== 'overture' || old.fit || old.door || old.roofParts?.length
      || old.poly?.length !== oldRing.length
      || oldRing.some(([x,z],i) => Math.hypot(x-old.poly[i][0],z-old.poly[i][1]) > .05)) return course;
  return {
    ...course, eleventhGreen:old.poly, buildings:course.buildings.filter(b=>b!==old),
    photoTrees:[...(course.photoTrees ?? []), [771.4,992.7,7.8,3.5,0], [776.4,986,12.8,4.2,0],
      [755.1,988.6,7.5,3.1,0], [765.2,963,8.1,2.7,0]],
    features:{...course.features, surveyedPavement:[...(course.features?.surveyedPavement ?? []),
      { material:'concrete', traction:'path', colour:'#bdb6a1',
        poly:[[750.85,998.1],[751.16,991.55],[754.17,991.51],[754.35,998.1]] }]},
  };
}

// Unpaint the matching collision cells in both resolutions. Leave all
// other land types and the downloaded source buffers intact.
export function clearVacantSite(grid, ring, raw, contains) {
  if (!grid || !raw || !ring?.length) return raw;
  let result = raw;
  const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
  const loX = Math.max(0, Math.floor((Math.min(...xs)-grid.x0)/grid.cell));
  const hiX = Math.min(grid.w-1, Math.floor((Math.max(...xs)-grid.x0)/grid.cell));
  const loZ = Math.max(0, Math.floor((Math.min(...zs)-grid.z0)/grid.cell));
  const hiZ = Math.min(grid.h-1, Math.floor((Math.max(...zs)-grid.z0)/grid.cell));
  for (let j=loZ; j<=hiZ; j++) for (let i=loX; i<=hiX; i++) {
    const n = j*grid.w+i;
    if (raw[n] !== SURFACE.BUILDING ||
        !contains(grid.x0+(i+.5)*grid.cell, grid.z0+(j+.5)*grid.cell, ring)) continue;
    if (result===raw) result=groundCopy(raw);
    result[n]=SURFACE.ROUGH;
  }
  return result;
}

// These photographs were registered to the assembled atlas. Fitting the
// raw rows earlier would stop alignSurvey from installing the LiDAR outlines.
export function fitEastonBlocks(course) {
  if (!hasChillicotheCivicMap(course) || !course.outerEastAtlas || !course.outerSouthAtlas || !course.outerWestAtlas) return;
  const trees = [], exclusions = [], paul = [];
  const grounds = { exclusions, paving: [], parked: [], trees: [], profiles: [], lawns: [], unmown: [], details: [] }, gardens = [];
  for (const [i,b] of course.buildings.entries()) {
    const bungalow = applyHerrimanBungalowFit(b, grounds);
    if (bungalow !== b) { course.buildings[i] = bungalow; continue; }
    const ryan = fitRyanBlocks(b, grounds);
    if (ryan !== b) { course.buildings[i] = ryan; continue; }
    if ((b.kind !== 'house' && b.kind !== 'garage') || b.fit || b.door || b.venue || b.style?.source === 'seen') continue;
    const home = polkPhotoFit(eastonPhotoFit(northmaplePhotoFit(tenthPhotoFit(b))));
    const fitted = home === b ? fitWoodwardBlocks(b) : home;
    const east = fitted === b ? fitEastSide(b) : fitted;
    if (east !== fitted) trees.push(...eastSideTrees(east));
    const previous = east === b ? fitPaulBlocks(b, exclusions) : east;
    if (previous !== east) paul.push(previous.id);
    let revised = previous;
    if (revised === b) revised = fitThirdStreet(b, grounds);
    if (revised === b) revised = fitJacksonBlocks(b, exclusions);
    if (revised === b) revised = fitMackBlocks(b, exclusions);
    if (revised !== previous) gardens.push(b.id);
    if (revised === b) revised = fitBrunswickBlocks(b, grounds);
    if (revised === b) revised = fitThirdWest(b, grounds);
    if (revised === b) revised = fitHillBlocks(b, grounds);
    if (revised === b) revised = fitHerrimanBlocks(b, grounds);
    if (revised === b) revised = applyMartinHerrimanPhotoFit(b, grounds);
    if (revised === b) revised = fitEdgerton(b, grounds);
    if (revised === b) revised = fitFreightYard(b, grounds);
    if (revised !== b) course.buildings[i] = revised;
  }
  if (exclusions.length) course.photoTreeExclusions = [...(course.photoTreeExclusions ?? []), ...exclusions];
  if (trees.length) course.photoTrees = [...(course.photoTrees ?? []), ...trees];
  if (paul.length) applyPaulGardens(course, paul);
  if (grounds.parked.length) course.thirdStreetParking = grounds.parked;
  if (gardens.length) applyEastGardens(course, gardens);
  if (grounds.trees.length) course.photoTrees = [...(course.photoTrees ?? []), ...grounds.trees];
  if (grounds.profiles.length) course.treeCrownProfiles = [...(course.treeCrownProfiles ?? []), ...grounds.profiles];
  if (grounds.lawns.length) course.mownLawns = [...(course.mownLawns ?? []), ...grounds.lawns];
  if (grounds.unmown.length) course.unmownYards = [...(course.unmownYards ?? []), ...grounds.unmown];
  if (grounds.details.length) course.features = { ...course.features,
    brunswickDetails: [...(course.features?.brunswickDetails ?? []), ...grounds.details] };
  if (grounds.paving.length) course.features = { ...course.features,
    surveyedPavement: [...(course.features?.surveyedPavement ?? []), ...grounds.paving] };
}
