// East Jackson and its approaches, May 2026 street landscapes. Camera
// coordinates and surface strips are map metres. The north-facing apartments
// also appear in 2841–42 (2013). Use those for the openings hidden in May.
// Rear openings and the portions of paths behind trees are interpolated.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';

const { white, cream, coal, cedar, sash, picture, door, lamp, drain, garage, porch, bed, bush, siding, brick } = frontage;
const homes = new Map();
function survey(id, street, camera, views, spec) {
  homes.set(id, { ...spec, streetReference: { street, camera, views } });
}
const slab = (height, floor, ...parts) => ({
  foundation: { height, colour: '#a09b91', material: 'concrete' }, floor,
  ...(parts.length ? { parts } : {}),
});
const roof = (type, c, w, d, angle, datum, eave, ridge) =>
  ({ type, c, w, d, angle, datum, eave, ridge, heading: 'compass', ridgeDir: angle, continuous: true });
const path = (points, width = 1.04, material = 'concrete') =>
  ({ path: points, widths: points.map(() => width), material });
const side = (face, ...us) => us.map(u => sash(u, .86, null, .92, 1.08, face));
const post = (pos, datum, height) =>
  ({ kind: 'chimney', material: 'brick', colour: '#895844', capColour: '#ada9a0', pos, w: .71, d: .59, datum, height });
const storm = u => ({ ...door(u, '#363633', .21), frame: '#5b5147' });
const bronze = (u, w, face = 'front') => ({ ...picture(u, w, .72, 1.24, face), frame: '#493e33' });
const oak = '#745744';

// The corner of Linn. The front wall turns with the measured ring. Keep the
// shorter western return recessed and approach the high stoop from the drive.
survey(299441256, 'East Jackson Street', [1375.63, 1737.32], [2852], {
  front: 0, style: { ...siding('#e3ddc9', '#93938a'), roofMaterial: 'metal', metalPanelWidth: .46 },
  fit: slab(.55, 236.94,
    roof('hip', [1393.67,1758.59], 12.76, 6.07, .342, 236.41, 2.87, 4.22),
    roof('hip', [1388.43,1760.18], 6.1, 3.22, .342, 236.41, 2.87, 3.58)),
  add: [door(.124, '#535047', .51), lamp(.199), picture(.383, 1.72, .76, 1.22),
    sash(.581, .81, coal), sash(.817, .87, coal),
    porch(.034, .244, 1.49, 'none', 0, { railing: true, stepRails: true, colour: '#776953', deckColour: '#a8a294', skirtColour: '#9f9c92' }),
    drain(.015), drain(.656), drain(.99), ...side('left', .17, .63), ...side('right', .26, .77), ...side('back', .23, .62)],
  driveway: path([[1397.83,1741.92],[1399.58,1748.19],[1400.65,1754.41],[1397.06,1765.19]], 2.79, 'gravel'),
  entryWalk: path([[1399.9,1750.58],[1398.53,1750.77],[1398.02,1751.98]]),
  planting: [bush(.745, 1.76, .68, '#546b37'), bed(.431, 3.21, .84, 4, '#c48960')],
});

// Powder blue siding, pale louvres and a red storm door. The garage is an
// extension of the same long east–west gable, lower at its exposed end.
survey(418500086, 'East Jackson Street', [1406.09, 1737.1], [2850, 2852, 2848], {
  style: siding('#bacdd6', '#948e89', '#efeee4'),
  fit: slab(.39, 235.61,
    roof('gable', [1415.32,1758.73], 10.63, 8.53, 1.529, 235.25, 3.02, 4.7),
    roof('gable', [1422.73,1756.78], 4.36, 5.42, 1.529, 235.16, 2.94, 4.11)),
  add: [garage(.137, 2.64, '#e7e3dc'), sash(.319, .93, '#ece4c9'), sash(.426, .93, '#ece4c9'),
    door(.534, '#903d39', .82), lamp(.49),
    porch(.48, .584, .91, 'none', 0, { concreteColour: '#a5a5a1' }),
    sash(.69, 1.02, '#eee8cd'), sash(.898, 1.02, '#eee8cd'), drain(.013), drain(.988),
    ...side('left', .32), ...side('right', .35, .73), ...side('back', .37, .68, .87)],
  driveway: { ...path([[1421.88,1741.66],[1422.52,1748.15],[1422.62,1754.1]]), widths: [4.6, 4.32, 3.34] },
  entryWalk: path([[1422.52,1752.2],[1416.75,1752.43],[1416.8,1753.54]]),
  planting: [bed(.78, 1.48, .63, 3, '#cfaa55')],
});

// The steel hipped roof, white divided strip of glass, two high garage
// lights and cedar balustrade are visible from opposite approaches.
survey(148430443, 'East Jackson Street', [1456.97, 1736.67], [2845, 2844, 2848, 2847, 2850], {
  style: { ...siding('#5a6877', '#515963'), roofMaterial: 'metal', metalPanelWidth: .42 },
  fit: slab(.49, 234.86),
  add: [garage(.129, 2.8, white), { ...sash(.129, .84, null, 2.17, .26), panes: [2,1] },
    { ...picture(.328, 2.6, .54, 1.65), style: 'fixed', panes: [5,1] },
    door(.464, '#edece4', .29), lamp(.514), sash(.65, 1.17), sash(.858, 1.14),
    porch(.243, .56, 2.05, 'none', 0, { railing: true, stepRails: true, stepAt: .7, colour: '#9e6041', deckColour: cedar, skirtColour: '#845033' }),
    sash(.25, .47, null, 1.11, .81, 'left'), sash(.66, .47, null, 1.11, .81, 'left'),
    drain(.02), drain(.98), ...side('right', .28, .77), ...side('back', .21, .39, .64),
    // Chain link from beside the drive back along the yard (2844, 2845).
    { kind: 'board-fence', finish: 'woven-wire', path: [[1448.2,1747.3],[1449.5,1755.3],[1450.65,1768.6],[1451.75,1781.5]], height: .9, colour: '#969a97' }],
  driveway: { ...path([[1444.36,1741.14],[1444.19,1747.84],[1444.02,1752.34]]), widths: [4.19, 5.7, 3.73] },
  entryWalk: path([[1443.84,1748.84],[1438.21,1748.98],[1438.22,1750.53]]),
});

// Brick units on the south side of Jackson. A gable with white rake trim
// and a wide shared parking apron distinguish this block from the one east.
survey(2358372832, 'East Jackson Street', [1456.97, 1736.67], [2843, 2842, 2847], {
  style: brick('#875a43', '#79695a', '#dbdcd1'),
  fit: slab(.14, 233.73, roof('gable', [1466.75,1760.7], 20.43, 12.09, 1.551, 233.46, 3.01, 4.42)),
  add: [bronze(.078, 1.64), storm(.237), lamp(.277), bronze(.371, 2.47), bronze(.625, 2.5),
    storm(.76), lamp(.719), bronze(.919, 1.68), drain(.015), drain(.984),
    porch(.19, .812, 1.11, 'shed', 3, { postWidth: .1, postColour: oak, concreteColour: '#bdb5a7', roofRise: .2,
      chairs: [{ at: .217, colour: '#857967', angle: -.23 }, { at: .284, colour: '#927448', angle: .19 }] }),
    ...side('left', .23, .63), ...side('right', .38, .77), ...side('back', .09, .33, .68, .9)],
  driveway: path([[1479.58,1740.32],[1479.74,1745.84],[1479.76,1749.63]], 5.61),
  entryWalk: path([[1473.13,1740.45],[1473.43,1746.6],[1467.62,1750.36],[1467.64,1753.51]], 1.17),
  planting: [bush(.025, 2.31, 1.57, '#617d42'), bush(.963, 1.83, 1.14)],
});
survey(2339513416, 'East Jackson Street', [1524.43, 1734.06], [2841, 2842, 2843], {
  style: brick('#b2845f', '#8f7c69', '#76624b'),
  fit: slab(.16, 232.91, roof('hip', [1492.72,1756.91], 20.18, 12.3, 1.543, 232.77, 2.88, 3.99)),
  add: [bronze(.075, 1.11), storm(.196), lamp(.234), bronze(.351, 2.6), bronze(.655, 2.6),
    storm(.802), lamp(.762), bronze(.923, 1.13), drain(.008), drain(.499), drain(.992),
    porch(.162, .849, 1.12, 'shed', 3, { postWidth: .12, postColour: '#694637', concreteColour: '#afa997', roofRise: .21 }),
    ...side('left', .27, .66), ...side('right', .34, .74), ...side('back', .1, .31, .69, .88)],
  entryWalk: path([[1493.35,1739.98],[1493.39,1746.09],[1493.48,1749.76]], 1.19),
  planting: [bush(.113, 1.94, 1.44, '#527136'), bush(.926, 1.87, 1.23, '#5d7030')],
});

// St Louis. Three separate slab paths and sheltered doorways under a
// continuous low hip. Keep the side wall and corner sash visible from 2835.
survey(2218132473, 'St Louis Avenue', [1533.65, 1772.82], [2837, 2835, 2841], {
  style: brick('#9b4f3b', '#877664', '#55483a'),
  fit: slab(.15, 233.82, roof('hip', [1512.29,1778.62], 27.33, 12.2, .009, 233.55, 2.91, 4.03)),
  add: [bronze(.07, 1.58), storm(.184), lamp(.219), bronze(.302, 2.31), bronze(.448, 2.36), storm(.527),
    lamp(.565), bronze(.671, 1.55), storm(.83), lamp(.795), bronze(.941, 1.61), drain(.014), drain(.36), drain(.991),
    bronze(.379, 1.64, 'left'), bronze(.673, 1.71, 'right'), ...side('back', .088, .272, .443, .671, .88)],
  entryWalk: path([[1529.31,1787.2],[1518.39,1787.25]]),
  walks: [path([[1529.35,1777.91],[1518.48,1777.93]]), path([[1529.42,1769.68],[1518.54,1769.66]])],
  planting: [bush(.045, 1.99, 1.32, '#516438'), bush(.628, 1.78, 1.31, '#653e36')],
});
survey(2417243393, 'St Louis Avenue', [1533.29, 1802.7], [2832, 2838], {
  style: brick('#9a765e', '#8a7864', '#574537'),
  fit: slab(.15, 232.98, roof('hip', [1551.43,1772.8], 18.12, 12.21, .009, 232.71, 2.67, 3.99),
    roof('hip', [1554.95,1762.79], 2.64, 5.21, .009, 232.71, 2.67, 3.13)),
  add: [bronze(.202, 1.43), storm(.304), lamp(.344), bronze(.427, 2.23), bronze(.646, 2.21), storm(.773),
    lamp(.738), bronze(.919, 1.14), drain(.151), drain(.986), ...side('left', .21, .68),
    ...side('right', .26, .66), ...side('back', .09, .33, .65, .89)],
  entryWalk: path([[1533.88,1767.7],[1545.38,1767.64]]),
  walks: [path([[1533.76,1777.18],[1545.3,1777.26]])],
  planting: [bush(.139, 1.8, 1.37, '#486435')],
});

// The shallow gable visible across the fall of the lawn from Chicago.
// A second door, on the north return, opens onto the rear steps.
survey(922897656, 'Chicago Avenue', [1426.48, 1736.96], [2849, 2903], {
  style: siding('#eceae0', '#977b5f'), fit: slab(.29, 236.9),
  add: [sash(.117, .93), sash(.307, .9), door(.559, '#545247'), lamp(.632), sash(.835, 1.11),
    drain(.02), drain(.978), door(.779, cream, .62, 'back'), ...side('right', .26, .72),
    ...side('left', .405, .716), sash(.256, .9, null, 1.04, .89, 'back')],
  entryWalk: path([[1401.76,1734.72],[1401.26,1726.24],[1399.6,1720.97],[1399.31,1716.61]]),
  planting: [bush(.11, 1.27, 1.45), bush(.829, 1.66, 1.34)],
});

// The mapped default faces north. Both oblique views put the brick chimney
// at the north gable and the porch, casements and front door on Chicago.
survey(2311234958, 'Chicago Avenue', [1424.87, 1651.22], [2894, 2891], {
  front: -Math.PI/2, style: brick('#844a35', '#856b5d', '#ddd9c4'),
  fit: slab(.29, 237.52, roof('gable', [1450,1648.84], 18.33, 13.69, -.011, 237.04, 3.38, 5.48)),
  add: [sash(.126, .97, null, .99, 1.01), sash(.422, .89, null, 1.11, .94), sash(.558, .83, null, 1.09, .98),
    door(.717, '#657140', .22), lamp(.673), picture(.844, 2.34, .78, 1.24),
    porch(.655, .773, 1.22, 'shed', 2, { roofRise: .34, colour: white, postWidth: .122, concreteColour: '#988779' }),
    drain(.018), drain(.98), post([1449.45,1640.24], 237.07, 6.19),
    ...side('left', .23, .72), ...side('right', .21, .57), ...side('back', .13, .46, .83),
    // South of the gravel drive (2894), and round the back yard to the north (2891).
    { kind: 'board-fence', path: [[1432.5,1671.2],[1462.8,1670]], height: 1.72, colour: '#94846b' },
    { kind: 'board-fence', path: [[1450.5,1639.4],[1450.8,1625.6],[1470.6,1623.9]], height: 1.9, colour: '#938c82' }],
  driveway: path([[1428.3,1661.74],[1442.17,1661.76],[1455.1,1662.04],[1462.99,1663.05]], 3.44, 'gravel'),
  entryWalk: path([[1441.8,1661.76],[1441.92,1659.11],[1441.06,1654.32],[1442.23,1652.79]]),
  planting: [bed(.452, 6.42, .87, 7, '#d9955f'), bush(.941, 1.47, .92)],
});
survey(407594839, 'Montgomery Street', [1365.19, 1592.76], [2882, 2878], {
  style: siding('#dddcd3', '#8a8179'),
  fit: slab(.48, 240.47, roof('gable', [1354.68,1572.91], 10.16, 6.91, 1.225, 239.93, 3.38, 4.37),
    roof('gable', [1348.36,1573.61], 2.83, 4.19, 1.225, 239.93, 2.99, 3.81)),
  add: [garage(.102, 2.24, white), sash(.33, .91, null, 1, .96), door(.528, '#585b55', .59), lamp(.478),
    porch(.431, .611, 1.26, 'gable', 2, { roofRise: .62, postWidth: .119, railing: true, colour: cream, deckColour: '#8e6655', skirtColour: '#705247' }),
    picture(.707, 1.48), sash(.889, .93), drain(.222), drain(.975), ...side('right', .3, .72), ...side('back', .17, .72)],
  driveway: path([[1346.09,1587.78],[1346.55,1581.06],[1348.83,1575.85]], 3.08),
  entryWalk: path([[1346.55,1581.06],[1355.41,1580.76],[1355.44,1577.83]]),
  planting: [bed(.326, 2.42, .87, 5, '#dbca9a'), bush(.787, 1.05, .74)],
});

export const jacksonPhotoIds = [...homes.keys()];
export function fitJacksonBlocks(b, exclusions) {
  const spec = homes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit || b.door || b.venue || b.style?.source === 'seen') return b;
  const fitted = applyStreetFit(b, spec);
  if (fitted === b) return b;
  if (spec.remove) exclusions?.push(...spec.remove);
  if (spec.walks && !b.entryWalk && !b.entryWalks) fitted.entryWalks = [spec.entryWalk, ...spec.walks];
  return spec.front == null ? fitted : { ...fitted, front: spec.front };
}
