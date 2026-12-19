// June 2026 Street References, Mohawk to Short. The driveways on the west
// serve paired homes. On the east the parking courts serve three buildings each.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';
import { hasChillicotheCivicMap } from './civic-geometry.js';

const { white, cream, brick, siding, sash, door, garage, lamp, drain, porch, bed, bush, cladding } = frontage;
const homes = new Map();
function record(id, anchor, camera, views, options) {
  homes.set(id, { anchor, streetReference: { street:'Shawnee Drive', camera, views }, ...options });
}
const drive = (path, widths) => ({ path, widths, material:'concrete' });
const north = [-231.53,-1022.03], first = [-231.21,-982.95], second = [-230.75,-953.36];
const middle = [-230.45,-923.29], south = [-231.18,-892.73], short = [-233.33,-862.25];

record(34,[-264.6,-1043.2],north,[3438],{
  style:siding('#dfdfd6','#696358'),
  driveway:drive([[-261.27,-1063.53],[-261.42,-1058.4],[-261.58,-1052.5],[-261.59,-1051.55]],[3.25,3,3.05,3.05]),
  add:[sash(.21,1.41),door(.5,white),lamp(.55),garage(.844,2.81,white),
    ...[.31,.62].map(u=>sash(u,.95,'#35524b',.83,1.14,'left')),
    ...[.24,.58,.8].map(u=>sash(u,.79,null,1.04,.96,'back')),
    door(.43,white,.91,'back'),drain(.02,'back'),drain(.98,'back')],
  planting:[.11,.39,.76,.9].map((u,i)=>({...bush(u,1.24,.76+i*.1,'#3f5a32'),face:'back'})),
});
record(35,[-206.5,-1038.1],[-235.52,-1065.94],[3434,3577],{
  style:siding('#d6cbb5','#837563'),
  amend:f=>f.kind==='window' && f.face==='front' ? {shutters:'#394d40'}
    : f.kind==='garage-door' ? {colour:white,panels:[4,4]} : null,
  add:[lamp(.78),drain(.018),drain(.984)],
  planting:[bush(.22,.92,.6),bush(.48,.8,.56)],
  driveway:drive([[-228.91,-1036.12],[-223.72,-1036.04],[-218.23,-1035.91],[-215.07,-1035.92]],[8.32,7.42,7.15,7.08]),
});
record(46,[-247.9,-1010.9],[-231.76,-1041.78],[3436,3443,3438],{
  style:siding('#b9c8ce','#706e68'), fit:{blankFaces:['right']},
  amend:f=>f.kind==='door'?{colour:'#344047'}:null,
  add:[sash(.32,.83,null,1.12,.98,'left'),sash(.61,.83,null,1.12,.98,'left'),drain(.016),drain(.984),
    {kind:'board-fence',finish:'panel',height:1.72,colour:'#978875',path:[[-258.3,-1027.9],[-266,-1027.9]]}],
});

export function fitShawneeDrive(course) {
  if (!hasChillicotheCivicMap(course) || !course.buildings?.length) return;
  const applied=new Set();
  course.buildings=course.buildings.map(b=>{
    const site=homes.get(b.id);
    if (!site || b.kind!=='house' || b.venue || b.fit?.streetReference || !b.roofParts?.length ||
        b.poly?.[0]?.[0]!==site.anchor[0] || b.poly[0][1]!==site.anchor[1]) return b;
    const result=applyStreetFit(b,site);
    if (result===b) return b;
    if (b.style.wall2?.where==='gables') result.style.wall2=b.style.wall2;
    applied.add(b.id);
    if (site.driveway) result.driveway=site.driveway;
    if (site.driveways) result.driveways=site.driveways;
    if (site.wing && b.entryWalk && b.door) {
      // Square the final turn with the entrance. The old diagonal cut the sill.
      const [x,z]=b.door, start=b.entryWalk.path[0];
      result.entryWalk=drive([start,[x,start[1]],[x,z]],[1.25,1.25,1.25]);
    }
    return result;
  });
  if (!applied.size) return;
  const props=[];
  let prev=null;
  for(const [id,x,z,view] of [[46,-237.12,-1024.5,3438],[60,-236.3,-991.7,3442],
      [70,-235.89,-961.2,3449],[79,-235.61,-923.14,3453],[99,-235.14,-893.1,3458],[99,-234.3,-852.3,3464]]) {
    if (!applied.has(id)) { prev=null; continue; }
    prev={type:'pole',x,z,heading:Math.PI,prev,id:'shawnee:pole:'+z,views:[view],source:'shawnee'};
    props.push(prev);
  }
  if (applied.has(46)) props.push({type:'hydrant',x:-237.38,z:-1023.18,heading:1.57,views:[3436,3438],source:'shawnee'});
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props];
  const lawns=[
    [34,[-266,-1058,-237,-1029]],[46,[-248,-1029,-236.1,-997]],
    [60,[-246,-997,-235.89,-970]],[70,[-246,-970,-235.53,-941]],
    [79,[-246,-941,-235,-917]],[91,[-246,-917,-234.46,-891]],[99,[-246,-891,-233.99,-850]],
    [55,[-220,-1008,-199,-977]],[80,[-219,-941,-198,-911]],[103,[-217.68,-876,-197,-840]],
  ].filter(([id])=>applied.has(id)).map(([,bounds])=>bounds);
  course.mownLawns=[...(course.mownLawns??[]),...lawns.map(bounds=>({bounds,spacing:1.37}))];
  course.frontageGrass=[...(course.frontageGrass??[]),...lawns.map(([l,t,r,b])=>({sections:[[[l,t],[l,b]],[[r,t],[r,b]]]}))];
}

// Paired lighter gables over dark doors, flanked by recessed porches.
const wood='#644f45';
const canopies=[porch(.15,.278,1.44,'flat',2),porch(.722,.85,1.44,'flat',2)];
for (const [id,anchor,camera,views,path,widths,roofColour] of [
  [60,[-252.6,-974.3],first,[3442,3443,3447],[[-235.05,-983.49],[-240.5,-983.36],[-246.14,-983.15]],[9,8.62,8.59],'#a78666'],
  [70,[-257.7,-965.3],second,[3449,3447,3455],[[-234.91,-954.92],[-240.7,-954.87],[-245.65,-954.7]],[8.8,8.52,8.47],'#9d8062'],
  [79,[-257.3,-937.2],middle,[3453,3448,3455],[[-234.66,-930.2],[-241.19,-928.91],[-245.77,-928.82]],[9.25,8.65,8.8],'#857360'],
  [91,[-257.8,-915.6],south,[3459,3454],[[-234.05,-904.17],[-241.4,-904.2],[-245.84,-904.07]],[8.52,8.07,8.3],'#9b8068'],
]) record(id,anchor,camera,views,{
  style:brick('#9e8064',roofColour,wood),fit:{mailbox:false},
  driveway:drive(path,widths),
  amend:f=>f.kind==='garage-door'?{colour:'#725747',panels:[4,4]}:
    f.kind==='porch'?{colour:wood,depth:1.44,columns:2,postWidth:.116,soffit:true,eaveDrop:.12}:
    f.kind==='window' && f.face!=='front'?{style:'picture-group',panes:[3,2]}:
    f.kind==='door'?{colour:'#544137',glazedPanel:{sill:.55,tint:.36}}:null,
  add:[...(id===79 || id===91?canopies:[]),lamp(.292),lamp(.708),drain(.013),drain(.987)],
  planting:id===60?[bed(.163,1.5,.71,4,'#bf735c',1.91),bed(.845,1.22,.65,3,'#ad6253',1.88)]:[],
});
record(99,[-246.5,-888.3],short,[3464,3458,3454,836],{
  style:brick('#a08263','#93795d',wood),fit:{mailbox:false},
  driveways:[
    drive([[-233.78,-883.63],[-241.23,-883.94],[-245.98,-883.97]],[7.35,6.82,6.8]),
    drive([[-233.47,-862.4],[-239.14,-861.8],[-243,-858.4],[-245.78,-858.31]],[8.2,7.8,7.27,7.15]),
  ],
  amend:f=>f.kind==='garage-door'?{colour:'#553e35',panels:[8,4],...(f.u>.5?{openDepth:4.7,wallAt:[-246.4,-884],soffitDepth:.57,shelving:true}:{})}:
    f.kind==='porch'?{colour:wood,soffit:true}:null,
  add:[lamp(.218),lamp(.78),lamp(.401),lamp(.6),drain(.013),drain(.987)],
  planting:[bed(.025,.81,.68,3,'#bd4847'),bed(.221,.82,.68,4,'#c0524b'),bush(.458,1.12,.83),bush(.55,.97,.78)],
});

// White clapboard on the returns and back of the short wings. Each of the
// two sheltered entries faces the green, not the blank gable on Shawnee.
const screens = (x,z) => [[0,0,3.2,0],[3.2,0,3.2,2.6],[3.2,2.6,0,2.6]].map(([a,b,c,d])=>({
  kind:'board-fence',finish:'panel',height:1.56,colour:'#918570',path:[[x+a,z+b],[x+c,z+d]],
}));
function court(x,end,z,width) {
  return drive([[x,z],[end,z]],[width,width]);
}
for(const [id,anchor,camera,views,parking,screen] of [
  [47,[-215.2,-1008.2],north,[3437,3439,3441]],
  [55,[-195.5,-1010.1],first,[3440,3441,3437,3439],[court(-228.36,-219.84,-998.53,12.5),court(-228.21,-219.84,-986.03,12.5)]],
  [64,[-215.1,-977.1],first,[3440,3444,3446],null,[-220,-979.45]],
  [74,[-214.5,-953.9],second,[3445,3451,3440]],
  [80,[-197.2,-917.6],middle,[3451,3452,3445],[court(-227.58,-219,-932.32,12.2),court(-227.68,-219,-923.17,6.1),court(-227.68,-219,-917.07,6.1)]],
  [90,[-200,-910.7],south,[3456,3452],null,[-219.5,-910.3]],
  [96,[-199.8,-887.8],short,[3462,3463,3466],null,[-219.45,-874.76]],
  [103,[-193.2,-863.2],short,[3461,3463,3466,833],[court(-226.43,-217.68,-869.87,6.5),court(-226.29,-217.68,-863.37,6.5),court(-226.29,-217.68,-856.87,6.5),court(-226.29,-217.68,-850.37,6.5)]],
  [118,[-199.2,-840],[-231.19,-841.55],[833,3465,3466,3460,3461]],
]) record(id,anchor,camera,views,{
  wing:!parking,driveways:parking,fit:{mailbox:false},
  style:brick('#98735d',id<74?'#847d6f':'#807a70','#e2e2d9'),
  amend:f=>f.kind==='cladding'?{colour:'#d1d3cb'}:
    f.kind==='door'?{colour:white,glazedPanel:{sill:.37,tint:.3}}:null,
  add:[drain(.017),drain(.983),...(parking?[]:[
    {...cladding(0,1,'siding','#d1d3cb',2.75),face:'back'},
    sash(.45,.8,null,1.05,1.03,'back'),sash(.588,.8,null,1.05,1.03,'back'),
    porch(.017,.46,1.26,'flat',2,{postWidth:.095,colour:cream,eaveDrop:.1}),
    porch(.54,.983,1.26,'flat',2,{postWidth:.095,colour:cream,eaveDrop:.1}),
    lamp(.317),lamp(.685),drain(.984,'back'),
  ]),...(screen?screens(...screen):[])],
});
