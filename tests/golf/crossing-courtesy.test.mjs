import test from 'node:test';
import assert from 'node:assert/strict';
import './three-register.mjs';
import { Vector3 } from 'three';
import { SURFACE } from '../../public/golf/js/config.js';
import { CrossingCourtesy } from '../../public/golf/js/crossing-courtesy.js';
import { Peds, pedestrianMover, pedestrianAnimation } from '../../public/golf/js/peds.js';
import { People } from '../../public/golf/js/people.js';

function crossing() {
  const world = { heightAt: () => 240, inBounds: () => true,
    surfaceAt: x => Math.abs(x) < 4 ? SURFACE.ROAD : SURFACE.PATH };
  const path = [[-6,0],[6,0]];
  const crowd = new Peds([
    { kind:'footpath', pts:[[-14,0],[-6,0]] },
    { kind:'crossing', pts:path, marking:{ west:-4, east:4, z:0, halfWidth:.95, path } },
    { kind:'footpath', pts:[[6,0],[14,0]] },
  ], world, { max:1, streetLife:true, rng:() => .25 });
  crowd.applySnapshot([[2,-6.1,0,Math.PI/2,0,[0,0,0,0],0,7.9,1,10,0]]);
  return crowd;
}
const vehicle = {id:10, kind:'car', x:-1.8, y:240, z:9, heading:0, speed:4, length:4.6, width:1.8};

test('a witnessed stop draws a glance, then a nod and an open palm after the actual curb release', () => {
  for (const local of [true,false]) {
    const c = new CrossingCourtesy(), crowd = crossing();
    let onset = 0, nod = 0, wave = 0, final;
    for(let i=1; i<86; i++) {
      const t = i*.05;
      const car = {...vehicle, speed:Math.max(0,4-4*t), z:7 + 2 * Math.max(0,1-t)**2};
      crowd.step(.05, {vehicles:[pedestrianMover(car)]});
      const before = crowd.snapshot();
      if (!local && i%5 === 0) crowd.applySnapshot(before);
      const [p] = crowd.peds;
      const wire = crowd.snapshot();
      c.begin(t,local ? car : null,car.length,local ? [] : [car]);
      final = c.sample(p,crowd._ww);
      assert.deepEqual(crowd.snapshot(),wire);
      if (final) {
        assert.equal(pedestrianAnimation(p),'walk');
        if (!onset) onset=t;
        if (!nod && final.nod>.93) nod=t;
        if (!wave && final.hand>.95) {
          wave=t;
          assert.ok(final.glance>.6);
        }
      }
    }
    assert.ok(onset>=.9 && nod > onset && wave > nod && wave < onset+1);
    assert.equal(final,undefined);
    assert.equal(c.waits.size,0);
    assert.ok(crowd.peds[0].x > -3);
  }
});

test('ignore unrelated cars, a stationary queue, interrupted crossings and stale or unsafe releases', () => {
  const paths = crossing()._ww;
  for(const [car,change,ped,skip] of [
    [{speed:0}], [{y:249}], [{heading:Math.PI/2}], [{heading:Math.PI}], [{x:12}],
    [{speed:-4}], [{kind:'heli'}], [{},{wrecked:true}], [{},{speed:2}],
    [{},{z:2.5}], [{},{id:12}], [{},{},{_hurry:1}], [{},{},{state:'flee'}],
    [{},{},{_w:0}], [{},{},{},1],
  ]) {
    const c = new CrossingCourtesy();
    const p = {id:3,x:-6,z:0,y:240,state:'stand',_pending:2,_w:0,heading:Math.PI/2};
    const origin = {...vehicle,...car};
    for (let frame=0; frame<10; frame++) {
      c.begin(frame*.05, origin, 4.6, []);
      assert.equal(c.sample(p,paths),undefined);
    }
    c.begin(.5+(skip||0), {...origin,speed:0,...change}, 4.6, []);
    assert.equal(c.sample({...p,state:'walk',_w:1,_pending:-1,...ped},paths),undefined);
    assert.equal(c.waits.size,0);
  }
});

test('an occupied hand keeps its grip, and a head nod leaves the feet on their walking trajectory', t => {
  const people = new People(1);
  t.after(()=>people.dispose());
  const draw = (id, rain, still, thanks) => {
    people.gaits.clear();
    for (let i=0; i<=18; ++i) {
      people.begin(i/30,new Vector3(0,1.5,-3),{rain,reducedMotion:still});
      people.add({civilian:true,id,x:0,y:0,z:(18-i)*.05,heading:0,look:[1,4,2,13],
        anim:'walk',t:i/30,thanks,glance:thanks?.glance||0});
      people.end();
    }
    const m = people.parts;
    return {wave:m.wave.count, cup:m.fingersCup.count, canopy:m.umbrella.count,
      shoes:Array.from(m.shoe.instanceMatrix.array),
      head:new Vector3(0,0,-1).transformDirection(people.headJoint)};
  };
  const cue = {hand:1,nod:1,glance:.89};
  const neutral = draw(2,0,false);
  const thanks = draw(2,0,false,cue);
  assert.equal(thanks.wave,1);
  assert.deepEqual(thanks.shoes,neutral.shoes);
  assert.ok(thanks.head.x>.54 && thanks.head.y < neutral.head.y-.1);
  const full = draw(6,0,false,cue);
  assert.equal(full.cup,1);
  assert.equal(full.wave,0);
  const wet = draw(2,1,false,cue);
  assert.equal(wet.canopy,1);
  assert.equal(wet.wave,0);
  assert.equal(draw(2,0,true,cue).wave,0);
});
