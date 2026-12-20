// Hornet Road public frontage. June Street References 315, 318, 355,
// 3598–3603 and the desktop MSDIS 2023 north-schools ortho. The latter
// places the drive edges, planting rows and stall groups. Crown sizes,
// sign wording behind the camera and individual parked bays are estimates.
import {hasChillicotheCivicMap} from './civic-geometry.js';

const source='north-approach-detail';
const box=(x,z,a,b)=>[[x,z],[a,z],[a,b],[x,b]];
const fixture=(type,x,z,heading,views,extras)=>({type,x,z,heading,views,source,...extras});
const detail=(part,x,z,views)=>fixture('north-approach',x,z,0,views,{part});
const asphalt=(poly,extras)=>({source,poly,material:'asphalt',driveable:true,venueLot:true,...extras});
const walkway=(x,a,z,b)=>({source,road:18570684,kind:'sidewalk',sections:[[ [x,z],[a,z] ],[ [x,b],[a,b] ]]});
const northDrive=966422324;
const cityDrive=966422327;
const roadMatch=(roads,id,a,b,x,z)=>roads.some(r=>r.id===id&&r.a===a&&r.b===b&&r.pts?.[0]?.[0]===x&&r.pts[0][1]===z);

function configureWest(site){
  const {trees,props,pads,paths,lawns,parking}=site;
  props.push(detail('forecourt',-87,-1386,[3599]),detail('wing',-111,-1320,[3598,3599]));
  // The civic layer already owns the pale loop, poles, benches, lights
  // and north lot. Extend its two open ends to the street.
  pads.push(
    asphalt([[-121,-1413.83],[-61.3,-1413.83],[-61.3,-1402.55],[-121,-1402.55]],{colour:'#828384'}),
    asphalt([[-120,-1402.55],[-102,-1402.55],[-108.68,-1393.37],[-115.95,-1394.31]],{colour:'#828384'}),
    asphalt(box(-77.97,-1402.55,-67.85,-1395.45),{colour:'#828384'}),
  );
  // Split in modest square patches so the drape stays local even when
  // the neighbouring street tile hasn't streamed in yet.
  for(let i=0;i<4;i++)pads.push(asphalt(box(-122.54,-1359.9+18*i,-102.05,-1341.9+18*i)));
  pads.push(asphalt([[-116.67,-1287.9],[-107.6,-1287.9],[-107.31,-1284.29],[-106,-1282.8],
    [-116.3,-1282.65],[-119.21,-1282.36],[-117.14,-1284]]));
  paths.push(walkway(-102.05,-100.46,-1359.9,-1288.39));
  paths.push({source,road:18570684,kind:'sidewalk',sections:[
    [[-102.05,-1359.9],[-102.05,-1361.63]],[[-93.62,-1359.9],[-93.64,-1361.55]],
    [[-82,-1359.67],[-82,-1361.4]],[[-78.68,-1359.55],[-78.68,-1361.32]],
  ]});
  props.push(fixture('light',-123.06,-1308.9,0,[3598],{form:'lot'}));
  props.push(fixture('road-sign',-129.43,-1401.25,-1.51,[3599],{post:'square',sign:'guide',text:['HIGH SCHOOL'],arrow:'right'}));
  // The smaller trees on the lawn were invisible to the older height
  // survey. Keep the existing returns near the arts center.
  trees.push(
    [-96.13,-1335.84,4.61,1.69,1.72,1.47,14,1.21,'#42612e'],
    [-96.62,-1313.46,5.28,2.07,2.14,1.87,51,1.34,'#526e31'],
    [-97.61,-1292.57,4.02,1.51,1.63,1.38,14,1.3,'#486d33'],
    [-80.39,-1353.45,3.72,2.05,2.18,1.91,56,1.38,'#506925'],
    [-101.22,-1396.79,4.49,2.11,2.18,1.82,45,1.48,'#3e592b'],
    [-83.81,-1397.21,4.76,2.43,2.28,2.19,126,1.5,'#455e2e'],
    [-88.1,-1375.04,3.87,2.02,2.27,1.79,49,1.49,'#485e2b'],
    [-83.04,-1375.49,4.36,2.38,2.31,2.14,26,1.48,'#4d6734'],
    [-64.31,-1365.05,4.04,1.94,1.89,2.05,67,1.19,'#4a602e'],
    [-125.93,-1347.91,4.64,1.79,1.74,1.52,51,1.42,'#4b6a32'],
  );
  lawns.push({bounds:[-132,-1401,-57,-1285],spacing:2.1});
  const bay=i=>-1357.62+(i+.5)*2.83;
  parking.push(
    [94830,-104.92,bay(3),1.57,'car',0xe9e7e2,'sedan2000'],
    [94831,-104.92,bay(6),1.57,'suv',0x2a3032,'crossover'],
    [94832,-119.83,bay(9),-1.57,'pickup',0xa53229,'extcab'],
    [94833,-104.92,bay(18),1.57,'car',0xe9e7e1],
  );
}

function configureOffice(site){
  const {trees,props,pads,lawns,parking}=site;
  props.push(detail('office',-77.5,-1546,[3600,3601,355]),
    detail('junction',-120,-1521,[355,318,3600]),
    fixture('light',-131.62,-1511.87,-1.52,[318,355,356]),
    fixture('road-sign',-131.69,-1485.38,3.09,[315,3600],{post:'u-channel',sign:'guide',text:['STADIUM'],arrow:'right'}),
    fixture('road-sign',-131.82,-1471.48,2.69,[315,3600],{post:'u-channel',sign:'regulatory',text:['CHILLICOTHE','HIGH SCHOOL','PARKING']}),
    fixture('dale-service',-131.74,-1562.62,-1.57,[3601]),
    fixture('dale-service',-131.21,-1624.41,-1.57,[3603]));
  const concrete={material:'concrete',colour:'#bebbb1',lift:.079};
  pads.push(asphalt([[-134,-1535.7],[-131.58,-1530.87],[-128.34,-1528.32],[-123.23,-1526.45],
    [-98.59,-1526.45],[-98.59,-1515.91],[-124.01,-1515.91],[-129.32,-1514.42],[-132.47,-1511.2],[-134,-1508.91]],concrete),
    asphalt(box(-98.59,-1526.45,-79.49,-1515.91),concrete));
  // Staggered planting behind the administrative wing. Short, upright
  // trees under the skyline in 3601, with one new sapling on the flank.
  for(let i=0;i<12;i++){
    const x=-79.54+i*3.08,z=i%2?-1565.85:-1562.54;
    trees.push([x,z,3.67+i%4*.36,1.23,1.25,1.04,24+i*8,.65,i%2?'#375c32':'#45652a']);
  }
  trees.push([-82.12,-1544.02,3.65,1.27,1.33,1.16,48,1.31,'#78983f'],
    [-84.89,-1531.35,3.94,1.29,1.33,1.16,48,1.36,'#5d802f']);
  lawns.push({bounds:[-132.4,-1594,-34,-1527],spacing:2.23},{bounds:[-132,-1515,-124,-1415],spacing:2.14});
  // schoolLot() in civic-surfaces draws its asphalt independently of
  // streetSurfaceAt. Keep grip through the aisles but exclude the grass
  // islands, including the radiused curbs at the ends of each row.
  const band=(x,z,a,b)=>site.surfaces.push([[[x,z],[a,z]],[[x,b],[a,b]]]);
  let left=-123.7;
  for(const x of [-107,-87,-67,-47,-27]){
    band(left,-1509.65,x-6.1,-1422.5);
    let start=-1509.65;
    const gaps=x===-67?[-1462]:x===-87||x===-47?[-1478.5]:[-1498.6,-1462];
    for(const z of [...gaps,-1431.7]){
      band(x-6.1,start,x+6.1,z-1.72);
      start=z+1.72;
    }
    band(x-6.1,start,x+6.1,-1422.5);
    left=x+6.1;
  }
  band(left,-1507,-8.8,-1422.6);
  band(-115.6,-1422.5,-12.6,-1417.6);
  // These positions sit between the stall lines in civic-surfaces.js.
  const stripe=i=>-1506.8+(i+.5)*2.63;
  parking.push(
    [94834,-89.31,stripe(8),1.57,'car',0x385168],
    [94835,-84.62,stripe(14),-1.57,'suv',0xf1ebe1,'crossover'],
    [94836,-104.56,-1507.7+11.5*2.63,-1.57,'car',0x27272b],
    [94837,-69.64,stripe(22),1.57,'pickup',0xa74b38],
  );
}

export function fitNorthApproachDetail(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length||!course.roads?.length||
      course.surveyedStreetProps?.some(p=>p.source===source))return;
  const {roads,buildings}=course;
  const west=buildings.find(b=>b.id===24&&b.kind==='school'&&b.campusExterior==='high school');
  const office=buildings.find(b=>b.id===10&&b.kind==='school'&&b.campusExterior==='district offices');
  const site={trees:[],props:[],pads:[],paths:[],lawns:[],parking:[],surfaces:[]};
  if(west?.poly?.length===30&&west.poly[7][0]===-91.6&&west.poly[7][1]===-1346.1&&west.poly[3][0]===-54.2&&
      roadMatch(roads,cityDrive,199,276,-136.6,-1409.1)&&roadMatch(roads,18570684,198,199,-135.9,-1278.2))configureWest(site);
  if(office?.poly?.length===4&&office.poly[2][0]===-77.4&&office.poly[2][1]===-1557.8&&office.poly[3][0]===-77.5&&
      office.poly[3][1]===-1534&&roadMatch(roads,northDrive,200,264,-137.6,-1521.5)&&
      roadMatch(roads,18570684,200,201,-137.6,-1521.5))configureOffice(site);
  if(!site.props.length)return;
  const {trees,props,pads,paths,lawns,parking}=site;
  if(site.surfaces.length)course.surveyedRoadSurfaces=[...(course.surveyedRoadSurfaces??[]),...site.surfaces];
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props];
  course.photoTrees=[...(course.photoTrees??[]),...trees.map(t=>[...t.slice(0,4),0])];
  course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...trees];
  course.mownLawns=[...(course.mownLawns??[]),...lawns];
  course.frontagePavement=[...(course.frontagePavement??[]),...paths];
  course.features={...course.features,surveyedPavement:[...(course.features?.surveyedPavement??[]),...pads]};
  const existing=[...(course.siteParking??[]),...(course.residentialParking??[]),...(course.thirdStreetParking??[])];
  course.siteParking=[...(course.siteParking??[]),...parking.filter(([id,x,z])=>!existing.some(([other,a,b])=>id===other||Math.hypot(x-a,z-b)<5))];
}

// One street item per visual group. Paint follows the terrain samples,
// while the office cladding follows the measured, slightly oblique wall.
export function buildNorthApproachDetail(buf,world,it,M){
  const ground=(x,z)=>world.heightAt(x,z);
  const white=[.81,.79,.718],slate=[.022,.03,.037],red=[.44,.051,.036],steel=[.2,.22,.23];
  const face=(pts,c,mat=M.PLAIN,uv)=>buf.face(pts,c,mat,uv);
  function bar(x,z,a,b,width,h,col=white,depth=0){
    const d=Math.hypot(a-x,b-z),k=width*.5/d,dx=(b-z)*k,dz=(x-a)*k,n=Math.ceil(d/2.38);
    const edge=i=>{
      const u=x+(a-x)*i/n,v=z+(b-z)*i/n;
      return [-1,1].map(s=>[u+s*dx,ground(u+s*dx,v+s*dz)+h,v+s*dz]);
    };
    let [l,r]=edge(0);
    for(let i=1;i<=n;i++){
      const [p,q]=edge(i);
      face([l,p,q,r],col);
      if(depth){
        const below=([u,y,v])=>[u,y-depth,v];
        face([l,below(l),below(p),p],col);
        face([r,q,below(q),below(r)],col);
      }
      l=p;r=q;
    }
  }
  if(it.part==='office'){
    // The west elevation is charcoal horizontal metal with three slim
    // glazing strips. Leave the brick corner and the school lettering.
    const y=ground(-55.6,-1534.2)+.37;
    const P=(u,h,e)=>[-77.4-u*.1/23.8-e,y+h,-1557.8+u];
    const panel=(a,b,lo,hi,e,c,m=M.PLAIN)=>face(
      [P(a,lo,e),P(b,lo,e),P(b,hi,e),P(a,hi,e)],c,m,[[0,0],[b-a,0],[b-a,hi-lo],[0,hi-lo]]);
    panel(.01,22.49,-.59,4.74,.044,slate,M.METAL);
    for(let i=0;i<22;i++)panel(.02,22.48,i*.213,i*.213+.024,.062,[.033,.041,.046]);
    panel(.01,22.49,4.56,4.77,.086,[.016,.024,.026],M.METAL);
    for(const u of [3.49,9.82,15.87]){
      panel(u-.53,u+.53,.32,3.04,.081,[.012,.014,.015]);
      panel(u-.458,u+.458,.387,2.968,.098,[0,0,.26],M.GLASS);
      panel(u-.52,u+.52,.32,.386,.108,steel,M.METAL);
    }
  }else if(it.part==='wing'){
    for(let i=0;i<=24;i++){
      const z=-1357.62+i*2.83;
      for(const x of [-122.47,-107.29])bar(x,z,x+5.13,z,.097,.117);
    }
    bar(-122.58,-1359.92,-122.58,-1288.1,.196,.161,[.55,.52,.45],.165);
    bar(-102.03,-1359.92,-102.03,-1288.1,.176,.144,[.54,.51,.44],.149);
    // Short ochre rail over the catch basin, at the bend in 3598.
    const x=-101.81,z=-1355.36;
    bar(x,z,x,z+4.02,.61,.139,[.13,.124,.101]);
    for(let j=0;j<16;j++)bar(x-.3,z+j*.25,x+.3,z+j*.25,.069,.151,steel);
    const yellow=[.68,.404,.089];
    for(let j=0;j<=3;j++)bar(x-.022,z+j*1.34,x+.022,z+j*1.34,.043,1.06,yellow,.97);
    for(const h of [.55,1.07])bar(x,z,x,z+4.02,.047,h,yellow,.05);
  }else if(it.part==='forecourt'){
    // US and state colours on the two existing civic layer shafts.
    for(const [x,z,height,span,national] of [[-85.2,-1384,10.41,2.45,true],[-88.2,-1385.3,9.12,2.22,false]]){
      const top=ground(x,z)+height;
      const p=(u,v)=>[x-.42*u-.15*Math.sin(7*u),top-.19*u*u-span*.56*v,z-u*span];
      for(let i=0;i<8;i++){
        const a=i/8,b=(i+1)/8;
        if(national){
          face([p(a,0),p(b,0),p(b,1),p(a,1)],[1,1,1],M.FLAG,[[a,1],[b,1],[b,0],[a,0]]);
        }else for(let j=0;j<3;j++){
          const lo=j/3,hi=(j+1)/3;
          face([p(a,lo),p(b,lo),p(b,hi),p(a,hi)],[red,white,[.022,.054,.24]][j]);
        }
      }
      if(!national){
        const point=(i,r)=>{const rad=i*Math.PI/6,[a,b,c]=p(.5+r*Math.cos(rad),.5+r*1.78*Math.sin(rad));return [a-.071,b,c]};
        for(let j=0;j<12;j++){
          face([point(j,.108),point(j+1,.108),point(j+1,.133),point(j,.133)],[.027,.046,.204]);
          face([point(j,.108),point(j+1,.108),point(0,0)],[.53,.36,.17]);
        }
      }
    }
    // Follow the two curves beyond the ends of the existing red curb.
    bar(-102.6,-1401.69,-80.01,-1401.69,.21,.147,red,.15);
    bar(-101.3,-1401.54,-107.44,-1398.46,.19,.148,red,.15);
    bar(-80.07,-1401.68,-77.91,-1395.6,.22,.149,red,.15);
    for(const x of [-110.35,-78.65])for(const z of [-1411.76,-1405.9]){
      const sign=z<-1410?-1:1,end=x+1.64*sign;
      bar(x-1.63*sign,z,end,z,.202,.141);
      for(const s of [-1,1])bar(end-1.19*sign,z+s*.47,end,z,.193,.141);
    }
    // Fan of five short stay bays in the western half of the island.
    for(let i=0;i<=5;i++){
      const x=-104.13+i*1.39,z=-1393.37+i*2.41;
      bar(x,z,x+4.44,z-2.57,.102,.147);
    }
  }else if(it.part==='junction'){
    // The westbound exit forks for the two turns onto Hornet Road.
    bar(-130.45,-1521.49,-101,-1521.45,.107,.134,[.73,.503,.086]);
    bar(-124.15,-1526.15,-124.15,-1521.63,.376,.137);
    for(const s of [-1,1]){
      const z=-1523.92;
      bar(-116.35,z,-113.08,z,.206,.143);
      bar(-116.35,z,-116.35,z+s*1.45,.206,.143);
      for(const v of [-1,1])bar(-116.35+v*.435,z+.66*s,-116.35,z+s*1.45,.183,.143);
    }
    const corners=[
      [[-133.86,-1535.5],[-131.58,-1530.87],[-128.34,-1528.32],[-123.23,-1526.45],[-81,-1526.45]],
      [[-133.95,-1509],[-132.47,-1511.2],[-129.32,-1514.42],[-124.01,-1515.91],[-100.51,-1515.91]],
    ];
    for(const edge of corners)for(let j=1;j<edge.length;j++)bar(...edge[j-1],...edge[j],.24,.173,[.55,.55,.49],.17);
  }
}
