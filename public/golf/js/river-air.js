// A solo visitor flight over the real terrain. Keep the player's network avatar
// on the ground. The airport is outside the stitched DEM, so join in flight.
import * as THREE from 'three';
import { buildFlyover } from './municipal-flight.js';
import { h } from './hud-roam.js';

export const SIGHTS = [
  [1550,1900,'East Side'],[168,1730,'Courthouse Square'],[-1150,1250,'West Side'],
  [-785,186,'Fairview'],[-353,-875,'North Fair'],[680,-1210,'North Washington'],
  [899,-178,'Waters Edge'],[650,995,'East neighborhoods'],[580,2090,'Rail district'],
  [189,3410,'South Washington'],[830,3690,'International Road'],[1750,3132,'Industrial park'],
];
const circuit = new THREE.CatmullRomCurve3(SIGHTS.map(([x,z])=>new THREE.Vector3(x,0,z)),true);
circuit.arcLengthDivisions=1600;
export const CIRCUIT_LENGTH=circuit.getLength();
const { clamp, damp }=THREE.MathUtils;
const bearing=(x,z)=>Math.atan2(x,-z);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function station(dist,side) {
  const t=((dist/CIRCUIT_LENGTH)%1+1)%1;
  const p=circuit.getPointAt(t),v=circuit.getTangentAt(t);
  return {x:p.x-v.z*side,z:p.z+v.x*side,heading:bearing(v.x,v.z)};
}
export function departure() {
  return { ...station(0,0), along:0, speed:74, side:0, lateral:0, altitude:205, climb:0,
    bank:0, pitch:.012, orbit:0, orbitHold:0, view:0, lap:0 };
}
// The captain keeps forward speed and follows the municipal sightseeing loop.
// The player flies across a corridor, controls climb and can orbit the aircraft.
export function pilot(f,dt,input) {
  const steer=input.strafe || input.dpadSteer || 0;
  const lift=clamp((input.forward||0)+(input.throttle||0)-(input.brake||0),-1,1);
  if (input.camera) f.view=(f.view+1)%3;
  if (input.lookX) {f.orbit+=input.lookX;f.orbitHold=2.3;}
  else if ((f.orbitHold-=dt)<=0) f.orbit=damp(f.orbit,0,2.2,dt);
  f.climb=damp(f.climb, lift*16,2.5,dt);
  f.altitude=clamp(f.altitude+dt*f.climb,117,380);
  if (f.altitude===117 || f.altitude===380) f.climb=0;
  f.speed=damp(f.speed,74-f.climb*.41,1.4,dt);
  f.along+=f.speed*dt;
  if (f.along>=CIRCUIT_LENGTH) {f.along-=CIRCUIT_LENGTH;f.lap++;}
  f.lateral=damp(f.lateral,steer*24*clamp((175-Math.sign(steer)*f.side)/55,0,1),1.85,dt);
  f.side=clamp(f.side+f.lateral*dt,-175,175);
  const here=station(f.along,f.side), next=station(f.along+60,f.side);
  const ahead=wrap(next.heading-here.heading);
  const turn=clamp(Math.atan(f.speed*f.speed*ahead/(60*9.81)),-.54,.54);
  f.bank=damp(f.bank,clamp(turn+.29*(steer-f.lateral/24),-.68,.68),1.7,dt);
  f.pitch=damp(f.pitch,.012+Math.atan2(f.climb,f.speed),2.6,dt);
  f.heading=here.heading+Math.atan2(f.lateral,f.speed);
  f.x=here.x; f.z=here.z;
  return f;
}

function controls(trip) {
  const button=(text,onclick)=>h('button',{class:'btn',style:'font-size:13px;padding:7px 12px;pointer-events:auto',text,onclick});
  const loc=h('strong',{style:'font-size:18px'}), stats=h('div'), bar=h('progress',{max:CIRCUIT_LENGTH,style:'width:100%;height:6px;accent-color:#edbb6c'});
  const camera=button('Change view',()=>{trip.state.view=(trip.state.view+1)%3;});
  const ui=h('aside',{style:'position:fixed;left:14px;top:calc(57px + env(safe-area-inset-top));z-index:18;pointer-events:none;border:1px solid #ffffff36;border-radius:15px;padding:13px 16px;background:#11202be6;color:white;max-width:calc(100vw - 28px);font:500 13px/1.52 system-ui;font-variant-numeric:tabular-nums'},
    h('div',{text:'GRAND RIVER AIR   /   CHT',style:'color:#91d7d6;letter-spacing:2px;font-weight:bold;font-size:11px'}),
    loc,stats,bar,h('div',{style:'display:flex;gap:7px;margin-top:7px'},camera,button('End flight',()=>trip.end())));
  document.body.append(ui);
  return {ui,update(f) {
    let closest=Infinity, current;
    for (const [x,z,name] of SIGHTS) {
      const d=(x-f.x)**2+(z-f.z)**2;
      if (d<closest) {closest=d;current=name;}
    }
    if (loc.textContent!==current) loc.textContent=current;
    const mode=['Tail','Window','Overlook'][f.view];
    stats.textContent=Math.round(f.altitude*3.281)+' ft above town · '+Math.round(f.speed*2.237)+' mph · '+mode;
    bar.value=f.along;
  }};
}
export class RiverAir {
  constructor(r) {this.r=r;this.active=false;}
  available() {
    const r=this.r;
    return r.player.mode==='foot' && !r.boat?.active && !r.boat?.pending && !r.town.state.active && !r.town.heist?.run &&
      !r.teeFavor?.active && !r.streetJobs?.active && !r.circuit?.active && !r.heatState?.level && !!r.world.course.outerSouthAtlas;
  }
  start() {
    if (this.active || !this.available()) return;
    const r=this.r;
    r.town.close();
    this.state=departure();
    if (!this.plane) {
      const plane=this.plane=buildFlyover(true);
      const lens=new THREE.SphereGeometry(.27,10,6);
      for (const side of [-1,1]) {
        const lamp=new THREE.Mesh(lens,new THREE.MeshBasicMaterial({color:side===1 ? 0x3fff97 : 0xff3524}));
        lamp.position.set(32.91*side,10.71,13.05);
        plane.add(lamp);
      }
      this.strobe=new THREE.Mesh(lens,new THREE.MeshBasicMaterial({color:0xfff2da}));
      this.strobe.position.set(0,19.87,33.75);
      plane.add(this.strobe);
    }
    this.ambient=r.scene.getObjectByName(this.plane.name);
    if(this.ambient) this.ambient.visible=false;
    r.scene.add(this.plane);
    this.display=controls(this);
    r.wantLock=false;
    r.input.unlock();
    r.input.keys.clear();
    r.hud.visible=false;
    r.touch?.setMode('vehicle','Return','plane');
    r.touch?.setCombat({show:false});
    r.touch?.showButton('horn',false);
    r.updateCityAudio(null,false);
    this.active=true;
  }
  end() {
    if(!this.active) return;
    this.active=false;
    const r=this.r;
    r.scene.remove(this.plane);
    if(this.ambient) this.ambient.visible=true;
    this.display.ui.remove();
    r.input.keys.clear();
    r.touch?.release();
    r.hud.visible=true;
    r.cam.fresh=true;
    r.hud.toast('Back in Chillicothe');
  }
  step(dt,i) {
    const r=this.r;
    if(i.interact||i.pause||r.hud.overlayOpen||r.socialOpen||r.player.mode!=='foot') return this.end();
    pilot(this.state,dt,i);
    r.systems.update(dt,r.systems.authority==='host'?r.systemsContext():{idle:r.vehicles.values()});
  }
  render(dt) {
    const {state:f,r,plane}=this,{camera}=r;
    const y=235+f.altitude;
    const bank=r.reducedMotion?.matches ? f.bank*.35 : f.bank;
    plane.position.set(f.x,y-5.5,f.z);
    plane.rotation.set(f.pitch,-f.heading,-bank,'YXZ');
    plane.visible=f.view!==2;
    this.strobe.visible = r.reducedMotion?.matches || r.time%1.48<.135;
    if(f.view===1) {
      camera.position.copy(plane.localToWorld(new THREE.Vector3(3.4,7.5,-14)));
      camera.lookAt(plane.localToWorld(new THREE.Vector3(54*Math.cos(f.orbit),-13,54*Math.sin(f.orbit)+5)));
    } else {
      const a=f.heading+f.orbit, d=f.view===2 ? 20 : 106;
      camera.position.set(f.x-Math.sin(a)*d,y+(f.view===2 ? 0 : 45),f.z+Math.cos(a)*d);
      camera.lookAt(f.x+Math.sin(a)*24,y-(f.view===2 ? 78 : 6),f.z-Math.cos(a)*24);
    }
    this.display.update(f);
    r.updateWeatherView(dt,null);
    plane.material.emissive.setRGB(.071,.084,.106).multiplyScalar(r.visibleWeather.night||0);
    r.updateHeadlights(null,0,true);
    r.view.update(f.x,f.z,dt);
    r.contacts.begin(f.x,f.z);r.contacts.end();
    if (r.lighting && (r.weatherFrame.graphicsRung??0)<2) r.lighting.render(r.scene,camera,r.visibleWeather);
    else {r.lighting?.hide();r.renderer.render(r.scene,camera);}
  }
}
