// Western edge of the club district. MSDIS 2023 sets the roof and paving
// outlines. The far elevations in Cedar Crest 3528/3530/3533 and Oaklawn
// 112 give context only. Window divisions and obscured returns are estimates.
import {hasChillicotheCivicMap} from './civic-geometry.js';
import {frontage} from './neighborhood-photo-fits.js';
const {cream,white,garage,door,drain,sash,lamp,porch,picture}=frontage;
const roof=(c,w,d,angle,eave,ridge,type='hip')=>({c,w,d,angle,heading:'compass',ridgeDir:angle,continuous:true,eave,ridge,type});
const hedge=(x,z,width,height,colour)=>({kind:'yard-shrub',shape:'clipped',c:[x,z],width,height,colour});
const sites=new Map([
  [188,{anchor:[-698,-574.3],context:[3528,3530,3533],wall:'#a3664a',roof:'#5f6567',
    parts:[roof([-695.47,-568],12.65,10.28,.087,5.1,8.2,'gable'),
      roof([-690.01,-576.76],15.62,8.99,1.658,4.9,7.73,'gable'),
      roof([-690.54,-568.96],8.22,7.36,1.658,5.1,7.69,'gable')],
    features:[garage(.21,5.11,white),garage(.482,2.83,white),lamp(.391),lamp(.601),
      door(.71,'#594032'),sash(.805,1.06),sash(.699,1.35,null,2.89,1.06),drain(.019),drain(.865),
      picture(.119,2.51,.73,1.45,'left'),sash(.122,1.63,null,3.07,1.29,'left'),
      door(.409,'#703f32',.51,'left'),lamp(.363,'left'),lamp(.449,'left'),
      porch(.322,.492,1.58,'gable',2,{face:'left',gableFill:true,postWidth:.193}),
      sash(.411,1.28,null,3.02,1.04,'left'),sash(.695,1.03,null,.71,1.81,'left'),
      sash(.868,1.03,null,.71,1.81,'left'),drain(.988,'left'),
      ...[.23,.53,.816].flatMap(u=>[sash(u,1.47,null,.81,1.29,'right'),sash(u,1.44,null,2.94,1.11,'right')]),
      ...Array.from({length:7},(_,i)=>hedge(-685.82+2.28*i,-568.3+.84*i,2.13,1.56,'#81863c')),
      ...Array.from({length:6},(_,i)=>hedge(-692.32+2.49*i,-559.16+.27*i,2.14,1.53,'#7e8339'))],
    lawn:[-702,-604,-615,-548],
    pad:[[-705.74,-598.68],[-688.56,-597.36],[-677.28,-589.57],[-674,-589.4],[-674,-585.11],
      [-681.58,-583.11],[-682.2,-580.37],[-697.4,-581.55],[-697.04,-585.61],[-706.42,-586.71]]}],
  [226,{anchor:[-687,-457.9],context:[3528,3530],wall:'#c4aa90',roof:'#a49b8f',
    // The two wings straddle the averaged facade direction by roughly 18 degrees.
    parts:[{...roof([-696.27,-462.38],21.85,14.27,.244,7.5,10.3),turned:true},
      {...roof([-686.83,-474.1],15.4,9.05,.879,7.5,9.86),turned:true},
      roof([-692.86,-458.96],6.04,5.01,.53,7.5,8.7)],
    features:[garage(.172,3.15,cream,'right'),garage(.284,3.23,cream,'right'),lamp(.227,'right'),lamp(.084,'right'),
      ...[.083,.177,.281].map(u=>sash(u,1.51,null,3.91,1.47,'right')),
      sash(.296,1.38,null,3.83,1.46),door(.849,'#794834'),lamp(.798),drain(.976),sash(.845,1.74,null,3.49,1.72),
      ...[.517,.651,.765,.891].flatMap(u=>[sash(u,1.39,null,.79,1.62,'right'),
        sash(u,1.35,null,3.77,1.51,'right')]),
      ...[.167,.51,.677,.87].flatMap(u=>[sash(u,1.46,null,.79,1.69,'left'),
        sash(u,1.39,null,3.65,1.56,'left')]),
      drain(.122,'left'),drain(.907,'left'),picture(.395,2.74,.61,1.68,'back'),
      sash(.512,1.51,null,.74,1.78,'back'),sash(.824,1.43,null,.74,1.78,'back')],
    lawn:[-693,-527,-617,-482],
    pad:[[-705.23,-505.33],[-697.48,-505.93],[-687,-503.93],[-687,-499.33],[-693.32,-496.24],
      [-692.81,-492.73],[-682.87,-482.72],[-695.11,-472.75],[-707.84,-480.76],[-710.19,-489.62]]}],
  [291,{anchor:[-598.8,-180.6],context:[112,107],wall:'#a96951',roof:'#514e47',
    parts:[roof([-587.02,-179.82],24.21,12.45,.528,3.9,7),
      roof([-593.21,-182.8],9.5,7.43,.528,3.9,5.85)],
    features:[garage(.177,5.97,cream),lamp(.036),lamp(.319),drain(.015),
      picture(.441,2.74),door(.683,'#514032'),lamp(.643),porch(.591,.779,1.47,'hip',2),
      sash(.881,1.62,'#423d36'),drain(.977),sash(.51,1.21,null,.91,1.26,'right'),
      sash(.804,1.21,null,.91,1.26,'right'),sash(.482,.96,null,1.16,.98,'left'),
      picture(.432,2.44,.76,1.35,'back'),sash(.786,1.39,null,.83,1.28,'back'),
      hedge(-579.94,-171.28,1.57,.79,'#525e2c'),hedge(-576.82,-182.32,1.22,.83,'#4b5926')],
    lawn:[-601,-197,-577,-169],pad:[[-579.17,-179.14],[-578.08,-178.49],[-581.51,-172.3],[-582.76,-173.01]]}],
]);

export function fitClubReaches(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const pads=[],grass=[];
  course.buildings=course.buildings.map(b=>{
    const s=sites.get(b.id);
    if(!s||b.kind!=='house'||b.fit||b.poly?.[0]?.[0]!==s.anchor[0]||b.poly[0][1]!==s.anchor[1])return b;
    if(b.id===291){
      // The existing drive stops 2.5 m short of the bend in Oaklawn.
      course.frontagePavement=[...(course.frontagePavement??[]),
        {road:18569042,kind:'driveway',source:'club-reaches',apron:true,sections:[
          [[-566.71,-164.67],[-571.22,-155.02]],[[-571.07,-165.37],[-574.21,-157.24]]]}];
    }
    pads.push({source:'club-reaches',material:'concrete',poly:s.pad,driveable:true});
    grass.push({bounds:s.lawn,spacing:1.43});
    const style={...b.style,wallColour:s.wall,roofColour:s.roof,trim:cream,garage:{type:'none',doors:0},
      porch:'none',shrubs:'none',chimney:'none',details:[]};
    return {...b,style,fit:{outlineWalls:true,closeHipSoffits:true,parts:s.parts,mailbox:false,openings:'full',
      clubAerial:'MSDIS 2023',contextViews:s.context,features:s.features}};
  });
  if(!pads.length)return;
  course.features={...course.features,surveyedPavement:[...(course.features?.surveyedPavement??[]),...pads]};
  course.mownLawns=[...(course.mownLawns??[]),...grass];
}
