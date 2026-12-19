// West Mohawk at Tomahawk, plus the open strip up to MO 190. Numbers
// refer to the Chillicothe landscape crops. Pole spacing between cameras,
// the screened part of the porch and the rear door are estimates.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { frontage } from './neighborhood-photo-fits.js';

const source = 'mohawk-road-approach';
const { siding, sash, drain, porch, door, lamp, bed, bush } = frontage;
const dark = '#2d3236';
// The closest viewpoint is across the grass junction, outside the
// 39 m near-frontage survey. Treat 0124, 0470 and 0471 as distant views.
function fitRanch(b) {
  if (b.id!==38 || b.kind!=='house' || b.venue || b.style?.source==='seen' || b.fit?.streetReference
    || b.poly?.[0]?.[0]!==-144.7 || b.poly[0][1]!==-1048.2 || b.poly[2]?.[0]!==-152.9) return b;
  // East-facing long wall. From Mohawk the north gable reads as a
  // tight group of three openings flanked by almost-black shutters.
  const features = [
    sash(.305,1.23,dark),sash(.415,1.17,dark),sash(.527,.96,dark),
    door(.645,'#645348'),lamp(.686),sash(.763,1.18,dark),sash(.9,1.46,dark),
    porch(.592,.968,1.77,'shed',4,{railing:[.02,.75],stepAt:.85,deckColour:'#a58661',colour:'#bfaa86'}),
    sash(.337,.96,dark,.84,1.27,'right'),sash(.5,.96,null,.84,1.27,'right'),
    sash(.663,.96,dark,.84,1.27,'right'),drain(.015),drain(.976),
    door(.48,'#e5e6df',.94,'left'),sash(.17,1.2,null,.89,1.17,'back'),sash(.55,1.04,null,.89,1.17,'back'),
  ];
  const planting=[bush(.545,.97,.52),bed(.598,1.54,.88,3,'#c39164',2.12)];
  return {
    ...b,
    style:{...b.style,...siding('#ecece4','#6b7276','#e4e5d9'),roof:'gable',roofMaterial:'metal',
      garage:{type:'none',doors:0},wall2:null,porch:'none',source:'seen'},
    fit:{...b.fit,outlineWalls:true,openings:'full',features,planting,
      foundation:{height:.23,material:'concrete',colour:'#bab5ad'}},
  };
}

function fixtures() {
  const result=[];
  function line(views,pts,prev=null) {
    for (let i=0;i<pts.length;i++) {
      const [x,z]=pts[i], [ax,az]=pts[Math.max(i-1,0)], [bx,bz]=pts[Math.min(i+1,pts.length-1)];
      const heading=Math.atan2(bx-ax,az-bz);
      prev={type:'pole',source,views,x,z,heading,prev};
      result.push(prev);
    }
  }
  // 0472 shows the crossarm above the STOP sign. 0123 looks back along
  // the same line from the diagonal signal span. Don't double its poles.
  line([469,471,472,123],[
    [-194.5,-1075.6],[-152.2,-1075.1],[-107.5,-1074.5],[-63.5,-1075.24],
    [-21.1,-1076.23],[22.2,-1077.4],[63.8,-1078.65],
  ]);
  const junction = result.find(p=>p.x===-107.5 && p.z===-1074.5);
  line([124,470,471],[[-119.45,-1061.6],[-119.57,-1018.8]],junction);
  // The highway luminaires are on their own metal shafts on the south
  // shoulder. Their heads face north. Pool lights use the same headings.
  for(const [x,z,heading] of [
    [-115.31,-1106.5,-.021],[-72.61,-1106.26,.038],[-30.4,-1104.72,.04],
    [12.2,-1103.02,.04],[55.04,-1099.31,.1],[92.22,-1095.58,.1],
  ]) result.push({type:'light',source,views:[122,123,579,580,581],x,z,heading});
  return result;
}

export function withMohawkApproach(course) {
  if (!hasChillicotheCivicMap(course) || course.surveyedStreetProps?.some(p=>p.source===source)) return course;
  // Don't reuse this fit on a partial tile or if a new alignment moves
  // the road underneath the planted verge.
  const match=(id,x,z,a,b)=>course.roads?.some(r=>r.id===id && r.pts?.[0]?.[0]===x
    && r.pts[0][1]===z && r.pts.at(-1)[0]===a && r.pts.at(-1)[1]===b);
  if (!match(18569997,-126.5,-1068.2,104.5,-1104.3)
    || !match(18570528,104.5,-1104.3,-126.7,-1116.6)
    || !match(18570684,-126.5,-1068.2,-126.7,-1116.6)) return course;
  return {
    ...course,
    surveyedStreetProps:[...(course.surveyedStreetProps ?? []),...fixtures()],
    // The isolated high return exactly matches the timber pole in 0472.
    // Only remove that height/radius combination. The large lawn tree in
    // 0470 is a separate return south of the intersection.
    photoTreeExclusions:[...(course.photoTreeExclusions ?? []),[-107.5,-1074.5,8.303,2]],
    treeCrownProfiles:[...(course.treeCrownProfiles ?? []),[-110.5,-1058.5,10.659,5,5.37,4.74,57,1.85,'#506936']],
    mownLawns:[...(course.mownLawns ?? []),{bounds:[-121,-1104,80,-1071.5],spacing:2.86},
      {bounds:[-151,-1063,-95,-1037],spacing:1.75}],
    buildings:(course.buildings ?? []).map(fitRanch),
  };
}
