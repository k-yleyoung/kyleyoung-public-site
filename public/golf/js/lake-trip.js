import * as THREE from 'three';
import { h } from './hud-roam.js';
import { pointInPolygon } from './world.js';
import { LAKE, CREEK, BANK, BEACH, launch, cruise, navigable } from './lake-route.js';
import { buildRunabout, buildWake } from './lake-craft.js';
import { landing, buoys } from './waterfront.js';
import { medicineCreek } from './medicine-creek.js';
import { drawFrame } from './linear-frame.js';
import { readProgress, writeProgress } from './progress-session.js';

const button=(text,onclick,disabled=false)=>h('button',{class:'btn',type:'button',text,onclick,disabled});
const row=(...children)=>h('div',{class:'town-actions'},...children);
const clock=t=>Math.floor(Math.round(t*10)/600)+':'+(Math.round(t*10)%600/10).toFixed(1).padStart(4,'0');
const key=route=>'cta.boat.'+route.id+'.v1';
function best(route, storage) {
  try {return Number(readProgress(storage(),key(route)))||0;} catch {return 0;}
}
function ready(r) {
  return ['foot','interior'].includes(r.player.mode) && !r.town.state.active && !r.town.heist?.run &&
    !r.teeFavor?.active && !r.streetJobs?.active && !r.circuit?.active && !r.heatState?.level && !r.flight?.active;
}

function chart(canvas,route,poly) {
  const ctx=canvas.getContext('2d');
  const x0=Math.min(...poly.map(p=>p[0])),x1=Math.max(...poly.map(p=>p[0]));
  const z0=Math.min(...poly.map(p=>p[1])),z1=Math.max(...poly.map(p=>p[1]));
  const k=Math.min(214/(x1-x0),306/(z1-z0));
  const at=(x,z)=>[120+k*(x-(x0+x1)/2),170+k*(z-(z0+z1)/2)];
  const path=new Path2D();
  for(const p of poly) path.lineTo(...at(...p));
  path.closePath();
  return b=>{
    ctx.clearRect(0,0,240,340);
    ctx.fillStyle='#246f84';
    ctx.strokeStyle='#78b2b2';
    ctx.lineWidth=2;
    ctx.fill(path); ctx.stroke(path);
    ctx.beginPath();
    ctx.moveTo(...at(...route.start));
    for(const gate of route.gates) ctx.lineTo(...at(...gate));
    ctx.setLineDash([6,6]); ctx.strokeStyle='#fff9'; ctx.stroke(); ctx.setLineDash([]);
    route.gates.forEach((p,j)=>{
      ctx.beginPath(); ctx.arc(...at(...p),j===b.next?9:5,0,Math.PI*2);
      ctx.fillStyle=j===b.next?'#ffcc4b':j<b.next?'#48d8ac':'#eef5ff'; ctx.fill();
    });
    ctx.save();
    ctx.translate(...at(b.x,b.z));ctx.rotate(b.heading);
    ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(-11,11);ctx.lineTo(0,6);ctx.lineTo(11,11);ctx.closePath();
    ctx.fillStyle='#fff';ctx.strokeStyle='#132c34';ctx.lineWidth=3;ctx.fill();ctx.stroke();ctx.restore();
  };
}

function instruments(trip,poly) {
  const canvas=h('canvas',{width:240,height:340,style:'width:clamp(80px,15vw,119px);display:block'});
  const status=h('strong'),speed=h('div'),hint=h('div',{style:'font-size:12px;color:#bfdbdc'});
  const back=button('Return to dock',()=>trip.end());
  back.style.cssText='pointer-events:auto;font-size:13px;padding:8px 13px;min-height:44px';
  const panel='background:rgba(10,33,43,.88);border:1px solid #b8ede235;border-radius:14px;box-shadow:0 6px 18px #00192220;';
  const frame=h('div',{style:'position:fixed;inset:calc(56px + env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) auto max(14px,env(safe-area-inset-left));display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;z-index:15;color:white;font:500 15px/1.5 system-ui;font-variant-numeric:tabular-nums'},
    h('div',{style:panel+'padding:12px 15px;max-width:58vw'},
      h('div',{style:'color:#7ee2d8;letter-spacing:.12em;font-size:11px;font-weight:800',text:trip.route.label.toUpperCase()}),
      status,speed,hint,h('div',{style:'margin-top:7px'},back)),h('div',{style:panel},canvas));
  document.body.append(frame);
  const draw=chart(canvas,trip.route,poly);
  let last=-Infinity;
  return {frame,update(b,t) {
    if(t-last<.06) return;
    last=t;
    draw(b);
    const {route,r}=trip;
    if(b.finished) {
      status.textContent=!trip.record?'Course complete':trip.recordSaved?'Personal best':'Course complete · Time not saved';
      back.textContent=route===LAKE?'Land at North Beach':'Return to dock';
    } else {
      const [x,z]=route.gates[b.next],a=Math.atan2(x-b.x,b.z-z)-b.heading;
      const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(8+Math.round(a*4/Math.PI)%8)%8];
      status.textContent='Gate '+(b.next+1)+' / '+route.gates.length+'   '+arrow+'  '+Math.round(Math.hypot(x-b.x,z-b.z))+' m';
    }
    speed.textContent=Math.round(Math.abs(b.speed)*2.237)+' mph'+(b.speed<-.25?' R':'')+'   ·   '+clock(b.elapsed);
    hint.textContent=b.warning?'Shallows · reverse and turn':r.device==='touch'?'Steer with the stick':r.device==='pad'?'RT / LT power · Y ashore':'W / S power · A / D steer · E ashore';
  }};
}

export class LakeTrip {
  constructor(r, storage = () => globalThis.localStorage) {
    this.r=r;
    this.storage=storage;
    this.active=false;
    this.lake=r.world.course?.water?.find(w=>w.kind==='lake'&&pointInPolygon(...LAKE.start,w.poly));
    this.available=!!this.lake && navigable(r.world,this.lake.level,...LAKE.start,LAKE.heading);
    r.on?.('respawn',()=>this.end()); // Respawn from the pause menu on the water: the outing ends with the walker
  }

  prepare() {
    if(this.craft) return;
    this.craft=buildRunabout();
    // Only the pedestrian collision layer gets the deck. Leave the lake
    // depth grid untouched for boats, the minimap and the water renderer.
    const env=this.r.env, {floorAt,waterAt}=env;
    const deck=(x,z)=>Math.abs(x-828)<.93 && z>=26.3 && z<=39.1;
    env.floorAt=(x,z,y)=>deck(x,z)?Math.max(this.lake.level+.385,floorAt(x,z,y)):floorAt(x,z,y);
    env.waterAt=(x,z)=>deck(x,z)?null:waterAt(x,z);
    this.wake=buildWake();
    this.docks=landing(this.r.world,this.lake.level);
    this.cityMarks=buoys(LAKE,this.lake.level);
    this.cityMarks.group.visible=false;
    this.r.scene.add(this.docks,this.cityMarks.group,this.craft.group);
    this.park();
  }

  park() {
    const {group,outboard}=this.craft;
    group.position.set(LAKE.start[0],this.lake.level,LAKE.start[1]);
    group.rotation.set(0,-LAKE.heading,0);
    outboard.rotation.y=0;
    this.r.scene.add(group);
    this.wake.reset();
  }

  candidate(p) {
    if(!this.available || this.pending || this.active) return null;
    if(!this.craft && Math.hypot(p.x-905,p.z+194)<500) this.prepare();
    if(Math.abs(p.x-828)>2 || p.z<26 || p.z>42 || !ready(this.r)) return null;
    return {kind:'boat',id:'waters-edge',x:828,z:Math.min(40,Math.max(27,p.z)),reach:2.2,label:'Board the runabout'};
  }

  guide(town,content) {
    const r=this.r,canGo=ready(r);
    this.prepare();
    content.push(h('h2',{text:'Waters Edge · Boat club'}),
      h('p',{text:'Take the runabout through each pair of orange buoys. Follow the yellow marker or explore at your own pace.'}),
      h('p',{class:'town-hint',text:canGo?'Solo outing. Return to the dock at any time.':'Finish your activity and return on foot when the coast is clear.'}));
    for(const route of [LAKE,CREEK]) {
      const time=best(route,this.storage);
      content.push(h('article',{class:'town-row'},
        h('strong',{text:route.label+(time?' · Best '+clock(time):'')}),
        h('p',{text:route===LAKE?'Five gates across the city lake. Finish to step onto the sand at the north landing.':
          'Eight gates downstream. A separate stretch southeast of town follows the USGS creek course with simulated banks and current.'}),
        row(button(route===LAKE?'Board at the lake':'Launch on Medicine Creek',()=>this.board(town,route),!canGo))));
    }
    content.push(row(button('Mark dock',()=>{
      town.waypoint=[...BANK];town.close();r.hud.toast('Marked · Waters Edge');
    },!canGo),button('Visit beach',()=>{town.close();void r.teleport(...BEACH,2.54);},!canGo)));
    town.show('Town guide & jobs',content,'Boating');
  }

  async board(town,route=LAKE) {
    const r=this.r;
    if(this.active||this.pending||!ready(r)) return;
    this.pending=true;
    town.close();
    try {
      await r.teleport(...BANK,LAKE.heading);
      if(r.hud.overlayOpen||!ready(r)||r.player.mode!=='foot'||Math.hypot(r.player.x-BANK[0],r.player.z-BANK[1])>2) return;
      this.prepare();
      if(route===CREEK && !this.creek) {
        this.creek=medicineCreek(r.quality);
        this.creek.marks=buoys(CREEK,0);
        this.creek.scene.add(this.creek.marks.group);
      }
      const creek=route===CREEK?this.creek:null;
      this.route=route;
      this.world=creek?.world??r.world;
      this.level=creek?0:this.lake.level;
      this.scene=creek?.scene??r.scene;
      this.marks=creek?.marks??this.cityMarks;
      this.state=launch(route);
      this.record=false;
      this.orbitTime=0;
      this.orbit=0;
      this.far=false;
      this.display=instruments(this,creek?.world.poly??this.lake.poly);
      this.marks.group.visible=true;
      this.scene.add(this.craft.group,this.wake.mesh);
      r.wantLock=false;
      r.input.unlock();
      r.input.keys.clear();
      r.hud.visible=false;
      r.touch?.setMode('vehicle','Ashore','boat');
      r.touch?.setCombat({show:false});
      r.updateCityAudio(null,false);
      this.active=true;
      r.vviews?.showAll?.();r.parkedFleet?.show?.(); // the shore's cars stand as they were, seen from the water now
    } finally {this.pending=false;}
  }

  end() {
    if(!this.active) return;
    this.active=false;
    const {r,state,route}=this;
    this.marks.group.visible=false;
    this.display.frame.remove();
    this.park();
    r.input.keys.clear();
    r.touch?.release();
    r.hud.visible=true;
    r.cam.fresh=true;
    if(state.finished && route===LAKE && r.player.mode==='foot' && !r.world.waterAt(...BEACH) && !r.env.blocked(...BEACH,.4)) {
      void r.teleport(...BEACH,2.54);
    }
    r.hud.toast(state.finished?route.label+' · '+clock(state.elapsed):'Back at Waters Edge');
  }

  finish() {
    const {route,state}=this;
    const time=best(route,this.storage);
    this.record=!time||time>state.elapsed;
    if(this.record) {
      try {
        const storage=this.storage();
        this.recordSaved=!!storage && writeProgress(storage,key(route),String(state.elapsed));
      } catch {this.recordSaved=false;}
    }
  }

  step(dt,i) {
    const {state:b,r,route}=this;
    // Esc / P pauses: the City menu opens and the runabout waits on the water until Resume (it used to put you back
    // at the dock and lose the run). E, the touch Ashore button and Return to dock still go ashore.
    if(i.pause&&r.setPaused) return r.setPaused(true);
    if(i.interact||i.pause||r.hud.overlayOpen||r.socialOpen||r.player.mode!=='foot') return this.end();
    if(i.camera) this.far=!this.far;
    if(i.lookX) { this.orbit+=i.lookX; this.orbitTime=1.4; }
    else if(this.orbitTime>0) this.orbitTime-=dt;
    else this.orbit*=Math.exp(-dt*3);
    const done=b.finished;
    cruise(b,dt,i,route,this.world,this.level);
    if(!done && b.finished) this.finish();
    const sys=r.systems;
    sys.update(dt,sys.authority==='host'?r.systemsContext():{idle:r.vehicles.values()});
  }

  render(dt) {
    const {r,state:b,level,scene}=this;
    const {camera,time:t}=r;
    const creek=this.route===CREEK?this.creek:null;
    const {group,outboard}=this.craft;
    const p=Math.max(0,b.speed/11),motion=r.reducedMotion?.matches?0:1;
    group.position.set(b.x,level+motion*(.025*Math.sin(t*2.65)+p*.05),b.z);
    group.rotation.set(.081*p+motion*.017*Math.sin(t*3.37),-b.heading,-b.turn*p*.154+motion*.024*Math.cos(t*1.89),'YXZ');
    outboard.rotation.y=-b.turn*.42;
    this.marks.update(b.next,t);
    this.wake.update(b,t,level);
    r.waterFx?.boat(b,t,level);
    r.game.sound?.boat?.(r.paused||r.hud.overlayOpen?null:b,r); // the outboard, and the shore around it (audio.js)
    const a=b.heading+this.orbit,d=this.far?11:7.1;
    camera.position.set(b.x-d*Math.sin(a),level+(this.far?6:3.38),b.z+d*Math.cos(a));
    camera.lookAt(b.x+Math.sin(a)*1.2,level+.81,b.z-Math.cos(a)*1.2);
    if(creek) creek.update(camera,t);
    else {
      r.updateWeatherView(dt,null);
      r.updateHeadlights(null,0,true);
      r.view.update(b.x,b.z,dt);
      r.contacts.begin(b.x,b.z);r.contacts.end();
    }
    const seat=group.localToWorld(new THREE.Vector3(.423,.521,.067));
    const people=creek?.people??r.people;
    people.begin(t);
    people.add({id:'local-avatar',x:seat.x,y:seat.y,z:seat.z,heading:b.heading,anim:'sit',look:r.cityLook,t});
    people.end();
    // The gate panel and its Return to dock button stay out of the way of the pause menu.
    const away=!!(r.paused||r.hud.overlayOpen);
    this.display.frame.style.visibility=away?'hidden':'';
    if(!away) this.display.update(b,t);
    r.awayEffects?.(scene);
    drawFrame(r.renderer,r.lighting,scene,camera,r.visibleWeather,r.weatherFrame.graphicsRung); // linear-frame.js
  }
}
