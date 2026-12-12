// Green Street, May 2026. Angles and colours estimated from views 1489
// (-364.29,3400.97), 1490 (-394.54,3401.42), 1493 (-424.92,3401.68).
// Retain the USA Structures shed outline and the original L-shaped tower pad.
import { fitIndustrialRoad } from './industrial-road.js';
import { SURFACE } from './config.js';

const shedID = 823001743, towerID = 209164303;
const containerID = 810000033;
const shippingBox = [[-383.15,3375.52],[-370.99,3375.81],[-371.05,3378.25],[-383.21,3377.96]];
const barrier = (from,to) => ({kind:'board-fence',finish:'woven-wire',path:[from,to],height:1.96,colour:'#999e9d'});
const apron = (poly, material='concrete') => ({poly,material,driveable:true,colour:material==='gravel'?'#cbbfa8':'#c4bcae'});
const yard = [
  apron([[-431.35,3359.12],[-400.33,3358.77],[-400.18,3383.57],[-398.94,3397.56],
    [-427.4,3397.82],[-430.21,3394.04]],'gravel'),
  apron([[-400.34,3369.63],[-395.94,3369.57],[-396.23,3353.5],[-391.99,3345.43],
    [-371.56,3345.78],[-371.11,3368.78],[-383.22,3368.98],[-387.48,3372.02],
    [-388.79,3383.82],[-387.01,3392.49],[-382.5,3397.25],[-398.94,3397.56],
    [-400.18,3383.57]]),
  apron([[-384.25,3374.25],[-369.49,3374.61],[-369.6,3379.31],[-384.36,3378.94]],'gravel'),
];

export function greenStreet(course, land, contains) {
  const rows = course.buildings;
  if (!course.outerSouthAtlas || course.origin?.e!==452450 || course.origin?.n!==4406715) return;
  fitIndustrialRoad(course, land, contains);
  const barn = rows.findIndex(b=>b.id===shedID && b.alignment && b.kind==='industrial');
  const tower = rows.findIndex(b=>b.id===towerID && b.kind==='house' && !b.door && !b.fit);
  if (barn<0 || tower<0 || rows.some(b=>b.id===containerID)) return;
  const shop = rows[barn], base = rows[tower];
  oppositeHomes(rows);
  if (!contains(-413,3373,shop.poly) || !contains(-382.5,3360,base.poly)) return;
  rows[barn] = {...shop, workshop:{ref:1493,model:'green',baySide:90},height:4.68,ridge:5.72,
    roofParts:shop.roofParts.map(r=>({...r,eave:4.68,ridge:5.72,datum:215.68})),
    style:{...shop.style,wallColour:'#c36350',trim:'#665f58',roofColour:'#8a847d',metalPanelWidth:.37},
    fit:{foundation:{material:'metal',colour:'#a04735'}}};

  // The front gate is drawn folded inward, leaving the concrete lane open.
  const fence = [barrier([-400.14,3383.5],[-398.44,3387.83]),
    barrier([-398.44,3387.83],[-397.78,3383.67]),
    barrier([-389.89,3388.02],[-390.41,3383.96]),
    barrier([-389.89,3388.02],[-351.1,3388.73])];
  const {roofParts, ...podium} = base;
  rows[tower] = {...podium,kind:'industrial',name:'Chillicothe Training Center',roof:'flat',
    height:14.7,ridge:15.79,storeys:5,front:3.167,greenSite:'tower',style:{form:'commercial',roof:'flat'},
    fit:{features:fence}};
  rows.push({id:containerID,kind:'shed',poly:shippingBox,front:3.165,height:2.79,ridge:2.79,
    roof:'flat',greenSite:'container',style:{roof:'flat',wall:'metal',wallColour:'#d2dd49'}});
  const g=course.surface;
  for(let j=Math.floor((3375-g.z0)/g.cell);j<=Math.ceil((3379-g.z0)/g.cell);j++)
    for(let i=Math.floor((-384-g.x0)/g.cell);i<=Math.ceil((-370-g.x0)/g.cell);i++) {
      if (i<0 || i>=g.w || j<0 || j>=g.h) continue;
      if (contains(g.x0+(i+.5)*g.cell,g.z0+(j+.5)*g.cell,shippingBox)) land[j*g.w+i]=SURFACE.BUILDING;
    }
  course.features={...course.features,surveyedPavement:[...(course.features?.surveyedPavement??[]),...yard]};
  // False canopy returns at the tower itself and in the open gravel apron.
  course.photoTreeExclusions=[...(course.photoTreeExclusions??[]),[-382.5,3362.5,15.995,2],
    [-425.5,3395.5,9.15,3],[-412.5,3406.5,8.79,2],[-382.5,3405.5,11.01,2]];
}

// One writer for the stepped, corrugated training structure and the yellow
// box in the foreground. The local +v axis points toward Green Street.
export function buildGreenSite(W,b,{left,right,front,back,base,floor,detail,ground,signs},mat,paint) {
  const ivory=paint('#e6dd9e'), straw=paint('#e7dda0'), pale=paint('#f3ebbd');
  const zinc=paint('#b2bec4'), steel=paint('#828c90'), charcoal=paint('#343c42');
  const blue=paint('#2a4b94'), gunmetal=paint('#49555d'), trim=paint('#c9b974');
  const box = (l,r,y,h,a,c,col,m=mat.PLAIN)=>W.box3(l,r,y,h,a,c,col,m);
  const fill = (x,z,y,w,d,h,col) => box(x-w/2,x+w/2,y,y+h,z-d/2,z+d/2,col);
  if (b.greenSite==='container') {
    const top=floor+2.61, yellow=paint('#d2dc53'), edge=paint('#b2bd43');
    box(left,right,base,top,back,front,yellow,mat.METAL);
    if (!detail) return;
    for (const v of [back,front]) {
      for(const y of [floor-.04,top-.084]) fill(0,v,y,right-left+.03,.094,.09,edge);
      for (let i=0;i<=38;i++) {
        const u=left+.113+(right-left-.226)*i/38;
        const a=v===back?-.05:.05;
        const p=(du,y,d)=>[u+du,y,v+d];
        W.face([p(-.07,base,0),p(-.04,base,a),p(-.04,top-.073,a),p(-.07,top-.073,0)],edge,mat.PLAIN);
        W.face([p(.07,base,0),p(.04,base,a),p(.04,top-.073,a),p(.07,top-.073,0)],yellow,mat.PLAIN);
        W.face([p(.04,base,a),p(-.04,base,a),p(-.04,top-.073,a),p(.04,top-.073,a)],yellow,mat.PLAIN);
      }
    }
    for(const u of [left,right]) for(const z of [back+.24,-.21,.21,front-.24]) {
      fill(u,z,floor,.077,.053,top-floor,edge);
      fill(u,z,floor+1.06,.114,.28,.046,steel);
    }
    return;
  }
  const L=left+3.35, R=L+2.51, rear=front-7.09;
  const h=2.92, level=n=>floor+h*n;
  // Each setback has its own accessible-looking roof line at both LODs.
  box(left,right,base,level(1),rear,front,ivory,mat.METAL);
  box(right-5.96,right-1.56,base,level(1),back,rear,ivory,mat.METAL);
  if (detail) box(right-1.56,right,base,floor,back,rear,steel,mat.CONCRETE);
  box(L,right-1.57,level(1),level(2),rear,front,pale,mat.METAL);
  box(R,R+2.57,level(2),level(3),rear,front-1.54,straw,mat.METAL);
  box(L,R,level(1),level(5),rear,front,ivory,mat.METAL);
  W.face([[L,floor,front+.011],[R,floor,front+.011],[R,level(5),front+.011],[L,level(5),front+.011]],zinc,mat.PLAIN);
  if (!detail) return;
  // Tube rails in two perpendicular planes, including the return at each
  // outer corner. The distant model retains only the underlying decks.
  function rail(x0,z0,x1,z1,y,pickets=false) {
    const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/(pickets ? .17 : 1.38));
    for(let i=0;i<=n;i++) {
      const width=pickets && i>0 && i<n ? .024 : .048;
      fill(x0+(x1-x0)*i/n,z0+(z1-z0)*i/n,y,width,width,1.06,gunmetal);
    }
    for(const t of pickets?[.09,1.04]:[.51,1.04])
      fill((x0+x1)/2,(z0+z1)/2,y+t,Math.abs(x1-x0)+.055,Math.abs(z1-z0)+.055,.044,gunmetal);
  }
  function guard(x0,x1,a,c,y) {
    for(const u of [x0,x1]) rail(u,a,u,c,y);
    for(const v of [a,c]) rail(x0,v,x1,v,y);
  }
  guard(L+.038,R-.038,rear+.06,front-.06,level(5));
  for(const [n,x0,x1,z] of [[1,right-1.57,right,front],[2,R+2.57,right-1.57,front],[3,R,R+2.57,front]]){
    const y=level(n);
    rail(x0,z,x1,z,y);
    rail(x1,rear,x1,z,y);
    rail(x0,rear,x1,rear,y);
  }
  box(R,R+2.59,level(3)-.11,level(3),front-1.57,front,pale);
  W.face([[R,level(3)-.11,front-1.54],[R+2.57,level(3)-.11,front-1.54],
    [R+2.57,level(3)-.11,front],[R,level(3)-.11,front]],trim,mat.PLAIN);
  rail(R,front-.05,R+2.57,front-.05,level(2),true);
  // Banded joins between the modules, corner plates and locking pins.
  for(let i=0;i<=5;i++) {
    const y=level(i);
    fill((L+R)/2,front+.024,y-.058,R-L+.03,.063,.064,steel);
    for(const x of [L,R]) {
      fill(x,front+.053,y-.091,.126,.085,.143,trim);
      fill(x,front+.105,y-.041,.054,.027,.046,charcoal);
      fill(x,(rear+front)/2,y-.078,.058,front-rear,.087,zinc);
    }
  }
  for(const i of [1,2]) {
    const edge = i===1 ? right : right-1.57;
    fill((R+edge)/2,front,level(i)-.1,edge-R,.088,.103,pale);
  }
  // The corrugations on the long faces are deep enough to read against
  // the sky. Fold each ridge with two narrow faces in the near model.
  function ribs(x,z,n,dx,dz,low,high) {
    for(let i=0;i<n;i++){
      const p=(a,d,h)=>[x+dx*a-dz*d,h,z+dz*a-dx*d];
      const at=.16+i*.306;
      for(const side of [-1,1]) {
        const a=at+side*.083, k=at+side*.049;
        W.face([p(a,0,low),p(k,.044,low),p(k,.044,high),p(a,0,high)],side===1?trim:pale,mat.PLAIN);
      }
    }
  }
  ribs(L,rear,23,0,1,level(1)+.03,level(5)-.09);
  ribs(R,front,23,0,-1,level(3)+.03,level(5)-.09);
  ribs(right-1.57,front,15,-1,0,level(1)+.03,level(2)-.095);
  for(const y of [level(1)+.12,level(2)+.18,level(3)+.18]) {
    for(const u of [L+.11,R-.11])fill(u,front+.023,y,.097,.054,.14,steel);
  }
  // The south hatches alternate with solid end panels. A shallow recess,
  // rain hood and two hinges give the blue doors a readable edge.
  const hatch=(x,z,side,y,w,height)=>{
    const piece=(offset,low,wide,tall,d,col)=>{
      const depth=d+.008;
      if(side===0) fill(x+offset,z+d/2,y+low,wide,depth,tall,col);
      else fill(x+side*d/2,z+offset,y+low,depth,wide,tall,col);
    };
    piece(0,-.035,w+.09,height+.09,.046,charcoal);
    piece(0,0,w,height,.074,blue);
    piece(0,height+.025,w+.16,.061,.157,zinc);
    for(const t of [.17,.81]) piece(w/2-.022,height*t,.084,.093,.11,steel);
    piece(.11-w/2,height*.48,.106,.061,.127,pale);
  };
  for(const i of [0,2,4]) hatch((L+R)/2,front+.012,0,level(i)+1.1,1.03,.99);
  hatch(R+1.24,front-1.54,0,level(2)+.04,1.04,2.09);
  hatch(R,front-.74,1,level(3)+.034,.94,2.19);
  hatch(R+2.57,front-3.14,1,level(2)+.037,.94,2.16);
  hatch(right-1.57,front-2.5,1,level(1)+.037,.95,2.17);
  hatch(L,front-2.95,-1,level(2)+.03,.95,2.12);
  hatch(left+1.31,front,0,floor+.025,.98,2.15);
  hatch(right,front-1.09,1,floor+.03,.98,2.12);
  // Galvanized exterior staircase with a pair of side stringers.
  for(let i=0;i<15;i++) {
    fill(right-.76,back+1.26+i*.285,floor+(i+1)*h/15-.083,1.16,.31,.083,steel);
    if(i%3===0) for(const x of [right-1.31,right-.21]) fill(x,back+1.26+i*.285,floor+(i+1)*h/15,.053,.053,1.07,gunmetal);
  }
  for(const x of [right-1.31,right-.21]) for(const t of [-.17,.58,1.14]) {
    const point=(z,y)=>[x,floor+y+t,back+z];
    W.face([point(1.08,0),point(5.43,h),point(5.43,h+.074),point(1.08,.074)],gunmetal,mat.PLAIN);
  }
  // West landing and projecting steel frame at the roof corner.
  box(L-1.06,L,level(2)-.114,level(2),front-3.88,front-1.98,steel);
  rail(L-1.06,front-3.88,L-1.06,front-1.98,level(2));
  for(const z of [front-3.88,front-1.98]) rail(L-1.06,z,L,z,level(2));
  for(const x of [L+.31,R-.81]) fill(x,front-.27,level(5),.096,.096,1.46,steel);
  fill((L+R)/2-.25,front-.27,level(5)+1.43,1.73,.112,.1,zinc);
  fill(R-.1,rear+.12,level(5),.046,.046,2.04,zinc);

  // Two benches and a planked top on the concrete training apron.
  const deck = ground(-380.4,3365.39)+.091;
  const [u,v]=W.fr.toLocal(-380.4,3365.39);
  for (const z of [v-.61,v+.61]) fill(u,z,deck+.433,2.24,.27,.064,paint('#8d745b'));
  for (const z of [v-.24,v,v+.24]) fill(u,z,deck+.778,2.32,.228,.054,paint('#a28562'));
  for (const x of [u-.74,u+.74]) {
    fill(x,v,deck+.375,.104,1.48,.06,gunmetal);
    for(const z of [v-.24,v+.24]) fill(x,z,deck-.13,.081,.081,.92,gunmetal);
  }

  // The plate sits on its own posts in front of the wire, facing south.
  const x=-385.72,z=3388.32, y=ground(x,z);
  const pt=(a,t,d)=>[x+a,y+t,z+d];
  for(const u of [-.64,.64]) {
    const [a,c]=W.fr.toLocal(x+u,z);
    fill(a,c,y-.09,.092,.091,1.61,charcoal);
  }
  signs.push({text:'Chillicothe',drawLettering(ctx,w,h) {
    ctx.fillStyle='#675443';
    ctx.textAlign='center';
    ctx.font='bold '+h*.139+'px Georgia,serif';
    ctx.fillText('TRAINING',w*.31,h*.203);
    ctx.fillText('CENTER',w*.31,h*.352);
    ctx.beginPath();
    ctx.arc(w*.777,h*.292,h*.218,0,Math.PI*2);
    ctx.fill();
    ctx.fillStyle='#d8b46b';
    ctx.beginPath();
    ctx.moveTo(w*.69,h*.421);
    ctx.lineTo(w*.775,h*.166);
    ctx.lineTo(w*.856,h*.421);
    ctx.fill();
    ctx.fillStyle='#594c42';
    ctx.font=h*.268+'px Georgia,serif';
    ctx.fillText('Chillicothe',w*.5,h*.762,w*.917);
  },corners:
    [pt(-1.01,.41,.076),pt(1.01,.41,.076),pt(1.01,1.59,.076),pt(-1.01,1.59,.076)]});
}

// Reverse views on Green. The west house has white metal roofing, the
// middle house has a red hip, and the cream house looks toward the yard.
function oppositeHomes(rows) {
  const white='#ece8de', coal='#3a3b39', wood='#796655';
  const window=(u,w=.91,face='front',shutters,y=.82,h=1.23)=>({
    kind:'window',u,w,face,y,h,shutters,panes:[1,2],style:'double-hung',projectingCasing:true,casingWidth:.059});
  const door=(u,colour,face='front')=>({kind:'door',u,face,w:.94,h:2.03,colour,glazedPanel:{sill:.82,tint:.17}});
  const light=(u,face='front')=>({kind:'lantern',u,face,y:1.81});
  const porch=(u0,u1,depth,options)=>({kind:'porch',u0,u1,depth,roof:'none',columns:0,...options});
  const drain=(u,face='front')=>({kind:'downspout',u,face});
  const plant=(u,w,h,colour)=>({kind:'shrub',w,h,u,colour,out:.9});
  function house(id,views,camera,floor,paint,roof,features,planting=[],approach) {
    const i=rows.findIndex(b=>b.id===id && !b.fit && !b.door && b.kind==='house' && !b.style?.source);
    if(i<0) return;
    const b=rows[i];
    rows[i]={...b,...approach,style:{source:'seen',form:'ranch',storeys:1,wall:'siding',wallColour:paint,
      roof:b.roof,roofColour:roof,roofMaterial:id===277327625?'shingle':'metal',trim:white,
      wall2:null,garage:{type:'none'},porch:'none',shrubs:'none',bay:'none',chimney:'none',shutters:null},
      fit:{floor,foundation:{height:.58},openings:'full',features,planting,
        streetReference:{street:'Green',views,camera}}};
  }
  house(493870702,[1489,1492,1494],[-424.92,3401.68],215.47,'#e3ded4','#905b52',[
    window(.145,1.07),door(.478,'#56473c'),window(.759,1.21,'front',coal),light(.376),
    porch(.262,.936,2.39,{roof:'shed',columns:3,postWidth:.129,postTrim:false,postColour:coal,
      roofRise:.37,deckColour:wood,colour:wood,skirt:'lattice',railing:[.019,.976],railPattern:'open',
      ramp:{side:'right',width:1.11,length:3.13},soffit:true}),
    window(.136,.85,'left',coal),window(.332,.91,'left',coal),window(.584,.95,'left',coal),
    window(.824,.77,'left',null,1.34,.69),drain(.017),drain(.967,'left'),
    window(.318,.92,'right'),window(.71,.95,'right'),
  ]);
  house(1000848441,[1494,1495,1496],[-424.92,3401.68],215.12,'#a7b0ac','#c3c0ba',[
    window(.112,1.31),door(.343,white),light(.423),window(.552,1.09),window(.819,.81),
    window(.339,.88,'left'),window(.776,.89,'left'),drain(.019),drain(.982),
    porch(.253,.488,1.32,{concreteColour:'#aea596'}),
  ],[plant(.118,1.73,1.03,'#536527'),plant(.198,1.06,.76,'#4e6734'),
    plant(.603,1.61,1.23,'#738348'),plant(.802,1.2,.56,'#385631')],
    {entryWalk:{material:'concrete',path:[[-432.86,3405.04],[-432.87,3413.95]],widths:[.87,.87]}});
  house(277327625,[1491,1494],[-394.54,3401.42],216.72,'#e2d8c2','#978c7c',[
    window(.17,1.24),door(.38,'#705041'),light(.433),window(.568,1.09),
    porch(.242,.523,1.66,{roof:'gable',columns:2,postWidth:.12,roofRise:.91,
      roofTieIn:2.39,gableMaterial:'siding',gableColour:white,colour:'#746658'}),
    window(.896,.99,'right'),door(.722,'#616055','right'),light(.764,'right'),
    window(.523,.85,'right'),window(.369,.89,'right'),drain(.96),
    {kind:'garage-door',face:'right',u:.158,w:4.57,h:2.36,colour:'#877f73',openDepth:4.11},
  ],[],{driveway:{material:'gravel',path:[[-389.9,3404.97],[-390.15,3418.65],[-388.82,3435.11],[-384.37,3437.07]],
    widths:[4.94,6.69,8.52,5.67]}});
}
