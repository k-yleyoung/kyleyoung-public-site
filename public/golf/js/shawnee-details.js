// Shawnee Drive. Street References 3436–3466 and the 2023 Missouri
// ortho. Walk junctions are tied to the existing measured entrances.
// The upper court is the one with the two flights and the long ramp.
import {hasChillicotheCivicMap} from './civic-geometry.js';
import {frontage} from './neighborhood-photo-fits.js';

const {bush,bed,lamp,cladding}=frontage;
const walk=(...path)=>({material:'concrete',path,widths:path.map(()=>1.21)});
const chair=(x,z,elevation,heading=1.57)=>({kind:'deck-chair',width:.58,height:.85,c:[x,z],elevation,heading,colour:'#67473b'});
const planter=(u,colour)=>bed(u,.65,.56,3,colour,1.67);
const yards=new Map([
  [46,[-247.9,-1010.9,[3436,3438,3443]]],
  [60,[-252.6,-974.3,[3442,3443,3447]]],
  [70,[-257.7,-965.3,[3447,3449]]],
  [79,[-257.3,-937.2,[3448,3453,3455]]],
  [91,[-257.8,-915.6,[3454,3459]]],
  [99,[-246.5,-888.3,[3458,3464]]],
  [47,[-215.2,-1008.2,[3437,3439,3441]]],
  [55,[-195.5,-1010.1,[3440,3441]]],
  [64,[-215.1,-977.1,[3440,3444,3446]]],
  [74,[-214.5,-953.9,[3445,3451]]],
  [80,[-197.2,-917.6,[3451,3452]]],
  [90,[-200,-910.7,[3452,3456]]],
  [96,[-199.8,-887.8,[3462,3463]]],
  [103,[-193.2,-863.2,[3461,3463,3466]]],
  [118,[-199.2,-840,[3460,3461,3465,3466]]],
]);

// The middle pier is narrow, the end columns are by the lawn and
// each door opens onto an apron rather than behind a porch post.
function duplex(b){
  const features=b.fit.features.map(f=>{
    if(f.kind==='garage-door')return {...f,u:f.u<.5 ? .406:.594,w:2.95,panels:[1,5],colour:'#75594a'};
    if(f.kind==='porch'){
      const left=f.u0<.5;
      return {...f,u0:left?(b.id===91 ? .15:.11):.697,u1:left ? .303:(b.id===91 ? .85:.89),columns:1,postAt:left ? .053:.947,postWidth:.134,
        postTrim:false,stepSide:left?'right':'left',depth:1.51,concreteColour:'#beb7ab'};
    }
    if(f.kind==='window'&&f.face!=='front')
      return {...f,y:.22,h:1.81,w:4.23,frame:'#473f39',casingColour:'#a29788',panes:[4,2]};
    if(f.kind==='window')return {...f,panes:[2,3],frame:'#514838',y:.88,h:1.04};
    return f;
  });
  const planting=[...b.fit.planting];
  if(b.id===60){
    features.push(chair(-245.5,-976.75,237.77),chair(-245.44,-989.25,237.77));
    planting.push(planter(.496,'#c65142'),planter(.285,'#ae543c'),planter(.76,'#da905e'));
  }
  const wall={60:[-245.9,-994.4],70:[-245.6,-966],79:[-245.8,-940.1]}[b.id];
  if(wall){
    const [x,z]=wall;
    features.push({kind:'site-wall',nearOnly:true,material:'concrete',height:.41,colour:'#b7afa0',
      poly:[[x,z],[x-6.8,z],[x-6.8,z-.21],[x,z-.21]]});
  }
  const [x,z]=b.driveway.path.at(-1);
  return {features,planting,walks:[-1,1].map(s=>walk([x+.79,z+3.91*s],[x+.78,z+5.62*s]))};
}

// Fill out the orthogonal walks and mitred corners in the three greens.
// Keep the narrow paths across lawns separate from the vehicle court.
const paths=new Map([
  [47,[walk([-206.96,-1007.66],[-206.98,-992],[-206.93,-977.58]),
       walk([-209.79,-1002.56],[-206.99,-1002.56]),walk([-209.79,-981.51],[-206.97,-981.51])]],
  [55,[walk([-196.31,-1004.78],[-201.84,-998.8],[-201.8,-991.85]),
       walk([-201.8,-988.24],[-201.8,-985.1],[-196.04,-979.67])]],
  [74,[walk([-206.94,-941.37],[-207.07,-935.58]),walk([-209.1,-936.82],[-206.96,-936.82])]],
  [80,[walk([-207.08,-926.65],[-207.11,-916.87],[-207.15,-911.49]),walk([-209,-916.83],[-207.11,-916.83]),
       walk([-194.76,-938.56],[-201.4,-934.24],[-201.45,-926.69],[-201.38,-919.87],[-194.39,-913.61]),
       walk([-201.42,-921.6],[-197.57,-921.54]),
       walk([-219.38,-923.97],[-218.25,-924],[-218.25,-933.66],[-218.25,-935.45])]],
  [96,[walk([-206.88,-875.73],[-206.94,-866.7],[-206.94,-850.13],[-206.85,-840.57]),
       walk([-208.31,-850.16],[-206.93,-850.16])]],
  [103,[walk([-201.05,-866.7],[-201.06,-871.49],[-193.83,-874.69]),
        walk([-201.38,-860.97],[-201.34,-851.35],[-196.83,-850.58])]],
]);

function courtHouse(b){
  const features=b.fit.features.map(f=>{
    if(f.kind==='door')return {...f,glass:false,glazedPanel:{sill:.89,tint:.27},colour:'#deded6'};
    if(f.kind==='window')return {...f,panes:[1,2],frame:'#d0cec2',casingWidth:.048};
    if(f.kind==='porch')return {...f,columns:1,postAt:f.u0<.5 ? .046:.954,depth:1.63,postWidth:.11,postTrim:false};
    return f;
  });
  if([47,64,74,90,96,118].includes(b.id)){
    features.push(cladding(.015,.115,'siding','#d1d3cb',2.37),cladding(.887,.986,'siding','#d1d3cb',2.37));
    if([64,90,96].includes(b.id))features.push({kind:'yard-bin',c:({64:[-218.5,-978.12],90:[-217.95,-909.04],96:[-217.91,-873.51]})[b.id]});
    if(b.id===74||b.id===90){
      const z=b.id===74?-936.83:-916.83;
      features.push({kind:'site-stairs',landing:[-218.56,z],foot:[-214.24,z],width:1.29,handrail:'#302c29'});
    }
  }else{
    for(const f of b.fit.features.filter(f=>f.kind==='door')){
      features.push(lamp(f.u-.027));
    }
    if(b.id===55)features.push(chair(-199.58,-994.42,236.30,-1.57),chair(-199.54,-993.62,236.30,-1.57));
    if(b.id===103)features.push(chair(-197.19,-856.16,230.49,-1.57),chair(-197.17,-855.36,230.49,-1.57));
  }
  return {features,walks:paths.get(b.id)};
}

const courts=[
  {id:55,x:-219.84,z:-992.28,head:-1004.78,bay:3.125,signs:[-1003.44,-1000.15],views:[3437,3441]},
  {id:80,x:-219,z:-926.22,head:-938.42,bay:3.05,signs:[-934.42],views:[3445,3451,3452]},
  {id:103,x:-217.68,z:-860.12,head:-873.12,bay:3.25,signs:[-857.08,-853.32,-849.5],views:[3461,3463,3466]},
];

export function fitShawneeDetails(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const applied=new Set();
  course.buildings=course.buildings.map(b=>{
    const lot=yards.get(b.id);
    if(!lot||b.kind!=='house'||b.fit?.shawneeViews||!b.fit?.features?.length||
      b.fit.streetReference?.street!=='Shawnee Drive'||b.poly?.[0]?.[0]!==lot[0]||b.poly[0][1]!==lot[1])return b;
    let next;
    if(b.id===46){
      next={features:[...b.fit.features,lamp(.68),{kind:'yard-shrub',c:[-247.16,-1025.6],width:1.22,height:.81,colour:'#596c41'}],
        planting:[bush(.386,.87,.59,'#677d37'),bed(.229,2.14,.72,4,'#be8a68')]};
    }else if(b.id===99){
      next={features:[...b.fit.features],walks:[walk([-246.03,-878.71],[-251.34,-878.16],[-254.7,-874.08]),
        walk([-246.08,-863.31],[-251.48,-864.21],[-254.61,-866.56]),walk([-251.44,-864.19],[-251.32,-878.17])]};
    }else if([60,70,79,91].includes(b.id)){
      if(!b.driveway?.path?.length)return b;
      next=duplex(b);
    }else next=courtHouse(b);
    applied.add(b.id);
    return {...b,fit:{...b.fit,features:next.features,planting:next.planting??b.fit.planting,shawneeViews:lot[2]},
      ...(next.walks?{entryWalks:[...(b.entryWalks??[]),...next.walks]}:{})};
  });
  if(!applied.size)return;
  const props=courts.filter(c=>applied.has(c.id)).map(c=>({...c,type:'shawnee-court',source:'shawnee-details'}));
  if(applied.has(70))props.push({type:'dale-service',x:-235.45,z:-947.64,heading:1.57,views:[3447],source:'shawnee-details'});
  if(applied.has(64))props.push({type:'dale-service',x:-225.7,z:-965.77,heading:-1.57,views:[3444],source:'shawnee-details'});
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props];
}

// Parking stripes, kerbs, wheelchair plates and handrails use one
// terrain-following street batch per court. Keep the walk mouths clear.
export function buildShawneeCourt(buf,world,it,M){
  const ink=[.036,.032,.03],blue=[.016,.096,.398],ribbon=[.71,.541,.126],grey=[.23,.24,.25],white=[.86,.85,.81];
  const point=(x,z,h)=>[x,world.heightAt(x,z)+h,z];
  const quad=(a,b,c,d,col)=>buf.face([a,b,c,d],col,M.PLAIN);
  function bar(x,z,a,b,h,w,d,col){
    const r=w/2/Math.hypot(a-x,b-z),dx=(b-z)*r,dz=(x-a)*r;
    const ring=[[x+dx,z+dz],[a+dx,b+dz],[a-dx,b-dz],[x-dx,z-dz]];
    const top=ring.map(([u,v])=>point(u,v,h));
    quad(...top.slice().reverse(),col);
    if(!d)return;
    const base=ring.map(([u,v])=>point(u,v,h-d));
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      quad(base[i],base[j],top[j],top[i],col);
    }
  }
  const {x,head,bay,signs}=it;
  for(let i=0;i<=8;i++){
    const z=head+bay*i;
    const tint=signs.some(v=>Math.abs(v-z)<bay)?blue:ribbon;
    for(let k=0;k<6;k++)bar(x-.35-k,z,x-1.35-k,z,.068,.077,0,tint);
    if(i===8||it.id===80)continue;
    const mid=z+bay/2;
    if(it.id===55&&(Math.abs(mid+1002.55)<2.1||Math.abs(mid+991.77)<1.85||Math.abs(mid+981.5)<1.7)||it.id===103&&(Math.abs(mid+850)<1.9||Math.abs(mid+866.85)<1.8))continue;
    bar(x-.63,mid-.83,x-.63,mid+.83,.174,.157,.15,[.54,.51,.45]);
  }
  for(const z of signs){
    const a=x+(it.id===80?1.94:.42), y=world.heightAt(a,z)+1.72;
    bar(a-.023,z,a+.023,z,2.02,.049,2.02,grey);
    const p=(u,v,offset=0)=>[a-.032-offset,y+v,z+u];
    function line(u,v,r,s,w,c,o){
      const k=w/2/Math.hypot(r-u,s-v),i=(s-v)*k,j=(u-r)*k;
      quad(p(u+i,v+j,o),p(r+i,s+j,o),p(r-i,s-j,o),p(u-i,v-j,o),c);
    }
    line(-.205,0,.205,0,.579,white,0);
    line(-.186,.036,.186,.036,.458,blue,.004);
    for(let i=0;i<10;i++){
      const q=2+i*.46;
      const arc=t=>[-.036+.086*Math.cos(t),-.027+.086*Math.sin(t)];
      line(...arc(q),...arc(q+.48),.021,white,.009);
    }
    line(-.054,.158,-.037,.158,.049,white,.01);
    line(-.051,.115,-.028,.005,.024,white,.01);
    line(-.048,.078,.057,.078,.019,white,.01);
    line(-.032,.004,.069,.004,.024,white,.01);
    line(.066,.011,.11,-.084,.025,white,.01);
    line(-.163,-.241,.163,-.241,.036,blue,.004);
  }
  if(it.id!==80)return;
  function rail(u,v,a,b){
    const count=Math.ceil(Math.hypot(u-a,v-b)/1.86);
    const at=t=>[u+(a-u)*t/count,v+(b-v)*t/count];
    for(let j=0;j<=count;j++){
      const [x,z]=at(j);
      bar(x-.024,z,x+.024,z,.925,.048,.96,ink);
      if(j<count)for(const h of [.43,.944])bar(x,z,...at(j+1),h,.048,.048,ink);
    }
  }
  for(const s of [-.71,.71]){
    rail(-207.11+s,-936.35,-207.05+s,-929.09);
    rail(-218.25+s,-933.7,-218.25+s,-924.63);
  }
}
