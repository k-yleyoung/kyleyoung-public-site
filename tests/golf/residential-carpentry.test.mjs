import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { GeoBuffer, buildBuilding, frontOf, resolveStyle, MAT } from '../../public/golf/js/houses.js';
import { unsurveyed, landingHeight } from '../../public/golf/js/residential-carpentry.js';
import { neighborhoodPhotoFit } from '../../public/golf/js/neighborhood-photo-fits.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { surveyedYardSolids } from '../../public/golf/js/dale-yard.js';
import { SURFACE } from '../../public/golf/js/config.js';

const root = new URL('../../public/golf/data2/',import.meta.url);
const world = await loadCityWorld('/d/',null,async path => new Response(await readFile(new URL(path.slice(3),root))));
const ground = (x,z) => world.heightAt(x,z);
const get = id => world.course.buildings.find(b => b.id === id);
function build(b,lod='near',yardWorld=world) {
  const buf = new GeoBuffer();
  const opts = {ground,lod,style:resolveStyle(b),yardWorld};
  const report = buildBuilding(buf,b,opts);
  assert.ok(buf.pos.every(Number.isFinite));
  assert.ok(buf.idx.every(i=>i>=0 && i<buf.mat.length));
  return {buf,report};
}
test('sloping lots sample the entire front landing and preserve headroom',()=>{
  const P = (x,y,z)=>[x,y,z], frame={toWorld:(x,z)=>[x,z]};
  const edge = {L:10,top:4};
  const height = ground => landingHeight(P,5,edge,.22,'full',ground,frame);
  assert.equal(height(()=>-.8),.22);
  assert.ok(height((x,z)=>.08*x+.03*z)>.8);
  assert.equal(height(()=>3),edge.top-2.04);
});

test('surveyed homes, registered doors and authored materials opt out of inference',()=>{
  // Porches follow the photographed neighbours (neighbour-style.js), so the sample is found, not named.
  const both = ({buf:{mat}}) => mat.includes(MAT.LATTICE) && mat.includes(MAT.MULCH);
  // The inferred beds are counted as if no paving had been traced (paving-survey.js); in the town a bed gives way where
  // a traced drive, sidewalk or lot really lies at the door, which is only a few of them.
  const untraced = Object.create(world,{streetSurfaceAt:{value:(x,z) => world.surfaceAt(x,z)}});
  // Homes leave the guessed ones as photos match them (1,002 to 768 with routes 6 and 7, the audit and the landmarks);
  // of the 443 guessed both before and after the roofs from the air, 20 had both and 19 have them now. Which homes a photo
  // takes out next is chance, so the share of so few moves by itself: 27 of 489, then 19 of 444.
  const guessed = world.course.buildings.filter(unsurveyed);
  const inferred = guessed.filter(b => both(build(b,'near',untraced)));
  assert.ok(inferred.length > guessed.length * .03, `${inferred.length} of ${guessed.length}`);
  const skirted = inferred.filter(b => both(build(b)));
  // Fewer than forty homes are left in the sample, so a share alone turns on one of them: each home without its bed must
  // show the reason, traced paving over a good part of the four metres before its front wall. Most of the others have less.
  const paved = b => {
    const a = frontOf(b), f = [Math.sin(a), -Math.cos(a)], s = [Math.cos(a), Math.sin(a)];
    const out = b.poly.map(([x,z]) => x*f[0] + z*f[1]), along = b.poly.map(([x,z]) => x*s[0] + z*s[1]), wall = Math.max(...out);
    let hard = 0, all = 0;
    for (let t = Math.min(...along); t <= Math.max(...along); t += .25) for (let d = .25; d <= 4; d += .25, all++) {
      const x = (wall+d)*f[0] + t*s[0], z = (wall+d)*f[1] + t*s[1];
      if (world.streetSurfaceAt(x,z) === SURFACE.PATH && world.surfaceAt(x,z) !== SURFACE.PATH) hard++;
    }
    return hard / all;
  };
  for (const b of inferred) if (!skirted.includes(b)) assert.ok(paved(b) > .14, `${b.id} lost its bed with ${paved(b).toFixed(2)} of its front paved`);
  assert.ok(inferred.filter(b => paved(b) > .14).length < inferred.length * .6);
  assert.ok(skirted.length > inferred.length * .75, `${skirted.length} of ${inferred.length}`);
  const house = skirted[0];
  assert.ok(unsurveyed(house));
  for(const data of [{door:[1,2,3]},{fit:{features:[]}},{style:{trim:'#aaa'}},{style:{source:'seen'}}]){
    assert.ok(!unsurveyed({...house,...data}));
  }
  const {buf} = build(house);
  assert.ok(buf.mat.includes(MAT.LATTICE));
  assert.ok(buf.mat.includes(MAT.MULCH));
  assert.ok(!build(house,'far').buf.mat.includes(MAT.LATTICE));
  assert.deepEqual(build(house).buf.pos,buf.pos);
});

test('inferred entry and garden variation is stable in the streamed view',()=>{
  const homes = world.course.buildings.filter(unsurveyed).slice(0,180);
  // Photographed homes here mostly have plain stoops, so the rarer recessed porch is looked for in the whole town.
  const widths = new Set(), porches = new Set(world.course.buildings.filter(unsurveyed).map(b => resolveStyle(b).porch));
  let low = 0, n = 0;
  for(const b of homes) {
    const {buf} = build(b);
    const door = buf.mat.indexOf(MAT.DOOR);
    if(door<0) continue;
    const x=(buf.pos[door*3]+buf.pos[door*3+3])/2;
    const z=(buf.pos[door*3+2]+buf.pos[door*3+5])/2;
    if(buf.pos[door*3+1]<ground(x,z)+.06) low++;
    n++;
    if(!buf.mat.includes(MAT.MULCH)) continue;
    const points=buf.mat.flatMap((m,i)=>m===MAT.MULCH?[buf.pos[i*3]*buf.nrm[door*3+2]-buf.pos[i*3+2]*buf.nrm[door*3]]:[]);
    widths.add((Math.max(...points)-Math.min(...points)).toFixed(1));
  }
  assert.ok(n>145);
  assert.ok(low/n<.05);
  assert.ok(porches.size>=4);
  assert.ok(widths.size>=10);
});

test('nine outer houses on six streets match registered photographs without off-wall openings',()=>{
  const streets = new Set(), views = new Set();
  for(const id of [984742663,481742297,710037365,310177845,277842414,85223066,73543576,203597851,1601560725]){
    const b=get(id);
    assert.equal(neighborhoodPhotoFit(b),b);
    const ref=b.fit.streetReference;
    streets.add(ref.street);
    for(const v of ref.views) views.add(v);
    assert.ok(b.poly.some(([x,z])=>Math.hypot(x-ref.camera[0],z-ref.camera[1])<39));
    assert.ok(b.roofParts.length);
    const {buf,report}=build(b);
    assert.deepEqual(report.warnings,[],String(id));
    assert.ok(buf.mat.includes(MAT.DOOR));
    assert.ok(buf.mat.includes(MAT.GLASS));
    assert.ok(buf.triangles<1500 && build(b,'far').buf.triangles<=60);
  }
  assert.equal(streets.size,6);
  assert.equal(views.size,17);
  assert.equal(get(310177845).driveway.material,'gravel');
  assert.equal(surveyedYardSolids(get(481742297)).length,4);
  const yard=get(203597851);
  const gate=surveyedYardSolids(yard);
  assert.equal(gate.length,3);
  for(const point of gate.slice(0,2).flatMap(s=>s.poly)){
    assert.ok(Math.abs(point[1]-yard.entryWalk.path[0][1])>.65);
  }
});
