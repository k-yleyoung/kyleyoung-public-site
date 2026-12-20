// West Mohawk and the Grand Drive lots. View numbers are from Chillicothe
// Street References. The 2023 Missouri ortho supplies the court perimeter,
// lane direction and visitor parking row. The gates and nets are estimates.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { frontage } from './neighborhood-photo-fits.js';

const {white,siding,door,sash,garage,drain,lamp,cladding,porch,bush,bed}=frontage;
const source='mohawk-infill';
// Local axes of the registered Fast Lane frontage, positive u to the north
// along the building and positive v towards Grand Drive.
const plan=(u,v)=>[144.3695+.363*u+.932*v,-1240.253-.932*u+.363*v];
const gates=[
  [58.91,-58.1,80.46,-58.1],[80.46,-58.1,80.46,-24.5],
  [80.46,-24.5,77.03,-24.5],[74.27,-24.5,58.91,-24.5],[58.91,-24.5,58.91,-27.62],
];
const nets=[-52.12,-41.31,-30.5];
const lights=[[69.7,-57.53],[69.7,-46.71],[69.7,-35.9],[69.7,-25.14]];
function courtBarriers(){
  const strip=(u,v,a,b,r=.068)=>({id:25,poly:[
    plan(Math.min(u,a)-r,Math.min(v,b)-r),plan(Math.max(u,a)+r,Math.min(v,b)-r),
    plan(Math.max(u,a)+r,Math.max(v,b)+r),plan(Math.min(u,a)-r,Math.max(v,b)+r)]});
  return [...gates.map(edge=>strip(...edge)),...nets.map(v=>strip(69.7,v-4.62,69.7,v+4.62)),
    ...lights.map(([u,v])=>strip(u,v,u,v,.105))];
}

// A single street batch for the three adjacent courts. Fine wire along
// a perimeter this long is expensive, so use continuous low-detail mesh
// strips, with the finer net grid confined to the three playing spans.
export function buildMohawkCourts(buf,world,it,M){
  if(it.type!=='mohawk-courts')return;
  const sand=[.81,.638,.392],wire=[.24,.271,.28],post=[.153,.144,.113],dark=[.044,.073,.082];
  const chalk=[.92,.88,.76],blue=[.047,.142,.285],shine=[.93,.9,.76];
  const at=(u,v,h)=>{
    const [x,z]=plan(u,v);
    return [x,world.heightAt(x,z)+h,z];
  };
  const panel=(a,b,c,d,tone,mat=M.PLAIN)=>buf.face([a,b,c,d],tone,mat);
  function ground(u,v,a,b,h,tone){
    const ring=[[u,v],[u,b],[a,b],[a,v]];
    buf.face(ring.map(([i,j])=>at(i,j,h)),tone,tone===sand?M.GRAVEL:M.PLAIN,ring);
  }
  function pole(u,v,H,r,tone){
    const p=(i,h)=>at(u+r*Math.cos(i*Math.PI/2),v+r*Math.sin(i*Math.PI/2),h);
    for(let i=0;i<4;i++)panel(p(i,0),p(i,H),p(i+1,H),p(i+1,0),tone,M.METAL);
  }
  for(let i=0;i<10;i++)for(let j=0;j<15;j++){
    const u=58.91+2.155*i,v=-58.1+2.24*j;
    ground(u,v,u+2.155,v+2.24,.087,sand);
  }
  for(const [u,v,a,b] of gates){
    const steps=Math.ceil(Math.hypot(a-u,b-v)/3.25);
    const p=(i,h)=>at(u+(a-u)*i/steps,v+(b-v)*i/steps,h);
    for(let i=0;i<=steps;i++){
      pole(u+(a-u)*i/steps,v+(b-v)*i/steps,3.15,.054,wire);
      if(i===steps)break;
      for(const h of [.12,.53,.95,1.37,1.79,2.21,2.63,3.06]){
        const w=h>3?.049:.013;
        panel(p(i,h),p(i+1,h),p(i+1,h+w),p(i,h+w),wire);
      }
      for(let j=1;j<8;j++){
        const k=i+j/8;
        panel(p(k,.15),p(k+.004,.15),p(k+.004,3.06),p(k,3.06),wire);
      }
    }
  }
  for(const [,v] of lights){
    pole(69.7,v,7.26,.117,post);
    panel(at(68.58,v,7.05),at(70.82,v,7.05),at(70.82,v,7.17),at(68.58,v,7.17),post);
    for(const u of [68.87,70.53])for(const s of [-1,1]){
      panel(at(u-.241,v,7.31),at(u+.241,v,7.31),at(u+.241,v+s*.28,7.01),at(u-.241,v+s*.28,7.01),shine,M.STREET_LAMP);
    }
  }
  for(const v of nets){
    for(const s of [-1,1]){
      pole(69.7,v+4.62*s,2.69,.111,blue);
      for(let i=0;i<8;i++)ground(61.7+i*2,v+4*s,63.7+i*2,v+4*s+.05,.121,blue);
      for(let i=0;i<4;i++)ground(69.7+8*s,v-4+i*2,69.75+8*s,v-2+i*2,.121,blue);
    }
    const p=(k,y)=>at(69.7,v+k,y-.068*(1-k*k/21.35));
    for(let i=0;i<=50;i++){
      const k=-4.62+i*.1848;
      panel(p(k,1.48),p(k+.013,1.48),p(k+.013,2.51),p(k,2.51),dark);
    }
    for(let j=0;j<=6;j++)for(let i=0;i<4;i++){
      const k=-4.62+i*2.31,h=1.48+j*.164,w=j===6?.076:.017;
      panel(p(k,h),p(k+2.31,h),p(k+2.31,h+w),p(k,h+w),j===6?chalk:dark);
    }
  }
}

const walk=(path,width=1.02)=>({path,widths:path.map(()=>width),material:'concrete'});
const condensers=(...centres)=>centres.map(c=>({kind:'yard-ac',c}));
const panel=(a,b)=>({kind:'board-fence',path:[a,b],finish:'panel',colour:'#8b7764',height:1.65});
const plant=(c,width,height,colour)=>({kind:'yard-shrub',c,width,height,colour});
const chair=(x,z)=>({kind:'deck-chair',c:[x,z],width:.635,height:.91,heading:0,elevation:231.75,colour:'#504843'});

function duplex(f){
  // 3578 and 3580 show stone between the bays as well as on the
  // side returns. The porch columns extend to the corners.
  const features=f.features.filter(p=>!['cladding','porch'].includes(p.kind)).map(p=>
    p.kind==='garage-door'?{...p,panels:[1,5]}:p);
  for(const [a,b] of [[.001,.32],[.49,.5],[.661,.999]])
    features.push(cladding(a,b,'stone','#a69f95',2.77));
  features.push(
    porch(.006,.307,1.66,'shed',3,{colour:white,postWidth:.169}),
    porch(.69,.994,1.66,'shed',3,{colour:white,postWidth:.169}),
    chair(59.14,-1057.79),chair(60,-1057.8),
    ...condensers([56.49,-1055.91],[80.08,-1056.45]));
  return {...f,features,planting:[],mailbox:false};
}
function lane(f){
  const features=[...f.features];
  for(const [i,v] of [-20.3,-16.7,-13.4,-10.3,-6.83,-3.4,.23,3.1,5.63].entries())
    features.push(plant(plan(66.45,v),2.7+i%3*.41,1.34+i%4*.12,i%2?'#304628':'#445b2b'));
  const style={frame:'#302e2b',panes:[2,2]};
  features.push({...sash(.341,2.71,null,.78,1.97,'right'),...style},
    door(.644,'#90796a',.96,'right'),drain(.421,'right'),drain(.854,'right'));
  return {...f,features};
}

const edits=new Map([
  [25,[[167.6695,-1300.053],[930,963,964,965,966,3619,3620],lane]],
  [33,[[57.3,-1056.9],[3578,3579,3580],duplex]],
  [34,[[-264.6,-1043.2],[3438],f=>({...f,features:[...f.features,
    panel([-257.91,-1034.6],[-246.26,-1034.6]),panel([-246.26,-1034.6],[-246.31,-1039.2]),
    plant([-246.61,-1042.2],2.17,.9,'#526635'),plant([-248.97,-1041.9],1.32,.83,'#526b2c'),
    {kind:'gable-vent',face:'left',u:.49,y:3.61,w:.58,h:.44,shape:'rect'}]})]],
  [35,[[-206.5,-1038.1],[3434,3577],f=>({...f,features:[...f.features,
    plant([-224.41,-1058.84],2.99,1.89,'#667431'),plant([-221.46,-1059.75],2.97,2.08,'#576b35')],
    planting:[...f.planting,bed(.44,1.88,.83,4,'#bfa474')]})]],
  [36,[[-299,-1052.3],[3586,3587],f=>({...f,mailbox:false,
    features:f.features.map(p=>p.kind==='porch'?{...p,deckColour:'#af865b',railing:true,stepSide:'left',balusterColour:'#815334'}
      :p.kind==='window'&&p.face==='front'?{...p,w:.91,shutters:'#723535',y:1.15,h:1.07}:p)
      .concat([drain(.03,'left'),drain(.973,'left'),
        {kind:'yard-grate',c:[-310.46,-1042.63]}])})]],
  [39,[[-23.8,-1045.9],[3582,3583,3585],f=>({...f,mailbox:false,
    features:f.features.map(p=>p.kind==='garage-door'?{...p,panels:[2,4]}:p)
      .concat([plant([-19.81,-1045.51],2.43,1.1,'#5e6a37'),plant([-29.28,-1044.46],1.28,.84,'#455c27')])})]],
  [41,[[-69.7,-1041.6],[3583,3584,3585],f=>({...f,mailbox:false,
    features:[...f.features,drain(.012,'left'),drain(.953,'left')],
    planting:[...f.planting,bush(.406,1.13,.83,'#525a2d'),bed(.566,1.94,.71,5,'#ad6746')]})]],
  [42,[[30.4,-1035.2],[3579,3581],f=>({...f,mailbox:false,features:[...f.features,
    sash(.27,.93,null,.92,1.02,'left'),drain(.036,'left'),drain(.982,'right'),
    door(.61,white,.9,'right'),lamp(.729,'right')]})]],
  // The lane and open garage are visible under the tree canopy in 3579.
  // Side service door and shelf positions are inferred from the opening.
  [45,[[21.5,-1026.8],[3579],f=>({...f,outlineWalls:true,openings:'full',
    noSign:true,blankFaces:['back','right'],features:[
      {...garage(.503,5.28,white,'front',5.15),h:1.98,shelving:true,soffitDepth:.43},
      drain(.028),drain(.978),door(.53,white,1.39,'left'),lamp(.631,'left')]})]],
  [52,[[-108.8,-995.7],[3429,3431],f=>({...f,features:[...f.features,
    drain(.025,'right'),drain(.951,'right'),plant([-108.65,-1015.81],1.44,.64,'#495b28')]})]],
]);

const walks=new Map([
  [33,[walk([[64.63,-1059.14],[62.41,-1059.12],[62.45,-1057.42]],1.32),
       walk([[72.14,-1059.28],[73.55,-1059.34],[73.6,-1057.61]],1.22)]],
  [34,[walk([[-260.18,-1052.88],[-255.47,-1052.67],[-255.5,-1051.67]])]],
  [39,[walk([[-29.56,-1047.23],[-21.3,-1047.37],[-21.3,-1046.39]],1.09)]],
  [41,[walk([[-53.67,-1043.61],[-60.92,-1043.54],[-60.92,-1041.93]])]],
  [42,[walk([[25.2,-1035.42],[33.49,-1037.01],[33.77,-1036.29]])]],
]);

// The five Grand Drive cars face either the north planting bed or the
// main dining room. Keep the service lane, striped access aisles and
// front entrance free. Positions within bays are approximate.
const parking=[
  [25,[94300,...plan(71.93,5.34),-2.77,'pickup',0xe9e7e0,'extcab']],
  [25,[94301,...plan(71.95,1.96),-2.77,'car',0xcecdcc,'sedan2000']],
  [25,[94302,...plan(71.96,-1.25),-2.77,'car',0x842f30]],
  [25,[94303,...plan(72.05,-17.34),-2.77,'pickup',0x737b7e]],
  [25,[94304,...plan(9.98,5.39),-1.199,'car',0x343739]],
  [33,[94305,66.57,-1060.42,-3.107,'car',0x9b9e99,'sedan2000']],
  [33,[94306,70.23,-1061.46,-3.031,'car',0xb9b9b4]],
  [36,[94307,-316.11,-1047.64,1.629,'car',0xf8f4e6,'sedan2000']],
  [41,[94308,-51.73,-1046.67,-3.097,'suv',0xeceee7,'crossover']],
  [52,[94309,-115.53,-1011.35,1.62,'pickup',0x9e4536,'extcab']],
];
const props=[
  [33,{type:'mailbox',x:65.43,z:-1067.27,heading:-.03,views:[3580]}],
  [25,{type:'mohawk-courts',x:131.14,z:-1319.98,views:[965,966,3619,3620]}],
  [25,{type:'light',x:181.94,z:-1252.02,heading:1.97,views:[897]}],
  [25,{type:'light',x:204.99,z:-1311.39,heading:1.97,views:[900]}],
];
const lawns=[
  [33,[56,-1068.1,87,-1047.45]],[34,[-270,-1062.58,-237,-1031]],[35,[-229.11,-1063.83,-177,-1030]],
  [39,[-46,-1064.77,-10,-1038]],[41,[-85,-1064.77,-44,-1038]],[42,[13,-1065.3,52,-1030.6]],
  [52,[-121.8,-1019.81,-100,-989.7]],
];
const crowns=[
  [35,[-189.5,-1053.5,10.4222,6,6.83,6.22,22,1.21,'#495e2d']],
  [35,[-176.5,-1056.5,7.8712,4,4.7,3.18,12,1.27,'#4b682a']],
  [41,[-66.5,-1047.5,15.5822,6,6.74,5.48,6,1.92,'#536b31']],
  [42,[36.5,-1061.5,20.1957,7,7.61,6.79,57,2.79,'#4f6039']],
  [42,[44.5,-1051.5,17.569,6.5,6.8,5.26,24,1.62,'#405834']],
  [42,[31.5,-1051.5,15.3318,3,3.6,4.61,2,2.36,'#425a27']],
];

export function fitMohawkInfill(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const applied=new Set();
  course.buildings=course.buildings.map(b=>{
    const edit=edits.get(b.id);
    if(!edit||b.fit?.mohawkViews||!b.roofParts?.length||!b.door)return b;
    const [[x,z],views,fit]=edit;
    if(b.poly?.[0]?.[0]!==x||b.poly[0][1]!==z)return b;
    if(b.id===25){
      if(b.kind!=='commercial'||!course.features?.grandDriveFrontage?.length||!b.fit?.surveyedRoofOutline)return b;
    }else if(b.id===45){
      if(b.kind!=='garage'||b.fit?.streetReference)return b;
    }else if(b.kind!=='house'||!b.fit?.streetReference||!b.fit.features?.length)return b;
    const next={...b,fit:{...fit(b.fit),mohawkViews:views}};
    if(b.id===25)next.venueSolids=[...(b.venueSolids??[]),...courtBarriers()];
    if(b.id===45){
      next.style={...b.style,...siding('#e9e8dd','#767b76'),roof:'gable',source:'seen'};
      // The previous centerline passed through the 26 m oak. Bend the
      // gravel lane around its west flank, rejoining the measured apron.
      if(b.driveway?.path?.length===6)next.driveway={...b.driveway,
        path:[...b.driveway.path.slice(0,2),[18.47,-1045.7],[18.91,-1041.23],[20.82,-1037.45],
          [23.26,-1033.03],[24.45,-1027.86]],widths:[4.8,3.6,3.56,3.66,4.19,5.27,5.68]};
    }
    if(walks.has(b.id)&&!b.entryWalk&&!b.entryWalks)next.entryWalks=walks.get(b.id);
    applied.add(b.id);
    return next;
  });
  if(!applied.size)return;
  const select=rows=>rows.filter(([id])=>applied.has(id)).map(([,p])=>p);
  course.siteParking=[...(course.siteParking??[]),...select(parking)];
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...select(props).map(p=>({...p,source}))];
  course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...select(crowns)];
  const fields=select(lawns);
  course.mownLawns=[...(course.mownLawns??[]),...fields.map(bounds=>({bounds,spacing:1.38}))];
  course.frontageGrass=[...(course.frontageGrass??[]),...fields.map(([x,z,a,b])=>({sections:[[[x,z],[x,b]],[[a,z],[a,b]]]}))];
  if(applied.has(34)&&applied.has(35)&&applied.has(36)&&course.roads){
    // 3434, 3577, 3586 and 3587 show grass reaching the asphalt.
    course.roads=course.roads.map(r=>r.id===18569997&&r.name==='West Mohawk Road'&&r.width===7&&
      !r.sidewalkPaths&&((r.a===70&&r.b===55)||(r.a===55&&r.b===135))?{...r,sidewalk:'none'}:r);
  }
}
