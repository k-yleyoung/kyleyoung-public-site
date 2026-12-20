// Country Club Drive, Arcadia to the west side of the course. References
// are filenames in Chillicothe Street References. MSDIS 2023 resolves yard
// positions. Trim widths, colours and shaded details are estimates.
import {frame,group} from './north-washington-fronts.js';
import {frontage} from './neighborhood-photo-fits.js';
import {hasChillicotheCivicMap} from './civic-geometry.js';

const {sash,cream}=frontage;
const white='#e4e0d4',oak='#412c23',iron='#3c3732';
const yard=at=>group({at,near:true});
const edge=(b,i,j)=>frame(b.poly[i],b.poly[j]);

// A short diagonal in the wall plane, with a constant width on the slope.
function brace(g,f,u,v,x,y,w,d,c){
  const r=.5*w/Math.hypot(x-u,y-v),s=(y-v)*r,t=(u-x)*r;
  g.face([f.p(u-s,v-t,d),f.p(x-s,y-t,d),f.p(x+s,y+t,d),f.p(u+s,v+t,d)],c,'WOOD',f.n);
}

function oval([x,z],a,b,angle,count){
  return Array.from({length:count},(_,i)=>{
    const u=a*Math.cos(i*2*Math.PI/count),v=b*Math.sin(i*2*Math.PI/count);
    return [x+Math.cos(angle)*u-Math.sin(angle)*v,z+Math.sin(angle)*u+Math.cos(angle)*v];
  });
}

// Sloped, irregular fieldstones. Their bases sink into the local grade,
// independent of the house floor above the long front lawn.
function stone(g,x,z,w,h,colour){
  const base=oval([x,z],w*.6,w*.41,.46,7),cap=oval([x-.05,z+.07],w*.41,w*.27,.39,7);
  const top=cap.map(([a,b],i)=>[a,h*(1+.084*Math.cos(i*2)),b]);
  for(let i=0;i<base.length;i++){
    const j=(i+1)%base.length;
    g.face([[base[i][0],-.18,base[i][1]],top[i],top[j],[base[j][0],-.18,base[j][1]]],
      i%3?colour:'#89735c','STONE');
    g.face([top[j],top[i],[x,h*1.13,z]],'#a79178','STONE');
  }
}

// 3250. The three sections share a dark oak band. A projecting skirt
// of shingles turns the corner between the two carriage doors and porch.
function tudor(b,g){
  const side=edge(b,5,4),front=edge(b,6,5),gable=edge(b,0,7);
  for(const centre of [3.19,6.17]){
    for(const u of [centre-1.29,centre,centre+1.29])g.quad(side,u-.055,-.35,.11,2.19,.129,oak,'WOOD');
    g.quad(side,centre-1.28,.92,2.56,.108,.137,oak,'WOOD');
  }
  g.box(side,.05,1.81,8.76,.18,.186,.163,oak,'WOOD');
  // Four planes meet above the corner. Keep the two adjacent rake
  // boards joined so the return does not expose an open triangle.
  const a=[-211.31,2.09,-480.99],c=[-200.98,2.09,-480.84],
    d=[-210.09,3.15,-482.86],e=[-202.66,3.15,-482.71],
    k=[-211.04,2.09,-486.39],m=[-209.95,3.15,-486.04];
  const hip='#6b5346';
  g.face([a,c,e,d],hip,'SHINGLE',[0,1,0]);
  g.face([a,d,m,k],hip,'SHINGLE',[0,1,0]);
  g.face([a,c,e,d],oak,'WOOD',[0,-1,0]);
  g.face([a,d,m,k],oak,'WOOD',[0,-1,0]);
  for(const [p,q] of [[a,c],[k,a]]){
    const f=frame([p[0],p[2]],[q[0],q[2]]);
    g.box(f,0,1.97,f.L,.13,.042,.14,oak,'WOOD',{bottom:true,back:true});
  }
  // Warm, mottled masonry on the lower projection. The joints align
  // on the two sides of the central timber.
  for(const u of [6.83,9.24]) {
    g.quad(front,u,-.43,2.19,2.76,.084,'#a88969','BRICK');
    for(let j=0;j<19;j++){
      const x=(j*7%11)*.143;
      g.quad(front,u+x,-.29+j*.129,.552,.091,.096,j%3?'#c0a27b':'#78604b','STONE');
    }
  }
  for(const u of [6.72,9.04,11.43])g.box(front,u,-.41,.175,2.64,.143,.14,oak,'WOOD');
  // Timbered upper wall faces the approaching player from the west.
  for(const u of [.26,2.52,4.12,6.11,7.86,9.35,11.39])
    g.quad(front,u,2.45,.105,1.31,.112,oak,'WOOD');
  brace(g,front,2.52,2.48,3.76,3.71,.11,.115,oak);
  brace(g,front,6.18,3.71,7.42,2.5,.11,.115,oak);
  g.quad(gable,9.02,2.4,7.24,.137,.114,oak,'WOOD');
  for(const [u,sign] of [[11.23,-1],[14.18,1]]){
    brace(g,gable,u,2.48,u+sign*1.11,4.31,.118,.112,oak);
    brace(g,gable,u+sign*.83,3.83,u+sign*1.71,2.56,.103,.115,oak);
  }
  // The small rock island lies northwest of the drive on the leaf-off
  // aerial. It is well clear of the crosswalk and the upstairs entry.
  const at=[-223.66,-478.54],rock=yard(at);
  stone(rock,-223.99,-478.13,1.41,.59,'#94816c');
  stone(rock,-224.75,-478.41,.83,.33,'#806e5b');
  stone(rock,-222.78,-478.11,.57,.25,'#796450');
  const pad=oval(at,2.1,1.56,.55,22);
  return {groups:[rock.data()],
    planting:[...b.fit.planting,{kind:'shrub',u:.939,w:1.28,h:.62,out:12.42,colour:'#656936'}],
    pads:[
    {poly:pad,material:'gravel',colour:'#baa17e',lift:.047},
    {poly:oval(at,2.2,1.66,.55,22),holes:[pad],material:'park-chips',colour:'#45392a',lift:.056}],
    props:[{type:'park-drive-goal',x:-210.15,z:-475.09,heading:Math.PI/2}],
    trees:[[-221.78,-473.52,[-221.78,-473.52,2.49,1.18,1.39,1.1,37,.64,'#765a4b']]]};
}

// 3252–53. The gray garage doors are recessed behind brick piers and
// a continuous pale lintel. The maple shades the recessed stair landing.
function splitLevel(b,g){
  const front=edge(b,0,1);
  const post='#9f6e54';
  const features=b.fit.features.map(f=>f.kind==='garage-door'?{...f,colour:'#96938d',w:2.75}:
    f.kind==='window'&&f.face==='front'&&!f.storey?{...f,style:'picture',frame:'#ede7d3'}:f);
  for(const u of [11.64,15.97,20.26]){
    g.box(front,u,-1.23,.85,2.71,.185,.194,post,'BRICK');
    g.box(front,u-.025,1.42,.9,.112,.214,.25,'#b0957d','STONE');
  }
  g.box(front,11.33,1.53,10.22,.171,.278,.31,white,'SIDING',{bottom:true});
  for(const [u,w] of [[1.46,2.64],[5.67,2.39]]){
    g.box(front,u,.775,w,.103,.162,.16,'#c3bbab','STONE');
    // Partly drawn pale blinds. Leave the lower strip open to the glass.
    g.quad(front,u+.11,1.21,w-.22,.83,.103,'#b9b6a4');
    for(let j=0;j<6;j++)g.quad(front,u+.11,1.23+j*.127,w-.22,.024,.106,'#9b998c');
  }
  for(let i=0;i<3;i++)g.box(front,8.76,-.53,2.44,.56-i*.081,1.18+i*.307,.53,'#b2a594','CONCRETE');
  g.box(front,8.54,2.27,2.89,.097,.97,1.02,'#a79f90','WOOD',{bottom:true});
  g.quad(front,8.49,2.29,3.04,.145,.98,white,'METAL');
  return {features,profiles:[[-253.22,-433.77,4.33,1.91,2.14,1.79,42,1.32,'#864936']],trees:[
    // The dark plant between the two picture windows is a low shrub,
    // not another tall tree out on the grass.
    [-250.29,-429.07,[-253.92,-430.31,1.98,.95,.91,.93,24,.56,'#587235']]],
    planting:b.fit.planting.map(f=>f.u===.571?{...f,shape:'clipped',h:.88,w:1.61}:f)};
}

// 3254, 3255 and 3257. One broad split trunk casts a shadow over
// the flag. A cedar privacy fence steps down the north side of the yard.
function flagHouse(b,g){
  const f=edge(b,1,2);
  g.box(f,7.62,-.26,1.74,.25,1.72,.78,'#aa9988','CONCRETE');
  g.box(f,7.68,-.28,1.62,.156,2.06,.39,'#b29e8a','CONCRETE');
  for(const u of [8.36,8.65,8.95])g.quad(f,u,.91,.026,1.02,.113,cream,'WOOD');
  for(const h of [1.22,1.56])g.quad(f,8.17,h,.851,.032,.114,cream,'WOOD');
  const path=[[-263.51,-388.12],[-263.55,-389.49],[-266.11,-389.41],[-268.67,-389.32]];
  const groups=path.slice(1).map((p,i)=>{
    const r=frame(path[i],p),panel=yard(path[i]);
    panel.box(r,0,-.18,r.L,1.93,.05,.1,'#985d42','WOOD',{back:true});
    panel.box(r,0,1.74,r.L,.067,.089,.178,'#b0815d','WOOD',{back:true});
    panel.post(...path[i],.166,-.18,1.855,'#865235','WOOD');
    for(let u=.18;u<r.L-.04;u+=.179)panel.quad(r,u,.014,.016,1.724,.052,'#693f30','WOOD');
    return panel.data();
  });
  return {groups,exclude:[[-252.5,-387.5,13.69522,5,0]],
    trees:[[-252.54,-382.13,[-252.54,-382.13,3.12,1.49,1.61,1.43,39,.86,'#653733']]]};
}

// 3259. Separate the front step from the narrow paved link to the garage.
// A dark bird plaque sits below the eave, with open wings over the door.
function grayRanch(b,g){
  const f=edge(b,1,2);
  g.box(f,13.91,-.239,2.1,.279,1.63,1.67,'#bcb3a4','CONCRETE');
  g.box(f,13.75,-.32,2.43,.266,2.08,.52,'#ac9e8c','CONCRETE');
  for(const u of [14.39,15.51])g.box(f,u,0,.068,2.13,.118,.135,white,'WOOD');
  g.quad(f,14.48,.27,1.02,1.7,.128,'#36413f','METAL');
  g.quad(f,14.55,.37,.855,1.52,.136,[0,0,.13],'GLASS');
  g.box(f,15.334,.962,.035,.18,.199,.063,iron,'METAL');
  const centre=4.49;
  for(const s of [-1,1])for(let j=0;j<3;j++){
    const w=.476-.097*j,v=2.382-.037*j;
    g.face([f.p(centre,2.16,.125),f.p(centre+s*w,v,.125),f.p(centre+s*w*.56,v+.019,.125)],
      '#363330','METAL',f.n);
  }
  for(const [u,w] of [[9.26,4.84],[17.26,5.94]]){
    for(let i=0;i<Math.floor(w/.395);i++)g.quad(f,u+i*.395,-.17,.384,.172,1.64,'#995e48','BRICK');
  }
  const features=b.fit.features.map(x=>x.kind==='porch'?{...x,roof:'none',postWidth:.082}:
    x.kind==='window'&&x.face==='front'?{...x,frame:cream}:x);
  return {features,
    planting:b.fit.planting.map(p=>p.kind==='shrub'&&p.u>.72?{...p,w:p.w*.78,h:p.h*.82}:p),
    pads:[{poly:[[-252.97,-350.04],[-252.75,-350.06],[-252.68,-341.97],[-252.09,-340.64],
      [-253.06,-340.64],[-253.59,-341.77],[-253.67,-347.81],[-252.98,-347.97]],
      material:'concrete',colour:'#bdb1a1',driveable:true}],
    exclude:[[Math.fround(-246.56),Math.fround(-346.18),3.95,1.62,0]],
    newTrees:[[-246.74,-346.14,5.74,1.95,1.82,1.96,64,1.29,'#557633']]};
}

// 3261 and 3266 show the panel caps and the two shuttered windows
// under the west eave between the basketball hoop and the south corner.
function cornerDuplex(b,g){
  const f=edge(b,0,3);
  const extra=[sash(.749,1.19,'#473b36',.85,1.11,'left'),sash(.886,1.23,'#473b36',.85,1.11,'left')];
  for(const u of [13.63,16.13])g.box(f,u-.728,.773,1.47,.091,.176,.211,'#b6a589','STONE');
  const groups=[];
  for(const fence of b.fit.features.filter(v=>v.kind==='board-fence')){
    const [a,c]=fence.path,n=Math.ceil(Math.hypot(a[0]-c[0],a[1]-c[1])/2.43);
    for(let i=0;i<n;i++){
      const x=a[0]+i*(c[0]-a[0])/n,z=a[1]+i*(c[1]-a[1])/n;
      if(x < -228.1 || z < -306.9)continue; // Near-wall gate posts only.
      const cap=yard([x,z]);
      cap.post(x,z,.161,1.73,1.916,'#d3cfc2','WOOD');
      cap.post(x,z,.218,1.916,1.968,white,'WOOD');
      groups.push(cap.data());
    }
  }
  return {groups,extra,props:[{type:'light',x:-230.51,z:-276.13,heading:-1.57}],
    trees:[[-230.28,-303.12,[-230.28,-303.12,7.42,3.22,3.63,3.12,19,1.21,'#63474a']]]};
}

// 3260, 3263 and 3265. Keep the existing white rail. Continue it to
// the other side of the step, adding the dark screen and low blue pots.
function diagonal(b,g){
  const f=edge(b,3,2);
  for(const u of [16.23,17.85])g.box(f,u,.01,.074,.818,1.446,.086,white,'WOOD',{back:true});
  for(let j=1;j<10;j++)g.quad(f,16.27+j*.159,.095,.038,.641,1.44,white,'WOOD');
  g.box(f,16.18,.737,1.81,.075,1.47,.13,white,'WOOD');
  g.box(f,16.23,.051,1.67,.062,1.464,.097,white,'WOOD');
  g.quad(f,15.03,.81,.889,.061,.116,'#702f34','WOOD');
  for(const [u,h,c] of [[20.87,.281,'#2b5368'],[22.23,.352,'#335575']]){
    g.box(f,u,-.25,.37,.25+h,1.25,.37,c,'PLAIN');
    g.box(f,u-.035,h-.069,.44,.066,1.285,.44,c,'PLAIN');
    g.box(f,u+.038,h,.282,.237,1.19,.266,'#557b3b','PLAIN');
  }
  return {features:b.fit.features.map(v=>v.kind==='window'&&v.style==='picture-group'?
    {...v,panes:[5,1],frame:white}:v)};
}

const sites=new Map([
  [214,[[-216.9,-509.9],[3250],tudor]],
  [235,[[-254.9,-425.4],[3252,3253],splitLevel]],
  [250,[[-266.2,-363],[3254,3255,3257],flagHouse]],
  [257,[[-266.2,-334],[3259,3257,3262],grayRanch]],
  [271,[[-223.9,-303.5],[3261,3266],cornerDuplex,'apartments']],
  [274,[[-273,-284],[3260,3263,3265],diagonal,'hospital']],
]);

export function fitClubGardens(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const trees=[],props=[],pads=[],exclude=[],newTrees=[],profiles=[];
  course.buildings=course.buildings.map(b=>{
    const site=sites.get(b.id);
    if(!site||!b.fit?.features?.length||b.fit.clubGardenViews||!b.roofParts?.length||!b.door)return b;
    const [[x,z],views,draw,kind='house']=site;
    if(b.kind!==kind||b.poly?.[0]?.[0]!==x||b.poly[0][1]!==z||!b.fit.streetReference)return b;
    const g=group({near:true}),detail=draw(b,g)??{};
    const tag=row=>({...row,source:'club-gardens',views});
    props.push(...(detail.props??[]).map(tag));
    pads.push(...(detail.pads??[]).map(tag));
    trees.push(...(detail.trees??[]));
    newTrees.push(...(detail.newTrees??[]));
    profiles.push(...(detail.profiles??[]));
    exclude.push(...(detail.exclude??[]));
    return {...b,fit:{...b.fit,clubGardenViews:views,
      streetDetails:[...(b.fit.streetDetails??[]),g.data(),...(detail.groups??[])],
      features:[...(detail.features??b.fit.features),...(detail.extra??[])],
      planting:detail.planting??b.fit.planting}};
  });
  if(props.length)course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props];
  if(pads.length)course.features={...course.features,
    surveyedPavement:[...(course.features?.surveyedPavement??[]),...pads]};
  if(exclude.length)course.photoTreeExclusions=[...(course.photoTreeExclusions??[]),...exclude];
  // Replace existing survey slots in place in the sequence. Foliage seeds
  // for all the other streets depend on the order of the crown records.
  if(trees.length||newTrees.length||profiles.length){
    const crown=t=>trees.find(([x,z])=>x===t[0]&&z===t[1])?.[2];
    const slots=(course.photoTrees??[]).map(t=>{
      const next=crown(t);
      return next?[...next.slice(0,4),t[4]]:t;
    });
    course.photoTrees=[...slots,...newTrees.map(t=>[...t.slice(0,4),0])];
    course.treeCrownProfiles=[...(course.treeCrownProfiles??[]).map(t=>crown(t)??t),...newTrees,...profiles];
  }
}
