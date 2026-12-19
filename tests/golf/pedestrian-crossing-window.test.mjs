import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { buildWalkways, Peds, pedestrianAnimation } from '../../public/golf/js/peds.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';

const look = [0,0,0,0];
const car = { x:1.7, z:54, y:240, heading:0, speed:8, width:1.8, r:2.3 };

test('a walker at Broadway and Calhoun waits for a safe far-lane gap and finishes without turning back', async () => {
  const data = new URL('../../public/golf/data2/', import.meta.url);
  const city = await loadCityWorld(data.href, null, async path => new Response(await readFile(new URL(path))));
  const crowd = new Peds(buildWalkways(city.course,city),city,{ max:1, streetLife:true, rng:() => .25 });
  const wi = crowd._ww.findIndex(w => w.crossing && !w.marking && Math.hypot(w.mx-928.1,w.mz-1539)<.1);
  const cross = crowd._ww[wi];
  assert.ok(cross?.len > 13);
  // Use the west sidewalk that ends at this crossing. Select its eastbound
  // link by geometry so additional city walks can change the graph indices.
  const west = cross.links[0].find(link => {
    const walk = crowd._ww[link >> 1];
    return !walk.crossing && walk.mx < cross.xs[0]-10;
  });
  assert.ok(Number.isInteger(west));
  const sidewalk = crowd._ww[west >> 1], choices = sidewalk.links[west & 1];
  const option = choices.indexOf(wi * 2);
  assert.ok(option >= 0);
  crowd.rng = () => (option + .5) / choices.length;
  const dir = west & 1 ? 1 : -1;
  crowd.applySnapshot([[2,921.15,1539.4,Math.PI/2,0,look,west >> 1,dir === 1 ? sidewalk.len-.15 : .15,dir,30,0]]);
  const [walker] = crowd.peds;
  let entered = false, min = Infinity;
  for (let frame=0; frame<330 && walker.x<cross.xs.at(-1); frame++) {
    // A northbound car coasting at 8 m/s from the next block.
    const heading = -.011, distance = 8 * frame * .05;
    const x = 930.25 + distance * Math.sin(heading), z = 1592.5 - distance * Math.cos(heading);
    crowd.step(.05,{ vehicles:[{ ...car, x,z,heading,y:city.heightAt(x,z) }] });
    if (frame === 20) assert.equal(pedestrianAnimation(walker),'watch-traffic');
    if (walker._w === wi) {
      entered = true;
      assert.equal(walker._dir,1);
      assert.ok(walker._hurry <= 0);
      if (city.surfaceAt(walker.x,walker.z) === SURFACE.ROAD) assert.ok(walker.speed > 1);
      min = Math.min(min,Math.hypot(walker.x-x,walker.z-z));
    }
  }
  assert.ok(entered && walker.x >= cross.xs.at(-1) && min>2);
});

function arrival(vehicle, { east=false, id=2, limp=false, path=[[-7,0],[7,0]], frames=7 } = {}) {
  const world = { heightAt:() => 240, inBounds:() => true,
    surfaceAt:x => Math.abs(x) < 5 ? SURFACE.ROAD : SURFACE.PATH };
  const crowd = new Peds([
    { kind:'footpath', pts:[[-15,0],[-7,0]] },
    { kind:'crossing', pts:path },
    { kind:'footpath', pts:[[7,0],[15,0]] },
  ],world,{ max:1, rng:() => .25, streetLife:true });
  const d = east ? -1 : 1;
  crowd.applySnapshot([[id,-7.1*d,0,Math.PI/2*d,0,look,east ? 2 : 0,east ? .1 : 7.9,d,20,0]]);
  if (limp) crowd.hurtOf = () => ({ part:'thigh', weight:1 });
  for (let i=0; i<frames; i++) crowd.step(.05, { vehicles:[vehicle] });
  assert.equal(crowd.snapshot()[0].length,11);
  return pedestrianAnimation(crowd.peds[0]);
}

test('opposite curbs and different walking speeds have distinct safe windows for the same lane', () => {
  assert.equal(arrival(car),'watch-traffic');
  assert.equal(arrival(car,{ east:true }),'walk');
  assert.equal(arrival(car,{ id:8 }),'run');
  const near = { ...car, x:-2.7 };
  assert.equal(arrival(near),'walk');
  assert.equal(arrival(near,{ east:true, frames:24 }),'watch-traffic');
  assert.equal(arrival(near,{ limp:true }),'watch-traffic');
});

test('the forecast follows a bent route and reversing traffic without blocking a usable gap', () => {
  const path = [[-7,0],[0,3],[7,0]];
  assert.equal(arrival({ ...car,x:0,z:48,heading:Math.PI,speed:-8 },{ path }),'watch-traffic');
  // The far lane is already clear by the time the pedestrian will reach it.
  assert.equal(arrival({ ...car,x:4.5,z:34,speed:10 }),'walk');
  assert.equal(arrival({ ...car,speed:-8 }),'walk');
  assert.equal(arrival({ ...car,airborne:true }),'walk');
  assert.equal(arrival({ ...car,y:251 }),'walk');
});
