import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { Peds } from '../../public/golf/js/peds.js';

const path = [{ kind:'sidewalk', pts:[[0,55],[0,-55]] }];
const row = (id,x,z,dir=1) => [id,x,z,dir > 0 ? 0 : Math.PI,0,[0,0,0,0],0,55-z,dir,39,0];
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const visitor = (x,z) => Object.freeze({ id:'player', x, z, y:241, onFoot:true, heading:Math.PI });
function street(rows, min=-.78, max=1.1) {
  const world = { inBounds:() => true, heightAt:() => 241,
    surfaceAt:x => x < min ? SURFACE.ROAD : x > max ? SURFACE.BUILDING : SURFACE.PATH };
  const peds = new Peds(path,world,{ max:rows.length, streetLife:true, rng:() => .33 });
  peds.applySnapshot(rows);
  return peds;
}

test('walkers make room early for a moving player approaching or overtaking, on host and guest', () => {
  for (const [x,z,speed] of [[.36,-7,3.5],[.4,-7,5.5],[.4,10,-5],[.17,-7,4],[0,-7,4]]) {
    for (const guest of [false,true]) {
      const crowd = street([row(2,.4,4)]);
      if (guest) crowd.max = 20;
      const [p] = crowd.peds;
      let min = Infinity, early = false;
      for (let frame=0; frame<180; frame++) {
        const player = visitor(x,z+frame*.05*speed);
        const others = Object.freeze([player]);
        crowd.step(.05, guest ? { players:[], observers:others } : { players:others });
        min = Math.min(min,distance(p,player));
        if (Math.abs(player.z-p.z)>3 && Math.abs(p.x-.4)>.2 && Math.sign(p.z-player.z)===Math.sign(speed)) early=true;
        assert.equal(crowd.world.surfaceAt(p.x,p.z),SURFACE.PATH);
        if (Math.abs(p.z-player.z)<1) assert.ok(x===0 ? p.x>0 : p.x<x);
      }
      assert.ok(early && min>.81, [x,speed,guest,min].join());
      assert.equal(crowd.peds.length,1);
      assert.equal(crowd.snapshot()[0].length,11);
      assert.ok(Math.abs(p.x-.4)<.05 && p.z < -5);
    }
  }
});

test('a queue behind a stopped player holds its line, then eases back into motion in order', () => {
  const crowd = street([row(8,.4,8),row(2,.4,4)],-.05,.52);
  const [runner,walker] = crowd.peds;
  const player = visitor(.4,0);
  for (let i=0; i<200; i++) {
    crowd.step(.05,{ players:[player] });
    assert.ok(runner.z-walker.z>1 && walker.z>1);
    for (const p of crowd.peds) assert.ok(p._dir===1 && Math.abs(p.x-.4)<.05);
  }
  assert.equal(walker.speed,0);
  assert.equal(runner.speed,0);
  for (let i=0; i<100; i++) {
    const previous = [runner.speed,walker.speed];
    crowd.step(.05);
    assert.ok(runner.z-walker.z>1);
    for (const [j,p] of crowd.peds.entries()) assert.ok(p.speed-previous[j] <= .09001);
  }
  assert.ok(walker.z < -3 && Math.abs(walker.speed-runner.speed)<.05);
});

test('centre-line walkers pass on their own right regardless of update order', () => {
  for (const reversed of [false,true]) {
    const rows = [row(2,0,2.2),row(3,0,-2.2,-1)];
    const crowd = street(reversed ? rows.reverse() : rows);
    for (let i=0; i<90; i++) {
      crowd.step(.05);
      const [a,b] = crowd.peds;
      assert.ok(distance(a,b)>.80);
      for (const p of crowd.peds) assert.ok(p.x*p._dir>=0);
    }
    for (const p of crowd.peds) assert.ok(p.z*p._dir<-2 && Math.abs(p.x*p._dir-.4)<.06);
  }
});

test('velocity tracks reset across warps, vehicle changes and floors without speculative sidesteps', () => {
  const crowd = street([row(2,.4,4)]);
  const [p] = crowd.peds;
  for (const player of [visitor(.4,-38),visitor(.4,-4),{...visitor(.4,-3.5),onFoot:false},visitor(.4,-3),
    {...visitor(.4,-2.5),y:246},visitor(.4,-2)]) {
    crowd.step(.05,{players:[player]});
    assert.ok(Math.abs(p.x-.4)<1e-6);
  }
});

test('a jogger holds back for an oncoming pedestrian, then passes without displacing either walker', () => {
  for (const reversed of [false,true]) {
    const rows = [row(8,.4,8),row(2,.4,4),row(5,-.4,-2,-1)];
    const crowd = street(reversed ? rows.reverse() : rows);
    const [runner,slower,other] = [8,2,5].map(id => crowd.peds.find(p => p.id === id));
    let eased = false, passed = false;
    for (let i=0; i<180; i++) {
      crowd.step(.05);
      if (other.z < runner.z) {
        assert.ok(runner.x > .25 && runner.z > slower.z);
        if (runner.speed < 1.6) eased = true;
      } else if (runner.z < slower.z && runner.x < -.4) passed = true;
      assert.ok(slower.x >= .35 && other.x < -.35);
      assert.ok(distance(slower,runner)>.8 && distance(other,runner)>.8);
      assert.ok(runner.speed>1);
    }
    assert.ok(eased && passed);
    assert.ok(Math.abs(runner.x-.4)<.08 && runner.z < slower.z - 4);
  }
});
