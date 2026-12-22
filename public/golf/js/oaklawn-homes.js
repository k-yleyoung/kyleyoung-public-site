// West of the course. Camera origins use the same metre grid as the
// survey, and view numbers refer to Chillicothe Street References.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';
import { boards } from './photo-kit.js';

const { brick, siding, cream, white, coal, sash, picture, door, lamp, drain, garage, bed, bush, row } = frontage;
const oak = {street:'Oaklawn Drive',camera:[-512.59,-206.77]};
const circle = {street:'Meadowlane Circle',camera:[-475.12,-17.49]};
const ridge = {street:'Ridgecrest Drive',camera:[-364.66,-48.48]};
const meadow = {street:'Meadowlane Drive',camera:[-508.15,20.23]};
const sites = new Map([
  [280,{
    anchor:[-469.3,-232],streetReference:{...oak,views:[109,110]},
    style:siding('#eeeae0','#746d65'),
    keep:f=>f.kind!=='screened-porch' && !(f.kind==='door' && f.face==='back'),
    add:[drain(.011),drain(.381),lamp(.493),{...door(.675,white,.5,'back'),glass:true,double:true,w:1.93}],
    drive:{path:[[-473.12,-215.3],[-473.85,-221.8],[-474.13,-226.85],[-474.2,-231.8]]},
  }],
  // The garage sits on the gable end facing the bend, perpendicular to
  // the entry. The drive flares to meet both bays and the service door.
  [290,{
    anchor:[-469.9,-174],streetReference:{...oak,views:[110,111]},
    style:brick('#a67557','#75695f',cream),
    add:[
      door(.12,cream),lamp(.166),sash(.323,1.22,cream),picture(.483,2.4),sash(.604,1.04,cream),
      sash(.82,1.54,cream),drain(.984),
      garage(.29,2.64,white,'right'),garage(.515,2.64,white,'right'),door(.705,cream,1.63,'right'),
      lamp(.18,'right'),{...sash(.436,.91,white,4.04,1.22,'right'),gable:true},
    ],
    garden:[bed(.685,2.52,1.1,4,'#e5b1aa'),bush(.959,1.1,1.36)],
    drive:{widths:[8,7.3,8.3,9.4,9.1],
      path:[[-503.38,-207.9],[-501.62,-199.38],[-496.6,-192.33],[-492.06,-182.8],[-487.92,-182.62]]},
  }],
  // The south lawn is visible beyond the crest but the facade is
  // obscured. Keep its measured dormers and porch, adjust only the drive.
  [294,{
    anchor:[-519.8,-163.2],yardReference:{...oak,views:[111,112]},
    drive:{path:[[-562.05,-160.97],[-552.98,-159.19],[-545.27,-157.06],[-539.14,-155.79],
      [-534.46,-155.89],[-531,-159.12]]},
  }],
  [320,{
    anchor:[-462.2,-51.2],streetReference:{...circle,views:[311,314]},
    style:siding('#557993','#847c72'),
    amend:f=>f.kind==='garage-door'?{openDepth:4.2,wallAt:[-454.84,-41.96]}:f.kind==='cladding'?{colour:'#846552'}:
      f.kind==='door'?{colour:coal,glass:true,frame:white}:null,
    add:[drain(.018),drain(.347),lamp(.66),lamp(.964)],
    garden:[bed(.421,1.85,.96,4,'#c94a40'),bed(.618,1.55,.93,3,'#f5ede1'),...row([.071,.218],1.48,.79)],
    drive:{path:[[-467.43,-16.45],[-465.46,-25.35],[-464.68,-30.81],[-462.59,-35.98],
      [-459.45,-41.05],[-455.67,-42.01]]},
  }],
  [325,{
    anchor:[-528.4,-13.1],streetReference:{...meadow,views:[102,313,314]},
    style:brick('#7b6254','#827a72',cream),
    amend:f=>f.kind==='garage-door'?{colour:'#e3dacc',panels:[4,4]}:null,
    add:[drain(.018),lamp(.723),lamp(.968),drain(.984),
      boards('left', 0, 1, -.1, 2.4, '#9c9283', 'wood')],
    garden:[bed(.485,3.2,1.26,5,'#bf463c',1.84),bush(.636,1.32,1.55,'#6f7635')],
    drive:{path:[[-495.5,-25.4],[-499.75,-26.53],[-505.77,-28.18],[-511.8,-29.96]]},
  }],
  [328,{
    anchor:[-331.8,-21.7],streetReference:{...ridge,views:[99,100]},
    style:brick('#a56952','#8a8376'),
    amend:f=>f.kind==='garage-door'?{colour:'#e3e0d6'}:f.kind==='porch'?{postWidth:.18,colour:white,postTrim:true}:
      f.shutters?{shutters:'#abb2ac'}:null,
    add:[lamp(.237),lamp(.809),drain(.014),drain(.981)],
    garden:[bed(.153,2.85,1.19,4,'#dcc9a9',1.67),...row([.538,.596,.661],1.46,.85,'#506232')],
  }],
  [329,{
    anchor:[-424.7,-5.2],streetReference:{...circle,views:[311]},
    style:brick('#a47a5e','#726659',cream),
    amend:f=>f.kind==='garage-door'?{openDepth:4.72,wallAt:[-437.21,-9]}:null,
    add:[drain(.016),lamp(.276),lamp(.692),drain(.984)],
    garden:[bed(.496,3.44,1.21,5,'#d3b574'),bush(.224,1.28,1.2)],
    drive:{path:[[-464.77,-15.01],[-461.41,-19.87],[-456.18,-18.01],[-450.91,-12.8],
      [-445.64,-9.84],[-440.72,-8.66],[-437.55,-8.58]],widths:[7.4,7.2,7.2,7.4,7.1,5.75,5.55]},
  }],
  [336,{
    anchor:[-448.7,26.3],streetReference:{...circle,views:[311,312]},
    style:brick('#876851','#63594c','#cebea4'),
    amend:f=>f.kind==='window'?{frame:'#584d40'}:null,
    add:[lamp(.842),drain(.019),drain(.965)],
    garden:[bush(.222,1.52,1.18,'#68803b'),bush(.695,1.47,1.25),bed(.597,2.3,.89,4,'#d68d85')],
    drive:{path:[[-461.443,-12.691],[-456.842,-10.513],[-450.833,-8.131],[-444.648,-5.022],
      [-438.1,-2.029],[-432.734,-.785],[-427.291,2.707],[-423.286,6.73],[-420.511,10.403]]},
  }],
  [339,{
    anchor:[-473.9,37.9],streetReference:{...meadow,views:[103,312]},
    style:siding('#987464','#645950','#bd9b83'),
    add:[lamp(.414,'left'),lamp(.279,'left'),drain(.018),drain(.977)],
    garden:[...row([.365,.49,.627,.738],1.86,1.1,'#47612f'),bed(.581,2.66,1.24,4,'#d19386',2.11)],
    drive:{path:[[-467.85,-10.1],[-468.417,-1.996],[-469.653,4.165],[-470.503,9.038],
      [-471.031,13.573],[-470.881,16.72]]},
  }],
]);

// Smaller trees missing from the canopy pass. Keep every original crown
// and mark the Oaklawn evergreen using its existing trunk coordinates.
const trees = [
  [280,[-498.12,-222.61,4.81,2.11,2.31,1.93,25,1.02,'#628236']],
  [339,[-483.1,39.7,5.86,2.65,2.91,2.37,42,1.05,'#497536']],
  [339,[-481.53,2.58,5.61,2.27,2.39,1.98,14,1.17,'#628031']],
];
const fixtures = [
  [290,{type:'mailbox',x:-496.1,z:-204,heading:.05,views:[109,110]}],
  [320,{type:'mailbox',x:-472.7,z:-21.5,heading:2.84,views:[314]}],
  [328,{type:'light',x:-361,z:-23,heading:-1.55,views:[100]}],
];

export function fitOaklawnHomes(course) {
  if (!hasChillicotheCivicMap(course) || !course.buildings) return;
  const applied=new Set();
  course.buildings = course.buildings.map(b=>{
    const s=sites.get(b.id);
    if (!s || b.kind!=='house' || b.fit?.streetReference || b.fit?.yardReference || !b.roofParts?.length ||
      b.poly?.[0]?.[0]!==s.anchor[0] || b.poly[0][1]!==s.anchor[1]) return b;
    const fitted=s.yardReference ? {...b,fit:{...b.fit,yardReference:s.yardReference}} : applyStreetFit(b,s);
    if (fitted===b) return b;
    if (s.garden) fitted.fit.planting=[...(b.fit?.planting??[]),...s.garden];
    if (s.drive && b.driveway?.path?.length===s.drive.path.length) fitted.driveway={...b.driveway,...s.drive};
    if (b.id===280 && b.entryWalk?.path?.length===4) fitted.entryWalk={...b.entryWalk,
      widths:[1.38,1.28,1.08,1.08],path:[...b.entryWalk.path.slice(0,2),[-483.58,-230.41],b.entryWalk.path[3]]};
    applied.add(b.id);
    return fitted;
  });
  const props=fixtures.filter(([id])=>applied.has(id)).map(([,p])=>({...p,source:'oaklawn'}));
  if (props.length) course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props];
  const crowns=trees.filter(([id])=>applied.has(id)).map(([,p])=>p);
  if (crowns.length) {
    course.photoTrees=[...(course.photoTrees??[]),...crowns.map(p=>[...p.slice(0,4),0])];
    course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...crowns];
  }
  if (applied.has(290) && !course.treeSpecies?.some(([x,z])=>x===-491.5 && z===-201.5))
    course.treeSpecies=[...(course.treeSpecies??[]),[-491.5,-201.5,'pine']];
}
