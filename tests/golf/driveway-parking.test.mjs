import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { readTown } from '../../public/golf/js/town-progress.js';
import { doorPosition, vehicleStep, VEHICLES } from '../../public/golf/js/vehicle.js';
import { RoamNet, NET, packEnt, unpackEnt } from '../../public/golf/js/roam-net.js';
import { bodiesOverlap, carHouse, drivewayParking, HOME_END, HOME_ID, occupied } from '../../public/golf/js/driveway-parking.js';
import { buildWalkways } from '../../public/golf/js/peds.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';

const root=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(root.href,null,async url=>new Response(readFileSync(new URL(url))));
const env=worldEnv(world);
const original=structuredClone(world.course.parked);
const stock=drivewayParking(world,env);

const byId=new Map(world.course.buildings.map(b=>[b.id,b]));
const homeOf=v=>byId.get(carHouse(world.course,Number(v.id.slice(5))));
// A likely drive (paving-survey.js) stands where neither a photo nor the aerial shows one: nobody surveyed it.
const known=h=>!!(h.driveway&&!h.driveway.likely||h.driveways?.length);
const surveyed=v=>known(homeOf(v));
// Either way it is paving, and the car on it leaves along it.
const laid=v=>{ const h=homeOf(v); return !!(h.driveway||h.driveways?.length); };
// Body corners and mid-sides, 0.2 m out.
const outline=v=>{
  const spec=VEHICLES[v.kind],c=Math.cos(v.heading),s=Math.sin(v.heading),out=[];
  for(const a of [-1,0,1]) for(const b of [-1,0,1]) {
    const u=a*(spec.width/2+.2),f=b*(spec.length/2+.2);
    out.push([v.x+c*u+s*f,v.z+s*u-c*f]);
  }
  return out;
};
// The drive a car stands on: the one whose middle line passes nearest.
const driveOf=v=>{
  const h=homeOf(v);
  let best=null;
  for(const drive of h.driveways??(h.driveway ? [h.driveway] : [])) for(const p of pavementStations(drive,1.6)) {
    const d=Math.hypot(p.x-v.x,p.z-v.z);
    if(!best || d<best.d) best={d,drive,along:p.along};
  }
  return best;
};

test('residential fleet is deterministic, address based and leaves existing lots unchanged',()=>{
  // About every other house with a drive drawn for it: surveyed drives and the aprons and carports houses.js draws.
  // 110 photos of 2025 and 2026 that face a house show 91 cars on drives and yards within 45 m. The game shows 81 of the
  // same places (R/local/next/cars/park) with this many cars; campers, boats and trailers (yard-vehicles.js) are the rest.
  assert.ok(stock.length>=1700 && stock.length<=2300,`${stock.length} cars`);
  assert.ok(stock.filter(surveyed).length>=1600);
  // Drives nobody surveyed get fewer as the photos and the aerial show more of them (67 before 22 Dec, then 19), so
  // count the cars on them against those drives: a house with no drive at all can have no car on it.
  const guessed=world.course.buildings.filter(b=>b.kind==='house' && b.driveway?.likely).length, cars=stock.filter(v=>!surveyed(v)).length;
  assert.ok(cars>=Math.max(1,guessed*.05),`${cars} cars on ${guessed} guessed drives`);
  assert.deepEqual(original,world.course.parked);
  assert.deepEqual(drivewayParking(world,env),stock);
  assert.equal(new Set(stock.map(v=>v.id)).size,stock.length);
  assert.ok(new Set(stock.map(v=>v.kind)).size>=5);
  const grid=new Map();
  for(const v of stock) {
    const number=Number(v.id.slice(5));
    assert.ok(number>=HOME_ID && number<HOME_END || number>=1000000 && number<1e9,v.id);
    const home=homeOf(v);
    assert.equal(home?.kind,'house',v.id);
    assert.ok(occupied(home.id));
    // The first car of a house keeps the number it always had, where the house's own id leaves room for it.
    if(number<1000000 && home.id<999000000) assert.ok(stock.some(u=>u.id==='park:'+(1000000+home.id)),v.id);
    assert.equal(readTown({bays:[v]}).bays[0]?.id,v.id);
    assert.ok(original.every(([x,z])=>Math.hypot(x-v.x,z-v.z)>=8));
    assert.ok(world.course.thirdStreetParking.every(([,x,z])=>Math.hypot(x-v.x,z-v.z)>=8),v.id);
    const k=Math.floor(v.x/50)+','+Math.floor(v.z/50);
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++)
      for(const u of grid.get((Math.floor(v.x/50)+i)+','+(Math.floor(v.z/50)+j))??[]) assert.equal(bodiesOverlap(u,v,.5),false,`${u.id} ${v.id}`);
    if(!grid.has(k)) grid.set(k,[]); grid.get(k).push(v);
  }
  // Fewer houses get cars at a lower share, and the same houses keep theirs.
  const half=drivewayParking(world,env,{share:.3});
  assert.ok(half.length<stock.length*.75);
  assert.ok(half.every(v=>occupied(homeOf(v).id,.3)));
  assert.deepEqual(drivewayParking({course:{}},env),[]);
});

test('a driver can stand outside every car, start it and drive off its drive without hitting scenery',()=>{
  for(const v of structuredClone(stock)) {
    const home=homeOf(v);
    assert.equal(home.kind,'house');
    const [x,z]=doorPosition(v,'left');
    assert.equal(env.blocked(x,z,.55),false,v.id);
    assert.equal(env.waterAt(x,z),null,v.id);
    // On the house's own drive (paving), or on a drawn apron or carport: never on a road or sidewalk.
    // Beside a house without any of these: on its grass.
    if(laid(v)) assert.equal(world.streetSurfaceAt(v.x,v.z),SURFACE.PATH,v.id);
    else for(const [px,pz] of outline(v)) assert.ok(![SURFACE.ROAD,SURFACE.PATH].includes(world.streetSurfaceAt(px,pz)),v.id);
    const origin=[v.x,v.z];
    assert.deepEqual(vehicleStep(v,{},world,1/60).hits,[],v.id);
    assert.ok(Math.abs(v.speed)<.05 && Math.abs(v.lat)<.05 && !v.wrecked,v.id);
    assert.ok(Math.hypot(v.x-origin[0],v.z-origin[1])<.001,v.id);
    // Toward the street: down the drive, or backing off the apron (the nose faces the garage).
    let throttle=-1;
    if(laid(v)) {
      const [px,pz]=driveOf(v).drive.path[0];
      throttle=Math.sign((px-v.x)*Math.sin(v.heading)-(pz-v.z)*Math.cos(v.heading));
    }
    // 1.4 s for every car; three back so slowly up a steep drive that they need a little longer for the same 1.2 m.
    const gone=()=>Math.hypot(v.x-origin[0],v.z-origin[1]);
    for(let n=0;n<14 || (n<20 && gone()<=1.2);n++) assert.deepEqual(vehicleStep(v,{throttle},world,.1).hits,[],v.id);
    if(gone()<=1.2) assert.fail(`${v.id} got only ${gone().toFixed(2)} m`);
    assert.equal(v.health,VEHICLES[v.kind].health);
  }
});

test('cars stand by the garage or the house, two abreast where the drive is wide, and few on the grass',()=>{
  const per=new Map();
  for(const v of stock) { const h=homeOf(v); if(!per.has(h)) per.set(h,[]); per.get(h).push(v); }
  let near=0,first=0;
  for(const [home,cars] of per) {
    if(!laid(cars[0])) continue;
    const {drive,along}=driveOf(cars[0]),length=pavementStations(drive,1.6).at(-1).along;
    first++;
    // The first car's nose or tail is within 4.5 m of the drive's house end, unless something stands there.
    if(length-along-VEHICLES[cars[0].kind].length/2<4.5) near++;
    // The others follow toward the street or stand beside it, within 1.5 m and a step between two stations of the drive.
    for(const v of cars.slice(1)) if(driveOf(v).drive===drive) assert.ok(driveOf(v).along<=along+3.2,`${v.id} at ${home.id}`);
  }
  assert.ok(near>first*.8,`${near} of ${first} at the house end`);
  const several=[...per.values()].filter(c=>c.length>1).length;
  // Of 28 photographed houses with cars, 6 had more than one.
  assert.ok(several>per.size*.12 && several<per.size*.35,`${several} of ${per.size} homes with more than one car`);
  // 11 of the 106 vehicles at photographed homes stood on grass. Here it is only houses that have no drive.
  const grass=stock.filter(v=>world.streetSurfaceAt(v.x,v.z)===SURFACE.ROUGH);
  assert.ok(grass.length>10 && grass.length<stock.length*.12,`${grass.length} on grass`);
});

test('no car at a house stands on a walk or before the front door',()=>{
  const cells=new Map(),key=(x,z)=>Math.floor(x/16)*100003+Math.floor(z/16);
  const dots=(line,id)=>{ for(let i=0;i+1<line.length;i++) {
    const [ax,az]=line[i],[bx,bz]=line[i+1],n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/.4));
    for(let k=0;k<=n;k++) { const p=[ax+(bx-ax)*k/n,az+(bz-az)*k/n,id],c=key(...p); if(!cells.has(c)) cells.set(c,[]); cells.get(c).push(p); }
  } };
  for(const {pts,kind} of buildWalkways(world.course,world)) dots(pts,kind);
  for(const v of stock) {
    const spec=VEHICLES[v.kind],c=Math.cos(v.heading),s=Math.sin(v.heading);
    const off=(x,z)=>Math.hypot(Math.max(0,Math.abs(c*(x-v.x)+s*(z-v.z))-spec.width/2),Math.max(0,Math.abs(s*(x-v.x)-c*(z-v.z))-spec.length/2));
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) for(const [x,z,kind] of cells.get(key(v.x+i*16,v.z+j*16))??[]) assert.ok(off(x,z)>.34,`${v.id} on a ${kind}`);
    const home=homeOf(v);
    if(home.door) assert.ok(off(home.door[0],home.door[1])>1.7,`${v.id} before the door`);
    // Its own entry walk stays open, but for the end that lies on the drive.
    const strips=buildingPavements(home).filter(([type])=>type==='driveway').map(([,spec])=>pavementStations(spec,1.6));
    for(const [type,spec,width] of buildingPavements(home)) if(type==='entry-walk') for(const p of pavementStations(spec,width)) {
      if(strips.some(path=>path.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<q.width/2+.6))) continue;
      assert.ok(off(p.x,p.z)>.3,`${v.id} on its entry walk`);
    }
  }
});

test('only moved cars cost snapshot slots and each ID survives the network bounds checks',()=>{
  const snapshot=cars=>RoamNet.prototype.movedList.call({roam:{vehicles:new Map(cars.map(v=>[v.id,v]))}});
  assert.deepEqual(snapshot(stock),[]);
  const cars=stock.map(v=>({...v,y:world.heightAt(v.x,v.z),moved:true}));
  assert.equal(snapshot(cars).length,NET.caps.mv);
  for(let j=0;j<cars.length;j+=NET.caps.mv) {
    const batch=cars.slice(j,j+NET.caps.mv);
    const moved=unpackEnt(packEnt({},snapshot(batch)),world.bounds).mv;
    assert.deepEqual(moved.map(e=>e[0]),batch.map(v=>v.id));
  }
});
