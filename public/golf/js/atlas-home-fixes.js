// Corrections to homes whose photo fit is baked into the area data (data2/*/area.json, course.json), found by
// comparing every matched home with its street photo. Homes with a row of their own are corrected in that row.
import { sections, boards, stack, porch, door as kitDoor, triple, sash, lights, pair, overhead, vent, man, dormer, glass } from './photo-kit.js';

// Nineteen homes north of the square whose mapped outline takes in the open front porch.
// Their photo fits were measured against the enclosed rooms: every front opening names the wall it stands on
// (`wallAt`), up to 2.9 m behind the outline's edge. Drawn on the whole outline, the front wall stood out at the
// porch steps as a blank slab and the doors and windows fell away. This cuts the outline back to the measured
// wall; the porch stays, drawn open in front of it. On five of them the front heading pointed at a side wall;
// the surveyed door gives the street side.
const PORCH_MAPPED = new Set([198549072, 148480647, 83606714, 73497937, 28126706, 779884660, 1013821918, 922737534,
  466345755, 287077671, 349993376, 870790218, 301024547, 1033728684, 844189854, 437392258, 650334777, 524410793, 858714675]);

const round = v => +v.toFixed(2);

export function encloseHome(b) {
  if (!PORCH_MAPPED.has(b?.id) || !b.door || !(b.poly?.length > 2)) return b;
  const walls = (b.fit?.features ?? []).filter(f => f.wallAt && (f.kind === 'door' || f.kind === 'window') && !f.face).map(f => f.wallAt);
  if (walls.length < 2) return b;
  const front = (b.door[2] + Math.PI) % (2 * Math.PI), out = ([x, z]) => x * Math.sin(front) - z * Math.cos(front);
  const wall = Math.max(...walls.map(out)), turned = { ...b, front: +front.toFixed(3) };
  if (Math.max(...b.poly.map(out)) - wall < .8) return turned; // mapped without the porch: only the heading was off
  const poly = [];
  b.poly.forEach((p, i) => {
    const q = b.poly[(i + 1) % b.poly.length], a = out(p) - wall, c = out(q) - wall;
    if (a <= 0) poly.push(p);
    if (a * c < 0) poly.push([round(p[0] + (q[0] - p[0]) * a / (a - c)), round(p[1] + (q[1] - p[1]) * a / (a - c))]);
  });
  return { ...turned, poly };
}

// id -> { views, style?, parts?, outline?: the walls, fit?, keep?: which baked features stay, add?: features the photo shows }
const REVISED = new Map([
  // Wall and roof colours measured in the street photos, for homes without a row of their own.
  [436, { views: [74], style: { wallColour: '#9a7f63' } }],
  [960, { views: [672, 914], style: { roofColour: '#3f6a8a' } }],
  [65, { views: [3404], style: { roofColour: '#8f9594' } }],
  [282, { views: [3902], style: { roofColour: '#686867' } }],
  [297, { views: [3879], style: { roofColour: '#86776c' } }],
  [326, { views: [100], style: { roofColour: '#675d56' } }],
  [486, { views: [72], style: { roofColour: '#9c968a' } }],
  [567, { views: [5865], style: { roofColour: '#a19587' } }],
  [609, { views: [605], style: { wallColour: '#8d948f' } }],
  [752, { views: [5457], style: { roofColour: '#99938e' } }],
  [826, { views: [2257], style: { wallColour: '#865f3c' } }],
  [859, { views: [2295], style: { roofColour: '#a19284' } }],
  [882, { views: [2276], style: { roofColour: '#afada8' } }],
  [20776239, { views: [867], style: { roofColour: '#7a7977' } }],
  [187596463, { views: [64], style: { roofColour: '#8a908f' } }],
  [196821727, { views: [2148], style: { wallColour: '#9a5a47' } }],
  [199723700, { views: [3112], style: { roofColour: '#cc9c8d' } }],
  [311576048, { views: [57], style: { roofColour: '#959b96' } }],
  [556236692, { views: [2801], style: { roofColour: '#9c9c93' } }],
  [848147204, { views: [55], style: { roofColour: '#6c6a67' } }],
  // One storey under a steep hip, with a lower gabled wing behind the porch.
  [524410793, { views: [2625, 2626], style: { roofColour: '#605b52' }, parts: sections(-1.5698, 240.58, [460.03, 1363.36, 13.9, 10.1, 3.4, 7.8, 'hip'], [451.73, 1363.26, 7.9, 8.7, 3.3, 6.2]) }],
  // Grey-green standing-seam metal.
  [28126706, { views: [5527], style: { roofColour: '#8b9c98', roofMaterial: 'metal' } }],
  // Mid-blue siding.
  [11002, { views: [4830], style: { wallColour: '#5b7c9c', roofColour: '#8b8a88' } }],
  // Pale cream siding, weathered light roof.
  [799, { views: [2258], style: { wallColour: '#dedac6', roofColour: '#b3a597' } }],
  // Saltbox with a tall cross gable and one small dormer on the street side; grey siding, faded red-brown roof.
  [645, { views: [4956], style: { form: 'one-and-half', wallColour: '#8d8f86', roofColour: '#9c7b6c' },
    parts: sections(-3.107, 234.85, [220.54, 689.48, 11.3, 9.9, 2.9, 6.9, 'gable', 'w', { eaves: [2.9, 5.3], ridgeAt: [220.22, 688.62] }],
      [222.75, 692.91, 4.6, 5.35, 4.9, 6.8, 'gable', 'd'], [223.06, 681.87, 4.7, 4.4, 3, 4.4]),
    keep: f => f.kind !== 'dormer' && f.kind !== 'porch',
    add: [{ kind: 'porch', face: 'back', u0: .605, u1: .7, colour: '#e3dec9', depth: .86, roof: 'gable', columns: 2 },
      { kind: 'dormer', face: 'back', pos: [223.87, 687.15], style: 'gable', w: 1.7, wallHeight: 1.1, rise: .9 },
      { kind: 'window', style: 'double-hung', face: 'back', u: .15, w: 1.5, y: 3.4, h: 1.3, panes: [2, 2], shutters: '#383c40', gable: true },
      { kind: 'window', style: 'double-hung', face: 'back', u: .15, w: 1.6, y: .8, h: 1.4, panes: [2, 2] }] }],
  // Cream vertical boards round the garage, brown brick at the windows (it was all brick).
  [341, { views: [101, 104],
    style: { wall: 'siding', wallColour: '#cbc3b5' },
    add: [boards('front', .02, .6, -.1, 1.05, '#8e6655', 'brick')] }],
  // Split level with plain gables and a broad brick chimney at the end of the low wing (drawn with two hips).
  [743, { views: [873],
    style: { roof: 'gable' },
    parts: sections(-3.12, 228.13, [-208.87, 872.77, 11.4, 9.9, 4.6, 6.45], [-207.79, 882.79, 9.2, 8.9, 3.5, 5.3]),
    keep: f => f.kind !== 'chimney',
    add: [stack([-207.53, 886.9], 228.13, 6.6, '#7a5646', 1, 1.7)] }],
  // Steep-gabled entry standing out of the front of a small tan cottage, paired sash at the left.
  [655242324, { views: [179],
    parts: sections(-1.58, 238.87, [-230.85, 1370.98, 8.8, 8, 3.1, 5.3], [-229.88, 1367.92, 3.4, 4.3, 3, 4.4, 'gable', 'd']),
    outline: [[-226.42, 1374.94], [-235.22, 1375.02], [-235.29, 1367.02], [-231.59, 1366.98], [-231.6, 1365.78], [-228.2, 1365.75], [-228.19, 1366.95], [-226.49, 1366.94]],
    keep: () => false,
    add: [kitDoor(.385, '#4a4038', .9), porch(.28, .48, 1, 'none', 0), pair(.095, 1.3, .9, 1.25), sash(.72, .95, '#4f5a50', .85, 1.3), ...lights('right', [.3, .7], .9), ...lights('left', [.3, .7], .9), ...lights('back', [.25, .55, .8], .9)] }],
  // Tan board walls (they were ochre).
  [581, { views: [5246],
    style: { wallColour: '#c8aa8d', trim: '#b9a184', roofColour: '#847a6f' } }],
  // White siding round the gable end and the garage doors; brown brick only at the two ends of the front.
  [850, { views: [2339],
    style: { wall: 'siding', wallColour: '#e4e6e6', roofColour: '#9a8a7c' },
    keep: f => f.kind !== 'cladding',
    add: [boards('front', .005, .29, -.1, 2.7, '#6d5148', 'brick'), boards('front', .77, .995, -.1, 2.7, '#6d5148', 'brick')] }],
  // Front gable beside a steep hip, shed-roofed porch across both with a long ramp, chimney on the ridge.
  [620336373, { views: [62],
    style: { porch: 'none', chimney: 'none', columns: 0, wallColour: '#e6e5e0', roofColour: '#8f7468' },
    parts: sections(1.5532, 234.65, [-615.03, 1255.69, 8, 8, 3.2, 6.5, 'hip'], [-616.67, 1258.82, 4.6, 4.8, 3.2, 5.25, 'gable', 'd'], [-615.22, 1250.45, 7.8, 3.9, 2.7, 4, 'shed', 'w', { eaves: [2.7, 4.0] }], [-612.75, 1260.26, 3.6, 1.8, 2.9, 3.4, 'shed', 'w', { eaves: [3.4, 2.9] }]),
    outline: [[-619.15, 1248.67], [-611.15, 1248.53], [-610.93, 1261.02], [-618.93, 1261.16]],
    keep: () => false,
    add: [{ ...porch(.2, .57, 1.9, 'shed', 3, { floorOffset: .44, eave: 2.6, datum: 234.65, roofRise: .3, roofColour: '#8f7468', colour: '#8f8167', deckColour: '#827b68', balusterColour: '#a09375', railing: true }), ramp: { side: 'left', length: 4.25, width: 1.12 } }, porch(.58, .985, 1.9, 'shed', 2, { steps: 0, floorOffset: .44, eave: 2.6, datum: 234.65, roofRise: .3, roofColour: '#8f7468', colour: '#8f8167', deckColour: '#827b68', balusterColour: '#a09375', railing: true }), kitDoor(.5, '#eeeeea', .5), sash(.28, 1.1, '#5d5149', .9, 1.35), pair(.72, 1.6, .9, 1.35), vent(.28, 4.1), { ...stack([-616.69, 1257.82], 234.65, 6.2, '#a5614a', .5, .5) }, ...lights('left', [.12, .5, .75]), ...lights('right', [.3, .6]), ...lights('back', [.3, .7])] }],
  // Bungalow with a gabled dormer on each slope and an enclosed porch under its own low roof.
  [327245178, { views: [5051],
    style: { dormers: { count: 0 }, porch: 'none', wallColour: '#e9ecee' },
    parts: sections(-3.138, 241.56, [942.11, 1052.89, 8.9, 12.4, 3, 5.65, 'gable', 'd'], [934.21, 1052.76, 8.9, 3.8, 2.6, 3.6, 'shed', 'w', { eaves: [3.7, 2.7] }]),
    add: [{ kind: 'dormer', face: 'left', pos: [941.42, 1049.93], style: 'gable', w: 2.4, wallHeight: .7, rise: .9 }, { kind: 'dormer', face: 'right', pos: [941.4, 1055.83], style: 'gable', w: 2.4, wallHeight: .7, rise: .9 }, sash(.6, .8, null, .8, 1.35, 'left'), sash(.78, .8, null, .8, 1.35, 'left'), sash(.3, .8, null, .8, 1.35, 'left'), sash(.12, .8, null, .8, 1.35), sash(.27, .8, null, .8, 1.35), sash(.42, .8, null, .8, 1.35), kitDoor(.7, '#eeeeea', .5), sash(.86, .8, null, .8, 1.35), ...lights('right', [.3, .7]), ...lights('back', [.3, .7])] }],
  // Blue-grey board siding on the whole gable end toward the drive; brick on the front only.
  [300, { views: [106],
    style: { roofColour: '#8f8374' },
    parts: sections(3.1232, 226.18, [-677.77, -142.83, 19.2, 11.7, 3.35, 8.45, 'gable', 'w', { gableColour: '#626c77', gableMaterial: 'wood' }], [-680.46, -147.73, 8.7, 8.3, 2.8, 6.9, 'gable', 'd'], [-681.35, -136.31, 5.7, 5.9, 3.3, 6, 'gable', 'd'], [-672.52, -145.57, 13.9, 4.9, 4.7, 5.8, 'hip'], [-680.22, -153.78, 3.6, 8.8, 2.6, 7]),
    keep: f => f.face !== 'right',
    add: [boards('right', 0, 1, -2.5, 8.6, '#626c77', 'wood'), sash(.52, .8, null, -.6, 1.1, 'right'), sash(.86, .5, null, 2.4, 1.4, 'right')] }],
  // Two-storey house: tall gable end over a skirt roof, long slope down to the garage gable in front.
  [821821304, { views: [640, 641],
    style: { form: 'two-storey', storeys: 1, wallColour: '#c0b6a4', roofColour: '#85786c', garage: { type: 'none' }, porch: 'none' },
    parts: sections(-1.5428, 236.2, [1059.51, 287.51, 8, 10.6, 5.5, 8.8, 'gable', 'w', { stepWalls: true }], [1052.76, 287.17, 6.8, 6.5, 5.6, 8, 'gable', 'w', { stepWalls: true }], [1053.28, 282.78, 7.6, 5.7, 2.95, 6.5, 'gable', 'd'], [1064.66, 287.65, 2.9, 10.6, 3.2, 5.6], [1059.62, 284.96, 4.4, 5.7, 5.3, 7.7, 'gable', 'd']),
    fit: { wallEaves: 'split' },
    add: [{ ...porch(.34, .8, .9, 'shed', 0, { face: 'right', roofOnly: true, eave: 3.05, datum: 236.2, roofRise: .8, roofColour: '#85786c' }) }, overhead(.75, 4.9, 2.15, 'front', '#d8cfbd'), boards('front', .55, .6, -.1, 2.6, '#8f5a4a', 'brick'), boards('front', .9, .995, -.1, 2.6, '#8f5a4a', 'brick'), kitDoor(.45, '#5a4036', .3), pair(.22, 1.6, .8, 1.4), pair(.38, 1.5, 3.6, 1.3), sash(.76, .8, null, .9, 1.4, 'right'), { ...sash(.56, .6, null, 5.7, .6, 'right'), style: 'round', gable: true }, man(.27, 'right', '#c0b6a4'), ...lights('left', [.35, .55]), ...lights('back', [.2, .5, .8])] }],
  // Ribbed grey metal roof.
  [888, { views: [797],
    style: { roofColour: '#92989c', roofMaterial: 'metal' } }],
  // Pale metal roof.
  [894, { views: [2275],
    style: { roofColour: '#b4b7b8', roofMaterial: 'metal', wallColour: '#8f979c' } }],
  // Brown brick and brown shingles, cream boards behind the porch, larger dormers.
  [294, { views: [3883],
    style: { wallColour: '#9c705d', roofColour: '#8a827b' },
    keep: f => f.kind !== 'dormer',
    add: [{ kind: 'dormer', face: 'front', pos: [-520.554, -172.049], style: 'gable', w: 1.9, wallHeight: 1.25, rise: .8 }, { kind: 'dormer', face: 'front', pos: [-524.683, -168.148], style: 'gable', w: 1.9, wallHeight: 1.25, rise: .8 }, boards('front', .276, .625, -.1, 3.3, '#e9e6da')] }],
  // White railed deck on the front, two shuttered windows, dark grey shingles, stone below the floor.
  [656, { views: [1010],
    style: { porch: 'none', roofColour: '#606368' },
    keep: f => f.face !== 'front' && f.face !== 'back',
    add: [...lights('back', [.4, .6]), porch(.2, .63, 2.2, 'none', 0, { railing: true, colour: '#f2f2ee', deckColour: '#c9c6be', stepAt: .97 }), sash(.3, 1.1, '#26292c', .85, 1.3), kitDoor(.575, '#f0eee6', .4), sash(.84, 1.1, '#26292c', .85, 1.3)] }],
  // Pale shingles, a low screened porch at the left end and the front gable right of the middle.
  [868, { views: [2276],
    style: { roofColour: '#aaa59c', wallColour: '#e2dfd4' },
    parts: sections(-0.0168, 236.94, [218.62, 1091.08, 3.5, 8.7, 2.7, 3.6, 'shed', 'd', { eaves: [2.75, 3.6] }], [218.55, 1083.93, 11.2, 8.8, 3.2, 5.95], [220.5, 1084.09, 3.4, 5.1, 3.3, 5.35, 'gable', 'd']),
    keep: f => !(f.gable && f.face === 'front'),
    add: [boards('front', .015, .11, .75, 2.4, '#4f4c47'), boards('front', .13, .225, .75, 2.4, '#4f4c47'), boards('left', .55, .75, .75, 2.3, '#4f4c47'), boards('left', .78, .98, .75, 2.3, '#4f4c47'), { ...sash(.6, .6, null, 3.4, .7), gable: true }] }],
  // Dark brown brick under grey shingles.
  [846, { views: [2260],
    style: { wallColour: '#74574b', roofColour: '#736e69' } }],
  // Brown brick under mid-grey shingles.
  [314, { views: [105],
    style: { wallColour: '#856758', roofColour: '#7f807c' } }],
  // Two storeys behind a wide front garage gable, a stone-faced hipped wing at the right, brown shingles.
  [287, { views: [3899],
    style: { form: 'two-storey', wallColour: '#a89d82', wall2: null, roofColour: '#81766a', trim: '#8f8468' },
    parts: sections(-1.601, 228.95, [-421.21, -192.66, 9.5, 10.8, 2.55, 6.3, 'gable', 'd'], [-425.63, -188.38, 11, 11.1, 5.2, 8.2, 'gable', 'w', { stepWalls: true }], [-428.67, -194.49, 5.3, 2.1, 2.9, 3.9, 'shed', 'w', { eaves: [3.9, 2.9] }], [-433.59, -190.14, 5.4, 10.5, 2.9, 6, 'hip', 'd'], [-425.38, -183.33, 10.6, 4, 4, 7.4, 'gable', 'd'], [-421.74, -180.44, 3.5, 5.8, 4.3, 6.2, 'gable', 'd']),
    fit: { wallEaves: 'nearest' },
    keep: f => f.face !== 'front',
    add: [overhead(.137, 3.4, 2.15, 'front', '#b9ab8b', { panel: 'flush' }), overhead(.35, 3.4, 2.15, 'front', '#b9ab8b', { panel: 'flush' }), boards('front', .003, .048, -.3, 2.4, '#b0a698', 'stone'), boards('front', .225, .262, -.3, 2.4, '#b0a698', 'stone'), boards('front', .438, .482, -.3, 2.4, '#b0a698', 'stone'), porch(.01, .475, .5, 'shed', 0, { roofOnly: true, eave: 2.5, datum: 228.95, roofRise: .85, roofColour: '#81766a' }), boards('front', .735, .997, -.3, 2.85, '#a89e92', 'stone'), { ...sash(.87, 1.1, null, .55, 1.5), style: 'arched' }, kitDoor(.65, '#5f4a3a', .5), sash(.56, 1.2, null, .7, 1.4), { ...pair(.57, 1.5, 3.7, 1.15), wallAt: [-427.8, -193.87] }, { ...sash(.68, .7, null, 4, .7), style: 'round', wallAt: [-430.0, -193.8] }] }],
  // The long two-storey row of flats: it stands a few metres further left than the mapped box, its lower floor at the car park.
  [155122614, { views: [51],
    style: { roofColour: '#7c7d7f', garage: { type: 'none' }, wallColour: '#e6e6e2' },
    parts: sections(-1.668, 227.29, [-646.9, 1778.74, 19.2, 8.9, 4.1, 5.75]),
    outline: [[-637.13, 1782.06], [-655.84, 1783.88], [-656.67, 1775.42], [-637.95, 1773.6]],
    add: [...[.05, .175, .425, .633, .854].map(u => sash(u, .95, '#565b52', 3.25, 1.15)), overhead(.1, 2.6, 2.1, 'front', '#e4e4e0'), kitDoor(.25, '#e6e6e0', .6), sash(.41, 1.5, null, .7, 1.15), pair(.617, 2.1, .7, 1.15), kitDoor(.766, '#e6e6e0', .6), sash(.89, 1.5, null, .7, 1.15), ...lights('back', [.12, .3, .5, .7, .88], .9, 3.3, 1.1), ...lights('left', [.3, .7], .8, 3.3, 1.1), ...lights('right', [.3, .7], .8, 3.3, 1.1)] }],
  // Grey-brown shingles.
  [342, { views: [96],
    style: { roofColour: '#807f7a' } }],
  // The Springhill end: a full porch under the main gable on brick piers with tapered white columns.
  [909, { views: [5372],
    outline: [[-305.96, 1159.2], [-295.66, 1159.3], [-295.3, 1138.0], [-304.1, 1137.8], [-304.2, 1144.2], [-305.8, 1144.2]],
    fit: { roofOutline: [[-295.7, 1161.7], [-295.3, 1138], [-304.1, 1137.8], [-304.2, 1144.2], [-305.8, 1144.2], [-306, 1161.6]] },
    keep: f => f.face !== 'right',
    add: [porch(0, 1, 2.4, 'main', 2, { face: 'right', surveyedSupports: true, eave: 2.3, datum: 238.28, colour: '#efeee8', postWidth: .3, railing: true, deckColour: '#8f8a82', stepAt: .5, stepRails: true, postBase: { colour: '#6e4c3f', material: 'brick', width: .75, height: 1.15, toGrade: true } }), kitDoor(.5, '#efeee8', .4, 'right'), sash(.24, 1.15, null, .75, 1.3, 'right'), sash(.76, 1.15, null, .75, 1.3, 'right'), vent(.5, 3.2, 'right', 1.3, .85)] }],
  // A cross gable behind a front gable, the porch full width under its own low roof on four square white columns.
  [277388135, { views: [1043],
    style: { wallColour: '#eeeeea', roofColour: '#9a8a76' },
    parts: sections(0.016, 235.97, [409.37, 2280.05, 7.9, 10.3, 3.3, 5.2, 'gable', 'd'], [414.52, 2280.19, 8.2, 5.4, 3.35, 5.35], [416.13, 2280.01, 3.8, 3.2, 3.5, 4.95, 'gable', 'd'], [418.22, 2280.25, 8.2, 2.6, 2.85, 3.5, 'shed', 'w', { eaves: [3.5, 2.85] }]),
    outline: [[403.44, 2275.78], [403.26, 2284.01], [416.7, 2284.32], [416.88, 2276.08]],
    fit: { outlineWalls: true, roofOutline: [[403.44, 2275.78], [403.26, 2284.01], [419.1, 2284.36], [419.28, 2276.12]] },
    keep: f => f.kind === 'porch-none',
    add: [porch(0, 1, 2.4, 'main', 4, { surveyedSupports: true, eave: 2.6, datum: 235.97, postWidth: .32, colour: '#f1f1ec', railing: true, balusterColour: '#2c2a29', deckColour: '#8d8880', skirt: 'lattice', skirtColour: '#8d8b86', stepAt: .06, stepRails: true, stepRailColour: '#4a2f2a' }), sash(.32, .85, null, .85, 1.35), kitDoor(.56, '#5a2f2b', .3), pair(.83, 1.5, .85, 1.35), sash(.33, .75, null, .95, 1.3, 'right'), sash(.52, .7, null, .95, 1.2, 'right'), sash(.85, .7, null, .95, 1.2, 'right'), ...lights('left', [.3, .6]), stack([409.83, 2279.91], 240.3, 1.5, '#6f625a', .5, .5)] }],
  // A white garage.
  [825, { views: [1059],
    style: { wallColour: '#efeee8', trim: '#f2f1ec', garage: { colour: '#f3f3ef' } } }],
  // Brown shingles and a wide pale chimney on the peak.
  [295, { views: [3269],
    style: { roofColour: '#8c8078', wallColour: '#bfae9a' },
    keep: f => f.kind !== 'chimney' && f.kind !== 'garage-door' && f.kind !== 'gable-vent',
    add: [overhead(.52, 4.9, 2.14, 'front', '#a3948a', { panels: [8, 5] }), { kind: 'chimney', face: 'front', u: .5, at: 'ridge', material: 'brick', colour: '#b9a79c', w: 1.1, d: .8 }] }],
  // A long gable over the front rooms, its right slope running on over a lean-to, and a lower gable behind.
  [277327625, { views: [1491],
    style: { wallColour: '#e8e7e2', roofColour: '#9c948c' },
    parts: sections(-1.588, 216.72, [-372.15, 3423.38, 8.6, 16.5, 3.1, 5, 'gable', 'd', { eaves: [3.1, 3.85], ridgeAt: [-373.05, 3423.44] }], [-379.45, 3423.5, 6.4, 16.5, 2.5, 3.9, 'shed', 'd', { eaves: [3.9, 2.5] }], [-375.48, 3436.19, 13.7, 9.4, 2.3, 3.75, 'gable', 'd']),
    keep: f => f.face === 'right' && f.kind !== 'garage-door' && f.u !== .523,
    add: [kitDoor(.24, '#705041', .4), sash(.13, .9, null, .8, 1.3), sash(.5, .85, null, .8, 1.35), { ...sash(.36, .7, null, 3.4, .9), gable: true }, porch(.12, .4, 1.8, 'gable', 2, { postWidth: .12, roofRise: .8, roofTieIn: 1.2, gableSiding: true, colour: '#746658' }), overhead(.535, 4.2, 2.1, 'right', '#4a4744', { openDepth: 4 })] }],
  // A steeper pyramid roof with a wide hipped dormer.
  [349993376, { views: [5215],
    parts: sections(-0.0178, 240.92, [409.01, 1423.78, 10.2, 10.3, 6.1, 10.6, 'hip']),
    keep: f => f.kind !== 'dormer',
    add: [dormer(.47, 3.0, 'hip', { pos: [413.06, 1423.8], wallHeight: 1.25, windowWidth: 1.75, windowHeight: .85, rise: .85, fascia: true, colour: '#aabfc3' })] }],
  // The same brown shingles as its garage.
  [301, { views: [3269],
    style: { roofColour: '#8c8078', wallColour: '#bfae9a' } }],
  // Tudor front: half-timbered garage gable and tall gable, a stone gable between them, boarded side wing with an arched window.
  [227, { views: [542, 543],
    style: { wall: 'siding', wallColour: '#bba98e' },
    parts: sections(-2.378, 239.83, [49.15, -461.87, 20.2, 13.2, 2.9, 7.9, 'hip'], [50.61, -469.18, 5.95, 5.2, 3, 6.5, 'gable', 'd'], [46.73, -465.56, 4.9, 4.6, 2.9, 6, 'gable', 'd', { gableColour: '#9b9080', gableMaterial: 'stone' }], [46.89, -463.13, 12.5, 6.2, 5.4, 7.9, 'hip', 'w', { stepWalls: true }], [46.19, -462.9, 4.6, 5.9, 5.3, 8.2, 'gable', 'd', { stepWalls: true, gableColour: '#bba98e', gableMaterial: 'stucco' }]),
    fit: { gableTimber: { colour: '#85593f', layout: 'vertical', centres: [[50.61, -469.18], [46.19, -462.9]] } },
    keep: f => f.kind !== 'cladding',
    add: [boards('front', .31, 1, 0, 2.85, '#9a8f7e', 'stone'), porch(.3, .46, .6, 'shed', 0, { roofOnly: true, eave: 2.55, datum: 239.83, roofRise: .9, roofColour: '#3e3f4c', colour: '#85593f' }), { ...sash(.6, 1.2, null, 3.9, 1), gable: true, wallAt: [43.51, -464.36] }] }],
  // The garage door is at the street end of the side wall, the shuttered window at the back.
  [286, { views: [3909, 3906],
    keep: f => f.face !== 'left' || !['window', 'garage-door'].includes(f.kind),
    add: [{ kind: 'garage-door', face: 'left', u: .73, w: 4.9, h: 2.1, colour: '#7e878e', windows: true }, sash(.3, 1.28, '#dedbca', .79, 1.25, 'left')] }],
  // The shop's entrance bay on the side street: white fascia on slim posts before a glazed front (5974).
  [453, { views: [5974], keep: () => true, add: [
    boards('left', 0.0563, 0.0932, 2.75, 5, '#e6e8e6', 'metal', { projection: .1 }),
    ...[0.0581, 0.0666, 0.0829, 0.0914].map(u => boards('left', u - .0011, u + .0011, 0, 2.8, '#e6e8e6', 'metal', { projection: .18 })),
    { ...glass('left', 0.0623, 1.7, .25, 2.2, '#e6e8e6') }, { ...glass('left', 0.0751, 1.6, .05, 2.4, '#e6e8e6', [2, 1]) }] }],
  // Two storeys only across the street end; behind them a lower wing under a steep gable (5527).
  [858714675, { views: [5527], outline: [[399.09, 1358.11], [399.23, 1368.61], [413.2, 1368.42], [413.06, 1357.92]],
    parts: sections(-0.0138, 241.56, [411.03, 1363.2, 10.5, 4.34, 5.9, 8.1, 'gable', 'w'], [404.16, 1363.44, 9, 10, 3.1, 5.4, 'gable', 'd']), fit: { wallEaves: 'split' },
    keep: f => (f.face ?? 'front') === 'front', add: [...lights('right', [.5, .78], .85, .9, 1.4), ...lights('left', [.22, .5], .85, .9, 1.4), sash(.15, .85, null, 3.6, 1.4, 'right'), sash(.85, .85, null, 3.6, 1.4, 'left'), sash(.4, .9, null, .9, 1.3, 'back')] }],
  // The third window stands further left, and the railed deck is before the door and the second window.
  [275, { views: [3307, 3502],
    keep: f => !(f.kind === 'window' && f.u > .7) && f.kind !== 'porch',
    add: [{ ...sash(.7, 2.5, '#515554', .58, 1.22), layout: 'triple-vertical' }, porch(.16, .42, 1.9, 'none', 0, { railing: true, colour: '#f0f0ec', deckColour: '#b9b2a4' })] }],
  // A lower wing at the right whose roof runs down over the porch; its end wall is cream.
  [539679655, { views: [55, 5550],
    style: { wallColour: '#8b8171', roofColour: '#7f776c', porch: 'none', shutters: '#ded9cb' },
    parts: sections(-1.577, 227.66, [-642.02, 1667.56, 8.1, 8.5, 3, 4.45], [-648.62, 1667, 5.7, 9.7, 2.45, 4.15, 'gable', 'w', { eaves: [3.05, 2.45], ridgeAt: [-648.77, 1668.25], gableColour: '#e3dfd2' }]),
    outline: [[-638.35, 1671.39], [-651.05, 1671.47], [-651.09, 1664.67], [-645.79, 1664.63], [-645.79, 1663.73], [-638.39, 1663.69]],
    fit: { outlineWalls: true, openings: 'full', roofOutline: [[-637.94, 1671.78], [-651.44, 1671.87], [-651.5, 1662.17], [-645.8, 1662.13], [-645.8, 1663.33], [-638.0, 1663.28]] },
    add: [porch(.585, 1, 2.2, 'main', 3, { surveyedSupports: true, eave: 2.4, datum: 227.66, colour: '#ede8dd', postWidth: .13, railing: true, deckColour: '#a39c8f', stepAt: .18 }), sash(.16, .9, '#ded9cb', .85, 1.2), sash(.43, .9, '#ded9cb', .85, 1.2), kitDoor(.68, '#3a3530', .5), glass('front', .85, 1.9, .8, 1.4), boards('right', 0, 1, -.1, 3.0, '#e3dfd2'), lights('back', [.3, .7])[0], lights('back', [.3, .7])[1]] }],
  // Cream siding down to the drive round the garage; brick only under the bedrooms.
  [158, { views: [3375, 3380],
    add: [boards('front', 0, .47, -1.5, .3, '#ece3b7'), boards('left', 0, 1, -1.5, .3, '#ece3b7')] }],
  // Two storeys under a shallow roof behind the entry shed and the garage wing (the main gable was drawn from a low eave to a steep peak).
  [293, { views: [3889], fit: { wallEaves: 'split' },
    outline: [[-733.3, -178.4], [-727.6, -178.4], [-727.6, -187], [-746.6, -187], [-746.6, -173.3], [-753.3, -173.3], [-753.3, -165.2], [-733.3, -165.2]],
    parts: sections(0.0002, 229.83, [-741.7, -176.1, 21.8, 9.2, 5.7, 7.6, 'gable', 'w'], [-734.95, -182.7, 8.6, 14.7, 3, 5, 'gable', 'd'], [-748.7, -169.25, 8.1, 9.2, 2.9, 4.9, 'gable', 'd'], [-735.3, -171.8, 13.2, 4, 3.3, 4.4, 'shed', 'w', { eaves: [4.4, 3.3] }]),
    keep: f => f.face !== 'front',
    add: [...[.106, .192, .52].map(u => ({ ...sash(u, .95, null, .61, 1.25), frame: '#887b6b' })), kitDoor(.298, '#3d352d', .6), triple(.42, 1.62, .58, 1.29),
      ...[.7, .8, .9].map(u => ({ ...sash(u, .82, null, 1.39, .83), frame: '#7d7265' })),
      porch(.05, .55, 1.65, 'none', 4, { colour: '#716054', postWidth: .19, postColour: '#655247', stepAt: .48 })] }],
]);

export function reviseHome(b) {
  const row = REVISED.get(b?.id);
  if (!row || b.style?.source !== 'seen') return b;
  const features = [...(b.fit?.features ?? []).filter(row.keep ?? (() => true)), ...(row.add ?? [])];
  return { ...b, ...(row.outline ? { poly: row.outline } : {}), style: { ...b.style, ...row.style },
    fit: { ...b.fit, ...row.fit, features, ...(row.parts ? { parts: row.parts } : {}) } };
}

export const atlasHomeFixesPass = {
  name: 'Homes fitted in the area data, corrected from their photos',
  fit(b) { return b; },
  finish(course) {
    course.buildings.forEach((b, i) => { course.buildings[i] = reviseHome(encloseHome(b)); });
  },
};
export const enclosedHomeIds = [...PORCH_MAPPED], revisedHomeIds = [...REVISED.keys()];
