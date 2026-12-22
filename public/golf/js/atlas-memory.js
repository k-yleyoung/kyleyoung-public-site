// The city's ground pictures are 4224 x 3840 pixels: 65 MB each as a canvas and 87 MB as a texture. Phones close a tab
// that holds too much, so nothing here is kept in more channels, or more often, than something reads.
import * as THREE from 'three';
import { discard } from './config.js';

const ROWS = 256; // read in strips, so a copy never needs a second whole picture

/** Calls `each(pixels, first, count)` with the RGBA bytes of successive strips, to use at once; `first` counts pixels from the top left. */
export function readStrips(ctx, width, height, each) {
  for (let y = 0; y < height; y += ROWS) {
    const rows = Math.min(ROWS, height - y);
    const { data } = ctx.getImageData(0, y, width, rows);
    each(data, y * width, rows * width);
    discard(data);
  }
}

/** A texture whose shaders read only red (the baked tree shade), kept as that one channel: a quarter of the memory. */
export function redTexture(texture) {
  const canvas = texture?.image, ctx = canvas?.getContext?.('2d');
  if (!ctx) return texture; // a plain picture (previews and tests) stays as it is
  const { width, height } = canvas, red = new Uint8Array(width * height);
  readStrips(ctx, width, height, (p, first, count) => { for (let i = 0; i < count; i++) red[first + i] = p[4 * i]; });
  const out = new THREE.DataTexture(red, width, height, THREE.RedFormat);
  for (const key of ['colorSpace', 'flipY', 'generateMipmaps', 'minFilter', 'magFilter', 'wrapS', 'wrapT', 'anisotropy']) out[key] = texture[key];
  out.needsUpdate = true;
  texture.dispose();
  canvas.width = canvas.height = 0; // Safari holds a canvas's pixels until it is collected or resized
  return out;
}

/**
 * A strip of an atlas that arrives after the city is there, as portions for the upload feed (stream-work.js). Each one
 * paints its rows on a small canvas, hands their bytes to the graphics chip and to those who keep a copy of the atlas
 * (event 'patch'), and puts them on the atlas's own canvas, which is what goes up again after a lost context. Sending
 * the whole atlases again for a strip was 81 MB in one frame.
 * `paint(ctx)` paints the strip in the atlas's pixels.
 */
export function stripPortions(texture, { x, y, width, height }, paint, feed) {
  const bytes = feed?.bytes ?? Infinity;
  const rows = Math.min(height, 2 * Math.max(1, Math.floor(bytes / (8 * width)))); // even: the cover is half the finish's size
  const portions = [];
  let part = null;
  for (let top = y; top < y + height; top += rows) {
    const count = Math.min(rows, y + height - top), last = top + count === y + height;
    const send = () => {
      part ??= Object.assign(document.createElement('canvas'), { width, height: rows });
      const ctx = part.getContext('2d', { willReadFrequently: true });
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, width, rows);
      ctx.setTransform(1, 0, 0, 1, -x, -top);
      paint(ctx);
      const { data } = ctx.getImageData(0, 0, width, count);
      texture.image.getContext('2d').drawImage(part, 0, 0, width, count, x, top, width, count);
      feed?.patch(texture, data, x, top, width, count, last);
      texture.dispatchEvent({ type: 'patch', canvas: part, data, x, y: top, width, height: count });
      if (last) part.width = part.height = 0;
    };
    // The last one has the whole atlas's smaller copies made again: a frame of its own.
    portions.push({ bytes: last ? bytes : width * count * 4, send });
  }
  return portions;
}

const DARK = 0x0020; // stands for black, because 0 means outside the photo

/** The photo in 16-bit colour, for the roof and tree tints on phones: half the memory, within 7 of 255 per channel. */
export function packedPhoto(ctx, width, height) {
  const packed = new Uint16Array(width * height);
  readStrips(ctx, width, height, (p, first, count) => {
    for (let i = 0, k = 0; i < count; i++, k += 4) {
      if (p[k + 3]) packed[first + i] = (p[k] >> 3) << 11 | (p[k + 1] >> 2) << 5 | p[k + 2] >> 3 || DARK;
    }
  });
  return packed;
}

/** Writes the colour of a packed pixel into `rgb`, or returns null outside the photo. */
export function unpackPhoto(pixel, rgb) {
  if (!pixel) return null;
  const r = pixel >> 11, g = pixel >> 5 & 63, b = pixel & 31;
  rgb[0] = r << 3 | r >> 2; rgb[1] = g << 2 | g >> 4; rgb[2] = b << 3 | b >> 2;
  return rgb;
}
