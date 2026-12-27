// Broken Arrow Road, the bend into Comanche and the long Cedar Crest lots.
// Positions in core metres, views from Chillicothe Street References.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { white,cream,sash,picture,door,lamp,garage,drain,porch,cladding,bed,bush,row,siding,brick } = frontage;
const broken = 'Broken Arrow Road', cedar = 'Cedar Crest Lane';
const strip = (path,widths) => ({path,widths,material:'concrete'});
const stone = (from,to) => cladding(from,to,'stone','#867059',.73);
const flank = (face,items) => items.map(item=>({...item,face}));
const homes = new Map([
  // Limewashed brick and a pair of separate garage leaves. The service
  // door and storm door sit side by side under a short recessed soffit.
  [175,{
    anchor:[-282,-637.4],street:broken,camera:[-270.87,-609.25],views:[3506,3503,3317],
    style:brick('#c0c0b8','#5a5e5e',white),keep:()=>false,
    add:[
      garage(.126,2.93,white),garage(.303,2.93,white),lamp(.033),lamp(.215),lamp(.395),
      door(.443,cream,.79),door(.548,'#523726',.32),lamp(.585),
      porch(.48,.6,1.3,'none',0),
      sash(.648,1.62,'#7c897c',.72,1.42),sash(.895,1.02,'#7c897c',.82,1.32),
      sash(.694,.72,null,.97,1.15,'left'),drain(.012),drain(.988),
      {kind:'chimney',at:'left-end',u:.61,colour:'#aaa9a2',material:'brick',w:1.29},
    ],
    planting:[...row([.789,.852,.953],.91,1.45,'#6e8b34'),
      bed(.736,6.2,1.2,6,'#c87595',1.43),bed(.026,1.12,.91,3,'#c65553'),
      ...flank('left',[bed(.84,2.42,1,4,'#bf6452'),bush(.766,1.45,.81)])],
    drive:strip([[-281.66,-608.56],[-282.1,-611.67],[-283.86,-617.58],[-283.88,-620.92]],[7.13,6.65,6.76,6.86]),
    walk:strip([[-280.82,-619.38],[-278.4,-619.57],[-277.26,-620.34]],[1.48,1.38,1.24]),
    lawn:[-300,-636,-265,-608.9], fit: { parts: sections(1.5642, 227.86, [-278.27, -627.43, 20.4, 10.1, 2.6, 4.45, 'hip'], [-283.41, -625.55, 10.1, 9.8, 2.6, 4.3, 'hip', 'd'], [-278.75, -632.63, 6.9, 10.3, 2.6, 4.1, 'gable', 'd']) }, outline: [[-282, -637.4], [-282, -632.1], [-288.2, -632.1], [-288.1, -621.1], [-278.73, -621.15], [-278.74, -622.78], [-268.4, -622.83], [-268.4, -632.7], [-275.6, -632.6], [-275.6, -637.5]],
  }],
  // Upper siding projects over the white basement. Two pairs of sashes
  // on the return are visible past the line pole in the westward view.
  [170,{
    anchor:[-174,-635.4],street:broken,camera:[-201.66,-611.1],views:[3509,935],
    style:siding('#d4d5cb','#63645f'),fit:{outlineWalls:false},
    amend:f=>f.kind==='cladding'?{colour:'#dfdfd5',y1:1.68}:
      f.kind==='window'&&f.y<.7?{shutters:'#897d6e'}:
      f.kind==='door'?{colour:white,glazedPanel:{sill:.48,tint:.31}}:
      f.kind==='garage-door'?{colour:white,panels:[7,4]}:null,
    add:[
      ...flank('left',[cladding(.01,.99,'brick','#dfdfd5',1.68),
        ...[.292,.654].flatMap(u=>[sash(u,.91,null,2.54,.99),sash(u,.95,null,.42,.69)])]),
      lamp(.534),porch(.534,.603,1.33,'none',0),drain(.014),drain(.946,'left'),
    ],
    planting:[bush(.076,1.52,.99),bush(.433,1.44,1.14,'#354f2b'),
      bed(.222,4.21,1.06,6,'#a596aa'),{kind:'hedge',u:.704,w:3.58,h:.84,out:1.02,colour:'#354626'}],
    drive:strip([[-176.63,-611.32],[-176.48,-615.76],[-176.39,-619.07],[-176.2,-626.08]],[6.1,4.95,4.81,4.96]),
    walk:strip([[-178.22,-623.21],[-181.78,-623.37],[-182.74,-624.85]],[1.37,1.21,1.28]),
    lawn:[-201,-636,-169,-611.49],
  }],
  // Diagonal duplex facing the very end of Comanche. Preserve both
  // surveyed garage anchors on the stepped wall and the shared apron.
  [142,{
    anchor:[-468.1,-744.4],street:'Comanche Street',camera:[-418.57,-755.14],views:[3538,3541,3542],
    style:{...siding('#beaf9a','#756b5d','#d8cab0'),form:'duplex'},
    amend:f=>f.kind==='garage-door'?{colour:'#c4b69d',panels:[4,4]}:
      f.kind==='door'?{colour:'#53463b',glazedPanel:{sill:.41,tint:.31}}:null,
    add:[
      ...[.084,.321,.881,.961].map(u=>({...sash(u,.93,null,.77,1.23),frame:'#55483e'})),
      door(.807,'#594638',.34),lamp(.483),lamp(.778),
      stone(.003,.402),stone(.622,.637),stone(.859,.997),
      porch(.411,.492,.81,'none',1,{postAt:.07}),porch(.768,.848,.81,'none',1,{postAt:.92}),
      drain(.014),drain(.986),
    ],
    planting:[bed(.277,3.12,.94,4,'#ab5b4c'),bush(.206,1.24,.68),
      bed(.906,2.03,.98,4,'#ddddaa'),bush(.874,.84,.79)],
    lawn:[-458,-754,-441,-730],
    trees:[[-442.13,-743.86,4.64,1.69,1.76,1.5,31,1.22,'#709044']],
  }],
  [72749043,{
    anchor:[-438.93,-672.76],street:cedar,camera:[-421.35,-620.03],views:[3513,3515],
    style:siding('#4b5660','#545652'),
    amend:f=>f.kind==='garage-door'?{colour:white,panels:[4,4]}:
      f.kind==='window'&&f.u>.8?{w:1.7,panes:[2,2]}:
      f.kind==='door'?{colour:'#544133'}:null,
    add:[lamp(.033),lamp(.213),lamp(.389),lamp(.703),drain(.014),drain(.981),
      cladding(.742,.999,'stone','#afa995',.72),cladding(0,.035,'stone','#afa995',.72),cladding(.39,.42,'stone','#afa995',.72),
      sash(.672,.93,null,.95,1.14,'left')],
    planting:[bush(.721,.86,.71),bed(.857,3.12,.91,4,'#cea075')],
    drive:strip([[-438.77,-624.43],[-438.41,-631.36],[-438.63,-644.95],[-437.72,-652.5],[-437.65,-655.54]],
      [9.65,7.08,7.06,7.17,7.42]),
    walk:strip([[-434.78,-653.45],[-430.3,-653.67],[-429.02,-655.07]],[1.6,1.33,1.44]),
    lawn:[-468,-673,-406,-624.87],
    trees:[[-425.44,-640.87,5.47,2.09,2.02,1.89,64,1.26,'#68813d']], fit: { parts: sections(1.5462, 227.68, [-430.52, -665.21, 17, 16.1, 2.95, 7.6, 'hip'], [-437.7, -660.04, 9, 9.3, 2.95, 6, 'gable', 'd'], [-424.87, -659.3, 6.2, 7.2, 2.95, 5.4, 'gable', 'd']), outlineWalls: true },
  }],
  [159,{
    anchor:[-550.9,-652.9],street:cedar,camera:[-565.81,-621.91],views:[3525,3519,3521,3522,3532],
    style:{...siding('#d9d1bf','#444749',cream),wall2:{material:'stone',colour:'#b8a58e',where:'lower'}},
    // 3525 shows a continuous side gable over the garage, a cross
    // gable above stall two, and a higher, narrow entry peak. The
    // original height samples split the first into overlapping roof planes.
    fit:{outlineWalls:true,surveyedRoofOutline:true,parts:[
      {c:[-548.8906,-663.9511],w:19.099,d:11.9224,angle:2.764,ridgeDir:2.764,type:'gable',
        datum:234.157,eave:3.68,ridge:7.689,ridgeAt:[-550.8855,-663.1599]},
      {c:[-563.3,-668.56],w:11.478,d:11.32,angle:1.1932,ridgeDir:1.1932,type:'gable',
        datum:234.157,eave:3.03,ridge:5.77,ridgeAt:[-563.3,-668.56]},
      {c:[-555.6425,-660.3352],w:22.2595,d:3.343,angle:2.764,ridgeDir:2.764,type:'gable',
        datum:234.157,eave:3.61,ridge:5.76,ridgeAt:[-555.6425,-660.3352]},
      {c:[-563.93,-664.79],w:5.71,d:3.33,angle:2.764,ridgeDir:2.764,type:'gable',
        datum:234.157,eave:3.08,ridge:4.91,ridgeAt:[-563.93,-664.79]},
    ]},
    amend:f=>f.kind==='garage-door'?{colour:'#693f32',panels:[4,4]}:
      f.kind==='window'&&f.gable?{u:.419,w:.73,h:.75,y:3.78,style:'arched',frame:'#544d44'}:
      f.kind==='cladding'?{colour:'#ddd5c5'}:f.kind==='door'?{colour:'#513d2e'}:
      f.kind==='porch'?{colour:'#735843',postWidth:.196}:null,
    add:[lamp(.225),lamp(.334),lamp(.555),drain(.014),drain(.988),
      {kind:'gable-vent',u:.179,face:'front',y:3.36,w:.36,h:.43}],
    planting:[bed(.755,7.17,1.16,7,'#e0c277',2.57),bush(.85,1.36,1.52,'#374c2e',2.04),
      ...flank('right',[...row([.11,.229,.359],1.77,.88,'#503739'),
        ...row([.47,.58,.675],1.44,.89,'#98a146'),bush(.762,1.99,1.34,'#6f4945')])],
    drive:strip([[-571.42,-622.21],[-571.82,-635.84],[-570.69,-644.83],[-567.03,-651.3],
      [-562.43,-655.74],[-561.44,-659.28],[-562.67,-662.38]],[6.65,5.2,5.7,6.23,7.01,7.79,7.91]),
    lawn:[-586,-671,-522,-623.72],
    trees:[[-544.05,-647.03,7.73,2.25,2.38,2.13,51,.52,'#4c6d65'],
      [-547.48,-633.16,6.73,2.56,2.38,2.55,34,1.01,'#476839']],
  }],
]);

// South Cedar Crest. These cameras are outside the close-up survey
// radius. Keep the measured openings and roof shapes. Fit the lawns,
// hedge rows and garage aprons to the wide shots only.
const gardens = new Map([
  [190,{
    anchor:[-473.9,-562.4],views:[3514,3516,685],
    drive:strip([[-507.3,-617.84],[-507.6,-604],[-507.48,-594.54],[-507.62,-586.73],
      [-506.91,-581.2],[-503.05,-575.23],[-498.28,-572.52]],[6.58,5.22,5.14,5.44,6.42,7.66,6.91]),
    planting:[bed(.472,9.4,1.14,8,'#d5b977',2.6),...row([.086,.175,.734,.852],1.94,1.19,'#46562d'),
      bush(.966,2.62,2.43,'#536638'),bush(.791,1.03,.79,'#abae52',2.02)],
    lawn:[-509,-617.1,-443,-562],
    trees:[[-466.65,-607.85,7.3,2.92,2.96,2.67,16,1.48,'#677f3d']],
  }],
  [187,{
    anchor:[-566.6,-570.2],views:[3534,3523,3524],
    drive:strip([[-594.6,-609.8],[-590.38,-605.15],[-589.54,-599.94],[-589.28,-585],
      [-589.09,-572.42],[-585.58,-563.67],[-578.65,-563.06],[-575.26,-567.02]],
      [6.22,5.78,5.5,5.52,5.62,7.1,7.28,7.15]),
    planting:[...row([.24,.31,.392,.476,.704,.828,.962],1.52,1.36,'#384c2b'),
      ...flank('left',[...row([.298,.452,.606],2.07,1.48,'#483735'),
        {kind:'hedge',u:.793,w:4.17,h:1.52,out:1.04,colour:'#354629'}])],
    lawn:[-588,-614.63,-534,-568],
    trees:[[-572.83,-601.19,2.62,.89,.94,.78,72,1.18,'#789142']], fit: { wallEaves: 'split', parts: sections(-2.4426, 232.73, [-563.95, -577.31, 12.8, 10.45, 5.6, 8.9, 'hip'], [-561.26, -581.72, 9.4, 12, 2.4, 6.9, 'gable', 'd'], [-570.32, -571.56, 5.8, 9.7, 2.6, 7.7], [-572.68, -570.19, 7.75, 9.35, 2.5, 6.4, 'gable', 'd'], [-568.73, -577.02, 4.4, 5.3, 5.6, 7.1, 'hip', 'd']) },
  }],
]);

// Both sides have mown grass right up to the rolled concrete curb.
// Leave the southern junctions at Country Club and Fairview open.
function fitVerges(course) {
  const strips = [];
  const verge = (a,b,side) => strips.push({sections:[a,b].map(([x,z])=>[3.57,7.86].map(d=>[x,z+d*side]))});
  course.roads = course.roads.map(r=>{
    if (r.id !== 18569608 || r.name !== broken || r.width !== 7 || r.sidewalkPaths) return r;
    if (r.a === 63 && r.b === 124) {
      verge([-326.56,-605.24],[-236.7,-606.2],-1);
      verge([-326.56,-605.24],[-240.37,-606.17],1);
    } else if (r.a === 124 && r.b === 125) {
      verge([-236.7,-606.2],[-143.6,-610],-1);
      verge([-233.03,-606.35],[-148.52,-609.8],1);
    } else if (r.a === 125 && r.b === 98) {
      verge([-143.6,-610],[-126.48,-612.35],-1);
      verge([-139.15,-610.61],[-126.48,-612.35],1);
    } else return r;
    return {...r,sidewalk:'none'};
  });
  course.frontageGrass = [...(course.frontageGrass ?? []),...strips];
  course.mownLawns.push({bounds:[-326.59,-617.96,-242.03,-597.13],spacing:1.34},
    {bounds:[-232.86,-620.12,-148.64,-599.44],spacing:1.33});
}

export function fitBrokenArrowHomes(course) {
  if (!course?.buildings) return;
  const lawns = [], crowns = [];
  course.buildings = course.buildings.map(b=>{
    const spec = homes.get(b.id) ?? gardens.get(b.id);
    if (!spec || b.kind !== 'house' || !b.roofParts?.length || b.fit?.streetReference ||
        b.poly?.[0]?.[0] !== spec.anchor[0] || b.poly[0][1] !== spec.anchor[1]) return b;
    const { street,camera,views } = spec;
    let fitted;
    if (camera) fitted = applyStreetFit(b,{...spec,streetReference:{street,camera,views}});
    else {
      if (b.fit?.match !== 'assessor-photos-and-open-aerial' || b.fit.gardenViews) return b;
      fitted = {...b,fit:{...b.fit,outlineWalls:true,gardenViews:views,planting:spec.planting,...spec.fit}};
    }
    if (fitted === b) return b;
    lawns.push({bounds:spec.lawn,spacing:1.29});
    if (spec.trees) crowns.push(...spec.trees);
    if (spec.drive) fitted.driveway = spec.drive;
    if (spec.walk) fitted.entryWalk = spec.walk;
    return fitted;
  });
  if (lawns.length) course.mownLawns = [...(course.mownLawns ?? []),...lawns];
  if (lawns.length === homes.size + gardens.size && course.roads) fitVerges(course);
  if (crowns.length) {
    course.photoTrees = [...(course.photoTrees ?? []),...crowns.map(p=>[...p.slice(0,4),0])];
    course.treeCrownProfiles = [...(course.treeCrownProfiles ?? []),...crowns];
  }
}
