import { fitHarvester, harvesterSite, harvesterLines } from './harvester-yards.js';
import { SURFACE } from './config.js';

// Industrial Road, looking both ways from Harvester and east across the road.
// Coordinates follow the existing OSM/Overture footprint vertices. The Street
// References numbers identify the views used to estimate finishes and openings.
const sites = new Map([
  [114964599, ['warehouse', 1846, 5.75, 7.05]],
  [286681717, ['parcel', 1845, 4.9, 5.4]],
  [576617392, ['annex', 524, 3.5, 4]],
  [508396856, ['garage', 412, 4.4, 4.52]],
  [694171029, ['gloves', 1844, 4.2, 6]],
  [811173359, ['foods', 1849, 4.7, 6]],
]);
// These were mapped as houses, including residential windows and doors on
// the corrugated circular walls. Keep the actual 19-point collision rings.
// Bins: centre, eave and cone peak above the yard. The 2020 laser scan has the whole yard about 4.7 m east of the mapped rings, which
// reached onto Harvester Road; 70 to 79 % of each roof's returns lie within 15 cm of the fitted cone.
const bins = new Map([[509289731,[938.97,3296.47,7.78,10.71]],[684078752,[948.67,3296.23,7.94,10.53]],
  [533006134,[958.37,3295.99,7.8,10.64]],[259924903,[968.07,3295.85,7.81,10.64]],[947729457,[977.77,3295.51,7.82,10.49]],
  [561283787,[987.57,3295.37,7.78,10.66]],[376918877,[997.26,3295.13,7.82,10.67]],[836831201,[938.95,3315.72,7.87,10.49]],
  [286887748,[948.75,3315.55,7.81,10.44]],[639680210,[977.95,3314.93,7.81,10.68]],[1058533416,[987.65,3314.8,7.9,10.52]],
  [135454654,[997.45,3314.46,7.89,10.74]]]);

// End bins with a downspout: the side it stands on.
const SPOUTS = new Map([[509289731,[-.88,.47]],[836831201,[-.76,-.65]],[376918877,[.94,.34]],[135454654,[.79,-.61]]]);

const parked = [
  [991.4,3353.1,0,2,0x92989c], [987.8,3353.3,3.12,1,0xeeeeec],
  [984.6,3353.4,0,1,0x252930], [981,3353.5,0,2,0xf3eee4], [977.7,3353.6,0,0,0x873328],
  [995.3,3372.6,1.55,2,0x69717b],
  [1019.8,3376.7,1.55,1,0xaa2f20], [1020,3382.7,1.55,0,0x20252e],
  [1020.5,3397.5,1.55,1,0xf3f1ed], [1020.6,3403.5,1.55,0,0x445d71],
  [1020.1,3231.3,-1.57,2,0xc5c4bc],
];

// Match individual tree records rather than clearing the industrial block.
// The canopy model picked up the bin caps, roof edges, gantry and trailers.
const falseCrowns = [
  [972.5,3300.5,20.922,3],[965.5,3312.5,16.485,6],[938.5,3293.5,10.601,2.5],
  [997.5,3296.5,11.642,5],[940.5,3299.5,10.555,2],[988.5,3315.5,11.036,6],
  [949.5,3315.5,11.386,6],[998.5,3315.5,11.119,3.5],[939.5,3317.5,11.134,6.5],
  [978.5,3297.5,12.359,3.5],[988.5,3297.5,11.408,2],[948.5,3298.5,10.963,3.5],
  [958.5,3293.5,10.287,4],[977.5,3311.5,10.259,2.5],[1000.5,3314.5,11.4,4],
  [967.5,3292.5,9.608,2.5],[965.5,3304.5,7.796,5],[996.5,3333.5,7.367,5.231],
  [996.5,3344.5,6.494,3],[986.5,3349.5,6.184,4],[997.5,3348.5,6.064,3],
  [1001.5,3400.5,6.729,3],[991.5,3382.5,5.118,3],[991.5,3368.5,4.948,2.5],
  [980.5,3364.5,3.12,1.5],[952.5,3373.5,3.086,3],[1033.5,3373.5,3.628,3.543],
  [1074.5,3357.5,7.386,3],
];

function aprons() {
  const rows=[];
  const add=(poly, material='concrete', colour='#c8c1b4')=>rows.push({poly,material,colour,
    driveable: material==='concrete'||material==='gravel'});
  // Broken concrete service drive and the cross-alley to Harvester (0524).
  add([[994,3329],[1009.2,3327],[1009.2,3340],[994,3338]]);
  add([[994.8,3348.8],[996.7,3353.2],[1009.2,3354],[1009.2,3388.5],[990,3387],
    [930.3,3387.7],[930.3,3368],[948.6,3367],[948.7,3365],[930.1,3362.7],
    [930,3350.8],[942.5,3350.4]]);
  add([[930.3,3387.7],[990,3387],[990.2,3398.7],[968,3399],[968,3403.3],
    [941,3403.3],[940.9,3398],[930.3,3398.2]],'gravel','#baae99');
  add([[928.2,3289],[998,3286],[998.6,3318.8],[929,3321]],'gravel','#b5afa0');
  // Gravel truck court, innermost loading dock, brick office parking bays.
  add([[1013.6,3319],[1065,3318.5],[1065,3356.7],[1080.6,3356.5],[1081,3373.7],
    [1032,3374.7],[1032,3367.8],[1025.4,3368],[1014,3364]],'gravel','#c6bba7');
  add([[1014,3364],[1025.4,3368],[1026.5,3411.7],[1014.4,3412.2]]);
  for(let i=0;i<=13;i++) {
    const z=3369.3+2.98*i,x=1017.05+.066*i;
    add([[x,z],[x+5.65,z-.12],[x+5.65,z-.01],[x,z+.11]],'stall-paint','#f2efe6');
  }
  add([[1012.6,3225.4],[1068,3225.1],[1068,3240],[1031,3240],[1031,3236.5],
    [1023.8,3236.5],[1023.8,3237.6],[1012.6,3236.1]],'gravel');
  add([[1012.7,3250.6],[1023.8,3250.6],[1023.8,3252.2],[1012.7,3252.2]]);
  return rows;
}

// Run once after survey alignment and retail parking so existing vehicle IDs
// are unchanged, including saved cars that came from the supermarket lot.
export function fitIndustrialRoad(course, land, contains) {
  if (course.origin?.zone!==15 || !course.buildings.some(b=>b.id===114964599 && !b.industrialSite &&
      b.poly.length===4 && b.poly[0][0]===995.79)) return;
  const moved=[];
  course.buildings.forEach((b,i)=>{
    const fit=sites.get(b.id);
    if (!fit && !bins.has(b.id)) return;
    const [x,z,eave,peak]=bins.get(b.id) ?? [], [model,ref,height,ridge]=fit ?? ['bin',5353,eave,peak];
    const roof=model==='bin'?'cone':ridge>height && model!=='foods' && model!=='gloves'?'gable':'flat';
    const {roofParts,workshop,...source}=b;
    if(!fit){
      const mean=k=>b.poly.reduce((sum,p)=>sum+p[k],0)/b.poly.length, [dx,dz]=[x-mean(0),z-mean(1)], old=b.poly;
      source.poly=old.map(p=>[+(p[0]+dx).toFixed(2),+(p[1]+dz).toFixed(2)]);
      moved.push([old,source.poly]);
    }
    course.buildings[i]={...source,kind:'industrial',industrialSite:{model,ref},height,ridge,front:Math.PI,
      roof,storeys:1,style:{...b.style,form:'commercial',wall:'metal',roofMaterial:'metal',metalPanelWidth:.32,roof}};
  });
  course.photoTreeExclusions=[...(course.photoTreeExclusions??[]),...falseCrowns];
  course.photoTrees=[...(course.photoTrees??[]),[1020.2,3367.9,5.23,3.32,0]];
  course.features={...course.features,surveyedPavement:[...(course.features?.surveyedPavement??[]),...aprons()]};
  course.parked=[...(course.parked??[]),...parked.map(p=>p.slice())];
  fitHarvester(course);
  // The ground under the bins that moved: the road's edge and the yard come back where they stood.
  if(land&&contains&&moved.length){
    const {x0,z0,w,h,cell}=course.surface;
    const stamp=(poly,value)=>{
      const [xs,zs]=[0,1].map(k=>poly.map(p=>p[k]));
      for(let j=Math.max(0,Math.floor((Math.min(...zs)-z0)/cell));j<Math.min(h,Math.ceil((Math.max(...zs)-z0)/cell));j++)
        for(let i=Math.max(0,Math.floor((Math.min(...xs)-x0)/cell));i<Math.min(w,Math.ceil((Math.max(...xs)-x0)/cell));i++) {
          const x=x0+(i+.5)*cell;
          if(contains(x,z0+(j+.5)*cell,poly))land[j*w+i]=value(x);
        }
    };
    for(const [old] of moved)stamp(old,x=>x<929.8?SURFACE.ROAD:SURFACE.ROUGH);
    for(const [,poly] of moved)stamp(poly,()=>SURFACE.BUILDING);
  }
  // Standing box trailer on the back edge of the gravel court (0522).
  // Include its footprint in the land mask, like the Green Street container.
  if (!land || !contains || course.buildings.some(b=>b.id===810000034)) return;
  const poly=[[1046.1,3335.32],[1061.8,3335.32],[1061.8,3337.87],[1046.1,3337.87]];
  course.buildings.push({id:810000034,kind:'shed',industrialSite:{model:'trailer',ref:522},
    front:Math.PI,poly,roof:'flat',height:4.03,ridge:4.03,style:{wall:'metal',roof:'flat'}});
  const {x0,z0,w,h,cell}=course.surface;
  for(let j=Math.max(0,Math.floor((3335.32-z0)/cell));j<Math.min(h,Math.ceil((3337.87-z0)/cell));j++)
    for(let i=Math.max(0,Math.floor((1046.1-x0)/cell));i<Math.min(w,Math.ceil((1061.8-x0)/cell));i++)
      if(contains(x0+(i+.5)*cell,z0+(j+.5)*cell,poly))land[j*w+i]=SURFACE.BUILDING;
}

// Use plan metres for the dimensions below. The existing building frame
// rotates these axis-aligned pieces onto each surveyed wall bearing.
export function buildIndustrialSite(W,b,{base,ground,detail,signs},M,paint) {
  if (b.industrialSite.district==='street-view') return streetViewSite(W,b,{ground,detail,signs},M,paint);
  const {cx,cz}=W.fr;
  const kind=b.industrialSite.model;
  const P=(x,y,z)=>[x-cx,y,z-cz];
  const grade=(x,z)=>ground(...W.fr.toWorld(x-cx,z-cz));
  const fill=(x,z,y,w,d,h,c,m=M.PLAIN)=>W.box3(x-cx-w/2,x-cx+w/2,y,y+h,z-cz-d/2,z-cz+d/2,c,m);
  const zinc=paint('#a5a9a7'), steel=paint('#686962'), black=paint('#292a28'), tin=paint('#d0c6ad');
  const ivory=paint('#e6e3db'), white=paint('#e9ebe6'), yellow=paint('#dfa844'), blue=paint('#305789');
  const pad=paint('#908675'), rust=paint('#77513e'), glass=[0,0,.115];
  function beam(a,b,w,c) {
    const [x,y,z]=a, dx=b[0]-x, dy=b[1]-y, dz=b[2]-z;
    const l=Math.hypot(dx,dy,dz), d=Math.hypot(dx,dz);
    const u=d?[dz/d,0,-dx/d]:[1,0,0];
    const v=d?[-dx*dy/d/l,d/l,-dz*dy/d/l]:[0,0,1];
    const ring=p=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([i,j])=>
      P(...p.map((n,k)=>n+w*(u[k]*i+v[k]*j)/2)));
    const A=ring(a),B=ring(b);
    for(let i=0;i<4;i++) W.face([A[i],A[(i+1)%4],B[(i+1)%4],B[i]],c,M.PLAIN);
  }
  function wall(x,z,nx,nz,y) {
    const point=(u,h,r)=>P(x+nz*u+nx*r,y+h,z-nx*u+nz*r);
    const box=(u,h,w,b,c,d=.06,r=.001,m=M.PLAIN)=>
      fill(x+nz*u+nx*(r+d/2),z-nx*u+nz*(r+d/2),y+h,nx?d:w,nx?w:d,b,c,m);
    const pane=(u,h,w,b,c=glass,r=.12,m=M.GLASS)=>W.face([point(u-w/2,h,r),point(u+w/2,h,r),
      point(u+w/2,h+b,r),point(u-w/2,h+b,r)],c,m,[[0,0],[1,0],[1,1],[0,1]]);
    const window=(u,h,w,b,frame=black)=>{
      box(u,h,w,b,frame,.085);
      pane(u,h+.05,w-.1,b-.1);
      box(u,h-.042,w+.06,.052,frame,.124);
    };
    const label=(u,h,w,b,lines,ink='#272624',bg='#e9dfb8',r=.094)=>{
      if (!detail) return;
      const corners=[point(u-w/2,h,r),point(u+w/2,h,r),point(u+w/2,h+b,r),point(u-w/2,h+b,r)].map(p=>W.w(p));
      signs.push({text:lines.join(' '),corners,painted:!bg,drawLettering(ctx,width,height) {
        if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,width,height)}
        ctx.textAlign='center';ctx.textBaseline='middle';
        const row=height/lines.length;
        lines.forEach((s,i)=>{
          ctx.fillStyle=i===0&&lines.length>1?'#a24227':ink;
          ctx.font='900 '+row*.87+'px sans-serif';
          ctx.fillText(s,width/2,row*(i+.52),width*.95);
        });
      }});
    };
    const lamp=(u,h)=>{
      box(u,h,.36,.16,steel,.25);
      box(u,h+.01,.32,.09,ivory,.04,.25,M.PORCH_LAMP);
    };
    const shutter=(u,h,w,b,loading=false)=>{
      box(u,h,w+.25,b+.14,loading?black:steel,.09);
      box(u,h,w,b,white,.06,.09,M.ROLL_UP);
      for(let j=1;j<b/.5;j++) box(u,h+j*.49,w,.016,zinc,.012,.151);
      box(u,h,w,.052,black,.021,.151);
      for(const sign of [-1,1]){
        const at=u+sign*(w/2+.115);
        box(at,h,.18,b+.09,loading?black:tin,.28);
        if(loading) box(at,h-.69,.27,.75,black,.37);
        box(at+.14*sign,-.38,.135,1.49,yellow,.135,.36);
      }
    };
    return {box,pane,window,label,lamp,shutter,point};
  }

  const opts={W,b,M,detail,paint,base,cx,cz,fill,P,wall,grade,beam,steel,zinc,black,tin,white,ivory,yellow,blue,pad,rust};
  if (b.industrialSite.district==='harvester') {
    harvesterLines(opts);
    const allowance=harvesterSite(opts);
    return detail && kind==='plumbing'?54:allowance;
  }
  if (kind==='bin') return grainBin(opts);
  if (kind==='trailer') return trailer(opts);
  if (kind==='gloves') return gloveWorks(opts);
  if (kind==='foods') return foodOffice(opts);
  return metalShop(opts);
}

// A Street View pass (north-washington-fronts.js) gives its site as data:
// groups of faces in world metres, y above the grade at the group's anchor
// (the site floor by default), with painted labels. Groups marked near or far
// draw at that detail only. Planar uvs in metres keep wall textures to scale;
// a glass quad spans one pane.
function streetViewSite(W,b,{ground,detail,signs},M,paint) {
  const site=b.industrialSite, floor=ground(...site.floorAt)+(site.step??0);
  drawStreetGroups(W,site.groups,{ground,detail,signs,floor},M,paint);
  const xs=b.poly.map(p=>p[0]), zs=b.poly.map(p=>p[1]), [x0,,z0,x1,,z1]=W.box;
  return Math.max(1,Math.min(...xs)-x0,x1-Math.max(...xs),Math.min(...zs)-z0,z1-Math.max(...zs))+.05;
}

// Small measured features can share the same face and UV conventions
// as a complete building, while keeping its original house generator.
export function drawStreetGroups(W,groups,{ground,detail,signs,floor},M,paint) {
  const uv=pts=>{
    let nx=0,ny=0,nz=0;
    pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length];
      nx+=(p[1]-q[1])*(p[2]+q[2]);ny+=(p[2]-q[2])*(p[0]+q[0]);nz+=(p[0]-q[0])*(p[1]+q[1]);});
    const h=Math.hypot(nx,nz);
    return Math.abs(ny)>h?pts.map(([x,,z])=>[x,z]):pts.map(([x,y,z])=>[(x*nz-z*nx)/h,y]);
  };
  for (const g of groups) {
    if (detail ? g.far : g.near) continue;
    const y0=g.at?ground(...g.at):floor;
    const at=([x,y,z])=>{const [u,v]=W.fr.toLocal(x,z);return [u,y0+y,v];};
    for (const [pts,colour,mat] of g.faces??[])
      W.face(pts.map(at),Array.isArray(colour)?colour:paint(colour),M[mat]??M.PLAIN,
        mat==='GLASS'&&pts.length===4?[[0,0],[1,0],[1,1],[0,1]]:uv(pts));
    if (detail) for (const l of g.labels??[])
      signs.push({painted:true,...l,corners:l.corners.map(([x,y,z])=>[x,y0+y,z])});
  }
}

function metalShop({W,b,M,detail,paint,base,cx,cz,fill,P,wall,grade,beam,steel,zinc,black,tin,white,ivory,yellow,blue,pad}) {
  const model=b.industrialSite.model;
  const warehouse=model==='warehouse', parcel=model==='parcel', garage=model==='garage';
  const [w,d]=warehouse?[60.92,30.05]:parcel?[26.87,21.95]:garage?[27,16.15]:[14,6.48];
  const rear=cx-w/2, front=cx+w/2, end=cz+d/2;
  const y=grade(front,cz)+.095, h=b.height, top=y+h, peak=y+b.ridge;
  const paintWall=warehouse?paint('#d4d0c3'):garage?paint('#b0ad84'):tin;
  const skirt=y+(warehouse?1.17:.21);
  fill(cx,cz,base,w,d,skirt-base,pad,M.WEATHERED_CONCRETE);
  fill(cx,cz,skirt,w,d,top-skirt,paintWall,M.METAL);
  for(const s of [-1,1]) {
    const x=cx+s*w/2, z=cz+s*d/2;
    W.face([P(x,top,cz+s*d/2),P(x,top,cz-s*d/2),P(x,peak,cz)],paintWall,M.METAL,
      [[0,h],[d,h],[d/2,b.ridge]]);
    const slope=[P(rear-.19,top,z+s*.24),P(front+.19,top,z+s*.24),
      P(front+.19,peak,cz),P(rear-.19,peak,cz)];
    W.face(s>0?slope:slope.reverse(),zinc,M.METALROOF,
      [[0,0],[w,0],[w,d/2],[0,d/2]]);
    fill(cx,z,top-.14,w+.42,.17,.17,steel);
    for(const u of [rear-.12,front+.12]) beam([u,top,z+s*.24],[u,peak,cz],.155,steel);
  }
  fill(cx,cz,peak-.04,w+.4,.22,.11,steel);
  if(!detail) return .5;
  const east=wall(front,cz,1,0,y), south=wall(cx,end,0,1,y);
  // Vertical standing seams break the long sheds up into the groups of panels
  // visible in 1845–47. Shallow returns produce a shadow even at grazing angles.
  for(let u=.24-d/2;u<d/2;u+=.32) {
    const top=h+(b.ridge-h)*(1-Math.abs(2*u/d));
    east.box(u,skirt-y,.041,top-(skirt-y)-.03,paintWall,.062);
  }
  for(const u of warehouse?[w/2-1]:[1-w/2,w/2-1]) south.box(u,-.36,.105,h+.26,steel,.108);
  if(warehouse) {
    // West gable (5893): metal to the ground, a white overhead door in the middle under a small sign and a
    // lamp on an arm, a narrow door beside it, the power line's pipe and meter. u runs south from the ridge.
    const west=wall(rear,cz,-1,0,y), low=grade(rear-.4,cz)-y, dark=paint('#4d4840');
    west.box(0,low+.12,d-.02,Math.max(.1,skirt-y-low-.1),paintWall,.03,.001,M.METAL);
    for(let u=.3-d/2;u<d/2;u+=.76) west.pane(u,low+.12,.05,h+(b.ridge-h)*(1-Math.abs(2*u/d))-low-.16,paint('#bdb9ac'),.066,M.METAL);
    for(const s of [-1,1]) beam([rear-.21,top-.04,cz+s*(d/2+.2)],[rear-.21,peak-.02,cz],.24,dark);
    west.box(.5,low,5.72,4.3,steel,.06); west.box(.5,low,5.48,4.2,white,.05,.06,M.ROLL_UP);
    for(let k=1;k<9;k++) west.pane(.5,low+k*.47,5.48,.02,zinc,.14,M.METAL);
    west.box(-2.42,low,.2,1.05,yellow,.2,.3); west.box(3.42,low,.16,1,yellow,.2,.3);
    west.box(4.57,low+.05,1.04,2.2,steel,.06); west.box(4.57,low+.05,.92,2.1,ivory,.05,.06);
    west.box(3.76,low+1.15,.34,.12,black,.09);
    west.box(.15,low+4.46,.94,.52,ivory,.04,.055); west.pane(.15,low+4.49,.86,.14,dark,.13,M.PLAIN);
    beam([rear-.05,y+low+5.65,cz+.2],[rear-.62,y+low+5.95,cz-.5],.05,steel);
    west.box(-.62,low+5.74,.3,.24,ivory,.3,.5,M.PORCH_LAMP);
    west.pane(-3.64,low+2.2,.07,2.65,zinc,.09,M.METAL); west.box(-3.64,low+1.84,.24,.38,zinc,.16,.05);
    east.shutter(0,-.2,5.86,4.25);
    east.box(0,4.11,1,.71,steel,.102);
    east.label(0,4.15,.942,.63,['BURRUS','WAREHOUSE'],'#383b34','#eee5c7',.107);
    east.lamp(0,b.ridge-.47);
    // Raised loading floor, separate stair and tubular handrails.
    east.box(-4.23,.99,1.15,2.16,steel,.082);
    east.box(-4.23,1.02,1.02,2.06,ivory,.044,.083);
    east.pane(-3.94,1.37,.15,1.43,undefined,.13);
    east.box(-3.88,1.89,.11,.054,black,.074,.13);
    for(let i=0;i<6;i++) east.box(-4.23,-.42,1.49,.42+(6-i)*.169,yellow,i?.307:.78,i?.78+(i-1)*.304:0);
    for(const u of [-4.88,-3.58]) {
      for(const [r,k] of [[.16,.95],[.74,.95],[2.14,.11]])east.box(u,k,.044,1.02,yellow,.044,r);
      for(const y0 of [.45,.97]) {
        east.box(u,.95+y0,.048,.042,yellow,.59,.16);
        beam([front+.74,y+.95+y0,cz-u],[front+2.16,y+.11+y0,cz-u],.046,yellow);
      }
    }
    // Lidded black bin beside the freight entrance.
    for(const u of [4.13,5.55]) east.box(u,-.085,.11,.24,black,.8,.23);
    east.box(4.86,.115,1.74,1.04,paint('#383734'),.99,.12);
    east.box(4.86,1.15,1.89,.097,black,1.14,.05);
    for(let i=0;i<10;i++)east.box(4.05+i*.179,1.24,.048,.046,steel,1.04,.08);
    const hydrant=paint('#9d3930'), hy=grade(front+6.13,end-1.5);
    fill(front+6.13,end-1.5,hy,.18,.18,.73,hydrant);
    fill(front+6.13,end-1.5,hy+.43,.24,.43,.15,hydrant);
    fill(front+6.13,end-1.5,hy+.69,.23,.23,.054,hydrant);
    fill(front+6.13,end-1.5,hy+.74,.097,.097,.07,steel);
    for(let u=1-w/2;u<w/2;u+=.94)south.box(u,skirt-y,.048,top-skirt-.15,paintWall,.067);
  } else if(parcel) {
    east.box(-.8,-.25,1.17,2.47,black,.094);
    east.box(-.8,-.215,1.07,2.39,steel,.05,.1);
    east.box(-1.16,.94,.14,.055,ivory,.05,.15);
    east.label(-.81,1.58,.83,.25,['RECEIVING'],'#fff','#343335',.158);
    east.label(-1.89,2.83,.84,.98,['UPS'],'#e9bb65','#543427');
    east.lamp(-.8,2.4);
    for(let j=0;j<3;j++) {
      const u=-3.02-j*.73;
      east.box(u,1.39,.39,.61,blue,.09);
      east.label(u,1.44,.32,.5,['P'],'#ffffff','#305789',.097);
    }
    for(const [u,k] of [[3.85,3.12],[6.33,4.1],[8.82,4.8],[9.2,3.35]]) {
      east.box(u,-.24,.078,k+.24,steel,.102);
      east.box(u,1.09,.42,.68,zinc,.18,.102);
      east.box(u,1.4,.22,.14,black,.021,.29);
    }
    for(let i=0;i<4;i++){
      const at=9.8-i*6.12;
      south.shutter(at,-.28,4.97,4.61);
      south.lamp(at,4.68);
    }
    for(const u of [-11,-6.1,-1.1])east.box(u,-.29,1.68,.43,pad,.23,2.55);
    // The truck court side (5894): three more overhead doors from the north-west corner on, ribbed metal on the
    // west end with a grey unit against it, three vent pipes on the roof.
    const north=wall(cx,cz-d/2,0,-1,y), west=wall(rear,cz,-1,0,y);
    for(let i=0;i<3;i++) north.shutter(10.5-i*6.12,-.28,4.97,4.5);
    for(let u=.3-d/2;u<d/2;u+=.45) west.pane(u,.21,.05,h+(b.ridge-h)*(1-Math.abs(2*u/d))-.24,paint('#b5ab93'),.035,M.METAL);
    west.box(-9.55,-.3,1.7,2.25,paint('#9da3a1'),1.1,.12); west.box(-9.55,1.95,1.76,.09,ivory,1.16,.09);
    for(const [px,pz,r] of [[6.7,0,.95],[1.4,.2,.7],[2.2,2.5,1.1]]) { fill(rear+px,cz+pz,peak-.15,.2,.2,r+.1,steel); fill(rear+px,cz+pz,peak+r-.05,.32,.32,.09,steel); }
    fill(cx+3,cz,peak,.23,.23,.68,steel);
    fill(cx+3,cz,peak+.66,.41,.41,.1,zinc);
  } else if(garage) {
    // Harvester looks onto the closed metal end, without a garage-door cutout.
    const west=wall(rear,cz,-1,0,y);
    west.box(-6.4,-.4,.097,h+.22,steel,.105);
    west.box(3.82,.69,.78,.64,steel,.23);
    west.box(3.54,-.19,.061,.94,steel,.095);
    wall(cx,cz-d/2,0,-1,y).shutter(1,-.23,4.32,3.87);
    // From Industrial Road (5816): a white sliding door across the middle of the east end, an open
    // dark one and a small window on the south side.
    east.box(.4,3.95,8.6,.12,white,.13); east.box(.4,-.1,6.7,4.05,white,.07,.05,M.METAL);
    south.box(10.1,-.2,3.3,4.1,paint('#43474a'),.05); south.box(8.3,-.2,.1,4.4,white,.09);
    south.window(-11.4,.8,1.35,1,ivory);
  } else south.window(-2.91,.95,1.44,1.24);
  return 3.5;
}

// Galvanized bins, radial cap seams and raised transfer walk visible over the
// warehouse (0525, 1845). Heights of the two heads follow local roof returns.
function grainBin({W,b,M,detail,paint,base,cx,cz,fill,P,grade,beam,steel,zinc,pad}) {
  const y=grade(cx,cz), top=y+b.height, cap=y+b.ridge, r=4.76;
  const bright=paint('#a4aeb5'), shadow=paint('#8a969c'), cone=paint('#c6cac8'), rusty=paint('#b7a090'), blue=paint('#8fb4d2'), legGrey=paint('#6c757a'), lattice=paint('#92877e');
  const count=detail?32:16;
  const polar=(i,r,h)=>P(cx+r*Math.sin(i*2*Math.PI/count),h,cz+r*Math.cos(i*2*Math.PI/count));
  function strip(y0,y1,r0,r1,col,m=M.PLAIN) {
    for(let i=0;i<count;i++){
      const w=2*Math.PI*r0/count;
      W.face([polar(i,r0,y0),polar(i+1,r0,y0),polar(i+1,r1,y1),polar(i,r1,y1)],col,m,
        [[w*i,0],[w*(i+1),0],[w*(i+1),y1-y0],[w*i,y1-y0]]);
    }
  }
  strip(base,y+.39,r+.037,r+.037,pad,M.CONCRETE);
  strip(y+.39,top,r,r,bright,M.ROLL_UP);
  strip(top,cap,r+.12,.54,cone,M.METALROOF);
  strip(cap,cap+.3,.55,.54,shadow);
  strip(cap+.3,cap+.47,.61,0,bright);
  if (detail) {
    for(let h=.46;h<b.height;h+=1.13)strip(y+h,y+h+.046,r+.044,r+.044,shadow);
    for(let j=0;j<count;j+=2) {
      const s=Math.sin(j*2*Math.PI/count), c=Math.cos(j*2*Math.PI/count);
      fill(cx+r*s,cz+r*c,y+.34,.073,.073,top-y-.34,zinc);
      beam([cx+(r+.11)*s,top+.04,cz+(r+.11)*c],[cx+.54*s,cap+.05,cz+.54*c],.063,zinc);
    }
    if(SPOUTS.has(b.id)) {
      // Lattice support under the walkway's end, on the row's outer corner.
      const x=cx+Math.sign(cx-968)*(r+.95)*.86, z=cz+Math.sign(cz-3305)*(r+.95)*.55, foot=[[-.6,-.6],[.6,-.6],[.6,.6],[-.6,.6]];
      for(const [u,v] of foot)fill(x+u,z+v,y-.2,.09,.09,11.9,lattice);
      for(let k=0;k<5;k++)foot.forEach(([u,v],i)=>{
        const [m,n]=foot[(i+1)%4], h=y+.2+2.3*k;
        beam([x+u,h,z+v],[x+m,h+2.3,z+n],.05,lattice);
      });
    }
  }
  // Map increments in world coordinates so the irregular bin bearings do
  // not rotate the walkways away from the other bin centres.
  function at(x,h,z) {
    const [u,v]=W.fr.toLocal(x,z);
    return [u+cx,y+h,v+cz];
  }
  const line=(a,b,width,c)=>beam(at(...a),at(...b),width,c);
  // The four end bins: a pale blue downspout on the outside and rust running down some roof sheets (5019, 5314, 5353).
  const spout=SPOUTS.get(b.id);
  if(spout){
    const [x,z]=bins.get(b.id), [dx,dz]=spout, p=(d,h)=>[x+dx*d,h,z+dz*d];
    line(p(r+.3,.9),p(r+.3,b.height+.5),.27,blue);line(p(r+.3,b.height+.5),p(r-1.9,b.ridge+.6),.27,blue);
  }
  if(detail&&spout)for(const i of [1,4,5,9,14,20,21,27])
    W.face([polar(i+.15,r+.05,top+.05),polar(i+.85,r+.05,top+.05),polar(i+.6,2,top+(cap-top)*.6+.05),polar(i+.4,2,top+(cap-top)*.6+.05)],rusty,M.METALROOF,[[0,0],[1,0],[1,1],[0,1]]);
  if (b.id!==947729457) return .31;
  function walk(x,z,x1,z1,h) {
    const n=Math.ceil(Math.hypot(x1-x,z1-z)/2.24), yaw=Math.atan2(z1-z,x1-x);
    const point=(t,k,u)=>[x+(x1-x)*t-Math.sin(yaw)*u,h+k,z+(z1-z)*t+Math.cos(yaw)*u];
    line(point(0,0,0),point(1,0,0),.52,shadow);
    if(!detail)return;
    for(const u of [-.57,.57]){
      for(const k of [-.56,.13,.63,1.15])line(point(0,k,u),point(1,k,u),k<.3?.083:.044,zinc);
      for(let i=0;i<=n;i++){
        line(point(i/n,-.56,u),point(i/n,1.16,u),.051,steel);
        if(i<n)line(point(i/n,-.56,u),point((i+1)/n,.13,u),.053,steel);
      }
    }
  }
  // The leg stands clear of the row; the mill tower south of it is an added building of grain-yards.js.
  for(const [x,z,h] of [[972.8,3299.5,20.3]]) {
    const [u,,v]=at(x,0,z);
    for(const o of [-.38,.38])fill(u+o,v,base,.44,.5,y+h-base,legGrey,M.METAL);
    fill(u,v,y+h-1,1.7,1.3,1.5,legGrey,M.METAL);
    for(const k of [9.4,14.6,h-1.4])fill(u,v,y+k,2.7,2.5,.1,steel);
    for(const dir of [-1,1]) {
      line([x,h-1,z],[x+dir*11.5,11,3295.8],.2,steel);
      line([x,h-.5,z],[dir<0?939:997.3,11.55,3295.8],.082,steel);
      line([x,h-1,z],[x+dir*13,11,3315],.2,steel);
    }
  }
  walk(938.7,3296.5,997.5,3295.1,11.7);
  walk(938.7,3315.7,960.1,3315.3,11.7);
  walk(973,3315,997.7,3314.5,11.7);
  walk(972.8,3298.6,968.6,3309.6,12.6);
  return 37;
}

function gloveWorks({W,M,detail,paint,base,fill,P,wall,grade,beam,steel,zinc,black,white,pad,rust}) {
  // Three staggered metal production halls surround the recessed loading court
  // (0522). Only the street-facing office is brick with a low hipped roof.
  const y=grade(1025.6,3389)+.15;
  const blueGrey=paint('#89989f'), brick=paint('#a76046'), wallTin=paint('#d4d3c8');
  function hall(x0,x1,z0,z1,ceiling){
    const w=x1-x0,d=z1-z0;
    fill(x0+w/2,z0+d/2,base,w,d,y+ceiling-base,wallTin,M.METAL);
    fill(x0+w/2,z0+d/2,y+ceiling,w+.24,d+.24,.127,zinc,M.MEMBRANE);
  }
  hall(1032.45,1113.06,3374.29,3415.9,4.2);
  hall(1032.61,1077.65,3415.82,3423.81,4.01);
  hall(1064.13,1110.34,3317.87,3356.69,6);
  hall(1080.42,1110.34,3356.66,3367.86,5.85);
  hall(1080.42,1087.62,3367.85,3374.31,5.1);
  const x=1025.66,z=3389.86,top=y+3.08;
  const a=3367.94, b=3411.78;
  fill(x+3.48,z,base,6.96,b-a,top-base,brick,M.VARIEGATED_BRICK);
  const A=P(x-.58,top,a-.52),B=P(x-.58,top,b+.52);
  const C=P(x+7.48,top,b+.52),D=P(x+7.48,top,a-.52);
  const E=P(x+3.45,top+1.15,a+3.42),F=P(x+3.45,top+1.15,b-3.42);
  for(const ring of [[A,B,F,E],[B,C,F],[C,D,E,F],[D,A,E]])
    W.face(ring,blueGrey,M.METALROOF,ring.map(([u,,v])=>[v,u]));
  fill(x-.57,z,top-.17,.145,b-a+1.23,.19,steel);
  if(!detail)return 1;
  const front=wall(x,z,-1,0,y), trim=paint('#413835');
  for(let i=0;i<10;i++) {
    const u=-19.7+i*4.42;
    if(i===4)continue;
    front.window(u,.78,.93,1.97,trim);
    front.box(u,1.64,.91,.048,trim,.053,.119);
  }
  front.box(-2.32,-.19,2.39,2.88,trim,.089);
  for(const u of [-2.84,-1.8]){
    front.pane(u,.09,.962,2.39,[0,0,.11]);
    front.box(u,2.06,.974,.066,trim,.036,.12);
  }
  front.box(-2.31,.96,.062,.34,zinc,.076,.14);
  front.label(.07,1.29,1.79,1.19,['MID','WEST','QUALITY GLOVES'],'#211f1a',null,.11);
  front.lamp(-4,2.31);
  for(const u of [-5.46,9.42,20.8]) {
    front.box(u,-.18,.1,2.51,steel,.12);
    beam([x-.05,y+2.31,z+u],[x-.55,top-.15,z+u],.1,steel);
  }
  for(const u of [-17.61,-9.75,14.15]) {
    fill(x+2.2,z+u,top+.46,.32,.32,.55,zinc);
    fill(x+2.2,z+u,top+1,.51,.51,.08,steel);
  }
  const dock=wall(1080.42,3365.5,-1,0,y);
  for(const u of [-6.19,-1.86,2.54,6.65]) {
    dock.shutter(u,1.01,3.18,3.13,true);
    dock.lamp(u,4.54);
    dock.box(u,4.08,3.86,.32,black,.31);
  }
  wall(1064.13,3337,-1,0,y).label(15,3.02,3.72,2.75,['MID','WEST','QUALITY GLOVES'],'#262322',null,.13);
  // Narrow planting strip along the facade, gravel gaps at the entrance.
  for(let i=0;i<25;i++){
    const v=a+1.24+i*1.72;
    if(Math.abs(v-z+2.32)<2)continue;
    const h=grade(x-1,v);
    fill(x-1,v,h+.049,1.61,1.717,.11,paint('#67543c'),M.MULCH);
    const c=paint(['#73702b','#607036','#554c27','#6c7835'][i%4]);
    const radius=.48+.16*Math.sin(i);
    for(let j=0;j<8;j++){
      const p=(k,r,t)=>P(x-1.13+r*Math.sin(k*Math.PI/4),h+t,v+r*Math.cos(k*Math.PI/4));
      W.face([p(j,.23,.14),p(j+1,.23,.14),p(j+1,radius,.46),p(j,radius,.46)],c,M.LEAF);
      W.face([p(j,radius,.46),p(j+1,radius,.46),p(j+1,.18,.8),p(j,.18,.8)],c,M.LEAF);
      W.face([p(j,.18,.8),p(j+1,.18,.8),p(j,0,.86)],c,M.LEAF);
    }
  }
  for(let j=0;j<13;j++){
    const v=a+2.9+j*2.98;
    const h=grade(1022.85,v);
    fill(1022.85,v,h+.069,.22,1.64,.17,pad,M.CONCRETE);
  }
  // Twin-headed lot mast and service yard lights.
  for(const [u,v] of [[1021.63,3367.12],[1077.8,3354]]) {
    const h=grade(u,v);
    fill(u,v,h,.13,.13,8.37,steel);
    fill(u,v,h+8.27,.15,1.3,.08,steel);
    for(const dir of [-1,1]) {
      fill(u,v+dir*.55,h+8.31,.52,.36,.19,black);
      fill(u-.26,v+dir*.55,h+8.34,.035,.32,.13,white,M.STREET_LAMP);
    }
  }
  // Overhead distribution line across the loading court (0522 and 1844).
  // Use the true verge coordinates so the posts stay out of the parking bays.
  const poles=[[1015.35,3318.3],[1015.83,3367.42],[1016.12,3414.06]].map(([x,z])=>{
    const [u,v]=W.fr.toLocal(x,z);
    const px=u+W.fr.cx, pz=v+W.fr.cz, foot=grade(px,pz);
    fill(px,pz,foot-.21,.235,.235,10.62,rust,M.WOOD);
    fill(px,pz,foot+9.97,3.25,.125,.11,rust,M.WOOD);
    for(const dir of [-1,1]) {
      beam([px,foot+9.25,pz],[px+dir*.98,foot+9.98,pz],.052,steel);
      fill(px+dir*1.44,pz,foot+10.07,.086,.086,.24,zinc);
    }
    return [px,foot+10.3,pz];
  });
  for (const u of [-1.44,0,1.44]) for(let i=1;i<poles.length;i++){
    const point=t=>poles[i-1].map((n,k)=>n+(poles[i][k]-n)*t+
      (k===0?u:k===1?(u?0:.14)-4.2*t*(1-t):0));
    for(let j=0;j<10;j++)beam(point(j/10),point((j+1)/10),.026,black);
  }
  return 13;
}

function foodOffice({W,P,M,detail,paint,base,fill,wall,grade,steel,zinc,black,tin,ivory}) {
  const wallTin=paint('#454947'), band=paint('#ded0a0');
  const y=grade(1023.73,3249)+.084;
  function block(x,z,w,d,h,c){
    fill(x,z,base,w,d,y+h-base,c,M.METAL);
    fill(x,z,y+h,w+.29,d+.26,.123,steel,M.MEMBRANE);
  }
  // The shop wing beside the office is olive-buff brick under a slate metal edge (1848, 5803),
  // with the taller steel buildings behind it: white, then tan, then the grey dock.
  const brick=paint('#a89165'), slate=paint('#3a434c'), buff=paint('#c9ab74');
  if(detail){
    block(1050.46,3250.7,38.8,22.1,4.74,tin); block(1053.96,3266.2,31.8,8.95,4.74,tin);
    fill(1034.4,3269,base,6.8,14.6,y+3.75-base,brick,M.BRICK); fill(1034.4,3269,y+3.62,7,14.8,.3,slate);
  }else{
    block(1050.46,3255.11,38.8,30.93,4.74,tin); fill(1034,3269,base,6.1,14.6,y+3.75-base,brick,M.BRICK);
  }
  block(1062.8,3278.98,25.53,16.68,5.99,paint('#b4b7b8'));
  fill(1062.8,3278.98,y+4.82,25.62,16.77,1.17,buff,M.METAL);
  block(1072.64,3250.5,8.3,20.45,4.64,tin);
  block(1074.08,3235.32,12.74,10.18,4.7,tin);
  block(1027.48,3249.06,7.49,25.23,3.46,wallTin);
  fill(1027.47,3249.06,y+3.07,8.47,26.19,.21,band);
  fill(1027.47,3249.06,y+3.29,8.52,26.23,.13,black);
  if(!detail)return .65;
  const f=wall(1023.735,3249.06,-1,0,y);
  for(const u of [-8.57,-4.75,-1.61,7.16,10.93]) {
    f.window(u,.16,.66,2.29,ivory);
    f.box(u,.59,.61,.045,ivory,.064,.127);
  }
  f.window(2.71,.047,2.16,2.6,ivory);
  f.box(2.54,.043,.065,2.6,ivory,.061,.13);
  f.box(2.71,2.26,2.11,.066,ivory,.061,.13);
  f.box(2.85,1.07,.076,.31,steel,.14,.135);
  f.label(10.89,2.44,1.02,.62,["Mr. G's"],'#454744','#dbdcc5',.147);
  // Three boards on the brick: meat, the red Mr. G's plate, and food service (1848).
  const shop=wall(1031,3269,-1,0,y);
  shop.box(-4.83,2.2,4.2,.6,black,.05); shop.box(-1.08,1.95,2.56,1.2,black,.05); shop.box(3.32,2.2,5.5,.62,black,.05);
  shop.label(-4.83,2.25,4.1,.5,['Custom Meat Solutions'],'#64913d','#dfe7e8',.06);
  shop.label(-1.08,2.0,2.46,1.1,["Mr. G's"],'#f6efe2','#b3322d',.07);
  shop.label(3.32,2.25,5.4,.52,['Foodservice & Retail'],'#64913d','#dfe7e8',.06);
  // Five tall bushes in a low stone-edged bed along the brick (5803).
  const leaf=[[0,.62,.42],[.42,1,.9],[.8,.78,1.2]], green=paint('#4c6c34');
  for(const [z,r,h] of [[3262.8,1.15,2.1],[3265.1,1.25,2.2],[3267.9,1.2,2.15],[3270.3,1.2,2.2],[3273,1.15,2.05]]){
    const x=1029.55,g=grade(x,z)-.04,n=9;
    const at=([k,w],i)=>{const a=(i+k*3)*2*Math.PI/n,q=r*w*(.93+.09*Math.sin(3*a+z));return P(x+q*Math.cos(a),g+h*(k+.05*Math.cos(5*a+z)),z-q*Math.sin(a));};
    for(let j=0;j<leaf.length;j++)for(let i=0;i<n;i++){
      const c=green.map(v=>v*leaf[j][2]);
      if(j<leaf.length-1)W.face([at(leaf[j],i),at(leaf[j],i+1),at(leaf[j+1],i+1),at(leaf[j+1],i)],c,M.LEAF);
      else W.face([at(leaf[j],i),at(leaf[j],i+1),P(x,g+h,z)],c,M.LEAF);
    }
  }
  for(let i=0;i<13;i++)fill(1028.1,3262.3+i,grade(1028.1,3262.3+i)-.2,.28,1.02,.42,paint('#a39683'),M.STONE);
  // Timber lean-to under brown shingles at the south end of the brick, and the board fence past it.
  const board=[paint('#7d6a57'),paint('#8a7763'),paint('#746251')], hut=grade(1031,3278.5);
  for(let i=0;i<9;i++)fill(1031.05,3276.45+i*.265,hut-.15,.05,.25,1.95,board[i%3],M.WOOD);
  for(const z of [3278.68,3279.85,3281.0])fill(1031.1,z,hut-.15,.13,.13,1.95,board[2],M.WOOD);
  for(const z of [3278.68,3281])fill(1033.3,z,hut-.15,.13,.13,2.75,board[2],M.WOOD);
  W.face([P(1030.75,hut+1.82,3281.15),P(1033.6,hut+2.72,3281.15),P(1033.6,hut+2.72,3276.35),P(1030.75,hut+1.82,3276.35)],paint('#9a7658'),M.SHINGLE);
  W.face([P(1030.75,hut+1.76,3276.35),P(1033.6,hut+2.66,3276.35),P(1033.6,hut+2.66,3281.15),P(1030.75,hut+1.76,3281.15)],board[2],M.WOOD);
  fill(1030.74,3278.75,hut+1.7,.03,4.8,.15,ivory);
  for(let i=0;i<33;i++){const z=3279.95+i*.168;fill(1031.05,z,grade(1031.05,z)-.08,.03,.15,1.78+.05*(i%3),board[i%3],M.WOOD);}
  for(const h of [.45,1.3])fill(1031.1,3282.7,grade(1031.1,3282.7)+h,.05,5.5,.09,board[2],M.WOOD);
  const side=wall(1027.48,3261.675,0,1,y);
  side.window(1.33,.97,2.69,1.21,zinc);
  side.box(1.33,1.551,2.63,.047,zinc,.074,.123);
  for(const u of [-11.97,11.95])f.box(u,-.21,.108,3.31,black,.095);
  for(const z of [3234,3235.9])fill(1022.27,z,grade(1022.27,z),.145,.145,.85,paint('#c49a43'));
  return 5;
}

function trailer({W,b,M,detail,fill,wall,grade,paint,steel,zinc,black,white,cx,cz,P}) {
  const y=grade(cx,cz)+.088, red=paint('#b94332');
  const body=b.industrialSite.colour ? paint(b.industrialSite.colour) : white;
  // The three street-facing trailers on Edgerton are standing open.
  // Keep the sill and collision footprint continuous below the cargo box.
  const open=b.industrialSite.open;
  if (open && detail) {
    const lining=paint(b.industrialSite.colour?'#785335':'#474441');
    fill(cx+7.8,cz,y+1.11,.08,2.54,2.83,body,M.METAL);
    fill(cx+7.74,cz,y+1.2,.05,2.37,2.67,black);
    fill(cx,cz,y+1.17,15.65,2.4,.07,paint('#594335'),M.WOOD);
    fill(cx,cz,y+3.82,15.65,2.4,.06,lining);
    for(const side of [-1,1]){
      fill(cx,cz+side*1.228,y+1.11,15.68,.084,2.83,body,M.METAL);
      fill(cx,cz+side*1.18,y+1.2,15.62,.02,2.65,lining);
      for(let i=0;i<9;i++)fill(cx-7.65+1.71*i,cz+side*1.161,y+1.23,.055,.032,2.62,steel);
    }
    for(let i=0;i<9;i++)fill(cx-7.65+1.71*i,cz,y+3.76,.055,2.37,.069,steel);
  } else fill(cx,cz,y+1.11,15.68,2.54,2.83,body,M.METAL);
  fill(cx,cz,y+.78,15.2,1.96,.35,steel);
  for(const sign of [-1,1]){
    const leg=grade(cx+4.09,cz+sign*.78)-.12;
    fill(cx+4.09,cz+sign*.78,leg,.16,.16,Math.max(.08,y+.93-leg),steel);
    const z=cz+sign*1.06;
    for(const x of [cx-5.19,cx-6.35]) {
      const center=grade(x,z)+.502;
      const count=detail?16:6;
      const ring=(i,r,t)=>P(x+Math.cos(i*2*Math.PI/count)*r,center+Math.sin(i*2*Math.PI/count)*r,z+sign*t);
      for(let i=0;i<count;i++){
        const face=(r,q,t,s,c)=>W.face([ring(i,r,t),ring(i+1,r,t),ring(i+1,q,s),ring(i,q,s)],c,M.PLAIN);
        face(.51,.51,-.16,.16,black);
        face(.51,.264,.16,.16,black);
        face(.264,0,.16,.16,zinc);
      }
    }
    if(detail)for(let j=0;j<18;j++)fill(cx-7.29+j*.853,cz+sign*1.278,y+1.16,.82,.017,.065,j%2?red:white);
  }
  if(!detail)return .25;
  for(const at of [1.095,3.89])fill(cx,cz,y+at,15.77,2.61,.1,zinc);
  const end=wall(cx-7.84,cz,-1,0,y);
  for(const u of [-.615,.615]){
    if(open) end.box(2*u,1.19,.09,2.74,zinc,.09);
    else {
      end.box(u,1.28,1.22,2.53,zinc);
      end.box(u,1.32,1.14,2.45,white,.03,.062);
      for(const x of [-.32,.32])end.box(u+x,1.23,.041,2.64,steel,.046,.1);
    }
    end.box(u,1.03,.46,.12,red,.081);
    end.box(u,.45,.105,.65,steel,.1);
  }
  end.box(0,.435,2.13,.108,steel,.17);
  return .3;
}
