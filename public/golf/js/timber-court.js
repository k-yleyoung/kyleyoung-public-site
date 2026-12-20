// Timber Villa and the end of Doniphan. Coordinates follow the registered
// Missouri 2023 leaf-off ortho (MSDIS, CC BY 4.0, UTM 15N). The roof axes,
// door paths, parking rows and planting islands are clearer from above.
// Street References 3849, 3853 and 3856 show the low roofline beyond the
// verge. Trim and window details on the inner court are approximations.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { frame, group } from './north-washington-fronts.js';
import { frontage } from './neighborhood-photo-fits.js';

const {door,sash,porch,drain,lamp,bush,bed,brick,siding,cream,white}=frontage;
const walk=(path,width=1.54)=>({path,widths:path.map(()=>width),material:'concrete'});
const units=new Map([
  [139,[68.7,-767.6]],[143,[51.6,-757]],[144,[142.3,-757]],[153,[39.3,-680.2]],
  [154,[130.6,-679.1]],[157,[77.5,-683.3]],[161,[50,-637.8]],[162,[130.7,-672.5]],
  [168,[59.9,-628]],[169,[85.1,-638]],
]);
const unadorned={wall2:null,garage:{type:'none',doors:0},shutters:null,details:[],porch:'none',
  shrubs:'none',chimney:'none',bay:'none',frontGable:false,dormers:{count:0}};
const match=(b,anchor)=>b.poly?.[0]?.[0]===anchor[0]&&b.poly[0][1]===anchor[1];

// North and northwest buildings originally had a single automatic entrance.
// Four separate paths lead to each one. The northwest front faces east,
// into the courtyard. Align both interactions to the observed paths.
function northRow(b){
  const east=b.id===143;
  const paths=east?[-753.92,-745.45,-734.91,-726.21].map(z=>[[56.77,z],[51.38-.017*(z+743),z]]):
    [71.31,80.13,91.06,99.77].map(x=>[[x,-750.22],[x,-756.04]]);
  const through=east?[[56.81,-754.01],[56.59,-719.4]]:[[56.75,-750.22],[124.45,-750.22]];
  const entryWalks=[...paths.map(p=>walk(p,1.36)),walk(through,1.66)];
  const u=paths.map(([,p])=>east?(-721.6-p[1])/35.4:(p[0]-68.6)/35.4);
  const parts=[...b.roofParts];
  // Three short cross gables, matching the mirrored rows to the east and south.
  for(const a of east?[-752.3,-739.5,-726.9]:[73.62,86.11,98.74]){
    const c=east?[48.9-.017*(a+743),a]:[a,-758.65];
    parts.push({c,w:10.59,d:6.18,angle:east ? .015:1.572,ridgeDir:east?1.586:3.143,
      eave:2.52,ridge:4.54,type:'gable'});
  }
  return {...b,entryWalks,front:east?1.588:b.front,
    door:east?[52.09,-734.91,-1.554]:[80.13,-755.28,0],
    fit:{...b.fit,parts,outlineWalls:true,surveyedRoofOutline:true,
      features:[...u.map(v=>door(v,cream)),...[.185,.269,.733,.82].map(v=>sash(v,1.29))]}};
}

function dwelling(b){
  if(b.id===139||b.id===143)b=northRow(b);
  const short=b.id===157||b.id===168;
  const leaf=b.id%2?'#45504e':'#6a453b';
  const trim='#e6dfcb';
  const features=(b.fit?.features??[]).map(f=>f.kind==='door'?
    {...f,colour:leaf,glazedPanel:{sill:1.06,tint:.29}}:
    f.kind==='window'?{...f,frame:cream,projectingCasing:true,panes:[2,2],casingWidth:.055}:f);
  const entries=features.filter(f=>f.kind==='door').sort((a,c)=>a.u-c.u);
  const half=short ? .043:.022;
  for(const [i,f] of entries.entries()){
    const side=i%2===0?-1:1;
    features.push(lamp(f.u+side*half),porch(f.u-half,f.u+half,1.11,'shed',2,
      {eave:2.17,roofRise:.23,colour:trim,postTrim:false,postWidth:.095}));
  }
  if(!short){
    for(const u of [.437,.559])features.push({...sash(u,1.78,null,.76,1.27),panes:[2,2],frame:cream,projectingCasing:true});
  }
  for(const u of (short?[.23,.77]:[.101,.375,.625,.899]))features.push(sash(u,1.17,null,.9,1.12,'back'));
  for(const face of ['left','right'])features.push(sash(.48,1.12,null,.97,1.04,face));
  features.push(drain(.013),drain(.988));
  const planting=short?[bed(.49,2.49,.91,5,'#b05a43'),bush(.068,1.12,.85)]:
    [bush(.043,1.17,.82),bush(.216,1.26,.73,'#516530'),bed(.474,3.14,1.07,7,'#af654a'),
      bush(.58,1.34,.79,'#60743a'),bush(.789,1.29,.67,'#50632f'),bush(.939,1.13,.87)];
  return {...b,style:{...b.style,...unadorned,...brick(b.id%2?'#ae876b':'#b69272','#736f68',trim),form:'ranch'},
    fit:{...b.fit,timberCourt:true,openings:'full',features,planting}};
}

// The central building has a cross gable and a rectangular north landing.
function commonRoom(b){
  const features=[door(.302,'#514237',.25),lamp(.358),drain(.012),drain(.988),
    ...[.127,.505,.681,.863].map(u=>sash(u,1.36)),
    porch(.232,.371,1.63,'gable',2,{gableFill:true,colour:cream,soffit:true,roofRise:.79}),
    ...[.23,.42,.76].flatMap(u=>[sash(u,1.21,null,.78,1.31,'left'),sash(u,1.21,null,.78,1.31,'right')]),
    ...[.153,.72,.862].map(u=>sash(u,1.24,null,.78,1.31,'back'))];
  return {...b,entryWalks:[walk([[100.19,-719.29],[104.24,-719.29],[104.24,-728.42],[97.92,-728.42]],1.76),
    walk([[85.97,-719.14],[82.48,-719.14],[82.48,-728.42]],1.45)],
    style:{...b.style,...unadorned,...brick('#a57a5c','#726f64',cream)},
    fit:{...b.fit,timberCourt:true,outlineWalls:true,openings:'full',features,
      planting:[bush(.169,1.43,.79),bush(.77,1.76,.89),bed(.537,2.57,1.14,6,'#d8af76')]}};
}

// South gable in 3342 and 3344. Keep the balcony above the door head even
// where the wall eave is below the top of the upper door in the triangle.
function loft(b){
  const f=frame(b.poly[1],b.poly[2]), side=frame(b.poly[2],b.poly[3]);
  const shell=group(), near=group({near:true}), L=f.L, d=side.L;
  const paint='#e7e2d4',wood='#5c4437',roof='#746d61',glass=[0,0,.24];
  shell.walls(b.poly,-.76,2.96,paint,'SIDING');
  for(const offset of [0,-d]){
    shell.face([f.p(0,2.95,offset),f.p(L,2.95,offset),f.p(L/2,6.91,offset)],paint,'SIDING',
      offset===0?f.n:f.n.map(a=>-a));
  }
  for(const u of [-.37,L+.37]){
    shell.face([f.p(u,2.63,.45),f.p(L/2,7,.45),f.p(L/2,7,-d-.33),f.p(u,2.63,-d-.33)],roof,'SHINGLE',[0,1,0]);
    near.face([f.p(u,2.63,.45),f.p(L/2,7,.45),f.p(L/2,6.8,.45),f.p(u,2.43,.45)],white,'PLAIN',f.n);
    const end=u<0?frame(b.poly[0],b.poly[1]):side;
    near.box(end,-.37,2.48,d+.8,.17,.39,.45,white,'PLAIN',{bottom:true});
  }
  function opening(e,u,y,w,h){
    near.box(e,u,y,w,h,.056,.086,cream,'PLAIN');
    near.quad(e,u+.075,y+.072,w-.15,h-.146,.064,glass,'GLASS');
    near.quad(e,u+.075,y+h*.51,w-.15,.055,.071,white);
  }
  for(const u of [2.23,6.56])opening(side,u,1.15,1.16,1.01);
  opening(f,1.18,.89,1.21,1.23);
  near.box(f,3.08,0,.96,2.16,.058,.081,white,'PLAIN');
  near.quad(f,3.16,.05,.8,2.04,.066,'#54483c');
  opening(f,2.62,2.66,1.04,2.15);
  near.box(f,.14,2.41,L-.28,.25,1.71,1.75,wood,'WOOD',{bottom:true});
  for(const u of [.21,L-.21]){
    const [x,,z]=f.p(u,0,1.61);
    near.post(x,z,.118,-.32,3.65,wood,'WOOD');
    near.box(f,u-.037,3.57,.081,.088,1.63,1.59,wood,'WOOD');
  }
  near.box(f,.18,3.57,L-.36,.086,1.68,.108,wood,'WOOD');
  for(let i=1;i<30;i++)near.quad(f,.22+(L-.44)*i/30,2.64,.065,.96,1.644,wood,'WOOD');
  for(const u of [.224,L-.224])for(let i=1;i<8;i++){
    const [x,,z]=f.p(u,0,i*.2);
    near.post(x,z,.057,2.65,3.58,wood,'WOOD',false);
  }
  // Pale bench by the ground-floor entrance.
  near.box(f,4.08,.42,1.47,.09,.68,.46,white,'WOOD');
  for(const u of [4.2,5.29])near.box(f,u,-.12,.083,.56,.65,.4,white);
  for(const y of [.61,.78])near.box(f,4.08,y,1.47,.138,.247,.06,white,'WOOD');
  return {...b,front:3.128,height:2.96,ridge:7,door:[-76.3,-610.57,-.013],
    style:{...b.style,...unadorned,...siding(paint,roof,white),source:'seen'},
    industrialSite:{district:'street-view',model:'doniphan-loft',groups:[shell.data(),near.data()],floorAt:[-76.3,-611.1],step:.07},
    entryWalk:walk([[-76.3,-610.57],[-82.22,-610.23],[-83.64,-604.1],[-83.66,-601.14]],.89),
    fit:{...b.fit,streetReference:{camera:[-56.14,-592.34],views:[3342,3344],street:'Doniphan Street'}}};
}

export function fitTimberCourt(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings)return;
  const rows=new Set();
  course.buildings=course.buildings.map(b=>{
    if(b.fit?.timberCourt||b.fit?.streetReference||b.industrialSite)return b;
    if(b.id===176&&b.kind==='garage'&&match(b,[-80,-621.4]))return loft(b);
    if(b.id===149&&b.kind==='commercial'&&match(b,[86.9,-718.7]))return commonRoom(b);
    if(!units.has(b.id)||!match(b,units.get(b.id))||b.poly.length!==4||!['house','apartments'].includes(b.kind))return b;
    rows.add(b.id);
    return dwelling(b);
  });
  if(rows.size===units.size)fitCourtGrounds(course);
}
function fitCourtGrounds(course){
  // Parking pads and stall lines follow the outward-facing bays. The road
  // loop and the carport posts are the original measured geometry.
  const pavement=[], stripes=(x,z,count,gap,east)=>{
    const w=east?6.52:count*gap+.48,d=east?count*gap+.48:6.52;
    const a=x-(east&&x>100?1:.22),b=z-(!east&&z>-660?1:.22);
    pavement.push({poly:[[a,b],[a+w,b],[a+w,b+d],[a,b+d]],source:'timber-court',material:'concrete',driveable:true});
    for(let j=0;j<=count;j++){
      const u=j*gap;
      const [a,b]=east?[x,z+u]:[x+u,z];
      const w=east?5.31:.104, d=east ? .104:5.31;
      pavement.push({poly:[[a,b],[a+w,b],[a+w,b+d],[a,b+d]],source:'timber-court',material:'stall-paint'});
    }
  };
  // The original centreline excludes the turning bays. Keep a planted
  // island on each corner and run pavement all the way to the stall pads.
  const lane=poly=>pavement.push({poly,source:'timber-court',material:'concrete',
    colour:'#bcb8b0',driveable:true,lift:.071});
  lane([[63,-742.95],[118.9,-742.95],[118.9,-735.65],[118.16,-734.12],[116.67,-732.42],
    [110.43,-732.42],[109.14,-734.62],[101.15,-734.62],[99.16,-733.35],[98.11,-729.31],
    [81.09,-729.31],[81.09,-734.99],[75.21,-734.99],[73.03,-733.95],[71.12,-731.25],[63,-731.25]]);
  lane([[63,-731.25],[71.12,-731.25],[71.12,-664],[72.63,-660.73],[75.16,-659.81],
    [105,-659.81],[108.35,-660.81],[110.43,-663.47],[110.43,-732.42],[116.67,-732.42],
    [118.52,-733.04],[118.52,-652.42],[63,-652.42]]);
  lane([[65.24,-652.42],[77.94,-652.42],[77.66,-646.36],[65.48,-646.36]]);
  lane([[95.92,-652.42],[108.82,-652.42],[108.82,-646.46],[95.92,-646.46]]);
  stripes(77.44,-749.72,5,2.86,false);
  for(const x of [57.15,119.52]){
    stripes(x,-741.19,2,3.04,true);
    stripes(x,-703.35,4,3.18,true);
    stripes(x,-666.47,3,2.95,true);
  }
  stripes(78.93,-667.04,4,2.97,false);
  stripes(102.58,-651.4,3,2.72,false);
  course.features={...course.features,surveyedPavement:[...(course.features?.surveyedPavement??[]),...pavement]};
  course.siteParking=[...(course.siteParking??[]),
    [94600,81.73,-746.84,0,'car',0x274c55,'sedan2000'],
    [94601,59.83,-739.66,-1.57,'suv',0x30393b,'crossover'],
    [94602,122.0,-736.57,1.57,'car',0xe3ddd0],
    [94603,59.82,-665.04,-1.57,'pickup',0x972f2f,'extcab'],
    [94604,86.36,-664.29,0,'car',0x3d3e43],
    [94605,106.71,-648.69,3.14159,'suv',0x394954,'crossover']];
  course.mownLawns=[...(course.mownLawns??[]),...[ [51.8,-757,130.12,-715.3],[53,-689,129,-646],
    [79.1,-705,103.6,-683.9],[143.65,-765.9,177,-722]].map(bounds=>({bounds,spacing:1.36}))];
}
