// The phone copy of the map (data2/phone/, written by tools/golf/phone_map.py): the same town from a quarter of the
// bytes. Heights are at most 10 cm off, and mostly under 3; the golf course and every tree are exact in place; pictures
// come at 4 m a pixel. Everything is unpacked to the full grids, so no other code knows which copy it plays on.
export const PHONE = 'phone/';
const PICTURE = /(?:^|\/)(?:aerial|shade|ground-cover|ground-finish|scenic-aerial|masks\d)\.(?:jpg|png|webp)$/;

/** The phone copy of a map picture, or the file itself when there is none. */
export function phonePicture(file) {
  return PICTURE.test(file) ? PHONE + file.replace(/\.(?:jpg|png)$/, '.webp') : file;
}

/** Undoes the difference coding of a w x h grid whose low bytes and high bytes were stored one after the other. */
function readGrid(bytes, at, w, h) {
  const n = w * h, out = new Uint16Array(n);
  for (let j = 0, k = 0; j < h; j++) {
    for (let i = 0; i < w; i++, k++) {
      const z = bytes[at + k] | bytes[at + n + k] << 8;
      const left = i ? out[k - 1] : 0, up = j ? out[k - w] : 0, corner = i && j ? out[k - w - 1] : 0;
      out[k] = ((z >>> 1) ^ -(z & 1)) + left + up - corner;
    }
  }
  return out;
}

const TOP = 32; // samples between the first ones of a refined grid

/** A grid in centimetres told from coarse to fine: each new sample is halfway between two known ones plus some steps. */
function readRefined(bytes, view, at, w, h, steps) {
  const out = new Uint16Array(w * h), bw = Math.ceil(w / TOP), bh = Math.ceil(h / TOP), base = readGrid(bytes, at, bw, bh);
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) out[TOP * (j * w + i)] = base[j * bw + i];
  at += 2 * bw * bh;
  // Samples i0, i0 + di… of rows j0, j0 + dj…: a count of the large differences, one byte a sample (255: large), the large ones.
  const fill = (j0, dj, i0, di, across, reach, step) => {
    const n = Math.max(0, Math.ceil((h - j0) / dj)) * Math.max(0, Math.ceil((w - i0) / di)), side = across ? reach : reach * w;
    let p = at + 4, large = p + n;
    at = large + 2 * view.getUint32(at, true);
    for (let j = j0; j < h; j += dj) {
      for (let i = i0; i < w; i += di) {
        const k = j * w + i, before = out[k - side], after = (across ? i + reach < w : j + reach < h) ? out[k + side] : before;
        let z = bytes[p++];
        if (z === 255) { z = view.getUint16(large, true); large += 2; }
        out[k] = (before + after >> 1) + ((z >>> 1) ^ -(z & 1)) * step;
      }
    }
  };
  for (let space = TOP; space > 1; space >>= 1) {
    const half = space >> 1, step = half === 1 ? steps[2] : half === 2 ? steps[1] : steps[0];
    fill(0, space, half, space, true, half, step);
    fill(half, space, 0, half, false, half, step);
  }
  return { cm: out, at };
}

/**
 * Unpacks a phone height file into the samples the full file holds.
 * @param {ArrayBuffer} buffer sections in the order of `grids`: a mode and three steps (cm), then the samples
 * @param {{w: number, h: number, min: number, scale: number}[]} grids the grids of the full file, one after the other
 */
export function unpackHeights(buffer, grids) {
  const bytes = new Uint8Array(buffer), view = new DataView(buffer);
  const out = new Uint16Array(grids.reduce((n, g) => n + g.w * g.h, 0));
  let at = 0, to = 0;
  for (const { w, h, min, scale } of grids) {
    const [mode, ...steps] = [0, 2, 4, 6].map(i => view.getUint16(at + i, true));
    at += 8;
    if (mode === 0) { // every sample, exactly
      out.set(readGrid(bytes, at, w, h), to);
      at += 2 * w * h;
    } else if (mode === 1) {
      const { cm, at: end } = readRefined(bytes, view, at, w, h, steps);
      const unit = 0.01 / scale, base = min / scale - 0.5;
      for (let k = 0; k < cm.length; k++) out[to + k] = Math.min(65535, Math.max(0, cm[k] * unit - base));
      at = end;
    } else throw new Error(`Unknown phone height mode ${mode}`);
    to += w * h;
  }
  if (at !== bytes.length) throw new Error('Unexpected phone height file');
  return out;
}

/** The tree table (x, z, height, radius, kind) from whole numbers stored column by column, x and z as steps from the last. */
export function unpackTrees(buffer) {
  const bytes = new Uint8Array(buffer), view = new DataView(buffer), n = view.getUint32(0, true), out = new Float32Array(5 * n);
  let at = 24;
  for (let c = 0; c < 5; c++) {
    const scale = view.getUint16(4 + 4 * c, true), width = view.getUint16(6 + 4 * c, true);
    for (let i = 0, last = 0; i < n; i++) {
      let z = 0;
      for (let b = 0; b < width; b++) z |= bytes[at + b * n + i] << 8 * b;
      const v = (z >>> 1) ^ -(z & 1);
      last = c < 2 ? last + v : v;
      out[5 * i + c] = last / scale;
    }
    at += width * n;
  }
  if (at !== bytes.length) throw new Error('Unexpected phone tree file');
  return out;
}

/** The far hills: every second sample in 25 cm steps. Returns the grid to read them with and its samples. */
export function unpackHills(buffer, grid) {
  const view = new DataView(buffer), step = view.getUint16(0, true) / 1000, every = view.getUint16(2, true);
  const w = Math.ceil(grid.w / every), h = Math.ceil(grid.h / every);
  if (buffer.byteLength !== 4 + 2 * w * h) throw new Error('Unexpected phone hill file');
  return { grid: { x0: grid.x0, z0: grid.z0, cell: grid.cell * every, w, h, offset: 0, min: 0, scale: step }, heights: readGrid(new Uint8Array(buffer), 4, w, h) };
}
