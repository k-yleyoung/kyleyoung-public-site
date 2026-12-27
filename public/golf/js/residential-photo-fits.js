import { trentonDetails, trentonYards } from './trenton-details.js';
import { eleventhStreetFit } from './eleventh-street-homes.js';
import { tenthTrentonFit } from './tenth-trenton-homes.js';
import { frontageGardens, ringBeds } from './neighborhood-gardens.js';
import { elmStreetFit, elmdaleGround } from './elm-street-homes.js';
import { neighborhoodPhotoFit } from './neighborhood-photo-fits.js';
import { walnutPhotoFit, walnutYards } from './walnut-photo-fits.js';
import { northwestPhotoFit, northwestYards } from './northwest-photo-fits.js';
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { DOWNTOWN_PHOTO_FITS } from './downtown-photo-fits.js';
import { OUTER_WEST_PHOTO_FITS } from './outer-west-photo-fits.js';
import { FOREST_DRIVE_PHOTO_FITS } from './forest-drive-photo-fits.js';
import { sections } from './photo-kit.js';
import { fairchildPhotoFit } from './fairchild-photo-fits.js';

// Match the street views to existing footprints using the camera position and facing.
// These façade fits leave the surveyed roof parts, wall heights, and footprint intact.
const FACADES = new Map([
  // Woodrow Avenue, open field frontage (0042–0043).
  [417872602, {
    wall: 'siding', wallColour: '#b4a286', trim: '#eee9dc', windows: 'mixed',
    porch: 'stoop', shrubs: 'row', garage: { type: 'none' },
  }],
  // Jackson Street, the brick ranch and the white building with two exposed floors (0050–0051).
  [959093067, {
    wall: 'brick', wallColour: '#865c4d', trim: '#e6e2d8', windows: 'mixed', porch: 'stoop',
    chimney: 'brick', shrubs: 'few',
  }],
  [155122614, {
    form: 'two-storey', storeys: 2, wall: 'siding', wallColour: '#e2e1dc', trim: '#ece9e1',
    shutters: '#404749', windows: 'small', frontWindows: 3, upperWindows: 4,
    porch: 'none', chimney: 'none', shrubs: 'none', doorPos: 'right',
    garage: { type: 'tuck-under', side: 'left', doors: 1, wide: false, faces: 'street', colour: '#d9d8d1' },
  }],
  // Webster Street, the low run of neighboring ranches and the taller white corner house (0054–0056).
  [539679655, {
    wall: 'siding', wallColour: '#97917e', trim: '#eeeae0', shutters: '#ded9cb', windows: 'mixed',
    porch: 'full', porchPosts: '#ede8dd', columns: 3, shrubs: 'row', garage: { type: 'none' },
  }],
  [848147204, {
    wall: 'siding', wallColour: '#a9b0a8', trim: '#e9e7dc', windows: 'mixed', frontWindows: 4,
    doorPos: 'left', porch: 'stoop', shrubs: 'none', chimney: 'none',
    garage: { type: 'attached', side: 'left', doors: 1, wide: false, faces: 'street', colour: '#ece9e2' },
  }],
  [743446890, {
    wall: 'siding', wallColour: '#dedbd0', trim: '#eeebe1', windows: 'mixed',
    porch: 'full', shrubs: 'few',
    garage: { type: 'attached', side: 'left', doors: 1, wide: false, faces: 'street', colour: '#e7e3d8' },
  }],
  [985554065, {
    form: 'two-storey', wall: 'siding', wallColour: '#e4e1d7', trim: '#efede7', windows: 'tall',
    garage: { type: 'none' }, chimney: 'none', shutters: null,
  }],
  // Dickinson Street, next to the brick school and across from the yellow cottage (0057–0060).
  [311576048, {
    wall: 'siding', wallColour: '#a5b2b6', trim: '#e7e5df', windows: 'small',
    porch: 'none', chimney: 'none', shrubs: 'few', garage: { type: 'none' },
  }],
  [1024771405, {
    form: 'bungalow', wall: 'siding', wallColour: '#f0f0ec', roofColour: '#d6d7d6', trim: '#eeece3', windows: 'mixed',
    porch: 'none', chimney: 'none', garage: { type: 'none' }, dormers: { count: 0 },
  }],
  [988634452, {
    wall: 'siding', wallColour: '#c3b981', trim: '#e5dfc9', windows: 'small',
    roofColour: '#857a70', porch: 'none', chimney: 'none', shrubs: 'few', garage: { type: 'none' },
  }],
  // Bryan Street, shallow covered entries and the older gable-front cottage (0061–0064).
  [620336373, {
    form: 'bungalow', wall: 'siding', wallColour: '#dedad1', trim: '#e5decf', windows: 'small',
    porch: 'full', porchPosts: '#a59a82', columns: 3, chimney: 'brick', chimneySide: 'left',
    shrubs: 'none', garage: { type: 'none' },
  }],
  [460569486, {
    wall: 'siding', wallColour: '#ddd5bc', trim: '#eee8d8', roofColour: '#b98f66', windows: 'mixed',
    porch: 'recessed', chimney: 'none',
    garage: { type: 'attached', side: 'left', doors: 1, wide: false, faces: 'street', colour: '#e7e0cd' },
  }],
  [430033081, {
    wall: 'siding', wallColour: '#acb7ba', trim: '#ece9df', shutters: '#39474a', windows: 'mixed',
    porch: 'full', porchPosts: '#eeede4', columns: 3, details: ['picket-rail'], garage: { type: 'none' },
  }],
  [187596463, {
    wall: 'siding', wallColour: '#e2e0d7', trim: '#eeeae2', windows: 'small',
    porch: 'recessed', chimney: 'none', details: ['garage-windows'],
    garage: { type: 'attached', side: 'right', doors: 2, wide: true, faces: 'street', colour: '#e7e3db' },
  }],
]);

// The street views identify the approach and its surface. The orthophoto locates the
// entrance, widening apron and threshold in the map's coordinate system.
const DRIVEWAYS = new Map([
  // Webster, the two adjoining single garages.
  [848147204, {
    material: 'concrete', path: [[-662.9, 1649.7], [-662.6, 1653.7], [-662.5, 1662.5]],
    widths: [4.5, 3.9, 4.0], alignGarage: true,
  }],
  [743446890, {
    material: 'concrete', path: [[-678.8, 1649.8], [-678.6, 1653.5], [-678.6, 1662.9]],
    widths: [4.3, 3.4, 3.8], alignGarage: true,
  }],
  // Jackson, the broad parking pad in front of the white building.
  [155122614, {
    material: 'concrete', path: [[-643.3, 1753.2], [-643.7, 1757.6], [-645.8, 1764.8], [-648.2, 1773.0]],
    widths: [8.6, 10.2, 13.4, 10.1], alignGarage: true,
  }],
  // Dickinson, the concrete approach continuing to the wooden gate.
  [311576048, {
    material: 'concrete', path: [[-400.8, 1482.4], [-398.3, 1482.4], [-396.05, 1482.4]],
    widths: [3.45, 3.15, 3.2],
  }],
  // Bryan, the older cottage's gravel side drive and the two adjacent paved approaches.
  [620336373, {
    material: 'gravel', path: [[-623.1, 1271.0], [-623.3, 1265.4], [-623.2, 1251.0]],
    widths: [4.0, 3.45, 3.25],
  }],
  [460569486, {
    material: 'concrete', path: [[-599.4, 1270.6], [-601.9, 1264.1], [-604.5, 1256.95]],
    widths: [4.7, 3.9, 3.4], alignGarage: true,
  }],
  [187596463, {
    material: 'concrete', path: [[-609.7, 1277.7], [-609.7, 1281.2], [-609.2, 1286.7]],
    widths: [6.05, 5.4, 6.5], alignGarage: true,
  }],
  // Approaches that cross the old survey edge from the new southwest roads.
  [550121913, {
    material: 'concrete', path: [[-973.3, 1858.7], [-974.4, 1873.6], [-974.5, 1883.8],
      [-973.7, 1886.9], [-971.8, 1888.7], [-968.3, 1889.7], [-964.6, 1889.9]],
    widths: [4.4, 4.6, 4.4, 4.4, 4.8, 6.8, 8.6],
  }],
  [642917903, {
    material: 'concrete', path: [[-972.5, 2318.1], [-964.5, 2318.3], [-953.65, 2318.1]],
    widths: [7.2, 7, 7],
  }],
  [428684132, {
    material: 'concrete', path: [[-972.7, 2281.9], [-965.5, 2282], [-958.3, 2282.2]],
    widths: [7, 6.5, 6.7],
  }],
]);

const DETAILS = new Map([
  // Dickinson: a single high sash and the weathered board gate at the concrete approach.
  [311576048, {
    features: [
      { kind: 'window', face: 'front', style: 'double-hung', u: 0.76, w: 0.94, h: 1.04, y: 1.37, shutters: '#886447' },
      { kind: 'board-fence', path: [[-395.95, 1479.15], [-395.85, 1485.15]], height: 1.82, colour: '#a29b86' },
    ],
  }],
  // Dickinson: the yellow cottage turns its long side to the street, with striped awnings and a small hood over the door (0060).
  [988634452, {
    features: [
      ...[[.2, .8], [.4, 1.5], [.83, 1.5]].map(([u, w]) => ({ kind: 'window', style: 'double-hung', face: 'left', u, w, h: 1.35, y: .85,
        awning: { colour: '#8794ad', stripe: '#e6e4da', depth: .6, drop: .6 } })),
      { kind: 'door', face: 'left', u: .645, w: .95, h: 2.05, colour: '#9a7b52', glazedPanel: { sill: .5 } },
      { kind: 'porch', face: 'left', u0: .58, u1: .71, depth: 1, roof: 'shed', roofOnly: true, columns: 0, colour: '#f1f0ea', roofColour: '#f1f0ea' },
    ],
  }],
  // Dickinson: a cross-gabled bungalow whose wide gabled porch stands on dark brick piers (0058 and the scan).
  [1024771405, {
    parts: sections(-3.132, 234.41, [-392.2, 1492.7, 8.8, 5.3, 3.3, 5.1], [-389.6, 1492.7, 8.8, 4.6, 3, 4.7, 'gable', 'd']),
    features: [
      { kind: 'porch', face: 'front', u0: .07, u1: .92, depth: 2, roof: 'gable', roofRise: 1.05, gableSiding: true, columns: 2, postWidth: .24, colour: '#eeeae2',
        postBase: { width: .5, height: .95, material: 'brick', colour: '#474d57' }, railing: true, stepAt: .5 },
      { kind: 'door', face: 'front', u: .5, w: .92, h: 2.05, colour: '#e9e6dc', glazedPanel: { sill: .7 } },
      { kind: 'window', style: 'double-hung', face: 'front', u: .27, w: 1.3, h: 1.35, y: .75 },
      { kind: 'window', style: 'double-hung', face: 'front', u: .74, w: 1.3, h: 1.35, y: .75 },
      ...[.25, .7].map(u => ({ kind: 'window', style: 'double-hung', face: 'left', u, w: .8, h: 1.2, y: .9 })),
      ...[.3, .68].map(u => ({ kind: 'window', style: 'double-hung', face: 'right', u, w: .8, h: 1.2, y: .9 })),
    ],
  }],
  // Bryan: the weathered timber ramp rises left-to-right to the porch landing (0062–0063).
  [620336373, {
    features: [{
      kind: 'porch', face: 'front', u0: 0.54, u1: 0.76, depth: 1.55, floorOffset: 0.44,
      roof: 'shed', roofRise: 0.34, roofColour: '#796e66', columns: 2,
      colour: '#8f8167', deckColour: '#827b68', balusterColour: '#a09375', railing: [0.05, 0.95],
      ramp: { side: 'left', length: 4.25, width: 1.12 },
    }],
  }],
]);

// The aerial shows the shed's roof and the Woodrow views show tan siding, white corners
// and one sash below the red gable. The enclosed outline is inset from the roof overhang.
const WOODROW_SHED = {
  id: 88012180,
  kind: 'shed',
  poly: [[-725.8, 1973.8], [-718.9, 1973.8], [-718.9, 1977.8], [-725.8, 1977.8]],
  front: 0,
  height: 2.2,
  ridge: 3.05,
  roof: 'gable',
  style: {
    source: 'seen', wall: 'wood', wallColour: '#cab48d', trim: '#eae6d9',
    roof: 'gable', roofColour: '#855b5d', roofMaterial: 'shingle', ridge: 'along-street',
    porch: 'none', chimney: 'none', shrubs: 'none', garage: { type: 'none' },
  },
  fit: {
    features: [{ kind: 'window', face: 'front', style: 'double-hung', u: 0.51, w: 0.66, h: 0.81, y: 1.17 }],
  },
};

function overlapsWoodrowShed({ poly }) {
  const [min, , max] = WOODROW_SHED.poly;
  return [0, 1].every(axis => poly.some(point => point[axis] >= min[axis])
    && poly.some(point => point[axis] <= max[axis]));
}

export function withWoodrowShed(area) {
  const { buildings } = area;
  if (!buildings?.some(building => building.id === 417872602)
    || buildings.some(building => building.id === WOODROW_SHED.id || overlapsWoodrowShed(building))) return area;
  return { ...area, buildings: [...buildings, WOODROW_SHED] };
}

export function withResidentialPhotoFits(course) {
  if (!hasChillicotheCivicMap(course) || !course.buildings) return course;

  let changed = false;
  let clearFairchild = false;
  let fitNorthwest = false;
  let fitWalnut = false;
  let fitElmdale = false;
  const buildings = course.buildings.map(building => {
    if (building.kind !== 'house') return building;
    const eleventh = trentonDetails(tenthTrentonFit(eleventhStreetFit(building)));
    if (eleventh !== building) {
      changed = true;
      return eleventh;
    }
    const fairchild = fairchildPhotoFit(building);
    if (fairchild !== building) {
      changed = true;
      if (building.id === 478) clearFairchild = true;
      return fairchild;
    }
    const neighborhood = ringBeds(elmStreetFit(neighborhoodPhotoFit(building)));
    if (neighborhood !== building) {
      if (building.id === 749 && neighborhood.fit?.streetReference?.street === 'Elmdale Road') fitElmdale = true;
      changed = true;
      return neighborhood;
    }
    const walnut = walnutPhotoFit(building);
    if (walnut !== building) {
      if (building.id === 873) fitWalnut = true;
      changed = true;
      return walnut;
    }
    const northwest = northwestPhotoFit(building);
    if (northwest !== building) {
      if (building.id === 465) fitNorthwest = true;
      changed = true;
      return northwest;
    }
    const hasSurvey = building.fit || building.survey || building.style?.source === 'seen';
    const survey = DOWNTOWN_PHOTO_FITS.get(building.id) ?? OUTER_WEST_PHOTO_FITS.get(building.id)
      ?? FOREST_DRIVE_PHOTO_FITS.get(building.id);
    const facade = hasSurvey ? null : FACADES.get(building.id) ?? survey?.facade;
    const driveway = building.driveway || building.driveways?.length ? null : DRIVEWAYS.get(building.id) ?? survey?.driveway;
    if (!facade && !driveway) return building;

    changed = true;
    const fit = facade && (DETAILS.get(building.id) ?? survey?.fit);
    return {
      ...building,
      ...(facade ? survey?.geometry : null),
      ...(facade ? { style: { ...building.style, ...facade, source: 'seen' } } : {}),
      ...(driveway ? { driveway } : {}),
      ...(fit ? { fit } : {}),
    };
  });
  if (!changed) return course;
  course = frontageGardens(course, buildings);
  if (fitWalnut) course = walnutYards(course);
  if (fitElmdale) course = elmdaleGround(course);
  if (fitNorthwest) course = northwestYards(course);
  course = trentonYards({ ...course, buildings });
  if (!clearFairchild) return course;
  // Both June views show open turf here, including the approach to the deck.
  return {
    ...course, buildings,
    mownLawns: [...(course.mownLawns ?? []), { bounds: [-514, 369, -500.7, 407], spacing: 1.47 }],
    photoTreeExclusions: [...(course.photoTreeExclusions ?? []),
      [-507.5, 376.5, 14.32, 3], [-507.5, 372.5, 12.73, 4.5], [-502.5, 371.5, 12.93, 3]],
  };
}
