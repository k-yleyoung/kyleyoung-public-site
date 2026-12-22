// Geometry writer for the Chillicothe Municipal Airport structures (airport-buildings-*.js).
// Pure module: plain arrays only, no three.js, so the builders can be tested in Node.
//
// Every vertex carries, besides position / normal / colour (linear RGB):
//   aSurf  (tx, tz, pitch, weather)  horizontal rib direction, rib pitch in metres (0 = smooth), grime 0..1
//   aMeta  (floor, shine)  floor height of the structure (splash grime is measured from it), specular strength 0..1;
//          negative = indoors: no sun or street light reaches it, and -shine of the sky's light does (see `indoors`)
//   aGlow  (r, g, b, day)  emissive linear RGB at full night, and the fraction of it still lit by day
// Primitives are written in a local frame: +z is the building's front (outward door normal), +x is the
// viewer's right when facing that front from outside, +y up. `frame()` places the local frame in the world.

const TAU = Math.PI * 2;
/** How much of a ceiling lamp's night-time brightness still shows against daylight. */
const INDOOR_DAY = 0.34;

/** sRGB hex (0xRRGGBB) to linear [r, g, b]. */
export function hex(h, scale = 1) {
  const f = (v) => {
    const c = v / 255;
    return (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) * scale;
  };
  return [f((h >> 16) & 255), f((h >> 8) & 255), f(h & 255)];
}
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const tint = (a, s) => [a[0] * s, a[1] * s, a[2] * s];

/** Bearing in degrees (0 = north = -z, 90 = east = +x) to the yaw that turns local +z onto it. */
export function yawFor(bearingDeg) {
  return Math.PI - (bearingDeg * Math.PI) / 180;
}

export class Geo {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.s = [];
    this.b = [];
    this.g = [];
    this.frame(0, 0, 0, 0);
    this.rib = 0;
    this.weather = 0;
    this.shine = 0.08;
    this.glowing = null;
    this.glowDay = 0;
    this.ribDir = null;
    this.daylight = this.lamplight = null;
    this.pools = [];
    this.lamps = [];
    this.signs = [];
  }

  get vertexCount() {
    return this.p.length / 3;
  }
  get triangles() {
    return this.p.length / 9;
  }

  /** Place the local frame: origin (x, y, z) in world metres, yaw about +y (radians). */
  frame(x, y, z, yaw) {
    this.ox = x;
    this.oy = y;
    this.oz = z;
    this.yaw = yaw;
    this.cs = Math.cos(yaw);
    this.sn = Math.sin(yaw);
    this.base = y;
    return this;
  }
  /** Surface finish for following primitives: rib pitch (m, 0 = smooth), grime 0..1 and specular strength. */
  finish(rib = 0, weather = 0, shine = rib > 0 ? 0.55 : 0.08) {
    this.rib = rib;
    this.weather = weather;
    this.shine = shine;
    return this;
  }
  /** Measure ribs along this local horizontal direction instead of the face tangent (null = automatic). */
  ribAlong(x = null, z = 0) {
    if (x === null) this.ribDir = null;
    else {
      const w = this.dirToWorld(x, 0, z), l = Math.hypot(w[0], w[2]) || 1;
      this.ribDir = [w[0] / l, w[2] / l];
    }
    return this;
  }
  /**
   * Following primitives are under a roof: `daylight(x, y, z)` gives the share of the sky's light that reaches a local
   * point through the open door (0..1), `lamplight(x, y, z)` what the ceiling lamps add there (1 = as bright as the
   * paint is white), burnt into the glow so a lit hangar costs nothing at run time. null ends it.
   */
  indoors(daylight = null, lamplight = null) {
    this.daylight = daylight;
    this.lamplight = lamplight;
    this.room = [this.ox, this.oy, this.oz, this.cs, this.sn];
    return this;
  }
  /** Emissive colour at night for following primitives (null = none). */
  glow(rgb = null, day = 0) {
    this.glowing = rgb;
    this.glowDay = day;
    return this;
  }

  toWorld(x, y, z) {
    return [this.ox + this.cs * x + this.sn * z, this.oy + y, this.oz - this.sn * x + this.cs * z];
  }
  dirToWorld(x, y, z) {
    return [this.cs * x + this.sn * z, y, -this.sn * x + this.cs * z];
  }

  /** Raw world-space triangle with a flat normal; `want` (world) fixes the winding. */
  triW(a, b, c, col, want = null) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-12) return this;
    nx /= len;
    ny /= len;
    nz /= len;
    if (want && nx * want[0] + ny * want[1] + nz * want[2] < 0) {
      [b, c] = [c, b];
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    // Ribs run down walls and roof slopes: measure along the horizontal tangent of the face.
    let tx = -nz, tz = nx;
    const tl = Math.hypot(tx, tz);
    if (this.ribDir) {
      tx = this.ribDir[0];
      tz = this.ribDir[1];
    } else if (tl < 0.05) {
      tx = this.cs;
      tz = -this.sn;
    } else {
      tx /= tl;
      tz /= tl;
    }
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    const g = this.glowing, day = this.daylight;
    for (let i = 0; i < 3; i++) {
      this.n.push(nx, ny, nz);
      this.c.push(col[0], col[1], col[2]);
      this.s.push(tx, tz, this.rib, this.weather);
      if (day) {
        const q = i === 0 ? a : i === 1 ? b : c, [ox, oy, oz, cs, sn] = this.room;
        const dx = q[0] - ox, dz = q[2] - oz, x = cs * dx - sn * dz, y = q[1] - oy, z = sn * dx + cs * dz;
        this.b.push(this.base, -Math.min(1, Math.max(0.01, day(x, y, z))));
        if (!g && this.lamplight) {
          // Lamps hang overhead: floors and bench tops get most, undersides only what bounces.
          const k = this.lamplight(x, y, z) * (0.62 + (ny > 0 ? 0.38 : 0.30) * ny);
          this.g.push(col[0] * k, col[1] * k * 0.985, col[2] * k * 0.94, INDOOR_DAY);
          continue;
        }
      } else this.b.push(this.base, this.shine);
      if (g) this.g.push(g[0], g[1], g[2], this.glowDay);
      else this.g.push(0, 0, 0, 0);
    }
    return this;
  }

  /** Local-space triangle; `want` is a local outward hint. */
  tri(a, b, c, col, want = null) {
    return this.triW(
      this.toWorld(...a),
      this.toWorld(...b),
      this.toWorld(...c),
      col,
      want ? this.dirToWorld(...want) : null,
    );
  }
  quad(a, b, c, d, col, want = null) {
    return this.tri(a, b, c, col, want).tri(a, c, d, col, want);
  }

  /** A flat panel a-b-c-d in nu x nv pieces, so light and shade can vary across it. */
  sheet(a, b, c, d, col, want, nu = 1, nv = 1) {
    const at = (u, v) => [0, 1, 2].map((k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v);
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) this.quad(at(i / nu, j / nv), at((i + 1) / nu, j / nv), at((i + 1) / nu, (j + 1) / nv), at(i / nu, (j + 1) / nv), col, want);
    }
    return this;
  }

  /** Axis-aligned (local) box by centre and size; `faces` skips sides by letter (b = bottom). */
  box(x, y, z, w, h, d, col, skip = 'b') {
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - d / 2, z1 = z + d / 2;
    if (!skip.includes('t')) this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], col, [0, 1, 0]);
    if (!skip.includes('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, [0, -1, 0]);
    if (!skip.includes('f')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, [0, 0, 1]);
    if (!skip.includes('k')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], col, [0, 0, -1]);
    if (!skip.includes('r')) this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], col, [1, 0, 0]);
    if (!skip.includes('l')) this.quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], col, [-1, 0, 0]);
    return this;
  }
  /** Box from floor level: x, z centre, base y0, size. */
  block(x, y0, z, w, h, d, col, skip = 'b') {
    return this.box(x, y0 + h / 2, z, w, h, d, col, skip);
  }
  /** A box rotated about its own vertical axis (local yaw). */
  turnedBox(x, y, z, w, h, d, yaw, col, skip = 'b') {
    const { ox, oy, oz, yaw: base } = this;
    const at = this.toWorld(x, 0, z);
    this.frame(at[0], oy, at[2], base + yaw);
    this.box(0, y, 0, w, h, d, col, skip);
    this.frame(ox, oy, oz, base);
    return this;
  }

  /** Prism: a closed (z, y) profile extruded along local x from x0 to x1. */
  prism(profile, x0, x1, col, caps = true) {
    let area = 0;
    for (let i = 0; i < profile.length; i++) {
      const [za, ya] = profile[i], [zb, yb] = profile[(i + 1) % profile.length];
      area += za * yb - zb * ya;
    }
    const s = area > 0 ? 1 : -1;
    for (let i = 0; i < profile.length; i++) {
      const [za, ya] = profile[i], [zb, yb] = profile[(i + 1) % profile.length];
      this.quad([x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb], col, [0, -(zb - za) * s, (yb - ya) * s]);
    }
    if (caps) {
      // Profiles used here are convex or star-shaped from their first vertex.
      for (let i = 1; i < profile.length - 1; i++) {
        const A = profile[0], B = profile[i], C = profile[i + 1];
        this.tri([x1, A[1], A[0]], [x1, B[1], B[0]], [x1, C[1], C[0]], col, [1, 0, 0]);
        this.tri([x0, A[1], A[0]], [x0, B[1], B[0]], [x0, C[1], C[0]], col, [-1, 0, 0]);
      }
    }
    return this;
  }

  /** Cylinder (or cone) between local points a and b. */
  rod(a, b, ra, rb, col, seg = 8, caps = true) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) return this;
    const ax = [dx / len, dy / len, dz / len];
    const ref = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let u = [ax[1] * ref[2] - ax[2] * ref[1], ax[2] * ref[0] - ax[0] * ref[2], ax[0] * ref[1] - ax[1] * ref[0]];
    const ul = Math.hypot(...u);
    u = u.map((v) => v / ul);
    const v = [ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0]];
    const ring = (c, r, k) => {
      const t = (k / seg) * TAU, cs = Math.cos(t), sn = Math.sin(t);
      return [c[0] + r * (u[0] * cs + v[0] * sn), c[1] + r * (u[1] * cs + v[1] * sn), c[2] + r * (u[2] * cs + v[2] * sn)];
    };
    for (let k = 0; k < seg; k++) {
      const t = ((k + 0.5) / seg) * TAU;
      const out = [u[0] * Math.cos(t) + v[0] * Math.sin(t), u[1] * Math.cos(t) + v[1] * Math.sin(t), u[2] * Math.cos(t) + v[2] * Math.sin(t)];
      this.quad(ring(a, ra, k), ring(a, ra, k + 1), ring(b, rb, k + 1), ring(b, rb, k), col, out);
      if (caps) {
        if (rb > 0.001) this.tri(b, ring(b, rb, k), ring(b, rb, k + 1), col, ax);
        if (ra > 0.001) this.tri(a, ring(a, ra, k), ring(a, ra, k + 1), col, ax.map((x) => -x));
      }
    }
    return this;
  }

  /** Flat disc / annulus in the local horizontal plane at height y. */
  disc(x, y, z, r, col, seg = 16, inner = 0) {
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * TAU, b = ((k + 1) / seg) * TAU;
      const p = (t, rr) => [x + Math.cos(t) * rr, y, z + Math.sin(t) * rr];
      if (inner > 0) this.quad(p(a, inner), p(a, r), p(b, r), p(b, inner), col, [0, 1, 0]);
      else this.tri([x, y, z], p(a, r), p(b, r), col, [0, 1, 0]);
    }
    return this;
  }

  /** Vertical panel (both faces) between two local floor points, for fences, signs and doors. */
  panel(a, b, y0, y1, col, thick = 0) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l, nz = dx / l, h = thick / 2;
    const A = [a[0] + nx * h, a[1] + nz * h], B = [b[0] + nx * h, b[1] + nz * h];
    const C = [a[0] - nx * h, a[1] - nz * h], D = [b[0] - nx * h, b[1] - nz * h];
    this.quad([A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]], col, [nx, 0, nz]);
    this.quad([C[0], y0, C[1]], [D[0], y0, D[1]], [D[0], y1, D[1]], [C[0], y1, C[1]], col, [-nx, 0, -nz]);
    if (thick > 0) this.quad([A[0], y1, A[1]], [B[0], y1, B[1]], [D[0], y1, D[1]], [C[0], y1, C[1]], col, [0, 1, 0]);
    return this;
  }

  /** Ground light pool at a local point (x, z) on the floor plus `y`: radius in metres, linear colour, strength. */
  /** A lamp head at a local point: wet ground mirrors it and the night light pass throws its light (mat-lights.js). */
  lamp(x, y, z, colour, strength = 1) {
    this.lamps.push([...this.toWorld(x, y, z), ...colour, strength]);
    return this;
  }
  pool(x, z, radius, colour, strength = 1, y = 0, indoor = false) {
    const w = this.toWorld(x, y, z);
    this.pools.push({ at: [w[0], w[2]], y: w[1], radius, colour, strength, indoor });
    return this;
  }
  /**
   * Lettering request at a local point on a wall whose outward normal is `normal` (local). The view draws the text
   * into an atlas and puts a quad there. spec: {text, at, width, height, colour, shade?, font?, mixed?}.
   */
  sign({ normal = [0, 0, 1], ...spec }) {
    const at = this.toWorld(...spec.at);
    const n = this.dirToWorld(...normal);
    this.signs.push({ ...spec, at, normal: [n[0], n[2]] });
    return this;
  }

  /** Append another writer's triangles, pools and signs unchanged. */
  append(other) {
    for (const k of ['p', 'n', 'c', 's', 'b', 'g']) {
      const src = other[k], dst = this[k];
      for (let i = 0; i < src.length; i++) dst.push(src[i]);
    }
    this.pools.push(...other.pools);
    this.signs.push(...other.signs);
    return this;
  }

  /** Axis-aligned world bounds [minX, minY, minZ, maxX, maxY, maxZ]. */
  bounds() {
    const out = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < this.p.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        out[k] = Math.min(out[k], this.p[i + k]);
        out[k + 3] = Math.max(out[k + 3], this.p[i + k]);
      }
    }
    return out;
  }

  /** Typed arrays ready for a BufferGeometry. */
  /** Append everything another writer holds (triangles only: pools, lamps and signs stay with it). */
  append(other) {
    for (const k of ['p', 'n', 'c', 's', 'b', 'g']) for (const v of other[k]) this[k].push(v);
    return this;
  }

  arrays() {
    return {
      position: Float32Array.from(this.p),
      normal: Float32Array.from(this.n),
      color: Float32Array.from(this.c),
      aSurf: Float32Array.from(this.s),
      aMeta: Float32Array.from(this.b),
      aGlow: Float32Array.from(this.g),
    };
  }
}
