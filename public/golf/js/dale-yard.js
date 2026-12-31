// Surveyed yard fixtures, including the posts and furniture from the Dale Drive photos.
import {buildTrailer, isTrailer, trailerOutlines} from './yard-trailer.js';
import { buildStreetYard, isStreetYard, streetYardSolid, streetYardTop } from './street-photo-yard.js';
const scale = (colour, value) => colour.map(channel => channel * value);
const isPlanPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);

/** The straight stretches of a surveyed fence, whose path may turn any number of corners; none if the row is unusable. */
export function fenceStretches({ kind, path, height } = {}) {
  if (kind !== 'board-fence' || !Number.isFinite(height) || height <= 0 || !Array.isArray(path) || !path.every(isPlanPoint)) return [];
  const runs = [];
  let from = path[0];
  for (const to of path.slice(1)) {
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 0.25) continue; // two readings of one post
    runs.push([from, to]);
    from = to;
  }
  return runs;
}

function isPoolLounger(f) {
  return f?.kind === 'pool-lounger' && isPlanPoint(f.c) && Number.isFinite(f.heading) && Number.isFinite(f.level);
}

const acPadHalf = .56;
function isServiceItem(f) {
  return (f?.kind === 'yard-bin' || f?.kind === 'yard-grate' || f?.kind === 'yard-floodlight' ||
    f?.kind === 'yard-ac' || f?.kind === 'yard-cross') && isPlanPoint(f.c);
}

function isPlayset(f) {
  return f?.kind === 'yard-playset' && isPlanPoint(f.c) &&
    (f.variant !== 'trampoline' || (Number.isFinite(f.radius) && f.radius > 0));
}

function isYardShrub(f) {
  return f?.kind === 'yard-shrub' && isPlanPoint(f.c) &&
    [f.width, f.height].every(value => Number.isFinite(value) && value > 0);
}

function isPatioTable(f) {
  return f?.kind === 'patio-table' && isPlanPoint(f.c) && Number.isFinite(f.elevation);
}

function isDeckChair(f) {
  return f?.kind === 'deck-chair' && isPlanPoint(f.c) && [f.heading, f.elevation].every(Number.isFinite) &&
    [f.width, f.height].every(value => Number.isFinite(value) && value > 0);
}

function loungerSpan(f) {
  return [-0.92, 0.92].map(at => [f.c[0] + Math.sin(f.heading) * at, f.c[1] - Math.cos(f.heading) * at]);
}

function fenceCorners(path, half) {
  const [[x0, z0], [x1, z1]] = path;
  const length = Math.hypot(x1 - x0, z1 - z0);
  const nx = (z0 - z1) * half / length, nz = (x1 - x0) * half / length;
  return [[x0 + nx, z0 + nz], [x1 + nx, z1 + nz], [x1 - nx, z1 - nz], [x0 - nx, z0 - nz]];
}

// Shared with bridge-rails.js. Each band gives the front and back inset from
// the deck edge, then the bottom and top above grade. The survey follows
// the middle of the entire assembly, from the plate face to the post back.
export const STEEL_BANDS = [[.3, .25, .43, .55], [.27, .23, .55, .62], [.3, .25, .62, .74]];
const POST_BACK = .09, BEAM_HALF = (STEEL_BANDS[0][0] - POST_BACK) / 2;
export const BEAM_INSET = POST_BACK + BEAM_HALF;

export function beamCollisionId(run) {
  return `beam:${run[0]}:${run[1]}`;
}

export function beamFootprint(run, joint) {
  const corners = fenceCorners(run, BEAM_HALF);
  if (joint) {
    const { end, x, z, nx, nz } = joint;
    corners[end] = [x + nx * BEAM_HALF, z + nz * BEAM_HALF];
    corners[3 - end] = [x - nx * BEAM_HALF, z - nz * BEAM_HALF];
  }
  return corners;
}

function planterCorners([x, z], half) {
  return [[x - half, z - half], [x - half, z + half], [x + half, z + half], [x + half, z - half]];
}

// Open-front corrugated shelter at the end of the twin tracks in photo 3374.
// Only the steel posts obstruct a vehicle. The rear fence is surveyed separately.
const isCarport = f => f?.kind === 'yard-carport' && isPlanPoint(f.c);
function carportLegs([x,z]) {
  return [-2.4, 0, 2.4].flatMap(u => [[x+u,z-1.81], [x+u,z+1.81]]);
}
function carport(W, f, ground, M, paint, box) {
  const [x,z] = f.c, y = ground(x,z) + 2.61;
  const steel = paint('#797a71'), rim = paint('#cbcabc'), tin = paint('#9f9f93');
  const block = (a,b,c,w,h,d,col) => box(W,a,b,c,w,h,d,0,col,M.METAL);
  for (const [a,b] of carportLegs(f.c)) {
    const foot = ground(a,b)-.06;
    block(a,foot,b,.106,y-foot,.106,steel);
    block(a,foot,b,.18,.23,.18,rim);
  }
  for (const side of [-1,1]) {
    const eave = z + 2.01*side, end = x + 2.63*side;
    block(x,y-.12,z+1.81*side,5.24,.19,.12,rim);
    block(x+2.4*side,y-.14,z,.115,.17,3.75,steel);
    const panel = [[x-2.63,y+.54,z],[x+2.63,y+.54,z],[x+2.63,y+.03,eave],[x-2.63,y+.03,eave]];
    if (side > 0) panel.reverse();
    W.face(panel,tin,M.METAL);
    W.face(panel.map(([a,b,c])=>[a,b-.034,c]).reverse(),steel,M.METAL);
    const gable = [[end,y-.15,z-2],[end,y+.035,z-2],[end,y+.54,z],[end,y+.035,z+2],[end,y-.15,z+2]];
    if (side > 0) gable.reverse();
    W.face(gable,rim,M.METAL);
    W.face(gable.slice().reverse(),steel,M.METAL);
    for (let i=-8; i<=8; i++) {
      const off=i*.21, a=end+.009*side, b=y-.131, h=y+.504-Math.abs(off)*.25;
      const seam = [[a,b,z+off],[a,h,z+off],[a,h,z+off+.024],[a,b,z+off+.024]];
      W.face(side > 0 ? seam : seam.reverse(),tin,M.METAL);
    }
  }
  block(x,y+.5,z,5.36,.09,.16,steel);
}

export function surveyedYardSolids(building) {
  const dale = building.fit?.interiorProfile === 'dale-drive';
  const solids = [];
  // Ground-level parts of the Ann Street models, separate from the breakable wire.
  const fixed = building.industrialSite?.yardSolids;
  if (fixed) for (const part of fixed) solids.push({ ...part, id: building.id });
  for (const feature of building.fit?.features ?? []) {
    if (isCarport(feature)) for (const c of carportLegs(feature.c)) solids.push({id:building.id,poly:planterCorners(c,.087)});
    if (isTrailer(feature)) for (const poly of trailerOutlines(feature)) solids.push({id:building.id,poly});
    if (isStreetYard(feature) && feature.size[2] >= .35) solids.push({ id: building.id, poly: streetYardSolid(feature), ...streetYardTop(feature) });
    if (isPatioTable(feature)) solids.push({ id: building.id, poly: planterCorners(feature.c,.54) });
    if (isServiceItem(feature) && feature.kind !== 'yard-grate') {
      const [x,z] = feature.c;
      const [w,d] = feature.kind === 'yard-bin' ? (feature.variant === 'cart' ? [.33,.39] : [.96,.59])
        : feature.kind === 'yard-ac' ? [acPadHalf,acPadHalf] : [.08,.08];
      // `top`: metres above the ground as drawn below, for climbing (avatar.js). What has none is never climbed.
      const top = feature.kind === 'yard-ac' ? .95 : feature.kind !== 'yard-bin' ? undefined : feature.variant === 'cart' ? 1.08 : 1.36;
      solids.push({ id: building.id, poly: fenceCorners([[x,z-d],[x,z+d]], w), ...(top && { top, stand: feature.variant !== 'cart' }) });
    }
    if (isPlayset(feature)) {
      const [x,z] = feature.c;
      if (feature.variant === 'trampoline') {
        const poly=Array.from({length:16},(_,i)=>[x+feature.radius*Math.cos(i*Math.PI/8),z+feature.radius*Math.sin(i*Math.PI/8)]);
        solids.push({ id:building.id, poly });
        continue;
      }
      if (feature.variant === 'slide' || feature.variant === 'ride-on') {
        const [start,end,half] = feature.variant === 'slide' ? [-.21,1.14,.24] : [-.48,.51,.31];
        solids.push({id:building.id,poly:fenceCorners([[x,z+start],[x,z+end]],half),top:feature.variant==='slide'?.9:.54,stand:false});
        continue;
      }
      solids.push({ id: building.id, poly: fenceCorners([[x,z-.63],[x,z+.63]],.66) },
        { id: building.id, poly: fenceCorners([[x,z+.63],[x,z+2.74]],.31) },
        { id: building.id, poly: fenceCorners([[x+3.54,z-.97],[x+3.54,z+.97]],.054) });
    }
    if (feature?.kind === 'site-stairs' && feature.roofLanding && isPlanPoint(feature.foot) &&
        isPlanPoint(feature.landing) && Math.hypot(feature.foot[0]-feature.landing[0],feature.foot[1]-feature.landing[1]) >= .75) {
      const width = Number.isFinite(feature.width) ? Math.max(.75,Math.min(2.5,feature.width)) : 1.15;
      solids.push({ id:building.id, poly:fenceCorners([feature.foot,feature.landing], width/2) });
    }
    for (const run of fenceStretches(feature ?? {})) {
      // A wall hit with the host id would damage the house when no breakable panel takes the blow.
      if (feature.finish === 'beam') solids.push({ id: beamCollisionId(run), poly: beamFootprint(run, feature.joint), top: feature.height, material: 'metal', fixedBeam: true });
      else solids.push({ id: building.id, poly: fenceCorners(run, 0.075), top: feature.height });
    }
    if (isPoolLounger(feature)) solids.push({ id: building.id, poly: fenceCorners(loungerSpan(feature), 0.33) });
    if (dale && feature?.kind === 'topiary-planter') {
      solids.push({ id: building.id, poly: planterCorners(feature.c, feature.width / 2) });
    }
  }
  return solids;
}

export function planSurveyedYards(buildings, add) {
  for (const building of buildings ?? []) {
    const dale = building.fit?.interiorProfile === 'dale-drive';
    for (const feature of building.fit?.features ?? []) {
      if (feature?.kind === 'board-fence') {
        const runs = fenceStretches(feature);
        if (!runs.length) console.warn(`building ${building.id}: unusable fence path`, JSON.stringify(feature.path));
        let panel = 0; // counted along the whole fence; each run opens with the post it shares with the one before
        for (const [[x, z], [u, v]] of runs) {
          const count = Math.ceil(Math.hypot(u - x, v - z) / 2.45);
          const point = i => [x + (u - x) * i / count, z + (v - z) * i / count];
          for (let i = 0; i < count; i++) {
            const [mx, mz] = point(i + 0.5);
            const bay = { ...feature, path: [point(i), point(i + 1)], panel: panel++ };
            if (feature.finish === 'beam' && i === count - 1) bay.last = true;
            add({ type: 'surveyed-yard', x: mx, z: mz, feature: bay });
          }
        }
      } else if (isPlayset(feature) && feature.variant === 'trampoline') {
        add({type:'fairview-yard-fixture',kind:'trampoline',x:feature.c[0],z:feature.c[1],radius:feature.radius});
      } else if (isCarport(feature) || isTrailer(feature) || isServiceItem(feature) || isPlayset(feature) || isPoolLounger(feature) || isYardShrub(feature) || isDeckChair(feature) || isPatioTable(feature) || isStreetYard(feature) ||
          (dale && isPlanPoint(feature?.c) && ((feature.kind === 'gazebo' && feature.swing === true) || feature.kind === 'topiary-planter'))) {
        add({ type: 'surveyed-yard', x: feature.c[0], z: feature.c[1], feature });
      }
    }
  }
}

// Alexander 0569. Stretch the two directions of wire between surveyed
// terminals. Panels are clipped to their posts so angled runs can meet
// on a slope without drawing a solid panel (or a solid shadow).
function wireFence(W,f,ground,material,colour,box) {
  const [[x,z],[a,b]]=f.path;
  const start = f.fixedEnds ? W.pos?.length : undefined;
  const length=Math.hypot(a-x,b-z);
  const y0=ground(x,z), y1=ground(a,b);
  const point=(u,h)=>[x+(a-x)*u/length, y0+(y1-y0)*u/length+h,z+(b-z)*u/length];
  const h=f.height-.047;
  // Ann Street has its own concrete terminals. Each intermediate post goes
  // with just one breakable panel, so it is never drawn twice at a seam.
  const posts = f.fixedEnds ? (f.panel > 0 ? [0] : []) : [0, length];
  for(const end of posts){
    const [px,py,pz]=point(end,-.033);
    box(W,px,py,pz,.051,h+.136,.051,0,colour,material);
  }
  W.face([point(0,h),point(length,h),point(length,h+.041),point(0,h+.041)],colour,material);
  const run=h-.059, gaps=Math.ceil(length/.148), step=length/gaps;
  const mesh=scale(colour,.54);
  for(const dir of [1,-1]){
    for(let i=1-Math.ceil(run/step);i<gaps;i++){
      const u=i*step;
      const lo=Math.max(0,u), hi=Math.min(length,u+run);
      const y=at=>dir>0 ? .059+at-u : h-at+u;
      W.face([point(lo,y(lo)-.004),point(hi,y(hi)-.004),point(hi,y(hi)+.004),point(lo,y(lo)+.004)],mesh,material);
    }
  }
  // FixtureView hides by rounded position. Use the tile's Float32 coordinates
  // for the separate panel too, including wire vertices near a rounding boundary.
  if (start != null) for (let i = start; i < W.pos.length; i++) W.pos[i] = Math.fround(W.pos[i]);
}

// One bay of a fence: a point a distance along it, a height above the ground and a little to one side.
function bay([[x0, z0], [x1, z1]], ground) {
  const length = Math.hypot(x1 - x0, z1 - z0), u = (x1 - x0) / length, v = (z1 - z0) / length;
  return { length, p: (at, y, out) => { const x = x0 + at * u - out * v, z = z0 + at * v + out * u; return [x, ground(x, z) + y, z]; } };
}

/** Posts with two or three open rails (`rails`), as round paddocks and along drives. */
function railFence(W, f, ground, material, colour, box) {
  const { length, p } = bay(f.path, ground), n = f.height > .9 ? 3 : 2;
  for (const at of [0, length]) { const [x, y, z] = p(at, -.1, 0); box(W, x, y, z, .11, f.height + .12, .11, 0, scale(colour, .92), material); }
  for (let i = 1; i <= n; i++) {
    const top = f.height * i / n - .04, uv = [[0, 0], [length, 0], [length, .13], [0, .13]];
    for (const side of [-1, 1]) {
      const q = [p(0, top - .13, side * .025), p(length, top - .13, side * .025), p(length, top, side * .025), p(0, top, side * .025)];
      W.face(side > 0 ? q : q.reverse(), scale(colour, 1 - .04 * (i % 2)), material, uv);
    }
  }
}

/** One roadside bay. The right normal points towards the posts, away from traffic. */
function guardRail(W, f, ground, material, colour, box) {
  const [[x, z], [u, v]] = f.path;
  const { length, p } = bay(f.path, ground);
  const nx = (z - v) / length, nz = (u - x) / length;
  const back = BEAM_INSET - STEEL_BANDS[1][1];
  const startJoint = !f.panel && f.joint?.end === 0 ? f.joint : null;
  const endJoint = f.last && f.joint?.end === 1 ? f.joint : null;
  // A continuous folded face with a flat back. Close the underside and both
  // exposed ends, leaving no internal caps where neighbouring bays meet.
  const section = ({ x: a, z: b, nx: rx, nz: rz }) => {
    const y = ground(a, b);
    const at = (w, h) => [a + rx * w, y + h, b + rz * w];
    const rim = [];
    for (const [inset, , low, high] of STEEL_BANDS) {
      rim.push(at(BEAM_INSET - inset, low), at(BEAM_INSET - inset, high));
    }
    rim.push(at(back, STEEL_BANDS[2][3]), at(back, STEEL_BANDS[0][2]));
    return rim;
  };
  const a = section(startJoint ?? { x, z, nx, nz }), b = section(endJoint ?? { x: u, z: v, nx, nz });
  // GeoBuffer triangulates a fan. Split the concave end into convex quads
  // using the same eight rim vertices as the sides.
  if (!f.panel || f.last) for (const indices of [[0, 1, 2, 7], [7, 2, 3, 6], [3, 4, 5, 6]]) {
    if (!f.panel) W.face(indices.map(i => a[i]).reverse(), colour, material);
    if (f.last) W.face(indices.map(i => b[i]), colour, material);
  }
  const u0 = (f.panel ?? 0) * length, u1 = u0 + length;
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length;
    const span = Math.hypot(a[i][0] - a[j][0], a[i][1] - a[j][1], a[i][2] - a[j][2]);
    W.face([a[i], a[j], b[j], b[i]], colour, material, [[u0, 0], [u0, span], [u1, span], [u1, 0]]);
  }
  // Each bay owns its first post. Inset the two terminal posts to stay within
  // the surveyed extent. Sink every foot below all four corners on a crossfall.
  const post = (s, top) => {
    const front = back - .005; // bury the joint so the two faces do not coincide
    const [px, y, pz] = p(s, 0, (front + BEAM_HALF) / 2);
    const foot = Math.min(y, p(s - .06, 0, front)[1], p(s + .06, 0, front)[1],
      p(s - .06, 0, BEAM_HALF)[1], p(s + .06, 0, BEAM_HALF)[1]) - .05;
    box(W, px, foot, pz, BEAM_HALF - front, top - foot, .12, Math.atan2(nz, nx), colour, material);
  };
  if (!startJoint) post(f.panel ? 0 : .07, ground(x, z) + .7);
  if (f.last && !endJoint) post(length - .07, ground(u, v) + .7);
}

/** Thin upright bars between two rails. */
function ironFence(W, f, ground, material, colour, box) {
  const { length, p } = bay(f.path, ground), n = Math.ceil(length / .15), h = f.height;
  for (const at of [0, length]) { const [x, y, z] = p(at, -.1, 0); box(W, x, y, z, .05, h + .14, .05, 0, colour, material); }
  for (const [low, high] of [[.1, .13], [h - .14, h - .11]]) W.face([p(0, low, 0), p(length, low, 0), p(length, high, 0), p(0, high, 0)], colour, material);
  for (let i = 1; i < n; i++) { const at = i * length / n; W.face([p(at - .009, .05, 0), p(at + .009, .05, 0), p(at + .009, h, 0), p(at - .009, h, 0)], colour, material); }
}

function boardFence(W, f, ground, material, shade, box) {
  const [[x0, z0], [x1, z1]] = f.path;
  const length = Math.hypot(x1 - x0, z1 - z0);
  const count = Math.ceil(length / 0.17);
  const step = length / count;
  const u = (x1 - x0) / length, v = (z1 - z0) / length;
  function p(at, y, out) {
    const x = x0 + at * u - out * v, z = z0 + at * v + out * u;
    return [x, ground(x, z) + y, z];
  }
  const capped = f.finish === 'panel';
  const gap = f.finish === 'picket' ? .033 : .004;
  for (let i = 0; i < count; i++) {
    const a = i * step + gap, b = (i + 1) * step - gap;
    const shadeStep = (i + (f.panel ?? 0) * 7) * 13 % 17;
    if (capped) {
      const h = f.height - 0.044;
      W.face([p(a, 0.045, 0), p(b, 0.045, 0), p(b, h, 0), p(a, h, 0)],
        scale(shade, 0.89 + shadeStep * 0.00625), material, [[0, 0], [step, 0], [step, h], [0, h]]);
    } else {
      const h = f.height + (i % 5 - 2) * 0.009;
      const board = [p(a, 0.04, 0), p(b, 0.04, 0), p(b, h - 0.03, 0),
        p(b - 0.024, h, 0), p(a + 0.024, h, 0), p(a, h - 0.03, 0)];
      const uv = [[0, 0], [step, 0], [step, h - 0.03], [step - 0.024, h], [0.024, h], [0, h - 0.03]];
      W.face(board, scale(shade, 0.78 + shadeStep * 0.025), material, uv);
    }
  }
  const [x, y, z] = p(0, -0.08, 0.063);
  box(W, x, y, z, 0.116, f.height + 0.045, 0.116, 0, scale(shade, capped ? 0.91 : 0.71), material);
  if (capped) {
    const yTop = f.height + 0.023;
    const yBottom = f.height - 0.075;
    const uv = [[0, 0], [length, 0], [length, 0.08], [0, 0.08]];
    W.face([p(0, yTop, -0.044), p(length, yTop, -0.044), p(length, yTop, 0.044), p(0, yTop, 0.044)].reverse(),
      shade, material, [...uv].reverse());
    for (const side of [-1, 1]) {
      const out = side * 0.044;
      const fascia = [p(0, yBottom, out), p(length, yBottom, out), p(length, yTop, out), p(0, yTop, out)];
      W.face(side > 0 ? fascia : fascia.reverse(), scale(shade, 0.96), material, uv);
    }
    return;
  }
  for (const h of [Math.min(.47, f.height*.29), Math.min(1.37, f.height*.84)]) {
    const rail = [p(0, h - 0.045, 0.065), p(length, h - 0.045, 0.065),
      p(length, h + 0.045, 0.065), p(0, h + 0.045, 0.065)];
    W.face(rail, scale(shade, 0.83), material, [[0, 0], [length, 0], [length, 0.09], [0, 0.09]]);
  }
}

function porchSwing(W, f, ground, mat, wood, metal) {
  const [cx, cz] = f.c;
  // Seat faces the apron. The back stays near the far half of the open pavilion.
  const deck = ground(cx, cz) + 0.16;
  const eave = deck + f.eave;
  const dx = -0.92, dz = 0.39;
  const p = (across, height, forward) =>
    [cx + across * dz + forward * dx, height, cz - across * dx + forward * dz];
  const plank = (a, b, c, d, shade = wood) => {
    const pts = [a, b, c, d];
    W.face(pts, shade, mat.WOOD, [[0, 0], [1.36, 0], [1.36, 0.09], [0, 0.09]]);
  };
  const y = deck + 0.47;
  for (let j = 0; j < 5; j++) {
    const back = -0.94 + j * 0.086;
    plank(p(-0.69, y, back), p(0.69, y, back), p(0.69, y, back + 0.075), p(-0.69, y, back + 0.075));
    const low = y + 0.055 + j * 0.074, high = low + 0.063;
    plank(p(-0.69, low, -0.95 - j * 0.018), p(0.69, low, -0.95 - j * 0.018),
      p(0.69, high, -0.963 - j * 0.018), p(-0.69, high, -0.963 - j * 0.018), scale(wood, 1.12));
  }
  for (const s of [-1, 1]) {
    const end = s * 0.65;
    plank(p(end, y - 0.055, -0.98), p(end, y - 0.055, -0.53),
      p(end, y, -0.53), p(end, y, -0.98), scale(wood, 0.80));
    plank(p(end - 0.037, y + 0.19, -0.96), p(end + 0.037, y + 0.19, -0.96),
      p(end + 0.037, y + 0.19, -0.50), p(end - 0.037, y + 0.19, -0.50));
    for (const forward of [-0.94, -0.54]) {
      const a = p(end, y + 0.01, forward), b = p(end, eave + 0.01, -0.72);
      const chain = [a, [a[0] + 0.016, a[1], a[2]], [b[0] + 0.016, b[1], b[2]], b];
      W.face(chain, metal, mat.PLAIN);
    }
  }
  plank(p(-0.82, eave + 0.005, -0.82), p(0.82, eave + 0.005, -0.82),
    p(0.82, eave + 0.005, -0.64), p(-0.82, eave + 0.005, -0.64), scale(wood, 0.86));
}

function topiaryPlanter(W, f, ground, mat, paint, foliage, box) {
  const [x, z] = f.c;
  const y = ground(x, z) + 0.043;
  const rimY = y + f.potHeight;
  const half = f.width / 2;
  const ringAt = (r, level) => planterCorners(f.c, r).map(([u, v]) => [u, level, v]);
  const foot = ringAt(half * 0.73, y);
  const rim = ringAt(half, rimY);
  const lining = ringAt(half - 0.023, rimY - 0.008);
  const soil = ringAt(half - 0.058, rimY - 0.072);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    W.face([foot[i], foot[j], rim[j], rim[i]], scale(paint, 0.90 + i * 0.038), mat.PLAIN);
    W.face([rim[i], rim[j], lining[j], lining[i]], scale(paint, 1.18), mat.PLAIN);
    W.face([lining[i], lining[j], soil[j], soil[i]], scale(paint, 0.70), mat.PLAIN);
  }
  W.face(soil, scale(paint, 0.56), mat.PLAIN);
  box(W, x, rimY - 0.072, z, 0.049, 0.56, 0.052, 0, scale(paint, 0.87), mat.WOOD);
  const slices = 32, sides = 12;
  const rings = Array.from({ length: slices + 1 }, (_, i) => {
    const t = i / slices;
    const level = rimY - 0.02 + t * (f.height - f.potHeight);
    const curl = (t * 3.65 + (f.phase ?? 0)) * Math.PI * 2;
    const taper = (1 - t * 0.57) * Math.min(1, (1 - t) * 10 + 0.045);
    const sway = half * taper * 0.10;
    return Array.from({ length: sides }, (_, j) => {
      const angle = j * Math.PI * 2 / sides;
      const radius = half * taper * (0.79 + Math.cos(angle - curl) * 0.245 + Math.sin(7 * angle + 29 * t) * 0.059);
      return [x + sway * Math.cos(curl) + radius * Math.cos(angle), level, z + sway * Math.sin(curl) + radius * Math.sin(angle)];
    });
  });
  const normals = [], indices = [];
  for (let row = 0; row <= slices; row++) {
    for (let side = 0; side < sides; side++) {
      const next = (side + 1) % sides;
      const prev = (side + sides - 1) % sides;
      const before = rings[Math.max(0, row - 1)][side];
      const after = rings[Math.min(slices, row + 1)][side];
      const [ax, ay, az] = after.map((value, axis) => value - before[axis]);
      const [bx, by, bz] = rings[row][next].map((value, axis) => value - rings[row][prev][axis]);
      const normal = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      const length = Math.hypot(...normal);
      normals.push(normal.map(value => value / length));
      if (row < slices) {
        const a = row * sides + side, b = row * sides + next;
        indices.push(a, a + sides, b + sides, a, b + sides, b);
      }
    }
  }
  W.smoothSurface(rings.flat(), normals, indices, scale(foliage, 1.06), mat.LEAF);
  W.face([...rings.at(-1)].reverse(), foliage, mat.LEAF);
}

export function patioChair(W, project, width, height, covering, frame, material) {
  const edge = width / 2 - 0.025;
  const seat = Math.min(0.46, height * 0.5);
  const back = -0.37, nose = 0.27;
  const tube = (x, [y0, z0], [y1, z1], thickness) => {
    const half = thickness / 2;
    const length = Math.hypot(y1 - y0, z1 - z0);
    const rise = (z1 - z0) * half / length, reach = (y0 - y1) * half / length;
    const ring = (y, z) => [project(x - half, y - rise, z - reach), project(x + half, y - rise, z - reach),
      project(x + half, y + rise, z + reach), project(x - half, y + rise, z + reach)];
    const a = ring(y0, z0), b = ring(y1, z1);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      W.face([a[i], a[j], b[j], b[i]], frame, material);
    }
  };
  for (const x of [-edge, edge]) {
    tube(x, [0.015, back + 0.012], [seat, -0.225], 0.040);
    tube(x, [0.015, nose + 0.018], [seat + 0.015, nose], 0.040);
    tube(x, [seat, -0.24], [seat + 0.016, nose], 0.033);
    tube(x, [seat, -0.24], [height, back], 0.037);
    tube(x, [seat + 0.022, 0.14], [seat + 0.208, 0.15], 0.029);
    tube(x, [seat + 0.208, 0.21], [seat + 0.220, -0.275], 0.048);
  }
  const panel = (y0, z0, y1, z1, shade) => {
    const w = edge - 0.026;
    const points = [project(-w, y0, z0), project(-w, y1, z1), project(w, y1, z1), project(w, y0, z0)];
    W.face(points, shade, material);
    W.face([...points].reverse(), scale(shade, 0.84), material);
  };
  panel(seat + 0.02, nose - 0.031, seat + 0.005, -0.24, covering);
  for (let i = 0; i < 7; i++) {
    const a = i / 7, b = (i + 1) / 7;
    const base = seat + 0.036, top = height - 0.035;
    panel(base + (top - base) * a, -0.229 + (back + 0.249) * a,
      base + (top - base) * b, -0.229 + (back + 0.249) * b, scale(covering, i % 2 ? 1.04 : 0.97));
  }
}

// Smooth normals give clipped foliage round shoulders with only three rings.
/** A bush two metres wide or more, as it grows: narrow at the ground, lumpy, dark inside and below, lit on its shoulders. */
function largeShrub(W, f, ground, material, shade) {
  const [cx, cz] = f.c, floor = ground(cx, cz), radius = f.width / 2;
  const sides = Math.max(9, Math.ceil(Math.PI * f.width / 0.95)), rows = Math.max(5, Math.ceil(f.height / 0.6));
  const first = W.pos.length / 3, at = (row, side) => first + row * sides + side % sides;
  const size = (y) => (y < 0.45 ? 0.62 + 0.38 * Math.sin(Math.max(0, y) / 0.45 * Math.PI / 2) : Math.sqrt(Math.max(0, 1 - ((y - 0.45) / 0.52) ** 2)));
  for (let row = 0; row < rows; row++) {
    const t = row / (rows - 1), y = row ? 0.95 * t * (1.35 - 0.35 * t) : -0.018, slope = (size(y - 0.04) - size(y + 0.04)) * radius / (0.08 * f.height);
    for (let side = 0; side < sides; side++) {
      const a = (side + (row % 2) / 2) / sides * Math.PI * 2;
      const lump = 0.55 * Math.sin(a * 3 + row * 1.9 + cx) + 0.45 * Math.sin(a * 5 - row * 2.6 + cz); // -1 in a hollow, 1 on a branch
      const r = radius * size(y) * (0.94 + 0.09 * lump), l = Math.hypot(1, slope), light = (0.42 + 0.72 * Math.sqrt(Math.max(0, y))) * (1 + 0.2 * lump);
      W.vertex([cx + Math.cos(a) * r, floor + (y + (row ? 0.035 * lump / rows * 4 : 0)) * f.height, cz + Math.sin(a) * r],
        Math.cos(a) / l, slope / l, Math.sin(a) / l, shade.map((c) => c * light), material);
      if (!row) continue;
      const [p, q, m, n] = [at(row - 1, side), at(row - 1, side + 1), at(row, side), at(row, side + 1)];
      if (row % 2) W.idx.push(p, m, q, q, m, n); else W.idx.push(p, m, n, p, n, q);
    }
  }
  W.vertex([cx, floor + f.height, cz], 0, 1, 0, shade.map((c) => c * 1.2), material);
  for (let side = 0; side < sides; side++) W.idx.push(at(rows - 1, side), first + rows * sides, at(rows - 1, side + 1));
}

function yardShrub(W, f, ground, material, shade) {
  if (!f.shape && f.width >= 2) return largeShrub(W, f, ground, material, shade);
  const [cx, cz] = f.c;
  const floor = ground(cx, cz);
  const radius = f.width / 2;
  const boxwood = f.shape === 'boxwood';
  const clipped = f.shape === 'clipped' || boxwood;
  const profile = f.shape === 'cone' ? [[-0.018, 0.75], [0.22, 1], [0.64, 0.54]] :
    boxwood ? [[-.015,.78],[.15,.96],[.8,1],[.96,.81]] :
    clipped ? [[-0.018, 0.76], [0.26, 1], [0.83, 0.89]] : [[-0.018, 0.61], [0.42, 1], [0.79, 0.74]];
  const sides = boxwood ? 12 : clipped ? 8 : 7;
  const positions = [], normals = [], indices = [];
  for (let row = 0; row < profile.length; row++) {
    const [y, size] = profile[row];
    const [lower, inner] = profile[Math.max(0, row - 1)];
    const [upper, outer] = profile[row + 1] ?? [1, 0];
    const slope = ((inner - outer) * radius) / ((upper - lower) * f.height);
    const length = Math.hypot(1, slope);
    for (let side = 0; side < sides; side++) {
      const angle = (side + 0.5) / sides * Math.PI * 2;
      const x = Math.cos(angle), z = Math.sin(angle);
      const ripple = 1 + 0.04 * Math.sin(angle * 3 + row * 1.8 + cx);
      const shape = (a) => clipped ? Math.sign(a) * Math.abs(a) ** (boxwood ? .52 : .7) : a;
      positions.push([cx + shape(x) * radius * size * ripple, floor + y * f.height,
        cz + shape(z) * radius * size * ripple]);
      normals.push([x / length, slope / length, z / length]);
      if (row > 0) {
        const next = row * sides + (side + 1) % sides;
        const here = row * sides + side;
        indices.push(here - sides, here, next, here - sides, next, next - sides);
      }
    }
  }
  const peak = positions.length;
  positions.push([cx, floor + f.height, cz]);
  normals.push([0, 1, 0]);
  for (let side = 0; side < sides; side++) indices.push(peak - sides + side, peak, peak - sides + (side + 1) % sides);
  W.smoothSurface(positions, normals, indices, shade, material);
}

function buildPoolLounger(W, f, ground, mat, lin, box) {
  const [cx, cz] = f.c;
  const sn = Math.sin(f.heading), cs = Math.cos(f.heading);
  const base = Math.max(f.level, ground(cx, cz) + 0.09);
  const paint = lin('#e4e1d7');
  const cover = lin(f.colour ?? '#7caaa9');
  const p = (across, y, along) => [cx + across * cs + along * sn, base + y, cz + across * sn - along * cs];
  const legs = [-0.52, 0.62];
  for (const along of legs) {
    const [x, y, z] = p(0, 0.02, along);
    box(W, x, y, z, 0.62, 0.27, 0.051, f.heading, paint, mat.PLAIN);
  }
  for (const across of [-0.32, 0.32]) {
    const [x, y, z] = p(across, 0.27, 0.22);
    box(W, x, y, z, 0.045, 0.048, 1.44, f.heading, paint, mat.PLAIN);
    const rocker = [p(across - 0.024, 0.32, -0.40), p(across + 0.024, 0.32, -0.40),
      p(across + 0.024, 0.71, -0.91), p(across - 0.024, 0.71, -0.91)];
    W.face(rocker, paint, mat.PLAIN);
  }
  const sling = (a, b, ya, yb) => W.face(
    [p(-0.30, ya, a), p(0.30, ya, a), p(0.30, yb, b), p(-0.30, yb, b)],
    cover, mat.PLAIN);
  sling(-0.40, 0.90, 0.31, 0.33);
  sling(-0.91, -0.40, 0.701, 0.31);
}

// Edgerton, 3115. The steps face the house and the runout faces the walk.
// Support both ends at their own grade so the lip meets the sloping lawn.
function smallSlide(W, [x,z], ground, mat, lin, box) {
  const y=ground(x,z), lip=ground(x,z+1.14)-y+.065;
  const plastic=lin('#bb4d42'), edge=lin('#f0dab0'), blue=lin('#438195');
  for (const s of [-1,1]) {
    const foot=ground(x+s*.21,z-.09)-.025;
    box(W,x+s*.21,foot,z-.09,.082,y+.87-foot,.12,0,edge,mat.PLAIN);
    box(W,x+s*.21,y+.79,z-.018,.083,.103,.23,0,blue,mat.PLAIN);
  }
  for (const h of [.14,.34,.54]) box(W,x,y+h,z-.12,.42,.058,.19,0,blue,mat.PLAIN);
  const track=[[-.05,.61],[.17,.58],[.86,lip+.055],[1.14,lip]];
  for (let i=1;i<track.length;i++) {
    const point=(j,u,h=0)=>[x+u,y+track[j][1]+h,z+track[j][0]];
    W.face([point(i-1,-.2),point(i,-.2),point(i,.2),point(i-1,.2)],plastic,mat.PLAIN);
    for (const u of [-.2,.2]) {
      W.face([point(i-1,u,-.035),point(i,u,-.035),point(i,u,.07),point(i-1,u,.07)],edge,mat.PLAIN);
    }
  }
}

// Child-size ride-on with a recessed seat and four treaded wheels.
function rideOn(W, [x,z], ground, mat, lin, box) {
  const y=ground(x,z), ivory=lin('#e6e5d9'), dark=lin('#2e3336'), hub=lin('#858984');
  const part=(u,h,v,w,b,d,c)=>box(W,x+u,y+h,z+v,w,b,d,0,c,mat.PLAIN);
  part(0,.11,0,.51,.14,.96,ivory);
  part(0,.25,.31,.51,.1,.34,ivory);
  part(0,.25,-.085,.38,.054,.39,dark);
  part(0,.29,-.25,.37,.185,.081,dark);
  part(0,.35,.18,.45,.142,.041,lin('#41525c'));
  part(0,.15,.493,.28,.09,.035,dark);
  for (const s of [-1,1]) {
    part(s*.238,.24,-.125,.042,.089,.56,ivory);
    part(s*.195,.206,.488,.076,.048,.021,lin('#f2d397'));
    for (const v of [-.31,.31]) {
      const ring=(u,r)=>Array.from({length:10},(_,i)=>{
        const a=s*i*Math.PI/5;
        return [x+s*u,y+.122+r*Math.cos(a),z+v+r*Math.sin(a)];
      });
      const inner=ring(.21,.13), outer=ring(.31,.13);
      for (let i=0;i<10;i++) {
        const j=(i+1)%10;
        W.face([inner[i],inner[j],outer[j],outer[i]],dark,mat.PLAIN);
      }
      W.face(outer,dark,mat.PLAIN);
      W.face(ring(.313,.064),hub,mat.PLAIN);
    }
  }
}

// Second Street, view 2996. The yard slopes away from the street.
// Level the timber deck and swing beam, then land each support at grade.
function playset(W, [x,z], ground, mat, lin, box) {
  const timber = lin('#976540'), post = lin('#916e49'), roof = lin('#73513e');
  const chain = lin('#9c9e99'), belt = lin('#2d544b'), slide = lin('#62877d');
  const deck = ground(x,z) + 1.18;
  const block = (u, h, v, w, height, d, paint, surface = mat.WOOD) =>
    box(W, x+u, deck+h, z+v, w, height, d, 0, paint, surface);
  const pt = (u, h, v) => [x+u, deck+h, z+v];
  for (const u of [-.61,.61]) for (const v of [-.58,.58]) {
    const foot = ground(x+u, z+v) - .08;
    block(u, foot-deck, v, .091, deck+1.21-foot, .091, post);
  }
  block(0,-.13,0,1.35,.13,1.28,timber);
  for (const s of [-1,1]) {
    block(.61*s,.71,0,.084,.092,1.23,timber);
    for (let i=-2; i<=2; i++) block(.61*s,0,i*.179,.058,.74,.066,post);
    // Two overlapping roof slopes and barge boards.
    const eave = u => pt(u,1.09,.83*s), ridge = u => pt(u,1.64,0);
    W.face([ridge(-.8*s),eave(-.8*s),eave(.8*s),ridge(.8*s)], roof, mat.WOOD);
    for (const end of [-.8,.8]) W.face([ridge(end),eave(end),pt(end,1.003,.83*s),pt(end,1.552,0)],timber,mat.WOOD);
  }
  for (let i=1;i<=4;i++) block(0, -.24*i, -.59, .74, .052, .095, timber);
  for (const u of [-.36,.36]) block(u,-1.17,-.59,.058,1.19,.077,post);

  // The two fabric seats hang clear of the inclined frame.
  block(2.08,.92,0,3.22,.13,.12,timber);
  for (const u of [1.47,2.67]) {
    const seat = ground(x+u,z) - deck + .46;
    for (const dx of [-.225,.225]) block(u+dx,seat,0,.018,.92-seat,.018,chain,mat.METAL);
    block(u,seat,0,.49,.044,.218,belt,mat.PLAIN);
  }
  for (const v of [-.97,.97]) {
    const foot = ground(x+3.54,z+v)-deck-.05;
    for (const d of [-.043,.043]) {
      W.face([pt(3.54+d,foot,v-.052),pt(3.54+d,foot,v+.052),pt(3.54+d,1,.052),pt(3.54+d,1,-.052)],post,mat.WOOD);
      W.face([pt(3.497,foot,v+d),pt(3.583,foot,v+d),pt(3.583,1,d),pt(3.497,1,d)],post,mat.WOOD);
    }
  }
  block(3.54,-.25,0,.069,.069,1.18,timber);
  const end = ground(x,z+2.74) - deck + .13;
  const track = [[.59,.01],[.93,-.084],[1.59,end*.56],[2.26,end+.054],[2.74,end]];
  for (let i=1;i<track.length;i++) {
    const rail = ([v,y],u,h) => pt(u, y+h, v);
    const a=track[i-1], b=track[i];
    W.face([rail(a,-.31,0),rail(b,-.31,0),rail(b,.31,0),rail(a,.31,0)],slide,mat.PLAIN);
    for (const u of [-.31,.31]) W.face([rail(a,u,0),rail(b,u,0),rail(b,u,.13),rail(a,u,.13)],belt,mat.PLAIN);
  }
}

// Ryan Street, 3056 and 3058. The slab sits above the raised concrete walk.
// Level it at the high corner so the louvered cabinet stays plumb on a slope.
function condenser(W, f, ground, mat, lin, box) {
  const [x,z] = f.c;
  const grades = planterCorners(f.c,acPadHalf).map(([u,v]) => ground(u,v));
  const base = Math.min(...grades) - .025, y = Math.max(...grades) + .24;
  const shell = lin(f.colour ?? '#a3a99c'), coil = lin('#373d3c'), wire = lin('#686d67');
  const size = 2 * acPadHalf;
  box(W,x,base,z,size,y-base,size,0,lin('#a39e94'),mat.CONCRETE);
  box(W,x,y,z,.89,.062,.89,0,coil,mat.PLAIN);
  box(W,x,y+.062,z,.94,.737,.94,0,shell,mat.METAL);
  box(W,x,y+.799,z,.968,.057,.968,0,scale(shell,1.12),mat.PLAIN);

  // Fold each bank of fins outward from the dark coil. The gaps between
  // the four banks expose the painted rails, even viewed from the kerb.
  for (const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]) {
    const p = (u,h,out) => [x+dx*out+dz*u, y+h, z+dz*out-dx*u];
    const panel = (l,r,a,b,near,far,col) =>
      W.face([p(l,a,near),p(r,a,far),p(r,b,far),p(l,b,near)],col,mat.PLAIN);
    for (let j=0; j<4; j++) {
      const u = -.426 + j*.218;
      panel(u,u+.198,.103,.773,.474,.474,coil);
      for (let k=0; k<4; k++) {
        const s = u + .009 + k*.048;
        panel(s,s+.025,.104,.772,.475,.486,wire);
      }
    }
    if (dx === 1) {
      panel(.205,.394,.666,.757,.49,.49,lin('#bcbeb0'));
      panel(.219,.381,.711,.746,.494,.494,lin('#375459'));
    }
  }

  // A recessed fan below a round guard with a rolled rim and cross wires.
  const polar = (a,r,h) => [x+Math.cos(a)*r, y+h, z-Math.sin(a)*r];
  const disc = (r,h,n,col) => W.face(Array.from({length:n},(_,i) =>
    polar(i*2*Math.PI/n,r,h)),col,mat.PLAIN);
  disc(.399,.859,20,wire);
  disc(.373,.863,20,lin('#252b2b'));
  for (let j=0; j<4; j++) {
    const a = j*Math.PI/2;
    W.face([polar(a,.043,.871),polar(a+.19,.341,.871),polar(a+.77,.336,.871),
      polar(a+1.04,.071,.871)],lin('#555952'),mat.PLAIN);
  }
  for (let j=-5; j<=5; j++) {
    const u = j*.067, reach = Math.sqrt(.379**2-u*u);
    const p = (a,b) => [x+a,y+.88,z+b];
    W.face([p(u-.005,-reach),p(u-.005,reach),p(u+.005,reach),p(u+.005,-reach)],wire,mat.PLAIN);
  }
  for (const v of [-.134,.134])
    W.face([[-.36,-.007],[-.36,.007],[.36,.007],[.36,-.007]].map(([u,d]) => [x+u,y+.884,z+v+d]),wire,mat.PLAIN);
  disc(.082,.889,10,shell);
}

// Third Street workshop yards. The cast iron intake follows the slab
// height. A narrow square mast and a box flood face into the fenced lot.
function serviceItem(W, f, ground, mat, lin, box) {
  if (f.kind === 'yard-ac') return condenser(W, f, ground, mat, lin, box);
  const [x,z] = f.c, y = ground(x,z);
  const steel = lin('#504b44'), dark = lin('#262523'), iron = lin('#645648');
  const block = (u, h, v, w, height, d, paint, surface = mat.PLAIN) =>
    box(W, x+u, y+h, z+v, w, height, d, 0, paint, surface);
  if (f.kind === 'yard-cross') {
    const timber=lin('#72563c');
    block(0,-.07,0,.178,4.51,.16,timber,mat.WOOD);
    block(0,3.06,-.107,1.72,.176,.128,scale(timber,.94),mat.WOOD);
    block(0,-.04,0,.31,.18,.29,lin('#948b77'),mat.CONCRETE);
    for (const h of [3.104,3.192]) block(0,h,-.181,.026,.026,.022,steel);
  } else if (f.kind === 'yard-grate') {
    const plate = (u, w, d, lift, colour) => {
      const p = (a,b) => [x+a, ground(x+a,z+b)+lift, z+b];
      W.face([p(u, -d),p(u, d),p(u+w, d),p(u+w, -d)], colour, mat.PLAIN);
    };
    plate(-.68,1.36,.37,.117,iron);
    plate(-.635,1.27,.32,.121,dark);
    for (let i=1;i<17;i++) plate(-.65+i*.079,.031,.32,.126,steel);
  } else if (f.kind === 'yard-floodlight') {
    block(0,-.1,0,.16,.38,.16,steel);
    block(0,.26,0,.081,4.94,.081,iron);
    block(0,5.08,.13,.36,.2,.44,dark);
    block(0,5.066,.18,.302,.018,.3,lin('#efe8d6'),mat.STREET_LAMP);
    block(0,1.24,0,.15,.26,.13,steel);
  } else if (f.variant === 'cart') {
    block(0,.117,0,.59,.87,.706,steel);
    block(0,.935,0,.654,.055,.747,iron);
    block(0,.99,0,.669,.07,.769,dark);
    block(0,1.027,.372,.71,.054,.074,iron);
    for (const side of [-1,1]) {
      block(.288*side,.026,.248,.079,.216,.216,dark);
      block(.226*side,.19,-.354,.037,.732,.037,iron);
    }
  } else {
    // Front-loader with fork pockets, a split lid and rolled edges.
    const brown = lin('#57443a');
    block(0,.19,0,1.81,1.06,1.12,brown);
    block(0,1.19,0,1.94,.09,1.21,iron);
    for (const s of [-1,1]) {
      block(.47*s,1.28,0,.92,.076,1.18,dark);
      block(.963*s,.81,0,.158,.18,1.17,iron);
      block(.963*s,.838,.588,.111,.111,.012,dark);
      for (const v of [-.42,.42]) block(.77*s,.078,v,.11,.139,.16,dark);
      for (const u of [.14,.38,.62,.81]) block(u*s,1.355,0,.045,.024,1.12,steel);
      block(.71*s,.22,.575,.048,.91,.05,iron);
    }
  }
}

// A vented canvas shade, pedestal and round steel table. Use the deck
// elevation for the whole set so the legs sit level on sloping lots.
function patioTable(W, f, mat, lin, box) {
  const [x,z] = f.c, y = f.elevation;
  const metal = lin('#4d4740'), canvas = lin(f.colour ?? '#b7554d');
  box(W,x,y,z,.48,.058,.48,0,metal,mat.METAL);
  box(W,x,y+.058,z,.09,.72,.09,0,metal,mat.METAL);
  box(W,x,y+.77,z,.043,1.71,.043,0,metal,mat.METAL);
  const radial = (i,r,h) => [x+Math.cos(i*Math.PI/4)*r,y+h,z-Math.sin(i*Math.PI/4)*r];
  for (let i=0;i<8;i++) {
    const a=radial(i,.6,.755), b=radial(i+1,.6,.755);
    W.face([[x,y+.755,z],a,b],scale(metal,1.43),mat.METAL);
    W.face([b,a,radial(i,.6,.696),radial(i+1,.6,.696)],metal,mat.METAL);
    const cloth=scale(canvas,1-.065*(i%2));
    const u=radial(i,1.36,1.94), v=radial(i+1,1.36,1.94);
    W.face([radial(i,.2,2.32),u,v,radial(i+1,.2,2.32)],cloth,mat.PLAIN);
    W.face([[x,y+2.47,z],radial(i,.29,2.35),radial(i+1,.29,2.35)],cloth,mat.PLAIN);
    W.face([v,u,radial(i,1.36,1.86),radial(i+1,1.36,1.86)],scale(cloth,.77),mat.PLAIN);
  }
}

export function buildSurveyedYardItem(W, f, ground, mat, lin, box) {
  if (isCarport(f)) carport(W,f,ground,mat,lin,box);
  else if (isTrailer(f)) buildTrailer(W,f,ground,mat,lin,box);
  else if (f.kind === 'board-fence' && f.finish === 'woven-wire') wireFence(W, f, ground, mat.PLAIN, lin(f.colour), box);
  else if (f.kind === 'board-fence' && f.finish === 'rail') railFence(W, f, ground, mat.WOOD, lin(f.colour), box);
  else if (f.kind === 'board-fence' && f.finish === 'beam') guardRail(W, f, ground, mat.METAL, lin(f.colour), box);
  else if (f.kind === 'board-fence' && f.finish === 'iron') ironFence(W, f, ground, mat.METAL, lin(f.colour), box);
  else if (isStreetYard(f)) buildStreetYard(W, f, ground, mat, lin, box);
  else if (f.kind === 'board-fence') boardFence(W, f, ground, mat.WOOD, lin(f.colour), box);
  else if (isServiceItem(f)) serviceItem(W, f, ground, mat, lin, box);
  else if (isPlayset(f)) {
    if (f.variant === 'slide') smallSlide(W, f.c, ground, mat, lin, box);
    else if (f.variant === 'ride-on') rideOn(W, f.c, ground, mat, lin, box);
    else if (!f.variant) playset(W, f.c, ground, mat, lin, box);
  }
  else if (f.kind === 'pool-lounger') buildPoolLounger(W, f, ground, mat, lin, box);
  else if (f.kind === 'topiary-planter') topiaryPlanter(W, f, ground, mat, lin('#343632'), lin('#294129'), box);
  else if (f.kind === 'yard-shrub') yardShrub(W, f, ground, mat.LEAF, lin(f.colour ?? '#36502c'));
  else if (isPatioTable(f)) patioTable(W, f, mat, lin, box);
  else if (f.kind === 'deck-chair') {
    const [cx, cz] = f.c;
    const right = Math.cos(f.heading), forward = Math.sin(f.heading);
    const project = (x, y, z) => [cx + x * right + z * forward, f.elevation + y, cz + x * forward - z * right];
    patioChair(W, project, f.width, f.height, lin(f.colour ?? '#a49379'), lin('#413e35'), mat.PLAIN);
  } else porchSwing(W, f, ground, mat, lin('#a68e65'), lin('#625748'));
}
