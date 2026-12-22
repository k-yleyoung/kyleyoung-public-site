// Procedural species trees: leaders, limbs, branches and twigs, leaf sprays gathered on
// separate sub-crowns with sky between them, and three levels of detail built from the
// same skeleton:
//   near  limbs, branches, twigs and alpha-tested sprays of many small leaves
//   mid   leaders, a dark core and a few larger clump cards on the same sub-crowns
//   far   side and top impostors painted from the same clusters (veg-tree-impostors.js)
// Crowns live in a unit box (x, z in -1..1 at the widest, y -1..1). The instance
// matrix stretches that box to the surveyed crown, so a fitted ellipse is exact.
import * as THREE from 'three';
import { SPECIES, LEAF_CELLS } from './veg-species.js';

export function vegRandom(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const TAU = Math.PI * 2;
const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- leaf atlas
// 1024 x 1024, 4 x 4 cells of 256. Rows 0-1 are single sprays (one per LEAF_CELLS
// entry), rows 2-3 the same foliage as a dense clump for the mid-distance cards.
// RGBA: R coverage, G leaf id (0 on twigs), B shading (veins, curl, edges), A twig. G and B run on past the leaves.
export const ATLAS_SIZE = 1024;
const CELL = 256;

export function atlasCell(type, clump = false) {
  const index = typeof type === 'number' ? type : Math.max(0, LEAF_CELLS.indexOf(type));
  const c = index + (clump ? 8 : 0);
  return [(c % 4) / 4, Math.floor(c / 4) / 4];
}

// Leaf blades are drawn once into small stamps (along 0..1, across -1..1) and then
// rotated and scaled into the atlas. Each stamp stores coverage and relief.
const STAMP = 48;
const SHAPES = {
  // Palmate maple: five pointed lobes with deep sinuses.
  lobed: (s, t) => {
    const x = s - .46, y = t * .95, r = Math.hypot(x, y), a = Math.atan2(y, x);
    const lobes = .33 + .17 * Math.pow(Math.abs(Math.cos(2.5 * (a + Math.PI))), 1.1) + .03 * Math.cos(11 * a);
    return s < .1 ? Math.abs(t) < .06 ? 1 : 0 : r < lobes ? 1 : 0;
  },
  oak: (s, t) => {
    const body = Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.04)), .7);
    const lobes = .5 + .5 * Math.abs(Math.sin((s - .08) * Math.PI * 3.6));
    return Math.abs(t) < body * lobes * .95 ? 1 : 0;
  },
  leaflet: (s, t) => Math.abs(t) < Math.pow(Math.sin(Math.PI * s), .75) ? 1 : 0,
  small: (s, t) => {
    const body = Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.02)), .62) * (t > 0 ? 1 : .86);
    return Math.abs(t) < body * (.92 + .08 * Math.sin(s * 64)) ? 1 : 0;
  },
  broad: (s, t) => {
    const x = s - .4, y = t, r = Math.hypot(x, y), a = Math.atan2(y, x);
    const lobes = .42 + .1 * Math.cos(3 * a) + .025 * Math.sin(a * 22);
    return s < .07 ? Math.abs(t) < .05 ? 1 : 0 : r < lobes ? 1 : 0;
  },
  needle: (s, t) => Math.abs(t) < (s < .9 ? 1 : (1 - s) * 10) ? 1 : 0,
  scale: (s, t) => Math.abs(t) < Math.pow(Math.sin(Math.PI * s), .5) ? 1 : 0,
};

const stamps = new Map();
function stamp(shape) {
  if (stamps.has(shape)) return stamps.get(shape);
  const cov = new Float32Array(STAMP * STAMP), relief = new Float32Array(STAMP * STAMP);
  const fn = SHAPES[shape];
  const veined = shape !== 'needle' && shape !== 'scale';
  for (let j = 0; j < STAMP; j++) {
    for (let i = 0; i < STAMP; i++) {
      // 3 x 3 supersampling for smooth margins.
      let c = 0;
      for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) c += fn((i + (sx + .5) / 3) / STAMP, ((j + (sy + .5) / 3) / STAMP) * 2 - 1);
      const s = (i + .5) / STAMP, t = ((j + .5) / STAMP) * 2 - 1;
      cov[j * STAMP + i] = c / 9;
      const midrib = veined ? Math.max(0, 1 - Math.abs(t) * 14) * .14 : 0;
      const veins = veined ? .06 * Math.max(0, Math.cos((s * 8 - Math.abs(t) * 2.6) * Math.PI)) * Math.abs(t) : 0;
      // Each blade curls, so one half catches more light, and darkens at the margin.
      relief[j * STAMP + i] = midrib + veins + .1 * t + .08 * (s - .5);
    }
  }
  // Darken the rim: distance to the margin by erosion.
  const rimmed = relief.slice();
  for (let j = 1; j < STAMP - 1; j++) for (let i = 1; i < STAMP - 1; i++) {
    const k = j * STAMP + i;
    const m = Math.min(cov[k - 1], cov[k + 1], cov[k - STAMP], cov[k + STAMP]);
    if (cov[k] > .5 && m < .5) rimmed[k] -= .16;
  }
  const result = { cov, relief: rimmed };
  stamps.set(shape, result);
  return result;
}

function painter(data) {
  // Overwrite with the nearer (later) leaf once it is mostly opaque.
  function put(i, c, id, shade, twig) {
    if (c >= 150 || c > data[i]) {
      data[i] = c >= 150 ? c : Math.max(c, data[i]);
      data[i + 1] = twig ? 0 : Math.max(1, Math.round(id * 254));
      data[i + 2] = Math.max(0, Math.min(255, Math.round(shade * 255)));
      data[i + 3] = twig ? 255 : 0;
    }
  }
  function line(ax, ay, bx, by, width, shade, clip, taper = .45) {
    const minX = Math.floor(Math.min(ax, bx) - width - 1), maxX = Math.ceil(Math.max(ax, bx) + width + 1);
    const minY = Math.floor(Math.min(ay, by) - width - 1), maxY = Math.ceil(Math.max(ay, by) + width + 1);
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1;
    for (let y = Math.max(clip[1], minY); y < Math.min(clip[3], maxY); y++) {
      for (let x = Math.max(clip[0], minX); x < Math.min(clip[2], maxX); x++) {
        const t = Math.max(0, Math.min(1, ((x + .5 - ax) * dx + (y + .5 - ay) * dy) / len2));
        const d = Math.hypot(x + .5 - ax - dx * t, y + .5 - ay - dy * t);
        const w = width * (1 - taper * t);
        const c = Math.min(1, w + .5 - d);
        if (c <= 0) continue;
        put((y * ATLAS_SIZE + x) * 4, Math.round(c * 255), 0, shade * (.8 + .4 * Math.max(0, 1 - d / Math.max(w, .5))), true);
      }
    }
  }
  function blade(cx, cy, angle, length, width, shape, id, light, clip) {
    const { cov, relief } = stamp(shape);
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const reach = Math.max(length, width) + 1;
    const x0 = Math.max(clip[0], Math.floor(cx - reach)), x1 = Math.min(clip[2], Math.ceil(cx + reach));
    const y0 = Math.max(clip[1], Math.floor(cy - reach)), y1 = Math.min(clip[3], Math.ceil(cy + reach));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const a = x + .5 - cx, b = y + .5 - cy;
        const along = (a * cos + b * sin) / length;
        const across = (-a * sin + b * cos) / width;
        if (along < 0 || along >= 1 || across <= -1 || across >= 1) continue;
        const k = Math.floor((across * .5 + .5) * STAMP) * STAMP + Math.floor(along * STAMP);
        const c = cov[k];
        if (c <= .02) continue;
        put((y * ATLAS_SIZE + x) * 4, Math.round(c * 255), id, light + relief[k], false);
      }
    }
  }
  return { line, blade };
}

// One spray in its own frame: x across (-.5..5), y from the twig base (0) to the tip (1).
// `map` turns frame points into atlas pixels and `map.angle` frame angles into atlas angles.
// `grow` enlarges the leaves alone: the clump cells stand for the same leaves seen smaller.
function paintSpray(paint, type, random, map, px, clip, grow = 1) {
  // Atlas y grows downward, so "up" in the spray frame is -pi/2 there.
  const up = -Math.PI / 2 + map.angle;
  const leaf = (x, y, angle, length, width, shape, id, light) => {
    const [cx, cy] = map(x, y);
    paint.blade(cx, cy, angle, length * px, width * px, shape, id, light, clip);
  };
  const twig = (x0, y0, x1, y1, w, shade = .27) => {
    const [ax, ay] = map(x0, y0), [bx, by] = map(x1, y1);
    paint.line(ax, ay, bx, by, Math.max(.4, w * px), shade, clip);
  };
  const angleOf = (x0, y0, x1, y1) => { const [ax, ay] = map(x0, y0), [bx, by] = map(x1, y1); return Math.atan2(by - ay, bx - ax); };

  if (type === 'spruce' || type === 'cedar') {
    // Flat, densely clothed sprays: spruce bottle brushes, cedar scale-leaf fans.
    twig(0, 0, 0, .94, 2);
    const shoots = type === 'spruce' ? 9 : 7;
    const lines = [[0, .05, 0, .94]];
    for (let k = 0; k < shoots; k++) {
      const y = .12 + .74 * k / shoots, side = k % 2 ? 1 : -1;
      const reach = (.4 - .24 * (k / shoots) ** 1.3) * (.9 + .2 * random());
      const ex = side * reach, ey = y + reach * (type === 'spruce' ? .55 : .75);
      twig(0, y, ex, ey, 1.1);
      lines.push([0, y, ex, ey]);
      if (type === 'cedar') {
        // Second-order fan.
        for (const f of [.35, .6, .82]) {
          const sx = ex * f, sy = y + (ey - y) * f, tx = sx + side * .07, ty = sy + .13;
          twig(sx, sy, tx, ty, .7);
          lines.push([sx, sy, tx, ty]);
        }
      }
    }
    for (const [x0, y0, x1, y1] of lines) {
      const len = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.ceil(len * (type === 'spruce' ? 60 : 85));
      const dir = angleOf(x0, y0, x1, y1);
      for (let j = 0; j <= steps; j++) {
        const t = j / steps, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
        if (type === 'spruce') {
          for (const s of [-1, 1]) leaf(x, y, dir + s * (.75 + .5 * random()), 10 + 4 * random(), 1.5, 'needle', random(), .45 + .35 * random());
          if (j % 2) leaf(x, y, dir + (random() - .5) * .6, 7 + 3 * random(), 1.6, 'needle', random(), .6 + .3 * random());
        } else {
          for (const s of [-1, 1]) leaf(x, y, dir + s * (.35 + .3 * random()), 9 + 4 * random(), 4.2 * (1 - .35 * t), 'scale', random(), .48 + .32 * random());
        }
      }
    }
    return;
  }
  if (type === 'pine') {
    twig(0, 0, 0, .55, 2.6);
    const tips = [[0, .55], [-.26, .5], [.27, .46], [-.14, .78], [.16, .8]];
    for (const [x, y] of tips.slice(1)) twig(0, Math.min(y - .2, .4), x, y, 1.6);
    for (const [x, y] of tips) {
      const dir = angleOf(0, .1, x, y + .1);
      for (let j = 0; j < 46; j++) leaf(x, y, dir + (random() - .5) * 2.4, 34 + 18 * random(), 1.2, 'needle', random(), .45 + .35 * random());
    }
    return;
  }

  // A branchlet about 1.3 m long: a main twig, side shoots alternating along it and small
  // leaves on both sides of every shoot, 8-14 cm at that size, with the sky between shoots.
  const spec = {
    lobed: { shoots: 12, leaves: 11, size: [18, 17], shape: 'lobed' },
    oak: { shoots: 12, leaves: 10, size: [24, 9.6], shape: 'oak' },
    small: { shoots: 13, leaves: 14, size: [16, 6], shape: 'small' },
    broad: { shoots: 10, leaves: 8, size: [22, 21], shape: 'broad' },
    pinnate: { shoots: 9, leaves: 4, size: [14, 4], shape: 'leaflet' },
  }[type];
  const [length, width] = spec.size.map(v => v * grow);
  const bend = .05 * (random() - .5);
  const stem = (t) => [bend * Math.sin(t * Math.PI) + .05 * t, .9 * t];
  const mid = stem(.5), tip = stem(1);
  twig(0, 0, mid[0], mid[1], 2.1);
  twig(mid[0], mid[1], tip[0], tip[1], 1.4);
  const shoots = [];
  for (let k = 0; k < spec.shoots; k++) {
    const t = (k + .35 + .4 * random()) / spec.shoots, side = k % 2 ? 1 : -1;
    // Longest below the middle, so the spray is a broad oval with an uneven edge.
    const reach = (.17 + .27 * Math.sin(Math.PI * Math.min(1, .16 + t * .86))) * (.72 + .5 * random());
    const rise = .55 + .55 * random();
    const [x, y] = stem(t);
    shoots.push([x, y, x + side * reach * Math.cos(rise), Math.min(.93, y + reach * Math.sin(rise)), .14 + .72 * random()]);
  }
  shoots.push([mid[0], mid[1], tip[0], Math.min(.95, tip[1] + .03), .62]);
  for (const [x0, y0, x1, y1] of shoots) twig(x0, y0, x1, y1, .95);
  for (const [x0, y0, x1, y1, light] of shoots) {
    const along = angleOf(x0, y0, x1, y1), id = random();
    if (type === 'pinnate') {
      // Compound leaves: a rachis with paired leaflets (ash, walnut, the locust's fine fronds).
      for (let j = 0; j < spec.leaves; j++) {
        const f = .3 + .7 * (j + random() * .5) / (spec.leaves - .5), s = j % 2 ? 1 : -1;
        const [ax, ay] = map(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f);
        const dir = along + (j === spec.leaves - 1 ? (random() - .5) * .4 : s * (.6 + .5 * random()));
        const reach = (44 + 14 * random()) * px * Math.min(grow, 1.2), bx = ax + Math.cos(dir) * reach, by = ay + Math.sin(dir) * reach;
        paint.line(ax, ay, bx, by, .5 * px + .15, .3, clip, .3);
        const lit = light + .24 * (random() - .3), leafId = random();
        for (let q = 0; q < 6; q++) {
          const g = .16 + .84 * q / 6;
          for (const r of [-1, 1]) paint.blade(ax + (bx - ax) * g, ay + (by - ay) * g, dir + r * (.95 + .3 * random()),
            length * px * (.85 + .3 * random()), width * px, 'leaflet', leafId, lit + .1 * (random() - .5), clip);
        }
        paint.blade(bx, by, dir, length * px, width * px, 'leaflet', leafId, lit, clip);
      }
      continue;
    }
    const n = Math.max(3, Math.round(spec.leaves * (.4 + 1.9 * Math.hypot(x1 - x0, y1 - y0))));
    for (let j = 0; j <= n; j++) {
      const f = .18 + .82 * j / n, s = j % 2 ? 1 : -1;
      const x = x0 + (x1 - x0) * f + .03 * (random() - .5), y = y0 + (y1 - y0) * f + .03 * (random() - .5);
      // Leaves stand off the shoot at every angle, some hanging back, and catch the light unevenly.
      const angle = along + (j === n ? (random() - .5) * .5 : s * (.55 + 1.1 * random()));
      const scale = .72 + .5 * random();
      leaf(x, y, angle, length * scale, width * scale * (.75 + .3 * random()), spec.shape, j % 3 ? random() : id, light + .34 * (random() - .4));
    }
  }
}

let atlasCache = null;
/** Deterministic leaf atlas (Uint8Array RGBA, ATLAS_SIZE square). Painted once per page. */
export function leafAtlasData() {
  if (atlasCache) return atlasCache;
  const data = new Uint8Array(ATLAS_SIZE * ATLAS_SIZE * 4);
  const paint = painter(data);
  LEAF_CELLS.forEach((type, index) => {
    for (const clump of [false, true]) {
      const [u, v] = atlasCell(index, clump);
      const x0 = u * ATLAS_SIZE, y0 = v * ATLAS_SIZE;
      // Keep a margin so mipmaps of one cell do not bleed into the next.
      const clip = [x0 + 5, y0 + 5, x0 + CELL - 5, y0 + CELL - 5];
      const random = vegRandom(7919 * (index + 1) + (clump ? 101 : 0));
      // [x offset, y offset, scale, rotation] of each spray in the cell, base at the bottom.
      // Clumps: a bough of small sprays standing off one stem, sky between them at the rim and closed at the middle.
      const sprays = clump
        ? [[0, .1, .4, -1.22], [0, .16, .42, 1.12], [0, .27, .45, -.7], [0, .37, .45, .62], [0, .5, .46, -.14], [0, .24, .34, .1]]
        : [[0, 0, 1, 0]];
      for (const [ox, oy, s, rot] of sprays) {
        const cos = Math.cos(rot), sin = Math.sin(rot);
        const span = CELL - 22;
        const map = (x, y) => {
          const lx = x * cos + y * sin, ly = -x * sin + y * cos;
          return [x0 + CELL / 2 + (ox + lx * s) * span, y0 + CELL - 11 - (oy + ly * s) * span];
        };
        map.angle = rot;
        paintSpray(paint, type, random, map, s * (clump ? 1.08 : 1), clip, clump ? 1.2 : 1);
      }
    }
  });
  spreadLeaves(data);
  atlasCache = data;
  return data;
}

/**
 * Carry every leaf's id and light (G, B) outward over the empty texels of its cell. Coverage stays as painted; only
 * the values that filtering mixes in along a leaf's edge change, so an edge keeps its leaf's own colour.
 */
function spreadLeaves(data) {
  const n = ATLAS_SIZE, queue = new Int32Array(n * n), seen = new Uint8Array(n * n);
  let tail = 0;
  for (let i = 0; i < n * n; i++) if (data[i * 4] > 5) { seen[i] = 1; queue[tail++] = i; }
  for (let head = 0; head < tail; head++) {
    const i = queue[head], x = i % n, y = (i - x) / n;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const u = x + dx, v = y + dy;
      if (u < 0 || v < 0 || Math.floor(u / CELL) !== Math.floor(x / CELL) || Math.floor(v / CELL) !== Math.floor(y / CELL) || seen[v * n + u]) continue;
      const j = v * n + u;
      seen[j] = 1;
      data[j * 4 + 1] = data[i * 4 + 1];
      data[j * 4 + 2] = data[i * 4 + 2];
      queue[tail++] = j;
    }
  }
}

function atlasTexture(data, name) {
  const texture = new THREE.DataTexture(data, ATLAS_SIZE, ATLAS_SIZE);
  texture.name = name;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** The atlas the tree shader reads (ids, shading and twigs). */
let detailTexture = null;
export function makeLeafDetailTexture() {
  detailTexture ??= atlasTexture(leafAtlasData(), 'tree leaf atlas');
  return detailTexture;
}

// Ridged bark, baked once. Periodic noise lets the pattern meet at the
// trunk's UV seam. Each species mixes a different amount of the elongated
// furrows (R), finer broken scales (G) and patches of lichen (B). The
// transverse slope in A catches light on one edge of each furrow.
let barkTexture;
export function makeBarkTexture() {
  if (barkTexture) return barkTexture;
  const size = 256, mask = size - 1;
  const data = new Uint8Array(size * size * 4);
  const random = vegRandom(41829);
  const grid = Float32Array.from({ length: size * size }, random);
  const field = (x, y, nx, ny) => {
    const u = x * nx, v = y * ny, i = Math.floor(u), j = Math.floor(v);
    const a = i & (nx - 1), b = (i + 1) & (nx - 1);
    const c = (j & (ny - 1)) * size, d = ((j + 1) & (ny - 1)) * size;
    const tx = smooth(u - i, 0, 1), ty = smooth(v - j, 0, 1);
    return (grid[a+c] * (1-tx) + grid[b+c] * tx) * (1-ty)
      + (grid[a+d] * (1-tx) + grid[b+d] * tx) * ty;
  };
  for (let j = 0; j < size; j++) {
    const row = j * size;
    for (let i = 0; i < size; i++) {
      const u = i / size, v = j / size, k = (row + i) * 4;
      const coarse = field(u, v, 8, 8), fine = field(u, v, 128, 64);
      const x = u + .022 * coarse + .008 * field(u, v, 32, 16) + .004 * fine;
      const grain = field(x, v, 128, 32);
      const furrow = Math.abs(field(x, v, 64, 8) - .52 + .24 * (grain - .5));
      const scale = field(x, v + .025 * coarse, 64, 64);
      data[k] = Math.round(255 * smooth(furrow, .008, .144) * (.62 + .26 * grain + .12 * fine));
      data[k+1] = Math.round(255 * (.49 * grain + .32 * scale + .19 * fine));
      data[k+2] = Math.round(255 * (.6 * coarse + .28 * scale + .12 * fine));
    }
    for (let i = 0; i < size; i++) {
      const slope = data[(row + ((i+1) & mask)) * 4] - data[(row + ((i-1) & mask)) * 4];
      data[(row + i) * 4 + 3] = 128 + Math.round(slope * .49);
    }
  }
  barkTexture = new THREE.DataTexture(data, size, size);
  barkTexture.name = 'tree bark relief';
  barkTexture.wrapS = barkTexture.wrapT = THREE.RepeatWrapping;
  barkTexture.magFilter = THREE.LinearFilter;
  barkTexture.minFilter = THREE.LinearMipmapLinearFilter;
  barkTexture.generateMipmaps = true;
  barkTexture.needsUpdate = true;
  return barkTexture;
}

/**
 * Coverage for the WebGPU sun pass, which alpha-tests R (broad leaves) or B
 * (needles) at the same UVs. In leaf-off seasons only twigs and the leaves an
 * oak keeps through winter remain.
 */
export function shadowLeafData(leaf = 1, out = null) {
  const src = leafAtlasData();
  const data = out ?? new Uint8Array(src.length);
  const keep = Math.round(255 * Math.min(1, Math.max(0, leaf)) * 1.02);
  for (let i = 0; i < src.length; i += 4) {
    const pixel = i >> 2, px = pixel % ATLAS_SIZE, py = (pixel - px) / ATLAS_SIZE;
    const type = ((px / CELL) | 0) + 4 * ((py / CELL) | 0);
    const needleCell = (type % 8) >= 5;
    const visible = src[i + 3] > 127 || needleCell || src[i + 1] <= keep;
    const c = visible ? src[i] : 0;
    data[i] = c; data[i + 1] = src[i + 2]; data[i + 2] = c; data[i + 3] = src[i + 2];
  }
  return data;
}

// ---------------------------------------------------------------- crown envelopes

/** Horizontal crown radius (0..1) at height y (-1..1) for each envelope. */
export function envelopeRadius(envelope, y) {
  const round = Math.sqrt(Math.max(0, 1 - y * y));
  switch (envelope) {
    // Silver maples and elms branch like a vase, but their leaves close into a broad,
    // rounded crown that hangs low at the sides: not a wine glass or a flat umbrella.
    case 'vase': return round * (.84 + .16 * smooth(y, -1, .3));
    case 'umbrella': return Math.sqrt(Math.max(0, 1 - Math.max(0, y - .1) ** 2 / .81)) * (.66 + .34 * smooth(y, -1, .1));
    case 'spreading': return Math.sqrt(Math.max(0, 1 - ((y + .2) / (y > -.2 ? 1.2 : .8)) ** 2));
    case 'pyramid': return Math.min(1, (1.05 - y) * .62) * Math.sqrt(Math.max(0, 1 - ((y + .15) / 1.15) ** 2)) + .04;
    // Sugar maple: a full egg, broadest just below the middle.
    case 'egg': return Math.sqrt(Math.max(0, 1 - ((y + .12) / (y > -.12 ? 1.12 : .88)) ** 2));
    // Sweetgum: broadest low down, drawn up to a blunt point.
    case 'teardrop': return Math.pow(Math.max(0, 1 - ((y + .4) / (y > -.4 ? 1.42 : .62)) ** 2), y > -.4 ? .8 : .5);
    // The columnar street pears: a narrow flame.
    case 'flame': return Math.pow(Math.max(0, 1 - ((y + .25) / (y > -.25 ? 1.27 : .77)) ** 2), y > -.25 ? .95 : .5);
    case 'cone': return Math.max(.02, (1 - y) * .5);
    case 'column': return Math.max(.03, Math.pow((1 - y) * .5, .62)) * Math.sqrt(Math.max(0, 1 - ((y + .1) / 1.1) ** 8));
    case 'round': return round * (y > .25 ? 1 - (y - .25) * .35 : 1);
    default: return round;
  }
}

// ---------------------------------------------------------------- crown hull
// The shaded foliage deep inside a crown (aFoliage 3), behind the leaf cards: across the
// street a crown has a dark heart, while the shader thins it out to nothing for a viewer
// under the tree, who sees limbs, twigs and sky.
//   spheres  the middle of each sub-crown (HULL_INSET of its radius) plus a core in
//            the middle of the crown (broadleaves and pines)
//   bands    stacked frustums about the leader: spruce tiers, the cedar column
export const HULL_INSET = .64;
const CONIFER_INSET = .74;
// Crowns are wider than tall in crown units' terms of shading: squash y a little when
// taking the direction from the crown centre.
const CROWN_SQUASH = new THREE.Vector3(1, 1.25, 1);

/** Distance from the hull centre to its surface along a unit direction (0 if it misses). */
export function hullRadius(hull, dir) {
  const o = hull.centre;
  let best = 0;
  for (const s of hull.spheres) {
    const cx = s.c.x - o.x, cy = s.c.y - o.y, cz = s.c.z - o.z;
    const b = dir.x * cx + dir.y * cy + dir.z * cz;
    const disc = b * b - (cx * cx + cy * cy + cz * cz - s.r * s.r);
    if (disc < 0) continue;
    const t = b + Math.sqrt(disc);
    if (t > best) best = t;
  }
  return best;
}

function bandRadius(band, y) {
  const lo = Math.min(band.y0, band.y1), hi = Math.max(band.y0, band.y1);
  if (y < lo || y > hi) return -1;
  return band.r0 + (band.r1 - band.r0) * (y - band.y0) / (band.y1 - band.y0 || 1);
}

/**
 * The hull surface nearest the viewer at (x, y) on the view plane: looking along -z from
 * the front ('z', y is height) or down from above ('y', y is z). { depth, normal } or null.
 * Used to paint the impostors and to hide the sprays behind the hull.
 */
export function hullHit(hull, x, y, axis) {
  let best = null;
  if (hull.type === 'spheres') {
    let depth = -Infinity, hit = null;
    for (const s of hull.spheres) {
      const da = x - s.c.x, db = y - (axis === 'z' ? s.c.y : s.c.z);
      const disc = s.r * s.r - da * da - db * db;
      if (disc <= 0) continue;
      const front = (axis === 'z' ? s.c.z : s.c.y) + Math.sqrt(disc);
      if (front > depth) { depth = front; hit = s; }
    }
    if (!hit) return null;
    const da = x - hit.c.x, db = y - (axis === 'z' ? hit.c.y : hit.c.z);
    const n = axis === 'z' ? new THREE.Vector3(da, db, depth - hit.c.z) : new THREE.Vector3(da, depth - hit.c.y, db);
    return { depth, normal: n.divideScalar(hit.r) };
  }
  for (const band of hull.bands) {
    if (band.under) continue;
    if (axis === 'z') {
      const r = bandRadius(band, y);
      if (r <= Math.abs(x)) continue;
      const z = Math.sqrt(r * r - x * x);
      if (best && z <= best.depth) continue;
      const slope = -(band.r1 - band.r0) / (band.y1 - band.y0 || 1);
      best = { depth: z, normal: new THREE.Vector3(x / r, slope, z / r).normalize() };
    } else {
      // From above: the highest height on this band whose radius still covers (x, z=y).
      const d = Math.hypot(x, y);
      const r0 = band.r0, r1 = band.r1;
      if (Math.max(r0, r1) <= d) continue;
      const top = r1 > d ? band.y1 : band.y0 + (band.y1 - band.y0) * (d - r0) / (r1 - r0);
      if (best && top <= best.depth) continue;
      const slope = -(r1 - r0) / (band.y1 - band.y0 || 1);
      best = { depth: top, normal: new THREE.Vector3(x / Math.max(d, 1e-3), slope, y / Math.max(d, 1e-3)).normalize() };
      if (r1 > d) best.normal.set(0, 1, 0);
    }
  }
  return best;
}

// ---------------------------------------------------------------- skeleton
// A branch is a polyline with radii; flex weights rise toward its tip.
function bezier(a, c, b, t) {
  const s = 1 - t;
  return new THREE.Vector3(
    s * s * a.x + 2 * s * t * c.x + t * t * b.x,
    s * s * a.y + 2 * s * t * c.y + t * t * b.y,
    s * s * a.z + 2 * s * t * c.z + t * t * b.z);
}

function curve(a, c, b, segments, r0, r1, flex0, flex1, phase, order) {
  const pts = [], radii = [], flex = [];
  for (let k = 0; k <= segments; k++) {
    const t = k / segments;
    pts.push(bezier(a, c, b, t));
    radii.push(r0 + (r1 - r0) * t);
    flex.push(flex0 + (flex1 - flex0) * t ** 1.4);
  }
  return { pts, radii, flex, phase, order };
}

// Spruce: overlapping tiers of drooping branches, each a shallow skirt whose rim the
// sprays fray; red cedar: a dense, slightly lumpy column. No bare whorls show through.
function coniferSkeleton(species, random, total) {
  const branches = [], clusters = [];
  const env = (y) => envelopeRadius(species.envelope, y);
  const cone = species.envelope === 'cone';
  const base = new THREE.Vector3(0, -1.06, 0);
  const top = new THREE.Vector3((random() - .5) * .04, 1, (random() - .5) * .04);
  branches.push(curve(base, base.clone().lerp(top, .5).add(new THREE.Vector3(.02, 0, -.01)), top, 6, .05, .004, 0, .6, random(), 0));
  const bands = [];
  if (cone) {
    const tiers = 8, step = 1.9 / tiers;
    for (let k = 0; k < tiers; k++) {
      const last = k === tiers - 1;
      const yb = -.97 + k * step + (k ? (random() - .5) * .05 : 0);
      const yt = last ? .99 : Math.min(.99, yb + step * 1.75);
      const rb = env(yb) * (.84 + .14 * random());
      const rt = last ? .015 : env(yt) * .32;
      bands.push({ y0: yb, r0: rb, y1: yt, r1: rt, tier: k, phase: random() * TAU });
      bands.push({ y0: yb, r0: rb, y1: yb + step * .4, r1: rb * .4, under: true, tier: k, phase: bands.at(-1).phase });
      // A few drooping limbs under the lowest tiers.
      if (k < 3) {
        for (let j = 0; j < 3; j++) {
          const az = j * TAU / 3 + k * 1.1 + random();
          const dir = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
          const a = new THREE.Vector3(0, yb + step * .5, 0);
          const b = a.clone().addScaledVector(dir, rb * .8).add(new THREE.Vector3(0, -step * .45, 0));
          branches.push(curve(a, a.clone().lerp(b, .5).add(new THREE.Vector3(0, .02, 0)), b, 2, .012, .004, .05, 1, random(), 2));
        }
      }
    }
  } else {
    const rings = 7;
    let prev = null;
    for (let k = 0; k <= rings; k++) {
      const y = -.8 + 1.79 * k / rings;
      const r = k === rings ? .02 : env(y) * (.7 + .16 * random()) * (k ? 1 : .86);
      if (prev) bands.push({ y0: prev[0], r0: prev[1], y1: y, r1: r, phase: random() * TAU, lump: .16 });
      prev = [y, r];
    }
    // The skirt tapers into the trunk instead of ending in a flat cut.
    bands.unshift({ y0: -.8, r0: bands[0].r0, y1: -.98, r1: .1, phase: bands[0].phase, lump: .16 });
  }
  // The bands are the shaded inside; the sprays stand well proud of them.
  const main = bands.filter(b => !b.under);
  const add = (p, up, size, out, light, roll) => clusters.push({ p, up, flex: .3 + .6 * Math.min(1, Math.hypot(p.x, p.z) * 1.3), phase: random(), size, out, lobe: null, light, roll, rank: random() });
  const weightOf = b => (b.r0 + b.r1 + (cone ? .45 : .05)) * Math.abs(b.y1 - b.y0);
  const sum = main.reduce((s, b) => s + weightOf(b), 0);
  for (const b of main) {
    const n = Math.max(5, Math.round(total * weightOf(b) / sum));
    if (cone) {
      // Whorls of boughs, flat and drooping, turned up at the tip, with twigs hanging under them.
      const boughs = Math.max(5, Math.round(n / 3));
      for (let j = 0; j < boughs; j++) {
        const az = (j + random() * .6) * TAU / boughs + b.y0 * 7;
        const out = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
        const reach = b.r0 * (1 + .2 * random()), y = b.y0 + (b.y1 - b.y0) * (.04 + .4 * random());
        const drop = .16 + .5 * species.droop * (1 - .5 * (y + 1) / 2);
        const size = Math.min(.56, Math.max(species.card * .5, reach * .6));
        for (const [f, lift] of [[.5, -drop], [.16, -drop * .6]]) {
          const p = out.clone().multiplyScalar(reach * f).setY(y + b.r0 * .12 * (1 - f) - drop * .5 * reach * f);
          const up = out.clone().setY(lift).addScaledVector(new THREE.Vector3(-out.z, 0, out.x), (random() - .5) * .3).normalize();
          add(p, up, size * (.9 + .25 * random()), out.clone().setY(.55).normalize(), .34 + .5 * f + .16 * (y + 1) / 2, (random() - .5) * .5);
        }
        const hang = out.clone().multiplyScalar(reach * (.5 + .3 * random())).setY(y - drop * .4 * reach);
        add(hang, out.clone().multiplyScalar(.75).setY(-.6).normalize(), size * .7, out.clone().setY(.1).normalize(), .42, 1.1 + .9 * random());
      }
      continue;
    }
    for (let j = 0; j < n; j++) {
      // Cedar sprays cover the whole column, pointing up and out in ragged tufts.
      const az = (j + random() * .8) * TAU / n + b.y0 * 7, t = random();
      const y = b.y0 + (b.y1 - b.y0) * t, r = Math.max(.03, b.r0 + (b.r1 - b.r0) * t);
      const out = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
      const reach = r * (.82 + .34 * random());
      const up = out.clone().multiplyScalar(.35 + .5 * random()).setY(.85).normalize();
      add(out.clone().multiplyScalar(reach).setY(y - .06), up, species.card * (.72 + .3 * random()), out.clone().setY(.25).normalize(),
        .3 + .55 * Math.max(0, reach / r - .82) / .34 + .15 * (y + 1) / 2, random() * Math.PI);
    }
  }
  add(new THREE.Vector3(0, .8, 0), new THREE.Vector3(0, 1, 0), species.card * .8, new THREE.Vector3(0, 1, 0), 1, 0);
  add(new THREE.Vector3(0, .8, 0), new THREE.Vector3(0, 1, 0), species.card * .8, new THREE.Vector3(0, 1, 0), 1, Math.PI / 2);
  clusters.sort((p, q) => p.rank - q.rank);
  // Fuller where the boughs are short, so the middle of the tree stays closed.
  const inner = r => Math.max(r * CONIFER_INSET, Math.min(r * 1.04, .4));
  const hull = { type: 'bands', bands: bands.map(b => ({ ...b, r0: inner(b.r0), r1: inner(b.r1) })), centre: new THREE.Vector3(0, 0, 0) };
  return { branches, clusters, lobes: [], hull };
}

/** Skeleton, sub-crowns, crown hull and leaf clusters for one species template. Deterministic per (species, variant). */
export function treeSkeleton(species, variant = 0, density = 1) {
  const random = vegRandom(1103 + 7841 * (SPECIES.indexOf(species) + 1) + 977 * variant);
  const branches = [], clusters = [], lobes = [];
  const env = (y) => envelopeRadius(species.envelope, y);
  const base = new THREE.Vector3(0, -1.06, 0);
  const conical = species.envelope === 'cone' || species.envelope === 'column';
  const total = Math.round(species.clusters * density * (conical ? 3 : 4.6));
  if (conical) return coniferSkeleton(species, random, total);

  const excurrent = species.leaders === 1;
  const irregular = species.irregular ?? .22;
  // No crown is a turned solid: its outline swells and falls back around the tree and up it.
  const sway = [random() * TAU, random() * TAU, random() * TAU];
  const uneven = (y, az) => 1 - irregular * (.5 + .28 * Math.sin(2 * az + 2.3 * y + sway[0]) + .22 * Math.sin(3 * az - 3.1 * y + sway[1]));
  const leaders = [];
  for (let i = 0; i < species.leaders; i++) {
    const az = i * TAU / species.leaders + (random() - .5) * .9 + variant * 1.3;
    const tilt = excurrent ? .03 : species.spread * (.65 + .7 * random());
    const dir = new THREE.Vector3(Math.sin(tilt) * Math.cos(az), Math.cos(tilt), Math.sin(tilt) * Math.sin(az));
    const yEnd = excurrent ? .86 : .1 + .55 * random() + (species.envelope === 'vase' || species.envelope === 'umbrella' ? .2 : 0);
    const length = (yEnd - base.y) / Math.max(.3, dir.y);
    const end = base.clone().addScaledVector(dir, length);
    end.x = THREE.MathUtils.clamp(end.x, -.6, .6); end.z = THREE.MathUtils.clamp(end.z, -.6, .6);
    // Leaders bow outward, then turn up toward the light.
    const mid = base.clone().lerp(end, .5).addScaledVector(dir, .05);
    mid.x = mid.x * 1.18 + (random() - .5) * .1; mid.z = mid.z * 1.18 + (random() - .5) * .1;
    const r0 = (excurrent ? .05 : .068 / Math.sqrt(species.leaders));
    const leader = curve(base, mid, end, 4, r0, r0 * .26, 0, .35, random(), 0);
    branches.push(leader);
    leaders.push({ leader, az });
  }
  const golden = 2.39996;
  // Keep each sub-crown inside the envelope: the crown top is a rounded dome made of
  // lobes, never a row of lobes sliced flat by the crown box.
  const inside = (q) => q.y <= 1.02 && q.y >= -1.05 && Math.hypot(q.x, q.z) <= envelopeRadius(species.envelope, THREE.MathUtils.clamp(q.y, -1, 1)) * 1.04 + .02;
  const place = (centre, radius) => {
    const r = radius * .85;
    for (let k = 0; k < 24; k++) {
      const top = centre.clone().add(new THREE.Vector3(0, r, 0));
      const side = centre.clone().add(new THREE.Vector3(centre.x, 0, centre.z).normalize().multiplyScalar(r));
      const upper = centre.clone().add(new THREE.Vector3(centre.x, .9 * Math.hypot(centre.x, centre.z) + .3, centre.z).normalize().multiplyScalar(r));
      if (inside(top) && inside(Number.isFinite(side.x) ? side : top) && inside(upper)) break;
      centre.x *= .95; centre.z *= .95; centre.y -= .025;
    }
    centre.y = Math.max(centre.y, -1 + radius * (.85 + .5 * random()));
    return centre;
  };
  // Every sub-crown hangs on a real branch: from its limb, bending up to the light, to the
  // middle of its leaves.
  const bough = (from, r0, flex, centre, radius, phase) => {
    const to = centre.clone().lerp(from, .12);
    const ctrl = from.clone().lerp(to, .5);
    ctrl.y += .05 - .1 * species.droop + .06 * random();
    ctrl.x += (random() - .5) * .16; ctrl.z += (random() - .5) * .16;
    branches.push(curve(from, ctrl, to, 2, Math.min(r0, .018), .005, flex, .85, phase, 2));
  };
  const size0 = species.lobe ?? .3;
  let limbIndex = 0;
  for (const { leader, az } of leaders) {
    for (let k = 0; k < species.limbs; k++) {
      // Limbs leave the leaders from low in the crown, so it is leafy down to its base.
      const t = excurrent ? .1 + .82 * k / species.limbs : .16 + .8 * (k + random() * .6) / species.limbs;
      const seg = Math.min(.999, t) * (leader.pts.length - 1), i0 = Math.floor(seg), f = seg - i0;
      const a = leader.pts[i0].clone().lerp(leader.pts[i0 + 1], f);
      const ra = leader.radii[i0] * (1 - f) + leader.radii[i0 + 1] * f;
      const limbAz = excurrent ? az + (limbIndex++) * golden + (random() - .5) * .4
        : az + ((limbIndex++) * golden % TAU - Math.PI) * .75 + (random() - .5) * .5;
      const low = smooth(-a.y, -.2, .7);
      let yT = a.y + (excurrent ? (.3 - .55 * species.droop * low) : .1 + .42 * random() - .2 * species.droop * low);
      yT = THREE.MathUtils.clamp(yT, -.82, .8);
      const reach = env(yT) * uneven(yT, limbAz) * (.84 + .14 * random());
      const tip = new THREE.Vector3(Math.cos(limbAz) * reach, yT, Math.sin(limbAz) * reach);
      // Arching limbs rise, then their tips bend down (elm, pin oak).
      const ctrl = a.clone().lerp(tip, .5);
      ctrl.y += .18 * (1 - species.droop) + .12 * species.droop;
      // Limbs bow sideways as well as up, so no two read as straight poles from below.
      ctrl.x += -Math.sin(limbAz) * (random() - .5) * .4 * reach;
      ctrl.z += Math.cos(limbAz) * (random() - .5) * .4 * reach;
      tip.y = Math.max(-.93, tip.y - .16 * species.droop * (.4 + low));
      const radius = size0 * (.92 + .4 * random());
      const centre = tip.clone(); centre.x *= .84; centre.z *= .84;
      place(centre, radius);
      const limb = curve(a, ctrl, centre, 4, ra * .6, .006, .15, .85, random(), 1);
      branches.push(limb);
      lobes.push({ centre, radius, phase: limb.phase, weight: radius * radius });
      // Side shoots carry their own, smaller sub-crowns.
      const shoots = [];
      if (random() < .9) shoots.push([.45 + .2 * random(), .6 + .35 * random()]);
      if (random() < .65) shoots.push([.62 + .16 * random(), -.65 - .35 * random()]);
      for (const [along, turn] of shoots) {
        const p = bezier(a, ctrl, centre, along);
        const sideAz = limbAz + turn;
        const yS = THREE.MathUtils.clamp(p.y + (.04 + .34 * random()) * (1 - .8 * species.droop * low), -.86, .82);
        const rS = env(yS) * uneven(yS, sideAz) * (.6 + .24 * random());
        const r = size0 * (.7 + .4 * random());
        const c = place(new THREE.Vector3(Math.cos(sideAz) * rS, yS, Math.sin(sideAz) * rS), r);
        if (lobes.some(l => l.centre.distanceTo(c) < .55 * l.radius)) continue;
        bough(p, ra * .3, limb.flex[Math.round(along * 4)], c, r, limb.phase);
        lobes.push({ centre: c, radius: r, phase: limb.phase, weight: r * r });
      }
    }
  }
  // Each leader ends in a sub-crown of its own; a single straight one at the very top.
  for (const { leader } of leaders) {
    const r = size0 * (excurrent ? .72 : .9), top = leader.pts.at(-1);
    const centre = excurrent ? new THREE.Vector3(top.x, .98 - r, top.z) : place(top.clone(), r);
    if (!excurrent) top.lerp(centre, .9);
    if (lobes.some(l => l.centre.distanceTo(centre) < .5 * l.radius)) continue;
    lobes.push({ centre, radius: r, phase: leader.phase, weight: r * r });
  }
  // Then the widest holes in the outline get a sub-crown each, down to the crown base, on a
  // branch from the nearest wood; the smaller ones stay open to the sky.
  const wood = branches.flatMap(b => b.pts.slice(1).map((p, k) => ({ p, r: b.radii[k + 1], flex: b.flex[k + 1], phase: b.phase })));
  const fills = Math.round((species.fills ?? 30) * Math.sqrt(density));
  for (let k = 0; k < fills; k++) {
    const y = -.74 + 1.52 * (k + .5) / fills;
    const az = k * golden + variant * 2.1 + (random() - .5) * .7;
    const reach = env(y) * uneven(y, az) * (.5 + .36 * random());
    const point = new THREE.Vector3(Math.cos(az) * reach, y, Math.sin(az) * reach);
    if (lobes.some(l => l.centre.distanceTo(point) < l.radius * (1 + .55 * species.gaps))) continue;
    const radius = size0 * (.68 + .42 * random());
    const centre = place(point, radius);
    let from = wood[0], best = Infinity;
    for (const w of wood) { const d = w.p.distanceTo(centre) + Math.max(0, w.p.y - centre.y) * 1.5; if (d < best) { best = d; from = w; } }
    bough(from.p, from.r * .8, from.flex, centre, radius, from.phase);
    lobes.push({ centre, radius, phase: from.phase, weight: radius * radius, fill: true });
  }
  const weightSum = lobes.reduce((s, l) => s + l.weight, 0);
  const centre = new THREE.Vector3(0, lobes.reduce((s, l) => s + l.centre.y * l.weight, 0) / weightSum, 0);
  const hull = { type: 'spheres', centre, spheres: lobes.map(l => ({ c: l.centre, r: l.radius * HULL_INSET })) };
  // A shaded core in the middle of the crown stands for the foliage behind the foliage: from
  // across the street the far side does not show through; close up the shader opens it.
  const core = Math.max(.52, Math.min(.58 * env(centre.y), .85 * (1 - centre.y), .85 * (1 + centre.y)));
  hull.spheres.push({ c: new THREE.Vector3(0, centre.y * .4, 0), r: core, core: true });

  // Sprays grow from the twigs of each sub-crown, outward and to the light. They are dealt
  // out one sub-crown at a time, so any first part of the list covers the whole crown evenly.
  const jitter = () => new THREE.Vector3(random() - .5, random() - .5, random() - .5).multiplyScalar(2);
  lobes.forEach((lobe, l) => {
    const n = Math.max(3, Math.round(total * lobe.weight / weightSum));
    const outer = lobe.centre.clone().sub(centre).multiply(CROWN_SQUASH);
    if (outer.lengthSq() > 1e-4) outer.normalize(); else outer.set(0, 1, 0);
    for (let j = 0; j < n; j++) {
      const u = 1 - 2 * (j + .5) / n, az = j * golden + l * 1.7, s = Math.sqrt(1 - u * u);
      const d = new THREE.Vector3(s * Math.cos(az), u, s * Math.sin(az)).addScaledVector(jitter(), .25).addScaledVector(outer, .5).normalize();
      const p = lobe.centre.clone().addScaledVector(d, lobe.radius * (.22 + .55 * Math.sqrt(random())));
      p.y -= lobe.radius * .16 * Math.max(0, d.y);
      const wide = Math.hypot(p.x, p.z) / Math.max(.2, envelopeRadius(species.envelope, THREE.MathUtils.clamp(p.y, -.9, .9)));
      if (wide > 1) { p.x /= wide; p.z /= wide; }
      p.y = THREE.MathUtils.clamp(p.y, -.95, .93);
      const up = d.clone().addScaledVector(jitter(), .32);
      up.y += .22 - .5 * species.droop * smooth(-p.y, -.4, .8);
      up.normalize();
      const out = d.clone().multiplyScalar(.45).addScaledVector(outer, .75).normalize();
      clusters.push({ p, up, flex: .85, phase: lobe.phase, size: species.card * (.82 + .4 * random()), out, lobe, rank: (j + random()) / n, roll: random() * Math.PI });
    }
  });
  clusters.sort((p, q) => p.rank - q.rank);
  lightClusters(clusters);
  return { branches, clusters, lobes, hull };
}

// How much of the sky each spray sees through the leaves above and around it (cl.light, 0
// deep inside .. 1 open): leaf area gathered on a coarse grid, then a short walk outward
// along five directions. The shader turns it into shade and into the share of sunlit leaves.
const GRID = 12;
function lightClusters(clusters) {
  const leaf = new Float32Array(GRID ** 3);
  const at = (v) => Math.floor((v + 1.2) / 2.4 * GRID);
  const cell = (x, y, z) => {
    const i = at(x), j = at(y), k = at(z);
    return i < 0 || j < 0 || k < 0 || i >= GRID || j >= GRID || k >= GRID ? -1 : (j * GRID + k) * GRID + i;
  };
  const mid = clusters.map(cl => cl.p.clone().addScaledVector(cl.up, .35 * cl.size));
  clusters.forEach((cl, i) => { const c = cell(mid[i].x, mid[i].y, mid[i].z); if (c >= 0) leaf[c] += cl.size * cl.size; });
  const step = 2.4 / GRID;
  const ways = [[0, 1, 0, .24]];
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ways.push([.64 * x, .77, .64 * z, .115], [.95 * x, .3, .95 * z, .075]);
  clusters.forEach((cl, i) => {
    let light = 0;
    for (const [dx, dy, dz, w] of ways) {
      let depth = 0;
      for (let q = 1; q < GRID; q++) {
        const c = cell(mid[i].x + dx * step * q, mid[i].y + dy * step * q, mid[i].z + dz * step * q);
        if (c < 0) break;
        depth += leaf[c];
      }
      light += w * Math.exp(-depth * .4 / (step * step));
    }
    cl.light = light;
  });
}

// ---------------------------------------------------------------- geometry

const CARD_MIN = new THREE.Vector3(-1.05, -1, -1.05), CARD_MAX = new THREE.Vector3(1.05, 1, 1.05);

class Builder {
  constructor() {
    this.pos = []; this.nrm = []; this.uv = []; this.kind = []; this.shade = []; this.wind = []; this.seed = []; this.index = [];
  }
  vertex(p, n, u, v, kind, shade, wind, seed) {
    this.pos.push(p.x, p.y, p.z); this.nrm.push(n.x, n.y, n.z); this.uv.push(u, v);
    this.kind.push(kind); this.shade.push(shade); this.wind.push(...wind); this.seed.push(seed);
    return this.pos.length / 3 - 1;
  }
  tube(branch, sides, kind = -1) {
    const { pts, radii, flex, phase } = branch;
    const first = this.pos.length / 3;
    const tangent = new THREE.Vector3(), side = new THREE.Vector3(), other = new THREE.Vector3(), n = new THREE.Vector3();
    for (let k = 0; k < pts.length; k++) {
      tangent.subVectors(pts[Math.min(k + 1, pts.length - 1)], pts[Math.max(k - 1, 0)]).normalize();
      side.set(0, 1, 0).cross(tangent);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize();
      other.crossVectors(tangent, side).normalize();
      for (let j = 0; j <= sides; j++) {
        const a = j / sides * TAU;
        n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a));
        const p = pts[k].clone().addScaledVector(n, radii[k]);
        const height = (p.y + 1) / 2;
        this.vertex(p, n, j / sides, k / (pts.length - 1), kind, .55 + .45 * height, [height, flex[k], phase, 0], phase);
      }
    }
    const ring = sides + 1;
    for (let k = 0; k < pts.length - 1; k++) {
      for (let j = 0; j < sides; j++) {
        const a = first + k * ring + j, b = a + ring;
        // Rings turn the other way from the trunk's; this winding keeps the faces front-facing.
        this.index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  // A twig: one tapering triangle.
  twig(a, b, radius, flex, phase) {
    const along = b.clone().sub(a).normalize();
    const side = new THREE.Vector3(along.z, .35, -along.x).cross(along).normalize();
    const n = side.clone().cross(along).normalize();
    if (n.y < 0) n.negate();
    const at = (p, u, v, f) => this.vertex(p, n, u, v, -1, .6, [(p.y + 1) / 2, f, phase, 0], phase);
    const first = at(a.clone().addScaledVector(side, radius), 0, 0, flex);
    at(a.clone().addScaledVector(side, -radius), .3, 0, flex);
    at(b, .15, 1, .9);
    this.index.push(first, first + 1, first + 2);
  }
  // One spray card, growing along `up` from its base and turned by `roll` about it.
  spray(c, up, size, cell, outward, light, flex, phase, seed, needle = false, roll = 0) {
    const helper = Math.abs(up.y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const right = new THREE.Vector3().crossVectors(up, helper).normalize().applyAxisAngle(up, roll);
    const normal = new THREE.Vector3().crossVectors(right, up).normalize();
    if (normal.dot(outward) < 0) normal.negate();
    const lit = new THREE.Vector3();
    const [u0, v0] = cell, inset = .004, mirror = seed * 7 % 1 < .5;
    const first = this.pos.length / 3;
    const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => {
      const p = c.clone().addScaledVector(right, (x - .5) * size).addScaledVector(up, (y - .08) * size);
      // Folded along the diagonal, so it is never flat and never seen exactly edge-on.
      return x === y ? p : p.addScaledVector(normal, -size * .2);
    });
    // One that stands over the top of the crown moves down whole; cut to the height it would shear the crown off flat.
    const over = needle ? 0 : Math.max(0, ...corners.map(p => p.y - CARD_MAX.y));
    for (const [k, [x, y]] of [[0, 0], [1, 0], [1, 1], [0, 1]].entries()) {
      const p = corners[k];
      p.y -= over * (1 + .3 * (seed * 5 % 1));
      p.clamp(CARD_MIN, CARD_MAX);
      lit.copy(normal).multiplyScalar(.3).addScaledVector(outward, .85).addScaledVector(right, (x - .5) * .4).normalize();
      const u = u0 + (inset + (mirror ? 1 - x : x) * (.25 - 2 * inset)), v = v0 + (inset + (1 - y) * (.25 - 2 * inset));
      this.vertex(p, lit, u, v, needle ? 2 : 1, light, [(p.y + 1) / 2, flex, phase, .15 + .85 * y], seed);
    }
    this.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  // The crown hull (aFoliage 3). Its UVs alternate across the dense middle of the clump
  // cell, so every facet shows leaves, mirrored without a seam, and the sun pass can
  // alpha-test it at the same coordinates as the cards.
  hull(hull, segments, cell, phase = 0) {
    const [u0, v0] = cell;
    const uv = (i, j) => [u0 + .25 * (i % 2 ? .72 : .28), v0 + .25 * (j % 2 ? .72 : .28)];
    const first = this.pos.length / 3;
    const tri = (a, b, c) => {
      // Wind every face outward, so gl_FrontFacing means the outside of the crown.
      const p = (k) => new THREE.Vector3().fromArray(this.pos, k * 3);
      const pa = p(a), n = p(b).sub(pa).cross(p(c).sub(pa));
      if (n.lengthSq() < 1e-12) return;
      const out = pa.clone().add(p(b)).add(p(c)).divideScalar(3).sub(hull.centre);
      if (hull.type === 'bands') out.y = this.nrm[a * 3 + 1];
      if (n.dot(out) < 0) this.index.push(a, c, b); else this.index.push(a, b, c);
    };
    const vertex = (p, n, i, j, shade) => {
      const height = (p.y + 1) / 2;
      const [u, v] = uv(i, j);
      return this.vertex(p, n, u, v, 3, shade, [height, .55 * height, phase, 0], ((i * 7 + j * 13) * .618) % 1);
    };
    if (hull.type === 'spheres') {
      // One mass per sub-crown: a squat octahedron with spherical normals, well inside its
      // leaves. `segments` caps how many are drawn: the core and the largest first, passing
      // over one mostly inside a mass already taken.
      const ranked = hull.spheres.map((sphere, k) => ({ sphere, k, rank: sphere.r * (1 + .3 * sphere.c.length()) }))
        .sort((p, q) => q.rank - p.rank);
      const masses = [], skipped = [];
      for (const m of ranked) {
        if (masses.length >= segments) break;
        const inside = masses.some(o => o.sphere.c.distanceTo(m.sphere.c) + .5 * m.sphere.r < o.sphere.r);
        (inside ? skipped : masses).push(m);
      }
      masses.push(...skipped.slice(0, segments - masses.length));
      const axes = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
      const faces = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [0, 4, 3], [4, 1, 3], [1, 5, 3], [5, 0, 3]];
      // Each face has its own three corners, at fixed places in the clump cell's dense
      // middle: the shader reads them back as the distance to the face's edges and frays
      // the edges that turn away from the view.
      const corners = [[.28, .28], [.72, .28], [.28, .72]];
      for (const { sphere, k } of masses) {
        const turn = (k * 2.39996) % TAU, cos = Math.cos(turn), sin = Math.sin(turn);
        // Each mass is tipped and its corners pulled in or out a little, so the masses do
        // not repeat one diamond outline across the crown.
        const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(k * 1.7), 0, Math.sin(k * 1.7)), .45 * Math.sin(k * 4.1));
        const tips = axes.map(([x, y, z], t) => {
          const n = new THREE.Vector3(x * cos - z * sin, y, x * sin + z * cos).applyQuaternion(tilt);
          // The core is regular and its tips stand further out: its faces are what must fill the middle.
          const reach = sphere.core ? 1.46 : 1.3 * (.82 + .36 * ((Math.sin(k * 12.9898 + t * 78.233) * 43758.5453) % 1 + 1) % 1);
          // Tips at 1.3 r put the faces about at the sphere: the mass is as large as its lobe.
          // The lower tip is shallower, so a crown's underside is a gently domed ceiling
          // of masses rather than a row of hanging diamonds.
          const p = sphere.c.clone().addScaledVector(n, sphere.r * reach).setY(sphere.c.y + n.y * sphere.r * reach * (sphere.core ? 1 : n.y < 0 ? .66 : .86));
          p.x = THREE.MathUtils.clamp(p.x, -1, 1); p.z = THREE.MathUtils.clamp(p.z, -1, 1);
          p.y = THREE.MathUtils.clamp(p.y, -.98, .99);
          // The shader lights the masses mostly by the whole crown's roundness, so they meet
          // without creases; shade follows where a corner is in the crown, not its mass.
          const out = p.clone().sub(hull.centre).multiply(CROWN_SQUASH);
          const smooth = out.lengthSq() > 1e-6 ? out.normalize().multiplyScalar(.75).addScaledVector(n, .25).normalize() : n;
          const depth = Math.min(1, p.clone().sub(hull.centre).length() / .9);
          const height = (p.y + 1) / 2;
          return { p, n, height, shade: (.46 + .3 * depth + .16 * Math.max(0, smooth.y) - .1 * Math.max(0, -smooth.y)) * (.85 + .2 * height) };
        });
        for (let [a, b, c] of faces) {
          const n = tips[b].p.clone().sub(tips[a].p).cross(tips[c].p.clone().sub(tips[a].p));
          if (n.dot(tips[a].p.clone().sub(sphere.c)) < 0) [b, c] = [c, b];
          const ids = [a, b, c].map((t, j) => this.vertex(tips[t].p, tips[t].n, u0 + .25 * corners[j][0], v0 + .25 * corners[j][1], 3,
            tips[t].shade, [tips[t].height, .5 * tips[t].height, phase + k * .13, 0], (k * .618) % 1));
          this.index.push(...ids);
        }
      }
      return this.pos.length / 3 - first;
    }
    // Bands: frustums about the leader, slightly lumpy around.
    for (const band of hull.bands) {
      const rows = [];
      for (const [y, r] of [[band.y0, band.r0], [band.y1, band.r1]]) {
        const row = [];
        for (let i = 0; i <= segments; i++) {
          const a = i / segments * TAU;
          // Cedar columns are lumpier than spruce skirts: dense foliage in rounded tufts.
          const amp = band.lump ?? .09;
          const lump = 1 + amp * Math.sin(3 * a + band.phase) + .55 * amp * Math.sin(5 * a + 2 * band.phase);
          const rr = r * lump;
          const p = new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
          const n = band.under ? new THREE.Vector3(Math.cos(a) * .35, -1, Math.sin(a) * .35)
            : new THREE.Vector3(Math.cos(a), -(band.r1 - band.r0) / (band.y1 - band.y0 || 1), Math.sin(a));
          n.normalize();
          const height = (y + 1) / 2;
          row.push(vertex(p, n, i, rows.length, band.under ? .42 : (y === band.y0 ? .62 : .5) + .3 * height));
        }
        rows.push(row);
      }
      for (let i = 0; i < segments; i++) {
        const a = rows[0][i], b = rows[0][i + 1], c = rows[1][i + 1], d = rows[1][i];
        tri(a, b, c); tri(a, c, d);
      }
    }
    return this.pos.length / 3 - first;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aFoliage', new THREE.Float32BufferAttribute(this.kind, 1));
    g.setAttribute('aShade', new THREE.Float32BufferAttribute(this.shade, 1));
    g.setAttribute('aWind', new THREE.Float32BufferAttribute(this.wind, 4));
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(this.seed, 1));
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.index, 1) : new THREE.Uint16BufferAttribute(this.index, 1));
    return g;
  }
}

// Scale the template so its leaves fill the unit circle in plan, the surveyed crown radius,
// and it stays within y -1..1. Fitting broadleaf crowns to a box instead let them reach 1.4
// radii on their diagonals; only the tips of the outermost sprays (the last 2 % of leaf
// corners, mostly the cut-out ends of their cards) now pass the radius. Conifers, already
// round in plan and capped below their surveyed radius, keep the box fit. `fit` reuses
// another level of detail's scale.
function normalize(geometry, fit = null, round = true) {
  const pos = geometry.attributes.position, nrm = geometry.attributes.normal, kind = geometry.attributes.aFoliage;
  const reach = [];
  for (let i = 0; i < pos.count; i++) if (kind.getX(i) > .5) reach.push(Math.hypot(pos.getX(i), pos.getZ(i)));
  reach.sort((a, b) => a - b);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const widest = reach.length ? reach[Math.floor(reach.length * .98)] : Math.max(-min.x, max.x, -min.z, max.z);
  const [sx, sz] = fit ?? (round ? [1 / Math.max(widest, .2), 1 / Math.max(widest, .2)]
    : [1 / Math.max(-min.x, max.x, .2), 1 / Math.max(-min.z, max.z, .2)]);
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, pos.getX(i) * sx);
    pos.setZ(i, pos.getZ(i) * sz);
    pos.setY(i, THREE.MathUtils.clamp(pos.getY(i), -1, 1));
    const nx = nrm.getX(i) / sx, ny = nrm.getY(i), nz = nrm.getZ(i) / sz;
    const l = Math.hypot(nx, ny, nz) || 1;
    nrm.setXYZ(i, nx / l, ny / l, nz / l);
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.userData.unitScale = [sx, sz];
  return geometry;
}

const NEAR_BUDGET = 1880, NEAR_BUDGET_LOW = 1060;
/** Near model: limbs, branches, twigs, the dark core and as many leaf sprays as the budget holds. */
export function nearTreeGeometry(skeleton, species, lowDetail = false) {
  const b = new Builder();
  const needle = !!species.conifer, bands = skeleton.hull.type === 'bands';
  for (const branch of skeleton.branches) {
    if (branch.order === 0) b.tube(branch, bands ? 6 : 5);
    else if (branch.order === 1) b.tube(thin(branch), lowDetail ? 3 : 4);
    else if (!lowDetail) b.tube(branch, 3);
    else b.twig(branch.pts[0], branch.pts.at(-1), branch.radii[0], branch.flex[0], branch.phase);
  }
  // Twigs fan from the end of each branch into its leaves.
  for (const lobe of skeleton.lobes) {
    const own = skeleton.clusters.filter(cl => cl.lobe === lobe);
    for (let k = 0; k < Math.min(lowDetail ? 1 : 4, own.length); k++) b.twig(lobe.centre, own[k].p.clone().addScaledVector(own[k].up, own[k].size * .3), .0065, .85, lobe.phase);
  }
  b.hull(skeleton.hull, bands ? (lowDetail ? 8 : 10) : lowDetail ? 6 : 10, atlasCell(species.leaf, true));
  const cell = atlasCell(species.leaf);
  const room = Math.floor(((lowDetail ? NEAR_BUDGET_LOW : NEAR_BUDGET) - b.index.length / 3) / 2);
  skeleton.clusters.slice(0, room).forEach((cl, i) => {
    b.spray(cl.p, cl.up, cl.size * (lowDetail ? 1.25 : 1), cell, cl.out, cl.light, cl.flex, cl.phase, (i * .6180339887) % 1, needle, cl.roll);
  });
  return normalize(b.geometry(), null, !species.conifer);
}

// Every other point of a branch: limbs need only their bends.
function thin(branch) {
  if (branch.pts.length <= 3) return branch;
  const keep = branch.pts.map((_, k) => k).filter(k => k % 2 === 0 || k === branch.pts.length - 1);
  return { ...branch, pts: keep.map(k => branch.pts[k]), radii: keep.map(k => branch.radii[k]), flex: keep.map(k => branch.flex[k]) };
}

const MID_BUDGET = 316;
/** Mid model: leaders, the dark core and larger clump cards on the same sub-crowns. */
// `fit`: the near tree's scale, so the two levels of detail are the same size.
export function midTreeGeometry(skeleton, species, fit = null) {
  const b = new Builder();
  const needle = !!species.conifer, spheres = skeleton.hull.type === 'spheres';
  for (const branch of skeleton.branches) if (branch.order === 0) b.tube(thin(branch), 3);
  const cell = atlasCell(species.leaf), clump = atlasCell(species.leaf, true);
  if (spheres) b.hull(skeleton.hull, 8, clump);
  else b.hull({ ...skeleton.hull, bands: skeleton.hull.bands.filter(band => !band.under) }, 8, clump);
  const room = Math.max(0, Math.floor((MID_BUDGET - b.index.length / 3) / 2));
  const step = Math.max(1, skeleton.clusters.length / room);
  for (let k = 0; k < room && Math.floor(k * step) < skeleton.clusters.length; k++) {
    const cl = skeleton.clusters[Math.floor(k * step)];
    b.spray(cl.p, cl.up, cl.size * (spheres ? 2.1 : 1.5), cell, cl.out, cl.light, cl.flex, cl.phase, (k * .6180339887) % 1, needle, cl.roll);
  }
  return normalize(b.geometry(), fit, !species.conifer);
}

/** Shared trunk: a ribbed root flare tapering into a gently bowed bole, 0..1 tall. */
export function trunkGeometry() {
  const b = new Builder();
  const profile = [[1.7, 0], [1.29, .06], [1.05, .16], [.9, .42], [.8, .72], [.66, 1]];
  const sides = 10;
  // The first ring is buried. Carry the root flutes up through the next
  // two rings, shading them from the actual taper and uneven cross-section.
  const rings = profile.map(([r, y]) =>
    Array.from({ length: sides }, (_, j) => {
      const a = j / sides * TAU;
      const rib = 1 + (Math.cos(4 * a) * .22 + Math.sin(3 * a) * .08) * Math.max(0, 1 - y * 3);
      const bow = y * (1 - y);
      return new THREE.Vector3(Math.cos(a) * r * rib + .19 * y - .5 * bow, y, Math.sin(a) * r * rib - .14 * y + .26 * bow);
    }));
  const n = new THREE.Vector3(), around = new THREE.Vector3();
  for (const [k, ring] of rings.entries()) {
    const below = rings[k - 1] ?? ring, above = rings[k + 1] ?? ring;
    for (let j = 0; j <= sides; j++) {
      const i = j % sides, p = ring[i];
      around.subVectors(ring[(j + 1) % sides], ring[(j + sides - 1) % sides]);
      n.subVectors(above[i], below[i]).cross(around).normalize();
      b.vertex(p, n, j / sides, p.y, -2, 1, [p.y, 0, 0, 0], 0);
    }
  }
  for (let k = 0; k < profile.length - 1; k++) {
    for (let j = 0; j < sides; j++) {
      const a = k * (sides + 1) + j, c = a + sides + 1;
      b.index.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
  const g = b.geometry();
  g.computeBoundingSphere();
  return g;
}

/** Templates for every species: { near: [geometry per variant], mid, skeletons }. */
export function speciesTemplates(lowDetail = false) {
  return SPECIES.map((species) => {
    const variants = lowDetail ? 1 : species.variants ?? (species.conifer ? 1 : 2);
    const skeletons = Array.from({ length: variants }, (_, v) => treeSkeleton(species, v, lowDetail ? .7 : 1));
    const near = skeletons.map(s => nearTreeGeometry(s, species, lowDetail));
    return {
      species,
      skeletons,
      near,
      mid: midTreeGeometry(skeletons[0], species, near[0].userData.unitScale),
    };
  });
}
