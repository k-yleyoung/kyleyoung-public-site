// The duplex loop west of Fair, from June Chillicothe Street References
// and the 2023 MSDIS orthophoto. The middle north pair has aerial coverage
// only. Their trim and shrubs follow the two photographed end houses.
import {hasChillicotheCivicMap} from './civic-geometry.js';
import {frame,group} from './north-washington-fronts.js';
import {frontage} from './neighborhood-photo-fits.js';

const source='blackhawk-gardens';
const cream='#c3b59b',zinc='#9a9b99',cedar='#65412e';
const chair=(x,z,y,heading,colour)=>({kind:'deck-chair',c:[x,z],width:.63,height:.94,elevation:y,heading,colour});
const bed=(x,z,r)=>({cover:'mulch',
  poly:Array.from({length:12},(_,i)=>[x+Math.cos(i*Math.PI/6)*r,z+Math.sin(i*Math.PI/6)*r])});
const tree=(x,z,h,r,angle)=>[x,z,h,r,r*1.06,r*.91,angle,h*.235,'#667d39'];

// Horizontal ledgestone courses, with occasional pale pieces at the
// butt joints. Keep the fitted stone beneath the joints and the openings.
function stone(g,f){
  const palette=['#766456','#988572','#a89273','#776652','#b09f85','#665447'];
  g.box(f,.06,.664,f.L-.12,.071,.121,.119,'#c0af97','STONE');
  for(let k=0;k<3;k++){
    for(let j=0;j<4;j++){
      const u=.081+j*1.339+(k%2)*.427;
      const width=Math.min(f.L-.076-u,.361+((j*2+k)%3)*.101);
      if(width>.09)g.quad(f,u,.025+k*.214,width,.162,.063,palette[(j*5+k*2)%6],'STONE');
    }
  }
}

function planter(g,f,u,bloom){
  const rim=(r,h,k)=>f.p(u+r*Math.cos(k*Math.PI/4),h,.47+r*Math.sin(k*Math.PI/4));
  for(let i=0;i<8;i++){
    g.face([rim(.137,0,i),rim(.137,0,i+1),rim(.234,.51,i+1),rim(.234,.51,i)],'#dfd9cc');
    g.face([rim(.249,.498,i),rim(.249,.498,i+1),rim(.249,.576,i+1),rim(.249,.576,i)],'#ece7dc');
    const leaf=rim(.326,.72+.1*(i%3),i);
    g.face([rim(.171,.573,i),leaf,rim(.171,.573,i+1)],i%2?'#456131':'#667330','LEAF');
    g.face([rim(.07,.71,i),leaf,rim(.237,.781,i+1)],i%3?bloom:'#d59061');
  }
}

// A shallow, inclined dish, with the short arm ending in the feed head.
// The mast and electrical cabinet stay within the side wall's near mesh.
function dish(g,x,z){
  const f=frame([x-.5,z],[x+.5,z]);
  const dishPoint=(i,r)=>{
    const t=i*Math.PI/7,y=Math.sin(t)*r;
    return f.p(.5+Math.cos(t)*r,1.494+y*.8,-y*.6+.074);
  };
  g.post(x,z,.058,-1.226,1.52,zinc,'METAL');
  for(let i=0;i<14;i++){
    const a=dishPoint(i,.436),b=dishPoint(i+1,.436);
    g.face([a,b,f.p(.5,1.485,0)],'#383838','METAL',[0,1,1]);
    g.face([a,b,f.p(.5,1.47,-.062)],'#787e82','METAL',[0,-1,-1]);
  }
  g.box(f,.481,1.269,.04,.044,.61,.56,zinc,'METAL',{bottom:true});
  g.box(f,.442,1.29,.116,.112,.628,.141,'#c8c6bd','METAL',{back:true});
}

function utilities(g,f,start){
  g.box(f,start,1.02,.79,1.001,.241,.24,'#818687','METAL');
  for(const y of [1.271,1.71]){
    g.quad(f,start+.079,y-.119,.234,.238,.248,'#4d5255','METAL');
    g.box(f,start+.105,y-.086,.183,.172,.383,.091,'#d0d6cb','METAL');
  }
  for(const u of [.093,.291,.606])g.quad(f,start+u,-.83,.053,1.866,.113,zinc,'METAL');
  g.quad(f,start-.33,.944,.299,.377,.1,'#646568','METAL');
  g.quad(f,start+.446,1.241,.238,.09,.249,'#cbc4ac');
}

// The long outside edge of each rear deck is fully guarded. Access
// is via the existing side stair, not an opening in this rail.
function deckRails(b,g,f){
  const features=b.fit.features.map(v=>{
    if(v.kind!=='porch'||v.face!=='back')return v;
    const l=v.u0*f.L+.08,w=(v.u1-v.u0)*f.L-.16;
    const d=v.depth-.072;
    for(const u of [l,l+w/2,l+w]){
      g.box(f,u-.05,-.1,.10,1.09,d,.098,cedar,'WOOD',{back:true});
      g.box(f,u-.075,.99,.15,.047,d+.025,.148,'#986e4b','WOOD',{back:true});
    }
    for(const y of [.112,.893])g.box(f,l,y,w,.076,d,.081,cedar,'WOOD',{back:true});
    for(let i=1;i<18;i++)if(i!==9)g.quad(f,l+i*w/18,.172,.039,.743,d-.026,'#4a2f21','WOOD');
    return {...v,railing:false};
  });
  return features;
}

const sites=new Map([
  [108,[-345.6,-846,[3552,3556],[[3,4],[7,0]],5,6]],
  [109,[-412.2,-845.9,[3552,3556],[[4,5],[0,1]],6,7]],
  [110,[-376,-846.1,[3552,3556],[[3,4],[7,0]],5,6]],
  [125,[-370.1,-818.9,[3551,3470],[[3,4],[7,0]],5,6]],
  [126,[-394.3,-818.7,[3470,3550],[[4,5],[0,1]],6,7]],
  [127,[-424.4,-818.5,[3546,3550,1011,1014],[[4,5],[0,1]],6,7]],
  [128,[-456,-820.3,[3547,1013],[[3,4],[7,0]],5,6]],
  [133,[-455.9,-790.7,[3548,1013],[[3,4],[7,0]],5,6]],
]);

function fitSite(b,site){
  const edge=(a,c)=>frame(b.poly[a],b.poly[c]);
  const [, ,views,wings,i,j]=site,front=edge(i,j);
  const g=group({near:true}),groups=[],extra=[],trees=[],props=[],beds=[];
  const fits={blackhawkGardenViews:views};
  let features=b.fit.features;
  const mulch=(x,z,r=.796)=>beds.push(bed(x,z,r));
  const addTree=(...t)=>{trees.push(tree(...t));mulch(t[0],t[1])};
  // On the bend the inner return is hidden. Use a single stone band
  // there, reserving the hand-laid courses for the open street side.
  for(const [k,wing] of wings.entries()){
    if(b.id<127||k===(b.id===133?0:1))stone(g,edge(...wing));
  }
  // A stone pier on either side of the overhead doors, and a pale
  // header tucked under the deep hip. Leave surveyed garage anchors as-is.
  if(b.id<127)for(const u of [front.L*.21,front.L*.5,front.L*.79]){
    const w=u===front.L*.5?.306:.284;
    g.box(front,u-w/2,-.14,w,.837,.138,.131,'#7c6853','STONE');
    g.box(front,u-w/2-.024,.692,w+.048,.059,.167,.161,cream,'STONE');
  }
  g.quad(front,.04,2.22,front.L-.08,.117,.101,cream,'WOOD');

  if(b.id===108){
    addTree(-350.18,-841.49,5.12,1.83,71);
    mulch(-365.46,-840.35);
    dish(g,-344.7,-858.2);
    extra.push({kind:'service-meter',face:'right',u:.75});
    props.push({type:'dale-service',x:-373.88,z:-840.09,heading:1.57});
  }else if(b.id===109||b.id===110){
    const left=b.id===109;
    const x=left?-418.51:-388.19;
    addTree(x+8.23,-841.19,left?4.66:5.25,left?1.64:1.89,left?16:72);
    mulch(left?-425.74:-395.44,left?-840.59:-840.36);
    // The rectangular strips in the ortho pick up again behind both bays.
    extra.push({kind:'yard-ac',c:[x-.97,-860.28]},{kind:'yard-ac',c:[x+.81,-860.26]});
    if(left)props.push({type:'dale-service',x:-436.07,z:-839.64,heading:1.57});
    fits.planting=[...(b.fit.planting??[]),frontage.bush(left?.905:.073,1.2,.59,'#4a5e30'),
      frontage.bed(left?.135:.848,2.71,.736,4,left?'#be7862':'#c2ae79')];
    features=features.map(v=>v.kind==='window'?{...v,projectingCasing:true,casingWidth:.054}:v);
  }else if(b.id===125||b.id===126){
    const east=b.id===125;
    features=deckRails(b,g,east?edge(1,2):edge(2,3));
    addTree(east?-366.1:-396.81,east?-825.41:-824.84,east?4.36:4.89,1.66,26);
    mulch(east?-350.64:-380.22,east?-825.79:-825.33);
    if(east){
      for(const u of [front.L*.22,front.L*.5])planter(g,front,u,'#ba4638');
      extra.push(chair(-351.23,-819.69,234.477,.15,'#6e614c'));
      props.push({type:'stop-fixture',junction:69,x:-338.41,z:-829.19,heading:-1.58,blades:[
        {text:'N FAIR',dir:[0,1]},{text:'BLACKHAWK',dir:[1,0]}]});
    }else{
      extra.push(chair(-382.24,-804.84,234.813,3.42,'#634a38'),
        chair(-394.88,-804.84,234.813,3.07,'#554536'));
    }
  }else if(b.id===127){
    // Both 3550 and 3546 show the siding and door sills descending almost
    // to the turf. The old generated slab was a full metre too high.
    fits.floor=233.82;
    utilities(g,edge(1,2),5.42);
    dish(g,-432.27,-809.6);
    features=features.filter(v=>v.face!=='back'||!['window','door'].includes(v.kind));
    for(const u of [.1,.901])extra.push(frontage.sash(u,.91,null,.66,1.47,'back'));
    for(const u of [.409,.593])extra.push(frontage.sash(u,.73,null,1.35,.69,'back'));
    for(const u of [.257,.748]){
      extra.push({...frontage.door(u,'#655847',.22,'back'),w:1.44});
      const f=edge(2,3);
      g.box(f,u*f.L-1.31,-.81,2.62,.82,1.51,1.54,'#b1aa9d','CONCRETE');
      for(const dx of [-.57,-.275,0,.275,.57])g.quad(f,u*f.L+dx,.229,.026,1.67,.163,cream);
      for(const h of [.65,1.079,1.51])g.quad(f,u*f.L-.57,h,1.15,.026,.164,cream);
    }
    mulch(-425.81,-825.02);
    addTree(-411.49,-824.81,4.83,1.67,61);
    // The surveyed turn changes street names between road graph junctions.
    props.push({type:'street-name',junction:'blackhawk-arrowhead-bend',x:-439.42,z:-827.52,blades:[
      {text:'BLACKHAWK',dir:[1,0]},{text:'ARROWHEAD',dir:[0,1]}]});
  }else if(b.id===128){
    // Gravel garden and rocking chairs on the north return in 3547.
    const f=edge(7,0);
    mulch(-450.82,-815.58);
    // The barrel patio occupies the old procedural flower strip.
    fits.planting=[];
    planter(g,front,front.L*.21,'#b33f48');
    g.box(f,.18,-.269,6.37,.291,1.64,1.655,'#b3a899','CONCRETE',{back:true});
    extra.push(chair(-455.21,-814.49,232.753,1.31,'#e5dfcc'),chair(-455.22,-815.79,232.753,1.66,'#dbd9c5'));
    for(const u of [3.931,5.51]){
      // Two half barrels carrying the small metal garden birds.
      const p=(i,r,h)=>f.p(u+r*Math.cos(i*Math.PI/4),h,.85+r*Math.sin(i*Math.PI/4));
      for(let i=0;i<8;i++){
        g.face([p(i,.288,.027),p(i+1,.288,.027),p(i+1,.327,.484),p(i,.327,.484)],'#85684e','WOOD');
        for(const h of [.109,.397])g.face([p(i,.338,h),p(i+1,.338,h),p(i+1,.338,h+.05),p(i,.338,h+.05)],'#473933','METAL');
        g.face([p(i,.327,.484),p(i+1,.327,.484),f.p(u,.454,.85)],'#49392c');
      }
      for(const s of [-1,1])g.quad(f,u+.041*s,.46,.022,.36,.861,zinc,'METAL');
      const bird=[[-.18,.94],[-.027,.814],[.103,.841],[.102,1.124],[.249,1.102],[.101,1.183],[.04,1.087],[.055,.911]];
      g.face(bird.map(([a,h])=>f.p(u+a,h,.869)),'#c4cdc7','METAL');
    }
  }else if(b.id===133){
    // Twin dishes next to the downspout and the pad-mounted transformer
    // between the two service pedestals seen in the reverse angle.
    // The only planting visible at this end is the roadside maple.
    fits.planting=[];
    utilities(g,edge(0,1),5.97);
    dish(g,-456.97,-791.74);dish(g,-458.12,-791.78);
    mulch(-451.15,-787.52);
    const gnd=group({near:true,at:[-453.49,-792.12]});
    const f=frame([-453.49,-791.49],[-453.49,-792.75]);
    gnd.box(f,0,-.18,1.26,.247,.58,1.097,'#a7a393','CONCRETE',{back:true});
    gnd.box(f,.06,.07,1.14,.76,.49,.898,'#545e47','METAL',{back:true});
    gnd.box(f,.031,.824,1.2,.048,.53,.963,'#757b66','METAL',{back:true});
    gnd.quad(f,.68,.463,.27,.16,.499,'#ddd8bd');
    gnd.quad(f,.69,.563,.253,.047,.504,'#9f3e31');
    groups.push(gnd.data());
  }
  return {building:{...b,fit:{...b.fit,...fits,features:[...features,...extra],
    streetDetails:[...(b.fit.streetDetails??[]),g.data(),...groups],
    gardenBeds:[...(b.fit.gardenBeds??[]),...beds]}},props,trees};
}

export function fitBlackhawkGardens(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const loop=course.roads?.find(r=>r.id===1331559247&&r.a===69&&r.b===67);
  if(loop?.pts?.[0]?.[0]!==-333.4||loop.pts[0][1]!==-834.6||loop.pts[1]?.[0]!==-445.1)return;
  const props=[],trees=[];
  const buildings=course.buildings.map(b=>{
    const spec=sites.get(b.id);
    if(!spec||b.kind!=='house'||!b.fit?.features?.length||b.fit.blackhawkGardenViews||
       b.fit.parts?.length!==2||b.style?.form!=='duplex'||!b.roofParts?.length||!b.door||
       b.poly?.length!==8||b.poly[0][0]!==spec[0]||b.poly[0][1]!==spec[1])return b;
    const fit=fitSite(b,spec);
    props.push(...fit.props.map(p=>({...p,source,views:spec[2]})));
    trees.push(...fit.trees);
    return fit.building;
  });
  if(buildings.every((b,i)=>b===course.buildings[i]))return;
  course.buildings=buildings;
  if(props.length)course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props];
  if(trees.length){
    course.photoTrees=[...(course.photoTrees??[]),...trees.map(t=>[...t.slice(0,4),0])];
    course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...trees];
  }
}
