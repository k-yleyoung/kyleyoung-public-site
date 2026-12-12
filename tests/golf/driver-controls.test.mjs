import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Indicators } from '../../public/golf/js/road-instruments.js';
import { COMFORT_DEFAULTS, comfortSettings, readComfort, saveComfort, tuneMovement } from '../../public/golf/js/player-comfort.js';

test('a real turn through north cancels after settling, small course corrections do not',()=>{
  for(const direction of [-1,1]) for(const hz of [30,60,120]){
    const i=new Indicators(),v={kind:'car',steer:0,heading:direction*3.11};
    const turn=(change,steer,seconds)=>{
      v.steer=steer;
      const n=Math.round(hz*seconds);
      for(let k=0;k<n;k++){
        v.heading=Math.atan2(Math.sin(v.heading+change/n),Math.cos(v.heading+change/n));
        i.update(v,0,1/hz);
      }
    };
    i.update(v,direction,1/hz);
    turn(direction*.19,.12,.42);
    turn(0,0,.72);
    assert.equal(i.side,direction);
    turn(direction*.82,.35,.62);
    turn(0,0,.22);
    assert.equal(i.side,direction);
    turn(0,0,.22);
    assert.equal(i.side,0);
  }
});

test('hazards stay lit until toggled, seat changes clear the stalk, and aircraft ignore it',()=>{
  const i=new Indicators(),v={kind:'car',steer:0,heading:0};
  for(const side of [-1,1,2]) {
    i.update(v,side,.02);
    assert.equal(i.side,side);
    i.update(v,side,.02);
    assert.equal(i.side,0);
  }
  i.update(v,2,.02);
  v.heading=1.4;
  i.update(v,0,.7);
  assert.equal(i.side,2);
  i.update({...v},0,.02);
  assert.equal(i.side,0);
  for(const car of [null,{...v,kind:'heli'},{...v,kind:'cart'},{...v,wrecked:true}]){
    i.update(car,1,.02);
    assert.equal(i.side,0);
  }
});

test('ordinary movement remains unchanged, full-stride assistance affects only outdoor walking',()=>{
  const walk={lookX:-.25,lookY:.12,forward:1,strafe:0,run:false};
  const a={...walk};
  tuneMovement(a,'foot',COMFORT_DEFAULTS);
  assert.deepEqual(a,walk);
  const options=comfortSettings({look:'1.5',vertical:'inverted',run:'auto',motion:'reduce'});
  tuneMovement(a,'foot',options);
  assert.deepEqual(a,{...walk,lookX:-.375,lookY:-.18,run:true});
  for(const [mode,patch,expected] of [['foot',{run:true},false],['foot',{forward:.6},false],
    ['interior',{},false],['vehicle',{},false],['golf',{},false]]){
    const b={...walk,...patch};
    tuneMovement(b,mode,options);
    assert.equal(b.run,expected);
    if (mode==='golf') assert.deepEqual(b,walk);
  }
});

test('camera preferences survive reload, reject invalid fields and work without storage',t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  let value='';
  const store={getItem:()=>value,setItem:(k,v)=>{value=v;}};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:store});
  t.after(()=>{if(old) Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;});
  assert.deepEqual(readComfort(),COMFORT_DEFAULTS);
  assert.equal(saveComfort({look:Infinity,vertical:'invalid',motion:'reduce',other:42}),true);
  assert.deepEqual(readComfort(),{...COMFORT_DEFAULTS,motion:'reduce'});
  store.setItem=store.getItem=()=>{throw new Error('private');};
  assert.deepEqual(readComfort(),COMFORT_DEFAULTS);
  assert.equal(saveComfort({}),false);
});

test('driver lamps round trip in position updates and clear when a driver leaves',async()=>{
  const {packPlayer,unpackPlayer}=await import('../../public/golf/js/roam-sync.js');
  const {RoamNet}=await import('../../public/golf/js/roam-net.js');
  const bounds={minX:-20,minZ:-20,maxX:20,maxZ:20};
  const v={id:'park:8',kind:'car'};
  const net=Object.assign(Object.create(RoamNet.prototype),{
    roam:{systems:{traffic:{}},vehicles:new Map([[v.id,v]]),world:{}},releasedAt:new Map(),
  });
  const player={x:0,y:3,z:0,mode:1,heading:0,anim:'sit',vehicleId:v.id,seat:0,health:100,armed:false,protected:false};
  const r={id:'p2'};
  const original=packPlayer(player);
  for(const signal of [-1,2,0,1]){
    const packet=packPlayer({...player,signal});
    const copy=packet.slice();
    copy[5]=original[5];
    assert.deepEqual(copy,original);
    r.state=unpackPlayer(packet,bounds);
    assert.equal(r.state.anim,'sit');
    net.claim(r,v.id,null);
    assert.equal(v.remoteSignal,signal);
  }
  net.release(r);
  assert.equal(v.remoteSignal,0);
  for(const anim of ['walk','run','jump']){
    const foot={...player,vehicleId:null,seat:null,mode:0,anim};
    assert.deepEqual(unpackPlayer(packPlayer({...foot,signal:2}),bounds),foot);
  }
});
