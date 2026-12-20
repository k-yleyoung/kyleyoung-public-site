// 2023 MSDIS leaf-off orthophoto. The four deep lots are beyond the
// street cameras. Roof colours and hardscape follow the overhead view.
// Openings and finishes are interpretations using the neighbouring homes.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { frontage } from './neighborhood-photo-fits.js';

const { cream, white, coal, sash, picture, door, garage, lamp, drain, porch, bush, bed } = frontage;
const upper=(face,...us)=>us.map(u=>sash(u,.96,null,2.98,1.15,face));
const items=new Map();

items.set(56,{
  at:[-699.4,-991.6],roof:'#545e59',brick:'#9b745e',
  features:[
    garage(.689,3.18,cream,'left'),garage(.87,3.18,cream,'left'),lamp(.78,'left'),
    door(.502,'#453936',.56,'left'),lamp(.548,'left'),drain(.976,'left'),
    picture(.222,2.52,.74,1.24,'left'),...upper('left',.157,.287,.504,.69,.868),
    sash(.134,1.28,coal),sash(.307,1.28,coal),picture(.714,2.8),
    ...upper('front',.134,.307,.646,.789),drain(.963),
    picture(.75,2.36,.72,1.37,'back'),sash(.36,1.63,null,.9,1.03,'back'),
    sash(.494,1.56,null,.9,1.05,'right')],
  planting:[bed(.227,6.32,1.28,7,'#a57169'),bush(.605,1.46,.86),bush(.825,1.2,.74)],
  paving:[[[-701.2,-980.66],[-691.1,-985.38],[-681.78,-972.71],[-690.89,-968.76],
    [-698.03,-978.81],[-700.11,-977.98]]],
  lawn:[-719,-1004,-674,-969],
});

items.set(66,{
  at:[-559.9,-972],roof:'#58686e',brick:'#8e6453',
  features:[
    garage(.626,4.73,white),lamp(.755),lamp(.435),door(.483,'#513634'),
    sash(.288,1.77),drain(.214),drain(.763),
    picture(.47,2.59,.7,1.45,'left'),door(.638,'#624132',.45,'left'),lamp(.68,'left'),
    sash(.166,1.33,null,.89,1.02,'left'),sash(.875,.92,null,1.01,.97,'left'),
    ...upper('right',.378,.52,.662),picture(.495,2.62,.79,1.27,'right'),
    sash(.335,1.55,null,.85,1.26,'back'),sash(.632,1.55,null,.85,1.26,'back')],
  planting:[bed(.295,3.96,1.24,5,'#d9b3a7'),bush(.095,1.47,.91)],
  // Narrow walk arcs around the low gable and into the side entry.
  paving:[[[-554,-979.1],[-547,-991.6],[-538.31,-983.87],[-543.9,-971]],
    [[-543.91,-971.01],[-543.29,-972.42],[-542.02,-970.14],[-541.77,-967.68],
     [-542.6,-964.81],[-545.99,-960.52],[-548.85,-959.61],[-549.95,-960.15],
     [-549.28,-961.26],[-548.65,-960.91],[-546.78,-961.6],[-543.7,-965.48],
     [-543.06,-967.86],[-543.28,-969.72]]],
  lawn:[-583,-984,-536,-936],
});

items.set(113,{
  // Follow the three different eaves. A single wall height pierced the low garage roof.
  at:[-692.2,-846.6],outlineWalls:false,roof:'#775949',brick:'#bf9979',
  // Shallow return under the hip between the garage and east corner.
  bay:{w:6.09,d:2.7,c:[-695.08,-845.56],angle:1.327,eave:4.08,ridge:4.86,
    type:'hip',ridgeDir:1.327,datum:230.31},
  features:[
    garage(.115,2.91,'#d9cdbc'),lamp(.204),door(.246,'#334638'),lamp(.288),
    garage(.381,2.91,'#d9cdbc'),drain(.47),picture(.633,2.42),sash(.896,1.53),
    drain(.984),
    picture(.536,2.22,.78,1.34,'right'),sash(.287,.96,null,.9,1.02,'right'),
    sash(.364,1.77,null,.83,1.21,'left'),picture(.494,2.91,.71,1.35,'back')],
  planting:[bed(.629,4.6,1.13,6,'#b48778'),bush(.888,1.54,.85)],
  apron:[[[-704.09,-829.01],[-694.61,-832.53]],[[-704.19,-833.78],[-697.42,-835.87]],
    [[-705.98,-839.01],[-697.56,-841.1]]],
  lawn:[-717,-864,-681,-837],
});

items.set(137,{
  at:[-622.8,-766.3],roof:'#4e5653',brick:'#9b7256',
  features:[
    garage(.856,4.42,cream,'left'),drain(.978,'left'),lamp(.645,'left'),
    door(.699,'#3f3831',.53,'left'),
    picture(.378,2.71,.78,1.36,'left'),sash(.136,1.4,coal,.89,1.12,'left'),
    ...upper('left',.136,.314,.444,.697,.856),sash(.204,1.9),drain(.039),
    picture(.698,2.65),...upper('front',.203,.632,.772),
    porch(.222,.518,1.7,'shed',3,{face:'back'}),door(.369,cream,.31,'back'),
    picture(.71,2.64,.68,1.41,'back'),sash(.542,1.21,null,.88,1.19,'right')],
  planting:[bed(.21,6.6,1.34,8,'#d0b1a2'),bush(.826,1.45,.97)],
  // Flare across the service lane to the west lip of the shared gravel court.
  paving:[[[-626,-784.66],[-615.43,-786.06],[-613.76,-787.7],[-609.49,-787.08],
    [-606.45,-783.08],[-605.11,-776.32],[-608.79,-774],[-614.32,-777.28],[-624.77,-777.75]],
    [[-640.2,-763.19],[-628.14,-765.34],[-627.52,-762.91],[-628.69,-761.95],
     [-628.12,-759.33],[-629.56,-758.04],[-632.75,-758.29],[-636.9,-759.88]]],
  lawn:[-650,-789,-613,-753],
});

export function fitCedarReaches(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const lawns=[],lots=[],aprons=[];
  const buildings=course.buildings.map(b=>{
    const s=items.get(b.id);
    if(!s||b.kind!=='house'||b.fit?.features?.length||b.fit?.reachesAerial||!b.door||
      b.poly?.[0]?.[0]!==s.at[0]||b.poly[0][1]!==s.at[1])return b;
    const source='cedar-reaches';
    for(const poly of s.paving??[])lots.push({source,poly,material:'concrete',driveable:true});
    if(s.apron)aprons.push({source,road:1331559238,kind:'driveway',apron:true,sections:s.apron});
    lawns.push({bounds:s.lawn,spacing:1.41});
    const features=s.features.map(f=>f.kind==='window'?{...f,projectingCasing:true,casingWidth:.06}:f);
    return {...b,style:{...b.style,wallColour:s.brick,wall2:null,roofColour:s.roof,trim:cream,
      garage:{...b.style.garage,type:'none',doors:0},porch:'none',shrubs:'none',shutters:null},
      fit:{outlineWalls:s.outlineWalls??true,...b.fit,...(s.bay&&b.roofParts?{parts:[...b.roofParts,s.bay]}:{}),features,openings:'full',mailbox:false,
        reachesAerial:'MSDIS 2023',planting:s.planting}};
  });
  if(!lawns.length)return;
  course.buildings=buildings;
  course.mownLawns=[...(course.mownLawns??[]),...lawns];
  course.frontagePavement=[...(course.frontagePavement??[]),...aprons];
  course.features={...course.features,surveyedPavement:[...(course.features?.surveyedPavement??[]),...lots]};
}
