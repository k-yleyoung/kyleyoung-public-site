// Third-person road camera. Preserve the player's orbit and zoom. Return
// offsets to the caller so its normal bridge clearance and wall sweeps apply.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const TAU=Math.PI*2;
function ramp(a,b,x) {
  const t=clamp((x-a)/(b-a),0,1);
  return t*t*(3-2*t);
}

export function roadCamera(cam,car,dt,reduced,aligning) {
  const speed=car.speed;
  const fresh=cam.fresh || cam.roadId!==car.id;
  cam.roadId=car.id;
  const follow=cam.idle>=1;
  // Slip tracks the direction of travel instead of fighting a handbrake
  // rotation. At low speed the chassis is the more reliable heading.
  // A slide held on purpose turns further, so the road ahead stays in the picture.
  const most=.49+.4*(car.drift||0);
  const slip=clamp(car.slip||0,-most,most)*ramp(2,10,speed);
  const heading=car.heading+slip*.61;
  const turn=aligning?9:4.8+2.2*ramp(4,19,Math.abs(speed));
  if(aligning || (follow && Math.abs(speed)>1.5)) {
    const error=wrap(heading-cam.yaw);
    const step=error*(1-Math.exp(-dt*turn));
    const limit=(reduced?2.18:6.0)*dt;
    cam.yaw=wrap(cam.yaw+clamp(step,-limit,limit));
  }

  // Rise into an overhead parking angle instead of spinning through 180°.
  // A sustained reverse is deliberate. A crash rebound should not swing
  // the camera. Manual orbit cancels the assist immediately.
  const reverse=follow && !car.wrecked && speed<-.62 && Math.abs(car.crashYaw||0)<.2;
  cam.backTime=reverse?(fresh?0:cam.backTime||0)+dt:0;
  const park=reverse?ramp(.08,.44,cam.backTime)*ramp(.62,2.1,-speed):0;
  const approach=(value,target,rate)=>fresh?0:target+((value||0)-target)*Math.exp(-rate*dt);
  cam.parking=approach(cam.parking,reduced?0:park,6.7);
  const fast=ramp(6,43,speed);
  const automatic=!reduced && cam.idle>.45;
  const charge=car.launchCharge||0;
  const boost=car.boosting?1:0;
  // Pulling away leaves the camera behind for a moment and braking brings it up to the bumper; at speed it sits lower.
  const gain=fresh||!(dt>0)?0:clamp((speed-(cam.lastSpeed??speed))/dt,-14,12);
  cam.lastSpeed=speed;
  cam.pull=approach(cam.pull,automatic?gain*(gain>0?.085:.05)*ramp(1,6,Math.abs(speed)):0,3.2);
  cam.low=approach(cam.low,automatic?.052*fast:0,2.5);
  cam.extension=approach(cam.extension,automatic?.4*fast-.43*charge+.35*boost:0,6);
  cam.lead=approach(cam.lead,automatic?clamp(speed*.145,0,4.2):0,5);
  return {
    wide: reduced?0:Math.max(0,9.3*fast+4.5*ramp(43,95,speed)+1.1*ramp(0,14,speed)-1.7*charge+4.5*boost),
    extension:cam.extension+cam.pull+cam.parking*2.8,
    tilt:cam.parking*.58-cam.low,
    lead:cam.lead-cam.parking*2.88,
  };
}

/** How rough each kind of ground feels through the seat: 0 is glass, 1 a gravel road. */
export const ROUGH=Object.freeze({asphalt:.16,concrete:.26,path:.3,gravel:1,grass:1.15,sand:.7});

/**
 * The small movements that make speed felt: a fine tremble that quickens with the wheels and grows with speed and rough
 * ground, a lean into a fast bend, and the drop of a landing. Added to whatever camera is up after it has been placed.
 * A few thousandths of a radian (a pixel or three); the reduced-motion setting leaves all of it out (still()).
 */
export class RideMotion {
  constructor() { this.phase=0; this.dip=0; this.rate=0; this.air=0; this.still(); }
  still() { this.pitch=0; this.roll=0; this.bank=0; this.level=0; this.dip=0; this.rate=0; return this; }
  /** @param {object} v the vehicle driven @param {number} rough ROUGH of the ground under it */
  step(v,dt,rough=ROUGH.asphalt) {
    if(!(dt>0) || !v) return this;
    const h=Math.min(dt,.05), speed=Math.hypot(v.speed||0,v.lat||0), air=v.air>0;
    // Wheels down: the picture drops with the springs and comes back once.
    if(this.air && !air) this.rate-=clamp((v.landed||0)*.034,0,.3);
    this.air=air?1:0;
    this.rate+=(-190*this.dip-17*this.rate)*h;
    this.dip+=this.rate*h;
    const want=air||v.wrecked?0:.00075*ramp(16,46,speed)+.0021*rough*ramp(4,26,speed)+.0009*clamp(Math.abs(v.lat||0)/9,0,1);
    this.level+=(want-this.level)*(1-Math.exp(-6*h));
    this.phase=(this.phase+h*(9+1.05*Math.min(speed,48)))%(TAU*100);
    const a=this.phase;
    this.pitch=this.level*(Math.sin(a)+.55*Math.sin(1.73*a+1.1))+this.dip;
    this.roll=this.level*.6*Math.sin(.81*a+.4);
    const lean=air||v.wrecked?0:clamp((v.yawRate||0)*(v.speed||0)*.0021,-.021,.021)*ramp(6,18,speed);
    this.bank+=(lean-this.bank)*(1-Math.exp(-3.5*h));
    return this;
  }
}
