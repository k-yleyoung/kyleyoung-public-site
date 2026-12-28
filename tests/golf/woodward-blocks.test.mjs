import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { streetProbe } from './street-probe.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { buildWalkways } from '../../public/golf/js/peds.js';
import { planStreets, roadIndex } from '../../public/golf/js/streetkit.js';
import { WOODWARD_STREETS } from '../../public/golf/js/woodward-streets.js';
import { CORE_CROWN_FITS } from '../../public/golf/js/core-crown-survey.js';
import { treeHome } from '../../public/golf/js/tree-steps.js';
import { residentialCrownLookup } from '../../public/golf/js/residential-photo-trees.js';
import { withCalhounSite } from '../../public/golf/js/calhoun-site.js';
import { buildWaterTowers } from '../../public/golf/js/water-towers.js';
import { calhounPhotoIds } from '../../public/golf/js/calhoun-photo-homes.js';
import { broadwayPhotoIds } from '../../public/golf/js/broadway-photo-homes.js';
import { woodwardPhotoIds } from '../../public/golf/js/woodward-photo-homes.js';
import { eastpolkPhotoIds } from '../../public/golf/js/eastpolk-photo-homes.js';
import { kennedyPhotoIds } from '../../public/golf/js/kennedy-photo-homes.js';
import { CORRIDOR_TREES } from '../../public/golf/js/train-corridor.js';
import { TOWER, TOWER_CLEARING } from '../../public/golf/js/local-tower.js';
import { DRIVE_RETURNS } from '../../public/golf/js/dec21b-trees.js';
import { EVERGREENS, FALSE_RETURNS } from '../../public/golf/js/veg-survey-check.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async url => new Response(await readFile(new URL(url))));
const { course } = world;

test('the five street surveys keep all fifty exteriors grounded at both detail levels', () => {
  const ids = new Set([...woodwardPhotoIds,...calhounPhotoIds,...broadwayPhotoIds,...eastpolkPhotoIds,...kennedyPhotoIds]);
  assert.equal(ids.size,50);
  const byId = new Map(course.buildings.map(b => [b.id,b]));
  for (const id of ids) {
    const b = byId.get(id);
    assert.ok(b?.fit?.streetReference?.views?.length, String(id));
    const [near, far] = ['near','far'].map(lod => {
      const buf = new GeoBuffer();
      const result = buildBuilding(buf,b,{lod,ground:world.heightAt.bind(world),yardWorld:world});
      assert.deepEqual(result.warnings,[],String(id));
      assert.ok(buf.pos.length && buf.pos.every(Number.isFinite));
      return result;
    });
    assert.equal(near.floor,far.floor);
    assert.ok(near.triangles > far.triangles);
  }
});

test('sidewalks follow the pedestrian graph, clear porches and cross only the Broadway alley', () => {
  const items = planStreets(world, ()=>'town').get('town');
  const nodes = new Set(buildWalkways(course,world).filter(p=>p.kind==='sidewalk').flatMap(p=>p.pts.map(pt=>pt.join(','))));
  // The crossing follows the measured alley after street realignment.
  const atBroadway = roadIndex(course.roads.filter(r => r.id === 845657588 && r.kind === 'service'));
  const centre = atBroadway(910.9, 1282.4, .25);
  assert.ok(centre, 'Broadway alley meets the surveyed sidewalk');
  assert.equal(centre.road.width, 4.5);
  assert.equal(world.streetSurfaceAt(910.9, 1282.4), SURFACE.ROAD);
  // Here surfaceAt reads a one-metre world cell. Its centre can lie in
  // the alley even when the sampled sidewalk is just outside the edge.
  const within = hit => hit?.road === centre.road && hit.d <= centre.road.width/2;
  const g = course.surface;
  const cellCentre = (n, origin) => origin + (Math.floor((n-origin)/g.cell)+.5)*g.cell;
  let crossingSamples = 0;
  const astray = [];
  let span = 0, posts = 0;
  for (const r of WOODWARD_STREETS) {
    // `from` is the road map's own point; some of these streets have since moved onto their real line (street-lines.js).
    const mapped = i => course.movedStreets.find(m=>m.index===i)?.was ?? course.roads[i].pts;
    const road = course.roads.find((p,i)=>p.id===r.road && Math.hypot(mapped(i)[0][0]-r.from[0],mapped(i)[0][1]-r.from[1])<.1);
    assert.ok(road?.sidewalkSurvey);
    for (const [x,z] of [...r.poles??[], ...(r.props??[]).map(p=>[p.x,p.z])]) {
      posts++;
      // (a pole steps back where the street's real width reaches it: roadside-posts.js)
      if (!items.some(p=>Math.hypot(p.x-x,p.z-z)<1.2)) astray.push(`${x},${z} is not there`);
      if (world.streetSurfaceAt(x,z)!==SURFACE.ROUGH) astray.push(`${x},${z} stands on ${world.streetSurfaceAt(x,z)}`);
    }
    for (const [,pts] of r.walks) {
      for (const pt of pts) assert.ok(nodes.has(pt.join(',')),String(pt));
      for (let i=1;i<pts.length;i++) {
        const [x,z] = pts[i-1], dx = pts[i][0]-x, dz = pts[i][1]-z;
        const distance = Math.hypot(dx,dz), steps = Math.ceil(distance/.24);
        span += distance;
        for (let j=0;j<=steps;j++) {
          const a=x+dx*j/steps, b=z+dz*j/steps;
          for (const offset of [-.45,0,.45])
            assert.ok(!world.buildingAt(a+offset*dz/distance,b-offset*dx/distance));
          if (!j || j===steps) continue;
          const alley = r.road === 550186376 && Math.abs(a-911)<.4 &&
            (within(atBroadway(a,b,4)) || (world.surfaceAt(a,b) === SURFACE.ROAD &&
              within(atBroadway(cellCentre(a,g.x0),cellCentre(b,g.z0),4))));
          const t = world.streetSurfaceAt(a,b);
          if (alley && t === SURFACE.ROAD) crossingSamples++;
          const allowed = t===SURFACE.PATH || (alley && t===SURFACE.ROAD);
          assert.ok(allowed, allowed ? undefined : streetProbe(world,a,b));
        }
      }
    }
  }
  assert.ok(crossingSamples > 0, 'sidewalk still crosses Broadway alley');
  assert.ok(span>1700);
  assert.deepEqual(astray,[]);
  assert.equal(posts,30); // the two lamps of the overpass are rows of street-photo-rows.js now
});

test('the steel tower replaces the tank return and footprint only in the registered atlas', () => {
  assert.ok(buildWaterTowers(world).getObjectByName('calhoun-tower'));
  assert.ok(course.calhounSite.cleared);
  assert.ok(!world.buildingAt(995,1574));
  assert.equal(world.streetSurfaceAt(995,1574),SURFACE.ROUGH);
  assert.ok(!world.treesNear(1004.5,1577.5,1).some(t=>t.x===1004.5 && t.z===1577.5));
  const home = {id:71810723,kind:'house',src:'overture',poly:course.calhounSite.cleared};
  const site = {...course,calhounSite:null,buildings:[home]};
  const partial = {...site,outerEastAtlas:null};
  assert.equal(withCalhounSite(partial),partial);
  assert.equal(withCalhounSite(course),course);
  for (const change of [{fit:{}},{name:'Replacement'},{poly:home.poly.map(([x,z])=>[x+1,z])}]) {
    const buildings = [{...home,...change}];
    assert.equal(withCalhounSite({...site,buildings}).buildings,buildings);
  }
});

test('laser canopy profiles match distinct surviving trees and reject changed records', () => {
  const lookup = residentialCrownLookup(course);
  const partial = residentialCrownLookup({...course,outerWestAtlas:null});
  const rows = new Map(CORE_CROWN_FITS.map(r=>[Math.fround(r[0])+','+Math.fround(r[1]),r]));
  assert.equal(rows.size,9573);
  // Crowns cleared from the CPKC track clearance (train-corridor.js) no longer survive.
  for (const [x,z] of CORRIDOR_TREES) rows.delete(Math.fround(x)+','+Math.fround(z));
  // Nor do the crowns on the paved lot of the Dale Drive car park (local-tower.js clearTowerTrees).
  for (const [x,z] of CORE_CROWN_FITS) if (Math.hypot(x-TOWER[0],z-TOWER[1])<TOWER_CLEARING) rows.delete(Math.fround(x)+','+Math.fround(z));
  // The 2020 canopy south of the Mack shop is gone in the 2026 Linn
  // view (2813). Verify the measured return, the replacement and the
  // clearance explicitly. No other exclusions bypass the scan check.
  const old = rows.get('1349.5,1865.5');
  assert.deepEqual(old.slice(0,4), [1349.5,1865.5,16.71,3.5]);
  const shop = course.buildings.find(b => b.id === 871125722);
  assert.ok(shop.fit.streetReference.views.includes(2813) && shop.fit.features.some(f => f.kind === 'porch'));
  assert.equal(world.treesNear(old[0],old[1],.1).length,0);
  rows.delete('1349.5,1865.5');
  // View 3114 looks southwest across the now open lot at Edgerton.
  const former = rows.get('893.5,1994.5');
  assert.deepEqual(former.slice(0,4), [893.5,1994.5,17.39,4]);
  assert.ok(course.buildings.find(b => b.id === 550319375).fit.streetReference.views.includes(3114));
  assert.equal(world.treesNear(former[0],former[1],.1).length,0);
  rows.delete('893.5,1994.5');
  // The 2026 fronts on Thompson and Doniphan have open lawns or much
  // smaller plantings. Each retired scan must have its own newer views.
  for (const [x,z,h,r,id,views] of [
    // The new brick-and-stone frontage and paved drive occupy three
    // former tree positions in the 2026 view from North Washington.
    [200.5,-671.5,18.87,6,890006501,[3853]],
    [205.5,-669.5,17.23,5,890006501,[3853]],
    [198.5,-679.5,14.29,5,890006501,[3853]],
    [112.5,-547.5,16.4,3,189,[3351,3356]],
    [-39.5,-596.5,13.05,4.5,180,[3335,3343]],
    [-43.5,-591.5,12.96,6.5,180,[3335,3343]],
    [-61.5,-525.5,10.55,4,205,[980,981]],
    [-62.5,-518.5,10.17,4.5,205,[980,981]],
    [-44.5,-489.5,12.23,6,217,[3236,3329]],
    [-45.5,-483.5,11.83,5,217,[3236,3329]],
    // The Henry Street elevator's crib stands where this return was; 1920
    // shows bare galvanised wall and the annex, no tree (dec21 south pass).
    [682.5,2386.5,13.2,6,1027039046,[1920]],
  ]) {
    const row = rows.get(x+','+z);
    assert.deepEqual(row.slice(0,4),[x,z,h,r]);
    const ref = course.buildings.find(b => b.id===id).fit.streetReference;
    assert.ok(views.every(v=>ref.views.includes(v)));
    assert.equal(world.treesNear(x,z,.1).length,0);
    rows.delete(x+','+z);
  }
  // 3254 and 3255 look across the same front lawn from opposite sides.
  // The smaller return behind the fork belongs to the same crown. Retain
  // the surveyed trunk beside the flag and its full canopy dimensions.
  const flagHouse = course.buildings.find(b=>b.id===250);
  assert.ok([3254,3255,3257].every(v=>flagHouse.fit.clubGardenViews.includes(v)));
  assert.deepEqual(rows.get('-252.5,-387.5'),[-252.5,-387.5,13.7,5,8.27,4.76,73.2,4.31]);
  assert.equal(world.treesNear(-252.5,-387.5,.75).length,0);
  const fork = world.treesNear(-246.5,-386.5,.75);
  assert.equal(fork.length,1);
  const retained = lookup(...world.trees.subarray(fork[0]*5,fork[0]*5+5));
  assert.deepEqual([retained.height,retained.radius,retained.major,retained.minor,retained.base],
    [14.1,7.5,9.18,5.89,4.71]);
  rows.delete('-252.5,-387.5');
  // Broken Arrow 3317 and 938 put this oak on the lawn, west of the
  // garage drive. Its measured crown must survive the trunk correction.
  const oak = rows.get('-236.5,-621.5');
  assert.deepEqual(oak,[-236.5,-621.5,22.34,6,10.22,7.66,45.1,8.43]);
  const ranch = course.buildings.find(b=>b.id===173);
  assert.ok([3317,938].every(v=>ranch.fit.detailViews.includes(v)));
  assert.equal(world.treesNear(oak[0],oak[1],.1).length,0);
  assert.equal(world.streetSurfaceAt(oak[0],oak[1]),SURFACE.PATH);
  const moved = world.treesNear(-241.64,-617.64,.1);
  assert.equal(moved.length,1);
  const tree = world.trees.subarray(5*moved[0],5*moved[0]+5);
  assert.equal(world.streetSurfaceAt(tree[0],tree[1]),SURFACE.ROUGH);
  const crown = lookup(...tree);
  assert.deepEqual([crown.height,crown.radius,crown.major,crown.minor,crown.angle,crown.base],
    [oak[2],oak[3],oak[4],oak[5],oak[6]*Math.PI/180,oak[7]]);
  rows.delete('-236.5,-621.5');
  // The leaf-off survey places the fork beside the driveway, not on it.
  assert.deepEqual(rows.get('-285.5,14.5').slice(0,4),[-285.5,14.5,17.68,8]);
  assert.equal(world.treesNear(-285.5,14.5,.1).length,0);
  rows.delete('-285.5,14.5');
  // The photo modules list every other return that the street photos rule out. The fits without their tree must be
  // exactly the listed ones, so neither a wrong exclusion nor a tree lost some other way can hide here.
  const standing = new Map();
  // A trunk that a street's real line runs over steps back on to the verge (roadside-posts.js); it counts where the survey has it.
  const home = treeHome(course), at = (i) => home(world.trees[i],world.trees[i+1]).map(Math.fround).join();
  for (let i=0;i<world.trees.length;i+=5) standing.set(at(i),world.trees.subarray(i,i+5));
  const fits = ([,,h,r],t) => Boolean(t) && !(t[4]>.5) && Math.abs(t[2]-h)<.05 && Math.abs(t[3]-r)<.05;
  const lists = new Map(course.photoTreeExclusions.map(r=>[Math.fround(r[0])+','+Math.fround(r[1]),r]));
  const listed = [...rows].filter(([k,row])=>fits(row,lists.get(k))).map(([k])=>k);
  // veg-survey-check.js lists, place by place, the returns that were never a tree or whose tree is gone, and the trees that
  // are evergreens. The first must be gone; the others must stand where they stood, as tall and as wide, but as conifers.
  const spots = lists => new Set(Object.values(lists).flatMap(l=>l.flatMap((x,i)=>i%2?[]:[x+','+l[i+1]])));
  const condemned = spots(FALSE_RETURNS), evergreen = spots(EVERGREENS);
  let cleared = 0, green = 0;
  for (const [k,[x,z,h,r]] of [...rows]) {
    if (lists.has(k)) continue; // a photo module has settled this one, below
    const spot = Math.floor(x)+','+Math.floor(z), t = standing.get(k);
    if (condemned.has(spot)) { assert.equal(t,undefined,k+' is on the list and still stands'); cleared++; }
    else if (evergreen.has(spot) && t?.[4]>.5) { assert.ok(Math.abs(t[2]-h)<.05 && Math.abs(t[3]-r)<.05,k+' changed its size'); green++; }
    else continue;
    rows.delete(k);
  }
  assert.ok(cleared>0 && green>0,`${cleared} cleared, ${green} evergreen`);
  // A return on a surveyed drive or walk, or just past its end: a tall tree stands beside it instead, the same tree with
  // its measured crown, and a low one on the paving was a parked vehicle (dec21b-trees.js).
  let shifted = 0, low = 0;
  for (const [k,row] of [...rows]) {
    const [x,z,h,r,major,minor,angle,base] = row;
    if (fits(row,standing.get(k)) || fits(row,lists.get(k))) continue;
    // (measured from where it stood before it stepped out of a street or a pole line's wires, at most 2.6 m)
    const from = t => { const [a,b] = home(t[0],t[1]); return Math.hypot(a-x,b-z); };
    const beside = [...world.treesNear(x,z,DRIVE_RETURNS.reach+2.6)].map(i=>world.trees.subarray(5*i,5*i+5)).find(t=>from(t)<=DRIVE_RETURNS.reach+.01 && fits(row,t));
    if (beside) {
      assert.notEqual(world.streetSurfaceAt(beside[0],beside[1]),SURFACE.PATH,k);
      const crown = lookup(...beside);
      assert.ok(crown,k+' keeps its measured crown');
      [[crown.major,major],[crown.minor,minor],[crown.angle,angle*Math.PI/180],[crown.base,base]].forEach(([a,b])=>assert.ok(Math.abs(a-b)<1e-6,k));
      shifted++;
    } else {
      // (beside the strip where the drive has been carried on to the street's real edge)
      assert.ok(h<DRIVE_RETURNS.low && [[0,0],[.4,0],[-.4,0],[0,.4],[0,-.4]].some(([a,b])=>world.streetSurfaceAt(x+a,z+b)===SURFACE.PATH),`${k}: a tree of ${h} m is gone`);
      low++;
    }
    rows.delete(k);
  }
  assert.ok(shifted>0 && low<=5,`${shifted} beside a drive, ${low} low returns`);
  const treeless = [...rows].filter(([k,row])=>!fits(row,standing.get(k))).map(([k])=>k);
  assert.ok(listed.length>0);
  assert.equal(treeless.length,listed.length);
  assert.deepEqual(treeless,listed);
  for (const k of listed) rows.delete(k);
  for (let i=0;i<world.trees.length;i+=5) {
    const t = world.trees.subarray(i,i+5);
    if (!rows.delete(at(i))) continue;
    const crown = lookup(...t);
    assert.ok(crown && crown.major>=crown.minor && crown.minor>0 && crown.base<t[2]);
    assert.equal(lookup(t[0],t[1],t[2]+1,t[3],t[4]),null);
    assert.equal(partial(...t),null);
  }
  assert.equal(rows.size,0);
});
