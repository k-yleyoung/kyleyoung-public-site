// Country Club and Fairway, looking north from the course. View IDs are
// from Chillicothe Street References. Camera and wall positions are metres.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';

const { brick, siding, cream, coal, white, door, sash, picture, porch, garage, bush, bed, row,
  drain, lamp, cladding } = frontage;
const club = 'Country Club Drive', fairway = 'Fairway Street';
const corner = [-242.58,-267.06];
const hedge = (u,w,h,out) => ({kind:'hedge',u,w,h,out,colour:'#52642e'});
const side = (face,features) => features.map(f=>({...f,face}));
const chimney = (u,colour) => ({kind:'chimney',u,at:'ridge',material:'brick',colour,w:1.05,d:.76});
const panel = (a,b) => ({kind:'board-fence',finish:'panel',height:1.81,colour:'#d6d3c5',path:[a,b]});
const officeSash = (u,y) => ({...sash(u,1.14,undefined,y,y>3?1.51:1.17),panes:[3,4],frame:'#c5c1aa'});
const portico = (level,start,end) => side('right',[
  porch(start,end,3.58,'gable',4,{floorOffset:level,colour:white,postWidth:.21,roofRise:1.42,
    gableColour:white,gableFill:true,treadWidth:4}),
  {...door(.5,white,.19),w:1.78,double:true,floorOffset:level},
  ...[.094,.216,.761,.91].map(u=>officeSash(u,level+1.02)),
]);
const sites = new Map([
  // The long brick face looks diagonally towards the junction. From
  // Country Club the return is pale siding, with a separate service door
  // beside the garage. Keep the service point and the original land use.
  [274,{
    anchor:[-273,-284],kind:'hospital',street:club,camera:corner,views:[3260,3263,3265],
    front:3*Math.PI/4,
    style:{...brick('#a16b50','#747476',cream),form:'ranch',roof:'hip'},
    fit:{noSign:true,floor:238.61,parts:[{c:[-257.5,-288],w:27.6,d:16.3,angle:Math.PI/4,
      heading:'compass',ridgeDir:Math.PI/4,type:'hip',datum:238.61,eave:2.81,ridge:5.24}]},
    add:[
      drain(.008),sash(.144,2.72,coal,.87,1.4),
      cladding(.272,.642,'siding','#dedace',2.82),
      porch(.27,.65,1.42,'shed',4,{roofRise:.35,datum:238.61,eave:2.45,postWidth:.118,
        railing:[.01,.57],deckColour:'#bbb4a3',colour:white}),
      {...picture(.41,3.92,.24,1.98),panes:[5,1]},door(.561,'#623032',.97),lamp(.598),
      sash(.854,2.74,coal,.87,1.4),drain(.991),chimney(.425,'#815541'),
      ...side('right',[
        cladding(0,1,'siding','#dfddd6',2.82),drain(.014),
        garage(.235,5.15,'#dfdfda'),lamp(.419),door(.465,white),
        sash(.714,1.56,coal),drain(.986),
      ]),
    ],
    planting:[
      ...row([.067,.196,.246],1.51,.84,'#4c632d'),
      hedge(.721,3.28,.9,.92),bush(.653,1.26,1.32,'#587831',1.68),
      bush(.967,1.74,1.13),
      bed(.495,3.6,2.94,4,'#d6b76d',6.05),bush(.495,1.88,1.47,'#678039',6.05),
      ...side('right',[bush(.855,1.53,1.77)]),
    ],
    driveway:{path:[[-239.42,-298.57],[-240.67,-298.57],[-241.77,-297.84],[-244.58,-295.02]],
      widths:[7.13,6.59,6.06,5.57],material:'concrete'},
  }],
  // Pale vinyl privacy panels enclose the north side. Only one double
  // bay on the Country Club return opens onto the cross drive.
  [271,{
    anchor:[-223.9,-303.5],kind:'apartments',street:club,camera:corner,views:[3261,3266,3271],
    style:brick('#976d58','#595a5a','#dfdacb'),
    keep:f=>f.kind!=='garage-door',
    amend:f=>f.kind==='porch'?{roof:'main',columns:3,postWidth:.29,colour:'#c8b99a'}:
      f.kind==='cladding' && f.face==='left'?{colour:'#cec7af'}:null,
    add:[
      garage(.463,5.44,'#dcd7c4','left'),lamp(.272,'left'),lamp(.649,'left'),
      drain(.975,'left'),drain(.014),drain(.986),lamp(.878),
      ...side('back',[sash(.34,1.66),sash(.57,1.66),sash(.81,1.41)]),
      panel([-224.1,-297.97],[-229.85,-298.24]),panel([-229.85,-298.24],[-229.36,-308.14]),
      panel([-229.36,-308.14],[-194.38,-306.49]),panel([-194.38,-306.49],[-194.61,-302.12]),
    ],
    driveway:{path:[[-232.94,-294.99],[-229.73,-294.93],[-224.51,-294.81]],
      widths:[7.91,6.38,5.93],material:'concrete'},
  }],
  // From Fair Street the high western end has a nearly vertical first
  // roof slope. It ends after one bay. The lower wing continues east.
  [275,{
    anchor:[-315.7,-284.3],street:fairway,camera:[-321.37,-258.38],views:[3307,3502],
    style:{...brick('#955b41','#756e62',cream),roof:'mixed'},
    fit:{blankFaces:['left'],floor:236.17,parts:[
      {c:[-310.22,-286.89],w:9.12,d:8.89,angle:3.503,heading:'compass',ridgeDir:3.503,
        type:'gambrel',datum:236.17,eave:2.86,ridge:6.83,gambrelBreak:[.2,.8],
        gableColour:'#6f6459',gableMaterial:'siding'}, // the front is shingled like the slopes
      {c:[-299.33,-283.64],w:16.1,d:10.6,angle:1.932,heading:'compass',ridgeDir:1.932,
        type:'hip',datum:236.17,eave:2.86,ridge:5.4},
      {c:[-290.9,-281.47],w:2,d:8.7,angle:1.932,heading:'compass',ridgeDir:1.932,
        type:'flat',datum:236.17,eave:2.8,ridge:3},
    ]},
    add:[
      {...sash(.13,1.9,undefined,4.2,1.2),gable:true,panes:[3,1]},
      ...[[-314.37,-286.39],[-312.93,-290.18]].map(pos=>({
        kind:'skylight',pos,w:1.21,d:.36,rotation:1.932,
      })),
      drain(.014),lamp(.269),drain(.99),...side('left',[drain(.977)]),
    ],
  }],
  // A two-level brick office above the parking lot. Along Fairway the
  // rising ground hides all but two of the lower windows. The east side
  // has its entrance at the upper level, under a white triangular portico.
  [268,{
    anchor:[90.6,-311.6],kind:'hospital',street:fairway,camera:[95.87,-265.71],views:[3282,3283,3284,3286],
    style:{...brick('#8b5e48','#656469','#ddd5bb'),roof:'hip'},
    fit:{noSign:true,floor:236.34,parts:[{c:[101.7,-298.7],w:25.9,d:22,angle:3.137,ridgeDir:3.137,
      heading:'compass',type:'hip',datum:236.34,eave:5.99,ridge:9.03}]},
    add:[
      ...[.087,.221,.368,.514,.671,.823].map(u=>officeSash(u,3.98)),
      ...[.221,.368].map(u=>officeSash(u,1.04)),drain(.013),drain(.888),
      ...side('left',[
        ...[.069,.192,.318,.441,.568,.704,.91].map(u=>officeSash(u,3.98)),
        ...[.205,.314,.637,.742].map(u=>officeSash(u,1.04)),
        door(.112,cream,1.7),door(.5,white),door(.831,cream,1.7),lamp(.544),drain(.016),drain(.986),
      ]),
      ...portico(2.78,.323,.676),
    ],
  }],
  [261,{
    anchor:[92.6,-345.1],kind:'commercial',street:fairway,camera:[66.54,-265.50],views:[3282,3286],maxDistance:70,
    style:{...brick('#905e45','#656467','#dfd6bf'),roof:'hip'},
    fit:{floor:236.87,parts:[{c:[102.6,-332.1],w:25.9,d:20.2,angle:.007,ridgeDir:.007,
      heading:'compass',type:'hip',datum:236.87,eave:5.8,ridge:8.95}]},
    add:[
      ...[.103,.272,.452,.623,.807].map(u=>officeSash(u,3.77)),
      ...[.15,.288].map(u=>officeSash(u,.99)),
      ...side('left',[
        ...[.08,.222,.36,.508,.652,.795,.91].map(u=>officeSash(u,3.77)),
        ...[.225,.367,.63,.779].map(u=>officeSash(u,.98)),
        door(.107,cream),door(.517,white),lamp(.557),door(.906,cream),drain(.018),drain(.982),
      ]),
      ...portico(2.58,.363,.64),{...door(.832,cream,.24,'right'),floorOffset:2.58},
    ],
  }],
  [272,{
    anchor:[-177.8,-295.3],street:fairway,camera:[-148.67,-263.35],views:[3271,3272],
    style:brick('#96694e','#887967','#e5d7b6'),
    amend:f=>f.kind==='porch'?{roof:'shed',roofRise:.43,postWidth:.16,soffit:true,columns:4}:
      f.kind==='garage-door'?{windows:7,panels:[7,4]}:null,
    add:[drain(.013),drain(.986),lamp(.674),lamp(.357,'left'),lamp(.827,'left'),
      chimney(.658,'#82513e'),sash(.44,1.35,undefined,.9,1.15,'right')],
    planting:[bush(.059,1.56,.76),hedge(.212,4.12,.83,1),bush(.349,1.53,1.24,'#723d33'),
      bed(.402,3.8,1.21,6,'#d89c6b'),bush(.596,1.28,.71,'#638238',1.92),
      bed(.854,4.91,1.21,7,'#d4bf85'),...row([.826,.892,.954],1.41,.78)],
  }],
  [269,{
    anchor:[-15.9,-307.3],street:fairway,camera:[2.03,-264.47],views:[3274,3275,3277,3278],
    style:siding('#dddcd2','#908576',cream),
    amend:f=>f.kind==='porch'?{colour:'#956542',balusterColour:'#292a26',deckColour:'#885839',
      postWidth:.15,stepRails:true}:null,
    add:[drain(.013),drain(.754),lamp(.202,'right'),lamp(.7,'left')],
  }],
  [273,{
    anchor:[21.3,-294],street:fairway,camera:[2.03,-264.47],views:[3276,3284],
    style:brick('#a37960','#68676b','#e8e2d4'),
    amend:f=>f.kind==='dormer'?{quoinColour:'#e0d6c5',colour:'#a37960'}:null,
    add:[drain(.013),drain(.989),drain(.56,'left'),drain(.958,'left')],
    planting:[...row([.064,.119,.166],1.84,1.11),hedge(.422,9.12,.84,1.14),
      ...row([.694,.774,.887,.943],1.91,1.06),
      ...side('left',[bush(.587,1.32,.64),bush(.795,1.37,.52),bush(.942,1.45,.77)])],
  }],
  // The upper window is set back on a separate wall above the north
  // porch roof. Preserve the measured courtyard and all six roof pieces.
  [281,{
    anchor:[-293,-245.8],kind:'apartments',street:fairway,camera:[-293.73,-265.24],views:[3264,3305],
    style:siding('#c5bba4','#756f65','#dcd5c8'),
    amend:f=>f.kind==='window'?{shutters:'#50453a'}:f.kind==='garage-door'?{colour:'#bdb399'}:null,
    add:[
      {...sash(.763,1.91,'#3e413b',4.49,1.12),wallAt:[-285.65,-243.98]},
      lamp(.283),lamp(.516),lamp(.68),drain(.012),drain(.984),
      ...side('left',[sash(.236,1.51,coal,.73,1.1),picture(.572,2.65,.65,1.18),sash(.829,1.86,coal,.72,1.1)]),
    ],
    planting:[hedge(.777,3.58,.8,.92),bush(.943,1.74,1.06,'#48632c',3),
      ...side('left',[bush(.132,1.61,.84),bed(.473,4.15,1.54,6,'#d89a85'),
        bush(.547,1.47,1.39),bush(.692,1.45,.91),hedge(.865,3.68,.74,1.08)])],
  }],
  [289,{
    anchor:[-281,-204.6],street:club,camera:[-233.72,-171.84],views:[3268,3270],
    style:siding('#a4a58c','#7a7365','#ece8d8'),
    amend:f=>f.kind==='window'&&f.u<.2?{w:3.4,panes:[3,2]}:f.kind==='porch'?
      {roof:'shed',roofRise:.38,columns:2,postWidth:.146,soffit:true}:null,
    add:[drain(.014),drain(.99),lamp(.487),lamp(.84),lamp(.987)],
    planting:[hedge(.162,4.08,.67,1.05),bush(.364,1.36,1.1),bush(.415,1.41,.71),
      bed(.713,5.34,1.38,8,'#cd7d62'),...row([.687,.745,.78],1.38,.81)],
  }],
]);
// These paths already reached the correct lots. The bend at 275 must
// pass between two mature trunks, and the last two aprons end just shy
// of the walls so even their outer corners stay out of the foundations.
const drives = new Map([
  [275, {path:[[-285.64,-266.69],[-285.02,-272.21],[-285.16,-279.3],[-285.47,-286.2],
    [-288.4,-289.4],[-293.7,-290.8],[-298.5,-291.7]],widths:[6.4,5.34,5.45,5.2,5.5,5.3,4.9]}],
  [289, {path:[[-239.34,-205.13],[-242.05,-205.05],[-247.1,-204.67],[-253.1,-203.67],
    [-259.3,-202.25],[-265,-201.79],[-270.16,-201.62]],widths:[6.7,5.15,5.6,6.87,8.55,6.24,5.68]}],
  [301, {path:[[-239.01,-160.5],[-244.6,-160.35],[-255.8,-160.41],[-269.7,-160.18],
    [-278.9,-158.61],[-282.31,-158.61]],widths:[6.45,4.85,4.85,4.9,5.1,6.45]}],
]);

// Across the second drive in 3269–70, only the detached garage, the
// shuttered end and the planted edge of the walk are clear at this distance.
function southDrive(b) {
  const house=b.id===301;
  const fit=b.fit;
  if (!fit?.features || fit.streetReference || fit.yardReference) return b;
  const yardReference={street:club,camera:[-233.72,-171.84],views:[3269,3270]};
  if (house && b.kind==='house' && b.poly[0][0]===-279.105 && b.driveway?.path?.length===6) {
    return {...b,driveway:{...b.driveway,...drives.get(301)},fit:{...fit,yardReference,
      features:fit.features.map(f=>f.kind==='window' && f.u>.75?{...f,shutters:'#543334',projectingCasing:true}:f)
        .concat(drain(.985),lamp(.39)),
      planting:[...(fit.planting??[]),bush(.682,1.75,1.48),bush(.77,1.62,.8),bed(.919,2.97,1.02,4,'#d9a376')]}};
  }
  if (!house && b.kind==='garage' && b.poly[0][0]===-290.838) {
    return {...b,fit:{...fit,yardReference,features:fit.features.map(f=>f.kind==='garage-door'?
      {...f,colour:'#cbbda5',panels:[8,5]}:f).concat(lamp(.14),lamp(.869),drain(.026),drain(.972))}};
  }
  return b;
}

const trees = [
  [274,[-255.32,-273.51,2.52,1.24,1.36,1.1,28,1.12,'#84483d']],
  [271,[-230.28,-303.12,6.38,2.76,2.94,2.33,12,1.21,'#69504c']],
  [271,[-201.34,-276.95,7.41,2.49,2.74,2.29,24,1.12,'#729139']],
  [272,[-178.26,-281.55,5.14,2.04,2.22,1.86,14,1.51,'#557832']],
  [281,[-291.73,-251.82,3.78,1.32,1.61,1.17,55,1.11,'#53762d']],
  [289,[-261.47,-195.19,4.11,1.78,1.84,1.63,24,1.07,'#865339']],
  [301,[-261.73,-148.33,5.65,2.19,2.34,1.97,28,1.48,'#80513b']],
];
const fixtures = [
  [271,{type:'park-drive-goal',x:-226.65,z:-291.08,heading:.04,views:[3261]}],
  [271,{type:'mailbox',x:-231.03,z:-290.16,heading:-1.55,views:[3266]}],
  [269,{type:'hydrant',x:5.1,z:-275.38,heading:3.13,views:[3277]}],
  [268,{type:'hydrant',x:140.7,z:-276.61,heading:3.13,views:[3286]}],
  [268,{type:'light',x:115.53,z:-274.74,heading:3.13,views:[3282]}],
];
const lawns = [
  [275,[-321.6,-292,-280,-265.86]], [274,[-275,-306.45,-239.54,-267.23]],
  [271,[-232.39,-307,-187.28,-267.5]], [272,[-187.28,-290,-143,-268.61]],
  [289,[-270.25,-208.56,-239.02,-166.4]], [301,[-282.42,-164.21,-239.29,-151.1]],
];

export function fitFairwayFronts(course) {
  if (!hasChillicotheCivicMap(course) || !course.buildings) return;
  const applied = new Set();
  course.buildings = course.buildings.map(b=>{
    if (b.id===301 || b.id===295) {
      const fitted=southDrive(b);
      if (fitted!==b) applied.add(b.id);
      return fitted;
    }
    const spec=sites.get(b.id);
    if (!spec || b.kind!==(spec.kind??'house') || b.fit?.streetReference ||
      b.poly?.[0]?.[0]!==spec.anchor[0] || b.poly[0][1]!==spec.anchor[1]) return b;
    const {street,camera,views}=spec;
    const fitted=applyStreetFit(b,{...spec,streetReference:{street,camera,views,...(spec.maxDistance?{maxDistance:spec.maxDistance}:{})}});
    if (fitted===b) return b;
    if (b.id===281) {
      if (b.fit?.parts?.length!==6 || !Number.isFinite(b.fit.parts[4].wallBase)) return b;
      fitted.fit.parts=b.fit.parts.map((p,i)=>i===4?{...p,stepWalls:true}:p);
    }
    const drive=drives.get(b.id);
    if (drive && b.driveway?.path?.length===drive.path.length) fitted.driveway={...b.driveway,...drive};
    applied.add(b.id);
    return spec.front===undefined ? fitted : {...fitted,front:spec.front};
  });
  if (!applied.size) return;
  // The nearest-road projection of two POIs put freestanding signs in
  // the lawn and over the slope. Retain both destinations on the map.
  if (course.places) course.places=course.places.map(p=>{
    const west=applied.has(274) && p.pos?.[0]===-239.2 && p.pos[1]===-282.3;
    const east=applied.has(268) && p.pos?.[0]===95.6 && p.pos[1]===-314.9;
    return west || east ? {...p,monument:false} : p;
  });
  const selected = rows=>rows.filter(([id])=>applied.has(id)).map(([,v])=>v);
  const crowns=selected(trees);
  course.photoTrees=[...(course.photoTrees??[]),...crowns.map(p=>[...p.slice(0,4),0])];
  course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...crowns];
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...selected(fixtures).map(p=>({...p,source:'fairway'}))];
  const bounds=selected(lawns);
  course.mownLawns=[...(course.mownLawns??[]),...bounds.map(bounds=>({bounds,spacing:1.34}))];
  course.frontageGrass=[...(course.frontageGrass??[]),...bounds.map(([l,t,r,b])=>({
    sections:[[[l,t],[l,b]],[[r,t],[r,b]]],
  }))];
}
