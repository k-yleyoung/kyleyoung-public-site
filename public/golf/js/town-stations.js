import { VENUES } from './town-progress.js';
import { INTERIOR } from './interiors.js';

const counters = {
  coffee:['cafe seating','bar'], cinema:['cinema lobby','counter'], ymca:['gymnasium','sales-desk'],
  garage:['service bay','tool-bench'], market:['bakery and deli','bakery-case'], lanes:['sports grill','bar'],
};
export function venueKey(building) { return Object.keys(VENUES).find(k => VENUES[k].type === building?.venue); }
const inside=(p,r)=>Math.abs(p.x-r.x)<r.w/2&&Math.abs(p.z-r.z)<r.d/2;

// All hotspots use standing positions on the public side of the fixture, in the same room.
export function townStations(building,layout,env) {
  const key=venueKey(building);
  if(!key)return [];
  const points=[];
  function add(room,prop,id,label,index=0) {
    if(!room)return;
    let x=room.x,z=room.z;
    if(prop) {
      const dx=Math.sin(prop.rot),dz=-Math.cos(prop.rot);
      x=prop.x+dx*(prop.w/2+.64);z=prop.z+dz*(prop.d/2+.64);
    }
    let best=null, distance=Infinity;
    for(let dx=-2;dx<=2;dx+=.25)for(let dz=-2;dz<=2;dz+=.25){
      const p={x:x+dx,z:z+dz},d=dx*dx+dz*dz;
      if(d>=distance||!inside(p,room)||env.blocked(p.x,p.z,INTERIOR.avatarRadius+.025))continue;
      best=p;distance=d;
    }
    if(best)points.push({...best, id, label, index, room:room.name, kind:'activity', reach:1.48});
  }
  if(key==='lanes') {
    let cabinet=0,lane=0;
    for(const prop of layout.props) {
      const room=layout.rooms.find(r=>inside(prop,r));
      if(prop.kind==='bowling-lane')add(room,prop,'bowling','Bowl ten frames · lane '+(++lane),lane);
      if(prop.kind==='arcade-cabinet') {
        const id=cabinet++%2===0?'river':'signal';
        add(room,prop,id,id==='river'?'Play River Relay':'Play Signal Box',cabinet);
      }
    }
  }
  if(counters[key]) {
    const [name,type]=counters[key], room=layout.rooms.find(r=>r.name===name);
    const prop=layout.props.find(q=>q.kind===type&&room&&inside(q,room));
    add(room,prop,key==='market'?'bakery':key==='lanes'?'grill':'counter',key==='garage'?'Open personal garage':'Town jobs');
  }
  return points;
}
export function stationRoom(layout,x,z){ return layout.rooms.find(r=>inside({x,z},r))?.name??''; }
