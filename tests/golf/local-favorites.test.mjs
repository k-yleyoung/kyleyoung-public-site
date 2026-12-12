import assert from 'node:assert/strict';
import test from 'node:test';
import { TownLife } from '../../public/golf/js/town-life.js';
import { VENUES } from '../../public/golf/js/town-progress.js';
import { NeighborGreeting } from '../../public/golf/js/neighbor.js';

function fixture() {
  const ped={id:0,x:150,y:10,z:1576,heading:Math.PI,state:'walk'};
  const doors={};
  for(const [i,id] of ['coffee','drivein','gallery','dealer','library'].entries()) {
    doors[id]={x:230+i*28,z:1600,allowed:true};
  }
  const messages=[];
  const r={
    player:{mode:'foot',x:150,z:1579,y:10},systems:{peds:{peds:[ped]}},cam:{yaw:0},
    time:1,hud:{showNotice:t=>messages.push(t),toast:t=>messages.push(t),showConversation(){}},
    loadout:{holstered:true},world:{buildingAt:()=>null},
    town:{state:{},doors},visibleWeather:{time:309,morning:true},
  };
  const g=new NeighborGreeting();
  g.update(r,{greet:true});
  r.time+=.81;
  g.update(r,{});
  return {g,r,ped,messages};
}

test('a walker offers choices, accepts only an explicit route and remembers an actual arrival',()=>{
  const {g,r,messages}=fixture();
  assert.equal(g.tip.total,3);
  const first = g.tip;
  g.update(r,{anotherTip:true});
  assert.notEqual(g.tip.id,first.id);
  g.more=true;
  g.update(r,{});
  assert.equal(g.tip.number,3);
  g.update(r,{anotherTip:true});
  assert.equal(g.tip.id,first.id);
  assert.equal(r.town.waypoint,undefined);
  g.tapped=true;
  g.update(r,{});
  assert.equal(r.town.waypoint,first.id);
  assert.equal(g.progress.count,0);
  g.arrive(r,'cinema');
  assert.equal(g.progress.count,0);
  g.arrive(r,first.id);
  g.arrive(r,first.id);
  assert.equal(g.progress.count,1);
  assert.equal(messages.filter(m=>m.includes('1/12')).length,1);
  assert.equal(g.revisit(r,first.id),false);
  r.town.waypoint=null;
  assert.equal(g.favorites(r).list[0].name,first.venue);
  assert.equal(g.revisit(r,'unknown'),false);
  assert.equal(g.revisit(r,first.id),true);
  assert.equal(g.progress.count,1);
});

test('a reply cannot take over a selection or activity started while the person was talking',()=>{
  for(const change of [r=>{r.town.waypoint='lanes';},r=>{r.streetJobs={active:true};},
    r=>{r.hud.overlayOpen=true;},r=>{r.player.mode='vehicle';},r=>{r.socialOpen=true;},r=>{r.time+=9;}]){
    const {g,r}=fixture();
    change(r);
    const path=r.town.waypoint;
    g.update(r,{greet:true,anotherTip:true});
    assert.equal(r.town.waypoint,path);
    assert.equal(g.tip,null);
    assert.equal(g.available,false);
  }
  const {g,r}=fixture();
  r.town.doors[g.tip.id].allowed=false;
  g.update(r,{greet:true});
  assert.equal(r.town.waypoint,undefined);
  assert.equal(g.route,null);
});

test('changing routes cancels discovery and saved visits filter duplicates and invalid venues',t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const store=new Map([['cta.localFavorites.v1','["coffee","coffee","invalid","__proto__"]']]);
  Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},configurable:true});
  t.after(()=>{ if (old) Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage; });
  const {g,r}=fixture();
  assert.equal(g.progress.count,1);
  const id=g.tip.id;
  g.update(r,{greet:true});
  r.town.waypoint='lanes';
  g.update(r,{});
  r.town.waypoint=id;
  g.arrive(r,id);
  assert.equal(g.progress.count,1);
  const other=fixture();
  const chosen=other.g.tip.id;
  other.g.update(other.r,{greet:true});
  other.g.arrive(other.r,chosen);
  const restored=new NeighborGreeting();
  assert.ok(restored.visited.has(chosen));
  assert.equal(restored.progress.count,2);
  store.set('cta.localFavorites.v1','{');
  assert.equal(new NeighborGreeting().progress.count,0);
});

test('entering a suggested venue without an activity marker still earns the visit',()=>{
  const {r,g}=fixture();
  const id='welcomeCenter';
  r.neighbor=g;
  r.town.r=r;
  r.town.waypoint=id;
  g.route={id};
  const inside={b:{venue:VENUES[id].type},layout:{rooms:[],props:[]},env:{}};
  TownLife.prototype.attachInterior.call(r.town,inside);
  assert.deepEqual(inside.stations,[]);
  assert.equal(g.visited.has(id),true);
  assert.equal(r.town.waypoint,null);
  assert.equal(g.route,null);
});
