// An indoor visit owns its audio graph, clock and view. Never use the outdoor
// day clock here, so a weather change can't skip a step of the choreography.
import { h } from './hud-roam.js';
import { padMenuButtons } from './input.js';
import { CLUBS, DanceRound, MAX_DANCE } from './nightlife.js';
import { createNightScore } from './night-score.js';

const node=(tag,cls,text)=>h(tag,{class:cls,text});
const button=(text,onclick,cls='')=>h('button',{type:'button',class:'nc-button '+cls,text,onclick});
const row=(...content)=>h('div',{class:'nc-actions'},...content);
const sign=(text)=>node('span','nc-tag',text);
const TRACK_VIEWS=['Front row','Wide stage','West booth','East booth'];
const angles=[
  [1.31,1.63,1.88,0,1.65,-2.3,47],
  [0,2.21,1.97,0,1.56,-4.45,63],
  [-4.99,1.29,.17,0,1.72,-3.85,52],
  [5.27,1.35,-1.25,0,1.62,-3.78,54],
  [0,1.57,7.4,0,.67,3.38,50],
];

export class NightSession {
  constructor(inside) {
    this.inside=inside;
    this.key=inside.layout.nightclub;
    this.venue=CLUBS[this.key];
    this.time=this.track=this.pulse=0;
    this.angle=0;
  }
  get beat(){return this.time*this.venue.bpm/60;}
  get trackName(){return this.venue.tracks[this.track];}
  get dancing(){return this.page?.mode==='floor';}
  dispose(){
    this.page?.dispose();
    this.audio?.dispose();
    this.audio=null;
  }
  silence(){this.audio?.update(this.time,0,this.track);}
  frame(r,dt,live){
    if (this.page && !this.page.panel.isConnected) this.page.dispose();
    const playing=live || (!!this.page && !document.hidden && !r.paused && !r.homeAccountOpen);
    if(playing){
      this.time+=Math.min(.2,Math.max(0,dt));
      this.pulse=Math.max(0,this.pulse-dt*.66);
    }
    const sound=r.game.sound;
    if(!this.audio && playing && sound?.enabled && sound.ctx && sound.master)
      this.audio=createNightScore(sound.ctx,sound.master,this.key);
    this.audio?.update(this.time,playing && sound?.enabled ? 1:0,this.track);
    const reduced=r.reducedMotion?.matches;
    const beat=this.beat;
    const {group,markers}=this.inside;
    group.userData.updateNight?.(reduced?0:this.time,reduced?0:beat,reduced?0:this.pulse);
    group.userData.revue.update(this.time,beat,this.pulse);
    group.userData.crowd.update(this.time,beat,this.pulse);
    if(markers)markers.visible=!this.page;
    if(!this.page)return;
    const camera=r.camera;
    const [x,y,z,tx,ty,tz,fov]=angles[this.dancing?4:this.angle];
    const portrait=camera.aspect<.93;
    camera.position.set(x,y,z+(portrait&&this.dancing ? .75 : 0));
    camera.lookAt(tx,ty-(portrait ? .15 : 0),tz);
    r.setRoamFov(portrait?Math.min(88,fov+25):fov);
    r.cam.hideAvatar=!this.dancing;
    this.page.paint?.(beat);
  }
  open(town,target){
    const {r}=town, room=this.inside;
    const nearby=()=>r.inside===room && r.player.mode==='interior' &&
      Math.hypot(r.avatar.x-target.x,r.avatar.z-target.z)<=target.reach;
    if(!room.stations.includes(target) || !nearby())return;
    town.wallet.refresh();
    r.game.sound?.unlock?.();
    const mode=target.id, venue=this.venue;
    this.angle=mode==='lounge'?(target.x>0?3:2):0;
    const panel=h('section',{class:'nc-panel nc-'+this.key,role:'dialog','aria-label':venue.name});
    const close=()=>town.close();
    const leave=button(mode==='floor'?'Leave floor':'Back',close,'nc-back');
    const status=h('span',{class:'nc-status',role:'status'});
    const keys=new AbortController();
    const page={
      mode,panel,
      tick:(_dt,_pad,edges,pressed)=>{
        if(!nearby() || edges.has('b') || edges.has('start') || pressed?.has('Escape'))return close();
        if(page.tap && (edges.has('left')||edges.has('right')))page.tap(edges.has('left')?'L':'R');
        else padMenuButtons(panel,edges);
      },
      dispose:()=>{
        keys.abort();
        if(this.page!==page)return;
        this.page=null;
        if(room.markers)room.markers.visible=true;
        r.cam.fresh=true;
      }
    };
    const current=()=>this.page===page && panel.isConnected && nearby();
    const title=sign(venue.name+'   /   '+venue.bpm+' BPM');
    const show=()=>{
      town.modal();
      this.page=page;
      town.game=page;
      town.panel=panel;
      r.hud.open(panel);
    };
    const wallet=()=>'$'+town.wallet.cash.toLocaleString('en-US');
    if(mode==='dj'){
      const choices=venue.tracks.map((song,i)=>button(song,()=>{
        if(!current())return;
        this.track=i;
        close();r.hud.showNotice('Now playing · '+song,4);
      },i===this.track?'nc-main':''));
      panel.append(title,node('h2','','Request a track'),row(...choices,leave));
      show();return;
    }
    if(mode==='floor'){
      const readout=node('span','nc-readout','');
      const line=h('div',{class:'nc-line'},title,readout);
      const score=()=>town.state.dance[this.key];
      const start=()=>{
        const round=new DanceRound(this.key,this.beat,this.track);
        const noteEls=round.notes.map(q=>node('i','nc-note',q.lane==='L'?'←':'→'));
        const lane=h('div',{class:'nc-lane','aria-hidden':'true'},node('div','nc-target',''),...noteEls);
        const pads=row(...['L','R'].map(dir=>button(dir==='L'?'← Left':'Right →',()=>page.tap?.(dir),'nc-pad')),leave);
        panel.replaceChildren(line,lane,pads);
        panel.querySelector('button')?.focus({preventScroll:true});
        page.tap=dir=>{ if(current()&&!document.hidden)round.step(this.beat,dir); };
        page.paint=beat=>{
          round.step(beat);
          for(let i=0;i<noteEls.length;i++){
            const delta=round.notes[i].at-beat, el=noteEls[i];
            el.hidden=i<round.next||delta>4;
            if(!el.hidden){
              el.style.left=(15+delta*21)+'%';
              el.classList.toggle('nc-now',Math.abs(delta)<=.34);
            }
          }
          const message=beat<round.start-.5?'Ready · '+Math.ceil(round.start-beat)
            : round.last+'   /   '+round.score+' pts   /   ×'+round.combo;
          if(readout.textContent!==message)readout.textContent=message;
          if(!round.finished)return;
          page.tap=page.paint=null;
          readout.textContent='Final score · '+round.score;
          panel.replaceChildren(line,status,leave);
          status.textContent='Saving…';
          void town.update({type:'dance-result',id:this.key,score:round.score},current).then(result=>{
            if(!current())return;
            status.textContent='Best '+score()+'  ·  Longest streak '+round.longest+
              (result.delta?'  ·  +$'+result.delta:'');
            if(result.delta){this.pulse=1;this.audio?.tip();}
            const again=button('Dance again',start,'nc-main');
            panel.replaceChildren(line,status,row(again,leave));again.focus({preventScroll:true});
          });
        };
      };
      panel.addEventListener('keydown',e=>{
        if(!page.tap || e.altKey || e.ctrlKey || e.metaKey)return;
        const dir={ArrowLeft:'L',KeyA:'L',ArrowRight:'R',KeyD:'R'}[e.code];
        if(!dir)return;
        e.preventDefault();
        if(!e.repeat)page.tap(dir);
      },{signal:keys.signal});
      readout.textContent='Best '+score()+' / '+MAX_DANCE;
      panel.append(line,node('h2','','Own the floor'),
        node('p','','Tap left or right as each arrow hits the ring.' + (document.body.classList.contains('touch') ? '' : ' Use A / D, arrow keys or the D-pad.')),
        node('p','nc-status','16 beats · Reach 650, 1,000 and 1,400 points to earn up to $60 per club.'),
        row(button('Start dancing',start,'nc-main'),leave));
      show();return;
    }
    let pending=false;
    const tip=button('Tip $5',async()=>{
      if(!current()||pending)return;
      pending=true;
      try{
        const result=await town.update({type:'stage-tip',id:this.key,amount:5},current);
        if(!current())return;
        if(result.status==='tipped'){
          this.pulse=1;
          this.audio?.tip();
          status.textContent='Tip sent · '+wallet()+' left';
        }else status.textContent='You need $5 to tip';
      }finally{pending=false;}
    },'nc-main');
    const angle=button('Change view',()=>{
      this.angle=(this.angle+1)%TRACK_VIEWS.length;
      status.textContent=TRACK_VIEWS[this.angle]+' · '+wallet();
    });
    status.textContent=TRACK_VIEWS[this.angle]+' · '+wallet();
    panel.append(h('div',{class:'nc-line'},title,status),
      h('div',{class:'nc-line'},node('h2','',this.trackName),row(tip,angle,leave)));
    show();
  }
}
