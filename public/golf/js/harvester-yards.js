// South Harvester and International. The local site centres and wall lengths
// come from the assembled atlas. Street elevations use June/May street views
// 1806 and 1808–1814. Occluded backs and interior depth are estimates.
const profiles = new Map([
  [46805688, ['brick', 1809, 4.06, 4.68]],
  [161131952, ['plumbing', 1811, 4.31, 6.17]],
  [774017207, ['charcoal', 1808, 4.05, 5.72]],
  [202594097, ['rust', 1812, 3.34, 5.06]],
  [925491789, ['fleet', 1810, 6.18, 6.42]],
  [1050648102, ['freight', 1806, 4.41, 5.91]],
  [616722624, ['diesel', 1813, 4.62, 5.35]],
]);

const fleet = [
  [941.6,3600.7,-1.53,1,0x373b3e],[941.6,3604.3,-1.57,2,0xe2e3df],
  [941.7,3607.83,-1.56,2,0x555e66],[941.7,3611.23,-1.53,2,0xa12c24],
  [941.8,3614.73,-1.57,2,0xe3dfda],[908.34,3621.91,1.56,2,0xedece9],
  [916.42,3601.43,-1.6,2,0xe3dfda],[910.23,3601.75,-1.61,1,0x9f352a],
  [915.11,3585.61,-1.58,2,0x903f31],[863.01,3663.7,2.19,0,0x1e272e],
  [817.4,3551.8,1.62,2,0x5e7587],
];

const returns = [
  [905.5,3617.5,6.754,4.971],[905.5,3599.5,4.836,1.5],[914.5,3595.5,5.377,4.005],
  [921.5,3610.5,12.457,2],[914.5,3591.5,5.154,3.887],[882.5,3657.5,5.955,2],
  [870.5,3657.5,6.443,2],[878.5,3657.5,5.807,2],[874.5,3657.5,5.627,2],[890.5,3657.5,5.98,2.5],
  [813.5,3576.5,4.978,3],[813.5,3583.5,4.972,3],[812.5,3561.5,3.831,2.5],
  [824.5,3555.5,8.7,2],
];

export function fitHarvester(course) {
  if(!course.buildings.some(b=>b.id===925491789 && b.poly[0][0]===944.44 && !b.industrialSite))return;
  course.buildings.forEach((b,i)=>{
    const profile=profiles.get(b.id);
    if(!profile)return;
    const [model,ref,height,ridge]=profile;
    const {workshop,roofParts,...original}=b;
    const roof=['brick','fleet'].includes(model)?'flat':'gable';
    course.buildings[i]={...original,height,ridge,roof,front:Math.PI,kind:'industrial',storeys:1,
      industrialSite:{model,ref,district:'harvester'},
      style:{form:'commercial',roof,wall:model==='brick'?'brick':'metal',roofMaterial:'metal'}};
  });
  const yard=[];
  const lot=(poly,gravel=false)=>yard.push({poly,material:gravel?'gravel':'concrete',driveable:true,
    colour:gravel?'#c5b9a2':'#cfc7bb'});
  lot([[931.8,3555],[944.6,3554.9],[945.28,3629.6],[937.3,3629.8],[937.2,3620.3],[933,3619.1]]);
  yard.push({poly:[[937.3,3598.41],[945.01,3598.34],[945.25,3625.76],[937.51,3625.8]],
    material:'asphalt',driveable:true,colour:'#77746e',lift:.106});
  lot([[904.51,3614.23],[927.2,3613.72],[927.35,3620.08],[904.52,3620.54]]);
  lot([[904.49,3620.54],[927.3,3620.08],[927.5,3623.89],[904.48,3624.1]],true);
  lot([[895,3604.3],[907.3,3604.32],[908.3,3599.3],[914,3599.3],[914.17,3589.35],[926.3,3588.86],
    [927.2,3613.72],[904.51,3614.23],[904.5,3611.01],[895,3611.13]],true);
  lot([[911,3558.6],[925.09,3558.4],[925.33,3570],[911.3,3570.39]],true);
  lot([[911.31,3570.41],[925.33,3570],[925.81,3588.92],[914.17,3589.35],[889.16,3588.53],
    [889.15,3581.41],[911.32,3581.41]],true);
  lot([[849,3650],[857.88,3650],[857.9,3657.58],[904,3657],[904,3635.81],[927.66,3635.45],
    [927.9,3669.15],[874,3670.54],[871,3668.1],[850.3,3668.3]],true);
  lot([[812,3546],[830.66,3546],[836,3587.9],[812.5,3588.24]]);
  course.features={...course.features,surveyedPavement:[...(course.features?.surveyedPavement??[]),...yard]};
  course.photoTreeExclusions=[...(course.photoTreeExclusions??[]),...returns];
  course.photoTrees=[...(course.photoTrees??[]),[912.4,3564.2,3.4,1.9,0],[858.17,3658.47,2.95,1.52,0]];
  course.parked=[...(course.parked??[]),...fleet.map(row=>row.slice())];
}

export function harvesterSite(o) {
  const m=o.b.industrialSite.model;
  if(m==='fleet')return serviceHall(o);
  if(m==='brick')return brickOffice(o);
  if(m==='freight')return freightDepot(o);
  if(m==='diesel')return dieselShop(o);
  return gableShop(o);
}

// Wide sectional doors alternate with three recessed bays. Solid stock racks,
// the floor and the raised door tracks are modelled behind the threshold.
function serviceHall({M,detail,cx,cz,base,grade,fill,wall,steel,paint,zinc,black,white,tin,yellow}) {
  const front=cx-12.58, y=grade(front,cz)+.103;
  const green=paint('#414b36'), metal=paint('#c7c3b2');
  fill(cx,cz,y+6.11,25.54,76.24,.18,green);
  fill(cx,cz,y+6.29,25.1,75.83,.074,zinc,M.MEMBRANE);
  if(!detail) {
    fill(cx,cz,base,25.16,75.86,y+6.11-base,metal,M.METAL);
    return .3;
  }
  const f=wall(front,cz,-1,0,y);
  fill(cx+2.32,cz,base,20.52,75.86,y+6.14-base,metal,M.METAL);
  fill(front+2.32,cz,y+4.94,4.64,75.86,1.21,metal,M.METAL);
  let last=-37.93;
  const piers=end=>{
    fill(front+2.32,cz+(last+end)/2,base,4.64,end-last,y+4.95-base,metal,M.METAL);
  };
  const positions=[-31.6,-24.31,-18.66,-13.01,-7.36,-1.71,3.94,9.59];
  for(const [i,u] of positions.entries()){
    const open=i<2||i===7;
    const w=i===0?3.45:4.15;
    if(!open) {
      f.shutter(u,-.14,w,5.08);
    } else {
      piers(u-w/2);
      last=u+w/2;
      f.box(u,0,w,4.99,paint('#181b1b'),.03,-4.68);
      f.box(u,-.36,w,.4,paint('#726b60'),4.69,-4.66,M.CONCRETE);
      f.box(u,4.73,w,.22,steel,4.66,-4.66);
      f.box(u,4.43,w,.47,zinc,.033,-.057,M.ROLL_UP);
      for(const sign of [-1,1]) {
        f.box(u+sign*w/2,-.11,.14,5.1,steel,.17,-.08);
        f.box(u+sign*(w/2-.1),.04,.08,4.65,black,4.47,-4.64);
        f.box(u+sign*(w/2-.11),4.34,.079,.07,zinc,4.25,-4.41);
        f.box(u+sign*(w/2+.27),-.34,.164,1.78,yellow,.165,.31);
      }
      for(let j=0;j<3;j++){
        f.box(u,1.23*j+.42,w-.26,.079,steel,.74,-4.59);
        for(let k=0;k<3;k++)f.box(u+(k-1)*.91,1.23*j+.51,.74,.55+.19*((k+j)%2),
          [paint('#805b35'),paint('#3c4f5f'),paint('#5c4325')][k],.61,-4.51);
      }
      f.box(u-.72,4.59,1.12,.073,white,.28,-2.55,M.PORCH_LAMP);
    }
    if(i%2===1)f.lamp(u,5.49);
  }
  piers(37.93);
  for(const u of [17.93,35.12]){
    f.box(u,4.25,1.55,1.16,steel,.12);
    f.box(u,4.31,1.42,1.03,zinc,.06,.122,M.LOUVER);
    f.lamp(u-1.55,5.5);
  }
  for(let u=-36;u<38;u+=3.4) f.box(u,5.02,.065,1.09,tin);
  for(const u of [-37.62,14.7,37.64])f.box(u,-.35,.14,6.36,green,.122);
  return .66;
}

// Stepped caps and three light-coloured infills between two surviving sashes.
function brickOffice({M,detail,cx,cz,base,grade,fill,wall,paint,zinc,black,steel,ivory}) {
  const brick=paint('#9c7250'), coping=paint('#e5dfcd'), y=grade(cx+3.15,cz)+.079;
  const material=M.VARIEGATED_BRICK;
  fill(cx,cz,base,6.38,9.533,y+4.036-base,brick,material);
  fill(cx,cz,y+4.02,6.29,9.43,.065,steel,M.MEMBRANE);
  for(const s of [-1,1]) {
    for(const [w,h] of [[9.54,4.1],[7.64,4.36],[3.99,4.68]]){
      fill(cx+3.037*s,cz,y+4.01,.304,w,h-4,brick,material);
      fill(cx+3.037*s,cz,y+h,.341,w+.048,.054,coping);
    }
    fill(cx,cz+s*4.74,y+4.02,6.36,.092,.095,steel);
  }
  if(!detail)return .16;
  const front=wall(cx+3.19,cz,1,0,y);
  for(let j=0;j<5;j++) {
    const at=(j-2)*1.69;
    front.box(at,1.35,.958,1.247,black,.052);
    if(j===0||j===3){
      front.pane(at,1.38,.814,1.139);
      front.box(at,1.95,.846,.052,steel,.034,.123);
    } else {
      front.box(at,1.38,.868,1.171,ivory,.027,.058);
      for(let k=1;k<7;k++)front.box(at,1.38+k*.164,.86,.014,zinc,.028,.088);
    }
    front.box(at,1.31,.971,.058,paint('#77604b'),.168);
  }
  front.box(-2.98,-.12,.046,.84,black,.075);
  front.box(-2.86,.68,.309,.08,steel,.14);
  const north=wall(cx,cz-4.765,0,-1,y);
  north.box(.26,2.19,.85,.94,ivory,.05);
  north.box(-2.41,-.32,.099,4.46,steel,.119);
  const south=wall(cx,cz+4.765,0,1,y);
  south.box(-1.2,-.2,1.21,2.36,steel);
  south.box(-1.2,-.18,1.09,2.26,paint('#786656'),.04,.062);
  const red=paint('#8c3030'), h=grade(922,3635);
  fill(922,3635,h,.204,.224,.696,red);
  fill(922,3635,h+.42,.28,.4,.13,red);
  fill(922,3635,h+.66,.31,.31,.076,red);
  fill(922,3635,h+.728,.11,.12,.082,steel);
  return 5;
}

function gableShop({b,W,P,M,cx,cz,base,grade,detail,fill,beam,paint,wall,steel,black,ivory,pad,zinc}) {
  const type=b.industrialSite.model, plumbers=type==='plumbing', blue=type==='charcoal';
  const [w,d]=plumbers?[24.48,11.7]:blue?[16.36,9.95]:[31.34,12.8];
  const x=cx+w/2, y=grade(x,cz)+.096, eave=y+b.height,ridge=y+b.ridge;
  const metal=paint(plumbers?'#d9ceb7':blue?'#545e67':'#d1d1ca');
  const roof=paint(plumbers?'#657b60':blue?'#414852':'#a1654d');
  fill(cx,cz,base,w,d,eave-base,metal,M.METAL);
  for(const s of [-1,1]){
    const x0=cx+w*s/2, z=cz+d*s/2;
    W.face([P(x0,eave,cz+d*s/2),P(x0,eave,cz-d*s/2),P(x0,ridge,cz)],metal,M.METAL,
      [[0,b.height],[d,b.height],[d/2,b.ridge]]);
    const edge=[P(x-w-.24,eave,z+.24*s),P(x+.24,eave,z+.24*s),P(x+.24,ridge,cz),P(x-w-.24,ridge,cz)];
    W.face(s>0?edge:edge.reverse(),roof,M.METALROOF,[[0,0],[w,0],[w,d/2],[0,d/2]]);
    fill(cx,z,eave-.12,w+.47,.187,.154,roof);
    for(const g of [x+.155,x-w-.155])beam([g,eave,z+.24*s],[g,ridge,cz],.16,roof);
  }
  if(!detail)return .47;
  const f=wall(x,cz,1,0,y);
  if(plumbers) {
    f.box(0,-.23,5.88,4.39,steel,.12);
    f.box(0,-.21,5.66,4.27,ivory,.042,.121,M.ROLL_UP);
    for(let j=1;j<=6;j++)f.box(0,j*.58,5.67,.031,zinc,.028,.164);
    for(const u of [-2.26,-.76,.76,2.26]) f.pane(u,1.34,.58,.083,[0,0,.07],.192);
    f.box(0,4.29,2.94,1.17,zinc,.082);
    f.label(0,4.32,2.89,1.11,['TOWN & COUNTRY','PLUMBING & TRENCHING'],'#344838','#eee9df',.096);
    f.lamp(3.71,3.94);
    f.window(-4.39,1.05,1.04,.93,paint('#c3b8a4'));
    for(const u of [3.33,4.16]){
      f.box(u,.034,.671,.92,paint('#405743'),.69,.24);
      f.box(u,.94,.72,.081,paint('#344938'),.75,.21);
      f.box(u,.034,.73,.09,black,.138,.71);
    }
  } else if(blue) {
    f.box(0,2.41,8.85,.16,roof,1.52);
    for(const u of [-4.31,4.31])f.box(u,-.24,.11,2.77,black,.107,1.37);
    f.box(.09,0,1.14,2.34,black);
    f.pane(.09,.31,1.015,1.98);
    for(const u of [-2.2,2.2]){
      f.window(u,.67,2.02,1.43);
      f.box(u,1.15,1.953,.93,pad,.044,.124);
    }
    f.box(.03,2.87,1.52,1.08,ivory,.056);
    f.box(.03,3.24,.86,.31,paint('#91472c'),.02,.059);
    f.box(-3.45,-.02,1.73,1.11,paint('#665449'),.99,1.97);
    f.box(-3.45,1.06,1.86,.064,black,1.06,1.93);
  } else {
    f.shutter(-2.84,-.13,4.24,3.14);
    f.window(3.32,.83,1.65,1.56,zinc);
    f.box(.05,3.69,1.31,.79,steel,.12,.003,M.LOUVER);
    for(let j=0;j<10;j++)f.box(1.1+j*.53,.03,.033,3.17,steel,.063);
    wall(cx,cz+d/2,0,1,y).box(0,-.21,w,.89,steel,.06,.002,M.METAL);
  }
  return 3.45;
}

// The International Road elevation combines the stepped parapets, maroon
// canopy and a cream office return with a protected loading platform.
function freightDepot({W,P,M,detail,cx,cz,base,grade,fill,wall,beam,paint,rust,ivory,zinc,steel,black}) {
  const x=cx-23.05,z=cz+10.57,y=grade(x,z)+.172;
  const burgundy=paint('#803732'),cream=paint('#dbceb6'),brick=paint('#935f43');
  fill(cx,cz,base,46.09,21.14,y+4.38-base,brick,M.VARIEGATED_BRICK);
  fill(cx,cz,y+4.38,46.26,21.35,.133,ivory,M.METALROOF);
  const west=wall(x,cz,-1,0,y),south=wall(cx,z,0,1,y);
  for(const [w,h] of [[21.14,4.66],[16.32,5.11],[9.82,5.67]]){
    west.box(0,4.31,w,h-4.31,brick,.241,-.16,M.VARIEGATED_BRICK);
    west.box(0,h,w+.05,.071,ivory,.29,-.178);
  }
  west.box(2.46,.45,16.16,3.09,cream,.078);
  south.box(-17.25,.45,11.49,3.09,cream,.078);
  west.box(2.01,3.43,19.84,1.056,burgundy,1.25,.004,M.METAL);
  south.box(-11.24,3.43,26.18,1.056,burgundy,1.33,-.007,M.METAL);
  west.box(2.01,4.45,19.84,.091,steel,1.32);
  south.box(-11.24,4.45,26.18,.091,steel,1.39);
  south.box(13.17,4.13,20.29,.14,paint('#d3c8b8'),4.61);
  for(let i=0;i<4;i++){
    const u=4.13+i*6.16;
    south.box(u,-.23,.156,4.42,rust,.144,4.21);
    beam([cx+u,y+4.1,z+3.15],[cx+u,y+3.13,z+4.22],.094,rust);
  }
  if(!detail)return 5;
  for(const u of [-4.51,-3.4,1.54,2.65,6.78,7.89])west.window(u,.47,.93,1.65,burgundy);
  west.box(-.82,0,1.19,2.39,burgundy,.125);
  west.pane(-.82,.17,1,2.095,[0,0,.11],.146);
  for(const u of [-20.67,-19.5,-15.34,-14.18])south.window(u,.68,1.06,1.56,burgundy);
  for(const u of [-9.14,-4.66,-.3]){
    south.window(u,2.24,3.87,.93,burgundy);
    for(let j=1;j<11;j++)south.box(u-1.92+j*.349,2.26,.026,.89,zinc,.023,.12);
  }
  south.box(-4.6,.11,1.91,2.09,ivory,.149);
  for(const u of [-5.09,-4.16])south.pane(u,1.06,.52,.87,[0,0,.235],.168);
  south.box(-5.62,-.48,11.72,.81,paint('#9d907e'),1.47,.001,M.CONCRETE);
  for(const u of [9.14,15.81])south.shutter(u,.57,3.54,3.24,true);
  for(const u of [-21.64,-10.31,1.11])south.box(u,-.27,.117,3.89,burgundy,.14);
  for(const u of [-19.12,-8.1,13.2]){
    south.box(u,4.47,3.14,.97,zinc,1.76,-4.24);
    south.box(u,4.56,2.95,.61,steel,.11,-2.49,M.LOUVER);
  }
  // Low retaining kerb and a split chain-link gate around the southern
  // forecourt. Keep the gravel approach to the dock unobstructed.
  const grey=paint('#8b857c');
  west.box(2.17,-.4,17.67,.49,grey,1.38,.08,M.CONCRETE);
  for(const u of [-15.3,-12.3])south.box(u,.48,.13,2.84,brick,.13,.079);
  south.box(-17.2,-.48,11.54,.56,grey,1.72,.08,M.CONCRETE);
  const fenceZ=z+10.11;
  for(const [a,end] of [[cx-10.63,cx-2.91],[cx+4.8,cx+20.26]]) {
    const sections=Math.ceil((end-a)/2.92);
    for(let i=0;i<=sections;i++){
      const ax=a+(end-a)*i/sections, ay=grade(ax,fenceZ)+.084;
      fill(ax,fenceZ,ay-.1,.08,.085,2.14,zinc);
      if(i===sections)continue;
      const bx=a+(end-a)*(i+1)/sections, by=grade(bx,fenceZ)+.084;
      for(const h of [.081,1.95])beam([ax,ay+h,fenceZ],[bx,by+h,fenceZ],.051,zinc);
      const panel=(u,h)=>P(ax+u*(bx-ax),ay+u*(by-ay)+h,fenceZ);
      // Strip geometry keeps the open wire pattern independent of textures.
      for(let j=-8;j<13;j++) {
        const lo=Math.max(j,0)/13, hi=Math.min(j+8,13)/13;
        if(lo===hi)continue;
        const low=.11+1.8*(13*lo-j)/8, high=.11+1.8*(13*hi-j)/8;
        for(const reverse of [true,false]){
          const p=reverse?2.02-low:low, q=reverse?2.02-high:high;
          W.face([panel(lo,p),panel(hi,q),panel(hi,q+.016),panel(lo,p+.016)],steel,M.PLAIN);
        }
      }
    }
  }
  return 11;
}

// International Rd 1813–14. Glass shopfront, dark service bays and
// freestanding display stands under the painted band.
// Chillicothe Diesel (1813 square on, 5946 from the south-east, both 2026): a grey ribbed hall whose gable faces the yard with its
// ridge near the north end, so the roof runs down in one long slope to under 3 m at the south corner. u runs from the middle of the front.
function dieselShop({W,M,detail,cx,cz,base,grade,fill,wall,beam,paint,zinc,white,steel,black,yellow}) {
  const x=cx+11.43,y=grade(x,cz)+.156, width=19.86, low=base-y;
  const grey=paint('#b9bab4'),dark=paint('#363738'),roof=paint('#b7a79c');
  const f=wall(x,cz,1,0,y);
  const line=[[-19.25,4.55],[-10.75,5.35],[-1.25,4.68],[19.25,2.9]];
  const top=u=>{ const i=u<line[1][0]?0:u<line[2][0]?1:2,[a,h]=line[i],[b,k]=line[i+1]; return h+(k-h)*(u-a)/(b-a); };
  for(const r of [0,-width]) for(let i=1;i<line.length;i++) {
    const [a,h]=line[i-1],[b,k]=line[i];
    W.face([f.point(a,low,r),f.point(b,low,r),f.point(b,k,r),f.point(a,h,r)],grey,M.METAL,[[a,low],[b,low],[b,k],[a,h]]);
  }
  for(const [u,h] of [line[0],line[3]]) W.face([f.point(u,low,0),f.point(u,low,-width),f.point(u,h,-width),f.point(u,h,0)],grey,M.METAL,[[0,low],[width,low],[width,h],[0,h]]);
  for(let i=1;i<line.length;i++) {
    const [a,h]=line[i-1],[b,k]=line[i],A=i===1?a-.2:a,B=i===3?b+.2:b;
    W.face([f.point(A,h+.04,.2),f.point(B,k+.04,.2),f.point(B,k+.04,-width-.2),f.point(A,h+.04,-width-.2)],roof,M.METALROOF,[[0,A],[0,B],[width,B],[width,A]]);
    if(detail)W.face([f.point(A,h-.16,.21),f.point(B,k-.16,.21),f.point(B,k+.05,.21),f.point(A,h+.05,.21)],dark,M.PLAIN);
  }
  fill(x-width-1.52,cz+2.082,base,3.05,8.71,y+3.2-base,grey,M.METAL);
  for(const [u,r] of [[-3.2,-3],[.7,-5],[2.6,-5],[11.6,-4]]) {
    f.box(u,top(u),.18,.75,steel,.18,r);
    f.box(u,top(u)+.75,.36,.1,zinc,.36,r-.09);
  }
  if(!detail)return .51;
  // The open bay under the ridge; at the far end one closed dark door.
  f.box(-10.55,-.23,4.2,4.75,steel,.063); f.box(-10.55,-.22,3.95,4.6,black,.015,.075); f.box(-10.55,4.02,3.95,.36,dark,.032,.091,M.ROLL_UP);
  f.box(16.75,-.2,2.1,2.4,dark,.07); f.box(16.75,-.16,1.94,2.28,paint('#4b4d4c'),.02,.08,M.ROLL_UP); f.lamp(18.3,2.2);
  f.lamp(-11,4.85); f.lamp(11.6,2.95); f.lamp(-1.4,4.2);
  f.label(-4.6,2.95,5.1,1.25,['CHILLICOTHE','DIESEL INC'],'#ffffff','#232c39');
  for(const [u,w] of [[-6.3,1.75],[-4.4,1.9],[-2.65,1.3]])f.window(u,1.65,w,1.25,zinc);
  f.window(1.65,1.65,1.8,1.25,dark);
  f.window(5.2,1.7,.95,1.2,dark);
  f.box(3.95,-.12,1.05,2.4,dark);
  f.pane(3.95,.95,.72,1.2,[0,0,.11]);
  f.box(3.6,.97,.05,.19,zinc,.06,.14);
  for(const u of [-8.2,-.9,7.3,13.2]) f.box(u,-.3,.097,top(u)+.2,steel,.13);
  f.box(11.6,.13,1.2,.95,steel,1.18,.031,M.LOUVER);
  for(const u of [10.8,12.5]) f.box(u,-.19,.131,1.36,yellow,.13,1.31);
  // Stands with mixed castings, pallet skids and a wheeled parts cart.
  for(const [i,u] of [-4.6,-2.4,.9,7.2].entries()){
    const metal=[zinc,paint('#887551'),dark,paint('#88734c')][i];
    for(const side of [-1,1]){
      f.box(u+side*.54,.061,.092,.671,dark,.96,.91);
      f.box(u+side*.54,.03,.19,.136,black,.224,1.73);
      f.box(u+side*.54,.03,.19,.136,black,.224,.878);
    }
    f.box(u,.71,1.48,.094,steel,1.182,.752);
    f.box(u,.809,1.01,.52,metal,.669,.931);
    f.box(u+.207,1.28,.426,.35,zinc,.46,1.06,M.LOUVER);
    for(let j=0;j<5;j++)f.box(u-.41+j*.134,1.216,.07,.239,dark,.271,1.54);
    beam([x+.933,y+1.175,cz-u+.48],[x+1.214,y+1.613,cz-u+.534],.082,zinc);
  }
  return 2.42;
}

export function harvesterLines({W,b,detail,beam,fill,grade,paint,black,zinc}) {
  if(!detail||b.industrialSite.model!=='plumbing')return;
  const wood=paint('#876843');
  const poles=[[922.33,3559.44],[923.14,3584.91],[923.75,3610.56],[923.93,3639.63]].map(([x,z],i)=>{
    const [u,v]=W.fr.toLocal(x,z);
    x=u+W.fr.cx;z=v+W.fr.cz;
    const y=grade(x,z);
    fill(x,z,y-.2,.244,.244,10.74,wood);
    fill(x,z,y+9.99,3.48,.158,.151,wood);
    for(const s of [-1,1]){
      beam([x,y+8.97,z],[x+s*1.23,y+9.97,z],.061,wood);
      fill(x+s*1.52,z,y+10.089,.082,.082,.21,zinc);
      if(i===2) {
        fill(x+s*.378,z,y+8.42,.432,.427,.752,zinc);
        fill(x+s*.378,z,y+9.155,.463,.473,.073,black);
      }
    }
    return [x,y+10.34,z];
  });
  for(let j=1;j<poles.length;j++) for(const u of [-1.52,0,1.52,.27]){
    const p=t=>poles[j-1].map((k,i)=>k+t*(poles[j][i]-k)+(i===0?u:i===1?(u===.27?-3.76:0)-3.42*t*(1-t):0));
    for(let a=0;a<10;a++)beam(p(a/10),p((a+1)/10),u===.27?.041:.026,black);
  }
}
