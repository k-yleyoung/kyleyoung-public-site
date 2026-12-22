// The phone copy of the map (data2/phone/, written by tools/golf/phone_map.py): the same town from a quarter of the
// bytes. Heights come as every second sample plus the few spots (ditches, banks, kerbs) where the straight line between
// two samples would be more than 10 cm off; pictures come at 4 m a pixel. Everything is unpacked to the full grids, so no
// other code knows which copy it plays on.
export const PHONE = 'phone/';
const PICTURE = /(?:^|\/)(?:aerial|shade|ground-cover|ground-finish|scenic-aerial)\.(?:jpg|webp)$/;

/** The phone copy of a map picture, or the file itself when there is none (the golf course's own fine masks). */
export function phonePicture(file) {
  return PICTURE.test(file) ? PHONE + file.replace(/\.jpg$/, '.webp') : file;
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

/**
 * Unpacks a phone height file into the samples the full file holds.
 * @param {ArrayBuffer} buffer sections in the order of `grids`: a mode, a step and a correction step (both in mm), then the samples
 * @param {{w: number, h: number, min: number, scale: number}[]} grids the grids of the full file, one after the other
 */
export function unpackHeights(buffer, grids) {
  const bytes = new Uint8Array(buffer), view = new DataView(buffer);
  const out = new Uint16Array(grids.reduce((n, g) => n + g.w * g.h, 0));
  let at = 0, to = 0;
  for (const { w, h, min, scale } of grids) {
    const mode = view.getUint16(at, true), step = view.getUint16(at + 2, true) / 1000, fix = view.getUint16(at + 4, true) / 1000;
    at += 6;
    if (mode === 0) { // every sample, exactly
      out.set(readGrid(bytes, at, w, h), to);
      at += 2 * w * h;
    } else if (mode === 1) {
      const pw = (w + 1) >> 1, ph = (h + 1) >> 1, half = readGrid(bytes, at, pw, ph), fixes = at + 2 * pw * ph;
      const unit = step / 4 / scale, spot = fix / scale, base = min / scale;
      for (let j = 0, k = 0; j < h; j++) {
        const a = (j >> 1) * pw, b = j & 1 && a + pw < half.length ? a + pw : a;
        for (let i = 0; i < w; i++, k++) {
          const l = i >> 1, r = i & 1 && l + 1 < pw ? l + 1 : l;
          const d = bytes[fixes + k];
          const v = (half[a + l] + half[a + r] + half[b + l] + half[b + r]) * unit - base + (d ? (d << 24 >> 24) * spot : 0);
          out[to + k] = v <= 0 ? 0 : v >= 65535 ? 65535 : v + 0.5;
        }
      }
      at = fixes + w * h;
    } else throw new Error(`Unknown phone height mode ${mode}`);
    to += w * h;
  }
  if (at !== bytes.length) throw new Error('Unexpected phone height file');
  return out;
}

/** The far hills: every second sample in 10 cm steps. Returns the grid to read them with and its samples. */
export function unpackHills(buffer, grid) {
  const view = new DataView(buffer), step = view.getUint16(0, true) / 1000, every = view.getUint16(2, true);
  const w = Math.ceil(grid.w / every), h = Math.ceil(grid.h / every);
  if (buffer.byteLength !== 4 + 2 * w * h) throw new Error('Unexpected phone hill file');
  return { grid: { x0: grid.x0, z0: grid.z0, cell: grid.cell * every, w, h, offset: 0, min: 0, scale: step }, heights: readGrid(new Uint8Array(buffer), 4, w, h) };
}
