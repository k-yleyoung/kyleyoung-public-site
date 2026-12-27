// West Arcadia and the north leg of Country Club Drive. Coordinates are
// core-map metres. Views refer to the local Chillicothe Street References.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { white,cream,coal,brick,siding,sash,picture,door,garage,porch,lamp,drain,bed,bush,row,cladding } = frontage;
const arcadia = 'Arcadia Road', country = 'Country Club Drive', fairview = 'Fairview Drive';
const timber = '#462f28', plaster = '#c9b99c';
const strip = (path,widths,material='concrete') => ({path,widths,material});
const trim = (from,to,face='front',colour=timber) => ({ kind:'wall-trim',from,to,face,colour,w:.14 });
const side = (face,plants) => plants.map(p=>({...p,face}));
const fence = (path,colour) => ({ kind:'board-fence',finish:'panel',height:1.78,path,colour });
const open = (u,w,wallAt,openDepth) => ({...garage(u,w,'#443d36','front',openDepth),wallAt,shelving:true});
const homes = new Map([
  // The Doniphan corner garage is white on both faces, in front of a
  // single brick panel. Two short side sashes under the same grey hip.
  [218, {
    anchor:[-66.8,-492.7], street:arcadia,camera:[-55.46,-473.03],views:[3235,805,808],
    style: siding('#ecebe0','#756f62',white),
    add:[
      cladding(0,.613,'brick','#825842',3.1),
      sash(.093,1.01),sash(.235,1.12),door(.38792,'#77563b',.54),lamp(.346),
      {...picture(.512,2.03,.66,1.46),panes:[4,1]},
      garage(.72852,2.69,white),garage(.88049,2.69,white),lamp(.805),
      sash(.23,.87,null,.95,1.08,'right'),sash(.774,.87,null,.95,1.08,'right'),
      porch(.323,.447,1.16,'none',0),drain(.018),drain(.983),
    ],
    planting:[bush(.051,2.4,1.64,'#39532d'),...row([.172,.271,.553],1.74,1.03,'#506335'),
      bed(.218,3.79,1.21,5,'#d69057')],
    drive:strip([[-70.96,-470.23],[-71.06,-472],[-71.07,-477.31],[-71.19,-480.13]],[7.98,6.65,6.65,6.77]),
    walk:strip([[-73.7,-479.1],[-76.21,-479.52],[-77.44,-481.56],[-80.74,-481.64]],[1.35,1.36,1.38,1.48]),
    lawn:[-91,-484,-60,-471.16],
  }],
  // Red brick and a darker hipped garage, open in 3244. The pavement
  // forks, the narrower lane continuing down the east return.
  [231, {
    anchor:[-159.4,-435.3],street:arcadia,camera:[-178.38,-467.75],views:[3241,3244,3247],
    style:brick('#9c6148','#755143','#d7c7a4'),
    add:[
      open(.157,5.18,[-162.97,-447.05],3.86),lamp(.027),
      {...picture(.339,2.38,.7,1.39),panes:[4,3],shutters:'#4e3c32'},
      door(.501,'#45342b',.2),lamp(.459),porch(.272,.544,1.61,'shed',2,{braces:true,postWidth:.15}),
      sash(.603,.84,coal,.96,1.02),sash(.807,2.09,coal,.78,1.28),
      {...cladding(0,1,'wood','#b6ab92',3.05),face:'right'},
      sash(.25,.89,null,.9,1.09,'right'),sash(.538,.88,null,.9,1.09,'right'),
      drain(.972),drain(.03,'right'),
    ],
    planting:[bed(.745,9.86,1.18,8,'#d19a41'),...row([.569,.612,.664,.739,.844],.55,.47,'#526930')],
    drive:{...strip([[-163.65,-463.27],[-163.35,-460.51],[-163.16,-455.69],[-162.97,-447.4]],[11.2,9.3,8.55,7.6]),
      branches:[strip([[-161.17,-455.5],[-158.85,-453.32],[-157.09,-450.41],[-157.17,-438.48]],[5.93,4.34,3.4,3.35])]},
    walk:strip([[-166.36,-449.16],[-168.8,-449.4],[-171.07,-449.32]],[1.51,1.51,1.53]),
    lawn:[-185,-461.82,-155,-446.1],
  }],
  // Country Club entry, north gable facing Arcadia. The cellar lights
  // face a second gravel pull-off alongside the tall white vinyl fence.
  [233, {
    anchor:[-202,-428.9],street:arcadia,camera:[-208.11,-467.5],views:[3246,3247,3248],
    style:siding('#ebece8','#635d55',white),
    add:[
      ...[.308,.748].map(u=>sash(u,1.06,coal,3.41,1.09,'left')),
      sash(.273,.82,null,-.24,.73,'left'),
      // 3246 resolves the other low opening as a stairwell with a glazed door.
      {kind:'yard-bin',variant:'cart',c:[-204.13,-455.68]},
      {kind:'yard-shrub',c:[-212.23,-448.58],width:2.13,height:2.35,colour:'#374628',shape:'cone'},
      {kind:'yard-shrub',c:[-212.15,-449.76],width:2.26,height:1.15,colour:'#673b42'},
      {kind:'yard-shrub',c:[-201.54,-449.39],width:1.75,height:2.55,colour:'#425833',shape:'cone'},
      ...[.13,.351,.552].map(u=>sash(u,1.09,coal,3.36,1.15)),
      picture(.183,2.46,.77,1.23),door(.47301,'#675040',.66),lamp(.418),
      garage(.76365,4.63,white),
      porch(.315,.581,1.89,'shed',3,{deckColour:'#966b56',postColour:'#825037',stepAt:.594}),
      fence([[-203.4,-447.41],[-203.44,-456.8]],'#f1f0ea'),
      fence([[-203.44,-456.8],[-186.1,-456.58]],'#f1f0ea'),
      fence([[-186.1,-456.58],[-186.03,-436.31]],'#f1f0ea'),
      drain(.97,'left'),drain(.027),
    ],
    planting:[bush(.082,2.37,2.01,'#4e672e'),bush(.207,1.89,1.1,'#573237'),
      {...bush(.88,1.67,1.25,'#604039'),face:'left'}],
    extraDrive:strip([[-208.34,-461.92],[-208.22,-456.12],[-208.18,-447.74]],[5.6,5.78,6.86],'gravel'),
    lawn:[-231.88,-460.27,-187,-444.35],
    trees:[[-222.73,-453.4,3.43,1.44,1.4,1.31,34,1.28,'#718944'],[-225.02,-446.88,5.29,2.75,2.69,2.44,81,1.33,'#674044']],
  }],
  // Half-timbered corner. Five small gables face Country Club. The
  // shorter masonry garage wing faces the driveway coming off Arcadia.
  [214, {
    anchor:[-216.9,-509.9],street:arcadia,camera:[-230.96,-466.51],views:[3250,3312],
    style:{...brick('#957657','#614d43',timber),wall2:{material:'stucco',where:'gables',colour:plaster}},
    // The lidar roof boxes stopped short of the west wall and left a
    // near-flat roof over the north wing. Both gables return to this wall.
    fit:{surveyedRoofOutline:true,gableTimber:{colour:timber,centres:[[-209.04,-497.25],[-212.98,-505.36]]},
      parts:[
        {c:[-205.95,-489.5],w:17,d:9.3,angle:.066,ridgeDir:.066,type:'hip',datum:237.07,eave:4.22,ridge:7.05},
        {c:[-209.04,-497.25],w:16.61,d:7.95,angle:1.636,ridgeDir:1.636,type:'gable',ridgeAt:[-209.04,-497.25],datum:237.07,eave:4.83,ridge:7.95},
        {c:[-212.98,-505.36],w:8.16,d:8.69,angle:1.636,ridgeDir:1.636,type:'gable',ridgeAt:[-212.98,-505.36],datum:237.07,eave:4.83,ridge:6.82},
      ]},
    add:[
      cladding(.001,.568,'stucco',plaster,6.1,.05),
      {...cladding(.01,.402,'stucco',plaster,5.01,.06),face:'right'},
      trim([.039,.08],[.039,4.15],'right'),trim([.274,.08],[.274,4.15],'right'),
      trim([.031,2.44],[.336,2.44],'right'),
      trim([.432,0],[.432,2.42],'right'),trim([.546,.02],[.546,2.35],'right'),
      trim([.735,0],[.735,2.26],'right'),trim([.93,0],[.93,2.33],'right'),
      sash(.157,1.31,null,.74,1.39,'right'),sash(.157,1.31,null,2.86,1.2,'right'),
      cladding(.57,.997,'stucco',plaster,6.1,2.43),
      trim([.017,2.47],[.541,2.47]),trim([.297,3.14],[.539,3.14]),trim([.611,2.49],[.991,2.49]),
      ...[.035,.199,.304,.51,.629,.833,.981].map(u=>trim([u,0],[u,2.41])),
      ...[.324,.362,.488,.528].map(u=>trim([u,2.49],[u,4.28])),
      ...[.61,.709,.797,.909,.98].map(u=>trim([u,2.46],[u,3.84])),
      ...[.584,.655,.726,.797,.868].map(u=>({kind:'dormer',face:'front',u,w:1.55,
        style:'gable',setback:.71,wallHeight:1.18,rise:.86,colour:plaster,windowPanes:[1,2]})),
      {...picture(.427,2.19,3.16,1.52),gable:true,frame:cream,panes:[3,2]},
      sash(.132,1.74),picture(.415,1.79),door(.75696,'#513326'),lamp(.701),
      porch(.617,.85,1.65,'shed',3,{colour:timber,postTrim:false,stepAt:.58,hipped:true,roofRise:.49}),
      {kind:'site-wall',poly:[[-217.11,-493.36],[-216.76,-493.35],[-217.05,-489.95],[-217.39,-489.96]],
        height:.62,colour:'#99795e',material:'stone',nearOnly:true},
      {kind:'site-wall',poly:[[-217.38,-489.96],[-217.36,-490.29],[-214.15,-490.13],[-214.16,-489.8]],
        height:.62,colour:'#99795e',material:'stone',nearOnly:true},
      garage(.64145,2.54,'#c4af8a','right'),garage(.82039,2.54,'#c4af8a','right'),
      ...[.64145,.82039].flatMap(u=>[trim([u-.064,.19],[u+.064,1.9],'right'),
        trim([u+.064,.19],[u-.064,1.9],'right')]),
      drain(.94,'right'),
    ],
    planting:[bed(.656,2.43,1.08,5,'#cf756d',2.16),bush(.515,1.76,1.08,'#58622b'),
      bush(.288,2.21,.79,'#486127'),bush(.834,1.5,.76,'#6b4974',2.07)],
    drive:strip([[-205.6,-468.04],[-205.55,-470.55],[-205.42,-475.95],[-205.56,-480.99]],[9,8.15,8,8]),
    trees:[[-221.78,-473.52,2.57,1.21,1.19,1.1,34,.75,'#7c6947']],
    walk:strip([[-209.14,-478.54],[-212.85,-478.78],[-214.18,-480.97],[-214.13,-488.31],[-212.37,-488.34]],
      [1.32,1.4,1.41,1.47,1.68]),
    lawn:[-232.2,-508.9,-207.1,-469.9],
  }],
  // Rear porch in 3243, two pale garage doors and vertical siding at the
  // north end of the house in the view looking back along Fairview.
  [215, {
    anchor:[-156.2,-483.2],street:fairview,camera:[-145.95,-496.04],views:[3243,3325,3327],
    style:brick('#83583e','#75624f','#d4c6ac'),
    fit:{blankFaces:['right']},
    add:[
      cladding(.438,1,'wood','#d5cbb6',3.1),{...cladding(0,1,'wood','#d5cbb6',3.1),face:'right'},
      door(.199,'#f2ebd9',1.46),sash(.342,1.62,null,.95,1.01),
      garage(.681,2.5,'#e4d8bb'),garage(.836,2.5,'#e4d8bb'),lamp(.925),
      picture(.167,1.74,.7,1.33,'left'),door(.424,'#84583a',.5,'left'),sash(.71,.96,null,.9,1.16,'left'),
      porch(.262,.63,1.72,'shed',3,{face:'left',railing:[.53,.98],deckColour:'#99744c',colour:'#b08660'}),
      drain(.024,'left'),drain(.979),
    ],
    planting:[...row([.321,.443,.514],1.59,1.15,'#4b602d'),...side('left',row([.103,.211,.738,.824],1.88,1.08,'#486024'))],
    drive:{...strip([[-148.6,-499.45],[-151.04,-499.61],[-153.84,-499.57],[-156.27,-499.55]],[7.75,6.6,6.65,6.9]),garage:true},
    lawn:[-176.6,-484,-149.8,-470.56],
  }],
  // One projecting bay, a short covered landing and a side-load garage
  // on the low side. Keep the registered gable and sloping approach.
  [211, {
    anchor:[-267.5,-489.9],street:country,camera:[-238.61,-496.56],views:[3308,3309,3311],
    style:siding('#b5b8b7','#8d785f',white),
    add:[
      {...picture(.155,2.36,.56,1.58),style:'bay'},door(.35175,'#364855',.76),lamp(.429),
      sash(.515,1.14,null,.92,1.03),sash(.86,1.17,null,1.21,.98),
      porch(.315,.585,1.4,'main',2,{stepAt:.224,postTrim:false}),
      {kind:'gable-vent',face:'front',u:.328,y:4.3,w:.59,h:.59},
      garage(.50652,4.86,white,'right'),drain(.977),drain(.015),
    ],
    planting:[bed(.774,5.45,.98,5,'#dfc271'),...row([.678,.782,.914],.57,.47,'#546337')],
    lawn:[-256.07,-503.39,-241.19,-488.82], fit: { parts: sections(0.0252, 234.44, [-261.6, -497.74, 16, 11.4, 2.9, 6.1, 'gable', 'w'], [-258.72, -494.92, 8.3, 8.3, 3, 5.8, 'gable', 'd']), roofOutline: [[-267.81, -489.6], [-255.71, -489.29], [-255.69, -490.39], [-254.49, -490.36], [-254.27, -499.16], [-255.47, -499.19], [-255.3, -505.88], [-267.39, -506.19]] }, outline: [[-267.5, -489.89], [-256.11, -489.6], [-256.08, -490.8], [-254.98, -490.77], [-254.88, -494.57], [-255.98, -494.6], [-255.7, -505.6], [-267.1, -505.88]],
  }],
  [202, {
    anchor:[-265.3,-524.3],street:country,camera:[-238.69,-525.56],views:[3313,3314],
    style:brick('#a17d60','#76644f',cream),
    add:[
      ...[.122,.326].map(u=>({...picture(u,1.47,.68,1.39),shutters:'#765653',panes:[2,1]})),
      cladding(.435,.675,'siding','#d4c2a0',3.4),
      door(.55509,'#774939',.23),lamp(.494),porch(.48,.635,1.28,'none',0),
      garage(.82705,4.91,white),lamp(.953),drain(.019),drain(.982),
    ],
    planting:[bed(.228,9.21,1.51,7,'#d57d70'),...row([.045,.149,.251,.378,.457,.638],1.17,.78,'#50692e',1.09)],
    lawn:[-255.21,-533,-241.08,-517],
  }],
  // Narrow metal roof seams, exposed light truss, brick porch behind
  // white square posts and an open double garage.
  [197, {
    anchor:[-204.5,-567.8],street:country,camera:[-238.47,-551.05],views:[3312,3315],
    style:{...siding('#d7cfb4','#bcb1a3',cream),roofMaterial:'metal',metalPanelWidth:.34},
    fit:{gableTimber:{colour:white,centres:[[-210.174,-557.496]]}},
    add:[
      sash(.095,.91,null,.55,1.47),sash(.248,.93,null,.55,1.47),
      cladding(.327,.541,'brick','#855637',3.53),door(.41308,white,.14),lamp(.362),
      porch(.332,.537,1.27,'none',4,{surveyedSupports:true,postTrim:false,postWidth:.16,colour:white}),
      open(.83191,5.05,[-214.484,-547.801],4.15),drain(.017),drain(.98),
    ],
    planting:[bed(.174,6.54,.92,4,'#ca7e67'),bush(.604,1.5,1.94,'#425926')],
    drive:strip([[-233.12,-548.63],[-231.21,-548.51],[-226.47,-548.23],[-221.11,-548.22],[-216.81,-547.96],[-215.04,-547.91]],[6.65,6.03,6.16,6.31,6.96,6.8]),
    lawn:[-232.01,-568.17,-213.73,-551.01],
  }],
  [194, {
    anchor:[-253.4,-550],street:country,camera:[-238,-581.68],views:[3316],
    style:brick('#bd9572','#876444',cream),
    add:[
      sash(.125,.83,null,.74,1.02),sash(.303,.83,null,.74,1.02),door(.4306,'#542d22'),
      {...picture(.564,1.66,.68,1.14),panes:[2,1]},sash(.86,.84,null,.76,1.02),
      // The long flight replaces the porch's short automatic steps.
      porch(.26,.505,1.78,'flat',4,{colour:'#935832',railing:true,stepAt:.7,treadWidth:.2,postTrim:false}),
      {kind:'site-stairs',landing:[-251.8,-557.96],foot:[-245.62,-560.19],top:234.64,bottom:232.65,width:1.64,handrail:coal},
      {...open(.81044,4.95,[-253.724,-564.911],3.98),sill:231.75},
      {...cladding(0,1,'siding','#d0c7ad',2.42,-2.51),face:'left'},
      sash(.64,.73,null,1.04,.78,'left'),sash(.835,.71,null,1.06,.76,'left'),
      {...cladding(0,1,'siding','#d0c7ad',2.42,-2.51),face:'right'},
      sash(.215,.73,null,1.04,.78,'right'),sash(.597,.71,null,1.06,.76,'right'),
      {kind:'service-meter',face:'right',u:.471},drain(.974),drain(.017),
    ],
    planting:[...row([.058,.145,.221],1.57,.8,'#556531',1.05)],
    lawn:[-254.31,-558.81,-242.21,-547.29],
  }],
]);

// Views 805–808, 3235–3250 and 3308–3316 show lawn to the curb.
// Leave the crossing streets open. The driveway polygons already take
// precedence over these grass strips in World.streetSurfaceAt().
function fitVerges(course) {
  const strips = [];
  const verge = (points,side) => strips.push({
    sections:points.map(([x,z])=>[3.6,7.8].map(d=>[x,z+d*side])),
  });
  course.roads = course.roads.map(r=>{
    if (r.width !== 7 || r.sidewalkPaths) return r;
    if (r.id === 18569212 && r.name === arcadia) {
      if (r.a === 83 && r.b === 84) {
        verge([[-57.1,-466.9],[-70.6,-466.9],[-86.9,-466.3],[-138.55,-466.3]],-1);
        verge([[-52.9,-466.9],[-70.6,-466.9],[-86.9,-466.3],[-143.6,-466.3]],1);
      } else if (r.a === 84 && r.b === 85) {
        verge([[-148.7,-466.2],[-229.3,-464.7],[-232.43,-465.05]],-1);
        verge([[-143.6,-466.3],[-229.3,-464.7],[-232.43,-465.05]],1);
      } else return r;
      return {...r,sidewalk:'none'};
    }
    if (r.id === 845498175 && r.name === country && r.a === 85 && r.b === 124) {
      for (const side of [-1,1]) strips.push({
        sections:[[-236.41,-469.5],[-236.69,-601.75]].map(([x,z])=>[3.6,7.8].map(d=>[x+d*side,z])),
      });
      course.surveyedStreetProps = [...(course.surveyedStreetProps ?? []),
        {type:'hydrant',source:'arcadia-homes',x:-243.08,z:-546.1,heading:1.57,views:[3313,3316]}];
      return {...r,sidewalk:'none',kerb:'roll',surface:'concrete'};
    }
    return r;
  });
  course.frontageGrass = [...(course.frontageGrass ?? []),...strips];
  // Paint over the coarse sidewalk texture under the separate street,
  // curb and driveway meshes. Keep the other legs of both junctions.
  course.mownLawns = [...course.mownLawns,
    {bounds:[-233.36,-476.3,-56.32,-456.82],spacing:1.26},
    {bounds:[-246.08,-602.39,-227.34,-468.36],spacing:1.31}];
}

export function fitArcadiaHomes(course) {
  if (!course?.buildings) return;
  const lawns = [], crowns = [];
  course.buildings = course.buildings.map(b=>{
    const spec = homes.get(b.id);
    if (!spec || b.kind !== 'house' || !b.roofParts?.length || b.fit?.streetReference ||
        b.poly?.[0]?.[0] !== spec.anchor[0] || b.poly[0][1] !== spec.anchor[1]) return b;
    const { street,camera,views } = spec;
    const fitted = applyStreetFit(b,{...spec,keep:()=>false,streetReference:{street,camera,views}});
    if (fitted === b) return b;
    lawns.push({bounds:spec.lawn,spacing:1.29});
    if (spec.trees) crowns.push(...spec.trees);
    if (spec.drive) fitted.driveway = spec.drive;
    if (spec.walk) fitted.entryWalk = spec.walk;
    if (spec.extraDrive && b.driveway) fitted.driveways = [b.driveway,spec.extraDrive];
    return fitted;
  });
  if (lawns.length) course.mownLawns = [...(course.mownLawns ?? []),...lawns];
  if (lawns.length === homes.size && course.roads) fitVerges(course);
  if (crowns.length) {
    course.photoTrees = [...(course.photoTrees ?? []),...crowns.map(p=>[...p.slice(0,4),0])];
    course.treeCrownProfiles = [...(course.treeCrownProfiles ?? []),...crowns];
  }
}
