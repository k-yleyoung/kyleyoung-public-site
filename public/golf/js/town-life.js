import * as THREE from 'three';
import { VehicleViews } from './vehicles-view.js';
import { h } from './hud-roam.js';
import { padMenuButtons } from './input.js';
import { VEHICLES, newVehicle, vehicleStep } from './vehicle.js';
import { GAME_NAMES } from './town-games.js';
import { TownGameView } from './town-game-view.js';
import { JOBS, PAINTS, PRICES, ROAD_CARS, VENUES } from './town-progress.js';
import { stationRoom, townStations, venueKey } from './town-stations.js';

const btn=(text,onclick,disabled=false,primary=false)=>h('button',{type:'button',class:'btn'+(primary?' primary':''),text,disabled,onclick});
const row=(...content)=>h('div',{class:'town-actions'},...content);
const carName=kind=>VEHICLES[kind]?.name??({car:'Town sedan',suv:'SUV',pickup:'Pickup',truck:'Box truck'}[kind]??kind);
const health=(v)=>Math.max(0,Math.min(100,Math.round(v.health*100/VEHICLES[v.kind].health)));
const xy=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const keyIsGarage=b=>venueKey(b)==='garage';

export class TownLife {
  constructor(roam) {
    this.r=roam;this.wallet=roam.wallet;this.hud=roam.hud;this.knownCars=new Map();this.guidePage='places';
    this.doors={};
    for(const door of roam.doors){
      const key=venueKey(door.b);if(key&&door.allowed&&!this.doors[key])this.doors[key]=door;
    }
    this.hud.on('town-guide',()=>this.guide());
    roam.on('enter',e=>{
      if(e.vehicleId){this.lastDriven=e.vehicleId;const slot=this.slotFor(e.vehicleId);if(slot>=0)this.applyCar(roam.myVehicle(),this.state.bays[slot],false);}
      if(e.building!=null&&roam.inside)this.attachInterior(roam.inside);
    });
    roam.on('exit',e=>{
      if(!e.vehicleId)return;
      const slot=this.slotFor(e.vehicleId),car=this.state.bays[slot],v=roam.vehicles.get(e.vehicleId);
      if(car&&v)void this.update({type:'condition',slot,id:car.id,value:health(v)});
    });
  }
  get state(){return this.wallet.town;}
  slotFor(id){return this.state.bays.findIndex(c=>c&&(c.id===id||this.knownCars.get(c.id)===id));}
  applyCar(v,car,condition=true){
    if(!v||!car)return;
    v.colour=car.colour;v.engineTune=car.tune;v.garageFinish=true;
    if(condition){v.health=VEHICLES[v.kind].health*car.condition/100;v.wrecked=v.health<=0;}
  }
  async update(action,available) {
    const result=await this.wallet.updateTown(action,available);
    this.hud.setCash(this.wallet.cash);this.r.mapClock=0;
    return result;
  }
  attachInterior(inside){
    const {layout,env,b}=inside;
    inside.stations=townStations(b,layout,env);
    if(!inside.stations.length)return;
    const geometry=new THREE.RingGeometry(.19,.28,20), material=new THREE.MeshBasicMaterial({color:0xf7cd76,transparent:true,opacity:.84,depthWrite:false});
    const rings=new THREE.InstancedMesh(geometry,material,inside.stations.length);
    inside.stations.forEach((p,i)=>rings.setMatrixAt(i,new THREE.Matrix4().makeRotationX(-Math.PI/2).setPosition(p.x,.035,p.z)));
    inside.group.add(rings);
    if (keyIsGarage(b)) this.garageFloor(inside);
    if(b.venue==='bowling alley')this.hud.showNotice('The Fast Lane · use a marked lane or arcade cabinet',5);
    const dest=venueKey(b);
    if(this.waypoint===dest)this.waypoint=null;
  }
  garageFloor(inside){
    const room=inside.layout.rooms.find(r=>r.name==='service bay');
    if(!room)return;
    const across=room.w>=room.d, space=(across?room.w:room.d)/4;
    const places=Array.from({length:4},(_,i)=>({x:room.x+(across?(i-1.5)*space:0),z:room.z+(across?0:(i-1.5)*space),heading:across?0:Math.PI/2}));
    const lines=new THREE.Group();
    for(const p of places){
      for(const side of [-1,1]){
        const stripe=new THREE.Mesh(new THREE.BoxGeometry(.07,.012,Math.min(6.7,(across?room.d:room.w)-2.4)),
          new THREE.MeshBasicMaterial({color:0xd7b76c}));
        stripe.rotation.y=p.heading;stripe.position.set(p.x+(across?side*1.55:0),.018,p.z+(across?0:side*1.55));lines.add(stripe);
      }
    }
    const base=inside.env,models=new VehicleViews(VEHICLES,{max:4});
    inside.group.add(lines,models.group);inside.bayObstacles=[];
    inside.env={...base,blocked:(x,z,radius=.35)=>base.blocked(x,z,radius)||inside.bayObstacles.some(b=>
      Math.hypot(Math.max(0,Math.abs(x-b.x)-b.w/2),Math.max(0,Math.abs(z-b.z)-b.d/2))<radius)};
    inside.updateGarage=()=>{
      const obstacles=[];models.begin();
      this.state.bays.forEach((car,i)=>{
        if(!car)return;
        const p=places[i],spec=VEHICLES[car.kind];
        models.add({...p,kind:car.kind,y:.025,id:'display:'+i,colour:car.colour,health:car.condition,maxHealth:100});
        obstacles.push({...p,w:across?spec.width:spec.length,d:across?spec.length:spec.width});
      });
      models.end(0);inside.bayObstacles=obstacles;
    };
    inside.updateGarage();
  }
  get task(){const a=this.state.active;return a?JOBS[a.id].steps[a.stage]:null;}
  candidates(){
    const r=this.r, inside=r.inside;
    if(!inside||r.player.mode!=='interior')return [];
    const key=venueKey(inside.b), task=this.task;
    const room=stationRoom(inside.layout,r.avatar.x,r.avatar.z);
    return (inside.stations??[]).filter(s=>s.room===room).map(s=>{
      if(task&&task[0]===key&&task[1]===s.id&&task[3])return {...s,id:'job:'+s.id,label:task[3]};
      return s;
    });
  }
  use(target){
    const key=target.id;
    if(key.startsWith('job:')){void this.advance();return;}
    if(Object.hasOwn(GAME_NAMES,key)){this.openGame(key);return;}
    if(venueKey(this.r.inside?.b)==='garage'){this.openGarage();return;}
    this.guidePage='jobs';this.guide();
  }
  objective(){
    const a=this.state.active,task=this.task,key=task?.[0]??this.waypoint,door=this.doors[key];
    if(!door)return null;
    const p=this.r.player;
    let pos=[door.x,door.z],distance=Math.round(xy(p,door)),detail=distance+' m';
    const title=a?JOBS[a.id].name:VENUES[key].name;
    let text=task?.[2]??('Enter '+VENUES[key].name+'.');
    if(task?.[1]==='drive'){pos=this.arrival(door);distance=Math.round(Math.hypot(p.x-pos[0],p.z-pos[1]));detail=distance+' m';}
    if(a&&venueKey(this.r.inside?.b)===key&&p.local){
      const id=task[1], spots=(this.r.inside.stations??[]).filter(s=>s.id===id||(id==='arcade'&&['river','signal'].includes(s.id)));
      const nearest=spots.sort((a,b)=>xy(a,this.r.avatar)-xy(b,this.r.avatar))[0];
      if(nearest){distance=Math.round(xy(nearest,this.r.avatar));detail=nearest.room+' · '+distance+' m';}
    }
    return {title,text,detail,pos,distance,active:true};
  }
  arrival(door){
    if(!door.forecourt)door.forecourt=this.parkingSpot(door,'car',null,false)??[door.x,door.z,door.heading];
    return door.forecourt;
  }
  tick(){
    const task=this.task,r=this.r;
    if(!task||task[1]!=='drive'||this.advancing||r.player.mode!=='vehicle'||r.hud.overlayOpen)return;
    const v=r.myVehicle(),door=this.doors[task[0]];
    if(!door||!v||!ROAD_CARS.includes(v.kind)||v.wrecked||Math.abs(v.speed)>1.3)return;
    const [x,z]=this.arrival(door);
    if(Math.hypot(v.x-x,v.z-z)<14)void this.advance();
  }
  async advance(){
    const a=this.state.active;if(!a||this.advancing)return;
    this.advancing=true;
    try{
      const {id,stage}=a,result=await this.update({type:'job-step',id,stage});
      if(result.status==='completed'){this.hud.toast(JOBS[id].name+' complete · +$'+result.delta,'good');this.r.sfx('pickup');}
      else if(result.status==='advanced'){this.hud.toast(this.task?.[2]??'Objective complete','good');this.r.sfx('pickup');}
    }finally{this.advancing=false;}
  }
  modal(){
    this.r.wantLock=false;this.r.input.unlock();this.r.touch?.release();
    if(this.r.paused)this.r.setPaused(false);
  }
  close(){
    this.game?.dispose();this.game=null;this.panel=null;this.hud.close();
    this.r.input.surface.focus({preventScroll:true});
  }
  show(title,content,sub){
    this.modal();this.panel=h('section',{class:'town-panel',role:'dialog','aria-label':title},
      h('p',{class:'eyebrow',text:sub??'Chillicothe'}),h('h1',{class:'title small',text:title}),...content);
    this.hud.open(this.panel);this.panel.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
  }
  guide(){
    this.game?.dispose();this.game=null;
    const jobs=this.guidePage==='jobs', content=[row(btn('Places',()=>{this.guidePage='places';this.guide();},false,!jobs),btn('Jobs',()=>{this.guidePage='jobs';this.guide();},false,jobs),btn('Close',()=>this.close()))];
    if(jobs){
      for(const [id,job] of Object.entries(JOBS)){
        if(job.steps.some(([site])=>!this.doors[site]))continue;
        const active=this.state.active,here=active?.id===id;
        content.push(h('article',{class:'town-row'},h('div',{},h('strong',{text:job.name+' · $'+job.pay}),
          h('p',{text:here?this.task[2]:job.intro}),this.state.jobs[id]?h('small',{text:'Completed '+this.state.jobs[id]+'×'}):null),
          btn(here?'Abandon job':this.state.jobs[id]?'Replay':'Take job',async()=>{
            const result=await this.update({type:here?'job-cancel':'job-start',id});
            if(result.status==='started'){this.waypoint=null;this.close();this.hud.toast(job.name+' started','good');}
            else if(this.panel?.isConnected)this.guide();
          },(!here&&!!active)||!!this.r.teeFavor?.active)));
      }
      if(this.r.teeFavor?.active)content.push(h('p',{text:'Finish First Tee Favor or abandon it in the pause menu to start another job.'}));
    }else{
      for(const [id,d] of Object.entries(this.doors).sort(([a],[b])=>Object.keys(VENUES).indexOf(a)-Object.keys(VENUES).indexOf(b))){
        const v=VENUES[id],canVisit=['foot','interior'].includes(this.r.player.mode)&&!this.state.active&&!this.r.teeFavor?.active&&!this.r.heatState?.level;
        content.push(h('article',{class:'town-row'},h('div',{},h('strong',{text:v.name}),h('p',{text:v.note})),
          row(btn('Mark',()=>{this.waypoint=id;this.close();this.hud.toast('Marked · '+v.name);},!!this.state.active||!!this.r.teeFavor?.active),
            btn('Visit',()=>this.visit(d),!canVisit))));
      }
      if(this.waypoint)content.push(btn('Clear marker',()=>{this.waypoint=null;this.guide();}));
    }
    this.show('Town guide & jobs',content);
  }
  async visit(door){
    const r=this.r;if(!['foot','interior'].includes(r.player.mode)||this.state.active||r.teeFavor?.active||r.heatState?.level)return;
    this.close();await r.teleport(door.x,door.z,door.heading);
    if(r.player.mode==='foot')r.enterInterior(door.b);
  }
  openGame(key){
    this.modal();this.game?.dispose();
    const started=this.state.active?{...this.state.active}:null;
    this.game=new TownGameView(this.hud,key,this.state.best[key]??0,async(id,score)=>{
      await this.update({type:'score',id,score});
      const a=this.state.active;
      if(!a||a.id!==started?.id||a.stage!==started.stage)return;
      if(this.task[1]==='bowling'&&id==='bowling'||this.task[1]==='arcade'&&(id==='signal'||id==='river'&&score>=100))await this.advance();
    },()=>this.close());
  }
  input(dt,pad,edges,pressed){
    if(this.game){
      if(!this.game.panel.isConnected){this.game.dispose();this.game=null;return false;}
      this.game.tick(dt,pad,edges);return true;
    }
    if(!this.panel?.isConnected){this.panel=null;return false;}
    if(edges.has('b')||edges.has('start')||pressed.has('Escape'))this.close();
    else padMenuButtons(this.panel,edges);
    return true;
  }
  parkingSpot(door,kind,except,occupied=true){
    const r=this.r,s=VEHICLES[kind],outward=door.heading+Math.PI;
    for(const radius of [7,10,13,16,20,24])for(const offset of [0,.45,-.45,.85,-.85,1.4,-1.4,2,-2,Math.PI]){
      const ang=outward+offset, x=door.x+Math.sin(ang)*radius,z=door.z-Math.cos(ang)*radius;
      if(!r.world.inBounds(x,z)||r.env.blocked(x,z,s.length/2+.3)||r.world.waterAt(x,z)||r.world.safeZoneAt(x,z))continue;
      if(occupied){
        const others=[...r.vehicles.values(),...r.systems.traffic.cars,...(r.net?.bodies??[])];
        if(others.some(v=>v!==except&&v.id!==except?.id&&Math.hypot(v.x-x,v.z-z)<s.length/2+(VEHICLES[v.kind]?.length??2)/2+.9))continue;
      }
      return [x,z,outward];
    }
    return null;
  }
  atGarage(){return this.r.player.mode==='interior'&&venueKey(this.r.inside?.b)==='garage';}
  parkedCar(){
    const v=this.r.vehicles.get(this.lastDriven),door=this.doors.garage;
    return v&&door&&!v.driver&&!v.wrecked&&ROAD_CARS.includes(v.kind)&&xy(v,door)<=32?v:null;
  }
  openGarage(selected=this.selected??0,notice=''){
    if(!this.atGarage())return;
    this.r.inside.updateGarage?.();
    this.selected=selected;const bays=this.state.bays,car=bays[selected],parked=this.parkedCar();
    const parkedSlot=parked?this.slotFor(parked.id):-1;
    const content=[h('p',{class:'town-hint',text:'Park a road car within 32 m of the workshop and use the bench. Your bays and upgrades save in this browser.'}),
      row(...bays.map((c,i)=>btn('Bay '+(i+1)+' · '+(c?carName(c.kind):'Empty'),()=>this.openGarage(i),false,i===selected))),
      h('p',{class:'tg-status',role:'status',text:notice||'Wallet · $'+this.wallet.cash})];
    const operation=async(action,ok)=>{
      const result=await this.update({...action,slot:selected},()=>this.atGarage()&&(action.type!=='store'||this.parkedCar()===parked));
      if(result.status==='stored'){this.knownCars.set(action.car.id,parked.id);}
      const record=this.state.bays[selected], local=record&&this.r.vehicles.get(this.knownCars.get(record.id)??record.id);
      if(local&&!local.driver&&record&&result.status==='serviced')this.applyCar(local,record);
      if(this.panel?.isConnected&&this.atGarage())this.openGarage(selected,result.status==='insufficient'?'Cash balance is too low.':
        ['stored','serviced','released'].includes(result.status)?ok:'That bay or car has changed.');
    };
    if(!car){
      const eligible=parked&&parkedSlot<0;
      content.push(btn(eligible?'Keep '+carName(parked.kind)+' in bay '+(selected+1):'Park a car to store it',()=>{
        if(eligible)void operation({type:'store',car:{id:parked.id,kind:parked.kind,colour:parked.colour,condition:health(parked)}},'Car kept.');
      },!eligible,true));
    }else{
      content.push(h('h2',{text:carName(car.kind)}),h('p',{text:'Condition '+car.condition+'% · '+(car.tune?'Street tune installed':'Factory engine')}),
        row(btn('Take out car',()=>this.retrieve(selected),car.condition<=0,true),
          btn('Repair · $'+PRICES.repair,()=>operation({type:'repair',id:car.id},'Repairs complete.'),car.condition===100),
          btn('Tune engine · $'+PRICES.tune,()=>operation({type:'tune',id:car.id},'Street tune installed · 18% stronger acceleration.'),car.tune)),
        h('h3',{text:'Paint · $'+PRICES.paint}),row(...Object.entries(PAINTS).map(([name,value])=>{
          const b=btn(name,()=>operation({type:'paint',id:car.id,paint:name},'Paint changed to '+name+'.'),value===car.colour);
          b.style.setProperty('--paint','#'+value.toString(16).padStart(6,'0'));b.classList.add('paint-swatch');return b;
        })),btn('Release bay…',()=>this.show('Release this bay?',[
          h('p',{text:'Remove '+carName(car.kind)+' and its upgrades from bay '+(selected+1)+'?'}),
          row(btn('Keep car',()=>this.openGarage(selected),false,true),btn('Release car',()=>operation({type:'release',id:car.id},'Bay released.')))],'Personal garage')));
    }
    content.push(btn('Leave bench',()=>this.close()));
    this.show('Personal garage',content,'Chillicothe workshop');
  }
  retrieve(slot){
    if(!this.atGarage())return;
    this.wallet.refresh();
    const car=this.state.bays[slot];if(!car||car.condition<=0){this.openGarage(slot,'Repair this car first.');return;}
    const r=this.r;
    // Parked cars have stable town IDs. Ambient traffic IDs can be reused after a room restart.
    // A restored traffic car gets a private, seat-scoped ID without disturbing the new traffic stream.
    const id=car.id.startsWith('park:')?car.id:this.knownCars.get(car.id)??('garage:'+(r.net?.me??'p1')+':'+slot);
    let v=r.vehicles.get(id);
    if(v&&(v.driver||v.kind!==car.kind)){this.openGarage(slot,'This car is in use. Try again when it is free.');return;}
    const spot=this.parkingSpot(this.doors.garage,car.kind,v);
    if(!spot){this.openGarage(slot,'The forecourt is full. Clear a space and try again.');return;}
    const [x,z,heading]=spot;
    this.close();if(!r.leaveInterior())return;
    if(!v)v=r.addVehicle(newVehicle(car.kind,[x,z],heading,{id,colour:car.colour}));
    Object.assign(v,{x,z,heading,y:r.world.heightAt(x,z),speed:0,pitch:0,roll:0,steer:0,moved:true});
    this.knownCars.set(car.id,id);this.applyCar(v,car);
    vehicleStep(v,{},r.world,1/60);
    Object.assign(r.player,{x:v.x,y:v.y,z:v.z});
    if(r.enterVehicle({id})){r.hud.toast(carName(car.kind)+' · bay '+(slot+1),'good');}
  }
}
