// North Washington and Grand Drive. Camera and wall positions are local
// metres. View numbers refer to Chillicothe Street References. Reuse the
// batched street-view renderer so these fronts stream with the building.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { frame, group, rect } from './north-washington-fronts.js';

const pale='#eceae1', zinc='#a8a69e', iron='#343638', red='#ce332d', charcoal='#302e30';
const lamp='#fff3d9', soffit=[0,-1,0];
const glass=(tint=.32)=>[0,0,tint];
const rim={top:true,bottom:true};
const groups=(...items)=>items.map(item=>item.data());
const edge=(poly,i)=>frame(poly[i],poly[(i+1)%poly.length]);
const run=(f,u,v=0)=>{const [x,,z]=f.p(u,0,v);return [x,z];};

// Recessed dark glazing with projecting mullions, metal sills and lever pulls.
function glazing(g,f,x,y,w,h,count,{trim=iron,tint=.26,doors=false,out=.08,flush=false}={}) {
  if(flush)g.quad(f,x,y,w,h,out,trim,'METAL');
  else g.box(f,x,y,w,h,out,.11,trim,'METAL',rim);
  const width=(w-.072)/count;
  for(let i=0;i<count;i++){
    const u=x+.075+i*width;
    g.quad(f,u,y+.086,width-.076,h-.166,out+.012,glass(tint),'GLASS');
    if(!doors) continue;
    g.quad(f,u,y+.14,width-.076,.176,out+.025,trim,'METAL');
    g.box(f,u+.01,y+.91,width-.095,.052,out+.067,.048,zinc,'METAL',rim);
    g.box(f,u+(i%2===0?width-.196:.068),y+.87,.04,.37,out+.105,.062,pale,'METAL',rim);
  }
  if(!doors)g.box(f,x-.046,y-.045,w+.092,.072,out+.078,.16,trim,'METAL',{sides:!flush});
}

function roofUnit(g,x,z,w,d,h,y,heading) {
  g.prism(rect([x,z],w,d,heading),y-.01,y+h,'#a6a6a1','METAL')
    .prism(rect([x,z],w+.063,d+.063,heading),y+h,y+h+.074,'#cccac4','METAL')
    .slab(rect([x,z],w*.71,d*.66,heading),y+h+.083,'#4d5051');
}

// Views 3612, 3614 and 3618. The blue marquee spans the projection
// in the outline. Align the working entry with the pair under the sign.
function cinema(b){
  const p=b.poly, main=edge(p,4), east=edge(p,6);
  const shell=group(), near=group({near:true});
  const wall='#c4ad8c', blue='#6e8297', seam='#536b84';
  shell.prism(p,-1.31,7.08,wall,'STUCCO',{topColour:'#999995',topMat:'MEMBRANE'});
  const span=[...p.slice(3,7)];
  shell.prism(span,7.08,7.34,blue,'METAL',{topColour:'#858585'});
  // Return edge follows the measured jogs. Small offsets avoid coincident
  // faces on the stucco, including at far detail.
  for(const i of [3,4,5]){
    const f=edge(p,i);
    shell.box(f,-.057,3.24,f.L+.114,4.09,.086,.114,blue,'PLAIN',rim);
    near.box(f,-.107,7.27,f.L+.214,.11,.144,.178,iron,'METAL');
    near.box(f,-.067,3.19,f.L+.134,.092,.11,.16,seam,'METAL',rim);
    for(let j=1;j<6;j++)near.quad(f,0,3.29+j*.65,f.L,.016,.097,seam);
    for(let j=2.51;j<f.L;j+=2.56)near.quad(f,j,3.35,.015,3.88,.098,seam);
  }
  near.label(main,3.54,4.03,main.L-7.08,2.32,.156,'B&B THEATRES','#f6f0dd',{halo:'#343c4b',lettering:'marquee'});
  near.coping(p,7.11,.13,'#635b54');
  // Ticket windows on the right of the two pairs of glazed doors.
  glazing(near,main,8.01,.016,1.66,2.32,2,{trim:pale,doors:true});
  glazing(near,main,10.68,.016,1.66,2.32,2,{trim:pale,doors:true});
  glazing(near,main,14.26,.58,5.34,1.76,4,{trim:'#b5aca0',tint:.19});
  near.box(east,4.18,1.94,.13,.37,.173,.19,iron,'METAL');
  for(const u of [7.2,13.16,20.35]){
    near.box(main,u,1.91,.13,.36,.17,.16,iron,'METAL');
    near.quad(main,u+.018,1.947,.094,.25,.18,lamp,'PORCH_LAMP');
  }
  for(const u of [2,5,8,11,14,17,20])
    near.slab(rect(run(main,u,.045),.19,.17,.373),3.177,lamp,'PORCH_LAMP',soffit);
  for(const i of [0,1,7]){
    const f=edge(p,i);
    for(let u=1.03;u<f.L;u+=8.71)near.box(f,u,-.49,.119,7.46,.126,.13,'#a39178','METAL');
    if(i===0||i===7)near.box(f,6.43,0,.98,2.14,.048,.09,'#a1937c','METAL');
  }
  roofUnit(near,191,-1415,1.2,.81,.68,7.08,.373);
  roofUnit(near,192,-1398,1.07,.67,.53,7.08,.373);
  return {floorAt:b.door.slice(0,2),step:.043,groups:groups(shell,near)};
}

// 3839, 3842–46. Brick base and red wrap, interrupted by a black
// soffit over the doors. The refrigeration cabinets face the islands.
function market(b){
  const p=b.poly, f=frame(p[2],p[1]);
  const shell=group(), near=group({near:true});
  shell.walls(p,-.79,2.82,'#97583f','BRICK');
  shell.prism(p,2.82,4.12,red,'PLAIN',{topColour:'#757570'});
  for(const i of [0,1,2]){
    const side=frame(p[i+1],p[i]);
    shell.box(side,-.19,2.81,side.L+.38,1.21,.224,.25,red,'PLAIN',rim);
    near.box(side,-.222,3.99,side.L+.444,.146,.257,.32,charcoal,'METAL');
    near.box(side,-.215,2.795,side.L+.43,.044,.239,.26,'#d9ccc2','METAL');
    near.quad(side,.04,.08,side.L-.08,.29,.018,'#734736','BRICK');
  }
  near.label(f,9.75,2.826,5.5,1.14,.257,'Casey’s',pale,{lettering:'market'});
  near.box(f,8.08,2.56,13.86,.224,1.23,1.28,iron,'METAL',rim);
  for(let j=0;j<5;j++)near.slab(rect(run(f,9.38+j*2.73,.78),.15,.266,.136),2.548,lamp,'PORCH_LAMP',soffit);
  glazing(near,f,8.32,.49,5.52,1.89,5);
  glazing(near,f,14.09,.49,1.93,1.89,2);
  glazing(near,f,16.26,0,2.47,2.4,2,{doors:true,trim:'#c3b9a8'});
  glazing(near,f,18.94,.49,2.77,1.89,3);
  for(const u of [3.02,5.19]){
    near.box(f,u,-.21,2.06,2.26,.91,.94,pale,'PLAIN',rim);
    for(const shift of [.11,1.09]){
      near.box(f,u+shift,.28,.85,1.36,.945,.09,'#abb3b4','METAL');
      near.quad(f,u+shift+.031,.318,.79,1.29,.962,'#e0dfd6');
      near.box(f,u+shift+.68,.84,.041,.31,1.01,.052,iron,'METAL');
    }
    near.label(f,u+.44,1.649,1.17,.42,.959,'ICE','#265595');
  }
  for(const u of [8.12,12.52,15.73,19.17,21.85])near.box(f,u,-.28,.121,1.21,1.48,.13,red,'METAL',{back:true});
  roofUnit(near,191.73,-844.71,1.26,.85,.48,4.12,.136);
  roofUnit(near,193.38,-858.34,1.67,.88,.73,4.12,.136);
  return {floorAt:b.door.slice(0,2),step:.036,groups:groups(shell,near)};
}

const axis=.117;
function island(post,index) {
  // Each island follows the post survey. Pull the dispensers away from
  // the column and towards the centre, leaving both crossings open.
  const [x,z]=post, dir=index<2?1:-1;
  const at=t=>[x-dir*t*Math.sin(axis),z+dir*t*Math.cos(axis)];
  const center=at(.65), pump=at(1.21);
  const pad=rect(center,.62,1.52,axis);
  const g=group({at:center,near:true});
  g.prism(pad,-.21,.147,'#9b9589','CONCRETE');
  g.prism(rect(pump,.37,.69,axis),.146,1.91,'#373639','METAL');
  g.prism(rect(pump,.411,.745,axis),1.91,2.19,red,'PLAIN');
  for(const d of [-1,1]){
    const f=frame(at(1.21+d*.68),at(1.21-d*.68));
    g.quad(f,.072,.212,1.216,.658,.38,red)
      .quad(f,.124,.953,1.11,.887,.382,'#acaeaf','METAL')
      .quad(f,.258,1.29,.562,.391,.39,'#1e262d')
      .quad(f,.283,1.317,.512,.329,.397,'#638290')
      .box(f,.903,1.18,.199,.381,.425,.049,iron,'METAL')
      .quad(f,.92,1.446,.161,.051,.431,'#cfc8ab');
    for(const [j,c] of ['#e4bc31','#cf3541','#328061'].entries())
      g.quad(f,.26+j*.219,1.043,.166,.11,.398,c);
    g.label(f,.17,1.925,1.02,.264,.423,'Casey’s',pale,{lettering:'market'});
    // Flat loops read as hoses in silhouette without adding a cylinder
    // per segment. Each side has its own dark nozzle and return hook.
    const hose=[[1.31,1.85],[1.47,1.68],[1.53,.64],[1.49,.31],[1.36,.271],[1.24,.53],[1.19,1.19]];
    for(let i=1;i<hose.length;i++){
      const [u,y]=hose[i-1],[a,b]=hose[i],k=.024/Math.hypot(a-u,b-y);
      const du=(y-b)*k,dy=(a-u)*k;
      g.face([f.p(u+du,y+dy,.409),f.p(u-du,y-dy,.409),f.p(a-du,b-dy,.409),f.p(a+du,b+dy,.409)],'#1e2023');
    }
    g.box(f,1.155,1.174,.078,.36,.46,.078,iron,'METAL');
  }
  for(const t of [-.65,2]){
    const [a,b]=at(t);
    g.post(a,b,.119,.136,.96,'#494749','METAL');
    g.post(a,b,.126,.76,.839,'#d3bba1');
  }
  return {pad,g};
}

function canopy(b) {
  const p=b.poly, deck=group(), near=group({near:true});
  deck.prism(p,4.35,5.09,red,'PLAIN',{topColour:'#bcbaba',topMat:'MEMBRANE',bottom:true});
  deck.slab(p,4.34,'#d0cdc2','PLAIN',soffit);
  for(let i=0;i<p.length;i++){
    const side=frame(p[(i+1)%p.length],p[i]);
    deck.quad(side,0,4.981,side.L,.11,.016,charcoal,'METAL');
    near.box(side,-.035,4.32,side.L+.07,.057,.04,.052,zinc,'METAL');
  }
  const f=frame(p[1],p[0]);
  for(const u of [2.23,6.65,11.12,15.59,20.01]) for(const d of [-2.48,-8.34,-14.23])
    near.slab(rect(run(f,u,d),.242,.32,axis),4.314,lamp,'PORCH_LAMP',soffit);
  for(const [x,z] of b.coverPosts){
    deck.post(x,z,.24,-.55,4.35,iron,'METAL',false);
    near.post(x,z,.47,4.13,4.342,charcoal,'METAL',false);
  }
  const islands=b.coverPosts.map(island);
  return {floorAt:[218.7,-851.7],groups:groups(deck,near,...islands.map(i=>i.g)),
    pads:islands.map(i=>i.pad)};
}

// The two map destinations at Casey's produced duplicate low boards
// across the pump lanes. The actual sign faces both directions of traffic.
const pylon=[236,-879];
function roadside(){
  const g=group({at:pylon,near:true});
  const [x,z]=pylon;
  g.prism(rect(pylon,.87,.51,.085),-.14,.15,'#989489','CONCRETE');
  for(const side of [-1,1])g.post(x+side*.57,z+side*.049,.15,.12,5.26,iron,'METAL');
  for(const side of [-1,1]){
    const f=frame([x-side*1.16,z-side*.1],[x+side*1.16,z+side*.1]);
    g.box(f,0,4.84,f.L,2.12,.236,.238,red,'PLAIN',rim);
    g.face([f.p(0,6.96,.235),f.p(f.L,6.96,.235),f.p(f.L/2,7.98,.235)],red);
    for(const i of [-1,1]){
      const a=i<0?-.139:f.L+.139,c=f.L/2;
      g.face([f.p(a,6.93,.286),f.p(c,8.04,.286),f.p(c,8.04,-.012),f.p(a,6.93,-.012)],iron,'METAL',[i,1,0]);
    }
    g.label(f,.06,5.47,f.L-.12,1.11,.251,'Casey’s',pale,{lettering:'market'});
    g.box(f,.228,2.36,f.L-.456,1.94,.171,.191,charcoal,'METAL',rim);
    g.label(f,.37,3.39,1.59,.588,.19,'UNLEADED','#f5b6a0');
    g.label(f,.37,2.55,1.59,.59,.19,'DIESEL','#aad98b');
  }
  return g;
}

// North Washington 3834–38, 3840/41 and 3847/50. Model the public
// elevations visible across the lawn. The back follows the survey outline,
// with no invented entrance or additional wing. Ground rises to the east.
function medical(b){
  const main=b.id===92, p=b.poly, h=b.height;
  const shell=group(), near=group({near:true});
  const panel='#d2c6ac', reveal='#6d6d65', frameTone='#5f6763', stone='#a79984';
  const roof={topColour:'#968f84',topMat:'MEMBRANE'};
  (main?near:shell).prism(p,-2.15,h,panel,'STUCCO',roof);
  if(main){
    // Keep the two wings and glass entrance in silhouette. Small mechanical
    // projections and the facets of the lobby resolve only at street level.
    const outline=[3,6,12,13,18,22,27,29,30,32,37,38,39,41,45,46,50,53];
    const far=outline.map(i=>p[i]);
    shell.far=true;
    shell.prism(far,-2.15,h,panel,'STUCCO',roof);
    for(let i=outline.indexOf(41);i<outline.indexOf(50);i++){
      const f=edge(far,i);
      shell.quad(f,0,.24,f.L,h-.79,.04,glass(.36),'GLASS');
    }
  }
  const visible=main?[32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,0,1,2]:[0,1,6,7,8,9,10,11,12,13];
  for(const i of visible){
    const f=edge(p,i), L=f.L;
    near.quad(f,0,-2.14,L,main?3.23:2.86,.019,stone,'BLOCK');
    near.box(f,-.06,h-.23,L+.12,.27,.205,.25,'#827b6e','METAL',rim);
    if(main && i>=39 && i<=50){
      // A curved, glass-fronted lobby sits inside the two wings.
      if(i===45){
        glazing(near,f,1.08,.04,2.37,2.73,2,{doors:true,trim:frameTone,tint:.42});
        glazing(near,f,3.71,.17,2.96,2.59,2,{trim:frameTone});
        near.box(f,.43,2.9,6.34,.35,2.04,2.15,reveal,'METAL',rim);
        near.label(f,1.29,2.911,4.66,.338,2.064,'HEDRICK MEDICAL CENTER',pale);
        for(const u of [1.04,5.91])near.box(f,u,-.41,.25,3.33,1.74,.26,frameTone,'METAL',{back:true});
      }else if(L>1.35){
        glazing(near,f,.12,.24,L-.24,2.56,Math.ceil(L/1.65),{trim:frameTone,tint:.44});
      }
      if(L>1.35)glazing(near,f,.12,3.51,L-.24,4.64,Math.ceil(L/1.52),{trim:frameTone,tint:.4});
      near.box(f,0,2.91,L,.49,.213,.23,reveal,'METAL');
      continue;
    }
    if(L<4.35)continue;
    const count=Math.max(1,Math.round(L/(main?5.23:5.86))), step=L/count;
    near.quad(f,0,main?4.38:3.65,L,.126,.058,stone);
    for(let j=0;j<count;j++){
      const w=step*.64,x=j*step+(step-w)*.5;
      if(!main && i===13 && j===0){
        glazing(near,f,.67,0,2.38,2.49,2,{doors:true});
        near.box(f,.24,2.67,3.39,.26,1.28,1.37,reveal,'METAL',rim);
      }else glazing(near,f,x,1.21,w,1.84,2,{trim:frameTone,tint:.35,flush:true,out:.037});
      if(main)glazing(near,f,x,5.59,w,1.69,2,{trim:frameTone,tint:.38,flush:true,out:.037});
      near.box(f,step*j,-.37,.17,h+.23,.163,.19,reveal,'METAL');
    }
  }
  if(main){
    for(const i of [34,38,51,52]){
      const f=edge(p,i);
      for(const u of [0,f.L-.83])near.box(f,u,-1.91,.83,h+2.31,.39,.47,stone,'BLOCK');
    }
    roofUnit(near,389,-914,4.36,2.87,1.09,h,.91);
    roofUnit(near,405,-909,2.81,1.71,1.25,h,.91);
  }
  return {floorAt:b.door.slice(0,2),step:.041,groups:groups(shell,near)};
}

// FCS on the hill beside the cinema, seen end-on in 3626. The colonnade
// and central gabled porch are visible from Washington in 3625.
function financial(b){
  const p=b.poly, f=frame(p[6],p[1]), end=frame(p[1],p[0]), L=f.L;
  const shell=group(), near=group({near:true});
  const brick='#ab795a', cap='#d6cebc', roof='#665c54';
  shell.prism(p,-1.09,3.48,brick,'BRICK');
  const a=f.p(-.41,3.54,.53), c=f.p(L+.41,3.54,.53), d=f.p(L+.41,3.54,-12.48), e=f.p(-.41,3.54,-12.48);
  const low=f.p(5.69,6.08,-5.97), high=f.p(L-5.69,6.08,-5.97);
  for(const pts of [[a,c,high,low],[c,d,high],[d,e,low,high],[e,a,low]])
    shell.face(pts,roof,'SHINGLE',[0,1,0]);
  shell.face([a,c,d,e],cap,'PLAIN',soffit);
  for(const face of [f,end,frame(p[0],p[7]),frame(p[7],p[6])]){
    near.box(face,-.32,3.29,face.L+.64,.256,.54,.59,cap,'PLAIN',rim);
    near.quad(face,0,.665,face.L,.143,.026,cap,'BLOCK');
    near.box(face,0,-.83,face.L,1.43,.039,.047,'#8c7465','BLOCK');
  }
  for(const u of [1.56,5.16,L-6.91,L-3.46]){
    glazing(near,f,u,.84,1.34,2.04,1,{trim:'#564a3c'});
    near.box(f,u-.07,2.88,1.48,.19,.19,.225,cap,'BLOCK');
  }
  for(const u of [2.24,5.26,8.29])glazing(near,end,u,1.08,1.08,1.73,1,{trim:'#624c3c'});
  const front=frame(p[4],p[3]);
  glazing(near,front,1.09,.01,front.L-2.18,2.67,2,{doors:true,trim:'#302d2c'});
  const mid=front.L/2;
  shell.face([front.p(-.32,3.17,1.71),front.p(front.L+.32,3.17,1.71),front.p(mid,5.86,1.71)],cap);
  near.face([front.p(.18,3.39,1.73),front.p(front.L-.18,3.39,1.73),front.p(mid,5.48,1.73)],glass(.19),'GLASS');
  for(const u of [-.34,front.L+.34]){
    shell.face([front.p(u,3.18,1.77),front.p(mid,5.89,1.77),front.p(mid,5.89,-7.2),front.p(u,3.18,-7.2)],roof,'SHINGLE',[0,1,0]);
    const k=u<0?.056:front.L-.421;
    near.box(front,k,-.23,.366,3.51,1.54,.38,cap,'BLOCK',{back:true});
    near.box(front,k-.07,-.29,.506,.91,1.61,.52,brick,'BRICK',{back:true});
  }
  near.box(front,-.32,3.11,front.L+.64,.176,1.72,1.82,cap,'PLAIN',rim);
  return {floorAt:b.door.slice(0,2),step:.035,groups:groups(shell,near)};
}

const sites=new Map([
  [21,{vertices:8,anchor:[322.3,-1392.1],kind:'commercial',street:'Apache Drive',camera:[330.5,-1409.24],
    views:[3626,3625,3627,187,188],model:'fcs-financial',build:financial}],
  [92,{vertices:55,anchor:[351.9,-849.3],kind:'hospital',street:'North Washington Street',camera:[253.94,-895.11],
    views:[3840,3834,3835,3837,3838,3841],model:'hedrick',build:medical,distant:true}],
  [129,{vertices:14,anchor:[354,-786],kind:'hospital',street:'North Washington Street',camera:[245.41,-771.23],
    views:[3847,3844,3850],model:'hedrick-south',build:medical,distant:true}],
  [18,{vertices:8,anchor:[180.3,-1433.7],kind:'commercial',street:'Grand Drive',camera:[233.24,-1412.81],
    views:[3614,3612,3615,3617,3618],model:'grand-six',build:cinema}],
  [107,{vertices:4,anchor:[188.7,-865.2],kind:'commercial',street:'North Washington Street',camera:[249.62,-837.41],
    views:[3845,3842,3843,3846],model:'caseys-market',build:market}],
  [112,{vertices:4,anchor:[228.3,-861.8],kind:'carport',street:'North Washington Street',camera:[250.46,-857.35],
    views:[3843,3839,3842,3845,3846],model:'caseys-pumps',build:canopy}],
]);

// The photos show young trees set back beyond the continuous footpath,
// light standards and mown grass between the drive loops. Keep the long
// view of the lobby open between the two groups of trees.
const landscape=[
  [92,[299.13,-1002.76,6.37,2.84,3.17,2.6,17,1.93,'#6d8937']],
  [92,[290.78,-985.15,5.73,2.03,2.46,2.08,8,1.84,'#526927']],
  // Crossed sight lines from 3947 and 3838: this pair, and the last of the list.
  [92,[293.5,-925.8,7,1.95,2.05,1.85,25,1.9,'#778e3b']],
  [92,[286.2,-938.9,7.2,1.6,1.7,1.5,29,1.88,'#637d33']],
  [92,[279.89,-913.9,6.76,2.12,2.68,2.38,31,1.89,'#526b31']],
  [92,[273.11,-850.51,6.46,3.04,3.07,2.88,57,1.68,'#54712d']],
  [92,[271.32,-831.64,5.37,2.35,2.62,2.06,23,1.52,'#75873a']],
  [129,[286.2,-743.3,11.2,2.6,2.7,2.5,26,1.69,'#6b853c']], // 3850
  [92,[301.9,-934,6.4,1.3,1.4,1.2,35,1.7,'#526b35']],
  [21,[342.51,-1371.83,5.28,2.06,2.16,1.94,12,1.06,'#537335']],
];
const lotLight=(x,z,heading,views)=>({type:'light',form:'lot',x,z,heading,views});
const fixtures=[
  [18,lotLight(215.86,-1436.74,.372,[3614,3616,3617])],
  [18,lotLight(179.1,-1362.56,.372,[3612,3618,3620])],
  [18,lotLight(153.62,-1347.53,.372,[3620,3619])],
  [112,{type:'hydrant',x:231,z:-842,heading:1.71,views:[3843,3845]}],
  [92,lotLight(317.76,-931.58,.39,[3837,3838])],
  [92,lotLight(307.13,-885.12,.12,[3840,3841])],
  [92,lotLight(308.66,-864.73,.12,[3840,3841])],
  [129,lotLight(319.81,-752.06,.17,[3850,3851])],
  // Behind the walk, 36 m apart; the feet cast onto the ground from the photo named, 22 Dec.
  ...[[293.4,-1009.4,3835],[285.2,-971.7,3837],[279.3,-935.5,3838],[276,-900.1,3840],[271.9,-863.8,3844],[269.2,-825.8,5866],[266.6,-791.5,3847],[260.4,-754.1,3850]]
    .map(([x,z,photo])=>[z>-820?129:92,{type:'light',style:'globe',heading:-1.49,x,z,views:[photo]}]),
];

// Parking rows along the cinema, the front counter, and the upper
// visitor lot. IDs are independent of the generated city parking order.
const bays=[
  [107,[94200,206.47,-841.1,-3.005,'truck',0xf3f0e9]],
  [107,[94201,228.9,-871.11,.117,'car',0x963327,'sedan2000']],
  [18,[94202,222.82,-1416.19,-1.192,'car',0x45242b]],
  [18,[94203,179.63,-1328.21,.375,'pickup',0xe8e5e1,'extcab']],
  [92,[94204,323.05,-917,-1.18,'suv',0x474d53]],
  [92,[94205,325.56,-923.1,-1.18,'car',0xbcbfc5]],
];

// 3837–43 look across both edges of Washington. The lines run along
// the store side. The footpath winds behind the globe lamps opposite.
function highwayVerge(course,applied){
  const road=550181770;
  const segment=course.roads?.find(r=>r.id===road&&r.a===217&&r.b===164&&r.width===18.6);
  if(!segment)return;
  if(applied.has(112)&&!segment.utilityPoles){
    const utilityPoles=[[231.6,-787],[234.53,-829.15],[229.74,-875.38,'transformer'],[244.02,-919.52]];
    course.roads=course.roads.map(r=>r===segment?{...r,utilityPoles}:r);
  }
  if(applied.has(112)){
    // Both Washington approaches are open in 3839, 3842 and 3843.
    // The south mouth is missing on the raster. Match the flares to
    // the carriageway so curb breaks and tire grip use the same edges.
    const drive=sections=>({road,kind:'driveway',source:'caseys',apron:true,sections});
    course.frontagePavement=[...(course.frontagePavement??[]),
      drive([[[240.56,-840.6],[239.96,-832.32]],[[237.22,-839.83],[236.73,-833.29]],
        [[226.85,-840.21],[226.12,-833.81]],[[213.27,-841.42],[212.47,-835.22]]]),
      drive([[[243.79,-874.38],[242.84,-866.20]],[[240.51,-873.6],[239.74,-867.34]],
        [[234.67,-873.91],[234.04,-867.47]]])];
  }
  if(!applied.has(92)||segment.sidewalkPaths||
    !course.roads.some(r=>r.id===road&&r.a===164&&r.b===143&&r.width===18.6&&!r.sidewalkPaths))return;
  const points=[[264.57,-780.18],[265.77,-797],[267.56,-823],[269.61,-853.6],
    [271.85,-874],[274.07,-894],[276.32,-914],[278.14,-937.5],[280.73,-953],
    [283.24,-968.5],[286.16,-982],[290.58,-1001],[295.07,-1025],
    [299.15,-1047],[301.28,-1062],[300.38,-1067],[297.24,-1072.64]];
  const sections=points.map(([x,z],i)=>{
    const [a,b]=points[Math.max(0,i-1)], [c,d]=points[Math.min(points.length-1,i+1)];
    const scale=.84/Math.hypot(c-a,d-b), u=(d-b)*scale, v=(a-c)*scale;
    return [[x+u,z+v],[x-u,z-v]];
  });
  course.frontagePavement=[...(course.frontagePavement??[]),{road,kind:'sidewalk',sections,source:'hedrick'}];
}

function grounds(course,applied) {
  highwayVerge(course,applied);
  const select=rows=>rows.filter(([id])=>applied.has(id)).map(([,value])=>value);
  const crowns=select(landscape);
  course.photoTrees=[...(course.photoTrees??[]),...crowns.map(p=>[...p.slice(0,4),0])];
  course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...crowns];
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),
    ...select(fixtures).map(p=>({...p,source:'north-highway'}))];
  course.siteParking=[...(course.siteParking??[]),...select(bays)];
  const lawns=select([[21,[308,-1404,357,-1363]],[92,[284,-1018,323,-968]],[92,[272,-971,309,-925]],
    [92,[266,-925,298,-832]],[129,[258,-817,283,-789]],[129,[257,-768,309,-727]]]);
  course.mownLawns=[...(course.mownLawns??[]),...lawns.map(bounds=>({bounds,spacing:1.51}))];
  const paving=[];
  function lot(poly,material='asphalt'){
    paving.push({poly,material,source:'north-highway',driveable:material==='asphalt'});
  }
  if(applied.has(112)){
    // The slab continues past the canopy and around the delivery bay.
    lot([[197.07,-838.89],[199.77,-863.55],[230.02,-864.64],[227.05,-839.99],
      [226.12,-833.81],[206.17,-835.48],[197.04,-837.23]]);
  }
  if(applied.has(18)){
    // Shallow concrete landing across the two ticket doors and windows.
    const f=frame([206.7,-1391.5],[214.7,-1412]);
    lot([run(f,-.35,0),run(f,22.35,0),run(f,22.35,2.27),run(f,-.35,2.27)],'concrete');
    lot([[171,-1396.41],[200.21,-1384.96],[190.32,-1359.78],[161.1,-1371.23]]);
  }
  if(applied.has(92)){
    const f=frame([317.1,-909.67],[326.34,-932.17]);
    lot([run(f,0,-3),run(f,f.L,-3),run(f,f.L,14.13),run(f,0,14.13)]);
    for(let i=0;i<=7;i++){
      const u=.79+i*3.3;
      lot([run(f,u,.04),run(f,u+.125,.04),run(f,u+.125,5.55),run(f,u,5.55)],'stall-paint');
    }
  }
  if(paving.length)course.features={...course.features,surveyedPavement:[...(course.features?.surveyedPavement??[]),...paving]};
}

function shrubs(b){
  const items=[];
  function row(f,us,d,shade){
    us.forEach((u,i)=>items.push({kind:'yard-shrub',c:run(f,u,d),colour:shade,
      width:1.08+.21*(i%3),height:.71+.14*(i%4),shape:i%3===0?'clipped':undefined}));
  }
  if(b.id===21){
    row(frame(b.poly[1],b.poly[0]),[.54,2.29,4.19,8.34,9.71,11.26],1.2,'#52612a');
    row(frame(b.poly[6],b.poly[1]),[.76,2.39,4.08,6.38,16.47,18.32,20.56],1.26,'#435a32');
  }
  if(b.id===92){
    row(edge(b.poly,38),[.93,2.46,4.17,17.31,18.78,20.24,24.76,26.55,28.71],1.14,'#425a36');
    row(edge(b.poly,52),[.62,2.14,5.16,6.7,10.73,12.26,14.03],1.25,'#5a6f31');
  }
  return items;
}

export function fitNorthHighwaySites(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings)return;
  const applied=new Set();
  course.buildings=course.buildings.map(b=>{
    const site=sites.get(b.id);
    if(!site || b.industrialSite || b.fit?.streetReference || b.kind!==site.kind ||
      b.poly?.length!==site.vertices || b.poly[0]?.[0]!==site.anchor[0] || b.poly[0][1]!==site.anchor[1])return b;
    if(b.id===112 ? b.coverPosts?.length!==4 : !b.door)return b;
    const {street,camera,views,model}=site;
    const {pads,...mesh}=site.build(b);
    const result={...b,industrialSite:{...mesh,district:'street-view',model},style:{...b.style,source:'seen'},
      fit:{...b.fit,features:[...(b.fit?.features??[]),...shrubs(b)],...(site.distant?{highwayReference:{street,camera,views}}:
        {streetReference:{street,camera,views,...(b.id===107?{maxDistance:63}:{})}})}};
    // Put the cinema and financial office interactions on the photographed
    // double doors. Keep the same venue IDs and unmodified wall polygons.
    if(b.id===18 || b.id===21){
      const entry=b.id===18?edge(b.poly,4):frame(b.poly[4],b.poly[3]);
      result.door=[...run(entry,b.id===18?11.51:entry.L/2,.85),b.door[2]];
    }
    if(pads){
      result.industrialSite.groups.push(roadside().data());
      result.coverSolids=[...pads,rect(pylon,.867,.51,.085)].map(poly=>({id:b.id,poly}));
    }
    applied.add(b.id);
    return result;
  });
  if(!applied.size)return;
  grounds(course,applied);
  if(applied.has(112)){
    course.photoTreeExclusions=[...(course.photoTreeExclusions??[]),
      [229.5,-849.5,12.00935,2,0],[230.5,-859.5,10.64528,2,0]];
    course.places=course.places?.map(p=>p.pos?.[0]===190.5&&p.pos[1]===-853.5 || p.pos?.[0]===204.3&&p.pos[1]===-848.2
      ?{...p,monument:false}:p);
  }
}
