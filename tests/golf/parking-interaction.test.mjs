import test from 'node:test';
import assert from 'node:assert/strict';
import {pickInteraction} from '../../public/golf/js/roam-core.js';

const p={mode:'foot',x:0,z:0};
const suv={kind:'vehicle',id:'suv',x:0,z:-1.53,heading:-Math.PI/2,length:4.6,width:1.88};
const pickup={...suv,id:'pickup',width:2.02,z:1.32};

test('looking across the gap between Fair Street bays picks the car ahead, in either list order',()=>{
  for(const cars of [[suv,pickup],[pickup,suv]]){
    assert.equal(pickInteraction(p,cars,0).target,suv);
    assert.equal(pickInteraction(p,cars,Math.PI).target,pickup);
    assert.equal(pickInteraction(p,cars,Math.PI/2).target,pickup);
    assert.equal(pickInteraction(p,cars).target,pickup);
  }
  const rotated=[suv,pickup].map(v=>({...v,x:-v.z,z:0,heading:0}));
  assert.equal(pickInteraction(p,rotated,Math.PI/2).target,rotated[0]);
  assert.equal(pickInteraction(p,rotated,-Math.PI/2).target,rotated[1]);
});

test('the camera cannot extend reach, steal another prompt, or override a much nearer vehicle',()=>{
  const far={...suv,z:-3};
  assert.equal(pickInteraction(p,[far],0),null);
  assert.equal(pickInteraction(p,[{...suv,z:-2.3},pickup],0).target,pickup);
  const post={kind:'roadside',id:'post',x:.6,z:0};
  assert.equal(pickInteraction(p,[pickup,post,suv],0).target,post);
  assert.equal(pickInteraction({...p,mode:'vehicle',vehicleId:7},[suv,pickup],0).kind,'exit-vehicle');
});
