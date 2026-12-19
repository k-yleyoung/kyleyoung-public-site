// Camera rays are from the June residential views. Species, crowns, trunks and
// yard fixtures are estimates. Keep the existing LiDAR tops wherever possible.
const courtTrees = [
  [-395.5,-761.5,4.32,1.81,2.04,1.82,27,1.72],
  [-380.42,-762.52,5.19,2.2,2.32,2.12,9,1.91],
];
const woodcrest = [-682.3,-77.6,12.48,5.62,6.01,5.83,56,2.9];
function ring(x,z,r) {
  return Array.from({length:16},(_,i)=>{
    const a=2*Math.PI*i/16;
    return [x+Math.cos(a)*r,z+Math.sin(a)*r];
  });
}
export function frontageGardens(course,buildings) {
  if (course.features?.parkDriveGoal) return course;
  const views = new Set(buildings.flatMap(b=>b.fit?.streetReference?.views??[]));
  const extra=[],crowns=[],removed=[],lawns=[];
  let roads=course.roads,features=course.features;
  // The street-facing lawns are clear in both views on each block.
  // Keep the large trees on the other side of Alexander.
  if (views.has(567)) removed.push([1120.5,973.5,17.881,5.5],[1120.5,986.5,12.688,5],
    [1124.5,988.5,12.607,4.5],[1121.5,965.5,17.906,5]);
  if (views.has(309)) removed.push([-142.5,1910.5,12.458,6],[-143.5,1893.5,4.018,3]);
  if (views.has(1002)) {
    extra.push(...courtTrees);
    lawns.push({bounds:[-400,-767.5,-393.5,-757.8],spacing:1.6},
      {bounds:[-382.6,-767.5,-373.3,-757.8],spacing:1.49});
  }
  if (views.has(107)) extra.push(woodcrest);
  if (views.has(979)) crowns.push([-43.5,-526.5,10.04,3,4.49,4.18,9,2.09]);
  if (views.has(604)) {
    // 0603/4/5 show one broad crown by the hoop and open lawn up to the entry.
    removed.push([336.5,591.5,10.59,4],[334.5,594.5,10.99,5]);
    crowns.push([354.5,596.5,11.1,6.45,7.31,6.5,12,3.16]);
    features={...features,parkDriveGoal:{type:'park-drive-goal',x:351.9,z:590.6}};
    roads=roads.map(r=>r.id===18570076 && r.pts[0][0]===240.9 ?
      {...r,utilityPoles:[[261.5,590.9],[294.5,590.3],[327.9,589.3,'service loops'],[358,589.3]]}:r);
  }
  return {...course,features,roads,mownLawns:[...(course.mownLawns??[]),...lawns],
    photoTrees:[...(course.photoTrees??[]), ...extra.map(([x,z,h,r])=>[x,z,h,r,0])],
    treeCrownProfiles:[...(course.treeCrownProfiles??[]),...crowns,...extra],
    photoTreeExclusions:[...(course.photoTreeExclusions??[]),...removed]};
}

export function ringBeds(b) {
  if(b.id!==135 || b.fit?.gardenBeds?.length || !b.fit?.streetReference?.views?.includes(1002)) return b;
  const beds=courtTrees.map(([x,z])=>({poly:ring(x,z,.73),cover:'mulch',edge:'stone',edgeWidth:.08,edgeHeight:.054}));
  return {...b,fit:{...b.fit,gardenBeds:[...(b.fit.gardenBeds??[]),...beds]}};
}

// Park Avenue portable goal, viewed obliquely across the concrete drive.
// Dimensions in metres. Separated steel frame, target, hoop and braided net.
export function drivewayGoal(buf,world,it,box,mat,paint) {
  const {x,z}=it,y=world.heightAt(x,z);
  // Existing courts face west. Rotate the entire frame and net about
  // the foot of the post when a surveyed driveway faces another way.
  if (Number.isFinite(it.heading)) {
    const out=buf, c=-Math.sin(it.heading), s=Math.cos(it.heading);
    const rotate=([a,b,d])=>[x+c*(a-x)-s*(d-z),b,z+s*(a-x)+c*(d-z)];
    buf={face:(points,...args)=>out.face(points.map(rotate),...args)};
  }
  const steel=paint('#34383b'),white=paint('#e6e4da'),red=paint('#be5129');
  function spar(a,b,r,colour) {
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const length=Math.hypot(dx,dy,dz),flat=Math.hypot(dx,dz);
    const u=flat?[dz/flat,0,-dx/flat]:[1,0,0];
    const v=[dy*u[2]/length,(dz*u[0]-dx*u[2])/length,-dy*u[0]/length];
    const p=(q,s,t)=>q.map((k,j)=>k+r*(s*u[j]+t*v[j]));
    let prev=[1,1];
    for(const pair of [[1,-1],[-1,-1],[-1,1],[1,1]]) {
      buf.face([p(a,...prev),p(b,...prev),p(b,...pair),p(a,...pair)],colour,mat.PLAIN);
      prev=pair;
    }
  }
  box(buf,x,y-.095,z,1.02,.27,.68,0,steel);
  const back=x-.52, rim=back-.32;
  spar([x+.22,y+.17,z],[x-.19,y+3.53,z],.055,steel);
  for(const s of [-1,1]) {
    spar([x+.41,y+.16,z+s*.245],[x+.1,y+1.11,z],.023,steel);
    spar([x-.13,y+2.78,z],[back,y+3.5,z+s*.47],.033,steel);
  }
  box(buf,back,y+2.92,z,.044,.96,1.56,0,paint('#788286'));
  for(const [w,bottom,h,t,c] of [[1.61,2.902,1,.055,steel],[1.45,2.987,.83,.02,white],[.59,3.058,.46,.029,white]]) {
    for(const s of [-1,1]) box(buf,back-.027,y+bottom,z+s*w/2,.026,h,t,0,c);
    for(const dh of [0,h])box(buf,back-.027,y+bottom+dh,z,.026,t,w,0,c);
  }
  box(buf,back-.085,y+3.01,z,.17,.085,.15,0,red);
  const at=(i,level=0)=>{
    const angle=i*Math.PI/10,radius=.235-level*.063;
    return [rim+radius*Math.cos(angle),y+3.05-level*.435,z+radius*Math.sin(angle)];
  };
  for(let i=0;i<20;i++) {
    spar(at(i),at(i+1),.015,red);
    if(i%2===0) for(const s of [-2,2]) spar(at(i),at(i+s,1),.0048,white);
  }
}
