// Street-level frames chosen on CTA's actual walkable map. The game stores
// player-made cards locally. It never needs access to Desktop photos.
import { distanceText, drivingInstruction } from './city-navigation.js';
import { readProgress, writeProgress } from './progress-session.js';

const sites = [
  ['club','The clubhouse','Frame the white portico and the flag.',165.5,222,-.98,.06],
  ['lanes','Fast Lane','Put the checkered sign above the entrance in the middle.',190,-1260,-1.15,.045],
  ['park','Park Avenue','Find the double garage beneath the big shade trees.',338,577.2,3,.055],
  ['walnut','Walnut Street','Line up the twin gables above the covered porch.',-43,1166,.87,.12],
  ['square','Courthouse square','Center the clock above the stone columns.',135.9,1674,1.78,.145],
  ['shops','Washington Street','Catch the arched brick windows above the awnings.',163.4,1663.5,-1.92,.13],
  ['station','The firehouse','Frame the lettering over the canopy.',244.2,2307.5,-.94,.095],
  ['green','Green Street','Find the pale training tower beside the red shed.',-395.04,3404.42,.35,.072],
  ['palace','Palace of Fashion','Put the mural and the iron staircase in one frame.',252.2,1621.5,-1.65,.16],
  ['coffee','Coffee on the corner','Look for the bank peak next to the coffee shop.',240,1652.5,-.52,.16],
  ['twins','The Elm twins','Line up both porches with the flag above the steps.',333.7,985.16,-1.71,.09],
  ['spire','South Elm','Find the little tower above the wraparound porch.',345.9,1978.62,-1.07,.12]
];
export const POSTCARDS = sites.map(([id,title,clue,x,z,yaw,rise]) =>
  ({ id,title,clue,pos:[x,z],yaw,pitch:-rise }));
const key = site => 'cta.postcard.v1.' + site.id;
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
const gap = (p, site) => Math.hypot(p.x-site.pos[0],p.z-site.pos[1]);
const range = 4.5;

export function composition(site, player, cam) {
  const dx = angle(site.yaw - cam.yaw), dy = site.pitch - cam.pitch;
  const distance = gap(player,site);
  const close = player.mode === 'foot' && distance <= range;
  const ready = close && Math.abs(dx) <= .25 && Math.abs(dy) <= .17;
  const score = ready ? Math.max(1,Math.round(100 - Math.abs(dx)*85 - Math.abs(dy)*110 - distance*3)) : 0;
  const hint = Math.abs(dx) > .25 ? (dx>0 ? 'Pan right' : 'Pan left') :
    Math.abs(dy) > .17 ? (dy>0 ? 'Tilt down' : 'Tilt up') : 'In frame';
  return { close,ready,score,hint,distance };
}

function readCard(site, storage) {
  try {
    const data=JSON.parse(readProgress(storage(),key(site)));
    if (Number.isInteger(data?.score) && data.score>0 && data.score<=100 &&
        typeof data.photo==='string' && data.photo.startsWith('data:image/jpeg;base64,')) return data;
  } catch {}
  return null;
}

// Called once at shutter release, while the current swap-chain texture is live.
// Preserve the player's composition and omit the DOM controls.
function print(source, site, score) {
  const aspect = source.width/source.height;
  const canvas = document.createElement('canvas');
  const w=canvas.width=Math.min(1000,Math.round(1150*aspect));
  const h=Math.round(w/aspect);
  const margin=Math.round(w*.021), caption=Math.round(w*.095);
  canvas.height=h+caption+margin;
  const g=canvas.getContext('2d',{alpha:false});
  g.fillStyle='#faf4e4';
  g.fillRect(0,0,w,canvas.height);
  g.drawImage(source,margin,margin,w-2*margin,h-2*margin);
  g.fillStyle='#154639';
  g.font='bold '+Math.round(w*.046)+'px Georgia, serif';
  g.fillText(site.title,margin,h+caption*.66,w*.62);
  g.textAlign='right';
  g.font='bold '+Math.round(w*.019)+'px system-ui';
  g.fillText('CHILLICOTHE, MO',w-margin,h+caption*.39);
  g.fillStyle='#a05032';
  g.fillText('CTA   /   '+score+' PTS',w-margin,h+caption*.72);
  return canvas.toDataURL('image/jpeg',.86);
}

export class PostcardTrail {
  constructor(roam, h, storage = () => globalThis.localStorage, printCard = print) {
    this.h=h;
    this.r=roam;
    this.storage=storage;
    this.printCard=printCard;
    this.cards=new Map();
    this.site=null;
    this.lens=false;
    this.pending=null;
  }
  get tracked() {
    const r=this.r;
    return this.site && r.town.waypoint===this.site.pos && !r.town.state.active && !r.town.heist?.run &&
      !r.teeFavor?.active && !r.streetJobs?.active && !r.circuit?.active;
  }
  track(site) {
    this.lower();
    this.site=site;
    this.r.town.waypoint=site?.pos ?? null;
    this.r.mapClock=0;
    this.r.hud.emit('resume');
  }
  lower() {
    if (this.lens) {
      this.r.cam.pitch=this.prevPitch;
      this.r.cam.fresh=true;
    }
    this.lens=false;
    this.pending=null;
  }
  camera() {
    if (!this.lens) return;
    const {player:p,cam,camera,avatar}=this.r;
    if (!this.tracked || !composition(this.site,p,cam).close) return this.lower();
    cam.hideAvatar=true;
    camera.position.set(p.x,avatar.y+1.82,p.z);
    camera.rotation.set(-cam.pitch,-cam.yaw,0,'YXZ');
  }
  objective() {
    const {player:p,cam,town}=this.r;
    if (!this.tracked || !['vehicle','foot'].includes(p.mode)) return null;
    const site=this.site, a=composition(site,p,cam);
    const driving=p.mode==='vehicle';
    const route=a.distance>20 ? town.atlas?.routeFor(p,site.pos) : null;
    const direction=driving&&route ? drivingInstruction(route,p.x,p.z,this.r.myVehicle()?.heading??p.heading) : null;
    const text=driving && a.distance<22 ? 'Park nearby and walk to the marker.' :
      this.lens ? site.clue : a.close ? 'Raise the camera to frame your shot.' : 'Reach the photo spot on foot.';
    const meter=this.lens&&a.ready ? {key:'Framing',tone:'good',value:a.score} : null;
    return {title:site.title,active:true,pos:site.pos,route:route?.route,navigation:route,guidance:direction,
      distance:a.distance,detail:this.lens ? a.hint : distanceText(route?.distance??a.distance),
      text,meter,colour:'#ffd684',postcard:true};
  }
  target() {
    if (!this.tracked) return null;
    const a=composition(this.site,this.r.player,this.r.cam);
    if (!a.close) return null;
    const prompt=!this.lens ? 'Raise camera' : a.ready ? 'Take photo' : 'Lower camera';
    return {kind:'postcard',id:this.site.id,prompt,allowed:true};
  }
  interact() {
    if (!this.tracked) return;
    const a=composition(this.site,this.r.player,this.r.cam);
    if (!a.close) return this.lower();
    if (!this.lens) {
      this.prevPitch=this.r.cam.pitch;
      this.r.cam.pitch=this.site.pitch;
      this.lens=true;
    } else if (a.ready) this.pending={site:this.site,score:a.score};
    else this.lower();
  }
  finishFrame() {
    if (!this.pending) return;
    const {site,score}=this.pending, r=this.r;
    this.pending=null;
    let photo;
    try {
      const source=r.lighting?.canvas;
      photo=this.printCard(source && !source.hidden && source.isConnected ? source : r.renderer.domElement,site,score);
    } catch {
      r.hud.toast('Could not save that frame. Try again.');
      return;
    }
    const prior=this.cards.get(site.id)??readCard(site,this.storage);
    let status=site.title+' · '+score+' points';
    if (!prior || score>=prior.score) {
      const entry={score,photo};
      this.cards.set(site.id,entry);
      let saved;
      try {
        const storage=this.storage();
        saved=!!storage && writeProgress(storage,key(site),JSON.stringify(entry));
      } catch { saved=false; }
      if (!saved) status+=' · Saved for this session only';
    } else status+=' · Kept your best shot';
    this.lower();
    if (r.town.waypoint===site.pos) r.town.waypoint=null;
    this.site=null;
    r.mapClock=0;
    r.sfx('pickup');
    this.album(status);
  }
  album(status='') {
    const r=this.r;
    if (!r.paused) r.setPaused(true);
    const h=this.h;
    const button=(text,onclick,primary=false,disabled=false)=>h('button',
      {type:'button',class:'btn'+(primary?' primary':''),text,onclick,disabled});
    const blocked=r.town.state.active || r.town.heist?.run || r.teeFavor?.active || r.streetJobs?.active ||
      r.circuit?.active || !['foot','vehicle'].includes(r.player.mode);
    const cards=POSTCARDS.map(s=>{
      const card=this.cards.get(s.id)??readCard(s,this.storage);
      if (card) this.cards.set(s.id,card);
      return {s,card,d:gap(r.player,s)};
    });
    const total=cards.reduce((n,{card})=>n+(card?.score??0),0);
    const next=cards.filter(c=>!c.card).sort((a,b)=>a.d-b.d)[0]?.s;
    const close=button('Resume',()=>r.hud.emit('resume'));
    const items=cards.map(({s,card,d},i)=>{
      const selected=this.tracked && this.site===s;
      return h('article',{},
        card ? h('a',{href:card.photo,download:'CTA-'+s.id+'.jpg','aria-label':'Download '+s.title},
          h('img',{src:card.photo,alt:s.title+' postcard'})) : null,
        h('small',{text:String(i+1).padStart(2,'0')+'   /   '+(card ? card.score+' pts' : distanceText(d))}),
        h('h3',{text:s.title}),
        h('p',{text:s.clue}),
        button(selected?'Stop tracking':card?'Retake':next===s?'Next stop':'Set route',
          ()=>this.track(selected?null:s),!blocked&&next===s&&!selected,!!blocked&&!selected));
    });
    r.hud.open(h('section',{class:'town-panel postcard-book',role:'dialog','aria-label':'Postcard hunt'},
      h('div',{class:'town-actions'},h('h1',{class:'title small',text:'Postcard hunt'}),close),
      h('p',{class:'eyebrow',text:this.cards.size+' / '+cards.length+' collected   ·   '+total+' / '+cards.length*100+' pts'}),
      status ? h('p',{role:'status',text:status}) : null,
      h('p',{text:blocked ? 'Finish your activity and return to the street to track a photo.' :
        next ? 'Follow a route, raise the camera and line up the view. Select a photo to download it. Your best shots stay in this browser.' :
        'Set complete! Select a card to download it or try a new angle for a higher score.'}),
      h('div',{class:'postcard-grid'},...items)));
    close.focus({preventScroll:true});
  }
}
