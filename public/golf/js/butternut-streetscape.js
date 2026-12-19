import * as THREE from 'three';
import { MAT } from './houses.js';

const paint = hex => new THREE.Color(hex).toArray();
const wire = paint('#495447');
const posts = paint('#445747');
const bark = ['#7f796c', '#8b8579', '#5f5c52', '#969084'].map(paint);
const soil = ['#786849', '#807150', '#716349', '#887756'].map(paint);
const leaf = ['#677548', '#748855', '#556c45', '#87955f', '#718a7c', '#829b8a'].map(paint);
const leavesDark = ['#56623d', '#638150', '#526a44', '#7f8f61'].map(paint);

function tube(buf, start, finish, radius0, radius1, colour, sides = 6) {
  const v = new THREE.Vector3().fromArray(finish).sub(new THREE.Vector3().fromArray(start)).normalize();
  const other = new THREE.Vector3(0, Math.abs(v.y) < .88 ? 1 : 0, Math.abs(v.y) < .88 ? 0 : 1);
  const axis = new THREE.Vector3().crossVectors(other, v).normalize();
  const normal = new THREE.Vector3().crossVectors(v, axis);
  const ring = (pt, radius) => Array.from({ length: sides }, (_, j) => {
    const theta = Math.PI * 2 * j / sides;
    return new THREE.Vector3().fromArray(pt).addScaledVector(axis, radius * Math.cos(theta))
      .addScaledVector(normal, radius * Math.sin(theta)).toArray();
  });
  const a = ring(start, radius0), b = ring(finish, radius1);
  for (let j = 0; j < sides; j++) {
    const next = (j + 1) % sides;
    buf.face([a[j], a[next], b[next], b[j]], colour, MAT.PLAIN);
  }
}

function fence(buf, world, path) {
  const onGround = (x, z, lift) => [x, world.terrainHeightAt(x, z) + lift, z];
  const sites = [];
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1], [bx, bz] = path[i];
    const dx = bx - x, dz = bz - z;
    const count = Math.max(1, Math.round(Math.hypot(dx, dz) / 2.46));
    for (let j = 0; j < count; j++) sites.push([x + dx * j / count, z + dz * j / count]);
  }
  sites.push(path.at(-1));
  const postPoints = sites.map(([x, z], i) => {
    const height = .99 + ((i * 3) % 4) * .057;
    const base = onGround(x, z, -.08);
    const top = [x + .022 * Math.sin(i), base[1] + height + .08, z];
    tube(buf, base, top, .021, .016, posts, 4);
    return height;
  });
  for (let i = 1; i < sites.length; i++) {
    const [ax, az] = sites[i - 1], [bx, bz] = sites[i];
    const at = (t, h) => onGround(ax + (bx - ax) * t, az + (bz - az) * t, h - .05 * t * (1 - t));
    for (const lift of [.14, .26, .39, .51, .66, .79, .94]) {
      tube(buf, at(0, lift), at(.5, lift), .0055, .0055, wire, 4);
      tube(buf, at(.5, lift), at(1, lift), .0055, .0055, wire, 4);
    }
    const divisions = Math.ceil(Math.hypot(bx - ax, bz - az) / .285);
    for (let j = 1; j < divisions; j++) {
      const t = j / divisions;
      tube(buf, at(t, .14), at(t, .93), .0037, .0037, wire, 3);
    }
    if (i % 3 === 2) tube(buf, onGround(ax - .72, az - .83, -.04), onGround(ax, az, postPoints[i - 1] * .77),
      .015, .015, posts, 4);
  }
}

function garden(buf, world) {
  const paths = [
    [[2804.40, 3501.62], [2812.35, 3502.95], .84],
    [[2803.62, 3503.52], [2813.04, 3505.10], 1.08],
    [[2803.70, 3506.01], [2813.23, 3507.39], .91],
    [[2803.74, 3508.23], [2813.47, 3509.36], 1.01],
    [[2804.27, 3510.53], [2813.71, 3511.57], .88],
    [[2805.01, 3512.48], [2813.66, 3513.60], .84],
  ];
  const onGround = (x, z, lift) => [x, world.terrainHeightAt(x, z) + lift, z];
  for (let i = 0; i < paths.length; i++) {
    const [[x0, z0], [x1, z1], width] = paths[i];
    const dx = x1 - x0, dz = z1 - z0, length = Math.hypot(dx, dz);
    const nx = -dz / length, nz = dx / length;
    const at = (t, across, h) => onGround(x0 + dx * t + nx * across, z0 + dz * t + nz * across, h);
    const div = Math.ceil(length / .71);
    for (let j = 1; j <= div; j++) {
      const t0 = (j - 1) / div, t1 = j / div;
      const a = at(t0, -width / 2, .048), b = at(t1, -width / 2, .048);
      const c = at(t1, width / 2, .048), d = at(t0, width / 2, .048);
      buf.face([a, d, c, b], soil[(i + j) % soil.length], MAT.GRAVEL,
        [[a[0], a[2]], [d[0], d[2]], [c[0], c[2]], [b[0], b[2]]]);
    }
    for (let j = 1; j < div; j++) {
      for (const side of [-1, 1]) {
        const t = Math.min(.975, (j + (side + 1) * .16) / div);
        const atRow = side * width * .21 + .045 * Math.sin(i * 1.7 + j * 1.36);
        const [x, ground, z] = at(t, atRow, .055);
        const high = (i === 0 || i === 4 ? .27 : i === 2 ? .54 : .39) + (.58 + Math.sin(i * 2 + j * 2.81)) * .076;
        for (let k = 0; k < 7; k++) {
          const angle = 2.39 * k + 2.04 * j + side;
          const radius = (.15 + (k % 3) * .043) * (i === 2 ? .77 : 1);
          const direction = [Math.sin(angle), Math.cos(angle)], cross = [direction[1], -direction[0]];
          const top = ground + high * (k < 4 ? .59 : .89);
          const start = [x, ground + high * .26, z];
          const mid = [x + direction[0] * radius * .58, top, z + direction[1] * radius * .58];
          const pt = (u, v, y) => [x + direction[0] * u + cross[0] * v, y, z + direction[1] * u + cross[1] * v];
          const a = pt(radius * .60, -radius * .30, top - .033);
          const b = pt(radius, .025, top - .047);
          const c = pt(radius * .60, radius * .30, top - .033);
          const c0 = i === 0 || i === 4 ? leaf[4 + (k % 2)] : leaf[(i + k + j) % 4];
          const c1 = leavesDark[(i + k) % 4];
          buf.face([start, a, mid], c0, MAT.PLAIN);
          buf.face([mid, a, b], c1, MAT.PLAIN);
          buf.face([mid, b, c], c0, MAT.PLAIN);
          buf.face([start, mid, c], c1, MAT.PLAIN);
        }
      }
    }
  }
  // Wire trellis and the small, low lean-to at the garden’s north edge.
  const [ox, oz] = [2810.26, 3497.74];
  const postsAt = [[ox - 1.18, oz - .86], [ox + 1.19, oz - .86], [ox + 1.19, oz + .96], [ox - 1.18, oz + .96]];
  const feet = postsAt.map(([x,z]) => onGround(x, z, -.055));
  const high = Math.max(...feet.map(p => p[1])) + 1.38;
  const tops = feet.map(([x, , z]) => [x, high + (z < oz ? .08 : 0), z]);
  const roof = paint('#898983');
  for (let i = 0; i < tops.length; i++) {
    const next = (i + 1) % tops.length;
    tube(buf, feet[i], tops[i], .023, .023, wire, 5);
    tube(buf, tops[i], tops[next], .023, .023, wire, 5);
  }
  buf.face([tops[0], tops[3], tops[2], tops[1]], roof, MAT.METAL,
    [[0, 0], [0, 1.82], [2.37, 1.82], [2.37, 0]]);
}

function bareTree(buf, world, { x, z }) {
  const y = world.terrainHeightAt(x, z);
  const limbs = [
    [[0, -.08, 0, .47], [-.07, 2.47, .08, .37], [-.24, 5.65, .13, .32], [-.59, 8.75, .18, .26],
      [-1.27, 11.34, .72, .18], [-1.69, 13.55, 1.68, .10], [-2.38, 15.33, 2.65, .026]],
    [[-.27, 4.64, .16, .24], [.52, 6.21, -.68, .21], [1.95, 8.56, -1.21, .12],
      [3.48, 10.7, -2.03, .063], [4.7, 11.43, -2.79, .019]],
    [[-.67, 8.35, .07, .17], [-1.35, 9.17, 1.19, .13], [-3.17, 10.74, 3.01, .094],
      [-5.05, 11.36, 3.74, .054], [-5.69, 11.72, 4.40, .013]],
    [[-1.34, 11.43, -.36, .11], [-2.59, 12.2, -.56, .085], [-4.04, 12.88, -.33, .049],
      [-5.26, 13.06, -.62, .017]],
    [[1.96, 8.55, -1.20, .075], [2.95, 9.29, -.66, .048], [3.76, 9.62, .42, .009]],
    [[-1.26, 11.4, .72, .085], [-1.52, 11.95, 2.07, .070], [-3.12, 13.23, 3.18, .041], [-4.0, 14.42, 3.47, .009]],
    [[-2.53, 9.98, 2.51, .059], [-3.03, 11.64, 3.62, .040], [-3.75, 12.58, 4.58, .013]],
    [[-4.06, 11.07, 3.36, .043], [-4.78, 11.91, 4.60, .029], [-5.32, 12.63, 5.02, .012]],
    [[-1.70, 13.05, -.70, .080], [-2.03, 13.65, -1.61, .054], [-3.45, 14.48, -2.19, .012]],
    [[-3.11, 10.65, 2.91, .062], [-3.96, 11.42, 3.36, .042], [-4.19, 12.36, 4.15, .012]],
    [[3.48, 10.7, -2.03, .039], [3.85, 11.53, -2.57, .022], [4.08, 12.14, -3.13, .007]],
  ];
  for (const [branch, limb] of limbs.entries()) {
    for (let j = 1; j < limb.length; j++) {
      const [px, py, pz, pr] = limb[j - 1], [qx, qy, qz, qr] = limb[j];
      tube(buf, [x + px, y + py, z + pz], [x + qx, y + qy, z + qz], pr, qr,
        bark[(branch + j) % bark.length], branch < 3 ? 8 : 5);
    }
  }
}

const coach = {
  cream: paint('#d9d8c8'), side: paint('#f0eedf'), lower: paint('#b6ae9b'),
  roof: paint('#d9d8ce'), navy: paint('#303f65'), gold: paint('#bbaa75'),
  dark: paint('#3c4242'), glass: paint('#344844'), glare: paint('#586c64'),
  trim: paint('#a4a59d'), rubber: paint('#353534'), rim: paint('#918f87'),
  roadLight: paint('#d2d0bb'), lamp: paint('#c18e4a'),
};

function motorhome(buf, world, { x, z, heading, length, width, height }) {
  const fx = Math.sin(heading), fz = -Math.cos(heading), rx = Math.cos(heading), rz = Math.sin(heading);
  const y = world.terrainHeightAt(x, z) + .05;
  const point = (u, h, v) => [x + rx * u + fx * v, y + h, z + rz * u + fz * v];
  const draw = (points, colour, material = MAT.PLAIN) => buf.face(points.map(p => point(...p)), colour, material);
  const front = length / 2, half = width / 2;
  const vp = h => front - Math.max(0, h - 1.44) * .105;
  const face = (u0, u1, h0, h1, colour, raise = .014) => draw([
    [u1, h0, vp(h0) + raise], [u0, h0, vp(h0) + raise],
    [u0, h1, vp(h1) + raise], [u1, h1, vp(h1) + raise],
  ], colour);
  const side = (sign, v0, v1, h0, h1, colour, raise = .016) => {
    const u = sign * (half + raise);
    const q = [[u, h0, v0], [u, h0, v1], [u, h1, v1], [u, h1, v0]];
    draw(sign > 0 ? q : q.reverse(), colour);
  };
  for (const sign of [-1, 1]) {
    side(sign, -front + .07, front - .26, .43, 1.03, coach.lower, -.005);
    side(sign, -front + .09, front - .26, 1.03, height - .17, coach.side, -.005);
    for (const [lo, hi, colour] of [[.43, 1.03, coach.lower], [1.03, height - .17, coach.side]]) {
      const round = (h, f) => [sign * (half - .14 * f), h, front - .26 + (vp(h) - front + .26) * f];
      for (const [a, b] of [[0, .58], [.58, 1]]) {
        const quad = [round(lo, a), round(lo, b), round(hi, b), round(hi, a)];
        draw(sign > 0 ? quad : quad.reverse(), colour);
      }
    }
    const marks = [[-front + .28, 1.15], [-2.17, 1.39], [-.39, 1.50], [1.74, 1.31], [2.41, 1.21]];
    const u = sign * (half + .008);
    for (const [index, [v, h]] of marks.slice(1).entries()) {
      const [pv, ph] = marks[index];
      for (const [offset, weight, colour] of [[.000, .116, coach.navy], [.126, .026, coach.trim], [.206, .047, coach.gold]]) {
        const q = [[u, ph + offset, pv], [u, h + offset, v], [u, h + offset + weight, v], [u, ph + offset + weight, pv]];
        draw(sign > 0 ? q : q.reverse(), colour);
      }
    }
    side(sign, -front + .09, front - .28, height - .244, height - .191, coach.navy);
    if (sign < 0) {
      side(sign, -1.22, 3.40, height - .18, height - .11, coach.lower);
      side(sign, 2.45, 3.37, .63, 2.79, coach.cream);
    }
    for (const [lo, hi, low, high] of [[-3.97,-3.20,2.01,2.69],[-2.31,-1.20,2.02,2.73],[-.52,.66,2.03,2.75],[2.51,3.58,1.85,2.81]]) {
      side(sign, lo - .06, hi + .06, low - .063, high + .067, coach.dark, .022);
      side(sign, lo, hi, low, high, coach.glass, .028);
      side(sign, lo + .07, hi - .06, high - .118, high - .083, coach.glare, .033);
      side(sign, (lo + hi) / 2 - .025, (lo + hi) / 2 + .025, low, high, coach.dark, .035);
    }
    for (const at of [2.93, -2.89]) {
      const v = at;
      const axle = .49, radius = .47;
      const outward = sign * (half + .027);
      const tyre = Array.from({ length: 18 }, (_, i) => {
        const a = i * 2 * Math.PI / 18;
        return [outward, axle + radius * Math.sin(a), v + radius * Math.cos(a)];
      });
      const outer = sign > 0 ? tyre : tyre.reverse();
      const inner = outer.map(([u,h,s]) => [u - sign * .20, axle + (h - axle) * .97, v + (s - v) * .97]);
      draw(outer, coach.rubber);
      for (let k = 0; k < outer.length; k++) {
        const next = (k + 1) % outer.length;
        draw([outer[k], inner[k], inner[next], outer[next]], coach.rubber);
      }
      const ring = outer.map(([u, h, s]) => [u + sign * .014, axle + .65 * (h - axle), v + .65 * (s - v)]);
      draw(ring, coach.rim);
      draw(ring.map(([u,h,s]) => [u + sign * .018, axle + (h - axle) * .41, v + (s - v) * .41]), coach.dark);
    }
  }
  const back = -front + .08;
  draw([[half, .43, back], [half, height - .17, back], [-half, height - .17, back], [-half, .43, back]], coach.cream);
  const roof = [
    [-half, height - .17, back], [half, height - .17, back], [half, height - .17, vp(height - .17)],
    [-half, height - .17, vp(height - .17)],
  ];
  draw(roof, coach.roof);
  draw([[-half + .15, height, back + .22], [-half, height - .17, back],
    [-half, height - .17, vp(height - .17)], [-half + .15, height, vp(height) - .22]], coach.cream);
  draw([[half, height - .17, back], [half - .15, height, back + .22],
    [half - .15, height, vp(height) - .22], [half, height - .17, vp(height - .17)]], coach.cream);
  draw([[-half + .15, height, back + .22], [half - .15, height, back + .22],
    [half - .15, height, vp(height) - .22], [-half + .15, height, vp(height) - .22]], coach.roof);
  for (const [v, w] of [[-2.16,.68], [1.36,.56]]) {
    draw([[-w / 2,height + .094,v - .3], [w / 2,height + .094,v - .3],
      [w / 2,height + .094,v + .3], [-w / 2,height + .094,v + .3]], coach.cream);
  }
  face(-half + .14, half - .14, .43, 1.06, coach.lower);
  face(-half + .14, half - .14, 1.06, height - .166, coach.side);
  draw([[-half + .14, height, vp(height) - .22], [half - .14, height, vp(height) - .22],
    [half - .14, height - .166, vp(height - .166)], [-half + .14, height - .166, vp(height - .166)]], coach.side);
  face(-half + .10, half - .10, 1.96, height - .485, coach.dark, .036);
  face(-half + .162, -.027, 2.02, height - .542, coach.glass, .045);
  face(.027, half - .162, 2.02, height - .542, coach.glass, .045);
  face(-half + .15, half - .15, height - .391, height - .345, coach.navy, .025);
  face(-half + .08, half - .08, 1.82, 1.866, coach.gold, .026);
  face(-half + .09, half - .09, 1.133, 1.198, coach.navy, .027);
  face(-.61, .61, .93, 1.102, coach.dark, .031);
  for (let i = 0; i < 5; i++) face(-.55, .55, 1.26 + .048 * i, 1.283 + .048 * i, coach.trim, .030);
  for (const sign of [-1, 1]) {
    face(sign < 0 ? -.99 : .61, sign < 0 ? -.61 : .99, .855, 1.005, coach.dark, .032);
    face(sign < 0 ? -.94 : .65, sign < 0 ? -.65 : .94, .883, .976, coach.roadLight, .035);
    face(sign < 0 ? -1.14 : 1.05, sign < 0 ? -1.05 : 1.14, .941, 1.015, coach.lamp, .031);
    tube(buf, point(sign * half, 2.03, front - .49), point(sign * (half + .24), 2.14, front - .42),
      .026, .032, coach.dark, 6);
  }
}

// The fifth-wheel on Brunswick (3036, 3040) has a raised nose, a spare
// on the sloped rear wall and two close axles. Keep its body level and
// seat each tire and landing leg independently on the sloping verge.
function parkedTrailer(buf, world, { x, z, heading, length, width, height }) {
  const dx = Math.sin(heading), dz = -Math.cos(heading);
  const y = world.terrainHeightAt(x,z);
  const point = (u,h,v) => [x + dz*u + dx*v, y+h, z - dx*u + dz*v];
  const grade = (u,v) => {
    const [a,,b] = point(u,0,v);
    return world.terrainHeightAt(a,b) - y;
  };
  const face = (corners, colour, ribbed = false) => buf.face(corners.map(p => point(...p)), colour,
    ribbed ? MAT.SIDING : MAT.PLAIN, ribbed ? corners.map(([u,h,v]) => [u+v,h*1.55]) : undefined);
  const box = (a,b,lo,hi,c,d,colour) => {
    const ring = [[a,c],[a,d],[b,d],[b,c]];
    face(ring.map(([u,v]) => [u,hi,v]),colour);
    for (let i = 0; i < 4; i++) {
      const [u,v] = ring[i], [s,t] = ring[(i+1)%4];
      face([[u,lo,v],[s,lo,t],[s,hi,t],[u,hi,v]],colour);
    }
  };
  const half = width/2, end = length/2, neck = end-1.83, roof = height-.16;
  const red = paint('#a04032'), bronze = paint('#83705a'), glass = paint('#4a5653');
  // Clockwise around the east side as [distance along body, height].
  const profile = [[-end+.16,.49],[-end,1.17],[-end+.26,roof],[end-1.45,height],
    [end-.46,roof],[end,1.52],[neck,1.52],[neck,.49]];
  for (let i = 0; i < profile.length; i++) {
    const [a,lo] = profile[i], [b,hi] = profile[(i+1)%profile.length];
    face([[-half,lo,a],[half,lo,a],[half,hi,b],[-half,hi,b]].reverse(),
      i===5 || i===7 ? coach.dark : coach.cream, i===0 || i===1 || i===4);
  }
  const wheel = (map, spare = false) => {
    const ring = (at, r, n) => Array.from({length:n},(_,i) => {
      const angle = 2*Math.PI*i/n;
      return map(at,r*Math.cos(angle),r*Math.sin(angle));
    });
    const outer = ring(0,.365,16), inner = ring(-.205,.365,16);
    face(outer,coach.rubber);
    for (let i = 0; i < outer.length; i++) {
      const j = (i+1)%outer.length;
      face([inner[i],inner[j],outer[j],outer[i]],coach.rubber);
    }
    face(ring(.009,.224,14),spare ? coach.gold : coach.cream);
    face(ring(.016,.096,8),coach.dark);
    face(ring(.023,.057,8),coach.trim);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI*i/3, l = .154*Math.cos(a), r = .154*Math.sin(a);
      face([[.03,0],[0,.029],[-.03,0],[0,-.029]].map(([s,t]) => map(.014,l+s,r+t)),coach.dark);
    }
  };
  const axles = [-1.61,-.77];
  const wheelU = half+.046;
  // Compress the 365 mm radius tires by 16 mm at their contact patches.
  const hub = (u,v) => grade(u,v)+.349;
  for (const v of axles) {
    tube(buf,point(-wheelU,hub(-wheelU,v),v),point(wheelU,hub(wheelU,v),v),.06,.06,coach.dark,6);
  }
  for (const sign of [-1,1]) {
    const side = (points,colour,out = 0,ribs = false) => {
      const q = points.map(([v,h]) => [sign*(half+out),h,v]);
      face(sign > 0 ? q : q.reverse(),colour,ribs);
    };
    const panel = (a,b,lo,hi,colour,out = .012) =>
      side([[a,lo],[a,hi],[b,hi],[b,lo]],colour,out);
    const rear = [-end+.26*(1.52-1.17)/(roof-1.17),1.52];
    side([rear,...profile.slice(2,6)],coach.side,0,true);
    side([profile[0],profile[1],rear,profile[6],profile[7]],coach.side,0,true);
    for (const [lo,hi,colour] of [[.99,1.038,coach.navy],[1.065,1.105,coach.gold],[1.13,1.24,coach.navy]]) {
      panel(-end+.04,neck,lo,hi,colour);
    }
    for (const [a,b,lo,hi] of [[-1.17,-.35,1.63,2.15],[.06,1.86,1.48,2.26],[2.54,3.54,1.99,2.61]]) {
      panel(a-.045,b+.045,lo-.045,hi+.045,bronze,.021);
      panel(a,b,lo,hi,glass,.027);
      panel(a,b,hi-.09,hi-.022,coach.glare,.033);
      if (b-a > .95) panel((a+b)/2-.026,(a+b)/2+.026,lo,hi,bronze,.037);
      if (hi < 2.5) panel(a,b,(lo+hi)/2-.025,(lo+hi)/2+.025,bronze,.038);
    }
    panel(.47,2.19,.56,.97,coach.trim);
    panel(.54,1.13,.6,.93,coach.lower,.025);
    panel(1.21,2.09,.6,.93,coach.cream,.025);
    panel(-2.54,-1.95,1.31,1.68,coach.trim);
    for (let i = 0; i < 4; i++) panel(-2.48,-2.01,1.35+i*.08,1.38+i*.08,coach.cream,.021);
    panel(-end+.14,-end+.32,.87,.96,red,.023);
    panel(end-.89,end-.74,1.65,1.73,coach.lamp,.023);
    if (sign < 0) {
      panel(-3.62,-2.8,.55,2.55,coach.trim,.021);
      panel(-3.57,-2.85,.59,2.51,coach.cream,.028);
      panel(-3.45,-2.97,1.66,2.29,glass,.034);
      panel(-3.53,-3.43,1.36,1.49,coach.dark,.034);
    }
    panel(-2.14,-.21,.49,.84,coach.dark,.024);
    panel(-2.19,-.16,.84,.9,coach.trim,.048);
    for (const v of axles) {
      const u = sign*wheelU, axle = hub(u,v);
      wheel((depth,h,t) => [u+sign*depth,axle+h,v+sign*t]);
    }
    const leg = sign*(half-.14), foot = grade(leg,neck), beam = sign*.8;
    box(beam-.063,beam+.063,.34,.49,-end+.18,neck,coach.dark);
    box(leg-.104,leg+.104,foot-.024,foot+.032,neck-.1,neck+.1,coach.trim);
    tube(buf,point(leg,foot,neck),point(leg,.56,neck),.048,.048,coach.dark,6);
  }
  // Metal bumper, rear clearance lights, small rear pane, and spare.
  const back = (a,b,lo,hi,colour,out = .013) => {
    const v = h => -end+(h-1.17)*.26/(roof-1.17)-out;
    face([[a,lo,v(lo)],[a,hi,v(hi)],[b,hi,v(hi)],[b,lo,v(lo)]],colour);
  };
  back(-half,half,1.17,1.24,coach.navy);
  back(-.399,.399,1.62,2.23,bronze);
  back(-.35,.35,1.67,2.18,glass,.023);
  for (const u of [-1.07,-.32,0,.32,1.07]) back(u-.066,u+.066,roof-.19,roof-.117,red);
  box(-half,half,.38,.495,-end-.065,-end+.23,coach.dark);
  wheel((depth,h,t) => [t,.86+h,-end-.21-depth],true);
  tube(buf,point(0,1.53,end-.64),point(0,1.22,end-.36),.11,.09,coach.dark,6);
  box(-.19,.19,1.18,1.24,end-.52,end-.20,coach.dark);
  // Low roof vents flank the raised air conditioner.
  box(-.39,.39,roof-.03,height+.26,-.89,.13,coach.cream);
  box(-.33,.33,roof+.12,height+.21,-.92,-.88,coach.dark);
  for (const at of [-2.83,1.73]) box(-.27,.27,roof-.01,height+.09,at-.22,at+.22,coach.roof);
}

export function buildButternutDetail(buf, world, item) {
  switch (item.kind) {
    case 'garden': garden(buf, world); break;
    case 'wire-fence': fence(buf, world, item.path); break;
    case 'bare-tree': bareTree(buf, world, item); break;
    case 'parked-motorhome': motorhome(buf, world, item); break;
    case 'parked-trailer': parkedTrailer(buf, world, item); break;
  }
}
