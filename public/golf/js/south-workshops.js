import { SURFACE } from './config.js';

// Building IDs matched to the Desktop USA Structures city subset (see SOURCES.txt).
// Only unstyled, large footprints in the employment district south of the rail
// line qualify. Occupancy is a hint for appearance, never a business identity.
// 878826963 (Botts & Tye, 1796) and 2463374475 (Birch Drive shop, 0993) stay
// listed as the fallback model; the round-three south pass
// (dec21-south-photo-scenes.js) replaces both with their photographed scenes.
const works = new Set([
  2463374475,403559470,122836601,121910722,1050648102,659292343,383339612,851218123,
  101678683,214225917,529816449,926663158,964479242,149892152,386706137,86595394,
  702570775,582832985,470002179,4100704,1029318174,264701126,1465172220,441043280,
  82694412,220658292,515083311,888166901,753507150,692999342,143600675,154577821,
  639948248,534889571,436338187,667184187,893066924,3207643,560031344,433346641,
  521650163,143177674,953610057,878826963,703024851,609441124,508396856,616722624,
  925491789,610630896,799576109,272408820,717840910,417732122,658996141,660151446,
  433114713,302052837,
]);
const stores = new Set([653911667,613099366,440820643,666868894,663469108,849606175,
  351058926,1041371776,277890408,649957116,402009066,240886953]);

// Street-level readings take precedence over the broad land-use category.
// baySide is an outward normal in world compass degrees.
const survey = new Map([
  // id        capture  paint     flashing  roof       public elevation
  [663137639, [414, '#c5bda6','#405c4d','#778b7c', 90, 'storage']],
  [121910722, [414, '#c8bea8','#495e51','#70857a', 90, 'storage']],
  [422035745, [822, '#c3b7a2','#38584c','#3f6158',180, 'storage']],
  [161131952, [822, '#beb29f','#38584c','#496755',180, 'storage']],
  [417732122,[1756, '#c4c3b6','#8b918b','#adafa8', 90, 'plant']],
  [143600675,[1763, '#c9c7ba','#566674','#95a5b1',270, 'shop']],
  [261980550,[1372, '#bfc6cf','#873730','#c3c9cf',  0, 'red']],
  [152650262, [621, '#d4d7d2','#83898e','#b5b7b8',180, 'dock']],
  [702570775, [324, '#b3b9b6','#71554a','#9e776b',180, 'plant']],
  [534889571, [323, '#c7c3b8','#81483b','#ab6757',180, 'plant']],
  [383339612, [925, '#bdbfbb','#727674','#c1bfae',270, 'plant']],
  [149892152, [925, '#a5674c','#66534c','#788583',180, 'brick']],
  [403559470, [402, '#c9c6bb','#6a6963','#adafa8',180, 'plant']],
]);
// Photographed public walls that replace the evenly spaced bays. Distances run
// along the wall from its corner nearest `from` (world x, z), in metres.
const fronts = new Map([
  // Waples Street machine shop (1372): three dark red double sliding doors in
  // blue-grey ribbed steel, a red, white and black entrance board (unlettered)
  // over a steel man door, and newer white panels across the west end. Edges from their
  // bearings in 1372 projected onto the wall; a white garden shed stands in
  // front of 14.3-18.7 m, so nothing is drawn there.
  [261980550, { from: [143.16, 2689.38], doors: [[1.6, 5.7], [10.3, 14.1], [20.2, 24.0]], door: [27.25, 28.2],
    board: [26.55, 29.05], reclad: [30.3, 37.47], doorColour: '#8f4a47', recladColour: '#eeeeec' }],
]);
export function workshopBuilding(b) {
  if (b.fit || b.frontage || b.venue || b.style?.source || b.style?.form || b.style?.wall ||
      !['house','commercial'].includes(b.kind)) return b;
  const fit = survey.get(b.id);
  if (!fit && !works.has(b.id)) return stores.has(b.id)
    ? { ...b, kind: 'commercial', style: { ...b.style, form: 'commercial', roof: 'flat' } } : b;
  const [ref, wallColour, trim, roofColour, baySide, model] = fit ?? [
    null, ['#cecbbf','#b4bec1','#c1baac','#bdc1ba'][b.id % 4],
    ['#51676b','#60534b','#475a52'][b.id % 3], b.style?.roofColour, null, 'shop',
  ];
  const front = fronts.get(b.id);
  return { ...b, kind: 'industrial', workshop: { ref, model, baySide, ...(front ? { front } : {}) },
    style: { ...b.style, wall: model === 'brick' ? 'brick' : 'metal', wallColour, trim, roofColour,
      roof: b.roof === 'flat' ? 'flat' : 'gable', roofMaterial: 'metal', metalPanelWidth: .31,
      form: 'commercial', door: '#908d82', garage: { type: 'none' } } };
}

// The map's single shopping-block polygon covered a driveway, the two long
// storage sheds and the forecourt. Restore the 2023 USA Structures outlines.
// Rounded to centimetres during projection. The roof rise is illustrative.
const storageRows = [
  [663137639,[[913.36,3438.76],[913.55,3376.71],[899.76,3376.67],[899.57,3438.71]]],
  [810000032,[[870.09,3438.99],[883.87,3439.16],[884.64,3377.12],[870.85,3376.95]]],
];

export function southWorkshops(course,surface,pointInPolygon) {
  course.buildings=course.buildings.map(workshopBuilding);
  const i=course.buildings.findIndex(b=>b.id===663137639 && b.workshop?.ref===414);
  if (i<0 || course.buildings.some(b=>b.id===810000032)) return;
  const source=course.buildings[i];
  const rows=storageRows.map(([id,poly])=>{
    const c=[0,1].map(j=>poly.reduce((sum,p)=>sum+p[j]/4,0));
    const angle=id===663137639 ? -.00306 : -.01235;
    return {...source,id,poly,src:'usa_structures',height:3.32,roof:'gable',ridge:4.1,
      style:{...source.style,roof:'gable'},front:Math.PI/2,
      roofParts:[{c,w:62.05,d:13.79,angle,eave:3.32,ridge:4.1,type:'gable',ridgeDir:angle,datum:source.roofParts?.[0]?.datum}]};
  });
  course.buildings[i]=rows[0];
  course.buildings.push(rows[1]);
  const {x0,z0,w,h,cell}=course.surface;
  for(let z=Math.floor((3370-z0)/cell);z<Math.ceil((3445-z0)/cell);z++)
    for(let x=Math.floor((856-x0)/cell);x<Math.ceil((921-x0)/cell);x++) {
      if(x<0||x>=w||z<0||z>=h) continue;
      const px=x0+(x+.5)*cell,pz=z0+(z+.5)*cell;
      if(!pointInPolygon(px,pz,source.poly))continue;
      surface[z*w+x]=rows.some(b=>pointInPolygon(px,pz,b.poly)) ? SURFACE.BUILDING : SURFACE.PATH;
    }
}
