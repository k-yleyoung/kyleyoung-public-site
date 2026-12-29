import { h } from './hud-roam.js';
import { galleryRenderer } from './gallery-renderer.js';
import { Sparring, RIVALS, TARGET, PARRY_WINDOW } from './sparring.js';
import { SparringStage } from './sparring-stage.js';
import { readProgress, writeProgress } from './progress-session.js';

const style = `
.rh-sheet:has(.bs-ring){width:min(970px,100%);padding:clamp(8px,2vw,20px);background:#12242c}
.bs-ring {display:grid;gap:10px;color:#faf3df;text-align:center;font-variant-numeric:tabular-nums;user-select:none;-webkit-user-select:none}
.bs-ring h2,.bs-ring p{margin:0}
.bs-ring header,.bs-ring footer,.bs-ring nav,.bs-ring .bs-score {display:flex;align-items:center;justify-content:space-between;gap:6px}
.bs-ring header h2{font:bold italic clamp(17px,3vw,24px) Georgia,serif;letter-spacing:-.02em}
.bs-ring .btn{padding:8px 14px;line-height:1.2;min-height:36px}
.bs-ring nav .btn,.bs-ring footer .btn{flex:1;touch-action:none;min-width:0;padding:8px 2px;min-height:44px;font-size:clamp(13px,2vw,16px)}
.bs-ring footer .btn[data-held=true]{background:#fff2ce;color:#1a292e;}
.bs-ring small{display:block;font-size:11px;font-weight:500;opacity:.88;margin-top:3px}
.bs-score{background:#09191f;border-radius:6px;padding:7px 13px;font-size:clamp(14px,2vw,20px)}
.bs-clock{color:#efca81;line-height:1.12;font-size:.85em}
.bs-score b{width:34%;text-align:left;color:#93daff}
.bs-score b:last-child{text-align:right;color:#ffab9c}
.bs-stage{position:relative;height:clamp(178px,min(50vh,43vw),410px);border-radius:6px;overflow:hidden;background:#192e36}
.bs-stage canvas{display:block;width:100%;height:100%}
.bs-stage:after{content:"";position:absolute;pointer-events:none;inset:0;box-shadow:inset 0 0 48px #07233b59}
.bs-spot{position:absolute;inset:auto 0 0;display:flex;justify-content:center;align-items:center;padding:7px;gap:5px;background:linear-gradient(transparent,#04142199)}
.bs-badge{position:absolute;top:4%;left:2%;font-size:clamp(14px,2vw,20px);padding:.28em .69em;border-radius:5px;background:#132229e6;color:#fff1c8;font-weight:bold;white-space:nowrap}
.bs-badge[data-tone=ready]{background:#a5f1db;color:#102835}
.bs-badge[data-tone=cue]{background:#ffcf70;color:#20180d}
.bs-call{font-size:clamp(12px,2vw,14px);line-height:1.42;color:#cddfdf}
.bs-bars{display:flex;align-items:center;gap:5px;text-transform:uppercase;font-size:10px;letter-spacing:.08em}
.bs-bars span{height:7px;flex:1;background:#0b1b23;border-radius:4px;overflow:hidden}
.bs-bars i{display:block;transform-origin:left;background:#7bcde8;height:100%}
.bs-bars span:last-child i{background:#efbf6b;transform-origin:right}
.bs-ring [hidden]{display:none}
@media(max-height:550px) and (orientation:landscape){
.rh-sheet:has(.bs-ring){padding:6px}.bs-ring{gap:4px;grid-template-columns:minmax(0,1fr) minmax(196px,31%)}
.bs-ring header{grid-area:1/2}.bs-ring .bs-score{grid-area:1/1}.bs-stage{grid-area:2/1/5/2;height:calc(100dvh - 98px)}
.bs-ring .bs-bars{grid-area:5/1}.bs-ring footer,.bs-ring nav{display:grid;grid-template-columns:1fr 1fr}
.bs-ring footer .btn:last-child,.bs-ring nav .btn:last-child{grid-column:1/3}
.bs-ring small{display:none}.bs-ring header h2{font-size:15px}.bs-ring .btn{min-height:34px;padding:6px}
}
`;
const btn = (text,onclick,primary=false) => h('button',{text,onclick,type:'button',class:'btn'+(primary?' primary':'')});
const keyMap = {KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyJ:'jab',KeyK:'cross',KeyL:'guard',Space:'guard'};
const label = (element,text) => { if (element.textContent!==text) element.textContent=text; };
const recordKey = i => 'cta.sparring.wins.v1.' + i;
function browserStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}
function wins(i, storage = browserStorage()) {
  try { return Math.max(0,parseInt(readProgress(storage,recordKey(i)),10)||0); }
  catch { return 0; }
}
export function recordWin(i, storage = browserStorage()) {
  if (!storage) return false;
  try {
    const count=wins(i,storage);
    return writeProgress(storage,recordKey(i),String(count+1));
  } catch { return false; }
}
function bell(s) {
  s?.handle?.('bell',.2);
}

export function openSparring(town) {
  town.game?.dispose();
  town.clearPreview();
  town.modal();
  town.game = new RingView(town);
}

const HOW = ' Tap Guard on green to parry, then jab or cross. Hold to block at an energy cost.';
const howTo = () => (document.body.classList.contains('touch') ? 'Hold ← or → to move.' : 'Move with A / D.') + HOW;

class RingView {
  constructor(town) {
    this.town = town;
    this.sound = town.r.game.sound;
    this.keys = new Map();
    this.listeners = new AbortController();
    this.rivals = RIVALS.map((r,i)=>btn(r.name,()=>this.pick(i)));
    this.actions = new Map();
    this.menu = h('nav',{'aria-label':'Choose your rival'},this.rivals);
    this.controls = h('footer',{},...[
      ['left','←','A'],['right','→','D'],['jab','Jab','J'],['cross','Cross','K'],['guard','Guard','Space'],
    ].map(([action,label,key])=>{
      const b = btn(label);
      b.setAttribute('aria-label',action);
      b.append(h('small',{text:key}));
      b.onpointerdown = e => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        this.keys.set(e.pointerId,action);
        this.game.press(action);
      };
      b.onpointerup = b.onlostpointercapture = b.onpointercancel = e => this.keys.delete(e.pointerId);
      b.onclick = e => {if (!e.detail) this.game.press(action);};
      this.actions.set(action,b);
      return b;
    }));
    this.me = h('b');
    this.foe = h('b');
    this.clock = h('strong',{class:'bs-clock'});
    this.energy = h('i');
    this.timing = h('i');
    this.bars = h('div',{class:'bs-bars'},'Energy',h('span',{},this.energy),h('span',{},this.timing),'Timing');
    this.info = h('p',{class:'bs-call'});
    this.feedback = h('div',{class:'bs-badge',role:'status'});
    this.play = btn('Start bout',()=>this.start(),true);
    this.play.disabled = true;
    this.next = btn('Next rival',()=>this.pick((this.game.level+1)%RIVALS.length));
    this.spot = h('div',{class:'bs-spot'},this.play,this.next);
    this.stage = h('div',{class:'bs-stage'},this.feedback,this.spot);
    this.panel = h('section',{class:'bs-ring',role:'dialog','aria-label':'Bell Street Sparring'},
      h('style',{text:style}),
      h('header',{},h('h2',{text:'Bell Street Sparring'}),btn('Leave',()=>town.close())),
      h('div',{class:'bs-score'},this.me,this.clock,this.foe),
      this.stage,this.bars,this.info,this.menu,this.controls);
    this.pick(0);
    town.hud.open(this.panel);
    const {signal} = this.listeners;
    for(const type of ['keydown','keyup']) window.addEventListener(type,e=>this.key(e),{capture:true,signal});
    window.addEventListener('blur',()=>this.keys.clear(),{signal});
    galleryRenderer().then(renderer=>{
      if(signal.aborted) { renderer.dispose(); renderer.forceContextLoss?.(); return; }
      this.stage.prepend(renderer.domElement);
      this.scene = new SparringStage(renderer,town.r);
      this.scene.draw(this.game);
      this.play.disabled = false;
      this.play.focus({preventScroll:true});
    }).catch(()=>{
      this.info.textContent='The ring could not open. Try leaving and reopening sparring.';
    });
  }
  key(e) {
    if (!this.panel.isConnected || e.ctrlKey || e.metaKey || e.altKey) return;
    const action = keyMap[e.code];
    if (!action && e.code!=='Escape') return;
    const down = e.type==='keydown';
    if (this.game.phase!=='live' && action) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!down) { this.keys.delete(e.code); return; }
    if (e.repeat) return;
    if (!action) { this.town.close(); return; }
    this.keys.set(e.code,action);
    this.game.press(action);
  }
  pick(i) {
    this.game = new Sparring(i);
    this.keys.clear();
    this.rivals.forEach((b,k)=>{
      b.classList.toggle('primary',k===i);
      const w = wins(k);
      b.replaceChildren(RIVALS[k].name,h('small',{text:RIVALS[k].title+(w?' · '+w+' won':'')}));
    });
    this.play.textContent='Start bout';
    this.info.textContent = this.game.rival.note+' First to '+TARGET+' or most points in 45s. Jab earns 1, cross earns 2. Link them for a bonus.';
    this.update();
  }
  start() {
    if(!this.scene)return;
    if(this.game.phase==='done')this.pick(this.game.level);
    this.padActive = false;
    this.sound?.unlock();
    this.game.start();
    this.info.textContent=howTo();
    this.update();
  }
  finish() {
    const g=this.game;
    let saved;
    if(g.result==='Win'){
      saved=recordWin(g.level);
      this.sound?.play('cheer');
    }
    this.keys.clear();
    this.info.textContent = g.hits+' of '+g.attempts+' landed  ·  '+g.parries+' parries  ·  '+g.counters+' counters  ·  '+g.combos+' combinations';
    if(saved===false) this.info.textContent+='  ·  Win could not be saved';
    this.play.textContent='Rematch';
    this.update();
    this.play.focus({preventScroll:true});
  }
  tick(dt,pad,edges) {
    if(edges.has('b')||edges.has('start')) { this.town.close(); return; }
    if(this.game.phase!=='live'){
      if(edges.has('left')||edges.has('right')) this.pick((this.game.level+(edges.has('left')?2:1))%RIVALS.length);
      if(edges.has('a')) this.start();
    } else {
      const g = this.game;
      if(edges.has('a')) g.press('jab');
      if(edges.has('x')) g.press('cross');
      if(edges.has('y')) g.press('guard');
    }
    const g=this.game, live=g.phase==='live';
    if (live && this.padActive !== !!pad) {
      this.padActive = !!pad;
      this.info.textContent = pad ? 'Move with the left stick. A jabs, X crosses, Y guards. Tap Y on green to parry.' : howTo();
    }
    const held = new Set(this.keys.values());
    for (const [action,b] of this.actions) b.dataset.held=held.has(action);
    const axis=Number(held.has('right')||!!pad?.right)-Number(held.has('left')||!!pad?.left);
    if (!document.hidden) g.step(dt,axis||pad?.lx||0,held.has('guard')||pad?.y);
    for(const event of g.events.splice(0)){
      if(event==='bell') bell(this.sound);
      if(event==='hit'||event==='reply') this.town.r.sfx('punch');
      if(event==='swing') this.town.r.sfx('swing');
      if(event==='block') this.sound?.handle?.('block',.4);
      if(event==='parry') this.sound?.handle?.('parry',.22);
    }
    if(live && g.phase==='done') this.finish();
    this.update();
    this.scene?.draw(this.game);
  }
  update() {
    const g = this.game;
    const live = g.phase==='live';
    this.spot.hidden = this.menu.hidden = live;
    this.controls.hidden = this.bars.hidden = !live;
    this.next.hidden = g.phase!=='done';
    label(this.me,'You  ·  '+g.me.points);
    label(this.foe,g.foe.points+'  ·  '+g.rival.name);
    label(this.clock,Math.ceil(g.remaining)+'s  /  '+TARGET+' pts');
    const age=g.clock-(g.feedback?.at??-2);
    const timing = g.incoming;
    let text='', tone='';
    if(g.phase==='done') text=g.result+'  ·  '+g.me.points+' – '+g.foe.points;
    else if(live) {
      if(timing!=null && (timing<=PARRY_WINDOW || age>.31)) {
        tone=timing<=PARRY_WINDOW?'ready':'cue';
        text=tone==='ready'?'Guard now!':'Get ready';
      } else if(age<.57) text=g.feedback.text;
      else if(g.me.counter) { text='Counter!';tone='ready'; }
      else if(g.me.guard) text='Guard up';
      else if(g.foe.guard) text='Covered';
      else if(g.distance>1.39) text='Step closer →';
    }
    this.feedback.dataset.tone=tone;
    this.feedback.hidden=!text;
    label(this.feedback,text);
    this.energy.style.transform='scaleX('+g.me.energy/100+')';
    this.timing.style.transform='scaleX('+Math.min(1,timing||0)+')';
    this.timing.style.background=tone==='ready'?'#a5f1db':'#efbf6b';
  }
  dispose() {
    this.listeners.abort();
    this.scene?.dispose();
    this.scene=null;
  }
}
