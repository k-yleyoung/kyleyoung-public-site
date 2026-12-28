import './gfx-environment.js'; // first: the materials' environment probe hook (gfx-lighting)
import { clearTowerTrees } from './local-tower.js';
import { withCalhounSite } from './calhoun-site.js';
import { nightBuilding, nightApproaches } from './nightlife.js';
import { clubBuilding } from './golf-clubhouses.js';
import { fitStreetViewBlocks } from './street-view-blocks.js';
import { clearSurveyedDrives, correctPhotoTrees, settleUnseenConifers } from './dec21b-trees.js';
import { trueCrowns } from './veg-crown-survey.js';
import { applyPavingSurvey } from './paving-survey.js';
import { fitDaleNeighbors } from './dale-neighbors.js';
import { fitDaleDrive } from './dale-drive.js';
import { fitArcadiaHomes } from './arcadia-homes.js';
import { fitBrennanHomes } from './brennan-homes.js';
import { fitTomahawkHomes } from './tomahawk-homes.js';
import { fitThompsonBend } from './thompson-bend.js';
import { fitFairviewDoniphan } from './fairview-doniphan.js';
import { fitBrokenArrowHomes } from './broken-arrow-homes.js';
import { fitAdamDrive } from './adam-drive.js';
import { fitFairStreet } from './fair-street.js';
import { fitShawneeDrive } from './shawnee-drive.js';
import { fitMohawkFronts } from './mohawk-fronts.js';
import { fitOaklawnHomes } from './oaklawn-homes.js';
import { fitCedarInfill } from './cedar-infill.js';
import { fitMohawkInfill } from './mohawk-infill.js';
import { fitCountryInfill } from './country-infill.js';
import { fitAdamInfill } from './adam-infill.js';
import { fitCedarReaches } from './cedar-reaches.js';
import { fitClubReaches } from './club-reaches.js';
import { fitComancheDetails } from './comanche-details.js';
import { fitFairwayDetails } from './fairway-details.js';
import { fitShawneeDetails } from './shawnee-details.js';
import { fitClubGardens } from './club-gardens.js';
import { fitNorthApproachDetail } from './north-approach-detail.js';
import { fitFairGardens } from './fair-gardens.js';
import { fitIndianHills } from './indian-hills.js';
import { fitBrennanGardens } from './brennan-gardens.js';
import { fitMohawkGardens } from './mohawk-gardens.js';
import { fitTomahawkFrontage } from './tomahawk-frontage.js';
import { fitBrokenArrowGardens } from './broken-arrow-gardens.js';
import { fitShawneeGardens } from './shawnee-gardens.js';
import { fitBlackhawkGardens } from './blackhawk-gardens.js';
import { fitArcadiaGardens } from './arcadia-gardens.js';
import { fitAdamGardens } from './adam-gardens.js';
import { fitDaleJunction } from './dale-junction.js';
import { fitTimberCourt } from './timber-court.js';
import { fitWashingtonCourt } from './washington-court.js';
import { fitClubVerges } from './club-verges.js';
import { fitTomahawkYards } from './tomahawk-yards.js';
import { fitBlackhawkVerges } from './blackhawk-verges.js';
import { fitNorthHighwaySites } from './north-highway-sites.js';
import { fitLowerThompson } from './lower-thompson.js';
import { fitFairwayFronts } from './fairway-fronts.js';
import { fitThompsonHomes } from './thompson-photo-homes.js';
import { withDaleCorridor } from './dale-corridor.js';
import { fitEastonBlocks, withEleventhGreen, clearVacantSite } from './easton-streetscape.js';
import { withCivicBlock, civicGround, civicWalk, addCivicParking } from './civic-block.js';
import { withSouthFronts } from './washington-south.js';
import { southWorkshops } from './south-workshops.js';
import { greenStreet } from './green-street.js';
import { fitSouthHomes } from './south-photo-homes.js';
import { alignSurvey, clearRoofReturns, reconcileSurveyLots } from './survey-alignment.js';
import { clearWetTrees } from './land-water.js';
import { southGroves } from './south-groves.js';
import { mergeSouthArea } from './south-area.js';
// Course data: loading, and height / surface queries shared by rendering and physics.
import { buildingPavements, pavementStations } from './pavement.js';
import { SURFACE, discard, ownGround } from './config.js';
import { HeightTiles } from './height-tiles.js';
import { bridgeCoordinatesInto, bridgeFrame, bridgeSquares, bridgeSurface, nearBridge, PARAPET_WIDTH } from './bridge.js';
import { civicTreeRecords, normalizeCivicPlaces } from './civic-geometry.js';
import { pavilionGround } from './simpson-pavilions.js';
import { withLocalVenues } from './chillicothe-buildings.js';
import { mergeEastArea } from './east-area.js';
import { mergeWestArea } from './west-area.js';
import { mergeNorthArea } from './north-area.js';
import { mergeOuterWestArea } from './outer-west-area.js';
import { mergeOuterSouthArea } from './outer-south-area.js';
import { mergeOuterEastArea } from './outer-east-area.js';
import { mergeAirportArea } from './airport-ground-area.js';
import { applyResidentialStreetSurvey } from './residential-street-survey.js';
import { withResidentialPhotoFits, withWoodrowShed } from './residential-photo-fits.js';
import { applyResidentialPhotoTrees } from './residential-photo-trees.js';
import { withCherryExchange } from './cherry-exchange.js';
import { withNorthLocust } from './north-locust.js';
import { withLocustYard } from './locust-yard.js';
import { withFairviewDrivePhotoFits } from './fairview-drive-photo-fits.js';
import { filterCulturalCornerTrees, withCulturalCornerSite } from './cultural-corner-site.js';
import { withSupercenterSite } from './retail-frontage.js';
import { withGrandDrivePhotoFits } from './grand-drive-photo-fits.js';
import { withWiseStreetPhotoFits } from './wise-street-photo-fits.js';
import { withVineGarageGround, withVineStreetPhotoFits } from './vine-street-photo-fits.js';
import { withBlackwaterSite } from './blackwater-site.js';
import { withCherryFirstChristian } from './cherry-first-christian.js';
import { withSpringhillLaundry, withSpringhillLaundryGround } from './springhill-laundry-site.js';
import { withBarnabasGround, withBarnabasWalnut } from './barnabas-walnut.js';
import { withWashingtonGround, withWashingtonSites } from './washington-district.js';
import { withRailCorridor } from './train-corridor.js';
import { pavingUnderLines, redrawStreets } from './street-lines.js';
import { drivesToStreets, treesOffStreets } from './roadside-posts.js';
import { withRoadSurvey } from './road-survey.js';
import { withKerbParking } from './kerb-parking.js';
import { likelyStyles } from './neighbour-style.js';
import { openDriveCanopies } from './drive-canopies.js';

import { readMapFiles, sampleGrid, WorldLoadError } from './map-files.js';
import { SurfaceTiles } from './surface-tiles.js';
export { WorldLoadError, loadScenicHeight } from './map-files.js';
import { inPauses } from './breathe.js';
import { StreetSurfaces } from './street-surfaces.js';
import { packBuildingFaces, packStrips } from './packed-faces.js';

/** Load the entire shared city using the map release named by the game page. */
export async function loadCityWorld(dataUrl, onProgress, fetchImpl) {
  return assembleWorld(await readMapFiles(dataUrl, onProgress, fetchImpl));
}

/** Width in metres over which fine heights fade to the coarse grid at the inner region's edge. */
const BLEND = 8;

// Numeric columns and rows avoid building a coordinate string on every
// physics query. Keep insertion order within a cell for overlapping polygons.
function addToGrid(columns, i, j, n) {
  let column = columns.get(i);
  if (!column) {
    column = new Map();
    columns.set(i, column);
  }
  const bucket = column.get(j);
  if (bucket) bucket.push(n);
  else column.set(j, [n]);
}

function polygonGrid(items, cell) {
  const columns = new Map();
  for (let n = 0; n < items.length; n++) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const p of items[n].poly) {
      left = Math.min(left, p[0]);
      top = Math.min(top, p[1]);
      right = Math.max(right, p[0]);
      bottom = Math.max(bottom, p[1]);
    }
    for (let i = Math.floor(left / cell); i <= Math.floor(right / cell); i++) {
      for (let j = Math.floor(top / cell); j <= Math.floor(bottom / cell); j++) addToGrid(columns, i, j, n);
    }
  }
  return { items, count: items.length, columns };
}

const TREE_CELL = 20;
function treeGrid(trees) {
  const columns = new Map();
  for (let i = 0; i < trees.length; i += 5) {
    addToGrid(columns, Math.floor(trees[i] / TREE_CELL), Math.floor(trees[i + 1] / TREE_CELL), i / 5);
  }
  return { trees, count: trees.length, columns };
}

// Scratch deck coordinates for the bridge queries below; each reads it before anything else can write it.
const AT = { along: 0, across: 0 };

const LATER = Symbol('set up in steps');

export class World {
  /**
   * @param {object} course parsed course.json
   * @param {Uint16Array} heights fine grid then coarse grid
   * @param {Uint8Array} surface surface codes
   * @param {Float32Array} trees records of [x, z, height, crownRadius, kind]
   * @param {Uint8Array|null} [surfaceInner] data v2: the course's finer surface grid (course.surfaceInner)
   */
  constructor(course, heights, surface, trees, surfaceInner = null) {
    if (course === LATER) return; // inSteps
    for (const _ of this.setUp(course, heights, surface, trees, surfaceInner));
  }

  /** The same world, made in steps the loading screen can pause between; returned after the last. */
  static *inSteps(...args) {
    const world = new World(LATER);
    yield* world.setUp(...args);
    return world;
  }

  *setUp(course, heights, surface, trees, surfaceInner = null) {
    course = withCalhounSite(applyResidentialStreetSurvey(course, surface));
    course = withResidentialPhotoFits(withEleventhGreen(course));
    course = withCherryFirstChristian(course);
    course = withSpringhillLaundry(course);
    course = withBarnabasWalnut(course);
    course = withVineStreetPhotoFits(course);
    course = withDaleCorridor(course);
    course = withWiseStreetPhotoFits(course, surface);
    course = withFairviewDrivePhotoFits(withNorthLocust(course));
    course = withGrandDrivePhotoFits(course, surface);
    course = withSupercenterSite(course, surface);
    course = withLocustYard(withCherryExchange(course));
    yield;
    this.course = withWashingtonSites(withLocalVenues(normalizeCivicPlaces(course), pointInPolygon));
    this.course = withSouthFronts(withCivicBlock(this.course));
    for (const building of this.course.buildings ?? []) {
      if (building.fit?.partsFromRoof === true) {
        const { partsFromRoof, ...fit } = building.fit;
        building.fit = { ...fit, parts: building.roofParts };
      }
    }
    this.heights = heights;
    this._heightTiles = null; // the outer grid once it is packed (packHeights)
    const surveyedGround = (grid, land) => {
      const green = clearVacantSite(grid, this.course.eleventhGreen, land, pointInPolygon);
      const tower = clearVacantSite(grid, this.course.calhounSite?.cleared, green, pointInPolygon);
      const pavilion = pavilionGround(grid, this.course, tower, pointInPolygon);
      const vine = withVineGarageGround(grid, this.course, pavilion, pointInPolygon);
      const laundry = withSpringhillLaundryGround(grid, this.course, vine, pointInPolygon);
      const downtown = withWashingtonGround(grid, this.course, civicGround(grid, this.course, laundry, pointInPolygon));
      return withBarnabasGround(grid, this.course, downtown, pointInPolygon);
    };
    yield;
    this.surface = surveyedGround(course.surface, surface);
    yield;
    this.surfaceInner = surfaceInner && course.surfaceInner ? surveyedGround(course.surfaceInner, surfaceInner) : null;
    yield;
    alignSurvey(this.course, this.surface, pointInPolygon, heights);
    yield;
    const outlines = new Map(this.course.buildings?.map(b => [b.id, b.poly])); // as the ground map has them
    if (this.course.buildings) this.course.buildings = this.course.buildings.map(b => {
      if (b.id === 924 && b.kind === 'school' && !b.campusExterior &&
          b.name === 'Bishop Hogan Memorial School' && b.poly?.length === 14 &&
          Math.hypot(b.poly[0][0]-403.4, b.poly[0][1]-1181.8) < .05)
        // The scan's 5.8 m cuts the gym short: two June 2026 pictures from different spots (5626, 2345) put its coping at 7.2 m.
        return { ...b, height: 7.2, ridge: 7.2, roofParts: b.roofParts?.map(p => p.eave === 5.8 ? { ...p, eave: 7.2, ridge: 7.2 } : p), campusExterior:'bishop hogan' };
      return nightBuilding(clubBuilding(b));
    });
    nightApproaches(this.course);
    fitEastonBlocks(this.course);
    greenStreet(this.course, this.surface, pointInPolygon);
    fitSouthHomes(this.course);
    yield;
    fitStreetViewBlocks(this.course);
    yield;
    fitDaleNeighbors(this.course);
    fitThompsonHomes(this.course);
    fitDaleDrive(this.course);
    fitArcadiaHomes(this.course);
    fitBrennanHomes(this.course);
    fitTomahawkHomes(this.course);
    fitThompsonBend(this.course);
    fitFairviewDoniphan(this.course);
    fitBrokenArrowHomes(this.course);
    fitAdamDrive(this.course);
    fitFairStreet(this.course);
    fitShawneeDrive(this.course);
    fitMohawkFronts(this.course);
    fitOaklawnHomes(this.course);
    fitFairwayFronts(this.course);
    fitLowerThompson(this.course);
    fitNorthHighwaySites(this.course);
    yield;
    fitBlackhawkVerges(this.course);
    fitTomahawkYards(this.course);
    fitClubVerges(this.course);
    fitTimberCourt(this.course);
    fitWashingtonCourt(this.course);
    fitCountryInfill(this.course);
    fitMohawkInfill(this.course);
    fitCedarInfill(this.course);
    fitAdamInfill(this.course);
    fitCedarReaches(this.course);
    fitClubReaches(this.course);
    fitShawneeDetails(this.course);
    fitFairwayDetails(this.course);
    fitComancheDetails(this.course);
    fitDaleJunction(this.course);
    fitClubGardens(this.course);
    fitNorthApproachDetail(this.course);
    fitFairGardens(this.course);
    fitIndianHills(this.course);
    fitBrennanGardens(this.course);
    fitMohawkGardens(this.course);
    fitAdamGardens(this.course);
    fitTomahawkFrontage(this.course);
    fitBrokenArrowGardens(this.course);
    fitShawneeGardens(this.course);
    fitBlackhawkGardens(this.course);
    fitArcadiaGardens(this.course);
    yield;
    likelyStyles(this.course); // neighbour-style.js: finishes for the buildings no photo shows, after every survey and photo pass
    openDriveCanopies(this.course); // drive-canopies.js (roads agent): canopies over a drive stand on posts; two outlines out of the road
    // Outlines the photo passes corrected or added: reconcileSurveyLots (survey-alignment.js) redraws the ground map there.
    const redrawn = this.course.buildings?.filter(b => b.poly && outlines.get(b.id) !== b.poly);
    if (redrawn?.length) this.course.redrawnLots = redrawn.map(b => ({ id: b.id, from: outlines.get(b.id) ?? null }));
    yield;
    this.surface = reconcileSurveyLots(this.course, course.surface, this.surface, pointInPolygon, this.surface !== surface);
    yield;
    this.surfaceInner = reconcileSurveyLots(this.course, course.surfaceInner, this.surfaceInner, pointInPolygon, this.surfaceInner !== surfaceInner);
    yield;
    addCivicParking(this.course);
    withRailCorridor(this.course); // train-corridor.js (trains agent): the CPKC main and siding through town (OSM); trees off the track
    withRoadSurvey(this.course); // road-survey.js (roads agent): photo-surveyed markings, paving and kerbs; gravel lots
    this.surface = redrawStreets(this.course, course.surface, this.surface); // street-lines.js (roads agent): the ground map under the streets that moved onto their real line
    this.surfaceInner = redrawStreets(this.course, course.surfaceInner, this.surfaceInner);
    yield;
    pavingUnderLines(this); // and under every other street where the map has its paving beside it
    withKerbParking(this.course); // kerb-parking.js: downtown parking lanes from the street photos, after every street survey
    yield;
    correctPhotoTrees(this.course); // dec21b-trees.js: scanned trees checked against the street photos; last, so other modules' trees keep their ids
    const planted = southGroves(this.course, clearRoofReturns(this, applyResidentialPhotoTrees(this.course, civicTreeRecords(course, trees))));
    yield;
    // dec21b-trees.js: the survey called too many broadleaf trees conifers, and marked some on driveways.
    // veg-crown-survey.js: it took poles and roof edges for trees and gave many crowns too small a radius
    // The full town replaces and narrows approaches in applyPavingSurvey below.
    // Clearing the provisional drives would drop trees that belong on the final lawn.
    const species = settleUnseenConifers(this.course, planted);
    const vegetation = trueCrowns(this.course, this.course.outerEastAtlas ? species : clearSurveyedDrives(this.course, species));
    this.trees = vegetation.trees;
    clearWetTrees(this.trees, this.course.surface, this.surface); // land-water.js
    clearTowerTrees(this.trees); // local-tower.js: the Dale Drive car park's lot is paved, in tests as in the browser
    this.treeSourceIds = vegetation.treeSourceIds;
    drivesToStreets(this.course); // roadside-posts.js (roads agent): drives reach the edge of a street that is narrower or lies elsewhere now
    yield;
    applyPavingSurvey(this); // paving-survey.js: traced lots, lanes, walks and drives, once the buildings and trees are settled
    // The traced drives are new: a return at the end of one was a parked car too, or a crown whose trunk stands beside it.
    const settled = clearSurveyedDrives(this.course, { trees: this.trees, treeSourceIds: this.treeSourceIds });
    this.trees = settled.trees;
    this.treeSourceIds = settled.treeSourceIds;
    this.bounds = course.bounds;
    this._bridges = (this.course.drivableBridges ?? []).map(bridgeFrame); // with street-bridges.js's
    this._bridgesByRoad = new Map();
    for (const bridge of this._bridges) {
      for (const road of [bridge.road, ...(bridge.approaches ?? [])]) {
        const decks = this._bridgesByRoad.get(road) ?? [];
        decks.push(bridge);
        this._bridgesByRoad.set(road, decks);
      }
    }
    yield;
    const { inner, outer } = course.height;
    this._inner = inner;
    this._outer = outer;
    this._ix1 = inner.x0 + (inner.w - 1) * inner.cell;
    this._iz1 = inner.z0 + (inner.h - 1) * inner.cell;
    this._streetSurfaces = new StreetSurfaces([
      ...(this.course.surveyedRoadSurfaces ?? []).map(sections => ({ poly: pavementPolygon(sections), surface: SURFACE.ROAD })),
      ...(this.course.features?.surveyedPavement ?? []).filter(row => row.traction === 'path')
        .map(({ poly, holes }) => ({ poly, holes, surface: SURFACE.PATH })),
      ...(this.course.frontagePavement ?? []).map(({ sections }) => ({ poly: pavementPolygon(sections), surface: SURFACE.PATH })),
      ...(this.course.features?.surveyedPavement ?? []).filter(row => row.driveable)
        .map(({ poly, holes }) => ({ poly, holes, surface: SURFACE.PATH })),
      ...(this.course.buildings ?? []).flatMap(building => buildingPavements(building).flatMap(([, spec, minWidth]) => {
        const stations = pavementStations(spec, minWidth);
        if (!stations.length) return [];
        const sections = stations.map(p => [-0.5, 0.5].map(side => [p.x + side * p.nx * p.width, p.z + side * p.nz * p.width]));
        return [{ poly: pavementPolygon(sections), surface: SURFACE.PATH }];
      })),
      ...(this.course.frontageGrass ?? []).map(({ sections }) => ({ poly: pavementPolygon(sections), surface: SURFACE.ROUGH })),
    ]);
    treesOffStreets(this); // roadside-posts.js: trunks a street now runs over step back on to its verge
    if (this.course.phone) { // packed-faces.js: 26 MB less
      packBuildingFaces(this.course.buildings);
      this.course.frontageGrass = packStrips(this.course.frontageGrass); // painted again when the graphics come back
    }
  }

  bridgeAt(x, z) {
    const bridge = this._bridgeUnder(x, z, AT);
    return bridge ? { bridge, along: AT.along, across: AT.across } : null;
  }

  /**
   * The bridge (deck or approach) at a point, with its deck coordinates written to `at`; null if none. The height,
   * guard and ceiling queries run thousands of times a frame, so this one allocates nothing.
   */
  _bridgeUnder(x, z, at) {
    const bridges = this._bridges;
    if (this._bridgeSquares?.bridges !== bridges) this._bridgeSquares = bridgeSquares(bridges);
    if (!nearBridge(this._bridgeSquares, x, z)) return null;
    for (let i = 0; i < bridges.length; i++) {
      const bridge = bridges[i];
      if (!bridgeCoordinatesInto(bridge, x, z, at)) continue;
      const approach = (bridge.approach ?? 0) + 1e-6;
      if (at.along >= -approach && at.along <= bridge.length + approach && Math.abs(at.across) <= bridge.half + 1e-6) return bridge;
    }
    return null;
  }

  bridgeGuardAt(x, z, radius = 0, elevation = Infinity) {
    const bridges = this._bridges;
    for (let i = 0; i < bridges.length; i++) {
      const bridge = bridges[i];
      if (bridgeCoordinatesInto(bridge, x, z, AT) && AT.along >= 0 && AT.along <= bridge.length
          && Math.abs(Math.abs(AT.across) - (bridge.half - PARAPET_WIDTH / 2)) <= radius + PARAPET_WIDTH / 2
          && elevation >= bridgeSurface(bridge, AT.along, this.terrainHeightAt(x, z)) - 1.2) return true;
    }
    return false;
  }

  /** Travel height in metres, including the road deck above the railway cutting. */
  heightAt(x, z, elevation = Infinity) {
    const ground = this.terrainHeightAt(x, z);
    const bridge = this._bridgeUnder(x, z, AT);
    if (!bridge) return ground;
    const road = bridgeSurface(bridge, AT.along, ground);
    return elevation < road - 1.2 ? ground : road;
  }

  /** Elevation of a specific road at a stacked crossing. Bare terrain carries the lower road. */
  roadHeightAt(x, z, road) {
    const ground = this.terrainHeightAt(x, z);
    const bridges = this._bridgesByRoad.get(road);
    if (!bridges) return ground;
    for (let i = 0; i < bridges.length; i++) {
      const bridge = bridges[i];
      if (!bridgeCoordinatesInto(bridge, x, z, AT) || Math.abs(AT.across) > bridge.half + 1e-6) continue;
      const grade = bridgeSurface(bridge, AT.along, ground);
      if (grade !== ground) return grade;
    }
    return ground;
  }

  /** The underside of a deck currently overhead, for the walking and driving cameras. */
  bridgeCeilingAt(x, z, y) {
    const bridge = this._bridgeUnder(x, z, AT);
    if (!bridge || AT.along < 0 || AT.along > bridge.length) return null;
    const along = AT.along;
    const underside = bridgeSurface(bridge, along, this.terrainHeightAt(x, z)) - .82;
    return y < underside ? underside : null;
  }

  bridgeSolidAt(x, y, z) {
    const bridge = this._bridgeUnder(x, z, AT);
    if (!bridge || AT.along < 0 || AT.along > bridge.length) return false;
    const { along, across } = AT;
    const deck = bridgeSurface(bridge, along, this.terrainHeightAt(x, z));
    const top = Math.abs(across) >= bridge.half - PARAPET_WIDTH ? .91 : .10;
    return y >= deck - .88 && y <= deck + top;
  }

  walkHeightAt(x, z, elevation) {
    const ground = this.heightAt(x, z, elevation);
    for (const step of this.course.entrySteps ?? []) {
      if (Math.abs(x - step.x) > step.width / 2 || z < step.front || z >= step.front + step.depth) continue;
      // The foot stays near the treads along a shallow continuous approach.
      const progress = (z - step.front) / step.depth;
      return Math.max(ground, step.floor + (step.base - step.floor) * progress);
    }
    if (this.course.civicHall && x > 164 && x < 169 && z > 1570 && z < 1586)
      return civicWalk(x, z, ground, (a, b) => this.heightAt(a, b));
    return ground;
  }

  // A custom terrain sampler cannot be replaced by direct DEM reads.
  terrainGrid() {
    return this.terrainHeightAt === World.prototype.terrainHeightAt && !this._heightTiles ? this.course.height : null;
  }

  /**
   * Keep the outer height grid packed (height-tiles.js), once nothing reads `heights` itself any more. Works until
   * `until` (performance.now); true when done. Every height stays the same.
   */
  packHeights(until) {
    if (this._heightTiles) return true;
    this._packing ??= new HeightTiles(this.heights, this._outer);
    if (!this._packing.pack(until)) return false;
    const plain = this.heights;
    this.heights = plain.slice(0, this._outer.offset); // the golf course's finer grid lies before it
    this._heightTiles = this._packing;
    this._packing = null;
    discard(plain);
    return true;
  }

  /** Bare-earth height, used by terrain meshes and tracks beneath the road bridge. */
  terrainHeightAt(x, z) {
    const { min, scale } = this.course.height;
    const g = this._inner;
    const tiles = this._heightTiles;
    // Nearly every query is beyond the golf course: plain comparisons first.
    if (x <= g.x0 || x >= this._ix1 || z <= g.z0 || z >= this._iz1) {
      return min + scale * (tiles !== null ? tiles.sample(x, z) : sampleGrid(this.heights, this._outer, x, z));
    }
    const edge = Math.min(x - g.x0, this._ix1 - x, z - g.z0, this._iz1 - z);
    const fine = sampleGrid(this.heights, g, x, z);
    if (edge >= BLEND) return min + scale * fine;
    const t = edge / BLEND;
    const w = t * t * (3 - 2 * t);
    return min + scale * (fine * w + (tiles !== null ? tiles.sample(x, z) : sampleGrid(this.heights, this._outer, x, z)) * (1 - w));
  }

  /** Unit ground normal [x, y, z]. */
  normalAt(x, z, eps = 0.5, elevation) {
    const dx = (this.heightAt(x + eps, z, elevation) - this.heightAt(x - eps, z, elevation)) / (2 * eps);
    const dz = (this.heightAt(x, z + eps, elevation) - this.heightAt(x, z - eps, elevation)) / (2 * eps);
    const l = Math.hypot(dx, 1, dz);
    return [-dx / l || 0, 1 / l, -dz / l || 0];
  }

  /**
   * Surface code under a point; OB outside the modelled world. Data v2 reads the course's finer
   * grid where it covers the point, else the world grid.
   */
  surfaceAt(x, z) {
    if (this.surfaceInner) {
      const g = this.course.surfaceInner;
      const i = Math.floor((x - g.x0) / g.cell);
      const j = Math.floor((z - g.z0) / g.cell);
      if (i >= 0 && j >= 0 && i < g.w && j < g.h) return this.surfaceInner[j * g.w + i];
    }
    const s = this.course.surface;
    const i = Math.floor((x - s.x0) / s.cell);
    const j = Math.floor((z - s.z0) / s.cell);
    if (i < 0 || j < 0 || i >= s.w || j >= s.h) return SURFACE.OB;
    return this.surface instanceof SurfaceTiles ? this.surface.at(i, j) : this.surface[j * s.w + i];
  }

  /** Driving surface including surveyed frontage detail down to the pavement edge. */
  streetSurfaceAt(x, z) {
    const base = this.surfaceAt(x, z);
    if (base !== SURFACE.ROUGH && base !== SURFACE.PATH) return base;
    const surveyed = this._streetSurfaces.codeAt(x, z);
    return surveyed < 0 ? base : surveyed;
  }

  inBounds(x, z) {
    const b = this.bounds;
    const tiles = this.course.tiles;
    const west = tiles?.outerWest;
    const east = tiles?.outerEast;
    if (west && x < west.seam && (z < west.minZ || z >= west.maxZ)) return false;
    if (east && x > east.seam && (z < east.minZ || z >= east.maxZ)) return false;
    if (tiles?.west && x < tiles.x0 && z > tiles.west.maxZ) return false;
    return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
  }

  /** True on the golf course's own land (inside the out-of-bounds line). */
  inProperty(x, z) {
    return pointInPolygon(x, z, this.course.boundary);
  }

  /** Rebuild lazily when a list is replaced or a home or garage is appended. */
  _candidates(key, items, cell, x, z) {
    let grid = this[key];
    if (grid?.items !== items || grid.count !== items.length) {
      grid = polygonGrid(items, cell);
      this[key] = grid;
    }
    return grid.columns.get(Math.floor(x / cell))?.get(Math.floor(z / cell));
  }

  /** A closed building at this point, or an open cover if requested by a roof query. */
  buildingAt(x, z, includeOpenCover = false) {
    const list = this.course.buildings;
    if (!list?.length) return null;
    const candidates = this._candidates('_buildingIndex', list, 24, x, z);
    if (!candidates) return null;
    let cover = null;
    for (const n of candidates) {
      const b = list[n];
      if (b.kind === 'carport' || b.kind === 'pavilion') {
        if (includeOpenCover && cover == null && pointInPolygon(x, z, b.poly)) cover = b;
      } else if (pointInBuilding(x, z, b)) return b;
    }
    return cover;
  }

  /** Height of whatever is solid at a point: the roof ridge over a building, else the ground. */
  roofHeightAt(x, z) {
    const b = this.buildingAt(x, z, true);
    const datum = (b?.kind === 'carport' || b?.kind === 'pavilion') ? b.roofParts?.[0]?.datum : null;
    return (datum ?? this.heightAt(x, z)) + (b?.ridge ?? b?.height ?? 0);
  }

  /**
   * Water under a point: {level, depth, kind} on a water cell, else null. Covers the course's
   * ponds and any wider water (lakes, pools) listed in course.water.
   */
  waterAt(x, z) {
    if (this.surfaceAt(x, z) !== SURFACE.WATER) return null;
    let level = null;
    let kind = 'pond';
    for (const w of this.course.water ?? []) {
      if (pointInPolygon(x, z, w.poly)) { level = w.level; kind = w.kind ?? 'pond'; break; }
    }
    if (level == null) level = this.waterLevelAt(x, z);
    const ground = this.heightAt(x, z);
    // Coarse raster cells can straddle the measured shoreline. A cell alone is only enough for legacy data.
    if (level == null) {
      if (this.course.version >= 2 && this.course.water?.length) return null;
      level = ground + 1.2;
    }
    return { level, depth: Math.max(0, level - ground), kind };
  }

  /** The protected place (school, hospital, church, playground) a point is in, or null. */
  safeZoneAt(x, z) {
    const zones = this.course.zones;
    if (!zones?.length) return null;
    const candidates = this._candidates('_safeZoneIndex', zones, 64, x, z);
    if (!candidates) return null;
    for (const i of candidates) {
      if (pointInPolygon(x, z, zones[i].poly)) return zones[i];
    }
    return null;
  }

  /** Indices of trees (records in this.trees) whose trunks are within `radius` of a point. */
  treesNear(x, z, radius) {
    const t = this.trees;
    if (this._treeIndex?.trees !== t || this._treeIndex.count !== t.length) this._treeIndex = treeGrid(t);
    const { columns } = this._treeIndex;
    const out = [];
    for (let i = Math.floor((x - radius) / TREE_CELL); i <= Math.floor((x + radius) / TREE_CELL); i++) {
      const column = columns.get(i);
      if (!column) continue;
      for (let j = Math.floor((z - radius) / TREE_CELL); j <= Math.floor((z + radius) / TREE_CELL); j++) {
        const bucket = column.get(j);
        if (!bucket) continue;
        for (const n of bucket) {
          const dx = t[n * 5] - x, dz = t[n * 5 + 1] - z;
          if (Math.abs(dx) <= radius && Math.abs(dz) <= radius && Math.hypot(dx, dz) <= radius) out.push(n);
        }
      }
    }
    return out;
  }

  /** Water level of the pond containing a point, or null. */
  waterLevelAt(x, z) {
    const polys = this.course.features.water;
    for (let i = 0; i < polys.length; i++) {
      if (pointInPolygon(x, z, polys[i])) return this.course.waterLevels[i] ?? null;
    }
    return null;
  }
}

export function pavementPolygon(sections) {
  return [...sections.map(([left]) => left), ...sections.map(([, right]) => right).reverse()];
}

export function pointInBuilding(x, z, building) {
  return pointInPolygon(x, z, building.poly)
    && !building.courtyards?.some(ring => pointInPolygon(x, z, ring));
}

export function pointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Load the course data directory.
 * @param {string} baseUrl directory URL ending in '/'
 * @param {(fraction: number) => void} [onProgress]
 * @param {typeof fetch} [fetchImpl]
 * @param {string} [eastManifest] optional east expansion within that directory
 * @param {string} [southManifest] optional downtown expansion within that directory
 * @param {string} [westManifest] optional west expansion within that directory
 * @param {string} [northManifest] optional north strip spanning the east and west expansions
 * @param {string} [outerWestManifest] optional Belair and Fairlane expansion beyond the west strip
 * @param {string} [outerSouthManifest] optional US 65 expansion beyond downtown
 * @param {string} [outerEastManifest] optional State Route V and LIV 247 expansion
 * @param {string} [airportManifest] optional Chillicothe Municipal Airport expansion east of it
 */
export async function loadWorld(baseUrl, onProgress, fetchImpl = globalThis.fetch.bind(globalThis), eastManifest, southManifest, westManifest, northManifest, outerWestManifest, outerSouthManifest, outerEastManifest, airportManifest) {
  return assembleWorld(await readMapFiles(baseUrl, onProgress, fetchImpl, {
    east: eastManifest, south: southManifest, west: westManifest, north: northManifest,
    outerWest: outerWestManifest, outerSouth: outerSouthManifest, outerEast: outerEastManifest, airport: airportManifest,
  }));
}

const mergers = {
  east: mergeEastArea, south: mergeSouthArea, west: mergeWestArea, north: mergeNorthArea,
  outerWest: mergeOuterWestArea, outerSouth: mergeOuterSouthArea, outerEast: mergeOuterEastArea, airport: mergeAirportArea,
};

/** Put the map together in one go (tests, tools), or with pauses for the page (main.js). */
export function assembleWorld(files) {
  const steps = assembleSteps(files);
  for (;;) { const { done, value } = steps.next(); if (done) return value; }
}

export const assembleWithPauses = (files) => inPauses(assembleSteps(files));

function* assembleSteps({ data, inner, expansions, areas }) {
  const downloaded = data;
  for (const [index, [key, manifest]] of expansions.entries()) {
    const merge = mergers[key];
    if (!areas[index]) continue;
    if (merge === mergeNorthArea && !(data.course.eastAtlas && data.course.westernAtlas)) continue;
    if (merge === mergeOuterEastArea && !data.course.eastAtlas) continue;
    if (merge === mergeAirportArea && !data.course.outerEastAtlas) continue;
    try {
      const [area, elevation, land, areaTrees] = areas[index];
      const downtown = merge === mergeSouthArea;
      const survey = downtown ? withBlackwaterSite(withCulturalCornerSite(withWoodrowShed(area))) : area;
      const treesForArea = downtown ? filterCulturalCornerTrees(areaTrees) : areaTrees;
      const joined = merge(data.course, data.heights, data.surface, data.trees, survey, elevation, land, treesForArea);
      // The map grows area by area. The one before is of no use any more, and there are 370 MB of them.
      for (const part of ['heights', 'surface', 'trees']) {
        if (data[part].buffer !== joined[part].buffer && data[part] !== downloaded[part]) discard(data[part]);
      }
      data = joined;
      yield;
    } catch (err) {
      if (merge === mergeAirportArea) { console.warn(new WorldLoadError(manifest, err)); continue; }
      throw new WorldLoadError(manifest, err);
    }
  }
  if (data.course.eastParked?.length) {
    data.course.parked = [...(data.course.parked ?? []), ...data.course.eastParked];
  }
  if (data.course.outerSouthAtlas) southWorkshops(data.course, data.surface, pointInPolygon);
  yield;
  if (data.surface !== downloaded.surface) ownGround(data.surface);
  return yield* World.inSteps(data.course, data.heights, data.surface, data.trees, inner);
}
