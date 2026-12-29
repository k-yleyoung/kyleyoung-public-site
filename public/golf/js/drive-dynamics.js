// Local driving feel: sprung chassis weight transfer and the optional clean
// drift chain. Pure state machines with no DOM or renderer access, so they are
// cheap on mobile and identical under WebGL and WebGPU. Nothing here touches
// the shared simulation, network snapshots or economy.
import { readProgress, writeProgress } from './progress-session.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const G=9.81;

/** Tyre grip as a fraction of dry asphalt. Snow and standing water cap cornering load. */
export function surfaceGrip(wetness=0,snow=0) {
  const w=Number.isFinite(wetness)?clamp(wetness,0,1):0;
  const s=Number.isFinite(snow)?clamp(snow,0,1):0;
  return clamp(1-.22*w-.55*s,.3,1);
}

// Body lean by class: roll and pitch in radians per m/s² of cornering or braking load, and the body's natural
// frequency relative to an ordinary car. Roll gradients follow road cars: about 3.5°/g for a low sports car, 5°/g for
// a family car and 7°/g for a tall SUV or truck; nose dive is roughly two thirds of the roll gradient.
const LEAN = {
  car: [.0092, .0062, 1], suv: [.0125, .0075, .86], pickup: [.0118, .0072, .86], truck: [.013, .008, .74],
  police: [.0082, .0058, 1.05], coupe: [.0062, .0045, 1.18], roadster: [.0058, .0042, 1.18], rally: [.0085, .006, 1],
};
const LEAN_DEFAULT = LEAN.car;

/**
 * Sprung body motion. Accelerations come from the simulated velocity and yaw
 * rate (not raw input), are capped by available grip, then drive a damped
 * spring per axis, so the body settles with a small, natural overshoot.
 */
export class ChassisLean {
  constructor({stiffness=11,damping=.62}={}) {
    this.k=stiffness; this.z=damping;
    this.reset();
  }
  reset() {
    this.pitch=0; this.roll=0; this.pv=0; this.rv=0;
    this.last=null; this.lateral=0; this.longitudinal=0;
  }
  /**
   * `feel`: the car's own springs against its class's (drive-character.js `lean` and `dive`).
   * @returns {{pitch:number, roll:number}} body angles in radians, added on top of terrain stance
   */
  step(v,dt,{grip=1,feel=null}={}) {
    if(!(dt>0) || !v) return this;
    const last=this.last;
    // Respawns, seat swaps and long frames are teleports, not accelerations.
    if(!last || dt>.25 || Math.hypot(v.x-last.x,v.z-last.z)>Math.max(6,Math.abs(v.speed)*dt*3+2)) {
      this.reset();
      this.last={x:v.x,z:v.z,heading:v.heading,speed:v.speed,side:v.lat || 0};
      return this;
    }
    const yawRate=wrap(v.heading-last.heading)/dt;
    const limit=G*1.05*clamp(grip,.3,1);
    // Lateral load is speed times yaw rate. In a slide it saturates at the grip limit.
    // In body space the changing lateral velocity cancels some yaw load
    // during a slide. Roll is positive when the left side is higher.
    const lat=clamp(v.speed*yawRate + ((v.lat || 0)-last.side)/dt,-limit,limit);
    const lon=clamp((v.speed-last.speed)/dt,-limit*1.15,limit*.8);
    this.lateral=lat; this.longitudinal=lon;
    this.last.x=v.x; this.last.z=v.z; this.last.heading=v.heading; this.last.speed=v.speed; last.side=v.lat || 0;
    const wrecked=!!v.wrecked;
    const [rollGain,pitchGain,stiff]=LEAN[v.kind] ?? LEAN_DEFAULT;
    const lean=feel?feel.lean:1, dive=feel?feel.dive:1;
    const rollTarget=wrecked?0:clamp(-lat*rollGain*lean,-.1,.1);
    const pitchTarget=wrecked?0:clamp(lon*pitchGain*dive,-.08,.054);
    const n=Math.max(1,Math.ceil(dt/(1/90)));
    const w=this.k*stiff, h=dt/n, k=w*w, c=2*this.z*w;
    for(let i=0;i<n;i++) {
      this.rv+=(k*(rollTarget-this.roll)-c*this.rv)*h; this.roll+=this.rv*h;
      this.pv+=(k*(pitchTarget-this.pitch)-c*this.pv)*h; this.pitch+=this.pv*h;
    }
    this.roll=clamp(this.roll,-.13,.13);
    this.pitch=clamp(this.pitch,-.1,.075);
    return this;
  }
}

/** Per-tyre steering angles with Ackermann geometry: the inside wheel turns tighter. */
export function ackermann(steer,wheelbase,track) {
  if(!Number.isFinite(steer) || Math.abs(steer)<1e-4 || !(wheelbase>0)) return {left:steer||0,right:steer||0};
  const radius=wheelbase/Math.tan(Math.abs(steer));
  const half=Math.max(0,track||0)/2;
  const inner=Math.atan(wheelbase/Math.max(radius-half,wheelbase*.25));
  const outer=Math.atan(wheelbase/(radius+half));
  const s=Math.sign(steer);
  // Positive steer turns right, so the right wheel is on the inside.
  return s>0?{left:outer*s,right:inner*s}:{left:inner*s,right:outer*s};
}

export const DRIFT = Object.freeze({
  minSpeed:7, minAngle:.2, spinAngle:1.4, settle:.3, grace:1.7,
  maxMultiplier:5, crash:3, key:'cta.driftBest',
  circle:7.5, round:.12, // rad turned one way in a chain before going round in circles scores this little
});

function defaultStore(storage) {
  try {
    const s=storage===undefined?globalThis.localStorage:storage;
    if(!s) return null;
    return {
      get:()=>Number(readProgress(s,DRIFT.key))||0,
      set:value=>writeProgress(s,DRIFT.key,String(value)),
    };
  } catch { return null; }
}

/**
 * Clean drift chain. A drift scores only while the car is moving forward,
 * sliding at a real slip angle and rotating. Linked drifts within the grace
 * window raise the multiplier, and a direction flip links faster. Contact,
 * spinning out, reversing or a wreck drops the unbanked chain. When the
 * window closes, the chain banks into a local best.
 */
export class DriftChain {
  constructor({storage,store=defaultStore(storage)}={}) {
    this.store=store;
    let best=0;
    try { best=Math.max(0,Math.floor(store?.get?.()||0)); } catch {}
    this.best=best;
    this.reset();
  }
  reset() {
    this.points=0; this.links=0; this.grace=0; this.hold=0;
    this.side=0; this.lastSide=0; this.drifting=false; this.angle=0;
    this.result=null; this.resultTime=0; this.lastHeading=null; this.turned=0;
  }
  get multiplier() { return Math.min(DRIFT.maxMultiplier,1+this.links*.5); }
  get active() { return this.points>0; }

  /** Drop any unbanked chain quietly (seat change, exit, respawn). */
  cancel() { const best=this.best; this.reset(); this.best=best; }

  /**
   * @param {object} v the driven vehicle after vehicleStep
   * @param {number} dt seconds
   * @param {{impact?:number, kind?:string}} [events] strongest contact this frame
   * @returns {null|{type:'bank',points:number,best:number,record:boolean,saved?:false}|{type:'fail',reason:string,points:number}}
   */
  step(v,dt,{impact=0}={}) {
    if(!(dt>0) || !v) return null;
    if(this.result) { this.resultTime-=dt; if(this.resultTime<=0) this.result=null; }
    const yawRate=this.lastHeading==null||dt>.25?0:wrap(v.heading-this.lastHeading)/dt;
    this.lastHeading=v.heading;
    const slip=Number.isFinite(v.slip)?v.slip:0;
    const angle=Math.abs(slip);
    this.angle=angle;
    const scoring=this.points>0 || this.hold>0;
    if(scoring) {
      const reason=v.wrecked?'Wrecked':impact>DRIFT.crash?'Contact':v.speed< -.2?'Reversed'
        :angle>DRIFT.spinAngle&&v.speed>2?'Spun out':null;
      if(reason) return this.#fail(reason);
    }
    if (impact>DRIFT.crash || v.wrecked) return null;
    const drifting=v.speed>=DRIFT.minSpeed && angle>=DRIFT.minAngle && angle<=DRIFT.spinAngle
      && Math.abs(yawRate)>.12 && !v.wrecked;
    const side=Math.sign(slip);
    if(drifting) {
      if(!this.drifting || side!==this.side) {
        this.side=side;
        this.hold=0;
      }
      this.drifting=true;
      if(Math.sign(yawRate)!==Math.sign(this.turned)) this.turned=0;
      this.turned+=yawRate*dt;
      const qualifying=this.hold<DRIFT.settle;
      this.hold+=dt;
      if(this.hold>=DRIFT.settle) {
        // Credit links only once a new slide is sustained. A single frame
        // of steering jitter must not renew the timer or boost a multiplier.
        if(qualifying && this.points>0) this.links+=side!==this.lastSide?1:.5;
        // Points grow with angle and speed. Angle is capped so spinning gains nothing.
        const deg=Math.min(angle,1.1)*57.3;
        this.points+=dt*deg*Math.min(v.speed,40)*.12*(Math.abs(this.turned)>DRIFT.circle?DRIFT.round:1);
        this.grace=DRIFT.grace;
        this.lastSide=side;
        return null;
      }
    } else { this.drifting=false; this.hold=0; }
    if(this.points>0) {
      this.grace-=dt;
      if(this.grace<=0) return this.#bank();
    }
    return null;
  }

  #bank() {
    const points=Math.round(this.points*this.multiplier);
    const record=points>this.best;
    let saved;
    if(record) {
      this.best=points;
      try { saved=typeof this.store?.set==='function'?this.store.set(points):false; } catch { saved=false; }
    }
    const best=this.best;
    this.reset(); this.best=best;
    this.result={type:'bank',points,best,record}; this.resultTime=2.6;
    if(saved===false) this.result.saved=false;
    return this.result;
  }
  #fail(reason) {
    const points=Math.round(this.points*this.multiplier);
    const best=this.best;
    this.reset(); this.best=best;
    this.result={type:'fail',reason,points}; this.resultTime=2.2;
    return this.result;
  }

  /** Compact HUD model, or null when there is nothing to show. */
  view() {
    if(this.points>0 || (this.drifting && this.hold>=DRIFT.settle)) {
      return {tone:this.drifting?'live':'hold', text:`Drift ×${this.multiplier.toFixed(1)}  ${Math.round(this.points*this.multiplier).toLocaleString('en-US')}`,
        sub:this.drifting?`${Math.round(this.angle*57.3)}°`:`Link ${Math.max(0,this.grace).toFixed(1)}s`,
        progress:this.drifting?1:clamp(this.grace/DRIFT.grace,0,1)};
    }
    const r=this.result;
    if(!r) return null;
    if(r.type==='bank') return {tone:r.record?'record':'bank', text:`+${r.points.toLocaleString('en-US')}`,
      sub:r.saved===false?'New best (not saved)':r.record?'New best':`Best ${r.best.toLocaleString('en-US')}`, progress:0};
    return {tone:'fail', text:r.points>0?`Lost ${r.points.toLocaleString('en-US')}`:'Chain lost', sub:r.reason, progress:0};
  }
}

/** Short gear label for the speed readout. */
export function gearLabel(gear) {
  if(gear==='R'||gear==='N') return gear;
  return Number.isFinite(gear)&&gear>=1?String(gear):'';
}
