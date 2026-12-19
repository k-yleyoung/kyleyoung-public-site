// Procedural species trees: a branch skeleton, leaf clusters on the outer shell of
// each limb's sub-crown, and three levels of detail built from the same skeleton:
//   near  limbs, sub-branches and crossed alpha-tested spray cards
//   mid   leaders, limbs and a few large clump cards per sub-crown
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
// RGBA: R coverage, G leaf id (0 on twigs), B shading (veins, curl, edges), A twig.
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
function paintSpray(paint, type, random, map, px, clip) {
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

  const spec = {
    lobed: { shoots: 10, per: 3, size: [46, 44], shape: 'lobed' },
    oak: { shoots: 10, per: 3, size: [54, 23], shape: 'oak' },
    small: { shoots: 12, per: 4, size: [31, 15], shape: 'small' },
    broad: { shoots: 8, per: 2, size: [56, 52], shape: 'broad' },
    pinnate: { shoots: 7, per: 1, size: [0, 0], shape: 'leaflet' },
  }[type];
  twig(0, 0, .04, .82, 2.2);
  for (let k = 0; k < spec.shoots; k++) {
    const t = (k + .5) / spec.shoots;
    const side = k % 2 ? 1 : -1;
    const y = .06 + .72 * t;
    // Shoots fan out into an oval spray, longest in the middle.
    const reach = (.07 + .2 * Math.sin(Math.PI * Math.min(1, t * 1.08))) * (.85 + .3 * random()) * (type === 'broad' ? .8 : 1);
    const sx = .03 * t + side * reach, sy = Math.min(.78, y + reach * (.45 + .35 * random()));
    twig(.03 * t, y, sx, sy, 1);
    const along = angleOf(.03 * t, y, sx, sy);
    const id = random();
    const light = .5 + .3 * random();
    if (type === 'pinnate') {
      // A rachis with paired leaflets: ash, walnut and the fine locust fronds.
      const length = (.26 + .08 * random()) * px * (CELL - 22);
      const [ax, ay] = map(sx, sy);
      const bx = ax + Math.cos(along) * length, by = ay + Math.sin(along) * length;
      paint.line(ax, ay, bx, by, .7 * px + .25, .3, clip, .3);
      const dir = Math.atan2(by - ay, bx - ax);
      const pairs = 7;
      for (let j = 0; j < pairs; j++) {
        const f = .12 + .85 * j / pairs;
        const qx = ax + (bx - ax) * f, qy = ay + (by - ay) * f;
        for (const s of [-1, 1]) {
          paint.blade(qx, qy, dir + s * (1 + .25 * random()), (17 + 6 * random()) * px, 6.5 * px, 'leaflet',
            Math.min(1, id + .05 * random()), light + .08 * (random() - .5), clip);
        }
      }
      paint.blade(bx, by, dir, 18 * px, 6.5 * px, 'leaflet', id, light, clip);
      continue;
    }
    for (let j = 0; j < spec.per; j++) {
      const f = 1 - j * .28;
      const lx = .03 * t + (sx - .03 * t) * f, ly = y + (sy - y) * f;
      const grow = (.8 + .35 * random()) * (1 - .12 * j);
      const angle = along + (j ? side * (.6 + .5 * random()) : (random() - .5) * .5);
      leaf(lx, ly, angle, spec.size[0] * grow, spec.size[1] * grow, spec.shape, j ? random() : id, light + .1 * (random() - .5));
    }
  }
  // Terminal leaves at the tip of the shoot.
  if (type !== 'pinnate') {
    const n = type === 'small' ? 3 : 1;
    for (let j = 0; j < n; j++) leaf(.04, .8, up + (random() - .5) * .8, spec.size[0] * .9, spec.size[1] * .9, spec.shape, random(), .58);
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
      // Clumps: sprays radiating from the middle of the cell, like a sub-crown seen from outside.
      const sprays = clump
        ? [...Array.from({ length: 8 }, (_, k) => [0, .42, .4 + .06 * (k % 2), k * TAU / 8 + .2]),
          ...Array.from({ length: 5 }, (_, k) => [0, .42, .3, k * TAU / 5 + .7])]
        : [[0, 0, 1, 0]];
      for (const [ox, oy, s, rot] of sprays) {
        const cos = Math.cos(rot), sin = Math.sin(rot);
        const span = CELL - 22;
        const map = (x, y) => {
          const lx = x * cos + y * sin, ly = -x * sin + y * cos;
          return [x0 + CELL / 2 + (ox + lx * s) * span, y0 + CELL - 11 - (oy + ly * s) * span];
        };
        map.angle = rot;
        paintSpray(paint, type, random, map, s * (clump ? 1.08 : 1), clip);
      }
    }
  });
  atlasCache = data;
  return data;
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
    case 'vase': return round * (.42 + .58 * smooth(y, -1, .4));
    case 'umbrella': return Math.sqrt(Math.max(0, 1 - Math.max(0, y - .15) ** 2 / .72)) * (.28 + .72 * smooth(y, -1, .3));
    case 'spreading': return Math.sqrt(Math.max(0, 1 - ((y + .2) / (y > -.2 ? 1.2 : .8)) ** 2));
    case 'pyramid': return Math.min(1, (1.05 - y) * .62) * Math.sqrt(Math.max(0, 1 - ((y + .15) / 1.15) ** 2)) + .04;
    case 'cone': return Math.max(.02, (1 - y) * .5);
    case 'column': return Math.max(.03, Math.pow((1 - y) * .5, .62)) * Math.sqrt(Math.max(0, 1 - ((y + .1) / 1.1) ** 8));
    case 'round': return round * (y > .25 ? 1 - (y - .25) * .35 : 1);
    default: return round;
  }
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

/** Skeleton and leaf clusters for one species template. Deterministic per (species, variant). */
export function treeSkeleton(species, variant = 0, density = 1) {
  const random = vegRandom(1103 + 7841 * (SPECIES.indexOf(species) + 1) + 977 * variant);
  const branches = [], clusters = [], lobes = [];
  const env = (y) => envelopeRadius(species.envelope, y);
  const base = new THREE.Vector3(0, -1.06, 0);
  const total = Math.round(species.clusters * density * (species.envelope === 'cone' || species.envelope === 'column' ? 1 : 1.12));
  if (species.envelope === 'cone' || species.envelope === 'column') {
    // Spruce whorls and the dense cedar column around one central leader.
    const top = new THREE.Vector3((random() - .5) * .04, 1, (random() - .5) * .04);
    branches.push(curve(base, base.clone().lerp(top, .5).add(new THREE.Vector3(.02, 0, -.01)), top, 6, .05, .004, 0, .6, random(), 0));
    const whorls = species.envelope === 'cone' ? 15 : 11;
    const per = species.envelope === 'cone' ? 5 : 4;
    const cards = [];
    for (let w = 0; w < whorls; w++) {
      const y = -.96 + 1.86 * (w + .5 * random()) / whorls;
      const reach = env(y) * (.88 + .16 * random());
      for (let k = 0; k < per; k++) {
        const az = k * TAU / per + w * 2.39 + (random() - .5) * .5;
        const dir = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
        const a = new THREE.Vector3(0, y, 0);
        const rise = species.envelope === 'column' ? .22 * reach : -.06;
        const b = a.clone().addScaledVector(dir, reach).add(new THREE.Vector3(0, rise - species.droop * .18 * reach, 0));
        const c = a.clone().addScaledVector(dir, reach * .5).add(new THREE.Vector3(0, rise * .8 + .03, 0));
        if (y < .25) branches.push(curve(a, c, b, 2, .014 * (1 - .4 * w / whorls), .004, .05, 1, random(), 2));
        cards.push({ a, c, b, reach, az });
      }
    }
    // Needle sprays along each branch, layered like the real whorls.
    const per2 = Math.max(1, Math.round(total / cards.length));
    for (const { a, c, b, reach } of cards) {
      for (let j = 0; j < per2; j++) {
        const t = .35 + .65 * (j + random() * .6) / per2;
        const p = bezier(a, c, b, t);
        const along = bezier(a, c, b, Math.min(1, t + .05)).sub(p).normalize();
        clusters.push({ p, up: along, flex: .4 + .6 * t, phase: random(), size: species.card * (.7 + .5 * reach) * (.85 + .3 * random()), lobe: null });
      }
    }
    // Top shoot.
    clusters.push({ p: new THREE.Vector3(0, .86, 0), up: new THREE.Vector3(0, 1, 0), flex: 1, phase: random(), size: species.card * .8, lobe: null });
    return { branches, clusters, lobes };
  }

  const excurrent = species.leaders === 1;
  const leaders = [];
  for (let i = 0; i < species.leaders; i++) {
    const az = i * TAU / species.leaders + (random() - .5) * .9 + variant * 1.3;
    const tilt = excurrent ? .03 : species.spread * (.65 + .7 * random());
    const dir = new THREE.Vector3(Math.sin(tilt) * Math.cos(az), Math.cos(tilt), Math.sin(tilt) * Math.sin(az));
    const yEnd = excurrent ? .92 : -.15 + .75 * random() + (species.envelope === 'vase' || species.envelope === 'umbrella' ? .2 : 0);
    const length = (yEnd - base.y) / Math.max(.3, dir.y);
    const end = base.clone().addScaledVector(dir, length);
    end.x = THREE.MathUtils.clamp(end.x, -.75, .75); end.z = THREE.MathUtils.clamp(end.z, -.75, .75);
    // Leaders bow outward, then turn up toward the light.
    const mid = base.clone().lerp(end, .5).addScaledVector(dir, .05);
    mid.x *= 1.18; mid.z *= 1.18;
    const r0 = (excurrent ? .055 : .07 / Math.sqrt(species.leaders));
    const leader = curve(base, mid, end, 4, r0, r0 * .3, 0, .35, random(), 0);
    branches.push(leader);
    leaders.push({ leader, az });
  }
  const golden = 2.39996;
  let limbIndex = 0;
  for (const { leader, az } of leaders) {
    for (let k = 0; k < species.limbs; k++) {
      const t = excurrent ? .12 + .82 * k / species.limbs : .35 + .6 * (k + random() * .5) / species.limbs;
      const seg = t * (leader.pts.length - 1), i0 = Math.floor(seg), f = seg - i0;
      const a = leader.pts[i0].clone().lerp(leader.pts[Math.min(i0 + 1, leader.pts.length - 1)], f);
      const ra = leader.radii[i0] * (1 - f) + leader.radii[Math.min(i0 + 1, leader.radii.length - 1)] * f;
      const limbAz = az + (limbIndex++) * golden + (random() - .5) * .4;
      const low = smooth(-a.y, -.2, .7);
      let yT = a.y + (excurrent ? (.25 - .45 * species.droop * low) : .25 + .35 * random());
      yT = THREE.MathUtils.clamp(yT, -.85, .9);
      const reach = env(yT) * (.8 + .2 * random());
      const tip = new THREE.Vector3(Math.cos(limbAz) * reach, yT, Math.sin(limbAz) * reach);
      // Arching limbs rise, then their tips bend down (elm, pin oak).
      const ctrl = a.clone().lerp(tip, .5);
      ctrl.y += .18 * (1 - species.droop) + .12 * species.droop;
      // Limbs bow sideways as well as up, so no two read as straight poles from below.
      ctrl.x += -Math.sin(limbAz) * (random() - .5) * .34 * reach;
      ctrl.z += Math.cos(limbAz) * (random() - .5) * .34 * reach;
      tip.y -= .16 * species.droop * (.4 + low);
      tip.y = Math.max(-.97, tip.y);
      const limb = curve(a, ctrl, tip, 4, ra * .62, .005, leader.flex.at(-1) * .4 + .05, 1, random(), 1);
      branches.push(limb);
      // Fine twigs off the limb, and an inner sub-crown halfway out: seen from under the tree
      // the crown is leafy all through, not a shell of leaves on a few bare poles.
      for (let k = 0; k < 2; k++) {
        const p = bezier(a, ctrl, tip, .35 + .4 * k + .1 * random());
        const twigAz = limbAz + (k ? 1 : -1) * (.8 + .6 * random());
        const end = p.clone().add(new THREE.Vector3(Math.cos(twigAz) * .2, .04 - .1 * species.droop, Math.sin(twigAz) * .2));
        branches.push(curve(p, p.clone().lerp(end, .5).add(new THREE.Vector3(0, .03, 0)), end, 1, .007, .002, .6, 1, random(), 2));
      }
      const inner = bezier(a, ctrl, tip, .5 + .1 * random());
      inner.y -= .04;
      const innerRadius = .24 + .08 * random();
      lobes.push({ centre: inner, radius: innerRadius, phase: limb.phase, weight: innerRadius * innerRadius * .8, inner: true });
      // Sub-crowns: one at the limb tip and two on side shoots.
      const shoots = [[1, 0]];
      if (random() < .85) shoots.push([.55 + .15 * random(), .55 + .3 * random()]);
      if (random() < .6) shoots.push([.75 + .1 * random(), -.6 - .3 * random()]);
      for (const [along, turn] of shoots) {
        let end = tip;
        if (along < 1) {
          const p = bezier(a, ctrl, tip, along);
          const sideAz = limbAz + turn;
          const yS = THREE.MathUtils.clamp(p.y + .12 + .2 * random(), -.9, .92);
          const rS = env(yS) * (.72 + .22 * random());
          end = new THREE.Vector3(Math.cos(sideAz) * rS, yS, Math.sin(sideAz) * rS);
          const mid = p.clone().lerp(end, .5); mid.y += .06;
          branches.push(curve(p, mid, end, 2, .011, .003, .5, 1, random(), 2));
        }
        const radius = (species.envelope === 'round' ? .46 : .33 + .14 * random()) * (along < 1 ? .82 : 1);
        const centre = end.clone();
        centre.x *= .9; centre.z *= .9;
        lobes.push({ centre, radius, phase: limb.phase, weight: radius * radius });
      }
    }
  }
  // Leaf clusters on the outer shell of each sub-crown. Gaps between sub-crowns and
  // openings inside them let the sky show through the crown.
  const weightSum = lobes.reduce((s, l) => s + l.weight, 0);
  // Broad openings: a sum of three plane waves gives blobs about a third of the crown across.
  const waves = Array.from({ length: 3 }, () => new THREE.Vector3(random() - .5, random() - .5, random() - .5).normalize().multiplyScalar(3.6 + 1.6 * random()));
  const offsets = waves.map(() => random() * TAU);
  const noise = (p) => (Math.sin(waves[0].dot(p) + offsets[0]) + Math.sin(waves[1].dot(p) + offsets[1]) + Math.sin(waves[2].dot(p) + offsets[2])) / 3;
  for (const lobe of lobes) {
    const n = Math.max(2, Math.round(total * lobe.weight / weightSum * 1.15));
    for (let j = 0; j < n; j++) {
      const out = new THREE.Vector3(lobe.centre.x, lobe.centre.y * .4, lobe.centre.z).normalize();
      const dir = new THREE.Vector3(random() * 2 - 1, random() * 2 - 1 + .3, random() * 2 - 1).normalize().addScaledVector(out, .55).normalize();
      const p = lobe.centre.clone().addScaledVector(dir, lobe.radius * (.3 + .75 * Math.sqrt(random())));
      if (noise(p) > .8 - .5 * species.gaps && clusters.length > 8) continue;
      p.x = THREE.MathUtils.clamp(p.x, -1, 1); p.z = THREE.MathUtils.clamp(p.z, -1, 1);
      p.y = THREE.MathUtils.clamp(p.y, -.97, .97);
      // Below the sub-crown's middle, sprays hang out flat so their leaves face the ground.
      const up = p.y < lobe.centre.y ? dir.clone().setY(dir.y * .2 - .15).normalize()
        : dir.clone().addScaledVector(new THREE.Vector3(0, 1, 0), .4).normalize();
      clusters.push({ p, up, flex: 1, phase: lobe.phase, size: species.card * (1.05 + .45 * random()), lobe });
    }
  }
  return { branches, clusters, lobes };
}

// ---------------------------------------------------------------- geometry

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
  // A crossed pair of spray cards. The spray grows along `up` from its base.
  sprays(c, up, size, cell, outward, ao, flex, phase, seed, pair = 2, needle = false) {
    const normal = new THREE.Vector3();
    const right = new THREE.Vector3();
    const lit = new THREE.Vector3();
    const [u0, v0] = cell;
    const inset = .004;
    for (let j = 0; j < pair; j++) {
      // Card normals are perpendicular to the spray; turn the pair about it.
      const helper = Math.abs(up.y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      right.crossVectors(up, helper).normalize().applyAxisAngle(up, j * Math.PI / pair + seed * 3.1);
      normal.crossVectors(right, up).normalize();
      if (normal.dot(outward) < 0) normal.negate();
      const base = this.pos.length / 3;
      for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const p = c.clone().addScaledVector(right, (x * 2 - 1) * size * .5).addScaledVector(up, (y - .15) * size);
        // Fold the card along its diagonal so it is never seen exactly edge-on.
        if (x !== y) p.addScaledVector(normal, -size * .16);
        p.clamp(new THREE.Vector3(-1.02, -1, -1.02), new THREE.Vector3(1.02, 1, 1.02));
        lit.copy(normal).multiplyScalar(.45).addScaledVector(outward, .75).addScaledVector(right, (x - .5) * .4).normalize();
        const u = u0 + (inset + x * (.25 - 2 * inset)), v = v0 + (inset + (1 - y) * (.25 - 2 * inset));
        this.vertex(p, lit, u, v, needle ? 2 : 1, ao * (.84 + .22 * y), [(p.y + 1) / 2, flex, phase, .35 + .65 * y], seed);
      }
      this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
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

// Scale the template so its widest leaves reach x, z = +-1 and it stays within y -1..1.
function normalize(geometry) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const sx = 1 / Math.max(-min.x, max.x, .2), sz = 1 / Math.max(-min.z, max.z, .2);
  const pos = geometry.attributes.position, nrm = geometry.attributes.normal;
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

function clusterLight(species, p) {
  // Leaves deep inside the crown and on the underside get less sky.
  const radius = Math.max(.05, envelopeRadius(species.envelope, p.y));
  const outward = Math.min(1, Math.hypot(p.x, p.z) / radius);
  const height = (p.y + 1) / 2;
  return .42 + .38 * outward + .25 * height;
}

/** Near model: limbs, sub-branches and crossed spray cards. */
export function nearTreeGeometry(skeleton, species, lowDetail = false) {
  const b = new Builder();
  for (const branch of skeleton.branches) {
    if (lowDetail && branch.order > 1) continue;
    b.tube(branch, branch.order === 0 ? 6 : branch.order === 1 ? 4 : 3);
  }
  const needle = !!species.conifer;
  const cell = atlasCell(species.leaf);
  const outward = new THREE.Vector3();
  // Dense clump cards inside every sub-crown keep it from reading as a few sprays on sticks.
  const clump = atlasCell(species.leaf, true);
  skeleton.lobes.forEach((lobe, i) => {
    const out = new THREE.Vector3(lobe.centre.x, .25, lobe.centre.z).normalize();
    const p = lobe.centre.clone().addScaledVector(out, -lobe.radius * .15);
    const up = new THREE.Vector3(out.x * .5, 1, out.z * .5).normalize();
    b.sprays(p, up, lobe.radius * 2.05, clump, out, clusterLight(species, p) * .82, 1, lobe.phase, (i * .37) % 1, 2, needle);
  });
  skeleton.clusters.forEach((cl, i) => {
    if (lowDetail && i % 3 === 2) return;
    const centre = cl.lobe ? cl.lobe.centre : new THREE.Vector3(0, cl.p.y, 0);
    outward.subVectors(cl.p, centre).normalize();
    if (!Number.isFinite(outward.x)) outward.set(0, 1, 0);
    const seed = ((i * 0.6180339887) % 1);
    b.sprays(cl.p, cl.up, cl.size * (lowDetail ? 1.25 : 1), cell, outward, clusterLight(species, cl.p), cl.flex, cl.phase, seed, 2, needle);
  });
  return normalize(b.geometry());
}

// Every other point of a branch: mid-distance limbs need only their bends.
function thin(branch) {
  if (branch.pts.length <= 3) return branch;
  const keep = branch.pts.map((_, k) => k).filter(k => k % 2 === 0 || k === branch.pts.length - 1);
  return { ...branch, pts: keep.map(k => branch.pts[k]), radii: keep.map(k => branch.radii[k]), flex: keep.map(k => branch.flex[k]) };
}

/** Mid model: leaders, limbs and a few large clump cards on each sub-crown. */
export function midTreeGeometry(skeleton, species) {
  const b = new Builder();
  for (const branch of skeleton.branches) if (branch.order === 0 || (branch.order === 1 && !species.conifer && branch.radii[0] > .018)) b.tube(thin(branch), branch.order === 0 ? 4 : 3);
  const needle = !!species.conifer;
  const cell = atlasCell(species.leaf, true);
  const outward = new THREE.Vector3();
  if (skeleton.lobes.length) {
    skeleton.lobes.forEach((lobe, i) => {
      if (lobe.inner) return;
      const n = lobe.radius > .34 ? 2 : 1;
      for (let j = 0; j < n; j++) {
        const a = i * 2.1 + j * TAU / n + (n === 1 ? Math.atan2(lobe.centre.z, lobe.centre.x) : 0);
        const dir = new THREE.Vector3(Math.cos(a) * .7, .55, Math.sin(a) * .7).normalize();
        const p = lobe.centre.clone().addScaledVector(dir, lobe.radius * .45);
        outward.set(p.x, p.y * .3 + .3, p.z).normalize();
        const up = dir.clone().add(new THREE.Vector3(0, .6, 0)).normalize();
        b.sprays(p, up, lobe.radius * 2.15, cell, outward, clusterLight(species, p), 1, lobe.phase, (i * .37 + j * .13) % 1, 2, needle);
      }
    });
  } else {
    // Conifers: stacked clump cards around the leader.
    for (let k = 0; k < 7; k++) {
      const y = -.85 + 1.7 * k / 6;
      const r = envelopeRadius(species.envelope, y);
      for (let j = 0; j < 3; j++) {
        const a = k * 1.3 + j * TAU / 3;
        const p = new THREE.Vector3(Math.cos(a) * r * .55, y, Math.sin(a) * r * .55);
        outward.set(Math.cos(a), .25, Math.sin(a)).normalize();
        b.sprays(p, new THREE.Vector3(Math.cos(a) * .6, .8, Math.sin(a) * .6).normalize(), Math.max(.3, r * 1.25), cell, outward,
          clusterLight(species, p), (y + 1) / 2, j / 3, (k * .29 + j * .17) % 1, 2, needle);
      }
    }
  }
  return normalize(b.geometry());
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
    const variants = lowDetail ? 1 : (species.conifer || species.envelope === 'round' ? 1 : 2);
    const skeletons = Array.from({ length: variants }, (_, v) => treeSkeleton(species, v, lowDetail ? .7 : 1));
    return {
      species,
      skeletons,
      near: skeletons.map(s => nearTreeGeometry(s, species, lowDetail)),
      mid: midTreeGeometry(skeletons[0], species),
    };
  });
}
