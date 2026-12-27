import assert from 'node:assert/strict';
import test from 'node:test';
import { buildLanes, Traffic } from '../../public/golf/js/traffic.js';
import { seeded } from './drive-helpers.mjs';

const streets = [
  [[0,145],[-8,72],[2,16],[0,0]],
  [[0,0],[2,-16],[0,-140]],
  [[-140,0],[-19,4],[0,0]],
  [[0,0],[125,0]],
].map((pts,id) => ({
  id, pts, kind:'tertiary', name:id < 2 ? 'Main' : 'Cross',
  lanes:2, width:7.5, speed:13.4, a:id%2 ? 0 : -1, b:id%2 ? -1 : 0,
}));
const graph = () => buildLanes(streets, [[0,0]], { minX:-140,maxX:125,minZ:-140,maxZ:145 });

test('building more turns never rescans the interior of an approach lane for each destination', () => {
  // Count reads rather than time: the result is independent of CPU and test runner load.
  const reads = allTurns => {
    const lanes = graph();
    let n = 0;
    for (const lane of lanes) {
      if (!allTurns) lane.next = lane.next.slice(0,1);
      const mid = Math.floor(lane.pts.length/2);
      const point = lane.pts[mid];
      if (lane.pts.length > 6) Object.defineProperty(lane.pts,mid,{get() { ++n; return point; }});
    }
    const traffic = new Traffic(lanes,{maxCars:0});
    return { reads:n, turns:traffic._conns.length };
  };
  const one = reads(false), all = reads(true);
  assert.ok(all.turns > one.turns * 2 && one.reads > 0);
  assert.equal(all.reads,one.reads);
});

test('turn conflict pruning agrees with exhaustive checks at a curved four-way junction', () => {
  const copy = structuredClone(streets);
  const lanes = graph();
  assert.deepEqual(streets,copy);
  const traffic = new Traffic(lanes,{maxCars:0});
  let conflicts = 0, clear = 0;
  for (const a of traffic._conns) {
    assert.deepEqual(a.pts[0],lanes[a.fromLane].pts.at(-1));
    assert.deepEqual(a.pts.at(-1),lanes[a.toLane].pts[0]);
    for (const b of traffic._conns) {
      if (a === b) continue;
      const sibling = a.fromLane === b.fromLane;
      const conflict = !sibling && (a.toLane === b.toLane || a.pts.some(([x,z]) =>
        b.pts.some(([u,v]) => Math.hypot(x-u,z-v) < 2.8)));
      assert.equal(a.siblings.includes(b),sibling);
      assert.equal(a.conflicts.includes(b),conflict);
      if (conflict) conflicts++;
      else if (!sibling) clear++;
    }
  }
  assert.ok(conflicts > 0 && clear > 0);
});

test('reused bend samples preserve speed limits for straightaways, curved approaches and short turns', () => {
  const traffic = new Traffic(graph(),{maxCars:0});
  let curves = 0, straight = 0, short = 0;
  for (const { pts,cum,speed,length,vlim } of [...traffic._paths,...traffic._conns]) {
    // Independent linear interpolation for each station, including clamped endpoints.
    const at = s => {
      const i = cum.findIndex(d => d > s);
      if (i < 0) return pts.at(-1);
      const t = (s-cum[i-1])/(cum[i]-cum[i-1]);
      return pts[i-1].map((p,j) => p+(pts[i][j]-p)*t);
    };
    const c = Math.min(4,length/2);
    if (c < 4) short++;
    for (const [i,d] of cum.entries()) {
      const s = Math.max(0,Math.min(d-c,length-2*c));
      const [x,z] = at(s), [u,v] = at(s+c), [a,b] = at(s+2*c);
      const area = Math.abs((u-x)*(b-z)-(v-z)*(a-x));
      const radius = c <= .2 || area <= 1e-9 ? Infinity :
        Math.hypot(u-x,v-z)*Math.hypot(a-u,b-v)*Math.hypot(a-x,b-z)/(2*area);
      const limit = Math.min(speed,Math.sqrt(2.8*radius));
      assert.equal(vlim[i],limit);
      if (limit < speed) curves++;
      if (!Number.isFinite(radius)) straight++;
    }
  }
  assert.ok(curves && straight && short);
});

test('the original wet-road trajectory survives a tight bend, junction and return to full speed', () => {
  const lanes = graph();
  const traffic = new Traffic(lanes,{maxCars:0,rng:seeded(97)});
  const car = traffic._newCar(lanes[0],68,11);
  // Positions and speeds sampled every two seconds before changing the lane solver.
  for (const [x,z,speed] of [
    [-2.844116,53.082845,12.530141], [1.479381,28.871277,11.236432], [2.959536,9.581613,9.158268],
    [3.031415,-10.16961,10.589793], [3.477236,-32.881612,12.005],
  ]) {
    for (let i = 0; i < 60; i++) traffic.step(1/30,.55);
    assert.ok(Math.hypot(car.x-x,car.z-z) < 1e-5);
    assert.ok(Math.abs(car.speed-speed) < 1e-5);
  }
});

test('the obstacle shortlist retains the exact radial boundary and excludes the driver’s own body', () => {
  const lanes = graph();
  const traffic = new Traffic(lanes,{maxCars:0,rng:seeded(5)});
  const car = traffic._newCar(lanes[6],20,8);
  const offsets = [[0,0],[20,0],[32,32],[0,42],[-42,-8],[-14,34],[47,0],[11,-50]];
  const obstacles = offsets.map(([x,z],i) => ({x:car.x+x,z:car.z+z,r:i+1,owner:i ? null : car}));
  const look = 22;
  traffic._obstacleAhead(car,look,obstacles);
  assert.deepEqual(traffic._near,obstacles.filter(o => o.owner !== car &&
    Math.hypot(o.x-car.x,o.z-car.z) < look+o.r+car.length+10));
});

test('on phones the lanes are packed into one row of numbers, and the same traffic drives on them', () => {
  const seeded = () => { let seed = 7; return () => (seed = (seed * 16807) % 2147483647) / 2147483647; };
  const drive = (pack) => {
    const lanes = graph(), before = lanes.map((l) => l.pts), traffic = new Traffic(lanes, { rng: seeded(), maxCars: 24, streetLife: true });
    const parked = before.filter((_, i) => i % 3 === 0).map((pts) => { const [x, z] = pts[pts.length >> 1]; return { x: x + 1.2, z: z + 0.4, heading: 0.3, width: 2, length: 4.6, car: { x: x + 1.2, z: z + 0.4 } }; });
    traffic.setKerbCars(parked);
    if (pack) {
      traffic.packLanes();
      traffic.packLanes(); // a second time changes nothing
      lanes.forEach((l, i) => assert.deepEqual(l.pts, before[i]));
      assert.ok(lanes.some((l) => l.pts !== l.pts), 'made on demand');
      const kerb = [...traffic._kerbOn.keys()];
      traffic.setKerbCars(parked);
      assert.deepEqual([...traffic._kerbOn.keys()], kerb, 'parked cars are found along packed lanes too');
    }
    assert.ok(traffic._kerbOn.size > 0);
    const seen = [];
    for (let i = 0; i < 600; i++) {
      traffic.step(1 / 30, [{ id: 'me', x: 0, z: 0, heading: i / 100, r: 0.5 }]);
      if (i % 20 === 0) seen.push(traffic.cars.map((c) => [c.id, c.x, c.z, c.speed]));
    }
    assert.ok(seen.at(-1).length > 3);
    return seen;
  };
  assert.deepEqual(drive(true), drive(false));
});

test('things in the road use the same records step after step, except the one a driver is steering round', () => {
  const lanes = graph();
  const traffic = new Traffic(lanes,{maxCars:0,rng:seeded(5)});
  const list = [{x:1,z:2,r:1,y:4},{x:30,z:2,r:2,heading:0,width:2,speed:9,empty:true},{x:NaN,z:0,r:1}];
  traffic.setObstacles(list);
  const [first,second] = traffic._obstacles, [mover] = traffic._fast;
  assert.deepEqual([first.x,first.z,first.r,first.y,first.halfWidth,first.empty],[1,2,1,4,undefined,false]);
  assert.deepEqual([second.halfWidth,second.fx,second.fz,second.empty],[1,0,-1,true]);
  assert.deepEqual([mover.x,mover.vx,mover.vz,mover.half],[30,0,-9,1]);
  traffic.setObstacles([list[1],list[0]]);
  assert.equal(traffic._obstacles[0],first);
  assert.deepEqual([first.x,first.halfWidth,first.empty,traffic._obstacles[1].halfWidth],[30,1,true,undefined]);
  assert.ok(Number.isNaN(first.y), 'no height left over from the last step');
  traffic.setObstacles(null);
  assert.equal(traffic._obstacles.length+traffic._fast.length,0);
  const car = traffic._newCar(lanes[6],20,8);
  const fx = Math.sin(car.heading), fz = -Math.cos(car.heading);
  traffic.setObstacles([{x:car.x+30*fx-0.9*fz,z:car.z+30*fz+0.9*fx,r:0.3}]); // on the right of the lane
  const block = traffic._blockAhead(car,40,0);
  assert.ok(block > 20 && block < 31, 'in the way');
  traffic._evade(car,block,40,8,0,0);
  assert.notEqual(car._evadeObs,traffic._obstacles[0]);
  assert.equal(car._evadeObs?.x,traffic._obstacles[0].x);
});
