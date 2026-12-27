// Camera positions are metres on the Chillicothe map. Each view is the
// frame number in the June Chillicothe Street References survey.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';

const { brick, siding, cream, white, door, sash, picture, porch, garage, bush, row,
  drain, lamp, cladding } = frontage;
const side = (face,features) => features.map(f=>({...f,face}));
const noGlass = {blankFaces:['front','right','back','left'],noSign:true};
const stone = '#93877c', burgundy = '#652d31', green = '#425c50';
const sites = new Map([
  [36,{
    anchor:[-299,-1052.3],camera:[-294.94,-1065.7],views:[3587,3586,3573],
    style:siding('#d9c9ae','#746b61'),
    add:[
      door(.132,cream),lamp(.196),sash(.425,1.14,burgundy),sash(.832,1.14,burgundy),
      drain(.292),drain(.98),
      porch(.018,.258,2.07,'none',0,{colour:'#b69672',railing:[.06,.94]}),
      {kind:'chimney',u:.36,at:'ridge',material:'brick',colour:'#954733',w:.83,d:.71},
      ...side('right',[garage(.245,5.32,white),lamp(.386),door(.536,white,.24),
        cladding(.396,1,'brick','#89523c',.85),sash(.443,1.15,burgundy),
        picture(.685,2.96,.93,1.1),sash(.903,1.51,burgundy,1,1.09),drain(.018),drain(.985)]),
      ...side('left',[picture(.15,2.54),sash(.433,1.04),sash(.783,1.08)]),
    ],
    planting:side('right',[bush(.631,1.84,.58),bush(.782,1.44,.74)]),
  }],
  [88012003,{
    anchor:[-187.56,-1038.17],kind:'shed',camera:[-176.79,-1066.93],views:[3577],
    style:{...siding('#dad1be','#72675f'),trim:'#6a5245'},fit:noGlass,
    add:[door(.5,cream),garage(.42,2.5,'#6a5245','back'),{kind:'cladding',face:'left',u0:.16,u1:.34,y0:0,y1:2.05,colour:'#ecebe6',material:'siding'},drain(.94,'back')],
  }],
  [41,{
    anchor:[-69.7,-1041.6],camera:[-67.62,-1070.45],views:[3584,3585,3583],
    style:siding('#ddd6c7','#a58967'),
    add:[garage(.16,3.7,white),lamp(.28),drain(.022),drain(.968),
      cladding(.331,1,'brick','#86533a',.87),picture(.438,2.77,.95,1.2),
      door(.593,'#827a70',.18),lamp(.633),sash(.757,1.74,undefined,.99,1.12),sash(.926,1.3,undefined,.97,1.15),
      ...side('left',[door(.365,white),sash(.156,.93),lamp(.462)]),
    ],
    planting:row([.693,.798,.878],1.55,.55),
  }],
  [39,{
    anchor:[-23.8,-1045.9],camera:[-7.54,-1071.75],views:[3582,3583],
    style:siding('#bec9cc','#6d727a'),
    add:[sash(.108,1.69),door(.318,white,.16),lamp(.361),drain(.023),drain(.98),
      porch(.221,.414,1.53,'none',2,{railing:[.65,.985],colour:white}),
      picture(.527,2.42),garage(.759,2.73,white),garage(.897,2.73,white),lamp(.827),
      ...side('left',[sash(.199,1.35),sash(.424,1.33),sash(.673,1.12),drain(.94)]),
      ...[[-28.2,-1060.8],[-25.2,-1063.8]].map(end=>({
        kind:'board-fence',finish:'picket',colour:white,height:.92,path:[[-28.2,-1063.8],end],
      })),
      {kind:'yard-shrub',c:[-27.1,-1062.3],width:1.45,height:1.61,colour:'#425e37'},
    ],
    planting:[bush(.064,1.53,1.17),bush(.405,1.75,1.19,'#537237',2.27),bush(.58,1.89,.78)],
  }],
  [42,{
    anchor:[30.4,-1035.2],camera:[52.06,-1072.23],views:[3579,3581],
    style:siding('#dcded7','#676865'),
    add:[picture(.259,2.15),sash(.51,1.12),door(.71,white),lamp(.768),sash(.878,1.12),drain(.024),drain(.972)],
    planting:[bush(.25,2.64,1.31),bush(.879,1.46,.87)],
  }],
  // The steep upper gable sits behind the low roof over two garage bays.
  // Keep the surveyed peak and first-floor wall outline.
  [33,{
    anchor:[57.3,-1056.9],camera:[52.06,-1072.23],views:[3580,3578],
    style:{...siding('#c2c5c4','#55565b'),form:'two-storey',storeys:2},
    fit:{parts:[
      {c:[68.208,-1051.65],w:21.602,d:10.868,angle:1.554,ridgeDir:1.554,datum:231.314,
        type:'hip',eave:3.14,ridge:4.58,continuous:true},
      {c:[68.23,-1050.54],w:13.3,d:8.48,angle:1.554,ridgeDir:3.125,datum:231.314,
        type:'gable',eave:6.12,ridge:8.971,continuous:true,stepWalls:true,wallBase:234.44},
    ]},
    add:[
      {...sash(.381,.87,undefined,3.83,1.17),wallAt:[70.75,-1054.82]},
      {...sash(.619,.87,undefined,3.83,1.17),wallAt:[65.61,-1054.73]},
      {...sash(.528,1.12,undefined,3.94,1.07,'left'),wallAt:[74.9,-1051.24]},
      {...sash(.476,1.12,undefined,3.94,1.07,'right'),wallAt:[61.56,-1051.31]},
      garage(.408,3.17,white),garage(.581,3.17,white),lamp(.495),
      cladding(.005,.316,'stone',stone,.86),cladding(.678,.995,'stone',stone,.86),
      drain(.018),drain(.981),picture(.116,2.52,.95,1.42),picture(.884,2.52,.95,1.42),
      door(.248,'#605953',.27),door(.752,'#605953',.27),lamp(.294),lamp(.706),
      ...[.248,.752].map(u=>porch(u-.071,u+.071,1.27,'shed',2,{colour:white,postWidth:.171})),
      ...['left','right'].flatMap(face=>side(face,[sash(.292,1.22),sash(.728,1.24)])),
    ],
    planting:row([.065,.142,.858,.935],1.78,.66),
  }],
  // The garage-like building on the hospital parcel is a small metal
  // service building. Keep its game service and its original access.
  [37,{
    anchor:[433.5,-1046],kind:'hospital',camera:[432.59,-1079.65],views:[3591,3593,3595],
    style:{...siding('#dbd6c8','#655f56','#817968'),roofMaterial:'metal'},
    fit:{...noGlass,floor:244.99},
    add:[door(.504,'#bdb8aa'),lamp(.454),drain(.023),drain(.978),drain(.03,'right')],
  }],
  [32,{
    anchor:[528.2,-1064.5],kind:'commercial',street:'Liv 230',camera:[521.98,-1079.59],views:[3831,3830],
    style:{...siding('#e3e2d7','#57705e'),details:['cupola'],roofMaterial:'metal'},
    fit:noGlass,
    add:[
      cladding(0,1,'siding',green,.94),
      ...[.198,.362,.846].map(u=>({...sash(u,1.98,green,1.32,1.05),panes:[4,2]})),
      ...['right','left'].flatMap(face=>side(face,[cladding(0,1,'siding',green,.94),drain(.03),drain(.97)])),
      drain(.009),drain(.993),door(.094,green,.28,'back'),lamp(.131,'back'),
      ...[514.52,516.17,517.84].map(x=>({kind:'yard-ac',c:[x,-1065.44]})),
      {kind:'board-fence',finish:'picket',colour:white,height:1.19,path:[[513.7,-1066.7],[519.2,-1066.7]]},
    ],
  }],
  [29,{
    anchor:[345.6,-1152.3],kind:'civic',street:'North Washington Street',camera:[297.42,-1164.84],views:[3623],
    style:{...siding('#daddd7','#525b61'),roof:'gable'},fit:{...noGlass,
      parts:[{w:22.7,d:16.5,c:[337.5,-1140.9],angle:3.13,ridgeDir:1.559,type:'gable',eave:3.3,ridge:5.6}]},
    add:[door(.5,cream),lamp(.457),drain(.018),drain(.981),garage(.48,3.48,white,'left')],
  }],
  [30,{
    anchor:[433.5,-1132.9],kind:'apartments',camera:[462.54,-1079.58],views:[3596,3590],
    // The long elevations already have a measured match. Only the bare
    // end wall lacks the pale panel between the brick returns.
    add:side('left',[cladding(.324,.676,'siding','#c3c4ba',5.18),drain(.012),drain(.988)]),
  }],
  [31,{
    anchor:[388.9,-1129.3],kind:'civic',camera:[373.47,-1079.26],views:[3588],
    style:brick('#89604d','#847765'),
    fit:{...noGlass,parts:[{w:39.1,d:22,c:[398.2,-1109.9],angle:3.127,ridgeDir:3.127,
      type:'gable',datum:243.08,eave:3.08,ridge:6.5}]},
    add:[
      ...side('left',[
        ...[.081,.218,.356,.473,.771,.902].flatMap(u=>[
          cladding(u-.028,u+.028,'siding','#dbd7c9',.91),
          {...sash(u,1.99,undefined,.94,1.45),panes:[2,3]},
        ]),
        porch(.545,.714,2.57,'gable',2,{postWidth:.21,roofRise:1.12,gableColour:white,gableFill:true}),
        {...door(.629,white,.16),double:true,w:1.93},lamp(.588),lamp(.674),
        drain(.018),drain(.521),drain(.737),drain(.987),
      ]),
      cladding(.109,.225,'siding','#dfdbd1',.92),sash(.167,2.08,undefined,.94,1.43),
      cladding(.798,.914,'siding','#dfdbd1',.92),sash(.856,2.08,undefined,.94,1.43),
    ],
    planting:side('left',row([.492,.528,.722],1.57,.63)),
  }],
  [88,{
    anchor:[102.3,-878.8],kind:'church',street:'Adam Drive',camera:[168.52,-967.9],views:[3417,3413],front:0,
    style:brick('#885041','#666463'),fit:{...noGlass,parts:[
      {c:[113.05,-910.5],w:63.5,d:19.5,angle:0,ridgeDir:0,type:'gable',eave:5.72,ridge:10.56},
      {c:[136.34,-929],w:27.25,d:13.57,angle:1.571,ridgeDir:1.571,type:'gable',eave:4.38,ridge:7.6},
      {c:[129.55,-900.7],w:43.04,d:13.56,angle:0,ridgeDir:0,type:'gable',eave:4.35,ridge:6.64},
    ]},
    add:[
      porch(.169,.327,2.78,'gable',3,{postWidth:.25,roofRise:1.97,gableFill:true,gableColour:'#8e5441'}),
      {...door(.248,'#e4e0cf',.11),w:2.13,double:true},
      ...[.069,.403,.552,.795].map(u=>sash(u,.87,undefined,.67,2.3)),
      ...side('left',[...[.49,.601,.711,.821,.931].map(u=>sash(u,.78,undefined,.72,2.32)),
        porch(.751,.856,2.43,'gable',2,{postWidth:.19,gableFill:true,gableColour:'#885041'}),
        door(.798,cream,.23),drain(.73),drain(.88)]),
    ],
    planting:row([.109,.352,.462,.639],1.69,.83),
  }],
]);

export function fitMohawkFronts(course) {
  if (!hasChillicotheCivicMap(course) || !course.buildings) return;
  const applied = new Set();
  course.buildings=course.buildings.map(b=>{
    const spec=sites.get(b.id);
    if (!spec || b.kind!==(spec.kind??'house') || !b.roofParts?.length || b.fit?.streetReference ||
      b.poly?.[0]?.[0]!==spec.anchor[0] || b.poly[0][1]!==spec.anchor[1]) return b;
    const {street='West Mohawk Road',camera,views}=spec;
    const fitted=applyStreetFit(b,{...spec,streetReference:{street,camera,views}});
    if (fitted===b) return b;
    // Extend the aprons across the grass up to the curb cuts. Align
    // the double apron with both doors instead of just the eastern bay.
    if (b.id===33 && b.driveway?.path?.length===4) fitted.driveway={...b.driveway,
      path:[[70.91,-1069.28],[69.84,-1064.14],[68.28,-1060.23],[68.23,-1057.43]]};
    if (b.id===36 && b.driveway?.path?.length===5) fitted.driveway={...b.driveway,
      path:[[-332.27,-1047.96],...b.driveway.path.slice(1)]};
    if (b.id===39 && b.driveway?.path?.length===4) fitted.driveway={...b.driveway,
      path:[[-33.61,-1067.12],...b.driveway.path.slice(1)]};
    applied.add(b.id);
    return spec.front===undefined ? fitted : {...fitted,front:spec.front};
  });
  if (!applied.size) return;
  // In 3573 and 3580 these two LiDAR returns land in the concrete,
  // one directly in front of a garage. Match only those exact trees.
  const select = entries=>entries.filter(([id])=>applied.has(id)).map(([,p])=>p);
  const remove=select([[33,[67.5,-1057.5,9.06517,2.5]],[36,[-312.5,-1044.5,12.9162,4.5]]]);
  course.photoTreeExclusions=[...(course.photoTreeExclusions??[]),...remove];
  const bounds=select([[33,[55,-1067.4,84,-1055]],[39,[-40,-1065.69,-13,-1042.85]],
    [41,[-71,-1065.27,-43,-1037.9]],[36,[-331.8,-1060,-292.8,-1034]],
    [32,[484.88,-1072.34,531.2,-1064.45]],[37,[424.65,-1072.45,462.12,-1052.42]]]);
  course.mownLawns=[...(course.mownLawns??[]),...bounds.map(bounds=>({bounds,spacing:1.32}))];
  course.frontageGrass=[...(course.frontageGrass??[]),...bounds.map(([l,t,r,b])=>({
    sections:[[[l,t],[l,b]],[[r,t],[r,b]]],
  }))];
  const crowns=select([
    [39,[-41.5,-1058.5,13.45056,3,4.57,3.5,37,1.72,'#506734']],
    [39,[-19.5,-1053.5,20.00125,5.5,6.34,5.37,23,4.8,'#485d39']],
    [41,[-58.5,-1060.5,12.36165,4,5.07,4.23,65,2.08,'#577538']],
    [30,[431.5,-1097.5,9.67506,3,3.72,3.13,15,1.28,'#496339']],
    [30,[453.5,-1097.5,7.37637,2.5,2.91,2.53,67,1.14,'#4b6531']],
  ]);
  course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...crowns];
  const fixtures=select([
    [30,{type:'hydrant',x:443.8,z:-1085.58,heading:3.13,views:[3590]}],
    [32,{type:'pole',x:509.32,z:-1072.12,heading:1.57,views:[3831,3830]}],
  ]);
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...fixtures.map(f=>({...f,source:'mohawk-fronts'}))];
  // The south lawn in 3588 has one uninterrupted verge. The two
  // generated boards crowded the sidewalk. Preserve both map entries.
  if (applied.has(31) && course.places) course.places=course.places.map(p=>
    (p.pos?.[0]===389.7 && p.pos[1]===-1128 || p.pos?.[0]===398.8 && p.pos[1]===-1118.7)
      ? {...p,monument:false} : p);
}
