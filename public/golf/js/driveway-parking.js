// Deterministic local stock. Untouched cars need no multiplayer snapshot.
// Keep the original park:0…N lots and trims intact; the address owns its ID.
import {streetEdge} from './drive-direction.js';
import { SURFACE } from './config.js';
import { buildingPavements, pavementStations } from './pavement.js';
import { newVehicle, doorPosition, VEHICLES } from './vehicle.js';
import { pavementPolygon, pointInPolygon } from './world.js';
import { frontOf, rectangles, resolveStyle } from './houses.js';
import { approach } from './neighborhood-yards.js';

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

/** Whether the whole body stands off every carriageway: a wide yard drive can cross the lane that serves it. */
function offStreets(edge,v) {
  const spec=VEHICLES[v.kind],c=Math.cos(v.heading),s=Math.sin(v.heading);
  for(const side of [-1,0,1]) for(const end of [-1,0,1]) {
    const u=side*spec.width*.5,f=end*spec.length*.5;
    if(edge([v.x+c*u+s*f,v.z+s*u-c*f])<.9) return false; // a lane on a narrow service road reaches past its edge
  }
  return true;
}

function drivewayCar(world,env,b,edge) {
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
      if(offStreets(edge,v) && fits(world,env,b,strip,v,walks)) return v;
    }
  }
  return null;
}

// Share of houses with a car on the drive by day: the 2026 captures show one on roughly every
// other drive (30 driveway cars in the 25 residential views).
export const DRIVE_OCCUPANCY=.55;

/** True for about `share` of ids, the same for every player. */
export function occupied(id,share=DRIVE_OCCUPANCY) {
  return (hash(id^0x5bd1e995)&1023)<share*1024;
}

/**
 * Where houses.js draws a drive for a house without driveway data, the car standing on it: on the
 * concrete apron neighborhood-yards.js lays from an attached street-facing garage to the road (nose
 * a metre from the garage door, clear of the sidewalk), or under the carport beside the house. The
 * frame, main block, garage zone and front wall follow buildBuilding; null where none is drawn.
 */
function apronCar(world,env,house) {
  const S=resolveStyle(house),g=S.garage;
  if(!g || S.treatment!=='residential' || S.form==='mobile') return null;
  const carport=g.type==='carport' && g.side!=='centre';
  const apron=(g.type==='attached' || g.type==='tuck-under') && g.doors>0 && g.faces!=='side' &&
    !house.door && !house.fit && !house.entryWalk && !house.entryWalks && !house.frontage && !house.venue &&
    !house.style?.source && !!house.src;
  if(!carport && !apron) return null;
  const seed=hash(house.id),kind=kinds[seed%kinds.length],spec=VEHICLES[kind];
  const id='park:'+(1000000+house.id),colour=paints[(seed>>>8)%paints.length];
  const F=frontOf(house);
  const xs=house.poly.map(p=>p[0]),zs=house.poly.map(p=>p[1]);
  const cx=(Math.min(...xs)+Math.max(...xs))/2,cz=(Math.min(...zs)+Math.max(...zs))/2;
  const r=[-Math.cos(F),-Math.sin(F)],f=[Math.sin(F),-Math.cos(F)];
  const frame={toWorld:(u,v)=>[cx+u*r[0]+v*f[0],cz+u*r[1]+v*f[1]]};
  let ring=house.poly.map(([x,z])=>[(x-cx)*r[0]+(z-cz)*r[1],(x-cx)*f[0]+(z-cz)*f[1]]);
  if(ring.reduce((t,p,i)=>{ const q=ring[(i+1)%ring.length]; return t+p[0]*q[1]-q[0]*p[1]; },0)<0) ring=ring.reverse();
  ring=ring.filter((p,i)=>{ const q=ring[(i+1)%ring.length]; return Math.hypot(p[0]-q[0],p[1]-q[1])>.05; });
  const main=ring.length>=3 && rectangles(ring,4).rects[0];
  if(!main) return null;
  let side=g.side==='left' ? -1 : g.side==='right' ? 1 : 0;
  if(Number.isFinite(g.dir)) side=Math.sin(g.dir)*r[0]-Math.cos(g.dir)*r[1]>=0 ? 1 : -1;
  const car=(u,v,heading)=>newVehicle(kind,frame.toWorld(u,v),heading,{id,colour});
  if(carport) {
    const sd=side||1,u=sd>0 ? main.u1+1.7 : main.u0-1.7;
    const v0=main.v0+(main.v1-main.v0)*.2;
    if(main.v1-v0<spec.length+.4) return null;
    const v=car(u,main.v1-.3-spec.length/2,F+Math.PI);
    return apronFits(world,env,v,house) ? v : null;
  }
  const gw=Math.min(Math.max(g.wide ? 6.4+Math.max(0,g.doors-2)*3.2 : g.doors*3.1+.4,3.2),(main.u1-main.u0)*.6);
  const zone=side>0 ? [main.u1-gw,main.u1] : side<0 ? [main.u0,main.u0+gw] : [(main.u0+main.u1)/2-gw/2,(main.u0+main.u1)/2+gw/2];
  const widths=g.wide ? [4.9,...Array(Math.max(0,g.doors-2)).fill(2.5)] : Array(g.doors).fill(2.5);
  const total=widths.reduce((t,w)=>t+w,0)+(widths.length-1)*.5;
  // The front wall under the middle of the garage zone.
  const um=(zone[0]+zone[1])/2;
  let wall=null;
  ring.forEach((A,i)=>{
    const B=ring[(i+1)%ring.length],L=Math.hypot(B[0]-A[0],B[1]-A[1]);
    if(L<.02) return;
    const dir=[(B[0]-A[0])/L,(B[1]-A[1])/L],n=[dir[1],-dir[0]];
    if(!(n[1]>.7) || um<Math.min(A[0],B[0])-1e-6 || um>Math.max(A[0],B[0])+1e-6) return;
    const at=(um-A[0])/dir[0],v=A[1]+dir[1]*at;
    if(!wall || v>wall.v) wall={A,dir,n,L,at,v};
  });
  if(!wall || wall.L<total+.35) return null;
  const s0=Math.min(Math.max(wall.at-total/2,.3),Math.max(.3,wall.L-total-.3));
  const door={s:s0+total/2,P:(along,y,out)=>[wall.A[0]+wall.dir[0]*along+wall.n[0]*out,y,wall.A[1]+wall.dir[1]*along+wall.n[1]*out]};
  const ends=approach(world,frame,door,total+.24);
  const out=1+spec.length/2;
  if(!ends || Math.min(...ends)<out+spec.length/2+.3) return null;
  const [u,,v]=door.P(door.s,0,out);
  const nw=[r[0]*wall.n[0]+f[0]*wall.n[1],r[1]*wall.n[0]+f[1]*wall.n[1]];
  const c=car(u,v,Math.atan2(-nw[0],nw[1]));
  return apronFits(world,env,c,house) ? c : null;
}

/** Whether a car can roll 4.5 m forward (way 1) or back (way -1) without its body meeting a building or tree. */
function clearRun(env,v,way) {
  const spec=VEHICLES[v.kind],c=Math.cos(v.heading),s=Math.sin(v.heading);
  // Five points across the body: a slim trunk stands between three.
  for(let d=.5;d<=4.5;d+=.5) for(const side of [-1,-.5,0,.5,1]) for(const end of [-1,1]) {
    const u=side*(spec.width*.5+.1),f=end*(spec.length*.5+.1)+way*d;
    if(env.blocked(v.x+c*u+s*f,v.z+s*u-c*f,.15)) return false;
  }
  return true;
}

/** A car on a drawn apron or carport: on level ground, clear of buildings, trees, water, roads, sidewalks and the door. */
function apronFits(world,env,v,house) {
  const spec=VEHICLES[v.kind];
  const c=Math.cos(v.heading),s=Math.sin(v.heading);
  const y=world.heightAt(v.x,v.z);
  for(const side of [-1,0,1]) for(const end of [-1,0,1]) {
    const u=side*(spec.width*.5+.2),f=end*(spec.length*.5+.25);
    const x=v.x+c*u+s*f,z=v.z+s*u-c*f;
    const surface=world.streetSurfaceAt(x,z);
    if(world.waterAt(x,z) || env.blocked(x,z,.3) || Math.abs(world.heightAt(x,z)-y)>.35 ||
        surface===SURFACE.ROAD || surface===SURFACE.PATH ||
        (house.door && Math.hypot(x-house.door[0],z-house.door[1])<2.6)) return false;
  }
  const [x,z]=doorPosition(v,'left');
  return !env.blocked(x,z,.55) && !world.waterAt(x,z);
}

/**
 * Cars on house drives, the same for every player: about every other house with a surveyed drive, or
 * with the apron or carport houses.js draws for it. Houses with neither have no drive to stand on.
 */
export function drivewayParking(world,env,{share=DRIVE_OCCUPANCY}={}) {
  const course=world.course;
  if(!course?.outerEastAtlas || !world.streetSurfaceAt || !env) return [];
  const others=[...(course.parked??[]).map(([x,z])=>[x,z]),
    ...[...(course.siteParking??[]),...(course.residentialParking??[]),...(course.thirdStreetParking??[])].map(([,x,z])=>[x,z])];
  const houses=course.buildings.filter(b=>b.kind==='house' && Number.isInteger(b.id) && b.id>=0 && b.id<999000000 && occupied(b.id,share))
    .sort((a,b)=>hash(a.id)-hash(b.id)||a.id-b.id);
  const edge=streetEdge(course.roads??[]);
  const result=[],grid=new Map(),key=(x,z)=>Math.floor(x/40)*100003+Math.floor(z/40);
  const near=(x,z,r)=>{
    for(let gx=Math.floor(x/40)-1;gx<=Math.floor(x/40)+1;gx++) for(let gz=Math.floor(z/40)-1;gz<=Math.floor(z/40)+1;gz++)
      for(const u of grid.get(gx*100003+gz)??[]) if(Math.hypot(u.x-x,u.z-z)<r) return true;
    return false;
  };
  for(const house of houses) {
    const drive=house.driveways?.[0]??house.driveway;
    const v=drive ? drivewayCar(world,env,house,edge) : apronCar(world,env,house);
    // The way out: toward the street end of the surveyed drive, or backing off the apron.
    if(v && !clearRun(env,v,drive?.path?.[0] ? Math.sign((drive.path[0][0]-v.x)*Math.sin(v.heading)-(drive.path[0][1]-v.z)*Math.cos(v.heading)) : -1)) continue;
    if(!v || near(v.x,v.z,6.5) || others.some(([px,pz])=>Math.hypot(v.x-px,v.z-pz)<8)) continue;
    result.push(v);
    const k=key(v.x,v.z); if(!grid.has(k)) grid.set(k,[]); grid.get(k).push(v);
  }
  return result;
}
