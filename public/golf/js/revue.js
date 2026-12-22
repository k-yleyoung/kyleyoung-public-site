// Stage revue: three original adult cabaret performers (all characters are 25+) for the CTA nightclub
// interiors. Stylized, non-explicit burlesque & pole choreography; costumes stay opaque and fully cover
// at all times — the only "reveal" is an outer capelet / boa / tailcoat that is peeled off and tossed.
// Everything is built per call (no shared singletons) so disposeInterior() can release it all.
import * as THREE from 'three';
import { finish } from './stream-work.js';

const TAU = Math.PI * 2;
export const STAGE_TOP = 0.78;
export const REVUE_POLES = [[0, -2.3], [-3.35, -6.35], [3.35, -6.35]];
export const ANKLE = 0.1;
const THIGH = 0.43, SHIN = 0.4, UPPER = 0.29, FORE = 0.31;
const PHRASE = 32;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const bump = t => (t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t));
const wrap = a => a - TAU * Math.round(a / TAU);
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const side = i => (i === 0 ? 1 : -1); // index 0 = performer's left (+x local), 1 = right
const C = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const sparkle = (base, amt = 1) => v => {
  const h = hash(v.x * 91, v.y * 93, v.z * 97);
  return scl(base, h > 0.9 ? 1 + 0.9 * amt : 0.82 + 0.3 * h);
};
const M = (x, y, z, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));

// ---------- geometry builder (build-time only) ----------
const V = new THREE.Vector3();
class Geo {
  constructor() { this.p = []; this.c = []; this.i = []; }
  loft(rings, seg, col, opt = {}) {
    const base = this.p.length / 3, up = rings[1][0] > rings[0][0];
    rings.forEach(([y, rx, rz = rx, cx = 0, cz = 0], ri) => {
      for (let s = 0; s < seg; s++) {
        const a = s / seg * TAU;
        V.set(cx + Math.sin(a) * rx, y, cz + Math.cos(a) * rz);
        if (opt.warp) opt.warp(V, ri, s, a);
        const k = typeof col === 'function' ? col(V, ri, s, a) : col;
        if (opt.m) V.applyMatrix4(opt.m);
        this.p.push(V.x, V.y, V.z); this.c.push(k[0], k[1], k[2]);
      }
    });
    for (let ri = 0; ri < rings.length - 1; ri++) for (let s = 0; s < seg; s++) {
      const a = base + ri * seg + s, b = base + ri * seg + (s + 1) % seg, c = a + seg, d = b + seg;
      if (up) this.i.push(a, b, c, b, d, c); else this.i.push(a, c, b, b, c, d);
    }
    return this;
  }
  ell(c, r, col, seg = 12, rn = 8, opt = {}) {
    const rings = [];
    for (let i = 0; i <= rn; i++) {
      const ph = -Math.PI / 2 + Math.PI * i / rn, k = Math.max(Math.cos(ph), 1e-4);
      rings.push([c[1] + Math.sin(ph) * r[1], r[0] * k, r[2] * k, c[0], c[2]]);
    }
    return this.loft(rings, seg, col, opt);
  }
  tube(pts, rad, seg, col) { // closed loop
    const base = this.p.length / 3, n = pts.length, T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) {
      T.subVectors(pts[(i + 1) % n], pts[(i + n - 1) % n]).normalize();
      N.crossVectors(T, up).normalize(); B.crossVectors(N, T);
      for (let s = 0; s < seg; s++) {
        const a = s / seg * TAU, r = rad * (0.75 + 0.5 * hash(i, s, 3));
        V.copy(pts[i]).addScaledVector(N, Math.cos(a) * r).addScaledVector(B, Math.sin(a) * r);
        const k = typeof col === 'function' ? col(V) : col;
        this.p.push(V.x, V.y, V.z); this.c.push(k[0], k[1], k[2]);
      }
    }
    for (let i = 0; i < n; i++) for (let s = 0; s < seg; s++) {
      const a = base + i * seg + s, b = base + i * seg + (s + 1) % seg, c = base + ((i + 1) % n) * seg + s, d = base + ((i + 1) % n) * seg + (s + 1) % seg;
      this.i.push(a, c, b, b, c, d);
    }
    return this;
  }
  gem(x, y, z, r, col) { // tiny octahedron sequin
    const b = this.p.length / 3;
    this.p.push(x + r, y, z, x - r, y, z, x, y + r, z, x, y - r, z, x, y, z + r, x, y, z - r);
    for (let j = 0; j < 6; j++) this.c.push(col[0], col[1], col[2]);
    this.i.push(b + 0, b + 2, b + 4, b + 2, b + 1, b + 4, b + 1, b + 3, b + 4, b + 3, b + 0, b + 4,
      b + 2, b + 0, b + 5, b + 1, b + 2, b + 5, b + 3, b + 1, b + 5, b + 0, b + 3, b + 5);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeVertexNormals(); g.computeBoundingSphere();
    return g;
  }
}
const ringAt = (rings, y) => {
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i], b = rings[i + 1];
    if ((y - a[0]) * (y - b[0]) <= 0) { const t = (y - a[0]) / (b[0] - a[0] || 1); return [mix(a[1], b[1], t), mix(a[2] ?? a[1], b[2] ?? b[1], t), 0, mix(a[4] || 0, b[4] || 0, t)]; }
  }
  return [0, 0, 0, 0];
};

// ---------- original costumes (venue themed) ----------
const LOOKS = {
  rail: [
    { name: 'Rosalind', age: 31, s: 1.02, skin: 0xe0b49a, hair: 0x6a1d12, hairStyle: 'wave', eyes: 0x3e6a3a, lips: 0x9a1020, shadow: 0x5a2a3a,
      suit: 0x8e0f1c, trim: 0xd9ae4a, glove: 0x16090b, gloveLen: 'opera', boot: 0x140a0c, bootLen: 'thigh', stock: 0x2a1416, neck: 'sweetheart',
      skirt: 'fringe', skirtCol: 0xd9ae4a, layer: 'cape', layerCol: 0x5c0a16 },
    { name: 'Odette', age: 36, s: 1.0, skin: 0x8a5a3c, hair: 0x140d0a, hairStyle: 'pony', eyes: 0x3a2414, lips: 0x7a2430, shadow: 0x3a2018,
      suit: 0xc9a46a, trim: 0x2a1010, glove: 0xc9a46a, gloveLen: 'wrist', boot: 0x5a0f18, bootLen: 'knee', stock: null, neck: 'halter',
      skirt: 'peplum', skirtCol: 0x1c0a0c, layer: 'boa', layerCol: 0xf2e3d0 },
    { name: 'Marisol', age: 28, s: 0.98, skin: 0xf0cdb4, hair: 0x15151c, hairStyle: 'bob', eyes: 0x5a3a22, lips: 0xa01830, shadow: 0x2a3a30,
      suit: 0x0f4a34, trim: 0xc79a3a, glove: 0x0f4a34, gloveLen: 'opera', boot: 0x0c0c0c, bootLen: 'knee', stock: 0x302a26, neck: 'high',
      skirt: 'tulle', skirtCol: 0x0a2a1e, layer: 'jacket', layerCol: 0x111111 },
  ],
  glow: [
    { name: 'Nova', age: 29, s: 1.03, skin: 0x7a4a30, hair: 0xe8e0f0, hairStyle: 'wave', eyes: 0x4a2a1a, lips: 0xb0207a, shadow: 0x6a2aa0,
      suit: 0x5b1fa8, trim: 0x3ef0ff, glove: 0xd8d8f0, gloveLen: 'opera', boot: 0xc8c8e0, bootLen: 'thigh', stock: 0x1a1030, neck: 'halter',
      skirt: 'fringe', skirtCol: 0x3ef0ff, layer: 'cape', layerCol: 0x2a0f4a },
    { name: 'Juno', age: 33, s: 0.99, skin: 0xf2d0bc, hair: 0xc8407f, hairStyle: 'pony', eyes: 0x3a5a7a, lips: 0xd01a6a, shadow: 0x3a90c0,
      suit: 0xe0208a, trim: 0xffffff, glove: 0x101018, gloveLen: 'wrist', boot: 0x101018, bootLen: 'knee', stock: null, neck: 'sweetheart',
      skirt: 'tulle', skirtCol: 0xff5ac8, layer: 'boa', layerCol: 0xff7ad8 },
    { name: 'Vesper', age: 27, s: 1.0, skin: 0xc08a68, hair: 0x1a0f0a, hairStyle: 'bob', eyes: 0x2a1a10, lips: 0x8a1a50, shadow: 0x7a30d0,
      suit: 0x0fb4d0, trim: 0xb040ff, glove: 0x0fb4d0, gloveLen: 'opera', boot: 0xf0f0ff, bootLen: 'knee', stock: 0x10303a, neck: 'high',
      skirt: 'peplum', skirtCol: 0x6020c0, layer: 'jacket', layerCol: 0xe8f6ff },
  ],
  gilt: [
    { name: 'Sable', age: 32, s: 1.01, skin: 0x9a6548, hair: 0x1b120e, hairStyle: 'wave', eyes: 0x3a2416, lips: 0x9a1a30, shadow: 0x2a3a2a,
      suit: 0x145c3a, trim: 0xf0cc70, glove: 0xf0cc70, gloveLen: 'opera', boot: 0x12100c, bootLen: 'thigh', stock: 0x1a1a16, neck: 'sweetheart',
      skirt: 'fringe', skirtCol: 0xf0cc70, layer: 'cape', layerCol: 0x0b2a1e },
    { name: 'Cordelia', age: 35, s: 1.0, skin: 0xe6bfa0, hair: 0x6a4a1e, hairStyle: 'pony', eyes: 0x335a44, lips: 0xa01838, shadow: 0x4a3a1e,
      suit: 0xc79a3a, trim: 0x11251c, glove: 0xc79a3a, gloveLen: 'wrist', boot: 0x11251c, bootLen: 'knee', stock: null, neck: 'halter',
      skirt: 'peplum', skirtCol: 0x11251c, layer: 'boa', layerCol: 0xf5e6c0 },
    { name: 'Ivy', age: 28, s: 0.99, skin: 0xf0cdb4, hair: 0x15151c, hairStyle: 'bob', eyes: 0x4a6a3a, lips: 0xb01840, shadow: 0x2a4a3a,
      suit: 0x111111, trim: 0xd9b45a, glove: 0x145c3a, gloveLen: 'opera', boot: 0x111111, bootLen: 'knee', stock: 0x2a2620, neck: 'high',
      skirt: 'tulle', skirtCol: 0x0b2a1e, layer: 'jacket', layerCol: 0x145c3a },
  ],
};
function palette(look) {
  const k = { ...look };
  for (const key of ['skin', 'hair', 'eyes', 'lips', 'shadow', 'suit', 'trim', 'glove', 'boot', 'skirtCol', 'layerCol']) k[key] = C(look[key]);
  k.leg = look.stock == null ? k.skin : mixc(k.skin, C(look.stock), 0.6);
  return k;
}

// ---------- body parts ----------
const PELVIS = [[-0.135, 0.02, 0.02], [-0.115, 0.085, 0.07, 0, -0.005], [-0.07, 0.155, 0.1, 0, -0.012], [-0.02, 0.176, 0.112, 0, -0.016],
  [0.03, 0.162, 0.104, 0, -0.01], [0.08, 0.138, 0.093], [0.115, 0.128, 0.089]];
const CHEST = [[-0.01, 0.128, 0.089], [0.06, 0.13, 0.088], [0.13, 0.142, 0.098, 0, 0.004], [0.2, 0.152, 0.11, 0, 0.01], [0.26, 0.152, 0.108, 0, 0.008],
  [0.31, 0.152, 0.096], [0.355, 0.168, 0.088], [0.385, 0.17, 0.08], [0.41, 0.12, 0.068], [0.43, 0.06, 0.052], [0.52, 0.05, 0.047], [0.535, 0.015, 0.015]];
function suitAt(k, v) {
  if (k.neck === 'high') return v.y < 0.47;
  if (k.neck === 'halter') {
    if (v.y < 0.285 || (v.y > 0.445 && v.y < 0.475)) return true;
    const xs = mix(0.075, 0.03, (v.y - 0.285) / 0.19);
    return v.z > 0 && v.y < 0.475 && Math.abs(Math.abs(v.x) - xs) < 0.022;
  }
  return v.y < 0.27 + 0.012 * Math.cos(v.x * 40);
}
function pelvisGeo(k) {
  return new Geo().loft(PELVIS, 18, v => (v.y > 0.075 ? sparkle(k.trim)(v) : sparkle(k.suit)(v))).build();
}
function chestGeo(k) {
  const g = new Geo(), suit = sparkle(k.suit);
  g.loft(CHEST, 20, v => (suitAt(k, v) ? suit(v) : scl(k.skin, v.y > 0.43 ? 0.93 : 1)));
  for (const s of [1, -1]) g.ell([s * 0.056, 0.222, 0.072], [0.058, 0.054, 0.05], v => (suitAt(k, v) ? suit(v) : k.skin), 12, 8);
  return g.build();
}
function upperArmGeo(k) {
  const col = v => (k.neck === 'high' ? sparkle(k.suit)(v) : k.gloveLen === 'opera' && v.y < -0.07 ? (v.y > -0.085 ? k.trim : k.glove) : k.skin);
  return new Geo().ell([0, 0, 0], [0.054, 0.05, 0.055], col, 12, 6)
    .loft([[0.02, 0.03], [0, 0.05], [-0.06, 0.048, 0.046], [-0.15, 0.044, 0.041], [-0.25, 0.037, 0.036], [-0.3, 0.034, 0.033], [-0.315, 0.012]], 12, col).build();
}
function forearmGeo(k) {
  const gl = y => k.gloveLen === 'opera' || y < -0.17;
  const col = v => (gl(v.y) ? (k.gloveLen === 'wrist' && v.y > -0.185 ? k.trim : k.glove) : k.skin);
  return new Geo().loft([[0.015, 0.034], [-0.05, 0.038, 0.035], [-0.15, 0.031, 0.028], [-0.23, 0.025, 0.02], [-0.25, 0.022, 0.017], [-0.255, 0.01]], 12, col)
    .ell([0, -0.3, 0.003], [0.034, 0.052, 0.016], col, 10, 7)
    .ell([0, -0.365, 0.012], [0.03, 0.032, 0.015], col, 10, 6)
    .ell([0, -0.29, 0.024], [0.012, 0.03, 0.012], col, 8, 5).build();
}
function thighGeo(k) {
  const col = v => (k.bootLen === 'thigh' && v.y < -0.12 ? (v.y > -0.135 ? k.trim : sparkle(k.boot, 0.4)(v)) : k.leg);
  return new Geo().loft([[0.03, 0.07, 0.075], [0, 0.084, 0.088], [-0.08, 0.082, 0.085, 0, 0.004], [-0.2, 0.07, 0.073], [-0.32, 0.057, 0.058],
    [-0.41, 0.048, 0.05], [-0.445, 0.035]], 14, col).build();
}
function shinGeo(k) {
  const col = v => (k.bootLen === 'knee' && v.y > -0.015 ? k.leg : k.bootLen === 'knee' && v.y > -0.03 ? k.trim : sparkle(k.boot, 0.4)(v));
  return new Geo().loft([[0.025, 0.044], [-0.02, 0.047, 0.049], [-0.12, 0.052, 0.056, 0, -0.008], [-0.25, 0.039, 0.041], [-0.35, 0.031, 0.033],
    [-0.405, 0.033, 0.036], [-0.42, 0.02]], 14, col).build();
}
function footGeo(k) {
  const b = k.boot, heel = mixc(k.trim, b, 0.3);
  return new Geo().ell([0, -0.035, -0.025], [0.034, 0.045, 0.042], b, 10, 6)
    .ell([0, 0, 0], [0.034, 0.03, 0.085], b, 10, 7, { m: M(0, -0.055, 0.06, 0.35) })
    .ell([0, -0.088, 0.13], [0.028, 0.012, 0.03], scl(b, 0.8), 8, 5)
    .loft([[-0.1, 0.006, 0.006, 0, -0.045], [-0.04, 0.012, 0.012, 0, -0.04]], 6, heel).build();
}
function headGeo(k) {
  const g = new Geo(), sk = k.skin, blush = mixc(sk, k.lips, 0.22), shadow = mixc(sk, k.shadow, 0.55);
  const hairCol = v => scl(k.hair, 0.78 + 0.4 * hash(Math.round(v.x * 160), 1, Math.round(v.z * 160)));
  const face = v => {
    let c = sk;
    const dc = Math.hypot(Math.abs(v.x) - 0.045, v.y - 0.085, v.z - 0.07);
    if (dc < 0.03) c = mixc(c, blush, 1 - dc / 0.03);
    const de = Math.hypot(Math.abs(v.x) - 0.03, v.y - 0.132, v.z - 0.08);
    if (de < 0.02) c = mixc(c, shadow, 1 - de / 0.02);
    return c;
  };
  g.ell([0, 0.105, 0.005], [0.075, 0.112, 0.093], face, 20, 16);
  g.ell([0, 0.055, 0.028], [0.058, 0.06, 0.065], face, 16, 10);
  g.ell([0, 0.02, 0.07], [0.025, 0.022, 0.02], sk, 10, 6);
  g.ell([0, 0, 0], [0.011, 0.024, 0.014], sk, 8, 6, { m: M(0, 0.098, 0.094, -0.25) });
  g.ell([0, 0.08, 0.103], [0.012, 0.01, 0.01], sk, 8, 5);
  g.ell([0, 0.056, 0.092], [0.019, 0.0065, 0.009], k.lips, 10, 5);
  g.ell([0, 0.045, 0.09], [0.017, 0.0075, 0.009], scl(k.lips, 1.1), 10, 5);
  for (const s of [1, -1]) {
    g.ell([s * 0.045, 0.09, 0.06], [0.025, 0.02, 0.025], blush, 10, 6);
    g.ell([s * 0.03, 0.12, 0.083], [0.014, 0.009, 0.008], [0.9, 0.88, 0.86], 10, 6);
    g.ell([s * 0.03, 0.12, 0.0905], [0.0068, 0.0068, 0.003], k.eyes, 8, 5);
    g.ell([0, 0, 0], [0.018, 0.0035, 0.006], [0.02, 0.015, 0.015], 8, 4, { m: M(s * 0.031, 0.127, 0.089, 0, 0, s * 0.18) });
    g.ell([0, 0, 0], [0.019, 0.004, 0.005], scl(k.hair, 0.5), 8, 4, { m: M(s * 0.03, 0.144, 0.086, 0, 0, -s * 0.12) });
    g.ell([s * 0.074, 0.1, -0.005], [0.012, 0.026, 0.016], sk, 8, 5);
    g.ell([s * 0.076, 0.06, 0], [0.006, 0.016, 0.006], k.trim, 6, 4);
    if (k.hairStyle !== 'pony') g.ell([s * 0.07, 0.11, -0.012], [0.03, 0.085, 0.075], hairCol, 10, 7);
  }
  const hide = (v) => {
    if ((v.z > 0.04 && v.y < 0.168) || (v.z > -0.035 && v.y < 0.07)) { v.sub(HC).multiplyScalar(0.82).add(HC); }
  };
  const HC = new THREE.Vector3(0, 0.125, -0.012);
  g.ell([0, 0.125, -0.012], [0.083, 0.118, 0.1], hairCol, 18, 12, { warp: hide });
  if (k.hairStyle === 'bob') g.ell([0, 0.165, 0.07], [0.072, 0.03, 0.032], hairCol, 12, 6);
  if (k.hairStyle === 'pony') g.ell([0, 0.2, -0.07], [0.035, 0.03, 0.035], hairCol, 10, 6);
  return g.build();
}
function hairGeo(k) {
  const col = v => scl(k.hair, 0.75 + 0.45 * hash(Math.round(v.x * 120), 2, Math.round(v.z * 120)));
  const g = new Geo();
  if (k.hairStyle === 'wave') g.loft([[0.02, 0.07, 0.05], [-0.06, 0.1, 0.06, 0, -0.01], [-0.18, 0.115, 0.055, 0, -0.02], [-0.3, 0.11, 0.045, 0, -0.025],
    [-0.4, 0.08, 0.03, 0, -0.03], [-0.44, 0.02, 0.01, 0, -0.03]], 18, col, { warp: (v, ri, s, a) => { v.x += Math.sin(v.y * 35 + a * 2) * 0.008; } });
  else if (k.hairStyle === 'pony') g.loft([[0, 0.03], [-0.05, 0.04, 0.035], [-0.18, 0.045, 0.035], [-0.3, 0.03, 0.025], [-0.38, 0.008]], 12, col)
    .ell([0, 0, 0], [0.034, 0.012, 0.034], k.trim, 10, 4);
  else g.loft([[0.03, 0.09, 0.1, 0, -0.012], [-0.03, 0.093, 0.1, 0, -0.015], [-0.09, 0.092, 0.095, 0, -0.02], [-0.11, 0.08, 0.085, 0, -0.02]], 20, col);
  return g.build();
}
const SKIRTS = {
  fringe: [[-0.21, 0.24, 0.2], [-0.12, 0.2, 0.17], [-0.02, 0.185, 0.145], [0.07, 0.148, 0.108]],
  tulle: [[-0.17, 0.27, 0.23], [-0.1, 0.23, 0.2], [0, 0.185, 0.145], [0.07, 0.148, 0.108]],
  peplum: [[-0.08, 0.26, 0.22], [-0.02, 0.205, 0.165], [0.04, 0.165, 0.125], [0.08, 0.14, 0.104]],
};
function skirtGeo(k) {
  const rings = SKIRTS[k.skirt], seg = k.skirt === 'fringe' ? 48 : 28, top = rings[rings.length - 1][0], hem = rings[0][0];
  const col = (v, ri, s) => (k.skirt === 'fringe' ? scl(k.skirtCol, s % 2 ? 0.7 : 1.15) : ri === rings.length - 1 ? k.trim : sparkle(k.skirtCol, 0.6)(v));
  const g = new Geo().loft(rings, seg, col, { warp: (v, ri, s) => { if (ri === 0 && k.skirt === 'fringe' && s % 2) v.y += 0.035; } }).build();
  const pos = g.attributes.position.array, base = new Float32Array(pos), t = new Float32Array(pos.length / 3);
  for (let i = 0; i < t.length; i++) t[i] = clamp((top - pos[i * 3 + 1]) / (top - hem), 0, 1);
  g.userData.base = base; g.userData.t = t;
  g.boundingSphere.radius *= 2.2;
  return g;
}
function layerGeo(k) {
  const g = new Geo(), c = k.layerCol;
  if (k.layer === 'cape') g.loft([[0.16, 0.25, 0.2, 0, -0.03], [0.28, 0.22, 0.17, 0, -0.02], [0.38, 0.19, 0.13, 0, -0.01], [0.44, 0.12, 0.09], [0.47, 0.07, 0.065]], 24,
    v => (v.y < 0.185 || v.y > 0.45 ? sparkle(k.trim)(v) : scl(c, 0.85 + 0.25 * hash(v.x * 50, v.y * 50, 0))));
  else if (k.layer === 'boa') {
    const pts = [];
    for (let j = 0; j < 28; j++) { const f = j / 28 * TAU; pts.push(new THREE.Vector3(Math.sin(f) * 0.2, 0.43 - 0.12 * Math.max(0, Math.cos(f)) ** 2, Math.cos(f) * 0.15 - 0.01)); }
    g.tube(pts, 0.042, 9, v => scl(c, 0.75 + 0.45 * hash(v.x * 300, v.y * 300, v.z * 300)));
  } else {
    g.loft([[0.1, 0.168, 0.128], [0.25, 0.172, 0.132], [0.38, 0.197, 0.122], [0.43, 0.13, 0.087], [0.46, 0.072, 0.062]], 22,
      (v, ri) => (ri === 4 ? k.trim : c), { warp: (v, ri, s, a) => { if (Math.cos(a) > 0.82 && ri < 3) v.x = (Math.sin(a) >= 0 ? 1 : -1) * 0.075; } });
    for (const s of [1, -1]) g.ell([s * 0.06, -0.06, -0.125], [0.05, 0.17, 0.012], c, 10, 6);
    for (const s of [1, -1]) g.gem(s * 0.085, 0.18, 0.135, 0.008, k.trim);
  }
  return g.build();
}
function sequinGeo(k, rings, y0, y1, n, seed, test) {
  const g = new Geo(), white = [1, 1, 1];
  for (let i = 0; i < n; i++) {
    const y = mix(y0, y1, hash(i, seed, 1)), a = hash(i, seed, 2) * TAU, r = ringAt(rings, y);
    V.set(Math.sin(a) * r[0] * 1.03, y, r[3] + Math.cos(a) * r[1] * 1.03);
    if (test && !test(V)) continue;
    g.gem(V.x, V.y, V.z, 0.0055, hash(i, seed, 3) > 0.5 ? white : mixc(k.trim, white, 0.3));
  }
  return g.build();
}

// ---------- choreography (pose arrays in pole frame, body units) ----------
const N = 32, LF = 11, LH = 21, FLARE = 31;
const PA = [0, 0, 0], PB = [0, 0, 0], T2 = [0, 0];
function base(o, x, z, yaw, h) { o.fill(0); o[0] = x; o[1] = z; o[2] = yaw; o[3] = h; }
function rel(o, f, l, out) { const y = o[2]; out[0] = o[0] + Math.sin(y) * f + Math.cos(y) * l; out[1] = o[1] + Math.cos(y) * f - Math.sin(y) * l; return out; }
function setFoot(o, i, x, y, z, p, yw) { const j = LF + i * 5; o[j] = x; o[j + 1] = y; o[j + 2] = z; o[j + 3] = p; o[j + 4] = yw; }
function footRel(o, i, f, l, y = ANKLE, p = 0, turn = 0) { rel(o, f, l, T2); setFoot(o, i, T2[0], y, T2[1], p, o[2] + turn); }
function setHand(o, i, x, y, z, w, sp = 0.35) { const j = LH + i * 5; o[j] = x; o[j + 1] = y; o[j + 2] = z; o[j + 3] = w; o[j + 4] = sp; }
function poleHand(o, i, y, a, lat = 0) { setHand(o, i, Math.sin(a) * 0.035 + Math.cos(a) * lat, y, Math.cos(a) * 0.035 - Math.sin(a) * lat, 1, 0.5); }
function freeHand(o, i, x, y, z, sp = 0.35) { setHand(o, i, side(i) * x, y, z, 0, sp); }
function stepFoot(o, i, b, off, path, lat, lift) {
  const c = (b - off) / 2, n = Math.floor(c), f = c - n;
  path(2 * n + off + 1.5, PA);
  const xa = PA[0] + Math.cos(PA[2]) * lat, za = PA[1] - Math.sin(PA[2]) * lat;
  if (f >= 0.5) return setFoot(o, i, xa, ANKLE, za, 0, PA[2]);
  path(2 * n + off - 0.5, PB);
  const xb = PB[0] + Math.cos(PB[2]) * lat, zb = PB[1] - Math.sin(PB[2]) * lat, u = smooth(f * 2), k = bump(f * 2);
  setFoot(o, i, mix(xb, xa, u), ANKLE + lift * k, mix(zb, za, u), 0.45 * k, PB[2] + wrap(PA[2] - PB[2]) * u);
}

const MOVES = {
  walk(o, b, p) {
    p.path(b, PA); base(o, PA[0], PA[1], PA[2], 0.89 - 0.025 * bump(b - Math.floor(b)));
    const sw = Math.sin(Math.PI * b); o[4] = 0.16 * sw; o[6] = -0.07 * sw; o[5] = 0.05;
    stepFoot(o, 0, b, 0, p.path, 0.055, 0.07); stepFoot(o, 1, b, 1, p.path, -0.055, 0.07);
    const inner = p.d > 0 ? 0 : 1;
    poleHand(o, inner, 1.5, Math.atan2(o[0], o[1]));
    freeHand(o, 1 - inner, 0.55, 0.32 + 0.1 * Math.sin(Math.PI * b * 0.5), 0.22, 0.6);
  },
  spin(o, b, p) {
    const e = smooth(b / 0.6) * (1 - smooth((b - (p.len - 0.9)) / 0.9)), a = p.a0 + p.d * TAU * p.revs * smooth(b / p.len);
    base(o, Math.sin(a) * 0.3, Math.cos(a) * 0.3, a + p.d * Math.PI / 2 * 0.85, 0.9 + 0.12 * e);
    o[6] = p.d * 0.18 * e; o[5] = -0.1 * e;
    const inner = p.d > 0 ? 0 : 1, ab = a;
    poleHand(o, inner, o[3] + 0.92, ab); poleHand(o, 1 - inner, o[3] + 0.42, ab, -p.d * 0.02);
    footRel(o, inner, mix(0, 0.2, e), side(inner) * mix(0.09, 0.03, e), mix(ANKLE, 0.48, e), 0.8 * e);
    footRel(o, 1 - inner, mix(0, -0.15, e), side(1 - inner) * 0.09, mix(ANKLE, 0.58, e), 0.8 * e);
    o[FLARE] = 0.8 * e;
  },
  wave(o, b, p) {
    const a = p.a, ph = (b / 4) % 1, dip = (1 - Math.cos(TAU * ph)) / 2, sw = Math.sin(Math.PI * b);
    base(o, Math.sin(a) * 0.27, Math.cos(a) * 0.27, a, 0.9 - 0.3 * dip);
    footRel(o, 0, 0.06, 0.17 + 0.09 * dip, ANKLE, 0, 0.1 + 0.35 * dip);
    footRel(o, 1, 0.06, -0.17 - 0.09 * dip, ANKLE, 0, -0.1 - 0.35 * dip);
    o[0] += Math.cos(a) * 0.035 * sw; o[1] -= Math.sin(a) * 0.035 * sw;
    o[4] = 0.2 * sw; o[6] = -0.09 * sw; o[5] = 0.1 * Math.sin(TAU * b / 2 + 1) + 0.12 * dip; o[8] = -0.06;
    const hy = o[3] + 0.86;
    poleHand(o, 0, hy + 0.02, a, 0.03); poleHand(o, 1, hy - 0.02, a, -0.03);
  },
  strut(o, b, p) {
    if (b < 4) {
      p.path(b, PA); base(o, PA[0], PA[1], PA[2], 0.9 - 0.02 * bump(b % 1));
      stepFoot(o, 0, b, 0, p.path, 0.06, 0.06); stepFoot(o, 1, b, 1, p.path, -0.06, 0.06);
      const sw = Math.sin(Math.PI * b); o[4] = 0.22 * sw; o[6] = -0.08 * sw;
      freeHand(o, 0, 0.17, 0.0, 0.02, 1.3); freeHand(o, 1, 0.24, 0.05, 0.1 * sw, 0.4);
      return;
    }
    const q = b - 4, turn = smooth(q - 3), sw = Math.sin(Math.PI * q);
    base(o, 0, 1.2, TAU * turn, 0.9 - 0.03 * bump((q % 2) / 2));
    footRel(o, 0, 0, 0.06, ANKLE, 0, 0.15); footRel(o, 1, 0.07 * (1 - turn), -0.06 + 0.02 * (1 - turn), ANKLE, 0, -0.3 * (1 - turn));
    o[4] = 0.25 * sw * (1 - turn); o[6] = -0.1 * sw;
    freeHand(o, 0, 0.17, 0.0, 0.02, 1.3);
    freeHand(o, 1, mix(0.3, 0.12, turn), mix(0.42 + 0.06 * Math.sin(TAU * q), 0.95, turn), mix(0.42, 0.05, turn), 0.5);
    o[FLARE] = 0.3 * bump(q - 3);
  },
  back(o, b, p) {
    p.path(b, PA); base(o, PA[0], PA[1], PA[2], 0.89);
    stepFoot(o, 0, b, 0, p.path, 0.06, 0.05); stepFoot(o, 1, b, 1, p.path, -0.06, 0.05);
    const sw = Math.sin(Math.PI * b); o[4] = 0.15 * sw;
    freeHand(o, 0, 0.22, 0.02, 0.06 + 0.05 * sw); freeHand(o, 1, 0.22, 0.02, 0.06 - 0.05 * sw);
  },
  climb(o, b, p) {
    const a = p.a0 + p.d * 0.15 * b, r = 0.26, lift = smooth(b / 1.5) * (1 - smooth((b - 6.5) / 2.5)), h = 0.9 + 0.6 * lift;
    base(o, Math.sin(a) * r, Math.cos(a) * r, a + Math.PI - p.d * 0.45, h);
    const inner = p.d > 0 ? 0 : 1, lay = smooth(b - 2.5) * (1 - smooth(b - 5.5));
    poleHand(o, inner, h + 0.88, a);
    const j = LH + (1 - inner) * 5;
    poleHand(o, 1 - inner, h + 0.45, a);
    o[j] = mix(o[j], Math.sin(a) * (r + 0.6), lay); o[j + 1] = mix(o[j + 1], h + 0.3, lay); o[j + 2] = mix(o[j + 2], Math.cos(a) * (r + 0.6), lay);
    o[5] = -0.55 * lay; o[8] = -0.35 * lay; o[7] = 0.3 * lay * p.d;
    const w = smooth(lift * 1.4);
    for (let i = 0; i < 2; i++) {
      rel(o, 0, side(i) * 0.09, T2);
      const l = (i === inner ? 0.03 : -0.03), y = h - (i === inner ? 0.7 : 0.78);
      const px = Math.sin(a) * 0.06 + Math.cos(a) * l, pz = Math.cos(a) * 0.06 - Math.sin(a) * l;
      setFoot(o, i, mix(T2[0], px, w), mix(ANKLE, y, w), mix(T2[1], pz, w), 0.7 * w, o[2]);
    }
    o[FLARE] = 0.3 * lift;
  },
  hook(o, b, p) {
    if (b < 4) {
      const e = smooth(b / 0.6) * (1 - smooth((b - 3.1) / 0.9)), a = p.a0 + p.d * TAU * p.revs * smooth(b / 4);
      base(o, Math.sin(a) * 0.3, Math.cos(a) * 0.3, a + p.d * Math.PI / 2 * 0.85, 0.9 + 0.1 * e);
      o[6] = p.d * 0.15 * e;
      const inner = p.d > 0 ? 0 : 1;
      poleHand(o, inner, o[3] + 0.9, a); poleHand(o, 1 - inner, o[3] + 0.45, a);
      rel(o, 0, side(inner) * 0.09, T2);
      setFoot(o, inner, mix(T2[0], -Math.sin(a) * 0.06, e), mix(ANKLE, 0.55, e), mix(T2[1], -Math.cos(a) * 0.06, e), 0.6 * e, o[2]);
      footRel(o, 1 - inner, 0.35 * e, side(1 - inner) * mix(0.09, 0.15, e), mix(ANKLE, 0.5, e), 0.9 * e);
      o[FLARE] = 0.9 * e;
      return;
    }
    const q = b - 4, a = p.a0 + p.d * TAU * p.revs;
    base(o, Math.sin(a) * 0.5, Math.cos(a) * 0.5, a + Math.PI, 0.86 + 0.03 * Math.sin(Math.PI * q));
    footRel(o, 0, 0.05, 0.12, ANKLE, 0, 0.25); footRel(o, 1, 0.05, -0.12, ANKLE, 0, -0.25);
    o[0] += 0.05 * Math.cos(Math.PI * q); o[1] += 0.05 * Math.sin(Math.PI * q);
    o[5] = -0.22; o[4] = 0.18 * Math.sin(Math.PI * q); o[8] = -0.1;
    poleHand(o, 0, 1.3, a, -0.03); poleHand(o, 1, 1.3, a, 0.03);
  },
  kick(o, b, p) {
    const a = p.a, inner = p.d > 0 ? 0 : 1, outer = 1 - inner, s = bump((b - 4.3) / 0.9) + bump((b - 6.3) / 0.9);
    base(o, Math.sin(a) * 0.42, Math.cos(a) * 0.42, a + p.d * Math.PI / 2, 0.9 - 0.02 * s);
    const sw = Math.sin(Math.PI * b) * (b < 4 ? 1 : 0.3);
    o[4] = 0.2 * sw; o[6] = -0.08 * sw; o[5] = -0.2 * s;
    footRel(o, inner, 0, side(inner) * 0.08, ANKLE, 0, side(inner) * 0.15);
    footRel(o, outer, 0.62 * s, side(outer) * (0.08 + 0.04 * s), ANKLE + 0.85 * s, 0.9 * s);
    poleHand(o, inner, 1.45, a);
    freeHand(o, outer, 0.5 + 0.1 * s, 0.45 + 0.3 * s, 0.15, 0.5);
    o[FLARE] = 0.25 * s;
  },
};
const circle = p => (bb, out) => { const a = p.a0 + p.d * p.rate * bb; out[0] = Math.sin(a) * p.r; out[1] = Math.cos(a) * p.r; out[2] = a + p.d * Math.PI / 2; return out; };
const ROUTINES = [
  { offset: 0, ps: 24, look: 0, floor: [0.9, 0.9], segs: [
    ['walk', 8, { a0: 0, d: 1, rate: TAU / 8, r: 0.48 }], ['spin', 4, { a0: 0, d: 1, revs: 1, len: 4 }], ['wave', 8, { a: 0 }],
    ['strut', 8, { path: (bb, o) => { o[0] = 0; o[1] = mix(0.35, 1.2, clamp(bb / 4, 0, 1)); o[2] = 0; return o; } }],
    ['back', 4, { path: (bb, o) => { o[0] = 0; o[1] = mix(1.2, 0.5, clamp((bb - 1) / 3, 0, 1)); o[2] = Math.PI * smooth(bb); return o; } }]] },
  { offset: 16, ps: 24.6, look: 0.31, floor: [0.75, -0.55], segs: [
    ['walk', 6, { a0: 0.6, d: -1, rate: TAU / 8, r: 0.48 }], ['climb', 10, { a0: 0.6 - 0.75 * TAU, d: -1 }],
    ['wave', 8, { a: 0.35 }], ['kick', 8, { a: 0.35, d: -1 }]] },
  { offset: 8, ps: 16.6, look: -0.31, floor: [-0.75, -0.55], segs: [
    ['hook', 8, { a0: -0.35, d: 1, revs: 1 }], ['walk', 8, { a0: -0.35, d: 1, rate: TAU / 8, r: 0.48 }],
    ['kick', 8, { a: -0.35, d: 1 }], ['spin', 4, { a0: -0.35, d: 1, revs: 1, len: 4 }], ['wave', 4, { a: -0.35 }]] },
];
const ANGLES = [2, 15, 20];
function blend(a, b, t) {
  for (let i = 0; i < N; i++) a[i] = ANGLES.includes(i) ? a[i] + wrap(b[i] - a[i]) * t : mix(a[i], b[i], t);
}
function evalRoutine(segs, pb, out, tmp) {
  let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    const sg = segs[i];
    if (pb < acc + sg.len || i === segs.length - 1) {
      const b = pb - acc; MOVES[sg.move](out, b, sg.p);
      const rem = sg.len - b;
      if (rem < 0.8) { const nx = segs[(i + 1) % segs.length]; MOVES[nx.move](tmp, 0, nx.p); blend(out, tmp, smooth(1 - rem / 0.8)); }
      return;
    }
    acc += sg.len;
  }
}

// ---------- IK + application (all temporaries preallocated) ----------
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion(), eA = new THREE.Euler();
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3(), mA = new THREE.Matrix4(), mInv = new THREE.Matrix4(), mB = new THREE.Matrix4();
const p0 = new THREE.Vector3(), s0 = new THREE.Vector3(), p1 = new THREE.Vector3(), s1 = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
const IK = { th: 0, ps: 0, k: 0, len: 0 };
function solve(vx, vy, vz, L1, L2) {
  const len = Math.hypot(vx, vy, vz) || 1e-4, d = clamp(len, Math.abs(L1 - L2) + 0.02, L1 + L2 - 0.002);
  IK.th = Math.asin(clamp(-vz / len, -1, 1)); IK.ps = Math.atan2(vx / len, -vy / len);
  IK.a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  IK.k = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
  return IK;
}

function buildPerformer(look, index, venue) {
  const k = palette(look), s = look.s;
  const body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.08 });
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2, side: THREE.DoubleSide });
  const glint = new THREE.MeshBasicMaterial({ vertexColors: true });
  const root = new THREE.Group(); root.name = `revue-${look.name}`; root.scale.setScalar(s);
  const node = (parent, x, y, z, order) => { const o = new THREE.Group(); o.position.set(x, y, z); if (order) o.rotation.order = order; parent.add(o); return o; };
  const mesh = (parent, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = false; parent.add(m); return m; };
  const hips = node(root, 0, 0.9, 0), spine = node(hips, 0, 0.1, 0, 'YXZ'), head = node(spine, 0, 0.5, 0, 'YXZ');
  mesh(hips, pelvisGeo(k), body);
  const skirt = mesh(hips, skirtGeo(k), cloth);
  mesh(hips, sequinGeo(k, PELVIS, -0.1, 0.07, 50, index * 7 + 1), glint);
  mesh(spine, chestGeo(k), body);
  mesh(spine, sequinGeo(k, CHEST, 0.0, 0.3, 90, index * 7 + 2, v => suitAt(k, v)), glint);
  mesh(head, headGeo(k), body);
  const hairPos = { wave: [0, 0.12, -0.055], pony: [0, 0.2, -0.075], bob: [0, 0.12, 0] }[k.hairStyle];
  const hair = node(head, ...hairPos); mesh(hair, hairGeo(k), body);
  const upper = [], elbow = [], thigh = [], knee = [], foot = [];
  for (let i = 0; i < 2; i++) {
    upper[i] = node(spine, side(i) * 0.175, 0.385, 0, 'ZXY'); mesh(upper[i], upperArmGeo(k), body);
    elbow[i] = node(upper[i], 0, -UPPER, 0); mesh(elbow[i], forearmGeo(k), body);
    thigh[i] = node(hips, side(i) * 0.09, -0.05, 0, 'ZXY'); mesh(thigh[i], thighGeo(k), body);
    knee[i] = node(thigh[i], 0, -THIGH, 0); mesh(knee[i], shinGeo(k), body);
    foot[i] = node(knee[i], 0, -SHIN, 0); mesh(foot[i], footGeo(k), body);
  }
  const layer = mesh(root, layerGeo(k), cloth); layer.matrixAutoUpdate = false;
  const r = ROUTINES[index];
  const segs = r.segs.map(([move, len, p]) => { const q = { ...p, len }; if (move === 'walk') q.path = circle(q); return { move, len, p: q }; });
  return {
    name: look.name, age: look.age, venue, lead: index === 0, s, routine: r, segs, root, hips, spine, head, hair, upper, elbow, thigh, knee, foot, skirt, layer,
    glint, pose: new Float32Array(N), tmp: new Float32Array(N), prevYaw: 0, prevTime: NaN, yawVel: 0, flare: 0,
    layerFloorY: k.layer === 'boa' ? -0.085 : k.layer === 'jacket' ? -0.02 : -0.04,
  };
}

function applyPose(pf, time, beat, pb, tip) {
  const o = pf.pose, { hips, spine, head } = pf;
  const dt = time - pf.prevTime, yawT = o[2] + o[4];
  const vel = dt > 1e-4 && dt < 0.5 ? clamp(wrap(yawT - pf.prevYaw) / dt, -20, 20) : 0;
  pf.yawVel = mix(pf.yawVel, vel, 0.35); pf.prevYaw = yawT; pf.prevTime = time;

  hips.position.set(o[0], o[3], o[1]); hips.rotation.set(0, yawT, 0);
  spine.rotation.set(o[5], o[7], o[6]); head.rotation.set(o[8], o[9], o[10]);
  // legs: two-bone IK to planted (or lifted) ankle targets, then orient foot in pole frame
  const c = Math.cos(yawT), sn = Math.sin(yawT);
  for (let i = 0; i < 2; i++) {
    const j = LF + i * 5, tx = o[j] - o[0], ty = o[j + 1] - o[3], tz = o[j + 2] - o[1];
    const lx = c * tx - sn * tz, lz = sn * tx + c * tz;
    const ik = solve(lx - side(i) * 0.09, ty + 0.05, lz, THIGH, SHIN);
    pf.thigh[i].rotation.set(ik.th - ik.a, 0, ik.ps); pf.knee[i].rotation.set(ik.k, 0, 0);
    qA.copy(hips.quaternion).multiply(pf.thigh[i].quaternion).multiply(pf.knee[i].quaternion).invert();
    qB.setFromEuler(eA.set(o[j + 3], o[j + 4], 0, 'YXZ'));
    pf.foot[i].quaternion.multiplyQuaternions(qA, qB);
  }
  // arms: targets resolved into spine space, then peel / tip overlays, then IK with elbow splay
  hips.updateMatrix(); spine.updateMatrix(); mA.multiplyMatrices(hips.matrix, spine.matrix); mInv.copy(mA).invert();
  const u = pb - pf.routine.ps, peel = smooth(u / 0.5) * (1 - smooth((u - 2.2) / 0.5));
  const kiss = pf.lead ? clamp(tip, 0, 1) * 0.9 * (1 - clamp(o[FLARE], 0, 1)) : clamp(tip, 0, 1) * 0.35 * (1 - clamp(o[FLARE] * 2, 0, 1));
  for (let i = 0; i < 2; i++) {
    const j = LH + i * 5, w = o[j + 3];
    vA.set(o[j], o[j + 1], o[j + 2]).applyMatrix4(mInv);
    vB.set(o[j], o[j + 1], o[j + 2]);
    vA.lerp(vB, 1 - w);
    let splay = o[j + 4];
    if (peel > 0) {
      const sx = side(i);
      if (u < 1) vB.set(sx * 0.13, 0.43, 0.05); else vB.set(sx * mix(0.13, 0.45, smooth(u - 1)), mix(0.43, 0.1, smooth(u - 1)), mix(0.05, -0.1, smooth(u - 1)));
      if (u > 2 && i === 1) vB.set(-0.35, 0.65, -0.2);
      vA.lerp(vB, peel); splay = mix(splay, 0.6, peel);
    }
    if (i === 1 && kiss > 0) {
      const ph = (beat / 2) % 1, e = smooth((ph - 0.3) / 0.3);
      vB.set(mix(-0.02, -0.25, e), 0.6, mix(0.16, 0.55, e));
      vA.lerp(vB, kiss);
    }
    const sx = side(i), vx = vA.x - sx * 0.175, vy = vA.y - 0.385, vz = vA.z;
    const ik = solve(vx, vy, vz, UPPER, FORE);
    pf.upper[i].rotation.set(ik.th + ik.a, 0, ik.ps);
    vC.set(vx, vy, vz).normalize();
    pf.upper[i].quaternion.premultiply(qC.setFromAxisAngle(vC, splay * sx));
    pf.elbow[i].rotation.set(-ik.k, 0, 0);
  }
  // removable outer layer: worn -> peeled -> tossed -> rests on stage -> re-dressed at phrase start
  const L = pf.layer, ps = pf.routine.ps;
  let sc = 1;
  if (pb >= ps + 2.6) {
    sc = pb > 30.5 ? 1 - smooth((pb - 30.5) / 1.4) : 1;
    floorMatrix(pf, L.matrix, sc);
  } else if (u >= 2) {
    mB.makeTranslation(0, -0.27, -0.11); L.matrix.multiplyMatrices(mA, mB).decompose(p0, q0, s0);
    floorMatrix(pf, mB, 1); mB.decompose(p1, q1, s1);
    const t = smooth((u - 2) / 0.6);
    p0.lerp(p1, t); p0.y += 0.5 * bump(t); q0.slerp(q1, t); s0.lerp(s1, t);
    L.matrix.compose(p0, q0, s0);
  } else {
    const a = u > 0 ? smooth(u) : 0, d = u > 1 ? smooth(u - 1) : 0;
    sc = pb < 1.5 ? smooth(pb / 1.5) : 1;
    mB.makeTranslation(0, 0.03 * a - 0.3 * d, -0.03 * a - 0.08 * d);
    if (sc < 1) { mB.elements[0] = mB.elements[5] = mB.elements[10] = Math.max(sc, 1e-3); }
    L.matrix.multiplyMatrices(mA, mB);
  }
  L.visible = sc > 0.01; L.matrixWorldNeedsUpdate = true;
  // skirt flutter: in-place vertex deformation (no allocation)
  const target = clamp(o[FLARE] + Math.abs(pf.yawVel) * 0.09, 0, 1.2);
  pf.flare = mix(pf.flare, target, clamp((dt > 0 && dt < 0.5 ? dt : 0.016) * 8, 0, 1));
  const g = pf.skirt.geometry, pos = g.attributes.position.array, bs = g.userData.base, tt = g.userData.t, f = pf.flare;
  for (let i = 0, n = tt.length; i < n; i++) {
    const t = tt[i], bx = bs[i * 3], bz = bs[i * 3 + 2], ang = Math.atan2(bx, bz);
    const k2 = 1 + t * (f * 0.8 + 0.05 * Math.sin(ang * 5 + time * 9) * (0.3 + f));
    pos[i * 3] = bx * k2; pos[i * 3 + 1] = bs[i * 3 + 1] + f * t * 0.11; pos[i * 3 + 2] = bz * k2;
  }
  g.attributes.position.needsUpdate = true;
  pf.skirt.rotation.y = clamp(-pf.yawVel * 0.04, -0.5, 0.5);
  pf.hair.rotation.set(clamp(-(o[5] + o[8]) * 0.85, -0.2, 1.2) + 0.05 * Math.sin(TAU * beat), 0, clamp(-pf.yawVel * 0.05, -0.6, 0.6));
  const tw = Math.max(0, Math.sin(TAU * beat + pf.s * 40)) ** 4;
  pf.glint.color.setScalar(0.7 + 0.45 * tw + 0.3 * clamp(tip, 0, 1));
}
const qF = new THREE.Quaternion(), vF = new THREE.Vector3(), sF = new THREE.Vector3(), yAxis = new THREE.Vector3(0, 1, 0);
function floorMatrix(pf, m, sc) {
  const [fx, fz] = pf.routine.floor;
  qF.setFromAxisAngle(yAxis, pf.s * 3.1);
  m.compose(vF.set(fx, pf.layerFloorY * sc, fz), qF, sF.set(Math.max(sc, 1e-3), 0.3 * Math.max(sc, 1e-3), Math.max(sc, 1e-3)));
}

// One dynamic batch for body shadows and heel contacts. Project the actual
// flexed legs onto the stage so a raised boot loses its contact gradually.
function stageContacts(group, performers) {
  const sides = 16, stride = 1 + sides * 2, count = stride * performers.length * 3;
  const pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const rgba = new THREE.BufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry(), index = [], unit = [];
  for (let i = 0; i < sides; i++) unit.push([Math.cos(i * TAU / sides), Math.sin(i * TAU / sides)]);
  for (let n = 0; n < count; n += stride) {
    for (let i = 0; i < sides; i++) {
      const a = n + 1 + i, b = n + 1 + (i + 1) % sides;
      index.push(n, b, a, a, b, a + sides, b, b + sides, a + sides);
    }
  }
  geometry.setIndex(index);
  geometry.setAttribute('position', pos);
  geometry.setAttribute('color', rgba);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false,
  }));
  mesh.name = 'Revue stage contacts';
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  group.add(mesh);
  const foot = new THREE.Vector3();
  let n;
  function disc(x, z, rx, rz, opacity) {
    const y = STAGE_TOP + .009;
    pos.setXYZ(n, x, y, z);
    rgba.setW(n++, opacity);
    for (let j = 0; j < 2; j++) {
      const r = j ? 1 : .47;
      for (let i = 0; i < sides; i++) {
        const u = unit[i];
        pos.setXYZ(n, x + u[0] * r * rx, y, z + u[1] * r * rz);
        rgba.setW(n++, j ? 0 : opacity * .5);
      }
    }
  }
  return () => {
    n = 0;
    for (const pf of performers) {
      const {root, hips, s} = pf;
      disc(root.position.x + hips.position.x * s, root.position.z + hips.position.z * s, .52, .4, .44);
      for (let i = 0; i < 2; i++) {
        foot.copy(pf.foot[i].position);
        for (let node = pf.knee[i]; node !== group; node = node.parent)
          foot.multiply(node.scale).applyQuaternion(node.quaternion).add(node.position);
        const lift = smooth((foot.y - STAGE_TOP - ANKLE * s) / .32);
        disc(foot.x, foot.z, .145 + .06 * lift, .195 + .07 * lift, .84 * (1 - lift));
      }
    }
    pos.needsUpdate = rgba.needsUpdate = true;
  };
}

export function createRevue(layout) { return finish(revueSteps(layout)); }

/** createRevue a performer at a time. */
export function* revueSteps(layout = {}) {
  const venue = LOOKS[layout.nightclub] ? layout.nightclub : 'rail';
  const group = new THREE.Group(); group.name = `revue-${venue}`;
  const performers = [];
  for (const [i, look] of LOOKS[venue].entries()) { performers.push(buildPerformer(look, i, venue)); yield; }
  performers.forEach((pf, i) => { pf.root.position.set(REVUE_POLES[i][0], STAGE_TOP, REVUE_POLES[i][1]); group.add(pf.root); });
  // Afterglow hits land hard on the beat; The Velvet Rail lingers between beats.
  const swing = venue === 'glow' ? -0.075 : venue === 'gilt' ? -0.02 : 0.06;
  const updateContacts = stageContacts(group, performers);
  group.userData.revue = { venue, performers };
  function update(time = 0, beat = 0, tip = 0) {
    time = Number.isFinite(time) ? time : 0; beat = Number.isFinite(beat) ? beat : 0; tip = Number.isFinite(tip) ? clamp(tip, 0, 1) : 0;
    for (const pf of performers) {
      const raw = beat + pf.routine.offset, wb = raw + swing * Math.sin(TAU * raw) / Math.PI;
      const pb = ((wb % PHRASE) + PHRASE) % PHRASE, o = pf.pose;
      evalRoutine(pf.segs, pb, o, pf.tmp);
      // audience engagement: head (and a little torso) seeks the crowd; tips make it eager
      const eng = (pf.lead ? 0.85 : 0.55) + 0.15 * tip, look = pf.routine.look + (pf.lead ? 0.55 : 0.3) * Math.sin(beat * 0.21 + pf.s * 9);
      const dy = clamp(wrap(look - o[2] - o[4] - o[7]), -1.1, 1.1) * eng;
      o[9] += dy * 0.75; o[7] += dy * 0.25;
      o[8] += 0.035 * Math.sin(TAU * beat) - 0.05 * tip; o[10] += 0.08 * Math.sin(Math.PI * beat * 0.5);
      o[6] += 0.06 * tip * Math.sin(TAU * beat * 2);
      applyPose(pf, time, beat, pb, tip);
    }
    updateContacts();
  }
  update(0, 0, 0);
  return { group, update, performers };
}
