export const GRAND_RIVER_MUSEUM = 'Grand River Historical Society Museum';
export const GRAND_RIVER_GALLERIES = 'grand-river-galleries';

// Concrete at the Forest Drive frontage and south side of the main hall. Traced in the
// map's UTM frame from Missouri MSDIS 2023 leaf-off and USDA NAIP 2024 orthophotos.
const CAMPUS_WALKS = [
  {
    path: [[-256.4, 967.1], [-250.9, 963.8], [-244.0, 962.9], [-239.7, 961.9], [-236.8, 959.6]],
    widths: [2.2, 1.65, 1.35, 1.35, 1.5],
    material: 'concrete',
  },
  {
    path: [[-231.1, 973.1], [-224.2, 972.9], [-215.9, 972.4], [-208.7, 972.1], [-197.5, 971.9]],
    widths: [1.5, 1.4, 1.45, 1.4, 1.35],
    material: 'concrete',
  },
];

export function isGrandRiverMuseum(building) {
  return building?.venue === 'museum' && building.name === GRAND_RIVER_MUSEUM;
}

export function museumCampusWalks(building) {
  return isGrandRiverMuseum(building) ? CAMPUS_WALKS : [];
}
