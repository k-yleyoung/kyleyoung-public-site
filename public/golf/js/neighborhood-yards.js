// Small-lot details inspired by the Desktop walks through Alexander (#567),
// Polk (#1103), Ridgecrest (#97) and Virginia (#689). These are inferences.
// Build in the near cell after the door and garage have found real wall space.
import * as THREE from 'three';
import { SURFACE } from './config.js';
const paint = c => new THREE.Color(c).toArray();
const concrete = ['#c5beb0','#b0ada3','#bcb5a6','#b8b4a9'].map(paint);
const greens = ['#536534','#657240','#455630','#78903b'].map(paint);
const bloom = ['#f3cf76','#c24848','#eeebe0','#b88abb'].map(paint);
const soil = paint('#513b2c'), edge = paint('#897665'), stone = paint('#b4ab99');

function wallPoint(frame, door, along, out) {
  const p = door.P(door.s + along,0,out);
  return frame.toWorld(p[0],p[2]);
}
const grade = (world,[x,z],lift=.043) => [x,world.heightAt(x,z)+lift,z];

// Refuse long, blocked, steep or oblique approaches. Stop on the first road
// edge. Buildings projecting in front of the porch can block their own path.
export function approach(world, frame, door, width, limit = 28) {
  const point = (side,d) => wallPoint(frame,door,side*width/2,d);
  const road = ([x,z]) => world.surfaceAt(x,z) === SURFACE.ROAD;
  let distance = 0, last;
  for (let d = .7; d <= limit; d += .68) {
    const [x,z] = point(0,d);
    if (road([x,z])) {
      let lo=d-.68, hi=d;
      for(let i=0;i<5;i++) {
        const m=(lo+hi)/2;
        if (road(point(0,m))) hi=m;
        else lo=m;
      }
      distance=lo;
      break;
    }
    const h = world.heightAt(x,z);
    if (last != null && Math.abs(last-h) > .19) return null;
    last=h;
    for (const side of [-1,0,1]) {
      const [px,pz] = point(side,d);
      const surf=world.surfaceAt(px,pz);
      if (surf!==SURFACE.ROUGH && surf!==SURFACE.PATH && surf!==SURFACE.ROAD &&
        !(d<1.6 && surf===SURFACE.BUILDING)) return null;
      if (world.buildingAt(px,pz,true)) return null;
    }
  }
  if (distance < 3.5) return null;
  const ends=[];
  for (const side of [-1,1]) {
    let d=distance-1.6;
    while (d < distance+1.6 && !road(point(side,d))) d+=.12;
    if (d>=distance+1.6 || d<=distance-1.6) return null;
    ends.push(d-.15);
  }
  const [x,z] = point(0,distance*.5);
  for (const i of world.treesNear(x,z,distance*.5+width)) {
    const [ox,oz]=point(0,0),[ax,az]=point(0,1);
    const dx=world.trees[i*5]-ox, dz=world.trees[i*5+1]-oz;
    const t=Math.max(0,Math.min(distance,dx*(ax-ox)+dz*(az-oz)));
    if (Math.hypot(dx-(ax-ox)*t,dz-(az-oz)*t)<width*.5+.36) return null;
  }
  return ends;
}

function ribbon(buf,world,frame,door,width,ends,lift,colour,mat) {
  let prev, y=0;
  const count=Math.ceil(Math.max(...ends)/.94);
  for (let i=0;i<=count;i++) {
    const k=i/count, d=.12+(ends[0]-.12)*k;
    const row=ends.map((end,j) => grade(world,wallPoint(frame,door,(j-.5)*width,.12+(end-.12)*k),lift));
    if (prev) buf.face([prev[0],prev[1],row[1],row[0]],colour,mat,[[-1,y],[1,y],[1,d],[-1,d]]);
    prev=row;
    y=d;
  }
}

// Low stone-edged perennial beds beside the stoop. Grade each band separately
// so neither the edging nor the crowns hover on a hillside.
function bed(buf,world,frame,door,side,d,seed,mat) {
  const pt=(u,v,y) => grade(world,wallPoint(frame,door,u,d+v),y);
  const s=side*1.58;
  for (const u of [s-.78,s,s+.78]) for (const v of [-.44,.44]) {
    const [x,,z]=pt(u,v,0);
    if (world.streetSurfaceAt(x,z)!==SURFACE.ROUGH || world.buildingAt(x,z,true) ||
        world.treesNear(x,z,.56).length) return false;
  }
  const center=pt(s,0,.068);
  const rim=(i,k,y) => {
    const a=-i*Math.PI/5;
    return pt(s+Math.cos(a)*.78*k,Math.sin(a)*.45*k,y);
  };
  for (let i=0;i<10;i++) {
    const a=rim(i,1,.103),b=rim(i+1,1,.103);
    buf.face([center,rim(i+1,.93,.071),rim(i,.93,.071)],soil,mat.MULCH);
    buf.face([a,rim(i,.88,.103),rim(i+1,.88,.103),b],i%3?edge:stone,mat.PLAIN);
    buf.face([rim(i,1,-.04),a,b,rim(i+1,1,-.04)],edge,mat.PLAIN);
  }
  for (let k=0;k<5;k++) {
    const u=s+(k-2)*.256,v=(k%2-.5)*.30;
    const [x,y,z]=pt(u,v,.05);
    const height=.23+((seed+k)%4)*.046;
    for (let j=0;j<7;j++) {
      const a=2.4*j+k+seed%17,dx=Math.sin(a),dz=Math.cos(a), r=.14+.018*(j%4);
      const leaf=[x+dx*r,y+height*.87,z+dz*r];
      const left=[x+dx*.09-dz*.058,y+height*.75,z+dz*.09+dx*.058];
      const right=[x+dx*.09+dz*.058,y+height*.75,z+dz*.09-dx*.058];
      buf.face([[x,y,z],right,leaf,left],greens[(j+k)%4],mat.LEAF);
    }
    const col=bloom[seed%4];
    for(let j=0;j<5;j++) {
      const a=j*1.257, dx=Math.cos(a)*.083,dz=Math.sin(a)*.083;
      buf.face([[x,y+height*.81,z],[x+dx-dz*.52,y+height,z+dz+dx*.52],
        [x+dx+dz*.52,y+height,z+dz-dx*.52]],col,mat.PLAIN);
    }
  }
  return true;
}
export function finishYard(buf, world, frame, b, style, door, garage, mat) {
  if (!door || b.door || b.fit || b.driveway || b.entryWalk || b.entryWalks || b.frontage ||
      b.venue || b.kind!=='house' || b.style?.source || !b.src || style.form==='mobile') return;
  const seed = (Math.imul(b.id,2654435761)>>>0);
  const width = .92 + seed%3*.095;
  const path = approach(world,frame,door,width);
  const apron = garage && approach(world,frame,garage,garage.width);
  if (apron) ribbon(buf,world,frame,garage,garage.width,apron,.042,concrete[seed%4],mat.DRIVE_SLAB);
  if (path && (!apron || Math.abs(garage.u-door.u) > garage.width*.5+width*.5))
    ribbon(buf,world,frame,door,width,path,.052,concrete[(seed>>3)&3],mat.WALK_SLAB);
  if (path && seed%5!==1) {
    const dist = style.porch==='full' ? 3.52 : 2.56;
    if (Math.min(...path)<dist+1.5) return;
    const side = garage ? Math.sign(garage.u-door.u) : (seed%2 ? 1 : -1);
    if (side) bed(buf,world,frame,door,side,dist,seed>>2 & 65535,mat);
    if (!garage && seed%4===0) bed(buf,world,frame,door,-side,dist,seed>>2 & 65535,mat);
  }
}
