// Belair and Fairlane frontage corrections. The registered leaf-off ortho locates
// the walks, aprons, and garage thresholds; the street views identify the finishes.
import { sections } from './photo-kit.js';

export const OUTER_WEST_PHOTO_FITS = new Map([
  [1877789581, { // The brick Belair ranch north of the camera.
    facade: { wall: 'brick', wallColour: '#936449', trim: '#d9d5c7', roof: 'hip', roofColour: '#716555',
      windows: 'picture', frontWindows: 3, porch: 'none', garage: { type: 'none' } },
    driveway: { material: 'concrete', path: [[-2421.5, 1478.8], [-2416.1, 1478.8], [-2410.3, 1479.2]],
      widths: [6.6, 5.8, 5.1] },
    geometry: { entryWalk: { material: 'concrete', path: [[-2394.1, 1492.9], [-2394.4, 1487.6], [-2394.8, 1481.6]],
      widths: [1.13, 1.04, 1.12] } },
  }],
  [1915379719, { // Belair's white north end wall with a single small window.
    facade: { wall: 'siding', wallColour: '#deded7', trim: '#dbd8ca', roof: 'hip', roofColour: '#a8a69b',
      porch: 'none', chimney: 'none', garage: { type: 'none' } },
    fit: { blankFaces: ['front'], features: [{ kind: 'window', face: 'front', u: 0.28, w: 0.88, h: 0.59,
      y: 1.43, frame: '#aaa89f' }] },
    driveway: { material: 'concrete', path: [[-2421.6, 1514.3], [-2415.6, 1514.2], [-2406.3, 1514.1]],
      widths: [6.1, 5.5, 4.9] },
  }],
  [1961881865, { // The pale garage gable on the east side of Fairlane.
    facade: { wall: 'brick', wallColour: '#a37859', trim: '#e6e2d5', roof: 'hip', roofColour: '#9c8d79',
      porch: 'none', shrubs: 'none', garage: { type: 'none' } },
    driveway: { material: 'concrete', path: [[-2415.7, 1590.6], [-2410.1, 1590.2], [-2402.55, 1589.9]],
      widths: [6.3, 5.9, 5.5] },
    fit: { blankFaces: ['front'], features: [
      { kind: 'garage-door', face: 'front', u: 0.83, w: 4.52, h: 2.13, colour: '#e0dbcc' },
      { kind: 'window', face: 'front', u: 0.24, w: 1.8, h: 1.25, y: 0.8, layout: 'triple-vertical' },
      { kind: 'window', face: 'front', u: 0.4, w: 1.35, h: 1.18, y: 0.86, layout: 'double-vertical' },
    ] },
  }],
  [1832645947, { // The recessed white garage and olive façade across Fairlane.
    facade: { wall: 'siding', wallColour: '#8e927f', roof: 'hip', roofColour: '#5f665e', trim: '#eeeadf',
      wall2: { material: 'brick', colour: '#9d8972', where: 'lower' }, porch: 'none', shrubs: 'none', garage: { type: 'none' } },
    driveway: { material: 'concrete', path: [[-2425.3, 1590.7], [-2430.9, 1590.35], [-2437.53, 1590]],
      widths: [6.45, 5.65, 5.35] },
    fit: { blankFaces: ['front'], features: [
      { kind: 'garage-door', face: 'front', u: 0.17, w: 4.47, h: 2.14, colour: '#e6e3d9' },
      { kind: 'window', face: 'front', u: 0.63, w: 2.88, h: 1.3, y: 0.78, layout: 'triple-vertical' },
      { kind: 'window', face: 'front', u: 0.87, w: 1.44, h: 1.05, y: 0.92, layout: 'double-vertical' },
    ], parts: sections(1.5452, 226.54, [-2442.89, 1583.35, 10.56, 21.04, 2.54, 4.68, 'gable', 'd'], [-2440.81, 1583.3, 7.5, 21.04, 2.54, 4.06, 'gable', 'd'], [-2442.11, 1577.95, 12.4, 10.29, 2.54, 4.63, 'hip'], [-2438.95, 1580.18, 6.2, 8.5, 2.54, 4.27]) },
  }],
  [1860397487, { // The low brick ranch south of the Fairlane driveway.
    facade: { form: 'ranch', roof: 'hip', roofColour: '#887d6e', wall: 'brick', wallColour: '#a07860',
      trim: '#e4e2d8', windows: 'picture', frontWindows: 4, porch: 'none', dormers: 0,
      garage: { type: 'none' } },
  }],
  [2056470445, {
    facade: { wall: 'siding', wallColour: '#dcd9cf', roof: 'hip', roofColour: '#8e8a7d', trim: '#e3dfcf',
      windows: 'mixed', garage: { type: 'none' }, porch: 'none' },
    driveway: { material: 'concrete', path: [[-2424.7, 1621.9], [-2428.4, 1621.8], [-2433.54, 1621.7]],
      widths: [6.2, 5.6, 4.9] },
  }],
]);
