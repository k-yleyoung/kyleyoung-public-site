// The two blocks north of Arcadia. The view numbers identify the local
// Chillicothe Street References, with the camera given in core-map metres.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';

const { brick, siding, cream, coal, white, door, sash, picture, porch, garage, bush, bed, row, drain, lamp } = frontage;
const doniphan = 'Doniphan Street', fairview = 'Fairview Drive';
const end = [-56.14,-592.34];
const split = [-143.96,-555.32];
const hedge = (u,w,h,out) => ({ kind:'hedge', u, w, h, out, colour:'#485926' });
const keepWindow = f=>f.kind==='window';
const dark = '#3e342b';
const edge = '#ccc0a7';
const homes = new Map([
  // Broken Arrow opposite the end of Fairview. Matching timber stairs,
  // two garage doors below the clapboard and a chimney on either end.
  [171, {
    anchor:[-163,-634.9], street:'Broken Arrow Road', camera:[-140.07,-612.12], views:[3318],
    style:brick('#8c6249','#746659',edge),
    keep:keepWindow,
    amend:f=>f.kind==='window' ? {frame:cream,panes:[2,1]} : null,
    add:[
      {kind:'cladding',face:'front',u0:0,u1:1,material:'siding',colour:'#968371',y0:1.48,y1:5.76},
      ...[.434,.567].map(u=>garage(u,2.53,'#c1ab92')),
      ...[.245,.761].flatMap(u=>[
        {...door(u,'#324344',.37),floorOffset:1.03},lamp(u-.043),
        porch(u-.059,u+.059,1.22,'shed',0,{floorOffset:1.03,stepRails:true,stepRailColour:'#a28963',
          colour:edge,treadWidth:1.78,datum:233.76,eave:3.82,roofRise:.75}),
      ]),
      ...[.019,.978].map(u=>({kind:'chimney',u,at:'ridge',material:'brick',colour:'#8a6147',w:1.01,d:.84})),
      drain(.009),drain(.991),
    ],
    planting:[hedge(.09,3.57,.86,1.23),hedge(.915,3.53,.93,1.31),
      bed(.816,1.66,1.51,6,'#dc9742',1.59),bush(.824,1.02,.93,'#677731',1.47)],
  }],
  // Twin brick gables with round louvres. The open left bay is shaded
  // all the way to the back, the other has an ivory sectional door.
  [180, {
    anchor:[-34.4,-590], street:doniphan, camera:end, views:[3331,3335,3338,3343],
    style:brick('#966d50','#796d5c',cream),
    amend:f=>{
      if (f.kind==='garage-door' && f.u<.75)
        return {openDepth:4.21,wallAt:[-34.4,-583.69],soffitDepth:.45,shelving:true};
      if (f.kind==='garage-door') return {colour:cream};
      if (f.kind==='door') return { colour:'#f0eae1',glazedPanel:{sill:.16,tint:.18} };
      if (f.kind==='cladding') return {colour:'#e3d9c7'};
      if (f.kind==='porch') return {roof:'flat',columns:2,postTrim:false,colour:white};
      if (f.kind==='window' && f.gable) return {w:.57,h:.57};
      return null;
    },
    add:[lamp(.615),lamp(.748),lamp(.914),drain(.012),drain(.987),
      sash(.32,.77,null,.78,1.22,'right'),sash(.61,.77,null,.78,1.22,'right')],
    planting:[hedge(.193,8.68,1.11,1.28),bed(.518,3.83,1.41,6,'#dfb55d',2.09),
      ...row([.545,.582],.94,.72,'#596533',2.21)],
  }],
  [182, {
    anchor:[-81.5,-577.9], street:doniphan, camera:end, views:[3333,3339,3341,3345],
    style:brick('#986e52','#6e6355','#d4cabe'),
    amend:f=>f.kind==='garage-door' ? {colour:'#5b3c31',panels:[4,4]}
      : f.kind==='porch' ? {roof:'flat',postWidth:.204,postTrim:false} : null,
    add:[lamp(.042),lamp(.208),lamp(.361),drain(.023),drain(.974),
      {...picture(.453,1.68,1.36,.61,'left'),style:'picture',panes:[2,1]},
      door(.72,'#e4ded3',.9,'left'),drain(.961,'left')],
    planting:[bed(.61,5.81,1.47,7,'#d9a964',1.07),
      ...row([.389,.557,.624,.77,.904],1.39,.92,'#536536',1.23),
      ...row([.14,.31,.79],1.41,.87,'#485c2c').map(p=>({...p,face:'left'}))],
  }],
  // West-facing steps under the low hip on the Arcadia corner.
  [217, {
    anchor:[-21.2,-498.5], street:doniphan, camera:[-55.75,-501.26], views:[3236,3329],
    style:brick('#83654b','#65564b','#4d4031'),
    keep:()=>false,
    add:[
      {...garage(.15,5.05,dark,'front',4.25),wallAt:[-35.83,-482.85],shelving:true},
      lamp(.028),lamp(.268),picture(.334,1.89),door(.501,'#392b21',.39),lamp(.459),
      ...[.683,.854].map(u=>sash(u,1.42,null,.84,1.17)),
      porch(.415,.575,1.64,'flat',3,{postTrim:false,colour:dark}),
      {...picture(.66,2.1,.8,1.3,'left'),style:'picture',panes:[3,1],frame:dark},
      // 3329: the open porch stands in the south-west corner, behind the bedrooms.
      door(.7,dark,.54,'back'),{...picture(.88,1.7,.76,1.31,'back'),style:'picture',panes:[3,1],frame:dark},
      porch(.64,.99,3.2,'shed',4,{face:'back',postWidth:.18,colour:'#513c28',postTrim:false,railing:true,roofRise:.45,roofColour:'#65564b',deckColour:'#8a4a3a'}),
      sash(.3,1.18,null,.76,1.2,'back'),drain(.985,'left'),drain(.98),
      {kind:'chimney',at:'ridge',u:.355,material:'brick',w:1.1,d:.86,colour:'#88674b'},
    ],
    planting:[...row([.058,.153,.236,.337,.678,.872],1.59,1.26,'#42502c',1.24).map(p=>({...p,face:'left'})),
      ...row([.629,.699,.787,.901],1.42,.75,'#4c582a'),bush(.329,1.83,2.15,'#435524',1.73)],
  }],
  [184, {
    anchor:[-171.3,-589.6], street:fairview, camera:[-140.07,-612.12], views:[3319,3326],
    style:brick('#975e45','#776d59',cream),
    amend:f=>f.kind==='garage-door' ? {colour:'#deceb8'} : null,
    add:[lamp(.666),lamp(.938),drain(.015),drain(.988),sash(.328,.93,null,1.12,.98,'right'),
      {kind:'board-fence',height:1.62,colour:'#825637',path:[[-165.14,-598.05],[-173.69,-598.32]]}],
    planting:[hedge(.174,4.97,.87,1.23),bush(.636,1.97,1.34,'#374930',1.46),
      bush(.972,1.85,1.65,'#455528',1.51),
      ...row([.148,.34,.532,.712],2.17,1.45,'#46362c',1.16).map(p=>({...p,face:'right'}))],
  }],
  // White split level. The two basement openings are divided by a
  // light pier. Keep both doors below the upstairs window sills.
  [196, {
    anchor:[-115.1,-565.5], street:fairview, camera:split, views:[3320,3323],
    style:siding('#e6e5de','#373735',coal),
    keep:f=>f.kind!=='garage-door',
    amend:f=>f.kind==='door' ? {colour:'#252431'} :
      f.kind==='porch' ? {stepRailColour:'#292729',colour:'#272529',railing:[.04,.63]} : null,
    add:[...[.672,.861].map(u=>({...garage(u,2.71,'#302c30'),panel:'flush'})),
      {...lamp(.769),y:1.75},drain(.012),drain(.987),drain(.965,'right')],
    planting:[bed(.188,3.67,.87,7,'#aa6278',1.89)],
  }],
  [198, {
    anchor:[-174.2,-547.2], street:fairview, camera:split, views:[3321,3322,3326],
    style:siding('#d5c9b1','#8e795e',cream),
    keep:f=>!['cladding','door','porch'].includes(f.kind),
    add:[
      {kind:'cladding',face:'front',u0:.392,u1:.997,material:'brick',colour:'#a17459',y0:-.31,y1:3.72},
      {kind:'door',face:'right',u:.17,w:.94,h:1.96,style:'round-arch',colour:'#624637',
        archColour:'#92664a',wallAt:[-160.356,-555.848]},
      porch(.121,.224,1.24,'none',0,{face:'right',treadWidth:1.42}),
      drain(.013),drain(.479),drain(.986),lamp(.957),
      ...[.288,.516].map(u=>sash(u,1.07,null,1.12,.93,'left')),
    ],
    planting:[bed(.277,6.36,1.14,7,'#c78f64'),...row([.104,.266,.411],.79,.48,'#52632e',.92)],
  }],
  [206, {
    anchor:[-168.1,-515.9], fit:{outlineWalls:false}, street:fairview, camera:[-143.56,-525.11], views:[3321,3326,3327],
    amend:f=>f.kind==='garage-door' && f.openDepth ? {shelving:true} : null,
    add:[lamp(.686),drain(.014),drain(.991),sash(.613,.99,null,1.05,1.02,'right')],
    planting:[bed(.222,4.53,1.06,7,'#edcd89'),...row([.092,.209,.298],1.46,1.04,'#496025',1.04)],
  }],
]);

// These approaches originally ended in the old sidewalk mask. Keep the
// end sections square to the garage and carry each flare to road grade.
const drivePaths = new Map([
  [171,[[-150.52,-612.21],[-150.84,-617.99],[-151.54,-622.67],[-151.43,-625.14]]],
  [180,[[-49.94,-581.42],[-45.3,-581.4],[-39.25,-582],[-34.64,-582.2]]],
  [184,[[-148.37,-592.94],[-151.29,-593.17],[-154.4,-593.13],[-157.45,-592.99]]],
  [196,[[-139.77,-551.63],[-137.57,-551.68],[-133.06,-553.11],[-126.57,-552.99]]],
  [206,[[-148.65,-532.41],[-151.31,-532.39],[-154.66,-532.28],[-157.17,-532.22]]],
  [217,[[-35.55,-470.23],[-35.58,-473.21],[-35.83,-479.86],[-35.79,-482.6]]],
]);

export function fitFairviewDoniphan(course) {
  if (!hasChillicotheCivicMap(course) || !course.buildings) return;
  const applied = new Set();
  course.buildings=course.buildings.map(b=>{
    const spec=homes.get(b.id);
    if (!spec || b.kind!=='house' || b.fit?.streetReference || !b.roofParts?.length ||
      b.poly?.[0]?.[0]!==spec.anchor[0] || b.poly[0][1]!==spec.anchor[1]) return b;
    const { street,camera,views }=spec;
    const fitted=applyStreetFit(b,{...spec,streetReference:{street,camera,views}});
    if (fitted===b) return b;
    applied.add(b.id);
    const path=drivePaths.get(b.id);
    return path && b.driveway?.widths?.length===path.length ?
      {...fitted,driveway:{...b.driveway,path}} : fitted;
  });
  if (!applied.size || !course.roads) return;
  // The newer views show saplings, shrubs and open grass in place of
  // several mature street trees from the 2020 scan. Keep the back rows.
  if (applied.has(180) && applied.has(217)) {
    course.photoTreeExclusions=[...(course.photoTreeExclusions??[]),
      [-43.5,-591.5,12.957,6.5],[-39.5,-596.5,13.051,4.5],
      [-41.5,-570.5,12.416,6.5],[-63.5,-529.5,9.87,5.5],
      [-61.5,-525.5,10.549,4],[-62.5,-518.5,10.174,4.5],
      [-44.5,-489.5,12.232,6],[-45.5,-483.5,11.832,5]];
    const trees=[
      [-42.82,-589.61,3.98,1.29,1.32,1.17,18,1.43,'#627c3b'],
      [-41.77,-568.34,3.64,1.52,1.64,1.52,65,1.19,'#637735'],
      [-43.77,-492.09,3.91,1.12,1.34,1.09,84,1.07,'#60833b'],
      [-44.61,-486.74,4.29,1.44,1.59,1.32,7,1.17,'#497732'],
      [-67.65,-531.43,2.71,1.05,1.11,.96,45,1.83,'#678632'],
    ];
    course.photoTrees=[...(course.photoTrees??[]),...trees.map(p=>[...p.slice(0,4),0])];
    course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...trees];
    const pole={type:'pole',x:-59.1,z:-566.28,heading:.01,source:'doniphan',views:[3333,3338,3339]};
    course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),pole,
      {...pole,type:'light',mount:'pole',heading:Math.PI/2}];
  }
  const lawns=[], grass=[];
  course.roads=course.roads.map(r=>{
    const east=r.id===18569725 && r.name===doniphan && applied.has(180) && applied.has(182);
    const west=r.id===18570088 && r.name===fairview && applied.has(196) && applied.has(198);
    if ((!east && !west) || r.sidewalkPaths) return r;
    // Leave room at both ends for Arcadia and the Broken Arrow junction.
    const pts=east ? [[-53.04,-471.7],[-53.4,-506.1],[-52.7,-550],[-53.2,-595.6]]
      : [[-143.8,-471.7],[-144.6,-496.9],[-144.1,-594.5],[-143.8,-604.4]];
    for (const side of [-1,1]) grass.push({sections:pts.map(([x,z])=>
      [r.width/2+.2,8.1].map(d=>[x+side*d,z]))});
    lawns.push(east ? {bounds:[-75,-598,-32,-470.3],spacing:1.18} :
      {bounds:[-160,-600,-124,-470.3],spacing:1.32});
    return {...r,sidewalk:'none'};
  });
  course.frontageGrass=[...(course.frontageGrass??[]),...grass];
  course.mownLawns=[...(course.mownLawns??[]),...lawns];
}
