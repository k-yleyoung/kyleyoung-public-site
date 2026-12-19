// Herriman, Woodward and the T at Edgerton, June 2026. Distances in atlas
// metres. Orthophoto outlines locate the shells. Roof heights, recesses and
// the backs of the buildings are estimates from the complementary views.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';
const { white, cream, sash, picture, door, lamp, drain, porch, siding, garage } = frontage;
const west = [855.27,1985.49], east = [905.52,1985.05];
const homes = new Map();
function survey(id, camera, views, spec) {
  homes.set(id, { ...spec, streetReference:{ street:'Herriman Street', camera, views } });
}
const strip = (path, width, material='concrete') => ({ path, widths:path.map(() => width), material });
const base = (floor,height,parts) => ({ floor, foundation:{ height, material:'concrete', colour:'#999788' }, parts });
// First dimension runs north-south. The end gables face either the road
// (north-south ridge) or the side yard (east-west ridge).
function roof(x,z,depth,width,eave,ridge,datum,cross=false) {
  return { c:[x,z], w:depth,d:width,angle:0,heading:'compass',type:'gable',ridgeDir:cross ? Math.PI/2 : 0,
    eave,ridge,datum,continuous:true };
}
const vent = (u,y,w,h,face='front') => ({kind:'gable-vent',face,shape:'rect',u,y,w,h,colour:'#d1d3c8'});
const screen = (u,face='front',w=.73) => ({ ...sash(u,w,null,.71,1.45,face),panes:[1,2],frame:'#dadad0' });
const wire = (path,height=1.06) => ({kind:'board-fence',path,finish:'woven-wire',height,colour:'#9b9c94'});

// 3107, 3112 and 3113. Red standing seams over the crossed ridges,
// weathered white panels in the windows and a narrow ribbon of screens
// around the sun porch, tucked under a separate low metal skirt.
const faded = '#b36e55';
survey(199723700,west,[3107,3112,3113],{
  front:Math.PI, height:3.47,ridge:5.48,
  unmown:[858.57,1961.5,880.64,1979.28],
  style:{ ...siding('#e3e1d7',faded,'#dadacf'),roofMaterial:'metal',metalPanelWidth:.45 },
  fit:{ ...base(231.15,.46,[
    roof(870.45,1967.18,12.82,5.88,3.53,5.49,230.73),
    roof(872.16,1967.55,6.06,9.25,3.39,5.36,230.73,true),
    roof(875.05,1968.46,8.74,3.27,2.74,3.16,230.73),
  ]), outlineWalls:false },
  add:[
    { ...picture(.313,2.14,.82,1.39), boarded:'#e3e0d8' },
    ...[.681,.764,.847,.93].map(u=>screen(u,'front',.68)),
    {kind:'awning',poly:[[873.17,1973.92],[877.03,1973.95],[877.03,1974.98],[873.17,1974.96]],
      roofColour:faded,trim:cream,plane:{origin:[875,1973.92],elevation:233.64,gradient:[0,-.36]}},
    ...[.054,.108,.162,.216].map(u=>screen(u,'right',.613)),
    { ...sash(.5,.82,null,.72,1.51,'right'),boarded:'#947654' },
    sash(.77,1.72,null,.82,1.28,'right'),sash(.926,.78,null,.89,1.19,'right'),
    sash(.22,.87,null,.71,1.42,'left'),door(.48,'#d7d2c1',.66,'left'),
    sash(.72,.87,null,.71,1.42,'left'),drain(.016),drain(.987)],
});

// Only this corner is recessed. An open porch facing north bridges the
// two perpendicular wings, the east-facing wall runs the full depth.
const corner = [[866.43,1994.89],[871.94,1994.89],[871.94,2009.83],[866.43,2009.83],
  [866.43,2003.38],[862.36,2003.38],[862.36,1997.12],[866.43,1997.12]];
export function edgertonCornerShell(b) {
  if (b?.id !== 550319375 || b.kind !== 'house' || b.src === 'street-reference' || b.fit || b.venue || b.door || b.alignment || b.style?.source === 'seen'
    || !b.poly?.some(([x,z])=>Math.hypot(x-871.91,z-1994.8)<.1)) return null;
  return { ...b, poly:corner.map(p=>p.slice()), front:0, src:'street-reference', roofParts:undefined };
}
const walnut = '#56443c';
const dark = (u,face='front',w=.94) => ({...sash(u,w,null,.52,1.64,face),frame:walnut});
survey(550319375,west,[3108,3109,3114],{
  front:0,height:3.12,ridge:5.24,
  style:siding('#e5e4dc','#7d766e','#e2e3dd'),
  fit:base(230.56,.38,[
    roof(869.185,2002.36,14.94,5.51,3.12,5.18,230.1),
    roof(865.91,2000.25,6.26,7.1,3.08,5.13,230.1,true),
  ]),
  add:[dark(.282,'front',1.27),door(.879,'#edece3',.33),lamp(.797),dark(.703,'front',1.11),
    porch(.58,.994,2.15,'shed',2,{colour:white,soffit:true,postWidth:.13,roofRise:.64,railing:true,
      stepAt:.722,stepWidth:1.06,deckColour:'#8b8279',eaveDrop:.43}),
    dark(.622,'right'),dark(.427,'right'),{kind:'service-meter',face:'right',u:.506},
    ...[.121,.31,.516].map(u=>({...sash(u,.79,null,1.19,.88,'left'),frame:walnut})),
    dark(.815,'left'),drain(.011),drain(.982,'left'),sash(.734,1.15,null,.82,1.26,'back')],
  // South of the T this is a private drive, not another public arm.
  driveway:strip([[854.28,1989.06],[854.38,1994.52],[854.55,2000.18],[854.98,2002.88],
    [856.14,2004.89],[858.27,2006.18],[861.97,2006.57],[865.67,2006.57]],4.03,'gravel'),
  entryWalk:strip([[856.65,1994.23],[860.7,1994.14],[865.34,1994.16],[865.34,1994.8]],.94),
  parked:[[93012,861.87,2006.58,-Math.PI/2,'pickup',0xdededa,'extcab']],
  // The newer views across the empty yard (3109 and 3114) supersede
  // the two tall crowns in the scan. Keep the grove behind the house.
  exclusions:[[872.5,1997.5,4.192,2],[861.5,1999.5,3.568,1.5],[872.5,2001.5,4.332,2],
    [880.5,1997.5,3.084,3],[893.5,1994.5,17.389,4],[898.5,1991.5,17.323,3]],
  lawn:[872.24,1991.52,900.13,2016.41,1.48],
});

// Edgerton sight line. The attic sash and vent are vertically stacked.
// The lower half of the original entry has a separate storm door with
// iron scrollwork. The east room is set behind a broad pair of sashes.
survey(598415951,east,[3115,3112],{
  front:Math.PI,height:3.52,ridge:6.17,style:siding('#dedfc8','#a29e8f','#f0efe7'),
  fit:base(231.22,.55,[
    roof(905.73,1963.57,18.52,5.47,3.54,6.24,230.72),
    roof(908.57,1965.62,11.1,5.68,3.46,5.47,230.72,true),
    roof(909.87,1971.91,1.82,3.12,2.78,3.13,230.72),
  ]),
  add:[picture(.306,2.25,.78,1.39),{...sash(.309,.76,null,3.71,.89),gable:true},vent(.309,4.82,.39,.3),
    {...door(.726,white),glazedPanel:{sill:.19,tint:.15,scrolls:true,frame:white}},lamp(.65),sash(.899,1.25,null,.95,1.07),
    porch(.639,.807,.8,'none',0,{stepAt:.49,stepWidth:1.12,deckColour:'#a29f94'}),
    ...[.299,.513].map(u=>sash(u,.83,null,.75,1.4,'left')),
    sash(.321,.88,null,.8,1.37,'right'),sash(.514,.88,null,.8,1.37,'right'),
    {kind:'yard-playset',variant:'trampoline',c:[892.55,1964.8],radius:1.87},
    {kind:'yard-playset',variant:'slide',c:[910.68,1975.24]},
    {kind:'yard-playset',variant:'ride-on',c:[912.83,1974.25]},
    drain(.02),drain(.982),wire([[916.44,1979.05],[916.53,1954.89]],.99)],
  entryWalk:strip([[909.18,1980.28],[909.19,1976.6],[909.17,1973.51]],1.03),
  driveway:strip([[898.77,1981.87],[898.94,1972.89],[898.96,1964.86],[898.96,1954.31]],3.35,'gravel'),
  parked:[[93013,898.94,1967.81,.02,'car',0x743738,'sedan2000']],
  // Low scan returns on the roof and at the attic window.
  exclusions:[[909.5,1959.5,5.501,4.271],[902.5,1966.5,5.211,1.5],[906.5,1973.5,5.744,2]],
  lawn:[882.11,1960.92,916.07,1979.6,1.32],
});

// The square ancillary building is behind the front house in 3112.
survey(363593503,[875.05,1985.45],[3112,3115],{
  kind:'garage',front:Math.PI,height:2.52,ridge:3.18,
  style:{ ...siding('#d6ddc3','#8d928b'),roofMaterial:'metal' },
  fit:base(230.52,.21,[roof(900.7,1950.25,7.3,8.19,2.52,3.19,230.35)]),
  add:[garage(.303,3.72,cream),door(.713,cream,.91),sash(.318,.74,null,1.21,.7,'left')],
});
survey(266867984,east,[3112,3115],{
  front:Math.PI,height:3.93,ridge:6.11,
  style:siding('#b9b582','#936e54','#e1d7b9'),
  fit:base(232.79,.78,[roof(927.62,1969.27,11.3,7.36,3.92,6.13,232.02)]),
  add:[sash(.188,.94),door(.49,'#796148',.71),sash(.802,.93),lamp(.601),
    porch(.017,.984,2.13,'shed',4,{postColour:'#a89d82',colour:'#c0b492',roofRise:.76,
      stepAt:.5,stepRails:true,railing:true,skirt:'lattice',deckColour:'#807260'}),
    ...[.18,.41,.81].map(u=>sash(u,.83,null,.79,1.44,'left')),drain(.974)],
});
export const edgertonPhotoIds = [...homes.keys()];

export function fitEdgerton(b,grounds) {
  const spec = homes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit || b.door || b.venue || b.style?.source === 'seen') return b;
  const fitted = applyStreetFit(b,spec);
  if (fitted === b) return b;
  if (spec.exclusions) grounds?.exclusions?.push(...spec.exclusions);
  if (spec.parked) grounds?.parked?.push(...spec.parked);
  if (spec.unmown) grounds?.unmown?.push(spec.unmown);
  if (spec.lawn) grounds?.lawns?.push({ bounds:spec.lawn.slice(0,4), spacing:spec.lawn[4] });
  return { ...fitted,kind:spec.kind ?? b.kind,front:spec.front,height:spec.height,ridge:spec.ridge,storeys:1,
    roof:'gable',roofParts:spec.fit.parts,style:{...fitted.style,roof:'gable'} };
}
