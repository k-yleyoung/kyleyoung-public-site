import { SURFACE, groundCopy } from './config.js';

export const SPRINGHILL_LAUNDRY_ID = 932;
export const SPRINGHILL_LAUNDRY = 'springhill-laundry';

// The registered 2023–24 Missouri orthophoto distinguishes the enclosed building
// from its attached east canopy. The east wall and the later gable are photo fits.
const ORIGIN = [-73.10,1182.0];
const SKEW = Math.atan2(.20,16);
const COS = Math.cos(SKEW), SIN = Math.sin(SKEW);
export const LAUNDRY_PLAN = Object.freeze({
  east:10.68,south:16.0,ridge:8.15,cover:12.63,door:6.28,
  floor:236.33,wall:238.88,peak:240.91,lowEave:238.90,highEave:239.11,
});
const p = LAUNDRY_PLAN;

export function laundryPoint(u,v) {
  return [ORIGIN[0]+u*COS+v*SIN,ORIGIN[1]-u*SIN+v*COS];
}

const wallOutline = [laundryPoint(0,p.south),laundryPoint(p.east,p.south),
  laundryPoint(p.east,0),laundryPoint(0,0)];
const roofOutline = [laundryPoint(-.23,-.19),laundryPoint(p.cover,-.19),
  laundryPoint(p.cover,p.south+.20),laundryPoint(-.23,p.south+.20)];
const wallEntry = [...laundryPoint(p.east+.43,p.door),-Math.PI/2-SKEW];
const roofs = [{
  c:laundryPoint((p.cover-.23)/2,p.south/2),w:p.south+.39,d:p.cover+.23,angle:Math.PI-SKEW,
  eave:p.highEave-p.floor,ridge:p.peak-p.floor,type:'gable',
  ridgeDir:Math.PI-SKEW,ridgeAt:laundryPoint(p.ridge,p.south/2),datum:p.floor,
}];

const forecourt = [
  {material:'asphalt',traction:'path',colour:'#a09786',lift:.032,
    poly:[[-73.53,1175.47],[-60.70,1175.30],[-57.95,1177.22],[-56.92,1179.41],[-56.84,1182.17],
      [-73.49,1182.17],[-73.66,1177.91]]},
  {material:'asphalt',traction:'path',colour:'#a39a8b',lift:.030,
    poly:[[-62.48,1181.77],[-56.87,1179.91],[-51.64,1180.05],[-50.96,1181.46],[-50.85,1194.72],
      [-52.67,1195.77],[-59.99,1195.62],[-62.27,1198.23]]},
];

const sidewalk = {
  x:-61.45,front:1181.87,width:2.05,depth:16.02,floor:236.33,base:236.34,
};

export function withSpringhillLaundry(course) {
  if (!course.buildings?.some(b=>b.id===SPRINGHILL_LAUNDRY_ID && b.name==='E-Z Do Laundry')) return course;
  return {
    ...course,
    buildings:course.buildings.map(b=>b.id!==SPRINGHILL_LAUNDRY_ID ? b : {
      ...b,
      frontage:SPRINGHILL_LAUNDRY,
      front:Math.PI/2-SKEW,
      poly:wallOutline,
      door:wallEntry,
      roof:'gable',
      height:p.wall-p.floor,
      ridge:p.peak-p.floor,
      roofParts:roofs,
      style:{...b.style,roof:'gable',roofColour:'#a05456',roofMaterial:'metal',
        wall:'block',wallColour:'#c8bea1',trim:'#d9d2bd',ridge:'along-street',source:'seen'},
      fit:{...b.fit,roofOutline,floor:p.floor,surveyedRoofOutline:true,outlineWalls:true,
        noSign:true,openings:'exact'},
    }),
    entrySteps:[...(course.entrySteps ?? []),sidewalk],
    features:{...course.features,surveyedPavement:[...(course.features?.surveyedPavement ?? []),...forecourt]},
  };
}

// The old rendered canopy was painted solid in both collision grids. Clear its cells
// beside the new facade while leaving the enclosed footprint and neighboring lots occupied.
export function withSpringhillLaundryGround(grid,course,raw,contains) {
  if (!grid || !raw || !course.buildings?.some(b=>b.id===SPRINGHILL_LAUNDRY_ID && b.frontage===SPRINGHILL_LAUNDRY))
    return raw;
  const x0=Math.max(0,Math.floor((-62.85-grid.x0)/grid.cell));
  const x1=Math.min(grid.w-1,Math.floor((-58.08-grid.x0)/grid.cell));
  const z0=Math.max(0,Math.floor((1180.50-grid.z0)/grid.cell));
  const z1=Math.min(grid.h-1,Math.floor((1198.62-grid.z0)/grid.cell));
  let repaired = raw;
  for (let j=z0;j<=z1;j++) for (let i=x0;i<=x1;i++) {
    const index=j*grid.w+i;
    if(raw[index]!==SURFACE.BUILDING) continue;
    const x=grid.x0+(i+.5)*grid.cell, z=grid.z0+(j+.5)*grid.cell;
    if (contains(x,z,wallOutline)) continue;
    if (repaired===raw) repaired=groundCopy(raw);
    repaired[index]=SURFACE.PATH;
  }
  return repaired;
}
