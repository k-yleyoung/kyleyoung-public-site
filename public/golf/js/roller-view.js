import * as THREE from 'three';
import { M, Mesher } from './vehicles-view.js';

const rgb = v => new THREE.Color(v).toArray();
const P = Object.fromEntries(Object.entries({
  block: 0xdfe8ee, mortar: 0xc3d0d9, navy: 0x2b4f9e, white: 0xf3f5f2, base: 0x4a3a30, pilaster: 0x3d3833,
  truss: 0x9fc3df, trussDark: 0x84a9c6, ceiling: 0xebe4d0, seam: 0xd2c9b1, rinkFloor: 0xc3b7a2, rinkPool: 0xddd1ba,
  lobbyFloor: 0x7d97ab, lobbyDark: 0x6a8295, cap: 0x3b3c3e, capTop: 0x47484a, wallBlue: 0x8fbad9, black: 0x1d1d20,
  counterTop: 0x222225, steel: 0x9a9da0, chrome: 0xc9ccce, glow: 0xfff4dc, mirror: 0xb9c2cc, fanBlade: 0x5d4a3a,
  tan: 0xc79a62, cream: 0xe9e0cc, skateBlack: 0x262427, wheelOrange: 0xe8762c, wheelPink: 0xe85d9a, wheelWhite: 0xe9e5d8,
  lace: 0xf2efe6, locker: 0x3f6fae, shadow: 0x5f6b72, glass: 0xa9c6d2, door: 0x2f3133, sign: 0xffffff,
}).map(([k, v]) => [k, rgb(v)]));
const tint = (c, f) => c.map(v => Math.min(1, v * f));
const UP = [0, 1, 0];

function hideRoof(material, height) {
  material.customProgramCacheKey = () => 'roller-roof-cutaway';
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\nif (cameraPosition.y > ' + height.toFixed(3) + ') discard;');
  };
  return material;
}

const plate = (m, x0, x1, z0, z1, y, c) => m.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], c, UP);
// Contact shadow under a fixture for grounding.
const contact = (m, x, z, w, d) => { plate(m, x - w / 2 - .05, x + w / 2 + .05, z - d / 2 - .05, z + d / 2 + .05, .003, P.shadow); };

function floors(floor, glow, c, rink) {
  plate(floor, -c.W, c.W, c.N, c.barrierZ, 0, P.rinkFloor);
  // Feather the reflections of the globes out to the base floor colour.
  for (const [x, z] of [[-2.6, -12], [2.6, -6.5], [-2.6, -1], [2.6, 4.5], [0, -7.5]])
    for (let i=0; i<20; i++) {
      const edge = j => [x + 1.92*Math.cos(j*Math.PI/10), .00075, z + 2.2*Math.sin(j*Math.PI/10)];
      const count = floor.c.length;
      floor.tri([x,.00075,z],edge(i+1),edge(i),P.rinkFloor,UP);
      for(let ch=0;ch<3;ch++) floor.c[count+ch]=P.rinkPool[ch];
    }
  // faint skate-worn oval just inside the rink bounds
  const cx = (rink.x0 + rink.x1) / 2, cz = (rink.z0 + rink.z1) / 2, rx = (rink.x1 - rink.x0) / 2 - 1.1, rz = (rink.z1 - rink.z0) / 2 - 1.3;
  for (let i = 0; i < 48; i++) {
    const a = i / 48 * Math.PI * 2, b = (i + 1) / 48 * Math.PI * 2;
    const p = (t, k) => [cx + Math.cos(t) * rx * k, .0015, cz + Math.sin(t) * rz * k];
    floor.quad(p(a, .9), p(b, .9), p(b, 1.05), p(a, 1.05), tint(P.rinkFloor, .975), UP);
  }
  plate(floor, -c.W, c.W, c.barrierZ, c.S, 0, P.lobbyFloor);
  for (let x = -c.W; x < c.W - .01; x += .6) plate(floor, x, x + .012, c.barrierZ + .1, c.S, .001, P.lobbyDark);
  plate(floor, -1.1, 1.2, c.S - 1.6, c.S - .05, .004, P.black); // entrance mat
  plate(glow, -1.0, 1.1, c.S - 1.5, c.S - .15, .005, tint(P.navy, .7));
}

function wall(m, ax, az, bx, bz, h) {
  const len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(az - bz, bx - ax), cx = (ax + bx) / 2, cz = (az + bz) / 2;
  m.box(len, h, .22, cx, h / 2, cz, P.block, 0, ry);
  for (let y = .2; y < h; y += .2) m.box(len, .012, .228, cx, y, cz, P.mortar, 0, ry);
  m.box(len, .32, .24, cx, .16, cz, P.base, 0, ry);
}

// Navy band with the diagonal kink on the north wall; flat band elsewhere.
function bands(m, c) {
  const z = c.N + .115;
  const prof = [[-c.W, 1.72, 2.02], [.1, 1.72, 2.02], [.55, 1.22, 1.52], [.75, 1.38, 1.66], [c.W, 1.38, 1.66]];
  for (let i = 0; i < prof.length - 1; i++) {
    const [x0, l0, h0] = prof[i], [x1, l1, h1] = prof[i + 1];
    m.quad([x0, l0, z], [x1, l1, z], [x1, h1, z], [x0, h0, z], P.navy, [0, 0, 1]);
    m.quad([x0, h0 + .03, z], [x1, h1 + .03, z], [x1, h1 + .1, z], [x0, h0 + .1, z], P.white, [0, 0, 1]);
  }
  for (const s of [-1, 1]) {
    const x = s * (c.W - .115);
    m.box(.012, .3, c.S - c.N, x, 1.52, 0, P.navy);
    m.box(.012, .07, c.S - c.N, x, 1.75, 0, P.white);
  }
  m.box(2 * c.W, .3, .012, 0, 1.52, c.S - .115, P.navy);
}

function envelope(m, glass, glow, c, door) {
  const h = c.wallHeight;
  wall(m, -c.W, c.N, c.W, c.N, h);
  wall(m, -c.W, c.N, -c.W, c.S, h);
  wall(m, c.W, c.N, c.W, c.S, h);
  wall(m, -c.W, c.S, door.x - door.width / 2 - .06, c.S, h);
  wall(m, door.x + door.width / 2 + .06, c.S, c.W, c.S, h);
  m.box(door.width + .12, h - door.height - .1, .22, door.x, (h + door.height + .1) / 2, c.S, P.block);
  // gable infill above the side walls / end walls
  for (const z of [c.N + .1, c.S - .1]) m.tri([-c.W, h, z], [c.W, h, z], [0, c.ridge, z], P.block, [0, 0, -Math.sign(z)]);
  bands(m, c);
  // dark pilasters at truss bays, painted brown low and blue high
  for (const z of c.bays.slice(1, -1)) for (const s of [-1, 1]) {
    m.box(.3, 2.6, .34, s * (c.W - .2), 1.3, z, P.pilaster);
    m.box(.28, h - 2.6, .32, s * (c.W - .2), 2.6 + (h - 2.6) / 2, z, P.wallBlue);
  }
  // high blocked-in windows on the west wall (as in the hall), and wall numbers
  for (const z of [-8, 2, 12]) {
    m.box(.05, 1.1, 1.0, -c.W + .12, 2.9, z, tint(P.block, .93));
    m.box(.07, .06, 1.1, -c.W + .13, 2.33, z, P.white);
  }
  for (const [i, z] of [[1, -13], [2, -2], [3, 6]]) {
    m.box(.03, .38, .28, c.W - .12, 2.7, z, P.black);
    for (let k = 0; k < i; k++) m.box(.035, .22, .03, c.W - .125, 2.7, z - .06 * (i - 1) / 2 + k * .06, P.white);
  }
  // glazed double entry door with frame and push bars
  const { x, width, height } = door, zz = c.S;
  for (const s of [-1, 1]) {
    m.box(.07, height, .2, x + s * width / 2, height / 2, zz, P.door);
    m.box(.04, .04, .1, x + s * width / 4, 1.0, zz - .1, P.chrome);
    m.box(width / 2 - .2, .035, .035, x + s * width / 4, 1.0, zz - .16, P.chrome);
    glass.quad([x + s * .04, .12, zz], [x + s * (width / 2 - .05), .12, zz], [x + s * (width / 2 - .05), height - .1, zz],
      [x + s * .04, height - .1, zz], P.glass, [0, 0, -1]);
  }
  m.box(.06, height, .2, x, height / 2, zz, P.door);
  m.box(width + .14, .1, .22, x, height + .05, zz, P.door);
  m.box(width, .06, .2, x, .03, zz, P.steel);
  plate(glow, x - .6, x + .6, zz - .2, zz - .14, height + .2, P.glow); // exit light strip
}

function ceiling(cl, c) {
  const h = c.wallHeight, r = c.ridge;
  for (const s of [-1, 1]) {
    cl.quad([0, r + .02, c.N], [0, r + .02, c.S], [s * c.W, h + .02, c.S], [s * c.W, h + .02, c.N], P.ceiling, [-s * .3, -1, 0]);
    for (let z = c.N + 1.2; z < c.S; z += 1.2)
      cl.quad([0, r, z - .02], [0, r, z + .02], [s * c.W, h, z + .02], [s * c.W, h, z - .02], P.seam, [0, -1, 0]);
  }
}

function trusses(t, glow, c) {
  const h = c.wallHeight, r = c.ridge - .08, rad = .045;
  for (const z of c.bays) {
    const zz = Math.max(c.N + .2, Math.min(c.S - .2, z));
    t.box(2 * c.W, .14, .12, 0, h - .08, zz, P.truss);
    for (const s of [-1, 1]) {
      t.beam([s * c.W, h, zz], [0, r, zz], rad, rad, P.truss, 6);
      const n = 6;
      for (let i = 0; i < n; i++) {
        const xa = s * c.W * (1 - i / n), xb = s * c.W * (1 - (i + 1) / n);
        const ya = h + (r - h) * (i / n), yb = h + (r - h) * ((i + 1) / n);
        if (i % 2 === 0) t.beam([xa, h - .02, zz], [xb, yb, zz], .025, .025, P.trussDark, 5);
        else t.beam([xa, ya, zz], [xb, h - .02, zz], .025, .025, P.trussDark, 5);
        t.beam([xb, h - .02, zz], [xb, yb, zz], .022, .022, P.trussDark, 5);
        t.geometry(new THREE.CircleGeometry(.07, 8), P.truss, M(xb, h - .02, zz + .062));
      }
    }
  }
  // purlins and a ridge conduit carrying spot cans
  for (const x of [-4.8, -2.4, 0, 2.4, 4.8]) {
    const y = h + (c.ridge - h) * (1 - Math.abs(x) / c.W) - .2;
    t.box(.06, .08, c.S - c.N, x, y, 0, P.trussDark);
  }
  for (let z = c.N + 2.7; z < c.S; z += 5.43) for (const x of [-3.6, 3.6]) {
    const y = c.wallHeight - .16;
    t.beam([x, y, z], [x, y - .22, z + .08], .055, .07, P.black, 8);
    glow.geometry(new THREE.CircleGeometry(.05, 10), P.glow, M(x, y - .225, z + .085, Math.PI / 2 + .35));
  }
}

function hanging(t, glow, c, group) {
  const globes = [[-2.6, -12], [2.6, -6.5], [-2.6, -1], [2.6, 4.5], [0, 12.5]];
  for (const [x, z] of globes) {
    const y = 3.25;
    t.beam([x, c.wallHeight + .5, z], [x, y + .2, z], .006, .006, P.black, 4);
    t.beam([x, y + .24, z], [x, y + .17, z], .03, .05, P.steel, 8);
    glow.geometry(new THREE.SphereGeometry(.2, 14, 10), P.glow, M(x, y, z));
  }
  // mirror ball near centre
  t.beam([0, c.ridge - .1, -7.5], [0, 3.55, -7.5], .006, .006, P.black, 4);
  const ball = new THREE.SphereGeometry(.24, 12, 8).toNonIndexed();
  const pos = ball.attributes.position, mb = new Mesher();
  for (let i = 0; i < pos.count; i += 3) {
    const f = .7 + .3 * (((i * 7) % 13) / 12);
    mb.tri([pos.getX(i), pos.getY(i) + 3.3, pos.getZ(i) - 7.5], [pos.getX(i + 1), pos.getY(i + 1) + 3.3, pos.getZ(i + 1) - 7.5],
      [pos.getX(i + 2), pos.getY(i + 2) + 3.3, pos.getZ(i + 2) - 7.5], tint(P.mirror, f));
  }
  const ballMesh = new THREE.Mesh(mb.build(), new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 120, specular: 0xffffff }));
  ballMesh.name = 'Skate-O-Rama mirror ball';
  group.add(ballMesh);
  // ceiling fans: one over the rental strip, one over the north rink
  for (const [x, z] of [[4.6, 13.2], [4.4, -13.4]]) {
    const y = 3.75;
    t.beam([x, c.wallHeight + .3, z], [x, y + .1, z], .02, .02, P.chrome, 6);
    t.beam([x, y + .12, z], [x, y - .06, z], .12, .1, P.chrome, 12);
    glow.geometry(new THREE.CircleGeometry(.09, 12), P.glow, M(x, y - .061, z, Math.PI / 2));
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      t.box(.62, .015, .14, x + Math.cos(a) * .45, y, z - Math.sin(a) * .45, P.fanBlade, 0, a);
    }
  }
  for (const [x, y, z, col, i, d] of [[-2.6, 3.0, -12, 0xfff1d8, 9, 11], [2.6, 3.0, -4.5, 0xfff1d8, 9, 11],
    [-2.6, 3.0, 2, 0xfff1d8, 8, 10], [0, 3.0, 12.5, 0xffe9cc, 7, 9]]) {
    const pt = new THREE.PointLight(col, i, d, 2);
    pt.position.set(x, y, z);
    group.add(pt);
  }
  // Even fill: a second sky light would give the rink shader programs of its own.
  group.add(new THREE.AmbientLight(new THREE.Color(0xf4f7ff).lerp(new THREE.Color(0x8a9aa8), .4), .55));
}

function barrier(m, c) {
  const segs = [[-c.W, -c.gapHalf], [c.gapHalf, c.W]];
  for (const [a, b] of segs) {
    const len = b - a, x = (a + b) / 2, z = c.barrierZ;
    m.box(len, .95, .2, x, .475, z, P.wallBlue);
    for (let y = .2; y < .95; y += .2) m.box(len, .01, .205, x, y, z, tint(P.wallBlue, .9));
    m.box(len, .12, .34, x, 1.0, z, P.cap);
    m.box(len - .02, .02, .3, x, 1.07, z, P.capTop);
    m.box(len, .08, .24, x, .04, z, P.base);
  }
  for (const s of [-1, 1]) {
    m.box(.24, 1.14, .38, s * (c.gapHalf + .1), .57, c.barrierZ, P.cap); // padded end posts
    plate(m, s * c.gapHalf - .4, s * c.gapHalf + .4, c.barrierZ - .4, c.barrierZ + .4, .002, tint(P.rinkFloor, .9));
  }
  // threshold strip across the gap
  m.box(2 * c.gapHalf, .012, .16, 0, .006, c.barrierZ, P.steel);
}

const SKATES = [
  { boot: P.tan, wheel: P.wheelOrange, sole: P.black },
  { boot: P.cream, wheel: P.wheelPink, sole: P.steel },
  { boot: P.skateBlack, wheel: P.wheelWhite, sole: P.black },
];

// One roller skate: boot, ankle collar, tongue and laces, plate, trucks, four wheels, toe stop. Toe points -Z by default.
function skate(m, x, y, z, ry, style, scale = 1) {
  const L = .27 * scale, Wd = .09 * scale, cs = Math.cos(ry), sn = Math.sin(ry);
  const at = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs];
  const B = (w, h, d, u, yy, v, col) => { const [px, pz] = at(u, v); m.box(w, h, d, px, y + yy, pz, col, 0, ry); };
  B(Wd, .018, L * .92, 0, .06 * scale, 0, style.sole);
  B(Wd * .95, .075 * scale, L * .9, 0, .11 * scale, -.005, style.boot);
  B(Wd * .9, .14 * scale, L * .42, 0, .2 * scale, L * .22, style.boot);
  B(Wd * .55, .06 * scale, L * .38, 0, .16 * scale, -L * .12, tint(style.boot, .9));
  for (let k = 0; k < 4; k++) B(Wd * .62, .006, .008, 0, (.14 + k * .03) * scale, -L * .2 + k * .045 * scale, P.lace);
  B(Wd * 1.1, .02, .035, 0, .245 * scale, L * .28, tint(style.boot, .8));
  for (const v of [-L * .32, L * .32]) {
    B(Wd * 1.5, .014, .03, 0, .042 * scale, v, P.steel);
    for (const s of [-1, 1]) {
      const [px, pz] = at(s * Wd * .78, v);
      const [qx, qz] = at(s * Wd * .45, v);
      m.beam([px, y + .03 * scale, pz], [qx, y + .03 * scale, qz], .03 * scale, .03 * scale, style.wheel, 8);
    }
  }
  const [tx, tz] = at(0, -L * .52);
  m.beam([tx, y + .055 * scale, tz], [tx, y + .012, tz - .01], .022 * scale, .024 * scale, P.black, 8);
}

const pair = (m, x, y, z, ry, style, scale) => {
  const cs = Math.cos(ry), sn = Math.sin(ry), g = .065 * scale;
  skate(m, x - g * cs, y, z + g * sn, ry, style, scale);
  skate(m, x + g * cs, y, z - g * sn, ry + .08, style, scale);
};

function rental(m, glow, c) {
  const ct = c.counter, x = ct.x, z = ct.z, len = 3.9;
  // counter carcass with navy band and black top, kick recess and staff shelf
  m.box(.7, 1.0, len, x, .5, z, P.white);
  m.box(.72, .16, len + .02, x, .62, z, P.navy);
  m.box(.66, .08, len - .04, x + .02, .04, z, P.black);
  m.box(.9, .05, len + .1, x + .08, 1.055, z, P.counterTop);
  m.box(.32, .03, len - .2, x - .2, .7, z, P.steel);
  contact(m, x, z, .7, len);
  for (let i = 0; i < 4; i++) pair(m, x + .1, 1.08, z - 1.35 + i * .9, -Math.PI / 2, SKATES[i % 3], 1);
  // cash register / tag tray
  m.box(.32, .14, .36, x - .15, 1.15, z + 1.62, P.black);
  m.box(.26, .1, .02, x - .12, 1.27, z + 1.62, P.navy);
  // cubbies on the west wall: 4 rows x 6 columns, each with a pair
  const cx = -c.W + .38, rows = 4, cols = 6, w = .82, h = .44, z0 = z - cols * w / 2;
  m.box(.6, rows * h + .1, cols * w + .06, cx, .2 + rows * h / 2, z, tint(P.tan, .75));
  for (let r = 0; r <= rows; r++) m.box(.62, .03, cols * w + .06, cx + .01, .2 + r * h, z, P.cream);
  for (let k = 0; k <= cols; k++) m.box(.62, rows * h, .03, cx + .01, .2 + rows * h / 2, z0 + k * w, P.cream);
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    if ((r * 5 + k * 3) % 7 === 0) continue; // some cubbies rented out
    const style = SKATES[(r + k) % 3];
    pair(m, cx + .02, .2 + r * h + .016, z0 + (k + .5) * w, -Math.PI / 2 + .1 * ((k % 2) - .5), style, .95);
    m.box(.01, .05, .12, cx + .315, .2 + r * h + .03, z0 + (k + .5) * w, P.sign); // size tag
  }
  contact(m, cx, z, .6, cols * w);
  // rental sign board above counter, with skate glyph strip
  m.box(.06, .55, 2.6, -c.W + .14, 2.85, z, P.navy);
  m.box(.065, .06, 2.4, -c.W + .15, 2.65, z, P.white);
  m.box(.065, .06, 2.4, -c.W + .15, 3.05, z, P.white);
  for (let i = 0; i < 5; i++) skate(m, -c.W + .2, 2.74, z - .9 + i * .45, Math.PI / 2 + .0, SKATES[(i + 1) % 3], .7);
  // operator's black/white badge on the south wall near the entry
  const bx = -3.1, by = 2.75, bz = c.S - .125;
  m.geometry(new THREE.CircleGeometry(.52, 32), P.black, M(bx, by, bz, 0, Math.PI));
  m.geometry(new THREE.RingGeometry(.4, .45, 32), P.white, M(bx, by, bz - .005, 0, Math.PI));
  skate(m, bx, by - .2, bz - .03, 0, { boot: P.white, wheel: P.white, sole: P.white }, 1.3);
  glow.geometry(new THREE.RingGeometry(.53, .56, 32), P.glow, M(bx, by, bz - .004, 0, Math.PI));
}

function lobby(m, c) {
  const bench = (x, z, w, d, h) => {
    m.box(w, .045, d, x, h, z, P.black);
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      m.beam([x + sx * (w / 2 - .1), h, z + sz * (d / 2 - .08)], [x + sx * (w / 2 - .14), 0, z + sz * (d / 2 - .06)], .016, .016, P.black, 6);
    contact(m, x, z, w, d);
  };
  bench(3.6, 10.45, 3.2, .62, .74);
  bench(5.05, 13.4, .62, 2.4, .46);
  pair(m, 4.2, .78, 10.4, .3, SKATES[2], 1);
  pair(m, 5.05, .49, 12.7, 1.6, SKATES[0], 1);
  m.box(.4, .28, .3, 2.9, .91, 10.45, tint(P.wheelPink, .8)); // dropped bag
  for (const [x, z] of [[2.25, 10.25], [-2.55, 15.65]]) {
    m.beam([x, 0, z], [x, .86, z], .25, .28, P.black, 14);
    m.beam([x, .86, z], [x, .9, z], .3, .3, tint(P.black, 1.4), 14);
    contact(m, x, z, .5, .5);
  }
  // coin lockers
  const lx = c.W - .34, lz = 13.8;
  m.box(.44, 1.8, 3.0, lx, .92, lz, P.locker);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) {
    m.box(.02, .54, .46, lx - .23, .3 + r * .6 + .27, lz - 1.25 + k * .5, tint(P.locker, 1.12));
    m.box(.03, .05, .04, lx - .245, .3 + r * .6 + .45, lz - 1.1 + k * .5, P.chrome);
  }
  m.box(.46, .1, 3.02, lx, .05, lz, P.black);
  contact(m, lx, lz, .44, 3.0);
}

function fans(m, c) {
  for (const [x, z, s] of [[c.W - .4, -3.2, -1], [-c.W + .4, -11.0, 1]]) {
    m.geometry(new THREE.CylinderGeometry(.24, .26, .04, 16), P.black, M(x, .02, z));
    m.beam([x, .04, z], [x, 1.0, z], .025, .02, P.steel, 8);
    m.beam([x + s * .02, 1.0, z], [x + s * .12, 1.2, z], .05, .05, P.black, 10);
    const hx = x + s * .2;
    m.geometry(new THREE.TorusGeometry(.3, .012, 6, 24), P.black, M(hx, 1.22, z, 0, Math.PI / 2));
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI;
      m.box(.012, .6, .006, hx, 1.22, z, P.black, a, Math.PI / 2);
    }
    for (let i = 0; i < 3; i++) m.box(.02, .09, .26, hx - s * .02, 1.22, z, P.fanBlade, i * 2.094);
    contact(m, x, z, .5, .5);
  }
}

export function buildRoller(layout) {
  const c = layout.roller, door = layout.doors[0];
  const body = new Mesher(), floor = new Mesher(), glass = new Mesher(), glow = new Mesher(), roof = new Mesher(), truss = new Mesher();
  const group = new THREE.Group();
  group.name = 'Skate-O-Rama roller rink';
  group.position.y = layout.levelY ?? 0;
  floors(floor, glow, c, layout.rink);
  envelope(body, glass, glow, c, door);
  ceiling(roof, c);
  trusses(truss, glow, c);
  hanging(truss, glow, c, group);
  barrier(body, c);
  rental(body, glow, c);
  lobby(body, c);
  fans(body, c);
  const add = (mesher, name, material) => {
    const mesh = new THREE.Mesh(mesher.build(), material);
    mesh.name = name;
    group.add(mesh);
  };
  add(body, 'interior-lit', new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 16, specular: 0x4a4f55 }));
  add(floor, 'Skate-O-Rama smooth rink floor', new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 45, specular: 0x52504a }));
  add(glass, 'Skate-O-Rama door glazing', new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide,
    transparent: true, opacity: .35, depthWrite: false, shininess: 80 }));
  add(glow, 'Skate-O-Rama globe lights', new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  add(roof, 'Skate-O-Rama cream ceiling', hideRoof(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide,
    emissive: 0xd8cfb8, emissiveIntensity: .35 }), c.wallHeight + .2));
  add(truss, 'Skate-O-Rama blue trusses and fans', hideRoof(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 22 }), c.wallHeight + .2));
  group.userData.rink = { ...layout.rink };
  group.userData.profile = 'roller';
  return group;
}
