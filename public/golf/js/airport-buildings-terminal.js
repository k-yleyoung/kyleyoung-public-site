// Terminal / FBO building, picnic shelter, entrance sign wall and the F-105 gate guard at Chillicothe Municipal
// Airport. Pure geometry on Geo writers (see airport-buildings-geo.js); lettering is requested through `signs`.
//
// References: airport-data.com AP43197 (terminal SW wall and shelter, Aug 2017), AP43198 (sign and jet, Aug 2017),
// 0.15 m leaf-off orthophoto (roof outline, shelter roof, sign V and jet shadow).

import { hex, tint, yawFor } from './airport-buildings-geo.js';
import { ENTRANCE } from './airport-buildings-data.js';
import { wallPack, walkDoor } from './airport-buildings-hangars.js';

const BRICK = -1; // surface codes understood by the airport material (negative rib pitch)
const SHINGLE = -2;
const BLOCK = -3;

const BLINDS = -6;

const brick = hex(0x95583d);
const shingles = hex(0x51463d);
const bronze = hex(0x3b3128);
const glass = hex(0x34424d);
const concrete = hex(0xaaa79f);
const LAMP = hex(0xfff1d6, 6.5);
const WARM = hex(0xffd49a, 0.5);
const BLIND = hex(0xffe2b8, 0.28);

/** Hip roof over a local rectangle; ridge along the longer side. Overhang `over`, pitch rise/run. */
export function hipRoof(g, x0, x1, z0, z1, eave, pitch, col, over = 0.5, gutter = null) {
  const X0 = x0 - over, X1 = x1 + over, Z0 = z0 - over, Z1 = z1 + over;
  const ye = eave - over * pitch;
  const w = X1 - X0, d = Z1 - Z0;
  const inset = Math.min(w, d) / 2;
  const top = ye + inset * pitch;
  const cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
  let r0, r1;
  if (w >= d) { r0 = [X0 + inset, top, cz]; r1 = [X1 - inset, top, cz]; }
  else { r0 = [cx, top, Z0 + inset]; r1 = [cx, top, Z1 - inset]; }
  const A = [X0, ye, Z0], B = [X1, ye, Z0], C = [X1, ye, Z1], D = [X0, ye, Z1];
  g.finish(SHINGLE, 0.3, 0.08);
  if (w >= d) {
    g.quad(A, B, r1, r0, col, [0, 1, -1]);
    g.quad(D, C, r1, r0, col, [0, 1, 1]);
    g.tri(A, D, r0, col, [-1, 1, 0]);
    g.tri(B, C, r1, col, [1, 1, 0]);
  } else {
    g.quad(A, D, r1, r0, col, [-1, 1, 0]);
    g.quad(B, C, r1, r0, col, [1, 1, 0]);
    g.tri(A, B, r0, col, [0, 1, -1]);
    g.tri(D, C, r1, col, [0, 1, 1]);
  }
  // soffit
  g.finish(0, 0.15, 0.05).quad([X0, ye - 0.02, Z0], [X1, ye - 0.02, Z0], [X1, ye - 0.02, Z1], [X0, ye - 0.02, Z1], hex(0x6b5a4a), [0, -1, 0]);
  if (gutter) {
    g.finish(0, 0.2, 0.3);
    g.box(cx, ye - 0.08, Z0 - 0.06, w + 0.12, 0.14, 0.12, gutter, '');
    g.box(cx, ye - 0.08, Z1 + 0.06, w + 0.12, 0.14, 0.12, gutter, '');
    g.box(X0 - 0.06, ye - 0.08, cz, 0.12, 0.14, d, gutter, '');
    g.box(X1 + 0.06, ye - 0.08, cz, 0.12, 0.14, d, gutter, '');
  }
  return top;
}

/** Window with a bronze frame and a brick sill, set into the wall plane facing `n` ([+-1,0,0] or [0,0,+-1]). */
function windowIn(g, x, z, n, w, y0, y1, lit = true, open = 0.36) {
  const along = Math.abs(n[2]) > 0.5;
  const e = 0.012;
  const px = x + n[0] * e, pz = z + n[2] * e;
  const P = (u, y) => (along ? [px + u, y, pz] : [px, y, pz + u]);
  g.finish(0, 0.05, 0.95);
  // Mini-blinds let most of the way down in the lit rooms, all the way in the others; clear glass below them.
  const yb = lit ? y0 + (y1 - y0) * open : y0;
  if (yb > y0) g.glow(WARM).quad(P(-w / 2, y0), P(w / 2, y0), P(w / 2, yb), P(-w / 2, yb), glass, n);
  g.finish(BLINDS, 0, 0.55).glow(lit ? BLIND : null);
  g.quad(P(-w / 2, yb), P(w / 2, yb), P(w / 2, y1), P(-w / 2, y1), hex(0xb9b4a6), n);
  g.glow(null);
  g.finish(0, 0.2, 0.3);
  const f = 0.06;
  const fx = (u, y, sw, sh) => (along ? g.box(px + u, y, pz + n[2] * 0.02, sw, sh, 0.05, bronze, '') : g.box(px + n[0] * 0.02, y, pz + u, 0.05, sh, sw, bronze, ''));
  fx(0, y1 + f / 2, w + 2 * f, f);
  fx(-w / 2 - f / 2, (y0 + y1) / 2, f, y1 - y0);
  fx(w / 2 + f / 2, (y0 + y1) / 2, f, y1 - y0);
  fx(0, y0 + f / 2, w, f);
  if (w > 1) fx(0, (y0 + y1) / 2, 0.045, y1 - y0);
  // Shade of the reveal under the lintel: a soldier course stands over the opening.
  g.finish(0, 0, 0.02);
  g.quad(P(-w / 2, y1 - 0.07), P(w / 2, y1 - 0.07), P(w / 2, y1), P(-w / 2, y1), hex(0x1d1a17), n);
  g.finish(BRICK, 0.3, 0.05);
  if (along) g.box(px, y1 + 0.17, pz + n[2] * 0.012, w + 0.3, 0.2, 0.03, tint(brick, 0.82), 'b');
  else g.box(px + n[0] * 0.012, y1 + 0.17, pz, 0.03, 0.2, w + 0.3, tint(brick, 0.82), 'b');
  // rowlock brick sill
  g.finish(BRICK, 0.3, 0.05);
  if (along) g.box(px, y0 - 0.06, pz + n[2] * 0.07, w + 0.25, 0.12, 0.16, tint(brick, 0.92), 'b');
  else g.box(px + n[0] * 0.07, y0 - 0.06, pz, 0.16, 0.12, w + 0.25, tint(brick, 0.92), 'b');
}

/** Brick wall panel between local points a and b (x, z) facing outward n, from y0 to y1. */
function brickWall(g, a, b, y0, y1, n) {
  g.finish(BRICK, 0.35, 0.06);
  g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], brick, n);
}

/** The terminal: single-storey brick building, hip roof of dark shingles, projecting SE wing with the entrance. */
export function terminal(g, b, lod, signs) {
  const w = b.width / 2, d = b.depth / 2, E = b.eave;
  const wing = b.wing;
  const pitch = 5 / 12;
  const zw = -d - wing.out;
  // walls of the main block (the SW wall is interrupted where the wing projects)
  brickWall(g, [-w, d], [w, d], 0, E, [0, 0, 1]);
  brickWall(g, [w, -d], [w, d], 0, E, [1, 0, 0]);
  brickWall(g, [-w, -d], [-w, d], 0, E, [-1, 0, 0]);
  brickWall(g, [wing.x1, -d], [w, -d], 0, E, [0, 0, -1]);
  if (wing.x0 > -w + 0.01) brickWall(g, [-w, -d], [wing.x0, -d], 0, E, [0, 0, -1]);
  // wing walls
  brickWall(g, [wing.x0, zw], [wing.x1, zw], 0, E, [0, 0, -1]);
  brickWall(g, [wing.x1, zw], [wing.x1, -d], 0, E, [1, 0, 0]);
  brickWall(g, [wing.x0, zw], [wing.x0, -d], 0, E, [-1, 0, 0]);
  const gutter = hex(0x4a3b2e);
  hipRoof(g, -w, w, -d, d, E, pitch, shingles, 0.5, lod === 'far' ? null : gutter);
  hipRoof(g, wing.x0, wing.x1, zw, -d + 1.5, E + 0.05, pitch, tint(shingles, 1.04), 0.5, lod === 'far' ? null : gutter);
  if (lod === 'far') {
    // keep a few lit windows at night from a distance
    windowIn(g, -w + 2.5, d, [0, 0, 1], 1.4, 0.9, 2.2);
    windowIn(g, 0, d, [0, 0, 1], 1.4, 0.9, 2.2);
    return;
  }
  // soldier-course band under the eaves and a concrete foundation strip
  g.finish(BRICK, 0.3, 0.06);
  g.box(0, E - 0.12, d + 0.02, 2 * w, 0.2, 0.04, tint(brick, 0.9), 'b');
  g.finish(0, 0.6, 0.05);
  g.box(0, 0.07, d + 0.04, 2 * w + 0.08, 0.14, 0.08, concrete, 'b');
  g.box(w + 0.04, 0.07, 0, 0.08, 0.14, 2 * d, concrete, 'b');
  g.box(-w - 0.04, 0.07, 0, 0.08, 0.14, 2 * d, concrete, 'b');
  g.box((wing.x1 + w) / 2, 0.07, -d - 0.04, w - wing.x1, 0.14, 0.08, concrete, 'b');
  g.box((wing.x0 + wing.x1) / 2, 0.07, zw - 0.04, wing.x1 - wing.x0, 0.14, 0.08, concrete, 'b');
  // pilaster where the wing meets the SW wall
  g.finish(BRICK, 0.3, 0.06).box(wing.x1 + 0.22, E / 2, -d - 0.12, 0.44, E, 0.24, tint(brick, 0.97), 'b');
  // airside (NE) face: windows and a glazed door onto the apron walk with a lamp
  for (const x of [w - 2.2, w - 5.2, -w + 5.0, -w + 2.0]) windowIn(g, x, d, [0, 0, 1], 1.5, 0.95, 2.25);
  storefront(g, 0.6, d, [0, 0, 1]);
  wallPack(g, 0.6, 2.85, d, [0, 0, 1], LAMP);
  // NW end and SE end windows
  windowIn(g, w, 1.6, [1, 0, 0], 1.2, 0.95, 2.25);
  windowIn(g, w, -1.8, [1, 0, 0], 1.2, 0.95, 2.25, false);
  windowIn(g, -w, 2.2, [-1, 0, 0], 1.2, 0.95, 2.25);
  // SW (car park) side: tall narrow window on the wing, entrance door at its SE end
  windowIn(g, wing.x1 - 1.1, zw, [0, 0, -1], 0.85, 0.75, 2.4, true, 0);
  storefront(g, wing.x0 + 1.35, zw, [0, 0, -1]);
  wallPack(g, wing.x0 + 1.35, 2.85, zw, [0, 0, -1], LAMP);
  wallPack(g, w - 1.0, 2.75, -d, [0, 0, -1], LAMP);
  // lettering: brushed aluminium "Chillicothe Municipal Airport" on the SW wall toward the NW end
  g.sign({ text: 'Chillicothe Municipal Airport', at: [(wing.x1 + w) / 2 + 0.45, 2.38, -d - 0.035], normal: [0, 0, -1], width: 6.4, height: 0.5, colour: '#c9ccce', shade: '#6d7176', font: 'bold', mixed: true });
  // panel antenna and conduit by the window, electric meter, hose reel, planter urn, condensing unit
  g.finish(0, 0.3, 0.3);
  g.box(wing.x1 - 0.45, 2.3, zw - 0.05, 0.28, 0.32, 0.08, hex(0xd9dad6), '');
  g.box(wing.x1 - 0.45, 2.65, zw - 0.03, 0.03, 0.5, 0.03, hex(0x8d9093), '');
  g.box(w - 3.0, 1.5, -d - 0.05, 0.25, 0.32, 0.1, hex(0x8e9292), '');
  hoseReel(g, w - 4.6, -d - 0.45);
  g.finish(0, 0.5, 0.1);
  g.rod([wing.x0 + 0.2, 0, zw - 0.55], [wing.x0 + 0.2, 0.3, zw - 0.55], 0.2, 0.16, hex(0xbdb9ae), 8);
  g.rod([wing.x0 + 0.2, 0.3, zw - 0.55], [wing.x0 + 0.2, 0.45, zw - 0.55], 0.16, 0.25, hex(0xbdb9ae), 8);
  g.finish(0, 0.4, 0.25);
  g.block(w + 1.0, 0.1, -2.6, 0.95, 0.85, 0.95, hex(0xc3c4c0));
  g.box(w + 1.0, 0.96, -2.6, 0.75, 0.02, 0.75, hex(0x303234), '');
  g.finish(0, 0.6, 0.05).box(w + 1.0, 0.05, -2.6, 1.3, 0.1, 1.3, concrete, 'b');
  // downspouts at the corners
  g.finish(0, 0.2, 0.3);
  for (const [x, z] of [[w + 0.05, d + 0.05], [w + 0.05, -d - 0.05], [-w - 0.05, d + 0.05], [wing.x0 - 0.05, zw - 0.05]]) {
    g.box(x, E / 2 + 0.1, z, 0.08, E - 0.2, 0.08, gutter, 'b');
    g.quad([x - 0.04, 0.24, z], [x + 0.04, 0.24, z], [x + 0.04, 0.08, z + Math.sign(z) * 0.24], [x - 0.04, 0.08, z + Math.sign(z) * 0.24], gutter, [0, 1, 0]);
    g.finish(0, 0.7, 0.05).box(x, 0.03, z + Math.sign(z) * 0.5, 0.3, 0.07, 0.6, concrete, 'b').finish(0, 0.2, 0.3);
  }
  // On the roof: plumbing stacks, a furnace flue and ridge caps.
  const top = E - 0.5 * pitch + (d + 0.5) * pitch;
  g.finish(0, 0.35, 0.3);
  for (const [x, z, h, r] of [[-3.4, 1.6, 0.4, 0.05], [2.8, 2.1, 0.4, 0.05], [4.6, 1.2, 0.75, 0.11]]) {
    const y = top - z * pitch;
    g.rod([x, y - 0.15, z], [x, y + h, z], r, r, hex(0x4d4843), 7);
    if (r > 0.1) g.rod([x, y + h + 0.05, z], [x, y + h + 0.16, z], r * 1.9, r * 0.5, hex(0x4d4843), 8);
  }
  const ridge = w - d;
  g.finish(SHINGLE, 0.3, 0.08);
  for (const s of [-1, 1]) g.quad([-ridge, top + 0.03, 0], [ridge, top + 0.03, 0], [ridge, top - 0.03, s * 0.16], [-ridge, top - 0.03, s * 0.16], tint(shingles, 0.88), [0, 1, s]);
  // Airside: the field's name and elevation over the door, where taxiing pilots read it; mats, and an OPEN sign.
  g.sign({ text: 'CHILLICOTHE  KCHT  ELEV 783', at: [-3.9, 2.62, d + 0.05], width: 3.6, height: 0.3, colour: '#f3f1ea', back: '#26435f', font: 'bold' });
  g.sign({ text: 'OPEN', at: [0.15, 1.62, d + 0.03], width: 0.44, height: 0.17, colour: '#ff5a3c', back: '#1a1416', font: 'bold' });
  g.sign({ text: 'PULL', at: [wing.x0 + 1.75, 1.2, zw - 0.03], normal: [0, 0, -1], width: 0.16, height: 0.06, colour: '#f3f1ea', back: '#2b2622' });
  g.finish(0, 0.35, 0.02);
  g.box(0.6, 0.03, d + 0.75, 1.7, 0.03, 0.95, hex(0x2c2b2a), 'b');
  g.box(wing.x0 + 1.35, 0.03, zw - 0.75, 1.7, 0.03, 0.95, hex(0x2c2b2a), 'b');
}

/** Aluminium storefront door with sidelite and transom (dark bronze), lit by night. */
function storefront(g, x, z, n) {
  const along = Math.abs(n[2]) > 0.5;
  const e = 0.015;
  const P = (u, y) => (along ? [x + u, y, z + n[2] * e] : [x + n[0] * e, y, z + u]);
  g.finish(0, 0.05, 0.95).glow(WARM);
  g.quad(P(-0.9, 0.02), P(0.9, 0.02), P(0.9, 2.55), P(-0.9, 2.55), glass, n);
  g.glow(null).finish(0, 0.2, 0.35);
  const bar = (u, y, sw, sh) => (along ? g.box(x + u, y, z + n[2] * 0.035, sw, sh, 0.06, bronze, '') : g.box(x + n[0] * 0.035, y, z + u, 0.06, sh, sw, bronze, ''));
  bar(0, 2.58, 1.9, 0.07);
  bar(0, 2.15, 1.8, 0.07);
  bar(0, 0.06, 1.8, 0.12);
  for (const u of [-0.9, -0.05, 0.9]) bar(u, 1.3, 0.07, 2.55);
  bar(-0.47, 1.0, 0.6, 0.04);
}

function hoseReel(g, x, z) {
  const green = hex(0x2f3a33);
  g.finish(0, 0.3, 0.3);
  g.rod([x - 0.2, 0.32, z], [x + 0.2, 0.32, z], 0.27, 0.27, hex(0x3f4246), 10);
  g.rod([x - 0.13, 0.32, z], [x + 0.13, 0.32, z], 0.24, 0.24, green, 10);
  g.box(x - 0.22, 0.42, z, 0.03, 0.84, 0.35, hex(0x8e9294), '');
  g.box(x + 0.22, 0.42, z, 0.03, 0.84, 0.35, hex(0x8e9294), '');
}

/** Open timber picnic shelter: slab, eight posts with knee braces, pyramid shingle roof, two picnic tables. */
export function gazebo(g, b, lod) {
  const h = b.width / 2, E = b.eave;
  const wood = hex(0x8a7356), post = 0.16;
  g.finish(0, 0.55, 0.05).box(0, 0.06, 0, 2 * h + 0.7, 0.12, 2 * h + 0.7, concrete, 'b');
  const posts = [];
  for (const sx of [-1, 0, 1]) for (const sz of [-1, 0, 1]) if (sx || sz) posts.push([sx * (h - 0.3), sz * (h - 0.3)]);
  g.finish(0, 0.45, 0.06);
  for (const [x, z] of posts) g.block(x, 0.12, z, post, E - 0.12, post, wood);
  // top plates
  const p = h - 0.3;
  for (const s of [-1, 1]) {
    g.box(0, E - 0.12, s * p, 2 * p + 0.3, 0.22, 0.12, wood, '');
    g.box(s * p, E - 0.12, 0, 0.12, 0.22, 2 * p + 0.3, wood, '');
  }
  if (lod !== 'far') {
    // knee braces both ways off every post along the plates
    for (const [x, z] of posts) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const along = (Math.abs(x) > p - 0.01 && dz !== 0) || (Math.abs(z) > p - 0.01 && dx !== 0);
        if (!along) continue;
        const ex = x + dx * 0.75, ez = z + dz * 0.75;
        if (Math.abs(ex) > p + 0.01 || Math.abs(ez) > p + 0.01) continue;
        g.rod([x, E - 0.95, z], [ex, E - 0.2, ez], 0.05, 0.05, wood, 4, false);
      }
    }
    // picnic tables: brown-painted steel frames, wooden tops and benches
    for (const tz of [-1.2, 1.2]) table(g, 0, tz);
  }
  hipRoof(g, -h + 0.3, h - 0.3, -h + 0.3, h - 0.3, E + 0.05, 0.6, shingles, 0.55, lod === 'far' ? null : hex(0x5a4a3c));
}

function table(g, x, z) {
  const top = hex(0x7b3b2b), frame = hex(0x3a3a38);
  g.finish(0, 0.4, 0.15);
  g.block(x, 0.74, z, 1.85, 0.05, 0.75, top);
  for (const s of [-1, 1]) g.block(x, 0.44, z + s * 0.62, 1.85, 0.04, 0.26, top);
  for (const dx of [-0.65, 0.65]) {
    g.rod([x + dx, 0.12, z - 0.72], [x + dx, 0.74, z + 0.1], 0.025, 0.025, frame, 4, false);
    g.rod([x + dx, 0.12, z + 0.72], [x + dx, 0.74, z - 0.1], 0.025, 0.025, frame, 4, false);
  }
}

/** V-shaped tan brick sign wall with black lettering, coping and ground floods (world positions from ENTRANCE). */
export function entranceSign(g, lod, heightAt = null) {
  const s = ENTRANCE.sign;
  const tan = hex(0xdcb877);
  g.frame(0, g.oy, 0, 0);
  for (const arm of s.arms) {
    const a = s.apex, b = arm;
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    // outward normal: away from the jet (the V opens north toward the jet)
    let nx = -dz / len, nz = dx / len;
    const jet = ENTRANCE.jet.at;
    if ((jet[0] - mid[0]) * nx + (jet[1] - mid[1]) * nz > 0) { nx = -nx; nz = -nz; }
    const bearing = (Math.atan2(nx, -nz) * 180) / Math.PI;
    g.frame(mid[0], g.oy, mid[1], yawFor(bearing));
    const L = len + 0.2, t = 0.42, H = s.height;
    // brick runs below grade so the wall meets sloping ground without a gap
    g.finish(BRICK, 0.4, 0.05).box(0, (H - 0.8) / 2, 0, L, H + 0.8, t, tan, 'bf');
    // the lettered face is washed by the two ground floods after dark
    g.glow(hex(0xffe0b0, 0.16)).quad([-L / 2, -0.8, t / 2], [L / 2, -0.8, t / 2], [L / 2, H, t / 2], [-L / 2, H, t / 2], tan, [0, 0, 1]).glow(null);
    if (lod === 'far') continue;
    g.finish(0, 0.5, 0.1).box(0, H + 0.02, 0, L + 0.05, 0.05, t + 0.05, tint(tan, 0.92), '');
    g.sign({ text: 'CHILLICOTHE MUNICIPAL', at: [0, H * 0.64, t / 2 + 0.03], width: Math.min(L * 0.78, 6.4), height: 0.42, colour: '#121212', font: 'bold' });
    g.sign({ text: 'AIRPORT', at: [0, H * 0.36, t / 2 + 0.03], width: 2.3, height: 0.42, colour: '#121212', font: 'bold' });
    // two ground floods washing the lettering at night
    for (const u of [-L * 0.25, L * 0.25]) {
      const w = g.toWorld(u, 0, t / 2 + 1.6);
      const dy = heightAt ? heightAt(w[0], w[2]) - g.oy : 0;
      g.finish(0, 0.3, 0.2).box(u, dy + 0.1, t / 2 + 1.6, 0.22, 0.16, 0.2, hex(0x2a2b2c), '');
      g.glow(LAMP).box(u, dy + 0.13, t / 2 + 1.49, 0.16, 0.08, 0.01, hex(0xf2f0e8), '').glow(null);
      g.pool(u, t / 2 + 0.3, 2.2, hex(0xfff0d8), 0.5, dy);
    }
  }
  g.frame(0, g.oy, 0, 0);
}

/** F-105D Thunderchief gate guard on two steel pylons, nose up toward US 36, SEA camouflage (no markings). */
export function gateGuard(g, lod) {
  const j = ENTRANCE.jet;
  g.frame(j.at[0], g.oy, j.at[1], yawFor(j.heading));
  const pitch = (j.pitch * Math.PI) / 180;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  // aircraft frame: u right, v up, w forward (nose at +w); pitched about u, centre at height j.height
  const P = (u, v, w) => [u, j.height + v * cp + w * sp, -v * sp + w * cp];
  const tan = hex(0xb2966a), dk = hex(0x3c4632), md = hex(0x5c6a44), belly = hex(0xbfc3bf), black = hex(0x141414);
  const camo = (u, v, w) => {
    if (v < -0.35) return belly;
    const n = Math.sin(w * 0.55 + u * 0.9) + Math.sin(w * 0.23 - u * 1.7 + 1.3) * 0.8 + Math.sin(u * 0.5 + w * 0.9 + 2.1) * 0.5;
    return n > 0.6 ? tan : n > -0.4 ? md : dk;
  };
  // fuselage stations: [w (m from centre), half-width, half-height, centre v]
  const st = [
    [10.2, 0.02, 0.02, 0.05],
    [9.4, 0.22, 0.22, 0.05],
    [8.2, 0.45, 0.5, 0.06],
    [6.6, 0.6, 0.7, 0.1],
    [5.2, 0.68, 0.85, 0.2],
    [3.6, 0.95, 0.88, 0.1],
    [1.5, 1.2, 0.9, 0.0],
    [-1.0, 1.05, 0.88, 0.0],
    [-3.4, 0.9, 0.82, 0.05],
    [-6.6, 0.8, 0.72, 0.1],
    [-8.6, 0.62, 0.6, 0.1],
    [-9.4, 0.55, 0.55, 0.1],
  ];
  const seg = lod === 'far' ? 8 : 14;
  g.finish(0, 0.35, 0.35);
  for (let i = 0; i < st.length - 1; i++) {
    const [wa, ra, ha, ca] = st[i], [wb, rb, hb, cb] = st[i + 1];
    for (let k = 0; k < seg; k++) {
      const t0 = (k / seg) * Math.PI * 2, t1 = ((k + 1) / seg) * Math.PI * 2;
      const pa0 = P(Math.cos(t0) * ra, ca + Math.sin(t0) * ha, wa), pa1 = P(Math.cos(t1) * ra, ca + Math.sin(t1) * ha, wa);
      const pb0 = P(Math.cos(t0) * rb, cb + Math.sin(t0) * hb, wb), pb1 = P(Math.cos(t1) * rb, cb + Math.sin(t1) * hb, wb);
      const tm = (t0 + t1) / 2;
      const col = i === 0 || i === 1 ? black : camo(Math.cos(tm), Math.sin(tm) * 0.9, (wa + wb) / 2);
      const nrm = P(Math.cos(tm), Math.sin(tm), 0);
      nrm[1] -= j.height;
      g.quad(pa0, pb0, pb1, pa1, col, nrm);
    }
  }
  // exhaust nozzle
  g.rod(P(0, 0.1, -9.4), P(0, 0.1, -9.9), 0.55, 0.5, hex(0x4a4642), seg);
  // canopy
  g.finish(0, 0.05, 0.9);
  const canopy = hex(0x5d6a70);
  g.quad(P(-0.42, 0.75, 6.0), P(0.42, 0.75, 6.0), P(0.3, 1.25, 4.2), P(-0.3, 1.25, 4.2), canopy, P(0, 1, 0.4).map((v, i) => (i === 1 ? v - j.height : v)));
  g.quad(P(-0.3, 1.25, 4.2), P(0.3, 1.25, 4.2), P(0.35, 1.05, 2.6), P(-0.35, 1.05, 2.6), canopy, P(0, 1, 0).map((v, i) => (i === 1 ? v - j.height : v)));
  for (const s of [-1, 1]) g.quad(P(s * 0.42, 0.75, 6.0), P(s * 0.3, 1.25, 4.2), P(s * 0.35, 1.05, 2.6), P(s * 0.6, 0.85, 2.6), canopy, P(s, 0.4, 0).map((v, i) => (i === 1 ? v - j.height : v)));
  g.finish(0, 0.35, 0.35);
  // wings: 45 deg sweep, root at w -3.4..2.4, tip at u 5.3
  const wing = (s) => {
    const root0 = P(s * 1.0, -0.3, 2.4), root1 = P(s * 1.0, -0.3, -3.6);
    const tip0 = P(s * 5.3, -0.55, -2.2), tip1 = P(s * 5.3, -0.55, -3.7);
    const up = [0, 1, 0];
    const dn = [0, -1, 0];
    g.quad(root0, tip0, tip1, root1, camo(s * 2, 0.2, -1), up);
    g.quad(root0, tip0, tip1, root1, belly, dn);
    // the wing is thin: offset the lower skin
    const off = (p) => [p[0], p[1] - 0.12, p[2]];
    g.quad(off(root0), off(tip0), off(tip1), off(root1), belly, dn);
    g.quad(root0, tip0, off(tip0), off(root0), tint(belly, 0.9), P(0, 0, 1).map((v, i) => (i === 1 ? v - j.height : v)));
  };
  wing(-1);
  wing(1);
  // forward-swept intakes in the wing roots
  for (const s of [-1, 1]) g.box(...P(s * 1.15, -0.25, 2.2), 0.35, 0.5, 0.15, black, '');
  // stabilators (low, swept) and fin
  for (const s of [-1, 1]) {
    const a = P(s * 0.6, -0.35, -6.4), b = P(s * 0.6, -0.35, -8.6), c = P(s * 2.9, -0.5, -9.0), d = P(s * 2.9, -0.5, -8.0);
    g.quad(a, d, c, b, camo(s, 0.2, -8), [0, 1, 0]);
    g.quad(a, d, c, b, belly, [0, -1, 0]);
  }
  const f0 = P(0, 0.6, -5.4), f1 = P(0, 0.6, -9.0), f2 = P(0, 3.3, -9.6), f3 = P(0, 3.3, -8.3);
  for (const s of [-1, 1]) {
    const o = (p) => [p[0] + s * 0.06 * Math.cos(0), p[1], p[2]];
    g.quad(o(f0), o(f1), o(f2), o(f3), camo(0.3, 0.5, -8.6), [s, 0, 0]);
  }
  // ventral fin, speed brake petals at the tail cone
  g.quad(P(0, -0.7, -6.8), P(0, -0.7, -8.8), P(0, -1.15, -8.6), P(0, -1.05, -7.4), belly, [1, 0, 0]);
  g.quad(P(0, -0.7, -6.8), P(0, -0.7, -8.8), P(0, -1.15, -8.6), P(0, -1.05, -7.4), belly, [-1, 0, 0]);
  // pylons: front pair under the centre section, single rear post under the tail
  g.frame(j.at[0], g.oy, j.at[1], yawFor(j.heading));
  const steel = hex(0x9fa3a5);
  const front = P(0, -0.85, 1.2), rear = P(0, -0.7, -4.6);
  g.finish(0, 0.3, 0.4);
  for (const s of [-1, 1]) g.rod([s * 0.45, 0, front[2] + 0.4], [s * 0.15, front[1], front[2]], 0.13, 0.11, steel, 8);
  g.rod([0, 0, rear[2]], [0, rear[1], rear[2]], 0.14, 0.12, steel, 8);
  g.finish(0, 0.6, 0.05);
  g.box(0, 0.08, front[2] + 0.4, 1.6, 0.16, 0.9, concrete, 'b');
  g.box(0, 0.08, rear[2], 0.9, 0.16, 0.9, concrete, 'b');
  g.frame(0, g.oy, 0, 0);
}

export const SURFACE = { BRICK, SHINGLE, BLOCK };
