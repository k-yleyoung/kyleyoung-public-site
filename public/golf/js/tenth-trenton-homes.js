// 10th / Trenton / 11th Street, Desktop 2338 and 2353. Only the two homes
// whose camera bearing, footprint and visible massing agree are fitted here;
// The neighboring homes with measured openings are handled in trenton-details.
// u is measured from the viewer's left while facing each front.
import { frontage, applyStreetFit } from './neighborhood-photo-fits.js';
const { white, sash, picture, door, lamp, drain, garage, porch, bush, row, siding, brick } = frontage;
const concrete = '#b9b4a8';
const shrub = '#3f5a2c';

const homes = new Map([
  // Pale yellow sided ranch, north front. Inset entry with slim white posts,
  // a grouped front window, single white garage door near the west gable and
  // a small vent high in that gable. Open lawn, no foundation planting.
  [
    828,
    {
      camera: [511.9, 1005.35],
      views: [2338],
      street: '11th Street',
      style: { ...siding('#ebe0b0', '#7a6650'), garage: { type: 'attached', doors: 1, side: 'right', faces: 'street', colour: white, dir: 4.697 } },
      fit: { foundation: { height: 0.3, material: 'concrete', colour: '#b7b2a6' } },
      add: [
        sash(0.16, 1.32, null, 0.9, 1.2),
        sash(0.33, 0.96, null, 0.95, 1.1),
        door(0.49, white, 0.6),
        lamp(0.535),
        picture(0.615, 1.9, 0.85, 1.3),
        porch(0.44, 0.69, 0.8, 'none', 3, { surveyedSupports: true, colour: white, deckColour: concrete, railing: false }),
        garage(0.81, 2.6, white),
        drain(0.015),
        drain(0.985),
        { kind: 'gable-vent', face: 'right', u: 0.5, y: 3.95, w: 0.5, h: 0.42, colour: white },
      ],
      planting: [],
    },
  ],
  // Red brick ranch facing east onto Trenton. Brick front with a projecting
  // gabled bay and chimney, a white-trimmed entry porch on two posts with a
  // dense shrub border, and a single white garage door at the north end
  // served by a short concrete drive.
  [
    240420636,
    {
      camera: [595.28, 1118.41],
      views: [2353],
      street: 'Easton Street',
      entry: [577.9, 1085.8, 1.563],
      style: {
        ...brick('#8c4b39', '#5d5f61', white),
        form: 'ranch',
        storeys: 1,
        roof: 'gable',
        ridge: 'along-street',
        roofMaterial: 'shingle',
        windows: 'mixed',
        driveway: 'concrete',
        door: white,
        porchPosts: white,
        doorPos: 'right',
        frontWindows: 3,
        upperWindows: 0,
        columns: 2,
        garage: { type: 'attached', doors: 1, side: 'right', faces: 'street', colour: white, dir: 1.563 },
        yard: { evergreens: 1, fence: 'none', hedge: false, slope: 'flat', trees: 1 },
      },
      fit: {},
      add: [
        sash(0.13, 1.0, null, 0.95, 1.1),
        sash(0.29, 0.96, null, 0.95, 1.1),
        sash(0.47, 1.2, null, 0.9, 1.25),
        porch(0.66, 0.8, 1.6, 'gable', 2, { colour: white, deckColour: concrete }),
        door(0.73, white, 0.55),
        lamp(0.765),
        garage(0.885, 2.6, white),
        drain(0.335),
        drain(0.99),
        {
          kind: 'chimney',
          pos: [574.6, 1093.2],
          datum: 244.363,
          height: 5.8,
          w: 0.9,
          d: 0.7,
          material: 'brick',
          colour: '#7f4434',
          capColour: '#6d6a66',
        },
      ],
      driveway: {
        material: 'concrete',
        path: [
          [590.5, 1082.4],
          [584.2, 1082.4],
          [578.2, 1082.4],
        ],
        widths: [3.6, 3.5, 3.5],
      },
      planting: [...row([0.52, 0.58, 0.64], 1.1, 0.95, shrub, 0.95), bush(0.2, 0.9, 0.7, shrub, 0.8)],
    },
  ],
]);

export const tenthTrentonIds = [...homes.keys()];

export function tenthTrentonFit(b) {
  const spec = homes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit?.streetReference || !b.roofParts?.length || b.style?.source === 'seen') return b;
  const { camera, views, street, ...survey } = spec;
  return applyStreetFit(b, { ...survey, streetReference: { camera, views, street } });
}
