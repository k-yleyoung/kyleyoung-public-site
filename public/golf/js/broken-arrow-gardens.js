// Broken Arrow Road between Blackhawk and Fairview. Reference numbers
// identify views in Chillicothe Street References. Trim, concealed returns
// and planting depths are estimates. All heights use the existing fitted
// floor unless a detail has its own terrain anchor.
import {frame,group} from './north-washington-fronts.js';
import {hasChillicotheCivicMap} from './civic-geometry.js';

const white='#eeece1',cream='#ded6c6',oak='#a48a65',umber='#72593f';
const edge=(b,i,j)=>frame(b.poly[i],b.poly[j]);
const top=[0,1,0];
function yard(f,u,d){
  const [x,,z]=f.p(u,0,d);
  return group({near:true,at:[x,z]});
}

function louvre(g,f,u,y,r){
  for(const [a,d,c] of [[r,.086,white],[r-.054,.103,'#8a8475']]){
    g.face(Array.from({length:8},(_,i)=>{
      const t=i*Math.PI/4;
      return f.p(u+a*Math.cos(t),y+a*Math.sin(t),d);
    }),c,'PLAIN',f.n);
  }
  for(let i=-1;i<=1;i++){
    const w=(r-.07)*(1-.098*i*i);
    g.quad(f,u-w,y+i*.067-.016,w*2,.032,.123,cream);
  }
}

// 3478. Basement garage beneath the cream siding. The white stairs
// descend across the lawn to the driver's left, not towards the road.
function cornerDeck(b,g){
  const f=edge(b,3,0),garage=edge(b,2,3);
  const features=b.fit.features.map(v=>v.kind==='porch'&&v.face==='front'?
    {...v,skirt:'lattice',skirtColour:'#dbdad1',railing:[.01,.985]}:v);
  for(const d of [.55,1.79]){
    for(const [h,c] of [[.83,white],[-.05,'#d1d0c6']]){
      const depth=h>0?.094:.178;
      const pts=[[4.17,h-1.30],[5.55,h+.08],[5.55,h+.08-depth],[4.17,h-1.3-depth]];
      g.face(pts.map(([u,y])=>f.p(u,y,d)),c,'WOOD',f.n);
      g.face(pts.map(([u,y])=>f.p(u,y,d-.059)),c,'WOOD',f.n.map(n=>-n));
      g.face([f.p(4.17,h-1.30,d),f.p(5.55,h+.08,d),f.p(5.55,h+.08,d-.059),
        f.p(4.17,h-1.30,d-.059)],c,'WOOD',top);
    }
    g.box(f,4.17,-1.75,.105,1.42,d+.02,.106,white,'WOOD',{back:true});
    g.box(f,5.43,-.15,.105,1.19,d+.02,.106,white,'WOOD',{back:true});
    for(let i=1;i<=7;i++)g.quad(f,4.23+i*.154,-1.29+i*.154,.044,.82,d+.009,white);
  }
  g.box(f,5.44,-.165,6.86,.16,2.14,.128,white,'WOOD');
  g.quad(f,.02,-2.17,5.41,2.18,.023,'#cfcdbc','STUCCO');
  for(const u of [1.24,3.37]){
    g.quad(garage,u,-.73,.89,.46,.064,cream);
    g.quad(garage,u+.055,-.674,.78,.344,.082,'#453f38','GLASS');
  }
  return {features};
}

// 3506. Shallow clipped corners on both garage openings, a mottled
// limewash and an uneven line of pale edging blocks along the flower bed.
// The rooms right of the garages stand back between corners 4 and 5.
function limewash(b,g){
  const f=edge(b,3,4),rooms=edge(b,5,6),groups=[];
  for(const u of [2.456,5.964]){
    g.box(f,u-1.57,1.992,3.14,.19,.16,.16,white,'WOOD');
    for(const s of [-1,1]){
      const x=u+s*1.455;
      g.face([f.p(x,1.67,.165),f.p(x,2.01,.165),f.p(x-s*.34,2.01,.165)],white,'WOOD',f.n);
      g.quad(f,x-(s<0?.1:0),-.3,.105,2.34,.131,white,'WOOD');
    }
  }
  g.quad(rooms,12.79-f.L,.69,.064,1.46,.12,white);
  g.quad(f,.88,2.187,6.63,.41,.046,white,'SIDING');
  for(let i=0;i<17;i++){
    const u=11.64-f.L+i*.453,d=2.271-.014*(i-5)**2;
    const stone=yard(rooms,u,d);
    stone.box(rooms,u-.221,-.089,.44,.21+.011*(i%3),d,.165,
      i%3?'#d9d6c7':'#beb9a8','STONE',{sides:false,back:true});
    groups.push(stone.data());
  }
  return {groups,brickVariation:true};
}

// 3317, 3504. The open garage and left chimney share pale gable ends.
// The porch has a light siding panel behind the white railing.
function ranch(b,g){
  const f=edge(b,5,4),east=edge(b,2,1),west=edge(b,0,5);
  // Wider white slats wrap the rail's narrow steel balusters.
  for(let i=1;i<44;i++){
    const x=5.312+i*.145;
    g.quad(f,x-.023,.191,.046,.636,1.644,white);
  }
  g.quad(f,5.27,.01,8.07,2.63,.012,'#d8d3c9','SIDING');
  g.quad(west,.06,-.16,west.L-.12,2.92,.019,'#dad5c5','SIDING');
  g.box(west,6.97,-1.38,1.07,6.29,.6,.65,'#916b53','BRICK');
  g.box(west,6.86,4.9,1.3,.143,.68,.78,cream,'STONE');
  g.quad(west,8.82,1.07,.83,1.07,.043,white);
  g.quad(west,8.89,1.14,.69,.93,.061,'#343735','GLASS');
  g.quad(west,8.89,1.65,.69,.04,.073,cream);
  louvre(g,east,3.91,4.04,.269);
  louvre(g,west,6.71,4.11,.265);
  return {style:{wall2:{material:'siding',colour:'#d6cdb8',where:'gables'}}};
}

// 3507–08. Vertical siding overhangs the garage door, with brick returns
// below and a metal-capped chimney by the enclosed side yard.
function returnBay(b,g){
  const f=edge(b,3,4),side=edge(b,5,0);
  g.box(f,.47,2.21,8.03,1.88,.291,.32,'#a3a8a1','WOOD',{bottom:true,top:false});
  g.box(f,.393,2.112,8.183,.114,.325,.342,cream,'WOOD',{bottom:true});
  for(const u of [2.09,6.22]){
    g.quad(f,u,2.49,.91,1.36,.312,white,'WOOD');
    g.quad(f,u+.07,2.56,.77,1.22,.334,'#525d59','GLASS');
    g.quad(f,u+.41,2.56,.045,1.21,.347,white);
    g.quad(f,u+.07,2.828,.77,.037,.354,white);
  }
  g.box(side,9.88,-.62,.91,6.03,.62,.69,'#8a6248','BRICK');
  g.box(side,9.79,5.41,1.09,.13,.71,.82,'#3d3932','METAL');
  return {brickVariation:true};
}

// 3509. The split level projects over the two lower window wells.
// The left return keeps its four existing windows. The equipment box
// and trellises hug that wall and leave both routes to the entry clear.
function split(b,g){
  const f=edge(b,2,3),side=edge(b,1,2),groups=[];
  const grey='#cacbc4';
  g.box(f,.027,1.49,11.17,2.17,.405,.45,grey,'SIDING',{bottom:true});
  g.box(f,.012,1.461,11.2,.105,.456,.49,white,'WOOD',{bottom:true});
  g.box(f,-.14,3.594,11.49,.119,.641,.78,white,'WOOD',{bottom:true});
  for(const u of [.043,11.09])g.quad(f,u,1.54,.086,2.05,.426,white);
  for(const u of [2.61,7.81]){
    g.box(f,u-.585,2.059,1.17,1.45,.461,.067,white,'WOOD');
    g.quad(f,u-.491,2.15,.982,1.269,.475,'#49504b','GLASS');
    g.quad(f,u-.505,2.768,1.01,.049,.494,white);
    g.box(f,u-.62,2.025,1.24,.075,.521,.124,white,'WOOD');
    g.quad(f,u-.463,2.862,.926,.514,.486,'#60635a','LOUVER');
  }
  for(const u of [4.1,6.42]){
    for(let i=0;i<4;i++)g.quad(f,u+i*.139,-.31,.033,1.79,.417,'#5b6747','METAL');
    for(let i=0;i<6;i++)g.quad(f,u-.04,.04+i*.23,.509,.027,.425,'#566344','METAL');
  }
  const ac=yard(side,4.45,.82);
  ac.box(side,3.69,-.2,1.53,.23,1.66,1.56,'#b7b6ae','CONCRETE');
  ac.box(side,3.95,.03,1.03,.91,1.46,1.09,'#979a8c','METAL',{back:true});
  ac.quad(side,4.036,.137,.846,.72,1.482,'#5d605a','LOUVER');
  ac.box(side,3.91,.94,1.11,.07,1.5,1.17,'#b6b8a8','METAL');
  groups.push(ac.data());
  return {groups};
}

// 3318 and 3511. Both entrances have flared hipped canopies. The lower
// shingle skirt turns around the chimney end and steps between the
// canopies, leaving a clear opening above each timber landing.
function mansard(b,g){
  const f=edge(b,1,2),side=edge(b,0,1);
  const colour='#807365',shingles='#78695c';
  const features=b.fit.features.filter(v=>!(v.kind==='chimney'&&v.u<.5)).map(v=>{
    if(v.kind==='porch')return {...v,roof:'none',deckColour:oak,skirt:'lattice',skirtColour:umber};
    if(v.kind==='cladding')return {...v,colour,y0:2.12};
    return v;
  });
  for(const [wall,a,z] of [[f,-.03,4.61],[f,7.06,16.88],[f,19.36,f.L+.03],[side,-.04,side.L+.03]]){
    g.face([wall.p(a,.947,.53),wall.p(z,.947,.53),wall.p(z,1.54,.009),wall.p(a,1.54,.009)],shingles,'SHINGLE',top);
    g.quad(wall,a,.87,z-a,.094,.539,'#c7baa7','WOOD');
    g.face([wall.p(a,.87),wall.p(z,.87),wall.p(z,.87,.53),wall.p(a,.87,.53)],cream,'WOOD',[0,-1,0]);
  }
  // Leave the narrow side window in the survey unobstructed.
  g.quad(side,.06,1.46,side.L-.12,2.86,.016,colour,'SHINGLE');
  g.box(side,3.13,-1.77,1.17,8.03,.561,.59,'#8b5844','BRICK');
  g.box(side,3.05,6.24,1.33,.147,.626,.74,'#a6a296','STONE');
  for(const [x,z] of [[.03,4.58],[7.07,16.87],[19.37,23.79]])
    g.quad(f,x,1.51,z-x,.796,.021,shingles,'SHINGLE');
  for(const [x,z] of [[.03,2.31],[4.08,4.58],[7.07,8.37],[10.17,14.07],[15.89,16.87],[19.37,19.76],[21.58,23.79]])
    g.quad(f,x,2.306,z-x,1.975,.021,shingles,'SHINGLE');
  for(const u of [3.2,9.25,14.97,20.66]){
    g.box(f,u-1.11,3.79,2.22,.126,.42,.47,cream,'WOOD',{bottom:true});
    g.quad(f,u-.891,3.73,1.782,.551,.022,shingles,'SHINGLE');
    g.quad(f,u-.78,2.954,1.56,.061,.115,cream);
  }
  for(const u of [5.835,18.117]){
    g.quad(f,u-1.25,2.533,2.5,1.75,.027,shingles,'SHINGLE');
    for(const s of [-1,1]){
      const a=f.p(u+s*1.29,2.69,1.35),c=f.p(u+s*.37,3.91,-.057);
      g.face([a,c,f.p(u+s*1.31,2.69,-.057)],shingles,'SHINGLE',top);
      g.box(f,u+s*1.265-.05,2.57,.108,.127,1.33,1.35,cream,'WOOD',{bottom:true});
      g.box(f,u+s*1.294-.052,.41,.104,.86,1.24,.109,oak,'WOOD',{back:true});
      g.box(f,u+s*1.294-.04,1.2,.09,.094,1.28,1.3,oak,'WOOD',{bottom:true});
      const r=u+s*.83;
      for(const side of [1,-1]){
        const x=r+side*.047;
        g.face([f.p(x,.33,1.21),f.p(x,-.99,2.43),f.p(x,-1.24,2.43),f.p(x,.08,1.21)],
          umber,'WOOD',f.t.map(v=>v*side));
      }
      g.box(f,u+s*1.08-.208,1.185,.43,.081,1.267,.096,oak,'WOOD');
      for(let i=0;i<6;i++){
        const d=1.287+i*.196;
        const x=u+s*.83;
        const y=1.188-i*.213;
        const pts=[f.p(x,y-.82,d),f.p(x,y,d),f.p(x,y-.049,d+.041),f.p(x,y-.87,d+.041)];
        g.face(pts,oak,'WOOD',f.t);
        g.face([...pts].reverse(),oak,'WOOD',f.t.map(n=>-n));
      }
    }
    g.face([f.p(u-1.29,2.69,1.35),f.p(u+1.29,2.69,1.35),
      f.p(u+.37,3.91,-.057),f.p(u-.37,3.91,-.057)],'#948371','SHINGLE',top);
    g.box(f,u-1.33,2.56,2.66,.14,1.39,1.43,'#b5a48d','WOOD',{bottom:true,top:false});
  }
  return {features,brickVariation:true};
}

// 3319. On the corner with Fairview, a band of four smoked lights
// runs above the pale garage door, set in a deep brown surround.
function fanlights(b,g){
  const f=edge(b,3,4),side=edge(b,4,5),groups=[];
  const bronze='#423125';
  g.box(f,14.46,1.73,5.18,.41,.148,.166,bronze,'WOOD');
  for(const u of [14.49,19.48])g.box(f,u,-.49,.123,2.36,.129,.168,bronze,'WOOD');
  for(let i=0;i<4;i++){
    g.quad(f,14.719+1.19*i,1.811,1.087,.223,.164,'#988e7c','GLASS');
    g.quad(f,14.719+1.19*i,1.985,1.087,.045,.187,'#c0b296');
  }
  g.box(f,14.37,2.13,5.41,.13,.288,.319,bronze,'WOOD',{bottom:true});
  for(let i=0;i<10;i++){
    const bed=yard(side,.67+i*.825,1.887);
    bed.box(side,.214+i*.825,-.137,.811,.215,1.887,.191,i%2?'#978679':'#ac9579','STONE',{back:true});
    groups.push(bed.data());
  }
  // Continue the dark edge beneath the hip on the garage return.
  g.box(side,-.09,2.34,side.L+.18,.152,.23,.291,bronze,'WOOD',{bottom:true});
  return {groups,planting:b.fit.planting.map(p=>p.face==='right'?{...p,colour:'#626c3e',h:.74}:p)};
}

const sites=new Map([
  [185,[-309.6,-578.5,[3478],cornerDeck]],
  [175,[-282,-637.4,[3506,3503],limewash]],
  [173,[-261.6,-634.8,[3317,3504,938],ranch]],
  [183,[-205.1,-597.2,[3507,3508],returnBay]],
  [170,[-174,-635.4,[3509,935],split]],
  [171,[-163,-634.9,[3318,3511],mansard]],
  [184,[-171.3,-589.6,[3319],fanlights]],
]);

export function fitBrokenArrowGardens(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  let changed=false;
  const buildings=course.buildings.map(b=>{
    const site=sites.get(b.id);
    if(!site||b.kind!=='house'||b.fit?.arrowGardenViews||!b.fit?.features?.length||
      !b.fit.streetReference||b.poly?.[0]?.[0]!==site[0]||b.poly[0][1]!==site[1])return b;
    const g=group({near:true});
    const {groups=[],style,...details}=site[3](b,g);
    changed=true;
    return {...b,style:style?{...b.style,...style}:b.style,fit:{...b.fit,...details,
      arrowGardenViews:site[2],streetDetails:[...(b.fit.streetDetails??[]),g.data(),...groups]}};
  });
  if(changed)course.buildings=buildings;
}
