// Visual grammar from Alexander 0567, Ryan 0813, Virginia 0691 and Monroe
// 0309. Only infer details for residences with no surveyed facade or entry.
// Each choice uses different bits so nearby homes can share a period and
// palette without also sharing the exact same trim, entry and porch.
import * as THREE from 'three';
const paint = c => new THREE.Color(c).toArray();
const darker = (rgb,k) => rgb.map(x=>x*k);
const white = paint('#e1dbca'), iron = paint('#33352e'), bronze = paint('#564639');
const cherry = paint('#81573e'), oak = paint('#ac896a'), cement = paint('#b4a995');
const unit = [[0,0],[1,0],[1,1],[0,1]];
export const lotSeed = id => Math.imul(id, 0x9e3779b1) >>> 0;

export function unsurveyed(b) {
  return b.kind === 'house' && b.src && !b.door && !b.fit && !b.venue && !b.frontage &&
    (!b.style || Object.keys(b.style).every(key => key === 'roofColour' || key === 'roof'));
}

export function localFinish(b, style, colours, bricks) {
  const seed = lotSeed(b.id);
  // Aerial roof colour alone supplies no information on shutters or
  // masonry. Preserve the sampled colour and the existing PRNG sequence.
  if (b.style && style.windows !== 'picture' && (seed & 7) < 3)
    style.shutters = colours[(seed >>> 14) % colours.length];
  if (!style.wall2) {
    if (style.wall === 'brick' && style.roof === 'gable' && (seed & 16))
      style.wall2 = {where:'gables', material:'siding', colour:style.trim};
    else if (style.wall === 'siding' && style.form === 'ranch' && (seed & 56) === 0)
      style.wall2 = {where:'lower', material:'brick', colour:bricks[(seed >>> 8) % bricks.length]};
  }
  // Setbacks on the smaller bungalows often have a shallow hood or
  // entry gable instead of an entire roof across the front. Vary the
  // entry position only when a garage doesn't already offset the door.
  if (style.porch === 'full' && style.form !== 'duplex') {
    const hood = seed >>> 29;
    if (hood === 0 || hood === 1) style.porch = 'portico';
    if (hood === 2) style.porch = 'recessed';
    if (hood === 3 && style.form === 'ranch') style.porch = 'stoop';
  } else if (style.porch === 'none') style.porch = 'stoop';
  if (style.garage.type !== 'attached' && style.form !== 'duplex' && ((seed >>> 7) & 3) === 1)
    style.doorPos = seed & 1024 ? 'left' : 'right';
}

// Sample both the threshold and the entire planned landing. On a sloped
// lot, a floor set from the median of the footprint can sit under the lawn.
// Keep the entry below the measured eave and don't raise the house itself.
export function landingHeight(P,s,e,base,porch,ground,frame) {
  const wide = porch === 'full', portico = porch === 'portico';
  const depth = wide ? 2.2 : portico ? 2 : 1.3;
  const width = Math.min(e.L, wide ? 7 : portico ? 2.8 : 1.9);
  const left = Math.max(0,Math.min(e.L-width,s-width/2));
  let high = -Infinity;
  for (const t of [left, s, left+width]) for (const d of [.03,depth*.5,depth]) {
    const [u,,v] = P(t,0,d);
    high = Math.max(high,ground(...frame.toWorld(u,v)));
  }
  return Math.max(base,Math.min(high+.126,e.top-2.04));
}

// Aluminum storm doors, glazed cottage inserts and narrow upper lights.
// The glass uses the same view-dependent interior material as windows.
export function stormDoor(W, P, s, y, height, seed, trim, mat) {
  const type = (seed >>> 6) % 7;
  const frame = type < 2 ? (seed & 4 ? iron : white) : trim;
  const rect = (l,r,b,t,d,c,m=mat.PLAIN) =>
    W.face([P(s+l,y+b,d),P(s+r,y+b,d),P(s+r,y+t,d),P(s+l,y+t,d)],c,m,unit);
  const h=height-.12;
  if (type < 6) {
    const sill=[.25,.45,.96,.96,1.51,1.51][type];
    const w=type < 2 ? .418 : .349;
    rect(-w-.04,w+.04,sill-.06,h+.045,.055,darker(frame,.4));
    rect(-w-.035,w+.035,sill-.04,h+.04,.067,frame);
    rect(-w,w,sill,h,.074,[type < 2 ? .1 : .3, type < 4 ? .2 : .1, .10 + ((seed >>> 16) % 48)/100],mat.GLASS);
    if (type < 2) rect(-w,w,.89,.955,.086,frame);
  }
  // Projected threshold, jamb reveals and a brass or aged nickel pull.
  for (const a of [-.479,.479])
    W.face([P(s+a,y,.017),P(s+a,y,.088),P(s+a,y+height,.088),P(s+a,y+height,.017)],darker(trim,.71),mat.PLAIN);
  rect(-.49,.49,.01,.046,.137,bronze);
  W.face([P(s-.49,y+.046,.137),P(s+.49,y+.046,.137),P(s+.49,y+.046,.019),P(s-.49,y+.046,.019)],cement,mat.PLAIN);
  if (type < 2) rect(.385,.451,.83,1.02,.103,seed & 8 ? bronze : iron);
}

// Slatted guards leave an open route to the steps. A front and top face
// describe each rail. Skinny square pickets use a single double-sided face.
export function porchGuard(W,P,left,right,entry,width,depth,y,seed,trim,mat) {
  const wood = seed & 8192;
  const colour = wood ? seed & 512 ? cherry : oak : seed & 2048 ? iron : trim;
  const half = width*.5+.045;
  const d = depth-.246;
  const face = (l,r,lo,hi,z,col=colour) =>
    W.face([P(l,y+lo,z),P(r,y+lo,z),P(r,y+hi,z),P(l,y+hi,z)],col,mat.WOOD,[[l,lo],[r,lo],[r,hi],[l,hi]]);
  for (const [l,r] of [[left+.25,entry-half],[entry+half,right-.25]]) {
    if (r-l<.48) continue;
    const narrow = colour===iron;
    face(l,r,.113,.167,d+.026);
    face(l,r,.77,.843,d+.05);
    W.face([P(l,y+.843,d+.05),P(r,y+.843,d+.05),P(r,y+.843,d-.05),P(l,y+.843,d-.05)],colour,mat.PLAIN);
    const gaps=Math.ceil((r-l)/(narrow ? .176 : .153));
    const a = narrow ? .011 : .023;
    for(let i=0;i<=gaps;i++) {
      const u=l+(r-l)*i/gaps, end=i===0||i===gaps, radius=end ? .044 : a;
      face(u-radius,u+radius,end?0:.157,.785,d+radius);
    }
  }
}

// A brick or painted masonry base and a sloping cap under a slimmer post.
export function porchPier(W,P,s,d,y,seed,wall,mat) {
  const stone = seed & 64;
  const side = stone ? cement : wall;
  const h = stone ? .68 : .79;
  for (const [y0,y1,w,c,m] of [[0,h,.21,side,stone?mat.STONE:mat.BRICK],[h,h+.085,.26,cement,mat.CONCRETE]]) {
    const ring = (y,w) => [[-w,w],[w,w],[w,-w],[-w,-w]].map(([u,v])=>P(s+u,y,d+v));
    const base=ring(y+y0,w), cap=ring(y+y1,y0?w-.019:w);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      W.face([base[i],base[j],cap[j],cap[i]],c,m,[[0,y0],[2*w,y0],[2*w,y1],[0,y1]]);
    }
    if (y0) W.face(cap,c,m);
  }
  return y+h+.085;
}

// On the service side of a house, a shallow meter box with a circular
// register and a conduit down to grade. Keep the column clear of openings.
const boxPaint=paint('#878881'), steel=paint('#bdbeb6'), display=paint('#455359');
export function meter(W,P,s,ground,mat) {
  const at=(x,y,d)=>P(s+x,ground+y,d);
  for(const [w,y,h,d] of [[.017,-.08,1.32,.068],[.147,1.24,1.66,.14]]){
    W.face([at(-w,y,d),at(w,y,d),at(w,h,d),at(-w,h,d)],boxPaint,mat.PLAIN);
    for(const x of [-w,w])
      W.face([at(x,y,d),at(x,y,.02),at(x,h,.02),at(x,h,d)],boxPaint,mat.PLAIN);
    W.face([at(-w,h,.014),at(-w,h,d),at(w,h,d),at(w,h,.014)],steel,mat.PLAIN);
  }
  const dial=(r,d)=>Array.from({length:8},(_,i)=>at(r*Math.cos(i*Math.PI/4),1.475+r*Math.sin(i*Math.PI/4),d));
  W.face(dial(.108,.153),steel,mat.PLAIN);
  W.face(dial(.081,.165),display,mat.PLAIN);
  W.face([at(-.051,1.474,.17),at(.051,1.474,.17),at(.051,1.501,.17),at(-.051,1.501,.17)],white,mat.PLAIN);
}
