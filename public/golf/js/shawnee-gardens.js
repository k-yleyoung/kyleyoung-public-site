// Shawnee Drive. Chillicothe Street References 3436–3464 and 2023
// Missouri orthophotos. Heights of trim, steps and pots are estimated
// from the entry doors. Local u increases left to right from the street.
import {group,frame} from './north-washington-fronts.js';
import {hasChillicotheCivicMap} from './civic-geometry.js';

const trim='#554034',iron='#393430',cream='#e7e3d4',stone='#ad9d88';
const wall=(b,i,j)=>frame(b.poly[i],b.poly[j]);
const lawn=at=>group({at,near:true});
const both={back:true,bottom:true};

function diagonal(g,f,u,v,x,y,d,w,c){
  const r=w*.5/Math.hypot(y-v,x-u),a=(y-v)*r,b=(u-x)*r;
  g.face([f.p(u-a,v-b,d),f.p(x-a,y-b,d),f.p(x+a,y+b,d),f.p(u+a,v+b,d)],c,'WOOD',f.n);
}

function pot(g,f,u,d,y,c,bloom){
  g.box(f,u-.141,y,.282,.31,d,.28,c,'PLAIN',{back:true});
  g.box(f,u-.174,y+.257,.348,.077,d+.032,.342,c,'PLAIN',{back:true});
  g.box(f,u-.157,y+.318,.314,.141,d+.021,.326,'#4e6a31','LEAF',{back:true});
  for(const [x,h] of [[-.154,.396],[.064,.442],[-.037,.479]])
    g.quad(f,u+x,y+h,.096,.081,d+.035,bloom,'PLAIN');
}

// 3436. The high lawn has a brick chimney, a short black handrail,
// sleeper edging, and split firewood at the end of the privacy fence.
function hillHouse(b,g){
  const f=wall(b,0,1),end=wall(b,1,2);
  for(const u of [1.917,5.076,10.49]){
    g.box(f,u,.727,u>10?1.94:1.073,.08,.164,.176,cream,'WOOD');
  }
  for(const u of [10.633,11.162,11.733,12.256])
    g.box(f,u,.779,.043,1.296,.094,.082,cream,'WOOD');
  // Small vent directly beneath the ridge.
  g.box(end,4.116,3.105,.571,.64,.117,.121,cream,'WOOD');
  for(let j=0;j<8;j++)g.quad(end,4.193,3.179+j*.06,.41,.03,.122,'#7a8380','METAL');
  g.box(end,1.523,.116,.355,.48,.154,.16,'#979c98','METAL');
  g.box(end,1.655,-.511,.053,.666,.104,.103,'#7e8988','METAL');
  const rail=frame([-246.42,-1018.88],[-244.93,-1018.91]);
  for(const u of [.038,.733,1.44])g.box(rail,u,-.6,.039,1.574-u*.231,.028,.046,iron,'METAL',{back:true});
  for(const y of [.922,.43])diagonal(g,rail,0,y,1.527,y-.364,.042,.052,iron);
  for(let j=0;j<8;j++)g.quad(rail,.15+j*.163,.397-j*.04,.026,.473,.036,iron,'METAL');
  const wood=lawn([-256.97,-1026.86]),rack=frame([-257.65,-1025.43],[-257.61,-1027.54]);
  wood.box(rack,.014,-.128,2.276,1.02,.992,.966,'#644937','WOOD',{back:true});
  for(let j=0;j<5;j++)for(let i=0;i<10;i++){
    const u=.042+i*.22+.055*(j%2),h=.011+.173*j;
    const face=Array.from({length:6},(_,k)=>rack.p(u+.094+.103*Math.cos(k*Math.PI/3),
      h+.074+.088*Math.sin(k*Math.PI/3),1.008));
    wood.face(face,['#a17e5c','#865d42','#be9263'][(i+2*j)%3],'WOOD',rack.n);
  }
  for(let i=0;i<5;i++)wood.box(rack,-.077+i*.478,.902+.027*(i%2),.47,.052,1.133,1.206,'#82786d','WOOD',{back:true});
  const edge=frame([-247.15,-1023.48],[-246.96,-1016.1]);
  const bed=lawn([-246.95,-1022.4]);
  bed.box(edge,-2.213,-.16,4.214,.243,.467,.138,'#71553f','WOOD',{back:true});
  const features=b.fit.features.map(x=>x.kind==='window'&&x.face==='front'?{...x,panes:[x.w>1?3:1,1]}:x);
  return {features,groups:[wood.data(),bed.data()],exclude:[[-242.5,-1023.5,12.08746,6,0]]};
}

// The pitched roofs of the four duplexes run out over both covered
// stoops. The brick piers sit forward of the roll-up doors. Thin steel
// jambs and the dark heads of the bays frame the horizontal panels.
function cover(g,f,colour){
  const p=f.p,L=f.L,left=-.389,right=L+.389;
  const roof=[p(left,2.097,1.773),p(right,2.097,1.773),p(right,2.626,-.424),p(left,2.626,-.424)];
  g.face(roof,colour,'SHINGLE',[0,1,0]);
  g.face(roof.map(([x,y,z])=>[x,y-.087,z]),'#715846','WOOD',[0,-1,0]);
  for(const [i,j] of [[0,3],[1,2]]){
    const [x,y,z]=roof[i],[a,h,c]=roof[j];
    g.face([roof[i],roof[j],[a,h-.099,c],[x,y-.099,z]],trim,'WOOD',i?f.t:f.t.map(n=>-n));
  }
  g.box(f,left,1.972,L+.778,.137,1.796,.141,'#5f4738','WOOD',both);
  g.box(f,left,2.061,L+.778,.046,1.827,.067,'#745944','METAL');
  for(const u of [.16,L-.297]){
    g.box(f,u,-.072,.137,2.132,1.56,.149,'#594839','WOOD',{back:true});
    g.box(f,u-.036,-.184,.205,.327,1.58,.201,'#a29a88','STONE',{back:true});
    const [x,,z]=f.p(u,0,.64),[a,,c]=f.p(u,0,1.51);
    const side=frame([x,z],[a,c]);
    diagonal(g,side,.205,2.244,.861,1.54,.018,.094,trim);
    diagonal(g,frame(side.b,side.a),.665,2.244,.009,1.54,.018,.094,trim);
  }
}

function overheadDoors(g,f,id){
  const centre=f.L*.5+(id===91?.267:0);
  for(const sign of [-1,1]){
    const u=centre+sign*1.966;
    g.box(f,u-1.552,-.334,.095,2.37,.183,.185,trim,'METAL');
    g.box(f,u+1.457,-.334,.095,2.37,.182,.184,trim,'METAL');
    for(let i=0;i<5;i++)g.quad(f,u-1.468,.154+i*.373,2.936,.019,.117,'#44332d','METAL');
    g.box(f,u-.023,.768,.046,.088,.163,.069,'#ae9880','METAL');
    if(id===79)g.quad(f,u-.124,1.452,.248,.099,.173,'#d7c5a2','METAL');
    for(const q of [u-1.898,u+1.64])g.quad(f,q,-.21,.247,2.209,.069,'#865e45','BRICK');
  }
  g.box(f,centre-.415,-.352,.83,2.423,.246,.261,'#98694d','BRICK');
  g.box(f,centre-3.549,1.976,7.098,.13,.272,.282,'#523b30','WOOD',{bottom:true});
  // Small cast wall boxes with a folded lid alongside each storm door.
  const offset=id===91?3.64:4.125;
  for(const u of [offset,f.L-offset]){

    g.box(f,u-.18,.938,.369,.197,.149,.168,iron,'METAL');
    g.box(f,u-.201,1.117,.411,.044,.19,.194,trim,'METAL');
    g.quad(f,u-.104,1.021,.212,.05,.154,'#d2c4a7','METAL');
  }
}

function screen(g,f){
  // In 3447, 3448 and 3454 the dark mesh returns around the short
  // side walls. A lower rail crosses all four tall screen panels.
  for(let i=0;i<4;i++){
    const u=.083+i*(f.L-.166)/4,w=(f.L-.166)/4;
    g.quad(f,u,.087,w,1.855,.136,'#383731','PLAIN');
    g.quad(f,u+.036,.122,w-.077,1.782,.143,[0,0,.074],'GLASS');
    g.box(f,u-.025,.053,.056,1.939,.168,.141,'#877464','METAL');
  }
  g.box(f,0,.098,f.L,.083,.169,.186,trim,'WOOD');
  g.quad(f,.005,.849,f.L-.01,.058,.174,'#867364','METAL');
  g.box(f,0,1.924,f.L,.089,.179,.188,trim,'WOOD');
}

const duplexFaces=new Map([
  [60,[1,2]], [70,[8,9]], [79,[7,8]], [91,[8,9]],
]);
function duplex(b,g){
  const f=wall(b,...duplexFaces.get(b.id)),id=b.id;
  cover(g,f,b.style.roofColour);
  overheadDoors(g,f,id);
  // Brick returns rise up the jambs. Match the colour variation of
  // the staggered courses under the stoop.
  for(const u of [4.774,f.L-5.164]){
    for(let i=0;i<23;i++){
      const c=['#987355','#91674a','#c29b76','#81593f','#ae815a'][(i*3+id)%5];
      g.quad(f,u+(i%2)*.108,.014+i*.084,.241,.069,.087,c,'BRICK');
    }
  }
  const features=b.fit.features.map(x=>{
    if(x.kind==='porch')return {...x,roof:'none',columns:0};
    if(x.kind==='door')return {...x,colour:'#4e4335',glazedPanel:{sill:.364,tint:.107}};
    if(x.kind==='window'&&x.face==='front')return {...x,frame:'#4f3e32',panes:[2,3],shutters:null};
    if(x.kind==='garage-door')return {...x,u:.5+Math.sign(x.u-.5)*1.966/(id===91?23.71:id===79?20.95:21.67),
      w:2.932,colour:id===79?'#675047':'#775b4d'};
    return x;
  });
  // Positions of the side rooms vary with the return on each footprint.
  if(id===70||id===91){
    screen(g,wall(b,5,6));
    screen(g,wall(b,11,0));
  }
  if(id===79){
    screen(g,wall(b,4,5));
    screen(g,wall(b,10,11));
  }
  const planting=id===60?b.fit.planting.slice(0,2):b.fit.planting;
  if(id===60){
    for(const [u,d,c] of [[4.59,.811,cream],[8.69,.81,'#d6bd97'],[12.68,.817,'#d5b894'],[15.94,1.41,trim]])
      pot(g,f,u,d,-.019,c,'#c3574a');
  }
  if(id===70){
    const tube=wall(b,5,6);
    g.box(tube,.217,.213,.412,.618,.251,.285,'#a29a81','METAL');
  }
  if(id===79){
    g.box(f,.82,-.364,2.931,.385,1.723,.384,'#b6afa1','CONCRETE');
  }
  if(id===91){
    g.box(f,12.46,-.371,2.939,.396,1.763,.352,'#b6afa1','CONCRETE');
    features.push({kind:'yard-ac',c:[-249.71,-913.06]});
  }
  // No crowns between the two walls on 3449. The same lawn is also
  // open in the leaf-off aerial. Keep the larger trees on the block.
  const exclude=id===70?[[-243.5,-964.5,4.87624,2,0],[-241.5,-947.5,4.20404,3,0]]:
    id===91?[[-242.5,-899.5,8.25897,2,0]]:[];
  return {features,planting,exclude};
}

// 3458 and 3464. The closed garage has brick extending up both
// edges of the light gable. The opposite bay is open and deeper.
function twinBays(b,g){
  const closed=wall(b,3,4),open=wall(b,7,0);
  for(const [f,u0,y] of [[closed,1.505,1.613],[open,1.851,2.041]]){
    for(const u of [u0,u0+5.376])g.box(f,u,-.409,.116,y+.474,.144,.151,trim,'WOOD');
    g.box(f,u0,y,5.493,.139,.171,.183,trim,'WOOD',{bottom:true});
    g.quad(f,u0,y+.139,5.493,f===closed?.501:.986,.114,'#d9c5a6','SIDING');
  }
  for(const sign of [-1,1]){
    const u=sign>0?7.18:.026,v=sign>0?8.675:1.544;
    g.face([closed.p(u,1.826,.129),closed.p(v,1.826,.129),closed.p(v,sign>0?2.106:2.766,.129),
      closed.p(u,sign>0?2.766:2.106,.129)],'#946e56','BRICK',closed.n);
  }
  g.quad(closed,4.214,2.121,.316,.063,.141,iron,'METAL');
  g.box(closed,4.253,.593,.062,.099,.134,.091,'#c2a680','METAL');
  for(const [f,u] of [[closed,1.115],[closed,7.537],[open,7.681]])
    pot(g,f,u,.912,-.225,'#94462c','#cc5242');
  const features=[...b.fit.features,{kind:'yard-ac',c:[-249.71,-888.99]}];
  return {features};
}

// 3440, 3444. Preserve the uninterrupted clapboard facing the road.
// Pick out the verge boards and the shadowed entry under the return.
function northCourt(b,g){
  const front=wall(b,3,0),side=wall(b,0,1);
  for(const u of [.048,side.L-.162])g.box(side,u,-.433,.126,2.46,.101,.127,cream,'WOOD');
  for(const [u,y,v,h] of [[-.486,2.055,6.13,4.21],[6.13,4.21,12.67,2.074]])
    diagonal(g,side,u,y,v,h,.541,.147,cream);
  g.box(side,.038,-.21,side.L-.122,.147,.114,.129,'#aaa79d','CONCRETE');
  g.box(front,.223,1.966,13.46,.139,1.551,.161,cream,'WOOD',both);
  for(const u of [1.474,12.531])g.box(front,u,-.294,.146,2.305,1.421,.128,cream,'WOOD',both);
  for(const u of [2.379,7.154,11.46]){
    g.box(front,u-.61,.721,1.228,.08,.146,.158,'#ac9d89','STONE');
    for(let i=0;i<7;i++)g.quad(front,u-.422,1.422+i*.059,.844,.024,.132,'#b5b6ae','PLAIN');
  }
  // Upper gable vent, corner trim and the utility conduit along the
  // wall behind the timber enclosure.
  g.box(side,5.821,3.138,.548,.368,.125,.153,cream,'WOOD');
  for(let i=0;i<5;i++)g.quad(side,5.868,3.172+i*.061,.451,.022,.131,'#969990','METAL');
  g.box(side,1.143,.486,.374,.591,.241,.275,'#929890','METAL');
  g.box(side,1.296,-.532,.058,1.046,.177,.085,'#8c8d82','METAL');
  const features=b.fit.features.map(x=>x.kind==='porch'?{...x,eaveDrop:.518}:x);
  return {features};
}

// 3451, 3452. Service doors, framed front storm doors and cropped
// venetian blinds look down the ramp and across the common lawn.
function greenCourt(b,g){
  const left=wall(b,7,8),centre=wall(b,9,0),right=wall(b,1,2);
  for(const [f,u] of [[left,5.379],[centre,8.337],[centre,13.955],[right,4.171]]){
    g.box(f,u-.717,-.563,1.437,.547,.937,.989,'#b6afa5','CONCRETE');
    for(const sign of [-1,1]){
      g.box(f,u+sign*.476-.041,-.065,.082,2.176,.164,.149,cream,'WOOD');
      g.quad(f,u+sign*.192-.166,.17,.332,.573,.125,'#c6c2b6','WOOD');
      g.quad(f,u+sign*.192-.137,.199,.274,.514,.131,'#dbd9ce','WOOD');
    }
    g.box(f,u-.551,2.023,1.096,.114,.195,.177,cream,'WOOD');
    g.quad(f,u-.387,.904,.772,1.044,.12,[0,0,.153],'GLASS');
    for(let j=0;j<6;j++)g.quad(f,u-.365,1.63+j*.049,.73,.014,.126,'#adaeab','PLAIN');
    g.box(f,u+.338,.817,.043,.181,.169,.084,'#967757','METAL');
  }
  for(const [u,w] of [[1.94,1.17],[5.24,1.30],[11.284,1.23],[16.06,1.1]]){
    g.box(centre,u-w/2-.072,.73,w+.144,.098,.144,.159,stone,'STONE');
    g.quad(centre,u-w/2+.031,1.394,w-.062,.426,.127,'#b7b5a8','PLAIN');
    for(let i=0;i<6;i++)g.quad(centre,u-w/2+.031,1.416+i*.064,w-.062,.014,.13,'#8b887e','PLAIN');
  }
  const features=b.fit.features.map(x=>x.kind==='window'?{...x,panes:[2,2],frame:'#dfdfd4'}:x);
  return {features};
}

const sites=new Map([
  [46,[-247.9,-1010.9,3436,hillHouse]],
  [60,[-252.6,-974.3,3442,duplex]],
  [70,[-257.7,-965.3,3449,duplex]],
  [79,[-257.3,-937.2,3453,duplex]],
  [91,[-257.8,-915.6,3454,duplex]],
  [99,[-246.5,-888.3,3464,twinBays]],
  [64,[-215.1,-977.1,3440,northCourt]],
  [80,[-197.2,-917.6,3451,greenCourt]],
]);

export function fitShawneeGardens(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const removed=[];
  course.buildings=course.buildings.map(b=>{
    const site=sites.get(b.id);
    if(!site||b.kind!=='house'||b.fit?.shawneeGardenViews||!b.fit?.features?.length)return b;
    const [x,z,ref,draw]=site,views=b.fit.shawneeViews;
    if(b.poly?.[0]?.[0]!==x||b.poly[0][1]!==z||!views?.includes(ref))return b;
    const g=group({near:true});
    const {features,planting=b.fit.planting,groups=[],exclude=[]}=draw(b,g);
    removed.push(...exclude);
    return {...b,fit:{...b.fit,features,planting,shawneeGardenViews:views,
      streetDetails:[...(b.fit.streetDetails??[]),g.data(),...groups]}};
  });
  if(removed.length)course.photoTreeExclusions=[...(course.photoTreeExclusions??[]),...removed];
}
