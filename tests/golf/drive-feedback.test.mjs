import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './helpers.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { newVehicle, vehicleStep, VEHICLES } from '../../public/golf/js/vehicle.js';
import { roadCamera } from '../../public/golf/js/drive-motion.js';
import { TireTrails } from '../../public/golf/js/tire-trails.js';
import { WheelDust } from '../../public/golf/js/wheel-dust.js';
import { EffectParticles, FX } from '../../public/golf/js/effect-particles.js';
import { seeded } from './drive-helpers.mjs';

const road = makeWorld({paint:()=>SURFACE.ROAD});
function step(v,frames,input,conditions) {
  for (let n=0;n<frames;n++) vehicleStep(v,input,road,1/60,conditions);
  return v;
}

test('staging holds the car, raises revs and only adds launch force on release with traction',()=>{
  for (const kind of ['coupe','car','rally','pickup']) {
    const v = newVehicle(kind,[0,0]);
    step(v,50,{throttle:1, handbrake:true});
    assert.equal(v.launchCharge,1);
    assert.equal(v.speed,0);
    assert.equal(v.z,0);
    assert.ok(v.engineRate>.7);
    const abort = step({...v},3,{});
    assert.equal(abort.launchPull,0);
    assert.equal(abort.speed,0);
    const wet = step({...v},50,{throttle:1},{snow:1});
    const ordinary = step(newVehicle(kind,[0,0]),50,{throttle:1});
    step(v,50,{throttle:1});
    assert.ok(v.speed>ordinary.speed*1.1,kind);
    assert.ok(v.speed>wet.speed && v.driveGear>=1);
    step(v,240,{throttle:1});
    assert.equal(v.launchPull,0);
    assert.ok(v.driveGear>=2 && v.engineRate>0 && v.engineRate<=1);
  }
});

test('normal reverse pedal stops as quickly as both pedals and allows a short stop before backing up',()=>{
  for (const kind of ['car','suv','coupe']) {
    const v={...newVehicle(kind,[0,0]),speed:20};
    const hard=step({...v},190,{brake:true});
    for(let j=0;j<190 && v.speed>0;j++)step(v,1,{throttle:-1});
    assert.equal(v.speed,0);
    assert.ok(Math.abs(v.z-hard.z)<.01);
    step(v,10,{throttle:-1});
    assert.equal(v.speed,0);
    step(v,20,{throttle:-1});
    assert.ok(v.speed<-.3);
    assert.equal(v.driveGear,'R');
  }
});

test('a highway steering tap ramps up, reaches normal authority and returns to center',()=>{
  const v={...newVehicle('car',[0,0]),speed:32};
  const turn={steer:1,throttle:32/VEHICLES.car.topSpeed};
  const acceleration=()=>v.speed*v.speed*Math.tan(v.steer)/VEHICLES.car.wheelbase;
  step(v,1,turn);
  assert.ok(acceleration()>0 && acceleration()<2);
  step(v,12,turn);
  assert.ok(acceleration()>10.5);
  step(v,8,{});
  assert.equal(v.steer,0);
});

test('reverse parking view eases overhead without rotating the controls, and respects reduced motion and free look',()=>{
  const car={id:'drive',speed:-4,heading:0};
  const cam={yaw:0,idle:3};
  let view;
  for(let i=0;i<60;i++) view=roadCamera(cam,car,1/60,false,false);
  assert.ok(view.tilt>.52 && view.lead< -2.6);
  assert.equal(cam.yaw,0);
  cam.idle=0;cam.yaw=2;
  for(let i=0;i<60;i++) view=roadCamera(cam,car,1/60,false,false);
  assert.ok(view.tilt<.01);
  assert.equal(cam.yaw,2);
  const reduced={yaw:0,idle:2};
  for(let i=0;i<60;i++) view=roadCamera(reduced,car,1/60,true,false);
  assert.deepEqual(view,{wide:0,extension:0,tilt:0,lead:0});
});

test('tyre smoke stays bounded, disappears as the rubber cools and leaves wet-road spray to the weather layer',()=>{
  const trails=new TireTrails(road,{car:{wheels:[{x:-.8,z:1,w:.2},{x:.8,z:1,w:.2}]}},64);
  const P=new EffectParticles(512), dust=trails.dust=new WheelDust(road,()=>P,seeded(4));
  const v={...newVehicle('car',[0,0]),slip:.45,speed:16,lat:5};
  const move=(time,wetness=0)=>{
    v.z-=.65;
    trails.observe(v,time,0,wetness);
    trails.update(time);
  };
  for(let j=0;j<20;j++) move(j/20,1);
  assert.equal(P.next,0,'a soaked road gives no smoke');
  for(let j=20;j<60;j++) move(j/20);
  const smoking=P.alive(3,FX.PUFF);
  assert.ok(smoking>20 && smoking<140,`${smoking} puffs`);
  trails.update(5);
  assert.equal(P.alive(3+5.5),0,'gone when the rubber has cooled');
  assert.equal(trails.mesh.visible,true,'the marks stay');
  // Standing on the throttle smokes as well, though the car gets nowhere.
  const spinning={...newVehicle('car',[0,0]),speed:.8,wheelspin:1}, before=P.next;
  for(let j=0;j<30;j++) trails.observe(spinning,10+j/60);
  assert.ok(P.next-before>10);
  dust.reduced={matches:true};
  const still=P.next;
  for(let j=0;j<30;j++) trails.observe(spinning,11+j/60);
  assert.equal(P.next,still,'none for a player who asked for less motion');
  trails.mesh.geometry.dispose();trails.mesh.material.dispose();P.dispose();
});
