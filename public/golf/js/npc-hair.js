// Hair cards for the nearest people: layered alpha-tested strips with a procedurally drawn strand
// texture, laid over the existing hair shell (portrait-detail.js) so the shell reads as the dense
// under-layer and the cards give the silhouette, parting, flyaways and length.
//
// Geometry is in the portrait head frame: millimetres from the neck pivot, face toward -Z, scaled
// to metres on build. Normals point away from the skull, not across each card, so the hair shades
// as one soft volume from either side of a card (the material keeps back faces unflipped).
import * as THREE from 'three';

const TAU = Math.PI * 2;
const { sin, cos, abs, max, min, sqrt, exp, PI } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => min(b, max(a, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const bell = (x) => exp(-x * x);

/** Hair styles drawn with cards. The first four match appearance.js HAIRCUTS (the player's cuts). */
export const HAIR_STYLES = Object.freeze(['swept', 'crop', 'curls', 'bob', 'buzz', 'ponytail', 'balding', 'long']);
export const HAIR = Object.freeze({ SWEPT: 0, CROP: 1, CURLS: 2, BOB: 3, BUZZ: 4, PONYTAIL: 5, BALDING: 6, LONG: 7 });
/** The shell (appearance.js cut) under each style's cards; -1 for none (bare crown). */
export const STYLE_SHELL = Object.freeze([0, 1, 2, 3, 1, 1, -1, 3]);
/** How far each style's shell is drawn toward the skull (1 = as modelled), so the cards own the outline. */
export const SHELL_SCALE = Object.freeze([.955, .965, .94, .96, .935, .95, 1, .955]);

// Seeded stream for the generators (deterministic geometry and texture).
function stream(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- strand texture ----------

// A 2 x 2 atlas, each cell 128 px: straight fine strands, wavy, tight curls, short coarse
// (buzz, brows, beards). Roots at the top of each cell (v = 1), tips toward v = 0.
const CELL = 128, SIZE = 2 * CELL;
export const CELLS = Object.freeze({ STRAIGHT: 0, WAVY: 1, CURLY: 2, SHORT: 3 });
const CELL_ORIGIN = [[0, CELL], [CELL, CELL], [0, 0], [CELL, 0]];

function drawCell(data, cell, rnd) {
  const [ox, oy] = CELL_ORIGIN[cell];
  const short = cell === CELLS.SHORT, curly = cell === CELLS.CURLY, wavy = cell === CELLS.WAVY;
  const strands = short ? 270 : curly ? 150 : 230;
  // Strands gather into clumps, as real hair does.
  const clumps = Array.from({ length: short ? 14 : 9 }, () => 4 + rnd() * (CELL - 8));
  for (let s = 0; s < strands; s++) {
    const clump = clumps[(rnd() * clumps.length) | 0];
    // Most strands lie in clumps over an even bed, so a card is solid at its heart and only its
    // edges and tips break into hairs.
    const x0 = s % 3 ? clamp(clump + (rnd() - .5) * (short ? 22 : 30), 3, CELL - 4) : 8 + rnd() * (CELL - 16);
    const width = (short ? 1.1 : curly ? 1.5 : .85) + rnd() * (short ? 1 : .9);
    const root = short ? .45 + .55 * rnd() : .97 + .03 * rnd();
    const length = short ? .3 + .4 * rnd() : curly ? .62 + .36 * rnd() : .78 + .22 * rnd();
    const amp = curly ? 3 + 4 * rnd() : wavy ? 2 + 3.5 * rnd() : short ? 1.4 * rnd() : .8 * rnd();
    const freq = curly ? 5 + 5 * rnd() : wavy ? 1.2 + 1.2 * rnd() : .5 + rnd();
    const phase = rnd() * TAU, lean = (rnd() - .5) * (short ? 14 : 6);
    const shade = .66 + .34 * rnd();
    const top = Math.round(root * (CELL - 3)), bottom = Math.round((root - length) * (CELL - 3));
    for (let row = max(1, bottom); row <= top; row++) {
      const along = (top - row) / max(1, top - bottom); // 0 at the root, 1 at the tip
      const centre = x0 + amp * sin(freq * along * TAU + phase) + lean * along;
      const tip = 1 - smooth((along - .7) / .3);
      const w = width * (1 - .55 * along);
      for (let px = Math.floor(centre - w - 1); px <= Math.ceil(centre + w + 1); px++) {
        if (px < 1 || px >= CELL - 1) continue;
        const cover = clamp(w / 2 + .5 - abs(px + .5 - centre), 0, 1) * tip;
        if (cover <= 0) continue;
        const i = 4 * ((oy + row) * SIZE + ox + px);
        // Darker at the root, lighter along the shaft, a highlight a third of the way down.
        const value = shade * (.72 + .28 * smooth(along / .35)) * (1 + .18 * bell((along - .33) / .12));
        const a = data[i + 3] / 255;
        const out = 1 - (1 - a) * (1 - cover);
        const c = (data[i] / 255 * a * (1 - cover) + value * cover) / max(out, 1e-3);
        data[i] = data[i + 1] = data[i + 2] = Math.round(clamp(c, 0, 1) * 255);
        data[i + 3] = Math.round(out * 255);
      }
    }
  }
}

// Mip levels keep their coverage (alpha is boosted as it averages), so the cards stay hair at
// street distance instead of dissolving under the alpha test.
function mipChain(data) {
  const levels = [{ data, width: SIZE, height: SIZE }];
  let src = data, size = SIZE;
  while (size > 1) {
    const next = size >> 1, out = new Uint8Array(next * next * 4);
    for (let y = 0; y < next; y++) {
      for (let x = 0; x < next; x++) {
        let r = 0, a = 0;
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const i = 4 * ((2 * y + dy) * size + 2 * x + dx);
          r += src[i] * src[i + 3];
          a += src[i + 3];
        }
        const o = 4 * (y * next + x);
        const value = a > 0 ? r / a : 0;
        out[o] = out[o + 1] = out[o + 2] = Math.round(value);
        out[o + 3] = Math.round(min(255, a / 4 * 1.3));
      }
    }
    levels.push({ data: out, width: next, height: next });
    src = out;
    size = next;
  }
  return levels;
}

let strandCache = null;
/** The shared strand atlas (RGBA: brightness and coverage), built once. */
export function strandTexture() {
  if (strandCache) return strandCache;
  const data = new Uint8Array(SIZE * SIZE * 4);
  const rnd = stream(0x51a7d);
  for (let cell = 0; cell < 4; cell++) drawCell(data, cell, rnd);
  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  texture.mipmaps = mipChain(data);
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  strandCache = texture;
  return texture;
}

// ---------- card geometry ----------

/** Collects card strips: positions in millimetres, outward normals, atlas UVs and shade. */
export class Cards {
  positions = [];
  normals = [];
  uvs = [];
  colours = [];
  indices = [];

  /** A strip along `path` (points [x, y, z] mm) with outward normals `ups`, from root to tip. */
  strip(path, ups, width, cell, shade = 1, u0 = 0, u1 = 1) {
    const start = this.positions.length / 3;
    const [cx, cy] = CELL_ORIGIN[cell];
    const n = path.length;
    for (let k = 0; k < n; k++) {
      const p = path[k], up = ups[k];
      const next = path[min(n - 1, k + 1)], prev = path[max(0, k - 1)];
      let dx = next[0] - prev[0], dy = next[1] - prev[1], dz = next[2] - prev[2];
      // Across = up x along: the card lies flat on the hair beneath it.
      let ax = up[1] * dz - up[2] * dy, ay = up[2] * dx - up[0] * dz, az = up[0] * dy - up[1] * dx;
      const l = Math.hypot(ax, ay, az) || 1;
      const along = k / (n - 1);
      const w = width * (1 - .3 * along * along) / 2 / l;
      ax *= w; ay *= w; az *= w;
      const v = (cy + 1 + (CELL - 2) * (1 - along * .97)) / SIZE;
      const tone = shade * (.78 + .22 * along);
      for (const [s, u] of [[-1, u0], [1, u1]]) {
        this.positions.push(.001 * (p[0] + s * ax), .001 * (p[1] + s * ay), .001 * (p[2] + s * az));
        this.normals.push(...up);
        this.uvs.push((cx + 1 + (CELL - 2) * u) / SIZE, v);
        this.colours.push(tone, tone, tone);
      }
      if (k) {
        const a = start + 2 * (k - 1);
        this.indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    }
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    g.setIndex(this.indices);
    g.computeBoundingSphere();
    return g;
  }
}

// The skull under the hair (portrait-detail.js skull rows): widest at y 206, crown at 302.
const C = [0, 206, 2];
const R = [84, 97, 104];

/** Hairline height (mm) around the head; `a` is 0 at the forehead and +/-PI at the nape. */
export function hairline(a, receding = 0) {
  const f = cos(a);
  return 122 + 63 * smooth((f + .87) / .77) + 12 * bell((f + .029) / .236) - 16 * bell((f - .385) / .152)
    + 56 * smooth((f - .372) / .464) + receding * 26 * smooth((f - .2) / .6);
}

// Point on the scalp, `off` mm above it, at angle a and height y; and its outward normal.
function scalp(a, y, off) {
  const t = clamp((y - C[1]) / (y > C[1] ? R[1] : 150), -1, 1);
  const r = sqrt(max(.02, 1 - t * t));
  const nx = sin(a) * r, nz = -cos(a) * r, ny = t;
  const p = [C[0] + nx * R[0], y, C[2] + nz * R[2]];
  // Ellipsoid normal: gradient of the implicit surface.
  let ux = (p[0] - C[0]) / (R[0] * R[0]), uy = (y - C[1]) / ((y > C[1] ? R[1] : 150) ** 2), uz = (p[2] - C[2]) / (R[2] * R[2]);
  const l = Math.hypot(ux, uy, uz) || 1;
  ux /= l; uy /= l; uz /= l;
  return [[p[0] + ux * off, p[1] + uy * off, p[2] + uz * off], [ux, uy, uz]];
}

// Snap a point back onto the scalp shell at `off` mm, returning [point, normal].
function onScalp(p, off) {
  const dx = (p[0] - C[0]) / R[0], dz = (p[2] - C[2]) / R[2];
  const a = Math.atan2(dx, -dz);
  return scalp(a, min(p[1], C[1] + R[1] - 1), off);
}

const norm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

// Keep falling hair off the face, the neck and the shoulders.
function clearBody(p) {
  const [x, y, z] = p;
  // The face: a box in front of the eyes, nose and mouth, opened toward the cheeks.
  // The face, from the brow to below the chin, and forward of the ears: hair frames it, not covers it.
  if (z < -28 && y < 236 && y > 40 && abs(x) < 80) p[0] = (x < 0 ? -1 : 1) * 80;
  // Head and neck as stacked ellipses; shoulders and upper back below the pivot.
  const head = y > 120, rx = head ? 86 : y > -40 ? 62 : 150, rz = head ? 106 : y > -40 ? 60 : 122;
  const cz = head ? 2 : y > -40 ? 14 : 8;
  const ex = p[0] / rx, ez = (p[2] - cz) / rz, e = Math.hypot(ex, ez);
  if (e < 1.04) { p[0] *= 1.04 / max(e, .01); p[2] = cz + (p[2] - cz) * 1.04 / max(e, .01); }
  return p;
}

/**
 * Grow one card from a root on the scalp. Flow sets the direction it combs in; once it leaves the
 * scalp (below the hairline or past `fall` mm of length) gravity takes over for long hair.
 */
function grow(cards, rnd, { a, y, off, lift, length, segs, width, cell, shade, flow, fall = Infinity, droop = 0, pinned = false }) {
  const path = [], ups = [];
  let [p, n] = scalp(a, y, off);
  let free = false, travelled = 0;
  const step = length / segs;
  path.push(p); ups.push(n);
  for (let k = 1; k <= segs; k++) {
    const dir = flow(p, n, travelled);
    const t = norm3(dir);
    let q = [p[0] + t[0] * step, p[1] + t[1] * step, p[2] + t[2] * step];
    travelled += step;
    const height = q[1];
    const qa = Math.atan2((q[0] - C[0]) / R[0], -(q[2] - C[2]) / R[2]);
    if (!free && !pinned && (travelled > fall || height < hairline(qa) - 6)) free = true;
    if (free) {
      // Falling: mostly down, keeping a little of the comb direction and swinging out.
      const d = norm3([t[0] * .35 + n[0] * .12, -1 - droop, t[2] * .35 + n[2] * .12 + .12]);
      q = clearBody([p[0] + d[0] * step, p[1] + d[1] * step, p[2] + d[2] * step]);
      const out = norm3([q[0], 0, q[2] - 4]);
      n = norm3([out[0] * .85, .15, out[2] * .85]);
    } else {
      [q, n] = onScalp(q, off + lift * travelled / length);
    }
    path.push(q); ups.push(n);
    p = q;
  }
  cards.strip(path, ups, width, cell, shade);
}

// Combing directions. Each returns a direction at point p with outward normal n.
const away = (from) => (p, n) => {
  // Downhill from a whorl point, along the scalp.
  const d = [p[0] - from[0], p[1] - from[1], p[2] - from[2]];
  const k = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
  return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]];
};

function tangent(p, n, d) {
  const k = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
  return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]];
}

const CROWN = [6, 300, 38];

/** Card geometry for one style (HAIR_STYLES index), deterministic. */
export function hairCardGeometry(style) {
  const cards = new Cards();
  const rnd = stream(0x9a1 + style * 7919);
  const roots = (count, rows, fn) => {
    // Stratified roots: rows of heights between the hairline and the crown, spaced around.
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + (rnd() - .5) * TAU / count * 1.6 - PI;
      const s = (i % rows + rnd()) / rows;
      fn(a, s, i);
    }
  };
  const crownwise = away(CROWN);
  if (style === HAIR.CROP || style === HAIR.BUZZ) {
    const buzz = style === HAIR.BUZZ;
    for (const layer of [0, 1]) {
      roots(buzz ? 70 : 92, 5, (a, s) => {
        const line = hairline(a);
        const y = mix(line + 4, 300, s * s * .96);
        grow(cards, rnd, { a, y, off: (buzz ? 3 : mix(3.5, 8, smooth((y - 190) / 60))) + layer * (buzz ? 2 : 4), lift: buzz ? 1 : 3, length: (buzz ? 13 : mix(14, 30, smooth((y - 190) / 70))) + rnd() * (buzz ? 6 : 10),
          segs: 2, width: buzz ? 30 : 32, cell: buzz || layer ? CELLS.SHORT : CELLS.STRAIGHT,
          shade: .86 + .2 * rnd() - .1 * (1 - layer), flow: (p, n) => {
            const d = crownwise(p, n);
            // The front lies forward to the brow; the rest combs down and back.
            return cos(a) > .55 ? tangent(p, n, [d[0] * .4, -.3, -1]) : d;
          } });
      });
    }
  } else if (style === HAIR.SWEPT) {
    // A side part on the left; the front sweeps across and back, the sides comb down.
    const partX = -26;
    for (const layer of [0, 1]) {
      roots(layer ? 78 : 96, 5, (a, s) => {
        const line = hairline(a);
        const y = mix(line + 3, 300, s * .95);
        const [p] = scalp(a, y, 0);
        const left = p[0] < partX && p[2] < 40;
        // Long over the brow, scissor-cut short around the ears and tapered into the nape.
        const top = smooth((y - 205) / 55), front = smooth((cos(a) - .1) / .6);
        const length = mix(15, 34, top) + 34 * front * top + rnd() * mix(7, 18, top);
        grow(cards, rnd, { a, y, off: mix(3.5, 8, top) + layer * mix(3, 6, top), lift: mix(1.5, 6, top) + 3 * layer * top, length, segs: 3,
          width: mix(27, 36, top), cell: top < .35 ? CELLS.SHORT : rnd() < .7 ? CELLS.STRAIGHT : CELLS.WAVY, shade: .85 + .22 * rnd() - .08 * (1 - layer),
          fall: 90, flow: (q, n) => {
            if (left) return tangent(q, n, [-1, -.45, .25]);
            if (q[2] < -30 && q[1] > 228) return tangent(q, n, [1, -.12, .55]); // over the brow, toward the right
            return crownwise(q, n);
          } });
      });
    }
  } else if (style === HAIR.CURLS) {
    for (const layer of [0, 1, 2]) {
      roots(70, 5, (a, s) => {
        const y = mix(hairline(a) + 2, 302, s * .97);
        grow(cards, rnd, { a, y, off: 10 + layer * 8, lift: 10, length: 34 + rnd() * 22, segs: 2, width: 40,
          cell: CELLS.CURLY, shade: .82 + .25 * rnd(), flow: (p, n) => {
            const d = crownwise(p, n);
            return [d[0] + n[0] * 1.4 + (rnd() - .5), d[1] + n[1] * 1.4, d[2] + n[2] * 1.4 + (rnd() - .5)];
          } });
      });
    }
  } else if (style === HAIR.BOB || style === HAIR.LONG) {
    const long = style === HAIR.LONG;
    const part = [0, 300, -40];
    for (const layer of [0, 1]) {
      roots(long ? 84 : 74, 4, (a, s) => {
        const y = mix(hairline(a) + 3, 298, s * .9);
        grow(cards, rnd, { a, y, off: 10 + layer * 7, lift: 5, length: (long ? 235 : 142) + rnd() * (long ? 38 : 20),
          segs: long ? 6 : 5, width: 40, cell: rnd() < .55 ? CELLS.STRAIGHT : CELLS.WAVY,
          shade: .84 + .22 * rnd() - .08 * (1 - layer), fall: 70, droop: .1,
          flow: (p, n) => {
            // From a centre part, down over the crown and behind the face.
            const d = away(part)(p, n);
            return p[2] < -20 ? tangent(p, n, [d[0] * 1.6, d[1], d[2] + 40]) : d;
          } });
      });
    }
  } else if (style === HAIR.PONYTAIL) {
    const tie = [0, 206, 104];
    roots(104, 5, (a, s) => {
      const y = mix(hairline(a) + 3, 300, s * .95);
      grow(cards, rnd, { a, y, off: 5, lift: 3, pinned: true, length: 120, segs: 4, width: 38, cell: CELLS.STRAIGHT,
        shade: .86 + .2 * rnd(), flow: (p, n) => {
          const d = [tie[0] - p[0], tie[1] - p[1], tie[2] - p[2]];
          if (Math.hypot(d[0], d[1], d[2]) < 14) return [0, -.4, 1];
          return tangent(p, n, d);
        } });
    });
    // The tail: a bundle hanging from the tie, swinging a little away from the neck.
    for (let i = 0; i < 18; i++) {
      const b = (i / 18) * TAU, path = [], ups = [];
      const len = 185 + rnd() * 45;
      for (let k = 0; k <= 5; k++) {
        const t = k / 5;
        const spread = 9 + 14 * sin(PI * min(1, t * 1.4));
        const p = [tie[0] + spread * cos(b), tie[1] + 8 - len * t * .95 + spread * sin(b) * .4, tie[2] + 14 + 18 * t + spread * sin(b) * .5];
        path.push(clearBody(p));
        ups.push(norm3([cos(b), .2, .6 + sin(b) * .4]));
      }
      cards.strip(path, ups, 34, CELLS.WAVY, .8 + .25 * rnd());
    }
  } else if (style === HAIR.BALDING) {
    // A continuous horseshoe with tapered temples. There is no base shell
    // on this cut, so every strip should overlap its neighbours at the root.
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i < 34; i++) {
        const t = (i + .4 * (row % 2) + .25 * rnd()) / 34;
        const a = 1.19 + t * (TAU - 2.38);
        const line = hairline(a) + 10, rear = smooth((.38 - cos(a)) / 1.25);
        const top = mix(216, 252, rear);
        const y = mix(line, top, (row + .28 * rnd()) / 4.3);
        grow(cards, rnd, { a, y, off: 2.5 + 2 * rnd(), lift: 1.4, length: 20 + rear * 12 + rnd() * 6,
          segs: 2, width: 27 + rear * 6, cell: CELLS.SHORT, shade: .75 + .26 * rnd(),
          flow: (p,n) => tangent(p,n,[0,-1,.7]) });
      }
    }
  }
  return cards.build();
}
