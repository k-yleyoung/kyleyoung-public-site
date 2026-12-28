// A lived-in layer over an owned home's interior (interior-view.js draws the room and its main furniture):
// wall cabinets and appliances in the kitchen, dining chairs, cushions, a coffee table, plants, pictures,
// coats by the door, towels in the bath, and lamps that really light the rooms at night. One merged,
// vertex-coloured mesh plus a small glow mesh and at most three point lights, built once on entering.
import * as THREE from 'three';
import { STYLES } from './home-style.js';

const WALL = 0.15;
const WALL_H = 2.6;
const _c = new THREE.Color();
const lin = (hex) => { _c.setHex(hex); return [_c.r, _c.g, _c.b]; };
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

/** Boxes and prisms with normals and vertex colours, in layout coordinates. */
class Mesher {
  constructor() { this.p = []; this.n = []; this.c = []; }
  tri(a, b, c, n, col) {
    for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.n.push(n[0], n[1], n[2]); this.c.push(col[0], col[1], col[2]); }
  }
  quad(a, b, c, d, n, col) { this.tri(a, b, c, n, col); this.tri(a, c, d, n, col); }
  /** Box of size w x h x d centred at (x, y, z), turned by yaw about +y (three.js sense). */
  box(w, h, d, x, y, z, col, yaw = 0) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const at = (lx, ly, lz) => [x + lx * cy + lz * sy, y + ly, z - lx * sy + lz * cy];
    const dir = (lx, lz) => [lx * cy + lz * sy, 0, -lx * sy + lz * cy];
    const X = w / 2, Y = h / 2, Z = d / 2;
    this.quad(at(-X, Y, -Z), at(-X, Y, Z), at(X, Y, Z), at(X, Y, -Z), [0, 1, 0], col);
    this.quad(at(-X, -Y, Z), at(-X, -Y, -Z), at(X, -Y, -Z), at(X, -Y, Z), [0, -1, 0], mul(col, 0.8));
    this.quad(at(X, -Y, -Z), at(X, Y, -Z), at(X, Y, Z), at(X, -Y, Z), dir(1, 0), col);
    this.quad(at(-X, -Y, Z), at(-X, Y, Z), at(-X, Y, -Z), at(-X, -Y, -Z), dir(-1, 0), col);
    this.quad(at(X, -Y, Z), at(X, Y, Z), at(-X, Y, Z), at(-X, -Y, Z), dir(0, 1), col);
    this.quad(at(-X, -Y, -Z), at(-X, Y, -Z), at(X, Y, -Z), at(X, -Y, -Z), dir(0, -1), col);
  }
  /** Upright prism (n sides) from radius r0 at y0 to r1 at y1, centred on (x, z). */
  prism(r0, r1, y0, y1, x, z, col, n = 8) {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
      const p = (a, r, y) => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
      this.quad(p(a0, r0, y0), p(a0, r1, y1), p(a1, r1, y1), p(a1, r0, y0), [Math.cos(am), 0, Math.sin(am)], col);
      this.tri([x, y1, z], p(a1, r1, y1), p(a0, r1, y1), [0, 1, 0], col);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}

/** A prop's own frame: length L along its wall, depth D, front toward local -z (interior-view.js convention). */
function frame(p) {
  const r = p.rot ?? 0, c = Math.cos(r), s = Math.sin(r);
  const sideways = Math.abs(s) > 0.5;
  return {
    L: sideways ? p.d : p.w, D: sideways ? p.w : p.d, h: p.h ?? 1, yaw: -r,
    at: (lx, lz) => [p.x + lx * c - lz * s, p.z + lx * s + lz * c],
  };
}

const overlaps = (a, b, m = 0) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + m;

function hash(n) {
  let h = (n | 0) ^ 0x9e3779b9;
  return () => { h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^= h >>> 15) >>> 0) / 4294967296; };
}

/**
 * Dress an owned home. `inside` is roam.inside (group, layout); `type` the listing type; `styleId` a
 * home-style.js STYLES key. Adds collision footprints for the new furniture to layout.props.
 * Returns {group, setNight(level)} where level 0..1 turns the lamps up.
 */
export function decorateHome(inside, { styleId = 'midcentury', seed = 1 } = {}) {
  const { layout } = inside;
  const style = STYLES[styleId] ?? STYLES.midcentury;
  const m = new Mesher(), glow = new Mesher();
  const rnd = hash(seed);
  const C = {
    wood: lin(style.wood), dark: lin(style.dark), fabric: lin(style.fabric), metal: lin(style.metal), cabinet: lin(style.cabinet),
    accent: style.accent.map(lin), white: lin(0xeeebe3), steel: lin(0xb4b9bd), black: lin(0x1c1d1f), clay: lin(0xa65f3e),
    leaf: lin(0x3f6b3a), leaf2: lin(0x557f43), paper: lin(0xf2efe6), warm: [1.0, 0.86, 0.62],
  };
  const props = layout.props;
  const rooms = layout.rooms ?? [];
  const wallH = layout.wallHeight ?? WALL_H;
  const keep = [
    ...(layout.doors ?? []).map((d) => ({ x: d.x, z: d.z, w: 1.7, d: 1.7 })),
    ...(layout.entry ? [{ x: layout.entry[0], z: layout.entry[1], w: 1.5, d: 1.5 }] : []),
    ...(layout.homeSpots ?? []).map((s) => ({ x: s.x, z: s.z, w: 0.8, d: 0.8 })),
  ];
  const roomAt = (x, z) => rooms.find((r) => Math.abs(x - r.x) <= r.w / 2 && Math.abs(z - r.z) <= r.d / 2) ?? null;
  const inRoom = (rect, room, inset = 0.1) => room && Math.abs(rect.x - room.x) + rect.w / 2 <= room.w / 2 - WALL / 2 - inset
    && Math.abs(rect.z - room.z) + rect.d / 2 <= room.d / 2 - WALL / 2 - inset;
  const free = (rect, room, gap = 0.06) => inRoom(rect, room) && !keep.some((k) => overlaps(rect, k)) && !props.some((q) => overlaps(rect, q, gap));
  const solid = (x, z, w, d, h) => props.push({ kind: 'decor', x, z, w, d, h, rot: 0 });
  /** Within `m` of a window's edge: place-view.js notes where it drew them. */
  const atWindow = (x, z, m) => (layout.windows ?? []).some((p) => Math.hypot(p.x - x, p.z - z) < p.w / 2 + m);
  const lights = [];
  const lamp = (x, y, z, power, colour = 0xffd29a) => { if (lights.length < 3) lights.push({ x, y, z, power, colour }); };
  const livingLamp = [];
  const floorLamp = (x, z) => {
    m.prism(0.16, 0.16, 0, 0.03, x, z, C.metal, 10);
    m.prism(0.015, 0.015, 0.03, 1.45, x, z, C.metal, 6);
    m.prism(0.2, 0.14, 1.42, 1.72, x, z, lin(0xe9dfc8), 10);
    glow.prism(0.205, 0.145, 1.42, 1.72, x, z, C.warm, 10);
    lamp(x, 1.5, z, 1.6);
    solid(x, z, 0.42, 0.42, 1.75);
  };

  // ---------- kitchen ----------
  for (const p of props.filter((q) => q.kind === 'kitchen-counter')) {
    const f = frame(p), h = f.h, back = f.D / 2;
    const cook = f.L * 0.23, sink = -f.L * 0.22;
    const otr = !['modern', 'industrial', 'rustic'].includes(styleId);
    const segs = [[-f.L / 2 + 0.01, cook - 0.38], [cook + 0.38, f.L / 2 - 0.01]];
    if (wallH >= 2.3) {
      for (const [a, b] of segs) {
        if (b - a < 0.3) continue;
        const [x, z] = f.at((a + b) / 2, back - 0.17);
        m.box(b - a, 0.7, 0.34, x, 1.8, z, C.cabinet, f.yaw);
        const doors = Math.max(1, Math.round((b - a) / 0.45));
        for (let k = 0; k < doors; k++) {
          const u = a + ((k + 0.5) * (b - a)) / doors;
          const [dx, dz] = f.at(u, back - 0.345);
          m.box((b - a) / doors - 0.03, 0.64, 0.02, dx, 1.8, dz, mul(C.cabinet, 0.94), f.yaw);
          const [hx, hz] = f.at(u + ((b - a) / doors / 2 - 0.08) * (k % 2 ? -1 : 1), back - 0.36);
          m.box(0.02, 0.12, 0.02, hx, 1.56, hz, C.metal, f.yaw);
        }
        const [gx, gz] = f.at((a + b) / 2, back - 0.3);
        glow.box(b - a - 0.06, 0.015, 0.03, gx, 1.443, gz, C.warm, f.yaw);
      }
      const [hx, hz] = f.at(cook, back - (otr ? 0.19 : 0.24));
      if (otr) {
        m.box(0.76, 0.42, 0.38, hx, 1.66, hz, C.steel, f.yaw);
        const [wx, wz] = f.at(cook - 0.07, back - 0.385);
        m.box(0.48, 0.28, 0.01, wx, 1.67, wz, C.black, f.yaw);
      } else {
        m.box(0.76, 0.16, 0.48, hx, 1.62, hz, C.steel, f.yaw);
        const [fx, fz] = f.at(cook, back - 0.14);
        m.box(0.3, wallH - 1.7, 0.24, fx, (wallH + 1.7) / 2, fz, C.steel, f.yaw);
      }
    }
    // Worktop clutter between the sink and the cooktop, and at the free ends.
    const spots = [[-f.L / 2 + 0.2, sink - 0.3], [sink + 0.3, cook - 0.31], [cook + 0.31, f.L / 2 - 0.15]];
    const items = [
      (u) => { const [x, z] = f.at(u, -0.02); m.box(0.27, 0.19, 0.16, x, h + 0.095, z, styleId === 'modern' ? C.black : C.steel, f.yaw);
        const [sx, sz] = f.at(u, -0.02); m.box(0.2, 0.01, 0.03, sx, h + 0.195, sz, C.black, f.yaw); },
      (u) => { const [x, z] = f.at(u, 0.05); m.prism(0.095, 0.08, h, h + 0.22, x, z, C.accent[0]); m.prism(0.02, 0.02, h + 0.22, h + 0.25, x, z, C.black, 6); },
      (u) => { const [x, z] = f.at(u, 0); m.prism(0.07, 0.15, h, h + 0.08, x, z, C.white, 10);
        for (const [dx, dz, c] of [[-0.04, 0, lin(0xc23b2e)], [0.04, 0.02, lin(0xe0b03a)], [0, -0.04, lin(0x7bae3f)]]) m.box(0.065, 0.065, 0.065, x + dx, h + 0.1, z + dz, c); },
      (u) => { const [x, z] = f.at(u, 0.12); m.box(0.12, 0.22, 0.14, x, h + 0.11, z, C.dark, f.yaw);
        const [bx, bz] = f.at(u - 0.02, -0.08); m.box(0.34, 0.02, 0.24, bx, h + 0.01, bz, C.wood, f.yaw); },
    ];
    let k = Math.floor(rnd() * items.length);
    for (const [a, b] of spots) {
      if (b - a < 0.3) continue;
      items[k++ % items.length]((a + b) / 2);
    }
    const [lx, lz] = f.at(0, -0.4);
    lamp(lx, 1.35, lz, 0.75, 0xffe3b8);
  }
  for (const p of props.filter((q) => q.kind === 'fridge')) {
    const f = frame(p);
    for (let k = 0; k < 5; k++) {
      const [x, z] = f.at((rnd() - 0.5) * f.L * 0.6, -f.D / 2 - 0.006);
      m.box(k === 4 ? 0.14 : 0.05, k === 4 ? 0.18 : 0.05, 0.008, x, 1.05 + rnd() * 0.5, z, k === 4 ? C.paper : C.accent[k % 3], f.yaw);
    }
  }
  // ---------- dining ----------
  for (const p of props.filter((q) => q.kind === 'table')) {
    const f = frame(p), room = roomAt(p.x, p.z);
    const sides = f.L >= 1.0 ? [-f.L / 4, f.L / 4] : [0];
    for (const s of [-1, 1]) for (const u of sides) {
      const [x, z] = f.at(u, s * (f.D / 2 + 0.24));
      const rect = { x, z, w: 0.46, d: 0.46 };
      if (!free(rect, room, 0.02)) continue;
      const yaw = f.yaw + (s > 0 ? Math.PI : 0);
      m.box(0.42, 0.05, 0.42, x, 0.45, z, C.wood, yaw);
      for (const [a, b] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
        const [lx, lz] = [x + a * Math.cos(yaw) + b * Math.sin(yaw), z - a * Math.sin(yaw) + b * Math.cos(yaw)];
        m.box(0.035, 0.45, 0.035, lx, 0.225, lz, C.dark);
      }
      const [bx, bz] = [x + Math.sin(yaw) * 0.2, z + Math.cos(yaw) * 0.2];
      m.box(0.42, 0.46, 0.035, bx, 0.7, bz, C.wood, yaw);
      solid(x, z, 0.44, 0.44, 0.9);
    }
    for (const u of sides) {
      for (const s of [-1, 1]) {
        const [x, z] = f.at(u, s * (f.D / 2 - 0.17));
        m.box(0.34, 0.006, 0.26, x, f.h + 0.003, z, C.accent[2], f.yaw);
      }
    }
    const [vx, vz] = f.at(0, 0);
    m.prism(0.05, 0.07, f.h, f.h + 0.2, vx, vz, C.white, 8);
    for (let k = 0; k < 5; k++) m.box(0.05, 0.05, 0.05, vx + (rnd() - 0.5) * 0.12, f.h + 0.24 + rnd() * 0.06, vz + (rnd() - 0.5) * 0.12, C.accent[k % 3]);
  }
  // ---------- living room ----------
  for (const p of props.filter((q) => q.kind === 'sofa')) {
    const f = frame(p), room = roomAt(p.x, p.z);
    for (const s of [-1, 1]) {
      const [x, z] = f.at(s * (f.L / 2 - 0.42), f.D / 2 - 0.36);
      m.box(0.4, 0.38, 0.12, x, 0.66, z, C.accent[s > 0 ? 0 : 1], f.yaw + s * 0.12);
    }
    const [tx, tz] = f.at(f.L / 2 - 0.1, 0.02);
    m.box(0.24, 0.66, f.D * 0.8, tx, 0.34, tz, mul(C.accent[2], 0.9), f.yaw);
    // Coffee table with the day's clutter: the first size and spot in front of the sofa that is free.
    let table = null;
    for (const [len, gap, shift] of [[1.15, 0.62, 0], [1.0, 0.5, 0], [0.9, 0.5, 0.35], [0.9, 0.5, -0.35], [0.75, 0.45, 0]]) {
      const ct = { L: Math.min(len, f.L * 0.55), D: 0.52, back: f.D / 2 + gap + 0.26 };
      const [cx, cz] = f.at(shift, -ct.back);
      const sideways = Math.abs(Math.sin(p.rot ?? 0)) > 0.5;
      const rect = { x: cx, z: cz, w: sideways ? ct.D : ct.L, d: sideways ? ct.L : ct.D };
      if (free(rect, room)) { table = { ct, cx, cz, rect, shift }; break; }
    }
    if (table) {
      const { ct, cx, cz, rect, shift } = table;
      m.box(ct.L, 0.04, ct.D, cx, 0.42, cz, C.wood, f.yaw);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const [lx, lz] = f.at(shift + a * (ct.L / 2 - 0.05), -ct.back + b * (ct.D / 2 - 0.05));
        m.box(0.04, 0.4, 0.04, lx, 0.2, lz, C.dark);
      }
      const [mx, mz] = f.at(shift - ct.L * 0.2, -ct.back);
      m.box(0.28, 0.012, 0.21, mx, 0.447, mz, C.accent[0], f.yaw + 0.2);
      m.box(0.27, 0.01, 0.2, mx + 0.02, 0.458, mz, C.paper, f.yaw - 0.1);
      const [ux, uz] = f.at(shift + ct.L * 0.25, -ct.back + 0.07);
      m.prism(0.04, 0.04, 0.44, 0.54, ux, uz, C.white, 8);
      const [rx, rz] = f.at(shift + ct.L * 0.05, -ct.back - 0.13);
      m.box(0.05, 0.02, 0.17, rx, 0.45, rz, C.black, f.yaw + 0.3);
      solid(cx, cz, rect.w, rect.d, 0.45);
    }
    // A floor lamp at one end, a side table and lamp at the other.
    let lit = false;
    for (const s of [1, -1]) {
      const [x, z] = f.at(s * (f.L / 2 + 0.3), f.D / 2 - 0.28);
      if (!free({ x, z, w: 0.42, d: 0.42 }, room, 0.03)) continue;
      if (!lit) { floorLamp(x, z); lit = true; }
      else {
        m.box(0.42, 0.55, 0.42, x, 0.275, z, C.wood);
        m.prism(0.06, 0.05, 0.55, 0.85, x, z, C.accent[1], 8);
        m.prism(0.16, 0.11, 0.82, 1.02, x, z, lin(0xe9dfc8), 10);
        glow.prism(0.165, 0.115, 0.82, 1.02, x, z, C.warm, 10);
        solid(x, z, 0.42, 0.42, 1.2);
      }
    }
    if (!lit && room) livingLamp.push(room);
  }
  // No room by the sofa: the floor lamp goes in a free corner of the living room.
  for (const room of livingLamp) {
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const x = room.x + sx * (room.w / 2 - WALL / 2 - 0.34), z = room.z + sz * (room.d / 2 - WALL / 2 - 0.34);
      if (!free({ x, z, w: 0.42, d: 0.42 }, room, 0.03)) continue;
      floorLamp(x, z);
      break;
    }
  }
  for (const p of props.filter((q) => q.kind === 'tv')) {
    const f = frame(p);
    const [x, z] = f.at(f.L * 0.3, 0.02);
    m.box(0.3, 0.05, 0.22, x, 0.52, z, C.black, f.yaw);
    const [sx, sz] = f.at(0, -0.06);
    m.box(f.L * 0.6, 0.07, 0.09, sx, 0.535, sz, C.black, f.yaw);
  }
  // ---------- bedrooms ----------
  let bedLamp = false;
  for (const p of props.filter((q) => q.kind === 'bed')) {
    const f = frame(p);
    const [x, z] = f.at(0, -f.D / 2 + 0.26);
    m.box(f.L - 0.02, 0.05, 0.36, x, (f.h ?? 0.6) + 0.085, z, C.accent[(Math.round(p.x * 7) & 1) + 1], f.yaw);
    const [sx, sz] = f.at(f.L / 2 + 0.25, -f.D / 2 + 0.1);
    if (!keep.some((k) => overlaps({ x: sx, z: sz, w: 0.3, d: 0.3 }, k))) {
      for (const d of [-0.06, 0.06]) { const [a, b] = [sx + d * Math.cos(f.yaw), sz - d * Math.sin(f.yaw)]; m.box(0.09, 0.05, 0.25, a, 0.025, b, C.accent[0], f.yaw); }
    }
  }
  for (const p of props.filter((q) => q.kind === 'nightstand')) {
    const f = frame(p), h = f.h;
    const [bx, bz] = f.at(-0.06, -0.08);
    m.box(0.15, 0.03, 0.2, bx, h + 0.015, bz, C.accent[1], f.yaw + 0.25);
    const [lx, lz] = f.at(0, 0.056);
    glow.prism(0.133, 0.086, h + 0.2, h + 0.38, lx, lz, C.warm, 10);
    if (!bedLamp) { lamp(lx, h + 0.3, lz, 0.9); bedLamp = true; }
  }
  for (const p of props.filter((q) => q.kind === 'shelf')) {
    const f = frame(p);
    const [x, z] = f.at(f.L * 0.28, 0);
    m.prism(0.07, 0.09, f.h, f.h + 0.13, x, z, C.clay, 8);
    for (let k = 0; k < 4; k++) m.box(0.05, 0.16, 0.05, x + (rnd() - 0.5) * 0.12, f.h + 0.2 + rnd() * 0.06, z + (rnd() - 0.5) * 0.12, k & 1 ? C.leaf : C.leaf2);
  }
  // ---------- bathroom ----------
  for (const p of props.filter((q) => q.kind === 'vanity')) {
    const f = frame(p), room = roomAt(p.x, p.z);
    for (const s of [1, -1]) {
      const [x, z] = f.at(s * (f.L / 2 + 0.36), f.D / 2 - 0.04);
      if (!inRoom({ x, z, w: 0.5, d: 0.1 }, room, 0.02) || keep.some((k) => overlaps({ x, z, w: 0.5, d: 0.3 }, k))) continue;
      m.box(0.5, 0.025, 0.04, x, 1.2, z, C.steel, f.yaw);
      const [tx, tz] = f.at(s * (f.L / 2 + 0.36), f.D / 2 - 0.07);
      m.box(0.42, 0.62, 0.04, tx, 0.92, tz, C.accent[0], f.yaw);
      break;
    }
    const [sx, sz] = f.at(f.L * 0.3, 0.12);
    m.box(0.07, 0.11, 0.07, sx, f.h + 0.055, sz, C.accent[2], f.yaw);
  }
  for (const p of props.filter((q) => q.kind === 'tub')) {
    const f = frame(p);
    const [x, z] = f.at(0, -f.D / 2 - 0.3);
    m.box(0.7, 0.012, 0.45, x, 0.006, z, C.accent[1], f.yaw);
  }
  for (const p of props.filter((q) => q.kind === 'toilet')) {
    const f = frame(p);
    const [x, z] = f.at(f.L / 2 + 0.16, f.D / 2 - 0.06);
    m.prism(0.055, 0.055, 0.64, 0.74, x, z, C.white, 8);
  }
  // ---------- the way in: mat, shoes and coats ----------
  if (layout.entry) {
    const [ex, ez, eh] = layout.entry;
    const fx = Math.sin(eh), fz = -Math.cos(eh), tx = Math.cos(eh), tz = Math.sin(eh);
    m.box(0.9, 0.012, 0.55, ex + fx * 0.1, 0.006, ez + fz * 0.1, mul(C.dark, 0.9), -eh);
    const wallX = ex - fx * 0.68, wallZ = ez - fz * 0.68;
    for (const side of [1, -1]) {
      const hx = wallX + tx * side * 1.05, hz = wallZ + tz * side * 1.05;
      const room = roomAt(hx + fx * 0.3, hz + fz * 0.3);
      if (!room || atWindow(hx, hz, 0.35) || props.some((q) => overlaps({ x: hx + fx * 0.25, z: hz + fz * 0.25, w: 0.7, d: 0.7 }, q))) continue;
      m.box(0.6, 0.05, 0.03, hx + fx * 0.02, 1.68, hz + fz * 0.02, C.dark, -eh);
      for (const [o, col] of [[-0.16, C.accent[2]], [0.14, C.fabric]]) {
        m.box(0.34, 0.78, 0.13, hx + tx * o + fx * 0.09, 1.25, hz + tz * o + fz * 0.09, col, -eh);
      }
      for (const o of [-0.2, -0.05, 0.12, 0.27]) m.box(0.1, 0.07, 0.27, hx + tx * o + fx * 0.3, 0.035, hz + tz * o + fz * 0.3, o > 0 ? C.black : C.accent[0], -eh);
      break;
    }
  }
  // ---------- plants in free corners, a runner down the hall, pictures on the walls ----------
  for (const room of rooms) {
    const named = room.name ?? '';
    if (/hall/.test(named) && room.w * room.d > 3) {
      const long = room.d > room.w;
      const len = Math.max(0, (long ? room.d : room.w) - 1.6);
      if (len > 1) m.box(long ? 0.75 : len, 0.008, long ? len : 0.75, room.x, 0.012, room.z, C.accent[0]);
      continue;
    }
    if (!/living|kitchen|bed|dining|flat|office/.test(named)) continue;
    let planted = 0;
    for (const [sx, sz] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      if (planted >= (/living|flat/.test(named) ? 2 : 1)) break;
      const x = room.x + sx * (room.w / 2 - WALL / 2 - 0.32), z = room.z + sz * (room.d / 2 - WALL / 2 - 0.32);
      const rect = { x, z, w: 0.42, d: 0.42 };
      if (!free(rect, room, 0.04)) continue;
      const tall = rnd() > 0.45;
      m.prism(0.16, 0.2, 0, 0.32, x, z, C.clay, 10);
      m.prism(0.17, 0.17, 0.3, 0.32, x, z, mul(C.clay, 0.8), 10);
      const top = tall ? 1.5 : 0.75;
      if (tall) m.prism(0.018, 0.018, 0.32, top - 0.2, x, z, C.dark, 5);
      for (let k = 0; k < (tall ? 9 : 6); k++) {
        const a = rnd() * Math.PI * 2, r = 0.06 + rnd() * 0.16, y = (tall ? 0.7 : 0.38) + rnd() * (top - (tall ? 0.7 : 0.38));
        m.box(0.16, 0.035, 0.1, x + Math.cos(a) * r, y, z + Math.sin(a) * r, k & 1 ? C.leaf : C.leaf2, a);
      }
      solid(x, z, 0.38, 0.38, top);
      planted++;
    }
    // Pictures: the middle of each wall that has no door near it and nothing tall against it.
    let hung = 0;
    const edges = [
      [room.x, room.z + room.d / 2, 0, -1, room.w], [room.x, room.z - room.d / 2, 0, 1, room.w],
      [room.x + room.w / 2, room.z, -1, 0, room.d], [room.x - room.w / 2, room.z, 1, 0, room.d],
    ];
    for (const [cx, cz, nx, nz, span] of edges) {
      if (hung >= 2 || span < 1.6) continue;
      const spot = [0, 0.3, -0.3].map((k) => [cx + Math.abs(nz) * k * span, cz + Math.abs(nx) * k * span]).find(([u, v]) => !atWindow(u, v, 0.65));
      if (!spot) continue;
      const [wx, wz] = spot;
      const x = wx + nx * (WALL / 2 + 0.013), z = wz + nz * (WALL / 2 + 0.013);
      const nearDoor = (layout.doors ?? []).some((d) => Math.hypot(d.x - wx, d.z - wz) < 1.0)
        || (layout.entry && Math.hypot(layout.entry[0] - wx, layout.entry[1] - wz) < 1.4);
      const blocked = props.some((q) => (q.h ?? 1) > 1.05 && overlaps({ x: wx + nx * 0.4, z: wz + nz * 0.4, w: nx ? 0.8 : 0.9, d: nx ? 0.9 : 0.8 }, q));
      if (nearDoor || blocked) continue;
      const yaw = Math.atan2(nx, nz);
      const big = /living|flat/.test(named) && rnd() > 0.4;
      const W = big ? 0.9 : 0.56, H = big ? 0.6 : 0.44;
      m.box(W, H, 0.025, x, 1.6, z, style.art === 'photos' ? C.black : C.dark, yaw);
      artwork(m, style.art, x + nx * 0.014, z + nz * 0.014, yaw, W - 0.08, H - 0.08, C, rnd);
      hung++;
    }
  }

  const group = new THREE.Group();
  group.name = 'Home decor';
  const solidMesh = new THREE.Mesh(m.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  solidMesh.name = 'home-decor';
  group.add(solidMesh);
  const glowMesh = new THREE.Mesh(glow.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  glowMesh.name = 'home-lamps';
  glowMesh.visible = false;
  group.add(glowMesh);
  const points = lights.map((l) => {
    const light = new THREE.PointLight(l.colour, 0, 7.5, 2);
    light.position.set(l.x, l.y, l.z);
    light.userData.power = l.power;
    group.add(light);
    return light;
  });
  inside.group.add(group);
  return {
    group,
    lights: points.length,
    setNight(level) {
      const on = level > 0.05;
      glowMesh.visible = on;
      for (const light of points) light.intensity = on ? light.userData.power * 4.2 * level : 0;
    },
  };
}

function artwork(m, kind, x, z, yaw, W, H, C, rnd) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const at = (u, v, out = 0) => [x + u * cy + out * sy, 1.6 + v, z - u * sy + out * cy];
  const block = (u, v, w, h, col) => { const [px, py, pz] = at(u, v, 0.004); m.box(w, h, 0.006, px, py, pz, col, yaw); };
  if (kind === 'landscape') {
    block(0, H * 0.25, W, H * 0.5, lin(0x9ab9cf));
    block(0, -H * 0.05, W, H * 0.18, lin(0x6c8a57));
    block(0, -H * 0.3, W, H * 0.4, lin(0x8a7a4a));
    block(W * 0.25, H * 0.3, W * 0.12, H * 0.12, lin(0xf3e2a6));
  } else if (kind === 'portrait') {
    block(0, 0, W, H, lin(0x2f3a33));
    block(0, H * 0.05, W * 0.3, H * 0.42, lin(0xc9a184));
    block(0, -H * 0.3, W * 0.55, H * 0.32, lin(0x232326));
  } else if (kind === 'photos') {
    block(0, 0, W, H, C.white);
    for (const u of [-W / 3, 0, W / 3]) block(u, 0, W / 3.6, H * 0.6, [rnd() * 0.5 + 0.2, rnd() * 0.4 + 0.25, rnd() * 0.4 + 0.2]);
  } else {
    block(0, 0, W, H, lin(0xece6da));
    block(-W * 0.18, H * 0.1, W * 0.42, H * 0.55, C.accent[0]);
    block(W * 0.2, -H * 0.12, W * 0.32, H * 0.45, C.accent[1]);
    block(W * 0.05, H * 0.28, W * 0.18, H * 0.18, C.accent[2]);
  }
}
