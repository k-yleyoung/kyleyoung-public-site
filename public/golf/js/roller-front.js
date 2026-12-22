import * as THREE from 'three';

// Roller rink at 813 Webster (rollers1): mid-century pale metal-skinned gable
// end facing +z, brown shingled gable top, pale standing-seam roof, a retro
// marquee over a centred double door and a chase-lit "SKATE O RAMA" board.
// Original low-poly geometry; the brick neighbour covers the west wall.

const FALLBACK_MAT = { PLAIN: 0, STONE: 3, METAL: 5, WOOD: 7, SHINGLE: 8, GLASS: 9, DOOR: 11, CONCRETE: 12, METALROOF: 13 };
const rgb = v => new THREE.Color(v).toArray();
const PAL = {
  skin: 0xdcdcd2, rib: 0xc6c8c0, shingle: 0x6b4a33, roof: 0xd3d5cf, trim: 0xf2efe4, base: 0x9a968c,
  door: 0xe1e2dd, glass: 0x2b3640, marquee: 0xe9e2cc, board: 0x435a75, letter: 0xfff3d2, bulb: 0xffe7a3, under: 0x3a3a3a, rear: 0xe6e1da, bare: 0x9c5342,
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
  const gableY = x => E + (R - E) * (1 - Math.abs(x - xm) / (W / 2));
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

  // --- shell: metal-skinned end wall, shingled gable, pale metal roof -------
  const band = E - .35;                                   // shingles start just under the eave line
  quad(x0, x1, y0, band, 0, P.skin, M.METAL);
  face([P3(x0, band, .01), P3(x1, band, .01), P3(x1, E, .01), P3(xm, R, .01), P3(x0, E, .01)], P.shingle, M.SHINGLE, [0, 0, 1]);
  const ov = .35, zr = zBack;
  for (const s of [-1, 1]) {
    const xe = s < 0 ? x0 - .25 : x1 + .25, ye = E - .12;
    face([[xe, ye, zf(xe) + ov], [xm, R + .08, zf(xm) + ov], [xm, R + .08, zr - .2], [xe, ye, zr - .2]], P.roof, M.METALROOF, [0, 1, 0]);
  }
  // Close both alley walls and the rear gable.
  face([[x0, y0, a[1]], [x0, y0, zr], [x0, E, zr], [x0, E, a[1]]], P.skin, M.METAL, [-1, 0, 0]);
  face([[x1, y0, e[1]], [x1, y0, zr], [x1, E, zr], [x1, E, e[1]]], P.skin, M.METAL, [1, 0, 0]);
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

  // --- metal skin detail --------------------------------------------------
  for (let x = x0 + .3; x < x1 - .1; x += .45) {
    if (Math.abs(x - xm) < 1.25) continue;                // keep the door bay clean
    block(x - .025, x + .025, y0 + .3, band - .02, 0, .035, P.rib, M.METAL, false);
  }
  block(x0, x1, y0, y0 + .32, 0, .06, P.base, M.CONCRETE);           // concrete base course
  block(x0, x1, band - .06, band + .04, 0, .08, P.trim, M.PLAIN);    // flashing at shingle line
  for (const s of [-1, 1]) {                                          // rake trim along gable edge
    const xe = s < 0 ? x0 : x1;
    face([P3(xe, E, .12), P3(xm, R, .12), P3(xm, R - .18, .12), P3(xe, E - .18, .12)], P.trim, M.PLAIN, [0, 0, 1]);
  }
  block(x0, x0 + .14, y0, band, 0, .1, P.trim); block(x1 - .14, x1, y0, band, 0, .1, P.trim);
  // Small gable vent in the shingles.
  quad(xm - .45, xm + .45, gableY(xm) - 1.1, gableY(xm) - .7, .04, P.trim);
  for (let i = 0; i < 4; i++) quad(xm - .38, xm + .38, gableY(xm) - 1.06 + i * .09, gableY(xm) - 1.02 + i * .09, .06, P.under);

  // --- centred double door ------------------------------------------------
  const dw = .92, dh = 2.25, dy = y0 + .06;
  block(xm - dw - .12, xm + dw + .12, dy - .02, dy + dh + .12, 0, .07, P.trim);
  for (const s of [-1, 1]) {
    const xa = s < 0 ? xm - dw : xm + .02, xb = s < 0 ? xm - .02 : xm + dw;
    quad(xa, xb, dy, dy + dh, .08, P.door, M.DOOR);
    quad(xa + .14, xb - .14, dy + 1.05, dy + dh - .18, .09, P.glass, M.GLASS);
    block(s < 0 ? xb - .1 : xa + .04, s < 0 ? xb - .04 : xa + .1, dy + .9, dy + 1.25, .09, .14, P.letter, M.METAL);
  }
  // Ticket window east of the doors.
  block(xm + 1.9, xm + 2.9, dy + .9, dy + 2.0, 0, .06, P.trim);
  quad(xm + 2.0, xm + 2.8, dy + 1.0, dy + 1.9, .07, P.glass, M.GLASS);

  // --- marquee canopy and sign board ----------------------------------------
  const mw = 2.6, my = dy + dh + .3, md = 1.5;
  block(xm - mw, xm + mw, my, my + .42, 0, md, P.marquee, M.METAL);
  quad(xm - mw + .05, xm + mw - .05, my + .08, my + .34, md + .01, P.board, M.PLAIN);
  face([P3(xm - mw, my - .01, .02), P3(xm + mw, my - .01, .02), P3(xm + mw, my - .01, md), P3(xm - mw, my - .01, md)], P.under, M.PLAIN, [0, -1, 0]);
  for (let x = xm - mw + .3; x < xm + mw - .1; x += .45)            // soffit bulbs
    block(x - .05, x + .05, my - .08, my - .01, md - .3, md - .2, P.bulb, M.PLAIN, false);
  const bw = 3.3, by = my + .5, bh = 1.2;                          // board rises into the gable
  block(xm - bw, xm + bw, by, by + bh, 0, .22, P.board, M.METAL);
  block(xm - bw - .08, xm + bw + .08, by + bh, by + bh + .08, 0, .26, P.trim);
  for (let i = 0; i <= 22; i++) {                                     // chase lights on the board edge
    const x = xm - bw + .12 + i * (2 * bw - .24) / 22;
    quad(x - .045, x + .045, by + .05, by + .14, .23, P.bulb);
    quad(x - .045, x + .045, by + bh - .14, by + bh - .05, .23, P.bulb);
  }
  const units = [...ROLLER_SIGN].reduce((s, c) => s + (c === ' ' ? 2 : 4), -1);
  const u = Math.min((2 * bw - .6) / units, (bh - .4) / 5), lh = 5 * u;
  let cx = xm - units * u / 2;
  for (const c of ROLLER_SIGN) {
    if (c === ' ') { cx += 2 * u; continue; }
    for (const [gx, gy, gw, gh] of GLYPH[c])
      quad(cx + gx * u, cx + (gx + gw) * u, by + (bh - lh) / 2 + gy * u, by + (bh - lh) / 2 + (gy + gh) * u, .23, P.letter);
    cx += 4 * u;
  }
  return tris;
}
