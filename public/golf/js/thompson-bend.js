// Thompson Drive between the north cul-de-sac, Dale and N Washington.
// Camera positions and numbered frames from Chillicothe Street References.
// The measured main roofs are retained in roofParts for map queries.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';

const { white, cream, sash, picture, garage, door, porch, drain, lamp, brick, siding, bush, row, bed } = frontage;
const strip = (path, widths) => ({ path, widths, material: 'concrete' });
const flag = (u, out) => ({ kind: 'flagpole', u, out, h: 6.35 });
const dark = '#383236', sand = '#d7c8af';
const pair = (u, w, face = 'front') => ({ ...picture(u,w,.61,1.59,face), style:'picture', panes:[2,1] });

const lots = new Map([
  // The cul-de-sac end. Pale stone, an open double bay and a low
  // secondary peak behind the broad tree on the south side of the drive.
  [179, {
    anchor:[86.5,-583.6], camera:[48.01,-598.36], views:[3346,3347],
    style:brick('#b7aa99','#666359'),
    add:[
      {...garage(.16,5.46,cream,'front',4.9),wallAt:[70.17,-598.45],soffitDepth:.7,h:2.0,shelving:true}, lamp(.301),
      pair(.397,1.47), door(.535,'#493d33'), lamp(.575), pair(.647,1.73),
      sash(.81,.94), sash(.913,.94), drain(.012), drain(.99),
      porch(.444,.649,1.33,'none',3,{ colour:white, postWidth:.16,
        postBase:{ width:.44, height:.62, material:'brick', colour:'#b1a493' } }),
      ...[.114,.46,.781].map(u=>sash(u,.89,null,.89,1.14,'right')),
    ],
    planting:[
      ...row([.331,.415,.708,.857,.94],1.83,.83,'#45512a',1.37),
      ...row([.074,.245,.419,.61,.82,.965],1.34,.97,'#42512e',1.04).map(p=>({...p,face:'right'})),
      bed(.38,3.18,1.4,6,'#c4677d',1.21),
    ],
    drive:strip([[54.75,-598.29],[59.08,-598.39],[65.22,-598.49],[69.99,-598.45]],[7.9,7.03,6.8,6.82]),
  }],
  // Recessed brick gallery on the inside of the bend. Retain the return
  // walls, doors and square post feet of the surveyed gallery.
  [199, {
    anchor:[67.2,-550.5], camera:[99.19,-530.17], views:[3348,3350,3351,3356],
    style:brick('#8b5b47','#726357','#684f40'),
    keep:()=>true,
    amend:f=>f.kind==='garage-door' ? {colour:'#674c40',windows:0}
      : f.kind==='window' ? {frame:'#6a5243'} : null,
    add:[lamp(.686),lamp(.962),drain(.019),drain(.983),drain(.063,'left')],
    planting:[
      ...row([.064,.135,.272,.337],1.7,.89,'#525f2e',1.06),
      bush(.2,1.54,.87,'#543a39',1.15),bed(.294,3.51,1.29,6,'#e1ad59'),
      bed(.497,4.77,1.11,7,'#c45354',2.4),
      ...row([.146,.328,.482,.646,.82],1.71,1.34,'#394d26',1.06).map(p=>({...p,face:'left'})),
    ],
  }],
  // The two dormers look down the bend. The forward rectangle in the
  // roof trace is an open porch, with the wall in line with the side wings.
  [189, {
    anchor:[125.4,-563.3], camera:[150.18,-550.39], views:[3348,3351,3356,3358],
    style:siding('#e3dfd0','#834f3b',white),
    geometry:b=>{
      const [main,wing,canopy,rear] = b.roofParts;
      return {
        poly:b.poly.slice(0,10),
        fit:{ roofOutline:b.poly, parts:[main,wing,{
          ...canopy, c:[118,-564.1], d:9.09, ridgeAt:[117.98,-567.21], ridge:6.68, eave:2.93,
        },rear] },
      };
    },
    keep:f=>f.kind==='dormer',
    amend:f=>f.kind==='dormer' && f.face==='front' ? {
      pos:[f.u<.35 ? 116.56 : 119.64,-562.26], wallHeight:1.44, w:1.7,
      rise:.77, windowHeight:1.08, windowWidth:.82, ridgeDepth:2.64, fasciaDepth:.13,
    } : null,
    add:[
      sash(.071,.86),sash(.156,.85),pair(.289,1.39),door(.398,'#654336'),lamp(.439),
      pair(.499,1.38),sash(.654,.87),door(.867,'#534338'),
      porch(.227,.554,3.42,'main',4,{ surveyedSupports:true, postWidth:.175, postTrim:false,
        postFractions:[.025,.341,.658,.975], colour:white, stepAt:.515 }),
      {...garage(.715,4.88,cream,'right',3.87),wallAt:[131.1,-571.77],shelving:true},lamp(.494,'right'),lamp(.926,'right'),
      drain(.019),drain(.717),
      { kind:'chimney', pos:[114.62,-566.43], w:.83, d:.75, aboveRoof:1.42, colour:'#e4dbcc', material:'brick' },
    ],
    planting:[
      ...row([.056,.164,.648],1.86,1.49,'#374926',1.24),bush(.562,1.26,.98,'#536432',3.95),
      bed(.303,2.36,1.02,6,'#bd5354',4.14),bed(.503,2.42,.97,6,'#c56c7e',4.12),
      bed(.796,2.39,1.33,6,'#e8dac0',1.69),flag(.843,6.08),
    ],
    drive:{
      ...strip([[137.67,-550.87],[137.52,-558.57],[137.36,-566.84],[136.32,-571.72],[131.39,-571.77]],[6.27,4.45,6.11,8.25,6.57]),
      branches:[strip([[137.2,-568.17],[138.16,-573.53],[138.16,-578.55]],[6.21,8.67,9.39])],
    },
    walk:strip([[118.31,-559.61],[118.76,-557.94],[121.53,-557.37],[126.73,-559.02],[131.65,-562.23],[135.3,-564.12]],[1.44,1.27,1.14,1.09,1.08,1.15]),
  }],
  // Low, unbroken eave toward the road, with a chimney just right of
  // centre. The double garage opens east, toward the detached one.
  [186, {
    anchor:[155.3,-585.8], camera:[150.18,-550.39], views:[3351,3354,3355,3358,3359],
    style:brick('#a18368','#807261','#674f3e'),
    geometry:b=>({fit:{parts:b.roofParts.filter((_,i)=>i!==1).map((p,i)=>i?p:
      {...p,d:13.82,c:[160.72,-579.47]})}}),
    keep:()=>true,
    amend:f=>f.kind==='door' ? {colour:'#6b462b',double:true,w:1.53} :
      f.kind==='porch' ? {postBase:{width:.42,height:.65,material:'brick',colour:'#a18368'}} : null,
    add:[lamp(.433),drain(.012),drain(.987),lamp(.697,'right')],
    planting:[
      ...row([.016,.114,.184,.301,.679,.797,.916,.967],1.65,.95,'#526330',1.17),
      bush(.256,1.52,1.08,'#633d39'),bush(.731,1.73,1.28,'#3e5223',1.37),
      bed(.588,3.94,1.23,7,'#da7779',2.79),bed(.15,6.46,1.21,6,'#dbbd75',1.16),
    ],
    walk:strip([[178.87,-575.38],[176.55,-574.52],[174.27,-572.86],[169.7,-572.63],[164.27,-571.93],[162.54,-571.29],[160.09,-571.18],[160.41,-572.31]],[1.22,1.22,1.36,1.34,1.37,1.38,1.47,1.36]),
    drive:{
      ...strip([[180.83,-562.13],[180.35,-568.41],[179.86,-574.42],[179.15,-579.1],[175.09,-579.1]],[6.63,5.6,6.71,7.04,5.87]),
      branches:[strip([[180.25,-575.94],[181.71,-582.11],[182.52,-590.32],[181.82,-597.9],[177.58,-597.82]],[5.11,4.19,4.56,6.53,5.88])],
    },
  }],
  [177, {
    kind:'garage', anchor:[166.5,-592.6], camera:[206.97,-561.18], views:[3358,3359,3856],
    style:brick('#a48669','#837565',sand),
    add:[garage(.523,5.24,sand),lamp(.203),lamp(.84),sash(.284,.86,null,.89,1.08,'left'),
      door(.678,'#5f4935',.95,'left'),drain(.022),drain(.97)],
    planting:[...row([.102,.312,.529,.89],1.15,.75,'#455326',1.06).map(p=>({...p,face:'left'}))],
  }],
  // The downhill brick ranch has two independent white bays and brick
  // gables at both ends. The larger peak returns into the hip behind it.
  [208, {
    anchor:[123.1,-508.8], camera:[122,-540.54], views:[3349,3352,3353,3357],
    style:brick('#a6654b','#776956',cream),
    geometry:b=>({fit:{parts:[
      {...b.roofParts[0],ridge:5.68},b.roofParts[1],
      {type:'gable',angle:2.745,ridgeDir:2.745,c:[134.12,-519.52],d:9.18,w:10.12,
        ridgeAt:[134.12,-519.52],eave:2.94,ridge:5.81,datum:240.985},
    ]}}),
    add:[
      ...[.093,.267,.475,.565,.654].map(u=>pair(u,.99)),
      door(.418,'#392f26',.29),lamp(.451),
      porch(.343,.67,1.82,'flat',4,{ postWidth:.175, postTrim:false, stepAt:.217, eaveDrop:.28 }),
      ...[.789,.909].map(u=>({...garage(u,2.57,cream),windows:4})),
      lamp(.728),lamp(.971),drain(.011),drain(.712),
    ],
    planting:[
      ...row([.016,.181],1.56,3.69,'#344d20',1.16),
      ...row([.08,.242,.318],1.39,1.02,'#435821',1.06),
      ...row([.49,.571,.649],1.42,1.08,'#435821',2.47),
      bed(.578,6.2,1.69,7,'#e8d4b1',2.79),bed(.213,6.96,1.31,6,'#d2b488',1.33),
    ],
    drive:strip([[108.99,-531.94],[110.64,-527.21],[112.25,-523.45],[114.24,-518.81]],[7.75,6.85,6.59,6.62]),
    walk:strip([[117.12,-521.23],[119.83,-522.65],[123.56,-524.21],[125.35,-523.87],[126.06,-522.14]],[1.22,1.16,1.11,1.27,1.45]),
  }],
  // Three charcoal bays, pale return, driveway lamps and the fence along
  // the east boundary. Stop the fence before the rear lot and car tower.
  [207, {
    anchor:[153.1,-501.3], camera:[178.7,-557.11], views:[3353,3357,3358],
    style:brick('#ad8869','#403e3f','#403635'),
    geometry:b=>({fit:{parts:b.roofParts.slice(0,3).map((p,i)=>i===1?
      {...p,ridge:6.77,d:11.87,c:[169.18,-528.81]}:p)}}),
    add:[
      ...[.127,.257,.387].map(u=>garage(u,2.71,dark)), ...[.05,.193,.322,.463].map(u=>lamp(u)),
      door(.584,'#4d372c'),lamp(.63),pair(.743,1.67),pair(.888,1.49),
      porch(.555,.708,1.27,'shed',2,{colour:'#614e41',postTrim:false}),
      {kind:'cladding',face:'left',u0:.686,u1:.987,material:'siding',colour:'#d5ccba',y0:.04,y1:3.28},
      {kind:'service-meter',face:'left',u:.813},drain(.013),drain(.989),
      {kind:'board-fence',colour:'#867d68',height:1.78,path:[[180.49,-549.31],[180.71,-516.51]]},
      {kind:'board-fence',colour:'#867d68',height:1.78,path:[[180.71,-516.51],[173.17,-516.42]]},
    ],
    planting:[
      flag(.657,5.18), ...row([.732,.847,.921],1.58,.87,'#586829',1.05),
      bed(.741,3.9,1.24,6,'#d6815f'),bush(.511,1.35,.75,'#9c983b'),
    ],
    drive:strip([[169.11,-553.86],[169.19,-547.46],[169.17,-540.92],[169.19,-535.15]],[12.53,11.23,11.21,11.73]),
  }],
]);

// White metal shop behind the return of the dormered house (3356).
// Front and east faces are visible. The rear depth is estimated from the
// gable and the clearance to the next property, not a measured roof.
export function thompsonShop() {
  const parts = [{ c:[137.58,-583.11], w:12.04, d:8.84, type:'gable', heading:'compass',
    angle:Math.PI/2, ridgeDir:Math.PI/2, datum:239.94, eave:3.86, ridge:5.48 }];
  return applyStreetFit({
    id:810003356, kind:'garage', name:'', src:'street-reference', front:Math.PI,
    storeys:1, height:3.86, ridge:5.48, roof:'gable', roofParts:parts,
    poly:[[131.56,-587.53],[143.6,-587.53],[143.6,-578.69],[131.56,-578.69]],
  },{
    streetReference:{street:'Thompson Drive',camera:[150.18,-550.39],views:[3356]},
    style:{wall:'metal',wallColour:'#e1dfd6',trim:'#534d45',roof:'gable',roofColour:'#aaa9a5',roofMaterial:'metal'},
    fit:{parts, floor:240.22, blankFaces:['left','back']},
    add:[door(.126,white,.9),{...lamp(.126),y:2.57},lamp(.322),lamp(.935),
      {...garage(.628,5.92,'#deded9'),h:2.94,panel:'flush',panels:[1,7]},
      sash(.67,.54,null,1.26,.73,'right'),drain(.013),drain(.992),
      ...['front','right'].map(face=>({kind:'cladding',face,material:'metal',
        colour:'#564f47',u0:0,u1:1,y0:-.45,y1:.78}))],
  });
}

// Surveyed grass verges follow the bend. The curb is 3.5 m from the
// centre line. World tests driveway and footpath strips ahead of grass.
export function roadVerges(pts,reach=7.8) {
  return [-1,1].map(side=>({ sections:pts.map(([x,z],i)=>{
    const [ax,az]=pts[Math.max(0,i-1)], [bx,bz]=pts[Math.min(pts.length-1,i+1)];
    const k=side/Math.hypot(bx-ax,bz-az);
    return [3.69,reach].map(d=>[x+(az-bz)*k*d,z+(bx-ax)*k*d]);
  }) }));
}

function street(course) {
  const grass = [];
  course.roads = course.roads.map(r=>{
    if (r.width !== 7 || r.sidewalkPaths || r.name !== 'Thompson Drive' || !(r.id===18570675 || r.id===18570678 && r.a===156)) return r;
    // Stop short of the crossing streets at both ends.
    const points = r.id===18570675 ? r.pts.slice(1,-1) : r.pts.slice(1);
    grass.push(...roadVerges(points));
    return {...r,sidewalk:'none'};
  });
  course.frontageGrass = [...(course.frontageGrass ?? []), ...grass];
  course.mownLawns = [...(course.mownLawns ?? []),
    { bounds:[41.4,-604,84,-538], spacing:1.34 },
    { bounds:[58,-541,148,-509], spacing:1.13 },
    { bounds:[84,-572,147,-540], spacing:1.25 },
    { bounds:[146.9,-595,222,-522], spacing:1.46 }];
  // 3351 and 3356 show a clear lawn in front of the dormers, with
  // the surviving trees set back in the side yard near the chimney.
  course.photoTreeExclusions = [...(course.photoTreeExclusions ?? []),
    [124.5,-551.5,17.398,5],[110.5,-543.5,15.42,3],[112.5,-547.5,16.404,3]];
  const props = [
    {type:'mailbox',x:58.51,z:-592.29,heading:-1.57,brickPier:true,views:[3346]},
    {type:'mailbox',x:103.4,z:-538.94,heading:2.68,views:[3351]},
    {type:'mailbox',x:129.39,z:-550.81,heading:2.78,views:[3356]},
    {type:'mailbox',x:185.53,z:-565.79,heading:2.96,views:[3354,3358]},
    {type:'light',x:143.37,z:-555.86,heading:2.89,views:[3351,3356]},
    {type:'light',x:57.49,z:-576.84,heading:-1.48,views:[3347]},
  ];
  // Across the lawn in 3856 the tall narrow returns are poles with
  // overhead service. Carry the earlier Dale line through the junction.
  let prev=course.surveyedStreetProps?.find(p=>p.type==='pole' && p.x===225.87 && p.z===-510.5);
  const run=[];
  if (prev) {
    for (const [x,z] of [[226.12,-547.6],[225.5,-579.5],[224.66,-607.48]]) {
      prev={type:'pole',x,z,heading:Math.atan2(x-prev.x,prev.z-z),prev,
        source:'thompson-bend',views:[3358,3359,3856]};
      run.push(prev);
    }
    course.photoTreeExclusions.push(
      [226.5,-532.5,12.514,2],[226.5,-540.5,11.4,2],[225.5,-554.5,9.124,2],
      [225.5,-557.5,5.689,1.5],[225.5,-579.5,14.094,2],[224.5,-593.5,9.123,2],
      [224.5,-599.5,10.694,2],[225.5,-608.5,10.06,2]);
  }
  course.surveyedStreetProps = [...(course.surveyedStreetProps ?? []), ...run,
    ...props.map(p=>({...p,source:'thompson-bend'}))];
}

export function fitThompsonBend(course) {
  if (!course?.buildings || !hasChillicotheCivicMap(course)) return;
  const applied = new Set();
  course.buildings = course.buildings.map(b=>{
    const spec=lots.get(b.id);
    if (!spec || b.kind!==(spec.kind ?? 'house') || b.fit?.streetReference || b.fit?.accessoryReference ||
      !b.roofParts?.length || b.poly?.[0]?.[0]!==spec.anchor[0] || b.poly[0][1]!==spec.anchor[1]) return b;
    if (b.id===189 && (b.poly.length!==14 || b.roofParts.length!==4)) return b;
    if (b.id===208 && b.roofParts.length!==2) return b;
    // The matching detached garage in 3359 is across the shared apron
    // behind the house, outside the street-facing camera range.
    if (b.id===177) return { ...b, style:{...b.style,...spec.style,source:'seen'},
      fit:{outlineWalls:true,closeHipSoffits:true,openings:'full',parts:b.roofParts,
        features:spec.add,planting:spec.planting,accessoryReference:{house:186,views:spec.views}} };
    const { poly, fit }=spec.geometry?.(b) ?? {};
    const fitted=applyStreetFit(b,{
      keep:()=>false,...spec,fit:{...fit,mailbox:false},
      streetReference:{street:'Thompson Drive',camera:spec.camera,views:spec.views},
    });
    if (fitted===b) return b;
    if (poly) course.vacatedLots=[...(course.vacatedLots ?? []),{id:b.id,poly:b.poly}];
    applied.add(b.id);
    return {...fitted,...(poly && {poly}),...(spec.drive && {driveway:spec.drive}),...(spec.walk && {entryWalk:spec.walk})};
  });
  if (applied.size===6 && course.roads) street(course);
}
