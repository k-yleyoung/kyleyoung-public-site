// Round four: center buildings matched to the street photos, one by one.
// Kennedy south to Clay, between Vine and Montgomery. Photo numbers are in the comments; u runs from the viewer's
// left while facing each wall. A row's extra.front turns a building toward the street its photos show it facing.
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, stack, wainscot, sash, door, lamp, drain,
  porch, bush, frame, at, boards, pair, glass } from './photo-kit.js';
import { sections } from './photo-kit.js';

const seen = (street, camera, views, style, rest) => ({ street, camera, views, style, ...rest });
const plain = { garage: { type: 'none' }, shutters: null, chimney: 'none' };
const single = { type: 'attached', doors: 1, wide: false };
const NORTH = 0, SOUTH = Math.PI, WEST = -Math.PI / 2;

const W = '#eeeeea', RIGHT = 'right', LEFT = 'left', BACK = 'back';
const on = (parts, height = .3, colour = '#a09c93', material = 'concrete') => ({ ...base(height, colour, material), outlineWalls: false, parts });
const lean = (part, low, high) => ({ ...part, type: 'shed', eave: Math.min(low, high), ridge: Math.max(low, high), eaves: [low, high], continuous: true });
const steps = (u0, u1, depth = 1.2, options) => porch(u0, u1, depth, 'none', 0, options);
// frame() for one house, with the half sizes of its measured outline. Its sections keep their
// compass heading and span the outline's own joints; whole() keeps one that crosses a notch in the outline.
function plan(cx, cz, F, datum, hu, hv) {
  const section = frame(cx, cz, F, datum);
  return Object.assign((...a) => ({ ...section(...a), heading: 'compass', continuous: true }), { cx, cz, F, hu, hv, at: at(cx, cz, F) });
}
// u in the rows below is measured along the outline's own box. A house drawn from smaller roof sections (or with an
// annex) measures u along those walls, so full() rescales the features once.
const whole = section => ({ ...section, annex: true });
function full(house, street, camera, views, style, fit, add, rest) {
  const walls = (fit.parts ?? []).filter(p => !p.open && (p.annex || fit.outlineWalls === false));
  // man() is a solid door; applyStreetFit would glaze it.
  const amend = f => f.kind === 'door' && f.glazedPanel === null ? { glazedPanel: null } : null;
  if (!walls.length) return { street, camera, views, style, fit, add, amend, ...rest };
  const { cx, cz, F, hu, hv } = house, whole = fit.outlineWalls === false ? [] : [[-hu, hu, -hv, hv]];
  const boxes = [...whole, ...walls.map(p => {
    const x = p.c[0] - cx, z = p.c[1] - cz, u = -x * Math.cos(F) - z * Math.sin(F), v = x * Math.sin(F) - z * Math.cos(F);
    const fence = (t, half) => p.annex ? t : Math.max(-half, Math.min(half, t));
    return [fence(u - p.d / 2, hu), fence(u + p.d / 2, hu), fence(v - p.w / 2, hv), fence(v + p.w / 2, hv)];
  })];
  const low = i => Math.min(...boxes.map(q => q[i])), high = i => Math.max(...boxes.map(q => q[i]));
  const [u0, u1, v0, v1] = [low(0), high(1), low(2), high(3)];
  const scale = { front: t => (2 * hu * t - hu - u0) / (u1 - u0), back: t => (u1 - hu + 2 * hu * t) / (u1 - u0),
    left: t => (2 * hv * t - hv - v0) / (v1 - v0), right: t => (v1 - hv + 2 * hv * t) / (v1 - v0) };
  const moved = f => ({ ...f, ...Object.fromEntries(['u', 'u0', 'u1'].filter(k => Number.isFinite(f[k]))
    .map(k => [k, +Math.max(0, Math.min(1, scale[f.face ?? 'front'](f[k]))).toFixed(4)])) });
  return { street, camera, views, style, fit: { ...fit, ...(fit.signAt ? { signAt: moved(fit.signAt) } : {}) }, add: add.map(moved), amend, ...rest };
}

const kennedy = plan(830.87, 1204.42, -1.5821, 244.319, 7.38, 5.68);
const trentonGarage = plan(485.94, 1282.08, 1.5922, 241.692, 3.09, 3.33);
const eastonGarage = plan(629.26, 1293.11, -1.5209, 239.387, 4.23, 2.69);
const mapleRanch = plan(725.87, 1275.75, -1.3839, 240.594, 5.62, 6.75);
const trentonShed = plan(521.58, 1301.93, -1.5435, 240.87, 5.38, 3.51);
const broadwayShed = plan(885.25, 1293.13, 1.5959, 245.042, 4.75, 3.91);
const polkCorner = plan(487.71, 1322.22, 1.5126, 241.115, 7.96, 4.78);
const polkDuplex = plan(528.55, 1318.91, 3.1331, 240.747, 9.07, 6.03);
const polkTaupe = plan(732.75, 1355.89, -.092, 241.253, 2.4, 3.53);
const clinefelterGarage = plan(659.90, 1382.09, .0535, 239.501, 3.50, 2.63);
const mechanicTan = plan(483.19, 1425.53, 1.5856, 238.821, 3.06, 8.10);
const mechanicCream = plan(526.72, 1436.67, -3.1078, 238.22, 5.09, 6.37);
const mapleGarage = plan(733.55, 1395.98, -1.3744, 240.778, 3.00, 4.50);
const woodwardGarage = plan(877.44, 1455.36, -1.5764, 242.928, 3.09, 5.00);
const bridgeShed = plan(978.02, 1473.28, -.0862, 241.089, 4.51, 3.72);
const bridgeHouse = plan(1006.69, 1417.28, -3.1151, 242.132, 4.94, 5.83);
const calhounRanch = plan(466.84, 1528.39, 3.0619, 236.838, 7.16, 7.20);
const eastonYellow = plan(617.10, 1572.01, -1.5398, 235.199, 8.80, 5.73);
const calhounGrey = plan(754.73, 1569.12, 1.5521, 240.448, 6.17, 4.22);
const eastonGreige = plan(578.70, 1618.79, 1.5924, 234.992, 6.06, 4.60);
const websterPeeling = plan(653.20, 1663.18, -.0067, 237.095, 4.02, 6.13);
const websterRanch = plan(712.90, 1663.45, -.0151, 237.803, 6.77, 9.90);
const calhounCar = plan(878.78, 1576.36, .0216, 240.053, 2.41, 4.08);
const queenAnne = plan(634.85, 1712.69, 3.1316, 235.202, 5.07, 8.47);
const jacksonBrown = plan(791.11, 1714.61, -1.5187, 237.121, 8.63, 3.75);
const woodwardRanch = plan(830.63, 1716.51, 1.5509, 237.882, 10.64, 4.59);
const jacksonBlueTrim = plan(629.51, 1764.37, .0265, 233.776, 4.17, 7.10);
const jacksonStack = plan(658.14, 1770.46, -.0156, 234.537, 6.17, 11.51);
const jacksonDeck = plan(782.60, 1766.56, -.0071, 235.859, 6.13, 6.99);
const jacksonGarage = plan(793.62, 1777.57, -.007, 235.683, 5.98, 4.35);
const kennedyRanch = plan(462.22, 1257.99, -1.571, 242.86, 11.21, 11.26);
const eastonGable = plan(618.50, 1483.62, -1.5848, 236.545, 4.05, 8.52);
const calhounVictorian = plan(810.51, 1568.55, -.0255, 241.031, 3.97, 8.01);
const calhounOldGarage = plan(969.60, 1507.28, -3.1172, 239.989, 3.33, 2.52);
const calhounShop = plan(995.90, 1508.93, -3.1355, 239.795, 11.00, 12.44);
const websterDormer = plan(731.42, 1620.07, 3.1202, 238.999, 5.12, 6.00);
const woodwardHip = plan(860.77, 1616.96, -1.5501, 239.837, 8.35, 5.40);
const jacksonShed = plan(991.03, 1594.80, 1.5898, 237.239, 3.09, 5.05);
const storage = plan(987.54, 1691.38, 3.1311, 235.097, 2.70, 32.71);
const jacksonBarn = plan(1083.88, 1696.60, -3.1293, 237.921, 14.06, 4.25);
const websterTaupe = plan(505.34, 1617.32, -3.1113, 235.337, 6.32, 7.48);
const jacksonCottage = plan(532.07, 1708.04, -3.1164, 235.291, 4.83, 8.83);
const mapleIvy = plan(707.80, 1361.53, -1.5408, 240.654, 7.25, 4.48);
// Half sizes below follow the outline box, or the photographed walls where a row brings its own outline.
const outline = (house, ...points) => ({ outline: points.map(([u, v]) => house.at(u, v)) });
const vineOffice = plan(452.31, 1713, -2.5247, 236.15, 7.65, 7.45);
const websterCoach = plan(490.59, 1599.97, 3.141, 235.849, 5.45, 3.15);
const jacksonRedHip = plan(506.55, 1786.36, -1.5708, 233.949, 3.8, 3.4);
const jacksonTanGarage = plan(538.34, 1786.66, .001, 233.335, 2.75, 3.75);
const mechanicWhiteGarage = plan(550.15, 1505.67, 3.138, 237.214, 4.6, 3.45);
const polkFlats = plan(450.52, 1320.88, Math.PI, 240.97, 6.9, 10.05);
const trentonNavy = plan(518.48, 1384.69, 0, 238.81, 2.2, 3.45);
const eastonGreenRoof = plan(615.58, 1667.16, 4.704, 234.856, 10.03, 4.65);
const eastonTall = plan(616.59, 1520.36, 4.706, 236.11, 7.2, 4.6);
const mechanicCreamGarage = plan(631.78, 1489.19, 1.5708, 236.657, 3.7, 4.3);
const websterCream = plan(669.52, 1662.65, 6.277, 237.041, 5.93, 6.19);
const jacksonBigHip = plan(673, 1764.28, 0, 234.703, 4.5, 8.29);
const jacksonSteel = plan(698.67, 1695.18, 3.142, 236.69, 4.25, 3.75);
const jacksonPaleGarage = plan(694.56, 1774.76, 0, 234.864, 2.43, 4.2);
const calhounSliding = plan(711.05, 1494.71, Math.PI, 240.034, 2.97, 3.85);
const jeffersonBlueGrey = plan(738.17, 1600.51, 1.59, 239.194, 3.55, 3.8);
const jeffersonHip = plan(749.65, 1599, 1.5708, 239.5, 3, 3.65);
const jacksonSage = plan(747.19, 1690.09, 1.561, 236.143, 4.6, 3.05);
const mapleCarport = plan(708.74, 1402.16, 4.699, 239.706, 3.24, 5.05);
const jacksonIron = plan(758.06, 1768.53, 0, 234.986, 5.56, 8.82);
const jeffersonRibbed = plan(788.85, 1599.17, 4.732, 239.461, 3.45, 5.65);
const calhounBoards = plan(806.97, 1491.7, 4.743, 242.259, 6.2, 3.3);
const woodwardShutters = plan(830.69, 1690.02, 1.575, 237.926, 10.7, 4.5);
const woodwardDarkHip = plan(834.96, 1597.98, 1.569, 239.708, 3.1, 4.85);
const kennedyGarage = plan(821.79, 1266.65, 0, 243.887, 2.55, 3.7);
const broadwayWhite = plan(867.67, 1293.49, 3.116, 244.674, 2.45, 3.85);
const broadwayDark = plan(904.08, 1367.99, 1.55, 243.988, 2.45, 3.2);
const polkPanels = plan(976.69, 1303.36, Math.PI, 242.883, 4.85, 6.75);
const paulBays = plan(1175, 1790.46, 1.563, 239.251, 10.25, 3);
const montgomeryTwin = plan(1187.35, 1553.68, 1.584, 240.254, 7.8, 4.55);

const homes = [
  // ---- Trenton, Kennedy, Maple, Polk
  // Old white lap farmhouse in dark brown trim: two-storey south block with cross gables, low wing under a brown roof (2587, 2582).
  [186054660, full(kennedy, 'John F Kennedy Ave', [815.94, 1226.62], [2587, 2582], { ...siding('#e8e8e2', '#4f5a54', '#54433a'), form: 'two-storey', storeys: 2 },
    on([kennedy(1.5, 7.36, -5.68, 4.7, 5.2, 7.7, 'gable', 'v'), kennedy(3.4, 7.3, -1.8, 1.7, 5.2, 7.6, 'gable', 'u'),
      kennedy(-7.36, 1.5, -3.37, 3.6, 2.5, 4.3, 'gable', 'u', { roofColour: '#8a6a55' })], .4),
    [sash(.8, .8, null, 3.7, 1.15), man(.79, 'front', '#4a3a34'), sash(.55, .8, null, 1.0, 1.15),
      sash(.32, 1.6, null, .87, 1.5, RIGHT), sash(.27, .75, null, 3.5, 1.4, RIGHT), sash(.47, .5, null, 4.2, .75, RIGHT),
      porch(.5, .84, 1.6, 'shed', 2, { face: RIGHT, colour: '#54433a', roofColour: '#4f5a54', railing: true, roofRise: .4 }), man(.62, RIGHT, '#54433a')])],
  // White vinyl garage end-on to Trenton with a black backboard over its wide door (0381).
  [581152299, full(trentonGarage, 'Trenton Street', [498.44, 1280.45], [381], siding('#efede4', '#9b9b97'),
    { ...base(.1), parts: [trentonGarage(-3.09, 3.09, -3.33, 3.33, 2.4, 3.75, 'gable', 'v')] },
    [overhead(.515, 2.85, 2.08, 'front', '#efefec'), vent(.52, 3.0, 'front', .42, .36),
      { kind: 'cladding', face: 'front', u0: .42, u1: .6, y0: 2.2, y1: 2.4, colour: '#34373a', material: 'metal' }, drain(.03), drain(.97)])],
  // Pale yellow vinyl garage under a brown gable, shorter than its outline (2421).
  [656367297, full(eastonGarage, 'Easton Street', [594.97, 1279.66], [2421, 254], siding('#efe9c9', '#7d6455'),
    { ...on([eastonGarage(-4.18, .85, -2.69, 2.69, 2.2, 3.75, 'gable', 'v')], .1), blankFaces: ['front', LEFT] }, [vent(.3, 1.75, 'front', .5, .36, '#d9cfae')])],
  // Long white corrugated shed between false end walls, its low side to Trenton; mapped as a house (2628, 2629).
  [432037148, full(trentonShed, 'Trenton Street', [497.74, 1311.26], [2628, 2629], steelRoof({ wall: 'metal', wallColour: '#eceeec', roofColour: '#d8d5cf', trim: '#d9dbd8' }),
    { ...on([lean(trentonShed(-5.2, 5.0, -3.51, 3.51, 2.05, 2.9, 'shed', 'u'), 2.9, 2.05), trentonShed(4.3, 5.38, -3.51, 3.51, 2.5, 2.5, 'flat'),
      trentonShed(-5.38, -4.3, -3.51, 1.2, 2.5, 2.5, 'flat')], .1), blankFaces: ['front', RIGHT] },
    [wainscot(RIGHT, 0, 1, 2.7, '#eeeeea', 'siding')], { kind: 'shed', from: 'house' })],
  // Grey vinyl ranch: the gable end toward Maple with a corner porch and picture window, garage door in the north wing (2607, 2602).
  [821104371, full(mapleRanch, 'Maple Street', [700.87, 1312.58], [2607, 2602], { ...siding('#b4b8ba', '#4d4f53'), form: 'ranch' },
    on([mapleRanch(-5.2, 5.62, -4.6, 6.0, 2.6, 5.0, 'gable', 'v'), mapleRanch(-5.62, .2, -3.9, 5.6, 2.6, 4.9, 'gable', 'u')], .35, '#8f8f8b'),
    [overhead(.185, 2.4, 2.1, 'front', W), sash(.4, .6, null, 1.35, 1.05), door(.56, W, .5), grid(sash(.84, 1.9, null, 1.2, 1.4), [3, 1]),
      vent(.51, 3.9, 'front', .5, .5), steps(.36, .66), sash(.645, .9, null, 1.1, 1.4, LEFT), vent(.64, 3.8, LEFT),
      grid(sash(.27, 1.3, null, 1.25, 1.3, RIGHT), [2, 1]), sash(.51, .6, null, 2.1, .36, RIGHT), sash(.7, .75, null, 1.25, 1.3, RIGHT), drain(.96)])],
  // Weathered board shed under brown shingles, a pale door and white-framed sash toward the lawn; mapped as a house (2569, 2571).
  [580910100, full(broadwayShed, 'Broadway Street', [923.35, 1310.83], [2569, 2571], { wall: 'wood', wallColour: '#8e8674', roofColour: '#7a6254', trim: '#b9b3a2' },
    { ...base(.1), parts: [broadwayShed(-4.75, 4.75, -3.91, 3.91, 2.4, 3.8, 'gable', 'u')] },
    [man(.09, 'front', '#ccd0b8'), { ...sash(.507, .95, null, 1.0, .9), frame: W }, { ...sash(.29, .75, null, 1.05, .95, LEFT), frame: '#77828a' },
      { ...sash(.62, .75, null, 1.05, .95, LEFT), frame: '#77828a' }], { kind: 'shed', from: 'house' })],
  // Pale Victorian cottage half lost in trumpet vine: steep north gable, tall sash under a coloured transom (2466, 2468).
  [822557099, full(mapleIvy, 'Maple Street', [697.14, 1350.12], [2466, 2468], { ...siding('#d5dadd', '#4b4a4a'), form: 'one-and-half' },
    on([mapleIvy(-7.25, 7.25, -2.75, 1.4, 3.1, 5.6, 'gable', 'u'), lean(mapleIvy(-5.6, 7.25, 1.4, 4.36, 2.5, 3.1, 'shed', 'u'), 3.1, 2.5),
      lean(mapleIvy(-3.28, 7.25, -4.45, -2.75, 2.5, 3.1, 'shed', 'u'), 2.5, 3.1)], .35),
    [grid(sash(.42, 1.1, null, .4, 1.85, LEFT), [2, 1]), { ...sash(.42, 1.1, null, 2.32, .42, LEFT), style: 'picture', frame: '#8a3b3f' }, vent(.42, 4.1, LEFT, .45, .6)],
    { planting: [bush(.17, 3.2, 2.5, '#48682f'), bush(.36, 3.0, 2.3, '#48682f'), bush(.55, 2.6, 2.0, '#4d6c35')] })],
  // Taupe one-and-a-half storey house with a brick chimney and a white metal awning at the door. The map had only a small garage here;
  // the house stands two metres south of that outline and reaches three metres further west (2470, 2473).
  [835286048, full(polkTaupe, 'Polk Street', [712.88, 1339.66], [2470, 2473], { ...siding('#a89f93', '#55534f'), form: 'one-and-half' },
    on([whole(polkTaupe(-3.15, 5.6, -6.6, 1.44, 3.0, 5.8, 'gable', 'u'))], .4),
    [sash(.29, .75, null, .75, 1.5), man(.76, 'front', '#6b4a3a'), sash(1.23, .85, null, .75, 1.75), porch(.4, 1.08, 1.6, 'shed', 1, { colour: '#cdbb8e', roofColour: '#e9ebea' }),
      sash(.5, .8, null, .75, 1.5, LEFT), sash(.2, .8, null, .75, 1.5, LEFT), sash(.5, .8, null, .75, 1.5, RIGHT), stack(polkTaupe.at(1.0, -2.3), 241.253, 6.7, '#8d6a5a')], { kind: 'house', from: 'garage' })],
  // Cream house on the Polk corner: red-brown roofs, a tall gable with paired sash, wooden-posted porch along Polk (2624, 2627).
  [569731066, full(polkCorner, 'Trenton Street', [497.43, 1340.79], [2624, 2627], { ...siding('#dccfb4', '#8f5a4a'), form: 'one-and-half' },
    on([polkCorner(-5.2, -.9, -4.78, 1.7, 3.6, 5.7, 'gable', 'v'), polkCorner(-.9, 7.2, -4.78, 3.7, 2.6, 5.4, 'hip', 'u'),
      polkCorner(3.6, 7.2, -4.2, .4, 2.6, 4.7, 'gable', 'u')], .45, '#a3826c', 'brick'),
    [sash(.25, .7, null, .8, 1.7), sash(.36, .7, null, .8, 1.7), vent(.305, 4.4), sash(.55, .7, null, .9, 1.15), sash(.75, .65, null, 1.25, .95),
      porch(.0, .64, 2.3, 'shed', 4, { face: LEFT, colour: '#8d7257', roofColour: '#8f5a4a', skirt: 'lattice', deckColour: '#9b968c' }),
      sash(.13, .7, null, .7, 1.6, LEFT), man(.33, LEFT, '#4b4440'), sash(.5, .7, null, .7, 1.6, LEFT), sash(.79, .75, null, .85, 1.1, LEFT),
      man(.82, RIGHT, W), vent(.7, 3.4, RIGHT), stack(polkCorner.at(2.2, -1.2), 241.115, 6.2, '#4d4946')])],
  // Grey-beige ranch behind clipped yews: garage gable to the street with a row of door lights, brick beside it, a broad brick chimney (2632, 0381).
  [719881788, full(kennedyRanch, 'John F Kennedy Ave', [499.8, 1227.25], [2632, 381], { ...siding('#c9c6bb', '#a3a09b'), form: 'ranch' },
    on([kennedyRanch(-11.2, -3.65, -11.26, -1.5, 2.5, 4.2, 'gable', 'v'), whole(kennedyRanch(-9.15, 11.2, -8.1, 7.57, 2.7, 5.3, 'gable', 'u'))], .25),
    [overhead(.8, 4.6, 2.1, BACK, '#cfcdc4', { panels: [6, 4], windows: 6 }), wainscot(BACK, .925, 1, 2.45, '#8a4f42'),
      wainscot(LEFT, .0, .42, 2.45, '#8a4f42'), sash(.62, 1.0, null, .95, 1.3, LEFT), sash(.8, 1.0, null, .95, 1.3, LEFT), sash(.45, 1.2, null, .95, 1.3, BACK), sash(.25, 1.0, null, .95, 1.3, BACK),
      stack(kennedyRanch.at(-5.2, -.4), 242.86, 6.4, '#8a4f42', 1.6, .8)])],
  // Tan vinyl duplex ranch: grey hips, triple windows, a white door in each arm of the L (2622, 2628).
  [342140856, full(polkDuplex, 'Polk Street', [505.77, 1342.09], [2622, 2628], { ...siding('#b5a68c', '#77777a'), form: 'ranch' },
    { ...base(.35, '#8c8475') },
    [grid(sash(.21, 2.5, null, .75, 1.4), [3, 1]), door(.375, W, .45), sash(.5, .8, null, .95, 1.1), man(.79, LEFT, W), lamp(.42),
      grid(sash(.67, 2.3, null, .75, 1.4), [3, 1]), sash(.88, .8, null, .95, 1.1), sash(.3, .8, null, 1.05, 1.15, LEFT), sash(.6, .8, null, 1.05, 1.15, LEFT),
      steps(.34, .42, .9)], { planting: [bush(.3, 1.6, .7), bush(.47, 1.6, .7), bush(.68, 2.2, .6), bush(.9, 1.6, .6)] })],

  // ---- Clinefelter, Mechanic, Maple, Woodward, Bridge
  // White steel garage in dark green trim, brown shingles, the overhead door in its west end (0708, 0705).
  [382699891, full(clinefelterGarage, 'Clinefelter Lane', [645.04, 1401.66], [708, 705], { wall: 'metal', wallColour: '#dfe2dd', roofColour: '#8d7458', trim: '#2f4238' },
    { ...base(.1), parts: [clinefelterGarage(-3.5, 3.5, -2.63, 2.63, 2.25, 3.15, 'gable', 'u')], blankFaces: ['front', LEFT] },
    [overhead(.56, 2.75, 2.0, RIGHT, '#f3f4f2'), sash(.39, .65, null, 1.25, .75, BACK), man(.82, BACK, '#c9d6dc'),
      { kind: 'cladding', face: BACK, u0: .55, u1: .62, y0: 1.4, y1: 1.85, colour: '#cfc4a4', material: 'metal' }])],
  // Long tan board house under a tan ribbed steel roof, dark brown gable end with a white door (4423, 4422, July 2023).
  [891088169, full(mechanicTan, 'Mechanic Street', [501.03, 1458.82], [4423, 4422],
    steelRoof({ wall: 'wood', wallColour: '#c6ae84', wall2: { material: 'wood', colour: '#6b4d40', where: 'gables' }, roofColour: '#c8b498', trim: '#e6e1d2', form: 'ranch' }),
    { ...base(.25), parts: [mechanicTan(-3.05, 3.05, -8.1, 8.1, 2.65, 4.4, 'gable', 'v')] },
    [wainscot('front', 0, 1, 2.62, '#6b4d40', 'wood'), man(.74, 'front', W), sash(.36, .75, null, 1.2, 1.1),
      sash(.48, .85, null, 1.5, .85, LEFT), sash(.76, .75, null, 1.5, .85, LEFT), sash(.92, .75, null, 1.5, .85, LEFT)])],
  // Cream one-and-a-half storey L under dark shingles, red-brown shutters, hipped corner porch on white posts (4420, July 2023).
  [974402563, full(mechanicCream, 'Mechanic Street', [501.03, 1458.82], [4420], { ...siding('#e6e3d0', '#4a4a4c'), form: 'one-and-half' },
    on([mechanicCream(-3.2, 2.7, -3.18, 6.36, 3.6, 5.9, 'gable', 'v'), mechanicCream(-4.98, 2.7, -3.2, 2.2, 3.6, 5.8, 'gable', 'u'),
      mechanicCream(2.7, 5.09, -3.18, 6.0, 2.6, 2.6, 'flat', 'v'), mechanicCream(-4.98, 1.91, -6.37, -3.18, 2.6, 3.5, 'hip', 'u')], .35),
    [sash(.3, .8, '#8d3a30', .8, 1.3), gableLight(.47, .9, 3.4, 1.15), man(.84, LEFT, '#7d2f26'), porch(.68, .99, 1.75, 'shed', 3, { face: LEFT, colour: W, roofColour: '#4a4a4c', postWidth: .18, roofRise: .5 }), vent(.45, 4.6, LEFT),
      stack(mechanicCream.at(-2.4, -.4), 238.22, 6.7, '#4c4a48', .24, .24, 'metal')])],
  // Tan steel garage with brown edges, two white overhead doors side by side (2461, 2457).
  [617431123, full(mapleGarage, 'Maple Street', [697.31, 1383.93], [2461, 2457], steelRoof({ wall: 'metal', wallColour: '#cfc5ab', roofColour: '#c3c6c6', trim: '#5a4b40' }),
    { ...base(.08), parts: [mapleGarage(-3, 3, -4.5, 4.5, 3.05, 3.85, 'gable', 'u')] },
    [overhead(.245, 2.65, 2.3, 'front', '#eef0f2'), overhead(.755, 2.55, 2.3, 'front', '#eef0f2')])],
  // Tan panel-steel garage with white corners and a wide white roll-up door; mapped as a house (2520, July 2023).
  [1018580715, full(woodwardGarage, 'Woodward Street', [845.97, 1453.35], [2520], steelRoof({ wall: 'metal', wallColour: '#cbbf9f', roofColour: '#dfe0dc', trim: '#f0f0ec' }),
    { ...base(.08), parts: [woodwardGarage(-2.75, 2.75, -5, 5, 2.75, 3.75, 'gable', 'v')], outlineWalls: false },
    [overhead(.495, 2.75, 2.37, 'front', '#eef0f0', { panels: [1, 6] })], { kind: 'garage', from: 'house' })],
  // Tall blank grey-brown steel shed, white ribbed roof; mapped as a house (2730, October 2013).
  [140464731, full(bridgeShed, 'E Bridge Street', [991.06, 1442.16], [2730], steelRoof({ wall: 'metal', wallColour: '#8d8273', roofColour: '#e3e3de', trim: '#5d554b' }),
    { ...base(.08), parts: [bridgeShed(-4.51, 4.51, -3.71, 3.71, 3.1, 4.4, 'gable', 'u')], blankFaces: ['front', LEFT, RIGHT, BACK] },
    [.277, .617].map(u => ({ kind: 'cladding', face: 'front', u0: u, u1: u + .009, y0: 0, y1: 3.0, colour: '#5d554b', material: 'metal' })), { kind: 'garage', from: 'house' })],
  // White cottage behind maples: red-brown roof, gabled porch hood, brown door and a row of three small sash (2728, 2724, October 2013).
  [281159048, full(bridgeHouse, 'E Bridge Street', [991.06, 1442.16], [2728, 2724], { ...siding('#e9eaea', '#a0705c'), form: 'one-and-half' },
    { ...base(.5), parts: [bridgeHouse(-4.94, 4.94, -5.83, 5.83, 2.8, 5.0, 'gable', 'u')] },
    [door(.51, '#6b4a35', .3), sash(.43, .45, null, 1.35, .6), sash(.635, .4, null, 1.4, .6), ...lights('front', [.71, .765, .82], .52, 1.15, 1.0),
      porch(.42, .67, 1.6, 'gable', 2, { colour: W, roofColour: '#a0705c', roofRise: .9 }), sash(.5, .85, null, .95, 1.25, LEFT)])],

  // ---- Calhoun, Easton, Jefferson
  // Cream vinyl ranch: low street gable with high strip lights and tall glazed panels by the door (4429, 4427).
  [347291656, full(calhounRanch, 'Calhoun Street', [497.39, 1547.98], [4429, 4427], { ...siding('#e9e6da', '#b9b8b4'), form: 'ranch' },
    on([calhounRanch(-.6, 7.15, -1.28, 7.2, 2.45, 3.6, 'gable', 'v'), calhounRanch(-7.16, 3.97, -7.11, -.22, 2.45, 3.6, 'gable', 'u')], .35),
    [...lights('front', [.555, .615, .675], .6, 1.65, .55), man(.765, 'front', W), grid(sash(.86, .8, null, .55, 1.7), [1, 2]), grid(sash(.945, .8, null, .55, 1.7), [1, 2]),
      grid(sash(.24, 1.0, null, 1.3, .95, RIGHT), [2, 1]), grid(sash(.5, 1.05, null, 1.3, .95, RIGHT), [2, 1]), steps(.7, .84, 1.4, { railing: true, colour: '#7b6b5c' }), porch(.56, .94, 3.0, 'shed', 3, { face: LEFT, colour: '#6d5b4a', roofColour: '#b9b8b4', roofRise: .25 }),
      stack(calhounRanch.at(1.5, -4.2), 236.838, 4.6, '#6a4438', .3, .3)])],
  // Yellow lap house: big dark hip, a street gable over shuttered sash, white columns on the porch to its north (4355, 4359).
  [137978134, full(eastonYellow, 'Easton Street', [593.46, 1557.21], [4355, 4359], { ...siding('#e6d590', '#777778'), form: 'one-and-half' },
    on([whole(eastonYellow(-6.08, 8.8, -5.7, 4.6, 3.75, 7.7, 'hip', 'u')), eastonYellow(-5.5, -.6, -1, 5.64, 3.75, 6.7, 'gable', 'v')], .5, '#8d8478', 'stone'),
    [sash(.33, 1.15, '#23242a', 1.15, 1.85), gableLight(.31, .7, 4.7, 1.1), sash(.49, .7, null, 1.15, 1.85), sash(.56, .7, null, 1.15, 1.85),
      sash(.75, .7, null, 1.15, 1.8), sash(.82, .7, null, 1.15, 1.8), man(.66, LEFT, '#26262a'), porch(.55, .9, 2.6, 'shed', 3, { face: LEFT, colour: W, roofColour: '#777778', postWidth: .3 }), sash(.3, .85, null, 1.3, 1.35, RIGHT)])],
  // Condemned-looking grey-white two-storey in wide shingle siding: tall white-framed sash, plank porch (4294, 0495, July 2023).
  [97479942, full(calhounGrey, 'Calhoun Street', [769.95, 1546.08], [4294, 495], { ...siding('#c6c8c6', '#5f6164', '#e8e8e4'), form: 'two-storey', storeys: 2 },
    { ...base(.6, '#a59a90', 'brick'), parts: [calhounGrey(1.5, 6.17, -4.22, 4.22, 5.7, 7.5, 'gable', 'v'), calhounGrey(-6.17, 1.5, -4.22, 2.9, 5.2, 6.9, 'gable', 'u')] },
    [...lights(RIGHT, [.18, .47, .735], .78, 3.45, 1.8), man(.18, RIGHT, W), ...lights(RIGHT, [.47, .735], .78, .75, 1.75),
      porch(.0, .43, 2.0, 'shed', 2, { face: RIGHT, roofRise: .45, colour: '#8f8a80', roofColour: '#8b8780', skirt: 'lattice', deckColour: '#a49d92', stepAt: .8 }),
      wainscot(RIGHT, 0, 1, .75, '#a98a68', 'siding'),
      sash(.8, .8, null, 3.1, 1.15), vent(.81, 6.5, 'front', .45, .5, '#8c8278'), stack(calhounGrey.at(3.8, -1.2), 240.448, 8.0, '#7d4538')],
    // Both photos put the outline 1.4 m east of the mapped one, with a narrower wing behind.
    { extra: { poly: [[757.66, 1575.29], [757.52, 1567.6], [758.84, 1567.57], [758.75, 1562.87], [750.31, 1563.02], [750.55, 1575.42]] } })],
  // White lap garage, its door up on a dark bay (2533, 4287).
  [274932141, full(calhounCar, 'Calhoun Street', [870.35, 1545.03], [2533, 4287], siding('#eceeee', '#9c8474', '#cfd8da'),
    { ...base(.08), parts: [calhounCar(-2.41, 2.41, -4.08, 4.08, 2.4, 3.15, 'gable', 'v')] }, [overhead(.51, 2.4, 2.05, 'front', '#2e2f30')])],
  // Peeling white board garage under a grey hip, pale doors in its west side (2731, 2544).
  [1051983830, full(calhounOldGarage, 'Calhoun Street', [986.56, 1545.6], [2731, 2544], siding('#d3d8d3', '#a5a39d', '#c3cbc5'),
    { ...base(.08), parts: [calhounOldGarage(-3.33, 3.33, -2.52, 2.52, 2.25, 3.55, 'hip', 'u')], blankFaces: [RIGHT] },
    [overhead(.5, 2.4, 2.0, LEFT, '#dcdfda'), { ...sash(.62, .7, null, .95, .9), boarded: '#c5d0c8' }])],
  // Pale two-storey gable end on Easton with a shallow entrance bay and a shed porch down its south side (4408, 2442).
  [471533705, full(eastonGable, 'Easton Street', [593.2, 1513.82], [4408, 2442], { ...siding('#e5e9e6', '#9b8a78'), form: 'two-storey', storeys: 2 },
    { ...base(.35), parts: [eastonGable(-4.05, 4.05, -6, 8.48, 5.0, 7.8, 'gable', 'v'), eastonGable(-4.05, 1.45, -8.5, -6, 3.0, 4.6, 'gable', 'v'), eastonGable(-2.2, 2.4, 8.48, 9.5, 2.45, 3.0, 'hip', 'u', { annex: true })] },
    [{ ...sash(.3, .85, null, 3.3, 1.3), wallAt: eastonGable.at(-1.62, 8.48) }, { ...sash(.7, .85, null, 3.3, 1.3), wallAt: eastonGable.at(1.62, 8.48) }, sash(.62, .85, null, .85, 1.35), sash(.36, .85, null, .85, 1.35),
      porch(.02, .3, 1.8, 'shed', 3, { face: RIGHT, colour: '#e3e5e1', roofColour: '#8f8378', railing: true, roofRise: .45 }), man(.12, RIGHT, W), sash(.24, .75, null, .85, 1.35, RIGHT),
      sash(.1, .7, null, 3.6, 1.0, RIGHT), sash(.43, .85, null, .85, 1.45, RIGHT)])],
  // Empty white Victorian: steep street gable with an arched barge frame, hooded west dormer, boarded sash (4296, 2532, 2023).
  [987175151, full(calhounVictorian, 'Calhoun Street', [846.62, 1546.77], [2532, 4296], { ...siding('#e3e5e3', '#7d6a5e', '#d9dbd6'), form: 'two-storey', storeys: 2 },
    { ...base(.5, '#8f8478', 'brick'), parts: [calhounVictorian(-3.97, 3.97, -8, 8, 5.7, 9.7, 'gable', 'v')] },
    [sash(.28, .65, null, 3.75, 1.35), sash(.74, .65, null, 3.75, 1.35), { ...gableLight(.5, 1.3, 6.1, 1.0), style: 'arched', archRise: .4 }, sash(.72, .8, null, .8, 1.5), man(.35, 'front', '#8b8c88'),
      porch(.1, .92, 1.6, 'shed', 3, { colour: '#d5d7d2', roofColour: '#8a7466' }), sash(.33, .8, null, 3.5, 1.65, RIGHT), sash(.54, .8, null, 3.5, 1.65, RIGHT),
      { ...sash(.33, 1.1, null, 1.6, .75, RIGHT), boarded: '#cfd1cc' }, { ...sash(.73, .9, null, 1.5, .75, RIGHT), boarded: '#cfd1cc' },
      { kind: 'dormer', face: RIGHT, pos: calhounVictorian.at(2.6, 2.2), style: 'gable', w: 2.4, wallHeight: .5 },
      stack(calhounVictorian.at(0, -3.2), 241.031, 10.6, '#7d4538')])],
  // Tan ribbed-steel shop in dark trim: a tall open bay at its left, a banner over the office window; mapped as a house (2733).
  [295551719, full(calhounShop, 'Calhoun Street', [1016.47, 1550.95], [2733, 5929], steelRoof({ wall: 'metal', wallColour: '#b3a28a', roofColour: '#a7a196', trim: '#4c4540', form: 'commercial', roof: 'gable' }),
    { ...on([calhounShop(-11, 4.9, -12.44, 12.44, 3.95, 4.5, 'gable', 'v'), lean(calhounShop(4.9, 11, -12.44, 12.44, 3.3, 3.9, 'shed', 'v'), 3.9, 3.3)], .1),
      signText: ['AARON’S'], signAt: { face: 'front', u0: .845, u1: .945, y0: 2.0, y1: 3.1, board: '#2f5a52', ink: '#eef0ea' } },
    [overhead(.262, 3.4, 3.3, 'front', '#33302d'), sash(.395, .95, null, 1.55, .6), sash(.767, .95, null, 1.5, .65), sash(.894, 1.4, null, 1.0, .85),
      wainscot('front', .95, .998, 1.08, '#8a4c3c'), wainscot(RIGHT, .002, .045, 1.08, '#8a4c3c'), ...lights(RIGHT, [.09, .22, .46, .64], .8, 1.1, .75),
      // The back (5929): an open bay, two plain doors, white boards over a closed window, a maroon band at the left.
      overhead(.741, 4.2, 3.3, 'back', '#33302d'), man(.486, 'back', '#b9a88c'), man(.218, 'back', '#b9a88c'), { kind: 'cladding', face: 'back', u0: .286, u1: .391, y0: 1.85, y1: 2.85, colour: '#e6e4dd', material: 'siding' }, wainscot('back', .002, .185, 1.05, '#6e3d38')], { kind: 'commercial', from: 'house', storeys: 1 })],

  // ---- Webster, Woodward
  // Greige lap house at the Webster corner: cross gables with attic sash, a hooded door in the angle, a low addition (4363, 4360).
  [108254123, full(eastonGreige, 'Easton Street', [593.97, 1607.88], [4360, 4363], { ...siding('#cfc9bb', '#8e8d89'), form: 'one-and-half' },
    on([eastonGreige(-6.06, 6.06, -4.6, .2, 3.6, 6.2, 'gable', 'u'), eastonGreige(-4.0, 1.3, -4.6, 4.6, 3.6, 6.6, 'gable', 'v'),
      { ...eastonGreige(1.3, 6.06, .2, 4.55, 3.4, 4.6, 'shed', 'v'), eaves: [4.7, 3.75], continuous: true }], .35),
    [sash(.22, .75, null, .7, 1.95), sash(.36, .75, null, .7, 1.95), sash(.51, .75, null, .7, 1.95), gableLight(.39, .8, 4.6, 1.15), sash(.8, 1.0, null, .55, 2.2),
      grid(sash(.22, 1.5, null, .65, 1.85, LEFT), [2, 2]), vent(.26, 5.0, LEFT, .4, .45), man(.62, LEFT, W), grid(sash(.85, 1.45, null, .65, 1.85, LEFT), [2, 2]),
      porch(.53, .72, 1.1, 'shed', 0, { face: LEFT, roofColour: '#8e8d89', deckColour: '#8f5a48' }), sash(.22, .75, null, 1.0, 1.65, RIGHT), drain(.62), drain(.985)])],
  // Bare white two-storey with its paint flaking off: cross gables, stone-piered porch and a hipped corner bay (4368).
  [1012685820, full(websterPeeling, 'Webster Street', [625.09, 1639.28], [4368], { ...siding('#dadad5', '#77767a', '#cfcdc4'), form: 'two-storey', storeys: 2 },
    on([websterPeeling(-4.02, 4.02, 1.6, 6.13, 5.3, 8.0, 'gable', 'u'), websterPeeling(-3.4, 3.2, -6.13, 1.6, 5.2, 7.4, 'gable', 'v'),
      websterPeeling(1.2, 4.0, 6.13, 7.2, 2.7, 3.3, 'hip', 'u', { annex: true })], .5, '#8f877a', 'stone'),
    [sash(.36, .75, null, 3.7, 1.35), { ...sash(.79, .75, null, 3.7, 1.35), wallAt: websterPeeling.at(2.33, 6.13) }, sash(.2, .8, null, .8, 1.5), man(.45, 'front', '#8f8d86'), sash(.74, .75, null, .8, 1.6), sash(.9, .75, null, .8, 1.6),
      porch(.0, .64, 1.9, 'shed', 3, { colour: '#c9c6bb', roofColour: '#7f7873', roofRise: .5, postBase: { colour: '#94897a', material: 'stone', width: .55, height: .9, toGrade: true } }),
      sash(.17, .8, null, 3.35, 1.4, RIGHT), sash(.45, .75, null, 3.35, 1.35, RIGHT), sash(.5, 1.3, null, 1.1, 1.05, RIGHT), stack(websterPeeling.at(-.2, -2.5), 237.095, 8.2)])],
  // White vinyl ranch: a double garage wing gabled toward Webster, grey shingles (4375, 4386).
  [689469704, full(websterRanch, 'Webster Street', [686.3, 1638.37], [4375, 4386], { ...siding('#e6e8e8', '#8d9094'), form: 'ranch' },
    on([websterRanch(-3.92, 4.47, 2.6, 9.9, 2.45, 4.3, 'gable', 'v'), websterRanch(-6.67, 6.77, -9.85, 3.5, 2.6, 5.2, 'gable', 'v')], .25),
    [overhead(.34, 2.6, 2.1, 'front', '#f2f3f2'), overhead(.61, 2.7, 2.1, 'front', '#f2f3f2'), man(.42, RIGHT, W), sash(.6, .85, null, .95, 1.15, RIGHT), sash(.8, .85, null, .95, 1.15, RIGHT),
      sash(.25, .85, null, .95, 1.15, LEFT), sash(.45, .85, null, .95, 1.15, LEFT)])],
  // Blue-grey bungalow: pale green-grey roof sweeping over the porch, a big gabled dormer with paired sash (4376, 4392).
  [895855203, full(websterDormer, 'Webster Street', [770.89, 1633.15], [4392, 4376], { ...siding('#8c9a9e', '#b5bab3'), form: 'bungalow', porch: 'full' },
    on([websterDormer(-5.11, 5.12, -6, 6, 2.75, 7.4, 'gable', 'u')], .5),
    [{ kind: 'porch', face: 'front', roof: 'main', depth: 2.3, u0: 0, u1: 1, columns: 4, surveyedSupports: true, postWidth: .22, postColour: W, colour: W },
      { kind: 'dormer', face: 'front', u: .56, style: 'gable', w: 3.0, wallHeight: 1.4 }, door(.5, W, .5), grid(sash(.22, 1.5, null, .8, 1.3), [2, 1]), sash(.78, .9, null, .8, 1.3),
      sash(.45, .85, null, .95, 1.2, RIGHT), sash(.72, 1.4, null, 1.1, 1.0, RIGHT), sash(.5, .75, null, .95, 1.2, LEFT), gableLight(.5, .8, 4.3, 1.1, LEFT)])],
  // Dark taupe two-storey in white trim: glazed white door under a bracketed hood, low rear wing (4470, 4475).
  [774799852, full(websterTaupe, 'Webster Street', [504.38, 1642.69], [4470, 4475], { ...siding('#6e675d', '#6b6c70'), form: 'two-storey', storeys: 2 },
    on([websterTaupe(-6.32, 3.79, -.7, 7.48, 5.4, 7.3, 'gable', 'u'), websterTaupe(-3.79, 6.3, -7.47, -.7, 3.0, 5.0, 'hip', 'u')], .35),
    [door(.5, W, .25), sash(.42, .85, null, 3.35, 1.3), sash(.56, .85, null, 3.35, 1.3), sash(.7, .85, null, 3.2, 1.4), sash(.14, .85, null, 3.35, 1.3),
      grid(sash(.69, 1.35, null, .85, 1.45), [2, 1]), sash(.2, .95, null, .85, 1.45), porch(.42, .58, .9, 'shed', 0, { roofColour: '#6b6c70', deckColour: '#a5a198', roofRise: .25 }),
      sash(.25, .8, null, .9, 1.4, RIGHT), sash(.25, .8, null, 3.35, 1.3, RIGHT)])],
  // White ranch in black shutters under a brown-grey hip, small railed stoop on Woodward (4289, 4282).
  [462951517, full(woodwardHip, 'Woodward Street', [847.73, 1579.54], [4289, 4282], { ...siding('#e9ebea', '#857b74'), form: 'ranch' },
    { ...base(.35), parts: [woodwardHip(-8.35, 8.35, -5.4, 5.4, 2.65, 4.9, 'hip', 'u')] },
    [sash(.08, .8, '#3c3c3c', 1.0, 1.35), sash(.36, .85, '#3c3c3c', 1.0, 1.35), door(.57, W, .35), sash(.72, .85, '#3c3c3c', 1.0, 1.35), sash(.89, .8, '#3c3c3c', 1.0, 1.35),
      steps(.52, .64, 1.3, { railing: true, colour: '#3c3c3c' }), sash(.7, .85, null, 1.1, 1.2, LEFT), sash(.92, .55, '#3c3c3c', 1.0, 1.35, LEFT),
      man(.44, RIGHT, W), sash(.26, .7, null, 1.3, .9, RIGHT), sash(.72, .75, null, 1.0, 1.3, RIGHT), sash(.13, .7, null, 1.1, 1.2, BACK), sash(.49, .9, null, 1.1, 1.2, BACK)])],

  // ---- Jackson
  // Low galvanised shed, sliding doors on its long east side; mapped as a house (2744, 2739).
  [610090370, full(jacksonShed, 'Jackson Street', [1025.76, 1609.47], [2744, 2739], steelRoof({ wall: 'metal', wallColour: '#bcc3c3', roofColour: '#c5cacb', trim: '#7b8585' }),
    { ...base(.08), parts: [lean(jacksonShed(-3.09, 3.09, -5.05, 5.05, 2.05, 2.65, 'shed', 'u'), 2.65, 2.05)] },
    [overhead(.62, 2.4, 1.85, 'front', '#aeb8b8', { panels: [2, 1] }), man(.12, 'front', '#8b9696'), man(.4, LEFT, '#8b9696')], { kind: 'shed', from: 'house' })],
  // White lap cottage: grey roof along the street, black shutters, a blue door over a broad wooden deck (4199, 4198).
  [770941559, full(jacksonCottage, 'Jackson Street', [534.64, 1738.85], [4199, 4198], { ...siding('#eceeec', '#73777b'), form: 'one-and-half' },
    { ...base(.4), parts: [jacksonCottage(-4.83, 4.83, .4, 8.7, 2.9, 5.6, 'gable', 'u'), whole(jacksonCottage(-4.83, 4.83, -8.8, .4, 2.7, 4.6, 'gable', 'v'))] },
    [sash(.29, 1.05, '#26282b', .95, 1.4), man(.62, 'front', '#3f6f9e'), sash(.84, 1.0, '#26282b', .95, 1.4), porch(.36, .92, 1.9, 'none', 0, { railing: false, deckColour: '#7a5f49', colour: '#7a5f49' }),
      sash(.6, .75, '#26282b', .95, 1.35, LEFT), sash(.84, .75, '#26282b', .95, 1.35, LEFT), stack(jacksonCottage.at(3.0, 4.2), 235.291, 6.5)])],
  // Teal Queen Anne: corner turret with a steep spire, pale barge-boarded gables, porch with lattice screens (4212, 4207).
  [844735086, full(queenAnne, 'Jackson Street', [656.2, 1738.44], [4212, 4207],
    { ...siding('#6a8886', '#55585c', '#e6e0d2'), wall2: { material: 'wood', colour: '#b3907f', where: 'gables' }, form: 'two-storey', storeys: 2 },
    on([queenAnne(-5.07, 1.8, -4.5, 6.4, 5.8, 9.2, 'gable', 'v'), queenAnne(-1, 5.04, -4.1, 1.3, 5.8, 9.1, 'gable', 'u'),
      queenAnne(1.8, 4.3, 2.4, 4.9, 6.6, 10.6, 'spire', 'v'), queenAnne(-2.3, 5.04, -8.46, -4.1, 2.9, 4.4, 'hip', 'u'),
      queenAnne(5.0, 5.9, -3.9, .3, 3.1, 3.7, 'hip', 'v', { annex: true })], .5, '#8f8478', 'brick'),
    [porch(.12, .66, 2.0, 'shed', 4, { colour: '#e6e0d2', roofColour: '#55585c', skirt: 'lattice', deckColour: '#9a8a7a', roofRise: .55 }), porch(.69, .92, 3.4, 'shed', 3, { colour: '#e6e0d2', roofColour: '#55585c', skirt: 'lattice', deckColour: '#9a8a7a', roofRise: .7 }), man(.45, 'front', '#4a4f52'), sash(.22, .8, null, .8, 1.75), sash(.62, .8, null, .8, 1.75),
      sash(.2, .8, null, 3.9, 1.6), sash(.5, .8, null, 3.9, 1.6), sash(.805, 1.3, null, 4.4, 1.7), sash(.28, 1.3, null, 4.4, 1.7, RIGHT),
      ...[[.53, -.51], [.65, -2.54]].map(([u, v]) => ({ ...sash(u, .75, null, 3.8, 1.8, RIGHT), wallAt: queenAnne.at(5.04, v) })), sash(.56, .8, null, .65, 2.1, RIGHT), sash(.67, .8, null, .65, 2.1, RIGHT), sash(.88, .7, null, 1.0, 1.1, RIGHT)])],
  // Cream-white lap house, brown hip roof, its Jackson end a gable over a hipped porch in solid brown boards (4246, 4400).
  [706524062, full(jacksonBrown, 'Jackson Street', [778.27, 1737.95], [4246, 4400], { ...siding('#e9e8de', '#8b6a58'), form: 'one-and-half' },
    on([jacksonBrown(-8.63, 6.4, -3.75, 3.75, 3.9, 6.2, 'hip', 'u'), jacksonBrown(2.5, 6.4, -2.9, 2.9, 3.9, 6.5, 'gable', 'u')], .6, '#8a5a48', 'brick'),
    [porch(.06, .72, 2.1, 'shed', 3, { face: RIGHT, colour: '#6f4536', roofColour: '#a07a64', railing: true, solidRail: true, hipped: true, stepAt: .16, deckColour: '#8a6a58' }), man(.26, RIGHT, '#5a3a30'),
      sash(.5, 1.1, null, .95, 1.4, RIGHT), sash(.1, .6, null, 1.75, .6), sash(.42, .85, null, 1.0, 1.6), sash(.55, .85, null, 1.0, 1.6), sash(.75, .85, null, 1.0, 1.6)])],
  // White vinyl ranch end-on to Jackson, its blank gable to the street and garage door to Woodward (4256, 4248).
  [452926664, full(woodwardRanch, 'Woodward Street', [848.84, 1750.38], [4256, 4248], { ...siding('#e6e7e3', '#8d9092'), form: 'ranch' },
    { ...base(.4, '#b9b7b0'), parts: [woodwardRanch(-10.64, 10.64, -4.59, 4.59, 2.6, 4.85, 'gable', 'u')], blankFaces: [LEFT] },
    [sash(.08, .9, '#3b3c3e', .8, 1.45), sash(.3, 1.5, '#3b3c3e', .8, 1.4), man(.45, 'front', W), steps(.42, .49), sash(.56, .85, '#3b3c3e', .9, 1.3), overhead(.74, 2.6, 2.1, 'front', '#eff0ee'),
      sash(.1, .85, null, 1.0, 1.1, BACK), sash(.9, .85, null, 1.0, 1.1, BACK)], { planting: [bush(.2, 2.4, 1.9)] })],
  // Worn white one-and-a-half storey with sky-blue window trim: tarpapered lower front, deck and ramp, low rear wing (4209, 4486).
  [536069483, full(jacksonBlueTrim, 'Jackson Street', [625.46, 1738.46], [4209, 4486], { ...siding('#e4e6e4', '#a3a29e', '#8a9db5'), form: 'one-and-half' },
    on([whole(jacksonBlueTrim(-3.1, 2.9, -2.2, 6.4, 4.5, 6.9, 'gable', 'v')), jacksonBlueTrim(-3.1, 2.9, -7.05, -2.2, 2.55, 4.4, 'gable', 'v')], .4, '#6f8278', 'stone'),
    [wainscot('front', .13, .87, 3.35, '#8a8a8a', 'wood'), grid(sash(.485, 1.7, null, 3.05, 1.35), [2, 2]), man(.56, 'front', W), sash(.4, .6, null, .9, 1.2), sash(.73, .6, null, .9, 1.2),
      porch(.16, .64, 2.0, 'none', 0, { railing: true, colour: '#7b6a58', deckColour: '#8a7a68' }), sash(.2, .75, null, 3.3, .9, RIGHT), sash(.52, .75, null, 3.3, .9, RIGHT),
      sash(.2, .75, null, .95, 1.6, RIGHT), sash(.445, .7, null, .95, 1.6, RIGHT), sash(.51, .7, null, .95, 1.6, RIGHT), man(.73, RIGHT, '#b08457'), sash(.92, .8, null, 1.3, .9, RIGHT),
      stack(jacksonBlueTrim.at(-.1, .4), 233.776, 7.8, '#94503f')])],
  // White house with a cream steel roof and a huge shouldered brick chimney on its street gable (4217, 4223).
  [137948560, full(jacksonStack, 'Jackson Street', [656.2, 1738.44], [4217, 4223], { ...steelRoof(siding('#e9eaec', '#cfc9b8')), form: 'ranch' },
    { ...base(.2), parts: [jacksonStack(-6.17, -.4, 3.2, 11.5, 3.0, 4.8, 'gable', 'u'), jacksonStack(-.4, 6.01, -11.51, 11.51, 3.1, 5.3, 'gable', 'v'), jacksonStack(-6.17, -.4, -1.45, 3.2, 3.0, 4.2, 'hip', 'u')] },
    [grid(sash(.235, 2.2, '#23272e', .95, 1.25), [3, 2]), man(.41, 'front', '#2a2624'), sash(.54, .65, '#23272e', 1.2, 1.35), sash(.88, .65, '#23272e', 1.2, 1.35), wainscot('front', .61, .8, 2.3, '#6f4436'), wainscot('front', .645, .765, 3.05, '#6f4436'),
      { ...stack(jacksonStack.at(2.55, 11.62), 234.537, 6.6, '#6f4436', 1.05, .6), base: 234.3 }, sash(.72, .85, null, .95, 1.25, LEFT), sash(.9, 1.2, null, .95, 1.25, LEFT)])],
  // White lap L with black shutters: picture window over a balustraded deck, brick planter, grey-brown roofs (4245, 4251).
  [811147870, full(jacksonDeck, 'Jackson Street', [778.27, 1737.95], [4245, 4251], { ...siding('#e9ebeb', '#8a847e'), form: 'ranch' },
    { ...on([], .35), outlineWalls: true, roofOutline: [[788.88, 1773.95], [781.88, 1773.95], [781.88, 1770.95], [779.88, 1770.95], [779.88, 1766.55], [777.78, 1766.55], [777.78, 1759.95], [788.88, 1759.95]], parts: sections(-1.5708, 235.86, [784.38, 1768.55, 9, 10.8, 2.7, 6, 'gable', 'w', { eaves: [2.7, 4.0], ridgeAt: [784.78, 1766.75] }], [780.58, 1763.25, 5.6, 6.6, 3.7, 5.2, 'gable', 'd'], [784.48, 1770.6, 4.8, 6.9, 3.2, 5, 'gable', 'd'], [785.98, 1761.65, 5.8, 3.4, 2.8, 4.05, 'shed', 'w', { eaves: [4.05, 2.8] }]) },
    [grid(sash(.28, 1.75, null, .85, 1.35), [3, 1]), man(.485, 'front', '#26292e'), wainscot('front', .545, .99, 1.1, '#5a3a32'), sash(.775, 1.0, '#26282b', 1.2, 1.25),
      porch(.02, .54, 1.6, 'none', 0, { railing: true, colour: '#8b8477', deckColour: '#8f887c', stepAt: .82 }), sash(.32, .85, '#26282b', 1.05, 1.3, LEFT), sash(.68, .85, '#26282b', 1.05, 1.3, LEFT), glass('left', .92, .8, 1.5, .45)],
    { outline: [[788.48, 1773.55], [782.28, 1773.55], [782.28, 1770.55], [780.28, 1770.55], [780.28, 1766.15], [778.18, 1766.15], [778.18, 1760.45], [788.48, 1760.45]] })],
  // White lap garage behind it, gabled to Jackson with a white overhead door; mapped as a house (4245).
  [874273121, full(jacksonGarage, 'Jackson Street', [778.27, 1737.95], [4245], siding('#eceeee', '#b9bcbc'),
    on([jacksonGarage(-4.4, 1.6, -1.3, 4.35, 2.45, 3.75, 'gable', 'v'), jacksonGarage(1.6, 5.96, -4.35, 4.0, 2.2, 3.2, 'gable', 'v')], .08),
    [overhead(.37, 2.5, 2.05, 'front', '#f1f3f3')], { kind: 'garage', from: 'house' })],
  // Steel storage row: single slope up to the west, twenty-two white roll-up doors on that side, name board on the Jackson end; mapped as a house (2781, 2772, 2749).
  [421929577, full(storage, 'Jackson Street', [992.86, 1741.02], [2781, 2772, 2749], steelRoof({ wall: 'metal', wallColour: '#d2d7d9', roofColour: '#e0e3e3', trim: '#e6e9e9', form: 'commercial' }),
    { ...base(.08), parts: [lean(storage(-2.7, 2.7, -32.71, 32.71, 2.52, 3.75, 'shed', 'v'), 3.75, 2.52)], blankFaces: ['front', BACK, RIGHT],
      signText: ['JACKSON ST.', 'STORAGE'], signAt: { face: 'front', u0: .3, u1: .76, y0: 1.35, y1: 2.65, board: '#e3a03a', ink: '#1d1d1f' } },
    Array.from({ length: 22 }, (_, i) => overhead(+(.0225 + i * .0455).toFixed(4), 2.45, 2.1, LEFT, '#f1f2f1', { panels: [1, 4] })), { kind: 'industrial', from: 'house' })],

  // ---- Rows that were light until the round of 27 December, nearest the square first
  // Beige vinyl L on the Vine corner: two white overhead doors in the nook, mauve shutters along Jackson (4459, 5644, 0213).
  [100674113, full(vineOffice, 'Jackson Street', [484.54, 1739.09], [5644, 4459, 213], { ...siding('#c9bda5', '#8f8c86', '#efeee8'), form: 'ranch' },
    { ...base(.15), parts: [vineOffice(-7.65, 7.65, -1.15, 7.45, 2.95, 4.75, 'gable', 'u'), vineOffice(-4.95, 3.15, -7.45, 3.1, 2.95, 4.7, 'gable', 'v')] },
    [overhead(.115, 2.5, 2.1, LEFT, '#f2f2ef'), overhead(.31, 2.5, 2.1, LEFT, '#f2f2ef'), sash(.53, .5, null, 1.1, .85, BACK), vent(.56, 3.6, BACK, .4, .5, '#b3aa96'), vent(.71, 3.6, LEFT, .4, .5, '#b3aa96'), lamp(.21, LEFT),
      sash(.1, .8, '#7d686b', .95, 1.25), sash(.29, .8, '#7d686b', .95, 1.25), { ...pair(.51, 1.6, .95, 1.25), shutters: '#7d686b' }, man(.72, 'front', W), sash(.9, .9, '#7d686b', .95, 1.25),
      { ...pair(.37, 1.5, .85, 1.35, RIGHT), shutters: '#7d686b' }, vent(.29, 3.6, RIGHT, .5, .5, '#b3aa96')],
    { extra: { front: -2.5247 }, ...outline(vineOffice, [-7.65, 7.45], [7.65, 7.45], [7.65, -1.15], [3.15, -1.15], [3.15, -7.45], [-4.95, -7.45], [-4.95, -1.15], [-7.65, -1.15]) })],
  // White lap bungalow under grey shingles: long balustraded porch on the east, gablet above it, red chimney (4447, 4432, 4445).
  [818105503, { street: 'Calhoun Street', camera: [467, 1548.58], views: [4447, 4432, 4445], style: { ...siding('#e6e7e3', '#7d7d7f', '#f1f1ec'), form: 'bungalow' },
    parts: sections(-1.574, 236.4, [468.98, 1571.44, 13.2, 12.6, 3.45, 6.6, 'hip', 'd', { ridgeEnds: [[468.98, 1572.74], [468.98, 1570.54]] }], [465.77, 1568.2, 4.4, 6.3, 3.6, 5.7, 'gable', 'd'], [469.1, 1579.34, 4, 6, 3.4, 5.1, 'gable', 'd'], [464.5, 1579.15, 5.6, 5.6, 3.1, 3.5, 'shed', 'w', { eaves: [3.1, 3.5] }]),
    add: [porch(.285, 1, 2.3, 'main', 5, { face: LEFT, surveyedSupports: true, eave: 3.2, datum: 236.4, colour: '#e9e8e2', railing: true, postWidth: .34, deckColour: '#9b978d', stepAt: .66 }), { kind: 'dormer', face: LEFT, pos: [471.9, 1571.73], style: 'gable', w: 2.4, wallHeight: .35, rise: .9 },
      sash(.38, 1, null, .8, 1.5, LEFT), door(.66, '#e9e8e2', .5, LEFT), sash(.53, 1.1, null, .8, 1.5, LEFT), sash(.82, 1.1, null, .8, 1.5, LEFT), pair(.7, 1.6, .85, 1.4), sash(.3, .9, null, .85, 1.4),
      sash(.2, .85, null, 1.2, 1.55, RIGHT), sash(.44, .85, null, 1.2, 1.5, RIGHT), { ...grid(sash(.8, 2.1, null, .95, 1.3, RIGHT), [3, 1]) }, stack([468.9, 1576.3], 236.4, 7.3, '#a34a3c', .62, .62)],
    outline: [[470.91, 1582.13], [467.21, 1582.14], [467.21, 1581.74], [461.91, 1581.76], [461.9, 1577.56], [462.6, 1577.56], [462.56, 1565.36], [473.06, 1565.32], [473.1, 1577.52], [470.9, 1577.53]],
    fit: { roofOutline: [[471.11, 1582.33], [467.11, 1582.34], [467.11, 1581.94], [461.71, 1581.96], [461.7, 1577.66], [462.4, 1577.66], [462.36, 1565.16], [475.46, 1565.11], [475.5, 1577.61], [471.1, 1577.63]] } }],
  // White house along Easton: sea-green steel roof with a broad low gable at the north end over a shuttered triple window (4478, 4483).
  [593233345, full(eastonGreenRoof, 'Easton Street', [595.02, 1710.93], [4483, 4478], { ...steelRoof(siding('#e9ebe9', '#5fa08a')), form: 'ranch' },
    on([eastonGreenRoof(-.3, 10.03, -4.65, 4.65, 3.2, 4.9, 'gable', 'u'), eastonGreenRoof(-10.03, -.2, -4.65, 4.65, 3.2, 4.9, 'gable', 'v')], .3),
    [{ ...grid(sash(.085, 1.75, null, 1.25, 1.1), [3, 1]), shutters: '#47695c' }, sash(.3, .85, '#47695c', 1.1, 1.3), man(.55, 'front', W), steps(.51, .59, 1.4), lamp(.59), sash(.68, 1.0, '#47695c', 1.1, 1.3), sash(.88, 1.0, '#47695c', 1.1, 1.3),
      sash(.34, .85, '#47695c', 1.1, 1.3, LEFT), sash(.74, .85, '#47695c', 1.1, 1.3, LEFT)], { planting: [bush(.12, 1.7, .9)] })],
  // Tall white two-storey in the maples: dark hip, one-over-one sash, a side door between two lanterns to the south (4349).
  [467414290, full(eastonTall, 'Calhoun Street', [654.31, 1546.58], [4349, 4408], { ...siding('#e9eae4', '#666b6a', '#dfe5d8'), form: 'two-storey', storeys: 2 },
    on([eastonTall(-7.2, 7.2, -4.6, 4.6, 6.7, 10.6, 'hip', 'u')], .5, '#8f8b82', 'stone'),
    [sash(.8, .85, null, 4.1, 1.75, RIGHT), sash(.3, .85, null, 4.1, 1.75, RIGHT), man(.8, RIGHT, W), lamp(.7, RIGHT), lamp(.9, RIGHT), steps(.72, .88, 1.1, { face: RIGHT, railing: true, colour: '#4d4f50' }),
      ...[.1, .36, .64, .9].flatMap(u => [sash(u, .85, null, 4.1, 1.75, BACK), sash(u, .85, null, .8, 1.85, BACK)]), ...[.12, .37, .63, .88].map(u => sash(u, .85, null, 4.1, 1.75)), sash(.12, .85, null, .8, 1.85), door(.37, W, .5), sash(.63, .85, null, .8, 1.85), sash(.88, .85, null, .8, 1.85),
      porch(.02, .55, 2.0, 'shed', 3, { colour: '#e9e8e2', roofColour: '#666b6a', railing: true, hipped: true }), sash(.3, .85, null, 4.1, 1.75, LEFT), sash(.7, .85, null, 4.1, 1.75, LEFT), sash(.5, .85, null, .8, 1.85, LEFT)], { storeys: 2 })],
  // Cream-trimmed pale garage behind the board fence: broad blank north gable, wide door to Clinefelter (2449, 2450); mapped as a house.
  [409591853, full(mechanicCreamGarage, 'Mechanic Street', [629.12, 1458.48], [2449, 2450], siding('#d6cfb4', '#8a8f98', '#eef0ee'),
    { ...on([mechanicCreamGarage(-3.7, 3.7, -4.3, 4.3, 2.6, 4.6, 'gable', 'u')], .1), blankFaces: [RIGHT] },
    [overhead(.5, 5.0, 2.05, 'front', '#d9d1b6'), boards(RIGHT, 0, 1, -.1, 2.3, '#bcc9cd'), man(.3, LEFT, W)], { extra: { front: Math.PI / 2 } })],
  // Tan clapboard farmhouse grown in three steps: red-brown shingles, shed dormer and lean-to on the east, tall hipped middle, flue and brick stack (2453, 2454, 2450).
  [1035616204, { street: 'Clinefelter Lane', camera: [653.73, 1458.75], views: [2453, 2454, 2450], style: { ...siding('#c3b698', '#97664a', '#eeeeea'), form: 'one-and-half' },
    parts: sections(-1.5583, 237.6, [653.46, 1495.55, 6.4, 11.2, 3.2, 6.1, 'gable', 'd', { continuous: true }], [654.91, 1497.94, 4.2, 6.6, 3.2, 6], [647.76, 1497.95, 7.1, 6.8, 5.9, 8, 'hip', 'w', { stepWalls: true }], [641.36, 1497.97, 6.1, 6.6, 2.9, 4.6], [648.48, 1492.51, 3.4, 4.3, 2.6, 4, 'shed', 'd', { eaves: [4.0, 2.6] }]), fit: { wallEaves: 'split' },
    add: [{ ...sash(.18, .85, null, 3.45, 1.25), gable: true }, sash(.12, .8, null, .8, 1.2), sash(.25, .8, null, .8, 1.2), sash(.44, .8, null, .8, 1.2), sash(.75, 1.1, null, .9, 1.2), door(.86, '#eeeeea', .5), { ...sash(.3, .8, null, 3.6, 1.3, LEFT), gable: true }, sash(.3, .8, null, .9, 1.2, LEFT), sash(.68, .7, null, .6, .9, LEFT), sash(.78, .7, null, .6, .9, LEFT),
      { kind: 'dormer', face: LEFT, pos: [655.28, 1492.84], style: 'shed', w: 1.4, wallHeight: 1.1, rise: .3 }, stack([650.6, 1496.2], 237.6, 8.0, '#8a4a3c', .6, .5)],
    outline: [[656.77, 1501.26], [651.17, 1501.19], [651.17, 1501.29], [638.37, 1501.13], [638.45, 1494.73], [646.85, 1494.84], [646.91, 1490.44], [650.21, 1490.48], [650.21, 1489.78], [656.91, 1489.86]] }],
  // Big white foursquare behind a maple: grey hip, hip-roofed porch with tapered posts on brick piers and a white balustrade (4210, 4231, 4217).
  [928198224, full(jacksonBigHip, 'Jackson Street', [656.2, 1738.44], [4217, 4210, 4231], { ...siding('#eeeeea', '#6d7270'), form: 'two-storey', storeys: 2 },
    on([jacksonBigHip(-4.5, 4.5, -5.35, 5.5, 6.1, 9.3, 'hip', 'v'), jacksonBigHip(-.25, 4.4, -8.29, -5.3, 5.4, 6.5, 'hip', 'v')], .8, '#a39d92', 'stone'),
    [...[.27, .7].map(u => sash(u, 1.0, '#3a3d3f', 3.9, 1.6)), sash(.2, 1.5, null, .8, 1.6), door(.52, W, .5), sash(.8, 1.1, null, .8, 1.6), porch(.0, 1, 2.6, 'shed', 3, { colour: '#eeeeea', postWidth: .34, roofColour: '#6d7270', railing: true, hipped: true, roofRise: .8, deckColour: '#8a8378', stepAt: .52 }),
      sash(.24, .85, null, 3.9, 1.5, RIGHT), sash(.2, .85, null, .85, 1.6, RIGHT), sash(.42, .85, null, 2.3, 1.4, RIGHT), glass(RIGHT, .62, .8, -.55, .4), sash(.62, .8, null, 3.9, 1.4, RIGHT), sash(.62, .85, null, .85, 1.5, RIGHT), sash(.67, .9, null, 3.9, 1.7, LEFT), sash(.67, .9, null, .8, 1.8, LEFT), sash(.35, .85, null, 3.9, 1.5, LEFT), sash(.35, .85, null, .85, 1.6, LEFT),
      sash(.3, .8, null, 3.6, 1.2, BACK), man(.3, BACK, W)],
    { storeys: 2, ...outline(jacksonBigHip, [-4.5, 5.5], [4.5, 5.5], [4.5, -8.29], [-.25, -8.29], [-.25, -5.35], [-4.5, -5.35]) })],
  // Pale garage at the end of the drive: low gable to Jackson, white overhead door (4220, 4222).
  [640712864, full(jacksonPaleGarage, 'Jackson Street', [687.17, 1738.41], [4220, 4222], siding('#dde2e6', '#dce0e0'),
    on([jacksonPaleGarage(-2.43, 2.43, -4.2, 4.2, 2.4, 3.5, 'gable', 'v')], .08), [overhead(.5, 2.9, 2.05, 'front', '#f1f1ee'), man(.3, LEFT, W)])],
  // Blue-grey lap garage with white corners, blank toward the lane (4405, 4329).
  [663417522, full(jeffersonBlueGrey, 'Jefferson Street', [772.7, 1575.83], [4405, 4329], siding('#aeb7c4', '#8f9298'),
    { ...on([jeffersonBlueGrey(-3.55, 3.55, -3.8, 3.8, 2.4, 4.2, 'gable', 'u')], .1), blankFaces: ['front', RIGHT] }, [overhead(.5, 4.6, 2.1, LEFT, '#eeeeea')])],
  // White lap garage under a grey hip, two white overhead doors to the east. The map put it on the bare slab across the lane;
  // both photos show it eleven metres south-east of there (4405, 4329).
  [167199686, full(jeffersonHip, 'Jefferson Street', [772.7, 1575.83], [4405, 4329], siding('#e4e4e0', '#aeaeac', '#eeeeea'),
    { ...on([jeffersonHip(-3, 3, -3.65, 3.65, 2.35, 4.7, 'hip', 'v')], .1), blankFaces: [LEFT, RIGHT] }, [overhead(.73, 2.45, 2.1, 'front', '#f0f0ee'), overhead(.27, 2.45, 2.1, 'front', '#f0f0ee')],
    { ...outline(jeffersonHip, [-3, -3.65], [-3, 3.65], [3, 3.65], [3, -3.65]) })],
  // Steel carport with brown edges, and the ribbed cream shed that stands against its street side; the map had only the carport (2457, 2464).
  [845083490, full(mapleCarport, 'Maple Street', [696.77, 1413.25], [2457, 2464], steelRoof({ wall: 'metal', wallColour: '#d8d0bc', roofColour: '#e9e8e4', trim: '#7d5b49' }),
    { ...base(.06), parts: [mapleCarport(-3.24, 3.24, -5.05, 1.02, 2.35, 3.25, 'gable', 'u', { open: { postWidth: .1, colour: '#a9a69e', between: 1 } }), mapleCarport(-3.1, .55, 1, 5.05, 2.5, 3.2, 'gable', 'v')] },
    [...[.2, .47, .8].map(u => glass(LEFT, u, .8, 1.75, .5, '#7d5b49', [2, 1])), man(.3, 'front', '#d8d0bc')],
    { kind: 'shed', from: 'garage', ...outline(mapleCarport, [-3.24, -5.05], [3.24, -5.05], [3.24, 1], [.55, 1], [.55, 5.05], [-3.1, 5.05], [-3.1, 1], [-3.24, 1]) })],
  // White two-storey under the maples: low porch across the front on black iron lattice posts, a small gablet over its right bay (4243, 4237).
  [969810111, full(jacksonIron, 'Jackson Street', [778.27, 1737.95], [4243, 4237], { ...siding('#eceeea', '#5d5f62'), form: 'two-storey', storeys: 2 },
    on([jacksonIron(-5.2, 3.6, -8.8, 5.6, 5.6, 8.6, 'hip', 'v'), jacksonIron(3.5, 5.5, -1.9, 4.5, 5.5, 6.9, 'gable', 'u')], .6, '#a9a294', 'stone'),
    [sash(.36, .85, null, 3.75, 1.5), sash(.56, .85, null, 3.75, 1.5), door(.4, W, .5), { ...grid(sash(.63, 1.9, null, .7, 1.5), [3, 1]) }, sash(.16, 1, null, .7, 1.5),
      porch(.02, .83, 2.7, 'shed', 5, { colour: '#33363a', postWidth: .16, roofColour: '#5d5f62', hipped: true, railing: true, deckColour: '#8f8b82', stepAt: .42 }), porch(.5, .72, 2.75, 'gable', 0, { colour: '#eceeea', roofColour: '#5d5f62' }),
      ...[.35, .57].flatMap(u => [sash(u, .8, null, 3.75, 1.5, RIGHT), sash(u, .8, null, .8, 1.6, RIGHT)]), sash(.75, .8, null, .8, 1.6, RIGHT), ...[.2, .45, .7].flatMap(u => [sash(u, .8, null, 3.75, 1.5, LEFT), sash(u, .8, null, .8, 1.6, LEFT)]), sash(.35, .8, null, 3.75, 1.5, BACK), man(.6, BACK, W)],
    { storeys: 2, ...outline(jacksonIron, [-5.2, 5.6], [3.6, 5.6], [3.6, 4.5], [5.5, 4.5], [5.5, -1.9], [3.6, -1.9], [3.6, -8.8], [-5.2, -8.8]) })],
  // White lap garage gabled to Kennedy, its overhead door standing half open (2589).
  [882101465, full(kennedyGarage, 'John F Kennedy Ave', [815.94, 1226.62], [2589], siding('#e8eaea', '#6f7674'),
    on([kennedyGarage(-2.55, 2.55, -3.7, 3.7, 2.5, 3.75, 'gable', 'v')], .08), [overhead(.5, 3.3, 2.05, 'front', '#26282a', { panels: [1, 1] }), boards('front', .18, .82, 1.1, 2.12, '#f1f2f0', 'siding', { projection: .08 })], { extra: { front: NORTH } })],
  // Dark brown board shed with white bargeboards behind the green house, blank on both sides seen (2561, 2721).
  [261724661, full(broadwayDark, 'Broadway Street', [924.1, 1351.19], [2561, 2721], { wall: 'wood', wallColour: '#5c574a', roofColour: '#8d8378', trim: '#e6e6e0' },
    { ...on([broadwayDark(-2.45, 2.45, -3.2, 3.2, 2.35, 3.75, 'gable', 'v')], .1), blankFaces: ['front', RIGHT] }, [man(.5, LEFT, '#4a463b')])],
  // Low house in cream ribbed panels: broad white steel roof, a deep porch cut into the south side, white boarded room at the left (2715).
  [494931799, full(polkPanels, 'Polk Street', [947.86, 1338.61], [2715], { ...steelRoof({ wall: 'metal', wallColour: '#cbc2aa', roofColour: '#e9eae8', trim: '#eeeee8' }), form: 'ranch' },
    on([polkPanels(-4.85, 4.85, -6.75, 4.6, 2.35, 3.4, 'gable', 'u'), polkPanels(-4.85, -.7, 4.55, 6.75, 2.0, 2.35, 'shed', 'u', { eaves: [2.35, 2.0] }), polkPanels(1.65, 4.85, 4.55, 6.75, 2.0, 2.35, 'shed', 'u', { eaves: [2.35, 2.0] })], .15),
    [boards('front', 0, .427, -.1, 1.95, '#e6e8e4', 'metal'), { ...man(.49, 'front', W, .85), wallAt: polkPanels.at(-.1, 4.6) }, { ...sash(.6, .9, null, .9, 1.0), wallAt: polkPanels.at(1.0, 4.6) }, { ...porch(.43, .67, 2.1, 'shed', 2, { colour: '#e6e6e0', postWidth: .1, roofColour: '#e9eae8', railing: true, eave: 2.3 }), wallAt: polkPanels.at(.5, 4.6) }, grid(sash(.35, 1.2, null, .95, .95, LEFT), [2, 3])], { extra: { front: SOUTH } })],
];

const light = [
  // ---- Kennedy, Trenton, Maple, Polk
  // White house behind a big magnolia: steep grey roof, the Kennedy porch on fat white square posts with a lattice end (2593, 2588).
  [622702815, seen('John F Kennedy Ave', [778.32, 1228.85], [2593, 2588],
    { ...siding('#ebece6', '#8d8a84'), ...plain, form: 'one-and-half', dormers: { count: 0 }, porch: 'full', porchPosts: '#efefea', windows: 'tall' },
    { extra: { front: NORTH } })],
  // Workshop behind the white house: tall grey ribbed-steel walls, low dark blue steel roof. Drawn as a house (2476).
  [776328643, seen('Jefferson Street', [765.57, 1340.11], [2476],
    { wall: 'metal', wallColour: '#a9adac', roofColour: '#3d434d', trim: '#5a5f66', roofMaterial: 'metal', garage: { type: 'none', colour: '#c9cccb' } },
    { kind: 'garage', from: 'house' })],

  // ---- Mechanic, Clinefelter, Easton, Calhoun
  // Cream walls and a blue-grey shingle roof behind the yard sheds (2450, 2449).
  [114054573, seen('Clinefelter Lane', [653.73, 1458.75], [2450, 2449], { ...siding('#e4e0d0', '#8e939b'), ...plain, porch: 'stoop' })],
  // White gable garage end behind the pale green house (4434).
  [786784171, seen('Calhoun Street', [533.1, 1547.77], [4434, 4435], { ...siding('#d9dbd8', '#8a847c') })],

  // ---- Webster, Vine
  // Cream-white two-storey behind a cedar: white porch with a white balustrade toward Webster (4364).
  [579203039, seen('Easton Street', [594.06, 1639.02], [4364],
    { ...siding('#e6e3d2', '#6a6b6c'), ...plain, form: 'two-storey', storeys: 2, porch: 'full', porchPosts: '#f2f2ee', windows: 'tall' },
    { extra: { front: SOUTH } })],
  // Condemned white two-storey, its west gable above the catalpas, grey roof (4370).
  [758376801, seen('Webster Street', [625.09, 1639.28], [4370], { ...siding('#e9ebec', '#8f959d'), ...plain, form: 'two-storey', storeys: 2, windows: 'tall' })],

  // ---- Jackson, Clay
  // Low outbuilding in dark grey brick-pattern panels with a red-brown eave, at the end of the drive (3185).
  [446994821, seen('Clay Street', [705.78, 1840.01], [3185], { wall: 'wood', wallColour: '#857b73', trim: '#8a4a3a', roofColour: '#7f8c91', ...plain, porch: 'none', windows: 'small' })],
  // White building with a paired window and an overhead door, white steel roof (3136, October 2013).
  [701247212, seen('Clay Street', [970.5, 1839.53], [3136],
    { ...siding('#eceded', '#e0e4e4'), roofMaterial: 'metal', chimney: 'none', shutters: null, form: 'ranch', porch: 'none', windows: 'small', frontWindows: 1,
      garage: { ...single, side: 'right', colour: '#f0f0ee' } })],

  // ---- Montgomery, Paul
  // White ranch behind street trees and clipped shrubs (0520).
  [614659104, seen('Montgomery Street', [1216.78, 1592.67], [520], { ...siding('#ebedee', '#8a8d90'), ...plain, form: 'ranch', shrubs: 'row' })],

  // ---- Drawn in full from the photo, every opening listed; the camera stood more than 39 m off, past the reach of a home row
  // Tall brick coach house behind the Webster flats: brown hip roof, two low white-framed windows in its north wall (4432).
  [589451188, full(websterCoach, 'Calhoun Street', [507.56, 1547.71], [4432], { ...brick('#7d4d3f', '#7a5a42', '#5d4a3c'), form: 'commercial' },
    on([websterCoach(-5.45, 5.45, -3.15, 3.15, 4.1, 6.4, 'hip', 'u')], .15),
    [sash(.21, .85, null, .3, 1.35, BACK), sash(.67, .85, null, .3, 1.35, BACK), overhead(.3, 2.6, 2.3, 'front', '#d9d6cc'), man(.62, 'front', '#d9d6cc'), sash(.85, .85, null, .9, 1.35)])],
  // Cream garage under a red hip at the lane: white board doors to the west, blank lap wall to the north (4191, 4123).
  [902552564, full(jacksonRedHip, 'Jackson Street', [494.41, 1739.08], [4191, 4123], siding('#e2dabd', '#7d3a34', '#efeee4'),
    on([jacksonRedHip(-3.8, 3.8, -3.4, 3.4, 2.7, 4.65, 'hip', 'u')], .1),
    [...[.14, .35].map(u => ({ ...man(u, 'front', '#efeee8', 1.35), h: 2.3 })), boards(RIGHT, 0, 1, -.05, 2.55, '#d8d6cb', 'block')], { extra: { front: WEST } })],
  // Tan vinyl garage, brown side gable toward Jackson with the white door left of a lap panel (4201).
  [1045198226, full(jacksonTanGarage, 'Jackson Street', [534.64, 1738.85], [4201], siding('#bfb294', '#a07a5a', '#d8d0bc'),
    on([jacksonTanGarage(-2.75, 2.75, -3.75, 3.75, 2.2, 4.3, 'gable', 'u')], .08),
    [overhead(.4, 3.3, 2, 'front', '#eceae2'), man(.75, LEFT, '#e4e0d4')])],
  // White lap garage, charcoal hip, its long blank back to Mechanic; mapped as a house (4413).
  [452538201, full(mechanicWhiteGarage, 'Mechanic Street', [554.63, 1453.7], [4413], siding('#eef0f1', '#5b6066'),
    on([mechanicWhiteGarage(-4.6, 4.6, -3.45, 3.45, 3.1, 4.9, 'hip', 'u')], .12),
    [overhead(.27, 2.6, 2.1, 'front', '#f0f0ee'), overhead(.73, 2.6, 2.1, 'front', '#f0f0ee'), drain(.985, BACK)], { kind: 'garage', from: 'house', extra: { front: SOUTH } })],
  // Three-storey red brick flats: stone lintels, stepped parapet piers, a shallow bay on the east, white stair tower behind; mapped as a house (2624, 2627).
  [821291365, full(polkFlats, 'Polk Street', [497.43, 1340.79], [2624, 2627], { ...brick('#97493a', '#c9c8c2', '#e6e4dc'), form: 'commercial', roof: 'flat', roofMaterial: 'membrane' },
    on([polkFlats(-6.9, 6.9, -6.3, 9.1, 11.7, 11.7, 'flat'), polkFlats(4.2, 6.9, 7.3, 10.05, 12.3, 12.3, 'flat'), polkFlats(-6.9, -4.2, 7.3, 10.05, 12.3, 12.3, 'flat'),
      polkFlats(-3.9, 4.9, -10.05, -6.25, 10.9, 10.9, 'flat'), whole(polkFlats(6.5, 7.55, -1.45, 2.4, 10.5, 11.3, 'gable', 'u', { roofColour: '#e3e3de' }))], .3, '#97493a', 'brick'),
    [...[2.3, 5.25, 8.2].flatMap((y, i) => [sash(.04, .8, null, y, 1.7, RIGHT), pair(.156, 1.95, y, 1.7, RIGHT), pair(.325, 1.85, y, 1.7, RIGHT), sash(.46, .8, null, y, 1.7, RIGHT), sash(.543, 1.1, null, y, 1.7, RIGHT), sash(.606, .45, null, y, 1.7, RIGHT), sash(.688, .95, null, y, 1.7, RIGHT),
        ...[[.012, .066], [.1, .212], [.271, .379], [.655, .721]].map(([a, b]) => boards(RIGHT, a, b, y + 1.78, y + 2.06, '#d6cdb8', 'weathered-concrete', { projection: .03 })),
        sash(.312, .95, null, y, 1.7, LEFT), sash(.44, 1.1, null, y, 1.7, LEFT), pair(.675, 1.85, y, 1.7, LEFT), pair(.844, 1.95, y, 1.7, LEFT),
        pair(.1, 1.5, y, 1.7), pair(.9, 1.5, y, 1.7), ...(i ? [sash(.33, .9, null, y, 1.7), sash(.5, 1.1, null, y, 1.7), sash(.67, .9, null, y, 1.7)] : [])]),
      sash(.156, 1.2, null, .05, .6, RIGHT), pair(.325, 1.7, .05, .7, RIGHT), sash(.543, .6, null, .3, .4, RIGHT), door(.5, '#5a3a30', .4), porch(.24, .76, 2.4, 'flat', 4, { colour: '#97493a', postWidth: .5, roofColour: '#dcdad2', stepAt: .5 }),
      boards(BACK, .2, .783, -.1, 10.8, '#e2e6e8'), boards(BACK, .145, .2, .2, 10.4, '#2f2c2a', 'wood'), boards(RIGHT, .812, 1, -.1, 10.8, '#e2e6e8'), boards(RIGHT, .895, .94, .2, 10.3, '#2f2c2a', 'wood', { projection: .04 }), boards(LEFT, 0, .188, -.1, 10.8, '#e2e6e8')],
    { kind: 'apartments', from: 'house', storeys: 3, extra: { front: Math.PI }, ...outline(polkFlats, [-6.9, 10.05], [6.9, 10.05], [6.9, 2.4], [7.55, 2.4], [7.55, -1.45], [6.9, -1.45], [6.9, -6.3], [4.9, -6.3], [4.9, -10.05], [-3.9, -10.05], [-3.9, -6.3], [-6.9, -6.3]) })],
  // Navy garage in white trim under a grey hip, a dark red-brown panel door toward Polk; mapped as a shed (2621, 2625).
  [14848831, full(trentonNavy, 'Polk Street', [505.77, 1342.09], [2621, 2625], siding('#36456a', '#7d7f82', '#f1f1ee'),
    on([trentonNavy(-2.2, 2.2, -3.45, 3.45, 2.6, 4, 'hip', 'v')], .08),
    [overhead(.33, 1.95, 2.05, 'front', '#5b3230', { windows: 4 }), overhead(.79, 1.35, 2.05, 'front', '#e9e9e6'), sash(.55, .8, null, 1.05, 1, RIGHT)], { kind: 'garage', from: 'shed', extra: { front: NORTH } })],
  // Cream two-storey L under blue-grey steel: shuttered pairs in the Webster gable, chimney on the east gable, dark porch in the angle (4368, 4386).
  [271726882, full(websterCream, 'Webster Street', [625.09, 1639.28], [4368, 4386], { ...steelRoof(siding('#efece0', '#6b7586')), form: 'two-storey', storeys: 2 },
    on([websterCream(-1.95, 3.3, -6.1, 6.15, 5.2, 7.9, 'gable', 'v'), websterCream(-5.93, 1.5, -2.1, 3.3, 5.2, 7.9, 'gable', 'u')], .5, '#9b958a', 'stone'),
    [...[.95, 3.75].flatMap(y => [{ ...pair(.557, 1.15, y, 1.55), shutters: '#4b4c50' }, sash(.22, .8, '#4b4c50', y, 1.55, RIGHT), sash(.6, .8, '#4b4c50', y, 1.55, RIGHT), sash(.7, .8, '#4b4c50', y, 1.55, LEFT)]), sash(.17, .8, null, 3.75, 1.5), door(.24, W, .3),
      porch(.0, .335, 2.4, 'shed', 3, { colour: '#3b3d42', roofColour: '#4c5058', railing: false }), stack(websterCream.at(-5.5, 1.1), 237.041, 9, '#5f4038', .7, .5)],
    { storeys: 2, ...outline(websterCream, [-5.93, 3.3], [-1.95, 3.3], [-1.95, 6.15], [3.3, 6.15], [3.3, -6.1], [-1.95, -6.1], [-1.95, -2.1], [-5.93, -2.1]) })],
  // Silver ribbed-steel garage, dark eave trim, one wide white door left of centre toward Jackson; mapped as a house (4221).
  [43904798, full(jacksonSteel, 'Jackson Street', [687.17, 1738.41], [4221], steelRoof({ wall: 'metal', wallColour: '#c3c7cc', roofColour: '#d5d6d4', trim: '#6f757b' }),
    on([jacksonSteel(-4.25, 4.25, -3.75, 3.75, 2.75, 4.25, 'gable', 'v')], .08), [overhead(.41, 4.9, 2.35, 'front', '#f1f2f0'), man(.85, RIGHT, '#e4e6e6')], { kind: 'garage', from: 'house' })],
  // Old white garage under a pointed grey hip: sliding board doors to Calhoun, the middle standing open (4333).
  [390875417, full(calhounSliding, 'Calhoun Street', [708.11, 1546.56], [4333], siding('#dfe1e3', '#8b8c8e', '#d6d8d8'),
    on([calhounSliding(-2.97, 2.97, -3.85, 3.85, 2.55, 4.5, 'hip', 'v')], .08),
    [overhead(.41, 2.1, 2.1, 'front', '#1f2021', { panels: [1, 1] }), overhead(.74, 1.8, 2.15, 'front', '#eceae4', { panels: [3, 1] })], { extra: { front: SOUTH } })],
  // Whitewashed garage with a sage hip roof and a stove pipe, behind the spruce (4228, 4239).
  [58361668, full(jacksonSage, 'Jackson Street', [718.27, 1738.85], [4228, 4239], siding('#e3e6e0', '#76826f', '#e8e8e0'),
    on([jacksonSage(-4.6, 4.6, -3.05, 3.05, 2.4, 4.3, 'hip', 'u')], .15, '#b5ada0'),
    [overhead(.5, 2.6, 2.05, 'front', '#e6e6e0'), man(.3, BACK, '#4a4a46'), stack(jacksonSage.at(-.4, -1.6), 236.143, 4.9, '#9ea2a3', .24, .24, 'metal')], { extra: { front: WEST } })],
  // Long white ribbed shed under a rust-streaked silver roof that runs on over an open bay at Jefferson; mapped as a house (4296).
  [144364335, full(jeffersonRibbed, 'Calhoun Street', [769.95, 1546.08], [4296], steelRoof({ wall: 'metal', wallColour: '#e6e7e6', roofColour: '#b8b2ac', trim: '#ecece9' }),
    { ...base(.06), parts: [jeffersonRibbed(-3.45, 3.45, -5.65, 3.6, 2.4, 4, 'gable', 'v'), jeffersonRibbed(-3.45, 3.45, 3.55, 5.65, 2.4, 4, 'gable', 'v', { open: { postWidth: .13, colour: '#e6e7e6' } })], blankFaces: [LEFT, RIGHT, BACK] },
    [{ ...overhead(.5, 4.4, 2.1, 'front', '#4a4a48', { panels: [1, 1] }), wallAt: jeffersonRibbed.at(0, 3.6) }], { kind: 'garage', from: 'house', ...outline(jeffersonRibbed, [-3.45, -5.65], [-3.45, 3.6], [-3.41, 3.6], [-3.41, 5.65], [3.41, 5.65], [3.41, 3.6], [3.45, 3.6], [3.45, -5.65]) })],
  // Low weathered board house deep under the trees, one dark window in its south end (4292).
  [198434407, full(calhounBoards, 'Calhoun Street', [814.75, 1546.7], [4292], { wall: 'wood', wallColour: '#b9b8aa', roofColour: '#77746f', trim: '#c4c4bb', form: 'ranch' },
    on([calhounBoards(-6.2, 6.2, -3.3, 3.3, 2.45, 3.4, 'hip', 'u')], .15),
    [{ ...sash(.47, 1.0, null, 1.0, 1.05, RIGHT), frame: '#4a4a46' }, man(.5, 'front', '#8d8b80'), sash(.2, .8, null, 1.0, 1.0), sash(.8, .8, null, 1.0, 1.0)])],
  // White vinyl ranch down Woodward: green-black shutters, triple picture window, a lower garage wing at the north end (4276, 4256).
  [261358258, full(woodwardShutters, 'Woodward Street', [848.91, 1640.74], [4276, 4256], { ...siding('#eceeec', '#8b8882'), form: 'ranch' },
    { ...on([woodwardShutters(-10.7, 3.4, -4.5, 4.5, 2.85, 5.2, 'gable', 'u'), woodwardShutters(3.4, 10.7, -4.5, 3.9, 2.6, 4.4, 'gable', 'u')], .35), blankFaces: [LEFT] },
    [sash(.06, .85, '#39463f', .95, 1.4), sash(.2, .85, '#39463f', .95, 1.4), man(.33, 'front', W), steps(.3, .37, 1.2), { ...grid(sash(.48, 2.0, null, .85, 1.5), [3, 1]), shutters: '#39463f' }, sash(.61, .75, '#39463f', .95, 1.4), overhead(.78, 2.7, 2.1, 'front', '#f2f2ef'), sash(.5, .85, null, 1, 1.2, RIGHT)])],
  // White lap outbuilding under a charcoal hip behind the board fence: a high strip of glass and a dark sash to the south (4273).
  [833006317, full(woodwardDarkHip, 'Webster Street', [848.91, 1640.74], [4273, 4274], { ...siding('#e9ebeb', '#3f474a') },
    on([woodwardDarkHip(-3.1, 3.1, -4.85, 4.85, 2.55, 4.4, 'hip', 'v')], .15),
    [grid(sash(.38, 1.9, null, 1.2, .8, LEFT), [4, 1]), { ...sash(.62, 1.0, null, 1.15, .85, LEFT), frame: '#6a6c6c' }, man(.3, 'front', W), sash(.7, .8, null, 1.1, 1.0)])],
  // White lap shed under a white steel roof, looking over the board fence: a dark opening in the south gable, a pale door on the east (2500, 2716, 2569).
  [611358205, full(broadwayWhite, 'Broadway Street', [861.63, 1338.5], [2500, 2716, 2569], steelRoof(siding('#e9edf0', '#eceeec')),
    on([broadwayWhite(-2.45, 2.45, -3.85, 3.85, 2.1, 3.55, 'gable', 'v')], .08), [man(.62, 'front', '#4a4d50', .8), man(.88, RIGHT, '#d6dadd', .85)])],
  // Long corrugated grey barn under a rusty roof beside the tracks, a paler sheet let into its blank south wall; mapped as a house (2785).
  [262758950, full(jacksonBarn, 'Jackson Street', [1046.06, 1741.1], [2785], steelRoof({ wall: 'metal', wallColour: '#98a3ad', roofColour: '#8d6e62', trim: '#8a949c', form: 'commercial', roof: 'gable' }),
    { ...on([jacksonBarn(-14.06, 14.06, -4.25, 4.25, 3.6, 5.1, 'gable', 'u')], .08), blankFaces: ['front', BACK, RIGHT] },
    [boards('front', .42, .54, .9, 2.9, '#aab4bc', 'metal'), boards('front', 0, .008, 0, 3.4, '#8d6e62', 'metal', { projection: .03 }), overhead(.3, 3, 2.9, LEFT, '#a9b2b9', { panels: [6, 1] })], { kind: 'industrial', from: 'house' })],
  // Long machine shed sloping away from the yard, white fascia over three open truck bays, a boarded room and one more bay; twice as long as its outline to the north; mapped as a house (2913).
  [844037512, full(paulBays, 'Paul Street', [1217.99, 1799.37], [2913], steelRoof({ wall: 'metal', wallColour: '#c9d0d5', roofColour: '#dfe1df', trim: '#eceeec' }),
    { ...on([lean(paulBays(-10.25, 10.25, -3, 3, 2.4, 3.05, 'shed', 'u'), 2.4, 3.05)], .06), blankFaces: [LEFT, RIGHT, BACK] },
    [[.09, .7], [.215, 2.85], [.36, 2.85], [.505, 2.85], [.925, 2.7]].map(([u, w]) => overhead(u, w, u < .1 ? 2.05 : 2.2, 'front', '#1b1c1d', { panels: [1, 1] })),
    { kind: 'garage', from: 'house', ...outline(paulBays, [-10.25, -3], [-10.25, 3], [10.25, 3], [10.25, -3]) })],
  // White lap ranch under blue-grey shingles: two front doors on small stoops under little covers, garage door at the north end (0521, 0520).
  [676637427, full(montgomeryTwin, 'Montgomery Street', [1216.78, 1592.67], [521, 520], { ...siding('#eef0f1', '#8e9499'), form: 'ranch' },
    on([montgomeryTwin(-7.8, 7.8, -4.55, 4.55, 2.75, 4.5, 'gable', 'u')], .3),
    [sash(.14, .95, null, .95, 1.25), sash(.27, .8, null, 1.1, 1.1), man(.36, 'front', '#4b4f54'), sash(.47, 1.1, null, .95, 1.25), man(.57, 'front', '#4b4f54'), porch(.31, .41, 1.2, 'shed', 2, { colour: '#e9ebea', roofColour: '#8e9499' }), porch(.52, .62, 1.2, 'shed', 2, { colour: '#e9ebea', roofColour: '#8e9499' }),
      sash(.7, .8, null, 1.1, 1.1), overhead(.88, 2.6, 2.1, 'front', '#eff0f0'), sash(.48, .9, null, .95, 1.25, LEFT)])],
  // Timber pavilion under a red-brown steel roof, a low white lap room against its west side (2498).
  [275611997, { street: 'Polk Street', camera: [861.63, 1338.5], views: [2498], style: siding('#e9ecec', '#8d9091'), parts: sections(1.5522, 244.26, [824.17, 1302.23, 4.7, 7.6, 2.5, 3.75, 'gable', 'd', { open: { postWidth: .2, colour: '#4a3025' }, roofColour: '#80595a' }], [819.55, 1303.82, 4.8, 4.4, 2.2, 3.3]),
    add: [boards('left', 0, 1, -.1, .6, '#e9ecec')],
    outline: [[817.11, 1301.66], [821.81, 1301.57], [821.75, 1298.47], [826.45, 1298.39], [826.59, 1305.99], [821.89, 1306.07], [821.89, 1305.97], [817.19, 1306.06]] }],
];

const gone = [
  // The tan board house behind shows clear across this lot, only grass and a leaning fence on it (4422, 4423).
  [1003176886, { views: [4422, 4423], seen: 'grass', at: [486.5, 1435.8] }],
  // Mown lot on Jefferson: the grey house next door is seen across it from Polk, its whole north wall (2481, 4316).
  [557157147, { views: [2481, 4316], seen: 'mown lot', at: [786, 1396.6] }],
  // Cars parked on grass with the hedge behind them, no garage (2571, 2572).
  [867383125, { views: [2571, 2572], seen: 'parked cars on grass', at: [865, 1277.1] }],
  // Open lawn at Easton and Jackson, in front of the derelict white house (4486, 4209).
  [429214272, { views: [4486, 4209], seen: 'lawn', at: [615.1, 1764.1] }],
  // The scan took the Central School climbing frame for a house (2647, 2650).
  [101492390, { views: [2647, 2650], seen: 'playground', at: [748.8, 1207.6] }],
  // Lawn and parked trucks beside the red house (0520).
  [547841631, { views: [520], seen: 'lawn', at: [1163, 1607.7] }],
  // Gravel yard behind the Jackson bungalow, whose back wall and deck show clear across the spot; the scan caught a parked trailer (4375).
  [333828448, { views: [4375], seen: 'gravel yard', at: [677.6, 1692.6] }],
];

export const dec21bCenterPass = photoPass({ name: 'Center homes (round four)', homes, light, gone });
