// Joyful Seasons event room: original merged geometry, vertex-baked light falloff.
import * as THREE from 'three';
import { M, Mesher } from './vehicles-view.js';

const C = (hex, k = 1) => new THREE.Color(hex).toArray().map(v => Math.min(1, v * k));
const WALL = 0xe3d6c4, TRIM = 0xf6efe2, FLOOR = 0x8a6747, LINEN = 0xf7f3ea, GOLD = 0xc9a25a, DARK = 0x2a211b;
const CHAIR = 0x2d2c30, RUG = 0x7d3b34, RUG2 = 0xd9c193, BRASS = 0xb88e50, CREAM = 0xf1e8d8, IRON = 0x161616;
const hash = (i, j) => (((i * 73856093) ^ (j * 19349663)) >>> 0) % 997 / 997;
// Per-vertex coloured triangle appended straight into a Mesher (gradients for glow and contact shadows).
function ctri(m, a, b, c, ca, cb, cc, n = [0, 1, 0]) {
  m.p.push(...a, ...b, ...c); m.n.push(...n, ...n, ...n); m.c.push(...ca, ...cb, ...cc);
}

function hideRoof(material, height) {
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\nif (cameraPosition.y > ' + height.toFixed(3) + ') discard;');
  };
  return material;
}

export function buildSeasons(layout) {
  const s = layout.seasons, H = s.height;
  const body = new Mesher(), lit = new Mesher(), glass = new Mesher(), ceil = new Mesher(), mirror = new Mesher(), shade = new Mesher();
  const [nx, nz] = s.nook;
  const shadows = []; // [x, z, rx, rz, darkness, rotY]
  const lanterns = [[-1.55, 0.78], [-1.92, 0.46], [1.55, 0.78], [1.92, 0.46]].map(([dz, h]) => [nx - (h > 0.6 ? 0.34 : 0.3), nz + dz, h]);
  const group = new THREE.Group();
  group.name = 'Joyful Seasons event room';
  group.position.y = layout.levelY ?? 0;
  // Light sources (x, y, z, strength) used to bake falloff into floor/wall vertex colours.
  const lights = [[s.east - 0.2, 1.4, s.nook[1], 1.1], [s.mirrorX - 0.55, 1.2, s.south, 0.7],
    [s.mirrorX + 0.55, 1.2, s.south, 0.7], [-7.45, 1.2, s.north, 0.6], [-6.35, 1.2, s.north, 0.6],
    [s.west, 1.4, 0, 0.9], ...s.tables.map(x => [x, 2.9, s.tableZ, 0.55]), ...lanterns.map(([x, z, h]) => [x, h * 0.5, z, 0.3])];
  const fall = (x, y, z) => {
    let k = 0.42;
    for (const [lx, ly, lz, p] of lights) k += p / (1 + 0.32 * ((x - lx) ** 2 + (y - ly) ** 2 + (z - lz) ** 2));
    return Math.min(1.12, k);
  };
  const grid = (m, hex, nu, nv, at, want, vary = 0.06) => {
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = at(i / nu, j / nv), b = at((i + 1) / nu, j / nv), c = at((i + 1) / nu, (j + 1) / nv), d = at(i / nu, (j + 1) / nv);
      const mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2];
      const k = fall(...mid), warm = Math.max(0, k - 0.6) * 0.22; // warm lamp spill tint
      const col = C(hex, k * (1 - vary / 2 + vary * hash(i, j + (i % 3) * 5)));
      m.quad(a, b, c, d, [Math.min(1, col[0] * (1 + warm)), col[1], col[2] * (1 - warm)], want);
    }
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  // Floor: narrow staggered planks with tonal variety and warm falloff.
  grid(body, FLOOR, 80, 11, (u, v) => [lerp(s.west, s.east, u), 0, lerp(s.north, s.south, v)], [0, 1, 0], 0.26);
  // Side walls, rear wall, front wall (with openings) and baseboards/crown.
  grid(body, WALL, 20, 4, (u, v) => [lerp(s.west, s.east, u), v * H, s.north], [0, 0, 1]);
  grid(body, WALL, 20, 4, (u, v) => [lerp(s.west, s.east, u), v * H, s.south], [0, 0, -1]);
  grid(body, WALL, 6, 4, (u, v) => [s.east, v * H, lerp(s.north, s.south, u)], [-1, 0, 0]);
  const front = (z0, z1, y0, y1) => body.quad([s.west, y0, z0], [s.west, y0, z1], [s.west, y1, z1], [s.west, y1, z0], C(WALL, 0.9), [1, 0, 0]);
  front(s.north, s.winN[0], 0, H); front(s.winS[1], s.south, 0, H);
  front(s.winN[1], s.doorZ - s.doorW / 2, 0, H); front(s.doorZ + s.doorW / 2, s.winS[0], 0, H);
  front(s.doorZ - s.doorW / 2, s.doorZ + s.doorW / 2, s.doorH, H);
  for (const [z0, z1] of [s.winN, s.winS]) {
    front(z0, z1, 0, 0.55); front(z0, z1, 2.55, H);
    glass.quad([s.west - 0.02, 0.55, z0], [s.west - 0.02, 0.55, z1], [s.west - 0.02, 2.55, z1], [s.west - 0.02, 2.55, z0], C(0xcfe3ee), [1, 0, 0]);
    body.box(0.08, 2.1, 0.06, s.west + 0.04, 1.55, (z0 + z1) / 2, C(DARK));
  }
  glass.quad([s.west - 0.03, 0, s.doorZ - 0.5], [s.west - 0.03, 0, s.doorZ + 0.5], [s.west - 0.03, 2.2, s.doorZ + 0.5], [s.west - 0.03, 2.2, s.doorZ - 0.5], C(0xbfd5e0), [1, 0, 0]);
  for (const z of [s.north + 0.04, s.south - 0.04]) {
    body.box(s.east - s.west, 0.14, 0.03, 0, 0.07, z, C(TRIM));
    body.box(s.east - s.west, 0.16, 0.08, 0, H - 0.08, z, C(TRIM));
    body.box(s.east - s.west, 0.05, 0.04, 0, 0.9, z, C(TRIM)); // chair rail
  }
  // Ceiling: pressed-tin style coffers, hidden from overhead camera.
  grid(ceil, 0xf1ead9, 20, 5, (u, v) => [lerp(s.west, s.east, u), H, lerp(s.north, s.south, v)], [0, -1, 0]);
  for (let x = s.west + 2; x < s.east; x += 2) ceil.box(0.12, 0.1, s.south - s.north, x, H - 0.05, 0, C(TRIM, 0.95));

  // Photo nook: wide square-trimmed niche, blue/violet backlight glowing brightest behind the heart.
  const NW = 1.25, NY0 = 0.32, NY1 = 2.78, HY = 1.74, glowAt = (y, z) => {
    const d = Math.min(1, Math.hypot((y - HY) / 1.3, (z - nz) / 1.45));
    return [lerp(0.86, 0.36, d), lerp(0.8, 0.3, d), lerp(1, 0.86, d)];
  };
  for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) {
    const z0 = lerp(nz - NW, nz + NW, i / 10), z1 = lerp(nz - NW, nz + NW, (i + 1) / 10);
    const y0 = lerp(NY0, NY1, j / 8), y1 = lerp(NY0, NY1, (j + 1) / 8), x = nx - 0.02;
    const a = [x, y0, z0], b = [x, y0, z1], c = [x, y1, z1], d = [x, y1, z0];
    ctri(lit, a, b, c, glowAt(y0, z0), glowAt(y0, z1), glowAt(y1, z1), [-1, 0, 0]);
    ctri(lit, a, c, d, glowAt(y0, z0), glowAt(y1, z1), glowAt(y1, z0), [-1, 0, 0]);
  }
  for (const dz of [-1, 1]) { // square trim: deep jambs, crisp outer moulding, inner violet reveal strip
    body.box(0.24, NY1 + 0.14, 0.14, nx - 0.12, (NY1 + 0.14) / 2, nz + dz * (NW + 0.07), C(TRIM));
    body.box(0.05, NY1 + 0.26, 0.08, nx - 0.265, (NY1 + 0.26) / 2, nz + dz * (NW + 0.12), C(TRIM, 0.97));
    lit.quad([nx - 0.23, NY0, nz + dz * NW], [nx - 0.02, NY0, nz + dz * NW], [nx - 0.02, NY1, nz + dz * NW], [nx - 0.23, NY1, nz + dz * NW], C(0x7d6be0), [0, 0, -dz]);
  }
  body.box(0.24, 0.14, NW * 2 + 0.28, nx - 0.12, NY1 + 0.07, nz, C(TRIM));
  body.box(0.05, 0.1, NW * 2 + 0.34, nx - 0.265, NY1 + 0.19, nz, C(TRIM, 0.97));
  body.box(0.26, NY0, NW * 2, nx - 0.13, NY0 / 2, nz, C(TRIM, 0.94)); // plinth
  // Pink floral heart wreath (two staggered rings of blooms).
  const blooms = [0xf2a3b8, 0xe77f9e, 0xf9d3dc, 0xd8607f];
  for (const [ring, k, x] of [[0, 0.027, nx - 0.07], [1, 0.022, nx - 0.11]]) for (let i = 0; i < 28; i++) {
    const t = (i + ring * 0.5) / 28 * Math.PI * 2, st = Math.sin(t);
    const y = HY + 0.08 + (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * k;
    body.geometry(new THREE.SphereGeometry(0.05 - ring * 0.01, 6, 4), C(blooms[(i + ring) % 4], 1.05), M(x, y, nz + 16 * st * st * st * k, i, 0, 0, 0.7, 1, 1));
  }
  // Silver ornament wings fanned out from the heart; long primaries behind shorter coverts.
  for (const side of [-1, 1]) for (const [layer, n, len0, x] of [[0, 9, 0.62, nx - 0.06], [1, 7, 0.34, nx - 0.1]]) for (let i = 0; i < n; i++) {
    const th = lerp(-0.35, 1.25, i / (n - 1)), len = len0 * (0.6 + 0.4 * i / (n - 1));
    const ry = HY + 0.18 + layer * 0.04, rz = nz + side * 0.5;
    const dy = Math.sin(th), dzz = side * Math.cos(th);
    mirror.geometry(new THREE.SphereGeometry(1, 8, 4), C(layer ? 0xe8ebee : 0xc9ced4),
      M(x, ry + dy * len / 2, rz + dzz * len / 2, Math.atan2(dzz, dy), 0, 0, 0.025, len / 2, 0.06));
  }
  // Black wire lanterns flanking the niche, candle glow inside.
  for (const [x, z, h] of lanterns) {
    const w = h > 0.6 ? 0.32 : 0.24;
    body.box(w + 0.04, 0.05, w + 0.04, x, 0.025, z, C(IRON));
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) body.box(0.018, h, 0.018, x + dx * w / 2, h / 2 + 0.05, z + dz * w / 2, C(IRON));
    for (const y of [0.06, h * 0.5 + 0.05, h + 0.05]) for (const r of [0, Math.PI / 2]) for (const o of [-1, 1]) {
      body.box(w, 0.014, 0.014, x + (r ? o * w / 2 : 0), y, z + (r ? 0 : o * w / 2), C(IRON), 0, r, 0);
    }
    body.geometry(new THREE.ConeGeometry(w * 0.78, w * 0.55, 4), C(IRON), M(x, h + 0.05 + w * 0.27, z, 0, Math.PI / 4, 0));
    body.geometry(new THREE.TorusGeometry(0.05, 0.008, 4, 10), C(IRON), M(x, h + 0.13 + w * 0.55, z));
    lit.geometry(new THREE.CylinderGeometry(0.045, 0.045, h * 0.32, 8), C(0xfff2dc), M(x, 0.06 + h * 0.16, z));
    lit.geometry(new THREE.ConeGeometry(0.02, 0.06, 5), C(0xffc45c), M(x, 0.09 + h * 0.32, z));
    shadows.push([x, z, w * 0.75, w * 0.75, 0.42, 0]);
  }
  // Soft cream tufted settee on the bench footprint, back against the niche.
  const bench = layout.props.find(p => p.kind === 'bench');
  const bx = bench.x, bz = bench.z, bw = bench.w, bd = bench.d;
  body.box(bw, 0.26, bd, bx, 0.25, bz, C(CREAM, 0.92));
  body.box(bw - 0.16, 0.13, bd - 0.2, bx - 0.06, 0.445, bz, C(CREAM));
  body.box(0.18, 0.6, bd, bx + bw / 2 - 0.09, 0.68, bz, C(CREAM, 0.97));
  for (const dz of [-1, 1]) {
    body.geometry(new THREE.CylinderGeometry(0.1, 0.1, bw, 12), C(CREAM, 0.98), M(bx, 0.55, bz + dz * (bd / 2 - 0.1), 0, 0, Math.PI / 2));
    body.box(bw, 0.24, 0.2, bx, 0.43, bz + dz * (bd / 2 - 0.1), C(CREAM, 0.95));
    for (const dx of [-1, 1]) body.box(0.05, 0.12, 0.05, bx + dx * (bw / 2 - 0.05), 0.06, bz + dz * (bd / 2 - 0.05), C(GOLD));
    body.box(0.08, 0.3, 0.32, bx + bw / 2 - 0.23, 0.66, bz + dz * 0.38, C(0xe9b8bf), 0, 0, -0.25); // blush cushions
  }
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
    body.geometry(new THREE.SphereGeometry(0.018, 5, 3), C(CREAM, 0.72), M(bx + bw / 2 - 0.185, 0.55 + r * 0.17, bz + (c - 2.5 + (r % 2) * 0.5) * 0.2));
  }
  shadows.push([bx, bz, bw / 2 + 0.16, bd / 2 + 0.14, 0.55, 0]);
  // Teal tufted ottoman beside the settee.
  const ox = nx - 0.74, oz = nz + 1.08;
  body.geometry(new THREE.CylinderGeometry(0.25, 0.23, 0.38, 18), C(0x2f7f7a), M(ox, 0.21, oz));
  body.geometry(new THREE.CylinderGeometry(0.24, 0.25, 0.04, 18), C(0x3a908a), M(ox, 0.42, oz));
  for (let i = 0; i < 5; i++) body.geometry(new THREE.SphereGeometry(0.016, 5, 3), C(0x1f5a56), M(ox + (i ? Math.cos(i * 1.57) * 0.13 : 0), 0.44, oz + (i ? Math.sin(i * 1.57) * 0.13 : 0)));
  for (const a of [0.8, 2.4, 3.9, 5.5]) body.box(0.04, 0.04, 0.04, ox + Math.cos(a) * 0.19, 0.02, oz + Math.sin(a) * 0.19, C(GOLD));
  shadows.push([ox, oz, 0.36, 0.36, 0.5, 0]);
  // Rug with border and medallion motif; layered tops 4 mm apart to avoid z-fighting.
  const rug = (x, z, w, d, ry, field, border, accent) => {
    body.box(w, 0.014, d, x, 0.007, z, C(border), 0, ry, 0);
    body.box(w - 0.16, 0.004, d - 0.16, x, 0.016, z, C(field), 0, ry, 0);
    body.box(w - 0.24, 0.004, d - 0.24, x, 0.02, z, C(border, 1.12), 0, ry, 0);
    body.box(w - 0.3, 0.004, d - 0.3, x, 0.024, z, C(field, 1.04), 0, ry, 0);
    const m = Math.min(w, d) * 0.32;
    body.box(m, 0.004, m, x, 0.028, z, C(accent), 0, ry + Math.PI / 4, 0);
    body.box(m * 0.55, 0.004, m * 0.55, x, 0.032, z, C(field, 1.1), 0, ry + Math.PI / 4, 0);
  };
  rug(nx - 1.35, nz, 1.6, 2.6, 0, 0xe6d9c6, 0x9a8bb8, 0xc98fa0);

  // Lamp pairs on consoles; the mirror console gets an ornate gilt mirror above.
  const lamp = (x, z, out) => {
    body.geometry(new THREE.CylinderGeometry(0.09, 0.13, 0.36, 10), C(BRASS), M(x, 0.98, z));
    lit.geometry(new THREE.CylinderGeometry(0.13, 0.2, 0.26, 12, 1, true), C(0xfff1d2), M(x, 1.28, z));
    lit.box(0.2, 0.01, 0.2, x, 1.15, z + out * 0.0, C(0xffd98a));
  };
  for (const c of layout.props.filter(p => p.kind === 'console')) {
    body.box(c.w, 0.06, c.d, c.x, 0.78, c.z, C(DARK, 1.6));
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) body.box(0.05, 0.75, 0.05, c.x + dx * (c.w / 2 - 0.06), 0.375, c.z + dz * (c.d / 2 - 0.05), C(GOLD));
    const out = Math.sign(-c.z);
    for (const dx of [-0.55, 0.55]) lamp(c.x + dx, c.z, out);
    rug(c.x, c.z + out * 0.85, c.w + 0.6, 1.0, 0, RUG2, RUG, 0x4f6b6a);
    shadows.push([c.x, c.z, c.w / 2 + 0.14, c.d / 2 + 0.14, 0.45, 0]);
  }
  const mz = s.south - 0.03, mx = s.mirrorX;
  mirror.quad([mx - 0.42, 1.18, mz - 0.01], [mx + 0.42, 1.18, mz - 0.01], [mx + 0.42, 2.3, mz - 0.01], [mx - 0.42, 2.3, mz - 0.01], C(0xbfc9cc), [0, 0, -1]);
  body.geometry(new THREE.TorusGeometry(0.5, 0.06, 6, 28), C(GOLD), M(mx, 1.74, mz - 0.04, 0, 0, 0, 0.92, 1.2, 0.6));
  for (let i = 0; i < 7; i++) { // scalloped crest
    const a = Math.PI * (0.15 + 0.7 * i / 6);
    body.geometry(new THREE.SphereGeometry(0.07, 6, 4), C(GOLD), M(mx + Math.cos(a) * 0.34, 2.38 + Math.sin(a) * 0.14, mz - 0.05, 0, 0, 0, 1, 1, 0.5));
  }
  body.geometry(new THREE.ConeGeometry(0.1, 0.22, 6), C(GOLD), M(mx, 2.6, mz - 0.05));

  // Huge wall clock on the north wall over the centre table.
  const cx = s.clockX, cz = s.north + 0.05, cy = 2.3;
  body.geometry(new THREE.CylinderGeometry(0.85, 0.85, 0.06, 32), C(0xf4ecd8), M(cx, cy, cz, Math.PI / 2, 0, 0));
  body.geometry(new THREE.TorusGeometry(0.88, 0.06, 6, 32), C(DARK), M(cx, cy, cz + 0.03));
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    body.box(0.05, i % 3 ? 0.08 : 0.16, 0.01, cx + Math.sin(a) * 0.72, cy + Math.cos(a) * 0.72, cz + 0.035, C(DARK), 0, 0, -a);
  }
  body.box(0.04, 0.48, 0.01, cx + 0.1, cy + 0.22, cz + 0.045, C(DARK), 0, 0, -0.42);
  body.box(0.03, 0.66, 0.01, cx - 0.2, cy + 0.26, cz + 0.05, C(DARK), 0, 0, 0.7);

  // Linen rounds with candle centrepieces and ring chairs.
  // Flowing floor-length cloth: radial folds deepen toward the hem.
  const R = s.tableR, cloth = new THREE.CylinderGeometry(R + 0.03, R + 0.13, 0.76, 40, 4, true);
  const cp = cloth.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const px = cp.getX(i), pz = cp.getZ(i), t = (0.38 - cp.getY(i)) / 0.76, a = Math.atan2(pz, px);
    const k = 1 + t * t * 0.045 * Math.sin(a * 10) + t * 0.02 * Math.sin(a * 3 + 1);
    cp.setXYZ(i, px * k, cp.getY(i), pz * k);
  }
  cloth.computeVertexNormals();
  const chairs = layout.props.filter(p => p.kind === 'ring chair');
  const gap = s.tables.slice(1).reduce((g, x, i) => Math.min(g, Math.abs(x - s.tables[i])), 9);
  for (const x of s.tables) {
    const z = s.tableZ, f = fall(x, 0.8, z), rs = Math.min(2.1, gap - 0.2);
    rug(x, z, rs, rs, 0, 0xcbb894, 0x6f3a33, 0x3f6f6c);
    body.geometry(cloth, C(LINEN, f), M(x, 0.38, z));
    body.geometry(new THREE.CylinderGeometry(R + 0.03, R + 0.03, 0.02, 40), C(LINEN, 1.05), M(x, 0.77, z));
    shadows.push([x, z, R + 0.32, R + 0.32, 0.5, 0]);
    // Place settings toward each surviving chair: charger, plate, folded linen, goblet.
    for (const c of chairs) {
      if (Math.hypot(c.x - x, c.z - z) > 1.4) continue;
      const a = Math.atan2(c.z - z, c.x - x), px = x + Math.cos(a) * (R - 0.2), pz = z + Math.sin(a) * (R - 0.2);
      body.geometry(new THREE.CylinderGeometry(0.15, 0.14, 0.01, 16), C(GOLD, 1.05), M(px, 0.785, pz));
      body.geometry(new THREE.CylinderGeometry(0.11, 0.09, 0.014, 16), C(0xfbf9f4), M(px, 0.797, pz));
      body.geometry(new THREE.ConeGeometry(0.06, 0.12, 3), C(0xf1ece2), M(px, 0.84, pz, 0, -a, 0, 1, 1, 0.45));
      const gx = x + Math.cos(a - 0.32) * (R - 0.3), gz = z + Math.sin(a - 0.32) * (R - 0.3);
      body.geometry(new THREE.CylinderGeometry(0.03, 0.035, 0.006, 10), C(0xd5d9dc), M(gx, 0.783, gz));
      body.geometry(new THREE.CylinderGeometry(0.005, 0.005, 0.09, 5), C(0xd5d9dc), M(gx, 0.83, gz));
      glass.geometry(new THREE.CylinderGeometry(0.038, 0.022, 0.08, 10), C(0xf4f8fa), M(gx, 0.915, gz));
    }
    // Centrepiece: glass vase of pampas plumes ringed by a gilt hoop, with candleholders around it.
    glass.geometry(new THREE.CylinderGeometry(0.07, 0.06, 0.32, 12, 1, true), C(0xe8f0f0), M(x, 0.94, z));
    body.geometry(new THREE.TorusGeometry(0.34, 0.008, 4, 28), C(GOLD), M(x, 1.18, z, 0, Math.PI / 4, 0));
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, lean = 0.12 + 0.22 * hash(i, x * 10 | 0), len = 0.5 + 0.3 * hash(x * 10 | 0, i);
      const dx = Math.cos(a) * Math.sin(lean), dz = Math.sin(a) * Math.sin(lean), dy = Math.cos(lean);
      const at = l => [x + dx * l, 0.8 + dy * l, z + dz * l];
      body.beam(at(0), at(len), 0.005, 0.004, C(0xa98f68), 4);
      body.beam(at(len - 0.04), at(len + 0.12), 0.045, 0.03, C(0xeadbc0, 1 - 0.08 * hash(i, 3)), 6);
      body.beam(at(len + 0.12), at(len + 0.26), 0.03, 0.006, C(0xf0e4cc), 6);
    }
    for (const [dx, dz, h] of [[0.24, 0.06, 0.2], [-0.2, 0.16, 0.14], [0.02, -0.25, 0.17]]) {
      body.geometry(new THREE.CylinderGeometry(0.045, 0.055, 0.04, 10), C(GOLD), M(x + dx, 0.8, z + dz));
      body.geometry(new THREE.CylinderGeometry(0.03, 0.03, h, 8), C(0xfff7e6), M(x + dx, 0.82 + h / 2, z + dz));
      lit.geometry(new THREE.ConeGeometry(0.016, 0.05, 5), C(0xffc45c), M(x + dx, 0.845 + h, z + dz));
      glass.geometry(new THREE.CylinderGeometry(0.06, 0.06, h + 0.08, 10, 1, true), C(0xf2eee4), M(x + dx, 0.82 + (h + 0.08) / 2, z + dz));
    }
  }
  // Charcoal folding chairs; back panel faces away from the table.
  for (const c of chairs) {
    const mat = M(c.x, 0, c.z, 0, c.rot, 0);
    const part = (w, h, d, x, y, z, col, rz = 0) => body.geometry(new THREE.BoxGeometry(w, h, d), col, mat.clone().multiply(M(x, y, z, 0, 0, rz)));
    part(0.4, 0.04, 0.4, 0, 0.46, 0, C(CHAIR, 1.25));
    part(0.03, 0.2, 0.38, 0.2, 0.78, 0, C(CHAIR, 1.15));
    for (const dz of [-0.18, 0.18]) {
      part(0.025, 0.9, 0.025, 0.19, 0.45, dz, C(CHAIR), -0.06);
      part(0.025, 0.47, 0.025, -0.17, 0.235, dz, C(CHAIR), 0.12);
    }
    part(0.025, 0.025, 0.36, -0.15, 0.1, 0, C(CHAIR));
    shadows.push([c.x, c.z, 0.3, 0.3, 0.45, 0]);
  }
  // Gift table in the display window.
  const g = layout.props.find(p => p.kind === 'gift table');
  body.box(g.w, 0.76, g.d, g.x, 0.38, g.z, C(LINEN));
  for (let i = 0; i < 4; i++) body.box(0.18, 0.12 + i * 0.05, 0.18, g.x - 0.3 + i * 0.2, 0.82 + i * 0.025, g.z, C([0xb24a3e, GOLD, 0x5c7a5a, 0xe8d3b0][i]));

  shadows.push([g.x, g.z, g.w / 2 + 0.14, g.d / 2 + 0.14, 0.45, 0]);
  // Soft contact shadows: ellipse fans (dark core -> white rim) drawn with multiply blending above every rug top.
  const SY = 0.051, white = [1, 1, 1];
  for (const [x, z, rx, rz, dark] of shadows) {
    const core = [1 - dark, 1 - dark * 0.97, 1 - dark * 0.9];
    for (let i = 0; i < 16; i++) {
      const p = (a, k) => [x + Math.cos(a) * rx * k, SY, z + Math.sin(a) * rz * k];
      const a0 = i / 16 * Math.PI * 2, a1 = (i + 1) / 16 * Math.PI * 2;
      ctri(shade, [x, SY, z], p(a1, 0.7), p(a0, 0.7), core, core, core);
      ctri(shade, p(a0, 0.7), p(a1, 0.7), p(a1, 1.1), core, core, white);
      ctri(shade, p(a0, 0.7), p(a1, 1.1), p(a0, 1.1), core, white, white);
    }
  }
  // Wall-base occlusion bands along north, south and east walls.
  const band = (a, b, c, d) => { const o = [0.74, 0.72, 0.7]; ctri(shade, a, b, c, o, o, white); ctri(shade, a, c, d, o, white, white); };
  band([s.west, SY, s.north], [s.east, SY, s.north], [s.east, SY, s.north + 0.5], [s.west, SY, s.north + 0.5]);
  band([s.east, SY, s.south], [s.west, SY, s.south], [s.west, SY, s.south - 0.5], [s.east, SY, s.south - 0.5]);
  band([s.east, SY, s.north], [s.east, SY, s.south], [s.east - 0.5, SY, s.south], [s.east - 0.5, SY, s.north]);

  const add = (m, name, material) => { const mesh = new THREE.Mesh(m.build(), material); mesh.name = name; group.add(mesh); };
  add(body, 'interior-lit', new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 12, specular: 0x4a3f36 }));
  add(lit, 'Seasons backlit niche, lamp shades and candles', new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));
  add(mirror, 'Seasons ornate mirror glass', new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0xffffff }));
  add(glass, 'Seasons storefront glass', new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, opacity: 0.3, shininess: 80 }));
  add(shade, 'Seasons contact shadows', new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true,
    depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  add(ceil, 'Seasons pressed ceiling', hideRoof(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xd8cab0, emissiveIntensity: 0.35 }), H - 0.05));
  return group;
}
