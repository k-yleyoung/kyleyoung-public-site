// Fictional adult venues. Only the unnamed commercial footprints are map data.
// Keep their names, rates and music out of the database of real businesses.
export const CLUBS = Object.freeze({
  rail: {
    id:433346641, edge:3, anchor:[-190.31,2615.84], name:'The Velvet Rail', type:'cabaret strip club',
    note:'21+ · Fictional strip club in the warehouse district · Brass, burlesque and swing',
    bpm:102, tracks:['Red Velvet','Last Car Home','Midnight Limited'],
    address:'The Velvet Rail · Lounge bar', food:[
      {id:'cherry', name:'Cherry phosphate',price:4,health:12},
      {id:'slider', name:'Brisket sliders',price:9,health:28},
    ],
  },
  glow: {
    // doorAt: the glazed entrance, metres from the Webster end of the Elm Street front (photo 4553).
    id:922874852, edge:0, doorAt:5.2, anchor:[349.15,1652.25], name:'Afterglow', type:'neon strip club',
    note:'21+ · Fictional downtown strip club · Pole revue and electronic dance sets',
    bpm:122, tracks:['Electric Violet','Crossfade','City at Dawn'],
    address:'Afterglow · Neon bar', food:[
      {id:'lime', name:'Electric lime soda',price:5,health:16},
      {id:'tacos', name:'Midnight tacos',price:8,health:24},
    ],
  },
  gilt: {
    id:754552199, edge:3, anchor:[201.94,1889.1], name:'The Gilt', type:'burlesque strip club',
    note:'21+ · Fictional downtown strip club · Gold, emerald and live burlesque',
    sign:'THE GILT',
    bpm:112, tracks:['Gilded Hour','Brass & Velvet','Last Encore'],
    address:'The Gilt · Gold Room bar', food:[
      {id:'gilt-fizz', name:'Gilt fizz',price:5,health:14},
      {id:'gilt-bites', name:'Golden truffle bites',price:9,health:26},
    ],
  },
});
export function nightBuilding(b) {
  const key=Object.keys(CLUBS).find(k=>CLUBS[k].id===b.id) ?? null;
  if (!key || b.door || b.venue || b.closed || b.name || b.fit || b.frontage || b.venueKey || b.poly?.length!==4) return b;
  const v=CLUBS[key];
  if (Math.hypot(b.poly[0][0]-v.anchor[0],b.poly[0][1]-v.anchor[1])>.08) return b;
  const [x,z]=b.poly[v.edge], [x1,z1]=b.poly[(v.edge+1)%4];
  const yaw=Math.atan2(z1-z,x1-x), at=v.doorAt?v.doorAt/Math.hypot(x1-x,z1-z):.5;
  return {...b, workshop:undefined, kind:'commercial', nightclub:key, venue:v.type, venueName:v.name, front:yaw+Math.PI,
    door:[x+(x1-x)*at-.86*Math.sin(yaw),z+(z1-z)*at+.86*Math.cos(yaw),yaw]};
}

export function nightLayout(b) {
  const yaw=b.door[2], exit={x:0,z:11,width:2.2,heading:0,exit:true};
  const props=[];
  const block=(kind,x,z,w,d,h)=>props.push({kind,x,z,w,d,h,rot:0});
  block('stage',0,-7.48,11,6.96,.78);
  block('runway',0,-2.4,3.2,3.2,.78);
  block('bar',7.62,3.925,2.74,7.15,1.13);
  for (let z=1;z<7.2;z+=.85) block('stool',5.72,z,.4,.4,.8);
  for (const [x,z] of [[3.5,8.6],[5.9,9.5]]) block('cocktail-table',x,z,.72,.72,1.06);
  for (const [x,z] of [[-6.3,9.9],[-6.6,-8.4],[6.6,-8.4]]) block('speaker',x,z,.6,.6,1.5);
  block('booth',-3.85,9.86,3.5,2.22,1.09);
  for (const [x,z] of [[-7.3,-2.3],[-7.3,2.1],[-7.3,6.5],[7.3,-2.3]]) block('banquette',x,z,3.2,3.35,1.12);
  for (const x of [-1.68,1.68]) block('dancer',x,3.45,.74,.74,1.7);
  return {id:b.id, kind:'commercial', nightclub:b.nightclub, profile:'nightclub',venue:b.venue, venueKey:b.nightclub,
    frame:{origin:[b.door[0]+11.86*Math.sin(yaw),b.door[1]-11.86*Math.cos(yaw)],angle:yaw},
    size:[18,22],floor:0,levelY:0,height:4.65,wallHeight:4.65,parking:null,houseForm:null,noWeapons:false,
    entry:[0,9.45,0],exit:[0,10.4,0],doors:[exit],props,
    walls:[[-9,-11,9,-11],[-9,-11,-9,11],[9,-11,9,11],[-9,11,-1.1,11],[1.1,11,9,11]],
    rooms:[{x:0,z:0,w:18,d:22,name:'showroom'}]};
}
export function nightStations() {
  return [
    ['revue','Watch the stage show',0,.42,1.55],
    ['floor','Dance to the beat',0,3.65,1.42],
    ['dj','Request a track',-3.85,7.91,1.55],
    ['service-counter','Order at the bar',4.85,3.45,1.65],
    ['lounge','Take a booth',-4.86,2.1,1.42],
    ['lounge','Take a booth',4.86,-2.3,1.42],
  ].map(([id,label,x,z,reach],index)=>({id,label,x,z,reach,index,room:'showroom',kind:'activity'}));
}

export const NOTES=16;
export const MAX_DANCE=NOTES*100;
export const dancePrize=score=>score>=1400?60:score>=1000?30:score>=650?15:0;
export function nightAction(t, cash, a) {
  if (!Object.hasOwn(CLUBS,a.id)) return {status:'unavailable',delta:0};
  if (a.type==='stage-tip') {
    if (![5,10,20].includes(a.amount)) return {status:'unavailable',delta:0};
    return cash>=a.amount ? {status:'tipped',delta:-a.amount} : {status:'insufficient',delta:0};
  }
  if (a.type!=='dance-result' || !Number.isSafeInteger(a.score) || a.score<0 || a.score>MAX_DANCE)
    return {status:'unavailable',delta:0};
  const best=t.dance[a.id];
  t.dance[a.id]=Math.max(a.score,best);
  return {status:'scored',delta:dancePrize(t.dance[a.id])-dancePrize(best)};
}

// Hit windows are fractions of one beat. Each cue can be consumed only once.
export class DanceRound {
  constructor(key, beat, track=0) {
    const phrase=key==='rail'?'LLRLRRLRLRRLLLRR':'LRLRRLRLLLRRLRRL';
    this.start=Math.ceil(beat)+4;
    this.notes=Array.from({length:NOTES},(_,i)=>({at:this.start+i,lane:phrase[(i+track*5)%NOTES]}));
    this.next=this.score=this.combo=this.longest=0;
    this.last='Get ready';
  }
  get finished(){return this.next===NOTES;}
  judge(points,word){
    this.score+=points;
    this.combo=points?this.combo+1:0;
    this.longest=Math.max(this.longest,this.combo);
    this.last=word;
    this.next++;
  }
  step(beat,lane){
    if(!Number.isFinite(beat))return;
    while (!this.finished && beat>this.notes[this.next].at+.34) this.judge(0,'Miss');
    const q=this.notes[this.next];
    if(!q || !lane || beat<q.at-.34)return;
    if(q.lane!==lane)this.judge(0,'Wrong side');
    else if(Math.abs(q.at-beat)<.16)this.judge(100,'Perfect');
    else this.judge(65,'Good');
  }
}

// Game-only paving follows the authored doors and the existing local grade.
// Stop at the near edge of the sidewalk, leaving the through road untouched.
export function nightApproaches(course) {
  if (course.features?.surveyedPavement?.some(p=>p.nightApproach)) return;
  const surfaces=[];
  for(const b of course.buildings ?? []) {
    if(!b.nightclub)continue;
    const [x,z,t]=b.door, C=Math.cos(t), S=Math.sin(t);
    const point=(u,v)=>[x+C*u-S*v,z+S*u+C*v];
    const slab=(material,a,c,y1,y2,colour,lift,driveable=false)=>{
      surfaces.push({nightApproach:b.nightclub,material,colour,lift,driveable,
        poly:[point(a,y1),point(c,y1),point(c,y2),point(a,y2)]});
    };
    if(b.nightclub==='glow' || b.nightclub==='gilt'){
      // Two crowns run through the new awning. Remove those exact returns only.
      if(b.nightclub==='glow') course.photoTreeExclusions=[...(course.photoTreeExclusions??[]),
        [348.5,1666.5,7.25,4],[348.5,1663.5,7.11,3]];
      if(b.nightclub==='gilt'){
        slab('concrete',-12,12,-.87,2.6,'#7d8272',.056,true);
        slab('concrete',-14.5,14.5,4.5,6.33,'#a8a894',.053,true);
        slab('concrete',-2.55,2.55,2.59,4.51,'#84927e',.056,true);
      }else{
        // Plain concrete from wall to kerb along the whole front, as photographed. u is measured from the door.
        const near=-CLUBS.glow.doorAt, far=near+18.47;
        slab('concrete',near,far,-.87,2.6,'#b3aea5',.056,true);
        slab('concrete',near-2.8,far+2.8,4.5,6.33,'#aeaaa2',.053,true);
        slab('concrete',near,far,2.59,4.51,'#b3aea5',.056,true);
      }
    }else{
      slab('asphalt',-10.9,10.9,2.2,14,'#555157',.06,true);
      slab('asphalt',-3.3,3.3,13.98,21.8,'#666266',.062,true);
      slab('concrete',-11.4,11.4,-.87,2.21,'#b7a999',.075,true);
      for(const s of [-1,1])for(let i=0;i<=3;i++){
        const u=s*(2.2+i*2.74);
        slab('stall-paint',u-.045,u+.045,2.36,7.3,'#eadabd',.102);
      }
    }
    if(b.nightclub==='glow')continue;
    const gilt=b.nightclub==='gilt', length=gilt?4.62:6.78;
    slab('paint',-1.33,1.33,-.84,length,gilt?'#0f3d2a':'#812338',.117);
    for (const u of [-1.25,1.25])slab('paint',u-.032,u+.032,-.84,length,gilt?'#e3c168':'#e7bb82',.139);
  }
  if (surfaces.length)course.features={...course.features,
    surveyedPavement:[...(course.features?.surveyedPavement??[]),...surfaces]};
}
