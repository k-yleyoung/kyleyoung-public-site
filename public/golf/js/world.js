import './gfx-environment.js'; // first: the materials' environment probe hook (gfx-lighting)
import { clearFairways } from './local-fairways.js';
import { withCalhounSite } from './calhoun-site.js';
import { nightBuilding, nightApproaches } from './nightlife.js';
import { clubBuilding } from './golf-clubhouses.js';
import { fitStreetViewBlocks } from './street-view-blocks.js';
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
import { southGroves } from './south-groves.js';
import { DOWNTOWN, mergeSouthArea } from './south-area.js';
// Course data: loading, and height / surface queries shared by rendering and physics.
import { buildingPavements, pavementStations } from './pavement.js';
import { SURFACE } from './config.js';
import { bridgeCoordinates, bridgeFrame, bridgeSurface, PARAPET_WIDTH } from './bridge.js';
import { civicTreeRecords, normalizeCivicPlaces } from './civic-geometry.js';
import { pavilionGround } from './simpson-pavilions.js';
import { withLocalVenues } from './chillicothe-buildings.js';
import { GREEN_HILLS, mergeEastArea } from './east-area.js';
import { WEST_CHILLICOTHE, mergeWestArea } from './west-area.js';
import { NORTH_CHILLICOTHE, mergeNorthArea } from './north-area.js';
import { OUTER_WEST, mergeOuterWestArea } from './outer-west-area.js';
import { OUTER_SOUTH, mergeOuterSouthArea } from './outer-south-area.js';
import { OUTER_EAST, mergeOuterEastArea } from './outer-east-area.js';
import { AIRPORT, mergeAirportArea } from './airport-ground-area.js';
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

export class WorldLoadError extends Error {
  constructor(file, cause) {
    super(`Could not load ${file}`);
    this.name = 'WorldLoadError';
    this.file = file;
    this.cause = cause;
  }
}

/** Load the entire shared city using the map release named by the game page. */
export function loadCityWorld(dataUrl, onProgress, fetchImpl) {
  return loadWorld(dataUrl, onProgress, fetchImpl,
    GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE, OUTER_WEST, OUTER_SOUTH, OUTER_EAST, AIRPORT);
}

/** Width in metres over which fine heights fade to the coarse grid at the inner region's edge. */
const BLEND = 8;

function sampleGrid(heights, g, x, z) {
  const u = Math.min(Math.max((x - g.x0) / g.cell, 0), g.w - 1.000001);
  const v = Math.min(Math.max((z - g.z0) / g.cell, 0), g.h - 1.000001);
  const i = Math.floor(u);
  const j = Math.floor(v);
  const fu = u - i;
  const fv = v - j;
  const k = g.offset + j * g.w + i;
  const a = heights[k];
  const b = heights[k + 1];
  const c = heights[k + g.w];
  const d = heights[k + g.w + 1];
  return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv;
}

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

export class World {
  /**
   * @param {object} course parsed course.json
   * @param {Uint16Array} heights fine grid then coarse grid
   * @param {Uint8Array} surface surface codes
   * @param {Float32Array} trees records of [x, z, height, crownRadius, kind]
   * @param {Uint8Array|null} [surfaceInner] data v2: the course's finer surface grid (course.surfaceInner)
   */
  constructor(course, heights, surface, trees, surfaceInner = null) {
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
    this.course = withWashingtonSites(withLocalVenues(normalizeCivicPlaces(course), pointInPolygon));
    this.course = withSouthFronts(withCivicBlock(this.course));
    for (const building of this.course.buildings ?? []) {
      if (building.fit?.partsFromRoof === true) {
        const { partsFromRoof, ...fit } = building.fit;
        building.fit = { ...fit, parts: building.roofParts };
      }
    }
    this.heights = heights;
    const surveyedGround = (grid, land) => {
      const green = clearVacantSite(grid, this.course.eleventhGreen, land, pointInPolygon);
      const tower = clearVacantSite(grid, this.course.calhounSite?.cleared, green, pointInPolygon);
      const pavilion = pavilionGround(grid, this.course, tower, pointInPolygon);
      const vine = withVineGarageGround(grid, this.course, pavilion, pointInPolygon);
      const laundry = withSpringhillLaundryGround(grid, this.course, vine, pointInPolygon);
      const downtown = withWashingtonGround(grid, this.course, civicGround(grid, this.course, laundry, pointInPolygon));
      return withBarnabasGround(grid, this.course, downtown, pointInPolygon);
    };
    this.surface = surveyedGround(course.surface, surface);
    this.surfaceInner = surfaceInner && course.surfaceInner ? surveyedGround(course.surfaceInner, surfaceInner) : null;
    alignSurvey(this.course, this.surface, pointInPolygon, heights);
    if (this.course.buildings) this.course.buildings = this.course.buildings.map(b => {
      if (b.id === 924 && b.kind === 'school' && !b.campusExterior &&
          b.name === 'Bishop Hogan Memorial School' && b.poly?.length === 14 &&
          Math.hypot(b.poly[0][0]-403.4, b.poly[0][1]-1181.8) < .05)
        return { ...b, campusExterior:'bishop hogan' };
      return nightBuilding(clubBuilding(b));
    });
    nightApproaches(this.course);
    fitEastonBlocks(this.course);
    greenStreet(this.course, this.surface, pointInPolygon);
    fitSouthHomes(this.course);
    fitStreetViewBlocks(this.course);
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
    this.surface = reconcileSurveyLots(this.course, course.surface, this.surface, pointInPolygon, this.surface !== surface);
    this.surfaceInner = reconcileSurveyLots(this.course, course.surfaceInner, this.surfaceInner, pointInPolygon, this.surfaceInner !== surfaceInner);
    addCivicParking(this.course);
    withRailCorridor(this.course); // train-corridor.js (trains agent): the CPKC main and siding through town (OSM); trees off the track
    const vegetation = southGroves(this.course, clearRoofReturns(this, applyResidentialPhotoTrees(this.course, civicTreeRecords(course, trees))));
    this.trees = vegetation.trees;
    if (globalThis.document) { // browser only: clear trees for the tower and fairways (Kyle's tree tests have no browser)
      // Local copy: no trees growing through the parking tower (166, -474).
      for (let i = 0; i < this.trees.length; i += 5) {
        if (Math.hypot(this.trees[i] - 166, this.trees[i + 1] + 474) < 25) this.trees[i + 2] = this.trees[i + 3] = 0;
      }
      clearFairways(this.trees, course.holes, this.course);
    }
    this.treeSourceIds = vegetation.treeSourceIds;
    this.bounds = course.bounds;
    this._bridges = (course.drivableBridges ?? []).map(bridgeFrame);
    this._bridgesByRoad = new Map();
    for (const bridge of this._bridges) {
      for (const road of [bridge.road, ...(bridge.approaches ?? [])]) {
        const decks = this._bridgesByRoad.get(road) ?? [];
        decks.push(bridge);
        this._bridgesByRoad.set(road, decks);
      }
    }
    const { inner, outer } = course.height;
    this._inner = inner;
    this._outer = outer;
    this._ix1 = inner.x0 + (inner.w - 1) * inner.cell;
    this._iz1 = inner.z0 + (inner.h - 1) * inner.cell;
    this._streetSurfaces = [
      ...(this.course.surveyedRoadSurfaces ?? []).map(sections => ({ poly: pavementPolygon(sections), surface: SURFACE.ROAD })),
      ...(course.features?.surveyedPavement ?? []).filter(row => row.traction === 'path')
        .map(({ poly }) => ({ poly, surface: SURFACE.PATH })),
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
    ];
  }

  bridgeAt(x, z) {
    for (const bridge of this._bridges) {
      const at = bridgeCoordinates(bridge, x, z);
      const approach = (bridge.approach ?? 0) + 1e-6;
      if (at && at.along >= -approach && at.along <= bridge.length + approach && Math.abs(at.across) <= bridge.half + 1e-6) {
        return { bridge, ...at };
      }
    }
    return null;
  }

  bridgeGuardAt(x, z, radius = 0, elevation = Infinity) {
    for (const bridge of this._bridges) {
      const at = bridgeCoordinates(bridge, x, z);
      if (at && at.along >= 0 && at.along <= bridge.length
          && Math.abs(Math.abs(at.across) - (bridge.half - PARAPET_WIDTH / 2)) <= radius + PARAPET_WIDTH / 2
          && elevation >= bridgeSurface(bridge, at.along, this.terrainHeightAt(x, z)) - 1.2) return true;
    }
    return false;
  }

  /** Travel height in metres, including the road deck above the railway cutting. */
  heightAt(x, z, elevation = Infinity) {
    const ground = this.terrainHeightAt(x, z);
    const deck = this.bridgeAt(x, z);
    if (!deck) return ground;
    const road = bridgeSurface(deck.bridge, deck.along, ground);
    return elevation < road - 1.2 ? ground : road;
  }

  /** Elevation of a specific road at a stacked crossing. Bare terrain carries the lower road. */
  roadHeightAt(x, z, road) {
    const ground = this.terrainHeightAt(x, z);
    for (const bridge of this._bridgesByRoad.get(road) ?? []) {
      const at = bridgeCoordinates(bridge, x, z);
      if (!at || Math.abs(at.across) > bridge.half + 1e-6) continue;
      const grade = bridgeSurface(bridge, at.along, ground);
      if (grade !== ground) return grade;
    }
    return ground;
  }

  /** The underside of a deck currently overhead, for the walking and driving cameras. */
  bridgeCeilingAt(x, z, y) {
    const point = this.bridgeAt(x, z);
    if (!point || point.along < 0 || point.along > point.bridge.length) return null;
    const underside = bridgeSurface(point.bridge, point.along, this.terrainHeightAt(x, z)) - .82;
    return y < underside ? underside : null;
  }

  bridgeSolidAt(x, y, z) {
    const point = this.bridgeAt(x, z);
    if (!point || point.along < 0 || point.along > point.bridge.length) return false;
    const deck = bridgeSurface(point.bridge, point.along, this.terrainHeightAt(x, z));
    const top = Math.abs(point.across) >= point.bridge.half - PARAPET_WIDTH ? .91 : .10;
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

  /** Bare-earth height, used by terrain meshes and tracks beneath the road bridge. */
  terrainHeightAt(x, z) {
    const { min, scale } = this.course.height;
    const g = this._inner;
    const edge = Math.min(x - g.x0, this._ix1 - x, z - g.z0, this._iz1 - z);
    if (edge <= 0) return min + scale * sampleGrid(this.heights, this._outer, x, z);
    const fine = sampleGrid(this.heights, g, x, z);
    if (edge >= BLEND) return min + scale * fine;
    const t = edge / BLEND;
    const w = t * t * (3 - 2 * t);
    return min + scale * (fine * w + sampleGrid(this.heights, this._outer, x, z) * (1 - w));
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
    return this.surface[j * s.w + i];
  }

  /** Driving surface including surveyed frontage detail down to the pavement edge. */
  streetSurfaceAt(x, z) {
    const base = this.surfaceAt(x, z);
    const surfaces = this._streetSurfaces;
    if (!surfaces.length || (base !== SURFACE.ROUGH && base !== SURFACE.PATH)) return base;
    const candidates = this._candidates('_streetSurfaceIndex', surfaces, 24, x, z);
    if (!candidates) return base;
    for (const i of candidates) {
      const { poly, holes, surface } = surfaces[i];
      if (pointInPolygon(x, z, poly) && !holes?.some(ring => pointInPolygon(x, z, ring))) return surface;
    }
    return base;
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
 * Heights ship as the difference from a plane through each sample's left, upper and upper-left
 * neighbours (zigzag-coded), which compresses far better than raw values. Undo that in place.
 */
function decodeHeights(course, data) {
  if (course.height.encoding !== 'plane16') return data;
  for (const grid of [course.height.inner, course.height.outer]) decodeHeightGrid(grid, data);
  return data;
}

function decodeHeightGrid(g, data) {
  for (let j = 0; j < g.h; j++) {
    for (let i = 0; i < g.w; i++) {
      const k = g.offset + j * g.w + i;
      const z = data[k];
      const residual = (z >>> 1) ^ -(z & 1);
      const left = i > 0 ? data[k - 1] : 0;
      const up = j > 0 ? data[k - g.w] : 0;
      const upLeft = i > 0 && j > 0 ? data[k - g.w - 1] : 0;
      data[k] = (residual + left + up - upLeft) & 0xffff;
    }
  }
}

async function fetchFile(baseUrl, file, fetchImpl) {
  let response;
  try {
    response = await fetchImpl(baseUrl + file);
  } catch (err) {
    throw new WorldLoadError(file, err);
  }
  if (!response.ok) throw new WorldLoadError(file, new Error(`HTTP ${response.status}`));
  return response;
}

async function gunzip(response, file) {
  try {
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).arrayBuffer();
  } catch (err) {
    throw new WorldLoadError(file, err);
  }
}

/** Load the optional elevation layer used by the backdrop outside the playable map. */
export async function loadScenicHeight(baseUrl, grid, fetchImpl = globalThis.fetch.bind(globalThis)) {
  const data = await gunzip(await fetchFile(baseUrl, grid.file, fetchImpl), grid.file);
  if (data.byteLength !== 2 * grid.w * grid.h || grid.w < 2 || grid.h < 2 || grid.cell <= 0) {
    throw new WorldLoadError(grid.file, new Error('Unexpected scenic elevation grid'));
  }
  const heights = new Uint16Array(data);
  return (x, z) => grid.min + grid.scale * sampleGrid(heights, grid, x, z);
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
  // course.json says which version it is; v2 adds the course's fine surface grid as its own file.
  const files = ['course.json', 'height.bin.gz', 'surface.bin.gz', 'trees.bin.gz', 'surface_inner.bin.gz'];
  const areaFiles = ['elevation', 'surface', 'trees'];
  const expansions = [
    [eastManifest, mergeEastArea],
    [southManifest, mergeSouthArea],
    [westManifest, mergeWestArea],
    [eastManifest && westManifest && northManifest, mergeNorthArea],
    [eastManifest && southManifest && westManifest && northManifest && outerSouthManifest, mergeOuterSouthArea],
    [westManifest && outerWestManifest, mergeOuterWestArea],
    [eastManifest && outerEastManifest, mergeOuterEastArea],
    [eastManifest && outerEastManifest && airportManifest, mergeAirportArea],
  ].filter(([manifest]) => manifest);
  let done = 0;
  let total = files.length + expansions.length * (1 + areaFiles.length);
  const tick = (value) => {
    done += 1;
    onProgress?.(Math.min(1, done / total));
    return value;
  };
  const binary = (file) => fetchFile(baseUrl, file, fetchImpl).then((r) => gunzip(r, file)).then(tick);
  const coursePromise = fetchFile(baseUrl, files[0], fetchImpl).then((r) => r.json()).catch((err) => {
    throw err instanceof WorldLoadError ? err : new WorldLoadError(files[0], err);
  });
  const innerPromise = coursePromise.then((course) => {
    if (course.surfaceInner) return binary(files[4]);
    total--;
    return null;
  });
  const loadArea = (manifest) => manifest ? (async () => {
    try {
      const response = await fetchImpl(baseUrl + manifest);
      if (response.status === 404) {
        total -= areaFiles.length;
        return tick(null);
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const area = tick(await response.json());
      const [elevation, surface, trees] = await Promise.all(areaFiles.map(key => binary(area[key].file)));
      const heights = new Uint16Array(elevation);
      const grid = area.elevation;
      if (grid.encoding === 'plane16' && Number.isInteger(grid.w) && Number.isInteger(grid.h) && grid.w * grid.h === heights.length) {
        decodeHeightGrid({ ...grid, offset: 0 }, heights);
      }
      return [area, heights, new Uint8Array(surface), new Float32Array(trees)];
    } catch (err) {
      throw err instanceof WorldLoadError ? err : new WorldLoadError(manifest, err);
    }
  })() : null;
  const [course, heights, surface, trees, inner, ...areas] = await Promise.all([
    coursePromise.then(tick), binary(files[1]), binary(files[2]), binary(files[3]), innerPromise,
    // The airport tract is optional: a missing or half-uploaded airport never stops the city from loading.
    ...expansions.map(([manifest, merge]) => merge === mergeAirportArea ? loadArea(manifest).catch((err) => (console.warn(err), null)) : loadArea(manifest)),
  ]);
  let data = { course, heights: decodeHeights(course, new Uint16Array(heights)), surface: new Uint8Array(surface), trees: new Float32Array(trees) };
  for (const [index, [manifest, merge]] of expansions.entries()) {
    if (!areas[index]) continue;
    if (merge === mergeNorthArea && !(data.course.eastAtlas && data.course.westernAtlas)) continue;
    if (merge === mergeOuterEastArea && !data.course.eastAtlas) continue;
    if (merge === mergeAirportArea && !data.course.outerEastAtlas) continue;
    try {
      const [area, elevation, land, areaTrees] = areas[index];
      const downtown = merge === mergeSouthArea;
      const survey = downtown ? withBlackwaterSite(withCulturalCornerSite(withWoodrowShed(area))) : area;
      const treesForArea = downtown ? filterCulturalCornerTrees(areaTrees) : areaTrees;
      data = merge(data.course, data.heights, data.surface, data.trees, survey, elevation, land, treesForArea);
    } catch (err) {
      if (merge === mergeAirportArea) { console.warn(new WorldLoadError(manifest, err)); continue; }
      throw new WorldLoadError(manifest, err);
    }
  }
  if (done >= total) onProgress?.(1);
  if (data.course.eastParked?.length) {
    data.course.parked = [...(data.course.parked ?? []), ...data.course.eastParked];
  }
  if (data.course.outerSouthAtlas) southWorkshops(data.course, data.surface, pointInPolygon);
  return new World(data.course, data.heights, data.surface, data.trees, inner ? new Uint8Array(inner) : null);
}
