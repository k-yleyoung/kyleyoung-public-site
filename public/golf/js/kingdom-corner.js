import * as THREE from 'three';
import { MAT } from './houses.js';

// Locust & Webster streetscape around Kingdom Coffee and the 1887 bank front
// (Street View 2174-2178). Original low-poly geometry, merged into the street
// buffer. Every piece is grounded per-vertex so it follows the block's grade.

const rgb = v => new THREE.Color(v).toArray();
const C = {
  paint: rgb('#f1efe6'), blue: rgb('#2f63b8'), concrete: rgb('#c9c3b6'), cap: rgb('#ddd7ca'),
  iron: rgb('#1d1f22'), seat: rgb('#3a3634'), brick: rgb('#8c4a3a'), mortar: rgb('#b79e88'),
  copper: rgb('#c8783a'), heart: rgb('#b8462f'), stone: rgb('#cfc8bb'), soil: rgb('#4a3626'),
  leaf: rgb('#4f7a35'), bloom: rgb('#c9567a'), pot: rgb('#6b6560'), lid: rgb('#2b2b2b'),
};

import { KINGDOM_ANCHOR, KINGDOM_FIXTURES, COUNTER_D, patioCounters } from './webster-square.js';
Object.assign(C, { tin: rgb('#d9dcd8'), rib: rgb('#bfc4c1'), wood: rgb('#8a6446'), bulb: rgb('#fff1b8') });
export { KINGDOM_ANCHOR, KINGDOM_FIXTURES };

export function fixtureCentre(f) {
  if (f.kind === 'patio') return { x: (f.x0 + f.x1) / 2, z: (f.z0 + f.z1) / 2 };
  if (f.kind === 'crossing') {
    const a = (f.a0 + f.a1) / 2;
    return f.axis === 'x' ? { x: a, z: f.c } : { x: f.c, z: a };
  }
  return { x: f.x, z: f.z };
}

export function planKingdomCorner(course, add) {
  const ids = new Set((course?.buildings ?? []).map(b => b.id));
  if (!ids.has(KINGDOM_ANCHOR.kingdom) || !ids.has(KINGDOM_ANCHOR.bank)) return 0;
  for (const f of KINGDOM_FIXTURES) add({ type: 'kingdom-corner', ...f, ...fixtureCentre(f) });
  return KINGDOM_FIXTURES.length;
}

// --- geometry helpers --------------------------------------------------------
function face(buf, pts, colour, mat, up) {
  // Orient so the normal agrees with `up` (outward hint); robust to caller order.
  const [a, b, c] = pts;
  const n = [(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]), (b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]), (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])];
  const flip = n[0]*up[0] + n[1]*up[1] + n[2]*up[2] < 0;
  const world = flip ? [...pts].reverse() : pts;
  // UVs in metres keep the brick courses continuous on all four pier faces.
  const uv = mat === MAT.PLAIN ? undefined : world.map(([x, y, z]) =>
    Math.abs(n[1]) > Math.max(Math.abs(n[0]), Math.abs(n[2])) ? [x, z] :
    [Math.abs(n[0]) > Math.abs(n[2]) ? z : x, y]);
  buf.face(world, colour, mat, uv);
}

function ground(world) {
  const h = (x, z) => world.terrainHeightAt(x, z);
  return { h, base: (pts) => Math.min(...pts.map(([x, z]) => h(x, z))) };
}

// Oriented box; base sinks 6 cm below the lowest corner so slopes never show a gap.
function box(buf, g, x, z, w, d, y0, hgt, yaw, colour, mat = MAT.PLAIN, { top = true, absolute = false } = {}) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const corner = (u, v) => [x + u*c + v*s, z - u*s + v*c];
  const foot = [corner(-w/2, -d/2), corner(w/2, -d/2), corner(w/2, d/2), corner(-w/2, d/2)];
  const b = absolute ? y0 : g.base(foot) + y0 - .06;
  const t = b + hgt + (absolute ? 0 : .06);
  for (let i = 0; i < 4; i++) {
    const [p, q] = [foot[i], foot[(i + 1) % 4]];
    const out = [(p[0] + q[0]) / 2 - x, 0, (p[1] + q[1]) / 2 - z];
    face(buf, [[p[0], b, p[1]], [q[0], b, q[1]], [q[0], t, q[1]], [p[0], t, p[1]]], colour, mat, out);
  }
  if (top) face(buf, foot.map(([px, pz]) => [px, t, pz]), colour, mat, [0, 1, 0]);
  return t;
}

function cylinder(buf, x, z, r0, r1, y0, y1, colour, mat = MAT.PLAIN, n = 8, cap = true) {
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2;
    const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    face(buf, [[x+ca*r0, y0, z+sa*r0], [x+cb*r0, y0, z+sb*r0], [x+cb*r1, y1, z+sb*r1], [x+ca*r1, y1, z+sa*r1]],
      colour, mat, [ca + cb, 0, sa + sb]);
    if (cap) face(buf, [[x, y1, z], [x+ca*r1, y1, z+sa*r1], [x+cb*r1, y1, z+sb*r1]], colour, mat, [0, 1, 0]);
  }
}

function sphere(buf, x, y, z, r, colour, mat = MAT.STONE, lat = 5, lon = 8) {
  const p = (i, j) => {
    const t = i / lat * Math.PI, f = j / lon * Math.PI * 2;
    return [x + r*Math.sin(t)*Math.cos(f), y + r*Math.cos(t), z + r*Math.sin(t)*Math.sin(f)];
  };
  for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
    const q = [p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)];
    const m = q.reduce((s, v) => [s[0] + v[0] - x, s[1] + v[1] - y, s[2] + v[2] - z], [0, 0, 0]);
    face(buf, i === 0 ? [q[0], q[2], q[3]] : i === lat - 1 ? [q[0], q[1], q[2]] : q, colour, mat, m);
  }
}

// Road paint: follows the grade per vertex, lifted clear of pavement to avoid z-fighting.
// The asphalt mesh sits 7 cm above terrain and sidewalk slabs at 8.9 cm.
const PAINT_LIFT = .115;
function decal(buf, g, quad, colour, lift = PAINT_LIFT) {
  face(buf, quad.map(([x, z]) => [x, g.h(x, z) + lift, z]), colour, MAT.PLAIN, [0, 1, 0]);
}

// --- fixtures ----------------------------------------------------------------
function patio(buf, g, f) {
  // Two light corrugated-metal bar counters flank a clear walk to the centred
  // door (kc5/kc9); short cast-stone returns close the sides.
  const { x0, x1, z0, z1 } = f, wall = .17, h = .82;
  box(buf, g, x0, (z0 + z1) / 2, wall, z1 - z0, 0, h, 0, C.concrete, MAT.STONE);
  box(buf, g, x1, z0 + .45, wall, .9, 0, h, 0, C.concrete, MAT.STONE);
  const cz = z1 - COUNTER_D / 2, H = 1.02;
  for (const [a, b] of patioCounters(f)) {
    const w = b - a, mx = (a + b) / 2;
    box(buf, g, mx, cz, w, COUNTER_D - .06, 0, H, 0, C.tin, MAT.METAL);
    // Vertical corrugation ribs on the street face read in low light.
    for (let x = a + .06; x < b - .04; x += .11)
      box(buf, g, x, z1 - .025, .035, .03, .06, H - .1, 0, C.rib, MAT.METAL, { top: false });
    box(buf, g, mx, cz - .03, w + .08, COUNTER_D + .06, H, .05, 0, C.wood, MAT.WOOD);
    // Backless stools on the patio side of each counter.
    for (let x = a + .35; x < b - .2; x += .62) {
      const sz = cz - .55, sy = g.h(x, sz);
      for (const [ox, oz] of [[-.12, -.12], [.12, -.12], [.12, .12], [-.12, .12]])
        cylinder(buf, x + ox, sz + oz, .014, .014, sy - .02, sy + .72, C.iron, MAT.METAL, 4, false);
      cylinder(buf, x, sz, .17, .17, sy + .72, sy + .77, C.seat, MAT.PLAIN, 8);
    }
  }
  // Festoon lights: two posts at the counter ends, a sagging run across the
  // front and two runs back to the façade, with warm bulbs every ~40 cm.
  const top = 2.75, posts = [[x0 + .09, z1 - .05], [x1 - .09, z1 - .05]];
  for (const [px, pz] of posts) box(buf, g, px, pz, .07, .07, 0, top, 0, C.iron, MAT.METAL);
  const yAt = (x, z) => Math.max(g.h(x0, z1), g.h(x1, z1)) + top;
  const runs = [posts, [posts[0], [x0 + .3, z0 + .14]], [posts[1], [x1 - .3, z0 + .14]], [[x0 + .3, z0 + .14], [x1 - .3, z0 + .14]]];
  for (const [[ax, az], [bx, bz]] of runs) {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(3, Math.round(len / .4));
    const pt = t => [ax + (bx - ax) * t, yAt(ax, az) - .05 - Math.sin(Math.PI * t) * .32 * len / 5, az + (bz - az) * t];
    for (let i = 0; i < n; i++) {
      const p = pt(i / n), q = pt((i + 1) / n), yaw = Math.atan2(-(q[2] - p[2]), q[0] - p[0]);
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
      box(buf, g, m[0], m[2], Math.hypot(q[0] - p[0], q[2] - p[2]), .012, m[1], .012, yaw, C.iron, MAT.PLAIN, { absolute: true, top: false });
      if (i) box(buf, g, p[0], p[2], .06, .06, p[1] - .11, .09, 0, C.bulb, MAT.PLAIN, { absolute: true });
    }
  }
}

function bin(buf, g, f) {
  const y = g.h(f.x, f.z);
  cylinder(buf, f.x, f.z, .29, .31, y - .04, y + .92, C.iron, MAT.METAL, 10);
  cylinder(buf, f.x, f.z, .33, .33, y + .92, y + .99, C.lid, MAT.METAL, 10);
  for (let i = 0; i < 10; i++) { // vertical slats read as the slatted steel receptacle
    const a = i / 10 * Math.PI * 2;
    box(buf, g, f.x + Math.cos(a) * .312, f.z + Math.sin(a) * .312, .035, .02, y + .08, .78, -a, C.lid, MAT.METAL, { absolute: true, top: false });
  }
}

function planter(buf, g, f) {
  const y = g.h(f.x, f.z);
  cylinder(buf, f.x, f.z, .2, .27, y - .03, y + .48, C.pot, MAT.STONE, 10, false);
  cylinder(buf, f.x, f.z, .25, .25, y + .42, y + .44, C.soil, MAT.GRAVEL, 10);
  sphere(buf, f.x, y + .62, f.z, .26, C.leaf, MAT.PLAIN, 4, 7);
  sphere(buf, f.x + .1, y + .74, f.z - .05, .12, C.bloom, MAT.PLAIN, 3, 6);
}

function crossing(buf, g, f) {
  // The Webster photos show paired light bars at the crosswalk.
  const P = f.axis === 'x' ? (a, c) => [a, c] : (a, c) => [c, a];
  const { a0, a1, c, half } = f;
  for (const s of [-1, 1]) {
    const e0 = c + s * half, e1 = c + s * (half - .2);
    decal(buf, g, [P(a0, e0), P(a1, e0), P(a1, e1), P(a0, e1)], C.paint);
  }

}

function accessible(buf, g, f) {
  // Blue stall outline and hatched access aisle beside it, plus a simplified wheel pictogram.
  const { x, z, w, d } = f, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, t = .1;
  for (const q of [[x0, z0, x0 + t, z1], [x1 - t, z0, x1, z1], [x0, z0, x1, z0 + t]])
    decal(buf, g, [[q[0], q[1]], [q[2], q[1]], [q[2], q[3]], [q[0], q[3]]], C.blue);
  for (let k = 0; k < 6; k++) {
    const za = z0 + .5 + k * .75;
    decal(buf, g, [[x0 + t, za], [x0 + t, za + .14], [x1 - t, za + .52], [x1 - t, za + .38]], C.blue, PAINT_LIFT - .004);
  }
  // Pictogram in the neighbouring stall: blue square, white ring.
  const px = 229.58, pz = z + .8, r = .35;
  decal(buf, g, [[px - .62, pz - .62], [px + .62, pz - .62], [px + .62, pz + .62], [px - .62, pz + .62]], C.blue, PAINT_LIFT - .004);
  const mark = (pts) => decal(buf,g,pts.map(([u,v])=>[px+u,pz+v]),C.paint);
  const P = (a,rad) => [-.13+Math.cos(a)*rad,.14+Math.sin(a)*rad];
  for (let i=0; i<13; i++) {
    const a=.31+i*.39, b=a+.39;
    mark([P(a,r),P(b,r),P(b,r-.082),P(a,r-.082)]);
  }
  mark([[-.21,-.26],[-.1,-.26],[-.04,.035],[-.14,.035]]);
  mark([[-.14,.035],[.245,.035],[.205,-.07],[-.14,-.07]]);
  mark([[.205,-.07],[.365,.29],[.28,.33],[.15,.035]]);
  mark([[.28,.33],[.51,.245],[.47,.16],[.27,.245]]);
  mark(Array.from({length:10},(_,i)=>[-.18+.115*Math.cos(i*Math.PI/5),-.4+.115*Math.sin(i*Math.PI/5)]));
}

function artCourt(buf, g, f) {
  const { x, z } = f;
  // Brick gate piers with a wrought arch, facing Webster.
  const piers = [[x + 3.6, z + 2.4], [x + 6.4, z + 2.4]];
  let topY = 0;
  for (const [px, pz] of piers) {
    topY = Math.max(topY, box(buf, g, px, pz, .72, .72, 0, 1.55, 0, C.brick, MAT.BRICK));
    box(buf, g, px, pz, .84, .84, 1.55, .1, 0, C.cap, MAT.STONE);
  }
  const ax = (piers[0][0] + piers[1][0]) / 2, span = (piers[1][0] - piers[0][0]) / 2 - .3;
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI, b = (i + 1) / 10 * Math.PI, y = topY + .1;
    const p = t => [ax - Math.cos(t) * span, y + Math.sin(t) * 1.05];
    const [[u0, v0], [u1, v1]] = [p(a), p(b)];
    for (const off of [-.04, .04])
      face(buf, [[u0, v0, z + 2.4 + off], [u1, v1, z + 2.4 + off], [u1, v1 + .07, z + 2.4 + off], [u0, v0 + .07, z + 2.4 + off]], C.iron, MAT.METAL, [0, 0, off]);
  }
  // Ring sculpture with heart: torus-like segmented ring standing upright, facing south.
  const gy = g.h(x, z), R = .95, r = .22, cy = gy + R + r + .05;
  box(buf, g, x, z, 1.1, .6, 0, .12, 0, C.stone, MAT.STONE);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2, b = (i + 1) / 16 * Math.PI * 2;
    for (let j = 0; j < 6; j++) {
      const s = j / 6 * Math.PI * 2, t = (j + 1) / 6 * Math.PI * 2;
      const v = (ang, tub) => [x + Math.cos(ang) * (R + Math.cos(tub) * r), cy + Math.sin(ang) * (R + Math.cos(tub) * r), z + Math.sin(tub) * r];
      const q = [v(a, s), v(b, s), v(b, t), v(a, t)];
      const m = [Math.cos(a) * Math.cos(s), Math.sin(a) * Math.cos(s), Math.sin(s)];
      face(buf, q, C.copper, MAT.METAL, m);
    }
  }
  const heart = [[0, -.42], [.36, -.02], [.36, .2], [.2, .32], [0, .18], [-.2, .32], [-.36, .2], [-.36, -.02]];
  for (const side of [-1, 1]) {
    const zz = z + side * .08;
    for (let i = 1; i < heart.length - 1; i++)
      face(buf, [heart[0], heart[i], heart[i + 1]].map(([u, w]) => [x + u, cy + w, zz]), C.heart, MAT.METAL, [0, 0, side]);
  }
  // Stone spheres along the court edge and a raised brick-edged bed.
  for (const dx of [-3.4, -1.6, 1.6]) {
    const sx = x + dx, sz = z + 3.1;
    sphere(buf, sx, g.h(sx, sz) + .36, sz, .42, C.stone);
  }
  box(buf, g, x - 3.0, z + 1.1, 2.4, .9, 0, .34, 0, C.brick, MAT.BRICK);
  box(buf, g, x - 3.0, z + 1.1, 2.2, .7, .3, .06, 0, C.soil, MAT.GRAVEL);
  for (const dx of [-.7, 0, .7]) sphere(buf, x - 3.0 + dx, g.h(x - 3 + dx, z + 1.1) + .52, z + 1.1, .2, dx ? C.leaf : C.bloom, MAT.PLAIN, 3, 6);
  // Bench facing the sculpture.
  const bx = x + 1.6, bz = z + 1.4;
  for (const dx of [-.7, .7]) box(buf, g, bx + dx, bz, .06, .42, 0, .43, 0, C.iron, MAT.METAL);
  box(buf, g, bx, bz, 1.6, .42, .43, .05, 0, C.seat);
  box(buf, g, bx, bz + .2, 1.6, .05, .5, .38, 0, C.seat);
}

const BUILD = { patio, bin, planter, crossing, accessible, 'art-court': artCourt };

export function buildKingdomCornerDetail(buf, world, item) {
  const fn = BUILD[item.kind];
  if (!fn || typeof world?.terrainHeightAt !== 'function') return false;
  fn(buf, ground(world), item);
  return true;
}
