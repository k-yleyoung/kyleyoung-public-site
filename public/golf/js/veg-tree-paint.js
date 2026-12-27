// The pictures of the trees, painted in code: the leaf atlas, its shade and the far view of every species. Nothing here
// needs the graphics library, so a worker can paint them while the city is built (veg-tree-worker.js).
import { LEAF_CELLS } from './veg-species.js';

export function vegRandom(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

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
export function leafAtlasData() { return atlasCache?.length ? atlasCache : paintLeaves(blankLeafAtlas()); }

/** The atlas before it is painted: everyone who asks from now on holds this array, and a worker's picture is copied into it. */
export function blankLeafAtlas() {
  if (!atlasCache?.length) atlasCache = new Uint8Array(ATLAS_SIZE * ATLAS_SIZE * 4); // the first, or the last was let go (config.js discard)
  return atlasCache;
}

export function paintLeaves(data) {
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

// ---------------------------------------------------------------- far view
export const IMPOSTOR_W = 128;
export const IMPOSTOR_SIDE = 256;
export const IMPOSTOR_TOP = 128;
const HALF = 1.08; // crown units across half a cell

function hash(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const unit = (x, y, z) => { const part = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); return { x: x * part, y: y * part, z: z * part }; };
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
    const [ny, nz] = axis === 'z' ? [db, depth - hit.c.z] : [depth - hit.c.y, db], part = 1 / hit.r;
    return { depth, normal: { x: da * part, y: ny * part, z: nz * part } };
  }
  for (const band of hull.bands) {
    if (band.under) continue;
    if (axis === 'z') {
      const r = bandRadius(band, y);
      if (r <= Math.abs(x)) continue;
      const z = Math.sqrt(r * r - x * x);
      if (best && z <= best.depth) continue;
      const slope = -(band.r1 - band.r0) / (band.y1 - band.y0 || 1);
      best = { depth: z, normal: unit(x / r, slope, z / r) };
    } else {
      // From above: the highest height on this band whose radius still covers (x, z=y).
      const d = Math.hypot(x, y);
      const r0 = band.r0, r1 = band.r1;
      if (Math.max(r0, r1) <= d) continue;
      const top = r1 > d ? band.y1 : band.y0 + (band.y1 - band.y0) * (d - r0) / (r1 - r0);
      if (best && top <= best.depth) continue;
      const slope = -(r1 - r0) / (band.y1 - band.y0 || 1);
      best = { depth: top, normal: unit(x / Math.max(d, 1e-3), slope, y / Math.max(d, 1e-3)) };
      if (r1 > d) best.normal = { x: 0, y: 1, z: 0 };
    }
  }
  return best;
}

export const impostorSize = kinds => ({ width: IMPOSTOR_W * Math.max(1, kinds.length), height: 512 });

/** The impostor atlas, one column for each of `kinds` (kindsOf in veg-tree-impostors.js): { data, width, height }. */
export function impostorPixels(kinds) {
  const { width, height } = impostorSize(kinds);
  const data = new Uint8Array(width * height * 4);
  const leaves = leafAtlasData();
  const put = (x, y, light, leaf, cov) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = (y * width + x) * 4;
    data[i] = Math.max(0, Math.min(255, Math.round(light * 255)));
    data[i + 1] = leaf ? 255 : 0;
    if (!leaf) data[i + 2] = Math.max(data[i + 2], Math.round(cov * 255));
    data[i + 3] = Math.max(data[i + 3], Math.round(cov * 255));
  };
  const twigHaze = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = (y * width + x) * 4;
    if (hash(x, y) < .3) data[i + 2] = Math.max(data[i + 2], 210);
  };
  kinds.forEach(({ species, skeleton, scale: [sx, sz] }, column) => {
    const base = Math.min(.4, Math.max(.06, species.base));
    const x0 = column * IMPOSTOR_W;
    const cell = atlasCell(species.leaf, true);
    const views = [
      // side: across = x, up = y, toward the viewer = z
      { top: 0, rows: IMPOSTOR_SIDE, map: (p) => [(p.x * sx / HALF * .5 + .5) * IMPOSTOR_W, (1 - (base + (p.y + 1) / 2 * (1 - base))) * IMPOSTOR_SIDE], depth: p => p.z, scale: IMPOSTOR_W / (2 * HALF) * sx,
        unmap: (px, py) => [(px / IMPOSTOR_W - .5) * 2 * HALF / sx, ((1 - py / IMPOSTOR_SIDE - base) / (1 - base)) * 2 - 1] },
      // top: across = x, down the image = z, toward the viewer = y
      { top: IMPOSTOR_SIDE, rows: IMPOSTOR_TOP, map: (p) => [(p.x * sx / HALF * .5 + .5) * IMPOSTOR_W, (p.z * sz / HALF * .5 + .5) * IMPOSTOR_TOP], depth: p => p.y, scale: IMPOSTOR_W / (2 * HALF) * sx,
        unmap: (px, py) => [(px / IMPOSTOR_W - .5) * 2 * HALF / sx, (py / IMPOSTOR_TOP - .5) * 2 * HALF / sz] },
    ];
    for (const [v, view] of views.entries()) {
      const clipY0 = view.top, clipY1 = view.top + view.rows;
      const line = (a, b, ra, rb) => {
        const [ax, ay] = view.map(a), [bx, by] = view.map(b);
        const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 2) + 1;
        for (let k = 0; k <= steps; k++) {
          const t = k / steps, cx = ax + (bx - ax) * t, cy = ay + (by - ay) * t;
          const r = Math.max(.55, (ra + (rb - ra) * t) * view.scale);
          for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
            for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
              const d = Math.hypot(x + .5 - cx, y + .5 - cy);
              if (d > r + .5 || y + view.top < clipY0 || y + view.top >= clipY1 || x < 0 || x >= IMPOSTOR_W) continue;
              put(x0 + x, view.top + y, .42 + .2 * (1 - d / (r + .5)), false, Math.min(1, r + .5 - d));
            }
          }
        }
      };
      if (v === 0) {
        // Trunk from the ground to the crown.
        const trunk = .06 / sx;
        line({ x: 0, y: -1 - 2 * base / (1 - base), z: 0 }, { x: 0, y: -.85, z: 0 }, trunk * 1.2, trunk * .8);
      }
      for (const branch of skeleton.branches) {
        for (let k = 0; k < branch.pts.length - 1; k++) line(branch.pts[k], branch.pts[k + 1], branch.radii[k], branch.radii[k + 1]);
      }
      // The hull: for each pixel, the nearest hull surface along the view.
      const hull = skeleton.hull;
      const axis = v === 0 ? 'z' : 'y';
      if (hull) {
        const spheres = hull.type === 'spheres';
        const toA = 2 * HALF / sx / IMPOSTOR_W;
        const nearest = new Float32Array(IMPOSTOR_W), owner = new Int32Array(IMPOSTOR_W);
        // The clump cell tiled five times across the column.
        const texU = Int32Array.from({ length: IMPOSTOR_W }, (_, x) => Math.floor((cell[0] + (.28 + .44 * ((x * 5 / IMPOSTOR_W) % 1)) * .25) * ATLAS_SIZE));
        for (let y = 0; y < view.rows; y++) {
          const [, b] = view.unmap(.5, y + .5);
          if (b < -1.3 || b > 1.3) continue;
          nearest.fill(-Infinity);
          owner.fill(-1);
          if (spheres) {
            // Rasterise each sub-crown's span on this row, keeping the nearest surface.
            for (let k = 0; k < hull.spheres.length; k++) {
              const s = hull.spheres[k];
              const db = b - (v === 0 ? s.c.y : s.c.z), cz = v === 0 ? s.c.z : s.c.y;
              const w2 = s.r * s.r - db * db;
              if (w2 <= 0) continue;
              const w = Math.sqrt(w2);
              const xa = Math.max(0, Math.ceil((s.c.x - w) / toA + IMPOSTOR_W / 2 - .5));
              const xb = Math.min(IMPOSTOR_W - 1, Math.floor((s.c.x + w) / toA + IMPOSTOR_W / 2 - .5));
              for (let x = xa; x <= xb; x++) {
                const da = (x + .5 - IMPOSTOR_W / 2) * toA - s.c.x;
                const disc = w2 - da * da;
                if (disc <= 0) continue;
                const depth = cz + Math.sqrt(disc);
                if (depth > nearest[x]) { nearest[x] = depth; owner[x] = k; }
              }
            }
          }
          const w = Math.floor((cell[1] + (.28 + .44 * (((y + 3 * v) * 5 / IMPOSTOR_W) % 1)) * .25) * ATLAS_SIZE);
          for (let x = 0; x < IMPOSTOR_W; x++) {
            const a = (x + .5 - IMPOSTOR_W / 2) * toA;
            let nx, ny, nz, depth;
            if (spheres) {
              if (owner[x] < 0) continue;
              const hit = hull.spheres[owner[x]];
              depth = nearest[x];
              // Normal in (across, up, toward the viewer) for the side view, (x, up, z) for the top.
              const da = (a - hit.c.x) / hit.r, db = (b - (v === 0 ? hit.c.y : hit.c.z)) / hit.r, dc = (depth - (v === 0 ? hit.c.z : hit.c.y)) / hit.r;
              if (v === 0) { nx = da; ny = db; nz = dc; } else { nx = da; ny = dc; nz = db; }
              // As on the near model: mostly the crown's own roundness, a quarter the mass's.
              const px = a, py = v === 0 ? b : depth, pz = v === 0 ? depth : b;
              let ox = px - hull.centre.x, oy = (py - hull.centre.y) * 1.25, oz = pz - hull.centre.z;
              const ol = Math.hypot(ox, oy, oz) || 1;
              nx = .75 * ox / ol + .25 * nx; ny = .75 * oy / ol + .25 * ny; nz = .75 * oz / ol + .25 * nz;
              const nl = Math.hypot(nx, ny, nz) || 1;
              nx /= nl; ny /= nl; nz /= nl;
            } else {
              const hit = hullHit(hull, a, b, axis);
              if (!hit) continue;
              depth = hit.depth; nx = hit.normal.x; ny = hit.normal.y; nz = hit.normal.z;
            }
            const height = v === 0 ? (b + 1) / 2 : (depth + 1) / 2;
            // Facing the viewer and the sky is lit; the rim and underside fall into shade.
            const facing = v === 0 ? Math.max(0, nz) : Math.max(0, ny);
            const light = .3 + .2 * facing + .14 * Math.max(0, ny) + .14 * height;
            const i = (w * ATLAS_SIZE + texU[x]) * 4;
            const leafy = leaves[i] > 100 && leaves[i + 3] < 128;
            // A solid leaf texel (as put() with full cover), with the winter twig haze.
            const o = ((view.top + y) * width + x0 + x) * 4;
            data[o] = Math.max(0, Math.min(255, Math.round(light * (leafy ? .8 + .45 * leaves[i + 2] / 255 : .62) * 255)));
            data[o + 1] = 255;
            if (hash(x0 + x, view.top + y) < .3) data[o + 2] = Math.max(data[o + 2], 210);
            data[o + 3] = 255;
          }
        }
      }
      // Sprays behind the hull's front surface are hidden by it.
      const front = (p) => {
        if (!hull) return -Infinity;
        const hit = hullHit(hull, p.x, v === 0 ? p.y : p.z, axis);
        return hit ? hit.depth - .12 : -Infinity;
      };
      // A spray hangs from its twig: its leaves are centred part of the way along it.
      const sprays = skeleton.clusters.map(({ p, up, size, light }) => {
        const hang = .42 * size;
        return { p: { x: p.x + up.x * hang, y: p.y + up.y * hang, z: p.z + up.z * hang }, size, sky: light ?? .6 };
      });
      for (const cl of sprays.filter(cl => view.depth(cl.p) >= front(cl.p)).sort((a, b) => view.depth(a.p) - view.depth(b.p))) {
        const [cx, cy] = view.map(cl.p);
        const r = cl.size * view.scale * (species.conifer ? .64 : .54);
        const facing = .5 + .5 * Math.max(-1, Math.min(1, view.depth(cl.p)));
        const height = (cl.p.y + 1) / 2;
        const light = .3 + .26 * facing + .14 * height + .3 * cl.sky;
        for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
          for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
            if (x < 0 || x >= IMPOSTOR_W || y < 0 || y >= view.rows) continue;
            const dx = (x + .5 - cx) / r, dy = (y + .5 - cy) / r;
            if (dx * dx + dy * dy > 1) continue;
            twigHaze(x0 + x, view.top + y);
            // Sample the clump cell for real leaf texture inside the cluster.
            const u = Math.floor((cell[0] + (.5 + dx * .45) * .25) * ATLAS_SIZE);
            const w = Math.floor((cell[1] + (.5 + dy * .45) * .25) * ATLAS_SIZE);
            const i = (w * ATLAS_SIZE + u) * 4;
            const cov = leaves[i] / 255;
            if (cov < .4) continue;
            const twig = leaves[i + 3] > 127 && !species.conifer; // needles hide their twigs
            put(x0 + x, view.top + y, light * (.75 + .5 * leaves[i + 2] / 255), !twig, cov);
          }
        }
      }
    }
  });
  return { data, width, height };
}
