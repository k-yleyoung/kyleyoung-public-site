// The four bays, job log and scoreboards share the wallet's transaction and survive a browser restart.
import { GAME_NAMES } from './town-games.js';

export const ROAD_CARS = ['car','suv','pickup','truck','coupe','rally'];
export const PAINTS = { 'Lake blue':0x367998, 'Persimmon':0xcc583e, 'Pine green':0x3a7260, 'Sunflower':0xe0b143, 'Pearl':0xe7e4d6, 'Midnight':0x303848 };
export const PRICES = { paint:15, tune:65, repair:25 };
export const JOBS = {
  marquee: { name:'Marquee Run', pay:110, intro:'Pick up the matinee posters, deliver a set to the Y, then drive the rest to the cinema.', steps:[
    ['coffee','counter','Collect the poster tube at the coffee counter.','Collect posters'],
    ['ymca','counter','Pin the first set to the YMCA noticeboard.','Post matinee flyers'],
    ['cinema','drive','Drive to the cinema entrance and come to a stop.'],
    ['cinema','counter','Hand the remaining posters to the lobby desk.','Deliver posters'],
  ]},
  league: { name:'League Night', pay:145, intro:'Pick up a blank scorecard at the grill, bowl ten frames, then turn in your card.', steps:[
    ['lanes','grill','Collect a league scorecard at the sports grill.','Collect scorecard'],
    ['lanes','bowling','Finish a ten-frame game at any lane.'],
    ['lanes','grill','Return the completed card to the sports grill.','Turn in scorecard'],
  ]},
  dispatch: { name:'After-Hours Dispatch', pay:135, intro:'Collect the service ticket at the workshop, test an arcade cabinet, then file the ticket at the cinema.', steps:[
    ['garage','counter','Pick up the service ticket at the workshop bench.','Collect service ticket'],
    ['lanes','arcade','Finish River Relay with 100 points or clear all three Signal Box yards.'],
    ['cinema','counter','Deliver the signed ticket to the cinema lobby.','File service ticket'],
  ]},
  market: { name:'Market Day', pay:95, intro:'Collect the bakery order, bring a road vehicle to the coffeehouse, then hand over the delivery.', steps:[
    ['market','bakery','Collect the morning order at the bakery counter.','Collect bakery order'],
    ['coffee','drive','Bring a road vehicle to the coffeehouse and stop.'],
    ['coffee','counter','Deliver the bakery order at the coffee counter.','Deliver bakery order'],
  ]},
};
export const VENUES = {
  lanes:{type:'bowling alley',name:'The Fast Lane',note:'Ten-pin bowling, two arcade games and the sports grill'},
  garage:{type:'service garage',name:'Personal garage',note:'Four bays, paint, engine tuning and repairs at the workshop'},
  cinema:{type:'cinema',name:'B&B Chillicothe Grand 6',note:'Cinema lobby and matinee deliveries'},
  coffee:{type:'coffeehouse',name:'Missouri Coffee Company',note:'Coffee counter and town deliveries'},
  market:{type:'grocery',name:'Chillicothe Hy-Vee',note:'Bakery, deli, floral department and groceries'},
  ymca:{type:'recreation hall',name:'Grand River YMCA',note:'Gymnasium, fitness room and noticeboard'},
  shops:{type:'shopping center',name:'Park Center',note:'Shoe shop and fitting benches'},
};
export function emptyTown() { return { bays:Array(4).fill(null), jobs:{}, best:{}, active:null }; }
const num=(v,max)=>Number.isSafeInteger(v)&&v>=0?Math.min(v,max):0;
const has=(object,key)=>Object.hasOwn(object,key);
const license = id => typeof id==='string'&&/^(?:park|traffic):\d{1,9}$/.test(id);
export function readTown(data) {
  const t=emptyTown();
  if(!data||typeof data!=='object')return t;
  t.bays=t.bays.map((_,i)=>{
    const car=data.bays?.[i];
    if(!car||!license(car.id)||!ROAD_CARS.includes(car.kind))return null;
    return {id:car.id,kind:car.kind,colour:num(car.colour,0xffffff),tune:car.tune===true,condition:num(car.condition??100,100)};
  });
  for(const key of Object.keys(JOBS))t.jobs[key]=num(data.jobs?.[key],99999);
  for(const key of Object.keys(GAME_NAMES))t.best[key]=num(data.best?.[key],999999);
  const a=data.active;
  if(a&&has(JOBS,a.id)&&Number.isInteger(a.stage)&&a.stage>=0&&a.stage<JOBS[a.id].steps.length)t.active={id:a.id,stage:a.stage};
  return t;
}
export function townAction(t, cash, action) {
  const result=(status,delta=0)=>({status,delta});
  const {type,id,slot}=action;
  if(type==='job-start') {
    if(t.active||!has(JOBS,id))return result('unavailable');
    t.active={id,stage:0};return result('started');
  }
  if(type==='job-cancel') { if(!t.active||t.active.id!==id)return result('unavailable');t.active=null;return result('canceled'); }
  if(type==='job-step') {
    if(!t.active||t.active.id!==id||t.active.stage!==action.stage)return result('unavailable');
    if(++t.active.stage<JOBS[id].steps.length)return result('advanced');
    t.jobs[id]=(t.jobs[id]??0)+1;t.active=null;return result('completed',JOBS[id].pay);
  }
  if(type==='score') {
    if(!has(GAME_NAMES,id)||!Number.isSafeInteger(action.score)||action.score<0)return result('unavailable');
    t.best[id]=Math.max(t.best[id]??0,Math.min(999999,action.score));return result('scored');
  }
  if(!Number.isInteger(slot)||slot<0||slot>=t.bays.length)return result('unavailable');
  const car=t.bays[slot];
  if(type==='store') {
    const v=action.car;
    if(!v||!license(v.id)||!ROAD_CARS.includes(v.kind)||!Number.isInteger(v.colour)||v.colour<0||v.colour>0xffffff)return result('unavailable');
    if(car&&car.id!==v.id||t.bays.some((c,i)=>i!==slot&&c?.id===v.id))return result('occupied');
    t.bays[slot]={id:v.id,kind:v.kind,colour:car?.colour??v.colour,tune:car?.tune??false,condition:num(v.condition,100)};
    return result('stored');
  }
  if(!car||car.id!==id)return result('unavailable');
  if(type==='release'){t.bays[slot]=null;return result('released');}
  if(type==='condition'){
    if(!Number.isInteger(action.value)||action.value<0||action.value>100)return result('unavailable');
    car.condition=action.value;return result('updated');
  }
  if(!has(PRICES,type))return result('unavailable');
  if(type==='paint'&&(!has(PAINTS,action.paint)||car.colour===PAINTS[action.paint])||
    type==='tune'&&car.tune||type==='repair'&&car.condition===100)return result('unchanged');
  if(cash<PRICES[type])return result('insufficient');
  if(type==='paint')car.colour=PAINTS[action.paint];
  if(type==='tune')car.tune=true;
  if(type==='repair')car.condition=100;
  return result('serviced',-PRICES[type]);
}
