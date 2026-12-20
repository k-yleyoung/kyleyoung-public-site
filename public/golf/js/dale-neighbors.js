// Dale Drive, on the bend west of 803. Camera and ground coordinates are
// in core-map metres. View numbers refer to Chillicothe Street References.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';

const { white, cream, coal, sash, picture, door, garage, porch, lamp, drain, bed, bush, row, brick, siding } = frontage;
const pane = (u, w, y, h, face, divisions = 1) => ({
  ...picture(u, w, y, h, face), style: 'picture', panes: [divisions, 1],
});
const strip = (path, widths) => ({ material: 'concrete', path, widths });
const shrub=(x,z,width,height,colour='#4d652e')=>({kind:'yard-shrub',c:[x,z],width,height,colour});
const houses = new Map([
  // Red storm door with sidelights, white rail and shutters, four lights
  // high in the garage door. The low hip continues across the entry.
  [241, {
    anchor: [183.3,-408.8], camera: [178.08,-432.43], views: [3220,3221,3222,3223],
    style: brick('#8d5745','#4b4946','#584a40'),
    lawn: [155,-426.3,187.8,-408.1],
    fit: { blankFaces: ['left','right'], mailbox: false },
    mailbox: { x: 186.63, z: -424.55, heading: .186, brickPier: true },
    // 3222–23 show two clipped trees in small rings rather than the
    // two overlapping mature canopies from the old elevation survey.
    exclusions: [[164.5,-419.5,10.372,5,0],[167.5,-422.5,10.633,4,0]],
    trees: [
      [170.65,-417.2,2.44,.74,.73,.71,28,1.12,'#607c35'],
      [164.5,-419.5,2.67,.91,.89,.86,82,1.07,'#4f6c32'],
    ],
    add: [
      { ...garage(.124,4.87,white), windows: 4 }, lamp(.021), lamp(.227),
      { ...pane(.384,2.43,.62,1.48,'front',4), shutters: white },
      { ...door(.527,'#b7542e',.54), sidelights: true }, lamp(.474),
      porch(.455,.6,1.17,'none',0,{ railing: true, colour: white, stepRailColour: white }),
      ...[.686,.891].map(u => ({ ...pane(u,.83,.88,1.22), shutters: white })),
      { kind: 'chimney', pos: [173.81,-406.06], w: .86, d: .77, aboveRoof: 1.13,
        material: 'brick', colour: '#865039', capColour: '#aba090' },
      drain(.12,'right'), drain(.935,'right'),
      { kind: 'service-meter', face: 'right', u: .39 }, drain(.013,'left'), drain(.985),
    ],
    planting: [
      bed(.782,9.68,1.14,9,'#efb766'), bush(.634,1.01,1.41,'#5d7635'),
      ...row([.72,.816,.934],.73,.48,'#557333'),
    ],
    drive: strip([[181.6,-428.23],[181.9,-423.7],[181.24,-415.2],[180.14,-410.16]], [7,5.54,5.26,5.32]),
    entryWalk: strip([[177.66,-410.93],[170.3,-412.66],[169.74,-413.23]],[1.28,1.28,1.42]),
  }],
  // The lower garage gable returns behind the front wall. A separate
  // walk from the curb splits the deep maroon shrubs in front of the posts.
  [238, {
    anchor: [120.9,-427.2], camera: [149.24,-440.17], views: [919,3222,3224,3226,3227],
    style: brick('#995f4b','#796653',cream),
    lawn: [118,-435.8,148.9,-417.4],
    fit: { mailbox: false },
    mailbox: { x: 151.34, z: -432.66, heading: .329 },
    trees: [[134.78,-429.52,4.87,2.65,3.19,2.74,34,1.16,'#57333a']],
    add: [
      shrub(135.64,-423.63,2.51,1.45,'#472a2c'),shrub(137,-423.05,2.13,1.15,'#502633'),
      shrub(134.12,-429.34,1.54,.95),shrub(136.42,-428.12,2.01,1.04),shrub(124.43,-428.76,2.48,1.22,'#533733'),
      garage(.123,4.94,'#e7e2d6'), lamp(.016), lamp(.232), door(.36,cream,.95,'left'),
      pane(.375,1.27,.57,1.58,'front',2), pane(.504,2.3,.54,1.61,'front',3),
      door(.662,'#513729',.45), lamp(.619), pane(.772,1.54,.56,1.59,'front',2),
      pane(.924,1.33,.58,1.57,'front',2),
      porch(.312,.962,1.85,'flat',6,{ stepAt: .538, eaveDrop: .29, postTrim: false, postWidth: .19,
        postBase: { material: 'brick', width: .44, height: .6, colour: '#8c5241' } }),
      pane(.246,1.57,.89,1.21,'right',2), pane(.546,1.01,.91,1.19,'right',2),
      drain(.017,'right'), drain(.985,'left'),
    ],
    planting: [
      ...row([.353,.458,.803,.903],2.42,1.56,'#57323b',2.78),
      ...row([.537,.742,.968],1.51,1.08,'#465929',2.67),
      bed(.481,5.31,1.66,7,'#c9717e',6.38),
      bush(.439,1.42,1.17,'#45602d',6.78), bush(.567,1.54,1.15,'#52612f',6.27),
    ],
    drive: strip([[146.62,-437.04],[145.95,-433.56],[143.84,-423.83],[141.92,-417.95]],[6.73,5.52,5.16,5.11]),
    entryWalk: strip([[136.05,-440.52],[132.38,-431.75],[129.95,-426.41]],[1.13,1.09,1.13]),
  }],
  // Two independent charcoal bays beneath a single brick peak, a low
  // eave behind the emerald hedge and a walk across from the parking pad.
  [234, {
    anchor: [86.7,-428.4], camera: [94.97,-465.1], views: [920,3224,3226,3227],
    style: brick('#a17452','#454244',cream),
    // The extracted 4.6 m eave is a roof return. In 3227 the gutter
    // sits just above the door and both pairs of shuttered windows.
    mainRoof: { eave: 3.37 },
    lawn: [80,-449.7,111,-436],
    trees: [[98.64,-445.93,4.84,2.19,2.72,2.24,41,1.31,'#5d7136']],
    add: [
      shrub(93.69,-443.36,1.67,.84,'#44592a'),shrub(95.2,-442.62,1.79,.91,'#485f2c'),
      shrub(96.83,-441.68,1.67,.81,'#46552d'),shrub(86.25,-446.68,1.71,1.02,'#4e6532'),
      garage(.103,2.55,'#2f3435'), garage(.222,2.55,'#2f3435'), lamp(.163), lamp(.286),
      sash(.344,.78,coal,.84,1.26), sash(.482,2.16,coal,.68,1.42),
      door(.605,'#342f2c',.14), lamp(.651),
      porch(.558,.653,1.2,'none',0,{ stepRailColour: coal, treadWidth: 1.78 }),
      sash(.813,2.17,coal,.68,1.42), drain(.018), drain(.982),
    ],
    planting: [
      bed(.428,6.3,1.56,7,'#c85640',1.15), bush(.322,1.57,1.47,'#773e39'),
      ...row([.374,.44,.503,.709,.853,.934],1.81,1.03,'#526325',1.27),
      bush(.777,1.64,.88,'#46572a',1.32), bush(.681,1.4,1.91,'#784234',1.9),
    ],
    drive: strip([[110.05,-452.6],[106.8,-447.85],[103.72,-442.9],[101.37,-438.45]],[6.5,5.8,5.6,6.2]),
    entryWalk: strip([[99.56,-442.37],[92.68,-445.96],[91.57,-445.24]],[1.38,1.21,1.49]),
  }],
  // Vertical cedar all the way to the rake. A shallow shed dormer cuts
  // into the long brown roof above the recessed entrance.
  [221, {
    anchor: [138.4,-478.9], camera: [130.27,-446.94], views: [918,920,921,3225,3230],
    lawn: [115,-471.6,140.5,-457.6],
    trees: [[116.7,-464.6,6.41,3.1,3.02,2.79,72,1.57,'#56383c']],
    style: { wall: 'wood', wallColour: '#b17c59', roofColour: '#886b53', trim: '#805337' },
    add: [
      ...[.101,.255,.348,.751,.908].map(u => pane(u,.81,.65,1.37)),
      door(.548,'#67432c',.74), lamp(.499),
      porch(.461,.647,1.63,'flat',2,{ colour: '#936340', postTrim: false, postWidth: .14 }),
      { kind: 'dormer', face: 'front', u: .537, w: 4.25, style: 'shed', setback: 1.66,
        wallHeight: .84, windowWidth: 3.65, windowHeight: .55, windowPanes: [4,1], colour: '#503e33' },
      garage(.49,4.63,'#926d55','right'), lamp(.307,'right'),
      ...[.315,.463,.613].map(u => pane(u,.86,.59,1.48,'left')),
      porch(.208,.724,.87,'shed',0,{ face: 'left', roofOnly: true, colour: '#775137', eaveDrop: .36 }),
      { kind: 'gable-vent', shape: 'rect', face: 'left', u: .44, y: 4.14, w: .59, h: .32 },
      drain(.014), drain(.978),
      // 0918 looks along the low pickets at the outside of the bend.
      // Leave the gap to the tower lift and car exit open.
      ...[[[144.35,-462.95],[148.72,-450.46]],[[148.72,-450.46],[159.2,-447.74]],
        [[173.63,-444.42],[179.6,-443.24]]].map(path=>({
          kind:'board-fence', finish:'picket', colour:'#817765', height:1.02, path,
        })),
    ],
    planting: [
      bed(.307,5.4,1.22,7,'#dc9a51',1), ...row([.138,.228,.368,.439],1.32,.69,'#566b36'),
      bush(.681,1.38,.99,'#43522d',2.84), ...row([.749,.923],1.33,1.47,'#3c5627'),
      ...row([.275,.41,.549,.68],1.92,.86,'#425b31').map(f => ({ ...f, face: 'left' })),
    ],
    drive: strip([[141.3,-444.65],[139,-453.5],[140.35,-463.5],[141.25,-469.78],[136.95,-470.87]],[5.15,3.75,3.6,3.7,4.85]),
  }],
  // Faces the parallel street. Dale sees the south gable and the glass
  // wall of the west cross-gable. Keep the original northern access.
  [213, {
    anchor: [102.4,-482.6], camera: [94.97,-465.1], views: [921,3225,3228,3230],
    style: siding('#929d94','#49464a',white),
    // Bring the south gable flush with the surveyed wall; the raw
    // roof run projects through the high window by five centimetres.
    mainRoof: { w: 25.08 },
    lawn: [87.8,-484.7,115,-472.7],
    drive: strip([[90.65,-522.55],[92.05,-517.2],[95.31,-513],[95.42,-508.13]],[10.2,10.1,10.6,11]),
    add: [
      garage(.447,5.32,white), door(.724,'#554b3b'), lamp(.783), sash(.896,1.41),
      ...[.102,.393].map(u => pane(u,.82,.64,1.72,'back')),
      { ...pane(.526,1.86,4.14,1.31,'back',2), gable: true },
      { kind: 'service-meter', face: 'back', u: .235 },
      ...[.206,.812].flatMap(u => [
        { ...door(u,'#453f3a',.13,'right'), double: true, w: 1.85 },
        lamp(u-.061,'right'), lamp(u+.061,'right'),
        porch(u-.122,u+.122,1.85,'shed',2,{ face: 'right', colour: white, postTrim: false }),
      ]),
      ...[.372,.464,.556,.648].map(u => pane(u,2.13,.5,1.95,'right')),
      ...[.479,.563].map(u => ({ ...pane(u,1.95,3.61,1.4,'right'), gable: true })),
      { ...pane(.529,1.96,5.22,.96,'right',2), gable: true },
      { kind: 'board-fence', colour: '#78513d', height: 1.76, path: [[102.49,-483.7],[102.69,-475.68]] },
      { kind: 'board-fence', colour: '#78513d', height: 1.76, path: [[102.69,-475.68],[115.49,-474.34]] },
      drain(.99,'right'), drain(.982,'back'),
    ],
    planting: [
      ...row([.29,.469,.671,.872],1.22,.99,'#4c612a').map(f => ({ ...f, face: 'back' })),
      { ...bed(.634,8.33,.83,10,'#e8cc57',.94), face: 'back' },
    ],
  }],
]);

export function fitDaleNeighbors(course) {
  if (!course?.buildings) return;
  const lawns = [], props = [], exclusions = [], trees = [], profiles = [];
  course.buildings = course.buildings.map(b => {
    const spec = houses.get(b.id);
    if (!spec || b.kind !== 'house' || !b.roofParts?.length || b.fit?.streetReference ||
        b.poly?.[0]?.[0] !== spec.anchor[0] || b.poly[0][1] !== spec.anchor[1]) return b;
    const fitted = applyStreetFit(b, {
      ...spec, keep: () => false,
      fit: spec.mainRoof ? { parts: [{ ...b.roofParts[0], ...spec.mainRoof }, ...b.roofParts.slice(1)] } : spec.fit,
      streetReference: { street: 'Dale Drive', camera: spec.camera, views: spec.views },
    });
    if (fitted === b) return b;
    // Replace coarse pavement bleed on the grass between the traced
    // approaches. Both the walk and drive are rendered above the turf.
    lawns.push({ bounds: spec.lawn, spacing: 1.26 });
    if (spec.mailbox) props.push({
      type: 'mailbox', source: 'dale-neighbors', views: spec.views, ...spec.mailbox,
    });
    if (spec.exclusions) exclusions.push(...spec.exclusions);
    for (const profile of spec.trees ?? []) {
      trees.push([...profile.slice(0,4),0]);
      profiles.push(profile);
    }
    return spec.drive ? { ...fitted, driveway: spec.drive } : fitted;
  });
  if (lawns.length) course.mownLawns = [...(course.mownLawns ?? []), ...lawns];
  if (props.length) course.surveyedStreetProps = [...(course.surveyedStreetProps ?? []), ...props];
  if (exclusions.length) course.photoTreeExclusions = [...(course.photoTreeExclusions ?? []), ...exclusions];
  if (trees.length) {
    course.photoTrees = [...(course.photoTrees ?? []), ...trees];
    course.treeCrownProfiles = [...(course.treeCrownProfiles ?? []), ...profiles];
  }
}
