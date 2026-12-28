// Deterministic local stock. Untouched cars need no multiplayer snapshot.
// Keep the original park:0…N lots and trims intact; the address owns its ID.
import {streetEdge} from './drive-direction.js';
import { SURFACE } from './config.js';
import { buildingPavements, pavementStations } from './pavement.js';
import { newVehicle, doorPosition, VEHICLES } from './vehicle.js';
import { localModel } from './vehicle-variants.js';
import { pavementPolygon, pointInPolygon } from './world.js';
import { frontOf, rectangles, resolveStyle } from './houses.js';
import { approach } from './neighborhood-yards.js';
import { surveyedSidewalk } from './sidewalk-survey.js';

const paints=[0xf2eee5,0xbcc3c8,0x314454,0x296179,0x8a3126,0xc2bbb0,0x282a2e,0x415749,0x772836,0xe5e4df,0x5b6168,0x78909d];
// What stands at the town's homes (152 vehicles beside houses in the 2025 and 2026 photos): 43 % cars, 24 % SUVs, 20 % pickups;
// 'kind:model' asks for one road model (vehicle-variants.js), others are models of the part of town.
const kinds=['car','pickup','suv','car:sedan2000','suv','car','pickup','car','suv','car','pickup','car','suv','car','sport','car',
  'suv','pickup','car','suv','car','pickup','car','suv','suv','car','pickup','suv','car','car','pickup','car'];
const sports=['coupe','roadster','rally'];
const kindOf=seed=>{ const name=kinds[seed%kinds.length]; return name==='sport' ? sports[(seed>>>12)%sports.length] : name; };
/** A car for a first look at a place: its kind and paint by the seed; `asked` is the model it gets with its id. */
function sample(name,[x,z],heading,seed) {
  const [kind,asked=null]=name.split(':');
  return {kind,x,z,heading,colour:paints[(seed>>>8)%paints.length],asked};
}
const lengthOf=name=>VEHICLES[name.split(':')[0]].length;
function hash(id) {
  const n=Math.imul(id,0x9e3779b1);
  return Math.imul(n^(n>>>16),0x85ebca6b)>>>0;
}

/**
 * Save ids of cars at a house. The first is park:1000000 + the house's id, as long as that stays within the nine digits the
 * relay takes; a house with a longer id, and every further car, takes one of HOME_SLOTS numbers from HOME_ID on, by the
 * house's place among the town's houses.
 */
export const HOME_ID=750000, HOME_END=800000, HOME_SLOTS=8;
// Leave the two former houses' places empty in each parking list. Drives and kerbs
// have different eligibility rules, so adjust each list's own sorted index.
export function homeParkingIndex(course) {
  const yard=333828448, barn=2445131618;
  const vacant=course.vacatedLots?.some(lot=>lot.id===yard);
  const shed=course.buildings?.some(b=>b.id===barn && b.kind==='shed');
  return (id,i)=>i+(vacant && id>yard ? 1 : 0)+(shed && id>barn ? 1 : 0);
}
const homeLists=new WeakMap();
function homeList(course) {
  let list=homeLists.get(course);
  if(!list) {
    const ids=[], at=new Map(), index=homeParkingIndex(course);
    const houses=(course.buildings??[]).filter(b=>b.kind==='house' && Number.isInteger(b.id) && b.id>=0);
    houses.sort((a,b)=>a.id-b.id).forEach(({id},i)=>{
      const slot=index(id,i);
      ids[slot]=id;
      at.set(id,slot);
    });
    homeLists.set(course,list={ids,at});
  }
  return list;
}
function homeCarId(course,house,slot) {
  if(slot===0 && house.id<999000000) return 'park:'+(1000000+house.id);
  return 'park:'+(HOME_ID+homeList(course).at.get(house.id)*HOME_SLOTS+slot);
}
/** The id of the house whose car this is (its number after 'park:'), or null for a car that belongs to no house. */
export function carHouse(course,number) {
  if(!course) return null;
  if(number>=1000000) return number-1000000;
  return number>=HOME_ID && number<HOME_END ? homeList(course).ids[Math.floor((number-HOME_ID)/HOME_SLOTS)]??null : null;
}

const NOTHING = Object.freeze([]);
/** Spatial buckets of points or segments: `at` gives one point's cell, `around` a list of those within r, `near` the same one by one, `some` whether a test holds for one of them. */
export function buckets(cell) {
  const map = new Map();
  const key = (i, j) => i * 100003 + j;
  return {
    add(x0, z0, x1, z1, item) {
      for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) {
        for (let j = Math.floor(z0 / cell); j <= Math.floor(z1 / cell); j++) {
          const k = key(i, j);
          if (!map.has(k)) map.set(k, []);
          map.get(k).push(item);
        }
      }
    },
    at: (x, z) => map.get(key(Math.floor(x / cell), Math.floor(z / cell))) ?? NOTHING,
    around(x, z, r) {
      const i0 = Math.floor((x - r) / cell), i1 = Math.floor((x + r) / cell), j0 = Math.floor((z - r) / cell), j1 = Math.floor((z + r) / cell);
      let first = null, all = null;
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const list = map.get(key(i, j));
        if (!list) continue;
        if (!first) first = list; else all = (all ?? first).concat(list);
      }
      return all ?? first ?? NOTHING;
    },
    some(x, z, r, test) {
      const i1 = Math.floor((x + r) / cell), j0 = Math.floor((z - r) / cell), j1 = Math.floor((z + r) / cell);
      for (let i = Math.floor((x - r) / cell); i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const list = map.get(key(i, j));
        if (list) for (let k = 0; k < list.length; k++) if (test(list[k])) return true;
      }
      return false;
    },
    *near(x, z, r) {
      for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++) {
        for (let j = Math.floor((z - r) / cell); j <= Math.floor((z + r) / cell); j++) yield* map.get(key(i, j)) ?? [];
      }
    },
  };
}

/** Both lanes of a one-lane service drive reach this far from its middle (traffic.js), further than its paving. */
export const SERVICE_LANES = 2.95;
/** The way traffic cuts a corner (roundCorners in traffic.js), as four short legs. */
function bend([ax, az], [x, z], [bx, bz]) {
  const la = Math.hypot(ax - x, az - z) || 1, lb = Math.hypot(bx - x, bz - z) || 1, c = Math.min(12, .4 * la, .4 * lb);
  const at = [0, .25, .5, .75, 1].map(t => {
    const p = c * (1 - t) * (1 - t) / la, q = c * t * t / lb;
    return [x + (ax - x) * p + (bx - x) * q, z + (az - z) * p + (bz - z) * q];
  });
  return at.slice(1).map((p, i) => [at[i], p]);
}

/**
 * Room (m) from a point to the nearest carriageway-plus-sidewalk of any street, negative inside one:
 * kerbed streets keep 2.6 m of kerb and sidewalk beyond the carriageway, service drives 0.6 m.
 */
export function streetClearance(roads) {
  const grid = buckets(40);
  for (const r of roads) {
    const narrow = r.kind === 'service' || r.kind === 'track', margin = narrow ? Math.max(r.width / 2 + 0.6, SERVICE_LANES) : r.width / 2 + 2.6;
    const legs = r.pts.slice(1).map((p, i) => [r.pts[i], p]);
    if (narrow) for (let i = 1; i + 1 < r.pts.length; i++) legs.push(...bend(r.pts[i - 1], r.pts[i], r.pts[i + 1]));
    for (const [[ax, az], [bx, bz]] of legs) {
      grid.add(Math.min(ax, bx) - margin, Math.min(az, bz) - margin, Math.max(ax, bx) + margin, Math.max(az, bz) + margin, [ax, az, bx, bz, margin]);
    }
  }
  return (x, z) => {
    let room = Infinity;
    for (const [ax, az, bx, bz, margin] of grid.at(x, z)) {
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      room = Math.min(room, Math.hypot(x - ax - t * dx, z - az - t * dz) - margin);
    }
    return room;
  };
}

/** Whether two parked cars' bodies come within `margin` m (separating axes of the two rectangles). */
export function bodiesOverlap(a, b, margin = 0.4) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const extent = (r, ax, az) => {
    const spec = VEHICLES[r.kind], c = Math.cos(r.heading), s = Math.sin(r.heading);
    return Math.abs(c * ax + s * az) * spec.width / 2 + Math.abs(s * ax - c * az) * spec.length / 2;
  };
  for (const r of [a, b]) {
    for (const [ax, az] of [[Math.cos(r.heading), Math.sin(r.heading)], [Math.sin(r.heading), -Math.cos(r.heading)]]) {
      if (Math.abs(dx * ax + dz * az) > extent(a, ax, az) + extent(b, ax, az) + margin) return false;
    }
  }
  return true;
}

/** Room (m) between a car at a house and the lines people walk along, and between its body and an entry walk. */
const WALK_ROOM=.5;

/** A test for the town's sidewalks and footpaths: whether a car's body stands WALK_ROOM off every one of them. */
function offWalks(course) {
  const cells=new Map(),key=(i,j)=>i*100003+j,size=12;
  const lines=['footpath','footway','pedestrian','parkPath'].flatMap(name=>course.features?.[name]??[]);
  for(const r of course.roads??[]) for(const side of ['left','right']) { const s=surveyedSidewalk(r,side); if(s) lines.push(s.pts); }
  for(const line of lines) for(let i=0;i+1<line.length;i++) {
    const [ax,az]=line[i],[bx,bz]=line[i+1],n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/size));
    for(let k=0;k<n;k++) {
      const leg=[ax+(bx-ax)*k/n,az+(bz-az)*k/n,ax+(bx-ax)*(k+1)/n,az+(bz-az)*(k+1)/n];
      const at=key(Math.floor((leg[0]+leg[2])/2/size),Math.floor((leg[1]+leg[3])/2/size));
      if(cells.has(at)) cells.get(at).push(leg); else cells.set(at,[leg]);
    }
  }
  return v=>{
    const spec=VEHICLES[v.kind],c=Math.cos(v.heading),s=Math.sin(v.heading),w=spec.width/2+WALK_ROOM,l=spec.length/2+WALK_ROOM;
    const i=Math.floor(v.x/size),j=Math.floor(v.z/size);
    for(let a=i-1;a<=i+1;a++) for(let b=j-1;b<=j+1;b++) for(const [ax,az,bx,bz] of cells.get(key(a,b))??[]) {
      // Clip the leg to the body's rectangle in the car's own frame.
      const u0=c*(ax-v.x)+s*(az-v.z),f0=s*(ax-v.x)-c*(az-v.z),du=c*(bx-ax)+s*(bz-az),df=s*(bx-ax)-c*(bz-az);
      let t0=0,t1=1;
      for(const [p,d,half] of [[u0,du,w],[f0,df,l]]) {
        if(Math.abs(d)<1e-9) { if(Math.abs(p)>half) t1=-1; continue; }
        const q=(-half-p)/d,r=(half-p)/d;
        t0=Math.max(t0,Math.min(q,r)); t1=Math.min(t1,Math.max(q,r));
      }
      if(t0<=t1) return false;
    }
    return true;
  };
}

/**
 * Whether nothing solid stands on a strip along the car, from f0 to f1 m ahead of its middle and `half` m to each side: discs
 * cover it without a gap a post or a slim trunk could stand in. One row of wide discs reaches out over the edges; with a
 * `cell` (m) there are rows of small ones that keep to the strip.
 */
export function openAlong(env,v,f0,f1,half,cell=half*2) {
  const rows=Math.ceil(2*half/cell-1e-9),n=Math.max(1,Math.ceil((f1-f0)/Math.min(cell,half*1.2))),step=(f1-f0)/n,wide=2*half/rows;
  const r=Math.hypot(wide/2,step/2)+.01,s=Math.sin(v.heading),c=Math.cos(v.heading);
  for(let i=0;i<n;i++) for(let k=0;k<rows;k++) {
    const f=f0+(i+.5)*step,u=(k+.5)*wide-half;
    if(env.blocked(v.x+c*u+s*f,v.z+s*u-c*f,r)) return false;
  }
  return true;
}
/** Whether nothing solid reaches into a car's body. */
export const bodyFree=(env,v)=>openAlong(env,v,-VEHICLES[v.kind].length*.5,VEHICLES[v.kind].length*.5,VEHICLES[v.kind].width*.5,.55);

/** Whether a car's place lies on its drive, clear of the front door and the entry walks: the cheap half of the questions. */
function onDrive(b,strip,v,walks) {
  const spec=VEHICLES[v.kind],c=Math.cos(v.heading),s=Math.sin(v.heading);
  for(const side of [-1,0,1]) for(const end of [-1,0,1]) {
    const u=side*(spec.width*.5+.1),f=end*(spec.length*.5+.15),tyre=side*(spec.width*.5-.22);
    if(!pointInPolygon(v.x+c*tyre+s*f,v.z+s*tyre-c*f,strip) ||
        (b.door && Math.hypot(v.x+c*u+s*f-b.door[0],v.z+s*u-c*f-b.door[1])<2)) return false;
  }
  for(const [x,z] of walks) {
    const dx=x-v.x,dz=z-v.z;
    if(Math.abs(dx*c+dz*s)<spec.width*.5+WALK_ROOM && Math.abs(dx*s-dz*c)<spec.length*.5+WALK_ROOM) return false;
  }
  return true;
}

/** Whether a car can stand there and roll off `way`: paving under it, level, clear of walls and trees. */
function fits(world,env,v,way) {
  const spec=VEHICLES[v.kind];
  const c=Math.cos(v.heading),s=Math.sin(v.heading);
  const y=world.heightAt(v.x,v.z);
  // Check front, middle and rear across both sides, including body overhang. A narrow drive carries the tyres; the sills
  // may stand over its edge.
  for(const side of [-1,0,1]) for(const end of [-1,0,1]) {
    const u=side*(spec.width*.5+.1),f=end*(spec.length*.5+.15),tyre=side*(spec.width*.5-.22);
    const x=v.x+c*u+s*f,z=v.z+s*u-c*f,tx=v.x+c*tyre+s*f,tz=v.z+s*tyre-c*f;
    if(world.streetSurfaceAt(tx,tz)!==SURFACE.PATH || Math.abs(world.heightAt(x,z)-y)>.5 ||
        (side && world.streetSurfaceAt(x,z)===SURFACE.ROAD)) return false;
  }
  // The body and the way it rolls at once where all of it is open, else spot by spot.
  if(!rollsFree(env,v,way,spec.width*.5+.4,.45)) {
    for(const side of [-1,0,1]) for(const end of [-1,0,1]) {
      const u=side*(spec.width*.5+.1),f=end*(spec.length*.5+.15);
      if(env.blocked(v.x+c*u+s*f,v.z+s*u-c*f,.3)) return false;
    }
    if(!clearRun(env,v,way)) return false;
  }
  const [x,z]=doorPosition(v,'left');
  return !env.blocked(x,z,.55) && !world.waterAt(x,z);
}

/** Room (m) from a street's edge to a car: where no sidewalk is surveyed, people walk 1.6 m beyond the edge (peds.js). */
const KERB_ROOM=2.15;

/** Whether the whole body stands off every street and its walk, and off the lanes of a service road, which reach past its paving. */
function offStreets({kerb,lanes},v) {
  const spec=VEHICLES[v.kind],c=Math.cos(v.heading),s=Math.sin(v.heading);
  for(const side of [-1,0,1]) for(const end of [-1,0,1]) {
    const u=side*(spec.width*.5+.1),f=end*(spec.length*.5+.1),x=v.x+c*u+s*f,z=v.z+s*u-c*f;
    if(kerb([x,z])<KERB_ROOM || lanes(x,z)<0) return false;
  }
  return true;
}

/** A drive this wide (m) takes two cars side by side with room to open the doors between them. */
const DOUBLE=5.6;
/** Room (m) between the bumpers of two cars one behind the other. */
const BEHIND=1.3;

/**
 * Up to `want` cars on a house's surveyed drives, from the garage or house end toward the street: side by side where the
 * drive is wide, else one behind the other where there is a way round over the grass.
 */
function drivewayCars(world,env,b,want,open,behind) {
  const out=[];
  const strips=[];
  for(const drive of b.driveways??[b.driveway]) {
    const path=pavementStations(drive,1.6);
    if(path.length) strips.push({path,strip:pavementPolygon(path.map(p=>[-1,1].map(d=>[p.x+d*p.nx*p.width*.5,p.z+d*p.nz*p.width*.5])))});
  }
  const walks=[];
  for(const [type,spec,width] of buildingPavements(b)) if(type==='entry-walk') {
    // A walk that starts on the drive leaves room for the car standing there: people step round it.
    for(const p of pavementStations(spec,width)) if(!strips.some(({strip})=>pointInPolygon(p.x,p.z,strip))) walks.push([p.x,p.z]);
  }
  for(const {path,strip} of strips) {
    const length=path.at(-1).along;
    let top=length; // how near the house end the next row may reach
    while(out.length<want) {
      const row=[];
      for(const lane of [0,1]) {
        if(out.length+row.length>=want) break;
        const seed=hash(b.id+out.length+row.length),pick=kindOf(seed);
        const v=placeInRow(row,lane,seed,pick)??(/^car/.test(pick) ? null : placeInRow(row,lane,seed,'car'));
        if(v) row.push(v); else break;
        if(!v.double) break;
      }
      if(!row.length) break;
      out.push(...row.map(({v})=>v));
      top=Math.min(...row.map(r=>r.along-VEHICLES[r.v.kind].length*.5))-BEHIND;
    }
    function placeInRow(row,lane,seed,name) {
      const half=lengthOf(name)*.5,first=top===length;
      // Room to walk between the bumper and the garage door, less where the drive is too short for that.
      for(const gap of first ? [1.85,.8] : [0]) for(let j=path.length-1;j>0;j--) {
        const p=path[j];
        if(p.along>top-gap-half) continue;
        if(p.along<.6+half || (lane && Math.abs(p.along-row[0].along)>1.5)) break;
        // On a wide apron one car leaves a clear way beside it for another.
        const double=p.width>=DOUBLE,side=(seed&64 && !lane) || (lane && row[0].side<0) ? -1 : 1;
        if(lane && !double) return null;
        const offset=double ? Math.min(p.width/4,1.7)*(lane ? -row[0].side : side) : p.width>5.2 ? 1.08*side : 0;
        const x=p.x+p.nx*offset,z=p.z+p.nz*offset;
        // Three in four stand nose to the house.
        const heading=Math.atan2(-p.nz,-p.nx)+((seed>>>7)&3 ? Math.PI : 0);
        const v=sample(name,[x,z],heading,seed);
        if(onDrive(b,strip,v,walks) && open(v) && fits(world,env,v,wayTo(v,path[0])) && behind(v,[...out,...row.map(r=>r.v)])) return {v,along:p.along,double,side:lane ? -row[0].side : side};
      }
      return null;
    }
  }
  return out;
}

/** Share of houses with a car on the drive by day, and the share of those with a second and a third one. */
export const DRIVE_OCCUPANCY=.72;
export const SECOND_CAR=.35;
export const THIRD_CAR=.2;
/** Share of the houses without a drive, apron or carport that have a car standing on the grass beside them. */
export const YARD_SHARE=.3;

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
  const seed=hash(house.id),name=kindOf(seed),spec=VEHICLES[name.split(':')[0]];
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
  const car=(u,v,heading)=>sample(name,frame.toWorld(u,v),heading,seed);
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

/** Which way (1 forward, -1 back) a car on a drive leaves it: toward the drive's street end. */
const wayTo=(v,mouth)=>Math.sign((mouth.x-v.x)*Math.sin(v.heading)-(mouth.z-v.z)*Math.cos(v.heading));
/** Whether the body, `end` m more at both ends and the 4.5 m it rolls are open `half` m to each side. */
function rollsFree(env,v,way,half,end) {
  const l=VEHICLES[v.kind].length*.5+end;
  return openAlong(env,v,way>0 ? -l : -l-4.5,way>0 ? l+4.5 : l,half);
}

/** Whether a car can roll 4.5 m forward (way 1) or back (way -1) without its body meeting a building or tree. */
function clearRun(env,v,way) {
  const spec=VEHICLES[v.kind],l=spec.length*.5+.1;
  return openAlong(env,v,way>0 ? -l : -l-4.5,way>0 ? l+4.5 : l,spec.width*.5+.1,.55);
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

/** Whether the car behind another on a drive has a way round it: a strip of open ground beside the outer car. */
function wayRound(env,inner,outer) {
  const dx=outer.x-inner.x,dz=outer.z-inner.z,d=Math.hypot(dx,dz),fx=dx/d,fz=dz/d,spec=VEHICLES[outer.kind];
  return [1,-1].some(side=>{
    const off=side*(spec.width*.5+1.35);
    for(let t=d-spec.length*.5-.6;t<=d+spec.length*.5+2;t+=.8) if(env.blocked(inner.x+fx*t-fz*off,inner.z+fz*t+fx*off,.95)) return false;
    return true;
  });
}

/**
 * Beside the house where no drive is mapped: on the grass or gravel along an end wall, nose to the back, with an open way
 * straight out to the street. Never before the front wall.
 */
function yardCar(world,env,house,edge) {
  if(house.fit || house.venue || !(house.poly?.length>=3)) return null;
  const F=frontOf(house),r=[-Math.cos(F),-Math.sin(F)],f=[Math.sin(F),-Math.cos(F)];
  const us=house.poly.map(([x,z])=>x*r[0]+z*r[1]),vs=house.poly.map(([x,z])=>x*f[0]+z*f[1]);
  const seed=hash(house.id),pick=kindOf(seed);
  for(const name of /^car/.test(pick) ? [pick] : [pick,'car']) {
    const spec=VEHICLES[name.split(':')[0]];
    for(const side of seed&64 ? [1,-1] : [-1,1]) for(const back of [.4,1.8,3.2]) {
      const u=side>0 ? Math.max(...us)+spec.width*.5+1.3 : Math.min(...us)-spec.width*.5-1.3,v=Math.max(...vs)-back-spec.length*.5;
      const car=sample(name,[u*r[0]+v*f[0],u*r[1]+v*f[1]],F+Math.PI,seed);
      if(yardFits(world,env,car,house) && bodyFree(env,car) && wayOut(world,env,car,f,edge)) return car;
    }
  }
  return null;
}

/** On level open ground (never a street, a bed of water or the front door's step). */
function yardFits(world,env,v,house) {
  const spec=VEHICLES[v.kind],c=Math.cos(v.heading),s=Math.sin(v.heading),y=world.heightAt(v.x,v.z);
  for(const side of [-1,0,1]) for(const end of [-1,0,1]) {
    const u=side*(spec.width*.5+.2),f=end*(spec.length*.5+.25),x=v.x+c*u+s*f,z=v.z+s*u-c*f;
    if((house.door && Math.hypot(x-house.door[0],z-house.door[1])<2.6) || world.streetSurfaceAt(x,z)!==SURFACE.ROUGH ||
        Math.abs(world.heightAt(x,z)-y)>.45 || env.blocked(x,z,.3)) return false;
  }
  const [x,z]=doorPosition(v,'left');
  return !env.blocked(x,z,.55) && !world.waterAt(x,z);
}

/** Whether a car can back straight out along f to a street within 40 m. */
function wayOut(world,env,v,f,edge) {
  const spec=VEHICLES[v.kind];
  let y=world.heightAt(v.x,v.z);
  for(let d=spec.length*.5;d<40;d+=.8) {
    const x=v.x+f[0]*d,z=v.z+f[1]*d,level=world.heightAt(x,z);
    if(edge([x,z])<.3) return d>spec.length*.5+2;
    if(Math.abs(level-y)>.3 || world.waterAt(x,z)) return false;
    y=level;
    for(const side of [-1,0,1]) if(env.blocked(x-f[1]*side*spec.width*.5,z+f[0]*side*spec.width*.5,.25)) return false;
  }
  return false;
}

/**
 * Cars at the town's houses, the same for every player: on the surveyed drives from the garage or house end toward the
 * street, on the aprons and under the carports houses.js draws, and here and there beside a house that has none of these.
 */
export function drivewayParking(world,env,{share=DRIVE_OCCUPANCY}={}) {
  const course=world.course;
  if(!course?.outerEastAtlas || !world.streetSurfaceAt || !env) return [];
  const others=[...(course.parked??[]).map(([x,z])=>[x,z]),
    ...[...(course.siteParking??[]),...(course.residentialParking??[]),...(course.thirdStreetParking??[])].map(([,x,z])=>[x,z])];
  const known=homeList(course).at;
  const houses=course.buildings.filter(b=>b.kind==='house' && known.has(b.id) && occupied(b.id,share))
    .sort((a,b)=>hash(a.id)-hash(b.id)||a.id-b.id);
  const edge=streetEdge(course.roads??[]),walkable=offWalks(course);
  const narrow=r=>r.kind==='service' || r.kind==='track';
  const streets={kerb:streetEdge((course.roads??[]).filter(r=>!narrow(r))),lanes:streetClearance((course.roads??[]).filter(narrow))};
  const result=[],grid=new Map(),key=(x,z)=>Math.floor(x/40)*100003+Math.floor(z/40);
  const near=v=>{
    for(let gx=Math.floor(v.x/40)-1;gx<=Math.floor(v.x/40)+1;gx++) for(let gz=Math.floor(v.z/40)-1;gz<=Math.floor(v.z/40)+1;gz++)
      for(const u of grid.get(gx*100003+gz)??[]) if(Math.abs(u.x-v.x)<9 && Math.abs(u.z-v.z)<9 && bodiesOverlap(u,v,.8)) return true;
    return others.some(([px,pz])=>Math.abs(v.x-px)<8 && Math.abs(v.z-pz)<8 && Math.hypot(v.x-px,v.z-pz)<8);
  };
  for(const house of houses) {
    const drive=house.driveways?.[0]??house.driveway,roll=hash(house.id^0x2545f491)&1023;
    let cars;
    if(drive) {
      const want=roll<SECOND_CAR*THIRD_CAR*1024 ? 3 : roll<SECOND_CAR*1024 ? 2 : 1;
      cars=drivewayCars(world,env,house,want,v=>offStreets(streets,v) && walkable(v) && !near(v),
        (v,own)=>own.every(u=>!bodiesOverlap(u,v,.6) && (Math.abs((v.x-u.x)*Math.cos(u.heading)+(v.z-u.z)*Math.sin(u.heading))>1.5 || wayRound(env,u,v))));
    } else {
      let v=apronCar(world,env,house);
      if(v && !rollsFree(env,v,-1,VEHICLES[v.kind].width*.5+.25,.25) && !clearRun(env,v,-1)) v=null; // backing off the apron
      if(!v && roll<YARD_SHARE*1024) v=yardCar(world,env,house,edge);
      cars=v && offStreets(streets,v) && walkable(v) && !near(v) ? [v] : [];
    }
    cars.forEach((v,slot)=>{
      const id=homeCarId(course,house,slot);
      const w=newVehicle(v.kind,[v.x,v.z],v.heading,{id,colour:v.colour,variant:v.asked??localModel(v.kind,v.x,v.z,id)});
      result.push(w);
      const k=key(w.x,w.z); if(!grid.has(k)) grid.set(k,[]); grid.get(k).push(w);
    });
  }
  return result;
}
