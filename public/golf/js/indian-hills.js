// Fair Street 3471 and 3475 and the MSDIS 2023 orthophoto. Keep the GIS
// outline and door. The long wings and parking courts follow the aerial,
// the name on the roadside monument follows the June street photograph.
// The roof pitches, shaded courtyard elevations and vehicles are estimates.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { frame, group } from './north-washington-fronts.js';

const source='indian-hills-frontage';
const cream='#e1ded1', brown='#936952', dark='#4b4034', metal='#746d5d', up=[0,1,0];
const edge=(poly,i)=>frame(poly[i],poly[(i+1)%poly.length]);

// Cross gables intersect on the centre lines. Carry the fascia past the
// returns so the ends read as separate wings when viewed from the road.
function roof(g,f,depth,eave,rise,paint=brown){
  const {L,p}=f, m=L/2;
  for(const u of [-.37,L+.37]){
    g.face([p(u,eave,.43),p(m,eave+rise,.43),p(m,eave+rise,-depth),p(u,eave,-depth)],
      '#a18765','SHINGLE',up);
    g.face([p(u,eave,.43),p(m,eave+rise,.43),p(m,eave+rise-.146,.43),p(u,eave-.146,.43)],
      cream,'METAL',f.n);
  }
  g.face([p(-.36,eave,.17),p(L+.36,eave,.17),p(m,eave+rise,.17)],paint,paint===cream?'SIDING':'BRICK',f.n);
  g.face([p(-.36,eave,-depth),p(L+.36,eave,-depth),p(m,eave+rise,-depth)],
    brown,'BRICK',f.n.map(t=>-t));
}
function pane(g,f,u,w=1.69,y=.76,h=1.41,d=.093,single=false){
  g.quad(f,u-.055,y-.058,w+.11,h+.11,d-.011,cream);
  g.quad(f,u,y,w,h,d,[0,0,.17],'GLASS');
  g.quad(f,u,y+.51*h,w,.033,d+.011,cream);
  if(!single)g.quad(f,u+.5*w-.019,y,.038,h,d+.015,cream);
}
function porch(g,f,u,w,d){
  g.box(f,u,2.77,w,.17,d,d+.1,cream,'METAL',{bottom:true});
  g.quad(f,u,2.63,w,.14,d-.012,dark);
  for(let i=0;i<=Math.ceil(w/3.7);i++)
    g.box(f,u+.11+(w-.33)*i/Math.ceil(w/3.7),-.45,.108,3.23,d-.16,.108,cream,'METAL',{back:true});
}
function entrance(g,f,u,w=1.78){
  g.box(f,u-.09,-.06,w+.18,2.38,.13,.142,cream,'METAL');
  g.quad(f,u,0,w,2.24,.14,dark);
  for(let j=0;j<2;j++){
    const a=u+j*w/2;
    g.quad(f,a+.05,.27,w/2-.094,1.87,.154,[0,0,.16],'GLASS');
    g.box(f,a+w*(j?.04:.44),.84,.036,.32,.25,.112,'#bca783','METAL');
  }
  g.box(f,u-.27,-.36,w+.54,.37,.96,.989,'#b6b0a2','CONCRETE');
}

function elevations(g,poly){
  const centre=edge(poly,24), wing=edge(poly,26), entry=edge(poly,21);
  // Seven tall narrow panes set into the pale siding under the front peak.
  const a=(centre.L-9.58)/2;
  g.quad(centre,a,.21,9.58,2.96,.191,cream,'SIDING');
  g.face([centre.p(a,3.16,.19),centre.p(a,4.12,.19),centre.p(centre.L*.5,5.45,.19),
    centre.p(a+9.58,4.12,.19),centre.p(a+9.58,3.16,.19)],cream,'SIDING',centre.n);
  for(let j=0;j<7;j++)pane(g,centre,a+.24+1.32*j,1.16,.92,1.94,.229,true);
  for(const u of [.11,centre.L-.21])
    g.box(centre,u,-.14,.103,3.24,.18,.19,cream,'METAL');
  entrance(g,entry,8.18);
  porch(g,entry,5.04,9.2,1.75);
  for(const u of [1.15,3.8,12.22,15.45])pane(g,entry,u,1.32);
  const front=frame([-297.17,-795.45],[-297.38,-783.84]);
  roof(g,front,11.2,2.91,1.54,cream);
  porch(g,front,0,front.L,2.26);
  g.box(front,2.72,-.32,6.59,3.22,.05,3.6,brown,'BRICK');
  pane(g,front,6.49,.91,.85,1.55,.122,true);
  // South elevation. Large windows in pairs alternate with single lights
  // below the continuous cream gutter. The end walk turns toward Fair.
  for(let i=0;i<11;i++){
    const u=2.1+i*4.38;
    pane(g,wing,u,i%3===1?.98:2.14,.76,1.51,.091,i%3===1);
    if(i%3===0)g.box(wing,u+2.4,-.79,.098,3.93,.161,.124,cream,'METAL');
  }
  entrance(g,wing,48.26,1.34);
  porch(g,wing,44.92,6.05,2.4);
  porch(g,wing,0,10.84,2.26);
  g.box(wing,0,2.93,wing.L,.192,.39,.42,cream,'METAL',{bottom:true});
  // The aerial fixes the positions of the other wings. Window spacing
  // on the inward elevations follows the cadence of the street facade.
  for(const i of [0,1,2,12,14,18,28,29]){
    const f=edge(poly,i);
    for(let u=1.43;u<f.L-2.3;u+=4.75)pane(g,f,u);
    g.quad(f,0,2.94,f.L,.178,.14,cream);
  }
}

function monument(){
  const at=[-320.45,-764.12],g=group({near:true,at});
  const f=frame([-320.38,-766.75],[-320.51,-761.49]);
  for(const u of [0,4.39]){
    g.box(f,u,-.25,.86,2.57,.43,.86,'#b49972','STONE',{back:true});
    g.box(f,u-.055,2.3,.97,.142,.48,.97,'#d8c19b','STONE',{back:true});
    for(let j=0;j<5;j++)g.quad(f,u,.23+j*.43,.86,.033,.44,'#8b765c');
  }
  g.box(f,.81,.61,3.64,1.46,.18,.36,'#d2bd94','STONE',{back:true});
  g.face([f.p(.82,2.05,.18),f.p(1.52,2.29,.18),f.p(3.69,2.29,.18),f.p(4.43,2.05,.18)],
    '#d2bd94','STONE',f.n);
  g.label(f,.97,1.17,3.31,.61,.21,'Indian Hills','#493428');
  g.label(f,1.43,.87,2.41,.18,.21,'Senior Living','#473930');
  const x=-319.86,z=-754.05;
  g.post(x,z,.114,-.76,11.35,'#c7c3b3','METAL');
  g.post(x,z,.199,11.35,11.54,'#d5af66','METAL');
  const cloth=frame([x,z],[x-.7,z+3.11]);
  for(let i=0;i<13;i++)g.quad(cloth,0,9.55+i*.121,3.18,.121,0,i%2?cream:'#98423f');
  g.quad(cloth,0,10.27,1.31,.85,.025,'#35496b');
  return g.data();
}

function site(poly){
  const shell=group(),far=group({far:true}),near=group({near:true});
  near.walls(poly,-4.9,3.08,brown,'BRICK');
  near.coping(poly,3.08,.18,cream,.136);
  // The far mesh retains the roof silhouette and the west recess.
  far.walls([0,1,2,7,8,12,13,14,15,18,19,20,21,22,24,25,26,27,28,29].map(i=>poly[i]),-4.9,3.08,brown,'BRICK');
  roof(shell,edge(poly,24),65.1,3.07,2.46);
  roof(shell,edge(poly,27),81.65,3.07,2.13);
  roof(shell,frame([-271.06,-808.24],[-271.54,-789.71]),90.85,3.07,2.14);
  roof(shell,frame([-241.35,-735.41],[-227.5,-735.8]),68.13,3.07,2.16);
  roof(shell,frame([-257.9,-726.9],[-236.1,-733.28]),11.6,3.07,1.81);
  roof(shell,frame([-202.8,-792.8],[-189.1,-792.3]),22.2,3.07,1.72);
  // Seal narrow valleys and the two returns between the intersecting roofs.
  near.slab(poly,3.057,'#96816a','SHINGLE');
  elevations(near,poly);
  return {district:'street-view',model:'indian-hills',floorAt:[-298,-785],step:.13,
    groups:[shell.data(),near.data(),far.data(),monument()]};
}

const rectangle=(x,z,a,b)=>[[x,z],[a,z],[a,b],[x,b]];
function courts(course){
  const pads=[];
  const pad=(poly,material='asphalt',extras={})=>pads.push({source,poly,material,...extras});
  const asphalt=(...corners)=>pad(rectangle(...corners),'asphalt',{driveable:true,venueLot:true,colour:'#898787'});
  // Access at both ends plus the central drop-off. Split at the grass
  // strip with the monument and the flag to keep its traction separate.
  asphalt(-322.94,-794.7,-310,-771.14);
  asphalt(-310,-789.8,-304.46,-781.14);
  asphalt(-316.64,-771.14,-310,-757.11);
  asphalt(-316.64,-757.11,-309.91,-748.8);
  asphalt(-322.31,-748.8,-309.91,-734.7);
  asphalt(-322.31,-734.7,-309.91,-712.73);
  asphalt(-309.91,-739.05,-305.44,-717.98);
  pad([[-322.31,-712.73],[-309.91,-712.73],[-316.2,-708.47],[-322.31,-705.86]],
    'asphalt',{driveable:true,venueLot:true});
  pad([[-310,-789.8],[-300.16,-789.1],[-297.34,-786.62],[-298.52,-785.13],[-310,-786.46]],'concrete');
  pad(rectangle(-304.48,-787.13,-302.82,-766.9),'concrete');
  pad(rectangle(-310,-764.43,-305.88,-761.8),'concrete');
  pad(rectangle(-310,-746.08,-296.03,-744.52),'concrete');
  pad([[-309.91,-718.3],[-296.82,-714.06],[-296.98,-712.65],[-309.91,-716.73]],'concrete');
  // The accessible stalls and the walk leading from them to the south doors.
  for(const [x,z,n,dx,dz] of [[-322.75,-791.22,7,5.1,0],[-321.97,-746.85,10,5.23,1.75],[-310.32,-737.58,7,4.78,-1.09]]){
    for(let i=0;i<=n;i++){
      const v=z+i*2.85;
      pad([[x,v],[x+dx,v+dz],[x+dx,v+dz+.106],[x,v+.106]],'stall-paint',
        {colour:i<3&&n===10?'#7999bb':'#cfcbbf'});
    }
  }
  const mouths=[[-330.04,-322.94,-787.4,6.32],[-329.67,-316.64,-762.6,5.82],[-328.77,-322.31,-710.37,7.18]];
  course.frontagePavement=[...(course.frontagePavement??[]),...mouths.map(([x,a,z,w])=>({
    source,road:18569007,kind:'driveway',apron:true,sections:[
      [[x,z-w*.5-1.03],[x,z+w*.5+1.03]],[[x+1.55,z-w*.5],[x+1.55,z+w*.5]],
      [[a+.06,z-w*.5],[a+.06,z+w*.5]],
    ]}))];
  course.features={...course.features,surveyedPavement:[...(course.features?.surveyedPavement??[]),...pads]};
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),
    {type:'light',form:'lot',source,x:-323.54,z:-731.07,heading:0,views:[3475]}];
  course.mownLawns=[...(course.mownLawns??[]),{bounds:[-327.32,-793.2,-323,-764],spacing:1.41},
    {bounds:[-327.1,-757.28,-322.91,-718.98],spacing:1.26}];
  const parked=[
    [94860,-320.2,-781.19,-1.57,'suv',0xe3ded8,'crossover'],
    [94861,-320.2,-778.34,-1.57,'pickup',0xa53d25,'extcab'],
    [94862,-320.2,-775.49,-1.57,'car',0x35414b],
    [94863,-319.39,-738.83,-1.89,'car',0x494d58,'sedan2000'],
    [94864,-319.39,-732.98,-1.89,'suv',0xe9e3d5,'crossover'],
    [94865,-307.96,-725.23,1.36,'pickup',0xbdbbb4,'crewcab'],
    [94866,-307.96,-722.38,1.36,'car',0xe8e7dd],
  ];
  const existing=[...(course.siteParking??[]),...(course.residentialParking??[])];
  course.siteParking=[...(course.siteParking??[]),...parked.filter(([id,x,z])=>
    !existing.some(([other,a,b])=>id===other||Math.hypot(x-a,z-b)<5))];
}

export function fitIndianHills(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const b=course.buildings.find(b=>b.id===138);
  if(!b||b.kind!=='commercial'||b.industrialSite||b.poly?.length!==31||b.poly[24][0]!==-305.8||
    b.poly[25][1]!==-758.8||b.door?.[0]!==-297.77||b.door[1]!==-786.7)return;
  const streetReference={street:'North Fair Street',camera:[-332.41,-783.09],views:[3471,3475]};
  course.buildings=course.buildings.map(item=>item!==b?item:{...b,industrialSite:site(b.poly),
    style:{...b.style,source:'seen'},fit:{...b.fit,streetReference}});
  course.places=course.places?.map(p=>p.name==='StoneBridge Senior Living'&&p.pos?.[0]===-302.2?
    {...p,monument:false}:p);
  courts(course);
}
