// Street View frontage passes registered to the assembled atlas (December 2026).
// Each pass lists its own building ids, returns any other building unchanged,
// and never replaces an earlier photo fit. finish() may add yard, tree or
// frontage records once every building has been visited.
import { turnDrives } from './drive-direction.js';
import { mapCorrectionsPass } from './map-corrections.js';
import { atlasHomeFixesPass } from './atlas-home-fixes.js';
import { storageBinsPass } from './storage-bins.js';
import { walnutWestPass } from './walnut-west-photo-homes.js';
import { locustElmPass } from './locust-elm-photo-homes.js';
import { cherryWilliamsPass } from './cherry-williams-photo-homes.js';
import { samuelCowgillPass } from './samuel-cowgill-photo-homes.js';
import { northCentralPass } from './north-central-photo-homes.js';
import { northWashingtonPass } from './north-washington-fronts.js';
import { southGreenOlivePass } from './south-green-olive-photo-homes.js';
import { southJamesonWaplesPass } from './south-jameson-waples-photo-homes.js';
import { calhounMontgomeryPass } from './calhoun-montgomery-photo-homes.js';
import { landmarkFrontsPass } from './landmark-photo-fronts.js';
import { corridorFrontsPass } from './corridor-photo-fronts.js';
import { landmarkBusinessPass } from './landmark-business-fronts.js';
import { streetscapeFixturesPass } from './streetscape-photo-fixtures.js';
import { westNorthPass } from './west-north-photo-homes.js';
import { westSouthPass } from './west-south-photo-homes.js';
import { eastNorthPass } from './east-north-photo-homes.js';
import { eastSouthPass } from './east-south-photo-homes.js';
import { midTownPass } from './mid-town-photo-homes.js';
import { eastTownPass } from './east-town-photo-homes.js';
import { dec20DowntownPass } from './dec20-downtown-photo-homes.js';
import { dec20CentralNorthPass } from './dec20-central-north-photo-homes.js';
import { dec20CentralSouthPass } from './dec20-central-south-photo-homes.js';
import { dec20SouthwestPass } from './dec20-southwest-photo-homes.js';
import { dec20EastPass } from './dec20-east-photo-homes.js';
import { dec20WestPass } from './dec20-west-photo-homes.js';
import { dec20SouthPass } from './dec20-south-photo-homes.js';
import { dec20NorthPass } from './dec20-north-photo-homes.js';
import { dec20bCentralNorthPass } from './dec20b-central-north-photo-homes.js';
import { dec20bCentralSouthPass } from './dec20b-central-south-photo-homes.js';
import { dec20bSouthwestPass } from './dec20b-southwest-photo-homes.js';
import { dec20bEastPass } from './dec20b-east-photo-homes.js';
import { dec20bWestPass } from './dec20b-west-photo-homes.js';
import { dec20bSouthPass } from './dec20b-south-photo-homes.js';
import { dec20bNorthPass } from './dec20b-north-photo-homes.js';
import { dec21SouthPass } from './dec21-south-photo-scenes.js';
import { dec21NorthPass } from './dec21-north-photo-scenes.js';
import { dec21bNorthwestPass } from './dec21b-northwest-photo-homes.js';
import { dec21bNortheastPass } from './dec21b-northeast-photo-homes.js';
import { dec21bMidnorthPass } from './dec21b-midnorth-photo-homes.js';
import { dec21bWestPass } from './dec21b-west-photo-homes.js';
import { dec21bMidwestPass } from './dec21b-midwest-photo-homes.js';
import { dec21bMideastPass } from './dec21b-mideast-photo-homes.js';
import { dec21bCenterPass } from './dec21b-center-photo-homes.js';
import { dec21bEastPass } from './dec21b-east-photo-homes.js';
import { dec21bSouthPass } from './dec21b-south-photo-homes.js';
import { dec21bSitesPass } from './dec21b-sites.js';
import { dec21cRoute1Pass } from './dec21c-route1-photo-homes.js';
import { dec21cRoute2Pass } from './dec21c-route2-photo-homes.js';
import { dec21cRoute3Pass } from './dec21c-route3-photo-homes.js';
import { dec21cRoute4Pass } from './dec21c-route4-photo-homes.js';
import { dec21cRoute5Pass } from './dec21c-route5-photo-homes.js';
import { dec21cRoute6Pass } from './dec21c-route6-photo-homes.js';
import { dec21cRoute7Pass } from './dec21c-route7-photo-homes.js';
import { dec21cRoute8Pass } from './dec21c-route8-photo-homes.js';
import { dec21cRoute9Pass } from './dec21c-route9-photo-homes.js';
import { dec21cRoute10Pass } from './dec21c-route10-photo-homes.js';
import { dec21cRoute11Pass } from './dec21c-route11-photo-homes.js';
import { dec21cRoute12Pass } from './dec21c-route12-photo-homes.js';
import { dec21cRoute13Pass } from './dec21c-route13-photo-homes.js';
import { dec21cRoute14Pass } from './dec21c-route14-photo-homes.js';
import { dec21cRoute15Pass } from './dec21c-route15-photo-homes.js';
import { dec21cRoute16Pass } from './dec21c-route16-photo-homes.js';
import { dec21cRoute17Pass } from './dec21c-route17-photo-homes.js';
import { dec21cRoute18Pass } from './dec21c-route18-photo-homes.js';
import { dec27APass } from './dec27-a-photo-homes.js';
import { dec27BPass } from './dec27-b-photo-homes.js';
import { dec27CPass } from './dec27-c-photo-homes.js';
import { dec27DPass } from './dec27-d-photo-homes.js';
import { dec27EPass } from './dec27-e-photo-homes.js';
import { dec21dHiddenPass } from './dec21d-hidden-photo-homes.js';
import { elevatorPass } from './industrial-road-elevator.js';
import { dec21dAirPass } from './dec21d-from-the-air.js';

// Map corrections come first: their finish step removes demolished buildings and
// adds missing ones before any other pass's finish step looks at the list.
export const STREET_VIEW_PASSES = [mapCorrectionsPass, atlasHomeFixesPass, storageBinsPass, walnutWestPass, locustElmPass, cherryWilliamsPass, samuelCowgillPass,
  northCentralPass, northWashingtonPass, southGreenOlivePass, southJamesonWaplesPass, calhounMontgomeryPass,
  landmarkFrontsPass, corridorFrontsPass, landmarkBusinessPass, westNorthPass, westSouthPass, eastNorthPass, eastSouthPass,
  midTownPass, eastTownPass, dec20DowntownPass, dec20CentralNorthPass, dec20CentralSouthPass,
  dec20SouthwestPass, dec20EastPass, dec20WestPass, dec20SouthPass, dec20NorthPass,
  dec20bCentralNorthPass, dec20bCentralSouthPass, dec20bSouthwestPass, dec20bEastPass, dec20bWestPass, dec20bSouthPass, dec20bNorthPass,
  dec21SouthPass, dec21NorthPass,
  dec21bNorthwestPass, dec21bNortheastPass, dec21bMidnorthPass, dec21bWestPass, dec21bMidwestPass, dec21bMideastPass, dec21bCenterPass, dec21bEastPass, dec21bSouthPass, dec21bSitesPass,
  dec21cRoute1Pass, dec21cRoute2Pass, dec21cRoute3Pass, dec21cRoute4Pass, dec21cRoute5Pass, dec21cRoute6Pass, dec21cRoute7Pass, dec21cRoute8Pass, dec21cRoute9Pass, dec21cRoute10Pass,
  dec21cRoute11Pass, dec21cRoute12Pass, dec21cRoute13Pass, dec21cRoute14Pass, dec21cRoute15Pass, dec21cRoute16Pass, dec21cRoute17Pass, dec21cRoute18Pass,
  dec27APass, dec27BPass, dec27CPass, dec27DPass, dec27EPass,
  dec21dHiddenPass, elevatorPass,
  dec21dAirPass, // after every photo pass: a street photo always wins over the view from the air
  streetscapeFixturesPass];

export function fitStreetViewBlocks(course, passes = STREET_VIEW_PASSES) {
  if (!course.outerSouthAtlas || course.origin?.e !== 452450 || course.origin?.n !== 4406715) return;
  for (let i = 0; i < course.buildings.length; ++i) {
    const b = course.buildings[i];
    if (b.style?.source === 'seen' || b.fit?.streetReference) continue;
    for (const pass of passes) {
      const revised = pass.fit(b, course);
      if (revised !== b) { course.buildings[i] = revised; break; }
    }
  }
  for (const pass of passes) pass.finish?.(course);
  turnDrives(course);
}
