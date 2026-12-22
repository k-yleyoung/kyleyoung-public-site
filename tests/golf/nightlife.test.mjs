import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {layoutFor, interiorEnv, canEnter, exteriorAccess} from '../../public/golf/js/interiors.js';
import {CLUBS, nightBuilding, DanceRound, MAX_DANCE} from '../../public/golf/js/nightlife.js';
import {JOBS, VENUES, readTown, emptyTown, townAction} from '../../public/golf/js/town-progress.js';
import {venueFood} from '../../public/golf/js/service-venues.js';
import {townStations, stationRoom, venueKey} from '../../public/golf/js/town-stations.js';

test('the three fictional sites have working street entrances and walking routes to all six station positions', async()=>{
  const root=new URL('../../public/golf/data2/',import.meta.url);
  const world=await loadCityWorld(root.href,null,async url=>new Response(await readFile(new URL(url))));
  const outdoors=worldEnv(world);
  const clubs=world.course.buildings.filter(b=>b.nightclub);
  assert.equal(clubs.length,3);
  for(const b of clubs) {
    const key=b.nightclub;
    assert.equal(venueKey(b),key);
    assert.equal(VENUES[key].name,b.venueName);
    assert.ok(canEnter(world,b));
    assert.deepEqual(exteriorAccess(b,outdoors).slice(0,2),b.door.slice(0,2));
    assert.equal(nightBuilding(b),b);
    const named={...b,door:null,venue:null,name:'A real business',nightclub:null};
    assert.equal(nightBuilding(named),named);
    const layout=layoutFor(b,b.id), env=interiorEnv(layout);
    assert.equal(layout.noWeapons,false); // weapons may be drawn in every interior but a school's (owner decision, Dec 2026)
    const [x,z]=layout.entry, visited=new Set(), queue=[[x,z]];
    for(const [a,c] of queue){
      for(const [u,v] of [[a+.25,c],[a-.25,c],[a,c-.25],[a,c+.25]]){
        const k=Math.round(4*u)+128*Math.round(4*v);
        if(!visited.has(k)&&!env.blocked(u,v,.38)){visited.add(k);queue.push([u,v]);}
      }
    }
    const stations=townStations(b,layout,env);
    assert.equal(stations.length,6);
    for(const s of stations){
      assert.equal(stationRoom(layout,s.x,s.z),s.room);
      assert.ok(queue.some(([u,v])=>Math.hypot(u-s.x,v-s.z)<.3),s.id);
    }
    for (const item of CLUBS[key].food) assert.equal(venueFood(key,item.id),item);
    assert.equal(env.blocked(0,-2.3),true);
  }
  assert.deepEqual(JOBS.midnightSet.steps.map(s=>s.slice(0,2)),[['rail','dj'],['glow','drive'],['glow','dj']]);
});

test('the rhythm window handles song offsets, taps between cues and dropped frames',()=>{
  for (const club of Object.keys(CLUBS))for(const track of [0,1,2]){
    const game=new DanceRound(club,12.4,track);
    assert.equal(game.start,17);
    for(const q of game.notes){
      game.step(q.at-.5,q.lane);
      game.step(q.at+.1,q.lane);
      game.step(q.at+.11,q.lane);
    }
    assert.equal(game.score,MAX_DANCE);
    assert.equal(game.longest,16);
    assert.ok(game.finished);
  }
  const game=new DanceRound('rail',0);
  game.step(4,'R');game.step(5.22,'L');game.step(6,'R');game.step(30,'L');
  assert.equal(game.score,165);assert.equal(game.longest,2);assert.equal(game.combo,0);assert.ok(game.finished);
});

test('dance awards pay only the improvement per club and persist in existing wallets',()=>{
  let t=readTown({radio:'off'});
  const run=(score,id='rail')=>townAction(t,100,{type:'dance-result',id,score});
  assert.equal(run(1601).status,'unavailable');
  assert.equal(run(450.5).status,'unavailable');
  assert.equal(run(999,'__proto__').status,'unavailable');
  assert.equal(run(650).delta,15);
  t=readTown(JSON.parse(JSON.stringify(t)));
  assert.equal(run(650).delta,0);
  assert.equal(run(1600).delta,45);
  assert.equal(run(710).delta,0);
  assert.equal(run(1600,'glow').delta,60);
  assert.equal(run(1600,'gilt').delta,60);
  assert.deepEqual(t.dance,{rail:1600,glow:1600,gilt:1600});
});

test('tips and bar orders never overdraw and only use listed amounts',()=>{
  const t=emptyTown();
  const pay=(amount,cash=100)=>townAction(t,cash,{type:'stage-tip',id:'rail',amount});
  assert.equal(pay(5).delta,-5);assert.equal(pay(5,4).status,'insufficient');
  for(const n of [0,5.1,-5,NaN,'5',500])assert.equal(pay(n).status,'unavailable');
  assert.equal(townAction(t,3,{type:'venue-food',venue:'glow',id:'lime'}).status,'insufficient');
  assert.equal(townAction(t,20,{type:'venue-food',venue:'glow',id:'lime'}).delta,-5);
});
