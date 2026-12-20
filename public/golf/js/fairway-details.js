// Chillicothe Street References 109–112, 3264, 3271–78, 3284 and 3305.
// Dimensions in map metres. MSDIS 2023 constrains the drive flares,
// setbacks and planting lines. Shaded returns and trim are estimates.
import {hasChillicotheCivicMap} from './civic-geometry.js';
import {frontage} from './neighborhood-photo-fits.js';
const {sash,lamp,drain,bed,garage,bush,cladding,cream,white}=frontage;
const shrub=(x,z,width,height,colour='#50662d')=>({kind:'yard-shrub',shape:'clipped',c:[x,z],width,height,colour});
const sites=new Map([
  // Both ends of the cream house face a driveway. The short deck and
  // red-leaved ornamental are on the east side. The deep hedge, low
  // planting bed and weathered fence are on the west service side.
  [269,{anchor:[-15.9,-307.3],views:[3274,3275,3277,3278],
    lawn:[-30.5,-304,9.45,-271.16],
    amend:f=>f.kind==='porch'?{postWidth:.177,railing:[.014,.881],balusterColour:'#2b2723'}:
      f.kind==='window'&&f.face==='right'?{shutters:'#43453f',projectingCasing:true}:
      f.kind==='garage-door'?{panels:[4,4],colour:'#e2dfd4'}:null,
    extra:[drain(.035,'left'),drain(.972,'left'),drain(.693,'right'),lamp(.493,'right'),
      shrub(-17.22,-283.83,2.4,1.16),shrub(-17.26,-285.2,1.81,1.09),
      shrub(-17.31,-291.3,1.2,.59,'#6a7934'),shrub(-1.71,-289.13,1.94,1.3),
      {kind:'board-fence',path:[[-17.49,-297.91],[-17.61,-307.13]],height:1.73,finish:'panel',colour:'#a69580'}],
    garden:[{...bed(.562,3.14,1.04,5,'#b24b38',.88),face:'left'}],
    trees:[[-.87,-287.71,4.26,1.81,1.78,1.93,28,1.4,'#7f3f36']]}],
  [272,{anchor:[-177.8,-295.3],views:[3271,3272],
    amend:f=>f.kind==='porch'?{u0:.478,u1:.742,depth:1.79,roofRise:.63,postWidth:.142}:
      f.kind==='door'?{colour:'#713836'}:null,
    extra:[{...cladding(.028,.978,'siding','#d9ceae',2.54),face:'right'},
      shrub(-151.69,-284.62,2.05,1.04),shrub(-149.65,-284.94,2.21,.87),
      shrub(-147.73,-285.11,2.12,.92)],
    trees:[[-142.58,-285.81,13.51,5.19,5.67,5.8,33,2.93,'#577438']]}],
  // Brick dormer house and long rising lawn above the drainage inlet.
  [273,{anchor:[21.3,-294],views:[3276,3284],lawn:[15.5,-294,75,-271.51],
    extra:[sash(.691,1.09,null,.84,1.18,'right'),sash(.847,1.01,null,.84,1.18,'right'),
      drain(.978,'right')],
    trees:[[36.79,-262.46,9.08,3.54,3.2,3.54,46,2.42,'#68843d']]}],
  [280,{anchor:[-469.3,-232],views:[109,110],lawn:[-499,-233.36,-464,-217.43],
    extra:[drain(.26,'left'),drain(.974,'left'),sash(.594,1.4,'#35413d',.83,1.31,'left'),
      sash(.774,1.36,'#35413d',.83,1.31,'left'),
      shrub(-496.04,-230.43,2.53,1.53),shrub(-495.91,-232.29,2.63,1.41,'#757a35'),
      shrub(-496.23,-235.04,2.71,1.84),shrub(-490.68,-226.95,1.89,.74,'#813e38')]}],
  [281,{anchor:[-293,-245.8],kind:'apartments',views:[3264,3305],
    lawn:[-306,-259.63,-260,-245.51],
    amend:f=>f.kind==='garage-door'?{panels:[8,4],colour:'#d1cab6'}:null}],
  // Oaklawn 112 shows three dormers on the porch side and four on
  // the long roof above the two bays. Preserve each measured centre
  // and ridge, bringing the fascia down to the first-storey heads.
  [285,{anchor:[-541.5,-209.8],views:[112],lawn:[-561.94,-220,-520,-204.14],
    parts:parts=>parts.map((p,i)=>({...p,eave:i===0?2.85:2.72})),
    amend:f=>f.kind==='dormer'?{w:1.58,wallHeight:1.45,windowHeight:1.02,windowWidth:.91,
        rise:.61,frontV:f.u<.4?6.94:2.13,ridgeDepth:1.89,colour:'#687788'}:
      f.kind==='garage-door'?{u:.561,w:4.77,windows:8}:
      f.kind==='lantern'&&f.face==='right'?{u:.382}:f.kind==='porch'?{postWidth:.145}:null,
    extra:[garage(.837,2.77,white,'right'),lamp(.737,'right'),drain(.973,'right'),
      {...sash(.666,1.35,null,4.13,1.54,'right'),gable:true,panes:[2,1],projectingCasing:true}]}],
  [290,{anchor:[-469.9,-174],views:[109,110,111],lawn:[-510,-205,-464,-185],
    amend:f=>f.kind==='garage-door'?{panels:[4,4],colour:white}:f.kind==='window'&&f.gable?{
      h:1.36,w:1.03,shutters:cream,projectingCasing:true}:null,
    extra:[drain(.148,'right'),drain(.751,'right'),lamp(.614,'right'),
      shrub(-487.95,-188.74,1.82,.98),shrub(-486.27,-188.63,2.01,1.25),
      shrub(-483.96,-188.68,2.39,1.18),shrub(-481.72,-188.51,1.89,.97),
      shrub(-479.82,-190.85,1.84,1.23,'#6a742e')],
    garden:[bush(.433,1.5,.67,'#577136',1.17),bed(.373,4.65,1.04,5,'#d29a83',1.32)]}],
]);

export function fitFairwayDetails(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const ids=new Set(),trees=[],lawns=[],props=[];
  course.buildings=course.buildings.map(b=>{
    const s=sites.get(b.id), fit=b.fit;
    if(!s||b.kind!==(s.kind??'house')||fit?.fairwayViews||!fit?.features?.length||
      b.poly?.[0]?.[0]!==s.anchor[0]||b.poly[0][1]!==s.anchor[1]||
      (s.parts&&fit.parts?.length!==2))return b;
    ids.add(b.id);
    if(s.lawn)lawns.push({bounds:s.lawn,spacing:1.19});
    if(s.trees)trees.push(...s.trees);
    const features=fit.features.map(f=>{
      const changes=s.amend?.(f);
      return changes?{...f,...changes}:f;
    });
    features.push(...(s.extra??[]));
    return {...b,fit:{...fit,fairwayViews:s.views,features,mailbox:false,
      ...(s.parts?{parts:s.parts(fit.parts)}:{}),planting:[...(fit.planting??[]),...(s.garden??[])]}};
  });
  if(!ids.size)return;
  if(ids.has(269)){
    // The box at the west drive is already surveyed. The dark inlet
    // and round cover at the east drive face the concrete service lane.
    props.push({type:'storm-inlet',x:7.64,z:-274.78,width:2.41,depth:1.28,views:[3277]});
  }
  if(ids.has(272))props.push({type:'light',x:-147.73,z:-270.38,heading:3.14,views:[3272]});
  if(ids.has(273))props.push({type:'light',x:53.52,z:-272.78,heading:3.14,views:[3276]});
  if(ids.has(281)){
    props.push({type:'mailbox',x:-280.91,z:-258.27,heading:0,views:[3305]});
    course.treeSpecies=[...(course.treeSpecies??[]),[-284.5,-252.5,'spruce'],[-268.5,-251.5,'spruce']];
  }
  // The wide curb returns in 109–112 and 3271 lie outside the straight
  // garage strips. Carry the concrete across the kerb at each mouth.
  const paving=[];
  const flare=(id,road,sections)=>{
    if(ids.has(id))paving.push({source:'fairway-details',kind:'driveway',road,sections,apron:true});
  };
  flare(285,18569042,[[[-521.42,-207.37],[-509.46,-211.82]],[[-523.92,-216.1],[-517.04,-220.81]]]);
  flare(290,18569042,[[[-508.02,-204.88],[-498.01,-207.73]],[[-505.22,-198.72],[-498.34,-200.77]]]);
  flare(280,18569042,[[[-477.51,-216.52],[-468.98,-216.72]],[[-477.19,-221.38],[-470.57,-222.05]]]);
  flare(272,18570550,[[[-188.28,-267.51],[-179.22,-267.62]],[[-186.7,-274.95],[-180.88,-274.96]]]);
  if(paving.length)course.frontagePavement=[...(course.frontagePavement??[]),...paving];
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props.map(p=>({...p,source:'fairway-details'}))];
  course.mownLawns=[...(course.mownLawns??[]),...lawns];
  course.photoTrees=[...(course.photoTrees??[]),...trees.map(t=>[...t.slice(0,4),0])];
  course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...trees];
}
