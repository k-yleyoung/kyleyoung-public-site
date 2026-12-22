// A mesher for the plain public rooms: every vertex carries a colour and a place on the room's printed
// sheet (interior-stock.js), so furniture, stock, walls and signs end up in one draw. Boxes, rods and
// quads are written straight into the arrays in the prop's own frame (L along x, front towards -z).
import * as THREE from 'three';

const shades = new Map();
const _c = new THREE.Color();
/** sRGB hex to a cached linear [r, g, b]. */
export function tone(hex) {
  if (Array.isArray(hex)) return hex;
  let s = shades.get(hex);
  if (!s) { _c.setHex(hex); s = [_c.r, _c.g, _c.b]; shades.set(hex, s); }
  return s;
}
export const dim = (hex, k) => { const s = tone(hex); return [s[0] * k, s[1] * k, s[2] * k]; };

export class RoomMesher {
  constructor(print) {
    this.p = []; this.n = []; this.c = []; this.t = [];
    this.print = print;
    const [u0, v0, u1, v1] = print.white;
    this.wu = (u0 + u1) / 2; this.wv = (v0 + v1) / 2;
    this.at(0, 0, 0);
  }

  /** Work in a prop's frame: centre (x, z), turned by `rot` (the layout's convention: 0 faces -z). */
  at(x, z, rot = 0, y = 0) { this.ox = x; this.oz = z; this.oy = y; this.cos = Math.cos(rot); this.sin = Math.sin(rot); return this; }
  /** Run `draw` in a frame inside the current one. */
  within(x, z, rot, draw, y = 0) {
    const { ox, oz, oy, cos, sin } = this;
    this.ox = ox + x * cos - z * sin; this.oz = oz + x * sin + z * cos; this.oy = oy + y;
    const c = Math.cos(rot), s = Math.sin(rot);
    this.cos = cos * c - sin * s; this.sin = sin * c + cos * s;
    draw(this);
    Object.assign(this, { ox, oz, oy, cos, sin });
    return this;
  }

  v(x, y, z, nx, ny, nz, s, u, w) {
    this.p.push(this.ox + x * this.cos - z * this.sin, this.oy + y, this.oz + x * this.sin + z * this.cos);
    this.n.push(nx * this.cos - nz * this.sin, ny, nx * this.sin + nz * this.cos);
    this.c.push(s[0], s[1], s[2]);
    this.t.push(u, w);
  }

  /** Corners a, b, c, d (a loop), seen from the side `n` points to; uv [u0, v0, u1, v1] runs a to b, then a to d. */
  quad(a, b, c, d, hex, n, uv = null) {
    const s = tone(hex), wu = this.wu, wv = this.wv;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const facing = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] >= 0;
    const k = uv ? [uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]] : [wu, wv, wu, wv, wu, wv, wu, wv];
    const P = [a, b, c, d];
    for (const i of facing ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) this.v(P[i][0], P[i][1], P[i][2], n[0], n[1], n[2], s, k[i * 2], k[i * 2 + 1]);
    return this;
  }

  tri(a, b, c, hex, n) { return this.quad(a, b, c, c, hex, n); }

  /** An upright box; its underside is left out when it stands on the floor. */
  box(w, h, d, x, y, z, hex, rx = 0, ry = 0, rz = 0) {
    if (rx || ry || rz) return this.turned(w, h, d, x, y, z, hex, rx, ry, rz);
    const s = tone(hex), wu = this.wu, wv = this.wv, X = w / 2, Y = h / 2, Z = d / 2;
    const face = (nx, ny, nz, q) => { for (let i = 0; i < 18; i += 3) this.v(x + q[i] * X, y + q[i + 1] * Y, z + q[i + 2] * Z, nx, ny, nz, s, wu, wv); };
    face(0, 0, -1, FRONT); face(0, 0, 1, BACK); face(-1, 0, 0, LEFT); face(1, 0, 0, RIGHT); face(0, 1, 0, TOP);
    if (y - Y > 0.04) face(0, -1, 0, UNDER);
    return this;
  }

  turned(w, h, d, x, y, z, hex, rx, ry, rz) {
    _e.set(rx, ry, rz); _m.makeRotationFromEuler(_e);
    const s = tone(hex), wu = this.wu, wv = this.wv, e = _m.elements, X = w / 2, Y = h / 2, Z = d / 2;
    for (const [nx, ny, nz, q] of FACES) {
      const mx = e[0] * nx + e[4] * ny + e[8] * nz, my = e[1] * nx + e[5] * ny + e[9] * nz, mz = e[2] * nx + e[6] * ny + e[10] * nz;
      for (let i = 0; i < 18; i += 3) {
        const a = q[i] * X, b = q[i + 1] * Y, c = q[i + 2] * Z;
        this.v(x + e[0] * a + e[4] * b + e[8] * c, y + e[1] * a + e[5] * b + e[9] * c, z + e[2] * a + e[6] * b + e[10] * c, mx, my, mz, s, wu, wv);
      }
    }
    return this;
  }

  /** A rod or cone from a (radius ra) to b (radius rb), with a cap at b when `cap`. */
  beam(a, b, ra, rb, hex, seg = 6, cap = false) {
    const s = tone(hex), wu = this.wu, wv = this.wv;
    _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    _b.set(Math.abs(_a.y) > 0.9 ? 1 : 0, Math.abs(_a.y) > 0.9 ? 0 : 1, 0).cross(_a).normalize(); _d.crossVectors(_a, _b);
    const ring = [];
    for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI * 2, c = Math.cos(t), q = Math.sin(t); ring.push([_b.x * c + _d.x * q, _b.y * c + _d.y * q, _b.z * c + _d.z * q]); }
    const put = (o, r, n) => this.v(o[0] + n[0] * r, o[1] + n[1] * r, o[2] + n[2] * r, n[0], n[1], n[2], s, wu, wv);
    for (let i = 0; i < seg; i++) { const n = ring[i], m = ring[i + 1]; put(a, ra, n); put(a, ra, m); put(b, rb, m); put(a, ra, n); put(b, rb, m); put(b, rb, n); }
    if (cap) for (let i = 0; i < seg; i++) for (const n of [null, ring[i], ring[i + 1]]) this.v(b[0] + (n ? n[0] * rb : 0), b[1] + (n ? n[1] * rb : 0), b[2] + (n ? n[2] * rb : 0), _a.x, _a.y, _a.z, s, wu, wv);
    return this;
  }

  /** A soft lump (cushions, bowls, heads of flowers): radii rx, ry, rz. */
  ball(x, y, z, rx, ry, rz, hex, seg = 7, rows = 4) {
    const s = tone(hex), wu = this.wu, wv = this.wv;
    const at = (i, j) => { const f = j / rows * Math.PI, t = i / seg * Math.PI * 2, r = Math.sin(f); return [r * Math.cos(t), Math.cos(f), r * Math.sin(t)]; };
    const put = (n) => this.v(x + n[0] * rx, y + n[1] * ry, z + n[2] * rz, n[0], n[1], n[2], s, wu, wv);
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
      if (j) { put(a); put(b); put(c); } if (j < rows - 1) { put(a); put(c); put(d); }
    }
    return this;
  }

  /** A printed face centred at x, y, z. Facing: 'f' the front (-z), 'b' the back, 'l' and 'r' the sides, 'u' up. */
  face(x, y, z, w, h, uv, facing = 'f', hex = 0xffffff) {
    const X = w / 2, Y = h / 2;
    if (facing === 'f') return this.quad([x + X, y - Y, z], [x - X, y - Y, z], [x - X, y + Y, z], [x + X, y + Y, z], hex, [0, 0, -1], uv);
    if (facing === 'b') return this.quad([x - X, y - Y, z], [x + X, y - Y, z], [x + X, y + Y, z], [x - X, y + Y, z], hex, [0, 0, 1], uv);
    if (facing === 'l') return this.quad([x, y - Y, z - X], [x, y - Y, z + X], [x, y + Y, z + X], [x, y + Y, z - X], hex, [-1, 0, 0], uv);
    if (facing === 'r') return this.quad([x, y - Y, z + X], [x, y - Y, z - X], [x, y + Y, z - X], [x, y + Y, z + X], hex, [1, 0, 0], uv);
    return this.quad([x + X, y, z - Y], [x - X, y, z - Y], [x - X, y, z + Y], [x + X, y, z + Y], hex, [0, 1, 0], uv);
  }

  /**
   * A flat patterned surface from corner `o` along unit vectors `u` and `w` for lu by lw metres, cut at the
   * pattern's repeats. `holes` [u0, u1, w0, w1] are left open. `phase` slides the pattern.
   */
  surface(o, u, w, lu, lw, name, size, hex, n, holes = [], phase = [0, 0]) {
    const uv = this.print.surface(name);
    const cuts = (len, i, ph) => {
      const out = [0, len];
      for (let k = Math.ceil((ph + 1e-6) / size); k * size - ph < len - 1e-6; k++) out.push(k * size - ph);
      for (const q of holes) for (const e of [q[i], q[i + 1]]) if (e > 1e-6 && e < len - 1e-6) out.push(e);
      return [...new Set(out)].sort((a, b) => a - b);
    };
    const U = cuts(lu, 0, phase[0]), W = cuts(lw, 2, phase[1]);
    const P = (a, b) => [o[0] + u[0] * a + w[0] * b, o[1] + u[1] * a + w[1] * b, o[2] + u[2] * a + w[2] * b];
    for (let i = 0; i + 1 < U.length; i++) for (let j = 0; j + 1 < W.length; j++) {
      const a = U[i], b = U[i + 1], c = W[j], d = W[j + 1];
      if (b - a < 1e-4 || d - c < 1e-4) continue;
      const mu = (a + b) / 2, mw = (c + d) / 2;
      if (holes.some((q) => mu > q[0] && mu < q[1] && mw > q[2] && mw < q[3])) continue;
      const fu = (a + phase[0]) / size, fw = (c + phase[1]) / size, iu = Math.floor(fu + 1e-6), iw = Math.floor(fw + 1e-6);
      const s = [fu - iu, fw - iw, (b + phase[0]) / size - iu, (d + phase[1]) / size - iw].map((k) => Math.min(1, Math.max(0, k)));
      const du = uv[2] - uv[0], dv = uv[3] - uv[1];
      this.quad(P(a, c), P(b, c), P(b, d), P(a, d), hex, n, [uv[0] + du * s[0], uv[1] + dv * s[1], uv[0] + du * s[2], uv[1] + dv * s[3]]);
    }
    return this;
  }

  /** Append a Mesher from the older prop builders, placed at a prop. */
  take(m, x, z, rot) {
    this.at(x, z, rot);
    const { p, n, c } = m;
    for (let i = 0; i < p.length; i += 3) this.v(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2], [c[i], c[i + 1], c[i + 2]], this.wu, this.wv);
    return this;
  }

  append(o) { for (const k of ['p', 'n', 'c', 't']) { const a = this[k], b = o[k]; for (let i = 0; i < b.length; i++) a.push(b[i]); } return this; }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2));
    g.computeBoundingSphere();
    return g;
  }
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Matrix4(), _e = new THREE.Euler();
const FRONT = [-1, -1, -1, 1, 1, -1, 1, -1, -1, -1, -1, -1, -1, 1, -1, 1, 1, -1];
const BACK = [-1, -1, 1, 1, -1, 1, 1, 1, 1, -1, -1, 1, 1, 1, 1, -1, 1, 1];
const LEFT = [-1, -1, -1, -1, -1, 1, -1, 1, 1, -1, -1, -1, -1, 1, 1, -1, 1, -1];
const RIGHT = [1, -1, -1, 1, 1, 1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1, 1, 1];
const TOP = [-1, 1, -1, -1, 1, 1, 1, 1, 1, -1, 1, -1, 1, 1, 1, 1, 1, -1];
const UNDER = [-1, -1, -1, 1, -1, 1, -1, -1, 1, -1, -1, -1, 1, -1, -1, 1, -1, 1];
const FACES = [[0, 0, -1, FRONT], [0, 0, 1, BACK], [-1, 0, 0, LEFT], [1, 0, 0, RIGHT], [0, 1, 0, TOP], [0, -1, 0, UNDER]];
