import * as THREE from 'three';

// Roller rink at 813 Webster (5904, May 2026; 5590, July 2023; the back 5005): a white metal hall, and before its
// south gable a low entry section under its own shallow roof, white boards below and dark shakes above, with
// the lit sign over a centred double door. Heights from the LiDAR. The brick temple covers the west wall.

const FALLBACK_MAT = { PLAIN: 0, STONE: 3, METAL: 5, WOOD: 7, SHINGLE: 8, GLASS: 9, DOOR: 11, CONCRETE: 12, METALROOF: 13 };
const rgb = v => new THREE.Color(v).toArray();
const PAL = {
  skin: 0xe9ebe7, rib: 0xcdd1ce, shingle: 0x563a29, roof: 0xd3d5cf, low: 0x73767a, trim: 0xf3f4ef,
  door: 0xd3d7d8, glass: 0x2b3640, cream: 0xe9e4d2, ink: 0x26282b, red: 0xd8432f, blue: 0x24509a, box: 0x2c2e30, rear: 0xe6e1da, bare: 0x9c5342,
};
// 3x5 block glyphs (x, y, w, h) — chunky retro lettering built from quads.
const GLYPH = {
  S: [[0, 4, 3, 1], [0, 2, 1, 2], [1, 2, 2, 1], [2, 0, 1, 2], [0, 0, 2, 1]],
  K: [[0, 0, 1, 5], [1, 2, 1, 1], [2, 3, 1, 2], [2, 0, 1, 2]],
  A: [[0, 0, 1, 4], [2, 0, 1, 4], [0, 4, 3, 1], [1, 2, 1, 1]],
  T: [[0, 4, 3, 1], [1, 0, 1, 4]],
  E: [[0, 0, 1, 5], [1, 4, 2, 1], [1, 2, 1, 1], [1, 0, 2, 1]],
  O: [[0, 0, 1, 5], [2, 0, 1, 5], [1, 4, 1, 1], [1, 0, 1, 1]],
  R: [[0, 0, 1, 5], [1, 4, 2, 1], [2, 2, 1, 2], [1, 2, 1, 1], [2, 0, 1, 2]],
  M: [[0, 0, 1, 5], [2, 0, 1, 5], [1, 3, 1, 1]],
  P: [[0, 0, 1, 5], [1, 4, 2, 1], [2, 3, 1, 1], [1, 2, 2, 1]],
  I: [[1, 0, 1, 5]],
  N: [[0, 0, 1, 5], [2, 0, 1, 5], [1, 2, 1, 2]],
  G: [[0, 0, 1, 5], [1, 4, 2, 1], [1, 0, 2, 1], [2, 1, 1, 1]],
};
export const ROLLER_SIGN = 'SKATE O RAMA';

function heightFn(ground) {
  if (typeof ground === 'function') return ground;
  if (ground && typeof ground.terrainHeightAt === 'function') return (x, z) => ground.terrainHeightAt(x, z);
  const y = Number.isFinite(ground) ? ground : 0;
  return () => y;
}

// Front edge = the +z polygon edge (largest mean z).
function frontEdge(poly) {
  let best = null;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], m = (a[1] + b[1]) / 2;
    if (!best || m > best.m) best = { a: a[0] < b[0] ? a : b, b: a[0] < b[0] ? b : a, m };
  }
  return best;
}

export function buildRollerFront(buf, b, { ground, lod = 0, style = {}, mat = FALLBACK_MAT } = {}) {
  const poly = b?.poly;
  if (!Array.isArray(poly) || poly.length < 3) return 0;
  const M = { ...FALLBACK_MAT, ...mat }, P = { ...PAL, ...style };
  const near = !(lod === 'far' || lod >= 1);
  const h = heightFn(ground);
  const { a, b: e } = frontEdge(poly);
  const x0 = a[0], x1 = e[0], W = x1 - x0, xm = (x0 + x1) / 2;
  const zf = x => a[1] + (e[1] - a[1]) * (x - x0) / W;
  // Continue the gable to the rear of the hall and cover the side annex below.
  const zs = poly.map(p => p[1]), front = Math.min(a[1], e[1]);
  const zBack = Math.min(...zs);
  const y0 = Math.min(h(x0, a[1]), h(x1, e[1]), h(xm, zf(xm))) - .05;
  const E = y0 + .05 + (b.height ?? 4.3), R = y0 + .05 + (b.ridge ?? 6);
  // The entry section: how deep it is, and its shakes, eave and ridge.
  const deep = 1.85, shakes = y0 + 2.6, EL = y0 + 3.45, RL = y0 + 4.75;
  let tris = 0;

  const face = (pts, hex, m, up) => {
    const [p, q, r] = pts;
    const n = [(q[1]-p[1])*(r[2]-p[2])-(q[2]-p[2])*(r[1]-p[1]), (q[2]-p[2])*(r[0]-p[0])-(q[0]-p[0])*(r[2]-p[2]), (q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])];
    const w = n[0]*up[0] + n[1]*up[1] + n[2]*up[2] < 0 ? [...pts].reverse() : pts;
    const flat = Math.abs(n[1]) > Math.max(Math.abs(n[0]), Math.abs(n[2]));
    const uv = w.map(([x, y, z]) => flat ? [x, z] : [Math.abs(n[0]) > Math.abs(n[2]) ? z : x, y]);
    const c = rgb(hex);
    if (w.length <= 4) buf.face(w, c, m, uv);
    else for (let i = 1; i < w.length - 1; i++) buf.face([w[0], w[i], w[i + 1]], c, m, [uv[0], uv[i], uv[i + 1]]);
    tris += w.length - 2;
  };
  const P3 = (x, y, d) => [x, y, zf(x) + d];
  // Front-facing quad at depth d off the façade.
  const quad = (xa, xb, ya, yb, d, hex, m = M.PLAIN) =>
    face([P3(xa, ya, d), P3(xb, ya, d), P3(xb, yb, d), P3(xa, yb, d)], hex, m, [0, 0, 1]);
  // Projecting block: front, top, bottom and both ends.
  const block = (xa, xb, ya, yb, da, db, hex, m = M.PLAIN, ends = true) => {
    quad(xa, xb, ya, yb, db, hex, m);
    face([P3(xa, yb, da), P3(xb, yb, da), P3(xb, yb, db), P3(xa, yb, db)], hex, m, [0, 1, 0]);
    face([P3(xa, ya, da), P3(xb, ya, da), P3(xb, ya, db), P3(xa, ya, db)], hex, m, [0, -1, 0]);
    if (ends) for (const [x, s] of [[xa, -1], [xb, 1]])
      face([P3(x, ya, da), P3(x, ya, db), P3(x, yb, db), P3(x, yb, da)], hex, m, [s, 0, 0]);
  };

  // --- shell: the entry section, then the hall behind and above it ----------
  quad(x0, x1, y0, shakes, 0, P.skin, M.METAL);
  face([P3(x0, shakes, 0), P3(x1, shakes, 0), P3(x1, EL, 0), P3(xm, RL, 0), P3(x0, EL, 0)], P.shingle, M.SHINGLE, [0, 0, 1]);
  face([P3(x0, EL - .2, -deep), P3(x1, EL - .2, -deep), P3(x1, E, -deep), P3(xm, R, -deep), P3(x0, E, -deep)], P.skin, M.METAL, [0, 0, 1]);
  const zr = zBack;
  for (const s of [-1, 1]) {
    const w = s < 0 ? x0 : x1, xe = w + s * .25, ye = E - .12, yl = EL - .1;
    face([P3(xe, yl, .45), P3(xm, RL + .06, .45), P3(xm, RL + .06, -deep), P3(xe, yl, -deep)], P.low, M.SHINGLE, [0, 1, 0]);
    face([P3(xe, ye, .15 - deep), P3(xm, R + .08, .15 - deep), [xm, R + .08, zr - .2], [xe, ye, zr - .2]], P.roof, M.METALROOF, [0, 1, 0]);
    // Both long walls, the shakes carried round the entry section.
    face([P3(w, y0, 0), P3(w, y0, -deep), P3(w, shakes, -deep), P3(w, shakes, 0)], P.skin, M.METAL, [s, 0, 0]);
    face([P3(w, shakes, 0), P3(w, shakes, -deep), P3(w, EL, -deep), P3(w, EL, 0)], P.shingle, M.SHINGLE, [s, 0, 0]);
    face([P3(w, y0, -deep), [w, y0, zr], [w, E, zr], P3(w, E, -deep)], P.skin, M.METAL, [s, 0, 0]);
  }
  // The rear gable is old brick under flaking white paint (5005, May 2026).
  face([[x0, y0, zr], [x1, y0, zr], [x1, E, zr], [xm, R, zr], [x0, E, zr]], P.rear, M.BRICK, [0, 0, -1]);
  const left = Math.min(...poly.map(p=>p[0])), step = Math.max(...zs.filter(z=>z<front-3));
  if (left < x0 && step > zr) {
    const top = E-.45;
    face([[left,top,zr],[x0,top,zr],[x0,top,step],[left,top,step]],P.roof,M.METALROOF,[0,1,0]);
    for (const z of [zr,step]) face([[left,y0,z],[x0,y0,z],[x0,top,z],[left,top,z]],P.skin,M.METAL,[0,0,z===zr?-1:1]);
    face([[left,y0,zr],[left,y0,step],[left,top,step],[left,top,zr]],P.skin,M.METAL,[-1,0,0]);
  }
  if (!near) return tris;
  for (const [a, b, lo, hi] of [[x1 - .75, x1 - .05, .5, 3.9], [x1 - 1.3, x1 - .75, .9, 1.7], [x1 - 6.2, x1 - 2.6, .1, .55], [x1 - 9.4, x1 - 5.6, .75, 1.25], [x1 - 12.6, x1 - 9.8, .35, .8], [x1 - 4.3, x1 - 3.2, 2.1, 2.45], [x1 - 11.2, x1 - 10.1, 2.5, 2.8]])
    face([[a, y0 + lo, zr - .02], [b, y0 + lo, zr - .02], [b, y0 + hi, zr - .02], [a, y0 + hi, zr - .02]], P.bare, M.BRICK, [0, 0, -1]);

  // --- boards, trim and gutters -------------------------------------------
  for (let x = x0 + .3; x < x1 - .1; x += .45) {
    if (Math.abs(x - xm) < 1.25) continue;                // keep the door bay clean
    block(x - .015, x + .015, y0 + .1, shakes - .02, 0, .035, P.rib, M.METAL, false);
  }
  block(x0, x1, shakes - .05, shakes + .04, 0, .06, P.trim);
  for (const s of [-1, 1]) {                                          // white rakes, low and high
    const xe = s < 0 ? x0 - .25 : x1 + .25;
    for (const [e, k, d] of [[EL - .1, RL + .06, .46], [E - .12, R + .08, .16 - deep]])
      face([P3(xe, e, d), P3(xm, k, d), P3(xm, k - .17, d), P3(xe, e - .17, d)], P.trim, M.PLAIN, [0, 0, 1]);
  }
  for (let x = x0 + .5; x < x1; x += .9) { const top = E + (R - E) * (1 - Math.abs(x - xm) / (W / 2)) - .16, low = EL + (RL - EL) * (1 - Math.abs(x - xm) / (W / 2)); quad(x - .015, x + .015, low, top, .035 - deep, P.rib, M.METAL); }
  block(x0, x0 + .12, y0, shakes, 0, .09, P.trim); block(x1 - .12, x1, y0, shakes, 0, .09, P.trim);
  quad(xm - .32, xm + .32, RL - .52, RL - .22, .05, P.box);          // shaded gable tip behind the sign

  // --- double door, the ticket window west of it and a mailbox ------------
  const dw = .92, dh = 2.25, dy = y0 + .06;
  block(xm - dw - .12, xm + dw + .12, dy - .02, dy + dh + .12, 0, .07, P.trim);
  for (const s of [-1, 1]) {
    const xa = s < 0 ? xm - dw : xm + .02, xb = s < 0 ? xm - .02 : xm + dw;
    quad(xa, xb, dy, dy + dh, .1, P.door, M.DOOR);
    quad(xa + .14, xb - .14, dy + 1.1, dy + dh - .16, .135, P.glass, M.GLASS);
    quad(xa + .14, xb - .14, dy + .14, dy + .88, .135, P.trim);
    block(s < 0 ? xb - .1 : xa + .04, s < 0 ? xb - .04 : xa + .1, dy + .95, dy + 1.15, .1, .16, P.box, M.METAL);
  }
  block(xm - 2.42, xm - 1.24, dy + 1.0, dy + 2.3, 0, .06, P.trim);
  quad(xm - 2.31, xm - 1.35, dy + 1.12, dy + 2.18, .095, P.glass, M.GLASS);
  block(xm - 2.5, xm - 1.22, dy + .94, dy + 1.02, 0, .12, P.trim);
  block(xm + 1.3, xm + 1.72, dy + 1.38, dy + 1.66, 0, .16, P.box, M.METAL);

  // --- the sign: a cream cabinet, the drink maker's panel over the rink's name
  const text = (put, words, u0, y, w, h, hex) => {
    const units = [...words].reduce((n, c) => n + (c === ' ' ? 2 : 4), -1), u = w / units, v = h / 5;
    let at = u0;
    for (const c of words) {
      if (c === ' ') { at += 2 * u; continue; }
      for (const [gx, gy, gw, gh] of GLYPH[c]) put(at + gx * u, at + (gx + gw) * u, y + gy * v, y + (gy + gh) * v, hex);
      at += 4 * u;
    }
  };
  const sx = xm - 1.02, sy = y0 + 2.74, sign = d => (xa, xb, ya, yb, hex) => quad(xa, xb, ya, yb, d, hex);
  block(sx, sx + 2.04, sy, sy + 1.68, 0, .3, P.cream, M.METAL);
  quad(sx + .08, sx + 1.96, sy + .06, sy + .56, .335, P.trim);
  quad(sx + .08, sx + 1.96, sy + .66, sy + 1.6, .335, P.trim);
  text(sign(.37), ROLLER_SIGN, sx + .16, sy + .14, 1.72, .26, P.ink);
  text(sign(.37), 'PEPSI', sx + .4, sy + 1.2, 1.36, .3, P.blue);
  quad(sx + .3, sx + 1.36, sy + .76, sy + 1.12, .37, P.red);
  const disc = (from, to, hex) => { const p = [P3(sx + 1.56, sy + .94, .37)], q = []; for (let i = 0; i <= 6; i++) { const t = from + (to - from) * i / 6; q.push(P3(sx + 1.56 + .22 * Math.cos(t), sy + .94 + .2 * Math.sin(t), .37)); } for (let i = 0; i < 6; i++) face([p[0], q[i], q[i + 1]], hex, M.PLAIN, [0, 0, 1]); };
  disc(.25, Math.PI - .25, P.red); disc(Math.PI + .25, 2 * Math.PI - .25, P.blue);

  // --- the alley side: a board with the rink's trade and a boarded bay ------
  const side = (za, zb, ya, yb, d, hex, m = M.PLAIN) => face([[x1 + d, ya, za], [x1 + d, ya, zb], [x1 + d, yb, zb], [x1 + d, yb, za]], hex, m, [1, 0, 0]);
  const zs0 = e[1] - deep - .25;
  side(zs0, zs0 - 1.75, y0 + 1.95, y0 + 3.25, .04, P.trim);
  const board = (za, zb, ya, yb, hex) => side(zs0 - za, zs0 - zb, ya, yb, .075, hex);
  text(board, 'SKATING', .15, y0 + 2.56, 1.45, .3, P.red);
  text(board, 'RINK', .5, y0 + 2.14, .75, .3, P.red);
  board(.2, 1.55, y0 + 2.98, y0 + 3.1, P.blue);
  side(zs0 - 2, zs0 - 3.2, y0 + 1.5, y0 + 3.25, .04, P.trim); for (let k = 1; k < 4; k++) side(zs0 - 2, zs0 - 3.2, y0 + 1.5 + k * .43, y0 + 1.52 + k * .43, .075, P.rib);
  return tris;
}
