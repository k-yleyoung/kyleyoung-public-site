// The 2023 Missouri ortho shows these roofs and the surrounding yards.
// Nearby Street References provide neighbourhood colours and trim only.
// None have a clear frontal view in the collection. Window patterns,
// finishes and short paths under tree cover are estimates.
import {hasChillicotheCivicMap} from './civic-geometry.js';
import {frontage} from './neighborhood-photo-fits.js';

const {white,cream,brick,siding,garage,sash,door,picture,porch,bed,bush,drain,lamp}=frontage;
const slab=(path,widths)=>({material:'concrete',path,widths});
const walk=path=>slab(path,path.map(()=>1.06));
const lots=new Map([
  // Behind the West Mohawk ranch. The very bright south roof slope and
  // short gable suggest a metal workshop. Grass runs between the buildings.
  // The centre entry remains playable, with no additional driveway.
  [50,{
    anchor:[-56.4,-1012],context:[3582,3583,3584,3585],
    style:{...siding('#d9d3c5','#c7c9c7','#f2eee5'),roofMaterial:'metal',metalPanelWidth:.48},
    features:[drain(.018),sash(.169,1.18,null,1.18,.91),sash(.328,1.18,null,1.18,.91),
      door(.504,'#5b645d',1.15),lamp(.589),{...garage(.784,2.94,white),panels:[4,5],h:2.1},drain(.981),
      ...['left','right'].flatMap(face=>[
        {kind:'gable-vent',face,u:face==='left' ? .457 : .543,y:2.63,w:.65,h:.39,shape:'rect'},
        sash(.393,1.24,null,1.24,.81,face),sash(.612,1.24,null,1.24,.81,face),
      ]),drain(.023,'back'),drain(.975,'back')],
    blankFaces:['back'],planting:[bush(.069,.96,.64,'#4c602e'),bush(.195,1.18,.7,'#536730')],
    grass:[-60,-1028,-42,-1001],
  }],
  // Tomahawk. The driveway terminates at the north end of the hip.
  // Keep the original playable rear entry and its small concrete pad.
  [82,{
    anchor:[-107.4,-927.4],context:[3422,3426],
    style:brick('#966a53','#53625f',cream),
    driveway:slab([[-122.22,-926.1],[-117.69,-926.06],[-112.53,-925.71],[-107.49,-924.43]],[6.32,5.36,5.21,5.93]),
    entryWalks:[walk([[-109.75,-922.6],[-109.71,-919.16],[-108.41,-919.18]]),
      slab([[-96.64,-919.04],[-93.74,-919.12]],[5.88,5.9])],
    features:[garage(.163,5.07,'#e7e2d6'),lamp(.316),door(.431,'#3b4a43'),lamp(.383),
      porch(.364,.519,1.47,'shed',2,{roofRise:.42,colour:cream}),
      picture(.61,2.39),sash(.792,1.14,'#424a41'),sash(.91,1.14,'#424a41'),
      drain(.018),drain(.979),door(.706,cream,.84,'back'),lamp(.641,'back'),
      picture(.482,2.2,.72,1.32,'back'),sash(.173,1.21,null,.9,1.23,'back')],
    planting:[bed(.62,3.05,.91,5,'#bd8661'),bush(.77,1.42,.92),bush(.91,1.63,.86,'#465d2e')],
    grass:[-120.5,-931,-107.55,-905],
  }],
  // Adam. Three small gables interrupt the warmer roof above a long
  // facade. Leave the lower southern hip clear of the dormers.
  [94,{
    anchor:[-8.6,-883.1],context:[3393,3395,3396,3397],
    style:siding('#c8b698','#987857'),
    driveway:slab([[-22.13,-888.09],[-18.54,-887.94],[-15.52,-887.2],[-11.68,-886.9],[-8.67,-886.69]],
      [6.44,5.66,6.82,7.29,7.08]),
    entryWalks:[walk([[-11.7,-890.09],[-11.47,-895.51],[-9.42,-895.46]]),
      slab([[2.46,-894.82],[6.86,-894.61]],[4.39,4.39])],
    features:[...[.097,.302,.505].map(u=>({kind:'dormer',u,w:1.91,style:'gable',setback:.84,
        projectingCasing:true,colour:'#e1d6bc',wallHeight:1.21})),
      sash(.097,1.26,'#434135',.73,1.54),sash(.505,1.26,'#434135',.73,1.54),
      door(.297,'#523d2f'),lamp(.353),porch(.199,.396,1.54,'shed',2,{roofRise:.55,postWidth:.18}),
      garage(.836,4.78,cream),lamp(.694),drain(.016),drain(.651),drain(.988),
      sash(.31,1.24,null,.94,1.25,'left'),sash(.69,1.24,null,.94,1.25,'left'),
      door(.679,cream,.3,'back'),picture(.521,1.78,.67,1.42,'back')],
    planting:[bush(.058,1.38,.87,'#3d5327'),bush(.149,1.3,.96),bed(.489,2.46,.81,5,'#c48059')],
    grass:[-21.45,-904,-8.7,-880],
  }],
  // Fair. Continue #93's shared drive to the double-bay outbuilding.
  // A central service door keeps the original house interaction intact.
  [95,{
    anchor:[-284.8,-889.8],context:[3554,3558],
    style:siding('#e3e0d5','#6e7a7f'),
    driveway:{...slab([[-294.69,-885.13],[-292.99,-885.12]],[8.96,8.96]),streetEntrance:false},
    features:[garage(.228,3.22,white),garage(.768,3.22,white),door(.492,'#626760',1.2),lamp(.415),
      drain(.019),drain(.98),sash(.286,1.04,null,1.41,.75,'right'),sash(.68,1.04,null,1.41,.75,'right'),
      {kind:'gable-vent',face:'right',u:.5,y:3.27,w:.68,h:.41,shape:'rect'}],
    planting:[],grass:[-304,-889,-282,-876],
  }],
]);

export function fitAdamInfill(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const lawns=[];
  course.buildings=course.buildings.map(b=>{
    const lot=lots.get(b.id);
    if(!lot||b.kind!=='house'||b.venue||b.fit?.features?.length||b.fit?.streetReference||
        !b.roofParts?.length||!b.door||b.entryWalks||b.entryWalk||b.driveways||
        b.poly?.[0]?.[0]!==lot.anchor[0]||b.poly[0][1]!==lot.anchor[1])return b;
    if(lot.grass)lawns.push(lot.grass);
    const style={...b.style,...lot.style,garage:{type:'none',doors:0},wall2:null,porch:'none',
      chimney:'none',details:[],shrubs:'none',shutters:null};
    const fit={...b.fit,outlineWalls:b.id!==94,closeHipSoffits:true,openings:'full',adamContext:lot.context,
      features:lot.features.map(f=>f.kind==='window'?{...f,projectingCasing:true,casingWidth:.064}:f),
      planting:lot.planting,blankFaces:lot.blankFaces??b.fit?.blankFaces};
    return {...b,style,fit,driveway:lot.driveway,entryWalks:lot.entryWalks};
  });
  if(!lawns.length)return;
  course.mownLawns=[...(course.mownLawns??[]),...lawns.map(bounds=>({bounds,spacing:1.54}))];
  course.frontageGrass=[...(course.frontageGrass??[]),...lawns.map(([x,z,a,b])=>({sections:[[[x,z],[x,b]],[[a,z],[a,b]]]}))];
}
