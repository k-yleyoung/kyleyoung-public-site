// Fairway Street on the north edge of the golf course. View numbers refer
// to the Chillicothe landscapes, camera (-17.94, -264.31). Offsets estimated
// against the existing surveyed walk, apron and the terrain low points.
import { Color } from 'three';
import { withMohawkApproach } from './mohawk-approach.js';
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { MAT } from './houses.js';
import { frontage } from './neighborhood-photo-fits.js';

const { bush, bed, sash, picture, lamp, drain, door, porch, garage } = frontage;
const source = 'fairway-course-verge';
const paint = hex => new Color(hex).toArray();
const limestone = ['#bdbab0','#e5dfce','#a8a49d','#ded9d1','#c7c2bd','#b6aea1','#e5e2df'].map(paint);
const gravel = paint('#8e887c');

// Follow the bottom of the existing swale. Its mouth is on the course
// side of the walk, east of the camera. Width tapers under the trees.
const run = [[5.8,-255.04,1.48],[.9,-251.26,2.22],[-1.1,-245.8,2.15],[-.57,-240.1,1.98],
  [1.3,-236.6,1.76],[4.1,-232.2,1.69],[5.05,-227.65,1.23]];
const normals = run.map((_,i) => {
  const [ax,az]=run[Math.max(0,i-1)], [bx,bz]=run[Math.min(i+1,run.length-1)];
  const n=Math.hypot(bx-ax,bz-az);
  return [(bz-az)/n,(ax-bx)/n];
});
const reaches = run.slice(1).map(([x,z],i)=>({
  type:'dale-detail', source, views:[114], reach:i, x:(x+run[i][0])/2, z:(z+run[i][1])/2,
}));

function frontageFit(b) {
  if (![264,265,269].includes(b.id) || b.kind !== 'house' || b.fit?.streetReference
    || !b.poly?.some(([x,z])=>x > -62 && x < 0 && z > -338 && z < -280)) return b;
  // The duplex doors generated two mailboxes in nearly the same spot.
  const fit = { ...b.fit, mailbox:false };
  if (b.id !== 265) return { ...b,fit };
  // 0115–0116 look across the full lawn at the shaded porch. Keep the
  // original measured hip roof, driveway and entry. The garage is on
  // the east return at the end of the drive, concealed in the frontal view.
  fit.outlineWalls = true;
  fit.closeHipSoffits = true;
  fit.openings = 'full';
  fit.features = [
    picture(.103,2.36), sash(.212,1.38), sash(.286,1.38), picture(.39,2.04),
    door(.5,'#493427'),lamp(.53),porch(.322,.669,1.78,'hip',4,{ colour:'#e1dfd0' }),
    picture(.602,2.22),sash(.716,1.27),sash(.789,1.27),picture(.901,2.36),
    garage(.538,5.45,'#d8d4c9','right'),drain(.012),drain(.984),
  ];
  fit.planting = [
    bush(.045,1.67,1.04,'#385136'),bush(.12,1.5,.74,'#56643b'),bush(.195,1.4,.67,'#764637'),
    bed(.264,3.24,1,6,'#e5c584'),bush(.361,1.95,.73,'#687334',2.24),bush(.416,1.35,.84,'#4a582e',2.3),
    bush(.595,1.92,.76,'#536931',2.4),bush(.68,1.56,.73,'#5e723a',2.22),bush(.76,1.92,1.11,'#713a36'),
    bed(.875,3.74,1,6,'#d0a989'),bush(.966,1.47,1,'#374c2b'),
  ];
  return { ...b,fit,style:{...b.style,wallColour:'#895447',roofColour:'#625e59',details:[]} };
}

export function withDaleCorridor(course) {
  course = withMohawkApproach(course);
  const props = course?.surveyedStreetProps ?? [];
  if (!hasChillicotheCivicMap(course) || props.some(p=>p.source===source)
    || !course.frontagePavement?.some(p=>p.id==='fairway-course-walk')
    || !course.buildings?.some(b=>b.id===265 && b.kind==='house'
      && b.driveway?.path?.[0]?.[0]===-20.8 && b.driveway.path[0][1]===-270)) return course;
  return {
    ...course,
    buildings:course.buildings.map(frontageFit),
    surveyedStreetProps:[...props,...reaches,
      { type:'mailbox',brickPier:true,heading:3.129,source,views:[116],x:-16.91,z:-271.2 },
      { type:'mailbox',source,views:[113],x:8.57,z:-271.81,heading:3.129 }],
    // Only the two curbside returns lack laser crown profiles. Leave
    // the three mature crowns across the lawn to the core survey.
    treeCrownProfiles:[...(course.treeCrownProfiles ?? []),
      [-11.5,-275.5,6.817,3,4.1,3.42,22,1.82,'#789245'],
      [35.5,-260.5,12.274,5,5.8,4.89,72,1.92,'#779643']],
  };
}

// Rounded metal letterbox on a brick pier with a projecting concrete sill.
function brickBox(buf, { x,z,heading = Math.PI }, y) {
  const fx=Math.sin(heading), fz=-Math.cos(heading);
  const pt = (u,h,v)=>[x+fz*u+fx*v,y+h,z-fx*u+fz*v];
  const block = (w,d,bottom,top,colour,mat) => {
    const corners=[[w,d],[-w,d],[-w,-d],[w,-d]];
    const cap=corners.map(([u,v])=>pt(u,top,v));
    for (let i=0;i<4;i++){
      const [u,v]=corners[i],j=(i+1)%4,[a,b]=corners[j];
      const len=Math.hypot(u-a,v-b);
      buf.face([pt(a,bottom,b),pt(u,bottom,v),cap[i],cap[j]],paint(colour),mat,
        [[0,bottom],[len,bottom],[len,top],[0,top]]);
    }
    buf.face(cap.reverse(),paint(colour),mat);
  };
  block(.258,.321,-.11,.071,'#bdb6ab',MAT.CONCRETE);
  block(.211,.273,.071,1.01,'#99503d',MAT.BRICK);
  block(.224,.285,1.01,1.09,'#773f32',MAT.BRICK);
  const profile = [[-.14,1.09],[.14,1.09]];
  for(let i=0;i<=8;i++)profile.push([.14*Math.cos(i*Math.PI/8),1.241+.14*Math.sin(i*Math.PI/8)]);
  const cap=v=>profile.map(([u,h])=>pt(u,h,v));
  const front=cap(.327),back=cap(-.264),iron=paint('#31373c');
  for(let i=1;i<front.length;i++) {
    const j=(i+1)%front.length;
    buf.face([front[i],back[i],back[j],front[j]],iron,MAT.METAL);
  }
  buf.face(back.reverse(),iron,MAT.METAL);
  buf.face(front,paint('#12171c'),MAT.METAL);
  buf.face(profile.map(([u,h])=>pt(u*.92,1.24+(h-1.24)*.933,.331)),iron,MAT.METAL);
  buf.face([pt(-.039,1.31,.333),pt(.039,1.31,.333),pt(.039,1.338,.333),pt(-.039,1.338,.333)],
    paint('#bbb6ae'),MAT.METAL);
}

// Continuous banks, tiled in short reaches. Shared station endpoints
// prevent cracks. A seeded scattering of low angular rocks keeps the
// walk and play surfaces unchanged and tile rebuilds identical.
function bank(buf,world,i) {
  const [x,z,w]=run[i], [a,b,d]=run[i+1];
  const rows=Math.ceil(Math.hypot(a-x,b-z)/.37);
  const [nx,nz]=normals[i], [mx,mz]=normals[i+1];
  const vertex=(t,u,h)=>{
    const width=(w+(d-w)*t)*u;
    const px=x+(a-x)*t+width*(nx+(mx-nx)*t), pz=z+(b-z)*t+width*(nz+(mz-nz)*t);
    return [px,world.terrainHeightAt(px,pz)+h,pz];
  };
  let seed=73831+i;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let k=0;k<rows;k++){
    const t=k/rows,next=(k+1)/rows;
    const base=[vertex(t,-.45,.027),vertex(next,-.45,.027),vertex(next,.45,.027),vertex(t,.45,.027)];
    buf.face(base,gravel,MAT.GRAVEL,base.map(([px,,pz])=>[px,pz]));
    const count=Math.round((w+(d-w)*t)/.33);
    for(let col=0;col<count;col++){
      const u=(col+.32+rand()*.36)/count-.5,v=t+(.27+rand()*.46)/rows;
      const du=(.46+rand()*.28)/count,dv=(.49+rand()*.28)/rows;
      const foot=[vertex(v-dv,u-.75*du,.008),vertex(v+dv*.81,u-du,.008),
        vertex(v+dv,u+.83*du,.008),vertex(v-dv*.92,u+du,.008)];
      const peak=vertex(v+dv*(rand()-.5),u+du*(rand()-.5),.071+rand()*.109);
      const colour=limestone[Math.floor(rand()*limestone.length)];
      if (rand() < .34) {
        // Larger pieces have a split ridge and two sloped flanks.
        const end=vertex(v+.59*dv,u+du*(rand()-.5),.07+rand()*.074);
        const start=vertex(v-.53*dv,u+du*(rand()-.5),.08+rand()*.092);
        buf.face([foot[0],foot[1],end,start],colour,MAT.PLAIN);
        buf.face([foot[1],foot[2],end],colour,MAT.PLAIN);
        buf.face([foot[2],foot[3],start,end],colour,MAT.PLAIN);
        buf.face([foot[3],foot[0],start],colour,MAT.PLAIN);
      } else {
        for(let n=0;n<4;n++)buf.face([foot[n],foot[(n+1)%4],peak],colour,MAT.PLAIN);
      }
    }
  }
}

export function buildDaleDetail(buf,world,item) {
  if (item.reach != null) bank(buf,world,item.reach);
  else brickBox(buf,item,world.heightAt(item.x,item.z));
}
