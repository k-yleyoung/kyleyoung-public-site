// Shore traced on the Missouri 2023 6-inch orthophoto, MSDIS (CC BY 4.0).
// The height scan records the top of the water. Use its median elevation
// and an estimated, gently sloping bed so reflections and swimming agree.
import { SURFACE } from './config.js';

const bank=[
  [-612.2,-469.6],[-609.8,-471.8],[-603.2,-472.8],[-599.3,-471.9],
  [-595.4,-469.4],[-590.2,-462.7],[-589.1,-456.1],[-589.8,-452.3],
  [-595.3,-445.8],[-598.9,-438.5],[-602.8,-432.7],[-606.3,-424.2],
  [-609.3,-421.8],[-612.3,-423.1],[-620.5,-429.5],[-627.6,-437.4],
  [-626.5,-445.7],[-623.4,-451.8],[-618.8,-458.5],
];
const level=229.5;

function distanceToBank(x,z){
  let nearest=Infinity;
  for(let i=0,j=bank.length-1;i<bank.length;j=i++){
    const [a,b]=bank[i], [c,d]=bank[j], dx=c-a,dz=d-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
    nearest=Math.min(nearest,(x-a-t*dx)**2+(z-b-t*dz)**2);
  }
  return Math.sqrt(nearest);
}

export function fitCedarPond(course,land,contains,heights){
  const s=course.surface, g=course.height?.outer;
  if(!land||!heights||!course.water?.length||!course.features?.water||!course.waterLevels||
    !s||s.cell!==1||!g||g.cell!==2||course.origin?.e!==452450||course.origin?.n!==4406715||
    !course.buildings?.some(b=>b.id===226&&b.poly?.[0]?.[0]===-687)||
    course.water.some(w=>w.poly&&contains(-608,-448,w.poly)))return;
  const {min,scale}=course.height;
  const sample=(x,z)=>g.offset+((z-g.z0)/g.cell)*g.w+(x-g.x0)/g.cell;
  const at=(x,z)=>(z-s.z0)*s.w+x-s.x0;
  if(s.x0>-633||s.z0>-478||s.x0+s.w<-584||s.z0+s.h<-416||
    g.x0>-634||g.z0>-478||g.x0+g.w*g.cell<-584||g.z0+g.h*g.cell<-416||
    heights.length<g.offset+g.w*g.h||land.length<s.w*s.h||
    !(Math.abs(min+scale*heights[sample(-608,-448)]-level)<.35))return;

  // Work in the outer atlas only. Leave any replacement street, building
  // or more recent body of water intact if the source map changes.
  const cells=[];
  for(let z=-473;z<-421;z++)for(let x=-628;x<-589;x++){
    if(!contains(x+.5,z+.5,bank))continue;
    const i=at(x,z);
    if(land[i]!==SURFACE.ROUGH)return;
    cells.push(i);
  }
  for(const i of cells)land[i]=SURFACE.WATER;
  for(let z=-476;z<=-418;z+=2)for(let x=-632;x<=-586;x+=2){
    const k=sample(x,z),d=distanceToBank(x,z);
    if(contains(x,z,bank)){
      heights[k]=Math.round((level-Math.min(1.9,.21*d)-min)/scale);
    }else if(d<3){
      const lip=level+.16*Math.min(1,d)*(1-d/3);
      heights[k]=Math.max(heights[k],Math.round((lip-min)/scale));
    }
  }
  course.water=[...course.water,{kind:'pond',poly:bank,level,inner:false}];
  course.features={...course.features,water:[...course.features.water,bank]};
  course.waterLevels=[...course.waterLevels,level];
}
