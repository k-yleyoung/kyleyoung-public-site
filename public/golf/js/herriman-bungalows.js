// June 2026 views of Herriman between Martin and Woodward. Measurements
// in atlas metres. Hidden elevations and the backs of sheds are inferred.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';

const { white,cream,door,sash,drain,lamp,garage,porch,bed,siding } = frontage;
const west = [735.13,1986.89], east = [764.36,1986.31], green = [794.44,1986.28];
const strip = (path,width=1.02,material='concrete') => ({
  path,widths:Array.isArray(width) ? width : path.map(() => width),material,
});
const base = (height,floor,material='concrete',colour='#a7a59a') =>
  ({ floor,foundation:{ height,material,colour } });
const section = (c,w,d,angle,eave,ridge,datum,ridgeDir=angle,type='gable') =>
  ({ c,w,d,angle,eave,ridge,datum,ridgeDir,type,continuous:true,heading:'compass' });
const rectangle = (l,n,r,s) => [[l,n],[r,n],[r,s],[l,s]];
const homes = new Map();
function survey(id,camera,views,spec) {
  homes.set(id,{ ...spec, streetReference:{ street:'Herriman Street',camera,views } });
}
const vent = (face,u,y,w=.47,h=.32) =>
  ({ kind:'gable-vent',shape:'rect',face,u,y,w,h,colour:'#777a73' });
const board = (path,height,colour) => ({ kind:'board-fence',path,height,colour });

// Both original garage records cover mobile homes. The west record
// included the open side deck but truncated the body beyond the steps.
function shell(id,kind,front,l,n,r,s,eave,ridge,datum) {
  return { id,kind,front,src:'street-reference',name:'',storeys:1,height:eave,ridge,roof:'gable',
    poly:rectangle(l,n,r,s),roofParts:[section([(l+r)/2,(n+s)/2],s-n,r-l,0,eave,ridge,datum)] };
}
const trailers = new Map([
  [640794988,[760.31,1999.83,754.94,1999.92,758.7,2014.66,2.79,3.04,229.12]],
  [1042226868,[793.49,2002.58,790.1,2002.8,793.75,2014.11,2.72,2.84,229.45]],
]);
export function herrimanTrailer(b) {
  const record = trailers.get(b?.id);
  if (!record || b.kind !== 'garage' || b.fit || b.venue || b.door || b.workshop || b.style?.source === 'seen') return null;
  const [x,z,...bounds] = record;
  if (!b.poly?.some(([a,c]) => Math.hypot(a-x,c-z)<.08)) return null;
  return shell(b.id,'house',0,...bounds);
}

export function herrimanEastGarage() {
  return shell(810003102,'garage',Math.PI,770.22,1952.47,776.59,1959.41,2.64,3.74,230.51);
}
export function herrimanEastShed() {
  return shell(810003098,'shed',0,782.82,2001.65,786.63,2005.28,2.08,2.39,229.29);
}

// 3091: the tall gable over the porch ties back into a transverse ridge.
// Brown columns on brick piers, pale balusters, a glazed door with a
// narrow side light, twin sash on the right and the chimney just behind.
const chestnut = '#935f40';
const pier = { colour:'#874835',material:'brick',height:.72,width:.44,toGrade:true };
survey(363929615,west,[3091,3092,3094,3096],{
  style:{ ...siding('#e6e4d4','#b3a18a',chestnut),form:'bungalow',roof:'gable',roofMaterial:'shingle' },
  fit:{ ...base(.54,230.01),parts:[
    section([739.75,1973.71],9.66,7.42,1.565,3.39,5.38,229.64),
    section([739.71,1967.59],9.63,5.18,1.565,3.06,4.73,229.64),
  ] },
  amend:f => ['door','window'].includes(f.kind) ? {frame:white,casingColour:cream} : null,
  add:[sash(.196,.98,'#d4cbb6',.57,1.64), door(.523,white,.33), lamp(.447),
    sash(.608,.46,null,.6,1.57),sash(.747,.72,null,.42,1.71),sash(.838,.73,null,.42,1.71),
    porch(.144,.97,1.98,'gable',4,{ roofRise:1.91,roofTieIn:3.16,eaveDrop:.42,
      gableColour:'#e1d9bb',gableMaterial:'wood',postColour:'#ad8060',postWidth:.285,postBase:pier,
      railing:true,colour:'#b2a189',balusterColour:cream,stepAt:.564,stepRailColour:'#a59279',
      concreteColour:'#aba08d',treadWidth:1.42,chairs:[{at:.186,angle:.16,colour:'#925b41'},
        {at:.73,angle:-.21,colour:'#554639'}] }),
    drain(.017),drain(.99),
    sash(.247,1.03,null,.79,1.19,'left'),sash(.657,.89,'#aa8468',.8,1.33,'left'),
    sash(.196,.94,'#a78665',.74,1.37,'right'),sash(.724,1.03,null,.91,1.19,'right'),
    sash(.665,1.62,null,.8,1.13,'back'),
    { kind:'chimney',pos:[739.29,1974.22],datum:229.64,height:6.27,w:.61,d:.57,
      material:'brick',colour:'#a35c45',capColour:'#b2876d' }],
  planting:[bed(.334,2.8,.71,3,'#dbc294',2.46),bed(.856,1.95,.73,3,'#b3534c',2.43)],
  // The second car in 3091 sits on the far side of the bungalow.
  parked:[[93015,747.8,1975.67,-.035,'car',0x8a2530,'sedan2000']],
  driveway:strip([[747.84,1984.17],[747.62,1979.66],[747.37,1972.53],[747.18,1969.39]],
    [3.23,3.48,3.57,3.42],'gravel'),
  entryWalk:strip([[740.68,1984.1],[740.79,1981.4],[740.83,1980.09]],1.19),
  // 3091 shows the porch unobstructed. This isolated return is in its bed.
  remove:[[737.5,1980.5,14.431,3]],
});

// 3092 and 3096 show the dark shuttered west windows. The long view back
// from 3102 reveals the second ridge, smaller porch peak and east lean-to.
const shutter = '#323738';
survey(713129613,east,[3096,3102,3092],{
  style:{...siding('#e0e1d7','#82796a'),form:'bungalow',roof:'gable',roofMaterial:'shingle'},
  fit:{...base(.56,229.96,'block','#a4a193'),parts:[
    section([761.46,1967.25],15.13,8.5,3.11,3.11,5.03,229.61),
    section([761.53,1970.34],7.72,8.47,3.11,3.12,5.38,229.61,1.54),
  ]},
  add:[sash(.226,1.94,shutter,.83,1.12),vent('front',.469,3.31,.93,.41),
    door(.682,'#684d39',.77),lamp(.607),sash(.854,.87,null,.79,1.21),
    porch(.48,.959,1.72,'gable',2,{ roofRise:1.37,roofTieIn:1.97,eaveDrop:.19,
      gableColour:'#ddded0',gableMaterial:'siding',postBase:{...pier,width:.5},postWidth:.194,
      colour:white,postColour:white,concreteColour:'#a39d8d',treadWidth:1.31,stepAt:.45,
      chairs:[{at:.785,out:.91,angle:-.22,colour:'#844032'}] }),
    drain(.026),drain(.983),
    sash(.218,.89,shutter,1.08,.91,'left'),sash(.388,.9,shutter,1.08,.91,'left'),
    sash(.759,.93,shutter,.87,1.14,'left'),
    sash(.265,1.16,shutter,.79,1.41,'right'),vent('right',.296,3.59,.52,.49),
    sash(.66,.62,null,1.13,.82,'right'),sash(.752,.59,null,1.13,.82,'right'),
    {kind:'service-meter',face:'right',u:.899},sash(.418,1.21,null,1.03,.92,'back'),
    {kind:'awning',poly:[[758.93,1959.91],[765.37,1959.56],[765.27,1956.42],[759.09,1956.63]],
      plane:{origin:[765.36,1959.55],elevation:232.55,gradient:[.001,.15]},
      trim:'#c0baac',roofColour:'#988b75',supports:[[765.13,1956.62],[759.28,1956.81]]}],
  planting:[bed(.541,1.25,.62,4,'#e5b477',2.09)],
  entryWalk:strip([[762.88,1983.62],[763.09,1981.14],[763.12,1977.1]],1.07),
  // 3096 shows grass beside the west wall and 3102 a clear east drive and lawn.
  remove:[[756.5,1970.5,10.701,2],[766.5,1962.5,10.182,1.5],[775.5,1979.5,16.994,6]],
  lawn:[750.32,1975.14,793.04,1980.44,1.28],
});

survey(810003102,green,[3102],{
  kind:'garage',style:{wall:'wood',wallColour:'#bebeb3',trim:'#626b62',roof:'gable',roofColour:'#77766d'},
  fit:{...base(.11,230.52),blankFaces:['right','back']},
  add:[{...garage(.254,2.68,'#c4c4ba'),panels:[4,5]},
    {...garage(.742,2.67,'#cacac2'),panels:[4,5]},drain(.017),drain(.979),lamp(.499),
    sash(.32,.97,null,1.09,.86,'left'), vent('front',.499,2.77,.39,.28)],
  driveway:strip([[769.39,1983.76],[769.09,1977.56],[768.82,1967.87],[772.86,1963.27],[773.37,1961.29],[773.37,1959.68]],
    [3.4,3.1,3.16,3.62,5.57,5.78],'gravel'),
  lawn:[772.44,1960.21,793.54,1979.61,1.56],
});

// The opposite end views (3087 and 3097) place the stair on the west
// gable. Three pairs of narrow windows face Herriman above the block base.
const pair = (u,w=1.65,y=1.06,h=1.05,face='front') =>
  ({ ...sash(u,w,null,y,h,face), panes:[2,2] });
survey(171197561,west,[3095,3087,3097],{
  style:{ ...siding('#e6e6d8','#7c756c'),roof:'gable',roofMaterial:'shingle',form:'ranch' },
  fit:{...base(.51,229.99,'block','#938e83'),blankFaces:['left']},
  add:[pair(.149),pair(.487,1.69),pair(.827,1.63),drain(.019),drain(.984),
    {kind:'service-meter',u:.341,face:'front'},
    door(.523,'#f0efdf',.74,'right'),lamp(.438,'right'),sash(.801,.98,null,.89,1.31,'right'),
    porch(.363,.687,1.55,'none',0,{ face:'right',railing:[0,.42],colour:'#595448',
      stepRailColour:'#5a554c',treadWidth:1.21,concreteColour:'#928d82' }),
    sash(.191,1.09,null,1.01,1.13,'back'),pair(.45,1.61,.91,1.2,'back'),sash(.83,.89,null,.97,1.21,'back')],
  driveway:strip([[727.92,1990.96],[728.14,1996.38],[728.49,2004.31],[728.77,2011.62]],
    [3.21,3.19,3.56,3.47],'gravel'),
  entryWalk:strip([[728.54,2004.18],[729.48,2004.2],[730.78,2004.28]],1.12),
  lawn:[730.91,1992.23,748.78,1998.31,1.03],
});

const mobile = (wallColour,roofColour,trim) => ({ wall:'metal',wallColour,roofColour,trim,form:'mobile',
  roof:'gable',roofMaterial:'metal',metalPanelWidth:.185,storeys:1 });
// Both mobile entries sit at the raised living floor above the metal skirt.
const atDeck = f => ['door','porch'].includes(f.kind) ? {floorOffset:.6} : null;

// 3099 and 3097. Sea-green fascia, shallow peak, weathered double sash,
// a tall privacy screen at the end of the deck and lattice skirting.
const sage = '#72816a';
survey(640794988,east,[3099,3097,3095],{
  style:mobile('#d3d6cc','#aaa9a0',sage),
  fit:base(.54,229.71,'metal','#797b68'),
  amend:atDeck,
  add:[pair(.496,1.96,.68,1.03),drain(.962),
    {kind:'cladding',face:'front',u0:.01,u1:.99,y0:2.545,y1:2.167,colour:'#a0a98c',material:'metal'},
    sash(.228,.9,null,.81,.98,'left'),door(.652,'#babaa9',.93,'left'),
    lamp(.591,'left'),pair(.811,1.7,.76,1.01,'left'),
    porch(.551,.988,2.38,'none',0,{face:'left',railing:true,colour:'#96704a',
      stepAt:.265,treadWidth:1.12,stepRailColour:'#82654c',deckColour:'#856e52',skirt:'lattice',
      skirtColour:'#73654c',chairs:[{at:.742,out:1.11,angle:-.18,colour:'#886644'}]}),
    board([[758.75,1999.97],[761.06,1999.97]],1.68,'#b38e66'),
    board([[761.06,1999.97],[761.06,2001.99]],1.68,'#aa8157'),
    sash(.184,.72,null,.9,.91,'right'),sash(.45,1.15,null,.89,.92,'right'),
    sash(.814,1.39,null,.79,1.04,'right'),pair(.466,1.67,.89,.96,'back'),
    {kind:'yard-shrub',c:[761.32,1999.45],width:1.19,height:.92,colour:'#60743e'}],
  driveway:strip([[753.49,1989.93],[753.14,1995.3],[752.52,2000.35],[752.27,2007.6]],
    [3.35,3.11,2.96,2.8],'gravel'),
  planting:[{ ...bed(.869,1.72,.61,4,'#aa9462',2.91),face:'left' }],
  trees:[[764.83,2004.31,5.32,2.74,3.06,2.23,108,1.23]],
  lawn:[750.28,1991.12,779.16,2016.26,1.35],
});

// The older trailer at the far edge of the lawn has an oxblood lower
// skirt and fascia. 295 shows its east doors and stair, 3098 the window
// toward the road with a dark strip of trim below the sill.
const oxblood = '#67423d';
survey(1042226868,east,[3098,295,296],{
  style:mobile('#d8d8d0','#9f9188',oxblood),
  fit:base(.4,229.96,'metal',oxblood),
  amend:atDeck,
  add:[{ ...sash(.516,1.33,null,.69,1.03),frame:'#554c46' },
    {kind:'cladding',face:'front',u0:.008,u1:.992,y0:1.074,y1:.615,colour:oxblood,material:'wood'},
    {kind:'cladding',face:'front',u0:.008,u1:.992,y0:2.499,y1:2.117,colour:oxblood,material:'metal'},
    sash(.185,.88,null,.79,.99,'left'),door(.438,'#dfd7c9',.92,'left'),
    lamp(.492,'left'),sash(.684,1.16,null,.79,1.02,'left'),
    porch(.319,.549,.93,'none',0,{face:'left',deckColour:'#8a694e',treadWidth:.96,skirtColour:'#604236'}),
    sash(.262,1.1,null,.91,.92,'right'),sash(.707,1.14,null,.91,.92,'right'),
    sash(.483,1.07,null,.86,1.05,'back'),drain(.029),drain(.974)],
  lawn:[780.3,1990.53,802.16,2015.22,1.48],
});

survey(810003098,east,[3098,295],{
  kind:'shed',style:{wall:'metal',wallColour:'#bdbeb4',trim:'#868985',roof:'gable',
    roofMaterial:'metal',roofColour:'#787970',metalPanelWidth:.21},
  fit:{...base(.08,229.46),blankFaces:['left','right','back']},
  add:[{kind:'door',face:'front',u:.525,w:1.18,h:1.82,colour:'#744b40',lites:0,
    glazedPanel:{sill:1.82,tint:.2}},vent('front',.5,1.97,.32,.18)],
});

export const herrimanBungalowIds = [...homes.keys()];
export function applyHerrimanBungalowFit(b,grounds) {
  // The double-wide keeps its east-south fit. 3104–3105 show a second
  // trunk beside the deck, in front of the surveyed crown at (819.5,2012.5).
  if (b?.id === 282559732 && b.kind === 'house' &&
      b.poly?.some(([x,z]) => Math.hypot(x-814.66,z-2010.14)<.08)) {
    grounds?.trees?.push([817.54,2007.52,15.62,5.45,0]);
    grounds?.profiles?.push([817.54,2007.52,15.62,5.45,6.1,4.55,115,4.53]);
  }
  const spec = homes.get(b?.id);
  if (!spec || b.kind !== (spec.kind ?? 'house') || b.fit || b.door || b.venue || b.style?.source === 'seen') return b;
  const fitted = applyStreetFit(b,spec);
  if (fitted === b) return b;
  if (spec.parked) grounds?.parked?.push(...spec.parked);
  if (spec.remove) grounds?.exclusions?.push(...spec.remove);
  if (spec.lawn) grounds?.lawns?.push({ bounds:spec.lawn.slice(0,4),spacing:spec.lawn[4] });
  for (const [x,z,h,r] of spec.trees ?? []) grounds?.trees?.push([x,z,h,r,0]);
  if (spec.trees) grounds?.profiles?.push(...spec.trees);
  return fitted;
}
