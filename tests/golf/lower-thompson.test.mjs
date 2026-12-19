import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { fitLowerThompson } from '../../public/golf/js/lower-thompson.js';
import { planStreets, buildStreetItems } from '../../public/golf/js/streetkit.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { newVehicle, doorPosition, vehicleSpec, vehicleStep } from '../../public/golf/js/vehicle.js';
import { readTown } from '../../public/golf/js/town-progress.js';
import { drivewayParking } from '../../public/golf/js/driveway-parking.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=world, env=worldEnv(world);
const original=JSON.parse(await readFile(new URL('course.json',data)));
const ground=(x,z)=>world.heightAt(x,z);
const get=id=>course.buildings.find(b=>b.id===id);
const houses=[232,237,239,245,255,262].map(get);

test('the Arcadia to Brennan pass preserves earlier surveys, entrances and footprints',()=>{
  const copy={...course};
  fitLowerThompson(copy);
  for(const b of houses){
    const before=original.buildings.find(it=>it.id===b.id);
    for(const key of ['poly','front','door','roofParts','kind']) assert.deepEqual(b[key],before[key],b.id+' '+key);
    assert.equal(copy.buildings.find(it=>it.id===b.id),b);
    const stale={...before,poly:[[0,0],...before.poly.slice(1)]};
    const moved={...course,buildings:[stale]};
    fitLowerThompson(moved);
    assert.equal(moved.buildings[0],stale);
  }
  for(const key of ['roads','residentialParking','photoTrees','treeCrownProfiles','surveyedStreetProps','frontageGrass','mownLawns'])
    assert.equal(copy[key],course[key],key);
  assert.deepEqual(get(245).fit.streetReference.views,[3287,3288]);
  assert.deepEqual(get(245).fit.sideViews,[3361,3364,3365,3367]);
  const wrongMap={...original,origin:null};
  fitLowerThompson(wrongMap);
  assert.equal(wrongMap.buildings,original.buildings);
});

test('the two-storey gable clears its windows and all three open garages have real recesses',()=>{
  for(const b of houses) for(const lod of ['near','far']){
    const buf=new GeoBuffer();
    const result=buildBuilding(buf,b,{ground,lod,yardWorld:world});
    assert.deepEqual(result.warnings,[],String(b.id));
    assert.ok(result.triangles>0 && result.triangles<=(lod==='near'?1500:60),b.id+' '+result.triangles);
    assert.ok(buf.pos.every(Number.isFinite)&&buf.nrm.every(Number.isFinite));
    if(lod==='far') continue;
    if(b.id===232){
      const walls=result.faces.front.walls;
      assert.ok(walls.some(w=>w.u0<.1 && w.top<3) && walls.some(w=>w.u1>.9 && w.top>5));
    }
    if([237,245,262].includes(b.id)){
      assert.ok(b.fit.features.some(f=>f.kind==='garage-door' && f.shelving && f.openDepth>4));
      if(b.id!==262) assert.ok(!buf.mat.includes(MAT.GARAGE));
    }
  }
});

test('the curved fork, porch walks and wide garage aprons clear buildings and tree trunks',()=>{
  for(const b of houses) for(const [kind,spec,min] of buildingPavements(b)){
    const [[x,z],[a,c]]=spec.path;
    const pts=pavementStations(spec,min);
    assert.ok(pts.length>=2);
    for(const [i,p] of pts.entries()){
      const msg=b.id+' '+kind+' '+i;
      if(i && i<pts.length-1) assert.ok([SURFACE.ROAD,SURFACE.PATH].includes(world.streetSurfaceAt(p.x,p.z)),msg);
      assert.equal(world.treesNear(p.x,p.z,p.width/2+.4).length,0,msg);
      for(const t of [-.5,0,.5]) assert.ok(!world.buildingAt(p.x+p.nx*p.width*t,p.z+p.nz*p.width*t),msg);
    }
    // The side lane starts within the main apron. The duplex opens
    // onto an existing paved lot rather than a public road.
    if(kind!=='driveway'||spec!==(b.driveways?.[0]??b.driveway)||b.id===255) continue;
    const yaw=Math.atan2(a-x,z-c), dx=Math.sin(yaw), dz=-Math.cos(yaw);
    assert.equal(world.streetSurfaceAt(x-.5*dx,z-.5*dz),SURFACE.ROAD);
    const car=newVehicle('suv',[x-3.1*dx,z-3.1*dz],yaw);
    for(let i=0;i<145 && Math.hypot(car.x-x,car.z-z)<3.6;i++)
      assert.deepEqual(vehicleStep(car,{throttle:.65},world,1/60).hits,[],String(b.id));
    assert.equal(world.streetSurfaceAt(car.x,car.z),SURFACE.PATH);
  }
});

test('the patio table has a collision footprint, and the hoops, pole and mailbox stand clear of the pavement',()=>{
  const items=planStreets(world,(x,z)=>x>-108&&x<35&&z>-465&&z<-334?'street':null).get('street');
  const table=items.find(it=>it.feature?.kind==='patio-table');
  assert.ok(table && env.blocked(table.x,table.z,.2));
  const fixtures=items.filter(it=>it.source==='thompson-south');
  assert.equal(fixtures.length,5);
  for(const item of fixtures){
    assert.equal(world.streetSurfaceAt(item.x,item.z),SURFACE.ROUGH,item.type);
    assert.equal(world.treesNear(item.x,item.z,.91).length,0);
  }
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,[table,...fixtures]);
  assert.ok(buf.pos.length>0 && buf.pos.every(Number.isFinite) && buf.nrm.every(Number.isFinite));
});

test('the five photographed parking spaces have independent saves, clear doors and reversing room',()=>{
  const fleet=course.residentialParking.filter(([id])=>id>=94000 && id<94005).map(([id,x,z,yaw,kind,colour,variant])=>
    newVehicle(kind,[x,z],yaw,{id:'park:'+id,colour,variant}));
  const nearby=drivewayParking(world,env);
  assert.equal(new Set(fleet.map(v=>v.id)).size,5);
  for(const parked of fleet){
    const v={...parked}, {length,width}=vehicleSpec(v);
    assert.equal(readTown({bays:[v]}).bays[0].id,v.id);
    assert.ok(nearby.every(p=>Math.hypot(p.x-v.x,p.z-v.z)>=8));
    const clear=(x,z,radius)=>{
      for(const other of fleet) if(other!==parked){
        const h=other.heading,spec=vehicleSpec(other),a=x-other.x,b=z-other.z;
        assert.ok(Math.abs(a*Math.sin(h)-b*Math.cos(h))>spec.length/2+radius ||
          Math.abs(a*Math.cos(h)+b*Math.sin(h))>spec.width/2+radius,v.id+' by '+other.id);
      }
    };
    const [x,z]=doorPosition(v,'left');
    assert.ok(!env.blocked(x,z,.55));
    clear(x,z,.44);
    const s=Math.sin(v.heading),c=Math.cos(v.heading);
    for(const side of [-width/2,width/2]) for(const end of [-length/2,length/2])
      assert.equal(world.streetSurfaceAt(v.x+side*c+end*s,v.z+side*s-end*c),SURFACE.PATH,v.id);
    for(let i=0;i<17;i++){
      assert.deepEqual(vehicleStep(v,{throttle:-1},world,.1).hits,[],v.id);
      for(const d of [-1,0,1].map(k=>k*(length-width)/2)) clear(v.x+d*s,v.z-d*c,width/2);
    }
    assert.ok(Math.hypot(v.x-parked.x,v.z-parked.z)>3);
    assert.equal(v.health,parked.health);
  }
});
