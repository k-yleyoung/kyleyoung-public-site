// Fairway at North Washington. June/April Chillicothe Street References
// 3929, 3932–33, 3872, 3874, 3876, with 2023 MSDIS and 2024 NAIP aerials.
// All offsets are in the same UTM east/south metres as the existing tees.
import { hasChillicotheCivicMap } from './civic-geometry.js';

const source = 'club-verge';
const marker = { type:'club-marker', source, x:223.35, z:-253.28, heading:1.09, views:[3933,3872] };
const piers = [-1.44,1.44];
// The small warning post and access lid are in front of the two piers in 3933.
const warningPost = [228.45,-254.45];
const accessLid = [228.96,-258.82];
const offset = ({x,z,heading},u,v=0) => [
  x + u*Math.cos(heading) + v*Math.sin(heading),
  z + u*Math.sin(heading) - v*Math.cos(heading),
];

// Narrow conifers along the grass strip behind the rear tee. Keep all
// five in the gaps between the curb and the playable part of the hole.
const cedars = [
  [196.5,-262.5,4.78,1.07,1],[198.75,-262.5,4.15,.88,1],
  [201,-262.5,4.9,1.05,1],[203.25,-262.5,4.63,.96,1],[205.75,-262.5,3.98,.89,1],
];
// Retain the measured stems with their original multi-echo crown profiles.
// In the browser the default clearance would otherwise erase the entire row.
const courseEdge = [
  [219.5,-254.5,10.12,5],[219.5,-241.5,13.63,5.5],
  [219.5,-219.5,14.26,6],[220.5,-194.5,14.64,6],
  [219.5,-149.5,14.94,6],[220.5,-130.5,15.06,6],
];
// The narrow LiDAR peaks follow the wires on the west side. The street
// views show bare grass between the broad crowns and the carriageway.
const poleReturns = [
  [227.5,-250.5,17.25,2],[228.5,-229.5,10.21,2],[226.5,-174.5,15.72,2],
  [227.5,-168.5,11.25,2],[226.5,-159.5,8.63,2],[225.5,-99.5,11.53,3],
  [225.5,-78.5,10.48,2],[225.5,-19.5,13.67,3],[225.5,4.5,9.39,2],[226.5,41.5,8.51,2],
];
const line = [[227.54,-250.39],[226.78,-174.23],[225.82,-99.43],[225.41,-19.52],[226.53,56.74]];
function furnishings() {
  const props=[marker];
  let prev=null;
  for(const [i,[x,z]] of line.entries()){
    const [a,b]=line[Math.max(0,i-1)], [c,d]=line[Math.min(i+1,line.length-1)];
    const pole={type:'pole',source,x,z,heading:Math.atan2(c-a,b-d),prev,views:[3872,3876,3932,3933]};
    if(!i) pole.detail='service loops';
    props.push(pole,{type:'light',source,x,z,heading:1.58,mount:'pole',views:[3876,3933]});
    prev=pole;
  }
  return props;
}

export function fitClubVerges(course) {
  if (!hasChillicotheCivicMap(course) || course.surveyedStreetProps?.some(p=>p.source===source)) return;
  const club=course.buildings?.find(b=>b.id===382 && b.kind==='clubhouse' &&
    b.poly?.[0]?.[0]===115.4 && b.poly[0][1]===179.3);
  const edge=course.roads?.find(r=>r.id===550181770 && r.a===209 && r.b===186 && r.width===18.6);
  const corner=course.roads?.find(r=>r.id===18570550 && r.a===186 && r.b===187 && r.width===7.5);
  if (!club || !edge || !corner || edge.sidewalkPaths || edge.utilityPoles || corner.sidewalkPaths) return;

  // The paved path seen from the road is the winding cart path farther
  // west. There is no second concrete walk on the grass under the wires.
  course.roads=course.roads.map(r=>r===edge?{...r,sidewalk:'right',poles:false,lights:false}:
    r===corner?{...r,sidewalk:'none'}:r);
  course.frontageGrass=[...(course.frontageGrass??[]),
    {sections:[[[227.8,-264.3],[233.9,-264.3]],[[230.44,47],[236.54,47]]]},
    {sections:[[[135,-264.55],[135,-261.62]],[[232.5,-265.8],[232.5,-262.87]]]},
  ];
  course.mownLawns=[...(course.mownLawns??[]),{bounds:[190,-265.8,233.9,-260],spacing:1.13},
    {bounds:[226,-265.44,237.6,48.6],spacing:1.29}];
  course.photoTreeExclusions=[...(course.photoTreeExclusions??[]),...poleReturns];
  course.photoTrees=[...(course.photoTrees??[]),...cedars];
  course.treeSpecies=[...(course.treeSpecies??[]),...cedars.map(([x,z])=>[x,z,'red-cedar'])];
  course.fairwayMarginTrees=[...(course.fairwayMarginTrees??[]),...courseEdge,...cedars];
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...furnishings()];

  // The beam sits below head height. The two pier bases project beyond it.
  const solid=(u,w,d)=>({id:club.id,poly:[offset(marker,u-w,-d),offset(marker,u+w,-d),
    offset(marker,u+w,d),offset(marker,u-w,d)]});
  const [x,z]=warningPost;
  const clubMarkerSolids=[...piers.map(u=>solid(u,.435,.435)),solid(0,1.1,.09),
    {id:club.id,poly:[[x-.09,z-.09],[x+.09,z-.09],[x+.09,z+.09],[x-.09,z+.09]]}];
  course.buildings=course.buildings.map(b=>b===club?{...b,clubMarkerSolids}:b);
}

// The low masonry gateway has two square capstones and round, pale badges.
// No lettering is legible in either view. The cap elevations share one
// datum while the feet follow the ground under each pier.
export function buildClubMarker(buf,it,ground,mat,lin,box) {
  const caps=piers.map(u=>ground(...offset(it,u)));
  const top=Math.max(...caps)+1.39;
  const brick=lin('#894e38'), limestone=lin('#beb8a5'), iron=lin('#51493f');
  const block=(u,v,y,w,h,d,colour,material)=>{
    const [x,z]=offset(it,u,v);
    box(buf,x,y,z,w,h,d,it.heading,colour,material);
  };
  for(const [i,u] of piers.entries()){
    const foot=caps[i];
    block(u,0,foot-.16,.87,.26,.87,limestone,mat.CONCRETE);
    block(u,0,foot+.088,.70,top-foot-.16,.7,brick,mat.BRICK);
    block(u,0,top-.076,.77,.061,.77,iron,mat.CONCRETE);
    block(u,0,top-.015,.87,.084,.87,limestone,mat.CONCRETE);
    const disc=(r,out,shade)=>{
      const circle=Array.from({length:16},(_,n)=>{
        const t=n*Math.PI/8,[x,z]=offset(it,u+r*Math.cos(t),out);
        return [x,foot+.565+r*Math.sin(t),z];
      });
      buf.face(circle.reverse(),shade,mat.PLAIN);
    };
    disc(.249,.356,lin('#273c5b'));
    disc(.215,.36,lin('#e1decf'));
    disc(.167,.364,lin('#798e9f'));
    disc(.143,.368,lin('#dde0d7'));
    const [x,z]=offset(it,u,.37);
    box(buf,x,foot+.463,z,.019,.2,.017,it.heading,iron,mat.METAL);
    block(u+.055,.371,foot+.59,.103,.072,.017,lin('#536283'),mat.PLAIN);
  }
  block(0,0,top-.233,2.2,.142,.158,iron,mat.METAL);
  block(0,0,top-.091,2.2,.03,.179,limestone,mat.METAL);
  // Bare planting bed below the span and two low uplights.
  for(let i=-4;i<=4;i++){
    const u=i*.25, depth=1.6-.046*i*i;
    block(u,0,ground(...offset(it,u))-.056,.253,.083,depth,lin('#896d51'),mat.PLAIN);
  }
  for(const u of [-.93,.93]){
    const y=ground(...offset(it,u,.39));
    block(u,.39,y+.018,.127,.116,.17,iron,mat.METAL);
    block(u,.39,y+.134,.097,.008,.136,limestone,mat.PLAIN);
  }

  const [px,pz]=warningPost, y=ground(px,pz);
  box(buf,px,y-.04,pz,.146,.72,.146,.19,lin('#c8c5b0'),mat.METAL);
  box(buf,px,y+.68,pz,.147,.083,.147,.19,lin('#bf733d'),mat.PLAIN);
  box(buf,px,y+.763,pz,.148,.065,.148,.19,lin('#e4dfcc'),mat.METAL);
  const [cx,cz]=accessLid;
  for(const [r,lift,colour] of [[.54,.027,lin('#aba79a')],[.41,.034,lin('#6f7069')]]){
    const ring=Array.from({length:16},(_,i)=>{
      const a=i*Math.PI/8, x=cx+r*Math.cos(a), z=cz-r*Math.sin(a);
      return [x,ground(x,z)+lift,z];
    });
    buf.face(ring,colour,mat.PLAIN);
  }
}
