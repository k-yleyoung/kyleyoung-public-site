// June 2026 Street References, following the bend east from Tomahawk.
// Preserve measured foundations, roof returns and the original four surveys.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';
import { hasChillicotheCivicMap } from './civic-geometry.js';

const { white,cream,coal,brick,siding,garage,sash,door,picture,porch,bed,bush,row,cladding,drain,lamp } = frontage;
const homes = new Map();
function record(id, anchor, camera, views, options) {
  homes.set(id, { anchor, streetReference: { street:'Adam Drive',camera,views }, ...options });
}
export function fitAdamDrive(course) {
  if (!hasChillicotheCivicMap(course) || !course.buildings?.length) return;
  const lawns=[], applied=new Set();
  course.buildings=course.buildings.map(b=>{
    // The earlier June front views were obscured by trees. The side
    // views show single-storey garage wings and the cedar upper band.
    // Fit walls to each roof instead of extruding the whole footprint.
    const fit=b.fit;
    if (b.id===65 && b.kind==='house' && b.poly?.[0]?.join()==='13.4,-976.4' && fit?.streetReference?.views?.join()==='613,614' && fit.outlineWalls && fit.features?.length)
      return {...b,fit:{...fit,outlineWalls:false,sideViews:[3404],
        features:[...fit.features,cladding(.36,.875,'siding','#97684b',5.04,2.58)]}};
    if (b.id===76 && b.kind==='house' && b.poly?.[0]?.join()==='60.6,-948.7' && fit?.streetReference?.views?.join()==='611,612' && fit.outlineWalls && fit.features?.length)
      return {...b,fit:{...fit,outlineWalls:false,sideViews:[3406,3411],
        features:[...fit.features,...[[69.88,-938.88],[74.83,-918.4]].map(end=>({
          kind:'board-fence',finish:'panel',height:1.76,colour:'#e4e3df',path:[[74.1,-939.27],end],
        }))]}};
    const s=homes.get(b.id);
    if (!s || b.kind!==(s.kind??'house') || b.venue || b.fit?.streetReference || !b.roofParts?.length ||
        b.poly?.[0]?.[0]!==s.anchor[0] || b.poly[0][1]!==s.anchor[1]) return b;
    const result=applyStreetFit(b,s);
    if (result===b) return b;
    if (s.levels && s.levels.length!==b.fit?.parts?.length) return b;
    applied.add(b.id);
    if (s.levels) result.fit.parts=b.fit.parts.map((p,i)=>({...p,datum:s.datum,eave:s.levels[i][0],ridge:s.levels[i][1]}));
    if (s.reshape) result.fit.parts=s.reshape(result.fit.parts);
    if (s.raise) result.fit.parts=b.roofParts.map(p=>({...p,datum:s.raise}));
    if (s.lawn) lawns.push({bounds:s.lawn,spacing:1.68});
    if (s.drive && b.driveway) result.driveway={...b.driveway,...s.drive};
    return result;
  });
  if ([57,77,83,89,117,121].every(id=>applied.has(id))) fitBend(course,lawns);
  if (lawns.length) course.mownLawns=[...(course.mownLawns??[]),...lawns];
}

const drive = (path,widths)=>({material:'concrete',path,widths});
const gable = (u0,u1,roofRise,colour) => porch(u0,u1,.43,'gable',0,{
  roofOnly:true,roofRise,gableFill:true,gableColour:colour,gableMaterial:'siding',
});
const darkRoof='#645b56';
const turn=[-25.7,-911.01], bend=[-11.29,-936.96];

// The recessed entry and picture windows are tucked under the hip.
// The double garage projects towards the street on the right.
record(121,[-42.7,-828.7],[-38.56,-855.82],[3393,3395],{
  style:{...brick('#916554','#584c47','#ddcdbb'),roof:'hip'},
  add:[garage(.819,5.6,'#c3b9ae'),lamp(.657),lamp(.979),picture(.113,2.27),sash(.326,1.24,white),
    door(.469,'#492f29'),picture(.574,1.43),porch(.268,.635,1.63,'shed',4,{roofRise:.55,railing:[.02,.31]}),
    drain(.019),drain(.631)],
  planting:[...row([.059,.158,.238],1.17,.99,'#395224'),bush(.56,1.31,.88,'#753735',2.19),
    bed(.376,2.27,.82,4,'#c45767',2.19)],
  drive:drive([[-54.52,-848.75],[-53.76,-842.51],[-53.16,-835.56]],[6.92,6.04,6.11]),
  lawn:[-61,-849,-36,-834],
});

// Three individual cream doors, rather than one double, beside the
// two-storey shuttered section. A single wide apron serves all three.
record(117,[-8.5,-837.3],[-61.28,-850.94],[3392,3395],{
  style:{...siding('#ddd6c4',darkRoof,'#e6e0cd'),form:'two-storey'},
  fit:{outlineWalls:false},datum:231.72,levels:[[5.63,8.72],[3.07,5.58]],
  // Remove the overlap at the upper end of the garage roof. The original
  // laser regions extend under one another at the step between the wings.
  reshape:([main,wing])=>[
    {...main,w:10.68,c:[-15.75,-839.03]},
    {...wing,w:11.86,c:[-25.53,-834.42]},
  ],
  add:[...[.553,.726,.899].map(u=>garage(u,3.13,'#d2cbb7')),
    ...[.077,.193,.302,.405].map(u=>sash(u,.92,coal,3.49,1.41)),
    ...[.077,.193,.405].map(u=>sash(u,.94,coal)),door(.302,'#403b38'),
    porch(.018,.448,1.46,'shed',4,{roofRise:.36}),lamp(.338),drain(.011),drain(.987)],
  planting:[...row([.052,.117,.18,.245,.389],1.32,.75,'#354d24',1.98)],
  drive:drive([[-39.5,-855.24],[-35.04,-847.82],[-27.67,-838.19]],[6.81,7.53,11.04]),
  lawn:[-32,-854,-9,-841],
});

// The lane drops away behind these two homes. Use the entry grade
// as datum so the rear slope does not push the second floor into the first.
record(89,[-42.5,-905.2],[-24.97,-887.69],[3396,3398,3403],{
  style:{...brick('#945e4d','#56545a'),form:'two-storey'},
  datum:231.22,levels:[[2.81,6.12],[5.67,9.23],[3.21,6.75]],
  add:[garage(.098,3.41,white),garage(.266,3.41,white),lamp(.181),
    cladding(.394,.995,'siding','#8c9fa9',5.65,2.54),picture(.486,2.33),
    door(.649,'#592e2e'),picture(.821,2.13),
    porch(.394,.991,2.2,'shed',6,{postWidth:.165,roofRise:.73,stepAt:.45}),
    ...[.472,.65,.832].map(u=>sash(u,1.87,'#7f4036',3.48,1.29)),
    gable(.548,.75,1.98,'#8c9fa9'),drain(.016),drain(.986),
    {kind:'chimney',at:'right-end',u:.91,w:1.05,d:.62,colour:'#985e49',capColour:'#c2b7aa'}],
  planting:[bed(.481,3.56,.68,5,'#af4545',2.59),bed(.843,4.07,.62,5,'#c86258',2.58)],
  drive:drive([[-28.49,-897.55],[-35,-898.64],[-42.98,-899.79]],[7.64,7.52,8.47]),
  lawn:[-41,-919,-29,-888],
});

// Split approaches and a recessed railed porch between the two garage wings.
record(77,[-43.8,-944.8],bend,[3398,3402,3403],{
  style:{...siding('#dac9ac','#7c6b59'),roof:'gable'},
  datum:231.25,levels:[[4.42,8.23],[2.83,4.56],[3.39,5.94]],
  add:[cladding(.01,.996,'brick','#947965',2.52),garage(.156,5.42,white),lamp(.304),
    garage(.903,3.16,white),door(.53,'#755942'),sash(.408,1.51,white),
    picture(.708,2.24,.65,1.89),porch(.319,.601,2.04,'shed',3,{datum:231.25,eave:2.43,roofRise:.38,railing:[.02,.61],stepAt:.78}),
    gable(.006,.312,2.34,'#dac9ac'),gable(.353,.556,1.46,'#dac9ac'),
    sash(.452,1.63,null,3.13,1.04),drain(.009),drain(.808),drain(.992)],
  planting:[bed(.70,3.45,1.2,6,'#cc7b49'),bush(.622,1.05,.73,'#626b35')],
  drive:{...drive([[-23.63,-922.78],[-28.54,-925.98],[-33.89,-929.22]],[6.69,5.96,6.11]),
    branches:[drive([[-11.58,-938.39],[-17.12,-939.83],[-24.03,-942.21],[-31.67,-945.45]],[4.19,3.51,3.48,3.61])]},
  lawn:[-34,-949,-21,-929],
});

// View 3397 shows the garage recess and the light siding return.
record(83,[15.9,-917.1],turn,[3397,3400],{
  style:{...siding('#c3b399','#575751'),form:'one-and-half'},
  add:[{...garage(.823,5.27,'#cbc0a8','front',3.62),wallAt:[-5.32,-916.43],shelving:true},lamp(.657),drain(.991),
    picture(.432,2.13),door(.545,'#634536'),sash(.171,1.56,coal),
    porch(.484,.612,1.35,'gable',2,{roofRise:.81}),drain(.277),
    sash(.274,1.14,null,.95,1.33,'right'),sash(.683,1.1,null,.95,1.33,'right')],
  planting:[bush(.632,1.74,2.48,'#364325'),bush(.383,1.5,.94,'#73403e')],
  drive:drive([[-16.22,-924.02],[-12.42,-920.59],[-5.51,-916.47]],[7.48,6.7,6.37]),
  lawn:[-13,-924,2,-904],
});

// East end. Preserve the original duplex opening pattern, but carry
// the porch brick course round the return under its paired side lights.
record(57,[94.8,-994.8],[109.25,-969.73],[3412],{
  style:siding('#cec1a8','#767674'),
  add:[cladding(0,1,'brick','#9f6653',.75),sash(.519,1.31,null,.91,1.2,'right'),
    drain(.986),drain(.021),lamp(.499)],
  planting:[bed(.164,4.42,.83,6,'#c77147'),...row([.805,.88,.945],1.53,.81,'#54642e')],
  drive:drive([[82.43,-968.81],[82.71,-974.94],[82.69,-981.69]],[7.21,6.41,6.47]),
  lawn:[72,-982,98,-970],
});

// The easternmost office was generated with a residential garage.
// The narrow shaded windows have a regular pitch along the parking lot.
record(62,[199.7,-986.8],[227.3,-952.3],[3416,3419],{
  style:{...brick('#84644d','#565656','#cfbda6'),roof:'hip'},
  add:[...[.041,.106,.18,.231,.371,.584,.666,.803,.897].map(u=>sash(u,.93,null,.64,1.72)),
    door(.457,'#8a7771',.1),door(.541,'#785e49',.2),lamp(.496),
    drain(.008),drain(.714),drain(.989)],
  planting:[...row([.752,.839,.915],1.68,.95,'#415c2f')],
});

// The directory buildings are set far behind their parking courts. Retain
// their civic use and data entrances. The porticos follow the front steps
// on the surveyed outlines rather than a guessed central door.
record(49,[119.5,-1011.9],[139.24,-969.36],[3414,3415],{
  raise:237.64,
  kind:'hospital',
  style:{...brick('#c4ac91','#776b5b','#ece2ce'),roof:'hip'},
  add:[...[.066,.167,.493,.887,.964].map(u=>sash(u,1.19,null,.54,1.8)),
    ...[.316,.77].flatMap(u=>[door(u,'#a88b6e',.12),lamp(u+.049),
      porch(u-.063,u+.063,2.36,'gable',2,{roofRise:1.37,colour:cream,postWidth:.23,
        soffit:true,gableFill:true,gableColour:'#b9a186'})]),
    drain(.013),drain(.984)],
  planting:[...row([.04,.128,.471,.906],1.81,1.56,'#3c5c2f'),bed(.427,2.7,.86,5,'#b1713e')],
});

record(86,[202.2,-925],[197.85,-960.14],[3418,3420],{
  raise:240.36,
  kind:'hospital',
  style:{...brick('#865a46','#69625b','#eee2d4'),roof:'gable'},
  add:[...[.051,.137,.208,.353,.584,.724,.898].map(u=>sash(u,1.06,null,.9,1.27)),
    {...door(.462,'#96846c',.16),w:1.72},door(.81,cream,1.68),
    porch(.286,.637,3.35,'gable',4,{roofRise:2.23,postWidth:.33,colour:'#c7ab8c',gableFill:true,gableColour:cream}),
    lamp(.512),drain(.012),drain(.984)],
});

// The raster has two broad sidewalks and patched asphalt. The street views
// show grass reaching the rolled curb instead. Follow the actual breakpoints
// around the bends so a mask can't cut diagonally through the carriageway.
// Garage slabs and the seven-metre street keep priority over the grass.
function fitBend(course,lawns) {
  const road=course.roads?.find(r=>r.id===18570078 && r.name==='Adam Drive' && r.width===7 &&
    r.a===97 && r.b===164 && !r.sidewalkPaths && r.pts?.length===23);
  if (!road) return;
  const points=[...road.pts.slice(1,17),[88.1,-966.32]];
  const strips=[-1,1].map(side=>({sections:points.map(([x,z],i)=>{
    const [a,b]=points[i-1]??[x,z], [c,d]=points[i+1]??[x,z];
    const first=Math.atan2(z-b,x-a), last=Math.atan2(d-z,c-x);
    const angle=i===0?last:i===points.length-1?first:(first+last)/2;
    const scale=i===0||i===points.length-1?1:1/Math.cos((last-first)/2);
    return [3.56,7.55].map(s=>[x-s*scale*side*Math.sin(angle),z+s*scale*side*Math.cos(angle)]);
  })}));
  course.roads=course.roads.map(r=>r===road?{...r,sidewalk:'none'}:r);
  course.frontageGrass=[...(course.frontageGrass??[]),...strips];
  lawns.push(...[[-112,-859,-37,-843],[-49,-882,-17,-846],[-35,-935,-14,-877],
    [-26,-955,20,-920],[14,-970,43,-939],[39,-975,88,-954]].map(bounds=>({bounds,spacing:1.42})));
}
