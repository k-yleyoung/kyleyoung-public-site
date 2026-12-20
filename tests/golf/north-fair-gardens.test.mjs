import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {GeoBuffer,buildBuilding} from '../../public/golf/js/houses.js';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {exteriorAccess} from '../../public/golf/js/interiors.js';
import {planStreets,buildStreetItems} from '../../public/golf/js/streetkit.js';
import {doorPosition,newVehicle,vehicleStep,VEHICLES} from '../../public/golf/js/vehicle.js';
import {drivewayParking} from '../../public/golf/js/driveway-parking.js';
import {SURFACE} from '../../public/golf/js/config.js';
import {fitFairGardens} from '../../public/golf/js/fair-gardens.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=world,env=worldEnv(world),ground=(x,z)=>world.heightAt(x,z);
const house=id=>course.buildings.find(b=>b.id===id);
const views=[[48,3572],[59,3569],[71,3562],[81,3559],[93,3558],[102,3553],[119,3468]];

test('North Fair preserves survey anchors and does not duplicate the four cars or verge fixtures',async()=>{
  const raw=JSON.parse(await readFile(new URL('course.json',data)));
  const copy={...course};
  fitFairGardens(copy);
  for(const key of ['surveyedStreetProps','features','residentialParking'])assert.equal(copy[key],course[key]);
  for(const [id,view] of views){
    const b=house(id),before=raw.buildings.find(v=>v.id===id);
    assert.ok(b.fit.fairGardenViews.includes(view));
    assert.equal(b,copy.buildings.find(v=>v.id===id));
    for(const key of ['front','door','roofParts','poly'])assert.deepEqual(b[key],before[key],id+' '+key);
    const shifted={...b,fit:{...b.fit,fairGardenViews:null},poly:[[0,0],...b.poly.slice(1)]};
    const detached={...course,buildings:[shifted]};
    fitFairGardens(detached);
    assert.equal(detached.buildings[0],shifted);
    assert.equal(detached.residentialParking,course.residentialParking);
  }
});

test('the two lower garages and the mirrored entries fit the visible walls and the geometry budgets',()=>{
  for(const [id] of views){
    const b=house(id);
    const [x,z]=exteriorAccess(b,env);
    assert.equal(env.blocked(x,z,.31),false,String(id));
    for(const drive of b.driveways??[b.driveway])assert.equal(world.streetSurfaceAt(...drive.path[0]),SURFACE.ROAD,String(id));
    for(const lod of ['near','far']){
      const buf=new GeoBuffer(),r=buildBuilding(buf,b,{ground,lod,yardWorld:world});
      assert.deepEqual(r.warnings,[],String(id));
      assert.ok(r.triangles>0&&r.triangles<=(lod==='near'?1500:60),String(id));
      for(const field of ['pos','nrm','uv','col'])assert.ok(buf[field].every(Number.isFinite));
      if(lod==='near'&&id===81){
        const [high,low]=r.faces.front.walls;
        assert.ok(high.top>low.top+1.85);
      }
    }
  }
  const front=(id,kind)=>house(id).fit.features.filter(v=>v.kind===kind&&v.face==='front');
  for(const id of [119,81])assert.equal(front(id,'garage-door').length,2);
  assert.equal(front(71,'door').length,2);
  assert.equal(house(119).driveways.length,2);
  assert.equal(house(102).entryWalks.length,2);
  const [x,z]=house(119).driveways[1].path[0];
  for(const offset of [-1.72,1.72]){
    const car=newVehicle('suv',[x+offset,z+3],0);
    for(let i=0;i<50&&car.z>z-10;i++){
      assert.deepEqual(vehicleStep(car,{throttle:.52},world,.1).hits,[]);
    }
    assert.ok(car.z<=z-10);
    assert.equal(world.streetSurfaceAt(car.x,car.z),SURFACE.PATH);
  }
});

test('tree rings, curb lights, hydrant and trailer are clear of moving traffic',()=>{
  const items=planStreets(world,(x,z)=>x>-333&&x<-292&&z<-810&&z>-1030?'fair':null).get('fair');
  const props=items.filter(p=>p.source==='north-fair'&&p.type!=='surveyed-pavement');
  assert.equal(props.filter(p=>p.type==='light').length,3);
  assert.equal(props.filter(p=>p.type==='hydrant').length,1);
  for(const p of props){
    assert.equal(world.streetSurfaceAt(p.x,p.z),SURFACE.ROUGH);
    assert.equal(world.treesNear(p.x,p.z,.65).length,0);
  }
  const rings=items.filter(p=>p.type==='garden-bed'&&p.z<-1000);
  assert.equal(rings.length,2);
  for(const p of rings)assert.equal(world.treesNear(p.x,p.z,.1).length,1);
  const fence=items.filter(p=>p.feature?.finish==='woven-wire'&&p.z<-932&&p.z>-939);
  assert.ok(fence.length>=4);
  assert.ok(env.blocked(-301.31,-936,.19));
  assert.ok(env.blocked(-299,-932.47,.19));
  const trailer=items.find(p=>p.feature?.kind==='travel-trailer');
  assert.equal(world.streetSurfaceAt(trailer.x,trailer.z),SURFACE.PATH);
  assert.ok(env.blocked(trailer.x,trailer.z,.29));
  assert.ok(env.blocked(trailer.x-4,trailer.z,.2));
  assert.equal(env.blocked(trailer.x,trailer.z-3.67,1.17),false);
  const mesh=new GeoBuffer();
  buildStreetItems(mesh,world,[...rings,...props,...fence,trailer]);
  assert.ok(mesh.pos.length>0&&mesh.pos.every(Number.isFinite));
});

test('four new parked vehicles and the original red pickup can exit independently',()=>{
  const stock=drivewayParking(world,env);
  const cars=course.residentialParking.filter(([id])=>id===94100||(id>=94930&&id<=94933))
    .map(([id,x,z,h,k,colour,variant])=>newVehicle(k,[x,z],h,{id,colour,variant}));
  assert.equal(cars.length,5);
  for(const parked of cars){
    const v={...parked},others=cars.filter(o=>o!==parked).map(o=>({...o}));
    const c=Math.cos(v.heading),s=Math.sin(v.heading),spec=VEHICLES[v.kind];
    assert.ok(stock.every(p=>Math.hypot(v.x-p.x,v.z-p.z)>=8));
    for(const side of ['left','right']){
      const [x,z]=doorPosition(v,side);
      assert.equal(env.blocked(x,z,.49),false);
      assert.ok(others.every(o=>Math.hypot(x-o.x,z-o.z)>1.55));
    }
    for(const a of [-.44,.44])for(const b of [-.4,.4]){
      const x=v.x+a*spec.width*c+b*spec.length*s,z=v.z+a*spec.width*s-b*spec.length*c;
      assert.equal(world.streetSurfaceAt(x,z),SURFACE.PATH,String(v.id));
      assert.equal(env.blocked(x,z,.42),false);
    }
    const distance=()=>Math.hypot(v.x-parked.x,v.z-parked.z);
    for(let i=0;i<50&&distance()<10;i++){
      const result=vehicleStep(v,{throttle:v.id===94932?1:-1},world,.1,{others});
      assert.deepEqual(result.hits,[],String(v.id));
    }
    assert.ok(distance()>=10);
    assert.equal(v.health,parked.health);
  }
});
