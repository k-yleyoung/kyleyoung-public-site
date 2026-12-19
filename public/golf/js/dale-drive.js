// 803 Dale Drive. Local April 2026 landscape 3219, looking NW from
// North Washington. Retain the surveyed footprint, roof breaks, rear
// elevations, motor court, entry coordinates and upstairs layout.
const source = 'dale-drive-frontage';
const cream = '#eadcb9', brick = '#89553e', shutters = '#302d29';
const walkX = 199.92;
const beds = [
  [[189.58,-468.9],[195.64,-468.9],[195.64,-467.69],[195.04,-467.26],[193.7,-467.12],[190.34,-467.27],[189.58,-467.72]],
  [[195.77,-464.98],[197.02,-464.98],[197.02,-462.36],[196.49,-462.1],[195.77,-462.4]],
  [[203.11,-464.98],[204.98,-464.98],[204.98,-462.39],[204.31,-462.08],[203.11,-462.32]],
  [[213.15,-467.18],[214.13,-467.18],[214.71,-466.65],[214.86,-465.33],[215.07,-464.34],
   [214.8,-463.06],[214.03,-462.42],[213.15,-462.26]],
];

function front(f) {
  if (f.kind === 'topiary-planter') return { ...f, height:f.potHeight+1.02, c: [walkX + (f.c[0] < walkX ? -1.26 : 1.26), f.c[1]] };
  if (f.kind === 'yard-shrub' && f.shape === 'clipped') {
    const east = f.c[0] > 205;
    return { ...f, shape:'boxwood', height:f.height + (east ? .09 : .04),
      colour: f.c[0] % 1 < .4 ? '#546733' : '#445a31' };
  }
  if (f.face !== 'front') return f;
  if (f.kind === 'porch') return {
    ...f, colour:cream, balusterColour:cream, postWidth:.24, postTrim:false, concreteColour:'#b8ae98',
    wallSpan:[[197.08,-465.02],[203.04,-465.02]], railing:true, stepAt:.477,
    treadWidth:1.92, roofRise:3.46, ridgeOffset:.41,
    gableInset:1.02, gableColour:'#67412d', daleTrim:true,
  };
  if (f.kind === 'dormer') return { ...f, colour:'#dfd4b8', windowShutters:shutters };
  if (f.kind === 'window' && f.shutters) return { ...f, shutters, projectingCasing:true,
    casingWidth:.058, casingColour:'#d7c9ab', frame:'#94846a' };
  if (f.kind === 'door' && f.sidelights) return { ...f, colour:'#302920', frame:'#534530',
    glazedPanel:{ ...f.glazedPanel, frame:'#524130', hardware:'#a28556' } };
  return f;
}

function house(b) {
  const features = b.fit.features.map(front);
  features.push({kind:'lantern',face:'front',u:.4027,y:1.71});
  // Distinct trimmed pairs with a break below the east sash rather than
  // one continuous hedge. The two narrow evergreens turn the corner.
  for (const [x,z,width,height] of [
    [194.98,-468.19,.91,.72], [196.35,-463.13,1.12,.85], [204.28,-463.12,1.18,.95],
    [207.16,-461.51,.9,.82], [209.34,-461.69,.97,.88], [211.31,-461.39,.78,.78],
  ]) features.push({kind:'yard-shrub',shape:'boxwood',c:[x,z],width,height,colour:'#495e2f'});
  return { ...b,
    style:{ ...b.style, wallColour:brick, trim:cream, roofColour:'#5c544b' },
    // Continue the east approach to the lip of the road mesh. The
    // coarse sidewalk mask previously hid the missing final metre.
    driveways:b.driveways.map(d => d.path[0][0] !== 214.2 ? d : { ...d,
      path:[[214.2,-429.42],...d.path], widths:[5.88,...d.widths] }),
    entryWalk:{...b.entryWalk, path:b.entryWalk.path.map(([,z]) => [walkX,z])},
    fit:{ ...b.fit, features, daleFront:true,
      gardenBeds:[...b.fit.gardenBeds,...beds.map(poly=>({poly,cover:'mulch'}))] },
  };
}

function serviceRun() {
  const out = [];
  const add = (item,views=[3219]) => {
    const prop = { ...item, id:'dale:'+item.type+':'+item.x+','+item.z, source, views };
    out.push(prop);
    return prop; // the breakable wire span must reference the actual previous pole
  };
  // Tie lights to the crossarm poles instead of doubling up steel posts.
  let prev = null;
  for (const [x,z] of [[225.87,-510.5],[226.06,-473.95],[225.83,-435.85]]) {
    prev = add({type:'pole',x,z,heading:Math.PI,prev});
    add({type:'light',x,z,heading:Math.PI/2,mount:'pole'});
  }
  // In 3219 the nearer two pole shafts project at x≈720 and x≈1400
  // in a 2380 px frame. Keep the guy anchors outside the driveway flare.
  prev = add({type:'pole',x:218.64,z:-432.16,heading:-1.77,prev,detail:'dale guy'});
  add({type:'dale-service',x:225.83,z:-435.85});
  add({type:'hydrant',x:180.51,z:-438.27,heading:2.96});
  prev = add({type:'pole',x:176.81,z:-437.95,heading:-1.35,prev},[918]);
  add({type:'pole',x:147.87,z:-445.71,heading:-1.28,prev},[918]);
  add({type:'light',x:147.87,z:-445.71,heading:Math.PI-.31,mount:'pole'},[918]);
  add({type:'park-drive-goal',x:142.74,z:-459.46},[918]);
  return out;
}

export function fitDaleDrive(course) {
  const b = course.buildings?.find(b=>b.id === 223);
  if (b?.fit?.interiorProfile !== 'dale-drive' || b.fit.daleFront ||
      b.poly?.[0]?.[0] !== 198.67 || b.poly[0][1] !== -481.67 || !b.entryWalk?.path ||
      !b.driveways?.length || !course.roads || !course.places) return;
  course.buildings = course.buildings.map(v=>v === b ? house(b) : v);
  course.roads = course.roads.map(r=>{
    // References 918–921 and 3219–3230 show grass to the rolled curbs.
    if (r.id === 18570023 && r.name === 'Dale Drive') return {...r,sidewalk:'none'};
    if (r.id === 550181770 && r.pts[0][1] === -425.3 && r.pts.at(-1)[1] === -563.8)
      return {...r,sidewalk:'none',lights:false};
    return r;
  });
  // The clinic's POI is south across the lots. Its nearest-road projection
  // put a free-standing sign in a Dale front yard more than 70 m away.
  course.places = course.places.map(p=>p.name === 'Forsight Eyecare' && p.pos?.[0] === 136.7
    && p.pos[1] === -359.5 ? {...p,monument:false} : p);
  course.surveyedStreetProps = [...(course.surveyedStreetProps ?? []), ...serviceRun()];
  // Remove the residual sidewalk in the ground material and traction
  // grid. The driveway meshes/traction polygons take precedence.
  course.mownLawns = [...(course.mownLawns ?? []),
    {bounds:[181.1,-466.85,232.36,-428.12],spacing:1.34},
    {bounds:[136.2,-466.52,183.3,-431.8],spacing:1.34},
    {bounds:[220.15,-507.9,231.93,-460],spacing:1.34}];
  course.frontageGrass = [...(course.frontageGrass ?? []),
    {sections:[[[182,-437],[182,-434.2]],[[198,-434.4],[198,-431.1]],
      [[212,-433],[212,-429.62]],[[231.7,-432.2],[231.7,-429.6]]]},
    {sections:[[[228.2,-432.15],[231.7,-432.15]],[[227.82,-507.8],[231.23,-507.8]]]}];
  // Two narrow LiDAR peaks along the road are pole tops. The broad pine and
  // its deciduous neighbor are separate crowns to the east of the drive.
  course.photoTreeExclusions = [...(course.photoTreeExclusions ?? []),
    [225.5,-466.5,10.75,2],[226.5,-435.5,15.25,2]];
  course.treeSpecies = [...(course.treeSpecies ?? []), [215.5,-454.5,'pine'],
    [191.5,-440.5,'silver-maple'],[196.5,-446.5,'bur-oak'],[220.5,-453.5,'silver-maple']];
}

// Small details seen on the two closest poles. Keep them in the normal
// street tile, so distance culling and the ground sampler match the run.
export function daleService(buf, it, ground, mat, lin, box) {
  const { x, z } = it;
  if (it.type === 'dale-service') {
    const cx = x-.47, cz = z+.24, y = ground(cx,cz);
    const ring = (angle, r, h) => [cx+Math.cos(angle)*r,y+h,cz+Math.sin(angle)*r];
    const casing = lin('#a1ad87'), band = lin('#717e60'), lid = lin('#bdc69c');
    for (const [low,high,a,b,colour] of [[-.08,.08,.166,.166,band],[.08,.76,.16,.137,casing],
      [.76,.8,.144,.144,band],[.8,.84,.147,.137,lid],[.84,.851,.137,0,lid]]) {
      for (let i=0;i<10;i++) {
        const u = i*Math.PI/5, v = (i+1)*Math.PI/5;
        const face = [ring(v,a,low),ring(u,a,low),ring(u,b,high)];
        if (b) face.push(ring(v,b,high));
        buf.face(face,colour,mat.PLAIN);
      }
    }
    return;
  }
  const from = ground(x,z)+8.92;
  for (const [dx,dz,offset] of [[2.55,-.5,-.07],[2.17,-.65,.07]]) {
    const foot = ground(x+dx,z+dz);
    const point = (t,w) => [x+t*dx, from+(foot-from)*t, z+offset+t*dz+w];
    for (const [a,b,r,colour] of [[0,.76,.011,'#58534a'],[.76,1,.027,dx < 2.5 ? '#807f74' : '#e7b72d']]) {
      buf.face([point(a,-r),point(b,-r),point(b,r),point(a,r)], lin(colour), mat.PLAIN);
    }
    box(buf,x+dx,foot-.08,z+dz+offset,.066,.2,.066,0,lin('#6b695b'),mat.METAL);
  }
}

// Vary the reflected light across the recessed masonry. The corners stay
// light. At the centre the rafters and ceiling cut off much of the sky.
// Work on the masonry colours only, preserving world-aligned mortar.
export function daleRecess(W, A, dir, length, base, top, colour, material, perim) {
  const east = W.fr.toWorld(...A)[0];
  const breaks = [203.36,202.44,197.67,196.74].map(x=>east-x).filter(t=>t>0 && t<length);
  const cuts = [0,...breaks,length];
  const at = t => [A[0]+dir[0]*t, A[1]+dir[1]*t];
  for (let i=1;i<cuts.length;i++) {
    const start = W.buf.col.length;
    W.wall(at(cuts[i-1]), at(cuts[i]), base, top, colour, material, perim+cuts[i-1], base);
    for (let j=start;j<W.buf.col.length;j+=3) {
      const {pos,col} = W.buf;
      const cover = Math.min(1,Math.max(0,(3.31-Math.abs(pos[j]-200.05))/.92));
      const light = 1-(pos[j+1] > base ? .72 : .39)*cover;
      for (let k=0;k<3;k++) col[j+k] *= light;
    }
  }
}

// Deep cream rake, short cornice returns, square post mouldings, capped
// rails and a recessed entry surround. All positions are along the same
// surveyed wall as the steps, so the clear gap follows the walk.
export function daleTrim(W, P, mat, lin, { s0, s1, depth, floor, top, ridge, peak, rails, trim }) {
  const reveal = lin('#997c54'), edge = lin('#f5e9c6'), bronze = lin('#534531');
  // The two-sided house material needs only the exposed face on the
  // narrow trim and spindles. Cap horizontal ledges and return projecting
  // parts to the wall or post, avoiding six hidden faces per spindle.
  const panel = (a,b,low,high,d,paint) => W.face([
    P(a,low,d),P(b,low,d),P(b,high,d),P(a,high,d),
  ],paint,mat.PLAIN);
  const ledge = (a,b,y,back,front,paint) => W.face([
    P(a,y,back),P(a,y,front),P(b,y,front),P(b,y,back),
  ],paint,mat.PLAIN);
  const casing = (a,b,low,high,back,front,paint) => {
    panel(a,b,low,high,front,paint);
    for (const end of [a,b]) {
      const face=[P(end,low,back),P(end,low,front),P(end,high,front),P(end,high,back)];
      W.face(end===a?face:face.reverse(),paint,mat.PLAIN);
    }
  };
  const fwd = depth + .2;
  for (const [s,side] of [[s0+.25,-1],[s1-.25,1]]) {
    const end = s+side*.45;
    const rake = (a,b,d,paint) => {
      const face = [P(end,top-a,fwd+d),P(ridge,peak-a,fwd+d),
        P(ridge,peak-b,fwd+d),P(end,top-b,fwd+d)];
      W.face(side<0?face:face.reverse(),paint,mat.PLAIN);
    };
    rake(.218,.169,.012,reveal);
    rake(.055,.015,.023,edge);
    const post = (low,high,r,paint) => casing(s-r,s+r,low,high,depth-.25-r,depth-.25+r,paint);
    post(floor,floor+.16,.164,trim);
    ledge(s-.164,s+.164,floor+.16,depth-.414,depth-.086,edge);
    post(top-.32,top-.19,.16,trim);
    panel(s-.163,s+.163,top-.33,top-.302,depth-.087,reveal);
    casing(s-.3,s+.3,top-.229,top-.12,depth-.57,fwd,trim);
    panel(s-.305,s+.305,top-.248,top-.213,fwd+.024,edge);
  }
  for (const [left,right] of rails) {
    const gaps = Math.ceil((right-left)/.147);
    for (let i=1;i<gaps;i++) {
      const s=left+(right-left)*i/gaps;
      panel(s-.019,s+.019,floor+.2,floor+.82,depth-.2,trim);
    }
    panel(left,right,floor+.808,floor+.864,depth-.133,edge);
    ledge(left,right,floor+.864,depth-.263,depth-.133,trim);
    panel(left,right,floor+.172,floor+.22,depth-.156,trim);
    const s = left-s0 > .35 ? left : right;
    casing(s-.061,s+.061,floor,floor+.903,depth-.261,depth-.139,trim);
    panel(s-.082,s+.082,floor+.9,floor+.946,depth-.118,edge);
    ledge(s-.082,s+.082,floor+.946,depth-.282,depth-.118,edge);
  }
  // The sidelight glazing sits within a single dark jamb and transom.
  const door = s1-(200.38-197.08);
  panel(door-1.115,door+1.115,floor+2.106,floor+2.2,.08,bronze);
  for (const side of [-1,1]) {
    for (const at of [.598,1.052]) {
      const s = door+side*at;
      panel(s-.042,s+.042,floor,floor+2.11,.071,bronze);
    }
    const s = door+side*.82;
    panel(s-.22,s+.22,floor+.018,floor+.31,.059,bronze);
  }
  ledge(door-1.12,door+1.12,floor+.018,0,.17,reveal);
}
