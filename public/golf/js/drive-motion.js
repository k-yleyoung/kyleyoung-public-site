// Third-person road camera. Preserve the player's orbit and zoom. Return
// offsets to the caller so its normal bridge clearance and wall sweeps apply.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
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
  const slip=clamp(car.slip||0,-.49,.49)*ramp(2,10,speed);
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
  cam.extension=approach(cam.extension,automatic?.65*fast-.43*charge+.35*boost:0,6);
  cam.lead=approach(cam.lead,automatic?clamp(speed*.145,0,4.2):0,5);
  return {
    wide: reduced?0:Math.max(0,9.3*fast+1.1*ramp(0,14,speed)-1.7*charge+4.5*boost),
    extension:cam.extension+cam.parking*2.8,
    tilt:cam.parking*.58,
    lead:cam.lead-cam.parking*2.88,
  };
}
