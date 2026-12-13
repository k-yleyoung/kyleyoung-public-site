// Chillicothe Municipal Airport on the radar and the city map: the paving (runway 14/32, the closed turf runway 2/20,
// taxiways, aprons), the building footprints, the label and the terminal destination, from the surveyed layout
// (airport-ground-layout.js, airport-buildings-data.js). Pure data; roam-map.js, atlas-geometry.js, city-atlas.js
// and hud-roam.js draw it when the airport tract is on the map (course.airportMap, set by airport-ground-area.js).
import { APRONS, RUNWAY, TAXIWAYS, TURF, runwayFrame } from './airport-ground-layout.js';
import { BUILDINGS, rectangle } from './airport-buildings-data.js';

export const AIRPORT_NAME = 'Chillicothe Municipal Airport';
/** The terminal (its roof centre on the orthophoto), and the car park drivers are routed to: the service road off the
 * access road that ends in the lot beside the terminal (OSM 116656570). */
export const TERMINAL_DOOR = [5147.8, 3395.0];
export const TERMINAL_LOT = [5152.0, 3414.6];

function strip(frame, width, from = 0, to = frame.length) {
  return [frame.at(from, -width / 2), frame.at(to, -width / 2), frame.at(to, width / 2), frame.at(from, width / 2)];
}

/** Everything the two maps draw for the airport. Polygons are [x, z] rings; taxiways are centrelines with widths. */
export function airportMapFeatures() {
  const main = runwayFrame('14', '32');
  const turf = runwayFrame('2', '20', TURF);
  return {
    name: AIRPORT_NAME,
    short: 'Airport',
    terminal: TERMINAL_DOOR,
    lot: TERMINAL_LOT,
    // the label sits over the middle of the field, between the runway and the terminal
    label: main.at(main.length * 0.52, 150),
    runways: [{ id: RUNWAY.id, poly: strip(main, RUNWAY.width), centre: [main.at(0), main.at(main.length)], surface: 'concrete' }],
    turf: [{ id: TURF.id, poly: strip(turf, TURF.width), surface: 'turf' }],
    taxiways: TAXIWAYS.map((t) => ({ id: t.id, pts: t.pts, width: t.width, surface: t.surface })),
    aprons: APRONS.map((a) => ({ id: a.id, poly: a.poly, surface: 'concrete' })),
    buildings: BUILDINGS.map((b) => ({ id: b.id, kind: b.kind, poly: rectangle(b) })),
  };
}
