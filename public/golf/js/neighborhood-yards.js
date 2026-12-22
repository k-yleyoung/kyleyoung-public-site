// Small-lot details inspired by the Desktop walks through Alexander (#567),
// Polk (#1103), Ridgecrest (#97) and Virginia (#689). These are inferences.
// Build in the near cell after the door and garage have found real wall space.
import * as THREE from 'three';
import { SURFACE } from './config.js';
const paint = c => new THREE.Color(c).toArray();
const concrete = ['#c5beb0','#b0ada3','#bcb5a6','#b8b4a9'].map(paint);
const greens = ['#536534','#657240','#455630','#78903b'].map(paint);
const bloom = ['#f3cf76','#c24848','#eeebe0','#b88abb'].map(paint);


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

// Plant a drift, box border, or mixed perennial island. Every sample is in
// wall coordinates so the bed can grow away from the walk and garage. On
// narrow lots a smaller border can still fit beside an otherwise clear walk.
const border = ['#ac9681','#92745e','#8b5848','#807665','#b3aa95'].map(paint);
const bark = ['#624833','#40362b','#7e4e34','#4f3827'].map(paint);
const shrub = ['#55682f','#42562b','#798448','#414f37','#6b3f33'].map(paint);
function bed(buf,world,frame,door,side,d,seed,mat) {
  const form = (seed >>> 4) % 5;
  const radius = [.93,1.26,1.69,1.92,1.34][form] + (seed%8)*.032;
  const h = .44 + ((seed >>> 7) % 7) * .052;
  const nearEdge = .93 + ((seed >>> 9) % 4) * .087;
  const pt = (u,v,y) => grade(world,wallPoint(frame,door,u,d+v),y);
  let w=radius, depth=h;
  const check = () => {
    let low=Infinity, high=-Infinity;
    for (const u of [nearEdge,nearEdge+w,nearEdge+2*w]) for (const v of [-depth,0,depth]) {
      const [x,y,z]=pt(side*u,v,0);
      if (world.streetSurfaceAt(x,z)!==SURFACE.ROUGH || world.buildingAt(x,z,true) ||
          world.treesNear(x,z,.57).length) return false;
      low=Math.min(low,y);
      high=Math.max(high,y);
    }
    return high-low < .45;
  };
  if (!check()) {
    w=.75;
    depth=.44;
    if (!check()) return false;
  }
  const square = form===1 || form===3;
  const edge = border[(seed>>>6)%border.length];
  const darkEdge = edge.map(x=>x*.77);
  const soil = bark[(seed>>>12)%bark.length];
  const s=side*(nearEdge+w);
  const center=pt(s,0,.069);
  const rim = [];
  const n = square ? 12 : 10;
  for (let i=0;i<n;i++) {
    const angle=i*2*Math.PI/n;
    const x=Math.cos(angle),z=Math.sin(angle);
    const scale = square ? 1/Math.max(Math.abs(x),Math.abs(z))
      : 1-.12*Math.pow(Math.sin(3*angle+seed),2);
    const u=x*w*scale, v=z*depth*scale;
    const inset=.066/Math.max(.01,Math.hypot(u,v));
    rim.push([pt(s+u,v,-.052),pt(s+u,v,.105),pt(s+u*(1-inset),v*(1-inset),.105)]);
  }
  for(let i=0;i<n;i++){
    const [a,b,c]=rim[i], [j,k,l]=rim[(i+1)%n];
    buf.face([center,l,c],soil,mat.MULCH);
    if(form===0){
      buf.face([a,c,l,j],soil,mat.MULCH);
      continue;
    }
    const hue = i%3 ? edge : darkEdge;
    buf.face([b,c,l,k],hue,mat.PLAIN);
    buf.face([a,b,k,j],edge,mat.PLAIN);
  }
  const count=Math.max(3,Math.round(3.2*w));
  const hue=bloom[(seed>>>7)%bloom.length];
  for (let k=0;k<count;k++) {
    const u=s+w*1.68*((k+.5)/count-.5), v=(k%2-.5)*depth*.63;
    const [x,y,z]=pt(u,v,.047);
    const height=.29+((seed+k*7)%6)*.052;
    const bush = (form===4 || form===2 || form===3 && k===0) && k%2===0;
    if (bush) {
      // Elliptical mounds with darker lower leaves and a broken crown.
      const r=Math.min(depth*.67,.32 + (k+seed)%4*.049);
      const col=shrub[(seed+k)%shrub.length], top=height*1.87;
      const ring=(j,dy,radius) => {
        const a=j*Math.PI/3+seed;
        return [x+radius*Math.cos(a),y+dy+Math.cos(a*5)*.042,z+radius*Math.sin(a)];
      };
      for(let j=0;j<6;j++) {
        const a=ring(j,top*.48,r),b=ring(j+1,top*.48,r);
        const p=ring(j,top*.83,r*.7),q=ring(j+1,top*.83,r*.7);
        buf.face([ring(j,-.028,r*.68),a,b,ring(j+1,-.028,r*.68)],col,mat.LEAF);
        buf.face([a,p,q,b],col,mat.LEAF);
        buf.face([p,[x,y+top,z],q],col,mat.LEAF);
      }
      continue;
    }
    for(let j=0;j<7;j++){
      const a=2.4*j+k+seed%17,dx=Math.sin(a),dz=Math.cos(a);
      const r=.18+.037*(j%4), h=height*(.52+.095*(j%5));
      const tip=[x+dx*r,y+h*.8,z+dz*r];
      const left=[x+dx*r*.53-dz*.067,y+h,z+dz*r*.53+dx*.067];
      const right=[x+dx*r*.53+dz*.067,y+h,z+dz*r*.53-dx*.067];
      buf.face([[x,y,z],right,tip,left],greens[(j+k)%4],mat.LEAF);
    }
    if(form===1) continue;
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3, dx=Math.cos(a)*.113,dz=Math.sin(a)*.113;
      buf.face([[x,y+height*.71,z],[x+dx-dz*.48,y+height,z+dz+dx*.48],
        [x+dx+dz*.48,y+height,z+dz-dx*.48]],hue,mat.PLAIN);
    }
  }
  return true;
}
// A garage door in the side wall: a lane from the street beside the house, and a pad between it and the door.
function sideDrive(buf,world,frame,garage,colour,mat) {
  const [u,,v]=garage.P(garage.s,0,2.9), back=v-garage.width/2;
  const lane={s:0,P:(along,y,out)=>[u-along,y,back+out]};
  const ends=approach(world,frame,lane,3,38);
  if (!ends) return;
  ribbon(buf,world,frame,lane,3,ends,.042,colour,mat.DRIVE_SLAB);
  ribbon(buf,world,frame,garage,garage.width,[1.4,1.4],.042,colour,mat.DRIVE_SLAB);
}
export function finishYard(buf, world, frame, b, style, door, garage, mat) {
  // The paving survey may already have laid this house's drive and front walk (paving-survey.js): then only the beds are left.
  const laid = spec => spec?.source === 'paving-survey';
  if (!door || b.door || b.fit || b.driveway && !laid(b.driveway) || b.driveways?.length || b.entryWalk && !laid(b.entryWalk) || b.entryWalks || b.frontage ||
      b.venue || b.kind!=='house' || b.style?.source || !b.src || style.form==='mobile') return;
  const seed = (Math.imul(b.id,2654435761)>>>0);
  const width = .92 + seed%3*.095;
  const path = approach(world,frame,door,width);
  if (!b.driveway) {
    const apron = garage && !garage.side && approach(world,frame,garage,garage.width);
    if (garage?.side) sideDrive(buf,world,frame,garage,concrete[seed%4],mat);
    if (apron) ribbon(buf,world,frame,garage,garage.width,apron,.042,concrete[seed%4],mat.DRIVE_SLAB);
    if (path && !b.entryWalk && (!apron || Math.abs(garage.u-door.u) > garage.width*.5+width*.5))
      ribbon(buf,world,frame,door,width,path,.052,concrete[(seed>>3)&3],mat.WALK_SLAB);
  }
  if (path && seed%5!==1) {
    const dist = (style.porch==='full' ? 3.12 : style.porch==='portico' ? 2.86 : 2.24) + ((seed >>> 10) % 5) * .143;
    if (Math.min(...path)<dist+1.5) return;
    const side = garage ? Math.sign(garage.u-door.u) : (seed%2 ? 1 : -1);
    const planted = side && bed(buf,world,frame,door,side,dist,seed >>> 2,mat) !== false;
    // Where the traced drive or walk takes that side of the door, the bed goes on the other.
    const moved = side && !planted && (laid(b.driveway) || laid(b.entryWalk));
    if (moved || !garage && seed%4===0) bed(buf,world,frame,door,-side,dist,seed >>> 2 ^ 197,mat);
  }
}
