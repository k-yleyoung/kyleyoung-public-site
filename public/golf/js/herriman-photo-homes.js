// Herriman and Hill, June 2026. View IDs refer to Chillicothe landscapes.
// Rear elevations, occluded openings and setback dimensions are estimates.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';
const { white, cream, coal, door, sash, picture, lamp, drain, garage, porch, bed, bush, siding, brick } = frontage;
const homes = new Map();
const base = (height, floor) => ({ floor, foundation:{ height, material:'concrete', colour:'#9e9b91' } });
const strip = (path, width=1.02, material='concrete') => ({ path, widths:path.map(() => width), material });
const gable = (c,w,d,angle,eave,ridge,datum) =>
  ({ c,w,d,angle,heading:'compass',type:'gable',ridgeDir:angle,eave,ridge,datum,continuous:true });
const side = (face,...us) => us.map(u => sash(u,.83,null,.91,1.1,face));
function survey(id,camera,views,spec) {
  homes.set(id,{ ...spec, streetReference:{ street:'Herriman Street', camera,views } });
}

// The orthophoto merged the rooflines. Keep separate collision outlines
// around each enclosed shell and let the roof continue over the front slab.
const cabins = [
  [810003076,571.56,1979.16,234.85],
  [823000990,579.85,1979.26,234.71],
  [810003079,588.17,1979.35,234.26],
];
const ring = (x,z,depth=0) => [[x-2.4,z-9.05],[x+2.4,z-9.05],[x+2.4,z+depth],[x-2.4,z+depth]];
function cottage([id,x,z,datum]) {
  return { id, kind:'house', name:'', src:'street-reference', front:Math.PI, height:2.58, ridge:3.61, roof:'gable',
    storeys:1, poly:ring(x,z), roofParts:[gable([x,z-4.525],9.05,4.8,0,2.58,3.61,datum)] };
}
export function herrimanCenter(b) {
  if (b?.id !== 823000990 || b.kind !== 'garage' || b.fit || b.venue || b.door || b.style?.source === 'seen') return null;
  return cottage(cabins[1]);
}
export function herrimanCottages() {
  return [cabins[0],cabins[2]].map(cottage);
}

const hill = [581.95,1989.78], east = [611.75,1989.99];
const board = (path,height=1.65) => ({kind:'board-fence',path,height,colour:'#89806b'});
const chair = (c,elevation,colour) => ({ kind:'deck-chair',c,elevation,colour,heading:Math.PI,width:.57,height:.88 });
for (const [id,x,z,datum] of cabins) {
  const c = [x,z-3.76], floor = datum+.16;
  const west = id===810003076, middle = id===823000990;
  survey(id,hill,west ? [3078,3076,3079] : [3079,3076,3080],{
    style:{wall:'metal',wallColour:middle?'#605b56':'#615e57',trim:'#393737',roof:'gable',roofColour:'#444444',
      roofMaterial:'shingle',gableColour:'#403d37',metalPanelWidth:.22},
    fit:{...base(.16,floor),roofOutline:ring(x,z,1.53),parts:[gable(c,10.58,4.8,0,2.58,3.61,datum)],
      gableTimber:{colour:'#b2875c',centres:[c]}},
    amend:f => f.kind==='window' || f.kind==='door' ? {frame:white} : null,
    add:[sash(.39,.86,null,.83,1.13),lamp(.545),door(.712,white,.93),
      porch(.002,.998,1.78,'main',2,{surveyedSupports:true,colour:'#9e7149',postWidth:.151,
        stepAt:.72,concreteColour:'#bdb9b1',treadWidth:1.14}),
      sash(.241,.8,null,.95,1.07,'right'),sash(.736,.82,null,.92,1.09,'left'),...side('back',.31,.77),
      ...(west ? [chair([x-.63,z+.64],floor,'#9c7146'), board([[565.61,1978.8],[568.63,1978.8]],1.32)]
        : middle ? [chair([x-1.14,z+.68],floor,'#dcded7'),chair([x-.37,z+.74],floor,'#5e6972')] : [])],
    entryWalk:strip([[x+1.03,1985.72],[x+1.03,z+1.72]]),
    ...(west ? {paving:[{poly:[[565.1,1981.67],[574.82,1981.67],[574.82,1985.91],[565.1,1986.04]],
      driveable:true,material:'concrete',colour:'#bdbab0'}],lawn:[559.1,1970.3,594.1,1985,1.27]} : {}),
  });
}

// 3077. The long elevation faces Hill. A narrow driveway meets the
// corner of the house, with a separate entrance through the flowerbed.
survey(207386063,hill,[3077,3075],{
  front:Math.PI/2,style:siding('#e0d6bc','#93775c'),fit:base(.37,236.54),
  add:[sash(.12,.74,null,.83,.94),door(.382,cream,.51),lamp(.341),
    sash(.483,.89,null,.56,1.42),sash(.55,.89,null,.56,1.42),sash(.822,.88,null,.77,1.13),
    porch(.236,.455,1.37,'none',0,{railing:[.01,.43],stepAt:.688,stepRails:true,deckColour:'#927156',colour:'#855b42'}),
    drain(.018),drain(.983),sash(.289,.53,null,1.08,.85,'right'),...side('back',.189,.45,.84),
    {kind:'gable-vent',shape:'rect',face:'right',u:.5,y:2.28,w:.32,h:.26,colour:'#99876e'}],
  driveway:strip([[583.47,1998.78],[579.27,1999.09],[575.14,1999.79]],2.86),
  entryWalk:strip([[583.44,2007.13],[578.55,2007.43],[576.16,2007.54]],.9),
  planting:[bed(.515,1.63,.94,6,'#c26142'),bush(.229,.87,.63)],
  lawn:[565,1994.3,582.91,2018.6,1.26],
});

// 3081–83. Screen door between the paired sash and single sash, black
// shutters and iron rail. The little wood landing is on the east return.
survey(108911535,east,[3081,3082,3083,3080],{
  style:siding('#ecece0','#bfbdb0'),fit:{...base(.42,234.24),
    parts:[gable([605.36,1978.3],10.6,5.32,1.511,2.98,4.26,233.76),
      gable([606.73,1974.77],7.53,5.74,1.511,2.97,4.34,233.76)]},
  add:[sash(.225,2.02,coal,.7,1.43),
    { ...door(.449,white,.22), frame:cream },lamp(.376),sash(.754,1.09,coal,.63,1.52),
    porch(.311,.594,1.23,'none',0,{railing:[.806,.989],stepRailColour:'#383937',treadWidth:1.64,concreteColour:'#b2afa5'}),
    door(.416,white,.95,'right'),sash(.676,.84,coal,.82,1.16,'right'),
    porch(.306,.539,1.42,'none',0,{face:'right',railing:true,stepRails:true,deckColour:'#a98a61'}),
    sash(.212,.86,coal,.82,1.23,'left'),...side('back',.24,.56),drain(.01),drain(.99)],
  entryWalk:strip([[605.76,1985.09],[605.43,1983.12],[605.12,1982.33]],1.16),
  remove:[[610.5,1975.5,4.826,2]],
});
survey(17282173,east,[3083,3082],{
  kind:'garage',style:{wall:'metal',wallColour:'#a4a69e',trim:'#777970',roofColour:'#888981',roofMaterial:'metal'},
  fit:{...base(.09,233.38),blankFaces:['right','back']},
  add:[{ ...garage(.573,4.71,'#777a73','front',3.4),wallAt:[612.18,1965.55],h:2.17,panels:[1,7],shelving:true },
    lamp(.186),drain(.021),drain(.978)],
  driveway:strip([[614.92,1985.11],[614.66,1979.33],[614.22,1973.11],[612.18,1965.74]],3.21,'gravel'),
});

// The brick front in 3084 steps back on the left. Match the opposite
// wall with the high windows, and the fence turning toward the rear.
survey(703635841,[642.03,1989.58],[3084,3075],{
  style:{...brick('#a65d42','#7b7062'),gableColour:cream},
  fit:base(.68,234.81),
  add:[picture(.157,1.94,.89,1.19),door(.583,'#694e36',.56),lamp(.518),sash(.763,1.31),
    porch(.383,.967,1.69,'shed',4,{colour:'#463e34',roofRise:.38,roofColour:'#77716a',
      postWidth:.106,stepAt:.343,railing:true,stepRailColour:'#494640',concreteColour:'#99968d'}),
    drain(.014),drain(.98),sash(.229,.76,null,1.06,.84,'left'),sash(.697,.89,null,.74,1.32,'left'),
    ...side('right',.24,.69),...side('back',.16,.38,.78),
    board([[625.44,2004.11],[635.8,2004.31]]),board([[635.8,2004.31],[635.87,2015.78]])],
  planting:[bush(.127,1.31,.91),bush(.266,1.19,.79)],
  driveway:strip([[606.53,1991.32],[606.8,1997.06],[607.12,2004.13],[607.03,2014.7]],3.14,'gravel'),
  entryWalk:strip([[619.87,1991.38],[620.04,1996.41],[618.06,1999.87]],.97),
  lawn:[611.4,1992.41,639.59,2003.67,1.43],
});

export const herrimanPhotoIds = [...homes.keys()];
export function fitHerrimanBlocks(b,grounds) {
  const spec = homes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit || b.door || b.venue || b.style?.source === 'seen') return b;
  const fitted = applyStreetFit(b,spec);
  if (fitted === b) return b;
  if (spec.remove) grounds?.exclusions?.push(...spec.remove);
  if (spec.paving) grounds?.paving?.push(...spec.paving);
  if (spec.lawn) grounds?.lawns?.push({bounds:spec.lawn.slice(0,4),spacing:spec.lawn[4]});
  return { ...fitted, front:spec.front ?? b.front, kind:spec.kind ?? b.kind };
}
