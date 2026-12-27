import { isPedalled } from './bike-designs.js';

// Driver's indicators are local to this seat. Accumulate actual heading
// change, including crossings of north, so a steering twitch won't cancel.
export class Indicators {
  clear() {
    this.car = null;
    this.side = 0;
    this.turned = this.straight = 0;
  }

  constructor() { this.clear(); }

  update(v, request, dt) {
    if (v !== this.car || v?.wrecked || v?.kind === 'cart' || isPedalled(v?.kind) || v?.kind === 'heli') this.clear();
    if (!v || v.wrecked || v.kind === 'cart' || isPedalled(v.kind) || v.kind === 'heli') return;
    if (request === -1 || request === 1 || request === 2) {
      const cancel = this.side === request;
      this.clear();
      if (cancel) return;
      this.car = v;
      this.side = request;
      this.last = v.heading;
    }
    if (!this.side || this.side === 2) return;
    const delta = v.heading - this.last;
    this.last = v.heading;
    const change = Math.atan2(Math.sin(delta),Math.cos(delta));
    if (Math.abs(change) > 1.2) { this.clear(); return; }
    this.turned = Math.max(0,this.turned + this.side*change);
    this.straight = this.turned > .46 && Math.abs(v.steer) < .09 && Math.abs(change) < dt*.23
      ? this.straight+dt : 0;
    if (this.straight >= .36) this.clear();
  }
}

function text(el,value) {
  const t = el.firstChild; // changed in place: a new text node makes the browser style the dash again
  if (t && t.nodeType === 3 && !t.nextSibling) {
    if (t.data !== value) t.data = value;
  } else if (el.textContent !== value) el.textContent = value;
}

export function roadDisplay(h,request) {
  const speed = h('b',{class:'dash-speed'});
  const gear = h('b',{class:'dash-gear'});
  const condition = h('span',{class:'dash-condition'});
  const road = h('span',{class:'dash-road'});
  const revs = h('i');
  const status = h('div',{class:'dash-readout','aria-hidden':'true'},
    h('div',{class:'dash-band'},revs),h('div',{class:'dash-line'},speed,h('span',{text:'MPH'}),gear),
    h('div',{class:'dash-base'},condition,road));
  function button(side,name,key,symbol) {
    return h('button',{type:'button','aria-label':name,title:name+' ('+key+')','aria-pressed':'false',
      onclick:()=>request(side)},h('span',{'aria-hidden':'true',text:symbol}));
  }
  const left = button(-1,'Left turn signal','Z','◀');
  const both = button(2,'Hazard lights','X','△');
  const right = button(1,'Right turn signal','C','▶');
  const panel = h('div',{class:'rh-dash',hidden:true},status,
    h('div',{class:'dash-switches',role:'group','aria-label':'Turn signals'},left,both,right));
  let previousSide, previousRate;
  const show = (v,health,surface,side) => {
    if (!v) {
      if (!panel.hidden) panel.hidden=true;
      return;
    }
    if (panel.hidden) panel.hidden=false;
    const rate = v.wrecked ? 0 : Math.round(100*Math.max(0,Math.min(1,v.engineRate || 0)));
    if (previousRate !== rate) {
      revs.style.transform='translateX('+(rate-100)+'%)';
      previousRate=rate;
    }
    text(speed,String(Math.round(Math.abs(v.speed)*2.23694)));
    text(gear,v.wrecked ? '–' : String(v.driveGear ?? (v.speed<-.1?'R':1)));
    text(condition,v.wrecked ? 'Wrecked' : 'Body '+health+'%');
    text(road,v.wrecked ? '' : surface);
    const state=health<25?'critical':health<55?'warn':'normal';
    if (panel.dataset.state!==state) panel.dataset.state=state;
    if (previousSide!==side) {
      previousSide=side;
      for (const [el,n] of [[left,-1],[both,2],[right,1]]) el.setAttribute('aria-pressed',String(side===n));
    }
    if (left.disabled!==!!v.wrecked) left.disabled=right.disabled=both.disabled=!!v.wrecked;
  };
  return {panel,show};
}
