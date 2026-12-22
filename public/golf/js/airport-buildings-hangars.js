// Hangars and sheds at Chillicothe Municipal Airport: pre-engineered steel buildings with ribbed panels,
// bi-fold or sliding doors, trim, downspouts and wall packs. Pure geometry (Geo writers), no three.js.
//
// Every builder takes (g, b, lod, signs) where g is a Geo already framed on the building (local +z = door face),
// b is the building record from airport-buildings-data.js, lod is 'near' | 'far', and signs collects
// lettering requests ({text, at:[x,y,z] local, width, height, colour}) that the view turns into textured quads.
// The rooms behind the open doors are in airport-buildings-interiors.js.

import { hex, tint } from './airport-buildings-geo.js';
import { rowBays } from './airport-buildings-data.js';

const RIB = 0.305; // 12 in R-panel / PBR rib spacing
const CONCRETE = hex(0xa7a59d);
const FOOTING = hex(0x8f8d86);
const DARK = hex(0x2a2c2e);
const STRAP = hex(0x3b3e41);
const RUBBER = hex(0x18191a);
const LAMP = hex(0xfff1d6, 6.5);
const SODIUM = hex(0xffc98a, 5.5);
const LIGHT_LENS = hex(0xf2f0e8);
export const POOL_WHITE = hex(0xfff0d8);
export const POOL_SODIUM = hex(0xffc080);
/** The family bay's floor slab stands this far above the surveyed ground (the plane sits on it). */
export const BAY_SLAB = 0.07;

function colourOf(paint) {
  return hex(paint);
}

/** Wall pack light above a door: small bronze box with a glowing lens (local x, top y, face z, facing +z/-z/+x/-x). */
export function wallPack(g, x, y, z, face = [0, 0, 1], colour = LAMP) {
  const [fx, , fz] = face;
  const w = 0.32, h = 0.24, d = 0.2;
  const cx = x + fx * d / 2, cz = z + fz * d / 2;
  const sx = Math.abs(fz) > 0.5 ? w : d, sz = Math.abs(fz) > 0.5 ? d : w;
  g.finish(0, 0.2, 0.2).box(cx, y - h / 2, cz, sx, h, sz, hex(0x3a3328), '');
  g.glow(colour).finish(0, 0, 0.6);
  const lx = x + fx * (d + 0.005), lz = z + fz * (d + 0.005);
  if (Math.abs(fz) > 0.5) g.quad([lx - w * 0.38, y - h + 0.03, lz], [lx + w * 0.38, y - h + 0.03, lz], [lx + w * 0.38, y - 0.07, lz], [lx - w * 0.38, y - 0.07, lz], LIGHT_LENS, face);
  else g.quad([lx, y - h + 0.03, lz - w * 0.38], [lx, y - h + 0.03, lz + w * 0.38], [lx, y - 0.07, lz + w * 0.38], [lx, y - 0.07, lz - w * 0.38], LIGHT_LENS, face);
  g.quad([cx - sx * 0.4, y - h - 0.001, cz - sz * 0.4], [cx + sx * 0.4, y - h - 0.001, cz - sz * 0.4], [cx + sx * 0.4, y - h - 0.001, cz + sz * 0.4], [cx - sx * 0.4, y - h - 0.001, cz + sz * 0.4], LIGHT_LENS, [0, -1, 0]);
  g.glow(null);
  const light = colour === SODIUM ? POOL_SODIUM : POOL_WHITE;
  g.pool(x + fx * 2.2, z + fz * 2.2, 3.2 + y * 0.9, light, 1).lamp(x + fx * 0.35, y - 0.12, z + fz * 0.35, light, 0.55);
}

/** Personnel door (steel, painted) in a wall facing `face`, centred at local x/z on the wall plane. */
export function walkDoor(g, x, z, face, colour, { width = 0.92, height = 2.1, lamp = true, stoop = true } = {}) {
  const [fx, , fz] = face;
  const along = Math.abs(fz) > 0.5;
  const o = 0.04;
  const px = x + fx * o, pz = z + fz * o;
  const frame = hex(0x5d6064);
  // Frame, leaf, wired-glass lite, kick plate, closer and lever: written along u (the wall) and v (outward).
  const part = (u, y, v, w, h, d, col, skip = '') => (along ? g.box(px + u, y, pz + fz * v, w, h, d, col, skip) : g.box(px + fx * v, y, pz + u, d, h, w, col, skip));
  g.finish(0, 0.35, 0.25);
  part(0, height / 2 + 0.05, 0, width + 0.12, height + 0.1, 0.05, frame, 'b');
  part(0, height / 2, 0.02, width, height - 0.02, 0.05, colour, 'b');
  part(0, 0.17, 0.047, width - 0.08, 0.26, 0.006, hex(0x9b9d9c), 'b');
  part(width * 0.36, 1.0, 0.07, 0.12, 0.025, 0.03, hex(0xb7b9b8));
  part(width * 0.36, 1.12, 0.05, 0.05, 0.07, 0.02, hex(0xb7b9b8));
  part(-0.12, height - 0.09, 0.06, 0.3, 0.06, 0.05, hex(0x77797a));
  g.finish(0, 0.1, 0.9).glow(hex(0xffe6bd, 0.35));
  part(0.12, 1.55, 0.046, 0.26, 0.56, 0.008, hex(0x2b3540));
  g.glow(null);
  if (stoop) {
    g.finish(0, 0.5, 0.05);
    const sx = along ? width + 0.9 : 1.2, sz = along ? 1.2 : width + 0.9;
    g.box(x + fx * 0.6, 0.06, z + fz * 0.6, sx, 0.14, sz, CONCRETE, 'b');
  }
  if (lamp) wallPack(g, x, height + 0.55, z, face);
}

/** Bi-fold hangar door, closed (flat) or open (folded up into an outward canopy). Local frame: door in plane z = z0. */
export function bifoldDoor(g, cx, z0, width, height, colour, open = 0, lod = 'near') {
  const x0 = cx - width / 2, x1 = cx + width / 2;
  if (open <= 0.01) {
    g.finish(RIB, 0.45, 0.5);
    g.box(cx, height / 2 + 0.02, z0 + 0.08, width, height - 0.04, 0.12, colour, 'b');
    if (lod === 'far') return;
    g.finish(0, 0.3, 0.3);
    // bottom rail with rubber seal, fold line at mid-height, top header beam
    g.box(cx, 0.09, z0 + 0.15, width, 0.18, 0.04, RUBBER, 'b');
    g.box(cx, height * 0.5, z0 + 0.15, width, 0.07, 0.03, tint(colour, 0.72), 'b');
    g.box(cx, height + 0.12, z0 + 0.12, width + 0.5, 0.26, 0.22, tint(colour, 0.86), '');
    // lift straps
    const n = Math.max(2, Math.round(width / 2.4));
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) / n) * width;
      g.box(x, height * 0.5, z0 + 0.155, 0.07, height - 0.2, 0.012, STRAP, 'b');
    }
    // door posts (the jamb columns stand proud of the cladding)
    for (const [x, s] of [[x0 - 0.13, 1], [x1 + 0.13, -1]]) {
      g.box(x, (height + 0.25) / 2, z0 + 0.1, 0.26, height + 0.25, 0.22, tint(colour, 0.8), 'b');
      g.box(x + s * 0.1, height / 2, z0 + 0.225, 0.07, height, 0.035, hex(0x83888b), 'b');
    }
    return;
  }
  // Open: the leaves fold about their middle hinge and stand out over the opening, the upper one on top.
  const leaf = height / 2, hinge = height + 0.02, t = 0.09;
  const tip = [z0 + 0.1 + leaf * 0.985, hinge + leaf * 0.12];
  const foot = [z0 + 0.16, hinge - 0.42];
  const skin = tint(colour, 0.97), liner = hex(0xc3c5c2), rail = hex(0x83888b);
  const slab = (a, b, outer, inner) => {
    // One leaf as a thin panel from z,y point a to b: sheeted skin on one side, girts showing on the other.
    g.finish(RIB, 0.4, 0.5).quad([x0, a[1] + t, a[0]], [x1, a[1] + t, a[0]], [x1, b[1] + t, b[0]], [x0, b[1] + t, b[0]], outer, [0, 1, 0]);
    g.finish(RIB, 0.3, 0.3).quad([x0, a[1], a[0]], [x1, a[1], a[0]], [x1, b[1], b[0]], [x0, b[1], b[0]], inner, [0, -1, 0]);
    g.finish(0, 0.3, 0.3);
    for (const [x, s] of [[x0, -1], [x1, 1]]) g.quad([x, a[1], a[0]], [x, b[1], b[0]], [x, b[1] + t, b[0]], [x, a[1] + t, a[0]], tint(colour, 0.8), [s, 0, 0]);
  };
  slab([z0 + 0.1, hinge], tip, skin, liner);
  slab(foot, [tip[0], tip[1] - 0.14], liner, skin);
  g.finish(0, 0.3, 0.3);
  g.box(cx, tip[1] - 0.02, tip[0] + 0.03, width, 0.24, 0.05, tint(colour, 0.75), '');
  g.box(cx, foot[1] - 0.02, foot[0], width, 0.1, 0.1, RUBBER, '');
  if (lod === 'far') return;
  g.box(cx, height + 0.12, z0 + 0.06, width + 0.5, 0.26, 0.22, tint(colour, 0.86), '');
  // Jambs with the guide channel the bottom rollers ride in.
  for (const [x, s] of [[x0 - 0.13, 1], [x1 + 0.13, -1]]) {
    g.box(x, (height + 0.25) / 2, z0 + 0.1, 0.26, height + 0.25, 0.22, tint(colour, 0.8), 'b');
    g.box(x + s * 0.1, height / 2, z0 + 0.225, 0.07, height, 0.035, rail, 'b');
  }
  // Lift straps from the header drum down to the folded foot.
  const n = Math.max(2, Math.round(width / 2.4));
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + 0.5) / n) * width;
    g.quad([x - 0.04, hinge + 0.1, z0 - 0.02], [x + 0.04, hinge + 0.1, z0 - 0.02], [x + 0.04, foot[1], foot[0] - 0.06], [x - 0.04, foot[1], foot[0] - 0.06], STRAP, [0, 0, -1]);
    g.quad([x - 0.04, hinge + 0.1, z0 - 0.03], [x + 0.04, hinge + 0.1, z0 - 0.03], [x + 0.04, foot[1], foot[0] - 0.07], [x - 0.04, foot[1], foot[0] - 0.07], STRAP, [0, 0, 1]);
  }
}

/** Gable roof with ridge along local z (slopes fall to +-x), with overhangs, trim, ridge cap and optional skylights. */
function gableRoof(g, w, d, eave, ridge, roofCol, trimCol, { over = 0.35, gableOver = 0.3, skylights = 0, z0 = -d / 2, z1 = d / 2, lod = 'near' } = {}) {
  const half = w / 2 + over;
  const drop = ((ridge - eave) / (w / 2)) * over;
  const ye = eave - drop;
  const za = z0 - gableOver, zb = z1 + gableOver;
  const t = 0.12;
  g.finish(RIB, 0.35, 0.7);
  for (const s of [-1, 1]) {
    g.quad([s * half, ye, za], [0, ridge, za], [0, ridge, zb], [s * half, ye, zb], roofCol, [s * 0.3, 1, 0]);
    // underside (soffit)
    g.finish(0, 0.2, 0.1);
    g.quad([s * half, ye - t, za], [0, ridge - t, za], [0, ridge - t, zb], [s * half, ye - t, zb], tint(roofCol, 0.7), [0, -1, 0]);
    g.finish(RIB, 0.35, 0.7);
  }
  if (lod === 'far') return;
  g.finish(0, 0.25, 0.35);
  // eave trim / gutters
  for (const s of [-1, 1]) {
    g.box(s * (half + 0.06), ye - 0.07, (za + zb) / 2, 0.14, 0.17, zb - za, trimCol, '');
  }
  // rake trim on both gables
  for (const z of [za, zb]) {
    for (const s of [-1, 1]) {
      const a = [s * half, ye, z], b = [0, ridge + 0.02, z];
      g.rod(a, b, 0.07, 0.07, trimCol, 4, false);
    }
  }
  // ridge cap
  const capW = 0.32;
  const dy = ((ridge - eave) / (w / 2)) * capW;
  for (const s of [-1, 1]) g.quad([0, ridge + 0.04, za], [s * capW, ridge + 0.04 - dy, za], [s * capW, ridge + 0.04 - dy, zb], [0, ridge + 0.04, zb], tint(roofCol, 0.93), [s * 0.2, 1, 0]);
  // skylights: translucent fibreglass panels, three per slope along the length
  if (skylights > 0) {
    const panel = hex(0xe8e6d6);
    g.finish(0, 0.15, 0.4);
    for (const s of [-1, 1]) {
      for (let i = 0; i < skylights; i++) {
        const zc = z0 + ((i + 0.5) / skylights) * (z1 - z0);
        const u0 = 0.35, u1 = 0.62;
        const p = (u) => [s * (w / 2) * u, ridge - (ridge - eave) * u + 0.025, 0];
        const a = p(u0), b = p(u1);
        g.quad([a[0], a[1], zc - 0.55], [b[0], b[1], zc - 0.55], [b[0], b[1], zc + 0.55], [a[0], a[1], zc + 0.55], panel, [s * 0.3, 1, 0]);
      }
    }
  }
}

/** Downspout from the eave to the ground at a local corner. */
function downspout(g, x, z, eave, colour, out = [0, Math.sign(z || 1)]) {
  g.finish(0, 0.3, 0.3).box(x, eave / 2 + 0.08, z, 0.1, eave - 0.2, 0.08, colour, 'b');
  for (const y of [0.9, eave - 0.6]) g.box(x, y, z, 0.13, 0.04, 0.1, tint(colour, 0.7), 'b');
  g.quad([x - 0.05, 0.2, z], [x + 0.05, 0.2, z], [x + 0.05 + out[0] * 0.25, 0.06, z + out[1] * 0.25], [x - 0.05 + out[0] * 0.25, 0.06, z + out[1] * 0.25], colour, [0, 1, 0]);
  g.finish(0, 0.7, 0.05).box(x + out[0] * 0.45, 0.02, z + out[1] * 0.45, out[0] ? 0.62 : 0.3, 0.1, out[0] ? 0.3 : 0.62, CONCRETE, 'b');
}

/** Louvred vent in a wall facing +z or -z (`face`), centred at x, y. */
function louvre(g, x, y, z, face, w = 0.9, h = 0.6) {
  g.finish(0, 0.3, 0.2).box(x, y, z + face * 0.03, w + 0.1, h + 0.1, 0.06, hex(0xb9bcba), 'b');
  g.finish(0, 0.4, 0.05).quad([x - w / 2, y - h / 2, z + face * 0.062], [x + w / 2, y - h / 2, z + face * 0.062], [x + w / 2, y + h / 2, z + face * 0.062], [x - w / 2, y + h / 2, z + face * 0.062], hex(0x26292a), [0, 0, face]);
  g.finish(0, 0.4, 0.2);
  for (let i = 0; i < 5; i++) {
    const yi = y - h / 2 + ((i + 0.5) / 5) * h;
    g.quad([x - w / 2, yi + 0.04, z + face * 0.065], [x + w / 2, yi + 0.04, z + face * 0.065], [x + w / 2, yi - 0.03, z + face * 0.11], [x - w / 2, yi - 0.03, z + face * 0.11], hex(0xa9acaa), [0, 0.6, face]);
  }
}

/** Wind turbine vent on a roof. */
function turbineVent(g, x, y, z) {
  g.finish(0, 0.35, 0.5).rod([x, y - 0.25, z], [x, y + 0.2, z], 0.17, 0.17, hex(0x9da1a0), 7, false);
  g.finish(0.05, 0.3, 0.6).rod([x, y + 0.2, z], [x, y + 0.36, z], 0.2, 0.29, hex(0xaeb2b1), 8, false).rod([x, y + 0.36, z], [x, y + 0.52, z], 0.29, 0.16, hex(0xaeb2b1), 8);
}

/** Meter socket, disconnect and the conduit up to a weatherhead, on a side wall (outward `s` along x). */
function electricService(g, x, z, eave, s) {
  const grey = hex(0x9a9d9c);
  g.finish(0, 0.35, 0.25);
  g.box(x + s * 0.07, 1.55, z, 0.13, 0.42, 0.3, grey, '');
  g.finish(0, 0.1, 0.8).rod([x + s * 0.13, 1.58, z], [x + s * 0.2, 1.58, z], 0.085, 0.08, hex(0xc9d0d2), 8);
  g.finish(0, 0.35, 0.25).box(x + s * 0.07, 1.5, z + 0.5, 0.13, 0.55, 0.32, grey, '');
  g.box(x + s * 0.05, (eave - 0.2 + 1.76) / 2, z, 0.06, eave - 0.2 - 1.76, 0.06, grey, 'b');
  g.box(x + s * 0.05, 0.65, z + 0.5, 0.05, 1.15, 0.05, grey, 'b');
}

/** Two yellow pipe bollards guarding a door's jambs. */
function bollards(g, half, z) {
  for (const x of [-half, half]) {
    g.finish(0, 0.45, 0.25).rod([x, -0.2, z], [x, 1.02, z], 0.085, 0.085, hex(0xd9a419), 8, false);
    g.rod([x, 1.02, z], [x, 1.07, z], 0.085, 0.04, hex(0xd9a419), 8);
    g.finish(0, 0.45, 0.4).rod([x, 0.72, z], [x, 0.82, z], 0.087, 0.087, hex(0xb8262a), 8, false);
  }
}

/** Red extinguisher cabinet by a door. */
function extinguisherBox(g, x, z) {
  g.finish(0, 0.25, 0.3).box(x, 1.25, z + 0.1, 0.3, 0.62, 0.2, hex(0xb3201c), '');
  g.finish(0, 0.1, 0.9).quad([x - 0.1, 1.02, z + 0.203], [x + 0.1, 1.02, z + 0.203], [x + 0.1, 1.46, z + 0.203], [x - 0.1, 1.46, z + 0.203], hex(0x4a3a3a), [0, 0, 1]);
}

/** Wall with a gable top (end wall) in the plane z = zf facing `sz` (+1 front, -1 back), with an optional door hole. */
function gableEnd(g, w, eave, ridge, zf, sz, col, hole = null) {
  const h = w / 2;
  const n = [0, 0, sz];
  g.finish(RIB, 0.5, 0.45);
  if (!hole) {
    g.quad([-h, 0, zf], [h, 0, zf], [h, eave, zf], [-h, eave, zf], col, n);
  } else {
    const { x0, x1, top } = hole;
    if (x0 > -h + 0.01) g.quad([-h, 0, zf], [x0, 0, zf], [x0, eave, zf], [-h, eave, zf], col, n);
    if (x1 < h - 0.01) g.quad([x1, 0, zf], [h, 0, zf], [h, eave, zf], [x1, eave, zf], col, n);
    if (top < eave) g.quad([x0, top, zf], [x1, top, zf], [x1, eave, zf], [x0, eave, zf], col, n);
    if (top > eave) {
      // door rises into the gable: clip the gable triangle above the door head
      const yAt = (x) => eave + (ridge - eave) * (1 - Math.abs(x) / h);
      g.tri([-h, eave, zf], [x0, eave, zf], [x0, yAt(x0), zf], col, n);
      g.tri([h, eave, zf], [x1, eave, zf], [x1, yAt(x1), zf], col, n);
      g.quad([x0, top, zf], [0, top, zf], [0, ridge, zf], [x0, yAt(x0), zf], col, n);
      g.quad([0, top, zf], [x1, top, zf], [x1, yAt(x1), zf], [0, ridge, zf], col, n);
      return;
    }
  }
  g.tri([-h, eave, zf], [h, eave, zf], [0, ridge, zf], col, n);
}

/** Concrete curb / footing strip around a rectangle. */
function footing(g, w, d, col = FOOTING) {
  // the skirt runs 0.8 m below the floor so sloping ground never shows a gap under the walls
  g.finish(0, 0.6, 0.05);
  g.box(0, -0.3, -d / 2, w + 0.12, 1.0, 0.12, col, 'b');
  g.box(-w / 2, -0.3, 0, 0.12, 1.0, d, col, 'b');
  g.box(w / 2, -0.3, 0, 0.12, 1.0, d, col, 'b');
}

/** An open doorway seen from far off: shadow by day, the lamps inside after dark. */
function openingGlow(g, x0, x1, top, z) {
  g.finish(0, 0.1, 0.02).glow(hex(0xf6f3ea, 0.34)).quad([x0, 0.01, z], [x1, 0.01, z], [x1, top, z], [x0, top, z], DARK, [0, 0, 1]).glow(null);
}

/** Rectangular gable hangar with its door in the front gable (ridge front-to-back). */
export function gableHangar(g, b, lod, signs) {
  const w = b.width, d = b.depth, E = b.eave, R = b.ridge;
  const wall = colourOf(b.walls), roof = colourOf(b.roof), trim = colourOf(b.trim ?? b.walls);
  const door = b.door;
  const doorTop = door.height + 0.25;
  const hole = { x0: -door.width / 2 - 0.26, x1: door.width / 2 + 0.26, top: doorTop };
  // side walls
  g.finish(RIB, 0.55, 0.45);
  for (const s of [-1, 1]) g.quad([s * w / 2, 0, -d / 2], [s * w / 2, 0, d / 2], [s * w / 2, E, d / 2], [s * w / 2, E, -d / 2], wall, [s, 0, 0]);
  gableEnd(g, w, E, R, -d / 2, -1, wall);
  gableEnd(g, w, E, R, d / 2, 1, wall, hole);
  // From afar an open door is a dark opening by day and a lit one by night; close up the room itself is drawn.
  if (door.open > 0 && lod === 'far') openingGlow(g, hole.x0, hole.x1, doorTop, d / 2 - 0.3);
  bifoldDoor(g, 0, d / 2, door.width, door.height, tint(wall, 0.96), door.open, lod);
  gableRoof(g, w, d, E, R, roof, trim, { skylights: b.skylights ?? 0, lod });
  if (lod === 'far') return;
  footing(g, w, d);
  // corner trim
  g.finish(0, 0.3, 0.35);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * (w / 2 + 0.02), E / 2, sz * (d / 2 + 0.02), 0.12, E, 0.12, trim, 'b');
  for (const sx of [-1, 1]) for (const z of [-d / 2 + 0.25, d / 2 - 0.25]) downspout(g, sx * (w / 2 + 0.05), z, E, trim, [sx, 0]);
  // personnel door on one side wall near the front, a wall pack over it and over the hangar door
  const side = b.office === 'left' ? -1 : 1;
  walkDoor(g, side * (w / 2), d / 2 - 2.2, [side, 0, 0], hex(0xe2e1dc));
  wallPack(g, -door.width / 2 + 1.0, doorTop + 0.55, d / 2, [0, 0, 1], SODIUM);
  wallPack(g, door.width / 2 - 1.0, doorTop + 0.55, d / 2, [0, 0, 1], SODIUM);
  louvre(g, 0, E + (R - E) * 0.42, -d / 2, -1);
  louvre(g, -w / 2 + 2.4, 2.7, -d / 2, -1, 1.1, 1.1);
  electricService(g, -side * (w / 2), -d / 2 + 1.4, E, -side);
  bollards(g, door.width / 2 + 0.55, d / 2 + 0.75);
  if (w / 2 - door.width / 2 > 0.95) extinguisherBox(g, -side * (w / 2 - 0.42), d / 2);
  for (const z of [-d * 0.26, d * 0.26]) turbineVent(g, 0.9, R - (0.9 * (R - E)) / (w / 2) + 0.05, z);
  if (b.office) officeWing(g, b, side);
}

/** Office windows and a second door on the office side of the maintenance hangar. */
function officeWing(g, b, side) {
  const w = b.width, d = b.depth;
  const x = side * (w / 2 + 0.03);
  g.finish(0, 0.1, 0.9);
  for (const z of [d / 2 - 5.2, d / 2 - 7.6, d / 2 - 10.0]) {
    const glass = hex(0x2b3540);
    g.glow(hex(0xffe2b0, 0.45));
    g.quad([x, 1.0, z - 0.75], [x, 1.0, z + 0.75], [x, 2.1, z + 0.75], [x, 2.1, z - 0.75], glass, [side, 0, 0]);
    g.glow(null);
    g.finish(0, 0.2, 0.3).box(x, 0.97, z, 0.1, 0.06, 1.62, hex(0xd8d8d2), '');
    g.box(x, 2.13, z, 0.06, 0.06, 1.6, hex(0xd8d8d2), '');
    g.finish(0, 0.1, 0.9);
  }
  walkDoor(g, side * (w / 2), d / 2 - 12.3, [side, 0, 0], hex(0x2f5f86));
  // condensing unit on a pad
  g.finish(0, 0.35, 0.2).block(side * (w / 2 + 0.9), 0.1, d / 2 - 18.6, 0.9, 0.8, 0.9, hex(0xbdbfbe));
  g.box(side * (w / 2 + 0.9), 0.91, d / 2 - 18.6, 0.7, 0.02, 0.7, hex(0x2e3032), '');
}

/** Small airport tug / tractor (generic). */
export function tug(g, x, z, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const P = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  const yellow = hex(0xd9a419);
  g.finish(0, 0.45, 0.35);
  const body = P(0, 0);
  g.turnedBox(body[0], 0.55, body[1], 1.1, 0.5, 2.0, yaw, yellow);
  const hood = P(0, 0.55);
  g.turnedBox(hood[0], 0.9, hood[1], 0.9, 0.35, 0.8, yaw, yellow);
  const seat = P(0, -0.45);
  g.turnedBox(seat[0], 0.95, seat[1], 0.5, 0.35, 0.45, yaw, RUBBER);
  g.finish(0, 0.2, 0.1);
  for (const [u, v] of [[-0.62, 0.65], [0.62, 0.65], [-0.62, -0.65], [0.62, -0.65]]) {
    const p = P(u, v);
    g.rod([p[0] - c * 0.12, 0.28, p[1] + s * 0.12], [p[0] + c * 0.12, 0.28, p[1] - s * 0.12], 0.28, 0.28, RUBBER, 8);
  }
}

/** Arched (barrel-roof) hangar: low side walls, segmental arch, end walls with sliding doors on the front. */
export function archHangar(g, b, lod) {
  const w = b.width, d = b.depth, E = b.eave, R = b.ridge;
  const rise = R - E, half = w / 2;
  const r = (half * half + rise * rise) / (2 * rise);
  const cy = R - r;
  const a0 = Math.asin(half / r);
  const seg = lod === 'far' ? 8 : 18;
  const arc = [];
  for (let i = 0; i <= seg; i++) {
    const a = -a0 + (2 * a0 * i) / seg;
    arc.push([r * Math.sin(a), cy + r * Math.cos(a)]);
  }
  const wall = colourOf(b.walls), roof = colourOf(b.roof), end = colourOf(b.endWall);
  const over = 0.35;
  // side walls
  g.finish(RIB, 0.5, 0.45);
  for (const s of [-1, 1]) g.quad([s * half, 0, -d / 2], [s * half, 0, d / 2], [s * half, E, d / 2], [s * half, E, -d / 2], wall, [s, 0, 0]);
  // roof arch (ribs run over the arch, so the profile repeats along the length)
  g.finish(RIB, 0.38, 0.65);
  for (let i = 0; i < seg; i++) {
    const [xa, ya] = arc[i], [xb, yb] = arc[i + 1];
    const nx = (xa + xb) / 2, ny = (ya + yb) / 2 - cy;
    g.quad([xa, ya, -d / 2 - over], [xb, yb, -d / 2 - over], [xb, yb, d / 2 + over], [xa, ya, d / 2 + over], roof, [nx, ny, 0]);
    g.finish(0, 0.2, 0.1).quad([xa, ya - 0.12, -d / 2 - over], [xb, yb - 0.12, -d / 2 - over], [xb, yb - 0.12, d / 2 + over], [xa, ya - 0.12, d / 2 + over], tint(roof, 0.65), [0, -1, 0]);
    g.finish(RIB, 0.38, 0.65);
  }
  // end walls (fan from the eave line to the arch); the closed sliding doors stand in front of the door end
  const dw = b.door.width, dh = b.door.height;
  for (const sz of [-1, 1]) {
    const zf = sz * d / 2;
    const n = [0, 0, sz];
    g.finish(RIB, 0.45, 0.45);
    g.quad([-half, 0, zf], [half, 0, zf], [half, E, zf], [-half, E, zf], end, n);
    for (let i = 0; i < seg; i++) {
      const [xa, ya] = arc[i], [xb, yb] = arc[i + 1];
      g.quad([xa, E, zf], [xb, E, zf], [xb, yb, zf], [xa, ya, zf], end, n);
    }
  }
  // sliding doors: four leaves on a top track, slightly proud of the end wall
  const leaves = 4;
  g.finish(RIB, 0.45, 0.5);
  const doorCol = tint(end, 0.92);
  for (let i = 0; i < leaves; i++) {
    const x0 = -dw / 2 + (i * dw) / leaves, x1 = x0 + dw / leaves;
    const z = d / 2 + 0.1 + (i % 2) * 0.1;
    g.box((x0 + x1) / 2, dh / 2, z, x1 - x0 + 0.08, dh, 0.08, doorCol, 'b');
    if (lod !== 'far') g.finish(0, 0.3, 0.2).box((x0 + x1) / 2, dh / 2, z + 0.045, 0.06, dh - 0.1, 0.01, STRAP, 'b'), g.finish(RIB, 0.45, 0.5);
  }
  if (lod === 'far') return;
  // Top track with its hangers, running past the opening so the leaves can stack, and the rails they roll on, let
  // into a concrete sill; pull handles and corner guards on the leaves.
  g.finish(0, 0.3, 0.3).box(0, dh + 0.12, d / 2 + 0.2, w * 0.96, 0.2, 0.26, hex(0x4b4e52), '');
  g.finish(0, 0.75, 0.05).box(0, -0.12, d / 2 + 0.32, dw + 1.6, 0.3, 0.62, CONCRETE, 'b');
  for (const z of [0.1, 0.2]) g.finish(0, 0.6, 0.45).box(0, 0.035, d / 2 + z, dw + 1.2, 0.03, 0.035, hex(0x5a4a40), 'b');
  for (let i = 0; i < leaves; i++) {
    const x0 = -dw / 2 + (i * dw) / leaves, lw = dw / leaves, z = d / 2 + 0.145 + (i % 2) * 0.1;
    g.finish(0, 0.35, 0.25);
    for (const u of [0.12, lw - 0.12]) g.box(x0 + u, dh / 2, z + 0.012, 0.09, dh - 0.06, 0.03, tint(end, 0.7), 'b');
    g.box(x0 + lw / 2, 0.16, z + 0.012, lw - 0.1, 0.22, 0.03, tint(end, 0.7), 'b');
    g.box(x0 + (i < 2 ? lw - 0.32 : 0.32), 1.15, z + 0.05, 0.04, 0.42, 0.05, hex(0xb7b9b8), '');
  }
  for (const sz of [-1, 1]) louvre(g, 0, E + rise * 0.72, sz * d / 2, sz, 1.6, 0.9);
  electricService(g, half, -d / 2 + 2.2, E, 1);
  bollards(g, dw / 2 + 0.6, d / 2 + 1.0);
  for (const z of [-d * 0.3, 0, d * 0.3]) turbineVent(g, 0, R + 0.08, z);
  footing(g, w, d);
  for (const sx of [-1, 1]) downspout(g, sx * (half + 0.05), d / 2 - 0.3, E, wall, [sx, 0]), downspout(g, sx * (half + 0.05), -d / 2 + 0.3, E, wall, [sx, 0]);
  // two personnel doors on the south (local left) side, with concrete stoops; wall packs on the door end
  walkDoor(g, -half, d / 2 - 6.5, [-1, 0, 0], hex(0x3d6f8e));
  walkDoor(g, -half, -d / 2 + 7.5, [-1, 0, 0], hex(0x3d6f8e));
  wallPack(g, -dw / 2 + 1.2, dh + 0.6, d / 2, [0, 0, 1], SODIUM);
  wallPack(g, dw / 2 - 1.2, dh + 0.6, d / 2, [0, 0, 1], SODIUM);
}

/** Four-bay hangar with the doors in the long eave wall; the family bay stands open with a lit interior. */
export function rowHangar(g, b, lod, signs) {
  const w = b.width, d = b.depth, E = b.eave, R = b.ridge;
  const bays = rowBays(b);
  const wall = colourOf(b.walls), roof = colourOf(b.roof), trim = colourOf(b.trim);
  const dh = b.door.height;
  // back wall (eave wall) and gable ends at +-x. Use a rotated gable writer: ridge runs along x.
  g.finish(RIB, 0.5, 0.45);
  g.quad([-w / 2, 0, -d / 2], [w / 2, 0, -d / 2], [w / 2, E, -d / 2], [-w / 2, E, -d / 2], wall, [0, 0, -1]);
  for (const s of [-1, 1]) {
    const x = s * w / 2;
    g.quad([x, 0, -d / 2], [x, 0, d / 2], [x, E, d / 2], [x, E, -d / 2], wall, [s, 0, 0]);
    g.tri([x, E, -d / 2], [x, E, d / 2], [x, R, 0], wall, [s, 0, 0]);
  }
  // front wall: header above the doors, wall between neighbouring doors
  g.quad([-w / 2, dh + 0.25, d / 2], [w / 2, dh + 0.25, d / 2], [w / 2, E, d / 2], [-w / 2, E, d / 2], wall, [0, 0, 1]);
  let edge = w / 2;
  for (const bay of [...bays, null]) {
    const x0 = bay ? bay.xc + bay.door.width / 2 : -w / 2;
    if (edge - x0 > 0.01) g.quad([x0, 0, d / 2], [edge, 0, d / 2], [edge, dh + 0.25, d / 2], [x0, dh + 0.25, d / 2], wall, [0, 0, 1]);
    if (bay) edge = bay.xc - bay.door.width / 2;
  }
  // doors, numbered 1..4 from the NE end (estimated numbering)
  for (const [i, bay] of bays.entries()) {
    const xc = bay.xc, dw = bay.door.width;
    const open = bay.family ? 1 : 0;
    if (!open) {
      g.finish(0, 0.1, 0.02).quad([xc - dw / 2, 0.01, d / 2 - 0.05], [xc + dw / 2, 0.01, d / 2 - 0.05], [xc + dw / 2, dh, d / 2 - 0.05], [xc - dw / 2, dh, d / 2 - 0.05], DARK, [0, 0, 1]);
    } else if (lod === 'far') openingGlow(g, xc - dw / 2, xc + dw / 2, dh + 0.25, d / 2 - 0.3);
    bifoldDoor(g, xc, d / 2, dw, dh, tint(wall, 0.97), open, lod);
    if (lod === 'far') continue;
    if (open) g.sign({ text: String(i + 1), at: [xc - dw / 2 + 0.6, dh + 0.62, d / 2 + 0.02], width: 0.36, height: 0.4, colour: '#1d2733' });
    else g.sign({ text: String(i + 1), at: [xc - dw / 2 + 0.75, dh - 0.55, d / 2 + 0.16], width: 0.55, height: 0.62, colour: '#1d2733' });
  }
  // roof: ridge along x. Write it in a frame turned a quarter so gableRoof (ridge along z) can be reused.
  {
    const { ox, oy, oz, yaw } = g;
    g.frame(ox, oy, oz, yaw + Math.PI / 2);
    gableRoof(g, d, w, E, R, roof, trim, { lod, over: 0.4 });
    g.frame(ox, oy, oz, yaw);
  }
  if (lod === 'far') return;
  footing(g, w, d);
  g.finish(0, 0.3, 0.35);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * (w / 2 + 0.02), E / 2, sz * (d / 2 + 0.02), 0.12, E, 0.12, trim, 'b');
  for (const sx of [-1, 1]) downspout(g, sx * (w / 2 - 0.3), d / 2 + 0.1, E, trim), downspout(g, sx * (w / 2 - 0.3), -d / 2 - 0.1, E, trim);
  for (const bay of bays) wallPack(g, bay.xc + bay.door.width / 2 - 0.4, E - 0.15, d / 2, [0, 0, 1], SODIUM);
  walkDoor(g, w / 2, 2.0, [1, 0, 0], hex(0xe2e1dc));
  for (const [i, bay] of bays.entries()) {
    turbineVent(g, bay.xc, R + 0.05, -0.05);
  }
  electricService(g, -w / 2, -d / 2 + 2.2, E, -1);
  for (const x of [-w / 2 + 0.15, ...bays.slice(1).map((bay) => bay.x1)]) extinguisherBox(g, x, d / 2 + 0.02);
}

/** Portable T-hangar: wide front section, narrow tail section, one gable roof front-to-back. */
export function portaHangar(g, b, lod, signs, number = '') {
  const w = b.width, d = b.depth, E = b.eave, R = b.ridge;
  const t = b.tail;
  const zs = -d / 2 + t.depth; // where the tail section begins
  const wall = colourOf(b.walls), roof = colourOf(b.roof);
  const slope = (R - E) / (w / 2);
  const yAt = (x) => R - slope * Math.abs(x);
  g.finish(RIB, 0.55, 0.45);
  // wide front section side walls
  for (const s of [-1, 1]) g.quad([s * w / 2, 0, zs], [s * w / 2, 0, d / 2], [s * w / 2, E, d / 2], [s * w / 2, E, zs], wall, [s, 0, 0]);
  // shoulders (rear wall of the wide section either side of the tail)
  for (const [xa, xb] of [[-w / 2, t.x0], [t.x1, w / 2]]) {
    g.quad([xa, 0, zs], [xb, 0, zs], [xb, yAt(xb), zs], [xa, yAt(xa) , zs], wall, [0, 0, -1]);
  }
  // tail section sides and back
  for (const x of [t.x0, t.x1]) {
    const s = Math.sign(x || 1);
    g.quad([x, 0, -d / 2], [x, 0, zs], [x, yAt(x), zs], [x, yAt(x), -d / 2], wall, [s, 0, 0]);
  }
  g.quad([t.x0, 0, -d / 2], [t.x1, 0, -d / 2], [t.x1, yAt(t.x1), -d / 2], [t.x0, yAt(t.x0), -d / 2], wall, [0, 0, -1]);
  g.tri([t.x0, yAt(t.x0), -d / 2], [t.x1, yAt(t.x1), -d / 2], [0, R, -d / 2], wall, [0, 0, -1]);
  // front: header and gable over a full-width bi-fold door
  const dw = w - 0.8, dh = E - 0.35;
  g.quad([-w / 2, dh, d / 2], [w / 2, dh, d / 2], [w / 2, E, d / 2], [-w / 2, E, d / 2], wall, [0, 0, 1]);
  g.tri([-w / 2, E, d / 2], [w / 2, E, d / 2], [0, R, d / 2], wall, [0, 0, 1]);
  for (const s of [-1, 1]) g.quad([s * w / 2, 0, d / 2], [s * dw / 2, 0, d / 2], [s * dw / 2, dh, d / 2], [s * w / 2, dh, d / 2], wall, [0, 0, 1]);
  g.finish(0, 0.1, 0.02).quad([-dw / 2, 0.01, d / 2 - 0.05], [dw / 2, 0.01, d / 2 - 0.05], [dw / 2, dh, d / 2 - 0.05], [-dw / 2, dh, d / 2 - 0.05], DARK, [0, 0, 1]);
  bifoldDoor(g, 0, d / 2, dw, dh - 0.25, tint(wall, 1.03), 0, lod);
  // roof over both sections: the wide part and the tail part share the slope planes
  g.finish(RIB, 0.4, 0.7);
  const over = 0.25;
  const roofPart = (xa, za, zb) => {
    for (const s of [-1, 1]) {
      const x = s * (xa + over);
      g.quad([x, yAt(xa) - slope * over, za], [0, R, za], [0, R, zb], [x, yAt(xa) - slope * over, zb], roof, [s * 0.2, 1, 0]);
    }
  };
  roofPart(w / 2, zs, d / 2 + over);
  roofPart(Math.max(-t.x0, t.x1), -d / 2 - over, zs);
  if (lod === 'far') return;
  g.finish(0, 0.25, 0.35).box(0, R + 0.03, 0, 0.5, 0.06, d + 0.5, tint(roof, 0.92), '');
  footing(g, w, d - t.depth);
  wallPack(g, 0, E - 0.1, d / 2, [0, 0, 1], SODIUM);
  if (number) g.sign({ text: number, at: [-dw / 2 + 0.7, dh - 0.75, d / 2 + 0.16], width: 0.45, height: 0.5, colour: '#1d2733' });
}

/** Small gable shed (storage or beacon equipment) with a man door and, if wide enough, an overhead door. */
export function shed(g, b, lod) {
  const w = b.width, d = b.depth, E = b.eave, R = b.ridge;
  const wall = colourOf(b.walls), roof = colourOf(b.roof);
  const big = w > 6;
  const hole = big ? { x0: -1.6, x1: 1.6, top: 2.8 } : null;
  g.finish(RIB, 0.6, 0.4);
  for (const s of [-1, 1]) g.quad([s * w / 2, 0, -d / 2], [s * w / 2, 0, d / 2], [s * w / 2, E, d / 2], [s * w / 2, E, -d / 2], wall, [s, 0, 0]);
  gableEnd(g, w, E, R, -d / 2, -1, wall);
  gableEnd(g, w, E, R, d / 2, 1, wall, hole);
  if (big) {
    g.finish(0.15, 0.4, 0.4).box(0, 1.4, d / 2 + 0.03, 3.2, 2.8, 0.06, hex(0xf0efe9), 'b');
  }
  gableRoof(g, w, d, E, R, roof, roof, { lod, over: 0.25, gableOver: 0.2 });
  if (lod === 'far') return;
  footing(g, w, d);
  walkDoor(g, big ? w / 2 - 1.0 : 0, d / 2, [0, 0, 1], big ? hex(0xe2e1dc) : tint(wall, 0.85), { lamp: true });
}

/** Simplified far versions keep the silhouette and roof colours only. */
export function buildHangar(g, b, lod, signs, number) {
  switch (b.kind) {
    case 'arch':
      return archHangar(g, b, lod);
    case 'row':
      return rowHangar(g, b, lod, signs);
    case 'porta':
      return portaHangar(g, b, lod, signs, number);
    case 'shed':
      return shed(g, b, lod);
    default:
      return gableHangar(g, b, lod, signs);
  }
}
