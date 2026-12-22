// Round four: northwest buildings matched to the street photos, one by one.
// Photo numbers are in the rows; u runs from the viewer's left while facing each wall.
import { photoPass, siding, brick, sash, door, lamp, drain, porch, bush, bed, base, lights, shut, overhead, man, vent, shrub, wainscot, box, pair, stack } from './photo-kit.js';
import { sections } from './photo-kit.js';

const seen = (street, camera, views, style, rest) => ({ street, camera, views, style, ...rest });
// Nothing but walls, windows and a door until the photo shows more.
const bare = { wall2: null, garage: { type: 'none' }, porch: 'none', shutters: null, chimney: 'none', bay: 'none', dormers: { count: 0 } };
const attached = (side, doors, colour, rest) => ({ type: 'attached', side, doors, wide: false, faces: 'street', colour, ...rest });
// Blackhawk duplexes: tan vinyl over a brown stone base, brown hip roof, two tan garage doors side by side in the middle.
const blackhawk = { ...siding('#b9a88d', '#746a5d', '#d1c4ac'), ...bare, form: 'duplex', wall2: { material: 'stone', colour: '#826a57', where: 'lower' },
  garage: attached('centre', 2, '#beae96'), porch: 'recessed', roof: 'hip' };

const panel = (face, u0, u1, colour, y1 = 3.4, material = 'siding', y0 = -.08) => ({ kind: 'cladding', face, u0, u1, y0, y1, colour, material });
const round = v => ({ ...v, shape: 'round' });

const homes = [
  // Brick and tan siding: brick front gable with an arched window at the left, dark door set back under the eave, a shuttered
  // pair behind clipped shrubs, garage gable at the right with brick piers, a wide white door and a round vent (3939).
  [178, seen('Thompson Dr', [48.93, -587.66], [3939], { ...brick('#966b59', '#84705f', '#f0eee6'), wall2: { material: 'siding', colour: '#cbbfa5', where: 'gables' } }, {
    fit: { ...base(.18) },
    add: [panel('front', .268, .56, '#cbbfa5'), panel('left', .73, 1, '#cbbfa5'),
      { ...sash(.1355, 1.8, null, .7, 1.4), style: 'arched', archRise: .42, panes: [4, 3] },
      porch(.002, .266, .42, 'gable', 0, { roofRise: 1.75, roofTieIn: 3.4, gableColour: '#966b59', gableMaterial: 'brick', colour: '#f0eee6', slab: false }),
      { ...door(.324, '#2b2422', .55), w: .95 }, { ...shut(sash(.454, 1.5, null, .8, 1.35), '#8b8570'), panes: [4, 3] },
      porch(.285, .372, 1.1, 'none', 1, { colour: '#f0eee6', postAt: .95 }),
      overhead(.786, 4.9, 2.15, 'front', '#efece2'), lamp(.598), round(vent(.788, 4.15, 'front', .7, .7, '#e6e0cd')), drain(.012), drain(.985)],
    planting: [bush(.415, 1.1, .8, '#46572f'), bush(.462, 1.2, 1.15, '#51652f'), bush(.52, 1.3, .9, '#46572f')],
  })],
  // Grey siding next door: gabled bay with a dark-shuttered pair behind a clipped hedge, dark door and window under the porch
  // eave, burgundy maple, garage gable at the right with a wide white door between two lanterns (3941, 545).
  [201, seen('Thompson Dr', [43.14, -528.01], [3941, 545], siding('#b0ada4', '#8f9490', '#efeee9'), {
    fit: { ...base(.25) },
    add: [{ ...shut(sash(.0914, 1.25, null, .75, 1.3), '#26282b'), panes: [4, 4] },
      porch(.036, .142, .3, 'gable', 0, { roofRise: .62, gableSiding: true, colour: '#efeee9', slab: false }),
      { ...door(.233, '#2a2026', .9), w: .95 }, { ...sash(.306, .95, null, .75, 1.35), panes: [3, 4] }, lamp(.266),
      porch(.183, .348, 1.25, 'none', 2, { colour: '#efeee9' }), shut(sash(.42, .85, null, .8, 1.3), '#26282b'),
      overhead(.782, 5.2, 2.15, 'front', '#efeeea'), lamp(.586), lamp(.98), drain(.008), drain(.99)],
    planting: [bush(.03, 1.7, 1.1, '#3f5230', .9), bush(.115, 1.8, 1.15, '#3f5230', .9), bush(.5, 2.6, 2.3, '#54272f', 1.9)],
  })],
  // White lap garage between Springhill and Walnut: round vents in both gables, a small dark window toward Springhill, the
  // overhead door toward Walnut standing open (1077, 1080, 1069).
  [898, seen('Springhill St', [-17.92, 1169.77], [1077, 1080, 1069], siding('#e4eaee', '#8d9092', '#f2f3f1'), {
    fit: { ...base(.1), blankFaces: ['left', 'right'] },
    add: [vent(.5, 2.95, 'back', .62, .62, '#c9d3dc'), { ...sash(.53, .95, null, 1.3, .5, 'back'), panes: [1, 1] },
      overhead(.56, 3.0, 2.05, 'front', '#e9ecee', { openDepth: 2 }), vent(.5, 2.95, 'front', .62, .62, '#c9d3dc')],
  })],
  // Long brown-brick ranch: white gable end with two black-shuttered sashes, a white-post porch under its own rake along the
  // middle of the front, clipped shrubs at every bay (222, 223).
  [364, seen('Timberlane Dr', [-513.6, 102.85], [222, 223], { ...brick('#8a7161', '#8b8680', '#f1f1ed'), wall2: { material: 'siding', colour: '#ecece8', where: 'gables' } }, {
    fit: { ...base(.3) },
    add: [panel('right', 0, .605, '#ecece8', 3.2), ...lights('right', [.146, .466], .95, .75, 1.35, '#2e3338'),
      sash(.93, .95, '#2e3338', .75, 1.35), sash(.768, .95, '#2e3338', .75, 1.35), { ...door(.622, '#3a2f2a', .4), w: 1 },
      sash(.52, .95, '#2e3338', .75, 1.35), sash(.36, .95, '#2e3338', .75, 1.35), sash(.13, 1.2, '#2e3338', .75, 1.35),
      porch(.32, .738, 1.7, 'shed', 5, { roofRise: .4, postWidth: .24, colour: '#f1f1ed' }), drain(.995)],
    planting: [bush(.86, 1.3, .8, '#6b8238'), bush(.92, 1.2, .8, '#5d7534'), bush(.66, 1.3, .9, '#6b8238', 2.6), bush(.56, 1.3, .9, '#5d7534', 2.6),
      bush(.44, 1.3, .9, '#6b8238', 2.6), shrub(.13, 1.5, .9, 'right', '#4a6630'), shrub(.24, 1.3, .8, 'right', '#5d7534'), shrub(.5, 1.7, 1, 'right', '#4a6630')],
  })],
  // Simpson Park pool bathhouse: orange-brown brick gable end under a dark-edged brown roof, three doorways, a wide serving
  // window at the right, dark lamps over the doors (201).
  [427, seen('Simpson Park', [-146.73, 328.81], [201], { ...brick('#b08d70', '#7d6153', '#4c3a30') }, {
    roofType: 'gable', fit: { ...base(.08) },
    add: [{ ...door(.11, '#2c2826', .3), w: 1.45, h: 2.1, glazedPanel: null }, { ...sash(.215, 1.2, null, .95, 1.1), panes: [1, 1] },
      { ...door(.43, '#2c2826', .3), w: 1.4, h: 2.1, glazedPanel: null }, { ...man(.767, 'front', '#6d4330'), w: .95 },
      { ...sash(.88, 2.3, null, .95, 1.1), panes: [2, 1] }, { ...lamp(.35), y: 2.0 }, { ...lamp(.7), y: 2.0 },
      ...lights('left', [.15, .35, .55, .75, .92], .9, 1.5, .5), ...lights('right', [.15, .35, .55, .75, .92], .9, 1.5, .5), { ...man(.25, 'right', '#6d4330'), w: .95 }],
  })],
  // Dark red-brown brick under a brown hip roof: projecting garage at the left with a white door and a row of top lights, the
  // entry set back in tan stone behind a wooden rail (84).
  [475, seen('Deringer Dr', [-670.24, 334.87], [84], brick('#85503f', '#7a685c', '#e9e5da'), {
    fit: { ...base(.2) },
    add: [overhead(.225, 4.4, 2.15, 'front', '#efeee9', { windows: 6 }), panel('front', .5, .76, '#a59474', 2.9, 'stone'),
      { ...door(.575, '#4a352c', .4), w: .95 }, { ...sash(.685, 1.5, null, .7, 1.4), panes: [2, 2] }, { ...sash(.87, 1.5, null, .85, 1.2), panes: [2, 2] },
      porch(.505, .75, 1.5, 'none', 2, { colour: '#6f4a35', railing: true })],
    planting: [bush(.045, 1.6, 1.4, '#3c4a2c', .9), bush(.87, 1.4, .8)],
  })],
  // Grey-green board siding: garage door in the wall colour with two dark lights at the left, black-shuttered triple, white
  // storm door in the corner, shuttered sash on the side of the front ell (78).
  [464, seen('Fairchild St', [-499.1, 393.68], [78], siding('#8e9a94', '#6f7680', '#8e9a94'), {
    fit: { ...base(.2) },
    add: [overhead(.138, 2.7, 2.1, 'front', '#8b9690', { windows: 2 }), { ...shut(sash(.362, 1.9, null, .75, 1.35), '#24282a'), panes: [3, 2] },
      { ...man(.535, 'front', '#ecece8'), w: .9 }, { ...shut(sash(.911, .75, null, .95, 1.1, 'left'), '#24282a'), wallAt: [-514.9, 348.0] },
      { ...shut(sash(.8, 1.4, null, .8, 1.25), '#24282a'), panes: [2, 2] }, sash(.35, .8, null, .95, 1.1, 'left')],
    planting: [bush(.36, 2.6, 1.5, '#3f5230', 1)],
  })],
  // Raised house: red-brown brick to the eaves at the end wall with one white sash and a vented cream gable above, cream siding
  // and dark shutters along the front (90).
  [572, seen('Dorney Dr', [-426.97, 538.89], [90], { ...brick('#8f5c4d', '#a79a8a', '#eeebdf'), wall2: { material: 'siding', colour: '#ddd3bb', where: 'gables' } }, {
    fit: { ...base(.35) },
    add: [panel('front', .025, 1, '#ddd3bb', 3.5), sash(.765, .9, null, 1.35, 1.45, 'left'), sash(.3, .9, null, 1.35, 1.45, 'left'),
      { ...shut(sash(.15, 1.15, null, 1.35, 1.35), '#4a4440'), panes: [2, 2] }, { ...door(.345, '#5a3b34', .5), w: .95 },
      { ...shut(sash(.62, 1.6, null, 1.35, 1.35), '#4a4440'), panes: [2, 2] }, { ...shut(sash(.85, 1.1, null, 1.35, 1.35), '#4a4440'), panes: [2, 2] },
      { ...vent(.5, 4.25, 'left', .5, .45, '#cfc5ad'), shape: 'rect' }],
  })],
  // Red-brown brick ranch under a grey hip roof: two white sashes over shrubs in the end wall, a dark-shuttered pair at the
  // near end of the front, a blue spruce across the middle (873, 874).
  [761, seen('Forest Dr', [-237.63, 875.95], [873, 874], brick('#94705f', '#85878a', '#efeee9'), {
    fit: { ...base(.2) },
    add: [sash(.379, .85, null, .75, 1.0, 'left'), sash(.711, .85, null, .75, 1.0, 'left'), { ...shut(sash(.075, 1.2, null, .6, 1.3), '#33363a'), panes: [2, 2] },
      { ...shut(sash(.26, 1.5, null, .6, 1.3), '#33363a'), panes: [2, 2] }, { ...door(.41, '#4b3a32', .4), wallAt: [-213.3, 912.9] },
      sash(.55, .9, '#33363a', .75, 1.1), overhead(.86, 4.6, 2.05, 'front', '#eeede8'), drain(.002)],
    planting: [shrub(.55, 2.4, .9, 'left', '#455a2e'), shrub(.8, 2.2, .9, 'left', '#4d6233'), bush(.1, 1.8, .9, '#455a2e'), bush(.2, 1.3, .8, '#4d6233')],
  })],
  // Steep brown-grey roof running down over a small porch: grey-green siding with one sash, a white triple window and a white
  // glazed door under the eave, white siding with a sash at the right (421).
  [778, seen('Spring Hill Rd', [-483.86, 910.2], [421], siding('#a9aea6', '#7f7a78', '#efefeb'), {
    fit: { ...base(.18) },
    add: [panel('front', .632, 1, '#ececea', 3.4), sash(.095, .8, null, .85, 1.15), { ...sash(.359, 2.3, null, .85, 1.2), panes: [3, 2] },
      { ...door(.516, '#eeeeea', .35), w: .95 }, porch(.2, .625, 1.3, 'none', 0), sash(.84, .85, null, .85, 1.25), drain(.63),
      sash(.5, .85, null, .9, 1.2, 'left'), sash(.5, .85, null, .9, 1.2, 'right')],
  })],
];

const light = [
  // ---- Fairchild, Fair, Deringer, Boyd
  // Maroon siding under a brown-grey roof, two white sashes in the gable end over a tan block basement (77, 80).
  [502, seen('Fairchild St', [-499.1, 393.68], [77, 80], { ...siding('#5f3a42', '#6b5750'), ...bare, windows: 'small' })],
  // Pale steel carport beside it.
  [150510, seen('Fairchild St', [-499.1, 393.68], [80], { wall: 'metal', wallColour: '#c5cbb8', roofColour: '#e6e6e0', trim: '#e2e3dc', roofMaterial: 'metal' })],
  // White cottage, grey gable roof.
  [95, seen('Fair St', [-334.39, -893.71], [3557, 3553], { ...siding('#ebebe6', '#9a9b9a'), ...bare })],
  // Beige siding, dark green shutters, light grey roof, red maple at the end.
  [435, seen('Deringer Dr', [-670.24, 334.87], [81, 82], { ...siding('#cfc3ae', '#8b8e8c'), ...bare, shutters: '#24493d' })],
  // White siding, two storeys at the downhill end.
  [439, seen('Boyd St', [-585.67, 343.64], [74], { ...siding('#ebebe6', '#a2a09a'), ...bare, windows: 'small' })],
  // Pale cream-green siding, white garage door with a row of lights at the left, porch beside it.
  [491, seen('Boyd St', [-585.67, 343.64], [76], { ...siding('#dde0bd', '#8d8980'), ...bare, garage: attached('left', 1, '#f1f1ec', { wide: true }), porch: 'recessed' })],
  // White vertical siding with black trim, tall grey-brown brick chimney, dark garage at the left under a lower roof.
  [457, seen('Fairchild St', [-499.1, 393.68], [78], { ...siding('#e9edef', '#9fa1a2', '#2c2d2e'), ...bare, chimney: 'brick', chimneySide: 'centre', garage: attached('left', 1, '#45474a') })],

  // ---- Dorney, Old Highway 190, Bradley, Atkins
  // Pale grey-white siding under a dark roof.
  [550, seen('Dorney Dr', [-426.97, 538.89], [92], { ...siding('#dcdfe0', '#4c4f55'), ...bare })],
  // White steel shop behind a white picket fence: white metal roof, overhead doors with small lights, two window pairs. Drawn as a house.
  [649, seen('Old Hwy 190', [-682.75, 711.34], [234], { wall: 'metal', wallColour: '#eceeec', roofColour: '#eceeee', trim: '#f2f2ee', roofMaterial: 'metal', ...bare },
    { kind: 'industrial', from: 'house', extra: { fit: { features: [overhead(.53, 1.95, 2.3, 'front', '#f1f1ec', { windows: 3 }), { ...sash(.642, 1.1, null, .95, 1.1), panes: [2, 1] },
      { ...sash(.758, 1.1, null, .95, 1.1), panes: [2, 1] }, overhead(.3, 3, 2.6, 'front', '#f1f1ec'), drain(.995)] } } })],
  // White siding, wide white garage door in the gable end beside a stone pier, light roof.
  [730, seen('Bradley Ln', [-660.31, 812.25], [995, 996], { ...siding('#ecece7', '#c4c1b8'), ...bare, garage: attached('right', 1, '#f3f3ee', { wide: true, faces: 'side' }) })],
  // Taupe siding, cream garage door with arched lights at the left, front gable with a grouped window at the right.
  [711, seen('Atkins Dr', [-495, 829.34], [638], { ...siding('#9c9083', '#a39a8e'), ...bare, garage: attached('left', 1, '#e9e5d6', { wide: true }), porch: 'recessed',
    frontGable: true, windows: 'picture' })],
  // White gable end with a vent and one sash, dark roof, metal flue.
  [685, seen('Atkins Dr', [-495, 829.34], [639], { ...siding('#ebece9', '#55585c'), ...bare, windows: 'small' })],

  // ---- Windle, Forest, Miller, Edgewood, Hillside, Northwood
  // White house with black shutters: two storeys at the right, a one-storey wing with a porch at the left (2008 photos).
  [690, seen('Windle Dr', [-243.26, 761.65], [976, 977], { ...siding('#ececea', '#6b6764'), ...bare, shutters: '#3a4048', porch: 'none' }, { parts: sections(-0.8078, 222.49, [-281.03, 791.74, 14.2, 9.2, 2.7, 4.5], [-289.45, 783.48, 9.8, 9.5, 5.3, 6.9]),
    add: [sash(.07, .9, '#3a4048', .85, 1.3), pair(.19, 1.7, .85, 1.3), sash(.4, .9, '#3a4048', .85, 1.3), door(.5, '#3a4048', .4), sash(.55, .8, '#3a4048', .85, 1.3), sash(.68, .9, '#3a4048', .85, 1.35), sash(.88, .9, '#3a4048', .85, 1.35), sash(.68, .9, '#3a4048', 3.6, 1.25), sash(.88, .9, '#3a4048', 3.6, 1.25), stack([-282.03, 791.06], 222.49, 5.3, '#d8d5cc', .7, .6)],
    outline: [[-279.07, 799.98], [-296.28, 783.53], [-289.71, 776.66], [-282.66, 783.4], [-282.94, 783.69], [-272.79, 793.4]], fit: { wallEaves: 'split' } })],
  // Tall tan-sided house under the oaks.
  [718, seen('Forest Dr', [-237.63, 875.95], [875, 876], { ...siding('#d6c69e', '#7f7567', '#e3d8b9'), ...bare })],
  // Brown brick under a hip roof (2008 photos).
  [697, seen('Windle Dr', [-243.26, 761.65], [975, 976], { ...brick('#93604f', '#6f675f'), ...bare, roof: 'hip' })],
  // Ochre siding, charcoal roof, slate trim, two single slate garage doors toward the drive, stone along the bottom.
  [765, seen('Forest Dr', [-237.63, 875.95], [874, 875], { ...siding('#c2a76f', '#4f4d4b', '#4b5458'), ...bare, wall2: { material: 'stone', colour: '#7b6f63', where: 'lower' },
    garage: attached('right', 2, '#6c757a', { faces: 'side' }), porch: 'recessed' })],
  // White siding, dark shutters, garage at the left end, block foundation.
  [75022125, seen('Hillside Dr', [-973.86, 1119.01], [799], { ...siding('#ebebe7', '#8f8f8c'), ...bare, shutters: '#33383d', garage: attached('left', 1, '#f1f1ec'), porch: 'stoop' })],
  // Beige siding, brown hip roof, red front door.
  [843, seen('Miller St', [-562.62, 1006.15], [383, 384], { ...siding('#ddd0b4', '#8f7d6b'), ...bare, door: '#a33c2e', porch: 'stoop' })],
  // White siding, blue-grey roof, porch with a white rail, white garage door with a row of lights at the right.
  [79585185, seen('Northwood Terrace', [-1191.3, 1218.69], [736], { ...siding('#ececea', '#8f949c'), ...bare, garage: attached('right', 1, '#f2f2ee', { wide: true }), porch: 'full', porchPosts: '#f2f2ee' })],
  // White siding under a terracotta roof.
  [925, seen('Edgewood Dr', [-716.31, 1195.55], [675], { ...siding('#ecece7', '#a8765a'), ...bare })],
  // White cottage with a front gable, grey-brown roof.
  [920, seen('Edgewood Dr', [-716.31, 1195.55], [672, 675], { ...siding('#ecece7', '#8f867c'), ...bare, frontGable: true })],

  // ---- Spring Hill Road
  // Small tan building with a white door.
  [760, seen('Spring Hill Rd', [-483.86, 910.2], [422], { ...siding('#d9c5a0', '#8b7f70'), garage: { type: 'none', colour: '#f0efe9' } })],
  // Grey-green steel shed with dark green trim, pale overhead door and one small window toward the road.
  [73558151, seen('Spring Hill Rd', [-483.86, 910.2], [421, 422], { wall: 'metal', wallColour: '#9aa49d', roofColour: '#58625c', trim: '#3d4642', roofMaterial: 'metal',
    garage: { type: 'none', colour: '#b4bdb2' } }, { kind: 'garage', from: 'shed', extra: { front: .716, fit: { features: [overhead(.3, 2.4, 2.05, 'front', '#b4bdb2'), { ...sash(.76, .7, null, 1, .7), panes: [2, 1] }] } } })],

  // ---- Cedar Crest, Blackhawk, Oaklawn, Meadowlane, Timberlane
  // Cream vertical siding over a dark red brick band, small window, white door.
  [97, seen('Cedar Crest Ln', [-372.46, -927.5], [1028, 3564], { ...siding('#e2dccb', '#7d766b'), ...bare, wall2: { material: 'brick', colour: '#6a3d36', where: 'lower' }, windows: 'small', door: '#f0efe9' })],
  // The Blackhawk duplexes.
  [111, seen('Blackhawk Dr', [-441.43, -795.33], [1014], blackhawk)],
  [109, seen('Blackhawk Dr', [-441.43, -795.33], [1014, 3550], blackhawk)],
  [110, seen('Blackhawk Dr', [-332.94, -833.9], [3552], blackhawk)],
  [126, seen('Blackhawk Dr', [-332.94, -833.9], [3551, 1011], blackhawk)],
  // Brown brick with an entry gable behind the oak, pale siding at the end wall, white garage at the left.
  [291, seen('Oaklawn Dr', [-546.37, -186.45], [3882], { ...brick('#8a5b47', '#a39d96'), ...bare, roof: 'hip', frontGable: true, garage: attached('left', 1, '#f0efe9', { wide: true }), porch: 'recessed' })],
  // Brick ranch with dark fascia, pale garage door at the right, recessed entry, two wide dark windows, pale chimney on the ridge.
  [319, seen('Meadowlane Cir', [-475.12, -17.49], [313, 314], { ...brick('#9c6a54', '#8c8a84', '#6d665c'), ...bare, garage: attached('right', 1, '#ddd8c9', { wide: true }), porch: 'recessed',
    frontWindows: 2, windows: 'picture', chimney: 'stone', chimneySide: 'centre' })],
  // Red brick, brown roof, two storeys, mostly behind a tree.
  [350, seen('Timberlane Dr', [-513.6, 102.85], [222], { ...brick('#a5684f', '#8f8074') })],
];

const gone = [];

export const dec21bNorthwestPass = photoPass({ name: 'Northwest homes (round four)', homes, light, gone });
