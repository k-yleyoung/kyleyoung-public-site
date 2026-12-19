// Deterministic local stock. Untouched cars need no multiplayer snapshot.
// Keep the original park:0…N lots and trims intact; the address owns its ID.
import { SURFACE } from './config.js';
import { buildingPavements, pavementStations } from './pavement.js';
import { newVehicle, doorPosition, VEHICLES } from './vehicle.js';
import { pavementPolygon, pointInPolygon } from './world.js';

const paints=[0xf2eee5,0xbcc3c8,0x314454,0x296179,0x8a3126,0xc2bbb0,0x282a2e,0x415749,0x772836,0xe5e4df,0x5b6168,0x78909d];
const kinds=['car','pickup','suv','car','suv','car','pickup','coupe','car','suv','pickup','car','roadster','suv','car','rally'];
function hash(id) {
  const n=Math.imul(id,0x9e3779b1);
  return Math.imul(n^(n>>>16),0x85ebca6b)>>>0;
}

function fits(world,env,b,strip,v,walks) {
  const spec=VEHICLES[v.kind];
  const c=Math.cos(v.heading),s=Math.sin(v.heading);
  const y=world.heightAt(v.x,v.z);
  // Check front, middle and rear across both sides, including body overhang.
  for(const side of [-1,0,1]) for(const end of [-1,0,1]) {
    const u=side*(spec.width*.5+.16),f=end*(spec.length*.5+.18);
    const x=v.x+c*u+s*f,z=v.z+s*u-c*f;
    if(!pointInPolygon(x,z,strip) || world.streetSurfaceAt(x,z)!==SURFACE.PATH ||
        Math.abs(world.heightAt(x,z)-y)>.31 || env.blocked(x,z,.39) ||
        (b.door && Math.hypot(x-b.door[0],z-b.door[1])<2.3)) return false;
  }
  for(const [x,z] of walks) {
    const dx=x-v.x,dz=z-v.z;
    if(Math.abs(dx*c+dz*s)<spec.width*.5+1 && Math.abs(dx*s-dz*c)<spec.length*.5+.95) return false;
  }
  const [x,z]=doorPosition(v,'left');
  return !env.blocked(x,z,.55) && !world.waterAt(x,z);
}

function drivewayCar(world,env,b) {
  const seed=hash(b.id),kind=kinds[seed%kinds.length];
  const id='park:'+(1000000+b.id),colour=paints[(seed>>>8)%paints.length];
  const walks=[];
  for(const [type,spec,width] of buildingPavements(b)) if(type==='entry-walk') {
    for(const p of pavementStations(spec,width)) walks.push([p.x,p.z]);
  }
  for(const drive of b.driveways??[b.driveway]) {
    const path=pavementStations(drive,2.8);
    if(!path.length) continue;
    const length=path.at(-1).along;
    // Stations run from curb toward the garage. Reserve the mouth of the
    // driveway for the sidewalk, and leave space behind for garage access.
    const lo=4.3+VEHICLES[kind].length*.5, hi=length-1.85-VEHICLES[kind].length*.5;
    if(hi<lo) continue;
    const strip=pavementPolygon(path.map(p=>[-1,1].map(d=>[p.x+d*p.nx*p.width*.5,p.z+d*p.nz*p.width*.5])));
    for(let j=path.length-1;j>0;j--) {
      const p=path[j];
      if(p.along<lo || p.along>hi) continue;
      // Leave a clear walking lane beside the car on wider concrete aprons.
      const offset=(p.width>5.2 ? 1.08 : 0)*(seed&64?-1:1);
      const x=p.x+p.nx*offset,z=p.z+p.nz*offset;
      const heading=Math.atan2(-p.nz,-p.nx)+(seed&128?Math.PI:0);
      const v=newVehicle(kind,[x,z],heading,{id,colour});
      if(fits(world,env,b,strip,v,walks)) return v;
    }
  }
  return null;
}

export function drivewayParking(world,env) {
  if(!world.course?.outerEastAtlas || !world.streetSurfaceAt || !env) return [];
  const houses=world.course.buildings.filter(b=>b.kind==='house' && Number.isInteger(b.id) &&
      b.id>=0 && b.id<999000000 && (b.driveway||b.driveways?.length))
    .sort((a,b)=>hash(a.id)-hash(b.id)||a.id-b.id);
  const result=[],cells=new Set();
  for(const house of houses) {
    const [x,z]=house.poly[0];
    const key=Math.floor(x/166)+','+Math.floor(z/166);
    if(cells.has(key)) continue;
    const v=drivewayCar(world,env,house);
    if(!v || result.some(u=>Math.hypot(v.x-u.x,v.z-u.z)<35) ||
        world.course.parked?.some(([px,pz])=>Math.hypot(v.x-px,v.z-pz)<8) ||
        world.course.siteParking?.some(([,px,pz])=>Math.hypot(v.x-px,v.z-pz)<8) ||
        world.course.residentialParking?.some(([,px,pz])=>Math.hypot(v.x-px,v.z-pz)<8) ||
        world.course.thirdStreetParking?.some(([,px,pz])=>Math.hypot(v.x-px,v.z-pz)<8)) continue;
    result.push(v);
    cells.add(key);
    if(result.length===132) break;
  }
  return result;
}
