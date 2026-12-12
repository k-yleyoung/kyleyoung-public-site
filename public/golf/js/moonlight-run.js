// The fictional Moonlight Bank arcade event spills into the streets. Foot race
// only. No time pressure while reading the board, and no network state changes.
import * as THREE from 'three';
import { bankBonus } from './arcade-vault.js';
import { h } from './hud-roam.js';

export const start=[134.6,1761.1];
export const coins=[[135.2,1744],[135.6,1722],[135.1,1695],[135.1,1674],[135.3,1654]];
export const limit=32;
const pay=75;
const distance=(p,[x,z])=>Math.hypot(p.x-x,p.z-z);
export function advanceRun(run,p,time) {
  if (p.mode!=='foot' || time-run.at>limit || distance(p,run.last)>9) return 'lost';
  run.last=[p.x,p.z];
  if (distance(p,coins[run.index])>2.6) return 'running';
  run.index++;
  return run.index===coins.length?'finish':'coin';
}
function token() {
  const group=new THREE.Group();
  const gold=new THREE.MeshBasicMaterial({color:0xffce65});
  const bright=new THREE.MeshBasicMaterial({color:0xfff1b8});
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.57,.047,8,36),gold);
  const glint=new THREE.Mesh(new THREE.OctahedronGeometry(.29),bright);
  glint.scale.set(.68,1.32,.68);
  const base=new THREE.Mesh(new THREE.RingGeometry(.745,.85,36),gold);
  base.rotation.x=-Math.PI/2;
  group.add(rim,glint,base);
  group.visible=false;
  return group;
}
export class MoonlightRun {
  constructor(town) {
    this.t=town;
    this.available=!!town.r.world?.course?.buildings?.some(b=>b.id===202008161);
  }
  ready() {
    const {r,state}=this.t;
    return this.available && !state.active && !this.run && !r.teeFavor?.active && !r.streetJobs?.active &&
      !r.roadside?.active && !r.circuit?.active && !r.heatState?.level && r.player.mode==='foot';
  }
  candidate() {
    if(this.available && distance(this.t.r.player,start)<3.25 && this.ready())
      return {id:'moonlight',kind:'moonlight',label:'Moonlight Bank · Play heist',x:start[0],z:start[1],reach:3.25};
  }
  card() {
    const t=this.t,best=t.state.moonlight;
    const ready=this.ready();
    return h('article',{class:'town-row'},
      h('div',{},h('strong',{text:'Moonlight Bank · $'+pay}),
        h('p',{text:'Arcade heist on Washington. Match the vault tiles, then sprint through five gold tokens in '+limit+' seconds.'}),
        best ? h('small',{text:'Fastest run · '+(best/1000).toFixed(2)+' s'}) : null),
      h('button',{class:'btn',type:'button',text:this.run?'End run':'Visit bank',disabled:!this.run&&!ready,onclick:()=>{
        if(this.run) {this.stop();t.close();return;}
        if(!this.ready()) return;
        t.close();
        void t.r.teleport(...start,-Math.PI/2);
      }}));
  }
  open() {
    if(!this.candidate()) return;
    const {r}=this.t;
    bankBonus(this.t,won=>{
      if (!won || !this.candidate()) return;
      this.t.close();
      this.mesh??=token();
      r.scene.add(this.mesh);
      this.run={index:0,at:r.time,last:[r.player.x,r.player.z]};
      r.cam.yaw=0;
      r.cam.fresh=true;
      this.mesh.visible=true;
      this.tick();
    },true);
  }
  stop() {
    this.run=null;
    this.mesh?.removeFromParent();
  }
  tick() {
    if (!this.run) return;
    const t=this.t,{r}=t;
    const state=advanceRun(this.run,r.player,r.time);
    if(state==='lost' || t.state.active || r.streetJobs?.active || r.teeFavor?.active || r.circuit?.active) {
      this.stop();t.hud.toast('Moonlight · Run ended');return;
    }
    if(state==='coin'||state==='finish') r.sfx('pickup');
    if(state==='finish') {
      const elapsed=Math.round((r.time-this.run.at)*1000);
      this.stop();
      void t.update({type:'moonlight',elapsed}).then(({delta})=>t.hud.toast('Moonlight · '+(elapsed/1000).toFixed(2)+' s · +$'+delta,'good'));
      return;
    }
    const [x,z]=coins[this.run.index];
    this.mesh.position.set(x,r.world.heightAt(x,z)+.22,z);
    for (const part of this.mesh.children.slice(0,2)) part.position.y=1.02+.09*Math.sin(3*r.time);
    this.mesh.children[1].rotation.y=r.time*2.3;
  }
  objective() {
    const {r}=this.t;
    const pos=coins[this.run.index];
    return {title:'Moonlight Bank',text:'Collect the gold on foot · '+this.run.index+' / '+coins.length,
      pos,active:true,distance:distance(r.player,pos),detail:Math.ceil(limit-r.time+this.run.at)+' s'};
  }
}
